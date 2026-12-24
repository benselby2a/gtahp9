// How cars drive and crash. Arcade physics: quick, forgiving, easy to drift. No drawing here.
import { climb } from './hills.js';
import { clamp, wrap } from './util.js';
import { levelFor, surfaceAt, buildingAt, insideMap, SAPLING } from './world.js';

// The one table to tune. Speeds in metres a second, mass in tonnes.
export const TYPES = {
  hatch: { len: 4.0, wid: 1.8, mass: 1.1, accel: 10, top: 32, reverse: 9, brake: 22, grip: 8, slide: 1.6, turn: 2.3, offroad: 0.55 },
  suv:   { len: 4.7, wid: 2.0, mass: 2.2, accel: 8,  top: 29, reverse: 8, brake: 19, grip: 9, slide: 2.2, turn: 1.9, offroad: 0.85 },
  sport: { len: 4.3, wid: 1.9, mass: 1.3, accel: 15, top: 44, reverse: 9, brake: 27, grip: 6, slide: 1.2, turn: 2.5, offroad: 0.4 },
  van:   { len: 5.2, wid: 2.1, mass: 2.6, accel: 6.5, top: 27, reverse: 7, brake: 14, grip: 8, slide: 2.0, turn: 1.75, offroad: 0.55 },
  taxi:     { len: 4.6, wid: 1.9, mass: 1.5, accel: 9,  top: 30, reverse: 8, brake: 21, grip: 8, slide: 1.8, turn: 2.25, offroad: 0.55 },
  delivery: { len: 5.2, wid: 2.1, mass: 2.6, accel: 6.5, top: 27, reverse: 7, brake: 14, grip: 8, slide: 2.0, turn: 1.75, offroad: 0.55 },
  bus:      { len: 10,  wid: 2.5, mass: 9,   accel: 3.5, top: 20, reverse: 5, brake: 11, grip: 9, slide: 2.5, turn: 1.3, offroad: 0.4 },
  float:    { len: 3.9, wid: 1.9, mass: 2.4, accel: 3,  top: 6.7, reverse: 3, brake: 12, grip: 9, slide: 3,   turn: 2.25, offroad: 0.5 },
  // emergency vehicles
  police:    { len: 4.7, wid: 2.0, mass: 1.8, accel: 11,  top: 33, reverse: 9, brake: 24, grip: 9, slide: 1.8, turn: 2.3, offroad: 0.6 },
  watch:     { len: 4.7, wid: 2.0, mass: 2.2, accel: 8,   top: 28, reverse: 8, brake: 19, grip: 9, slide: 2.2, turn: 2.0, offroad: 0.85 },
  ambulance: { len: 5.6, wid: 2.2, mass: 3.0, accel: 8,   top: 29, reverse: 7, brake: 18, grip: 9, slide: 2.2, turn: 2.0, offroad: 0.55 },
  fire:      { len: 7.6, wid: 2.5, mass: 8,   accel: 5.5, top: 24, reverse: 6, brake: 15, grip: 9, slide: 2.5, turn: 1.7, offroad: 0.5 },
  // the fair's: small, springy and never dented
  dodgem:   { len: 2.0, wid: 1.4, mass: 0.5, accel: 7,  top: 8,   reverse: 4, brake: 14, grip: 7, slide: 2,   turn: 3.0, offroad: 1, toy: true },
  tractor:  { len: 4.2, wid: 2.3, mass: 3.2, accel: 4,  top: 11,  reverse: 5, brake: 14, grip: 9, slide: 3,   turn: 2.0, offroad: 1 },
};
export const CRASH = {
  wallBounce: 0.08, carBounce: 0.25, wallFriction: 0.22, carFriction: 0.3, inertia: 1.6,
  bang: 7,                                   // closing speed that counts as a crash
  hedge: 0.6, fence: 0.75, sapling: 0.72,    // share of speed kept when smashing through
  prop: 0.85,
  breakSpeed: 3,
};
// what a player gets that the computer doesn't, to make steering easier
export const HANDLING = {
  grip: 2.2, turn: 0.95,      // times the car's own
  tight: 0.35, slow: 5, brisk: 14,      // and this much more again up to `slow` m/s, less and less until `brisk`: for corners and parking
  fade: 0.45,                 // share of the steering gone at top speed (0.35 for the computer)
  answer: 22,                 // how fast the wheels follow your hands (9 for the computer)
  bite: 4,                    // m/s for full steering (7 for the computer)
  coast: 5,                   // m/s² it slows by when you let go, with easy controls (1.5 without)
  bend: 13, scrub: 9,         // and above this speed, how hard a sharp bend slows it
  weight: 9,                  // m/s per second that a sheer drop would give: how much hills help and hinder
};

