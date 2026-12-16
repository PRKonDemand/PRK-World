// Central configuration for PRK World. Distances are in metres.
export const CONFIG = {
  version: '0.1.0',
  build: '2026.12.16',
  physics: {
    gravity: -24,
    fixedStep: 1 / 60,
    ccd: true,
  },
  world: {
    halfExtent: 2000,
    seed: 20261216,
  },
  city: {
    halfExtent: 1000,
    blockSize: 130,
    streetWidth: 14,
  },
  river: {
    halfWidth: 72,
    waterY: 0.15,
    bedY: -24,
    length: 4000,
  },
  player: {
    radius: 0.42,
    halfHeight: 0.62,
    startX: -190,
    startY: 2,
    startZ: 100,
    walkSpeed: 5.2,
    sprintSpeed: 8.5,
    swimSpeedScale: 0.55,
    jumpSpeed: 8.5,
    killY: -60,
  },
  camera: {
    startYaw: -Math.PI / 2,
    pitch: 0.22,
    distance: 10,
    minDistance: 2.8,
    maxDistance: 20,
    minPitch: -0.2,
    maxPitch: 0.85,
    sensitivity: 0.0045,
    targetHeight: 1.1,
    damping: 9,
  },
  birds: {
    count: 18,
    speed: 12,
  },
};
