import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { decodeJourney, journeySlot, SAVE_KEY } from '../src/engine/journey-save.js';
import { distance } from '../src/engine/math.js';
import { movementPath } from '../src/encounters/navigation.js';
import { assignSpawns } from '../src/world/layouts.js';
import { DIRECTION, OPPOSITE, WORLD, doorway, exitAvailable, screenEncounter } from '../src/world/world.js';

function begin(world) {
  const game = new Game({ world });
  game.start('rogue', 513);
  return game;
}

function clear(game) {
  for (const enemy of [...game.room.enemies]) game.damage(game.player, enemy, enemy.maxHp * 10, 'PURE');
  game.step(STEP);
}

function stepOff(game, dir) {
  Object.assign(game.player, doorway(game.room.screen, dir, game.player.radius));
  const [x, y] = DIRECTION[dir];
  game.step(STEP, { x, y });
}

function draft(game) {
  return game.room.enemies.map(enemy => [enemy.definition.id, enemy.x, enemy.y, enemy.hp]);
}

test('reciprocal exits match the graph and Root Leap is needed only for optional routes', () => {
  function reachable(gates, movements) {
    const found = new Set(), queue = ['T3'];
    while (queue.length) {
      const id = queue.shift();
      if (found.has(id)) continue;
      found.add(id);
      const node = WORLD[id];
      for (const [dir, exit] of Object.entries(node.exits)) {
        if (exit.closed && !WORLD[exit.to]) continue;
        const other = WORLD[exit.to];
        assert.equal(other.exits[OPPOSITE[dir]].to, id);
        const [dx, dy] = DIRECTION[dir];
        assert.deepEqual([other.x, other.y], [node.x + dx, node.y + dy]);
        if (dx === 0 && dy === 0) assert.notEqual(other.layer, node.layer);
        if (exitAvailable(WORLD, node, dir, gates, movements)) queue.push(other.id);
      }
    }
    return found;
  }
  const mandatory = reachable(new Set(), new Set());
  assert.equal(mandatory.size, 63);
  assert.ok(mandatory.has('M9') && mandatory.has('R7'));
  assert.ok(!mandatory.has('W10') && !mandatory.has('L10') && !mandatory.has('D6'));
  assert.equal(reachable(new Set(), new Set(['root-leap'])).size, 65);
  const unlocked = reachable(new Set(['bus-graveyard', 'old-lift', 'return-chute']),
    new Set(['root-leap', 'tide-dive', 'blink', 'grapple']));
  assert.deepEqual([...unlocked].sort(), Object.keys(WORLD).sort());
  assert.equal(unlocked.size, 69);
  assert.equal(WORLD.M3.exits.north.lock, 'bar');
  assert.equal(WORLD.M10.secret.lock, 'gap');
  assert.equal(WORLD.M6.exits.north.to, 'W1');
  assert.equal(WORLD.M7.exits.south.to, 'L1');
  assert.equal(WORLD.W9.exits.east.to, 'G1');
});

