// Drowned Lagoon (danger 2, loss). Basic hit 15% of a hero; heavy attacks use telegraphs of .6 s or more.
// Every attack warns first with the shape named in `definition.attacks`, and a stagger cancels it.
//
// tide-mourner (controller). Keeps about 200 px away and circles. At range it casts drag-line: a wide pulling
//   line (.85 s). If the line catches you it hauls you in and a wail ring (.65 s) goes off at its feet; if the
//   wail also hits, it drags a second time (second-drag, the same line again). Close up (under 120 px) it skips
//   the line and wails at once, then backs off. Beat it: dash, dive or just step sideways out of the line, and
//   leave the wail ring the moment you land. Never stand in a line twice.
// marsh-diver (skirmisher, aquatic). Sinks and follows you as a ripple (spit between dives). The ripple tracks you
//   until the last .37 s, then locks; it surfaces there with a ring slam (1.05 s). A dash during the dive makes the
//   ripple lag. It spits a lane shot after surfacing. Surfacing leaves it open for 1.2 s (+25% damage taken): hit it
//   right after the slam. If it surfaces on dry land it is stranded and staggers.
// bell-hand (zoner, magic). Stays on the far side of you from its allies, so its toll pushes you toward them. Toll is
//   two growing pulses (inner 80, outer 135, heavy), each shoving you outward. Between tolls it flicks ring-shot
//   lanes. If you close in under 135 px it tolls at once. Beat it: fight it from the side or with your back to
//   the open room, never between it and its pack; step out of the inner pulse before the outer one lands.
// barnacle-knight (tank, formation). Knights advance as one line behind the lowest-id knight. While the line holds and
//   it faces you its shield gives +24 armor. It lowers the shield to thrust (lane, .6 s) or sweep (arc, .65 s).
//   Pull one more than 170 px from the line and it breaks (BROKEN): no shield bonus and it runs faster, alone.
//   Beat it: split the line, then hit it as it thrusts or sweeps.
import { bestiary } from '../legacy.js';
import { direction, distance } from '../../engine/math.js';
import { update } from '../behaviors.js';
import { angleBetween, circlePlayer, formationAdvance, leadingAim, mind, retreatToRange, stagger, steer } from '../awareness.js';
import { onTerrain } from '../../world/terrain.js';
import { MIN_TELL, arc, canStart, glyph, inflict, lane, pullLine, ring, tellColor, windup } from '../combat.js';
import { isRetreating, rangedPoint, requestAttack, retreatCheck } from '../squad.js';
import { reworked, rosterEnemy } from './kit.js';

const land = 'lagoon';
const old = id => bestiary.find(enemy => enemy.id === id);

// ---- Helpers shared by the four late land files ---------------------------------------------------------------
export const sees = (game, enemy, range) => {
  const player = game.quarry();
  return distance(enemy, player) <= range && !player.hidden && game.lineOfSight(enemy, player);
};
// A dashing, invulnerable or hidden-in-water player cannot be hit or dragged.
export const slips = target => Boolean(target.dash || target.invulnerable > 0 || target.untargetable);
export const behavior = (id, script, watch) => ({ id, update(ctx) { watch?.(ctx); update(ctx, script); } });
// Is `target` inside a lane from the enemy along `angle`?
export function inLane(enemy, target, angle, length, half) {
  const dx = target.x - enemy.x, dy = target.y - enemy.y;
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const side = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
  return along >= 0 && along <= length + target.radius && side <= half + target.radius;
}
export const inside = (center, target, radius) => distance(center, target) <= radius + target.radius;
export const word = (game, enemy, label, color = '#ffe19d') =>
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label, color });
export const livingAllies = (game, enemy) => game.room.enemies.filter(other => other !== enemy && other.hp > 0 && !other.isBoss);
export const lead = (player, seconds) => ({ x: player.x + (player.vx ?? 0) * seconds, y: player.y + (player.vy ?? 0) * seconds });
export const heavyHit = 1.25;

