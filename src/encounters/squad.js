// Squad coordinator: one per room. Enemies keep their own behavior; the squad only answers questions
// ("may I attack now?", "where do I stand?", "who needs help?"). Everything here is deterministic:
// no random draws, only hashes of entity ids and the simulation clock, so combat RNG is untouched.
// Nothing can stall: every permission expires on its own.
import { distance, direction } from '../engine/math.js';
import { mind, offset, wakePack } from './awareness.js';

export const ROLES = Object.freeze(['bruiser', 'skirmisher', 'ranged', 'support', 'tank', 'flanker', 'zoner',
  'sentry', 'controller', 'charger', 'mimic', 'duelist']);
// Roles that stand in melee reach and therefore share the close-attack budget.
export const MELEE_ROLES = new Set(['bruiser', 'skirmisher', 'tank', 'flanker', 'charger', 'mimic', 'duelist']);
// Roles that win by surrounding or getting behind the player.
const FLANK_ROLES = new Set(['flanker', 'skirmisher', 'charger', 'duelist']);

// Two hits may not land within this many seconds of each other (fairness: no double hits from sources
// the player cannot see together).
export const STRIKE_GAP = .3;
const GRANT_TIME = 1.6;

export const roleOf = enemy => {
  if (enemy.affixes?.some(affix => affix.id === 'hunter')) return 'flanker';
  return enemy.definition?.role ?? (enemy.definition?.melee ? 'bruiser' : 'ranged');
};
export const isMelee = enemy => MELEE_ROLES.has(roleOf(enemy));

// Deterministic value in [0, 1) from an enemy, the clock bucket and a salt.
export function unit(enemy, bucket = 0, salt = 0) {
  let hash = Math.imul((enemy.entityId ?? 0) + 1, 0x9e3779b1) ^ Math.imul(Math.floor(bucket) + 7, 0x85ebca6b) ^ Math.imul(salt + 3, 0xc2b2ae35);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 12;
  return (hash >>> 0) / 4294967296;
}

export function maxAttackers(danger) {
  return danger >= 3 ? 3 : 2;
}

export function squadOf(game) {
  const room = game.room;
  return room.squad ??= { grants: [], calls: 0, alarmAt: -Infinity, retreating: new Set() };
}

export function squadMembers(game) {
  return (game.room?.enemies ?? []).filter(enemy => enemy.hp > 0 && !enemy.isBoss && enemy.definition.role);
}

// Drops grants whose holder died or whose time ran out.
export function updateSquad(game) {
  const squad = squadOf(game);
  squad.grants = squad.grants.filter(grant => grant.enemy.hp > 0 && game.time < grant.until);
  for (const enemy of squad.retreating) if (enemy.hp <= 0 || game.time >= (enemy.ai?.retreatUntil ?? 0)) squad.retreating.delete(enemy);
  return squad;
}

export function holdsGrant(game, enemy) {
  return squadOf(game).grants.some(grant => grant.enemy === enemy && game.time < grant.until);
}

// Ask to start an attack that resolves `delay` seconds from now. Close attacks share a budget by room
// danger, ranged attacks have a budget of two, and no two attacks resolve within STRIKE_GAP of each other.
// Returns true when the attack may start. The grant lapses by itself.
export function requestAttack(game, enemy, delay = .6) {
  const squad = updateSquad(game);
  const mine = squad.grants.find(grant => grant.enemy === enemy);
  if (mine) return true;
  const at = game.time + delay;
  const melee = isMelee(enemy);
  const held = squad.grants.filter(grant => isMelee(grant.enemy) === melee).length;
  const cap = melee ? maxAttackers(game.room.screen.danger) : 2;
  if (held >= cap) return false;
  if (squad.grants.some(grant => grant.enemy !== enemy && Math.abs(grant.at - at) < STRIKE_GAP)) return false;
  squad.grants.push({ enemy, at, until: at + GRANT_TIME });
  return true;
}

