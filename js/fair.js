// The Charter Fair: every seventh game day, on open ground in the Old Town, with dodgems.
// Two cars are for the computer and two are for you. No drawing here.
import { createCar } from './vehicles.js';
import { DAY } from './daynight.js';
import { roadAt, buildingAt, insideMap } from './world.js';
import { nearSeg, wrap } from './util.js';

export const FAIR = { every: 7, r: 11 };
export const fairDay = clock => Math.floor(clock / DAY.seconds) % FAIR.every === 0;

/** A clear round patch near the church: no road, building, wall or tree. */
function ground(world) {
  const church = world.map.pois.church;
  const clear = (x, y, r) => {
    if (!insideMap(world, x, y) || roadAt(world, x, y, 0, r)) return false;
    for (let a = 0; a < 6.28; a += 0.4) {
      for (const d of [r, r * 0.55]) if (buildingAt(world, x + Math.cos(a) * d, y + Math.sin(a) * d)) return false;
    }
    for (const s of world.solids.near(x, y, r + 1)) {
      const d = s.r !== undefined ? Math.hypot(x - s.x, y - s.y) - s.r : nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d;
      if (d < r) return false;
    }
    return true;
  };
  for (const r of [FAIR.r + 1, FAIR.r - 2, 7]) {
    for (let d = 10; d < 320; d += 4) {
      for (let a = 0; a < 6.28; a += 3 / d) {
        const x = church.x + Math.cos(a) * d, y = church.y + Math.sin(a) * d;
        if (clear(x, y, r)) return { x, y, r: r - 1 };
      }
    }
  }
  return { x: church.x, y: church.y, r: 7 };
}

export function createFair(world, cars) {
  const at = ground(world);
  const dodgems = [0, 1, 2, 3].map(i => {
    const a = i / 4 * Math.PI * 2;
    const c = createCar('dodgem', at.x + Math.cos(a) * at.r * 0.5, at.y + Math.sin(a) * at.r * 0.5, a + 2, i);
    c.off = true;
    cars.push(c);
    return c;
  });
  const fair = { at, dodgems, on: false, force: false, step };

  function step(game, dt) {
    fair.on = fair.force || fairDay(game.clock);
    dodgems.forEach((c, i) => {
      if (!fair.on && game.car === c) return;      // let them finish their go
      c.off = !fair.on;
      if (c.off) return;
      // the last two drive themselves unless somebody else has them
      if (i >= 2) {
        if (!c.driver && !c.remote) c.driver = 'fair';
        if (c.driver === 'fair') {
          const t = game.time * (i === 2 ? 0.7 : -0.9) + i;
          const want = Math.atan2(at.y + Math.sin(t) * at.r * 0.6 - c.y, at.x + Math.cos(t) * at.r * 0.6 - c.x);
          c.control = { throttle: 0.6, steer: Math.max(-1, Math.min(1, wrap(want - c.a) * 2)) };
        }
      }
      // bounce off the rail
      const dx = c.x - at.x, dy = c.y - at.y, d = Math.hypot(dx, dy), max = at.r - 1;
      if (d > max && !c.remote) {
        const nx = dx / d, ny = dy / d, out = c.vx * nx + c.vy * ny;
        c.x = at.x + nx * max; c.y = at.y + ny * max;
        if (out > 0) { c.vx -= nx * out * 1.6; c.vy -= ny * out * 1.6; }
      }
    });
  }
  return fair;
}
