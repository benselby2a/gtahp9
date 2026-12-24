// St Mary and All Saints, from photographs: a flint tower with an eight-sided turret and spire at
// each corner, the flag of St George, clipped yews, and a railed obelisk among the graves.
// The walls and windows of the church itself are in js/oldtown.js.
import { rng, SEED, inPoly } from './util.js';
import { as, quad, tri, block, box, level } from './mesh.js';
import { KIND } from './surfaces.js';
import { hill } from './hills.js';
import { clock } from './landmarks.js';
import { open } from './clutter.js';
import { pointed } from './oldtown.js';

const FLINT = 0xa39f95, STONE = 0xd9d0bb, LEAD = 0x6b6a62, DARK = 0x2b2a30, GOLD = 0xe2b43c, YEW = [0x2f5a2c, 0x386632];
const T = { side: 7.4, top: 19, turret: 1.05 };

/** An eight-sided post, r wide at the foot and at the top. */
function eight(t, x, z, r0, r1, y0, y1, colour) {
  const at = (k, r, y) => [x + Math.cos((k + 0.5) * Math.PI / 4) * r, y, z + Math.sin((k + 0.5) * Math.PI / 4) * r];
  for (let k = 0; k < 8; k++) {
    if (r1 < 0.05) tri(t, at(k, r0, y0), at(k + 1, r0, y0), [x, y1, z], colour, k % 2 ? 1 : 0.9);
    else quad(t, at(k, r0, y0), at(k + 1, r0, y0), at(k + 1, r1, y1), at(k, r1, y1), colour);
  }
}

function tower(t, x, z, ux, uz) {
  const h = T.side / 2, out = { trim: t, fine: t };
  as(KIND.flint, () => box(t, x, z, ux, uz, T.side, T.side, 0, T.top, FLINT));
  for (const y of [0, 6.6, 12.4, T.top - 0.9]) box(t, x, z, ux, uz, T.side + 0.3, T.side + 0.3, y, y + (y ? 0.3 : 0.8), STONE);
  for (const [nx, nz] of [[ux, uz], [-ux, -uz], [-uz, ux], [uz, -ux]]) {
    const w = { ax: x + nx * h + nz * h, az: z + nz * h - nx * h, tx: -nz, tz: nx, nx, nz, len: T.side };
    pointed(out, w, h, 0.95, 13.6, 15.7, 1);
    for (let k = 0; k < 6; k++) box(t, x + nx * (h + 0.1), z + nz * (h + 0.1), w.tx, w.tz, 1.7, 0.1, 13.75 + k * 0.4, 13.93 + k * 0.4, DARK);
    pointed(out, w, h, 0.7, 7.6, 8.8, 1);
    clock(t, x + nx * (h + 0.06), 11, z + nz * (h + 0.06), nx, nz, 0.95);
    // battlements between the turrets
    as(KIND.flint, () => { for (let k = -2; k <= 2; k++) box(t, x + nx * (h - 0.2) + w.tx * k * 1.15, z + nz * (h - 0.2) + w.tz * k * 1.15, w.tx, w.tz, 0.68, 0.4, T.top, T.top + 1, FLINT); });
    for (let k = -2; k <= 2; k++) box(t, x + nx * (h - 0.2) + w.tx * k * 1.15, z + nz * (h - 0.2) + w.tz * k * 1.15, w.tx, w.tz, 0.78, 0.5, T.top + 1, T.top + 1.14, STONE);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const cx = x + (ux * a - uz * b) * (h - 0.15), cz = z + (uz * a + ux * b) * (h - 0.15), r = T.turret;
    as(KIND.flint, () => eight(t, cx, cz, r, r, 0, T.top + 1.7, FLINT));
    for (const y of [6.6, 12.4, T.top - 0.6, T.top + 1.5]) eight(t, cx, cz, r + 0.14, r + 0.14, y, y + 0.35, STONE);
    for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4; eight(t, cx + Math.cos(q) * r * 0.9, cz + Math.sin(q) * r * 0.9, 0.16, 0, T.top + 1.8, T.top + 2.9, STONE); }
    eight(t, cx, cz, r * 0.82, 0, T.top + 1.8, T.top + 6.4, LEAD);
    block(t, cx, T.top + 6.2, cz, 0.07, 1.1, 0.07, DARK);
    block(t, cx + 0.2, T.top + 7, cz, 0.6, 0.22, 0.06, GOLD);
  }
  block(t, x, T.top, z, 0.16, 6.2, 0.16, 0xe8e4da);
  block(t, x + 1.2, T.top + 4.4, z, 2.3, 1.45, 0.06, 0xf6f4ee);
  block(t, x + 1.2, T.top + 4.98, z, 2.3, 0.3, 0.1, 0xd0202c);
  block(t, x + 1.2, T.top + 4.4, z, 0.3, 1.45, 0.1, 0xd0202c);
}

/** A yew clipped to a dome. */
function yew(t, x, z, r, tall) {
  const ring = k => [r * Math.cos(k / 5 * Math.PI / 2) * (k ? 1 : 0.92), tall * Math.sin(k / 5 * Math.PI / 2)];
  for (let k = 0; k < 5; k++) for (let i = 0; i < 10; i++) {
    const [r0, y0] = ring(k), [r1, y1] = ring(k + 1), a = i / 10 * Math.PI * 2, b = (i + 1) / 10 * Math.PI * 2;
    quad(t, [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], YEW[(i + k) % 2]);
  }
}

