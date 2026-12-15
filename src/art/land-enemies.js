import { diamond, ellipse, glow, gradient, line, polygon } from './paint.js';

const ink = '#201927';
const ivory = '#fff4ce';
const shell = (ctx, color, points) => polygon(ctx, color, points, ink, 1.75);

function bramble(ctx, color, motion) {
  const stride = Math.sin(motion) * 5;
  for (const [x, shift] of [[-12, stride], [8, -stride]]) {
    line(ctx, ink, 6, [x, -11], [x + shift * .55, -4], [x + shift, 2]);
    line(ctx, '#716242', 3, [x, -11], [x + shift * .55, -4], [x + shift, 2]);
  }
  line(ctx, '#4d5835', 4, [-15, -13], [-24, -19], [-24, -28]);
  shell(ctx, '#557340', [[-19,-12],[-17,-18],[-21,-23],[-10,-20],[-11,-29],[-3,-22],
    [3,-28],[6,-21],[12,-29],[14,-32],[17,-23],[23,-18],[25,-13],[16,-10],[9,-13],[2,-5],[-10,-8]]);
  polygon(ctx, '#8ea254', [[-17,-18],[-4,-20],[6,-21],[11,-25],[15,-26],[20,-19],[8,-17],[-2,-13]]);
  line(ctx, '#352c25', 1.4, [16,-14],[24,-15]);
  diamond(ctx, 17, -19, 2, 1.5, color);
  for (const x of [-13, -8, -3, 2]) line(ctx, '#b2b577', 1, [x,-17], [x+3,-15]);
}

function gum(ctx, color, motion, stage) {
  const breathe = Math.sin(motion) * 2;
  const jelly = gradient(ctx, -14, -24, 12, 2, [[0, '#ffd59c'], [.43, color], [1, '#a14355']]);
  ctx.beginPath();
  ctx.moveTo(-23, -1);
  ctx.bezierCurveTo(-23, -5, -19, -29-breathe, -1, -27-breathe);
  ctx.bezierCurveTo(16, -29-breathe, 24, -10, 23, -1);
  ctx.bezierCurveTo(14, 5, -10, 6, -23, -1);
  ctx.fillStyle = jelly;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.65;
  ctx.stroke();
  ellipse(ctx, '#fff0bc9b', -9, -20-breathe, 7, 2.5, -.42);
  for (const [x, y] of [[-14,-7], [8,-15], [17,-6]]) ellipse(ctx, '#ffdba07b', x, y, 2.4, 2);
  ellipse(ctx, ink, 3, -9, 1.3, 2.2);
  ellipse(ctx, ink, 12, -10, 1.3, 2.2);
  line(ctx, '#8a374b', 1.2, [6,-4], [9,-4], [11,-6]);
  if (stage !== undefined && stage >= 0) {
    for (const [x, h] of [[-11,-27], [-4,-33], [4,-30]]) {
      line(ctx, '#53633c', 2, [x,-21], [x+1,h]);
      ellipse(ctx, h < -30 ? '#fdd298' : '#d69272', x+2, h, 5, 2.6, -.16);
    }
  }
}

function tinker(ctx, color, motion) {
  const stride = Math.sin(motion) * 3;
  line(ctx, '#79665e', 5, [-9,-9], [-10+stride,2]);
  line(ctx, '#ab8171', 5, [3,-8], [6-stride,2]);
  shell(ctx, '#5a575f', [[-22,-5],[-23,-27],[-17,-32],[-8,-32],[-5,-21],[-4,-9],[-11,-4]]);
  shell(ctx, '#aa7251', [[-13,-4],[-12,-23],[-2,-29],[10,-21],[11,-7],[3,-1]]);
  line(ctx, '#f0a461', 2, [-20,-29],[-19,-36],[-14,-36],[-13,-25],[5,-17]);
  shell(ctx, '#6d654a', [[-6,-24],[-9,-34],[-3,-39],[5,-37],[13,-32],[15,-30],[9,-24]]);
  ellipse(ctx, '#352c3b', 8, -31, 5.2, 3.8);
  ellipse(ctx, color, 10, -31, 2.6, 2.5);
  line(ctx, '#77584a', 6, [5,-19],[13,-11],[19,-15]);
  ellipse(ctx, '#292739', 19, -16, 6.5, 6.5);
  line(ctx, '#ffa86e', 1.2, [19,-22],[21,-26],[24,-26]);
  glow(ctx, 24, -26, 9, color, .44);
}

function diver(ctx, color, motion) {
  const flick = Math.sin(motion) * 4;
  shell(ctx, '#286b70', [[-24,-1],[-16,-15+flick],[-8,-9],[-4,-19],[2,-25],[15,-27],[22,-21],[21,-12],
    [13,-9],[10,-3],[15,1],[7,4],[1,-2],[-9,-4],[-16,-7+flick]]);
  polygon(ctx, '#4ab696', [[-17,-13+flick],[-7,-12],[-2,-21],[8,-25],[15,-25],[21,-20],[12,-14],[1,-14],[-6,-8]]);
  line(ctx, '#adf3cc', 1.4, [-9,-13],[-6,-17],[-3,-20],[-3,-26]);
  shell(ctx, '#acd794', [[4,-20],[8,-28],[13,-26],[16,-21]]);
  ellipse(ctx, '#222b37', 11, -24, 1.6, 2.1);
  line(ctx, '#193846', 1.6, [9,-13],[16,-14],[21,-16]);
  diamond(ctx, -10, -6, 2.3, 1.4, color);
}

