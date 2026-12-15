import assert from 'node:assert/strict';
import test from 'node:test';
import { createCatalog } from '../src/engine/catalog.js';
import { mitigate } from '../src/engine/damage.js';
import { Game, STEP } from '../src/engine/game.js';
import { randomSource, weightedPick } from '../src/engine/math.js';
import { registry } from '../src/engine/registry.js';
import { rollDrops } from '../src/encounters/loot.js';
import { doorway } from '../src/world/world.js';
import '../src/world/renderer.js';
import '../src/presentation/ui.js';
import '../src/presentation/audio.js';

test('each damage type applies its own protection, and pure ignores both', () => {
  const target = { armor: 100, resist: 300 };
  assert.equal(mitigate(100, 'PHYSICAL', target), 50);
  assert.equal(mitigate(100, 'MAGICAL', target), 25);
  assert.equal(mitigate(100, 'PURE', target), 100);
  assert.equal(mitigate(100, 'PHYSICAL', { armor: -100 }), 150);
  assert.equal(mitigate(-10, 'PURE', target), 0);
  assert.throws(() => mitigate(100, 'UNKNOWN', target), /Unknown damage type/);
});

test('registries validate duplicate IDs, missing lookups, and starting loadouts', () => {
  assert.throws(() => registry('test', [{ id: 'a' }, { id: 'a' }]), /Duplicate/);
  assert.throws(() => registry('test', [{ id: 'A' }]), /valid id/);
  const catalog = createCatalog();
  assert.throws(() => catalog.abilities.get('missing'), /Unknown ability/);
  assert.deepEqual(catalog.classes.list.map(hero => hero.name), ['Rogue', 'Priest', 'Warlock', 'Druid']);
  assert.equal(new Set(catalog.classes.list.map(hero => hero.speed)).size, 4);
  for (const hero of catalog.classes.list) {
    assert.ok(hero.starting.length >= 2);
    for (const id of hero.starting) assert.ok(catalog.abilities.has(id));
  }
  for (const enemy of [...catalog.enemies.list, ...catalog.bosses.list]) {
    assert.ok(catalog.behaviors.has(enemy.behavior));
    assert.ok(catalog.dropTables.has(enemy.loot));
  }
});

test('weighted rolls skip zero weights and pick available rarities', () => {
  const table = [{ value: 'a', weight: 1 }, { value: 'zero', weight: 0 }, { value: 'b', weight: 3 }];
  assert.equal(weightedPick(table, () => 0), 'a');
  assert.equal(weightedPick(table, () => 0.25), 'b');
  assert.equal(weightedPick([], () => 0), null);
  const catalog = createCatalog();
  const loot = catalog.dropTables.get('standard');
  assert.deepEqual(rollDrops(loot, catalog.abilities.list, () => 0), []);
  assert.deepEqual(rollDrops(loot, catalog.abilities.list, () => 0.99, { guaranteedAbility: true }),
    [{ kind: 'ability', id: catalog.abilities.list.filter(card => card.rarity === 'rare' && card.droppable !== false).at(-1).id }]);
  const rare = catalog.abilities.list.filter(ability => ability.rarity === 'rare');
  assert.equal(rollDrops(loot, rare, () => 0.99, { guaranteedAbility: true })[0].id, rare.at(-1).id);
  const seeded = seed => Array.from({ length: 50 }, () => rollDrops(loot, catalog.abilities.list, seed));
  assert.deepEqual(seeded(randomSource(41)), seeded(randomSource(41)));
});

test('shield absorbs mitigated damage and leaves pure damage untouched', () => {
  const game = new Game();
  game.start('druid', 30);
  game.enterRoom('M1');
  game.time = game.room.arrivalUntil;
  const { player } = game;
  const enemy = game.room.enemies[0];
  game.applyStatus(player, 'shield', 5, { power: 12 });
  assert.equal(game.damage(enemy, player, 10, 'PURE'), 10);
  assert.equal(player.statuses.get('shield').power, 12);
  assert.equal(game.damage(enemy, player, 10, 'PHYSICAL'), 0);
  assert.equal(player.statuses.get('shield').power, 4);
  assert.equal(game.damage(enemy, player, 10, 'PHYSICAL'), 4);
  assert.equal(player.statuses.has('shield'), false);
});

test('each class moves, attacks, casts, and dashes in the fixed-step simulation', () => {
  const game = new Game();
  for (const id of ['rogue', 'priest', 'warlock', 'druid']) {
    game.start(id, 21);
    game.enterRoom('M1');
    const { player } = game;
    const enemy = game.room.enemies[0];
    Object.assign(enemy, { x: player.x + 60, y: player.y });
    game.step(STEP, { attack: true, aim: enemy, x: 1 });
    for (let frame = 0; frame < 28; frame++) game.step(STEP, { aim: enemy });
    assert.ok(enemy.hp < enemy.maxHp, id + ' weapon hits');
    assert.ok(player.x > game.room.entry.x, id + ' moves');
    game.step(STEP, { aim: enemy, casts: [0, 1] });
    assert.ok(player.slots.slice(0, 2).every(slot => slot.remaining > 0), id + ' casts both abilities');
    game.step(STEP, { dash: true, x: 1 });
    assert.ok(player.dash && player.invulnerable > 0, id + ' dashes');
  }
});

test('a cleared room enables ability pickup, slots fill or upgrade, and a boss seals the return doorway', () => {
  const game = new Game();
  game.start('priest', 42);
  game.enterRoom('M1');
  const { player } = game;
  for (const enemy of game.room.enemies) game.damage(player, enemy, 10000, 'PURE');
  game.step(STEP);
  assert.equal(game.room.cleared, true);
  const firstDrop = game.drops.find(drop => drop.kind === 'ability');
  assert.ok(firstDrop);
  player.x = firstDrop.x;
  player.y = firstDrop.y;
  game.step(STEP);
  assert.equal(game.mode, 'loot');
  const existing = player.slots.findIndex(slot => slot?.id === firstDrop.id);
  assert.equal(game.resolveDrop(existing >= 0 ? existing : 2), true);

  game.drops.push({ kind: 'ability', id: player.slots[0].id, x: player.x, y: player.y });
  game.step(STEP);
  assert.equal(game.mode, 'loot');
  assert.equal(game.resolveDrop(3), false);
  assert.equal(game.resolveDrop(0), true);
  assert.ok(player.slots[0].level >= 2);

  game.enterRoom('M9');
  assert.equal(game.room.boss, true);
  Object.assign(player, doorway(game.room.screen, 'west', player.radius));
  game.step(STEP, { x: -1 });
  assert.equal(game.room.screen.id, 'M9');
  for (const enemy of game.room.enemies) game.damage(player, enemy, 10000, 'PURE');
  game.step(STEP, { x: -1 });
  assert.equal(game.room.screen.id, 'M8');
  game.damage(null, player, 10000, 'PURE');
  assert.equal(game.mode, 'dead');
  game.start('rogue', 42);
  assert.equal(game.mode, 'playing');
  assert.equal(game.room.screen.id, 'T3');
  assert.equal(game.kills, 0);
});
