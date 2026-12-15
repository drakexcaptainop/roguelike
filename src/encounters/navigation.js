import { clamp, distance } from '../engine/math.js';
import { blockers, featureBounds } from '../engine/geometry.js';

export function availablePoint(game, requested, radius, { minimumPlayerDistance = 0, maxShift = 64 } = {}) {
  const { bounds, enemies } = game.room;
  const fit = ({ x, y }) => ({
    x: clamp(x, bounds.left + radius, bounds.right - radius),
    y: clamp(y, bounds.top + radius, bounds.bottom - radius)
  });
  const clear = point => game.isWalkable(point, radius) && distance(requested, point) <= maxShift &&
    (!game.player || distance(game.player, point) >= minimumPlayerDistance) &&
    enemies.every(other => other.hp <= 0 || distance(other, point) >= other.radius + radius);
  const ideal = fit(requested);
  if (clear(ideal)) return ideal;
  const candidates = [];
  for (const length of [16, 32, 48, 64]) {
    if (length > maxShift) break;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      candidates.push(fit({ x: requested.x + Math.cos(angle) * length, y: requested.y + Math.sin(angle) * length }));
    }
  }
  return candidates.sort((a, b) => distance(requested, a) - distance(requested, b)).find(clear) ?? null;
}

export function movementPath(game, enemy, goal) {
  const flyer = game.canCrossGaps(enemy);
  const obstacles = blockers(game.room, true, flyer);
  if (!obstacles.length) return null;
  const radius = enemy.radius;
  const padding = radius + 3;
  // Round features need nodes around the rim: box corners can fall outside the room or out of reach.
  const corners = feature => {
    if ('radius' in feature) {
      const reach = (feature.radius + padding) / Math.cos(Math.PI / 8);
      return Array.from({ length: 8 }, (_, i) => ({
        x: feature.x + Math.cos(i * Math.PI / 4) * reach, y: feature.y + Math.sin(i * Math.PI / 4) * reach
      }));
    }
    const { left, right, top, bottom } = featureBounds(feature);
    return [{ x: left - padding, y: top - padding }, { x: right + padding, y: top - padding },
      { x: left - padding, y: bottom + padding }, { x: right + padding, y: bottom + padding }];
  };
  const nodes = [enemy, goal, ...obstacles.flatMap(corners).filter(node => game.isWalkable(node, radius, flyer))];
  const remaining = new Set(nodes);
  const costs = new Map([[enemy, 0]]);
  const parents = new Map();
  while (remaining.size) {
    const current = [...remaining].sort((a, b) => (costs.get(a) ?? Infinity) - (costs.get(b) ?? Infinity))[0];
    const cost = costs.get(current);
    if (!Number.isFinite(cost)) return null;
    if (current === goal) {
      const path = [];
      for (let point = goal; point !== enemy; point = parents.get(point)) path.unshift(point);
      return path;
    }
    remaining.delete(current);
    for (const point of remaining) {
      if (game.clipToObstacles(current, point, radius, true, flyer) !== point) continue;
      const next = cost + distance(current, point);
      if (next >= (costs.get(point) ?? Infinity)) continue;
      costs.set(point, next);
      parents.set(point, current);
    }
  }
  return null;
}
