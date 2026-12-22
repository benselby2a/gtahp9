// The ground: fields and gardens, roads and rails, and the close-up detail on top of them
// (kerbs, paving, markings, crossings, driveways, flowerbeds and tufts).
import { inPoly, rng, SEED } from './util.js';
import { DRIVE, roadAt, buildingAt } from './world.js';
import { KIND } from './surfaces.js';
import { TILE, as, quad, fill, disc, ribbon, piece, dashes, box, shaded } from './mesh.js';
import { frontWall, areaOf, isVinny } from './buildings.js';

export const COLOURS = {
  grass: 0x86bd5a, wood: 0x4f8a45, scrub: 0x6b9d4e, meadow: 0x9cc763, farm: 0xd8c172, yard: 0xc4ad85, dirt: 0xbfa882,
  res: 0x8fc163, com: 0xc3bcae, park: 0x82c25c, allot: 0xa8a860, paved: 0xc9c0b0, park_lot: 0x8f8c94, bays: 0x9b98a0,
  sport: 0x93d06a, pool: 0x4cc3ea, water: 0x58a9d8,
};
const BIG = ['wood', 'res', 'com', 'farm', 'meadow'];
// ground layers are painted in this order, over one another; the halves are detail
export const L = {
  big: 0, mid: 1, small: 2, tuft: 2.2, drive: 2.5, pave: 3, kerb: 3.2, slab: 3.4, path: 4, road: 5, mark: 6,
  paint: 6.5, rail: 7, shadow: 8, walls: 20, windows: 21, trim: 22, fine: 23,
};

const HARD = ['paved', 'park_lot', 'bays', 'pool', 'water', 'sport', 'yard', 'dirt'];
const MADE = { park_lot: KIND.tarmac, bays: KIND.tarmac, paved: KIND.paving, com: KIND.paving, yard: KIND.paving, dirt: KIND.paving, pool: KIND.glass, water: KIND.glass };

export function groundBase(tiles, map) {
  for (const a of map.areas) {
    const colour = a.q && a.k === 'park' ? COLOURS.park : COLOURS[a.k];
    if (colour === undefined) continue;
    const hard = HARD.includes(a.k);
    const layer = BIG.includes(a.k) && a.z > 4000 ? L.big : hard || a.z < 1500 ? L.small : L.mid;
    as(MADE[a.k] ?? KIND.grass, () => fill(tiles.get(a.p[0], a.p[1], layer), a.p, 0, colour, a.i || []));
    if (a.k === 'bays') ribbon(tiles.get(a.p[0], a.p[1], L.mark), [...a.p, a.p[0], a.p[1]], 0.15, 0, 0xe8e8ea, 0, false);
  }

  as(KIND.tarmac, () => roads(tiles, map));

  for (const r of map.rails) {
    if (r.l) continue;
    const t = tiles.get(r.p[0], r.p[1], L.rail);
    ribbon(t, r.p, 3.4, 0, 0x9b8f7e, 0, false);
    dashes(t, r.p, 2.4, 0, 0x6d5642, 0.3, 0.7);
    for (const side of [0.75, -0.75]) ribbon(t, r.p, 0.14, 0, 0x4a4a52, side, false);
  }
}

function roads(tiles, map) {
  for (const e of map.edges) {
    if (e.l) continue;
    // split long roads so that each piece lands in the right tile
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const p = e.p.slice(i, i + 4), t = l => tiles.get(p[0], p[1], l);
      if (!DRIVE.has(e.t) && e.t !== 'motorway') { piece(t(L.path), e.p, i, e.w, 0, 0xd6c6a2); continue; }
      if (e.t === 'motorway') {
        piece(t(L.pave), e.p, i, e.w + 3, 0, 0x8d9096);
        piece(t(L.road), e.p, i, e.w, 0, 0x55565f);
        dashes(t(L.mark), p, 0.25, 0, 0xf2f2f2, 4, 6);
        for (const side of [1, -1]) ribbon(t(L.mark), p, 0.2, 0, 0xf2f2f2, side * (e.w / 2 - 0.5), false);
        continue;
      }
      if (e.t === 'track') { piece(t(L.path), e.p, i, e.w, 0, 0xb8a37c); continue; }
      if (!e.d) as(KIND.paving, () => piece(t(L.pave), e.p, i, e.w + 4, 0, 0xc4bfb6));
      piece(t(L.road), e.p, i, e.w, 0, e.d ? 0x87848c : 0x62626c);
      if (!e.d && !e.o && e.w >= 6.5) dashes(t(L.mark), p, 0.18, 0, 0xeeeade, e.w > 7 ? 4 : 2, e.w > 7 ? 3 : 5);
    }
  }
}

