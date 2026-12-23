// Beaconsfield station: its platforms, canopies, footbridge, shelter and forecourt, where the map
// has them. The tracks between the platforms were lifted in 1974. Nothing here gets in your way.
import { as, quad, tri, disc, box, block, level } from './mesh.js';
import { KIND } from './surfaces.js';
import { hill } from './hills.js';
import { roadAt, buildingAt } from './world.js';

const EDGE = 0xf4f2ec, YELLOW = 0xf2c13c, SLAB = 0xa9a5a0, STEEL = 0x2f4a6b, CREAM = 0xf0e6cc, DARK = 0x2b2a30, GLASS = 0xa9c0cc, BRICK = 0x9c4f3c, WOOD = 0x8a5a3c;
/** along: how far the platforms run, west to east; bridge: where the footbridge crosses. */
const PLATFORM = { along: [-552, -398], step: 6, half: 1.95, canopy: [-478, -432], shelter: [-470, -455], bridge: -484.6, rise: 5.3 };

const open = (world, x, y, room = 0.3) => !roadAt(world, x, y, 0, room) && !buildingAt(world, x, y);

/** How far south the northern or southern track in use is at x. */
function trackAt(world, x, side) {
  let best = null;
  for (const r of world.map.rails) if (!r.u) for (let i = 0; i + 3 < r.p.length; i += 2) {
    const [ax, ay, bx, by] = r.p.slice(i, i + 4);
    if ((ax - x) * (bx - x) > 0 || ax === bx) continue;
    const y = ay + (by - ay) * (x - ax) / (bx - ax);
    if (Math.abs(y + 1105) < 40 && (best === null || y * side > best * side)) best = y;
  }
  return best;
}

export function station(on, world, at) {
  const lines = { up: world.map.lines.filter(l => l.k === 'p' && Math.abs(l.p[1] - at.y) < 40) };
  if (!lines.up.length) return;
  const h = hill(at.x, at.y);
  for (const side of [-1, 1]) platform(on, world, side);
  level(h, () => { bridge(on(PLATFORM.bridge, at.y), world); forecourt(on(at.x, at.y), world, at); });
}

/** side -1: the north platform, 1: the south one. */
function platform(on, world, side) {
  const [from, to] = PLATFORM.along, back = side < 0 ? 4.2 : 4.6;
  const edge = x => trackAt(world, x, side) + side * PLATFORM.half;
  for (let x = from; x < to; x += PLATFORM.step) {
    const t = on(x, edge(x)), mid = x + PLATFORM.step / 2, y = edge(mid), h = hill(mid, y);
    if (!open(world, mid, y + side * 2.5)) continue;
    const strip = (a, b, high, colour) => { const y0 = y + side * a, y1 = y + side * b; box(t, mid, (y0 + y1) / 2, 1, 0, PLATFORM.step, Math.abs(y1 - y0), high - 0.12, high, colour, 1); };
    level(h, () => {
      as(KIND.paving, () => strip(0, back, 0.14, SLAB));
      strip(0, 0.32, 0.16, EDGE); strip(0.75, 0.9, 0.16, YELLOW); strip(0.34, 0.72, 0.155, 0xd9cdb0);      // the bumps you feel underfoot
      // a fence along the back, but not where there is a building
      const z = y + side * (back - 0.1);
      if (open(world, mid, z + side * 0.6, 0) && !(mid > -480 && mid < -436 && side < 0)) {
        for (const e of [0.55, 1.15]) block(t, mid, e, z, PLATFORM.step, 0.06, 0.05, 0xe8e6e0);
        for (let k = 0; k < 12; k++) block(t, x + 0.25 + k * 0.5, 0.14, z, 0.07, 1.2, 0.04, 0xf4f2ec);
      }
      const n = Math.round((x - from) / PLATFORM.step);
      if (n % 4 === 1) lamp(t, mid, y + side * 3.6);
      if (n % 5 === 3) seat(t, mid, y + side * 3.3, side);
    });
  }
  const [a, b] = side < 0 ? PLATFORM.canopy : PLATFORM.shelter, mid = (a + b) / 2, y = edge(mid), t = on(mid, y);
  level(hill(mid, y), () => { if (side < 0) canopy(t, a, b, y - 0.9, y - 4.4); else shelter(t, a, b, y + 1.7, y + 4.3); clock(t, mid + 5, y + side * 1.1); });
}

