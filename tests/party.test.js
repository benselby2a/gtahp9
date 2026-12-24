// Riding with friends, the four party games, and the evening's scores.
import { test, run, assert, MAP } from './helpers.js';
import { put, room, agree } from './roomkit.js';
import { getInOrOut } from '../js/game.js';
import { rideInReach, ridersWith } from '../js/passengers.js';
import { PARTY, neatness, wobble } from '../js/partygames.js';
import { patch, COPS, ASK } from '../js/modedata.js';
import { remember, cleanRooms, cleanBoard, KEEP } from '../js/myrooms.js';
import { WEAPON } from '../js/weapons.js';
import { roadAt } from '../js/world.js';

const three = () => { const r = room(), all = [r.add(), r.add(), r.add()]; r.tick(1); return [r, ...all]; };
const two = () => { const r = room(), all = [r.add(), r.add()]; r.tick(1); return [r, ...all]; };
const st = m => m.g.modes.state;
const begin = (r, m, kind, wait = PARTY.count + 0.3) => { agree(r, m, x => x.party(kind)); r.tick(wait - 0.3); };
/** One driving about, the other standing by the car. */
function lift(r, a, b) {
  const c = a.g.cars[0];
  put(a.g, { x: c.x - Math.sin(c.a) * 1.8, y: c.y + Math.cos(c.a) * 1.8 });
  getInOrOut(a.g);
  r.tick(0.5);
  put(b.g, { x: c.x + Math.sin(c.a) * 1.8, y: c.y - Math.cos(c.a) * 1.8 });
  r.tick(0.3);
  return a.g.car;
}

test('you can ride in a friend’s car, throw things from it and get out again', () => {
  const [r, a, b] = two(), car = lift(r, a, b);
  assert.ok(car, 'a has a car');
  assert.ok(rideInReach(b.g), 'b can get in');
  assert.ok(getInOrOut(b.g));
  r.tick(0.5);
  assert.equal(b.g.ride?.owner, a.id);
  assert.deepEqual(ridersWith(a.g, a.id), [b.id], 'the driver knows');
  assert.equal(a.g.share.peers.get(b.id).foot, false);
  const x = car.x;
  for (let i = 0; i < 20; i++) { car.vx = Math.cos(car.a) * 8; car.vy = Math.sin(car.a) * 8; r.tick(0.05); }
  assert.ok(Math.abs(car.x - x) > 1, 'the car went somewhere');
  assert.ok(Math.hypot(b.g.person.x - car.x, b.g.person.y - car.y) < 5, 'and took b with it');
  assert.equal(getInOrOut(b.g), false, 'not while it is moving');
  b.g.trouble.weapons.give(WEAPON.egg);
  b.g.trouble.weapons.select(WEAPON.egg);
  b.g.trouble.attack = true;
  r.tick(0.1);
  assert.ok(b.g.trouble.weapons.shots.length, 'threw an egg');
  car.vx = car.vy = 0;
  r.tick(1);
  assert.ok(getInOrOut(b.g), 'out');
  r.tick(0.4);
  assert.equal(b.g.ride, null);
  assert.ok(a.g.share.peers.get(b.id).foot);
});

test('when the driver gets out, goes home or blows up, the rider is on foot', () => {
  for (const end of ['out', 'home', 'bang']) {
    const [r, a, b] = two();
    lift(r, a, b);
    getInOrOut(b.g);
    r.tick(0.3);
    assert.ok(b.g.ride, end);
    if (end === 'out') getInOrOut(a.g); else if (end === 'home') r.leave(a); else { a.g.car.wreck = true; a.g.car.hp = 0; }
    r.tick(1);
    assert.equal(b.g.ride, null, end);
  }
});

test('a car only has so many seats', () => {
  const [r, a, b, c] = three(), car = lift(r, a, b);
  car.type = 'sport';
  for (const m of [b, c]) for (const o of m.g.all) if (o.owner === a.id) o.type = 'sport';
  assert.ok(getInOrOut(b.g));
  put(c.g, { x: car.x + Math.sin(car.a) * 1.8, y: car.y - Math.cos(car.a) * 1.8 });
  r.tick(0.3);
  assert.equal(rideInReach(c.g), null, 'a sports car is full');
});

test('none of them starts without company', () => {
  const r = room(), a = r.add();
  r.tick(0.5);
  for (const kind of ['gnome', 'parking', 'getaway', 'trifle']) { a.g.modes.party(kind); assert.equal(st(a), null, kind); }
});

