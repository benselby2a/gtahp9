// The New Town's rows of shops: dark brick with string courses, big gables and white casements
// along Station Road; on Penn Road a white timbered gable over a bay for every shop. And the
// plate-glass shopfronts under them. Drawn on to the walls that js/buildings.js puts up.
import { rng, SEED } from './util.js';
import { as, tri, quad, box, wallAt, panel, shaded } from './mesh.js';
import { KIND } from './surfaces.js';
import { brace, sash, bay } from './oldtown.js';
import { styleFor } from './shopsigns.js';

const WHITE = 0xf4f2ec, STONE = 0xe6dfcf, GLASS = 0x3d5166, DARK = 0x2b2a30, WARM = 0x8a744c, BROWN = 0x5a4334;
/** flat: a flat roof, with no tiles round the edge. */
export const ROW_LOOKS = {
  thirties: { wall: [0x9a5644, 0x93503f, 0xa05c48], roof: [0x7a4c3e, 0x74463a, 0x835344], kind: KIND.brick },
  edwardian: { wall: [0xc06f4c, 0xb8674a, 0xc47552], roof: [0x5f5a60, 0x6a5a56, 0x595a64], kind: KIND.brick },
  modern: { wall: [0xb0705a], roof: [0x77787f], kind: KIND.brick, flat: true },
  station: { wall: [0x9c4f3c], roof: [0x565c68], kind: KIND.brick },
  park: { wall: [0xb9b5ad], roof: [0x8d8a92], kind: KIND.render, flat: true },
};
const GABLE = { every: 13, half: 2.7, rise: 2.9 }, SHOP = 4.8, STOREY = 2.42;

function casement(out, w, c, half, y0, y1, wall, off = 0) {
  panel(out.fine, w, c - half - 0.1, c + half + 0.1, y0 - 0.1, y1 + 0.1, off + 0.05, WHITE);
  as(KIND.glass, () => panel(out.fine, w, c - half, c + half, y0, y1, off + 0.07, GLASS));
  sash(out.fine, { ...w, ax: w.ax + w.nx * off, az: w.az + w.nz * off }, c, half, y0, y1, WHITE, half > 0.7 ? 4 : 3);
  panel(out.fine, w, c - half - 0.2, c + half + 0.2, y1 + 0.1, y1 + 0.32, off + 0.045, shaded(wall, 0.78));       // bricks on end
  panel(out.fine, w, c - half - 0.18, c + half + 0.18, y0 - 0.2, y0 - 0.1, off + 0.16, STONE);
}

/** A gable the whole height of the roof, flush with the wall, its roof running back into the tiles. */
function gable(out, w, c, half, base, rise, look) {
  const off = 0.13, top = base + rise, deep = 4.2, t = out.trim, { wall, wallKind, roof, timbered } = look;
  as(timbered ? KIND.render : wallKind, () => {
    if (!timbered) panel(t, w, c - half, c + half, 3.5, base, off, wall);
    tri(t, wallAt(w, c - half, off, base), wallAt(w, c + half, off, base), wallAt(w, c, off, top), timbered ? WHITE : wall);
  });
  for (const s of [-1, 1]) {
    as(KIND.tiles, () => quad(t, wallAt(w, c + s * (half + 0.3), off + 0.25, base - 0.24), wallAt(w, c, off + 0.25, top + 0.08), wallAt(w, c, -deep, top + 0.08), wallAt(w, c + s * (half + 0.3), -deep, base - 0.24), roof));
    brace(t, w, c + s * (half + 0.26), base - 0.2, c, top + 0.04, 0.24, off + 0.27, WHITE);
  }
  if (!timbered) return;
  panel(t, w, c - half, c + half, base - 0.1, base + 0.12, off + 0.03, BROWN);
  for (const x of [-0.55, 0, 0.55]) panel(t, w, c + x * half - 0.05, c + x * half + 0.05, base, base + rise * (1 - Math.abs(x)) - 0.12, off + 0.03, BROWN);
}

