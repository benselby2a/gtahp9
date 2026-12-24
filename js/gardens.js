// The plot in front of each house: how far it runs to the road, its drive, path and front hedge,
// and the ground that trees must keep off. The same for everyone. No drawing here.
import { Grid, rng, SEED, inPoly, nearSeg } from './util.js';
import { areaOf, frontWall, roadWalls, isShop, isVinny } from './frontage.js';
import { areaKind } from './buildingstyle.js';
import { DRIVE, PAVEMENT, buildingAt, roadAt, segment } from './world.js';

export const PLOT = {
  far: 38,                    // metres from the road, at most
  size: [35, 520],            // floor of a house, in square metres
  room: 9,                    // looked for either side, before next door
  margin: 5,                  // most garden either side of the house
  drive: 0.93, wide: 3.1, double: 5,
  gate: 1.5,                  // gap in the hedge for the path
  view: 46,                   // metres from the road within which a house wants no trees before it
  shop: 30,                   // the same for a shop or a pub, on any road
  tree: 0.8,                  // trees stay this far behind the front of the house
};
/** What runs along the front: how likely, and what it is made of. */
const FRONTS = [[0.45, 'hedge', 'box'], [0.65, 'fence', 'picket'], [0.88, 'fence', 'lowwall'], [1, null, null]];
const COTTAGE = [1, 'fence', 'picket'];      // in the Old Town
// houses along these keep clear views of the road
const HOMES = new Set(['residential', 'living_street', 'unclassified', 'tertiary', 'service']);
const NO_GARDEN = new Set(['bays', 'park_lot', 'com', 'water', 'pool', 'sport', 'pitch', 'paved', 'yard']);
const isHouse = b => !['o', 'g', 'c'].includes(b.k) && !b.q && !isShop(b) && !isVinny(b);

