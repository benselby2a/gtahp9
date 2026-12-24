import { test, run, assert, DT, flatWorld, MAP } from './helpers.js';
import { createWorld, buildingAt, insideMap } from '../js/world.js';
import { createCar, stepCars, speedOf, TYPES } from '../js/vehicles.js';
import { createPerson, stepPerson } from '../js/people.js';
import { createGame, stepGame, getInOrOut, carInReach } from '../js/game.js';
import { nearSeg } from '../js/util.js';

// a wall running north to south at x = 0, solid to its east
const house = { p: [0, -40, 8, -40, 8, 40, 0, 40], h: 6 };
const sim = (world, cars, seconds, control = {}) => {
  const events = [];
  for (let i = 0; i < seconds * 60; i++) stepCars(world, cars, () => control, DT, events);
  return events;
};
const launch = (car, v) => { car.driver = 'test'; car.vx = Math.cos(car.a) * v; car.vy = Math.sin(car.a) * v; return car; };

test('head-on stops you, a shallow angle scrapes along', () => {
  const world = flatWorld(createWorld, { buildings: [house] });
  const head = launch(createCar('hatch', -10, 0, 0), 20);
  sim(world, [head], 1);
  assert.ok(speedOf(head) < 3, `head-on kept ${speedOf(head)}`);
  const glance = launch(createCar('hatch', -4, -20, Math.PI / 2 - 0.2), 20);
  sim(world, [glance], 1);
  assert.ok(glance.vy > 12, `glancing kept only ${glance.vy}`);
  assert.ok(glance.x < 0);
});

test('a van shoves a hatchback further than the reverse', () => {
  const shove = (a, b) => {
    const world = flatWorld(createWorld);
    const mover = launch(createCar(a, -10, 0, 0), 15), still = createCar(b, 0, 0, 0);
    sim(world, [mover, still], 3);
    return still.x;
  };
  const vanHits = shove('van', 'hatch'), hatchHits = shove('hatch', 'van');
  assert.ok(vanHits > hatchHits * 1.5, `${vanHits} v ${hatchHits}`);
});

test('nothing passes through at top speed', () => {
  for (const type of Object.keys(TYPES)) {
    for (const a of [0, 0.3, 0.8, -1.2]) {
      const world = flatWorld(createWorld, { buildings: [{ p: [0, -40, 0.6, -40, 0.6, 40, 0, 40], h: 6 }] });
      const c = launch(createCar(type, -6, 0, a), TYPES[type].top * 1.1);
      for (let i = 0; i < 60; i++) { stepCars(world, [c], () => ({ throttle: 1 }), DT); assert.ok(c.x < 0, `${type} at ${a} got through: ${c.x}`); }
    }
    const world = flatWorld(createWorld);
    const c = launch(createCar(type, -30, 0, 0), TYPES[type].top), other = launch(createCar(type, 30, 0, Math.PI), TYPES[type].top);
    for (let i = 0; i < 90; i++) { stepCars(world, [c, other], () => ({ throttle: 1 }), DT); assert.ok(c.x < other.x, `${type} passed through ${type}`); }
  }
});

test('a car on a bridge and one beneath it do not collide', () => {
  const world = flatWorld(createWorld);
  const under = createCar('hatch', 0, 0, Math.PI / 2), over = launch(createCar('hatch', -10, 0, 0), 15);
  over.lv = 1;
  // the deck keeps the top car on level 1
  const deck = flatWorld(createWorld, { nodes: [[-40, 0], [40, 0]], edges: [{ a: 0, b: 1, t: 'primary', w: 8, p: [-40, 0, 40, 0], l: 1 }] });
  sim(deck, [over, under], 1.2);
  assert.equal(under.x, 0);
  assert.equal(under.y, 0);
  assert.ok(over.x > 2 && over.lv === 1, `over ${over.x} ${over.lv}`);
  assert.equal(world.broken.size, 0);
});

