// Nightfall: a blue wash over the picture, then the lights drawn on top of it.
import * as THREE from '../lib/three.module.min.js';
import { TILE, ROOM } from './mesh.js';
import { hourAt, darkness } from './daynight.js';
import { rng, SEED } from './util.js';
import { settings } from './settings.js';

const DARK = new THREE.Color(0x6674b4), DUSK = new THREE.Color(0xffc9a0);
const glow = extra => new THREE.MeshBasicMaterial({ transparent: true, fog: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, ...extra });

/** A flat fan that is bright in the middle of `from` and fades away to nothing. */
function fan(from, rim, colour) {
  const pos = [], col = [], c = new THREE.Color(colour);
  for (let i = 0; i + 1 < rim.length; i++) {
    pos.push(from[0], 0, from[1], rim[i][0], 0, rim[i][1], rim[i + 1][0], 0, rim[i + 1][1]);
    col.push(c.r, c.g, c.b, 0, 0, 0, 0, 0, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function createNight(scene, camera, town, game) {
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthTest: false, depthWrite: false, fog: false,
  }));
  wash.material.defines = { FLAT: '' };
  wash.renderOrder = 50;
  wash.position.z = -6;
  camera.add(wash);
  scene.add(camera);

  // pools of light under the street lamps
  const lampGlow = glow({ vertexColors: true });
  const pool = fan([0, 0], Array.from({ length: 17 }, (_, i) => [Math.cos(i / 16 * Math.PI * 2) * 6, Math.sin(i / 16 * Math.PI * 2) * 6]), 0xffd98a);
  const tiles = new Map(), pools = [];
  for (const l of game.world.lamps) {
    const k = `${Math.floor(l.x / TILE)},${Math.floor(l.y / TILE)}`;
    if (!tiles.has(k)) tiles.set(k, []);
    tiles.get(k).push(l);
  }
  for (const list of tiles.values()) {
    const mesh = new THREE.InstancedMesh(pool, lampGlow, list.length), m = new THREE.Matrix4();
    // under the end of the arm, towards the road
    list.forEach((l, i) => mesh.setMatrixAt(i, m.makeTranslation(l.x + Math.sin(l.a) * 1.6, 0.15, l.y - Math.cos(l.a) * 1.6)));
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += ROOM;
    mesh.renderOrder = 60;
    scene.add(mesh);
    pools.push(mesh);
  }

  // some of the windows are lit
  const windowGlow = glow({ color: 0xffcf6a, polygonOffset: true, polygonOffsetFactor: -2 });
  let dark = 0;
  const random = rng(SEED + 9), lit = [];
  const light = mesh => {
    const from = mesh.geometry.attributes.position.array, pos = [];
    for (let i = 0; i + 18 <= from.length; i += 18) if (random() < 0.4) for (let k = 0; k < 18; k++) pos.push(from[i + k]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    g.boundingSphere.radius += ROOM;
    const m = new THREE.Mesh(g, windowGlow);
    m.renderOrder = 60;
    m.visible = dark > 0;
    scene.add(m);
    lit.push(m);
  };

  // headlights: a cone ahead of each driven car
  const beam = glow({ vertexColors: true });
  const cone = fan([0, 0], [[9, -3.2], [11, -1.2], [11.5, 1.2], [9, 3.2]], 0xc8c49a);
  const cones = new WeakMap();
  let shown = new Set();

  return {
    get darkness() { return dark; },
    /** cars: [model, car] for everything with somebody in it. */
    update(cars) {
      // houses go up as you go along: one row of windows a frame
      if (lit.length < town.windows.length) light(town.windows[lit.length]);
      const hour = hourAt(game.clock);
      // or as chosen in Settings, whatever the clock says
      dark = settings.sky === 'day' ? 0 : settings.sky === 'night' ? 1 : darkness(hour);
      const on = dark > 0.02;
      wash.visible = on;
      if (on) {
        // warm at dusk and dawn, blue at night
        const c = wash.material.color.set(0xffffff);
        if (dark < 0.5) c.lerp(DUSK, dark * 2); else c.copy(DUSK).lerp(DARK, dark * 2 - 1);
        const h = 2 * 6 * Math.tan(camera.fov * Math.PI / 360) * 1.1;
        wash.scale.set(h * camera.aspect, h, 1);
      }
      const lights = dark > 0.35;
      lampGlow.opacity = 0.6 * dark; windowGlow.opacity = 0.75 * dark; beam.opacity = 0.35 * dark;
      for (const m of [...pools, ...lit]) m.visible = lights;
      const next = new Set();
      if (lights) {
        for (const [model, car] of cars) {
          let c = cones.get(model);
          if (!c) {
            c = new THREE.Mesh(cone, beam);
            c.position.set(car.spec.len / 2 - 0.2, 0.2, 0);
            c.renderOrder = 60;
            model.add(c);
            cones.set(model, c);
          }
          c.visible = true;
          next.add(c);
        }
      }
      for (const c of shown) if (!next.has(c)) c.visible = false;
      shown = next;
    },
  };
}
