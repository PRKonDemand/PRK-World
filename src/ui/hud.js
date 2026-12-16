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
