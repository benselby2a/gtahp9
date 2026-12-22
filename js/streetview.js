// Street furniture, lamp posts, and everything that goes flying: knocked-off bins and
// signs, and the loads that fall out of vans.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { TILE } from './mesh.js';
import { DECK_Y } from './town.js';

const MODELS = {
  bin: s => { s.post(0, 0, 0.3, 0.3, 0, 0.85, 0x3f5a46, 8, 1.1); s.post(0, 0, 0.36, 0.36, 0.85, 0.95, 0x2f4436, 8, 0.8); },
  bollard: s => { s.post(0, 0, 0.14, 0.14, 0, 0.8, 0x2b2a30, 8); s.post(0, 0, 0.17, 0.17, 0.8, 0.92, 0xf4f4f0, 8, 0.6); },
  sign: s => { s.post(0, 0, 0.06, 0.06, 0, 1.9, 0x8d9096, 6); s.post(0, 0, 0.42, 0.42, 1.9, 1.98, 0xd8433b, 12); s.post(0, 0, 0.3, 0.3, 1.98, 2.0, 0xf4f4f0, 12); },
  post: s => { s.post(0, 0, 0.3, 0.3, 0, 1.2, 0xc8352b, 10); s.post(0, 0, 0.36, 0.36, 1.2, 1.4, 0xa8241c, 10, 0.5); s.box(0.29, 0.95, 0, 0.04, 0.07, 0.3, 0x1d1b22); },
  bench: s => { s.box(0, 0.45, 0, 0.55, 0.1, 1.6, 0x9c6b42); s.box(-0.26, 0.75, 0, 0.09, 0.45, 1.6, 0x8a5c38); for (const z of [0.7, -0.7]) s.box(0, 0.22, z, 0.5, 0.45, 0.1, 0x2b2a30); },
  stop: s => { s.post(0, 0, 0.06, 0.06, 0, 2.2, 0x8d9096, 6); s.box(0, 2.3, 0, 0.1, 0.4, 0.55, 0xc8352b, 0xf4f4f0); },
  lamp: s => { s.post(0, 0, 0.09, 0.09, 0, 4.2, 0x33323a, 6, 0.7); s.box(0.25, 4.2, 0, 0.7, 0.08, 0.1, 0x33323a); s.box(0.55, 4.14, 0, 0.3, 0.14, 0.26, 0xf6e7a8, 0x44434c); },
  barrel: s => { s.wheel(0, 0, 0, 0.42, 0.62, 0x8d6236, 0x5a5058); },
  gnome: s => { s.post(0, 0, 0.24, 0.24, -0.34, 0.1, 0x2f6fd0, 8, 0.7); s.post(0, 0, 0.18, 0.18, 0.1, 0.3, 0xf2c39a, 8); s.post(0.08, 0, 0.12, 0.14, 0.02, 0.18, 0xf4f4f0, 6); s.post(0, 0, 0.21, 0.21, 0.3, 0.72, 0xd8433b, 8, 0.1); },
  compost: s => { s.box(0, -0.12, 0, 0.7, 0.3, 0.45, 0x5a3f2c, 0x39a06a); },
  orange: s => { s.post(0, 0, 0.14, 0.14, -0.2, -0.08, 0xf08a28, 8, 1.4); s.post(0, 0, 0.2, 0.2, -0.08, 0.14, 0xf08a28, 8, 0.6); },
  avocado: s => { s.post(0, 0, 0.2, 0.17, -0.22, 0.1, 0x3f6b2f, 8, 0.6); },
  quinoa: s => { s.box(0, -0.05, 0, 0.35, 0.4, 0.22, 0xe8d8a8, 0x8a52b8); },
  roll: s => { s.post(0, 0, 0.3, 0.13, -0.18, 0.04, 0xc98a3c, 8, 0.8); },
  fish: s => { s.post(0, 0, 0.34, 0.13, -0.18, -0.02, 0xe0a840, 8, 0.8); s.box(-0.36, -0.1, 0, 0.16, 0.1, 0.28, 0xc98a3c); },
  chips: s => { s.box(0, -0.14, 0, 0.3, 0.2, 0.3, 0xf4f1e8); for (const z of [-0.08, 0, 0.08]) s.box(z, 0, z, 0.06, 0.2, 0.06, 0xf2c13c); },
};

