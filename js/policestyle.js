// The Police: a beach patrol a long way from any beach. The swoopy pink lettering on the station's
// roof and signs, and what stands outside it. Its cars are normal British ones: their lettering is here too.
import { POLICE_SIGN as WORDS } from './text.js';
import * as THREE from '../lib/three.module.min.js';
import { quad, tri, disc, box, block, fill, wallAt, above, level, light } from './mesh.js';
import { frontWall } from './frontage.js';
import { open } from './clutter.js';
import { footing } from './hills.js';
import { inPoly } from './util.js';


const PINK = 0xe0246e, WHITE = 0xfbf8f0, AQUA = 0x8fd6d0, SAND = 0xead6a4, RED = 0xe0322c, ORANGE = 0xf2641e,
  TYRE = 0x23222a, WOOD = 0xc99a62, LEAF = 0x3f9a4a, LEAF2 = 0x58b65a;
/** What the building is painted. */
export const POLICE = { wall: WHITE, roof: 0xf3ead6, trim: AQUA, edge: PINK, awning: [PINK, WHITE] };

// ---------------------------------------------------------------- the lettering
const SHAPE = 1.8;      // how wide the lettering is for its height
// Georgia where there is one (iPhones, Windows), and otherwise the device's own serif; fattened, so they all match
const font = size => `italic 900 ${size}px Georgia, 'Noto Serif', 'Times New Roman', serif`;
/** Letters one by one down a curve that starts steep and flattens out, each smaller than the last. */
function drawPolice(c, x0, y0, wide, high, ink) {
  const S = 100, run = [];
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  let x = 0, y = 0;
  const put = (letters, size, turn, fat, tight) => [...letters].forEach((letter, i) => {
    c.font = font(S);
    const s = size(i), a = turn(i), m = c.measureText(letter), w = m.width / S * s * tight + fat * s * 0.5;
    run.push({ letter, s, a, x, y, fat, box: [-m.actualBoundingBoxLeft / S - fat / 2, m.actualBoundingBoxRight / S + fat / 2, -m.actualBoundingBoxAscent / S - fat / 2, m.actualBoundingBoxDescent / S + fat / 2] });
    x += Math.cos(a) * w; y += Math.sin(a) * w;
  });
  put(WORDS.the, () => 50, () => 0.17, 0.06, 1);
  x += 2; y += 58;
  put(WORDS.name, i => [150, 128, 120, 112, 105, 98][i] ?? 96, i => 0.36 - i * 0.05, 0.085, 0.93);
  const end = { x, y };
  x = end.x - 262; y = end.y - 4;
  put(WORDS.call, () => 28, i => 0.22 - i * 0.007, 0.035, 0.97);
  // fitted to the space, whatever font it turned out to be
  let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
  for (const q of run) for (const [i, j] of [[0, 2], [0, 3], [1, 2], [1, 3]]) {
    const u = q.box[i], v = q.box[j];
    const px = q.x + (u * Math.cos(q.a) - v * Math.sin(q.a)) * q.s, py = q.y + (u * Math.sin(q.a) + v * Math.cos(q.a)) * q.s;
    l = Math.min(l, px); r = Math.max(r, px); t = Math.min(t, py); b = Math.max(b, py);
  }
  const k = Math.min(wide / (r - l), high / (b - t));
  c.save();
  c.translate(x0 + (wide - (r - l) * k) / 2, y0 + (high - (b - t) * k) / 2);
  c.scale(k, k); c.translate(-l, -t);
  c.fillStyle = c.strokeStyle = ink;
  for (const q of run) {
    c.save();
    c.translate(q.x, q.y); c.rotate(q.a);
    c.font = font(q.s); c.lineWidth = q.s * q.fat;
    c.strokeText(q.letter, 0, 0); c.fillText(q.letter, 0, 0);
    c.restore();
  }
  c.restore();
}
const css = hex => '#' + hex.toString(16).padStart(6, '0');
/** The white board with the lettering on it. */
export function policeBoard(W, H) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), rim = Math.round(H * 0.035);
  canvas.width = W; canvas.height = H;
  c.fillStyle = css(AQUA); c.fillRect(0, 0, W, H);
  c.fillStyle = css(WHITE); c.fillRect(rim, rim, W - rim * 2, H - rim * 2);
  drawPolice(c, W * 0.04, H * 0.075, W * 0.92, H * 0.85, css(PINK));
  return canvas;
}
/** The lettering alone, to go on anything white: the station's roof. */
let paint = null;
function lettering() {
  if (paint) return paint;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  canvas.width = 1024; canvas.height = Math.round(1024 / SHAPE);
  c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
  drawPolice(c, 12, 12, canvas.width - 24, canvas.height - 24, '#fff');
  // how solid it is, not its colour: so its edges stay pink however small it gets
  const alphaMap = new THREE.CanvasTexture(canvas);
  alphaMap.anisotropy = 4;
  return paint = new THREE.MeshBasicMaterial({ color: PINK, alphaMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

// ---------------------------------------------------------------- on the cars
let decal = null;
/** Plain lettering on the roof and bonnet of a patrol car, which is otherwise a normal British one. Read from behind. */
export function policeMarkings({ len, wid }, { roof, bonnet }) {
  if (!decal) {
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), pos = [], uv = [];
    canvas.width = 512; canvas.height = 128;
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#fff'; c.font = '800 118px Arial, Helvetica, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(WORDS.cars, 256, 68, 496);
    for (const [x, y, w] of [[-len * 0.21, roof, wid * 0.36], [len * 0.33, bonnet, wid * 0.36]]) {
      const h = w / 4 * 1.3;
      pos.push(x - h, y, -w, x - h, y, w, x + h, y, w, x - h, y, -w, x + h, y, w, x + h, y, -w);
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
    const shape = new THREE.BufferGeometry(), alphaMap = new THREE.CanvasTexture(canvas);
    alphaMap.anisotropy = 4;
    shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    shape.computeBoundingSphere();
    shape.boundingSphere.radius += 12;      // hills lift things
    decal = [shape, new THREE.MeshBasicMaterial({ color: 0x1b3f9c, alphaMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })];
  }
  return new THREE.Mesh(...decal);
}

/** Their van, parked outside: the pink lettering along both sides and across the roof. top: where its box begins. */
export function policeVan({ len, wid }, top) {
  const pos = [], uv = [], high = 1.06, long = Math.min(high * SHAPE, len * 0.58), mid = -len * 0.17;
  const face = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
  for (const z of [1, -1]) {      // so that it always reads forwards
    const l = mid - z * long / 2, r = mid + z * long / 2, low = z * (wid * 0.48 + 0.02), up = z * (wid * 0.443 + 0.02);
    face([l, top + 0.05, low], [r, top + 0.05, low], [r, top + 0.05 + high, up], [l, top + 0.05 + high, up]);
  }
  const w = wid * 0.4, h = w / SHAPE * 1.5;
  face([mid - h, top + 1.21, -w], [mid - h, top + 1.21, w], [mid + h, top + 1.21, w], [mid + h, top + 1.21, -w]);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.computeBoundingSphere();
  shape.boundingSphere.radius += 12;
  return new THREE.Mesh(shape, lettering());
}

// ---------------------------------------------------------------- on the station
const BOARD = { wide: 4.9, slope: 0.6, out: 0.42, y: 3.85 };
/** Over the door: sloped to be read from above, upright from the street. And painted large across the roof. */
export function policeSign(wall, b) {
  const wide = BOARD.wide, deep = wide / SHAPE, { x, y, nx, ny } = wall;
  const map = new THREE.CanvasTexture(policeBoard(1024, Math.round(1024 / SHAPE)));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const front = new THREE.MeshBasicMaterial({ map }), side = new THREE.MeshBasicMaterial({ color: AQUA });
  front.defines = side.defines = { RIGID: '' };
  const shape = new THREE.BoxGeometry(wide, deep, 0.2);
  shape.clearGroups();
  shape.addGroup(0, 24, 0); shape.addGroup(24, 6, 1); shape.addGroup(30, 6, 0);
  const mesh = new THREE.Group(), board = new THREE.Mesh(shape, [side, front]);
  mesh.add(board);
  const place = (s, c, off, h) => {
    board.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(ny, 0, -nx), new THREE.Vector3(-nx * c, s, -ny * c), new THREE.Vector3(nx * s, c, ny * s)));
    board.position.set(x + nx * off, h + above(wall.at, x + nx * off, y + ny * off), y + ny * off);
  };
  const sin = Math.sin(BOARD.slope), cos = Math.cos(BOARD.slope);
  const lean = () => place(sin, cos, 0.1 + deep * cos / 2, b.h + 0.3 - deep * sin / 2);
  lean();
  const top = roofSpace(b), roof = lettering().clone(), flat = new THREE.PlaneGeometry(top.wide, top.wide / SHAPE);
  roof.defines = { RIGID: '' };
  const painted = new THREE.Mesh(flat, roof);
  painted.rotation.set(-Math.PI / 2, 0, -top.a);
  painted.position.set(top.x, b.h + 0.16 + above(wall.at, top.x, top.y), top.y);
  mesh.add(painted);
  let was = false;
  return {
    mesh,
    lie(up) {
      if (up === was) return;
      was = up;
      if (up) place(1, 0, BOARD.out, BOARD.y); else lean();
    },
    dispose() { map.dispose(); front.dispose(); side.dispose(); shape.dispose(); roof.dispose(); flat.dispose(); },
  };
}
/** The biggest lettering that fits on the roof, along its longest wall and as near as can be to north up. */
function roofSpace({ p }) {
  let ux = 1, uy = 0, longest = 0, best = null;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]);
    if (len > longest) { longest = len; ux = (p[i] - p[j]) / len; uy = (p[i + 1] - p[j + 1]) / len; }
  }
  if (ux < 0) { ux = -ux; uy = -uy; }
  const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5) for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.5) {
    for (let wide = best ? best.wide + 0.5 : 4; ; wide += 0.5) {
      const w = wide / 2 + 0.5, h = wide / SHAPE / 2 + 0.5;
      if (![[-w, -h], [0, -h], [w, -h], [w, h], [0, h], [-w, h]].every(([a, c]) => inPoly(p, x + ux * a - uy * c, y + uy * a + ux * c))) break;
      best = { x, y, wide, a: Math.atan2(uy, ux) };
    }
  }
  return best || { x: p[0], y: p[1], wide: 1, a: 0 };
}

