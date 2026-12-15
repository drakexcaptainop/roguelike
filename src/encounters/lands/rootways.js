// Rootways (danger 2): under the ground. Basic hit about 15% of a hero (heavy hitters x1.5).
//
// BURROW GRUB (skirmisher, ambusher). Digs under the floor (untargetable, hidden) and a glyph marker (.85 s)
//   creeps after you; it locks in for the last .4 s, then the grub erupts there with a burst. After erupting it
//   is helpless for 1.3 s and takes +25% damage. On the surface it bites with a cone (.4 s) and digs again
//   every ~4.5 s. Reacts to: where you are (the marker follows). Beat it: walk out of the glyph once it locks,
//   then hit the grub as it lies there.
// SPORE PUFFER (zoner). Floats at range. It drops a spore cloud (.6 s warning, then a 5.5 s cloud that ticks
//   damage and slows; two clouds at most) and fires puff shots down warned lanes (.45 s). When it dies it pops:
//   a ring is shown for .7 s, then it bursts and leaves one more cloud. Reacts to: your distance (backs off when
//   you close in). Beat it: stay out of clouds and kill it where you want the pop to land, away from your feet.
// KNOT WARDEN (tank). A heavy bark shield on its front blocks most damage; it turns slowly (about 1.1 rad/s) and
//   its back is open (+25% damage and no shield). Shield bash: arc (.65 s) that knocks you back. Root slam: ring
//   (.7 s) that roots you for .7 s, which it uses when you circle to its side or back. Beat it: circle behind it
//   (stay out of the slam ring until it has just swung) and hit it in the back.
// ROOTWEAVER (controller). Frail, keeps range. Vine root: a glyph at your feet (.7 s); if you are still in it
//   when it lands you take a hit and are rooted .9 s, marked, and nearby allies attack at once. It cannot vine
//   again for 5.5 s, and a missed vine leaves it open for 1 s (+25% damage). Lash: a warned lane bolt (.5 s).
//   Beat it: dash or step out of the glyph, then rush the weaver.
import { direction, distance } from '../../engine/math.js';
import { angleBetween, leadingAim, mind, offset, retreatToRange, steer, strafe } from '../awareness.js';
import { canStart, glyph, hazard, inflict, lane, puddle, ring, tellColor, windup } from '../combat.js';
import { flankPoint, isMelee, isRetreating, rangedPoint, releaseAttack, requestAttack, retreatCheck, squadOf, STRIKE_GAP } from '../squad.js';
import { swipe, update } from '../behaviors.js';
import { rosterEnemy } from './kit.js';

const land = 'rootways';
export const enemies = [
  rosterEnemy(land, { id: 'burrow-grub', name: 'Burrow Grub', role: 'skirmisher', hp: 115, speed: 140, radius: 15, armor: 6, resist: 8,
    color: '#d9b36a', reach: 66, spawnTag: 'grass', cooldown: 1.6,
    attacks: [{ id: 'erupt', telegraph: .85, shape: 'glyph' }, { id: 'bite', telegraph: .4, shape: 'cone' }],
    weakness: 'Helpless for a moment after it erupts.', death: 'dirt-burst' }),
  rosterEnemy(land, { id: 'spore-puffer', name: 'Spore Puffer', role: 'zoner', hp: 120, speed: 80, radius: 19, armor: 4, resist: 12,
    color: '#c9e07a', range: 280, melee: false, type: 'MAGICAL', cooldown: 2,
    attacks: [{ id: 'spore-cloud', telegraph: .6, shape: 'puddle' }, { id: 'puff-shot', telegraph: .45, shape: 'lane' }],
    weakness: 'Pops when killed: choose where it dies.', death: 'spore-pop',
    hooks: { onDamaged({ game, owner }) { if (owner.hp <= 0) pop(game, owner); } } }),
  rosterEnemy(land, { id: 'knot-warden', name: 'Knot Warden', role: 'tank', hp: 240, speed: 70, radius: 24, armor: 24, resist: 10,
    color: '#8a6a4a', reach: 92, heavy: true, poise: 60, cooldown: 2,
    attacks: [{ id: 'shield-bash', telegraph: .65, shape: 'arc', heavy: true }, { id: 'root-slam', telegraph: .7, shape: 'ring', heavy: true }],
    weakness: 'Slow to turn; its back is open.', death: 'splinter' }),
  rosterEnemy(land, { id: 'rootweaver', name: 'Rootweaver', role: 'controller', hp: 120, speed: 95, radius: 16, armor: 4, resist: 18,
    color: '#7fc08a', range: 300, melee: false, type: 'MAGICAL', spawnTag: 'far', cooldown: 2,
    attacks: [{ id: 'vine-root', telegraph: .7, shape: 'glyph' }, { id: 'lash', telegraph: .5, shape: 'lane' }],
    weakness: 'Frail: dash the vine and punish.', death: 'vine-wilt' })
];

