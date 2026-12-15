// Shared telegraph styles for the enemy overhaul. Every warning is a visible shape whose colour tells the damage type,
// whose size is the real danger zone, and which carries a fill that shows how long is left.
//
// Styles (contract in docs/design/world/17-enemy-overhaul.md): cone, lane, ring, glyph, puddle, trail, arc, line (pull).
// The engine hands the scene hazards with `shape` of 'line', 'cone' or 'circle'. A hazard may also carry `style`
// (one of the names above) to pick the decoration. Without `style` the geometry decides: line → lane, cone → cone,
// circle → ring (or puddle when it has no `delay`, so it is a lasting zone).
import * as THREE from '#three';
import { groundEffect } from './effects.js';

export const TELEGRAPH_STYLES = Object.freeze(['cone', 'lane', 'ring', 'glyph', 'puddle', 'trail', 'arc', 'line']);
export const TELEGRAPH_COLOR = Object.freeze({ PHYSICAL: '#ff9c7d', MAGICAL: '#c2a0ff', PURE: '#fff0a4' });
const PUDDLE_DEFAULT = '#e8b04a';

// Which engine geometry each style is drawn with.
const GEOMETRY = { cone: 'cone', lane: 'line', ring: 'circle', glyph: 'circle', puddle: 'circle', trail: 'line',
  arc: 'sweep', line: 'line' };

export function styleOf(hazard) {
  // A lasting trail zone is a ground circle: draw it as scattered embers, like a puddle.
  if (hazard.style === 'trail' && hazard.shape === 'circle') return 'puddle';
  if (TELEGRAPH_STYLES.includes(hazard.style)) return hazard.style;
  if (TELEGRAPH_STYLES.includes(hazard.shape) && hazard.shape !== 'line') return hazard.shape;
  if (hazard.shape === 'cone') return 'cone';
  if (hazard.shape === 'line') return 'lane';
  if (hazard.shape === 'sweep' || hazard.shape === 'guard') return 'arc';
  return 'delay' in hazard ? 'ring' : 'puddle';
}

// The engine footprint for a hazard of any style. New style names resolve to the geometry drawn for them.
export function footprintOf(hazard) {
  const style = styleOf(hazard);
  // The engine's danger zone is always drawn whole: an arc on a cone keeps the cone and marks its rim.
  const shape = style === 'arc' && hazard.shape === 'cone' ? 'cone' : GEOMETRY[style];
  if (shape === 'sweep') {
    const radius = hazard.radius ?? hazard.length ?? 60;
    return { ...hazard, shape: 'sweep', radius, innerRadius: hazard.innerRadius ?? Math.max(0, radius - 16),
      spread: hazard.spread ?? .98 };
  }
  if (shape === 'cone') return { ...hazard, shape, length: hazard.length ?? hazard.radius, spread: hazard.spread ?? .75 };
  if (shape === 'line') return { ...hazard, shape, width: hazard.width ?? 20, length: hazard.length ?? hazard.radius ?? 80 };
  return { ...hazard, shape };
}

export function telegraphColor(hazard, hostile) {
  if (hazard.color) return hazard.color;
  if (!hostile) return '#a9e8f8';
  if (styleOf(hazard) === 'puddle') return PUDDLE_DEFAULT;
  return TELEGRAPH_COLOR[hazard.type] ?? '#ffa17f';
}

const clamp = value => Math.max(0, Math.min(1, value));

function chevron() {
  const shape = new THREE.Shape();
  shape.moveTo(6, 0);
  shape.lineTo(-3, 6);
  shape.lineTo(-1, 0);
  shape.lineTo(-3, -6);
  shape.closePath();
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
}

