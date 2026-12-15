import { NPCS, INCIDENTS, STAGE_PAGES, STAGE_TWO_NOTES } from '../world/stage-two.js';
import { screenSeed } from '../world/world.js';
import { rollWeaponDrop } from '../encounters/loot.js';
import { steer } from '../encounters/awareness.js';
import { direction, distance, randomSource } from './math.js';
import { draftIncidents, eventSite, Incidents, spawnVisitors } from './incidents.js';
import { strike } from './weapon-combat.js';
import { ferryChoose, ferryPage } from './ferry.js';
import { ilseChoose, ilsePage } from './ilse.js';
import { eliteAffixes } from '../encounters/behaviors.js';
import { rollable } from '../heroes/weapons.js';

// Mara's meetings in order: each waits in the next of these regions.
const npcRegions = ['marmalade-meadows', 'whisperwood', 'rootways', 'drowned-lagoon', 'sunken-archive'];
const reserved = new Set([...Object.values(NPCS).flatMap(npc => (npc.path ?? []).map(point => point.screen)), 'T2', 'R7', 'L9', 'D5', 'D7', 'D8', 'G3', 'G11', 'K7']);
const shopRelics = ['raincoil', 'salt-glass', 'swift-fletching', 'amber-lung', 'red-bead', 'kiln-pearl'];
const shopAbilities = ['suture-shot', 'hush-bolt', 'spore-lamp', 'bellbreak', 'gatehouse', 'wax-orchard', 'ashen-wheel'];
const maraOutcomes = ['lost', 'charted', 'roped'];
const pimAmbushes = ['M4', 'W3', 'R4'];
const entry = (kind, text, value) => ({ kind, text, value });
const close = entry('close', 'Leave');
const say = (title, icon, text, replies) => ({ title, icon, text, replies });
const fixedPoint = (id, point) => ({ id, x: point.x, y: point.y });
export const emptyCampaign = () => ({
  bellows: 'unfound', jar: 'none', reforged: [],
  mara: { index: 0, answered: false, misses: 0, outcome: '' },
  pim: { index: 0, state: 'meeting', down: '', boss: '', warned: false },
  corvin: { state: 'meeting', hostile: false },
  widow: { refusals: 0, refused: false, state: 'bargain', bought: [] },
  bram: { state: 'meeting', warned: false, spot: 'T1', bought: [], discount: false },
  oss: { state: 'waiting', crossings: 0, kept: false },
  ilse: { state: 'asking', wax: 0, fed: 0, reward: '' }, ember: 'none', smith: 'alive',
  met: {}, endings: {}, incidents: []
});

export function validCampaign(data, world, catalog) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const { mara, pim, corvin, widow, bram, met, endings, incidents, oss, ilse } = data;
  const list = (ids, allows) => Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(allows);
  const small = (value, limit) => Number.isInteger(value) && value >= 0 && value <= limit;
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  return ['unfound', 'carried', 'returned', 'sold'].includes(data.bellows) &&
    ['none', 'carried', 'delivered'].includes(data.jar) && list(data.reforged, id => catalog.relics.has(id)) &&
    small(mara?.index, 4) && small(mara.misses, 2) && typeof mara.answered === 'boolean' &&
    ['', ...maraOutcomes].includes(mara.outcome) &&
    ['waiting', 'parting', 'gone'].includes(oss?.state) && small(oss.crossings, Number.MAX_SAFE_INTEGER) &&
    typeof oss.kept === 'boolean' && ['asking', 'kept', 'out', 'fight', 'dead'].includes(ilse?.state) &&
    small(ilse.wax, 99) && small(ilse.fed, 3) && ['', 'flask', 'candle'].includes(ilse.reward) &&
    ['none', 'carried', 'given', 'kept'].includes(data.ember) && ['alive', 'gone'].includes(data.smith) && (widow?.where === undefined || Object.hasOwn(world, widow.where)) &&
    small(pim?.index, 3) && ['meeting', 'following', 'home', 'lost', 'ready', 'done'].includes(pim.state) &&
    ['', ...pimAmbushes].includes(pim.down) && typeof pim.warned === 'boolean' && typeof pim.boss === 'string' &&
    ['meeting', 'challenged', 'duel', 'yielded', 'ally', 'invasion', 'invading', 'killed', 'done'].includes(corvin?.state) &&
    typeof corvin.hostile === 'boolean' &&
    small(widow?.refusals, 3) && typeof widow.refused === 'boolean' &&
    ['bargain', 'hunt', 'fight', 'dead'].includes(widow.state) && list(widow.bought, id => catalog.relics.has(id)) &&
    ['meeting', 'invited', 'fight', 'saved', 'lost'].includes(bram?.state) && typeof bram.warned === 'boolean' &&
    Object.hasOwn(world, bram.spot) && typeof bram.discount === 'boolean' && list(bram.bought, id => typeof id === 'string') &&
    record(met) && Object.entries(met).every(([id, screen]) => Object.hasOwn(NPCS, id) && Object.hasOwn(world, screen)) &&
    record(endings) && Object.values(endings).every(flag => typeof flag === 'boolean') &&
    Array.isArray(incidents) && list(incidents.map(incident => incident?.id), id => Object.hasOwn(INCIDENTS, id)) &&
    list(incidents.map(incident => incident?.screen), id => Object.hasOwn(world, id)) &&
    incidents.every(incident => ['waiting', 'active', 'expired', 'resolved'].includes(incident.state) && small(incident.option, 1));
}

