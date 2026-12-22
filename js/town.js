// Builds the fixed town: ground, roads, buildings, trees, hedges and bridges, in square tiles
// so that only what is on screen gets drawn.
import * as THREE from '../lib/three.module.min.js';
import { rng, SEED, inPoly, nearSeg } from './util.js';
import { DRIVE } from './world.js';

export const TILE = 220;
export const DECK_Y = 2.3;

export const COLOURS = {
  grass: 0x86bd5a, wood: 0x4f8a45, scrub: 0x6b9d4e, meadow: 0x9cc763, farm: 0xd8c172, yard: 0xc4ad85, dirt: 0xbfa882,
  res: 0x8fc163, com: 0xc3bcae, park: 0x82c25c, allot: 0xa8a860, paved: 0xc9c0b0, park_lot: 0x8f8c94, bays: 0x9b98a0,
  sport: 0x93d06a, pool: 0x4cc3ea, water: 0x58a9d8,
};
const BIG = ['wood', 'res', 'com', 'farm', 'meadow'];
const WALLS = [0xb8624a, 0xc9785a, 0xa85a48, 0xe8dcc0, 0xf1ece0, 0xd9b98a, 0xb9a18c, 0xc25f4e];
const ROOFS = [0x8a4436, 0x6e4a42, 0x5a5862, 0x9b5540, 0x4f5663, 0x7d3f3a];
const FLAT = [0x8d8a92, 0xa7a29c, 0x77787f, 0xb5aa98];

// ---------------------------------------------------------------- triangle lists
class Tiles {
  constructor() { this.tiles = new Map(); }
  get(x, y, layer) {
    const k = `${Math.floor(x / TILE)},${Math.floor(y / TILE)},${layer}`;
    let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, t = { layer, pos: [], col: [] });
    return t;
  }
}
const tmp = new THREE.Color();
function tri(t, a, b, c, colour, shade = 1) {
  tmp.setHex(colour).multiplyScalar(shade);
  for (const v of [a, b, c]) { t.pos.push(v[0], v[1], v[2]); t.col.push(tmp.r, tmp.g, tmp.b); }
}
// every face is double-sided, so winding never matters
const quad = (t, a, b, c, d, colour, shade) => { tri(t, a, b, c, colour, shade); tri(t, a, c, d, colour, shade); };

function fill(t, flat, y, colour, holes = []) {
  const ring = p => { const out = []; for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1])); return out; };
  const outer = ring(flat), inner = holes.map(ring), all = outer.concat(...inner);
  const h = typeof y === 'function' ? y : () => y;
  for (const f of THREE.ShapeUtils.triangulateShape(outer, inner)) {
    const [a, b, c] = f.map(i => [all[i].x, h(all[i].x, all[i].y), all[i].y]);
    tri(t, a, b, c, colour);
  }
}

function disc(t, x, z, r, y, colour, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
    tri(t, [x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], colour);
  }
}

/** A line with width: roads, pavements, rails. */
function ribbon(t, p, width, y, colour, offset = 0, round = true) {
  const h = width / 2;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const len = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / len, nz = (bx - ax) / len;
    const l = offset - h, r = offset + h;
    quad(t, [ax + nx * l, y, az + nz * l], [bx + nx * l, y, bz + nz * l], [bx + nx * r, y, bz + nz * r], [ax + nx * r, y, az + nz * r], colour);
    if (round && !offset) disc(t, bx, bz, h, y, colour, 8);
  }
  if (round && !offset) disc(t, p[0], p[1], h, y, colour, 8);
}

function dashes(t, p, width, y, colour, on, off) {
  let d = 0;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = -d; s < len; s += on + off) {
      const a = Math.max(0, s), b = Math.min(len, s + on);
      if (b > a) ribbon(t, [ax + (bx - ax) * a / len, az + (bz - az) * a / len, ax + (bx - ax) * b / len, az + (bz - az) * b / len], width, y, colour, 0, false);
    }
    d = (d + len) % (on + off);
  }
}

// ---------------------------------------------------------------- buildings
const light = [-0.55, -0.83];
const shadeOf = (nx, nz) => 0.82 + 0.2 * (nx * light[0] + nz * light[1]);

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

