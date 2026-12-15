import { Game, SLOT_KEYS } from '../engine/game.js';
import { createCatalog } from '../engine/catalog.js';
import { eliteAffixes } from '../encounters/behaviors.js';
import { enemyGroups } from '../encounters/lands/index.js';
import { eliteSpawned } from '../encounters/elites.js';
import { cancelAction } from '../encounters/awareness.js';
import { fixtures } from './fixtures.js';
import { buildArenas } from './arenas.js';

export function devCatalog(workshop) {
  const extra = { ...workshop };
  for (const [key, list] of Object.entries(fixtures)) extra[key] = [...(extra[key] ?? []), ...list];
  return createCatalog(extra);
}

// Enemies grouped for menus: one group per land in world order, then everything else (old ids kept for saves
// and bosses, dummies, workshop content). Every id of the catalog appears in exactly one group.
export function enemyListing(catalog) {
  const groups = enemyGroups().map(group => ({ ...group, ids: group.ids.filter(id => catalog.enemies.has(id)) }));
  const listed = new Set(groups.flatMap(group => group.ids));
  const rest = catalog.enemies.list.map(enemy => enemy.id).filter(id => !listed.has(id));
  return [...groups, { land: 'other', name: 'Other', ids: rest }];
}

export const emptyLoadout = () => ({ weapon: '', quality: 'standard', infusion: '', slots: null, movement: 'class-dash', relics: [] });

const freshMeter = () => ({ total: 0, hits: 0, first: 0, last: 0, latest: null, taken: 0 });

// The real game with a single empty room, no saving, and testing switches.
export class Sandbox extends Game {
  constructor({ catalog, arenas = buildArenas() }) {
    super({ catalog, world: arenas, startScreen: Object.keys(arenas)[0] });
    this.options = { god: false, freeze: false, noCooldown: false, loot: false, speed: 1 };
    this.loadout = emptyLoadout();
    this.wave = [];
    this.meter = freshMeter();
    this.deaths = 0;
    this.on('damage', ({ target, amount, type }) => {
      const meter = this.meter;
      if (target === this.player) {
        meter.taken += amount;
        return;
      }
      if (target.side !== 'enemy') return;
      if (!meter.hits || this.time - meter.last > 3) Object.assign(meter, { total: 0, hits: 0, first: this.time });
      Object.assign(meter, { total: meter.total + amount, hits: meter.hits + 1, last: this.time, latest: { amount, type } });
    });
  }

  get dps() {
    const { total, first, last } = this.meter;
    return total / Math.max(1, last - first);
  }

  resetMeter() { this.meter = freshMeter(); }

  start(classId, seed = 1) {
    this.wave = [];
    this.resetMeter();
    super.start(classId, seed);
    this.opening = false;
    this.applyLoadout();
  }

  applyLoadout() {
    const { weapon, quality, infusion, slots, movement, relics } = this.loadout;
    const { catalog } = this;
    this.equipWeapon(catalog.weapons.has(weapon) ? weapon : this.player.definition.weapon.id, quality);
    this.equipInfusion(infusion);
    slots?.forEach((slot, index) => this.setSlot(index, slot?.id, slot?.level));
    this.setMovement(movement);
    for (const id of relics) if (catalog.relics.has(id)) {
      const item = catalog.relics.get(id);
      item.collect({ game: this, player: this.player, item });
    }
    this.player.hp = this.stat(this.player, 'maxHp');
  }

  equipWeapon(id, quality = 'standard') {
    if (!this.catalog.weapons.has(id)) return;
    Object.assign(this.loadout, { weapon: id, quality });
    this.player.weapon = { id, quality };
    this.player.weaponCharge = null;
    this.projectiles = this.projectiles.filter(shot => shot.source !== this.player);
  }

  equipInfusion(id) {
    this.loadout.infusion = this.player.infusion = this.catalog.infusions.has(id) ? id : null;
  }

  setSlot(index, id, level = 1) {
    if (!(index >= 0 && index < SLOT_KEYS.length)) return;
    const slots = this.player.slots;
    if (id && this.catalog.abilities.has(id)) {
      slots.forEach((slot, other) => { if (other !== index && slot?.id === id) slots[other] = null; });
      const rank = Math.min(Math.max(1, level), this.catalog.abilities.get(id).maxLevel);
      this.player.learned.set(id, rank);
      slots[index] = { id, level: rank, remaining: 0 };
    } else slots[index] = null;
    this.loadout.slots = slots.map(slot => slot && { id: slot.id, level: slot.level });
    this.emit('loadout', { slots, index });
  }

  setMovement(id) {
    const known = this.catalog.movement.has(id);
    if (known) this.movementAbilities.add(id);
    this.dropDecoy();
    this.player.dashTimer = 0;
    this.loadout.movement = this.movementSkill = known ? id : 'class-dash';
  }

