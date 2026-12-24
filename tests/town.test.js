import { KEY, keyOf, rowOf, raiseRows } from '../js/newtown.js';
import { stationBoards } from '../js/station.js';
import { MAP, assert, test, run, DT, flatWorld, createGame } from './helpers.js';
import { nearSeg, inPoly } from '../js/util.js';
import { KINDS, seasonOn, seasonFor } from '../js/treekinds.js';
import { stepGame, startTraffic, getInOrOut } from '../js/game.js';
import { createShare } from '../js/share.js';
import { pack, unpack } from '../js/protocol.js';
import { buildingAt, roadAt, createWorld } from '../js/world.js';
import { mapMark } from '../js/world.js';
import { ROOM } from '../js/treeroom.js';
import { addFurniture } from '../js/furniture.js';
import { createTrains, TRAIN } from '../js/trains.js';
import { createCar, stepCars } from '../js/vehicles.js';
import { DAY, hourAt, darkness, SOLO_START, sunAt, daytime } from '../js/daynight.js';
import { wingsOf } from '../js/roofs.js';
import { hangSpots } from '../js/buildings.js';
import { signSpots } from '../js/frontage.js';
import { BAY, corner } from '../js/parking.js';
import { INNS, innOf, signed } from '../js/inns.js';

test('traffic and broken furniture survive the trip', () => {
  const t = { slot: 30, owner: 2, epoch: 9, gone: false, rail: true, spilled: true, type: 5, colour: 3, x: 1.5, y: -2, a: 1, vx: 3, vy: -4, link: 700, s: 31.5, lat: -2.3, serial: 200, mood: 3, line: 40, drop: 7.5 };
  const m = unpack(pack({ time: 1, x: 0, y: 0, a: 0, lv: 0, traffic: [t], smashed: ['f41'] }));
  assert.deepEqual(m.smashed, ['f41']);
  for (const k in t) assert.ok(typeof t[k] === 'number' ? Math.abs(m.traffic[0][k] - t[k]) < 0.1 : m.traffic[0][k] === t[k], k);
});

// four games joined by a pretend room, with the delay of a real one
function room(count) {
  let now = 1000;
  const wire = [], players = [];
  for (let id = 1; id <= count; id++) {
    const game = createGame(MAP);
    const p = { id, game, here: true };
    p.share = game.share = createShare(game, data => {
      if (typeof data === 'string') return;
      const bytes = new Uint8Array(data.slice(0));
      bytes[0] = id;
      wire.push({ at: now + 150, bytes, from: id });
    });
    players.push(p);
  }
  const peer = id => ({ id, seq: id, name: 'p' + id, colour: 0, car: null });
  startTraffic(players[0].game);
  for (const p of players) {
    p.share.message({ t: 'welcome', id: p.id, peers: players.slice(0, p.id - 1).map(q => peer(q.id)) }, now);
    for (const q of players.slice(0, p.id - 1)) q.share.message({ t: 'join', peer: peer(p.id) }, now);
  }
  const play = seconds => {
    for (let n = 0; n < seconds * 30; n++) {
      now += 1000 / 30;
      performance.now = () => now;      // one clock for everything, so every run is the same
      while (wire.length && wire[0].at <= now) {
        const m = wire.shift();
        for (const q of players) if (q.here && q.id !== m.from) q.share.binary(m.bytes.buffer, now);
      }
      for (const p of players) {
        if (!p.here) continue;
        stepGame(p.game, {}, 1 / 30);
        p.share.step(now, p.game.events);
      }
    }
  };
  const move = (p, x, y) => Object.assign(p.game.person, { x, y, px: x, py: y });
  return { players, play, move, get now() { return now; } };
}

/** Slots that the players disagree about: not on every screen, or not owned exactly once. */
function muddle(players) {
  const bad = [];
  for (let slot = 0; slot < 96; slot++) {
    const here = players.filter(p => p.here).map(p => p.game.traffic.cars[slot]);
    const on = here.filter(c => !c.off), owners = on.filter(c => !c.remote).length;
    if (on.length && (on.length !== here.length || owners !== 1)) bad.push(`${slot}: on ${on.length}, owners ${owners}`);
  }
  return bad;
}

