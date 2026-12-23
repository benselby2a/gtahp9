// The ground in front of the New Town's shops: paving from the wall to the pavement, planters on
// their railings by the kerb, and the mini-roundabout on Station Road.
import { rng, SEED } from './util.js';
import { PAVEMENT, roadAt, buildingAt } from './world.js';
import { KIND } from './surfaces.js';
import { TILE, as, quad, disc, tri, box, level } from './mesh.js';
import { hill } from './hills.js';
import { rowOf } from './newtown.js';
import { signSpots } from './buildings.js';

const PAVING = 0xc9b7a4, FAR = 16, METAL = 0x9a9ea6, TROUGH = 0x6d7178, BLOOMS = [0xe8483c, 0xf2c13c, 0xf4efff, 0xe8485c];
const ROUND = [-588, -994];      // where Burkes Road comes in

export function highStreet(out, world, key, items) {
  for (const i of items.buildings) {
    const b = world.map.buildings[i], row = rowOf(b);
    if (!row || !b.s) continue;
    signSpots(world, b, 1 + (b.m || []).length).forEach((w, k) => {
      const at = (u, d) => [w.x + w.tx * u + w.nx * d, 0, w.y + w.ty * u + w.ny * d], half = w.len / 2 + 0.3, step = w.len / Math.ceil(w.len / 2);
      // each strip runs out as far as the pavement
      as(KIND.paving, () => {
        for (let u = -half; u < half - 0.1; u += step) {
          let d = 0.5;
          const mid = Math.min(half, u + step / 2);
          while (d < FAR) { const [x, , y] = at(mid, d); if (roadAt(world, x, y, 0, PAVEMENT) || (d > 1 && buildingAt(world, x, y))) break; d += 0.5; }
          if (d >= FAR) d = 4;
          quad(out.drive, at(u, 0), at(Math.min(half, u + step), 0), at(Math.min(half, u + step), d + 0.6), at(u, d + 0.6), PAVING);
        }
      });
      if (row !== 'modern' && k % 2 === 0 && w.len > 4) planter(out, world, w, SEED + 19001 + i * 7 + k);
    });
  }
  if (key === ROUND.map(v => Math.floor(v / TILE)).join()) roundabout(out);
}

/** A trough of evergreens and winter flowers on a length of railing, standing at the kerb. */
function planter(out, world, w, seed) {
  const random = rng(seed);
  let d = 1.5;
  const at = (u, e) => [w.x + w.tx * u + w.nx * e, w.y + w.ty * u + w.ny * e];
  while (d < FAR && !roadAt(world, ...at(0, d), 0, 0.5)) d += 0.25;
  if (d >= FAR || d < 3 || [-1.3, 1.3].some(u => roadAt(world, ...at(u, d), 0, 0.3) || buildingAt(world, ...at(u, d)))) return;
  const [cx, cz] = at(0, d);
  level(hill(cx, cz), () => {
    for (const y of [0.3, 1]) box(out.trim, cx, cz, w.tx, w.ty, 2.8, 0.06, y, y + 0.06, METAL);
    for (let u = -1.4; u <= 1.41; u += 0.2) { const [x, z] = at(u, d); box(out.fine, x, z, w.tx, w.ty, 0.035, 0.035, 0, 1.03, METAL); }
    const [tx, tz] = at(0, d - 0.22);
    box(out.trim, tx, tz, w.tx, w.ty, 1.7, 0.42, 0.72, 1.12, TROUGH);
    for (let u = -0.7; u <= 0.71; u += 0.35) {
      const [x, z] = at(u, d - 0.22), tall = random() < 0.5 ? 0.7 : 0.32;
      for (let k = 0; k < 5; k++) { const a = k * 1.2566, c = a + 1.2566; tri(out.fine, [x + Math.cos(a) * 0.17, 1.1, z + Math.sin(a) * 0.17], [x + Math.cos(c) * 0.17, 1.1, z + Math.sin(c) * 0.17], [x, 1.1 + tall, z], k % 2 ? 0x2f6b35 : 0x3f7a3a); }
      const [fx, fz] = at(u + 0.12, d - 0.36);
      disc(out.fine, fx, fz, 0.13, 1.2, BLOOMS[Math.floor(random() * 4)], 6);
    }
  });
}

/** The painted hump, with an arrow to each side of it. */
function roundabout(out) {
  const [x, z] = ROUND, r = 2.9;
  disc(out.paint, x, z, 1.7, 0, 0xf2f2ee, 24);
  for (let k = 0; k < 3; k++) {
    const from = k * 2.0944, n = 5, at = (q, s) => [x + Math.cos(q) * s, 0, z + Math.sin(q) * s];
    for (let i = 0; i < n; i++) quad(out.paint, at(from + i * 0.22, r), at(from + (i + 1) * 0.22, r), at(from + (i + 1) * 0.22, r - 0.18), at(from + i * 0.22, r - 0.18), 0xf2f2ee);
    tri(out.paint, at(from - 0.28, r - 0.09), at(from + 0.02, r + 0.35), at(from + 0.02, r - 0.5), 0xf2f2ee);
  }
}
