// Marmalade Meadows (danger 1): childhood, too bright and friendly and strange. Basic hit about 12% of a hero.
//
// HEDGE JACK (skirmisher). Waits hidden in the grass. When you pass within about 150 px it springs out in a
//   warned lunge lane (.45 s), then dives back into cover for two seconds. Close up it snaps with a short cone
//   (.4 s). It never stalls a room: three and a half seconds after waking it hunts you in the open.
//   Reacts to: you passing its grass (ambush), and being hit (it runs for cover at once).
//   Beat it: sidestep the lane, then hit it. It takes +25% damage whenever it stands outside grass.
// PINWHEEL PEST (charger). Circles, then spins up and charges in a straight, warned lane (.65 s). After the
//   charge it is dizzy for 1.5 s and takes +25% damage. Up close it uses a spin ring (.5 s) instead.
//   Reacts to: standing still (it commits to the charge sooner) and dashing near it (it spins).
//   Beat it: step out of the lane, then punish the dizzy pest; do not dash into its spin ring.
// HONEYCAP BRUTE (bruiser). Slow, sticky three-step combo: two warned cone swings (each slows you), then a
//   slam (.8 s, ring) that leaves a honey puddle slowing anyone in it for five seconds. Each step is warned
//   when the one before lands, and walking out of reach whiffs the rest. After the slam it is stuck for 1.4 s
//   and takes +25% damage. Reacts to: you being slowed (it walks faster and swings from further away).
//   Beat it: stay out of the honey, back off the first swing, then hit it after the slam.
// MARBLE SLINGER (ranged). Keeps its distance and rolls a slow marble down a warned lane (.45 s) that bounces
//   twice off the walls. If you get close or pin it against a wall it pops a scatter ring (.55 s) that shoves
//   you off and then runs away. Reacts to: distance (kites) and corners (panics).
//   Beat it: walk the marble's path out of your way, then close in; it is fragile (low armor).
import { direction, distance } from '../../engine/math.js';
import { onTerrain } from '../../world/terrain.js';
import { circleAndCommit, hideAndAmbush, leadingAim, mind, nearestCover, offset, playerHabit, retreatToRange, scheduleCommit, steer, strafe } from '../awareness.js';
import { bounceShot, canStart, chain, cone, hazard, lane, puddle, ring, rush, tellColor, windup } from '../combat.js';
import { flankPoint, isRetreating, rangedPoint, releaseAttack, requestAttack, retreatCheck, squadOf, STRIKE_GAP } from '../squad.js';
import { swipe, update } from '../behaviors.js';
import { rosterEnemy } from './kit.js';

const land = 'meadows';
export const enemies = [
  rosterEnemy(land, { id: 'hedge-jack', name: 'Hedge Jack', role: 'skirmisher', hp: 118, speed: 150, radius: 16, armor: 5, resist: 3,
    color: '#8fd16a', reach: 72, hides: true, spawnTag: 'grass', cooldown: 1.7,
    attacks: [{ id: 'lunge', telegraph: .45, shape: 'lane' }, { id: 'snap', telegraph: .4, shape: 'cone' }],
    weakness: 'Takes extra damage while caught out of the grass.', death: 'leaf-pop' }),
  rosterEnemy(land, { id: 'pinwheel-pest', name: 'Pinwheel Pest', role: 'charger', hp: 128, speed: 120, radius: 17, armor: 8, resist: 3,
    color: '#ff8fb8', reach: 70, cooldown: 1.6,
    attacks: [{ id: 'charge', telegraph: .65, shape: 'lane', heavy: true }, { id: 'spin', telegraph: .5, shape: 'ring' }],
    weakness: 'Dizzy after a charge: hit it then.', death: 'confetti' }),
  rosterEnemy(land, { id: 'honeycap-brute', name: 'Honeycap Brute', role: 'bruiser', hp: 200, speed: 72, radius: 24, armor: 12, resist: 12,
    color: '#f2b84b', reach: 96, heavy: true, poise: 44, cooldown: 1.8,
    attacks: [{ id: 'sticky-combo', telegraph: .5, shape: 'cone' }, { id: 'honey-slam', telegraph: .8, shape: 'puddle', heavy: true }],
    weakness: 'Slow to recover: punish after the slam.', death: 'honey-splat' }),
  rosterEnemy(land, { id: 'marble-slinger', name: 'Marble Slinger', role: 'ranged', hp: 100, speed: 105, radius: 15, armor: 3, resist: 8,
    color: '#7fb6ff', range: 300, spawnTag: 'far', cooldown: 1.8,
    attacks: [{ id: 'marble-roll', telegraph: .45, shape: 'lane' }, { id: 'scatter', telegraph: .55, shape: 'ring' }],
    weakness: 'Fragile; close in and it panics.', death: 'marbles' })
];

