// Scenery for Gallowmere (a gothic city at night) and the Bone Cellars (a low brick and bone underworld):
// props, ground, surroundings, light and air. Everything tall stays outside the walkable floor, and
// fog and embers stay thin and low so a warning is never hidden.
import * as THREE from '#three';
import { WIDTH, HEIGHT } from '../layouts.js';
import { groundGlows, motes } from './atmosphere.js';
import { group, TAU } from './resources.js';

const MIDDLE = WIDTH / 2;
const iron = '#26242d';
const ironLight = '#4a4756';
const bronze = '#b98a46';
const bone = '#d9ceb2';
const brick = '#6b3f33';
const brickDark = '#4a2a24';

// Turns a long thin footprint so its length runs along x.
function lengthwise(node, w, d) {
  if (w >= d) return { holder: node, long: w, short: d };
  const holder = group(node);
  holder.rotation.y = Math.PI / 2;
  return { holder, long: d, short: w };
}

/* Props: built around the centre of their footprint, `w` by `d` on the floor. */

export function coffin(node, m, w, d) {
  const { holder, long, short } = lengthwise(node, w, d);
  const l = long * .92, s = Math.min(short * .9, l * .5);
  m(holder, 'box', '#3a2a24', 0, 7, 0, l, 14, s);
  for (const side of [-1, 1]) m(holder, 'taper', '#3a2a24', side * l * .5, 7, 0, s * .66, 14, s * .66);
  const lid = m(holder, 'box', '#5a3f33', 0, 15.5, 0, l * .9, 3, s * .8);
  lid.rotation.y = .05;
  m(holder, 'box', bronze, 0, 17.4, 0, l * .5, .8, 2);
  m(holder, 'box', bronze, -l * .08, 17.4, 0, 2, .8, s * .5);
  for (const x of [-l * .3, l * .3]) m(holder, 'jewel', bronze, x, 9, s / 2 + .6, 3, 3, 2);
}

export function gravestone(node, m, w, d) {
  const lean = group(node);
  lean.rotation.z = .08;
  const width = Math.min(w, 34), thick = Math.min(d, 10);
  m(lean, 'box', '#6a6872', 0, 14, 0, width, 28, thick);
  m(lean, 'round', '#6a6872', 0, 28, 0, width, width * .8, thick);
  m(lean, 'box', '#3b3a44', 0, 17, thick / 2 + .3, width * .5, 1.4, .6);
  m(lean, 'box', '#3b3a44', 0, 21, thick / 2 + .3, width * .24, 1.4, .6);
  m(lean, 'box', '#3b3a44', 0, 21, thick / 2 + .3, 1.4, 9, .6);
  m(lean, 'stone', '#4f6a52', -width * .3, 2, thick / 2, width * .4, 6, 5);
  m(node, 'stone', '#57555f', 0, 2, 0, width * 1.25, 4, thick * 2);
}

// An iron lamp post. A glass lantern burns at the top; the pool of light on the floor is drawn by `gallowmereLight`.
export function gasLamp(node, m, w, d, height = 56) {
  const base = Math.max(10, Math.min(w, d) * .7);
  m(node, 'column', iron, 0, 3, 0, base, 6, base);
  m(node, 'column', iron, 0, height / 2, 0, 4, height, 4);
  m(node, 'column', ironLight, 0, height * .32, 0, 7, 3, 7);
  m(node, 'box', iron, 0, height + 2, 0, 14, 3, 14);
  m(node, 'jewel', '#ffcf7f', 0, height + 11, 0, 11, 15, 11, 'glow');
  for (const x of [-6, 6]) for (const z of [-6, 6]) m(node, 'box', iron, x, height + 11, z, 1.6, 17, 1.6);
  m(node, 'spike', iron, 0, height + 24, 0, 17, 10, 17);
  m(node, 'jewel', bronze, 0, height + 31, 0, 4, 4, 4);
}

