// Who looks after which traffic. Only the owner of a car ever changes its owner: it hands
// it to whoever is now much nearer, and gathers a pile-up onto one device. If an owner
// goes quiet or leaves, the nearest player adopts its cars. A counter settles any argument.
import { KINDS, TRAFFIC } from './traffic.js';
import { track } from './smooth.js';
import { damageByte, applyByte } from './damage.js';

export const HANDOVER = { margin: 25, every: 500, quiet: 3000, lost: 7000, pile: 7, settle: 1500 };
const newer = (a, b) => ((a - b) & 255) > 0 && ((a - b) & 255) < 128;

export function shareTraffic(game) {
  const traffic = game.traffic;
  let out = [], events = [], checked = 0;

  const record = c => ({
    slot: c.slot, owner: c.owner, epoch: c.epoch, gone: c.off, rail: c.rail, spilled: !!c.ai?.spilled, taken: !!c.ai?.taken, driven: c.driver === 'player',
    type: KINDS.indexOf(c.type), colour: c.colour, x: c.x, y: c.y, a: c.a, vx: c.vx, vy: c.vy,
    link: c.ai?.link.i || 0, s: c.ai?.s || 0, lat: c.ai?.lat || 0, serial: c.ai?.serial || 0, mood: c.ai?.mood || 0, line: c.ai?.line || 0, drop: c.ai?.drop || 0, hp: damageByte(c),
  });

  // take a car over, carrying on from how it was last described
  function mine(c, me) {
    c.owner = me; c.remote = false; c.tracked = null;
    // other people's police go when they do
    if (c.unit && !c.ai.taken) return traffic.remove(c);
    if (!c.rail) c.ai.knocked = 0.1;
    else c.ai.v = Math.hypot(c.vx, c.vy);
    c.ai.wait = 0;
    if (c.ai.taken && c !== game.car) c.driver = null;
  }

  // somebody else has the car we thought we were in
  function eject(c) {
    if (game.car !== c) return;
    game.car = null;
    c.driver = null;
    Object.assign(game.person, { x: c.x, y: c.y, px: c.x, py: c.y });
  }

  /** From another player: from is who sent it, time is their clock. */
  function hear(list, from, time, me, now) {
    for (const r of list) {
      const c = traffic.cars[r.slot], kind = KINDS[r.type];
      if (!c || !kind || !traffic.lanes.links[r.link]) continue;
      if (!c.off) {
        const current = newer(r.epoch, c.epoch) || (r.epoch === c.epoch && (from === c.owner || r.owner < c.owner));
        if (!current) continue;
      }
      if (r.gone) {
        eject(c);
        if (!c.off) traffic.remove(c);
        c.epoch = r.epoch;
        continue;
      }
      const fresh = c.off || c.type !== kind || c.colour !== r.colour;
      if (fresh) {
        traffic.fill(c, { kind, colour: r.colour, link: r.link, s: r.s, serial: r.serial });
        Object.assign(c, { x: r.x, y: r.y, a: r.a, px: r.x, py: r.y, pa: r.a, lv: c.ai.link.lv, safe: { x: r.x, y: r.y, a: r.a } });
      }
      const ai = c.ai;
      if (r.owner !== me) eject(c);
      if (r.taken && !ai.taken && !fresh) events.push({ type: 'jacked', car: c });
      ai.taken = r.taken;
      c.driver = !r.taken ? 'ai' : r.driven && r.owner !== me ? 'peer' : game.car === c ? 'player' : null;
      if (r.spilled && !ai.spilled && !fresh) events.push({ type: 'spill', car: c });
      if (!c.unit && r.mood && r.mood !== ai.mood && r.mood < 3) events.push({ type: 'honk', x: r.x, y: r.y });
      if (ai.link.i !== r.link || ai.serial !== r.serial) {
        ai.prev = ai.link;
        ai.link = traffic.lanes.links[r.link];
        ai.serial = r.serial;
        ai.next = traffic.lanes.nextLink(ai.link, c.slot * 256 + ai.serial, ai.kind === 'bus' ? o => o.main : null);
      }
      Object.assign(ai, { s: r.s, lat: r.lat, latWant: r.lat, mood: r.mood, line: r.line, drop: r.drop, spilled: r.spilled });
      c.rail = r.rail; c.epoch = r.epoch; c.control = null; c.owner = r.owner;
      applyByte(c, r.hp);
      c.heard = now;
      if (r.owner === me) {
        Object.assign(c, { x: r.x, y: r.y, a: r.a, vx: r.vx, vy: r.vy });
        mine(c, me);
      } else {
        c.remote = true;
        if (!c.tracked || c.tracked.from !== from) c.tracked = { from, track: track() };
        // the sender's clock is only any use if they are the one driving it
        if (r.owner === from) c.tracked.track.add({ x: r.x, y: r.y, a: r.a, vx: r.vx, vy: r.vy, lv: c.ai.link.lv, time });
        else { c.tracked = null; Object.assign(c, { x: r.x, y: r.y, a: r.a, px: r.x, py: r.y, pa: r.a, vx: 0, vy: 0 }); }
      }
    }
  }

  const spot = p => p.person;
  const distance = (c, p) => Math.hypot(c.x - p.x, c.y - p.y);

  function give(c, to) {
    c.owner = to; c.epoch = (c.epoch + 1) & 255; c.remote = true; c.control = null; c.tracked = null;
    c.vx = c.vy = c.w = 0; c.px = c.x; c.py = c.y; c.pa = c.a;
    out.push(record(c));
    c.heard = null;
  }

  function adopt(c, me) {
    c.epoch = (c.epoch + 1) & 255;
    mine(c, me);
  }

  function hand(me, peers, now) {
    const others = [...peers.values()].filter(p => p.shown);
    const self = game.car || game.person;
    for (const c of traffic.cars) {
      if (c.off || c.remote || c === game.car || (c.unit && !c.ai.taken)) continue;
      // one device looks after a whole pile-up: the lower number
      if (!c.rail) {
        const other = traffic.cars.find(o => !o.off && o.remote && !o.rail && !o.unit && o.owner < me && peers.has(o.owner) && Math.hypot(o.x - c.x, o.y - c.y) < HANDOVER.pile);
        if (other) give(c, other.owner);
        continue;
      }
      let best = null, bestD = Math.min(TRAFFIC.near, distance(c, self) - HANDOVER.margin);
      for (const p of others) if (distance(c, spot(p)) < bestD) { best = p; bestD = distance(c, spot(p)); }
      if (best) give(c, best.id);
    }
  }

  /** Call every step. peers is the room's other players. */
  function update(me, peers, now) {
    const self = game.car || game.person;
    for (const c of traffic.cars) {
      if (c.off || !c.remote) continue;
      c.heard ??= now;
      const p = c.tracked && peers.get(c.tracked.from);
      if (p && c.tracked.track.last) {
        const when = p.clock.at(now), s = c.tracked.track.at(when), stale = when - c.tracked.track.last.time > 400;
        c.px = c.x; c.py = c.y; c.pa = c.a;
        Object.assign(c, { x: s.x, y: s.y, a: s.a, lv: s.lv, vx: stale ? 0 : s.vx, vy: stale ? 0 : s.vy, w: 0 });
      }
      const gone = !peers.has(c.owner), quiet = now - c.heard;
      if (!gone && quiet < HANDOVER.quiet) continue;
      const d = distance(c, self);
      const nearest = [...peers.values()].every(q => !q.shown || q.id === c.owner || distance(c, spot(q)) > d || (distance(c, spot(q)) === d && q.id > me));
      const unwanted = gone && d > TRAFFIC.gone && [...peers.values()].every(q => !q.shown || distance(c, spot(q)) > TRAFFIC.gone);
      if (c.unit && !c.ai.taken) { if (gone || quiet > HANDOVER.lost) traffic.remove(c); }
      else if (nearest && d < TRAFFIC.gone) adopt(c, me);
      else if (quiet > HANDOVER.lost || unwanted) traffic.remove(c);
    }
    if (peers.size && now - checked > HANDOVER.every) { checked = now; hand(me, peers, now); }
    return events.splice(0);
  }

  return {
    hear,
    update,
    /** Everything of ours to tell the others, including what has just gone or been handed on. */
    records(me) {
      const list = out;
      out = [];
      for (const c of traffic.cars) {
        if (c.gone) { c.gone = false; if (c.off) list.push({ ...record(c), owner: me }); }
        if (!c.off && !c.remote) { c.owner = me; list.push(record(c)); }
      }
      return list;
    },
    /** Joining somebody else's town: their traffic is the real one. */
    reset(me) {
      // the car we are sitting in comes with us
      const ours = game.car?.ai ? game.car : null;
      for (const c of traffic.cars) {
        if (c === ours) { c.owner = me; c.epoch = (c.epoch + 1) & 255; continue; }
        if (!c.off) traffic.remove(c);
        c.epoch = 0; c.gone = false; c.tracked = null; c.heard = null;
      }
      out = [];
    },
    /** Alone again: everything left is ours. */
    keep() { for (const c of traffic.cars) if (!c.off) mine(c, 1); out = []; },
  };
}
