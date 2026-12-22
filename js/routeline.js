// The faint blue line along the road to your waypoint, or to where the job in hand wants you.
import * as THREE from '../lib/three.module.min.js';
import { heightAt } from './deckheight.js';
import { levelFor } from './world.js';

const WIDE = 1.3, STEP = 3;      // metres

export function createRouteLine(scene, game) {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: 0.45,
    depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  let drawn = null;

  /** path: [x, y] pairs, or null. Only rebuilt when it is a new one. */
  return path => {
    if (path === drawn) return;
    drawn = path;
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
  };
}
