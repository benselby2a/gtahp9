import { test, run, assert, DT, MAP } from './helpers.js';
import { createGame, stepGame, startTraffic } from '../js/game.js';
import { createShare } from '../js/share.js';
import { nextStops } from '../js/roadline.js';
import { build, STORY, PAY, VEHICLE_JOBS } from '../js/missiondata.js';
import { startRun, judge, stamp, targets } from '../js/missions.js';
import { encode, decode, fresh, clean } from '../js/save.js';
import { PARTS, lookOf } from '../js/characters.js';
import { fairDay, FAIR } from '../js/fair.js';
import { pack, unpack, STATE } from '../js/protocol.js';
import { room as town, steps as run60 } from './roomkit.js';

function game(save) {
  const g = createGame(MAP, save);
  if (!save) g.story.save.taught = 1;
  startTraffic(g);
  g.want = g.wantFolk = 0;
  g.traffic.clear();
  g.folk.clear();
  return g;
}
const G = game();
const JOBS = ['taxi', 'round', 'ambulance', 'carfire', 'cat', 'stunt', 'lostdog'];
const ALL = [...STORY, ...JOBS];
const stepsOf = id => build(id, 1234, G.story.places, MAP);

const carFor = step => step.types?.[0] || (typeof step.car === 'string' ? step.car : step.foot ? null : step.car ? 'hatch' : null);
const body = (id, step, at, state) => {
  const car = carFor(step);
  return { id, x: at.x, y: at.y, foot: !car, car, hp: 100, speed: 0, stars: 0, out: false, knocks: 0, seen: stamp(state) };
};

/** Plays a mission through: each player takes a share of the spots. */
function play(id, count) {
  const steps = stepsOf(id), state = startRun(id, 1234, 1, 0);
  let clock = 0;
  for (let n = 0; n < 20000 && !state.result; n++) {
    const step = steps[state.step];
    const spots = step.kind === 'take' ? [{ x: 0, y: 0 }] : targets(state, step, clock);
    const players = [];
    for (let i = 0; i < count; i++) players.push(body(i + 1, step, spots[i % Math.max(1, spots.length)] || { x: 0, y: 0 }, state));
    clock += 0.1;
    judge(state, steps, players, clock, 0.1);
  }
  return state;
}

test('every mission and job can be finished, by one player and by four', () => {
  for (const id of ALL) {
    for (const count of [1, 4]) {
      const s = play(id, count);
      assert.equal(s.result, 'won', `${id} with ${count}: ${s.result} ${s.why} at step ${s.step}`);
    }
    assert.ok(PAY[id] > 0, `${id} has no pay`);
  }
});

test('every mission fails if everyone is out, but not if one is left', () => {
  for (const id of ALL) {
    const steps = stepsOf(id);
    for (const count of [1, 4]) {
      const state = startRun(id, 1234, 1, 0);
      const players = Array.from({ length: count }, (_, i) => ({ ...body(i + 1, steps[0], { x: 9999, y: 9999 }, state), out: true }));
      if (count > 1) {
        players[0].out = false;
        judge(state, steps, players, 1, 0.1);
        assert.equal(state.result, '', `${id}: one still standing`);
        players[0].out = true;
      }
      judge(state, steps, players, 2, 0.1);
      assert.equal(state.why, 'out', id);
    }
  }
});

