import { test, run, assert, DT, MAP, createGame } from './helpers.js';
import { beside } from './roomkit.js';
import { stepGame, startTraffic, getInOrOut } from '../js/game.js';
import { buildingAt, roadAt, MAIN } from '../js/world.js';
import { DOWN, FLEE, FIGHT, PHONE } from '../js/reactions.js';
import { temperOf } from '../js/townsfolk.js';
import { pack, unpack, STATE } from '../js/protocol.js';
import { createShare } from '../js/share.js';
import { DAMAGE, crashes, healthOf, stepDamage } from '../js/damage.js';
import { WANTED } from '../js/wanted.js';
import { WEAPON, WEAPONS } from '../js/weapons.js';
import { stepCars } from '../js/vehicles.js';

function game(quiet = true) {
  const g = createGame(MAP);
  startTraffic(g);
  Object.assign(g.person, beside(g));
  if (quiet) {
    g.want = g.wantFolk = 0;
    g.traffic.clear();
    g.folk.clear();
  }
  return g;
}
const place = (p, x, y) => Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0 });
const steps = (g, seconds, each, input = {}) => {
  const events = [];
  for (let n = 0; n < seconds / DT; n++) {
    stepGame(g, input, DT);
    events.push(...g.events);
    if (each?.() === false) break;
  }
  return events;
};
const wantedAt = (g, stars) => g.trouble.wanted.atLeast(stars);
/** Stand there until they come. They set off from somewhere at random, so you stay wanted however long that takes. */
const waitForArrest = (g, stars) => steps(g, 70, () => { if (g.events.some(e => e.type === 'arrested')) return false; wantedAt(g, stars); });

test('all five wanted levels come and go', () => {
  const g = game();
  const w = g.trouble.wanted;
  for (let n = 1; n <= 5; n++) { w.atLeast(n); assert.equal(w.stars, n); }
  for (let t = 0; t < 120 && w.stars; t += DT) w.step(DT, false, g.person.x, g.person.y);
  assert.equal(w.stars, 0);
  // and not while somebody is looking
  w.atLeast(3);
  for (let t = 0; t < 60; t += DT) w.step(DT, true, 0, 0);
  assert.equal(w.stars, 3);
  // fighting alone gets you there
  w.clear();
  for (let n = 0; n < 6; n++) w.add('officer');
  assert.equal(w.stars, 5);
});

for (const [stars, label] of [[2, 'a warden'], [4, 'police']]) {
  test(`${label} finds and arrests somebody who stands still`, () => {
    const g = game();
    const events = waitForArrest(g, stars);
    assert.ok(events.some(e => e.type === 'arrested'), 'never arrested');
    assert.equal(g.trouble.wanted.stars, 0);
    assert.ok(g.trouble.money < 200);
    // the restart is somewhere sensible, and it doesn't happen twice
    assert.ok(!buildingAt(g.world, g.person.x, g.person.y));
    const th = MAP.pois.police, st = MAP.pois.station;
    assert.ok(Math.hypot(th.x - st.x, th.y - st.y) < 200, 'the police station is by the station');
    assert.ok(Math.hypot(g.person.x - th.x, g.person.y - th.y) < 90);
    const from = { x: g.person.x, y: g.person.y };
    assert.ok(!steps(g, 10).some(e => e.type === 'arrested'));
    steps(g, 1, null, { mx: 1 });
    steps(g, 1, null, { my: 1 });
    assert.ok(Math.hypot(g.person.x - from.x, g.person.y - from.y) > 1, 'trapped');
  });
}

test('after hospital you can walk away', () => {
  const g = game();
  g.trouble.hurt(500);
  assert.ok(steps(g, 1).some(e => e.type === 'hospital'));
  assert.equal(g.trouble.hp, 100);
  const c = MAP.pois.medical, from = { x: g.person.x, y: g.person.y };
  assert.ok(!buildingAt(g.world, from.x, from.y) && Math.hypot(from.x - c.x, from.y - c.y) < 90);
  for (const input of [{ mx: 1 }, { my: 1 }, { mx: -1 }, { my: -1 }]) steps(g, 1, null, input);
  steps(g, 2, null, { mx: 1 });
  assert.ok(Math.hypot(g.person.x - from.x, g.person.y - from.y) > 2, 'trapped');
});

test('an arrest in a car works too', () => {
  const g = game();
  assert.ok(getInOrOut(g));
  wantedAt(g, 4);
  assert.ok(steps(g, 70, () => !g.events.some(e => e.type === 'arrested')).some(e => e.type === 'arrested'));
  assert.equal(g.car, null);
});

