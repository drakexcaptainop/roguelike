// Boss fight visuals: the arena features a boss raises, and the cues that say what it is doing.
import { featureBounds } from '../../engine/geometry.js';
import { randomSource } from '../../engine/math.js';
import { groundEffect } from './effects.js';
import { group, TAU } from './resources.js';

const clamp = value => Math.max(0, Math.min(1, value));

// Fill and edge colour of each look's footprint.
const looks = {
  jam: { fill: '#c8486b', alpha: .72 },
  'root-wall': { fill: '#3b2a22', alpha: .8 },
  rubble: { fill: '#5d5a5c', alpha: .5 },
  pit: { fill: '#07060b', alpha: .94 },
  spikes: { fill: '#4a2f3a', alpha: .55 },
  flood: { fill: '#1b9bb4', alpha: .6 },
  'shelf-wall': { fill: '#2b211c', alpha: .8 },
  ink: { fill: '#0d0a1c', alpha: .9 },
  'kiln-vent': { fill: '#ff5a1f', alpha: .5 },
  'bell-ring': { fill: '#d6a64f', alpha: .36 }
};

export const bossHeight = enemy => 46 * (enemy.radius ?? 30) / 21 + 8;

// The exact outline the rules use: a circle, or a rectangle drawn as a lane along +x.
function outline(feature) {
  if ('radius' in feature) return { shape: 'circle', x: feature.x, y: feature.y, radius: feature.radius };
  const { left, right, top, bottom } = featureBounds(feature);
  return { shape: 'line', x: left, y: (top + bottom) / 2, angle: 0, length: right - left, width: bottom - top };
}

// Evenly spread spots whose pieces (of the given half size) stay inside the footprint.
function spots(feature, spacing, half, random) {
  const { left, right, top, bottom } = featureBounds(feature);
  const columns = Math.max(1, Math.round((right - left) / spacing));
  const rows = Math.max(1, Math.round((bottom - top) / spacing));
  const found = [];
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      let x = left + (column + .5 + (random() - .5) * .5) * (right - left) / columns;
      let z = top + (row + .5 + (random() - .5) * .5) * (bottom - top) / rows;
      x = Math.max(left + half, Math.min(right - half, x));
      z = Math.max(top + half, Math.min(bottom - half, z));
      if ('radius' in feature && Math.hypot(x - feature.x, z - feature.y) > feature.radius - half) continue;
      found.push({ x, z, turn: random() * TAU, size: .7 + random() * .6 });
    }
  }
  if (!found.length) found.push({ x: (left + right) / 2, z: (top + bottom) / 2, turn: 0, size: 1 });
  return found;
}

