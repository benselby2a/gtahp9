// Street name plates: one at each end of a road, where it meets another. No drawing here.
import { nearSeg } from './util.js';
import { DRIVE, PAVEMENT, roadAt, buildingAt, insideMap } from './world.js';

const DRAWN = 1.8, APART = 0.9;      // how much bigger than life they are from above, and metres between two of them

/** [{ text, x, y, a, half }]: a is the way the plate faces: across its own road, which it stands along. */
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
      const wide = Math.max(...others.map(o => o.e.w)), half = 0.2 + name.length * 0.115;     // of the plate's length
      // the left-hand corner as you turn in, or the right, or a little further along
      spot: for (const back of [0.3, 3, 6].map(d => wide / 2 + PAVEMENT + half + d)) for (const side of [1, -1]) {
        const off = side * (arm.e.w / 2 + PAVEMENT - 0.15), x = arm.x + arm.ux * back + arm.uy * off, y = arm.y + arm.uy * back - arm.ux * off;
        const ends = [-half, 0, half].map(k => [x + arm.ux * k, y + arm.uy * k]);
        if (ends.some(q => roadAt(world, ...q, 0, 0.3) || buildingAt(world, ...q) || !insideMap(world, ...q))) continue;
        if (out.some(o => Math.hypot(o.x - x, o.y - y) < (o.text === name ? 14 : 2.4) || crosses(o, x, y, arm, half))) continue;
        out.push({ text: name, x, y, a: Math.atan2(arm.ux * side, -arm.uy * side), half });
        break spot;
      }
    }
  }
  return out;
}

/** Would a plate here, along this road, lie across that one? */
function crosses(o, x, y, along, half) {
  const ux = Math.sin(o.a) * o.half * DRAWN, uy = -Math.cos(o.a) * o.half * DRAWN;
  return [-1, -0.5, 0, 0.5, 1].some(k => nearSeg(x + along.ux * half * DRAWN * k, y + along.uy * half * DRAWN * k, o.x - ux, o.y - uy, o.x + ux, o.y + uy).d < APART);
}
