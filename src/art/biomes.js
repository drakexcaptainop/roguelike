import { diamond, ellipse, glow, gradient, line, polygon, seedRandom, TAU } from './paint.js';
import { featureBounds } from '../engine/geometry.js';
import { DIRECTION, doorway } from '../world/world.js';

const fallback = 'marmalade-meadows';
const landOf = room => room.biome?.id ?? room.biome ?? fallback;
const rollers = (room, n) => seedRandom(room.artSeed ?? room.seed ?? 0, n, 9);
const area = (room, random) => ({
  x: room.bounds.left + random() * (room.bounds.right - room.bounds.left),
  y: room.bounds.top + random() * (room.bounds.bottom - room.bounds.top)
});

const palette = {
  lanternrest: ['#dbc591', '#654657', '#877758', '#524a4f'],
  'marmalade-meadows': ['#efd2ad', '#cfad89', '#87965a', '#556d4a'],
  whisperwood: ['#182e31', '#0d2429', '#375847', '#223b39'],
  'drowned-lagoon': ['#346b6f', '#194950', '#ac9d6b', '#807f55'],
  stormspire: ['#283b5c', '#11182c', '#555572', '#383a52'],
  gallowmere: ['#513040', '#211e30', '#55515d', '#403e4d'],
  'moon-cathedral': ['#342d50', '#171724', '#383346', '#272637'],
  'sunken-archive': ['#142122', '#090f12', '#35423f', '#232e2f'],
  'bone-cellars': ['#2a1a16', '#0d0706', '#4a2f27', '#33201b']
};

function edgePoints(b, step, draw) {
  for (let x = b.left; x <= b.right; x += step) {
    draw(x, b.top - 10, 1);
    draw(x + step * .32, b.bottom + 14, -1);
  }
  for (let y = b.top + step / 2; y < b.bottom; y += step) {
    draw(b.left - 17, y, 1);
    draw(b.right + 20, y, -1);
  }
}

function rubbledPath(ctx, points, colors, width) {
  line(ctx, colors[0], width + 10, ...points);
  line(ctx, colors[1], width, ...points);
  line(ctx, colors[2], 3, ...points);
}

function meadows(ctx, room, rng) {
  const { entry = { x: 131, y: 270 }, exit = { x: 875, y: 270 }, bounds: b } = room;
  ellipse(ctx, '#f8deb179', 762, 30, 205, 81);
  for (let i = 0; i < 17; i++) {
    const x = rng() * 960;
    const y = 26 + rng() * 500;
    ellipse(ctx, ['#9da76454', '#506f503c', '#a4ad754a'][i % 3], x, y, 65 + rng() * 160, 12 + rng() * 42, rng() * .24 - .12);
  }
  if (room.screen) approachPaths(ctx, room, ['#586846', '#81885b', '#c4b4806e'], 42);
  else rubbledPath(ctx, [[b.left,entry.y+16], [entry.x,entry.y], [267, 257], [410, 304],
    [609, 320], [745, exit.y + 38], [b.right,exit.y]], ['#7d8256','#9a9067','#bea97965'], 34);
  if (room.screen?.id === 'M4' || room.screen?.id === 'M9') {
    const boss = room.screen.id === 'M9';
    for (let i = 0; i < 64; i++) {
      const angle = i * TAU / 64;
      const x = 488 + Math.cos(angle) * (boss ? 285 : 185), y = 270 + Math.sin(angle) * (boss ? 155 : 125);
      if (boss) ellipse(ctx, '#a56c665e', x, y, 24, 9, angle * .3);
      else flower(ctx, x, y, 7 + rng() * 3, i % 3 ? '#edab91' : '#e3ce8f');
    }
  }
  if (room.screen?.id === 'M6') {
    for (let i = 0; i < 7; i++) {
      const y = 127 + i * 38;
      line(ctx, '#556b49a0', 6, [134, y + 19], [271, y + 11], [408, y]);
      line(ctx, '#bdad7a97', 2, [134, y + 22], [271, y + 15], [408, y + 4]);
    }
  }
  for (let i = 0; i < 132; i++) {
    const { x, y } = area(room, rng);
    if (i % 7 === 0) flower(ctx, x, y, 3 + rng() * 4, i % 2 ? '#d1af8c' : '#d89a87');
    else line(ctx, i % 2 ? '#b7bb8240' : '#4b6d475e', 1.25, [x-3,y-4], [x,y], [x+2,y-5]);
  }
}

function approachPaths(ctx, room, colors, width) {
  const { screen } = room;
  for (const dir of Object.keys(screen.exits)) {
    const [dx, dy] = DIRECTION[dir];
    if (!dx && !dy) continue;
    const { x, y } = doorway(screen, dir);
    const bend = (screen.x * 13 + screen.y * 19) % 37;
    rubbledPath(ctx, [[x + dx * 48, y + dy * 48], [x, y],
      [x - dx * 113 + dy * bend, y - dy * 113 + dx * bend],
      [x - dx * (dx ? 205 : 170), y - dy * 170]], colors, width);
  }
}

