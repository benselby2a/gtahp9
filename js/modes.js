// Races, the pub crawl, and cops and robbers. As with the story, the player who has been in the room longest
// keeps the score and runs the rounds; the state is small and plain, so whoever takes over carries
// on from it. Each device counts its own checkpoints and lines itself up. No drawing, no words.
import { RACE, COPS, PUBS, ROUTES, course, crawl, patch, gridSpot } from './modedata.js';
import { enterCar } from './game.js';
import { speedOf } from './vehicles.js';

/** What there is to do just now, for the markers, the maps and the goal bar. */
export const questOf = game => game.modes.on ? game.modes : game.story;

/** What I have done this round. got: the pubs I have been to; last: the latest of them, and when. */
const fresh = () => ({ cp: 0, t: 0, out: false, got: 0, last: null });

export function createModes(game) {
  const story = game.story, places = story.places, pois = game.world.map.pois;
  let g = null, ask = null, asked = 0, me = 1, hosting = true;
  let lined = '', tried = 0, mine = fresh();
  const handled = new Map(), patches = new Map();

  const myId = () => game.share?.id || 1;
  const peers = () => game.share?.peers || new Map();
  const present = id => id === myId() || peers().has(id);
  const patchOf = seed => patches.get(seed) || patches.set(seed, patch(seed, places, pois)).get(seed);
  const live = () => !!g && g.ph !== 'end';
  const playing = () => live() && g.ids.includes(myId());
  const key = () => `${g.n}:${g.round}`;
  const since = () => game.clock - g.t0;
  const role = id => g?.kind !== 'cops' || !g.ids.includes(id) ? '' : g.robbers.includes(id) ? 'robber' : 'police';
  const nrob = count => count >= 4 ? 2 : 1;
  const change = () => { g.v++; };

  // ---- the one in charge ----------------------------------------------------------------

  function round(n) {
    const size = g.each;
    Object.assign(g, { round: n, ph: 'go', t0: game.clock, bits: 0, held: {}, caught: [], wrecked: [], done: [], tally: {}, ping: -99, win: '', why: '',
      robbers: g.order.slice(n * size, n * size + size).filter(present) });
    change();
  }

  function begin(q) {
    const ids = [myId(), ...[...peers().values()].filter(p => p.shown).map(p => p.id)].sort((a, b) => a - b);
    if (q.kind === 'cops' ? ids.length < 2 : q.kind !== 'pubs' && !ROUTES.includes(q.route)) return;
    story.quit();
    const each = nrob(ids.length);
    g = { n: (g?.n || 0) + 1, v: 0, kind: q.kind, route: q.kind === 'race' ? q.route : '', ids, order: ids.slice(), each,
      rounds: q.kind === 'cops' ? Math.ceil(ids.length / each) : 1, seed: q.seed, scores: Object.fromEntries(ids.map(id => [id, 0])) };
    round(0);
  }
  function halt(why) {
    if (!live()) return;
    Object.assign(g, { ph: 'end', why });
    change();
  }
  const handle = q => { if (q.stop) halt('stopped'); else begin(q); };
  function request(q) {
    if (hosting) handle(q);
    else ask = { k: ++asked, ...q };
  }

  function judgeRace(noted) {
    const clock = since() - RACE.count, solo = g.order.length === 1;
    for (const id of g.ids) {
      const m = noted(id);
      if (m && m.n === g.n && m.t && !g.done.some(d => d[0] === id)) { g.done.push([id, m.t]); change(); }
      if (m && m.n === g.n && m.out && !g.wrecked.includes(id)) { g.wrecked.push(id); change(); }
    }
    if (solo && g.wrecked.length) return halt('wrecked');
    if (solo) {
      const { route, rivals } = course(g.route, places, pois);
      let length = 0;
      for (let i = 1; i < route.length; i++) length += Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]);
      rivals.forEach((r, i) => {
        if (clock * r.speed >= length && !g.done.some(d => d[0] === -i - 1)) { g.done.push([-i - 1, length / r.speed]); change(); }
      });
    }
    const first = Math.min(...g.done.map(d => d[1]));
    if (g.ids.every(id => g.wrecked.includes(id) || g.done.some(d => d[0] === id)) || clock > first + RACE.patience || clock > RACE.longest) {
      g.done.sort((a, b) => a[1] - b[1]);
      halt('finished');
    }
  }

  /** Most pubs wins; if level, whoever got to their last one sooner. */
  function judgePubs(noted) {
    const clock = since() - RACE.count, all = crawl(game.world).pubs.length;
    for (const id of g.ids) {
      const m = noted(id);
      if (!m || m.n !== g.n) continue;
      if (m.cp !== (g.tally[id]?.[0] || 0)) { g.tally[id] = [m.cp, m.t || 0]; change(); }
      if (m.out && !g.wrecked.includes(id)) { g.wrecked.push(id); change(); }
    }
    if (g.order.length === 1 && g.wrecked.length) return halt('wrecked');
    if (clock < PUBS.time + PUBS.grace && !g.ids.every(id => g.wrecked.includes(id) || g.tally[id]?.[0] >= all)) return;
    g.done = g.ids.map(id => [id, ...(g.tally[id] || [0, 0])]);
    if (g.order.length === 1) PUBS.rivals.forEach((n, i) => g.done.push([-i - 1, n, PUBS.time]));
    g.done.sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    halt('finished');
  }

  function score(win, why) {
    Object.assign(g, { ph: 'over', win, why, t0: game.clock });
    for (const id of g.ids) if ((role(id) === 'robber') === (win === 'robbers')) g.scores[id]++;
    change();
  }

  function judgeCops(players, dt) {
    const robbers = g.robbers.filter(id => g.ids.includes(id)), police = g.ids.filter(id => !g.robbers.includes(id));
    if (!robbers.length) return score('police', 'left');
    if (!police.length) return score('robbers', 'left');
    const at = id => players.find(p => p.id === id), spots = patchOf(g.seed);
    // a destroyed car: a robber is as good as caught, an officer is off the chase
    for (const id of g.ids) if (at(id)?.wrecked && !g.wrecked.includes(id)) {
      g.wrecked.push(id);
      if (robbers.includes(id) && !g.caught.includes(id)) g.caught.push(id);
      change();
    }
    if (police.every(id => g.wrecked.includes(id))) return score('robbers', 'wrecked');
    const cops = police.filter(id => !g.wrecked.includes(id)).map(at).filter(Boolean), moving = since() > COPS.count;
    if (!moving) return;
    for (const id of robbers) {
      const p = at(id);
      if (!p || g.caught.includes(id)) continue;
      spots.bags.forEach((b, i) => {
        if (!(g.bits & (1 << i)) && Math.hypot(p.x - b.x, p.y - b.y) < COPS.take) { g.bits |= 1 << i; g.ping = game.clock; change(); }
      });
      const near = since() > COPS.count + COPS.lead && p.speed < COPS.still && cops.some(c => Math.hypot(c.x - p.x, c.y - p.y) < COPS.arrest);
      g.held[id] = near ? (g.held[id] || 0) + dt : 0;
      if (g.held[id] >= COPS.hold) { g.caught.push(id); change(); }
      else if (took() >= COPS.need && Math.hypot(p.x - spots.exit.x, p.y - spots.exit.y) < COPS.exit) return score('robbers', 'away');
    }
    if (robbers.every(id => g.caught.includes(id))) score('police', 'caught');
    else if (since() > COPS.count + COPS.round) score('police', 'time');
  }
  const took = () => { let n = 0; for (let b = g.bits; b; b >>= 1) n += b & 1; return n; };

  function judge(dt) {
    const staying = g.ids.filter(present);
    if (staying.length !== g.ids.length) { g.ids = staying; change(); }
    if (g.kind !== 'cops') return (g.kind === 'race' ? judgeRace : judgePubs)(id => id === myId() ? report() : peers().get(id)?.note?.gm);
    if (g.ph === 'go') judgeCops(story.players(), dt);
    else if (since() > COPS.show) {
      if (g.round + 1 < g.rounds && g.ids.length > 1) round(g.round + 1);
      else halt('finished');
    }
  }

  // ---- this device ----------------------------------------------------------------------

  const report = () => playing() && g.kind !== 'cops' ? { n: g.n, cp: mine.cp, ...(mine.t && { t: mine.t }), ...(mine.out && { out: 1 }) } : null;

  /** Where I line up this round. */
  function mySpot() {
    if (g.kind === 'race') {
      const { route } = course(g.route, places, pois), [[ax, ay], [bx, by]] = route;
      return gridSpot({ x: ax, y: ay }, Math.atan2(by - ay, bx - ax), g.order.indexOf(myId()));
    }
    if (g.kind === 'pubs') { const { start } = crawl(game.world); return gridSpot(start, start.a, g.order.indexOf(myId())); }
    const spots = patchOf(g.seed), r = role(myId()), at = spots[r === 'robber' ? 'robbers' : 'police'];
    const team = g.ids.filter(id => role(id) === r), to = r === 'robber' ? spots.exit : spots.robbers;
    return gridSpot(at, Math.atan2(to.y - at.y, to.x - at.x), team.indexOf(myId()));
  }

  const fits = c => role(myId()) === 'police' ? c.type === 'police' : c.type !== 'police';
  function move(c, at) {
    Object.assign(c, { x: at.x, y: at.y, a: at.a, px: at.x, py: at.y, pa: at.a, vx: 0, vy: 0, w: 0, lv: 0, hp: 100, burning: 0, wreck: false });
    c.safe = { x: at.x, y: at.y, a: at.a };
  }
  function drop() {
    const c = game.car;
    c.driver = null;
    game.car = null;
    if (game.share?.id && !c.ai) game.share.getOut(c);
  }

  /** Into a suitable car on the grid. In a room the car has to be asked for, so keep trying. */
  function lineUp() {
    if (lined !== key()) {
      lined = key();
      mine = fresh();
      tried = -99;
      game.trouble.wanted.clear();
      game.trouble.police.reset();
      game.trouble.hp = 100;
      if (game.car && !fits(game.car)) drop();
      if (game.car) move(game.car, mySpot());
    }
    if (game.car || since() > (g.kind === 'cops' ? COPS.count : RACE.count) + 4 || game.time - tried < 1) return;
    tried = game.time;
    const types = role(myId()) === 'police' ? ['police'] : ['sport', 'hatch'];
    const spare = game.cars.filter(c => types.includes(c.type) && !c.driver && !c.wreck && !c.burning);
    if (!spare.length) return;
    const c = spare[g.order.indexOf(myId()) % spare.length], at = mySpot(), out = c.spec.wid / 2 + 0.9;
    move(c, at);
    const x = at.x - Math.sin(at.a) * -out, y = at.y + Math.cos(at.a) * -out;
    Object.assign(game.person, { x, y, px: x, py: y, vx: 0, vy: 0, lv: 0, a: at.a, pa: at.a });
    if (game.share?.id) game.share.getIn(c);
    else enterCar(game, c);
  }

  /** Still waiting for the off. */
  function held() {
    if (!playing() || g.ph !== 'go') return false;
    if (g.kind !== 'cops') return since() < RACE.count;
    return since() < COPS.count + (role(myId()) === 'police' ? COPS.lead : 0);
  }

  /** Any pub not been to yet will do. */
  function visit(c) {
    const clock = since() - RACE.count;
    if (clock > PUBS.time) return;
    crawl(game.world).pubs.forEach((p, i) => {
      if (mine.got & (1 << i) || Math.hypot(c.x - p.x, c.y - p.y) > PUBS.r) return;
      mine.got |= 1 << i;
      mine.cp++;
      mine.t = Math.round(clock * 10) / 10;
      mine.last = { name: p.name, at: game.clock };
    });
  }

  function checkpoints() {
    if (g.kind === 'cops' || mine.out || since() < RACE.count || !game.car) return;
    if (game.car.wreck || game.car.burning) { mine.out = true; return; }
    if (g.kind === 'pubs') return visit(game.car);
    if (mine.t) return;
    const { points } = course(g.route, places, pois), at = points[mine.cp], c = game.car;
    if (Math.hypot(c.x - at.x, c.y - at.y) < RACE.r && ++mine.cp >= points.length) mine.t = Math.round((since() - RACE.count) * 10) / 10;
  }

  function update(dt) {
    // joining or leaving a room starts the score sheet afresh
    if (me !== myId()) { me = myId(); g = null; ask = null; lined = ''; }
    hosting = story.hosting;
    for (const p of peers().values()) {
      const theirs = p.note?.g;
      if (theirs && (!g || theirs.n > g.n || (theirs.n === g.n && theirs.v > g.v))) g = structuredClone(theirs);
    }
    for (const p of peers().values()) {
      const wants = p.note?.gq;
      if (!wants || handled.get(p.id) === wants.k) continue;
      handled.set(p.id, wants.k);
      if (hosting) handle(wants);
    }
    for (const id of handled.keys()) if (!peers().has(id)) handled.delete(id);
    if (hosting) ask = null;
    if (hosting && live()) judge(dt);
    if (playing() && g.ph === 'go') { lineUp(); checkpoints(); }
  }

  /** Can the police see this robber just now? */
  function spotted(p) {
    const R = COPS.radar, here = game.car || game.person;
    return Math.hypot(p.x - here.x, p.y - here.y) < R.near || game.clock - g.ping < R.alarm || (since() % R.every) < R.for;
  }

  /** The spots to make for, for this player. */
  function targets() {
    if (!playing() || g.ph !== 'go') return [];
    if (g.kind === 'race') return course(g.route, places, pois).points.slice(mine.cp, mine.cp + 1);
    if (g.kind === 'pubs') return crawl(game.world).pubs.filter((_, i) => !(mine.got & (1 << i))).map(p => ({ ...p, prop: 'pint' }));
    const spots = patchOf(g.seed), r = role(myId());
    if (g.caught.includes(myId())) return [];
    const out = spots.bags.filter((_, i) => !(g.bits & (1 << i))).map(b => ({ ...b, prop: 'parcel' }));
    if (r === 'robber') {
      if (took() >= COPS.need) out.unshift({ ...spots.exit, prop: 'gate' });
    } else for (const p of peers().values()) {
      if (p.shown && g.robbers.includes(p.id) && !g.caught.includes(p.id) && spotted(p.person)) out.unshift({ x: p.person.x, y: p.person.y, robber: true });
    }
    return out;
  }

  return {
    get state() { return g; },
    /** The course as a mission step, for drawing its gates and rivals. */
    get step() {
      if (!playing() || g.ph !== 'go') return null;
      if (g.kind !== 'race') return { kind: 'collect', r: g.kind === 'cops' ? 4 : PUBS.r, points: true };
      const { route, points, rivals } = course(g.route, places, pois);
      return { kind: 'path', r: RACE.r, prop: 'gate', points, route, rivals: g.order.length === 1 ? rivals : null };
    },
    /** As the drawing and the rivals expect it: the run's start and how far I am. */
    get run() { return { t0: g?.t0 || 0, bits: mine.cp }; },
    get on() { return playing(); },
    get held() { return held(); },
    get progress() { return mine; },
    get took() { return g ? took() : 0; },
    get hosting() { return hosting; },
    targets, role,
    /** A robber the police have lost sight of: no dot on their map. */
    secret: (id, person) => playing() && g.ph === 'go' && role(myId()) === 'police' && g.robbers.includes(id) && !spotted(person),
    note: () => ({ ...(ask && { gq: ask }), ...(report() && { gm: report() }), ...(hosting && g && { g }) }),
    update,
    race: route => request({ kind: 'race', route, seed: 0 }),
    pubs: () => request({ kind: 'pubs', seed: 0 }),
    cops: () => request({ kind: 'cops', seed: 1 + Math.floor((game.clock * 997) % 60000) }),
    stop: () => request({ stop: true }),
  };
}
