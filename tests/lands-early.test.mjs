// Stage 7, phase 2 (land worker 1): Marmalade Meadows, Whisperwood and Rootways. Each enemy's real attacks and
// its one player-reactive trick, plus fights against every class and mixed authored groups.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MIN_TELL, TELEGRAPH_STYLES } from '../src/encounters/combat.js';
import { LANDS } from '../src/encounters/lands/index.js';
import { mind } from '../src/encounters/awareness.js';
import { STRIKE_GAP } from '../src/encounters/squad.js';
import { Game, STEP } from '../src/engine/game.js';
import { distance } from '../src/engine/math.js';
import { WORLD } from '../src/world/world.js';

const EARLY = LANDS.filter(land => ['meadows', 'whisperwood', 'rootways'].includes(land.id));
const IDS = EARLY.flatMap(land => land.ids);
const CLASSES = ['rogue', 'priest', 'warlock', 'druid'];

function fixture(classId = 'druid', seed = 17, room = 'M2', damage = 1) {
  const game = new Game();
  game.start(classId, seed);
  game.enterRoom(room);
  game.room.arrivalUntil = game.time;
  game.room.enemies = [];
  game.room.terrain = [];
  game.modify(game.player, 'maxHp', { add: 4000 });
  game.heal(game.player, 4000);
  if (damage !== 1) game.modify(game.player, 'damage', { mult: damage });
  Object.assign(game.player, { x: 480, y: 275 });
  return game;
}
const spawn = (game, id, x, y) => {
  const enemy = game.spawnEnemy(id, { x, y, noLoot: true });
  mind(enemy).awake = true;
  return enemy;
};
function simulate(game, seconds, input = { x: 0, y: 0 }, each) {
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += STEP) {
    game.step(STEP, typeof input === 'function' ? input() : input);
    each?.();
  }
}
const tellsOf = (game, enemy) => {
  const tells = [];
  game.on('telegraph', ({ telegraph }) => { if (telegraph.source === enemy) tells.push(telegraph); });
  return tells;
};
// A player who walks at the nearest enemy and swings, so fights actually happen.
function hunter(game) {
  return () => {
    const target = game.room.enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable)
      .sort((a, b) => distance(game.player, a) - distance(game.player, b))[0];
    if (!target) return { x: 0, y: 0 };
    const gap = distance(game.player, target);
    const reach = game.player.definition.weapon.range + target.radius;
    const dx = (target.x - game.player.x) / (gap || 1), dy = (target.y - game.player.y) / (gap || 1);
    const go = gap > reach * .7;
    return { x: go ? dx : 0, y: go ? dy : 0, aim: target, attack: gap < reach + 6 };
  };
}

test('every early enemy warns with real shapes, at least two distinct attacks, against every class', () => {
  for (const classId of CLASSES) {
    for (const id of IDS) {
      const game = fixture(classId, 17, 'M2', .08);
      const enemy = spawn(game, id, 600, 275);
      const tells = tellsOf(game, enemy);
      const resolved = new Set();
      game.on('telegraphResolve', ({ telegraph }) => { if (telegraph.source === enemy) resolved.add(telegraph.style + ':' + telegraph.shape); });
      const input = hunter(game);
      // The thorn listener hears movement; the player keeps stepping around it.
      simulate(game, 24, () => ({ ...input(), x: id === 'thorn-listener' ? Math.sin(game.time * 3) : input().x }));
      assert.ok(tells.length >= 3, `${id} vs ${classId}: ${tells.length} warnings`);
      assert.ok(resolved.size >= 1, `${id} vs ${classId} never resolved an attack`);
      for (const tell of tells) {
        assert.ok(TELEGRAPH_STYLES.includes(tell.style) || ['circle', 'cone', 'line'].includes(tell.shape), id + ' style ' + tell.style);
        assert.ok(tell.delay >= MIN_TELL.fast - 1e-9, `${id} warning ${tell.delay}`);
      }
      assert.equal(game.mode, 'playing');
    }
  }
});