test('police get to you from all over town without sticking', () => {
  const g = game();
  const spots = MAP.edges.filter(e => e.t === 'residential' && !e.l && !e.d);
  let reached = 0;
  for (let i = 0; i < 6; i++) {
    const e = spots[Math.floor(spots.length * (i + 0.5) / 6)];
    g.trouble.restart('arrest');
    g.trouble.safe = 1e9;
    place(g.person, e.p[0], e.p[1]);
    let near = false;
    steps(g, 60, () => {
      g.trouble.wanted.atLeast(4);
      near = g.trouble.units.feet.some(f => Math.hypot(f.x - g.person.x, f.y - g.person.y) < 6)
        || [2, 3, 4].some(n => { const c = g.trouble.units.slot(n); return !c.off && Math.hypot(c.x - g.person.x, c.y - g.person.y) < 12; });
      return !near;
    });
    if (near) reached++;
  }
  assert.ok(reached >= 5, `${reached} of 6`);
});

test('at five stars there are roadblocks and a searchlight', () => {
  const g = game();
  g.trouble.safe = 1e9;
  steps(g, 20, () => wantedAt(g, 5));
  assert.ok(g.trouble.police.state.heli);
  assert.ok([0, 2, 3, 4].filter(n => !g.trouble.units.slot(n).off).length >= 3);
  g.trouble.wanted.clear();
  steps(g, 40);
  assert.ok(!g.trouble.police.state.heli);
  assert.equal(g.trouble.units.feet.length, 0);
  assert.ok([0, 1, 2, 3, 4].every(n => g.trouble.units.slot(n).off), 'they all go home');
});

test('each temperament takes being hit differently, and two blows knock anybody out', () => {
  const g = game();
  const want = [FLEE, PHONE, PHONE, FIGHT];
  for (let temper = 0; temper < 4; temper++) {
    let seed = 0;
    while (temperOf(seed) !== temper) seed++;
    const w = g.folk.list[temper];
    g.folk.fill(w, { seed, x: g.person.x + 1, y: g.person.y });
    g.folk.strike(w, 1, { id: 1, x: g.person.x, y: g.person.y });
    assert.equal(w.state, want[temper], `temper ${temper}`);
    assert.ok(w.sayT > 0);
    assert.ok(g.folk.strike(w, 1, { id: 1, x: 0, y: 0 }));
    assert.equal(w.state, DOWN);
  }
});

test('the bat swings, somebody goes down, and word gets about', () => {
  const g = game();
  const w = g.folk.list[0];
  g.folk.fill(w, { seed: 1, x: g.person.x + 1.2, y: g.person.y });
  w.owner = 1;
  g.person.a = g.person.pa = 0;
  g.trouble.weapons.give(WEAPON.bat);
  for (let n = 0; n < 2; n++) {
    place(w, g.person.x + 1.2, g.person.y);
    g.trouble.attack = true;
    steps(g, 0.7);
  }
  assert.equal(w.state, DOWN);
  assert.ok(g.trouble.wanted.stars >= 1);
});

test('you lock on to somebody near, and a tap moves it to somebody else', () => {
  const g = game(), [a, b] = g.folk.list, p = g.person, { lock, weapons } = g.trouble;
  g.folk.fill(a, { seed: 1, x: p.x + 1.2, y: p.y });
  g.folk.fill(b, { seed: 2, x: p.x - 6, y: p.y });
  a.owner = b.owner = 1;
  const hold = () => { if (a.state !== DOWN) place(a, p.x, p.y + 1.2); if (b.state !== DOWN) place(b, p.x - 6, p.y); };
  p.a = p.pa = 0;
  steps(g, 0.1, hold);
  assert.equal(lock.state.at?.folk, a);
  // facing the other way altogether, it still goes to them
  p.a = p.pa = -Math.PI / 2;
  g.trouble.attack = true;
  steps(g, 0.3, hold);
  assert.ok(a.hurt > 0, 'missed somebody right beside you');
  lock.choose(g.trouble.targets().find(t => t.folk === b));
  steps(g, 0.5, hold);
  assert.equal(lock.state.at.folk, b);
  weapons.give(WEAPON.ball); weapons.select(WEAPON.ball);
  for (let n = 0; n < 2; n++) { g.trouble.attack = true; steps(g, 0.9, hold); }
  assert.equal(b.state, DOWN);
  steps(g, 0.1, hold);
  assert.notEqual(lock.state.at?.folk, b, 'still on somebody out cold');
});

