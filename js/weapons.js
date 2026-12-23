// Fists, and whatever you have picked up to hit or throw. Your device decides whether you hit:
// whoever looks after the one hit applies it. No drawing here.
import { wrap } from './util.js';
import { buildingAt } from './world.js';

// power: two points knock somebody out. ammo: how many you get each time you find some.
export const WEAPONS = [
  { id: 'bat', icon: '🏏', car: 8, reach: 1.9, arc: 1.1, every: 0.55, damage: 22, power: 1 },
  { id: 'ball', icon: '🔴', car: 5, speed: 19, range: 20, every: 0.7, damage: 14, power: 1, ammo: 6 },
  { id: 'scone', icon: '🧁', car: 0, speed: 13, range: 13, every: 0.6, damage: 5, power: 0, ammo: 6 },
  { id: 'fist', icon: '👊', car: 1, reach: 1.4, arc: 0.9, every: 0.45, damage: 8, power: 0.5 },
  { id: 'hammer', icon: '🔨', car: 14, reach: 1.7, arc: 0.9, every: 0.85, damage: 30, power: 2 },
  { id: 'pan', icon: '🍳', car: 7, reach: 1.7, arc: 1.2, every: 0.7, damage: 20, power: 1 },
  { id: 'baguette', icon: '🥖', car: 1, reach: 2.3, arc: 1.3, every: 0.5, damage: 6, power: 0.5 },
];
export const WEAPON = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));
/** The order they are listed in when choosing. */
export const ORDER = ['fist', 'bat', 'hammer', 'pan', 'baguette', 'ball', 'scone'].map(id => WEAPON[id]);
export const HIT_RADIUS = 0.75;

/** The part of a target nearest to a spot: a vehicle is big, everything else is a point. */
export function nearest(t, from) {
  const c = t.car;
  if (!c) return t;
  const cos = Math.cos(c.a), sin = Math.sin(c.a), dx = from.x - c.x, dy = from.y - c.y, l = c.spec.len / 2, w = c.spec.wid / 2;
  const f = Math.max(-l, Math.min(l, dx * cos + dy * sin)), s = Math.max(-w, Math.min(w, -dx * sin + dy * cos));
  return { x: c.x + cos * f - sin * s, y: c.y + sin * f + cos * s };
}

export const SWING = 0.25;      // seconds a blow takes
const LUNGE = 5;          // metres a second you step into a blow with

export function createWeapons(game) {
  // have: how many of each you are carrying (Infinity for things you don't use up)
  const state = { choice: WEAPON.fist, ready: 0, swing: 0, side: 1, blows: 0, landed: false, have: { [WEAPON.fist]: Infinity } };
  const shots = [];       // flying, ours and other people's
  const crumbs = [];      // scones on the ground, for the police dog

  const angleTo = (p, o) => Math.atan2(o.y - p.y, o.x - p.x);

  /** A little help with aiming: the nearest target roughly where you are pointing. */
  function aim(from, a, targets, far) {
    let best = null, bestScore = Infinity;
    for (const t of targets) {
      if (t.animal || t.car) continue;      // never steered at a dog, or at somebody’s paintwork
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
    const used = state.choice;
    const a = aim(from, towards ?? from.a, level, w.reach ? w.reach + 1 : w.range);
    from.a = a;
    if (w.reach) {
      state.swing = SWING;
      state.side = -state.side; state.blows++; state.landed = false;
      if (from.vx !== undefined) { from.vx += Math.cos(a) * LUNGE; from.vy += Math.sin(a) * LUNGE; }
      for (const t of level) {
        const at = nearest(t, from), d = Math.hypot(at.x - from.x, at.y - from.y);
        if (d < w.reach && Math.abs(wrap(angleTo(from, at) - a)) < w.arc) { state.landed = true; hit(t, state.choice, a); }
      }
      return { weapon: state.choice, x: from.x, y: from.y, a };
    }
    if (--state.have[used] <= 0) {
      delete state.have[used];
      state.choice = WEAPON.fist;
    }
    const shot = { weapon: used, x: from.x, y: from.y, px: from.x, py: from.y, a, left: w.range, lv: from.lv || 0, mine: true };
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
      const got = s.mine && targets.find(t => {
        if ((t.lv || 0) !== s.lv || t.animal && w.power === 0 || t.car && !w.car) return false;
        const at = nearest(t, s);
        return Math.hypot(at.x - s.x, at.y - s.y) < (t.car ? 0.3 : HIT_RADIUS);
      });
      if (got) hit(got, s.weapon, s.a);
      if (got || s.left <= 0 || (!s.lv && buildingAt(game.world, s.x, s.y))) { shots.splice(i, 1); land(s); }
    }
    for (let i = crumbs.length - 1; i >= 0; i--) if ((crumbs[i].age += dt) > 30) crumbs.splice(i, 1);
  }

  const carried = () => ORDER.filter(i => state.have[i]);
  function select(i) { if (state.have[i]) state.choice = i; }

  /** Picked something up. False if you have all you can carry of it. */
  function give(i) {
    const w = WEAPONS[i];
    if (state.have[i] >= (w.ammo ? w.ammo * 3 : Infinity)) return false;
    state.have[i] = w.ammo ? (state.have[i] || 0) + w.ammo : Infinity;
    if (state.choice === WEAPON.fist) state.choice = i;
    return true;
  }

  /** Back to bare hands. */
  function empty() {
    state.have = { [WEAPON.fist]: Infinity };
    state.choice = WEAPON.fist;
  }

  return { state, shots, crumbs, attack, show, step, carried, select, give, empty,
    next: () => { const list = carried(); state.choice = list[(list.indexOf(state.choice) + 1) % list.length]; },
    eat(c) { const i = crumbs.indexOf(c); if (i >= 0) crumbs.splice(i, 1); } };
}
