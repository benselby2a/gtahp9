// Builds the models of things that move out of coloured solids, with the light baked in.
import * as THREE from '../lib/three.module.min.js';
import { sunlit } from './sunlight.js';
import { KIND } from './surfaces.js';

export const material = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));

const tmp = new THREE.Color();
/** The light falls on the model itself, so it turns with it. */
const shade = (nx, ny, nz) => ny > 0.5 ? 1.08 : ny < -0.5 ? 0.5 : 0.76 + 0.04 * nx + 0.13 * nz + 0.3 * Math.max(0, ny);

/** The same light without the steps, for round things. */
const glow = (nx, ny, nz) => 0.76 + 0.04 * nx + 0.13 * nz + (ny > 0 ? 0.32 : 0.26) * ny;
const CREASE = 0.62;      // edges sharper than this (the cosine of the turn) stay sharp

/** Lit as if facing f, and remembering which way that is. */
const facing = (f, how = shade) => ({ k: how(...f), f });

/** fine: how many sides round things have, as a share of the most. madeOf: what each colour is (KIND). */
export function shapes(fine = 1, madeOf = () => KIND.plain) {
  const pos = [], col = [], nor = [];
  /** k: how light it is, or { k, f } for each corner of something round. */
  function tri(a, b, c, colour, k, kb = k, kc = k) {
    tmp.setHex(colour);
    const { r, g, b: bl } = tmp;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    let flat = null;
    for (const one of [k, kb, kc]) {
      const s = one.k ?? one, kind = madeOf(colour) / 255;
      if (!one.f && !flat) {
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        flat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const m = Math.hypot(...flat) || 1;
        flat = flat.map(q => q / m);
      }
      col.push(r * s, g * s, bl * s, kind);
      nor.push(...(one.f || flat));
    }
  }
  const sides = n => Math.max(6, Math.round(n * fine));
  /** A solid between two rings of [x, z] points (the same number of each), with a lid. */
  function loft(low, high, y0, y1, colour, lid = colour) {
    const n = low.length;
    let area = 0, cx = 0, cz = 0, hx = 0, hz = 0;
    for (let i = 0; i < n; i++) {
      const a = low[i], b = low[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
      cx += high[i][0] / n; cz += high[i][1] / n; hx += a[0] / n; hz += a[1] / n;
    }
    const turn = area > 0 ? 1 : -1;
    // which way each side faces, so that gentle corners can be shaded round
    const face = low.map((a, i) => {
      const b = low[(i + 1) % n], c = high[(i + 1) % n], d = high[i], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
      const nx = turn * dz / len, nz = -turn * dx / len;
      // how far the face leans back, so that sloping glass catches the sky
      const lean = ((a[0] + b[0] - d[0] - c[0]) / 2) * nx + ((a[1] + b[1] - d[1] - c[1]) / 2) * nz;
      const slant = Math.hypot(y1 - y0, lean) || 1, flat = (y1 - y0) / slant;
      return [nx * flat, Math.max(0, lean / slant), nz * flat];
    });
    const corner = (f, g) => {
      if (f[0] * g[0] + f[1] * g[1] + f[2] * g[2] < CREASE) return facing(f);
      const x = f[0] + g[0], y = f[1] + g[1], z = f[2] + g[2], len = Math.hypot(x, y, z);
      return facing([x / len, y / len, z / len]);
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, k = corner(face[i], face[(i + n - 1) % n]), l = corner(face[i], face[j]);
      const a = [low[i][0], y0, low[i][1]], b = [low[j][0], y0, low[j][1]], c = [high[j][0], y1, high[j][1]], d = [high[i][0], y1, high[i][1]];
      tri(a, b, c, colour, k, l, l); tri(a, c, d, colour, k, l, k);
      tri([cx, y1, cz], d, c, lid, 1.08);
    }
  }
  /** Something round all over, turned as if on a lathe: rings of [y, rx, rz, x and z off centre] from the bottom up. */
  function turned(x, z, rings, colour, sidesFull = 16) {
    const n = sides(sidesFull), at = (r, i) => { const a = i / n * Math.PI * 2; return [x + (r[3] || 0) + Math.cos(a) * r[1], r[0], z + (r[4] || 0) + Math.sin(a) * r[2]]; };
    const light = rings.map((r, q) => {
      const up = rings[Math.min(q + 1, rings.length - 1)], down = rings[Math.max(q - 1, 0)], rise = up[0] - down[0], lean = (down[1] + down[2] - up[1] - up[2]) / 2;
      return i => {
        const a = i / n * Math.PI * 2, nx = Math.cos(a) / Math.max(r[1], 0.001), nz = Math.sin(a) / Math.max(r[2], 0.001), m = Math.hypot(nx, nz);
        const len = Math.hypot(rise, lean) || 1;
        return facing([nx / m * rise / len, lean / len, nz / m * rise / len], glow);
      };
    });
    for (let q = 0; q + 1 < rings.length; q++) for (let i = 0; i < n; i++) {
      const a = at(rings[q], i), b = at(rings[q], i + 1), c = at(rings[q + 1], i + 1), d = at(rings[q + 1], i), k = light[q], l = light[q + 1];
      tri(a, b, c, colour, k(i), k(i + 1), l(i + 1)); tri(a, c, d, colour, k(i), l(i + 1), l(i));
    }
    const top = rings.at(-1), low = rings[0];
    for (let i = 0; i < n; i++) {
      if (top[1] > 0.02) tri([x + (top[3] || 0), top[0], z + (top[4] || 0)], at(top, i), at(top, i + 1), colour, 1.08);
      if (low[1] > 0.02) tri([x + (low[3] || 0), low[0], z + (low[4] || 0)], at(low, i), at(low, i + 1), colour, 0.5);
    }
  }
  const rect = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  const ring = (x, z, rx, rz, n) => Array.from({ length: n }, (_, i) => {
    const a = (i + 0.5) / n * Math.PI * 2;
    return [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
  });
  return {
    loft, rect, ring, turned,
    /** A ball, or an egg. */
    ball(x, y, z, rx, ry, rz, colour, n = 12) {
      const m = Math.max(4, Math.round(n * fine / 2));
      turned(x, z, Array.from({ length: m + 1 }, (_, i) => { const a = -Math.PI / 2 + i / m * Math.PI, c = Math.max(0.0005, Math.cos(a)); return [y + Math.sin(a) * ry, rx * c, rz * c]; }), colour, n);
    },
    /** A box with its corners and top edge rounded off by r. */
    soft(x, y, z, w, h, d, r, colour, lid = colour) {
      const round = by => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], q) => [0, 1, 2, 3].map(i => {
        const a = (q + i / 3) * Math.PI / 2;
        return [x + sx * (w / 2 - r) + Math.cos(a) * (r - by), z + sz * (d / 2 - r) + Math.sin(a) * (r - by)];
      }));
      const full = round(0), y0 = y - h / 2, y1 = y + h / 2;
      loft(full, full, y0, y1 - r, colour);
      loft(full, round(r * 0.3), y1 - r, y1 - r * 0.3, colour);
      loft(round(r * 0.3), round(r), y1 - r * 0.3, y1, colour, lid);
    },
    box(x, y, z, w, h, d, colour, lid) { const r = rect(x, z, w, d); loft(r, r, y - h / 2, y + h / 2, colour, lid); },
    /** A rounded post or limb: `n` sides, from y0 up to y1, narrowing to `top` of its width. */
    post(x, z, rx, rz, y0, y1, colour, n = 8, top = 1, lid) {
      // the bigger it is, the more it shows its sides
      n = sides(Math.max(rx, rz) > 0.11 ? n * 2 : n + 2);
      loft(ring(x, z, rx, rz, n), ring(x, z, rx * top, rz * top, n), y0, y1, colour, lid);
    },
    /** A square bar from one point to another, for pillars, rails and handles. */
    strut(a, b, r, colour) {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d) || 1, f = d.map(v => v / len);
      const side = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      let u = cross(f, side); const m = Math.hypot(...u); u = u.map(v => v / m); const v = cross(f, u);
      const at = (p, i, j) => p.map((q, k) => q + (u[k] * i + v[k] * j) * r);
      for (const [i, j, k, l, n] of [[1, 1, 1, -1, u], [-1, -1, -1, 1, u.map(q => -q)], [1, -1, -1, -1, v.map(q => -q)], [-1, 1, 1, 1, v]]) {
        const s = shade(...n);
        tri(at(a, i, j), at(a, k, l), at(b, k, l), colour, s); tri(at(a, i, j), at(b, k, l), at(b, i, j), colour, s);
      }
    },
    /** A wheel on its side: round in x and y, `wide` along z. */
    wheel(x, y, z, r, wide, colour, hub, n = 26) {
      n = 2 * Math.round(sides(n) / 2);
      const at = (i, out, q) => { const a = (i + 0.5) / n * Math.PI * 2; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + out]; };
      const spokes = Math.max(1, Math.round(n / 10));
      for (let i = 0; i < n; i++) {
        const k = [i, i + 1].map(j => { const a = (j + 0.5) / n * Math.PI * 2; return shade(Math.cos(a), Math.min(0.5, Math.sin(a)), 0); });
        const band = (z0, q0, z1, q1, c, k0, k1 = k0) => { tri(at(i, z0, q0), at(i + 1, z0, q0), at(i + 1, z1, q1), c, k0, k1, k1); tri(at(i, z0, q0), at(i + 1, z1, q1), at(i, z1, q1), c, k0, k1, k0); };
        const e = wide / 2;
        band(-e * 0.8, r, e * 0.8, r, colour, ...k);
        for (const s of [-1, 1]) {
          band(s * e * 0.8, r, s * e, r * 0.9, colour, k[0] * 1.15, k[1] * 1.15);       // the shoulder of the tyre
          band(s * e, r * 0.9, s * e, r * 0.7, colour, 0.85);
          band(s * e, r * 0.7, s * (e + 0.015), r * 0.62, hub, 1.05);                     // the rim
          band(s * (e + 0.015), r * 0.62, s * (e - 0.01), 0, i % (spokes * 2) < spokes ? hub : 0x4d5058, 0.95);
          band(s * (e + 0.03), r * 0.18, s * (e + 0.03), 0, hub, 1.08);
        }
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.computeBoundingSphere();
      g.boundingSphere.radius += 12;      // hills lift things
      return g;
    },
  };
}