// ---------------------------------------------------------------- detail
const RANK = { trunk: 5, primary: 4, secondary: 3, tertiary: 2, unclassified: 1, residential: 1, living_street: 1, service: 0 };
const paved = e => DRIVE.has(e.t) && e.t !== 'track' && !e.l;

/** Sorts everything that gets ground detail into tiles, once. */
export function groundIndex(world) {
  const map = world.map, tiles = new Map();
  const at = (x, y) => {
    const k = `${Math.floor(x / TILE)},${Math.floor(y / TILE)}`;
    let t = tiles.get(k);
    if (!t) tiles.set(k, t = { segments: [], areas: [], buildings: [], junctions: [] });
    return t;
  };
  for (const e of map.edges) {
    if (!paved(e)) continue;
    for (let i = 0; i + 3 < e.p.length; i += 2) at(e.p[i], e.p[i + 1]).segments.push({ e, i });
  }
  for (const a of map.areas) {
    const xs = a.p.filter((_, i) => !(i % 2)), ys = a.p.filter((_, i) => i % 2);
    const bounds = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    for (let i = Math.floor(bounds[0] / TILE); i <= Math.floor(bounds[2] / TILE); i++) {
      for (let j = Math.floor(bounds[1] / TILE); j <= Math.floor(bounds[3] / TILE); j++) at(i * TILE + 1, j * TILE + 1).areas.push({ a, bounds });
    }
  }
  map.buildings.forEach((b, i) => at(b.p[0], b.p[1]).buildings.push(i));

  // where a small road meets a bigger one, or ends on a through road, it gives way
  const arms = new Map();
  for (const e of map.edges) {
    if (!paved(e)) continue;
    const n = e.p.length;
    for (const [node, x, y, x1, y1, away] of [[e.a, e.p[0], e.p[1], e.p[2], e.p[3], !!e.o], [e.b, e.p[n - 2], e.p[n - 1], e.p[n - 4], e.p[n - 3], false]]) {
      const len = Math.hypot(x1 - x, y1 - y) || 1;
      if (!arms.has(node)) arms.set(node, []);
      arms.get(node).push({ e, x, y, ux: (x1 - x) / len, uy: (y1 - y) / len, away });
    }
  }
  for (const list of arms.values()) {
    if (list.length < 3) continue;
    const top = Math.max(...list.map(a => RANK[a.e.t] || 0));
    for (const arm of list) {
      const rank = RANK[arm.e.t] || 0;
      if (arm.away || rank < 1) continue;
      const straight = list.some(o => o !== arm && (RANK[o.e.t] || 0) >= rank && o.ux * arm.ux + o.uy * arm.uy < -0.85);
      if (rank === top && straight) continue;
      const wide = Math.max(...list.filter(o => o !== arm).map(o => o.e.w));
      at(arm.x, arm.y).junctions.push({ ...arm, back: wide / 2 + 1.3 });
    }
  }
  return tiles;
}