function dress(node, art, feature, random) {
  const m = art.mesh;
  const { left, right, top, bottom } = featureBounds(feature);
  const small = Math.min(right - left, bottom - top);
  if (feature.look === 'jam') {
    for (const { x, z, size } of spots(feature, 30, Math.min(11, small / 2), random)) {
      const r = Math.min(small, 16 * size);
      m(node, 'round', '#e0607c', x, 1, z, r, 4 + size * 2, r);
      m(node, 'round', '#ffd3c4', x - r * .18, 3.4 + size, z - r * .15, r * .22, 1.6, r * .2, 'glow');
    }
  } else if (feature.look === 'root-wall') {
    const half = Math.min(10, small / 2);
    for (const [i, { x, z, turn, size }] of spots(feature, 17, half, random).entries()) {
      const height = 17 + size * 11;
      const stem = m(node, 'taper', i % 3 ? '#76513a' : '#56392d', x, height * .46, z, half * 1.7, height, half * 1.7);
      stem.rotation.set(Math.sin(turn) * .16, turn, Math.cos(turn) * .16);
      m(node, i % 4 ? 'stone' : 'spike', i % 4 ? '#8a6744' : '#d3b98a', x, height * .9, z, half * 1.3, half * 1.1, half * 1.3);
    }
  } else if (feature.look === 'rubble') {
    for (const [i, { x, z, turn, size }] of spots(feature, 21, Math.min(11, small / 2), random).entries()) {
      const r = Math.min(small, 19 * size);
      m(node, 'stone', ['#8d8684', '#6f686d', '#a2988c'][i % 3], x, r * .26, z, r, r * .66, r * .85)
        .rotation.set(turn * .2, turn, turn * .11);
    }
  } else if (feature.look === 'pit') {
    // A broken lip just inside the edge, with nothing in the middle: the floor is gone.
    const round = 'radius' in feature;
    const around = round ? TAU * feature.radius : 2 * (right - left + bottom - top);
    const count = Math.max(8, Math.min(60, Math.round(around / 17)));
    for (let i = 0; i < count; i++) {
      let u = i / count * around, x, z;
      if (round) {
        x = feature.x + Math.cos(u / feature.radius) * (feature.radius - 4);
        z = feature.y + Math.sin(u / feature.radius) * (feature.radius - 4);
      } else {
        const w = right - left, d = bottom - top;
        if (u < w) { x = left + u; z = top + 4; }
        else if ((u -= w) < d) { x = right - 4; z = top + u; }
        else if ((u -= d) < w) { x = right - u; z = bottom - 4; }
        else { x = left + 4; z = bottom - (u - w); }
        x = Math.max(left + 4, Math.min(right - 4, x));
        z = Math.max(top + 4, Math.min(bottom - 4, z));
      }
      const r = 6 + random() * 3;
      m(node, 'stone', i % 2 ? '#8a7866' : '#655a54', x, 1.4, z, r, 4.5, r).rotation.y = random() * TAU;
    }
  } else if (feature.look === 'flood') {
    for (const [i, { x, z, size }] of spots(feature, 34, Math.min(13, small / 2), random).entries()) {
      const r = Math.min(small, 22 * size);
      m(node, 'disc', i % 2 ? '#49c9cf' : '#2eaec2', x, 1.1 + i % 3 * .1, z, r, 1, r * .6);
      m(node, 'round', '#d8fbf4', x + r * .12, 2.4, z, r * .5, 1.6, 3, 'glow');
      if (i % 3 === 0) m(node, 'spike', '#8fe6e0', x - r * .2, 5, z, 8, 9 * size, 6);
    }
  } else if (feature.look === 'shelf-wall') {
    const half = Math.min(10, small / 2);
    for (const [i, { x, z, size }] of spots(feature, 19, half, random).entries()) {
      const height = 26 + size * 7;
      m(node, 'box', '#4c382b', x, height / 2, z, half * 1.9, height, half * 1.5);
      for (const y of [.3, .66, 1]) m(node, 'box', '#8a6a4a', x, height * y, z, half * 2, 2.2, half * 1.7);
      for (let book = 0; book < 3; book++) {
        m(node, 'box', ['#8d554c', '#57807b', '#a58c55', '#6e6490'][(i + book) % 4],
          x + (book - 1) * half * .55, height * .48, z + half * .7, half * .42, height * .26, 3);
      }
    }
  } else if (feature.look === 'ink') {
    for (const [i, { x, z, turn, size }] of spots(feature, 24, Math.min(11, small / 2), random).entries()) {
      const r = Math.min(small, 21 * size);
      m(node, 'round', i % 3 ? '#181230' : '#2a1d4d', x, 1, z, r, 3 + size * 2, r * .8).rotation.y = turn;
      m(node, 'round', '#9d8ce0', x - r * .2, 3 + size, z - r * .12, r * .18, 1.2, r * .12, 'glow');
      if (i % 4 === 0) m(node, 'box', '#d8d0b4', x + r * .2, 3.2, z + r * .1, 6, .5, 8).rotation.y = turn * 2;
    }
  } else if (feature.look === 'kiln-vent') {
    // Iron grates with a slot of fire; the telegraph is drawn by the floor effect, so these stay flat.
    for (const [i, { x, z, size }] of spots(feature, 30, Math.min(12, small / 2), random).entries()) {
      const r = Math.min(small, 20 * size);
      m(node, 'disc', '#1a0e0b', x, .9, z, r, 1, r * .7);
      m(node, 'box', '#ff7a28', x, 1.5, z, r * .8, .5, r * .12, 'glow');
      m(node, 'box', '#ffc062', x, 1.6, z, r * .5, .4, r * .07, 'glow');
      for (const side of [-1, 1]) m(node, 'box', '#3b2823', x, 1.8, z + side * r * .22, r * .86, 1.2, 1.6);
    }
  } else if (feature.look === 'bell-ring') {
    // Small bronze bells hung around the rim of the ring, low enough to read over.
    const round = 'radius' in feature;
    const around = round ? TAU * feature.radius : 2 * (right - left + bottom - top);
    const count = Math.max(6, Math.min(32, Math.round(around / 34)));
    for (let i = 0; i < count; i++) {
      let x, z;
      if (round) {
        x = feature.x + Math.cos(i / count * TAU) * (feature.radius - 5);
        z = feature.y + Math.sin(i / count * TAU) * (feature.radius - 5);
      } else {
        const u = i / count * around, w = right - left, d = bottom - top;
        if (u < w) { x = left + u; z = top + 5; }
        else if (u < w + d) { x = right - 5; z = top + u - w; }
        else if (u < 2 * w + d) { x = right - (u - w - d); z = bottom - 5; }
        else { x = left + 5; z = bottom - (u - 2 * w - d); }
      }
      m(node, 'taper', i % 2 ? '#b98a46' : '#a07838', x, 5, z, 9, 10, 9);
      m(node, 'column', '#8f6a32', x, .8, z, 10, 1.6, 10);
      m(node, 'jewel', '#e8c47c', x, 10.5, z, 3, 3, 3, 'glow');
    }
  } else {
    for (const [i, { x, z, size }] of spots(feature, 18, Math.min(6, small / 2), random).entries()) {
      m(node, 'spike', i % 3 ? '#d8d2b8' : '#e98d78', x, 8 * size, z, 9, 17 * size, 9);
      m(node, 'column', '#2e2430', x, .8, z, 11, 1.6, 11);
    }
  }
}