test('three players hand traffic about without doubling or losing any', () => {
  const { players, play, move } = room(3);
  const { x, y } = players[0].game.person;
  players.forEach((p, i) => move(p, x + i * 3, y));
  play(3);
  const lasting = new Map();
  const watch = seconds => {
    for (let n = 0; n < seconds; n++) {
      play(1);
      const bad = muddle(players);
      for (const [k, v] of lasting) if (!bad.includes(k)) lasting.delete(k); else lasting.set(k, v + 1);
      for (const k of bad) if (!lasting.has(k)) lasting.set(k, 1);
      assert.ok([...lasting.values()].every(v => v < 3), `muddled: ${bad.slice(0, 4).join('; ')}`);
    }
  };
  watch(5);
  assert.ok(players[0].game.traffic.active().length >= 15, 'hardly any traffic');
  // they swap places and drift apart, so cars change hands
  move(players[1], x + 120, y); move(players[2], x - 120, y + 40);
  watch(8);
  move(players[0], x + 130, y); move(players[1], x, y);
  watch(8);
  assert.ok(players.every(p => p.game.traffic.active().some(c => !c.remote)), 'somebody has nothing to look after');
  // one walks out: the others take on their cars
  players[0].here = false;
  for (const p of players.slice(1)) p.share.message({ t: 'leave', id: 1 }, 1e9);
  watch(5);
});

test('furniture knocked over is knocked over for everyone', () => {
  const house = room(2), { players, play } = house;
  const [a, b] = players;
  play(1);
  const me = a.game.person;
  const prop = a.game.world.props.find(p => Math.hypot(p.x - me.x, p.y - me.y) < 90);
  a.game.events.push({ type: 'smash', solid: prop });
  a.game.world.broken.add(prop.id);
  a.share.step(house.now, a.game.events);
  play(1);
  assert.ok(b.game.world.broken.has(prop.id));
});

test('a car knocks a bin flying and is barely slowed', () => {
  const world = flatWorld(createWorld, { points: [['w', 0, 0]] });
  addFurniture(world);
  const car = createCar('hatch', -8, 0, 0);
  car.driver = 'test'; car.vx = 15;
  const events = [];
  for (let i = 0; i < 60; i++) stepCars(world, [car], () => ({ throttle: 1 }), DT, events);
  assert.ok(events.some(e => e.type === 'smash' && e.solid.type === 'bin'));
  assert.ok(car.vx > 10, `slowed to ${car.vx}`);
});

test('trains run to the clock, stop at the station and clear the line', () => {
  const trains = createTrains(MAP);
  let stopped = null;
  for (let t = 0; t < TRAIN.every && !stopped; t++) stopped = trains.carriages(t).find(c => c.v === 0);
  assert.ok(stopped, 'never stops');
  assert.ok(Math.hypot(stopped.x - MAP.pois.station.x, stopped.y - MAP.pois.station.y) < 90);
  let moving = null, at = 0;
  for (; !moving && at < TRAIN.every; at++) moving = trains.carriages(at).find(c => c.v > 20);
  const car = createCar('van', moving.x, moving.y, 0);
  const events = [];
  trains.hit([moving], [car], null, events);
  assert.ok(events.length && Math.hypot(car.x - moving.x, car.y - moving.y) > 2);
});

test('it starts in daylight and gets dark at night', () => {
  assert.equal(darkness(hourAt(SOLO_START)), 0);
  assert.equal(darkness(1), 1);
  assert.ok(darkness(19) > 0 && darkness(19) < 1);
  // starting at any time of day, it is dark before a quarter of an hour is out
  for (let h = 0; h < 24; h++) assert.ok(Array.from({ length: 16 }, (_, m) => darkness(hourAt((h / 24) * DAY.seconds + m * 60))).some(d => d === 1), `from ${h}`);
});

test('you can take a car from the traffic, and the others see you in it', () => {
  const house = room(2), { players, play, move } = house;
  const [a, b] = players;
  play(2);
  const car = a.game.traffic.active().find(c => !c.remote && c.ai.link.len - c.ai.s > 30);
  car.ai.v = 0; car.vx = car.vy = 0;
  move(a, car.x - Math.sin(car.a) * 1.8, car.y + Math.cos(car.a) * 1.8);
  a.game.all = [car];
  assert.ok(getInOrOut(a.game) && a.game.car === car, 'could not get in');
  play(1.5);
  const theirs = b.game.traffic.cars[car.slot];
  assert.ok(!theirs.off && theirs.driver === 'peer' && theirs.owner === 1, `they see ${theirs.driver} ${theirs.owner}`);
  assert.ok(getInOrOut(a.game) && !a.game.car, 'could not get out');
  play(1.5);
  assert.ok(!theirs.off && !theirs.driver, 'still driven on their screen');
  assert.equal(muddle(players).length, 0);
});