// A fresh squad grant for this attack: an old one (from an attack that was staggered away) would hide its real strike time.
// Strikes land on whole simulation steps, so the squad's spacing gets a small margin.
const ask = (game, enemy, delay) => {
  releaseAttack(game, enemy);
  const at = game.time + delay;
  if (squadOf(game).grants.some(grant => grant.enemy !== enemy && Math.abs(grant.at - at) < STRIKE_GAP + .03)) return false;
  return requestAttack(game, enemy, delay);
};
const sees = (game, enemy, player, range = Infinity) =>
  distance(enemy, player) <= range && !player.hidden && game.lineOfSight(enemy, player);
const colorOf = enemy => tellColor(enemy.definition.type);
const word = (game, enemy, label, color = '#fff0af') =>
  game.effect('word', { x: enemy.x, y: enemy.y - enemy.radius * 2, label, color });
const open = (game, enemy, seconds) => { enemy.openUntil = Math.max(enemy.openUntil ?? 0, game.time + seconds); };
const regroup = (game, enemy, player, dt) => {
  if (retreatCheck(game, enemy)) return true;
  if (!isRetreating(game, enemy)) return false;
  retreatToRange(game, enemy, player, dt, 260, 1.1);
  return true;
};
const cloudsOf = (game, enemy) => game.zones.filter(zone => zone.source === enemy && zone.remaining > 0).length;

function grub({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  if (regroup(game, enemy, player, dt)) return;
  ai.burrowAt ??= game.time + .8;
  const gap = distance(enemy, player);
  if (canStart(game, enemy) && game.time >= ai.burrowAt && sees(game, enemy, player, 400) && gap > reach + 30 && ask(game, enemy, .85)) {
    return burrow(game, enemy, player, ai);
  }
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + 6) && ask(game, enemy, .4)) {
    enemy.aim = direction(enemy, player);
    return swipe(game, enemy, enemy.aim, reach, .85, .4, { damage: enemy.damage * .9, color: colorOf(enemy), after() { releaseAttack(game, enemy); } });
  }
  if (canStart(game, enemy)) steer(game, enemy, flankPoint(game, enemy, player, reach * 1.2), dt, .95);
  else strafe(game, enemy, player, dt, 150);
}

// The marker creeps after the player (190 px/s) and locks for the last .4 s; the grub tunnels to it unseen.
function burrow(game, enemy, player, ai) {
  const point = game.limitTarget(enemy, { x: player.x, y: player.y }, 420);
  windup(game, enemy, glyph(point, 52), .85, () => {
    releaseAttack(game, enemy);
    enemy.untargetable = false;
    const landing = game.groundPoint(point, enemy.radius);
    Object.assign(enemy, landing);
    game.burst(enemy, landing, { radius: 52, damage: enemy.damage * 1.2, type: enemy.definition.type });
    ai.burrowAt = game.time + 4.5;
    ai.recoverUntil = game.time + 1.3;
    open(game, enemy, 1.3);
    word(game, enemy, 'ERUPTS', '#f0d9a0');
  }, { color: colorOf(enemy), recovery: 1.3 });
  if (!ai.action) return;
  enemy.untargetable = true;
  word(game, enemy, 'DIGS', '#d9b36a');
  const { tell } = ai.action;
  ai.action.track = nextDt => {
    if (tell.remaining >= .4) {
      const goal = game.quarry();
      const angle = direction(point, goal);
      Object.assign(point, offset(point, angle, Math.min(distance(point, goal), 190 * nextDt)));
      Object.assign(tell, point);
    }
    if (!game.flag(enemy, 'preventsMove') && distance(enemy, point) > 6) steer(game, enemy, point, nextDt, 2.2);
  };
}

