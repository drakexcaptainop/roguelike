import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { featureContact, fits } from '../src/engine/geometry.js';
import { direction, distance, randomSource } from '../src/engine/math.js';
import { movementPath } from '../src/encounters/navigation.js';
import { angleBetween, mind, offset } from '../src/encounters/awareness.js';
import { BIOME_IDS } from '../src/world/biomes.js';
import { assignSpawns, BOUNDS, layouts, roomLayout } from '../src/world/layouts.js';
import { floorEncounter, LAND_ENCOUNTERS } from '../src/encounters/waves.js';
import { DIRECTION, doorway } from '../src/world/world.js';

function advance(game, duration, input) {
  for (let elapsed = 0; elapsed < duration - 1e-9; elapsed += STEP) game.step(STEP, input);
}

function trial(...ids) {
  const game = new Game();
  game.start('rogue', 17);
  game.room.arrivalUntil = game.time;
  game.room.terrain = [];
  game.room.enemies = [];
  Object.assign(game.player, { x: 405, y: 270 });
  const enemies = ids.map((id, index) => game.spawnEnemy(id, { x: 510 + index * 95, y: 270, noLoot: true }));
  return { game, player: game.player, enemies };
}

function route(game, from, to) {
  if (!game.isWalkable(to, from.radius, game.canCrossGaps(from))) return null;
  const clear = point => game.clipToObstacles(from, point, from.radius, true, game.canCrossGaps(from)) === point;
  const path = clear(to) ? [to] : movementPath(game, from, to);
  if (path?.length > 1 && distance(from, path[0]) < 4 && clear(path[1])) path.shift();
  return path;
}

test('every authored layout connects entry, exit and ground spawns with walking clearance', () => {
  const game = new Game();
  game.start('druid', 19);
  for (const [land, rooms] of Object.entries(layouts)) {
    const floor = BIOME_IDS.indexOf(land) + 1;
    assert.equal(rooms.length, 5);
    for (const [index, room] of rooms.entries()) {
      const terrain = room.terrain.map(feature => ({ ...feature, hp: 44 }));
      game.room = { ...room, terrain, bounds: BOUNDS };
      const walker = { ...room.entry, radius: 24 };
      const radius = index < 4 ? 24 : 35;
      assert.ok(fits(game.room, walker, walker.radius), room.id + ' entry');
      for (const point of [room.exit, ...room.spawns]) {
        assert.ok(fits(game.room, point, point === room.exit ? walker.radius : radius),
          room.id + ' clearance at ' + (point.name ?? 'exit'));
        const path = route(game, walker, point);
        assert.ok(path, room.id + ' path to ' + (point.name ?? 'exit'));
      }
      const lineups = index < 4 ? LAND_ENCOUNTERS[floor - 1].flat()
        .map(pack => pack.map(id => game.catalog.enemies.get(id))) : [[game.catalog.bosses.get(floorEncounter(floor).bossId)]];
      for (const lineup of lineups) {
        assert.ok(assignSpawns(room, lineup).every((spawn, i) => fits(game.room, spawn, lineup[i].radius)), room.id);
      }
    }
    for (let seed = 0; seed < 25; seed++) {
      const random = randomSource(seed * 7119);
      const first = roomLayout({ biome: { id: land }, index: 0, random });
      const next = roomLayout({ biome: { id: land }, index: 1, random, previous: first.id });
      assert.notEqual(first.id, next.id);
    }
  }
});

test('gaps stop walking, pull and knockback, while shots, flyers and a legal dash cross', () => {
  const { game, player, enemies: [harpy] } = trial('storm-harpy');
  const gap = { kind: 'void', left: 470, top: 150, right: 502, bottom: 380 };
  game.room.terrain = [gap];
  const shot = { speed: 1000, range: 320, damage: 10, type: 'PURE' };
  const hp = harpy.hp;
  game.fire(player, 0, shot);
  advance(game, .13);
  assert.equal(harpy.hp, hp - 10);
  game.pull(player, { x: 575, y: 270 }, 190);
  assert.ok(player.x < gap.left && game.isWalkable(player, player.radius));
  game.knockback(player, { x: 380, y: 270 }, 150);
  assert.ok(player.x < gap.left && game.isWalkable(player, player.radius));
  game.move(harpy, -100, 0);
  assert.ok(harpy.x < gap.left);
  Object.assign(player, { x: 431, y: 270 });
  game.step(STEP, { dash: true, x: 1 });
  advance(game, .17);
  assert.ok(player.x > gap.right && game.isWalkable(player, player.radius));
  Object.assign(player, { x: 431, y: 270, dashTimer: 0 });
  gap.right = 570;
  game.step(STEP, { dash: true, x: 1 });
  advance(game, .17);
  assert.ok(player.x < gap.left && game.isWalkable(player, player.radius));
});

