// The kinds of car: curved bodies, windscreens, wheels that turn and steer, brake lights.
// How a car is moving is read off the screen's own copy of it, so rooms send nothing extra.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { CASTS, smudge } from './sunlight.js';
import { KIND } from './surfaces.js';
import { wrap, clamp, lerp } from './util.js';
import { isBig, bigGeometry } from './bigcars.js';
import { LIVERIES } from './text.js';
import { THE_POLICE } from './units.js';
import { policeMarkings, policeVan } from './policestyle.js';

export const PAINT = [0xd8433b, 0x2f6fd0, 0xf2c13c, 0x39a06a, 0xf3f1ea, 0x8a52b8];
const GLASS = 0x2d4256, SHINE = 0x7fa6c4, TYRE = 0x1d1b22, HUB = 0xb9bcc4, TRIM = 0x2a2830, BLUE = 0x1f4fc4, YELLOW = 0xe2f02c;
/** What shines, and how. */
const madeOf = c => c === GLASS ? KIND.glass : c === TYRE || c === TRIM ? KIND.plain : KIND.paint;
const WHEEL = { r: 0.36, wide: 0.36, out: 0.03 };      // out: how far the tyre stands proud of the car's side

/** Half outlines from the back to the front: [share of the length, share of the width]. */
const BODY = {
  hatch: [[-0.5, 0.34], [-0.47, 0.45], [-0.36, 0.49], [0.18, 0.49], [0.38, 0.46], [0.47, 0.39], [0.5, 0.25]],
  suv:   [[-0.5, 0.42], [-0.47, 0.49], [0.34, 0.5], [0.45, 0.47], [0.5, 0.36]],
  sport: [[-0.5, 0.4], [-0.45, 0.49], [-0.26, 0.5], [-0.02, 0.44], [0.22, 0.49], [0.36, 0.45], [0.46, 0.31], [0.5, 0.14]],
  van:   [[-0.5, 0.47], [-0.48, 0.5], [0.34, 0.5], [0.45, 0.46], [0.5, 0.36]],
  bus:     [[-0.5, 0.48], [-0.48, 0.5], [0.48, 0.5], [0.5, 0.47]],
  float:   [[-0.5, 0.47], [-0.48, 0.5], [0.46, 0.49], [0.5, 0.4]],
  tractor: [[-0.45, 0.45], [-0.3, 0.5], [0.1, 0.4], [0.48, 0.28], [0.5, 0.2]],
};
BODY.taxi = BODY.suv;
BODY.delivery = BODY.van;
BODY.police = BODY.watch = BODY.suv;
BODY.ambulance = BODY.van;
BODY.fire = BODY.bus;
const LIVERY = { police: 0xf3f1ea, watch: 0xd8f23c, ambulance: 0xf2d22c };
export const LIVERY_PAINT = [0x3f7a4a, 0xf08a28, 0x8fbf3c, 0x1f4f86, 0xf3f1ea, 0x1f5a41];   // in the order of the businesses
// cab: [rear, front] at the waist and at the roof, as shares of the length; h: its height
const CAB = {
  hatch: { low: [-0.41, 0.2], high: [-0.35, 0.02], h: 0.52, body: 0.56 },
  suv:   { low: [-0.46, 0.18], high: [-0.43, 0.04], h: 0.66, body: 0.7 },
  sport: { low: [-0.3, 0.14], high: [-0.17, -0.06], h: 0.36, body: 0.4 },
  taxi:  { low: [-0.44, 0.17], high: [-0.4, 0.04], h: 0.72, body: 0.62 },
};
CAB.police = CAB.watch = CAB.suv;
const isVan = type => type === 'van' || type === 'delivery' || type === 'ambulance';

