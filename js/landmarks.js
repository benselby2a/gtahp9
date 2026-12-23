// The places you would know: the church, the station, the Town Hall, Bekonscot, the film school
// and Vinny & Ted. Extra drawing on top of their buildings; nothing here gets in your way.
import { rng, SEED, inPoly, nearSeg } from './util.js';
import { quad, tri, disc, ribbon, block, box, fill, level } from './mesh.js';
import { footing } from './hills.js';
import { L } from './ground.js';
import { frontWall, roadWalls, isVinny } from './buildings.js';
import { roadAt, buildingAt } from './world.js';

const STONE = 0xb9ae97, PALE = 0xd4c9b2, DARK = 0x2b2233, GOLD = 0xe2b43c, WHITE = 0xf4f1e8, RED = 0xd8433b;

const open = (world, x, y, room = 0.6) => !roadAt(world, x, y, 0, room) && !buildingAt(world, x, y);

/** A flat shape standing upright, facing (nx, nz): clock faces, boards, roundels. */
function upright(t, x, y, z, nx, nz, r, colour, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
    const at = q => [x - nz * Math.cos(q) * r, y + Math.sin(q) * r, z + nx * Math.cos(q) * r];
    tri(t, [x, y, z], at(a), at(b), colour);
  }
}
function clock(t, x, y, z, nx, nz, r) {
  upright(t, x, y, z, nx, nz, r * 1.18, DARK);
  upright(t, x + nx * 0.02, y, z + nz * 0.02, nx, nz, r, WHITE);
  block(t, x + nx * 0.08, y - 0.06, z + nz * 0.08, 0.1, r * 0.8, 0.1, DARK);
  quad(t, [x + nx * 0.08, y - 0.07, z + nz * 0.08], [x + nx * 0.08 - nz * r * 0.6, y - 0.07, z + nz * 0.08 + nx * r * 0.6],
    [x + nx * 0.08 - nz * r * 0.6, y + 0.07, z + nz * 0.08 + nx * r * 0.6], [x + nx * 0.08, y + 0.07, z + nz * 0.08], DARK);
}
const flagpole = (t, x, y, z, colour) => {
  block(t, x, y, z, 0.18, 3.6, 0.18, 0x444455);
  block(t, x + 0.85, y + 2.8, z, 1.5, 0.8, 0.12, colour);
};

/** A square tower with bell openings, clocks, battlements and a flag, and the churchyard. */
function church(t, world, b) {
  let x = 0, z = 0, far = 0, fx = 0, fz = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] / n; z += b.p[i + 1] / n; }
  for (let i = 0; i < b.p.length; i += 2) if (x - b.p[i] > far) { far = x - b.p[i]; fx = b.p[i]; fz = b.p[i + 1]; }
  const tx = fx + (x - fx) * 0.25, tz = fz + (z - fz) * 0.4, top = 20;
  block(t, tx, 0, tz, 6, top, 6, STONE);
  for (const y of [8, 14, top]) block(t, tx, y, tz, 6.6, 0.35, 6.6, PALE);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (const side of [-1.1, 1.1]) {      // bell openings, slatted
      const px = tx + nx * 3.02 - nz * side, pz = tz + nz * 3.02 + nx * side;
      for (let k = 0; k < 5; k++) block(t, px, 15.1 + k * 0.6, pz, nx ? 0.1 : 1.2, 0.34, nz ? 0.1 : 1.2, DARK);
    }
    clock(t, tx + nx * 3.06, 11.4, tz + nz * 3.06, nx, nz, 1.25);
    for (let k = -2; k <= 2; k += 2) block(t, tx + nx * 2.8 - nz * k, top + 0.3, tz + nz * 2.8 + nx * k, 0.9, 1, 0.9, STONE);
  }
  for (const [dx, dz] of [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]]) {
    block(t, tx + dx, top + 0.3, tz + dz, 0.8, 2.2, 0.8, PALE);
    block(t, tx + dx, top + 2.5, tz + dz, 0.35, 1, 0.35, PALE);
  }
  flagpole(t, tx, top, tz, RED);
  const random = rng(SEED + 907);
  let placed = 0;
  for (let tries = 0; placed < 60 && tries < 600; tries++) {
    const gx = x + (random() - 0.5) * 70, gz = z + (random() - 0.5) * 60;
    const px = Math.round(gx / 2.2) * 2.2, pz = Math.round(gz / 3) * 3;
    if (!open(world, px, pz, 2) || inPoly(b.p, px, pz)) continue;
    placed++;
    if (random() < 0.15) { block(t, px, 0, pz, 0.2, 1.4, 0.2, PALE); block(t, px, 0.9, pz, 0.8, 0.2, 0.2, PALE); }
    else block(t, px, 0, pz, 0.75, 0.6 + random() * 0.5, 0.22, random() < 0.5 ? 0x8d8a92 : PALE);
    block(t, px, 0, pz + 0.9, 0.8, 0.14, 1.3, 0x6f9e52);
  }
}

