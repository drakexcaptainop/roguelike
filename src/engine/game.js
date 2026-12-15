import { Campaign } from './campaign.js';
import { STORY_FEATURES, storyPage, storyStart } from '../world/story.js';
import { forgeOffers } from './forge.js';
import { createCatalog } from './catalog.js';
import { DAMAGE, DAMAGE_COLOR, mitigate } from './damage.js';
import { clamp, direction, distance, randomSource } from './math.js';
import { createRewardState, rollEnemyRewards, rollWeaponDrop } from '../encounters/loot.js';
import { castWithRelics } from '../encounters/relics/index.js';
import { assignSpawns } from '../world/layouts.js';
import { DIRECTION, EDGE_HALF_WIDTH, LOCK_LABEL, OPPOSITE, START, WORLD, doorway, exitAvailable,
  screenEncounter, screenLayout, screenSeed } from '../world/world.js';
import { decodeJourney, encodeJourney } from './journey-save.js';
import { hitCover, onTerrain, updateHazards } from '../world/terrain.js';
import { availablePoint, movementPath } from '../encounters/navigation.js';
import { enemyDefense, enemyDied, enemyHurt } from '../encounters/behaviors.js';
import { eliteSpawned, updateElites } from '../encounters/elites.js';
import { updateSquad } from '../encounters/squad.js';
import { dangerScale } from '../encounters/difficulty.js';
import { clearArena } from '../encounters/boss/arena.js';
import { cancelAction, mind, stagger, steer } from '../encounters/awareness.js';
import { deflectBomb, updateBombs } from '../encounters/combat.js';
import { advanceProjectiles, launchProjectile, projectileContact } from './projectiles.js';
import { blockers, contains, featureBounds, firstObstacle, fits, obstacleDistance } from './geometry.js';
import { CLASS_DASH, classDash } from '../heroes/movement.js';
import { finishAfterlight } from '../heroes/droppable/legendary.js';
import { rollable, starterWeapon, weaponStats } from '../heroes/weapons.js';
import { finishWeaponHit, thawTerrain, updateWeapon } from './weapon-combat.js';

export const SLOT_KEYS = Object.freeze(['Q', 'E', 'R', 'F']);
export const STEP = 1 / 120;
const STAT_KEYS = new Set(['speed', 'damage', 'attackSpeed', 'armor', 'resist', 'maxHp', 'cooldown', 'lifesteal']);
const LIMITS = { scheduled: 256, zones: 48, telegraphs: 48, summons: 12, enemies: 48, modifiers: 64 };
const EPSILON = 1e-9;
// Bosses whose screen gives a moon shard and a movement. The Surveyor drops only gear beside them.
const SHARD_BOSSES = {
  'root-surveyor': { screen: 'R7', movement: 'root-leap', gearOnly: true },
  'drowned-vane': { screen: 'L9', movement: 'tide-dive' },
  'unbound-catalog': { screen: 'D7', movement: 'blink' },
  // The Last Kiln gives a shard and gear but no movement. The Bell Warden gives neither a shard nor a movement.
  'last-kiln': { screen: 'K7', gearOnly: true, drops: [{ kind: 'relic', id: 'kiln-heart' },
    { kind: 'infusion', id: 'kiln-brand', permanent: true }, { kind: 'item', id: 'black-ember', permanent: true }] },
  'bell-warden': { screen: 'G11', shard: false, gate: 'bell-lift', drops: [] }
};
export const FLASK = Object.freeze({ duration: .38, healing: .35 });

function actor(definition, position, side, entityId, hpScale = 1) {
  const maxHp = Math.max(1, Math.round(definition.hp * hpScale));
  return {
    x: position.x, y: position.y, side, definition, entityId, maxHp, hp: maxHp, speed: definition.speed,
    armor: definition.armor ?? 0, resist: definition.resist ?? 0, radius: definition.radius ?? 15,
    aim: 0, damage: definition.damage ?? 0, invulnerable: 0,
    attackTimer: 0, windup: 0, hitFlash: 0, statuses: new Map(), modifiers: [],
    phase: 0, affixes: [...(definition.affixes ?? (definition.affix ? [definition.affix] : []))]
  };
}

export class Game {
  constructor({ catalog = createCatalog(), world = WORLD, startScreen = START } = {}) {
    this.catalog = catalog;
    this.world = world;
    this.startScreen = startScreen;
    this.listeners = new Map();
    this.mode = 'select';
    this.player = null;
    this.room = null;
    this.drops = [];
    this.time = 0;
    this.procDepth = 0;
    this.periodicDepth = 0;
    this.damageEventDepth = 0;
    this.nextEntityId = 0;
    this.activeListeners = new Set();
    this.activeHooks = new Map();
    this.resetTransient();
  }

  resetTransient() {
    this.scheduled?.clear();
    this.projectiles = [];
    this.bombs = [];
    this.clearSlow = 0;
    this.hitStop = 0;
    this.decoy = null;
    this.zones = [];
    this.telegraphs = [];
    this.summons = [];
    this.scheduled = new Set();
  }

  schedule(delay, fn) {
    const queue = this.scheduled;
    if (!Number.isFinite(delay) || typeof fn !== 'function' || queue.size >= LIMITS.scheduled) return () => false;
    const job = { due: this.time + Math.max(0, delay), fn };
    queue.add(job);
    this.emit('schedule', { due: job.due });
    return () => {
      const cancelled = queue.delete(job);
      if (cancelled) this.emit('scheduleCancel', { due: job.due });
      return cancelled;
    };
  }

  updateSchedule() {
    const queue = this.scheduled;
    const due = [...queue].filter(job => job.due <= this.time + EPSILON).sort((a, b) => a.due - b.due);
    for (const job of due) {
      if (this.mode !== 'playing' || this.scheduled !== queue) break;
      if (queue.delete(job)) {
        this.emit('scheduleRun', { due: job.due });
        if (this.mode === 'playing' && queue === this.scheduled) job.fn();
      }
    }
  }

  stat(target, key, base = target?.[key] ?? 0) {
    let addition = 0;
    let multiplier = 1;
    for (const modifier of target?.modifiers ?? []) {
      if (modifier.key !== key) continue;
      addition += modifier.add;
      multiplier *= modifier.mult;
    }
    const value = (base + addition) * multiplier;
    if (key === 'armor' || key === 'resist') {
      return value - (target?.statuses?.get(key === 'armor' ? 'sunder' : 'dull')?.power ?? 0);
    }
    if (key === 'maxHp') return Math.max(1, value);
    return Math.max(0, value);
  }

  modify(target, key, { add = 0, mult = 1, duration = Infinity, source } = {}) {
    if (!target?.modifiers || target.hp <= 0 || !STAT_KEYS.has(key) || !Number.isFinite(add) ||
      !Number.isFinite(mult) || !(duration > 0)) return () => false;
    const modifiers = target.modifiers;
    const limitHp = () => { if (key === 'maxHp') target.hp = Math.min(target.hp, this.stat(target, 'maxHp')); };
    const index = source == null ? -1 : modifiers.findIndex(entry => entry.key === key && entry.source === source);
    if (index < 0 && modifiers.length >= LIMITS.modifiers) return () => false;
    const modifier = { key, add, mult, duration, remaining: duration, source };
    modifiers.splice(index < 0 ? modifiers.length : index, Number(index >= 0), modifier);
    limitHp();
    this.emit('modify', { target, modifier });
    return () => {
      const position = modifiers.indexOf(modifier);
      if (position < 0) return false;
      modifiers.splice(position, 1);
      limitHp();
      return true;
    };
  }

  updateModifiers(target, dt) {
    const modifiers = target.modifiers;
    for (let index = modifiers.length - 1; index >= 0; index--) {
      modifiers[index].remaining -= dt;
      if (modifiers[index].remaining <= EPSILON) modifiers.splice(index, 1);
    }
    target.hp = Math.min(target.hp, this.stat(target, 'maxHp'));
  }

