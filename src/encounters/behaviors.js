import { featureBounds, isSolid } from '../engine/geometry.js';
import { direction, distance } from '../engine/math.js';
import { onTerrain } from '../world/terrain.js';
import { bossBehaviors } from './boss/index.js';
import { angleBetween, aware, cancelAction, circlePlayer, hasMeleeSlot, leadingAim, mind, offset, react, stagger, steer, wakePack } from './awareness.js';
import { canStart, cone, lane, progressRush, ring, rush, throwBomb, windup } from './combat.js';
import { claimHabit, newReading, watchPlayer } from './boss/reading.js';
import { goo, split, updateMerge } from './split.js';

import { eliteAffixes, eliteDied, eliteReflects } from './elites.js';
export { eliteAffixes };

const gapSafe = (game, enemy, point) => game.groundPoint(point, enemy.radius);
const playerNear = (game, enemy, range = enemy.definition.range) => {
  const player = game.quarry();
  return distance(enemy, player) <= range && !player.hidden && game.lineOfSight(enemy, player);
};
const magic = { magical: true, color: '#d9a9ff' };
const attackOptions = (enemy, extra) => ({ damage: enemy.damage, type: enemy.definition.type, ...extra });

export function swipe(game, enemy, angle, range, spread, delay, extra = {}) {
  windup(game, enemy, cone(enemy, angle, range, spread), delay, () => {
    const player = game.player;
    const inRange = distance(enemy, player) <= range + player.radius &&
      angleBetween(angle, direction(enemy, player)) <= spread && game.lineOfSight(enemy, player);
    game.arc(enemy, angle, attackOptions(enemy, { range, spread, ...extra }));
    if (!inRange && extra.whiff) stagger(game, enemy, 'WHIFF');
    else extra.after?.();
  });
}

export function pounce(game, enemy, { length = 153, delay = .54, drag = false, wallStun = false, air = false } = {}) {
  // Reactions fire late, so look again for where the player appears to be.
  const player = game.quarry();
  const angle = leadingAim(enemy, player, 920);
  enemy.aim = angle;
  windup(game, enemy, lane(enemy, angle, length + enemy.radius, enemy.radius * 2.3), delay, () => {
    rush(game, enemy, angle, length, enemy.radius * .9, enemy.damage, {
      drag, wallStun, air, onFinish: air ? () => landHarpy(game, enemy) : undefined
    });
  });
}

export function sidestep(game, enemy, player, back = false) {
  const ai = mind(enemy);
  if (game.flag(enemy, 'preventsMove')) return;
  const angle = direction(player, enemy) + (back ? 0 : ai.side * Math.PI / 2);
  ai.evade = { angle, until: game.time + .17 };
  ai.recoverUntil = game.time + .24;
  enemy.revealedUntil = game.time + .24;
}

function bramble(ctx) {
  const { game, enemy, player, dt } = ctx;
  const backTurned = angleBetween(player.aim, direction(player, enemy)) > 1.75;
  const strike = () => {
    if (canStart(game, enemy) && hasMeleeSlot(game, enemy) && playerNear(game, enemy, 203)) pounce(game, enemy);
  };
  if (react(game, enemy, player, [['hurt', () => sidestep(game, enemy, player, true)], ['dash', strike], ['still', strike, .66]])) return;
  if (canStart(game, enemy) && hasMeleeSlot(game, enemy) && playerNear(game, enemy, backTurned ? 170 : 109)) {
    return pounce(game, enemy, { delay: backTurned ? .49 : .65 });
  }
  circlePlayer(game, enemy, player, dt, canStart(game, enemy) ? 98 : 151, true);
}

