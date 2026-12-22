// Drives an emergency vehicle: along the roads towards a spot, straight at it once close,
// backing off when stuck and, as a last resort, hopping forward where nobody is looking.
import { route, buildingAt, MAIN, DRIVE } from './world.js';
import { wrap, clamp, nearSeg } from './util.js';
import { inSight } from './wanted.js';

export const PILOT = { replan: 2, direct: 30, stuck: 1.2, back: 1.1, lost: 9 };

const nodeCache = new WeakMap();
/** The road junction nearest a spot, among those that lead everywhere. */
export function nearestNode(world, x, y) {
  let list = nodeCache.get(world);
  if (!list) {
    const main = new Set();
    for (const e of world.map.edges) if (DRIVE.has(e.t) && e.t !== 'service' && e.t !== 'track' && !e.l) { main.add(e.a); main.add(e.b); }
    list = [...main].filter(n => world.connected.has(n));
    nodeCache.set(world, list);
  }
  let best = list[0], bestD = Infinity;
  for (const n of list) {
    const [nx, ny] = world.map.nodes[n], d = (nx - x) ** 2 + (ny - y) ** 2;
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

/** The nearest spot on an ordinary road: { x, y, a }. */
export function onRoadNear(world, x, y) {
  for (const far of [30, 90, 260, 900]) {
    let best = null;
    for (const s of world.roads.near(x, y, far)) {
      if (s.lv || s.e.t === 'track' || (s.e.t === 'service' && !MAIN.has(s.e.t) && far < 260)) continue;
      const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
      if (!best || n.d < best.d) best = { d: n.d, x: s.ax + (s.bx - s.ax) * n.t, y: s.ay + (s.by - s.ay) * n.t, a: Math.atan2(s.by - s.ay, s.bx - s.ax) };
    }
    if (best) return best;
  }
  return { x, y, a: 0 };
}

/** The road from one spot to another, as [x, y] pairs. */
export function roadPath(world, ax, ay, bx, by) {
  const p = route(world, nearestNode(world, ax, ay), nearestNode(world, bx, by)) || [];
  const out = [];
  for (let i = 0; i < p.length; i += 2) out.push([p[i], p[i + 1]]);
  return out;
}

const pilotOf = c => c.pilot || (c.pilot = { path: [], i: 0, age: 99, stuck: 0, back: 0, lost: 0, from: [c.x, c.y], tx: 0, ty: 0 });
export const forget = c => { c.pilot = null; };

/**
 * One step of driving. goal: { x, y, stop (metres short to halt), top (m/s), ram }.
 * Sets car.control and returns how far there is still to go.
 */
export function steerTo(world, car, goal, dt, watchers = []) {
  const P = pilotOf(car), far = Math.hypot(goal.x - car.x, goal.y - car.y);
  const speed = Math.hypot(car.vx, car.vy);
  if (!goal.ram && far < (goal.stop ?? 6)) {
    car.control = { handbrake: true };
    P.lost = P.stuck = 0;
    return far;
  }
  P.age += dt;
  const direct = far < PILOT.direct && inSight(world, car.x, car.y, goal.x, goal.y, PILOT.direct);
  let tx = goal.x, ty = goal.y;
  if (!direct) {
    if (P.age > PILOT.replan && (Math.hypot(goal.x - P.tx, goal.y - P.ty) > 12 || P.age > 8 || !P.path.length)) {
      P.path = roadPath(world, car.x, car.y, goal.x, goal.y);
      P.age = 0; P.tx = goal.x; P.ty = goal.y; P.i = 0;
      // don't go back to a junction already behind us
      while (P.i < P.path.length - 1 && Math.hypot(P.path[P.i + 1][0] - car.x, P.path[P.i + 1][1] - car.y)
        < Math.hypot(P.path[P.i + 1][0] - P.path[P.i][0], P.path[P.i + 1][1] - P.path[P.i][1]) + 4) P.i++;
    }
    const look = 6 + speed * 0.5;
    while (P.i < P.path.length - 1 && Math.hypot(P.path[P.i][0] - car.x, P.path[P.i][1] - car.y) < look) P.i++;
    if (P.path[P.i] && !(P.i === P.path.length - 1 && Math.hypot(P.path[P.i][0] - car.x, P.path[P.i][1] - car.y) < look)) [tx, ty] = P.path[P.i];
  }
  const aim = Math.atan2(ty - car.y, tx - car.x), turn = Math.abs(wrap(aim - car.a));
  let top = (goal.top ?? 17) * clamp(1 - turn / 2.2, 0.28, 1);
  if (!goal.ram) top = Math.min(top, 3 + Math.sqrt(Math.max(0, far - (goal.stop ?? 6))) * 3.5);
  // ease off for the corner after next
  const after = P.path[P.i + 1];
  if (!direct && after && Math.hypot(tx - car.x, ty - car.y) < speed * 1.2) {
    const bend = Math.abs(wrap(Math.atan2(after[1] - ty, after[0] - tx) - aim));
    top = Math.min(top, Math.max(5, (goal.top ?? 17) * (1 - bend / 2)));
  }
  car.control = { throttle: speed < top ? 1 : speed > top + 3 ? -1 : 0, aim };

  if (P.back > 0) {
    P.back -= dt;
    car.control = { throttle: -1, steer: wrap(aim - car.a) > 0 ? -1 : 1 };
  } else if (speed < 1 && (P.stuck += dt) > PILOT.stuck) { P.back = PILOT.back; P.stuck = 0; }
  else if (speed > 3) P.stuck = 0;

  // getting nowhere at all: hop along the road, out of anybody's sight if we can
  if (Math.hypot(car.x - P.from[0], car.y - P.from[1]) > 10) { P.from = [car.x, car.y]; P.lost = 0; } else P.lost += dt;
  if (P.lost > PILOT.lost) {
    const unseen = watchers.every(w => Math.hypot(w.x - car.x, w.y - car.y) > 40);
    if (unseen || P.lost > PILOT.lost * 2) hop(world, car, goal, watchers);
  }
  return far;
}

function hop(world, car, goal, watchers) {
  const path = roadPath(world, car.x, car.y, goal.x, goal.y);
  const clear = ([x, y]) => !buildingAt(world, x, y) && watchers.every(w => Math.hypot(w.x - x, w.y - y) > 25)
    && Math.hypot(x - car.x, y - car.y) > 12 && Math.hypot(x - goal.x, y - goal.y) < Math.hypot(car.x - goal.x, car.y - goal.y);
  const i = path.findIndex(clear);
  const spot = i >= 0 ? { x: path[i][0], y: path[i][1] } : onRoadNear(world, goal.x, goal.y);
  const next = path[i + 1];
  const a = next ? Math.atan2(next[1] - spot.y, next[0] - spot.x) : Math.atan2(goal.y - spot.y, goal.x - spot.x);
  Object.assign(car, { x: spot.x, y: spot.y, px: spot.x, py: spot.y, a, pa: a, vx: 0, vy: 0, w: 0, lv: 0, safe: { x: spot.x, y: spot.y, a } });
  car.pilot = null;
}
