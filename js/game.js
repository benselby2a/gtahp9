// The player, the cars and getting in and out of them. No drawing here.
import { rng, SEED, nearSeg, inPoly } from './util.js';
import { createWorld, roadAt, surfaceAt, buildingAt, insideMap, clampToMap, doorstep, MAIN } from './world.js';
import { createCar, stepCars, speedOf, corners, segmentContact, TYPES } from './vehicles.js';
import { createPerson, stepPerson } from './people.js';
import { keepApart } from './crowd.js';
import { createTraffic, SHOPS } from './traffic.js';
import { addFurniture } from './furniture.js';
import { createTrains } from './trains.js';
import { createLoose } from './loose.js';
import { SOLO_START } from './daynight.js';
import { createFolk } from './townsfolk.js';
import { createCats } from './animals.js';
import { createPuddles } from './puddles.js';
import { createPigeons } from './pigeons.js';
import { createTrouble } from './trouble.js';
import { createArmoury } from './armoury.js';
import { UI } from './text.js';
import { createStory } from './story.js';
import { createModes } from './modes.js';
import { createFair } from './fair.js';
import { fresh } from './save.js';

const START_NAME = 'Vinny & Ted';
const PARKED = 90, ON_DRIVES = 45;
const REPAIR_DISTANCE = 120;

/** save: what this player had last time (save.js). */
export function createGame(map, save = fresh()) {
  const world = createWorld(map);
  addFurniture(world);
  addPoliceStation(world);
  const start = findStart(world);
  const person = createPerson(start.person.x, start.person.y);
  person.a = start.person.a;
  const cars = [createCar('hatch', start.car.x, start.car.y, start.car.a, 0)];
  parkCars(world, cars, start);
  parkServices(world, cars);
  const dodgems = createFair(world, cars);
  const game = { world, start, person, cars, car: null, time: 0, repairs: [], events: [], all: cars,
    traffic: createTraffic(world), trains: createTrains(map), carriages: [], queue: [], loose: createLoose(), clock: SOLO_START, clockOffset: null, want: undefined, wantFolk: undefined };
  game.folk = createFolk(world);
  game.cats = createCats(world, cars.slice(1), game.folk.ground.quiet);
  game.puddles = createPuddles(world);
  game.pigeons = createPigeons(game.folk.ground.paths, game.folk.ground.pose, start.person);
  game.armoury = createArmoury(world, game.folk.ground.paths, game.folk.ground.pose, start.person);
  game.trouble = createTrouble(game);
  game.fair = dodgems;
  game.story = createStory(game, save);
  game.modes = createModes(game);
  return game;
}

const spot = o => ({ x: o.x, y: o.y });
/** Where every player is, ourselves first. */
function players(game) {
  return [spot(game.car || game.person), ...[...(game.share?.peers.values() || [])].filter(p => p.shown).map(p => spot(p.person))];
}
function trafficContext(game, now) {
  const where = players(game);
  const people = [...(game.share?.peers.values() || [])].filter(p => p.shown && p.foot).map(p => ({ ...p.person, person: true }));
  if (!game.car) people.push({ x: game.person.x, y: game.person.y, lv: game.person.lv, person: true });
  // drivers stop for anybody crossing
  for (const w of game.folk.list) if (!w.off && roadAt(game.world, w.x, w.y)) people.push({ x: w.x, y: w.y, lv: 0 });
  return { id: game.share?.id || 1, me: where[0], players: where, cars: game.all, people, want: game.want, open: !!game.chase, spawning: !game.share?.settling(now) };
}
const everything = game => [...game.cars, ...game.traffic.active()];

function folkContext(game, now) {
  const id = game.share?.id || 1, p = game.car || game.person;
  const who = (id, o, foot) => ({ id, x: o.x, y: o.y, lv: o.lv, foot, speed: Math.hypot(o.vx, o.vy) });
  const players = [{ ...who(id, p, !game.car), open: !!game.chase }];
  for (const q of game.share?.peers.values() || []) {
    if (!q.shown) continue;
    const car = !q.foot && game.all.find(c => c.owner === q.id && c.driver === 'peer');
    players.push(who(q.id, car || q.person, !!q.foot));
  }
  return { id, me: players[0], players, cars: game.all, loose: game.loose, want: game.wantFolk, spawning: !game.share?.settling(now) };
}