test('doorways, spawns, levers and landmarks are on connected ground in every layout', () => {
  const game = begin();
  const pools = {
    'marmalade-meadows': ['gumroot', 'rust-tinker', 'bramble-stalker'],
    whisperwood: ['bramble-stalker', 'shellback', 'bog-witch', 'candle-acolyte'],
    rootways: ['gumroot', 'marsh-diver', 'bramble-stalker', 'bog-witch', 'rust-tinker'],
    'drowned-lagoon': ['marsh-diver', 'gumroot', 'bog-witch', 'rust-tinker', 'tide-mourner'],
    'sunken-archive': ['rust-tinker', 'candle-acolyte', 'bog-witch', 'page-moth', 'binder'],
    gallowmere: ['grave-hound', 'lantern-duelist', 'candle-acolyte', 'bog-witch', 'weeper', 'hearse-bearer'],
    'bone-cellars': ['grave-hound', 'binder', 'candle-acolyte', 'ash-crawler', 'kiln-thrall']
  };
  assert.equal(new Set(Object.values(WORLD).map(node => node.layout.id)).size, 69);
  let elites = 0;
  for (const node of Object.values(WORLD)) {
    game.enterRoom(node.id);
    // A doorway behind a lock is joined to the lock's inner bank; the outer bank joins the room.
    const pockets = [];
    for (const { lock, banks: [outer, inner] } of node.locks ?? []) {
      const locked = Object.entries(node.exits).find(([, exit]) => exit.lock === lock);
      pockets.push(outer);
      for (const point of locked ? [doorway(node, locked[0], 18), doorway(node, locked[0], 55)] :
        node.caches.filter(cache => Math.hypot(cache.x - inner.x, cache.y - inner.y) < 50)) {
        const from = { ...inner, radius: 18 };
        assert.ok(game.isWalkable(point, 12) && (game.clipToObstacles(from, point, 12, true) === point ||
          movementPath(game, from, point)), node.id + ' pocket ' + JSON.stringify(point));
      }
    }
    const doorPoints = Object.entries(node.exits).filter(([, exit]) => !['tide-dive', 'blink', 'grapple'].includes(exit.lock))
      .flatMap(([dir, exit]) => exit.leapPoint ? [exit.leapPoint] :
      [doorway(node, dir, 18), doorway(node, dir, 55), exit.lever]);
    const treasure = node.secret ? node.secret.banks[0] : node.treasure;
    for (const point of [game.room.entry, ...doorPoints, node.waycairn, treasure, ...pockets].filter(Boolean)) {
      const from = { ...game.room.entry, radius: 18 };
      assert.ok(game.isWalkable(point, from.radius), node.id + ' ' + JSON.stringify(point));
      assert.ok(game.clipToObstacles(from, point, from.radius, true) === point ||
        movementPath(game, from, point), node.id + ' disconnected point ' + JSON.stringify(point));
    }
    for (const cycle of [0, 1, 2, 3, 4, 5]) {
      const definitions = screenEncounter(node, 513, cycle, game.catalog);
      assert.deepEqual(definitions, screenEncounter(node, 513, cycle, game.catalog));
      assert.ok(assignSpawns(node.layout, definitions).every((point, index) =>
        point && game.isWalkable(point, definitions[index].radius)), node.id + ' spawn');
      if (!['combat', 'ambush'].includes(node.type)) continue;
      assert.ok(definitions.every(enemy => pools[node.region].includes(enemy.id)), node.id);
      const count = definitions.filter(enemy => enemy.affixes?.length).length;
      assert.ok(count <= (node.danger >= 2 ? 1 : 0));
      elites += count;
      const ambush = node.type === 'ambush' ? 1 : 0;
      assert.ok(definitions.length >= node.danger + ambush && definitions.length <= node.danger + ambush + 1, node.id);
      if (node.id === 'M1') assert.equal(definitions.length, 1);
    }
  }
  assert.ok(elites > 0);
});

test('fleeing resets an encounter while cleared rooms stay empty until a new cycle', () => {
  const game = begin();
  game.enterRoom('M2', 'west');
  const opening = draft(game);
  game.room.enemies[0].hp -= 1;
  game.fire(game.player, 0, { speed: 100, range: 100, damage: 1, type: 'PURE' });
  stepOff(game, 'west');
  assert.equal(game.room.screen.id, 'M1');
  assert.equal(game.projectiles.length, 0);
  stepOff(game, 'east');
  assert.equal(game.room.screen.id, 'M2');
  assert.deepEqual(draft(game), opening);
  clear(game);
  game.enterRoom('M1');
  game.enterRoom('M2');
  assert.equal(game.room.enemies.length, 0);
  game.enterRoom('M4', 'west');
  stepOff(game, 'east');
  assert.equal(game.room.screen.id, 'M4');
  clear(game);
  stepOff(game, 'east');
  assert.equal(game.room.screen.id, 'M6');
  stepOff(game, 'north');
  assert.equal(game.room.screen.id, 'W1');
  stepOff(game, 'south');
  assert.equal(game.room.screen.id, 'M6');
});