function seed(text) {
  let value = 7;
  for (const letter of String(text)) value = (value * 31 + letter.charCodeAt(0)) % 2147483647;
  return value;
}

// Builds and removes the room's arena features as room.arenaVersion moves.
export function arenaFeatures(parent, art, room) {
  const built = new Map();
  let version;
  const keyOf = feature => feature.id + '|' + feature.look;

  function build(feature, time) {
    const look = looks[feature.look];
    const floor = groundEffect(parent, art, outline(feature), look.fill);
    floor.update(outline(feature), look.alpha, .5);
    const node = group(parent);
    dress(node, art, feature, randomSource(seed(keyOf(feature))));
    node.traverse(part => {
      if (!part.isMesh) return;
      part.receiveShadow = true;
      part.castShadow = feature.look === 'root-wall' || feature.look === 'shelf-wall';
    });
    return { floor, node, born: time, feature };
  }

  function drop(item) {
    item.floor.dispose();
    item.node.removeFromParent();
  }

  return {
    get size() { return built.size; },
    update(time, actors, reduced) {
      const features = (room.terrain ?? []).filter(feature => feature.arena && looks[feature.look]);
      // Count and version together, so a missed version bump still shows what appeared or left.
      const next = (room.arenaVersion ?? 0) + ':' + features.length;
      if (next !== version) {
        version = next;
        const live = new Map(features.map(feature => [keyOf(feature), feature]));
        for (const [key, item] of built) if (live.get(key) !== item.feature) {
          drop(item);
          built.delete(key);
        }
        for (const [key, feature] of live) if (!built.has(key)) built.set(key, build(feature, time));
      }
      for (const { node, feature, born } of built.values()) {
        const rise = reduced ? 1 : clamp(.15 + (time - born) / .35);
        let height = rise;
        if (['root-wall', 'spikes', 'shelf-wall'].includes(feature.look)) {
          const { left, right, top, bottom } = featureBounds(feature);
          // Sink the pieces while someone stands just behind them.
          if (actors.some(actor => actor.x > left - actor.radius && actor.x < right + actor.radius &&
            actor.y < top && actor.y > top - 70)) height = rise * .45;
        }
        node.scale.y = height;
      }
    }
  };
}