// whatever might frighten a pigeon: they are used to the traffic, but not to you
function movers(game) {
  const out = game.all.filter(c => c.driver !== 'ai' && Math.abs(c.vx) + Math.abs(c.vy) > 2).map(c => ({ x: c.x, y: c.y, car: true, speed: Math.hypot(c.vx, c.vy) }));
  players(game).forEach((p, i) => out.push({ x: p.x, y: p.y, car: false, speed: i || game.car ? 2 : Math.hypot(game.person.vx, game.person.vy) }));
  return out;
}

/** Somebody has sounded a horn: people nearby have views. */
export function honked(game, x, y, id = game.share?.id || 1) {
  game.folk.honk(x, y, id);
}

// Gerald, or somebody feisty, has had enough of you.
function shoved(game) {
  for (const e of game.events) {
    if (e.type !== 'shove') continue;
    if (game.car) { game.car.jolt = 1; continue; }
    const p = game.person, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
    const push = e.goose ? 9 : 4;
    p.vx += dx / d * push; p.vy += dy / d * push;
  }
}

/** Fill the streets before the first look at them. */
export function startTraffic(game) {
  game.all = everything(game);
  game.traffic.prefill(trafficContext(game, 0));
  game.all = everything(game);
  game.folk.prefill(folkContext(game, 0));
}

/**
 * The map has no police station, so an unnamed building by the railway station becomes it: the
 * nearest decent-sized one on a road. It gets a sign, and a place on the big map.
 */
export function addPoliceStation(world) {
  const { pois, buildings } = world.map;
  let best = null;
  for (const b of buildings) {
    if (b.q || b.k === 'o' || b.n || (b.s && !b.police)) continue;
    let x = 0, y = 0, area = 0;
    for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) {
      x += b.p[i] * 2 / b.p.length; y += b.p[i + 1] * 2 / b.p.length;
      area += (b.p[j] * b.p[i + 1] - b.p[i] * b.p[j + 1]) / 2;
    }
    const d = Math.hypot(x - pois.station.x, y - pois.station.y);
    if (Math.abs(area) < 150 || d < 30 || (best && d >= best.d)) continue;
    const street = [...world.roads.near(x, y, 20)].some(s => !s.lv && s.e.n && s.e.t !== 'service' && s.e.t !== 'track' && nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < 22);
    if (street) best = { b, x, y, d };
  }
  Object.assign(best.b, { s: [UI.policeStation], police: true });
  pois.police = { n: UI.policeStation, x: best.x, y: best.y, door: doorstep(world, best.b.p) };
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
    if (!clear(x, y, gap) || !insideMap(world, x, y) || (type === 'bus' && e.w < 7)) return false;
    const car = createCar(type, x, y, Math.atan2(uy, ux) + (side > 0 ? Math.PI : 0), Math.floor(random() * 6));
    for (const s of world.solids.near(x, y, 7)) if (s.r === undefined && s.lv === 0 && segmentContact(car, s)) return false;
    if (MAIN.has(e.t) && random() < 0.6) return false;
    cars.push(car);
    return true;
  };
  // one of each near the start
  const near = roads.filter(e => Math.hypot(e.p[0] - start.car.x, e.p[1] - start.car.y) < 220);
  for (const type of ['sport', 'suv', 'van']) for (let n = 0; n < 300 && !tryPark(near[Math.floor(random() * near.length)], type, 14); n++);
  const drives = world.plots.filter(p => p.drive && p.drive.d + p.drive.back > 6.5);
  for (let n = 0, put = 0; n < 1000 && put < ON_DRIVES; n++) {
    const { w, drive } = drives[Math.floor(random() * drives.length)], d = drive.d - 3.2, type = kinds[put % 2 ? 0 : 1];
    const x = w.x + w.tx * drive.u + w.nx * d, y = w.y + w.ty * drive.u + w.ny * d;
    const car = createCar(type, x, y, Math.atan2(-w.ny, -w.nx) + (random() < 0.5 ? Math.PI : 0), Math.floor(random() * 6));
    if (!clear(x, y, 30) || !insideMap(world, x, y) || [...world.solids.near(x, y, 7)].some(s => s.r === undefined && s.lv === 0 && segmentContact(car, s))) continue;
    cars.push(car);
    put++;
  }
  for (let n = 0; n < 4000 && cars.length < PARKED; n++) tryPark(roads[Math.floor(random() * roads.length)], kinds[cars.length % kinds.length], 45);
  // the odd ones out, within a stroll of the start
  const wide = world.map.edges.filter(e => (e.t === 'residential' || MAIN.has(e.t)) && !e.l && !e.o && e.w >= 6 && Math.hypot(e.p[0] - start.car.x, e.p[1] - start.car.y) < 450);
  for (const type of ['taxi', 'float', 'tractor', 'bus', 'delivery']) for (let n = 0; n < 600 && !tryPark(wide[Math.floor(random() * wide.length)], type, 12); n++);
  cars[cars.length - 1].colour = SHOPS.indexOf('vinny');
  parkBadly(world, cars, random, clear);
}

