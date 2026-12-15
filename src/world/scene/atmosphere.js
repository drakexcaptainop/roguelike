import * as THREE from '#three';
import { WIDTH, HEIGHT } from '../layouts.js';
import { group, TAU } from './resources.js';

function glowMaterial(art, color, strength, shaft = false) {
  return art.retain(new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: strength } },
    vertexShader: `
      varying vec2 coordinates;
      void main() {
        coordinates = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 coordinates;
      uniform vec3 tint;
      uniform float strength;
      void main() {
        float falloff = ${shaft ?
          'pow(max(0., 1. - abs(coordinates.x * 2. - 1.)), 1.8) * sin(coordinates.y * 3.14159)' :
          'pow(max(0., 1. - distance(coordinates, vec2(.5)) * 2.), 1.8)'};
        gl_FragColor = vec4(tint, strength * falloff);
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  }));
}

export function groundGlows(parent, art, points, color, strength) {
  if (!points.length) return;
  const geometry = art.retain(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const material = glowMaterial(art, color, strength);
  for (const [x, y, z, diameter, depth = diameter] of points) {
    const glow = new THREE.Mesh(geometry, material);
    glow.position.set(x, y, z);
    glow.scale.set(diameter, 1, depth);
    parent.add(glow);
  }
}

function shafts(parent, art, points) {
  const material = glowMaterial(art, '#d1eaa5', .065, true);
  for (const [index, [x, z]] of points.entries()) {
    const w = 25 + index % 2 * 21, h = 150 + index % 3 * 16;
    const geometry = art.retain(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      -w, 0, 0, w, 0, 0, -w * .23 - 63, h, -34, w * .23 - 63, h, -34
    ], 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, 2, z);
    parent.add(mesh);
  }
}

export function motes(parent, art, random, underground, color = underground ? '#79dbcc' : '#d5e99c') {
  const count = underground ? 42 : 49;
  const geometry = art.retain(new THREE.BufferGeometry());
  const positions = new Float32Array(count * 3);
  const attributes = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attributes);
  const material = art.retain(new THREE.PointsMaterial({
    color, size: underground ? 3.4 : 4.1,
    transparent: true, opacity: .67, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  parent.add(points);
  const seeds = Array.from({ length: count }, () => [
    60 + random() * 835, 9 + random() * 36, 52 + random() * 440, random() * TAU
  ]);
  return time => {
    for (const [index, [x, y, z, phase]] of seeds.entries()) {
      positions[index * 3] = x + Math.sin(time * .65 + phase) * 8;
      positions[index * 3 + 1] = y + Math.sin(time * 1.6 + phase) * 5;
      positions[index * 3 + 2] = z + Math.cos(time * .81 + phase) * 7;
    }
    attributes.needsUpdate = true;
    material.opacity = .57 + Math.sin(time * 1.04) * .13;
  };
}

function caveFrame(parent, art, random) {
  const m = art.mesh;
  for (let i = 0; i < 10; i++) {
    const x = 22 + i * 101, top = 14 + random() * 23;
    const base = group(parent, x, 0, top);
    const trunk = m(base, 'taper', i % 2 ? '#51434b' : '#574941', 0, 29, 0, 30, 88, 43);
    trunk.rotation.z = (i % 2 ? 1 : -1) * .58;
    const bark = m(base, 'stone', '#62534f', 16, 13, 20, 53, 25, 43);
    bark.rotation.y = random() * TAU;
    if (i % 2 === 0) {
      m(parent, 'stone', '#2b333d', x + 13, 5, HEIGHT - 15, 63, 24, 37);
    }
  }
}

function fungi(parent, art, random, room) {
  const glows = [];
  const water = room.terrain.filter(feature => feature.kind === 'deep' || feature.kind === 'shallow');
  for (const feature of water) {
    const { x, y, radius } = feature;
    if (!Number.isFinite(radius)) continue;
    glows.push([x - radius * .21, feature.kind === 'deep' ? -10.7 : -2.73, y, radius * 1.55]);
    glows.push([x + radius * .29, feature.kind === 'deep' ? -10.65 : -2.68, y + radius * .22, radius * .91]);
  }
  const m = art.mesh;
  for (let i = 0; i < 15; i++) {
    const x = 83 + random() * 790, z = i % 2 ? 36 + random() * 15 : 492 + random() * 20;
    const r = 4 + random() * 6, h = 7 + random() * 12;
    m(parent, 'taper', '#87968b', x, h * .46, z, 3.4, h, 3.4);
    m(parent, 'round', i % 4 ? '#7ad3b0' : '#98d5dd', x, h, z, r * 2, r * .82, r * 1.8, 'glow');
    glows.push([x, .19, z, r * 9]);
  }
  groundGlows(parent, art, glows, '#6dfbd3', .39);
}

export function addAtmosphere(parent, art, room, random) {
  const region = room.biome.id;
  if (region === 'whisperwood') {
    const shaftsAt = [[165 + random() * 75, 181], [404 + random() * 110, 301], [717 + random() * 65, 149]];
    shafts(parent, art, shaftsAt);
    groundGlows(parent, art, shaftsAt.map(([x, z]) => [x, .23, z, 108]), '#ccd697', .23);
    for (let i = 0; i < 9; i++) {
      const x = 30 + i * 112 + random() * 21, z = 11 + random() * 23, w = 36 + random() * 30;
      art.mesh(parent, 'taper', '#493b38', x, 35, z, w * .58, 82, w * .52);
      art.mesh(parent, 'stone', i % 2 ? '#3e6148' : '#4f6c4a', x, 75, z, w * 1.85, 40, w * 1.38);
    }
    return motes(parent, art, random, false);
  }
  if (region === 'rootways') {
    caveFrame(parent, art, random);
    fungi(parent, art, random, room);
    return motes(parent, art, random, true);
  }
  if (region === 'marmalade-meadows') {
    const petals = new THREE.InstancedMesh(art.geometry('stone'), art.material('#ffffff'), 120);
    art.retain(petals);
    const pose = new THREE.Object3D();
    const color = new THREE.Color();
    for (let index = 0; index < petals.count; index++) {
      const x = (index % 6) * 169 + 35 + random() * 71, z = index % 2 ? 19 + random() * 29 : 488 + random() * 30;
      pose.position.set(x, 2, z);
      pose.scale.set(5 + random() * 3, 3, 4 + random() * 4);
      pose.rotation.y = random() * TAU;
      pose.updateMatrix();
      petals.setMatrixAt(index, pose.matrix);
      petals.setColorAt(index, color.set(['#efbc82', '#d6a8ae', '#f2dca0'][index % 3]));
    }
    parent.add(petals);
  }
  return () => {};
}
