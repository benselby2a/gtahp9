// The two modes' courses and numbers: three race routes, and where cops and robbers happens.
// Worked out from the map and the shared seed, so every device has the same. No drawing here.
import { SEED } from './util.js';
import { RIVALS } from './missiondata.js';
import { onRoadNear } from './pilot.js';

/** Asking the others in the room: how long they have to say yes. */
export const ASK = { time: 20 };
export const RACE = { near: 22, /* metres from the start line to be able to begin */ count: 3, gate: 120, r: 16, patience: 90, longest: 900 };
export const COPS = {
  count: 3, lead: 7,                 // the robbers are away this long before the police may move
  round: 300, show: 8,               // seconds a round, then seconds its result is up
  bags: 6, need: 4, take: 5, exit: 10,
  arrest: 7, hold: 1.5, still: 2.5,  // this near a robber slower than this, for this long
  radar: { near: 90, alarm: 6, every: 20, for: 3 },
};
export const ROUTES = ['five', 'loop', 'dash'];
const LAPS = { loop: 3 };
/** As many as you can in the time, in any order. rivals: how many each of the committee manages. */
export const PUBS = {
  time: 180, r: 13, grace: 1, rivals: [5, 7, 9],
  names: ['Royal Saracens Head', 'The Greyhound', 'The White Hart', 'The Old Swan', 'The White Horse', 'Charles Dickens', 'Crazy Bear',
    'Cha Cha Cha Restaurant & Tapas Bar', 'Tapori Curry Bar', 'The Beech House', 'The Chiltern', 'The Royal Standard Of England', 'Stix Bar'],
};
const crawls = new WeakMap();
/** { start: { x, y, a }, pubs: [{ x, y, name }] }: the road outside each. */
export function crawl(world) {
  const map = world.map;
  let made = crawls.get(world);
  if (made) return made;
  const { church, station } = map.pois, called = b => [b.n, b.s?.[0], ...(b.m || []).map(m => m[0]), ...(b.u || [])];
  const pubs = PUBS.names.map(name => {
    let best = null, least = Infinity;
    for (const b of map.buildings) {
      if (!called(b).includes(name)) continue;
      let x = 0, y = 0;
      for (let i = 0; i < b.p.length; i += 2) { x += b.p[i] * 2 / b.p.length; y += b.p[i + 1] * 2 / b.p.length; }
      const d = Math.hypot(x - station.x, y - station.y);      // the Chiltern has two buildings: the one by the station
      if (d < least) { least = d; best = onRoadNear(world, x, y); }
    }
    return best && { x: best.x, y: best.y, name: name.replace(/ Restaurant.*/, '') };
  }).filter(Boolean);
  crawls.set(world, made = { start: onRoadNear(world, church.x - 260, church.y - 80), pubs });
  return made;
}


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
  return made[id] = { route, points: places.along(route, RACE.gate, true), rivals: RIVALS, laps };
}

/** Where each race begins: { five: { x, y }, … , pubs }. */
export function starts(game) {
  const { places } = game.story, out = {};
  for (const id of ROUTES) { const [x, y] = course(id, places, game.world.map.pois).route[0]; out[id] = { x, y }; }
  const { x, y } = crawl(game.world).start;
  return { ...out, pubs: { x, y } };
}

/** The race whose start line you are at, or null. */
export function raceHere(game) {
  const me = game.car || game.ride || game.person, all = starts(game);
  return Object.keys(all).find(id => Math.hypot(all[id].x - me.x, all[id].y - me.y) < RACE.near) || null;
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
