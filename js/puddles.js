// Puddles along the kerbs, in the same places for everyone, and who has just driven through
// one. No drawing here.
import { rng, SEED, Grid } from './util.js';
import { roadAt, insideMap, MAIN } from './world.js';

export const PUDDLE = { apart: 70, fast: 5, again: 0.45 };

export function createPuddles(world) {
  const random = rng(SEED + 17), list = [], grid = new Grid(16);
  for (const e of world.map.edges) {
    if (e.l || e.d || !(e.t === 'residential' || MAIN.has(e.t))) continue;
    let d = random() * PUDDLE.apart;
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const ax = e.p[i], ay = e.p[i + 1], len = Math.hypot(e.p[i + 2] - ax, e.p[i + 3] - ay) || 1;
      const ux = (e.p[i + 2] - ax) / len, uy = (e.p[i + 3] - ay) / len;
      for (; d < len; d += PUDDLE.apart * (0.5 + random())) {
        const side = random() < 0.5 ? 1 : -1, r = 0.9 + random() * 0.6, off = side * (e.w / 2 - r * 0.7);
        const x = ax + ux * d - uy * off, y = ay + uy * d + ux * off;
        if (!insideMap(world, x, y) || !roadAt(world, x, y)) continue;
        const p = { x, y, r, a: Math.atan2(uy, ux) };
        list.push(p);
        grid.add(p, x - r, y - r, x + r, y + r);
      }
      d -= len;
    }
  }
  const last = new WeakMap();

  /** Adds a 'splash' for each car going through water fast enough. */
  function step(cars, time, events) {
    for (const c of cars) {
      if (c.off || c.lv || Math.hypot(c.vx, c.vy) < PUDDLE.fast || time - (last.get(c) ?? -9) < PUDDLE.again) continue;
      const cos = Math.cos(c.a), sin = Math.sin(c.a), side = c.spec.wid * 0.42;
      // either side's wheels
      for (const s of [side, -side]) {
        const x = c.x - sin * s, y = c.y + cos * s;
        const hit = [...grid.near(x, y, 0.1)].find(p => Math.hypot(p.x - x, p.y - y) < p.r);
        if (!hit) continue;
        last.set(c, time);
        events.push({ type: 'splash', x: hit.x, y: hit.y, vx: c.vx, vy: c.vy, car: c });
        break;
      }
    }
  }

  return { list, step };
}
