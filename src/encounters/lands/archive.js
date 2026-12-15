// Sunken Archive (danger 3, what was buried). Basic hit 18% of a hero. Every attack warns first with the shape named
// in `definition.attacks`; a stagger cancels it.
//
// page-moth (flanker, flies). Paper-thin and fast. A moth that starts a swoop (lane, .52 s) calls its partner: the
//   partner swings round to the side and swoops through the same spot across your path (crossing-swoop), so
//   dodging one lane can mean meeting the other. The partner's lane only appears when it is in place, and the two
//   hits never resolve closer than .3 s apart. Beat it: one solid hit kills a moth; kill the partner first, or dodge
//   forward past the first lane, not sideways into the second.
// binder (controller, heavy). Slow, armored, stays near its pack. Seal (glyph, 1 s) lands where you stand; if an
//   ally of the binder is within 190 px of the seal it roots you for 1.3 s, otherwise it only slows you. Pulse
//   (ring, .85 s) at its feet when you are close. Killing the binder ends every seal at once. Beat it: break up
//   the pack before you get close, or stay out of the glyph: it is shown a full second ahead.
// index-wraith (zoner). Keeps about 250 px away. While you move it reads your path: three glyph tiles along where
//   you are heading, all shown at once, that detonate in order (glyph-mark). If you stand still it closes a cage of
//   four tiles around you (ordered-blast), detonates them one after another and then the spot you stand on; leave
//   through the first tile that has gone off. Beat it: change direction after the tiles land, never run in a straight line, and close in on it.
// ink-scribe (support). Throws ink pools (puddle, .65 s) that slow you and heal enemies standing in them: onto the
//   weakest hurt ally first, otherwise where you will be. Quill-shot lanes between pools. Flees to keep 190+ px.
//   Beat it: kill it first; pin it against a wall, where it cannot back away; keep fights out of the ink.
import { bestiary } from '../legacy.js';
import { direction, distance } from '../../engine/math.js';
import { circlePlayer, leadingAim, mind, offset, retreatToRange, steer } from '../awareness.js';
import { canStart, glyph, hazard, lane, puddle, ring, rush, windup } from '../combat.js';
import { isRetreating, rangedPoint, requestAttack, retreatCheck, weakestAlly } from '../squad.js';
import { reworked, rosterEnemy } from './kit.js';
import { behavior, inside, lead, livingAllies, sees, tiles, word } from './lagoon.js';

const land = 'archive';
const old = id => bestiary.find(enemy => enemy.id === id);

// ---- page-moth -----------------------------------------------------------------------------------------------
function swoop(game, enemy, point) {
  const ai = mind(enemy);
  const angle = direction(enemy, point);
  const length = 230;
  enemy.aim = angle;
  windup(game, enemy, lane(enemy, angle, length, enemy.radius * 2.4), .52, () =>
    rush(game, enemy, angle, length, enemy.radius, enemy.damage, { air: true, missStagger: false,
      onFinish() { ai.recoverUntil = game.time + .55; } }), { color: '#f3eaa8', recovery: .2 });
}

function mothScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (ai.cross) {
    const { from, until } = ai.cross;
    if (game.time > until) ai.cross = null;
    else if (distance(enemy, from) > 26) return void steer(game, enemy, from, dt, 1.5);
    else if (canStart(game, enemy) && requestAttack(game, enemy, .67)) {
      ai.cross = null;
      return swoop(game, enemy, lead(player, .3));
    } else return void steer(game, enemy, from, dt, .4);
  }
  if (canStart(game, enemy) && sees(game, enemy, 280) && requestAttack(game, enemy, .67)) {
    const aim = lead(player, .3);
    const partner = game.room.enemies.find(other => other !== enemy && other.hp > 0 && other.definition.id === 'page-moth' &&
      !mind(other).cross && !mind(other).action && distance(other, player) < 420);
    if (partner) {
      const side = (enemy.entityId + partner.entityId) % 2 ? 1 : -1;
      const across = direction(enemy, aim) + side * Math.PI / 2;
      const from = game.limitTarget(player, offset(aim, across, 200), 200);
      Object.assign(mind(partner), { awake: true, cross: { from, until: game.time + 1.4 } });
    }
    return swoop(game, enemy, aim);
  }
  circlePlayer(game, enemy, player, dt, 160);
}