// ---------------------------------------------------------------- outside the station
/** A ring lying flat (tyres) or standing against a wall (rescue rings), in stripes. */
function ring(t, at, r, thick, colours, n = 12) {
  for (let i = 0; i < n; i++) {
    const colour = colours[Math.floor(i / n * colours.length)];
    const p = (k, q, up) => { const a = k / n * Math.PI * 2; return at(Math.cos(a) * q, Math.sin(a) * q, up); };
    quad(t, p(i, r, thick), p(i + 1, r, thick), p(i + 1, r * 0.55, thick), p(i, r * 0.55, thick), colour, 1.15);
    quad(t, p(i, r, 0), p(i + 1, r, 0), p(i + 1, r, thick), p(i, r, thick), colour, 0.85);
    quad(t, p(i, r * 0.55, 0), p(i + 1, r * 0.55, 0), p(i + 1, r * 0.55, thick), p(i, r * 0.55, thick), colour, 0.6);
  }
}
/** A cone cut off at the top: traffic cones and palm trunks. */
function cone(t, x, z, y0, y1, r0, r1, colour, n = 7, lean = [0, 0, 0, 0]) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2;
    const at = (q, r, y, k) => [x + lean[k] + Math.cos(q) * r, y, z + lean[k + 1] + Math.sin(q) * r];
    quad(t, at(a, r0, y0, 0), at(b, r0, y0, 0), at(b, r1, y1, 2), at(a, r1, y1, 2), colour, 0.95 + 0.14 * (Math.cos(a) * light[0] + Math.sin(a) * light[1]));
  }
}
function trafficCone(t, x, z) {
  block(t, x, 0, z, 0.52, 0.06, 0.52, TYRE);
  cone(t, x, z, 0.06, 0.34, 0.2, 0.145, ORANGE);
  cone(t, x, z, 0.34, 0.58, 0.145, 0.095, 0xffffff);
  cone(t, x, z, 0.58, 0.86, 0.095, 0.04, ORANGE);
  disc(t, x, z, 0.04, 0.86, ORANGE, 5);
}
function palm(t, x, z, turn) {
  cone(t, x, z, 0, 0.62, 0.42, 0.52, PINK, 8);
  disc(t, x, z, 0.5, 0.58, 0x6b4a34, 8);
  const bend = [0, 0, Math.cos(turn) * 0.16, Math.sin(turn) * 0.16, Math.cos(turn) * 0.5, Math.sin(turn) * 0.5];
  cone(t, x, z, 0.55, 1.9, 0.16, 0.12, 0xa8814f, 6, bend);
  cone(t, x, z, 1.9, 3.3, 0.12, 0.08, 0x96713f, 6, bend.slice(2));
  const cx = x + bend[4], cz = z + bend[5];
  for (let i = 0; i < 9; i++) {
    const a = turn + i / 9 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), long = i % 2 ? 1.5 : 1.75;
    const at = (d, side, y) => [cx + c * d - s * side, 3.3 + y, cz + s * d + c * side], colour = i % 2 ? LEAF : LEAF2;
    for (const e of [1, -1]) {      // each leaf is folded along its spine
      quad(t, at(0, 0, 0), at(long * 0.5, 0, 0.32), at(long * 0.5, e * 0.27, 0.16), at(0.1, e * 0.08, 0), colour, e > 0 ? 1.08 : 0.86);
      tri(t, at(long * 0.5, 0, 0.32), at(long * 0.5, e * 0.27, 0.16), at(long, 0, -0.45), colour, e > 0 ? 1 : 0.8);
    }
  }
  for (const a of [0, 2.1, 4.2]) block(t, cx + Math.cos(a) * 0.13, 3.05, cz + Math.sin(a) * 0.13, 0.17, 0.17, 0.17, 0x6b4a34);
}
/** The lifeguard's chair: a white tower with a ladder, a rail and a striped roof. */
function tower(t, x, z, w) {
  const at = (s, d) => [x + w.tx * s + w.nx * d, z + w.ty * s + w.ny * d], p = (s, y, d) => { const [a, b] = at(s, d); return [a, y, b]; };
  for (const s of [-1, 1]) for (const d of [-1, 1]) {
    for (const [a, b] of [[0.07, 0], [0, 0.07]]) quad(t, p(s * 0.82 - a, 0, d * 0.82 - b), p(s * 0.82 + a, 0, d * 0.82 + b), p(s * 0.62 + a, 1.8, d * 0.62 + b), p(s * 0.62 - a, 1.8, d * 0.62 - b), WHITE, a ? 1 : 0.85);
    box(t, ...at(s * 0.62, d * 0.62), w.tx, w.ty, 0.09, 0.09, 1.9, 3.35, WHITE);
  }
  box(t, x, z, w.tx, w.ty, 1.6, 1.6, 1.8, 1.92, AQUA);
  for (const s of [-0.7, 0.7]) box(t, ...at(s, 0), w.tx, w.ty, 0.06, 1.5, 2.45, 2.55, RED);
  box(t, ...at(0, -0.1), w.tx, w.ty, 0.8, 0.7, 2.2, 2.32, RED);                 // the seat
  box(t, ...at(0, -0.45), w.tx, w.ty, 0.8, 0.1, 1.92, 3, RED);
  for (const y of [0.35, 0.75, 1.15, 1.55]) box(t, ...at(0, 0.8 - y * 0.1), w.tx, w.ty, 0.6, 0.08, y, y + 0.08, WOOD);
  for (const s of [-0.33, 0.33]) quad(t, p(s - 0.04, 0, 0.84), p(s + 0.04, 0, 0.84), p(s + 0.04, 1.85, 0.66), p(s - 0.04, 1.85, 0.66), WHITE);
  // the roof, in stripes that run down from the ridge
  for (let i = 0; i < 6; i++) for (const e of [1, -1]) {
    const a = -0.96 + i * 0.32;
    quad(t, p(a, 3.75, 0), p(a + 0.32, 3.75, 0), p(a + 0.32, 3.3, e * 0.95), p(a, 3.3, e * 0.95), i % 2 ? WHITE : RED, e > 0 ? 1.05 : 0.92);
  }
}
/** Leaning on the wall: `along` it, with a stripe down the middle. */
function surfboard(t, w, along, long, colour, stripe) {
  const foot = 1.25, rise = Math.sqrt(long * long - foot * foot);
  const half = [[0, 0.1], [0.12, 0.22], [0.35, 0.31], [0.6, 0.31], [0.85, 0.19], [1, 0.02]];
  const p = (k, side, off) => wallAt(w, along + side, 0.12 + foot * (1 - k) + off, rise * k + off * 0.5);
  for (let i = 0; i + 1 < half.length; i++) {
    const [a, u] = half[i], [b, v] = half[i + 1];
    quad(t, p(a, -u, 0), p(a, u, 0), p(b, v, 0), p(b, -v, 0), colour, 1.05);
    quad(t, p(a, -Math.min(u, 0.06), 0.03), p(a, Math.min(u, 0.06), 0.03), p(b, Math.min(v, 0.06), 0.03), p(b, -Math.min(v, 0.06), 0.03), stripe, 1.05);
  }
}

