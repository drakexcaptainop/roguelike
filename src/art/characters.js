import { TAU, diamond, ellipse, glow, gradient, line, polygon, unit } from './paint.js';

const INK = '#10121d';
const heroes = {
  rogue: { cloth: '#26756e', dark: '#193839', edge: '#82e3be', pale: '#d7ffe4', skin: '#bd876e', speed: 13 },
  priest: { cloth: '#d1b989', dark: '#655171', edge: '#ffda83', pale: '#fff5ce', skin: '#a86f56', speed: 9 },
  warlock: { cloth: '#673b7e', dark: '#362448', edge: '#d398f5', pale: '#ffe1ff', skin: '#9a778c', speed: 10 },
  druid: { cloth: '#647745', dark: '#374633', edge: '#c5d574', pale: '#f1f6b9', skin: '#b68d69', speed: 8 }
};

function strokeLimb(ctx, color, width, ...points) {
  line(ctx, INK, width + 2.2, ...points);
  line(ctx, color, width, ...points);
}

function drawCloak(ctx, palette, id, sway) {
  const cloth = gradient(ctx, -10, -22, 11, 1, [[0, palette.cloth], [1, palette.dark]]);
  const hem = id === 'rogue' ? -1 : 5;
  polygon(ctx, cloth, [[-8, -20], [3, -20], [5, -9], [9 + sway, hem - 2],
    [1 + sway, hem], [-3 + sway, hem - 3], [-13 + sway, hem + 1], [-10, -10]], INK, 2);
  line(ctx, palette.edge, 1, [-10, -11], [-11 + sway, hem - 1], [-4 + sway, hem - 3]);
  line(ctx, palette.dark, 1.2, [-4, -15], [-5 + sway, hem - 2]);
}

function drawHead(ctx, id, palette) {
  if (id === 'druid') {
    for (const side of [-1, 1]) {
      strokeLimb(ctx, '#8d7456', 2.5, [side * 4, -26], [side * 9, -33], [side * 10, -40]);
      line(ctx, '#c6aa76', 1.3, [side * 8, -33], [side * 5, -37]);
      line(ctx, '#c6aa76', 1.3, [side * 9, -36], [side * 13, -39]);
      ellipse(ctx, '#91a756', side * 11, -38, 2.7, 1.1, side * -0.5);
    }
    polygon(ctx, '#8c6548', [[-8, -29], [-1, -34], [7, -30], [8, -23], [3, -17], [-5, -21]], INK, 1.6);
    polygon(ctx, palette.skin, [[-4, -29], [3, -31], [7, -27], [5, -22], [0, -23]]);
    line(ctx, palette.pale, 1.5, [2, -26], [5, -26]);
    line(ctx, '#c5a175', 1, [-3, -27], [-4, -23], [0, -19]);
    return;
  }

  if (id === 'priest') {
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(-1, -31, 9.5, 6.2, -0.23, Math.PI, TAU);
    ctx.stroke();
    diamond(ctx, -1, -37, 1.7, 2.3, palette.pale);
    polygon(ctx, '#f0e4c4', [[-7, -30], [-1, -34], [7, -31], [9, -25],
      [7, -20], [2, -19], [-5, -20], [-8, -24]], INK, 1.6);
    polygon(ctx, palette.skin, [[0, -29], [6, -29], [8, -25], [5, -21], [1, -22], [-1, -26]]);
    line(ctx, palette.pale, 1.2, [3, -26], [6, -26]);
    return;
  }

  if (id === 'warlock') {
    polygon(ctx, palette.cloth, [[-9, -29], [-7, -34], [-10, -40], [-3, -37], [0, -33],
      [5, -34], [11, -39], [8, -30], [10, -24], [6, -19], [-6, -20]], INK, 2);
    line(ctx, palette.edge, 1, [-8, -36], [-5, -31], [-7, -26]);
    polygon(ctx, '#241733', [[-2, -30], [5, -31], [8, -26], [6, -22], [1, -22], [-3, -26]]);
    diamond(ctx, 4, -26, 3, 1.35, palette.pale, palette.edge);
    return;
  }

  polygon(ctx, '#285556', [[-10, -25], [-8, -31], [-2, -35], [5, -33],
    [10, -28], [7, -22], [1, -19], [-7, -22]], INK, 2);
  polygon(ctx, '#173131', [[-4, -29], [5, -31], [8, -27], [6, -22], [0, -22]]);
  line(ctx, palette.edge, 1.3, [-7, -30], [-2, -33], [5, -32]);
  line(ctx, palette.pale, 1.4, [1, -27], [6, -27.5]);
  line(ctx, '#528985', 1.2, [1, -24], [6, -24.5]);
}