function gumroot({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (enemy.blobParent && game.time >= mind(enemy.blobParent).mergeAt) return;
  const milestone = ai.splits ? undefined : .5;
  if (!enemy.blobParent && milestone && enemy.hp / enemy.maxHp <= milestone && !ai.children) {
    cancelAction(enemy);
    ai.splits = (ai.splits ?? 0) + 1;
    split(game, enemy, false);
    ai.recoverUntil = game.time + .6;
  }
  if (updateMerge(game, enemy, dt)) return;
  const range = enemy.blobParent ? 63 : 102;
  const ready = canStart(game, enemy) && hasMeleeSlot(game, enemy);
  if (ready && playerNear(game, enemy, range)) {
    const landing = { x: enemy.x, y: enemy.y };
    const radius = enemy.blobParent ? 50 : 86;
    windup(game, enemy, ring(landing, radius), .76, () => {
      const hit = distance(enemy, game.player) <= radius + player.radius && game.lineOfSight(enemy, game.player);
      game.burst(enemy, enemy, attackOptions(enemy, { radius, damage: enemy.blobParent ? 8 : enemy.damage }));
      goo(game, enemy);
      if (!hit && !enemy.blobParent) stagger(game, enemy, 'WHIFF');
    }, { recovery: .65 });
    return;
  }
  if (ready) steer(game, enemy, player, dt);
  else circlePlayer(game, enemy, player, dt, 126);
}

function tinker({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (react(game, enemy, player, [['close', () => {
    if (!canStart(game, enemy)) return;
    const point = { x: enemy.x, y: enemy.y };
    windup(game, enemy, ring(point, 29), .33, () => throwBomb(game, enemy, point, { mine: true }));
  }], ['shot', () => sidestep(game, enemy, player, true), .48]])) return;
  if (canStart(game, enemy) && playerNear(game, enemy)) {
    const point = game.limitTarget(enemy, { x: player.x + player.vx * .5, y: player.y + player.vy * .5 }, 310);
    return windup(game, enemy, ring(point, 28), .56, () => throwBomb(game, enemy, point));
  }
  circlePlayer(game, enemy, player, dt, ai.action ? 195 : 225);
}

function closestShoal(game, enemy) {
  return (game.room.terrain ?? []).filter(feature => feature.kind === 'shallow' &&
    game.isWalkable(feature, enemy.radius)).sort((a, b) => distance(enemy, a) - distance(enemy, b))[0];
}

function diver({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (game.time < (ai.strandedUntil ?? 0)) return;
  if (ai.spit) {
    if (canStart(game, enemy, true) && playerNear(game, enemy, 345)) {
      ai.spit = false;
      const angle = leadingAim(enemy, player, 440);
      enemy.aim = angle;
      return windup(game, enemy, lane(enemy, angle, 345, 16), .53, () => {
        game.fire(enemy, angle, attackOptions(enemy, { speed: 440, range: 345, type: 'MAGICAL' }));
      }, magic);
    }
    const shoal = closestShoal(game, enemy);
    if (shoal && distance(enemy, shoal) > 22) steer(game, enemy, shoal, dt);
    else circlePlayer(game, enemy, player, dt, 192);
    return;
  }
  if (canStart(game, enemy) && playerNear(game, enemy)) {
    const ripple = { x: player.x, y: player.y };
    ai.lastGround = { x: enemy.x, y: enemy.y };
    windup(game, enemy, ring(ripple, 58), 1.05, () => {
      enemy.untargetable = false;
      const landing = gapSafe(game, enemy, ripple);
      if (game.flag(enemy, 'preventsMove')) Object.assign(enemy, ai.lastGround);
      else if (game.isWalkable(landing, enemy.radius)) Object.assign(enemy, landing);
      game.burst(enemy, enemy, attackOptions(enemy, { radius: 58 }));
      ai.spit = true;
      ai.ready = game.time + .48;
      if (!onTerrain(game.room, enemy, 'shallow', 'deep')) {
        ai.strandedUntil = game.time + 1.35;
        stagger(game, enemy, 'STRANDED');
      }
    }, { recovery: .4, color: '#a4f5ea' });
    if (!ai.action) return;
    enemy.untargetable = true;
    ai.action.track = nextDt => {
      if (ai.action.tell.remaining < .37) return;
      const goal = game.limitTarget(enemy, game.quarry(), 270);
      const angle = direction(ripple, goal);
      Object.assign(ripple, offset(ripple, angle, Math.min(distance(ripple, goal), 235 * nextDt)));
      Object.assign(ai.action.tell, ripple);
      if (!game.flag(enemy, 'preventsMove')) steer(game, enemy, ripple, nextDt, 1.35);
    };
    return;
  }
  circlePlayer(game, enemy, player, dt, 156);
}

function shellback({ game, enemy, player, dt }) {
  const ready = canStart(game, enemy) && hasMeleeSlot(game, enemy);
  if (ready && playerNear(game, enemy) && angleBetween(enemy.aim, direction(enemy, player)) < .42) {
    return pounce(game, enemy, { length: 187, delay: .75, wallStun: true });
  }
  if (ready) steer(game, enemy, player, dt, .8);
  else circlePlayer(game, enemy, player, dt, 129);
}

function landHarpy(game, enemy) {
  const ai = mind(enemy);
  const point = gapSafe(game, enemy, enemy);
  Object.assign(enemy, point);
  if (enemy.isBoss && ai.chain > 0 && !(ai.staggerUntil > game.time)) {
    ai.chain--;
    ai.chainAt = game.time + .32;
    ai.ready = ai.chainAt;
    ai.recoverUntil = ai.chainAt;
    return;
  }
  ai.chain = 0;
  ai.chainAt = 0;
  ai.groundedUntil = game.time + 1.2;
  ai.recoverUntil = ai.groundedUntil;
}

function harpy({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (game.time < (ai.groundedUntil ?? 0)) return;
  const ready = canStart(game, enemy) && hasMeleeSlot(game, enemy);
  if (ready && ai.chainAt && game.time >= ai.chainAt) {
    ai.chainAt = 0;
    return pounce(game, enemy, { length: 252, delay: .48, air: true });
  }
  if (ready && playerNear(game, enemy, 270)) {
    if (enemy.isBoss && enemy.phase > 0 && (ai.turn++ % 3 === 0)) {
      const point = { x: player.x, y: player.y };
      return windup(game, enemy, ring(point, 77), .82, () => {
        game.burst(enemy, point, { radius: 77, damage: enemy.damage + 7, type: 'MAGICAL' });
        if (enemy.phase === 2) {
          for (const turn of [-.8, .8]) {
            const next = game.limitTarget(point, offset(point, enemy.aim + turn, 91), 91);
            game.telegraph(enemy, { ...ring(next, 50), delay: .66, color: '#b2ccff',
              onResolve() { game.burst(enemy, next, { radius: 50, damage: enemy.damage, type: 'MAGICAL' }); } });
          }
        }
      }, magic);
    }
    if (enemy.isBoss) ai.chain = enemy.phase;
    return pounce(game, enemy, { length: enemy.isBoss ? 265 : 223, delay: .65, air: true });
  }
  circlePlayer(game, enemy, player, dt, ready ? 174 : 248);
}

function parry(game, enemy) {
  const ai = mind(enemy);
  if (!canStart(game, enemy)) return;
  ai.parryUntil = game.time + .69;
  ai.ready = game.time + 1.05;
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius, label: 'PARRY', color: '#ffd264' });
}

export function counterParry(game, enemy) {
  const ai = mind(enemy);
  ai.parryUntil = 0;
  ai.counter = true;
  ai.reaction = { due: game.time + .18, action: () => {
    ai.counter = false;
    if (!hasMeleeSlot(game, enemy)) { stagger(game, enemy, 'OPEN'); return; }
    game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius, label: 'COUNTER', color: '#ffd264' });
    game.emit('stagger', { enemy, label: 'COUNTER' });
    pounce(game, enemy, { length: 158, delay: .35 });
  } };
}

