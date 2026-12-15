import * as THREE from '#three';

export const TAU = 2 * Math.PI;

export function sceneResources() {
  const geometries = new Map();
  const materials = new Map();
  const owned = new Set();
  const retain = resource => {
    owned.add(resource);
    resource.addEventListener('dispose', () => owned.delete(resource));
    return resource;
  };
  const shape = {
    box: () => new THREE.BoxGeometry(1, 1, 1),
    stone: () => new THREE.IcosahedronGeometry(.5, 0),
    round: () => new THREE.SphereGeometry(.5, 12, 8),
    jewel: () => new THREE.OctahedronGeometry(.5),
    column: () => new THREE.CylinderGeometry(.5, .5, 1, 12),
    taper: () => new THREE.CylinderGeometry(.29, .5, 1, 9),
    spike: () => new THREE.ConeGeometry(.5, 1, 7),
    roof: () => new THREE.CylinderGeometry(1 / Math.sqrt(3), 1 / Math.sqrt(3), 1, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2),
    disc: () => new THREE.CircleGeometry(.5, 48).rotateX(-Math.PI / 2)
  };
  function geometry(id) {
    if (!geometries.has(id)) geometries.set(id, retain(shape[id]()));
    return geometries.get(id);
  }
  function material(color, mode = 'solid') {
    const key = mode + ':' + color;
    if (!materials.has(key)) {
      const surface = mode === 'glow' ? new THREE.MeshBasicMaterial({ color }) :
        new THREE.MeshStandardMaterial({ color, roughness: .87, flatShading: true });
      materials.set(key, retain(surface));
    }
    return materials.get(key);
  }
  function mesh(parent, kind, color, x, y, z, sx, sy, sz, mode) {
    const object = new THREE.Mesh(geometry(kind), material(color, mode));
    object.position.set(x, y, z);
    object.scale.set(sx, sy, sz);
    parent.add(object);
    return object;
  }
  return {
    geometry, material, mesh, retain,
    get count() { return owned.size; },
    dispose() {
      for (const resource of owned) resource.dispose();
      geometries.clear();
      materials.clear();
    }
  };
}

export function group(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

export function instanceStaticMeshes(parent, art) {
  const batches = new Map();
  for (const mesh of parent.children) {
    if (!mesh.isMesh || mesh.isInstancedMesh || !mesh.material.isMeshStandardMaterial) continue;
    const key = [mesh.geometry.id, mesh.material.id, mesh.castShadow, mesh.receiveShadow].join(':');
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(mesh);
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 3) continue;
    const first = meshes[0];
    const batch = art.retain(new THREE.InstancedMesh(first.geometry, first.material, meshes.length));
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    for (const [index, mesh] of meshes.entries()) {
      mesh.updateMatrix();
      batch.setMatrixAt(index, mesh.matrix);
    }
    parent.remove(...meshes);
    parent.add(batch);
  }
}