/** A line eased through its points, with two more between each pair. */
const curves = new Map();
function curved(points) {
  if (curves.has(points)) return curves.get(points);
  const out = [], at = i => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i + 1 < points.length; i++) for (const t of [0, 1 / 3, 2 / 3]) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    out.push([0, 1].map(k => b[k] + t * ((c[k] - a[k]) / 2 + t * (a[k] - 2.5 * b[k] + 2 * c[k] - d[k] / 2 + t * (1.5 * (b[k] - c[k]) + (d[k] - a[k]) / 2)))));
  }
  out.push(points.at(-1));
  curves.set(points, out);
  return out;
}

function outline(half, len, wid, inset = 1) {
  const left = curved(half).map(([x, z]) => [x * len * inset, z * wid * inset]);
  return [...left, ...left.slice().reverse().map(([x, z]) => [x, -z])];
}
/** A six-cornered cab, pinched a little at each end. */
function cabRing(back, front, half) {
  const mid = (back + front) / 2;
  return [[back, half * 0.9], [mid, half], [front, half * 0.86], [front, -half * 0.86], [mid, -half], [back, -half * 0.9]];
}
const wheelSpots = (len, wid) => [1, -1].flatMap(end => [1, -1].map(side => ({ x: end * len * 0.31, z: side * (wid / 2 + WHEEL.out - WHEEL.wide / 2), front: end > 0 })));

BODY.dodgem = BODY.float;
const DODGEMS = [0xd8433b, 0x2f6fd0, 0xf2c13c, 0x39a06a];
/** A fairground dodgem: a rubber rim, a shell, somebody's head and the pole. */
function dodgemGeometry(spec, colour) {
  const l = spec.len, w = spec.wid, s = shapes(), paint = DODGEMS[colour % DODGEMS.length];
  const half = [[-0.5, 0.3], [-0.38, 0.48], [0.1, 0.5], [0.36, 0.42], [0.5, 0.18]];
  s.loft(outline(half, l, w), outline(half, l, w), 0.15, 0.4, TRIM, TRIM);
  s.loft(outline(half, l, w, 0.86), outline(half, l, w, 0.72), 0.4, 0.8, paint);
  s.post(-l * 0.1, 0, 0.3, 0.34, 0.8, 1.25, 0x4a4a58, 8, 0.8);
  s.post(-l * 0.1, 0, 0.24, 0.24, 1.25, 1.62, 0xf2c39a, 8, 0.85);
  s.box(l * 0.18, 0.98, 0, 0.08, 0.08, 0.5, TRIM);                                // wheel
  s.box(-l * 0.42, 1.6, 0, 0.07, 1.6, 0.07, 0xb9bcc4);
  s.box(-l * 0.42, 2.42, 0, 0.3, 0.06, 0.12, paint);
  return s.geometry();
}

