import { DAMAGE_COLOR } from './damage.js';
import { clamp, direction, distance } from './math.js';
import { firstObstacle } from './geometry.js';
import { touchInfusedTerrain } from './weapon-combat.js';

const LIMIT = 256;
const MAX_CONTACTS = 48;
const EPSILON = 1e-9;

export function launchProjectile(game, source, angle, options) {
  const { origin = source, speed, range, type, radius = 5, color = DAMAGE_COLOR[type], bounces = 0 } = options;
  if (!game.room || !source || ![origin.x, origin.y, angle, speed, range, radius].every(Number.isFinite) ||
      speed <= 0 || range <= 0 || radius < 0 || game.projectiles.length >= LIMIT) return null;

  const projectile = {
    ...options, source, x: origin.x, y: origin.y, angle, speed, range, radius, color,
    remaining: range, hit: new Set(options.ignore ?? []), returning: false,
    bounces: Number.isFinite(bounces) ? clamp(Math.floor(bounces), 0, MAX_CONTACTS) : 0,
    wallBounces: Number.isFinite(options.wallBounces) ? clamp(Math.floor(options.wallBounces), 0, 6) : 0,
    secondary: options.secondary || game.procDepth > 0 || game.damageEventDepth > 0 || game.periodicDepth > 0,
    callbackDepth: game.projectileCallbackDepth ?? 0
  };
  game.projectiles.push(projectile);
  game.announce('projectile', projectile);
  return projectile;
}

export function projectileContact(start, ux, uy, travel, target, padding) {
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const radius = target.radius + padding;
  if (dx * dx + dy * dy <= radius * radius) return 0;
  const forward = dx * ux + dy * uy;
  const lateral = dy * ux - dx * uy;
  if (forward < 0 || Math.abs(lateral) > radius) return Infinity;
  const entry = forward - Math.sqrt(Math.max(0, radius * radius - lateral * lateral));
  return entry <= travel ? entry : Infinity;
}

function runCallback(game, projectile, handler, details) {
  const callback = projectile[handler];
  if (!callback || projectile.callbackDepth >= 8) return;
  const previous = game.projectileCallbackDepth;
  game.projectileCallbackDepth = projectile.callbackDepth + 1;
  try {
    callback({ game, projectile, source: projectile.source, ...details });
  } finally {
    game.projectileCallbackDepth = previous;
  }
}

function end(game, shot, reason) {
  const index = game.projectiles.indexOf(shot);
  if (index < 0) return;
  game.projectiles.splice(index, 1);
  game.emit('projectileExpire', { projectile: shot, source: shot.source, reason });
  runCallback(game, shot, 'onExpire', { reason });
}

function stop(game, shot, reason) {
  if (!shot.returns || shot.returning || shot.source.hp <= 0) return end(game, shot, reason);
  shot.returning = true;
  shot.hit = new Set(shot.ignore ?? []);
  shot.angle = direction(shot, shot.source);
  // Allow the owner to move away, with a fixed travel budget for the return leg.
  shot.remaining = Math.max(shot.range, distance(shot, shot.source)) * 2;
  game.emit('projectileReturn', { projectile: shot, source: shot.source });
}

function moveDistance(bounds, shot, ux, uy) {
  const horizontal = ux > EPSILON ? (bounds.right - shot.x) / ux :
    ux < -EPSILON ? (bounds.left - shot.x) / ux : Infinity;
  const vertical = uy > EPSILON ? (bounds.bottom - shot.y) / uy :
    uy < -EPSILON ? (bounds.top - shot.y) / uy : Infinity;
  return Math.max(0, Math.min(horizontal, vertical));
}

