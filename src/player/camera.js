// Third-person camera. Swipe / drag on the right of the screen to look around,
// mouse wheel or a two-finger pinch to zoom. The camera button cycles through
// follow distances.
//
// A ray is cast from the player towards the wanted camera position, so the
// camera never ends up inside a building.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { clamp, damp } from '../core/math.js';

export const CAMERA_MODES = [
  { name: 'Standard', distance: 10, targetHeight: 1.1 },
  { name: 'Close', distance: 5.5, targetHeight: 1.35 },
  { name: 'Wide', distance: 17, targetHeight: 2.1 },
  { name: 'Action', distance: 3.4, targetHeight: 1.0 },
];

export class ThirdPersonCamera {
  constructor(camera, physics, playerCollider) {
    this.camera = camera;
    this.physics = physics;
    this.playerCollider = playerCollider;
    this.yaw = CONFIG.camera.startYaw;
    this.pitch = CONFIG.camera.pitch;
    this.modeIndex = 0;
    this.distance = CAMERA_MODES[0].distance;
    this.targetHeight = CAMERA_MODES[0].targetHeight;
    this.currentDistance = this.distance;
    this.position = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();
    this.initialised = false;
    this._ray = null;
    this._direction = new THREE.Vector3();
    this._offset = new THREE.Vector3();
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    const mode = CAMERA_MODES[this.modeIndex];
    this.distance = mode.distance;
    this.targetHeight = mode.targetHeight;
    return mode;
  }

  // How far the camera can sit before it hits scenery.
  _clearDistance(target, direction, wanted) {
    const RAPIER = this.physics.RAPIER;
    if (!this._ray) this._ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
    this._ray.origin = { x: target.x, y: target.y, z: target.z };
    this._ray.dir = { x: direction.x, y: direction.y, z: direction.z };
    const hit = this.physics.world.castRay(
      this._ray,
      wanted,
      true,
      undefined,
      undefined,
      this.playerCollider,
    );
    if (!hit) return wanted;
    return Math.max(CONFIG.camera.minDistance * 0.5, hit.timeOfImpact - 0.35);
  }

  update(dt, playerPosition, input) {
    const look = input.consumeLook();
    this.yaw -= look.x * CONFIG.camera.sensitivity;
    this.pitch += look.y * CONFIG.camera.sensitivity;
    this.pitch = clamp(this.pitch, CONFIG.camera.minPitch, CONFIG.camera.maxPitch);

    const zoom = input.consumeZoom();
    if (zoom !== 0) {
      this.distance = clamp(
        this.distance + zoom,
        CONFIG.camera.minDistance,
        CONFIG.camera.maxDistance,
      );
    }

    this.lookTarget.set(
      playerPosition.x,
      playerPosition.y + this.targetHeight,
      playerPosition.z,
    );

    // Direction from the player towards the camera.
    const horizontal = Math.cos(this.pitch);
    const direction = this._direction.set(
      Math.sin(this.yaw) * horizontal,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * horizontal,
    );

    const wanted = this.distance;
    const allowed = this._clearDistance(this.lookTarget, direction, wanted);

    // Pull in instantly, ease back out.
    if (allowed < this.currentDistance) {
      this.currentDistance = allowed;
    } else {
      this.currentDistance = damp(this.currentDistance, allowed, 4, dt);
    }

    const desiredX = this.lookTarget.x + direction.x * this.currentDistance;
    const desiredZ = this.lookTarget.z + direction.z * this.currentDistance;
    const desiredY = Math.max(
      this.lookTarget.y + direction.y * this.currentDistance,
      0.6,
    );

    if (!this.initialised) {
      this.position.set(desiredX, desiredY, desiredZ);
      this.initialised = true;
    } else {
      const t = 1 - Math.exp(-CONFIG.camera.damping * dt);
      this.position.x += (desiredX - this.position.x) * t;
      this.position.y += (desiredY - this.position.y) * t;
      this.position.z += (desiredZ - this.position.z) * t;
    }

    // Hard collision clamp: smoothing must never leave the camera further
    // from the player than the clear ray distance, or it clips into walls
    // during fast turns.
    this._offset.copy(this.position).sub(this.lookTarget);
    const offsetLength = this._offset.length();
    if (offsetLength > allowed && offsetLength > 1e-5) {
      this._offset.multiplyScalar(allowed / offsetLength);
      this.position.copy(this.lookTarget).add(this._offset);
    }

    this.camera.position.copy(this.position);
    this.camera.lookAt(this.lookTarget);
  }
}
