// Renderer, scene, camera and the main loop. Nothing game-specific lives here.
//
// The loop is an explicit requestAnimationFrame loop driven by a
// performance.now() deltaTime (seconds, clamped so a background tab or a
// long frame can never teleport physics). Resolution uses devicePixelRatio
// scaling with slow, hysteretic adaptation: if the frame rate stays low the
// pixel ratio steps down, if there is headroom it steps back up, and changes
// are rate-limited so the image never flickers between scales.

import * as THREE from '../../vendor/three.module.js';

export const QUALITY_LEVELS = {
  low: {
    label: 'Low',
    pixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    shadowType: 'PCF',
    shadowRadius: 1,
    exposure: 1.0,
    fogNear: 220,
    fogFar: 1400,
    envMapIntensity: 0.35,
    anisotropy: 2,
  },
  medium: {
    label: 'Medium',
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 1024,
    shadowType: 'PCF',
    shadowRadius: 2,
    exposure: 1.02,
    fogNear: 280,
    fogFar: 1900,
    envMapIntensity: 0.6,
    anisotropy: 4,
  },
  high: {
    label: 'High',
    pixelRatio: 2,
    shadows: true,
    shadowMapSize: 2048,
    shadowType: 'PCFSoft',
    shadowRadius: 3,
    exposure: 1.05,
    fogNear: 320,
    fogFar: 2400,
    envMapIntensity: 0.9,
    anisotropy: 8,
  },
  ultra: {
    label: 'Ultra',
    pixelRatio: 2.5,
    shadows: true,
    shadowMapSize: 4096,
    shadowType: 'PCFSoft',
    shadowRadius: 4,
    exposure: 1.12,
    fogNear: 420,
    fogFar: 3200,
    envMapIntensity: 1.25,
    anisotropy: 16,
  },
};

const MIN_PIXEL_RATIO = 0.75;
const SCALE_STEP = 0.15;
const SCALE_COOLDOWN_MS = 2500;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.quality = 'high';
    this._preset = QUALITY_LEVELS.high;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      // MSAA anti-aliasing on the default framebuffer, combined with the
      // devicePixelRatio scaling below for clean edges on mobile screens.
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this._maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this._pixelRatioScale = 1;
    this._applyPixelRatio(true);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    // Near plane pushed out and far plane pulled in versus a naive setup:
    // better depth-buffer precision means less z-fighting flicker on roads,
    // decks and other near-coplanar surfaces.
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.5, 4500);
    this.camera.position.set(-160, 12, 30);

    this.updaters = [];
    this.fps = 0;
    this._frames = 0;
    this._fpsTime = 0;
    this._rafId = null;
    this._lastFrameTime = 0;
    this._lastScaleChangeAt = 0;
    this._slowFrames = 0;
    this._fastFrames = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this.resize());
    }
    document.addEventListener('visibilitychange', () => {
      // Reset the clock when returning so deltaTime does not jump.
      this._lastFrameTime = 0;
    });
  }

  _targetPixelRatio() {
    const deviceRatio = window.devicePixelRatio || 1;
    const capped = Math.min(deviceRatio, this._preset.pixelRatio);
    return Math.max(MIN_PIXEL_RATIO, capped * this._pixelRatioScale);
  }

  _applyPixelRatio(force = false) {
    const next = this._targetPixelRatio();
    const current = this.renderer.getPixelRatio();
    if (!force && Math.abs(next - current) < 0.03) return;
    this.renderer.setPixelRatio(next);
    this.resize();
  }

  // Adaptive resolution: step down only after sustained slow frames, step
  // up only after sustained headroom, and never more than once per cooldown.
  _adaptPixelRatio(dt, now) {
    if (now - this._lastScaleChangeAt < SCALE_COOLDOWN_MS) return;
    if (dt > 1 / 45) {
      this._slowFrames += 1;
      this._fastFrames = 0;
    } else if (dt < 1 / 75) {
      this._fastFrames += 1;
      this._slowFrames = 0;
    } else {
      this._slowFrames = 0;
      this._fastFrames = 0;
    }

    if (this._slowFrames >= 90 && this._pixelRatioScale > 0.55) {
      this._pixelRatioScale = Math.max(0.55, this._pixelRatioScale - SCALE_STEP);
      this._lastScaleChangeAt = now;
      this._slowFrames = 0;
      this._applyPixelRatio();
    } else if (this._fastFrames >= 240 && this._pixelRatioScale < 1) {
      this._pixelRatioScale = Math.min(1, this._pixelRatioScale + SCALE_STEP / 2);
      this._lastScaleChangeAt = now;
      this._fastFrames = 0;
      this._applyPixelRatio();
    }
  }

  // Apply a graphics quality preset immediately: resolution scale, shadow
  // rendering and resolution, tone-mapping exposure, fog distance,
  // environment reflection strength and texture anisotropy.
  setQuality(level) {
    const preset = QUALITY_LEVELS[level] || QUALITY_LEVELS.high;
    this.quality = QUALITY_LEVELS[level] ? level : 'high';
    this._preset = preset;
    this._pixelRatioScale = 1;

    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type =
      preset.shadowType === 'PCFSoft' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.renderer.toneMappingExposure = preset.exposure;

    if (this.scene.fog) {
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }

    const anisotropy = Math.min(this._maxAnisotropy, preset.anisotropy);
    this.scene.traverse((object) => {
      if (object.isDirectionalLight && object.userData.shadowCaster) {
        object.castShadow = preset.shadows;
        object.shadow.radius = preset.shadowRadius;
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
        for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
          const texture = material[slot];
          if (texture && texture.anisotropy !== anisotropy) {
            texture.anisotropy = anisotropy;
            texture.needsUpdate = true;
          }
        }
        material.needsUpdate = true;
      }
    });

    this._applyPixelRatio(true);
    return this.quality;
  }

  resize() {
    const viewport = window.visualViewport;
    const width = Math.round(viewport ? viewport.width : window.innerWidth);
    const height = Math.round(viewport ? viewport.height : window.innerHeight);
    if (width <= 0 || height <= 0) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  onUpdate(fn) {
    this.updaters.push(fn);
  }

  start() {
    if (this._rafId !== null) return;
    this._lastFrameTime = 0;
    const frame = (now) => {
      this._rafId = requestAnimationFrame(frame);
      if (!this._lastFrameTime) this._lastFrameTime = now;
      // deltaTime in seconds, clamped: physics uses its own fixed-step
      // accumulator, this only bounds how much time one frame can claim.
      const deltaTime = Math.min((now - this._lastFrameTime) / 1000, 0.1);
      this._lastFrameTime = now;

      this._fpsTime += deltaTime;
      this._frames += 1;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._frames / this._fpsTime);
        this._frames = 0;
        this._fpsTime = 0;
      }
      this._adaptPixelRatio(deltaTime, now);
      for (const fn of this.updaters) fn(deltaTime);
      this.renderer.render(this.scene, this.camera);
    };
    this._rafId = requestAnimationFrame(frame);
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._lastFrameTime = 0;
  }
}
