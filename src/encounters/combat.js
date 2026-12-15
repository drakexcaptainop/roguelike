import { clamp, direction, distance } from '../engine/math.js';
import { DAMAGE_COLOR } from '../engine/damage.js';
import { mind, offset, stagger } from './awareness.js';

// `shape` is what the engine draws and tests (circle, cone, line). `style` is the telegraph style the
// visuals pick a look for: cone, lane, ring, glyph, puddle, trail, arc, line (a pull).
export const TELEGRAPH_STYLES = Object.freeze(['cone', 'lane', 'ring', 'glyph', 'puddle', 'trail', 'arc', 'line']);
// A warning always lasts this long: fast attacks at least .35 s, heavy ones at least .6 s.
export const MIN_TELL = Object.freeze({ fast: .35, heavy: .6 });
export const tellColor = type => DAMAGE_COLOR[type] ?? DAMAGE_COLOR.PHYSICAL;

export const ring = (point, radius) => ({ x: point.x, y: point.y, radius, shape: 'circle', style: 'ring' });
export const cone = (enemy, angle, length, spread = .75) =>
  ({ x: enemy.x, y: enemy.y, angle, length, spread, shape: 'cone', style: 'cone' });
export const lane = (enemy, angle, length, width) =>
  ({ x: enemy.x, y: enemy.y, angle, length, width, shape: 'line', style: 'lane' });
export const glyph = (point, radius = 26) => ({ ...ring(point, radius), style: 'glyph' });
export const puddle = (point, radius) => ({ ...ring(point, radius), style: 'puddle' });
export const trail = (enemy, angle, length, width = 26) => ({ ...lane(enemy, angle, length, width), style: 'trail' });
export const arc = (enemy, angle, length, spread = 1.1) => ({ ...cone(enemy, angle, length, spread), style: 'arc' });
// A line from the caster that ends in a pull on the player.
export const pullLine = (enemy, angle, length, width = 18) => ({ ...lane(enemy, angle, length, width), style: 'line' });

export function canStart(game, enemy, magical = false) {
  const ai = mind(enemy);
  return game.time >= Math.max(game.room.enteredAt + .8, ai.ready, ai.recoverUntil, ai.staggerUntil ?? 0) &&
    !ai.action && !ai.motion && !ai.reaction && !game.flag(enemy, 'preventsAttack') && !(magical && game.flag(enemy, 'preventsCast'));
}

export function windup(game, enemy, shape, delay, strike, { color = '#ffc38f', recovery = .42, magical = false, heavy = false } = {}) {
  if (magical && game.flag(enemy, 'preventsCast')) return;
  delay = Math.max(delay, heavy ? MIN_TELL.heavy : MIN_TELL.fast);
  const ai = mind(enemy);
  enemy.windup = delay;
  enemy.hidden = false;
  enemy.revealedUntil = game.time + delay + recovery + .25;
  const action = { magical, started: game.time, delay };
  ai.action = action;
  action.tell = game.telegraph(enemy, { ...shape, delay, color, onResolve() {
    if (ai.action !== action) return;
    ai.action = null;
    enemy.windup = 0;
    ai.strikeUntil = game.time + .16;
    ai.recoverUntil = game.time + recovery;
    ai.ready = game.time + enemy.definition.cooldown;
    strike();
  } });
  if (!action.tell) { ai.action = null; enemy.windup = 0; }
}

export function rush(game, enemy, angle, length, radius, damage, { air = false, drag = false, wallStun = false,
  missStagger = true, onFinish } = {}) {
  const ai = mind(enemy);
  ai.motion = { angle, left: length, speed: air ? 590 : 525, radius, damage,
    air, drag, wallStun, missStagger, onFinish, hit: false };
}

export function progressRush(game, enemy, dt) {
  const { player } = game;
  const ai = mind(enemy);
  const move = ai.motion;
  const length = Math.min(move.left, move.speed * dt);
  const before = { x: enemy.x, y: enemy.y };
  game.move(enemy, Math.cos(move.angle) * length, Math.sin(move.angle) * length, { slide: false });
  if (!move.hit && distance(enemy, player) <= move.radius + player.radius && game.lineOfSight(enemy, player)) {
    move.hit = true;
    const hit = game.damage(enemy, player, move.damage, enemy.definition.type);
    if (hit > 0 && move.drag) {
      game.pull(player, offset(enemy, move.angle, 65), 76);
      game.applyStatus(player, 'slow', .8, { source: enemy, power: .36 });
    }
  }
  const blocked = length > 1e-5 && distance(before, enemy) < 1e-5;
  move.left -= length;
  if (move.left > .01 && !blocked) return;
  ai.motion = null;
  if (blocked && move.wallStun) {
    stagger(game, enemy, 'SHIELD CRASH');
    game.applyStatus(enemy, 'stun', 1);
  } else if (!move.hit && move.missStagger) stagger(game, enemy, 'WHIFF');
  move.onFinish?.();
}

function blastBomb(game, bomb) {
  if (bomb.hp <= 0) return;
  bomb.hp = 0;
  game.burst(bomb.owner, bomb.point, { radius: bomb.mine ? 56 : 69, damage: bomb.owner.damage, type: 'MAGICAL',
    ...(bomb.burn && { status: { id: 'burn', duration: 2.2, power: 2.4 } }) });
}

