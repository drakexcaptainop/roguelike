// Scenery for the Drowned Lagoon and the Sunken Archive: their water, edges, lamps and props.
import * as THREE from '#three';
import { WIDTH, HEIGHT } from '../layouts.js';
import { doorway } from '../world.js';
import { groundGlows, motes } from './atmosphere.js';
import { group, TAU } from './resources.js';
import { GRAVE_PROPS } from './gallowmere.js';

const MIDDLE = WIDTH / 2;

// Moving caustic water. One material per colour pair; `tick` drives them all.
export function waterMaterials(art) {
  const time = { value: 0 };
  const made = new Map();
  return {
    tick(value) { time.value = value; },
    get(deep, bright, opacity = 1) {
      const key = deep + bright + opacity;
      if (!made.has(key)) made.set(key, art.retain(new THREE.ShaderMaterial({
        uniforms: { deep: { value: new THREE.Color(deep) }, bright: { value: new THREE.Color(bright) },
          opacity: { value: opacity }, time },
        vertexShader: `
          varying vec3 place;
          void main() {
            vec4 world = modelMatrix * vec4(position, 1.);
            place = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        fragmentShader: `
          varying vec3 place;
          uniform vec3 deep;
          uniform vec3 bright;
          uniform float opacity;
          uniform float time;
          void main() {
            vec2 p = place.xz * .021;
            float swell = .5 + .5 * sin(p.x * .73 + p.y * .51 + time * .22) * sin(p.y * .87 - p.x * .29);
            float a = sin(p.x * 3.1 + time * .8 + sin(p.y * 2.3 + time * .55) * 1.6);
            float b = sin(p.y * 3.7 - time * .65 + sin(p.x * 1.9 - time * .45) * 1.6);
            float caustic = pow(1. - abs(a + b) * .5, 7.);
            gl_FragColor = vec4(mix(deep, bright, swell) + vec3(.2, .27, .22) * caustic, opacity);
            #include <colorspace_fragment>
          }
        `,
        transparent: opacity < 1, depthWrite: opacity >= 1
      })));
      return made.get(key);
    }
  };
}

function sheet(parent, art, shape, material, y) {
  const mesh = new THREE.Mesh(art.retain(new THREE.ShapeGeometry(shape, 32).rotateX(-Math.PI / 2)), material);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

function rectangle(path, left, top, right, bottom) {
  path.moveTo(left, -top);
  path.lineTo(right, -top);
  path.lineTo(right, -bottom);
  path.lineTo(left, -bottom);
  path.closePath();
  return path;
}

/* Props. Each is built around the centre of its footprint, `w` by `d` on the floor. */

// Turns a long thin footprint so its length always runs along the group's x axis.
function lengthwise(node, w, d) {
  if (w >= d) return { holder: node, long: w, short: d };
  const holder = group(node);
  holder.rotation.y = Math.PI / 2;
  return { holder, long: d, short: w };
}

export function boat(node, m, w, d) {
  const { holder, long, short } = lengthwise(node, w, d);
  const hull = long * .66, beam = short * .86;
  m(holder, 'box', '#6e4a37', 0, 6, 0, hull, 9, beam);
  for (const side of [-1, 1]) {
    const bow = m(holder, 'spike', '#7d563d', side * (hull / 2 + long * .08), 7, 0, 9, long * .18, beam);
    bow.rotation.z = -side * Math.PI / 2;
    m(holder, 'box', '#b98f62', 0, 11.5, side * beam * .48, hull + 4, 3, 4);
  }
  m(holder, 'box', '#3c2d2a', 0, 10.7, 0, hull * .86, 1, beam * .66);
  for (const x of [-hull * .22, hull * .2]) m(holder, 'box', '#c29c6c', x, 12.5, 0, 6, 2, beam * .82);
  const oar = m(holder, 'box', '#a57f57', hull * .05, 15, beam * .12, long * .72, 2.4, 2.4);
  oar.rotation.y = .2;
  m(holder, 'box', '#a57f57', hull * .05 + long * .36, 15, beam * .12 - long * .072, 13, 1.5, 7).rotation.y = .2;
}

export function stiltHouse(node, m, w, d) {
  for (const x of [-w * .4, w * .4]) for (const z of [-d * .36, d * .36]) m(node, 'column', '#5b4333', x, 8, z, 6, 16, 6);
  m(node, 'box', '#a17b52', 0, 17, 0, w, 4, d);
  m(node, 'box', '#c7ae82', 0, 30, -d * .06, w * .76, 24, d * .66);
  m(node, 'roof', '#2f8a86', 0, 49, -d * .06, w * .9, 18, d * .82);
  m(node, 'box', '#2b3a40', 0, 27, d * .28, w * .17, 17, 2);
  for (const side of [-1, 1]) {
    m(node, 'box', '#ffd48d', side * w * .24, 31, d * .28, w * .11, 8, 2, 'glow');
    m(node, 'box', '#6d5039', side * w * .46, 24, d * .45, 3, 11, 3);
  }
  m(node, 'box', '#6d5039', 0, 29, d * .45, w * .92, 2, 2);
}

export function sunkRoof(node, m, w, d) {
  m(node, 'disc', '#2a8793', 0, .5, 0, w * 1.02, 1, d * 1.02);
  const roof = group(node, 0, 0, 0);
  roof.rotation.z = .11;
  m(roof, 'roof', '#c4674f', 0, 12, 0, w * .82, 27, d * .78);
  for (let i = -2; i <= 2; i++) m(roof, 'box', '#e08a67', i * w * .15, 14, d * .2, 3, 2, d * .38).rotation.x = .62;
  m(roof, 'box', '#d8c39b', 0, 27, 0, w * .86, 3, 4);
  m(roof, 'box', '#9a7a66', w * .2, 24, -d * .12, 10, 20, 10);
  m(roof, 'box', '#c9b08c', w * .2, 35, -d * .12, 13, 3, 13);
}

export function statueHead(node, m, w, d) {
  const r = Math.min(w, d);
  m(node, 'disc', '#2a8793', 0, .5, 0, w * 1.12, 1, d * 1.12);
  const head = group(node, 0, 0, 0);
  head.rotation.z = -.16;
  const tall = Math.min(r * .95, 52);
  m(head, 'round', '#d6d0b4', 0, tall * .48, 0, r * .86, tall, r * .82);
  m(head, 'box', '#c4bea3', 0, tall * .64, r * .37, r * .6, tall * .08, r * .14);
  m(head, 'taper', '#cdc7ab', 0, tall * .47, r * .43, r * .15, tall * .26, r * .15);
  for (const side of [-1, 1]) {
    m(head, 'box', '#6d7d6c', side * r * .17, tall * .54, r * .39, r * .17, tall * .045, r * .07);
    m(head, 'round', '#bdb89d', side * r * .42, tall * .45, 0, r * .13, tall * .24, r * .17);
  }
  m(head, 'box', '#8a8d77', 0, tall * .27, r * .38, r * .26, tall * .045, r * .07);
  m(head, 'stone', '#5f9a6c', -r * .2, tall * .9, -r * .06, r * .5, tall * .26, r * .46);
  m(head, 'spike', '#d9b778', r * .16, tall * 1.02, 0, r * .18, tall * .24, r * .18);
}

const spines = ['#7b4b45', '#4d6a68', '#8a7448', '#5c5474', '#b3a688'];

function books(node, m, long, z, y, height, random) {
  const count = Math.max(2, Math.floor(long / 7));
  for (let i = 0; i < count; i++) {
    if (random() < .1) continue;
    const tall = height * (.62 + random() * .36);
    m(node, 'box', spines[Math.floor(random() * spines.length)],
      -long / 2 + (i + .5) * long / count, y + tall / 2, z, long / count * .82, tall, 4);
  }
}

// An open bookcase `long` wide whose spines face +z.
export function bookcase(node, m, long, deep, height, random) {
  m(node, 'box', '#2a2523', 0, height / 2, -deep * .24, long, height, deep * .5);
  for (const side of [-1, 1]) m(node, 'box', '#5a4636', side * (long / 2 - 2), height / 2, 0, 4, height, deep);
  const rows = Math.max(2, Math.round(height / 19));
  for (let i = 0; i <= rows; i++) m(node, 'box', '#6b533e', 0, 2 + i * (height - 4) / rows, 0, long, 3, deep);
  for (let i = 0; i < rows; i++) books(node, m, long - 9, deep * .24, 3.5 + i * (height - 4) / rows,
    (height - 4) / rows - 4, random);
}

export function shelf(node, m, w, d, random) {
  const { holder, long, short } = lengthwise(node, w, d);
  bookcase(holder, m, long, short, 44, random);
  m(holder, 'box', '#8a6e4c', 0, 45.5, 0, long + 3, 3, short + 2);
}

export function cardCabinet(node, m, w, d) {
  m(node, 'box', '#5d4534', 0, 15, 0, w, 30, d);
  m(node, 'box', '#8b6b4b', 0, 31, 0, w + 3, 3, d + 3);
  const columns = Math.max(1, Math.round(w / 16));
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < 3; row++) {
      const x = -w / 2 + (column + .5) * w / columns, y = 6 + row * 9;
      m(node, 'box', '#a4825b', x, y, d / 2 + .8, w / columns - 3, 7, 1.6);
      m(node, 'box', '#e6dcc0', x, y + 1.4, d / 2 + 1.8, Math.min(7, w / columns - 6), 2.4, .5);
      m(node, 'jewel', '#e0b46a', x, y - 1.5, d / 2 + 2.2, 2.6, 2.6, 2.6, 'glow');
    }
  }
}

export function readingDesk(node, m, w, d) {
  for (const x of [-w * .42, w * .42]) for (const z of [-d * .36, d * .36]) m(node, 'box', '#4a362c', x, 8, z, 4, 16, 4);
  m(node, 'box', '#7a5a40', 0, 17, 0, w, 4, d);
  m(node, 'box', '#2f5146', 0, 19.4, 0, w * .72, .8, d * .72);
  for (const side of [-1, 1]) {
    m(node, 'box', '#ece3c6', side * w * .11, 21, d * .06, w * .2, 1.6, d * .42).rotation.z = side * -.09;
    for (let i = 0; i < 3; i++) m(node, 'box', '#776a62', side * w * .11, 22.1, d * (-.06 + i * .11), w * .13, .3, 1);
  }
  m(node, 'column', '#b4925a', w * .32, 26, -d * .22, 2.5, 14, 2.5);
  m(node, 'taper', '#3f9a72', w * .32, 34, -d * .22, 15, 7, 11);
  m(node, 'disc', '#c9ffd9', w * .32, 30.2, -d * .22, 11, 1, 9, 'glow');
}

export function greenLamp(node, m, w, d, height = 38) {
  const base = Math.max(9, Math.min(w, d) * .7);
  m(node, 'column', '#3a3330', 0, 2, 0, base, 4, base);
  m(node, 'column', '#b08f5b', 0, height / 2, 0, 3, height, 3);
  m(node, 'jewel', '#baffd0', 0, height + 1, 0, 8, 11, 8, 'glow');
  m(node, 'taper', '#2f8a68', 0, height + 8, 0, 18, 8, 18);
  m(node, 'round', '#b08f5b', 0, height + 13, 0, 4, 4, 4);
}

export const REGION_PROPS = Object.freeze({
  boat, 'stilt-house': stiltHouse, 'sunk-roof': sunkRoof, 'statue-head': statueHead,
  shelf, 'card-cabinet': cardCabinet, 'reading-desk': readingDesk, lamp: (node, m, w, d) => greenLamp(node, m, w, d),
  ...GRAVE_PROPS
});

/* Lagoon */

// Planks across a bridge footprint, with a rail post at each corner.
export function planks(parent, m, { left, right, top, bottom }) {
  const across = right - left >= bottom - top;
  const length = across ? right - left : bottom - top, width = across ? bottom - top : right - left;
  const count = Math.max(2, Math.round(length / 12));
  for (let i = 0; i < count; i++) {
    const at = (across ? left : top) + (i + .5) * length / count;
    const board = m(parent, 'box', ['#c29a68', '#ad8558', '#cfa975'][i % 3],
      across ? at : (left + right) / 2, 1, across ? (top + bottom) / 2 : at,
      across ? length / count - 1.6 : width, 2, across ? width : length / count - 1.6);
    board.receiveShadow = true;
  }
  for (const x of [left + 3, right - 3]) for (const z of [top + 3, bottom - 3]) {
    m(parent, 'column', '#7a5a41', x, 5, z, 6, 10, 6);
    m(parent, 'column', '#e8d5a6', x, 9, z, 7, 2, 7);
  }
}

export function lagoonGround(parent, art, room, water) {
  const m = art.mesh;
  const { left, top, right, bottom } = room.bounds;
  const edge = { left: left - 12, top: top - 12, right: right + 12, bottom: bottom + 12 };
  const sea = rectangle(new THREE.Shape(), -700, -600, WIDTH + 700, HEIGHT + 600);
  sea.holes = [rectangle(new THREE.Path(), edge.left, edge.top, edge.right, edge.bottom)];
  sheet(parent, art, sea, water.get('#147d92', '#43cfc4'), -7);
  for (const [x, z, w, d] of [
    [MIDDLE, edge.top, edge.right - edge.left, 4], [MIDDLE, edge.bottom, edge.right - edge.left, 4],
    [edge.left, HEIGHT / 2, 4, edge.bottom - edge.top], [edge.right, HEIGHT / 2, 4, edge.bottom - edge.top]
  ]) {
    m(parent, 'box', '#4e8074', x, -7, z, w, 14, d);
    m(parent, 'box', '#d8f3d8', x, -6.4, z, w + 2, .9, d + 2, 'glow');
  }
}

// Drowned city around the screen: everything here sits outside the walkable floor.
export function lagoonSurround(parent, art, room, random) {
  const m = art.mesh;
  const open = new Set(Object.keys(room.screen.exits));
  const clear = (dir, value, middle) => !open.has(dir) || Math.abs(value - middle) > 62;
  for (const dir of ['north', 'south', 'west', 'east']) {
    if (!open.has(dir)) continue;
    const { x, y } = doorway(room.screen, dir);
    const along = dir === 'west' || dir === 'east';
    const out = dir === 'west' || dir === 'north' ? -1 : 1;
    for (let i = 1; i < 9; i++) {
      const at = i * 13;
      m(parent, 'box', i % 2 ? '#c29a68' : '#ad8558', x + (along ? out * at : 0), -1, y + (along ? 0 : out * at),
        along ? 11 : 66, 2.4, along ? 66 : 11).receiveShadow = true;
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = 20 + i * 118 + random() * 28;
    if (!clear('north', x, MIDDLE)) continue;
    const size = 46 + random() * 30;
    const node = group(parent, x, -8, -6 + random() * 22);
    if (i % 3 === 1) statueHead(node, m, size * .82, size * .82);
    else if (i % 5 === 0) stiltHouse(node, m, size, size * .62);
    else sunkRoof(node, m, size * 1.2, size * .7);
  }
  for (const side of [-1, 1]) {
    const x = side < 0 ? 16 : WIDTH - 16;
    for (const [i, z] of [118, 190, 362, 438].entries()) {
      const node = group(parent, x + side * random() * 14, -8, z);
      if (i === (side < 0 ? 1 : 2)) boat(node, m, 32, 66);
      else if (i % 2) statueHead(node, m, 34, 34);
      else sunkRoof(node, m, 44, 40);
    }
  }
  // Nothing tall on the near side.
  for (let i = 0; i < 15; i++) {
    const x = 30 + i * 66 + random() * 24;
    if (!clear('south', x, MIDDLE)) continue;
    const z = HEIGHT - 27 + random() * 20;
    m(parent, 'disc', i % 2 ? '#4f9c6d' : '#6db57b', x, -6.4, z, 17 + random() * 12, 1, 13 + random() * 8);
    if (i % 4 === 0) m(parent, 'jewel', '#ffd9e6', x, -4.6, z, 8, 5, 8, 'glow');
  }
}

/* Archive */

export function archiveFloor(parent, art, room, random) {
  const m = art.mesh;
  const beyond = new THREE.Mesh(art.retain(new THREE.PlaneGeometry(2400, 1900).rotateX(-Math.PI / 2)),
    art.material('#172022'));
  beyond.position.set(MIDDLE, -44, HEIGHT / 2);
  parent.add(beyond);
  const seam = '#1f292b';
  for (let x = 72; x < WIDTH; x += 96) m(parent, 'box', seam, x, .02, HEIGHT / 2, 1.6, .12, HEIGHT);
  for (let z = 78; z < HEIGHT; z += 96) m(parent, 'box', seam, MIDDLE, .02, z, WIDTH, .12, 1.6);
  const puddle = art.retain(new THREE.MeshStandardMaterial({ color: '#2b4a48', roughness: .12, metalness: .55,
    transparent: true, opacity: .55, depthWrite: false }));
  const { left, top, right, bottom } = room.bounds;
  const gaps = room.terrain.filter(feature => feature.kind === 'deep' || feature.kind === 'void');
  const disc = art.geometry('disc');
  for (let i = 0; i < 11; i++) {
    const x = left + 40 + random() * (right - left - 80), z = top + 30 + random() * (bottom - top - 60);
    const w = 40 + random() * 90, d = 22 + random() * 36;
    if (gaps.length) continue;
    const pool = new THREE.Mesh(disc, puddle);
    pool.position.set(x, .12 + i * .002, z);
    pool.scale.set(w, 1, d);
    pool.receiveShadow = true;
    parent.add(pool);
  }
  for (let i = 0; i < 46; i++) {
    const x = left + random() * (right - left), z = top + random() * (bottom - top);
    if (gaps.some(gap => 'radius' in gap ? Math.hypot(x - gap.x, z - gap.y) < gap.radius + 8 :
      x > gap.left - 8 && x < gap.right + 8 && z > gap.top - 8 && z < gap.bottom + 8)) continue;
    m(parent, 'box', i % 3 ? '#8d8a76' : '#a9a58c', x, .24, z, 7 + i % 4, .15, 9).rotation.y = random() * TAU;
  }
}

// Shelves ring the room. Tall only behind and beside it, so they never cover the floor.
export function archiveSurround(parent, art, room, random) {
  const m = art.mesh;
  const open = new Set(Object.keys(room.screen.exits));
  const lamps = [];
  const stack = (x, z, turn, long, height) => {
    const node = group(parent, x, 0, z);
    node.rotation.y = turn;
    bookcase(node, m, long, 24, height, random);
  };
  for (let x = -12; x < WIDTH + 60; x += 88) {
    if (open.has('north') && Math.abs(x - MIDDLE) < 90) continue;
    stack(x, 20, 0, 80, 92);
    stack(x + 40, -40, 0, 84, 128);
  }
  if (!open.has('north')) stack(MIDDLE, 20, 0, 80, 92);
  for (const [dir, x, turn] of [['west', 14, Math.PI / 2], ['east', WIDTH - 14, -Math.PI / 2]]) {
    for (const z of open.has(dir) ? [104, 174, 368, 438] : [104, 186, 270, 354, 438]) {
      stack(x, z, turn, open.has(dir) ? 66 : 80, 68);
      stack(x + (dir === 'west' ? -40 : 40), z + 30, turn, 72, 104);
    }
  }
  for (let x = 44; x < WIDTH; x += 92) {
    if (open.has('south') && Math.abs(x - MIDDLE) < 90) continue;
    const node = group(parent, x, 0, HEIGHT - 20);
    cardCabinet(node, m, 72, 18);
    node.scale.y = .55;
  }
  for (const [x, z] of [[190, 44], [372, 44], [588, 44], [770, 44], [40, 144], [WIDTH - 40, 144], [40, 400],
    [WIDTH - 40, 400]]) {
    greenLamp(group(parent, x, 0, z), m, 14, 14, z < 60 ? 46 : 36);
    lamps.push([x, z]);
  }
  return lamps;
}

export function archiveLight(parent, art, lamps) {
  groundGlows(parent, art, lamps.map(([x, z]) => [x, .3, z + 22, 150]), '#69e6a0', .34);
  // Long smears toward the viewer read as lamp light on a wet floor.
  groundGlows(parent, art, lamps.filter(([, z]) => z < 60).map(([x, z]) => [x, .34, z + 122, 22, 190]), '#a9ffc8', .3);
  for (const [x, z] of [[230, 90], [730, 90], [MIDDLE, 400]]) {
    const light = new THREE.PointLight('#77e8a4', 5200, 340, 1.5);
    light.position.set(x, 82, z);
    parent.add(light);
  }
}

// Returns the region's ambient motion.
export function regionAir(parent, art, region, random) {
  if (region === 'drowned-lagoon') {
    groundGlows(parent, art, [[230, .5, 180, 300], [690, .5, 330, 340], [470, .5, 90, 220]], '#d9fff0', .09);
    return motes(parent, art, random, false, '#eafff6');
  }
  const drift = motes(parent, art, random, true, '#a6f0b8');
  const pages = Array.from({ length: 9 }, (_, i) => {
    const x = i % 2 ? 24 + random() * 46 : WIDTH - 70 + random() * 46;
    const z = 60 + random() * 400;
    const page = art.mesh(parent, 'box', '#d9d3b6', x, 40, z, 9, .4, 12);
    return { page, x, z, phase: random() * TAU };
  });
  return time => {
    drift(time);
    for (const { page, x, z, phase } of pages) {
      page.position.set(x + Math.sin(time * .5 + phase) * 14, 46 + Math.sin(time * .8 + phase * 2) * 24,
        z + Math.cos(time * .4 + phase) * 16);
      page.rotation.set(Math.sin(time + phase) * .5, time * .3 + phase, Math.cos(time * .9 + phase) * .4);
    }
  };
}
