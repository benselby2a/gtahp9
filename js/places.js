// Where the story happens. Everything is worked out from the map and the shared seed, so every
// player has the same spots. No drawing here.
import { rng, SEED, nearSeg } from './util.js';
import { roadAt, buildingAt, insideMap, doorstep, MAIN } from './world.js';
import { clutterNear, besideClutter } from './clutter.js';
import { signSpots } from './frontage.js';
import { quietZones } from './pavements.js';
import { onRoadNear, roadPath } from './pilot.js';
import { ROUTE_5K } from './route5k.js';

export const GNOMES = 25;

// shopping is done at real businesses, found by name nearest each part of town. What each kind
// sells is in shop.js. Nothing shady happens at any of them: that is the stall's job.
const SHOPS = [
  ['start', 'food', 'Tesco Express'], ['start', 'tools', 'Nuts About Bolts'], ['start', 'sport', 'Jolly Good Sport'],
  ['waitrose', 'food', 'Waitrose'],
  ['holtspur', 'food', 'Sainsbury’s Local'], ['holtspur', 'tools', 'Nuts About Bolts'], ['holtspur', 'sport', 'Jolly Good Sport'],
];
const GARAGES = [['start', 'AJ Dunlop Car Servicing'], ['waitrose', 'Broadway Autocentres'], ['holtspur', 'First 4 Service Automotive']];

/**
 * Where to stand a board of that width that marks a place: as near as there is room for all of it off the
 * road and out of doors, side on to the road and facing it (a: which way). Null if there is none.
 */
export function boardSpot(world, at, width) {
  const clear = (x, y) => {
    if (roadAt(world, x, y, 0, 0.5) || buildingAt(world, x, y)) return false;
    const [fx, fy] = besideClutter(world, x, y, 0.3);      // moved, if something stands there
    return fx === x && fy === y;
  };
  for (let r = 1.3; r < 16; r += 0.7) {
    let best = null;
    for (let i = 0; i < 24; i++) {
      const x = at.x + Math.cos(i * Math.PI / 12) * r, y = at.y + Math.sin(i * Math.PI / 12) * r;
      let road = null;
      for (const s of world.roads.near(x, y, 40)) { const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by); if (!s.lv && (!road || n.d < road.d)) road = n; }
      const a = road ? Math.atan2(road.y - y, road.x - x) : Math.PI / 2, along = [-Math.sin(a), Math.cos(a)];
      if (![-0.5, -0.25, 0, 0.25, 0.5].every(k => clear(x + along[0] * width * k, y + along[1] * width * k))) continue;
      if (!best || (road?.d ?? 99) < best.d) best = { x, y, a, d: road?.d ?? 99 };
    }
    if (best) return best;
  }
  return null;
}

/** The door of the nearest building to a spot that trades under that name. */
function business(world, name, at) {
  const flat = s => s.replace(/’/g, '\'').toLowerCase(), want = flat(name);
  let best = null, least = Infinity;
  for (const b of world.map.buildings) {
    if (!b.s || ![b.s, ...(b.m || [])].some(([n]) => n && flat(n) === want)) continue;
    const d = Math.hypot(b.p[0] - at.x, b.p[1] - at.y), door = d < least && doorstep(world, b.p);
    if (door) { least = d; best = door; }
  }
  return best;
}

