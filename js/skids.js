// Rubber left on the road, mud ploughed up on the grass, and the smoke that goes with them.
import * as THREE from '../lib/three.module.min.js';
import { heightAt } from './deckheight.js';

const MARKS = 1600, PUFFS = 80, SEEN = 60;
const RUBBER = new THREE.Color(0x26222b), MUD = new THREE.Color(0x6b4a2c);
export const SKID = { slide: 3.2, brake: 13, speed: 5 };

export function createSkids(scene) {
  // a ring of short strips: the oldest is painted over
  const pos = new Float32Array(MARKS * 18), col = new Float32Array(MARKS * 18);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const marks = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  marks.frustumCulled = false;
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), PUFFS);
  puffs.frustumCulled = false;
  puffs.count = 0;
  scene.add(marks, puffs);

  const cars = new Map(), smoke = [], m4 = new THREE.Matrix4(), white = new THREE.Color(0xe8e6ea), dust = new THREE.Color(0xa08660);
  let next = 0, nextPuff = 0;

  function strip(ax, az, bx, bz, y, colour) {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz) || 1, nx = -dz / len * 0.16, nz = dx / len * 0.16;
    const p = [ax + nx, y, az + nz, ax - nx, y, az - nz, bx - nx, y, bz - nz, ax + nx, y, az + nz, bx - nx, y, bz - nz, bx + nx, y, bz + nz];
    pos.set(p, next * 18);
    for (let i = 0; i < 6; i++) col.set([colour.r, colour.g, colour.b], next * 18 + i * 3);
    next = (next + 1) % MARKS;
  }

  return {
    /** all: every car in the town; centre: what the camera is looking at. */
    update(all, centre, dt, smoking) {
      let drawn = false;
      for (const c of all) {
        // traffic on its lines never slides
        if (c.off || c.rail === true || Math.abs(c.x - centre.x) > SEEN || Math.abs(c.y - centre.y) > SEEN) { cars.delete(c); continue; }
        const cos = Math.cos(c.a), sin = Math.sin(c.a), speed = Math.hypot(c.vx, c.vy), forward = c.vx * cos + c.vy * sin;
        const s = cars.get(c) || cars.set(c, { speed: forward, wheels: null, puff: 0 }).get(c);
        const slowing = dt > 0 ? (s.speed - forward) / dt : 0;
        s.speed = forward;
        const sliding = speed > SKID.speed && (Math.abs(c.vy * cos - c.vx * sin) > SKID.slide || (forward > SKID.speed && slowing > SKID.brake && slowing < 60));
        const grass = c.surface === 'grass', ploughing = grass && speed > 7;
        if (!sliding && !ploughing) { s.wheels = null; continue; }
        const back = -c.spec.len * 0.32, side = c.spec.wid * 0.4, y = heightAt(c.x, c.y, c.lv) + 0.07;
        const wheels = [side, -side].map(w => [c.x + cos * back - sin * w, c.y + sin * back + cos * w]);
        if (s.wheels && Math.hypot(wheels[0][0] - s.wheels[0][0], wheels[0][1] - s.wheels[0][1]) < 4) {
          wheels.forEach((w, i) => strip(...s.wheels[i], ...w, y, grass ? MUD : RUBBER));
          drawn = true;
        }
        s.wheels = wheels;
        if (smoking && (s.puff -= dt) <= 0) {
          s.puff = 0.06;
          for (const [x, z] of wheels) {
            smoke[nextPuff] = { x, y: y + 0.3, z, vx: c.vx * 0.15 + Math.random() - 0.5, vz: c.vy * 0.15 + Math.random() - 0.5, age: 0, colour: grass ? dust : white };
            nextPuff = (nextPuff + 1) % PUFFS;
          }
        }
      }
      if (drawn) { geometry.attributes.position.needsUpdate = true; geometry.attributes.color.needsUpdate = true; }
      let n = 0;
      for (const p of smoke) {
        if (!p || p.age > 0.7) continue;
        p.age += dt;
        p.x += p.vx * dt; p.y += dt * 1.2; p.z += p.vz * dt;
        const size = Math.max(0, Math.sin(Math.min(1, p.age / 0.7) * Math.PI)) * 1.3;
        puffs.setMatrixAt(n, m4.makeScale(size, size, size).setPosition(p.x, p.y, p.z));
        puffs.setColorAt(n++, p.colour);
      }
      puffs.count = n;
      puffs.instanceMatrix.needsUpdate = true;
      if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
    },
  };
}