test('vertical exits use C and a one-sided lever opens a persistent shortcut', () => {
  const top = { ...WORLD.T3, exits: { down: { to: 'H1', gate: 'lift', lock: 'lift', opensHere: true } } };
  const bottom = { ...WORLD.T3, id: 'H1', name: 'Fixture below', layer: 'under', waycairn: undefined,
    exits: { up: { to: 'T3', gate: 'lift', lock: 'lift' }, east: { to: 'H2', oneWay: true } } };
  const end = { ...bottom, id: 'H2', exits: {} };
  const game = begin({ T3: top, H1: bottom, H2: end });
  Object.assign(game.player, doorway(top, 'down'));
  assert.equal(game.exitStatus('down'), 'Lift locked');
  assert.equal(game.interact(), true);
  assert.equal(game.room.screen.id, 'T3');
  assert.equal(game.interact(), true);
  assert.equal(game.room.screen.id, 'H1');
  assert.ok(distance(game.player, doorway(bottom, 'up')) < 1);
  game.interact();
  assert.equal(game.room.screen.id, 'T3');
  game.interact();
  stepOff(game, 'east');
  assert.equal(game.room.screen.id, 'H2');
  assert.equal(game.crossExit('west'), false);
  assert.ok(game.snapshot().openedGates.includes('lift'));
});

test('rest reshuffles groups and drops deterministically, refills the flask and unlocks travel', () => {
  const results = [];
  for (let replay = 0; replay < 2; replay++) {
    const game = begin();
    stepOff(game, 'east');
    Object.assign(game.player, WORLD.T1.waycairn);
    assert.equal(game.travel('T3'), false);
    assert.equal(game.rest(), true);
    assert.equal(game.mode, 'rest');
    assert.equal(game.checkpoint, 'T1');
    assert.equal(game.equipAbility(2, game.player.slots[0].id), true);
    assert.equal(game.player.slots[0], null);
    assert.equal(game.openMap(), true);
    assert.equal(game.canTravel(), true);
    assert.equal(game.travel('T3'), true);
    assert.equal(game.mode, 'playing');
    assert.equal(game.room.screen.id, 'T3');
    assert.equal(game.checkpoint, 'T3');
    assert.equal(game.cycle, 1);
    game.enterRoom('M1');
    const before = draft(game);
    clear(game);
    const drops = game.drops.map(({ kind, id }) => [kind, id]);
    game.player.hp = 30;
    assert.equal(game.drink(), true);
    const x = game.player.x;
    game.step(STEP, { x: 1 });
    assert.equal(game.player.x, x);
    assert.equal(game.player.hp, 30);
    for (let n = 0; n < 70; n++) game.step(STEP);
    assert.equal(game.flask.charges, 2);
    assert.equal(game.player.hp, 30 + .35 * game.player.maxHp);
    assert.equal(game.rest(), true);
    assert.equal(game.player.hp, game.player.maxHp);
    assert.equal(game.flask.charges, 3);
    assert.notDeepEqual(draft(game), before);
    clear(game);
    assert.notDeepEqual(game.drops.map(({ kind, id }) => [kind, id]), drops);
    results.push([before, drops, game.snapshot()]);
  }
  assert.deepEqual(...results);
});

test('death records recoverable echoes near the fall and replaces the old marker on another death', () => {
  const game = begin();
  game.enterRoom('M2');
  game.echoes = 36;
  const fall = { x: game.player.x, y: game.player.y };
  game.damage(null, game.player, 9999, 'PURE');
  assert.equal(game.mode, 'dead');
  assert.deepEqual(game.echoMarker, { screen: 'M2', ...fall, amount: 36 });
  assert.equal(game.cycle, 1);
  assert.equal(game.respawn(), true);
  assert.equal(game.room.screen.id, 'T3');
  assert.equal(game.player.hp, game.player.maxHp);
  game.enterRoom('M2');
  Object.assign(game.player, fall);
  game.step(STEP);
  assert.equal(game.echoes, 36);
  assert.equal(game.echoMarker, null);
  game.damage(null, game.player, 9999, 'PURE');
  game.respawn();
  game.echoes = 12;
  game.damage(null, game.player, 9999, 'PURE');
  assert.equal(game.echoMarker.amount, 12);
  assert.equal(game.echoMarker.screen, 'T3');
  game.respawn();
  game.damage(null, game.player, 9999, 'PURE');
  assert.equal(game.echoMarker, null);
});

