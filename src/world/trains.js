// Riverfront trains: two tracks, one on each bank, with a locomotive and
// four carriages running each direction. Clean procedural side textures,
// cast/receive shadows, spinning wheels and kinematic colliders per carriage
// so the train is solid to the player.

import * as THREE from '../../vendor/three.module.js';
import { makeTrainSideTexture } from '../core/textures.js';
import { quatFromEuler } from '../core/math.js';

const TRACKS = [
  { x: -92, direction: 1, speed: 21, base: '#e8edf2', stripe: '#1f7fd4', startZ: -900 },
  { x: 96, direction: -1, speed: 18, base: '#f2e9e4', stripe: '#c8452c', startZ: 700 },
];
const CAR_COUNT = 5;
const CAR_LENGTH = 18;
const CAR_GAP = 1.2;

function buildTrack(scene, x) {
  const group = new THREE.Group();
  group.name = 'railway-track';

  const bed = new THREE.Mesh(
    new THREE.BoxGeometry(5, 0.12, 4000),
    new THREE.MeshStandardMaterial({ color: 0x4c4a46, roughness: 1 }),
  );
  bed.position.set(x, 0.06, 0);
  bed.receiveShadow = true;
  group.add(bed);

  const sleeperGeometry = new THREE.BoxGeometry(2.7, 0.12, 0.72);
  const sleeperMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3129, roughness: 0.95 });
  const sleeperCount = 1000;
  const sleepers = new THREE.InstancedMesh(sleeperGeometry, sleeperMaterial, sleeperCount);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < sleeperCount; i += 1) {
    matrix.makeTranslation(x, 0.16, -1998 + i * 4);
    sleepers.setMatrixAt(i, matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.receiveShadow = true;
  group.add(sleepers);

  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0xb9c2ca,
    roughness: 0.32,
    metalness: 0.85,
    envMapIntensity: 0.9,
  });
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 4000), railMaterial);
    rail.position.set(x + side * 0.75, 0.3, 0);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);
  }

  scene.add(group);
  return group;
}

function buildTrain(scene, physics, config) {
  const sideTexture = makeTrainSideTexture(config.base, config.stripe);
  const sideMaterial = new THREE.MeshStandardMaterial({
    map: sideTexture,
    roughness: 0.42,
    metalness: 0.12,
    envMapIntensity: 0.8,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.6 });
  const underMaterial = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.9 });
  const endMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.stripe),
    roughness: 0.45,
    metalness: 0.1,
  });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x14202c,
    roughness: 0.2,
    metalness: 0.25,
    envMapIntensity: 1,
  });
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x2b3036,
    roughness: 0.45,
    metalness: 0.7,
  });
  // BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z.
  const bodyMaterials = [
    sideMaterial, sideMaterial, roofMaterial, underMaterial, endMaterial, endMaterial,
  ];

  const group = new THREE.Group();
  group.name = 'train';
  const wheels = [];
  const cars = [];

  for (let carIndex = 0; carIndex < CAR_COUNT; carIndex += 1) {
    const car = new THREE.Group();
    const offsetZ = -carIndex * (CAR_LENGTH + CAR_GAP);
    car.position.z = offsetZ;

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.1, CAR_LENGTH),
      bodyMaterials,
    );
    body.position.y = 2.15;
    car.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3, 0.28, CAR_LENGTH - 0.6), roofMaterial);
    roof.position.y = 3.82;
    car.add(roof);

    for (const bogieZ of [-6, 6]) {
      const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 3.2), underMaterial);
      bogie.position.set(0, 0.45, bogieZ);
      car.add(bogie);
      for (const wheelX of [-0.75, 0.75]) {
        for (const wheelZ of [-1, 1]) {
          const wheelGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 18);
          wheelGeometry.rotateZ(Math.PI / 2);
          const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
          wheel.position.set(wheelX, 0.42, bogieZ + wheelZ);
          car.add(wheel);
          wheels.push(wheel);
        }
      }
    }

    if (carIndex === 0) {
      // Locomotive cab front: windshield and headlights.
      const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.05), glassMaterial);
      windshield.position.set(0, 2.85, CAR_LENGTH / 2 + 0.02);
      car.add(windshield);
      const lightMaterial = new THREE.MeshStandardMaterial({
        color: 0xfff6d8,
        emissive: 0xffedb5,
        emissiveIntensity: 2.2,
      });
      for (const lightX of [-1.05, 1.05]) {
        const light = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), lightMaterial);
        light.position.set(lightX, 1.45, CAR_LENGTH / 2 + 0.05);
        car.add(light);
      }
    }

    car.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    group.add(car);

    const RAPIER = physics.RAPIER;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      config.x, 0, config.startZ,
    );
    const physicsBody = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.cuboid(1.7, 1.95, CAR_LENGTH / 2)
      .setTranslation(0, 1.95, 0)
      .setFriction(0.6);
    physics.world.createCollider(colliderDesc, physicsBody);
    cars.push({ offsetZ, physicsBody });
  }

  group.position.set(config.x, 0, config.startZ);
  group.rotation.y = config.direction > 0 ? 0 : Math.PI;
  scene.add(group);

  return { ...config, z: config.startZ, group, wheels, cars, phase: Math.random() * 6 };
}

export function createTrains(scene, physics) {
  const group = new THREE.Group();
  group.name = 'trains';
  scene.add(group);

  for (const track of TRACKS) buildTrack(scene, track.x);
  const trains = TRACKS.map((track) => buildTrain(scene, physics, track));
  for (const train of trains) group.add(train.group);

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    for (const train of trains) {
      train.z += train.direction * train.speed * dt;
      if (train.z > 2150) train.z = -2150;
      if (train.z < -2150) train.z = 2150;

      const bobY = Math.sin(elapsed * 7 + train.phase) * 0.015;
      train.group.position.set(train.x, bobY, train.z);
      for (const wheel of train.wheels) {
        wheel.rotation.x += (train.direction * train.speed * dt) / 0.42;
      }
      const yaw = train.direction > 0 ? 0 : Math.PI;
      for (const car of train.cars) {
        const worldZ = train.z + train.direction * car.offsetZ;
        car.physicsBody.setNextKinematicTranslation({ x: train.x, y: bobY, z: worldZ });
        car.physicsBody.setNextKinematicRotation(quatFromEuler(0, yaw, 0));
      }
    }
  }

  return { group, trains, update };
}