export function ironFence(node, m, w, d) {
  const { holder, long, short } = lengthwise(node, w, d);
  const thick = Math.min(short, 5);
  for (const y of [7, 19]) m(holder, 'box', iron, 0, y, 0, long, 2.4, thick);
  const count = Math.max(2, Math.round(long / 9));
  for (let i = 0; i <= count; i++) {
    const x = -long / 2 + 2 + i * (long - 4) / count;
    m(holder, 'box', iron, x, 13, 0, 2.2, 26, 2.2);
    m(holder, 'spike', ironLight, x, 28, 0, 4.4, 7, 4.4);
  }
  for (const x of [-long / 2 + 2, long / 2 - 2]) {
    m(holder, 'box', ironLight, x, 15, 0, 5, 30, 5);
    m(holder, 'jewel', bronze, x, 32, 0, 5, 5, 5);
  }
}

export function bell(node, m, w, d) {
  const span = Math.min(w, d);
  m(node, 'box', '#352d2a', 0, 3, 0, w, 6, d);
  for (const side of [-1, 1]) m(node, 'box', '#4a3830', side * span * .42, 22, 0, 4, 40, 5);
  m(node, 'box', '#4a3830', 0, 42, 0, span * .9, 4, 5);
  const swing = group(node, 0, 40, 0);
  m(swing, 'taper', bronze, 0, -14, 0, span * .66, 28, span * .66);
  m(swing, 'column', '#8f6a32', 0, -27.5, 0, span * .74, 3, span * .74);
  m(swing, 'round', '#8f6a32', 0, -3, 0, span * .3, 6, span * .3);
  m(swing, 'jewel', '#3a2d1f', 0, -29, 0, 5, 7, 5);
  m(swing, 'jewel', '#e8c47c', -span * .1, -12, span * .27, 3, 12, 2, 'glow');
}

export function cryptDoor(node, m, w, d) {
  const stone = '#5b5963';
  m(node, 'box', stone, 0, 4, 0, w + 6, 8, d + 3);
  for (const side of [-1, 1]) m(node, 'box', stone, side * (w * .5 - 4), 25, 0, 9, 40, d);
  m(node, 'box', stone, 0, 49, 0, w + 4, 9, d + 2);
  m(node, 'roof', '#4a4852', 0, 59, 0, w + 8, 14, d + 6);
  m(node, 'box', '#14121a', 0, 22, d / 2 - 2, w - 18, 35, 2);
  for (const x of [-w * .18, 0, w * .18]) m(node, 'box', iron, x, 22, d / 2 - .8, 1.8, 33, 1.4);
  m(node, 'box', iron, 0, 30, d / 2 - .6, w - 20, 1.8, 1.4);
  m(node, 'jewel', '#8d9ad8', 0, 47, d / 2 + 1.2, 6, 7, 2, 'glow');
  m(node, 'stone', '#4f6a52', w * .36, 9, d / 2, 12, 8, 6);
}

export function boneArch(node, m, w, d) {
  const high = Math.min(46, w * .62), half = w / 2 - 3;
  for (let i = 0; i <= 8; i++) {
    const angle = Math.PI * i / 8;
    const x = Math.cos(angle) * half, y = 4 + Math.sin(angle) * (high - 4);
    const part = m(node, i % 2 ? 'box' : 'column', i % 3 ? bone : '#c4b894', x, y, 0,
      i % 2 ? 7 : 6, i % 2 ? 6 : 8, Math.min(d, 8));
    part.rotation.z = angle - Math.PI / 2;
  }
  for (const side of [-1, 1]) {
    m(node, 'column', bone, side * half, 8, 0, 6, 16, Math.min(d, 8));
    m(node, 'jewel', '#bfb392', side * half, 1.4, 0, 12, 3, 12);
  }
  m(node, 'round', '#e8dfc8', 0, high + 5, 0, 12, 11, 11);
  for (const side of [-1, 1]) m(node, 'box', '#1c1514', side * 2.8, high + 6, 5.3, 3, 3, 1);
  m(node, 'box', '#1c1514', 0, high + 2.4, 5.3, 4, 1.8, 1);
}

