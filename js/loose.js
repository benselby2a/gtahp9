// What spills out of a delivery van: it rolls, bounces and gets pushed about. Each device
// works this out for itself, so nothing here needs to agree with anybody.
import { nearSeg } from './util.js';
import { speedOf } from './vehicles.js';

export const LIMIT = 40;
export const LOADS = {
  waitrose:   { r: 0.22, items: ['avocado', 'quinoa'] },
  sainsburys: { r: 0.2,  items: ['orange'] },
  dobbies:    { r: 0.34, items: ['gnome', 'compost'] },
  greggs:     { r: 0.2,  items: ['roll'] },
  friar:      { r: 0.24, items: ['fish', 'chips'] },
  vinny:      { r: 0.42, items: ['barrel'] },
};
const FRICTION = 1.6, BOUNCE = 0.5;

export function createLoose(random = Math.random) {
  const list = [];
  let next = 0;

  /** Throw a van's load out of its back doors. */
  function spill(van, business, count = 12) {
    const load = LOADS[business], cos = Math.cos(van.a), sin = Math.sin(van.a), back = van.spec.len / 2 + 0.5;
    for (let i = 0; i < count; i++) {
      const side = (random() - 0.5) * 2.4, out = random() * 1.5;
      list.push({ id: ++next, type: load.items[i % load.items.length], r: load.r, lv: van.lv,
        x: van.x - cos * (back + out) - sin * side, y: van.y - sin * (back + out) + cos * side,
        vx: van.vx * 0.4 - cos * (2 + random() * 6) - sin * side * 3, vy: van.vy * 0.4 - sin * (2 + random() * 6) + cos * side * 3,
        a: random() * 6.3, roll: 0, age: 0 });
    }
    list.splice(0, Math.max(0, list.length - LIMIT));
  }

  function step(world, cars, dt) {
    for (const o of list) {
      o.age += dt;
      const speed = Math.hypot(o.vx, o.vy);
      const slow = speed > 0 ? Math.max(0, speed - FRICTION * dt) / speed : 0;
      o.vx *= slow; o.vy *= slow;
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.roll += speed * dt / o.r;
      if (speed > 0.3) o.a = Math.atan2(o.vy, o.vx);
      for (const c of cars) {
        if (c.lv !== o.lv || Math.abs(c.x - o.x) > 7 || Math.abs(c.y - o.y) > 7) continue;
        const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2 + o.r, w = c.spec.wid / 2 + o.r;
        const f = (o.x - c.x) * cos + (o.y - c.y) * sin, s = -(o.x - c.x) * sin + (o.y - c.y) * cos;
        if (Math.abs(f) >= l || Math.abs(s) >= w) continue;
        const end = l - Math.abs(f) < w - Math.abs(s);
        const df = end ? Math.sign(f) * (l - Math.abs(f)) : 0, ds = end ? 0 : Math.sign(s) * (w - Math.abs(s));
        const px = cos * df - sin * ds, py = sin * df + cos * ds, d = Math.hypot(px, py) || 1;
        o.x += px; o.y += py;
        const kick = 1 + speedOf(c) * 0.5;
        o.vx = c.vx * 1.1 + px / d * kick; o.vy = c.vy * 1.1 + py / d * kick;
      }
      for (const s of world.solids.near(o.x, o.y, o.r)) {
        if (s.r !== undefined || s.kind === 'hedge' || (s.id !== undefined && world.broken.has(s.id))) continue;
        if (s.lv !== null && s.lv !== o.lv) continue;
        const n = nearSeg(o.x, o.y, s.ax, s.ay, s.bx, s.by);
        if (n.d >= o.r || !n.d) continue;
        const nx = (o.x - n.x) / n.d, ny = (o.y - n.y) / n.d, vn = o.vx * nx + o.vy * ny;
        o.x += nx * (o.r - n.d); o.y += ny * (o.r - n.d);
        if (vn < 0) { o.vx -= (1 + BOUNCE) * vn * nx; o.vy -= (1 + BOUNCE) * vn * ny; }
      }
    }
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
        if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue;
        const d = Math.hypot(dx, dy) || 0.01;
        if (d >= min) continue;
        const push = (min - d) / 2, nx = dx / d, ny = dy / d, hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        if (hit > 0) { a.vx -= nx * hit * 0.8; a.vy -= ny * hit * 0.8; b.vx += nx * hit * 0.8; b.vy += ny * hit * 0.8; }
      }
    }
    // cleared away after a while
    while (list.length && list[0].age > 60) list.shift();
  }

  return { list, spill, step };
}
