// Shop signs: a sloped fascia fixed over the front of each building, in that business's colours
// and style of lettering (no logos). Sloped, so it can be read from above.
import * as THREE from '../lib/three.module.min.js';
import { above } from './mesh.js';
import { innOf, signed } from './inns.js';
import { policeBoard } from './policestyle.js';

const SANS = "'Trebuchet MS', system-ui, sans-serif", PLAIN = 'Arial, Helvetica, sans-serif',
  SERIF = "Georgia, 'Times New Roman', serif", SCRIPT = "'Brush Script MT', 'Snell Roundhand', cursive";
// [board, lettering, edge, typeface, weight and slant]
const look = (board, ink, edge = ink, face = PLAIN, weight = '700') => ({ board, ink, edge, face, weight });
const PUB = look('#14321f', '#e8c46a', '#e8c46a', SERIF);
const CHURCH = look('#4a4658', '#f4ecd8', '#cfc6ae', SERIF);
const CIVIC = look('#f4f1e8', '#22304a', '#22304a', SERIF);
const ESTATE = look('#12284a', '#f4f1e8', '#c9a95a', SERIF);
const BRANDS = [
  [/beaconsfield station/i, look('#12284a', '#ffffff', '#ffffff', PLAIN)],
  [/tgjones/i, look('#1a2f9c', '#ffffff', '#1a2f9c', SANS, '900')],
  [/entertainer/i, look('#1b4fa0', '#ffffff', '#ffd400', SANS, '900')],
  [/^bakers|de marsac|mint velvet/i, look('#1c1c20', '#f1e6cc', '#1c1c20', SERIF)],
  [/greggs/i, look('#10488a', '#ffffff', '#f5a21b', SANS, '900')],
  [/waitrose/i, look('#4f7a28', '#ffffff', '#ffffff', PLAIN, '600')],
  [/sainsbury/i, look('#f06c00', '#ffffff', '#ffffff', SANS)],
  [/tesco/i, look('#ffffff', '#00539f', '#ee1c2e', PLAIN, '900')],
  [/^m&s/i, look('#141414', '#ffffff', '#b5d334', PLAIN, '600')],
  [/londis/i, look('#d2232a', '#ffffff', '#ffffff', PLAIN, '900')],
  [/costa/i, look('#6d1f35', '#ffffff', '#c9a95a', SERIF)],
  [/subway/i, look('#008938', '#ffffff', '#ffc600', SANS, 'italic 900')],
  [/^boots/i, look('#0b1f5c', '#ffffff', '#ffffff', SERIF, 'italic 700')],
  [/barclays/i, look('#00aeef', '#ffffff', '#ffffff', PLAIN)],
  [/lloyds/i, look('#006a4d', '#ffffff', '#ffffff', PLAIN)],
  [/natwest/i, look('#42145f', '#ffffff', '#e0356e', PLAIN)],
  [/hsbc/i, look('#ffffff', '#1a1a1a', '#db0011', PLAIN)],
  [/nationwide/i, look('#0b1f5c', '#ffffff', '#e4002b', PLAIN)],
  [/oxfam/i, look('#61a534', '#ffffff', '#ffffff', SANS, '900')],
  [/age uk/i, look('#ffffff', '#00205b', '#e8246c', PLAIN, '900')],
  [/^coral/i, look('#0a2a8a', '#ffffff', '#d81e2c', PLAIN, '900')],
  [/entertainer/i, look('#d6001c', '#ffffff', '#ffd400', SANS, '900')],
  [/clarks|sweaty betty|toni|the cape/i, look('#1a1a1a', '#ffffff', '#ffffff', PLAIN, '600')],
  [/white stuff|cook$/i, look('#f4efe4', '#2b2a2c', '#2b2a2c', SANS)],
  [/majestic/i, look('#1a1a1a', '#ffffff', '#d4002a', SERIF)],
  [/laithwaite/i, look('#6a1a31', '#f4e8cf', '#f4e8cf', SERIF)],
  [/knight frank/i, look('#b10f2e', '#ffffff', '#ffffff', SERIF)],
  [/hamptons|howes|haringtons|chiltern relocation|inland homes|frost/i, ESTATE],
  [/dobbie/i, look('#2e5d34', '#f4efd8', '#f4efd8', SERIF)],
  [/travelodge/i, look('#00205b', '#ffffff', '#e4002b', PLAIN, '900')],
  [/miller and carter/i, look('#151515', '#d9b46a', '#d9b46a', SERIF)],
  [/brasserie blanc/i, look('#1d2a44', '#e3c887', '#e3c887', SERIF, 'italic 700')],
  [/giggling squid/i, look('#0f5b66', '#ffffff', '#f08a6c', SCRIPT)],
  [/crazy bear/i, look('#4e0d14', '#e3b95a', '#e3b95a', SERIF)],
  [/white horse|swan|greyhound|saracens|friar|old bengal/i, PUB],
  [/church|st |st\.|mary|teresa/i, CHURCH],
  [/library|town hall|medical|reading room|fitzwilliams|advisory/i, CIVIC],
  [/vinny/i, look('#1f5a41', '#f6efd8', '#f6efd8', SERIF, 'italic 700')],
  [/nuts about bolts/i, look('#f2c13c', '#2b2233', '#2b2233', PLAIN, '900')],
  [/jolly good sport/i, look('#1f4f9c', '#ffffff', '#e8485c', SANS, 'italic 900')],
  [/pots & pardons/i, look('#2b7f86', '#fff3d6', '#fff3d6', SERIF)],
  [/daily crust/i, look('#7a4a2a', '#fce8c0', '#fce8c0', SERIF, 'italic 700')],
];
// everybody else gets one of these, the same one every time
const OTHERS = [
  look('#f4efe4', '#2b2233', '#2b2233', SERIF), look('#23405f', '#fff6d8', '#f2c13c', SANS), look('#7a2f3a', '#fbeedc', '#fbeedc', SERIF, 'italic 700'),
  look('#2f5c4a', '#f6efd8', '#f6efd8', SERIF), look('#33313c', '#ffffff', '#e8a03c', SANS), look('#c8d8d2', '#1f3a34', '#1f3a34', SANS),
];
const hex = c => '#' + c.toString(16).padStart(6, '0');
export function styleFor(name) {
  const inn = innOf(name);
  if (inn) {
    const [r, g, b] = [inn.paint >> 16, inn.paint >> 8 & 255, inn.paint & 255], pale = r * 0.3 + g * 0.59 + b * 0.11 > 150;
    return look(hex(inn.paint), pale ? '#2b2233' : '#fff3d6', pale ? '#2b2233' : '#e8c46a', SERIF);
  }
  const known = BRANDS.find(([match]) => match.test(name));
  if (known) return known[1];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return OTHERS[h % OTHERS.length];
}