const hash = (i, j) => {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const SPECKLE = { res: 9, park: 7, grass: 9, meadow: 11, wood: 10, scrub: 8, farm: 9, allot: 5, com: 9 };
const COVER = new Set(['water', 'pool', 'sport', 'park_lot', 'paved', 'bays', 'yard', 'dirt', 'com']);

function speckle(out, key, items) {
  const [ti, tj] = key.split(',').map(Number);
  const covers = items.areas.filter(({ a }) => COVER.has(a.k));
  for (const { a, bounds } of items.areas) {
    const step = SPECKLE[a.k];
    if (!step) continue;
    const colour = COLOURS[a.k];
    const x0 = Math.max(bounds[0], ti * TILE), x1 = Math.min(bounds[2], (ti + 1) * TILE);
    const y0 = Math.max(bounds[1], tj * TILE), y1 = Math.min(bounds[3], (tj + 1) * TILE);
    for (let i = Math.floor(x0 / step); i * step < x1; i++) {
      for (let j = Math.floor(y0 / step); j * step < y1; j++) {
        const r = hash(i, j), x = (i + hash(i, j + 977)) * step, y = (j + hash(i + 977, j)) * step;
        if (x < x0 || x >= x1 || y < y0 || y >= y1 || !inPoly(a.p, x, y) || a.i?.some(h => inPoly(h, x, y))) continue;
        if (covers.some(c => c.a !== a && c.a.k !== 'com' && inPoly(c.a.p, x, y))) continue;
        disc(out.tuft, x, y, 1.2 + r * 2.4, 0, shaded(colour, r < 0.5 ? 0.91 : 1.09), 5, r * 6);
        if (a.k === 'com' || a.k === 'farm') continue;
        for (let k = 0; k < 3; k++) disc(out.tuft, x + Math.cos(r * 9 + k * 2) * 2.2, y + Math.sin(r * 9 + k * 2) * 2.2, 0.28, 0, shaded(colour, 0.76), 3, k);
        if (a.k === 'park' && r > 0.7) for (let k = 0; k < 4; k++) disc(out.tuft, x + Math.cos(k * 2.3) * 1.4, y + Math.sin(k * 2.3) * 1.4, 0.2, 0, r > 0.85 ? 0xfff6e0 : 0xf5d94a, 5);
      }
    }
  }
}

/** Lines for parking spaces, in rows along the longest side of a car park. */
function carParks(t, items) {
  for (const { a, bounds } of items.areas) {
    if (a.k !== 'park_lot' || Math.abs(areaOf(a.p)) < 150) continue;
    const p = a.p;
    let ux = 1, uy = 0, longest = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
      if (len > longest) { longest = len; ux = (p[i] - p[j]) / len; uy = (p[i + 1] - p[j + 1]) / len; }
    }
    const mx = (bounds[0] + bounds[2]) / 2, my = (bounds[1] + bounds[3]) / 2;
    const reach = Math.min(120, Math.hypot(bounds[2] - bounds[0], bounds[3] - bounds[1]) / 2);
    const at = (u, v) => [mx + ux * u - uy * v, my + uy * u + ux * v];
    const inside = q => inPoly(p, q[0], q[1]) && !a.i?.some(h => inPoly(h, q[0], q[1]));
    for (let v = -reach; v <= reach; v += 11) {
      for (let u = -reach; u <= reach; u += 2.6) {
        const near = at(u, v), far = at(u, v + 4.6), next = at(u + 2.6, v);
        if (!inside(near) || !inside(far)) continue;
        ribbon(t, [...near, ...far], 0.12, 0, 0xe8e8ea, 0, false);
        if (inside(next)) ribbon(t, [...near, ...next], 0.12, 0, 0xe8e8ea, 0, false);
      }
    }
  }
}

function giveWay(t, j) {
  const cx = j.x + j.ux * j.back, cy = j.y + j.uy * j.back;
  // traffic heading into the junction keeps left, which is this side of the arm
  const lx = -j.uy, ly = j.ux, half = j.e.w / 2 - 0.2;
  for (const d of [0, 0.45]) {
    const x = cx + j.ux * d, y = cy + j.uy * d;
    dashes(t, [x, y, x + lx * half, y + ly * half], 0.18, 0, 0xf4f1e8, 0.55, 0.3);
  }
}

function crossing(out, x, y, ux, uy, w) {
  const at = (u, v) => [x + ux * u - uy * v, y + uy * u + ux * v];
  for (let v = -w / 2 + 0.5; v < w / 2 - 0.3; v += 1.1) ribbon(out.paint, [...at(-1.5, v), ...at(1.5, v)], 0.55, 0, 0xf4f1e8, 0, false);
  for (const u of [-2.2, 2.2]) dashes(out.paint, [...at(u, -w / 2), ...at(u, w / 2)], 0.16, 0, 0xf4f1e8, 0.5, 0.4);
  for (const v of [-w / 2 - 0.7, w / 2 + 0.7]) {      // the flashing globes on striped poles
    const [bx, by] = at(2, v);
    box(out.trim, bx, by, ux, uy, 0.18, 0.18, 0, 2.4, 0xf4f1e8);
    for (const h of [0.5, 1.3]) box(out.fine, bx, by, ux, uy, 0.2, 0.2, h, h + 0.4, 0x2b2233);
    disc(out.trim, bx, by, 0.36, 2.5, 0xffa020, 8);
  }
}

