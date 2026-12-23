// The fronts of the places everybody knows in the New Town: the old Chiltern Cinema that is now
// the Wetherspoon's, the Beech House, GAIL's, Waitrose and Sainsbury's. The cinema's pillars and
// arch are from descriptions of it; the shops' fronts are ours, in their colours, with no logos.
import { rng, SEED } from './util.js';
import { as, tri, quad, disc, box, wallAt, panel, shaded } from './mesh.js';
import { KIND } from './surfaces.js';
import { glazing, display } from './parades.js';
import { topiary } from './oldtown.js';

const STONE = 0xe9e0cb, SHADE = 0xcfc4aa, WHITE = 0xf4f2ec, DARK = 0x2b2a30, GOLD = 0xe0b85a, NAVY = 0x1d2b4a, LIT = 0xfff0c0, GREEN = 0x3f7a35;
const at2 = (w, x, off) => { const [px, , pz] = wallAt(w, x, off, 0); return [px, pz]; };
/** A box against a wall: from a to b along it, and from off to deep out from it. */
const slab = (t, w, a, b, y0, y1, off, deep, colour) => box(t, ...at2(w, (a + b) / 2, (off + deep) / 2), w.tx, w.tz, b - a, deep - off, y0, y1, colour);
const globe = (t, w, x, off, y, r = 0.2) => { const [px, pz] = at2(w, x, off); box(t, px, pz, 1, 0, r * 1.5, r * 1.5, y - r, y + r, LIT); box(t, px, pz, 0.7071, 0.7071, r * 1.5, r * 1.5, y - r, y + r, LIT); };

/** A round arch filled with glass, its fan of bars and a keystone. */
function arch(out, w, c, half, spring, off) {
  const t = out.trim, n = 12, ring = (r, k) => [c - Math.cos(k * Math.PI / n) * r, spring + Math.sin(k * Math.PI / n) * r];
  const v = ([x, y], o) => wallAt(w, x, o, y);
  for (let k = 0; k < n; k++) {
    quad(t, v(ring(half + 0.38, k), off + 0.1), v(ring(half + 0.38, k + 1), off + 0.1), v(ring(half, k + 1), off + 0.1), v(ring(half, k), off + 0.1), k % 2 ? STONE : SHADE);
    as(KIND.glass, () => tri(t, wallAt(w, c, off + 0.03, spring), v(ring(half, k), off + 0.03), v(ring(half, k + 1), off + 0.03), 0x8a744c));
    if (k % 2 && k > 1) { const [x, y] = ring(half, k); quad(out.fine, wallAt(w, c - 0.03, off + 0.05, spring), wallAt(w, c + 0.03, off + 0.05, spring), wallAt(w, x + 0.03, off + 0.05, y), wallAt(w, x - 0.03, off + 0.05, y), WHITE); }
  }
  panel(t, w, c - 0.2, c + 0.2, spring + half - 0.05, spring + half + 0.6, off + 0.16, STONE);
}

