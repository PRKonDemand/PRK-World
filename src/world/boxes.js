// Reusable "solid box": a mesh plus a matching physics collider.
// Every building, deck and pillar in the city is built from these.

import * as THREE from '../../vendor/three.module.js';
import { quatFromY } from '../core/math.js';

// Box geometry whose UVs repeat every `tile` world units, so window textures
// keep the same density on a 20 m block and a 200 m tower.
export function boxGeometry(w, h, d, tile = 4) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const uv = geometry.attributes.uv;
  // BoxGeometry face order: +X, -X, +Y, -Y, +Z, -Z (4 vertices each)
  const scaleU = [d / tile, d / tile, w / tile, w / tile, w / tile, w / tile];
  const scaleV = [h / tile, h / tile, d / tile, d / tile, h / tile, h / tile];
  for (let face = 0; face < 6; face += 1) {
    for (let corner = 0; corner < 4; corner += 1) {
      const index = face * 4 + corner;
      uv.setXY(index, uv.getX(index) * scaleU[face], uv.getY(index) * scaleV[face]);
    }
  }
  uv.needsUpdate = true;
  return geometry;
}

export function addSolidBox(scene, physics, options) {
  const {
    x,
    y,
    z,
    w,
    h,
    d,
    material,
    tile = 4,
    rotationY = 0,
    rotation = null,
    collider = true,
    castShadow = true,
    receiveShadow = true,
    parent = scene,
  } = options;

  const mesh = new THREE.Mesh(boxGeometry(w, h, d, tile), material);
  mesh.position.set(x, y, z);
  if (rotation) {
    mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  } else if (rotationY) {
    mesh.rotation.y = rotationY;
  }
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);

  if (collider) {
    physics.addFixedBox(
      { x, y, z },
      { x: w / 2, y: h / 2, z: d / 2 },
      { rotation: rotation || (rotationY ? quatFromY(rotationY) : null) },
    );
  }
  return mesh;
}