export class Campaign {
  constructor(game, data = emptyCampaign()) {
    this.game = game;
    this.data = data;
    if (!Object.hasOwn(game.world, data.bram.spot)) data.bram.spot = game.startScreen;
    this.incidents = new Incidents(this);
    this.friends = {};
    this.specialCombatants = [];
  }

  change() { this.game.emit('campaignScene', { screen: this.game.room?.screen.id }); }
  notice(text) { this.game.emit('campaignNotice', { text }); }
  note(id) { this.game.journal.add(id); }
  flag(id) { this.data.endings[id] = true; }

  reward(kind, value) {
    const { game } = this;
    if (kind === 'weapon' || kind === 'infusion') {
      const point = this.incidents.runtime?.center ?? game.player;
      game.addDrop({ kind, id: value, permanent: kind === 'weapon' && ['lantern', 'last-candle', 'kettle-hammer'].includes(value),
        ...(kind === 'weapon' ? { quality: 'masterwork' } : {}) }, { x: point.x, y: point.y });
      game.keepDrops();
    }
    if (kind === 'echoes') game.echoes += value;
    if (kind === 'discount') {
      game.echoes += value;
      this.data.bram.discount = true;
    }
    if (kind === 'relic') {
      const registry = game.catalog.relics;
      if (!registry.has(value) || !registry.get(value).collect({ game, player: game.player })) game.echoes += 22;
      else game.emit('pickup', { drop: { kind: 'relic', id: value } });
    }
    if (kind === 'ability') {
      const ability = game.catalog.abilities.get(value);
      const level = game.player.learned.get(value) ?? 0;
      if (level >= ability.maxLevel) game.echoes += 20;
      else {
        game.player.learned.set(value, level + 1);
        const slot = game.player.slots.find(slot => slot?.id === value);
        if (slot) slot.level = level + 1;
        game.emit('loadout', { slots: game.player.slots });
      }
      game.emit('pickup', { drop: { kind: 'ability', id: value } });
    }
  }

  companion(id, site, options = {}) {
    const actor = this.game.summon(this.game.player, {
      id, name: NPCS[id]?.name ?? (id === 'echo' ? 'Child’s Echo' : 'Wagon Trader'),
      color: NPCS[id]?.color ?? '#a5d3db', hp: 58, speed: 151, damage: 8, radius: 12,
      duration: 1000000, range: 30, cooldown: 1.6, type: 'PHYSICAL', ...options
    });
    if (actor) {
      actor.campaignAlly = true;
      Object.assign(actor, this.game.groundPoint(site, actor.radius));
      this.friends[id] = actor;
    }
    return actor;
  }

  points(includeIncident = true) {
    const { game, data } = this, id = game.room?.screen.id, points = [];
    const add = (key, point) => { if (id && id === point.screen) points.push(fixedPoint(key, point)); };
    const { mara, pim, corvin, widow, bram } = data;
    if (mara.outcome === 'lost') add('mara-satchel', NPCS.mara.path[Math.max(2, mara.index)]);
    else {
      add('mara', NPCS.mara.path[mara.index]);
      if (mara.misses === 1) {
        add('mara-warning', mara.index < 3 ? { screen: 'W1', x: 535, y: 111 } :
          { screen: mara.index === 3 ? 'L1' : 'D1', x: 520, y: 215 });
      }
    }
    if (data.jar === 'delivered') add('forge-soot', { screen: 'T2', x: 552, y: 305 });
    if (pim.state === 'meeting') add('pim', NPCS.pim.path[0]);
    if (pim.state === 'home') add('pim', { screen: 'T1', x: 406, y: 297 });
    if (pim.state === 'following' && pim.down === id) {
      const point = this.friends.pim ?? NPCS.pim.path[pim.index + 1];
      points.push(fixedPoint('pim-down', point));
    }
    if (pim.state === 'lost') add('pim-memorial', NPCS.pim.path[3]);
    if (corvin.state === 'meeting') add('corvin', NPCS.corvin.path[0]);
    if (['challenged', 'yielded'].includes(corvin.state)) add('corvin', NPCS.corvin.path[1]);
    if (corvin.state === 'invasion') add('corvin', NPCS.corvin.path[2]);
    const widowSite = NPCS.widow.path[game.deadBosses.has('root-surveyor') ? 1 : 0];
    if (['bargain', 'hunt'].includes(widow.state)) {
      add('widow', widowSite);
      add('widow', NPCS.widow.archive);
    }
    if (data.oss.state !== 'gone') {
      for (const boat of NPCS.oss.path) {
        if (boat.screen === 'G1' ? game.openedGates.has('ferry-to-gallowmere') : boat.screen === 'L3' || data.met.oss) add('oss', boat);
      }
    }
    if (['asking', 'kept'].includes(data.ilse.state)) add('ilse', NPCS.ilse.path[0]);
    if (data.ilse.state === 'dead' && !data.ilse.reward) add('ilse-remains', NPCS.ilse.path[0]);
    if (data.smith === 'gone') add('forge-cold', { screen: 'T2', x: 614, y: 279 });
    if (data.bellows === 'unfound') add('bellows', { screen: 'R5', x: 386, y: 309 });
    if (game.room?.cleared) {
      add('bram', { screen: bram.spot, x: 548, y: 355 });
      if (['meeting', 'saved'].includes(bram.state)) add('bramble', { screen: bram.spot, x: 592, y: 353 });
    }
    if (bram.state === 'invited') add('goat-cage', NPCS.bramble.path[0]);
    if (bram.state === 'lost') add('goat-bell', NPCS.bramble.path[0]);
    if (includeIncident) {
      const site = this.incidents.feature();
      if (site) points.push(site);
      const destination = this.incidents.runtime?.destination;
      if (destination && this.incidents.active?.state === 'active') points.push(fixedPoint('escort-cairn', destination));
      // Chests behind movement locks are listed here so they never displace an incident.
      for (const cache of game.room?.screen.caches ?? []) {
        if (!game.claimedCaches.has(cache.id)) points.push(fixedPoint(cache.id, cache));
      }
    }
    return points.map(p => ({ ...p, ...game.groundPoint(p, 12) }));
  }