const STEP = 0.3;              // furthest anything moves between collision checks

export function createCar(type, x, y, a, colour = 0) {
  return { type, spec: TYPES[type], x, y, a, vx: 0, vy: 0, w: 0, lv: 0, colour, driver: null, surface: 'road',
    px: x, py: y, pa: a, safe: { x, y, a } };
}

export const speedOf = c => Math.hypot(c.vx, c.vy);
export const forwardSpeed = c => c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a);
const moving = c => !c.remote && !c.rail && (c.driver || Math.abs(c.vx) > 0.01 || Math.abs(c.vy) > 0.01 || Math.abs(c.w) > 0.01);

export function corners(c, grow = 0) {
  const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2 + grow, w = c.spec.wid / 2 + grow;
  return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([f, s]) => [c.x + cos * f - sin * s, c.y + sin * f + cos * s]);
}

/**
 * Engine, brakes, steering and tyres for one step.
 * control: { throttle -1..1, steer -1..1, handbrake, aim: heading to point at, or null }
 */
function drive(world, c, control, dt) {
  const s = c.spec, cos = Math.cos(c.a), sin = Math.sin(c.a);
  let f = c.vx * cos + c.vy * sin, side = -c.vx * sin + c.vy * cos;
  const surface = surfaceAt(world, c.x, c.y, c.lv);
  if (c.driver && (surface === 'road') !== (c.surface === 'road') && Math.abs(f) > 6) {
    f *= 0.96;
    c.jolt = 1;                                 // over the kerb
  }
  c.surface = surface;
  const soft = surface === 'grass', load = c.burden || 1, top = s.top * load * (soft ? s.offroad : 1);
  const t = control.throttle || 0;
  if (t > 0) {
    if (f < -0.5) f = Math.min(0, f + s.brake * t * dt);
    else if (f < top) f += s.accel * load * t * (1 - 0.6 * clamp(f / top, 0, 1) ** 2) * dt;
  } else if (t < 0) {
    if (f > 0.5) f = Math.max(0, f + s.brake * t * dt);
    else if (f > -s.reverse) f += s.accel * 0.7 * t * dt;
  }
  if (c.driver === 'player' && !c.lv && !world.map.flat) f -= HANDLING.weight * climb(c.x, c.y, c.a) * dt;
  if (!t) f -= Math.sign(f) * Math.min(Math.abs(f), (c.driver ? control.easy ? HANDLING.coast : 1.5 : 7) * dt);   // parked cars have the brake on
  f *= 1 - (soft ? 0.6 * (1 - s.offroad) : 0.02) * dt;
  if (f > top) f = Math.max(top, f - 12 * dt);
  if (control.easy && f > HANDLING.bend) f = Math.max(HANDLING.bend, f - HANDLING.scrub * clamp(Math.abs(control.steer || 0) * 2 - 1, 0, 1) * (1 + s.accel / 10) * dt);
  if (control.handbrake) f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt);

  const mine = c.driver === 'player';
  const grip = control.handbrake ? s.slide : c.driver ? s.grip * (soft ? 0.6 : 1) * (mine ? HANDLING.grip : 1) : 4;
  side *= Math.exp(-grip * dt);

  let steer = control.steer || 0;
  if (control.aim != null) {
    const off = wrap(control.aim - c.a);
    steer = clamp(off * 2.5, -1, 1) * (f < -0.5 ? -1 : 1);
  }
  const bite = clamp(f / (mine ? HANDLING.bite : 7), -1, 1) * (1 - (mine ? HANDLING.fade : 0.35) * clamp(Math.abs(f) / s.top, 0, 1));
  const want = c.driver ? steer * s.turn * bite * (control.handbrake ? 1.35 : 1) * (mine ? HANDLING.turn * (1 + HANDLING.tight * clamp((HANDLING.brisk - Math.abs(f)) / (HANDLING.brisk - HANDLING.slow), 0, 1)) : 1) : 0;
  c.w += (want - c.w) * (1 - Math.exp(-(c.driver ? (control.handbrake ? 6 : mine ? HANDLING.answer : 9) : 3) * dt));

  c.vx = cos * f - sin * side;
  c.vy = sin * f + cos * side;
  if (!c.driver && Math.hypot(c.vx, c.vy) < 0.15) { c.vx = c.vy = 0; if (Math.abs(c.w) < 0.1) c.w = 0; }
}

