// The player: a character driven by Rapier's kinematic character controller.
// The controller slides along walls, steps over kerbs and never tunnels
// through geometry, because every move is swept against the physics world.
// The visible character is a small procedural model (black hoodie with PRK
// on the back) animated in code for walking, running, jumping, swimming
// and flying. Physics is Rapier, the engine this project already uses.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/math.js';

const FLY_VERTICAL_SPEED = 18;

function makePrkBackTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 84px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRK', 128, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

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
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.horizontalSpeed = 0;
    this.grounded = false;
    this.swimming = false;
    this.flyMode = false;
    this.jumpBuffer = 0;
    this.coyoteTime = 0;
    this.animPhase = 0;
    this.animTime = 0;
    this.facing = Math.PI / 2;
    this.facingTarget = this.facing;

    this.mesh = this._buildCharacter();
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

  // Procedural character. Forward is -Z, so the PRK print sits on +Z.
  _buildCharacter() {
    const hoodie = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xc68863, roughness: 0.65 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.9 });
    const shoes = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.55 });

    const root = new THREE.Group();
    root.name = 'player';
    const body = new THREE.Group();
    root.add(body);
    this.bodyGroup = body;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 8, 16), hoodie);
    torso.position.y = 0.18;
    torso.scale.z = 0.78;
    body.add(torso);

    const prk = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.26),
      new THREE.MeshStandardMaterial({ map: makePrkBackTexture(), roughness: 0.85 }),
    );
    prk.position.set(0, 0.3, 0.285);
    body.add(prk);

    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), hoodie);
    hood.position.set(0, 0.7, 0.12);
    hood.scale.set(1, 1.05, 0.75);
    body.add(hood);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.235, 24, 18), skin);
    head.position.set(0, 0.76, -0.02);
    body.add(head);

    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.242, 24, 18), hair);
    hairCap.position.set(0, 0.86, 0.015);
    hairCap.scale.set(1, 0.72, 1);
    body.add(hairCap);

    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.43, 0.43, 0);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 6, 12), hoodie);
      sleeve.position.y = -0.26;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), skin);
      hand.position.y = -0.56;
      pivot.add(hand);
      body.add(pivot);
      return pivot;
    };
    this.armLeft = makeArm(-1);
    this.armRight = makeArm(1);

    const makeLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.16, -0.3, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.48, 6, 12), pants);
      leg.position.y = -0.34;
      pivot.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.3), shoes);
      shoe.position.set(0, -0.7, -0.05);
      pivot.add(shoe);
      body.add(pivot);
      return pivot;
    };
    this.legLeft = makeLeg(-1);
    this.legRight = makeLeg(1);

    root.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = false;
      }
    });
    prk.castShadow = false;
    return root;
  }

  get eyePosition() {
    return this.position;
  }

  respawn() {
    this.position.set(CONFIG.player.startX, CONFIG.player.startY, CONFIG.player.startZ);
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.jumpBuffer = 0;
    this.coyoteTime = 0;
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
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.jumpBuffer = 0;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setNextKinematicTranslation({ x, y, z });
  }

  // Called once per fixed physics step.
  fixedUpdate(dt, input, cameraYaw) {
    const move = input.getMoveVector();
    const overWater = this.river.contains(this.position.x, this.position.z);
    this.swimming = overWater && this.position.y < this.river.waterY + 1.4;
    this.flyMode = input.flyMode;

    if (this.grounded) this.coyoteTime = 0.12;
    else this.coyoteTime = Math.max(0, this.coyoteTime - dt);

    const baseSpeed = input.sprint ? CONFIG.player.sprintSpeed : CONFIG.player.walkSpeed;
    const speed =
      baseSpeed *
      2 *
      (input.moveSpeedMultiplier || 1) *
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

    let targetVelocityX = 0;
    let targetVelocityZ = 0;
    if (length > 1e-4) {
      dirX /= length;
      dirZ /= length;
      targetVelocityX = dirX * speed * moveMagnitude;
      targetVelocityZ = dirZ * speed * moveMagnitude;
      this.facingTarget = Math.atan2(-dirX, -dirZ);
    }

    // Smooth acceleration and deceleration. Ground control is snappy, air
    // control is weaker, water and flight sit in between.
    const accelRate = input.flyMode ? 5 : this.swimming ? 4 : this.grounded ? 10 : 2.5;
    const blend = 1 - Math.exp(-accelRate * dt);
    this.velocityX += (targetVelocityX - this.velocityX) * blend;
    this.velocityZ += (targetVelocityZ - this.velocityZ) * blend;
    this.horizontalSpeed = Math.hypot(this.velocityX, this.velocityZ);

    if (input.flyMode) {
      input.consumeJump(); // Do not queue a jump for when flight is switched off.
      this.jumpBuffer = 0;
    } else {
      // Small jump buffer plus coyote time: pressing Space just before
      // landing, or just after running off an edge, still jumps.
      if (input.consumeJump()) this.jumpBuffer = 0.15;
      else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);

      if (this.jumpBuffer > 0 && (this.grounded || this.coyoteTime > 0)) {
        this.velocityY = CONFIG.player.jumpSpeed;
        this.grounded = false;
        this.coyoteTime = 0;
        this.jumpBuffer = 0;
      } else if (this.jumpBuffer > 0 && this.swimming) {
        this.velocityY = 4.5;
        this.jumpBuffer = 0;
      }
    }

    if (input.flyMode) {
      // Ease vertical flight speed too, for smooth take-off and landing.
      let targetVelocityY = input.flyVertical * FLY_VERTICAL_SPEED;
      if (input.keys.has('Space')) targetVelocityY = FLY_VERTICAL_SPEED;
      if (input.keys.has('ControlLeft') || input.keys.has('ControlRight')) {
        targetVelocityY = -FLY_VERTICAL_SPEED;
      }
      this.velocityY += (targetVelocityY - this.velocityY) * (1 - Math.exp(-6 * dt));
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

    const desired = {
      x: this.velocityX * dt,
      y: this.velocityY * dt,
      z: this.velocityZ * dt,
    };
    this.controller.computeColliderMovement(this.collider, desired);
    const movement = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();

    // If a wall stopped us, kill the into-wall velocity so we do not keep
    // pressing and jittering against it.
    if (Math.abs(movement.x) < Math.abs(desired.x) - 1e-4) this.velocityX *= 0.4;
    if (Math.abs(movement.z) < Math.abs(desired.z) - 1e-4) this.velocityZ *= 0.4;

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
  }

  _dampRotation(object, axis, target, dt, rate = 10) {
    if (dt <= 0) {
      object.rotation[axis] = target;
    } else {
      object.rotation[axis] = damp(object.rotation[axis], target, rate, dt);
    }
  }

  // Called once per rendered frame: position the character and animate it.
  syncVisual(dt = 0) {
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    this.animTime += dt;

    const speed = this.horizontalSpeed;
    if (this.grounded && speed > 0.2) {
      this.animPhase += dt * (2.2 + speed * 1.55);
    } else if (this.swimming && speed > 0.2) {
      this.animPhase += dt * (2 + speed * 1.2);
    }

    const swingAmount = clamp(speed / CONFIG.player.sprintSpeed, 0, 1);
    const swing = Math.sin(this.animPhase) * (0.25 + swingAmount * 0.65);

    let bodyPitch = -swingAmount * 0.1;
    let legLeftX = swing;
    let legRightX = -swing;
    let armLeftX = -swing * 0.8;
    let armRightX = swing * 0.8;
    let armLeftZ = -0.08;
    let armRightZ = 0.08;

    if (this.flyMode) {
      bodyPitch = -0.62;
      legLeftX = 0.18;
      legRightX = 0.18;
      armLeftX = 0;
      armRightX = 0;
      armLeftZ = -0.95;
      armRightZ = 0.95;
    } else if (this.swimming) {
      bodyPitch = -1.02;
      const stroke = Math.sin(this.animPhase * 1.35) * 1.5;
      armLeftX = stroke;
      armRightX = -stroke;
      legLeftX = Math.sin(this.animPhase * 2.2) * 0.35;
      legRightX = -legLeftX;
    } else if (!this.grounded) {
      bodyPitch = -0.14;
      legLeftX = -0.55;
      legRightX = 0.35;
      armLeftX = -0.4;
      armRightX = -0.4;
      armLeftZ = -2.35;
      armRightZ = 2.35;
    }

    this._dampRotation(this.bodyGroup, 'x', bodyPitch, dt, 7);
    this._dampRotation(this.legLeft, 'x', legLeftX, dt, 14);
    this._dampRotation(this.legRight, 'x', legRightX, dt, 14);
    this._dampRotation(this.armLeft, 'x', armLeftX, dt, 14);
    this._dampRotation(this.armRight, 'x', armRightX, dt, 14);
    this._dampRotation(this.armLeft, 'z', armLeftZ, dt, 10);
    this._dampRotation(this.armRight, 'z', armRightZ, dt, 10);

    // Gentle idle breathing when standing still.
    const idle = this.grounded && speed <= 0.2 && !this.flyMode;
    this.bodyGroup.position.y = idle ? Math.sin(this.animTime * 2) * 0.015 : 0;
  }
}