function pop(game, enemy) {
  if (enemy.popped) return;
  enemy.popped = true;
  const point = { x: enemy.x, y: enemy.y };
  game.telegraph(enemy, { ...ring(point, 78), delay: .7, color: '#c9e07a', persistOnDeath: true, onResolve() {
    game.burst(enemy, point, { radius: 78, damage: enemy.damage, type: 'MAGICAL', color: '#c9e07a' });
    hazard(game, enemy, point, { radius: 62, duration: 4, interval: .6, damage: enemy.damage * .25, type: 'MAGICAL', style: 'puddle',
      color: '#c9e07a', status: { id: 'slow', duration: .6, power: .2 } });
  } });
}

function puffer({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { range } = enemy.definition;
  if (regroup(game, enemy, player, dt)) return;
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, player, range)) {
    const cloud = ai.turn % 2 === 0 && cloudsOf(game, enemy) < 2;
    if (ask(game, enemy, cloud ? .6 : .45)) {
      ai.turn++;
      if (cloud) {
        const point = game.limitTarget(enemy, { x: player.x + (player.vx ?? 0) * .5, y: player.y + (player.vy ?? 0) * .5 }, range);
        return windup(game, enemy, puddle(point, 62), .6, () => {
          releaseAttack(game, enemy);
          hazard(game, enemy, point, { radius: 58, duration: 5.5, interval: .6, damage: enemy.damage * .28, type: 'MAGICAL', style: 'puddle',
            color: '#c9e07a', status: { id: 'slow', duration: .6, power: .25 } });
        }, { magical: true, color: '#c9e07a', recovery: .5 });
      }
      const angle = leadingAim(enemy, player, 380);
      enemy.aim = angle;
      return windup(game, enemy, lane(enemy, angle, range, 18), .45, () => {
        releaseAttack(game, enemy);
        game.fire(enemy, angle, { speed: 380, range, damage: enemy.damage, type: 'MAGICAL', color: '#c9e07a' });
      }, { magical: true, color: '#c9e07a', recovery: .4 });
    }
  }
  if (gap < range * .45) return void retreatToRange(game, enemy, player, dt, range * .55, 1.1);
  const spot = rangedPoint(game, enemy, player, range * .7);
  if (gap > range * .95) steer(game, enemy, player, dt, .85);
  else if (distance(enemy, spot) > 24) steer(game, enemy, spot, dt, .8);
}

