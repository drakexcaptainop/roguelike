import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sandbox, devCatalog } from '../src/dev/sandbox.js';
import * as workshop from '../src/dev/workshop.js';
import { buildArenas } from '../src/dev/arenas.js';
import { ARENA_CLEARANCE } from '../src/encounters/boss/arena.js';
import { READING } from '../src/encounters/boss/reading.js';
import { Game, STEP } from '../src/engine/game.js';
import { contains, fits, isGap, isSolid } from '../src/engine/geometry.js';
import { distance } from '../src/engine/math.js';
import { movementPath } from '../src/encounters/navigation.js';
import { WORLD } from '../src/world/world.js';
import { bossGame } from '../test-support/rooms.js';

const BOSSES = ['mother-gumroot', 'root-surveyor', 'bell-tower-matriarch', 'drowned-vane', 'unbound-catalog', 'last-kiln'];
const ROOMS = { 'mother-gumroot': 'gumroot-glade', 'root-surveyor': 'surveyor-hall',
  'drowned-vane': 'vane-dial', 'unbound-catalog': 'catalog-hall' };
const REWORKED = Object.keys(ROOMS);
const SCREENS = { 'mother-gumroot': 'M9', 'drowned-vane': 'L9', 'unbound-catalog': 'D7' };

function run(game, seconds, input = () => ({})) {
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += STEP) game.step(STEP, input());
}

function fight(id, { arena = ROOMS[id] ?? 'open', hero = 'rogue', seed = 3, distanceX = 150 } = {}) {
  const game = new Sandbox({ catalog: devCatalog(workshop), arenas: buildArenas() });
  game.start(hero, seed);
  game.setArena(arena);
  game.options.god = true;
  Object.assign(game.player, { x: 420, y: 270 });
  const [boss] = game.spawn(id, { at: { x: 420 + distanceX, y: 270 } });
  const log = { reads: [], phases: [], opens: [], tells: [] };
  game.on('bossRead', event => log.reads.push({ ...event, time: game.time }));
  game.on('bossPhase', event => log.phases.push(event.phase));
  game.on('bossOpen', event => log.opens.push(event.duration));
  game.on('telegraph', ({ telegraph }) => { if (telegraph.source === boss) log.tells.push({ ...telegraph, time: game.time }); });
  run(game, 1.3);
  return { game, boss, log };
}

// Frees the boss and forgets its pending attack, so only the habit under test can start one.
function idle(game, boss) {
  game.cancelSource(boss);
  if (boss.bossState) Object.assign(boss.bossState, { action: null, move: null, recovery: 30 });
  if (boss.ai) Object.assign(boss.ai, { action: null, motion: null, chainAt: 0, chain: 0, groundedUntil: 0, recoverUntil: game.time + 30 });
  boss.openUntil = 0;
  game.telegraphs = [];
}

const habits = {
  healing(game) {
    game.player.drinking = .38;
  },
  spamming(game, boss) {
    for (let i = 0; i < READING.spamming.attacks; i++) {
      game.player.attackedAt = game.time;
      game.step(STEP);
    }
  },
  range(game, boss) {
    Object.assign(boss, { x: 830, y: 270 });
    Object.assign(game.player, { x: 150, y: 270 });
    run(game, READING.range.hold, () => ({}));
  }
};

test('every boss answers each habit after a visible delay and then waits out its cooldown', () => {
  for (const id of BOSSES) {
    for (const [habit, provoke] of Object.entries(habits)) {
      const { game, boss, log } = fight(id, { distanceX: 120, arena: 'open' });
      // A charging or chasing boss would close the gap the range habit needs.
      idle(game, boss);
      const speed = boss.speed;
      boss.speed = 0;
      run(game, .2);
      provoke(game, boss);
      const noticed = game.time;
      const count = log.tells.length;
      run(game, 1);
      const read = log.reads.find(event => event.habit === habit);
      assert.ok(read, id + ' ' + habit);
      assert.ok(read.label.length > 0 && read.boss === boss);
      const tell = log.tells.slice(count)[0];
      assert.ok(tell, id + ' ' + habit + ' telegraph');
      assert.ok(tell.time - noticed >= .35 - STEP * 2, id + ' ' + habit + ' reacted in ' + (tell.time - noticed));
      assert.ok(tell.delay >= .5 && ['circle', 'line', 'cone'].includes(tell.shape), id + ' ' + habit);

      run(game, 2.2);
      idle(game, boss);
      boss.speed = speed * 0;
      const answered = log.reads.length;
      game.player.drinking = 0;
      run(game, .1);
      provoke(game, boss);
      run(game, .8);
      assert.equal(log.reads.filter((event, i) => i >= answered && event.habit === habit).length, 0, id + ' ' + habit + ' cooldown');
    }
  }
});