test('the offline copy lists every file the game needs', async () => {
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const root = new URL('..', import.meta.url).pathname, listed = [];
  const self = { addEventListener: () => {} };
  new Function('self', 'out', readFileSync(root + 'sw.js', 'utf8') + '; out.push(...FILES);')(self, listed);
  assert.deepEqual(readdirSync(root + 'js').map(f => 'js/' + f).filter(f => !listed.includes(f)), []);
  assert.deepEqual(listed.filter(f => f !== './' && !existsSync(root + f)), []);
});

test('trees are thick, but nothing in the story is stuck in one', () => {
  const g = createGame(MAP), spots = [], seen = new Set();
  (function walk(o) {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    if (Number.isFinite(o.x) && Number.isFinite(o.y)) spots.push(o);
    Object.values(o).forEach(walk);
  })(g.story.places);
  assert.ok(spots.length > 40, `${spots.length}`);
  for (const { x, y } of spots) for (const t of g.world.solids.near(x, y, 2)) if (t.kind === 'tree') assert.ok(Math.hypot(t.x - x, t.y - y) > t.r + 0.35, `a tree on ${x},${y}`);
  const cover = g.world.trees.reduce((sum, t) => sum + Math.PI * t.crown ** 2, 0);
  assert.ok(cover > 2e6, `${cover}`);
});

test('trees have a kind and a height, and follow the seasons', () => {
  const { trees } = createGame(MAP).world, count = KINDS.map((_, n) => trees.filter(t => t.what === n).length);
  assert.ok(count.every(n => n > 2000), `${count}`);
  assert.ok(trees.every(t => t.tall > 2 && t.tall < 33 && t.crown > 0.8), 'sizes');
  assert.ok(trees.filter(t => t.tall > 15).length > 2000, 'some are tall');
  const on = (m, d) => seasonOn(new Date(2026, m - 1, d));
  assert.deepEqual([on(12, 23), on(3, 10), on(3, 20), on(5, 31), on(7, 1), on(10, 10), on(11, 30)], ['winter', 'winter', 'spring', 'spring', 'summer', 'autumn', 'autumn']);
  assert.equal(seasonFor('summer', new Date(2026, 11, 23)), 'summer');
  assert.equal(seasonFor('date', new Date(2026, 11, 23)), 'winter');
});

test('each wing of a house has its own roof', () => {
  // an L: 12 by 6, with a wing 4 wide coming 5 further out
  const wings = wingsOf([0, 0, 12, 0, 12, 6, 4, 6, 4, 11, 0, 11], 1, 0);
  assert.equal(wings.length, 2);
  assert.ok(wings[0].ux === 1 && wings[0].ahi - wings[0].alo === 12, 'the long one first');
  assert.ok(Math.abs(wings[1].uz) === 1 && wings[1].ahi - wings[1].alo === 8, 'running from the main ridge');
  assert.ok(wings[1].open.includes(true));
  assert.equal(wingsOf([0, 0, 10, 0, 5, 9], 1, 0), null, 'a triangle is not made of oblongs');
});

test('the sun goes round by the south', () => {
  const [morning, noon, evening] = [8, 12.75, 18].map(sunAt);
  assert.ok(morning[0] > 0.3 && evening[0] < -0.3 && Math.abs(noon[0]) < 0.05);
  assert.ok(noon[1] > morning[1] && noon[2] > 0.3 && morning[1] > 0.3);
  for (let h = 0; h < 24; h++) assert.equal(darkness(daytime(h)), 0);
});

test('every shop with a name can hang it over the pavement', () => {
  const world = createWorld(MAP), hung = MAP.buildings.filter(b => b.u);
  assert.ok(hung.reduce((n, b) => n + b.u.length, 0) > 80);
  assert.ok(!hung.some(b => b.q || b.k === 'h'), 'not on homes or schools');
  let short = 0;
  for (const b of hung) {
    const n = (b.s ? 1 + (b.m || []).length : 0) + b.u.length, spots = hangSpots(world, b, n);
    assert.ok(spots.length && spots.every(w => Math.abs(Math.hypot(w.nx, w.ny) - 1) < 1e-6));
    short += n - spots.length;
  }
  assert.ok(short < 25, `${short} left out`);
});

