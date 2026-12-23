// Which way buildings face: their walls, and the roads those look on to. No drawing here.
import { nearSeg } from './util.js';
import { footing } from './hills.js';

export const isVinny = b => b.n === 'Vinny & Ted' || b.s?.[0] === 'Vinny & Ted';

/** Has shops along it. The police station is only named once the town is up, so it never counts. */
export const isShop = b => !!b.s && !b.police;

export function areaOf(p) {
  let a = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
  return a / 2;
}

/** The middle of each wall long enough, the one that best faces a road first. */
export function roadWalls(world, b, shortest = 3, reach = 20) {
  const walls = [], { at } = footing(b.p);
  const out = areaOf(b.p) > 0 ? 1 : -1;
  for (let k = 0, j = b.p.length - 2; k < b.p.length; j = k, k += 2) {
    const len = Math.hypot(b.p[k] - b.p[j], b.p[k + 1] - b.p[j + 1]);
    if (len < shortest) continue;
    const x = (b.p[k] + b.p[j]) / 2, y = (b.p[k + 1] + b.p[j + 1]) / 2;
    let near = 40, road = null, seg = null;
    for (const s of world.roads.near(x, y, reach)) {
      const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
      // a shop shows its face to the street, not to the alley beside it
      const d = n.d + (isShop(b) && (!s.e.n || s.e.t === 'service') ? 14 : 0);
      if (d < near && !s.lv) { near = d; road = n; seg = s; }
    }
    if (road && isShop(b) && (road.x - x) * out * (b.p[k + 1] - b.p[j + 1]) - (road.y - y) * out * (b.p[k] - b.p[j]) < 0.35 * len * near) near += 16;
    const score = near - Math.min(len, 12) * 0.5;
    const tx = (b.p[k] - b.p[j]) / len, ty = (b.p[k + 1] - b.p[j + 1]) / len;
    walls.push({ at, score, x, y, tx, ty, nx: out * ty, ny: -out * tx, len, near, road, seg });
  }
  return walls.sort((a, c) => a.score - c.score);
}
/** The middle of the wall that faces the nearest road, or null. */
export const frontWall = (world, b, shortest = 3) => roadWalls(world, b, shortest)[0] || null;

