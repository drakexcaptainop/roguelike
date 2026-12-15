import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { registry } from '../src/engine/registry.js';
import { abilities } from '../src/heroes/abilities.js';
import { classes } from '../src/heroes/classes.js';
import { statuses } from '../src/heroes/statuses.js';
import { droppableAbilities } from '../src/heroes/droppable/index.js';
import { biomes } from '../src/world/biomes.js';

const dummy = { id: 'dummy', behavior: 'idle', hp: 1000, speed: 0, radius: 12, weight: 1, loot: 'test-loot', encounterScaled: true };
const catalog = {
  classes: registry('class', classes),
  abilities: registry('ability', abilities),
  statuses: registry('status', statuses),
  enemies: registry('enemy', [dummy]),
  bosses: registry('boss', []),
  behaviors: registry('behavior', [{ id: 'idle', update() {} }]),
  biomes: registry('biome', biomes),
  dropTables: registry('loot', [{ id: 'test-loot', chance: 0, rarity: { common: 1 } }])
};

function arena(hero = 'rogue', positions = [[60, 0]]) {
  const game = new Game({ catalog });
  game.start(hero, 12);
  game.room.arrivalUntil = game.time;
  game.room.enemies = [];
  game.room.terrain = [];
  Object.assign(game.player, { x: 300, y: 270 });
  const targets = positions.map(([x, y]) =>
    game.spawnEnemy('dummy', { x: game.player.x + x, y: game.player.y + y, noLoot: true }));
  return { game, player: game.player, targets, target: targets[0] };
}

function advance(game, seconds, input) {
  for (let frame = 0; frame < Math.round(seconds / STEP); frame++) game.step(STEP, input);
}

function equip(game, id, level = 1, index = 2) {
  game.player.slots[index] = { id, level, remaining: 0 };
}

function cast(game, id, aim, level = 1) {
  equip(game, id, level);
  return game.cast(2, aim);
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `Expected ${expected}, got ${actual}`);
}

test('the 40 drop cards and eight starting spells load, and all three ranks cast', () => {
  assert.equal(droppableAbilities.length, 40);
  assert.equal(abilities.length, 48);
  assert.equal(new Set(abilities.map(card => card.id)).size, 48);
  for (const [rarity, count] of Object.entries({ common: 12, rare: 12, epic: 10, legendary: 6 })) {
    assert.equal(droppableAbilities.filter(card => card.rarity === rarity).length, count);
  }
  for (const card of abilities) {
    assert.equal(card.maxLevel, 3, card.id);
    assert.equal(card.stack, 'level', card.id);
    for (const level of [1, 2, 3]) {
      const { game, player, target } = arena('rogue');
      game.applyStatus(target, 'mark', 5, { source: player });
      assert.equal(cast(game, card.id, target, level), true, `${card.id} rank ${level}`);
      advance(game, 3);
      assert.ok(Number.isFinite(target.hp) && Number.isFinite(player.hp), card.id);
    }
  }
});

test('Rogue marks swept enemies and consumes each Mark with the same weapon swing', () => {
  const { game, player, targets } = arena('rogue', [[55, -12], [109, 13]]);
  game.step(STEP, { dash: true, x: 1 });
  advance(game, 0.15);
  for (const target of targets) assert.equal(target.statuses.has('mark'), true);
  game.step(STEP, { attack: true, aim: { x: player.x - 50, y: player.y } });
  for (const target of targets) {
    assert.equal(target.statuses.has('mark'), false);
    near(target.hp, 970);
  }
});

test('Priest heals on the fourth weapon impact and gains Ward at dash arrival', () => {
  const { game, player, target } = arena('priest');
  player.hp -= 20;
  for (let hit = 0; hit < 4; hit++) {
    game.step(STEP, { attack: true, aim: target });
    advance(game, 0.4);
  }
  near(player.hp, 91);
  game.step(STEP, { dash: true, x: -1 });
  assert.equal(player.statuses.has('shield'), false);
  advance(game, 0.2);
  assert.equal(player.statuses.get('shield')?.power, 8);
});

