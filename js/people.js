// Walking and running. No drawing here.
import { clamp, wrap, nearSeg } from './util.js';
import { clutterNear } from './clutter.js';
import { levelFor, buildingAt, insideMap } from './world.js';

export const WALK = {
  speed: 4, sprint: 7.4, radius: 0.4, hedge: 0.35,
  // how hard your feet bite, as a share of the difference made up each second
  start: 20, turn: 26, stop: 24, skid: 11,      // skid: pulling up from a run
  gather: 0.35,                                  // seconds for a run to get into its stride
};

export function createPerson(x, y) {
  return { x, y, a: Math.PI / 2, lv: 0, vx: 0, vy: 0, px: x, py: y, pa: Math.PI / 2, stride: 0 };
}

/** control: { mx, my (-1..1, screen directions), sprint } */
export function stepPerson(world, p, control, cars, dt) {
  p.px = p.x; p.py = p.y; p.pa = p.a;
  let mx = control.mx || 0, my = control.my || 0;
  const len = Math.hypot(mx, my);
  if (len > 1) { mx /= len; my /= len; }
  const going = Math.hypot(p.vx, p.vy), back = going > 0.5 && len > 0.1 && (p.vx * mx + p.vy * my) < 0;
  p.run = control.sprint && len > 0.1 ? Math.min(1, (p.run || 0) + dt / WALK.gather) : 0;
  const max = (WALK.speed + (WALK.sprint - WALK.speed) * p.run) * (p.pace || 1);
  const k = Math.min(1, (len < 0.1 ? (going > 5 ? WALK.skid : WALK.stop) : back ? WALK.turn : WALK.start) * dt);
  p.vx += (mx * max - p.vx) * k;
  p.vy += (my * max - p.vy) * k;
  if (len < 0.1 && going < 0.12) p.vx = p.vy = 0;
  if (len > 0.1) p.a = wrap(Math.atan2(my, mx));
  let slow = 1;
  for (const s of world.solids.near(p.x, p.y, 1)) {
    if (s.kind === 'hedge' && !world.broken.has(s.id) && nearSeg(p.x, p.y, s.ax, s.ay, s.bx, s.by).d < 0.6) slow = WALK.hedge;
  }
  p.stride += Math.hypot(p.vx, p.vy) * slow * dt;
  p.x += p.vx * slow * dt; p.y += p.vy * slow * dt;
  for (let n = 0; n < 2; n++) pushOut(world, p, cars);
  p.lv = levelFor(world, p.lv, p.x, p.y, p.a, false);
  if (p.lv === 0 && (buildingAt(world, p.x, p.y) || !insideMap(world, p.x, p.y))) { p.x = p.px; p.y = p.py; }
}

export function pushOut(world, p, cars) {
  const R = WALK.radius;
  for (const list of [world.solids.near(p.x, p.y, R + 0.5), clutterNear(world, p.x, p.y, R + 0.5)]) for (const s of list) {
    if (s.lv !== null && s.lv !== p.lv) continue;
    if (s.kind === 'hedge' || (s.id !== undefined && world.broken.has(s.id))) continue;
    if (s.r !== undefined) {
      const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy), min = R + s.r;
      if (d < min && d > 0) { p.x += dx / d * (min - d); p.y += dy / d * (min - d); }
      continue;
    }
    const n = nearSeg(p.x, p.y, s.ax, s.ay, s.bx, s.by);
    if (s.oneSided) {
      const out = (p.x - n.x) * s.nx + (p.y - n.y) * s.ny;
      if (n.d < R && n.t > 0 && n.t < 1) { p.x += s.nx * (R - out); p.y += s.ny * (R - out); continue; }
    }
    if (n.d < R && n.d > 0) { p.x += (p.x - n.x) / n.d * (R - n.d); p.y += (p.y - n.y) / n.d * (R - n.d); }
  }
  for (const c of cars) {
    const reach = c.spec.len / 2 + 2;
    if (c.lv !== p.lv || Math.abs(c.x - p.x) > reach || Math.abs(c.y - p.y) > reach) continue;
    const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2 + R, w = c.spec.wid / 2 + R;
    const f = (p.x - c.x) * cos + (p.y - c.y) * sin, s = -(p.x - c.x) * sin + (p.y - c.y) * cos;
    if (Math.abs(f) >= l || Math.abs(s) >= w) continue;
    // nobody gets flattened: you are nudged out of the nearest side
    let df = 0, ds = 0;
    if (l - Math.abs(f) < w - Math.abs(s)) df = (Math.sign(f) || 1) * clamp(l - Math.abs(f), 0, 1);
    else ds = (Math.sign(s) || 1) * clamp(w - Math.abs(s), 0, 1);
    p.x += cos * df - sin * ds; p.y += sin * df + cos * ds;
  }
}