/** Platform canopies beside the tracks, a footbridge, and the station's name. */
function station(t, world, at) {
  let north = Infinity, south = -Infinity;
  for (const r of world.map.rails) {
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const n = nearSeg(at.x, at.y, r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]);
      if (n.d < 60) { north = Math.min(north, n.y); south = Math.max(south, n.y); }
    }
  }
  if (north > south) return;
  for (const [z, face] of [[north - 3.6, 1], [south + 3.6, -1]]) {
    for (let x = at.x - 42; x < at.x + 42; x += 6) {
      if (!open(world, x + 3, z, 0.5)) continue;
      block(t, x + 3, 0, z, 6, 0.5, 3.4, 0xb6b2b9);
      block(t, x + 3, 0.5, z + face * 1.6, 6, 0.04, 0.3, 0xf2c13c);       // mind the gap
      block(t, x + 0.4, 0.5, z - face * 0.6, 0.22, 2.9, 0.22, 0x2f5f4a);
      block(t, x + 3, 3.4, z - face * 0.5, 6, 0.2, 2.6, x % 12 < 6 ? 0x4a6b8a : 0x55789a);
      for (let k = 0; k < 6; k++) block(t, x + 0.5 + k, 3.05, z + face * 0.8, 0.5, 0.35, 0.08, WHITE);
    }
    // the name board and a clock
    for (const dx of [-30, 30]) {
      block(t, at.x + dx, 0, z - face * 1.4, 0.15, 3.6, 0.15, DARK);
      upright(t, at.x + dx, 4.3, z - face * 1.4, 0, face, 1, RED);
      upright(t, at.x + dx, 4.3, z - face * 1.38, 0, face, 0.62, WHITE);
      block(t, at.x + dx, 4.15, z - face * 1.36, 2.4, 0.3, 0.06, 0x1d3f8a);
    }
    block(t, at.x + 12, 0.5, z - face, 0.2, 3.4, 0.2, DARK);
    clock(t, at.x + 12, 4.3, z - face, 0, face, 0.65);
  }
  // the footbridge: stairs at each end, and a deck high enough for a train
  const x = at.x - 12, from = north - 4.5, to = south + 4.5, mid = (from + to) / 2, span = to - from;
  block(t, x, 5.2, mid, 2.6, 0.35, span, 0x7a4a3a);
  for (const side of [-1.3, 1.3]) block(t, x + side, 5.55, mid, 0.15, 1, span, 0x2f5f4a);
  for (const [z, way] of [[from, -1], [to, 1]]) {
    block(t, x, 0, z, 2.2, 5.2, 0.5, 0x9c4a38);
    for (let k = 1; k <= 6; k++) if (open(world, x + k * 0.9 + 1.2, z + way * 0.4, 0.2)) block(t, x + k * 0.9 + 0.8, 0, z, 0.9, 5.2 - k * 0.75, 2.2, 0x8d8a92);
  }
}

/** Columns and steps at the front, and a clock turret on the roof. */
function townHall(t, world, b) {
  const w = frontWall(world, b);
  if (!w) return;
  let x = 0, z = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] / n; z += b.p[i + 1] / n; }
  const out = d => [w.x + w.nx * d, w.y + w.ny * d], along = (p, s) => [p[0] + w.tx * s, p[1] + w.ty * s];
  for (const [d, h] of [[1.9, 0.16], [1.4, 0.32]]) box(t, ...out(d / 2), w.tx, w.ty, 7, d, 0, h, 0xd8d2c4);
  for (const s of [-3, -1, 1, 3]) box(t, ...along(out(1.1), s), w.tx, w.ty, 0.45, 0.45, 0.3, 4.6, WHITE);
  box(t, ...out(0.7), w.tx, w.ty, 7.2, 1.4, 4.6, 5.2, PALE);
  clock(t, ...[w.x + w.nx * 1.42], 6.4, w.y + w.ny * 1.42, w.nx, w.ny, 0.9);
  const top = b.h + 0.4;
  block(t, x, top, z, 3, 2.6, 3, WHITE);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) clock(t, x + nx * 1.54, top + 1.4, z + nz * 1.54, nx, nz, 0.8);
  block(t, x, top + 2.6, z, 3.4, 0.3, 3.4, PALE);
  for (let k = 0; k < 3; k++) block(t, x, top + 2.9 + k * 0.6, z, 2.4 - k * 0.7, 0.6, 2.4 - k * 0.7, 0x4f7a6a);
  flagpole(t, x, top + 4.7, z, 0x2f6fd0);
}