test('breakable cover blocks and takes projectile hits, and a barrel explosion hits both sides', () => {
  const { game, player, enemies: [enemy] } = trial('gumroot');
  const barrel = { kind: 'breakable', prop: 'barrel', x: 463, y: 270, radius: 14, hp: 26 };
  game.room.terrain = [barrel];
  const shot = { speed: 1000, range: 200, damage: 14, type: 'PURE' };
  const [heroHp, gumrootHp] = [player.hp, enemy.hp];
  assert.equal(game.lineOfSight(player, enemy), false);
  game.fire(player, 0, shot);
  advance(game, .09);
  assert.equal(barrel.hp, 12);
  assert.equal(enemy.hp, gumrootHp);
  game.fire(player, 0, shot);
  advance(game, .1);
  assert.equal(game.lineOfSight(player, enemy), true);
  assert.ok(game.telegraphs.some(tell => tell.source.side === 'terrain'));
  advance(game, .42);
  assert.ok(player.hp < heroHp && enemy.hp < gumrootHp);
  const wall = { kind: 'wall', x: 463, y: 270, radius: 14 };
  assert.ok(Number.isFinite(featureContact(wall, player, 1, 0)));
  game.room.terrain = [wall];
  game.fire(player, 0, shot);
  const remaining = enemy.hp;
  advance(game, .13);
  assert.equal(enemy.hp, remaining);
});

test('shallows slow walkers by a quarter and grass conceals until the player attacks', () => {
  const { game, player, enemies: [diver] } = trial('marsh-diver');
  game.room.terrain = [
    { kind: 'shallow', x: 459, y: 270, radius: 148 },
    { kind: 'grass', x: 405, y: 270, radius: 75 }
  ];
  game.move(player, 20, 0);
  game.move(diver, 20, 0);
  assert.equal(player.x, 420);
  assert.equal(diver.x, 530);
  game.step(STEP);
  assert.equal(player.hidden, true);
  game.step(STEP, { attack: true, aim: diver });
  assert.equal(player.hidden, false);
});

test('a submerged Marsh Diver cannot be hit, then strands when the ripple erupts on land', () => {
  const { game, player, enemies: [diver] } = trial('marsh-diver');
  advance(game, 1.01);
  assert.ok(diver.untargetable);
  assert.equal(game.damage(player, diver, 30, 'PURE'), 0);
  assert.equal(game.closestTarget(player), undefined);
  advance(game, 1.02);
  assert.equal(diver.untargetable, false);
  assert.ok(diver.ai.strandedUntil > game.time);
  const amount = game.damage(player, diver, 20, 'PURE');
  assert.equal(amount, 25);
});

test('the Bulwark blocks frontal armor and magic, lets pure through, and takes rear hits', () => {
  const { game, player, enemies: [guard] } = trial('shellback');
  guard.aim = Math.PI;
  assert.equal(game.damage(player, guard, 20, 'PHYSICAL'), 0);
  assert.equal(game.damage(player, guard, 20, 'MAGICAL'), 0);
  assert.equal(game.damage(player, guard, 10, 'PURE'), 10);
  player.x = guard.x + 70;
  assert.ok(game.damage(player, guard, 20, 'PHYSICAL') > 0);
});

test('a delayed Duelist parry counters an attack, and waiting opens the guard', () => {
  for (const attack of [true, false]) {
    const { game, player, enemies: [duelist] } = trial('lantern-duelist');
    game.random = () => .25;
    Object.assign(player, { x: 414, aim: 0 });
    const ai = mind(duelist);
    ai.awake = true;
    game.time = 1;
    player.attackedAt = game.time;
    game.step(STEP);
    assert.ok(ai.reaction?.due - game.time >= .15);
    assert.equal(ai.parryUntil ?? 0, 0);
    advance(game, .24);
    assert.ok(ai.parryUntil > game.time);
    if (attack) {
      assert.equal(game.damage(player, duelist, 32, 'PHYSICAL'), 0);
      assert.equal(ai.counter, true);
      advance(game, .21);
      assert.equal(ai.action?.tell.shape, 'line');
    } else {
      advance(game, .7);
      assert.ok(ai.staggerUntil > game.time);
    }
  }
});

