import * as THREE from '#three';
import { WIDTH, HEIGHT } from '../layouts.js';
import { doorway, DIRECTION } from '../world.js';
import { randomSource } from '../../engine/math.js';
import { featureBounds, contains } from '../../engine/geometry.js';
import { addAtmosphere, groundGlows } from './atmosphere.js';
import { group, instanceStaticMeshes, TAU } from './resources.js';
import { cellarAir, cellarFloor, cellarLight, cellarSurround, gallowmereAir, gallowmereFloor, gallowmereLight,
  gallowmereSurround } from './gallowmere.js';
import { REGION_PROPS, archiveFloor, archiveLight, archiveSurround, lagoonGround, lagoonSurround, planks,
  regionAir, waterMaterials } from './regions.js';

const palettes = {
  lanternrest: ['#776455', '#ad9571', '#2f283a', '#ffcea1', '#968ab4', '#564956'],
  'marmalade-meadows': ['#819957', '#aebd65', '#a4a681', '#fff2bd', '#bcc9a1', '#687e46'],
  whisperwood: ['#374d37', '#62794c', '#283d3b', '#d6df9d', '#739689', '#2e473b'],
  rootways: ['#364446', '#526761', '#101c27', '#99cdb7', '#61728d', '#283b43'],
  'drowned-lagoon': ['#a7c9a9', '#d3dcb4', '#62c4c4', '#fff6d2', '#c4f6f0', '#3f938a'],
  'sunken-archive': ['#39474a', '#4d5c58', '#090f12', '#a9d8bd', '#668786', '#222c2f'],
  stormspire: ['#637185', '#95a6ab', '#556684', '#e5ebfe', '#8893cf', '#4a526b'],
  gallowmere: ['#3f3d4e', '#5a586b', '#1c1722', '#ff7a7a', '#8a86b8', '#2a2433'],
  'bone-cellars': ['#3a2c29', '#5a4137', '#0d0706', '#ff9f5a', '#7a4a38', '#241512'],
  'moon-cathedral': ['#655b73', '#8c84a2', '#302942', '#f1d9ff', '#afa8dc', '#484159']
};
const stone = '#61595d';
const wood = '#655044';

function footprint(path, feature) {
  if ('radius' in feature) {
    path.absarc(feature.x, -feature.y, feature.radius, 0, TAU, true);
  } else {
    const { left, top, right, bottom } = feature;
    path.moveTo(left, -top);
    path.lineTo(right, -top);
    path.lineTo(right, -bottom);
    path.lineTo(left, -bottom);
    path.closePath();
  }
  return path;
}

function terrainSurface(parent, art, feature, color, y, holes = [], mode) {
  const shape = footprint(new THREE.Shape(), feature);
  shape.holes = holes.map(hole => footprint(new THREE.Path(), hole));
  const geometry = art.retain(new THREE.ShapeGeometry(shape, 32).rotateX(-Math.PI / 2));
  const mesh = new THREE.Mesh(geometry, art.material(color, mode));
  mesh.position.y = y;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function mushroom(node, m, radius, color, pale = '#f5d8a4') {
  m(node, 'taper', '#edce9d', 0, radius * .78, 0, radius * .71, radius * 1.56, radius * .71);
  m(node, 'round', pale, 0, radius * 1.45, 0, radius * 2, radius * .46, radius * 2);
  m(node, 'round', color, 0, radius * 1.66, 0, radius * 2, radius * .85, radius * 2);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6;
    m(node, 'round', pale, Math.cos(a) * radius * .62, radius * (1.99 - i % 2 * .08),
      Math.sin(a) * radius * .62, radius * .28, radius * .12, radius * .23);
  }
}

function lantern(parent, m, x, z, height = 33) {
  const node = group(parent, x, 0, z);
  m(node, 'box', wood, 0, height / 2, 0, 4, height, 4);
  m(node, 'box', '#3f3544', 0, height + 4, 0, 13, 3, 11);
  m(node, 'box', '#ffcf7d', 0, height + 10, 0, 8, 10, 7, 'glow');
  m(node, 'spike', '#604654', 0, height + 17, 0, 15, 7, 15);
  return node;
}