function lanterns(ctx, room, rng) {
  const { bounds: b, screen } = room;
  glow(ctx, 741, 33, 322, '#ffd197', .46);
  ellipse(ctx, '#f5cea3', 768, 31, 35, 35);
  polygon(ctx, '#5f475a', [[0,53],[97,15],[174,47],[296,13],[387,39],[485,12],[590,52],[690,40],[826,48],[960,12],[960,66],[0,66]]);
  const colors = ['#695956', '#988368', '#d8b18462'];
  if (screen) approachPaths(ctx, room, colors, screen.id === 'T1' ? 68 : 46);
  if (screen?.id === 'T1') {
    ellipse(ctx, '#655852', 474, 294, 159, 105);
    ellipse(ctx, '#a28b71', 474, 291, 151, 97);
    ellipse(ctx, '#8c755e', 474, 291, 123, 78);
  }
  for (let i = 0; i < 145; i++) {
    const { x, y } = area(room, rng);
    const w = 3 + rng() * 8;
    line(ctx, i % 2 ? '#ceb89062' : '#493b4566', 2.3, [x - w, y], [x + w, y - .5]);
  }
  if (screen?.id === 'T1') {
    for (const [x, y] of [[352, 237], [594, 242], [357, 352], [588, 356]]) townLamp(ctx, x, y);
    line(ctx, '#473545', 1.5, [352, 202], [421, 221], [492, 230], [551, 220], [594, 207]);
    for (let i = 0; i < 11; i++) {
      const x = 358 + i * 22.5, y = 217 + Math.sin(i * Math.PI / 10) * 22;
      glow(ctx, x, y, 16, '#ffb369', .43);
      diamond(ctx, x, y, 3, 4.5, '#ffde9d', '#713f45');
    }
  } else if (screen?.id === 'T2') {
    for (const [x, y] of [[326, 265], [616, 265], [411, 371], [553, 371]]) townLamp(ctx, x, y);
    line(ctx, '#5d4547', 5, [293, 309], [674, 309]);
  } else {
    ellipse(ctx, '#645761', 475, 258, 151, 89);
    ellipse(ctx, '#8b7b72', 475, 258, 126, 70);
    for (const [x, y] of [[342, 195], [604, 194], [572, 336]]) townLamp(ctx, x, y);
  }
  function townLamp(ctx, x, y) {
    line(ctx, '#423040', 4, [x, y], [x, y - 31]);
    glow(ctx, x, y - 27, 36, '#ffc27c', .62);
    diamond(ctx, x, y - 31, 5, 7, '#ffcc83', '#4f3845');
    ellipse(ctx, '#725965', x, y + 1, 8, 3.2);
  }
}

function flower(ctx, x, y, size, color) {
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    ellipse(ctx, color, x + Math.cos(a) * size, y + Math.sin(a) * size, size * .64, size * .39, a);
  }
  ellipse(ctx, '#f7d291', x, y, size * .53, size * .48);
}

function ferns(ctx, x, y, scale = 1) {
  for (const tilt of [-1, 1, .16]) {
    line(ctx, '#678766', 1.2, [x,y], [x+tilt*8*scale,y-10*scale], [x+tilt*17*scale,y-17*scale]);
    for (let j = 1; j < 4; j++) {
      const y1 = y - j * 4 * scale;
      const x1 = x + tilt * j * 4 * scale;
      line(ctx, '#59755b', 2, [x1-4*scale,y1-3*scale], [x1,y1], [x1+4*scale,y1-4*scale]);
    }
  }
}

function forest(ctx, room, rng) {
  for (let i = 0; i < 36; i++) {
    const { x, y } = area(room, rng);
    ellipse(ctx, i % 4 ? '#112d365c' : '#a9b98123', x, y, 36 + rng() * 80, 13 + rng() * 29, -.34);
  }
  for (let i = 0; i < 106; i++) {
    const { x, y } = area(room, rng);
    if (i % 5 === 0) ferns(ctx, x, y, .55 + rng() * .6);
    else ellipse(ctx, i % 2 ? '#84917652' : '#202d3070', x, y, 4 + rng() * 7, 1 + rng() * 2, -.5 + rng());
  }
}

function lagoon(ctx, room, rng) {
  const b = room.bounds;
  const points = [[b.left, b.top + 21], [152,b.top], [348,b.top+5], [555,b.top], [776,b.top+8],
    [b.right,b.top], [b.right,b.bottom-11], [743,b.bottom], [604,b.bottom-11],
    [399,b.bottom], [193,b.bottom-9], [b.left,b.bottom-16]];
  polygon(ctx, '#b8b282', points, '#526e5c', 13);
  for (let i = 0; i < 150; i++) {
    const { x, y } = area(room, rng);
    line(ctx, i % 2 ? '#e5d2a54e' : '#74795149', 1.4, [x,y],[x+4+rng()*14,y-1],[x+13,y]);
  }
}

function islands(ctx, room, rng) {
  const b = room.bounds;
  polygon(ctx, '#383a55', [[b.left-2,b.top+17],[151,b.top],[366,b.top+6],[559,b.top],[724,b.top+8],
    [b.right,b.top+10],[b.right,b.bottom-6],[801,b.bottom+12],[686,b.bottom-1],[542,b.bottom+7],
    [388,b.bottom],[116,b.bottom+12],[b.left,b.bottom-5]], '#71728a', 3);
  for (let i = 0; i < 35; i++) {
    const { x, y } = area(room, rng);
    const length = 15 + rng() * 72;
    line(ctx, i % 3 ? '#20283e88' : '#9693aa64', 1.6, [x,y], [x+length*.33,y-7], [x+length*.65,y+3], [x+length,y-5]);
  }
}

