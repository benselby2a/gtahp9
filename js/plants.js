// Hedges, fences and garden walls: the things that can be driven into. Trees are in trees.js.
import * as THREE from '../lib/three.module.min.js';
import { rng, SEED } from './util.js';
import { TILE, ROOM } from './mesh.js';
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
