// The wanted level: points for bad behaviour, five named stages, and fading away once
// nobody can see you. No drawing and no words here.
import { inPoly } from './util.js';
import { buildingAt } from './world.js';

export const WANTED = {
  stars: [1, 4, 8, 14, 22],     // points needed for each star
  unseen: 6,                    // seconds out of sight before it starts to fade
  step: 8,                      // then seconds for each star to go
  tutting: 10,                  // one star goes this long after the last offence, seen or not
  woods: 2.5,                   // fades this much faster among trees
  newCar: 2, newCarFor: 20,     // and faster for a while after changing car
  sight: 55,
  cost: { hit: 1.5, knockout: 2.5, officer: 4, report: 2, jack: 1, ram: 2, smash: 0.2, nick: 1, vandal: 0.5 },
};

export function createWanted(world) {
  const woods = world.map.areas.filter(a => a.k === 'wood' || a.k === 'scrub');
  const w = { heat: 0, stars: 0, unseen: 0, calm: 0, fading: 0, newCar: 0, seen: false };
  const count = () => WANTED.stars.filter(n => w.heat >= n).length;
  function set(heat) {
    w.heat = Math.min(heat, WANTED.stars[4] + 6);
    w.stars = count();
  }

  Object.assign(w, {
    /** A crime: how much it counts for. */
    add(what) {
      set(w.heat + WANTED.cost[what]);
      w.unseen = w.calm = w.fading = 0;
    },
    /** Straight up at least one whole star (hurting an animal), or to a given level. */
    atLeast(stars = w.stars + 1) {
      const n = Math.min(5, stars);
      if (n > 0) set(Math.max(w.heat, WANTED.stars[n - 1]));
      w.unseen = w.calm = w.fading = 0;
    },
    clear() { set(0); w.unseen = w.calm = w.fading = w.newCar = 0; },
    changedCar() { w.newCar = WANTED.newCarFor; },
    hidden: (x, y) => woods.some(a => inPoly(a.p, x, y)),
    /** seen: whether anybody who cares has eyes on you just now. */
    step(dt, seen, x, y) {
      w.seen = seen;
      w.newCar -= dt;
      w.calm += dt;
      if (!w.stars) { if (w.calm > 20) w.heat = 0; return; }
      // tutting is soon over: nobody chases you for it
      if (w.stars === 1 && w.calm > WANTED.tutting) return set(0);
      if (seen) { w.unseen = 0; w.fading = 0; return; }
      w.unseen += dt;
      if (w.unseen < WANTED.unseen) return;
      w.fading += dt * (w.hidden(x, y) ? WANTED.woods : 1) * (w.newCar > 0 ? WANTED.newCar : 1) * (w.quick || 1);
      if (w.fading >= WANTED.step) {
        w.fading = 0;
        set(w.stars > 1 ? WANTED.stars[w.stars - 2] : 0);
      }
    },
  });
  return w;
}

/** Can one spot see another: near enough, with no building in the way? */
export function inSight(world, ax, ay, bx, by, far = WANTED.sight) {
  const d = Math.hypot(bx - ax, by - ay);
  if (d > far) return false;
  for (let s = 4; s < d - 2; s += 4) if (buildingAt(world, ax + (bx - ax) * s / d, ay + (by - ay) * s / d)) return false;
  return true;
}
