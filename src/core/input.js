// Keyboard, mouse and touch. Touch: left side of the screen is a joystick,
// right side is the camera. Two fingers pinch to zoom.

import { clamp } from './math.js';

const JOYSTICK_RADIUS = 60;

export class Input {
  constructor() {
    this.keys = new Set();
    this.joystick = { x: 0, y: 0, active: false };
    this.lookDelta = { x: 0, y: 0 };
    this.zoomDelta = 0;
    this.jumpQueued = false;
    this.sprint = false;
    this.anyInput = false;
    this.swipeEnabled = true;
    this.flyMode = false;
    this.flyVertical = 0;

    this._pointers = new Map();
    this._joyPointer = null;
    this._joyOrigin = { x: 0, y: 0 };
    this._camPointer = null;
    this._camLast = { x: 0, y: 0 };
    this._pinchDistance = 0;
  }

  attach(element) {
    element.style.touchAction = 'none';

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (code === 'Space') {
        this.jumpQueued = true;
        event.preventDefault();
      }
      this.keys.add(code);
      this.anyInput = true;
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => this.keys.clear());

    element.addEventListener('contextmenu', (event) => event.preventDefault());

    element.addEventListener('pointerdown', (event) => this._onPointerDown(event));
    element.addEventListener('pointermove', (event) => this._onPointerMove(event));
    element.addEventListener('pointerup', (event) => this._onPointerUp(event));
    element.addEventListener('pointercancel', (event) => this._onPointerUp(event));
    element.addEventListener(
      'wheel',
      (event) => {
        this.zoomDelta += event.deltaY * 0.02;
        this.anyInput = true;
        event.preventDefault();
      },
      { passive: false },
    );
  }

  _onPointerDown(event) {
    this._pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.anyInput = true;

    if (this._pointers.size === 2) {
      this._pinchDistance = this._pointerSpread();
      this._joyPointer = null;
      this.joystick = { x: 0, y: 0, active: false };
      this._camPointer = null;
      return;
    }

    const isTouch = event.pointerType !== 'mouse';
    const leftZone = event.clientX < window.innerWidth * 0.45;

    if (isTouch && leftZone && this._joyPointer === null) {
      this._joyPointer = event.pointerId;
      this._joyOrigin = { x: event.clientX, y: event.clientY };
      this.joystick = { x: 0, y: 0, active: true };
    } else if (this.swipeEnabled) {
      this._camPointer = event.pointerId;
      this._camLast = { x: event.clientX, y: event.clientY };
    }
  }

  _onPointerMove(event) {
    if (!this._pointers.has(event.pointerId)) return;
    this._pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this._pointers.size === 2) {
      const spread = this._pointerSpread();
      this.zoomDelta += (this._pinchDistance - spread) * 0.03;
      this._pinchDistance = spread;
      return;
    }

    if (event.pointerId === this._joyPointer) {
      const dx = event.clientX - this._joyOrigin.x;
      const dy = event.clientY - this._joyOrigin.y;
      this.joystick.x = clamp(dx / JOYSTICK_RADIUS, -1, 1);
      this.joystick.y = clamp(-dy / JOYSTICK_RADIUS, -1, 1);
      this.joystick.active = true;
      return;
    }

    if (this.swipeEnabled && event.pointerId === this._camPointer) {
      this.lookDelta.x += event.clientX - this._camLast.x;
      this.lookDelta.y += event.clientY - this._camLast.y;
      this._camLast = { x: event.clientX, y: event.clientY };
    }
  }

  _onPointerUp(event) {
    this._pointers.delete(event.pointerId);
    if (event.pointerId === this._joyPointer) {
      this._joyPointer = null;
      this.joystick = { x: 0, y: 0, active: false };
    }
    if (event.pointerId === this._camPointer) this._camPointer = null;
    if (this._pointers.size < 2) this._pinchDistance = 0;
  }

  _pointerSpread() {
    const list = [...this._pointers.values()];
    if (list.length < 2) return 0;
    return Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
  }

  // {x: strafe -1..1, y: forward -1..1}
  getMoveVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;

    if (this.joystick.active) {
      x += this.joystick.x;
      y += this.joystick.y;
    }

    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    this.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(x, y) > 0.92;
    return { x, y };
  }

  consumeLook() {
    if (!this.swipeEnabled) {
      this.lookDelta.x = 0;
      this.lookDelta.y = 0;
      return { x: 0, y: 0 };
    }
    const delta = { x: this.lookDelta.x, y: this.lookDelta.y };
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    return delta;
  }

  consumeZoom() {
    const delta = this.zoomDelta;
    this.zoomDelta = 0;
    return delta;
  }

  consumeJump() {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }
}
