import { test, run, assert, DT, MAP } from './helpers.js';
import { createGame, stepGame, startTraffic } from '../js/game.js';
import { createShare } from '../js/share.js';
import { course, patch, ROUTES, COPS, RACE } from '../js/modedata.js';

function game() {
  const g = createGame(MAP);
  startTraffic(g);
  g.want = g.wantFolk = 0;
  g.traffic.clear();
  g.folk.clear();
  return g;
}
const steps = (g, seconds) => { for (let i = 0; i < seconds / DT; i++) stepGame(g, {}, DT); };
function put(g, at) {
  const o = g.car || g.person;
  Object.assign(o, { x: at.x, y: at.y, px: at.x, py: at.y, vx: 0, vy: 0, lv: 0 });
}
const patchOf = g => patch(g.modes.state.seed, g.story.places, MAP.pois);
const since = g => g.clock - g.modes.state.t0;

/** A room with no server: messages pass straight across. */
function room() {
  let now = 0;
  const members = [], owners = new Map();
  const hear = (m, msg) => m.share.message(msg, now);
  function add() {
    const g = game(), id = members.length + 1;
    const m = { id, g, gone: false };
    m.share = g.share = createShare(g, data => {
      const others = members.filter(o => o !== m && !o.gone);
      if (typeof data === 'string') {
        const msg = JSON.parse(data), owner = owners.get(msg.car);
        if (msg.t === 'claim') {
          if (owner && owner !== id) return hear(m, { t: 'denied', car: msg.car });
          owners.set(msg.car, id);
          for (const o of [m, ...others]) hear(o, { t: 'car', car: msg.car, id });
        } else if (msg.t === 'release' && owner === id) {
          owners.delete(msg.car);
          for (const o of [m, ...others]) hear(o, { t: 'car', car: msg.car, id: null });
        }
        return;
      }
      for (const o of others) { const copy = data.slice(0); new Uint8Array(copy)[0] = id; o.share.binary(copy, now); }
    });
    hear(m, { t: 'welcome', id, peers: members.filter(o => !o.gone).map(o => ({ id: o.id })), now: 0 });
    g.clockOffset = null;
    for (const o of members) if (!o.gone) hear(o, { t: 'join', peer: { id } });
    members.push(m);
    return m;
  }
  function leave(m) {
    m.gone = true;
    for (const [car, o] of owners) if (o === m.id) owners.delete(car);
    for (const o of members) if (!o.gone) hear(o, { t: 'leave', id: m.id });
  }
  function tick(seconds) {
    for (let i = 0; i < seconds / DT; i++) {
      now += DT * 1000;
      for (const m of members) if (!m.gone) { stepGame(m.g, {}, DT); m.share.step(now, m.g.events); }
    }
  }
  return { add, leave, tick, members };
}

test('the three courses are sensible and the same for everyone', () => {
  const a = game(), b = game();
  for (const id of ROUTES) {
    const c = course(id, a.story.places, MAP.pois);
    assert.ok(c.points.length > 8, `${id} has ${c.points.length} gates`);
    assert.deepEqual(course(id, b.story.places, MAP.pois).points, c.points);
  }
  assert.equal(patch(5, a.story.places, MAP.pois).bags.length, COPS.bags);
});

test('alone: lined up in a car, held for the count, then round the gates to win', () => {
  const g = game();
  g.modes.race('loop');
  steps(g, 0.5);
  assert.ok(g.modes.on && g.modes.held && g.car, 'on the grid, in a car');
  steps(g, RACE.count);
  assert.ok(!g.modes.held);
  const { points } = course('loop', g.story.places, MAP.pois);
  for (const at of points) { put(g, at); stepGame(g, {}, DT); }
  steps(g, 0.1);
  assert.equal(g.modes.state.ph, 'end');
  assert.equal(g.modes.state.done[0][0], 1);
  assert.equal(g.trouble.wanted.stars, 0);
});

test('alone: the committee can finish first', () => {
  const g = game();
  g.modes.race('five');
  steps(g, 1);
  g.clock += 600;
  steps(g, 0.1);
  g.clock += RACE.patience;
  steps(g, 0.1);
  assert.equal(g.modes.state.ph, 'end');
  assert.equal(g.modes.state.done.length, 3);
});