test('Warlock dash inflicts Burn once per enemy and Ash Dividend pays on a burning kill', () => {
  const { game, player, target } = arena('warlock', [[45, 0]]);
  player.hp = 52;
  game.step(STEP, { dash: true, x: -1 });
  assert.equal(target.statuses.get('burn')?.power, 4);
  advance(game, 0.75);
  assert.ok(target.statuses.get('burn')?.remaining < 0.8);
  game.damage(player, target, target.hp, 'PURE');
  near(player.hp, 56);
});

test('Druid lands a damaging dash Slow and gains Heartwood Ward from its follow-up swing', () => {
  const { game, player, target } = arena('druid', [[165, 0]]);
  game.step(STEP, { dash: true, x: 1 });
  advance(game, 0.2);
  near(target.hp, 988);
  assert.equal(target.statuses.has('slow'), true);
  game.step(STEP, { attack: true, aim: target });
  assert.equal(player.statuses.get('shield')?.power, 6);
});

test('Burn ticks four times, Blood Pact sees actual HP loss, and pure damage preserves Ward', () => {
  const { game, player, target } = arena('warlock');
  player.hp = 25;
  assert.equal(game.cast(1, target), true);
  assert.equal(game.cast(0, target), true);
  advance(game, 2);
  near(target.hp, 951);
  near(player.hp, 42.64);
  target.hp = 2;
  game.applyStatus(target, 'burn', 2, { source: player, power: 6 });
  game.applyStatus(player, 'shield', 4, { power: 25 });
  near(game.damage(target, player, 12, 'PURE'), 12);
  assert.equal(player.statuses.get('shield')?.power, 25);
  advance(game, 0.5);
  near(player.hp, 42.64 - 12 + 2 * 0.36 + 4 + 10);
});

test('Bleed retains different tick schedules and Wax Orchard cashes out every live stack', () => {
  const { game, player, target } = arena();
  game.applyStatus(target, 'bleed', 3, { source: player, power: 6 });
  advance(game, 0.25);
  game.applyStatus(target, 'bleed', 3, { source: player, power: 4 });
  advance(game, 0.25);
  game.applyStatus(target, 'bleed', 3, { source: player, power: 2 });
  advance(game, 0.5);
  near(target.hp, 990);
  advance(game, 0.25);
  near(target.hp, 988);
  assert.equal(cast(game, 'wax-orchard', target), true);
  near(target.hp, 936);
  assert.equal(target.statuses.has('bleed'), false);
  advance(game, 3);
  near(target.hp, 936);
});

test('the fourth Bleed replaces the oldest, and independent stacks tick on their expiry', () => {
  const { game, player, target } = arena();
  for (const power of [100, 2, 3, 4]) {
    game.applyStatus(target, 'bleed', 0.75, { source: player, power });
  }
  advance(game, 0.75);
  near(target.hp, 991);
  assert.equal(target.statuses.has('bleed'), false);
});

test('Thorn Circuit reacts to three absorbed impacts, including fully absorbed hits', () => {
  const { game, player, target } = arena('druid');
  cast(game, 'thorn-circuit', target);
  game.applyStatus(player, 'shield', 3, { power: 30 });
  for (let hit = 0; hit < 4; hit++) {
    assert.equal(game.damage(target, player, 5, 'MAGICAL'), 0);
  }
  near(target.hp, 955);
  assert.equal(target.statuses.get('bleed')?.stacks.length, 3);
});

test('Hourglass Graft ignores failed casts and discounts the next completed different cast', () => {
  const { game, player, target } = arena();
  cast(game, 'hourglass-graft', target);
  equip(game, 'moth-parliament', 1, 3);
  assert.equal(game.cast(3, target), false);
  assert.equal(player.slots[3].remaining, 0);
  assert.equal(game.cast(0, target), true);
  near(player.slots[0].remaining, 3.4 * 0.7);
  assert.equal(game.cast(1, target), true);
  near(player.slots[1].remaining, 5.8);
});

test('Shelter Kiln counts Ward on the detonation timestamp and does not spend it', () => {
  const { game, player, target } = arena();
  cast(game, 'shelter-kiln', target);
  let capacityAtBurst;
  game.on('damage', ({ source }) => {
    if (source === player) capacityAtBurst = player.statuses.get('shield')?.power;
  });
  advance(game, 2.5);
  near(target.hp, 966);
  assert.equal(capacityAtBurst, 20);
});

