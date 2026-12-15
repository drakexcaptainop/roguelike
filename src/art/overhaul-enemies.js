// Canvas art for the enemy overhaul roster: the 2D roster portraits (dev room, cards, previews).
// Every drawer follows the shared signature (ctx, color, motion, stage, pose). Origin is the feet, y goes up as negative.
import { diamond, ellipse, glow, line, polygon } from './paint.js';

const ink = '#181420';
const ivory = '#fff4d6';
const shell = (ctx, color, points) => polygon(ctx, color, points, ink, 1.75);
const eyes = (ctx, color, x, y, gap = 4) => { for (const s of [-1, 1]) diamond(ctx, x + s * gap, y, 1.8, 1.5, color); };

// ---- Meadows ----
function hedgeJack(ctx, color, motion) {
  const hop = Math.abs(Math.sin(motion)) * 3;
  line(ctx, ink, 5, [-7, -9], [-9, 0]); line(ctx, '#6b5a38', 3, [-7, -9], [-9, 0]);
  line(ctx, ink, 5, [7, -9], [10, 0]); line(ctx, '#6b5a38', 3, [7, -9], [10, 0]);
  shell(ctx, '#3f6b3a', [[-17,-8-hop],[-19,-19],[-14,-30],[-6,-35],[2,-37],[12,-32],[18,-22],[16,-9-hop],[0,-4]]);
  for (const [x, y, r] of [[-12,-26,5],[-3,-34,5],[8,-31,5],[15,-20,4],[-16,-16,4]]) ellipse(ctx, '#6aa04a', x, y - hop, r, r - 1);
  polygon(ctx, '#241c1f', [[-6,-16-hop],[8,-16-hop],[6,-11-hop],[-4,-11-hop]]);
  for (const x of [-3, 0, 3]) line(ctx, ivory, 1.3, [x, -16 - hop], [x + .4, -13 - hop]);
  eyes(ctx, color, 1, -24 - hop, 5);
  diamond(ctx, 0, -40 - hop, 3, 5, '#ff8fb0');
}

function pinwheelPest(ctx, color, motion) {
  line(ctx, '#c79a78', 4, [-6,-7], [-7,1]); line(ctx, '#c79a78', 4, [6,-7], [7,1]);
  shell(ctx, '#f3c6a0', [[-14,-9],[-16,-19],[-9,-27],[2,-29],[13,-24],[16,-14],[10,-6],[-4,-4]]);
  polygon(ctx, '#fff0d0', [[14,-19],[28,-15],[14,-11]], ink, 1.3);
  eyes(ctx, '#2b2320', 3, -19, 4);
  line(ctx, '#a89078', 2, [0,-28], [0,-35]);
  ctx.save(); ctx.translate(0, -37); ctx.rotate(motion * 2.4);
  for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); polygon(ctx, i % 2 ? '#ff7a6a' : color, [[0,0],[12,-1],[12,6]], ink, 1.1); }
  ctx.restore();
  for (let i = 0; i < 3; i++) { const a = motion * 1.6 + i * 2.1; diamond(ctx, Math.cos(a) * 11, -42 + Math.sin(a) * 3, 2, 2.6, '#fff0a3'); }
}

function honeycapBrute(ctx, color, motion) {
  const sway = Math.sin(motion) * 1.5;
  for (const s of [-1, 1]) { line(ctx, ink, 8, [s*10,-10], [s*12,1]); line(ctx, '#7a4f2c', 5, [s*10,-10], [s*12,1]); }
  shell(ctx, '#9c6a3c', [[-19,-4],[-21,-20],[-14,-28],[14,-28],[21,-20],[19,-4],[0,2]]);
  ellipse(ctx, ink, 0, -31, 25, 11); ellipse(ctx, '#ffb43c', 0, -31, 23.4, 9.6);
  for (const x of [-14, -5, 6, 16]) { line(ctx, '#ffd980', 3.4, [x,-26], [x + sway * .3, -17 - (x % 3)]); ellipse(ctx, '#ffd980', x + sway * .3, -16 - (x % 3), 2.4, 2.8); }
  ellipse(ctx, '#f3d8b0', 0, -20, 9, 7); eyes(ctx, '#2b2320', 0, -21, 4); line(ctx, '#2b2320', 1.8, [-3,-16], [3,-16]);
  for (const s of [-1, 1]) { line(ctx, ink, 9, [s*21,-22], [s*25,-12]); line(ctx, '#9c6a3c', 6, [s*21,-22], [s*25,-12]); ellipse(ctx, '#ffb43c', s*26, -10, 6, 5.4); }
}

