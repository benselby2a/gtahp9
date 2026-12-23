// Houses, shops and the other buildings. Each one is worked out from its own seed, so the
// plain version made at the start and the detail added later always agree.
import { rng, SEED, inPoly, nearSeg } from './util.js';
import { styleOf } from './buildingstyle.js';
import { footing } from './hills.js';
import { as, level, above, tri, quad, fill, disc, ribbon, box, block, shaded } from './mesh.js';
import { KIND } from './surfaces.js';
import { wingsOf, wingRoof } from './roofs.js';

const BEAM = 0x3a2a24;
const FLAT = [0x8d8a92, 0xa7a29c, 0x77787f, 0xb5aa98];
const DOORS = [0x2f5f8f, 0x8f2f3a, 0x2f6b4f, 0x333040, 0xe0b23c, 0xf4f1e8];
const AWNINGS = [[0xd8483c, 0xf6f1e4], [0x2f6fb0, 0xf6f1e4], [0x2f8a63, 0xf6f1e4], [0xe0a03c, 0xf6f1e4], [0x7a4a9a, 0xefe6f4], [0x2b7f86, 0xf2e3c0]];
const BLOOMS = [0xe8485c, 0xf2c13c, 0xe9e4ff, 0xb45ad0, 0xff8a4a];
const VINNY = { wall: 0xf1e7cc, roof: 0x6b3b36, green: 0x1f5a41, cream: 0xf6efd8 };

export const isVinny = b => b.n === 'Vinny & Ted' || b.s?.[0] === 'Vinny & Ted';

export function areaOf(p) {
  let a = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
  return a / 2;
}

/** The half of a polygon where f(x, z) <= 0. */
function clip(p, f) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, a = f(p[i], p[i + 1]), b = f(p[j], p[j + 1]);
    if (a <= 0) out.push(p[i], p[i + 1]);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) out.push(p[i] + (p[j] - p[i]) * a / (a - b), p[i + 1] + (p[j + 1] - p[i + 1]) * a / (a - b));
  }
  return out;
}

/** The middle of each wall long enough, the one that best faces a road first. */
export function roadWalls(world, b, shortest = 3) {
  const walls = [], { at } = footing(b.p);
  const out = areaOf(b.p) > 0 ? 1 : -1;
  for (let k = 0, j = b.p.length - 2; k < b.p.length; j = k, k += 2) {
    const len = Math.hypot(b.p[k] - b.p[j], b.p[k + 1] - b.p[j + 1]);
    if (len < shortest) continue;
    const x = (b.p[k] + b.p[j]) / 2, y = (b.p[k + 1] + b.p[j + 1]) / 2;
    let near = 40, road = null;
    for (const s of world.roads.near(x, y, 20)) {
      const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
      if (n.d < near && !s.lv) { near = n.d; road = n; }
    }
    const score = near - Math.min(len, 12) * 0.5;
    const tx = (b.p[k] - b.p[j]) / len, ty = (b.p[k + 1] - b.p[j + 1]) / len;
    walls.push({ at, score, x, y, tx, ty, nx: out * ty, ny: -out * tx, len, near, road });
  }
  return walls.sort((a, c) => a.score - c.score);
}
/** The middle of the wall that faces the nearest road, or null. */
export const frontWall = (world, b, shortest = 3) => roadWalls(world, b, shortest)[0] || null;

/** Where each of n shop signs goes: side by side on the front, then round the other walls. */
export function signSpots(world, b, n) {
  const out = [];
  for (const [i, w] of roadWalls(world, b).entries()) {
    if (out.length >= n || (i && (w.len < 4.5 || w.near > 25))) continue;
    const fit = Math.max(1, Math.min(n - out.length, Math.floor(w.len / 4.8)));
    for (let k = 0; k < fit; k++) {
      const along = ((k + 0.5) / fit - 0.5) * w.len;
      out.push({ ...w, x: w.x + w.tx * along, y: w.y + w.ty * along, len: w.len / fit });
    }
  }
  return out;
}

