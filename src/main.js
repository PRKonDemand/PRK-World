// Application bootstrap: creates the world, connects input and runs physics.
import { Engine } from './core/engine.js';
import { Physics } from './core/physics.js';
import { Input } from './core/input.js';
import { Player } from './player/player.js';
import { ThirdPersonCamera } from './player/camera.js';
import { HUD } from './ui/hud.js';
import { createSky } from './world/sky.js';
import { createGround } from './world/ground.js';
import { createRiver } from './world/river.js';
import { createRoads } from './world/roads.js';
import { createBuildings } from './world/buildings.js';
import { createTowers } from './world/towers.js';
import { createBridges } from './world/bridges.js';
import { createBirds } from './world/birds.js';

async function start() {
  const canvas = document.getElementById('scene');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('The render canvas (#scene) is missing from index.html.');
  }

  const hud = new HUD();
  try {
    const engine = new Engine(canvas);
    const physics = await Physics.create();
    const input = new Input();
    input.attach(canvas);

    // Static world first, then the player and its camera.
    const sky = createSky(engine.scene);
    createGround(engine.scene, physics);
    const river = createRiver(engine.scene, physics);
    createRoads(engine.scene);
    createBuildings(engine.scene, physics);
    createTowers(engine.scene, physics);
    createBridges(engine.scene, physics);
    const birds = createBirds(engine.scene);

    const player = new Player(physics, engine.scene, river);
    const camera = new ThirdPersonCamera(engine.camera, physics, player.collider);

    hud.setActions({
      onSwipeToggle: () => { input.swipeEnabled = !input.swipeEnabled; },
      getSwipeEnabled: () => input.swipeEnabled,
      onFlyToggle: () => { input.flyMode = !input.flyMode; input.flyVertical = 0; },
      getFlyMode: () => input.flyMode,
      onFlyVertical: (value) => { input.flyVertical = value; },
    });

    let accumulator = 0;
    let hudElapsed = 0;
    const fixedStep = 1 / 60;

    engine.onUpdate((frameDelta) => {
      accumulator = Math.min(accumulator + frameDelta, fixedStep * 5);

      while (accumulator >= fixedStep) {
        player.fixedUpdate(fixedStep, input, camera.yaw);
        physics.step();
        accumulator -= fixedStep;
      }

      player.syncVisual();
      camera.update(frameDelta, player.eyePosition, input);
      river.update(frameDelta);
      birds.update(frameDelta);
      sky.update(player.position);

      hudElapsed += frameDelta;
      if (hudElapsed >= 0.2) {
        hud.update({
          fps: engine.fps,
          position: player.position,
          grounded: player.grounded,
          swimming: player.swimming,
        });
        hudElapsed = 0;
      }
    });

    camera.update(0, player.eyePosition, input);
    hud.ready();
    engine.start();

    window.addEventListener('pagehide', () => {
      engine.stop();
      physics.world.free();
    }, { once: true });
  } catch (error) {
    console.error('PRK World failed to start:', error);
    hud.fail(`Unable to start PRK World. ${error?.message || error}`);
  }
}

start().catch((error) => {
  console.error('PRK World bootstrap error:', error);
  const overlay = document.querySelector('.loading');
  if (overlay) {
    overlay.classList.remove('hidden');
    overlay.classList.add('error');
    overlay.textContent = `Unable to start PRK World. ${error?.message || error}`;
  }
});