/** Doors, arches, bumpers, grille, lights and the exhaust: what you see from behind and beside. */
function fittings(s, type, l, w, base, top, dark) {
  const van = isVan(type), sport = type === 'sport', side = w * 0.492;
  for (const z of [1, -1]) {
    for (const q of [0.31, -0.31]) s.wheel(l * q, WHEEL.r + 0.02, z * (w / 2 - 0.13), WHEEL.r + 0.1, 0.24, 0x17151b, 0x17151b);      // arches
    const doors = van ? [0.33, 0.13] : sport ? [0.13, -0.17] : [0.16, -0.06, -0.26];
    for (const x of doors) s.box(l * x, (base + top) / 2 + 0.06, z * side, 0.025, top - base - 0.3, 0.03, dark);
    for (let i = 1; i < doors.length; i++) s.box(l * doors[i] + 0.16, top - 0.2, z * (side + 0.02), 0.2, 0.045, 0.05, sport ? TRIM : 0xc9ccd4);      // handles
    s.box(0, base + 0.2, z * (side + 0.01), l * 0.42, 0.07, 0.04, TRIM);                    // rubbing strip
    s.box(l * 0.44, top - 0.1, z * w * (sport ? 0.33 : 0.42), 0.16, 0.13, 0.12, 0xf08a28);  // indicators
    s.box(-l * 0.49, top - 0.24, z * w * 0.33, 0.1, 0.08, 0.34, 0xf08a28);
    s.box(l * 0.5, base + 0.1, z * w * 0.26, 0.05, 0.1, 0.16, 0xf6f2d8);                     // fog lamps
  }
  // bumpers with a step in them, front and back
  for (const e of [1, -1]) {
    const half = e > 0 ? w * (sport ? 0.6 : 0.78) : w * 0.86;
    s.soft(e * (l / 2 - 0.03), base + 0.12, 0, 0.2, 0.22, half, 0.07, TRIM);
    s.box(e * (l / 2 - 0.03), base + 0.24, 0, 0.1, 0.05, half * 0.96, 0x4a4854);
  }
  const mouth = w * (sport ? 0.24 : 0.4);
  for (let i = 0; i < 3; i++) s.box(l / 2 - 0.02, top - 0.12 - i * 0.075, 0, 0.06, 0.035, mouth, i % 2 ? 0x8d9096 : 0x1d1b22);      // grille
  s.box(l / 2 + 0.02, top - 0.1, 0, 0.03, 0.09, 0.09, 0xd9dde4);
  s.box(-l / 2 + 0.02, top - 0.1, 0, 0.05, 0.04, w * 0.22, 0xc9ccd4);                        // boot handle
  s.box(-l / 2 + 0.02, top - 0.03, 0, 0.05, 0.02, w * 0.62, dark);
  for (const z of sport ? [w * 0.28, -w * 0.28] : [w * 0.3]) {      // tucked under the bumper
    s.box(-l / 2 + 0.02, base - 0.03, z, 0.2, 0.07, 0.09, 0x5d5b66);
    s.box(-l / 2 - 0.083, base - 0.03, z, 0.01, 0.04, 0.055, 0x0f0e12);
  }
  // the letters on the plates: too small to read, but they should be there
  for (const [x, y] of [[l / 2 + 0.035, base + 0.24], [-l / 2 - 0.035, base + 0.24]]) {
    for (const z of [-0.19, -0.12, -0.05, 0.06, 0.13, 0.2]) s.box(x, y, z, 0.012, 0.075, 0.04, 0x1d1b22);
  }
  if (!van) {
    const cab = CAB[type], up = top + cab.h;
    s.strut([l * cab.low[0] - 0.01, top + 0.05, 0.02], [l * lerp(cab.low[0], cab.high[0], 0.6) - 0.03, top + cab.h * 0.55, w * 0.2], 0.018, 0x17151b);      // back wiper
    s.strut([l * cab.high[0] + 0.12, up + 0.08, 0], [l * cab.high[0] - 0.12, up + 0.42, 0], 0.014, 0x17151b);                                              // aerial
    for (const z of [0.1, -0.32]) s.strut([l * cab.low[1] + 0.04, top + 0.03, w * z], [l * lerp(cab.low[1], cab.high[1], 0.45) + 0.05, top + cab.h * 0.45, w * (z + 0.2)], 0.016, 0x17151b);
  }
}