const PLATE_HIGH = 0.42;
/** A street name plate on two short posts: black on white with a black edge, as the council's are. */
export function namePlate(text) {
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d'), font = '700 60px ' + PLAIN;
  x.font = font;
  const words = text.toUpperCase(), W = canvas.width = Math.ceil(x.measureText(words).width) + 60, H = canvas.height = 96;
  x.fillStyle = '#16161a'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#fbfaf5'; x.fillRect(7, 7, W - 14, H - 14);
  x.font = font; x.fillStyle = '#16161a'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(words, W / 2, H / 2 + 4);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const wide = PLATE_HIGH * W / H, white = new THREE.MeshBasicMaterial({ map }), dark = new THREE.MeshBasicMaterial({ color: 0x2b2b30 });
  const board = new THREE.BoxGeometry(wide, PLATE_HIGH, 0.05), leg = new THREE.BoxGeometry(0.07, 0.75, 0.07);
  const mesh = new THREE.Mesh(board, [dark, dark, dark, dark, white, white]), posts = new THREE.Group();
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(leg, dark);
    post.position.set(side * (wide / 2 - 0.15), -PLATE_HIGH / 2 - 0.33, -0.06);
    posts.add(post);
  }
  mesh.add(posts);
  /** The legs stay upright however far back the board leans; then they are at its ends, where they can be seen. */
  const legs = lean => {
    posts.rotation.x = lean;
    posts.position.set(0, lean ? 0.22 * Math.cos(lean) : 0, lean ? 0.22 * Math.sin(lean) : 0);
    posts.children.forEach((post, i) => { post.position.x = (i * 2 - 1) * (wide / 2 + (lean ? 0.05 : -0.15)); });
  };
  return { mesh, legs, dispose() { map.dispose(); white.dispose(); dark.dispose(); board.dispose(); leg.dispose(); } };
}

