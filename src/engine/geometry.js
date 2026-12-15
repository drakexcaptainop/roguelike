const EPSILON = 1e-7;

export const isSolid = feature => feature.kind === 'wall' || (feature.kind === 'breakable' && feature.hp > 0);
export const isGap = feature => (feature.kind === 'deep' && !feature.frozen) || feature.kind === 'void';

export function contains(feature, { x, y }, padding = 0) {
  if ('radius' in feature) return Math.hypot(x - feature.x, y - feature.y) < feature.radius + padding - EPSILON;
  return x > feature.left - padding + EPSILON && x < feature.right + padding - EPSILON &&
    y > feature.top - padding + EPSILON && y < feature.bottom + padding - EPSILON;
}

// `movement` adds what stops feet but not sight or shots. `flyer` is true for creatures that fly over
// gaps and bars, or a movement's `crosses(feature)` rule for what that movement passes.
export function blockers(room, movement = false, flyer = false) {
  const passes = typeof flyer === 'function' ? flyer : () => false;
  return [...(room.obstacles ?? []).filter(feature => !passes(feature)), ...(room.terrain ?? []).filter(feature =>
    (isSolid(feature) || (movement && (feature.kind === 'grate' || isGap(feature)) && flyer !== true)) && !passes(feature))];
}

export function fits(room, point, radius = 0, flyer = false) {
  const { left, right, top, bottom } = room.bounds;
  return point.x >= left + radius && point.x <= right - radius &&
    point.y >= top + radius && point.y <= bottom - radius &&
    !blockers(room, true, flyer).some(feature => contains(feature, point, radius));
}

export function featureBounds(feature) {
  const { x, y, radius } = feature;
  return 'radius' in feature ? { left: x - radius, top: y - radius, right: x + radius, bottom: y + radius } : feature;
}

export function featureContact(feature, start, ux, uy, padding = 0) {
  if ('radius' in feature) {
    const dx = feature.x - start.x;
    const dy = feature.y - start.y;
    const radius = feature.radius + padding;
    const forward = dx * ux + dy * uy;
    const lateral = dy * ux - dx * uy;
    if (forward <= EPSILON || Math.abs(lateral) >= radius) return Infinity;
    return Math.max(0, forward - Math.sqrt(radius * radius - lateral * lateral) - EPSILON);
  }
  let entry = -Infinity;
  let exit = Infinity;
  for (const [coordinate, velocity, min, max] of [
    [start.x, ux, feature.left - padding, feature.right + padding],
    [start.y, uy, feature.top - padding, feature.bottom + padding]
  ]) {
    if (Math.abs(velocity) <= EPSILON) {
      if (coordinate <= min || coordinate >= max) return Infinity;
      continue;
    }
    const first = (min - coordinate) / velocity;
    const last = (max - coordinate) / velocity;
    entry = Math.max(entry, Math.min(first, last));
    exit = Math.min(exit, Math.max(first, last));
  }
  return exit > EPSILON && entry < exit && entry >= -EPSILON ? Math.max(0, entry - EPSILON) : Infinity;
}

export function firstObstacle(room, start, ux, uy, padding = 0, movement = false, flyer = false) {
  let distance = Infinity;
  let feature;
  for (const candidate of blockers(room, movement, flyer)) {
    const contact = featureContact(candidate, start, ux, uy, padding);
    if (contact >= distance) continue;
    distance = contact;
    feature = candidate;
  }
  return { distance, feature };
}

export function obstacleDistance(...args) {
  return firstObstacle(...args).distance;
}
