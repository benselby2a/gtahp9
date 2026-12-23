// Street name plates: one at each end of a road, where it meets another. No drawing here.
import { DRIVE, PAVEMENT, roadAt, buildingAt, insideMap } from './world.js';

/** [{ text, x, y, a }]: a is the way the plate faces, towards the junction. */
export function namePlates(world) {
  const nodes = new Map(), out = [];
  for (const e of world.map.edges) {
    if (!DRIVE.has(e.t) || e.l || e.d) continue;
    const p = e.p, n = p.length;
    for (const [node, x, y, x1, y1] of [[e.a, p[0], p[1], p[2], p[3]], [e.b, p[n - 2], p[n - 1], p[n - 4], p[n - 3]]]) {
      const len = Math.hypot(x1 - x, y1 - y) || 1;
      if (!nodes.has(node)) nodes.set(node, []);
      nodes.get(node).push({ e, x, y, ux: (x1 - x) / len, uy: (y1 - y) / len });
    }
  }
  for (const arms of nodes.values()) {
    for (const arm of arms) {
      const name = arm.e.n, others = arms.filter(o => o.e.n !== name && o.e.t !== 'service');
      if (!name || arm.e.t === 'motorway' || !others.length || arms.filter(o => o.e.n === name).length > 1) continue;
      const wide = Math.max(...others.map(o => o.e.w));
      // the left-hand corner as you turn in, or the right, or a little further along
      spot: for (const back of [wide / 2 + PAVEMENT + 0.5, wide / 2 + PAVEMENT + 3, wide / 2 + PAVEMENT + 6]) for (const side of [1, -1]) {
        const off = side * (arm.e.w / 2 + PAVEMENT - 0.15), x = arm.x + arm.ux * back + arm.uy * off, y = arm.y + arm.uy * back - arm.ux * off;
        const ends = [-0.9, 0, 0.9].map(k => [x - arm.uy * k, y + arm.ux * k]);
        if (ends.some(q => roadAt(world, ...q, 0, 0.3) || buildingAt(world, ...q) || !insideMap(world, ...q))) continue;
        if (out.some(o => Math.hypot(o.x - x, o.y - y) < (o.text === name ? 14 : 2.4))) continue;
        out.push({ text: name, x, y, a: Math.atan2(-arm.uy, -arm.ux) });
        break spot;
      }
    }
  }
  return out;
}