function bodyGeometry(type, spec, colour, wheels) {
  if (spec.toy) return dodgemGeometry(spec, colour);
  if (isBig(type)) return bigGeometry(type, spec);
  const l = spec.len, w = spec.wid, s = shapes(1, madeOf);
  const theirs = type === 'van' && colour === THE_POLICE;
  const paint = theirs ? 0xfbf8f0 : LIVERY[type] ?? (type === 'delivery' ? LIVERY_PAINT[colour % LIVERY_PAINT.length] : type === 'taxi' ? 0x2e2b36 : PAINT[colour % PAINT.length]);
  const dark = new THREE.Color(paint).multiplyScalar(0.78).getHex();
  if (wheels) for (const q of wheelSpots(l, w)) s.wheel(q.x, WHEEL.r, q.z, WHEEL.r, WHEEL.wide, TYRE, HUB);
  const half = BODY[type], body = isVan(type) ? 0.75 : CAB[type].body, base = 0.3, top = base + body;
  const full = outline(half, l, w, 0.98), waist = top - 0.16;
  s.loft(outline(half, l, w, 0.95), full, base, base + 0.18, TRIM, TRIM);       // the skirt
  // the sides swell a little, then turn in over rounded shoulders
  const belly = outline(half, l, w, 1), tall = waist - base - 0.18;
  s.loft(full, belly, base + 0.18, base + 0.18 + tall * 0.45, paint);
  s.loft(belly, full, base + 0.18 + tall * 0.45, waist, paint);
  [[0.98, 0], [0.968, 0.06], [0.945, 0.11], [0.915, 0.145], [0.88, 0.16]].forEach(([inset, y], i, all) => {
    if (i) s.loft(outline(half, l, w, all[i - 1][0]), outline(half, l, w, inset), waist + all[i - 1][1], waist + y, paint);
  });

  if (isVan(type)) {
    const back = outline([[-0.49, 0.45], [-0.47, 0.48], [0.14, 0.48]], l, w);
    s.loft(back, outline([[-0.48, 0.41], [-0.46, 0.44], [0.13, 0.44]], l, w), top, top + 1.15, paint);
    s.loft(cabRing(l * 0.15, l * 0.36, w * 0.45), cabRing(l * 0.15, l * 0.24, w * 0.4), top, top + 0.72, GLASS, paint);
    for (const x of [-0.36, -0.22, -0.08]) s.box(l * x, top + 1.17, 0, 0.14, 0.04, w * 0.74, 0xffffff);
    if (theirs) s.soft(l * 0.09, top + 1.27, 0, 0.32, 0.18, w * 0.62, 0.05, 0x2457d6);
    s.box(-l * 0.482, top + 0.58, 0, 0.05, 1.05, 0.05, TRIM);                   // the back doors
    for (const z of [w * 0.3, -w * 0.3]) s.box(l * 0.04, top + 1.19, z, 0.5, 0.06, 0.1, TRIM);
  } else {
    const cab = CAB[type], y = top + cab.h;
    s.loft(cabRing(l * cab.low[0], l * cab.low[1], w * 0.45), cabRing(l * cab.high[0], l * cab.high[1], w * 0.37), top, y, GLASS);
    // pillars between the windows, and a gutter over the doors
    const corners = (at, half) => [[l * at[0], half * 0.9], [l * (at[0] + at[1]) / 2, half], [l * at[1], half * 0.86]];
    const lowest = corners(cab.low, w * 0.45), highest = corners(cab.high, w * 0.37);
    for (const side of [1, -1]) {
      lowest.forEach(([x, z], i) => s.strut([x, top, z * side], [highest[i][0], y, highest[i][1] * side], i === 1 ? 0.035 : 0.05, paint));
      for (let i = 0; i < 2; i++) s.strut([highest[i][0], y, highest[i][1] * side], [highest[i + 1][0], y, highest[i + 1][1] * side], 0.03, dark);
    }
    // a domed roof
    const roof = k => { const mid = l * (cab.high[0] + cab.high[1]) / 2, long = l * (cab.high[1] - cab.high[0]) / 2 * k, wide = w * 0.385 * (0.35 + 0.65 * k);
      return Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), f = 1 / Math.pow(c ** 6 + q ** 6, 1 / 6); return [mid + c * f * long, q * f * wide]; }); };
    [[1, 0], [0.985, 0.035], [0.94, 0.065], [0.84, 0.085], [0.6, 0.097]].forEach(([k, up], i, all) => { if (i) s.loft(roof(all[i - 1][0]), roof(k), y + all[i - 1][1], y + up, paint); });
    if (type !== 'sport') for (const z of [w * 0.25, -w * 0.25]) s.box(l * 0.33, top + 0.012, z, l * 0.2, 0.025, 0.05, dark);      // bonnet creases
    if (type === 'sport') {
      for (const z of [0.2, -0.2]) {
        s.box(l * 0.3, top + 0.015, z, l * 0.34, 0.03, 0.2, 0xffffff);
        s.box(l * (cab.high[0] + cab.high[1]) / 2, y + 0.1, z, l * (cab.high[1] - cab.high[0]) * 0.8, 0.02, 0.2, 0xffffff);
        s.box(-l * 0.37, top + 0.015, z, l * 0.14, 0.03, 0.2, 0xffffff);
        s.box(-l * 0.45, top + 0.12, z * 3, 0.14, 0.24, 0.08, TRIM);
        s.box(l * 0.16, top + 0.02, z * 2.2, 0.3, 0.03, 0.12, TRIM);            // air vents
      }
      s.box(-l * 0.47, top + 0.27, 0, 0.36, 0.08, w, TRIM);                     // spoiler
    }
    if (type === 'taxi') {
      s.box(l * (cab.high[0] + cab.high[1]) / 2, y + 0.24, 0, 0.45, 0.26, 0.9, 0xf2c13c, 0xffe27a);
    }
    if (type === 'police') {
      // the light bar, under where js/troubleview.js flashes it
      const bar = l * 0.05;
      for (const z of [w * 0.24, -w * 0.24]) s.box(bar, y + 0.12, z, 0.16, 0.16, 0.08, TRIM);
      s.soft(bar, y + 0.25, 0, 0.34, 0.16, w * 0.68, 0.05, 0x2457d6);
      s.box(bar, y + 0.26, 0, 0.36, 0.17, 0.16, 0xf3f1ea);
    } else if (type === 'suv' || type === 'watch') {
      for (const z of [w * 0.29, -w * 0.29]) s.box(l * (cab.high[0] + cab.high[1]) / 2, y + 0.17, z, l * 0.44, 0.08, 0.09, TRIM);
      for (const x of [-0.3, -0.16, -0.02]) s.box(l * x, y + 0.17, 0, 0.09, 0.06, w * 0.6, TRIM);
      s.wheel(-l / 2 - 0.05, top - 0.15, 0, 0.3, 0.2, TYRE, HUB);
    }
  }
  // the markings, so that you know who is coming
  if (type === 'police') {      // two rows of checks along each side, and bars across the tail
    for (let i = 0; i < 9; i++) for (const row of [0, 1]) for (const z of [w / 2 + 0.02, -w / 2 - 0.02]) s.box(l * (i - 4) * 0.1, top - 0.17 - row * 0.17, z, l * 0.1, 0.17, 0.04, (i + row) % 2 ? YELLOW : BLUE);
    for (let i = 0; i < 4; i++) s.box(-l / 2 - 0.02, top - 0.42, (i - 1.5) * w * 0.2, 0.04, 0.16, w * 0.2, i % 2 ? YELLOW : 0xd8332b);
  }
  const band = { watch: [0x2f6a3c, 0x2f6a3c], ambulance: [0x2f8f55, 0x2f8f55] }[type];
  if (band) {
    for (let i = 0; i < 6; i++) for (const z of [w / 2 + 0.01, -w / 2 - 0.01]) s.box(-l * 0.36 + i * l * 0.14, top - 0.26, z, l * 0.14, 0.24, 0.04, band[i % 2]);
    s.box(l * 0.34, top + 0.02, 0, l * 0.18, 0.03, w * 0.5, band[0]);
  }
  if (type === 'ambulance') for (const [a, b] of [[0.9, 0.32], [0.32, 0.9]]) s.box(-l * 0.17, top + 1.2, 0, a, 0.05, b, 0x2f8f55);
  fittings(s, type, l, w, base, top, dark);
  const nose = isVan(type) ? l * 0.33 : l * CAB[type].low[1];
  for (const z of [1, -1]) {
    s.soft(nose - 0.05, top + 0.08, z * (w / 2 + 0.08), 0.16, 0.14, 0.24, 0.045, paint);     // wing mirrors, and their glass
    s.box(nose - 0.135, top + 0.075, z * (w / 2 + 0.08), 0.012, 0.09, 0.17, SHINE);
    const lamp = z * w * (type === 'sport' ? 0.17 : 0.26);
    s.soft(l / 2 - 0.1, top - 0.08, lamp, 0.23, 0.2, 0.38, 0.07, 0xd9dde4);
    for (const d of [0.08, -0.08]) s.ball(l / 2 + 0.005, top - 0.09, lamp + d, 0.03, 0.065, 0.065, 0xfff3b0, 12);
    s.soft(-l / 2 + 0.06, top - 0.1, z * w * 0.33, 0.17, 0.2, 0.37, 0.05, 0xb52a20, 0xc8352b);
    s.box(-l / 2 - 0.028, top - 0.06, z * w * 0.33, 0.01, 0.05, 0.28, 0xe8604a);
  }
  s.box(l / 2 + 0.01, base + 0.24, 0, 0.04, 0.14, 0.5, 0xf4f4f0);                // number plates
  s.box(-l / 2 - 0.01, base + 0.24, 0, 0.04, 0.14, 0.5, 0xf2c13c);
  return s.geometry();
}

