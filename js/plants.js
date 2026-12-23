// Trees, hedges, fences and garden walls: the things that can be driven into.
import * as THREE from '../lib/three.module.min.js';
import { rng, SEED } from './util.js';
import { TILE, ROOM, light } from './mesh.js';
import { sunlit, CASTS } from './sunlight.js';

/** Hide something that has been smashed, or put it back. */
const gone = new THREE.Matrix4().makeScale(0, 0, 0);
export function setBroken(town, id, broken) {
  const b = town.breakables.get(id);
  if (!b) return;
  b.mesh.setMatrixAt(b.index, broken ? gone : b.matrix);
  b.mesh.instanceMatrix.needsUpdate = true;
}

function instanced(group, geometry, material, items, breakables) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => {
    mesh.setMatrixAt(i, it.matrix);
    mesh.setColorAt(i, it.colour);
    if (it.id !== undefined) breakables.set(it.id, { mesh, index: i, matrix: it.matrix });
  });
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius += ROOM;
  mesh.layers.enable(CASTS.still);
  group.add(mesh);
  return mesh;
}

/** fine: rounded and leafy, for close to; otherwise plain facets. */
function canopy(fine) {
  const pos = [], col = [];
  const add = (r, x, y, z, k) => {
    const g = new THREE.IcosahedronGeometry(r, fine ? 1 : 0).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      const v = [0, 1, 2].map(j => [p.getX(i + j), p.getY(i + j), p.getZ(i + j)]);
      const mean = [0, 1, 2].map(q => (v[0][q] + v[1][q] + v[2][q]) / 3);
      for (const n of v) {
        // lumps, the same wherever two faces meet; each face keeps a little of its own light, like leaves
        const lump = fine ? 1 + 0.07 * Math.sin(n[0] / r * 7 + x * 9) * Math.sin(n[1] / r * 6 + 1) + 0.06 * Math.sin(n[2] / r * 8 + z * 5) : 1;
        const [a, b, c] = fine ? n.map((q, k) => q * 0.6 + mean[k] * 0.4) : mean;
        const s = k * (0.82 + 0.18 * b / r + 0.16 * (a * light[0] + c * light[1]) / r + (fine ? (lump - 1) * 1.6 : 0));
        pos.push(n[0] * lump + x, n[1] * lump * 0.7 + y, n[2] * lump + z); col.push(s, s, s);
      }
    }
  };
  // a crown of several clumps, lighter towards the top
  add(0.86, 0, 0.02, 0, 0.94);
  add(0.58, 0.44, -0.16, 0.3, 0.86); add(0.56, -0.42, -0.12, 0.36, 0.9); add(0.55, 0.05, -0.18, -0.5, 0.82);
  add(0.52, -0.24, 0.42, -0.2, 1.16); add(0.42, 0.3, 0.38, 0.12, 1.08);
  // trunk and two boughs, down to the ground at -1. The brown allows for the green it is multiplied by
  const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => {
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, b = (i + 1) / 6 * Math.PI * 2, k = 0.8 + 0.25 * (Math.cos(a) * light[0] + Math.sin(a) * light[1]);
      const at = (t, r, x, y, z) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r];
      const p = [at(a, r0, x0, y0, z0), at(a, r1, x1, y1, z1), at(b, r1, x1, y1, z1), at(b, r0, x0, y0, z0)];
      for (const n of [0, 1, 2, 0, 2, 3]) { pos.push(...p[n]); col.push(2.1 * k, 0.42 * k, 0.85 * k); }
    }
  };
  limb(0, -1, 0, 0, -0.1, 0, 0.13, 0.08);
  limb(0, -0.55, 0, 0.4, -0.05, 0.25, 0.06, 0.03); limb(0, -0.5, 0, -0.38, 0, 0.3, 0.06, 0.03);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

const GROVE = 72;       // metres across: trees are drawn a square at a time, and only the nearest in full
export function addTrees(world, group, breakables) {
  const random = rng(SEED + 3), byTile = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const t of world.trees) {
    const k = `${Math.floor(t.x / GROVE)},${Math.floor(t.y / GROVE)}`;
    if (!byTile.has(k)) byTile.set(k, []);
    q.setFromAxisAngle(up, random() * 7);
    const tall = 1.7 + t.crown * 0.7;      // so that every trunk just reaches the ground
    m.compose(new THREE.Vector3(t.x, tall, t.y), q, new THREE.Vector3(t.crown, tall, t.crown));
    byTile.get(k).push({ id: t.id, matrix: m.clone(), colour: new THREE.Color([0x3f8a3c, 0x4f9a3f, 0x367a3a, 0x63a743, 0x8a9a3a][Math.floor(random() * 5)]) });
  }
  const plain = canopy(false), fine = canopy(true), material = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true }));
  return [...byTile].map(([k, items]) => {
    const mesh = instanced(group, plain, material, items, breakables), [tx, ty] = k.split(',').map(Number);
    mesh.userData = { plain, fine, x: (tx + 0.5) * GROVE, y: (ty + 0.5) * GROVE };
    return mesh;
  });
}
/** The trees of the tiles round you are drawn in full; the rest are too far off to tell. */
export function nearTrees(trees, x, y, reach) {
  for (const m of trees) {
    const t = m.userData, off = Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) - GROVE / 2;
    m.geometry = off < reach ? t.fine : t.plain;
  }
}

export function addBarriers(world, group, breakables) {
  const seen = new Set(), byTile = new Map(), random = rng(SEED + 4);
  const style = {
    box: [0.7, 0.95, [0x3f7d38, 0x4b8c40]], picket: [0.1, 0.85, [0xf6f3ea, 0xe9e4d6]], lowwall: [0.32, 0.75, [0xb0604a, 0xa8705a]],
    hedge: [1.1, 1.2, [0x3d7538, 0x47833d]], fence: [0.18, 1.1, [0x8d6b47, 0x9c7a52]], wall: [0.45, 1.3, [0xa8705a, 0x9d6a56]],
  };
  for (const list of world.solids.map.values()) {
    for (const s of list) {
      if (!style[s.kind] || (s.kind === 'wall' && (s.oneSided || s.lv !== 0)) || seen.has(s)) continue;
      seen.add(s);
      const [thick, tall, colours] = style[s.look || s.kind];
      const m = new THREE.Matrix4().makeRotationY(-Math.atan2(s.by - s.ay, s.bx - s.ax));
      m.scale(new THREE.Vector3(s.len + thick * 0.5, tall, thick));
      m.setPosition((s.ax + s.bx) / 2, tall / 2, (s.ay + s.by) / 2);
      const k = `${Math.floor(s.ax / TILE)},${Math.floor(s.ay / TILE)}`;
      if (!byTile.has(k)) byTile.set(k, []);
      byTile.get(k).push({ id: s.id, matrix: m, colour: new THREE.Color(colours[Math.floor(random() * 2)]) });
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const shades = [0.92, 0.92, 1.1, 0.5, 0.92, 0.92], col = [];
  for (const s of shades) for (let i = 0; i < 4; i++) col.push(s, s, s);
  box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const material = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true }), true);
  for (const items of byTile.values()) instanced(group, box, material, items, breakables);
}
