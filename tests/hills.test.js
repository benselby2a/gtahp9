import { test, run, MAP, DT, assert } from './helpers.js';
import { hill, climb, footing } from '../js/hills.js';
import { createWorld } from '../js/world.js';
import { TYPES, createCar, stepCars, speedOf } from '../js/vehicles.js';

const world = createWorld(MAP);
/** The steepest straight bit of road for cars. */
let steep = null;
for (const e of MAP.edges) if (!e.l && /residential|tertiary|secondary|unclassified/.test(e.t)) for (let i = 0; i + 3 < e.p.length; i += 2) {
  const [x, y, u, v] = e.p.slice(i, i + 4), a = Math.atan2(v - y, u - x), len = Math.hypot(u - x, v - y), up = climb((x + u) / 2, (y + v) / 2, a);
  if (len > 18 && Math.abs(up) > (steep?.up || 0)) steep = { x: (x + u) / 2, y: (y + v) / 2, a: up > 0 ? a : a + Math.PI, up: Math.abs(up) };
}

test('the land is about as high as the real one, with no cliffs', () => {
  assert.ok(Math.abs(hill(0, 0) - 113) < 5, `${hill(0, 0)} m at the start`);
  let low = Infinity, high = 0;
  for (let i = 0; i + 1 < MAP.nodes.length; i++) { const n = MAP.nodes[i], h = hill(n[0] ?? n.x, n[1] ?? n.y); low = Math.min(low, h); high = Math.max(high, h); }
  assert.ok(high - low > 30 && high - low < 100, `${low} to ${high}`);
  assert.ok(steep.up > 0.05 && steep.up < 0.35, `steepest road ${steep.up}`);
});

test('off the edge of the survey is still ground', () => assert.ok([[-9e4, 0], [9e4, 9e4], [0, -9e4]].every(p => hill(...p) > 30)));

test('buildings stand on the ground with foundations down to the lowest corner', () => {
  for (const b of MAP.buildings) {
    const { at, drop } = footing(b.p);
    for (let i = 0; i < b.p.length; i += 2) assert.ok(at - drop < hill(b.p[i], b.p[i + 1]), 'a gap under a wall');
  }
});

test('every car gets up the steepest road, and hills help going down', () => {
  const go = (type, a) => {
    const c = createCar(type, steep.x, steep.y, a);
    c.driver = 'player';
    for (let i = 0; i < 60; i++) stepCars(world, [c], () => ({ throttle: 1, steer: 0 }), DT);
    return speedOf(c);
  };
  for (const type of Object.keys(TYPES)) {
    const up = go(type, steep.a), down = go(type, steep.a + Math.PI);
    assert.ok(up > 0.3, `${type} stuck at ${up}`);
    assert.ok(down > up, `${type}: ${down} down, ${up} up`);
  }
});

await run('hills');