test('clocks, scratches, bumps and a getaway all fail a run', () => {
  const nobody = (state, step, more) => ({ ...body(1, step, { x: 9999, y: 9999 }, state), ...more });
  for (const id of ALL) {
    const steps = stepsOf(id);
    steps.forEach((step, i) => {
      if (!step.limit) return;
      const state = { ...startRun(id, 1234, 1, 0), step: i };
      judge(state, steps, [nobody(state, step)], step.limit + 1, 0.1);
      assert.equal(state.why, 'time', `${id} step ${i}`);
    });
  }
  const range = { ...startRun('range', 1, 1, 0), step: 1, hp: 90 };
  judge(range, stepsOf('range'), [nobody(range, stepsOf('range')[1], { car: 'suv', foot: false, hp: 80 })], 1, 0.1);
  assert.equal(range.why, 'scratched');
  const round = startRun('round', 1, 1, 0), steps = stepsOf('round');
  judge(round, steps, [nobody(round, steps[0], { knocks: 3 })], 1, 0.1);
  assert.equal(round.result, '', 'old knocks don’t count');
  judge(round, steps, [nobody(round, steps[0], { knocks: 4 })], 2, 0.1);
  assert.equal(round.why, 'spilled');
  const race = { ...startRun('five', 1, 1, 0), step: 1 }, course = stepsOf('five');
  judge(race, course, [nobody(race, course[1])], 250, 0.1);
  assert.equal(race.result, '', 'still racing');
  judge(race, course, [nobody(race, course[1])], 400, 0.1);
  assert.equal(race.why, 'beaten');
  const orders = { ...startRun('orders', 1, 1, 0), step: 1 }, chase = stepsOf('orders');
  judge(orders, chase, [nobody(orders, chase[1])], 2000, 0.1);
  assert.equal(orders.why, 'gone');
});

test('the story’s spots are on the map, clear of buildings and schools, and the same for all', () => {
  const other = createGame(MAP);
  const p = G.story.places, q = other.story.places;
  assert.equal(p.gnomes.length, 25);
  assert.deepEqual(p.gnomes, q.gnomes);
  assert.deepEqual(p.haunts, q.haunts);
  assert.deepEqual(stepsOf('tea')[0].points, build('tea', 1234, q, MAP)[0].points);
  assert.equal(stepsOf('tea')[0].points.length, 6);
  for (const at of [...Object.values(p.haunts), ...p.gnomes]) assert.ok(p.open(at.x, at.y, 0.3), `blocked spot ${at.x},${at.y}`);
  for (const id of ALL) for (const s of stepsOf(id)) for (const at of s.points || (s.at ? [s.at] : [])) assert.ok(Number.isFinite(at.x + at.y), id);
  assert.ok(p.fiveK.length > 20 && p.stunt.gates.length >= 5, `${p.fiveK.length} ${p.stunt.gates.length}`);
  const fair = G.fair.at;
  assert.ok(fair.r >= 8 && Math.hypot(fair.x - MAP.pois.church.x, fair.y - MAP.pois.church.y) < 340, `fair ${fair.x} ${fair.y} ${fair.r}`);
  assert.equal(Object.keys(VEHICLE_JOBS).length, 4);
});

test('save codes come back as they went, and nonsense does not', () => {
  const save = { ...fresh(), name: 'Zoë 🐶', trait: 3, hair: 8, skin: 9, top: 4, legs: 7, made: 1, money: 12345, done: 63, gnomes: 2 ** 25 - 1, dog: 1, jobs: 7, taught: 1, dye: 6 };
  const code = encode(save);
  assert.ok(code.length < 80, code);
  assert.deepEqual(decode(` ${code.toLowerCase()} `), save);
  assert.equal(decode(code.slice(0, -1) + (code.endsWith('0') ? '1' : '0')), null);
  // codes from before hair had a colour, and from before the tutorial too
  const parts = code.toLowerCase().split('-').slice(1, -1), name = parts.pop();
  for (const [short, lost] of [[1, { dye: 0 }], [2, { dye: 0, taught: 1 }]]) {
    const older = [...parts.slice(0, -short), name];
    assert.deepEqual(decode(['BKS', ...older, sum(older)].join('-')), { ...save, ...lost });
  }
  for (const bad of ['', 'BKS', 'hello', null]) assert.equal(decode(bad), null);
});