test('the same ability spammed is noticed, while mixed casts, decoys and hidden players are not', () => {
  const { game, boss, log } = fight('root-surveyor');
  idle(game, boss);
  const cast = id => {
    Object.assign(game.player, { castAt: game.time, castId: id });
    run(game, .2);
  };
  for (const id of ['a', 'b', 'c', 'a', 'b', 'c']) cast(id);
  run(game, .5);
  assert.equal(log.reads.length, 0);
  cast('a');
  run(game, .6);
  assert.equal(log.reads.at(-1)?.habit, 'spamming');

  for (const unseen of [{ hidden: true }, null]) {
    const other = fight('root-surveyor');
    idle(other.game, other.boss);
    if (unseen) Object.assign(other.game.player, unseen);
    else other.game.decoy = { x: 200, y: 200, expiresAt: Infinity };
    other.game.player.drinking = .38;
    run(other.game, .8);
    assert.equal(other.log.reads.length, 0);
  }
});

test('big moves leave an opening in which the boss stays put and takes a quarter more', () => {
  for (const id of REWORKED) {
    const { game, boss, log } = fight(id, { distanceX: 80 });
    for (let i = 0; i < 40 / STEP && !(game.time < boss.openUntil); i++) game.step(STEP);
    assert.ok(game.time < boss.openUntil, id);
    assert.ok(log.opens[0] >= 1 && log.opens[0] <= 1.8);
    assert.equal(boss.bossState.move, null);
    const at = { x: boss.x, y: boss.y };
    const count = log.tells.length;
    const open = game.damage(game.player, boss, 10, 'PURE');
    run(game, .6);
    assert.deepEqual({ x: boss.x, y: boss.y }, at);
    assert.equal(log.tells.length, count);
    boss.openUntil = 0;
    assert.ok(Math.abs(open - game.damage(game.player, boss, 10, 'PURE') * 1.25) < 1e-8);
  }
});

test('every rework names their moves and chain a quick beat into a delayed one', () => {
  for (const [id, combos] of [['mother-gumroot', ['Slap and Settle', 'Mother’s Embrace']],
    ['root-surveyor', ['Measure Twice', 'Boundary']], ['drowned-vane', ['Tick and Toll', 'Undertow']],
    ['unbound-catalog', ['Footnote', 'Final Entry']]]) {
    const seen = new Map();
    for (const phase of [0, 1, 2]) {
      const { game, boss, log } = fight(id, { distanceX: 90 });
      game.setBossPhase(phase);
      let current = null, before = log.tells.length, from = 0;
      for (let i = 0; i < 30 / STEP; i++) {
        game.step(STEP);
        const name = boss.bossState.move;
        if (name && name !== current) from = before;
        if (name) seen.set(name, log.tells.slice(from));
        current = name;
        before = log.tells.length;
      }
    }
    for (const name of combos) {
      const beats = seen.get(name);
      assert.ok(beats?.length >= 2, id + ' ' + name + ' ' + [...seen.keys()]);
      assert.ok(beats[1].delay >= beats[0].delay + .4 && beats[1].time > beats[0].time + beats[0].delay - STEP, name);
    }
    assert.ok(seen.size >= 6, id + ' ' + [...seen.keys()]);
  }
});

// Flood fill: every spot an actor of this size can stand on is reachable from every other.
function connected(game, radius) {
  const { left, right, top, bottom } = game.room.bounds;
  const cell = 8;
  const open = new Set();
  for (let x = 0; left + x * cell <= right; x++) {
    for (let y = 0; top + y * cell <= bottom; y++) {
      if (fits(game.room, { x: left + x * cell, y: top + y * cell }, radius)) open.add(x + ',' + y);
    }
  }
  const queue = [open.values().next().value];
  open.delete(queue[0]);
  while (queue.length) {
    const [x, y] = queue.pop().split(',').map(Number);
    for (const key of [(x + 1) + ',' + y, (x - 1) + ',' + y, x + ',' + (y + 1), x + ',' + (y - 1)]) {
      if (open.delete(key)) queue.push(key);
    }
  }
  return open.size === 0;
}

