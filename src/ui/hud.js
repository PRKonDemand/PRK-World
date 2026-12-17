// Professional mobile gaming HUD: circular minimap, swipe joystick,
// fly / run / jump buttons, settings, camera and pause controls, plus the
// loading overlay and build stamp. Neon-blue on dark translucent panels.

import { CONFIG } from '../config.js';

const ICONS = {
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>`,
  camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.4"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>`,
  wings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 12c-2.5-4.5-6.5-7-10-7 1 4.5 3.5 8 7 9.5"/><path d="M12 12c2.5-4.5 6.5-7 10-7-1 4.5-3.5 8-7 9.5"/><path d="M12 10v8M9.5 20.5h5"/></svg>`,
  runner: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="4" r="2" fill="currentColor" stroke="none"/><path d="M13.5 7.5 10 11l2.5 3L11 19.5"/><path d="M10 11l-3.5 1.5M12.5 14l3.5 2 1 4"/><path d="M13.5 7.5l3 2 3 .5"/></svg>`,
  jump: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V6M6 11l6-6 6 6"/></svg>`,
};

export class HUD {
  constructor() {
    this.actions = null;
    this.quality = 'high';
    this.paused = false;
    this._lastStatsAt = 0;
    this._joyPointerId = null;
    this._toastTimer = 0;

    this.root = document.createElement('div');
    this.root.className = 'hud';
    document.body.appendChild(this.root);

    // --- Minimap (top left) ---
    this.minimapWrap = document.createElement('div');
    this.minimapWrap.className = 'minimap';
    this.minimap = document.createElement('canvas');
    this.minimap.width = 264;
    this.minimap.height = 264;
    this.minimapWrap.appendChild(this.minimap);
    this.root.appendChild(this.minimapWrap);
    this.minimapCtx = this.minimap.getContext('2d');

    // --- Top-right buttons: settings, camera, pause ---
    this.topRight = document.createElement('div');
    this.topRight.className = 'top-right';
    this.topRight.innerHTML = `
      <button class="icon-button" type="button" data-action="settings" aria-label="Settings">${ICONS.gear}</button>
      <button class="icon-button" type="button" data-action="camera" aria-label="Camera">${ICONS.camera}</button>
      <button class="icon-button car-toggle" type="button" data-action="drive" aria-label="Enter or exit car">CAR</button>
      <button class="icon-button" type="button" data-action="pause" aria-label="Pause">${ICONS.pause}</button>
    `;
    this.root.appendChild(this.topRight);
    this.pauseButton = this.topRight.querySelector('[data-action="pause"]');

    // --- Stats and build stamp ---
    this.stats = document.createElement('div');
    this.stats.className = 'stats';
    this.root.appendChild(this.stats);

    this.stamp = document.createElement('div');
    this.stamp.className = 'stamp';
    this.stamp.textContent = `PRK World v${CONFIG.version} · build ${CONFIG.build}`;
    this.root.appendChild(this.stamp);

    // --- Circular swipe joystick (bottom left) ---
    this.joystickBase = document.createElement('div');
    this.joystickBase.className = 'joystick';
    this.joystickBase.innerHTML = `
      <span class="joystick-tick tick-up"></span>
      <span class="joystick-tick tick-down"></span>
      <span class="joystick-tick tick-left"></span>
      <span class="joystick-tick tick-right"></span>
      <div class="joystick-knob"></div>
    `;
    this.root.appendChild(this.joystickBase);
    this.joystickKnob = this.joystickBase.querySelector('.joystick-knob');

    // --- Right-side action buttons ---
    this.flyButton = document.createElement('button');
    this.flyButton.className = 'action-button fly-button';
    this.flyButton.type = 'button';
    this.flyButton.innerHTML = `${ICONS.wings}<span>FLY</span>`;
    this.root.appendChild(this.flyButton);

    this.flightVertical = document.createElement('div');
    this.flightVertical.className = 'flight-vertical';
    this.flightVertical.hidden = true;
    this.flightVertical.innerHTML = `
      <button class="vertical-button" type="button" data-action="rise" aria-label="Rise">▲</button>
      <button class="vertical-button" type="button" data-action="descend" aria-label="Descend">▼</button>
    `;
    this.root.appendChild(this.flightVertical);

    this.runButton = document.createElement('button');
    this.runButton.className = 'action-button run-button';
    this.runButton.type = 'button';
    this.runButton.innerHTML = `${ICONS.runner}<span>RUN</span>`;
    this.root.appendChild(this.runButton);

    this.driveControls = document.createElement('div');
    this.driveControls.className = 'drive-controls';
    this.driveControls.hidden = true;
    this.driveControls.innerHTML = `
      <button class="drive-pedal brake-pedal" type="button">BRAKE</button>
      <button class="drive-pedal gas-pedal" type="button">GAS</button>
    `;
    this.root.appendChild(this.driveControls);
    this.jumpButton = document.createElement('button');
    this.jumpButton.className = 'action-button jump-button';
    this.jumpButton.type = 'button';
    this.jumpButton.innerHTML = `${ICONS.jump}<span>JUMP</span>`;
    this.root.appendChild(this.jumpButton);

    // --- Settings panel ---
    this.settingsPanel = document.createElement('div');
    this.settingsPanel.className = 'settings-panel';
    this.settingsPanel.hidden = true;
    this.settingsPanel.innerHTML = `
      <div class="settings-title">Settings</div>
      <div class="settings-label">Graphics quality</div>
      <div class="quality-grid">
        <button type="button" data-quality="low">Low</button>
        <button type="button" data-quality="medium">Medium</button>
        <button type="button" data-quality="high">High</button>
        <button type="button" data-quality="ultra">Ultra</button>
      </div>
      <div class="settings-label speed-label">Move speed <span data-speed-value>1.0×</span></div>
      <input class="speed-slider" type="range" min="0.5" max="2.5" step="0.1" value="1" data-action="move-speed" aria-label="Move speed">
      <button class="settings-action" type="button" data-action="swipe">Swipe camera: ON</button>
      <button class="settings-action settings-close" type="button" data-action="close">Close</button>
    `;
    this.root.appendChild(this.settingsPanel);
    this._syncQualityButtons();

    // --- Pause overlay ---
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'pause-overlay';
    this.pauseOverlay.hidden = true;
    this.pauseOverlay.innerHTML = `
      <div class="pause-card">
        <div class="pause-title">Paused</div>
        <button class="pause-action" type="button" data-action="resume">Resume</button>
        <button class="pause-action" type="button" data-action="pause-settings">Settings</button>
      </div>
    `;
    this.root.appendChild(this.pauseOverlay);

    this.toast = document.createElement('div');
    this.toast.className = 'toast';
    this.root.appendChild(this.toast);

    this.loading = document.createElement('div');
    this.loading.className = 'loading';
    this.loading.textContent = 'Building PRK World…';
    document.body.appendChild(this.loading);

    this._bindControls();
  }