function building(node, m, w, d, forge) {
  const roof = forge ? '#544957' : '#ad634b';
  m(node, 'box', '#b98c6b', 0, 24, 0, w, 48, d);
  m(node, 'box', stone, 0, 4, 0, w + 3, 8, d + 3);
  m(node, 'roof', roof, 0, 52, 0, w + 10, 29, d + 10);
  m(node, 'box', '#6c514b', w * .29, 51, -d * .2, 13, 40, 14);
  m(node, 'box', '#322b38', 0, 17, d / 2 + 1, 19, 31, 3);
  for (const side of [-1, 1]) {
    const x = side * w * .31;
    m(node, 'box', '#594640', x, 27, d / 2 + 1, 14, 14, 4);
    m(node, 'box', '#ffc276', x, 27, d / 2 + 3, 10, 10, 2, 'glow');
    m(node, 'box', '#715146', x, 27, d / 2 + 4, 2, 10, 2);
  }
}

function junk(node, m, w, d, bus) {
  const h = bus ? 44 : 30;
  m(node, 'box', '#574f55', 0, h / 2, 0, w, h, d);
  m(node, 'box', bus ? '#bf8054' : '#a58c71', 0, h / 2, d / 2, w, h * .42, 2);
  m(node, 'box', '#7c8c78', 0, h - 1, 0, w * .94, 4, d * .94);
  const count = bus ? 5 : 1;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * w / (count + .45);
    m(node, 'box', '#283a46', x, h * .71, d / 2 + 1, w * .85 / count, h * .33, 2);
    m(node, 'box', '#718a8d', x, h * .82, d / 2 + 2, w * .72 / count, 2, 2);
  }
  if (bus) for (const x of [-w * .34, w * .34]) {
    m(node, 'column', '#2d2934', x, 7, d / 2, 19, 5, 19).rotation.x = Math.PI / 2;
  }
}

function trunk(node, m, radius, hollow = false) {
  m(node, 'taper', '#543f36', 0, radius * 1.26, 0, radius * 1.8, radius * 2.55, radius * 1.8);
  for (let i = 0; i < 6; i++) {
    const angle = i * TAU / 6;
    const root = m(node, 'stone', i % 2 ? '#72513e' : '#45382f',
      Math.sin(angle) * radius * .56, 8, Math.cos(angle) * radius * .56, radius * .47, radius * .65, radius * 1.2);
    root.rotation.y = angle;
  }
  m(node, 'stone', '#365942', 0, radius * 2.46, 0, radius * 2.65, radius * 1.43, radius * 2.43);
  m(node, 'stone', '#50704a', radius * .45, radius * 2.64, radius * .12, radius * 1.67, radius, radius * 1.56);
  if (hollow) m(node, 'stone', '#181f26', 0, radius * .48, radius * .52, radius * .76, radius * .9, radius * .3);
}

