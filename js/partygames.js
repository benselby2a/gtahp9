// Pass the Gnome, Parking Wars, Getaway Driver and Protect the Trifle: what each needs for
// js/modes.js to run it. The one in charge judges; state (g) is small and plain, and goes to everybody.
// No drawing, no words.
import { SEED, rng, wrap } from './util.js';
import { COPS, patch, crawl, gridSpot } from './modedata.js';
import { corner } from './parking.js';
import { onRoadNear } from './pilot.js';
import { roadAt } from './world.js';
import { roadLine } from './roadline.js';

export const PARTY = {
  count: 3,
  gnome: { time: 180, take: 6, bump: 4.9, tag: 3, safe: 3, burden: 0.88 },      // metres to pick it up, to bump it out of a car, and to take it on foot; seconds nobody can; how much slower it makes you
  parking: {
    rounds: 3, time: 75, show: 7, bays: 10,       // bays: the smallest car park worth fighting over
    still: 0.6, hold: 0.8,                        // slower than this for this long and you are parked
    // the most you may be out by, across, along (metres) and round (radians), for three points, two and one
    neat: [[0.25, 0.5, 0.09], [0.45, 0.8, 0.2], [0.75, 1.3, 0.42]],
    far: [90, 330],                               // metres of road to it from the start
  },
  getaway: { time: 300, lead: 5, stars: 4 },
  trifle: { time: 45, pace: 8, lead: 6, stars: 3, reach: 10, slice: 20, peace: 8,      // pace: m/s it allows for; slice: what the Neighbourhood Watch helps itself to
    soft: 4, each: 1.6, most: 25, least: 4, again: 0.8, hedge: 4 },                    // what a bump costs, by how hard
  ends: ['station', 'waitrose', 'curzon', 'walkwood', 'hogback', 'rugby'],
};
export const PARTY_KINDS = ['gnome', 'parking', 'getaway', 'trifle'];
const CARS = ['sport', 'hatch', 'suv'];

/** How well a car is in a space: three points, two, one or none. Either way round will do. */
export function neatness(bay, car) {
  const c = Math.cos(bay.a), s = Math.sin(bay.a), dx = car.x - bay.x, dy = car.y - bay.y;
  const along = Math.abs(dx * c + dy * s), across = Math.abs(dy * c - dx * s), turn = Math.abs(wrap(car.a - bay.a)), off = Math.min(turn, Math.PI - turn);
  const i = PARTY.parking.neat.findIndex(([u, v, a]) => across <= u && along <= v && off <= a);
  return i < 0 ? 0 : 3 - i;
}

/** What a crash at this speed does to a trifle. */
export const wobble = speed => Math.round(Math.max(PARTY.trifle.least, Math.min(PARTY.trifle.most, (speed - PARTY.trifle.soft) * PARTY.trifle.each)));