/** Four pillars, a pediment and a grand arch, with a terrace of lamps over the doors. */
function cinema(out, w, high) {
  const t = out.trim, len = w.len, c = len / 2, top = Math.max(7, high - 1.6), half = Math.min(1.35, len * 0.17);
  as(KIND.render, () => panel(t, w, 0, len, 0, top, 0.34, STONE));
  for (const y of [3.35, top - 0.95]) slab(t, w, 0, len, y, y + 0.18, 0.3, 0.62, WHITE);
  slab(t, w, -0.1, len + 0.1, top - 0.2, top + 0.12, 0.2, 0.95, WHITE);
  for (let x = 0.2; x < len - 0.2; x += 0.42) slab(out.fine, w, x, x + 0.2, top - 0.4, top - 0.2, 0.34, 0.7, SHADE);        // dentils
  // the pediment, with a round window in it
  const p = Math.min(len / 2 - 0.2, 3.6), rise = 1.55;
  as(KIND.render, () => tri(t, wallAt(w, c - p, 0.5, top + 0.12), wallAt(w, c + p, 0.5, top + 0.12), wallAt(w, c, 0.5, top + rise), STONE));
  for (const s of [-1, 1]) quad(t, wallAt(w, c + s * (p + 0.25), 0.85, top + 0.05), wallAt(w, c, 0.85, top + rise + 0.18), wallAt(w, c, -1.5, top + rise + 0.18), wallAt(w, c + s * (p + 0.25), -1.5, top + 0.05), WHITE);
  for (let k = 0; k < 14; k++) for (const [r, off, col] of [[0.44, 0.52, SHADE], [0.32, 0.54, GOLD]]) { const q = k * Math.PI / 7, z = q + Math.PI / 7; tri(t, wallAt(w, c, off, top + 0.68), wallAt(w, c + Math.cos(q) * r, off, top + 0.68 + Math.sin(q) * r), wallAt(w, c + Math.cos(z) * r, off, top + 0.68 + Math.sin(z) * r), col); }
  // pillars in pairs, with a wreath at the head of each
  for (const x of [0.42, c - half - 0.75, c + half + 0.75, len - 0.42]) {
    slab(t, w, x - 0.26, x + 0.26, 3.75, top - 1.2, 0.34, 0.62, WHITE);
    slab(t, w, x - 0.36, x + 0.36, 3.5, 3.78, 0.34, 0.72, SHADE);
    slab(t, w, x - 0.36, x + 0.36, top - 1.25, top - 0.98, 0.34, 0.72, SHADE);
    slab(t, w, x - 0.3, x + 0.3, 0, 3.35, 0.34, 0.6, STONE);
  }
  // upstairs: the arch in the middle, a tall window each side
  panel(t, w, c - half, c + half, 3.55, 4.75, 0.38, 0x8a744c);
  arch(out, w, c, half, Math.min(4.75, top - 1.5 - half), 0.34);
  for (const x of [(0.42 + c - half - 0.75) / 2, len - (0.42 + c - half - 0.75) / 2]) {
    if (c - half < 2.2) break;
    panel(t, w, x - 0.62, x + 0.62, 4, top - 1.45, 0.38, WHITE);
    as(KIND.glass, () => panel(t, w, x - 0.52, x + 0.52, 4.1, top - 1.55, 0.4, 0x3d5166));
    for (const y of [4.6, 5.1]) panel(out.fine, w, x - 0.52, x + 0.52, y, y + 0.05, 0.42, WHITE);
    panel(out.fine, w, x - 0.03, x + 0.03, 4.1, top - 1.55, 0.42, WHITE);
  }
  // the ground floor: navy woodwork, double doors and folding windows
  for (const [a, b] of [[0.75, c - half - 1.08], [c + half + 1.08, len - 0.75]]) if (b - a > 0.6) { panel(t, w, a, b, 0, 0.55, 0.42, NAVY); glazing(out, w, a, b, 0.55, 2.4, 0.4, NAVY, 0.9); }
  panel(t, w, c - half - 0.4, c + half + 0.4, 0, 2.4, 0.4, NAVY);
  for (const s of [-1, 1]) { as(KIND.glass, () => panel(t, w, c + s * half * 0.52 - half * 0.42, c + s * half * 0.52 + half * 0.42, 0.35, 2.2, 0.43, 0x9a8050)); panel(out.fine, w, c + s * 0.12 - 0.03, c + s * 0.12 + 0.03, 0.9, 1.6, 0.48, GOLD); }
  panel(t, w, 0.7, len - 0.7, 2.4, 3.34, 0.63, NAVY);
  for (const y of [2.42, 3.26]) panel(out.fine, w, 0.75, len - 0.75, y, y + 0.05, 0.65, GOLD);
  for (const x of [0.42, c - half - 0.75, c + half + 0.75, len - 0.42]) { slab(t, w, x - 0.03, x + 0.03, 2.55, 2.62, 0.6, 0.95, DARK); globe(t, w, x, 0.95, 2.4); }
  for (const x of [c - half - 0.75, c + half + 0.75]) topiary(t, ...at2(w, x, 1.15), 0.9);
}