function street(ctx, room, rng) {
  const { left, right, top, bottom } = room.bounds;
  ellipse(ctx, '#af625947', 536, 289, 329, 116, -.42);
  for (let y = top + 8; y < bottom; y += 18) {
    for (let x = left + ((y / 18 | 0) % 2 ? 12 : 0); x < right - 19; x += 28) {
      const w = 19 + rng() * 6;
      polygon(ctx, ['#56505c','#625565','#4f4857','#6c585e'][Math.floor(rng()*4)],
        [[x,y+4],[x+5,y],[x+w-4,y+1],[x+w,y+9],[x+w-4,y+14],[x+3,y+13]], '#393640', .8);
      if (rng() < .24) line(ctx, '#bd817762', 1, [x+4,y+3],[x+w-5,y+3]);
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = 264 + rng() * 433, y = 90 + rng() * 350;
    ellipse(ctx, '#20263a82', x, y, 12 + rng()*33, 3 + rng()*7, -.12);
    line(ctx, '#df99815c', 1.1, [x-10,y], [x+14,y-1]);
  }
}

function marble(ctx, room, rng) {
  const { left, right, top, bottom } = room.bounds;
  for (let x = left + 18; x < right; x += 94) {
    for (let y = top + 21; y < bottom; y += 66) {
      diamond(ctx, x, y, 46, 32, rng() < .5 ? '#353146' : '#40384e', '#353146');
      line(ctx, '#a692b437', 1, [x-32,y+7],[x-10,y+4],[x+6,y-6],[x+26,y-9]);
      line(ctx, '#15172493', 1.7, [x-45,y], [x,y+32], [x+45,y]);
    }
  }
  for (const y of [top + 48, bottom - 41]) line(ctx, '#71627c77', 2, [left,y],[right,y]);
  for (const [color,x,y] of [['#9255a0',353,199],['#b05f89',421,226],['#5c89c1',507,229],
    ['#705cbb',605,207],['#6179ac',650,174]]) {
    polygon(ctx, color + '40', [[x-27,y+1],[x-19,y-23],[x+20,y-42],[x+72,y+11],[x+36,y+35],[x+6,y+37]]);
    line(ctx, '#b097bf36', 1, [x-19,y-23], [x+36,y+35]);
  }
}

function wetShelving(ctx, room, rng) {
  const { left, right, top, bottom } = room.bounds;
  for (let x = left + 40; x < right; x += 96) line(ctx, '#1c2728', 1.5, [x,top], [x,bottom]);
  for (let y = top + 40; y < bottom; y += 96) line(ctx, '#1c2728', 1.5, [left,y], [right,y]);
  for (let i = 0; i < 70; i++) {
    const { x, y } = area(room, rng);
    if (i % 4 === 0) ellipse(ctx, '#5fae8a2b', x, y, 14 + rng() * 40, 4 + rng() * 10);
    else polygon(ctx, '#a9a58c66', [[x,y],[x+7,y-2],[x+9,y+7],[x+2,y+9]]);
  }
}

function cellarBricks(ctx, room, rng) {
  const { left, right, top, bottom } = room.bounds;
  for (let y = top + 24; y < bottom; y += 24) line(ctx, '#1d100d', 1.4, [left,y], [right,y]);
  for (let y = top; y < bottom; y += 24) {
    for (let x = left + ((y / 24 | 0) % 2 ? 0 : 32); x < right; x += 64) line(ctx, '#1d100d', 1.2, [x,y], [x,y+24]);
  }
  for (let i = 0; i < 40; i++) {
    const { x, y } = area(room, rng);
    if (i % 3 === 0) ellipse(ctx, '#6b625a66', x, y, 12 + rng() * 38, 4 + rng() * 9);
    else if (i % 3 === 1) glow(ctx, x, y, 12 + rng() * 20, '#ff7a28', .12);
    else line(ctx, '#d9ceb2', 2, [x,y], [x+6+rng()*5,y-2]);
  }
}

const floorPainters = {
  'bone-cellars': cellarBricks,
  'sunken-archive': wetShelving,
  lanternrest: lanterns,
  'marmalade-meadows': meadows, whisperwood: forest, 'drowned-lagoon': lagoon,
  stormspire: islands, gallowmere: street, 'moon-cathedral': marble
};

export function drawFloor(ctx, room) {
  ctx.save();
  const land = Object.hasOwn(palette, landOf(room)) ? landOf(room) : fallback;
  const [sky, shade, ground, groundShade] = palette[land];
  const { width = 960, height = 540, bounds: b } = room;
  ctx.fillStyle = gradient(ctx, 0, 0, 80, height, [[0, sky], [1, shade]]);
  ctx.fillRect(0, 0, width, height);
  if (land !== 'drowned-lagoon' && land !== 'stormspire') {
    ctx.fillStyle = gradient(ctx, b.left, b.top, b.right, b.bottom, [[0, ground], [1, groundShade]]);
    ctx.fillRect(b.left, b.top, b.right - b.left, b.bottom - b.top);
  }
  floorPainters[land](ctx, room, rollers(room, 23));
  ctx.restore();
}

function forestEdge(ctx, x, y, radius) {
  for (const side of [-1, 1]) for (const dy of [-1, 1]) {
    const root = [[x+side*radius*.36,y+dy*radius*.34],[x+side*radius*.88,y+dy*radius*.71],
      [x+side*radius*1.42,y+dy*radius*1.03]];
    line(ctx, '#1a292d', radius * .23, ...root);
    line(ctx, '#62574b', radius * .105, ...root);
  }
  ellipse(ctx, '#202b30', x+3,y+7,radius*1.04,radius*.84);
  ellipse(ctx, '#7a6652', x,y-3,radius,radius*.88);
  ellipse(ctx, '#4c4a43', x,y-5,radius*.82,radius*.7);
  ellipse(ctx, '#645a48', x+2,y-8,radius*.65,radius*.55);
  ellipse(ctx, '#393c39', x-2,y-7,radius*.41,radius*.34);
  ellipse(ctx, '#81906a', x-radius*.64,y+2,radius*.36,radius*.15,.35);
}

function lamp(ctx, x, y) {
  line(ctx, '#252535', 3.5, [x,y+4],[x,y-28],[x+9,y-31]);
  diamond(ctx, x+9,y-26,5,8,'#3f3941');
  ellipse(ctx, '#e3ae6d', x+9,y-25,2.7,4.1);
  glow(ctx, x+9,y-25,26,'#e3aa62',.37);
}

function arch(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x-width,y);
  ctx.lineTo(x-width,y-height*.58);
  ctx.quadraticCurveTo(x-width,y-height*.85,x,y-height);
  ctx.quadraticCurveTo(x+width,y-height*.85,x+width,y-height*.58);
  ctx.lineTo(x+width,y);
  ctx.closePath();
  ctx.fill();
}

