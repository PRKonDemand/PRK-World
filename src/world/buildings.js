// Shanghai-inspired city blocks.
// West bank: the Bund - stone facades along the waterfront, mid-rise behind.
// East bank: Pudong - glass towers, tallest near the river.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { addSolidBox } from './boxes.js';
import { makeWindowTexture, makeFacadeTexture } from '../core/textures.js';
import { mulberry32, randRange, randInt, pick } from '../core/math.js';

const BRIDGE_CORRIDOR = 46;
// Landmark towers need clear ground, otherwise a grid block can grow into them.
const LANDMARK_KEEPOUT = [
  { x: 250, z: -180, r: 92 },
  { x: 430, z: 250, r: 74 },
];

export function createBuildings(scene, physics) {
  const random = mulberry32(CONFIG.world.seed);
  const windowTexture = makeWindowTexture();
  const facadeTexture = makeFacadeTexture();

  const group = new THREE.Group();
  group.name = 'buildings';
  scene.add(group);

  const glassMaterials = [0x9dc0d6, 0x7fa3b8, 0xb0c4d0, 0x8c9fae].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        map: windowTexture,
        color,
        roughness: 0.55,
        metalness: 0.12,
        emissive: 0x0b0d12,
        emissiveIntensity: 1,
      }),
  );

  const stoneMaterials = [0xd8cfbc, 0xcac0ac, 0xc2b8a5, 0xded5c4].map(
    (color) =>
      new THREE.MeshStandardMaterial({
        map: facadeTexture,
        color,
        roughness: 0.85,
        metalness: 0.05,
      }),
  );

  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x555b62, roughness: 0.8 });
  const corniceMaterial = new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.75 });

  const { halfExtent, blockSize, streetWidth } = CONFIG.city;
  const riverHalf = CONFIG.river.halfWidth;
  const maxFootprint = blockSize - streetWidth - 14;
  const reserved = (x, z) => {
    if (Math.abs(z) < BRIDGE_CORRIDOR && Math.abs(x) < 260) return true;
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
      material: glass ? roofMaterial : material,
      parent: group,
    });

    // Main shaft, sometimes in two setbacks so the skyline is not a box field.
    const tiers = height > 90 ? randInt(random, 2, 3) : randInt(random, 1, 2);
    let baseY = podiumHeight;
    let tierWidth = width;
    let tierDepth = depth;
    const totalRemaining = height - podiumHeight;

    for (let tier = 0; tier < tiers; tier += 1) {
      const share = tier === tiers - 1 ? 1 : randRange(random, 0.45, 0.7);
      const tierHeight = Math.max(8, totalRemaining * share);
      addSolidBox(scene, physics, {
        x, y: baseY + tierHeight / 2, z,
        w: tierWidth, h: tierHeight, d: tierDepth,
        material, parent: group,
      });
      baseY += tierHeight;
      tierWidth *= randRange(random, 0.72, 0.9);
      tierDepth *= randRange(random, 0.72, 0.9);
      if (baseY > height) break;
    }

    // Roof cap (no collider - it is only a visual lip).
    addSolidBox(scene, physics, {
      x, y: baseY + 1, z,
      w: tierWidth * 1.05, h: 2, d: tierDepth * 1.05,
      material: roofMaterial, collider: false, parent: group,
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

  // --- West grid: mid-rise blocks behind the Bund ---
  for (let x = -(riverHalf + 150); x > -halfExtent; x -= blockSize) {
    for (let z = -880; z <= 880; z += blockSize) {
      const bx = x + randRange(random, -14, 14);
      const bz = z + randRange(random, -14, 14);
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
  for (let x = riverHalf + 110; x < halfExtent; x += blockSize) {
    for (let z = -880; z <= 880; z += blockSize) {
      const bx = x + randRange(random, -14, 14);
      const bz = z + randRange(random, -14, 14);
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
