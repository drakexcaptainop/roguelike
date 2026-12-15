import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/engine/game.js';
import * as workshop from '../src/dev/workshop.js';
import { devCatalog, Sandbox } from '../src/dev/sandbox.js';

const make = () => new Sandbox({ catalog: devCatalog(workshop) });
const run = (game, seconds, input) => { for (let i = 0; i < seconds / STEP; i++) game.step(STEP, input); };
const attack = game => {
  const target = game.room.enemies[0] ?? { x: 500, y: 270 };
  return { aim: target, attack: true, x: 0, y: 0 };
};

test('every enemy and boss can be spawned and fought', () => {
  const game = make();
  game.start('rogue');
  game.options.god = true;
  for (const definition of [...game.catalog.enemies.list, ...game.catalog.bosses.list]) {
    game.clear();
    assert.equal(game.spawn(definition.id).length, 1, definition.id);
    run(game, 6);
    assert.equal(game.mode, 'playing', definition.id);
  }
});

test('every class, weapon, infusion and ability works against a dummy', () => {
  const game = make();
  for (const hero of game.catalog.classes.list) {
    game.start(hero.id);
    assert.equal(game.player.definition.id, hero.id);
  }
  for (const weapon of game.catalog.weapons.list) {
    for (const infusion of game.catalog.infusions.list) {
      game.clear();
      game.equipWeapon(weapon.id);
      game.equipInfusion(infusion.id);
      game.spawn('dummy-plain', { at: { x: game.player.x + 60, y: game.player.y } });
      // Charged weapons fire on release.
      run(game, 1, attack(game));
      run(game, .5, { aim: game.room.enemies[0], attack: false });
      assert.ok(game.meter.total > 0, weapon.id + ' with ' + infusion.id);
    }
  }
  for (const ability of game.catalog.abilities.list) {
    game.clear();
    game.spawn('dummy-plain', { at: { x: game.player.x + 70, y: game.player.y } });
    game.setSlot(0, ability.id, 3);
    game.cast(0, game.room.enemies[0]);
    run(game, 1);
    assert.equal(game.mode, 'playing', ability.id);
  }
});

test('falling restores health and the same fight can be repeated', () => {
  const game = make();
  game.start('priest');
  game.spawn('test-warden');
  game.damage(game.room.enemies[0], game.player, 99999, 'PURE');
  game.time += 2;
  game.damage(game.room.enemies[0], game.player, 99999, 'PURE');
  assert.equal(game.mode, 'playing');
  assert.equal(game.player.hp, game.player.maxHp);
  assert.ok(game.deaths > 0);
  game.replay();
  assert.equal(game.room.enemies[0].definition.id, 'test-warden');
  assert.equal(game.room.boss, true);
});

test('the real game does not see workshop content', async () => {
  const { createCatalog } = await import('../src/engine/catalog.js');
  const catalog = createCatalog();
  assert.equal(catalog.bosses.has('test-warden'), false);
  assert.equal(catalog.weapons.has('test-glaive'), false);
});

test('Frenzy speeds up attacks and then wears off', () => {
  const game = make();
  game.start('rogue');
  const normal = game.attackInterval(game.player);
  game.setSlot(0, 'frenzy', 1);
  game.cast(0);
  assert.ok(Math.abs(game.attackInterval(game.player) - normal / 1.8) < 1e-9);
  run(game, 5.1);
  assert.equal(game.attackInterval(game.player), normal);
});

test('Quasar waits, then hits everything in its path once', () => {
  const game = make();
  game.start('warlock');
  const { x, y } = game.player;
  game.spawn('dummy-plain', { at: { x: x + 200, y } });
  game.spawn('dummy-plain', { at: { x: x + 500, y: y + 60 } });
  game.spawn('dummy-plain', { at: { x: x + 300, y: y + 200 } });
  game.player.aim = 0;
  game.setSlot(0, 'quasar', 1);
  game.cast(0);
  run(game, 1.1, { x: 1, y: 0 });
  assert.equal(game.meter.hits, 0);
  assert.equal(game.player.x, x);
  run(game, .6);
  assert.equal(game.meter.hits, 2);
  const [near, far, aside] = game.room.enemies;
  assert.ok(near.hp < near.maxHp && far.hp < far.maxHp);
  assert.equal(aside.hp, aside.maxHp);
});
