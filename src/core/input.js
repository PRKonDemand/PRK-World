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
    this.runHeld = false;
    this.anyInput = false;
    this.swipeEnabled = true;
    this.flyMode = false;
    this.flyVertical = 0;
    this.moveSpeedMultiplier = 1;
    this.accelerateHeld = false;
    this.brakeHeld = false;

    this._element = null;
    this._pointers = new Map();
    this._joyPointer = null;
    this._joyOrigin = { x: 0, y: 0 };
    this._camPointer = null;
    this._camLast = { x: 0, y: 0 };
    this._pinchDistance = 0;
    this._pinching = false;
  }

  attach(element) {
    this._element = element;
    element.style.touchAction = 'none';

    window.addEventListener('keydown', (event) => {
      const code = event.code;
      if (code === 'Space') {
        // Ignore key repeat so holding Space does not queue repeated jumps.
        if (!event.repeat) this.jumpQueued = true;
        event.preventDefault();
      }
      this.keys.add(code);
      this.anyInput = true;
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this._pointers.clear();
      this._joyPointer = null;
      this._camPointer = null;
      this._pinching = false;
      this._pinchDistance = 0;
      this.joystick = { x: 0, y: 0, active: false };
      this.jumpQueued = false;
      this.flyVertical = 0;
      this.runHeld = false;
      this.accelerateHeld = false;
      this.brakeHeld = false;
    });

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

  _assignPointer(pointerId, point) {
    const isTouch = point.pointerType !== 'mouse';
    const leftZone = point.x < window.innerWidth * 0.45;

    if (isTouch && leftZone && this._joyPointer === null) {
      this._joyPointer = pointerId;
      this._joyOrigin = { x: point.x, y: point.y };
      this.joystick = { x: 0, y: 0, active: true };
    } else if (this.swipeEnabled && this._camPointer === null) {
      this._camPointer = pointerId;
      this._camLast = { x: point.x, y: point.y };
    }
  }

  _onPointerDown(event) {
    // Capture the pointer so releasing outside the canvas still ends the
    // drag instead of leaving the camera or joystick stuck on.
    try {
      this._element?.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort; the handlers below still work.
    }
    this._pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      pointerType: event.pointerType,
    });
    this.anyInput = true;

    if (this._pointers.size === 2) {
      this._pinching = true;
      this._pinchDistance = this._pointerSpread();
      this._joyPointer = null;
      this.joystick = { x: 0, y: 0, active: false };
      this._camPointer = null;
      return;
    }
    if (this._pointers.size > 2) return;

    this._assignPointer(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      pointerType: event.pointerType,
    });
  }

  _onPointerMove(event) {
    const existing = this._pointers.get(event.pointerId);
    if (!existing) return;
    this._pointers.set(event.pointerId, {
      ...existing,
      x: event.clientX,
      y: event.clientY,
    });

    if (this._pointers.size === 2) {
      const spread = this._pointerSpread();
      this.zoomDelta += (this._pinchDistance - spread) * 0.03;
      this._pinchDistance = spread;
      return;
    }
    if (this._pointers.size > 2) return;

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

    // When a pinch ends, hand the remaining finger back to the joystick or
    // camera (anchored at its current position, so nothing jumps).
    if (this._pinching && this._pointers.size === 1) {
      this._pinching = false;
      const [[pointerId, point]] = [...this._pointers.entries()];
      this._assignPointer(pointerId, point);
    } else if (this._pointers.size === 0) {
      this._pinching = false;
    }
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

    let joystickMagnitude = 0;
    if (this.joystick.active) {
      x += this.joystick.x;
      y += this.joystick.y;
      joystickMagnitude = Math.hypot(this.joystick.x, this.joystick.y);
    }

    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    // Sprint is Shift, or a fully-pushed joystick. Keyboard movement alone
    // has magnitude 1 and must not count as sprinting.
    this.sprint =
      this.runHeld ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      joystickMagnitude > 0.92;
    return { x, y };
  }

  // The on-screen joystick drives the same state as canvas touch.
  setJoystick(x, y, active) {
    this.joystick = { x, y, active };
    if (active) this.anyInput = true;
  }

  queueJump() {
    this.jumpQueued = true;
    this.anyInput = true;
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