function areaOf(p) {
  let a = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1];
  return a / 2;
}

function building(walls, windows, b, random) {
  const p = b.p, out = areaOf(p) > 0 ? 1 : -1, size = Math.abs(areaOf(p));
  const pitched = b.k !== 'r' && b.k !== 'o' && size < 420;
  const wall = b.k === 'c' ? 0xc8bda6 : b.k === 'o' ? 0x9a9284 : WALLS[Math.floor(random() * WALLS.length)];
  const roof = b.k === 'c' ? 0x55606e : ROOFS[Math.floor(random() * ROOFS.length)];
  // the ridge runs along the longest wall
  let ux = 1, uz = 0, longest = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
    if (len > longest) { longest = len; ux = (p[i] - p[j]) / len; uz = (p[i + 1] - p[j + 1]) / len; }
  }
  const across = (x, z) => x * -uz + z * ux;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.length; i += 2) { const v = across(p[i], p[i + 1]); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const mid = (lo + hi) / 2, half = (hi - lo) / 2 || 1;
  const eaves = pitched ? b.h * 0.78 : b.h;
  const rise = pitched ? Math.min(half * 0.75, 3.2) : 0;
  const top = (x, z) => eaves + rise * (1 - Math.min(1, Math.abs(across(x, z) - mid) / half));

  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j], az = p[j + 1], bx = p[i], bz = p[i + 1], len = Math.hypot(bx - ax, bz - az);
    if (len < 0.05) continue;
    const nx = out * (bz - az) / len, nz = -out * (bx - ax) / len, shade = shadeOf(nx, nz);
    const pts = [[ax, az]];
    const va = across(ax, az) - mid, vb = across(bx, bz) - mid;
    if (pitched && va * vb < 0) pts.push([ax + (bx - ax) * va / (va - vb), az + (bz - az) * va / (va - vb)]);
    pts.push([bx, bz]);
    for (let k = 0; k + 1 < pts.length; k++) {
      const [cx, cz] = pts[k], [dx, dz] = pts[k + 1];
      quad(walls, [cx, 0, cz], [dx, 0, dz], [dx, top(dx, dz), dz], [cx, top(cx, cz), cz], wall, shade);
    }
    if (len < 2.6 || b.k === 'o' || b.k === 'g') continue;
    const n = Math.min(10, Math.floor(len / 2.6)), floors = eaves > 4 ? Math.min(3, Math.floor(eaves / 2.4)) : 1;
    const tx = (bx - ax) / len, tz = (bz - az) / len, shop = b.s || b.k === 'r';
    for (let k = 0; k < n; k++) {
      const c = (k + 0.5) * len / n;
      for (let f = 0; f < floors; f++) {
        const wide = shop && !f ? 0.95 : 0.55, y0 = f * 2.5 + (shop && !f ? 0.3 : 1), y1 = Math.min(eaves - 0.3, y0 + (shop && !f ? 1.8 : 1.1));
        if (y1 <= y0) continue;
        const x0 = ax + tx * (c - wide) + nx * 0.07, z0 = az + tz * (c - wide) + nz * 0.07;
        const x1 = ax + tx * (c + wide) + nx * 0.07, z1 = az + tz * (c + wide) + nz * 0.07;
        quad(windows, [x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], 0x3d5166, shade * 1.15);
      }
    }
  }

  if (pitched) {
    const a = clip(p, (x, z) => across(x, z) - mid), c = clip(p, (x, z) => mid - across(x, z));
    const lit = shadeOf(-uz, ux) > shadeOf(uz, -ux);
    if (a.length >= 6) fill(walls, a, top, shaded(roof, lit ? 0.85 : 1.15));
    if (c.length >= 6) fill(walls, c, top, shaded(roof, lit ? 1.15 : 0.85));
    if (size > 45 && random() < 0.6) {      // chimney
      const x = (p[0] + p[2] + p[4]) / 3, z = (p[1] + p[3] + p[5]) / 3;
      if (inPoly(p, x, z)) block(walls, x, top(x, z) - 0.3, z, 0.7, 1.3, 0.7, 0x9c4a38);
    }
  } else {
    const colour = b.k === 'o' ? 0x9a9284 : FLAT[Math.floor(random() * FLAT.length)];
    fill(walls, p, b.h, colour);
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) ribbon(walls, [p[j], p[j + 1], p[i], p[i + 1]], 0.6, b.h + 0.05, wall, 0, false);
    if (size > 250) for (let k = 0; k < 3; k++) {
      const x = p[0] + (random() - 0.5) * 16, z = p[1] + (random() - 0.5) * 16;
      if (inPoly(p, x, z) && inPoly(p, x + 2, z + 2)) block(walls, x, b.h, z, 2, 0.8, 1.6, 0xc9c9cf);
    }
  }
}
const shaded = (hex, k) => tmp.setHex(hex).multiplyScalar(k).getHex();