  nearby() {
    const { game } = this;
    const eligible = point => !point.id.startsWith('incident-') || this.incidents.active?.state === 'waiting';
    const point = this.points().filter(point => eligible(point) && point.id !== 'escort-cairn' &&
      distance(game.player, point) <= 48 && game.lineOfSight(game.player, point))
      .sort((a, b) => distance(game.player, a) - distance(game.player, b))[0];
    if (!point || (game.room.sealed && point.id !== 'pim-down')) return null;
    const encounter = INCIDENTS[point.id.slice(9)];
    if (point.id.startsWith('cache-')) return { kind: 'campaign', point, label: 'Open chest' };
    return { kind: 'campaign', point, label: NPCS[point.id] ? 'Talk to ' + NPCS[point.id].name :
      encounter ? 'Examine ' + encounter.name : 'Examine ' + ({
        bellows: 'the bellows', 'mara-satchel': 'Mara’s satchel', 'mara-warning': 'the pinned map', 'forge-soot': 'the smoked tools', 'pim-down': 'Pim',
        'ilse-remains': 'the candle dish', 'forge-cold': 'the cold forge',
        'pim-memorial': 'the colander', 'goat-cage': 'the cage', 'goat-bell': 'the bell'
      }[point.id] ?? point.id) };
  }

  openCache(id) {
    const { game } = this;
    const cache = game.room.screen.caches?.find(entry => entry.id === id);
    if (!cache || game.claimedCaches.has(id)) return false;
    game.claimedCaches.add(id);
    game.echoes += cache.echoes;
    const random = randomSource(screenSeed(game.seed, id, 0));
    const infusions = rollable(game.catalog.infusions.list);
    const drop = cache.gear === 'weapon' ? rollWeaponDrop(random, 'chest') :
      { kind: 'infusion', id: infusions[Math.floor(random() * infusions.length)].id };
    game.addDrop({ ...drop, permanent: true }, { x: cache.x - 30, y: cache.y + 22 }, undefined, { allowIsolated: true });
    game.keepDrops();
    game.save();
    game.emit('treasure', { id, echoes: cache.echoes });
    return true;
  }

  enter(screen, priorRegion) {
    const { game, data } = this;
    this.friends = {};
    this.specialCombatants = [];
    const region = game.room.screen.region;
    if (priorRegion && region !== priorRegion) {
      this.advanceMara(npcRegions.indexOf(region), false, priorRegion === 'sunken-archive');
      data.widow.refused = false;
    }
    this.placePim();
    if (data.corvin.state === 'duel' && screen === 'W9') this.corvinFight(false);
    if (data.corvin.state === 'invading' && screen === 'W4') this.corvinFight(true);
    if (data.widow.state === 'fight' && this.widowScreen() === screen) this.widowFight();
    if (data.bram.state === 'fight' && screen === 'M3') this.goatFight();
    if (data.ilse.state === 'out' && screen === 'G3') this.ilseFight();
    if (data.corvin.state === 'ally' && screen === 'R7' && !game.deadBosses.has('root-surveyor')) {
      this.companion('corvin', game.room.entry, { hp: 65, damage: 10, range: 36 });
      this.notice('Corvin lights the Surveyor’s threshold.');
    }
    this.incidents.enter(screen);
    this.markSeen();
  }

  markSeen() {
    const { game, data } = this;
    for (const point of this.points(false)) if (data.met[point.id]) data.met[point.id] = game.room.screen.id;
  }

