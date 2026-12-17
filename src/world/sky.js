// Sky dome, sun, ambient light and distance fog (Shanghai-style haze).

import * as THREE from '../../vendor/three.module.js';

// Small procedural gradient environment so standard materials (especially
// the water) have something realistic to reflect without image files.
function makeEnvironmentTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, '#2f6fb8');
  gradient.addColorStop(0.45, '#9fc3dd');
  gradient.addColorStop(0.55, '#d9e6ee');
  gradient.addColorStop(0.62, '#7d8a90');
  gradient.addColorStop(1, '#4a545c');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 256);
  // Bright sun patch for specular highlights on the water.
  const sun = ctx.createRadialGradient(360, 70, 4, 360, 70, 90);
  sun.addColorStop(0, 'rgba(255,246,220,1)');
  sun.addColorStop(0.25, 'rgba(255,238,200,0.55)');
  sun.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSky(scene) {
  scene.fog = new THREE.Fog(0xc3d3dd, 320, 2400);
  scene.environment = makeEnvironmentTexture();

  const skyGeometry = new THREE.SphereGeometry(3200, 32, 16);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2f6fb8) },
      bottomColor: { value: new THREE.Color(0xd9e6ee) },
      offset: { value: 200 },
      exponent: { value: 0.75 },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        float t = pow(max(h, 0.0), exponent);
        gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeometry, skyMaterial);
  sky.frustumCulled = false;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xbcd6ea, 0x6b6357, 1.55);
  scene.add(hemi);

  // Soft fill from the opposite side so west-facing walls are not black silhouettes.
  const fill = new THREE.DirectionalLight(0xdce9f5, 0.55);
  fill.position.set(-400, 260, -220);
  scene.add(fill);

  const sun = new THREE.DirectionalLight(0xfff3e0, 2.1);
  sun.position.set(320, 520, 240);
  sun.castShadow = true;
  sun.userData.shadowCaster = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 3;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 1600;
  const shadowSpan = 160;
  sun.shadow.camera.left = -shadowSpan;
  sun.shadow.camera.right = shadowSpan;
  sun.shadow.camera.top = shadowSpan;
  sun.shadow.camera.bottom = -shadowSpan;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.35;
  scene.add(sun);
  scene.add(sun.target);

  // Keep the shadow box and the sky dome around the player so a 4 km world
  // still gets sharp shadows and a correct horizon at the edges.
  const sunOffset = new THREE.Vector3(320, 520, 240);
  function update(playerPosition) {
    sun.target.position.copy(playerPosition);
    sun.position.copy(playerPosition).add(sunOffset);
    sun.target.updateMatrixWorld();
    sky.position.set(playerPosition.x, 0, playerPosition.z);
  }

  return { sky, sun, hemi, update };
}