test('a Tinker bomb can be returned with an attack and stuns its thrower on impact', () => {
  const { game, player, enemies: [tinker] } = trial('rust-tinker');
  player.x = 300;
  const previous = tinker.hp;
  advance(game, 1.38);
  const bomb = game.bombs[0];
  assert.ok(bomb && !bomb.mine);
  const aim = direction(player, bomb);
  game.fire(player, aim, { speed: 1800, range: 410, damage: 10, type: 'PURE' });
  advance(game, .56);
  assert.ok(bomb.tell.cancelled);
  assert.ok(tinker.hp < previous && tinker.statuses.has('stun'));
  assert.ok(tinker.ai.staggerUntil > game.time);
});

test('poise interrupts a windup and boosts damage taken by one quarter', () => {
  const { game, player, enemies: [enemy] } = trial('bramble-stalker');
  player.x = 430;
  game.random = () => .99;
  advance(game, 1.02);
  const tell = enemy.ai.action?.tell;
  assert.ok(tell);
  game.damage(player, enemy, 18, 'PURE');
  game.damage(player, enemy, 18, 'PURE');
  assert.ok(tell.cancelled);
  assert.ok(enemy.ai.staggerUntil > game.time);
  assert.equal(game.damage(player, enemy, 20, 'PURE'), 25);
});

test('Gumroot splits, and killing one blob prevents their merge', () => {
  const { game, player, enemies: [gumroot] } = trial('gumroot');
  game.damage(player, gumroot, 86, 'PURE');
  advance(game, 1.25);
  assert.ok(gumroot.untargetable);
  const children = gumroot.ai.children;
  assert.equal(children.length, 2);
  game.damage(player, children[0], 100, 'PURE');
  game.step(STEP);
  assert.equal(gumroot.hp, 0);
  assert.ok(children[1].hp > 0 && !children[1].blobParent);
});

test('Harpies ground after dives, Hounds frenzy after losses, and Acolytes tether allies', () => {
  const { game, player, enemies: [harpy, hound, acolyte] } = trial('storm-harpy', 'grave-hound', 'candle-acolyte');
  game.player.invulnerable = 10;
  advance(game, 1.15);
  assert.equal(acolyte.tether, hound);
  assert.equal(harpy.ai.action?.tell.shape, 'line');
  advance(game, .84);
  assert.ok(harpy.ai.groundedUntil > game.time);
  game.damage(player, harpy, 300, 'PURE');
  advance(game, .55);
  assert.ok(hound.ai.frenzy);
  assert.ok(game.stat(hound, 'speed') > hound.speed);
  assert.ok(hound.hp > 0);
});

test('any stun interrupts the Bog Witch hex and clears the telegraph', () => {
  const { game, enemies: [witch] } = trial('bog-witch');
  mind(witch).turn = 2;
  game.random = () => .99;
  game.player.x = 329;
  advance(game, 1.02);
  const hex = witch.ai.action?.tell;
  assert.equal(hex.radius, 111);
  game.applyStatus(witch, 'stun', .4);
  assert.ok(hex.cancelled);
  assert.ok(witch.ai.staggerUntil > game.time);
});

function engage(game, player, enemy) {
  const { weapon } = player.definition;
  const separation = distance(player, enemy);
  if (game.lineOfSight(player, enemy) && separation <= weapon.range + enemy.radius - 4) {
    if (weapon.kind !== 'melee' || enemy.definition.id !== 'shellback' ||
      angleBetween(enemy.aim, direction(enemy, player)) > 1.13) return player;
  }
  const radius = weapon.kind === 'melee' ? weapon.range * .77 : weapon.range * .72;
  const preferred = direction(enemy, player);
  const angles = enemy.definition.id === 'shellback' && weapon.type !== 'PURE' ?
    [enemy.aim + 2.08, enemy.aim - 2.08, enemy.aim + Math.PI, preferred] :
    [preferred, preferred + .63, preferred - .63, preferred + 1.26, preferred - 1.26, preferred + Math.PI];
  for (const reach of [radius, radius * .65, radius * .39]) {
    for (const angle of angles) {
      const point = offset(enemy, angle, reach);
      if (!game.lineOfSight(point, enemy)) continue;
      const path = route(game, player, point);
      if (path) return path[0];
    }
  }
  const close = game.groundPoint(enemy, player.radius);
  return route(game, player, close)?.[0] ?? player;
}

