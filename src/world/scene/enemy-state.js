// Live state of the enemy overhaul that is not a warning: what an enemy hides behind (grass shimmer, a dirt mound, a
// ripple), the window in which it can be punished, auras and heat, who it is tied to, lit and broken lamps, the echo a
// hushling answers with, and the ear of a thorn listener. Everything here only reads game state and draws it.
// Anything that decides fairness (the aura edge, the punish ring, the lamplight pool) is outlined with depth test
// and fog off, over a dark rim, so it reads on a bright meadow, a dark archive and a red or ember floor alike.
import * as THREE from '#three';
import { group, TAU } from './resources.js';

const GLOW = '#fff36b';
const unitRing = new THREE.RingGeometry(.93, 1, 48).rotateX(-Math.PI / 2);
const unitThin = new THREE.RingGeometry(.97, 1, 48).rotateX(-Math.PI / 2);
const unitDisc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitOct = new THREE.OctahedronGeometry(.5);
const unitCone = new THREE.ConeGeometry(.5, 1, 7);
const unitSphere = new THREE.SphereGeometry(.5, 10, 8);

// Where each enemy's weak spot sits, in body units from its centre along its facing (positive is front).
const WEAK = Object.freeze({ 'knot-warden': { front: -.9, height: 22 }, 'cinder-sentinel': { front: .35, height: 26 },
  'bone-furnace': { front: .5, height: 22 }, 'hearse-bearer': { front: -.5, height: 24 }, 'marsh-diver': { front: 0, height: 26 },
  'burrow-grub': { front: 0, height: 18 }, 'spore-puffer': { front: 0, height: 22 } });

function basic(color, opacity, { overlay = false, side = THREE.DoubleSide, additive = false } = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side, depthWrite: false, depthTest: !overlay, fog: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
}

