// Canvas art for the creatures of Gallowmere and the Bone Cellars and for the Bell Warden.
import { diamond, ellipse, glow, line, polygon } from './paint.js';

const ink = '#161220';
const ivory = '#fff1d2';
const shell = (ctx, color, points) => polygon(ctx, color, points, ink, 1.75);

function weeper(ctx, color, motion) {
  const drift = Math.sin(motion) * 2;
  glow(ctx, 0, -22, 26, color, .22);
  shell(ctx, '#3d3a52', [[-14,2+drift],[-11,-14],[-8,-30],[0,-35],[8,-30],[11,-14],[15,2-drift],[7,-3],[0,3],[-7,-3]]);
  shell(ctx, '#d7d3e2', [[-6,-36],[-7,-44],[0,-48],[7,-44],[6,-36],[0,-32]]);
  polygon(ctx, '#2d2a3f', [[-9,-34],[-8,-47],[0,-51],[8,-47],[9,-34],[0,-29]]);
  line(ctx, color, 1.4, [-3,-41], [-3,-34]);
  line(ctx, color, 1.4, [3,-41], [3,-34]);
  line(ctx, '#cfcadd', 3, [-10,-22], [-4,-30]);
  line(ctx, '#cfcadd', 3, [10,-22], [4,-30]);
}

function hearseBearer(ctx, color, motion) {
  const stride = Math.sin(motion) * 2;
  line(ctx, '#2a2833', 6, [-7,-10], [-8+stride,2]);
  line(ctx, '#2a2833', 6, [7,-10], [8-stride,2]);
  shell(ctx, '#5a4338', [[-6,-34],[-14,-44],[-6,-52],[8,-50],[16,-42],[10,-30]]);
  line(ctx, '#b98a46', 1.4, [1,-50], [1,-33]);
  shell(ctx, '#2a2833', [[-14,-8],[-13,-27],[-7,-32],[8,-32],[14,-27],[15,-8],[5,1],[-5,1]]);
  shell(ctx, '#3a3744', [[-6,-30],[-8,-44],[0,-47],[8,-44],[6,-30]]);
  polygon(ctx, ink, [[-5,-41],[5,-41],[5,-37],[-5,-37]]);
  line(ctx, color, 1.5, [-4,-39], [4,-39]);
  diamond(ctx, 0, -20, 3, 5, '#b98a46', ink);
}

function ashCrawler(ctx, color, motion) {
  const skitter = Math.sin(motion * 2) * 3;
  for (const x of [-12, -4, 6, 14]) {
    line(ctx, '#2a201e', 2.4, [x,-7], [x+skitter*.4,-1], [x+skitter,2]);
  }
  for (const [x, r] of [[-24, 5], [-33, 3.6], [-40, 2.4]]) ellipse(ctx, '#5a534d99', x, -3, r * 1.6, r * .6);
  shell(ctx, '#3a2f2c', [[-18,-3],[-15,-12],[-4,-15],[8,-14],[18,-10],[22,-5],[12,0],[-8,1]]);
  shell(ctx, '#4a3a35', [[10,-13],[16,-17],[24,-13],[22,-6],[14,-6]]);
  line(ctx, color, 1.2, [-12,-8], [-4,-11], [4,-7]);
  line(ctx, color, 1.2, [-2,-4], [6,-9], [13,-5]);
  diamond(ctx, 19, -12, 1.8, 1.5, color);
  glow(ctx, 0, -8, 16, color, .26);
}

function kilnThrall(ctx, color, motion) {
  const flick = Math.sin(motion * 3) * 2;
  glow(ctx, 0, -20, 28, color, .24);
  line(ctx, '#3a2622', 5, [-5,-9], [-6,2]);
  line(ctx, '#3a2622', 5, [5,-9], [6,2]);
  shell(ctx, '#5a3a30', [[-11,-8],[-12,-26],[-7,-31],[7,-31],[12,-26],[11,-8],[0,0]]);
  for (const [x, y] of [[-5,-14],[3,-22],[-3,-27]]) line(ctx, color, 1.3, [x-3,y], [x+4,y-1]);
  shell(ctx, '#3a2622', [[-6,-31],[-6,-42],[0,-45],[6,-42],[6,-31]]);
  diamond(ctx, -2.5, -38, 1.6, 1.4, color);
  diamond(ctx, 2.5, -38, 1.6, 1.4, color);
  for (const x of [-4, 0, 4]) polygon(ctx, x ? '#ff9a3a' : '#ffcf6a', [[x-3,-44],[x,-52-flick-Math.abs(x)],[x+3,-44]]);
  shell(ctx, '#c8501f', [[10,-22],[17,-24],[18,-17],[11,-15]]);
  glow(ctx, 14, -20, 10, '#ff9a3a', .4);
}

function bellWarden(ctx, color, motion, stage) {
  const sway = Math.sin(motion * 1.4) * (2 + stage);
  line(ctx, '#4a3830', 2, [-22,2], [-22,-52]);
  line(ctx, '#4a3830', 2, [22,2], [22,-52]);
  line(ctx, '#4a3830', 2, [-22,-52], [22,-52]);
  shell(ctx, '#2a2833', [[-15,2],[-12,-18],[-8,-32],[0,-36],[8,-32],[12,-18],[15,2],[0,-2]]);
  shell(ctx, '#1c1a24', [[-8,-33],[-9,-47],[0,-52],[9,-47],[8,-33],[0,-29]]);
  polygon(ctx, ink, [[-5,-45],[5,-45],[5,-40],[-5,-40]]);
  line(ctx, color, 1.8, [-3,-43], [3,-43]);
  for (const [x, y] of [[-14,-50],[0,-56],[14,-50],[-18,-30],[18,-30]]) {
    line(ctx, '#7a6a4a', 1, [x,y-6], [x,y]);
    shell(ctx, '#b98a46', [[x-5+sway*.2,y],[x-3,y-9],[x+3,y-9],[x+5-sway*.2,y],[x+sway,y+3]]);
    diamond(ctx, x+sway*.4, y+4, 1.4, 1.4, ivory);
  }
}

const regular = (draw, color, height, hovering = false) => ({ draw, color, height, hovering });

export const graveEnemies = {
  weeper: regular(weeper, '#bfb4ff', 44, true),
  'hearse-bearer': regular(hearseBearer, '#d6b878', 52),
  'ash-crawler': regular(ashCrawler, '#ff8a3c', 18),
  'kiln-thrall': regular(kilnThrall, '#ffa24a', 52),
  'bell-warden': { ...regular(bellWarden, '#ffd98a', 58), boss: true }
};