  leave(screen) {
    this.incidents.leave();
    const { pim, bram, corvin, widow } = this.data;
    if (pim.state === 'following' && pim.index === 2 && pim.down === screen) this.losePim();
    if (bram.state === 'fight' && screen === 'M3') this.loseGoat();
    if (corvin.state === 'duel' && screen === 'W9') corvin.state = 'challenged';
    if (corvin.state === 'invading' && screen === 'W4') corvin.state = 'invasion';
    if (widow.state === 'fight' && screen === this.widowScreen()) widow.state = 'hunt';
    if (this.data.ilse.state === 'fight' && screen === 'G3') this.data.ilse.state = 'out';
  }

  cycle(rested) {
    const { game, data } = this;
    this.incidents.leave();
    if (rested) {
      this.advanceMara(npcRegions.indexOf(game.room?.screen.region), true);
      if (data.bram.state === 'invited' && data.bram.warned) this.loseGoat();
    }
    data.widow.refused = false;
    data.bram.bought = [];
    const quiet = Object.values(game.world).filter(screen => ['quiet', 'npc'].includes(screen.type) ||
      game.visited.has(screen.id) && game.cleared.has(screen.id));
    const candidates = quiet.filter(screen => !reserved.has(screen.id));
    if (candidates.length) data.bram.spot = candidates[screenSeed(game.seed, 'bram', game.cycle) % candidates.length].id;
    const excluded = new Set([...reserved, data.bram.spot]);
    data.incidents = rested ? draftIncidents(game.world, game.seed, game.cycle, excluded) : [];
  }

  advanceMara(region, rested = false, leftArchive = false) {
    const mara = this.data.mara;
    if (['lost', 'roped'].includes(mara.outcome)) return;
    // Her first three meetings ignore the newer lands, and she waits at the third until it is kept.
    if (mara.index < 2 && region > 2 || mara.index === 2 && !mara.answered) return;
    // Nothing lies past the Archive, so walking out of it counts as passing her there.
    const movedOn = region > mara.index || leftArchive && mara.index === 4 && !mara.answered;
    if (!movedOn && !(rested && mara.answered && mara.index < 4)) return;
    if (!mara.answered) {
      mara.misses++;
      if (mara.misses === 1) {
        this.note('mara-warning');
        this.notice(mara.index < 2 ? 'A wet map hangs from a branch. Mara will only wait once.' :
          'A wet map is pinned where you will pass it. Mara will only wait once.');
      } else {
        mara.outcome = 'lost';
        this.flag('maraLost');
        this.note('mara-missing');
        this.notice(mara.index < 3 ? 'Mara has gone below alone. A strap leads toward the cistern.' :
          'Mara has gone on alone. A strap trails into the flooded stacks.');
      }
    } else mara.misses = 0;
    mara.index = Math.min(mara.index < 2 ? 2 : 4, mara.index + 1);
    mara.answered = false;
  }

  widowScreen() {
    return this.data.widow.where ?? NPCS.widow.path[this.game.deadBosses.has('root-surveyor') ? 1 : 0].screen;
  }

  widowSite() {
    const id = this.widowScreen();
    return [...NPCS.widow.path, NPCS.widow.archive].find(point => point.screen === id);
  }

  placePim() {
    const { game, data: { pim } } = this, id = game.room.screen.id;
    if (pim.state === 'following' && id === pimAmbushes[pim.index] && pim.down !== id &&
        game.room.enemies.some(enemy => enemy.hp > 0)) {
      this.companion('pim', game.room.entry, { hp: 52, damage: 7 });
      if (pim.index === 2) {
        pim.warned = true;
        this.note('pim-warning');
        this.notice('Pim’s shield has split. If they fall, go back for them.');
      }
    }
    if (pim.state === 'ready' && game.room.boss && !game.room.cleared && (!pim.boss || pim.boss === id)) {
      pim.boss = id;
      this.companion('pim', game.room.entry, { hp: 50, damage: 7 });
      this.notice('Pim raises the colander one last time.');
    }
  }

  losePim() {
    this.data.pim.state = 'lost';
    this.note('pim-lost');
    this.flag('pimLost');
  }

  loseGoat() {
    this.data.bram.state = 'lost';
    this.note('goat-lost');
    this.flag('brambleLost');
  }

  storyEnemy(base, id, name, color, where, hp, damage) {
    const [enemy] = spawnVisitors(this.game, [base], where, id);
    if (!enemy) return null;
    enemy.definition = { ...enemy.definition, id, name, color };
    enemy.maxHp = enemy.hp = hp;
    enemy.damage = damage;
    return enemy;
  }

  corvinFight(invade) {
    const corvin = this.data.corvin;
    const point = NPCS.corvin.path[invade ? 2 : 1];
    const enemy = this.storyEnemy('lantern-duelist', 'corvin', 'Corvin', NPCS.corvin.color, point,
      invade ? 193 : 165, invade ? 17 : 14);
    if (enemy) {
      corvin.state = invade ? 'invading' : 'duel';
      this.notice(invade ? 'Corvin lifts their lantern across the path.' : 'Corvin steps into the ring. “To the yield.”');
    }
    return Boolean(enemy);
  }