  addRelic(id) {
    if (!this.catalog.relics.has(id) || this.player.relics.has(id)) return;
    const item = this.catalog.relics.get(id);
    item.collect({ game: this, player: this.player, item });
    this.loadout.relics = [...this.player.relics];
  }

  setArena(id) {
    if (!this.world[id]) return;
    this.startScreen = this.checkpoint = id;
    this.clear();
  }

  // Empties the room and restores the player.
  clear() {
    this.groundDrops.clear();
    this.deadBosses.clear();
    this.cleared.clear();
    this.wave = [];
    this.player.statuses.clear();
    this.enterRoom(this.startScreen);
    this.player.hp = this.stat(this.player, 'maxHp');
    this.player.dashTimer = this.player.attackTimer = 0;
    for (const slot of this.player.slots) if (slot) slot.remaining = 0;
    this.resetMeter();
  }

  randomPoint(radius) {
    const { left, right, top, bottom } = this.room.bounds;
    let point;
    for (let tries = 0; tries < 60; tries++) {
      point = { x: left + radius + Math.random() * (right - left - radius * 2),
        y: top + radius + Math.random() * (bottom - top - radius * 2) };
      if (this.isWalkable(point, radius) && Math.hypot(point.x - this.player.x, point.y - this.player.y) > 210) break;
    }
    return point;
  }

  spawn(id, { count = 1, elite = '', at } = {}) {
    if (!this.room) return [];
    const boss = this.catalog.bosses.has(id);
    if (!boss && !this.catalog.enemies.has(id)) return [];
    const definition = (boss ? this.catalog.bosses : this.catalog.enemies).get(id);
    const affix = eliteAffixes.find(entry => entry.id === elite);
    const spawned = [];
    for (let i = 0; i < count; i++) {
      const point = at ? { x: at.x + i * (definition.radius ?? 17) * 2.2, y: at.y } : this.randomPoint(definition.radius ?? 17);
      if (boss) {
        this.deadBosses.delete(id);
        this.room.boss = true;
      }
      const enemy = this.spawnEnemy(id, { ...point, noLoot: definition.noLoot || !this.options.loot });
      if (!enemy) continue;
      if (affix) {
        enemy.affixes.push(affix);
        enemy.armor += affix.armor ?? 0;
        enemy.resist += affix.resist ?? 0;
        enemy.speed *= affix.speed ?? 1;
        enemy.damage *= 1.12;
        enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * 1.24);
        eliteSpawned(this, enemy);
      }
      spawned.push(enemy);
    }
    if (spawned.length) this.wave.push({ id, count, elite, at });
    return spawned;
  }

  // Jump every live boss to phase `n` (0-based), arena change and all.
  setBossPhase(n) {
    for (const enemy of this.room?.enemies ?? []) {
      if (!enemy.isBoss || enemy.hp <= 0) continue;
      const phases = enemy.definition.phases ?? [];
      const next = Math.min(phases.length, Math.max(0, Math.trunc(n) || 0));
      enemy.hp = this.stat(enemy, 'maxHp') * (next ? phases[next - 1].below - .005 : 1);
      enemy.phase = next;
      enemy.untargetable = false;
      const behavior = this.catalog.behaviors.get(enemy.definition.behavior);
      if (behavior.setPhase) behavior.setPhase(this, enemy, next);
      else {
        this.cancelSource(enemy);
        cancelAction(enemy);
        enemy.openUntil = 0;
        if (enemy.bossState) enemy.bossState.phase = next;
        this.emit('bossPhase', { boss: enemy, phase: next });
      }
    }
  }

  // Clear the room and spawn the same group again.
  replay() {
    const wave = this.wave;
    this.clear();
    for (const group of wave) this.spawn(group.id, group);
  }

  setDanger(level) {
    for (const node of Object.values(this.world)) node.danger = level;
  }

  step(dt, input) {
    const { freeze, speed, noCooldown } = this.options;
    if (this.room) {
      if (freeze) this.room.arrivalUntil = this.time + 1;
      else if (this.wasFrozen) this.room.arrivalUntil = this.time;
      this.wasFrozen = freeze;
    }
    super.step(dt * speed, input);
    if (noCooldown && this.player) {
      this.player.dashTimer = 0;
      for (const slot of this.player.slots) if (slot) slot.remaining = 0;
    }
  }

  damage(source, target, raw, type, options) {
    const dealt = super.damage(source, target, raw, type, options);
    if (this.options.god && target === this.player) target.hp = this.stat(target, 'maxHp');
    return dealt;
  }

  // Dying never ends the test.
  die() {
    this.player.hp = this.stat(this.player, 'maxHp');
    this.player.statuses.clear();
    this.player.invulnerable = 1.5;
    if (this.options.god) return;
    this.deaths++;
    this.emit('campaignNotice', { text: 'You fell. Health restored.' });
  }

  save() {}
  openMap() { return false; }
  canOpenJournal() { return false; }
  openJournal() { return false; }
}