const cache = new Map();
const cached = (key, make) => cache.get(key) || cache.set(key, make()).get(key);

// The name and slogan on a delivery van's roof, where they can be read from above.
function roofSign(spec, i) {
  const mesh = new THREE.Mesh(
    cached('roof', () => new THREE.PlaneGeometry(spec.len * 0.62, spec.wid * 0.82).rotateX(-Math.PI / 2)),
    cached('livery' + i, () => {
      const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), { name, slogan } = LIVERIES[i];
      canvas.width = 256; canvas.height = 136;
      c.fillStyle = '#' + LIVERY_PAINT[i].toString(16).padStart(6, '0');
      c.fillRect(0, 0, 256, 136);
      c.fillStyle = i === 4 ? '#1f4f86' : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const size = (text, px) => { c.font = `700 ${px}px 'Trebuchet MS', system-ui, sans-serif`; return Math.min(px, px * 244 / c.measureText(text).width); };
      c.font = `700 ${size(name, 46)}px 'Trebuchet MS', system-ui, sans-serif`;
      c.fillText(name, 128, slogan ? 46 : 68);
      if (slogan) {
        const words = slogan.split(' '), half = Math.ceil(words.length / 2);
        [words.slice(0, half), words.slice(half)].forEach((line, n) => {
          const text = line.join(' ');
          c.font = `700 ${size(text, 22)}px 'Trebuchet MS', system-ui, sans-serif`;
          c.fillText(text, 128, 90 + n * 26);
        });
      }
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshBasicMaterial({ map });
    }));
  mesh.position.set(-spec.len * 0.17, 2.25, 0);
  return mesh;
}