// A fresh squad grant for this attack: an old one (from an attack that was staggered away) would hide its real strike time.
// Strikes land on whole simulation steps, so the squad's spacing gets a small margin.
const ask = (game, enemy, delay) => {
  releaseAttack(game, enemy);
  const at = game.time + delay;
  if (squadOf(game).grants.some(grant => grant.enemy !== enemy && Math.abs(grant.at - at) < STRIKE_GAP + .03)) return false;
  return requestAttack(game, enemy, delay);
};
const sees = (game, enemy, player, range = Infinity) =>
  distance(enemy, player) <= range && !player.hidden && game.lineOfSight(enemy, player);
const colorOf = enemy => tellColor(enemy.definition.type);
const word = (game, enemy, label, color = '#fff0af') =>
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label, color });
// Open for `seconds`: the enemy takes +25% damage (enemyDefense in behaviors.js reads openUntil).
const open = (game, enemy, seconds) => { enemy.openUntil = Math.max(enemy.openUntil ?? 0, game.time + seconds); };

// A combo strikes three times and keeps its squad grant the whole way: before each step the grant is moved to
// that step's strike time, so nobody else is cleared to land an attack beside it.
function nextStep(game, enemy, delay) {
  const grant = squadOf(game).grants.find(entry => entry.enemy === enemy);
  if (grant) { grant.at = game.time + delay; grant.until = grant.at + 1.6; }
}

// A later step's warning is stretched (never shortened) until no other attack resolves within STRIKE_GAP of it.
function spaced(game, enemy, base) {
  let delay = base;
  for (let pass = 0; pass < 4; pass++) {
    const clash = squadOf(game).grants.find(grant => grant.enemy !== enemy && Math.abs(grant.at - (game.time + delay)) < STRIKE_GAP + .03);
    if (!clash) break;
    delay = clash.at + STRIKE_GAP + .04 - game.time;
  }
  return delay;
}

// A warned straight dash. The lane shows exactly where the body travels; `onFinish` runs when it stops.
function dash(game, enemy, player, { length, delay, damage = enemy.damage, heavy = false, wallStun = false, onFinish }) {
  const angle = leadingAim(enemy, player, 900);
  enemy.aim = angle;
  const half = enemy.radius * .9 + (player.radius ?? 13);
  windup(game, enemy, lane(enemy, angle, length + enemy.radius, half * 2), delay, () => {
    releaseAttack(game, enemy);
    rush(game, enemy, angle, length, enemy.radius * .9, damage, { wallStun, missStagger: false, onFinish });
  }, { color: colorOf(enemy), heavy, recovery: .3 });
}

