import * as THREE from '#three';
import { contains, featureBounds } from '../../engine/geometry.js';
import { model } from './actors.js';
import { group, instanceStaticMeshes, TAU } from './resources.js';

// Floor models and movement effects. Each lock has one colour and silhouette, shared with its movement.
export const LOCKS = Object.freeze({
  blink: { name: 'Blink', color: '#c9a6ff', height: 36 },
  grapple: { name: 'Grapple', color: '#ffc46b', height: 56 },
  'gale-glide': { name: 'Gale Glide', color: '#b8fff0', height: 26 },
  'tide-dive': { name: 'Tide Dive', color: '#63b8ff', height: 20 },
  'root-leap': { name: 'Root Leap', color: '#c9ec9b', height: 20 }
});
const NEAR = 72;
const clamp = value => Math.max(0, Math.min(1, value));
const finite = (...values) => values.every(Number.isFinite);

export function lockOf(feature) {
  if (feature.kind === 'grate') return 'blink';
  if (LOCKS[feature.needs]) return feature.needs;
  return feature.leapOnly ? 'root-leap' : null;
}

function glass(art, color, opacity, blending = THREE.NormalBlending) {
  return art.retain(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false,
    side: THREE.DoubleSide, blending }));
}

const flatRing = (art, width = .12) => art.retain(new THREE.RingGeometry(1 - width, 1, 40).rotateX(-Math.PI / 2));

