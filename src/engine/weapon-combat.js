import { contains } from './geometry.js';
import { clamp, direction, distance } from './math.js';

export function attackProfile(weapon, charge = 0) {
  if (weapon.shape === 'arrow') return {
    damage: weapon.damage * (1 + 1.95 * charge), range: weapon.range * (1 + 1.05 * charge),
    speed: weapon.speed * (1 + .5 * charge)
  };
  if (weapon.shape === 'cleave') return {
    damage: weapon.damage * (1 + 1.35 * charge), range: weapon.range * (1 + .27 * charge),
    spread: weapon.spread + .48 * charge
  };
  return {};
}

function wasFlanked(target, source) {
  const angle = direction(target, source) - target.aim;
  return Math.cos(angle) < -.68 && (target.definition.poise || target.isBoss || Boolean(target.vx || target.vy));
}

export function strike(game, source, angle, weapon, charge = 0, infusion = null) {
  const appearance = infusion && game.catalog.infusions.get(infusion);
  const attack = { ...weapon, ...attackProfile(weapon, charge), weapon: true, basic: true,
    weaponId: weapon.id, infusion, color: appearance?.color ?? weapon.color, charge,
    heavy: weapon.shape === 'crush' || (weapon.shape === 'cleave' && charge >= .6),
    guardBreak: weapon.shape === 'crush',
    beforeHit: weapon.shape === 'slice' ? ({ target, damage }) => damage * (wasFlanked(target, source) ? 1.35 : 1) : undefined };
  const { shape, range, color, spread } = attack;
  game.effect('weaponSwing', { x: source.x, y: source.y, angle, radius: range, spread, width: weapon.width,
    shape, color, weaponId: weapon.id, infusion, charge });
  if (weapon.kind === 'ranged') {
    game.fire(source, angle, attack);
    return;
  }
  const sector = shape === 'orbit' ? Math.PI : spread ?? .08;
  if (infusion === 'fire' || infusion === 'frost') {
    const rays = Math.max(2, Math.ceil(sector * 8));
    for (let i = 0; i <= rays; i++) {
      const ray = angle + sector * (i * 2 / rays - 1);
      const x = Math.cos(ray), y = Math.sin(ray);
      const edge = game.limitTarget(source, { x: source.x + x * range, y: source.y + y * range }, range);
      const reach = distance(source, edge);
      for (let d = 0; d < reach; d += 12) {
        touchInfusedTerrain(game, infusion, { x: source.x + d * x, y: source.y + d * y });
      }
      touchInfusedTerrain(game, infusion, edge);
    }
  }
  if (shape === 'orbit') game.burst(source, source, { ...attack, radius: range });
  else if (shape === 'thrust') game.thrust(source, angle, attack);
  else game.arc(source, angle, attack);
  if (shape === 'beam') {
    const center = game.limitTarget(source, {
      x: source.x + Math.cos(angle) * range * .76, y: source.y + Math.sin(angle) * range * .76
    }, range);
    game.zone(source, center, { kind: 'lantern-patch', color, radius: 34, duration: 1.65, interval: .4,
      damage: attack.damage * .18, type: attack.type });
  }
}

export function updateWeapon(game, player, held, dt) {
  const weapon = game.equippedWeapon(player);
  if (game.flag(player, 'preventsAttack')) {
    player.weaponCharge = null;
    return;
  }
  if (player.attackTimer > 1e-9) return;
  let charge = 0;
  if (weapon.charge) {
    if (held) {
      player.weaponCharge = clamp((player.weaponCharge ?? 0) + dt / weapon.charge, 0, 1);
      player.hidden = false;
      return;
    }
    if (player.weaponCharge === null) return;
    charge = player.weaponCharge;
  } else if (!held) return;
  player.weaponCharge = null;
  player.attackTimer = game.attackInterval(player);
  player.attackedAt = game.time;
  player.attackingUntil = game.time + .55;
  player.hidden = false;
  strike(game, player, player.aim, weapon, charge, player.infusion);
  game.emit('attack', { player, weapon, charge, infusion: player.infusion });
}

export function finishWeaponHit(game, { source, target, amount, weaponId, shape, heavy, infusion, projectile, color }) {
  if (!weaponId || amount <= 0 || target.isBomb) return;
  if (heavy) game.hitStop = Math.max(game.hitStop, .043);
  if (target.hp > 0 && shape === 'orbit') game.pull(target, source, 29);
  game.effect('weaponImpact', { x: target.x, y: target.y, angle: projectile?.angle ?? direction(source, target),
    weaponId, shape, color, infusion, heavy });
  const special = { game, source, target, amount, weaponId, infusion };
  if (game.catalog.weapons?.has(weaponId)) game.catalog.weapons.get(weaponId).onWeaponHit?.(special);
  if (!infusion || source !== game.player) return;
  if (game.catalog.infusions?.has(infusion)) game.catalog.infusions.get(infusion).onWeaponHit?.(special);
  const frost = infusion === 'frost' && !target.isBoss && target.hp > 0;
  if (frost) {
    const chill = target.statuses.get('chill');
    const power = (chill?.power ?? 0) + 1;
    if (power === 3) {
      game.expireStatus(target, 'chill', chill);
      game.applyStatus(target, 'stun', .68, { source });
    } else game.applyStatus(target, 'chill', 1.6, { source, power });
  }
  if (infusion === 'fire') game.applyStatus(target, 'burn', 2, { source, power: 3.25 });
  if (infusion === 'venom') game.applyStatus(target, 'poison', 3, { source, power: 2.1 });
  if (infusion === 'blood') game.heal(source, Math.min(3.5, amount * .11));
  if (infusion === 'storm') {
    const next = game.closestTarget(source, target, new Set([target]), true);
    if (next && distance(target, next) <= 132) {
      const angle = direction(target, next);
      game.effect('stormArc', { x: target.x, y: target.y, angle, radius: distance(target, next), color: '#72acff' });
      game.damage(source, next, 4 + amount * .23, 'MAGICAL', { secondary: true });
    }
  }
}

export function touchInfusedTerrain(game, infusion, point) {
  if (infusion !== 'fire' && infusion !== 'frost') return;
  for (const patch of game.room.terrain ?? []) {
    if (infusion === 'fire' && patch.kind === 'grass' && !patch.burned && contains(patch, point)) {
      patch.burned = true;
      game.effect('grassFire', { ...point, radius: 25, color: '#ff813f' });
    }
    if (infusion === 'frost' && ['deep', 'shallow'].includes(patch.kind) && !patch.leapOnly && !patch.needs && contains(patch, point)) {
      if (!patch.frozen) game.effect('frostCrust', { ...point, radius: 27, color: '#b2edff' });
      patch.frozen = true;
      patch.thawsAt = game.time + 4;
    }
  }
}

export function thawTerrain(game) {
  let thawed = false;
  for (const patch of game.room.terrain ?? []) {
    if (!patch.frozen || patch.thawsAt > game.time) continue;
    patch.frozen = false;
    thawed = true;
  }
  if (!thawed) return;
  for (const actor of [game.player, ...game.room.enemies, ...game.summons]) {
    if (actor.hp <= 0 || game.isWalkable(actor, actor.radius, game.canCrossGaps(actor))) continue;
    const safe = actor === game.player && game.player.lastDryPoint;
    Object.assign(actor, safe && game.isWalkable(safe, actor.radius) ? safe : game.groundPoint(actor, actor.radius));
  }
}
