// Draw-call reduction: merge every static mesh in a group that shares a
// material into one mesh. Physics colliders are untouched - they live in the
// physics world, not in the scene graph.

import * as THREE from '../../vendor/three.module.js';

function mergeGeometries(geometries) {
  const attributeNames = ['position', 'normal', 'uv'];
  let vertexCount = 0;
  let indexCount = 0;

  for (const geometry of geometries) {
    vertexCount += geometry.attributes.position.count;
    indexCount += geometry.index ? geometry.index.count : geometry.attributes.position.count;
  }

  const merged = new THREE.BufferGeometry();

  for (const name of attributeNames) {
    const first = geometries[0].attributes[name];
    if (!first) continue;
    const itemSize = first.itemSize;
    const array = new Float32Array(vertexCount * itemSize);
    let offset = 0;
    for (const geometry of geometries) {
      const source = geometry.attributes[name];
      if (!source) continue;
      array.set(source.array, offset);
      offset += source.array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  }

  const indices = vertexCount > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
  let indexOffset = 0;
  let vertexOffset = 0;
  for (const geometry of geometries) {
    const count = geometry.attributes.position.count;
    if (geometry.index) {
      const source = geometry.index.array;
      for (let i = 0; i < source.length; i += 1) indices[indexOffset + i] = source[i] + vertexOffset;
      indexOffset += source.length;
    } else {
      for (let i = 0; i < count; i += 1) indices[indexOffset + i] = i + vertexOffset;
      indexOffset += count;
    }
    vertexOffset += count;
  }
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Merge every Mesh under `group` (recursively) that shares a material.
 * Returns the number of draw calls saved.
 */
export function mergeStaticGroup(group) {
  group.updateMatrixWorld(true);

  const buckets = new Map();
  const meshes = [];
  group.traverse((child) => {
    if (child.isMesh && !child.userData.noMerge) meshes.push(child);
  });
  if (meshes.length < 2) return 0;

  const inverseGroupMatrix = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const localMatrix = new THREE.Matrix4();

  for (const mesh of meshes) {
    const key = `${mesh.material.uuid}|${mesh.castShadow}|${mesh.receiveShadow}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        geometries: [],
      });
    }
    localMatrix.multiplyMatrices(inverseGroupMatrix, mesh.matrixWorld);
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(localMatrix);
    // Merging needs matching attributes; drop anything unusual.
    for (const name of Object.keys(geometry.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    }
    if (!geometry.index) {
      const count = geometry.attributes.position.count;
      const indices = new Uint32Array(count);
      for (let i = 0; i < count; i += 1) indices[i] = i;
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    }
    buckets.get(key).geometries.push(geometry);
  }

  for (const mesh of meshes) mesh.removeFromParent();

  let created = 0;
  for (const bucket of buckets.values()) {
    const merged = mergeGeometries(bucket.geometries);
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    group.add(mesh);
    created += 1;
    for (const geometry of bucket.geometries) geometry.dispose();
  }

  return meshes.length - created;
}