/**
 * Advance every car by dt. controls(car) gives the driver's input.
 * events collects { type: 'crash' | 'smash' | 'alarm', ... } for sound and effects.
 */
export function stepCars(world, cars, controls, dt, events = []) {
  const active = [];
  let fastest = 0;
  for (const c of cars) {
    c.px = c.x; c.py = c.y; c.pa = c.a;
    if (!moving(c)) continue;
    drive(world, c, (!c.wreck && c.driver && controls(c)) || {}, dt);
    fastest = Math.max(fastest, speedOf(c) + Math.abs(c.w) * c.spec.len / 2);
    active.push(c);
  }
  const steps = Math.max(1, Math.ceil(fastest * 2 * dt / STEP)), h = dt / steps;
  const order = new Map(cars.map((c, i) => [c, i])), busy = new Set(active);
  // another player's car can knock traffic off its line, though we don't move theirs
  const visitors = cars.filter(c => c.remote && c.driver === 'peer');
  for (let i = 0; i < steps; i++) {
    for (const c of active) { c.x += c.vx * h; c.y += c.vy * h; c.a = wrap(c.a + c.w * h); }
    for (const c of active) {
      for (const o of cars) {
        if (o === c || o.lv !== c.lv || (busy.has(o) && order.get(o) < order.get(c))) continue;
        if (!near(c, o)) continue;
        // another player's car: only move our own, they work out theirs
        if (o.remote) {
          const { x, y, vx, vy, w } = o;
          if (hitCar(c, o, events)) c.bumped = true;
          Object.assign(o, { x, y, vx, vy, w });
          continue;
        }
        const wasStill = !busy.has(o);
        if (!hitCar(c, o, events)) continue;
        c.bumped = o.bumped = true;
        if (wasStill) {
          o.rail = false;
          busy.add(o); active.push(o);
          if (!o.driver) events.push({ type: 'alarm', car: o });
        }
      }
    }
    for (const o of visitors) {
      for (const c of cars) {
        if (!c.rail || c.remote || c.lv !== o.lv || !near(o, c)) continue;
        const { x, y, vx, vy, w } = o;
        if (hitCar(c, o, events)) { c.bumped = true; c.rail = false; busy.add(c); active.push(c); }
        Object.assign(o, { x, y, vx, vy, w });
      }
    }
    for (const c of active) for (let n = 0; n < 2; n++) if (!hitSolids(world, c, events)) break;
  }
  for (const c of active) {
    c.lv = levelFor(world, c.lv, c.x, c.y, c.a, true);
    // last resort: never leave a car inside a building or off the map
    if (c.lv === 0 && (buildingAt(world, c.x, c.y) || !insideMap(world, c.x, c.y))) {
      c.x = c.safe.x; c.y = c.safe.y; c.a = c.safe.a; c.vx = c.vy = c.w = 0; c.rescued = (c.rescued || 0) + 1;
    } else { c.safe.x = c.x; c.safe.y = c.y; c.safe.a = c.a; }
  }
  return events;
}

const near = (a, b) => {
  const r = (a.spec.len + b.spec.len) / 2 + 1;
  return Math.abs(a.x - b.x) < r && Math.abs(a.y - b.y) < r;
};

const inertia = c => c.spec.mass * (c.spec.len ** 2 + c.spec.wid ** 2) / 12 * CRASH.inertia;

