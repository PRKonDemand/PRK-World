// The river: animated water, riverfront walkway, railings, exit ramps,
// boats travelling both lanes, and the query the player uses to swim.
// Walkway and railings are solid, so the player cannot walk through the
// fence - the exit ramps (and jumping over) are the way in and out.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { makeWaterNormalTexture } from '../core/textures.js';
import { quatFromEuler } from '../core/math.js';

const TILE = 250;
// Gaps in the railing with a ramp down into the water, so a swimmer can
// always get back out on either bank.
const EXIT_RAMP_Z = [-780, -260, 260, 780];
const EXIT_GAP_HALF_WIDTH = 5;

export function createRiver(scene, physics) {
  const { halfWidth, waterY, length } = CONFIG.river;

  const normalMap = makeWaterNormalTexture();
  normalMap.repeat.set(12, 220);

  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x2f6b86,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.9,
    normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    envMapIntensity: 0.9,
  });

  // Segmented plane so the surface itself can wave, not just the normals.
  const waterGeometry = new THREE.PlaneGeometry(halfWidth * 2, length, 16, 128);
  const waterPositions = waterGeometry.attributes.position;
  const waterBase = new Float32Array(waterPositions.array);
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

  // Railing runs between the exit-ramp gaps.
  const railingSegments = [];
  let segmentStart = -length / 2;
  for (const exitZ of EXIT_RAMP_Z) {
    railingSegments.push({ from: segmentStart, to: exitZ - EXIT_GAP_HALF_WIDTH });
    segmentStart = exitZ + EXIT_GAP_HALF_WIDTH;
  }
  railingSegments.push({ from: segmentStart, to: length / 2 });

  for (const side of [-1, 1]) {
    const walkway = new THREE.Mesh(
      new THREE.BoxGeometry(walkwayWidth, walkwayHeight, length),
      walkwayMaterial,
    );
    walkway.position.set(side * (halfWidth + walkwayWidth / 2), walkwayHeight / 2, 0);
    walkway.receiveShadow = true;
    scene.add(walkway);

    for (const segment of railingSegments) {
      const segmentLength = segment.to - segment.from;
      if (segmentLength <= 0) continue;
      const railing = new THREE.Mesh(
        new THREE.BoxGeometry(railingThickness, railingHeight, segmentLength),
        railingMaterial,
      );
      railing.position.set(
        side * (halfWidth - railingThickness / 2),
        0.8,
        (segment.from + segment.to) / 2,
      );
      railing.castShadow = true;
      scene.add(railing);
    }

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
    }
    for (const segment of railingSegments) {
      for (let z = segment.from; z < segment.to - 0.01; z += TILE) {
        const depth = Math.min(TILE, segment.to - z);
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

    // Exit ramps: a gentle slope from below the surface up to the walkway,
    // aligned with each railing gap.
    const rampRun = 18;
    const rampRise = 1.5;
    const rampLength = Math.hypot(rampRun, rampRise);
    const rampAngle = Math.atan2(rampRise, rampRun);
    for (const exitZ of EXIT_RAMP_Z) {
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(rampLength, 0.6, EXIT_GAP_HALF_WIDTH * 2 - 4),
        walkwayMaterial,
      );
      ramp.position.set(side * (halfWidth - rampRun / 2), -0.55, exitZ);
      ramp.rotation.z = side * rampAngle;
      ramp.receiveShadow = true;
      ramp.castShadow = true;
      scene.add(ramp);
      physics.addFixedBox(
        { x: side * (halfWidth - rampRun / 2), y: -0.55, z: exitZ },
        { x: rampLength / 2, y: 0.3, z: EXIT_GAP_HALF_WIDTH - 2 },
        { rotation: quatFromEuler(0, 0, side * rampAngle), friction: 1 },
      );
    }
  }

  // --- Boats: two lanes, kinematic colliders, gentle buoyancy motion. ---
  const cabinMaterial = new THREE.MeshStandardMaterial({ color: 0xf0f2f4, roughness: 0.6 });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x1d2c3a,
    roughness: 0.25,
    metalness: 0.2,
    envMapIntensity: 0.9,
  });
  const deckMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6f52, roughness: 0.85 });
  const wakeMaterial = new THREE.MeshBasicMaterial({
    color: 0xdff2fa,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });

  function makeBoat({ x, z, direction, speed, color, phase }) {
    const group = new THREE.Group();
    group.name = 'boat';
    const hullMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.5, 17), hullMaterial);
    hull.position.y = 0.55;
    group.add(hull);

    const bowGeometry = new THREE.ConeGeometry(2.8, 5.5, 4);
    bowGeometry.rotateX(Math.PI / 2); // tip towards +Z (local forward)
    bowGeometry.rotateY(Math.PI / 4);
    const bow = new THREE.Mesh(bowGeometry, hullMaterial);
    bow.position.set(0, 0.55, 11.2);
    bow.scale.y = 0.55;
    group.add(bow);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(5, 0.25, 15.5), deckMaterial);
    deck.position.y = 1.4;
    group.add(deck);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.7, 6), cabinMaterial);
    cabin.position.set(0, 2.35, -1);
    group.add(cabin);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(4.32, 0.7, 5.2), glassMaterial);
    windows.position.set(0, 2.62, -1);
    group.add(windows);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.25, 6.6), hullMaterial);
    roof.position.set(0, 3.32, -1);
    group.add(roof);

    const wake = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 22), wakeMaterial);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0, 0.18, -19);
    group.add(wake);

    group.traverse((object) => {
      if (object.isMesh && object !== wake) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    group.position.set(x, waterY, z);
    group.rotation.y = direction > 0 ? 0 : Math.PI;
    scene.add(group);

    const RAPIER = physics.RAPIER;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, waterY, z);
    const body = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(2.9, 1.1, 10.5)
      .setTranslation(0, 0.7, 0)
      .setFriction(0.6);
    physics.world.createCollider(colliderDesc, body);

    return { group, body, x, z, direction, speed, phase };
  }

  const boats = [
    makeBoat({ x: -36, z: -1500, direction: 1, speed: 7, color: 0xb8433a, phase: 0 }),
    makeBoat({ x: -36, z: -200, direction: 1, speed: 9, color: 0x2f6fb8, phase: 2.1 }),
    makeBoat({ x: -36, z: 1100, direction: 1, speed: 8, color: 0x2e8b6e, phase: 4.2 }),
    makeBoat({ x: 36, z: -1000, direction: -1, speed: 8, color: 0xe0e4e8, phase: 1.3 }),
    makeBoat({ x: 36, z: 300, direction: -1, speed: 7, color: 0xd98a2b, phase: 3.4 }),
    makeBoat({ x: 36, z: 1600, direction: -1, speed: 10, color: 0x5b4a8a, phase: 5.5 }),
  ];

  function contains(x, z) {
    return Math.abs(x) < halfWidth && Math.abs(z) < length / 2;
  }

  let elapsed = 0;
  let frame = 0;
  function update(dt) {
    elapsed += dt;
    frame += 1;
    // Flow towards -Z, with a gentle sideways drift.
    normalMap.offset.y -= dt * 0.06;
    normalMap.offset.x = Math.sin(elapsed * 0.15) * 0.02;
    water.position.y = waterY + Math.sin(elapsed * 0.9) * 0.06;

    // Real surface waves on the segmented plane.
    for (let i = 0; i < waterPositions.count; i += 1) {
      const baseX = waterBase[i * 3];
      const baseY = waterBase[i * 3 + 1];
      const wave =
        Math.sin(baseX * 0.18 + elapsed * 1.7) * 0.05 +
        Math.cos(baseY * 0.045 + elapsed * 1.15) * 0.06;
      waterPositions.setZ(i, wave);
    }
    waterPositions.needsUpdate = true;
    if (frame % 2 === 0) waterGeometry.computeVertexNormals();

    // Boats travel their lanes, wrap at the world edge, and ride the water
    // with bob, pitch and roll. Colliders follow the same motion.
    for (const boat of boats) {
      boat.z += boat.direction * boat.speed * dt;
      if (boat.z > length / 2 - 40) boat.z = -length / 2 + 40;
      if (boat.z < -length / 2 + 40) boat.z = length / 2 - 40;

      const bobY = waterY + Math.sin(elapsed * 1.3 + boat.phase) * 0.12;
      const pitch = Math.sin(elapsed * 0.9 + boat.phase) * 0.025;
      const roll = Math.sin(elapsed * 1.1 + boat.phase) * 0.035;
      const yaw = boat.direction > 0 ? 0 : Math.PI;

      boat.group.position.set(boat.x, bobY, boat.z);
      boat.group.rotation.set(pitch, yaw, roll);
      boat.body.setNextKinematicTranslation({ x: boat.x, y: bobY, z: boat.z });
      boat.body.setNextKinematicRotation(quatFromEuler(pitch, yaw, roll));
    }
  }

  return { water, waterY, halfWidth, boats, contains, update };
}