test('Pass the Gnome: take it, bump it away, and the longest holder wins', () => {
  const [r, a, b] = two();
  begin(r, a, 'gnome', PARTY.count + 1);
  assert.ok(a.g.car && b.g.car, 'both in cars');
  assert.equal(st(b).kind, 'gnome');
  const [x, y] = st(a).at;
  assert.ok(Math.hypot(x - a.g.car.x, y - a.g.car.y) > 20, 'a drive away');
  put(a.g, { x, y });
  r.tick(0.3);
  assert.equal(st(b).holder, a.id);
  assert.ok(a.g.car.burden < 1, 'it is heavy');
  r.tick(5);
  put(b.g, { x: a.g.car.x + 3.5, y: a.g.car.y });
  r.tick(0.5);
  assert.equal(st(a).holder, b.id, 'bumped');
  assert.equal(a.g.car.burden, 1);
  put(a.g, { x: x + 200, y });
  r.tick(2);
  assert.ok(st(a).tally[a.id] > 4 && st(a).tally[b.id] > 1);
  // the holder going home leaves it where they were
  st(a).t0 -= PARTY.gnome.time;
  r.tick(1);
  assert.equal(st(b).ph, 'end');
  assert.equal(b.g.modes.winsOf(a.id), 1);
  assert.ok(b.g.modes.leads(a.id) && !b.g.modes.leads(b.id));
});

test('a gnome whose holder leaves waits for the others', () => {
  const [r, a, b, c] = three();
  begin(r, a, 'gnome', PARTY.count + 1);
  const [x, y] = st(a).at;
  put(c.g, { x, y });
  r.tick(0.5);
  assert.equal(st(a).holder, c.id);
  r.leave(c);
  r.tick(0.5);
  assert.equal(st(a).holder, 0);
  assert.ok(Math.hypot(st(b).at[0] - x, st(b).at[1] - y) < 6);
});

test('how neatly you are parked', () => {
  const b = { x: 0, y: 0, a: 0.5 }, at = (u, v, turn) => ({ x: Math.cos(0.5) * v - Math.sin(0.5) * u, y: Math.sin(0.5) * v + Math.cos(0.5) * u, a: 0.5 + turn });
  assert.equal(neatness(b, at(0, 0, 0)), 3);
  assert.equal(neatness(b, at(0.1, 0.2, Math.PI)), 3, 'backed in');
  assert.equal(neatness(b, at(0.4, 0.2, 0)), 2);
  assert.equal(neatness(b, at(0.6, 0, 0.3)), 1);
  assert.equal(neatness(b, at(0, 0, Math.PI / 2)), 0, 'across three spaces');
});

test('Parking Wars: real spaces, one too few, three rounds and a winner', () => {
  const [r, a, b, c] = three();
  begin(r, a, 'parking');
  const lots = new Set();
  for (let n = 0; n < PARTY.parking.rounds; n++) {
    const g = st(a);
    assert.equal(g.round, n);
    assert.equal(g.bays.length, Math.max(1, 2 - n));
    lots.add(g.used.at(-1));
    for (const m of [a, b, c]) {
      assert.ok(m.g.car, 'in a car');
      assert.ok(roadAt(m.g.world, m.g.car.x, m.g.car.y, 0, 1), 'on a road');
      assert.ok(m.g.modes.targets().length, 'with somewhere to go');
    }
    const [x, y, turn] = g.bays[0];
    assert.ok(!b.g.cars.some(o => Math.hypot(o.x - x, o.y - y) < 3), 'the space is empty');
    put(b.g, { x, y });
    b.g.car.a = b.g.car.pa = turn;
    r.tick(1.6);
    assert.equal(st(a).taken[0]?.[0], b.id);
    assert.equal(st(a).taken[0][2], 3);
    assert.equal(b.g.modes.targets().length, 0);
    if (st(a).ph === 'go') { st(a).t0 -= PARTY.parking.time; r.tick(0.3); }
    assert.equal(st(a).ph, 'over');
    r.tick(PARTY.parking.show + PARTY.count + 1);
  }
  assert.equal(lots.size, 3, 'a different car park each time');
  assert.equal(st(c).ph, 'end');
  assert.equal(st(c).scores[b.id], 9);
  assert.equal(c.g.modes.winsOf(b.id), 1);
});

