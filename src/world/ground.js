// The huge flat ground, split into two banks so the river has a real channel.
//
// The ground collider is built from 250-unit tiles rather than one giant box.
// A single 4 km box loses precision in a 32-bit physics world: the character
// sinks into it and slides along at a fraction of its speed. Tiles keep every
// contact local and exact.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { makeGroundTexture } from '../core/textures.js';

const TILE = 250;

export function createGround(scene, physics) {
  const half = CONFIG.world.halfExtent;
  const riverHalf = CONFIG.river.halfWidth;
  const thickness = 14;

  const texture = makeGroundTexture();
  // UVs below already scale by world size; a texture repeat on top of
  // that would double-scale the noise into shimmering aliasing.
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xa8adb4,
    roughness: 0.96,
    metalness: 0.02,
  });

  const bankWidth = half - riverHalf;
  const group = new THREE.Group();
  group.name = 'ground';

  // Visual slabs: one per bank, cheap and seam-free.
  for (const side of [-1, 1]) {
    const geometry = new THREE.BoxGeometry(bankWidth, thickness, half * 2);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * (bankWidth / 18), uv.getY(i) * ((half * 2) / 18));
    }
    uv.needsUpdate = true;

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(side * (riverHalf + bankWidth / 2), -thickness / 2, 0);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Physics: tiled colliders for both banks.
  for (const side of [-1, 1]) {
    const inner = side * riverHalf;
    const outer = side * half;
    const from = Math.min(inner, outer);
    const to = Math.max(inner, outer);

    for (let x = from; x < to - 0.01; x += TILE) {
      const width = Math.min(TILE, to - x);
      for (let z = -half; z < half - 0.01; z += TILE) {
        const depth = Math.min(TILE, half - z);
        physics.addFixedBox(
          { x: x + width / 2, y: -thickness / 2, z: z + depth / 2 },
          { x: width / 2, y: thickness / 2, z: depth / 2 },
          { friction: 1 },
        );
      }
    }
  }

  // River bed, also tiled, well below the water surface.
  const bedGeometry = new THREE.BoxGeometry(riverHalf * 2, 2, half * 2);
  const bedMaterial = new THREE.MeshStandardMaterial({ color: 0x3c4a44, roughness: 1 });
  const bed = new THREE.Mesh(bedGeometry, bedMaterial);
  bed.position.set(0, CONFIG.river.bedY - 1, 0);
  bed.receiveShadow = true;
  group.add(bed);

  for (let z = -half; z < half - 0.01; z += TILE) {
    const depth = Math.min(TILE, half - z);
    physics.addFixedBox(
      { x: 0, y: CONFIG.river.bedY - 1, z: z + depth / 2 },
      { x: riverHalf, y: 1, z: depth / 2 },
      { friction: 1 },
    );
  }

  // Invisible walls at the far edge so the player cannot walk off the world.
  const wallHeight = 200;
  const edges = [
    { fixed: 'z', at: half, sign: 1 },
    { fixed: 'z', at: -half, sign: -1 },
    { fixed: 'x', at: half, sign: 1 },
    { fixed: 'x', at: -half, sign: -1 },
  ];
  for (const edge of edges) {
    for (let c = -half; c < half - 0.01; c += TILE) {
      const span = Math.min(TILE, half - c);
      const center = c + span / 2;
      const position =
        edge.fixed === 'z'
          ? { x: center, y: wallHeight / 2, z: edge.at }
          : { x: edge.at, y: wallHeight / 2, z: center };
      const halfExtents =
        edge.fixed === 'z'
          ? { x: span / 2, y: wallHeight / 2, z: 2 }
          : { x: 2, y: wallHeight / 2, z: span / 2 };
      physics.addFixedBox(position, halfExtents, { friction: 0.2 });
    }
  }

  scene.add(group);
  return { group, half, thickness, tile: TILE };
}