test('with easy controls a car slows for a sharp bend, and when you let go', () => {
  const speed = control => {
    const g = game();
    assert.ok(getInOrOut(g));
    const c = g.car;
    c.vx = Math.cos(c.a) * 24; c.vy = Math.sin(c.a) * 24;
    for (let i = 0; i < 24; i++) stepCars({ ...g.world, map: { ...g.world.map, flat: true } }, [c], () => control, DT);
    return Math.hypot(c.vx, c.vy);
  };
  assert.ok(speed({ throttle: 1, steer: 1, easy: true }) < speed({ throttle: 1, steer: 1 }) - 2);
  assert.ok(speed({ throttle: 0, steer: 0, easy: true }) < speed({ throttle: 0, steer: 0 }) - 1);
  assert.ok(Math.abs(speed({ throttle: 1, steer: 0.2, easy: true }) - speed({ throttle: 1, steer: 0.2 })) < 0.1);
});

test('a fast car sends somebody flying, a slow one doesn’t, and they get up', () => {
  for (const [speed, hit] of [[4, false], [20, true]]) {
    const g = game();
    assert.ok(getInOrOut(g));
    const car = g.car, w = g.folk.list[0];
    const ux = Math.cos(car.a), uy = Math.sin(car.a);
    g.folk.fill(w, { seed: 1, x: car.x + ux * 7, y: car.y + uy * 7 });
    w.owner = 1;
    let down = false;
    const spot = { x: w.x, y: w.y };
    steps(g, 1.2, () => {
      car.vx = ux * speed; car.vy = uy * speed;
      if (!down && w.state !== DOWN && !w.leap) place(w, spot.x, spot.y);
      down ||= w.state === DOWN;
    });
    assert.equal(down, hit, `at ${speed} m/s`);
    if (!hit) continue;
    assert.ok(g.trouble.wanted.stars >= 1);
    g.trouble.restart('arrest');
    steps(g, 45);
    assert.ok(w.off || w.state !== DOWN, 'still lying there');
  }
});

test('you start with bare hands, and pick things up off the ground and outside shops', () => {
  const g = game(), w = g.trouble.weapons;
  assert.deepEqual(w.carried(), [WEAPON.fist]);
  const items = g.armoury.items;
  assert.ok(items.filter(i => i.shop).length >= 8, 'shops');
  assert.ok(items.some(i => i.weapon === WEAPON.bat && Math.hypot(i.x - g.person.x, i.y - g.person.y) < 32), 'a bat near the start');
  for (const i of items) assert.ok(!buildingAt(g.world, i.x, i.y), 'one is inside a house');
  for (const id of ['hardware', 'sports', 'kitchen', 'bakery']) {
    const it = items.find(o => o.shop === id);
    place(g.person, it.x, it.y);
    const events = steps(g, 0.1);
    assert.ok(events.some(e => e.type === 'pickup' && e.shop === id), id);
    assert.ok(w.state.have[it.weapon]);
  }
  assert.ok(w.state.have[WEAPON.hammer]);
  // thrown things run out
  w.give(WEAPON.ball);
  w.select(WEAPON.ball);
  for (let n = 0; n < 6; n++) { g.trouble.attack = true; steps(g, 0.8); }
  assert.ok(!w.state.have[WEAPON.ball]);
  assert.equal(w.state.choice, WEAPON.fist);
  // arrest takes the lot
  const home = createGame(MAP).person;
  place(g.person, home.x, home.y);
  w.give(WEAPON.bat);
  waitForArrest(g, 2);
  assert.deepEqual(w.carried(), [WEAPON.fist]);
});

test('weapons dent vehicles until they go bang', () => {
  const g = game(), car = g.cars[0];
  g.trouble.safe = 1e9;
  g.trouble.weapons.give(WEAPON.hammer);
  const side = car.a + Math.PI / 2, at = { x: car.x + Math.cos(side) * 2, y: car.y + Math.sin(side) * 2 };
  for (let n = 0; n < 10; n++) {
    place(g.person, at.x, at.y);
    g.person.a = g.trouble.aimAt = side + Math.PI;
    g.trouble.attack = true;
    steps(g, 0.9, () => place(g.person, at.x, at.y));
    if (!n) assert.equal(car.hp, 86);
  }
  assert.ok(car.burning || car.wreck, `hp ${car.hp}`);
  assert.ok(g.trouble.wanted.stars >= 1);
  // a ball does it from further off
  const other = g.cars[1];
  g.trouble.hit({ car: other }, WEAPON.ball, 0);
  assert.equal(other.hp, 95);
});

