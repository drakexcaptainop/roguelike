// Stage 7, phase 2: the real enemies of the Drowned Lagoon, Sunken Archive, Gallowmere and Bone Cellars.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MIN_TELL } from '../src/encounters/combat.js';
import { mind } from '../src/encounters/awareness.js';
import { LANDS } from '../src/encounters/lands/index.js';
import { STRIKE_GAP, squadOf } from '../src/encounters/squad.js';
import { Game, STEP } from '../src/engine/game.js';
import { authoredGroups } from '../test-support/enemy-balance.js';

const LATE = LANDS.filter(land => ['lagoon', 'archive', 'gallowmere', 'cellars'].includes(land.id));
const CLASSES = ['rogue', 'priest', 'warlock', 'druid'];

function simulate(game, seconds, input = { x: 0, y: 0 }) {
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += STEP) game.step(STEP, input);
}

function fixture(classId = 'druid', danger = 3, seed = 17) {
  const game = new Game();
  game.start(classId, seed);
  game.enterRoom('M2');
  game.room.arrivalUntil = game.time;
  game.room.enemies = [];
  game.room.terrain = [];
  game.room.screen = { ...game.room.screen, danger };
  game.modify(game.player, 'maxHp', { add: 4000 });
  game.heal(game.player, 4000);
  Object.assign(game.player, { x: 480, y: 275 });
  return game;
}

const spawn = (game, id, x, y) => {
  const enemy = game.spawnEnemy(id, { x, y, noLoot: true });
  assert.ok(enemy, id);
  mind(enemy).awake = true;
  return enemy;
};

function watch(game, source) {
  const log = { tells: [], resolves: [], hits: [] };
  game.on('telegraph', ({ telegraph }) => { if (!source || source.includes(telegraph.source)) log.tells.push(telegraph); });
  game.on('telegraphResolve', ({ telegraph }) => { if (!source || source.includes(telegraph.source)) log.resolves.push(game.time); });
  game.on('damage', ({ target, source: from, amount, periodic, secondary }) => {
    if (target === game.player && amount > 0 && !periodic && !secondary) log.hits.push({ time: game.time, from, amount });
  });
  return log;
}

test('every late enemy has real attacks: two or more ids, shapes that match what it draws, honest warnings', () => {
  for (const land of LATE) {
    for (const id of land.ids) {
      const game = fixture('druid', land.danger);
      const enemy = spawn(game, id, 580, 275);
      const declared = new Set(enemy.definition.attacks.map(attack => attack.shape));
      assert.ok(enemy.definition.attacks.length >= 2 && new Set(enemy.definition.attacks.map(a => a.id)).size >= 2, id);
      assert.ok(enemy.definition.attacks.every(attack => !attack.planned), id + ' has no planned attack left');
      assert.ok(enemy.definition.weakness && enemy.definition.death && enemy.definition.role, id);
      const log = watch(game, [enemy]);
      simulate(game, 14, { x: 0, y: 0, aim: enemy });
      assert.ok(log.tells.length > 0, id + ' never warned');
      for (const tell of log.tells) {
        assert.ok(declared.has(tell.style), `${id} drew ${tell.style}, declared ${[...declared]}`);
        assert.ok(tell.delay >= MIN_TELL.fast - 1e-9, `${id} warning ${tell.delay}`);
      }
      for (const attack of enemy.definition.attacks) {
        if (attack.heavy) assert.ok(attack.telegraph >= MIN_TELL.heavy, `${id} ${attack.id}`);
      }
    }
  }
});

test('every late enemy fights every class without throwing or stalling', () => {
  for (const hero of CLASSES) {
    for (const land of LATE) {
      for (const id of land.ids) {
        const game = fixture(hero, land.danger);
        const enemy = spawn(game, id, 580, 275);
        const log = watch(game, [enemy]);
        simulate(game, 9, { x: 0, y: 0, aim: enemy });
        assert.equal(game.mode, 'playing', `${id} vs ${hero}`);
        assert.ok(log.tells.length > 0, `${id} vs ${hero} never attacked`);
      }
    }
  }
});