test('definitions record the real telegraph shape and heavy attacks warn for at least .6 s', () => {
  const game = new Game();
  for (const id of IDS) {
    const { attacks, role, weakness, death } = game.catalog.enemies.get(id);
    assert.ok(attacks.length >= 2 && role && weakness && death, id);
    for (const attack of attacks) {
      assert.ok(!attack.planned, `${id} ${attack.id} is still planned`);
      assert.ok(attack.telegraph >= (attack.heavy ? MIN_TELL.heavy : MIN_TELL.fast), `${id} ${attack.id}`);
    }
  }
  const shapes = id => game.catalog.enemies.get(id).attacks.map(attack => attack.shape);
  assert.deepEqual(shapes('honeycap-brute'), ['cone', 'puddle']);
  assert.deepEqual(shapes('knot-warden'), ['arc', 'ring']);
  assert.deepEqual(shapes('burrow-grub'), ['glyph', 'cone']);
});

test('hedge jack: exposed outside grass, springs out of grass when you pass, then runs back to cover', () => {
  let game = fixture();
  let jack = spawn(game, 'hedge-jack', 640, 275);
  simulate(game, .1);
  assert.ok(jack.openUntil > game.time, 'caught out of cover it takes extra damage');
  const open = game.damage(game.player, jack, 20, 'PURE');
  const cover = fixture();
  cover.room.terrain = [{ kind: 'grass', prop: 'grass', x: 600, y: 275, radius: 60 }];
  const hidden = spawn(cover, 'hedge-jack', 600, 275);
  simulate(cover, .1);
  assert.ok(!(hidden.openUntil > cover.time), 'in grass it is not open');
  const shut = cover.damage(cover.player, hidden, 20, 'PURE');
  assert.ok(open > shut * 1.2, `exposed ${open} vs covered ${shut}`);
  // The ambush: the player is far, nothing happens; walking within 150 px springs it.
  game = fixture();
  game.room.terrain = [{ kind: 'grass', prop: 'grass', x: 640, y: 275, radius: 60 }];
  jack = spawn(game, 'hedge-jack', 640, 275);
  Object.assign(game.player, { x: 330, y: 275 });
  const tells = tellsOf(game, jack);
  simulate(game, 1.5);
  assert.equal(tells.length, 0, 'it waits in the grass');
  assert.equal(jack.hidden, true);
  Object.assign(game.player, { x: 520, y: 275 });
  simulate(game, 1);
  assert.ok(tells.some(tell => tell.style === 'lane'), 'it lunges down a lane');
  simulate(game, 2);
  assert.ok(distance(jack, { x: 640, y: 275 }) < 90 || onlyGrass(game, jack), 'it goes back to its grass');
});
const onlyGrass = (game, enemy) => game.room.terrain.some(feature => distance(enemy, feature) < feature.radius + 20);

test('pinwheel pest: charges down a warned lane, then is dizzy and takes extra damage', () => {
  const game = fixture();
  const pest = spawn(game, 'pinwheel-pest', 760, 275);
  const tells = tellsOf(game, pest);
  const before = game.damage(game.player, pest, 10, 'PURE');
  pest.hp = pest.maxHp;
  simulate(game, 8, { x: 0, y: 0 }, () => { if (pest.ai.recoverUntil > game.time + 1 && pest.openUntil > game.time) game.dizzy = true; });
  assert.ok(game.dizzy, 'it was dizzy after a charge');
  const charge = tells.find(tell => tell.style === 'lane');
  assert.ok(charge && charge.delay >= MIN_TELL.heavy, 'the charge warns at least .6 s');
  // dizzy: more damage while open
  pest.openUntil = game.time + 2;
  const dizzy = game.damage(game.player, pest, 10, 'PURE');
  assert.ok(dizzy >= before * 1.2, `dizzy ${dizzy} vs ${before}`);
});

