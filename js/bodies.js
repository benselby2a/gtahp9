// The shape of a person: one skin over a set of joints, so that knees and elbows bend without a
// gap. Everything is drawn standing at ease and facing +x; js/moves.js does the moving.
import * as THREE from '../lib/three.module.min.js';
import { shapes } from './shapes.js';

/** The joints: [what it hangs from, x, y, z] when standing at ease. */
export const JOINTS = [
  [-1, 0, 0.8, 0],                                                                        // 0 hips
  [0, 0, 0.92, 0], [1, 0, 1.54, 0],                                                       // 1 back, 2 head
  [1, 0, 1.42, -0.345], [3, 0, 1.12, -0.345], [1, 0, 1.42, 0.345], [5, 0, 1.12, 0.345],       // 3-6 shoulders and elbows
  [0, 0, 0.8, -0.14], [7, 0, 0.44, -0.14], [8, 0, 0.1, -0.14],                            // 7-9 hip, knee, ankle
  [0, 0, 0.8, 0.14], [10, 0, 0.44, 0.14], [11, 0, 0.1, 0.14],                             // 10-12
  [4, 0, 0.745, -0.345], [6, 0, 0.745, 0.345],                                             // 13, 14 knuckles
];
const SIDES = [-1, 1];
const BLUSH = new THREE.Color(0xe0604a), blushed = skin => new THREE.Color(skin).lerp(BLUSH, 0.16).getHex();
const shadeOf = (c, by = 0.6) => new THREE.Color(c).multiplyScalar(by).getHex();
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

function hairdo(s, y, hair, style) {
  if (style === 'bald') return;
  if (style === 'mohawk') {
    for (let i = 0; i < 6; i++) s.box(0.17 - i * 0.085, y + 0.55 - Math.max(0, i - 3) * 0.1, 0, 0.1, 0.3 - Math.abs(i - 2) * 0.03, 0.075, hair);
    return;
  }
  for (const z of [0.236, -0.236]) s.ball(0.04, y + 0.3, z, 0.06, 0.1, 0.03, hair, 8);                  // sideburns
  s.ball(0.12, y + 0.44, 0.05, 0.13, 0.075, 0.17, hair, 14);                                            // fringe
  s.turned(-0.035, 0, [[y + 0.35, 0.25, 0.262], [y + 0.4, 0.257, 0.272], [y + 0.46, 0.225, 0.24], [y + 0.51, 0.15, 0.165], [y + 0.535, 0.01, 0.01]], hair, 18);
  s.turned(-0.12, 0, [[y + 0.1, 0.1, 0.17], [y + 0.15, 0.155, 0.23], [y + 0.26, 0.178, 0.258], [y + 0.42, 0.17, 0.25]], hair, 18);
  if (style === 'long') s.turned(-0.16, 0, [[y - 0.2, 0.09, 0.2], [y - 0.14, 0.13, 0.27], [y + 0.05, 0.155, 0.29], [y + 0.3, 0.15, 0.26]], hair, 18);
  if (style === 'bun') s.ball(-0.31, y + 0.42, 0, 0.13, 0.12, 0.13, hair, 14);
  if (style === 'bob') s.turned(-0.09, 0, [[y + 0.02, 0.17, 0.27], [y + 0.06, 0.2, 0.31], [y + 0.2, 0.21, 0.312], [y + 0.4, 0.2, 0.27]], hair, 20);
  if (style === 'ponytail') {
    s.post(-0.3, 0, 0.08, 0.08, y + 0.3, y + 0.42, 0xd8433b, 8);
    s.turned(-0.36, 0, [[y - 0.26, 0.02, 0.02], [y - 0.18, 0.06, 0.055], [y + 0.1, 0.1, 0.085], [y + 0.34, 0.09, 0.08], [y + 0.42, 0.04, 0.04]], hair, 12);
  }
  if (style === 'pigtails') for (const z of [0.35, -0.35]) {
    s.post(-0.08, z * 0.9, 0.06, 0.06, y + 0.24, y + 0.32, 0xd8433b, 8);
    s.turned(-0.08, z, [[y - 0.16, 0.015, 0.015], [y - 0.08, 0.055, 0.055], [y + 0.12, 0.095, 0.09], [y + 0.26, 0.07, 0.07], [y + 0.3, 0.02, 0.02]], hair, 12);
  }
  if (style === 'curly') {
    s.ball(-0.05, y + 0.46, 0, 0.26, 0.2, 0.29, hair, 18);
    for (let i = 0; i < 9; i++) {
      const a = 0.85 + i / 8 * (Math.PI * 2 - 1.7);
      s.ball(-0.04 + Math.cos(a) * 0.23, y + 0.36 + (i % 2) * 0.09, Math.sin(a) * 0.27, 0.115, 0.125, 0.115, hair, 10);
    }
    for (const [x, z] of [[0.1, 0.1], [0.1, -0.1], [-0.08, 0.17], [-0.08, -0.17], [-0.22, 0], [0, 0]]) s.ball(x, y + 0.6 - Math.hypot(x, z) * 0.35, z, 0.12, 0.1, 0.12, hair, 10);
  }
  if (style === 'spiky') for (const [x, z, h] of [[0.13, 0, 0.2], [0.06, 0.14, 0.18], [0.06, -0.14, 0.18], [-0.05, 0, 0.26], [-0.12, 0.16, 0.2], [-0.12, -0.16, 0.2], [-0.21, 0, 0.2]]) {
    s.post(x, z, 0.085, 0.085, y + 0.44, y + 0.46 + h, hair, 6, 0.1);
  }
}

