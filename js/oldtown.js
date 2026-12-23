// What makes the Old Town look its age: half-timbering, sashes with small panes, white
// doorcases, gabled porches, painted shopfronts, big brick chimneys, and flint and pointed
// windows for churches. All drawn on to the walls that js/buildings.js puts up.
import { as, tri, quad, disc, box, wallAt, panel, shaded } from './mesh.js';
import { KIND } from './surfaces.js';

export const BEAM = 0x2e2624;
const WHITE = 0xf4f2ec, STONE = 0xd9d0bb, GLASS = 0x3d5166, WARM = 0x6b5a3c;

/** A beam lying at a slant on a wall. */
export function brace(t, w, x0, y0, x1, y1, wide, off, colour) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, dx = -(y1 - y0) / len * wide / 2, dy = (x1 - x0) / len * wide / 2;
  quad(t, wallAt(w, x0 + dx, off, y0 + dy), wallAt(w, x1 + dx, off, y1 + dy), wallAt(w, x1 - dx, off, y1 - dy), wallAt(w, x0 - dx, off, y0 - dy), colour);
}

/** Black timbers over the upper floor: studs 'close' together, or 'wide' apart. */
export function timbering(t, w, eaves, how) {
  const gap = how === 'close' ? 0.72 : 1.35, n = Math.max(2, Math.round(w.len / gap)), low = 2.62;
  for (const [y, h] of [[low - 0.12, 0.26], [eaves - 0.24, 0.22]]) panel(t, w, 0, w.len, y, y + h, 0.05, BEAM);
  if (how === 'close') panel(t, w, 0, w.len, (low + eaves) / 2 - 0.06, (low + eaves) / 2 + 0.06, 0.045, BEAM);
  for (let k = 0; k <= n; k++) { const at = k * (w.len - 0.16) / n; panel(t, w, at, at + 0.16, low, eaves, 0.045, BEAM); }
  if (w.len > 4) for (const [a, b] of [[0.1, 1.2], [w.len - 0.1, w.len - 1.2]]) brace(t, w, a, eaves - 1.4, b, eaves - 0.15, 0.15, 0.05, BEAM);
}

/** Bars that make a window of small panes. */
export function sash(t, w, c, wide, y0, y1, frame, across = 3) {
  for (let k = 1; k < across; k++) { const x = c - wide + 2 * wide * k / across; panel(t, w, x - 0.022, x + 0.022, y0, y1, 0.085, frame); }
  const rows = Math.max(2, Math.round((y1 - y0) / 0.36));
  for (let k = 1; k < rows; k++) { const y = y0 + (y1 - y0) * k / rows, thick = k * 2 === rows ? 0.035 : 0.02; panel(t, w, c - wide, c + wide, y - thick, y + thick, 0.085, frame); }
}

/** A shallow bay window with a little lead roof. */
export function bay(out, w, c, wide, y0, y1, frame) {
  const deep = 0.42, l = c - wide - 0.25, r = c + wide + 0.25, t = out.trim, at = (x, off, y) => wallAt(w, x, off, y);
  const face = { ...w, ax: w.ax + w.nx * deep, az: w.az + w.nz * deep };
  for (const [a, b] of [[y0 - 0.4, y0], [y1, y1 + 0.22]]) {
    panel(t, face, l + 0.25, r - 0.25, a, b, 0, frame);
    quad(t, at(l, 0.04, a), at(l + 0.25, deep, a), at(l + 0.25, deep, b), at(l, 0.04, b), frame, 0.9);
    quad(t, at(r, 0.04, a), at(r - 0.25, deep, a), at(r - 0.25, deep, b), at(r, 0.04, b), frame, 0.9);
  }
  as(KIND.glass, () => {
    panel(t, face, l + 0.25, r - 0.25, y0, y1, 0, GLASS);
    quad(t, at(l, 0.04, y0), at(l + 0.25, deep, y0), at(l + 0.25, deep, y1), at(l, 0.04, y1), GLASS);
    quad(t, at(r, 0.04, y0), at(r - 0.25, deep, y0), at(r - 0.25, deep, y1), at(r, 0.04, y1), GLASS);
  });
  sash(out.fine, { ...face, ax: face.ax - w.nx * 0.07, az: face.az - w.nz * 0.07 }, c, wide, y0, y1, frame, 4);
  quad(t, at(l - 0.05, 0.04, y1 + 0.5), at(r + 0.05, 0.04, y1 + 0.5), at(r - 0.2, deep + 0.08, y1 + 0.2), at(l + 0.2, deep + 0.08, y1 + 0.2), 0x5a5862);
}

