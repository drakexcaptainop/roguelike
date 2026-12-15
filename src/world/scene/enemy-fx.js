// Hit and death effects per enemy family, and the aura an elite carries.
// A death effect id (`definition.death`) names a style below; an enemy without a known id falls back to its family.
import * as THREE from '#three';
import { group, TAU } from './resources.js';
import { eliteStyle } from '../../presentation/elite-style.js';

// Death styles. `burst` flies out, `rise` drifts up, `fall` drops, `ring` adds an expanding ring.
export const DEATH_ALIAS_IDS = () => Object.keys(ALIAS);
export const DEATH_FX = Object.freeze({
  puff: { colors: ['#e8d8c0', '#bba98f'], count: 14, mode: 'burst', speed: 60 },
  petals: { colors: ['#ffb3c7', '#ffd98a', '#fff1c0'], count: 22, mode: 'fall', speed: 46, lift: 70 },
  marbles: { colors: ['#7fd0ff', '#ff8fb0', '#ffe27a'], count: 16, mode: 'burst', speed: 95, lift: 90 },
  honey: { colors: ['#ffb43c', '#ffd980'], count: 18, mode: 'fall', speed: 38, lift: 60, ring: '#ffb43c' },
  hush: { colors: ['#b7e0c8', '#e7f4ea'], count: 12, mode: 'rise', speed: 22, lift: 50, ring: '#cfe9d8' },
  spores: { colors: ['#b4d86a', '#e0f09a', '#7aa84a'], count: 26, mode: 'rise', speed: 40, lift: 45, ring: '#b4d86a' },
  splinters: { colors: ['#9c7a4e', '#6f8f4a', '#c9a96b'], count: 18, mode: 'burst', speed: 80, lift: 80 },
  bubbles: { colors: ['#9fe6e0', '#d6fbf6', '#5cc2c0'], count: 18, mode: 'rise', speed: 28, lift: 76 },
  chime: { colors: ['#ffd98a', '#fff0c0'], count: 14, mode: 'burst', speed: 70, lift: 40, ring: '#ffd98a' },
  pages: { colors: ['#efe6c0', '#cbbf9b', '#fff7dd'], count: 20, mode: 'fall', speed: 55, lift: 85 },
  ink: { colors: ['#322a4a', '#6a58a8', '#a89be8'], count: 22, mode: 'fall', speed: 52, lift: 60, ring: '#6a58a8' },
  wail: { colors: ['#cdbbe8', '#ffffff'], count: 12, mode: 'rise', speed: 30, lift: 90, ring: '#cdbbe8' },
  dust: { colors: ['#8c8296', '#b8aebf'], count: 16, mode: 'burst', speed: 54, lift: 36 },
  lamp: { colors: ['#ffd98a', '#fff4c8', '#ffb050'], count: 18, mode: 'burst', speed: 66, lift: 70, ring: '#ffd98a' },
  ash: { colors: ['#5a504c', '#8a7e78', '#d9c0a8'], count: 22, mode: 'rise', speed: 36, lift: 56 },
  embers: { colors: ['#ff7a28', '#ffc062', '#ff4a1c'], count: 26, mode: 'burst', speed: 90, lift: 110, ring: '#ff7a28' },
  bone: { colors: ['#e8dcc0', '#bfb393', '#7d7058'], count: 20, mode: 'burst', speed: 78, lift: 80 },
  leaves: { colors: ['#6aa04a', '#a8d070', '#3f6b3a'], count: 20, mode: 'fall', speed: 52, lift: 80 },
  coffin: { colors: ['#5a4338', '#8a6a48', '#8c8296'], count: 18, mode: 'burst', speed: 70, lift: 70 },
  shell: { colors: ['#d9d4c0', '#8a9a90', '#aab68c'], count: 16, mode: 'burst', speed: 74, lift: 70, ring: '#aab68c' }
});