const at = (g, x, y) => Object.assign(g.person, { x, y, px: x, py: y, vx: 0, vy: 0 });
const tick = (g, seconds = DT) => { for (let n = 0; n < seconds / DT; n++) stepGame(g, {}, DT); };

test('talking, winning and being paid', () => {
  const g = game(), story = g.story;
  const joan = story.places.haunts.joan;
  at(g, joan.x + 1, joan.y);
  assert.equal(story.nearCast(), 'joan');
  assert.equal(story.offers('joan')[0].id, 'tea', 'open from the start');
  const [first] = story.offers('marjorie');
  assert.equal(first.id, 'train');
  story.accept(first);
  tick(g);
  assert.equal(story.state.id, 'train');
  const car = g.cars[0];
  car.driver = 'player';
  g.car = car;
  tick(g, 0.1);
  assert.equal(story.state.step, 1);
  const [goal] = story.targets();
  Object.assign(car, { x: goal.x, y: goal.y, px: goal.x, py: goal.y });
  const money = g.trouble.money;
  tick(g);
  assert.equal(story.state.result, 'won');
  assert.equal(g.trouble.money, money + PAY.train);
  assert.equal(story.save.money, g.trouble.money);
  assert.equal(story.save.done, 1);
  car.driver = null;
  g.car = null;
  assert.equal(story.offers('joan')[0].id, 'tea');
});

test('the first job: Marjorie, the car park behind GAIL’s, a mugging, and a croissant', () => {
  const g = game(), story = g.story, says = () => story.lesson.next(DT)?.say, car = g.cars[0];
  story.save.taught = 0;
  const offers = story.offers('marjorie');
  assert.deepEqual([offers.map(o => o.id), story.waiting('marjorie')], [['first'], true], 'she has only that until it is done');
  assert.ok(Math.hypot(story.places.haunts.marjorie.x - g.start.person.x, story.places.haunts.marjorie.y - g.start.person.y) < 15, 'close by');
  story.accept(offers[0]);
  tick(g);
  assert.equal(says(), 'car');
  car.driver = 'player'; g.car = car;
  tick(g, 0.1);
  assert.equal(says(), 'drive');
  const [park] = story.targets(), { door } = story.places.croissant;
  assert.ok(g.world.bays.some(b => b.x === park.x && b.y === park.y && b.lot.n === 'Penncroft Car Park'), 'a proper space');
  assert.ok(!g.cars.some(c => c !== car && Math.hypot(c.x - park.x, c.y - park.y) < 2.4), 'with nobody in it');
  for (const at of [park, door]) assert.ok(!g.folk.ground.quiet(at.x, at.y), 'clear of the nursery');
  Object.assign(car, { x: park.x, y: park.y, px: park.x, py: park.y, vx: 0, vy: 0 });
  tick(g, 0.1);
  assert.deepEqual([story.state.step, says()], [2, 'getout']);
  car.driver = null; g.car = null;
  at(g, park.x, park.y + 3);
  tick(g, 1);
  assert.deepEqual([says(), story.lesson.thugs[0], story.targets()[0]], ['shop', undefined, door], 'nobody about');
  at(g, park.x + 6, park.y + 12);
  stepGame(g, {}, DT);
  const first = story.lesson.thugs[0], off = Math.atan2(first.y - g.person.y, first.x - g.person.x) - g.person.a;
  assert.ok(Math.cos(off) > 0.5, `ahead of you, where you can see him: ${off}`);
  tick(g, 12);
  const thug = story.lesson.thugs[0];
  assert.ok(Math.hypot(thug.x - g.person.x, thug.y - g.person.y) < 2, 'he comes for you');
  assert.ok(g.trouble.hp < 100, 'and means it');
  tick(g, 30);
  assert.ok(g.trouble.hp >= 40, `but spares you: ${g.trouble.hp}`);
  assert.equal(says(), 'hit');
  g.trouble.attack = true;
  tick(g, 1);
  assert.equal(story.lesson.thugs.length, 2, 'his friend turns up');
  assert.equal(says(), 'target');
  tick(g, 6);
  const { lock } = g.trouble, was = lock.state.at.folk, me = { ...g.person, id: 1 };
  assert.ok(lock.others(me, g.trouble.targets()));
  lock.next(me, g.trouble.targets());
  assert.ok(lock.state.at.folk !== was && story.lesson.thugs.includes(lock.state.at.folk), 'one press goes to the other man');
  tick(g, 0.1);
  assert.notEqual(says(), 'target');
  assert.ok(g.trouble.hp >= 40, `two of them still spare you: ${g.trouble.hp}`);
  for (let n = 0; n < 60 * 40 && story.state.step === 2; n++) { if (n % 20 === 0) g.trouble.attack = true; stepGame(g, {}, DT); }
  assert.equal(story.state.step, 3, 'fists are enough');
  assert.equal(says(), 'pastry');
  assert.equal(g.trouble.wanted.stars, 0, 'and nobody minds');
  at(g, door.x, door.y);
  tick(g, 0.1);
  assert.deepEqual([story.state.step, story.state.result, says(), story.lesson.thugs[0]], [4, '', 'back', undefined], 'and back with it');
  const her = story.places.haunts.marjorie;
  assert.deepEqual(story.targets(), [her]);
  assert.deepEqual(nextStops(g, g.person), [{ x: car.x, y: car.y }, her], 'the line goes to your own car, then to her');
  car.driver = 'player'; g.car = car;
  tick(g, 0.1);
  assert.deepEqual(nextStops(g, car), [her]);
  assert.equal(says(), 'home');
  Object.assign(car, { x: her.x, y: her.y - 6, px: her.x, py: her.y - 6, vx: 0, vy: 0 });
  tick(g, 0.1);
  assert.equal(says(), 'getout');
  car.driver = null; g.car = null;
  at(g, her.x - 6, her.y);
  tick(g, 0.1);
  assert.deepEqual([story.state.result, says()], ['', 'give']);
  at(g, her.x - 2, her.y);
  tick(g, 0.1);
  assert.deepEqual([story.state.result, story.save.taught, story.save.jobs, story.save.done], ['won', 1, 0, 0]);
  assert.equal(story.offers('marjorie')[0].id, 'train');
});

