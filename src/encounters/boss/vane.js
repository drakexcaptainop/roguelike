// Vane of the Drowned Dial: clock strokes and rising water. It remembers the city that sank.
import { centeredLane, circle, combo, cone, hit, lane, move, offset, open, rush } from './attacks.js';
import { dialStep } from './patterns.js';

const physical = 'PHYSICAL';
const magical = 'MAGICAL';
const sweepWeight = delay => ctx => rush(ctx, { length: 300, width: 55, speed: 510, delay, damage: 24 });
const ring = delay => ctx => hit(ctx, [circle(ctx.enemy, 163, 77)], delay, 21, magical);

const counterweight = move('Counterweight', sweepWeight(.77), { approach: 285, opening: 1 });
const crossValve = move('Cross Valve', ctx => hit(ctx, [0, Math.PI / 2].map(angle =>
  centeredLane(ctx.player, angle, 245, 36)), .88, 20, magical));
const sumpRing = move('Sump Ring', ring(.8), { opening: 1.1 });
const backlash = move('Backlash', ctx => hit(ctx, [cone(ctx, 102, 155)], .52, 17, physical),
  { fallback: { range: 90, move: crossValve } });
// Three bells toll outwards along one line: step off it.
const tideBells = move('Tide Bells', ctx => hit(ctx, [90, 190, 290].map(length =>
  circle(offset(ctx.enemy, ctx.aim, length), 48)), .85, 19, magical));
const gnomon = move('Gnomon Fall', ctx => hit(ctx, [lane(ctx.enemy, ctx.aim, 400, 52)], .9, 20, magical),
  { opening: 1 });
// A quick tick, then a late toll all around: close in to the middle or get right out.
const tickAndToll = move('Tick and Toll', combo(
  ctx => hit(ctx, [cone(ctx, 108, 120)], .5, 17, physical),
  ring(1.1)
), { approach: 130, opening: 1.4 });
// A quick drop at your feet, then a long-held rush.
const undertow = move('Undertow', combo(
  ctx => hit(ctx, [circle(ctx.player, 70)], .55, 19, magical),
  sweepWeight(1.15)
), { opening: 1.3 });

const flood = (key, x, y, radius) => ({ key, look: 'flood', kind: 'jam', x, y, radius });
const hand = (key, left, top, right, bottom) => ({ key, look: 'spikes', kind: 'spikes', left, top, right, bottom });
const floor = (key, x, y, radius) => ({ key, look: 'pit', kind: 'void', x, y, radius });
const water = [flood('flood-west', 230, 230, 62), flood('flood-east', 720, 260, 58),
  flood('flood-south', 470, 360, 54), flood('flood-north', 520, 180, 48)];
// The city's floor gives way and the dial's two hands sweep it.
const sunk = [floor('sunk-middle', 430, 265, 34), floor('sunk-east', 720, 310, 30),
  hand('hand-west', 285, 120, 315, 420), hand('hand-east', 585, 120, 615, 420)];

export const vanePhases = [
  { recovery: .8, rotation: [counterweight, crossValve, tickAndToll, tideBells] },
  { below: .7, recovery: .68, rotation: [sumpRing, tideBells, counterweight, undertow, crossValve],
    adds: { id: 'marsh-diver', cap: 1, positions: [[0, -140]] } },
  { below: .35, recovery: .6, rotation: [crossValve, undertow, gnomon, backlash, tickAndToll, sumpRing],
    adds: { id: 'marsh-diver', cap: 1, positions: [[0, 140]] } }
];

export const vaneOptions = {
  reading: {
    healing: { label: 'No time for that', move: counterweight },
    spamming: { label: 'I know that rhythm', move: dialStep },
    range: { label: 'Come closer', move: counterweight }
  },
  arena: phase => phase === 0 ? [] : phase === 1 ? water : [...water, ...sunk],
  onPhase({ game, enemy, state, last }) {
    if (!last || state.story || !game.journal.has('sunk-city')) return;
    state.story = true;
    game.emit('bossRead', { boss: enemy, habit: 'story', label: 'You read their names… the bells, the city…' });
    open(game, enemy, 3);
  }
};