export function releaseAttack(game, enemy) {
  const squad = squadOf(game);
  squad.grants = squad.grants.filter(grant => grant.enemy !== enemy);
}

// Angle (around the player) this enemy should approach from. Flankers split behind the player, the rest
// spread evenly. Same input, same answer.
export function flankSlot(game, enemy, player) {
  const group = squadMembers(game).filter(other => FLANK_ROLES.has(roleOf(other))).sort((a, b) => a.entityId - b.entityId);
  const index = Math.max(0, group.indexOf(enemy));
  const count = Math.max(1, group.length);
  const behind = (player.aim ?? 0) + Math.PI;
  if (roleOf(enemy) === 'flanker') return behind + (index - (count - 1) / 2) * 1.05;
  const start = direction(player, { x: game.room.bounds.left / 2 + game.room.bounds.right / 2, y: game.room.bounds.top / 2 + game.room.bounds.bottom / 2 });
  return start + (index / count) * Math.PI * 2;
}

export function flankPoint(game, enemy, player, radius) {
  return offset(player, flankSlot(game, enemy, player), radius);
}

function crossesAlly(game, enemy, player, point) {
  for (const ally of squadMembers(game)) {
    if (ally === enemy || !isMelee(ally)) continue;
    const dx = player.x - point.x, dy = player.y - point.y;
    const length = Math.hypot(dx, dy) || 1;
    const along = ((ally.x - point.x) * dx + (ally.y - point.y) * dy) / length;
    if (along < 0 || along > length) continue;
    if (Math.abs((ally.x - point.x) * dy - (ally.y - point.y) * dx) / length < ally.radius + 14) return true;
  }
  return false;
}

// A standing point at `range` from the player whose line to the player does not run through a melee ally.
export function rangedPoint(game, enemy, player, range) {
  const base = direction(player, enemy);
  for (const turn of [0, .55, -.55, 1.1, -1.1, 1.65, -1.65]) {
    const point = offset(player, base + turn, range);
    if (game.isWalkable(point, enemy.radius) && !crossesAlly(game, enemy, player, point)) return point;
  }
  return offset(player, base, range);
}

// Lowest health fraction among living allies; support units protect or heal this one.
export function weakestAlly(game, enemy, { includeSelf = false } = {}) {
  let best = null, fraction = Infinity;
  for (const ally of game.room.enemies) {
    if (ally.hp <= 0 || ally.isBoss || (!includeSelf && ally === enemy) || ally.untargetable) continue;
    const value = ally.hp / ally.maxHp;
    if (value < fraction - 1e-9 || (Math.abs(value - fraction) < 1e-9 && best && ally.entityId < best.entityId)) {
      best = ally;
      fraction = value;
    }
  }
  return best;
}

// One shout per enemy: wakes everyone within 280 px and tells the squad an alarm went off.
export function callForHelp(game, enemy, label = 'HELP') {
  const ai = mind(enemy);
  if (ai.calledHelp) return false;
  ai.calledHelp = true;
  const squad = squadOf(game);
  squad.alarmAt = game.time;
  squad.calls++;
  for (const other of game.room.enemies) {
    if (other.hp > 0 && other !== enemy && distance(other, enemy) < 280) wakePack(game, other);
  }
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label, color: '#ffe19d' });
  return true;
}

// Weak units (not tanks, sentries or chargers) back off once when badly hurt, shouting first.
export function retreatCheck(game, enemy, fraction = .25) {
  const ai = mind(enemy);
  if (['tank', 'sentry', 'charger'].includes(roleOf(enemy)) || ai.retreated || enemy.hp > enemy.maxHp * fraction) return false;
  ai.retreated = true;
  ai.retreatUntil = game.time + 2.4;
  squadOf(game).retreating.add(enemy);
  callForHelp(game, enemy, 'RETREAT');
  return true;
}

export const isRetreating = (game, enemy) => game.time < (enemy.ai?.retreatUntil ?? 0);