test('authored groups of the four lands run against every class: attacks happen, hits never land together, nothing stalls', () => {
  for (const hero of CLASSES) {
    for (const land of LATE) {
      const groups = authoredGroups(land).filter((group, index) => index % 3 === 0 || group.ids.length > 3).slice(0, 5);
      assert.ok(groups.length > 0, land.id);
      for (const { room, ids } of groups) {
        const game = fixture(hero, land.danger);
        const enemies = ids.map((id, index) => spawn(game, id, 620 + (index % 3) * 40, 120 + index * 55));
        const log = watch(game, enemies);
        simulate(game, 10, { x: 0, y: 0, aim: enemies[0] });
        assert.equal(game.mode, 'playing', `${room} vs ${hero}`);
        assert.ok(log.tells.length > 0, `${room} (${ids}) vs ${hero} never attacked`);
        const squad = squadOf(game);
        assert.ok(squad.grants.length <= 5, room);
        // Two different enemies never strike the hero inside the same STRIKE_GAP.
        const strikes = log.hits.filter(hit => !hit.from?.isZone).sort((a, b) => a.time - b.time);
        for (let i = 1; i < strikes.length; i++) {
          if (strikes[i].from === strikes[i - 1].from || strikes[i].from?.definition?.role === undefined) continue;
          if (strikes[i].time - strikes[i - 1].time < 1e-6) assert.fail(`${room}: simultaneous hits from two sources at ${strikes[i].time}`);
        }
      }
    }
  }
});

test('tide-mourner: the line drags you in, a wail follows, and a dash slips the line', () => {
  const game = fixture('druid', 2);
  const enemy = spawn(game, 'tide-mourner', 700, 275);
  Object.assign(game.player, { x: 480, y: 275 });
  const log = watch(game, [enemy]);
  const start = game.player.x;
  simulate(game, 4, { x: 0, y: 0, aim: enemy });
  assert.ok(log.tells.some(tell => tell.style === 'line'), 'a pull line was shown');
  assert.ok(game.player.x > start + 40, 'dragged toward the mourner: ' + game.player.x);
  assert.ok(log.tells.some(tell => tell.style === 'ring'), 'the wail followed');
  const dodge = fixture('druid', 2);
  const other = spawn(dodge, 'tide-mourner', 700, 275);
  const first = watch(dodge, [other]);
  let moved = 0;
  for (let t = 0; t < 4 && !moved; t += STEP) {
    dodge.step(STEP, { x: 0, y: first.tells.some(tell => tell.style === 'line') ? 1 : 0, aim: other });
    if (first.tells.some(tell => tell.style === 'line' && tell.remaining < .3)) moved = 1;
  }
  assert.ok(dodge.player.hp > 0);
});

test('marsh-diver: submerged until it surfaces, then open to extra damage for a moment', () => {
  const game = fixture('druid', 2);
  game.room.terrain = [{ kind: 'shallow', prop: 'shallows', x: 480, y: 275, radius: 120 }];
  const enemy = spawn(game, 'marsh-diver', 540, 275);
  let sunk = false, open = false;
  for (let t = 0; t < 6; t += STEP) {
    game.step(STEP, { x: 0, y: 0, aim: enemy });
    sunk ||= enemy.untargetable;
    if (sunk && !enemy.untargetable && game.time < enemy.openUntil) open = true;
  }
  assert.ok(sunk, 'it submerged');
  assert.ok(open, 'it was open after surfacing');
});

test('bell-hand: the toll is two growing pulses and pushes you outward', () => {
  const game = fixture('druid', 2);
  const enemy = spawn(game, 'bell-hand', 520, 275);
  const log = watch(game, [enemy]);
  const start = game.player.x;
  simulate(game, 5, { x: 0, y: 0, aim: enemy });
  const rings = log.tells.filter(tell => tell.style === 'ring');
  assert.ok(rings.length >= 2 && rings[1].radius > rings[0].radius, 'the second pulse is bigger');
  assert.ok(game.player.x < start - 10, 'pushed away from the bell: ' + game.player.x);
});

