import { clamp, direction, distance } from '../engine/math.js';
import { mind, offset, stagger } from './awareness.js';

export const ring = (point, radius) => ({ x: point.x, y: point.y, radius, shape: 'circle' });
export const cone = (enemy, angle, length, spread = .75) =>
  ({ x: enemy.x, y: enemy.y, angle, length, spread, shape: 'cone' });
export const lane = (enemy, angle, length, width) =>
  ({ x: enemy.x, y: enemy.y, angle, length, width, shape: 'line' });

export function canStart(game, enemy, magical = false) {
  const ai = mind(enemy);
  return game.time >= Math.max(game.room.enteredAt + .8, ai.ready, ai.recoverUntil, ai.staggerUntil ?? 0) &&
    !ai.action && !ai.motion && !ai.reaction && !game.flag(enemy, 'preventsAttack') && !(magical && game.flag(enemy, 'preventsCast'));
}

export function windup(game, enemy, shape, delay, strike, { color = '#ffc38f', recovery = .42, magical = false } = {}) {
  if (magical && game.flag(enemy, 'preventsCast')) return;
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