export function kilnMouth(node, m, w, d) {
  m(node, 'box', brickDark, 0, 17, -d * .08, w, 34, d * .84);
  m(node, 'box', brick, 0, 36, -d * .08, w * .86, 5, d * .74);
  m(node, 'box', brickDark, w * .26, 50, -d * .22, w * .26, 32, d * .3);
  m(node, 'box', brick, w * .26, 67, -d * .22, w * .32, 4, d * .36);
  m(node, 'box', '#120706', 0, 14, d * .34, w * .5, 22, 3);
  m(node, 'box', '#ff7a28', 0, 11, d * .34 + 1.6, w * .38, 14, 1.4, 'glow');
  m(node, 'box', '#ffc062', 0, 8, d * .34 + 2.2, w * .22, 7, 1, 'glow');
  for (const side of [-1, 1]) m(node, 'box', '#5b3b30', side * w * .3, 15, d * .36, 5, 26, 4);
  m(node, 'box', '#5b3b30', 0, 28, d * .36, w * .66, 5, 4);
  for (const x of [-w * .36, w * .36]) m(node, 'stone', '#3a2622', x, 3, d * .42, 14, 6, 9);
}

export function ashHeap(node, m, w, d) {
  const lumps = [[0, 0, 1, 1], [-.28, .18, .56, .6], [.3, -.12, .5, .5], [.12, .26, .36, .4]];
  for (const [i, [x, z, sw, sh]] of lumps.entries()) {
    m(node, 'stone', i % 2 ? '#6d655f' : '#85807a', x * w, 9 * sh + 1, z * d, w * sw * .96, 18 * sh + 3, d * sw * .9);
  }
  m(node, 'stone', '#ff7e3c', w * .1, 4, d * .12, 7, 4, 6, 'glow');
  m(node, 'box', bone, -w * .22, 11, d * .1, 2.4, 9, 2.4).rotation.z = .6;
  m(node, 'box', '#3a3430', w * .2, 15, -d * .1, 4, 5, 4);
}

export function ossuaryShelf(node, m, w, d) {
  const { holder, long, short } = lengthwise(node, w, d);
  m(holder, 'box', '#2a1d19', 0, 22, -short * .22, long, 44, short * .5);
  for (const side of [-1, 1]) m(holder, 'box', brickDark, side * (long / 2 - 2), 22, 0, 4, 44, short);
  for (let i = 0; i <= 3; i++) m(holder, 'box', '#4a362e', 0, 2 + i * 13.3, 0, long, 3, short);
  for (let row = 0; row < 3; row++) {
    const count = Math.max(2, Math.floor((long - 8) / 10));
    for (let i = 0; i < count; i++) {
      const x = -long / 2 + 4 + (i + .5) * (long - 8) / count;
      if ((i + row) % 5 === 4) {
        m(holder, 'box', bone, x, 8 + row * 13.3, short * .2, 8, 3, 3).rotation.y = .3;
        continue;
      }
      m(holder, 'round', i % 3 ? bone : '#c9bd9c', x, 9 + row * 13.3, short * .2, 8, 8, 8);
      m(holder, 'box', '#1c1514', x - 1.6, 9.6 + row * 13.3, short * .2 + 3.8, 1.8, 1.8, .6);
      m(holder, 'box', '#1c1514', x + 1.6, 9.6 + row * 13.3, short * .2 + 3.8, 1.8, 1.8, .6);
    }
  }
}

export function vent(node, m, w, d) {
  m(node, 'box', '#1a0e0b', 0, .8, 0, w, 1.6, d);
  m(node, 'box', '#ff6a21', 0, 1.7, 0, w * .82, .6, d * .82, 'glow');
  const count = Math.max(3, Math.round(w / 9));
  for (let i = 0; i < count; i++) {
    m(node, 'box', '#241311', -w * .4 + (i + .5) * w * .8 / count, 2.4, 0, 2.6, 1.6, d * .9);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) m(node, 'box', '#3b2823', x * w * .5, 1.4, z * d * .5, 4, 2.8, 4);
}

export const GRAVE_PROPS = Object.freeze({
  coffin, gravestone, 'gas-lamp': (node, m, w, d) => gasLamp(node, m, w, d), 'iron-fence': ironFence,
  bell, 'crypt-door': cryptDoor, 'bone-arch': boneArch, 'kiln-mouth': kilnMouth, 'ash-heap': ashHeap,
  'ossuary-shelf': ossuaryShelf, vent
});