  widowFight() {
    // The fight stays on the screen where the curtain was opened.
    const here = this.game.room.screen.id;
    if ([...NPCS.widow.path, NPCS.widow.archive].some(point => point.screen === here)) this.data.widow.where = here;
    const site = this.widowSite();
    const enemy = this.storyEnemy('bog-witch', 'widow', 'The Unveiled Widow', '#d1a0eb', site, 365, 19);
    if (!enemy) return false;
    this.data.widow.state = 'fight';
    enemy.widowPulseAt = this.game.time + 3;
    this.specialCombatants.push(enemy);
    this.notice('The curtain opens. Something unfolds inside it.');
    return true;
  }

  // Ilse, with the candle out: an elite that fights from her own window.
  ilseFight() {
    const { ilse } = this.data;
    const enemy = this.storyEnemy('bog-witch', 'ilse', 'Sister Ilse', NPCS.ilse.color, NPCS.ilse.path[0], 390, 19);
    if (!enemy) return false;
    ilse.state = 'fight';
    enemy.affixes = [eliteAffixes[1]];
    enemy.resist += eliteAffixes[1].resist;
    this.notice('Sister Ilse lifts her hands. The window behind her is cold.');
    return true;
  }

  goatFight() {
    const { game, data } = this;
    const site = NPCS.bramble.path[0];
    const enemies = spawnVisitors(game, ['bramble-stalker', 'rust-tinker'], site, 'goat');
    if (!enemies.length) return false;
    this.companion('bramble', site, { hp: 50, damage: 0, speed: 112 });
    data.bram.state = 'fight';
    this.notice('Bramble bolts toward you. The scavengers give chase.');
    return true;
  }

  killed(target) {
    const { game, data } = this, id = game.room.screen.id;
    if (target === this.friends.pim && data.pim.state === 'following' && id === pimAmbushes[data.pim.index]) {
      data.pim.down = id;
      if (data.pim.index === 2) {
        data.pim.warned = true;
        this.note('pim-warning');
      }
      this.notice('Pim is down. Go back and help them up.');
      this.change();
      game.save();
    }
    if (target === this.friends.bramble && data.bram.state === 'fight') {
      this.loseGoat();
      this.change();
      game.save();
    }
    if (target.storyFight === 'corvin') {
      if (data.corvin.state === 'invading') {
        data.corvin.state = game.deadBosses.has('root-surveyor') ? 'done' : 'ally';
        this.reward('weapon', 'lantern');
        this.flag('corvinRemember');
      } else {
        data.corvin.state = 'yielded';
        this.note('corvin-warning');
        this.notice('Corvin yields and sets the lantern down.');
      }
      this.change();
      game.save();
    }
    if (target.storyFight === 'ilse') {
      data.ilse.state = 'dead';
      this.flag('ilseSlain');
      this.note('ilse-slain');
      this.notice('Sister Ilse falls. Something she left behind is still warm.');
      this.change();
      game.save();
    }
    if (target.storyFight === 'widow') {
      data.widow.state = 'dead';
      this.flag('widowDefeated');
      this.note('widow-defeated');
      this.reward('relic', 'widow-brooch');
      this.change();
      game.save();
    }
  }

  cleared() {
    this.markSeen();
    const { game, data } = this, id = game.room.screen.id;
    if (data.bram.state === 'fight' && id === 'M3') {
      if (this.friends.bramble?.hp > 0) {
        data.bram.state = 'saved';
        this.flag('brambleRescued');
        data.bram.discount = true;
        this.note('goat-rescued');
        this.notice('“That was a negotiation,” says Bramble.');
        this.friends.bramble.hp = 0;
      } else this.loseGoat();
      this.change();
    }
    if (data.pim.state === 'following' && id === pimAmbushes[data.pim.index]) {
      if (data.pim.index === 2 && data.pim.down === id) return;
      this.finishPimAmbush();
    }
    if (data.pim.state === 'ready' && data.pim.boss === id && game.room.boss) {
      data.pim.state = 'done';
      this.note('pim-complete');
      this.reward('relic', 'pim-rivet');
      this.flag('pimRelease');
    }
    if (data.corvin.state === 'ally' && id === 'R7') {
      data.corvin.state = 'done';
      this.flag('corvinRemember');
      this.reward('weapon', 'lantern');
    }
  }

  finishPimAmbush() {
    const { game, data: { pim } } = this;
    pim.index++;
    pim.down = '';
    if (pim.index === 2) {
      pim.warned = true;
      this.note('pim-warning');
    }
    if (pim.index === 3) {
      pim.state = 'ready';
      if (['M9', 'R7'].every(id => game.deadBosses.has(game.world[id]?.encounter))) {
        pim.state = 'done';
        this.note('pim-complete');
        this.reward('relic', 'pim-rivet');
        this.flag('pimRelease');
      } else this.notice('Pim will wait at the next great beast’s threshold.');
    }
    this.change();
  }