/** Where n hanging signs go: evenly along the front, and then along any other wall by a road. */
export function hangSpots(world, b, n) {
  const out = [], walls = roadWalls(world, b).filter((w, i) => !i || w.near < 18);
  const room = walls.map(w => Math.max(1, Math.floor(w.len / 2.4)));
  let left = n;
  for (const [i, w] of walls.entries()) {
    const fit = Math.min(left, room[i]);
    left -= fit;
    for (let k = 0; k < fit; k++) {
      const along = (k + 1) / (fit + 1) - 0.5;
      out.push({ ...w, x: w.x + w.tx * along * w.len, y: w.y + w.ty * along * w.len });
    }
  }
  return out;
}

/** A point along a wall: `along` from its start, `off` out from it. */
const wallAt = (w, along, off, y) => [w.ax + w.tx * along + w.nx * off, y, w.az + w.tz * along + w.nz * off];
function panel(t, w, from, to, y0, y1, off, colour) {
  quad(t, wallAt(w, from, off, y0), wallAt(w, to, off, y0), wallAt(w, to, off, y1), wallAt(w, from, off, y1), colour);
}

/** A striped awning sloping out over a shopfront. */
function awning(t, w, from, to, y, deep, [a, b]) {
  const n = Math.max(2, Math.round((to - from) / 0.55)), step = (to - from) / n;
  for (let k = 0; k < n; k++) {
    const l = from + k * step, r = l + step, colour = k % 2 ? b : a;
    quad(t, wallAt(w, l, 0.08, y + 0.45), wallAt(w, r, 0.08, y + 0.45), wallAt(w, r, deep, y), wallAt(w, l, deep, y), colour, 1.02);
    quad(t, wallAt(w, l, deep, y), wallAt(w, r, deep, y), wallAt(w, r, deep, y - 0.22), wallAt(w, l, deep, y - 0.22), colour, 0.85);
  }
}

function basket(t, w, along, y) {
  const [x, , z] = wallAt(w, along, 0.45, 0);
  disc(t, x, z, 0.42, y, 0x3f7a35, 7);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + along;
    disc(t, x + Math.cos(a) * 0.22, z + Math.sin(a) * 0.22, 0.15, y + 0.04 + i * 0.01, BLOOMS[(Math.floor(along) + i * 2) % BLOOMS.length], 5);
  }
}

function door(out, w, colour, porch) {
  const mid = w.len / 2;
  panel(out.trim, w, mid - 0.68, mid + 0.68, 0, 2.3, 0.09, 0xf4f1e8);
  panel(out.trim, w, mid - 0.52, mid + 0.52, 0, 2.15, 0.11, colour);
  quad(out.trim, wallAt(w, mid - 0.8, 0.1, 0.12), wallAt(w, mid + 0.8, 0.1, 0.12), wallAt(w, mid + 0.8, 0.9, 0.12), wallAt(w, mid - 0.8, 0.9, 0.12), 0xd8d2c4);
  disc(out.fine, ...wallAt(w, mid + 0.3, 0.14, 0).filter((_, i) => i !== 1), 0.07, 1.1, 0xe2b43c, 5);
  if (porch === null) return;
  const l = mid - 1.05, r = mid + 1.05;
  quad(out.trim, wallAt(w, l, 0.08, 3), wallAt(w, r, 0.08, 3), wallAt(w, r, 1.15, 2.45), wallAt(w, l, 1.15, 2.45), porch, 1.05);
  ribbon(out.trim, [...wallAt(w, l, 1.15, 0), ...wallAt(w, r, 1.15, 0)].filter((_, i) => i % 3 !== 1), 0.12, 2.47, 0xf4f1e8, 0, false);
}

