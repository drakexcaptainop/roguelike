import { direction, distance } from '../engine/math.js';
import { movementPath } from './navigation.js';
import { onTerrain } from '../world/terrain.js';

export const offset = (point, angle, length) => ({
  x: point.x + Math.cos(angle) * length, y: point.y + Math.sin(angle) * length
});
export const angleBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export function mind(enemy) {
  return enemy.ai ??= { home: { x: enemy.x, y: enemy.y }, side: enemy.entityId % 2 ? -1 : 1,
    alertUntil: 0, awake: false, ready: 0, reactAt: 0, recoverUntil: 0, turn: 0 };
}

function alert(game, enemy) {
  const ai = mind(enemy);
  if (ai.awake || !enemy.definition.poise) return;
  ai.awake = true;
  ai.alertUntil = game.time + .32;
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: '!', color: '#fff0af' });
}

export function wakePack(game, enemy) {
  alert(game, enemy);
  for (const other of game.room.enemies) {
    if (other.hp > 0 && other !== enemy && distance(enemy, other) < 162) alert(game, other);
  }
}

export function aware(game, enemy, player, dt) {
  const ai = mind(enemy);
  const separation = distance(enemy, player);
  enemy.hidden = !ai.action && game.time >= (enemy.revealedUntil ?? 0) &&
    enemy.definition.id === 'bramble-stalker' && onTerrain(game.room, enemy, 'grass');
  if (ai.awake) return game.time >= ai.alertUntil;
  if (enemy.hitFlash > 0 || separation < 96 || (separation < 465 && !player.hidden && game.lineOfSight(enemy, player))) {
    wakePack(game, enemy);
  } else if (!enemy.hidden) {
    const angle = game.time * .63 * ai.side + enemy.entityId;
    const goal = offset(ai.home, angle, enemy.definition.aquatic ? 21 : 39);
    enemy.aim = direction(enemy, goal);
    steer(game, enemy, goal, dt, .36);
  }
  return false;
}

export function steer(game, enemy, point, dt, speed = 1) {
  if (game.flag(enemy, 'preventsMove')) return;
  const ai = mind(enemy);
  const { bounds } = game.room;
  const r = enemy.radius;
  const flyer = game.canCrossGaps(enemy);
  let goal = { x: Math.max(bounds.left + r, Math.min(bounds.right - r, point.x)),
    y: Math.max(bounds.top + r, Math.min(bounds.bottom - r, point.y)) };
  if (!game.isWalkable(goal, r, flyer)) {
    if (!ai.projected || game.time >= ai.projectAt) {
      ai.projected = game.groundPoint(goal, r, flyer);
      ai.projectAt = game.time + .32;
    }
    goal = ai.projected;
  }
  let waypoint = goal;
  if (game.clipToObstacles(enemy, goal, r, true, flyer) !== goal) {
    if (game.time >= (ai.pathAt ?? 0)) {
      ai.pathAt = game.time + .36;
      ai.path = movementPath(game, enemy, goal) ?? [];
    }
    if (ai.path?.length > 1 && distance(enemy, ai.path[0]) < 6 &&
        game.clipToObstacles(enemy, ai.path[1], r, true, flyer) === ai.path[1]) ai.path.shift();
    waypoint = ai.path?.[0] ?? goal;
  } else ai.path = [];
  const angle = direction(enemy, waypoint);
  const step = Math.min(distance(enemy, waypoint), enemy.speed * dt * speed);
  const crowd = game.room.enemies.find(other => other !== enemy && other.hp > 0 &&
    distance(other, enemy) < (other.radius + r) * .92 && angleBetween(angle, direction(enemy, other)) < 1.25);
  const heading = crowd ? angle + ai.side * 1.05 : angle;
  game.move(enemy, Math.cos(heading) * step, Math.sin(heading) * step);
}

export function circlePlayer(game, enemy, player, dt, radius, back = false) {
  const ai = mind(enemy);
  const angle = back ? player.aim + Math.PI + ai.side * .76 : direction(player, enemy) + ai.side * .66;
  steer(game, enemy, offset(player, angle, radius), dt);
}

export function hasMeleeSlot(game, enemy) {
  const committed = game.room.enemies.filter(other => other !== enemy && other.hp > 0 &&
    other.definition.melee && (other.ai?.action || other.ai?.motion || other.ai?.combo > 0 || other.ai?.counter || other.ai?.chainAt > game.time));
  return committed.length < (game.room.screen.danger <= 2 ? 1 : 2);
}

export function leadingAim(enemy, player, speed) {
  const flight = Math.min(.65, distance(enemy, player) / speed);
  return direction(enemy, { x: player.x + (player.vx ?? 0) * flight, y: player.y + (player.vy ?? 0) * flight });
}

function approachingShot(game, enemy) {
  return game.projectiles.some(shot => shot.source.side === 'player' && distance(shot, enemy) < 170 &&
    angleBetween(direction(shot, enemy), shot.angle) < .24);
}

export function react(game, enemy, player, rules) {
  const ai = mind(enemy);
  if (ai.reaction) {
    if (game.time < ai.reaction.due) return false;
    const { action } = ai.reaction;
    ai.reaction = null;
    action();
    return true;
  }
  if (game.time < ai.reactAt || ai.action || ai.motion || game.time < game.room.enteredAt + .8) return false;
  const near = distance(enemy, player);
  const signals = {
    shot: () => approachingShot(game, enemy),
    melee: () => game.time - (player.attackedAt ?? -Infinity) < .16 && near < 100 && player.definition.weapon.kind === 'melee',
    cast: () => game.time - (player.castAt ?? -Infinity) < .19 && near < 205,
    dash: () => game.time - (player.dashedAt ?? -Infinity) < .3,
    hurt: () => enemy.hitFlash > .045,
    low: () => enemy.hp < enemy.maxHp * .35,
    still: () => game.time - (player.movedAt ?? game.room.enteredAt) > .65,
    close: () => near < 125
  };
  for (const [signal, action, chance = .76] of rules) {
    if (!signals[signal]()) continue;
    ai.reactAt = game.time + 1.55;
    if (game.random() < chance) ai.reaction = { action, due: game.time + .15 + game.random() * .15 };
    break;
  }
  return false;
}

export function cancelAction(enemy) {
  const ai = mind(enemy);
  ai.action?.tell?.cancel();
  ai.action = null;
  ai.motion = null;
  ai.evade = null;
  ai.reaction = null;
  ai.combo = 0;
  ai.parryUntil = 0;
  ai.counter = false;
  ai.chainAt = 0;
  ai.chain = 0;
  enemy.tether = null;
  if (enemy.definition.aquatic && enemy.untargetable) Object.assign(enemy, ai.lastGround ?? ai.home);
  enemy.windup = 0;
  enemy.lift = 0;
  enemy.untargetable = false;
}

export function stagger(game, enemy, label = 'STAGGER') {
  if (enemy.hp <= 0 || !enemy.definition.poise) return;
  const ai = mind(enemy);
  cancelAction(enemy);
  ai.poise = 0;
  ai.staggerUntil = game.time + 1;
  if (enemy.definition.flies) {
    Object.assign(enemy, game.groundPoint(enemy, enemy.radius));
    ai.groundedUntil = Math.max(ai.groundedUntil ?? 0, ai.staggerUntil);
  }
  ai.ready = Math.max(ai.ready, game.time + 1.15);
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius, label, color: '#fff0a6' });
  game.emit('stagger', { enemy, label });
}
