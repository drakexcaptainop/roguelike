import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bossBehaviors, bossDefinitions } from '../src/encounters/boss/index.js';
import { eliteAffixes } from '../src/encounters/behaviors.js';
import { bestiary } from '../src/encounters/enemies.js';
import { createRewardState, dropTables, relics, rollDrops, rollEnemyRewards } from '../src/encounters/loot.js';
import { castWithRelics } from '../src/encounters/relics/index.js';
import { encounter, floorEncounter, scaleEnemy } from '../src/encounters/waves.js';
import { createCatalog } from '../src/engine/catalog.js';
import { Game, STEP } from '../src/engine/game.js';
import { distance, randomSource } from '../src/engine/math.js';
import { bossGame } from '../test-support/rooms.js';

function simulate(game, seconds) {
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += STEP) game.step(STEP);
}

function fixture(seed = 17, game = new Game()) {
  game.start('druid', seed);
  game.room.arrivalUntil = game.time;
  game.room.enemies = [];
  game.room.terrain = [];
  game.modify(game.player, 'maxHp', { add: 4000 });
  game.heal(game.player, 4000);
  Object.assign(game.player, { x: 480, y: 275 });
  return game;
}

function startBoss(id) {
  const region = { 'root-surveyor': 'whisperwood', 'drowned-vane': 'drowned-lagoon',
    'unbound-catalog': 'gallowmere', 'last-kiln': 'moon-cathedral' }[id];
  const game = fixture(17, bossGame(region, id));
  game.enterRoom('fixture-boss');
  const enemy = game.room.enemies[0];
  assert.equal(enemy.definition.id, id);
  Object.assign(enemy, { x: 615, y: 270 });
  Object.assign(game.player, { x: 525, y: 270 });
  return { game, enemy };
}

test('seeded drafts obey encounter bounds, native pools, scaling and elite limits', () => {
  const catalog = createCatalog();
  const pools = [
    'gumroot rust-tinker bramble-stalker',
    'bramble-stalker shellback bog-witch candle-acolyte',
    'marsh-diver gumroot bog-witch rust-tinker',
    'storm-harpy shellback rust-tinker lantern-duelist',
    'grave-hound lantern-duelist candle-acolyte bog-witch',
    'lantern-duelist grave-hound shellback candle-acolyte storm-harpy'
  ].map(pool => pool.split(' '));
  assert.equal(bestiary.length, 17);
  assert.equal(new Set(bestiary.map(enemy => enemy.behavior)).size, 17);
  assert.equal(bossDefinitions.length, 4);
  assert.equal(bossBehaviors.filter(behavior => bossDefinitions.some(boss => boss.id === behavior.id)).length, 4);
  const seen = new Set();
  for (let floor = 1; floor <= 6; floor++) {
    const config = floorEncounter(floor);
    for (let seed = 0; seed < 70; seed++) {
      const draft = index => encounter({ catalog, floor, index, random: randomSource(seed * 81371) });
      const rooms = [draft(0), draft(1)];
      assert.deepEqual(draft(0), rooms[0]);
      assert.notDeepEqual(rooms[0].map(enemy => enemy.id).sort(), rooms[1].map(enemy => enemy.id).sort());
      for (const room of rooms) {
        assert.ok(room.length >= (floor > 4 ? 3 : 2) && room.length <= config.maxEnemies);
        assert.ok(room.filter(enemy => enemy.affixes?.length).length <= (floor < 3 ? 0 : 1));
        for (const enemy of room) {
          assert.ok(pools[floor - 1].includes(enemy.id), enemy.id);
          const base = catalog.enemies.get(enemy.id);
          const affix = enemy.affixes?.[0];
          assert.equal(enemy.hp, Math.round(base.hp * config.hpScale * (affix ? 1.24 : 1)));
          if (affix) seen.add(affix.id);
        }
      }
      assert.deepEqual(draft(2).map(def => def.id), [config.bossId]);
    }
  }
  assert.deepEqual([...seen].sort(), eliteAffixes.map(affix => affix.id).sort());
});

test('every enemy produces at least one reachable telegraph and resolves an action in the simulation', () => {
  for (const definition of bestiary) {
    const game = fixture();
    const enemy = game.spawnEnemy(definition.id, { x: 523, y: 275, noLoot: true });
    const tells = [];
    let resolved = 0;
    game.on('telegraph', ({ telegraph }) => {
      if (telegraph.source === enemy) tells.push(telegraph);
    });
    game.on('telegraphResolve', ({ telegraph }) => {
      if (telegraph.source === enemy) resolved++;
    });
    simulate(game, 4);
    assert.ok(tells.length > 0, definition.id);
    assert.ok(tells.every(tell => ['circle', 'line', 'cone'].includes(tell.shape) && tell.delay > 0), definition.id);
    assert.ok(resolved > 0, definition.id);
  }
});

