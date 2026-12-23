// Where the writing goes: shop fronts, hanging signs, joke boards on the verges and closed roads.
// Each is made as you come near and let go of once you are well away.
import { signModel } from './art.js';
import { signSpots } from './frontage.js';
import { hangSpots } from './buildings.js';
import { shopSign, hangingSign, namePlate } from './shopsigns.js';
import { rng, SEED, inPoly } from './util.js';
import { rowOf, keyOf } from './newtown.js';
import { stationBoards } from './station.js';
import { roadAt, buildingAt, MAIN } from './world.js';
import { MADE_UP, SIGNS, ROAD_CLOSED } from './text.js';

const SIGN_NEAR = 95, HANG_NEAR = 60, PLATE_NEAR = 70;       // metres
const NOT_A_SIGN = /( court| lodge| house| store|waiting room|signal box)$/i;      // homes, and rooms

const FASCIA = { thirties: 'small', edwardian: 'small', station: 'small', modern: 'big' };

export function createSigns(scene, world) {
  const signs = makeSigns(world);
  return view => {
    const { x, y } = view;
    // two at a time, the nearest first
    let first = null, second = null;
    for (const s of signs) {
      s.d = Math.hypot(s.x - x, s.y - y);
      s.reach = s.hang ? HANG_NEAR : s.plate ? PLATE_NEAR : SIGN_NEAR;
      if (s.mesh || s.d >= s.reach) continue;
      if (!first || s.d < first.d) { second = first; first = s; } else if (!second || s.d < second.d) second = s;
    }
    for (const s of signs) {
      const { d, reach } = s;
      if (s === first || s === second) {
        if (s.plate) {
          s.shop = namePlate(s.text);
          s.mesh = s.shop.mesh;
        } else if (s.wall) {
          s.shop = s.hang ? hangingSign(s.text, s.wall, s.h) : shopSign(s.text, s.wall, s.h, s.flat);
          s.mesh = s.shop.mesh;
        } else {
          s.mesh = signModel(s.text, s.width, s.style);
          s.mesh.position.set(s.x, s.h, s.y);
        }
        scene.add(s.mesh);
      } else if (s.mesh && d > reach * 1.4) {
        scene.remove(s.mesh);
        if (s.shop) s.shop.dispose();
        else { s.mesh.material.map.dispose(); s.mesh.material.dispose(); s.mesh.geometry.dispose(); }
        s.mesh = s.shop = null;
      }
      // boards on verges turn to be read; fascias stay fixed to their buildings
      if (s.mesh && s.plate) setPlate(s, view.chase);
      if (s.shop?.lie) s.shop.lie(view.chase);
      if (!s.mesh || s.shop) continue;
      const up = view.chase;
      s.mesh.rotation.set(up ? 0 : -Math.PI / 2, up ? view.yaw : 0, up ? 0 : view.yaw);
      s.mesh.scale.setScalar(up ? 0.6 : 1);
      s.mesh.position.y = up ? 1 + s.mesh.userData.height * 0.3 : s.h;
      s.mesh.userData.posts.visible = up;
    }
  };
}

/** A name plate never turns: it stands along its road, and from above lies back the same way. */
function setPlate(s, up) {
  // three.js faces a board along +z, so a way of a on the map is a turn of 90 degrees less a
  const square = Math.PI / 2 - s.a;
  s.shop.posts.visible = up;
  if (up) s.mesh.rotation.set(0, square, 0); else s.mesh.rotation.set(-Math.PI / 2, 0, square);
  s.mesh.position.set(s.x, up ? 1.15 : 2.2, s.y);
  s.mesh.scale.setScalar(up ? 1.25 : 2);
}

// ---------------------------------------------------------------- where the writing goes
const SIGN_ROOM = 6;      // metres clear of any building
const buildingClose = (world, x, y, r) => !!buildingAt(world, x, y)
  || [r / 2, r].some(d => Array.from({ length: 16 }, (_, k) => k / 16 * Math.PI * 2).some(a => buildingAt(world, x + Math.cos(a) * d, y + Math.sin(a) * d)));

function makeSigns(world) {
  const map = world.map, out = [], random = rng(SEED + 5);
  map.buildings.forEach((b, i) => {
    if (b.q) return;
    const [shop, type] = b.s || [], list = MADE_UP[type] || MADE_UP.other, own = b.n && !NOT_A_SIGN.test(b.n) ? b.n : '';
    const names = b.s || own ? [shop || own || list[i % list.length], ...(b.m || []).map(m => m[0])] : [];
    signSpots(world, b, names.length).forEach((wall, n) => out.push({ text: names[n], x: wall.x, y: wall.y, wall, h: b.h, flat: rowOf(b) && (keyOf(names[n])?.sign || FASCIA[n && rowOf(b) === 'modern' && !keyOf(names[n]) ? 'thirties' : rowOf(b)]) }));
    // one hanging over the pavement for each shop, and for those with no room for more
    const hung = [...(b.s && !rowOf(b) ? names : []), ...(b.u || [])];
    hangSpots(world, b, hung.length).forEach((wall, n) => out.push({ text: hung[n], x: wall.x, y: wall.y, wall, h: b.h, hang: true }));
  });
  map.closures.forEach(([x, y, a], i) => {
    out.push({ text: ROAD_CLOSED[i % ROAD_CLOSED.length], x: x - Math.cos(a) * 6, y: y - Math.sin(a) * 6, h: 2.2, width: 7, style: 'closed' });
  });
  // joke boards on verges: the first few near Vinny & Ted so you meet them early
  const roads = map.edges.filter(e => e.n && !e.l && (MAIN.has(e.t) || e.t === 'residential'));
  const nearby = roads.filter(e => Math.hypot(e.p[0], e.p[1]) < 250);
  const placed = [];
  for (let tries = 0; placed.length < 70 && tries < 3000; tries++) {
    const from = placed.length < 6 && nearby.length ? nearby : roads;
    const e = from[Math.floor(random() * from.length)];
    const i = 2 * Math.floor(random() * (e.p.length / 2 - 1));
    const [ax, ay, bx, by] = e.p.slice(i, i + 4), len = Math.hypot(bx - ax, by - ay);
    if (len < 8) continue;
    const side = random() < 0.5 ? 1 : -1, off = e.w / 2 + 3.4;
    const x = (ax + bx) / 2 - (by - ay) / len * side * off, y = (ay + by) / 2 + (bx - ax) / len * side * off;
    // the whole board must be in the open, with room for a wall to lean over it in the view
    if (buildingClose(world, x, y, SIGN_ROOM) || roadAt(world, x, y, 0, 1.5) || !inPoly(world.bound, x, y)) continue;
    if (placed.some(q => Math.hypot(q.x - x, q.y - y) < 90)) continue;
    placed.push({ text: SIGNS[placed.length % SIGNS.length], x, y, h: 1.4, width: 6, style: 'road' });
  }
  return out.concat(placed, [...world.plates, ...stationBoards(world)].map(p => ({ ...p, plate: true })));
}
