// The bus, the milk float and the tractor, which are nothing like a car.
import { shapes } from './shapes.js';
import { KIND as STUFF } from './surfaces.js';

const GLASS = 0x2d4256, TYRE = 0x1d1b22, HUB = 0xb9bcc4, TRIM = 0x2a2830;

/** Where the wheels go: [x, z, radius, width, steers]. */
function wheelsOf(type, l, w) {
  const z = w / 2 - 0.12;
  const pair = (x, r, wide, steer, out = z) => [[x, out, r, wide, steer], [x, -out, r, wide, steer]];
  if (type === 'bus' || type === 'fire') return [...pair(l * 0.34, 0.5, 0.36, true), ...pair(-l * 0.3, 0.5, 0.42, false)];
  if (type === 'float') return [...pair(l * 0.32, 0.3, 0.28, true), ...pair(-l * 0.3, 0.3, 0.3, false)];
  return [...pair(l * 0.34, 0.4, 0.3, true, z - 0.15), ...pair(-l * 0.22, 0.75, 0.5, false, w / 2 - 0.05)];
}

const lamps = (s, l, w, y) => {
  for (const z of [w * 0.34, -w * 0.34]) {
    s.box(l / 2, y, z, 0.12, 0.22, 0.34, 0xfff3b0, 0xfffbe0);
    s.box(-l / 2, y, z, 0.12, 0.22, 0.34, 0xa8241c, 0xc8352b);
  }
};

const BODIES = {
  bus(s, l, w) {
    const red = 0xc8352b;
    s.box(0, 0.75, 0, l, 0.7, w, red);
    s.box(0, 1.5, 0, l - 0.1, 0.8, w - 0.06, GLASS);
    for (let x = -l / 2 + 0.2; x < l / 2; x += 1.6) s.box(x, 1.5, 0, 0.14, 0.82, w - 0.02, red);
    s.box(0, 2.1, 0, l, 0.4, w, red, 0xf1ece0);
    for (const x of [-l * 0.25, l * 0.1]) s.box(x, 2.36, 0, 1.6, 0.14, w * 0.5, 0xd9d2c4);
    s.box(l / 2 - 0.02, 2.1, 0, 0.1, 0.28, w * 0.7, 0x1d1b22);
    lamps(s, l, w, 0.7);
  },
  fire(s, l, w) {
    const red = 0xd32f24, silver = 0xc9ccd4;
    s.box(0, 0.75, 0, l, 0.6, w, red);
    s.box(l * 0.33, 1.6, 0, l * 0.3, 1.1, w * 0.98, red);
    s.box(l * 0.41, 1.75, 0, l * 0.16, 0.55, w, GLASS);
    s.box(-l * 0.16, 1.55, 0, l * 0.66, 1.0, w, red, 0xb0261d);
    for (const z of [w * 0.22, -w * 0.22]) s.box(-l * 0.14, 2.2, z, l * 0.68, 0.1, 0.12, silver);       // the ladder
    for (let x = -0.44; x < 0.18; x += 0.09) s.box(l * x, 2.2, 0, 0.09, 0.08, w * 0.44, silver);
    for (const z of [w / 2 + 0.01, -w / 2 - 0.01]) s.box(-l * 0.05, 1.05, z, l * 0.9, 0.16, 0.04, 0xf2d22c);
    s.post(l * 0.22, 0, 0.16, 0.16, 2.1, 2.45, TRIM, 8);                                                // the water cannon
    s.box(l * 0.27, 2.42, 0, 0.7, 0.16, 0.16, silver);
    lamps(s, l, w, 0.75);
  },
  float(s, l, w) {
    const cream = 0xf4edd4, blue = 0x3f7fc0;
    s.box(0, 0.55, 0, l, 0.3, w, blue);
    s.box(l * 0.3, 1.25, 0, l * 0.36, 1.1, w * 0.94, cream);
    s.box(l * 0.38, 1.45, 0, l * 0.22, 0.5, w * 0.96, GLASS);
    s.box(l * 0.3, 1.86, 0, l * 0.42, 0.12, w, blue);
    for (let x = -0.4; x < 0.06; x += 0.13) for (const z of [-0.3, -0.1, 0.1, 0.3]) s.post(l * x, w * z, 0.11, 0.11, 0.7, 1.05, 0xffffff, 6, 0.6, 0xd8433b);
    for (const z of [w * 0.46, -w * 0.46]) for (const x of [-0.46, -0.2, 0.06]) s.box(l * x, 1.15, z, 0.07, 0.9, 0.07, TRIM);
    s.box(-l * 0.2, 1.66, 0, l * 0.62, 0.1, w, cream);
    lamps(s, l, w, 0.65);
  },
  tractor(s, l, w) {
    const green = 0x3f8a3c;
    s.box(l * 0.16, 0.95, 0, l * 0.6, 0.55, w * 0.42, green);
    s.box(l * 0.45, 0.95, 0, 0.1, 0.45, w * 0.38, TRIM);
    s.box(-l * 0.24, 0.9, 0, l * 0.36, 0.4, w * 0.52, green);
    s.box(-l * 0.22, 1.65, 0, l * 0.3, 1.1, w * 0.52, GLASS);
    s.box(-l * 0.22, 2.28, 0, l * 0.36, 0.14, w * 0.62, green);
    for (const z of [w * 0.38, -w * 0.38]) s.box(-l * 0.22, 1.6, z, l * 0.42, 0.14, w * 0.24, green);
    s.post(l * 0.24, w * 0.16, 0.09, 0.09, 1.2, 2.2, TRIM, 6);
    lamps(s, l * 0.9, w * 0.5, 1);
  },
};

export const isBig = type => type in BODIES;
export function bigGeometry(type, spec) {
  const s = shapes(1, c => c === GLASS ? STUFF.glass : c === TYRE || c === TRIM ? STUFF.plain : STUFF.paint);
  for (const [x, z, r, wide] of wheelsOf(type, spec.len, spec.wid)) s.wheel(x, r, z, r, wide, TYRE, type === 'tractor' ? 0xf2c13c : HUB);
  BODIES[type](s, spec.len, spec.wid);
  return s.geometry();
}