test('you climb a deck from its end only', () => {
  const deck = flatWorld(createWorld, { nodes: [[-20, 0], [20, 0]], edges: [{ a: 0, b: 1, t: 'primary', w: 8, p: [-20, 0, 20, 0], l: 1 }] });
  const along = launch(createCar('hatch', -30, 0, 0), 12);
  sim(deck, [along], 1);
  assert.equal(along.lv, 1);
  const across = launch(createCar('hatch', 0, -15, Math.PI / 2), 12);
  sim(deck, [across], 2);
  assert.equal(across.lv, 0);
  assert.ok(across.y > 5);
});

test('hedges break, big trees do not', () => {
  const world = flatWorld(createWorld, { lines: [{ k: 'h', p: [0, -10, 0, 10] }], points: [['t', 20, 0]] });
  const c = launch(createCar('hatch', -10, 0, 0), 20);
  const events = sim(world, [c], 0.9, { throttle: 1 });
  assert.ok(events.some(e => e.type === 'smash'));
  sim(world, [c], 1, { throttle: 1 });
  assert.ok(c.x < 20, `through the tree: ${c.x}`);
});

test('the player cannot leave the map on foot or by car', () => {
  const world = createWorld(MAP);
  const xs = MAP.bound.filter((_, i) => !(i % 2)), ys = MAP.bound.filter((_, i) => i % 2);
  const west = Math.min(...xs), east = Math.max(...xs), north = Math.min(...ys);
  for (const [x, y, a] of [[west + 8, -900, Math.PI], [east - 8, -900, 0], [-500, north + 8, -Math.PI / 2], [-800, 290, Math.PI / 2], [200, 440, Math.PI / 2]]) {
    const c = launch(createCar('sport', x, y, a), 40);
    for (let i = 0; i < 240; i++) stepCars(world, [c], () => ({ throttle: 1 }), DT);
    assert.ok(insideMap(world, c.x, c.y), `car left from ${x},${y}: ${c.x},${c.y}`);
    const p = createPerson(x, y);
    if (buildingAt(world, x, y)) continue;
    for (let i = 0; i < 1200; i++) stepPerson(world, p, { mx: Math.cos(a), my: Math.sin(a), sprint: true }, [], DT);
    assert.ok(insideMap(world, p.x, p.y), `walker left from ${x},${y}`);
  }
});

test('the game starts outside Vinny & Ted and you can get in and drive off', () => {
  const game = createGame(MAP), { person, cars, world, start } = game;
  assert.ok(Math.hypot(start.car.x, start.car.y) < 30, 'start is not near Vinny & Ted');
  assert.ok(!buildingAt(world, person.x, person.y) && !buildingAt(world, cars[0].x, cars[0].y));
  // you are in the car park, with your car a few steps off
  assert.ok(Math.hypot(person.x - start.car.x, person.y - start.car.y) < 9 && Math.hypot(person.x - start.marjorie.x, person.y - start.marjorie.y) < 9);
  Object.assign(person, { x: start.car.x, y: start.car.y + 1.8 });
  assert.equal(carInReach(game), cars[0]);
  // pointing out at the street
  const c = start.car, ahead = d => Math.min(...[...world.roads.near(c.x, c.y, 60)].filter(s => s.e.t === 'primary').map(s => nearSeg(c.x + Math.cos(c.a) * d, c.y + Math.sin(c.a) * d, s.ax, s.ay, s.bx, s.by).d));
  assert.ok(ahead(8) < ahead(-8), 'the car has its back to the road');
  for (const t of ['hatch', 'suv', 'sport', 'van']) assert.ok(cars.some(c => c.type === t && Math.hypot(c.x, c.y) < 260), `no ${t} nearby`);
  assert.ok(getInOrOut(game));
  const from = { x: cars[0].x, y: cars[0].y };
  for (let i = 0; i < 120; i++) stepGame(game, { throttle: 1 }, DT);
  assert.ok(Math.hypot(cars[0].x - from.x, cars[0].y - from.y) > 8, 'did not drive off');
  for (let i = 0; i < 300; i++) stepGame(game, { handbrake: true }, DT);
  assert.ok(getInOrOut(game), 'could not get out');
  assert.ok(!game.car && !buildingAt(world, person.x, person.y));
});

await run('crash');