function lamp(t, x, z) {
  block(t, x, 0, z, 0.12, 4.4, 0.12, STEEL);
  block(t, x, 4.35, z, 1.5, 0.08, 0.1, STEEL);
  for (const s of [-0.65, 0.65]) block(t, x + s, 4.2, z, 0.5, 0.14, 0.24, 0xfff3c8);
}
function seat(t, x, z, side) {
  for (const y of [0.55, 0.85]) block(t, x, y, z + (y > 0.6 ? side * 0.22 : 0), 1.7, y > 0.6 ? 0.3 : 0.07, y > 0.6 ? 0.06 : 0.45, STEEL);
  for (const s of [-0.7, 0.7]) block(t, x + s, 0.14, z, 0.08, 0.42, 0.4, DARK);
}
function clock(t, x, z) {
  block(t, x, 2.55, z, 0.08, 0.6, 0.08, DARK); block(t, x, 2.05, z, 0.3, 0.75, 0.75, DARK);
  for (const s of [-1, 1]) { block(t, x + s * 0.16, 2.12, z, 0.02, 0.6, 0.6, 0xffffff); block(t, x + s * 0.18, 2.4, z, 0.02, 0.26, 0.05, DARK); block(t, x + s * 0.18, 2.4, z + 0.09, 0.02, 0.05, 0.2, DARK); }
}

/** Iron columns with brackets, a roof on them, and a pointed wooden valance along the edge. */
function canopy(t, a, b, front, back) {
  const deep = Math.abs(front - back), mid = (front + back) / 2, way = Math.sign(back - front);
  as(KIND.tiles, () => quad(t, [a, 3.35, front], [b, 3.35, front], [b, 3.95, back], [a, 3.95, back], 0x6b7280));
  quad(t, [a, 3.28, front], [b, 3.28, front], [b, 3.88, back], [a, 3.88, back], CREAM);
  for (let x = a; x < b; x += 0.32) {
    block(t, x + 0.16, 3.05, front, 0.32, 0.36, 0.05, CREAM);
    tri(t, [x, 3.05, front], [x + 0.32, 3.05, front], [x + 0.16, 2.85, front], CREAM);
  }
  block(t, (a + b) / 2, 3.38, front, b - a, 0.09, 0.12, STEEL);
  for (let x = a + 0.6; x < b; x += 5.6) {
    const z = front + way * 1.3;
    block(t, x, 0.14, z, 0.34, 0.5, 0.34, STEEL); block(t, x, 0.6, z, 0.17, 2.9, 0.17, STEEL); block(t, x, 2.6, z, 0.3, 0.12, 0.3, CREAM);
    for (const s of [-1, 1]) quad(t, [x, 2.7, z], [x, 2.85, z], [x + s * 0.95, 3.5, z], [x + s * 0.95, 3.38, z], STEEL);
    block(t, x, 3.4, mid, 0.09, 0.14, deep, STEEL);
    // baskets of flowers hanging between
    if (x + 2.8 < b) { block(t, x + 2.8, 2.35, z, 0.02, 0.9, 0.02, DARK); disc(t, x + 2.8, z, 0.34, 2.4, 0x3f7a35, 8); for (let k = 0; k < 5; k++) disc(t, x + 2.8 + Math.cos(k * 1.26) * 0.2, z + Math.sin(k * 1.26) * 0.2, 0.12, 2.45, [0xe8485c, 0xf2c13c, 0xf4efff][k % 3], 5); }
  }
}