test('Getaway Driver: all in one car, with the police after it and eggs to throw', () => {
  const [r, a, b, c] = three();
  begin(r, a, 'getaway', PARTY.count + 2);
  const all = [a, b, c], d = all.find(m => m.id === st(a).driver), riders = all.filter(m => m !== d);
  assert.ok(d.g.car, 'the driver has a car');
  for (const m of riders) {
    assert.equal(m.g.ride?.owner, d.id, 'the others are in it');
    assert.equal(m.g.trouble.weapons.state.choice, WEAPON.egg);
    assert.equal(getInOrOut(m.g), false, 'no getting out');
  }
  r.tick(PARTY.getaway.lead + 1);
  assert.equal(d.g.trouble.wanted.stars, PARTY.getaway.stars);
  assert.equal(riders[0].g.trouble.wanted.stars, 0);
  // an egg on the windscreen
  const unit = d.g.trouble.units.place(d.g.trouble.units.slot(2), 'police', { x: d.g.car.x - 14, y: d.g.car.y, a: 0 });
  r.tick(0.5);
  const m = riders[0], seen = m.g.all.find(o => !o.off && o.type === 'police' && o.owner === d.id && Math.hypot(o.x - unit.x, o.y - unit.y) < 6);
  assert.ok(seen, 'the thrower can see it');
  for (let i = 0; i < 12 && !(unit.dazed > 0); i++) { m.g.trouble.attack = true; r.tick(0.25); }
  assert.ok(unit.dazed > 0, 'and stops it');
  const S = patch(st(a).seed, a.g.story.places, MAP.pois);
  for (const s of S.bags.slice(0, COPS.need)) { d.g.trouble.police.reset(); put(d.g, s); r.tick(0.3); }
  put(d.g, S.exit);
  r.tick(0.6);
  assert.equal(st(b).win, 'gang');
  for (const o of all) assert.equal(a.g.modes.winsOf(o.id), 1, 'everybody wins');
  assert.ok(!(WEAPON.egg in m.g.trouble.weapons.state.have), 'the eggs go back');
  assert.equal(d.g.trouble.wanted.stars, 0, 'and the police go home');
});

test('Getaway Driver: caught or wrecked, it is over', () => {
  for (const [how, why] of [['nabbed', 'nicked'], ['wreck', 'wrecked']]) {
    const [r, a, b] = two();
    begin(r, a, 'getaway', PARTY.count + 5);
    const d = [a, b].find(m => m.id === st(a).driver);
    if (how === 'nabbed') d.g.modes.nabbed(); else { d.g.car.wreck = true; d.g.car.hp = 0; }
    r.tick(0.6);
    assert.equal(st(b).ph, 'end', how);
    assert.equal(st(b).why, why);
    assert.equal(a.g.modes.winsOf(a.id), 0);
  }
});

test('Protect the Trifle: bumps cost pudding, and it must get there', () => {
  assert.ok(wobble(5) < wobble(14) && wobble(100) === PARTY.trifle.most);
  const [r, a, b] = two();
  begin(r, a, 'trifle', PARTY.count + 1);
  const d = [a, b].find(m => m.id === st(a).driver), o = d === a ? b : a;
  assert.ok(['van', 'delivery'].includes(d.g.car.type));
  assert.ok(!['van', 'delivery'].includes(o.g.car.type));
  assert.ok(st(a).to && st(a).limit > 100);
  d.g.events.push({ type: 'crash', car: d.g.car, speed: 12 });
  d.g.modes.update(1 / 60);
  r.tick(0.6);
  assert.equal(st(o).left, 100 - wobble(12));
  put(d.g, { x: st(a).at[0], y: st(a).at[1] });
  r.tick(0.5);
  assert.equal(st(o).why, 'served');
  assert.equal(o.g.modes.winsOf(d.id), 1);
  // the other one drives next time
  begin(r, a, 'trifle', 0.5);
  assert.equal(st(b).driver, o.id);
  for (let i = 0; i < 6; i++) { const m = o.g.modes; if (i === 0) r.tick(PARTY.count + 1); m.nabbed(); }
  r.tick(0.6);
  assert.equal(st(a).why, 'eaten');
});

test('wins are kept when whoever is in charge goes home, but not in a new room', () => {
  const [r, a, b, c] = three();
  begin(r, a, 'gnome', PARTY.count + 1);
  put(b.g, { x: st(a).at[0], y: st(a).at[1] });
  r.tick(2);
  st(a).t0 -= PARTY.gnome.time;
  r.tick(0.6);
  r.leave(a);
  r.tick(0.6);
  assert.ok(b.g.modes.hosting);
  assert.equal(c.g.modes.winsOf(b.id), 1);
  c.g.modes.seat({});
  c.share.stop();
  c.g.modes.update(1 / 60);
  assert.equal(c.g.modes.winsOf(1), 0);
});

