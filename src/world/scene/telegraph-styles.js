// Shared telegraph styles for the enemy overhaul. Every warning is a visible shape whose colour tells the damage type,
// whose size is the real danger zone, and which carries a fill that shows how long is left.
//
// Styles (contract in docs/design/world/17-enemy-overhaul.md): cone, lane, ring, glyph, puddle, trail, arc, line (pull).
// The engine hands the scene hazards with `shape` of 'line', 'cone' or 'circle'. A hazard may also carry `style`
// (one of the names above) to pick the decoration. Without `style` the geometry decides: line → lane, cone → cone,
// circle → ring (or puddle when it has no `delay`, so it is a lasting zone).
import * as THREE from '#three';
import { groundEffect } from './effects.js';
import { attackKind } from '../../presentation/enemy-cues.js';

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


// Lasting ground zones are told apart by who owns them: honey sticks, spores billow, ink pools and heals, ash and
// furnace embers burn, a binder's seal is a rune. `kind` is read from the owner's id; colour comes from the engine.
const ZONE_KIND = Object.freeze({ 'honeycap-brute': 'honey', 'spore-puffer': 'spore', 'ink-scribe': 'ink',
  'ash-crawler': 'ash', 'bone-furnace': 'ember', binder: 'seal' });
export const zoneKind = hazard => ZONE_KIND[hazard.source?.definition?.id] ?? 'plain';
const ZONE_COLOR = Object.freeze({ honey: '#ffb43c', spore: '#c9e07a', ink: '#7a74e0', ash: '#ff8b43', ember: '#ff8b43', seal: '#c8e68a' });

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

