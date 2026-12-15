import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';

function run(classId = 'rogue') {
  const game = new Game();
  game.start(classId, 52);
  game.enterRoom('M2', 'west');
  game.player.x = 131;
  game.player.y = 270;
  return game;
}

function targets(game, ...positions) {
  game.room.terrain = [];
  const [template] = game.room.enemies;
  game.room.enemies = positions.map((position, index) => ({
    ...template, ...position, radius: 14, entityId: index + 1, hp: 500, maxHp: 500,
    statuses: new Map(), modifiers: [], speed: 0, noLoot: true,
    definition: { ...template.definition, behavior: 'boss-add', poise: undefined, range: 0 }
  }));
  return game.room.enemies;
}

const shot = { damage: 10, type: 'PURE', range: 250, speed: 1000 };

test('scheduled callbacks pause, run in order, allow cancellation and stay in their room', () => {
  const game = run();
  const calls = [];
  game.schedule(STEP * 2, () => calls.push('second'));
  const cancel = game.schedule(STEP, () => calls.push('cancelled'));
  assert.equal(cancel(), true);
  game.schedule(STEP, () => {
    calls.push('first');
    game.schedule(0, () => calls.push('third'));
  });
  game.togglePause();
  game.step(1);
  assert.deepEqual(calls, []);
  game.togglePause();
  game.step(STEP);
  assert.deepEqual(calls, ['first']);
  game.step(STEP);
  assert.deepEqual(calls, ['first', 'third', 'second']);

  const stale = game.schedule(0, () => calls.push('stale'));
  game.telegraph(game.player, { shape: 'circle', radius: 30, delay: 2 });
  game.zone(game.player, game.player, { radius: 30, duration: 2 });
  game.fire(game.player, 0, shot);
  game.summon(game.player, { id: 'test-pet', hp: 10, duration: 2, speed: 20 });
  game.enterRoom();
  assert.equal(stale(), false);
  assert.deepEqual([game.telegraphs, game.zones, game.projectiles, game.summons], [[], [], [], []]);
  game.step(STEP);
  assert.ok(!calls.includes('stale'));
});

test('zones include the final pulse, telegraphs resolve once, and summoned allies deal damage', () => {
  const game = run();
  const { player } = game;
  const [enemy] = targets(game, { x: player.x + 70, y: player.y });
  const events = [];
  for (const kind of ['zone', 'zoneTick', 'zoneExpire', 'telegraph', 'telegraphResolve', 'summon', 'summonAttack', 'summonExpire']) {
    game.on(kind, () => events.push(kind));
  }
  game.zone(player, enemy, { radius: 30, duration: 0.2, interval: 0.1, damage: 5, type: 'PURE' });
  game.telegraph(player, { shape: 'circle', radius: 30, delay: 0.2,
    onResolve: () => game.damage(player, enemy, 20, 'PURE') });
  game.summon(player, { id: 'test-pet', hp: 25, speed: 600, range: 15, cooldown: 1, duration: 0.5,
    damage: 7, type: 'PURE' });
  for (let index = 0; index < 64; index++) game.step(STEP);
  assert.equal(enemy.hp, 463);
  assert.equal(events.filter(event => event === 'zoneTick').length, 2);
  for (const kind of ['zone', 'zoneExpire', 'telegraph', 'telegraphResolve', 'summon', 'summonAttack', 'summonExpire']) {
    assert.equal(events.filter(event => event === kind).length, 1);
  }
  assert.deepEqual(game.summons, []);
});

