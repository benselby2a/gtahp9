// Where the writing goes: shop fronts, hanging signs, street names and closed roads.
// Each is made as you come near and let go of once you are well away.
import { signModel } from './art.js';
import { signSpots } from './frontage.js';
import { hangSpots } from './buildings.js';
import { shopSign, hangingSign, namePlate } from './shopsigns.js';
import { rowOf, keyOf } from './newtown.js';
import { stationBoards } from './station.js';
import { policeSign } from './policestyle.js';
import { MADE_UP, ROAD_CLOSED } from './text.js';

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
          s.shop = s.hang ? hangingSign(s.text, s.wall, s.h) : s.police ? policeSign(s.wall, s.police) : shopSign(s.text, s.wall, s.h, s.flat);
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
      // closed-road boards turn to be read; fascias stay fixed to their buildings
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

const LEAN = 0.85;      // radians a plate leans back from upright, to be read from above
/** A name plate never turns: it stands along its road on two legs, and from above it is bigger and leans back. */
function setPlate(s, up) {
  // three.js faces a board along +z, so a way of a on the map is a turn of 90 degrees less a
  s.mesh.rotation.set(up ? 0 : -LEAN, Math.PI / 2 - s.a, 0, 'YXZ');
  s.mesh.position.set(s.x, up ? 1.15 : 1.3, s.y);
  s.mesh.scale.setScalar(up ? 1.25 : 1.8);
  s.shop.legs(up ? 0 : LEAN);
}

// ---------------------------------------------------------------- where the writing goes
function makeSigns(world) {
  const map = world.map, out = [];
  map.buildings.forEach((b, i) => {
    if (b.q) return;
    const [shop, type] = b.s || [], list = MADE_UP[type] || MADE_UP.other, own = b.n && !NOT_A_SIGN.test(b.n) ? b.n : '';
    const names = b.s || own ? [shop || own || list[i % list.length], ...(b.m || []).map(m => m[0])] : [];
    signSpots(world, b, names.length).forEach((wall, n) => out.push({ text: names[n], x: wall.x, y: wall.y, wall, h: b.h, police: b.police && b, flat: rowOf(b) && (keyOf(names[n])?.sign || FASCIA[n && rowOf(b) === 'modern' && !keyOf(names[n]) ? 'thirties' : rowOf(b)]) }));
    // one hanging over the pavement for each shop, and for those with no room for more
    const hung = [...(b.s && !rowOf(b) ? names : []), ...(b.u || [])];
    hangSpots(world, b, hung.length).forEach((wall, n) => {
      // the police's goes at the end of the wall, clear of the big one
      if (b.police) wall = { ...wall, x: wall.x - wall.tx * (wall.len / 2 - 0.4), y: wall.y - wall.ty * (wall.len / 2 - 0.4) };
      out.push({ text: hung[n], x: wall.x, y: wall.y, wall, h: b.h, hang: true });
    });
  });
  map.closures.forEach(([x, y, a], i) => {
    out.push({ text: ROAD_CLOSED[i % ROAD_CLOSED.length], x: x - Math.cos(a) * 6, y: y - Math.sin(a) * 6, h: 2.2, width: 7, style: 'closed' });
  });
  return out.concat([...world.plates, ...stationBoards(world)].map(p => ({ ...p, plate: true })));
}
