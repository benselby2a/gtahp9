// Flat triangle lists that the fixed town is painted into, one per square tile and layer.
// Every drawing function accepts a missing list and does nothing, so the same code can
// build the plain town at the start and the close-up detail later.
import * as THREE from '../lib/three.module.min.js';
import { KIND } from './surfaces.js';
import { hill } from './hills.js';

export const TILE = 220;
/** Added to the size of things when asking whether they are in the picture: hills lift them. */
export const ROOM = 30;

export class Tiles {
  constructor() { this.tiles = new Map(); }
  get(x, y, layer) {
    const k = `${Math.floor(x / TILE)},${Math.floor(y / TILE)},${layer}`;
    let t = this.tiles.get(k);
    if (!t) this.tiles.set(k, t = list(layer));
    return t;
  }
}
export const list = layer => ({ layer, pos: [], col: [] });

const tmp = new THREE.Color();
let kind = KIND.plain;
let stand = null;
/** What everything drawn inside is made of. */
export function as(what, draw) { const was = kind; kind = what; draw(); kind = was; }
/** Everything drawn inside keeps level on a slope, as if the ground were at height h all round. */
export function level(h, draw) { const was = stand; stand = h; draw(); stand = was; }
/** How much higher a level thing standing at h is than the ground at x, z. */
export const above = (h, x, z) => h - hill(x, z);

export const shaded = (hex, k) => tmp.setHex(hex).multiplyScalar(k).getHex();

export function tri(t, a, b, c, colour, shade = 1) {
  if (!t) return;
  tmp.setHex(colour).multiplyScalar(shade);
  const r = Math.min(255, tmp.r * 255 + 0.5), g = Math.min(255, tmp.g * 255 + 0.5), bl = Math.min(255, tmp.b * 255 + 0.5);
  for (const v of [a, b, c]) { t.pos.push(v[0], stand === null ? v[1] : v[1] + stand - hill(v[0], v[2]), v[2]); t.col.push(r, g, bl, kind); }
}
// every face is double-sided, so winding never matters
export const quad = (t, a, b, c, d, colour, shade) => { tri(t, a, b, c, colour, shade); tri(t, a, c, d, colour, shade); };

export function fill(t, flat, y, colour, holes = []) {
  if (!t || flat.length < 6) return;
  const ring = p => { const out = []; for (let i = 0; i < p.length; i += 2) out.push(new THREE.Vector2(p[i], p[i + 1])); return out; };
  const outer = ring(flat), inner = holes.map(ring), all = outer.concat(...inner);
  const h = typeof y === 'function' ? y : () => y;
  for (const f of THREE.ShapeUtils.triangulateShape(outer, inner)) {
    const [a, b, c] = f.map(i => [all[i].x, h(all[i].x, all[i].y), all[i].y]);
    tri(t, a, b, c, colour);
  }
}

export function disc(t, x, z, r, y, colour, n = 8, turn = 0) {
  if (!t) return;
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2, b = turn + (i + 1) / n * Math.PI * 2;
    tri(t, [x, y, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r], colour);
  }
}

