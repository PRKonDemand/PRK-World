// Bridges across the river. Decks, ramps and railings are all solid.

import * as THREE from '../../vendor/three.module.js';
import { CONFIG } from '../config.js';
import { addSolidBox } from './boxes.js';
import { quatFromEuler } from '../core/math.js';
import { makeBridgeDeckTexture, makeConcreteTexture } from '../core/textures.js';

export function createBridges(scene, physics) {
  const group = new THREE.Group();
  group.name = 'bridges';
  scene.add(group);

  const deckMaterial = new THREE.MeshStandardMaterial({
    map: makeBridgeDeckTexture(),
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6d9dc,
    roughness: 0.42,
    metalness: 0.6,
    envMapIntensity: 0.8,
  });
  const pylonMaterial = new THREE.MeshStandardMaterial({
    map: makeConcreteTexture(),
    roughness: 0.78,
    envMapIntensity: 0.45,
  });
  const cableMaterial = new THREE.LineBasicMaterial({ color: 0x50565c });

  const riverHalf = CONFIG.river.halfWidth;

  // Main cable-stayed bridge at z = 0.
  buildBridge({
    z: 0,
    deckTopY: 6.4,
    halfSpan: riverHalf + 60,
    rampLength: 62,
    width: 26,
    pylons: true,
  });

  // A second, lower beam bridge further north.
  buildBridge({
    z: -520,
    deckTopY: 4.6,
    halfSpan: riverHalf + 40,
    rampLength: 52,
    width: 18,
    pylons: false,
  });

  function buildBridge({ z, deckTopY, halfSpan, rampLength, width, pylons }) {
    const deckThickness = 1.2;

    // Deck across the water.
    addSolidBox(scene, physics, {
      x: 0,
      y: deckTopY - deckThickness / 2,
      z,
      w: halfSpan * 2,
      h: deckThickness,
      d: width,
      material: deckMaterial,
      tile: 8,
      parent: group,
    });

    // Railings along both edges - solid, so the player cannot walk off.
    for (const side of [-1, 1]) {
      addSolidBox(scene, physics, {
        x: 0,
        y: deckTopY + 0.7,
        z: z + side * (width / 2 - 0.3),
        w: halfSpan * 2,
        h: 1.4,
        d: 0.6,
        material: railMaterial,
        parent: group,
      });
    }

    // Ramps down to each bank.
    const angle = Math.atan2(deckTopY, rampLength);
    const rampLengthFull = Math.hypot(rampLength, deckTopY);
    for (const side of [-1, 1]) {
      addSolidBox(scene, physics, {
        x: side * (halfSpan + rampLength / 2),
        // Lowered by half the deck thickness so the ramp's top surface
        // meets the ground and the deck flush, with no lip to jump over.
        y: deckTopY / 2 - deckThickness / 2,
        z,
        w: rampLengthFull,
        h: deckThickness,
        d: width,
        material: deckMaterial,
        tile: 8,
        rotation: quatFromEuler(0, 0, -side * angle),
        parent: group,
      });
      // Ramp railings, same slope.
      for (const railSide of [-1, 1]) {
        addSolidBox(scene, physics, {
          x: side * (halfSpan + rampLength / 2),
          y: deckTopY / 2 + 0.1,
          z: z + railSide * (width / 2 - 0.3),
          w: rampLengthFull,
          h: 1.2,
          d: 0.5,
          material: railMaterial,
          rotation: quatFromEuler(0, 0, -side * angle),
          parent: group,
        });
      }
    }

    if (!pylons) return;

    // Two pylons standing in the river, with cables down to the deck.
    for (const side of [-1, 1]) {
      const pylonX = side * 30;
      const pylonHeight = 62;
      addSolidBox(scene, physics, {
        x: pylonX,
        y: deckTopY + pylonHeight / 2,
        z,
        w: 7,
        h: pylonHeight,
        d: 7,
        material: pylonMaterial,
        parent: group,
      });

      const topY = deckTopY + pylonHeight;
      for (let i = 1; i <= 7; i += 1) {
        for (const direction of [-1, 1]) {
          const deckX = pylonX + direction * i * 12;
          if (Math.abs(deckX) > halfSpan) continue;
          const points = [
            new THREE.Vector3(pylonX, topY, z),
            new THREE.Vector3(deckX, deckTopY + 1.2, z),
          ];
          const geometry = new THREE.BufferGeometry().setFromPoints(points);
          group.add(new THREE.Line(geometry, cableMaterial));
        }
      }
    }
  }

  return { group };
}