test('the first job can be skipped, and played again', () => {
  const g = game(), story = g.story;
  story.start('first');
  tick(g);
  story.quit();
  tick(g);
  assert.equal(story.save.taught, 1);
  assert.ok(story.retry('first'));
  tick(g);
  assert.ok(!story.state.result && story.state.id === 'first');
  story.quit();
  tick(g);
  story.relearn();
  assert.ok(!story.step && story.nearCast() === 'marjorie' && story.offers('marjorie')[0].id === 'first', 'by asking her again');
  assert.equal(clean({ name: 'Sam', made: 1 }).taught, 1, 'not for anybody already playing');
  assert.equal(clean({ ...fresh(), name: 'Sam', made: 1 }).taught, 0);
});

test('being knocked out fails a solo run, and gnomes and the dog are kept', () => {
  const g = game(), story = g.story;
  story.start('tea');
  tick(g);
  g.trouble.hurt(200);
  tick(g, 0.1);
  assert.equal(story.state.why, 'out');
  const gnome = story.places.gnomes[0];
  at(g, gnome.x, gnome.y);
  tick(g);
  assert.equal(story.save.gnomes, 1);
  story.accept({ kind: 'adopt' });
  tick(g);
  assert.ok(story.save.dog && story.pets.has('mine'));
});

