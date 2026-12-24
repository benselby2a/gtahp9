// What stands about on the pavements in front of buildings: café and pub tables, planters, palms,
// a phone box. People on foot go round it all, and nobody is ever put where it stands; cars take no
// notice. forecourt.js, landmarks.js, highstreet.js and policestyle.js draw it. No drawing here.
import { rng, SEED, Grid } from './util.js';
import { areaKind } from './buildingstyle.js';
import { areaOf, frontWall, roadWalls, signSpots, isVinny } from './frontage.js';
import { roadAt, buildingAt } from './world.js';
import { innOf } from './inns.js';
import { rowOf } from './newtown.js';

const FLOWERS = 3, FAR = 16;
export const open = (world, x, y, room = 0.6) => !roadAt(world, x, y, 0, room) && !buildingAt(world, x, y);

/** Along the wall by s and out from it by d. */
const from = w => (s, d) => [w.x + w.tx * s + w.nx * d, w.y + w.ty * s + w.ny * d];

/** Fills world.clutter: { list: everything to draw, by type; solid: a grid of what is in the way }. */
export function addClutter(world) {
  const list = [], solid = new Grid(16);
  world.clutter = { list, solid };
  const round = (x, y, r) => solid.add({ kind: 'clutter', x, y, r, lv: 0 }, x - r, y - r, x + r, y + r);
  const bar = (ax, ay, bx, by) => solid.add({ kind: 'clutter', ax, ay, bx, by, lv: 0 }, Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by));
  /** room: how much it needs to itself; r: how much of it is in the way, or none. */
  const taken = [];
  const put = (type, [x, y], room, r, more) => {
    if (!open(world, x, y, room) || taken.some(o => Math.hypot(o[0] - x, o[1] - y) < o[2] + room)) return false;
    for (const s of world.solids.near(x, y, room)) if (s.r !== undefined && Math.hypot(s.x - x, s.y - y) < room + s.r) return false;
    taken.push([x, y, room]);
    list.push({ type, x, y, ...more });
    if (r) round(x, y, r);
    return true;
  };

  world.map.buildings.forEach((b, i) => {
    const names = b.s ? [b.s[0], ...(b.m || []).map(m => m[0])] : [b.n];
    if (isVinny(b)) vinny(b);
    else if (b.police) police(b);
    else if (b.n === 'Town Hall') { const w = frontWall(world, b); if (w) for (const s of [-3, -1, 1, 3]) round(...from(w)(s, 1.1), 0.3); }
    else if (b.n === 'Main Stage / Admin') studios(b);
    if (names.some(innOf)) signSpots(world, b, names.length).forEach((w, k) => {
      const inn = innOf(names[k]), at = from(w);
      if (!inn) return;
      if (names[k] === 'Royal Saracens Head') saracens(at);
      if (!inn.tables) return;
      const far = names[k] === 'The Beech House' ? 4.3 : 2.7;      // clear of its planters
      for (let s = -w.len / 2 + 1.1; s < w.len / 2 - 0.6; s += 2.9) if (Math.abs(s) > 1.6) put('table', at(s, far), 0.9, 0.85, { tx: w.tx, ty: w.ty, colours: inn.stripes });
    });
    else if (!b.s && !b.q && !'cgo'.includes(b.k || '-') && Math.abs(areaOf(b.p)) < 260 && areaKind(b.p[0], b.p[1], 0) === 'old') {
      const w = frontWall(world, b), random = rng(SEED + 15001 + i);
      if (w?.road && w.near <= 9 && random() >= 0.35) {
        const bloom = Math.floor(random() * FLOWERS);
        for (const s of [-w.len / 2 + 0.7, w.len / 2 - 0.7]) if (Math.abs(s) > 1.4) put('tub', from(w)(s, 0.55), 0.2, 0.35, { bloom });
      }
    }
    const row = b.s && rowOf(b);
    if (row && row !== 'modern') signSpots(world, b, names.length).forEach((w, k) => { if (k % 2 === 0 && w.len > 4) planter(w, i, SEED + 19001 + i * 7 + k); });
  });

  /** Tables and parasols along the front, the door left clear. */
  function vinny(b) {
    const w = frontWall(world, b);
    if (!w) return;
    for (let s = -w.len / 2 + 1, k = 0; s < w.len / 2; s += 2.6, k++) {
      const at = from(w)(s, 2.6);
      if (Math.abs(s) < 1.3 || !open(world, ...at, 0.3)) continue;
      list.push({ type: 'cafe', x: at[0], y: at[1], k, tx: w.tx, ty: w.ty });
      round(...at, 0.55);
      for (const d of [-0.8, 0.8]) round(at[0] + w.tx * d, at[1] + w.ty * d, 0.3);
    }
  }

  function saracens(at) {
    for (const s of [-9, 0, 9]) put('topiary', at(s, 5.4), 0.4, 0.5);
    for (let s = -14; s <= 14; s += 1.9) put('bollard', at(s, 7.4), 0.12, 0.1);
    for (const [s, d] of [[-12, 8.6], [12, 8.6], [0, 8.6]]) put('lamp', at(s, d), 0.3, 0.2);
    for (const [s, d] of [[4, 6.2], [-4, 6.2], [9, 9], [-9, 9]]) {
      const [x, y] = at(s, d);
      if (!open(world, x, y, 2.9)) continue;
      list.push({ type: 'mosaic', x, y });
      taken.push([x, y, 2.7]);
      break;
    }
    for (const [s, d] of [[-8, 5.2], [8, 5.2], [11, 5], [-11, 5]]) if (put('phone', at(s, d), 0.7, 0.6)) break;
  }

  function police(b) {
    const w = frontWall(world, b);
    if (!w) return;
    const half = w.len / 2, stand = (type, s, d, room, r, more) => {
      const [x, y] = from(w)(s, d);
      if (Math.abs(s) >= half + 1 || !open(world, x, y, room)) return;
      list.push({ type, x, y, ...more });
      round(x, y, r);
    };
    stand('tower', 1.1 - half, 2.2, 0.9, 0.9);
    stand('palm', -3.6, 2.4, 0.5, 0.4, { turn: 1.2 });
    stand('palm', 3.6, 2.4, 0.5, 0.4, { turn: 4 });
    for (const [s, d, up] of [[2.25, 2.35, 0.09], [2.4, 2.25, 0.33], [3, 2.95, 0.09]]) stand('tyre', s, d, 0.4, 0.45, { up });
    for (const s of [-1.6, 1.6, -2.7, 4.6]) stand('cone', s, 2.95, 0.3, 0.2);
  }

  /** The film school's things go by the wall with the most clear ground in front of it. */
  function studios(b) {
    const room = w => [-6, -3, 0, 3, 6, 8.5].filter(s => Math.abs(s) <= w.len / 2 + 3 && open(world, ...from(w)(s, 3.5))).length;
    const wall = roadWalls(world, b, 8).sort((a, c) => room(c) - room(a))[0];
    if (!wall) return;
    const at = from(wall), item = { type: 'studios', wall, x: b.p[0], y: b.p[1] };
    list.push(item);
    if (open(world, ...at(-6, 3))) bar(...at(-8, 3), ...at(-4, 3));
    for (const s of [5, 8.5]) if (open(world, ...at(s, 3))) round(...at(s, 3), 0.3);
    if (open(world, ...at(3, 4.5))) round(...at(3, 4.5), 0.6);
  }

  /** A trough on a length of railing, at the kerb. */
  function planter(w, building, seed) {
    const at = from(w);
    let d = 1.5;
    while (d < FAR && !roadAt(world, ...at(0, d), 0, 0.5)) d += 0.25;
    if (d >= FAR || d < 3 || [-1.3, 1.3].some(u => !open(world, ...at(u, d), 0.3))) return;
    const [x, y] = at(0, d);
    list.push({ type: 'planter', building, x, y, w, d, seed });
    bar(...at(-1.4, d - 0.2), ...at(1.4, d - 0.2));
  }
}

const NONE = [];
/** What is in the way near a spot. */
export const clutterNear = (world, x, y, r) => world.clutter?.solid.near(x, y, r) || NONE;

/** The nearest spot that has `room` between it and everything that stands about. */
export function besideClutter(world, x, y, room = 0.6) {
  for (let n = 0; n < 3; n++) {
    let moved = false;
    for (const s of clutterNear(world, x, y, room + 1)) {
      let cx = s.x, cy = s.y, r = s.r;
      if (r === undefined) {
        const dx = s.bx - s.ax, dy = s.by - s.ay, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy)));
        cx = s.ax + dx * t; cy = s.ay + dy * t; r = 0;
      }
      const d = Math.hypot(x - cx, y - cy);
      if (d >= r + room) continue;
      const k = d > 0.01 ? (r + room) / d : 0;
      x = k ? cx + (x - cx) * k : cx + r + room; y = k ? cy + (y - cy) * k : cy;
      moved = true;
    }
    if (!moved) break;
  }
  return [x, y];
}