const SLOPE = 0.6, DEEP = 2, DOTS = 56;      // radians from flat; metres down the slope; canvas dots a metre

function face(text, wide, deep = DEEP, dots = DOTS) {
  const s = styleFor(text), canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  const W = canvas.width = Math.round(wide * dots), H = canvas.height = Math.round(deep * dots);
  const font = size => `${s.weight} ${size}px ${s.face}`;
  x.fillStyle = s.board; x.fillRect(0, 0, W, H);
  x.strokeStyle = s.edge; x.lineWidth = 7; x.strokeRect(6, 6, W - 12, H - 12);
  // as big as will fit, on two lines if that lets it be bigger
  const fit = (lines, most) => {
    x.font = font(100);
    return Math.min(most, ...lines.map(l => 100 * (W - 40) / x.measureText(l).width));
  };
  const said = signed(text), words = said.split(' ');
  let lines = [said], size = fit(lines, H * 0.7);
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], bigger = fit(two, H * 0.4);
    if (bigger > size) { lines = two; size = bigger; }
  }
  // a tall sign can take three
  if (deep > wide * 0.6 && words.length > 2) for (let i = 1; i < words.length - 1; i++) for (let j = i + 1; j < words.length; j++) {
    const three = [words.slice(0, i), words.slice(i, j), words.slice(j)].map(w => w.join(' ')), bigger = fit(three, H * 0.27);
    if (bigger > size) { lines = three; size = bigger; }
  }
  x.font = font(size); x.fillStyle = s.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.05 + 3));
  return { canvas, style: s };
}

/** Letters stand upright on a flat fascia: how big, how far out, and how high the middle is. */
const FLAT = { small: { size: 0.44, out: 0.27, y: 2.87 }, big: { size: 0.62, out: 0.56, y: 3.65 }, cinema: { size: 0.44, out: 0.8, y: 2.87 }, terrace: { size: 0.44, out: 2.95, y: 3.2 } };
/**
 * wall: { x, y, nx, ny, len } of the front; high: how tall the building is. flat: one of FLAT,
 * for one with its own fascia: from the street the sign lies flat on it, from above it slopes as the rest do.
 */
export function shopSign(text, wall, high, flat) {
  const wide = Math.max(4.5, Math.min(11, wall.len - 0.3));
  const { canvas, style } = face(text, wide);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshBasicMaterial({ color: new THREE.Color(style.board).multiplyScalar(0.55) });
  const front = new THREE.MeshBasicMaterial({ map });
  side.defines = front.defines = { RIGID: '' };
  // two draws a sign, not six: there are hundreds of them
  const board = new THREE.BoxGeometry(wide, DEEP, 0.22);
  board.clearGroups();
  board.addGroup(0, 24, 0);
  board.addGroup(24, 6, 1);
  board.addGroup(30, 6, 0);
  const mesh = new THREE.Mesh(board, [side, front]);
  const { x, y, nx, ny } = wall, cos = Math.cos(SLOPE), sin = Math.sin(SLOPE);
  const top = Math.max(3.1, Math.min(3.8, high * 0.75)), out = 0.1 + DEEP * cos / 2;
  const place = (s, c, off, h) => {
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(ny, 0, -nx), new THREE.Vector3(-nx * c, s, -ny * c), new THREE.Vector3(nx * s, c, ny * s)));
    mesh.position.set(x + nx * off, h + above(wall.at, x + nx * off, y + ny * off), y + ny * off);
  };
  place(sin, cos, out, top - DEEP * sin / 2);
  let was = false;

  // The top of the lettering is always towards the roof, to be read from the street.
  return {
    mesh,
    /** up: whether you are looking from the street. */
    lie(up) {
      if (!flat || up === was) return;
      was = up;
      const f = FLAT[flat];
      mesh.scale.setScalar(up ? f.size : 1);
      if (up) place(1, 0, f.out, f.y); else place(sin, cos, out, top - DEEP * sin / 2);
    },
    dispose() { map.dispose(); side.dispose(); front.dispose(); mesh.geometry.dispose(); },
  };
}

