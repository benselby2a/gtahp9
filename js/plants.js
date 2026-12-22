// Trees, hedges, fences and garden walls: the things that can be driven into.
import * as THREE from '../lib/three.module.min.js';
import { rng, SEED } from './util.js';
import { TILE, light } from './mesh.js';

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
  group.add(mesh);
  return mesh;
}

function canopy() {
  const pos = [], col = [];
  const add = (r, x, y, z, k) => {
    const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      let up = 0, side = 0;
      for (let j = 0; j < 3; j++) { up += p.getY(i + j) / r / 3; side += (p.getX(i + j) * light[0] + p.getZ(i + j) * light[1]) / r / 3; }
      const s = k * (0.82 + 0.18 * up + 0.16 * side);
      for (let j = 0; j < 3; j++) { pos.push(p.getX(i + j) + x, p.getY(i + j) * 0.7 + y, p.getZ(i + j) + z); col.push(s, s, s); }
    }
  };
  add(1, 0, 0, 0, 1);
  add(0.6, -0.3, 0.45, -0.35, 1.18);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function addTrees(world, group, breakables) {
  const random = rng(SEED + 3), byTile = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const t of world.trees) {
    const k = `${Math.floor(t.x / TILE)},${Math.floor(t.y / TILE)}`;
    if (!byTile.has(k)) byTile.set(k, []);
    q.setFromAxisAngle(up, random() * 7);
    m.compose(new THREE.Vector3(t.x, 1.4 + t.crown * 0.6, t.y), q, new THREE.Vector3(t.crown, t.crown, t.crown));
    byTile.get(k).push({ id: t.id, matrix: m.clone(), colour: new THREE.Color([0x3f8a3c, 0x4f9a3f, 0x367a3a, 0x63a743, 0x8a9a3a][Math.floor(random() * 5)]), order: random() });
  }
  const geometry = canopy(), material = new THREE.MeshBasicMaterial({ vertexColors: true });
  return [...byTile.values()].map(items => {
    items.sort((a, b) => a.order - b.order);      // so thinning them out is even
    return instanced(group, geometry, material, items, breakables);
  });
}

export function addBarriers(world, group, breakables) {
  const seen = new Set(), byTile = new Map(), random = rng(SEED + 4);
  const style = { hedge: [1.1, 1.2, [0x3d7538, 0x47833d]], fence: [0.18, 1.1, [0x8d6b47, 0x9c7a52]], wall: [0.45, 1.3, [0xa8705a, 0x9d6a56]] };
  for (const list of world.solids.map.values()) {
    for (const s of list) {
      if (!style[s.kind] || (s.kind === 'wall' && (s.oneSided || s.lv !== 0)) || seen.has(s)) continue;
      seen.add(s);
      const [thick, tall, colours] = style[s.kind];
      const m = new THREE.Matrix4().makeRotationY(-Math.atan2(s.by - s.ay, s.bx - s.ax));
      m.scale(new THREE.Vector3(s.len + thick * 0.5, tall, thick));
      m.setPosition((s.ax + s.bx) / 2, tall / 2, (s.ay + s.by) / 2);
      const k = `${Math.floor(s.ax / TILE)},${Math.floor(s.ay / TILE)}`;
      if (!byTile.has(k)) byTile.set(k, []);
      byTile.get(k).push({ id: s.id, matrix: m, colour: new THREE.Color(colours[Math.floor(random() * 2)]) });
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const shades = [0.75, 0.62, 1.15, 0.5, 0.85, 0.7], col = [];
  for (const s of shades) for (let i = 0; i < 4; i++) col.push(s, s, s);
  box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const items of byTile.values()) instanced(group, box, material, items, breakables);
}