const pieces = game => (game.room.terrain ?? []).filter(feature => feature.arena);

test('each new phase warns then changes the arena without splitting the floor or covering anyone', () => {
  // Pieces standing after phases 1 and 2: a spec that breaks the clearance rule would be silently dropped.
  const expected = { 'mother-gumroot': [4, 8], 'root-surveyor': [3, 5], 'drowned-vane': [4, 8], 'unbound-catalog': [5, 9] };
  for (const id of REWORKED) {
    const { game, boss } = fight(id);
    const looks = new Set();
    for (const phase of [1, 2]) {
      const before = pieces(game);
      const version = game.room.arenaVersion;
      const tells = [];
      const off = game.on('telegraph', ({ telegraph }) => { if (telegraph.kind === 'arena') tells.push(telegraph); });
      // Stand clear: a solid piece waits for whoever is on its spot (tested below).
      Object.assign(game.player, { x: 100, y: 440 });
      game.setBossPhase(phase);
      assert.equal(boss.bossState.phase, phase);
      assert.equal(pieces(game).length, before.length, 'nothing before the warning');
      assert.ok(tells.length > 0 && tells.every(tell => tell.delay >= 1));
      run(game, 1.6);
      off();
      const after = pieces(game);
      assert.ok(after.length > before.length && game.room.arenaVersion > version, id + ' ' + phase);
      assert.equal(after.length, expected[id][phase - 1], id + ' ' + phase);
      assert.equal(new Set(after.map(feature => feature.id)).size, after.length);
      for (const feature of after) looks.add(feature.look);
      assert.ok(connected(game, 15) && connected(game, boss.radius), id + ' ' + phase);
    }
    assert.ok(looks.size >= 2, id);
    assert.ok([...looks].every(look => ['jam', 'root-wall', 'rubble', 'pit', 'spikes', 'flood', 'shelf-wall', 'ink'].includes(look)));
    game.setBossPhase(0);
    assert.equal(pieces(game).length, 0);
  }
});

test('a solid piece waits while someone stands on its spot, and warns again before rising', () => {
  const { game, boss } = fight('root-surveyor');
  game.options.freeze = true;
  Object.assign(game.player, { x: 481, y: 200 });
  const warnings = [];
  game.on('telegraph', ({ telegraph }) => { if (telegraph.kind === 'arena' && telegraph.shape === 'line') warnings.push(game.time); });
  game.setBossPhase(1);
  game.options.freeze = false;
  boss.speed = 0;
  const wall = () => pieces(game).find(feature => feature.look === 'root-wall');
  const stay = () => {
    Object.assign(game.player, { x: 481, y: 200, dash: null });
    if (boss.bossState) boss.bossState.recovery = 9;
    return {};
  };
  run(game, 4, stay);
  assert.equal(wall(), undefined);
  assert.ok(warnings.length > 4);
  Object.assign(game.player, { x: 300, y: 270 });
  run(game, .8);
  assert.ok(wall());
  assert.ok(!contains(wall(), game.player, game.player.radius));
  for (const feature of pieces(game).filter(feature => isSolid(feature) || isGap(feature))) {
    assert.ok(feature.left === undefined || feature.left - game.room.bounds.left >= ARENA_CLEARANCE);
  }
});

test('survey lines warn before they erupt and only hurt those still on them', () => {
  const { game, boss } = fight('root-surveyor');
  game.setBossPhase(1);
  game.options.god = false;
  game.modify(game.player, 'maxHp', { add: 4000 });
  game.heal(game.player, 4000);
  boss.speed = 0;
  game.room.enemies = [boss];
  const still = () => {
    Object.assign(game.player, { x: 400, y: 270, dash: null });
    boss.bossState.recovery = 9;
    return {};
  };
  run(game, 1.45, still);
  const hp = game.player.hp;
  let warned;
  for (let i = 0; i < 8 / STEP && game.player.hp === hp; i++) {
    game.step(STEP, still());
    if (game.telegraphs.some(tell => tell.kind === 'arena' && tell.x === 385)) warned ??= game.time;
  }
  assert.ok(game.player.hp < hp);
  assert.ok(game.time - warned >= .9);
});