test('a swing at a dog or cat never connects and earns a star at once', () => {
  const g = game();
  const dog = { x: g.person.x + 1, y: g.person.y };
  g.trouble.hit({ ...dog, animal: dog }, 0, 0);
  assert.equal(g.trouble.wanted.stars, 1);
  assert.ok(dog.leap);
  g.trouble.hit({ ...dog, animal: dog }, 1, 0);
  assert.equal(g.trouble.wanted.stars, 2);
});

test('a whole crowd takes at least 5 seconds to knock you out', () => {
  const g = game();
  let seed = 0;
  while (temperOf(seed) !== 3) seed++;
  for (let i = 0; i < 12; i++) {
    const w = g.folk.list[i];
    g.folk.fill(w, { seed, x: g.person.x + Math.cos(i) * 0.9, y: g.person.y + Math.sin(i) * 0.9 });
    w.owner = 1;
    g.folk.strike(w, 1, { id: 1, x: g.person.x, y: g.person.y });
  }
  let seconds = 0;
  steps(g, 30, () => { seconds += DT; return !g.events.some(e => e.type === 'hospital'); });
  assert.ok(seconds >= 5, `knocked out in ${seconds.toFixed(1)} s`);
});

test('an ambulance and a fire engine reach calls on the main roads, deal with them and leave', () => {
  const g = game();
  const main = MAP.edges.filter(e => MAIN.has(e.t) && !e.l);
  g.trouble.safe = 1e9;
  for (let i = 0; i < 5; i++) {
    const e = main[Math.floor(main.length * (i + 0.5) / 5)], x = e.p[0], y = e.p[1];
    place(g.person, x + 30, y + 30);
    const w = g.folk.list[0];
    g.folk.fill(w, { seed: 4, x, y });
    w.owner = 1;
    w.state = DOWN;
    w.downT = 1000;
    const car = g.cars[1];
    Object.assign(car, { x: x - 6, y, px: x - 6, py: y, hp: 0, burning: DAMAGE.fuse + 0.1, wreck: true, driver: null, lv: 0 });
    steps(g, 90, () => { place(g.person, x + 30, y + 30); w.downT = 1000; if (car.burning) car.burning = DAMAGE.fuse + 0.1; return w.state === DOWN || !!car.burning; });
    assert.ok(w.state !== DOWN, `no ambulance at spot ${i}`);
    assert.ok(!car.burning, `no fire engine at spot ${i}`);
    g.folk.remove(w);
    steps(g, 30, () => { place(g.person, x + 200, y + 200); });
    assert.ok(g.trouble.units.slot(5).off && g.trouble.units.slot(6).off, `they stayed at spot ${i}`);
  }
});

test('crashes dent, then smoke, then go bang and throw you clear', () => {
  const g = game();
  assert.ok(getInOrOut(g));
  const car = g.car;
  let bang = false;
  for (let i = 0; i < 12 && !car.burning; i++) {
    g.queue.push({ type: 'crash', speed: 28, car, x: car.x, y: car.y });
    stepGame(g, {}, DT);
    if (!car.burning) steps(g, DAMAGE.again + 0.1);
  }
  // the queue is read before the cars move, so hand the crashes straight in as well
  assert.ok(car.hp < DAMAGE.smoke, `hp ${car.hp}`);
  steps(g, DAMAGE.fuse + 1, () => { bang ||= g.events.some(e => e.type === 'bang'); });
  assert.ok(bang);
  assert.equal(g.car, null);
  assert.ok(g.trouble.hp < 100);
  assert.ok(!getInOrOut(g) || g.car !== car, 'a wreck can’t be driven');
});

test('a hard crash costs a car one of its five chunks, and it mends by itself', () => {
  const g = game(), car = g.cars[0], hit = speed => crashes([{ type: 'crash', speed, car }]);
  const mend = seconds => { for (let n = 0; n < seconds * 60; n++) stepDamage([car], [car], DT, () => {}); };
  hit(DAMAGE.severe - 1);
  assert.equal(healthOf(car), 100, 'a bump is nothing');
  hit(30); hit(30);
  assert.equal(car.hp, 80, 'one crash, one chunk, however hard');
  mend(2);
  hit(DAMAGE.severe + 1);
  assert.equal(car.hp, 60);
  mend(DAMAGE.rest - 1);
  assert.equal(car.hp, 60, 'not straight away');
  mend(40 / DAMAGE.mend + 2);
  assert.equal(car.hp, 100);
});