/** Glass from side to side that folds away, timber over it, and planters and strings of lights. */
function beech(out, w) {
  const t = out.trim, len = w.len, paint = 0x4c5b4a, wood = 0xa87b4f;
  panel(t, w, 0, len, 0, 3.4, 0.08, paint);
  for (let y = 2.44; y < 3.3; y += 0.17) panel(t, w, 0.1, len - 0.1, y, y + 0.14, 0.24, Math.round(y * 100) % 2 ? wood : shaded(wood, 0.92));
  glazing(out, w, 0.35, len - 0.35, 0.12, 2.4, 0.12, DARK, 0.95);
  for (const x of [0.17, len - 0.17]) slab(t, w, x - 0.17, x + 0.17, 0, 3.4, 0, 0.32, paint);
  // a pergola over the terrace, with bulbs along it
  for (const x of [0.25, len - 0.25]) slab(t, w, x - 0.07, x + 0.07, 0, 2.75, 2.7, 2.84, wood);
  slab(t, w, 0.1, len - 0.1, 2.75, 2.9, 2.7, 2.84, wood);
  for (let x = 0.4; x < len; x += 1.15) slab(t, w, x, x + 0.08, 2.86, 2.98, 0.2, 3, wood);
  for (let x = 0.3, k = 0; x < len - 0.2; x += 0.55, k++) globe(out.fine, w, x, 2.78, 2.62 - Math.abs(Math.sin(k * 0.8)) * 0.2, 0.065);
  // green all along the front, but not across the door
  for (let x = 0.5; x < len - 0.3; x += 1.25) {
    if (Math.abs(x + 0.45 - len / 2) < 1.05) continue;
    slab(t, w, x, x + 1.05, 0, 0.5, 2.55, 2.95, DARK);
    for (let k = 0; k < 4; k++) { const [px, pz] = at2(w, x + 0.16 + k * 0.24, 2.75); disc(out.fine, px, pz, 0.24, 0.56 + (k % 2) * 0.16, k % 2 ? 0x4f8f3c : GREEN, 6); }
    slab(t, w, x + 0.04, x + 1.01, 0.5, 0.78, 2.6, 2.9, GREEN);
  }
}

/** A black front, shelves of loaves in the window, a bench each side and a striped blind. */
function gails(out, w) {
  const t = out.trim, len = w.len, black = 0x232226, c = len / 2, crust = [0xc98a45, 0xb87433, 0xd9a35c, 0x9c5f2a], random = rng(SEED + 18001);
  panel(t, w, 0, len, 0, 3.4, 0.1, black);
  panel(t, w, 0.1, len - 0.1, 2.42, 3.3, 0.24, black);
  for (const x of [0.17, len - 0.17]) slab(t, w, x - 0.17, x + 0.17, 0, 3.42, 0, 0.34, black);
  for (const [a, b] of [[0.4, c - 0.8], [c + 0.8, len - 0.4]]) {
    glazing(out, w, a, b, 0.6, 2.4, 0.13, black, 1.6);
    for (const y of [0.72, 1.2, 1.68]) {
      panel(out.fine, w, a + 0.1, b - 0.1, y, y + 0.05, 0.15, 0x8a6240);
      for (let x = a + 0.2; x < b - 0.45; x += 0.42) { const col = crust[Math.floor(random() * 4)], tall = 0.16 + random() * 0.12; panel(out.fine, w, x, x + 0.33, y + 0.05, y + 0.05 + tall, 0.155, col); panel(out.fine, w, x + 0.05, x + 0.28, y + 0.05 + tall, y + 0.09 + tall, 0.155, shaded(col, 1.15)); }
    }
    slab(t, w, a + 0.2, b - 0.2, 0.42, 0.5, 0.45, 0.85, 0xa87b4f);
    for (const x of [a + 0.4, b - 0.5]) slab(t, w, x, x + 0.08, 0, 0.42, 0.5, 0.8, DARK);
  }
  as(KIND.glass, () => panel(t, w, c - 0.6, c + 0.6, 0.12, 2.3, 0.13, 0x8a744c));
  panel(out.fine, w, c - 0.03, c + 0.03, 0.12, 2.3, 0.16, black);
  const n = Math.round(len / 0.5);
  for (let k = 0; k < n; k++) { const a = 0.15 + k * (len - 0.3) / n, b = a + (len - 0.3) / n, col = k % 2 ? 0xb3222c : 0xf6efd8; quad(t, wallAt(w, a, 0.26, 2.44), wallAt(w, b, 0.26, 2.44), wallAt(w, b, 1.5, 2.12), wallAt(w, a, 1.5, 2.12), col); quad(t, wallAt(w, a, 1.5, 2.12), wallAt(w, b, 1.5, 2.12), wallAt(w, b, 1.5, 1.94), wallAt(w, a, 1.5, 1.94), col, 0.85); }
}

function trolleys(t, w, x, n, colour) {
  for (let k = 0; k < n; k++) {
    const off = 1.1 + k * 0.32;
    slab(t, w, x - 0.27, x + 0.27, 0.42, 0.9, off, off + 0.28, 0xc4c7cf);
    slab(t, w, x - 0.3, x + 0.3, 0.98, 1.05, off - 0.06, off, colour);
    for (const s of [-0.22, 0.22]) slab(t, w, x + s - 0.03, x + s + 0.03, 0, 0.42, off + 0.05, off + 0.12, DARK);
  }
}

