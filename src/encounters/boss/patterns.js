// The Last Kiln's moves, and the Dial Step it shares with Vane.
import { centeredLane, circle, hit, lane, move, offset, rush, sidestep, volley } from './attacks.js';

const physical = 'PHYSICAL';
const magical = 'MAGICAL';
const pure = 'PURE';

function slagLanes(ctx) {
  const angle = ctx.aim + 0.35;
  const lanes = [-110, 0, 110].map(width =>
    centeredLane(offset(ctx.player, angle + Math.PI / 2, width), angle, 520, 43));
  hit(ctx, lanes, 0.85, 23, magical);
}

function crucibleRam(ctx) {
  rush(ctx, { length: 290, width: 58, speed: 500, delay: 0.72, damage: 26 });
}

function ventBurst(ctx) {
  volley(ctx, Array.from({ length: 6 }, (_, i) => ctx.aim + i * Math.PI / 3),
    { delay: 0.70, speed: 335, range: 390, damage: 19 });
}

function whiteSeam(ctx) {
  hit(ctx, [lane(ctx.enemy, ctx.aim, 370, 42)], 0.95, 24, pure);
}

function coolingFault(ctx) {
  hit(ctx, [circle(ctx.enemy, 115)], 0.85, 24, physical, { id: 'slow', duration: 1 });
}

function dialPunish(ctx) {
  hit(ctx, [circle(ctx.player, 80)], 0.75, 19, magical);
  sidestep(ctx);
}

move('Slag Lanes', slagLanes);
move('Crucible Ram', crucibleRam, { approach: 270 });
move('Vent Burst', ventBurst);
move('White Seam', whiteSeam);
move('Cooling Fault', coolingFault);
export const dialStep = move('Dial Step', dialPunish);

export const kilnReading = {
  healing: { label: 'Burn it off', move: whiteSeam },
  spamming: { label: 'Again? Then burn', move: dialStep },
  range: { label: 'Nowhere to cool', move: crucibleRam }
};

export const kilnPhases = [
  { recovery: 0.80, rotation: [slagLanes, crucibleRam, ventBurst] },
  { below: 0.70, recovery: 0.68, rotation: [coolingFault, slagLanes, crucibleRam, whiteSeam],
    adds: { id: 'grave-hound', cap: 2, positions: [[-140, 0], [140, 0]] } },
  { below: 0.32, recovery: 0.55, rotation: [whiteSeam, ventBurst, crucibleRam, slagLanes, coolingFault],
    adds: { id: 'grave-hound', cap: 2, positions: [[0, -140]] } }
];