test('a car left on the road gets a ticket after half a minute', () => {
  const g = game();
  assert.ok(getInOrOut(g));
  stepGame(g, {}, DT);
  assert.ok(getInOrOut(g));
  assert.ok(roadAt(g.world, g.cars[0].x, g.cars[0].y));
  assert.ok(!steps(g, 29).some(e => e.type === 'ticket'));
  assert.ok(steps(g, 3).some(e => e.type === 'ticket'));
  assert.equal(g.trouble.money, 170);
});

test('stealing a police car is an instant three stars', () => {
  const g = game();
  const car = g.cars.find(c => c.type === 'police');
  assert.ok(car && g.cars.some(c => c.type === 'ambulance') && g.cars.some(c => c.type === 'fire'), 'parked services');
  g.car = car;
  car.driver = 'player';
  stepGame(g, {}, DT);
  assert.equal(g.trouble.wanted.stars, 3);
});

test('hits, shots, officers and damage survive the trip to the others', () => {
  const m = unpack(pack({ kind: STATE, time: 5, x: 1, y: 2, a: 0, lv: 0, stars: 4, cars: [{ i: 3, x: 1, y: 1, a: 0, vx: 0, vy: 0, w: 0, lv: 0, hp: 55 }],
    feet: [{ id: 7, kind: 1, x: 10, y: -20, a: 1, state: 2 }], hits: [{ to: 2, what: 1, target: 40, weapon: 1, a: 2 }], shots: [{ weapon: 2, x: 5, y: 6, a: -1 }] }));
  assert.equal(m.stars, 4);
  assert.equal(m.cars[0].hp, 55);
  assert.deepEqual([m.feet[0].id, m.feet[0].x, m.feet[0].y, m.feet[0].state], [7, 10, -20, 2]);
  assert.deepEqual([m.hits[0].to, m.hits[0].target], [2, 40]);
  assert.equal(m.shots[0].weapon, 2);
});

test('in a room, another player’s bat hurts, and their police show up', () => {
  const made = [1, 2].map(() => { const g = game(); const out = []; g.share = createShare(g, d => out.push(d)); return { g, out }; });
  made.forEach(({ g }, i) => g.share.message({ t: 'welcome', id: i + 1, peers: [{ id: 2 - i, name: 'x', colour: 0, seq: 2 - i, car: null }] }, 0));
  const [a, b] = made;
  let now = 1000;
  const exchange = () => {
    now += 1000 * DT;
    for (const [from, to, id] of [[a, b, 1], [b, a, 2]]) {
      stepGame(from.g, {}, DT);
      for (const e of from.g.share.step(now, from.g.events)) if (e.type === 'struck') from.g.trouble.landed(e.hit, e.from);
      for (const d of from.out.splice(0)) {
        if (typeof d === 'string') continue;
        new DataView(d).setUint8(0, id);
        to.g.share.binary(d, now);
      }
    }
  };
  for (let n = 0; n < 30; n++) exchange();
  place(b.g.person, a.g.person.x + 1.2, a.g.person.y);
  for (let n = 0; n < 30; n++) exchange();
  a.g.person.a = 0;
  a.g.trouble.attack = true;
  for (let n = 0; n < 30; n++) exchange();
  assert.ok(b.g.trouble.hp < 100, 'not hurt');
  assert.equal(b.g.trouble.wanted.stars, 0, 'wanted levels are each your own');
  wantedAt(a.g, 4);
  a.g.trouble.safe = 1e9;
  for (let n = 0; n < 900; n++) { wantedAt(a.g, 4); exchange(); }
  assert.ok(b.g.traffic.cars.some(c => !c.off && c.unit && c.type === 'police'), 'no police on the other screen');
});

test('a passenger has a bag of fruit, of all sorts, and leaves it in the car', () => {
  const g = createGame(MAP), w = g.trouble.weapons;
  w.passenger(true);
  const thrown = [];
  for (let n = 0; n < 4; n++) { w.state.ready = 0; thrown.push(WEAPONS[w.attack({ x: 0, y: 0, a: 0, lv: 0 }, 0, []).weapon].id); }
  assert.deepEqual(thrown, ['apple', 'banana', 'orange', 'apple']);
  assert.equal(w.carried().length, 4);
  w.passenger(false);
  assert.deepEqual([w.carried(), w.state.choice], [[WEAPON.fist], WEAPON.fist]);
});

run('trouble');