// Several telegraphs at once that detonate in order (glyph tiles). One action: a stagger cancels every tile.
export function tiles(game, enemy, list, { radius = 40, damage = enemy.damage, type = 'MAGICAL', color = tellColor(type),
  recovery = .55, status, onEach } = {}) {
  const ai = mind(enemy);
  const action = { magical: type === 'MAGICAL', started: game.time, delay: list[0].delay };
  ai.action = action;
  ai.tells = [];
  enemy.hidden = false;
  enemy.windup = list[0].delay;
  const last = list.length - 1;
  list.forEach((tile, index) => {
    const tell = game.telegraph(enemy, { ...glyph(tile.point, radius), delay: Math.max(tile.delay, MIN_TELL.fast), color, onResolve() {
      if (ai.action !== action) return;
      game.burst(enemy, tile.point, { radius, damage, type, ...(status && { status }) });
      onEach?.(tile, index);
      if (index < last) return;
      ai.action = null;
      ai.tells = null;
      enemy.windup = 0;
      ai.strikeUntil = game.time + .16;
      ai.recoverUntil = game.time + recovery;
      ai.ready = game.time + enemy.definition.cooldown;
    } });
    if (tell) ai.tells.push(tell);
  });
  if (ai.tells.length < list.length) {
    for (const tell of ai.tells) tell.cancel();
    ai.tells = null;
    ai.action = null;
    enemy.windup = 0;
    return false;
  }
  action.tell = ai.tells[last];
  enemy.revealedUntil = game.time + list[last].delay + recovery + .25;
  return true;
}

// ---- tide-mourner --------------------------------------------------------------------------------------------
const DRAG = { length: 310, width: 36 };

function drag(game, enemy, drags) {
  const target = game.quarry();
  const angle = direction(enemy, target);
  enemy.aim = angle;
  windup(game, enemy, pullLine(enemy, angle, DRAG.length, DRAG.width), .85, () => {
    const player = game.quarry();
    if (!inLane(enemy, player, angle, DRAG.length, DRAG.width / 2) || slips(player) || !game.lineOfSight(enemy, player)) return;
    game.damage(enemy, player, enemy.damage * .5, enemy.definition.type);
    inflict(game, enemy, player, 'pull', .35);
    const steps = 8;
    const step = Math.max(0, distance(enemy, player) - enemy.radius - player.radius - 18) / steps;
    for (let i = 1; i <= steps; i++) game.schedule(i * .025, () => { if (enemy.hp > 0 && !player.dash) game.pull(player, enemy, step); });
    game.schedule(.22, () => { if (enemy.hp > 0) wail(game, enemy, drags + 1); });
  }, { color: '#9fe3f0', heavy: true, recovery: .3 });
}

// A wail ring at its feet. After a drag, a wail that also hits starts a second drag.
function wail(game, enemy, drags) {
  if (enemy.hp <= 0 || mind(enemy).action) return;
  windup(game, enemy, ring(enemy, 96), .65, () => {
    const player = game.quarry();
    const caught = inside(enemy, player, 96) && !slips(player);
    game.burst(enemy, enemy, { radius: 96, damage: enemy.damage * heavyHit, type: enemy.definition.type });
    if (caught && drags >= 1 && drags < 2 && enemy.hp > 0) game.schedule(.3, () => { if (enemy.hp > 0 && !mind(enemy).action) drag(game, enemy, drags); });
  }, { color: '#9fe3f0', heavy: true, recovery: drags ? .8 : .45 });
}

function mournerScript({ game, enemy, player, dt }) {
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 260, 1.1);
  const gap = distance(enemy, player);
  if (canStart(game, enemy) && sees(game, enemy, 300)) {
    if (gap < 120 && requestAttack(game, enemy, .65)) return wail(game, enemy, 0);
    if (gap >= 120 && requestAttack(game, enemy, .85)) return drag(game, enemy, 0);
  }
  if (gap < 150) retreatToRange(game, enemy, player, dt, 190, 1.05);
  else circlePlayer(game, enemy, player, dt, 215);
}

// ---- marsh-diver ---------------------------------------------------------------------------------------------
const shoal = (game, enemy) => (game.room.terrain ?? []).filter(feature => feature.kind === 'shallow' &&
  game.isWalkable(feature, enemy.radius)).sort((a, b) => distance(enemy, a) - distance(enemy, b))[0];

function diverScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (game.time < (ai.strandedUntil ?? 0)) return;
  if (ai.spit) {
    if (canStart(game, enemy, true) && sees(game, enemy, 345) && requestAttack(game, enemy, .53)) {
      ai.spit = false;
      const angle = leadingAim(enemy, player, 440);
      enemy.aim = angle;
      return windup(game, enemy, lane(enemy, angle, 345, 16), .53, () => game.fire(enemy, angle,
        { speed: 440, range: 345, damage: enemy.damage * .8, type: 'MAGICAL', color: '#a4f5ea' }), { magical: true, color: '#a4f5ea' });
    }
    const bank = shoal(game, enemy);
    if (bank && distance(enemy, bank) > 22) steer(game, enemy, bank, dt);
    else circlePlayer(game, enemy, player, dt, 192);
    if (game.time > (ai.spitUntil ?? 0)) ai.spit = false;
    return;
  }
  if (canStart(game, enemy) && sees(game, enemy, 265) && requestAttack(game, enemy, 1.05)) {
    const ripple = { x: player.x, y: player.y };
    ai.lastGround = { x: enemy.x, y: enemy.y };
    windup(game, enemy, ring(ripple, 58), 1.05, () => {
      enemy.untargetable = false;
      const landing = game.groundPoint(ripple, enemy.radius);
      if (game.flag(enemy, 'preventsMove')) Object.assign(enemy, ai.lastGround);
      else if (game.isWalkable(landing, enemy.radius)) Object.assign(enemy, landing);
      game.burst(enemy, enemy, { radius: 58, damage: enemy.damage * heavyHit, type: enemy.definition.type });
      ai.spit = true;
      ai.spitUntil = game.time + 3.2;
      ai.ready = game.time + .48;
      enemy.openUntil = game.time + 1.2;
      word(game, enemy, 'SURFACED', '#a4f5ea');
      if (!onTerrain(game.room, enemy, 'shallow', 'deep')) {
        ai.strandedUntil = game.time + 1.35;
        enemy.openUntil = 0; // stranded already takes the stagger bonus
        stagger(game, enemy, 'STRANDED');
      }
    }, { recovery: .4, color: '#a4f5ea', heavy: true });
    if (!ai.action) return;
    enemy.untargetable = true;
    ai.action.track = nextDt => {
      if (ai.action.tell.remaining < .37) return;
      const dodging = game.time - (game.player.dashedAt ?? -Infinity) < .5;
      const goal = game.limitTarget(enemy, game.quarry(), 270);
      const angle = direction(ripple, goal);
      Object.assign(ripple, { x: ripple.x + Math.cos(angle) * Math.min(distance(ripple, goal), 235 * nextDt * (dodging ? .35 : 1)),
        y: ripple.y + Math.sin(angle) * Math.min(distance(ripple, goal), 235 * nextDt * (dodging ? .35 : 1)) });
      Object.assign(ai.action.tell, ripple);
      if (!game.flag(enemy, 'preventsMove')) steer(game, enemy, ripple, nextDt, 1.35);
    };
    return;
  }
  circlePlayer(game, enemy, player, dt, 156);
}

// ---- bell-hand -----------------------------------------------------------------------------------------------
function toll(game, enemy) {
  const push = (radius, mult, shove) => {
    const player = game.quarry();
    const hit = inside(enemy, player, radius) && !slips(player) && game.lineOfSight(enemy, player);
    game.burst(enemy, enemy, { radius, damage: enemy.damage * mult, type: 'MAGICAL' });
    if (hit && player.hp > 0) game.knockback(player, enemy, shove);
  };
  windup(game, enemy, ring(enemy, 80), .7, () => {
    push(80, .7, 54);
    if (enemy.hp <= 0) return;
    windup(game, enemy, ring(enemy, 135), .6, () => push(135, .9, 70),
      { magical: true, heavy: true, color: '#d8c58d', recovery: .9 });
  }, { magical: true, heavy: true, color: '#d8c58d', recovery: .25 });
}

function bellScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 260, 1.1);
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, 290)) {
    if ((gap < 135 || ai.turn % 3 === 2) && requestAttack(game, enemy, .7)) { ai.turn++; return toll(game, enemy); }
    if (requestAttack(game, enemy, .5)) {
      ai.turn++;
      const angle = leadingAim(enemy, player, 420);
      enemy.aim = angle;
      return windup(game, enemy, lane(enemy, angle, 290, 18), .5, () => game.fire(enemy, angle,
        { speed: 420, range: 290, damage: enemy.damage * .8, type: 'MAGICAL', color: '#d8c58d' }), { magical: true, color: '#d8c58d' });
    }
  }
  // Stand so that you are between it and its pack: the toll then shoves you toward them.
  const pack = livingAllies(game, enemy);
  if (gap < 120) return void retreatToRange(game, enemy, player, dt, 200, 1.05);
  if (pack.length) {
    const center = { x: pack.reduce((s, o) => s + o.x, 0) / pack.length, y: pack.reduce((s, o) => s + o.y, 0) / pack.length };
    const away = direction(center, player);
    const spot = game.limitTarget(player, { x: player.x + Math.cos(away) * 190, y: player.y + Math.sin(away) * 190 }, 190);
    if (distance(enemy, spot) > 30) return steer(game, enemy, spot, dt, .85);
    return;
  }
  const spot = rangedPoint(game, enemy, player, 210);
  if (distance(enemy, spot) > 30) steer(game, enemy, spot, dt, .8);
}

