import { direction, distance } from '../../engine/math.js';

const COLORS = { PHYSICAL: '#ffc183', MAGICAL: '#98dfff', PURE: '#fff1ff' };

export function offset(point, angle, length) {
  return { x: point.x + Math.cos(angle) * length, y: point.y + Math.sin(angle) * length };
}

export function lane(origin, angle, length, width) {
  return { shape: 'line', x: origin.x, y: origin.y, angle, length, width };
}

export function centeredLane(center, angle, length, width) {
  return lane(offset(center, angle, -length / 2), angle, length, width);
}

export function circle(center, radius, innerRadius = 0) {
  return { shape: 'circle', x: center.x, y: center.y, radius, innerRadius };
}

export function cone({ enemy, aim }, radius, degrees) {
  return { ...circle(enemy, radius), shape: 'cone', angle: aim, spread: degrees * Math.PI / 360 };
}

function contains(shape, target) {
  const dx = target.x - shape.x;
  const dy = target.y - shape.y;
  if (shape.shape === 'line') {
    const cosine = Math.cos(shape.angle);
    const sine = Math.sin(shape.angle);
    const forward = dx * cosine + dy * sine;
    const lateral = -dx * sine + dy * cosine;
    return forward >= -1e-8 && forward <= shape.length + 1e-8 && Math.abs(lateral) <= shape.width / 2;
  }
  const range = Math.hypot(dx, dy);
  if (range > shape.radius || range < shape.innerRadius) return false;
  if (shape.shape === 'circle' || range === 0) return true;
  const angle = direction(shape, target) - shape.angle;
  return Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) <= shape.spread;
}

function warn({ game, enemy, state, action }, shapes, delay, color, resolve) {
  enemy.windup = delay;
  for (const [index, shape] of shapes.entries()) {
    const tell = game.telegraph(enemy, { ...shape, color, delay, onResolve() {
      if (index !== 0 || state.action !== action || enemy.hp <= 0 || game.room !== action.room) return;
      enemy.windup = 0;
      resolve();
    } });
    if (!tell && index === 0) {
      state.action = null;
      state.recovery = 0.1;
      enemy.windup = 0;
      return;
    }
  }
}

function strike({ game, enemy }, target, damage, type, status) {
  const dealt = game.damage(enemy, target, damage, type);
  if (dealt > 0 && status) game.applyStatus(target, status.id, status.duration, { source: enemy });
}

function flash(game, shape, color) {
  if (shape.shape === 'line') {
    const midpoint = offset(shape, shape.angle, shape.length / 2);
    game.effect('arc', { ...midpoint, angle: shape.angle, spread: 0.11,
      radius: Math.min(shape.length / 2, 125), color });
    game.effect('arc', { ...midpoint, angle: shape.angle + Math.PI, spread: 0.11,
      radius: Math.min(shape.length / 2, 125), color });
    return;
  }
  game.effect(shape.shape === 'cone' ? 'arc' : 'burst', { ...shape, color });
}

// Bosses aim at where the player appears to be, but only the real one can be struck.
export function hit(ctx, shapes, delay, damage, type, status) {
  const { game, finish } = ctx;
  const player = game.player ?? ctx.player;
  const color = COLORS[type];
  warn(ctx, shapes, delay, color, () => {
    for (const shape of shapes) flash(game, shape, color);
    if (shapes.some(shape => contains(shape, player) && (game.lineOfSight?.(shape, player) ?? true))) {
      strike(ctx, player, damage, type, status);
    }
    finish();
  });
}

export function volley(ctx, angles, { delay, speed, range, damage }) {
  const { game, enemy, finish } = ctx;
  const color = COLORS.MAGICAL;
  const rays = angles.map(angle => lane(enemy, angle, range, 12));
  warn(ctx, rays, delay, color, () => {
    const hit = new Set();
    for (const angle of angles) {
      const shot = game.fire(enemy, angle, { speed, range, damage,
        radius: 6, type: 'MAGICAL', color, kind: enemy.definition.id });
      if (shot) shot.hit = hit;
    }
    finish();
  });
}