function shadowOf(type, spec) {
  const geometry = cached('shadow' + type, () => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(outline(BODY[type], spec.len + 0.2, spec.wid + 0.25).map(([x, z]) => new THREE.Vector2(x, z))));
    g.rotateX(Math.PI / 2);
    return g;
  });
  const m = new THREE.Mesh(geometry, smudge);
  m.position.set(0.35, 0.04, 0.45);
  return m;
}

/** A car facing +x. Parked, it is one piece; on the move its wheels come to life. */
export function carModel(type, spec, colour) {
  const key = type + colour;
  const group = new THREE.Group();
  const body = new THREE.Mesh(cached(key, () => bodyGeometry(type, spec, colour, true)), material);
  body.layers.enable(CASTS.moving);
  if (type === 'delivery') group.add(roofSign(spec, colour % LIVERIES.length));
  if (type === 'police') { const top = 0.3 + CAB.police.body; group.add(policeMarkings(spec, { roof: top + CAB.police.h + 0.11, bonnet: top + 0.03 })); }
  if (type === 'van' && colour === THE_POLICE) group.add(policeVan(spec, 1.05));
  group.add(shadowOf(type, spec), body);
  group.userData = { type, spec, colour, body, wheels: null, lamps: null, roll: 0, steer: 0, speed: 0, braking: 0, live: false };
  return group;
}