// ---------------------------------------------------------------- walls, hedges, trees
function hitSolids(world, c, events) {
  let hit = false;
  const r = c.spec.len / 2 + 0.3;
  for (const s of world.solids.near(c.x, c.y, r)) {
    if (s.lv !== null && s.lv !== c.lv) continue;
    if (s.id !== undefined && world.broken.has(s.id)) continue;
    const contact = s.r !== undefined ? circleContact(c, s.x, s.y, s.r) : segmentContact(c, s);
    if (!contact) continue;
    const breakable = s.kind === 'hedge' || s.kind === 'fence' || s.kind === 'prop' || (s.kind === 'tree' && s.r < SAPLING);
    if (breakable && speedOf(c) > CRASH.breakSpeed) {
      world.broken.add(s.id);
      const keep = s.kind === 'tree' ? CRASH.sapling : CRASH[s.kind];
      const heavy = clamp(1.1 / c.spec.mass, 0.4, 1);      // vans barely notice
      const k = 1 - (1 - keep) * heavy;
      c.vx *= k; c.vy *= k;
      events.push({ type: 'smash', solid: s, x: contact.x, y: contact.y, car: c, vx: c.vx, vy: c.vy });
      continue;
    }
    push(c, contact, events);
    hit = true;
  }
  return hit;
}

/** How to get a car out of a wall: { nx, ny, depth, x, y } or null. */
export function segmentContact(c, s) {
  const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2, w = c.spec.wid / 2;
  let best = null;
  const dx = (s.bx - s.ax) / s.len, dy = (s.by - s.ay) / s.len;
  const axes = [[s.nx ?? dy, s.ny ?? -dx, s.oneSided], [cos, sin], [-sin, cos]];
  for (const [ax, ay, outward] of axes) {
    const centre = c.x * ax + c.y * ay, ext = l * Math.abs(cos * ax + sin * ay) + w * Math.abs(-sin * ax + cos * ay);
    const p = s.ax * ax + s.ay * ay, q = s.bx * ax + s.by * ay, lo = Math.min(p, q), hi = Math.max(p, q);
    const up = hi - (centre - ext), down = (centre + ext) - lo;
    if (up <= 0 || down <= 0) return null;
    // a building wall only ever pushes out
    let sign = up < down ? 1 : -1, depth = Math.min(up, down);
    if (outward) { sign = 1; depth = up; }
    if (!best || depth < best.depth) best = { nx: ax * sign, ny: ay * sign, depth };
  }
  // contact point: the corners furthest into the wall
  const pts = corners(c);
  let deepest = Infinity;
  for (const [x, y] of pts) deepest = Math.min(deepest, x * best.nx + y * best.ny);
  const touching = pts.filter(([x, y]) => x * best.nx + y * best.ny < deepest + 0.15);
  let x = touching.reduce((t, p) => t + p[0], 0) / touching.length, y = touching.reduce((t, p) => t + p[1], 0) / touching.length;
  // if the wall's end is poking into the side of the car, that is where it touches
  for (const [ex, ey] of [[s.ax, s.ay], [s.bx, s.by]]) {
    const f = (ex - c.x) * cos + (ey - c.y) * sin, side = -(ex - c.x) * sin + (ey - c.y) * cos;
    if (Math.abs(f) < l && Math.abs(side) < w) { x = ex; y = ey; }
  }
  best.x = x; best.y = y;
  return best;
}

function circleContact(c, x, y, r) {
  const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2, w = c.spec.wid / 2;
  const f = (x - c.x) * cos + (y - c.y) * sin, s = -(x - c.x) * sin + (y - c.y) * cos;
  const cf = clamp(f, -l, l), cs = clamp(s, -w, w);
  let df = f - cf, ds = s - cs, d = Math.hypot(df, ds);
  if (d >= r) return null;
  let depth = r - d;
  if (d < 1e-6) {
    if (l - Math.abs(f) < w - Math.abs(s)) { df = Math.sign(f) || 1; ds = 0; depth = r + l - Math.abs(f); }
    else { df = 0; ds = Math.sign(s) || 1; depth = r + w - Math.abs(s); }
    d = 1;
  }
  return { nx: -(cos * df - sin * ds) / d, ny: -(sin * df + cos * ds) / d, depth,
    x: c.x + cos * cf - sin * cs, y: c.y + sin * cf + cos * cs };
}

function push(c, k, events) {
  c.x += k.nx * (k.depth + 0.001); c.y += k.ny * (k.depth + 0.001);
  const rx = k.x - c.x, ry = k.y - c.y, m = c.spec.mass, I = inertia(c);
  const vx = c.vx - c.w * ry, vy = c.vy + c.w * rx;
  const vn = vx * k.nx + vy * k.ny;
  if (vn >= 0) return;
  const rn = rx * k.ny - ry * k.nx;
  const j = -(1 + CRASH.wallBounce) * vn / (1 / m + rn * rn / I);
  const tx = -k.ny, ty = k.nx, rt = rx * ty - ry * tx;
  const jt = clamp(-(vx * tx + vy * ty) / (1 / m + rt * rt / I), -CRASH.wallFriction * j, CRASH.wallFriction * j);
  impulse(c, rx, ry, k.nx * j + tx * jt, k.ny * j + ty * jt);
  if (-vn > CRASH.bang) events.push({ type: 'crash', speed: -vn, x: k.x, y: k.y, car: c });
}