test('the first melee commit waits .8 seconds and respects the room cap', () => {
  const game = fixture();
  game.room.arrivalUntil = game.time + .8;
  const first = game.spawnEnemy('bramble-stalker', { x: 440, y: 275 });
  game.spawnEnemy('bramble-stalker', { x: 544, y: 275 });
  game.random = () => .99;
  simulate(game, .79);
  assert.equal(game.telegraphs.length, 0);
  simulate(game, .51);
  assert.equal(game.telegraphs.length, 1);
  const tell = game.telegraphs[0];
  assert.equal(tell.source, first);
  game.applyStatus(first, 'silence', .2);
  assert.equal(tell.cancelled, false);
  game.applyStatus(first, 'stun', .2);
  assert.equal(tell.cancelled, true);
});

test('each boss enters three phases, purges stale effects, and clears its own adds on death', () => {
  for (const boss of bossDefinitions) {
    const { game, enemy } = startBoss(boss.id);
    simulate(game, 1.53);
    assert.ok(game.telegraphs.some(tell => tell.source === enemy), boss.id);
    game.zone(enemy, enemy, { duration: 5, radius: 20, interval: 1, damage: 1, type: 'MAGICAL' });
    game.fire(enemy, 0, { speed: 20, range: 70, damage: 1, type: 'MAGICAL' });
    const second = enemy.maxHp * (boss.phases[0].below - 0.01);
    game.damage(game.player, enemy, enemy.hp - second, 'PURE');
    assert.equal(enemy.phase, 1, boss.id);
    assert.ok(!game.telegraphs.some(tell => tell.source === enemy), boss.id);
    assert.ok(!game.projectiles.some(shot => shot.source === enemy), boss.id);
    assert.ok(!game.zones.some(zone => zone.source === enemy), boss.id);
    const adds = game.room.enemies.filter(add => add.owner === enemy);
    assert.ok(adds.length > 0 && adds.every(add => add.noLoot && add.activating), boss.id);
    const third = enemy.maxHp * (boss.phases[1].below - 0.01);
    game.damage(game.player, enemy, enemy.hp - third, 'PURE');
    assert.equal(enemy.phase, 2, boss.id);
    simulate(game, .87);
    assert.ok(game.telegraphs.some(tell => tell.source === enemy), boss.id);
    const before = game.kills;
    game.damage(game.player, enemy, enemy.hp + 1, 'PURE');
    assert.ok(game.room.enemies.every(actor => actor.hp <= 0), boss.id);
    assert.ok(!game.telegraphs.some(tell => tell.source === enemy), boss.id);
    assert.equal(game.kills, before + 1, boss.id);
    game.step(STEP);
    assert.equal(game.room.cleared, true, boss.id);
  }
});

test('a boss hit crossing both thresholds selects the deepest phase only', () => {
  const { game, enemy } = startBoss('unbound-catalog');
  game.damage(game.player, enemy, enemy.hp * 0.75, 'PURE');
  assert.equal(enemy.phase, 2);
  assert.ok(game.room.enemies.every(actor => actor.definition.id !== 'folio-anchor'));
  simulate(game, 1.65);
  const tell = game.telegraphs.find(tell => tell.source === enemy);
  assert.equal(tell.radius, 130);
  assert.equal(tell.innerRadius, 56);
});

test('weighted rewards are exclusive and the tenth eligible death grants an available card', () => {
  const card = { id: 'only-legendary', rarity: 'legendary', maxLevel: 3 };
  const table = dropTables.find(table => table.id === 'standard');
  for (const { outcomes } of dropTables.filter(table => table.outcomes)) {
    assert.equal(Object.values(outcomes).reduce((sum, weight) => sum + weight, 0), 100);
  }
  const pity = { misses: 0 };
  for (let i = 0; i < 9; i++) assert.deepEqual(rollDrops(table, [card], () => 0, { pity }), []);
  assert.equal(pity.misses, 9);
  assert.deepEqual(rollDrops(table, [], () => 0, { pity }), []);
  assert.equal(pity.misses, 9);
  assert.deepEqual(rollDrops(table, [card], () => 0, { pity }), [{ kind: 'ability', id: card.id }]);
  assert.equal(pity.misses, 0);
  assert.deepEqual(rollDrops(table, [card], () => 0.41), [{ kind: 'item', id: 'healing-dew' }]);
  assert.deepEqual(rollDrops(table, [card], () => 0.52), [{ kind: 'item', id: 'ward-shard' }]);
  const lastKiln = dropTables.find(row => row.id === 'last-kiln');
  assert.deepEqual(rollDrops(lastKiln, [card], () => 0, { guaranteedAbility: true }), []);
});

