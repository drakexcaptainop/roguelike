// Gallowmere (danger 3, grief). Basic hit 18% of a hero. Every attack warns first with the shape named in
// `definition.attacks`; a stagger cancels it.
//
// weeper (zoner, flies). Hovers about 225 px away. Wail (ring, 1 s) knocks you out and slows you; a second, wider
//   delayed-wail (ring, .8 s) follows from the same spot. It stops grieving when an ally dies within 330 px: for
//   8 s it is faster, hits 25% harder and wails sooner (ENRAGED). Beat it: stay outside both rings (or dash out
//   after the first), and kill it before its allies fall, or kill it first.
// hearse-bearer (bruiser, heavy). Slow. Slam-cone (.95 s) and then, every other attack, coffin (glyph, .6 s) in front
//   of it that opens two small grave-hounds (weaker, faster, at most four alive). After every slam it is stuck
//   for 1.2 s and takes +25% damage. Beat it: circle it, hit it right after the slam, and kill the hounds before
//   it opens another coffin.
// grave-hound (flanker, pack). Hounds circle you at a distance. Only one at a time is the biter: it circles close
//   and baits for a second or more, then lunges (pounce lane, .57 s, .41 s when frenzied). If you attack, cast or
//   dash while it is ready it commits at once, so do not swing at the bait. Camping makes them howl (ring, buffs
//   allies). A hound frenzies when hurt below 35% or when another dies, but takes +20% damage then.
// lamplighter (duelist). Plants up to three lamps around the room (14 health each, a hit puts one out). Within 100 px
//   of a lit lamp he is faster (+25%) and hits 25% harder; in the dark he is slower (-22%) and hits 15% less, so
//   he fights beside his lamps. He slashes (cone, .4 s) up close and lunges (lane, .5 s) from further; when you
//   dash he lunges at you. Beat it: break the lamps first, then fight him in the dark.
import { bestiary } from '../legacy.js';
import { direction, distance } from '../../engine/math.js';
import { pounce, swipe } from '../behaviors.js';
import { circleAndCommit, circlePlayer, mind, offset, react, retreatToRange, scheduleCommit, steer, strafe } from '../awareness.js';
import { canStart, ring, windup, glyph } from '../combat.js';
import { isRetreating, requestAttack, retreatCheck, unit } from '../squad.js';
import { reworked, rosterEnemy } from './kit.js';
import { behavior, inside, sees, slips, word } from './lagoon.js';

const land = 'gallowmere';
const old = id => bestiary.find(enemy => enemy.id === id);

// ---- weeper --------------------------------------------------------------------------------------------------
function weeperWatch({ game, enemy }) {
  const ai = mind(enemy);
  ai.seen ??= new Set();
  for (const other of game.room.enemies) if (other !== enemy && !other.isBoss) ai.seen.add(other);
  for (const other of ai.seen) {
    if (other.hp > 0) continue;
    ai.seen.delete(other);
    if (enemy.hp > 0 && distance(enemy, other) < 330 && !ai.enraged) {
      ai.enraged = true;
      ai.enragedUntil = game.time + 8;
      enemy.damage *= 1.25;
      game.applyStatus(enemy, 'haste', 8, { source: enemy, power: .3 });
      word(game, enemy, 'ENRAGED', '#ff7a8a');
    }
  }
  if (ai.enraged && game.time >= ai.enragedUntil) {
    ai.enraged = false;
    enemy.damage /= 1.25;
  }
}

function wail(game, enemy) {
  const ai = mind(enemy);
  const quick = ai.enraged ? .7 : 1;
  windup(game, enemy, ring(enemy, 120), Math.max(.6, quick), () => {
    const player = game.quarry();
    const caught = inside(enemy, player, 120) && !slips(player) && game.lineOfSight(enemy, player);
    game.burst(enemy, enemy, { radius: 120, damage: enemy.damage, type: 'MAGICAL', status: { id: 'slow', duration: 1.4, power: .3 } });
    if (caught && player.hp > 0) game.knockback(player, enemy, 64);
    if (enemy.hp <= 0) return;
    windup(game, enemy, ring(enemy, 190), Math.max(.6, .8 * quick), () =>
      game.burst(enemy, enemy, { radius: 190, damage: enemy.damage * .9, type: 'MAGICAL' }),
    { magical: true, heavy: true, color: '#b6a0f0', recovery: .8 });
  }, { magical: true, heavy: true, color: '#c9b6ff', recovery: .2 });
}

function weeperScript({ game, enemy, player, dt }) {
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 280, 1.1);
  if (canStart(game, enemy, true) && sees(game, enemy, 190) && requestAttack(game, enemy, 1)) return wail(game, enemy);
  circlePlayer(game, enemy, player, dt, 225);
}