const edgePainters = {
  'marmalade-meadows'(ctx, b, rng) {
    edgePoints(b, 43, (x,y,side) => {
      for (let i = 0; i < 4; i++) {
        const width = 13 + rng() * 18;
        ellipse(ctx, ['#627952','#73885a','#879564','#a3a667'][i], x+(i-1.5)*10,
          y - side * i * 4 + rng() * 7, width, 11 + rng() * 9, -.16);
      }
      if (rng() < .22) flower(ctx,x,y,7,'#edac90');
    });
  },
  whisperwood(ctx,b,rng) {
    edgePoints(b, 90, (x,y,side) => {
      forestEdge(ctx,x,y,20+rng()*16);
      ellipse(ctx,'#1b353aa6',x-6,y-side*15,43+rng()*16,23,side*.27);
      ellipse(ctx,'#35534680',x+8,y-side*18,35,20);
    });
  },
  'bone-cellars'(ctx,b,rng) {
    edgePoints(b, 38, (x,y,side) => {
      const height = side > 0 ? 24 + rng() * 10 : 8 + rng() * 4;
      polygon(ctx,'#3a2420',[[x-17,y-height],[x+17,y-height],[x+17,y+5],[x-17,y+5]],'#1d100d',2);
      ellipse(ctx,'#d9ceb2',x-5,y-height*.5,4.2,4.8);
      ellipse(ctx,'#d9ceb2',x+7,y-height*.3,3.6,4.2);
      if (rng() < .2) glow(ctx, x, y - height, 22, '#ff8a3c', .4);
    });
  },
  'sunken-archive'(ctx,b,rng) {
    edgePoints(b, 34, (x,y,side) => {
      const height = side > 0 ? 34 + rng() * 14 : 10 + rng() * 5;
      polygon(ctx,'#2b221d',[[x-15,y-height],[x+15,y-height],[x+15,y+5],[x-15,y+5]],'#5a4636',2);
      for (let i = 0; i < 5; i++) line(ctx, ['#7b4b45','#4d6a68','#8a7448','#5c5474'][Math.floor(rng()*4)], 4,
        [x-11+i*5.5,y+2], [x-11+i*5.5,y+2-height*(.5+rng()*.35)]);
      if (rng() < .16) glow(ctx, x, y - height, 24, '#6fe0a0', .45);
    });
  },
  'drowned-lagoon'(ctx,b,rng) {
    edgePoints(b, 49, (x,y,side) => {
      line(ctx,'#84b5a183',1.4,[x-13,y-side*5],[x-7,y-side*2],[x+7,y-side*3],[x+15,y-side*6]);
      if (rng() < .72) lily(ctx,x+rng()*11,y-side*9,7+rng()*10);
    });
  },
  stormspire(ctx,b,rng) {
    edgePoints(b, 122, (x,y,side) => {
      if (rng() < .38) polygon(ctx,'#535773',[[x-28,y],[x-16,y-9],[x+13,y-6],[x+25,y+1],[x+6,y+23],[x-9,y+19]]);
      line(ctx,'#7482a442',1.4,[x-41,y+side*17],[x+30,y+side*15]);
    });
  },
  gallowmere(ctx,b,rng) {
    for (let x=b.left; x<b.right; x+=73) {
      const roof = 12 + rng()*16;
      polygon(ctx,'#332938',[[x-6,b.top],[x-6,roof+9],[x+17,roof-11],[x+37,roof+8],[x+60,roof+3],[x+60,b.top]],'#231e2f',1.5);
      arch(ctx,x+16,b.top-5,8,22,'#664759');
      line(ctx,'#a16c68',1.3,[x+16,b.top-20],[x+16,b.top-6]);
      arch(ctx,x+43,b.top-2,7,18,'#513647');
    }
    for (let x=b.left; x<b.right; x+=15) {
      line(ctx,'#221f30',1.55,[x,b.bottom+21],[x,b.bottom+4]);
      diamond(ctx,x,b.bottom+4,2.5,4,'#292130');
    }
    line(ctx,'#2b2331',2,[b.left,b.bottom+11],[b.right,b.bottom+11]);
    for (const x of [118,302,673,840]) lamp(ctx,x,b.top+12);
    for (const x of [209,524,737]) lamp(ctx,x,b.bottom+18);
    ellipse(ctx,'#bc706a8f',483,22,23,23);
  },
  'moon-cathedral'(ctx,b) {
    for (let x=81; x<893; x+=107) {
      arch(ctx,x,b.top+3,32,59,'#1e1d32');
      arch(ctx,x,b.top,22,52,'#4e4669');
      for (const side of [-1,1]) {
        diamond(ctx,x+side*8,b.top-24,6,19,side>0?'#8b689a':'#626d9a');
        line(ctx,'#211e34',2,[x+side*9,b.top-36],[x,b.top-12],[x+side*8,b.top-5]);
      }
      ctx.fillStyle='#776d81';
      ctx.fillRect(x-42,b.top-29,8,34);
      ctx.fillRect(x-43,b.top,11,6);
    }
    ellipse(ctx,'#252343',482,43,70,56);
    ellipse(ctx,'#dad3ea',482,37,33,33);
    ellipse(ctx,'#c4bfdc8a',474,32,10,8);
    const rings = [53, 65];
    for (const radius of rings) {
      ctx.strokeStyle='#8c7d9a';
      ctx.lineWidth=3;
      ctx.beginPath(); ctx.arc(482,39,radius,.03,Math.PI*1.62); ctx.stroke();
    }
    for (let i=0;i<12;i++) {
      if ([1,2,8].includes(i)) continue;
      const a=i*TAU/12;
      line(ctx,'#57516e',2,[482+Math.cos(a)*35,39+Math.sin(a)*35],[482+Math.cos(a)*64,39+Math.sin(a)*64]);
      diamond(ctx,482+Math.cos(a)*51,39+Math.sin(a)*51,3,6,i%2?'#a16793':'#7885ad');
    }
    for (const x of [150,195,333,389,620,692,814]) {
      const y=b.bottom+11+(x%3)*4;
      line(ctx,'#777080',4,[x,y],[x,y-11]);
      diamond(ctx,x,y-14,2.4,4.5,'#e2bc90');
      glow(ctx,x,y-15,19,'#d6a37c',.22);
    }
  }
};