/** A supermarket's way in: a tall glass hall, a canopy in its colour, trolleys, flowers and baskets. */
function market(out, w, high, { colour, porch }) {
  const t = out.trim, len = w.len, c = len / 2, top = Math.min(high - 0.6, 6), random = rng(SEED + 18101 + Math.round(len));
  for (let x = 0.5; x < len; x += Math.max(2.5, (len - 1) / Math.round(len / 4))) slab(t, w, x - 0.35, x + 0.35, 0, top, 0, 0.35, 0xa1614c);
  glazing(out, w, 0.9, len - 0.9, 0.35, 3, 0.1, WHITE, 2);
  glazing(out, w, 0.9, len - 0.9, 4.3, top - 0.1, 0.1, WHITE, 2);
  display(out, w, 1, c - 2.4, 0.42, 0.12, random); display(out, w, c + 2.4, len - 1, 0.42, 0.12, random);
  slab(t, w, 0, len, 3.05, 4.25, 0.05, 0.5, colour);
  panel(out.fine, w, 0, len, 3.05, 3.13, 0.52, WHITE);
  // the doors, in a glass porch standing out from the wall
  const deep = 1.9;
  for (const s of [-1, 1]) {
    slab(t, w, c + s * 2 - 0.09, c + s * 2 + 0.09, 0, 3.1, deep - 0.18, deep, WHITE);
    as(KIND.glass, () => quad(t, wallAt(w, c + s * 2, 0.3, 0.1), wallAt(w, c + s * 2, deep, 0.1), wallAt(w, c + s * 2, deep, 3), wallAt(w, c + s * 2, 0.3, 3), 0x7f95a4));
    as(KIND.glass, () => panel(t, w, c + s * 1.05 - 0.85, c + s * 1.05 + 0.85, 0.05, 2.5, deep - 0.05, 0x8fa5b2));
    panel(out.fine, w, c + s * 0.2 - 0.04, c + s * 0.2 + 0.04, 0.05, 2.5, deep, WHITE);
  }
  slab(t, w, c - 2.2, c + 2.2, 2.5, 3.1, 0.3, deep + 0.05, colour);
  if (porch) {
    // a glass gable over the name, and a tall fin in the shop's colour
    tri(t, wallAt(w, c - 3.6, 0.5, top), wallAt(w, c + 3.6, 0.5, top), wallAt(w, c, 0.5, top + 2.4), 0x9fb4c0);
    for (const s of [-1, 1]) quad(t, wallAt(w, c + s * 3.9, 0.9, top - 0.15), wallAt(w, c, 0.9, top + 2.55), wallAt(w, c, 0, top + 2.55), wallAt(w, c + s * 3.9, 0, top - 0.15), WHITE);
    for (const x of [-1.8, 0, 1.8]) panel(out.fine, w, c + x - 0.05, c + x + 0.05, top, top + 2.4 - Math.abs(x) * 0.667, 0.54, WHITE);
    slab(t, w, len - 1.5, len - 0.9, 0, high + 1.2, 0.3, 1.5, colour); slab(t, w, len - 1.55, len - 0.85, high + 0.2, high + 0.5, 0.25, 1.55, WHITE);
  }
  for (const x of [c - 4.2, c - 4.9]) if (x > 0.6) trolleys(t, w, x, 7, colour);
  // buckets of flowers on a stepped stand
  for (let row = 0; row < 3; row++) {
    slab(t, w, c + 3, Math.min(len - 0.6, c + 5.6), 0, 0.25 + row * 0.25, 1.25 - row * 0.35, 1.6 - row * 0.35, 0x6b4a34);
    for (let x = c + 3.2; x < Math.min(len - 0.7, c + 5.5); x += 0.36) { const [px, pz] = at2(w, x, 1.42 - row * 0.35); disc(out.fine, px, pz, 0.19, 0.55 + row * 0.25, [0xe8485c, 0xf2c13c, 0xf4efff, 0xff8a4a, 0xb45ad0][Math.floor(random() * 5)], 6); box(t, px, pz, 1, 0, 0.2, 0.2, 0.25 + row * 0.25, 0.52 + row * 0.25, 0x4f8f3c); }
  }
}

export function keyFront(out, w, name, high) {
  if (name === 'The Chiltern') cinema(out, w, high);
  else if (name === 'The Beech House') beech(out, w);
  else if (name === "GAIL's Bakery") gails(out, w);
  else market(out, w, high, name === 'Waitrose' ? { colour: 0x5c8a2e } : { colour: 0xf06c00, porch: true });
}