// Wraps a ground effect with the decoration of its style and of what the attack really is (`attackKind`): a lunge
// is a solid lane with an arrowhead, a bolt a thin dotted line with a muzzle, a slam a disc that fills from the
// feet, a sweep a blade crossing the cone, a seal a rune. Same interface as `groundEffect`; `update` takes a fourth
// argument { order, total, rooted } for sequences (glyph tiles detonating in order) and seals.
export function styledEffect(parent, art, hazard, color) {
  const style = styleOf(hazard);
  const foot = footprintOf(hazard);
  const hostile = ['enemy', 'terrain'].includes(hazard.source?.side);
  const base = groundEffect(parent, art, { ...foot, contrast: hostile }, color);
  const timed = 'delay' in hazard;
  const kind = hostile && timed ? attackKind(hazard) : 'plain';
  const zone = !timed && hostile ? zoneKind(hazard) : 'plain';
  const parts = [];
  const owned = [];
  const keep = resource => { owned.push(resource); return art.retain(resource); };
  const material = (opacity = .8, edge = false) => keep(new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, depthTest: !(edge && hostile), fog: !hostile }));
  const add = (geometry, mat, order = 1) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.renderOrder = base.node.renderOrder + order;
    base.node.add(mesh);
    parts.push({ mesh, mat });
    return mesh;
  };
  const flat = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const disc = keep(new THREE.CircleGeometry(.5, 24).rotateX(Math.PI / 2));
  const sphere = keep(new THREE.SphereGeometry(.5, 10, 8));
  const tri = keep(arrowhead());
  const markers = [];
  const pips = [];
  let fill, fillMaterial, fillKind, blade, grow, pipRow;
  const radius = foot.radius ?? 30;

  // A fill that grows to the full danger zone as the strike approaches. Rings keep their safe centre unchanged.
  const lanePlain = style === 'lane' && kind === 'bolt';
  if (timed && (style === 'cone' || style === 'lane' || style === 'line' || style === 'trail' || (style === 'arc' && foot.shape === 'cone'))) {
    fillKind = foot.shape === 'cone' ? 'cone' : 'lane';
    // A bolt only shows a thin core, the shot follows it; every other lane is fully filled, as wide as the hit.
    const width = lanePlain ? Math.min(foot.width, 8) : foot.width;
    const unit = foot.shape === 'cone' ? { ...foot, length: 1 } : { shape: 'line', length: 1, width };
    const geometry = keep(new THREE.ShapeGeometry(
      fillKind === 'cone' ? coneUnit(foot.spread) : laneUnit(unit)).rotateX(Math.PI / 2));
    fillMaterial = material(lanePlain ? .3 : .4);
    fill = add(geometry, fillMaterial);
  }
  if (style === 'lane' || style === 'line' || style === 'trail') {
    const chev = keep(chevron());
    const bolt = kind === 'bolt';
    const count = bolt ? Math.max(3, Math.min(10, Math.round(foot.length / 30))) :
      Math.max(2, Math.min(9, Math.round(foot.length / 34)));
    for (let i = 0; i < count; i++) {
      const mat = material(.7, true);
      const mesh = add(style === 'trail' ? flat : bolt ? disc : chev, mat);
      if (style === 'trail') mesh.scale.set(7, 1, Math.min(10, foot.width * .45));
      else if (bolt) mesh.scale.setScalar(4.5);
      else if (kind === 'lunge') mesh.scale.set(1.5, 1, Math.max(1.5, Math.min(3, foot.width / 14)));
      if (style === 'line') mesh.rotation.y = Math.PI;
      markers.push({ mesh, i, count });
    }
    if (timed && kind === 'lunge' && foot.length > 40) {
      // A solid arrowhead at the far end: this lane is a charge, and this is where it stops.
      const head = add(tri, material(.9, true));
      head.scale.set(Math.max(16, foot.width * .9), 1, Math.max(16, foot.width * .9));
      markers.push({ mesh: head, i: 0, count: 1, head: true });
    }
    if (timed && kind === 'bolt') {
      const muzzle = add(keep(new THREE.RingGeometry(.7, 1, 20).rotateX(Math.PI / 2)), material(.9, true));
      muzzle.scale.setScalar(Math.max(7, foot.width * .7));
      markers.push({ mesh: muzzle, i: 0, count: 1, muzzle: true });
    }
    if (timed && style === 'line') {
      // A pull: the hook at the far end is where the rope bites.
      const hook = add(keep(new THREE.RingGeometry(.6, 1, 20).rotateX(Math.PI / 2)), material(.95, true));
      hook.scale.setScalar(Math.max(10, foot.width * .6));
      hook.position.set(foot.length, .03, 0);
      markers.push({ mesh: hook, i: 0, count: 1, hook: true });
    }
  } else if (style === 'cone') {
    for (const side of [-1, 1]) {
      const mesh = add(flat, material(.95, true));
      mesh.scale.set(foot.length, 1, 1.8);
      mesh.position.set(Math.cos(foot.spread * side) * foot.length / 2, .02, Math.sin(foot.spread * side) * foot.length / 2);
      mesh.rotation.y = -foot.spread * side;
    }
    if (timed) {
      // The blade crosses the cone as the swing winds: it ends on the far edge exactly when the hit lands.
      blade = add(flat, material(.95, true));
      blade.scale.set(foot.length, 1, 2.6);
      markers.push({ mesh: blade, i: 0, count: 1, blade: true });
    }
  } else if (style === 'glyph') {
    const side = radius * 1.55;
    const tile = add(flat, material(.28));
    tile.scale.set(side, 1, side);
    tile.rotation.y = Math.PI / 4;
    for (const angle of [0, Math.PI / 2]) {
      const bar = add(flat, material(.85, true));
      bar.scale.set(radius * 1.7, 1, 2.2);
      bar.rotation.y = angle + Math.PI / 4;
    }
    const core = add(disc, material(.9, true));
    core.scale.setScalar(Math.max(5, radius * .22));
    markers.push({ mesh: core, i: 0, count: 1 });
    if (timed) {
      // Order pips: 1, 2, 3... in the tile's corner, so a row of tiles reads as a sequence.
      pipRow = Array.from({ length: 6 }, (_, i) => {
        const pip = add(disc, material(.95, true));
        pip.scale.setScalar(4.2);
        pip.position.set((i - 2.5) * 6.4, .05, radius * .55);
        pip.visible = false;
        pips.push(pip);
        return pip;
      });
    }
  } else if (style === 'puddle') {
    puddleParts();
  } else if (style === 'arc') {
    const outer = foot.shape === 'cone' ? foot.length : foot.radius;
    const inner = foot.shape === 'cone' ? foot.length * .8 : foot.innerRadius;
    for (const side of [-1, 1]) {
      const mesh = add(flat, material(.95, true));
      const mid = (outer + inner) / 2;
      mesh.scale.set(outer - inner, 1, 3);
      mesh.position.set(Math.cos(foot.spread * side) * mid, .02, Math.sin(foot.spread * side) * mid);
      mesh.rotation.y = -foot.spread * side;
    }
    if (foot.shape === 'cone') {
      // A bright band along the rim, so the curve of the swing reads at a glance.
      const rim = add(keep(new THREE.RingGeometry(.9, 1, 28, 1, -foot.spread, foot.spread * 2).rotateX(Math.PI / 2)), material(.8, true));
      rim.scale.setScalar(outer);
    }
    if (timed && foot.shape === 'cone') {
      blade = add(flat, material(.95, true));
      blade.scale.set(foot.length, 1, 2.6);
      markers.push({ mesh: blade, i: 0, count: 1, blade: true });
    }
  } else if (style === 'ring' && timed && (foot.innerRadius ?? 0) === 0) {
    if (kind === 'slam') {
      // A slam fills from the feet outward and lands when the disc touches the rim: the danger is the whole disc.
      grow = add(disc, material(.34));
      grow.scale.setScalar(2);
      markers.push({ mesh: grow, i: 0, count: 1, grow: true });
      for (let i = 0; i < 8; i++) {
        const spoke = add(flat, material(.7, true));
        spoke.scale.set(radius * .9, 1, 1.6);
        spoke.rotation.y = -i * Math.PI / 4;
        spoke.position.set(Math.cos(i * Math.PI / 4) * radius * .5, .02, Math.sin(i * Math.PI / 4) * radius * .5);
      }
    } else {
      // Solid blasts get a contracting outline so the moment of impact reads without a number.
      const geometry = keep(new THREE.RingGeometry(.94, 1, 40).rotateX(Math.PI / 2));
      const mesh = add(geometry, material(.9, true));
      mesh.scale.setScalar(radius);
      markers.push({ mesh, i: 0, count: 1, pulse: true });
      if (kind === 'toll') {
        // A toll sends rings outward from the caster: two thin rings travelling to the rim.
        for (let i = 0; i < 2; i++) {
          const wave = add(keep(new THREE.RingGeometry(.92, 1, 40).rotateX(Math.PI / 2)), material(.8, true));
          markers.push({ mesh: wave, i, count: 2, wave: true });
        }
      }
    }
  }

  function puddleParts() {
    const r = radius;
    const live = zone;
    const count = live === 'spore' ? 9 : live === 'ink' ? 5 : 7;
    for (let i = 0; i < count; i++) {
      const cloud = live === 'spore';
      const mesh = add(cloud ? sphere : disc, material(cloud ? .32 : .5, live === 'ash' || live === 'ember' || live === 'seal'));
      const a = i * 2.399, d = r * (.18 + (i % 4) * .17);
      mesh.position.set(Math.cos(a) * d, .03, Math.sin(a) * d);
      const size = Math.max(3, r * (cloud ? .34 + (i % 3) * .08 : live === 'ink' ? .2 + (i % 3) * .08 : .1 + (i % 3) * .05));
      mesh.scale.setScalar(size);
      markers.push({ mesh, i, count, size, a, d });
    }
    if (live === 'honey') {
      // Honey is glossy and ropey: a pale highlight on each blob and a sticky outline.
      for (let i = 0; i < 3; i++) {
        const gloss = add(disc, keep(new THREE.MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: .6,
          depthWrite: false, fog: false })));
        gloss.position.set(Math.cos(i * 2.1) * r * .3, .06, Math.sin(i * 2.1) * r * .3);
        gloss.scale.setScalar(Math.max(2.5, r * .08));
        markers.push({ mesh: gloss, i, count: 3, gloss: true });
      }
    } else if (live === 'ash' || live === 'ember') {
      // Burning ground: a white-hot core with orange flecks on charcoal, readable on ember floors.
      const core = add(disc, keep(new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: .55,
        depthWrite: false, depthTest: false, fog: false })), 2);
      core.scale.setScalar(Math.max(5, r * .5));
      markers.push({ mesh: core, i: 0, count: 1, core: true });
    } else if (live === 'seal') {
      const side = r * 1.5;
      const tile = add(flat, material(.3));
      tile.scale.set(side, 1, side);
      tile.rotation.y = Math.PI / 4;
      for (const angle of [0, Math.PI / 2]) {
        const bar = add(flat, material(.9, true));
        bar.scale.set(r * 1.7, 1, 2.2);
        bar.rotation.y = angle + Math.PI / 4;
        markers.push({ mesh: bar, i: 0, count: 1, bar: true });
      }
      const ringMesh = add(keep(new THREE.RingGeometry(.9, 1, 32).rotateX(Math.PI / 2)), material(.9, true));
      ringMesh.scale.setScalar(r);
      markers.push({ mesh: ringMesh, i: 0, count: 1, sealRing: true });
    }
  }

  return {
    node: base.node,
    update(geometry, alpha, height, extra = {}) {
      base.update(geometry, alpha, height);
      const progress = timed ? clamp(1 - geometry.remaining / (geometry.delay || 1)) : 1;
      const flash = timed && geometry.remaining < .14 ? 1 : 0;
      // The last .4 s of a marker that tracked you: it has locked, so it stays solid and bright.
      const locked = timed && geometry.remaining < .4 && (style === 'glyph' || style === 'ring');
      const fade = timed || !Number.isFinite(geometry.remaining) ? 1 : clamp(geometry.remaining / .7);
      const time = performance.now() / 1000;
      if (fill) {
        if (fillKind === 'cone') fill.scale.set(foot.length * progress, 1, foot.length * progress);
        else fill.scale.set(foot.length * progress, 1, 1);
        fillMaterial.opacity = (.3 + progress * .25 + flash * .25) * fade;
      }
      if (pips.length) {
        const total = Math.min(6, extra.total ?? 1), order = extra.order ?? 1;
        for (const [i, pip] of pips.entries()) {
          pip.visible = total > 1 && i < order;
          if (pip.visible) pip.position.x = (i - (order - 1) / 2) * 6.4;
        }
      }
      for (const entry of markers) {
        const { mesh, i, count, pulse } = entry;
        const mat = mesh.material;
        if (entry.head) {
          mesh.position.set(foot.length * Math.max(.06, progress), .03, 0);
          mat.opacity = .5 + progress * .5;
        } else if (entry.muzzle) {
          mesh.scale.setScalar(Math.max(7, foot.width * .7) * (1.6 - progress * .6));
        } else if (entry.hook) {
          mesh.scale.setScalar(Math.max(10, foot.width * .6) * (1.35 - .35 * Math.sin(progress * Math.PI * 4)));
        } else if (entry.blade) {
          const sweep = (progress * 2 - 1) * foot.spread;
          mesh.position.set(Math.cos(sweep) * foot.length / 2, .03, Math.sin(sweep) * foot.length / 2);
          mesh.rotation.y = -sweep;
          mat.opacity = .45 + progress * .5;
        } else if (entry.grow) {
          mesh.scale.setScalar(Math.max(2, radius * 2 * progress));
          mat.opacity = .22 + progress * .3 + flash * .3;
        } else if (entry.wave) {
          const phase = (progress * 1.6 + i / count) % 1;
          mesh.scale.setScalar(Math.max(2, radius * phase));
          mat.opacity = .85 * (1 - phase);
        } else if (style === 'lane' || style === 'line') {
          const speed = kind === 'lunge' ? 1.6 : kind === 'bolt' ? 1.3 : .9;
          const phase = (i / count + (style === 'line' ? -1 : 1) * time * speed) % 1;
          const u = (phase + 1) % 1;
          mesh.position.set(foot.length * u, .02, 0);
          mat.opacity = .25 + Math.sin(u * Math.PI) * .6;
        } else if (style === 'trail') {
          mesh.position.set(foot.length * (i + .5) / count, .02, 0);
          mat.opacity = (.4 + .35 * Math.sin(time * 6 + i)) * fade;
        } else if (style === 'glyph' && !pulse) {
          mesh.scale.setScalar(Math.max(4, radius * (.16 + progress * .26)));
          mat.opacity = flash || locked ? 1 : .6 + .3 * Math.sin(time * (8 + progress * 22));
        } else if (style === 'puddle') {
          if (entry.gloss) {
            mesh.position.y = .06 + Math.abs(Math.sin(time * 1.1 + i)) * 1.2;
            mat.opacity = (.35 + .25 * Math.sin(time * 2.2 + i)) * fade;
          } else if (entry.core) {
            mesh.scale.setScalar(Math.max(5, radius * (.45 + .1 * Math.sin(time * 9))));
            mat.opacity = (.35 + .2 * Math.sin(time * 11)) * fade;
          } else if (entry.bar || entry.sealRing) {
            // Seals roots when an ally of the binder stands near: bright and fast. Otherwise they only slow: dim and steady.
            mat.opacity = (extra.rooted ? .95 : .55) * fade;
            if (entry.sealRing) mesh.scale.setScalar(radius * (extra.rooted ? 1 + .04 * Math.sin(time * 10) : 1));
          } else if (zone === 'spore') {
            mesh.position.set(Math.cos(entry.a + time * .35) * entry.d, 3 + Math.abs(Math.sin(time * 1.2 + i)) * 7, Math.sin(entry.a + time * .35) * entry.d);
            mat.opacity = (.22 + .1 * Math.sin(time * 1.7 + i)) * fade;
          } else if (zone === 'ink') {
            mesh.position.y = .03;
            mat.opacity = (.55 + .1 * Math.sin(time * 1.3 + i)) * fade;
          } else if (zone === 'ash' || zone === 'ember') {
            mesh.position.y = .03 + Math.abs(Math.sin(time * 4 + i * 1.3)) * 1.4;
            mat.opacity = (.55 + .3 * Math.sin(time * 7 + i)) * fade;
          } else {
            mesh.position.y = .03 + Math.abs(Math.sin(time * 1.6 + i * 1.3)) * 1.6;
            mat.opacity = (.28 + .22 * Math.sin(time * 2 + i)) * fade;
          }
        } else if (pulse) {
          const scale = radius * (1 - progress * .94 + .06);
          mesh.scale.setScalar(Math.max(2, scale));
        }
      }
      const tint = zone !== 'plain' && ZONE_COLOR[zone] ? ZONE_COLOR[zone] : color;
      for (const { mat } of parts) if (mat.color && mat.opacity !== undefined && !(mat.color.getHexString() === 'fff0b8' || mat.color.getHexString() === 'fff3c0')) {
        mat.color.set(flash || locked ? '#ffffff' : tint);
      }
    },
    dispose() {
      base.dispose();
      for (const { mesh } of parts) mesh.removeFromParent();
      for (const resource of owned) resource.dispose();
    }
  };
}

function arrowhead() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(-1, .5);
  shape.lineTo(-1, -.5);
  shape.closePath();
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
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
