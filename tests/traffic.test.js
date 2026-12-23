import { TRAFFIC } from '../js/traffic.js';
import { test, run, assert, DT, flatWorld, MAP } from './helpers.js';
import { createWorld } from '../js/world.js';
import { createCar, stepCars, speedOf, overlaps } from '../js/vehicles.js';
import { createGame, stepGame, startTraffic } from '../js/game.js';

const inside = list => {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j];
    if (a.lv === b.lv && Math.hypot(a.x - b.x, a.y - b.y) < 12 && overlaps(a, b, 0.25)) out.push([a, b]);
  }
  return out;
};

/** The first traffic car that will do, once there is one. */
function waitFor(game, suits) {
  for (let i = 0; i < 60 * 60; i++) {
    const car = game.traffic.active().find(suits);
    if (car) return car;
    stepGame(game, {}, DT);
  }
  throw new Error('no such car came along');
}

test('traffic runs for 30 minutes without a permanent jam', () => {
  const game = createGame(MAP);
  startTraffic(game);
  const step = 1 / 30, stuck = new Map();
  let worst = 0, moving = 0, samples = 0, fewest = Infinity;
  for (let i = 0; i < 30 * 60 * 30; i++) {
    stepGame(game, {}, step);
    if (i % 30) continue;
    const list = game.traffic.active();
    fewest = Math.min(fewest, list.length);
    for (const c of list) {
      const key = `${c.slot}:${c.epoch}`, still = speedOf(c) < 0.3 ? (stuck.get(key) || 0) + 1 : 0;
      stuck.set(key, still);
      worst = Math.max(worst, still);
      moving += speedOf(c) > 1; samples++;
    }
  }
  assert.ok(fewest >= 12, `only ${fewest} cars at one point`);
  assert.ok(worst < 90, `a car sat still for ${worst} s`);
  assert.ok(moving / samples > 0.7, `only ${Math.round(100 * moving / samples)}% moving`);
});

test('a six-car pile-up settles in a few seconds with nothing inside anything', () => {
  const world = flatWorld(createWorld);
  const cars = [[-24, 0, 0, 20], [-12, 0.6, 0, 6], [0, -12, Math.PI / 2, 14], [12, 0, Math.PI, 16], [2, 12, -Math.PI / 2, 12], [0, 0, 0.7, 0]].map(([x, y, a, v]) => {
    const c = createCar('hatch', x, y, a);
    c.driver = 'ai'; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v;
    return c;
  });
  for (let i = 0; i < 6 * 60; i++) stepCars(world, cars, () => ({ handbrake: true }), DT);
  for (const c of cars) assert.ok(speedOf(c) < 0.2 && Math.abs(c.w) < 0.2, `still going at ${speedOf(c).toFixed(2)}`);
  assert.equal(inside(cars).length, 0);
});

test('a stopped van does not block the road', () => {
  const game = createGame(MAP);
  startTraffic(game);
  const car = waitFor(game, c => c.ai.link.len - c.ai.s > 40 && c.ai.link.half >= 3);
  game.traffic.cars.forEach(c => c !== car && game.traffic.remove(c));
  game.want = 0;
  Object.assign(game.person, { x: car.x + 40, y: car.y + 40 });
  const p = game.traffic.lanes.pose(car.ai.link, car.ai.next, null, car.ai.s + 20);
  const van = createCar('van', p.x, p.y, p.a);
  game.cars.length = 0;
  game.cars.push(van);
  const goal = car.ai.odo + 35;
  for (let i = 0; i < 60 * 25 && !car.off && car.ai.odo < goal; i++) stepGame(game, {}, DT);
  assert.ok(!car.off && car.ai.odo >= goal, `only got ${car.off ? 'removed' : (goal - car.ai.odo).toFixed(1) + ' m short'}`);
  assert.equal(inside([car, van]).length, 0);
});

test('a knocked car finds its way back to its lane', () => {
  const game = createGame(MAP);
  startTraffic(game);
  const car = waitFor(game, c => c.ai.link.len - c.ai.s > 40 && c.ai.link.half >= 3);
  game.traffic.cars.forEach(c => c !== car && game.traffic.remove(c));
  game.want = 0;
  game.cars.length = 0;
  Object.assign(game.person, { x: car.x + 40, y: car.y + 40 });
  car.rail = false;
  car.a += 0.9;
  car.vx = 4; car.vy = 3;
  for (let i = 0; i < 60 * 12 && !car.rail; i++) stepGame(game, {}, DT);
  assert.ok(car.rail, 'still off its line');
});

test('out of town there are fewer cars, and hardly any on the side streets', () => {
  const g = createGame(MAP), t = g.traffic;
  const fill = p => {
    t.clear();
    const all = [...g.cars];
    t.prefill({ id: 1, me: p, players: [p], cars: all, people: [] });
    return t.active();
  };
  const town = fill(g.world.map.pois.church).length;
  const out = fill(g.world.map.pois.holtspur);
  assert.ok(out.length <= town * 0.6, `${out.length} of ${town}`);
  assert.ok(out.filter(c => !c.ai.link.main && !t.inTown(c.x, c.y)).length <= TRAFFIC.quiet);
});

await run('traffic');