/** m: what modes.js lends: { change(), halt(why), over(why), clock(), myId(), players(), noted(id) }. */
export function createParty(game, m) {
  const places = game.story.places, pois = game.world.map.pois, P = PARTY, start = () => crawl(game.world).start;
  const at = (all, id) => all.find(p => p.id === id);
  const line = (g, id, first = null) => { const list = first === null ? g.order : [...g.order.filter(o => o !== first), first]; return gridSpot(start(), start().a, list.indexOf(id)); };
  const everyone = g => g.ids.slice();
  let last = null, held = {};

  // ---- Pass the Gnome: seconds with it are points ---------------------------------------

  const gnome = {
    begin(g) {
      const [a, b] = [start(), pois.church], way = roadLine(game.world, a, b);
      // in the road, a little way ahead of everybody
      let gone = 0, i = 1;
      for (; i < way.length - 1 && gone < 60; i++) gone += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
      Object.assign(g, { holder: 0, at: (way[i] || [b.x, b.y]).map(Math.round), safe: 0 });
      last = null;
    },
    judge(g, players, dt) {
      const t = m.clock(), G = P.gnome;
      if (t < 0) return;
      if (t > G.time) {
        g.done = g.ids.map(id => [id, Math.floor(g.tally[id] || 0)]).sort((a, b) => b[1] - a[1]);
        return m.halt('finished');
      }
      const has = g.holder && g.ids.includes(g.holder) && at(players, g.holder);
      if (g.holder && (!has || has.wrecked)) {
        // it survives anything, and waits where it fell
        Object.assign(g, { holder: 0, at: last || [has?.x ?? start().x, has?.y ?? start().y], safe: t + 1.5 });
        return m.change();
      }
      const hands = players.filter(p => g.ids.includes(p.id) && p.id !== g.holder && !p.wrecked && (p.foot || p.car));      // not somebody along for the ride
      if (has) {
        last = [Math.round(has.x), Math.round(has.y)];
        const was = g.tally[g.holder] || 0;
        g.tally[g.holder] = was + dt;
        if (Math.floor(was) !== Math.floor(was + dt)) m.change();
      }
      if (t < g.safe) return;
      let best = null, least = Infinity;
      for (const p of hands) {
        const d = has ? Math.hypot(p.x - has.x, p.y - has.y) : Math.hypot(p.x - g.at[0], p.y - g.at[1]), reach = !has ? G.take : p.foot || has.foot ? G.tag : G.bump;
        if (d < reach && d < least) { best = p; least = d; }
      }
      if (!best) return;
      Object.assign(g, { holder: best.id, at: null, safe: t + G.safe });
      m.change();
    },
    spot: line,
    r: 5,
    targets(g, id, where) {
      if (g.holder === id) return [];
      if (!g.holder) return [{ x: g.at[0], y: g.at[1], prop: 'gnome' }];
      const p = where(g.holder);
      return p ? [{ x: p.x, y: p.y }] : [];
    },
    burden: (g, id) => g.holder === id ? P.gnome.burden : 1,
    winners: g => g.done[0]?.[1] > 0 ? g.done.filter(d => d[1] === g.done[0][1]).map(d => d[0]) : [],
  };

  // ---- Parking Wars: fewer spaces than cars ---------------------------------------------

  /** A car park, the spaces in play and where to line up, from what this device can see. */
  function pickLot(g, n, used) {
    const lots = new Map(), random = rng(SEED + 500 + g.seed * 7 + n), c = pois.church, s = pois.station;
    const empty = b => {
      const [x, y] = corner(b, 0, -5);      // and room to turn in
      return !game.cars.some(o => Math.hypot(o.x - b.x, o.y - b.y) < 3.6 || Math.hypot(o.x - x, o.y - y) < 2.8);
    };
    for (const b of game.world.bays) if (!lots.has(b.lot)) lots.set(b.lot, [b]); else lots.get(b.lot).push(b);
    const list = [...lots.values()].filter(l => l.length >= P.parking.bays && !game.folk.ground.quiet(l[0].x, l[0].y)
      && Math.min(Math.hypot(l[0].x - c.x, l[0].y - c.y), Math.hypot(l[0].x - s.x, l[0].y - s.y)) < 1300)
      .map(l => ({ l, k: random() })).sort((a, b) => a.k - b.k).map(o => o.l);
    for (const l of list) {
      const free = l.filter(empty), key = `${Math.round(l[0].x)},${Math.round(l[0].y)}`;
      if (free.length < 4 || used.includes(key)) continue;
      const bays = [];
      const many = Math.max(1, g.order.length - 1 - n);
      for (let tries = 0; bays.length < many && tries < 80; tries++) {
        const b = free[Math.floor(random() * free.length)];
        if (bays.every(o => Math.hypot(o.x - b.x, o.y - b.y) > 5)) bays.push(b);
      }
      for (let turn = 0, a = random() * 6.28; turn < 24; turn++) {
        const d = 100 + (turn >> 3) * 60, from = onRoadNear(game.world, bays[0].x + Math.cos(a + turn * 0.79) * d, bays[0].y + Math.sin(a + turn * 0.79) * d);
        const way = from && roadLine(game.world, from, bays[0]);
        if (!way?.length || way.length < 2) continue;
        let long = 0;
        for (let i = 1; i < way.length; i++) long += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
        const next = way.find(([x, y]) => Math.hypot(x - from.x, y - from.y) > 5);
        if (!next || long < P.parking.far[0] || long > P.parking.far[1]) continue;
        // facing the way you will go, on a road with room for everybody to line up
        const face = Math.cos(Math.atan2(next[1] - from.y, next[0] - from.x) - from.a) < 0 ? from.a + Math.PI : from.a;
        const grid = g.order.map((_, k) => gridSpot(from, face, k));
        if (!grid.every(q => roadAt(game.world, q.x, q.y, 0, 0.5) && !game.cars.some(o => !o.driver && Math.hypot(o.x - q.x, o.y - q.y) < 4.5))) continue;
        const tidy = v => Math.round(v * 1000) / 1000;
        return { key, lot: l[0].lot.n || '', bays: bays.map(b => [b.x, b.y, b.a].map(tidy)), start: [from.x, from.y, wrap(face)].map(tidy) };
      }
    }
    return null;
  }
  const bay = b => ({ x: b[0], y: b[1], a: b[2] });

  const parking = {
    rounds: () => P.parking.rounds,
    begin(g, n) {
      if (!n) g.used = [];
      const lot = pickLot(g, n, g.used) || pickLot(g, n, []);
      held = {};
      if (!lot) return m.halt('stopped');
      g.used.push(lot.key);
      Object.assign(g, { lot: lot.lot, bays: lot.bays, start: lot.start, taken: [] });
    },
    judge(g, players, dt) {
      const t = m.clock(), K = P.parking;
      if (t < 0) return;
      for (const id of g.ids) {
        const p = at(players, id);
        if (!p || p.foot || !p.car || p.wrecked || g.taken.some(k => k[0] === id)) continue;
        const i = g.bays.findIndex((b, n) => !g.taken.some(k => k[1] === n) && neatness(bay(b), p));
        held[id] = i >= 0 && p.speed < K.still ? (held[id] || 0) + dt : 0;
        if (held[id] < K.hold) continue;
        const points = neatness(bay(g.bays[i]), p);
        g.taken.push([id, i, points]);
        g.scores[id] += points;
        m.change();
      }
      if (g.taken.length >= Math.min(g.bays.length, g.ids.length) || t > K.time) m.over(g.taken.length ? 'parked' : 'time');
    },
    spot: (g, id) => gridSpot({ x: g.start[0], y: g.start[1] }, g.start[2], g.order.indexOf(id)),
    types: () => CARS, strict: true,
    r: 2.6,
    targets: (g, id) => g.taken.some(k => k[0] === id) ? [] : g.bays.filter((_, i) => !g.taken.some(k => k[1] === i)).map(bay),
    winners(g) { const top = Math.max(...g.ids.map(id => g.scores[id])); return top > 0 ? g.ids.filter(id => g.scores[id] === top) : []; },
  };

  // ---- Getaway Driver: one drives, the rest lean out and throw things ---------------------

  const spotsOf = g => patch(g.seed, places, pois);
  const bagsLeft = g => spotsOf(g).bags.filter((_, i) => !(g.bits & (1 << i)));
  /** What the driver's own device says has become of them. */
  const lost = g => { const n = m.noted(g.driver); return n && n.n === g.n && n.out ? n.out : 0; };
  const turn = g => g.order[g.go % g.order.length];
  const settle = (g, win, why) => { g.win = win; m.halt(why); };

  const getaway = {
    begin(g) { Object.assign(g, { driver: turn(g) }); },
    judge(g, players) {
      const t = m.clock();
      if (t < 0) return;
      if (!g.ids.includes(g.driver)) return settle(g, '', 'left');
      const out = lost(g), p = at(players, g.driver);
      if (out) return settle(g, 'law', out);
      if (t > P.getaway.time) return settle(g, 'law', 'late');
      if (!p) return;
      const S = spotsOf(g);
      S.bags.forEach((b, i) => { if (!(g.bits & (1 << i)) && Math.hypot(p.x - b.x, p.y - b.y) < COPS.take) { g.bits |= 1 << i; m.change(); } });
      if (S.bags.length - bagsLeft(g).length >= COPS.need && Math.hypot(p.x - S.exit.x, p.y - S.exit.y) < COPS.exit) settle(g, 'gang', 'away');
    },
    spot: (g, id) => line(g, id),
    types: () => ['hatch', 'suv'], strict: true,
    r: 4,
    targets(g) {
      const S = spotsOf(g), left = bagsLeft(g), out = left.map(b => ({ ...b, prop: 'parcel' }));
      return S.bags.length - left.length >= COPS.need ? [{ ...S.exit, prop: 'gate' }] : out;
    },
    role: (g, id) => id === g.driver ? 'driver' : 'thrower',
    /** Whose car they belong in. */
    with: (g, id) => id === g.driver ? 0 : g.driver,
    fixed: () => true,
    law: (g, id) => id === g.driver && m.clock() > P.getaway.lead ? P.getaway.stars : 0,
    nabbed(g, mine) { mine.out = 'nicked'; },
    winners: g => g.win === 'gang' ? everyone(g) : [],
  };

  // ---- Protect the Trifle: a van, a pudding and an escort ---------------------------------

  const trifle = {
    begin(g) {
      const random = rng(SEED + 900 + g.seed), from = start();
      const ends = P.ends.map(k => pois[k]).filter(Boolean).map(p => ({ n: p.n, ...onRoadNear(game.world, p.x, p.y) }))
        .map(e => ({ ...e, way: roadLine(game.world, from, e) })).filter(e => e.way.length > 2)
        .map(e => ({ ...e, long: e.way.reduce((n, q, i) => i ? n + Math.hypot(q[0] - e.way[i - 1][0], q[1] - e.way[i - 1][1]) : 0, 0) }))
        .sort((a, b) => a.long - b.long).filter(e => e.long > 900);
      const e = ends[Math.floor(random() * Math.min(4, ends.length))];
      Object.assign(g, { driver: turn(g), at: [e.x, e.y].map(Math.round), to: e.n, limit: Math.round(P.trifle.time + e.long / P.trifle.pace), left: 100 });
    },
    judge(g, players) {
      const t = m.clock();
      if (t < 0) return;
      if (!g.ids.includes(g.driver)) return settle(g, '', 'left');
      const n = m.noted(g.driver), p = at(players, g.driver);
      if (n && n.n === g.n && n.left !== undefined && n.left !== g.left) { g.left = n.left; m.change(); }
      if (g.left <= 0) return settle(g, 'law', 'eaten');
      if (lost(g)) return settle(g, 'law', lost(g));
      if (t > g.limit) return settle(g, 'law', 'late');
      if (p && !p.foot && Math.hypot(p.x - g.at[0], p.y - g.at[1]) < P.trifle.reach) settle(g, 'gang', 'served');
    },
    // the van sets off last, behind its escort
    spot: (g, id) => line(g, id, g.driver),
    types: (g, id) => id === g.driver ? ['delivery', 'van'] : CARS,
    strict: true,
    r: 8,
    targets: g => [{ x: g.at[0], y: g.at[1], prop: 'gate' }],
    role: (g, id) => id === g.driver ? 'van' : 'escort',
    fixed: (g, id) => id === g.driver,
    law: (g, id) => id === g.driver && m.clock() > P.trifle.lead ? P.trifle.stars : 0,
    /** The driver's device: what the drive is doing to it. */
    mine(g, mine, dt) {
      if (g.driver !== m.myId() || m.clock() < 0 || !game.car) return;
      const T = P.trifle;
      mine.left ??= 100;
      mine.jolt = (mine.jolt || 0) - dt;
      for (const e of game.events) {
        if (mine.jolt > 0) break;
        const cost = e.type === 'crash' && (e.car === game.car || e.other === game.car) ? wobble(e.speed) : e.type === 'smash' && e.car === game.car ? T.hedge : 0;
        if (!cost) continue;
        mine.left = Math.max(0, mine.left - cost);
        mine.jolt = T.again;
        mine.bump = game.time;
      }
    },
    /** The Watch have caught up with you, and brought spoons. */
    nabbed(g, mine) {
      mine.left = Math.max(0, (mine.left ?? 100) - P.trifle.slice);
      mine.bump = game.time;
      game.trouble.safe = P.trifle.peace;
      game.trouble.police.reset();
    },
    winners: g => g.win === 'gang' ? everyone(g) : [],
  };

  /** The driver has no car any more, or it is on fire. */
  function wrecked(g, mine) {
    if (g.driver !== m.myId() || mine.out || m.clock() < 4) return;
    if (!game.car || game.car.wreck || game.car.burning) mine.out = 'wrecked';
  }

  return { gnome, parking, getaway, trifle, wrecked };
}