function obelisk(t, x, z) {
  block(t, x, 0, z, 3, 0.35, 3, STONE); block(t, x, 0.35, z, 2.1, 1.1, 2.1, 0xc9c6bf); block(t, x, 1.45, z, 2.4, 0.25, 2.4, 0x4a4a50);
  for (let k = 0; k < 4; k++) {
    const at = (q, r, y) => [x + Math.cos((q + 0.5) * Math.PI / 2) * r, y, z + Math.sin((q + 0.5) * Math.PI / 2) * r];
    quad(t, at(k, 0.85, 1.7), at(k + 1, 0.85, 1.7), at(k + 1, 0.42, 6.2), at(k, 0.42, 6.2), 0xd6d3cb);
    tri(t, at(k, 0.42, 6.2), at(k + 1, 0.42, 6.2), [x, 7, z], 0xd6d3cb);
    const [cx, , cz] = at(k, 1.45, 0);
    block(t, cx, 1.7, cz, 0.3, 0.7, 0.3, STONE);
  }
  for (let s = -2.6; s <= 2.61; s += 0.26) for (const [px, pz] of [[s, -2.6], [s, 2.6], [-2.6, s], [2.6, s]]) block(t, x + px, 0, z + pz, 0.045, 1.35, 0.045, DARK);
  for (const y of [0.25, 1.12]) for (const [px, pz, w, d] of [[0, -2.6, 5.2, 0.06], [0, 2.6, 5.2, 0.06], [-2.6, 0, 0.06, 5.2], [2.6, 0, 0.06, 5.2]]) block(t, x + px, y, z + pz, w, 0.06, d, DARK);
}

export function church(t, world, b) {
  let x = 0, z = 0;
  const n = b.p.length / 2, corners = [];
  for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] / n; z += b.p[i + 1] / n; corners.push([b.p[i], b.p[i + 1]]); }
  // the tower stands at the west end
  const [p, q] = corners.sort((a, c) => a[0] - c[0]), len = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len;
  const east = Math.abs(tz) > 0.01 ? Math.sign(tz) : 1, ex = tz * east, ez = -tx * east;
  tower(t, (p[0] + q[0]) / 2 + ex * (T.side / 2 + 0.1), (p[1] + q[1]) / 2 + ez * (T.side / 2 + 0.1), ex, ez);

  // the churchyard stands on the ground as it lies, not level with the church
  const stand = (px, pz, draw) => level(hill(px, pz), draw), random = rng(SEED + 907), taken = [];
  const free = (px, pz, room) => open(world, px, pz, room) && !inPoly(b.p, px, pz)
    && [0, 1, 2, 3, 4, 5].every(k => open(world, px + Math.cos(k) * room, pz + Math.sin(k) * room, 0.6)) && !taken.some(o => Math.hypot(o[0] - px, o[1] - pz) < o[2] + room)
    && ![...world.solids.near(px, pz, room)].some(s => s.kind === 'tree' && Math.hypot(s.x - px, s.y - pz) < room + 0.6);
  const find = (spots, room, draw) => { for (const [px, pz] of spots) if (free(px, pz, room)) { taken.push([px, pz, room]); stand(px, pz, () => draw(px, pz)); return; } };
  const round = (from, to) => Array.from({ length: 60 }, (_, k) => { const a = from + (to - from) * (k % 12) / 12, r = 17 + Math.floor(k / 12) * 3; return [x + Math.cos(a) * r * 1.25, z + Math.sin(a) * r]; });
  find(round(1.2, 2.6), 3.6, (px, pz) => obelisk(t, px, pz));
  for (let k = 0; k < 5; k++) find(round(k * 1.25, k * 1.25 + 1.2), 2.2, (px, pz) => yew(t, px, pz, 1.7 + random() * 0.5, 3.6 + random()));
  let placed = 0;
  for (let tries = 0; placed < 70 && tries < 700; tries++) {
    const px = Math.round((x + (random() - 0.5) * 70) / 2.2) * 2.2, pz = Math.round((z + (random() - 0.5) * 60) / 3) * 3;
    if (!free(px, pz, 1)) continue;
    placed++;
    stand(px, pz, () => {
      const stone = [0x8d8a82, STONE, 0xa8a59b][Math.floor(random() * 3)], tall = 0.65 + random() * 0.5;
      if (random() < 0.2) { block(t, px, 0, pz, 0.6, 0.3, 0.5, stone); block(t, px, 0.3, pz, 0.16, 1.2, 0.14, stone); block(t, px, 1, pz, 0.7, 0.17, 0.14, stone); return; }
      block(t, px, 0, pz, 0.75, tall, 0.18, stone);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4, c = a + Math.PI / 4; for (const s of [-0.09, 0.09]) tri(t, [px, tall, pz + s], [px + Math.cos(a) * 0.375, tall + Math.sin(a) * 0.3, pz + s], [px + Math.cos(c) * 0.375, tall + Math.sin(c) * 0.3, pz + s], stone); }
    });
  }
}
