// The trains through Beaconsfield. Where they are depends only on the shared clock. No drawing here.
import { nearSeg, wrap } from './util.js';

export const TRAIN = { every: 150, speed: 28, brake: 1.4, wait: 20, carriages: 4, long: 20, gap: 1, wide: 2.8 };
const TRACKS = { step: 20, reach: 16, ease: 3 };      // metres, metres, samples either side

export function createTrains(map) {
  const p = map.track || [], at = [0];
  for (let i = 2; i < p.length; i += 2) at.push(at[at.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  const length = at[at.length - 1] || 0;
  let station = length / 2;
  const s = map.pois?.station;
  if (s) {
    let best = Infinity;
    for (let i = 0; i + 1 < at.length; i++) {
      const n = nearSeg(s.x, s.y, p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3]);
      if (n.d < best) { best = n.d; station = at[i] + (at[i + 1] - at[i]) * n.t; }
    }
  }
  const bridges = (map.rails || []).filter(r => r.l);
  const onBridge = (x, y) => bridges.some(r => {
    for (let i = 0; i + 3 < r.p.length; i += 2) if (nearSeg(x, y, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]).d < 4) return true;
    return false;
  });

  /** 0 on the ground to 1 up on a bridge of its own, easing up and down either side. */
  const upAt = (x, y) => {
    let d = Infinity;
    for (const r of bridges) for (let i = 0; i + 3 < r.p.length; i += 2) d = Math.min(d, nearSeg(x, y, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]).d);
    return Math.max(0, Math.min(1, 1 - (d - TRAIN.long / 2) / TRAIN.long));
  };

  function point(d) {
    let i = 1;
    while (i < at.length - 1 && at[i] < d) i++;
    const k = (d - at[i - 1]) / ((at[i] - at[i - 1]) || 1);
    const ax = p[i * 2 - 2], ay = p[i * 2 - 1], bx = p[i * 2], by = p[i * 2 + 1];
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, a: Math.atan2(by - ay, bx - ax) };
  }

  // Trains keep left. The line above is the northern one, right for those going its way; the
  // others run on the southernmost track beside it, which at the station is the south platform.
  const beside = d => {
    const q = point(d), cos = Math.cos(q.a), sin = Math.sin(q.a);
    let far = null;
    for (const r of map.rails || []) for (let i = 0; !r.u && i + 3 < r.p.length; i += 2) {
      const ax = r.p[i] - q.x, ay = r.p[i + 1] - q.y, bx = r.p[i + 2] - q.x, by = r.p[i + 3] - q.y;
      const fa = ax * cos + ay * sin, fb = bx * cos + by * sin;
      if (fa * fb > 0 || fa === fb) continue;
      const k = fa / (fa - fb), south = (ay + (by - ay) * k) * cos - (ax + (bx - ax) * k) * sin;
      if (south > 1.5 && south < TRACKS.reach && south > (far || 0)) far = south;
    }
    return far;
  };
  const found = [];
  for (let d = 0; length && d < length + TRACKS.step; d += TRACKS.step) found.push(beside(Math.min(d, length)) ?? found[found.length - 1] ?? null);
  const first = found.find(o => o !== null) ?? 0, gaps = found.map(o => o ?? first);
  // eased, so that a carriage slides across where the tracks spread out
  const offsets = gaps.map((_, i) => { const near = gaps.slice(Math.max(0, i - TRACKS.ease), i + TRACKS.ease + 1); return near.reduce((a, b) => a + b, 0) / near.length; });

  /** The point d along the line, on the track for trains going that way. */
  function onTrack(d, dir) {
    const q = point(d);
    if (dir > 0) return q;
    const i = Math.min(Math.floor(d / TRACKS.step), offsets.length - 2), k = d / TRACKS.step - i;
    const south = offsets[i] + (offsets[i + 1] - offsets[i]) * k;
    return { x: q.x - Math.sin(q.a) * south, y: q.y + Math.cos(q.a) * south, a: q.a };
  }

  const ramp = TRAIN.speed / TRAIN.brake, run = TRAIN.speed * ramp / 2;
  /** How far the front has gone t seconds after setting off, stopping once at the station. */
  function travelled(t, stop) {
    const arrive = (stop - run) / TRAIN.speed + ramp;
    if (t < arrive - ramp) return { d: t * TRAIN.speed, v: TRAIN.speed };
    if (t < arrive) { const left = arrive - t; return { d: stop - TRAIN.brake * left * left / 2, v: TRAIN.brake * left }; }
    const off = t - arrive - TRAIN.wait;
    if (off < 0) return { d: stop, v: 0 };
    if (off < ramp) return { d: stop + TRAIN.brake * off * off / 2, v: TRAIN.brake * off };
    return { d: stop + run + (off - ramp) * TRAIN.speed, v: TRAIN.speed };
  }

  /** The carriages on the line at a moment: [{ x, y, a, v, head }]. */
  function carriages(clock) {
    const out = [];
    if (!length) return out;
    const step = TRAIN.long + TRAIN.gap, whole = TRAIN.carriages * step;
    const latest = Math.floor(clock / TRAIN.every);
    for (let n = latest - 2; n <= latest; n++) {
      const dir = n % 2 ? -1 : 1, t = clock - n * TRAIN.every;
      // the middle of the train stands at the station
      const stop = (dir > 0 ? station : length - station) + whole / 2;
      const { d, v } = travelled(t, stop);
      for (let i = 0; i < TRAIN.carriages; i++) {
        const along = d - i * step - TRAIN.long / 2;
        if (along < 0 || along > length) continue;
        const q = onTrack(dir > 0 ? along : length - along, dir);
        out.push({ x: q.x, y: q.y, up: upAt(q.x, q.y), a: dir > 0 ? q.a : wrap(q.a + Math.PI), v, head: i === 0, key: n * 10 + i });
      }
    }
    return out;
  }

  /** Trains flatten anything on the line: cars are flung off and people jump clear. */
  function hit(list, cars, person, events) {
    for (const t of list) {
      const cos = Math.cos(t.a), sin = Math.sin(t.a);
      const check = (o, long, wide) => {
        const dx = o.x - t.x, dy = o.y - t.y;
        if (Math.abs(dx) > 16 || Math.abs(dy) > 16 || o.lv) return null;
        const f = dx * cos + dy * sin, side = -dx * sin + dy * cos;
        const out = TRAIN.wide / 2 + wide - Math.abs(side);
        if (Math.abs(f) > TRAIN.long / 2 + long || out <= 0 || onBridge(o.x, o.y)) return null;
        const way = side < 0 ? -1 : 1;
        return { nx: -sin * way, ny: cos * way, out };
      };
      for (const c of cars) {
        if (c.off || c.remote) continue;
        const k = check(c, c.spec.len / 2, c.spec.wid / 2);
        if (!k) continue;
        c.x += k.nx * (k.out + 0.3); c.y += k.ny * (k.out + 0.3);
        if (t.v > 1) {
          c.vx = cos * t.v * 0.6 + k.nx * 9; c.vy = sin * t.v * 0.6 + k.ny * 9; c.w = 3;
          c.rail = false;
          events.push({ type: 'crash', speed: t.v, x: c.x, y: c.y, car: c });
        }
      }
      const k = person && check(person, 0.4, 0.4);
      if (k) { person.x += k.nx * (k.out + 0.5); person.y += k.ny * (k.out + 0.5); }
    }
  }

  return { length, station, point, onTrack, carriages, hit };
}