// ---- hearse-bearer -------------------------------------------------------------------------------------------
const coffinHounds = game => game.room.enemies.filter(other => other.hp > 0 && other.coffinSpawn);

function openCoffin(game, enemy, point) {
  word(game, enemy, 'COFFIN OPENS', '#d3bfe0');
  game.schedule(.45, () => {
    if (enemy.hp <= 0 || !game.room?.enemies.includes(enemy)) return;
    for (const side of [-1, 1]) {
      if (coffinHounds(game).length >= 4) return;
      const hound = game.spawnEnemy('grave-hound', { ...offset(point, direction(enemy, point) + side * 1.4, 34), noLoot: true });
      if (!hound) continue;
      hound.radius = 12;
      hound.hp = hound.maxHp = 52;
      hound.damage *= .6;
      hound.armor = 0;
      hound.speed *= 1.25;
      hound.coffinSpawn = true;
      mind(hound).awake = true;
    }
  });
}

function bearerScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const gap = distance(enemy, player);
  if (canStart(game, enemy) && sees(game, enemy, enemy.definition.reach + 14)) {
    const wantsCoffin = ai.turn % 2 === 1 && game.time >= (ai.coffinAt ?? 0) && coffinHounds(game).length < 2;
    if (requestAttack(game, enemy, wantsCoffin ? .6 : .95)) {
      ai.turn++;
      const angle = direction(enemy, player);
      enemy.aim = angle;
      if (wantsCoffin) {
        ai.coffinAt = game.time + 12;
        const point = offset(enemy, angle, 72);
        return windup(game, enemy, glyph(point, 62), .6, () => {
          game.burst(enemy, point, { radius: 62, damage: enemy.damage * .8, type: 'PHYSICAL' });
          openCoffin(game, enemy, point);
        }, { heavy: true, color: '#d3bfe0', recovery: .9 });
      }
      return swipe(game, enemy, angle, 124, .95, .95, { after() {
        ai.recoverUntil = game.time + 1.2;
        enemy.openUntil = game.time + 1.2;
      } });
    }
  }
  if (gap > 90) steer(game, enemy, player, dt, .85);
  else circlePlayer(game, enemy, player, dt, 120);
}

// ---- grave-hound ---------------------------------------------------------------------------------------------
function howl(game, enemy) {
  const allies = game.room.enemies.filter(other => other !== enemy && other.hp > 0 && !other.isBoss);
  windup(game, enemy, ring(enemy, 112), .65, () => {
    for (const other of allies) if (other.hp > 0) game.modify(other, 'speed', { mult: 1.23, duration: 5, source: enemy });
  }, { color: '#e6b7ff' });
}

function houndScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const pack = game.room.enemies.filter(other => other.hp > 0 && other.definition.id === 'grave-hound').sort((a, b) => a.entityId - b.entityId);
  const biter = pack.length < 2 || pack[Math.floor(game.time / 2.4 + unit(enemy, 0, 1)) % pack.length] === enemy;
  const gap = distance(enemy, player);
  const committed = ['attackedAt', 'castAt', 'dashedAt'].some(key => game.time - (player[key] ?? -Infinity) < .35);
  if (canStart(game, enemy) && sees(game, enemy, 200)) {
    if (biter && gap < 200 && (committed || circleAndCommit(game, enemy, player, 0, 125)) && requestAttack(game, enemy, (ai.frenzy ? .41 : .57) + .15)) {
      scheduleCommit(game, enemy, 1.8);
      return pounce(game, enemy, { length: 164, delay: ai.frenzy ? .41 : .57, drag: true });
    }
    if (!biter && pack.length > 1 && game.time >= (ai.howlAt ?? 0) && game.time - (player.movedAt ?? 0) > .65 && gap > 150 &&
        requestAttack(game, enemy, .65)) {
      ai.howlAt = game.time + 12;
      return howl(game, enemy);
    }
  }
  if (biter) circleAndCommit(game, enemy, player, dt, 125);
  else strafe(game, enemy, player, dt, 175);
}

// ---- lamplighter ---------------------------------------------------------------------------------------------
const LIGHT = 100;
const lampsOf = (game, enemy) => (game.room.terrain ?? []).filter(feature => feature.lamp === enemy.entityId && feature.hp > 0);
const litAt = (game, enemy, point) => lampsOf(game, enemy).some(lamp => distance(lamp, point) <= LIGHT);