/** The check at the end of a code, as it has always been. */
const sum = parts => { let h = 7; for (const c of parts.join('-')) h = (h * 31 + c.charCodeAt(0)) % 46656; return h.toString(36).padStart(3, '0'); };
test('a save from before characters were made keeps its progress and asks for one', () => {
  const old = decode('BKS-3-9IX-1R-0-1-7-1-' + sum(['3', '9ix', '1r', '0', '1', '7', '1']));
  assert.deepEqual([old.trait, old.money, old.done, old.dog, old.made, old.name], [3, 12345, 63, 1, 0, '']);
  assert.equal(clean({ who: 2, money: 5, picked: 1 }).trait, 2);
  assert.equal(clean({ made: 1, name: '  ' }).made, 0, 'nobody without a name');
  assert.equal(lookOf({ hair: 99, skin: 'x' }).style, 'short');
  assert.deepEqual([lookOf({ dye: 3 }).hair, lookOf({}).hair], [PARTS.dye[3], 0x5a3b22], 'brown, as it was, until you choose');
  assert.ok(Object.values(PARTS).every(list => list.length === 10 && new Set(list).size === 10));
});

test('each trait does its job, but not in a race', () => {
  for (const [trait, check] of [[0, g => g.person.pace > 1], [1, g => g.trouble.wanted.quick > 1], [2, g => g.car.grip > 1], [3, g => g.car.tough < 1]]) {
    const g = game({ ...fresh(), trait });
    g.cars[0].driver = 'player';
    g.car = g.cars[0];
    tick(g);
    assert.ok(check(g), `trait ${trait}`);
    const { modes } = g;
    g.modes = { on: true, note: () => ({}) };
    g.story.update(0);
    assert.ok(!check(g), `trait ${trait} in a race`);
    g.modes = modes;
  }
});

test('the fair comes every seventh day, with dodgems you can get into', () => {
  assert.ok(fairDay(0) && !fairDay(3600) && fairDay(3600 * FAIR.every));
  const g = game();
  g.clock = 3600 * 2;
  tick(g);
  assert.ok(g.fair.dodgems.every(c => c.off));
  g.clock = 3600 * FAIR.every + 5;
  tick(g, 3);
  assert.ok(g.fair.dodgems.every(c => !c.off));
  for (const c of g.fair.dodgems) assert.ok(Math.hypot(c.x - g.fair.at.x, c.y - g.fair.at.y) <= g.fair.at.r, 'a dodgem got out');
  assert.ok(Math.hypot(g.fair.dodgems[2].vx, g.fair.dodgems[2].vy) > 0.5, 'nobody is driving');
});

test('the news fits on the end of an update', () => {
  const note = { s: startRun('tea', 5, 2, 100.5), me: { car: null }, q: { k: 1, id: 'tea', seed: 3 } };
  const m = unpack(pack({ kind: STATE, time: 1, x: 1, y: 2, a: 0, lv: 0, note }));
  assert.deepEqual(m.note, note);
  assert.equal(unpack(pack({ kind: STATE, time: 1, x: 1, y: 2, a: 0, lv: 0 })).note, null);
});

/** A tiny stand-in for the room server. */
function room() {
  const members = [];
  let now = 1000, seq = 0;
  const add = () => {
    const g = game();
    const me = { id: ++seq, seq, g };
    me.share = g.share = createShare(g, data => {
      if (typeof data === 'string') return;
      const copy = data.slice(0);
      new Uint8Array(copy)[0] = me.id;
      for (const o of members) if (o !== me) o.share.binary(copy.slice(0), now);
    });
    const peer = m => ({ id: m.id, seq: m.seq, name: '', colour: 0, car: null });
    me.share.message({ t: 'welcome', id: me.id, peers: members.map(peer) }, now);
    for (const o of members) o.share.message({ t: 'join', peer: peer(me) }, now);
    members.push(me);
    return me;
  };
  const leave = m => {
    members.splice(members.indexOf(m), 1);
    for (const o of members) o.share.message({ t: 'leave', id: m.id }, now);
  };
  // a hidden game neither steps nor sends
  const tick = (seconds = 0.5) => {
    for (let t = 0; t < seconds; t += DT) {
      now += DT * 1000;
      for (const m of members) if (!m.hidden) { stepGame(m.g, {}, DT); m.share.step(now, m.g.events); }
    }
  };
  return { add, leave, tick };
}

