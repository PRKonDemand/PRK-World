// The river: water surface, riverfront walkway, railings, and the query the
// player uses to swim. Walkway and railings are solid, so the player cannot
// walk through the fence - jumping over it is the way in.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { makeWaterNormalTexture } from '../core/textures.js';

const TILE = 250;

export function createRiver(scene, physics) {
  const { halfWidth, waterY, length } = CONFIG.river;

  const normalMap = makeWaterNormalTexture();
  normalMap.repeat.set(12, 220);

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x2f6b86,
    roughness: 0.22,
    metalness: 0.15,
    transparent: true,
    opacity: 0.92,
    normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });

  const waterGeometry = new THREE.PlaneGeometry(halfWidth * 2, length, 1, 1);
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, waterY, 0);
  water.receiveShadow = true;
  water.name = 'river-water';
  scene.add(water);

  const walkwayWidth = 10;
  const walkwayHeight = 0.5;
  const railingHeight = 1.1;
  const railingThickness = 0.35;

  const walkwayMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9b3a6,
    roughness: 0.9,
  });
  const railingMaterial = new THREE.MeshStandardMaterial({
    color: 0x8f8a7d,
    roughness: 0.7,
    metalness: 0.3,
  });

  for (const side of [-1, 1]) {
    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(walkwayWidth, walkwayHeight, length),
      walkwayMaterial,
    );
    walkway.position.set(side * (halfWidth + walkwayWidth / 2), walkwayHeight / 2, 0);
    walkway.receiveShadow = true;
    scene.add(walkway);

    const railing = new THREE.Mesh(
      new THREE.BoxGeometry(railingThickness, railingHeight, length),
      railingMaterial,
    );
    railing.position.set(side * (halfWidth - railingThickness / 2), 0.8, 0);
    railing.castShadow = true;
    scene.add(railing);

    // Colliders are tiled: one 4 km long box would lose precision.
    for (let z = -length / 2; z < length / 2 - 0.01; z += TILE) {
      const depth = Math.min(TILE, length / 2 - z);
      physics.addFixedBox(
        {
          x: side * (halfWidth + walkwayWidth / 2),
          y: walkwayHeight / 2,
          z: z + depth / 2,
        },
        { x: walkwayWidth / 2, y: walkwayHeight / 2, z: depth / 2 },
        { friction: 1 },
      );
      physics.addFixedBox(
        {
          x: side * (halfWidth - railingThickness / 2),
          y: 0.8,
          z: z + depth / 2,
        },
        { x: railingThickness / 2, y: railingHeight / 2, z: depth / 2 },
        { friction: 0.5 },
      );
    }
  }

  function contains(x, z) {
    return Math.abs(x) < halfWidth && Math.abs(z) < length / 2;
  }

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    // Flow towards -Z, with a gentle sideways drift.
    normalMap.offset.y -= dt * 0.06;
    normalMap.offset.x = Math.sin(elapsed * 0.15) * 0.02;
    water.position.y = waterY + Math.sin(elapsed * 0.9) * 0.06;
  }

  return { water, waterY, halfWidth, contains, update };
}