function marbleSlinger(ctx, color, motion) {
  line(ctx, '#4a3f58', 4, [-4,-9], [-5,1]); line(ctx, '#4a3f58', 4, [4,-9], [6,1]);
  shell(ctx, '#8a6a48', [[-15,-8],[-15,-22],[-8,-24],[-9,-9]]);
  shell(ctx, '#6a5a8a', [[-8,-4],[-9,-22],[-3,-30],[6,-28],[8,-14],[6,-4]]);
  ellipse(ctx, '#f3d0a8', 0, -33, 6, 6); polygon(ctx, '#ff8fb0', [[-7,-35],[0,-44],[7,-35]], ink, 1.3);
  eyes(ctx, '#2b2320', 1, -33, 3);
  line(ctx, '#8a6a48', 1.6, [8,-22], [18,-20]);
  for (const [i, c] of ['#7fd0ff', '#ff8fb0', '#ffe27a'].entries()) { const a = motion * 2 + i * 2.1; ellipse(ctx, c, 14 + Math.cos(a) * 7, -26 + Math.sin(a) * 4, 3.2, 3.2); }
}

// ---- Whisperwood ----
function hushling(ctx, color, motion) {
  const drift = Math.sin(motion) * 4;
  ctx.save(); ctx.globalAlpha *= .45; shell(ctx, color, [[-8+drift,-4],[-9+drift,-20],[0+drift,-30],[9+drift,-20],[8+drift,-4]]); ctx.restore();
  shell(ctx, '#cfe0d2', [[-8,-3],[-9,-19],[-4,-26],[4,-26],[9,-19],[8,-3],[0,-6]]);
  ellipse(ctx, '#e8f2e6', 0, -29, 8, 8);
  for (const s of [-1, 1]) polygon(ctx, '#9fc4a8', [[s*5,-33],[s*13,-42],[s*9,-30]], ink, 1.2);
  eyes(ctx, '#2e4a3c', 0, -29, 3);
}

function thornListener(ctx, color, motion) {
  shell(ctx, '#5b4632', [[-14,2],[-12,-12],[-8,-26],[8,-26],[12,-12],[14,2],[0,5]]);
  for (const s of [-1, 1]) {
    polygon(ctx, '#9a8a6a', [[s*7,-22],[s*20,-34],[s*24,-18],[s*12,-12]], ink, 1.4);
    polygon(ctx, '#d9c9a6', [[s*10,-21],[s*19,-29],[s*20,-20]]);
  }
  for (const [x, y] of [[-12,-10],[-6,-20],[8,-18],[13,-8],[2,-6]]) polygon(ctx, '#8da86a', [[x-2,y],[x,y-9],[x+2,y]], ink, 1);
  eyes(ctx, color, 0, -20, 4); line(ctx, '#241c18', 1.6, [-3,-12], [3,-12 + Math.sin(motion) * .6]);
}

function veilStalker(ctx, color, motion) {
  const flow = Math.sin(motion) * 3;
  polygon(ctx, '#55527a', [[-9,-4],[-12+flow,-24],[-4,-34],[5,-34],[13+flow,-24],[10,-4]], ink, 1.3);
  shell(ctx, '#3c3a52', [[-6,-2],[-7,-24],[-3,-34],[4,-34],[7,-24],[6,-2],[0,2]]);
  shell(ctx, '#2a2840', [[-6,-34],[-8,-44],[0,-48],[8,-44],[6,-34]]);
  eyes(ctx, color, 0, -40, 3);
  line(ctx, '#cfd4e8', 1.6, [6,-24], [16,-30]); line(ctx, '#cfd4e8', 1.6, [-6,-24], [-16,-30]);
}

function mossChoir(ctx, color, motion) {
  shell(ctx, '#6c8a58', [[-11,-2],[-12,-14],[-6,-22],[6,-22],[12,-14],[11,-2],[0,2]]);
  shell(ctx, '#8fb06e', [[-8,-20],[-6,-28],[6,-28],[8,-20]]);
  for (const x of [-5, 0, 5]) polygon(ctx, '#b4d88a', [[x-2,-27],[x,-35],[x+2,-27]], ink, 1);
  eyes(ctx, '#f4f0c8', 0, -23, 3.6); ellipse(ctx, '#241c18', 0, -14, 3.6, 4 + Math.abs(Math.sin(motion * 2)));
  for (const i of [0, 1]) { const u = (motion * .5 + i * .5) % 1; diamond(ctx, (i ? 11 : -11) + Math.sin(u * 6) * 3, -26 - u * 14, 2, 3, color); }
}