function block(t, x, y, z, w, h, d, colour) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
  quad(t, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], colour, 1.1);
  quad(t, [x0, y, z0], [x1, y, z0], [x1, y1, z0], [x0, y1, z0], colour, shadeOf(0, -1));
  quad(t, [x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], colour, shadeOf(0, 1));
  quad(t, [x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], colour, shadeOf(-1, 0));
  quad(t, [x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0], colour, shadeOf(1, 0));
}

function churchTower(t, b) {
  let x = 0, z = 0, far = 0, fx = 0, fz = 0;
  const n = b.p.length / 2;
  for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] / n; z += b.p[i + 1] / n; }
  for (let i = 0; i < b.p.length; i += 2) if (x - b.p[i] > far) { far = x - b.p[i]; fx = b.p[i]; fz = b.p[i + 1]; }
  const tx = fx + (x - fx) * 0.25, tz = fz + (z - fz) * 0.4;
  block(t, tx, 0, tz, 6, 19, 6, 0xb9ae97);
  for (const [dx, dz] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) block(t, tx + dx, 19, tz + dz, 0.9, 2, 0.9, 0xd4c9b2);
  block(t, tx, 19, tz, 0.3, 4, 0.3, 0x444455);
  block(t, tx + 0.8, 22.2, tz, 1.4, 0.8, 0.15, 0xe2b43c);
}

/** Bekonscot: a village of very small houses. */
function modelVillage(t, map, random) {
  const park = map.areas.find(a => a.n === 'Bekonscot Model Village');
  if (!park) return;
  const xs = park.p.filter((_, i) => !(i % 2)), zs = park.p.filter((_, i) => i % 2);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 4) {
    for (let z = Math.min(...zs); z < Math.max(...zs); z += 4) {
      if (random() < 0.55 || !inPoly(park.p, x, z)) continue;
      block(t, x, 0, z, 1.5, 0.9, 1.1, WALLS[Math.floor(random() * WALLS.length)]);
      block(t, x, 0.9, z, 1.7, 0.35, 1.3, ROOFS[Math.floor(random() * ROOFS.length)]);
    }
  }
}

