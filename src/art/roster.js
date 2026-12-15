import { landEnemies } from './land-enemies.js';
import { graveEnemies } from './grave-enemies.js';
import { overhaulEnemies } from './overhaul-enemies.js';
import { TAU, diamond, ellipse, line, polygon } from './paint.js';

const INK = '#15121e';
const IVORY = '#fff2ce';
const PAPER = '#b9bad7';
const SIDES = [-1, 1];

function shell(ctx, base, lit, points, face) {
  polygon(ctx, base, points, INK, 1.7);
  polygon(ctx, lit, face);
}

function rootSurveyor(ctx, color, motion) {
  for (const side of SIDES) {
    const shift = Math.sin(motion * 0.7) * side * 2;
    const joints = [[side*6,-22],[side*15,-20],[side*21,-30+shift],[side*24,-33+shift]];
    line(ctx, INK, 8, ...joints);
    line(ctx, '#7c6246', 5, ...joints);
    line(ctx, '#a99256', 2, [side*17,-23], [side*22,-21], [side*26,-24]);
    line(ctx, '#86a063', 1.8, [side*9,-27], [side*15,-35], [side*14,-42]);
    line(ctx, '#6d543e', 4, [side*6,-13], [side*13,-3], [side*18,1]);
    diamond(ctx, side*22, -30+shift, 2, 4, color);
  }
  shell(ctx, '#675441', '#86975d', [[-13,-8],[-11,-23],[-7,-35],[0,-41],[8,-34],[12,-23],[14,-7],[5,1],[-5,2]],
    [[-11,-23],[-7,-35],[0,-41],[8,-34],[10,-27],[3,-31],[-4,-26]]);
  diamond(ctx, 0, -24, 6, 8, '#363d32', INK);
  diamond(ctx, 0, -24, 3.8, 5.2, color, IVORY);
  line(ctx, '#a88657', 1.6, [-8,-19], [-5,-12], [-7,-6]);
  line(ctx, '#a88657', 1.6, [8,-19], [5,-12], [7,-6]);
}

function drownedVane(ctx, color, motion, stage) {
  const angle = motion * (0.4 + stage * 0.08);
  shell(ctx, '#725050', '#a66b51', [[-20,0],[-17,-9],[-13,-12],[-12,-25],[12,-25],[13,-12],[17,-9],[20,0]],
    [[-17,-9],[-13,-12],[13,-12],[17,-9],[8,-6],[-8,-6]]);
  ctx.save();
  ctx.translate(0, -24);
  ctx.rotate(angle);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(TAU / 6);
    polygon(ctx, '#9c6f58', [[-3,-12],[-4,-23],[1,-25],[7,-19],[4,-12]], INK, 1.7);
    line(ctx, '#dfab70', 1.3, [-3,-19], [1,-23], [5,-19]);
  }
  ctx.restore();
  ellipse(ctx, INK, 0, -24, 15, 15);
  ellipse(ctx, '#d2a074', 0, -24, 13.5, 13.5);
  ellipse(ctx, '#324950', 0, -24, 10, 10);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    line(ctx, '#9eae9e', 1, [Math.cos(a)*8,-24+Math.sin(a)*8], [Math.cos(a)*6,-24+Math.sin(a)*6]);
  }
  line(ctx, color, 2, [0,-24], [Math.cos(angle)*8,-24+Math.sin(angle)*8]);
  diamond(ctx, 0, -24, 2.5, 2.5, IVORY);
}

function unboundCatalog(ctx, color, motion, stage) {
  for (const side of SIDES) {
    for (let i = 2; i >= 0; i--) {
      const width = 15 + i * 3 + Math.sin(motion * 0.9 + i * 0.7 + side) * (2 + stage);
      const y = -4 * i;
      shell(ctx, i ? '#676781' : '#a0a0b7', i ? '#9195b2' : PAPER,
        [[0,-32+y],[side*width,-39-y],[side*(width+2),-13+y],[side*8,-15+y],[0,-7+y]],
        [[0,-32+y],[side*width,-39-y],[side*(width-2),-34-y],[0,-28+y]]);
      if (i === 0) {
        for (const row of [-29,-25,-21]) line(ctx, '#6c677e', 1.2, [side*5,row], [side*(width-2),row-4]);
      }
    }
  }
  shell(ctx, '#56536a', '#9b87a9', [[-4,-37],[4,-37],[6,-26],[4,-8],[0,-4],[-4,-8],[-6,-26]],
    [[-4,-37],[4,-37],[5,-30],[0,-27],[-5,-30]]);
  diamond(ctx, 0, -25, 3, 6, color, IVORY);
  diamond(ctx, 0, 1 + Math.sin(motion) * 1.6, 2.4, 3.6, color);
}

function lastKiln(ctx, color, motion, stage) {
  for (const side of SIDES) {
    const y = side * Math.sin(motion * 0.8) * 2;
    shell(ctx, '#443441', '#74616c', [[side*9,-24],[side*18,-28],[side*23,-17],[side*21,-4+y],[side*14,1+y],[side*11,-8]],
      [[side*9,-24],[side*18,-28],[side*23,-17],[side*16,-19]]);
    line(ctx, color, 1.4, [side*16,-16], [side*19,-12], [side*18,-8+y]);
  }
  shell(ctx, '#453440', '#806475', [[-13,-8],[-13,-27],[-9,-30],[-10,-40],[-4,-37],[4,-37],[10,-40],[9,-30],[13,-27],[13,-8],[5,1],[-5,1]],
    [[-13,-27],[-9,-30],[-10,-40],[-4,-37],[4,-37],[10,-40],[9,-30],[13,-27],[0,-32]]);
  polygon(ctx, INK, [[-9,-25],[9,-25],[9,-11],[5,-6],[-5,-6],[-9,-11]]);
  for (const y of [-22,-17,-12]) {
    line(ctx, color, 1.7 + stage * 0.25, [-6,y], [0,y+1], [6,y]);
  }
  line(ctx, IVORY, 1.2, [-4,-22], [4,-22]);
}

function folioAnchor(ctx, color, motion) {
  shell(ctx, '#62566e', '#9890b2', [[-10,3],[-11,-15],[0,-28],[10,-15],[10,3],[0,6]],
    [[-11,-15],[0,-28],[10,-15],[0,-10]]);
  diamond(ctx, 0, -10 + Math.sin(motion) * 0.8, 4, 7, color, PAPER);
  line(ctx, '#b9afc5', 1.4, [-8,0], [0,3], [8,0]);
}

export const rosterArt = Object.freeze({
  ...landEnemies,
  ...graveEnemies,
  ...overhaulEnemies,
  'root-surveyor': { draw: rootSurveyor, color: '#d1f18b', height: 42, boss: true },
  'drowned-vane': { draw: drownedVane, color: '#8bf1df', height: 49, boss: true },
  'unbound-catalog': { draw: unboundCatalog, color: '#d0beff', height: 46, boss: true, hovering: true },
  'last-kiln': { draw: lastKiln, color: '#ff9b65', height: 40, boss: true },
  'folio-anchor': { draw: folioAnchor, color: '#d0beff', height: 28 }
});
