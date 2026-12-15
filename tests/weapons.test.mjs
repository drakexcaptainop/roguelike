import assert from 'node:assert/strict';
import test from 'node:test';
import { Game, STEP } from '../src/engine/game.js';
import { decodeJourney } from '../src/engine/journey-save.js';
import { randomSource } from '../src/engine/math.js';
import { strike } from '../src/engine/weapon-combat.js';
import { rollEquipment, rollEnemyRewards, createRewardState } from '../src/encounters/loot.js';
import { forgeOffers } from '../src/engine/forge.js';
import { buildWorldScene } from '../src/world/scene/view.js';
import { buildPortrait } from '../src/world/scene/portrait.js';
import { iconPaths } from '../src/cards/icons.js';

const origin = { x: 330, y: 270 };
const dummy = { id: 'dummy', hp: 1000, radius: 10, speed: 0 };

function trial(id, classId = 'rogue') {
  const game = new Game();
  game.start(classId, 825);
  game.room.terrain = [];
  game.room.obstacles = [];
  game.room.arrivalUntil = Infinity;
  Object.assign(game.player, origin, { aim: 0 });
  if (id) game.player.weapon = { id, quality: 'standard' };
  return game;
}

function enemy(game, dx, dy = 0, { definition = dummy, boss = false } = {}) {
  const target = game.createEnemy(definition, { x: origin.x + dx, y: origin.y + dy }, boss);
  target.noLoot = true;
  game.room.enemies.push(target);
  game.room.cleared = false;
  return target;
}

function tick(game, seconds, input) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.step(STEP, input);
}

const shapes = [
  ['twin-knives', 'PHYSICAL', [55, -22], [100, 0]],
  ['greatsword', 'PHYSICAL', [45, 93], [-65, 0]],
  ['spear', 'PHYSICAL', [138, 9], [75, 43]],
  ['maul', 'PHYSICAL', [76, 42], [20, 72]],
  ['chain-flail', 'PHYSICAL', [-65, -48], [122, 0]],
  ['bow', 'PHYSICAL', [192, 0], [134, 32]],
  ['wand', 'MAGICAL', [144, 48], [360, 10]],
  ['lantern', 'MAGICAL', [67, 23], [-70, 0]],
  ['moon-scythe', 'PURE', [142, 0], [112, 74]],
  ['dawn-scepter', 'PURE', [225, 0], [125, 65]],
  ['hush-ember', 'MAGICAL', [220, 0], [121, 46]]
];

for (const [id, type, inside, outside] of shapes) {
  test(id + ' lands its attack shape and reports the expected damage type', () => {
    const game = trial(id);
    const hit = enemy(game, ...inside);
    const miss = enemy(game, ...outside);
    const damage = [];
    game.on('damage', event => damage.push(event));
    game.step(STEP, { attack: true, aim: { x: 700, y: origin.y } });
    tick(game, 1.2);
    assert.ok(hit.hp < hit.maxHp);
    assert.equal(miss.hp, miss.maxHp);
    assert.equal(damage[0].type, type);
    const direct = damage.filter(event => event.direct && event.target === hit);
    assert.equal(direct.length, id === 'moon-scythe' ? 2 : 1);
    if (id === 'chain-flail') assert.ok(hit.x > origin.x + inside[0] + 10);
    if (id === 'lantern') assert.ok(damage.some(event => event.target === hit && event.periodic));
  });
}