test('reward draws are independent of encounter RNG, exclude adds, and honor pickup reservations', () => {
  const game = fixture();
  const other = fixture();
  const state = createRewardState();
  const otherState = createRewardState();
  const enemy = game.createEnemy(bestiary[0], { x: 520, y: 275 }, false);
  const draws = game => {
    const list = [];
    for (let i = 0; i < 12; i++) list.push(game.random());
    return list;
  };
  draws(game);
  const first = rollEnemyRewards({ game, enemy, guaranteedAbility: true, state });
  assert.deepEqual(first, rollEnemyRewards({ game: other, enemy, guaranteedAbility: true, state: otherState }));
  const second = rollEnemyRewards({ game, enemy, guaranteedAbility: true, state, floorDrops: first });
  assert.notEqual(first[0].id, second[0].id);
  assert.deepEqual(rollEnemyRewards({ game, enemy: { ...enemy, noLoot: true }, state }), []);
  assert.equal(state.pity.misses, 0);
  const locked = game.catalog.abilities.list.map(ability => ({ kind: 'ability', id: ability.id }));
  state.pity.misses = 9;
  assert.ok(!rollEnemyRewards({ game, enemy, state, floorDrops: locked }).some(drop => drop.kind === 'ability'));
  assert.equal(state.pity.misses, 9);
  assert.equal(rollEnemyRewards({ game, enemy, state })[0].kind, 'ability');
});

test('the relic registry holds unique rewards with persistent effects and cast-scoped Monogram damage', () => {
  assert.ok(relics.length >= 20);
  assert.equal(new Set(relics.map(relic => relic.id)).size, relics.length);
  const game = fixture();
  const { player } = game;
  const oldMax = game.stat(player, 'maxHp');
  const seedCompass = game.catalog.relics.get('seed-compass');
  assert.equal(seedCompass.collect({ game, player }), true);
  assert.equal(seedCompass.collect({ game, player }), false);
  assert.equal(game.stat(player, 'maxHp'), oldMax + 12);
  const original = player.definition.weapon.damage;
  game.catalog.relics.get('red-bead').collect({ game, player });
  assert.equal(player.definition.weapon.damage, original * 1.1);
  assert.equal(game.catalog.classes.get(player.definition.id).weapon.damage, original);
  game.catalog.relics.get('monogram-stone').collect({ game, player });
  const enemy = game.spawnEnemy('shellback', { x: 540, y: 275, noLoot: true });
  const cast = { game, caster: player, ability: { type: 'PURE', cast({ game }) {
    game.damage(player, enemy, 10, 'PURE');
    game.schedule(0.1, () => game.damage(player, enemy, 10, 'PURE'));
  } } };
  const initial = enemy.hp;
  castWithRelics(cast);
  castWithRelics(cast);
  simulate(game, 0.11);
  assert.ok(Math.abs(initial - enemy.hp - 43.6) < 1e-8);
  assert.ok(distance(enemy, player) < 100);
});

test('an enemy navigates around a blocked approach and fixes its aim at the start of a tell', () => {
  const game = fixture();
  game.room.obstacles = [{ left: 370, right: 410, top: 230, bottom: 320 }];
  const enemy = game.spawnEnemy('bramble-stalker', { x: 330, y: 275, noLoot: true });
  const tells = [];
  game.on('telegraph', ({ telegraph }) => { if (telegraph.source === enemy) tells.push(telegraph); });
  game.damage(game.player, enemy, 1, 'PURE');
  simulate(game, 4.2);
  assert.ok(tells.length);
  const { angle, x, y } = tells.at(-1);
  Object.assign(game.player, { x: 480, y: 365 });
  simulate(game, 0.1);
  assert.deepEqual({ angle: tells.at(-1).angle, x: tells.at(-1).x, y: tells.at(-1).y }, { angle, x, y });
});