  update(dt) {
    const { game } = this;
    this.incidents.update();
    const goat = this.friends.bramble;
    if (goat?.hp > 0 && (goat.corneredUntil ?? 0) <= game.time) {
      const raider = game.room.enemies.find(enemy => enemy.storyFight === 'goat' && enemy.hp > 0 &&
        distance(enemy, goat) < 95 && game.lineOfSight(enemy, goat));
      if (raider) {
        goat.corneredUntil = game.time + 1.75;
        game.damage(raider, goat, 10, 'PHYSICAL');
      }
    }
    for (const enemy of this.specialCombatants) {
      if (enemy.hp <= 0) continue;
      if (enemy.widowPulseAt && game.time >= enemy.widowPulseAt) {
        enemy.widowPulseAt = game.time + (enemy.hp < 180 ? 3.3 : 4.5);
        const { x, y } = game.quarry();
        const aim = { x, y };
        game.telegraph(enemy, { ...aim, radius: 84, innerRadius: 33, delay: .85, color: '#e3a1ec',
          onResolve() {
            const gap = distance(game.player, aim);
            if (gap >= 33 && gap < 84 + game.player.radius) game.damage(enemy, game.player, 22, 'MAGICAL');
          } });
      }
      if (!enemy.mirrorWeapon) continue;
      const quarry = game.quarry();
      enemy.aim = direction(enemy, quarry);
      if (distance(enemy, quarry) > Math.min(180, enemy.mirrorWeapon.range) ||
          !game.lineOfSight(enemy, quarry)) steer(game, enemy, quarry, dt, .68);
      if (quarry.submerged || game.time < enemy.mirrorStrikeAt || !game.lineOfSight(enemy, quarry)) continue;
      enemy.mirrorStrikeAt = game.time + 2.1;
      const weapon = enemy.mirrorWeapon;
      strike(game, enemy, enemy.aim, weapon, weapon.charge ? .55 : 0);
      enemy.mirrorTurn = (enemy.mirrorTurn ?? 0) + 1;
      const slot = enemy.mirrorSlots[Math.floor((enemy.mirrorTurn - 1) / 2) % enemy.mirrorSlots.length];
      if (slot && enemy.mirrorTurn % 2 === 0) {
        const ability = game.catalog.abilities.get(slot.id);
        ability.cast({ game, caster: enemy, ability, aim: quarry, angle: enemy.aim, level: slot.level });
      }
    }
  }

  page(id) {
    const { data, game } = this;
    if (id.startsWith('incident-')) {
      const incident = INCIDENTS[id.slice(9)];
      const decline = entry('incident', 'Leave it', 'decline');
      if ((id === 'incident-duel' || id === 'incident-mirror') && !game.room.cleared) {
        return say(incident.name, incident.model, 'The challenge will wait until the ground is clear.', [close, decline]);
      }
      return say(incident.name, incident.model, incident.text, [
        ...incident.options.map((text, index) => entry('incident', text, index)), decline
      ]);
    }
    switch (id) {
      case 'oss': return ferryPage(game);
      case 'ilse': case 'ilse-remains': return ilsePage(game, id === 'ilse-remains');
      case 'forge-cold': return STAGE_PAGES[id];
      case 'mara': {
        const bells = game.visited.has('G1') ? ' I can hear the bells over Gallowmere. I have not drawn them yet.' : '';
        if (data.mara.outcome === 'roped') return { ...STAGE_PAGES['mara-roped'], text: STAGE_PAGES['mara-roped'].text + bells };
        if (data.mara.outcome === 'charted' && data.mara.index === 2) {
          return { ...STAGE_PAGES['mara-charted'], text: STAGE_PAGES['mara-charted'].text + bells };
        }
        const [question, answer] = NPCS.mara.prompts[data.mara.index];
        const observation = ['loud-age', 'forest-secrets', 'buried-memories', 'sunk-city', 'filed-away'][data.mara.index];
        const warning = data.mara.misses ? 'I waited at the last mark. Miss me again and I go ' +
          (data.mara.index < 3 ? 'below' : 'on') + ' alone. ' : '';
        return say(NPCS.mara.name, id, warning + question, game.journal.has(observation) ?
          [entry('mara-answer', answer), close] : [entry('close', 'I’ll take a closer look.'), close]);
      }
      case 'pim': {
        const page = STAGE_PAGES[data.pim.state === 'home' ? 'pim-home' : 'pim-meeting'];
        return game.visited.has('G1') ? { ...page, text: page.text + ' Pim peers east. “There is a gate past Thorn Gate that smells of candle smoke. I am not scared. I am being alert.”' } : page;
      }
      case 'corvin':
        if (data.corvin.state === 'challenged' && !game.room.cleared) return STAGE_PAGES['corvin-busy'];
        return STAGE_PAGES['corvin-' + data.corvin.state];
      case 'widow': {
        if (data.widow.state === 'hunt') return STAGE_PAGES['widow-hunt'];
        if (data.jar === 'carried') return STAGE_PAGES['widow-carried'];
        if (data.jar === 'delivered') return STAGE_PAGES['widow-delivered'];
        if (data.widow.refused) return STAGE_PAGES['widow-refused'];
        return STAGE_PAGES[data.widow.refusals === 2 ? 'widow-warning' : 'widow-bargain'];
      }
      case 'bram': return STAGE_PAGES[['saved', 'lost'].includes(data.bram.state) ?
        'bram-' + data.bram.state : 'bram-meeting'];
      case 'mara-satchel': return data.mara.index < 3 ? STAGE_PAGES[id] :
        { ...STAGE_PAGES[id], text: STAGE_TWO_NOTES['mara-lost-deep'].text };
      default: return STAGE_PAGES[id];
    }
  }

