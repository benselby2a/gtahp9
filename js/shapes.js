// Builds the models of things that move out of coloured solids, with the light baked in.
import * as THREE from '../lib/three.module.min.js';

export const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });

const tmp = new THREE.Color();
/** The light falls on the model itself, so it turns with it. */
const shade = (nx, ny, nz) => ny > 0.5 ? 1.08 : ny < -0.5 ? 0.5 : 0.76 + 0.04 * nx + 0.13 * nz + 0.3 * Math.max(0, ny);

export function shapes() {
  const pos = [], col = [];
  function tri(a, b, c, colour, k) {
    tmp.setHex(colour).multiplyScalar(k);
    for (const v of [a, b, c]) { pos.push(v[0], v[1], v[2]); col.push(tmp.r, tmp.g, tmp.b); }
  }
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
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dx = low[j][0] - low[i][0], dz = low[j][1] - low[i][1], len = Math.hypot(dx, dz) || 1;
      const nx = turn * dz / len, nz = -turn * dx / len;
      // how far the face leans back, so that sloping glass catches the sky
      const lean = ((low[i][0] + low[j][0] - high[i][0] - high[j][0]) / 2) * nx + ((low[i][1] + low[j][1] - high[i][1] - high[j][1]) / 2) * nz;
      const rise = y1 - y0, slant = Math.hypot(rise, lean) || 1, flat = rise / slant;
      const k = shade(nx * flat, Math.max(0, lean / slant), nz * flat);
      const a = [low[i][0], y0, low[i][1]], b = [low[j][0], y0, low[j][1]], c = [high[j][0], y1, high[j][1]], d = [high[i][0], y1, high[i][1]];
      tri(a, b, c, colour, k); tri(a, c, d, colour, k);
      tri([cx, y1, cz], d, c, lid, 1.08);
    }
  }
  const rect = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  const ring = (x, z, rx, rz, n) => Array.from({ length: n }, (_, i) => {
    const a = (i + 0.5) / n * Math.PI * 2;
    return [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
  });
  return {
    loft, rect, ring,
    box(x, y, z, w, h, d, colour, lid) { const r = rect(x, z, w, d); loft(r, r, y - h / 2, y + h / 2, colour, lid); },
    /** A rounded post or limb: `n` sides, from y0 up to y1, narrowing to `top` of its width. */
    post(x, z, rx, rz, y0, y1, colour, n = 8, top = 1, lid) { loft(ring(x, z, rx, rz, n), ring(x, z, rx * top, rz * top, n), y0, y1, colour, lid); },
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
    wheel(x, y, z, r, wide, colour, hub, n = 14) {
      const at = (i, s, q = r) => { const a = (i + 0.5) / n * Math.PI * 2; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + s * wide / 2]; };
      for (let i = 0; i < n; i++) {
        const a = (i + 1) / n * Math.PI * 2, k = shade(Math.cos(a), Math.sin(a), 0);
        tri(at(i, -1), at(i + 1, -1), at(i + 1, 1), colour, k); tri(at(i, -1), at(i + 1, 1), at(i, 1), colour, k);
        for (const s of [-1, 1]) {
          tri([x, y, z + s * wide / 2], at(i, s), at(i + 1, s), colour, 0.8);
          tri([x, y, z + s * (wide / 2 + 0.01)], at(i, s * 1.04, r * 0.66), at(i + 1, s * 1.04, r * 0.66), i % 2 ? hub : 0x5d6068, 0.95);
          tri([x, y, z + s * (wide / 2 + 0.02)], at(i, s * 1.07, r * 0.2), at(i + 1, s * 1.07, r * 0.2), hub, 1.05);
        }
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeBoundingSphere();
      return g;
    },
  };
}
