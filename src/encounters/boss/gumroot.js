// Mother Gumroot: jam, roots and split-and-rejoin. She keeps the Meadows' childhood memories.
import { direction, distance } from '../../engine/math.js';
import { mind } from '../awareness.js';
import { goo, split, updateMerge } from '../split.js';
import { circle, combo, cone, hit, lane, move, offset, sidestep, volley } from './attacks.js';
import { bossEncounter } from './lifecycle.js';

const physical = 'PHYSICAL';
const magical = 'MAGICAL';
const HESITATION = 2.4;

// She jumps during the last .34s of the warning, so the circle is where she lands.
function leap(ctx, delay, radius) {
  const { game, enemy, player, action, finish } = ctx;
  const from = { x: enemy.x, y: enemy.y };
  const desired = game.groundPoint(offset(player, direction(player, enemy), 18), enemy.radius);
  const landing = game.clipToObstacles(from, desired, enemy.radius, true);
  hit({ ...ctx, finish() {
    enemy.lift = 0;
    goo(game, enemy);
    finish();
  } }, [circle(landing, radius)], delay, 22, physical);
  let elapsed = 0;
  action.update = dt => {
    elapsed += dt;
    const progress = Math.min(1, (elapsed - (delay - .34)) / .34);
    if (progress <= 0 || game.flag(enemy, 'preventsMove')) return;
    enemy.lift = Math.sin(progress * Math.PI) * 55;
    game.move(enemy, from.x + (landing.x - from.x) * progress - enemy.x,
      from.y + (landing.y - from.y) * progress - enemy.y, { ignoreSlow: true, slide: false });
  };
}

const jamSlam = move('Jam Slam', ctx => leap(ctx, .9, 105), { approach: 270, opening: 1.2 });
const jamLeap = move('Jam Leap', ctx => leap(ctx, .9, 100), { opening: 1.1 });
const sweep = move('Root Sweep', ctx => hit(ctx, [cone(ctx, 128, 140)], .65, 19, physical), { approach: 125 });
const lash = move('Root Lash', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 330, 48)], .75, 19, physical));
const seeds = move('Seed Rain', ctx => hit(ctx, [-95, 0, 95].map(length =>
  circle(offset(ctx.player, ctx.aim + Math.PI / 2, length), 42)), .85, 16, magical));
// Quick slap, then a late slam all around her: dodging on the first beat leaves you inside the second.
const slapSettle = move('Slap and Settle', combo(
  ctx => hit(ctx, [cone(ctx, 108, 110)], .5, 13, physical),
  ctx => hit(ctx, [circle(ctx.enemy, 138)], 1.05, 23, magical)
), { approach: 115, opening: 1.4 });
// A quick lash, then a slow hug with a safe middle: step in close, or all the way out.
const embrace = move('Mother’s Embrace', combo(
  ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 300, 46)], .55, 14, physical),
  ctx => hit(ctx, [circle(ctx.enemy, 185, 76)], 1.1, 23, magical)
), { opening: 1.5 });
const thornSnap = move('Thorn Snap', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 390, 40)], .55, 15, physical));
const rootGuard = move('Root Guard', ctx => {
  hit(ctx, [circle(ctx.player, 78)], .75, 19, magical);
  sidestep(ctx);
});
const threeThorns = move('Jam Spit', ctx => volley(ctx, [-.24, 0, .24].map(turn => ctx.aim + turn),
  { delay: .65, speed: 340, range: 400, damage: 14 }));

const jam = (key, x, y, radius) => ({ key, look: 'jam', kind: 'jam', x, y, radius });
const root = (key, left, top, right, bottom) => ({ key, look: 'root-wall', kind: 'wall', left, top, right, bottom });
const pools = [jam('jam-a', 300, 190, 56), jam('jam-b', 660, 350, 56), jam('jam-c', 640, 160, 48), jam('jam-d', 330, 370, 48)];
// The roots close in around the middle of the bowl, leaving wide ways between them.
const walls = [root('root-west', 200, 205, 230, 335), root('root-east', 730, 205, 760, 335),
  root('root-north', 480, 145, 600, 175), root('root-south', 330, 365, 440, 395)];

// The first time the player is nearly gone, she hesitates as a mother would.
function hesitate({ game, enemy, state }) {
  const { player } = game;
  if (state.story || player.hp <= 0 || player.hp >= game.stat(player, 'maxHp') * .25) return;
  state.story = true;
  state.pause = game.time + HESITATION;
  state.action = state.move = null;
  state.reading.pending = null;
  enemy.windup = enemy.lift = 0;
  for (const tell of game.telegraphs) if (tell.source === enemy || tell.source.owner === enemy) tell.cancel();
  for (const child of game.room.enemies) {
    if (child.owner !== enemy) continue;
    mind(child).action = null;
    child.windup = 0;
    mind(child).recoverUntil = state.pause;
  }
  game.emit('bossRead', { boss: enemy, habit: 'story', label: 'She hesitates… “Are you hurt, little one?”' });
}

export const gumrootPhases = [
  { recovery: .95, rotation: [sweep, jamSlam, lash, slapSettle] },
  { below: .7, recovery: .85, rotation: [lash, slapSettle, seeds, jamSlam, embrace] },
  { below: .34, recovery: .75, rotation: [embrace, threeThorns, slapSettle, seeds, jamSlam] }
];

export const motherGumroot = bossEncounter('mother-gumroot', gumrootPhases, {
  reading: {
    healing: { label: 'No snacking before supper', move: thornSnap },
    spamming: { label: 'I saw that the first time', move: rootGuard },
    range: { label: 'Come back here!', move: jamLeap }
  },
  arena: phase => phase === 0 ? [] : phase === 1 ? pools : [...pools, ...walls],
  onPhase({ game, enemy, phase }) {
    if (phase > 0 && !mind(enemy).children) split(game, enemy, true);
  },
  tick(ctx) {
    hesitate(ctx);
    updateMerge(ctx.game, ctx.enemy, ctx.dt);
  }
});