test('the arena is removed when the fight is lost, won or restarted', () => {
  for (const [id, screen] of Object.entries(SCREENS)) {
    const start = () => {
      const room = { ...WORLD[screen], id: screen };
      const game = new Game({ world: { ...WORLD, [screen]: room } });
      game.start('druid', 4);
      game.enterRoom(screen);
      const boss = game.room.enemies[0];
      game.room.arrivalUntil = game.time;
      game.modify(game.player, 'maxHp', { add: 4000 });
      game.heal(game.player, 4000);
      game.damage(game.player, boss, boss.hp - boss.maxHp * .25, 'PURE');
      run(game, 2);
      assert.ok(pieces(game).length >= 6, id);
      return { game, boss };
    };
    const victory = start();
    victory.game.damage(victory.game.player, victory.boss, victory.boss.hp + 1, 'PURE');
    assert.equal(pieces(victory.game).length, 0, id);
    assert.ok(!victory.game.telegraphs.some(tell => tell.kind === 'arena'));
    victory.game.enterRoom(screen);
    assert.equal(pieces(victory.game).length, 0);

    const loss = start();
    const version = loss.game.room.arenaVersion;
    loss.game.damage(loss.boss, loss.game.player, 99999, 'PURE');
    assert.equal(loss.game.mode, 'dead');
    assert.equal(pieces(loss.game).length, 0, id);
    assert.ok(loss.game.room.arenaVersion > version);
    loss.game.respawn();
    loss.game.enterRoom(screen);
    assert.equal(pieces(loss.game).length, 0);
    assert.equal(loss.game.room.enemies[0].bossState, undefined);
    assert.ok(WORLD[screen].layout.terrain.every(feature => !feature.arena));
  }
  for (const id of REWORKED) {
    const { game } = fight(id);
    game.setBossPhase(2);
    run(game, 2);
    assert.ok(pieces(game).length > 0, id);
    game.replay();
    assert.equal(pieces(game).length, 0, id);
  }
});

test('Mother Gumroot hesitates once when the player is nearly gone', () => {
  const { game, boss, log } = fight('mother-gumroot');
  game.options.god = false;
  game.player.hp = game.stat(game.player, 'maxHp') * .2;
  game.player.invulnerable = 9;
  run(game, .1);
  const story = () => log.reads.filter(read => read.habit === 'story');
  assert.equal(story().length, 1);
  const count = log.tells.length;
  run(game, 2);
  assert.equal(log.tells.length, count);
  assert.equal(boss.bossState.move, null);
  run(game, 4);
  assert.ok(log.tells.length > count);
  assert.equal(story().length, 1);
});

test('the Surveyor re-measures the buried names only for a player who read the plate, and only once', () => {
  for (const read of [false, true]) {
    const { game, boss, log } = fight('root-surveyor');
    if (read) game.journal.add('buried-memories');
    game.setBossPhase(2);
    assert.equal(log.reads.filter(event => event.habit === 'story').length, read ? 1 : 0);
    assert.equal(boss.openUntil - game.time > 2, read);
    game.setBossPhase(2);
    assert.equal(log.reads.filter(event => event.habit === 'story').length, read ? 1 : 0);
  }
});

test('Vane and the Catalog answer their own memory once, and only for a player who read it', () => {
  for (const [id, note] of [['drowned-vane', 'sunk-city'], ['unbound-catalog', 'passenger-ledger']]) {
    for (const read of [false, true]) {
      const { game, boss, log } = fight(id);
      if (read) game.journal.add(note);
      const story = () => log.reads.filter(event => event.habit === 'story').length;
      game.setBossPhase(1);
      assert.equal(story(), 0);
      game.setBossPhase(2);
      assert.equal(story(), read ? 1 : 0, id);
      assert.equal(boss.openUntil - game.time > 2, read, id);
      game.setBossPhase(2);
      assert.equal(story(), read ? 1 : 0, id);
    }
  }
});

test('a Folio Anchor never sits where a shelf is about to rise', () => {
  const { game, boss } = fight('unbound-catalog');
  game.options.freeze = true;
  Object.assign(boss, { x: 615, y: 180 });
  game.setBossPhase(1);
  const anchors = game.room.enemies.filter(enemy => enemy.definition.id === 'folio-anchor');
  assert.equal(anchors.length, 2);
  game.options.freeze = false;
  boss.speed = 0;
  Object.assign(boss, { x: 600, y: 270 });
  run(game, 1.6);
  const shelves = pieces(game).filter(isSolid);
  assert.equal(shelves.length, 2);
  for (const anchor of anchors) assert.ok(shelves.every(shelf => !contains(shelf, anchor, anchor.radius)));
});

