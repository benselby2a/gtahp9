// Out on the Old Town's pavements: pub tables, flower tubs outside the cottages, and by the Royal
// Saracens Head its double lamps, bollards, clipped trees, mosaic and red telephone box.
// Nothing here gets in your way.
import { rng, SEED } from './util.js';
import { as, disc, tri, quad, block, box, level } from './mesh.js';
import { KIND } from './surfaces.js';
import { hill } from './hills.js';
import { areaKind } from './buildingstyle.js';
import { areaOf, frontWall } from './frontage.js';
import { signSpots } from './buildings.js';
import { roadAt } from './world.js';
import { innOf } from './inns.js';
import { topiary, tub } from './oldtown.js';
import { open } from './landmarks.js';
import { L } from './ground.js';

const DARK = 0x24232a, RED = 0xc8202a, WHITE = 0xf4f1e8, WOOD = 0x8a6240, FLOWERS = [0xf2d13c, 0xf4efff, 0xf2b13c];

function table(t, x, z, tx, tz, colours) {
  box(t, x, z, tx, tz, 1.5, 0.75, 0.68, 0.76, WOOD);
  for (const s of [-0.62, 0.62]) { box(t, x - tz * s, z + tx * s, tx, tz, 1.5, 0.28, 0.4, 0.46, WOOD); box(t, x + tx * s, z + tz * s, tx, tz, 0.09, 1.3, 0.3, 0.4, 0x6b4a34); }
  box(t, x, z, tx, tz, 0.07, 0.07, 0, 2.4, 0xd8d2c4);
  for (let k = 0; k < 8; k++) { const at = q => [x + Math.cos(q * Math.PI / 4) * 1.25, 2.15, z + Math.sin(q * Math.PI / 4) * 1.25]; tri(t, at(k), at(k + 1), [x, 2.75, z], colours[k % 2]); }
}

function lamp(t, x, z) {
  block(t, x, 0, z, 0.34, 0.8, 0.34, DARK); block(t, x, 0.8, z, 0.13, 4.2, 0.13, DARK); block(t, x, 4.9, z, 1.5, 0.08, 0.08, DARK);
  for (const s of [-0.72, 0.72]) {
    for (let k = 0; k < 4; k++) {
      const at = (q, r, y) => [x + s + Math.cos((q + 0.5) * Math.PI / 2) * r, y, z + Math.sin((q + 0.5) * Math.PI / 2) * r];
      quad(t, at(k, 0.17, 5), at(k + 1, 0.17, 5), at(k + 1, 0.32, 5.55), at(k, 0.32, 5.55), 0xfff0c0);
      tri(t, at(k, 0.36, 5.55), at(k + 1, 0.36, 5.55), [x + s, 5.95, z], DARK);
    }
  }
}

function phoneBox(t, x, z) {
  block(t, x, 0, z, 0.95, 2.35, 0.95, RED); block(t, x, 2.35, z, 1.05, 0.12, 1.05, RED); block(t, x, 2.47, z, 0.8, 0.14, 0.8, RED);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const px = x + nx * 0.482, pz = z + nz * 0.482;
    as(KIND.glass, () => block(t, px, 0.45, pz, nx ? 0.02 : 0.66, 1.5, nz ? 0.02 : 0.66, 0x9fb4c0));
    for (let k = 1; k < 7; k++) block(t, px + nx * 0.01, 0.45 + k * 0.214, pz + nz * 0.01, nx ? 0.03 : 0.66, 0.035, nz ? 0.03 : 0.66, RED);
    block(t, px + nx * 0.02, 2.06, pz + nz * 0.02, nx ? 0.04 : 0.7, 0.2, nz ? 0.04 : 0.7, WHITE);
  }
}