function warden({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { reach } = enemy.definition;
  const gap = distance(enemy, player);
  const toPlayer = direction(enemy, player);
  const off = angleBetween(ai.facing, toPlayer);
  if (canStart(game, enemy) && sees(game, enemy, player, reach + player.radius + 14)) {
    if (off < 1 && ask(game, enemy, .65)) {
      return swipe(game, enemy, ai.facing, reach, 1.05, .65, { damage: enemy.damage, color: colorOf(enemy), after() {
        releaseAttack(game, enemy);
        if (off < 1.2 && distance(enemy, game.player) <= reach + game.player.radius + 6 && !game.player.dash) game.knockback(game.player, enemy, 80);
      } });
    }
    if (off >= 1 && ask(game, enemy, .7)) {
      return windup(game, enemy, ring(enemy, reach + 6), .7, () => {
        releaseAttack(game, enemy);
        game.burst(enemy, enemy, { radius: reach + 6, damage: enemy.damage * .8, type: enemy.definition.type });
        if (distance(enemy, game.player) <= reach + 6 + game.player.radius) inflict(game, enemy, game.player, 'root', .7);
        ai.recoverUntil = game.time + .9;
      }, { color: colorOf(enemy), heavy: true, recovery: .9 });
    }
  }
  if (canStart(game, enemy)) steer(game, enemy, player, dt, gap > reach * 1.4 ? .8 : .45);
  else if (gap < reach * 2) strafe(game, enemy, player, dt, reach * 1.9, .5);
}

// Rootweaver: root only when the vine has been out of cooldown and the player is free to dodge it.
function weaver({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const { range } = enemy.definition;
  if (regroup(game, enemy, player, dt)) return;
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, player, range) && game.time >= (ai.vineAt ?? 0) && !player.statuses?.has('root') &&
      ask(game, enemy, .7)) {
    ai.vineAt = game.time + 5.5;
    const point = game.limitTarget(enemy, { x: player.x + (player.vx ?? 0) * .35, y: player.y + (player.vy ?? 0) * .35 }, range);
    return windup(game, enemy, glyph(point, 44), .7, () => {
      releaseAttack(game, enemy);
      const target = game.player;
      const caught = distance(point, target) <= 44 + target.radius && !target.dash && target.invulnerable <= 0 && !target.untargetable;
      game.effect('burst', { x: point.x, y: point.y, radius: 44, color: '#7fc08a' });
      if (!caught) { open(game, enemy, 1); word(game, enemy, 'MISSED', '#b8f0c0'); return; }
      game.damage(enemy, target, enemy.damage * .6, 'MAGICAL');
      inflict(game, enemy, target, 'root', .9);
      inflict(game, enemy, target, 'mark', 3);
      for (const ally of game.room.enemies) {
        if (ally === enemy || ally.hp <= 0 || !isMelee(ally) || distance(ally, target) > 420) continue;
        const brain = mind(ally);
        brain.awake = true;
        brain.ready = Math.min(brain.ready, game.time + .15);
      }
    }, { magical: true, color: '#7fc08a', recovery: .6 });
  }
  if (canStart(game, enemy, true) && sees(game, enemy, player, range) && gap > 90 && ask(game, enemy, .5)) {
    const angle = leadingAim(enemy, player, 420);
    enemy.aim = angle;
    return windup(game, enemy, lane(enemy, angle, range, 16), .5, () => {
      releaseAttack(game, enemy);
      game.fire(enemy, angle, { speed: 420, range, damage: enemy.damage * .9, type: 'MAGICAL', color: '#7fc08a' });
    }, { magical: true, color: '#7fc08a', recovery: .4 });
  }
  if (gap < range * .5) return void retreatToRange(game, enemy, player, dt, range * .6, 1.1);
  const spot = rangedPoint(game, enemy, player, range * .72);
  if (gap > range * .95) steer(game, enemy, player, dt, .85);
  else if (distance(enemy, spot) > 24) steer(game, enemy, spot, dt, .8);
}

const TURN = 1.1;
// The warden's shield: facing is its own slow-turning angle. Front hits meet extra armor, hits from behind are open.
function guard(game, enemy, player, dt) {
  const ai = mind(enemy);
  const want = direction(enemy, player);
  ai.facing ??= want;
  if (!ai.action && !ai.motion) {
    const delta = Math.atan2(Math.sin(want - ai.facing), Math.cos(want - ai.facing));
    ai.facing += Math.sign(delta) * Math.min(Math.abs(delta), dt * TURN);
  }
  const off = angleBetween(ai.facing, want);
  const front = off < 1.05;
  game.modify(enemy, 'armor', { add: front ? 140 : 0, duration: .25, source: 'bark-shield' });
  game.modify(enemy, 'resist', { add: front ? 60 : 0, duration: .25, source: 'bark-shield' });
  if (off > 2.1 && enemy.hp > 0) enemy.openUntil = Math.max(enemy.openUntil ?? 0, game.time + .25);
  enemy.aim = ai.facing;
}

const scripts = { 'burrow-grub': grub, 'spore-puffer': puffer, 'knot-warden': warden, rootweaver: weaver };
const wrap = (id, script) => ({ id, update(ctx) {
  const { enemy, game, player, dt } = ctx;
  if (id === 'knot-warden') guard(game, enemy, player, dt);
  update(ctx, script);
  if (id === 'knot-warden') enemy.aim = mind(enemy).facing;
  if (id === 'burrow-grub') enemy.hidden = Boolean(enemy.untargetable);
} });
export const behaviors = Object.entries(scripts).map(([id, script]) => wrap(id, script));