function hedgeJack({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  const grass = onTerrain(game.room, enemy, 'grass');
  if (!grass && !ai.action) {
    open(game, enemy, .3);
    if (game.time >= (ai.exposedWord ?? 0)) { ai.exposedWord = game.time + 3; word(game, enemy, 'EXPOSED', '#d6f59a'); }
  }
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 260, 1.1);
  const cover = nearestCover(game, enemy);
  if (enemy.hitFlash > 0 && !grass && cover) ai.fleeUntil = Math.max(ai.fleeUntil ?? 0, game.time + 1.4);
  if (game.time < (ai.fleeUntil ?? 0)) {
    if (cover && !grass) return void steer(game, enemy, cover, dt, 1.35);
    if (!cover) return void retreatToRange(game, enemy, player, dt, 230, 1.2);
  }
  const gap = distance(enemy, player);
  ai.huntAt ??= game.time + 3.5;
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + 6) && ask(game, enemy, .4)) {
    enemy.aim = direction(enemy, player);
    return swipe(game, enemy, enemy.aim, reach, .85, .4, { damage: enemy.damage * .85, color: colorOf(enemy),
      after() { releaseAttack(game, enemy); ai.fleeUntil = game.time + 1.2; ai.huntAt = game.time + 2.5; } });
  }
  const hiding = cover && game.time < ai.huntAt;
  if (hiding) {
    const state = hideAndAmbush(game, enemy, player, dt, 150);
    if (state === 'ambush' && canStart(game, enemy) && sees(game, enemy, player) && ask(game, enemy, .45)) {
      return dash(game, enemy, player, { length: 190, delay: .45, damage: enemy.damage * 1.1, onFinish() {
        ai.fleeUntil = game.time + 2; ai.huntAt = game.time + 3; ai.recoverUntil = game.time + .35;
      } });
    }
    return;
  }
  // Hunting in the open: lunge from a short distance, otherwise come in from the flank.
  if (canStart(game, enemy) && sees(game, enemy, player, 215) && gap > reach && ask(game, enemy, .45)) {
    return dash(game, enemy, player, { length: Math.min(200, gap + 40), delay: .45, damage: enemy.damage * 1.1, onFinish() {
      ai.fleeUntil = cover ? game.time + 1.6 : 0; ai.huntAt = game.time + 3; ai.recoverUntil = game.time + .35;
    } });
  }
  steer(game, enemy, canStart(game, enemy) ? flankPoint(game, enemy, player, reach * 1.1) : offset(player, direction(player, enemy), 190), dt);
}

function pinwheel({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  const gap = distance(enemy, player);
  const habit = playerHabit(game, player);
  if (habit === 'still') ai.commitAt = Math.min(ai.commitAt ?? Infinity, game.time);
  if (!canStart(game, enemy)) return void strafe(game, enemy, player, dt, 210);
  const close = gap <= reach + player.radius + 22;
  if (sees(game, enemy, player) && (close || (habit === 'dash' && gap < 130)) && ask(game, enemy, .5)) {
    return windup(game, enemy, ring(enemy, reach + 16), .5, () => {
      releaseAttack(game, enemy);
      game.burst(enemy, enemy, { radius: reach + 16, damage: enemy.damage * .9, type: enemy.definition.type });
      scheduleCommit(game, enemy, 1.1);
    }, { color: colorOf(enemy), recovery: .5 });
  }
  if (circleAndCommit(game, enemy, player, dt, 215, { baitUntil: 1.1 }) && sees(game, enemy, player, 340) && gap > reach &&
      ask(game, enemy, .65)) {
    return dash(game, enemy, player, { length: Math.max(200, Math.min(330, gap + 80)), delay: .65, damage: enemy.damage * 1.3,
      heavy: true, wallStun: false, onFinish() {
        ai.recoverUntil = game.time + 1.5;
        open(game, enemy, 1.5);
        word(game, enemy, 'DIZZY', '#ffd0e4');
        scheduleCommit(game, enemy, 2.4);
      } });
  }
  if (gap > 340) steer(game, enemy, player, dt, .9);
}

const HONEY = { id: 'slow', duration: .7, power: .22 };

function honeycap({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  const gap = distance(enemy, player);
  const stuck = player.statuses?.has('slow');
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + (stuck ? 34 : 18)) && ask(game, enemy, .5)) {
    return combo(game, enemy, player, ai);
  }
  if (canStart(game, enemy)) return void steer(game, enemy, player, dt, stuck ? 1.25 : .85);
  if (gap < reach * 1.6) strafe(game, enemy, player, dt, reach * 1.8, .6);
}

