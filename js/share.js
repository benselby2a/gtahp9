// Sharing one town: who has which car, what to tell the others and what to do with what they say.
// No drawing and no sockets here, so it can be tested in Node.
import { lookKey } from './characters.js';
import { pack, unpack, STATE, SNAPSHOT } from './protocol.js';
import { clock, track } from './smooth.js';
import { enterCar } from './game.js';
import { nearSeg } from './util.js';
import { shareTraffic, HANDOVER } from './sharetraffic.js';
import { corners } from './vehicles.js';
import { shareFolk } from './sharefolk.js';
import { damageByte, applyByte } from './damage.js';
import { FOOT_KINDS } from './units.js';
import { rideOf } from './passengers.js';

const SEND = 100, IDLE = 1000, GONE_QUIET = 5000, CLAIM_WAIT = 2000;
const hurtState = f => (f.down > 0 ? 2 : f.speed > 0.3 ? 1 : 0);
const rolling = c => Math.abs(c.vx) > 0.01 || Math.abs(c.vy) > 0.01 || Math.abs(c.w) > 0.01;
const still = c => ({ x: c.x, y: c.y, a: c.a, lv: c.lv });

/** send(data) takes a string (for the room) or an ArrayBuffer (for the other players). */
export function createShare(game, send) {
  const home = game.cars.map(still);
  const peers = new Map(), tracks = new Map();
  let me = 0, sent = 0, lastKey = '', pending = null, horn = false;
  let loose = new Set(), smashed = [], events = [], joined = 0;
  const traffic = game.traffic && shareTraffic(game), folk = game.folk && shareFolk(game);
  const say = m => send(JSON.stringify(m));
  // so that what others break gets mended here too
  const solids = new Map(game.world.trees.map(t => [t.id, t]));
  for (const list of game.world.solids.map.values()) for (const s of list) if (s.id) solids.set(s.id, s);

  // older: here before we were
  function newPeer(p, older = false) {
    const person = { x: 0, y: 0, a: 0, px: 0, py: 0, pa: 0, lv: 0, vx: 0, vy: 0, stride: 0 };
    peers.set(p.id, { ...p, older, note: null, person, clock: clock(), walk: track(), foot: true, seen: 0, shown: false, stars: 0, down: false, feet: [] });
    if (p.car !== null && p.car !== undefined) owned(p.car, p.id);
  }

  // somebody else now has this car
  function owned(i, id) {
    const c = game.cars[i];
    if (!c) return;
    if (game.car === c) { c.driver = null; game.car = null; }
    Object.assign(c, { driver: 'peer', owner: id, remote: true });
    loose.delete(i);
    tracks.delete(i);
  }

  function freed(i) {
    const c = game.cars[i];
    if (!c || c.driver !== 'peer') return;
    Object.assign(c, { driver: null, owner: null, remote: tracks.has(i) });
    const t = tracks.get(i);
    if (t) t.until = 0;
  }

  // a car becomes ordinary again, where it was last heard of
  function settle(i) {
    const c = game.cars[i], s = tracks.get(i)?.track.last;
    if (s) Object.assign(c, { x: s.x, y: s.y, a: s.a, lv: s.lv, vx: s.vx, vy: s.vy, w: s.w });
    c.remote = false;
    tracks.delete(i);
  }

  function reset() {
    game.cars.forEach((c, i) => {
      if (c === game.car) return;
      Object.assign(c, { hp: 100, burning: 0, wreck: false });
      Object.assign(c, home[i], { px: home[i].x, py: home[i].y, pa: home[i].a, vx: 0, vy: 0, w: 0, driver: null, owner: null, remote: false });
      c.safe = { x: c.x, y: c.y, a: c.a };
    });
    tracks.clear();
    loose.clear();
  }

  function message(m, now) {
    if (m.t === 'welcome') {
      me = m.id;
      peers.clear();
      if (m.peers.length) { reset(); traffic?.reset(me); folk?.reset(); joined = now; }       // their town is the real one
      else for (const i of [...tracks.keys()]) settle(i);
      // the room's clock, so that everyone has the same time of day and the same trains
      if (m.now) {
        const was = game.clock;
        game.clockOffset = m.now - Date.now();
        game.clock = m.now / 1000;
        game.story.shift(game.clock - was);
      }
      for (const c of game.cars) if (c.driver === 'peer') Object.assign(c, { driver: null, remote: false });
      for (const p of m.peers) newPeer(p, true);
      if (game.car && !game.car.ai) say({ t: 'claim', car: game.cars.indexOf(game.car) });
      sent = 0;
      lastKey = '';
    } else if (m.t === 'join') {
      // whoever has been here longest tells the newcomer where everything is
      const eldest = [...peers.values()].every(p => !p.older);
      newPeer(m.peer);
      lastKey = '';
      if (eldest) snapshot(m.peer.id, now);
    } else if (m.t === 'leave') {
      const p = peers.get(m.id);
      if (!p) return;
      game.cars.forEach((c, i) => {
        if (c.owner === m.id) freed(i);
        if (tracks.get(i)?.from === m.id) settle(i);
      });
      peers.delete(m.id);
    } else if (m.t === 'car') {
      if (m.id === null) return freed(m.car);
      if (m.id !== me) return owned(m.car, m.id);
      const c = game.cars[m.car], wanted = pending?.car === m.car;
      if (wanted) pending = null;
      if (!c || game.car === c) return;
      if (tracks.has(m.car)) settle(m.car);
      // you may have wandered off while waiting for the answer
      if (wanted && !game.car && !game.ride && reach(game.person, c) < 4) enterCar(game, c);
      else say({ t: 'release', car: m.car });
    } else if (m.t === 'denied') {
      if (pending?.car === m.car) pending = null;
      const c = game.cars[m.car];
      if (c && game.car === c) { c.driver = null; game.car = null; }
    }
  }

  function binary(buffer, now) {
    const m = unpack(buffer), p = m && peers.get(m.from);
    if (!p) return;
    if (m.kind === SNAPSHOT && m.to !== me) return;
    traffic?.hear(m.traffic, m.from, m.time, me, now);
    folk?.hear(m.folk, m.from, me, now);
    for (const id of m.smashed) {
      if (game.world.broken.has(id)) continue;
      game.world.broken.add(id);
      if (solids.has(id)) game.repairs.push(solids.get(id));
      events.push({ type: 'broken', solid: { id } });
    }
    if (m.note) p.note = m.note;
    if (m.kind === SNAPSHOT) {
      for (const s of m.cars) {
        const c = game.cars[s.i];
        if (!c || c === game.car) continue;
        Object.assign(c, { x: s.x, y: s.y, a: s.a, px: s.x, py: s.y, pa: s.a, lv: s.lv, safe: { x: s.x, y: s.y, a: s.a } });
        applyByte(c, s.hp);
      }
      return;
    }
    p.seen = now;
    p.clock.hear(m.time, now);
    p.foot = m.foot;
    p.walk.add({ time: m.time, x: m.x, y: m.y, a: m.a, lv: m.lv });
    const at = game.cars.find(c => c.driver === 'peer' && c.owner === m.from);
    if (at && !at.ai) at.siren = m.siren;
    if (m.horn) events.push({ type: 'horn', x: m.x, y: m.y, from: m.from });
    p.stars = m.stars;
    p.down = m.down;
    p.feet = m.feet.map(f => {
      const was = p.feet.find(o => o.id === f.id);
      return { id: f.id, kind: FOOT_KINDS[f.kind], x: f.x, y: f.y, px: was?.x ?? f.x, py: was?.y ?? f.y, a: f.a, pa: was?.a ?? f.a,
        lv: 0, down: f.state === 2 ? 1 : 0, speed: f.state === 1 ? 4 : 0 };
    });
    for (const h of m.hits) if (h.to === me) events.push({ type: 'struck', hit: h, from: m.from });
    const lift = rideOf(game, p);      // what is thrown from a car keeps the car's speed
    for (const shot of m.shots) { if (lift) Object.assign(shot, { dx: lift.vx, dy: lift.vy }); events.push({ type: 'shot', shot }); p.blow = { weapon: shot.weapon, n: (p.blow?.n || 0) + 1 }; }
    for (const s of m.cars) {
      const c = game.cars[s.i];
      if (!c || c === game.car) continue;
      if (c.driver === 'peer' && c.owner !== m.from) continue;
      if (!c.driver) {
        // two of us shoving the same car: the lower number decides
        if (!c.remote && rolling(c) && me < m.from) continue;
        c.remote = true;
        loose.delete(s.i);
      }
      let t = tracks.get(s.i);
      if (!t || t.from !== m.from) tracks.set(s.i, t = { from: m.from, track: track() });
      t.track.add({ ...s, time: m.time });
      applyByte(c, s.hp);
    }
  }

  const describe = i => {
    const c = game.cars[i];
    return { i, x: c.x, y: c.y, a: c.a, vx: c.vx, vy: c.vy, w: c.w, lv: c.lv, hp: damageByte(c) };
  };
  const self = now => {
    const p = game.car || game.person;
    return { time: now, foot: !game.car && !game.ride, x: p.x, y: p.y, a: p.a, lv: p.lv };
  };

  const noteOf = () => game.story && { ...game.story.note(), ...game.modes?.note() };

  function snapshot(to, now) {
    const cars = [];
    game.cars.forEach((c, i) => {
      if (Math.hypot(c.x - home[i].x, c.y - home[i].y) > 0.2 || Math.abs(c.a - home[i].a) > 0.05 || damageByte(c) !== 100) cars.push(describe(i));
    });
    send(pack({ ...self(now), kind: SNAPSHOT, to, note: noteOf(), cars, smashed: [...game.world.broken] }));
  }

  function sendState(now) {
    if (now - sent < SEND) return;
    const moving = [];
    if (game.car && !game.car.ai) moving.push(game.cars.indexOf(game.car));
    const rollers = new Set();
    game.cars.forEach((c, i) => { if (!c.driver && !c.remote && rolling(c)) rollers.add(i); });
    // one last message for anything that has just stopped
    for (const i of new Set([...rollers, ...loose])) if (!game.cars[i].driver && !game.cars[i].remote) moving.push(i);
    // and any of ours that are damaged
    game.cars.forEach((c, i) => { if (!c.remote && !c.driver && c.burning && !moving.includes(i)) moving.push(i); });
    const s = self(now), list = moving.slice(0, 30).map(describe), theirs = traffic?.records(me) || [], people = folk?.records(me) || [];
    const t = game.trouble;
    const feet = (t?.units.feet || []).map(f => ({ id: f.id, kind: FOOT_KINDS.indexOf(f.kind), x: f.x, y: f.y, a: f.a, state: hurtState(f) }));
    const hits = t?.outbox.splice(0) || [], shots = t?.shots.splice(0) || [];
    const status = { stars: t?.wanted.stars || 0, down: false, siren: !!game.car?.siren };
    const note = noteOf();
    const key = JSON.stringify([note?.q, note?.s, note?.gq, note?.gm, note?.gr, note?.b, note?.g?.n, note?.g?.v, note?.me && [note.me.car, note.me.in, note.me.hp, note.me.out, note.me.knocks, note.me.seen, note.me.dog, lookKey(note.me.look), note.me.speed < 2.5], status.stars, status.siren, feet.map(f => [f.id, f.x.toFixed(1), f.y.toFixed(1), f.state]), list.map(c => c.hp), s.foot, s.x.toFixed(1), s.y.toFixed(1), s.a.toFixed(2), list.map(c => [c.i, c.x.toFixed(1), c.y.toFixed(1), c.a.toFixed(2)]),
      theirs.map(t => [t.slot, t.owner, t.gone, t.driven, t.mood, t.x.toFixed(1), t.y.toFixed(1)]),
      people.map(w => [w.slot, w.owner, w.gone, w.set, w.line, w.part, w.x.toFixed(1), w.y.toFixed(1)])]);
    if (key === lastKey && !horn && !smashed.length && !hits.length && !shots.length && now - sent < IDLE) return;
    send(pack({ ...s, ...status, note, kind: STATE, horn, cars: list, smashed, traffic: theirs, folk: people, feet, hits, shots }));
    loose = rollers;
    lastKey = key;
    sent = now;
    horn = false;
    smashed = [];
  }

  /** Call after every fixed step. Returns things to show or play. */
  function step(now, stepEvents = []) {
    for (const e of stepEvents) if (e.type === 'smash') smashed.push(e.solid.id);
    if (pending && now - pending.at > CLAIM_WAIT) pending = null;

    for (const p of peers.values()) {
      p.shown = p.seen > 0 && now - p.seen < GONE_QUIET;
      const s = p.seen && p.walk.at(p.clock.at(now));
      if (!s) continue;
      const q = p.person, far = Math.hypot(s.x - q.x, s.y - q.y);
      Object.assign(q, far > 20 ? { px: s.x, py: s.y, pa: s.a } : { px: q.x, py: q.y, pa: q.a });
      q.vx = far > 20 ? 0 : (s.x - q.x) * 60; q.vy = far > 20 ? 0 : (s.y - q.y) * 60;
      if (far < 20) q.stride += far;
      Object.assign(q, { x: s.x, y: s.y, a: s.a, lv: s.lv });
    }

    for (const [i, t] of tracks) {
      const c = game.cars[i], p = peers.get(t.from);
      if (!p) { settle(i); continue; }
      const when = p.clock.at(now), s = t.track.at(when), stale = when - t.track.last.time > 400;
      // nobody's car, and no more news of it: carry on as normal
      if (stale && !c.driver) { settle(i); continue; }
      Object.assign(c, { x: s.x, y: s.y, a: s.a, lv: s.lv, vx: stale ? 0 : s.vx, vy: stale ? 0 : s.vy, w: stale ? 0 : s.w });
    }

    if (me && traffic) events.push(...traffic.update(me, peers, now));
    if (me) folk?.update(me, peers, now);
    if (me) sendState(now);
    return events.splice(0);
  }

  function claim(c) {
    if (pending) return;
    pending = { car: game.cars.indexOf(c), at: lastNow };
    say({ t: 'claim', car: pending.car });
  }

  let lastNow = 0;
  return {
    peers,
    get id() { return me; },
    /** A moment after joining, before starting any traffic of our own. */
    settling: now => !!me && peers.size > 0 && now - joined < HANDOVER.settle,
    message,
    binary,
    step(now, stepEvents) { lastNow = now; return step(now, stepEvents); },
    horn() { horn = true; lastKey = ''; },
    getIn: claim,
    getOut(c) { say({ t: 'release', car: game.cars.indexOf(c) }); },
    /** The room has gone: carry on alone, keeping the town as it is. */
    stop() {
      for (const i of [...tracks.keys()]) settle(i);
      for (const c of game.cars) if (c.driver === 'peer') Object.assign(c, { driver: null, owner: null, remote: false });
      peers.clear();
      traffic?.keep();
      folk?.keep();
      game.clockOffset = null;
      me = 0;
      pending = null;
      sent = 0;
    },
  };
}

function reach(p, c) {
  const pts = corners(c);
  return Math.min(...pts.map((a, i) => nearSeg(p.x, p.y, ...a, ...pts[(i + 1) % 4]).d));
}
