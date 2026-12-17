// Controllable arcade car. Rapier owns the rigid body and collisions;
// steering is assisted so the car remains stable on mobile.
import * as THREE from '../../vendor/three.module.js';

export class Vehicle {
  constructor(physics, scene, position = { x: -220, y: 1.05, z: 100 }) {
    this.physics = physics;
    this.RAPIER = physics.RAPIER;
    this.scene = scene;
    this.speed = 0;
    this.yaw = 0;
    this.maxSpeed = 34;
    this.acceleration = 22;
    this.brakePower = 34;
    this.steerRate = 1.65;
    this.wheelSpin = 0;
    this.group = this._buildModel();
    this.group.position.set(position.x, position.y, position.z);
    scene.add(this.group);

    const desc = this.RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(position.x, position.y, position.z)
      .setLinearDamping(0.16)
      .setAngularDamping(2.8)
      .setCcdEnabled(true)
      .lockRotations(true, true);
    this.body = physics.world.createRigidBody(desc);
    this.collider = physics.world.createCollider(
      this.RAPIER.ColliderDesc.cuboid(0.92, 0.42, 1.78)
        .setFriction(1.15)
        .setRestitution(0.02)
        .setMass(1150),
      this.body,
    );
    this.body.setEnabledRotations(false, true, false, true);
  }

  _buildModel() {
    const root = new THREE.Group();
    root.name = 'PRK controllable car';
    const paint = new THREE.MeshStandardMaterial({ color: 0x087bdb, metalness: 0.72, roughness: 0.26 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x101820, metalness: 0.25, roughness: 0.32 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x83c9e8, metalness: 0.35, roughness: 0.16, transparent: true, opacity: 0.78 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.92 });
    const alloy = new THREE.MeshStandardMaterial({ color: 0xb8c5d0, metalness: 0.85, roughness: 0.24 });
    const lamp = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: 0xffd98a, emissiveIntensity: 1.5 });
    const tail = new THREE.MeshStandardMaterial({ color: 0xff2424, emissive: 0xff1010, emissiveIntensity: 1.2 });

    const addBox = (w, h, d, material, x, y, z, parent = root) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    addBox(1.82, 0.48, 3.55, paint, 0, 0.05, 0);
    addBox(1.7, 0.22, 2.8, dark, 0, 0.31, -0.05);
    addBox(1.48, 0.66, 1.72, glass, 0, 0.72, -0.15);
    addBox(1.7, 0.12, 0.68, paint, 0, 0.45, -1.22);
    addBox(1.7, 0.12, 0.62, paint, 0, 0.45, 1.28);
    addBox(1.76, 0.1, 0.12, lamp, 0, 0.17, -1.79);
    addBox(1.76, 0.1, 0.12, tail, 0, 0.17, 1.79);
    addBox(0.08, 0.08, 0.18, dark, -0.93, 0.3, -0.45);
    addBox(0.08, 0.08, 0.18, dark, 0.93, 0.3, -0.45);

    this.wheels = [];
    for (const x of [-0.96, 0.96]) {
      for (const z of [-1.12, 1.12]) {
        const wheel = new THREE.Group();
        wheel.position.set(x, -0.16, z);
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 20), rubber);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        wheel.add(tire);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.212, 16), alloy);
        hub.rotation.z = Math.PI / 2;
        wheel.add(hub);
        root.add(wheel);
        this.wheels.push(wheel);
      }
    }
    return root;
  }

  fixedUpdate(dt, input) {
    const move = input.getMoveVector();
    let throttle = Math.max(0, move.y);
    let brake = Math.max(0, -move.y);
    if (input.accelerateHeld) throttle = 1;
    if (input.brakeHeld) brake = 1;

    const velocity = this.body.linvel();
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const forwardSpeed = velocity.x * forwardX + velocity.z * forwardZ;

    if (throttle > 0) {
      this.speed = Math.min(this.maxSpeed, this.speed + this.acceleration * throttle * dt);
    } else if (brake > 0) {
      if (this.speed > 0.8) this.speed = Math.max(0, this.speed - this.brakePower * brake * dt);
      else this.speed = Math.max(-10, this.speed - 12 * brake * dt);
    } else {
      this.speed *= Math.exp(-0.72 * dt);
    }

    const steering = Math.max(-1, Math.min(1, move.x));
    const direction = this.speed >= 0 ? 1 : -1;
    const steerStrength = Math.min(1, Math.abs(this.speed) / 5);
    this.yaw += steering * this.steerRate * steerStrength * direction * dt;

    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const targetX = fx * this.speed;
    const targetZ = fz * this.speed;
    const grip = 1 - Math.exp(-5.5 * dt);
    this.body.setLinvel({
      x: velocity.x + (targetX - velocity.x) * grip,
      y: velocity.y,
      z: velocity.z + (targetZ - velocity.z) * grip,
    }, true);
    this.body.setRotation({ x: 0, y: Math.sin(this.yaw / 2), z: 0, w: Math.cos(this.yaw / 2) }, true);
    this.body.wakeUp();
  }

  syncVisual() {
    const p = this.body.translation();
    const r = this.body.rotation();
    this.group.position.set(p.x, p.y, p.z);
    this.group.quaternion.set(r.x, r.y, r.z, r.w);
    const velocity = this.body.linvel();
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.speed = velocity.x * forward.x + velocity.z * forward.z;
    this.wheelSpin += this.speed * 0.045;
    for (let i = 0; i < this.wheels.length; i++) {
      this.wheels[i].rotation.x = this.wheelSpin;
      this.wheels[i].rotation.y = i < 2 ? 0 : 0;
    }
  }

  get position() {
    const p = this.body.translation();
    return new THREE.Vector3(p.x, p.y, p.z);
  }

  get speedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  reset() {
    this.speed = 0;
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
}