test('somebody suggests a game: only those who say yes are in it', () => {
  const [r, a, b, c] = three();
  b.g.story.start('tea');
  r.tick(0.5);
  b.g.modes.race('dash');
  r.tick(0.4);
  assert.deepEqual([st(a).ph, st(c).by, c.g.modes.on, c.g.modes.reply], ['ask', b.id, false, null]);
  a.g.modes.pubs();
  r.tick(0.3);
  assert.equal(st(c).route, 'dash', 'one at a time');
  a.g.modes.answer(true);
  r.tick(0.4);
  assert.equal(st(b).ph, 'ask', 'waiting for the last');
  assert.ok(b.g.modes.enough);
  c.g.modes.answer(false);
  r.tick(0.5);
  assert.deepEqual([st(c).ph, st(c).ids], ['go', [a.id, b.id]]);
  assert.ok(!c.g.modes.on && a.g.modes.on && c.g.modes.busy);
  assert.equal(c.g.car, null, 'left where they were');
  assert.equal(c.g.story.step && c.g.story.state.id, 'tea', 'with the mission still going');
  a.g.modes.stop();
  r.tick(0.5);
  assert.ok(!b.g.modes.on && b.g.story.step, 'and the others come back to it');
  // everybody in: the mission is over
  agree(r, a, m => m.pubs());
  r.tick(0.5);
  assert.equal(c.g.story.step, null);
});

test('nobody wants to, or nobody answers', () => {
  const [r, a, b] = two();
  a.g.modes.party('gnome');
  r.tick(0.3);
  b.g.modes.answer(false);
  r.tick(0.4);
  assert.deepEqual([st(b).ph, st(a).why], ['end', 'few']);
  a.g.modes.party('gnome');
  r.tick(ASK.time + 1);
  assert.equal(st(b).why, 'few');
  // a race needs nobody else, and needn't wait
  b.g.modes.race('dash');
  r.tick(0.3);
  b.g.modes.now();
  r.tick(0.4);
  assert.deepEqual([st(a).ph, st(a).ids], ['go', [b.id]]);
  // called off, by whoever asked and nobody else
  b.g.modes.stop();
  r.tick(0.4);
  a.g.modes.party('trifle');
  r.tick(0.3);
  b.g.modes.stop();
  r.tick(0.3);
  assert.equal(st(a).ph, 'ask');
  a.g.modes.stop();
  r.tick(0.3);
  assert.equal(st(b).why, 'stopped');
  // the one who asked goes home
  b.g.modes.party('gnome');
  r.tick(0.3);
  r.leave(b);
  r.tick(0.3);
  assert.equal(st(a).why, 'few');
});

test('an invitation outlives whoever is in charge', () => {
  const [r, a, b, c] = three();
  b.g.modes.party('gnome');
  r.tick(0.3);
  r.leave(a);
  r.tick(1.5);
  c.g.modes.answer(true);
  r.tick(0.5);
  assert.deepEqual([st(b).ph, st(c).ids], ['go', [b.id, c.id]]);
});

test('a room is remembered: who was there, and their wins', () => {
  let list = remember([], 'ABCDE', ['Bob'], { '@Ann': 2 }, 10);
  list = remember(list, 'FGHJK', ['Dee'], {}, 20);
  list = remember(list, 'ABCDE', ['Cat'], { '@Ann': 1, '@Cat': 3 }, 30);
  assert.deepEqual(list.map(q => [q.code, q.with.join()]), [['ABCDE', 'Cat,Bob'], ['FGHJK', 'Dee']]);
  assert.deepEqual(list[0].board, { '@Cat': 3, '@Ann': 2 });
  for (const code of ['MNPQR', 'STUVW']) list = remember(list, code, ['Eve'], {}, 40);
  assert.equal(list.length, KEEP.rooms);
  assert.deepEqual(remember([], 'ABCDE', [], {}, 1), [], 'nobody came');
  assert.deepEqual(cleanRooms([null, { code: '<b>' }, { code: 'ABCDE', with: [7], board: 4 }, 'x']), []);
  assert.deepEqual(cleanBoard({ '@a': 1.5, b: 3, '@c': -1, '@d': 'x', '@e': 4 }), { '@e': 4 });
  // everybody back another day: whoever kept the scores brings them
  const [r, a, b] = two();
  a.g.story.save.name = b.g.share.peers.get(a.id).name = 'Ann';
  a.g.modes.seat({ '@Ann': 2 });
  r.tick(0.6);
  assert.ok(b.g.modes.winsOf(a.id) === 2 && b.g.modes.leads(a.id));
});

await run('party');
