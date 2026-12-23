// Where weapons are to be found: lying on pavements, and outside a few shops with made-up
// names. The same places for everyone; what you have picked up is your own. No drawing here.
import { rng, SEED } from './util.js';
import { doorstep, buildingAt } from './world.js';
import { SHOP_NAMES } from './text.js';
import { WEAPON } from './weapons.js';

export const ARMOURY = {
  reach: 1.2,           // walk this close and it is yours
  back: 120,            // seconds before there is another
  clear: 25,            // and you must be this far off when it appears
  apart: 18,            // metres between any two
  lying: 150,           // how many are left lying about the whole town
  centres: 30, middle: 260,      // and how many more within this far of the middle of each part of it
};
const SHOPS = [
  { id: 'hardware', weapon: WEAPON.hammer, types: ['home', 'other'] },
  { id: 'sports', weapon: WEAPON.bat, types: ['clothes', 'other'] },
  { id: 'kitchen', weapon: WEAPON.pan, types: ['gift', 'home'] },
  { id: 'bakery', weapon: WEAPON.baguette, types: ['food'] },
];
// what turns up on the ground, and how often
const LYING = ['ball', 'bat', 'egg', 'brolly', 'scone', 'welly', 'racket', 'pan', 'egg', 'club', 'ball', 'pin', 'baguette', 'brolly', 'scone', 'racket', 'hammer'].map(id => WEAPON[id]);

const centre = p => {
  let x = 0, y = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i] * 2 / p.length; y += p[i + 1] * 2 / p.length; }
  return { x, y };
};

/** One of each kind of shop near the start, the new town and Holtspur. */
function openShops(world, near, items) {
  const taken = new Set();
  for (const at of near) {
    for (const shop of SHOPS) {
      let best = null;
      for (const b of world.map.buildings) {
        // only shops the map has no name for, and each only once
        if (!b.s || b.q || b.police || taken.has(b) || b.n || (b.s[0] && b.s[0] !== SHOP_NAMES[shop.id]) || !shop.types.includes(b.s[1])) continue;
        const c = centre(b.p), d = Math.hypot(c.x - at.x, c.y - at.y);
        if (best && d >= best.d) continue;
        const door = doorstep(world, b.p);
        if (door) best = { b, d, door };
      }
      if (!best) continue;
      taken.add(best.b);
      best.b.s = [SHOP_NAMES[shop.id], best.b.s[1]];
      items.push({ weapon: shop.weapon, x: best.door.x, y: best.door.y, shop: shop.id, gone: 0 });
    }
  }
}

export function createArmoury(world, paths, pose, start) {
  const items = [], random = rng(SEED + 21);
  const middles = [start, world.map.pois.waitrose, world.map.pois.holtspur];
  openShops(world, middles, items);
  const lie = (weapon, spot) => items.push({ weapon, x: spot.x, y: spot.y, gone: 0 });
  // a bat and some balls within sight of where you begin
  const close = [];
  paths.forEach((path, i) => {
    for (let s = 0; s < path.len; s += 4) {
      const at = pose(i, s), d = Math.hypot(at.x - start.x, at.y - start.y);
      if (d > 7 && d < 30 && !buildingAt(world, at.x, at.y)) close.push(at);
    }
  });
  for (const weapon of [WEAPON.bat, WEAPON.ball, WEAPON.brolly, WEAPON.egg]) {
    const free = close.filter(c => items.every(o => Math.hypot(o.x - c.x, o.y - c.y) > 5));
    if (free.length) lie(weapon, free[Math.floor(random() * free.length)]);
  }
  let next = 0;
  /** Leaves some about, on any of these paths. */
  function scatter(count, from, fits) {
    for (let n = 0, tries = 0; n < count && tries < count * 20 && from.length; tries++) {
      const i = from[Math.floor(random() * from.length)], at = pose(i, random() * paths[i].len);
      if (!fits(at) || buildingAt(world, at.x, at.y) || items.some(o => Math.hypot(o.x - at.x, o.y - at.y) < ARMOURY.apart)) continue;
      lie(LYING[next++ % LYING.length], at);
      n++;
    }
  }
  const all = paths.map((_, i) => i);
  for (const m of middles) {
    const near = at => Math.hypot(at.x - m.x, at.y - m.y) < ARMOURY.middle;
    scatter(ARMOURY.centres, all.filter(i => near(pose(i, paths[i].len / 2))), near);
  }
  scatter(ARMOURY.lying, all, () => true);

  /** take(item) says whether you wanted it. */
  function step(dt, person, take) {
    for (const it of items) {
      const d = Math.abs(it.x - person.x) + Math.abs(it.y - person.y);
      if (it.gone > 0) { it.gone -= dt; if (it.gone <= 0 && d < ARMOURY.clear) it.gone = 1; continue; }
      if (d < ARMOURY.reach * 1.5 && !person.lv && Math.hypot(it.x - person.x, it.y - person.y) < ARMOURY.reach && take(it)) it.gone = ARMOURY.back;
    }
  }

  return { items, step };
}
