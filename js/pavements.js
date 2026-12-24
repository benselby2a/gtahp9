// Where people can walk: a line along each side of the streets, plus the footpaths, cut
// wherever a building, wall or school is in the way. The same on every device, so a path can
// be named by its number. No drawing here.
import { nearSeg, inPoly, Grid } from './util.js';
import { besideClutter } from './clutter.js';
import { roadAt, buildingAt, insideMap, MAIN } from './world.js';

const STREETS = new Set([...MAIN, 'unclassified', 'residential', 'living_street']);
const FOOT = new Set(['footway', 'path']);
const STEP = 3, OFF = 1.2, JOIN = 14, QUIET = 30;

/** Returns true near a school or nursery: nobody walks, sits or honks there. */
export function quietZones(world) {
  const grid = new Grid(64);
  for (const o of [...world.map.buildings, ...world.map.areas]) {
    if (!o.q) continue;
    const xs = o.p.filter((_, i) => !(i % 2)), ys = o.p.filter((_, i) => i % 2);
    const box = [Math.min(...xs) - QUIET, Math.min(...ys) - QUIET, Math.max(...xs) + QUIET, Math.max(...ys) + QUIET];
    grid.add(box, ...box);
  }
  return (x, y) => [...grid.near(x, y, 0)].some(b => x > b[0] && y > b[1] && x < b[2] && y < b[3]);
}

const side = (ax, ay, bx, by, x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
/** Is there a wall or fence between the two points? */
export function walled(world, ax, ay, bx, by) {
  for (const s of world.solids.query(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by))) {
    if (s.kind !== 'wall' && s.kind !== 'fence') continue;
    if (side(ax, ay, bx, by, s.ax, s.ay) * side(ax, ay, bx, by, s.bx, s.by) < 0
      && side(s.ax, s.ay, s.bx, s.by, ax, ay) * side(s.ax, s.ay, s.bx, s.by, bx, by) < 0) return true;
  }
  return false;
}

export function createPavements(world) {
  const quiet = quietZones(world), paths = [];

  function addLine(points, onFoot, main) {
    let run = [], at = [];
    const end = () => {
      if (run.length > 2 && at[at.length - 1] >= 6) paths.push({ p: run, at, len: at[at.length - 1], main, next: [[], []] });
      run = []; at = [];
    };
    for (const point of points) {
      const [x, y] = besideClutter(world, ...point);      // round any tables
      const bad = !insideMap(world, x, y) || quiet(x, y) || buildingAt(world, x, y) || (!onFoot && roadAt(world, x, y, 0, -0.2));
      if (bad) { end(); continue; }
      const n = run.length;
      if (n && walled(world, run[n - 2], run[n - 1], x, y)) end();
      at.push(run.length ? at[at.length - 1] + Math.hypot(x - run[run.length - 2], y - run[run.length - 1]) : 0);
      run.push(x, y);
    }
    end();
  }

  for (const e of world.map.edges) {
    if (e.l || e.d || !(STREETS.has(e.t) || FOOT.has(e.t))) continue;
    const onFoot = FOOT.has(e.t);
    for (const s of onFoot ? [0] : [1, -1]) {
      const line = [];
      for (let i = 0; i + 3 < e.p.length; i += 2) {
        const ax = e.p[i], ay = e.p[i + 1], dx = e.p[i + 2] - ax, dy = e.p[i + 3] - ay, len = Math.hypot(dx, dy) || 1;
        const off = s * (e.w / 2 + OFF), nx = -dy / len * off, ny = dx / len * off, n = Math.max(1, Math.ceil(len / STEP));
        for (let k = i ? 1 : 0; k <= n; k++) line.push([ax + dx * k / n + nx, ay + dy * k / n + ny]);
      }
      addLine(line, onFoot, MAIN.has(e.t));
    }
  }

  // which paths carry on from each end of each path
  const ends = new Grid(32);
  paths.forEach((path, i) => {
    for (const end of [0, 1]) {
      const k = end ? path.p.length - 2 : 0, o = { i, end, x: path.p[k], y: path.p[k + 1] };
      ends.add(o, o.x, o.y, o.x, o.y);
      (path.ends ||= [])[end] = o;
    }
  });
  paths.forEach((path, i) => {
    for (const end of [0, 1]) {
      const a = path.ends[end];
      for (const b of ends.near(a.x, a.y, JOIN)) {
        if (b.i === i || Math.hypot(b.x - a.x, b.y - a.y) > JOIN) continue;
        if (buildingAt(world, (a.x + b.x) / 2, (a.y + b.y) / 2) || walled(world, a.x, a.y, b.x, b.y)) continue;
        path.next[end].push(b);
      }
    }
  });

  /** The point a distance along a path: { x, y, ux, uy }. */
  function pose(i, s) {
    const { p, at } = paths[i];
    let k = 1;
    while (k < at.length - 1 && at[k] < s) k++;
    const ax = p[2 * k - 2], ay = p[2 * k - 1], bx = p[2 * k], by = p[2 * k + 1], len = at[k] - at[k - 1] || 1;
    const t = Math.max(0, Math.min(1, (s - at[k - 1]) / len));
    return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, ux: (bx - ax) / len, uy: (by - ay) / len };
  }

  /** How far along a path is nearest to a point. */
  function nearest(i, x, y) {
    const { p, at } = paths[i];
    let best = 0, bestD = Infinity;
    for (let k = 1; k < at.length; k++) {
      const n = nearSeg(x, y, p[2 * k - 2], p[2 * k - 1], p[2 * k], p[2 * k + 1]);
      if (n.d < bestD) { bestD = n.d; best = at[k - 1] + (at[k] - at[k - 1]) * n.t; }
    }
    return best;
  }

  // grass where a dog might be let off
  const open = world.map.areas.filter(a => (a.k === 'park' || a.k === 'wood' || a.k === 'meadow') && !a.q);
  const openAt = (x, y) => !quiet(x, y) && !buildingAt(world, x, y) && !roadAt(world, x, y, 0, 3) && insideMap(world, x, y) && open.some(a => inPoly(a.p, x, y));

  return { paths, pose, nearest, quiet, open, openAt };
}
