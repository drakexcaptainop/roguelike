import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { createCatalog } from '../src/engine/catalog.js';
import { distance } from '../src/engine/math.js';
import { WORLD, exitAvailable } from '../src/world/world.js';
import * as workshop from '../src/dev/workshop.js';
import { devCatalog, Sandbox } from '../src/dev/sandbox.js';

const LEARNABLE = ['root-leap', 'blink', 'grapple', 'shadow-swap', 'gale-glide', 'tide-dive'];
const ALL = ['class-dash', ...LEARNABLE];

function course(movement = 'class-dash', classId = 'rogue') {
  const game = new Sandbox({ catalog: devCatalog(workshop) });
  game.start(classId);
  game.setArena('movement-course');
  game.setMovement(movement);
  return game;
}

const run = (game, seconds, input) => { for (let i = 0; i < seconds / STEP; i++) game.step(STEP, input); };
const at = ({ x, y }) => ({ x, y });

// Press Space once from `from` toward (x, y), holding the direction while it lasts.
function move(game, from, [x, y]) {
  Object.assign(game.player, from, { dashTimer: 0, attackTimer: 0 });
  const aim = { x: from.x + x * 300, y: from.y + y * 300 };
  game.step(STEP, { x, y, aim, dash: true });
  while (game.player.dash) game.step(STEP, { x, y });
}

const STATIONS = {
  'broken ground': { from: { x: 212, y: 270 }, dir: [-1, 0], crossed: p => p.x < 150,
    back: { x: 133, y: 270 }, returned: p => p.x > 195, with: ['root-leap', 'grapple', 'gale-glide'] },
  'long gap': { from: { x: 562, y: 270 }, dir: [1, 0], crossed: p => p.x > 800,
    back: { x: 818, y: 270 }, returned: p => p.x < 580, with: ['grapple', 'gale-glide'] },
  'deep water': { from: { x: 390, y: 218 }, dir: [0, -1], crossed: p => p.y < 130,
    back: { x: 390, y: 112 }, returned: p => p.y > 200, with: ['tide-dive'] },
  'iron grate': { from: { x: 390, y: 382 }, dir: [0, 1], crossed: p => p.y > 412,
    back: { x: 390, y: 430 }, returned: p => p.y < 400, with: ['blink'] }
};

test('the movement abilities are data, listed in order and extendable', () => {
  const catalog = createCatalog();
  assert.deepEqual([...catalog.movement.keys()], LEARNABLE);
  for (const entry of catalog.movement.values()) {
    for (const key of ['id', 'name', 'description', 'color']) assert.equal(typeof entry[key], 'string', entry.id);
    for (const key of ['distance', 'duration', 'cooldown']) assert.ok(entry[key] > 0, entry.id);
  }
  const extra = { id: 'test-hop', name: 'Hop', description: 'Short.', distance: 40, duration: .1, cooldown: 1, color: '#fff' };
  assert.ok(createCatalog({ movement: [extra] }).movement.has('test-hop'));
  assert.throws(() => createCatalog({ movement: [{ ...extra, id: 'class-dash' }] }));

  const game = new Game();
  game.start('priest', 1);
  assert.deepEqual(game.movementOptions().map(option => [option.id, option.learned]),
    ALL.map(id => [id, id === 'class-dash']));
  assert.equal(game.movementDash.name, 'Mercy Step');
  assert.equal(game.startDash('blink', { x: 1, y: 0 }, null, true), false, 'unlearned');
});

for (const [name, station] of Object.entries(STATIONS)) {
  test(name + ': only the right movements cross it, in both directions', () => {
    for (const id of ALL) {
      const game = course(id);
      move(game, station.from, station.dir);
      const expected = station.with.includes(id);
      assert.equal(station.crossed(game.player), expected, id + ' ' + JSON.stringify(at(game.player)));
      assert.ok(game.isWalkable(game.player, game.player.radius), id);
      if (!expected) continue;
      move(game, station.back, station.dir.map(value => -value));
      assert.ok(station.returned(game.player), id + ' back ' + JSON.stringify(at(game.player)));
      assert.ok(game.isWalkable(game.player, game.player.radius), id);
    }
  });
}