function head(s, look) {
  const y = 1.58, { skin, hair, style, hat } = look, lip = shadeOf(skin, 0.72);
  // jaw, cheeks and crown
  s.turned(0, 0, [[y - 0.035, 0.09, 0.08, 0.05], [y, 0.15, 0.125, 0.035], [y + 0.05, 0.2, 0.175, 0.018], [y + 0.12, 0.232, 0.222, 0.004], [y + 0.2, 0.246, 0.243], [y + 0.28, 0.25, 0.248],
    [y + 0.36, 0.242, 0.242], [y + 0.42, 0.205, 0.21], [y + 0.465, 0.13, 0.135], [y + 0.485, 0.01, 0.01]], skin, 26);
  for (const z of [0.088, -0.088]) {
    s.ball(0.222, y + 0.262, z, 0.032, 0.05, 0.05, 0xffffff, 14);
    s.ball(0.243, y + 0.256, z * 0.94, 0.016, 0.034, 0.029, look.eyes || 0x4a3426, 12);
    s.ball(0.25, y + 0.256, z * 0.94, 0.012, 0.021, 0.018, 0x16100f, 10);
    s.ball(0.262, y + 0.27, z * 0.94 + 0.009, 0.005, 0.009, 0.008, 0xffffff, 6);                         // a glint in the eye
    s.turned(0.222, z, [[y + 0.29, 0.037, 0.055], [y + 0.306, 0.03, 0.047], [y + 0.318, 0.01, 0.02]], shadeOf(skin, 0.86), 12);      // eyelids
    s.soft(0.226, y + 0.348, z * 1.06, 0.045, 0.024, 0.105, 0.01, hair);                                 // eyebrows
    s.ball(-0.012, y + 0.215, z * 2.86, 0.052, 0.07, 0.026, skin, 12);                                   // ears
    s.ball(0.004, y + 0.215, z * 3.08, 0.028, 0.042, 0.014, shadeOf(skin, 0.8), 8);
    s.ball(0.2, y + 0.15, z * 1.5, 0.03, 0.036, 0.046, blushed(skin), 10);
  }
  // nose, nostrils, mouth and chin
  s.turned(0.245, 0, [[y + 0.145, 0.022, 0.03], [y + 0.165, 0.045, 0.042], [y + 0.19, 0.038, 0.034], [y + 0.25, 0.012, 0.02, -0.008]], skin, 12);
  s.soft(0.217, y + 0.088, 0, 0.032, 0.016, 0.09, 0.007, 0x7c3532);
  for (const [z, up] of [[0.05, 0.004], [0.064, 0.012], [0.074, 0.022]]) for (const q of SIDES) s.ball(0.214 - z * 0.1, y + 0.088 + up, z * q, 0.016, 0.0075, 0.012, 0x7c3532, 8);
  s.ball(0.217, y + 0.1, 0, 0.02, 0.009, 0.045, lip, 10);
  s.ball(0.216, y + 0.071, 0, 0.022, 0.013, 0.048, lip, 10);
  s.ball(0.175, y + 0.02, 0, 0.042, 0.032, 0.05, skin, 10);
  hairdo(s, y, hair, style);
  if (hat === 'cap') {
    s.turned(-0.02, 0, [[y + 0.38, 0.268, 0.268], [y + 0.45, 0.268, 0.268], [y + 0.52, 0.22, 0.22], [y + 0.56, 0.11, 0.11], [y + 0.57, 0.01, 0.01]], 0x2b4a8a, 18);
    s.soft(0.29, y + 0.405, 0, 0.24, 0.035, 0.32, 0.015, 0x1f3868);
    s.ball(-0.02, y + 0.575, 0, 0.028, 0.018, 0.028, 0x1f3868, 8);
  } else if (hat === 'bobble') {
    s.post(-0.02, 0, 0.275, 0.275, y + 0.35, y + 0.45, 0xd8433b, 12);
    s.turned(-0.02, 0, [[y + 0.45, 0.265, 0.265], [y + 0.52, 0.24, 0.24], [y + 0.6, 0.14, 0.14], [y + 0.63, 0.03, 0.03]], 0xf3f1ea, 18);
    s.ball(-0.02, y + 0.68, 0, 0.09, 0.085, 0.09, 0xd8433b, 12);
  } else if (hat === 'flatcap') {
    s.turned(0.03, 0, [[y + 0.4, 0.29, 0.275], [y + 0.45, 0.315, 0.29], [y + 0.5, 0.26, 0.25], [y + 0.53, 0.1, 0.1]], 0x7a6e56, 18);
    s.soft(0.28, y + 0.41, 0, 0.14, 0.03, 0.3, 0.012, 0x5f5542);
  }
}

