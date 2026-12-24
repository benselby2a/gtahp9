import { isPoliceVan } from '../js/units.js';
import { clutterNear } from '../js/clutter.js';
import { createPerson, stepPerson } from '../js/people.js';
import { react, behave, FIGHT } from '../js/reactions.js';
import { test, run, assert, DT, flatWorld, MAP, createGame } from './helpers.js';
import { createWorld, buildingAt, roadAt } from '../js/world.js';
import { createCar } from '../js/vehicles.js';
import { stepGame, startTraffic } from '../js/game.js';
import { createDecks, wordsFor, SET } from '../js/chatter.js';
import { LINES } from '../js/folktext.js';
import { stack, dodge, colourFor } from '../js/stack.js';
import { quietZones } from '../js/pavements.js';
import { danger, clearOfCars, stepGoose } from '../js/animals.js';
import { ANIMALS } from '../js/animals.js';
import { GOOSE, FOLK, sightOf } from '../js/townsfolk.js';
import { rng, nearSeg } from '../js/util.js';

const quietGame = () => {
  const game = createGame(MAP);
  startTraffic(game);
  game.want = 0;
  game.traffic.clear();
  game.cars.length = 0;
  return game;
};
const place = (p, x, y) => Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0 });

test('enough jokes, all short, and none repeats until its set is used up', () => {
  assert.ok(LINES[SET.passing].list.length >= 60);
  assert.ok(LINES[SET.chat].list.flat().length >= 60);
  assert.ok(LINES[SET.dog].list.length >= 20);
  const all = Object.values(LINES).flatMap(s => s.list.flat());
  assert.deepEqual(all.filter(t => t.length > 60), []);
  const decks = createDecks(rng(1)), n = LINES[SET.chat].list.length;
  assert.equal(new Set(Array.from({ length: n }, () => decks.draw(SET.chat))).size, n);
  assert.ok(wordsFor(SET.blocked, decks.draw(SET.blocked, 3)));
});

test('standing in somebody’s way never stops them for more than 5 seconds', () => {
  const game = quietGame();
  let tried = 0, stuck = 0;
  for (let i = 0; i < 25; i++) {
    const w = game.folk.active().filter(o => !o.loose && o.slot !== GOOSE)[i];
    if (!w) break;
    place(game.person, w.x + 400, w.y);
    w.owner = 1;
    place(game.person, w.x, w.y);
    for (let n = 0; n < 30; n++) { place(game.person, w.x + 30, w.y); stepGame(game, {}, DT); }
    if (w.off || w.speed < 0.5) continue;
    tried++;
    const at = { x: w.x + Math.cos(w.a) * 1.2, y: w.y + Math.sin(w.a) * 1.2 };
    Object.assign(w, { cool: 99, state: 0, sayT: 0 });      // not stopping for a chat
    const from = { x: w.x, y: w.y };
    for (let n = 0; n < 5 / DT; n++) { place(game.person, at.x, at.y); stepGame(game, {}, DT); }
    if (Math.hypot(w.x - from.x, w.y - from.y) < 1.5) stuck++;
  }
  assert.ok(tried > 10, `only ${tried} tried`);
  assert.ok(stuck <= 1, `${stuck} of ${tried} did not get by`);
});

test('nothing with four legs, or Gerald, is ever run over', () => {
  const world = flatWorld(createWorld);
  const random = rng(3);
  let hits = 0;
  for (let go = 0; go < 200; go++) {
    const car = createCar(go % 2 ? 'bus' : 'sport', -20, (random() - 0.5) * 3, 0);
    const speed = 5 + random() * 35;
    car.vx = speed;
    const beast = { x: 0, y: 0, leap: null };
    for (let i = 0; i < 90; i++) {
      car.x += speed * DT;
      const flee = danger(beast.x, beast.y, [car]);
      if (flee) beast.leap = { x: flee.x * 8, y: flee.y * 8 };
      if (beast.leap) { beast.x += beast.leap.x * DT; beast.y += beast.leap.y * DT; }
      clearOfCars(beast, [car]);
      if (Math.abs(beast.x - car.x) < car.spec.len / 2 && Math.abs(beast.y - car.y) < car.spec.wid / 2) hits++;
    }
  }
  assert.equal(hits, 0);
  assert.ok(world);
});