// ---- barnacle-knight -----------------------------------------------------------------------------------------
function knightWatch({ game, enemy, player }) {
  const ai = mind(enemy);
  ai.baseArmor ??= enemy.armor;
  const guarded = !ai.broken && !ai.action && !ai.motion && game.time >= (ai.staggerUntil ?? 0) &&
    angleBetween(enemy.aim ?? 0, direction(enemy, player)) < 1.05;
  enemy.armor = ai.baseArmor + (guarded ? 24 : 0);
  if (ai.broken) game.applyStatus(enemy, 'haste', .3, { source: enemy, power: .22 });
}

function thrustAttack(game, enemy, angle) {
  const length = enemy.definition.reach + 14;
  enemy.aim = angle;
  windup(game, enemy, lane(enemy, angle, length, 34), .6, () =>
    game.thrust(enemy, angle, { range: length, width: 34, damage: enemy.damage, type: 'PHYSICAL' }), { heavy: true, recovery: .6 });
}

function sweepAttack(game, enemy, angle) {
  const reach = 92;
  enemy.aim = angle;
  windup(game, enemy, arc(enemy, angle, reach, 1.1), .65, () => {
    const player = game.quarry();
    const hit = distance(enemy, player) <= reach + player.radius && angleBetween(angle, direction(enemy, player)) <= 1.1 && !slips(player);
    game.arc(enemy, angle, { range: reach, spread: 1.1, damage: enemy.damage * .8, type: 'PHYSICAL' });
    if (hit && player.hp > 0) game.knockback(player, enemy, 46);
  }, { heavy: true, recovery: .6 });
}

function knightScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const gap = distance(enemy, player);
  const reach = enemy.definition.reach;
  if (canStart(game, enemy) && sees(game, enemy, reach + 30) && requestAttack(game, enemy, .65)) {
    const angle = direction(enemy, player);
    return gap < 70 || ai.turn++ % 2 ? sweepAttack(game, enemy, angle) : thrustAttack(game, enemy, angle);
  }
  const state = formationAdvance(game, enemy, player, dt, .75);
  if (state === 'broken' || ai.broken) {
    ai.broken = true;
    steer(game, enemy, player, dt, 1);
  }
}

export const enemies = [
  reworked(land, old('tide-mourner'), { role: 'controller', reach: 90, behavior: 'lagoon-tide-mourner',
    attacks: [{ id: 'drag-line', telegraph: .85, shape: 'line', heavy: true }, { id: 'wail-burst', telegraph: .65, shape: 'ring', heavy: true },
      { id: 'second-drag', telegraph: .85, shape: 'line', heavy: true }],
    weakness: 'A dash, dive or step aside slips the line; leave the wail ring at once.', death: 'tide-splash' }),
  reworked(land, old('marsh-diver'), { role: 'skirmisher', reach: 58, behavior: 'lagoon-marsh-diver',
    attacks: [{ id: 'surface-slam', telegraph: 1.05, shape: 'ring', heavy: true }, { id: 'spit', telegraph: .53, shape: 'lane' }],
    weakness: 'Open to +25% damage for 1.2 s after it surfaces; stranded on dry land.', death: 'ripple' }),
  rosterEnemy(land, { id: 'bell-hand', name: 'Bell Hand', role: 'zoner', hp: 130, speed: 85, radius: 18, armor: 6, resist: 20,
    color: '#c8b27a', range: 290, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'toll', telegraph: .7, shape: 'ring', heavy: true }, { id: 'ring-shot', telegraph: .5, shape: 'lane' }],
    weakness: 'Its pulse pushes you: fight it from the side, not between it and its pack.', death: 'bell-clang' }),
  rosterEnemy(land, { id: 'barnacle-knight', name: 'Barnacle Knight', role: 'tank', hp: 210, speed: 78, radius: 22, armor: 26, resist: 12,
    color: '#8fb0a8', reach: 100, heavy: true, poise: 58, formation: 'barnacle',
    attacks: [{ id: 'spear-thrust', telegraph: .6, shape: 'lane', heavy: true }, { id: 'shield-sweep', telegraph: .65, shape: 'arc', heavy: true }],
    weakness: 'Split the line and it breaks formation; its shield drops when it thrusts.', death: 'shell-crack' })
];
export const behaviors = [
  behavior('lagoon-tide-mourner', mournerScript),
  behavior('lagoon-marsh-diver', diverScript),
  behavior('bell-hand', bellScript),
  behavior('barnacle-knight', knightScript, knightWatch)
];
