// The cricket bat, cricket balls and throwable scones. Your device decides whether you hit:
// whoever looks after the one hit applies it. No drawing here.
import { wrap } from './util.js';
import { buildingAt } from './world.js';

export const WEAPONS = [
  { id: 'bat', reach: 1.9, arc: 1.1, every: 0.55, damage: 22, power: 1 },
  { id: 'ball', speed: 19, range: 20, every: 0.7, damage: 14, power: 1 },
  { id: 'scone', speed: 13, range: 13, every: 0.6, damage: 5, power: 0 },
];
export const HIT_RADIUS = 0.75;

export function createWeapons(game) {
  const state = { choice: 0, ready: 0, swing: 0 };
  const shots = [];       // flying, ours and other people's
  const crumbs = [];      // scones on the ground, for the police dog

  const angleTo = (p, o) => Math.atan2(o.y - p.y, o.x - p.x);

  /** A little help with aiming: the nearest target roughly where you are pointing. */
  function aim(from, a, targets, far) {
    let best = null, bestScore = Infinity;
    for (const t of targets) {
      if (t.animal) continue;      // never steered at a dog by accident
      const d = Math.hypot(t.x - from.x, t.y - from.y), off = Math.abs(wrap(angleTo(from, t) - a));
      if (d > far || off > 0.45) continue;
      const score = d + off * 8;
      if (score < bestScore) { best = t; bestScore = score; }
    }
    return best ? angleTo(from, best) : a;
  }

  /** Swing or throw. targets: [{ x, y, lv, animal, ... }]. hit(target, weapon, angle) is told. */
  function attack(from, towards, targets, hit) {
    if (state.ready > 0) return null;
    const w = WEAPONS[state.choice];
    state.ready = w.every;
    const level = targets.filter(t => (t.lv || 0) === (from.lv || 0));
    const a = aim(from, towards ?? from.a, level, w.reach ? w.reach + 1 : w.range);
    from.a = a;
    if (w.reach) {
      state.swing = 0.25;
      for (const t of level) {
        const d = Math.hypot(t.x - from.x, t.y - from.y);
        if (d < w.reach && Math.abs(wrap(angleTo(from, t) - a)) < w.arc) hit(t, state.choice, a);
      }
      return { weapon: state.choice, x: from.x, y: from.y, a };
    }
    const shot = { weapon: state.choice, x: from.x, y: from.y, px: from.x, py: from.y, a, left: w.range, lv: from.lv || 0, mine: true };
    shots.push(shot);
    return { weapon: shot.weapon, x: shot.x, y: shot.y, a };
  }

  /** Somebody else's throw, just to be seen. */
  function show(s) {
    const w = WEAPONS[s.weapon];
    if (w?.speed) shots.push({ ...s, px: s.x, py: s.y, left: w.range, lv: 0, mine: false });
  }

  function land(s) {
    if (WEAPONS[s.weapon].id === 'scone') {
      crumbs.push({ x: s.x, y: s.y, age: 0 });
      if (crumbs.length > 12) crumbs.shift();
    }
  }

  function step(dt, targets, hit) {
    state.ready -= dt; state.swing -= dt;
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], w = WEAPONS[s.weapon];
      s.px = s.x; s.py = s.y;
      s.x += Math.cos(s.a) * w.speed * dt; s.y += Math.sin(s.a) * w.speed * dt;
      s.left -= w.speed * dt;
      const got = s.mine && targets.find(t => (t.lv || 0) === s.lv && !(t.animal && w.power === 0)
        && Math.hypot(t.x - s.x, t.y - s.y) < HIT_RADIUS);
      if (got) hit(got, s.weapon, s.a);
      if (got || s.left <= 0 || (!s.lv && buildingAt(game.world, s.x, s.y))) { shots.splice(i, 1); land(s); }
    }
    for (let i = crumbs.length - 1; i >= 0; i--) if ((crumbs[i].age += dt) > 30) crumbs.splice(i, 1);
  }

  return { state, shots, crumbs, attack, show, step, next: () => { state.choice = (state.choice + 1) % WEAPONS.length; },
    eat(c) { const i = crumbs.indexOf(c); if (i >= 0) crumbs.splice(i, 1); } };
}
