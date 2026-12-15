import { rankedAbility } from '../ability-ranks.js';
import { DAMAGE_COLOR } from '../../engine/damage.js';
import { direction, distance } from '../../engine/math.js';

export const define = rarity => (...args) => rankedAbility(rarity, ...args);
export const status = (id, duration, power) => ({ id, duration, power });
export const position = ({ x, y }) => ({ x, y });
export const ward = (game, target, duration, power) => game.applyStatus(target, 'shield', duration, { power });

export function removeStatus(game, target, id) {
  const effect = target.statuses.get(id);
  if (effect) game.expireStatus(target, id, effect);
  return effect;
}

export function damageTargets(game, caster, origin) {
  return game.targets(caster).filter(target =>
    target.hp > 0 && (game.lineOfSight?.(origin, target) ?? true));
}

export function burstTargets(game, caster, center, radius, type, color = DAMAGE_COLOR[type]) {
  game.effect('burst', { ...position(center), radius, color });
  return damageTargets(game, caster, center).filter(target => distance(center, target) <= radius + target.radius);
}

export function arcTargets(game, caster, origin, angle, range, spread, type) {
  game.effect('arc', { ...origin, angle, radius: range, spread, color: DAMAGE_COLOR[type] });
  return damageTargets(game, caster, origin).filter(target => {
    const offset = direction(origin, target) - angle;
    return distance(origin, target) <= range + target.radius &&
      Math.abs(Math.atan2(Math.sin(offset), Math.cos(offset))) <= spread;
  });
}

export function lineTargets(game, caster, origin, angle, length, width, type) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const halfWidth = width / 2;
  game.effect('arc', { ...origin, angle, radius: length, spread: Math.atan2(halfWidth, length),
    color: DAMAGE_COLOR[type] });
  return damageTargets(game, caster, origin).filter(target => {
    const x = target.x - origin.x;
    const y = target.y - origin.y;
    const along = dx * x + dy * y;
    const across = dx * y - dy * x;
    const endGap = Math.max(0, -along, along - length);
    const sideGap = Math.max(0, Math.abs(across) - halfWidth);
    return Math.hypot(endGap, sideGap) <= target.radius;
  });
}

export function delayedImpact(game, caster, shape, delay, type, kind, resolve) {
  const tell = game.telegraph(caster, { ...shape, delay, color: DAMAGE_COLOR[type], kind });
  // Telegraphs created during a simulation step can advance immediately, while
  // scheduled impacts are timed from the exact cast timestamp.
  game.schedule(delay, () => {
    tell?.cancel?.();
    if (caster.hp > 0) resolve();
  });
}

export function hit(game, caster, target, damage, type, rider, metadata) {
  const amount = game.damage(caster, target, damage, type, metadata);
  if (amount > 0 && target.hp > 0 && rider) {
    game.applyStatus(target, rider.id, rider.duration, { source: caster, power: rider.power });
  }
  return amount;
}

export function shot(game, caster, angle, type, speed, range, damage, options = {}) {
  return game.fire(caster, angle, { type, speed, range, damage, ...options });
}