function buildProp(node, art, feature, w, d) {
  const m = art.mesh, r = feature.radius ?? Math.min(w, d) / 2;
  switch (Object.hasOwn(REGION_PROPS, feature.prop) ? 'region' : feature.prop) {
    case 'region': REGION_PROPS[feature.prop](node, m, w, d, randomSource(Math.round(node.position.x * 7 + node.position.z))); break;
    case 'cottage': case 'forge': building(node, m, w, d, feature.prop === 'forge'); break;
    case 'bus': case 'screen': case 'fridge': junk(node, m, w, d, feature.prop === 'bus'); break;
    case 'mushroom': mushroom(node, m, r, '#d56258'); break;
    case 'trunk': case 'hollow-trunk': trunk(node, m, r, feature.prop === 'hollow-trunk'); break;
    case 'root': case 'log': {
      const root = m(node, 'taper', '#684c43', 0, d * .36, 0, d * 1.08, w, d * 1.08);
      root.rotation.z = Math.PI / 2;
      m(node, 'column', '#a27c5a', w * .49, d * .34, 0, d * .64, 3, d * .65).rotation.z = Math.PI / 2;
      break;
    }
    case 'fence': case 'iron':
      for (const y of [10, 21]) m(node, 'box', wood, 0, y, 0, w, 5, d * .58);
      for (let x = -w / 2 + 4; x <= w / 2; x += Math.max(8, w / 5)) {
        m(node, 'box', '#947357', x, 14, 0, 5, 28, d);
      }
      break;
    case 'barrel':
      m(node, 'column', wood, 0, 12, 0, w, 24, d);
      for (const h of [5, 18]) m(node, 'column', '#585e60', 0, h, 0, w + 2, 3, d + 2);
      break;
    case 'crate': case 'planter': case 'picnic': case 'coffin':
      m(node, 'box', wood, 0, 7, 0, w, 14, d);
      m(node, 'box', feature.prop === 'planter' ? '#607652' : '#ad8261', 0, 15, 0, w * .9, 3, d * .89);
      break;
    default:
      m(node, 'stone', stone, 0, 15, 0, w, 65, d);
      m(node, 'stone', '#918779', -w * .14, 23, -d * .05, w * .68, 50, d * .77);
  }
  node.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  if (Object.hasOwn(REGION_PROPS, feature.prop)) node.traverse(part => { if (part.isGroup) instanceStaticMeshes(part, art); });
}