// Three warned steps. Each warning is drawn only when the step before it has landed, from where the brute then stands.
function combo(game, enemy, player, ai) {
  const { reach } = enemy.definition;
  const color = colorOf(enemy);
  let angle = 0;
  const face = () => { angle = direction(enemy, game.quarry()); enemy.aim = angle; return angle; };
  const stepForward = pixels => game.move(enemy, Math.cos(angle) * pixels, Math.sin(angle) * pixels);
  const swing = damage => () => {
    game.arc(enemy, angle, { range: reach, spread: .85, damage: enemy.damage * damage, type: enemy.definition.type, status: HONEY });
    stepForward(16);
  };
  const swingThen = (damage, base) => () => { swing(damage)(); nextStep(game, enemy, spaced(game, enemy, base)); };
  const slamPoint = () => offset(enemy, angle, 50);
  let point = null;
  chain(game, enemy, [
    { get shape() { return cone(enemy, face(), reach, .85); }, delay: .5, color, hit: swingThen(.55, .45) },
    { get shape() { return cone(enemy, face(), reach, .85); }, get delay() { return spaced(game, enemy, .45); }, color,
      hit: swingThen(.55, .8) },
    { get shape() { face(); point = slamPoint(); return puddle(point, 68); }, get delay() { return spaced(game, enemy, .8); },
      heavy: true, color, hit() {
      releaseAttack(game, enemy);
      game.burst(enemy, point, { radius: 68, damage: enemy.damage, type: enemy.definition.type });
      hazard(game, enemy, point, { radius: 60, duration: 5, interval: .5, type: 'PHYSICAL', style: 'puddle', color: '#f2b84b',
        status: { id: 'slow', duration: .7, power: .38 } });
      open(game, enemy, 1.4);
      ai.recoverUntil = game.time + 1.4;
    } }
  ], { recovery: 1.4 });
}

function slinger({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { range } = enemy.definition;
  const gap = distance(enemy, player);
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 280, 1.2);
  const { bounds } = game.room;
  const wall = Math.min(enemy.x - bounds.left, bounds.right - enemy.x, enemy.y - bounds.top, bounds.bottom - enemy.y);
  const cornered = gap < 150 && wall < 60;
  if ((gap < 105 || cornered) && canStart(game, enemy) && ask(game, enemy, .55)) {
    return windup(game, enemy, ring(enemy, 64), .55, () => {
      releaseAttack(game, enemy);
      game.burst(enemy, enemy, { radius: 64, damage: enemy.damage * .85, type: enemy.definition.type });
      if (distance(enemy, game.player) <= 64 + game.player.radius && !game.player.dash) game.knockback(game.player, enemy, 70);
      ai.fleeUntil = game.time + 1.6;
      game.modify(enemy, 'speed', { mult: 1.4, duration: 1.4, source: 'panic' });
    }, { color: colorOf(enemy), recovery: .3 });
  }
  if (game.time < (ai.fleeUntil ?? 0) || gap < 105) {
    const spot = rangedPoint(game, enemy, player, range * .8);
    return void steer(game, enemy, cornered ? spot : offset(enemy, direction(player, enemy), 80), dt, 1.25);
  }
  if (canStart(game, enemy) && sees(game, enemy, player, range) && gap >= 120 && ask(game, enemy, .45)) {
    const angle = leadingAim(enemy, player, 280);
    enemy.aim = angle;
    return windup(game, enemy, lane(enemy, angle, 360, 18), .45, () => {
      releaseAttack(game, enemy);
      bounceShot(game, enemy, angle, { speed: 270, range: 520, bounces: 2, radius: 8, damage: enemy.damage, color: '#7fb6ff' });
    }, { color: colorOf(enemy), recovery: .3 });
  }
  const spot = rangedPoint(game, enemy, player, range * .72);
  if (gap > range * .95) steer(game, enemy, player, dt, .9);
  else if (distance(enemy, spot) > 24) steer(game, enemy, spot, dt, .85);
}

const scripts = { 'hedge-jack': hedgeJack, 'pinwheel-pest': pinwheel, 'honeycap-brute': honeycap, 'marble-slinger': slinger };
export const behaviors = Object.entries(scripts).map(([id, script]) => ({ id, update(ctx) { update(ctx, script); } }));