function shelter(t, a, b, front, back) {
  const mid = (a + b) / 2, z = (front + back) / 2, long = b - a;
  as(KIND.brick, () => { block(t, mid, 0.14, back, long, 2.9, 0.25, BRICK); for (const x of [a, b]) block(t, x, 0.14, z, 0.25, 2.9, Math.abs(back - front), BRICK); block(t, mid, 0.14, front, long, 0.8, 0.2, BRICK); });
  as(KIND.glass, () => { for (const [x0, x1] of [[a, mid - 1], [mid + 1, b]]) block(t, (x0 + x1) / 2, 0.94, front, x1 - x0, 1.7, 0.08, GLASS); });
  for (let x = a; x <= b; x += 1.5) block(t, x, 0.94, front - 0.06, 0.09, 1.9, 0.08, CREAM);
  block(t, mid, 0.14, front - 0.12, 1.9, 2.3, 0.06, STEEL);
  as(KIND.tiles, () => { for (const s of [-1, 1]) quad(t, [a - 0.4, 2.95, z + s * 1.75], [b + 0.4, 2.95, z + s * 1.75], [b - 0.8, 4, z], [a + 0.8, 4, z], 0x565c68); for (const [x, i] of [[a - 0.4, a + 0.8], [b + 0.4, b - 0.8]]) tri(t, [x, 2.95, z - 1.75], [x, 2.95, z + 1.75], [i, 4, z], 0x565c68); });
}

/** The covered footbridge, with stairs down to each platform and a lift tower beside each. */
function bridge(t, world) {
  const x = PLATFORM.bridge, top = PLATFORM.rise, north = trackAt(world, x, -1) - PLATFORM.half - 2.4, south = trackAt(world, x, 1) + PLATFORM.half + 2.4, mid = (north + south) / 2, span = south - north;
  block(t, x, top - 0.3, mid, 2.7, 0.3, span + 2.4, 0x6d7178);
  for (const s of [-1.35, 1.35]) {
    block(t, x + s, top, mid, 0.1, 1.05, span + 2.4, STEEL);
    as(KIND.glass, () => block(t, x + s, top + 1.05, mid, 0.05, 1.1, span + 2.4, GLASS));
    // lattice along the sides
    for (let z = north; z < south - 1; z += 2) for (const q of [0, 1]) quad(t, [x + s * 1.05, top + q * 0.95, z], [x + s * 1.05, top + q * 0.95 + 0.1, z], [x + s * 1.05, top + (1 - q) * 0.95 + 0.1, z + 2], [x + s * 1.05, top + (1 - q) * 0.95, z + 2], CREAM);
    for (let z = north - 1; z <= south + 1; z += span / 5) block(t, x + s, top + 1, z, 0.1, 1.3, 0.1, CREAM);
  }
  for (const s of [-1, 1]) quad(t, [x, top + 2.75, north - 1.4], [x, top + 2.75, south + 1.4], [x + s * 1.7, top + 2.15, south + 1.4], [x + s * 1.7, top + 2.15, north - 1.4], 0x7b828e);
  for (const z of [north, south]) {
    for (const s of [-1.1, 1.1]) block(t, x + s, 0, z, 0.22, top, 0.22, STEEL);
    // stairs go down towards the station building
    for (let k = 0; k < 12; k++) block(t, x + 1.6 + k * 0.5, top * (1 - (k + 1) / 12) - 0.1, z, 0.52, 0.2, 1.9, k % 2 ? 0x9a9ea6 : 0x8d9199);
    for (const s of [-1, 1]) quad(t, [x + 1.35, top - 0.2, z + s], [x + 1.35, top + 1, z + s], [x + 7.4, 1.05, z + s], [x + 7.4, 0.02, z + s], STEEL);
    as(KIND.brick, () => block(t, x - 2.6, 0, z, 2.2, top + 2.6, 2.2, BRICK));
    block(t, x - 2.6, top + 2.6, z, 2.5, 0.2, 2.5, 0x565c68);
    block(t, x - 2.6, 0.1, z + (z === north ? 1.12 : -1.12), 1.1, 2.2, 0.05, 0xc4c7cf);
  }
}