export function createStreet(scene, town, game) {
  const geometries = new Map();
  const geometry = name => geometries.get(name) || geometries.set(name, (() => { const s = shapes(); MODELS[name](s); return s.geometry(); })()).get(name);

  // the fixed pieces, a tile at a time so that far ones are skipped
  const groups = new Map();
  const put = (name, x, y, a, id) => {
    const key = `${name},${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
    if (!groups.has(key)) groups.set(key, { name, list: [] });
    groups.get(key).list.push({ id, matrix: new THREE.Matrix4().makeRotationY(-a).setPosition(x, 0, y) });
  };
  for (const p of game.world.props) put(p.type, p.x, p.y, p.a, p.id);
  // a lamp's arm reaches back over the road
  for (const l of game.world.lamps) put('lamp', l.x, l.y, l.a - Math.PI / 2);
  for (const { name, list } of groups.values()) {
    const mesh = new THREE.InstancedMesh(geometry(name), material, list.length);
    list.forEach((it, i) => {
      mesh.setMatrixAt(i, it.matrix);
      if (it.id) town.breakables.set(it.id, { mesh, index: i, matrix: it.matrix });
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  const flying = [];
  const loose = new Map();

  return {
    /** A piece of furniture has been hit: send it tumbling. */
    knock(solid, vx, vy) {
      const mesh = new THREE.Mesh(geometry(solid.type), material);
      mesh.position.set(solid.x, 0, solid.y);
      mesh.rotation.y = -solid.a;
      scene.add(mesh);
      flying.push({ mesh, life: 6, v: new THREE.Vector3(vx * 0.7 + (Math.random() - 0.5) * 3, 4 + Math.random() * 3, vy * 0.7 + (Math.random() - 0.5) * 3),
        spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, 6 + Math.random() * 4) });
      if (flying.length > 40) scene.remove(flying.shift().mesh);
    },
    update(dt) {
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.life -= dt;
        f.v.y -= 18 * dt;
        f.mesh.position.addScaledVector(f.v, dt);
        if (f.mesh.position.y < 0.25) {
          f.mesh.position.y = 0.25;
          f.v.y = Math.abs(f.v.y) > 2 ? -f.v.y * 0.35 : 0;
          f.v.x *= 0.85; f.v.z *= 0.85;
          f.spin.multiplyScalar(0.85);
          if (!f.v.y) { f.spin.set(0, 0, 0); f.mesh.rotation.z = Math.PI / 2; }
        }
        f.mesh.rotation.x += f.spin.x * dt; f.mesh.rotation.y += f.spin.y * dt; f.mesh.rotation.z += f.spin.z * dt;
        if (f.life <= 0) { scene.remove(f.mesh); flying.splice(i, 1); }
      }
      const here = new Set();
      for (const o of game.loose.list) {
        here.add(o.id);
        let m = loose.get(o.id);
        if (!m) { m = new THREE.Mesh(geometry(o.type), material); m.scale.setScalar(1.2); scene.add(m); loose.set(o.id, m); }
        m.position.set(o.x, (o.lv ? DECK_Y : 0) + o.r * 1.2, o.y);
        // barrels roll, the rest skid and spin
        if (o.type === 'barrel') m.rotation.set(0, -(o.a - Math.PI / 2), -o.roll, 'YXZ');
        else m.rotation.set(0, -o.a + o.roll * 0.3, 0);
      }
      for (const [id, m] of loose) if (!here.has(id)) { scene.remove(m); loose.delete(id); }
    },
  };
}
