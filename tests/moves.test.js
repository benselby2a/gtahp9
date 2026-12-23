import { test, run, assert } from './helpers.js';
import { WALK, createPerson, stepPerson } from '../js/people.js';
import { createWorld } from '../js/world.js';
import { walk, MOVES } from '../js/moves.js';
import { WEAPONS, moveFor, createWeapons } from '../js/weapons.js';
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

const bone = () => ({ position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } } });
const puppet = () => ({ id: 1, scale: { x: 1.25 }, userData: { hips: bone(), back: bone(), head: bone(), ...Object.fromEntries(['arms', 'elbows', 'hands', 'legs', 'knees', 'feet'].map(k => [k, [bone(), bone()]])) } });
/** Where an ankle is: metres in front of the body, and how far off the ground its foot is. */
const foot = (m, i) => {
  const r = m.userData, a = r.legs[i].rotation.z, b = a + r.knees[i].rotation.z;
  return { x: (0.36 * Math.sin(a) + 0.34 * Math.sin(b)) * 1.25, y: (r.hips.position.y - 0.36 * Math.cos(a) - 0.34 * Math.cos(b) - 0.1) * 1.25, tip: b + r.feet[i].rotation.z };
};
function clocked(work) {
  const real = performance.now;
  let now = 1000;
  performance.now = () => now;
  try { work(ms => { now += ms; }); } finally { performance.now = real; }
}

test('a planted foot stays where it was put, at any speed', () => clocked(wait => {
  for (const speed of [1.3, 2.5, 4, 5.5, 7.4]) {
    const m = puppet(), was = [];
    let gone = 0, slid = 0, down = 0, n = 0, low = 0;
    for (let t = 0; t < 4; t += DT) {
      wait(DT * 1000); gone += speed * DT;
      walk(m, gone, speed);
      if (t < 1) continue;
      for (const i of [0, 1]) {
        const f = foot(m, i), at = f.x + gone, flat = f.y < 0.012 && Math.abs(f.tip) < 0.03;
        low = Math.min(low, f.y);
        if (flat && was[i] !== null && was[i] !== undefined) { slid += Math.abs(at - was[i]); down++; }
        was[i] = flat ? at : null;
        n++;
      }
    }
    assert.ok(down > n * 0.05, `${speed} m/s: hardly touches the ground (${down} of ${n})`);
    assert.ok(slid / down < 0.012, `${speed} m/s: slides ${(slid / down * 100).toFixed(1)} cm a frame`);
    assert.ok(low > -0.03, `${speed} m/s: ${low.toFixed(3)} m into the ground`);
  }
}));

test('every move keeps its joints within what a body can do', () => clocked(wait => {
  for (const act of MOVES) for (const side of [-1, 1]) {
    const m = puppet();
    for (let k = 0; k <= 1; k += 0.04) {
      wait(16);
      walk(m, 0, 0, { act, k, side });
      const r = m.userData;
      for (const i of [0, 1]) {
        const e = r.elbows[i].rotation.z, n = r.knees[i].rotation.z;
        assert.ok(e > -0.05 && e < 2.6 && n < 0.05 && n > -2.4, `${act} at ${k.toFixed(2)}: elbow ${e.toFixed(2)}, knee ${n.toFixed(2)}`);
        if (!['fall', 'rise', 'down'].includes(act)) assert.ok(foot(m, i).y > -0.03, `${act} at ${k.toFixed(2)}: foot ${foot(m, i).y.toFixed(2)}`);
      }
    }
  }
  for (let i = 0; i < WEAPONS.length; i++) for (let n = 0; n < 6; n++) assert.ok(MOVES.includes(moveFor(i, n).move), WEAPONS[i].id);
}));

test('a blow lands when the fist gets there, not before', () => {
  const w = createWeapons({ world }), you = createPerson(0, 0), them = { x: 1.2, y: 0 }, hits = [];
  w.attack(you, 0, [them]);
  w.step(DT, [them], t => hits.push(t), you);
  assert.equal(hits.length, 0);
  for (let t = 0; t < 0.2; t += DT) w.step(DT, [them], h => hits.push(h), you);
  assert.deepEqual(hits, [them]);
});

await run('moves');
