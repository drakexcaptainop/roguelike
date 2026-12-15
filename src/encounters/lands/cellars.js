// Bone Cellars (danger 4, what was burned). Basic hit 22% of a hero. Every attack warns first with the shape named
// in `definition.attacks`; a stagger cancels it. Burning ground is always visible and lasts about three seconds.
//
// ash-crawler (skirmisher, fragile). Everywhere it runs it drops ash that burns for 3 s (at most six patches each).
//   Crawlers orbit you at different radii and in different directions, so their trails weave a fence around you.
//   Pounce (lane, .45 s) is a straight rush; ash-trail (trail lane, .45 s) is a longer rush that passes beside you
//   and cuts the trail across your escape. Beat it: leave through a gap in the trails, kill the crawler between
//   runs, and never fight inside the ash.
// kiln-thrall (zoner). A burning aura that grows from 56 px when healthy to 126 px when nearly dead (`enemy.auraRadius`);
//   anyone inside takes heat every .8 s. Burn-ring (ring, .8 s) when you are close; hot-brick (glyph, .9 s, then
//   the brick lands after a second warning ring) from range. Healthy, it keeps its distance and throws; hurt, it
//   charges. Beat it: fight at range early, finish it fast, never stand in the aura.
// cinder-sentinel (sentry, rooted). Never moves. Cinder-lane (.6 s) is a single fast lane with burn; cinder-sweep
//   (heavy, .7 s then four more lanes .45 s apart) rotates across the room starting beside you, every third
//   attack or when you stand still. After a sweep its core is exposed for 1.4 s (+25% damage). Beat it: run
//   against the sweep direction through the gap between lanes, then punish the open core.
// bone-furnace (bruiser, heavy). A slow giant. Every few seconds, when you are not close, it stops to stoke itself with
//   nearby bones (kiln shelves and heaps; ten seconds apart without any): it heals a little and gains heat (up to
//   three: +12% damage, +8% speed each, cooling every 8 s). Ember-swing (cone, .65 s) burns; stomp (ring, .8 s)
//   lights six patches of floor inside the ring. After every stomp it is stuck for 1.5 s and takes +25%. Beat it:
//   dash out of the stomp ring, hit it during the long recovery, and stop it stoking.
import { bestiary } from '../legacy.js';
import { direction, distance } from '../../engine/math.js';
import { pounce, swipe } from '../behaviors.js';
import { circlePlayer, circleAndCommit, mind, offset, retreatToRange, scheduleCommit, steer } from '../awareness.js';
import { canStart, glyph, hazard, lane, ring, rush, throwBomb, trail, windup } from '../combat.js';
import { isRetreating, requestAttack, retreatCheck } from '../squad.js';
import { reworked, rosterEnemy } from './kit.js';
import { behavior, lead, sees, word } from './lagoon.js';

const land = 'cellars';
const old = id => bestiary.find(enemy => enemy.id === id);
const FIRE = '#ff8b43';
// A rush hurts a little after its warning ends, while it travels: the squad books that time too.
const RUSH = .15;

// ---- ash-crawler ---------------------------------------------------------------------------------------------
function crawlerWatch({ game, enemy }) {
  const ai = mind(enemy);
  if (!ai.awake || game.time < game.room.enteredAt + .8) return;
  const last = ai.lastAsh ??= { x: enemy.x, y: enemy.y };
  if (distance(last, enemy) < 28) return;
  ai.lastAsh = { x: enemy.x, y: enemy.y };
  if (game.zones.filter(zone => zone.source === enemy).length >= 6) return;
  hazard(game, enemy, enemy, { radius: 21, duration: 3.2, interval: .5, damage: enemy.damage * .15, type: 'MAGICAL', style: 'trail',
    color: FIRE, status: { id: 'burn', duration: 1.2, power: 1.8 } });
}

function crawlerScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 240, 1.2);
  const gap = distance(enemy, player);
  if (canStart(game, enemy) && sees(game, enemy, 220) && gap < 200 && circleAndCommit(game, enemy, player, 0, 120) &&
      requestAttack(game, enemy, .45 + RUSH)) {
    scheduleCommit(game, enemy, 1.5);
    ai.turn++;
    if (ai.turn % 3 === 0) {
      // Runs past the side of the player and leaves the trail across their escape.
      const angle = direction(enemy, player) + ai.side * .5;
      enemy.aim = angle;
      return windup(game, enemy, trail(enemy, angle, 220, 28), .45, () =>
        rush(game, enemy, angle, 220, enemy.radius * .9, enemy.damage * .8, { missStagger: false,
          onFinish() { ai.recoverUntil = game.time + .5; } }), { color: FIRE });
    }
    return pounce(game, enemy, { length: 150, delay: .45 });
  }
  // Weave: every crawler orbits at its own radius and direction, so the trails cross.
  const radius = 105 + (enemy.entityId % 3) * 24;
  const theta = direction(player, enemy) + ai.side * .55;
  steer(game, enemy, offset(player, theta, radius), dt, 1.15);
}