test('houses look out on to the road, over a garden and a drive', () => {
  const { world, cars } = createGame(MAP), { plots } = world;
  assert.ok(plots.length > 2000 && plots.filter(p => p.drive).length > plots.length * 0.6, `${plots.length} gardens`);
  let blocked = 0;
  for (const { w, deep } of plots) {
    for (const t of world.solids.near(w.x + w.nx * deep / 2, w.y + w.ny * deep / 2, deep / 2 + 1)) {
      if (t.kind !== 'tree') continue;
      const u = (t.x - w.x) * w.tx + (t.y - w.y) * w.ty, d = (t.x - w.x) * w.nx + (t.y - w.y) * w.ny;
      if (Math.abs(u) < w.len / 2 && d > 0 && d < deep) blocked++;
    }
  }
  assert.equal(blocked, 0, 'trees between houses and the road');
  // nothing across a drive, and somebody at home
  for (const { w, drive } of plots) {
    if (!drive) continue;
    const at = d => [w.x + w.tx * drive.u + w.nx * d, w.y + w.ty * drive.u + w.ny * d], [ax, ay] = at(0.5), [bx, by] = at(drive.d);
    assert.ok(![...world.solids.query(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by))].some(s => s.id?.[0] === 'g'
      && nearSeg((s.ax + s.bx) / 2, (s.ay + s.by) / 2, ax, ay, bx, by).d < 0.8 && w.nx * (s.bx - s.ax) + w.ny * (s.by - s.ay) < 0.5 * s.len), `a hedge across a drive at ${bx},${by}`);
  }
  assert.ok(cars.filter(c => plots.some(p => p.drive && Math.hypot(c.x - p.w.x, c.y - p.w.y) < p.deep + 5)).length > 25);
});

test('a name plate stands at the end of each road', () => {
  const { plates } = createGame(MAP).world, names = new Set(MAP.edges.filter(e => e.n && e.t !== 'motorway').map(e => e.n));
  const shown = new Set(plates.map(p => p.text));
  assert.ok(shown.size > names.size * 0.94, [...names].filter(n => !shown.has(n)).join(', '));
  assert.ok([...shown].every(n => names.has(n)));
  // each lies along the road it names
  for (const p of plates) {
    let near = Infinity, along = 0;
    for (const e of MAP.edges) if (e.n === p.text) for (let i = 0; i + 3 < e.p.length; i += 2) {
      const [ax, ay, bx, by] = e.p.slice(i, i + 4), n = nearSeg(p.x, p.y, ax, ay, bx, by);
      if (n.d < near) { near = n.d; along = Math.abs(Math.cos(p.a) * (bx - ax) + Math.sin(p.a) * (by - ay)) / Math.hypot(bx - ax, by - ay); }
    }
    assert.ok(along < 0.5, `${p.text} is across its road`);
  }
});

test('every Old Town pub shows its face, and its name, to a street', () => {
  const { world } = createGame(MAP), seen = new Set();
  for (const b of MAP.buildings) {
    const names = b.s ? [b.s[0], ...(b.m || []).map(m => m[0])] : [b.n];
    if (!names.some(innOf)) for (const n of b.u || []) if (innOf(n)) seen.add(n);
    if (!names.some(innOf)) continue;
    signSpots(world, b, names.length).forEach((w, i) => {
      const inn = innOf(names[i]);
      if (!inn) return;
      seen.add(names[i]);
      if (!inn.house) return;
      const trees = [...world.solids.near(w.x + w.nx * 6, w.y + w.ny * 6, 5)].filter(t => t.kind === 'tree' && (t.x - w.x) * w.nx + (t.y - w.y) * w.ny > 0 && (t.x - w.x) * w.nx + (t.y - w.y) * w.ny < 9 && Math.abs((t.x - w.x) * w.tx + (t.y - w.y) * w.ty) < 4);
      assert.equal(trees.length, 0, `trees in front of ${names[i]}`);
    });
    (b.u || []).forEach(n => innOf(n) && seen.add(n));
  }
  assert.deepEqual(Object.keys(INNS).filter(n => !seen.has(n)), []);
  assert.equal(signed('The Old Swan').split('\u00a0')[1], 'The Old Swan');
});