/** A line with width: roads, pavements, rails. */
export function ribbon(t, p, width, y, colour, offset = 0, round = true) {
  if (!t) return;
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

/** An end rounded enough that no corners show, even on a wide road. */
const cap = (t, x, z, r, y, colour) => disc(t, x, z, r, y, colour, r > 2 ? 24 : 8);

/**
 * The stretch of a road from point i of its line, joined smoothly to the next one.
 * Each stretch can go in its own tile.
 */
export function piece(t, p, i, width, y, colour) {
  if (!t) return;
  const h = width / 2, [ax, az, bx, bz, cx, cz] = p.slice(i, i + 6);
  ribbon(t, [ax, az, bx, bz], width, y, colour, 0, false);
  if (!i) cap(t, ax, az, h, y, colour);
  if (cx === undefined) return cap(t, bx, bz, h, y, colour);
  // fill the wedge left open on the outside of the bend
  const u = Math.atan2(bz - az, bx - ax), v = Math.atan2(cz - bz, cx - bx);
  const turn = Math.atan2(Math.sin(v - u), Math.cos(v - u));
  const from = u - Math.sign(turn) * Math.PI / 2, n = Math.ceil(Math.abs(turn) / 0.15);
  const at = k => [bx + Math.cos(from + turn * k / n) * h, y, bz + Math.sin(from + turn * k / n) * h];
  for (let k = 0; k < n; k++) tri(t, [bx, y, bz], at(k), at(k + 1), colour);
}

export function dashes(t, p, width, y, colour, on, off) {
  if (!t) return;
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

export const light = [-0.55, -0.83];
/** A box turned to face (ux, uz): `long` runs that way, `wide` across it. */
export function box(t, x, z, ux, uz, long, wide, y0, y1, colour, lid = 1.1) {
  if (!t) return;
  const at = (a, c, y) => [x + ux * a * long / 2 - uz * c * wide / 2, y, z + uz * a * long / 2 + ux * c * wide / 2];
  quad(t, at(-1, -1, y1), at(1, -1, y1), at(1, 1, y1), at(-1, 1, y1), colour, lid);
  for (const [a, b] of [[[-1, -1], [1, -1]], [[-1, 1], [1, 1]], [[-1, -1], [-1, 1]], [[1, -1], [1, 1]]]) {
    quad(t, at(a[0], a[1], y0), at(b[0], b[1], y0), at(b[0], b[1], y1), at(a[0], a[1], y1), colour);
  }
}
export const block = (t, x, y, z, w, h, d, colour) => box(t, x, z, 1, 0, w, d, y, y + h, colour);

/** A point along a wall: `along` from its start, `off` out from it. */
export const wallAt = (w, along, off, y) => [w.ax + w.tx * along + w.nx * off, y, w.az + w.tz * along + w.nz * off];
/** A flat piece of a wall, standing `off` out from it. */
export function panel(t, w, from, to, y0, y1, off, colour) {
  quad(t, wallAt(w, from, off, y0), wallAt(w, to, off, y0), wallAt(w, to, off, y1), wallAt(w, from, off, y1), colour);
}

/** Which way each flat face looks, four bytes a corner. The light works out which side you see. */
function facing(pos) {
  const out = new Int8Array(pos.length / 3 * 4);
  for (let i = 0, o = 0; i < pos.length; i += 9) {
    const ax = pos[i + 3] - pos[i], ay = pos[i + 4] - pos[i + 1], az = pos[i + 5] - pos[i + 2], bx = pos[i + 6] - pos[i], by = pos[i + 7] - pos[i + 1], bz = pos[i + 8] - pos[i + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, k = 127 / (Math.hypot(x, y, z) || 1);
    for (let v = 0; v < 3; v++, o += 4) { out[o] = Math.round(x * k); out[o + 1] = Math.round(y * k); out[o + 2] = Math.round(z * k); }
  }
  return out;
}

const SAG = 0.12;            // metres a flat piece of ground may miss the hill by
/** Whether a straight edge would leave the hill. A very long one can cross a valley and come out level. */
function sags(a, b, d) {
  if (d < 12) return false;
  if (d > 90) return true;
  const off = k => Math.abs(hill(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k) - a[3] - (b[3] - a[3]) * k);
  return Math.max(off(0.25), off(0.5), off(0.75)) > SAG;
}
const area = ([a, b, c]) => Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
/** Cuts big pieces of ground up small enough to follow the hills. */
function drape(t) {
  const pos = [], col = [], todo = [];
  for (let i = 0; i < t.pos.length; i += 9) {
    const c = t.col.slice(i / 9 * 12, i / 9 * 12 + 4);
    todo.push([0, 3, 6].map(k => [t.pos[i + k], t.pos[i + k + 1], t.pos[i + k + 2], hill(t.pos[i + k], t.pos[i + k + 2])]));
    while (todo.length) {
      const p = todo.pop();
      // each side decides for itself, so that the piece next door cuts it in the same place: no cracks
      const cut = [0, 1, 2].map(k => {
        const a = p[k], b = p[(k + 1) % 3];
        if (!sags(a, b, Math.hypot(a[0] - b[0], a[2] - b[2]))) return null;
        const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
        return [x, (a[1] + b[1]) / 2, z, hill(x, z)];
      });
      const n = cut.filter(Boolean).length;
      if (n && area(p) > 0.01) {
        // turned so that the uncut side comes last, or the only cut one first
        const r = n === 1 ? cut.findIndex(Boolean) : n === 2 ? (cut.findIndex(m => !m) + 1) % 3 : 0;
        const [a, b, d] = [p[r], p[(r + 1) % 3], p[(r + 2) % 3]], [m, o, q] = [cut[r], cut[(r + 1) % 3], cut[(r + 2) % 3]];
        if (n === 1) todo.push([a, m, d], [m, b, d]);
        else if (n === 2) todo.push([m, b, o], [a, m, o], [a, o, d]);
        else todo.push([a, m, q], [m, b, o], [q, o, d], [m, o, q]);
        continue;
      }
      for (const v of p) { pos.push(v[0], v[1], v[2]); col.push(...c); }
    }
  }
  return { ...t, pos, col };
}

/** ground: whether it lies on the hills, and has to bend with them. */
export function geometry(t, ground = false) {
  if (ground) t = drape(t);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(t.col), 4, true));
  g.setAttribute('normal', new THREE.BufferAttribute(facing(t.pos), 4, true));
  g.computeBoundingSphere();
  g.boundingSphere.radius += ROOM;
  return g;
}