export function drawWalls(ctx, room) {
  ctx.save();
  if (landOf(room) === 'lanternrest') {
    edgePoints(room.bounds, 22, (x, y, side) => {
      ellipse(ctx, '#433742', x + 4, y + 4, 13, 8);
      ellipse(ctx, side > 0 ? '#897063' : '#705f63', x, y, 12.5, 7, -.05);
      line(ctx, '#c6a28066', 1, [x - 6, y - 2], [x + 5, y - 3]);
    });
  } else (edgePainters[landOf(room)] ?? edgePainters[fallback])(ctx, room.bounds, rollers(room, 41));
  ctx.restore();
}

function trace(ctx, feature) {
  ctx.beginPath();
  if ('radius' in feature) ctx.arc(feature.x, feature.y, feature.radius, 0, TAU);
  else ctx.rect(feature.left, feature.top, feature.right-feature.left, feature.bottom-feature.top);
}

function lily(ctx,x,y,radius) {
  ctx.beginPath(); ctx.moveTo(x,y); ctx.arc(x,y,radius,.24,TAU-.38); ctx.closePath();
  ctx.fillStyle='#68978a'; ctx.fill();
  line(ctx,'#b6c89982',1,[x-radius*.85,y],[x,y]);
}

function waterDecals(ctx, feature, room, seed) {
  const rng = rollers(room, seed);
  const b = featureBounds(feature);
  ctx.save();
  trace(ctx,feature); ctx.clip();
  for (let i=0;i<26;i++) {
    const x=b.left+rng()*(b.right-b.left), y=b.top+rng()*(b.bottom-b.top);
    line(ctx,'#a7d6b454',1.1,[x-6,y],[x+2,y-3],[x+9,y-1],[x+13,y-3]);
    if (i%7===0) lily(ctx,x,y,5+rng()*8);
  }
  ctx.restore();
}

export function drawProps(ctx, room) {
  ctx.save();
  const terrain = room.terrain ?? [];
  terrain.forEach((feature, i) => {
    if (!['deep','shallow','void'].includes(feature.kind)) return;
    trace(ctx,feature);
    ctx.fillStyle = {deep:'#386d73',shallow:'#6a958583',void:'#232d49'}[feature.kind];
    ctx.fill();
    ctx.strokeStyle = feature.kind === 'void' ? '#777992' : '#bed6ab8b';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (feature.kind !== 'void') waterDecals(ctx,feature,room,i+78);
  });
  terrain.forEach((feature,i) => {
    if (feature.kind === 'grass') {
      const rng = rollers(room,i+36);
      trace(ctx,feature);
      ctx.fillStyle=landOf(room)==='whisperwood'?'#445e488e':'#506c4d7d';
      ctx.fill();
      for (let j=0;j<79;j++) {
        const a=rng()*TAU, r=Math.sqrt(rng())*feature.radius;
        const x=feature.x+Math.cos(a)*r,y=feature.y+Math.sin(a)*r;
        line(ctx,j%3?'#98a77889':'#bfbc7f94',1.1,[x-4,y-7],[x,y],[x+1,y-12],[x+3,y-3],[x+6,y-7]);
      }
    } else if (feature.kind === 'ground') {
      const { left, right, top, bottom, prop } = feature;
      ctx.fillStyle=prop==='chain'?'#535266':'#756b59';
      ctx.fillRect(left,top,right-left,bottom-top);
      for (let x=left+4; x<right-5; x+=11) {
        line(ctx,prop==='chain'?'#8b8493':'#a38d67',6,[x,top+4],[x+1,bottom-4]);
        line(ctx,'#34344299',1.4,[x+3,top+1],[x+3,bottom-1]);
      }
      for (const y of [top+1,bottom-1]) {
        line(ctx,'#363044',3,[left,y],[right,y]);
        for (let x=left+6;x<right;x+=15) ellipse(ctx,'#c4ad8f',x,y,1.7,1.5);
      }
    } else if (feature.kind === 'wall') drawCover(ctx,feature);
    else if (feature.prop === 'grate') {
      trace(ctx,feature); ctx.fillStyle='#37303d'; ctx.fill();
      for (let x=-24;x<=24;x+=8) {
        const span=Math.sqrt(feature.radius**2-x*x)-6;
        line(ctx,'#a37b73',2,[feature.x+x,feature.y-span],[feature.x+x,feature.y+span]);
      }
    }
  });
  ctx.restore();
}