/** Tiles sloping up from the edge of a deep building's roof, to a ridge all the way round. */
export function eavesRoof(out, p, winding, y, roof, up = 1.9, back = 2.4) {
  const n = p.length / 2, at = i => [p[(i + n) % n * 2], p[(i + n) % n * 2 + 1]];
  // how far in each corner goes, so that the slopes meet
  const lean = i => {
    const [a, b, c] = [at(i - 1), at(i), at(i + 1)], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const n1 = [winding * (b[1] - a[1]) / l1, -winding * (b[0] - a[0]) / l1], n2 = [winding * (c[1] - b[1]) / l2, -winding * (c[0] - b[0]) / l2];
    const k = 1 / Math.max(0.5, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [(n1[0] + n2[0]) * k, (n1[1] + n2[1]) * k];
  };
  const spot = (i, d, h) => { const [x, z] = at(i), [nx, nz] = lean(i); return [x + nx * d, h, z + nz * d]; };
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1.2) continue;
    as(KIND.tiles, () => {
      quad(out.walls, spot(i, 0.35, y - 0.15), spot(i + 1, 0.35, y - 0.15), spot(i + 1, -back, y + up), spot(i, -back, y + up), roof);
      quad(out.walls, spot(i, -back, y + up), spot(i + 1, -back, y + up), spot(i + 1, -back - 1.6, y + 0.05), spot(i, -back - 1.6, y + 0.05), shaded(roof, 0.9));
    });
  }
}

/** A tiled gable on two white posts, over a cottage's door. */
export function gablePorch(out, w, roof) {
  const c = w.len / 2, deep = 1.15, half = 0.95, low = 2.2, top = 3.05, t = out.trim;
  for (const s of [-1, 1]) {
    as(KIND.tiles, () => quad(t, wallAt(w, c + s * (half + 0.15), 0.05, low - 0.1), wallAt(w, c + s * (half + 0.15), deep + 0.12, low - 0.1), wallAt(w, c, deep + 0.12, top), wallAt(w, c, 0.05, top), roof));
    brace(t, w, c + s * (half + 0.12), low - 0.08, c, top - 0.02, 0.17, deep + 0.14, WHITE);
    const [x, , z] = wallAt(w, c + s * (half - 0.05), deep - 0.02, 0);
    box(t, x, z, w.tx, w.tz, 0.12, 0.12, 0, low, WHITE);
    brace(out.fine, w, c + s * (half - 0.05), 1.5, c + s * 0.35, low + 0.05, 0.09, deep, WHITE);
  }
}

/** White pilasters and a pediment, for a Georgian front door. */
export function doorcase(out, w) {
  const c = w.len / 2, t = out.trim;
  for (const s of [-1, 1]) {
    const x = c + s * 0.82;
    const [px, , pz] = wallAt(w, x, 0.12, 0);
    box(t, px, pz, w.tx, w.tz, 0.24, 0.2, 0, 2.45, WHITE);
  }
  const [x, , z] = wallAt(w, c, 0.2, 0);
  box(t, x, z, w.tx, w.tz, 2.1, 0.42, 2.45, 2.68, WHITE);
  tri(t, wallAt(w, c - 1.05, 0.38, 2.68), wallAt(w, c + 1.05, 0.38, 2.68), wallAt(w, c, 0.38, 3.12), WHITE);
  for (const s of [-1, 1]) quad(t, wallAt(w, c + s * 1.1, 0.05, 2.68), wallAt(w, c + s * 1.1, 0.42, 2.68), wallAt(w, c, 0.42, 3.17), wallAt(w, c, 0.05, 3.17), 0xd8d4ca);
}