function windowsAndFront(out, w, b, eaves, front, style) {
  if (w.len < 2.6 || b.k === 'o' || b.k === 'g') return;
  const vinny = isVinny(b), shop = b.s || b.k === 'r' || vinny;
  if (out.trim && eaves > 4) {
    if (style.hung) as(KIND.tiles, () => panel(out.trim, w, 0, w.len, 2.55, eaves, 0.03, style.hung));
    else if (style.timber) {
      const posts = Math.max(2, Math.round(w.len / 1.3));
      for (const y of [2.5, eaves - 0.2]) panel(out.trim, w, 0, w.len, y, y + 0.2, 0.04, BEAM);
      for (let k = 0; k <= posts; k++) { const at = k * (w.len - 0.18) / posts; panel(out.trim, w, at, at + 0.18, 2.6, eaves, 0.04, BEAM); }
    }
  }
  const n = Math.min(10, Math.floor(w.len / 2.6)), floors = eaves > 4 ? Math.min(3, Math.floor(eaves / 2.4)) : 1;
  for (let k = 0; k < n; k++) {
    const c = (k + 0.5) * w.len / n;
    for (let f = 0; f < floors; f++) {
      const low = shop && !f, wide = low ? 0.95 : 0.55, y0 = f * 2.5 + (low ? 0.3 : 1), y1 = Math.min(eaves - 0.3, y0 + (low ? 1.8 : 1.1));
      if (y1 <= y0 || (front && !shop && !f && Math.abs(c - w.len / 2) < 1.2)) continue;
      panel(out.fine, w, c - wide - 0.12, c + wide + 0.12, y0 - 0.1, y1 + 0.12, 0.05, style.frame);
      as(KIND.glass, () => panel(out.windows, w, c - wide, c + wide, y0, y1, 0.07, 0x3d5166));
      panel(out.fine, w, c - 0.04, c + 0.04, y0, y1, 0.08, style.frame);
      if (!low) panel(out.fine, w, c - wide, c + wide, y1 - 0.42, y1 - 0.36, 0.08, style.frame);
      if (!style.hung) panel(out.fine, w, c - wide - 0.2, c + wide + 0.2, y1 + 0.12, y1 + 0.3, 0.045, style.lintel);
      panel(out.fine, w, c - wide - 0.18, c + wide + 0.18, y0 - 0.18, y0 - 0.06, 0.2, 0xe9e3d6);
      // window boxes under some upstairs windows
      if (f && style.boxes && front) {
        panel(out.fine, w, c - wide, c + wide, y0 - 0.34, y0 - 0.12, 0.3, 0x6b4a34);
        for (let i = 0; i < 4; i++) {
          const [x, y, z] = wallAt(w, c - wide + (i + 0.5) * wide / 2, 0.3, y0 - 0.08);
          disc(out.fine, x, z, 0.17, y, i % 2 ? 0x3f7a35 : style.bloom, 5);
        }
      }
    }
  }
  if (shop && (front || (vinny && w.len > 4))) {
    const colours = vinny ? [VINNY.green, VINNY.cream] : style.awning;
    panel(out.trim, w, 0.25, w.len - 0.25, 2.2, 2.75, 0.1, colours[0]);
    awning(out.trim, w, 0.35, w.len - 0.35, 2.15, vinny ? 1.7 : 1.35, colours);
    for (let k = 0; k <= n; k++) if (vinny || (front && k % 3 === 0)) basket(out.fine, w, Math.max(0.3, Math.min(w.len - 0.3, k * w.len / n)), 2.95);
    if (front) door(out, w, vinny ? VINNY.green : style.door, null);
  } else if (front) door(out, w, style.door, style.porch);
}

/** A string of little flags round the eaves. */
function bunting(t, w, y) {
  const n = Math.floor(w.len / 0.5);
  for (let k = 0; k < n; k++) {
    const l = k * w.len / n, r = l + 0.34, sag = Math.sin(((l % 3) / 3) * Math.PI) * 0.25;
    tri(t, wallAt(w, l, 0.55, y - sag), wallAt(w, r, 0.55, y - sag), wallAt(w, (l + r) / 2, 0.95, y - sag - 0.3), BLOOMS[k % BLOOMS.length]);
  }
}