// The effect ids the land rosters use (src/encounters/lands/*.js), each drawn with one of the styles above.
const ALIAS = Object.freeze({
  'ash-puff': 'ash', 'bell-clang': 'chime', 'bone-collapse': 'bone', 'cinder-burst': 'embers', 'coffin-crack': 'coffin',
  confetti: 'petals', 'dirt-burst': 'dust', 'grief-fade': 'wail', 'honey-splat': 'honey', 'ink-splash': 'ink',
  'ink-vanish': 'ink', 'kiln-crack': 'embers', 'lamp-snuff': 'lamp', 'leaf-pop': 'leaves', 'moss-puff': 'hush',
  'page-scatter': 'pages', ripple: 'bubbles', 'seal-break': 'pages', 'shell-crack': 'shell', splinter: 'splinters',
  'spore-pop': 'spores', 'thorn-scatter': 'splinters', 'tide-splash': 'bubbles', 'veil-tear': 'hush',
  'vine-wilt': 'spores', 'whisper-fade': 'hush'
});

// Default effect and hit palette per enemy id, used when the definition names no known effect.
const FAMILY = {
  'hedge-jack': ['petals', ['#7fbf5a', '#c8e68a']], 'pinwheel-pest': ['petals', ['#ff9fc0', '#ffe27a']],
  'honeycap-brute': ['honey', ['#ffb43c', '#fff0a0']], 'marble-slinger': ['marbles', ['#7fd0ff', '#ffe27a']],
  hushling: ['hush', ['#cfe9d8', '#ffffff']], 'thorn-listener': ['splinters', ['#6f8f4a', '#c9a96b']],
  'veil-stalker': ['hush', ['#b7e0c8', '#e7f4ea']], 'moss-choir': ['hush', ['#9fd49a', '#e0f5d8']],
  'burrow-grub': ['dust', ['#a8794a', '#d8b98a']], 'spore-puffer': ['spores', ['#b4d86a', '#e0f09a']],
  'knot-warden': ['splinters', ['#9c7a4e', '#c9a96b']], rootweaver: ['splinters', ['#6f8f4a', '#9fd06a']],
  'tide-mourner': ['bubbles', ['#7fb8c9', '#d6fbf6']], 'marsh-diver': ['bubbles', ['#4ab696', '#adf3cc']],
  'bell-hand': ['chime', ['#ffd98a', '#fff0c0']], 'barnacle-knight': ['bubbles', ['#aab68c', '#d6fbf6']],
  'page-moth': ['pages', ['#efe6c0', '#cbbf9b']], binder: ['pages', ['#b59a6a', '#efe6c0']],
  'index-wraith': ['ink', ['#a89be8', '#d9d0ff']], 'ink-scribe': ['ink', ['#6a58a8', '#a89be8']],
  weeper: ['wail', ['#cdbbe8', '#ffffff']], 'hearse-bearer': ['dust', ['#8c8296', '#b98a46']],
  'grave-hound': ['dust', ['#a79a9a', '#ccbcad']], lamplighter: ['lamp', ['#ffd98a', '#fff4c8']],
  'ash-crawler': ['ash', ['#ff9a4a', '#d9c0a8']], 'kiln-thrall': ['embers', ['#ff8f5a', '#ffc062']],
  'cinder-sentinel': ['embers', ['#ff7a28', '#ffc062']], 'bone-furnace': ['bone', ['#e8dcc0', '#ff9a4a']]
};

export function deathFxFor(definition) {
  if (Object.hasOwn(DEATH_FX, definition?.death)) return definition.death;
  if (Object.hasOwn(ALIAS, definition?.death)) return ALIAS[definition.death];
  return FAMILY[definition?.id]?.[0] ?? 'puff';
}

export function hitColorsFor(definition) {
  return FAMILY[definition?.id]?.[1] ?? ['#ffe3a5', '#ffffff'];
}

const MAX = 260;

