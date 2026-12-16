// On-screen text: controls hint, live stats and the build stamp.

import { CONFIG } from '../config.js';

export class HUD {
  constructor() {
    this.root = document.createElement('div');
    this.root.className = 'hud';
    document.body.appendChild(this.root);

    this.hint = document.createElement('div');
    this.hint.className = 'hint';
    this.hint.innerHTML = `
      <div class="hint-title">PRK World</div>
      <div class="hint-row"><b>Move</b> WASD / arrows, or drag the left half of the screen</div>
      <div class="hint-row"><b>Look</b> drag the right half, or move the mouse while holding it</div>
      <div class="hint-row"><b>Zoom</b> mouse wheel or pinch</div>
      <div class="hint-row"><b>Jump</b> Space</div>
      <div class="hint-row"><b>Sprint</b> Shift</div>
    `;
    this.root.appendChild(this.hint);

    this.stats = document.createElement('div');
    this.stats.className = 'stats';
    this.root.appendChild(this.stats);

    this.controlsToggle = document.createElement('button');
    this.controlsToggle.className = 'control-toggle';
    this.controlsToggle.type = 'button';
    this.controlsToggle.textContent = 'Controls';
    this.controlsToggle.setAttribute('aria-expanded', 'false');
    this.root.appendChild(this.controlsToggle);

    this.controlPanel = document.createElement('div');
    this.controlPanel.className = 'control-panel';
    this.controlPanel.hidden = true;
    this.controlPanel.innerHTML = `
      <div class="control-panel-title">Explore controls</div>
      <button class="control-action" type="button" data-action="swipe">Swipe camera: ON</button>
      <button class="control-action" type="button" data-action="fly">Fly mode: OFF</button>
      <div class="flight-actions" hidden>
        <button class="control-action" type="button" data-action="rise">Hold to rise</button>
        <button class="control-action" type="button" data-action="descend">Hold to descend</button>
      </div>
      <div class="control-note">Move with the left joystick. Drag the right side to look around.</div>
    `;
    this.root.appendChild(this.controlPanel);

    this.controlsToggle.addEventListener('click', () => {
      this.controlPanel.hidden = !this.controlPanel.hidden;
      this.controlsToggle.setAttribute('aria-expanded', String(!this.controlPanel.hidden));
    });
    this.controlPanel.querySelector('[data-action="swipe"]').addEventListener('click', (event) => {
      this.actions?.onSwipeToggle?.();
      event.currentTarget.textContent = `Swipe camera: ${this.actions?.getSwipeEnabled?.() ? 'ON' : 'OFF'}`;
    });
    this.controlPanel.querySelector('[data-action="fly"]').addEventListener('click', (event) => {
      this.actions?.onFlyToggle?.();
      event.currentTarget.textContent = `Fly mode: ${this.actions?.getFlyMode?.() ? 'ON' : 'OFF'}`;
      this.controlPanel.querySelector('.flight-actions').hidden = !this.actions?.getFlyMode?.();
    });
    for (const button of this.controlPanel.querySelectorAll('[data-action="rise"], [data-action="descend"]')) {
      const value = button.dataset.action === 'rise' ? 1 : -1;
      button.addEventListener('pointerdown', (event) => { event.preventDefault(); this.actions?.onFlyVertical?.(value); });
      const stop = () => this.actions?.onFlyVertical?.(0);
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointercancel', stop);
      button.addEventListener('pointerleave', stop);
    }

    this.stamp = document.createElement('div');
    this.stamp.className = 'stamp';
    this.stamp.textContent = `PRK World v${CONFIG.version} · build ${CONFIG.build}`;
    this.root.appendChild(this.stamp);

    this.loading = document.createElement('div');
    this.loading.className = 'loading';
    this.loading.textContent = 'Building PRK World…';
    document.body.appendChild(this.loading);

    this._hintTimer = window.setTimeout(() => this.fadeHint(), 11000);
  }

  setActions(actions) {
    this.actions = actions;
  }

  fadeHint() {
    this.hint.classList.add('faded');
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
    const { fps, position, grounded, swimming } = state;
    const mode = swimming ? 'swimming' : grounded ? 'on foot' : 'in the air';
    this.stats.textContent =
      `${fps} fps · ${mode} · ` +
      `x ${position.x.toFixed(0)} y ${position.y.toFixed(1)} z ${position.z.toFixed(0)}`;
  }
}