test('the New Town: every key place faces a way in, the shops are in order and the station is at its platforms', () => {
  const { world } = createGame(MAP), seen = new Map();
  MAP.buildings.forEach((b, i) => {
    const names = b.s ? [b.s[0], ...(b.m || []).map(m => m[0])] : [b.n];
    if (!names.some(keyOf)) return;
    signSpots(world, b, names.length).forEach((w, k) => {
      if (!keyOf(names[k])) return;
      seen.set(names[k], w);
      const x = w.x + w.nx * 3, y = w.y + w.ny * 3;
      assert.ok(!buildingAt(world, x, y), `${names[k]} faces a wall`);
      assert.ok(![...world.solids.near(x, y, 3)].some(t => t.kind === 'tree' && Math.hypot(t.x - x, t.y - y) < t.r + 2), `a tree in front of ${names[k]}`);
    });
  });
  assert.deepEqual([...seen.keys()].sort(), Object.keys(KEY).sort());
  assert.ok(seen.get('The Chiltern').y < seen.get("GAIL's Bakery").y - 30, 'the old cinema is at the north end');
  const st = MAP.pois.station, b = buildingAt(world, st.x, st.y);
  assert.equal(b?.n, 'Beaconsfield Station');
  const boards = stationBoards(world);
  assert.equal(boards.length, 8);
  for (const p of boards) assert.ok(!buildingAt(world, p.x, p.y) && Math.abs(p.y + 1105) < 15);
  const high = MAP.buildings.filter(rowOf).map(b => b.h);
  raiseRows(MAP);
  assert.deepEqual(MAP.buildings.filter(rowOf).map(b => b.h), high, 'raising the rows twice changes nothing');
});

test('every bridge crosses the railway or carries a road', () => {
  const up = MAP.edges.filter(e => e.l), group = new Map(up.map(e => [e, e])), top = e => (group.get(e) === e ? e : top(group.get(e)));
  for (const e of up) for (const o of up) if (e !== o && [o.a, o.b].some(n => n === e.a || n === e.b)) group.set(top(e), top(o));
  const side = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a);
  const cross = (p, q) => {
    for (let i = 0; i + 3 < p.length; i += 2) for (let j = 0; j + 3 < q.length; j += 2) {
      const [a, b, c, d] = p.slice(i, i + 4), [e, f, g, h] = q.slice(j, j + 4);
      if (side(a, b, c, d, e, f) * side(a, b, c, d, g, h) < 0 && side(e, f, g, h, a, b) * side(e, f, g, h, c, d) < 0) return true;
    }
    return false;
  };
  const rail = new Set(up.filter(e => MAP.rails.some(r => cross(e.p, r.p))).map(top));
  assert.ok(up.some(e => e.n === 'Station Road'), 'the bridge over the railway has gone');
  for (const e of up) if (/footway|path|steps/.test(e.t)) assert.ok(rail.has(top(e)), `a bridge over nothing at ${e.p.slice(0, 2)}`);
});

test('car parks have proper spaces: on the tarmac, clear of the lanes and one another, with cars in some', () => {
  const g = createGame(MAP), { bays } = g.world, lots = new Map();
  for (const b of bays) {
    lots.set(b.lot, (lots.get(b.lot) || 0) + 1);
    assert.ok(!roadAt(g.world, b.x, b.y) && !buildingAt(g.world, b.x, b.y) && inPoly(b.lot.p, b.x, b.y));
  }
  for (const [name, least] of [['Waitrose', 120], ['Altons Car Park', 100], ['Penncroft Car Park', 70]]) {
    assert.ok([...lots].find(([l]) => l.n === name)?.[1] >= least, `${name} is short of spaces`);
  }
  bays.forEach((b, i) => { for (let k = i + 1; k < bays.length; k++) assert.ok(Math.abs(b.x - bays[k].x) + Math.abs(b.y - bays[k].y) > BAY.wide * 0.95, 'two in one place'); });
  // and the way in to nearly all of them is clear
  const shut = bays.filter(b => { const [x, y] = corner(b, 0, -BAY.long / 2 - 2); return buildingAt(g.world, x, y) || bays.some(o => Math.hypot(o.x - x, o.y - y) < BAY.wide / 2); });
  assert.ok(shut.length < bays.length * 0.02, `${shut.length} nobody could get into`);
  const parked = g.cars.filter(c => c.bay);
  assert.ok(parked.length > 80 && parked.every(c => Math.hypot(c.x - c.bay.x, c.y - c.bay.y) < BAY.wide));
  assert.ok(g.cars.length < 256, 'a room counts them in one byte');
});

test('the answers about where trees fit are up to date (if not: node tools/build_treeroom.mjs)', () => {
  assert.equal(ROOM.of, mapMark(MAP));
  assert.ok(createWorld(MAP, true).room === ROOM.for, 'js/treeroom.js is out of date');
});

await run('town');