/** A small white dormer standing on the tiles. */
function roofLight(out, w, c, eaves) {
  const t = out.trim, y0 = eaves + 0.3, y1 = eaves + 1.5;
  for (const s of [-1, 1]) quad(t, wallAt(w, c + s * 0.62, -0.45, y0), wallAt(w, c + s * 0.62, -0.45, y1), wallAt(w, c + s * 0.62, -2.6, y1), wallAt(w, c + s * 0.62, -2.6, y0), WHITE, 0.92);
  panel(t, w, c - 0.62, c + 0.62, y0, y1, -0.45, WHITE);
  as(KIND.glass, () => panel(t, w, c - 0.46, c + 0.46, y0 + 0.16, y1 - 0.14, -0.43, GLASS));
  panel(out.fine, w, c - 0.03, c + 0.03, y0 + 0.16, y1 - 0.14, -0.42, WHITE);
  for (const s of [-1, 1]) quad(t, wallAt(w, c + s * 0.8, -0.25, y1), wallAt(w, c, -0.25, y1 + 0.42), wallAt(w, c, -2.8, y1 + 0.42), wallAt(w, c + s * 0.8, -2.8, y1), 0x6d6e78);
  tri(t, wallAt(w, c - 0.62, -0.44, y1), wallAt(w, c + 0.62, -0.44, y1), wallAt(w, c, -0.44, y1 + 0.36), WHITE);
}

/** The open sides of a car park: a dark gap to each floor, rails and columns. */
function parkWall(out, w, eaves) {
  const floors = Math.max(1, Math.floor(eaves / 2.6)), n = Math.max(1, Math.round(w.len / 5));
  for (let f = 0; f < floors; f++) {
    panel(out.trim, w, 0, w.len, f * 2.6 + 1.05, f * 2.6 + 2.3, 0.04, 0x33343c);
    for (const y of [1.25, 1.5]) panel(out.fine, w, 0, w.len, f * 2.6 + y, f * 2.6 + y + 0.07, 0.08, 0xc9c9cf);
  }
  for (let k = 0; k <= n; k++) { const x = Math.min(w.len - 0.4, k * w.len / n); panel(out.trim, w, x, x + 0.4, 0, eaves, 0.1, 0xc9c5bc); }
}

/** One wall of a row. street: whether it has the shops along it. */
export function rowWall(out, w, eaves, style, street) {
  if (!out.trim && !out.fine) return;
  if (style.row === 'park') return parkWall(out, w, eaves);
  const { wall, wallKind, roof, row } = style, floors = Math.max(1, Math.round(eaves / STOREY)), look = { wall, wallKind, roof };
  const n = Math.min(24, Math.floor(w.len / 2.9)), mid = k => (k + 0.5) * w.len / n;
  panel(out.trim, w, 0, w.len, eaves - 0.3, eaves - 0.08, 0.17, WHITE);
  if (row === 'station' || row === 'modern') {
    if (row === 'station') panel(out.trim, w, 0, w.len, 0.95, 1.1, 0.06, STONE);
    for (let k = 0; k < n && !(street && row === 'modern'); k++) if (row === 'modern') panel(out.trim, w, mid(k) - 1.1, mid(k) + 1.1, 1, eaves - 1, 0.05, shaded(wall, 0.86));
      else if (!street || Math.abs(mid(k) - w.len / 2) > 1.6) casement(out, w, mid(k), 0.58, 1.25, 3.1, STONE);
    return;
  }
  if (street) for (const [y, h, off] of [[3.3, 0.2, 0.26], [3.5, 0.1, 0.12]]) panel(out.trim, w, 0, w.len, y, y + h, off, WHITE);
  const bays = [];
  if (street && row === 'edwardian') {
    const m = Math.max(1, Math.round(w.len / SHOP)), half = Math.min(1.75, w.len / m / 2 - 0.25);
    for (let k = 0; k < m && half > 0.9; k++) {
      const c = (k + 0.5) * w.len / m;
      gable(out, w, c, half, eaves - 0.1, half * 1.15, { ...look, timbered: true });
      bay(out, w, c, Math.min(1.05, half - 0.4), 3.95, 5.5, WHITE);
      bays.push([c, half]);
    }
  } else if (street && w.len > 7.5) {
    const m = Math.max(1, Math.round(w.len / GABLE.every));
    for (let k = 0; k < m; k++) {
      const c = (k + 0.5) * w.len / m;
      gable(out, w, c, GABLE.half, eaves, GABLE.rise, look);
      for (let f = 1; f < floors; f++) for (const s of [-1.2, 1.2]) casement(out, w, c + s, 0.8, f * STOREY + 1.35, f * STOREY + 2.05 + (f === 1 ? 0.35 : 0), wall, 0.13);
      casement(out, w, c, 0.55, eaves + 0.25, eaves + 1.2, wall, 0.13);
      bays.push([c, GABLE.half]);
      const next = c + w.len / m / 2;
      if (k + 1 < m) for (const s of w.len / m > 11 ? [-1.5, 1.5] : [0]) roofLight(out, w, next + s, eaves);
    }
  }
  for (let k = 0; k < n; k++) {
    const c = mid(k);
    if (bays.some(([at, half]) => Math.abs(at - c) < half + 0.85)) continue;
    for (let f = street ? 1 : 0; f < floors; f++) {
      const y = f * STOREY + 1.35, y1 = Math.min(eaves - 0.55, y + (f === 1 ? 1.1 : 0.85));
      if (y1 > y + 0.4) casement(out, w, c, 0.75, y, y1, wall);
    }
  }
}

