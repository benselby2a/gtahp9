import { test, run, assert, DT, MAP } from './helpers.js';
import { createGame, stepGame, startTraffic } from '../js/game.js';
import { createShare } from '../js/share.js';
import { course, patch, crawl, ROUTES, COPS, RACE, PUBS } from '../js/modedata.js';
import { roadAt } from '../js/world.js';
import { nextStops, legsTo, roadLine, inLane, aheadFrom } from '../js/roadline.js';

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

const long = path => path.reduce((n, p, i) => i ? n + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0);
const gap = (path, k, at) => Math.hypot(path.at(k)[0] - at.x, path.at(k)[1] - at.y);

test('in every race a line runs along the road to the next gate and on to the one after', () => {
  for (const id of ROUTES) {
    const g = game();
    g.modes.race(id);
    steps(g, RACE.count + 0.2);
    const { points } = course(id, g.story.places, MAP.pois);
    points.forEach((at, i) => {
      const me = g.car, stops = nextStops(g, me), legs = legsTo(g, me, stops);
      assert.deepEqual(stops, points.slice(i, i + 2));
      assert.equal(legs.length, stops.length);
      legs.forEach((path, k) => {
        assert.ok(gap(path, -1, stops[k]) < 1, `${id} ${i}: stops short`);
        assert.ok(long(path) < RACE.gate + (k ? 1 : 30), `${id} ${i}: ${long(path)} m round`);
      });
      if (legs[1]) assert.ok(gap(legs[1], 0, at) < 1, 'the second carries on from the first');
      put(g, at);
      stepGame(g, {}, DT);
    });
  }
});

test('the line keeps to the left-hand lane, whichever way you are going', () => {
  const { world } = game(), edge = world.map.edges.find(e => e.t === 'residential' && !e.o && !e.l && world.connected.has(e.a) && e.p.length === 4 && Math.hypot(e.p[2] - e.p[0], e.p[3] - e.p[1]) > 60);
  const [ax, ay, bx, by] = edge.p, len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len;
  for (const [path, way] of [[[[ax, ay], [bx, by]], 1], [[[bx, by], [ax, ay]], -1]]) {
    for (const [x, y] of inLane(world, path)) {
      const left = ((x - ax) * uy - (y - ay) * ux) * way;      // y runs south
      assert.ok(Math.abs(left - Math.max(edge.w / 4, 1.3)) < 0.01, `${left} m to the left`);
    }
  }
  // all the way across town it stays on the road, and never leaps about
  const { church, station } = MAP.pois, middle = roadLine(world, church, station), line = inLane(world, middle);
  assert.ok(line.every(p => p.every(Number.isFinite)) && Math.abs(long(line) - long(middle)) < long(middle) * 0.1, `${long(line)} of ${long(middle)}`);
  for (const [x, y] of line) assert.ok(roadAt(world, x, y, 0, 1) || roadAt(world, x, y, 1, 1), `off the road at ${x},${y}`);
});

test('the blue line begins in front of the car, never under or behind it', () => {
  const line = [[0, 0], [20, 0], [20, 0], [20, 60]], near = (at, want) => assert.ok(Math.abs(aheadFrom(line, at, 3) - want) < 0.01, `${aheadFrom(line, at, 3)}, not ${want}`);
  near({ x: 0, y: 0 }, 3);
  near({ x: 10, y: 0 }, 13);
  near({ x: 20, y: 0 }, 23);        // round the corner
  near({ x: 20, y: 30 }, 53);
  near({ x: 10, y: -8 }, 10);       // beside it: still nothing behind
  near({ x: 20, y: 59 }, 80);       // there
});

test('the pub dash: any order, lines to the two nearest, and the most pubs wins', () => {
  const g = game(), { start, pubs } = crawl(g.world);
  assert.equal(pubs.length, PUBS.names.length, 'a pub is missing from the map');
  for (const p of pubs) for (const q of pubs) assert.ok(p === q || Math.hypot(p.x - q.x, p.y - q.y) > PUBS.r, `${p.name} is on top of ${q.name}`);
  g.modes.pubs();
  steps(g, 1);
  assert.ok(g.car && g.modes.held && Math.hypot(g.car.x - start.x, g.car.y - start.y) < 15);
  steps(g, RACE.count);
  const [a, b] = nextStops(g, g.car), legs = legsTo(g, g.car, [a, b]);
  assert.ok(a && b && a.name !== b.name && gap(legs[0], -1, a) < 12 && gap(legs[1], -1, b) < 12);
  for (const p of [...pubs].reverse().slice(0, 10)) { put(g, p); stepGame(g, {}, DT); }
  put(g, pubs[12]); stepGame(g, {}, DT);      // twice doesn't count
  assert.equal(g.modes.progress.cp, 10);
  assert.equal(g.modes.targets().length, 3);
  steps(g, 0.1);
  g.clock += PUBS.time;
  put(g, pubs[0]);
  steps(g, 0.1);
  g.clock += PUBS.grace;
  steps(g, 0.1);
  const { ph, done } = g.modes.state;
  assert.equal(ph, 'end');
  assert.deepEqual(done.map(d => d.slice(0, 2)), [[1, 10], [-3, 9], [-2, 7], [-1, 5]]);
});

test('the pub dash with a friend: both scores reach both of them', () => {
  const r = room(), a = r.add(), b = r.add();
  r.tick(2);
  a.g.modes.pubs();
  r.tick(RACE.count + 1);
  const { pubs } = crawl(a.g.world);
  assert.ok(a.g.car && b.g.car && a.g.car.slot !== b.g.car.slot || a.g.car !== b.g.car);
  for (const p of pubs.slice(0, 3)) { put(b.g, p); r.tick(0.1); }
  put(a.g, pubs[5]);
  r.tick(1);
  for (const m of [a, b]) m.g.clock += PUBS.time + PUBS.grace;
  r.tick(1);
  for (const m of [a, b]) assert.deepEqual(m.g.modes.state.done.map(d => d.slice(0, 2)), [[2, 3], [1, 1]]);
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