function roadDetail(out, world, items) {
  const crossings = [];
  for (const { e, i } of items.segments) {
    const p = e.p.slice(i, i + 4);
    piece(out.kerb, e.p, i, e.w + 0.5, 0, 0xe6e2d8);
    if (!e.d) dashes(out.slab, p, e.w + 3.8, 0, 0xaca69c, 0.09, 1.5);
    const [ax, ay, bx, by] = p, len = Math.hypot(bx - ax, by - ay);
    if (len < 6) continue;
    const ux = (bx - ax) / len, uy = (by - ay) / len, r = hash(Math.round(ax), Math.round(ay));
    // drain covers and mended patches
    for (let d = 4 + r * 9, k = 0; d < len - 2; d += 17, k++) {
      const off = (k % 2 ? 1 : -1) * (e.w / 2 - 0.6), x = ax + ux * d - uy * off, y = ay + uy * d + ux * off;
      box(out.paint, x, y, ux, uy, 0.7, 0.4, 0, 0, 0x45454f, 1);
      if (hash(k, Math.round(bx)) < 0.18) box(out.paint, ax + ux * d + uy * off * 0.4, ay + uy * d - ux * off * 0.4, ux, uy, 2.2 + r * 2, 1.3, 0, 0, shaded(0x62626c, 0.9), 1);
    }
    // a zebra crossing outside the shops
    if (len < 9 || e.w < 6 || e.d || !['secondary', 'tertiary', 'primary', 'residential', 'unclassified'].includes(e.t)) continue;
    const x = (ax + bx) / 2, y = (ay + by) / 2;
    if (crossings.some(c => Math.hypot(c[0] - x, c[1] - y) < 90)) continue;
    let shops = 0;
    for (const b of world.buildingGrid.near(x, y, 16)) if (b.s && Math.hypot(b.p[0] - x, b.p[1] - y) < 22) shops++;
    if (shops < 2) continue;
    crossings.push([x, y]);
    crossing(out, x, y, ux, uy, e.w);
  }
  for (const j of items.junctions) giveWay(out.paint, j);
}

/** Front gardens: a drive or path out to the road, and flowerbeds under the windows. */
function gardens(out, world, items) {
  const map = world.map;
  for (const i of items.buildings) {
    const b = map.buildings[i];
    if (b.k === 'o' || b.k === 'g' || b.k === 'c' || b.s || isVinny(b)) continue;
    const size = Math.abs(areaOf(b.p));
    if (size > 260 || size < 35) continue;
    const front = frontWall(world, b);
    if (!front?.road || front.near > 24) continue;
    const random = rng(SEED + 9001 + i), road = front.road;
    const clear = (x, y) => !buildingAt(world, x, y);
    const line = (from, to, width, colour) => {
      const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      if (clear(...mid) && clear(mid[0] + (from[0] - mid[0]) * 0.6, mid[1] + (from[1] - mid[1]) * 0.6)) ribbon(out.drive, [...from, ...to], width, 0, colour, 0, false);
    };
    const door = [front.x + front.nx * 0.2, front.y + front.ny * 0.2];
    line(door, [road.x, road.y], 1.1, 0xd9cfba);
    const side = (random() < 0.5 ? 1 : -1) * Math.max(0, front.len / 2 - 1.4);
    if (random() < 0.65 && front.near > 5 && side) {
      const from = [door[0] + front.tx * side, door[1] + front.ty * side];
      line(from, [road.x + front.tx * side, road.y + front.ty * side], 2.7, [0xb9ab92, 0xa9735c, 0x8c8a90, 0xc7bfae][Math.floor(random() * 4)]);
    }
    if (random() < 0.55) {
      const bloom = [0xe8485c, 0xf2c13c, 0xf4efff, 0xb45ad0, 0xff8a4a][Math.floor(random() * 5)];
      for (let u = -front.len / 2 + 0.5; u < front.len / 2 - 0.3; u += 0.75) {
        if (Math.abs(u) < 1.1) continue;
        const x = front.x + front.tx * u + front.nx * 0.75, y = front.y + front.ty * u + front.ny * 0.75;
        if (!clear(x, y) || roadAt(world, x, y, 0, 1.5)) continue;
        disc(out.drive, x, y, 0.55, 0, 0x6b4f38, 6);
        disc(out.drive, x, y, 0.38, 0, 0x4f8f3c, 6);
        for (let k = 0; k < 2; k++) disc(out.drive, x + (random() - 0.5) * 0.5, y + (random() - 0.5) * 0.5, 0.16, 0, bloom, 5);
      }
    }
  }
}

/** out: { tuft, drive, kerb, slab, paint, trim, fine } lists for one tile. */
export function groundDetail(out, world, key, items) {
  as(KIND.grass, () => speckle(out, key, items));
  gardens(out, world, items);
  roadDetail(out, world, items);
  carParks(out.paint, items);
}
