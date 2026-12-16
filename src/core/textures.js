// Procedural textures. Generated once at start-up so the project needs no image files.

import * as THREE from '../../vendor/three.module.js';

function canvas2d(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d') };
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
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
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