function campaign(classId, seed, bothBosses = false) {
  const game = new Game();
  game.start(classId, seed);
  const { player } = game;
  const visits = ['T3'];
  const expected = ['T3', 'T1', 'T2', 'T1', 'M1', 'M2', 'M3', 'M2', 'M10', 'M5', 'M7', 'M6', 'M4', 'M6', 'M8', 'M9'];
  if (bothBosses) expected.push('M8', 'M6', 'W1', 'W1', 'W2', 'W6', 'W8', 'R1', 'R2', 'R6', 'R6', 'R7');
  const objective = bothBosses ? 'root-surveyor' : 'mother-gumroot';
  const rested = new Set();
  let receivedDamage = 0;
  game.on('damage', ({ target, amount }) => { if (target === player) receivedDamage += amount; });
  let phaseChanges = 0, casts = 0, weapons = 0, cards = 0;
  game.on('drop', ({ drop }) => { if (drop.kind === 'ability') cards++; });
  game.on('room', ({ room }) => visits.push(room.screen.id));
  game.on('phase', () => phaseChanges++);
  game.on('cast', () => casts++);
  game.on('attack', () => weapons++);
  let frames = 0;
  let aim, goal, target;
  let screen;
  for (; frames < 120 * 350 && !game.deadBosses.has(objective); frames++) {
    if (game.mode === 'loot') {
      const index = player.slots.findIndex(slot => slot?.id === game.pendingDrop.id);
      if (index >= 0) {
        if (!game.resolveDrop(index)) game.resolveDrop();
      } else {
        const empty = player.slots.findIndex(slot => !slot);
        if (empty < 0 || !game.resolveDrop(empty)) game.resolveDrop();
      }
    }
    const next = expected[visits.length];
    const roomId = game.room.screen.id;
    const goRest = bothBosses && roomId === next && !rested.has(roomId);
    const dir = Object.keys(game.room.screen.exits).find(dir => game.room.screen.exits[dir].to === next);
    const transit = game.room.cleared || goRest || (bothBosses && rested.has(roomId));
    if (screen !== game.room.screen || frames % 10 === 0 || !aim || target?.hp <= 0) {
      screen = game.room.screen;
      if (transit) {
        target = null;
        const exit = goRest ? screen.waycairn : doorway(screen, dir, player.radius);
        assert.ok(exit, JSON.stringify({ classId, visits, expected, next, room: screen.id }));
        goal = route(game, player, exit)?.[0] ?? exit;
        aim = goal;
      } else {
        const targets = game.room.enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable);
        target = targets.sort((a, b) => (a.isBoss ? 300 : 0) - (b.isBoss ? 300 : 0) +
          distance(player, a) - distance(player, b))[0];
        goal = target ? engage(game, player, target) : player;
        aim = target ?? [...game.room.enemies].find(enemy => enemy.hp > 0) ?? player;
      }
    }
    if (transit && goRest && game.nearCairn()) {
      rested.add(roomId);
      assert.ok(game.interact());
      game.togglePause();
      continue;
    }
    if (transit && dir === 'down' && distance(player, doorway(screen, dir)) <= 43) {
      assert.ok(game.interact());
      continue;
    }
    const walk = goal !== player && distance(player, goal) > 2;
    const angle = direction(player, goal);
    let [dx, dy] = transit && !walk && dir ? DIRECTION[dir] :
      walk ? [Math.cos(angle), Math.sin(angle)] : [0, 0];
    const retreats = Object.keys(screen.exits).filter(key => (key !== dir || !transit) &&
      ['west', 'east', 'north', 'south'].includes(key));
    const unwantedDoor = retreats.find(key => distance(player, doorway(screen, key, player.radius)) < 24);
    if (unwantedDoor) {
      const [outX, outY] = DIRECTION[unwantedDoor];
      if (outX * dx + outY * dy > 0) {
        if (outX) dx = 0;
        if (outY) dy = 0;
      }
    }
    const fight = !transit && target?.hp > 0 && game.lineOfSight(player, target);
    const range = fight ? distance(player, target) : Infinity;
    const dashSafe = !retreats.some(key => {
      const exit = doorway(screen, key, player.radius);
      return distance(player, exit) < player.definition.dash.distance + 24 &&
        angleBetween(direction(player, target ?? aim), direction(player, exit)) < .52;
    });
    game.step(STEP, { x: dx, y: dy, aim, drink: player.hp < player.maxHp * .45,
      attack: Boolean(fight && range < player.definition.weapon.range + target.radius + 3),
      dash: Boolean(fight && classId !== 'rogue' && !walk && dashSafe && frames % 59 === 0),
      casts: fight && range < 200 ? [0, 1, 2, 3] : [] });
    if (game.mode === 'dead') break;
    if (frames % 45 === 0) {
      for (const actor of [player, ...game.room.enemies, ...game.summons, ...game.projectiles]) {
        assert.ok([actor.x, actor.y, actor.hp ?? 1].every(Number.isFinite), classId);
      }
    }
  }
  assert.ok(game.deadBosses.has(objective), JSON.stringify({
    classId, visits, room: game.room.id, cleared: game.room.cleared, hp: player.hp,
    player: [player.x, player.y], goal, enemies: game.room.enemies.map(e => [e.definition.id, e.hp, e.x, e.y])
  }));
  assert.deepEqual(visits, expected);
  if (bothBosses) {
    assert.ok(game.deadBosses.has('mother-gumroot'));
    assert.ok(game.movementAbilities.has('root-leap'));
    assert.deepEqual([...game.moonShards], ['root-surveyor']);
    assert.ok(receivedDamage > 0);
  } else assert.equal(game.visited.size, 13);
  assert.ok(game.player.relics.has('jam-heart'));
  assert.ok(phaseChanges >= 2 && casts > 4 && weapons > 15 && cards >= 1);
  return { frames, weapons, casts, visits, cards, kills: game.kills };
}