test('knives reward rear attacks, spear pierces, and maul breaks a frontal guard and staggers', () => {
  const behind = trial('twin-knives'), front = trial('twin-knives');
  for (const [game, aim] of [[behind, 0], [front, Math.PI]]) {
    const target = enemy(game, 62, 0, { definition: { ...dummy, poise: 400 } });
    target.aim = aim;
    game.step(STEP, { attack: true });
  }
  assert.ok(behind.room.enemies[0].hp < front.room.enemies[0].hp);

  const game = trial('spear');
  const first = enemy(game, 60), second = enemy(game, 140, 4);
  game.step(STEP, { attack: true });
  assert.ok(first.hp < first.maxHp && second.hp < second.maxHp);
  game.room.terrain = [{ kind: 'wall', left: 420, right: 432, top: 233, bottom: 295 }];
  const hp = second.hp;
  strike(game, game.player, 0, game.equippedWeapon());
  assert.equal(second.hp, hp);

  const guard = trial('maul', 'druid');
  const shell = enemy(guard, 58, 0, { definition: { ...dummy, id: 'shellback', poise: 40 } });
  shell.aim = Math.PI;
  guard.step(STEP, { attack: true });
  assert.ok(shell.hp < shell.maxHp && shell.ai.staggerUntil > guard.time);
  assert.ok(guard.hitStop > 0 && shell.hitFlash > 0);
  const time = guard.time;
  guard.step(STEP);
  assert.ok(guard.time - time < STEP / 2);
});

for (const [id, drawnReach] of [['greatsword', 131], ['bow', 384]]) {
  test(id + ' charges while held, slows movement, and gains reach and damage on release', () => {
    const game = trial(id);
    let attacks = 0;
    game.on('attack', () => attacks++);
    const near = enemy(game, 70), far = enemy(game, drawnReach);
    tick(game, .75, { attack: true });
    assert.equal(attacks, 0);
    assert.equal(game.player.weaponCharge, 1);
    assert.equal(near.hp, near.maxHp);
    const y = game.player.y;
    game.step(STEP, { attack: true, y: 1 });
    assert.ok(game.player.y - y < game.player.speed * STEP * .6);
    game.step(STEP);
    tick(game, 1);
    assert.equal(attacks, 1);
    assert.ok(near.hp < near.maxHp);
    const chargedDamage = near.maxHp - near.hp;
    if (id === 'bow') {
      // The first arrow is stopped by the nearer target.
      near.hp = 0;
      tick(game, .75, { attack: true });
      game.step(STEP);
      tick(game, .7);
    }
    assert.ok(far.hp < far.maxHp);
    const quick = trial(id);
    const quickNear = enemy(quick, 70);
    const quickFar = enemy(quick, drawnReach);
    quick.step(STEP, { attack: true });
    tick(quick, 1);
    assert.ok(chargedDamage > quickNear.maxHp - quickNear.hp);
    assert.equal(quickFar.hp, quickFar.maxHp);
    quick.player.attackTimer = 0;
    quick.step(STEP, { attack: true });
    quick.step(STEP, { cancelAttack: true });
    assert.equal(quick.player.weaponCharge, null);
  });
}

function infused(id, weapon = 'twin-knives') {
  const game = trial(weapon);
  game.player.infusion = id;
  return game;
}

function hit(game) {
  game.step(STEP, { attack: true });
  tick(game, game.attackInterval(game.player) + .035);
}

test('Fire burns over time, ignites grass and illuminates the live scene', () => {
  const game = infused('fire');
  const target = enemy(game, 62);
  const grass = { kind: 'grass', x: 382, y: 270, radius: 22 };
  game.room.terrain.push(grass);
  hit(game);
  assert.ok(grass.burned && target.statuses.has('burn'));
  const hp = target.hp;
  tick(game, .6);
  assert.ok(target.hp < hp);
  const scene = buildWorldScene(game.room);
  scene.update(game, 0, [], [], false, true);
  const torch = scene.scene.getObjectsByProperty('isPointLight', true)
    .find(light => light.position.x === game.player.x && light.position.z === game.player.y);
  assert.ok(torch?.intensity > 0);
  game.player.infusion = null;
  scene.update(game, 0, [], [], false, true);
  assert.equal(torch.intensity, 0);
  scene.dispose();
});

