import { MAP, assert, test, run, DT, createGame } from './helpers.js';
import { stepGame, getInOrOut } from '../js/game.js';
import { createShare } from '../js/share.js';
import { pack, unpack, cleanName, makeCode, validCode } from '../js/protocol.js';
import { rng } from '../js/util.js';
import { beside } from './roomkit.js';

test('an update survives the trip, and rubbish is refused', () => {
  const car = { i: 7, x: -120.5, y: 33.25, a: -2.5, vx: 12.34, vy: -3, w: 1.2, lv: 1 };
  const m = unpack(pack({ time: 123456, foot: true, horn: true, x: 5, y: -6, a: 1, lv: 0, cars: [car], smashed: ['b12', 't3'] }));
  assert.deepEqual(m.smashed, ['b12', 't3']);
  assert.ok(m.foot && m.horn);
  for (const k in car) assert.ok(Math.abs(m.cars[0][k] - car[k]) < 0.01, k);
  assert.equal(unpack(new ArrayBuffer(5)), null);
});

test('names and codes are tidied', () => {
  assert.equal(cleanName('  Bob\u0000\u202e   <b>Smith  the third '), 'Bob <b>Smith');
  assert.ok(validCode(makeCode(rng(1))));
  assert.ok(!validCode('AAAAI') && !validCode('abcde'));
});

// two games joined by a pretend room
function pair() {
  let now = 1000;
  const cars = new Map();
  const players = [1, 2].map(id => {
    const game = createGame(MAP);
    Object.assign(game.person, beside(game));
    const p = { id, game, input: {} };
    p.share = game.share = createShare(game, data => {
      if (typeof data !== 'string') {
        const bytes = new Uint8Array(data.slice(0));
        bytes[0] = id;
        return void p.other.share.binary(bytes.buffer, now);
      }
      const m = JSON.parse(data);
      let reply = null;      // a refusal goes to the asker alone
      if (m.t === 'claim') reply = cars.has(m.car) && cars.get(m.car) !== id ? { t: 'denied', car: m.car } : (cars.set(m.car, id), { t: 'car', car: m.car, id });
      else if (cars.get(m.car) === id) { cars.delete(m.car); reply = { t: 'car', car: m.car, id: null }; }
      if (reply) p.queue.push({ reply, to: reply.t === 'denied' ? [p] : players });
    });
    p.queue = [];
    return p;
  });
  const [a, b] = players;
  a.other = b; b.other = a;
  const peer = (id, seq) => ({ id, seq, name: 'p' + id, colour: 0, car: null });
  a.share.message({ t: 'welcome', id: 1, peers: [] }, now);
  b.share.message({ t: 'welcome', id: 2, peers: [peer(1, 1)] }, now);
  a.share.message({ t: 'join', peer: peer(2, 2) }, now);
  const play = seconds => {
    for (let n = 0; n < seconds / DT; n++) {
      now += DT * 1000;
      for (const p of players) {
        for (const { reply, to } of p.queue.splice(0)) for (const q of to) q.share.message(reply, now);
        stepGame(p.game, p.input, DT);
        p.share.step(now, p.game.events);
      }
    }
  };
  return { a, b, play };
}

test('only one of two people gets a car', () => {
  const { a, b, play } = pair();
  assert.ok(getInOrOut(a.game));
  assert.ok(getInOrOut(b.game));
  play(0.5);
  assert.equal(a.game.car, a.game.cars[0]);
  assert.equal(b.game.car, null);
  assert.equal(b.game.cars[0].driver, 'peer');
});

test('a driven car turns up in the same place for the other player', () => {
  const { a, b, play } = pair();
  getInOrOut(a.game);
  play(0.2);
  a.input = { throttle: 1 };
  play(1);
  a.input = { throttle: -1 };
  play(0.6);
  a.input = {};
  play(4);
  const mine = a.game.cars[0], theirs = b.game.cars[0];
  assert.ok(Math.hypot(mine.x - a.game.start.car.x, mine.y - a.game.start.car.y) > 5, 'it moved');
  assert.ok(Math.hypot(mine.x - theirs.x, mine.y - theirs.y) < 0.5, `apart by ${Math.hypot(mine.x - theirs.x, mine.y - theirs.y)}`);
  getInOrOut(a.game);
  play(0.5);
  assert.equal(theirs.driver, null);
});

test('running into a friend: each works out their own car, and they agree', () => {
  const { a, b, play } = pair();
  getInOrOut(a.game);
  play(1);
  const mine = a.game.cars[0], theirs = b.game.cars[0], ram = b.game.cars[1], x = theirs.x, y = theirs.y;
  Object.assign(ram, { x: x - Math.cos(theirs.a) * 6, y: y - Math.sin(theirs.a) * 6, a: theirs.a, vx: Math.cos(theirs.a) * 10, vy: Math.sin(theirs.a) * 10, lv: theirs.lv });
  b.game.car = null;
  stepGame(b.game, {}, DT);
  for (let n = 0; n < 40; n++) stepGame(b.game, {}, DT);
  assert.ok(Math.hypot(theirs.x - x, theirs.y - y) < 0.01, 'we never move their copy ourselves');
  assert.ok(Math.hypot(ram.x - x, ram.y - y) > 2.5, 'we bounced off');
  play(4);
  assert.ok(Math.hypot(mine.x - theirs.x, mine.y - theirs.y) < 0.5, 'same place in the end');
});

test('a parked car you shove ends up shoved for both, and for a latecomer', () => {
  const { a, b, play } = pair();
  const car = a.game.cars[3];
  car.vx = Math.cos(car.a) * 4; car.vy = Math.sin(car.a) * 4;
  play(4);
  const other = b.game.cars[3];
  assert.ok(Math.hypot(car.x - other.x, car.y - other.y) < 0.5, 'same place');
  assert.ok(!other.remote, 'back to normal');
});

test('both see the same people saying the same words', () => {
  const { a, b, play } = pair();
  play(3);
  const w = a.game.folk.active().find(o => !o.remote && !o.dog && o.slot < 128);
  const me = a.game.person;
  // stay at their side long enough for them to speak
  for (let i = 0; i < 40; i++) {
    Object.assign(me, { x: w.x + 1.5, y: w.y, px: w.x + 1.5, py: w.y });
    play(0.1);
  }
  const theirs = b.game.folk.list[w.slot];
  assert.ok(w.sayT > 0, 'walking up gets a word');
  assert.deepEqual([theirs.seed, theirs.set, theirs.line, theirs.part], [w.seed, w.set, w.line, w.part]);
  assert.ok(Math.hypot(theirs.x - w.x, theirs.y - w.y) < 1, 'in the same place');
  const missing = a.game.folk.active().filter(o => b.game.folk.list[o.slot].off);
  assert.ok(missing.length <= 1, `${missing.length} people only one of them can see`);
});

await run('rooms');