// ---- binder --------------------------------------------------------------------------------------------------
function sealAttack(game, enemy, player) {
  const point = { x: player.x, y: player.y };
  windup(game, enemy, glyph(point, 62), 1, () => {
    const rooted = livingAllies(game, enemy).some(other => distance(other, point) <= 190);
    game.burst(enemy, point, { radius: 62, damage: enemy.damage * .8, type: 'MAGICAL' });
    hazard(game, enemy, point, { radius: 62, duration: 1.3, interval: .2, type: 'MAGICAL', style: 'puddle', color: '#c8e68a',
      status: rooted ? { id: 'root', duration: .35, power: 0 } : { id: 'slow', duration: .5, power: .3 } });
    word(game, enemy, rooted ? 'SEALED' : 'UNBOUND', '#c8e68a');
  }, { magical: true, heavy: true, color: '#c8e68a', recovery: .7 });
}

function binderScript({ game, enemy, player, dt }) {
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 260, 1.1);
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, 300)) {
    if (gap < 100 && requestAttack(game, enemy, .85)) {
      return windup(game, enemy, ring(enemy, 100), .85, () =>
        game.burst(enemy, enemy, { radius: 100, damage: enemy.damage, type: 'MAGICAL' }), { magical: true, heavy: true, color: '#c8e68a' });
    }
    if (gap >= 100 && requestAttack(game, enemy, 1)) return sealAttack(game, enemy, player);
  }
  const pack = livingAllies(game, enemy).sort((a, b) => distance(a, enemy) - distance(b, enemy));
  if (pack.length && distance(pack[0], enemy) > 230 && gap > 150) return steer(game, enemy, pack[0], dt, .8);
  if (gap > 120) steer(game, enemy, player, dt, .85);
}

// ---- index-wraith --------------------------------------------------------------------------------------------
function wraithScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (retreatCheck(game, enemy)) return;
  if (isRetreating(game, enemy)) return void retreatToRange(game, enemy, player, dt, 280, 1.1);
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, 310) && requestAttack(game, enemy, .7)) {
    const speed = Math.hypot(player.vx ?? 0, player.vy ?? 0);
    ai.turn++;
    if (speed > 45) {
      // Reads the path: three tiles ahead of where you are heading, one after the other.
      const list = [.7, 1.15, 1.6].map((delay, i) => ({ delay, point: game.limitTarget(player, lead(player, delay + .1 * i), 330) }));
      return tiles(game, enemy, list, { radius: 44, damage: enemy.damage * .85, type: 'MAGICAL', color: '#bfa9e8' });
    }
    // Standing still: a cage of four tiles that goes off clockwise from the side facing the wraith.
    const start = direction(player, enemy);
    const list = [0, 1, 2, 3].map(i => ({ delay: .65 + i * .38, point: offset(player, start + i * Math.PI / 2, 66) }));
    list.push({ delay: 2.2, point: { x: player.x, y: player.y } });
    return tiles(game, enemy, list, { radius: 36, damage: enemy.damage, type: 'MAGICAL', color: '#d7c5ff' });
  }
  if (gap < 170) return void retreatToRange(game, enemy, player, dt, 240, 1.05);
  const spot = rangedPoint(game, enemy, player, 250);
  if (distance(enemy, spot) > 30) steer(game, enemy, spot, dt, .8);
}

