// Shared helpers for the land files: build a roster entry, rework an old id, and a safe generic behavior
// made only from the toolkit (squad.js, awareness.js, combat.js). Phase 2 land workers replace the
// generic behavior of their enemies with real ones and keep the ids.
import { direction, distance } from '../../engine/math.js';
import { circlePlayer, mind, steer, retreatToRange, strafe, hideAndAmbush } from '../awareness.js';
import { canStart, lane, glyph, pullLine, puddle, ring, hazard, pullPlayer, tellColor, windup } from '../combat.js';
import { HIT_TARGET, HP_MULT, hitDamage } from '../difficulty.js';
import { flankPoint, isMelee, isRetreating, rangedPoint, requestAttack, retreatCheck, roleOf, weakestAlly } from '../squad.js';
import { swipe, pounce, update } from '../behaviors.js';

export const SHAPES = Object.freeze(['cone', 'lane', 'ring', 'glyph', 'puddle', 'trail', 'arc', 'line']);

// One roster entry. `hp` is on the old scale and is multiplied by the land's health factor. `heavy` marks a
// heavy hitter (damage x1.5, telegraphs of at least .6 s). Damage comes from the land's hit target.
export function rosterEnemy(land, spec) {
  const { hp, heavy = false, reach = 70, attacks, ...rest } = spec;
  return { loot: 'standard', cooldown: 2.4, poise: 30, windup: attacks[0].telegraph, type: 'PHYSICAL', armor: 6, resist: 6,
    radius: 17, range: 280, speed: 110, ...rest, behavior: spec.id, land, reach, heavy,
    hp: Math.round(hp * HP_MULT[land]), damage: hitDamage(land, { heavy }), attacks,
    melee: spec.melee ?? isMelee({ definition: { role: spec.role } }) };
}

// An old id kept alive: same behavior and ids, new numbers for the land and the roster fields.
export function reworked(land, legacy, meta) {
  const { heavy = false, ...rest } = meta;
  return { ...legacy, land, heavy, reworked: true, hp: Math.round(legacy.hp * HP_MULT[land]), damage: hitDamage(land, { heavy }), ...rest };
}

const near = (game, enemy, range) => {
  const player = game.quarry();
  return distance(enemy, player) <= range && !player.hidden && game.lineOfSight(enemy, player);
};
const colorOf = enemy => tellColor(enemy.definition.type);

// Attack by shape. Melee units swing or lunge; the rest fire lanes and place ground blasts.
function launch(game, enemy, player, attack) {
  const { definition } = enemy;
  const melee = isMelee(enemy);
  const angle = direction(enemy, player);
  enemy.aim = angle;
  const delay = attack.telegraph;
  const color = colorOf(enemy);
  const heavy = Boolean(attack.heavy);
  const options = { color, recovery: .5, heavy, magical: definition.type === 'MAGICAL' };
  const aimPoint = game.limitTarget(enemy, { x: player.x + (player.vx ?? 0) * .35, y: player.y + (player.vy ?? 0) * .35 }, definition.range);
  switch (attack.shape) {
    case 'cone': case 'arc':
      return swipe(game, enemy, angle, definition.reach, .85, Math.max(delay, heavy ? .6 : .35), { color });
    case 'lane': case 'trail':
      if (melee) return pounce(game, enemy, { length: definition.reach * 2, delay });
      return windup(game, enemy, lane(enemy, angle, definition.range, 18), delay, () =>
        game.fire(enemy, angle, { speed: 420, range: definition.range, damage: enemy.damage, type: definition.type, color }), options);
    case 'ring':
      if (melee) return windup(game, enemy, ring(enemy, definition.reach + 14), delay, () =>
        game.burst(enemy, enemy, { radius: definition.reach + 14, damage: enemy.damage, type: definition.type }), options);
      return windup(game, enemy, ring(aimPoint, 54), delay, () =>
        game.burst(enemy, aimPoint, { radius: 54, damage: enemy.damage, type: definition.type }), options);
    case 'glyph': case 'puddle': {
      const point = melee ? { x: enemy.x, y: enemy.y } : aimPoint;
      const shape = attack.shape === 'glyph' ? glyph(point, 52) : puddle(point, 52);
      return windup(game, enemy, shape, delay, () => {
        game.burst(enemy, point, { radius: 52, damage: enemy.damage, type: definition.type });
        hazard(game, enemy, point, { radius: 46, duration: 3, interval: .5, type: definition.type, style: 'puddle',
          status: { id: 'slow', duration: .6, power: .3 } });
      }, options);
    }
    case 'line':
      return windup(game, enemy, pullLine(enemy, angle, definition.range, 18), delay, () => {
        const along = (player.x - enemy.x) * Math.cos(angle) + (player.y - enemy.y) * Math.sin(angle);
        const side = Math.abs((player.y - enemy.y) * Math.cos(angle) - (player.x - enemy.x) * Math.sin(angle));
        if (along < 0 || along > definition.range || side > 28 || player.dash || player.invulnerable > 0) return;
        game.damage(enemy, player, enemy.damage, definition.type);
        pullPlayer(game, enemy, player, 80);
      }, options);
    default:
  }
}