test('Frost slows, freezes on the third hit, respects bosses and makes ordinary water walkable until thaw', () => {
  const game = infused('frost');
  const target = enemy(game, 62);
  const boss = enemy(game, 65, 22, { boss: true });
  const water = { kind: 'deep', x: 402, y: 270, radius: 23 };
  const chasm = { kind: 'deep', x: 402, y: 301, radius: 16, leapOnly: true };
  game.room.terrain.push(water, chasm);
  assert.ok(!game.isWalkable(water, 10));
  hit(game);
  assert.equal(target.statuses.get('chill').power, 1);
  assert.ok(game.movementMultiplier(target) < 1);
  assert.ok(game.isWalkable(water, 4));
  assert.ok(!chasm.frozen);
  hit(game);
  hit(game);
  assert.ok(target.statuses.has('stun'));
  assert.ok(!boss.statuses.has('stun') && !boss.statuses.has('chill'));
  Object.assign(game.player, { x: water.x, y: water.y });
  tick(game, 4.1);
  assert.ok(!water.frozen && game.isWalkable(game.player, game.player.radius));
  assert.notEqual(game.player.x, water.x);
});

test('Storm arcs to one visible enemy, and secondary damage never triggers another infusion', () => {
  const game = infused('storm');
  const target = enemy(game, 61), next = enemy(game, 60, 69), spare = enemy(game, 72, 118);
  const hits = [];
  game.on('damage', event => hits.push([event.target, event.type, event.secondary]));
  hit(game);
  assert.deepEqual(hits, [[target, 'PHYSICAL', false], [next, 'MAGICAL', true]]);
  assert.equal(spare.hp, spare.maxHp);
  game.room.terrain.push({ kind: 'wall', left: 364, right: 420, top: 299, bottom: 316 });
  hits.length = 0;
  hit(game);
  assert.deepEqual(hits, [[target, 'PHYSICAL', false]]);
});

test('Venom stacks independently to three and ticks, while Blood heals on damaging hits only', () => {
  const venom = infused('venom');
  const target = enemy(venom, 58);
  for (let i = 0; i < 4; i++) hit(venom);
  assert.equal(target.statuses.get('poison').stacks.length, 3);
  const hp = target.hp;
  tick(venom, 1);
  assert.ok(target.hp < hp);
  tick(venom, 3);
  assert.ok(!target.statuses.has('poison'));

  const blood = infused('blood');
  blood.player.hp = 40;
  const feeder = enemy(blood, 59);
  hit(blood);
  assert.ok(blood.player.hp > 40 && blood.player.hp <= 43.5);
  const healed = blood.player.hp;
  blood.applyStatus(feeder, 'shield', 4, { power: 1000 });
  hit(blood);
  assert.equal(blood.player.hp, healed);
});

test('Moonlight converts exactly 30% before armor and lets only the converted part bypass Ward', () => {
  const game = infused('moonlight');
  const target = enemy(game, 58);
  target.armor = 100;
  game.applyStatus(target, 'shield', 2, { power: 10 });
  hit(game);
  assert.ok(Math.abs(target.hp - (target.maxHp - 21 * .3)) < 1e-8, String(target.hp));
  assert.ok(Math.abs(target.statuses.get('shield').power - (10 - 21 * .7 * .5)) < 1e-8);
});

function dropAtPlayer(game, drop) {
  game.addDrop(drop, game.player, undefined, { allowIsolated: true });
  return game.drops.at(-1);
}

test('gear requires C, leave is lossless, and swapping drops the old quality with no infusion', () => {
  const game = infused('blood', 'wand');
  game.player.weapon.quality = 'worn';
  const weapon = dropAtPlayer(game, { kind: 'weapon', id: 'bow', quality: 'masterwork' });
  game.step(STEP);
  assert.equal(game.mode, 'playing');
  assert.equal(game.player.weapon.id, 'wand');
  assert.equal(game.resolveEquipment(true), false);
  assert.ok(game.interact());
  assert.equal(game.mode, 'equipment');
  const time = game.time;
  tick(game, .2);
  assert.equal(game.time, time);
  game.togglePause();
  assert.ok(game.drops.includes(weapon));
  assert.equal(game.player.infusion, 'blood');
  game.step(STEP, { attack: true });
  assert.ok(game.projectiles.some(shot => shot.infusion === 'blood'));
  assert.ok(game.interact() && game.resolveEquipment(true));
  assert.deepEqual(game.player.weapon, { id: 'bow', quality: 'masterwork' });
  assert.equal(game.player.infusion, null);
  assert.equal(game.projectiles.length, 0);
  assert.deepEqual(game.drops.map(({ kind, id, quality, infusion }) => ({ kind, id, quality, infusion })),
    [{ kind: 'weapon', id: 'wand', quality: 'worn', infusion: undefined }]);
});

