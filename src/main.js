// Application bootstrap: creates the world, connects input and runs physics.
import { CONFIG } from './config.js';
import { Engine } from './core/engine.js';
import { Physics } from './core/physics.js';
import { Input } from './core/input.js';
import { Player } from './player/player.js';
import { Vehicle } from './vehicles/car.js';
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
import { createTrains } from './world/trains.js';
import { mergeStaticGroup } from './world/merge.js';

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
    const roads = createRoads(engine.scene);
    const buildings = createBuildings(engine.scene, physics);
    const towers = createTowers(engine.scene, physics);
    const bridges = createBridges(engine.scene, physics);
    const birds = createBirds(engine.scene);
    const trains = createTrains(engine.scene, physics);

    // Collapse the static city into a handful of draw calls (one per
    // material) instead of thousands of individual meshes. Colliders are
    // untouched; they live in the physics world.
    mergeStaticGroup(roads);
    mergeStaticGroup(buildings.group);
    mergeStaticGroup(towers.group);
    mergeStaticGroup(bridges.group);

    // Default graphics quality: High.
    engine.setQuality('high');

    const player = new Player(physics, engine.scene, river);
    const car = new Vehicle(physics, engine.scene);
    const camera = new ThirdPersonCamera(engine.camera, physics, player.collider);
    let driving = false;

    const toggleDriving = () => {
      driving = !driving;
      input.keys.clear();
      input.setJoystick(0, 0, false);
      input.accelerateHeld = false;
      input.brakeHeld = false;
      if (driving) {
        player.mesh.visible = false;
        player.collider.setEnabled(false);
        camera.playerCollider = car.collider;
        camera.distance = 10;
        camera.targetHeight = 1.45;
      } else {
        const p = car.position;
        player.teleport(p.x + 2.8, Math.max(1.05, p.y + 0.55), p.z);
        player.collider.setEnabled(true);
        player.mesh.visible = true;
        car.reset();
        camera.playerCollider = player.collider;
        camera.targetHeight = 1.1;
      }
      return driving;
    };

    let paused = false;
    hud.setActions({
      onSwipeToggle: () => { input.swipeEnabled = !input.swipeEnabled; },
      getSwipeEnabled: () => input.swipeEnabled,
      onFlyToggle: () => { input.flyMode = !input.flyMode; input.flyVertical = 0; },
      getFlyMode: () => input.flyMode,
      onFlyVertical: (value) => { input.flyVertical = value; },
      onJoystick: (x, y, active) => input.setJoystick(x, y, active),
      onRun: (held) => { input.runHeld = held; },
      onMoveSpeedChange: (multiplier) => { input.moveSpeedMultiplier = multiplier; },
      onJump: () => input.queueJump(),
      onDriveToggle: () => toggleDriving(),
      getDriving: () => driving,
      onAccelerate: (held) => { input.accelerateHeld = held; },
      onBrake: (held) => { input.brakeHeld = held; },
      onCameraCycle: () => camera.cycleMode(),
      onQuality: (level) => engine.setQuality(level),
      onPauseToggle: (isPaused) => {
        paused = isPaused;
        if (paused) {
          input.keys.clear();
          input.runHeld = false;
          input.flyVertical = 0;
          input.accelerateHeld = false;
          input.brakeHeld = false;
        }
      },
    });

    let accumulator = 0;
    const fixedStep = CONFIG.physics.fixedStep;

    engine.onUpdate((frameDelta) => {
      if (paused) return;

      accumulator = Math.min(accumulator + frameDelta, fixedStep * 5);

      while (accumulator >= fixedStep) {
        if (driving) car.fixedUpdate(fixedStep, input);
        else player.fixedUpdate(fixedStep, input, camera.yaw);
        physics.step();
        accumulator -= fixedStep;
      }

      player.syncVisual(frameDelta);
      if (driving) car.syncVisual();
      camera.update(frameDelta, driving ? car.position : player.eyePosition, input);
      river.update(frameDelta);
      trains.update(frameDelta);
      birds.update(frameDelta);
      const activePosition = driving ? car.position : player.position;
      sky.update(activePosition);

      hud.update({
        fps: engine.fps,
        position: activePosition,
        grounded: player.grounded,
        swimming: player.swimming,
        flyMode: input.flyMode,
        joystick: input.joystick,
        yaw: camera.yaw,
        boats: river.boats,
        driving,
        speedKmh: car.speedKmh,
      });
    });

    camera.update(0, player.eyePosition, input);
    player.syncVisual(0);
    hud.ready();
    engine.start();

    // Survive the mobile back-forward cache: only free the physics world
    // when the page is really going away, and restart the loop on restore.
    let suspended = false;
    window.addEventListener('pagehide', (event) => {
      engine.stop();
      if (event.persisted) {
        suspended = true;
      } else {
        physics.world.free();
      }
    });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && suspended) {
        suspended = false;
        engine.start();
      }
    });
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
