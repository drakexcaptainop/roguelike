// The Root Surveyor: measured lines, redrawn ground and the buried names under it.
import { centeredLane, circle, combo, cone, hit, lane, move, offset, open, rush, sidestep } from './attacks.js';

const physical = 'PHYSICAL';
const magical = 'MAGICAL';

const shear = move('Shear', ctx => hit(ctx, [cone(ctx, 108, 120)], .6, 18, physical), { approach: 95 });
const furrow = move('Furrow', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 285, 54)], .85, 19, physical));
const planting = move('Planting', ctx => hit(ctx, [-85, 0, 85].map(length =>
  circle(offset(ctx.player, ctx.aim + Math.PI / 2, length), 39)), .75, 14, magical));
const uproot = move('Uproot', ctx => hit(ctx, [circle(ctx.enemy, 105)], .95, 23, magical), { opening: 1.2 });
// Three sight lines cross on the player: step out between them.
const triangulate = move('Triangulate', ctx => hit(ctx, [0, 1, 2].map(turn =>
  centeredLane(ctx.player, ctx.aim + turn * Math.PI / 3, 260, 30)), .9, 18, magical));
const charge = move('Marker Charge', ctx => rush(ctx, { length: 320, width: 48, speed: 520, delay: .72, damage: 21 }),
  { opening: 1 });
// A quick cut, then a long furrow that arrives late.
const measureTwice = move('Measure Twice', combo(
  ctx => hit(ctx, [cone(ctx, 108, 110)], .5, 13, physical),
  ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 340, 58)], 1.05, 23, physical)
), { approach: 130, opening: 1.2 });
// A quick plumb drop, then a late boundary ring with a safe inside and outside.
const boundary = move('Boundary', combo(
  ctx => hit(ctx, [circle(ctx.player, 68)], .6, 13, magical),
  ctx => hit(ctx, [circle(ctx.enemy, 190, 76)], 1.1, 22, magical)
), { opening: 1.5 });
const pin = move('Pin', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 390, 34)], .55, 16, physical));
const resurvey = move('Resurvey', ctx => {
  hit(ctx, [circle(ctx.player, 82)], .75, 19, magical);
  sidestep(ctx);
});

const wall = { key: 'wall', look: 'root-wall', kind: 'wall', left: 465, top: 165, right: 497, bottom: 240 };
const pit = { key: 'pit', look: 'pit', kind: 'void', x: 450, y: 360, radius: 34 };
const line = (key, left, top, right, bottom) => ({ key, look: 'spikes', kind: 'spikes', left, top, right, bottom });
const lines = [line('line-west', 385, 90, 415, 450), line('line-east', 655, 90, 685, 450)];
const cross = line('line-cross', 150, 260, 810, 290);

export const surveyorPhases = [
  { recovery: .85, rotation: [shear, furrow, triangulate, measureTwice] },
  { below: .65, recovery: .75, rotation: [planting, measureTwice, charge, triangulate, boundary],
    adds: { id: 'bramble-stalker', cap: 2, positions: [[-120, 0], [120, 0]] } },
  { below: .3, recovery: .65, rotation: [uproot, boundary, furrow, measureTwice, triangulate] }
];

export const surveyorOptions = {
  reading: {
    healing: { label: 'Hold still.', move: pin },
    spamming: { label: 'Recorded. Redrawing.', move: resurvey },
    range: { label: 'Too far to measure', move: charge }
  },
  arena: phase => phase === 0 ? [] : phase === 1 ? [wall, ...lines] : [wall, pit, ...lines, cross],
  onPhase({ game, enemy, state, last }) {
    if (!last || state.story || !game.journal.has('buried-memories')) return;
    state.story = true;
    game.emit('bossRead', { boss: enemy, habit: 'story', label: 'Re-measuring the buried names…' });
    open(game, enemy, 3);
  }
};