  on(name, listener) {
    const listeners = this.listeners.get(name) ?? new Set();
    this.listeners.set(name, listeners);
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  emit(name, payload = {}) {
    const listeners = this.listeners.get(name);
    if (!listeners) return;
    for (const listener of [...listeners]) {
      if (!listeners.has(listener) || this.activeListeners.has(listener)) continue;
      this.activeListeners.add(listener);
      try {
        listener(payload);
      } finally {
        this.activeListeners.delete(listener);
      }
    }
  }

  hook(owner, name, payload) {
    if (!owner || (this.procDepth > 0 && name !== 'onKill' && name !== 'onDamaged')) return;
    const active = this.activeHooks.get(owner) ?? new Set();
    if (active.has(name)) return;
    this.activeHooks.set(owner, active);
    active.add(name);
    const event = { game: this, owner, ...payload };
    this.procDepth++;
    try {
      if (!payload.periodic || name !== 'onHit') {
        owner.definition?.hooks?.[name]?.(event);
        for (const slot of owner.slots ?? []) {
          if (slot) this.catalog.abilities.get(slot.id).hooks?.[name]?.({ ...event, level: slot.level });
        }
      }
      for (const effect of [...(owner.statuses?.values() ?? [])]) {
        effect.definition.hooks?.[name]?.({ ...event, effect });
      }
      for (const affix of owner.affixes ?? []) affix.hooks?.[name]?.(event);
    } finally {
      this.procDepth--;
      active.delete(name);
      if (!active.size) this.activeHooks.delete(owner);
    }
  }

  setMode(mode) {
    if (mode !== 'playing' && this.player) this.player.weaponCharge = null;
    this.mode = mode;
    this.emit('mode', { mode });
  }

  createJourney(classId, seed) {
    const hero = this.catalog.classes.get(classId);
    this.seed = seed >>> 0;
    this.random = randomSource(this.seed);
    this.time = 0;
    this.nextEntityId = 0;
    this.player = actor(hero, { x: 0, y: 0 }, 'player', this.nextEntityId++);
    this.player.weapon = { id: hero.weapon.id, quality: 'standard' };
    this.player.infusion = null;
    this.player.slots = Array.from({ length: SLOT_KEYS.length }, (_, index) =>
      hero.starting[index] ? { id: hero.starting[index], level: 1, remaining: 0 } : null);
    this.player.learned = new Map(this.player.slots.filter(Boolean).map(slot => [slot.id, slot.level]));
    this.player.relics = new Set();
    this.rewardState = createRewardState();
    this.player.dashTimer = 0;
    this.player.dash = null;
    this.decoy = null;
    this.kills = 0;
    this.pendingDrop = null;
    this.pendingEquipment = null;
    this.room = null;
    this.echoes = 0;
    this.echoMarker = null;
    this.flask = { max: 3, charges: 3 };
    this.cycle = 0;
    this.checkpoint = this.startScreen;
    this.lit = new Set([this.startScreen]);
    this.visited = new Set();
    this.cleared = new Set();
    this.openedGates = new Set();
    this.deadBosses = new Set();
    this.claimedTreasure = new Set();
    this.claimedCaches = new Set();
    this.groundDrops = new Map();
    this.movementAbilities = new Set();
    this.moonShards = new Set();
    this.movementSkill = CLASS_DASH;
    this.dialogueFlags = {};
    this.journal = new Set();
    this.forgeHealthPurchases = 0;
    this.dialogue = null;
    this.market = null;
    this.campaign = new Campaign(this);
    this.journalReturn = 'playing';
    this.opening = false;
    this.mapReturn = 'playing';
    this.emit('start', { seed: this.seed, classId });
  }

  start(classId, seed = Math.floor(Math.random() * 4294967296)) {
    this.createJourney(classId, seed);
    this.opening = true;
    if (this.startScreen === START) this.journal.add('waking');
    this.enterRoom(this.startScreen);
    this.setMode('playing');
    this.save();
  }

  snapshot() {
    return encodeJourney(this);
  }

  load(raw) {
    const saved = decodeJourney(raw, this.world, this.catalog);
    if (!saved) return false;
    this.createJourney(saved.classId, saved.seed);
    this.campaign = new Campaign(this, saved.campaign);
    for (const key of ['echoes', 'echoMarker', 'flask', 'cycle', 'checkpoint', 'dialogueFlags', 'kills', 'movementSkill', 'forgeHealthPurchases']) this[key] = saved[key];
    for (const key of ['lit', 'visited', 'cleared', 'openedGates', 'deadBosses', 'claimedTreasure', 'claimedCaches', 'movementAbilities', 'moonShards', 'journal']) {
      this[key] = new Set(saved[key]);
    }
    this.groundDrops = new Map(saved.groundDrops);
    this.player.learned = new Map(saved.satchel);
    this.player.weapon = saved.weapon;
    this.player.infusion = saved.infusion;
    this.player.slots = saved.slots.map(slot => slot && { ...slot, remaining: 0 });
    Object.assign(this.player, saved.stats);
    this.player.hp = this.player.maxHp;
    for (const id of saved.relics) {
      const item = this.catalog.relics.get(id);
      item.collect({ game: this, player: this.player, item });
    }
    this.player.hp = Math.min(saved.hp, this.stat(this.player, 'maxHp'));
    this.enterRoom(this.checkpoint);
    this.setMode('playing');
    return true;
  }

  save() {
    this.emit('save', { snapshot: this.snapshot() });
  }

  enterRoom(id = this.room?.screen.id ?? this.startScreen, arrival) {
    const node = this.world[id];
    if (!node) return false;
    const { catalog } = this;
    const previous = this.room?.screen;
    if (previous && previous.id !== id) this.campaign.leave(previous.id);
    const boss = node.type === 'boss';
    const defeated = boss ? this.deadBosses.has(node.encounter) : this.cleared.has(id);
    const definitions = defeated ? [] : screenEncounter(node, this.seed, this.cycle, catalog);
    const layout = screenLayout(node, this.seed);
    const spawns = assignSpawns(layout, definitions);
    const firstRegion = ![...this.visited].some(visited => this.world[visited].region === node.region);
    this.visited.add(id);
    // A decoy left behind starts its cooldown when the room changes.
    this.dropDecoy();
    this.room = { ...layout, screen: node, biome: catalog.biomes.get(node.region), cleared: !definitions.length,
      boss, sealed: Boolean(definitions.length && (boss || node.type === 'ambush')),
      enteredAt: this.time, arrivalUntil: this.time + .8, enemies: [], arenaVersion: 0 };
    this.resetTransient();
    this.random = randomSource(screenSeed(this.seed, id, this.cycle));
    this.rewardState = createRewardState();
    let point = node.waycairn ?? layout.entry;
    if (arrival) point = node.exits[arrival]?.arrivalPoint ?? doorway(node, arrival, this.player.radius + 37);
    this.room.entry = this.groundPoint(point, this.player.radius);
    // Where the floor is joined up: an arrival may be inside a pocket behind a lock.
    this.room.home = this.groundPoint(layout.entry, this.player.radius);
    Object.assign(this.player, this.room.entry, { dash: null, untargetable: false, invulnerable: 0, hidden: false, vx: 0, vy: 0,
      drinking: 0, weaponCharge: null, lastDryPoint: this.room.entry,
      attackingUntil: 0, attackedAt: -Infinity, castAt: -Infinity, dashedAt: -Infinity, movedAt: this.time });
    this.room.enemies = definitions.map((definition, i) => this.createEnemy(definition, spawns[i], boss && i === 0));
    this.drops = this.groundDrops.get(id) ?? [];
    if (id === 'M10' && !this.claimedTreasure.has(id)) {
      // Part 1 saves may place a drop or echo where the new cache enclosure now stands.
      const oldMarkers = this.echoMarker?.screen === id ? [...this.drops, this.echoMarker] : this.drops;
      for (const marker of oldMarkers) {
        if (marker.y < 385 || marker.x < 385 || marker.x > 676) continue;
        Object.assign(marker, this.groundPoint({ x: marker.x, y: 352 }, this.player.radius));
      }
    }
    // Saves older than a cache pocket may have a drop or echo where its barrier now stands.
    for (const { lock, area, banks } of node.locks ?? []) {
      if (!area || this.lockMovement(lock)) continue;
      const markers = this.echoMarker?.screen === id ? [...this.drops, this.echoMarker] : this.drops;
      for (const marker of markers) {
        if (contains(area, marker)) Object.assign(marker, this.groundPoint(banks[0], this.player.radius));
      }
    }
    this.pendingDrop = null;
    this.pendingEquipment = null;
    this.campaign.enter(id, previous?.region);
    this.emit('room', { room: this.room, firstRegion });
    return true;
  }

  exitStatus(dir, node = this.room.screen) {
    const exit = node.exits[dir];
    if (!exit) return null;
    if (node === this.room.screen && this.room.sealed) return 'Sealed by combat';
    if (exit.unlockedLabel && this.openedGates.has(exit.gate)) return exit.unlockedLabel;
    return exitAvailable(this.world, node, dir, this.openedGates, this.movementAbilities) ? '' :
      exit.label && exit.lock !== 'closed' ? exit.label : LOCK_LABEL[exit.lock] ?? 'Passage closed';
  }

  crossExit(dir) {
    const node = this.room.screen;
    if (this.mode !== 'playing' || this.exitStatus(dir) !== '') return false;
    const exit = node.exits[dir];
    this.opening = false;
    this.enterRoom(exit.to, exit.arrival ?? OPPOSITE[dir]);
    this.save();
    return true;
  }

  nearCairn() {
    const point = this.room?.screen.waycairn;
    return Boolean(point && distance(point, this.player) <= 56 && !this.room.sealed);
  }

  nearbyInteraction() {
    const { screen } = this.room;
    const equipment = this.drops.filter(drop => (drop.kind === 'weapon' || drop.kind === 'infusion') &&
      distance(this.player, drop) <= 48 && this.lineOfSight(this.player, drop))
      .sort((a, b) => distance(this.player, a) - distance(this.player, b))[0];
    if (this.nearCairn()) return { kind: 'rest', label: this.lit.has(screen.id) ? 'Rest at Waycairn' : 'Light Waycairn' };
    const campaign = this.campaign.nearby();
    if (campaign) return campaign;
    if (!this.room.sealed) {
      const feature = screen.story?.filter(point => distance(this.player, point) <= 48 && this.lineOfSight(this.player, point) &&
        !(point.id === 'fennick' && this.campaign.data.smith === 'gone'))
        .sort((a, b) => distance(this.player, a) - distance(this.player, b))[0];
      if (feature) return { kind: 'story', point: feature, label: STORY_FEATURES[feature.id].label };
    }
    if (!this.room.sealed) {
      for (const [dir, exit] of Object.entries(screen.exits)) {
        if (exit.opensHere && exit.gate && !this.openedGates.has(exit.gate) &&
          distance(this.player, exit.lever ?? doorway(screen, dir, 36)) <= 46) {
          return { kind: 'gate', gate: exit.gate, label: exit.lock === 'lift' ? 'Pull lift lever' : 'Pull gate lever' };
        }
      }
    }
    if (!this.room.sealed) {
      const learned = this.movementAbilities.has('root-leap');
      for (const [dir, exit] of Object.entries(screen.exits)) {
        if (exit.lock !== 'gap' || !exit.leapPoint || distance(this.player, exit.leapPoint) > 38) continue;
        return { kind: 'gap-exit', dir, label: learned ? 'Leap across the gap' : 'Root Leap required', locked: !learned };
      }
      for (const { lock, label, banks } of screen.locks ?? []) {
        const side = banks.findIndex(point => distance(this.player, point) <= 27);
        if (side < 0) continue;
        const movement = this.lockMovement(lock);
        return { kind: 'gap', movement: movement ?? lock, landing: banks[1 - side],
          label: movement ? label : LOCK_LABEL[lock], locked: !movement };
      }
      const banks = screen.secret?.banks;
      const bank = banks?.findIndex(point => distance(this.player, point) <= 27);
      if (bank >= 0 && (bank === 0 || this.claimedTreasure.has(screen.id))) {
        return { kind: 'gap', landing: banks[1 - bank], label: learned ? 'Leap across the gap' : 'Root Leap required', locked: !learned };
      }
    }
    if (this.room.sealed) {
      for (const { lock, label, banks } of screen.locks ?? []) {
        const movement = this.lockMovement(lock);
        if (movement && distance(this.player, banks[1]) <= 27) return { kind: 'gap', movement, landing: banks[0], label };
      }
    }
    for (const dir of ['up', 'down']) {
      if (screen.exits[dir] && distance(this.player, doorway(screen, dir)) <= 46) {
        const lock = this.exitStatus(dir);
        return { kind: 'exit', dir, label: lock || (dir === 'up' ? 'Climb up' : 'Climb down'), locked: Boolean(lock) };
      }
    }
    if (screen.treasure && !this.claimedTreasure.has(screen.id) && distance(this.player, screen.treasure) <= 49 &&
      (!screen.secret?.banks || ((this.movementAbilities.has('root-leap') || this.movementAbilities.has('gale-glide')) &&
        this.clipToObstacles(this.player, screen.treasure, this.player.radius, true) === screen.treasure))) {
      return { kind: 'treasure', label: 'Open chest' };
    }
    if (equipment) return { kind: 'equipment', drop: equipment,
      label: equipment.kind === 'weapon' ? 'Compare weapon' : 'Inspect infusion' };
    return null;
  }

  // The learned movement that opens a lock, or undefined. Gale Glide also crosses what Grapple does.
  lockMovement(lock) {
    return (lock === 'grapple' ? ['grapple', 'gale-glide'] : [lock]).find(id => this.movementAbilities.has(id));
  }

  learnMovement(id, shard) {
    if (shard) this.moonShards.add(shard);
    if (this.movementAbilities.has(id)) return false;
    this.movementAbilities.add(id);
    const { name } = this.catalog.movement.get(id);
    this.emit('movementUnlock', { id, name, ...(shard && { shard }) });
    return true;
  }

  interact() {
    if (this.mode !== 'playing' || this.player.dash || this.player.drinking > 0) return false;
    const action = this.nearbyInteraction();
    if (action?.kind === 'equipment') {
      this.pendingEquipment = { drop: action.drop, from: 'playing' };
      this.setMode('equipment');
      return true;
    }
    if (action?.kind === 'campaign') return this.campaign.talk(action.point.id);
    if (action?.kind === 'story') {
      const { id } = action.point;
      const start = storyStart(id, this.deadBosses);
      this.opening = false;
      const node = storyPage(id, start);
      const newMeeting = id === 'fennick' && !this.campaign.data.met.fennick;
      if (id === 'fennick') {
        this.campaign.data.met.fennick = this.room.screen.id;
        node.replies = this.campaign.fennickReplies(node);
      }
      this.dialogue = { id, node };
      const learned = this.rememberStory();
      if (newMeeting && !learned) this.save();
      this.setMode('dialogue');
      return true;
    }
    if (action?.kind === 'rest') return this.rest();
    if (action?.kind === 'exit') return this.crossExit(action.dir);
    if (action?.kind === 'gate') return this.openGate(action.gate);
    if (action?.kind === 'gap-exit' && !action.locked) {
      return this.startDash('root-leap', doorway(this.room.screen, action.dir, this.player.radius), action.dir);
    }
    if (action?.kind === 'gap' && !action.locked) return this.startDash(action.movement ?? 'root-leap', action.landing);
    if (action?.kind === 'treasure') {
      const { id, treasure } = this.room.screen;
      this.claimedTreasure.add(id);
      this.echoes += treasure.echoes;
      this.addDrop({ kind: 'ability', id: treasure.ability }, treasure, undefined, { allowIsolated: true });
      const random = randomSource(screenSeed(this.seed, id + '-chest', 0));
      this.addDrop({ ...rollWeaponDrop(random, 'chest'), permanent: true },
        { x: treasure.x + 24, y: treasure.y }, undefined, { allowIsolated: true });
      if (treasure.item) {
        this.addDrop({ kind: 'item', id: treasure.item }, { x: treasure.x, y: treasure.y + 54 }, undefined, { allowIsolated: true });
      }
      if (treasure.rich) {
        const infusions = rollable(this.catalog.infusions.list);
        this.addDrop({ kind: 'infusion', id: infusions[Math.floor(random() * infusions.length)].id, permanent: true },
          { x: treasure.x - 30, y: treasure.y }, undefined, { allowIsolated: true });
      }
      this.keepDrops();
      this.save();
      this.emit('treasure', { id, echoes: treasure.echoes });
      return true;
    }
    return false;
  }

  keepDrops() {
    const id = this.room.screen.id;
    const drops = this.room.cleared || this.claimedTreasure.has(id) ? this.drops :
      this.drops.filter(drop => drop.kind === 'weapon' || drop.kind === 'infusion');
    if (drops.length) this.groundDrops.set(id, drops);
    else this.groundDrops.delete(id);
  }

  openGate(id) {
    if (this.mode !== 'playing' || this.room.sealed || !Object.values(this.room.screen.exits)
      .some(exit => exit.gate === id && exit.opensHere)) return false;
    this.openedGates.add(id);
    this.save();
    return true;
  }

  movementDefinition(id) {
    return id === CLASS_DASH ? classDash(this.player.definition) : this.catalog.movement.get(id);
  }

  get movementDash() {
    return this.movementDefinition(this.movementSkill);
  }

  movementOptions() {
    const { name, description } = this.player.definition.dash;
    return [{ id: CLASS_DASH, name, description, learned: true },
      ...[...this.catalog.movement.values()].map(({ id, name, description }) =>
        ({ id, name, description, learned: this.movementAbilities.has(id) }))];
  }

  equipMovement(id) {
    if (this.mode !== 'rest' || (id !== CLASS_DASH &&
      !(this.catalog.movement.has(id) && this.movementAbilities.has(id)))) return false;
    this.dropDecoy();
    this.movementSkill = id;
    this.save();
    return true;
  }

  startMovementCooldown(tech) {
    const { player } = this;
    player.dashCooldown = this.stat(player, 'cooldown', tech.cooldown);
    player.dashTimer = player.dashCooldown;
  }

  dropDecoy() {
    if (!this.decoy) return;
    this.decoy = null;
    this.startMovementCooldown(this.catalog.movement.get(this.decoyMovement));
  }

  // Where enemies believe the player is: the decoy while it lasts, or where a diver went under.
  quarry() {
    const { player } = this;
    const dive = player.dash?.tech.submerged ? player.dash.origin : null;
    const point = dive ?? this.decoy;
    if (!point) return player;
    return { ...player, x: point.x, y: point.y, vx: 0, vy: 0, isDecoy: true, hidden: Boolean(dive),
      submerged: Boolean(dive), statuses: new Map(), movedAt: this.time,
      attackedAt: -Infinity, castAt: -Infinity, dashedAt: -Infinity };
  }

  startCycle(rested = false) {
    this.cycle++;
    this.campaign.cycle(rested);
    this.cleared.clear();
    this.decoy = null;
    // The one-time treasure and boss rewards can still be collected after a rest.
    for (const id of this.groundDrops.keys()) {
      if (this.claimedTreasure.has(id) || this.world[id].type === 'boss') continue;
      const permanent = this.groundDrops.get(id).filter(drop => drop.permanent);
      if (permanent.length) this.groundDrops.set(id, permanent);
      else this.groundDrops.delete(id);
    }
    this.player.statuses.clear();
    this.player.modifiers = this.player.modifiers.filter(mod => mod.remaining === Infinity);
    this.player.hp = this.stat(this.player, 'maxHp');
    this.player.attackTimer = this.player.dashTimer = 0;
    for (const slot of this.player.slots) if (slot) slot.remaining = 0;
    this.flask.charges = this.flask.max;
    this.opening = false;
  }

  rest() {
    if (this.mode !== 'playing' || !this.nearCairn()) return false;
    this.checkpoint = this.room.screen.id;
    this.lit.add(this.checkpoint);
    this.startCycle(true);
    this.enterRoom(this.checkpoint);
    this.setMode('rest');
    this.save();
    this.emit('rest', { id: this.checkpoint });
    return true;
  }

  rememberStory() {
    const { note } = this.dialogue.node;
    if (!note || this.journal.has(note)) return false;
    this.journal.add(note);
    this.save();
    return true;
  }

  reply(index) {
    if (this.mode !== 'dialogue') return false;
    const { id, node } = this.dialogue;
    const reply = Number.isInteger(index) ? node.replies[index] : undefined;
    if (!reply) return false;
    if (reply.kind === 'shop') { this.setMode('shop'); return true; }
    if (reply.kind) return this.campaign.choose(reply);
    if (reply.action === 'shop') {
      this.setMode('shop');
    } else if (reply.action === 'close') {
      this.togglePause();
    } else {
      const next = reply.to === 'start' ? storyStart(id, this.deadBosses) : reply.to;
      const page = storyPage(id, next);
      if (id === 'fennick' && next !== 'keeping') page.replies = this.campaign.fennickReplies(page);
      this.dialogue.node = page;
      this.rememberStory();
      this.setMode('dialogue');
    }
    return true;
  }

  canOpenJournal() {
    return ['playing', 'paused', 'rest', 'map', 'dialogue', 'journal', 'shop', 'market'].includes(this.mode);
  }

  openJournal() {
    if (!this.canOpenJournal()) return false;
    if (this.mode === 'journal') {
      this.togglePause();
      return true;
    }
    this.journalReturn = this.mode;
    this.setMode('journal');
    return true;
  }

  buyForgeUpgrade(id) {
    if (this.mode !== 'shop' || this.dialogue?.id !== 'fennick') return false;
    const offer = forgeOffers(this).find(offer => offer.id === id);
    if (!offer || offer.capped || this.echoes < offer.cost) return false;
    if (offer.kind === 'infusion') {
      this.pendingEquipment = { drop: { kind: 'infusion', id: offer.infusion }, from: 'shop', offer: id };
      this.setMode('equipment');
      return true;
    }
    this.echoes -= offer.cost;
    if (offer.kind === 'health') {
      this.forgeHealthPurchases++;
      this.player.maxHp += offer.amount;
      this.player.hp = Math.min(this.stat(this.player, 'maxHp'), this.player.hp + offer.amount);
    } else if (offer.kind === 'flask') {
      this.flask.max++;
      this.flask.charges++;
    } else if (offer.kind === 'reforge') {
      this.campaign.data.reforged.push(offer.relic);
      this.player.armor += 3;
    } else {
      this.player.learned.set(id, offer.next);
      const slot = this.player.slots.find(slot => slot?.id === id);
      if (slot) slot.level = offer.next;
      this.emit('loadout', { slots: this.player.slots });
    }
    this.save();
    this.emit('forgePurchase', { offer });
    return true;
  }

  resolveEquipment(take) {
    if (this.mode !== 'equipment' || typeof take !== 'boolean' || !this.pendingEquipment) return false;
    const { drop, from, offer: offerId } = this.pendingEquipment;
    if (take) {
      if (offerId) {
        const offer = forgeOffers(this).find(entry => entry.id === offerId && !entry.capped);
        if (!offer || this.echoes < offer.cost) return false;
        this.echoes -= offer.cost;
      } else {
        if (!this.drops.includes(drop)) return false;
        this.drops = this.drops.filter(entry => entry !== drop);
      }
      if (drop.kind === 'weapon') {
        const old = this.player.weapon;
        this.player.weapon = { id: drop.id, quality: drop.quality };
        this.player.infusion = null;
        this.addDrop({ kind: 'weapon', ...old }, { x: drop.x, y: drop.y }, undefined, { allowIsolated: true });
      } else this.player.infusion = drop.id;
      this.projectiles = this.projectiles.filter(shot => shot.source !== this.player || !shot.weaponId);
      this.zones = this.zones.filter(zone => zone.source !== this.player || zone.kind !== 'lantern-patch');
      this.keepDrops();
      this.emit('pickup', { drop });
      this.save();
    }
    this.pendingEquipment = null;
    this.setMode(from);
    return true;
  }

  openMap() {
    if (this.mode === 'map') return this.togglePause();
    if (!['playing', 'rest'].includes(this.mode)) return false;
    this.mapReturn = this.mode;
    this.setMode('map');
    return true;
  }

  canTravel() {
    return ['map', 'rest'].includes(this.mode) && this.nearCairn() && this.lit.has(this.room.screen.id);
  }

  travel(id) {
    if (!this.canTravel() || !this.lit.has(id) || id === this.room.screen.id) return false;
    this.checkpoint = id;
    this.opening = false;
    this.enterRoom(id);
    this.setMode('playing');
    this.save();
    this.emit('travel', { id });
    return true;
  }

  equipAbility(index, id) {
    if (this.mode !== 'rest' || !Number.isInteger(index) || index < 0 || index >= SLOT_KEYS.length) return false;
    const slots = this.player.slots;
    if (id === null) slots[index] = null;
    else {
      const level = this.player.learned.get(id);
      if (!level) return false;
      const other = slots.findIndex(slot => slot?.id === id);
      if (other === index) return true;
      if (other >= 0) slots[other] = slots[index];
      slots[index] = { id, level, remaining: 0 };
    }
    this.emit('loadout', { slots, index });
    this.save();
    return true;
  }

  drink() {
    const { player } = this;
    if (this.mode !== 'playing' || !this.flask.charges || player.dash || player.drinking > 0 ||
      player.hp >= this.stat(player, 'maxHp')) return false;
    this.flask.charges--;
    player.drinking = FLASK.duration;
    player.weaponCharge = null;
    this.emit('drink', { player });
    return true;
  }

  die() {
    const fresh = screenLayout(this.room.screen, this.seed);
    const point = fits(fresh, this.player, this.player.radius) ? this.player : this.room.entry;
    this.echoMarker = this.echoes ? { screen: this.room.screen.id, x: point.x, y: point.y, amount: this.echoes } : null;
    this.echoes = 0;
    this.campaign.leave(this.room.screen.id);
    clearArena(this);
    this.resetTransient();
    this.pendingDrop = null;
    this.drops = [];
    this.startCycle();
    this.player.hp = 0;
    this.player.dash = null;
    this.player.untargetable = false;
    this.setMode('dead');
    this.save();
    this.emit('death', { screen: this.room.screen.id, kills: this.kills, seed: this.seed });
  }

  respawn() {
    if (this.mode !== 'dead') return false;
    this.player.hp = this.stat(this.player, 'maxHp');
    this.enterRoom(this.checkpoint);
    this.setMode('playing');
    return true;
  }

  select() {
    this.dialogue = null;
    this.player = null;
    this.room = null;
    this.pendingDrop = null;
    this.pendingEquipment = null;
    this.resetTransient();
    this.drops = [];
    this.setMode('select');
  }

  togglePause() {
    if (this.mode === 'playing') this.setMode('paused');
    else if (this.mode === 'paused') this.setMode('playing');
    else if (this.mode === 'loot') this.resolveDrop();
    else if (this.mode === 'equipment') this.resolveEquipment(false);
    else if (this.mode === 'rest') this.setMode('playing');
    else if (this.mode === 'map') this.setMode(this.mapReturn);
    else if (this.mode === 'journal') this.setMode(this.journalReturn);
    else if (['shop', 'market'].includes(this.mode)) this.setMode('dialogue');
    else if (this.mode === 'dialogue') {
      this.dialogue = null;
      this.setMode('playing');
    }
    else if (this.mode === 'dead') this.respawn();
  }

  effect(kind, payload) {
    this.emit('effect', { kind, ...payload });
  }

  announce(kind, entry, payload = {}) {
    this.emit(kind, { [kind]: entry, ...payload });
    this.effect(entry.kind ?? kind, {
      x: entry.x, y: entry.y, radius: entry.radius, angle: entry.angle, color: entry.color, event: kind
    });
  }

  zone(source, center, options) {
    const { duration, interval = STEP, radius, affects = 'enemies', type, color = DAMAGE_COLOR[type] } = options;
    if (!this.room || !source || ![center.x, center.y, duration, interval, radius].every(Number.isFinite) ||
      !(duration > 0) || !(interval > 0) || radius < 0 || this.zones.length >= LIMITS.zones) return null;
    const zone = { ...options, source, center: { x: center.x, y: center.y }, x: center.x, y: center.y,
      radius, duration, interval, remaining: duration, nextTick: interval, updatedAt: this.time, affects, color };
    zone.cancel = () => {
      if (zone.remaining <= 0) return;
      zone.remaining = 0;
      this.emit('zoneCancel', { zone, source });
    };
    this.zones.push(zone);
    this.announce('zone', zone);
    return zone;
  }

  telegraph(source, options) {
    const { delay, x = source.x, y = source.y } = options;
    if (!this.room || ![delay, x, y].every(Number.isFinite) || delay < 0 ||
      this.telegraphs.length >= LIMITS.telegraphs) return null;
    const tell = { ...options, source, x, y, remaining: delay, updatedAt: this.time, cancelled: false };
    tell.cancel = () => {
      if (tell.cancelled) return;
      tell.cancelled = true;
      this.emit('telegraphCancel', { telegraph: tell, source });
    };
    this.telegraphs.push(tell);
    this.announce('telegraph', tell);
    return tell;
  }

  summon(owner, options) {
    if (!this.room || !owner || owner.hp <= 0 || ![options.hp, options.duration].every(Number.isFinite) ||
      !(options.hp > 0) || !(options.duration > 0) ||
      this.summons.length >= LIMITS.summons) return null;
    const { id, name, color, kind, type, range = 20, cooldown = 1 } = options;
    const pet = Object.assign(actor(options, owner, owner.side, this.nextEntityId++), {
      id, name, color, kind, type, range, cooldown, owner, remaining: options.duration, isSummon: true
    });
    Object.assign(pet, this.groundPoint(pet, pet.radius));
    this.summons.push(pet);
    this.announce('summon', pet);
    return pet;
  }

  createEnemy(definition, point, boss) {
    const danger = Math.max(1, this.room.screen.danger);
    const hpScale = definition.id === 'mother-gumroot' ? .84 :
      definition.id === 'root-surveyor' && this.room.screen.id === 'R7' ? .94 :
      definition.id === 'unbound-catalog' && this.room.screen.id === 'D7' ? .9 :
      boss || definition.encounterScaled ? 1 : dangerScale(danger).hp;
    const enemy = actor(definition, point, 'enemy', this.nextEntityId++, hpScale);
    enemy.isBoss = boss;
    if (boss) enemy.bossDamageScale = definition.id === 'mother-gumroot' ? .74 :
      (definition.id === 'root-surveyor' && this.room.screen.id === 'R7' ? .89 : 1);
    else if (!definition.encounterScaled) enemy.damage *= dangerScale(danger).damage;
    // Feeding Ilse's candle makes the mourners of Gallowmere a little harder.
    if (!boss && this.room.screen.region === 'gallowmere' && this.campaign.data.ilse.state === 'kept') {
      enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * 1.08);
      enemy.damage *= 1.06;
    }
    for (const affix of enemy.affixes) {
      enemy.armor += affix.armor ?? 0;
      enemy.resist += affix.resist ?? 0;
      enemy.speed *= affix.speed ?? 1;
    }
    if (!boss) eliteSpawned(this, enemy);
    return enemy;
  }