function trunk(s, look) {
  const { shirt, clothes, trousers } = look, dark = shadeOf(shirt), under = shadeOf(trousers), dress = clothes === 'dress';
  // seat and waist, then a chest that widens to the shoulders
  s.turned(0, 0, [[0.72, 0.1, 0.18], [0.77, 0.165, 0.258, -0.01], [0.84, 0.186, 0.276, -0.012], [0.92, 0.172, 0.258]], dress ? shirt : trousers, 20);
  s.turned(0, 0, [[0.88, 0.185, 0.268], [0.96, 0.178, 0.258], [1.04, 0.182, 0.264], [1.14, 0.2, 0.288, 0.006], [1.25, 0.21, 0.306, 0.008], [1.36, 0.196, 0.312], [1.43, 0.168, 0.285, -0.006], [1.49, 0.125, 0.185, -0.012], [1.52, 0.09, 0.105, -0.01]], shirt, 24);
  s.turned(0, 0, [[1.46, 0.092, 0.096], [1.54, 0.082, 0.085], [1.62, 0.085, 0.088]], look.skin, 14);        // neck
  if (dress) {
    s.turned(0, 0, [[0.52, 0.33, 0.42], [0.54, 0.335, 0.425], [0.7, 0.265, 0.36], [0.92, 0.186, 0.272]], shirt, 22);
    s.post(0, 0, 0.192, 0.276, 0.93, 0.98, 0xf3f1ea, 14);
    s.turned(0, 0, [[1.48, 0.13, 0.17], [1.51, 0.125, 0.15], [1.53, 0.1, 0.115]], 0xf3f1ea, 16);
    return;
  }
  for (const z of [0.11, -0.11]) {
    s.soft(-0.182, 0.83, z, 0.035, 0.095, 0.105, 0.012, under);                                         // back pockets
    s.box(-0.2, 0.862, z, 0.012, 0.012, 0.1, shadeOf(trousers, 0.45));
  }
  s.post(0, 0, 0.19, 0.27, 0.885, 0.925, clothes === 'jumper' ? dark : 0x2a2226, 14);                    // hem or belt
  if (clothes === 'jacket') {
    // open at the front, over a pale shirt, with a collar and a hood down the back
    s.soft(0.192, 1.17, 0, 0.055, 0.52, 0.11, 0.015, 0xf3f1ea);
    for (const z of SIDES) {
      s.soft(0.197, 1.15, z * 0.072, 0.05, 0.5, 0.034, 0.012, dark);                                    // zip edges
      s.soft(0.135, 1.475, z * 0.095, 0.15, 0.085, 0.055, 0.02, dark);                                  // collar
      s.soft(0.18, 1.01, z * 0.17, 0.045, 0.022, 0.12, 0.008, dark);                                    // pockets
      s.box(0.215, 1.38, z * 0.05, 0.012, 0.13, 0.012, 0xf3f1ea);                                        // cords
    }
    s.turned(-0.15, 0, [[1.3, 0.05, 0.12], [1.34, 0.1, 0.19], [1.43, 0.115, 0.205], [1.49, 0.085, 0.165], [1.51, 0.03, 0.08]], shadeOf(shirt, 0.82), 16);
    s.box(-0.206, 1.1, 0, 0.012, 0.36, 0.014, dark);
    s.post(0, 0, 0.19, 0.272, 0.92, 0.965, dark, 16, 0.99);
  } else if (clothes === 'jumper') {
    s.post(0, 0, 0.187, 0.27, 0.92, 0.97, dark, 16, 0.985);
    for (const [y, rx, rz] of [[1.12, 0.199, 0.289], [1.2, 0.211, 0.303]]) s.post(0.006, 0, rx, rz, y, y + 0.04, 0xf3f1ea, 16, 1.02);       // stripes
    s.turned(-0.005, 0, [[1.49, 0.13, 0.175], [1.52, 0.118, 0.13], [1.55, 0.1, 0.105]], dark, 16);          // neck band
  } else if (clothes === 'hiviz') {
    s.turned(0.004, 0, [[0.96, 0.2, 0.28], [1.04, 0.2, 0.282], [1.14, 0.214, 0.302], [1.25, 0.223, 0.318], [1.36, 0.209, 0.318], [1.44, 0.16, 0.255]], 0xd8f23c, 22);
    for (const [y, rx, rz] of [[1.02, 0.208, 0.29], [1.18, 0.225, 0.316]]) s.post(0.004, 0, rx, rz, y, y + 0.05, 0xd9dde2, 18);
    for (const z of [0.15, -0.15]) s.soft(0, 1.31, z, 0.44, 0.26, 0.05, 0.015, 0xd9dde2);
    s.box(0.222, 1.17, 0, 0.012, 0.4, 0.016, 0x4a4a52);
  }
}