  talk(id) {
    const { game, data } = this;
    if (id.startsWith('cache-')) return this.openCache(id);
    const node = this.page(id);
    if (!node) return false;
    if (NPCS[id]) data.met[id] = game.room.screen.id;
    const maraNote = ['mara-meadows', 'mara-wood', null, 'mara-lagoon', 'mara-archive'][data.mara.index];
    if (id === 'mara' && !['lost', 'roped'].includes(data.mara.outcome) && maraNote) this.note(maraNote);
    if (id === 'oss' && data.oss.state === 'waiting') this.note('oss-first');
    if (id === 'ilse' && data.ilse.state === 'asking') this.note('ilse-first');
    if (id === 'pim' && data.pim.state === 'meeting') this.note('pim-first');
    if (id === 'corvin' && data.corvin.state === 'meeting') this.note('corvin-first');
    game.dialogue = { id, node, campaign: true };
    game.setMode('dialogue');
    game.save();
    return true;
  }

  choose(reply) {
    const { game, data } = this;
    const { kind, value } = reply;
    const id = game.dialogue.id;
    let accepted = true;
    switch (kind) {
      case 'close': break;
      case 'market':
        game.market = value;
        game.setMode('market');
        return true;
      case 'bellows': data.bellows = 'carried'; this.note('bellows-hint'); break;
      case 'bellows-return':
        data.bellows = 'returned'; this.note('bellows-returned'); this.flag('bellowsReturned');
        this.notice('Fennick fits the bellows. “Cheaper work from here on. I can infuse your weapon or reforge a relic.”');
        break;
      case 'bellows-sell':
        data.bellows = 'sold'; this.note('bellows-sold'); this.flag('bellowsSold'); this.reward('echoes', 110); break;
      case 'jar-deliver':
        data.jar = 'delivered'; this.note('jar-delivered'); this.flag('forgeHarmed');
        this.notice('The seal snaps. Smoke clings to the forge.');
        break;
      case 'mara-answer':
        data.mara.answered = true;
        data.mara.misses = 0;
        if (data.mara.index === 4) {
          data.mara.outcome = 'roped';
          this.note('mara-rope');
          this.flag('maraRope');
          game.learnMovement('grapple');
          this.notice('Mara hands you her line. You learn Grapple.');
        }
        if (data.mara.index === 2) {
          data.mara.outcome = 'charted';
          this.note('mara-under');
          this.flag('maraRemember');
          this.notice('Mara adds three places to your chart.');
        }
        break;
      case 'satchel':
        if (!data.endings.maraSatchel) {
          this.note(data.mara.index < 3 ? 'mara-lost' : 'mara-lost-deep'); this.flag('maraSatchel'); this.notice('Mara’s unfinished maps reveal three places.');
        }
        break;
      case 'pim-come': data.pim.state = 'following'; break;
      case 'pim-home': data.pim.state = 'home'; this.flag('pimSafe'); this.note('pim-home'); break;
      case 'pim-revive':
        data.pim.down = '';
        if (game.room.cleared) this.finishPimAmbush();
        else this.companion('pim', game.player, { hp: 30, damage: 7 });
        break;
      case 'corvin-trust': case 'corvin-threat':
        data.corvin.state = 'challenged'; data.corvin.hostile = kind === 'corvin-threat'; break;
      case 'corvin-fight': accepted = this.corvinFight(data.corvin.state === 'invasion'); break;
      case 'corvin-kill':
        data.corvin.state = 'killed'; this.note('corvin-killed'); this.flag('corvinKilled');
        this.reward('weapon', 'lantern'); break;
      case 'corvin-spare':
        data.corvin.state = data.corvin.hostile ? 'invasion' : game.deadBosses.has('root-surveyor') ? 'done' : 'ally';
        this.note('corvin-spared'); this.flag('corvinSpared');
        if (data.corvin.hostile) this.note('corvin-invasion');
        else if (data.corvin.state === 'done') {
          this.flag('corvinRemember');
          this.reward('weapon', 'lantern');
        }
        break;
      case 'widow-jar': data.jar = 'carried'; this.note('jar-warning'); break;
      case 'widow-refuse':
        if (data.widow.refused) return false;
        data.widow.refused = true;
        data.widow.refusals++;
        if (data.widow.refusals >= 2) this.note('widow-warning');
        if (data.widow.refusals === 3) {
          data.widow.state = 'hunt';
          this.notice('A seam opens in the Widow’s curtain.');
        }
        break;
      case 'widow-fight': accepted = this.widowFight(); break;
      case 'goat-invite':
        if (data.bram.state === 'meeting') {
          data.bram.state = 'invited'; data.bram.warned = true; this.note('goat-warning');
        }
        break;
      case 'goat-rescue': accepted = this.goatFight(); break;
      case 'incident': accepted = this.incidents.choose(value); break;
      case 'ilse': {
        const next = ilseChoose(this, value);
        if (next && next !== true) {
          game.dialogue = { id, node: next, campaign: true };
          game.setMode('dialogue');
          game.save();
          return true;
        }
        accepted = next;
        break;
      }
      case 'ember-show':
        game.dialogue = { id, node: STAGE_PAGES['fennick-ember'], campaign: true };
        game.setMode('dialogue');
        return true;
      case 'ember-insist':
        if (data.ember !== 'carried' || data.smith === 'gone') return false;
        data.ember = 'given';
        data.smith = 'gone';
        this.flag('emberGiven');
        this.flag('fennickGone');
        this.note('ember-given');
        this.reward('weapon', 'kettle-hammer');
        this.notice('Fennick lifts the ember in bare hands. The hammer comes out white, and he does not.');
        break;
      case 'ember-keep':
        if (data.ember !== 'carried') return false;
        data.ember = 'kept';
        this.flag('emberKept');
        this.note('ember-kept');
        this.notice('“Keep it far from fire,” says Fennick. “And far from me.”');
        break;
      case 'oss': {
        const next = ferryChoose(this, value);
        if (next && next !== true) {
          game.dialogue = { id, node: next, campaign: true };
          game.setMode('dialogue');
          game.save();
          return true;
        }
        accepted = next;
        break;
      }
      default: return false;
    }
    if (!accepted) return false;
    game.dialogue = null;
    game.setMode('playing');
    this.change();
    game.save();
    return true;
  }

