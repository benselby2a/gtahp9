// Bins, bollards, signs, post boxes and benches that break off when hit, and where the
// street lamps stand. The same places for everyone. No drawing here.
import { rng, SEED, inPoly } from './util.js';
import { roadAt, buildingAt, MAIN, insideMap, deckAt } from './world.js';

export const PROPS = { bin: 0.35, bollard: 0.18, sign: 0.15, post: 0.3, bench: 0.55, stop: 0.15 };
const FROM_MAP = { w: 'bin', p: 'post', b: 'bench', s: 'stop' };

export function addFurniture(world) {
  const random = rng(SEED + 8), list = world.props = [], lamps = world.lamps = [];
  const free = (x, y, gap = 1.5) => insideMap(world, x, y) && !roadAt(world, x, y, 0, 0.2) && !buildingAt(world, x, y)
    && !deckAt(world, x, y, 1) && !(world.bays || []).some(b => Math.abs(b.x - x) < 2.6 && Math.abs(b.y - y) < 2.6) && !list.some(p => Math.abs(p.x - x) < gap && Math.abs(p.y - y) < gap);
  const add = (type, x, y, a) => {
    if (!free(x, y)) return false;
    const r = PROPS[type], p = { kind: 'prop', type, x, y, a, r, lv: 0, id: 'f' + list.length };
    list.push(p);
    world.solids.add(p, x - r, y - r, x + r, y + r);
    return true;
  };
  for (const [k, x, y] of world.map.points) if (FROM_MAP[k]) add(FROM_MAP[k], x, y, random() * 6.3);

  for (const e of world.map.edges) {
    if (e.l || e.d || !(e.t === 'residential' || MAIN.has(e.t))) continue;
    let d = random() * 20;
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const ax = e.p[i], ay = e.p[i + 1], len = Math.hypot(e.p[i + 2] - ax, e.p[i + 3] - ay);
      const ux = (e.p[i + 2] - ax) / (len || 1), uy = (e.p[i + 3] - ay) / (len || 1), a = Math.atan2(uy, ux);
      for (; d < len; d += 17) {
        const side = random() < 0.5 ? 1 : -1, roll = random();
        const at = off => [ax + ux * d - uy * side * off, ay + uy * d + ux * side * off];
        if (roll < 0.22) add('bin', ...at(e.w / 2 + 1.5), a);
        else if (roll < 0.34 && MAIN.has(e.t)) for (let n = 0; n < 4; n++) add('bollard', ax + ux * (d + n * 1.8) - uy * side * (e.w / 2 + 0.6), ay + uy * (d + n * 1.8) + ux * side * (e.w / 2 + 0.6), a);
        else if (roll < 0.42) add('sign', ...at(e.w / 2 + 1.3), a);
        if (random() < 0.85) {
          const [x, y] = at(-(e.w / 2 + 2));
          if (free(x, y, 0.8) && !lamps.some(l => Math.abs(l.x - x) < 22 && Math.abs(l.y - y) < 22)) lamps.push({ x, y, a });
        }
      }
      d -= len;
    }
  }
  for (const a of world.map.areas) {
    if (a.k !== 'park_lot') continue;
    for (let i = 0; i < a.p.length; i += 6) {
      const x = a.p[i] + (random() - 0.5) * 2, y = a.p[i + 1] + (random() - 0.5) * 2;
      if (inPoly(a.p, x, y)) add('bollard', x, y, 0);
    }
  }
}