function arm(s, look, side) {
  const z = side * 0.345, sleeve = look.clothes === 'hiviz' ? 0xd8f23c : look.shirt, bare = look.clothes === 'dress', low = bare ? look.skin : sleeve;
  // forearm and upper arm in one, with enough rings to bend at the elbow
  s.turned(0, z, [[0.86, 0.062, 0.058], [0.92, 0.07, 0.066], [1, 0.08, 0.076], [1.05, 0.083, 0.078], [1.09, 0.082, 0.079], [1.13, 0.084, 0.081], [1.17, 0.086, 0.083], [1.22, 0.09, 0.087]], low, 16);
  s.turned(0, z, [[1.21, bare ? 0.104 : 0.091, bare ? 0.1 : 0.088], [1.3, 0.097, 0.09], [1.38, 0.1, 0.089, 0, -side * 0.014], [1.44, 0.09, 0.078, 0, -side * 0.036], [1.48, 0.052, 0.045, 0, -side * 0.06]], sleeve, 16);
  if (!bare) s.turned(0, z, [[0.855, 0.072, 0.067], [0.87, 0.08, 0.074], [0.9, 0.08, 0.074], [0.915, 0.072, 0.068]], look.clothes === 'hiviz' ? 0xd9dde2 : shadeOf(sleeve), 14);
  // palm, four fingers and a thumb
  s.turned(0.004, z, [[0.72, 0.045, 0.026], [0.745, 0.062, 0.034], [0.8, 0.058, 0.036], [0.84, 0.046, 0.04], [0.88, 0.05, 0.046]], look.skin, 12);
  s.turned(0.066, z - side * 0.008, [[0.715, 0.004, 0.006, 0.012], [0.73, 0.016, 0.017, 0.01], [0.77, 0.019, 0.019, 0], [0.81, 0.012, 0.016, -0.02]], look.skin, 8);
}

function fingers(s, look, side) {
  [-0.043, -0.015, 0.013, 0.04].forEach((x, i) => {
    const long = [0.062, 0.078, 0.082, 0.07][i];
    s.turned(x + 0.004, side * 0.345, [[0.735 - long, 0.004, 0.006, 0.004], [0.745 - long, 0.0125, 0.017, 0.003], [0.725, 0.0155, 0.021], [0.752, 0.0155, 0.024]], look.skin, 8);
  });
}

