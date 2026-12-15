// Whisperwood (danger 2): secrets; the wood listens. Basic hit about 15% of a hero.
//
// HUSHLING (mimic). Every time you use a movement ability (dash, leap, ...) it remembers how far you went and
//   answers about .8 s later with an echo-dash at where you are now: a warned lane (.5 s) as long as your own
//   dash was. Otherwise it nips with a cone (.4 s). Reacts to: your dashes (it copies them) and standing still
//   (it loses the copy: "LOST", wanders for 1.8 s and attacks nothing, then needs 4.5 s before it can be lost again).
//   Beat it: stand still when it is about to copy you, or sidestep the lane, then hit it while the echo fades.
// THORN LISTENER (sentry). Rooted. It only attacks what it hears: running, dashing or casting within about 300 px
//   (it says HEARD first). Heard at range it fires a warned thorn lane (.5 s) that slows; heard up close it
//   bursts a ring (.65 s). Quiet players are safe, except one camping within 110 px for three seconds. Beat it: stop moving, shoot or cast from rest, or approach in
//   short steps and swing while standing still; its armor is high, so use magic.
// VEIL STALKER (flanker). Nearly invisible beyond ~95 px. It circles to your back and strikes with a backstab
//   cone (.4 s, +25% from behind). Attacking shows it for a moment. If you keep facing it, it keeps circling, but
//   after 3.5 s it gives up on stealth and lunges down a warned lane (.5 s). Beat it: face it, or turn the moment
//   you see it reveal; it is fragile and flees once when hurt.
// MOSS CHOIR (support). Singers that stay together. The lead singer (lowest id) sings the chorus: a warned ring at
//   your feet (.7 s) whose size and damage grow with how many singers live (the others tether to the leader, so
//   you see who sings). The rest sing hymn bolts down warned lanes (.5 s). Killing one weakens the chorus;
//   killing the leader hands the song to the next. Beat it: take singers down one at a time, leader first.
import { direction, distance } from '../../engine/math.js';
import { angleBetween, circlePlayer, leadingAim, mind, offset, playerHabit, retreatToRange, steer, strafe } from '../awareness.js';
import { canStart, glyph, lane, ring, rush, tellColor, windup } from '../combat.js';
import { flankPoint, isRetreating, rangedPoint, releaseAttack, requestAttack, retreatCheck, squadOf, STRIKE_GAP } from '../squad.js';
import { swipe, update } from '../behaviors.js';
import { rosterEnemy } from './kit.js';