test('satchel retains unequipped finds, levels duplicates and converts capped sigils to echoes', () => {
  const game = begin();
  const id = 'suture-shot';
  for (let pick = 0; pick < 4; pick++) {
    game.addDrop({ id, kind: 'ability' }, game.player);
    game.step(STEP);
    assert.equal(game.mode, 'loot');
    assert.equal(game.resolveDrop(), true);
  }
  assert.equal(game.player.learned.get(id), 3);
  assert.equal(game.echoes, 20);
  assert.ok(game.player.slots.every(slot => slot?.id !== id));
  assert.equal(game.equipAbility(2, id), false);
  assert.equal(game.rest(), true);
  assert.equal(game.equipAbility(2, id), true);
  assert.equal(game.player.slots[2].level, 3);
});

test('Mother Gumroot cannot attack immediately on arrival, resets on death and stays dead after victory', () => {
  const game = begin();
  game.enterRoom('M9', 'west');
  const boss = game.room.enemies[0];
  assert.equal(game.damage(boss, game.player, 20, 'PURE'), 0);
  game.damage(game.player, boss, 40, 'PURE');
  game.damage(null, game.player, 9999, 'PURE');
  game.respawn();
  game.enterRoom('M9', 'west');
  assert.equal(game.room.enemies[0].hp, boss.maxHp);
  clear(game);
  assert.equal(game.echoes, 250);
  assert.ok(game.player.relics.has('jam-heart'));
  stepOff(game, 'west');
  Object.assign(game.player, WORLD.M8.waycairn);
  game.rest();
  stepOff(game, 'east');
  game.togglePause();
  stepOff(game, 'east');
  assert.equal(game.room.screen.id, 'M9');
  assert.equal(game.room.enemies.length, 0);
  assert.equal(game.room.sealed, false);
  assert.equal(game.echoes, 250);
});

test('save round trip reconstructs durable progress at a lit Waycairn and rejects damaged saves', () => {
  const game = begin();
  game.enterRoom('M8');
  game.rest();
  game.togglePause();
  game.enterRoom('M9');
  clear(game);
  game.flask.charges = 1;
  game.echoMarker = { screen: 'M1', x: 201, y: 142, amount: 45 };
  game.dialogueFlags.future = true;
  game.enterRoom('M7');
  Object.assign(game.player, WORLD.M7.treasure);
  game.interact();
  const before = game.snapshot();
  const storage = new Map([[SAVE_KEY, 'old data']]);
  const slot = journeySlot({ getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) });
  const restored = new Game();
  assert.equal(restored.load(slot.raw), false);
  assert.equal(storage.get(SAVE_KEY), 'old data');
  slot.write(before);
  assert.equal(restored.load(slot.raw), true);
  assert.equal(restored.room.screen.id, 'M8');
  assert.equal(restored.stat(restored.player, 'maxHp'), game.stat(game.player, 'maxHp'));
  assert.deepEqual(restored.snapshot(), before);
  assert.equal(decodeJourney({ ...before, version: 0 }, WORLD, game.catalog), null);
  assert.equal(decodeJourney({ ...before, checkpoint: 'M2' }, WORLD, game.catalog), null);
  assert.equal(decodeJourney({ ...before, slots: [null, null, null, { id: 'missing', level: 1 }] }, WORLD, game.catalog), null);
});