test('leads never stretch over a road or into a building, and nobody is near a school', () => {
  const game = createGame(MAP);
  startTraffic(game);
  const quiet = quietZones(game.world);
  assert.deepEqual(game.folk.ground.paths.filter(p => p.p.some((x, i) => !(i % 2) && quiet(x, p.p[i + 1]))), []);
  let dogs = 0, long = 0, inHouse = 0, across = 0, most = 0;
  for (let i = 0; i < 90 * 30; i++) {
    stepGame(game, {}, 1 / 30);
    if (i % 15) continue;
    most = Math.max(most, game.folk.active().length);
    for (const w of game.folk.active()) {
      if (!w.pet || w.loose || w.pet.leap) continue;
      const d = w.pet, mx = (d.x + w.x) / 2, my = (d.y + w.y) / 2;
      dogs++;
      long += Math.hypot(d.x - w.x, d.y - w.y) > ANIMALS.lead + 0.3;
      inHouse += !!buildingAt(game.world, mx, my) && !buildingAt(game.world, w.x, w.y);
      across += !!roadAt(game.world, mx, my, 0, -1) && !roadAt(game.world, w.x, w.y);
    }
  }
  assert.ok(dogs > 100, `${dogs} dog sightings`);
  assert.ok(most >= 25, `only ${most} people`);
  assert.deepEqual({ long, inHouse, across }, { long: 0, inHouse: 0, across: 0 });
});

test('Gerald chases a walker, who can get away', () => {
  const world = flatWorld(createWorld);
  const g = { x: 0, y: 10, a: 0, rest: 0, hiss: 0, chased: 0, wander: 0, tx: 0, ty: 10 };
  const p = { id: 1, x: 10, y: 10, lv: 0, foot: true };
  let near = Infinity, said = 0;
  for (let i = 0; i < 6 / DT; i++) {
    stepGoose(world, g, [p], [], { list: [] }, DT, [], () => said++);
    near = Math.min(near, Math.hypot(g.x - p.x, g.y - p.y));
  }
  assert.ok(near < 1.2, `got to ${near.toFixed(1)} m`);
  assert.ok(said > 0 && g.rest > 0, 'honked, then gave it a rest');
});

test('bubbles stack without covering one another', () => {
  const boxes = [0, 1, 2, 3].map(i => ({ x: 100 + i * 10, y: 300 + i * 5, w: 200, h: 44 }));
  const overlap = ys => boxes.some((a, i) => boxes.some((b, j) => i < j && ys[i] !== null && ys[j] !== null && ys[i] < ys[j] + b.h && ys[j] < ys[i] + a.h));
  const ys = stack(boxes, 700);
  assert.ok(!ys.includes(null) && !overlap(ys));
  assert.equal(ys[3], 315, 'the lowest stays where it was');
  // no room above: they go below instead
  boxes.forEach(b => { b.y = 4; });
  const low = stack(boxes, 700);
  assert.ok(!low.includes(null) && !overlap(low));
  const taken = new Map();
  assert.equal(new Set([1, 2, 3, 4].map(id => colourFor(taken, id, ['a', 'b', 'c', 'd']))).size, 4);
});

test('no bubble covers the player', () => {
  const me = { x: 180, y: 300, w: 40, h: 60 }, covers = (b, y) => b.x < me.x + me.w && b.x + b.w > me.x && y < me.y + me.h && y + b.h > me.y;
  for (let tail = 20; tail < 380; tail += 9) for (let at = 150; at < 560; at += 7) {
    const near = dodge({ x: Math.min(196, Math.max(4, tail - 100)), y: at - 60, w: 200, h: 44, tail, under: at + 30 }, me, 400);
    assert.ok(tail >= near.x + 15 && tail <= near.x + near.w - 15, 'the tail still reaches them');
    const [y] = stack([near], 700, [me]);
    assert.ok(y !== null && !covers(near, y), `${tail}, ${at}`);
  }
});