export function enemyStateFx(parent, art) {
  const root = group(parent);
  const items = new Map();   // kind → Map(object → item)
  const owned = [];
  const mat = (color, opacity, options) => { const material = basic(color, opacity, options); owned.push(material); art.retain(material); return material; };
  const mesh = (holder, geometry, material, order = 6) => {
    const node = new THREE.Mesh(geometry, material);
    node.renderOrder = order;
    holder.add(node);
    return node;
  };

  function get(kind, object, factory) {
    let map = items.get(kind);
    if (!map) items.set(kind, map = new Map());
    let item = map.get(object);
    if (!item) { item = factory(); map.set(object, item); }
    item.used = true;
    item.idle = 0;
    item.node.visible = true;
    return item;
  }

  // A ring that stays readable: a dark rim just outside, the colour on top, both ignoring depth and fog.
  function readableRing(holder, color, width = 1) {
    const rim = mesh(holder, unitThin, mat('#140b10', .55, { overlay: true }), 13);
    const line = mesh(holder, unitRing, mat(color, .95, { overlay: true }), 14);
    rim.position.y = .8; line.position.y = .9;
    return { rim, line, set(radius, opacity = .95) {
      rim.scale.set(radius * 1.03 + 1.2 * width, 1, radius * 1.03 + 1.2 * width);
      line.scale.setScalar(radius);
      line.material.opacity = opacity;
      rim.material.opacity = Math.min(.55, opacity * .6);
    } };
  }

  // ---- concealment: the tell of an enemy you cannot target --------------------------------------------------
  function hiddenFx(actor, time, reduced) {
    const id = actor.definition.id;
    const item = get('hide', actor, () => {
      const node = group(root);
      const kind = id === 'burrow-grub' ? 'mound' : id === 'marsh-diver' ? 'ripple' : 'shimmer';
      const parts = {};
      if (kind === 'mound') {
        parts.heap = mesh(node, unitCone, mat('#8a5f3a', .95, {}), 4);
        parts.cracks = Array.from({ length: 6 }, (_, i) => {
          const crack = mesh(node, unitBox, mat('#2b1a10', .85, {}), 5);
          crack.userData.angle = i * TAU / 6 + .3;
          return crack;
        });
        parts.clumps = Array.from({ length: 4 }, () => mesh(node, unitSphere, mat('#b88a58', .95, {}), 5));
        parts.ring = readableRing(node, '#d9a86a');
      } else if (kind === 'ripple') {
        parts.rings = [0, 1, 2].map(() => mesh(node, unitThin, mat('#bff7ee', .8, { overlay: true }), 8));
        parts.fin = mesh(node, unitCone, mat('#2f8f86', .95, {}), 5);
      } else {
        parts.haze = [0, 1, 2, 3].map(() => mesh(node, unitBox, mat('#d4fff0', .22, { additive: true, overlay: true }), 8));
        parts.ring = readableRing(node, '#9fe0c4');
      }
      return { node, kind, parts };
    });
    return item;
  }

  function drawConcealed(item, actor, time, reduced) {
    const { node, kind, parts } = item;
    const r = actor.radius ?? 16;
    node.position.set(actor.x, 0, actor.y);
    const t = reduced ? 0 : time;
    if (kind === 'mound') {
      parts.heap.scale.set(r * 1.7, 9 + (reduced ? 0 : Math.sin(t * 6) * 1.4), r * 1.7);
      parts.heap.position.y = 4.5;
      for (const crack of parts.cracks) {
        const a = crack.userData.angle;
        crack.scale.set(r * 1.2, .8, 1.6);
        crack.position.set(Math.cos(a) * r * 1.5, .9, Math.sin(a) * r * 1.5);
        crack.rotation.y = -a;
      }
      for (const [i, clump] of parts.clumps.entries()) {
        const hop = Math.abs(Math.sin(t * 5 + i * 1.7));
        clump.scale.setScalar(3 + i % 2);
        clump.position.set(Math.cos(i * 1.6) * r * 1.1, 4 + hop * 8, Math.sin(i * 1.6) * r * 1.1);
      }
      parts.ring.set(r * (1.9 + (reduced ? 0 : Math.sin(t * 5) * .15)), .85);
    } else if (kind === 'ripple') {
      for (const [i, ring] of parts.rings.entries()) {
        const phase = ((t * .9 + i / 3) % 1 + 1) % 1;
        ring.scale.setScalar(r * (.8 + phase * 2.2));
        ring.position.y = .9;
        ring.material.opacity = .85 * (1 - phase);
      }
      parts.fin.scale.set(4, 11, 7);
      parts.fin.position.set(Math.cos(actor.aim ?? 0) * 4, 6, Math.sin(actor.aim ?? 0) * 4);
      parts.fin.rotation.set(0, 0, 0);
    } else {
      // Heat-haze columns that waver: faint, but they never vanish, and a ground ring marks the spot.
      for (const [i, haze] of parts.haze.entries()) {
        const a = i * TAU / 4 + t * .8;
        haze.scale.set(2.4, 34 + Math.sin(t * 3 + i) * 5, 2.4);
        haze.position.set(Math.cos(a) * r * .9, 18, Math.sin(a) * r * .9);
        haze.material.opacity = .2 + (reduced ? 0 : .1 * Math.sin(t * 4 + i * 2));
      }
      parts.ring.set(r * (1.5 + (reduced ? 0 : Math.sin(t * 2.6) * .15)), .4 + (reduced ? 0 : .15 * Math.sin(t * 5)));
    }
  }

  // ---- punish window: a clear weak-spot glow and a ring that drains as the window closes ---------------------
  function openFx(actor, game, time, reduced) {
    const item = get('open', actor, () => {
      const node = group(root);
      const ring = readableRing(node, GLOW, 1.4);
      const orb = mesh(node, unitOct, mat(GLOW, .95, { overlay: true, additive: true }), 16);
      const halo = mesh(node, unitSphere, mat('#fff9c2', .35, { additive: true, overlay: true }), 15);
      const arrow = mesh(node, unitCone, mat(GLOW, .95, { overlay: true }), 16);
      arrow.rotation.x = Math.PI;
      return { node, ring, orb, halo, arrow, total: .5 };
    });
    const left = Math.max(0, actor.openUntil - game.time);
    item.total = Math.max(item.total, left);
    const r = actor.radius ?? 16;
    const spot = WEAK[actor.definition.id] ?? { front: .3, height: 24 };
    const aim = actor.aim ?? 0;
    item.node.position.set(actor.x, 0, actor.y);
    item.ring.set(r * (1.7 + .9 * (left / item.total)), .95);
    const pulse = reduced ? 1 : 1 + Math.sin(time * 12) * .2;
    const size = (actor.definition.heavy ? 15 : 11) * pulse;
    item.orb.scale.setScalar(size);
    item.orb.position.set(Math.cos(aim) * r * spot.front, spot.height, Math.sin(aim) * r * spot.front);
    item.orb.rotation.y = time * 3;
    item.halo.scale.setScalar(size * 2.1);
    item.halo.position.copy(item.orb.position);
    const bob = reduced ? 0 : Math.sin(time * 6) * 2.5;
    item.arrow.scale.set(10, 14, 10);
    item.arrow.position.set(0, 56 * (r / 16 > 1.4 ? 1.25 : 1) + bob, 0);
  }

  // ---- auras and heat ----------------------------------------------------------------------------------------
  function auraFx(actor, time, reduced) {
    const item = get('aura', actor, () => {
      const node = group(root);
      const fill = mesh(node, unitDisc, mat('#ff5a1f', .17, {}), 3);
      fill.position.y = .55;
      const edge = readableRing(node, '#ff7a35', 1.4);
      const tick = mesh(node, unitThin, mat('#ffd08a', .6, { overlay: true }), 12);
      tick.position.y = .95;
      const motes = Array.from({ length: 8 }, () => mesh(node, unitOct, mat('#ffb25a', .9, { additive: true }), 8));
      return { node, fill, edge, tick, motes };
    });
    const radius = actor.auraRadius;
    item.node.position.set(actor.x, 0, actor.y);
    item.fill.scale.setScalar(radius);
    item.edge.set(radius, .95);
    // A pulse leaves the body every .8 s: that is the moment the aura burns whoever stands inside it.
    const beat = reduced ? 1 : (time % .8) / .8;
    item.tick.scale.setScalar(Math.max(2, radius * beat));
    item.tick.material.opacity = .65 * (1 - beat);
    for (const [i, mote] of item.motes.entries()) {
      const a = i * TAU / 8 + (reduced ? 0 : time * .7);
      const d = radius * (.3 + ((i * .37 + (reduced ? 0 : time * .25)) % 1) * .7);
      mote.scale.setScalar(3);
      mote.position.set(Math.cos(a) * d, 4 + ((reduced ? i : time * 26 + i * 9) % 30), Math.sin(a) * d);
    }
  }

  function heatFx(actor, time, reduced) {
    const heat = Math.max(0, Math.min(3, actor.heat | 0));
    const item = get('heat', actor, () => {
      const node = group(root);
      const glow = mesh(node, unitDisc, mat('#ff6a28', .2, { additive: true }), 3);
      glow.position.y = .6;
      const edge = readableRing(node, '#ff8a3d', 1.2);
      const pips = [0, 1, 2].map(() => mesh(node, unitOct, mat('#ff7a28', .95, { overlay: true }), 16));
      return { node, glow, edge, pips };
    });
    const r = actor.radius ?? 16;
    item.node.position.set(actor.x, 0, actor.y);
    const size = r * (1.6 + heat * .35);
    item.glow.scale.setScalar(size);
    item.glow.material.opacity = heat ? .1 + heat * .07 + (reduced ? 0 : Math.sin(time * 7) * .03) : 0;
    item.edge.line.visible = item.edge.rim.visible = heat > 0;
    item.edge.set(size * (reduced ? 1 : 1 + Math.sin(time * 5) * .03), .35 + heat * .2);
    for (const [i, pip] of item.pips.entries()) {
      const lit = i < heat;
      pip.material.color.set(lit ? '#ff7a28' : '#4a3a34');
      pip.material.opacity = lit ? .95 : .55;
      pip.scale.setScalar(lit ? 8 + (reduced ? 0 : Math.sin(time * 8 + i) * 1.2) : 5);
      pip.position.set((i - 1) * 11, 62 * (r / 16 > 1.4 ? 1.15 : 1), 0);
    }
  }

  // ---- thorn listener: quiet or listening ---------------------------------------------------------------------
  function listenerFx(actor, game, player, time, reduced) {
    const ai = actor.ai ?? {};
    const alert = game.time < (ai.heardUntil ?? 0);
    const near = player && Math.hypot(player.x - actor.x, player.y - actor.y) < 420;
    if (!near && !alert) return;
    const item = get('ear', actor, () => {
      const node = group(root);
      const reach = readableRing(node, '#a8d890', 1);
      const camp = readableRing(node, '#ffd27a', 1);
      const wave = mesh(node, unitThin, mat('#ff8a5a', .8, { overlay: true }), 14);
      const eye = mesh(node, unitOct, mat('#ff6a4a', .95, { overlay: true, additive: true }), 16);
      return { node, reach, camp, wave, eye };
    });
    const range = actor.definition.range ? Math.min(300, actor.definition.range) : 300;
    item.node.position.set(actor.x, 0, actor.y);
    // The quiet ring is faint (it is a hint), the listening ring is bright; the camp ring fills as the three seconds run.
    item.reach.set(range, alert ? .8 : .22);
    item.reach.line.material.color.set(alert ? '#ff8a5a' : '#a8d890');
    const camped = ai.nearSince != null ? Math.max(0, Math.min(1, (game.time - ai.nearSince) / 3)) : 0;
    item.camp.set(110, camped ? .35 + camped * .6 : 0);
    item.camp.line.visible = item.camp.rim.visible = camped > 0;
    item.wave.visible = alert;
    if (alert) {
      const phase = reduced ? .5 : (time * 2.2) % 1;
      item.wave.scale.setScalar(Math.max(4, range * phase));
      item.wave.material.opacity = .8 * (1 - phase);
    }
    item.eye.visible = alert;
    item.eye.scale.setScalar(8 + (reduced ? 0 : Math.sin(time * 14) * 2));
    item.eye.position.set(0, 50, 0);
  }

  // ---- hushling echo ghost ------------------------------------------------------------------------------------
  function echoFx(actor, game, player, time, reduced) {
    const ai = actor.ai ?? {};
    const lost = game.time < (ai.confusedUntil ?? 0);
    const echo = ai.echo && !ai.echo.started ? ai.echo : undefined;
    if (!echo && !lost) return;
    const item = get('echo', actor, () => {
      const node = group(root);
      const ghost = mesh(node, unitOct, mat('#bfe8ff', .4, { additive: true }), 8);
      const trail = mesh(node, unitBox, mat('#bfe8ff', .3, { overlay: true }), 9);
      const dots = Array.from({ length: 3 }, () => mesh(node, unitOct, mat('#e8f6ff', .9, { additive: true }), 9));
      return { node, ghost, trail, dots };
    });
    const r = actor.radius ?? 16;
    item.node.position.set(actor.x, 0, actor.y);
    const angle = player ? Math.atan2(player.y - actor.y, player.x - actor.x) : actor.aim ?? 0;
    // The ghost stands a little ahead of the hushling, along the lane it will dash: it is the copy of your dash.
    const length = echo ? echo.length : 0;
    const wait = echo ? Math.max(0, Math.min(1, 1 - (echo.at - game.time) / .8)) : 0;
    item.ghost.visible = item.trail.visible = Boolean(echo);
    if (echo) {
      const pulse = reduced ? 1 : 1 + Math.sin(time * (8 + wait * 20)) * .12;
      item.ghost.scale.set(r * 1.1 * pulse, 40 * pulse, r * 1.1 * pulse);
      item.ghost.position.set(Math.cos(angle) * length * .4, 26, Math.sin(angle) * length * .4);
      item.ghost.material.opacity = .25 + wait * .35;
      item.trail.scale.set(length, .6, 5 + wait * 5);
      item.trail.position.set(Math.cos(angle) * length / 2, 1.3, Math.sin(angle) * length / 2);
      item.trail.rotation.y = -angle;
      item.trail.material.opacity = .2 + wait * .45;
    }
    // Lost: three pale motes circle its head, and it wanders; nothing else is coming.
    for (const [i, dot] of item.dots.entries()) {
      dot.visible = lost;
      const a = (reduced ? 0 : time * 3.2) + i * TAU / 3;
      dot.scale.setScalar(4);
      dot.position.set(Math.cos(a) * 10, 52, Math.sin(a) * 10);
    }
  }

  // ---- moss choir: the song is tied to its leader ------------------------------------------------------------
  const axis = new THREE.Vector3(0, 1, 0);
  const delta = new THREE.Vector3();
  function choirFx(game, time, reduced) {
    const singers = game.room.enemies.filter(enemy => enemy.hp > 0 && enemy.definition.id === 'moss-choir');
    if (singers.length < 1) return;
    singers.sort((a, b) => a.entityId - b.entityId);
    const leader = singers[0];
    const lead = get('crown', leader, () => {
      const node = group(root);
      return { node, ring: readableRing(node, '#e6ffb0', 1.2) };
    });
    lead.node.position.set(leader.x, 0, leader.y);
    lead.ring.set((leader.radius ?? 14) * (1.8 + (reduced ? 0 : Math.sin(time * 4) * .08)), .9);
    for (const singer of singers.slice(1)) {
      const link = get('link', singer, () => {
        const node = group(root);
        const line = mesh(node, new THREE.CylinderGeometry(.5, .5, 1, 6), mat('#b8f58a', .5, { overlay: true, additive: true }), 12);
        const beads = Array.from({ length: 4 }, () => mesh(node, unitOct, mat('#f4ffd0', .95, { overlay: true, additive: true }), 13));
        return { node, line, beads };
      });
      const singing = Boolean(singer.tether);
      const ax = singer.x, ay = singer.y, bx = leader.x, by = leader.y;
      delta.set(bx - ax, 0, by - ay);
      const length = delta.length();
      link.node.position.set(ax, 22, ay);
      link.line.position.set(delta.x / 2, 0, delta.z / 2);
      link.line.scale.set(singing ? 3.2 : 1.4, Math.max(.1, length), singing ? 3.2 : 1.4);
      if (length > 1e-3) link.line.quaternion.setFromUnitVectors(axis, delta.clone().normalize());
      link.line.material.opacity = singing ? .85 : .32;
      for (const [i, bead] of link.beads.entries()) {
        const u = ((reduced ? i / 4 : time * (singing ? 1.1 : .4) + i / 4) % 1 + 1) % 1;
        bead.visible = singing || i < 2;
        bead.scale.setScalar(singing ? 5 : 3);
        bead.position.set(delta.x * u, 0, delta.z * u);
      }
    }
  }

  // ---- lamplighter's lamps: breakable terrain, lit or out -----------------------------------------------------
  function lampFx(feature, game, time, reduced) {
    const item = get('lamp', feature, () => {
      const node = group(root);
      const metal = mat('#2d2a33', 1, {});
      mesh(node, new THREE.CylinderGeometry(.5, .5, 1, 8), metal, 4).userData.pole = true;
      const base = mesh(node, new THREE.CylinderGeometry(.5, .6, 1, 8), metal, 4);
      const glass = mesh(node, unitOct, mat('#ffd27a', .95, {}), 5);
      const cap = mesh(node, unitCone, metal, 4);
      const pool = mesh(node, unitDisc, mat('#ffcf6a', .2, {}), 2);
      const edge = readableRing(node, '#ffd27a', 1.2);
      const smoke = Array.from({ length: 3 }, () => mesh(node, unitSphere, mat('#8a8f9a', .4, {}), 7));
      return { node, glass, cap, pool, edge, smoke, base, born: time };
    });
    const lit = feature.hp > 0 && feature.lit !== false;
    const out = feature.hp <= 0;
    const flick = reduced ? 1 : .85 + Math.sin(time * 17 + feature.x) * .08 + Math.sin(time * 6.3 + feature.y) * .07;
    item.node.position.set(feature.x, 0, feature.y);
    const [pole] = item.node.children;
    pole.scale.set(3.2, 40, 3.2); pole.position.y = 20;
    item.base.scale.set(10, 5, 10); item.base.position.y = 2.5;
    item.cap.scale.set(14, 8, 14); item.cap.position.y = 52;
    item.glass.scale.set(10, 14, 10); item.glass.position.y = 44;
    item.glass.material.color.set(lit ? '#ffd27a' : '#3a3640');
    item.glass.material.opacity = lit ? .95 : .9;
    const light = feature.light ?? 100;
    item.pool.visible = item.edge.line.visible = item.edge.rim.visible = lit;
    if (lit) {
      item.pool.scale.setScalar(light);
      item.pool.material.opacity = .16 * flick + .04;
      item.edge.set(light, .75);
    }
    // A hit lamp flickers harder: it is close to going out. An out lamp tilts, goes dark and smokes.
    pole.rotation.z = out ? .5 : 0;
    item.glass.scale.multiplyScalar(lit ? flick : .8);
    for (const [i, puff] of item.smoke.entries()) {
      puff.visible = out && time - item.born < 600;
      const u = ((reduced ? i / 3 : time * .6 + i / 3) % 1 + 1) % 1;
      puff.scale.setScalar(4 + u * 7);
      puff.position.set(Math.sin(i * 2 + u * 3) * 4, 44 + u * 28, 0);
      puff.material.opacity = .45 * (1 - u);
    }
  }

  return {
    // `game` supplies terrain, time and the player; `actors` is every live enemy and ally the scene draws.
    update(game, time, actors, reduced) {
      for (const map of items.values()) for (const item of map.values()) item.used = false;
      const player = game.player;
      for (const actor of actors) {
        if (actor.side !== 'enemy' || actor.hp <= 0) continue;
        const id = actor.definition?.id;
        if (actor.hidden || actor.untargetable) {
          if (['burrow-grub', 'veil-stalker', 'marsh-diver'].includes(id)) {
            const item = hiddenFx(actor, time, reduced);
            drawConcealed(item, actor, time, reduced);
          }
        }
        if (actor.openUntil > game.time && !actor.isBoss && !actor.untargetable) openFx(actor, game, time, reduced);
        if (actor.auraRadius > 0) auraFx(actor, time, reduced);
        if (id === 'bone-furnace') heatFx(actor, time, reduced);
        if (id === 'thorn-listener') listenerFx(actor, game, player, time, reduced);
        if (id === 'hushling') echoFx(actor, game, player, time, reduced);
      }
      choirFx(game, time, reduced);
      for (const feature of game.room.terrain ?? []) if (feature.lamp !== undefined) lampFx(feature, game, time, reduced);
      for (const map of items.values()) for (const [key, item] of map) {
        if (item.used) continue;
        item.node.visible = false;
        // Hidden marks wait a few seconds for the next time they are needed, then go.
        item.idle = (item.idle ?? 0) + 1;
        if (item.idle > 300) { item.node.removeFromParent(); map.delete(key); }
      }
    },
    count: () => [...items.values()].reduce((sum, map) => sum + map.size, 0),
    dispose() {
      root.removeFromParent();
      items.clear();
      for (const material of owned) material.dispose();
    }
  };
}