function leg(s, look, side) {
  const z = side * 0.14, bare = look.clothes === 'dress', c = bare ? look.skin : look.trousers;
  s.turned(0, z, [[0.13, 0.082, 0.08], [0.2, 0.09, 0.087], [0.3, 0.102, 0.097, -0.008], [0.37, 0.1, 0.098], [0.41, 0.1, 0.099, 0.004], [0.45, 0.102, 0.1, 0.006], [0.49, 0.104, 0.102, 0.003], [0.56, 0.112, 0.108],
    [0.66, 0.126, 0.12], [0.76, 0.14, 0.13], [0.84, 0.13, 0.118], [0.88, 0.08, 0.08]], c, 18);
  if (!bare) {
    s.turned(0, z, [[0.105, 0.092, 0.09], [0.12, 0.102, 0.099], [0.17, 0.1, 0.097], [0.185, 0.09, 0.088]], shadeOf(c, 0.85), 14);      // turn-ups
  } else s.turned(0, z, [[0.1, 0.088, 0.086], [0.2, 0.094, 0.091], [0.24, 0.096, 0.093]], 0xf3f1ea, 14);
}

function shoe(s, look, side) {
  const z = side * 0.14, pale = look.clothes === 'jumper', c = pale ? 0xf3f1ea : 0x2a2226, sole = pale ? 0x8d9096 : 0x6b4a34;
  s.turned(0.065, z, [[0, 0.19, 0.098], [0.012, 0.2, 0.106], [0.036, 0.2, 0.106], [0.042, 0.192, 0.1]], sole, 20);
  s.turned(0.065, z, [[0.036, 0.19, 0.1], [0.06, 0.188, 0.1, -0.002], [0.085, 0.165, 0.094, -0.02], [0.115, 0.125, 0.084, -0.05], [0.15, 0.092, 0.082, -0.064]], c, 18);
  s.turned(0.19, z, [[0.036, 0.075, 0.086], [0.065, 0.068, 0.078], [0.082, 0.04, 0.05]], pale ? 0xd9dde2 : 0x3d3236, 12);                // toe cap
  for (const x of [0.1, 0.135]) s.soft(x, 0.108 - (x - 0.1) * 0.6, z, 0.018, 0.02, 0.085, 0.006, pale ? 0x2f6fd0 : 0x8a7a7e);       // laces
}

/** Two joints share the skin round a bend: `bend` is its height, `soft` how far each way it spreads. */
const between = (upper, lower, bend, soft) => y => [upper, lower, smooth((bend + soft - y) / (soft * 2))];

/** The whole skin. fine: how many sides round things have, as a share of the most. */
export function bodyGeometry(look, fine = 1) {
  const parts = [], part = (draw, hold) => { const s = shapes(fine); draw(s); parts.push([s.geometry(), hold]); };
  part(s => trunk(s, look), between(1, 0, 0.93, 0.06));
  part(s => head(s, look), () => [2, 2, 0]);
  for (const side of SIDES) {
    const a = side < 0 ? 3 : 5, l = side < 0 ? 7 : 10;
    part(s => arm(s, look, side), between(a, a + 1, 1.12, 0.07));
    part(s => fingers(s, look, side), () => [side < 0 ? 13 : 14, 0, 0]);
    part(s => leg(s, look, side), between(l, l + 1, 0.44, 0.08));
    part(s => shoe(s, look, side), () => [l + 2, l + 2, 0]);
  }
  const total = parts.reduce((n, [g]) => n + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['color', 4], ['normal', 3]]) {
    const all = new Float32Array(total * size);
    let at = 0;
    for (const [g] of parts) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const index = new Uint8Array(total * 4), weight = new Float32Array(total * 4);
  let i = 0;
  for (const [g, hold] of parts) {
    const p = g.attributes.position;
    for (let v = 0; v < p.count; v++, i++) {
      const [a, b, k] = hold(p.getY(v));
      index[i * 4] = a; index[i * 4 + 1] = b;
      weight[i * 4] = 1 - k; weight[i * 4 + 1] = k;
    }
    g.dispose();
  }
  // broad or slight: everything but the head
  const p = out.attributes.position;
  for (let v = 0; v < total; v++) if (index[v * 4] !== 2) p.setZ(v, p.getZ(v) * look.build);
  out.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  return out;
}