// The safe generic behavior. Reads role and attacks from the definition.
function roleScript({ game, enemy, player, dt }) {
  const { definition } = enemy;
  const ai = mind(enemy);
  const role = roleOf(enemy);
  const melee = isMelee(enemy);
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) {
    retreatToRange(game, enemy, player, dt, 260, 1.1);
    return;
  }
  if (role === 'support' && game.time >= (ai.healAt ?? 0)) {
    const ally = weakestAlly(game, enemy);
    if (ally && ally.hp < ally.maxHp * .7 && canStart(game, enemy, true)) {
      ai.healAt = game.time + 5;
      windup(game, enemy, ring(ally, 34), .6, () => game.heal(ally, ally.maxHp * .08), { magical: true, color: '#9be86a' });
      return;
    }
  }
  const magical = definition.type === 'MAGICAL';
  const gap = distance(enemy, player);
  const closeIn = definition.reach + player.radius;
  const attack = chooseAttack(definition, ai, melee, gap, closeIn);
  const ready = canStart(game, enemy, magical) && attack && near(game, enemy, melee ? closeIn * 2.4 : definition.range);
  let denied = false;
  if (ready) {
    if (requestAttack(game, enemy, attack.telegraph)) return launch(game, enemy, player, attack);
    denied = true;
  }
  if (role === 'sentry') return;
  // Hiders wait in cover for a few seconds after waking, then hunt: a room never stalls on a hidden enemy.
  ai.hideUntil ??= game.time + 2.5;
  if (definition.hides && !ai.action && game.time < ai.hideUntil && hideAndAmbush(game, enemy, player, dt, 150) === 'hiding') return;
  if (!melee) {
    const spot = rangedPoint(game, enemy, player, definition.range * .72);
    if (gap < definition.range * .45) retreatToRange(game, enemy, player, dt, definition.range * .5);
    else if (distance(enemy, spot) > 24) steer(game, enemy, spot, dt, .8);
    return;
  }
  if (denied || !canStart(game, enemy)) return strafe(game, enemy, player, dt, definition.reach * 1.8);
  if (['flanker', 'skirmisher', 'duelist', 'charger'].includes(role) && gap > definition.reach * 2.4) {
    return steer(game, enemy, flankPoint(game, enemy, player, definition.reach * 1.1), dt);
  }
  steer(game, enemy, player, dt, role === 'tank' ? .75 : .9);
}

// Close attacks fire inside the reach; a lane attack also works as a gap closer from a little further.
const CLOSE = new Set(['cone', 'arc', 'ring', 'glyph', 'puddle', 'line']);
function chooseAttack(definition, ai, melee, gap, closeIn) {
  const [primary, secondary = primary] = definition.attacks.filter(attack => !attack.planned);
  if (!melee) return ai.turn++ % 2 ? secondary : primary;
  if (gap <= closeIn) {
    const second = CLOSE.has(secondary.shape) && CLOSE.has(primary.shape) ? ai.turn++ % 2 : 0;
    return second ? secondary : primary;
  }
  return definition.attacks.find(attack => !attack.planned && (attack.shape === 'lane' || attack.shape === 'trail'));
}

export const genericBehavior = id => ({ id, update(ctx) { update(ctx, roleScript); } });

// Land files export `behaviors`: the generic one for every new id, nothing for reworked ids.
export const stubBehaviors = enemies => enemies.filter(enemy => !enemy.reworked).map(enemy => genericBehavior(enemy.id));

export { HIT_TARGET };