test('the test room jumps every live boss to a phase', () => {
  for (const id of [...BOSSES, 'test-warden']) {
    const { game, boss, log } = fight(id, { arena: 'open' });
    game.setBossPhase(2);
    run(game, .1);
    assert.equal(boss.bossState.phase, 2, id);
    assert.equal(boss.phase, 2, id);
    assert.equal(log.phases.at(-1), 2, id);
    run(game, 3);
    assert.equal(game.mode, 'playing');
  }
});

// A simple bot: close in, attack, cast, dash now and then. It only has to finish the fight.
// With `pathing` it walks around water and furniture, and `sustain` keeps it alive while still being hit.
function botFight(game, boss, log, name, { pathing = false, sustain = false } = {}) {
  const range = game.equippedWeapon().kind === 'melee' ? 70 : 190;
  let frame = 0, last = game.time, longest = 0, seen = log.tells.length, way = null;
  while (boss.hp > 0 && game.time < 150) {
    const target = game.room.enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable)
      .sort((a, b) => distance(game.player, a) - distance(game.player, b))[0] ?? boss;
    const gap = distance(game.player, target);
    const blocked = pathing && !game.lineOfSight(game.player, target);
    if (pathing && frame % 20 === 0) way = blocked || gap > range ? movementPath(game, game.player, target)?.[0] : null;
    const step = way && distance(game.player, way) > 4 ? way : target;
    const length = distance(game.player, step) || 1;
    const move = gap > range || blocked ? 1 : 0;
    frame++;
    if (sustain && game.player.hp < 2000) game.heal(game.player, 4000);
    game.step(STEP, { x: move * (step.x - game.player.x) / length, y: move * (step.y - game.player.y) / length,
      aim: target, attack: frame % 90 !== 0, casts: frame % 120 === 0 ? [0, 1] : [], dash: frame % 480 === 0 });
    const busy = boss.bossState?.move || log.tells.length !== seen || game.time < boss.openUntil;
    seen = log.tells.length;
    if (busy) last = game.time;
    else longest = Math.max(longest, game.time - last);
  }
  assert.ok(boss.hp <= 0, name + ' hp ' + boss.hp + ' at ' + game.time);
  assert.deepEqual(log.phases, [1, 2], name);
  assert.ok(longest < 4.5, name + ' idle ' + longest);
  assert.equal(pieces(game).length, 0);
}

const HEROES = ['rogue', 'priest', 'warlock', 'druid'];

test('bot fights run through every phase of every reworked boss without stalling', () => {
  for (const id of REWORKED) {
    for (const seed of [1, 7, 23, 91]) {
      const hero = HEROES[seed % 4];
      const { game, boss, log } = fight(id, { seed, hero, distanceX: 200 });
      botFight(game, boss, log, id + ' ' + hero + ' ' + seed);
    }
  }
});

test('bot fights run through every phase in L9 and D7 themselves, with and without the memory read', () => {
  for (const [screen, note] of [['L9', 'sunk-city'], ['D7', 'passenger-ledger']]) {
    for (const seed of [2, 5, 12, 31, 44, 63]) {
      const hero = HEROES[seed % 4];
      const game = new Game();
      game.start(hero, seed);
      if (seed % 2) game.journal.add(note);
      game.enterRoom(screen);
      const boss = game.room.enemies[0];
      const log = { reads: [], phases: [], tells: [] };
      game.on('bossRead', event => log.reads.push(event));
      game.on('bossPhase', event => log.phases.push(event.phase));
      game.on('telegraph', ({ telegraph }) => { if (telegraph.source === boss) log.tells.push(telegraph); });
      game.modify(game.player, 'maxHp', { add: 4000 });
      game.heal(game.player, 4000);
      botFight(game, boss, log, screen + ' ' + hero + ' ' + seed, { pathing: true, sustain: true });
      assert.equal(log.reads.filter(event => event.habit === 'story').length, seed % 2, screen + ' ' + seed);
    }
  }
});

test('a boss room in the campaign still works with the reading pieces', () => {
  const game = bossGame('gallowmere', 'unbound-catalog');
  game.start('druid', 2);
  game.enterRoom('fixture-boss');
  game.room.arrivalUntil = game.time;
  run(game, 2);
  assert.ok(game.room.enemies[0].bossState.reading);
});
