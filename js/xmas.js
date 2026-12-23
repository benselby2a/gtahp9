// Christmas, from December to Twelfth Night: strings of lights over the shopfronts and a tree
// in each part of town. For show only: you can walk and drive through the trees.
import * as THREE from '../lib/three.module.min.js';
import { TILE, ROOM, above } from './mesh.js';
import { shapes, material } from './shapes.js';
import { frontWall } from './buildings.js';
import { buildingAt, roadAt } from './world.js';

const BULBS = [0xff4d4d, 0xffd45c, 0x5cd67a, 0x5cb8ff, 0xffffff];
const STRING = { gap: 0.8, height: 3.4, out: 1.1, sag: 0.35, span: 3.2 };      // metres

export const festive = date => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);

/** Somewhere open near a spot: off the road and not inside anything. */
function clearing(world, at) {
  for (let r = 6; r < 60; r += 3) for (let a = 0; a < 6.3; a += 0.5) {
    const x = at.x + Math.cos(a) * r, y = at.y + Math.sin(a) * r;
    if ([[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([dx, dy]) => !buildingAt(world, x + dx, y + dy) && !roadAt(world, x + dx, y + dy, 0, 1))) return { x, y };
  }
  return null;
}

/** White in the middle, fading to nothing: each light's glow. */
function softSpot() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fffc'); g.addColorStop(0.4, '#fff5'); g.addColorStop(1, '#fff0');
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function treeShape() {
  const s = shapes();
  s.post(0, 0, 0.3, 0.3, 0, 0.8, 0x6b4a30, 8);
  for (const [y, r] of [[0.7, 2.2], [2, 1.7], [3.2, 1.2]]) s.post(0, 0, r, r, y, y + 1.7, 0x2f6b45, 10, 0.1);
  s.post(0, 0, 0.45, 0.45, 4.8, 5.4, 0xffd45c, 5, 0.05);
  return s.geometry();
}

export function createXmas(scene, game) {
  const world = game.world, bulbs = [];
  for (const b of world.map.buildings) {
    if (!b.s || b.q) continue;
    const w = frontWall(world, b);
    if (!w || w.near > 25) continue;
    const n = Math.floor(w.len / STRING.gap), height = Math.min(STRING.height, b.h - 0.4);
    for (let i = 0; i <= n; i++) {
      const along = (i / (n || 1) - 0.5) * (w.len - 0.4), swag = Math.abs(Math.sin((along / STRING.span) * Math.PI));
      const x = w.x + w.tx * along + w.nx * STRING.out, y = w.y + w.ty * along + w.ny * STRING.out;
      bulbs.push({ x, h: height - STRING.sag * swag + above(w.at, x, y), y });
    }
  }
  const { pois } = world.map, geometry = treeShape();
  for (const spot of [game.start.person, pois.church, pois.townhall, pois.waitrose, pois.holtspur]) {
    const at = spot && clearing(world, spot);
    if (!at) continue;
    const tree = new THREE.Mesh(geometry, material);
    tree.position.set(at.x, 0, at.y);
    scene.add(tree);
    for (let i = 0; i < 22; i++) {
      const k = i / 22, a = i * 2.4, r = 2.15 * (1 - k) + 0.35;
      bulbs.push({ x: at.x + Math.cos(a) * r, h: 0.9 + k * 3.9, y: at.y + Math.sin(a) * r });
    }
  }

  // in tiles, so that only the ones in the picture are drawn; a halo on each shows after dark
  const bulb = new THREE.IcosahedronGeometry(0.13, 0), lit = new THREE.MeshBasicMaterial();
  const halo = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2);
  const glow = new THREE.MeshBasicMaterial({ map: softSpot(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const tiles = new Map(), halos = [], m4 = new THREE.Matrix4(), colour = new THREE.Color();
  for (const b of bulbs) {
    const key = `${Math.floor(b.x / TILE)},${Math.floor(b.y / TILE)}`;
    if (!tiles.has(key)) tiles.set(key, []);
    tiles.get(key).push(b);
  }
  for (const list of tiles.values()) {
    for (const [shape, look] of [[bulb, lit], [halo, glow]]) {
      const mesh = new THREE.InstancedMesh(shape, look, list.length);
      list.forEach((b, i) => {
        mesh.setMatrixAt(i, m4.makeTranslation(b.x, b.h, b.y));
        mesh.setColorAt(i, colour.set(BULBS[i % BULBS.length]));
      });
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += ROOM;
      scene.add(mesh);
      if (look === glow) { mesh.renderOrder = 60; halos.push(mesh); }
    }
  }

  return {
    update(dark) {
      glow.opacity = 0.75 * dark;
      for (const m of halos) m.visible = dark > 0.2;
    },
  };
}