const marks = { healing: '✚', spamming: '⟳', range: '➶', story: '❀' };

// "It noticed you", the stuck-open marker and the phase beat.
export function bossCues(parent, art) {
  const notices = new Map();
  const rings = [];
  const stars = new Map();

  function ring(x, y, radius, color, time) {
    const effect = groundEffect(parent, art, { shape: 'circle', radius, innerRadius: radius * .86 }, color);
    rings.push({ effect, x, y, born: time });
  }

  return {
    emit(event, time) {
      const { kind, boss } = event;
      if (kind !== 'bossRead' && kind !== 'bossPhase' && kind !== 'bossOpen') return false;
      if (!boss) return true;
      const radius = boss.radius ?? 30;
      if (kind === 'bossRead') {
        notices.set(boss, { label: event.label, habit: event.habit, born: time, life: event.habit === 'story' ? 3.4 : 2 });
        ring(boss.x, boss.y, radius * 2.1, event.habit === 'story' ? '#ffd7e4' : '#fff07a', time);
      } else if (kind === 'bossPhase') {
        notices.set(boss, { label: 'Phase ' + ((event.phase ?? 0) + 1), phase: true, born: time, life: 1.6 });
        for (const scale of [2, 3.2]) ring(boss.x, boss.y, radius * scale, boss.definition?.color ?? '#ffb986', time);
      } else ring(boss.x, boss.y, radius * 1.6, '#fff36b', time);
      return true;
    },
    update(game, time, reduced, label) {
      for (let i = rings.length - 1; i >= 0; i--) {
        const { effect, x, y, born } = rings[i];
        const age = (time - born) / .6;
        if (age >= 1) {
          effect.dispose();
          rings.splice(i, 1);
          continue;
        }
        effect.update({ x, y }, .65 * (1 - age), 1.3);
        const scale = reduced ? 1 : .45 + age * .85;
        effect.node.scale.set(scale, 1, scale);
      }
      const enemies = game.room?.enemies ?? [];
      for (const [boss, notice] of notices) {
        const age = time - notice.born;
        if (age >= notice.life || boss.hp <= 0 || !enemies.includes(boss)) {
          notices.delete(boss);
          continue;
        }
        const text = notice.phase ? notice.label : (marks[notice.habit] ?? '!') + '  ' + (notice.label ?? '!');
        const pop = reduced ? 0 : Math.max(0, .18 - age) * 90;
        label(boss.x, boss.y, bossHeight(boss) + 24 + pop, text,
          notice.phase ? '#ffd0a8' : notice.habit === 'story' ? '#ffe1ec' : '#fff6a8', notice.phase ? 'phase' : 'notice');
      }
      const open = new Set(enemies.filter(enemy => enemy.hp > 0 && !enemy.untargetable && game.time < enemy.openUntil));
      for (const [boss, node] of stars) if (!open.has(boss)) {
        node.removeFromParent();
        stars.delete(boss);
      }
      for (const boss of open) {
        let node = stars.get(boss);
        if (!node) {
          node = group(parent);
          node.name = 'boss open';
          for (let i = 0; i < 4; i++) art.mesh(node, 'jewel', '#fff36b', 0, 0, 0, 11, 14, 11, 'glow');
          stars.set(boss, node);
        }
        const height = bossHeight(boss) - 6;
        node.position.set(boss.x, height, boss.y);
        const orbit = (boss.radius ?? 30) * .85;
        for (const [i, star] of node.children.entries()) {
          const angle = i * TAU / node.children.length + (reduced ? .4 : time * 4);
          star.position.set(Math.cos(angle) * orbit, reduced ? 0 : Math.sin(time * 6 + i * 2) * 3, Math.sin(angle) * orbit * .7);
          star.rotation.y = angle;
        }
        label(boss.x, boss.y, height + 18, 'OPEN', '#fff36b', 'open');
      }
    }
  };
}