test('projectiles sweep contacts, home, chain to a new target, and return to their owner', () => {
  const game = run();
  const { player } = game;
  const [near, far, upper] = targets(game, { x: 225, y: 270 }, { x: 280, y: 270 }, { x: 173, y: 190 });
  const hits = [];
  const expirations = [];
  game.fire(player, 0, { ...shot, pierce: true, onHit: ({ target }) => hits.push(target),
    onExpire: ({ reason }) => expirations.push(reason) });
  game.step(0.25);
  assert.deepEqual(hits, [near, far]);
  assert.deepEqual(expirations, ['range']);

  game.fire(player, 0, { ...shot, bounces: 1, onHit: ({ target }) => hits.push(target) });
  for (let index = 0; index < 28; index++) game.step(STEP);
  assert.deepEqual(hits.slice(2), [near, far]);

  const homing = game.fire(player, -Math.PI / 2, { ...shot, speed: 500, homing: 12, origin: { x: player.x, y: 235 } });
  game.step(STEP);
  assert.ok(homing.angle > -Math.PI / 2);
  for (let index = 0; index < 32; index++) game.step(STEP);
  assert.equal(upper.hp, 490);

  const returning = game.fire(player, Math.PI, { ...shot, range: 65, returns: true,
    onExpire: ({ reason }) => expirations.push(reason) });
  for (let index = 0; index < 32; index++) game.step(STEP);
  assert.equal(returning.returning, true);
  assert.deepEqual(expirations, ['range', 'return']);
});

test('phase changes clear source effects, modifiers expire, and displacement respects obstacles', () => {
  const game = run();
  const [enemy] = game.room.enemies;
  const source = game.player;
  const phases = [];
  enemy.definition = { ...enemy.definition, phases: [{ below: 0.7 }, { below: 0.4, onEnter: event => phases.push(event.phase) }] };
  game.telegraph(enemy, { shape: 'circle', radius: 30, delay: 2 });
  game.zone(enemy, enemy, { radius: 30, duration: 2 });
  game.fire(enemy, Math.PI, shot);
  game.damage(source, enemy, enemy.hp * 0.62, 'PURE');
  assert.deepEqual(phases, [2]);
  assert.deepEqual([game.telegraphs, game.zones, game.projectiles], [[], [], []]);

  const remove = game.modify(source, 'armor', { add: 15, duration: STEP, source: 'test' });
  assert.equal(game.stat(source, 'armor'), source.armor + 15);
  game.step(STEP);
  assert.equal(game.stat(source, 'armor'), source.armor);
  assert.equal(remove(), false);
  game.room.terrain = [];
  game.room.obstacles = [{ left: 230, right: 250, top: 220, bottom: 320 }];
  assert.ok(Math.abs(game.pull(source, { x: 380, y: source.y }, 200) - (230 - source.radius - 131)) < 1e-6);
  assert.equal(game.lineOfSight(source, { x: 380, y: source.y }), false);
});

test('caps apply to live effects and secondary hits can kill without replaying hit hooks', () => {
  const game = run();
  const { player } = game;
  const [first, second] = targets(game, { x: 220, y: 270 }, { x: 240, y: 270 });
  const calls = [];
  player.definition = { ...player.definition, hooks: {
    onHit() { calls.push('hit'); game.damage(player, second, 1000, 'PURE'); },
    onKill() { calls.push('kill'); }
  } };
  game.damage(player, first, 11, 'PURE');
  assert.deepEqual(calls, ['hit', 'kill']);
  assert.equal(second.hp, 0);
  const spawn = game.spawnEnemy('bramble-stalker', { x: 600, y: 200 });
  assert.ok(spawn.hp > 0);
  assert.ok(game.room.enemies.includes(spawn));
  for (let index = 0; index < 300; index++) {
    game.fire(player, 0, shot);
    game.schedule(1, () => {});
    game.zone(player, player, { radius: 1, duration: 2 });
    game.telegraph(player, { shape: 'circle', radius: 1, delay: 2 });
    game.summon(player, { id: 'test-pet', hp: 20, speed: 20, duration: 2 });
  }
  assert.deepEqual([game.projectiles.length, game.scheduled.size, game.zones.length, game.telegraphs.length, game.summons.length],
    [256, 256, 48, 48, 12]);
});
