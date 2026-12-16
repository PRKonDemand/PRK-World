// The player: a capsule driven by Rapier's kinematic character controller.
// The controller slides along walls, steps over kerbs and never tunnels
// through geometry, because every move is swept against the physics world.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { damp } from '../core/math.js';

const FLY_VERTICAL_SPEED = 9;

export class Player {
  constructor(physics, scene, river) {
    this.physics = physics;
    this.river = river;
    const RAPIER = physics.RAPIER;

    this.radius = CONFIG.player.radius;
    this.halfHeight = CONFIG.player.halfHeight;
    this.position = new THREE.Vector3(
      CONFIG.player.startX,
      CONFIG.player.startY,
      CONFIG.player.startZ,
    );
    this.velocityY = 0;
    this.grounded = false;
    this.swimming = false;
    this.jumpBuffer = 0;
    this.facing = Math.PI / 2;
    this.facingTarget = this.facing;

    // Visual capsule.
    const geometry = new THREE.CapsuleGeometry(this.radius, this.halfHeight * 2, 8, 16);
    const material = new THREE.MeshStandardMaterial({
      color: 0x2f7fd4,
      roughness: 0.4,
      metalness: 0.15,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    // A small white nose so the facing direction is readable.
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
    );
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.15, -(this.radius + 0.1));
    this.mesh.add(nose);

    scene.add(this.mesh);

    // Physics body: kinematic, moved by the character controller.
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      this.position.x,
      this.position.y,
      this.position.z,
    );
    this.body = physics.world.createRigidBody(bodyDesc);
    const colliderDesc = RAPIER.ColliderDesc.capsule(this.halfHeight, this.radius)
      .setFriction(0.3)
      .setRestitution(0);
    this.collider = physics.world.createCollider(colliderDesc, this.body);

    this.controller = physics.world.createCharacterController(0.02);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.enableAutostep(0.5, 0.35, true);
    this.controller.enableSnapToGround(0.6);
    this.controller.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((38 * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(80);
    this.controller.setSlideEnabled(true);
  }

  get eyePosition() {
    return this.position;
  }

  respawn() {
    this.position.set(CONFIG.player.startX, CONFIG.player.startY, CONFIG.player.startZ);
    this.velocityY = 0;
    this.jumpBuffer = 0;
    this.grounded = false;
    this.body.setTranslation(
      { x: this.position.x, y: this.position.y, z: this.position.z },
      true,
    );
    this.body.setNextKinematicTranslation({
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
    });
  }

  teleport(x, y, z) {
    this.position.set(x, y, z);
    this.velocityY = 0;
    this.jumpBuffer = 0;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setNextKinematicTranslation({ x, y, z });
  }

  // Called once per fixed physics step.
  fixedUpdate(dt, input, cameraYaw) {
    const move = input.getMoveVector();
    const overWater = this.river.contains(this.position.x, this.position.z);
    this.swimming = overWater && this.position.y < this.river.waterY + 1.4;

    const baseSpeed = input.sprint ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed;
    const speed =
      baseSpeed *
      (this.swimming && !input.flyMode ? CONFIG.player.swimSpeedScale : 1) *
      (input.flyMode ? 1.6 : 1);

    // Camera-relative movement. Direction is normalised for facing, but the
    // analogue magnitude is kept so a gentle joystick tilt walks slowly.
    const moveMagnitude = Math.min(1, Math.hypot(move.x, move.y));
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);

    let dirX = forwardX * move.y + rightX * move.x;
    let dirZ = forwardZ * move.y + rightZ * move.x;
    const length = Math.hypot(dirX, dirZ);

    let stepX = 0;
    let stepZ = 0;
    if (length > 1e-4) {
      dirX /= length;
      dirZ /= length;
      stepX = dirX * speed * moveMagnitude * dt;
      stepZ = dirZ * speed * moveMagnitude * dt;
      this.facingTarget = Math.atan2(-dirX, -dirZ);
    }

    if (input.flyMode) {
      input.consumeJump(); // Do not queue a jump for when flight is switched off.
      this.jumpBuffer = 0;
    } else {
      // Small jump buffer: pressing Space just before landing still jumps.
      if (input.consumeJump()) this.jumpBuffer = 0.15;
      else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

      if (this.jumpBuffer > 0 && this.grounded) {
        this.velocityY = CONFIG.player.jumpSpeed;
        this.grounded = false;
        this.jumpBuffer = 0;
      } else if (this.jumpBuffer > 0 && this.swimming) {
        this.velocityY = 4.5;
        this.jumpBuffer = 0;
      }
    }

    if (input.flyMode) {
      this.velocityY = input.flyVertical * FLY_VERTICAL_SPEED;
      if (input.keys.has('Space')) this.velocityY = FLY_VERTICAL_SPEED;
      if (input.keys.has('ControlLeft') || input.keys.has('ControlRight')) {
        this.velocityY = -FLY_VERTICAL_SPEED;
      }
    } else if (this.swimming) {
      // Water drag first, then buoyancy towards a floating height, so the
      // player settles at the surface instead of bobbing in and out.
      this.velocityY += (0 - this.velocityY) * Math.min(1, 3 * dt);
      if (this.position.y < this.river.waterY + 0.45) {
        this.velocityY += 26 * dt;
        if (this.velocityY > 2.5) this.velocityY = 2.5;
      }
    } else {
      this.velocityY += CONFIG.physics.gravity * dt;
    }
    if (this.velocityY < -60) this.velocityY = -60;

    const desired = { x: stepX, y: this.velocityY * dt, z: stepZ };
    this.controller.computeColliderMovement(this.collider, desired);
    const movement = this.controller.computedMovement();
    const wasGrounded = this.grounded;
    this.grounded = this.controller.computedGrounded();

    // Stopped falling: landing, or standing on ground.
    if (this.grounded && this.velocityY < 0) this.velocityY = 0;
    // Stopped rising: the head hit something.
    if (this.velocityY > 0 && movement.y < desired.y - 1e-4) this.velocityY = 0;

    this.position.x += movement.x;
    this.position.y += movement.y;
    this.position.z += movement.z;

    // Keep the player on top of the water surface instead of sinking.
    // Flight mode is exempt so the player can dive below the surface.
    if (!input.flyMode && this.swimming && this.position.y < this.river.waterY) {
      this.position.y = this.river.waterY;
      if (this.velocityY < 0) this.velocityY = 0;
    }

    this.body.setNextKinematicTranslation({
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
    });

    if (this.position.y < CONFIG.player.killY) this.respawn();

    // Smooth turn towards the walking direction (shortest way round).
    let diff = this.facingTarget - this.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facing += diff * Math.min(1, dt * 14);

    if (wasGrounded !== this.grounded && !this.grounded) {
      // just left the ground - nothing to do yet, kept for future jump squash
    }
  }

  // Called once per rendered frame.
  syncVisual() {
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
  }
}