test('Debt Orchard rejects unaffordable casts and credits the stronger lingering Burn', () => {
  const { game, player, target } = arena('priest', [[80, 0], [130, 0]]);
  player.hp = 12.5;
  assert.equal(cast(game, 'debt-orchard', target), false);
  near(player.hp, 12.5);
  player.hp = 70;
  target.hp = 40;
  assert.equal(cast(game, 'debt-orchard', target), true);
  near(player.hp, 58);
  game.applyStatus(target, 'burn', 3, { source: player, power: 5 });
  advance(game, 0.5);
  near(target.hp, 0);
  near(player.hp, 64);
});

test('a Dash armed before Afterlight expires still detonates after expiry', () => {
  const { game, player, target } = arena('priest', [[166, 0]]);
  cast(game, 'afterlight-engine', target);
  advance(game, 5.9);
  game.step(STEP, { dash: true, x: 1 });
  advance(game, 0.21);
  near(player.x, 400);
  near(target.hp, 968);
  assert.equal(target.statuses.get('burn')?.power, 5);
});

test('Sunder and Dull can push protection below zero, and Haste combines with Slow', () => {
  const { game, player, target } = arena();
  game.applyStatus(target, 'sunder', 4, { source: player, power: 25 });
  game.applyStatus(target, 'dull', 4, { source: player, power: 25 });
  near(game.damage(player, target, 10, 'PHYSICAL'), 12);
  near(game.damage(player, target, 10, 'MAGICAL'), 12);
  near(game.damage(player, target, 10, 'PURE'), 10);
  game.applyStatus(player, 'haste', 2, { power: 0.25 });
  game.applyStatus(player, 'slow', 2);
  const start = player.x;
  game.step(STEP, { x: 1 });
  near(player.x - start, player.speed * STEP * 1.25 * 0.53);
  game.applyStatus(player, 'root', 1);
  const rootedAt = player.x;
  game.step(STEP, { x: 1, dash: true });
  near(player.x, rootedAt);
  assert.equal(game.cast(0, target), true);
  game.applyStatus(player, 'silence', 1);
  assert.equal(game.cast(1, target), false);
  game.step(STEP, { aim: target, attack: true });
  assert.equal(player.attackTimer, 0.28);
  game.applyStatus(player, 'stun', 1);
  player.attackTimer = 0;
  game.step(STEP, { aim: target, attack: true });
  assert.equal(player.attackTimer, 0);
});

test('Brass Meter spends one charge on the nearest qualifying hit per swing', () => {
  const { game, targets: [far, nearTarget] } = arena('rogue', [[75, 0], [40, 0]]);
  cast(game, 'brass-meter', nearTarget);
  for (let swing = 0; swing < 3; swing++) {
    game.step(STEP, { attack: true, aim: nearTarget });
    advance(game, 0.3);
  }
  near(far.hp, 937);
  near(nearTarget.hp, 915);
});

test('Moth Parliament chooses by cursor distance and overlapping splashes hit a neighbor once', () => {
  const { game, player, targets: [first, second, third, fourth, neighbor] } = arena('priest',
    [[160, 0], [165, 15], [175, -15], [260, 0], [180, 0]]);
  for (const target of [first, second, third, fourth]) game.applyStatus(target, 'mark', 5, { source: player });
  assert.equal(cast(game, 'moth-parliament', first), true);
  for (const target of [first, second, third]) {
    near(target.hp, 961);
    assert.equal(target.statuses.has('mark'), false);
  }
  near(fourth.hp, 1000);
  assert.equal(fourth.statuses.has('mark'), true);
  near(neighbor.hp, 989);
});

test('delayed impacts keep their cast position and expire when leaving the room', () => {
  const { game, player, target } = arena('priest', [[150, 0]]);
  player.aim = 0;
  assert.equal(cast(game, 'thresh-line', target), true);
  advance(game, 0.39);
  near(target.hp, 1000);
  player.y += 120;
  advance(game, 0.01);
  near(target.hp, 945);
  assert.equal(target.statuses.get('sunder')?.power, 20);
  assert.equal(cast(game, 'hollow-noon', target), true);
  game.enterRoom();
  advance(game, 0.9);
  near(target.hp, 945);
});