test('no movement ever ends inside a gap, water, grate or wall, or leaves the room', () => {
  for (const id of ALL) {
    const game = course(id);
    for (let x = 75; x <= 890; x += 55) {
      for (let y = 80; y <= 460; y += 38) {
        if (!game.isWalkable({ x, y }, game.player.radius)) continue;
        for (let turn = 0; turn < 8; turn++) {
          const angle = turn * Math.PI / 4;
          game.decoy = null;
          move(game, { x, y }, [Math.cos(angle), Math.sin(angle)]);
          assert.ok(game.isWalkable(game.player, game.player.radius),
            id + ' from ' + x + ',' + y + ' turn ' + turn + ' ended at ' + JSON.stringify(at(game.player)));
        }
      }
    }
  }
});

test('invulnerability lasts the movement, root and stun stop all of them, and events fire', () => {
  for (const id of ALL) {
    const game = course(id);
    const seen = [];
    for (const name of ['dash', 'dashStart', 'dashEnd']) game.on(name, () => seen.push(name));
    game.player.definition = { ...game.player.definition, hooks: { onDash: () => seen.push('onDash') } };
    for (const status of ['root', 'stun']) {
      game.player.statuses.clear();
      game.applyStatus(game.player, status, 2);
      assert.equal(game.startDash(id, { x: 1, y: 0 }, null, true), false, id + ' ' + status);
    }
    game.player.statuses.clear();
    game.spawn('dummy-plain', { at: { x: 500, y: 270 } });
    Object.assign(game.player, { x: 300, y: 270, aim: 0 });
    assert.ok(game.startDash(id, { x: 1, y: 0 }, null, true), id);
    assert.equal(game.player.dash.kind, id);
    assert.equal(game.player.invulnerable, game.player.dash.duration, id);
    run(game, .7);
    assert.deepEqual(seen, ['dash', 'dashStart', 'onDash', 'dashEnd'], id);
    assert.equal(game.player.dash, null);
  }
});

test('each movement emits its own effect and spends its own cooldown', () => {
  for (const id of ALL.filter(id => id !== 'shadow-swap')) {
    const game = course(id);
    const effects = [];
    game.on('effect', effect => effects.push(effect));
    move(game, { x: 260, y: 270 }, id === 'grapple' ? [1, 0] : [0, 1]);
    const type = id === 'class-dash' ? 'dash' : id;
    const effect = effects.find(entry => entry.kind === type);
    assert.ok(effect, id);
    for (const key of ['x', 'y', 'toX', 'toY', 'radius']) assert.ok(Number.isFinite(effect[key]), id + ' ' + key);
    assert.equal(typeof effect.color, 'string');
    assert.equal(game.player.dashCooldown, game.movementDash.cooldown, id);
    assert.ok(game.player.dashTimer > 0, id);
    assert.equal(effects.some(entry => entry.kind === 'tide-surface'), id === 'tide-dive');
  }
});

test('Grapple takes the anchor near the aim, else an enemy, else costs nothing', () => {
  const game = course('grapple');
  Object.assign(game.player, { x: 390, y: 270 });
  game.step(STEP, { dash: true, aim: { x: 390, y: 100 } });
  assert.equal(game.player.dash, null);
  assert.equal(game.player.dashTimer, 0);
  assert.equal(game.player.invulnerable, 0);

  // 30 degrees off the post is outside the cone.
  const off = 30 * Math.PI / 180;
  game.step(STEP, { dash: true, aim: { x: 390 + Math.cos(off) * 100, y: 270 + Math.sin(off) * 100 } });
  assert.equal(game.player.dash, null);

  const [enemy] = game.spawn('dummy-plain', { at: { x: 390, y: 280 } });
  Object.assign(enemy, { x: 500, y: 345 });
  game.room.terrain = game.room.terrain.filter(feature => feature.prop !== 'column');
  game.room.anchors = [];
  Object.assign(game.player, { x: 300, y: 345 });
  move(game, at(game.player), [1, 0]);
  assert.ok(Math.abs(game.player.x - (500 - enemy.radius - game.player.radius - 4)) < 1, String(game.player.x));

  // An enemy pull is not a way over a gap.
  Object.assign(enemy, { x: 850, y: 345 });
  move(game, { x: 562, y: 345 }, [1, 0]);
  assert.ok(game.player.x < 580);
});

