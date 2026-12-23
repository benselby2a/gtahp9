// Car parks: a proper space at every place there is room for one, along both sides of the lanes
// the map has through them, and the cars left in them. The same for everyone. No drawing here.
import { inPoly, Grid, rng, SEED } from './util.js';
import { roadAt, buildingAt } from './world.js';
import { createCar, segmentContact } from './vehicles.js';

export const BAY = {
  wide: 2.5, long: 4.9,      // metres: a British space
  lane: 6,                   // between rows, where the map has no lanes
  off: 0.35,                 // from the edge of the lane
  least: 150,                // square metres of car park worth marking out
  each: 9, cars: 110,         // cars left in one car park at most, and in all of them
  badly: 14,                 // 4x4s across two, as is traditional
};

const size = p => {
  let s = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) s += (p[j] * p[i + 1] - p[i] * p[j + 1]) / 2;
  return Math.abs(s);
};
/** A corner of a space: u across it, v from its open end inwards, both from its middle. */
export const corner = (b, u, v) => [b.x + Math.cos(b.a) * v - Math.sin(b.a) * u, b.y + Math.sin(b.a) * v + Math.cos(b.a) * u];

/** Every marked space: { x, y, a (facing in), lot, left, right }. left and right: has a neighbour that side, whose line it shares. */
export function layBays(world) {
  const bays = [], taken = new Grid(8), { wide, long } = BAY;

  /** Room to drive in from the open end. */
  function reached(b, lot) {
    for (const d of [1.5, 3.8]) {
      const [x, y] = corner(b, 0, -BAY.long / 2 - d);
      if (!inPoly(lot.p, x, y) || buildingAt(world, x, y) || [...taken.near(x, y, 0.1)].some(o => Math.abs((x - o.x) * Math.cos(o.a) + (y - o.y) * Math.sin(o.a)) < long / 2 && Math.abs((y - o.y) * Math.cos(o.a) - (x - o.x) * Math.sin(o.a)) < wide / 2)) return false;
    }
    return true;
  }
  function fits(b, lot) {
    const inside = (x, y) => inPoly(lot.p, x, y) && !lot.i?.some(h => inPoly(h, x, y));
    for (const u of [-wide / 2, 0, wide / 2]) for (const v of [-long / 2, 0, long / 2]) {
      const [x, y] = corner(b, u * 0.96, v * 0.96);
      if (!inside(x, y) || roadAt(world, x, y, 0, 0.1) || buildingAt(world, x, y)) return false;
      for (const o of taken.near(x, y, 0.1)) {
        const dx = x - o.x, dy = y - o.y, c = Math.cos(o.a), s = Math.sin(o.a);
        if (Math.abs(dx * c + dy * s) < long / 2 - 0.05 && Math.abs(dy * c - dx * s) < wide / 2 - 0.05) return false;
      }
    }
    for (const s of world.solids.near(b.x, b.y, 4)) {
      if (s.lv === 1) continue;
      const pts = s.r !== undefined ? [[s.x, s.y]] : [0, 0.25, 0.5, 0.75, 1].map(k => [s.ax + (s.bx - s.ax) * k, s.ay + (s.by - s.ay) * k]);
      const c = Math.cos(b.a), n = Math.sin(b.a), r = s.r || 0;
      if (pts.some(([x, y]) => Math.abs((x - b.x) * c + (y - b.y) * n) < long / 2 + r - 0.1 && Math.abs((y - b.y) * c - (x - b.x) * n) < wide / 2 + r - 0.1)) return false;
    }
    return true;
  }
  /** A row of them from a point, going along (ux, uy), each facing (fx, fy). */
  function row(lot, x, y, ux, uy, fx, fy, len, filling = false) {
    let last = null;
    const n = Math.floor(len / wide), start = (len - n * wide) / 2, a = Math.atan2(fy, fx), side = -fy * ux + fx * uy > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const d = start + (i + 0.5) * wide, b = { x: x + ux * d + fx * long / 2, y: y + uy * d + fy * long / 2, a, lot, left: false, right: false };
      if (!fits(b, lot) || (filling && !reached(b, lot))) { last = null; continue; }
      if (last) { last[side > 0 ? 'right' : 'left'] = true; b[side > 0 ? 'left' : 'right'] = true; }
      bays.push(b);
      taken.add(b, b.x - 3, b.y - 3, b.x + 3, b.y + 3);
      last = b;
    }
  }

  for (const lot of world.map.areas) {
    if (lot.k !== 'park_lot' || size(lot.p) < BAY.least) continue;
    const xs = lot.p.filter((_, i) => !(i % 2)), ys = lot.p.filter((_, i) => i % 2);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const lanes = [...world.roads.query(x0, y0, x1, y1)].filter(s => !s.lv && s.e.t === 'service')
      .map(s => ({ s, len: Math.hypot(s.bx - s.ax, s.by - s.ay) })).filter(l => l.len > wide).sort((a, b) => b.len - a.len);
    for (const { s, len } of lanes) {
      const ux = (s.bx - s.ax) / len, uy = (s.by - s.ay) / len, off = s.w / 2 + BAY.off;
      for (const k of [1, -1]) row(lot, s.ax - uy * k * off, s.ay + ux * k * off, ux, uy, -uy * k, ux * k, len);
    }
    // where the map has no lanes: rows along the longest side, two and two, with a lane between
    let best = 0, ux = 1, uy = 0;
    for (let i = 0, j = lot.p.length - 2; i < lot.p.length; j = i, i += 2) {
      const dx = lot.p[i] - lot.p[j], dy = lot.p[i + 1] - lot.p[j + 1], len = Math.hypot(dx, dy);
      if (len > best) { best = len; ux = dx / len; uy = dy / len; }
    }
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, reach = Math.min(120, Math.hypot(x1 - x0, y1 - y0) / 2), pitch = 2 * long + BAY.lane;
    for (let v = -Math.ceil(reach / pitch) * pitch; v <= reach; v += pitch) {
      for (const k of [1, -1]) row(lot, mx - ux * reach - uy * (v + k * BAY.lane / 2), my - uy * reach + ux * (v + k * BAY.lane / 2), ux, uy, -uy * k, ux * k, reach * 2, true);
    }
  }
  return bays;
}

