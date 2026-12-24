// Where a line on the road should run: exactly along the road from you to the next place you have
// to be, and on to the one after that. No drawing here.
import { route, buildingAt } from './world.js';
import { nearSeg } from './util.js';
import { questOf } from './modes.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const lengthOf = path => path.reduce((n, p, i) => i ? n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0);

/** The nearest bit of road: which one (e), the point on it, and that point's place in the road's own list. */
function onRoad(world, at) {
  for (const far of [15, 60, 260, 900]) {
    let best = null;
    for (const s of world.roads.near(at.x, at.y, far)) {
      const n = nearSeg(at.x, at.y, s.ax, s.ay, s.bx, s.by), d = n.d + (at.lv != null && s.lv !== at.lv ? 8 : 0);
      if (d < far && (!best || d < best.d) && world.connected.has(s.e.a)) best = { d, e: s.e, x: n.x, y: n.y };
    }
    if (!best) continue;
    const p = best.e.p;
    let least = Infinity;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const n = nearSeg(best.x, best.y, p[i], p[i + 1], p[i + 2], p[i + 3]);
      if (n.d < least) { least = n.d; best.i = i / 2; best.s = i / 2 + n.t; }
    }
    return best;
  }
  return null;
}

/** Along one road from a spot on it to its far end (or its near end). */
function toEnd(o, far) {
  const p = o.e.p, out = [[o.x, o.y]];
  if (far) for (let i = o.i + 1; i < p.length / 2; i++) out.push([p[i * 2], p[i * 2 + 1]]);
  else for (let i = o.i; i >= 0; i--) out.push([p[i * 2], p[i * 2 + 1]]);
  return out;
}

/** The shortest way by road between two spots, as [x, y] pairs that begin and end at the spots themselves. foot: one-way streets don't matter. */
export function roadLine(world, from, to, foot = false) {
  const a = onRoad(world, from), b = onRoad(world, to);
  if (!a || !b) return [];
  let best = null, least = Infinity;
  const offer = path => { const n = lengthOf(path); if (n < least) { least = n; best = path; } };
  if (a.e === b.e && (foot || !a.e.o || a.s <= b.s)) {
    const p = a.e.p, mid = [], up = a.s <= b.s;
    for (let i = Math.min(a.i, b.i) + 1; i <= Math.max(a.i, b.i); i++) mid.push([p[i * 2], p[i * 2 + 1]]);
    return [[a.x, a.y], ...(up ? mid : mid.reverse()), [b.x, b.y]];
  }
  // out by either end of your road and in by either end of theirs; a one-way street has only one of each
  for (const out of a.e.o && !foot ? [true] : [true, false]) for (const back of b.e.o && !foot ? [false] : [false, true]) {
    const way = route(world, out ? a.e.b : a.e.a, back ? b.e.b : b.e.a, foot);
    if (!way) continue;
    const mid = [];
    for (let i = 0; i < way.length; i += 2) mid.push([way[i], way[i + 1]]);
    offer([...toEnd(a, out), ...mid, ...toEnd(b, back).reverse()]);
  }
  return best || [];
}

const GATE = 160;        // metres: as far apart as gates ever are
const STRAY = 25;        // metres off the course before you are shown the way back to it
/** The spot on a course nearest to you between two distances along it: the later one, if it goes up a road and back. */
function along(course, at, from, to) {
  let gone = 0, best = null;
  for (let i = 1; i < course.length && gone <= to; i++) {
    const [ax, ay] = course[i - 1], [bx, by] = course[i], len = Math.hypot(bx - ax, by - ay), n = nearSeg(at.x, at.y, ax, ay, bx, by), s = gone + len * n.t;
    if (s >= from && s <= to && (!best || n.d < best.d + 0.01)) best = { d: n.d, s };
    gone += len;
  }
  return best;
}
/** A course between two distances along it. */
function cut(course, from, to) {
  const out = [];
  let gone = 0;
  for (let i = 1; i < course.length; i++) {
    const [ax, ay] = course[i - 1], [bx, by] = course[i], len = Math.hypot(bx - ax, by - ay), on = s => [ax + (bx - ax) * (s - gone) / len, ay + (by - ay) * (s - gone) / len];
    if (len && gone + len >= from) {
      if (!out.length) out.push(on(Math.max(from, gone)));
      if (gone + len >= to) return [...out, on(to)];
      out.push([bx, by]);
    }
    gone += len;
  }
  return [...out, course.at(-1)];
}

/** The lines to draw to the next stops: along the course, if there is one and you are on it, or else by road. */
export function legsTo(game, me, stops) {
  const course = questOf(game).step?.route, from = { x: me.x, y: me.y, lv: me.lv }, [next, after] = stops;
  const gates = course && stops.every(p => p.s != null), mine = gates && along(course, me, Math.max(0, next.s - GATE), next.s);
  const foot = !me.spec, legs = [mine && mine.d < STRAY ? cut(course, mine.s, next.s) : roadLine(game.world, from, next, foot)];
  if (after) legs.push(gates ? cut(course, next.s, after.s) : roadLine(game.world, next, after, foot));
  return legs;
}