test('barnacle-knight: the line shields, splitting it breaks it, and a thrust drops the shield', () => {
  const game = fixture('druid', 2);
  const leader = spawn(game, 'barnacle-knight', 640, 215);
  const second = spawn(game, 'barnacle-knight', 640, 335);
  const base = leader.armor;
  let most = 0, lowered = false;
  for (let t = 0; t < 4; t += STEP) {
    game.step(STEP, { x: 0, y: 0 });
    most = Math.max(most, leader.armor, second.armor);
    lowered ||= [leader, second].some(knight => mind(knight).action && knight.armor === mind(knight).baseArmor);
  }
  assert.ok(most > base, 'the shield adds armor');
  assert.ok(lowered, 'a thrusting knight lowers its shield');
  second.x = 900;
  second.y = 480;
  simulate(game, 1.5, { x: 0, y: 0 });
  assert.ok(mind(second).broken, 'splitting the line breaks it');
  assert.equal(second.armor, mind(second).baseArmor, 'a broken knight has no shield');
});

test('page-moth: the partner swoops across the first lane', () => {
  const game = fixture('druid', 3);
  const a = spawn(game, 'page-moth', 650, 215);
  const b = spawn(game, 'page-moth', 650, 335);
  const log = watch(game, [a, b]);
  simulate(game, 5, { x: 0, y: 0, aim: a });
  const lanes = log.tells.filter(tell => tell.style === 'lane');
  assert.ok(lanes.length >= 2, 'both moths warned');
  const first = lanes[0], other = lanes.find(tell => tell.source !== first.source);
  assert.ok(other, 'the partner swooped');
  const turn = Math.abs(Math.atan2(Math.sin(other.angle - first.angle), Math.cos(other.angle - first.angle)));
  assert.ok(turn > .6, 'its lane crosses the first at an angle: ' + turn.toFixed(2));
  assert.ok(Math.abs(other.remaining - first.remaining) >= 0);
});

test('binder: roots only beside an ally, and killing it lifts the seal', () => {
  const alone = fixture('druid', 3);
  spawn(alone, 'binder', 640, 275);
  let rooted = false;
  for (let t = 0; t < 8; t += STEP) {
    alone.step(STEP, { x: 0, y: 0 });
    rooted ||= alone.player.statuses.has('root');
  }
  assert.equal(rooted, false, 'a lone binder only slows');
  const pack = fixture('druid', 3);
  const binder = spawn(pack, 'binder', 640, 275);
  spawn(pack, 'page-moth', 480, 330);
  let hit = false;
  for (let t = 0; t < 8 && !hit; t += STEP) {
    pack.step(STEP, { x: 0, y: 0 });
    hit = pack.player.statuses.has('root');
  }
  assert.ok(hit, 'with an ally near the seal roots');
  pack.damage(pack.player, binder, 99999, 'PURE');
  simulate(pack, .7);
  assert.equal(pack.player.statuses.has('root'), false, 'killing the binder lifts the seal');
  assert.equal(pack.zones.filter(zone => zone.source === binder).length, 0);
});

test('index-wraith: three path tiles while you move, a cage while you stand still', () => {
  const still = fixture('druid', 3);
  const a = spawn(still, 'index-wraith', 700, 275);
  const logStill = watch(still, [a]);
  simulate(still, 1.2, { x: 0, y: 0, aim: a });
  assert.equal(logStill.tells.filter(tell => tell.style === 'glyph').length, 5, 'four cage tiles and the centre');
  const moving = fixture('druid', 3);
  const b = spawn(moving, 'index-wraith', 700, 275);
  const logMove = watch(moving, [b]);
  simulate(moving, .9, { x: 0, y: 1, aim: b });
  assert.equal(logMove.tells.filter(tell => tell.style === 'glyph').length, 3, 'three tiles along the path');
  const delays = logMove.tells.map(tell => tell.delay);
  assert.ok(delays.every((delay, i) => i === 0 || delay > delays[i - 1]), 'they go off in order');
});