/** Works out world.plots and world.fronts, and puts up the hedges. */
export function addPlots(world) {
  const plots = world.plots = [], fronts = world.fronts = new Grid(32), hard = new Grid(32), feet = new Grid(16);
  const box = p => { const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const keepClear = p => fronts.add(p, ...box(p));
  for (const a of world.map.areas) if (NO_GARDEN.has(a.k)) hard.add(a, ...box(a.p));
  for (const e of world.map.edges) if (!DRIVE.has(e.t)) for (let i = 0; i + 3 < e.p.length; i += 2) {
    const s = { ax: e.p[i], ay: e.p[i + 1], bx: e.p[i + 2], by: e.p[i + 3], gap: (e.w || 2) / 2 + 0.6 };
    feet.add(s, Math.min(s.ax, s.bx) - 2, Math.min(s.ay, s.by) - 2, Math.max(s.ax, s.bx) + 2, Math.max(s.ay, s.by) + 2);
  }
  const footpath = (x, y) => [...feet.near(x, y, 0)].some(s => nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < s.gap);

  /** How far from x, y along n to the back of the pavement, or null if something is in the way. */
  const reach = (w, segs, u) => {
    let d = 0.3;
    for (let k = 0; k < 40 && d < PLOT.far + 8; k++) {
      const x = w.x + w.tx * u + w.nx * d, y = w.y + w.ty * u + w.ny * d;
      if (buildingAt(world, x, y)) return null;
      let left = Infinity;
      for (const s of segs) left = Math.min(left, nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d - s.w / 2 - (s.e.d ? 0.3 : PAVEMENT));
      if (left < 0.12) return d;
      d += Math.max(0.15, left);
    }
    return null;
  };
  /** Half the way to next door, or as much as there is up to PLOT.room. */
  const beside = (w, dir) => {
    for (let g = 0.6; g < PLOT.room * 2; g += 0.6) {
      const u = dir * (w.len / 2 + g), x = w.x + w.tx * u - w.nx * 1.5, y = w.y + w.ty * u - w.ny * 1.5;
      if (buildingAt(world, x, y)) return { gap: g / 2, next: true };
      if (roadAt(world, x, y, 0, 0.5)) return { gap: Math.max(0, g - 0.6), next: false };
    }
    return { gap: PLOT.room, next: false };
  };

  world.map.buildings.forEach((b, i) => {
    if (!isHouse(b)) return;
    const size = Math.abs(areaOf(b.p));
    if (size < PLOT.size[0]) return;
    const front = frontWall(world, b, 3, PLOT.far);
    if (!front?.seg || front.near > PLOT.far || !HOMES.has(front.seg.e.t)) return;
    const sides = [beside(front, -1), beside(front, 1)];
    // nothing taller than a hedge between any wall of the house and the road it looks on to
    for (const w of roadWalls(world, b, 3, 24)) {
      if (!w.seg || !HOMES.has(w.seg.e.t)) continue;
      const towards = (w.road.x - w.x) * w.nx + (w.road.y - w.y) * w.ny;
      const main = w.x === front.x && w.y === front.y;
      if (!main && (w.near > 24 || towards < w.near * 0.7)) continue;
      const l = -w.len / 2 - (main ? sides[0].gap : 0.5), r = w.len / 2 + (main ? sides[1].gap : 0.5), out = w.near + 5;
      keepClear([[l, -PLOT.tree], [r, -PLOT.tree], [r, out], [l, out]].flatMap(([u, d]) => [w.x + w.tx * u + w.nx * d, w.y + w.ty * u + w.ny * d]));
    }
    if (size > PLOT.size[1]) return;
    const segs = [...world.roads.near(front.x, front.y, PLOT.far)].filter(s => !s.lv), deep = reach(front, segs, 0);
    if (deep === null || deep < 1.6) return;
    const mx = front.x + front.nx * deep / 2, my = front.y + front.ny * deep / 2;
    for (const a of hard.near(mx, my, 0)) if (inPoly(a.p, mx, my)) return;
    const random = rng(SEED + 9001 + i), half = front.len / 2;
    const l = -half - Math.min(PLOT.margin, sides[0].gap), r = half + Math.min(PLOT.margin, sides[1].gap);
    // where the garden meets the pavement, sampled across so that it follows a bend
    const n = Math.max(2, Math.ceil((r - l) / 3)), edge = [];
    for (let k = 0; k <= n; k++) {
      const u = l + (r - l) * k / n, d = reach(front, segs, u);
      edge.push([u, d === null || Math.abs(d - deep) > 6 ? null : d]);
    }
    const good = edge.filter(e => e[1] !== null);
    if (good.length < 2) return;
    const plot = { i, w: front, edge: good, deep, half, l: good[0][0], r: good.at(-1)[0], made: !front.seg.e.d, drive: null, path: 0, pick: random(), seed: SEED + 9001 + i };
    // the drive goes beside the house if there is room, or else over one end of the garden
    const roll = random(), first = random() < 0.5 ? 0 : 1;
    if (roll < PLOT.drive && deep > 4.6) {
      for (const s of [first, 1 - first]) {
        const dir = s ? 1 : -1, room = Math.min(PLOT.margin, sides[s].gap), roomy = room > PLOT.wide + 0.3, wide = !roomy && front.len > 11 && random() < 0.6 ? PLOT.double : PLOT.wide;
        const u = roomy ? dir * (half + room - PLOT.wide / 2 - 0.15) : dir * (half - wide / 2 - 0.1 + Math.min(room, 1));
        if (Math.abs(u) - wide / 2 < 0.9 && front.len > 4.5) continue;
        const d = reach(front, segs, u), a = reach(front, segs, u - wide / 2), c = reach(front, segs, u + wide / 2);
        if ([d, a, c].includes(null) || Math.max(d, a, c) - Math.min(d, a, c) > 3) continue;
        plot.drive = { u, d, wide, back: roomy ? 4.5 : 0 };
        break;
      }
    }
    if (plot.drive && Math.abs(plot.drive.u) - plot.drive.wide / 2 < 0.8) plot.path = null;       // the drive leads to the door
    const deepest = Math.max(deep, ...good.map(e => e[1]));
    keepClear([[-half, -PLOT.tree], [half, -PLOT.tree], [half, deepest], [-half, deepest]].flatMap(([u, d]) => [front.x + front.tx * u + front.nx * d, front.y + front.ty * u + front.ny * d]));
    plots.push(plot);
    plot.sides = sides;
  });

  // hedges last, so that nobody's crosses next door's drive or path
  const ways = new Grid(16);
  const way = ({ w }, u, from, to, half) => {
    const s = { ax: w.x + w.tx * u + w.nx * from, ay: w.y + w.ty * u + w.ny * from, bx: w.x + w.tx * u + w.nx * to, by: w.y + w.ty * u + w.ny * to, half };
    ways.add(s, Math.min(s.ax, s.bx) - half, Math.min(s.ay, s.by) - half, Math.max(s.ax, s.bx) + half, Math.max(s.ay, s.by) + half);
  };
  for (const p of plots) {
    if (p.drive) way(p, p.drive.u, -p.drive.back, p.drive.d, p.drive.wide / 2 + 0.2);
    if (p.path !== null) way(p, 0, 0, p.deep, 0.65);
  }
  const inWay = (x, y) => [...ways.near(x, y, 0)].some(s => nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < s.half);
  for (const p of plots) { fence(p, p.sides); delete p.sides; }

  function fence(plot, sides) {
    const { w, edge, drive } = plot, [, kind, look] = areaKind(w.x, w.y) === 'old' ? COTTAGE : FRONTS.find(f => plot.pick < f[0]), at = (u, d) => [w.x + w.tx * u + w.nx * d, w.y + w.ty * u + w.ny * d];
    if (!kind) return;
    const gaps = [];
    if (drive) gaps.push([drive.u - drive.wide / 2 - 0.35, drive.u + drive.wide / 2 + 0.35]);
    if (plot.path !== null) gaps.push([plot.path - PLOT.gate / 2, plot.path + PLOT.gate / 2]);
    const put = (a, b) => {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      for (const k of [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1]) if (inWay(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)) return;
      for (const [x, y] of [a, b, [mx, my]]) if (roadAt(world, x, y, 0, 0.6) || buildingAt(world, x, y) || footpath(x, y) || !inPoly(world.bound, x, y)) return;
      segment(world, { kind, look, ax: a[0], ay: a[1], bx: b[0], by: b[1], lv: 0, id: 'g' + world.fences++ });
    };
    const out = u => {
      let k = 1;
      while (k < edge.length - 1 && edge[k][0] < u) k++;
      const [u0, d0] = edge[k - 1], [u1, d1] = edge[k];
      return d0 + (d1 - d0) * (u - u0) / (u1 - u0) - 0.55;
    };
    /** Whatever is left of [a, b] once the gaps are taken out, in pieces short enough to break one at a time. */
    const run = (a, b) => {
      for (const [g, h] of gaps) if (g < b && h > a) { if (g > a) run(a, g); if (h < b) run(h, b); return; }
      if (b - a < 0.7) return;
      const n = Math.ceil((b - a) / 3.2);
      for (let k = 0; k < n; k++) { const u = a + (b - a) * k / n, v = a + (b - a) * (k + 1) / n; put(at(u, out(u)), at(v, out(v))); }
    };
    run(plot.l + 0.1, plot.r - 0.1);
    // and between this garden and the next: only one of the two puts it up
    for (const [s, u] of [[0, plot.l + 0.1], [1, plot.r - 0.1]]) {
      if (!s && sides[0].next) continue;
      const far = out(u), n = Math.ceil((far - 0.3) / 3.2);
      if (far < 2.5 || gaps.some(([g, h]) => u > g && u < h)) continue;
      for (let k = 0; k < n; k++) put(at(u, 0.3 + (far - 0.3) * k / n), at(u, 0.3 + (far - 0.3) * (k + 1) / n));
    }
  }
}

const some = list => { for (const _ of list) return true; return false; };
/** Whether x, y is between a house and the road. */
export function inFront(world, x, y) {
  for (const p of world.fronts.near(x, y, 0)) if (inPoly(p, x, y)) return true;
  // houses at an angle, or side on, and shops: is there one straight behind, as seen from the road?
  if (!some(world.buildingGrid.near(x, y, PLOT.view))) return false;
  let d = PLOT.view, road = null, home = true;
  for (const s of world.roads.near(x, y, PLOT.view)) {
    if (s.lv) continue;
    const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
    if (n.d < d) { d = n.d; road = n; home = HOMES.has(s.e.t); }
  }
  if (!road || d < 0.1) return false;
  const ux = (x - road.x) / d, uy = (y - road.y) / d;
  for (let k = 1.5; k + d < PLOT.view; k += 1.5) {
    const b = buildingAt(world, x + ux * k, y + uy * k);
    if (b) return isShop(b) ? k + d < PLOT.shop : home && isHouse(b);
  }
  return false;
}

/** Places for trees that suit a house: down the sides, and across the back garden. */
export function* gardenTrees(world) {
  for (const { i, w, half, l, r } of world.plots) {
    const random = rng(SEED + 12007 + i), b = world.map.buildings[i];
    let back = 0;
    for (let k = 0; k < b.p.length; k += 2) back = Math.max(back, -((b.p[k] - w.x) * w.nx + (b.p[k + 1] - w.y) * w.ny));
    const at = (u, d, size) => [w.x + w.tx * u - w.nx * d, w.y + w.ty * u - w.ny * d, size];
    for (const u of [l + 0.4, r - 0.4]) if (Math.abs(u) - half > 1.9) yield at(u, 3 + random() * 4, 1.7 + random() * 0.9);
    for (let k = 0; k < 4; k++) yield at(l + (r - l) * (k + random()) / 4, back + 4.5 + random() * 11, 2 + random() * 1.7);
  }
}