  spawnEnemy(definitionId, position) {
    if (!this.room) return null;
    if (this.room.enemies.length >= LIMITS.enemies) {
      this.room.enemies = this.room.enemies.filter(enemy => enemy.hp > 0);
      if (this.room.enemies.length >= LIMITS.enemies) return null;
    }
    const { enemies, bosses } = this.catalog;
    const boss = bosses.has(definitionId);
    const enemy = this.createEnemy((boss ? bosses : enemies).get(definitionId), position, boss);
    enemy.owner = position.owner;
    enemy.noLoot = position.noLoot ?? enemy.definition.noLoot ?? false;
    const point = this.isWalkable(position, enemy.radius) ? { x: position.x, y: position.y } :
      availablePoint(this, position, enemy.radius, { maxShift: 64 });
    if (!point) return null;
    Object.assign(enemy, point);
    this.room.enemies.push(enemy);
    this.room.cleared = false;
    this.announce('spawn', enemy, { enemy });
    return enemy;
  }

  displace(target, point, pixels) {
    if (!this.room || target.hp <= 0 || target.isBoss || !Number.isFinite(pixels) || distance(target, point) <= EPSILON) return 0;
    const before = { x: target.x, y: target.y };
    const angle = direction(target, point);
    this.move(target, Math.cos(angle) * pixels, Math.sin(angle) * pixels, { ignoreSlow: true });
    const moved = distance(before, target);
    if (moved >= target.radius && target.ai?.action) stagger(this, target, 'INTERRUPTED');
    if (moved > 0) this.announce('displace', target, { target, from: before, distance: moved });
    return moved;
  }