/** Outside, on the town side: a canopy over the way in, ticket machine, bikes, a pillar sign and planters. */
function forecourt(t, world, at) {
  const wall = at.y - 2.1, x = at.x, free = (px, pz, room = 0.2) => open(world, px, pz, room);
  if (free(x, wall - 0.9, 0)) {
    for (const s of [-2.6, 2.6]) block(t, x + s, 0, wall - 1.5, 0.14, 2.85, 0.14, STEEL);
    block(t, x, 2.85, wall - 0.75, 6, 0.16, 1.8, CREAM); block(t, x, 2.7, wall - 1.65, 6, 0.4, 0.06, STEEL);
  }
  block(t, x + 3.6, 0, wall - 0.25, 0.8, 1.75, 0.4, STEEL); block(t, x + 3.6, 1.05, wall - 0.47, 0.5, 0.4, 0.04, 0x9fd0ff);
  for (let k = 0; k < 6; k++) { const px = x - 12 + k * 0.9; block(t, px, 0, wall - 0.75, 0.06, 0.8, 0.06, 0xc4c7cf); block(t, px, 0.78, wall - 0.4, 0.06, 0.06, 0.75, 0xc4c7cf); if (k % 2) for (const s of [-0.45, 0.35]) disc2(t, px + 0.2, 0.33, wall - 0.45 + s * 0.9, 0.31, DARK); }
  for (const s of [-15.6, 15.6]) if (free(x + s, wall - 1)) { block(t, x + s, 0, wall - 0.7, 0.9, 0.55, 0.9, WOOD); for (let k = 0; k < 6; k++) disc(t, x + s + Math.cos(k * 1.05) * 0.26, wall - 0.7 + Math.sin(k * 1.05) * 0.26, 0.2, 0.62, k % 2 ? 0xe8485c : 0x4f8f3c, 6); }
  // the sign with the two arrows
  const px = x + 17.5, pz = wall - 1.6;
  if (!free(px, pz)) return;
  block(t, px, 0, pz, 0.16, 5.2, 0.16, DARK); block(t, px, 3.9, pz, 0.1, 1.5, 1.9, 0xd4002a);
  for (const s of [-1, 1]) { const f = px + s * 0.07, bar = (y, z0, z1, y1 = y) => quad(t, [f, y - 0.07, pz + z0], [f, y1 - 0.07, pz + z1], [f, y1 + 0.07, pz + z1], [f, y + 0.07, pz + z0], 0xffffff); bar(4.82, -0.72, 0.72); bar(4.48, -0.72, 0.72); bar(5.16, -0.35, 0.05, 4.82); bar(4.82, -0.05, 0.4, 4.48); bar(4.48, -0.4, 0.05, 4.14); }
}
/** A wheel standing up, seen from the side. */
function disc2(t, x, y, z, r, colour) {
  for (let k = 0; k < 10; k++) { const a = k * 0.6283, b = a + 0.6283, at = (q, s) => [x, y + Math.sin(q) * s, z + Math.cos(q) * s]; quad(t, at(a, r), at(b, r), at(b, r - 0.06), at(a, r - 0.06), colour); }
}
/** The name boards along the platforms: { text, x, y, a } as for a street's name plate. */
export function stationBoards(world) {
  const out = [];
  for (const side of [-1, 1]) for (const x of [-540, -515, -462, -415]) {
    const track = trackAt(world, x, side);
    if (track !== null) out.push({ text: 'Beaconsfield', x, y: track + side * (PLATFORM.half + 3.3), a: -side * Math.PI / 2 });
  }
  return out;
}
