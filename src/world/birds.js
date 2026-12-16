// Birds circling above the city. Visual only - they never touch the physics
// world, so they can never block or push the player.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { mulberry32, randRange } from '../core/math.js';

export function createBirds(scene) {
  const random = mulberry32(CONFIG.world.seed + 77);
  const group = new THREE.Group();
  group.name = 'birds';
  scene.add(group);

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x2b2f36,
    roughness: 0.8,
    side: THREE.DoubleSide,
  });

  const bodyGeometry = new THREE.ConeGeometry(0.45, 1.8, 6);
  bodyGeometry.rotateX(-Math.PI / 2); // cone tip points along -Z (forward)
  const wingGeometry = new THREE.PlaneGeometry(2.4, 0.7);
  wingGeometry.translate(1.2, 0, 0); // pivot at the body

  const flocks = [
    { centerX: -120, centerZ: 40, radius: 190, height: 78 },
    { centerX: 240, centerZ: -120, radius: 260, height: 120 },
    { centerX: 60, centerZ: 380, radius: 150, height: 60 },
  ];

  const birds = [];
  for (let i = 0; i < CONFIG.birds.count; i += 1) {
    const flock = flocks[i % flocks.length];
    const bird = new THREE.Group();

    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bird.add(body);

    const leftWing = new THREE.Mesh(wingGeometry, bodyMaterial);
    leftWing.scale.x = -1;
    bird.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeometry, bodyMaterial);
    bird.add(rightWing);

    group.add(bird);

    birds.push({
      object: bird,
      leftWing,
      rightWing,
      centerX: flock.centerX + randRange(random, -40, 40),
      centerZ: flock.centerZ + randRange(random, -40, 40),
      radius: flock.radius * randRange(random, 0.7, 1.3),
      height: flock.height + randRange(random, -12, 18),
      angle: random() * Math.PI * 2,
      speed: CONFIG.birds.speed * randRange(random, 0.7, 1.3),
      flapSpeed: randRange(random, 7, 12),
      flapPhase: random() * Math.PI * 2,
      direction: random() > 0.5 ? 1 : -1,
      bob: randRange(random, 1.5, 4),
    });
  }

  let elapsed = 0;

  function update(dt) {
    elapsed += dt;
    for (const bird of birds) {
      bird.angle += (bird.speed / bird.radius) * dt * bird.direction;

      const x = bird.centerX + Math.cos(bird.angle) * bird.radius;
      const z = bird.centerZ + Math.sin(bird.angle) * bird.radius;
      const y = bird.height + Math.sin(elapsed * 0.6 + bird.flapPhase) * bird.bob;

      bird.object.position.set(x, y, z);

      // Face along the flight path (tangent of the circle).
      const tangentX = -Math.sin(bird.angle) * bird.direction;
      const tangentZ = Math.cos(bird.angle) * bird.direction;
      bird.object.rotation.y = Math.atan2(-tangentX, -tangentZ);

      // Bank slightly into the turn.
      bird.object.rotation.z = -0.28 * bird.direction;

      const flap = Math.sin(elapsed * bird.flapSpeed + bird.flapPhase) * 0.55;
      bird.leftWing.rotation.z = -flap;
      bird.rightWing.rotation.z = flap;
    }
  }

  return { group, birds, update };
}