test('infusion replacement on the ground and purchases at Fennick are separate confirmations', () => {
  const game = infused('fire');
  const frost = dropAtPlayer(game, { kind: 'infusion', id: 'frost' });
  assert.ok(game.interact() && game.resolveEquipment(false));
  assert.ok(game.drops.includes(frost));
  assert.equal(game.player.infusion, 'fire');
  assert.ok(game.interact() && game.resolveEquipment(true));
  assert.equal(game.player.infusion, 'frost');
  assert.ok(!game.drops.includes(frost));
  game.echoes = 100;
  game.dialogue = { id: 'fennick' };
  game.setMode('shop');
  assert.equal(game.buyForgeUpgrade('infuse-storm'), false);
  game.campaign.data.bellows = 'returned';
  const price = forgeOffers(game).find(offer => offer.id === 'infuse-storm').cost;
  assert.ok(game.buyForgeUpgrade('infuse-storm'));
  assert.ok(game.resolveEquipment(false));
  assert.equal(game.echoes, 100);
  assert.ok(game.buyForgeUpgrade('infuse-storm') && game.resolveEquipment(true));
  assert.equal(game.echoes, 100 - price);
  assert.equal(game.player.infusion, 'storm');
  assert.equal(game.mode, 'shop');
  assert.equal(game.buyForgeUpgrade('infuse-storm'), false);
});

test('weapon and infusion rates are reproducible and favor elites and bosses, and Moon Scythe stays rare', () => {
  const trials = 12000;
  function sample(tier) {
    const tally = { weapon: 0, infusion: 0, moon: 0, qualities: new Set() };
    const rng = randomSource(15941);
    for (let i = 0; i < trials; i++) {
      for (const drop of rollEquipment(rng, tier)) {
        tally[drop.kind]++;
        if (drop.id === 'moon-scythe') tally.moon++;
        if (drop.quality) tally.qualities.add(drop.quality);
      }
    }
    return tally;
  }
  const normal = sample('normal'), elite = sample('elite'), boss = sample('boss');
  assert.deepEqual(normal, sample('normal'));
  for (const [actual, expected] of [[normal.weapon, .13], [normal.infusion, .09], [elite.weapon, .45],
    [elite.infusion, .31], [boss.weapon, 1], [boss.infusion, .65]]) {
    assert.ok(Math.abs(actual / trials - expected) < .016);
  }
  assert.ok(normal.moon > 0 && normal.moon / normal.weapon < .02);
  assert.ok(boss.moon > elite.moon && boss.moon / boss.weapon < .1);
  assert.deepEqual([...normal.qualities].sort(), ['masterwork', 'standard', 'worn']);
  const game = trial();
  const summon = { isSummon: true };
  assert.deepEqual(rollEnemyRewards({ game, enemy: summon, state: createRewardState() }), []);
});

test('quality and class bonuses modify real equipped stats and every class can use every weapon', () => {
  const game = trial();
  for (const hero of game.catalog.classes.list) {
    game.start(hero.id, 42);
    for (const weapon of game.catalog.weapons.list) {
      const entry = quality => game.equippedWeapon(game.player, { id: weapon.id, quality });
      assert.ok(entry('worn').damage < entry('standard').damage);
      assert.ok(entry('masterwork').damage > entry('standard').damage);
      assert.equal(entry('standard').type, weapon.type);
    }
  }
  for (const [classId, id, field, base] of [
    ['rogue', 'spear', 'stride', .76], ['druid', 'maul', 'poise', 2],
    ['warlock', 'wand', 'damage', 13], ['priest', 'bow', 'range', 220]
  ]) assert.ok(trial(id, classId).equippedWeapon()[field] > base);
});