export function policeFront(t, world, b) {
  const f = frontWall(world, b);
  if (!f) return;
  const half = f.len / 2, w = { ax: f.x - f.tx * half, az: f.y - f.ty * half, tx: f.tx, tz: f.ty, nx: f.nx, nz: f.ny, len: f.len };
  const at = (s, d) => [f.x + f.tx * s + f.nx * d, f.y + f.ty * s + f.ny * d];
  const clear = (x, y, room) => open(world, x, y, room);
  // a beach either side of the door
  for (const e of [1, -1]) {
    const edge = [];
    for (let i = 0; i <= 12; i++) {
      const s = 1.5 + (half - 1.7) * i / 12;
      let d = 3.1 + Math.sin(i * 1.9 + e) * 0.22 - (i === 0 || i === 12 ? 0.7 : 0);
      while (d > 0.5 && !clear(...at(e * s, d), 0.3)) d -= 0.3;
      edge.push(at(e * s, d));
    }
    level(null, () => fill(t, [...at(e * 1.5, 0.06), ...edge.flat(), ...at(e * (half - 0.2), 0.06)], 0.09, SAND));
  }
  const draw = {
    tower: (x, z) => tower(t, x, z, f), palm: (x, z, o) => palm(t, x, z, o.turn), cone: (x, z) => trafficCone(t, x, z),
    tyre: (x, z, o) => ring(t, (u, v, up) => [x + u, o.up + up, z + v], 0.42, 0.24, [TYRE]),      // for some reason
  };
  for (const o of world.clutter.list) if (draw[o.type]) level(null, () => draw[o.type](o.x, o.y, o));
  [[2.7, AQUA, PINK], [2.4, 0xf6c445, RED], [2.6, WHITE, 0x2f8fd0]].forEach(([long, colour, stripe], i) => {
    const along = f.len - 0.6 - i * 0.78;
    if (along > half + 3) surfboard(t, w, along, long, colour, stripe);
  });
  for (const s of [-1.75, 1.75]) ring(t, (u, v, up) => wallAt(w, half + s, 0.13 + up, 1.5 + v + u * 0).map((q, i) => q + (i === 0 ? w.tx * u : i === 2 ? w.tz * u : 0)), 0.42, 0.13, [RED, WHITE, RED, WHITE, RED, WHITE, RED, WHITE], 16);
}