/** The next place that the race, game or mission in hand wants you, and the one after: none, one or two. */
export function nextStops(game, me) {
  const quest = questOf(game), left = [...quest.targets()];
  if (!left.length || game.modes.on && game.modes.state.kind === 'cops') return [];
  const step = quest.step;
  if (step?.kind === 'path') {
    const at = game.modes.on ? game.modes.run.bits : game.story.state.bits;
    return step.points.slice(at, at + 2);
  }
  // with the croissant: back to your car, and then on
  const car = !game.modes.on && game.story.lesson.wayBack();
  if (car) return [car, left[0]];
  // in any order: the nearest, then the nearest to that
  const out = [];
  for (let at = me; left.length && out.length < 2; at = out.at(-1)) {
    left.sort((p, q) => dist(p, at) - dist(q, at));
    out.push(left.shift());
  }
  return out;
}

const LOOK = 90;         // metres: further than anybody goes before the line is worked out again
/** How far along a line the part still ahead of you begins: from where you are on it, clear of the car all round. */
export function aheadFrom(line, at, clear) {
  const here = along(line, at, 0, LOOK);
  if (!here || here.d > clear) return here ? here.s : 0;
  let gone = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], len = Math.hypot(bx - ax, by - ay);
    if (len && gone + len > here.s && Math.hypot(bx - at.x, by - at.y) > clear) {
      // where this stretch leaves the circle round you
      const ux = (bx - ax) / len, uy = (by - ay) / len, t = (at.x - ax) * ux + (at.y - ay) * uy, off = Math.hypot(ax + ux * t - at.x, ay + uy * t - at.y);
      return gone + Math.max(0, t + Math.sqrt(Math.max(0, clear * clear - off * off)));
    }
    gone += len;
  }
  return gone;
}

/** A line down the middle of the roads, moved over into the left-hand lane where the traffic drives. One-way streets have only the middle. */
export const inLane = (world, path) => beside(world, path, e => e.o ? 0 : Math.max(e.w / 4, 1.3), 6);

const KERB = 1.2;        // metres from the edge of the road to the middle of the pavement
/** The same line moved on to the pavement, on whichever side is less far to walk between the two spots. */
export function onPavement(world, path, from, to) {
  if (path.length < 2) return path;
  const [a, b] = [1, -1].map(side => {
    const line = beside(world, path, e => side * (e.w / 2 + KERB), 14).map(p => {
      // squeezed between a building and the road
      if (!buildingAt(world, ...p)) return p;
      const near = path.reduce((m, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(m[0] - p[0], m[1] - p[1]) ? q : m);
      for (const k of [0.9, 0.8, 0.7]) { const q = [near[0] + (p[0] - near[0]) * k, near[1] + (p[1] - near[1]) * k]; if (!buildingAt(world, ...q)) return q; }
      return p;
    });
    return { line, far: lengthOf([[from.x, from.y], ...line, [to.x, to.y]]) };
  });
  return a.far <= b.far ? a.line : b.line;
}

/** A line down the middle of the roads moved to its left by off(road) metres. reach: how far from a corner the two sides may meet. */
function beside(world, path, off, reach) {
  const segs = [];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i], len = Math.hypot(bx - ax, by - ay);
    if (len < 0.05) continue;
    const ux = (bx - ax) / len, uy = (by - ay) / len, mx = (ax + bx) / 2, my = (ay + by) / 2;
    let best = null, least = 4;
    for (const s of world.roads.near(mx, my, 4)) {
      const l = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1, d = nearSeg(mx, my, s.ax, s.ay, s.bx, s.by).d + (1 - Math.abs((s.bx - s.ax) * ux + (s.by - s.ay) * uy) / l) * 4;
      if (d < least) { least = d; best = s.e; }
    }
    segs.push({ a: [ax, ay], b: [bx, by], ux, uy, len, off: best ? off(best) : 0 });
  }
  if (!segs.length) return path;
  const out = [], over = ([x, y], s, by = s.off) => [x + s.uy * by, y - s.ux * by];
  out.push(over(segs[0].a, segs[0]));
  for (let i = 1; i < segs.length; i++) {
    const s = segs[i - 1], t = segs[i], cross = s.ux * t.uy - s.uy * t.ux, dot = s.ux * t.ux + s.uy * t.uy;
    if (dot > 0.94) { out.push(over(t.a, t, (s.off + t.off) / 2)); continue; }
    // where the two lanes cross, unless that is miles off or back past the end of either
    const p = over(t.a, s), q = over(t.a, t), k = Math.abs(cross) > 0.2 ? ((q[0] - p[0]) * t.uy - (q[1] - p[1]) * t.ux) / cross : NaN;
    const met = [p[0] + s.ux * k, p[1] + s.uy * k], from = (met[0] - q[0]) * t.ux + (met[1] - q[1]) * t.uy;
    if (Math.abs(k) < reach && -k < s.len && from < t.len) out.push(met); else out.push(p, q);
  }
  const last = segs.at(-1);
  out.push(over(last.b, last));
  return out;
}