// ---- Rootways ----
function burrowGrub(ctx, color, motion) {
  ellipse(ctx, '#5a4632', 0, 1, 21, 5);
  for (let i = 0; i < 4; i++) ellipse(ctx, i % 2 ? '#d8c29a' : '#e8d6b0', -10 + i * 7, -7 - i * 1.5 + Math.sin(motion + i) * .8, 8 - i * .6, 6.5);
  ellipse(ctx, '#b8946a', 12, -13, 8, 7.5);
  for (const s of [-1, 1]) line(ctx, '#3a2a22', 2.4, [19, -12 + s * 3], [25, -12 + s * 7]);
  eyes(ctx, color, 14, -16, 2.6);
  for (const [x, y] of [[-17,0],[16,1],[-6,3]]) ellipse(ctx, '#6b563c', x, y, 4, 3);
}

function sporePuffer(ctx, color, motion) {
  const puff = Math.sin(motion * 1.2) * 1.4;
  for (const s of [-1, 1]) line(ctx, '#7a6a4a', 4, [s*6,-6], [s*7,1]);
  ellipse(ctx, ink, 0, -17, 17 + puff, 15); ellipse(ctx, '#b8a07a', 0, -17, 15.6 + puff, 13.6);
  for (let i = 0; i < 8; i++) ellipse(ctx, i % 2 ? '#d9e69a' : color, Math.cos(i * 2.4) * 9, -17 + Math.sin(i * 2.4) * 8, 3, 3);
  eyes(ctx, '#2b2320', 1, -20, 4.4); ellipse(ctx, '#241c18', 1, -13, 3, 2);
  for (let i = 0; i < 3; i++) { const u = (motion * .4 + i / 3) % 1; glow(ctx, Math.sin(i * 2) * 10, -32 - u * 14, 6 * (1 - u * .5), color, .55 * (1 - u)); }
}

function knotWarden(ctx, color) {
  for (const s of [-1, 1]) { line(ctx, ink, 8, [s*8,-9], [s*9,1]); line(ctx, '#47362a', 5, [s*8,-9], [s*9,1]); }
  shell(ctx, '#5a4632', [[-15,-6],[-16,-26],[-8,-34],[8,-34],[16,-26],[15,-6],[0,0]]);
  ellipse(ctx, '#7a6144', 0, -37, 7, 7); eyes(ctx, color, 0, -38, 3);
  for (let i = 0; i < 5; i++) polygon(ctx, '#8da86a', [[(i-2)*6-2,-38],[(i-2)*6,-48],[(i-2)*6+2,-38]], ink, 1);
  shell(ctx, '#6d5238', [[-3,-34],[16,-36],[22,-18],[16,-2],[-1,-4]]);
  polygon(ctx, '#8a6a48', [[0,-31],[14,-32],[18,-18],[13,-5],[1,-7]]);
  for (const y of [-26, -18, -10]) line(ctx, '#3d2f23', 1.6, [1,y], [16,y - 1]);
  diamond(ctx, 9, -19, 3, 5, color);
}

function rootweaver(ctx, color, motion) {
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * .5 + Math.sin(motion + i) * .15; line(ctx, '#6a8a4a', 2.6, [0,-40], [Math.sin(a)*10,-48], [Math.sin(a)*15,-58 + Math.cos(a)*4]); }
  shell(ctx, '#3f5a3a', [[-14,2],[-10,-16],[-7,-30],[0,-34],[7,-30],[10,-16],[14,2],[0,-2]]);
  ellipse(ctx, '#8a9a6a', 0, -36, 7, 7); eyes(ctx, color, 0, -37, 3);
  for (const s of [-1, 1]) { line(ctx, '#4a6a3c', 4, [s*9,-24], [s*18,-14], [s*22,-4]); polygon(ctx, '#8da86a', [[s*22,-4],[s*24,3],[s*20,3]], ink, 1); }
}

