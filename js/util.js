// Small shared helpers: maths and the seeded random numbers every player agrees on.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const lerp = (a, b, t) => a + (b - a) * t;

export const SEED = 1269;     // the year the Charter Fair began

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Is the point inside the polygon given as a flat [x0,y0,x1,y1,...] list? */
export function inPoly(p, x, y) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  }
  return inside;
}

/** Nearest point on a segment: { d, t, x, y }. */
export function nearSeg(x, y, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? clamp(((x - ax) * dx + (y - ay) * dy) / len, 0, 1) : 0;
  const px = ax + dx * t, py = ay + dy * t;
  return { d: Math.hypot(x - px, y - py), t, x: px, y: py };
}

const NOTHING = [];
export class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  add(item, x0, y0, x1, y1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) {
        const k = i * 4096 + j;
        let list = this.map.get(k);
        if (!list) this.map.set(k, list = []);
        list.push(item);
      }
    }
  }
  /** Everything in the cells touching the box, each once: to go through, not to keep or change. */
  query(x0, y0, x1, y1) {
    const c = this.cell, i0 = Math.floor(x0 / c), j0 = Math.floor(y0 / c);
    // most often it is all in one cell, whose own list will do
    if (i0 === Math.floor(x1 / c) && j0 === Math.floor(y1 / c)) return this.map.get(i0 * 4096 + j0) || NOTHING;
    const out = new Set();
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) {
      for (let j = Math.floor(y0 / c); j <= Math.floor(y1 / c); j++) {
        for (const item of this.map.get(i * 4096 + j) || []) out.add(item);
      }
    }
    return out;
  }
  near(x, y, r) { return this.query(x - r, y - r, x + r, y + r); }
}