export function createPlaces(world, start) {
  const quiet = quietZones(world), pois = world.map.pois;
  const water = world.map.areas.filter(a => a.k === 'water' || a.k === 'pool');
  const inPoly = (p, x, y) => {
    let inside = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
    }
    return inside;
  };

  /** Room to stand: no road, building, wall, trunk, water or school. */
  function open(x, y, room = 0.8) {
    if (!insideMap(world, x, y) || quiet(x, y) || buildingAt(world, x, y) || roadAt(world, x, y, 0, room)) return false;
    for (const s of [...world.solids.near(x, y, room + 1), ...clutterNear(world, x, y, room + 1)]) {
      const d = s.r !== undefined ? Math.hypot(x - s.x, y - s.y) - s.r : nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d;
      if (s.lv !== 1 && d < room) return false;
    }
    return !water.some(a => inPoly(a.p, x, y));
  }
  /** The nearest such spot to a point, spiralling outwards. */
  function spot(x, y, room = 0.8) {
    for (let r = 0; r < 80; r += 1.5) {
      for (let k = 0, n = Math.max(1, Math.round(r * 2)); k < n; k++) {
        const a = k / n * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (open(px, py, room)) return { x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10 };
      }
    }
    return { x, y };
  }
  const road = (x, y) => { const r = onRoadNear(world, x, y); return { x: r.x, y: r.y }; };
  const near = (p, dx = 0, dy = 0, room) => spot(p.x + dx, p.y + dy, room);

  const haunts = {
    marjorie: near(start.marjorie),
    joan: near(pois.church, 22, -14),
    pippa: near(pois.church, -12, -8),
    desmond: near(pois.church, -18, 22),
    walter: near(pois.cricket, -10, 8),
    clive: near(pois.townhall, 6, 6),
    dabney: near(pois.police.door || pois.police),
  };

  // the shops and garages, and one made-up stall near where you start
  const towns = { start: start.person, waitrose: pois.waitrose, holtspur: pois.holtspur };
  const found = (name, town) => business(world, name, towns[town]);
  const shops = [{ ...near(start.person, 4, -11, 4), kind: 'quiet' }];
  for (const [town, kind, name] of SHOPS) {
    const door = found(name, town);
    if (door && !shops.some(s => s.x === door.x && s.y === door.y)) shops.push({ x: door.x, y: door.y, kind, name });
  }
  // you have to drive there, so a garage set back from the street takes cars in by the road
  const kerb = door => {
    const r = onRoadNear(world, door.x, door.y), d = r && Math.hypot(door.x - r.x, door.y - r.y);
    return d > 6 ? { x: r.x + (door.x - r.x) / d * 4, y: r.y + (door.y - r.y) / d * 4 } : { x: door.x, y: door.y };
  };
  const garages = GARAGES.flatMap(([town, name]) => { const door = found(name, town); return door ? [{ ...kerb(door), name }] : []; });

  /** n spots between min and max metres of a centre, well apart. The same for the same seed. */
  function scatter(seed, centre, n, min, max, apart = 50, onRoad = false) {
    const random = rng(seed), out = [];
    for (let tries = 0; out.length < n && tries < n * 60; tries++) {
      const a = random() * Math.PI * 2, d = min + random() * (max - min);
      const x = centre.x + Math.cos(a) * d, y = centre.y + Math.sin(a) * d;
      if (!insideMap(world, x, y) || quiet(x, y)) continue;
      const p = onRoad ? road(x, y) : spot(x, y, 1);
      if (quiet(p.x, p.y) || out.some(q => Math.hypot(q.x - p.x, q.y - p.y) < apart)) continue;
      out.push(p);
    }
    return out;
  }

  // hidden in back gardens and odd corners, all over town
  const gnomes = [];
  {
    const random = rng(SEED + 31), homes = world.map.buildings.filter(b => !b.q && !b.s && !b.n);
    for (let tries = 0; gnomes.length < GNOMES && tries < 4000; tries++) {
      const b = homes[Math.floor(random() * homes.length)], i = 2 * Math.floor(random() * (b.p.length / 2));
      const p = spot(b.p[i] + (random() - 0.5) * 6, b.p[i + 1] + (random() - 0.5) * 6, 0.5);
      // the first few within a stroll of the start
      const far = Math.hypot(p.x - start.person.x, p.y - start.person.y);
      if (!open(p.x, p.y, 0.5) || (gnomes.length < 3 ? far > 160 : far < 100) || gnomes.some(q => Math.hypot(q.x - p.x, q.y - p.y) < (gnomes.length < 3 ? 30 : 140))) continue;
      gnomes.push(p);
    }
  }

  /** Checkpoints every so often along a road path. s: how far round each is. end: one at the finish too. */
  function along(points, every, end = false) {
    const out = [];
    let left = every, gone = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i], len = Math.hypot(bx - ax, by - ay);
      while (left < len) {
        out.push({ x: ax + (bx - ax) * left / len, y: ay + (by - ay) * left / len, s: gone + left });
        left += every;
      }
      left -= len;
      gone += len;
    }
    if (end) out.push({ x: points.at(-1)[0], y: points.at(-1)[1], s: gone });
    return out;
  }

  const croissant = {};
  for (const b of world.map.buildings) {
    const n = b.s ? [b.s, ...(b.m || [])].findIndex(([s]) => s === "GAIL's Bakery") : -1;
    if (n < 0) continue;
    const w = signSpots(world, b, 1 + (b.m || []).length)[n];
    croissant.door = { x: w.x + w.nx * 1.4, y: w.y + w.ny * 1.4 };
    croissant.park = world.bays.filter(s => !quiet(s.x, s.y)).reduce((a, s) => (Math.hypot(s.x - w.x, s.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) && s.lot.n === 'Penncroft Car Park' || a.lot.n !== 'Penncroft Car Park' ? s : a));
    break;
  }

  let fiveK = null, fiveLine = null, gates = null, flight = null;
  const route = (...stops) => stops.slice(1).reduce((all, b, i) => all.concat(roadPath(world, stops[i].x, stops[i].y, b.x, b.y)), []);

  return { shops, garages,
    /** A new game's first errand (js/lesson.js): a space behind GAIL's, clear of the nursery the other side of the car park, and its front door. */
    croissant,
    open, spot, road, near, scatter, haunts, gnomes, route, along,
    /** Somewhere along the streets to send a parcel or a patient. */
    homes: (seed, centre, n, min, max, apart) => scatter(seed, centre, n, min, max, apart),
    get fiveKLine() {
      const { lat, lon, kx, ky } = world.map;
      return fiveLine ||= ROUTE_5K.map(([lo, la]) => [(lo - lon) * kx, (lat - la) * ky]);
    },
    get fiveK() {
      return fiveK ||= along(this.fiveKLine, 160, true);
    },
    /** The film studios' course: gates on the roads round the school. */
    get stunt() {
      const film = pois.nfts;
      return gates ||= { at: road(film.x, film.y), gates: along(route(road(film.x, film.y), road(film.x + 200, film.y - 120), road(film.x, film.y - 300), road(film.x, film.y)).map(p => p), 90).slice(0, 9) };
    },
    /** The man from County Hall's way out of the Old Town. */
    get flight() {
      return flight ||= route(road(pois.church.x, pois.church.y), road(pois.saracens.x + 120, pois.saracens.y - 60), road(pois.nfts.x, pois.nfts.y),
        road(pois.church.x - 180, pois.church.y + 40), road(pois.rugby.x, pois.rugby.y));
    },
    MAIN,
  };
}