function weapon(ctx, id, palette, time, energy) {
  if (id === 'rogue') {
    line(ctx, '#866f63', 3, [-5, 0], [3, 0]);
    polygon(ctx, '#99bebe', [[2, -4], [16, -4], [22, -1], [11, 3], [2, 3]], INK, 1.4);
    polygon(ctx, palette.pale, [[2, -3], [16, -3], [20, -1], [2, 0]]);
    line(ctx, palette.edge, 2, [2, -5], [2, 4]);
  } else if (id === 'druid') {
    strokeLimb(ctx, '#8c6c4e', 4, [-9, 0], [16, -1]);
    polygon(ctx, '#545c46', [[12, -8], [21, -10], [26, -5], [26, 5], [19, 8], [12, 4]], INK, 1.5);
    polygon(ctx, '#829262', [[12, -8], [21, -10], [26, -5], [18, -4]]);
    line(ctx, palette.edge, 1.5, [16, -5], [17, 0], [21, 2], [20, 6]);
    line(ctx, '#caaa70', 1, [5, -3], [5, 2]);
  } else if (id === 'priest') {
    strokeLimb(ctx, '#b99461', 2.8, [-10, 0], [16, 0]);
    glow(ctx, 19, 0, 13 + energy * 9, palette.edge, 0.56 + energy * 0.3);
    polygon(ctx, '#b79258', [[13, 0], [17, -7], [23, -7], [26, 0], [23, 7], [17, 7]], INK, 1);
    diamond(ctx, 20, 0, 4, 6, palette.pale, palette.edge);
  } else {
    const pulse = 1 + 0.14 * Math.sin(time * 9);
    glow(ctx, 9, -1, 14 + energy * 13, '#ba63e9', 0.7 + energy * 0.25);
    polygon(ctx, '#a354c3', [[2, 0], [7, -4], [10, -8 * pulse], [15, -3], [13, 4],
      [10, 7], [5, 4]], '#442957', 1);
    diamond(ctx, 10, 0, 3.6, 5.5 * pulse, palette.pale, '#e7a8f5');
    ellipse(ctx, palette.edge, 16, -6 - pulse, 1, 1);
  }
}

export function drawHero(ctx, {
  x, y, id = 'rogue', radius = 16, time = 0, angle = 0,
  moving = false, state = moving ? 'walk' : 'idle', attackProgress = 0, flash = 0
}) {
  if (!(radius > 0)) return;
  const hero = Object.hasOwn(heroes, id) ? id : 'rogue';
  const palette = heroes[hero];
  const direction = Math.cos(angle) < 0 ? -1 : 1;
  const progress = unit(attackProgress);
  const attack = state === 'attack' ? Math.sin(progress * Math.PI) : 0;
  const stride = state === 'walk' ? Math.sin(time * palette.speed) : 0;
  const bounce = state === 'walk' ? Math.abs(stride) * 2 : Math.sin(time * 3) * 0.8;
  const sway = Math.sin(time * 5) * 1.5 - stride * 2.5 - attack * 3;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius / 16, radius / 16);
  ellipse(ctx, '#0a0c1490', 2, 2, 15, 6);
  ellipse(ctx, '#0b0e16ac', 0, 0, 10, 4);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.scale(direction, 1);
  ctx.translate(attack * 3, -bounce - attack * 2);

  for (const side of [-1, 1]) {
    const footX = side * 4 + stride * side * 3;
    const footY = 2 - Math.max(0, stride * side) * 3 + bounce * 0.7;
    strokeLimb(ctx, palette.dark, 5.6, [side * 4, -10], [footX - 1, footY - 3], [footX + 2, footY]);
    line(ctx, palette.cloth, 1.3, [footX, footY - 2], [footX + 2, footY - 1]);
  }
  if (hero === 'rogue') {
    ctx.save();
    ctx.translate(-9, -10 - stride * 2);
    ctx.rotate(2.65 - attack);
    weapon(ctx, hero, palette, time, attack);
    ctx.restore();
  }
  drawCloak(ctx, palette, hero, sway);
  polygon(ctx, palette.cloth, [[-7, -20], [-2, -24], [7, -21], [10, -16], [6, -11],
    [1, -12], [-7, -13]], INK, 1.7);
  line(ctx, palette.edge, 1.4, [-6, -18], [-2, -20], [3, -17]);
  line(ctx, '#241d27', 2, [-7, -11], [6, -10]);
  diamond(ctx, 1, -11, 2.5, 2.4, palette.edge, palette.pale);
  drawHead(ctx, hero, palette);

  const grip = [8 + attack * 4, -15 + stride * 2];
  strokeLimb(ctx, palette.dark, 6, [5, -19], grip);
  ellipse(ctx, palette.skin, grip[0], grip[1], 2.8, 2.3);
  ctx.save();
  ctx.translate(...grip);
  const pitch = Math.atan2(Math.sin(angle) * 0.65, Math.abs(Math.cos(angle)));
  ctx.rotate(hero === 'rogue' || hero === 'druid'
    ? pitch - 0.69 + (state === 'attack' ? (progress - 0.3) * 1.9 * attack : 0)
    : pitch * 0.55 - 0.31 + attack * 0.22);
  weapon(ctx, hero, palette, time, attack);
  ctx.restore();
  if (flash > 0) glow(ctx, 0, -19, 21, '#fff7f0', unit(flash) * 0.65);
  ctx.restore();
}