// ---------------------------------------------------------------- the whole town
export function buildTown(world) {
  const map = world.map, random = rng(SEED + 2);
  const tiles = new Tiles(), group = new THREE.Group();
  // ground layers are painted in this order, over one another
  const L = { big: 0, mid: 1, small: 2, pave: 3, path: 4, road: 5, mark: 6, rail: 7, shadow: 8, walls: 20, windows: 21 };

  for (const a of map.areas) {
    const colour = a.q && a.k === 'park' ? COLOURS.park : COLOURS[a.k];
    if (colour === undefined) continue;
    const hard = ['paved', 'park_lot', 'bays', 'pool', 'water', 'sport', 'yard', 'dirt'].includes(a.k);
    const layer = BIG.includes(a.k) && a.z > 4000 ? L.big : hard || a.z < 1500 ? L.small : L.mid;
    fill(tiles.get(a.p[0], a.p[1], layer), a.p, 0, colour, a.i || []);
    if (a.k === 'bays') ribbon(tiles.get(a.p[0], a.p[1], L.mark), [...a.p, a.p[0], a.p[1]], 0.15, 0, 0xe8e8ea, 0, false);
  }

  for (const e of map.edges) {
    if (e.l) continue;
    // split long roads so that each piece lands in the right tile
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const p = e.p.slice(i, i + 4), t = l => tiles.get(p[0], p[1], l);
      if (!DRIVE.has(e.t) && e.t !== 'motorway') { ribbon(t(L.path), p, e.w, 0, 0xd6c6a2); continue; }
      if (e.t === 'motorway') {
        ribbon(t(L.pave), p, e.w + 3, 0, 0x8d9096);
        ribbon(t(L.road), p, e.w, 0, 0x55565f);
        dashes(t(L.mark), p, 0.25, 0, 0xf2f2f2, 4, 6);
        for (const side of [1, -1]) ribbon(t(L.mark), p, 0.2, 0, 0xf2f2f2, side * (e.w / 2 - 0.5), false);
        continue;
      }
      if (e.t === 'track') { ribbon(t(L.path), p, e.w, 0, 0xb8a37c); continue; }
      if (!e.d) ribbon(t(L.pave), p, e.w + 4, 0, 0xc4bfb6);
      ribbon(t(L.road), p, e.w, 0, e.d ? 0x87848c : 0x62626c);
      if (!e.d && !e.o && e.w >= 6.5) dashes(t(L.mark), p, 0.18, 0, 0xeeeade, e.w > 7 ? 4 : 2, e.w > 7 ? 3 : 5);
    }
  }

  for (const r of map.rails) {
    if (r.l) continue;
    const t = tiles.get(r.p[0], r.p[1], L.rail);
    ribbon(t, r.p, 3.4, 0, 0x9b8f7e, 0, false);
    dashes(t, r.p, 2.4, 0, 0x6d5642, 0.3, 0.7);
    for (const side of [0.75, -0.75]) ribbon(t, r.p, 0.14, 0, 0x4a4a52, side, false);
  }

  // shadows lie on the ground, cast to the south-east
  for (const b of map.buildings) {
    const d = Math.min(b.h, 10) * 0.45, p = b.p;
    const t = tiles.get(p[0], p[1], L.shadow);
    fill(t, p.map((v, i) => v + d * (i % 2 ? 0.8 : 0.6)), 0, 0x000000);
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      quad(t, [p[j], 0, p[j + 1]], [p[i], 0, p[i + 1]], [p[i] + d * 0.6, 0, p[i + 1] + d * 0.8], [p[j] + d * 0.6, 0, p[j + 1] + d * 0.8], 0x000000);
    }
  }

  for (const b of map.buildings) {
    const walls = tiles.get(b.p[0], b.p[1], L.walls), windows = tiles.get(b.p[0], b.p[1], L.windows);
    building(walls, windows, b, random);
    if (b.k === 'c' && b.n === 'St Mary and All Saints') churchTower(walls, b);
  }
  modelVillage(tiles.get(map.pois.bekonscot?.x || 0, map.pois.bekonscot?.y || 0, L.walls), map, random);

  // the edges of the world: a crash barrier by the M40, thick hedge elsewhere
  const p = map.bound;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), south = p[i + 1] > -300 && p[j + 1] > -300;
    for (let d = 0; d < len; d += 6) {
      const k = Math.min(len, d + 6);
      const seg = [p[j] + (p[i] - p[j]) * d / len, p[j + 1] + (p[i + 1] - p[j + 1]) * d / len, p[j] + (p[i] - p[j]) * k / len, p[j + 1] + (p[i + 1] - p[j + 1]) * k / len];
      const t = tiles.get(seg[0], seg[1], L.walls);
      if (south) {
        ribbon(tiles.get(seg[0], seg[1], L.shadow), seg, 3, 0, 0x000000, 0, false);
        ribbon(t, seg, 0.35, 0.8, d % 12 ? 0xd8dbe0 : 0xd4483c, 0, false);
        quad(t, [seg[0], 0.45, seg[1]], [seg[2], 0.45, seg[3]], [seg[2], 0.8, seg[3]], [seg[0], 0.8, seg[1]], 0xaab0b8);
      } else {
        ribbon(t, seg, 3.4, 1.6, d % 12 ? 0x3f7a3a : 0x478441);
        quad(t, [seg[0], 0, seg[1]], [seg[2], 0, seg[3]], [seg[2], 1.6, seg[3]], [seg[0], 1.6, seg[1]], 0x2f5c2d);
      }
    }
  }

  // closed roads: a striped barrier in front of the edge
  for (const [x, z, a, w] of map.closures) {
    const t = tiles.get(x, z, L.walls), cx = x - Math.cos(a) * 1.8, cz = z - Math.sin(a) * 1.8, n = Math.ceil(w / 0.9);
    for (let k = 0; k < n; k++) {
      const o = (k + 0.5) / n * w - w / 2;
      block(t, cx - Math.sin(a) * o, 0.5, cz + Math.cos(a) * o, 0.85, 0.7, 0.85, k % 2 ? 0xf4f4f0 : 0xe0453a);
    }
  }

  const flatMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  const shadowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, opacity: 0.18 });
  const solidMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const shadows = [], windows = [];
  for (const t of tiles.tiles.values()) {
    if (!t.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
    g.computeBoundingSphere();
    const ground = t.layer < L.walls;
    const mesh = new THREE.Mesh(g, t.layer === L.shadow ? shadowMat : ground ? flatMat : solidMat);
    mesh.renderOrder = ground ? t.layer - 20 : 0;
    // a see-through layer is normally drawn last: keep the shadows with the ground
    if (t.layer === L.shadow) { shadowMat.transparent = false; shadowMat.blending = THREE.CustomBlending; shadows.push(mesh); }
    if (t.layer === L.windows) windows.push(mesh);
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }

  const breakables = new Map();      // id -> { mesh, index, matrix }
  const trees = addTrees(world, group, breakables);
  addBarriers(world, group, breakables);
  const decks = addDecks(map, group);
  return { group, breakables, trees, shadows, windows, decks };
}