  knockback(target, fromPoint, pixels) {
    return this.displace(target, fromPoint, -Math.max(0, pixels));
  }

  pull(target, toPoint, pixels) {
    return this.displace(target, toPoint, Math.min(Math.max(0, pixels), distance(target, toPoint)));
  }

  updateTelegraphs() {
    const room = this.room;
    for (const tell of [...this.telegraphs]) {
      if (!this.telegraphs.includes(tell) || tell.cancelled || (tell.source.hp <= 0 && !tell.persistOnDeath)) continue;
      tell.remaining -= this.time - tell.updatedAt;
      tell.updatedAt = this.time;
      if (tell.remaining > EPSILON) continue;
      tell.cancelled = true;
      this.emit('telegraphResolve', { telegraph: tell });
      tell.onResolve?.({ game: this, ...tell, telegraph: tell });
      if (this.mode !== 'playing' || this.room !== room) return;
    }
    this.telegraphs = this.telegraphs.filter(tell => !tell.cancelled && (tell.source.hp > 0 || tell.persistOnDeath));
  }

  updateZones() {
    const room = this.room;
    for (const zone of [...this.zones]) {
      if (!this.zones.includes(zone) || zone.remaining <= 0) continue;
      const dt = this.time - zone.updatedAt;
      zone.updatedAt = this.time;
      zone.nextTick -= Math.min(dt, zone.remaining);
      // Carry overdue pulses forward while keeping each simulation step bounded.
      for (let tick = 0; tick < 8 && zone.nextTick <= EPSILON && zone.remaining > 0; tick++) {
        zone.nextTick += zone.interval;
        const targets = (zone.affects === 'all' ? [this.player, ...this.room.enemies, ...this.summons] :
          zone.affects === 'allies' ? this.allies(zone.source) : this.targets(zone.source))
          .filter(target => !(target === this.player && zone.source !== target && target.dash?.tech.airborne))
          .filter(target => target.hp > 0 && !target.untargetable && distance(zone, target) <= zone.radius + target.radius && this.lineOfSight(zone, target));
        for (const target of targets) {
          if (zone.remaining <= 0 || !this.zones.includes(zone)) break;
          this.impact(zone.source, target, { ...zone, secondary: true, periodic: true }, true);
          if (this.mode !== 'playing' || this.room !== room) return;
        }
        if (!this.zones.includes(zone) || zone.remaining <= 0) break;
        const event = { game: this, source: zone.source, zone, center: zone.center, targets };
        if (zone.onTick) {
          this.periodicDepth++;
          try {
            zone.onTick(event);
          } finally {
            this.periodicDepth--;
          }
        }
        this.emit('zoneTick', event);
        if (this.mode !== 'playing' || this.room !== room) return;
      }
      if (zone.remaining <= 0) continue;
      zone.remaining -= dt;
      if (zone.remaining <= EPSILON) {
        const event = { game: this, source: zone.source, zone };
        this.emit('zoneExpire', event);
        zone.onExpire?.(event);
        if (this.mode !== 'playing' || this.room !== room) return;
      }
    }
    this.zones = this.zones.filter(zone => zone.remaining > EPSILON);
  }

