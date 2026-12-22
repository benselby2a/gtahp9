// Pitched roofs, worked out from the shape of the building: each wing has its own ridge, and
// where two meet they run into one another. Known shapes from a survey are used where we have them.
import { inPoly } from './util.js';
import { as, tri, quad, ribbon, shaded } from './mesh.js';
import { KIND } from './surfaces.js';

const NUDGE = 0.45;       // corners this close to being in line are taken to be
const OVER = 0.3;         // how far the eaves stick out
const MOST = 4;           // wings

const lines = list => list.sort((a, b) => a - b).reduce((out, v) => { if (!out.length || v - out.at(-1) > NUDGE) out.push(v); return out; }, []);

/**
 * The oblongs a building is made of, biggest first, measured along (a) and across (c) the way it
 * faces: { ux, uz, alo, ahi, lo, hi, open }. The ridge runs along. null if it isn't made of oblongs.
 * open: which ends run into the main roof.
 */
export function wingsOf(p, ux, uz) {
  const A = [], C = [];
  let area = 0, askew = 0, round = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    A.push(p[i] * ux + p[i + 1] * uz); C.push(p[i + 1] * ux - p[i] * uz);
    const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], len = Math.hypot(dx, dz);
    round += len;
    if (Math.min(Math.abs(dx * ux + dz * uz), Math.abs(dz * ux - dx * uz)) > Math.max(NUDGE, len * 0.2)) askew += len;
    area += (p[j] * p[i + 1] - p[i] * p[j + 1]) / 2;
  }
  if (askew > round * 0.15) return null;          // a bay window is let off
  const as = lines(A), cs = lines(C), n = as.length - 1, m = cs.length - 1;
  if (n < 1 || m < 1 || n * m > 400) return null;
  const cell = (i, j) => (as[i + 1] - as[i]) * (cs[j + 1] - cs[j]);
  const inside = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => {
    const a = (as[i] + as[i + 1]) / 2, c = (cs[j] + cs[j + 1]) / 2;
    return inPoly(p, a * ux - c * uz, a * uz + c * ux);
  }));
  let whole = 0;
  inside.forEach((col, i) => col.forEach((on, j) => { if (on) whole += cell(i, j); }));
  if (Math.abs(whole - Math.abs(area)) > Math.abs(area) * 0.1) return null;
  const covered = inside.map(col => col.map(() => false)), out = [];
  let left = whole;
  while (left > whole * 0.05 && out.length < MOST) {
    let best = null;
    for (let i0 = 0; i0 < n; i0++) for (let j0 = 0; j0 < m; j0++) {
      let j1 = m;
      for (let i1 = i0; i1 < n && inside[i1][j0]; i1++) {
        let j = j0;
        while (j < j1 && inside[i1][j]) j++;
        j1 = j;
        let fresh = 0;
        for (let i = i0; i <= i1; i++) for (let k = j0; k < j1; k++) if (!covered[i][k]) fresh += cell(i, k);
        const size = (as[i1 + 1] - as[i0]) * (cs[j1] - cs[j0]), score = fresh + size * 0.01;
        if (!best || score > best.score) best = { i0, i1, j0, j1, fresh, score };
      }
    }
    if (!best || best.fresh < 1) break;
    for (let i = best.i0; i <= best.i1; i++) for (let k = best.j0; k < best.j1; k++) covered[i][k] = true;
    left -= best.fresh;
    out.push({ a0: as[best.i0], a1: as[best.i1 + 1], c0: cs[best.j0], c1: cs[best.j1] });
  }
  if (left > whole * 0.08) return null;
  const main = out[0], midA = (main.a0 + main.a1) / 2, midC = (main.c0 + main.c1) / 2, alongMain = main.a1 - main.a0 >= main.c1 - main.c0;
  return out.map((w, i) => {
    const open = [false, false];
    let { a0, a1, c0, c1 } = w, along = a1 - a0 >= c1 - c0;
    // a wing stops at the main ridge instead of coming out of the other side
    if (i && alongMain && a0 >= main.a0 - 0.1 && a1 <= main.a1 + 0.1) {
      if (c0 < midC && c1 > main.c1 + 0.2) { c0 = midC; open[0] = true; along = false; } else if (c1 > midC && c0 < main.c0 - 0.2) { c1 = midC; open[1] = true; along = false; }
    } else if (i && !alongMain && c0 >= main.c0 - 0.1 && c1 <= main.c1 + 0.1) {
      if (a0 < midA && a1 > main.a1 + 0.2) { a0 = midA; open[0] = true; along = true; } else if (a1 > midA && a0 < main.a0 - 0.2) { a1 = midA; open[1] = true; along = true; }
    }
    return along ? { ux, uz, alo: a0, ahi: a1, lo: c0, hi: c1, open } : { ux: -uz, uz: ux, alo: c0, ahi: c1, lo: -a1, hi: -a0, open };
  });
}

/** Draws one wing's roof and its gable ends. look: { eaves, steep, most, hipped, roof, wall, wallKind, edge }. Gives back the height of its ridge. */
export function wingRoof(out, w, look) {
  const { eaves, roof, wall, edge } = look, half = (w.hi - w.lo) / 2, mid = (w.hi + w.lo) / 2, rise = Math.min(half * look.steep, look.most), top = eaves + rise;
  const at = (a, c, y) => [a * w.ux - c * w.uz, y, a * w.uz + c * w.ux];
  const drop = rise / half * OVER, low = eaves - drop, hip = look.hipped && w.ahi - w.alo > half * 2.3;
  const ends = [w.open[0] ? 0 : hip ? half : 0, w.open[1] ? 0 : hip ? half : 0];
  const r0 = w.alo + ends[0], r1 = w.ahi - ends[1], e0 = w.alo - (ends[0] ? OVER : 0), e1 = w.ahi + (ends[1] ? OVER : 0);
  as(KIND.tiles, () => {
    for (const s of [w.lo - OVER, w.hi + OVER]) quad(out.walls, at(e0, s, low), at(e1, s, low), at(r1, mid, top), at(r0, mid, top), roof);
    if (ends[0]) tri(out.walls, at(e0, w.lo - OVER, low), at(e0, w.hi + OVER, low), at(r0, mid, top), roof);
    if (ends[1]) tri(out.walls, at(e1, w.lo - OVER, low), at(e1, w.hi + OVER, low), at(r1, mid, top), roof);
  });
  [[w.alo, -1, 0], [w.ahi, 1, 1]].forEach(([a, way, k]) => {
    if (ends[k] || w.open[k]) return;
    as(look.wallKind, () => tri(out.walls, at(a, w.lo, eaves), at(a, w.hi, eaves), at(a, mid, top), wall));
    // boards up the edges of the gable
    for (const s of [w.lo - OVER, w.hi + OVER]) {
      quad(out.trim, at(a + way * 0.16, s, low - 0.2), at(a + way * 0.16, mid, top - 0.2), at(a + way * 0.16, mid, top + 0.04), at(a + way * 0.16, s, low + 0.04), edge);
      quad(out.trim, at(a, s, low + 0.04), at(a, mid, top + 0.04), at(a + way * 0.16, mid, top + 0.04), at(a + way * 0.16, s, low + 0.04), shaded(edge, 0.9));
    }
  });
  const ridge = [...at(r0, mid, 0), ...at(r1, mid, 0)].filter((_, i) => i % 3 !== 1);
  ribbon(out.trim, ridge, 0.36, top + 0.05, shaded(roof, 1.35), 0, false);
  return top;
}
