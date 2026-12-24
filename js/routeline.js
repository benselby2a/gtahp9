// The blue line along the left-hand lane to your waypoint, or to where the race or job in hand wants you,
// with a fainter one on to the place after that. None is under you or behind: it fades in a little way ahead.
import * as THREE from '../lib/three.module.min.js';
import { heightAt } from './deckheight.js';
import { meOf } from './passengers.js';
import { levelFor } from './world.js';
import { aheadFrom, inLane } from './roadline.js';

const WIDE = 1.3, STEP = 3;      // metres
// metres left clear in front of you, and then how many it takes to fade in
const CLEAR = { car: { gap: 3.5, fade: 10 }, foot: { gap: 0.8, fade: 1.5 } };
const LEGS = [{ color: 0x3aa0ff, opacity: 0.6 }, { color: 0x9fd2ff, opacity: 0.35 }];

/** Leaves out what comes before `from` metres along the line, and anything within `you.z` metres of you, and fades in over the next `fade`. */
function trimmed(material, cut) {
  const lift = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    lift(shader);
    Object.assign(shader.uniforms, cut);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float along;\nvarying highp vec3 vOn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = vec3(position.xz, along);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying highp vec3 vOn;\nuniform highp float from;\nuniform highp vec3 you;\nuniform highp float fade;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(you.z, you.z + fade, distance(vOn.xy, you.xy));')
      .replace('void main() {', 'void main() {\nif (vOn.z < from || distance(vOn.xy, you.xy) < you.z) discard;');
  };
  material.customProgramCacheKey = () => 'routeline';
  return material;
}

export function createRouteLine(scene, game) {
  const you = { value: new THREE.Vector3() }, from = { value: 0 }, fade = { value: 1 };
  let ahead = null;      // the line to the next place, in its lane
  const meshes = LEGS.map((look, i) => {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), trimmed(new THREE.MeshBasicMaterial({ ...look, transparent: true,
      depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { you, fade, from: i ? { value: 0 } : from }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  let drawn = null;

  function lay(mesh, middle) {
    const path = middle && inLane(game.world, middle);
    mesh.visible = !!path && path.length > 1;
    if (!mesh.visible) return null;
    const at = [], along = [];
    let lv = 0, gone = 0;
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1], [bx, by] = path[i], len = Math.hypot(bx - ax, by - ay);
      if (len < 0.01) continue;
      const nx = (ay - by) / len * WIDE / 2, ny = (bx - ax) / len * WIDE / 2, n = Math.ceil(len / STEP), heading = Math.atan2(by - ay, bx - ax);
      for (let k = 0; k < n; k++) {
        const x = ax + (bx - ax) * k / n, z = ay + (by - ay) * k / n, x2 = ax + (bx - ax) * (k + 1) / n, z2 = ay + (by - ay) * (k + 1) / n;
        lv = levelFor(game.world, lv, x, z, heading, true);      // over the bridges, not under them
        const y = heightAt(x, z, lv) + 0.12;
        at.push(x + nx, y, z + ny, x - nx, y, z - ny, x2 - nx, y, z2 - ny, x + nx, y, z + ny, x2 - nx, y, z2 - ny, x2 + nx, y, z2 + ny);
        const s = gone + len * k / n, s2 = gone + len * (k + 1) / n;
        along.push(s, s, s2, s, s2, s2);
      }
      gone += len;
    }
    mesh.geometry.dispose();
    mesh.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
      .setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
    return path;
  }

  /** legs: up to two paths of [x, y] pairs, or null. Only rebuilt when they are new ones, but trimmed to where you are every time. */
  return legs => {
    if (legs !== drawn) {
      drawn = legs;
      [ahead] = meshes.map((mesh, i) => lay(mesh, legs?.[i]));
    }
    if (!ahead) return;
    const me = meOf(game), room = me.spec ? CLEAR.car : CLEAR.foot, clear = (me.spec ? me.spec.len / 2 : 0.4) + room.gap;
    fade.value = room.fade;
    you.value.set(me.x, me.y, clear);
    from.value = aheadFrom(ahead, me, clear);
  };
}