function scatter(parent, art, room, random, palette, kind, area = { left: 0, top: 0, right: WIDTH, bottom: HEIGHT }) {
  const grass = kind === 'grass';
  const colors = grass ? [palette[1], palette[5], '#a5ac61'] : [palette[1], palette[0], palette[5]];
  const limit = grass ? 310 : 380;
  const mesh = new THREE.InstancedMesh(art.geometry(grass ? 'spike' : 'stone'), art.material('#ffffff'), limit);
  art.retain(mesh);
  const transforms = [];
  const pose = new THREE.Object3D();
  const patches = room.terrain.filter(feature => feature.kind === 'grass');
  const blockers = room.terrain.filter(feature => ['deep', 'void', 'shallow', 'wall', 'breakable'].includes(feature.kind));
  const color = new THREE.Color();
  for (let i = 0; i < limit; i++) {
    const patch = grass && patches[i % patches.length];
    if (grass && !patch) break;
    const angle = random() * TAU, spread = patch ? Math.sqrt(random()) * patch.radius : 0;
    const x = patch ? patch.x + Math.cos(angle) * spread : area.left + random() * (area.right - area.left);
    const z = patch ? patch.y + Math.sin(angle) * spread : area.top + random() * (area.bottom - area.top);
    if (!grass && blockers.some(feature => contains(feature, { x, y: z }, 5))) continue;
    const size = 2 + random() * (grass ? 6 : 13);
    const height = grass ? 8 + random() * 18 : 1 + random() * 3;
    pose.position.set(x, grass ? height * .34 : 0, z);
    pose.rotation.set(0, angle, grass ? .23 : 0);
    pose.scale.set(size, height, size * .72);
    pose.updateMatrix();
    const index = transforms.length;
    mesh.setMatrixAt(index, pose.matrix);
    mesh.setColorAt(index, color.set(colors[i % colors.length]).multiplyScalar(.75 + random() * .45));
    transforms.push({ x, z, size, height, angle, patch });
  }
  mesh.count = transforms.length;
  parent.add(mesh);
  if (!grass) return () => {};
  return time => {
    for (const [index, { x, z, height, size, angle, patch }] of transforms.entries()) {
      if (patch.burned) {
        pose.position.set(x, 1, z);
        pose.scale.set(size * .35, 2.1, size * .35);
        pose.updateMatrix();
        mesh.setMatrixAt(index, pose.matrix);
        mesh.setColorAt(index, color.set('#302528'));
        mesh.instanceColor.needsUpdate = true;
        continue;
      }
      pose.position.set(x, height * .34, z);
      pose.rotation.set(.15 * Math.sin(time * 2.1 + x * .021), angle, .23 + .19 * Math.sin(time * 1.8 + z * .032));
      pose.scale.set(size, height, size * .72);
      pose.updateMatrix();
      mesh.setMatrixAt(index, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function threshold(parent, art, screen, dir) {
  const { x, y } = doorway(screen, dir);
  const [dx, dz] = DIRECTION[dir];
  const node = group(parent, x, 0, y);
  node.rotation.y = Math.atan2(dx, dz);
  const m = art.mesh;
  const vertical = dir === 'up' || dir === 'down';
  if (vertical) {
    m(node, 'disc', '#211c25', 0, .23, 0, 77, 1, 62);
    if (screen.exits[dir].lock === 'lift') {
      for (const side of [-1, 1]) {
        m(node, 'box', '#766b67', side * 28, 22, 3, 5, 44, 5);
        m(node, 'box', '#c6a27a', side * 27, 28, 5, 1.6, 33, 1.6);
      }
      m(node, 'box', '#574c51', 0, 44, 3, 62, 6, 7);
      m(node, 'column', '#977c65', 0, 39, 4, 13, 6, 13).rotation.x = Math.PI / 2;
    }
    for (let i = 0; i < 6; i++) m(node, 'box', i % 2 ? '#817266' : '#a18971', 0, i * 1.7, -22 + i * 8, 42, 3, 7);
  } else {
    m(node, 'box', '#88765d', 0, .1, -3, 79, 1.2, 24).receiveShadow = true;
    lantern(node, m, -44, 0, 18);
    lantern(node, m, 44, 0, 18);
  }
  const leverPosition = screen.exits[dir].lever;
  let lever;
  if (leverPosition) {
    const plinth = group(parent, leverPosition.x, 0, leverPosition.y);
    m(plinth, 'box', '#5b4f55', 0, 3, 0, 18, 6, 15);
    lever = group(plinth, 0, 5, 0);
    m(lever, 'box', '#ab937d', 0, 7, 0, 3, 15, 3);
    m(lever, 'jewel', '#ffc685', 0, 15, 0, 7, 6, 7, 'glow');
  }
  const gate = group(node);
  for (let x = -31; x <= 31; x += 10) m(gate, 'box', '#aa8069', x, 12, 0, 4, 24, 4);
  m(gate, 'box', '#785552', 0, 13, 0, 76, 5, 7);
  m(gate, 'jewel', '#ff9678', 0, 23, 0, 9, 10, 6, 'glow');
  const arrow = group(node, 0, 1, -17);
  for (const side of [-1, 1]) m(arrow, 'box', '#ffe5ae', side * 4, 0, 0, 12, .8, 1.8, 'glow').rotation.y = side * .64;
  return { dir, gate, arrow, lever, x: x - dx * 44, z: y - dz * 46 + (dx ? 37 : 0) };
}

// Builds with nested groups, then lifts the meshes out so they can be batched with the rest.
function flatten(parent, build) {
  const holder = group(parent);
  build(holder);
  holder.updateMatrixWorld(true);
  const meshes = [];
  holder.traverse(node => { if (node.isMesh) meshes.push(node); });
  for (const mesh of meshes) parent.attach(mesh);
  holder.removeFromParent();
}

export function scenery(scene, art, room) {
  const region = room.biome.id;
  const palette = palettes[region] ?? palettes.whisperwood;
  const [ground, accent, sky, sun, fill, edge] = palette;
  const town = region === 'lanternrest';
  const random = randomSource(room.artSeed);
  const lagoon = region === 'drowned-lagoon', archive = region === 'sunken-archive';
  const gothic = region === 'gallowmere', cellars = region === 'bone-cellars';
  const close = archive || cellars;
  // The lagoon floor stops just outside the walls; open water carries on from there.
  const floor = lagoon ? { left: room.bounds.left - 12, top: room.bounds.top - 12,
    right: room.bounds.right + 12, bottom: room.bounds.bottom + 12 } : { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };
  const gaps = room.terrain.filter(item => item.kind === 'void' || item.kind === 'deep');
  const recesses = room.terrain.filter(item => item.kind === 'shallow' && !gaps.some(gap => {
    const a = featureBounds(item), b = featureBounds(gap);
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }));
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, region === 'rootways' || close ? 784 : gothic ? 700 : lagoon ? 1100 : 880,
    region === 'rootways' || close ? 1390 : gothic ? 1500 : town ? 1410 : lagoon ? 1900 : 1630);
  scene.add(new THREE.HemisphereLight(fill, edge, lagoon ? 2.3 : archive ? 1.75 : gothic ? 1.9 : cellars ? 1.5 : 2.1));
  const light = new THREE.DirectionalLight(sun, archive ? 1.45 : lagoon ? 2.25 : gothic ? 1.25 : cellars ? .95 : 2.05);
  light.position.set(130, 620, 20);
  light.target.position.set(WIDTH / 2, 0, HEIGHT / 2);
  light.castShadow = true;
  Object.assign(light.shadow.camera, { left: -570, right: 570, top: 360, bottom: -370, near: 30, far: 1250 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -.0006;
  light.shadow.normalBias = 1.3;
  scene.add(light, light.target);

  const m = art.mesh, details = group(scene);
  const water = waterMaterials(art);
  const surface = terrainSurface(details, art, floor, ground, 0, [...gaps, ...recesses]);
  if (lagoon) lagoonGround(details, art, room, water);
  if (archive) {
    surface.material = art.retain(new THREE.MeshStandardMaterial({ color: ground, roughness: .34, metalness: .24 }));
    archiveFloor(details, art, room, random);
  }
  if (gothic || cellars) {
    surface.material = art.retain(new THREE.MeshStandardMaterial({ color: ground, roughness: gothic ? .3 : .85, metalness: gothic ? .3 : .05 }));
    (gothic ? gallowmereFloor : cellarFloor)(details, art, room, random);
  }
  const border = new Set(Object.keys(room.screen.exits));
  for (const [dir, low, high, coordinate, horizontal] of [
    ['north', 12, WIDTH - 12, room.bounds.top - 7, true],
    ['south', 12, WIDTH - 12, room.bounds.bottom + 7, true],
    ['west', 67, HEIGHT - 65, room.bounds.left - 7, false],
    ['east', 67, HEIGHT - 65, room.bounds.right + 7, false]
  ]) {
    const midpoint = horizontal ? (room.bounds.left + room.bounds.right) / 2 : (room.bounds.top + room.bounds.bottom) / 2;
    const intervals = border.has(dir) ? [[low, midpoint - 42], [midpoint + 42, high]] : [[low, high]];
    for (const [start, end] of intervals) {
      const mid = (start + end) / 2;
      m(details, 'box', edge, horizontal ? mid : coordinate, 2, horizontal ? coordinate : mid,
        horizontal ? end - start : 7, 5, horizontal ? 7 : end - start).receiveShadow = true;
      for (let p = start + 4; p < end; p += 28) {
        const h = dir === 'north' ? 5 + random() * 11 : 3 + random() * 5;
        m(details, 'stone', random() < .5 ? edge : accent, horizontal ? p : coordinate,
          3, horizontal ? coordinate : p, 13 + random() * 12, h, 11 + random() * 7);
      }
    }
  }
  if (town) {
    for (let i = 0; i < 52; i++) {
      const x = 96 + random() * 760, z = 244 + random() * 62;
      const tile = m(details, 'stone', i % 3 ? '#927d69' : '#a58b70', x, .4, z, 9 + random() * 22, 2.8, 10 + random() * 15);
      tile.receiveShadow = true;
      tile.rotation.y = random() * TAU;
    }
  }
  const props = [];
  const ice = [];
  for (const feature of room.terrain) {
    const { left, right, top, bottom } = featureBounds(feature);
    const w = right - left, d = bottom - top, x = (left + right) / 2, z = (top + bottom) / 2;
    if (['shallow', 'deep'].includes(feature.kind) && !feature.leapOnly) {
      const node = group(details);
      terrainSurface(node, art, feature, '#8bb8c7', .42);
      for (let i = 0; i < 7; i++) {
        const turn = i * 2.399, offset = .16 + (i % 3) * .09;
        const shard = m(node, 'jewel', i % 2 ? '#c9e4e9' : '#a9d6e1',
          x + Math.cos(turn) * w * offset, .5, z + Math.sin(turn) * d * offset, 10 + i, 1, 7 + i * .7);
        shard.rotation.y = turn;
      }
      node.visible = false;
      ice.push({ node, feature });
    }
    if (gaps.includes(feature) || recesses.includes(feature)) {
      const shallow = feature.kind === 'shallow';
      const wet = feature.kind !== 'void';
      const liquid = wet && water;
      const depth = shallow ? 3 : wet ? 11 : 43;
      const abyssal = feature.needs === 'tide-dive';
      terrainSurface(details, art, feature, abyssal ? '#163d73' : shallow ? lagoon ? '#b9d8ac' : '#517f75' :
        wet ? lagoon ? '#1d6f86' : gothic ? '#241a2c' : cellars ? '#1f120e' : '#366e72' : cellars ? '#1a0c08' : '#202331', -depth, [], wet ? undefined : 'glow');
      if (liquid && (lagoon || archive) && !abyssal) {
        const [dark, bright] = lagoon ? shallow ? ['#37b7ac', '#8ceccf'] : ['#0a6385', '#1fa9b8'] :
          shallow ? ['#1d4a4c', '#346c66'] : ['#07171d', '#16404a'];
        terrainSurface(details, art, feature, dark, shallow ? -.7 : -2.6).material =
          liquid.get(dark, bright, shallow ? .66 : .9);
      }
      const path = footprint(new THREE.Path(), feature).getPoints(35);
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1], b = path[i];
        const rim = m(details, 'box', abyssal ? '#3d6fae' : wet ? lagoon ? '#6ea593' : '#465c5d' : '#68574c', (a.x + b.x) / 2, -depth / 2,
          -(a.y + b.y) / 2, a.distanceTo(b) + .35, depth, 1.8);
        rim.rotation.y = Math.atan2(b.y - a.y, b.x - a.x);
      }
    } else if (lagoon && feature.kind === 'ground' && !('radius' in feature)) {
      planks(details, m, feature);
    } else if (feature.kind === 'shallow' || feature.kind === 'ground' || feature.kind === 'hazard') {
      terrainSurface(details, art, feature, feature.kind === 'shallow' ? gothic ? '#2d2538' : '#517f75' :
        cellars && feature.kind === 'hazard' ? '#3b1a10' : '#957c61', .16);
    } else if (feature.kind === 'wall' || feature.kind === 'breakable') {
      const node = group(details, x, 0, z);
      buildProp(node, art, feature, w, d);
      props.push({ node, feature, w, d });
    }
    // A new prop on any other kind of footprint (a roof in deep water, say) is still drawn.
    if (Object.hasOwn(REGION_PROPS, feature.prop) && feature.kind !== 'wall' && feature.kind !== 'breakable') {
      const node = group(details, x, 0, z);
      buildProp(node, art, feature, w, d);
      props.push({ node, feature, w, d });
    }
  }
  const sway = scatter(details, art, room, random, palette, 'grass');
  if (!archive) scatter(details, art, room, random, palette, 'ground', lagoon ? room.bounds : undefined);
  if (lagoon) flatten(details, surround => lagoonSurround(surround, art, room, random));
  const drift = lagoon || archive ? regionAir(details, art, region, random) :
    gothic ? gallowmereAir(details, art, room, random) : cellars ? cellarAir(details, art, room, random) : null;
  drift?.(0);
  if (archive) {
    let lamps;
    flatten(details, surround => { lamps = archiveSurround(surround, art, room, random); });
    archiveLight(details, art, lamps);
  }
  if (gothic) {
    let lamps;
    flatten(details, surround => { lamps = gallowmereSurround(surround, art, room, random); });
    gallowmereLight(details, art, room, lamps);
  }
  if (cellars) {
    let braziers;
    flatten(details, surround => { braziers = cellarSurround(surround, art, room, random); });
    cellarLight(details, art, room, braziers);
  }
  if (region === 'marmalade-meadows') {
    for (const [i, x] of [86, 153, 232, 716, 808, 885].entries()) {
      const r = 13 + random() * 14;
      mushroom(group(details, x, 0, 28 + random() * 11), m, r, ['#d97157', '#eaa752', '#bd7b9c'][i % 3]);
    }
  }
  const atmosphere = addAtmosphere(details, art, room, random);
  atmosphere(0);
  const thresholds = Object.keys(room.screen.exits).map(dir => threshold(details, art, room.screen, dir));
  let cairn, chest;
  if (room.screen.waycairn) {
    const { x, y } = room.screen.waycairn;
    const marker = group(details, x, 0, y);
    m(marker, 'column', '#9f866e', 0, 1.5, 0, 46, 3, 41);
    for (const [i, w] of [36, 29, 22, 12].entries()) {
      m(marker, 'stone', i % 2 ? '#a1907e' : '#726773', i % 2 * 3 - 1, 6 + i * 5.8, 0, w, 15 - i, w * .78);
    }
    cairn = m(marker, 'jewel', '#ffda86', 0, 32, 0, 8, 15, 8, 'glow');
  }
  if (room.screen.treasure) {
    const { x, y } = room.screen.treasure;
    const marker = group(details, x, 0, y);
    m(marker, 'box', wood, 0, 6, 0, 29, 12, 18);
    const lid = group(marker, 0, 12, -9);
    m(lid, 'box', '#ba965e', 0, 0, 9, 31, 4, 18);
    const lock = m(marker, 'jewel', '#ffda86', 0, 11, 10, 7, 7, 3, 'glow');
    chest = { lid, lock };
  }
  if (town) {
    const lamps = room.screen.id === 'T1' ? [[414, 230], [556, 309], [119, 291]] :
      room.screen.id === 'T2' ? [[317, 254], [626, 272]] : [[414, 300], [549, 301]];
    groundGlows(details, art, lamps.map(([x, z]) => [x, .29, z, 125]), '#ffbd7c', .49);
    for (const [x, z] of lamps) {
      lantern(details, m, x, z, 36);
      const lamp = new THREE.PointLight('#ffab62', 2800, 154, 1.48);
      lamp.position.set(x, 42, z);
      details.add(lamp);
    }
  }
  instanceStaticMeshes(details, art);
  return {
    thresholds, props,
    update(game, time, actors, reduced) {
      sway(reduced ? 0 : time);
      if (!reduced) {
        atmosphere(time);
        water.tick(time);
        drift?.(time);
      }
      const warnings = [...(game.telegraphs ?? []), ...(game.zones ?? [])].filter(item => !item.cancelled);
      for (const { node, feature } of ice) node.visible = Boolean(feature.frozen);
      for (const { node, feature, w, d } of props) {
        node.visible = feature.kind !== 'breakable' || feature.hp > 0;
        // Low as well when a warning or zone reaches the ground the prop would cover.
        const low = actors.some(actor => Math.abs(actor.x - node.position.x) < w / 2 + actor.radius + 8 &&
          actor.y <= node.position.z && actor.y > node.position.z - d / 2 - 115) ||
          Object.hasOwn(REGION_PROPS, feature.prop) && warnings.some(item => Math.hypot(
            Math.max(0, Math.abs(item.x - node.position.x) - w / 2),
            Math.max(0, node.position.z - d / 2 - 45 - item.y, item.y - node.position.z + d / 2)) <
            (item.length ?? item.radius ?? 0));
        node.scale.y = low ? .21 : 1;
      }
      for (const entry of thresholds) {
        const locked = Boolean(game.exitStatus(entry.dir));
        entry.gate.visible = locked;
        entry.arrow.visible = !locked;
        if (entry.lever) entry.lever.rotation.x = locked ? .51 : -.68;
      }
      if (cairn) {
        cairn.visible = game.lit.has(room.screen.id);
        cairn.position.y = 33 + Math.sin(time * 3) * 2;
      }
      if (chest) {
        const open = game.claimedTreasure.has(room.screen.id);
        chest.lid.rotation.x = open ? -1.18 : 0;
        chest.lock.visible = !open;
      }
    }
  };
}