  setActions(actions) {
    this.actions = actions;
  }

  _bindControls() {
    this.topRight.querySelector('[data-action="settings"]').addEventListener('click', () => {
      this.settingsPanel.hidden = !this.settingsPanel.hidden;
    });
    this.topRight.querySelector('[data-action="drive"]').addEventListener('click', () => {
      const driving = this.actions?.onDriveToggle?.();
      this._syncDriving(Boolean(driving));
      this.showToast(driving ? 'Driving mode · joystick to steer' : 'Exited car');
    });
    this.topRight.querySelector('[data-action="camera"]').addEventListener('click', () => {
      const mode = this.actions?.onCameraCycle?.();
      if (mode) this.showToast(`Camera: ${mode.name}`);
    });
    this.pauseButton.addEventListener('click', () => this._setPaused(!this.paused));
    this.pauseOverlay.querySelector('[data-action="resume"]').addEventListener('click', () => {
      this._setPaused(false);
    });
    this.pauseOverlay.querySelector('[data-action="pause-settings"]').addEventListener('click', () => {
      this.settingsPanel.hidden = false;
    });

    for (const button of this.settingsPanel.querySelectorAll('[data-quality]')) {
      button.addEventListener('click', () => {
        this.quality = button.dataset.quality;
        this._syncQualityButtons();
        this.actions?.onQuality?.(this.quality);
        this.showToast(`Graphics: ${button.textContent}`);
      });
    }
    const speedSlider = this.settingsPanel.querySelector('[data-action="move-speed"]');
    const speedValue = this.settingsPanel.querySelector('[data-speed-value]');
    speedSlider.addEventListener('input', () => {
      const multiplier = Number(speedSlider.value);
      speedValue.textContent = `${multiplier.toFixed(1)}×`;
      this.actions?.onMoveSpeedChange?.(multiplier);
    });
    this.settingsPanel.querySelector('[data-action="swipe"]').addEventListener('click', (event) => {
      this.actions?.onSwipeToggle?.();
      event.currentTarget.textContent =
        `Swipe camera: ${this.actions?.getSwipeEnabled?.() ? 'ON' : 'OFF'}`;
    });
    this.settingsPanel.querySelector('[data-action="close"]').addEventListener('click', () => {
      this.settingsPanel.hidden = true;
    });

    const bindPedal = (selector, action) => {
      const button = this.driveControls.querySelector(selector);
      const stop = () => { button.classList.remove('active'); this.actions?.[action]?.(false); };
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault(); button.setPointerCapture?.(event.pointerId);
        button.classList.add('active'); this.actions?.[action]?.(true);
      });
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointercancel', stop);
      button.addEventListener('lostpointercapture', stop);
    };
    bindPedal('.gas-pedal', 'onAccelerate');
    bindPedal('.brake-pedal', 'onBrake');

    this.flyButton.addEventListener('click', () => {
      this.actions?.onFlyToggle?.();
      this._syncFlyButton();
      this.showToast(this.actions?.getFlyMode?.() ? 'Flight on' : 'Flight off');
    });

    for (const button of this.flightVertical.querySelectorAll('button')) {
      const value = button.dataset.action === 'rise' ? 1 : -1;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture?.(event.pointerId);
        button.classList.add('active');
        this.actions?.onFlyVertical?.(value);
      });
      const stop = () => {
        button.classList.remove('active');
        this.actions?.onFlyVertical?.(0);
      };
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointercancel', stop);
    }

    // Hold-to-run, with its own pointer so it works multi-touch alongside
    // the joystick and camera drag.
    this.runButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.runButton.setPointerCapture?.(event.pointerId);
      this.runButton.classList.add('active');
      this.actions?.onRun?.(true);
    });
    const stopRun = () => {
      this.runButton.classList.remove('active');
      this.actions?.onRun?.(false);
    };
    this.runButton.addEventListener('pointerup', stopRun);
    this.runButton.addEventListener('pointercancel', stopRun);

    this.jumpButton.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.jumpButton.classList.add('active');
      this.actions?.onJump?.();
    });
    const stopJump = () => this.jumpButton.classList.remove('active');
    this.jumpButton.addEventListener('pointerup', stopJump);
    this.jumpButton.addEventListener('pointercancel', stopJump);
    this.jumpButton.addEventListener('pointerleave', stopJump);

    // Circular swipe joystick with continuous dragging.
    const moveJoystick = (event) => {
      const rect = this.joystickBase.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      let dx = event.clientX - centerX;
      let dy = event.clientY - centerY;
      const maxTravel = rect.width * 0.34;
      const distance = Math.hypot(dx, dy);
      if (distance > maxTravel) {
        dx = (dx / distance) * maxTravel;
        dy = (dy / distance) * maxTravel;
      }
      this.joystickKnob.style.transform =
        `translate(-50%, -50%) translate(${dx}px, ${dy}px)`;
      this.actions?.onJoystick?.(dx / maxTravel, -dy / maxTravel, true);
    };
    this.joystickBase.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this._joyPointerId = event.pointerId;
      this.joystickBase.setPointerCapture?.(event.pointerId);
      this.joystickBase.classList.add('active');
      moveJoystick(event);
    });
    this.joystickBase.addEventListener('pointermove', (event) => {
      if (event.pointerId === this._joyPointerId) moveJoystick(event);
    });
    const endJoystick = (event) => {
      if (event.pointerId !== this._joyPointerId) return;
      this._joyPointerId = null;
      this.joystickBase.classList.remove('active');
      this.joystickKnob.style.transform = 'translate(-50%, -50%)';
      this.actions?.onJoystick?.(0, 0, false);
    };
    this.joystickBase.addEventListener('pointerup', endJoystick);
    this.joystickBase.addEventListener('pointercancel', endJoystick);
  }

  _setPaused(paused) {
    this.paused = paused;
    this.pauseOverlay.hidden = !paused;
    this.pauseButton.innerHTML = paused ? ICONS.play : ICONS.pause;
    this.pauseButton.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    this.actions?.onPauseToggle?.(paused);
  }

  _syncQualityButtons() {
    for (const button of this.settingsPanel.querySelectorAll('[data-quality]')) {
      button.classList.toggle('active', button.dataset.quality === this.quality);
    }
  }

  _syncDriving(driving) {
    this.driveControls.hidden = !driving;
    this.flyButton.hidden = driving;
    this.flightVertical.hidden = driving || !this.actions?.getFlyMode?.();
    this.runButton.hidden = driving;
    this.jumpButton.hidden = driving;
    this.topRight.querySelector('[data-action="drive"]').classList.toggle('active', driving);
    this.topRight.querySelector('[data-action="drive"]').textContent = driving ? 'EXIT' : 'CAR';
  }

  _syncFlyButton() {
    const flying = Boolean(this.actions?.getFlyMode?.());
    this.flyButton.classList.toggle('active', flying);
    this.flightVertical.hidden = !flying || Boolean(this.actions?.getDriving?.());
  }

  showToast(text) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 1600);
  }

  ready() {
    this.loading.classList.add('hidden');
    window.setTimeout(() => this.loading.remove(), 600);
  }

  fail(message) {
    this.loading.classList.remove('hidden');
    this.loading.classList.add('error');
    this.loading.textContent = message;
  }

  update(state) {
    const { fps, position, grounded, swimming, flyMode, joystick, yaw, boats, driving, speedKmh } = state;
    if (driving !== undefined) this._syncDriving(Boolean(driving));

    // Mirror canvas-touch joystick movement on the visible knob.
    if (this._joyPointerId === null && joystick) {
      const rect = this.joystickBase.getBoundingClientRect();
      const travel = rect.width * 0.34;
      this.joystickKnob.style.transform =
        `translate(-50%, -50%) translate(${joystick.x * travel}px, ${-joystick.y * travel}px)`;
      this.joystickBase.classList.toggle('active', Boolean(joystick.active));
    }
    if (flyMode !== undefined) {
      this.flyButton.classList.toggle('active', Boolean(flyMode));
      this.flightVertical.hidden = Boolean(driving) || !flyMode;
    }

    const now = performance.now();
    if (now - this._lastStatsAt < 100) return;
    this._lastStatsAt = now;

    const mode = driving ? `driving ${speedKmh || 0} km/h` : flyMode ? 'flying' : swimming ? 'swimming' : grounded ? 'on foot' : 'in the air';
    this.stats.textContent =
      `${fps} fps · ${mode} · ` +
      `x ${position.x.toFixed(0)} y ${position.y.toFixed(1)} z ${position.z.toFixed(0)}`;
    this._drawMinimap(position, yaw || 0, boats || []);
  }

  _drawMinimap(position, yaw, boats) {
    const ctx = this.minimapCtx;
    const size = 264;
    const center = size / 2;
    const radius = center - 4;
    const scale = radius / 420; // 420 m view radius
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const facingAngle = Math.atan2(forwardZ, forwardX);
    const rotation = -Math.PI / 2 - facingAngle;

    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(8, 16, 28, 0.88)';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(center, center);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.translate(-position.x, -position.z);

    const view = 560;
    const minX = position.x - view;
    const maxX = position.x + view;
    const minZ = position.z - view;
    const maxZ = position.z + view;

    // Land blocks (schematic, matching the generated city grid).
    ctx.fillStyle = 'rgba(120, 150, 180, 0.28)';
    for (let x = -285; x > -1000; x -= 130) {
      for (let z = -805; z <= 805; z += 130) {
        if (x > minX - 60 && x < maxX + 60 && z > minZ - 60 && z < maxZ + 60) {
          ctx.fillRect(x - 38, z - 38, 76, 76);
        }
      }
    }
    for (let x = 235; x < 1000; x += 130) {
      for (let z = -805; z <= 805; z += 130) {
        if (x > minX - 60 && x < maxX + 60 && z > minZ - 60 && z < maxZ + 60) {
          ctx.fillRect(x - 38, z - 38, 76, 76);
        }
      }
    }
    // The Bund waterfront strip.
    ctx.fillStyle = 'rgba(216, 200, 170, 0.4)';
    ctx.fillRect(-140, -920, 44, 1840);

    // Roads.
    ctx.strokeStyle = 'rgba(230, 238, 246, 0.32)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let c = -1000; c <= 950; c += 130) {
      if (Math.abs(c) >= 86) {
        ctx.moveTo(c, minZ);
        ctx.lineTo(c, maxZ);
      }
      ctx.moveTo(minX, c);
      ctx.lineTo(maxX, c);
    }
    ctx.stroke();

    // River and bridges.
    ctx.fillStyle = 'rgba(53, 140, 200, 0.75)';
    ctx.fillRect(-72, minZ, 144, view * 2);
    ctx.fillStyle = 'rgba(235, 240, 245, 0.85)';
    ctx.fillRect(-205, -13, 410, 26);
    ctx.fillRect(-170, -529, 340, 18);

    // Landmarks.
    ctx.fillStyle = '#35d6ff';
    ctx.beginPath();
    ctx.arc(250, -180, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9ec4';
    ctx.beginPath();
    ctx.arc(430, 250, 18, 0, Math.PI * 2);
    ctx.fill();

    // Boats.
    ctx.fillStyle = '#ffffff';
    for (const boat of boats) {
      ctx.beginPath();
      ctx.arc(boat.x, boat.z, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Range rings.
    ctx.strokeStyle = 'rgba(90, 190, 255, 0.22)';
    ctx.lineWidth = 1.5;
    for (const ring of [radius / 3, (radius * 2) / 3]) {
      ctx.beginPath();
      ctx.arc(center, center, ring, 0, Math.PI * 2);
      ctx.stroke();
    }

    // North indicator (rotates with the map).
    const northX = center + Math.sin(rotation) * (radius - 16);
    const northY = center - Math.cos(rotation) * (radius - 16);
    ctx.fillStyle = '#9fdcff';
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', northX, northY);

    // Player arrow, always pointing up (map rotates around the player).
    ctx.beginPath();
    ctx.moveTo(center, center - 15);
    ctx.lineTo(center + 10, center + 11);
    ctx.lineTo(center, center + 5);
    ctx.lineTo(center - 10, center + 11);
    ctx.closePath();
    ctx.fillStyle = '#35b6ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Outer ring.
    ctx.beginPath();
    ctx.arc(center, center, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(80, 200, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
}