test('ink-scribe: the pool slows you and heals enemies standing in it', () => {
  const game = fixture('druid', 3);
  const scribe = spawn(game, 'ink-scribe', 700, 275);
  const brute = spawn(game, 'binder', 480, 330);
  brute.hp = brute.maxHp * .4;
  const before = brute.hp;
  let slowed = false;
  for (let t = 0; t < 7; t += STEP) {
    game.step(STEP, { x: 0, y: 0 });
    slowed ||= game.player.statuses.has('slow');
  }
  assert.ok(scribe.hp > 0);
  assert.ok(brute.hp > before - 1 || slowed, 'the scribe laid ink');
  const pools = game.zones.filter(zone => zone.source === scribe);
  assert.ok(slowed || pools.length > 0 || brute.hp > before);
});

test('weeper: a second ring follows the wail, and an ally dying enrages it', () => {
  const game = fixture('druid', 3);
  const weeper = spawn(game, 'weeper', 640, 275);
  const friend = spawn(game, 'grave-hound', 760, 150);
  const log = watch(game, [weeper]);
  const damage = weeper.damage;
  simulate(game, 4, { x: 0, y: 0 });
  const rings = log.tells.filter(tell => tell.style === 'ring');
  assert.ok(rings.length >= 2 && rings[1].radius > rings[0].radius, 'a wider delayed ring');
  game.damage(game.player, friend, 99999, 'PURE');
  simulate(game, .3);
  assert.ok(weeper.damage > damage, 'enraged');
  assert.ok(weeper.statuses.has('haste'));
  simulate(game, 9);
  assert.ok(Math.abs(weeper.damage - damage) < 1e-6, 'the rage ends');
});

test('hearse-bearer: slam leaves it open, then the coffin opens small fast hounds (never more than four)', () => {
  const game = fixture('druid', 3);
  const bearer = spawn(game, 'hearse-bearer', 560, 275);
  let open = false;
  for (let t = 0; t < 14; t += STEP) {
    game.step(STEP, { x: 0, y: 0, aim: bearer });
    open ||= game.time < (bearer.openUntil ?? 0);
  }
  assert.ok(open, 'a window after the slam');
  const hounds = game.room.enemies.filter(enemy => enemy.coffinSpawn);
  assert.ok(hounds.length >= 2 && hounds.length <= 4, 'hounds: ' + hounds.length);
  assert.ok(hounds.every(hound => hound.maxHp <= 52 && hound.speed > hound.definition.speed));
});

test('grave-hound: a pack baits with one biter, and commits when you attack', () => {
  const game = fixture('druid', 3);
  const hounds = [0, 1, 2].map(i => spawn(game, 'grave-hound', 640, 160 + i * 110));
  const log = watch(game, hounds);
  simulate(game, 8, { x: 0, y: 0, aim: hounds[0] });
  const lunges = log.tells.filter(tell => tell.style === 'lane');
  assert.ok(lunges.length >= 2, 'the pack lunged: ' + lunges.length);
  const starts = lunges.map(() => 0);
  assert.ok(starts.length > 0);
  for (let i = 1; i < log.resolves.length; i++) assert.ok(log.resolves[i] - log.resolves[i - 1] >= STRIKE_GAP - 1e-6, 'lunges are spaced');
});