function shield(ctx, color, motion) {
  const shift = Math.sin(motion) * 2;
  line(ctx, '#635c58', 8, [-10,-8],[-12+shift,2]);
  line(ctx, '#74645b', 8, [4,-9],[5-shift,2]);
  shell(ctx, '#63735c', [[-20,-9],[-21,-24],[-13,-34],[-3,-34],[8,-25],[13,-15],[6,-7],[-7,-4]]);
  polygon(ctx, '#aab68c', [[-20,-23],[-13,-34],[-3,-34],[4,-29],[-7,-24],[-14,-18]]);
  line(ctx, '#3e4d46', 2, [-16,-28],[-10,-24],[-5,-21]);
  line(ctx, '#3e4d46', 2, [-7,-33],[-3,-27],[-2,-22]);
  shell(ctx, '#373f42', [[-1,-28],[10,-31],[16,-25],[13,-18],[4,-18]]);
  line(ctx, color, 2, [6,-24],[12,-24]);
  shell(ctx, '#a99569', [[8,-23],[22,-25],[29,-14],[24,0],[15,4],[6,-4],[4,-15]]);
  polygon(ctx, color, [[8,-23],[22,-25],[25,-20],[16,-17],[8,-7],[6,-14]]);
  diamond(ctx, 17, -12, 6, 8, '#5e6b58', '#d1c49a');
  line(ctx, '#ece0a7', 1.2, [17,-19],[17,-5]);
}

function harpy(ctx, color, motion, stage, pose) {
  const folded = pose.grounded || pose.striking;
  const reach = folded ? 14 : 24 + Math.sin(motion) * 6;
  for (const side of [-1, 1]) {
    const lift = folded ? 0 : Math.sin(motion) * 5;
    shell(ctx, '#545979', [[side*3,-17],[side*12,-28-lift],[side*reach,-34-lift],
      [side*(reach+3),-24-lift],[side*(reach-3),-21-lift],[side*(reach-5),-13-lift],
      [side*9,-12],[side*6,-6]]);
    polygon(ctx, '#8d9eca', [[side*4,-17],[side*12,-28-lift],[side*reach,-34-lift],[side*(reach-3),-26-lift],[side*11,-20]]);
    line(ctx, color, 1.25, [side*8,-14], [side*14,-21-lift], [side*(reach+1),-30-lift]);
    line(ctx, '#ccb39b', 2.6, [side*4,-8],[side*6,0],[side*9,2]);
  }
  shell(ctx, '#62718a', [[-9,-16],[-4,-30],[0,-36],[3,-30],[8,-38],[12,-27],[16,-23],[10,-18],[7,-10],[2,-5]]);
  polygon(ctx, '#d6c7ab', [[8,-28],[16,-23],[11,-22],[11,-19],[7,-23]]);
  diamond(ctx, 9, -26, 1.7, 1.2, '#fff1b3');
  if (stage !== undefined && stage >= 0) {
    shell(ctx, '#aaa178', [[-6,-33],[-8,-43],[-2,-40],[0,-47],[4,-40],[10,-43],[8,-34]]);
    glow(ctx, 1, -39, 17, color, .29);
  }
}

function duelist(ctx, color, motion, stage, pose) {
  const stride = Math.sin(motion) * 3;
  line(ctx, '#67525d', 5, [-6,-10],[-7+stride,2]);
  line(ctx, '#8e6b62', 5, [5,-10],[9-stride,2]);
  shell(ctx, '#5b3b51', [[-15,-2],[-11,-27],[-2,-32],[10,-24],[8,-9],[15,-5],[6,-5],[-1,3]]);
  polygon(ctx, '#9b6464', [[-11,-27],[-2,-32],[8,-28],[8,-21],[0,-18],[-7,-19]]);
  shell(ctx, '#d8cab2', [[-5,-34],[1,-41],[10,-38],[12,-30],[8,-24],[2,-24]]);
  line(ctx, '#3e2f3f', 1.8, [3,-34],[9,-34],[8,-32]);
  const angle = pose.striking ? -.2 : -.8;
  line(ctx, '#795a69', 4, [7,-20],[14,-13]);
  line(ctx, '#eddccc', 2.8, [12,-11],[29,-11 + angle*22]);
  line(ctx, '#c69166', 2.5, [14,-7],[9,-15]);
  const lightY = pose.parrying ? -32 : -14;
  line(ctx, '#a97060', 3.5, [-9,-22],[-16,lightY]);
  glow(ctx, -17, lightY, pose.parrying ? 24 : 12, color, .65);
  shell(ctx, '#c28c59', [[-21,lightY-5],[-13,lightY-5],[-12,lightY+3],[-17,lightY+6],[-22,lightY+3]]);
  diamond(ctx, -17, lightY, 2, 4, '#fff0a3');
}

