import { diamond, ellipse, glow, gradient, line, polygon, unit } from './paint.js';

import { rosterArt } from './roster.js';

const INK = '#16111e';

function mite(ctx, color, motion) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const step = Math.sin(motion * 2 + i * 2 + side) * 3;
      const y = i * 4 - 9;
      const joint = [side * (10 + (i === 1 ? 4 : 0)), y - 2 + step];
      const end = [side * (15 + (i === 1 ? 3 : 0)), y + 4 - step];
      line(ctx, INK, 4.3, [side * 4, y], joint, end);
      line(ctx, '#8d514c', 2, [side * 4, y], joint, end);
    }
  }
  const shell = gradient(ctx, -7, -15, 6, 4, [[0, color], [0.55, '#aa6250'], [1, '#502f38']]);
  polygon(ctx, shell, [[-8, -12], [-4, -17], [4, -17], [9, -11], [9, -4],
    [4, 2], [-4, 2], [-9, -4]], INK, 1.8);
  line(ctx, '#edd1a8', 1.1, [-6, -10], [-3, -14], [1, -15]);
  line(ctx, '#653c42', 1.2, [0, -14], [1, -8], [4, -5], [3, -1]);
  for (const side of [-1, 1]) {
    diamond(ctx, side * 3, -6, 1.6, 1.2, '#ffdfa0');
    line(ctx, '#e4a481', 1.7, [side * 4, -1], [side * 5, 3], [side * 2, 4]);
  }
}

function golem(ctx, color, motion) {
  for (const side of [-1, 1]) {
    const shift = Math.sin(motion) * side * 2;
    polygon(ctx, '#493837', [[side * 3, -10], [side * 9, -9], [side * 12, 2 + shift],
      [side * 4, 4 + shift]], INK, 1.6);
    polygon(ctx, '#876457', [[side * 7, -20], [side * 14, -20], [side * 18, -13],
      [side * 16, -3 + shift], [side * 10, -4 + shift]], INK, 2);
    line(ctx, '#c99875', 1, [side * 13, -17], [side * 16, -13], [side * 15, -7 + shift]);
  }
  polygon(ctx, '#786057', [[-10, -18], [-6, -28], [6, -29], [12, -20], [9, -8],
    [0, -4], [-8, -8]], INK, 2);
  polygon(ctx, '#b29672', [[-10, -18], [-6, -28], [6, -29], [10, -22], [0, -20]]);
  polygon(ctx, '#43343a', [[0, -22], [10, -22], [10, -15], [2, -13], [-7, -17]]);
  line(ctx, color, 2.2, [-4, -18], [4, -17], [8, -19]);
  line(ctx, color, 1.6, [2, -15], [0, -10], [3, -8], [2, -5]);
  glow(ctx, 3, -16, 13, color, 0.24);
}

function wisp(ctx, color, motion) {
  const sway = Math.sin(motion) * 4;
  glow(ctx, 0, -15, 23, color, 0.48);
  const flame = gradient(ctx, 0, -29, 0, -5, [[0, '#684a72'], [0.55, color], [1, '#f0a565']]);
  polygon(ctx, flame, [[sway + 3, -29], [sway + 2, -22], [9, -15], [7, -7],
    [1, -2], [-8, -7], [-10, -14], [-5, -20], [sway - 3, -18]], '#6d4d57', 1.2);
  diamond(ctx, 0, -13, 4, 7, '#fff9da', color);
  for (const side of [-1, 1]) {
    diamond(ctx, side * (12 + sway * 0.3), -12 + side * sway, 1.6, 2.6, color);
  }
}

const forms = { mite, golem, wisp };
const colors = { mite: '#da8a65', golem: '#e8a768', wisp: '#f5df9e' };

export function drawEnemy(ctx, {
  x, y, id, shape = id, color,
  radius = 16, time = 0, phase = 0, stage = 0, angle = 0, moving = true, windup = 0, flash = 0, striking = false, grounded = false, parrying = false, recovering = false, lift = 0
}) {
  if (!(radius > 0)) return;
  const form = Object.hasOwn(forms, shape) ? shape : 'mite';
  const art = Object.hasOwn(rosterArt, id) ? rosterArt[id] : undefined;
  const hovering = !grounded && (art ? art.hovering : form === 'wisp');
  const motion = time * (hovering ? 5 : moving ? 12 : 3) + phase;
  const size = radius / 16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ellipse(ctx, '#0b0c15a8', 1, 2, art?.boss ? 22 : 14, 5.5);
  ctx.translate(0, -lift / size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (windup > 0) glow(ctx, 0, 0, 25, '#ff9267', unit(windup) * 0.52);
  ctx.scale(Math.cos(angle) < 0 ? -1 : 1, 1);
  ctx.translate(striking ? 5 : -unit(windup) * 4 - flash * 2, Math.sin(motion) * (hovering ? 3 : 0.8) - (hovering ? 3 : 0));
  const crouch = grounded ? .7 : 1 - unit(windup) * .22 - (recovering ? .08 : 0);
  ctx.scale(striking ? 1.18 : 1 + unit(windup) * .08, crouch);
  if (parrying) glow(ctx, 0, -18, 38, '#ffc45c', .78);
  if (art) {
    if (art.boss) {
      if (stage > 0) glow(ctx, 0, -15, 28, art.color, Math.min(.48, stage * .16));
      ctx.scale(0.84, 0.84);
    }
    art.draw(ctx, color ?? art.color, motion, stage, { grounded, parrying, striking });
  } else {
    forms[form](ctx, color ?? colors[form], motion);
  }
  if (flash > 0) glow(ctx, 0, -(art?.height ?? 26) / 2, 23, '#fff3cd', unit(flash) * 0.86);
  ctx.restore();
}