test('cops and robbers needs somebody to play against', () => {
  const g = game();
  g.modes.cops();
  steps(g, 0.1);
  assert.equal(g.modes.state, null);
});

test('four in a race, and the one in charge leaves partway', () => {
  const r = room(), all = [r.add(), r.add(), r.add(), r.add()];
  const [a, b, c, d] = all;
  r.tick(3);
  c.g.modes.race('dash');
  r.tick(RACE.count + 2);
  for (const m of all) assert.ok(m.g.modes.on && m.g.car, `player ${m.id} is racing`);
  assert.equal(new Set(all.map(m => m.g.cars.indexOf(m.g.car))).size, 4, 'a car each');
  const { points } = course('dash', a.g.story.places, MAP.pois);
  const drive = (who, from, to) => { for (const at of points.slice(from, to)) { for (const m of who) put(m.g, at); r.tick(DT * 2); } };
  drive(all, 0, 5);
  r.leave(a);
  r.tick(1);
  assert.ok(b.g.modes.hosting, 'the next eldest takes over');
  drive([b, c, d], 5);
  r.tick(2);
  for (const m of [b, c, d]) {
    assert.equal(m.g.modes.state.ph, 'end', `player ${m.id} sees the end`);
    assert.deepEqual(m.g.modes.state.done.map(x => x[0]).sort(), [2, 3, 4]);
  }
});

for (const count of [2, 3, 4]) {
  test(`cops and robbers with ${count}: loot and escape, arrest, swap and scores`, () => {
    const r = room(), all = Array.from({ length: count }, () => r.add());
    r.tick(3);
    all[0].g.modes.cops();
    r.tick(2);
    const boss = all[0].g, state = () => boss.modes.state;
    const team = side => all.filter(m => !m.gone && boss.modes.role(m.id) === side);
    assert.equal(team('robber').length, count === 4 ? 2 : 1);
    for (const m of all) assert.ok(m.g.car && m.g.modes.on, `player ${m.id} is in a car`);
    for (const m of team('police')) assert.equal(m.g.car.type, 'police', `player ${m.id}`);

    // round 1: the robbers take the loot and get clear, police well out of the way
    r.tick(COPS.count + COPS.lead);
    const spots = patchOf(boss), away = { x: spots.exit.x + 200, y: spots.exit.y };
    for (const m of team('police')) put(m.g, away);
    const [first] = team('robber');
    for (const bag of spots.bags.slice(0, COPS.need)) { put(first.g, bag); r.tick(0.5); }
    put(first.g, spots.exit);
    r.tick(0.5);
    for (const m of all) assert.equal(m.g.modes.state.win, 'robbers', `player ${m.id}`);
    assert.equal(state().scores[first.id], 1);

    // round 2: somebody else robs, and is arrested
    const was = state().robbers;
    r.tick(COPS.show + 2);
    assert.equal(state().round, 1);
    assert.ok(!state().robbers.some(id => was.includes(id)), 'sides swapped');
    r.tick(COPS.count + COPS.lead);
    team('robber').forEach((m, i) => {
      const at = { x: spots.exit.x + i * 40, y: spots.exit.y - 150 };
      put(m.g, at);
      put(team('police')[0].g, { x: at.x + 4, y: at.y });
      r.tick(COPS.hold + 1);
    });
    const st = state(), who = team('police')[0].id;
    assert.equal(st.win, 'police', JSON.stringify([st.held, st.caught, boss.story.players().map(p => [p.id, p.x | 0, p.y | 0, p.speed, p.foot]), st.robbers, who, since(boss)]));
  });
}

test('cops and robbers carries on when the one in charge leaves, and ends if a side goes', () => {
  const r = room(), [a, b, c] = [r.add(), r.add(), r.add()];
  r.tick(3);
  b.g.modes.cops();
  r.tick(COPS.count + 2);
  r.leave(a);          // the first robber, and in charge
  r.tick(1);
  assert.ok(b.g.modes.hosting);
  assert.equal(b.g.modes.state.win, 'police');
  r.tick(COPS.show + 2);
  assert.equal(c.g.modes.state.round, 1);
  assert.equal(c.g.modes.state.ph, 'go');
  r.leave(c);
  r.tick(1);
  r.tick(COPS.show + 2);
  assert.equal(b.g.modes.state.ph, 'end');
});

await run('modes');