/**
 * out: { walls, windows, trim, fine }, any of them missing. world is only needed for detail.
 */
export function building(out, world, b, index) {
  const { at, drop } = footing(b.p);
  level(at, () => build(out, world, b, index, at, drop));
}
function build(out, world, b, index, at, drop) {
  const random = rng(SEED + 7001 + index);
  const pick = list => list[Math.floor(random() * list.length)];
  const p = b.p, winding = areaOf(p) > 0 ? 1 : -1, size = Math.abs(areaOf(p)), vinny = isVinny(b);
  // r, where the laser survey could tell: [0 flat, 1 gabled, 2 hipped; the ridge's direction in degrees; height of the eaves]
  const known = b.r, pitched = known ? known[0] > 0 : b.k !== 'r' && b.k !== 'o' && size < 420;
  const local = styleOf(p[0], p[1], size, index), plain = vinny || 'cog'.includes(b.k || '-');
  const wall = vinny ? VINNY.wall : b.k === 'c' ? 0xc8bda6 : b.k === 'o' ? 0x9a9284 : local.wall;
  const roof = vinny ? VINNY.roof : b.k === 'c' ? 0x55606e : local.roof;
  const wallKind = plain || local.pale ? KIND.render : KIND.brick;
  const style = {
    timber: !plain && local.timber, hung: !plain && pitched && local.hung ? shaded(roof, 1.08) : null,
    lintel: shaded(wall, 0.8), frame: random() < 0.8 ? 0xf4f1e8 : 0x3a3a48, door: pick(DOORS), awning: pick(AWNINGS), bloom: pick(BLOOMS),
    porch: random() < 0.55 ? shaded(roof, 1.25) : null, boxes: random() < 0.25,
  };
  // the ridge runs along the longest wall
  let ux = 1, uz = 0, longest = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
    if (len > longest) { longest = len; ux = (p[i] - p[j]) / len; uz = (p[i + 1] - p[j + 1]) / len; }
  }
  if (known && known[0]) { ux = Math.cos(known[1] * Math.PI / 180); uz = Math.sin(known[1] * Math.PI / 180); }
  const across = (x, z) => x * -uz + z * ux, along = (x, z) => x * ux + z * uz;
  const range = f => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < p.length; i += 2) { const v = f(p[i], p[i + 1]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return [lo, hi];
  };
  const wings = pitched ? wingsOf(p, ux, uz) : null, main = wings?.[0];
  if (main) { ux = main.ux; uz = main.uz; }
  const [lo, hi] = main ? [main.lo, main.hi] : range(across), [alo, ahi] = main ? [main.alo, main.ahi] : range(along);
  const half = (hi - lo) / 2 || 1, mid = (lo + hi) / 2;
  const eaves = !pitched ? b.h : known ? known[2] : b.h * 0.78;
  const rise = !pitched ? 0 : known ? Math.max(0.4, b.h - eaves) : Math.min(half * 0.75, 3.2);
  // a roof is the lowest of a few slopes: two make a gable, four a hipped roof
  const slopes = [
    { d: (x, z) => across(x, z) - lo, nx: uz, nz: -ux },
    { d: (x, z) => hi - across(x, z), nx: -uz, nz: ux },
  ];
  const chance = random() < 0.4;
  const hipped = pitched && (known ? known[0] === 2 : chance) && ahi - alo > (hi - lo) * 1.15;
  if (hipped) slopes.push({ d: (x, z) => along(x, z) - alo, nx: -ux, nz: -uz }, { d: (x, z) => ahi - along(x, z), nx: ux, nz: uz });
  const depth = (x, z) => Math.min(...slopes.map(s => s.d(x, z)));
  const top = (x, z) => eaves + rise * Math.max(0, Math.min(1, depth(x, z) / half));
  const wallTop = wings ? () => eaves : top;

  const front = world && !isNaN(b.h) && (out.trim || out.fine) ? frontWall(world, b) : null;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j], az = p[j + 1], bx = p[i], bz = p[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const tx = (bx - ax) / len, tz = (bz - az) / len, nx = winding * tz, nz = -winding * tx;
    // break the wall where the roof above it changes slope
    const cuts = [0, 1];
    if (pitched && !wings) for (let m = 0; m < slopes.length; m++) for (let n = m + 1; n < slopes.length; n++) {
      const va = slopes[m].d(ax, az) - slopes[n].d(ax, az), vb = slopes[m].d(bx, bz) - slopes[n].d(bx, bz);
      if (va * vb < 0) cuts.push(va / (va - vb));
    }
    cuts.sort((a, c) => a - c);
    const pts = cuts.map(c => [ax + (bx - ax) * c, az + (bz - az) * c]);
    for (let k = 0; k + 1 < pts.length; k++) {
      const [cx, cz] = pts[k], [dx, dz] = pts[k + 1];
      as(wallKind, () => quad(out.walls, [cx, -drop, cz], [dx, -drop, dz], [dx, wallTop(dx, dz), dz], [cx, wallTop(cx, cz), cz], wall));
      // the eaves stick out a little, which outlines the roof from above
      if (pitched && !wings) quad(out.trim, [cx, top(cx, cz), cz], [dx, top(dx, dz), dz], [dx + nx * 0.3, top(dx, dz) - 0.06, dz + nz * 0.3], [cx + nx * 0.3, top(cx, cz) - 0.06, cz + nz * 0.3], vinny ? VINNY.cream : shaded(roof, 0.62));
    }
    const w = { ax, az, tx, tz, nx, nz, len };
    const isFront = front && Math.abs(front.x - (ax + bx) / 2) < 0.01 && Math.abs(front.y - (az + bz) / 2) < 0.01;
    windowsAndFront(out, w, b, eaves, isFront, style);
    if (out.fine && len > 2.6 && b.k !== 'o') {
      panel(out.fine, w, 0, len, 0, 0.35, 0.05, shaded(wall, 0.62));                       // plinth
      if (pitched) {
        panel(out.fine, w, 0, len, eaves - 0.16, eaves - 0.02, 0.14, 0x2b2a30);           // gutter, and its downpipe
        panel(out.fine, w, 0.18, 0.3, 0, eaves - 0.1, 0.12, 0x2b2a30);
      }
    }
    if (vinny && len > 3) bunting(out.fine, w, eaves);
  }

  if (wings) {
    const look = { eaves, steep: rise / half, most: Math.max(rise, 0.4), hipped, roof, wall, wallKind, edge: vinny ? VINNY.cream : shaded(roof, 0.55) };
    for (const w of wings) wingRoof(out, w, look);
  } else if (pitched) roofSlopes(out, p, slopes, top, roof, half);
  else flatRoof(out, p, b, wall, size, random);

  if (pitched && size > 45 && (vinny || random() < 0.7)) {      // chimneys, on the ridge
    const ends = random() < 0.4 ? [0.2, 0.8] : [random() < 0.5 ? 0.2 : 0.8];
    for (const e of ends) {
      const a = alo + (ahi - alo) * e, x = a * ux - mid * uz, z = a * uz + mid * ux;
      if (!inPoly(p, x, z)) continue;
      const y = top(x, z);
      if (out.walls) (b.chimneys ||= []).push([x, y + 1.6 + above(at, x, z), z]);      // for the smoke
      box(out.walls, x, z, ux, uz, 1, 0.65, y - 0.4, y + 1, 0x9c4a38);
      box(out.trim, x, z, ux, uz, 1.15, 0.8, y + 1, y + 1.12, 0xc9bda8);
      for (const s of [-0.25, 0.25]) box(out.fine, x + ux * s, z + uz * s, ux, uz, 0.26, 0.26, y + 1.12, y + 1.5, 0xd9774a);
    }
  }

  if (pitched && !vinny && size > 70 && random() < 0.35) {      // a dormer window
    const s = slopes[random() < 0.5 ? 0 : 1], e = alo + (ahi - alo) * (0.35 + random() * 0.3);
    const a = s === slopes[0] ? lo + half * 0.45 : hi - half * 0.45;
    const x = e * ux - a * uz, z = e * uz + a * ux;
    if (inPoly(p, x, z) && half > 2.4) {
      const y = top(x, z);
      box(out.trim, x, z, s.nx, s.nz, 1.3, 1.5, y - 0.6, y + 0.7, wall);
      box(out.trim, x + s.nx * 0.1, z + s.nz * 0.1, s.nx, s.nz, 1.6, 1.8, y + 0.7, y + 0.88, shaded(roof, 1.25));
      box(out.fine, x + s.nx * 0.65, z + s.nz * 0.65, s.nx, s.nz, 0.08, 0.9, y - 0.05, y + 0.55, 0x3d5166, 1);
    }
  }
}