test('version-one saves round-trip equipment and gear, and pre-Stage-3 saves restore original starters', () => {
  const game = infused('moonlight', 'moon-scythe');
  game.player.weapon.quality = 'masterwork';
  const dropped = dropAtPlayer(game, { kind: 'weapon', id: 'spear', quality: 'worn', permanent: true });
  dropAtPlayer(game, { kind: 'infusion', id: 'venom' });
  game.keepDrops();
  const snapshot = game.snapshot();
  const reload = new Game();
  assert.ok(reload.load(JSON.stringify(snapshot)));
  assert.deepEqual(reload.player.weapon, game.player.weapon);
  assert.equal(reload.player.infusion, 'moonlight');
  assert.deepEqual(reload.drops, game.drops);
  assert.equal(decodeJourney({ ...snapshot, weapon: { id: 'unknown', quality: 'standard' } }, game.world, game.catalog), null);
  assert.equal(decodeJourney({ ...snapshot, infusion: 'unknown' }, game.world, game.catalog), null);
  assert.equal(decodeJourney({ ...snapshot, groundDrops: [['T3', [{ ...dropped, quality: 'unknown' }]]] }, game.world, game.catalog), null);
  for (const hero of game.catalog.classes.list) {
    const old = { ...snapshot, classId: hero.id, relics: ['corvin-lantern'], groundDrops: [] };
    delete old.weapon;
    delete old.infusion;
    assert.ok(reload.load(old));
    assert.deepEqual(reload.player.weapon, { id: hero.weapon.id, quality: 'standard' });
    assert.equal(reload.player.infusion, null);
    assert.ok(reload.player.relics.has('corvin-lantern'));
  }
});

test('weapon models, attack effects and glow are finite, reusable and disposed in Three.js without WebGL', () => {
  const game = trial();
  const view = buildWorldScene(game.room);
  const portrait = buildPortrait(game.player.definition);
  let displayTime = 0;
  game.on('effect', effect => view.emit(effect, displayTime, false));
  const combinations = game.catalog.weapons.list.flatMap(weapon =>
    game.catalog.infusions.list.map(infusion => [weapon.id, infusion.id]));
  function cycle() {
    for (const [id, infusion] of combinations) {
      game.player.weapon = { id, quality: 'standard' };
      game.player.infusion = infusion;
      game.room.enemies = [];
      enemy(game, 56);
      enemy(game, 68, 61);
      strike(game, game.player, 0, game.equippedWeapon(), .8, infusion);
      tick(game, .12);
      view.update(game, displayTime + .12, [], [], false, true);
      portrait.pose(game.player, displayTime, 1, false);
      for (const scene of [view.scene, portrait.scene]) {
        scene.updateMatrixWorld(true);
        scene.traverse(node => assert.ok(node.matrixWorld.elements.every(Number.isFinite)));
      }
      displayTime += 1;
      game.projectiles.length = 0;
      game.zones.length = 0;
      game.room.enemies.length = 0;
      view.update(game, displayTime, [], [], false, false);
    }
    return view.resources;
  }
  const warm = cycle();
  assert.equal(cycle(), warm);
  assert.equal(cycle(), warm);
  const uniqueIcons = [...game.catalog.weapons.list, ...game.catalog.infusions.list].map(item => iconPaths[item.id]);
  assert.ok(uniqueIcons.every(Boolean));
  assert.equal(new Set(uniqueIcons).size, uniqueIcons.length);
  view.dispose();
  portrait.dispose();
  assert.equal(view.resources, 0);
  assert.equal(portrait.scene.children.length, 0);
});
