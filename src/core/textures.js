// Procedural textures. Generated once at start-up so the project needs no image files.
// Every texture uses mipmaps, linear filtering and anisotropy so surfaces stay
// clean at glancing angles instead of shimmering (the engine raises the
// anisotropy further on higher graphics presets).

import * as THREE from '../../vendor/three.module.js';

function canvas2d(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finishTexture(texture, { srgb = true } = {}) {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// Window grid for towers: dark glass with lit panes.
export function makeWindowTexture() {
  const { canvas, ctx } = canvas2d(128, 128);
  ctx.fillStyle = '#243244';
  ctx.fillRect(0, 0, 128, 128);
  const cell = 16;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 128; x += cell) {
      const lit = Math.random() > 0.55;
      ctx.fillStyle = lit ? '#f4e2b0' : '#33465e';
      ctx.fillRect(x + 3, y + 4, cell - 6, cell - 8);
    }
  }
  return finishTexture(new THREE.CanvasTexture(canvas));
}

// Stone / concrete facade for the older riverside blocks.
export function makeFacadeTexture() {
  const { canvas, ctx } = canvas2d(128, 128);
  ctx.fillStyle = '#cdc4b4';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#b8ad9b';
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 128; x += 32) {
      ctx.fillRect(x + 8, y + 10, 16, 18);
    }
  }
  ctx.strokeStyle = '#a2988a';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 128; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  return finishTexture(new THREE.CanvasTexture(canvas));
}

// Grey noise for the ground plane.
export function makeGroundTexture() {
  const { canvas, ctx } = canvas2d(256, 256);
  ctx.fillStyle = '#8d9199';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i += 1) {
    const shade = 120 + Math.floor(Math.random() * 50);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.5)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finishTexture(new THREE.CanvasTexture(canvas));
}

// Ripple normal map for the river surface.
export function makeWaterNormalTexture() {
  const size = 256;
  const { canvas, ctx } = canvas2d(size, size);
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 14;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(150,150,255,0.85)');
    grad.addColorStop(1, 'rgba(128,128,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTexture(new THREE.CanvasTexture(canvas), { srgb: false });
}

// Clean concrete/asphalt for bridge decks: subtle aggregate noise, expansion
// joints and a painted edge line, tiled along the deck.
export function makeBridgeDeckTexture() {
  const { canvas, ctx } = canvas2d(256, 256);
  ctx.fillStyle = '#7e858d';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i += 1) {
    const shade = 105 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${shade},${shade + 3},${shade + 8},0.45)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(52,58,64,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(256, 2);
  ctx.moveTo(0, 254);
  ctx.lineTo(256, 254);
  ctx.stroke();
  ctx.fillStyle = 'rgba(240,244,246,0.9)';
  ctx.fillRect(0, 118, 256, 7);
  ctx.fillStyle = 'rgba(240,244,246,0.55)';
  ctx.fillRect(0, 24, 256, 5);
  ctx.fillRect(0, 227, 256, 5);
  return finishTexture(new THREE.CanvasTexture(canvas));
}

// Weathered concrete for bridge pylons and ramps.
export function makeConcreteTexture() {
  const { canvas, ctx } = canvas2d(256, 256);
  ctx.fillStyle = '#b9bec4';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i += 1) {
    const shade = 160 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${shade},${shade + 2},${shade + 6},0.4)`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctx.strokeStyle = 'rgba(120,128,136,0.55)';
  ctx.lineWidth = 2;
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x <= 256; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  return finishTexture(new THREE.CanvasTexture(canvas));
}

// Train carriage side: clean painted panels, a window band, doors and a
// coloured stripe. `base` and `stripe` are CSS colours.
export function makeTrainSideTexture(base = '#dfe6ec', stripe = '#1f7fd4') {
  const { canvas, ctx } = canvas2d(512, 128);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 84, 512, 16);
  ctx.fillStyle = 'rgba(20,28,36,0.85)';
  ctx.fillRect(0, 112, 512, 16);
  // Window band.
  for (let x = 18; x < 500; x += 46) {
    ctx.fillStyle = '#16222e';
    ctx.fillRect(x, 26, 34, 34);
    ctx.fillStyle = 'rgba(160,210,240,0.55)';
    ctx.fillRect(x + 3, 29, 13, 12);
  }
  // Doors.
  for (const doorX of [118, 352]) {
    ctx.strokeStyle = 'rgba(30,40,50,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(doorX, 18, 52, 92);
    ctx.beginPath();
    ctx.moveTo(doorX + 26, 18);
    ctx.lineTo(doorX + 26, 110);
    ctx.stroke();
    ctx.fillStyle = '#16222e';
    ctx.fillRect(doorX + 7, 28, 15, 30);
    ctx.fillRect(doorX + 30, 28, 15, 30);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 0, 512, 6);
  const texture = finishTexture(new THREE.CanvasTexture(canvas));
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}