/** Hide something that has been smashed, or put it back. */
const gone = new THREE.Matrix4().makeScale(0, 0, 0);
export function setBroken(town, id, broken) {
  const b = town.breakables.get(id);
  if (!b) return;
  b.mesh.setMatrixAt(b.index, broken ? gone : b.matrix);
  b.mesh.instanceMatrix.needsUpdate = true;
}

function instanced(group, geometry, material, items, breakables) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => {
    mesh.setMatrixAt(i, it.matrix);
    mesh.setColorAt(i, it.colour);
    if (it.id !== undefined) breakables.set(it.id, { mesh, index: i, matrix: it.matrix });
  });
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

function canopy() {
  const pos = [], col = [];
  const add = (r, x, y, z, k) => {
    const g = new THREE.IcosahedronGeometry(r, 0).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      let up = 0, side = 0;
      for (let j = 0; j < 3; j++) { up += p.getY(i + j) / r / 3; side += (p.getX(i + j) * light[0] + p.getZ(i + j) * light[1]) / r / 3; }
      const s = k * (0.82 + 0.18 * up + 0.16 * side);
      for (let j = 0; j < 3; j++) { pos.push(p.getX(i + j) + x, p.getY(i + j) * 0.7 + y, p.getZ(i + j) + z); col.push(s, s, s); }
    }
  };
  add(1, 0, 0, 0, 1);
  add(0.6, -0.3, 0.45, -0.35, 1.18);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function addTrees(world, group, breakables) {
  const random = rng(SEED + 3), byTile = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const t of world.trees) {
    const k = `${Math.floor(t.x / TILE)},${Math.floor(t.y / TILE)}`;
    if (!byTile.has(k)) byTile.set(k, []);
    q.setFromAxisAngle(up, random() * 7);
    m.compose(new THREE.Vector3(t.x, 1.4 + t.crown * 0.6, t.y), q, new THREE.Vector3(t.crown, t.crown, t.crown));
    byTile.get(k).push({ id: t.id, matrix: m.clone(), colour: new THREE.Color([0x3f8a3c, 0x4f9a3f, 0x367a3a, 0x63a743, 0x8a9a3a][Math.floor(random() * 5)]), order: random() });
  }
  const geometry = canopy(), material = new THREE.MeshBasicMaterial({ vertexColors: true });
  return [...byTile.values()].map(items => {
    items.sort((a, b) => a.order - b.order);      // so thinning them out is even
    return instanced(group, geometry, material, items, breakables);
  });
}

