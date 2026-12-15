import * as THREE from '#three';
import { model } from './actors.js';
import { sceneResources } from './resources.js';

export function buildPortrait(definition) {
  const art = sceneResources();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#25212a');
  scene.add(new THREE.HemisphereLight('#ede1d1', '#655375', 2.1));
  for (const [color, strength, x, y, z] of [
    ['#ffe4b7', 2.65, -26, 55, 50], [definition.color, 1.1, 40, 31, -25]
  ]) {
    const light = new THREE.DirectionalLight(color, strength);
    light.position.set(x, y, z);
    scene.add(light);
  }
  const actor = { definition, x: 0, y: 0, radius: 16, aim: 1.57, side: 'player', hp: 1, maxHp: 1 };
  const view = model(scene, art, actor);
  const camera = new THREE.OrthographicCamera(-28, 28, 28, -28, 1, 225);
  camera.position.set(17, 43, 75);
  camera.lookAt(0, 22, 0);
  camera.updateMatrixWorld();
  return {
    scene, camera, model: view.root, id: definition.id,
    pose(player, time, aspect, reduced) {
      aspect = Math.max(.1, aspect);
      const half = Math.max(28, 24 / aspect);
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      actor.hitFlash = player.hitFlash;
      actor.weapon = player.weapon;
      actor.infusion = player.infusion;
      actor.weaponCharge = player.weaponCharge;
      actor.aim = 1.53 + (reduced ? 0 : Math.sin(time * 1.14) * .1);
      view.update(time, time, 0, reduced, false);
    },
    dispose() {
      art.dispose();
      scene.clear();
    }
  };
}