  fennickReplies(page) {
    const { data } = this;
    const replies = this.forgeReplies(page);
    return data.ember === 'carried' && data.smith !== 'gone' ?
      [entry('ember-show', 'Show him the black ember'), ...replies] : replies;
  }

  forgeReplies(page) {
    const { data } = this;
    if (!['returned', 'sold'].includes(data.bellows)) page.text += ' If you find my old bellows in the Rootways cache, bring them home.';
    if (data.jar === 'carried') return [
      entry('jar-deliver', 'Deliver the sealed jar'), entry('shop', 'Show me the forge'),
      data.bellows === 'carried' ? entry('bellows-return', 'Return the bellows') : close
    ];
    if (data.bellows === 'carried') return [
      entry('bellows-return', 'Return the bellows'), entry('shop', 'Show me the forge'), close
    ];
    return page.replies;
  }

  marketOffers(id) {
    const { game, data } = this;
    if (id === 'widow') return [
      { id: 'moth-promise', kind: 'relic', cost: 70 },
      { id: 'hushed-coil', kind: 'relic', cost: 90 },
      ...(data.bellows === 'carried' ? [{ id: 'bellows', kind: 'trade', cost: 0 }] : [])
    ].map(offer => ({ ...offer, bought: data.widow.bought.includes(offer.id) || game.player.relics.has(offer.id) }));
    const seed = screenSeed(game.seed, 'bram-stock', game.cycle);
    const cost = base => Math.floor(base * (data.bram.discount ? .7 : 1));
    return [
      { id: shopAbilities[seed % shopAbilities.length], kind: 'ability', cost: cost(45) },
      { id: shopRelics[(seed >>> 9) % shopRelics.length], kind: 'relic', cost: cost(95) },
      { id: 'healing-dew', kind: 'heal', cost: cost(23) }
    ].map(offer => ({ ...offer, bought: data.bram.bought.includes(offer.id) ||
      (offer.kind === 'relic' && game.player.relics.has(offer.id)) ||
      (offer.kind === 'ability' && (game.player.learned.get(offer.id) ?? 0) >= game.catalog.abilities.get(offer.id).maxLevel) ||
      (offer.kind === 'heal' && game.player.hp >= game.stat(game.player, 'maxHp')) }));
  }

  buy(id) {
    const { game, data } = this;
    if (game.mode !== 'market') return false;
    const offer = this.marketOffers(game.market).find(offer => offer.id === id);
    if (!offer || offer.bought || game.echoes < offer.cost) return false;
    game.echoes -= offer.cost;
    if (offer.kind === 'trade') {
      data.bellows = 'sold';
      this.note('bellows-sold');
      this.flag('bellowsSold');
      this.reward('echoes', 110);
    } else {
      data[game.market].bought.push(id);
      if (offer.kind === 'heal') game.catalog.items.get(id).collect({ game, player: game.player });
      else this.reward(offer.kind, id);
    }
    game.save();
    return true;
  }
}

export function campaignFeature(id) {
  if (NPCS[id]) return { ...NPCS[id], model: id, character: true };
  if (id.startsWith('cache-')) return { model: 'chest', color: '#f0c582' };
  const event = INCIDENTS[id.slice(9)];
  if (event) return { name: event.name, model: event.model, color: event.color, character: event.model === 'traveler' || event.model === 'echo' };
  const models = {
    bellows: 'bellows', 'mara-satchel': 'satchel', 'mara-warning': 'tablet', 'forge-soot': 'chest', 'pim-down': 'pim-down', 'pim-memorial': 'circle',
    'goat-cage': 'cage', 'goat-bell': 'bell', 'escort-cairn': 'shrine', 'ilse-remains': 'shrine', 'forge-cold': 'chest'
  };
  return { model: models[id], color: '#dec197' };
}