function addBarriers(world, group, breakables) {
  const seen = new Set(), byTile = new Map(), random = rng(SEED + 4);
  const style = { hedge: [1.1, 1.2, [0x3d7538, 0x47833d]], fence: [0.18, 1.1, [0x8d6b47, 0x9c7a52]], wall: [0.45, 1.3, [0xa8705a, 0x9d6a56]] };
  for (const list of world.solids.map.values()) {
    for (const s of list) {
      if (!style[s.kind] || (s.kind === 'wall' && (s.oneSided || s.lv !== 0)) || seen.has(s)) continue;
      seen.add(s);
      const [thick, tall, colours] = style[s.kind];
      const m = new THREE.Matrix4().makeRotationY(-Math.atan2(s.by - s.ay, s.bx - s.ax));
      m.scale(new THREE.Vector3(s.len + thick * 0.5, tall, thick));
      m.setPosition((s.ax + s.bx) / 2, tall / 2, (s.ay + s.by) / 2);
      const k = `${Math.floor(s.ax / TILE)},${Math.floor(s.ay / TILE)}`;
      if (!byTile.has(k)) byTile.set(k, []);
      byTile.get(k).push({ id: s.id, matrix: m, colour: new THREE.Color(colours[Math.floor(random() * 2)]) });
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const shades = [0.75, 0.62, 1.15, 0.5, 0.85, 0.7], col = [];
  for (const s of shades) for (let i = 0; i < 4; i++) col.push(s, s, s);
  box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true });
  for (const items of byTile.values()) instanced(group, box, material, items, breakables);
}

/** Bridges, each with its own material so it can fade when you are under it. */
function addDecks(map, group) {
  const list = [];
  const make = (p, width, road, rail) => {
    const t = { pos: [], col: [] };
    if (rail) {
      ribbon(t, p, 3.6, DECK_Y, 0x9b8f7e, 0, false);
      dashes(t, p, 2.4, DECK_Y + 0.02, 0x6d5642, 0.3, 0.7);
      for (const side of [0.75, -0.75]) ribbon(t, p, 0.14, DECK_Y + 0.04, 0x4a4a52, side, false);
    } else {
      ribbon(t, p, width + 1.6, DECK_Y - 0.03, 0xc4bfb6, 0, false);
      ribbon(t, p, width, DECK_Y, road ? 0x6a6a74 : 0xd6c6a2, 0, false);
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, az, bx, bz] = p.slice(i, i + 4), len = Math.hypot(bx - ax, bz - az) || 1;
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (const side of [1, -1]) {
          const o = side * (width / 2 + 0.8);
          quad(t, [ax + nx * o, DECK_Y - 0.6, az + nz * o], [bx + nx * o, DECK_Y - 0.6, bz + nz * o], [bx + nx * o, DECK_Y + 0.6, bz + nz * o], [ax + nx * o, DECK_Y + 0.6, az + nz * o], 0xa4604c);
          ribbon(t, [ax, az, bx, bz], 0.45, DECK_Y + 0.6, 0xd9d2c4, o, false);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true }));
    mesh.renderOrder = 1;
    group.add(mesh);
    list.push({ mesh, p, half: width / 2 + 0.8 });
  };
  for (const e of map.edges) if (e.l) make(e.p, e.w, DRIVE.has(e.t), false);
  for (const r of map.rails) if (r.l) make(r.p, 3, false, true);
  return list;
}

export function underDeck(deck, x, y) {
  for (let i = 0; i + 3 < deck.p.length; i += 2) {
    if (nearSeg(x, y, deck.p[i], deck.p[i + 1], deck.p[i + 2], deck.p[i + 3]).d < deck.half + 1.5) return true;
  }
  return false;
}