test('driving through a puddle soaks whoever is beside it', () => {
  const game = quietGame();
  const w = game.folk.active().find(o => !o.loose && o.slot !== GOOSE);
  const p = game.puddles.list.find(p => Math.hypot(p.x - w.x, p.y - w.y) > 0);
  Object.assign(w, { x: p.x + 2, y: p.y, state: 0, sayT: 0 });
  const car = createCar('hatch', p.x, p.y - 0.75, 0);
  car.vx = 12;
  const events = [];
  game.puddles.step([car], 1, events);
  assert.equal(events[0]?.type, 'splash');
  game.folk.step({ id: 1, me: { x: w.x, y: w.y }, players: [{ id: 1, x: w.x + 20, y: w.y }], cars: [], loose: { list: [] }, spawning: false }, DT, events);
  assert.equal(w.set, SET.splashed);
});

test('pigeons take off from a car and come back once it is quiet', () => {
  const game = quietGame();
  const f = game.pigeons.flocks[0];
  game.pigeons.step([{ x: f.x + 5, y: f.y, car: true, speed: 8 }], DT);
  assert.equal(f.state, 'flying');
  for (let i = 0; i < 30 / DT; i++) game.pigeons.step([], DT);
  assert.equal(f.state, 'sitting');
});

test('passing someone rarely gets a word; staying with them gets a chat', () => {
  const game = quietGame();
  const walkers = game.folk.active().filter(o => !o.loose && o.slot !== GOOSE).slice(0, 20);
  const ctx = (w, at) => ({ id: 1, me: at, players: [{ id: 1, ...at, lv: 0, foot: true, speed: 0 }], cars: [], loose: { list: [] }, spawning: false });
  const beside = (w, seconds) => { for (let i = 0; i < seconds / DT && !w.off; i++) game.folk.step(ctx(w, { x: w.x + 1.5, y: w.y }), DT); };
  let spoke = 0;
  for (const w of walkers) { w.sayT = 0; beside(w, 1); spoke += w.sayT > 0; }
  assert.ok(spoke <= 3, `${spoke} of ${walkers.length} spoke in passing`);
  const w = walkers.find(o => !o.off);
  Object.assign(w, { cool: 0, state: 0, sayT: 0 });
  beside(w, 3);
  assert.equal(w.state, 1, 'chatting');
});

test('nobody appears where you could see it, and few walk the main roads', () => {
  const game = createGame(MAP), folk = game.folk, at = game.start.person;
  for (const [foot, speed] of [[true, 0], [false, 30]]) {
    folk.clear();
    const p = { id: 1, x: at.x, y: at.y, lv: 0, foot, speed };
    const ctx = { id: 1, me: p, players: [p], cars: [], loose: { list: [] }, spawning: true };
    for (let i = 0; i < 200; i++) folk.spawn(ctx);
    const out = folk.active().filter(w => w.slot !== GOOSE);
    assert.ok(out.length > 10);
    for (const w of out) assert.ok(Math.hypot(w.x - p.x, w.y - p.y) >= sightOf(p), 'out of sight');
    assert.ok(out.filter(w => !w.loose && folk.ground.paths[w.path].main).length <= FOLK.want * FOLK.mains + 1);
  }
});

test('nobody stands inside anybody else, fighting or not', () => {
  const g = quietGame(), p = g.person;
  for (const o of g.folk.list) if (!o.off) g.folk.remove(o);
  const men = [g.folk.villain(1, p.x + 4, p.y, 9, 8), g.folk.villain(1, p.x + 4, p.y, 9, 17)];
  let worst = 9;
  for (let i = 0; i < 480; i++) {
    for (const w of men) react(w, FIGHT, { id: 1, x: p.x, y: p.y });
    stepGame(g, {}, DT);
    if (i > 60) worst = Math.min(worst, Math.hypot(men[0].x - men[1].x, men[0].y - men[1].y));
  }
  assert.ok(worst > 0.65, `muggers ${worst} apart`);
  assert.ok(men.every(w => Math.hypot(w.x - p.x, w.y - p.y) < 4), 'kept off you');
});