// ---- kiln-thrall ---------------------------------------------------------------------------------------------
function thrallWatch({ game, enemy, player }) {
  const ai = mind(enemy);
  const reach = 56 + (1 - enemy.hp / enemy.maxHp) * 70;
  enemy.auraRadius = reach;
  if (!ai.awake || game.time < (ai.auraAt ?? 0) || distance(enemy, player) > reach + player.radius ||
      player.untargetable || !game.lineOfSight(enemy, player)) return;
  ai.auraAt = game.time + .8;
  game.damage(enemy, player, enemy.damage * .22, 'MAGICAL', { secondary: true, periodic: true });
}

function thrallScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const gap = distance(enemy, player);
  const healthy = enemy.hp > enemy.maxHp * .6;
  if (canStart(game, enemy, true) && sees(game, enemy, 300)) {
    if (gap < 100 && requestAttack(game, enemy, .8)) {
      return windup(game, enemy, ring(enemy, 90), .8, () => game.burst(enemy, enemy, { radius: 90, damage: enemy.damage * 1.25,
        type: 'MAGICAL', status: { id: 'burn', duration: 2, power: 2.4 } }), { magical: true, heavy: true, color: '#ff7a3d', recovery: .6 });
    }
    if (gap >= 100 && requestAttack(game, enemy, .9)) {
      const point = game.limitTarget(enemy, lead(player, .45), 300);
      ai.turn++;
      return windup(game, enemy, glyph(point, 33), .9, () => throwBomb(game, enemy, point, { burn: true }),
        { magical: true, heavy: true, color: '#ff7a3d' });
    }
  }
  if (healthy && gap < enemy.auraRadius + 70) return void retreatToRange(game, enemy, player, dt, enemy.auraRadius + 110, .9);
  if (!healthy && gap > 80) return steer(game, enemy, player, dt, 1.05);
  if (gap > 190) steer(game, enemy, player, dt, .8);
  else circlePlayer(game, enemy, player, dt, enemy.auraRadius + 90);
}

// ---- cinder-sentinel -----------------------------------------------------------------------------------------
const SENTINEL = { length: 330, width: 26 };
const cinders = (game, enemy, angle) => game.thrust(enemy, angle, { range: SENTINEL.length, width: SENTINEL.width,
  damage: enemy.damage, type: 'MAGICAL', status: { id: 'burn', duration: 1.4, power: 1.4 } });

function cinderLane(game, enemy, player) {
  const angle = direction(enemy, lead(player, .2));
  enemy.aim = angle;
  windup(game, enemy, lane(enemy, angle, SENTINEL.length, SENTINEL.width), .6, () => cinders(game, enemy, angle),
    { magical: true, color: '#ffb27a', recovery: .5 });
}

function cinderSweep(game, enemy, player) {
  const ai = mind(enemy);
  const dir = ai.side;
  const base = direction(enemy, player) - dir * .55;
  const step = index => {
    const angle = base + dir * index * .35;
    enemy.aim = angle;
    const last = index === 3;
    windup(game, enemy, trail({ x: enemy.x, y: enemy.y }, angle, SENTINEL.length, SENTINEL.width), index ? .45 : .7, () => {
      cinders(game, enemy, angle);
      if (enemy.hp <= 0) return;
      if (!last) return step(index + 1);
      enemy.openUntil = game.time + 1.4;
      ai.recoverUntil = game.time + 1.2;
      word(game, enemy, 'CORE OPEN', '#ffd9a0');
    }, { magical: true, heavy: !index, color: '#ff9a4d', recovery: last ? 1.2 : .1 });
  };
  step(0);
}

function sentinelScript({ game, enemy, player }) {
  const ai = mind(enemy);
  if (!canStart(game, enemy, true) || !sees(game, enemy, 330)) return;
  const still = game.time - (player.movedAt ?? game.room.enteredAt) > .65;
  const sweep = ai.turn % 3 === 2 || (still && ai.turn % 3 === 1);
  if (!requestAttack(game, enemy, sweep ? .7 : .6)) return;
  ai.turn++;
  if (sweep) cinderSweep(game, enemy, player);
  else cinderLane(game, enemy, player);
}

// ---- bone-furnace --------------------------------------------------------------------------------------------
const BONES = new Set(['ash-heap', 'ossuary-shelf', 'bone-arch']);

function furnaceWatch({ game, enemy }) {
  const ai = mind(enemy);
  ai.heat ??= 0;
  ai.heatMult ??= 1;
  if (ai.heat > 0 && game.time >= (ai.coolAt ?? Infinity)) {
    ai.heat--;
    ai.coolAt = game.time + 8;
  }
  enemy.heat = ai.heat;
  const mult = 1 + .12 * ai.heat;
  enemy.damage *= mult / ai.heatMult;
  ai.heatMult = mult;
  if (ai.heat > 0) game.applyStatus(enemy, 'haste', .3, { source: enemy, power: .08 * ai.heat });
}

