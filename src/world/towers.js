// Landmarks: the twisted PRK Tower and a pearl-style TV tower on the east bank.

import * as THREE from '../../vendor/three.module.js';
import { addSolidBox } from './boxes.js';
import { makeWindowTexture } from '../core/textures.js';
import { quatFromEuler } from '../core/math.js';

export function createTowers(scene, physics) {
  const group = new THREE.Group();
  group.name = 'towers';
  scene.add(group);

  const glassTexture = makeWindowTexture();
  const towerMaterial = new THREE.MeshStandardMaterial({
    map: glassTexture,
    color: 0xa9c6d8,
    roughness: 0.42,
    metalness: 0.14,
  });
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0xc6cbd1,
    roughness: 0.55,
    metalness: 0.2,
  });
  const pearlMaterial = new THREE.MeshStandardMaterial({
    color: 0xe08fa8,
    roughness: 0.35,
    metalness: 0.4,
    emissive: 0x40121f,
  });

  // ---------- PRK Tower: stacked, slightly rotated segments ----------
  const towerX = 250;
  const towerZ = -180;
  const segmentCount = 11;
  const segmentHeight = 26;
  let width = 40;
  let depth = 40;
  let rotation = 0;

  // Broad base block.
  addSolidBox(scene, physics, {
    x: towerX, y: 15, z: towerZ,
    w: 64, h: 30, d: 64,
    material: frameMaterial, parent: group,
  });

  for (let i = 0; i < segmentCount; i += 1) {
    rotation += 0.055;
    const y = 30 + segmentHeight / 2 + i * segmentHeight;
    addSolidBox(scene, physics, {
      x: towerX, y, z: towerZ,
      w: width, h: segmentHeight, d: depth,
      material: towerMaterial,
      rotation: quatFromEuler(0, rotation, 0),
      parent: group,
    });
    width *= 0.955;
    depth *= 0.955;
  }

  const towerTop = 30 + segmentCount * segmentHeight;
  addSolidBox(scene, physics, {
    x: towerX, y: towerTop + 12, z: towerZ,
    w: 10, h: 24, d: 10,
    material: frameMaterial, parent: group,
  });

  // ---------- Pearl-style TV tower ----------
  const pearlX = 430;
  const pearlZ = 250;
  const columnHeight = 120;

  const columnGeometry = new THREE.CylinderGeometry(9, 14, columnHeight, 20);
  const column = new THREE.Mesh(columnGeometry, frameMaterial);
  column.position.set(pearlX, columnHeight / 2, pearlZ);
  column.castShadow = true;
  column.receiveShadow = true;
  group.add(column);
  physics.addFixedCylinder({ x: pearlX, y: columnHeight / 2, z: pearlZ }, columnHeight / 2, 12);

  const spheres = [
    { radius: 21, y: 150 },
    { radius: 16, y: 212 },
    { radius: 12, y: 262 },
  ];
  for (const sphere of spheres) {
    const geometry = new THREE.SphereGeometry(sphere.radius, 24, 16);
    const mesh = new THREE.Mesh(geometry, pearlMaterial);
    mesh.position.set(pearlX, sphere.y, pearlZ);
    mesh.castShadow = true;
    group.add(mesh);
    physics.addFixedBall({ x: pearlX, y: sphere.y, z: pearlZ }, sphere.radius);
  }

  const spireHeight = 90;
  const spireGeometry = new THREE.CylinderGeometry(0.8, 3, spireHeight, 12);
  const spire = new THREE.Mesh(spireGeometry, frameMaterial);
  spire.position.set(pearlX, 274 + spireHeight / 2, pearlZ);
  spire.castShadow = true;
  group.add(spire);
  physics.addFixedCylinder(
    { x: pearlX, y: 274 + spireHeight / 2, z: pearlZ },
    spireHeight / 2,
    2.5,
  );

  // Connecting legs between the column and the spheres.
  const legMaterial = frameMaterial;
  for (const side of [-1, 1]) {
    for (const sphere of spheres.slice(0, 2)) {
      const legGeometry = new THREE.CylinderGeometry(1.2, 1.2, sphere.radius * 1.6, 8);
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      leg.position.set(pearlX + side * sphere.radius * 0.8, sphere.y, pearlZ);
      leg.rotation.z = Math.PI / 2;
      group.add(leg);
    }
  }

  return { group, prkTower: { x: towerX, z: towerZ, top: towerTop }, pearlTower: { x: pearlX, z: pearlZ } };
}
