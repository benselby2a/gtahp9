import { test, run, assert } from './helpers.js';
import { WALK, createPerson, stepPerson } from '../js/people.js';
import { createWorld } from '../js/world.js';
import { flatWorld, DT } from './helpers.js';

const world = flatWorld(createWorld);
const go = (p, control, seconds) => { for (let t = 0; t < seconds; t += DT) stepPerson(world, p, control, [], DT); return Math.hypot(p.vx, p.vy); };

test('walking starts, turns and stops within a moment', () => {
  const p = createPerson(0, 0);
  assert.ok(go(p, { mx: 1, my: 0 }, 0.15) > WALK.speed * 0.9, 'slow to start');
  go(p, { mx: -1, my: 0 }, 0.15);
  assert.ok(p.vx < -WALK.speed * 0.85, 'slow to turn back');
  assert.ok(go(p, {}, 0.3) === 0, 'still creeping');
});

test('a run gathers, and takes a stride to pull up', () => {
  const p = createPerson(0, 0);
  assert.ok(go(p, { mx: 1, my: 0, sprint: true }, 0.12) < WALK.sprint * 0.8);
  assert.ok(go(p, { mx: 1, my: 0, sprint: true }, 0.6) > WALK.sprint * 0.97);
  const x = p.x;
  go(p, {}, 0.6);
  assert.ok(p.x - x > 0.3 && p.x - x < 1.2, `slid ${p.x - x} m`);
});

await run('moves');