/* Gallowmere */

function cobbles(parent, art, room, random) {
  const m = art.mesh;
  const { left, top, right, bottom } = room.bounds;
  const gaps = room.terrain.filter(feature => feature.kind === 'deep' || feature.kind === 'void');
  const blocked = (x, z) => gaps.some(gap => 'radius' in gap ? Math.hypot(x - gap.x, z - gap.y) < gap.radius + 8 :
    x > gap.left - 8 && x < gap.right + 8 && z > gap.top - 8 && z < gap.bottom + 8);
  for (let i = 0; i < 150; i++) {
    const x = left + 10 + random() * (right - left - 20), z = top + 10 + random() * (bottom - top - 20);
    if (blocked(x, z)) continue;
    m(parent, 'box', i % 3 ? '#4c4a59' : i % 3 === 1 ? '#3d3b49' : '#5a5868', x, .26, z, 16 + random() * 12, .3, 11 + random() * 8)
      .rotation.y = (random() - .5) * .3;
  }
  // Puddles hold the red of the moon.
  const puddle = art.retain(new THREE.MeshStandardMaterial({ color: '#4a1f33', emissive: '#6b1626', emissiveIntensity: .6,
    roughness: .08, metalness: .7, transparent: true, opacity: .55, depthWrite: false }));
  const disc = art.geometry('disc');
  for (let i = 0; i < 9; i++) {
    const x = left + 40 + random() * (right - left - 80), z = top + 30 + random() * (bottom - top - 60);
    if (blocked(x, z)) continue;
    const pool = new THREE.Mesh(disc, puddle);
    pool.position.set(x, .12 + i * .002, z);
    pool.scale.set(34 + random() * 70, 1, 20 + random() * 30);
    pool.receiveShadow = true;
    parent.add(pool);
  }
}

export function gallowmereFloor(parent, art, room, random) {
  const beyond = new THREE.Mesh(art.retain(new THREE.PlaneGeometry(2400, 1900).rotateX(-Math.PI / 2)),
    art.material('#14111b'));
  beyond.position.set(MIDDLE, -44, HEIGHT / 2);
  parent.add(beyond);
  cobbles(parent, art, room, random);
}

function gothicFacade(node, m, w, d, random) {
  const colors = ['#3a3745', '#443f50', '#2f2d3a'];
  const color = colors[Math.floor(random() * colors.length)];
  const h = 70 + random() * 60;
  m(node, 'box', color, 0, h / 2, 0, w, h, d);
  m(node, 'box', '#2a2833', 0, 3, 0, w + 4, 6, d + 4);
  m(node, 'roof', '#241f2e', 0, h + 14, 0, w + 8, 30 + random() * 14, d + 8);
  for (let x = -w / 2 + 12; x < w / 2 - 6; x += 17) {
    for (let y = 24; y < h - 14; y += 24) {
      const lit = random() < .22;
      m(node, 'box', lit ? '#ffc778' : '#14121a', x, y, d / 2 + .6, 7, 13, 1.2, lit ? 'glow' : undefined);
      m(node, 'spike', lit ? '#ffc778' : '#14121a', x, y + 8.5, d / 2 + .6, 7, 6, 1.2, lit ? 'glow' : undefined);
    }
  }
  if (random() < .6) {
    m(node, 'box', color, w * .3, h + 20, 0, 12, 40, 12);
    m(node, 'spike', '#241f2e', w * .3, h + 52, 0, 15, 26, 15);
  }
}

