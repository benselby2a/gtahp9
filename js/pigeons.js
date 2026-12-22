// Pigeons pecking about on the pavements. They take off when anything comes near and drift
// back once it is quiet. Each device does its own. No drawing here.
import { rng, SEED } from './util.js';

export const PIGEONS = { flocks: 90, car: 11, walker: 3.5, flight: 2.6, away: 20, clear: 18 };

export function createPigeons(paths, pose, start) {
  const random = rng(SEED + 19), flocks = [];
  const near = paths.map((_, i) => i).filter(i => Math.hypot(paths[i].p[0] - start.x, paths[i].p[1] - start.y) < 130);
  for (let tries = 0; flocks.length < PIGEONS.flocks && tries < 2000 && paths.length; tries++) {
    // the first few where you will meet them
    const i = flocks.length < 6 && near.length ? near[Math.floor(random() * near.length)] : Math.floor(random() * paths.length);
    const at = pose(i, random() * paths[i].len);
    if (flocks.some(f => Math.hypot(f.x - at.x, f.y - at.y) < 25) || Math.hypot(at.x - start.x, at.y - start.y) < 14) continue;
    const birds = Array.from({ length: 4 + Math.floor(random() * 5) }, () => ({
      dx: (random() - 0.5) * 2.6, dy: (random() - 0.5) * 2.6, a: random() * 6.3, phase: random() * 6.3, fly: 0, speed: 4 + random() * 4, lift: 2 + random() * 2.5,
    }));
    flocks.push({ x: at.x, y: at.y, state: 'sitting', t: 0, birds });
  }

  /** movers: [{ x, y, car, speed }] */
  function step(movers, dt) {
    for (const f of flocks) {
      f.t += dt;
      if (f.state === 'flying') { if (f.t > PIGEONS.flight) { f.state = 'gone'; f.t = 0; } continue; }
      const far = f.state === 'gone' ? PIGEONS.clear : 0;
      const scare = movers.find(m => Math.abs(m.x - f.x) < 30 && Math.abs(m.y - f.y) < 30
        && Math.hypot(m.x - f.x, m.y - f.y) < (far || (m.car ? PIGEONS.car : PIGEONS.walker)) && (far || m.speed > 0.8));
      if (f.state === 'gone') { if (f.t > PIGEONS.away && !scare) { f.state = 'sitting'; f.t = 0; } continue; }
      if (!scare) continue;
      f.state = 'flying'; f.t = 0;
      for (const b of f.birds) b.fly = Math.atan2(f.y + b.dy - scare.y, f.x + b.dx - scare.x) + (random() - 0.5) * 1.4;
    }
  }

  return { flocks, step };
}