// A police car at the police station, an ambulance at the medical centre and a fire engine at Holtspur.
function parkServices(world, cars) {
  // the last two are more patrol cars for cops and robbers: after the others, so their numbers stay put
  for (const [type, place] of [['police', 'police'], ['ambulance', 'medical'], ['fire', 'holtspur'], ['police', 'police'], ['police', 'police']]) {
    const poi = world.map.pois[place];
    const spots = [];
    for (const s of world.roads.near(poi.x, poi.y, 90)) {
      if (s.lv || s.e.t === 'track' || s.w < 5) continue;
      const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
      for (let d = 4; d < len - 4; d += 4) {
        for (const side of [1, -1]) {
          const ux = (s.bx - s.ax) / len, uy = (s.by - s.ay) / len, off = s.w / 2 - TYPES[type].wid / 2 - 0.1;
          const x = s.ax + ux * d - uy * side * off, y = s.ay + uy * d + ux * side * off;
          spots.push({ x, y, a: Math.atan2(uy, ux) + (side > 0 ? Math.PI : 0), d: Math.hypot(x - poi.x, y - poi.y) });
        }
      }
    }
    spots.sort((a, b) => a.d - b.d);
    for (const p of spots) {
      const car = createCar(type, p.x, p.y, p.a, 0);
      if (cars.some(c => Math.hypot(c.x - p.x, c.y - p.y) < 9)) continue;
      if ([...world.solids.near(p.x, p.y, 7)].some(s => s.r === undefined && s.lv === 0 && segmentContact(car, s))) continue;
      cars.push(car);
      break;
    }
  }
}

// 4x4s across two spaces, as is traditional.
function parkBadly(world, cars, random, clear) {
  const lots = world.map.areas.filter(a => a.k === 'bays' || a.k === 'park_lot');
  let count = 0;
  for (let n = 0; n < 1500 && count < 14 && lots.length; n++) {
    const a = lots[Math.floor(random() * lots.length)];
    const i = 2 * Math.floor(random() * (a.p.length / 2)), j = 2 * Math.floor(random() * (a.p.length / 2));
    const k = 0.25 + random() * 0.5, x = a.p[i] + (a.p[j] - a.p[i]) * k, y = a.p[i + 1] + (a.p[j + 1] - a.p[i + 1]) * k;
    if (!inPoly(a.p, x, y) || !clear(x, y, 7) || roadAt(world, x, y, 0, -0.5)?.e.t === 'residential') continue;
    const e = (i + 2) % a.p.length, along = Math.atan2(a.p[e + 1] - a.p[i + 1], a.p[e] - a.p[i]);
    const car = createCar('suv', x, y, along + Math.PI / 2 + (random() - 0.5) * 0.7, Math.floor(random() * 6));
    let blocked = false;
    for (const s of world.solids.near(x, y, 5)) if (s.lv === 0 && s.r === undefined && segmentContact(car, s)) blocked = true;
    if (!blocked) { cars.push(car); count++; }
  }
}