function stoke(game, enemy) {
  const ai = mind(enemy);
  const bones = (game.room.terrain ?? []).some(feature => BONES.has(feature.prop) &&
    distance(enemy, { x: feature.x ?? (feature.left + feature.right) / 2, y: feature.y ?? (feature.top + feature.bottom) / 2 }) < 240);
  ai.stokeAt = game.time + (bones ? 6 : 10);
  if (ai.heat >= 3) return false;
  ai.heat++;
  ai.coolAt = game.time + 8;
  if (bones) game.heal(enemy, enemy.maxHp * .03);
  ai.recoverUntil = game.time + .9;
  enemy.openUntil = game.time + .9;
  game.effect('burst', { x: enemy.x, y: enemy.y, radius: 46, color: '#ffb066' });
  word(game, enemy, bones ? 'STOKES' : 'FLARES', '#ffb066');
  return true;
}

function stomp(game, enemy) {
  windup(game, enemy, ring(enemy, 120), .8, () => {
    game.burst(enemy, enemy, { radius: 120, damage: enemy.damage, type: 'PHYSICAL' });
    for (let i = 0; i < 6; i++) {
      hazard(game, enemy, offset(enemy, i * Math.PI / 3 + .3, 80), { radius: 34, duration: 3, interval: .5, damage: enemy.damage * .1,
        type: 'MAGICAL', style: 'puddle', color: FIRE, status: { id: 'burn', duration: 1.2, power: 2 } });
    }
    enemy.openUntil = game.time + 1.5;
    word(game, enemy, 'OPEN', '#ffd9a0');
  }, { heavy: true, color: FIRE, recovery: 1.5 });
}

function furnaceScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const gap = distance(enemy, player);
  const reach = enemy.definition.reach;
  if (canStart(game, enemy) && sees(game, enemy, reach + 20) && gap <= reach + player.radius) {
    const dashed = game.time - (player.dashedAt ?? -Infinity) < .6;
    if (requestAttack(game, enemy, .8)) {
      const angle = direction(enemy, player);
      enemy.aim = angle;
      ai.turn++;
      if (dashed || ai.turn % 3 === 0) return stomp(game, enemy);
      return swipe(game, enemy, angle, reach, .85, .65, { color: FIRE, status: { id: 'burn', duration: 1.5, power: 1.6 } });
    }
  }
  if (canStart(game, enemy) && gap > 140 && game.time >= (ai.stokeAt ??= game.time + 3) && stoke(game, enemy)) return;
  if (gap > reach * .8) steer(game, enemy, player, dt, .85);
  else circlePlayer(game, enemy, player, dt, reach * .9);
}

export const enemies = [
  reworked(land, old('ash-crawler'), { role: 'skirmisher', reach: 64, behavior: 'cellars-ash-crawler',
    attacks: [{ id: 'pounce', telegraph: .45, shape: 'lane' }, { id: 'ash-trail', telegraph: .45, shape: 'trail' }],
    weakness: 'Fragile: catch it between trails.', death: 'ash-puff' }),
  reworked(land, old('kiln-thrall'), { role: 'zoner', reach: 86, behavior: 'cellars-kiln-thrall',
    attacks: [{ id: 'burn-ring', telegraph: .8, shape: 'ring', heavy: true }, { id: 'hot-brick', telegraph: .9, shape: 'glyph', heavy: true }],
    weakness: 'Its aura shrinks when healthy: fight it at range early.', death: 'cinder-burst' }),
  rosterEnemy(land, { id: 'cinder-sentinel', name: 'Cinder Sentinel', role: 'sentry', hp: 170, speed: 0, radius: 21, armor: 16, resist: 14,
    color: '#ff9a4d', range: 330, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'cinder-lane', telegraph: .6, shape: 'lane' }, { id: 'cinder-sweep', telegraph: .7, shape: 'trail', heavy: true }],
    weakness: 'Its core is open for 1.4 s after a sweep: break it then.', death: 'kiln-crack' }),
  rosterEnemy(land, { id: 'bone-furnace', name: 'Bone Furnace', role: 'bruiser', hp: 280, speed: 60, radius: 27, armor: 20, resist: 16,
    color: '#e8d8b8', reach: 110, heavy: true, poise: 70,
    attacks: [{ id: 'stomp', telegraph: .8, shape: 'ring', heavy: true }, { id: 'ember-swing', telegraph: .65, shape: 'cone', heavy: true }],
    weakness: 'A long recovery after each stomp: punish it; stop it stoking.', death: 'bone-collapse' })
];
export const behaviors = [
  behavior('cellars-ash-crawler', crawlerScript, crawlerWatch),
  behavior('cellars-kiln-thrall', thrallScript, thrallWatch),
  behavior('cinder-sentinel', sentinelScript),
  behavior('bone-furnace', furnaceScript, furnaceWatch)
];