/** Bekonscot: very small houses, a church, a castle, a windmill and a railway that goes round. */
function bekonscot(t, map, random) {
  const park = map.areas.find(a => a.n === 'Bekonscot Model Village');
  if (!park) return;
  const xs = park.p.filter((_, i) => !(i % 2)), zs = park.p.filter((_, i) => i % 2);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) * 0.32, rz = (z1 - z0) * 0.32;
  const WALL = [0xc9785a, 0xe8dcc0, 0xd9b98a, 0xc25f4e, 0xc7d3cf], ROOF = [0x8a4436, 0x5a5862, 0x9b5540, 0x7d3f3a];
  const pick = list => list[Math.floor(random() * list.length)];
  const pond = [];
  for (let i = 0; i < 14; i++) pond.push(cx + Math.cos(i / 14 * 6.283) * 5, cz + Math.sin(i / 14 * 6.283) * 3.5);
  if (inPoly(park.p, cx, cz)) {
    fill(t, pond, 0.07, 0x58a9d8);
    for (const [dx, dz] of [[-2, 0.5], [1.6, -1]]) { block(t, cx + dx, 0.08, cz + dz, 1, 0.2, 0.45, WHITE); block(t, cx + dx, 0.28, cz + dz, 0.1, 0.7, 0.1, DARK); }
  }
  for (let x = x0; x < x1; x += 3.6) {
    for (let z = z0; z < z1; z += 3.6) {
      if (random() < 0.5 || !inPoly(park.p, x, z) || Math.hypot(x - cx, z - cz) < 6) continue;
      block(t, x, 0, z, 1.5, 0.9, 1.1, pick(WALL));
      block(t, x, 0.9, z, 1.7, 0.3, 1.3, pick(ROOF));
      block(t, x + 0.5, 1.2, z, 0.22, 0.4, 0.22, 0x9c4a38);
      if (random() < 0.3) block(t, x + 1.4, 0, z + 0.3, 0.24, 0.6, 0.24, pick([RED, 0x2f6fd0, 0x39a06a]));     // tiny people
    }
  }
  // the railway, its sleepers, a train and a station
  let last = null;
  for (let i = 0; i <= 72; i++) {
    const a = i / 72 * 6.283, p = [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz];
    if (last && inPoly(park.p, ...p)) {
      ribbon(t, [...last, ...p], 0.9, 0.09, 0x8a735a, 0, false);
      for (const side of [-0.25, 0.25]) ribbon(t, [...last, ...p], 0.1, 0.12, 0x4a4a52, side, false);
      if (i > 3 && i < 9) {
        const u = p[0] - last[0], v = p[1] - last[1], len = Math.hypot(u, v) || 1;
        box(t, ...p, u / len, v / len, Math.min(len * 0.85, 2), 0.6, 0.15, 0.85, i === 8 ? RED : 0x39a06a);
      }
    }
    last = p;
  }
  // a castle on one side and a church and windmill on the other
  const kx = cx + rx * 0.5, kz = cz - rz * 0.45;
  if (inPoly(park.p, kx, kz)) {
    block(t, kx, 0, kz, 3.4, 1.4, 3.4, 0x9a9284);
    for (const [dx, dz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) { block(t, kx + dx, 0, kz + dz, 1, 2.4, 1, STONE); block(t, kx + dx, 2.4, kz + dz, 0.7, 0.5, 0.7, RED); }
  }
  const mx = cx - rx * 0.5, mz = cz + rz * 0.45;
  if (inPoly(park.p, mx, mz)) {
    block(t, mx, 0, mz, 1.6, 2.4, 1.6, WHITE);
    block(t, mx, 2.4, mz, 1.8, 0.5, 1.8, 0x7d3f3a);
    for (const [w, d] of [[4, 0.4], [0.4, 4]]) block(t, mx, 2.95, mz, w, 0.12, d, 0x6b4a34);
    block(t, mx + 4, 0, mz, 1.4, 1.2, 2.2, STONE); block(t, mx + 4, 0, mz - 1.5, 0.9, 2.8, 0.9, STONE); block(t, mx + 4, 2.8, mz - 1.5, 0.5, 0.6, 0.5, 0x55606e);
  }
}