function advance(game, shot, dt) {
  const { source } = shot;
  if (shot.returning) {
    if (source.hp <= 0) return end(game, shot, 'owner');
    shot.angle = direction(shot, source);
  } else if (shot.homing) {
    const target = shot.homingTarget?.hp > 0 ? shot.homingTarget : game.closestTarget(source, shot, shot.hit, Boolean(shot.weaponId));
    if (target) {
      const difference = direction(shot, target) - shot.angle;
      const offset = Math.atan2(Math.sin(difference), Math.cos(difference));
      const turn = (Number.isFinite(shot.homing) ? Math.max(0, shot.homing) : 9) * dt;
      shot.angle += clamp(offset, -turn, turn);
    }
  }

  const ux = Math.cos(shot.angle);
  const uy = Math.sin(shot.angle);
  const obstacle = firstObstacle(game.room, shot, ux, uy, shot.radius);
  const wall = Math.min(moveDistance(game.room.bounds, shot, ux, uy), obstacle.distance);
  const travel = Math.min(shot.speed * dt, shot.remaining, wall);
  const catchAt = shot.returning ? projectileContact(shot, ux, uy, travel, source, shot.radius) : Infinity;
  const start = { x: shot.x, y: shot.y };
  const at = length => {
    shot.x = start.x + ux * length;
    shot.y = start.y + uy * length;
    touchInfusedTerrain(game, shot.infusion, shot);
  };
  const contacts = [...game.targets(source), ...game.hittableBombs(source)]
    .filter(target => target.hp > 0 && !target.untargetable && !shot.hit.has(target))
    .map(target => ({ target, along: projectileContact(start, ux, uy, travel, target, shot.radius) }))
    .filter(({ along }) => along !== Infinity && along < catchAt)
    .sort((a, b) => a.along - b.along || a.target.entityId - b.target.entityId);

  for (const { target, along } of contacts) {
    if (target.hp <= 0 || shot.hit.has(target)) continue;
    at(along);
    shot.hit.add(target);
    const amount = game.impact(source, target, { ...shot, projectile: shot, attack: shot.attack ?? shot });
    if (!game.projectiles.includes(shot) || game.mode !== 'playing') return;
    if (target.isBomb) {
      if (!shot.pierce && !shot.returning) return stop(game, shot, 'hit');
      continue;
    }
    game.emit('projectileHit', { projectile: shot, source, target, amount });
    runCallback(game, shot, 'onHit', { target, amount });
    if (!game.projectiles.includes(shot) || game.mode !== 'playing') return;

    if (!shot.returning && shot.bounces > 0) {
      const next = game.closestTarget(source, shot, shot.hit);
      if (next && distance(shot, next) <= (shot.bounceRange ?? shot.range)) {
        shot.bounces--;
        shot.angle = direction(shot, next);
        shot.remaining = shot.range;
        game.emit('projectileBounce', { projectile: shot, source, target: next });
        return;
      }
    }
    shot.contacts = (shot.contacts ?? 0) + 1;
    if ((!shot.pierce || shot.contacts >= shot.pierceLimit) && !shot.returning) return stop(game, shot, 'hit');
    if (shot.contacts === 1 && shot.followThrough) shot.damage *= shot.followThrough;
  }

  if (catchAt < Infinity) {
    at(catchAt);
    return end(game, shot, 'return');
  }
  at(travel);
  shot.remaining -= travel;
  if (wall <= travel + EPSILON) {
    if (obstacle.distance <= wall + EPSILON) game.hitObstacle(obstacle.feature, source, shot.damage);
    if (shot.wallBounces > 0 && shot.remaining > 1) {
      // Marbles and ricochets: reflect off the arena edge, or turn back from an obstacle.
      shot.wallBounces--;
      const hitObstacle = obstacle.distance <= wall + EPSILON;
      const { bounds } = game.room;
      if (hitObstacle) shot.angle += Math.PI;
      else if (shot.x <= bounds.left + 1 || shot.x >= bounds.right - 1) shot.angle = Math.PI - shot.angle;
      else shot.angle = -shot.angle;
      game.emit('projectileBounce', { projectile: shot, source, wall: true });
      return;
    }
    stop(game, shot, 'wall');
  }
  else if (shot.remaining <= EPSILON) stop(game, shot, 'range');
}

export function advanceProjectiles(game, dt) {
  const room = game.room;
  for (const shot of [...game.projectiles]) {
    if (game.room !== room || game.mode !== 'playing') break;
    if (game.projectiles.includes(shot)) advance(game, shot, dt);
  }
}