function piece(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Stretches a unit box or column between two points.
const axis = new THREE.Vector3(0, 1, 0);
const span = new THREE.Vector3();
function stretch(node, ax, ay, az, bx, by, bz, thickness) {
  span.set(bx - ax, by - ay, bz - az);
  const length = span.length();
  node.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  node.scale.set(thickness, Math.max(.001, length), thickness);
  if (length > .001) node.quaternion.setFromUnitVectors(axis, span.divideScalar(length));
}

function bars(node, m, { left, right, top, bottom }) {
  const wide = right - left >= bottom - top;
  const length = wide ? right - left : bottom - top, depth = wide ? bottom - top : right - left;
  const x = (left + right) / 2, z = (top + bottom) / 2;
  const holder = group(node, x, 0, z);
  holder.rotation.y = wide ? 0 : Math.PI / 2;
  const count = Math.max(2, Math.round(length / 10));
  for (let i = 0; i <= count; i++) {
    const along = -length / 2 + length * i / count;
    m(node, 'column', '#77748a', wide ? x + along : x, 16, wide ? z : z + along, 3, 32, 3);
    m(node, 'spike', '#c7c3d6', wide ? x + along : x, 35, wide ? z : z + along, 4.5, 8, 4.5);
  }
  for (const y of [8, 27]) m(node, 'box', '#55526a', x, y, z, wide ? length + 5 : 4, 3.5, wide ? 4 : length + 5);
  m(node, 'box', '#353346', x, .6, z, wide ? length : depth, 1.2, wide ? depth : length);
  for (let i = 0; i < count; i += 3) {
    const along = -length / 2 + length * (i + .5) / count;
    m(node, 'jewel', LOCKS.blink.color, wide ? x + along : x, 17, wide ? z : z + along, 5, 9, 5, 'glow');
  }
}

export function buildMovementFloor(parent, art, room) {
  const m = art.mesh;
  const fixed = group(parent), live = group(parent);
  const locks = [], streaks = [], ripples = [], bobbing = [];
  const ringGeometry = flatRing(art, .1);
  // A grapple pocket is a long gap too; it is marked for the movement its screen names.
  const hooked = (room.screen?.locks ?? []).filter(entry => entry.lock === 'grapple' && entry.area);
  const within = ({ left, right, top, bottom }, area) =>
    left < area.right && right > area.left && top < area.bottom && bottom > area.top;
  for (const feature of room.terrain ?? []) {
    let id = lockOf(feature);
    if (!id) continue;
    if (id === 'gale-glide' && hooked.some(({ area }) => within(featureBounds(feature), area))) id = 'grapple';
    locks.push({ id, feature });
    const bounds = featureBounds(feature);
    const { left, right, top, bottom } = bounds;
    const w = right - left, d = bottom - top, x = (left + right) / 2, z = (top + bottom) / 2;
    if (id === 'blink') bars(fixed, m, bounds);
    const pit = feature.kind === 'void' || feature.kind === 'deep';
    if ((id === 'gale-glide' || id === 'tide-dive') && !pit) {
      m(fixed, 'box', id === 'tide-dive' ? '#173a68' : '#202331', x, .2, z, w, .4, d);
    }
    if (id === 'gale-glide') {
      // Travel runs across the short side of the gap.
      const across = w <= d;
      const material = glass(art, LOCKS[id].color, .5, THREE.AdditiveBlending);
      const count = Math.max(3, Math.min(9, Math.round((across ? d : w) / 52)));
      for (let i = 0; i < count; i++) {
        const node = piece(live, art.geometry('box'), material);
        node.scale.set(across ? 24 : 2.2, .8, across ? 2.2 : 24);
        streaks.push({ node, across, bounds, lane: (i + .5) / count, phase: i * .37 % 1 });
      }
      for (const [px, pz] of across ? [[left - 7, top + 6], [right + 7, top + 6], [left - 7, bottom - 6], [right + 7, bottom - 6]] :
        [[left + 6, top - 7], [right - 6, top - 7], [left + 6, bottom + 7], [right - 6, bottom + 7]]) {
        m(fixed, 'column', '#d9d2c0', px, 19, pz, 3, 38, 3);
        m(fixed, 'jewel', LOCKS[id].color, px + 7, 33, pz, 15, 9, 2, 'glow');
      }
    }
    if (id === 'tide-dive') {
      const material = glass(art, LOCKS[id].color, .6);
      const size = Math.max(9, Math.min(24, Math.min(w, d) * .28));
      const count = Math.max(2, Math.min(10, Math.round(w * d / 4200)));
      for (let i = 0; i < count; i++) {
        const px = left + size + ((i * .618) % 1) * Math.max(0, w - size * 2);
        const pz = top + size + ((i + .5) / count) * Math.max(0, d - size * 2);
        const node = piece(live, ringGeometry, material, px, -8, pz);
        ripples.push({ node, size, phase: i * .29 % 1 });
        m(fixed, 'round', '#bfe4ff', px + size * .5, -8, pz - size * .3, 4, 3, 4, 'glow');
      }
    }
  }
  const anchors = (room.anchors ?? []).filter(anchor => finite(anchor.x, anchor.y));
  if (anchors.length) {
    const hoop = art.retain(new THREE.TorusGeometry(9, 2.2, 6, 18));
    const gold = art.material(LOCKS.grapple.color, 'glow');
    for (const { x, y } of anchors) {
      m(fixed, 'column', '#6b5a50', x, 2, y, 24, 4, 24);
      m(fixed, 'taper', '#8a6248', x, 24, y, 11, 42, 11);
      m(fixed, 'column', '#d7a35d', x, 40, y, 11, 4, 11);
      bobbing.push(piece(live, hoop, gold, x, 53, y));
    }
  }
  instanceStaticMeshes(fixed, art);
  function animate(time) {
    for (const { node, across, bounds, lane, phase } of streaks) {
      const { left, right, top, bottom } = bounds;
      const u = (time * .55 + phase) % 1;
      const size = Math.min(24, (across ? right - left : bottom - top) * .5);
      node.scale[across ? 'x' : 'z'] = size * (.35 + .65 * Math.sin(u * Math.PI));
      node.position.set(across ? left + size / 2 + u * (right - left - size) : left + lane * (right - left), 2.5,
        across ? top + lane * (bottom - top) : top + size / 2 + u * (bottom - top - size));
    }
    for (const { node, size, phase } of ripples) {
      const u = (time * .42 + phase) % 1;
      const radius = size * (.25 + .75 * u);
      node.scale.set(radius, 1, radius);
    }
    for (const [i, node] of bobbing.entries()) node.position.y = 53 + Math.sin(time * 2.4 + i) * 1.6;
  }
  animate(0);
  return {
    // One label per lock type, on whichever of its pieces is closest.
    update(game, time, reduced, label) {
      if (!reduced) animate(time);
      const { player } = game;
      if (!player) return;
      const nearest = new Map();
      const consider = (id, x, y) => {
        const gap = Math.hypot(player.x - x, player.y - y);
        if (gap <= NEAR && !(nearest.get(id)?.gap <= gap)) nearest.set(id, { x, y, gap });
      };
      for (const { id, feature } of locks) {
        if (feature.frozen || !contains(feature, player, NEAR)) continue;
        // The secret's own "required" label already covers unlearned broken ground.
        if (id === 'root-leap' && room.screen?.secret && !game.movementAbilities?.has('root-leap')) continue;
        const { left, right, top, bottom } = featureBounds(feature);
        consider(id, Math.max(left, Math.min(right, player.x)), Math.max(top, Math.min(bottom, player.y)));
      }
      for (const anchor of anchors) consider('grapple', anchor.x, anchor.y);
      for (const [id, { x, y }] of nearest) {
        label(x, y, LOCKS[id].height, 'Needs ' + LOCKS[id].name, LOCKS[id].color, 'door');
      }
    }
  };
}

// A see-through copy of the hero, used for the decoy and the Blink afterimage.
function ghost(parent, art, color, opacity) {
  const holder = group(parent);
  holder.visible = false;
  const material = glass(art, color, opacity);
  let built, key, actor;
  return {
    show(player, x, y, time, reduced) {
      const next = player.definition.id + '/' + player.weapon?.id + '/' + player.infusion;
      if (next !== key) {
        built?.root.removeFromParent();
        key = next;
        actor = { definition: player.definition, radius: player.radius, weapon: player.weapon && { ...player.weapon },
          infusion: player.infusion, entityId: 7, x, y, aim: player.aim, hitFlash: 0, statuses: new Map(), affixes: [] };
        built = model(holder, art, actor);
      }
      Object.assign(actor, { x, y });
      built.update(time, 0, 0, reduced, false);
      built.root.traverse(part => {
        if (!part.isMesh) return;
        part.material = material;
        part.castShadow = false;
      });
      holder.visible = true;
    },
    face(angle) { if (actor) actor.aim = angle; },
    fade(value) { material.opacity = value; },
    hide() { holder.visible = false; }
  };
}

export function movementEffects(parent, art) {
  const root = group(parent);
  root.name = 'movement effects';
  const ringGeometry = flatRing(art);
  const transients = [];
  let pending;
  let cable, cableTarget, wake, shadow, streaks, decoy, decoyRing, image, imageBorn, imageAt;

  function transient(event, time, life, pose, color = event.color) {
    if (transients.length >= 24) return;
    const node = group(root);
    const material = glass(art, color ?? '#ffffff', .8, THREE.AdditiveBlending);
    const step = pose(node, material);
    transients.push({ node, material, born: time, life, step });
  }
  function burst(event, time, x, y, radius, color, reduced) {
    transient(event, time, .32, (node, material) => {
      const ring = piece(node, ringGeometry, material, x, 1.4, y);
      return u => {
        const size = radius * (reduced ? .8 : .3 + u * .9);
        ring.scale.set(size, 1, size);
        material.opacity = .85 * (1 - u);
      };
    }, color);
  }
  function flash(event, time, x, y, color, reduced) {
    transient(event, time, .2, (node, material) => {
      const ball = piece(node, art.geometry('jewel'), material, x, 22, y);
      return u => {
        const size = reduced ? 24 : 18 + u * 36;
        ball.scale.set(size, size * 1.5, size);
        material.opacity = .9 * (1 - u);
      };
    }, color);
  }
  function splash(event, time, x, y, radius, color, reduced) {
    burst(event, time, x, y, radius, color, reduced);
    burst(event, time, x, y, radius * .55, '#d9f1ff', reduced);
    if (reduced) return;
    transient(event, time, .45, (node, material) => {
      const drops = Array.from({ length: 12 }, () => piece(node, art.geometry('round'), material));
      return u => {
        for (const [i, drop] of drops.entries()) {
          const angle = i * TAU / drops.length, out = 6 + radius * .8 * u;
          drop.position.set(x + Math.cos(angle) * out, 4 + (30 + i % 3 * 9) * 4 * u * (1 - u), y + Math.sin(angle) * out);
          drop.scale.setScalar(6 * (1 - u * .6));
        }
        material.opacity = .9 * (1 - u * u);
      };
    }, color);
  }

  function emit(event, time, reduced) {
    const { kind, x, y, toX, toY } = event;
    if (!finite(x, y)) return false;
    const color = event.color;
    if (kind === 'blink') {
      pending = { x, y, time, color };
      flash(event, time, x, y, color ?? LOCKS.blink.color, reduced);
      if (finite(toX, toY)) {
        flash(event, time, toX, toY, color ?? LOCKS.blink.color, reduced);
        burst(event, time, toX, toY, 30, color ?? LOCKS.blink.color, reduced);
        transient(event, time, .22, (node, material) => {
          const streak = piece(node, art.geometry('box'), material);
          stretch(streak, x, 18, y, toX, 18, toY, 4);
          return u => { material.opacity = .65 * (1 - u); };
        }, color ?? LOCKS.blink.color);
      }
    } else if (kind === 'grapple') {
      cableTarget = finite(toX, toY) ? { x: toX, y: toY } : null;
    } else if (kind === 'shadow-swap' || kind === 'shadow-return') {
      burst(event, time, x, y, 34, color ?? '#b693e8', reduced);
      flash(event, time, x, y, color ?? '#b693e8', reduced);
      if (kind === 'shadow-return' && finite(toX, toY)) burst(event, time, toX, toY, 30, color ?? '#b693e8', reduced);
    } else if (kind === 'gale-glide') {
      burst(event, time, x, y, 36, color ?? LOCKS['gale-glide'].color, reduced);
    } else if (kind === 'tide-dive') {
      splash(event, time, x, y, 30, color ?? LOCKS['tide-dive'].color, reduced);
    } else if (kind === 'tide-surface') {
      splash(event, time, x, y, Math.max(40, event.radius || 0), color ?? LOCKS['tide-dive'].color, reduced);
    } else return false;
    return true;
  }

  function update(game, time, reduced, label) {
    const { player } = game;
    const dash = player?.hp > 0 ? player.dash : null;
    for (let i = transients.length - 1; i >= 0; i--) {
      const item = transients[i];
      const u = (time - item.born) / item.life;
      if (u >= 1) {
        item.node.removeFromParent();
        item.material.dispose();
        transients.splice(i, 1);
      } else item.step(clamp(u));
    }
    if (!player) return;
    if (pending) {
      image ??= ghost(root, art, pending.color ?? LOCKS.blink.color, .55);
      image.show(player, pending.x, pending.y, time, reduced);
      imageBorn = pending.time;
      imageAt = pending;
      pending = null;
    }
    if (imageAt) {
      const u = (time - imageBorn) / .4;
      if (u >= 1) {
        image.hide();
        imageAt = null;
      } else image.fade(.55 * (1 - clamp(u)));
    }
    drawCable(player, dash, reduced);
    drawWake(player, dash, time, reduced);
    drawGlide(player, dash, time, reduced);
    drawDecoy(game, time, reduced, label);
  }

  function drawCable(player, dash, reduced) {
    const active = dash?.kind === 'grapple';
    const target = active ? cableTarget ?? dash.landing : null;
    if (!target) {
      if (cable) cable.visible = false;
      return;
    }
    if (!cable) {
      cable = group(root);
      piece(cable, art.geometry('column'), art.material('#f4e0bd', 'glow'));
      piece(cable, art.geometry('jewel'), art.material(LOCKS.grapple.color, 'glow')).scale.set(10, 10, 10);
    }
    cable.visible = true;
    const high = 48;
    stretch(cable.children[0], player.x, 22, player.y, target.x, high, target.y, reduced ? 3 : 3.4);
    cable.children[1].position.set(target.x, high, target.y);
  }

  // Ripples and a shadow under the water while the hero is submerged.
  function drawWake(player, dash, time, reduced) {
    const active = dash?.kind === 'tide-dive';
    if (!wake && !active) return;
    if (!wake) {
      wake = group(root);
      piece(wake, art.geometry('disc'), glass(art, '#10294a', .55));
      const material = glass(art, '#a8dcff', .85);
      for (let i = 0; i < 3; i++) piece(wake, ringGeometry, material);
    }
    wake.visible = active;
    if (!active) return;
    wake.position.set(player.x, 2, player.y);
    wake.children[0].scale.set(34, 1, 34);
    for (let i = 1; i < wake.children.length; i++) {
      const u = reduced ? i / 4 : (time * 2.6 + i / 3) % 1;
      wake.children[i].scale.set(10 + 25 * u, 1, 10 + 25 * u);
    }
  }

  function drawGlide(player, dash, time, reduced) {
    const active = dash?.kind === 'gale-glide';
    if (!shadow && !active) return;
    if (!shadow) {
      shadow = piece(root, art.geometry('disc'), glass(art, '#05070c', .5));
      streaks = group(root);
      const material = glass(art, '#e4fff8', .7, THREE.AdditiveBlending);
      for (let i = 0; i < 9; i++) piece(streaks, art.geometry('box'), material);
    }
    shadow.visible = streaks.visible = active;
    if (!active) return;
    shadow.position.set(player.x, 1, player.y);
    shadow.scale.set(30, 1, 24);
    const length = Math.hypot(dash.x, dash.y) || 1;
    const dx = (dash.x ?? 1) / length, dy = (dash.y ?? 0) / length;
    for (const [i, streak] of streaks.children.entries()) {
      const u = reduced ? .4 : (time * 3.4 + i * .381) % 1;
      const side = (i % 3 - 1) * 19, back = 8 + u * 58, height = 16 + Math.floor(i / 3) * 14;
      const px = player.x - dx * back - dy * side, pz = player.y - dy * back + dx * side;
      stretch(streak, px, height, pz, px - dx * 30 * (1 - u * .5), height, pz - dy * 30 * (1 - u * .5), 1.8);
    }
  }

  function drawDecoy(game, time, reduced, label) {
    const at = game.decoy;
    if (!at || !game.player || !finite(at.x, at.y)) {
      decoy?.hide();
      if (decoyRing) decoyRing.visible = false;
      return;
    }
    const color = '#b693e8';
    if (!decoy) {
      decoy = ghost(root, art, color, .5);
      decoyRing = piece(root, ringGeometry, glass(art, color, .9));
    }
    // The decoy keeps the facing the hero had when it was left behind.
    const fresh = !decoyRing.visible || decoyRing.userData.expiresAt !== at.expiresAt;
    decoyRing.userData.expiresAt = at.expiresAt;
    if (fresh) decoy.show(game.player, at.x, at.y, time, reduced);
    if (fresh) decoy.face(game.player.aim);
    decoy.show(game.player, at.x, at.y, time, reduced);
    decoy.fade(reduced ? .5 : .46 + Math.sin(time * 9) * .1);
    // The ring closes as the decoy runs out.
    const left = finite(at.expiresAt) ? clamp((at.expiresAt - game.time) / 3) : 1;
    decoyRing.visible = true;
    decoyRing.position.set(at.x, 1.2, at.y);
    decoyRing.scale.set(12 + 20 * left, 1, 12 + 20 * left);
    label?.(at.x, at.y, 50, 'Space · Return', color, 'label');
  }

  return { emit, update };
}