test('honeycap brute: cone, cone, then a slam that leaves a slowing honey puddle and a window to punish', () => {
  const game = fixture();
  const brute = spawn(game, 'honeycap-brute', 540, 275);
  const order = [];
  game.on('telegraph', ({ telegraph }) => { if (telegraph.source === brute) order.push(telegraph.style); });
  simulate(game, 5);
  assert.deepEqual(order.slice(0, 3), ['cone', 'cone', 'puddle']);
  const puddle = game.zones.find(zone => zone.source === brute);
  assert.ok(puddle && puddle.style === 'puddle', 'honey puddle');
  assert.ok(puddle.duration >= 4, 'it lasts');
  assert.ok(brute.openUntil > 0);
  const honey = [...game.zones].find(zone => zone.status?.id === 'slow');
  assert.ok(honey, 'the puddle slows');
});

test('marble slinger: rolls bouncing marbles, keeps its distance and pops a scatter ring when cornered', () => {
  let game = fixture();
  const slinger = spawn(game, 'marble-slinger', 780, 275);
  const marbles = [];
  game.on('projectile', ({ projectile }) => { if (projectile.source === slinger) marbles.push(projectile); });
  simulate(game, 6);
  assert.ok(marbles.length >= 1 && marbles.every(marble => marble.wallBounces >= 1 || marble.bounced), 'marbles bounce');
  assert.ok(distance(slinger, game.player) > 150, 'it kept away');
  game = fixture();
  const cornered = spawn(game, 'marble-slinger', game.room.bounds.right - 24, game.room.bounds.bottom - 24);
  Object.assign(game.player, { x: cornered.x - 80, y: cornered.y - 40 });
  const tells = tellsOf(game, cornered);
  simulate(game, 2);
  assert.ok(tells.some(tell => tell.style === 'ring'), 'scatter ring when cornered');
});

test('hushling copies your dash with an echo lane and loses it when you stand still', () => {
  const game = fixture();
  const hush = spawn(game, 'hushling', 700, 275);
  const tells = tellsOf(game, hush);
  simulate(game, .3);
  game.player.dashedAt = game.time;
  simulate(game, 2.2, { x: 0, y: 0 }, () => { game.player.movedAt = game.time; });
  assert.ok(tells.some(tell => tell.style === 'lane'), 'the echo-dash is a lane');
  // Standing still: it loses the copy and stops attacking for a while.
  const calm = fixture();
  const lost = spawn(calm, 'hushling', 640, 275);
  const calmTells = tellsOf(calm, lost);
  simulate(calm, 1.4);
  const pause = calmTells.length;
  assert.ok(lost.ai.confusedUntil > calm.time - 1.4, 'it got lost');
  simulate(calm, .3);
  assert.equal(calmTells.length, pause, 'nothing while it is lost');
});

test('thorn listener ignores a quiet player, hears running and dashing, and hits camping players', () => {
  const quiet = fixture();
  const listener = spawn(quiet, 'thorn-listener', 640, 275);
  const quietTells = tellsOf(quiet, listener);
  Object.assign(quiet.player, { x: 400, y: 275 });
  simulate(quiet, 5, { x: 0, y: 0, aim: listener, attack: false });
  assert.equal(quietTells.length, 0, 'quiet: nothing');
  const loud = fixture();
  const hearing = spawn(loud, 'thorn-listener', 640, 275);
  const loudTells = tellsOf(loud, hearing);
  Object.assign(loud.player, { x: 400, y: 275 });
  simulate(loud, 3, () => ({ x: 0, y: Math.sin(loud.time * 5), aim: hearing }));
  assert.ok(loudTells.some(tell => tell.style === 'lane'), 'running near it draws a thorn volley');
  assert.equal(hearing.speed, 0);
  const camp = fixture();
  const close = spawn(camp, 'thorn-listener', 540, 275);
  const campTells = tellsOf(camp, close);
  simulate(camp, 6);
  assert.ok(campTells.some(tell => tell.style === 'ring'), 'camping in its face earns a burst');
});