/** A row of timbered gables standing up through the eaves, each with its window. */
export function dormers(out, w, eaves, roof, wall, wallKind, timber) {
  const n = Math.max(1, Math.floor(w.len / 4.6)), half = 1.15, base = eaves - 0.55, side = eaves + 0.75, top = eaves + 1.85, off = 0.14, deep = 2.6;
  for (let k = 0; k < n; k++) {
    const c = (k + 0.5) * w.len / n;
    as(wallKind, () => {
      panel(out.trim, w, c - half, c + half, base, side, off, wall);
      tri(out.trim, wallAt(w, c - half, off, side), wallAt(w, c + half, off, side), wallAt(w, c, off, top), wall);
      for (const s of [-1, 1]) quad(out.trim, wallAt(w, c + s * half, off, base), wallAt(w, c + s * half, off, side), wallAt(w, c + s * half, -1.6, side), wallAt(w, c + s * half, -1.6, base), wall);
    });
    for (const s of [-1, 1]) {
      as(KIND.tiles, () => quad(out.trim, wallAt(w, c + s * (half + 0.22), off + 0.25, side - 0.16), wallAt(w, c, off + 0.25, top + 0.08), wallAt(w, c, -deep, top + 0.08), wallAt(w, c + s * (half + 0.22), -deep, side - 0.16), roof));
      brace(out.trim, w, c + s * (half + 0.2), side - 0.14, c, top + 0.03, 0.17, off + 0.26, timber ? BEAM : WHITE);
      if (timber) panel(out.fine, w, c + s * half - 0.08, c + s * half + 0.08, base, side, off + 0.02, BEAM);
    }
    if (timber) { panel(out.fine, w, c - half, c + half, side - 0.06, side + 0.1, off + 0.02, BEAM); panel(out.fine, w, c - 0.06, c + 0.06, side, top - 0.1, off + 0.02, BEAM); }
    panel(out.trim, w, c - 0.78, c + 0.78, base + 0.12, side - 0.1, off + 0.03, timber ? BEAM : WHITE);
    as(KIND.glass, () => panel(out.trim, w, c - 0.7, c + 0.7, base + 0.2, side - 0.18, off + 0.05, GLASS));
    for (const x of [-0.24, 0.24]) panel(out.fine, w, c + x - 0.03, c + x + 0.03, base + 0.2, side - 0.18, off + 0.06, WHITE);
  }
}

/** A big old stack with a corbelled top and its pots. */
export function stack(out, x, z, ux, uz, y, pots) {
  as(KIND.brick, () => box(out.walls, x, z, ux, uz, 1.35, 0.85, y - 0.8, y + 1.5, 0x9c4a38));
  box(out.trim, x, z, ux, uz, 1.55, 1.05, y + 1.35, y + 1.55, 0x87402f);
  box(out.trim, x, z, ux, uz, 1.42, 0.92, y + 1.55, y + 1.75, 0xa85540);
  for (let k = 0; k < pots; k++) { const s = (k - (pots - 1) / 2) * 0.44; box(out.fine, x + ux * s, z + uz * s, ux, uz, 0.27, 0.27, y + 1.75, y + 2.35, 0xc9683f); }
}

/** A painted wooden shopfront: posts, a deep board, panes and a step. With pots of box by the door. */
export function shopfront(out, w, from, to, paint, off = 0.12) {
  const t = out.trim, f = out.fine, wide = to - from, c = (from + to) / 2, light = shaded(paint, 1.35);
  panel(t, w, from, to, 0, 2.95, off, paint);
  const door = Math.min(0.55, wide * 0.16), pane = (a, b) => {
    if (b - a < 0.5) return;
    panel(t, w, a, b, 0.62, 2.2, off + 0.02, WHITE);
    as(KIND.glass, () => panel(t, w, a + 0.07, b - 0.07, 0.69, 2.13, off + 0.04, WARM));
    const n = Math.max(2, Math.round((b - a) / 0.55));
    for (let k = 1; k < n; k++) { const x = a + (b - a) * k / n; panel(f, w, x - 0.025, x + 0.025, 0.69, 2.13, off + 0.05, WHITE); }
    panel(f, w, a, b, 1.7, 1.75, off + 0.05, WHITE);
    panel(f, w, a + 0.12, b - 0.12, 0.16, 0.5, off + 0.02, light);
  };
  pane(from + 0.28, c - door - 0.16);
  pane(c + door + 0.16, to - 0.28);
  panel(t, w, c - door, c + door, 0, 2.2, off + 0.02, light);
  as(KIND.glass, () => panel(t, w, c - door + 0.12, c + door - 0.12, 0.85, 2.05, off + 0.04, WARM));
  for (const x of [from + 0.1, to - 0.1]) { const [px, , pz] = wallAt(w, x, off + 0.05, 0); box(t, px, pz, w.tx, w.tz, 0.2, 0.18, 0, 2.95, light); }
  const [x, , z] = wallAt(w, c, off + 0.12, 0);
  box(t, x, z, w.tx, w.tz, wide + 0.15, 0.34, 2.9, 3.05, light);
  for (const s of [-1, 1]) topiary(t, ...wallAt(w, c + s * (door + 0.45), 0.62, 0).filter((_, i) => i !== 1), 0.75);
}

