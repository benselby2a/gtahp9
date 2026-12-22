// The player, the cars and getting in and out of them. No drawing here.
import { rng, SEED, nearSeg } from './util.js';
import { createWorld, roadAt, surfaceAt, buildingAt, insideMap, clampToMap, MAIN } from './world.js';
import { createCar, stepCars, speedOf, corners, segmentContact, TYPES } from './vehicles.js';
import { createPerson, stepPerson } from './people.js';

const START_NAME = 'Vinny & Ted';
const PARKED = 90;
const REPAIR_DISTANCE = 120;

export function createGame(map) {
  const world = createWorld(map);
  const start = findStart(world);
  const person = createPerson(start.person.x, start.person.y);
  person.a = start.person.a;
  const cars = [createCar('hatch', start.car.x, start.car.y, start.car.a, 0)];
  parkCars(world, cars, start);
  return { world, start, person, cars, car: null, time: 0, repairs: [], events: [] };
}

/** Outside Vinny & Ted: a hatchback at the kerb and you on the pavement beside it. */
export function findStart(world) {
  const pub = world.map.buildings.find(b => b.n === START_NAME || (b.s && b.s[0] === START_NAME));
  let x = 0, y = 0;
  if (pub) {
    for (let i = 0; i < pub.p.length; i += 2) { x += pub.p[i]; y += pub.p[i + 1]; }
    x /= pub.p.length / 2; y /= pub.p.length / 2;
  }
  let best = null;
  for (const s of world.roads.near(x, y, 60)) {
    if (s.lv || s.e.t === 'track' || Math.hypot(s.bx - s.ax, s.by - s.ay) < 5) continue;
    const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
    if (!best || n.d < best.n.d) best = { s, n };
  }
  const { s } = best;
  let t = Math.max(0.15, Math.min(0.85, best.n.t));
  const len = Math.hypot(s.bx - s.ax, s.by - s.ay), ux = (s.bx - s.ax) / len, uy = (s.by - s.ay) / len;
  let px = s.ax + (s.bx - s.ax) * t, py = s.ay + (s.by - s.ay) * t;
  const side = Math.sign((x - px) * -uy + (y - py) * ux) || 1;
  const nx = -uy * side, ny = ux * side;                  // towards the pub
  const carOff = s.w / 2 - TYPES.hatch.wid / 2 - 0.1;
  let personOff = s.w / 2 + 1.2;
  while (personOff > s.w / 2 + 0.2 && buildingAt(world, px + nx * (personOff + 0.5), py + ny * (personOff + 0.5))) personOff -= 0.2;
  // keep left: nearside to the pub
  const a = Math.atan2(uy, ux) + (side > 0 ? Math.PI : 0);
  return {
    car: { x: px + nx * carOff, y: py + ny * carOff, a: Math.atan2(Math.sin(a), Math.cos(a)) },
    person: { x: px + nx * personOff, y: py + ny * personOff, a: Math.atan2(-ny, -nx) },
  };
}

// A few cars of every kind, left around town. The same for everyone.
function parkCars(world, cars, start) {
  const random = rng(SEED + 1);
  const kinds = ['hatch', 'suv', 'van', 'sport', 'hatch', 'suv'];
  const roads = world.map.edges.filter(e => (e.t === 'residential' || MAIN.has(e.t)) && !e.l && !e.o && e.w >= 6);
  const clear = (x, y, gap) => cars.every(c => Math.hypot(c.x - x, c.y - y) > gap);
  const tryPark = (e, type, gap) => {
    const i = 2 * Math.floor(random() * (e.p.length / 2 - 1));
    const ax = e.p[i], ay = e.p[i + 1], bx = e.p[i + 2], by = e.p[i + 3], len = Math.hypot(bx - ax, by - ay);
    if (len < 14) return false;
    const t = 7 / len + random() * (1 - 14 / len), side = random() < 0.5 ? 1 : -1;
    const ux = (bx - ax) / len, uy = (by - ay) / len, off = e.w / 2 - TYPES[type].wid / 2 - 0.1;
    const x = ax + (bx - ax) * t - uy * side * off, y = ay + (by - ay) * t + ux * side * off;
    if (!clear(x, y, gap) || !insideMap(world, x, y)) return false;
    const car = createCar(type, x, y, Math.atan2(uy, ux) + (side > 0 ? Math.PI : 0), Math.floor(random() * 6));
    for (const s of world.solids.near(x, y, 4)) if (s.kind !== 'tree' && s.lv === 0 && segmentContact(car, s)) return false;
    if (MAIN.has(e.t) && random() < 0.6) return false;
    cars.push(car);
    return true;
  };
  // one of each near the start
  const near = roads.filter(e => Math.hypot(e.p[0] - start.car.x, e.p[1] - start.car.y) < 220);
  for (const type of ['sport', 'suv', 'van']) for (let n = 0; n < 300 && !tryPark(near[Math.floor(random() * near.length)], type, 14); n++);
  for (let n = 0; n < 4000 && cars.length < PARKED; n++) tryPark(roads[Math.floor(random() * roads.length)], kinds[cars.length % kinds.length], 45);
}