const land = 'whisperwood';
export const enemies = [
  rosterEnemy(land, { id: 'hushling', name: 'Hushling', role: 'mimic', hp: 130, speed: 130, radius: 16, armor: 6, resist: 12,
    color: '#b9d7e8', reach: 70, cooldown: 1.8,
    attacks: [{ id: 'echo-dash', telegraph: .5, shape: 'lane' }, { id: 'nip', telegraph: .4, shape: 'cone' }],
    weakness: 'Stand still and it loses the copy.', death: 'whisper-fade' }),
  rosterEnemy(land, { id: 'thorn-listener', name: 'Thorn Listener', role: 'sentry', hp: 165, speed: 0, radius: 20, armor: 14, resist: 10,
    color: '#6fa86a', range: 300, melee: false, spawnTag: 'far', cooldown: 2,
    attacks: [{ id: 'thorn-volley', telegraph: .5, shape: 'lane' }, { id: 'thorn-burst', telegraph: .65, shape: 'ring', heavy: true }],
    weakness: 'Only wakes to noise: hit it from quiet.', death: 'thorn-scatter' }),
  rosterEnemy(land, { id: 'veil-stalker', name: 'Veil Stalker', role: 'flanker', hp: 110, speed: 160, radius: 15, armor: 4, resist: 14,
    color: '#c5b8f0', reach: 66, cooldown: 1.7,
    attacks: [{ id: 'backstab', telegraph: .4, shape: 'cone' }, { id: 'veil-lunge', telegraph: .5, shape: 'lane' }],
    weakness: 'Shows itself when it attacks; face it and it circles.', death: 'veil-tear' }),
  rosterEnemy(land, { id: 'moss-choir', name: 'Moss Choir', role: 'support', hp: 85, speed: 90, radius: 14, armor: 2, resist: 18,
    color: '#9bd37a', range: 280, melee: false, spawnTag: 'far', type: 'MAGICAL', cooldown: 2.2,
    attacks: [{ id: 'chorus', telegraph: .7, shape: 'ring', heavy: true }, { id: 'hymn', telegraph: .5, shape: 'lane' }],
    weakness: 'Kill them one at a time: the song weakens.', death: 'moss-puff' })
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
const speed = player => Math.hypot(player.vx ?? 0, player.vy ?? 0);
const regroup = (game, enemy, player, dt) => {
  if (retreatCheck(game, enemy)) return true;
  if (!isRetreating(game, enemy)) return false;
  retreatToRange(game, enemy, player, dt, 260, 1.1);
  return true;
};

function dash(game, enemy, player, { length, delay, damage = enemy.damage, onFinish }) {
  const angle = leadingAim(enemy, player, 900);
  enemy.aim = angle;
  const half = enemy.radius * .9 + (player.radius ?? 13);
  windup(game, enemy, lane(enemy, angle, length + enemy.radius, half * 2), delay, () => {
    releaseAttack(game, enemy);
    rush(game, enemy, angle, length, enemy.radius * .9, damage, { missStagger: false, onFinish });
  }, { color: colorOf(enemy), recovery: .3 });
}

function hushling({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  const real = game.player;
  ai.seenDash ??= real.dashedAt;
  if (real.dashedAt > ai.seenDash) {
    ai.seenDash = real.dashedAt;
    const travel = real.dash ? distance(real.dash.origin, real.dash.landing) : 160;
    if (game.time >= (ai.confusedUntil ?? 0)) ai.echo = { at: game.time + .8, length: Math.max(150, Math.min(280, travel)) };
  }
  if (regroup(game, enemy, player, dt)) return;
  const still = playerHabit(game, player) === 'still';
  if (still && game.time >= (ai.confuseReady ?? 0) && !ai.echo?.started) {
    ai.confusedUntil = game.time + 1.8;
    ai.confuseReady = game.time + 4.5;
    ai.echo = null;
    word(game, enemy, 'LOST', '#d8ecf8');
  }
  if (game.time < (ai.confusedUntil ?? 0)) return void circlePlayer(game, enemy, player, dt, 230);
  const gap = distance(enemy, player);
  if (ai.echo && game.time >= ai.echo.at && canStart(game, enemy) && sees(game, enemy, player, 420) && ask(game, enemy, .5)) {
    const { length } = ai.echo;
    ai.echo.started = true;
    ai.echo = null;
    return dash(game, enemy, player, { length: Math.max(length, Math.min(280, gap + 50)), delay: .5, onFinish() { ai.recoverUntil = game.time + .6; } });
  }
  if (ai.echo && game.time > ai.echo.at + 2.5) ai.echo = null;
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + 6) && ask(game, enemy, .4)) {
    enemy.aim = direction(enemy, player);
    return swipe(game, enemy, enemy.aim, reach, .85, .4, { damage: enemy.damage * .85, color: colorOf(enemy), after() { releaseAttack(game, enemy); } });
  }
  if (canStart(game, enemy)) steer(game, enemy, flankPoint(game, enemy, player, reach * 1.1), dt, .9);
  else strafe(game, enemy, player, dt, 170);
}

// Loud: running, dashing or casting near it.
function noise(game, enemy, player) {
  const gap = distance(enemy, player);
  const real = game.player;
  if (gap <= 300 && speed(player) > 130) return true;
  if (gap <= enemy.definition.range && game.time - real.dashedAt < .5) return true;
  return gap <= 300 && game.time - real.castAt < .4;
}

function listener({ game, enemy, player }) {
  const ai = mind(enemy);
  if (noise(game, enemy, player)) {
    if (game.time >= (ai.heardUntil ?? 0)) word(game, enemy, 'HEARD', '#d8f5c0');
    ai.heardUntil = game.time + .6;
  }
  // Someone camping in its face is heard too: after three seconds within 110 px it bursts, loud or not.
  if (distance(enemy, player) < 110) ai.nearSince ??= game.time; else ai.nearSince = null;
  if (ai.nearSince !== null && game.time - ai.nearSince > 3) ai.heardUntil = Math.max(ai.heardUntil ?? 0, game.time + .3);
  if (game.time >= (ai.heardUntil ?? 0) || !canStart(game, enemy) || !sees(game, enemy, player, enemy.definition.range)) return;
  const gap = distance(enemy, player);
  if (gap < 110 && ask(game, enemy, .65)) {
    return windup(game, enemy, ring(enemy, 96), .65, () => {
      releaseAttack(game, enemy);
      ai.nearSince = game.time;
      game.burst(enemy, enemy, { radius: 96, damage: enemy.damage * 1.1, type: enemy.definition.type });
      if (distance(enemy, game.player) <= 96 + game.player.radius && !game.player.dash) game.knockback(game.player, enemy, 60);
    }, { color: colorOf(enemy), heavy: true, recovery: .5 });
  }
  if (gap >= 80 && ask(game, enemy, .5)) {
    const angle = leadingAim(enemy, player, 440);
    enemy.aim = angle;
    windup(game, enemy, lane(enemy, angle, enemy.definition.range, 18), .5, () => {
      releaseAttack(game, enemy);
      game.fire(enemy, angle, { speed: 440, range: enemy.definition.range, damage: enemy.damage, type: enemy.definition.type,
        color: '#8fd16a', status: { id: 'slow', duration: .8, power: .25 } });
    }, { color: colorOf(enemy), recovery: .4 });
  }
}

