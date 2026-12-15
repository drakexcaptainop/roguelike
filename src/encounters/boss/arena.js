// Arena features a boss raises: warned first, then added to room.terrain with `arena: true`.
// A spec is { key, look, kind, x, y, radius } or { key, look, kind, left, top, right, bottom }.
// Kinds: 'wall' and 'void' are solid, 'jam' slows the player, 'spikes' erupts on a warned timer.
import { contains, featureBounds, isGap, isSolid } from '../../engine/geometry.js';

export const ARENA_WARNING = 1.4;
// Room every solid piece leaves around itself, so the widest boss can always walk past and the floor
// never splits or closes on anyone.
export const ARENA_CLEARANCE = 76;
const ERUPTION = { delay: .95, every: 5, damage: 16 };
const solidKind = kind => kind === 'wall' || kind === 'void';
const COLORS = { jam: '#ff7f9f', 'root-wall': '#c99a62', rubble: '#c9bfb6', pit: '#c6a6ff', spikes: '#ffb27a',
  flood: '#7fe3e8', 'shelf-wall': '#d9ab78', ink: '#a897ee' };

function footprint(feature) {
  if ('radius' in feature) return { shape: 'circle', x: feature.x, y: feature.y, radius: feature.radius };
  const { left, right, top, bottom } = feature;
  return { shape: 'line', x: left, y: (top + bottom) / 2, angle: 0, length: right - left, width: bottom - top };
}

function separation(a, b) {
  const first = featureBounds(a), second = featureBounds(b);
  return Math.hypot(Math.max(0, first.left - second.right, second.left - first.right),
    Math.max(0, first.top - second.bottom, second.top - first.bottom));
}

function roomFor(game, spec, others) {
  const { left, right, top, bottom } = game.room.bounds;
  const bounds = featureBounds(spec);
  if (bounds.left < left || bounds.right > right || bounds.top < top || bounds.bottom > bottom) return false;
  if (!solidKind(spec.kind)) return true;
  if (Math.min(bounds.left - left, right - bounds.right, bounds.top - top, bottom - bounds.bottom) < ARENA_CLEARANCE) return false;
  const blocking = [...(game.room.obstacles ?? []), ...(game.room.terrain ?? [])
    .filter(feature => !feature.arena && (isSolid(feature) || isGap(feature) || feature.kind === 'grate')),
    ...others.filter(other => solidKind(other.kind))];
  return blocking.every(other => separation(spec, other) >= ARENA_CLEARANCE);
}

// Whether a solid piece stands, or is about to rise, where something of this size would be placed.
export const claimed = (game, point, radius) => [...game.room.bossArenas?.values() ?? []].some(record =>
  [...record.items.values()].some(item => solidKind(item.feature.kind) && contains(item.feature, point, radius + 4)));

const occupied = (game, feature) => [game.player, ...game.room.enemies, ...game.summons]
  .some(actor => actor.hp > 0 && contains(feature, actor, actor.radius + 4));

function warn(game, record, item, delay) {
  item.at = game.time + delay;
  item.tell = game.telegraph(record.source, { ...footprint(item.feature), delay, kind: 'arena',
    color: COLORS[item.feature.look] });
}

function changed(game) {
  game.room.arenaVersion = (game.room.arenaVersion ?? 0) + 1;
}

function remove(game, item) {
  item.tell?.cancel();
  if (!item.up) return;
  game.room.terrain = game.room.terrain.filter(feature => feature !== item.feature);
  changed(game);
}

// Makes the boss's arena match `specs`: kept pieces stay, others leave, new ones are warned.
export function shapeArena(game, enemy, specs) {
  const arenas = game.room.bossArenas ??= new Map();
  let record = arenas.get(enemy.entityId);
  if (!record) {
    if (!specs.length) return;
    record = { enemy, source: { side: 'terrain', hp: 1, x: enemy.x, y: enemy.y }, items: new Map(), made: 0 };
    arenas.set(enemy.entityId, record);
  }
  const wanted = new Set(specs.map(spec => spec.key));
  for (const [key, item] of record.items) {
    if (wanted.has(key)) continue;
    remove(game, item);
    record.items.delete(key);
  }
  for (const { key, ...spec } of specs) {
    if (record.items.has(key) || !roomFor(game, spec, [...record.items.values()].map(item => item.feature))) continue;
    const feature = { ...spec, prop: spec.look, arena: true, id: 'arena-' + enemy.entityId + '-' + record.made++ };
    const item = { feature, up: false };
    record.items.set(key, item);
    warn(game, record, item, ARENA_WARNING);
  }
}

function erupt(game, record, item) {
  item.next = game.time + ERUPTION.every;
  game.telegraph(record.source, { ...footprint(item.feature), delay: ERUPTION.delay, kind: 'arena',
    color: COLORS.spikes, onResolve() {
      const { player } = game;
      if (!item.up || player.dash?.tech.airborne || !contains(item.feature, player)) return;
      game.damage(record.enemy, player, ERUPTION.damage, 'PHYSICAL', { secondary: true });
    } });
}

export function tickArena(game, enemy) {
  const record = game.room.bossArenas?.get(enemy.entityId);
  if (!record) return;
  for (const item of record.items.values()) {
    if (!item.up) {
      if (game.time < item.at) continue;
      // A solid piece never rises into someone: it warns again and waits for them to leave.
      if (solidKind(item.feature.kind) && occupied(game, item.feature)) {
        warn(game, record, item, .6);
        continue;
      }
      item.up = true;
      item.next = game.time + 1 + (record.made > 1 ? Number(item.feature.id.split('-')[2]) % 4 * 1.1 : 0);
      game.room.terrain = [...(game.room.terrain ?? []), item.feature];
      changed(game);
    } else if (item.feature.kind === 'spikes' && game.time >= item.next) erupt(game, record, item);
  }
}

// Removes one boss's pieces and warnings, or every boss's when no boss is given.
export function clearArena(game, enemy) {
  const arenas = game.room?.bossArenas;
  if (!arenas) return;
  for (const [id, record] of arenas) {
    if (enemy && id !== enemy.entityId) continue;
    record.source.hp = 0;
    for (const item of record.items.values()) remove(game, item);
    game.telegraphs = game.telegraphs.filter(tell => tell.source !== record.source);
    arenas.delete(id);
  }
}