/** The film school: a giant clapperboard, lamps, a director's chair and a red carpet. */
function studios(t, world, b) {
  // the wall with the most clear ground in front of it: a road runs right past the front
  const room = w => [-6, -3, 0, 3, 6, 8.5].filter(s => Math.abs(s) <= w.len / 2 + 3 && open(world, w.x + w.tx * s + w.nx * 3.5, w.y + w.ty * s + w.ny * 3.5)).length;
  const w = roadWalls(world, b, 8).sort((a, c) => room(c) - room(a))[0];
  if (!w) return;
  const at = (s, d) => [w.x + w.tx * s + w.nx * d, w.y + w.ty * s + w.ny * d];
  // the carpet runs out from the door as far as there is no road
  let run = 0;
  while (run < 6 && open(world, ...at(0, run + 1), 1.1)) run += 0.5;
  if (run > 1) box(t, ...at(0, run / 2 + 0.3), w.nx, w.ny, run, 2.2, 0.03, 0.08, 0xc0283a);
  const [bx, bz] = at(-6, 3);
  if (open(world, bx, bz)) {
    box(t, bx, bz, w.tx, w.ty, 4, 0.4, 0.3, 2.7, DARK);
    for (let i = 0; i < 6; i++) box(t, ...at(-7.66 + i * 0.66, 3), w.tx, w.ty, 0.66, 0.42, 2.8, 3.4, i % 2 ? DARK : WHITE);
    for (const y of [1, 1.7]) box(t, ...at(-6, 3.22), w.tx, w.ty, 3.4, 0.05, y, y + 0.12, WHITE);
  }
  for (const s of [5, 8.5]) {
    const [x, z] = at(s, 3);
    if (!open(world, x, z)) continue;
    block(t, x, 0, z, 0.2, 3.2, 0.2, 0x55565f);
    block(t, x, 3.2, z, 1.1, 0.9, 0.9, DARK);
    upright(t, x + w.nx * 0.47, 3.65, z + w.ny * 0.47, w.nx, w.ny, 0.38, 0xfff3b0);
  }
  const [cx, cz] = at(3, 4.5);
  if (open(world, cx, cz)) { block(t, cx, 0, cz, 0.9, 0.7, 0.9, 0x6b4a34); block(t, cx, 0.7, cz, 1.1, 0.14, 1, RED); block(t, cx, 0.84, cz - 0.45, 1.1, 0.9, 0.12, RED); }
}

/** Tables and parasols along the front, and a hanging sign. */
function vinny(t, world, b) {
  const w = frontWall(world, b);
  if (!w) return;
  const at = (s, d) => [w.x + w.tx * s + w.nx * d, w.y + w.ty * s + w.ny * d];
  for (let s = -w.len / 2 + 1, k = 0; s < w.len / 2; s += 2.6, k++) {
    if (Math.abs(s) < 1.3) continue;      // leave the door clear
    const [x, z] = at(s, 2.6);
    if (!open(world, x, z, 0.3)) continue;
    block(t, x, 0.7, z, 0.9, 0.08, 0.9, 0xf6efd8);
    block(t, x, 0, z, 0.1, 2.2, 0.1, 0x6b4a34);
    for (const d of [-0.8, 0.8]) { block(t, x + w.tx * d, 0, z + w.ty * d, 0.45, 0.45, 0.45, 0x1f5a41); }
    disc(t, x, z, 1.05, 2.25, k % 2 ? 0x1f5a41 : 0xf6efd8, 8);
    disc(t, x, z, 0.3, 2.3, k % 2 ? 0xf6efd8 : 0x1f5a41, 8);
  }
  const [px, pz] = at(w.len / 2 - 0.2, 1.9);
  if (!open(world, px, pz, 0)) return;
  block(t, px, 0, pz, 0.14, 3.6, 0.14, DARK);
  upright(t, px, 3.2, pz, w.nx, w.ny, 0.8, 0x1f5a41);
  upright(t, px + w.nx * 0.03, 3.2, pz + w.ny * 0.03, w.nx, w.ny, 0.55, 0xf6efd8);
}

export function addLandmarks(tiles, world) {
  const map = world.map, pois = map.pois, random = rng(SEED + 2);
  const on = (x, y) => tiles.get(x, y, L.walls);
  const named = name => map.buildings.find(b => b.n === name);
  const nave = named('St Mary and All Saints'), hall = named('Town Hall'), school = named('Main Stage / Admin'), pub = map.buildings.find(isVinny);
  // each stands level, whatever the ground does
  const flat = (b, draw) => level(footing(b.p).at, () => draw(on(b.p[0], b.p[1]), world, b));
  if (nave) flat(nave, church);
  if (hall) flat(hall, townHall);
  if (school) flat(school, studios);
  if (pub) flat(pub, vinny);
  if (pois.station) station(on(pois.station.x, pois.station.y), world, pois.station);
  if (pois.bekonscot) bekonscot(on(pois.bekonscot.x, pois.bekonscot.y), map, random);
}