/** The car you could get into from where you stand, or null. */
export function carInReach(game) {
  if (game.car) return null;
  const p = game.person;
  let best = null, bestD = 1.8;
  for (const c of game.cars) {
    if (c.driver || c.lv !== p.lv || Math.abs(c.x - p.x) > 5 || Math.abs(c.y - p.y) > 5 || speedOf(c) > 4) continue;
    const pts = corners(c);
    const d = Math.min(...pts.map((a, i) => nearSeg(p.x, p.y, ...a, ...pts[(i + 1) % 4]).d));
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

export function getInOrOut(game) {
  if (game.car) return getOut(game);
  const c = carInReach(game);
  if (!c) return false;
  // in a room, ask first: two people can't have one car
  if (game.share?.id) { game.share.getIn(c); return true; }
  enterCar(game, c);
  return true;
}

export function enterCar(game, c) {
  c.driver = 'player';
  c.owner = null;
  c.remote = false;
  game.car = c;
}

function getOut(game) {
  const c = game.car, p = game.person;
  if (speedOf(c) > 5) return false;
  const cos = Math.cos(c.a), sin = Math.sin(c.a), out = c.spec.wid / 2 + 0.7;
  // kerb side first, then the other side, then behind
  for (const [f, s] of [[0, -out], [0, out], [-c.spec.len / 2 - 0.8, 0], [c.spec.len / 2 + 0.8, 0]]) {
    const x = c.x + cos * f - sin * s, y = c.y + sin * f + cos * s;
    if (c.lv === 0 && (buildingAt(game.world, x, y) || !insideMap(game.world, x, y))) continue;
    if (game.cars.some(o => o !== c && o.lv === c.lv && Math.hypot(o.x - x, o.y - y) < o.spec.wid / 2 + 0.3)) continue;
    Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0, lv: c.lv, a: c.a, pa: c.a });
    c.driver = null;
    game.car = null;
    if (game.share?.id) game.share.getOut(c);
    return true;
  }
  return false;
}

/** One fixed step. input: { mx, my, sprint, throttle, steer, handbrake, aim } */
export function stepGame(game, input, dt) {
  game.time += dt;
  game.events.length = 0;
  stepCars(game.world, game.cars, () => input, dt, game.events);
  if (game.car) {
    const c = game.car;
    Object.assign(game.person, { px: game.person.x, py: game.person.y, x: c.x, y: c.y, lv: c.lv, a: c.a, pa: c.pa });
  } else stepPerson(game.world, game.person, input, game.cars, dt);
  repair(game);
}

// Broken hedges, fences and saplings come back once nobody is looking.
function repair(game) {
  for (const e of game.events) if (e.type === 'smash') game.repairs.push(e.solid);
  const p = game.person, n = game.repairs.length;
  if (!n) return;
  const s = game.repairs[Math.floor(game.time * 60) % n];
  const x = s.x ?? s.ax, y = s.y ?? s.ay;
  if (Math.hypot(x - p.x, y - p.y) < REPAIR_DISTANCE) return;
  game.world.broken.delete(s.id);
  game.repairs.splice(game.repairs.indexOf(s), 1);
  game.events.push({ type: 'repair', solid: s });
}

export const onRoad = (game, x, y) => surfaceAt(game.world, x, y) === 'road' || !!roadAt(game.world, x, y);
export { clampToMap };