// Wraps a ground effect with the decoration of its style. Same interface as `groundEffect`.
export function styledEffect(parent, art, hazard, color) {
  const style = styleOf(hazard);
  const foot = footprintOf(hazard);
  const base = groundEffect(parent, art, foot, color);
  const timed = 'delay' in hazard;
  const parts = [];
  const owned = [];
  const keep = resource => { owned.push(resource); return art.retain(resource); };
  const material = (opacity = .8) => keep(new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
  const add = (geometry, mat, order = 1) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.renderOrder = base.node.renderOrder + order;
    base.node.add(mesh);
    parts.push({ mesh, mat });
    return mesh;
  };
  const flat = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const disc = keep(new THREE.CircleGeometry(.5, 24).rotateX(Math.PI / 2));
  const markers = [];
  let fill, fillMaterial, fillKind;

  // A fill that grows to the full danger zone as the strike approaches. Rings keep their safe centre unchanged.
  if (timed && (style === 'cone' || style === 'lane' || style === 'line' || style === 'trail' || (style === 'arc' && foot.shape === 'cone'))) {
    fillKind = foot.shape === 'cone' ? 'cone' : 'lane';
    const unit = foot.shape === 'cone' ? { ...foot, length: 1 } : { shape: 'line', length: 1, width: foot.width };
    const geometry = keep(new THREE.ShapeGeometry(
      fillKind === 'cone' ? coneUnit(foot.spread) : laneUnit(unit)).rotateX(Math.PI / 2));
    fillMaterial = material(.4);
    fill = add(geometry, fillMaterial);
  }
  if (style === 'lane' || style === 'line' || style === 'trail') {
    const chev = keep(chevron());
    const count = Math.max(2, Math.min(9, Math.round(foot.length / 34)));
    for (let i = 0; i < count; i++) {
      const mat = material(.7);
      const mesh = add(style === 'trail' ? flat : chev, mat);
      if (style === 'trail') mesh.scale.set(7, 1, Math.min(10, foot.width * .45));
      if (style === 'line') mesh.rotation.y = Math.PI;
      markers.push({ mesh, i, count });
    }
  } else if (style === 'cone') {
    for (const side of [-1, 1]) {
      const mesh = add(flat, material(.95));
      mesh.scale.set(foot.length, 1, 1.8);
      mesh.position.set(Math.cos(foot.spread * side) * foot.length / 2, .02, Math.sin(foot.spread * side) * foot.length / 2);
      mesh.rotation.y = -foot.spread * side;
    }
  } else if (style === 'glyph') {
    const side = (foot.radius ?? 30) * 1.55;
    const tile = add(flat, material(.28));
    tile.scale.set(side, 1, side);
    tile.rotation.y = Math.PI / 4;
    for (const angle of [0, Math.PI / 2]) {
      const bar = add(flat, material(.85));
      bar.scale.set((foot.radius ?? 30) * 1.7, 1, 2.2);
      bar.rotation.y = angle + Math.PI / 4;
    }
    const core = add(disc, material(.9));
    core.scale.setScalar(Math.max(5, (foot.radius ?? 30) * .22));
    markers.push({ mesh: core, i: 0, count: 1 });
  } else if (style === 'puddle') {
    const r = foot.radius ?? 30;
    for (let i = 0; i < 7; i++) {
      const mesh = add(disc, material(.5));
      const a = i * 2.399, d = r * (.18 + (i % 4) * .17);
      mesh.position.set(Math.cos(a) * d, .03, Math.sin(a) * d);
      mesh.scale.setScalar(Math.max(3, r * (.1 + (i % 3) * .05)));
      markers.push({ mesh, i, count: 7 });
    }
  } else if (style === 'arc') {
    const outer = foot.shape === 'cone' ? foot.length : foot.radius;
    const inner = foot.shape === 'cone' ? foot.length * .8 : foot.innerRadius;
    for (const side of [-1, 1]) {
      const mesh = add(flat, material(.95));
      const mid = (outer + inner) / 2;
      mesh.scale.set(outer - inner, 1, 3);
      mesh.position.set(Math.cos(foot.spread * side) * mid, .02, Math.sin(foot.spread * side) * mid);
      mesh.rotation.y = -foot.spread * side;
    }
    if (foot.shape === 'cone') {
      // A bright band along the rim, so the curve of the swing reads at a glance.
      const rim = add(keep(new THREE.RingGeometry(.9, 1, 28, 1, -foot.spread, foot.spread * 2).rotateX(Math.PI / 2)), material(.8));
      rim.scale.setScalar(outer);
    }
  } else if (style === 'ring' && timed && (foot.innerRadius ?? 0) === 0) {
    // Solid blasts get a contracting outline so the moment of impact reads without a number.
    const geometry = keep(new THREE.RingGeometry(.94, 1, 40).rotateX(Math.PI / 2));
    const mesh = add(geometry, material(.9));
    mesh.scale.setScalar(foot.radius ?? 30);
    markers.push({ mesh, i: 0, count: 1, pulse: true });
  }

  return {
    node: base.node,
    update(geometry, alpha, height) {
      base.update(geometry, alpha, height);
      const progress = timed ? clamp(1 - geometry.remaining / (geometry.delay || 1)) : 1;
      const flash = timed && geometry.remaining < .14 ? 1 : 0;
      const fade = timed || !Number.isFinite(geometry.remaining) ? 1 : clamp(geometry.remaining / .7);
      const time = performance.now() / 1000;
      if (fill) {
        if (fillKind === 'cone') fill.scale.set(foot.length * progress, 1, foot.length * progress);
        else fill.scale.set(foot.length * progress, 1, 1);
        fillMaterial.opacity = (.3 + progress * .25 + flash * .25) * fade;
      }
      for (const { mesh, i, count, pulse } of markers) {
        const mat = mesh.material;
        if (style === 'lane' || style === 'line') {
          const phase = (i / count + (style === 'line' ? -1 : 1) * time * .9) % 1;
          const u = (phase + 1) % 1;
          mesh.position.set(foot.length * u, .02, 0);
          mat.opacity = .25 + Math.sin(u * Math.PI) * .6;
        } else if (style === 'trail') {
          mesh.position.set(foot.length * (i + .5) / count, .02, 0);
          mat.opacity = (.4 + .35 * Math.sin(time * 6 + i)) * fade;
        } else if (style === 'glyph') {
          mesh.scale.setScalar(Math.max(4, (foot.radius ?? 30) * (.16 + progress * .26)));
          mat.opacity = flash ? 1 : .6 + .3 * Math.sin(time * (8 + progress * 22));
        } else if (style === 'puddle') {
          mesh.position.y = .03 + Math.abs(Math.sin(time * 1.6 + i * 1.3)) * 1.6;
          mat.opacity = (.28 + .22 * Math.sin(time * 2 + i)) * fade;
        } else if (pulse) {
          const scale = (foot.radius ?? 30) * (1 - progress * .94 + .06);
          mesh.scale.setScalar(Math.max(2, scale));
        }
      }
      for (const { mat } of parts) if (mat.color) mat.color.set(flash ? '#ffffff' : color);
    },
    dispose() {
      base.dispose();
      for (const { mesh } of parts) mesh.removeFromParent();
      for (const resource of owned) resource.dispose();
    }
  };
}

function coneUnit(spread) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.absarc(0, 0, 1, -spread, spread, false);
  shape.closePath();
  return shape;
}

function laneUnit({ width }) {
  const half = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -half);
  shape.lineTo(1, -half);
  shape.lineTo(1, half);
  shape.lineTo(0, half);
  shape.closePath();
  return shape;
}

// Dev and test helper: draws one hazard of each style into a scene, so a fake-scene smoke test can check them all.
export function sampleHazards(x = 0, y = 0) {
  return TELEGRAPH_STYLES.map((style, index) => {
    const base = { x: x + index * 60, y, angle: 0, delay: .6, remaining: .3, style, color: '#ffa17f' };
    if (style === 'cone') return { ...base, shape: 'cone', length: 90, spread: .7 };
    if (style === 'lane' || style === 'trail' || style === 'line') return { ...base, shape: 'line', length: 160, width: 30 };
    if (style === 'arc') return { ...base, shape: 'sweep', radius: 70, innerRadius: 50, spread: .9 };
    if (style === 'puddle') {
      const { delay, ...zone } = base;
      return { ...zone, shape: 'circle', radius: 40, remaining: 3 };
    }
    return { ...base, shape: 'circle', radius: 44 };
  });
}
