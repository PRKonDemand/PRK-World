// Rapier physics wrapper: one world, fixed timestep, and small helpers for
// adding static shapes. Every solid thing in PRK World gets its collider here.

import RAPIER from '../../vendor/rapier.mjs';
import { CONFIG } from '../config.js';

export class Physics {
  static async create() {
    await RAPIER.init();
    return new Physics();
  }

  constructor() {
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World({
      x: 0,
      y: CONFIG.physics.gravity,
      z: 0,
    });
    this.world.integrationParameters.dt = CONFIG.physics.fixedStep;
    this.staticCount = 0;
    this.dynamicCount = 0;
  }

  step() {
    this.world.step();
  }

  /**
   * Solid, unmoving box. `center` and `half` are plain {x,y,z} objects.
   * `rotation` takes a quaternion ({x,y,z,w}) when the box is tilted,
   * which is how ramps and sloped roofs stay solid.
   */
  addFixedBox(center, half, options = {}) {
    const { rotation = null, friction = 0.9, restitution = 0 } = options;
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z);
    if (rotation) bodyDesc.setRotation(rotation);
    const body = this.world.createRigidBody(bodyDesc);
    this.addBoxCollider(body, half, { friction, restitution });
    this.staticCount += 1;
    return body;
  }

  addBoxCollider(body, half, options = {}) {
    const { offset = null, rotation = null, friction = 0.9, restitution = 0 } = options;
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setFriction(friction)
      .setRestitution(restitution);
    if (offset) desc.setTranslation(offset.x, offset.y, offset.z);
    if (rotation) desc.setRotation(rotation);
    return this.world.createCollider(desc, body);
  }

  addCylinderCollider(body, halfHeight, radius, options = {}) {
    const { offset = null, friction = 0.9 } = options;
    const desc = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setFriction(friction);
    if (offset) desc.setTranslation(offset.x, offset.y, offset.z);
    return this.world.createCollider(desc, body);
  }

  addBallCollider(body, radius, options = {}) {
    const { offset = null, friction = 0.9 } = options;
    const desc = RAPIER.ColliderDesc.ball(radius).setFriction(friction);
    if (offset) desc.setTranslation(offset.x, offset.y, offset.z);
    return this.world.createCollider(desc, body);
  }

  addFixedCylinder(center, halfHeight, radius, options = {}) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z);
    const body = this.world.createRigidBody(bodyDesc);
    this.addCylinderCollider(body, halfHeight, radius, options);
    this.staticCount += 1;
    return body;
  }

  addFixedBall(center, radius, options = {}) {
    const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(center.x, center.y, center.z);
    const body = this.world.createRigidBody(bodyDesc);
    this.addBallCollider(body, radius, options);
    this.staticCount += 1;
    return body;
  }

  // A loose, physics-driven prop (crates, cones, later on the car).
  addDynamicBox(center, half, options = {}) {
    const { mass = null, friction = 0.7, restitution = 0.15 } = options;
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(center.x, center.y, center.z)
      .setCcdEnabled(CONFIG.physics.ccd)
      .setLinearDamping(0.05)
      .setAngularDamping(0.2);
    const body = this.world.createRigidBody(bodyDesc);
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setFriction(friction)
      .setRestitution(restitution);
    if (mass !== null) desc.setMass(mass);
    this.world.createCollider(desc, body);
    this.dynamicCount += 1;
    return body;
  }
}