function tyreGeometry() {
  const s = shapes();
  s.wheel(0, 0, 0, WHEEL.r, WHEEL.wide, TYRE, HUB);
  // tread bars, which are what you see going round from above: all but flush, or they cut through the bodywork
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, x = Math.cos(a) * (WHEEL.r - 0.035), y = Math.sin(a) * (WHEEL.r - 0.035);
    s.box(x, y, 0, 0.08, 0.08, WHEEL.wide * 0.78, 0x4a4852);
  }
  return s.geometry();
}

function makeWheels(group) {
  const u = group.userData, geometry = cached('tyre', tyreGeometry);
  u.wheels = wheelSpots(u.spec.len, u.spec.wid).map(q => {
    const hub = new THREE.Group(), tyre = new THREE.Mesh(geometry, material);
    tyre.layers.enable(CASTS.moving);
    hub.position.set(q.x, WHEEL.r, q.z);
    hub.add(tyre);
    group.add(hub);
    return { hub, tyre, front: q.front };
  });
}

const lit = new THREE.MeshBasicMaterial({ color: 0xff3426 });
const glow = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.35, depthWrite: false });
function makeLamps(group) {
  const u = group.userData, l = u.spec.len, w = u.spec.wid;
  const top = 0.3 + (isVan(u.type) ? 0.75 : CAB[u.type]?.body ?? 0.8);
  u.lamps = new THREE.Group();
  const lamp = cached('lamp', () => new THREE.BoxGeometry(0.24, 0.24, 0.46));
  const pool = cached('pool', () => new THREE.CircleGeometry(0.55, 12).rotateX(-Math.PI / 2));
  for (const z of [w * 0.33, -w * 0.33]) {
    const bulb = new THREE.Mesh(lamp, lit), beam = new THREE.Mesh(pool, glow);
    bulb.position.set(-l / 2 + 0.05, top - 0.08, z);
    beam.position.set(-l / 2 - 0.45, 0.05, z);
    u.lamps.add(bulb, beam);
  }
  group.add(u.lamps);
}

/** Spins and steers the wheels and lights the brake lights, from how the car is moving. */
export function animateCar(group, car, dt, lively) {
  const u = group.userData;
  const speed = car.vx * Math.cos(car.a) + car.vy * Math.sin(car.a);
  const slowing = dt > 0 ? (Math.abs(u.speed) - Math.abs(speed)) / dt : 0;
  u.speed = speed;
  const driven = !!car.driver;
  // hold the lights on a moment so that they don't flicker
  u.braking = driven && Math.abs(speed) > 0.8 && slowing > 6 ? 0.18 : u.braking - dt;
  if (u.braking > 0 && !u.lamps && !u.spec.toy) makeLamps(group);
  if (u.lamps) u.lamps.visible = u.braking > 0;

  const live = lively && !isBig(u.type) && !u.spec.toy && (driven || Math.abs(speed) > 0.3);
  if (live !== u.live) {
    u.live = live;
    if (live && !u.wheels) makeWheels(group);
    u.body.geometry = cached(u.type + u.colour + (live ? 'bare' : ''), () => bodyGeometry(u.type, u.spec, u.colour, !live));
    for (const w of u.wheels || []) w.hub.visible = live;
  }
  if (!live) return;
  const turning = Math.abs(speed) > 1 ? wrap(car.a - car.pa) * 60 : 0;
  const want = Math.abs(speed) > 1 ? clamp(Math.atan(turning * u.spec.len * 0.62 / speed), -0.6, 0.6) : u.steer;
  u.steer += (want - u.steer) * Math.min(1, dt * 12);
  // capped, or the tread would seem to stand still or run backwards
  u.roll -= clamp(speed / WHEEL.r, -24, 24) * dt;
  for (const w of u.wheels) {
    if (w.front) w.hub.rotation.y = -u.steer;
    w.tyre.rotation.z = u.roll;
  }
}