// City around the screen: everything sits outside the walkable floor, and tall only to the north and
// at the sides. The near edge stays at fence height.
export function gallowmereSurround(parent, art, room, random) {
  const m = art.mesh;
  const open = new Set(Object.keys(room.screen.exits));
  const lamps = [];
  for (let x = 24; x < WIDTH + 40; x += 118) {
    if (open.has('north') && Math.abs(x - MIDDLE) < 98) continue;
    gothicFacade(group(parent, x, 0, -16 - random() * 22), m, 96 + random() * 18, 30, random);
  }
  for (const [dir, x] of [['west', 14], ['east', WIDTH - 14]]) {
    const side = dir === 'west' ? -1 : 1;
    for (const z of open.has(dir) ? [96, 176, 366, 440] : [96, 190, 280, 362, 440]) {
      const node = group(parent, x + side * (14 + random() * 12), 0, z);
      node.rotation.y = -side * Math.PI / 2;
      gothicFacade(node, m, 62, 24, random);
      node.scale.y = .62;
    }
  }
  for (let x = 40; x < WIDTH; x += 52) {
    if (open.has('south') && Math.abs(x - MIDDLE) < 80) continue;
    const node = group(parent, x, 0, HEIGHT - 16);
    ironFence(node, m, 46, 5);
    if (random() < .35) gravestone(group(parent, x + 10, 0, HEIGHT - 4), m, 24, 8);
  }
  for (const [x, z] of [[170, 36], [MIDDLE + 150, 36], [40, 150], [WIDTH - 40, 150], [40, 396], [WIDTH - 40, 396]]) {
    gasLamp(group(parent, x, 0, z), m, 12, 12, 56);
    lamps.push([x, z]);
  }
  return lamps;
}

// Warm pools under every lamp (placed props and surround posts) and a thin red wash of moonlight.
export function gallowmereLight(parent, art, room, lamps) {
  const placed = room.terrain.filter(feature => feature.prop === 'gas-lamp').map(feature =>
    'radius' in feature ? [feature.x, feature.y] : [(feature.left + feature.right) / 2, (feature.top + feature.bottom) / 2]);
  const all = [...placed, ...lamps];
  groundGlows(parent, art, all.map(([x, z]) => [x, .3, z + 8, 150]), '#ffb45e', .4);
  const nearest = placed.slice(0, 3);
  for (const [x, z] of nearest) {
    const light = new THREE.PointLight('#ffb25f', 3600, 300, 1.5);
    light.position.set(x, 62, z);
    parent.add(light);
  }
  groundGlows(parent, art, [[MIDDLE, .22, 270, 760, 420]], '#7a2230', .14);
}

// Low fog drifts in the margins only; ravens roost on the rim and one circles high outside the floor.
export function gallowmereAir(parent, art, room, random) {
  const m = art.mesh;
  const fog = art.retain(new THREE.MeshBasicMaterial({ color: '#9a8fb0', transparent: true, opacity: .13, depthWrite: false }));
  const plane = art.retain(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const banks = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 3;
    const x = side === 1 ? 20 + random() * 30 : side === 2 ? WIDTH - 20 - random() * 30 : 60 + random() * (WIDTH - 120);
    const z = side === 0 ? (i % 2 ? 24 : HEIGHT - 24) : 90 + random() * 340;
    const sheet = new THREE.Mesh(plane, fog);
    sheet.scale.set(side ? 90 : 220, 1, side ? 190 : 70);
    sheet.position.set(x, 5 + random() * 5, z);
    parent.add(sheet);
    banks.push({ sheet, x, phase: random() * TAU, speed: .12 + random() * .1 });
  }
  const ravens = [];
  for (let i = 0; i < 5; i++) {
    const node = group(parent, 0, 0, 0);
    m(node, 'stone', '#15131b', 0, 4, 0, 6, 5, 9);
    m(node, 'box', '#15131b', 0, 4.4, -6, 3, 1.4, 7);
    m(node, 'spike', '#2b2630', 0, 5.4, 6, 2, 4, 2).rotation.x = Math.PI / 2;
    const wings = [-1, 1].map(s => {
      const wing = group(node, s * 2, 5.5, 0);
      m(wing, 'box', '#15131b', s * 5, 0, 0, 10, .8, 6);
      return wing;
    });
    const perched = i < 3;
    const spot = perched ? [[110, 24], [WIDTH - 90, 28], [40, 118]][i] : [MIDDLE, 40];
    ravens.push({ node, wings, perched, spot, phase: random() * TAU });
  }
  const mist = motes(parent, art, random, false, '#c9bfdc');
  return time => {
    mist(time);
    for (const { sheet, x, phase, speed } of banks) sheet.position.x = x + Math.sin(time * speed + phase) * 22;
    for (const { node, wings, perched, spot, phase } of ravens) {
      if (perched) {
        node.position.set(spot[0], 34, spot[1]);
        node.rotation.y = Math.sin(time * .3 + phase) * .6;
        for (const wing of wings) wing.rotation.z = .1;
      } else {
        const a = time * .35 + phase;
        // Wide circles over the north margin and well above the floor.
        node.position.set(spot[0] + Math.cos(a) * 330, 130 + Math.sin(a * 2) * 10, -30 + Math.sin(a) * 26);
        node.rotation.y = -a + Math.PI;
        wings[0].rotation.z = -Math.sin(time * 9 + phase) * .6;
        wings[1].rotation.z = Math.sin(time * 9 + phase) * .6;
      }
    }
  };
}