function plant(game, enemy, player) {
  const ai = mind(enemy);
  for (let i = 0; i < 6; i++) {
    const point = offset(enemy, unit(enemy, ai.lampN ?? 0, i) * Math.PI * 2, 55 + unit(enemy, ai.lampN ?? 0, i + 9) * 70);
    if (!game.isWalkable(point, 12) || distance(point, player) < 90) continue;
    game.room.terrain.push({ kind: 'breakable', prop: 'gas-lamp', x: point.x, y: point.y, radius: 10, hp: 14, lamp: enemy.entityId, lit: true });
    ai.lampN = (ai.lampN ?? 0) + 1;
    ai.lightAt = game.time + 4.5;
    ai.recoverUntil = game.time + .4;
    game.effect('burst', { x: point.x, y: point.y, radius: LIGHT * .6, color: '#ffd68a' });
    word(game, enemy, 'LAMP', '#ffd68a');
    return true;
  }
  ai.lightAt = game.time + 1;
  return false;
}

function lampWatch({ game, enemy }) {
  const ai = mind(enemy);
  ai.mult ??= 1;
  const lit = litAt(game, enemy, enemy);
  const mult = lit ? 1.25 : .85;
  enemy.damage *= mult / ai.mult;
  ai.mult = mult;
  ai.lit = lit;
  game.applyStatus(enemy, 'haste', .3, { source: enemy, power: lit ? .25 : -.22 });
}

function lampScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  const gap = distance(enemy, player);
  const reach = enemy.definition.reach;
  const lunge = () => {
    if (!canStart(game, enemy) || !requestAttack(game, enemy, .65)) return false;
    pounce(game, enemy, { length: 150, delay: .5 });
    return true;
  };
  if (react(game, enemy, player, [['dash', () => { if (gap < 230) lunge(); }, .7]])) return;
  const lamps = lampsOf(game, enemy);
  if (game.time >= (ai.lightAt ??= game.time + .5) && lamps.length < 3 && (ai.lampN ?? 0) < 6 && gap > 110 && plant(game, enemy, player)) return;
  if (canStart(game, enemy) && sees(game, enemy, reach + 20)) {
    if (gap <= reach + player.radius && requestAttack(game, enemy, .4)) {
      enemy.aim = direction(enemy, player);
      return swipe(game, enemy, enemy.aim, reach, .9, .4);
    }
    if (gap > reach && gap < 190 && lunge()) return;
  }
  if (!ai.lit && lamps.length && gap > reach * 1.8) {
    const lamp = lamps.sort((a, b) => distance(a, enemy) - distance(b, enemy))[0];
    return steer(game, enemy, offset(lamp, direction(lamp, player), 40), dt, .95);
  }
  if (gap > reach * 1.4) steer(game, enemy, player, dt);
  else strafe(game, enemy, player, dt, reach * 1.3);
}

export const enemies = [
  reworked(land, old('weeper'), { role: 'zoner', reach: 130, behavior: 'gallowmere-weeper',
    attacks: [{ id: 'wail', telegraph: 1, shape: 'ring', heavy: true }, { id: 'delayed-wail', telegraph: .8, shape: 'ring', heavy: true }],
    weakness: 'Stay outside both rings; it enrages when an ally dies near it.', death: 'grief-fade' }),
  reworked(land, old('hearse-bearer'), { role: 'bruiser', reach: 118, heavy: true, behavior: 'gallowmere-hearse-bearer',
    attacks: [{ id: 'slam-cone', telegraph: .95, shape: 'cone', heavy: true }, { id: 'coffin', telegraph: .6, shape: 'glyph', heavy: true }],
    weakness: 'Stuck for 1.2 s after each slam: circle it and hit then.', death: 'coffin-crack' }),
  reworked(land, old('grave-hound'), { role: 'flanker', reach: 80, behavior: 'gallowmere-grave-hound',
    attacks: [{ id: 'pounce', telegraph: .57, shape: 'lane' }, { id: 'howl', telegraph: .65, shape: 'ring' }],
    weakness: 'Frenzies when hurt, but loses its guard; do not swing at the bait.', death: 'ash-puff' }),
  rosterEnemy(land, { id: 'lamplighter', name: 'Lamplighter', role: 'duelist', hp: 190, speed: 140, radius: 18, armor: 14, resist: 12,
    color: '#ffd68a', reach: 88, poise: 46,
    attacks: [{ id: 'lamp-slash', telegraph: .4, shape: 'cone' }, { id: 'lamp-lunge', telegraph: .5, shape: 'lane' }],
    weakness: 'Slow and weak in the dark: put the lamps out.', death: 'lamp-snuff' })
];
export const behaviors = [
  behavior('gallowmere-weeper', weeperScript, weeperWatch),
  behavior('gallowmere-hearse-bearer', bearerScript),
  behavior('gallowmere-grave-hound', houndScript),
  behavior('lamplighter', lampScript, lampWatch)
];