// ---- ink-scribe ----------------------------------------------------------------------------------------------
function inkPool(game, enemy, point, onAlly) {
  windup(game, enemy, puddle(point, 54), .65, () => {
    game.zone(enemy, point, { radius: 54, duration: 5, interval: .5, damage: 0, type: 'MAGICAL', style: 'puddle', kind: 'puddle',
      color: '#6a6fb8', hazardOwner: enemy, status: { id: 'slow', duration: .6, power: .3 },
      onTick({ game: g }) {
        for (const ally of g.room.enemies) if (ally.hp > 0 && inside(point, ally, 54)) g.heal(ally, ally.maxHp * .02);
      } });
    if (onAlly) word(game, enemy, 'INK', '#8a90e8');
  }, { magical: true, color: '#6a6fb8' });
}

function scribeScript({ game, enemy, player, dt }) {
  const ai = mind(enemy);
  if (retreatCheck(game, enemy)) return;
  const gap = distance(enemy, player);
  if (canStart(game, enemy, true) && sees(game, enemy, 290) && requestAttack(game, enemy, .65)) {
    const ally = weakestAlly(game, enemy);
    ai.turn++;
    if (ally && ally.hp < ally.maxHp * .8 && game.time >= (ai.poolAt ?? 0)) {
      ai.poolAt = game.time + 5;
      return inkPool(game, enemy, { x: ally.x, y: ally.y }, true);
    }
    if (ai.turn % 3 === 0 && game.time >= (ai.poolAt ?? 0)) {
      ai.poolAt = game.time + 5;
      return inkPool(game, enemy, game.limitTarget(enemy, lead(player, .45), 290), false);
    }
    const angle = leadingAim(enemy, player, 430);
    enemy.aim = angle;
    return windup(game, enemy, lane(enemy, angle, 290, 16), .5, () => game.fire(enemy, angle,
      { speed: 430, range: 290, damage: enemy.damage * .8, type: 'MAGICAL', color: '#8a90e8' }), { magical: true, color: '#8a90e8' });
  }
  if (gap < 190) return void retreatToRange(game, enemy, player, dt, 240, 1.1);
  const spot = rangedPoint(game, enemy, player, 230);
  if (distance(enemy, spot) > 30) steer(game, enemy, spot, dt, .8);
}

export const enemies = [
  reworked(land, old('page-moth'), { role: 'flanker', reach: 60, behavior: 'archive-page-moth',
    attacks: [{ id: 'swoop', telegraph: .52, shape: 'lane' }, { id: 'crossing-swoop', telegraph: .52, shape: 'lane' }],
    weakness: 'Paper-thin: one solid hit drops it; kill the partner first.', death: 'page-scatter' }),
  reworked(land, old('binder'), { role: 'controller', reach: 100, heavy: true, behavior: 'archive-binder',
    attacks: [{ id: 'seal', telegraph: 1, shape: 'glyph', heavy: true }, { id: 'pulse', telegraph: .85, shape: 'ring', heavy: true }],
    weakness: 'Roots only beside an ally; killing it lifts every seal.', death: 'seal-break' }),
  rosterEnemy(land, { id: 'index-wraith', name: 'Index Wraith', role: 'zoner', hp: 125, speed: 90, radius: 17, armor: 4, resist: 24,
    color: '#bfa9e8', range: 300, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'glyph-mark', telegraph: .7, shape: 'glyph' }, { id: 'ordered-blast', telegraph: .65, shape: 'glyph' }],
    weakness: 'Reads your path: change direction after the glyphs land.', death: 'ink-vanish' }),
  rosterEnemy(land, { id: 'ink-scribe', name: 'Ink Scribe', role: 'support', hp: 115, speed: 100, radius: 16, armor: 3, resist: 22,
    color: '#6a6fb8', range: 290, melee: false, type: 'MAGICAL', spawnTag: 'far',
    attacks: [{ id: 'ink-pool', telegraph: .65, shape: 'puddle' }, { id: 'quill-shot', telegraph: .5, shape: 'lane' }],
    weakness: 'Keeps its distance: pin it against a wall.', death: 'ink-splash' })
];
export const behaviors = [
  behavior('archive-page-moth', mothScript),
  behavior('archive-binder', binderScript),
  behavior('index-wraith', wraithScript),
  behavior('ink-scribe', scribeScript)
];