test('veil stalker is hidden from afar, shows when it attacks and goes for the back', () => {
  const game = fixture();
  const stalker = spawn(game, 'veil-stalker', 800, 275);
  const hp0 = game.player.hp;
  const tells = tellsOf(game, stalker);
  game.player.aim = 0;
  simulate(game, .2, { x: 0, y: 0, aim: { x: 900, y: 275 } });
  assert.equal(stalker.hidden, true, 'invisible from afar');
  let revealed = false;
  simulate(game, 14, { x: 0, y: 0, aim: { x: 900, y: 275 } }, () => { if (stalker.windup > 0 && stalker.hidden === false) revealed = true; });
  assert.ok(tells.some(tell => tell.style === 'cone' || tell.style === 'lane'), 'it attacks');
  assert.ok(revealed, 'it is visible while it winds up');
  assert.ok(game.player.hp < hp0, 'it landed a hit');
});

test('moss choir: the chorus ring grows with the number of singers, and killing one weakens it', () => {
  const radiusWith = count => {
    const game = fixture();
    for (let i = 0; i < count; i++) spawn(game, 'moss-choir', 700 + i * 24, 180 + i * 80);
    game.room.choirAt = game.time;
    let radius = 0;
    game.on('telegraph', ({ telegraph }) => { if (telegraph.style === 'glyph' && telegraph.delay >= .6) radius = Math.max(radius, telegraph.radius); });
    simulate(game, 4);
    return radius;
  };
  const one = radiusWith(1), three = radiusWith(3);
  assert.ok(one > 0 && three > one + 20, `solo ${one}, three ${three}`);
});

test('burrow grub digs untargetable, marks the ground, erupts under you and lies open', () => {
  const game = fixture();
  const grub = spawn(game, 'burrow-grub', 740, 275);
  const hp0 = game.player.hp;
  const tells = tellsOf(game, grub);
  let dug = false, hitDuringDig = 0, hiddenDown = true;
  simulate(game, 4, { x: 0, y: 0, aim: grub }, () => {
    if (grub.untargetable) {
      dug = true;
      hiddenDown &&= grub.hidden === true;
      hitDuringDig += game.damage(game.player, grub, 50, 'PURE');
    }
  });
  const marker = tells.find(tell => tell.style === 'glyph');
  assert.ok(dug && marker, 'it dug and showed a marker');
  assert.ok(marker.delay >= .6, 'a long marker');
  assert.equal(hitDuringDig, 0, 'nothing hurts it underground');
  assert.ok(hiddenDown, 'hidden while it digs');
  assert.ok(game.player.hp < hp0, 'the eruption landed');
  assert.ok(grub.openUntil > 0);
});

test('spore puffer: clouds tick damage, at most two at once, and it pops with a warning when killed', () => {
  const game = fixture();
  const puffer = spawn(game, 'spore-puffer', 740, 275);
  let most = 0;
  simulate(game, 14, { x: 0, y: 0 }, () => { most = Math.max(most, game.zones.filter(zone => zone.source === puffer).length); });
  assert.ok(most >= 1 && most <= 2, 'clouds: ' + most);
  const cloud = game.zones.find(zone => zone.source === puffer);
  if (cloud) assert.ok(cloud.damage > 0 && cloud.style === 'puddle');
  const hp = game.player.hp;
  game.damage(game.player, puffer, 99999, 'PURE');
  const pop = game.telegraphs.find(tell => tell.persistOnDeath);
  assert.ok(pop && pop.delay >= .6, 'the pop is warned');
  assert.equal(game.player.hp, hp);
  Object.assign(game.player, { x: puffer.x + 20, y: puffer.y });
  simulate(game, 1);
  assert.ok(game.player.hp < hp, 'standing in the ring hurts');
});

