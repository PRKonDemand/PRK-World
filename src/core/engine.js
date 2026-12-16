// Renderer, scene, camera and the main loop. Nothing game-specific lives here.

import * as THREE from '../../vendor/three.module.js';

export const QUALITY_LEVELS = {
  low: {
    label: 'Low',
    pixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    shadowType: 'PCF',
    exposure: 1.0,
    fogNear: 220,
    fogFar: 1400,
    envMapIntensity: 0.35,
  },
  medium: {
    label: 'Medium',
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    shadowType: 'PCF',
    exposure: 1.02,
    fogNear: 280,
    fogFar: 1900,
    envMapIntensity: 0.6,
  },
  high: {
    label: 'High',
    pixelRatio: 2,
    shadows: true,
    shadowMapSize: 2048,
    shadowType: 'PCFSoft',
    exposure: 1.05,
    fogNear: 320,
    fogFar: 2400,
    envMapIntensity: 0.9,
  },
  ultra: {
    label: 'Ultra',
    pixelRatio: 2.5,
    shadows: true,
    shadowMapSize: 4096,
    shadowType: 'PCFSoft',
    exposure: 1.12,
    fogNear: 420,
    fogFar: 3200,
    envMapIntensity: 1.25,
  },
};

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.quality = 'high';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 6000);
    this.camera.position.set(-160, 12, 30);

    this.clock = new THREE.Clock();
    this.updaters = [];
    this.fps = 0;
    this._frames = 0;
    this._fpsTime = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  // Apply a graphics quality preset immediately: resolution scale, shadow
  // rendering and resolution, tone-mapping exposure, fog distance and
  // environment reflection strength. Antialiasing is fixed at renderer
  // creation time, so resolution scale carries that part of the quality.
  setQuality(level) {
    const preset = QUALITY_LEVELS[level] || QUALITY_LEVELS.high;
    this.quality = QUALITY_LEVELS[level] ? level : 'high';

    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, preset.pixelRatio),
    );
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type =
      preset.shadowType === 'PCFSoft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMappingExposure = preset.exposure;

    if (this.scene.fog) {
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }

    this.scene.traverse((object) => {
      if (object.isDirectionalLight && object.userData.shadowCaster) {
        object.castShadow = preset.shadows;
        if (object.shadow.mapSize.x !== preset.shadowMapSize) {
          object.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
          if (object.shadow.map) {
            object.shadow.map.dispose();
            object.shadow.map = null;
          }
        }
      }
      const materials = Array.isArray(object.material)
        ? object.material
        : object.material
          ? [object.material]
          : [];
      for (const material of materials) {
        if ('envMapIntensity' in material) {
          material.envMapIntensity = preset.envMapIntensity;
        }
        material.needsUpdate = true;
      }
    });

    this.resize();
    return this.quality;
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  onUpdate(fn) {
    this.updaters.push(fn);
  }

  start() {
    this.clock.start();
    this.renderer.setAnimationLoop(() => {
      const dt = Math.min(this.clock.getDelta(), 0.1);
      this._fpsTime += dt;
      this._frames += 1;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._frames / this._fpsTime);
        this._frames = 0;
        this._fpsTime = 0;
      }
      for (const fn of this.updaters) fn(dt);
      this.renderer.render(this.scene, this.camera);
    });
  }

  stop() {
    this.renderer.setAnimationLoop(null);
  }
}
