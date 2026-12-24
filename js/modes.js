// Races, the pub crawl, cops and robbers, the games in partygames.js, and who has won most. As with
// the story, the player who has been in the room longest keeps the score and runs the rounds; the state is small and plain, so whoever takes over carries
// on from it. Each device counts its own checkpoints and lines itself up. No drawing, no words.
import { ASK, RACE, COPS, PUBS, ROUTES, course, crawl, patch, gridSpot } from './modedata.js';
import { enterCar } from './game.js';
import { drivenBy, hopIn, meOf } from './passengers.js';
import { PARTY, createParty } from './partygames.js';
import { WEAPON } from './weapons.js';
import { cleanBoard, mergeBoards } from './myrooms.js';

/** What there is to do just now, for the markers, the maps and the goal bar. */
export const questOf = game => game.modes.on ? game.modes : game.story;

/** What I have done this round. got: the pubs I have been to; last: the latest of them, and when. */
const fresh = () => ({ cp: 0, t: 0, out: false, got: 0, last: null });

export function createModes(game) {
  const story = game.story, places = story.places, pois = game.world.map.pois;
  let board = {}, reply = null;      // everybody's wins; what I said to the game on offer: { n, yes }
  let g = null, ask = null, asked = 0, me = 1, hosting = true;
  let lined = '', tried = 0, mine = fresh(), room = game.share?.id || 0, kit = null, loaded = null;
  const handled = new Map(), patches = new Map();

  const myId = () => game.share?.id || 1;
  const peers = () => game.share?.peers || new Map();
  const present = id => id === myId() || peers().has(id);
  const patchOf = seed => patches.get(seed) || patches.set(seed, patch(seed, places, pois)).get(seed);
  const live = () => !!g && g.ph !== 'end';      // or being asked about
  const asking = () => !!g && g.ph === 'ask';
  const playing = () => live() && g.ids.includes(myId());
  const key = () => `${g.n}:${g.round}`;
  const since = () => game.clock - g.t0;
  /** The rules of Pass the Gnome and the like, or nothing for the older three. */
  const party = () => g && games[g.kind];
  const role = id => g && g.ids.includes(id) && party()?.role ? party().role(g, id) : g?.kind !== 'cops' || !g.ids.includes(id) ? '' : g.robbers.includes(id) ? 'robber' : 'police';
  const nrob = count => count >= 4 ? 2 : 1;
  const change = () => { g.v++; };

  // ---- the one in charge ----------------------------------------------------------------

  function round(n) {
    const size = g.each;
    Object.assign(g, { round: n, ph: 'go', t0: game.clock, bits: 0, held: {}, caught: [], wrecked: [], done: [], tally: {}, ping: -99, win: '', why: '', ...(g.kind === 'cops' && {
      robbers: g.order.slice(n * size, n * size + size).filter(present) }) });
    party()?.begin(g, n);
    change();
  }

  /** Everybody who could play: here, and in the town. */
  const about = () => [myId(), ...[...peers().values()].filter(p => p.shown).map(p => p.id)].sort((a, b) => a - b);
  const least = kind => games[kind] || kind === 'cops' ? 2 : 1;
  const known = q => !!games[q.kind] || q.kind === 'cops' || q.kind === 'pubs' || (q.kind === 'race' && ROUTES.includes(q.route));

  function begin(q, ids) {
    // a mission goes on for whoever would rather finish it
    if (about().every(id => ids.includes(id))) story.quit();
    const each = nrob(ids.length);
    // go: how many have been played, for taking turns at the wheel
    g = { n: (g?.n || 0) + 1, go: (g?.go || 0) + 1, v: 0, kind: q.kind, route: q.kind === 'race' ? q.route : '', ids, order: ids.slice(), each,
      rounds: q.kind === 'cops' ? Math.ceil(ids.length / each) : games[q.kind]?.rounds?.() || 1, seed: q.seed, scores: Object.fromEntries(ids.map(id => [id, 0])) };
    round(0);
  }
  function halt(why) {
    if (!live()) return;
    Object.assign(g, { ph: 'end', why });
    if (why !== 'stopped' && why !== 'left' && g.order.length > 1) for (const id of winners()) chalk(id);
    change();
  }

  // ---- wins across the evening -------------------------------------------------------------

  /** Whoever has just won: more than one if it was a draw, or if you were all on the same side. */
  function winners() {
    if (party()) return party().winners(g);
    if (g.kind !== 'cops') { const [first] = g.done; return first && (g.kind === 'race' || first[1] > 0) ? [first[0]] : []; }
    const top = Math.max(...g.ids.map(id => g.scores[id]));
    return top > 0 ? g.ids.filter(id => g.scores[id] === top) : [];
  }
  const nameOf = id => id === myId() ? story.save.name : peers().get(id)?.name || '';
  /** By name, so that somebody who drops out and comes back still has theirs. */
  const slate = id => '@' + (nameOf(id) || id);
  const winsOf = id => present(id) && board[slate(id)] || 0;
  function chalk(id) { board = cleanBoard({ ...board, [slate(id)]: winsOf(id) + 1 }); }
  /** Out in front, on their own or level. */
  const leads = id => { const n = winsOf(id); return n > 0 && [myId(), ...peers().keys()].every(o => winsOf(o) <= n); };

  // ---- asking the others -------------------------------------------------------------------

  /** Is somebody besides them in the middle of a game, or waiting for an answer? */
  const busy = by => live() && (asking() || g.ids.some(id => id !== by));
  function invite(q, by) {
    g = { n: (g?.n || 0) + 1, go: g?.go || 0, v: 0, ph: 'ask', kind: q.kind, route: q.kind === 'race' ? q.route : '', seed: q.seed, by, t0: game.clock, round: 0,
      ids: [], order: [], yes: [by], no: [], scores: {}, why: '' };
  }
  const coming = () => g.yes.filter(id => about().includes(id));
  function start() {
    const ids = coming().sort((a, b) => a - b);
    if (ids.length < least(g.kind)) return halt('few');
    begin(g, ids);
  }
  function judgeAsk() {
    if (!present(g.by)) return halt('few');
    const said = id => (id === myId() ? reply : peers().get(id)?.note?.gr);
    for (const id of about()) {
      const r = said(id);
      if (id === g.by || !r || r.n !== g.n) continue;
      const [to, from] = r.yes ? [g.yes, g.no] : [g.no, g.yes];
      if (to.includes(id)) continue;
      to.push(id);
      if (from.includes(id)) from.splice(from.indexOf(id), 1);
      change();
    }
    if (since() > ASK.time || about().every(id => g.yes.includes(id) || g.no.includes(id))) start();
  }

  function handle(q, by = myId()) {
    if (q.stop) { if (!asking() || g.by === by) halt('stopped'); return; }
    if (q.now) { if (asking() && g.by === by && coming().length >= least(g.kind)) start(); return; }
    if (busy(by) || !known(q)) return;
    if (about().length > 1) invite(q, by);
    else if (least(q.kind) < 2) begin(q, [myId()]);
  }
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

  const over = why => { Object.assign(g, { ph: 'over', why, t0: game.clock }); change(); };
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
    if (asking()) return judgeAsk();
    const staying = g.ids.filter(present);
    if (staying.length !== g.ids.length) { g.ids = staying; change(); }
    if (party() && g.ids.length < 2) return halt('left');
    if (g.kind === 'race' || g.kind === 'pubs') return (g.kind === 'race' ? judgeRace : judgePubs)(noted);
    if (g.ph === 'go') { if (party()) party().judge(g, story.players(), dt); else judgeCops(story.players(), dt); }
    else if (since() > (party() ? PARTY.parking.show : COPS.show)) {
      if (g.round + 1 < g.rounds && g.ids.length > 1) round(g.round + 1);
      else halt('finished');
    }
  }

  const noted = id => id === myId() ? report() : peers().get(id)?.note?.gm;
  const games = createParty(game, { change, halt, over, noted, myId, clock: () => since() - PARTY.count });

  // ---- this device ----------------------------------------------------------------------

  const report = () => playing() && g.kind !== 'cops' ? { n: g.n, cp: mine.cp, ...(mine.t && { t: mine.t }), ...(mine.out && { out: mine.out }), ...(mine.left !== undefined && { left: mine.left }) } : null;

  /** Where I line up this round. */
  function mySpot() {
    if (party()) return party().spot(g, myId());
    if (g.kind === 'race') {
      const { route } = course(g.route, places, pois), [[ax, ay], [bx, by]] = route;
      return gridSpot({ x: ax, y: ay }, Math.atan2(by - ay, bx - ax), g.order.indexOf(myId()));
    }
    if (g.kind === 'pubs') { const { start } = crawl(game.world); return gridSpot(start, start.a, g.order.indexOf(myId())); }
    const spots = patchOf(g.seed), r = role(myId()), at = spots[r === 'robber' ? 'robbers' : 'police'];
    const team = g.ids.filter(id => role(id) === r), to = r === 'robber' ? spots.exit : spots.robbers;
    return gridSpot(at, Math.atan2(to.y - at.y, to.x - at.x), team.indexOf(myId()));
  }

  const fits = c => party()?.strict ? party().types(g, myId()).includes(c.type) : role(myId()) === 'police' ? c.type === 'police' : c.type !== 'police';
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
      game.ride = null;
      mine = fresh();
      tried = -99;
      game.trouble.wanted.clear();
      game.trouble.police.reset();
      game.trouble.hp = 100;
      if (game.car && !fits(game.car)) drop();
      if (game.car) move(game.car, mySpot());
    }
    const lift = party()?.with?.(g, myId());
    if (lift) {
      if (game.car) drop();
      const c = !game.ride && drivenBy(game, lift);
      if (c && !c.wreck && !c.burning) hopIn(game, c);
      return;
    }
    if (game.car || since() > (g.kind === 'cops' ? COPS.count : RACE.count) + 4 || game.time - tried < 1) return;
    tried = game.time;
    const types = party()?.types ? party().types(g, myId()) : role(myId()) === 'police' ? ['police'] : ['sport', 'hatch'];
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

  function checkpoints(dt) {
    if (party()) { party().mine?.(g, mine, dt); if (g.driver) games.wrecked(g, mine); return; }
    if (g.kind === 'cops' || mine.out || since() < RACE.count || !game.car) return;
    if (game.car.wreck || game.car.burning) { mine.out = true; return; }
    if (g.kind === 'pubs') return visit(game.car);
    if (mine.t) return;
    const { points } = course(g.route, places, pois), at = points[mine.cp], c = game.car;
    if (Math.hypot(c.x - at.x, c.y - at.y) < RACE.r && ++mine.cp >= points.length) mine.t = Math.round((since() - RACE.count) * 10) / 10;
  }

  function update(dt) {
    // joining or leaving a room starts the score sheet afresh
    if (me !== myId() || room !== (game.share?.id || 0)) { me = myId(); room = game.share?.id || 0; g = null; ask = null; reply = null; lined = ''; }
    hosting = story.hosting;
    for (const p of peers().values()) {
      if (p.note?.b) board = mergeBoards(board, p.note.b);
      const theirs = p.note?.g;
      if (theirs && (!g || theirs.n > g.n || (theirs.n === g.n && theirs.v > g.v))) g = structuredClone(theirs);
    }
    for (const p of peers().values()) {
      const wants = p.note?.gq;
      if (!wants || handled.get(p.id) === wants.k) continue;
      handled.set(p.id, wants.k);
      if (hosting) handle(wants, p.id);
    }
    for (const id of handled.keys()) if (!peers().has(id)) handled.delete(id);
    if (hosting) ask = null;
    if (hosting && live()) judge(dt);
    pack();
    if (playing() && g.ph === 'go') { lineUp(); checkpoints(dt); }
  }

  /** Eggs for whoever is throwing, and a gnome is heavier than it looks. What you had before comes back afterwards. */
  function pack() {
    const w = game.trouble.weapons.state, throwing = playing() && g.ph === 'go' && role(myId()) === 'thrower';
    if (throwing && !kit) { kit = { have: { ...w.have }, choice: w.choice }; w.have = { [WEAPON.fist]: Infinity, [WEAPON.egg]: Infinity, [WEAPON.scone]: Infinity }; w.choice = WEAPON.egg; }
    else if (!throwing && kit) { Object.assign(w, kit); kit = null; }
    const load = playing() && g.ph === 'go' && party()?.burden ? party().burden(g, myId()) : 1;
    if (loaded && loaded !== game.car) loaded.burden = 1;
    loaded = game.car;
    if (loaded) loaded.burden = load;
  }

  /** Can the police see this robber just now? */
  function spotted(p) {
    const R = COPS.radar, here = meOf(game);
    return Math.hypot(p.x - here.x, p.y - here.y) < R.near || game.clock - g.ping < R.alarm || (since() % R.every) < R.for;
  }

  /** The spots to make for, for this player. */
  function targets() {
    if (!playing() || g.ph !== 'go') return [];
    if (party()) return party().targets(g, myId(), id => drivenBy(game, id) || peers().get(id)?.person);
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
      if (g.kind !== 'race') return { kind: 'collect', r: party()?.r || (g.kind === 'cops' ? 4 : PUBS.r), points: true };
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
    /** Stars the police go by for you in this game, or none. */
    get law() { return playing() && g.ph === 'go' && !mine.out && party()?.law?.(g, myId()) || 0; },
    /** You stay in the car you are in. */
    get fixed() { return playing() && g.ph === 'go' && !!party()?.fixed?.(g, myId()); },
    /** They have you: what that means here. */
    nabbed() { if (playing()) party()?.nabbed?.(g, mine); },
    winsOf, leads,
    /** Everybody's wins in this room, to keep; and coming back to it with what was kept. */
    get board() { return board; },
    seat(kept) { board = cleanBoard(kept); },
    /** To the game on offer: yes or no, or null if I have yet to say. */
    get reply() { return asking() && reply?.n === g.n ? reply.yes : null; },
    answer(yes) { if (asking()) reply = { n: g.n, yes: !!yes }; },
    /** Enough have said yes to make a start. */
    get enough() { return asking() && coming().length >= least(g.kind); },
    now: () => request({ now: true }),
    /** Whether a new game can't be started just now, because of one that others are in. */
    get busy() { return busy(myId()); },
    plays: id => live() && g.ids.includes(id),
    targets, role,
    /** A robber the police have lost sight of: no dot on their map. */
    secret: (id, person) => playing() && g.ph === 'go' && role(myId()) === 'police' && g.robbers.includes(id) && !spotted(person),
    note: () => ({ ...(ask && { gq: ask }), ...(report() && { gm: report() }), ...(hosting && g && { g }),
      ...(asking() && reply?.n === g.n && { gr: reply }), ...(game.share?.id && Object.keys(board).length && { b: board }) }),
    update,
    race: route => request({ kind: 'race', route, seed: 0 }),
    pubs: () => request({ kind: 'pubs', seed: 0 }),
    cops: () => request({ kind: 'cops', seed: 1 + Math.floor((game.clock * 997) % 60000) }),
    party: kind => request({ kind, seed: 1 + Math.floor((game.clock * 997) % 60000) }),
    stop: () => request({ stop: true }),
  };
}
