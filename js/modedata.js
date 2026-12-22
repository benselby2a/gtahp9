// The two modes' courses and numbers: three race routes, and where cops and robbers happens.
// Worked out from the map and the shared seed, so every device has the same. No drawing here.
import { SEED } from './util.js';
import { RIVALS } from './missiondata.js';

export const RACE = { count: 3, gate: 120, r: 16, patience: 90, longest: 900 };
export const COPS = {
  count: 3, lead: 7,                 // the robbers are away this long before the police may move
  round: 300, show: 8,               // seconds a round, then seconds its result is up
  bags: 6, need: 4, take: 5, exit: 10,
  arrest: 7, hold: 1.5, still: 2.5,  // this near a robber slower than this, for this long
  radar: { near: 90, alarm: 6, every: 20, for: 3 },
};
export const ROUTES = ['five', 'loop', 'dash'];
const LAPS = { loop: 3 };

const cache = new WeakMap();
/** { route: [x, y] pairs, points: checkpoints in order, rivals, laps } */
export function course(id, places, pois) {
  let made = cache.get(places);
  if (!made) cache.set(places, made = {});
  if (made[id]) return made[id];
  const { road } = places;
  let line;
  if (id === 'five') line = places.fiveKLine;
  else if (id === 'loop') {
    const c = pois.church;
    line = places.route(road(c.x, c.y), road(pois.saracens.x + 120, pois.saracens.y - 60), road(c.x + 60, c.y + 250), road(c.x - 180, c.y + 40), road(c.x, c.y));
  } else line = places.route(road(pois.holtspur.x, pois.holtspur.y), road(pois.waitrose.x, pois.waitrose.y), road(pois.station.x, pois.station.y));
  const laps = LAPS[id] || 1;
  let route = line;
  for (let i = 1; i < laps; i++) route = route.concat(line.slice(1));
  const [x, y] = route[route.length - 1];
  return made[id] = { route, points: [...places.along(route, RACE.gate), { x, y }], rivals: RIVALS, laps };
}

/** Where cops and robbers starts, hides its loot and gets away. seed picks the bags. */
export function patch(seed, places, pois) {
  const c = pois.church, start = places.road(c.x, c.y);
  return {
    robbers: start,
    police: places.road(c.x - 260, c.y - 80),
    exit: places.road(pois.rugby.x, pois.rugby.y),
    bags: places.scatter(SEED + 97 + seed, start, COPS.bags, 60, 380, 130, true),
  };
}

/** Where the k-th of a team lines up behind a spot, facing along a. */
export function gridSpot(at, a, k) {
  const back = 7 + 7 * Math.floor(k / 2), side = k % 2 ? -2.4 : 2.4;
  return { x: at.x - Math.cos(a) * back - Math.sin(a) * side, y: at.y - Math.sin(a) * back + Math.cos(a) * side, a };
}