/** For a building of no particular shape: one ridge over the lot. */
function roofSlopes(out, p, slopes, top, roof, half) {
  for (const s of slopes) {
    let face = p;
    for (const o of slopes) if (o !== s) face = clip(face, (x, z) => s.d(x, z) - o.d(x, z));
    if (face.length < 6) continue;
    const colour = roof;
    as(KIND.tiles, () => fill(out.walls, face, top, colour));
    if (!out.trim) continue;
    // a lighter line of ridge tiles wherever two slopes meet
    for (const o of slopes) {
      if (o === s) continue;
      const ridge = clip(face, (x, z) => o.d(x, z) - s.d(x, z) - 0.36);
      fill(out.trim, ridge, (x, z) => top(x, z) + 0.06, shaded(roof, 1.4));
    }
  }
}

function flatRoof(out, p, b, wall, size, random) {
  const colour = b.k === 'o' ? 0x9a9284 : FLAT[Math.floor(random() * FLAT.length)];
  as(KIND.tiles, () => fill(out.walls, p, b.h, colour));
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const edge = [p[j], p[j + 1], p[i], p[i + 1]];
    ribbon(out.walls, edge, 0.6, b.h + 0.05, wall, 0, false);
    ribbon(out.trim, edge, 0.18, b.h + 0.09, shaded(wall, 1.3), 0, false);
  }
  const spot = reach => {
    const i = 2 * Math.floor(random() * (p.length / 2));
    const x = p[i] + (random() - 0.5) * reach, z = p[i + 1] + (random() - 0.5) * reach;
    return [x, z, [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].every(([dx, dz]) => inPoly(p, x + dx, z + dz))];
  };
  if (size > 250) for (let k = 0; k < 3; k++) {
    const [x, z, ok] = spot(16);
    if (!ok) continue;
    block(out.walls, x, b.h, z, 2, 0.8, 1.6, 0xc9c9cf);
    for (const d of [-0.5, 0.5]) disc(out.fine, x + d, z, 0.38, b.h + 0.84, 0x55565f, 8);
  }
  if (size < 60 || b.k === 'o') return;
  for (let k = 0; k < Math.min(6, size / 60); k++) {
    const [x, z, ok] = spot(14), kind = random();
    if (!ok) continue;
    if (kind < 0.45) { block(out.trim, x, b.h, z, 1.8, 0.25, 1.2, 0xe4e6ea); block(out.fine, x, b.h + 0.25, z, 1.5, 0.05, 0.9, 0x6fa8c8); }
    else if (kind < 0.75) { disc(out.trim, x, z, 0.45, b.h + 0.2, 0x6d6e78, 8); disc(out.fine, x, z, 0.22, b.h + 0.24, 0x2f3038, 8); }
    else ribbon(out.fine, [x - 1.6, z, x + 1.6, z], 0.3, b.h + 0.06, shaded(colour, 0.82), 0, false);
  }
}