test('Shadow Swap leaves a decoy, returns to it, and only then starts the cooldown', () => {
  const game = course('shadow-swap');
  const effects = [];
  game.on('effect', effect => effects.push(effect.kind));
  move(game, { x: 250, y: 270 }, [1, 0]);
  assert.deepEqual({ x: game.decoy.x, y: game.decoy.y }, { x: 250, y: 270 });
  assert.ok(Math.abs(game.decoy.expiresAt - game.time - 3 + .16) < .03);
  assert.equal(game.player.dashTimer, 0);
  assert.ok(Math.abs(game.player.x - 400) < 1);

  run(game, 1);
  game.step(STEP, { dash: true, x: 0, y: 1 });
  while (game.player.dash) game.step(STEP);
  assert.equal(game.decoy, null);
  assert.deepEqual(at(game.player), { x: 250, y: 270 });
  assert.ok(effects.includes('shadow-return'));
  assert.ok(game.player.dashTimer > 4.9);
  assert.equal(game.startDash('shadow-swap', { x: 1, y: 0 }, null, true), false);

  run(game, 5.1);
  move(game, { x: 250, y: 270 }, [1, 0]);
  run(game, 2.7);
  assert.ok(game.decoy);
  assert.equal(game.player.dashTimer, 0);
  run(game, .3);
  assert.equal(game.decoy, null);
  assert.ok(game.player.dashTimer > 4.5);
});

test('leaving the room or swapping movement drops the decoy and starts its cooldown', () => {
  const game = course('shadow-swap');
  move(game, { x: 250, y: 270 }, [1, 0]);
  game.enterRoom();
  assert.equal(game.decoy, null);
  assert.equal(game.player.dashTimer, 5);
  move(game, { x: 250, y: 270 }, [1, 0]);
  game.setMovement('blink');
  assert.equal(game.decoy, null);
  assert.equal(game.player.dashTimer, 0);
});

test('enemies and bosses aim at the decoy, which takes no damage for the player', () => {
  for (const id of ['rust-tinker', 'root-surveyor']) {
    const game = course('shadow-swap');
    move(game, { x: 250, y: 270 }, [1, 0]);
    const [enemy] = game.spawn(id, { at: { x: 250, y: 370 } });
    const quarry = game.quarry();
    assert.deepEqual(at(quarry), { x: 250, y: 270 });
    assert.equal(game.closestTarget(enemy).isDecoy, true);
    assert.equal(game.damage(enemy, quarry, 50, 'PURE'), 0);
    for (let i = 0; i < 1.5 / STEP && Math.abs(enemy.aim + Math.PI / 2) > .2; i++) game.step(STEP);
    assert.ok(Math.abs(enemy.aim + Math.PI / 2) < .2, id + ' aimed ' + enemy.aim);
    assert.equal(game.player.hp, game.stat(game.player, 'maxHp'));
  }
});

test('a diver cannot be targeted, can steer, and splashes on surfacing', () => {
  const game = course('tide-dive');
  const [enemy] = game.spawn('dummy-plain', { at: { x: 500, y: 270 } });
  Object.assign(game.player, { x: 420, y: 270 });
  game.step(STEP, { dash: true, x: 1, y: 0 });
  assert.equal(game.player.untargetable, true);
  assert.equal(game.closestTarget(enemy), undefined);
  assert.equal(game.quarry().submerged, true);
  game.player.invulnerable = 0;
  assert.equal(game.damage(enemy, game.player, 30, 'PURE'), 0);
  for (let i = 0; i < 20; i++) game.step(STEP, { x: 0, y: 1 });
  assert.ok(game.player.y > 290, 'steered');
  const hp = enemy.hp;
  while (game.player.dash.remaining > STEP * 1.5) game.step(STEP);
  Object.assign(enemy, { x: game.player.x + 40, y: game.player.y });
  while (game.player.dash) game.step(STEP);
  assert.equal(game.player.untargetable, false);
  assert.equal(hp - enemy.hp, 15);
});

