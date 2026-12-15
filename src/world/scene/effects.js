import * as THREE from '#three';
import { TAU } from './resources.js';

export function effectFootprint(effect) {
  const shape = new THREE.Shape();
  if (effect.shape === 'line') {
    const width = effect.width / 2;
    shape.moveTo(0, -width);
    shape.lineTo(effect.length, -width);
    shape.lineTo(effect.length, width);
    shape.lineTo(0, width);
    shape.closePath();
  } else if (effect.shape === 'cone') {
    shape.moveTo(0, 0);
    shape.absarc(0, 0, effect.length ?? effect.radius, -effect.spread, effect.spread, false);
    shape.closePath();
  } else if (effect.shape === 'guard' || effect.shape === 'sweep') {
    const spread = effect.spread ?? .98;
    const start = -spread, end = spread;
    shape.absarc(0, 0, effect.radius, start, end, false);
    shape.absarc(0, 0, effect.innerRadius, end, start, true);
    shape.closePath();
  } else {
    shape.absarc(0, 0, effect.radius ?? 0, 0, TAU, false);
    if (effect.innerRadius > 0) {
      const hole = new THREE.Path();
      hole.absarc(0, 0, effect.innerRadius, 0, TAU, true);
      shape.holes.push(hole);
    }
  }
  return shape;
}

export function groundEffect(parent, art, effect, color) {
  const shape = effectFootprint(effect);
  // Local +Y of the shape becomes +Z on the game plane.
  const fillGeometry = art.retain(new THREE.ShapeGeometry(shape, 32).rotateX(Math.PI / 2));
  // A warning that decides fairness (`contrast`) ignores fog and is outlined even where a tall prop would hide it,
  // and carries a dark rim under the colour so it reads on a bright meadow as well as on a dark archive floor.
  const readable = Boolean(effect.foreground || effect.contrast);
  const material = art.retain(new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false, fog: !readable
  }));
  const node = new THREE.Mesh(fillGeometry, material);
  node.name = 'ground effect';
  node.renderOrder = effect.foreground ? 12 : 2;
  parent.add(node);
  let shadeMaterial;
  if (readable) {
    shadeMaterial = art.retain(new THREE.MeshBasicMaterial({
      color: '#160d14', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    const shade = new THREE.Mesh(fillGeometry, shadeMaterial);
    shade.renderOrder = node.renderOrder - 1;
    shade.position.y = -.03;
    if (effect.shape === 'line') shade.scale.set(1.02, 1, 1.28);
    else shade.scale.setScalar(effect.shape === 'circle' && !(effect.innerRadius > 0) ? 1.07 : 1.04);
    node.add(shade);
  }
  const outlineMaterial = art.retain(new THREE.LineBasicMaterial({
    color, transparent: true, opacity: .9, depthWrite: false, depthTest: !readable, fog: !readable }));
  const outlines = [shape, ...shape.holes].map(path => {
    const geometry = art.retain(new THREE.BufferGeometry().setFromPoints(
      path.getPoints(64).map(point => new THREE.Vector3(point.x, .11, point.y))));
    const border = new THREE.LineLoop(geometry, outlineMaterial);
    border.renderOrder = node.renderOrder + 1;
    node.add(border);
    return geometry;
  });
  return {
    node,
    update(geometry, alpha, height = .65) {
      node.position.set(geometry.x ?? geometry.center?.x, height, geometry.y ?? geometry.center?.y);
      node.rotation.y = -(geometry.angle ?? 0);
      material.opacity = alpha;
      if (shadeMaterial) shadeMaterial.opacity = Math.min(.34, .14 + alpha * .4);
      outlineMaterial.opacity = height > 1.09 ? alpha * 2.9 : .9;
    },
    dispose() {
      node.removeFromParent();
      for (const resource of [fillGeometry, ...outlines, material, outlineMaterial, shadeMaterial]) resource?.dispose();
    }
  };
}

export function combatHalos(parent, art) {
  const plane = art.retain(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const pool = Array.from({ length: 8 }, () => {
    const material = art.retain(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { tint: { value: new THREE.Color() }, opacity: { value: 0 } },
      vertexShader: 'varying vec2 p; void main() { p = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform vec3 tint; uniform float opacity;
        void main() { float d = clamp(1.0 - length(p - 0.5) * 2.0, 0.0, 1.0);
          gl_FragColor = vec4(tint, d * d * opacity); }`
    }));
    const node = new THREE.Mesh(plane, material);
    node.visible = false;
    node.renderOrder = 1;
    parent.add(node);
    return node;
  });
  return function draw(glows, enabled) {
    for (const [i, node] of pool.entries()) {
      const glow = enabled && glows[i];
      node.visible = Boolean(glow);
      if (!glow) continue;
      node.position.set(glow.x, .37, glow.y);
      node.scale.set(glow.size, 1, glow.size);
      node.material.uniforms.tint.value.set(glow.color);
      node.material.uniforms.opacity.value = glow.alpha;
    }
  };
}

const maxSparks = 220;
export function sparks(parent, art) {
  const geometry = art.retain(new THREE.BufferGeometry());
  const positions = new Float32Array(maxSparks * 3);
  const colors = new Float32Array(maxSparks * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  const particles = new THREE.Points(geometry, art.retain(new THREE.PointsMaterial({
    size: 4.5, vertexColors: true, transparent: true, opacity: .88, depthWrite: false, blending: THREE.AdditiveBlending
  })));
  particles.frustumCulled = false;
  parent.add(particles);
  const items = [];
  let serial = 0;
  return {
    emit(event, time, reduced) {
      if (!Number.isFinite(event.x) || !Number.isFinite(event.y) || event.kind === 'word') return;
      const count = reduced ? 3 : event.kind === 'hit' ? 4 : event.heavy ? 22 : event.infusion ? 15 : 13;
      const color = new THREE.Color(event.color ?? '#ffda9a');
      for (let i = 0; i < count && items.length < maxSparks; i++) {
        const fan = { slice: 1, cleave: 2.1, thrust: .24, crush: TAU, orbit: TAU,
          arrow: .17, wisp: 2.6, beam: 1.55, crescent: Math.PI, ray: .43, ember: 2 }[event.shape];
        const angle = fan ? (event.angle ?? 0) + (i / count - .5) * fan : i / count * TAU + serial * 2.399;
        const speed = (event.infusion === 'blood' ? -1 : 1) * (22 + i % 5 * (event.heavy ? 31 : 18));
        const lift = event.infusion === 'fire' ? 84 : event.infusion === 'frost' ? 24 : i % 4 * 10 + 21;
        items.push({ x: event.x, z: event.y, vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed,
          lift, time, life: .18 + i % 5 * .044, color });
      }
      serial++;
    },
    update(time) {
      let index = 0;
      for (const item of items) {
        const age = time - item.time;
        if (age >= item.life) continue;
        const fade = 1 - age / item.life;
        positions.set([item.x + item.vx * age, 4 + item.lift * age * 4 * fade, item.z + item.vz * age], index * 3);
        colors.set([item.color.r * fade, item.color.g * fade, item.color.b * fade], index * 3);
        items[index++] = item;
      }
      items.length = index;
      geometry.setDrawRange(0, index);
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    }
  };
}