function duelist({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (react(game, enemy, player, [['shot', () => sidestep(game, enemy, player)], ['melee', () => parry(game, enemy)],
    ['cast', () => parry(game, enemy)]])) return;
  if (ai.counter || ai.parryUntil > game.time) return;
  if (ai.parryUntil) {
    ai.parryUntil = 0;
    stagger(game, enemy, 'OPEN');
    return;
  }
  const ready = canStart(game, enemy) && hasMeleeSlot(game, enemy);
  if ((ready || ai.combo > 0) && playerNear(game, enemy, ai.combo ? 148 : 93)) {
    const strike = ai.combo ?? 0;
    enemy.aim = direction(enemy, player);
    return swipe(game, enemy, enemy.aim, strike === 2 ? 113 : 86, .9, [.36, .28, .71][strike],
      { damage: enemy.damage * [1, .82, 1.45][strike], whiff: strike === 2, after() { ai.combo = (strike + 1) % 3; } });
  }
  if (ai.combo > 0) { ai.combo = 0; stagger(game, enemy, 'WHIFF'); return; }
  if (ready) steer(game, enemy, player, dt);
  else circlePlayer(game, enemy, player, dt, 121, true);
}

function howl(game, enemy) {
  const ai = mind(enemy);
  if (ai.howled || !canStart(game, enemy)) return;
  const allies = game.room.enemies.filter(other => other !== enemy && other.hp > 0);
  if (!allies.length) return;
  ai.howled = true;
  windup(game, enemy, ring(enemy, 112), .65, () => {
    for (const other of allies) game.modify(other, 'speed', { mult: 1.23, duration: 5, source: enemy });
  }, { color: '#e6b7ff' });
}

function frenzy(game, enemy) {
  const ai = mind(enemy);
  if (ai.frenzy) return;
  ai.frenzy = true;
  game.modify(enemy, 'speed', { mult: 1.31, source: 'frenzy' });
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius, label: 'FRENZY', color: '#ff9a94' });
}