const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const GOODS = [0xe8485c, 0xf2c13c, 0x4aa3c8, 0xf4efff, 0x7fc06a, 0xb45ad0, 0xff8a4a, 0x2f4f7a, 0xe9c9a8];

/** Panes of plate glass from one side to the other, lit from inside. */
export function glazing(out, w, from, to, y0, y1, off, frame, gap = 1.7) {
  const n = Math.max(1, Math.round((to - from) / gap));
  as(KIND.glass, () => panel(out.trim, w, from, to, y0, y1, off, WARM));
  for (let k = 0; k <= n; k++) { const x = from + (to - from) * k / n; panel(out.trim, w, Math.max(from, x - 0.045), Math.min(to, x + 0.045), y0, y1, off + 0.03, frame); }
  for (const y of [y0, y1 - 0.08]) panel(out.trim, w, from, to, y, y + 0.08, off + 0.03, frame);
}

/** Things in a shop window: boxes and shapes in the shop's own mix of colours. */
export function display(out, w, from, to, y0, off, random, goods = GOODS) {
  if (!out.fine) return;
  for (let x = from + 0.15; x < to - 0.5;) {
    const wide = 0.22 + random() * 0.4, tall = 0.25 + random() * random() * 1.1;
    panel(out.fine, w, x, x + wide, y0, y0 + tall, off, goods[Math.floor(random() * goods.length)]);
    if (random() < 0.4) panel(out.fine, w, x + 0.04, x + wide - 0.04, y0 + tall, y0 + tall + 0.16, off, goods[Math.floor(random() * goods.length)]);
    x += wide + 0.06 + random() * 0.4;
  }
}

/** A plain modern shopfront the width of w: its name goes on the band across the top. */
export function shopWindow(out, w, name, k) {
  const s = styleFor(name), paint = parseInt(s.board.slice(1), 16), random = rng(SEED + 17001 + hash(name)), len = w.len, t = out.trim;
  const frame = random() < 0.5 ? DARK : WHITE, side = len > 7 ? len / 2 : random() < 0.5 ? 1.25 : len - 1.25;
  panel(t, w, 0, len, 0, 3.3, 0.06, DARK);
  panel(t, w, 0.1, len - 0.1, 2.42, 3.3, 0.24, paint);
  quad(t, wallAt(w, 0.1, 0.06, 2.42), wallAt(w, len - 0.1, 0.06, 2.42), wallAt(w, len - 0.1, 0.24, 2.42), wallAt(w, 0.1, 0.24, 2.42), paint, 0.7);
  for (const x of [0.17, len - 0.17]) { const [px, , pz] = wallAt(w, x, 0.15, 0); box(t, px, pz, w.tx, w.tz, 0.34, 0.34, 0, 3.4, k % 2 ? STONE : 0xcfc6b4); }
  for (const [a, b] of [[0.36, side - 0.62], [side + 0.62, len - 0.36]]) {
    if (b - a < 0.5) continue;
    panel(t, w, a, b, 0, 0.42, 0.14, shaded(paint, 0.75));
    glazing(out, w, a, b, 0.42, 2.42, 0.1, frame);
    display(out, w, a + 0.1, b - 0.1, 0.5, 0.115, random);
  }
  panel(t, w, side - 0.6, side + 0.6, 0, 2.42, 0.09, frame);
  as(KIND.glass, () => panel(t, w, side - 0.48, side + 0.48, 0.12, 2.3, 0.11, shaded(WARM, 0.8)));
  panel(out.fine, w, side + 0.3, side + 0.36, 0.9, 1.5, 0.16, 0xd8d8de);
}