  updateSummons(dt) {
    const room = this.room;
    for (const pet of [...this.summons]) {
      if (!this.summons.includes(pet) || pet.hp <= 0 || pet.owner.hp <= 0) continue;
      pet.remaining -= dt;
      if (pet.remaining <= EPSILON) continue;
      pet.attackTimer = Math.max(0, pet.attackTimer - dt);
      const nearest = this.closestTarget(pet);
      const target = pet.campaignAlly && (!(pet.damage > 0) || (nearest && distance(pet.owner, nearest) > 196)) ? null : nearest;
      const destination = target ?? pet.owner;
      const separation = distance(pet, destination);
      const reach = target ? pet.range + target.radius : pet.campaignAlly ? 34 : 44;
      pet.aim = direction(pet, destination);
      if ((separation > reach || (target && !this.lineOfSight(pet, target))) && pet.speed > 0) {
        steer(this, pet, destination, dt);
      } else if (target && pet.damage > 0 && separation <= reach && pet.attackTimer <= EPSILON && !this.flag(pet, 'preventsAttack')) {
        pet.attackTimer = Math.max(STEP, this.stat(pet, 'cooldown', pet.cooldown) / Math.max(0.05, this.stat(pet, 'attackSpeed', 1)));
        const amount = this.damage(pet, target, pet.damage, pet.type);
        this.announce('summonAttack', pet, { summon: pet, target, amount });
        if (this.mode !== 'playing' || this.room !== room) return;
      }
    }
    const expired = this.summons.filter(pet => pet.hp <= 0 || pet.owner.hp <= 0 || pet.remaining <= EPSILON);
    this.summons = this.summons.filter(pet => pet.hp > 0 && pet.owner.hp > 0 && pet.remaining > EPSILON);
    for (const summon of expired) this.emit('summonExpire', { summon });
  }

  closestTarget(source, point = source, exclude = new Set(), visible = false) {
    let closest;
    let best = Infinity;
    for (const opponent of this.targets(source)) {
      const target = opponent === this.player && source.side === 'enemy' ? this.quarry() : opponent;
      if (target.hp <= 0 || target.untargetable || exclude.has(opponent) || (visible && !this.lineOfSight(point, target))) continue;
      const candidate = distance(point, target);
      if (candidate > best || (candidate === best && target.entityId >= closest?.entityId)) continue;
      closest = target;
      best = candidate;
    }
    return closest;
  }

  flag(target, key) {
    for (const effect of target.statuses.values()) if (effect.definition[key]) return true;
    return false;
  }

  canCrossGaps(actor) {
    return (actor.definition?.flies && !(actor.ai?.groundedUntil > this.time)) ||
      (actor.definition?.aquatic && actor.untargetable) || (actor.dash?.crossesGap ? actor.dash.flight : false);
  }

  equippedWeapon(player = this.player, equipment = player.weapon) {
    const definition = equipment ? this.catalog.weapons?.get(equipment.id) ?? starterWeapon(equipment.id) : player.definition.weapon;
    return weaponStats(definition, equipment?.quality ?? 'standard', player.definition.id);
  }

  attackInterval(player, weapon = this.equippedWeapon(player)) {
    return this.stat(player, 'cooldown', weapon.cooldown) /
      Math.max(.05, this.stat(player, 'attackSpeed', 1));
  }

  weaponStride(player = this.player, weapon = this.equippedWeapon(player)) {
    if (player.weaponCharge != null) return weapon.shape === 'arrow' ? .54 : .43;
    return player.attackTimer > 0 ? weapon.stride : 1;
  }

  movementMultiplier(target) {
    let multiplier = target.speed > 0 ? this.stat(target, 'speed') / target.speed : 1;
    let penalty = 1;
    for (const effect of target.statuses.values()) {
      const speed = effect.definition.speedMultiplier;
      const factor = typeof speed === 'function' ? speed(effect) : speed ?? 1;
      if (factor < 1) penalty = Math.min(penalty, factor);
      else multiplier *= factor;
    }
    multiplier *= penalty;
    if (!target.definition.aquatic && onTerrain(this.room, target, 'shallow')) multiplier *= .75;
    // Boss jam sticks to the player only.
    if (target === this.player && onTerrain(this.room, target, 'jam')) multiplier *= .65;
    return multiplier;
  }

  move(target, dx, dy, { ignoreSlow = false, slide = true } = {}) {
    const { left, right, top, bottom } = this.room.bounds;
    if (!ignoreSlow && this.flag(target, 'preventsMove')) return;
    const multiplier = ignoreSlow ? 1 : this.movementMultiplier(target);
    const destination = {
      x: clamp(target.x + dx * multiplier, left + target.radius, right - target.radius),
      y: clamp(target.y + dy * multiplier, top + target.radius, bottom - target.radius)
    };
    const flyer = this.canCrossGaps(target);
    const direct = this.clipToObstacles(target, destination, target.radius, true, flyer);
    if (direct === destination || !slide) {
      Object.assign(target, direct);
      return;
    }
    // Apply the unobstructed component first so keyboard movement follows cover edges.
    const xOnly = this.clipToObstacles(target, { x: destination.x, y: target.y }, target.radius, true, flyer);
    const yOnly = this.clipToObstacles(xOnly, { x: xOnly.x, y: destination.y }, target.radius, true, flyer);
    Object.assign(target, distance(target, yOnly) >= distance(target, direct) ? yOnly : direct);
  }

  clipToObstacles(from, to, padding, movement = padding > 0, flyer = false) {
    const length = distance(from, to);
    if (!length || !this.room) return to;
    const ux = (to.x - from.x) / length;
    const uy = (to.y - from.y) / length;
    const travel = obstacleDistance(this.room, from, ux, uy, padding, movement, flyer);
    return travel < length ? { x: from.x + ux * travel, y: from.y + uy * travel } : to;
  }

  lineOfSight(from, to) {
    return this.clipToObstacles(from, to, 0) === to;
  }

  isWalkable(point, radius = 0, flyer = false) {
    return fits(this.room, point, radius, flyer);
  }

