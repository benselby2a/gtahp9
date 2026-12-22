import { createGame } from '../js/game.js';
// A test driver goes between random points on the main roads for ten simulated minutes.
import { test, run, assert, DT, MAP } from './helpers.js';
import { createWorld, route, buildingAt, insideMap, MAIN } from '../js/world.js';
import { createCar, stepCars, forwardSpeed, speedOf } from '../js/vehicles.js';
import { rng, wrap, nearSeg, clamp } from '../js/util.js';

/** Follow a path: aim at a point a little way ahead, slow for bends. */
function steer(path, state, car) {
  let best = state.i, bestD = Infinity;
  for (let i = state.i; i < Math.min(path.length - 3, state.i + 16); i += 2) {
    const d = nearSeg(car.x, car.y, path[i], path[i + 1], path[i + 2], path[i + 3]).d;
    if (d < bestD) { bestD = d; best = i; }
  }
  state.i = best;
  const at = ahead => {
    const n = nearSeg(car.x, car.y, path[best], path[best + 1], path[best + 2], path[best + 3]);
    let x = n.x, y = n.y, i = best + 2;
    while (i < path.length) {
      const d = Math.hypot(path[i] - x, path[i + 1] - y);
      if (d >= ahead) return [x + (path[i] - x) * ahead / d, y + (path[i + 1] - y) * ahead / d];
      ahead -= d; x = path[i]; y = path[i + 1]; i += 2;
    }
    return [x, y];
  };
  const [tx, ty] = at(5), [fx, fy] = at(18);
  const aim = Math.atan2(ty - car.y, tx - car.x);
  const bend = Math.abs(wrap(Math.atan2(fy - ty, fx - tx) - car.a));
  const want = clamp(13 - bend * 10, 4, 13), v = forwardSpeed(car);
  return { aim, throttle: v < want ? 0.7 : v > want + 2 ? -0.6 : 0 };
}

test('ten minutes of driving: never stuck, never in a building', () => {
  const world = createWorld(MAP);
  const random = rng(7);
  const main = [...new Set(MAP.edges.filter(e => MAIN.has(e.t)).flatMap(e => [e.a, e.b]))].filter(n => world.connected.has(n));
  const pick = () => main[Math.floor(random() * main.length)];
  let at = pick(), car = null, path = null, state = null, trips = 0, stuck = 0, last = null, metres = 0;
  for (let frame = 0; frame < 600 * 60; frame++) {
    if (!path) {
      const to = pick();
      path = route(world, at, to);
      if (!path || path.length < 6) { path = null; continue; }
      const a = Math.atan2(path[3] - path[1], path[2] - path[0]);
      if (!car) { car = createCar('hatch', path[0], path[1], a); car.driver = 'test'; last = [car.x, car.y]; }
      state = { i: 0, to, a };
    }
    const c = steer(path, state, car);
    // turn round at the start of a new trip
    if (state.i === 0 && Math.abs(wrap(state.a - car.a)) > 2) Object.assign(car, { a: state.a, x: path[0], y: path[1], vx: 0, vy: 0 });
    stepCars(world, [car], () => c, DT);
    assert.ok(car.lv === 1 || !buildingAt(world, car.x, car.y), `inside a building at ${car.x},${car.y}`);
    assert.ok(insideMap(world, car.x, car.y), 'left the map');
    assert.ok(!car.rescued, `had to be rescued at ${car.x.toFixed(1)},${car.y.toFixed(1)}`);
    metres += speedOf(car) * DT;
    if (frame % 300 === 299) {
      stuck = Math.hypot(car.x - last[0], car.y - last[1]) < 3 ? stuck + 1 : 0;
      last = [car.x, car.y];
      assert.ok(stuck < 2, `stuck at ${car.x.toFixed(1)},${car.y.toFixed(1)} lv ${car.lv}`);
    }
    if (Math.hypot(path.at(-2) - car.x, path.at(-1) - car.y) < 6) { at = state.to; path = null; trips++; }
  }
  assert.ok(trips >= 4 && metres > 4000, `only ${trips} trips, ${metres.toFixed(0)} m`);
});

test('every road bridge takes you over and back down', () => {
  const world = createWorld(MAP);
  const nodes = MAP.nodes;
  const bridges = MAP.edges.filter(e => e.l && e.s);
  assert.ok(bridges.length >= 2, `only ${bridges.length} bridges`);
  for (const e of bridges) {
    // from a little before one end to a little past the other, along the joining roads
    const reach = (end, inner) => {
      const [ex, ey] = nodes[end], [ix, iy] = inner, d = Math.hypot(ex - ix, ey - iy) || 1;
      return [ex + (ex - ix) / d * 6, ey + (ey - iy) / d * 6];
    };
    const p = e.p, n = p.length;
    const path = [...reach(e.a, [p[2], p[3]]), ...p, ...reach(e.b, [p[n - 4], p[n - 3]])];
    const car = createCar('hatch', path[0], path[1], Math.atan2(path[3] - path[1], path[2] - path[0]));
    car.driver = 'test';
    const state = { i: 0 };
    let up = false, arrived = false;
    for (let frame = 0; frame < 1500 && !arrived; frame++) {
      stepCars(world, [car], () => steer(path, state, car), DT);
      up ||= car.lv === 1;
      arrived = Math.hypot(path.at(-2) - car.x, path.at(-1) - car.y) < 4;
    }
    const where = `${e.n || e.t} at ${p[0]},${p[1]}`;
    assert.ok(up, `never got onto ${where}`);
    assert.ok(arrived && !car.rescued, `did not get across ${where}: ${car.x},${car.y}`);
  }
});

test('steering help eases a player along the road, and leaves a turn alone', () => {
  const g = createGame(MAP), car = g.cars[0];
  const road = g.world.roads.near(car.x, car.y, 30);
  const s = [...road].filter(o => !o.lv && Math.hypot(o.bx - o.ax, o.by - o.ay) > 15)[0];
  const along = Math.atan2(s.by - s.ay, s.bx - s.ax);
  const go = (assist, steer) => {
    Object.assign(car, { x: s.ax, y: s.ay, a: along + 0.2, vx: Math.cos(along + 0.2) * 10, vy: Math.sin(along + 0.2) * 10, w: 0, driver: 'player', lv: 0 });
    for (let i = 0; i < 30; i++) stepCars(g.world, [car], () => ({ throttle: 0.5, steer, assist }), DT);
    return wrap(car.a - along);
  };
  assert.ok(Math.abs(go(false, 0) - 0.2) < 0.02, 'no help: carries straight on');
  assert.ok(Math.abs(go(true, 0)) < 0.1, 'help: lines up');
  assert.ok(go(true, 1) > 0.5, 'steering wins');
});

await run('drive');