/* Bone Cellars */

export function cellarFloor(parent, art, room, random) {
  const m = art.mesh;
  const beyond = new THREE.Mesh(art.retain(new THREE.PlaneGeometry(2400, 1900).rotateX(-Math.PI / 2)),
    art.material('#0d0706'));
  beyond.position.set(MIDDLE, -44, HEIGHT / 2);
  parent.add(beyond);
  const seam = '#241512';
  for (let x = 72; x < WIDTH; x += 64) m(parent, 'box', seam, x, .02, HEIGHT / 2, 1.2, .12, HEIGHT);
  for (let z = 78; z < HEIGHT; z += 48) m(parent, 'box', seam, MIDDLE, .02, z, WIDTH, .12, 1.2);
  const { left, top, right, bottom } = room.bounds;
  const gaps = room.terrain.filter(feature => feature.kind === 'deep' || feature.kind === 'void');
  const blocked = (x, z) => gaps.some(gap => 'radius' in gap ? Math.hypot(x - gap.x, z - gap.y) < gap.radius + 8 :
    x > gap.left - 8 && x < gap.right + 8 && z > gap.top - 8 && z < gap.bottom + 8);
  // Ash drifts and scattered bone.
  for (let i = 0; i < 16; i++) {
    const x = left + 30 + random() * (right - left - 60), z = top + 24 + random() * (bottom - top - 48);
    if (blocked(x, z)) continue;
    m(parent, 'disc', i % 2 ? '#4b4541' : '#5a534d', x, .14 + i * .002, z, 30 + random() * 70, 1, 16 + random() * 28);
  }
  for (let i = 0; i < 34; i++) {
    const x = left + random() * (right - left), z = top + random() * (bottom - top);
    if (blocked(x, z)) continue;
    m(parent, 'box', i % 3 ? bone : '#b9ad90', x, .3, z, 3 + random() * 5, 1.4, 1.6).rotation.y = random() * TAU;
  }
}

function brickWall(node, m, w, h, d, random) {
  m(node, 'box', brickDark, 0, h / 2, 0, w, h, d);
  for (let y = 6; y < h; y += 10) {
    m(node, 'box', '#2c1814', 0, y, d / 2 + .3, w, 1, .6);
  }
  for (let i = 0; i < 3; i++) {
    m(node, 'box', random() < .5 ? brick : '#7a4a3c', (random() - .5) * w * .8, 8 + random() * (h - 18), d / 2 + .5,
      10 + random() * 8, 8, .8);
  }
}