function impulse(c, rx, ry, jx, jy) {
  c.vx += jx / c.spec.mass; c.vy += jy / c.spec.mass;
  c.w += (rx * jy - ry * jx) / inertia(c);
}

// ---------------------------------------------------------------- car against car
/** Do two cars (anything with x, y, a and spec) overlap by more than the slack? */
export function overlaps(a, b, slack = 0) {
  const pa = corners(a, -slack), pb = corners(b);
  for (const car of [a, b]) {
    for (const [ax, ay] of [[Math.cos(car.a), Math.sin(car.a)], [-Math.sin(car.a), Math.cos(car.a)]]) {
      const A = pa.map(([x, y]) => x * ax + y * ay), B = pb.map(([x, y]) => x * ax + y * ay);
      if (Math.max(...B) <= Math.min(...A) || Math.max(...A) <= Math.min(...B)) return false;
    }
  }
  return true;
}

function hitCar(a, b, events) {
  const pa = corners(a), pb = corners(b);
  let depth = Infinity, nx = 0, ny = 0;
  for (const car of [a, b]) {
    for (const [ax, ay] of [[Math.cos(car.a), Math.sin(car.a)], [-Math.sin(car.a), Math.cos(car.a)]]) {
      const A = pa.map(([x, y]) => x * ax + y * ay), B = pb.map(([x, y]) => x * ax + y * ay);
      const up = Math.max(...B) - Math.min(...A), down = Math.max(...A) - Math.min(...B);
      if (up <= 0 || down <= 0) return false;
      const d = Math.min(up, down);
      if (d < depth) { depth = d; const s = up < down ? 1 : -1; nx = ax * s; ny = ay * s; }    // pushes a away from b
    }
  }
  const inside = (p, car) => {
    const cos = Math.cos(car.a), sin = Math.sin(car.a);
    const f = (p[0] - car.x) * cos + (p[1] - car.y) * sin, s = -(p[0] - car.x) * sin + (p[1] - car.y) * cos;
    return Math.abs(f) <= car.spec.len / 2 + 0.05 && Math.abs(s) <= car.spec.wid / 2 + 0.05;
  };
  const touching = [...pa.filter(p => inside(p, b)), ...pb.filter(p => inside(p, a))];
  const px = touching.length ? touching.reduce((t, p) => t + p[0], 0) / touching.length : (a.x + b.x) / 2;
  const py = touching.length ? touching.reduce((t, p) => t + p[1], 0) / touching.length : (a.y + b.y) / 2;
  const ma = a.spec.mass, mb = b.spec.mass, share = mb / (ma + mb);
  a.x += nx * depth * share; a.y += ny * depth * share;
  b.x -= nx * depth * (1 - share); b.y -= ny * depth * (1 - share);
  const rax = px - a.x, ray = py - a.y, rbx = px - b.x, rby = py - b.y;
  const vx = (a.vx - a.w * ray) - (b.vx - b.w * rby), vy = (a.vy + a.w * rax) - (b.vy + b.w * rbx);
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    const k = (rx, ry, ux, uy, car) => (rx * uy - ry * ux) ** 2 / inertia(car);
    const j = -(1 + CRASH.carBounce) * vn / (1 / ma + 1 / mb + k(rax, ray, nx, ny, a) + k(rbx, rby, nx, ny, b));
    const tx = -ny, ty = nx;
    const jt = clamp(-(vx * tx + vy * ty) / (1 / ma + 1 / mb + k(rax, ray, tx, ty, a) + k(rbx, rby, tx, ty, b)), -CRASH.carFriction * j, CRASH.carFriction * j);
    impulse(a, rax, ray, nx * j + tx * jt, ny * j + ty * jt);
    impulse(b, rbx, rby, -(nx * j + tx * jt), -(ny * j + ty * jt));
    if (-vn > CRASH.bang) events.push({ type: 'crash', speed: -vn, x: px, y: py, car: a, other: b });
  }
  return true;
}