test('in a room of four, one run is shared, anyone can finish it, and it outlives the one in charge', () => {
  const r = room();
  const [a, b, c, d] = [r.add(), r.add(), r.add(), r.add()];
  r.tick(1.5);
  assert.ok(a.g.story.hosting && ![b, c, d].some(m => m.g.story.hosting), 'only the first is in charge');
  c.g.story.start('tea');
  r.tick(1.5);
  for (const m of [a, b, c, d]) assert.equal(m.g.story.state?.id, 'tea', `player ${m.id} has not heard`);
  const points = a.g.story.stepsFor()[0].points;
  // three players take a delivery each
  [b, c, d].forEach((m, i) => at(m.g, points[i].x, points[i].y));
  r.tick(1.5);
  for (const m of [a, b, c, d]) assert.equal(m.g.story.state.bits, 7, `player ${m.id}`);
  r.leave(a);
  r.tick(1.5);
  assert.ok(b.g.story.hosting, 'the next eldest takes over');
  assert.equal(c.g.story.state.bits, 7);
  const money = d.g.trouble.money;
  [b, c, d].forEach((m, i) => at(m.g, points[i + 3].x, points[i + 3].y));
  r.tick(1.5);
  for (const m of [b, c, d]) assert.equal(m.g.story.state.result, 'won', `player ${m.id}`);
  assert.equal(d.g.trouble.money, money + PAY.tea);
  // and somebody who joins afterwards is not paid for it
  const e = r.add();
  r.tick(1.5);
  assert.equal(e.g.trouble.money, 200);
});

test('if the one in charge hides their game, somebody else carries on, and they catch up after', () => {
  const r = room();
  const [a, b] = [r.add(), r.add()];
  r.tick(1.5);
  b.g.story.start('tea');
  r.tick(1.5);
  a.hidden = true;
  const points = b.g.story.stepsFor()[0].points;
  r.tick(6);
  assert.ok(b.g.story.hosting, 'nobody took over');
  at(b.g, points[0].x, points[0].y);
  r.tick(1);
  assert.equal(b.g.story.state.bits, 1);
  a.hidden = false;
  r.tick(2);
  assert.ok(a.g.story.hosting && !b.g.story.hosting);
  assert.equal(a.g.story.state.bits, 1, 'progress was lost');
  assert.equal(b.g.story.state.bits, 1);
});

test('a timed mission keeps its time when the game becomes a room, and when you drop out and come back', () => {
  const r = town(), a = r.add(), g = a.g;
  a.share.stop();
  run60(g, 0.1);
  g.story.start('tea');
  run60(g, 5);
  const left = m => m.g.story.step.limit - (m.g.clock - m.g.story.state.t0), had = left(a);
  assert.ok(had > 5, `a timed one: ${had}`);
  const enter = (m, now, peers = []) => m.share.message({ t: 'welcome', id: m.id, peers, now }, 0);
  enter(a, Date.now() + 5e6);
  assert.ok(Math.abs(left(a) - had) < 0.01);
  r.tick(0.5);
  assert.ok(g.story.step && Math.abs(left(a) - had) < 5, 'still going, with the same time left');
  a.share.stop();      // and out of the room again
  run60(g, 1);
  assert.ok(g.story.step && Math.abs(left(a) - had) < 5);

  // whoever comes back late takes the time from the one in charge
  const q = town(), [b, c] = [q.add(), q.add()];
  q.tick(2.5);
  b.g.story.start('tea');
  q.tick(0.5);
  c.g.story.shift(300);
  q.tick(0.5);
  assert.equal(c.g.story.state.t0, b.g.story.state.t0);
});

await run('story');