function paintCover(ctx, feature) {
  const b=featureBounds(feature);
  const x=(b.left+b.right)/2, y=(b.top+b.bottom)/2, w=(b.right-b.left)/2, h=(b.bottom-b.top)/2;
  if (feature.kind==='breakable' && feature.hp<=0) {
    for (const [dx,dy] of [[-7,3],[6,-3],[13,9]]) diamond(ctx,x+dx,y+dy,5,2,'#927664');
    return;
  }
  ellipse(ctx,'#211f2b85',x+4,y+7,w+4,h*.74);
  switch (feature.prop) {
    case 'cottage':
    case 'forge': {
      const forge = feature.prop === 'forge';
      const { left, right, top, bottom } = b;
      polygon(ctx, '#61505b', [[left + 4, top], [right - 4, top], [right - 4, bottom], [left + 4, bottom]], '#372e3b', 2);
      for (let offset = 0; offset < 3; offset++) {
        const y = bottom - 8 - offset * 7;
        line(ctx, '#9c776b', 1.5, [left + 6, y], [right - 6, y]);
      }
      polygon(ctx, forge ? '#665760' : '#864f56',
        [[left - 9, y + 3], [left + 20, top - 23], [right - 16, top - 23], [right + 9, y + 3]], '#463441', 2);
      line(ctx, '#c18270', 3, [left + 20, top - 23], [right - 16, top - 23]);
      for (let i = 1; i < 4; i++) {
        const beam = i / 4;
        const y1 = top - 23 + (h + 26) * beam;
        line(ctx, '#4b374981', 2, [left + 20 - 27 * beam, y1], [right - 16 + 24 * beam, y1]);
      }
      ctx.fillStyle = '#362c37';
      ctx.fillRect(x - 13, bottom - 27, 26, 27);
      if (forge) {
        glow(ctx, x, bottom - 13, 49, '#ff9a55', .64);
        polygon(ctx, '#ffc186', [[x - 8, bottom - 4], [x - 5, bottom - 20], [x, bottom - 13], [x + 6, bottom - 22], [x + 9, bottom - 4]]);
        ctx.fillStyle = '#52404e';
        ctx.fillRect(right - 43, top - 36, 20, 43);
        line(ctx, '#936c68', 4, [right - 45, top - 35], [right - 21, top - 35]);
      }
      for (const wx of [x - w * .55, x + w * .55]) {
        glow(ctx, wx, bottom - 23, 23, '#ffce83', .48);
        ctx.fillStyle = '#f5c98f';
        ctx.fillRect(wx - 8, bottom - 29, 16, 12);
        line(ctx, '#7d544f', 2, [wx, bottom - 29], [wx, bottom - 17]);
      }
      return;
    }
    case 'fence':
    case 'planter':
    case 'picnic': {
      const picnic = feature.prop === 'picnic';
      line(ctx, '#564746', 9, [b.left, y + 3], [b.right, y + 3]);
      line(ctx, picnic ? '#b98072' : '#a09072', picnic ? 23 : 6, [b.left, y - 5], [b.right, y - 5]);
      for (let i = b.left; i <= b.right; i += 17) {
        line(ctx, picnic ? '#e4bb92' : '#c2a57e', picnic ? 5 : 4,
          [i, y - (picnic ? 14 : 11)], [i, y + (picnic ? 4 : 5)]);
      }
      return;
    }
    case 'standing-stone':
      polygon(ctx, '#6c6268', [[x - w, y + h * .5], [x - w * .75, y - h * .82],
        [x + w * .3, y - h * 1.18], [x + w * .8, y - h * .44], [x + w, y + h * .52]], '#493d4d', 1.5);
      line(ctx, '#ab9690', 2, [x - w * .6, y + 4], [x - w * .43, y - h * .63], [x + w * .25, y - h * .92]);
      diamond(ctx, x, y - h * .42, 3.5, 5.5, '#d2ad82');
      return;
    case 'trunk': return forestEdge(ctx,x,y,w);
    case 'mushroom':
      line(ctx,'#dfba91',9,[x+2,y+5],[x-2,y-15]);
      ellipse(ctx,'#5f3b54',x,y-12,w+4,h*.79);
      ellipse(ctx,'#bb735c',x-2,y-16,w+3,h*.66,-.06);
      for (const [dx,dy] of [[-9,-4],[3,-7],[12,-1],[-14,2],[4,3]]) ellipse(ctx,'#efd199',x+dx,y-15+dy,2.9,1.9);
      return;
    case 'barrel':
      ctx.fillStyle='#875d4c'; ctx.fillRect(x-w*.82,y-h*1.63,w*1.64,h*2.15);
      ellipse(ctx,'#6a4842',x,y+h*.5,w*.84,h*.4);
      ellipse(ctx,'#9b7659',x,y-h*1.64,w*.87,h*.42);
      for (const dy of [-.93,.12]) line(ctx,'#54424e',3.5,[x-w*.82,y+h*dy],[x,y+h*(dy+.28)],[x+w*.82,y+h*dy]);
      return;
    case 'log':
      polygon(ctx,'#67564e',[[b.left,y-h],[b.right-9,y-h-9],[b.right,y+h*.36],[b.left,y+h]],'#2d2d36',2);
      ellipse(ctx,'#a38a59',b.right-5,y-2,8,h*.91);
      ellipse(ctx,'#675f4b',b.right-5,y-2,4,h*.51);
      line(ctx,'#a58b65',1.2,[b.left+9,y-6],[x,y-12],[b.right-16,y-5]);
      return;
    case 'bus':
      polygon(ctx,'#b18363',[[b.left,y-24],[b.left+19,y-h-10],[b.right-8,y-h-10],[b.right,y-h+3],[b.right,y+h-8],[b.left+11,y+h-4]],'#4a4146',2);
      ctx.fillStyle='#b29970'; ctx.fillRect(b.left+16,y-h-9,w*1.68,23);
      for(let i=0;i<5;i++) {
        ctx.fillStyle=i===2?'#374c48':'#596761'; ctx.fillRect(b.left+14+i*26,y-5,19,17);
        line(ctx,'#b1b29c',1.4,[b.left+17+i*26,y-3],[b.left+23+i*26,y+2]);
      }
      ellipse(ctx,'#35323a',x-w*.59,y+h-6,10,8); ellipse(ctx,'#35323a',x+w*.59,y+h-6,10,8);
      return;
    case 'screen':
    case 'fridge': {
      const isScreen=feature.prop==='screen';
      polygon(ctx,isScreen?'#79796d':'#b6b296',[[b.left,y-h-10],[b.right-6,y-h-12],[b.right,y+h-5],[b.left+4,y+h]],'#544b51',2);
      ctx.fillStyle=isScreen?'#455f5d':'#8b8b73';
      ctx.fillRect(b.left+7,y-h-4,w*1.56,isScreen?h*1.35:3);
      line(ctx,'#d6bd91',2,[b.left+12,y-h+2],[b.left+9,y-h+12]);
      return;
    }
    case 'crate':
      polygon(ctx,'#977d5f',[[x-w,y-h-6],[x+w,y-h-6],[x+w,y+h-3],[x-w,y+h-3]],'#534753',2);
      ctx.fillStyle='#705c50'; ctx.fillRect(x-w+4,y-h-2,w*2-8,h*2-5);
      for (const dy of [-7, 0, 7]) line(ctx,'#aa8762',2,[x-w+3,y+dy],[x+w-3,y+dy]);
      line(ctx,'#c19b72',3,[x-w+2,y+h-4],[x+w-2,y-h-4]);
      return;
    case 'coffin':
      polygon(ctx,'#76505a',[[x-w*.58,y-h-8],[x+w*.55,y-h-8],[x+w,y-h*.48],[x+w*.64,y+h*.71],
        [x-w*.68,y+h*.74],[x-w,y-h*.45]],'#302735',2.1);
      line(ctx,'#a77f77',1.55,[x,y-h],[x,y+h*.53]);
      line(ctx,'#a77f77',1.55,[x-w*.51,y-h*.4],[x+w*.55,y-h*.4]);
      return;
    case 'grave':
      arch(ctx,x,y+h*.51,w,h*2.1,'#8a7984');
      arch(ctx,x+2,y+h*.44,w*.68,h*1.92,'#685d6b');
      line(ctx,'#9c8b93',1.4,[x-w*.4,y-h*.6],[x+w*.48,y-h*.63]);
      return;
    case 'fountain':
      ellipse(ctx,'#746a74',x,y-4,w,h*.52);
      ellipse(ctx,'#484657',x,y-5,w*.83,h*.41);
      ellipse(ctx,'#715866',x,y-5,w*.72,h*.29);
      ellipse(ctx,'#8e7580',x,y-22,w*.29,h*.19);
      line(ctx,'#bd889188',1.5,[x,y-25],[x+9,y-36],[x+22,y-18]);
      return;
    case 'iron':
      for (let dx=-w+4;dx<=w-1;dx+=10) {
        line(ctx,'#363141',2.7,[x+dx,y+h],[x+dx,y-h-15]);
        diamond(ctx,x+dx,y-h-15,3,4.5,'#8b737b');
      }
      for(const dy of [-.82,.36]) line(ctx,'#49404e',3,[x-w,y+h*dy],[x+w,y+h*dy]);
      return;
    case 'arch':
    case 'column':
      ctx.fillStyle='#766e88'; ctx.fillRect(x-w*.76,y-h-14,w*1.52,h*1.54);
      ctx.fillStyle='#58546c'; ctx.fillRect(x+w*.31,y-h-13,w*.47,h*1.6);
      ctx.fillStyle='#aaa0b0'; ctx.fillRect(x-w*.87,y-h-16,w*1.74,5);
      ellipse(ctx,'#8a8195',x,y+h*.47,w,h*.35);
      line(ctx,'#423e55',1.5,[x+1,y-h-10],[x-4,y-h*.42],[x+4,y-1]);
      return;
    case 'idol':
      ellipse(ctx,'#6d8e83',x,y-7,w*.9,h*.82,-.17);
      polygon(ctx,'#9da98b',[[x-w*.65,y-h*.87],[x+w*.52,y-h],[x+w*.67,y-h*.13],[x+w*.41,y+h*.41],
        [x-w*.48,y+h*.4],[x-w*.65,y]],'#4b6565',2);
      line(ctx,'#465d60',2,[x-14,y-5],[x-6,y-6],[x-3,y+3],[x+4,y+3],[x+6,y-8],[x+13,y-8]);
      line(ctx,'#465d60',2,[x-9,y+8],[x+8,y+8]);
      return;
    default:
      polygon(ctx,'#73758c',[[x-w,y+h*.4],[x-w*.76,y-h*.64],[x-w*.12,y-h],[x+w*.75,y-h*.54],
        [x+w,y+h*.22],[x+w*.54,y+h*.8],[x-w*.34,y+h*.66]],'#3a394f',2);
      line(ctx,'#a0a0b4',1.5,[x-w*.69,y-h*.48],[x-w*.14,y-h*.78],[x+w*.39,y-h*.43]);
  }
}