// Low vaults ring the room. Only the north and the sides stand up; the near edge is a low sill.
export function cellarSurround(parent, art, room, random) {
  const m = art.mesh;
  const open = new Set(Object.keys(room.screen.exits));
  const glows = [];
  for (let x = 6; x < WIDTH + 60; x += 112) {
    if (open.has('north') && Math.abs(x - MIDDLE) < 96) continue;
    const node = group(parent, x, 0, 6);
    brickWall(node, m, 112, 62, 26, random);
    // A rib vault: bone ribs over the north wall.
    boneArch(group(node, 0, 0, 14), m, 76, 8);
    if ((x / 112 | 0) % 2) ossuaryShelf(group(parent, x + 54, 0, -26), m, 90, 18);
  }
  for (const [dir, x] of [['west', 14], ['east', WIDTH - 14]]) {
    const side = dir === 'west' ? -1 : 1;
    for (const z of open.has(dir) ? [100, 176, 366, 440] : [100, 186, 270, 354, 440]) {
      const node = group(parent, x + side * 10, 0, z);
      node.rotation.y = -side * Math.PI / 2;
      brickWall(node, m, 74, 56, 24, random);
      if (random() < .5) boneArch(group(node, 0, 0, 13), m, 48, 6);
    }
  }
  for (let x = 30; x < WIDTH; x += 70) {
    if (open.has('south') && Math.abs(x - MIDDLE) < 86) continue;
    const node = group(parent, x, 0, HEIGHT - 14);
    m(node, 'box', brickDark, 0, 5, 0, 66, 10, 12);
    m(node, 'box', '#5b3b30', 0, 11, 0, 68, 2, 14);
    if (random() < .5) ashHeap(group(parent, x + 22, 0, HEIGHT - 4), m, 28, 14);
  }
  for (const [x, z] of [[190, 40], [MIDDLE + 120, 40], [38, 270], [WIDTH - 38, 270]]) {
    // Wall braziers: iron bowls with a banked fire.
    const node = group(parent, x, 0, z);
    m(node, 'column', iron, 0, 14, 0, 4, 28, 4);
    m(node, 'taper', iron, 0, 30, 0, 18, 8, 18);
    m(node, 'stone', '#ff7a28', 0, 35, 0, 12, 9, 12, 'glow');
    glows.push([x, z]);
  }
  return glows;
}

export function cellarLight(parent, art, room, braziers) {
  const hot = room.terrain.filter(feature => feature.prop === 'kiln-mouth' || feature.prop === 'vent' ||
    feature.kind === 'hazard').map(feature => 'radius' in feature ? [feature.x, feature.y, feature.radius * 2.4] :
    [(feature.left + feature.right) / 2, (feature.top + feature.bottom) / 2,
      Math.max(120, (feature.right - feature.left) * 1.8)]);
  groundGlows(parent, art, hot.map(([x, z, size]) => [x, .32, z, size]), '#ff6a21', .33);
  groundGlows(parent, art, braziers.map(([x, z]) => [x, .3, z + 30, 190]), '#ff8f3a', .3);
  groundGlows(parent, art, [[MIDDLE, .2, 270, 800, 440]], '#ff5a1a', .06);
  const spots = [...hot.map(([x, z]) => [x, z]), ...braziers].slice(0, 3);
  for (const [x, z] of spots) {
    const light = new THREE.PointLight('#ff7a30', 3800, 330, 1.5);
    light.position.set(x, 54, z + 12);
    parent.add(light);
  }
}

// Embers rise from the floor; shimmer sheets above hot spots wobble. Both stay thin and low.
export function cellarAir(parent, art, room, random) {
  const embers = motes(parent, art, random, true, '#ff8a3c');
  const sheet = art.retain(new THREE.PlaneGeometry(1, 1));
  const material = art.retain(new THREE.MeshBasicMaterial({ color: '#ffb066', transparent: true, opacity: .05,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const sources = room.terrain.filter(feature => feature.prop === 'kiln-mouth' || feature.prop === 'vent');
  const shimmer = sources.slice(0, 4).map(feature => {
    const x = 'radius' in feature ? feature.x : (feature.left + feature.right) / 2;
    const z = 'radius' in feature ? feature.y : (feature.top + feature.bottom) / 2;
    const width = 'radius' in feature ? feature.radius * 2 : feature.right - feature.left;
    const mesh = new THREE.Mesh(sheet, material);
    mesh.position.set(x, 24, z + 8);
    mesh.scale.set(width * .9, 40, 1);
    parent.add(mesh);
    return { mesh, x, phase: random() * TAU };
  });
  return time => {
    embers(time);
    material.opacity = .05 + Math.sin(time * 5) * .02;
    for (const { mesh, x, phase } of shimmer) {
      mesh.position.x = x + Math.sin(time * 7 + phase) * 1.6;
      mesh.scale.y = 40 + Math.sin(time * 4.3 + phase) * 6;
    }
  };
}