// ---- Lagoon ----
function tideMourner(ctx, color, motion) {
  const sway = Math.sin(motion) * 1.6;
  for (let i = 0; i < 6; i++) line(ctx, i % 2 ? '#4f8f63' : '#386f57', 2, [-10 + i * 4, -20], [-12 + i * 4 + sway, -2]);
  shell(ctx, '#23545c', [[-12,-3],[-13,-22],[-7,-32],[0,-35],[7,-32],[13,-22],[12,-3],[0,1]]);
  ellipse(ctx, '#a9cfc4', 0, -33, 6.4, 7); eyes(ctx, '#061318', 0, -33, 2.6);
  for (const [x, h] of [[-4,8],[1,12],[5,6]]) polygon(ctx, '#e68f86', [[x-1.6,-39],[x,-39-h],[x+1.6,-39]], ink, 1);
  line(ctx, color, 2, [10,-20], [20,-12], [16,-6], [22,-2]); ellipse(ctx, color, 22, -2, 3, 2.2);
}

function bellHand(ctx, color, motion) {
  shell(ctx, '#3a5a60', [[-12,-3],[-12,-22],[-6,-31],[6,-31],[12,-22],[12,-3],[0,1]]);
  ellipse(ctx, '#9cc4b9', 0, -34, 6.4, 6.6); eyes(ctx, '#061318', 0, -34, 2.4);
  line(ctx, '#6a5a42', 2, [14,-6], [14,-48]);
  ctx.save(); ctx.translate(14, -46); ctx.rotate(Math.sin(motion * 1.4) * .3);
  polygon(ctx, '#c19a5d', [[-8,6],[-6,-4],[0,-9],[6,-4],[8,6]], ink, 1.5); ellipse(ctx, '#8a6a3c', 0, 7, 2.6, 2.6);
  ctx.restore();
  glow(ctx, 14, -42, 16, color, .22 + Math.abs(Math.sin(motion * 1.4)) * .2);
}

function marshDiver(ctx, color, motion) {
  const flick = Math.sin(motion * 1.4) * 3;
  polygon(ctx, '#193846', [[-26,-1],[-16,-10+flick],[-10,-4]], ink, 1.3);
  shell(ctx, '#2c6c70', [[-18,-2],[-14,-14],[-4,-20],[10,-22],[20,-16],[22,-9],[12,-3],[-6,0]]);
  polygon(ctx, '#4ab696', [[-8,-14],[2,-19],[12,-20],[18,-14],[8,-9]]);
  for (let i = 0; i < 4; i++) polygon(ctx, '#adf3cc', [[-8+i*6-2,-18-i],[-8+i*6,-26-i],[-8+i*6+2,-18-i]], ink, 1);
  polygon(ctx, '#193846', [[19,-13],[30,-11],[19,-8]], ink, 1.1);
  eyes(ctx, '#fff2a8', 14, -17, 3); diamond(ctx, -12, -6, 2.4, 1.6, color);
}

function barnacleKnight(ctx, color) {
  for (const s of [-1, 1]) { line(ctx, ink, 8, [s*8,-9], [s*8,1]); line(ctx, '#45524c', 5, [s*8,-9], [s*8,1]); }
  shell(ctx, '#5a6a64', [[-14,-5],[-14,-26],[-7,-34],[7,-34],[14,-26],[14,-5],[0,0]]);
  shell(ctx, '#7d8f86', [[-6,-34],[-7,-44],[0,-48],[7,-44],[6,-34]]); line(ctx, '#10201f', 1.6, [-4,-40], [4,-40]); diamond(ctx, 0, -41, 1.8, 1.2, color);
  for (const [x, y] of [[-8,-24],[7,-28],[-3,-12],[10,-16]]) ellipse(ctx, '#d9d4c0', x, y, 3.2, 2.4);
  shell(ctx, '#6a7a70', [[-26,-32],[-15,-34],[-14,-6],[-20,-2],[-26,-8]]);
  for (const y of [-26, -18, -10]) ellipse(ctx, '#d9d4c0', -20, y, 2.4, 2);
  line(ctx, '#8a7a5a', 2.4, [16,-8], [22,-52]); polygon(ctx, '#d8d2b8', [[19,-52],[22,-62],[25,-52]], ink, 1.2);
}

