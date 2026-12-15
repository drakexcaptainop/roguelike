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
    (enemy.definition.id === 'bramble-stalker' || enemy.definition.hides) && onTerrain(game.room, enemy, 'grass');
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
  for (const tell of ai.tells ?? []) tell.cancel?.();
  ai.tells = null;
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

// ---- Behavior kit: reusable moves for land behaviors -------------------------------------------------
// Each helper only steers or answers a question; attacks are started by the caller through combat.js.

// Walk around the player at `radius`, flipping direction on a fixed beat so two units never mirror.
export function strafe(game, enemy, player, dt, radius, speed = .85) {
  const ai = mind(enemy);
  const flip = Math.floor(game.time / 1.7 + enemy.entityId * .37) % 2 ? 1 : -1;
  steer(game, enemy, offset(player, direction(player, enemy) + flip * ai.side * .7, radius), dt, speed);
}

// Back away until `range` away from the player. Returns true while it still had to move.
export function retreatToRange(game, enemy, player, dt, range, speed = 1) {
  if (distance(enemy, player) >= range) return false;
  steer(game, enemy, offset(enemy, direction(player, enemy), 70), dt, speed);
  return true;
}

// Feature of terrain kind `kind` (grass by default) closest to the enemy, or undefined.
export function nearestCover(game, enemy, kind = 'grass') {
  return (game.room.terrain ?? []).filter(feature => feature.kind === kind && feature.x !== undefined)
    .sort((a, b) => distance(enemy, a) - distance(enemy, b))[0];
}

// Hide and ambush: walk to cover and stay hidden until the player comes within `trigger`.
// Returns 'ambush' when it is time to strike, 'hiding' while waiting, 'exposed' with no cover left.
export function hideAndAmbush(game, enemy, player, dt, trigger = 150) {
  const cover = nearestCover(game, enemy);
  if (!cover) return 'exposed';
  const inside = distance(enemy, cover) <= (cover.radius ?? 40) * .7;
  if (!inside) {
    steer(game, enemy, cover, dt, 1.1);
    return 'hiding';
  }
  enemy.hidden = true;
  return distance(enemy, player) <= trigger ? 'ambush' : 'hiding';
}

// Circle until a commit time, then say go. The caller sets `ai.commitAt` again after its attack.
export function circleAndCommit(game, enemy, player, dt, radius, { baitUntil = 1.3 } = {}) {
  const ai = mind(enemy);
  ai.commitAt ??= game.time + baitUntil + (enemy.entityId % 3) * .35;
  if (game.time >= ai.commitAt) return true;
  strafe(game, enemy, player, dt, radius);
  return false;
}

export const scheduleCommit = (game, enemy, delay = 1.6) => { mind(enemy).commitAt = game.time + delay + (enemy.entityId % 3) * .3; };

// Units sharing `definition.formation` advance as a line behind the lowest id. Splitting one away from
// the line (more than 170 px) breaks it, and the broken unit fights alone.
export function formationAdvance(game, enemy, player, dt, speed = .75) {
  const ai = mind(enemy);
  const line = game.room.enemies.filter(other => other.hp > 0 && other.definition.formation === enemy.definition.formation)
    .sort((a, b) => a.entityId - b.entityId);
  const leader = line[0];
  if (!leader || leader === enemy || ai.broken) {
    steer(game, enemy, player, dt, speed);
    return 'leader';
  }
  if (distance(enemy, leader) > 170) {
    ai.broken = true;
    game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'BROKEN', color: '#ffd9a0' });
    return 'broken';
  }
  const forward = direction(leader, player);
  const slot = line.indexOf(enemy);
  const spot = offset(offset(leader, forward + Math.PI / 2, (slot % 2 ? 1 : -1) * Math.ceil(slot / 2) * 58), forward, -8);
  steer(game, enemy, spot, dt, speed + .12);
  return 'line';
}

// Does the player look like they are about to dash, heal or stand still? Small-scale reading.
export function playerHabit(game, player) {
  if (game.time - (player.dashedAt ?? -Infinity) < .6) return 'dash';
  if (player.drinking > 0) return 'heal';
  if (game.time - (player.movedAt ?? game.room.enteredAt) > .65) return 'still';
  return null;
}