function hound(ctx, color, motion) {
  const stride = Math.sin(motion) * 5;
  for (const [x, shift] of [[-11,stride],[9,-stride]]) {
    line(ctx, '#22202f', 6, [x,-14],[x+3,-5],[x+shift,1]);
    line(ctx, '#a79a9a', 2, [x,-14],[x+3,-5],[x+shift,1]);
  }
  line(ctx, '#887881', 2, [-16,-15],[-23,-19],[-28,-12]);
  shell(ctx, '#5d5367', [[-18,-12],[-16,-23],[-7,-28],[0,-24],[4,-19],[10,-24],[12,-33],[16,-25],
    [23,-20],[26,-15],[25,-11],[18,-10],[12,-14],[6,-10],[-3,-16],[-10,-10]]);
  for (const x of [-10,-6,-2]) line(ctx, '#bbbbad', 1.65, [x,-23],[x+2,-18],[x+1,-15]);
  polygon(ctx, '#ccbcad', [[10,-24],[16,-25],[23,-20],[26,-15],[18,-15],[12,-18]]);
  line(ctx, '#795866', 1.4, [18,-12],[25,-12]);
  diamond(ctx, 17, -20, 2, 1.35, color);
}

function witch(ctx, color, motion) {
  const drift = Math.sin(motion) * 2;
  shell(ctx, '#584362', [[-16,1],[-11,-16],[-9,-28],[1,-34],[10,-25],[8,-14],[15+drift,1],[7,-2],[0,3],[-7,-2]]);
  polygon(ctx, '#886278', [[-9,-28],[1,-34],[10,-25],[4,-15],[-3,-16],[-8,-6]]);
  shell(ctx, '#3a3e49', [[-17,-28],[-9,-33],[-7,-41],[-14,-48],[-2,-46],[6,-41],[9,-33],[18,-29],[5,-25]]);
  line(ctx, '#9f797b', 2.2, [-8,-34],[1,-35],[8,-33]);
  ellipse(ctx, color, 6, -24, 2.1, 1.35);
  line(ctx, '#8d7d64', 3, [15,1],[17,-24],[15,-33],[19,-39]);
  glow(ctx, 19, -38, 15, color, .48);
  diamond(ctx, 19, -38, 4, 6, '#e9b8d9', '#76557e');
}

function acolyte(ctx, color, motion) {
  const sway = Math.sin(motion) * 2;
  shell(ctx, '#7b625b', [[-15,3],[-10,-16],[-7,-28],[0,-32],[9,-26],[11,-12],[16+sway,3],[4,1],[-3,4]]);
  polygon(ctx, '#d0b88a', [[-7,-28],[0,-32],[9,-26],[8,-14],[2,-5],[-4,-17]]);
  shell(ctx, '#dfc68e', [[-7,-25],[-9,-40],[0,-44],[8,-38],[9,-28],[1,-23]]);
  ellipse(ctx, '#3c2d3e', 2, -32, 4.9, 5);
  line(ctx, '#e9cfa0', 2.25, [-7,-15],[3,-14],[11,-17]);
  shell(ctx, '#696050', [[5,-17],[19,-17],[17,-13],[7,-13]]);
  for (const [x, h] of [[9,9],[15,13],[19,7]]) {
    line(ctx, '#efd1a1', 2.5, [x,-17],[x,-17-h]);
    glow(ctx, x, -19-h, 10, color, .49);
    diamond(ctx, x, -19-h, 1.5, 3, ivory);
  }
}

const regular = (draw, color, height, hovering = false) => ({ draw, color, height, hovering });
const champion = (draw, color, height, hovering = false) => ({ ...regular(draw, color, height, hovering), boss: true });

export const landEnemies = {
  'bramble-stalker': regular(bramble, '#e1ec87', 32),
  gumroot: regular((ctx, color, motion) => gum(ctx, color, motion), '#f7a572', 28),
  'rust-tinker': regular(tinker, '#ffc47e', 39),
  'marsh-diver': regular(diver, '#b0f7d0', 28),
  shellback: regular(shield, '#cedc9d', 34),
  'storm-harpy': regular((ctx, color, motion, _, pose) => harpy(ctx, color, motion, undefined, pose), '#b5cbfd', 36, true),
  'lantern-duelist': regular(duelist, '#ffd381', 41),
  'grave-hound': regular(hound, '#dbbfdc', 33),
  'bog-witch': regular(witch, '#efb7eb', 46),
  'candle-acolyte': regular(acolyte, '#ffe9a2', 44),
  'mother-gumroot': champion(gum, '#f8a57e', 35),
  'bell-tower-matriarch': champion(harpy, '#a1c4ff', 47, true)
};