  groundPoint(point, radius = 0, flyer = false) {
    const { left, top, right, bottom } = this.room.bounds;
    const clampPoint = point => ({ x: clamp(point.x, left + radius, right - radius),
      y: clamp(point.y, top + radius, bottom - radius) });
    const ideal = clampPoint(point);
    if (this.isWalkable(ideal, radius, flyer)) return ideal;
    for (let width = 12; width <= 240; width += 12) {
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        const candidate = clampPoint({ x: ideal.x + Math.cos(angle) * width, y: ideal.y + Math.sin(angle) * width });
        if (this.isWalkable(candidate, radius, flyer)) return candidate;
      }
    }
    return { x: this.room.entry.x, y: this.room.entry.y };
  }

  addDrop(drop, point, enemy, { allowIsolated = false } = {}) {
    const padding = this.player.radius;
    let target = this.groundPoint(point, padding);
    const home = this.room.home ?? this.room.entry;
    const start = { ...home, radius: padding };
    if (!allowIsolated && this.clipToObstacles(start, target, padding, true) !== target && !movementPath(this, start, target)) {
      target = { ...home };
    }
    const pickup = { ...drop, ...target };
    this.drops.push(pickup);
    this.emit('drop', { drop: pickup, enemy });
  }

  hitObstacle(feature, source, damage) {
    hitCover(this, feature, source, damage);
  }

  applyStatus(target, id, duration, { source = target, power = 0, data } = {}) {
    if (target.isDecoy || target.hp <= 0 || duration <= 0 || (target.untargetable && source?.side !== target.side)) return;
    if (target.isBoss && !target.definition.poise) {
      if (id === 'stun' || id === 'silence') return;
      if (id === 'slow' || id === 'root') duration *= 0.5;
    }
    const definition = this.catalog.statuses.get(id);
    const current = target.statuses.get(id);
    const incoming = { source, power, duration, data };
    const refresh = { definition, source, power, data, duration, remaining: duration, nextTick: definition.interval, updatedAt: this.time };
    if (current) {
      const elapsed = this.time - current.updatedAt;
      refresh.remaining = Math.max(current.remaining - elapsed, duration);
      refresh.nextTick = current.nextTick - elapsed;
      if (current.power > power) {
        refresh.power = current.power;
        refresh.source = current.source;
        refresh.data = current.data;
      }
    }
    target.statuses.set(id, refresh);
    if (target.ai && (id === 'stun' || (id === 'silence' && target.ai.action?.magical)) &&
        (target.ai.action || target.ai.motion || target.ai.parryUntil)) stagger(this, target, 'INTERRUPTED');
    definition.onApply?.({ game: this, target, effect: refresh, incoming });
    this.emit('status', { target, id });
    return refresh;
  }

  expireStatus(target, id, effect) {
    if (target.statuses.get(id) !== effect) return;
    target.statuses.delete(id);
    effect.definition.onExpire?.({ game: this, target, effect });
  }

  updateStatuses(target) {
    for (const [id, effect] of [...target.statuses]) {
      if (target.hp <= 0 || target.statuses.get(id) !== effect) continue;
      const dt = this.time - effect.updatedAt;
      if (dt <= 0) continue;
      effect.updatedAt = this.time;
      const elapsed = Math.min(dt, effect.remaining);
      effect.remaining -= dt;
      if (effect.definition.onTick) {
        effect.nextTick -= elapsed;
        for (let tick = 0; tick < 8 && effect.nextTick <= 1e-8 && target.hp > 0 && target.statuses.get(id) === effect; tick++) {
          effect.nextTick += effect.definition.interval;
          this.periodicDepth = (this.periodicDepth ?? 0) + 1;
          try {
            effect.definition.onTick({ game: this, target, source: effect.source, power: effect.power, effect });
          } finally {
            this.periodicDepth--;
          }
        }
      }
      if (effect.remaining <= EPSILON) this.expireStatus(target, id, effect);
    }
  }

  cancelSource(source, keepDeathEffects = false) {
    this.projectiles = this.projectiles.filter(shot => shot.source !== source);
    this.zones = this.zones.filter(zone => zone.source !== source);
    this.telegraphs = this.telegraphs.filter(tell => tell.source !== source || (keepDeathEffects && tell.persistOnDeath));
    this.summons = this.summons.filter(pet => pet.owner !== source);
  }

  updatePhase(enemy, payload) {
    const phases = enemy.definition?.phases;
    if (!phases?.length || enemy.hp <= 0) return;
    let next = enemy.phase ?? 0;
    const fraction = enemy.hp / this.stat(enemy, 'maxHp');
    for (let i = next; i < phases.length; i++) {
      if (fraction <= phases[i].below) next = i + 1;
    }
    if (next === enemy.phase) return;
    this.cancelSource(enemy);
    enemy.phase = next;
    enemy.windup = 0;
    if (enemy.definition.poise) {
      cancelAction(enemy);
      mind(enemy).recoverUntil = this.time + .65;
    }
    const event = { game: this, ...payload, enemy, boss: enemy, phase: next };
    phases[next - 1]?.onEnter?.(event);
    this.announce('phase', enemy, event);
  }

  damage(source, target, raw, type, options = {}) {
    if (!target || target.isDecoy || target.hp <= 0 || target.untargetable || target.invulnerable > 0 || !Number.isFinite(raw)) return 0;
    if (target === this.player && source?.side === 'enemy' && this.time < this.room?.arrivalUntil) return 0;
    if (target.isBomb) return deflectBomb(this, source, target);
    const room = this.room;
    const triggered = Boolean(this.procDepth || this.damageEventDepth);
    const periodic = Boolean(options.periodic || this.periodicDepth);
    const secondary = Boolean(periodic || options.secondary || options.kind === 'secondary' || triggered);
    const kind = options.weapon ? 'weapon' : options.kind;
    const hit = { ...options, kind, damage: raw };
    if (!secondary) {
      const adjusted = options.beforeHit?.({ game: this, source, target, damage: raw, hit });
      if (Number.isFinite(adjusted)) hit.damage = adjusted;
      this.hook(source, 'onBeforeHit', { source, target, type, hit });
    }
    if (target.hp <= 0 || this.room !== room) return 0;
    const damage = this.stat(source, 'damage', hit.damage) * (source?.bossDamageScale ?? 1);
    const conversion = !secondary && options.infusion === 'moonlight' && type !== DAMAGE.PURE ? .3 : 0;
    let pure = Math.max(0, damage * conversion);
    let amount = mitigate(damage * (1 - conversion), type, {
      armor: this.stat(target, 'armor'), resist: this.stat(target, 'resist')
    });
    if (target.side === 'enemy') {
      // The converted portion shares the attack's defense reaction, but ignores armor, resistance and Ward.
      if (pure) pure = enemyDefense(this, source, target, DAMAGE.PURE, { ...options, defensePreview: true }, pure);
      amount = enemyDefense(this, source, target, type, options, amount);
    }
    let absorbed = 0;
    if (type !== DAMAGE.PURE) {
      for (const [id, effect] of target.statuses) {
        if (!effect.definition.absorbsDamage) continue;
        const blocked = Math.min(Math.max(0, effect.power), amount);
        absorbed += blocked;
        amount -= blocked;
        effect.power -= blocked;
        if (effect.power <= 0) this.expireStatus(target, id, effect);
        if (!amount) break;
      }
    }
    amount = Math.min(amount + pure, Math.max(0, target.hp));
    target.hp -= amount;
    const killed = target.hp <= 0;
    const payload = { ...options, kind, source, target, amount, type, absorbed, secondary, periodic, direct: !secondary };
    if (absorbed > 0) this.emitDamageEvent('wardAbsorb', payload);
    if (amount <= 0 || this.room !== room) return amount;
    target.hitFlash = 0.13;
    const positionedSource = Number.isFinite(source?.x) && Number.isFinite(source?.y);
    target.hitRecoilAngle = positionedSource ? direction(source, target) : target.aim + Math.PI;
    if (killed && target.side === 'enemy') {
      this.cancelSource(target, true);
      if (target.isBoss && this.room) clearArena(this, target);
      enemyDied(this, target);
      if (target.isBoss && this.room) {
        for (const add of this.room.enemies) {
          if (add.owner !== target) continue;
          add.hp = 0;
          this.cancelSource(add);
        }
      }
    }
    this.effect('hit', { x: target.x, y: target.y, amount, color: DAMAGE_COLOR[type], side: target.side });
    this.emitDamageEvent('damage', payload);
    if (!secondary || (periodic && !this.procDepth && !this.damageEventDepth)) this.hook(source, 'onHit', payload);
    if (!triggered || killed) this.hook(target, 'onDamaged', payload);
    if (source?.hp > 0 && (!secondary || periodic) && !this.procDepth && !this.damageEventDepth) {
      const lifesteal = this.stat(source, 'lifesteal', 0);
      if (lifesteal > 0) this.heal(source, amount * lifesteal);
    }
    if (killed) {
      this.hook(source, 'onKill', payload);
      this.emitDamageEvent('kill', payload);
      if (this.room !== room) return amount;
      this.campaign.killed(target);
      if (target === this.player) {
        this.die();
      } else if (target.side === 'enemy' && !target.isSummon && !target.noLoot) {
        this.kills++;
        const danger = this.room.screen.danger;
        this.echoes += target.isBoss ? 250 * Math.max(1, danger) : 12 * Math.max(1, danger);
        if (target.isBoss) {
          this.deadBosses.add(target.definition.id);
          if (target.definition.id === 'mother-gumroot') {
            const item = this.catalog.relics.get('jam-heart');
            item.collect({ game: this, player: this.player, item });
            this.emit('pickup', { drop: { kind: 'relic', id: item.id } });
          } else {
            const shard = SHARD_BOSSES[target.definition.id];
            const earned = shard?.screen === room.screen.id;
            if (earned && shard.movement) this.learnMovement(shard.movement, target.definition.id);
            else if (earned && shard.shard !== false) this.moonShards.add(target.definition.id);
            if (earned && shard.gate) {
              this.openedGates.add(shard.gate);
              this.campaign.note('bell-warden-down');
            }
            this.dropLoot(target, false, earned && shard.gearOnly);
            for (const [index, drop] of (earned ? shard.drops ?? [] : []).entries()) {
              this.addDrop(drop, { x: target.x - 54 + index * 36, y: target.y + 46 });
            }
          }
          if (target.definition.id === 'mother-gumroot') {
            const random = randomSource(screenSeed(this.seed, room.screen.id + '-armory', 0));
            const first = rollWeaponDrop(random, 'boss');
            const second = rollWeaponDrop(random, 'boss', first.id);
            for (const [index, drop] of [first, second].entries()) {
              this.addDrop({ ...drop, permanent: true }, { x: target.x + (index ? 36 : -36), y: target.y });
            }
          }
          this.keepDrops();
          this.save();
        } else this.dropLoot(target, this.kills === 1);
      }
    } else {
      if (target.side === 'enemy') enemyHurt(this, target, amount, options.poise);
      if (!secondary && positionedSource && !target.isBoss && (target === this.player || options.heavy)) {
        this.knockback(target, source, target === this.player ? 7 : options.heavy ? 12 : 0);
      }
      this.updatePhase(target, payload);
    }
    return amount;
  }

  emitDamageEvent(name, payload) {
    this.damageEventDepth++;
    try {
      this.emit(name, payload);
    } finally {
      this.damageEventDepth--;
    }
  }

  heal(target, amount) {
    if (target.hp <= 0) return 0;
    if (!Number.isFinite(amount)) return 0;
    const restored = Math.min(Math.max(amount, 0), Math.max(0, this.stat(target, 'maxHp') - target.hp));
    target.hp += restored;
    if (restored > 0) {
      this.emit('heal', { target, amount: restored });
      this.effect('heal', { x: target.x, y: target.y, amount: restored, color: '#9aeab6' });
    }
    return restored;
  }

  targets(source) {
    if (!this.room) return [];
    const opponents = source.side === 'player' ? this.room.enemies : [this.player];
    return [...opponents, ...this.summons.filter(pet => pet.side !== source.side)];
  }

  allies(source) {
    const allies = source.side === 'player' ? [this.player] : this.room.enemies;
    return [...allies, ...this.summons.filter(pet => pet.side === source.side)];
  }

  impact(source, target, options, applyStatusWithoutDamage = false) {
    if (target.hp <= 0) return 0;
    const amount = this.damage(source, target, options.damage, options.type, options);
    if ((amount > 0 || (applyStatusWithoutDamage && !options.damage)) && options.status) {
      const { id, duration, power } = options.status;
      this.applyStatus(target, id, duration, { source, power });
    }
    if (this.mode === 'playing' && !options.secondary && !this.procDepth && !this.periodicDepth &&
        !this.damageEventDepth && options.weaponId) finishWeaponHit(this, { ...options, source, target, amount });
    return amount;
  }

  limitTarget(source, aim, range) {
    const travel = distance(source, aim);
    const fraction = travel > range ? range / travel : 1;
    const x = source.x + (aim.x - source.x) * fraction;
    const y = source.y + (aim.y - source.y) * fraction;
    if (!this.room) return { x, y };
    const { left, right, top, bottom } = this.room.bounds;
    return this.clipToObstacles(source, { x: clamp(x, left, right), y: clamp(y, top, bottom) }, 0);
  }

  arc(source, angle, options) {
    const { range, spread, type, color = DAMAGE_COLOR[type] } = options;
    if (!options.weaponId) this.effect('arc', { x: source.x, y: source.y, angle, radius: range, spread, color });
    const cover = blockers(this.room).filter(feature => feature.kind === 'breakable');
    for (const feature of cover) {
      const b = featureBounds(feature);
      const center = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 };
      const angleTo = direction(source, center);
      const offset = angleTo - angle;
      if (Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset))) > spread) continue;
      const contact = firstObstacle(this.room, source, Math.cos(angleTo), Math.sin(angleTo));
      if (contact.feature === feature && contact.distance <= range) this.hitObstacle(feature, source, options.damage);
    }
    const targets = [...this.targets(source), ...this.hittableBombs(source)].sort((a, b) => distance(source, a) - distance(source, b) || a.entityId - b.entityId);
    for (const target of targets) {
      const offset = direction(source, target) - angle;
      if (distance(source, target) <= range + target.radius &&
        Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset))) <= spread && this.lineOfSight(source, target)) {
        this.impact(source, target, { ...options, attack: options.attack ?? options });
      }
    }
  }

  thrust(source, angle, options) {
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const padding = options.width / 2;
    const block = firstObstacle(this.room, source, ux, uy, padding);
    const reach = Math.min(options.range, block.distance);
    const hits = [...this.targets(source), ...this.hittableBombs(source)]
      .map(target => ({ target, at: projectileContact(source, ux, uy, reach, target, padding) }))
      .filter(hit => Number.isFinite(hit.at) && this.lineOfSight(source, hit.target))
      .sort((a, b) => a.at - b.at || a.target.entityId - b.target.entityId);
    for (const { target } of hits) this.impact(source, target, { ...options, attack: options });
    if (block.distance <= options.range) this.hitObstacle(block.feature, source, options.damage);
  }

  burst(source, center, options) {
    const { radius, type, color = DAMAGE_COLOR[type] } = options;
    if (!options.weaponId) this.effect('burst', { x: center.x, y: center.y, radius, color });
    for (const feature of blockers(this.room)) {
      if (feature.kind !== 'breakable' || !contains(feature, center, radius)) continue;
      const bounds = featureBounds(feature);
      const point = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
      const angle = direction(center, point);
      const contact = firstObstacle(this.room, center, Math.cos(angle), Math.sin(angle));
      if (contact.feature === feature || contains(feature, center)) this.hitObstacle(feature, source, options.damage);
    }
    for (const target of [...this.targets(source), ...this.hittableBombs(source)]) {
      if (distance(center, target) <= radius + target.radius && this.lineOfSight(center, target)) {
        this.impact(source, target, { ...options, attack: options.attack ?? options });
      }
    }
  }

  hittableBombs(source) {
    return source.side === 'player' ? this.bombs.filter(bomb => bomb.hp > 0 && !bomb.mine && !bomb.tell?.cancelled) : [];
  }

  fire(source, angle, options) {
    return launchProjectile(this, source, angle, options);
  }

  updateProjectiles(dt) {
    advanceProjectiles(this, dt);
  }

  dropLoot(enemy, guaranteedAbility, gearOnly = false) {
    const drops = rollEnemyRewards({ game: this, enemy, guaranteedAbility, state: this.rewardState })
      .filter(drop => !gearOnly || drop.kind === 'weapon' || drop.kind === 'infusion');
    for (const [index, drop] of drops.entries()) this.addDrop(drop, { x: enemy.x + index * 22, y: enemy.y }, enemy);
    this.keepDrops();
  }

  resolveDrop(index) {
    if (this.mode !== 'loot') return false;
    const { id } = this.pendingDrop;
    const slots = this.player.slots;
    const duplicate = slots.findIndex(slot => slot?.id === id);
    if (index !== undefined) {
      if (!Number.isInteger(index) || index < 0 || index >= SLOT_KEYS.length) return false;
      if (duplicate >= 0 && duplicate !== index) return false;
    }
    const ability = this.catalog.abilities.get(id);
    const learned = this.player.learned.get(id) ?? 0;
    if (learned >= ability.maxLevel) this.echoes += 20;
    else {
      const level = learned + 1;
      this.player.learned.set(id, level);
      if (duplicate >= 0) slots[duplicate].level = level;
      else if (index !== undefined) slots[index] = { id, level, remaining: 0 };
    }
    this.emit('pickup', { drop: this.pendingDrop });
    this.emit('loadout', { slots, index });
    this.drops = this.drops.filter(drop => drop !== this.pendingDrop);
    this.pendingDrop = null;
    this.keepDrops();
    this.setMode('playing');
    this.save();
    return true;
  }

  collectNearby() {
    const marker = this.echoMarker;
    if (marker?.screen === this.room.screen.id && distance(this.player, marker) <= 27) {
      this.echoes += marker.amount;
      this.echoMarker = null;
      this.save();
      this.emit('echoRecovery', { amount: marker.amount });
    }
    for (const drop of this.drops) {
      if (distance(this.player, drop) > 38) continue;
      if (drop.kind === 'item' || drop.kind === 'relic') {
        const item = (drop.kind === 'item' ? this.catalog.items : this.catalog.relics).get(drop.id);
        if (drop.id === 'heart-seed' && this.player.hp >= this.stat(this.player, 'maxHp')) continue;
        if (item.collect({ game: this, player: this.player, item }) === false) continue;
        this.drops = this.drops.filter(entry => entry !== drop);
        this.keepDrops();
        this.emit('pickup', { drop });
        this.save();
      } else if (drop.kind === 'ability' && this.room.cleared) {
        const ability = this.catalog.abilities.get(drop.id);
        const learned = this.player.learned.get(drop.id) ?? 0;
        drop.level = Math.min(ability.maxLevel, learned + 1);
        this.pendingDrop = drop;
        this.setMode('loot');
        return true;
      }
    }
    return false;
  }

  cast(index, aim = this.player) {
    const caster = this.player;
    if (this.mode !== 'playing' || !caster || caster.dash || caster.drinking > 0 || this.flag(caster, 'preventsCast')) return false;
    const slot = caster.slots[index];
    if (!slot || slot.remaining > 0) return false;
    const ability = this.catalog.abilities.get(slot.id);
    const event = { game: this, caster, ability, aim, angle: caster.aim, level: slot.level };
    if (castWithRelics(event) === false) return false;
    caster.castAt = this.time;
    caster.castId = slot.id;
    caster.attackingUntil = this.time + .55;
    caster.hidden = false;
    slot.remaining = this.stat(caster, 'cooldown', ability.cooldown);
    this.hook(caster, 'onCast', event);
    this.emit('cast', event);
    this.effect('abilityCast', { x: caster.x, y: caster.y, angle: caster.aim,
      color: DAMAGE_COLOR[ability.type] ?? '#a3e6bd', abilityId: ability.id });
    slot.cooldown = slot.remaining;
    return true;
  }

  // The anchor nearest the aim, or else a spot just short of the first enemy on the line.
  grappleTarget(tech) {
    const { player, room } = this;
    const spread = 25 * Math.PI / 180 + EPSILON;
    const anchor = (room.anchors ?? []).map(point => {
      const offset = direction(player, point) - player.aim;
      return { point, range: distance(player, point), angle: Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset))) };
    }).filter(({ range, angle }) => range > player.radius * 2 && range <= tech.distance && angle <= spread)
      .sort((a, b) => a.angle - b.angle || a.range - b.range)[0];
    if (anchor) return { point: { x: anchor.point.x, y: anchor.point.y }, crosses: tech.crosses };
    const ux = Math.cos(player.aim), uy = Math.sin(player.aim);
    const hit = room.enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable && this.lineOfSight(player, enemy))
      .map(enemy => ({ enemy, along: projectileContact(player, ux, uy, tech.distance, enemy, player.radius) }))
      .filter(entry => Number.isFinite(entry.along)).sort((a, b) => a.along - b.along)[0];
    if (!hit) return null;
    const reach = distance(player, hit.enemy) - player.radius - hit.enemy.radius - 4;
    const angle = direction(player, hit.enemy);
    return reach > 0 ? { point: { x: player.x + Math.cos(angle) * reach, y: player.y + Math.sin(angle) * reach },
      crosses: () => false } : null;
  }

  // The furthest floor toward `target`: a movement never ends inside a gap, grate or wall.
  movementLanding(target, crosses) {
    const { player } = this;
    const { radius } = player;
    const end = this.clipToObstacles(player, target, radius, true, crosses);
    const walking = this.clipToObstacles(player, end, radius, true);
    if (this.isWalkable(end, radius)) return { landing: end, crossesGap: walking !== end };
    const length = distance(player, end);
    for (let travel = length - 1; travel > distance(player, walking); travel--) {
      const point = { x: player.x + (end.x - player.x) * travel / length, y: player.y + (end.y - player.y) * travel / length };
      if (this.isWalkable(point, radius)) return { landing: point, crossesGap: true };
    }
    return { landing: walking, crossesGap: false };
  }

  startDash(kind, destination, exit = null, directional = false) {
    const { player, room } = this;
    if (kind !== CLASS_DASH && !this.movementAbilities.has(kind)) return false;
    const tech = this.movementDefinition(kind);
    if (!tech || player.dash || (directional && player.dashTimer > 0) || this.flag(player, 'preventsMove')) return false;
    const returning = Boolean(tech.decoy && this.decoy);
    const { bounds } = room;
    let target = destination;
    let crosses = tech.crosses ?? classDash(player.definition).crosses;
    if (returning) {
      target = { x: this.decoy.x, y: this.decoy.y };
      crosses = () => true;
    } else if (tech.grapple && directional) {
      const grapple = this.grappleTarget(tech);
      if (!grapple) return false;
      ({ point: target, crosses } = grapple);
    } else if (directional) {
      target = {
        x: clamp(player.x + destination.x * tech.distance, bounds.left + player.radius, bounds.right - player.radius),
        y: clamp(player.y + destination.y * tech.distance, bounds.top + player.radius, bounds.bottom - player.radius)
      };
    }
    // A crossing toward a chosen bank is not steered.
    const steers = Boolean(tech.steers && !returning && directional);
    let landing = target, crossesGap = true;
    if (!returning && !steers) ({ landing, crossesGap } = this.movementLanding(target, crosses));
    if (!directional && !returning && !tech.grapple &&
      (landing !== target || !this.isWalkable(target, player.radius))) return false;
    const travel = distance(player, landing);
    if (tech.grapple && travel < 4) return false;
    const aimed = directional && !returning && !tech.grapple;
    const angle = direction(player, landing);
    const heading = aimed ? destination : { x: Math.cos(angle), y: Math.sin(angle) };
    const duration = tech.grapple ? .1 + (tech.duration - .1) * Math.min(1, travel / tech.distance) : tech.duration;
    const origin = { x: player.x, y: player.y };
    const dash = player.dash = { x: heading.x, y: heading.y, kind, tech, flight: crosses, landing, crossesGap, exit,
      origin, lastValid: origin, steers, returning, duration, remaining: duration,
      speed: (aimed ? tech.distance : travel) / duration };
    player.dashedAt = this.time;
    player.weaponCharge = null;
    player.hidden = false;
    player.invulnerable = duration;
    player.untargetable = Boolean(tech.submerged);
    if (returning) this.decoy = null;
    else if (tech.decoy) {
      this.decoy = { ...origin, expiresAt: this.time + tech.decoy };
      this.decoyMovement = kind;
    } else this.startMovementCooldown(tech);
    const type = returning ? 'shadow-return' : kind === CLASS_DASH ? 'dash' : kind;
    this.effect(type, { ...origin, toX: landing.x, toY: landing.y, radius: 40, color: tech.color });
    const event = { game: this, player, owner: player, caster: player, dash };
    if (!returning) tech.onStart?.(event);
    this.emit('dash', event);
    this.emit('dashStart', event);
    this.hook(player, 'onDash', event);
    return true;
  }

  updatePlayer(dt, input) {
    const player = this.player;
    const room = this.room;
    const previous = { x: player.x, y: player.y };
    const { x = 0, y = 0 } = input;
    const length = Math.hypot(x, y);
    const dx = length ? x / length : 0;
    const dy = length ? y / length : 0;
    if (input.aim) player.aim = direction(player, input.aim);
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.attackTimer = Math.max(0, player.attackTimer - dt);
    for (const slot of player.slots) {
      if (slot) slot.remaining = Math.max(0, slot.remaining - dt);
    }
    if (player.drinking > 0) {
      player.drinking = Math.max(0, player.drinking - dt);
      if (player.drinking === 0) {
        this.heal(player, this.stat(player, 'maxHp') * (FLASK.healing + (this.campaign.data.ilse.reward === 'flask' ? .1 : 0)));
        this.save();
      }
      return;
    }
    if (input.dash) this.startDash(this.movementSkill, { x: length ? dx : Math.cos(player.aim),
      y: length ? dy : Math.sin(player.aim) }, null, true);
    if (this.mode !== 'playing' || this.room !== room) return;
    if (player.dash) {
      const dash = player.dash;
      const travel = dash.speed * Math.min(dt, dash.remaining);
      const from = { x: player.x, y: player.y };
      if (dash.steers) {
        if (length) Object.assign(dash, { x: dx, y: dy });
        this.move(player, dash.x * travel, dash.y * travel, { ignoreSlow: true });
      } else {
        const left = distance(from, dash.landing);
        const fraction = left ? Math.min(1, travel / left) : 0;
        this.move(player, (dash.landing.x - from.x) * fraction, (dash.landing.y - from.y) * fraction,
          { ignoreSlow: true, slide: false });
      }
      if (this.isWalkable(player, player.radius)) dash.lastValid = { x: player.x, y: player.y };
      player.vx = (player.x - from.x) / dt;
      player.vy = (player.y - from.y) / dt;
      player.movedAt = this.time;
      const to = { x: player.x, y: player.y };
      const event = { game: this, player, owner: player, caster: player, dash, from, to, x: to.x, y: to.y };
      dash.tech.onMove?.(event);
      dash.remaining -= dt;
      if (dash.remaining <= EPSILON) {
        player.dash = null;
        player.untargetable = false;
        if (!this.isWalkable(player, player.radius)) Object.assign(player,
          this.isWalkable(dash.lastValid, player.radius) ? dash.lastValid : this.groundPoint(player, player.radius));
        if (dash.returning) this.startMovementCooldown(dash.tech);
        else dash.tech.onEnd?.(event);
        finishAfterlight(dash);
        this.emit('dashEnd', event);
        if (dash.exit && distance(player, dash.landing) < 2 && this.room === room) this.crossExit(dash.exit);
      }
      return;
    }
    const stance = this.weaponStride(player);
    if (!this.flag(player, 'preventsMove')) this.move(player, dx * player.speed * dt * stance, dy * player.speed * dt * stance);
    if (!room.terrain?.some(patch => patch.kind === 'deep' && contains(patch, player, player.radius))) {
      player.lastDryPoint = { x: player.x, y: player.y };
    }
    player.vx = (player.x - previous.x) / dt;
    player.vy = (player.y - previous.y) / dt;
    if (Math.hypot(player.vx, player.vy) > 20) player.movedAt = this.time;
    player.hidden = player.weaponCharge === null && (player.attackingUntil ?? 0) <= this.time && onTerrain(room, player, 'grass');
    for (const index of input.casts ?? []) {
      this.cast(index, input.aim);
      if (this.mode !== 'playing' || this.room !== room) return;
    }
    if (input.cancelAttack) player.weaponCharge = null;
    else updateWeapon(this, player, input.attack, dt);
  }

  step(dt, input = {}) {
    if (this.mode !== 'playing' || !(dt > 0) || !Number.isFinite(dt)) return;
    const room = this.room;
    if (input.interact && this.interact() && (this.mode !== 'playing' || this.room !== room)) return;
    if (input.drink) this.drink();
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      dt *= .25;
    }
    if (this.clearSlow > 0) {
      this.clearSlow -= dt;
      dt *= .43;
    }
    this.time += dt;
    thawTerrain(this);
    this.updateSchedule();
    if (this.mode !== 'playing' || this.room !== room) return;
    if (this.decoy && this.time >= this.decoy.expiresAt - EPSILON) this.dropDecoy();
    for (const target of [this.player, ...room.enemies, ...this.summons]) {
      if (target.hp <= 0) continue;
      target.hitFlash = Math.max(0, target.hitFlash - dt);
      target.invulnerable = Math.max(0, target.invulnerable - dt);
      this.updateModifiers(target, dt);
      this.updateStatuses(target);
      if (this.mode !== 'playing' || this.room !== room) return;
    }
    this.updatePlayer(dt, input);
    if (this.mode !== 'playing' || this.room !== room) return;
    updateHazards(this);
    updateBombs(this);
    if (room.enemies.length) updateSquad(this);
    for (const enemy of [...room.enemies]) {
      if (enemy.hp > 0 && enemy.affixes.length && !enemy.isBoss && this.time >= room.arrivalUntil) updateElites(this, enemy, this.quarry(), dt);
      if (enemy.hp > 0 && !enemy.mirrorWeapon && (!this.flag(enemy, 'preventsAttack') || enemy.definition.poise) &&
          this.time >= room.arrivalUntil) {
        this.catalog.behaviors.get(enemy.definition.behavior).update({ game: this, enemy, player: this.quarry(), dt });
        if (this.mode !== 'playing' || this.room !== room) return;
      }
    }
    this.updateTelegraphs();
    if (this.mode !== 'playing' || this.room !== room) return;
    this.updateZones();
    if (this.mode !== 'playing' || this.room !== room) return;
    this.updateSummons(dt);
    if (this.mode !== 'playing' || this.room !== room) return;
    this.updateProjectiles(dt);
    if (this.mode !== 'playing' || this.room !== room) return;
    this.campaign.update(dt);
    if (this.mode !== 'playing' || this.room !== room) return;
    this.room.enemies = room.enemies.filter(enemy => enemy.hp > 0);
    if (!this.room.cleared && !this.room.enemies.length &&
      !this.telegraphs.some(tell => tell.source.side === 'enemy' && tell.persistOnDeath && !tell.cancelled)) {
      this.room.cleared = true;
      this.room.sealed = false;
      clearArena(this);
      this.cleared.add(room.screen.id);
      this.projectiles = this.projectiles.filter(shot => shot.source.side === 'player');
      this.zones = this.zones.filter(zone => zone.source.side === 'player');
      this.clearSlow = .24;
      this.heal(this.player, this.room.boss ? 24 : 10);
      this.keepDrops();
      this.campaign.cleared();
      this.save();
      this.emit('clear', { screen: room.screen.id, boss: room.boss });
      if (this.mode !== 'playing' || this.room !== room) return;
    }
    if (this.collectNearby()) return;
    if (this.player.drinking > 0 || this.flag(this.player, 'preventsMove')) return;
    const { screen } = room;
    for (const dir of Object.keys(screen.exits)) {
      const [dx, dy] = DIRECTION[dir];
      const player = this.player;
      const vx = player.dash?.x ?? input.x ?? 0;
      const vy = player.dash?.y ?? input.y ?? 0;
      if (player.dash?.exit || dx * vx + dy * vy <= 0 || this.exitStatus(dir) !== '') continue;
      const point = doorway(screen, dir, player.radius);
      const forward = dx ? Math.abs(point.x - player.x) : Math.abs(point.y - player.y);
      const across = dx ? Math.abs(point.y - player.y) : Math.abs(point.x - player.x);
      if (forward <= 3 && across <= EDGE_HALF_WIDTH - player.radius / 2) {
        this.crossExit(dir);
        return;
      }
    }
  }
}
