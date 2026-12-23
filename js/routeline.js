// The blue line along the left-hand lane to your waypoint, or to where the race or job in hand wants you,
// with a fainter one on to the place after that.
import * as THREE from '../lib/three.module.min.js';
import { heightAt } from './deckheight.js';
import { levelFor } from './world.js';
import { inLane } from './roadline.js';

const WIDE = 1.3, STEP = 3;      // metres
const LEGS = [{ color: 0x3aa0ff, opacity: 0.6 }, { color: 0x9fd2ff, opacity: 0.35 }];

export function createRouteLine(scene, game) {
  const meshes = LEGS.map(look => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...look, transparent: true,
      depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  let drawn = null;

  function lay(mesh, middle) {
    const path = middle && inLane(game.world, middle);
    mesh.visible = !!path && path.length > 1;
    if (!mesh.visible) return;
    const at = [];
    let lv = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i], len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      const nx = (ay - by) / len * WIDE / 2, ny = (bx - ax) / len * WIDE / 2, n = Math.ceil(len / STEP), heading = Math.atan2(by - ay, bx - ax);
      for (let k = 0; k < n; k++) {
        const x = ax + (bx - ax) * k / n, z = ay + (by - ay) * k / n, x2 = ax + (bx - ax) * (k + 1) / n, z2 = ay + (by - ay) * (k + 1) / n;
        lv = levelFor(game.world, lv, x, z, heading, true);      // over the bridges, not under them
        const y = heightAt(x, z, lv) + 0.12;
        at.push(x + nx, y, z + ny, x - nx, y, z - ny, x2 - nx, y, z2 - ny, x + nx, y, z + ny, x2 - nx, y, z2 - ny, x2 + nx, y, z2 + ny);
      }
    }
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  }

  /** legs: up to two paths of [x, y] pairs, or null. Only rebuilt when they are new ones. */
  return legs => {
    if (legs === drawn) return;
    drawn = legs;
    meshes.forEach((mesh, i) => lay(mesh, legs?.[i]));
  };
}
