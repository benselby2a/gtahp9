// Small movement about the town: cloud shadows, chimney smoke and fallen leaves. All for show,
// so nothing here is shared between players and none of it can be bumped into.
import * as THREE from '../lib/three.module.min.js';
import { settings } from './settings.js';

const CLOUDS = { count: 6, field: 260, opacity: 0.2, wind: [3.2, 1.4] };      // metres, and m/s
const LEAVES = { count: 140, field: 70, push: 3.2, speed: 4 };
const SMOKE = { chimneys: 24, puffs: 4, reach: 60, rise: 4.5, life: 4 };
const COLOURS = [0xd98a2b, 0xb8552b, 0xe2b43c, 0x8a6a2a, 0xa84a1f];

/** v brought into a window `size` wide about `mid`. */
const about = (v, mid, size) => mid + (((v - mid + size / 2) % size) + size) % size - size / 2;

function cloudPicture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  for (const [cx, cy, r] of [[52, 66, 46], [80, 54, 38], [74, 82, 32], [40, 46, 28]]) {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, '#000c'); g.addColorStop(1, '#0000');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

export function createScenery(scene, game) {
  const m4 = new THREE.Matrix4(), turn = new THREE.Quaternion(), tip = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
  const pool = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  const cloudMaterial = new THREE.MeshBasicMaterial({ map: cloudPicture(), transparent: true, depthTest: false, depthWrite: false });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const clouds = Array.from({ length: CLOUDS.count }, (_, i) => {
    const m = new THREE.Mesh(flat, cloudMaterial), wide = 55 + (i * 37) % 45;
    m.scale.set(wide, 1, wide * 0.7);
    m.rotation.y = i * 2.1;
    m.renderOrder = 40;
    scene.add(m);
    return { m, x: (i * 97) % CLOUDS.field, y: (i * 151) % CLOUDS.field };
  });

  const leaves = pool(new THREE.PlaneGeometry(0.34, 0.22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), LEAVES.count);
  const fallen = Array.from({ length: LEAVES.count }, (_, i) => ({ x: Math.random() * LEAVES.field, y: Math.random() * LEAVES.field, h: 0, vx: 0, vy: 0, vh: 0, a: Math.random() * 6.3, i }));
  const colour = new THREE.Color();
  for (const l of fallen) leaves.setColorAt(l.i, colour.set(COLOURS[l.i % COLOURS.length]));

  const smoke = pool(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xd9d6de, transparent: true, opacity: 0.5, depthWrite: false }), SMOKE.chimneys * SMOKE.puffs);
  let near = [], looked = 0, time = 0;

  /** The chimneys near the picture that have a fire lit: the same ones each time you pass. */
  function chimneys(view) {
    const out = [];
    for (const b of game.world.buildingGrid.near(view.x, view.y, SMOKE.reach)) {
      for (const [x, h, y] of b.chimneys || []) if (Math.abs(Math.round(x * 7 + y * 3)) % 2 === 0) out.push({ x, y, h, d: Math.hypot(x - view.x, y - view.y) });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, SMOKE.chimneys);
  }

  function update(view, dt, detail, dark) {
    const still = settings.still;
    if (!still) time += dt;
    const show = detail > 0;
    leaves.visible = smoke.visible = show;
    cloudMaterial.opacity = CLOUDS.opacity * (1 - dark);
    for (const c of clouds) {
      c.m.visible = show && dark < 1 && !view.chase;      // laid over everything, so only right from above
      c.m.position.set(about(c.x + time * CLOUDS.wind[0], view.x, CLOUDS.field), 0.3, about(c.y + time * CLOUDS.wind[1], view.y, CLOUDS.field));
    }
    if (!show) return;

    // leaves: lying until a car goes by, then up and tumbling
    const passing = still ? [] : game.all.filter(c => !c.off && !c.lv && Math.abs(c.x - view.x) < 40 && Math.abs(c.y - view.y) < 40 && Math.hypot(c.vx, c.vy) > LEAVES.speed);
    for (const l of fallen) {
      l.x = about(l.x, view.x, LEAVES.field);
      l.y = about(l.y, view.y, LEAVES.field);
      for (const c of passing) {
        if (l.h > 0.05 || Math.abs(c.x - l.x) > LEAVES.push || Math.abs(c.y - l.y) > LEAVES.push) continue;
        l.vx = c.vx * 0.35 + (Math.random() - 0.5) * 4;
        l.vy = c.vy * 0.35 + (Math.random() - 0.5) * 4;
        l.vh = 2 + Math.random() * 3;
        l.h = 0.06;
      }
      if (l.h > 0) {
        l.x += l.vx * dt; l.y += l.vy * dt; l.h += l.vh * dt;
        l.vh -= 6 * dt; l.vx *= 1 - dt; l.vy *= 1 - dt; l.a += dt * 9;
        if (l.h <= 0) l.h = l.vh = 0;
      }
      tip.set(l.h ? Math.sin(l.a) : 0, l.a, l.h ? Math.cos(l.a * 0.7) : 0);
      leaves.setMatrixAt(l.i, m4.compose(at.set(l.x, 0.09 + l.h, l.y), turn.setFromEuler(tip), size.setScalar(1)));
    }
    leaves.instanceMatrix.needsUpdate = true;

    if ((looked -= dt) <= 0) { looked = 0.5; near = chimneys(view); }
    let n = 0;
    near.forEach((c, i) => {
      for (let k = 0; k < SMOKE.puffs; k++) {
        const t = (time / SMOKE.life + k / SMOKE.puffs + i * 0.37) % 1, wide = 0.3 + t * 1.1 * (1 - t * 0.35);
        at.set(c.x + t * t * CLOUDS.wind[0] * 0.9, c.h + t * SMOKE.rise, c.y + t * t * CLOUDS.wind[1] * 0.9);
        smoke.setMatrixAt(n++, m4.compose(at, turn.identity(), size.setScalar(wide)));
      }
    });
    smoke.count = n;
    smoke.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