function hound({ game, enemy, player, dt }) {
  if (enemy.hp <= enemy.maxHp * .35) frenzy(game, enemy);
  if (react(game, enemy, player, [['low', () => howl(game, enemy)], ['still', () => howl(game, enemy), .65]])) return;
  if (canStart(game, enemy) && hasMeleeSlot(game, enemy) && playerNear(game, enemy)) {
    return pounce(game, enemy, { length: 164, delay: mind(enemy).frenzy ? .41 : .57, drag: true });
  }
  circlePlayer(game, enemy, player, dt, canStart(game, enemy) ? 123 : 172, true);
}

function witch({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (react(game, enemy, player, [['close', () => {
    if (game.flag(enemy, 'preventsMove') || game.flag(enemy, 'preventsCast')) return;
    const away = direction(player, enemy);
    const target = gapSafe(game, enemy, offset(enemy, away + ai.side * .55, 145));
    windup(game, enemy, ring(target, 24), .32, () => {
      if (game.flag(enemy, 'preventsMove')) return;
      game.effect('burst', { ...enemy, radius: 28, color: '#bc8fe0' });
      if (game.isWalkable(target, enemy.radius)) Object.assign(enemy, target);
    }, magic);
  }], ['cast', () => sidestep(game, enemy, player), .52]])) return;
  if (canStart(game, enemy, true) && playerNear(game, enemy)) {
    const angle = leadingAim(enemy, player, 420);
    enemy.aim = angle;
    const turn = ai.turn++ % 3;
    if (!turn) {
      return windup(game, enemy, lane(enemy, angle, 330, 19), .57, () => {
        game.fire(enemy, angle, attackOptions(enemy, { speed: 420, range: 330,
          status: { id: 'slow', duration: .8, power: .26 } }));
      }, magic);
    }
    const point = game.limitTarget(enemy, offset(player, player.aim + (turn === 1 ? ai.side * .45 : 0), turn === 1 ? 72 : 0), 348);
    return windup(game, enemy, ring(point, turn === 1 ? 66 : 111), turn === 1 ? .76 : 1.38, () => {
      if (turn === 1) game.zone(enemy, point, attackOptions(enemy, { radius: 66, duration: 3.1, interval: .65,
        damage: 6, status: { id: 'slow', duration: .82, power: .39 } }));
      else game.burst(enemy, point, attackOptions(enemy, { radius: 111, damage: enemy.damage * 1.7,
        status: { id: 'silence', duration: 1.2 } }));
    }, magic);
  }
  circlePlayer(game, enemy, player, dt, 217);
}

function acolyte({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const strongest = game.room.enemies.filter(other => other.hp > 0 && other !== enemy && !other.untargetable)
    .sort((a, b) => b.maxHp - a.maxHp || a.entityId - b.entityId)[0];
  if (!strongest) {
    if (!ai.panic) {
      ai.panic = true;
      game.effect('word', { x: enemy.x, y: enemy.y - 27, label: 'PANIC', color: '#ffe4a6' });
    }
    if (distance(enemy, player) > 147 && canStart(game, enemy, true) && playerNear(game, enemy, 290)) {
      const aim = leadingAim(enemy, player, 375);
      return windup(game, enemy, lane(enemy, aim, 290, 15), .72, () =>
        game.fire(enemy, aim, attackOptions(enemy, { speed: 375, range: 290 })), magic);
    }
    circlePlayer(game, enemy, player, dt, 202);
    return;
  }
  if (canStart(game, enemy, true) && distance(enemy, strongest) < 234 && game.lineOfSight(enemy, strongest)) {
    enemy.tether = strongest;
    return windup(game, enemy, ring(strongest, strongest.radius + 12), .68, () => {
      if (strongest.hp > 0 && game.lineOfSight(enemy, strongest)) {
        if (strongest.hp < strongest.maxHp * .7) game.heal(strongest, strongest.maxHp * .12);
        else game.applyStatus(strongest, 'shield', 3.3, { source: enemy, power: 29 });
      }
      enemy.tether = null;
    }, { ...magic, color: '#ffe0a0' });
  }
  const behindAlly = offset(strongest, direction(player, strongest) + ai.side * .24, 103);
  if (game.time >= (ai.coverAt ?? 0)) {
    ai.coverAt = game.time + .4;
    const candidates = (game.room.terrain ?? []).filter(isSolid).map(feature => {
      const bounds = featureBounds(feature);
      const center = { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 };
      const length = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) / 2 + enemy.radius + 8;
      return offset(center, direction(player, center), length);
    });
    ai.cover = candidates.filter(point => game.isWalkable(point, enemy.radius) && distance(point, strongest) < 204 &&
      !game.lineOfSight(player, point) && game.lineOfSight(point, strongest))
      .sort((a, b) => distance(enemy, a) - distance(enemy, b))[0];
  }
  steer(game, enemy, ai.cover ?? behindAlly, dt);
}

// Drags the player along a warned line, then strikes what it has reeled in.
function mourner({ game, enemy, player, dt }) {
  if (canStart(game, enemy) && playerNear(game, enemy, 280)) {
    const angle = direction(enemy, player);
    const length = 300, width = 36;
    enemy.aim = angle;
    return windup(game, enemy, lane(enemy, angle, length, width), .85, () => {
      const target = game.player;
      const dx = target.x - enemy.x, dy = target.y - enemy.y;
      const along = dx * Math.cos(angle) + dy * Math.sin(angle);
      const side = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
      // A dash, a dive or a step aside slips the line.
      if (along < 0 || along > length || side > width / 2 + target.radius || target.dash || target.invulnerable > 0 ||
        target.untargetable || !game.lineOfSight(enemy, target)) return;
      const steps = 8;
      const step = Math.max(0, distance(enemy, target) - enemy.radius - target.radius - 16) / steps;
      for (let i = 1; i <= steps; i++) {
        game.schedule(i * .025, () => { if (enemy.hp > 0 && !target.dash) game.pull(target, enemy, step); });
      }
      windup(game, enemy, ring(enemy, 96), .65, () =>
        game.burst(enemy, enemy, attackOptions(enemy, { radius: 96 })), { color: '#9fe3f0', recovery: .8 });
    }, { color: '#9fe3f0' });
  }
  circlePlayer(game, enemy, player, dt, 205);
}

// Fragile and fast. One moth starting a swoop calls a second to follow from where it is.
function moth({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (canStart(game, enemy) && (ai.swoopAt ? game.time >= ai.swoopAt : playerNear(game, enemy))) {
    if (!ai.swoopAt) {
      const partner = game.room.enemies.find(other => other !== enemy && other.hp > 0 &&
        other.definition.id === 'page-moth' && canStart(game, other) && distance(other, player) < 340);
      if (partner) Object.assign(mind(partner), { swoopAt: game.time + .24, awake: true });
    }
    ai.swoopAt = 0;
    const angle = leadingAim(enemy, player, 700);
    const length = 230;
    enemy.aim = angle;
    return windup(game, enemy, lane(enemy, angle, length, enemy.radius * 2.4), enemy.definition.windup, () =>
      rush(game, enemy, angle, length, enemy.radius, enemy.damage, { air: true, missStagger: false,
        onFinish() { ai.recoverUntil = game.time + .55; } }), { color: '#f3eaa8', recovery: .2 });
  }
  circlePlayer(game, enemy, player, dt, 160);
}

// Slow and armoured. Its seal roots whoever is still standing on it.
function binder({ game, enemy, player, dt }) {
  if (canStart(game, enemy, true) && distance(enemy, player) < 92 && playerNear(game, enemy)) {
    return windup(game, enemy, ring(enemy, 100), .85, () =>
      game.burst(enemy, enemy, attackOptions(enemy, { radius: 100 })), magic);
  }
  if (canStart(game, enemy, true) && playerNear(game, enemy)) {
    const point = { x: player.x, y: player.y };
    return windup(game, enemy, ring(point, 62), 1, () => game.burst(enemy, point,
      attackOptions(enemy, { radius: 62, status: { id: 'root', duration: 1.2 } })),
    { magical: true, color: '#c8e68a', recovery: .7 });
  }
  steer(game, enemy, player, dt);
}

// A hovering mourner. Its wail is a warned ring that shoves you outward and slows you.
function weeper({ game, enemy, player, dt }) {
  if (canStart(game, enemy, true) && playerNear(game, enemy, 175)) {
    return windup(game, enemy, ring(enemy, 138), 1, () => {
      const target = game.player;
      const inside = distance(enemy, target) <= 138 + target.radius && game.lineOfSight(enemy, target);
      game.burst(enemy, enemy, attackOptions(enemy, { radius: 138, status: { id: 'slow', duration: 1.8, power: .34 } }));
      if (inside && !target.dash && !target.untargetable && target.invulnerable <= 0) game.knockback(target, enemy, 84);
    }, { magical: true, color: '#c9b6ff', recovery: .8 });
  }
  circlePlayer(game, enemy, player, dt, 225);
}

// Slow and armoured. Slams a cone, then opens the coffin it carries: two small hounds, once.
function bearer({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (canStart(game, enemy) && hasMeleeSlot(game, enemy) && playerNear(game, enemy, 118)) {
    const angle = direction(enemy, player);
    enemy.aim = angle;
    return swipe(game, enemy, angle, 124, .95, .95, { after() {
      if (ai.opened || enemy.hp <= 0) return;
      ai.opened = true;
      game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'COFFIN OPENS', color: '#d3bfe0' });
      game.schedule(.55, () => {
        if (enemy.hp <= 0 || !game.room?.enemies.includes(enemy)) return;
        for (const side of [-1, 1]) {
          const hound = game.spawnEnemy('grave-hound', { ...offset(enemy, angle + side * 1.25, 52), noLoot: true });
          if (!hound) continue;
          hound.radius = 12;
          hound.hp = hound.maxHp = 52;
          hound.damage *= .6;
          hound.armor = 0;
          hound.coffinSpawn = true;
        }
      });
    } });
  }
  if (canStart(game, enemy)) steer(game, enemy, player, dt, .85);
  else circlePlayer(game, enemy, player, dt, 120);
}

// Fast and low. Wherever it runs it leaves ash that burns for a few seconds.
function crawler({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const last = ai.lastAsh ??= { x: enemy.x, y: enemy.y };
  if (distance(last, enemy) >= 30 && game.zones.filter(zone => zone.source === enemy).length < 7) {
    ai.lastAsh = { x: enemy.x, y: enemy.y };
    game.zone(enemy, enemy, attackOptions(enemy, { radius: 21, duration: 3.4, interval: .55, damage: 4,
      status: { id: 'burn', duration: 1.2, power: 1.8 }, color: '#ff8b43', kind: 'ash' }));
  }
  if (canStart(game, enemy) && hasMeleeSlot(game, enemy) && playerNear(game, enemy)) {
    return pounce(game, enemy, { length: 150, delay: .45 });
  }
  circlePlayer(game, enemy, player, dt, canStart(game, enemy) ? 108 : 168, true);
}

// Medium and burning. Anyone close takes heat; from afar it throws a hot brick at a warned spot.
function thrall({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const reach = enemy.definition.aura;
  if (game.time >= (ai.auraAt ?? 0) && distance(enemy, game.player) <= reach + game.player.radius &&
      !game.player.untargetable && game.lineOfSight(enemy, game.player)) {
    ai.auraAt = game.time + .8;
    game.damage(enemy, game.player, enemy.damage * .22, 'MAGICAL', { secondary: true, periodic: true });
  }
  if (canStart(game, enemy) && playerNear(game, enemy, 100) && hasMeleeSlot(game, enemy)) {
    return windup(game, enemy, ring(enemy, 86), .8, () =>
      game.burst(enemy, enemy, attackOptions(enemy, { radius: 86, status: { id: 'burn', duration: 2, power: 2.4 } })),
    { color: '#ff7a3d', recovery: .6 });
  }
  if (canStart(game, enemy) && playerNear(game, enemy) && distance(enemy, player) > 96) {
    const point = game.limitTarget(enemy, { x: player.x + player.vx * .45, y: player.y + player.vy * .45 }, 300);
    return windup(game, enemy, ring(point, 33), .9, () => throwBomb(game, enemy, point, { burn: true }),
      { color: '#ff7a3d' });
  }
  if (distance(enemy, player) > 112 || !canStart(game, enemy)) steer(game, enemy, player, dt, .8);
  else circlePlayer(game, enemy, player, dt, 120);
}

// The Bell Warden's generic moves: a warned toll, a bell slam, and a rolling charge.
function warden(ctx) {
  const { game, enemy, player, dt } = ctx;
  const ai = mind(enemy);
  const state = enemy.bossState ??= { phase: 0 };
  if (state.phase !== enemy.phase) {
    state.phase = enemy.phase;
    game.emit('bossPhase', { boss: enemy, phase: state.phase });
  }
  // Fed candle light: the Warden starts by hesitating rather than striking.
  if (!ai.hesitated) {
    ai.hesitated = true;
    if (game.campaign?.data.endings.ilseFed) {
      ai.recoverUntil = game.time + 2.4;
      game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label: 'HESITATES', color: '#ffe3a0' });
    }
  }
  if (canStart(game, enemy) && playerNear(game, enemy, 330)) {
    const step = ai.turn++ % (3 + Math.min(1, enemy.phase));
    const angle = direction(enemy, player);
    enemy.aim = angle;
    if (step === 0) {
      return windup(game, enemy, ring(enemy, 150), 1.05, () => {
        game.burst(enemy, enemy, attackOptions(enemy, { radius: 150, damage: enemy.damage * .9 }));
        if (enemy.phase > 0) for (const turn of [-1, 1]) {
          const point = game.limitTarget(enemy, offset(enemy, angle + turn * .7, 190), 190);
          game.telegraph(enemy, { ...ring(point, 54), delay: .7, color: '#ffe0a0',
            onResolve() { game.burst(enemy, point, attackOptions(enemy, { radius: 54, damage: enemy.damage * .7 })); } });
        }
      }, { recovery: .9 });
    }
    if (step === 1) {
      return swipe(game, enemy, angle, 150, 1, .9, { damage: enemy.damage * 1.2, whiff: true });
    }
    if (step === 2) return pounce(game, enemy, { length: 255, delay: .8, wallStun: true });
    return windup(game, enemy, ring(player, 80), .85, () =>
      game.burst(enemy, { x: player.x, y: player.y }, attackOptions(enemy, { radius: 80, damage: enemy.damage })), magic);
  }
  steer(game, enemy, player, dt, .75);
}

export function enemyDefense(game, source, target, type, options, amount) {
  // A boss stuck after a big move takes a quarter more.
  if (game.time < (target.openUntil ?? 0)) amount *= 1.25;
  if (!target.definition.poise) return amount;
  const ai = mind(target);
  if (target.untargetable) return 0;
  if (game.time < (ai.staggerUntil ?? 0) || game.time < (ai.groundedUntil ?? 0)) return amount * 1.25;
  if (!options.defensePreview && options.guardBreak && !target.isBoss &&
      (target.definition.id === 'shellback' || ai.parryUntil > game.time)) {
    if (!(ai.guardBrokenUntil > game.time)) {
      game.effect('word', { x: target.x, y: target.y - 29, label: 'GUARD BROKEN', color: '#ffcf8a' });
    }
    ai.parryUntil = 0;
    ai.guardBrokenUntil = game.time + .68;
  }
  if (source?.side === 'player' && options.projectile && target.affixes.length && !options.defensePreview &&
      eliteReflects(game, target, type, options.projectile)) return 0;
  if (source?.side === 'player' && !options.periodic && ai.parryUntil > game.time && !options.guardBreak) {
    if (!options.defensePreview) counterParry(game, target);
    return 0;
  }
  const incoming = options.projectile ? options.projectile.angle + Math.PI : source ? direction(target, source) : Infinity;
  if (target.definition.id === 'shellback' && source?.side === 'player' && type !== 'PURE' &&
      !options.periodic && !options.guardBreak && !(ai.guardBrokenUntil > game.time) &&
      !game.flag(target, 'preventsAttack') && angleBetween(target.aim, incoming) < 1.04) {
    if (!options.defensePreview && (ai.blockWordAt ?? 0) <= game.time) {
      ai.blockWordAt = game.time + .25;
      game.effect('word', { x: target.x, y: target.y - 29, label: 'BLOCK', color: '#c9eac1' });
    }
    return 0;
  }
  return ai.frenzy ? amount * 1.2 : amount;
}

export function enemyHurt(game, target, amount, poise = 1) {
  if (!target.definition.poise || target.hp <= 0) return;
  wakePack(game, target);
  const ai = mind(target);
  if (target.definition.id === 'gumroot' && !target.blobParent && !ai.splits && target.hp <= target.maxHp * .5) {
    cancelAction(target);
    ai.splits = 1;
    split(game, target, false);
    ai.recoverUntil = game.time + .6;
    if (ai.children) return;
  }
  if (target.definition.id === 'grave-hound' && target.hp <= target.maxHp * .35) frenzy(game, target);
  if (ai.staggerUntil > game.time) return;
  const sturdy = target.affixes.reduce((total, affix) => total / (affix.poiseMult ?? 1), 1);
  ai.poise = ((ai.poiseUntil ?? 0) > game.time ? ai.poise : 0) + amount * poise * sturdy;
  ai.poiseUntil = game.time + .73;
  if (ai.poise >= target.definition.poise * (1 + (Math.max(1, game.room.screen.danger) - 1) * .05)) stagger(game, target);
}

export function enemyDied(game, dead) {
  if (dead && !dead.isBoss) {
    if (dead.definition.death) game.effect('death', { x: dead.x, y: dead.y, radius: dead.radius, color: dead.definition.color,
      death: dead.definition.death, role: dead.definition.role });
    eliteDied(game, dead);
  }
  for (const ally of game.room.enemies) {
    if (ally.hp > 0 && ally.definition.id === 'grave-hound') frenzy(game, ally);
  }
}

const scripts = {
  'bramble-stalker': bramble, gumroot, 'rust-tinker': tinker, 'marsh-diver': diver, shellback,
  'storm-harpy': harpy, 'lantern-duelist': duelist, 'grave-hound': hound, 'bog-witch': witch,
  'candle-acolyte': acolyte, 'tide-mourner': mourner, 'page-moth': moth, binder,
  weeper, 'hearse-bearer': bearer, 'ash-crawler': crawler, 'kiln-thrall': thrall
};

// The Matriarch keeps her harpy moves; she only learns to answer habits with them.
const matriarchReading = {
  healing: { label: 'Not while I ring', title: 'Toll', move(game, enemy, player) {
    const point = { x: player.x, y: player.y };
    windup(game, enemy, ring(point, 77), .7, () =>
      game.burst(enemy, point, { radius: 77, damage: enemy.damage, type: 'MAGICAL' }), magic);
  } },
  spamming: { label: 'The same note', title: 'Echoed Dive', move(game, enemy) {
    sidestep(game, enemy, game.quarry());
    pounce(game, enemy, { length: 240, delay: .6, air: true });
  } },
  range: { label: 'No tower is far', title: 'Long Dive', move(game, enemy) {
    pounce(game, enemy, { length: 340, delay: .65, air: true });
  } }
};

function matriarch(ctx) {
  const { game, enemy, player } = ctx;
  const ai = mind(enemy);
  const state = enemy.bossState ??= { phase: 0, move: null, reading: newReading() };
  if (state.phase !== enemy.phase) {
    state.phase = enemy.phase;
    game.emit('bossPhase', { boss: enemy, phase: state.phase });
  }
  watchPlayer(game, enemy, state.reading, player);
  if (!ai.action && !ai.motion) state.move = null;
  const free = !ai.action && !ai.motion && !ai.chainAt && !(ai.groundedUntil > game.time);
  const answer = free && claimHabit(game, enemy, state.reading, player, matriarchReading);
  if (answer) {
    answer.move(game, enemy, player);
    state.move = ai.action ? answer.title : null;
    return;
  }
  update(ctx, harpy);
  if (ai.action || ai.motion) state.move ??= ai.action?.tell.shape === 'circle' ? 'Toll' : 'Dive';
}

export function update(ctx, script) {
  const { game, enemy, player, dt } = ctx;
  const ai = mind(enemy);
  const stunned = game.flag(enemy, 'preventsAttack');
  if (stunned || (ai.action?.magical && game.flag(enemy, 'preventsCast'))) {
    if (ai.action || ai.motion || ai.parryUntil) stagger(game, enemy, 'INTERRUPTED');
    enemy.tether = null;
    return;
  }
  if (ai.staggerUntil > game.time) return;
  if (!enemy.isBoss && !aware(game, enemy, player, dt)) return;
  const canSee = !player.hidden && game.lineOfSight(enemy, player);
  if (canSee || distance(enemy, player) < 65) ai.lastSeen = { x: player.x, y: player.y };
  const goal = player.hidden ? ai.lastSeen ?? ai.home : player;
  const desired = direction(enemy, goal);
  if (ai.evade?.until > game.time) {
    game.move(enemy, Math.cos(ai.evade.angle) * dt * 390, Math.sin(ai.evade.angle) * dt * 390, { slide: false });
    return;
  }
  if (ai.action) {
    enemy.windup = Math.max(0, ai.action.tell.remaining);
    ai.action.track?.(dt);
    return;
  }
  if (ai.motion) {
    if (game.flag(enemy, 'preventsMove')) { stagger(game, enemy, 'INTERRUPTED'); return; }
    progressRush(game, enemy, dt);
    return;
  }
  if (enemy.definition.id === 'shellback') {
    const delta = Math.atan2(Math.sin(desired - enemy.aim), Math.cos(desired - enemy.aim));
    enemy.aim += Math.sign(delta) * Math.min(Math.abs(delta), dt * 1.38);
  } else enemy.aim = desired;
  if (ai.recoverUntil <= game.time || (enemy.definition.behavior === 'gumroot' && ai.children)) {
    script(goal === player || ai.children ? ctx : { ...ctx, player: { ...player, ...goal, vx: 0, vy: 0 } });
  }
}

export const behaviors = [...Object.entries(scripts).map(([id, script]) => ({
  id, update(ctx) { update(ctx, script); }
})), { id: 'bell-tower-matriarch', update: matriarch },
  { id: 'bell-warden', update(ctx) { update(ctx, warden); } }, ...bossBehaviors];