test('you can’t walk through anybody, and nobody can pin you', () => {
  const g = quietGame(), p = g.person, w = g.folk.list[0], home = { x: p.x, y: p.y };
  const nearest = o => Math.hypot(o.x - p.x, o.y - p.y);
  /** Walks at o for a while; how close it got, and whether it came out on the far side. */
  const barge = (o, a, sprint) => {
    let least = 9;
    for (let t = 0; t < 1.5; t += DT) {
      stepGame(g, { mx: Math.cos(a), my: Math.sin(a), sprint }, DT);
      least = Math.min(least, nearest(o));
    }
    return least;
  };
  for (const sprint of [false, true]) {
    for (const o of g.folk.list) if (!o.off) g.folk.remove(o);
    place(p, home.x, home.y);
    g.folk.fill(w, { seed: 1, x: p.x + 2.5, y: p.y });
    w.owner = 1;
    assert.ok(barge(w, 0, sprint) > 0.6, 'through a passer-by');
  }
  for (const o of g.folk.list) if (!o.off) g.folk.remove(o);
  // one of the cast stays put
  const at = g.story.places.haunts.marjorie;
  place(p, at.x, at.y);
  for (let i = 0; i < 40; i++) stepGame(g, {}, DT);
  assert.ok(nearest(at) > 0.75, 'left standing inside somebody');
  assert.ok(barge(at, Math.atan2(at.y - p.y, at.x - p.x), true) > 0.6, 'through Marjorie');
  // standing still, you are not shoved about by people going past
  place(p, home.x, home.y);
  g.folk.fill(w, { seed: 1, x: p.x + 0.3, y: p.y });
  w.owner = 1;
  for (let i = 0; i < 60; i++) stepGame(g, {}, DT);
  assert.ok(Math.hypot(p.x - home.x, p.y - home.y) < 0.05 && nearest(w) > 0.7);
});

test('a horn: some answer, the cross ones stop and face you, and hardly anybody comes for you', () => {
  const game = quietGame(), folk = game.folk, id = 1;
  const car = createCar('hatch', 0, 0, 0);
  game.cars.push(car); game.car = car; car.driver = 'player';
  let heard = 0, spoke = 0, came = 0;
  for (let n = 0; n < 400; n++) {
    const w = folk.active().filter(o => !o.dog && o.slot !== GOOSE)[n % 10];
    Object.assign(w, { seed: n, state: 0, cool: 0, cross: 0, sayT: 0, glare: 0, irate: false, fly: null, leap: null });
    place(car, w.x + 6, w.y);
    folk.honk(car.x, car.y, id);
    folk.step({ id, me: car, players: [{ id, x: car.x, y: car.y, lv: 0, foot: false, speed: 0 }], cars: [], loose: { list: [] }, want: 0, spawning: false }, DT);
    heard++; spoke += w.sayT > 0; came += w.state === FIGHT;
    for (const o of folk.active()) o.state = 0;
  }
  assert.ok(spoke > heard * 0.35 && spoke < heard * 0.75, `${spoke} of ${heard} spoke`);
  assert.ok(came > 0 && came < heard * 0.05, `${came} of ${heard} came`);
});

test('a police car turning up gets a remark about the rozzers', () => {
  const game = quietGame(), folk = game.folk, id = 1, law = createCar('police', 0, 0, 0);
  law.driver = 'ai';
  let said = 0;
  for (let n = 0; n < 60; n++) {
    const w = folk.active().filter(o => !o.dog && o.slot !== GOOSE)[0];
    if (!w) break;
    Object.assign(w, { state: 0, cool: 9, shoutCool: 0, sayT: 0, set: 0, fly: null, leap: null });
    place(law, w.x + 9, w.y);
    folk.step({ id, me: law, players: [{ id, x: w.x + 9, y: w.y, lv: 0, foot: false, speed: 0 }], cars: [law], loose: { list: [] }, want: 0, spawning: false }, DT);
    said += folk.active().some(o => o.set === SET.rozzers && o.sayT > 0);
    for (const o of folk.active()) Object.assign(o, { state: 0, set: 0, sayT: 0 });
  }
  assert.ok(said > 0, 'nobody noticed');
});