const HANG = { wide: 1.35, deep: 0.95, dots: 96, thick: 0.08 };
const iron = new THREE.MeshBasicMaterial({ color: 0x2b2a30 });
iron.defines = { RIGID: '' };
const hangBox = new THREE.BoxGeometry(HANG.wide, HANG.deep, HANG.thick), bar = new THREE.BoxGeometry(HANG.wide + 0.2, 0.06, 0.06);
hangBox.clearGroups();
hangBox.addGroup(0, 24, 0);
hangBox.addGroup(24, 12, 1);
/** An inn's sign: its picture, with the name underneath. */
const INN = { wide: 1.5, deep: 1.95, dots: 110 }, innBox = new THREE.BoxGeometry(INN.wide, INN.deep, HANG.thick);
innBox.clearGroups();
innBox.addGroup(0, 24, 0);
innBox.addGroup(24, 12, 1);
function innFace(text) {
  const s = styleFor(text), canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  const W = canvas.width = INN.wide * INN.dots, H = canvas.height = Math.round(INN.deep * INN.dots);
  x.fillStyle = s.board; x.fillRect(0, 0, W, H);
  x.strokeStyle = s.edge; x.lineWidth = 7; x.strokeRect(6, 6, W - 12, H - 12);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#f6efd8'; x.beginPath(); x.arc(W / 2, H * 0.36, W * 0.38, 0, 7); x.fill();
  x.fillStyle = '#2b2233'; x.font = `${Math.round(W * 0.5)}px ${SANS}`; x.fillText(innOf(text).symbol, W / 2, H * 0.38);
  // the name, on as many lines as let it be biggest
  const words = text.split(' '), rows = [];
  for (const w of words) if (rows.length && (rows.at(-1) + w).length < 9) rows[rows.length - 1] += ' ' + w; else rows.push(w);
  x.font = `700 100px ${SERIF}`;
  const size = Math.min(H * 0.27 / rows.length, ...rows.map(r => 100 * (W - 30) / x.measureText(r).width));
  x.font = `700 ${size}px ${SERIF}`; x.fillStyle = s.ink;
  rows.forEach((r, i) => x.fillText(r, W / 2, H * 0.81 + (i - (rows.length - 1) / 2) * size * 1.02));
  return canvas;
}
/** A small board sticking out over the pavement, to be read as you come along the street. */
export function hangingSign(text, wall, high) {
  const inn = innOf(text), deep = inn ? INN.deep : HANG.deep;
  const map = new THREE.CanvasTexture(inn ? innFace(text) : /police/i.test(text) ? policeBoard(HANG.wide * 200, HANG.deep * 200) : face(text, HANG.wide, HANG.deep, HANG.dots).canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.MeshBasicMaterial({ map }), mesh = new THREE.Mesh(inn ? innBox : hangBox, [iron, front]), arm = new THREE.Mesh(bar, iron);
  front.defines = { RIGID: '' };
  const y = Math.max(3, Math.min(4.6, high - 0.7)) + (inn ? 0.45 : 0), out = 0.25 + HANG.wide / 2;
  mesh.position.set(wall.x + wall.nx * out, y + above(wall.at, wall.x + wall.nx * out, wall.y + wall.ny * out), wall.y + wall.ny * out);
  mesh.rotation.y = -Math.atan2(wall.ny, wall.nx);
  arm.position.set(-0.1, deep / 2 + 0.05, 0);
  mesh.add(arm);
  return { mesh, dispose() { map.dispose(); front.dispose(); } };
}