/** The car you could get into from where you stand, or null. */
export function carInReach(game) {
  if (game.car) return null;
  const p = game.person;
  let best = null, bestD = 1.8;
  // parked cars, and anybody else's once it is going slowly enough
  for (const c of game.all) {
    if (c.off || c.wreck || c.burning || (c.driver && c.driver !== 'ai') || c.lv !== p.lv || Math.abs(c.x - p.x) > 8 || Math.abs(c.y - p.y) > 8 || speedOf(c) > 4) continue;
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
  if (c.ai) { takeTraffic(game, c); return true; }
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

/** Help yourself to a car from the traffic. It stays a traffic slot, so the others still see it. */
function takeTraffic(game, c) {
  if (c.driver === 'ai') game.queue.push({ type: 'jacked', car: c });
  Object.assign(c.ai, { taken: true, mood: 0, drop: 0, yielding: 0, blocker: null });
  Object.assign(c, { rail: false, control: null, remote: false, tracked: null, bumped: false });
  c.owner = game.share?.id || 1;
  c.epoch = (c.epoch + 1) & 255;
  c.driver = 'player';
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
    if (game.all.some(o => o !== c && !o.off && o.lv === c.lv && Math.hypot(o.x - x, o.y - y) < o.spec.wid / 2 + 0.3)) continue;
    Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0, lv: c.lv, a: c.a, pa: c.a });
    c.driver = null;
    game.car = null;
    if (game.share?.id && !c.ai) game.share.getOut(c);
    return true;
  }
  return false;
}

/** One fixed step. input: { mx, my, sprint, throttle, steer, handbrake, aim } */
export function stepGame(game, input, dt) {
  game.time += dt;
  game.events.length = 0;
  game.fair.step(game, dt);
  game.events.push(...game.queue.splice(0));
  game.clock = game.clockOffset === null ? game.clock + dt : (Date.now() + game.clockOffset) / 1000;
  game.all = everything(game);
  game.traffic.step(trafficContext(game, performance.now()), dt, game.events);
  game.all = game.all.filter(c => !c.off);
  stepCars(game.world, game.all, c => c.driver === 'player' ? input : c.control, dt, game.events);
  game.carriages = game.trains.carriages(game.clock);
  game.trains.hit(game.carriages, game.all, game.car ? null : game.person, game.events);
  if (game.car) {
    const c = game.car;
    Object.assign(game.person, { px: game.person.x, py: game.person.y, x: c.x, y: c.y, lv: c.lv, a: c.a, pa: c.pa });
  } else stepPerson(game.world, game.person, input, game.all, dt);
  game.puddles.step(game.all, game.time, game.events);
  game.folk.step(folkContext(game, performance.now()), dt, game.events);
  game.cats.step(game.clock, game.all, game.world.broken, dt);
  game.pigeons.step(movers(game), dt);
  shoved(game);
  game.trouble.step(players(game), dt);
  keepApart(game, dt);
  spills(game);
  game.loose.step(game.world, game.all, dt);
  repair(game);
  game.story.update(dt);
  game.modes.update(dt);
}

// A delivery van that takes a real knock loses its load, once.
function spills(game) {
  const found = [];
  for (const e of game.events) {
    if (e.type !== 'crash' || e.speed < 4) continue;
    for (const c of [e.car, e.other]) if (c?.ai?.kind === 'delivery' && !c.ai.spilled && !c.remote) { c.ai.spilled = true; found.push(c); }
  }
  for (const car of found) spillLoad(game, car, game.events);
}

export function spillLoad(game, car, events) {
  game.loose.spill(car, SHOPS[car.colour % SHOPS.length]);
  events?.push({ type: 'spilled', x: car.x, y: car.y });
}

// Broken hedges, fences, saplings and street furniture come back once nobody is near.
function repair(game) {
  for (const e of game.events) if (e.type === 'smash') game.repairs.push(e.solid);
  const n = game.repairs.length;
  if (!n) return;
  const s = game.repairs[Math.floor(game.time * 60) % n];
  const x = s.x ?? s.ax, y = s.y ?? s.ay;
  if (players(game).some(p => Math.hypot(x - p.x, y - p.y) < REPAIR_DISTANCE)) return;
  game.world.broken.delete(s.id);
  game.repairs.splice(game.repairs.indexOf(s), 1);
  game.events.push({ type: 'repair', solid: s });
}

export const onRoad = (game, x, y) => surfaceAt(game.world, x, y) === 'road' || !!roadAt(game.world, x, y);
export { clampToMap };