for (const [id, seed] of [['rogue', 6739], ['priest', 2849], ['warlock', 1973], ['druid', 4303]]) {
  test(id + ' walks from Old Cairn through all 13 screens and beats Mother Gumroot', t => {
    const result = campaign(id, seed);
    t.diagnostic('Seed ' + seed + ' · ' + result.frames + ' steps · ' + result.weapons +
      ' weapon attacks · ' + result.casts + ' casts · ' + result.kills + ' kills · ' + result.cards + ' cards dropped');
  });
}

for (const [id, seed] of [['rogue', 6739], ['priest', 2849], ['warlock', 1973], ['druid', 4303]]) {
  test(id + ' walks from Old Cairn and beats Mother Gumroot and the Root Surveyor', t => {
    const result = campaign(id, seed, true);
    t.diagnostic('Seed ' + seed + ' · ' + result.frames + ' steps · ' + result.weapons +
      ' weapon attacks · ' + result.casts + ' casts · ' + result.kills + ' kills');
  });
}

test('the Tinker mine arms, then warns before exploding when the player chases', () => {
  const { game, player, enemies: [tinker] } = trial('rust-tinker');
  game.random = () => .2;
  player.x = 470;
  advance(game, 1.4);
  const mine = game.bombs.find(bomb => bomb.mine);
  assert.ok(mine);
  player.x = mine.x - 100;
  const before = player.hp;
  advance(game, .3);
  assert.equal(player.hp, before);
  Object.assign(player, { x: mine.x, y: mine.y });
  game.step(STEP);
  assert.equal(mine.tell?.delay, .42);
  assert.equal(player.hp, before);
  advance(game, .44);
  assert.ok(player.hp < before);
});

test('periodic terrain hazards warn before hitting both factions', () => {
  for (const prop of ['lightning', 'grate', 'beam']) {
    const { game, player, enemies: [enemy] } = trial('gumroot');
    game.room.terrain = [{ kind: 'hazard', prop, x: 459, y: 270, radius: 68, next: .1 }];
    const before = [player.hp, enemy.hp];
    advance(game, .5);
    assert.ok(game.telegraphs.some(tell => tell.source.side === 'terrain'));
    assert.deepEqual([player.hp, enemy.hp], before);
    advance(game, .48);
    assert.ok(player.hp < before[0] && enemy.hp < before[1], prop);
  }
});

test('the same seed and inputs replay combat and the room draft is independent of prior combat RNG', () => {
  function replay(draws) {
    const game = new Game();
    game.start('warlock', 9121);
    game.enterRoom('M1');
    Object.assign(game.player, { x: 584, y: 270 });
    const trace = [];
    game.on('telegraph', ({ telegraph }) => trace.push([game.time, telegraph.shape, telegraph.x, telegraph.y]));
    const start = game.room.id;
    for (let f = 0; f < 1200; f++) {
      const enemy = game.room.enemies.find(enemy => enemy.hp > 0);
      if (game.mode === 'loot') game.resolveDrop();
      game.step(STEP, {
        x: f < 200 ? 1 : 0, y: f > 280 && f < 430 ? 1 : 0,
        aim: enemy, attack: f > 180 && f % 9 !== 0, dash: f % 267 === 0, casts: f > 180 && f % 90 === 0 ? [0, 1] : []
      });
    }
    for (let i = 0; i < draws; i++) game.random();
    game.enterRoom('M2');
    return { trace, start, room: game.room.id, enemies: game.room.enemies.map(enemy => enemy.definition.id) };
  }
  const first = replay(0);
  assert.ok(first.trace.length > 0);
  assert.deepEqual(first, replay(97));
});
