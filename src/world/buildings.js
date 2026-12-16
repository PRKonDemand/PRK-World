// Shanghai-inspired city blocks.
// West bank: the Bund - stone facades along the waterfront, mid-rise behind.
// East bank: Pudong - glass towers, tallest near the river.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { addSolidBox } from './boxes.js';
import { makeWindowTexture, makeFacadeTexture } from '../core/textures.js';
import { mulberry32, randRange, randInt, pick } from '../core/math.js';

// Both bridge crossings need a clear corridor, ramps included.
const BRIDGE_CORRIDORS = [0, -520];
const BRIDGE_CORRIDOR_HALF_WIDTH = 46;
// Landmark towers need clear ground, otherwise a grid block can grow into them.
const LANDMARK_KEEPOUT = [
  { x: 250, z: -180, r: 110 },
  { x: 430, z: 250, r: 95 },
];

export function createBuildings(scene, physics) {
  const random = mulberry32(CONFIG.world.seed);
  const windowTexture = makeWindowTexture();
  const facadeTexture = makeFacadeTexture();

  const group = new THREE.Group();
  group.name = 'buildings';
  scene.add(group);

  // A varied but coordinated palette keeps the skyline from looking monochrome.
  const glassMaterials = [0x78a9c8, 0x4f91a8, 0x91b8c4, 0x8c9bb8, 0xb09a78].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        map: windowTexture,
        color,
        roughness: 0.48,
        metalness: 0.18,
        emissive: 0x101a25,
        emissiveIntensity: 0.8,
      }),
  );

  const stoneMaterials = [0xd8c5a5, 0xc98f70, 0xb9b49a, 0xd2b7a0, 0xaebcaa, 0xe0d4bd].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        map: facadeTexture,
        color,
        roughness: 0.82,
        metalness: 0.04,
      }),
  );

  const roofMaterials = [0x505b66, 0x66564f, 0x53645f, 0x6b6255].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
  );
  const roofMaterial = roofMaterials[0];
  const corniceMaterial = new THREE.MeshStandardMaterial({ color: 0xe8ddc9, roughness: 0.75 });
  const podiumAccentMaterials = [0x647f91, 0x8a705f, 0x667d72].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.08 }),
  );

  const { halfExtent, blockSize, streetWidth } = CONFIG.city;
  const riverHalf = CONFIG.river.halfWidth;
  // Footprints (podium included) must stay inside their block so buildings
  // never grow across the streets between blocks.
  const maxFootprint = blockSize - streetWidth - 28;
  const reserved = (x, z) => {
    for (const corridorZ of BRIDGE_CORRIDORS) {
      if (Math.abs(z - corridorZ) < BRIDGE_CORRIDOR_HALF_WIDTH && Math.abs(x) < 260) {
        return true;
      }
    }
    // Keep the player spawn clear.
    if (Math.hypot(x - CONFIG.player.startX, z - CONFIG.player.startZ) < 70) return true;
    for (const zone of LANDMARK_KEEPOUT) {
      if (Math.hypot(x - zone.x, z - zone.z) < zone.r) return true;
    }
    return false;
  };

  let count = 0;

  function addTower(x, z, width, depth, height, style) {
    const glass = style === 'glass';
    const material = glass ? pick(random, glassMaterials) : pick(random, stoneMaterials);

    // Podium at street level.
    const podiumHeight = glass ? randRange(random, 6, 12) : randRange(random, 4, 8);
    const podiumWidth = width * randRange(random, 1.05, 1.18);
    const podiumDepth = depth * randRange(random, 1.05, 1.18);
    addSolidBox(scene, physics, {
      x, y: podiumHeight / 2, z,
      w: podiumWidth, h: podiumHeight, d: podiumDepth,
      material: glass ? pick(random, podiumAccentMaterials) : material,
      parent: group,
    });

    // Main shaft, sometimes in two setbacks so the skyline is not a box field.
    // Each tier takes a share of the height that is actually left, and the
    // final tier takes exactly the remainder, so the tower tops out at the
    // requested height instead of overshooting it.
    const tiers = height > 90 ? randInt(random, 2, 3) : randInt(random, 1, 2);
    let baseY = podiumHeight;
    let tierWidth = width;
    let tierDepth = depth;

    for (let tier = 0; tier < tiers; tier += 1) {
      const remainingHeight = height - baseY;
      if (remainingHeight <= 0) break;
      const share = tier === tiers - 1 ? 1 : randRange(random, 0.45, 0.7);
      const tierHeight = Math.min(remainingHeight, Math.max(8, remainingHeight * share));
      addSolidBox(scene, physics, {
        x, y: baseY + tierHeight / 2, z,
        w: tierWidth, h: tierHeight, d: tierDepth,
        material, parent: group,
      });
      baseY += tierHeight;
      tierWidth *= randRange(random, 0.72, 0.9);
      tierDepth *= randRange(random, 0.72, 0.9);
    }

    // Roof cap (no collider - it is only a visual lip).
    addSolidBox(scene, physics, {
      x, y: baseY + 1, z,
      w: tierWidth * 1.05, h: 2, d: tierDepth * 1.05,
      material: glass ? pick(random, roofMaterials) : roofMaterial, collider: false, parent: group,
    });

    count += 1;
  }

  // --- The Bund: a continuous wall of stone facades facing the river ---
  const bundX = -(riverHalf + 46);
  for (let z = -880; z <= 880; z += 58) {
    const x = bundX + randRange(random, -8, 8);
    const zz = z + randRange(random, -5, 5);
    if (reserved(x, zz)) continue;
    const depth = randRange(random, 32, 40);
    const width = randRange(random, 36, 50);
    const height = randRange(random, 22, 40);

    addSolidBox(scene, physics, {
      x, y: height / 2, z: zz,
      w: depth, h: height, d: width,
      material: pick(random, stoneMaterials), parent: group,
    });
    // Cornice and roof block give the old buildings their silhouette.
    addSolidBox(scene, physics, {
      x, y: height + 0.8, z: zz,
      w: depth * 1.08, h: 1.6, d: width * 1.05,
      material: corniceMaterial, collider: false, parent: group,
    });
    if (random() > 0.5) {
      const capHeight = randRange(random, 5, 11);
      addSolidBox(scene, physics, {
        x, y: height + capHeight / 2 + 1.6, z: zz,
        w: depth * 0.55, h: capHeight, d: width * 0.5,
        material: pick(random, stoneMaterials), parent: group,
      });
    }
    count += 1;
  }

  // Building columns sit at block centres, halfway between the road lines
  // (roads run at x = -220, 170, 300, ... and z = -870, -740, ...), so the
  // street grid stays clear for walking and, later, driving.
  const blockCentresZ = [];
  for (let z = -805; z <= 805; z += blockSize) blockCentresZ.push(z);

  // --- West grid: mid-rise blocks behind the Bund ---
  for (let x = -285; x > -halfExtent; x -= blockSize) {
    for (const z of blockCentresZ) {
      const bx = x + randRange(random, -5, 5);
      const bz = z + randRange(random, -5, 5);
      if (reserved(bx, bz)) continue;
      if (random() < 0.12) continue; // occasional open lot / park

      const width = randRange(random, 34, maxFootprint);
      const depth = randRange(random, 34, maxFootprint);
      const far = Math.abs(bx) > 500;
      const height = far ? randRange(random, 30, 95) : randRange(random, 24, 62);
      addTower(bx, bz, width, depth, height, random() > 0.65 ? 'glass' : 'stone');
    }
  }

  // --- East grid: Pudong. Tallest towers stand closest to the water. ---
  for (let x = 235; x < halfExtent; x += blockSize) {
    for (const z of blockCentresZ) {
      const bx = x + randRange(random, -5, 5);
      const bz = z + randRange(random, -5, 5);
      if (reserved(bx, bz)) continue;
      if (random() < 0.08) continue;

      const width = randRange(random, 34, maxFootprint);
      const depth = randRange(random, 34, maxFootprint);
      const nearRiver = bx < 420;
      const height = nearRiver ? randRange(random, 90, 230) : randRange(random, 45, 150);
      addTower(bx, bz, width, depth, height, 'glass');
    }
  }

  return { group, count };
}