/** Black and white rings of tiles let into the pavement. */
function mosaic(t, x, z) {
  for (const [r, c] of [[2.7, 0x8f867a], [2.45, 0xb0705a], [2.25, WHITE], [1.95, DARK], [1.8, WHITE]]) disc(t, x, z, r, 0, c, 28);
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; disc(t, x + Math.cos(a) * 1.3, z + Math.sin(a) * 1.3, 0.42, 0, DARK, 10); disc(t, x + Math.cos(a) * 1.3, z + Math.sin(a) * 1.3, 0.27, 0, k % 2 ? 0xb0705a : WHITE, 10); }
  disc(t, x, z, 0.8, 0, DARK, 16); disc(t, x, z, 0.62, 0, WHITE, 16); disc(t, x, z, 0.3, 0, 0xb0705a, 12);
}

/** on(x, y): the list of standing things for a spot. */
export function forecourts(on, world, tiles) {
  const taken = [];
  const put = (x, z, room, draw) => {
    if (!open(world, x, z, room) || taken.some(o => Math.hypot(o[0] - x, o[1] - z) < o[2] + room)) return false;
    for (const s of world.solids.near(x, z, room)) if (s.kind === 'tree' && Math.hypot(s.x - x, s.y - z) < room + s.r) return false;
    taken.push([x, z, room]);
    level(hill(x, z), () => draw(on(x, z), x, z));
    return true;
  };
  world.map.buildings.forEach((b, i) => {
    const old = areaKind(b.p[0], b.p[1], 0) === 'old', names = b.s ? [b.s[0], ...(b.m || []).map(m => m[0])] : [b.n];
    if (names.some(innOf)) signSpots(world, b, names.length).forEach((w, k) => {
      const inn = innOf(names[k]);
      if (!inn) return;
      if (names[k] === 'Royal Saracens Head') saracens(w);
      if (!inn.tables) return;
      const far = names[k] === 'The Beech House' ? 4.3 : 2.7;      // clear of its planters
      for (let s = -w.len / 2 + 1.1; s < w.len / 2 - 0.6; s += 2.9) {
        if (Math.abs(s) > 1.6) put(w.x + w.tx * s + w.nx * far, w.y + w.ty * s + w.ny * far, 0.9, (t, x, z) => table(t, x, z, w.tx, w.ty, inn.stripes));
      }
    });
    else if (old && !b.s && !b.q && !'cgo'.includes(b.k || '-') && Math.abs(areaOf(b.p)) < 260) {
      const w = frontWall(world, b), random = rng(SEED + 15001 + i);
      if (!w?.road || w.near > 9 || random() < 0.35) return;
      const bloom = FLOWERS[Math.floor(random() * 3)];
      for (const s of [-w.len / 2 + 0.7, w.len / 2 - 0.7]) if (Math.abs(s) > 1.4) put(w.x + w.tx * s + w.nx * 0.55, w.y + w.ty * s + w.ny * 0.55, 0.2, (t, x, z) => tub(t, x, z, bloom));
    }
  });

  function saracens(w) {
    const at = (s, d) => [w.x + w.tx * s + w.nx * d, w.y + w.ty * s + w.ny * d];
    for (const s of [-9, 0, 9]) put(...at(s, 5.4), 0.4, (t, x, z) => topiary(t, x, z, 1.35));
    for (let s = -14; s <= 14; s += 1.9) put(...at(s, 7.4), 0.12, (t, x, z) => { block(t, x, 0, z, 0.14, 0.95, 0.14, DARK); block(t, x, 0.95, z, 0.2, 0.1, 0.2, 0xd8d2c4); });
    for (const [s, d] of [[-12, 8.6], [12, 8.6], [0, 8.6]]) put(...at(s, d), 0.3, lamp);
    for (const [s, d] of [[4, 6.2], [-4, 6.2], [9, 9], [-9, 9]]) {
      const [x, z] = at(s, d);
      if (roadAt(world, x, z, 0, 2.9) || !open(world, x, z, 2.9)) continue;
      mosaic(tiles.get(x, z, L.paint), x, z);
      taken.push([x, z, 2.7]);
      break;
    }
    for (const [s, d] of [[-8, 5.2], [8, 5.2], [11, 5], [-11, 5]]) if (put(...at(s, d), 0.7, phoneBox)) break;
  }
}
