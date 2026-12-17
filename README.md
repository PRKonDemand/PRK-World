# PRK World

An open, physics-driven city you can walk around in the browser. Shanghai-inspired:
a wide river down the middle, Bund-style stone facades on the west bank, glass
towers and two landmarks on the east bank, two bridges, and birds circling above.

Built with **Three.js** (rendering) and **Rapier** (physics). Both libraries are
vendored in `vendor/`, so the project needs no build step and no internet.

## Run it

The project uses ES modules, so it must be served over HTTP (opening
`index.html` by double-clicking will not work).

```bash
cd prk-world
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Any static server works (`npx serve`, nginx, GitHub Pages).

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | `WASD` / arrow keys | drag anywhere on the left half |
| Look around | drag with the mouse | drag anywhere on the right half |
| Zoom | mouse wheel | pinch with two fingers |
| Jump | `Space` | — |
| Sprint | `Shift` | push the joystick fully |

## File map

Every part of the world is its own file, so changing one thing never means
touching the whole game.

```
index.html              page shell: canvas + module script
styles.css              HUD styling
src/
  config.js             ALL tunable numbers (world size, river, player, camera)
  main.js               wiring only - creates modules and runs the loop
  core/
    engine.js           renderer, scene, camera, main loop
    physics.js          Rapier world, fixed timestep, collider helpers
    input.js            keyboard, mouse, touch joystick, pinch zoom
    math.js             clamp/damp/random/quaternion helpers
    textures.js         procedural textures (windows, stone, ground, water)
  world/
    sky.js              sky dome, sun, ambient light, fog
    ground.js           the big ground, river bed, world-edge walls
    roads.js            street grid
    river.js            water surface + "is the player in the river" query
    buildings.js        city blocks (Bund facades + Pudong towers)
    towers.js           PRK Tower and the pearl-style TV tower
    bridges.js          cable-stayed and beam bridges
    boxes.js            shared "mesh + collider" box factory
    merge.js            merges static meshes per material (draw-call cut)
    birds.js            birds circling above the city
  player/
    player.js           capsule player + Rapier character controller
    camera.js           third-person camera (swipe to look, pinch to zoom)
  ui/
    hud.js              mobile gaming HUD, minimap, settings, build stamp
vendor/
  three.module.js       Three.js r187
  rapier.mjs            Rapier 3D 0.21 (compat build, wasm inlined)
```

## Adding something new

1. Create a module in `src/world/`, export a `create<Thing>(scene, physics)` function.
2. Build shapes with `addSolidBox()` from `world/boxes.js` — it creates the mesh
   **and** the matching collider, so the object is automatically solid.
3. Add the numbers you may want to tweak to `config.js`.
4. Call the function once in `src/main.js`.

## Physics notes

- Fixed timestep (1/60 s) with a substep cap, so movement does not change with frame rate.
- The player is a capsule moved by Rapier's kinematic character controller:
  every step is swept against the world, which is what stops objects passing
  through walls and buildings.
- Slopes up to 52° are climbable, steps up to 0.5 m are climbed automatically,
  and the character slides along walls instead of sticking.
- Bridge decks, ramps and railings are real colliders, not decoration.
- Dynamic bodies (props, later the car) are created with CCD enabled.
- The 4 km ground is built from 250-unit collider tiles. One giant box loses
  precision in a 32-bit physics world: the character sinks 20 cm into it and
  slides at half speed. Tiles keep every contact local and exact.
- The camera casts a ray towards its wanted position, so it never sits inside
  a building.

## Status

Milestone 1 (v0.1.0): tiled 4 km ground, river with swimming, 300+ Shanghai-style
blocks, PRK Tower and the pearl tower, two bridges, circling birds, a walking
player with a Rapier character controller, third-person camera with swipe and
pinch, HUD with a build stamp.

Mobile gaming HUD, minimap, graphics settings, boats and riverfront
trains are in. Next: the car and driving, NPC traffic, and interiors.