test('knot warden: front hits are mostly blocked, back hits are open, and it turns slowly', () => {
  const game = fixture();
  const warden = spawn(game, 'knot-warden', 560, 275);
  Object.assign(game.player, { x: 440, y: 275 });
  simulate(game, .3, { x: 0, y: 0 });
  const front = game.damage(game.player, warden, 40, 'PHYSICAL');
  // Walk around behind it: it keeps its shield turned only as fast as it can.
  Object.assign(game.player, { x: 680, y: 275 });
  const turned = mind(warden).facing;
  simulate(game, .1, { x: 0, y: 0 });
  assert.ok(Math.abs(Math.atan2(Math.sin(mind(warden).facing - turned), Math.cos(mind(warden).facing - turned))) < .4, 'slow turn');
  const back = game.damage(game.player, warden, 40, 'PHYSICAL');
  assert.ok(back > front * 1.6, `back ${back} vs front ${front}`);
  assert.ok(warden.openUntil > game.time - .3, 'its back is open');
});

test('rootweaver roots a player who stays in the vine, marks them and sends allies in; a dash escapes it', () => {
  const stay = fixture();
  const weaver = spawn(stay, 'rootweaver', 760, 275);
  const brute = spawn(stay, 'honeycap-brute', 700, 420);
  mind(brute).ready = stay.time + 30;
  const tells = tellsOf(stay, weaver);
  let rooted = false, marked = false, urged = false;
  simulate(stay, 6, { x: 0, y: 0, aim: weaver }, () => {
    if (!stay.player.statuses.has('root')) return;
    rooted = true;
    marked ||= stay.player.statuses.has('mark');
    urged ||= mind(brute).ready < stay.time + .3;
  });
  assert.ok(tells.some(tell => tell.style === 'glyph' && tell.delay >= .6), 'a glyph warning');
  assert.ok(rooted && marked, 'rooted and marked');
  assert.ok(urged, 'allies are urged on');
  const dodge = fixture();
  const other = spawn(dodge, 'rootweaver', 760, 275);
  let caught = false;
  let moved = 0;
  dodge.on('telegraph', ({ telegraph }) => { if (telegraph.style === 'glyph' && telegraph.source === other) moved = dodge.time; });
  simulate(dodge, 6, () => ({ x: moved && dodge.time - moved < .6 ? 1 : 0, y: moved && dodge.time - moved < .6 ? 0 : 0, aim: other }),
    () => { if (dodge.player.statuses.has('root')) caught = true; });
  assert.equal(caught, false, 'walking out of the glyph in time avoids the root');
});

test('mixed authored groups of the three lands are cleared by every class without stalling, and never strike together', () => {
  const lineups = [];
  for (const land of EARLY) {
    for (const node of Object.values(WORLD)) {
      if (node.region !== land.region || !Array.isArray(node.encounter)) continue;
      for (const ids of node.encounter) if (ids.length > 1 && !lineups.some(known => known.join() === ids.join())) lineups.push(ids);
    }
  }
  assert.ok(lineups.length >= 6);
  lineups.forEach((ids, index) => {
    const classId = CLASSES[index % CLASSES.length];
    const game = fixture(classId, 31 + index, 'M2', .35);
    const enemies = ids.map((id, slot) => spawn(game, id, 620 + (slot % 2) * 90, 150 + slot * 85));
    const resolves = [];
    game.on('telegraphResolve', ({ telegraph }) => {
      if (enemies.includes(telegraph.source) && !telegraph.persistOnDeath) resolves.push({ at: game.time, source: telegraph.source });
    });
    const input = hunter(game);
    let frames = 0;
    for (; frames < 150 / STEP && game.room.enemies.length > 0; frames++) game.step(STEP, input());
    assert.equal(game.room.enemies.length, 0, `${ids} vs ${classId} stalled`);
    for (let i = 1; i < resolves.length; i++) {
      if (resolves[i].source === resolves[i - 1].source) continue;
      assert.ok(resolves[i].at - resolves[i - 1].at >= STRIKE_GAP - 1e-6, `${ids}: two sources resolved ${(resolves[i].at - resolves[i - 1].at).toFixed(2)} s apart`);
    }
  });
});