export function seals(ctx, shapes) {
  const { game, enemy, finish } = ctx;
  const player = game.player ?? ctx.player;
  const color = COLORS.MAGICAL;
  warn(ctx, shapes.map(shape => ({ ...shape, kind: 'hazard' })), 0.70, color, () => {
    for (const shape of shapes) {
      flash(game, shape, color);
      game.zone(enemy, shape, { ...shape, duration: 3, interval: 0.5, affects: 'enemies',
        color, type: 'MAGICAL', kind: 'rebind', onTick() {
          if (contains(shape, player) && (game.lineOfSight?.(shape, player) ?? true)) {
            game.damage(enemy, player, 5, 'MAGICAL', { periodic: true });
          }
        } });
    }
    finish();
  });
}

function wallDistance({ x, y, radius }, angle, bounds) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const horizontal = dx > 0 ? bounds.right - radius - x : bounds.left + radius - x;
  const vertical = dy > 0 ? bounds.bottom - radius - y : bounds.top + radius - y;
  return Math.max(0, Math.min(Math.abs(dx) > 1e-8 ? horizontal / dx : Infinity,
    Math.abs(dy) > 1e-8 ? vertical / dy : Infinity));
}

export function rush(ctx, { length, width, speed, delay, damage }) {
  const { game, enemy, aim, action, finish } = ctx;
  const player = game.player ?? ctx.player;
  const color = COLORS.PHYSICAL;
  const origin = { x: enemy.x, y: enemy.y };
  const limit = Math.min(length, wallDistance(enemy, aim, game.room.bounds));
  const destination = offset(origin, aim, limit);
  const travel = distance(origin, game.clipToObstacles?.(origin, destination, enemy.radius) ?? destination);
  const path = { ...lane(origin, aim, travel, width), kind: 'rush' };
  warn(ctx, [path], delay, color, () => {
    let traveled = 0;
    let hasHit = false;
    action.update = dt => {
      if (game.flag(enemy, 'preventsMove')) { finish(); return; }
      const step = Math.min(speed * dt, travel - traveled);
      const next = offset(origin, aim, traveled + step);
      game.move(enemy, next.x - enemy.x, next.y - enemy.y, { slide: false });
      const reached = Math.min(travel, distance(origin, enemy));
      const sweep = lane(offset(origin, aim, traveled), aim, reached - traveled, width);
      if (!hasHit && contains(sweep, player) && (game.lineOfSight?.(sweep, player) ?? true)) {
        hasHit = true;
        strike(ctx, player, damage, 'PHYSICAL');
      }
      if (Math.floor(reached / 35) > Math.floor(traveled / 35)) {
        game.effect('dash', { x: enemy.x, y: enemy.y, radius: width / 2, color });
      }
      if (reached >= travel - 1e-8 || reached <= traveled + 1e-6) finish();
      traveled = reached;
    };
  });
}

// A move with its readable name; `extra` holds approach, fallback or opening (see lifecycle.js).
export const move = (title, run, extra) => Object.assign(run, { title, ...extra });

// Stuck in place and taking more damage until `game.time` passes `openUntil`.
export function open(game, enemy, duration) {
  enemy.openUntil = game.time + duration;
  game.emit('bossOpen', { boss: enemy, duration });
}

// Beats run one after another, each with its own telegraph, aimed afresh at where the player appears.
export function combo(...beats) {
  return ctx => {
    let index = 0;
    const next = () => {
      ctx.action.update = undefined;
      if (index >= beats.length) { ctx.finish(); return; }
      const player = ctx.game.quarry();
      ctx.enemy.aim = direction(ctx.enemy, player);
      beats[index++]({ ...ctx, player, aim: ctx.enemy.aim, finish: next });
    };
    next();
  };
}

// A short visible step to the side while the next telegraph fills.
export function sidestep({ game, enemy, player, action }) {
  const angle = direction(player, enemy) + (enemy.entityId % 2 ? -1 : 1) * Math.PI / 2;
  let left = .22;
  action.update = dt => {
    if (left <= 0) return;
    left -= dt;
    game.move(enemy, Math.cos(angle) * 360 * dt, Math.sin(angle) * 360 * dt, { slide: false });
  };
}