export function throwBomb(game, enemy, point, { mine = false, burn = false } = {}) {
  if (game.bombs.length >= 12) return;
  const duration = mine ? 4 : .54 + distance(enemy, point) / 900;
  const bomb = { x: enemy.x, y: enemy.y, entityId: enemy.entityId, radius: mine ? 13 : 17,
    side: 'enemy', hp: 1, isBomb: true, owner: enemy, from: { x: enemy.x, y: enemy.y },
    point, mine, burn, started: game.time, duration };
  if (mine) {
    Object.assign(bomb, point);
    bomb.armedAt = game.time + .28;
  } else {
    bomb.tell = game.telegraph(enemy, { ...ring(point, 69), delay: duration, color: burn ? '#ff7a3d' : '#ffbc68',
      onResolve() { blastBomb(game, bomb); } });
    if (!bomb.tell) return;
  }
  game.bombs.push(bomb);
}

export function updateBombs(game) {
  game.bombs = game.bombs.filter(bomb => bomb.hp > 0 && !bomb.tell?.cancelled && bomb.owner.hp > 0);
  for (const bomb of game.bombs) {
    const age = game.time - bomb.started;
    if (bomb.mine) {
      if (!bomb.tell && age >= bomb.duration) bomb.hp = 0;
      if (!bomb.tell && game.time >= bomb.armedAt && !game.player.untargetable && distance(bomb, game.player) <= 53) {
        bomb.tell = game.telegraph(bomb.owner, { ...ring(bomb.point, 56), delay: .42, color: '#ffbc68',
          onResolve() { blastBomb(game, bomb); } });
      }
      continue;
    }
    const t = clamp(age / bomb.duration, 0, 1);
    bomb.x = bomb.from.x + (bomb.point.x - bomb.from.x) * t;
    bomb.y = bomb.from.y + (bomb.point.y - bomb.from.y) * t;
    bomb.lift = Math.sin(t * Math.PI) * 54;
  }
}

export function deflectBomb(game, source, bomb) {
  if (bomb.hp <= 0 || bomb.mine || source?.side !== 'player') return 0;
  bomb.hp = 0;
  bomb.tell.cancel();
  const owner = bomb.owner;
  game.effect('word', { x: bomb.x, y: bomb.y, label: 'DEFLECT', color: '#ffe19d' });
  game.fire(source, direction(bomb, owner), {
    origin: bomb, radius: 10, color: '#ffcf72', speed: 640, range: 740, homing: 7, homingTarget: owner,
    damage: 35, type: 'MAGICAL', onHit({ target }) {
      if (target !== owner || owner.hp <= 0) return;
      stagger(game, owner, 'BOMB STUN');
      game.applyStatus(owner, 'stun', 1, { source });
    }
  });
  return 1;
}

// Delayed and chained telegraphs: each step warns, waits, then hits, then the next step warns. All steps
// belong to one action, so a stagger cancels the whole chain. steps: [{ shape, delay, color?, hit() }].
export function chain(game, enemy, steps, { recovery = .5, magical = false } = {}) {
  if (!steps.length || (magical && game.flag(enemy, 'preventsCast'))) return;
  const ai = mind(enemy);
  enemy.hidden = false;
  const action = { magical, started: game.time, delay: steps[0].delay };
  ai.action = action;
  const total = steps.reduce((sum, step) => sum + Math.max(step.delay, MIN_TELL.fast), 0);
  enemy.revealedUntil = game.time + total + recovery + .25;
  const play = index => {
    const step = steps[index];
    const delay = Math.max(step.delay, step.heavy ? MIN_TELL.heavy : MIN_TELL.fast);
    enemy.windup = delay;
    action.tell = game.telegraph(enemy, { ...step.shape, delay, color: step.color ?? '#ffc38f', onResolve() {
      if (ai.action !== action) return;
      step.hit?.();
      if (ai.action !== action) return;
      if (index + 1 < steps.length) {
        play(index + 1);
        return;
      }
      ai.action = null;
      enemy.windup = 0;
      ai.strikeUntil = game.time + .16;
      ai.recoverUntil = game.time + recovery;
      ai.ready = game.time + enemy.definition.cooldown;
    } });
    if (!action.tell) { ai.action = null; enemy.windup = 0; }
  };
  play(0);
}

// A ground hazard that belongs to `owner` and ends by itself: a puddle, a trail segment, a spore cloud.
// It hurts or marks the owner's opponents on a fixed beat. `style` is 'puddle' or 'trail'.
export function hazard(game, owner, center, { radius = 40, duration = 3, interval = .5, damage = 0, type = 'MAGICAL',
  style = 'puddle', status, color } = {}) {
  return game.zone(owner, center, { radius, duration, interval, damage, type, status, style, kind: style,
    color: color ?? tellColor(type), hazardOwner: owner });
}

// A shot that rebounds off walls `bounces` times, for marbles and ricochets.
export function bounceShot(game, enemy, angle, { speed = 300, range = 360, damage = enemy.damage, type = enemy.definition.type,
  bounces = 2, radius = 8, color } = {}) {
  return game.fire(enemy, angle, { speed, range, damage, type, wallBounces: bounces, radius, color: color ?? tellColor(type) });
}

// Status helpers named for the contract: slow, root, mark, burn, pull.
export function inflict(game, enemy, target, id, duration, power) {
  if (id === 'pull') {
    game.applyStatus(target, 'pull', Math.min(duration, .6), { source: enemy });
    return;
  }
  game.applyStatus(target, id, duration, { source: enemy, power });
}

export function pullPlayer(game, enemy, player, pixels = 90) {
  inflict(game, enemy, player, 'pull', .35);
  return game.pull(player, enemy, pixels);
}
