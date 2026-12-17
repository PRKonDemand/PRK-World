// Street grid drawn on the ground. Visual only - the ground collider carries
// the player, roads never block movement.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';

export function createRoads(scene) {
  const { halfExtent, blockSize, streetWidth } = CONFIG.city;
  const riverHalf = CONFIG.river.halfWidth;

  const asphalt = new THREE.MeshStandardMaterial({
    color: 0x3a3f45,
    roughness: 0.95,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const paint = new THREE.MeshStandardMaterial({
    color: 0xd8d3c4,
    roughness: 0.8,
    emissive: 0x1a1a18,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const group = new THREE.Group();
  group.name = 'roads';
  const y = 0.05;

  const coords = [];
  for (let c = -halfExtent; c <= halfExtent; c += blockSize) coords.push(c);

  // Roads running north-south (parallel to the river): one continuous strip,
  // skipped when the strip would fall inside the river.
  for (const x of coords) {
    if (Math.abs(x) < riverHalf + streetWidth) continue;
    const geometry = new THREE.PlaneGeometry(streetWidth, halfExtent * 2);
    const mesh = new THREE.Mesh(geometry, asphalt);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, 0);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Roads running east-west: they must stop at the two banks.
  for (const z of coords) {
    const spans = [
      { from: -halfExtent, to: -riverHalf },
      { from: riverHalf, to: halfExtent },
    ];
    for (const span of spans) {
      const length = span.to - span.from;
      if (length <= 0) continue;
      const geometry = new THREE.PlaneGeometry(length, streetWidth);
      const mesh = new THREE.Mesh(geometry, asphalt);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set((span.from + span.to) / 2, y, z);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }

  // Lane dashes down the middle of each north-south road.
  const dashGeometry = new THREE.PlaneGeometry(0.6, 5);
  for (const x of coords) {
    if (Math.abs(x) < riverHalf + streetWidth) continue;
    for (let z = -halfExtent; z < halfExtent; z += 16) {
      const dash = new THREE.Mesh(dashGeometry, paint);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, y + 0.035, z);
      group.add(dash);
    }
  }

  scene.add(group);
  return group;
}