/** Would it stand in a wall? */
const stuck = (world, car) => [...world.solids.near(car.x, car.y, 5)].some(s => s.lv === 0 && s.r === undefined && segmentContact(car, s));

/** Cars in the spaces, more of them in the bigger car parks, and a few 4x4s over the line. keep: spaces to leave empty. */
export function fillBays(world, cars, keep = []) {
  const random = rng(SEED + 71), lots = new Map(), kinds = ['suv', 'hatch', 'suv', 'hatch', 'sport', 'suv', 'van'];
  const clear = (x, y, gap) => cars.every(c => Math.hypot(c.x - x, c.y - y) > gap);
  for (const b of world.bays) {
    if (keep.some(k => Math.hypot(k.x - b.x, k.y - b.y) < 3.5)) continue;
    if (!lots.has(b.lot)) lots.set(b.lot, []);
    lots.get(b.lot).push(b);
  }
  // the biggest first
  const order = [...lots.values()].sort((a, b) => b.length - a.length), pick = list => list[Math.floor(random() * list.length)];
  let count = 0, across = 0;
  for (const list of order) {
    const some = Math.min(BAY.each, Math.ceil(list.length / 7));
    for (let n = 0, put = 0; n < 60 && put < some && count < BAY.cars; n++) {
      // some in a group, the way people park
      const b = put % 3 && cars.length ? list[(list.indexOf(cars.at(-1).bay) + 1 + Math.floor(random() * 2)) % list.length] : pick(list), type = kinds[Math.floor(random() * kinds.length)];
      const nose = random() < 0.7 ? 0 : Math.PI, x = b.x + (random() - 0.5) * 0.2, y = b.y + (random() - 0.5) * 0.2;
      const bad = b.right && across < BAY.badly && random() < 0.24;
      const [px, py] = bad ? corner(b, BAY.wide / 2, 0) : [x, y];
      if (!clear(px, py, bad ? 3.9 : 2.45)) continue;
      const car = createCar(bad ? 'suv' : type, px, py, b.a + nose + (random() - 0.5) * (bad ? 0.5 : 0.07), Math.floor(random() * 6));
      if (stuck(world, car)) continue;
      car.bay = b;
      cars.push(car);
      put++; count++;
      if (bad) across++;
    }
  }
}
