import { contains, featureBounds, isSolid } from '../engine/geometry.js';
import { distance } from '../engine/math.js';

const environment = { side: 'terrain', hp: 1 };
const hazardColors = { lightning: '#b7cfff', grate: '#ffae86', beam: '#e0aaff', vent: '#ff8a3c' };

export function onTerrain(room, point, ...kinds) {
  return (room.terrain ?? []).some(feature => kinds.includes(feature.kind) && !feature.burned && !feature.frozen && contains(feature, point));
}

export function hitCover(game, feature, source, raw) {
  if (feature?.kind !== 'breakable' || !isSolid(feature) || !(raw > 0)) return;
  feature.hp -= game.stat(source, 'damage', raw);
  if (feature.hp > 0) return;
  const bounds = featureBounds(feature);
  const center = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
  game.effect('burst', { ...center, radius: 35, color: '#ffe7aa' });
  if (feature.prop === 'barrel') {
    game.telegraph(environment, { ...center, radius: 76, delay: .42, color: '#ff9f62',
      onResolve() { terrainPulse(game, center, 76, 25, 'PHYSICAL'); } });
  } else if (feature.prop === 'mushroom') {
    game.zone(environment, center, { radius: 60, duration: 2.4, interval: .18, affects: 'all',
      color: '#c7b4e3', status: { id: 'slow', duration: .45, power: .35 } });
  } else if (game.random() < .38) game.addDrop({ kind: 'item', id: 'heart-seed' }, center);
}

function terrainPulse(game, center, radius, damage, type, burn = false) {
  game.effect('burst', { ...center, radius, color: '#ffe2a9' });
  for (const target of [game.player, ...game.room.enemies, ...game.summons]) {
    if (distance(center, target) <= radius + target.radius && game.lineOfSight(center, target)) {
      game.damage(environment, target, damage, type);
      // Kiln vents also set what they hit alight.
      if (burn && target.hp > 0) game.applyStatus(target, 'burn', 2, { source: environment, power: 2.2 });
      if (game.mode !== 'playing') return;
    }
  }
}

export function updateHazards(game) {
  if (game.room.cleared) return;
  const elapsed = game.time - game.room.enteredAt;
  for (const feature of game.room.terrain ?? []) {
    if (feature.kind !== 'hazard' || elapsed < feature.next) continue;
    feature.next += 4.1 + game.random() * 2.4;
    const { x, y, radius, prop } = feature;
    game.telegraph(environment, { x, y, radius, delay: .85, color: hazardColors[prop],
      onResolve() { terrainPulse(game, feature, radius, 17 + game.room.screen.danger, prop === 'grate' ? 'PHYSICAL' : 'MAGICAL', prop === 'vent'); } });
  }
}