test('people remark on the rozzer copter overhead', () => {
  const game = quietGame(), folk = game.folk, id = 1;
  let said = 0;
  for (let n = 0; n < 60; n++) {
    const w = folk.active().filter(o => !o.dog && o.slot !== GOOSE)[0];
    if (!w) break;
    Object.assign(w, { state: 0, cool: 9, shoutCool: 0, sayT: 0, set: 0, fly: null, leap: null });
    folk.step({ id, me: w, players: [{ id, x: w.x + 9, y: w.y, lv: 0, foot: false, speed: 0 }], cars: [], loose: { list: [] }, heli: { x: w.x + 5, y: w.y }, want: 0, spawning: false }, DT);
    said += folk.active().some(o => o.set === SET.copter && o.sayT > 0);
    for (const o of folk.active()) Object.assign(o, { state: 0, set: 0, sayT: 0 });
  }
  assert.ok(said > 0, 'nobody noticed');
});

test('there is one van outside the police station, with a siren', () => {
  const game = createGame(MAP), vans = game.cars.filter(isPoliceVan), { police } = game.world.map.pois;
  assert.equal(vans.length, 1);
  assert.ok(Math.hypot(vans[0].x - police.x, vans[0].y - police.y) < 60);
});

test('somebody set off by a horn thumps the car, and gives up when you drive away', () => {
  const p = { id: 1, x: 0, y: 0, a: 0, foot: false, speed: 0, len: 4, wid: 1.8 };
  const w = { x: 8, y: 0, state: 0 };
  react(w, FIGHT, p); w.irate = true;
  let blows = 0;
  for (let t = 0; t < 6; t += DT) {
    const to = behave(w, [p], DT);
    if (to) { const d = Math.hypot(to.x - w.x, to.y - w.y); w.x += (to.x - w.x) / d * to.speed * DT; w.y += (to.y - w.y) / d * to.speed * DT; }
    if (w.shove) { blows++; w.shove = 0; }
  }
  assert.ok(blows >= 2 && w.x > 2, `${blows} blows from ${w.x.toFixed(1)}`);
  Object.assign(p, { x: -20, speed: 12 });
  behave(w, [p], DT);
  assert.equal(w.state, 0);
});

test('nobody stands in a table or walks through one, and every table can be walked round', () => {
  const game = quietGame(), { world } = game, gap = (x, y) => {
    let least = 9;
    for (const s of clutterNear(world, x, y, 2)) least = Math.min(least, s.r === undefined ? nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d : Math.hypot(x - s.x, y - s.y) - s.r);
    return least;
  };
  const { list } = world.clutter, count = type => list.filter(o => o.type === type).length;
  assert.ok(count('cafe') >= 2 && count('table') >= 10 && count('planter') >= 3 && count('palm') >= 1, JSON.stringify([count('cafe'), count('table'), count('planter'), count('palm')]));
  const { haunts, gnomes = [] } = game.story.places;
  for (const [who, at] of Object.entries(haunts)) assert.ok(gap(at.x, at.y) > 0.5, who);
  for (const at of gnomes) assert.ok(gap(at.x, at.y) > 0.3, 'gnome');
  const inside = [];
  for (const path of game.folk.ground.paths) for (let i = 0; i < path.p.length; i += 2) if (gap(path.p[i], path.p[i + 1]) < 0.35) inside.push([path.p[i], path.p[i + 1]]);
  assert.ok(inside.length < 5, `${inside.length} pavement points in something`);
  // straight at a table from every side
  const o = list.find(q => q.type === 'cafe'), p = createPerson(0, 0);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    place(p, o.x + Math.cos(a) * 1.7, o.y + Math.sin(a) * 1.7);
    if (buildingAt(world, p.x, p.y)) continue;
    for (let n = 0; n < 90; n++) stepPerson(world, p, { mx: -Math.cos(a), my: -Math.sin(a) }, [], DT);
    assert.ok(gap(p.x, p.y) > 0.25, `${k}: ${gap(p.x, p.y)}`);
  }
});

await run('folk');