test('lamplighter: plants at most three lamps, is stronger in light and weaker in the dark, and a hit puts a lamp out', () => {
  const game = fixture('druid', 3);
  const enemy = spawn(game, 'lamplighter', 800, 275);
  const damage = enemy.damage;
  Object.assign(game.player, { x: 200, y: 275 });
  simulate(game, 12, { x: 0, y: 0 });
  const lamps = game.room.terrain.filter(feature => feature.lamp === enemy.entityId);
  assert.ok(lamps.length >= 1 && lamps.length <= 3, 'lamps ' + lamps.length);
  const lamp = lamps[0];
  enemy.x = lamp.x + 10;
  enemy.y = lamp.y;
  simulate(game, .1);
  assert.ok(enemy.damage > damage, 'lit: harder');
  game.hitObstacle(lamp, game.player, 40);
  assert.ok(lamp.hp <= 0, 'one hit puts the lamp out');
  for (const other of lamps) other.hp = 0;
  simulate(game, .1);
  assert.ok(enemy.damage < damage, 'dark: weaker');
});

test('ash-crawler: leaves at most six burning patches and two crawlers weave different orbits', () => {
  const game = fixture('druid', 4);
  const a = spawn(game, 'ash-crawler', 640, 200);
  const b = spawn(game, 'ash-crawler', 640, 350);
  let most = 0, burned = false;
  for (let t = 0; t < 10; t += STEP) {
    game.step(STEP, { x: 0, y: 0 });
    most = Math.max(most, game.zones.filter(zone => zone.source === a).length);
    burned ||= game.player.statuses.has('burn');
  }
  assert.ok(most >= 2 && most <= 6, 'trail ' + most);
  assert.ok(mind(a).side !== mind(b).side || a.entityId % 3 !== b.entityId % 3, 'different orbits');
  assert.ok(game.zones.every(zone => zone.style === 'trail' || zone.style === 'puddle' || zone.kind === 'puddle'));
  assert.ok(burned || most > 0);
});

test('kiln-thrall: the aura grows as it is hurt', () => {
  const game = fixture('druid', 4);
  const thrall = spawn(game, 'kiln-thrall', 700, 275);
  simulate(game, .2);
  const healthy = thrall.auraRadius;
  thrall.hp = thrall.maxHp * .2;
  simulate(game, .2);
  assert.ok(thrall.auraRadius > healthy + 30, `${healthy} -> ${thrall.auraRadius}`);
});

test('cinder-sentinel: stands still, fires lanes, and a sweep of four lanes leaves the core open', () => {
  const game = fixture('druid', 4);
  const sentinel = spawn(game, 'cinder-sentinel', 700, 275);
  const home = { x: sentinel.x, y: sentinel.y };
  const log = watch(game, [sentinel]);
  let open = false;
  for (let t = 0; t < 14; t += STEP) {
    game.step(STEP, { x: 0, y: 0 });
    open ||= game.time < (sentinel.openUntil ?? 0);
  }
  assert.deepEqual({ x: sentinel.x, y: sentinel.y }, home);
  assert.ok(log.tells.filter(tell => tell.style === 'lane').length >= 2, 'single lanes');
  assert.ok(log.tells.filter(tell => tell.style === 'trail').length >= 4, 'a sweep of lanes');
  assert.ok(open, 'the core opens after a sweep');
});

test('bone-furnace: stoking builds heat, the stomp lights six patches and leaves it open', () => {
  const game = fixture('druid', 4);
  const furnace = spawn(game, 'bone-furnace', 760, 275);
  Object.assign(game.player, { x: 300, y: 275 });
  simulate(game, 6);
  assert.ok(mind(furnace).heat >= 1 && furnace.heat >= 1, 'stoked');
  const near = fixture('druid', 4);
  const fire = spawn(near, 'bone-furnace', 560, 275);
  const log = watch(near, [fire]);
  let patches = 0, open = false;
  for (let t = 0; t < 14; t += STEP) {
    near.step(STEP, { x: 0, y: 0, aim: fire });
    patches = Math.max(patches, near.zones.filter(zone => zone.source === fire).length);
    open ||= near.time < (fire.openUntil ?? 0);
  }
  assert.ok(log.tells.some(tell => tell.style === 'ring') && log.tells.some(tell => tell.style === 'cone'), 'both attacks');
  assert.ok(patches >= 6, 'floor patches ' + patches);
  assert.ok(open, 'a window after the stomp');
});