export function drawCover(ctx, feature) {
  ctx.save();
  paintCover(ctx, feature);
  ctx.restore();
}

function beneathIslands(ctx, room, time) {
  const b=room.bounds, { width=960, height=540 }=room;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,0,width,b.top);
  ctx.rect(0,b.bottom,width,height-b.bottom);
  ctx.rect(0,b.top,b.left,b.bottom-b.top);
  ctx.rect(b.right,b.top,width-b.right,b.bottom-b.top);
  for (const f of room.terrain ?? []) if (f.kind==='void') ctx.rect(f.left,f.top,f.right-f.left,f.bottom-f.top);
  ctx.clip();
  for (let i=0;i<25;i++) {
    const x=(i*193+time*(7+i%3*5))%(width+250)-120, y=i*97%height;
    ellipse(ctx,i%2?'#62779636':'#7a8ea747',x,y,75+i%8*11,9+i%4*5,-.08);
  }
  ctx.restore();
}

export function drawLighting(ctx, room) {
  if (room.reduced) return;
  ctx.save();
  const land=landOf(room), time=room.time ?? 0, rng=rollers(room,82);
  if (land==='stormspire') {
    beneathIslands(ctx,room,time);
    for (let i=0;i<48;i++) {
      const x=(rng()*960-time*62%960+960)%960,y=(rng()*540+time*251)%540;
      line(ctx,'#d2e6ff36',1,[x,y],[x-5,y+13]);
    }
    if (Math.sin(time*1.18)>.996 && Math.sin(time*10)>.4) {
      ctx.fillStyle='#d9e4ff1d'; ctx.fillRect(0,0,960,540);
    }
  } else if (land==='drowned-lagoon') {
    for (const [i, f] of (room.terrain ?? []).entries()) {
      if (!['deep','shallow'].includes(f.kind)) continue;
      const b=featureBounds(f);
      ctx.save(); trace(ctx,f); ctx.clip();
      for (let j=0;j<5;j++) {
        const x=b.left+((j*.19+i*.13+time*.06)%1)*(b.right-b.left);
        const y=b.top+((j*.47+i*.25)%1)*(b.bottom-b.top);
        const r=7+((time*8+j*11)%24);
        ctx.strokeStyle='#bbebcd50'; ctx.lineWidth=1;
        ctx.beginPath(); ctx.ellipse(x,y,r,r*.3,0,.12,Math.PI*1.5); ctx.stroke();
      }
      ctx.restore();
    }
  } else if (land==='gallowmere') {
    for(let i=0;i<11;i++) {
      const x=(i*194+time*(5+i%3*3))%1150-80,y=143+i*97%327;
      ellipse(ctx,'#bdb1be15',x,y,76+i%4*23,7+i%3*4,-.032);
    }
    for(let i=0;i<3;i++) {
      const x=(i*379+time*(40+i*6))%1040-40,y=101+i*101+Math.sin(time*.8+i)*36;
      const flap=5*Math.sin(time*9+i);
      line(ctx,'#2a233c9c',2,[x-10,y+flap],[x-5,y-1],[x,y+2],[x+5,y-1],[x+10,y+flap]);
    }
  } else {
    for(let i=0;i<32;i++) {
      const x=(rng()*960+time*(land==='whisperwood'?8:13))%960;
      const y=(rng()*540+(land==='moon-cathedral'?-time*20:time*8)%540+540)%540;
      const flicker=.55+Math.sin(time*(i%3+1)+i)*.36;
      ctx.save(); ctx.globalAlpha=flicker;
      if(land==='whisperwood' && i%3===0) ellipse(ctx,'#b88d64a9',x,y,3.4,1.4,time*.5+i);
      else if(land==='moon-cathedral') diamond(ctx,x,y,1.2,2.1,'#dcc8edaa');
      else ellipse(ctx,land==='whisperwood'?'#b5db83ab':'#ffe1a9a5',x,y,i%3?1.45:2.25,1.45);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawRoom(ctx,room) {
  drawFloor(ctx,room);
  drawWalls(ctx,room);
  drawProps(ctx,room);
  for (const cover of room.terrain ?? []) if (cover.kind==='breakable') drawCover(ctx,cover);
  drawLighting(ctx,room);
}