test('a boss waits while the player is under water', () => {
  const game = course('tide-dive');
  const [boss] = game.spawn('root-surveyor', { at: { x: 500, y: 270 } });
  game.options.god = true;
  run(game, 1);
  boss.bossState.action = null;
  boss.bossState.recovery = 0;
  boss.bossState.next = 1;
  game.player.dashTimer = 0;
  assert.ok(game.startDash('tide-dive', { x: -1, y: 0 }, null, true));
  run(game, .5);
  assert.equal(boss.bossState.action, null);
  run(game, .3);
  assert.ok(boss.bossState.action);
});

test('Blink cannot get into the walled cache, and Gale Glide crosses the Rootways locks', () => {
  const game = new Sandbox({ catalog: devCatalog(workshop), arenas: {
    test: { id: 'test', name: 'Cache', region: 'marmalade-meadows', layout: WORLD.M10.layout, x: 0, y: 0, danger: 1,
      type: 'quiet', layer: 'surface', exits: {}, encounter: [] } } });
  game.start('rogue');
  game.setMovement('blink');
  for (const [from, dir] of [[{ x: 375, y: 450 }, [1, 0]], [{ x: 690, y: 450 }, [-1, 0]], [{ x: 531, y: 360 }, [0, 1]]]) {
    move(game, from, dir);
    assert.ok(game.player.x < 404 || game.player.x > 657 || game.player.y < 385, JSON.stringify(at(game.player)));
  }
  game.setMovement('gale-glide');
  move(game, { x: 531, y: 356 }, [0, 1]);
  assert.ok(game.player.y > 425);

  assert.ok(exitAvailable(WORLD, WORLD.W3, 'west', new Set(), new Set(['gale-glide'])));
  assert.equal(exitAvailable(WORLD, WORLD.W3, 'west', new Set(), new Set(['blink'])), false);
});

test('a learned movement is equipped at a Waycairn and survives a save round trip', () => {
  const begin = () => { const game = new Game(); game.start('druid', 4); return game; };
  const game = begin();
  game.enterRoom('M8');
  for (const id of LEARNABLE) game.movementAbilities.add(id);
  assert.equal(game.equipMovement('blink'), false, 'only at rest');
  assert.ok(game.rest());
  assert.equal(game.equipMovement('nothing'), false);
  for (const id of LEARNABLE) {
    assert.ok(game.equipMovement(id), id);
    assert.equal(game.movementDash.id, id);
    const resumed = begin();
    assert.ok(resumed.load(JSON.stringify(game.snapshot())), id);
    assert.equal(resumed.movementSkill, id);
    assert.deepEqual([...resumed.movementAbilities], LEARNABLE);
  }
  assert.ok(game.equipMovement('class-dash'));
  assert.equal(game.movementDash.name, 'Bramble Bound');

  const saved = game.snapshot();
  assert.equal(begin().load({ ...saved, movementSkill: 'nothing' }), false);
  assert.equal(begin().load({ ...saved, movementSkill: 'blink', movementAbilities: [] }), false);
  const legacy = structuredClone(saved);
  delete legacy.movementSkill;
  delete legacy.movementAbilities;
  const resumed = begin();
  assert.ok(resumed.load(legacy));
  assert.equal(resumed.movementSkill, 'class-dash');
  assert.equal(resumed.movementAbilities.size, 0);
});

test('Afterlight Engine ends any movement with its blast', () => {
  for (const id of ['root-leap', 'blink', 'class-dash']) {
    const game = course(id);
    const [enemy] = game.spawn('dummy-plain', { at: { x: 450, y: 270 } });
    game.setSlot(0, 'afterlight-engine', 1);
    game.cast(0, enemy);
    const hp = enemy.hp;
    move(game, { x: 260, y: 270 }, [1, 0]);
    assert.ok(distance(game.player, enemy) < 130, id);
    assert.ok(enemy.hp < hp, id);
  }
});