/** A box tree clipped to a cone, in a white pot. */
export function topiary(t, x, z, k = 1) {
  box(t, x, z, 1, 0, 0.62 * k, 0.62 * k, 0, 0.5 * k, WHITE);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, b = a + Math.PI / 4, r = 0.42 * k, at = (q, s, y) => [x + Math.cos(q) * s, y * k, z + Math.sin(q) * s];
    quad(t, at(a, r * 0.8, 0.5), at(b, r * 0.8, 0.5), at(b, r, 0.85), at(a, r, 0.85), 0x35692f);
    tri(t, at(a, r, 0.85), at(b, r, 0.85), at(0, 0, 1.75), i % 2 ? 0x3f7a35 : 0x457f3a);
  }
}

/** A half barrel of flowers. */
export function tub(t, x, z, bloom) {
  box(t, x, z, 1, 0, 0.8, 0.55, 0, 0.42, 0x5c4433);
  for (let i = 0; i < 7; i++) disc(t, x + Math.cos(i * 2.4) * 0.28, z + Math.sin(i * 2.4) * 0.2, 0.2, 0.46 + (i % 3) * 0.07, i % 3 ? bloom : 0x4f8f3c, 6);
}

/** A window with a pointed head, its stone surround, and bars of stone. */
export function pointed(out, w, c, half, y0, spring, bars = 2) {
  const arch = grow => {
    const h = half + grow, pts = [];
    // two arcs, each struck from the far side
    for (let k = 0; k <= 5; k++) { const a = k / 5 * Math.PI / 3; pts.push([h - 2 * h * (1 - Math.cos(a)), spring + 2 * h * Math.sin(a) * 0.92]); }
    return pts;
  };
  const shape = (t, grow, off, colour) => {
    const pts = arch(grow), h = half + grow;
    panel(t, w, c - h, c + h, y0 - grow, spring, off, colour);
    for (let k = 0; k + 1 < pts.length; k++) quad(t, wallAt(w, c - pts[k][0], off, pts[k][1]), wallAt(w, c + pts[k][0], off, pts[k][1]), wallAt(w, c + pts[k + 1][0], off, pts[k + 1][1]), wallAt(w, c - pts[k + 1][0], off, pts[k + 1][1]), colour);
  };
  shape(out.trim, 0.2, 0.06, STONE);
  as(KIND.glass, () => shape(out.trim, 0, 0.08, 0x35404e));
  for (let k = 1; k <= bars; k++) { const x = c - half + 2 * half * k / (bars + 1); panel(out.fine, w, x - 0.05, x + 0.05, y0, spring + half * 0.9, 0.1, STONE); }
  panel(out.fine, w, c - half, c + half, spring - 0.05, spring + 0.05, 0.1, STONE);
}

/** A church's walls: pointed windows with buttresses between, a row of small ones above, and stone bands. */
export function churchWall(out, w, eaves) {
  if (!out.trim) return;
  for (const [y, h] of [[0, 0.5], [eaves - 0.3, 0.3], [eaves * 0.62, 0.18]]) panel(out.trim, w, 0, w.len, y, y + h, 0.09, STONE);
  if (w.len < 3) return;
  const n = Math.max(1, Math.round(w.len / 3.6)), tall = eaves > 6;
  for (let k = 0; k < n; k++) {
    const c = (k + 0.5) * w.len / n;
    pointed(out, w, c, 0.62, 1.7, eaves * 0.42);
    if (tall) pointed(out, w, c, 0.42, eaves * 0.68, eaves * 0.8, 1);
  }
  for (let k = 0; k <= n; k++) {
    const [x, , z] = wallAt(w, Math.max(0.3, Math.min(w.len - 0.3, k * w.len / n)), 0.35, 0);
    as(KIND.flint, () => box(out.trim, x, z, w.tx, w.tz, 0.55, 0.75, 0, eaves * 0.5, 0xa39f95));
    box(out.trim, x, z, w.tx, w.tz, 0.65, 0.85, eaves * 0.5, eaves * 0.5 + 0.2, STONE);
  }
}
