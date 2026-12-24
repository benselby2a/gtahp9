// A game on its own, and a room full of them with no server, for the tests.
import { DT, MAP, createGame } from './helpers.js';
import { stepGame, startTraffic } from '../js/game.js';
import { createShare } from '../js/share.js';

/** On foot at the driver's door of your own car, facing it. */
export function beside(g) {
  const c = g.start.car, x = c.x + Math.sin(c.a) * 2.2, y = c.y - Math.cos(c.a) * 2.2;
  return { x, y, px: x, py: y, a: c.a + Math.PI / 2 };
}
export function game() {
  const g = createGame(MAP);
  startTraffic(g);
  g.want = g.wantFolk = 0;
  g.traffic.clear();
  g.folk.clear();
  Object.assign(g.person, beside(g));
  return g;
}
export const steps = (g, seconds) => { for (let i = 0; i < seconds / DT; i++) stepGame(g, {}, DT); };
export function put(g, at) {
  const o = g.car || g.person;
  Object.assign(o, { x: at.x, y: at.y, px: at.x, py: at.y, vx: 0, vy: 0, lv: 0 });
}

/** A room with no server: messages pass straight across. */
export function room() {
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
      for (const m of members) if (!m.gone) {
        stepGame(m.g, {}, DT);
        // as js/main.js does with what the others have done to you
        for (const e of m.share.step(now, m.g.events) || []) if (e.type === 'struck') m.g.trouble.landed(e.hit, e.from);
      }
    }
  }
  return { add, leave, tick, members };
}

/** Somebody in a room suggests a game, and everybody else says yes. what(modes) asks for it. */
export function agree(r, m, what) {
  what(m.g.modes);
  r.tick(0.3);
  for (const o of r.members) if (o !== m && !o.gone) o.g.modes.answer(true);
  r.tick(0.3);
}