function stalker({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  if (regroup(game, enemy, player, dt)) return;
  ai.stalkSince ??= game.time;
  const gap = distance(enemy, player);
  const away = angleBetween(player.aim ?? 0, direction(player, enemy));
  const behind = away > 2.1;
  const facing = away < .9;
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + 28) && (behind || game.time - ai.stalkSince > 3.5) &&
      ask(game, enemy, .4)) {
    enemy.aim = direction(enemy, player);
    return swipe(game, enemy, enemy.aim, reach, .85, .4, { damage: enemy.damage * (behind ? 1.25 : .85), color: colorOf(enemy),
      after() { releaseAttack(game, enemy); ai.stalkSince = game.time + 1.4; ai.fadeUntil = game.time + 1.4; } });
  }
  if (canStart(game, enemy) && game.time - ai.stalkSince > 3.5 && gap > reach + 20 && sees(game, enemy, player, 230) &&
      ask(game, enemy, .5)) {
    return dash(game, enemy, player, { length: Math.min(210, gap + 40), delay: .5, damage: enemy.damage * .9, onFinish() {
      ai.stalkSince = game.time + 1.2; ai.recoverUntil = game.time + .4;
    } });
  }
  if (game.time < (ai.fadeUntil ?? 0) || !canStart(game, enemy)) return void circlePlayer(game, enemy, player, dt, 215, true);
  if (facing && gap < 260) return void circlePlayer(game, enemy, player, dt, 160, true);
  steer(game, enemy, offset(player, (player.aim ?? 0) + Math.PI + ai.side * .35, reach * .9), dt, 1.1);
}

const choirOf = game => game.room.enemies.filter(other => other.hp > 0 && other.definition.id === 'moss-choir')
  .sort((a, b) => a.entityId - b.entityId);

function choir({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { range } = enemy.definition;
  if (regroup(game, enemy, player, dt)) return;
  const singers = choirOf(game);
  const count = singers.length;
  const leader = singers[0];
  const gap = distance(enemy, player);
  game.room.choirAt ??= game.time + 2.5;
  if (enemy === leader && game.time >= game.room.choirAt && canStart(game, enemy, true) && sees(game, enemy, player, range) &&
      ask(game, enemy, .7)) {
    const point = game.limitTarget(enemy, { x: player.x + (player.vx ?? 0) * .3, y: player.y + (player.vy ?? 0) * .3 }, range);
    const radius = 40 + count * 14;
    const damage = enemy.damage * (.5 + .25 * count);
    for (const other of singers) if (other !== enemy) other.tether = enemy;
    word(game, enemy, count > 1 ? `CHORUS x${count}` : 'SOLO', '#c8f5a0');
    return windup(game, enemy, glyph(point, radius), .7, () => {
      releaseAttack(game, enemy);
      for (const other of singers) other.tether = null;
      game.burst(enemy, point, { radius, damage, type: 'MAGICAL', color: '#9bd37a' });
      game.room.choirAt = game.time + 5.2;
    }, { magical: true, color: '#9bd37a', heavy: true, recovery: .6 });
  }
  if (enemy !== leader || game.time < game.room.choirAt - 1.2) {
    if (canStart(game, enemy, true) && sees(game, enemy, player, range) && gap > 100 && ask(game, enemy, .5)) {
      const angle = leadingAim(enemy, player, 400);
      enemy.aim = angle;
      return windup(game, enemy, lane(enemy, angle, range, 16), .5, () => {
        releaseAttack(game, enemy);
        game.fire(enemy, angle, { speed: 400, range, damage: enemy.damage * .8, type: 'MAGICAL', color: '#9bd37a' });
      }, { magical: true, color: '#9bd37a', recovery: .3 });
    }
  }
  if (enemy !== leader && distance(enemy, leader) > 170) return void steer(game, enemy, offset(leader, direction(player, leader) + ai.side, 70), dt);
  if (gap < range * .45) return void retreatToRange(game, enemy, player, dt, range * .55);
  const spot = rangedPoint(game, enemy, player, range * .7);
  if (distance(enemy, spot) > 24) steer(game, enemy, spot, dt, .8);
}

const scripts = { hushling, 'thorn-listener': listener, 'veil-stalker': stalker, 'moss-choir': choir };
// Invisibility belongs to the wrapper: `aware` resets `hidden` every step, so the stalker sets it after.
const wrap = (id, script) => ({ id, update(ctx) {
  update(ctx, script);
  if (id === 'veil-stalker') {
    const { enemy, game, player } = ctx;
    const ai = mind(enemy);
    enemy.hidden = ai.awake && !ai.action && !ai.motion && game.time >= (enemy.revealedUntil ?? 0) && distance(enemy, player) > 95 &&
      !(ai.staggerUntil > game.time);
  }
} });
export const behaviors = Object.entries(scripts).map(([id, script]) => wrap(id, script));