test('the Surveyor grants one shard and Root Leap, with persisted shortcuts and movement loadout', () => {
  const game = begin();
  game.enterRoom('R7', 'north');
  clear(game);
  assert.ok(game.deadBosses.has('root-surveyor'));
  assert.ok(game.movementAbilities.has('root-leap'));
  assert.deepEqual([...game.moonShards], ['root-surveyor']);
  assert.equal(game.movementSkill, 'class-dash');
  assert.equal(game.equipMovement('root-leap'), false);

  game.enterRoom('W3');
  clear(game);
  Object.assign(game.player, WORLD.W3.exits.west.leapPoint);
  assert.ok(game.interact());
  for (let frame = 0; frame < 110; frame++) game.step(STEP);
  assert.equal(game.room.screen.id, 'W10');
  assert.equal(game.player.x, WORLD.W10.exits.east.arrivalPoint.x);
  assert.equal(game.exitStatus('south'), 'Barred gate');
  Object.assign(game.player, WORLD.W10.exits.south.lever);
  assert.ok(game.interact());
  stepOff(game, 'south');
  assert.equal(game.room.screen.id, 'M3');
  assert.equal(game.exitStatus('north'), '');

  game.enterRoom('R8');
  assert.equal(game.exitStatus('up'), 'Lift locked');
  Object.assign(game.player, WORLD.R8.exits.up.lever);
  assert.ok(game.interact());
  Object.assign(game.player, doorway(WORLD.R8, 'up'));
  assert.ok(game.interact());
  assert.equal(game.room.screen.id, 'W4');
  assert.equal(game.exitStatus('down'), '');

  game.enterRoom('R1');
  assert.ok(game.rest());
  assert.ok(game.equipMovement('root-leap'));
  assert.equal(game.movementDash.name, 'Root Leap');
  const saved = game.snapshot();
  const resumed = begin();
  assert.ok(resumed.load(saved));
  assert.equal(resumed.room.screen.id, 'R1');
  assert.equal(resumed.movementSkill, 'root-leap');
  assert.deepEqual([...resumed.moonShards], ['root-surveyor']);
  assert.deepEqual([...resumed.openedGates], ['bus-graveyard', 'old-lift']);
  resumed.enterRoom('R7');
  assert.equal(resumed.room.enemies.length, 0);
});

test('the M10 cache is physically unreachable until the leap, even when the class dash is equipped', () => {
  const game = begin();
  game.enterRoom('M10', 'north');
  clear(game);
  const { treasure, secret: { banks } } = WORLD.M10;
  Object.assign(game.player, banks[0]);
  assert.equal(game.interact(), false);
  assert.equal(movementPath(game, game.player, treasure), null);
  game.step(STEP, { dash: true, x: 0, y: 1 });
  for (let frame = 0; frame < 40; frame++) game.step(STEP);
  assert.ok(game.player.y < 385);
  game.movementAbilities.add('root-leap');
  assert.ok(game.interact());
  for (let frame = 0; frame < 50; frame++) game.step(STEP);
  assert.deepEqual({ x: game.player.x, y: game.player.y }, banks[1]);
  assert.ok(game.isWalkable(game.player, game.player.radius));
  assert.ok(game.interact());
  assert.ok(game.claimedTreasure.has('M10'));
  assert.ok(game.drops.some(drop => drop.id === treasure.ability && distance(drop, treasure) < 1));
  game.step(STEP);
  assert.equal(game.mode, 'loot');
  game.resolveDrop();
  assert.ok(game.interact());
  for (let frame = 0; frame < 45; frame++) game.step(STEP);
  assert.ok(game.player.y < 385);
});

test('equipped Root Leap travels farther and rejects a landing in the gap', () => {
  const game = begin();
  game.movementAbilities.add('root-leap');
  game.rest();
  game.equipMovement('root-leap');
  game.togglePause();
  game.enterRoom('M10');
  clear(game);
  Object.assign(game.player, { x: 530, y: 310 });
  game.step(STEP, { dash: true, x: 0, y: 1 });
  for (let frame = 0; frame < 40; frame++) game.step(STEP);
  assert.ok(game.player.y >= 425 + game.player.radius);
  assert.ok(game.isWalkable(game.player, game.player.radius));
  Object.assign(game.player, { x: 530, y: 205, dashTimer: 0 });
  game.step(STEP, { dash: true, x: 0, y: 1 });
  for (let frame = 0; frame < 40; frame++) game.step(STEP);
  assert.ok(game.player.y < 385);
  assert.ok(game.isWalkable(game.player, game.player.radius));
});

test('a part 1 version-one save without movement and shard fields still loads', () => {
  const game = begin();
  game.enterRoom('M8');
  assert.ok(game.rest());
  game.echoes = 72;
  const legacy = JSON.parse(JSON.stringify(game.snapshot()));
  delete legacy.movementSkill;
  delete legacy.moonShards;
  const resumed = begin();
  assert.ok(resumed.load(legacy));
  assert.equal(resumed.room.screen.id, 'M8');
  assert.equal(resumed.echoes, 72);
  assert.equal(resumed.movementSkill, 'class-dash');
  assert.equal(resumed.moonShards.size, 0);
});
