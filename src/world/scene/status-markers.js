// In-world markers for the five enemy-overhaul status effects: slow, root, mark, burn, pull.
// Each is a small readable shape on or above the afflicted actor, drawn in the colour the HUD icon uses.
import * as THREE from '#three';
import { group, TAU } from './resources.js';
import { STATUS_STYLE } from '../../presentation/status-style.js';

export const MARKED_STATUSES = Object.freeze(['slow', 'root', 'mark', 'burn', 'pull']);

export function statusMarkers(parent, art) {
  const root = group(parent);
  const m = art.mesh;
  const owned = [];
  const keep = resource => { owned.push(resource); return art.retain(resource); };
  const color = id => STATUS_STYLE[id][1];
  const ringGeometry = keep(new THREE.RingGeometry(.82, 1, 32).rotateX(-Math.PI / 2));
  const ring = tint => {
    const mesh = new THREE.Mesh(ringGeometry, keep(new THREE.MeshBasicMaterial({
      color: tint, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })));
    mesh.position.y = .8;
    return mesh;
  };
  const kit = {};

  // Slow: a cold ring on the ground with three chevrons sinking toward the feet.
  kit.slow = group(root);
  kit.slow.add(ring(color('slow')));
  kit.slow.drops = [0, 1, 2].map(i => m(kit.slow, 'spike', color('slow'), 0, 0, 0, 4, 6, 4, 'glow'));
  for (const drop of kit.slow.drops) drop.rotation.x = Math.PI;

  // Root: vine spikes closing in around the feet.
  kit.root = group(root);
  kit.root.add(ring(color('root')));
  kit.root.thorns = Array.from({ length: 7 }, (_, i) => {
    const thorn = m(kit.root, 'spike', i % 2 ? '#8fcf6e' : '#5e9b4d', 0, 0, 0, 3.5, 15, 3.5);
    thorn.userData.angle = i * TAU / 7;
    return thorn;
  });

  // Mark: a turning reticle above the head.
  kit.mark = group(root);
  kit.mark.add(m(kit.mark, 'jewel', color('mark'), 0, 0, 0, 6, 8, 6, 'glow'));
  kit.mark.ticks = [0, 1, 2, 3].map(i => {
    const tick = m(kit.mark, 'box', color('mark'), 0, 0, 0, 2.2, 2.2, 7, 'glow');
    tick.userData.angle = i * Math.PI / 2;
    return tick;
  });

  // Burn: flames licking up the body.
  kit.burn = group(root);
  kit.burn.flames = Array.from({ length: 4 }, (_, i) => {
    const flame = m(kit.burn, 'spike', i % 2 ? '#ffd27a' : color('burn'), 0, 0, 0, 5, 12, 5, 'glow');
    flame.userData.angle = i * TAU / 4 + .4;
    return flame;
  });

  // Pull: spikes streaming inward toward the actor.
  kit.pull = group(root);
  kit.pull.add(ring('#d9c3ff'));
  kit.pull.darts = Array.from({ length: 4 }, (_, i) => {
    const dart = m(kit.pull, 'spike', '#d9c3ff', 0, 0, 0, 3.5, 9, 3.5, 'glow');
    dart.userData.angle = i * TAU / 4;
    dart.rotation.z = -Math.PI / 2;
    return dart;
  });

  for (const node of Object.values(kit)) node.visible = false;

  return {
    root,
    dispose() {
      root.removeFromParent();
      for (const resource of owned) resource.dispose();
    },
    // `ids` is the set of marked status ids currently on the actor; `size` is the actor's body radius.
    update(actor, ids, time, reduced, height) {
      root.position.set(actor.x, 0, actor.y);
      const r = actor.radius ?? 16;
      const t = reduced ? 0 : time;
      for (const id of MARKED_STATUSES) kit[id].visible = ids.has(id);
      if (ids.has('slow')) {
        const node = kit.slow;
        node.children[0].scale.setScalar(r * 1.35);
        for (const [i, drop] of node.drops.entries()) {
          const u = reduced ? .5 : (t * 1.4 + i / 3) % 1;
          drop.position.set((i - 1) * r * .55, r * 1.3 * (1 - u) + 4, 0);
        }
      }
      if (ids.has('root')) {
        const node = kit.root;
        node.children[0].scale.setScalar(r * 1.25);
        for (const thorn of node.thorns) {
          const a = thorn.userData.angle;
          thorn.position.set(Math.cos(a) * r * 1.05, 7, Math.sin(a) * r * 1.05);
          thorn.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5);
        }
      }
      if (ids.has('mark')) {
        const node = kit.mark;
        node.position.y = height + 8 + (reduced ? 0 : Math.sin(t * 4) * 2);
        node.rotation.y = t * 2.2;
        for (const tick of node.ticks) {
          const a = tick.userData.angle;
          tick.position.set(Math.cos(a) * 9, 0, Math.sin(a) * 9);
          tick.rotation.y = -a;
        }
      }
      if (ids.has('burn')) {
        const node = kit.burn;
        for (const [i, flame] of node.flames.entries()) {
          const a = flame.userData.angle + t * .8;
          flame.position.set(Math.cos(a) * r * .9, 8 + i * 6 + (reduced ? 0 : Math.sin(t * 13 + i * 2) * 2), Math.sin(a) * r * .9);
          flame.scale.y = 11 + (reduced ? 0 : Math.sin(t * 17 + i) * 3);
        }
      }
      if (ids.has('pull')) {
        const node = kit.pull;
        node.children[0].scale.setScalar(r * 1.6);
        for (const dart of node.darts) {
          const u = reduced ? .5 : (t * 2.2) % 1;
          const a = dart.userData.angle;
          const d = r * (2.1 - u * 1.2);
          dart.position.set(Math.cos(a) * d, 6, Math.sin(a) * d);
          dart.rotation.set(0, -a, Math.PI / 2);
        }
      }
    }
  };
}
