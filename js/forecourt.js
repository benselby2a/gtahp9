// Out on the Old Town's pavements: pub tables, flower tubs outside the cottages, and by the Royal
// Saracens Head its double lamps, bollards, clipped trees, mosaic and red telephone box.
import { as, disc, tri, quad, block, box, level } from './mesh.js';
import { KIND } from './surfaces.js';
import { hill } from './hills.js';
import { topiary, tub } from './oldtown.js';
import { L } from './ground.js';

const DARK = 0x24232a, RED = 0xc8202a, WHITE = 0xf4f1e8, WOOD = 0x8a6240, FLOWERS = [0xf2d13c, 0xf4efff, 0xf2b13c];

function table(t, x, z, tx, tz, colours) {
  box(t, x, z, tx, tz, 1.5, 0.75, 0.68, 0.76, WOOD);
  for (const s of [-0.62, 0.62]) { box(t, x - tz * s, z + tx * s, tx, tz, 1.5, 0.28, 0.4, 0.46, WOOD); box(t, x + tx * s, z + tz * s, tx, tz, 0.09, 1.3, 0.3, 0.4, 0x6b4a34); }
  box(t, x, z, tx, tz, 0.07, 0.07, 0, 2.9, 0xd8d2c4);
  for (let k = 0; k < 8; k++) { const at = q => [x + Math.cos(q * Math.PI / 4) * 1.25, 2.65, z + Math.sin(q * Math.PI / 4) * 1.25]; tri(t, at(k), at(k + 1), [x, 3.2, z], colours[k % 2]); }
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

const DRAW = {
  table: (t, x, z, o) => table(t, x, z, o.tx, o.ty, o.colours),
  tub: (t, x, z, o) => tub(t, x, z, FLOWERS[o.bloom]),
  topiary: (t, x, z) => topiary(t, x, z, 1.35),
  bollard: (t, x, z) => { block(t, x, 0, z, 0.14, 0.95, 0.14, DARK); block(t, x, 0.95, z, 0.2, 0.1, 0.2, 0xd8d2c4); },
  lamp, phone: phoneBox, mosaic,
};

/** on(x, y): the list of standing things for a spot. Where each goes is worked out in clutter.js. */
export function forecourts(on, world, tiles) {
  for (const o of world.clutter?.list || []) {
    const draw = DRAW[o.type];
    if (!draw) continue;
    if (o.type === 'mosaic') draw(tiles.get(o.x, o.y, L.paint), o.x, o.y);
    else level(hill(o.x, o.y), () => draw(on(o.x, o.y), o.x, o.y, o));
  }
}