// ---- Archive ----
function pageMoth(ctx, color, motion) {
  const flap = Math.sin(motion * 2.4);
  for (const s of [-1, 1]) {
    shell(ctx, '#e9e0c4', [[s*3,-17],[s*(12+flap*2),-30],[s*(24+flap*3),-28],[s*(22+flap*3),-14],[s*8,-10]]);
    for (const y of [-26, -22, -18]) line(ctx, '#6c6358', 1, [s*8,y+3], [s*(19+flap*3),y]);
  }
  shell(ctx, '#6f6451', [[-4,-8],[-3,-22],[3,-22],[4,-8],[0,-3]]);
  ellipse(ctx, '#d9cfae', 0, -24, 5, 5); eyes(ctx, color, 0, -24, 2.4);
  for (const s of [-1, 1]) line(ctx, '#4d4438', 1.2, [s*2,-27], [s*7,-35]);
}

function binder(ctx, color, motion) {
  shell(ctx, '#7a6a48', [[-18,2],[-16,-18],[-8,-32],[8,-32],[16,-18],[18,2],[0,6]]);
  shell(ctx, '#b59a6a', [[-8,-32],[-9,-42],[0,-46],[9,-42],[8,-32]]);
  for (const y of [-26, -18, -10]) line(ctx, '#4d3f2a', 2, [-15,y], [15,y]);
  eyes(ctx, color, 0, -38, 3);
  ctx.save(); ctx.translate(0, -17); ctx.rotate(motion * .6);
  ellipse(ctx, ink, 0, 0, 8, 8); ellipse(ctx, '#d0b878', 0, 0, 6.6, 6.6);
  for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI * 2 / 3); line(ctx, color, 1.8, [0,0], [0,-6]); }
  ctx.restore();
}

function indexWraith(ctx, color, motion) {
  glow(ctx, 0, -22, 26, color, .2);
  shell(ctx, '#3c3658', [[-13,0],[-11,-16],[-8,-30],[0,-34],[8,-30],[11,-16],[13,0],[6,-4],[0,2],[-6,-4]]);
  ellipse(ctx, '#cfc9e6', 0, -37, 6.4, 7); eyes(ctx, color, 0, -38, 2.8);
  for (let i = 0; i < 4; i++) { const a = motion * .9 + i * Math.PI / 2; polygon(ctx, i ? '#8a7fc0' : color, [[Math.cos(a)*18 - 3, -22 + Math.sin(a)*5],[Math.cos(a)*18, -22 + Math.sin(a)*5 - 3],[Math.cos(a)*18 + 3, -22 + Math.sin(a)*5],[Math.cos(a)*18, -22 + Math.sin(a)*5 + 3]], ink, 1); }
}

function inkScribe(ctx, color, motion) {
  for (const s of [-1, 1]) line(ctx, '#241f3a', 4, [s*5,-9], [s*6,1]);
  shell(ctx, '#2f2a48', [[-12,-3],[-11,-18],[-4,-28],[8,-26],[11,-16],[10,-3],[0,1]]);
  ellipse(ctx, '#e2d8c0', 3, -32, 6, 6.4); eyes(ctx, color, 4, -32, 2.6);
  line(ctx, '#e8e0cc', 2, [10,-18], [24,-36]); polygon(ctx, '#6a58a8', [[22,-37],[27,-44],[26,-35]], ink, 1);
  ellipse(ctx, '#241f3a', -13, -7, 5, 5.4); ellipse(ctx, color, -13, -12 - Math.abs(Math.sin(motion * 3)) * 2, 3, 2 + Math.abs(Math.sin(motion * 3)) * 2);
}

// ---- Gallowmere ----
function lamplighter(ctx, color, motion) {
  const stride = Math.sin(motion) * 2;
  line(ctx, '#251d2e', 4, [-3,-12], [-4+stride,1]); line(ctx, '#251d2e', 4, [3,-12], [5-stride,1]);
  shell(ctx, '#3a3040', [[-8,-4],[-8,-26],[-3,-34],[3,-34],[8,-26],[8,-4],[0,2]]);
  ellipse(ctx, '#e2d4c0', 0, -38, 5.4, 5.8); polygon(ctx, '#251d2e', [[-8,-41],[0,-50],[8,-41]], ink, 1.3); eyes(ctx, '#ffeab0', 1, -38, 2.4);
  line(ctx, '#f3ede0', 2, [8,-22], [28,-26]);
  line(ctx, '#5d4a3a', 1.8, [-8,-24], [-15,-4]); line(ctx, '#5d4a3a', 1.8, [-15,-4], [-15,-44]);
  shell(ctx, '#c19a5d', [[-20,-44],[-10,-44],[-9,-36],[-15,-33],[-21,-36]]);
  glow(ctx, -15, -40, 22 + Math.sin(motion * 3) * 2, color, .75); diamond(ctx, -15, -40, 2.4, 4.6, '#fff0a3');
}