export function enemyFx(parent, art) {
  const geometry = art.retain(new THREE.BufferGeometry());
  const positions = new Float32Array(MAX * 3);
  const colors = new Float32Array(MAX * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  const points = new THREE.Points(geometry, art.retain(new THREE.PointsMaterial({
    size: 5.5, vertexColors: true, transparent: true, opacity: .95, depthWrite: false })));
  points.frustumCulled = false;
  parent.add(points);
  const ringGeometry = art.retain(new THREE.RingGeometry(.88, 1, 40).rotateX(-Math.PI / 2));
  const rings = [];
  const items = [];
  let serial = 0;

  function ring(x, y, color, time, size) {
    if (rings.length >= 6) return;
    const material = art.retain(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .7,
      depthWrite: false, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(ringGeometry, material);
    mesh.position.set(x, 1.3, y);
    parent.add(mesh);
    rings.push({ mesh, material, born: time, size });
  }

  function spawn(x, y, palette, count, mode, speed, lift, time, reduced, height = 12) {
    const total = reduced ? Math.min(4, count) : count;
    for (let i = 0; i < total && items.length < MAX; i++) {
      const angle = (i / total) * TAU + serial * 2.399;
      const fast = speed * (.55 + (i % 5) * .22);
      const up = mode === 'fall' ? lift * .35 : mode === 'rise' ? lift * (.4 + (i % 4) * .2) : lift * (.5 + (i % 3) * .3);
      items.push({ x, z: y, h: height + (i % 4) * 4, vx: Math.cos(angle) * fast * (mode === 'rise' ? .35 : 1),
        vz: Math.sin(angle) * fast * (mode === 'rise' ? .35 : 1), vy: up,
        g: mode === 'rise' ? -12 : mode === 'fall' ? 150 : 240, time, life: .35 + (i % 5) * .08 + (mode === 'rise' ? .35 : 0),
        color: new THREE.Color(palette[i % palette.length]) });
    }
    serial++;
  }

  return {
    hit(actor, time, reduced) {
      const colors = hitColorsFor(actor.definition);
      spawn(actor.x, actor.y, colors, 5, 'burst', 70, 55, time, reduced, (actor.radius ?? 16) * 1.2);
    },
    death(actor, time, reduced) {
      const style = DEATH_FX[deathFxFor(actor.definition)];
      spawn(actor.x, actor.y, style.colors, style.count, style.mode, style.speed, style.lift ?? 60, time, reduced,
        (actor.radius ?? 16) * 1.1);
      if (style.ring && !reduced) ring(actor.x, actor.y, style.ring, time, (actor.radius ?? 16) * 4);
    },
    update(time) {
      let index = 0;
      for (const item of items) {
        const age = time - item.time;
        if (age >= item.life) continue;
        const fade = 1 - age / item.life;
        positions.set([item.x + item.vx * age, Math.max(1, item.h + item.vy * age - item.g * age * age / 2),
          item.z + item.vz * age], index * 3);
        colors.set([item.color.r * fade, item.color.g * fade, item.color.b * fade], index * 3);
        items[index++] = item;
      }
      items.length = index;
      geometry.setDrawRange(0, index);
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
      for (let i = rings.length - 1; i >= 0; i--) {
        const entry = rings[i];
        const age = (time - entry.born) / .5;
        if (age >= 1) {
          entry.mesh.removeFromParent();
          entry.material.dispose();
          rings.splice(i, 1);
          continue;
        }
        entry.mesh.scale.setScalar(4 + entry.size * age);
        entry.material.opacity = .7 * (1 - age);
      }
    }
  };
}

// Elite aura: a ground ring in the affix colour over a dark rim (so it reads on bright grass and dark stone alike), plus an
// accent per kind: plates (ironbound), runes (inkwarded), spikes (vengeful, red and long while enraged), a dome (shielded:
// only while the ward holds; mirror: a bright glassy one), sparks (volatile, summoner) or a speed trail (fleet, hunter).
export function eliteAura(parent, art) {
  const root = group(parent);
  const owned = [];
  const keep = resource => { owned.push(resource); return art.retain(resource); };
  const ringGeometry = keep(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2));
  const ringMaterial = keep(new THREE.MeshBasicMaterial({ color: '#ffd085', transparent: true, opacity: .75,
    depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide }));
  const rimMaterial = keep(new THREE.MeshBasicMaterial({ color: '#140b10', transparent: true, opacity: .5,
    depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide }));
  const rim = new THREE.Mesh(ringGeometry, rimMaterial);
  rim.position.y = .85;
  rim.renderOrder = 9;
  root.add(rim);
  const base = new THREE.Mesh(ringGeometry, ringMaterial);
  base.position.y = .9;
  base.renderOrder = 10;
  root.add(base);
  const domeMaterial = keep(new THREE.MeshBasicMaterial({ color: '#8fd0ff', transparent: true, opacity: .16,
    depthWrite: false, side: THREE.DoubleSide }));
  const dome = new THREE.Mesh(art.geometry('round'), domeMaterial);
  root.add(dome);
  const motes = Array.from({ length: 5 }, () => art.mesh(root, 'jewel', '#ffd085', 0, 0, 0, 3, 4, 3, 'glow'));
  const plates = Array.from({ length: 6 }, () => art.mesh(root, 'box', '#c3ccd8', 0, 0, 0, 7, 9, 3, 'glow'));
  const runes = Array.from({ length: 3 }, () => art.mesh(root, 'jewel', '#8f7cf0', 0, 0, 0, 5, 8, 5, 'glow'));
  const spikes = Array.from({ length: 8 }, () => art.mesh(root, 'spike', '#ff5a6a', 0, 0, 0, 4, 10, 4, 'glow'));
  const accents = [motes, plates, runes, spikes];
  let lastColor;
  return {
    root,
    dispose() {
      root.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
    update(actor, affix, time, reduced, height, now = 0) {
      const style = eliteStyle(affix);
      if (style.color !== lastColor) {
        lastColor = style.color;
        ringMaterial.color.set(style.color);
        domeMaterial.color.set(style.color);
        for (const list of accents) for (const piece of list) piece.material = art.material(style.color, 'glow');
      }
      const r = actor.radius ?? 16;
      root.position.set(actor.x, 0, actor.y);
      const pulse = reduced ? 0 : Math.sin(time * 3.2) * .06;
      const enraged = style.aura === 'spikes' && actor.enragedUntil > now;
      base.scale.setScalar(r * (1.45 + pulse + (enraged ? .2 : 0)));
      rim.scale.setScalar(r * (1.5 + pulse + (enraged ? .2 : 0)) + 1.6);
      ringMaterial.opacity = .7 + (reduced ? 0 : Math.sin(time * (enraged ? 9 : 3.2)) * .15);
      // A ward is a dome while it holds; shielded elites show it only then. Mirror keeps its glassy dome.
      const warded = style.aura !== 'dome' || affix?.id !== 'shielded' ||
        [...(actor.statuses?.values() ?? [])].some(effect => effect.definition?.absorbsDamage);
      dome.visible = style.aura === 'dome' && warded;
      if (dome.visible) {
        dome.position.y = height * .45;
        dome.scale.set(r * 2.7, height * 1.1, r * 2.7);
        domeMaterial.opacity = affix?.id === 'mirror' ? .24 : .16;
      }
      for (const [i, mote] of motes.entries()) {
        const spark = style.aura === 'sparks', trail = style.aura === 'trail';
        mote.visible = spark || trail;
        if (!mote.visible) continue;
        const a = i * TAU / motes.length + (reduced ? 0 : time * (spark ? 1.6 : 0));
        const d = trail ? r * (1.1 + i * .45) : r * 1.3;
        const back = trail ? (actor.aim ?? 0) + Math.PI : a;
        mote.position.set(Math.cos(back) * d, trail ? 6 + i : 8 + ((i * 7 + (reduced ? 0 : time * 24)) % height) * .8, Math.sin(back) * d);
        mote.scale.setScalar(trail ? Math.max(1.5, 4 - i * .6) : 3);
      }
      for (const [i, plate] of plates.entries()) {
        plate.visible = style.aura === 'plates';
        if (!plate.visible) continue;
        const a = i * TAU / plates.length + (reduced ? 0 : time * .5);
        plate.position.set(Math.cos(a) * r * 1.45, 11, Math.sin(a) * r * 1.45);
        plate.rotation.y = -a;
      }
      for (const [i, rune] of runes.entries()) {
        rune.visible = style.aura === 'runes';
        if (!rune.visible) continue;
        const a = i * TAU / runes.length - (reduced ? 0 : time * 1.1);
        rune.position.set(Math.cos(a) * r * 1.5, height * .6 + (reduced ? 0 : Math.sin(time * 2 + i) * 3), Math.sin(a) * r * 1.5);
        rune.rotation.y = a * 2;
      }
      for (const [i, spike] of spikes.entries()) {
        spike.visible = style.aura === 'spikes';
        if (!spike.visible) continue;
        const a = i * TAU / spikes.length;
        const grow = enraged ? 1.8 : 1;
        spike.scale.set(4, 10 * grow, 4);
        spike.position.set(Math.cos(a) * r * 1.5, 5 * grow, Math.sin(a) * r * 1.5);
        spike.rotation.z = Math.cos(a) * -1.2;
        spike.rotation.x = Math.sin(a) * 1.2;
      }
    }
  };
}
