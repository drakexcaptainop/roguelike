import * as THREE from '#three';
import { WIDTH, HEIGHT } from '../layouts.js';

const tilt = 55 * Math.PI / 180;
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

// The HUD uses this height and inset at every window size.
export function hudViewport(width, height) {
  const hudHeight = Math.min(height * .18, 154);
  const hudBottom = Math.max(4, Math.min(height * .01, 10));
  return { hudHeight, hudBottom, top: Math.min(78, height * .13),
    bottom: hudHeight + hudBottom + 33, side: Math.min(28, width * .03) };
}

export function arenaCamera() {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1950);
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const point = new THREE.Vector3();
  function place(shakeX = 0, shakeY = 0) {
    const x = WIDTH / 2 + shakeX, z = HEIGHT / 2 + shakeY;
    camera.position.set(x, 960 * Math.sin(tilt), z + 960 * Math.cos(tilt));
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
  }
  function resize(width, height, insets) {
    const aspect = width / height;
    if (insets) {
      const { top, bottom, side } = insets;
      const topExtent = HEIGHT / 2 * Math.sin(tilt) + 74;
      const bottomExtent = HEIGHT / 2 * Math.sin(tilt) + 6;
      const clearHeight = Math.max(1, height - top - bottom);
      const clearWidth = Math.max(1, width - 2 * side);
      const unitsPerPixel = Math.max((WIDTH + 24) / clearWidth, (topExtent + bottomExtent) / clearHeight);
      const center = (topExtent - bottomExtent) / 2;
      camera.left = -width * unitsPerPixel / 2;
      camera.right = width * unitsPerPixel / 2;
      camera.top = center + unitsPerPixel * (top + clearHeight / 2);
      camera.bottom = camera.top - unitsPerPixel * height;
    } else {
      const halfHeight = Math.max(HEIGHT * Math.sin(tilt) * .5 + 17, WIDTH * .5 / aspect);
      camera.left = -halfHeight * aspect;
      camera.right = halfHeight * aspect;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
    }
    camera.updateProjectionMatrix();
  }
  place();
  resize(WIDTH, HEIGHT);
  return {
    camera, resize, place,
    aim(clientX, clientY, rect) {
      if (!(rect.width > 0 && rect.height > 0)) return;
      pointer.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height);
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(ground, point)) return { x: point.x, y: point.z };
    },
    project(x, z, height) {
      point.set(x, height, z).project(camera);
      return { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
    }
  };
}