// ---- Cellars ----
function cinderSentinel(ctx, color, motion) {
  shell(ctx, '#3a2622', [[-17,2],[-16,-22],[-12,-28],[12,-28],[16,-22],[17,2],[0,4]]);
  shell(ctx, '#4a2a24', [[-12,-27],[-10,-34],[10,-34],[12,-27]]);
  polygon(ctx, '#120706', [[-8,-4],[-8,-18],[0,-23],[8,-18],[8,-4]]);
  glow(ctx, 0, -12, 14, color, .5 + Math.abs(Math.sin(motion * 2)) * .3); diamond(ctx, 0, -11, 4, 7, color, '#ffd88a');
  ctx.save(); ctx.translate(0, -36); ctx.rotate(Math.sin(motion * .7) * .5);
  polygon(ctx, '#5a3a30', [[-3,-2],[3,-2],[3,-14],[-3,-14]], ink, 1.3); diamond(ctx, 0, -14, 2, 2.4, '#ff9a3a');
  ctx.restore();
}

function boneFurnace(ctx, color, motion) {
  for (const s of [-1, 1]) { line(ctx, ink, 10, [s*10,-10], [s*11,1]); line(ctx, '#2a1816', 7, [s*10,-10], [s*11,1]); }
  shell(ctx, '#4a2a24', [[-20,-4],[-20,-34],[-14,-40],[14,-40],[20,-34],[20,-4],[0,2]]);
  shell(ctx, '#3a2622', [[8,-40],[8,-56],[18,-56],[18,-40]]);
  polygon(ctx, '#120706', [[-11,-8],[-11,-28],[11,-28],[11,-8]]);
  glow(ctx, 0, -17, 17, color, .5 + Math.abs(Math.sin(motion * 2)) * .3);
  for (const x of [-7, -2, 3, 8]) line(ctx, '#6a6678', 1.6, [x,-27], [x,-9]);
  for (let i = 0; i < 4; i++) line(ctx, ivory, 3, [-18 + i * 3, -38 - i % 2 * 4], [-12 + i * 3, -44 - i % 2 * 3]);
  for (const s of [-1, 1]) { line(ctx, ink, 9, [s*22,-30], [s*27,-14]); line(ctx, '#3a2622', 6, [s*22,-30], [s*27,-14]); ellipse(ctx, '#ff7a28', s*28, -12, 5, 5); }
}

const regular = (draw, color, height, hovering = false) => ({ draw, color, height, hovering });

export const overhaulEnemies = {
  'hedge-jack': regular(hedgeJack, '#e1ec87', 40),
  'pinwheel-pest': regular(pinwheelPest, '#ffe27a', 44),
  'honeycap-brute': regular(honeycapBrute, '#ffb43c', 40),
  'marble-slinger': regular(marbleSlinger, '#7fd0ff', 44),
  hushling: regular(hushling, '#cfe9d8', 42, true),
  'thorn-listener': regular(thornListener, '#c9e08a', 36),
  'veil-stalker': regular(veilStalker, '#d5c8ff', 48),
  'moss-choir': regular(mossChoir, '#d8f0a0', 34),
  'burrow-grub': regular(burrowGrub, '#ffd27a', 24),
  'spore-puffer': regular(sporePuffer, '#c8e66a', 32),
  'knot-warden': regular(knotWarden, '#d6e49a', 50),
  rootweaver: regular(rootweaver, '#a6e68a', 58),
  'tide-mourner': regular(tideMourner, '#8bd6e0', 46),
  'marsh-diver': regular(marshDiver, '#b0f7d0', 28),
  'bell-hand': regular(bellHand, '#ffd98a', 50),
  'barnacle-knight': regular(barnacleKnight, '#cfe3c0', 62),
  'page-moth': regular(pageMoth, '#efe6b8', 36, true),
  binder: regular(binder, '#d6b878', 46),
  'index-wraith': regular(indexWraith, '#c2b0ff', 40, true),
  'ink-scribe': regular(inkScribe, '#a89be8', 42),
  lamplighter: regular(lamplighter, '#ffd381', 50),
  'cinder-sentinel': regular(cinderSentinel, '#ff9b4a', 44),
  'bone-furnace': regular(boneFurnace, '#ff8a3c', 58)
};
