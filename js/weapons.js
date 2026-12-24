// Fists, and whatever you have picked up to hit or throw. Your device decides whether you hit:
// whoever looks after the one hit applies it. No drawing here.
import { wrap } from './util.js';
import { buildingAt } from './world.js';

// power: two points knock somebody out. ammo: how many you get each time you find some.
export const WEAPONS = [
  { id: 'bat', icon: '🏏', car: 8, reach: 1.9, arc: 1.1, every: 0.55, damage: 22, power: 1, move: 'swipe' },
  { id: 'ball', icon: '🔴', car: 5, speed: 19, range: 20, every: 0.7, damage: 14, power: 1, ammo: 6, move: 'throw' },
  { id: 'scone', icon: '🧁', car: 1, speed: 13, range: 13, every: 0.6, damage: 5, power: 0, ammo: 6, move: 'throw' },
  { id: 'fist', icon: '👊', car: 1, reach: 1.4, arc: 0.9, every: 0.45, damage: 8, power: 0.5 },
  { id: 'hammer', icon: '🔨', car: 14, reach: 1.7, arc: 0.9, every: 0.85, damage: 30, power: 2, move: 'smash' },
  { id: 'pan', icon: '🍳', car: 7, reach: 1.7, arc: 1.2, every: 0.7, damage: 20, power: 1, move: 'swipe' },
  { id: 'baguette', icon: '🥖', car: 1, reach: 2.3, arc: 1.3, every: 0.5, damage: 6, power: 0.5, move: 'poke' },
  { id: 'pin', icon: '🥐', car: 9, reach: 1.6, arc: 1, every: 0.6, damage: 18, power: 1, move: 'smash' },
  { id: 'brolly', icon: '☂️', car: 3, reach: 2.4, arc: 0.7, every: 0.55, damage: 12, power: 1, move: 'poke' },
  { id: 'club', icon: '⛳', car: 12, reach: 2.4, arc: 1.2, every: 0.8, damage: 26, power: 2, move: 'swipe' },
  { id: 'racket', icon: '🎾', car: 3, reach: 1.9, arc: 1.4, every: 0.42, damage: 10, power: 0.5, move: 'swipe' },
  { id: 'egg', icon: '🥚', car: 1, speed: 16, range: 17, every: 0.4, damage: 4, power: 0.5, ammo: 12, move: 'throw' },
  { id: 'welly', icon: '🥾', car: 4, speed: 14, range: 14, every: 0.75, damage: 16, power: 1, ammo: 2, move: 'throw' },
  // only out of a friend's car window, and there is always more
  { id: 'apple', icon: '🍎', car: 2, speed: 17, range: 18, every: 0.4, damage: 4, power: 0.5, move: 'throw', fruit: true },
  { id: 'banana', icon: '🍌', car: 1, speed: 15, range: 16, every: 0.4, damage: 3, power: 0.5, move: 'throw', fruit: true },
  { id: 'orange', icon: '🍊', car: 2, speed: 17, range: 18, every: 0.4, damage: 4, power: 0.5, move: 'throw', fruit: true },
];
// bare hands: one after another
const COMBO = ['jab', 'cross', 'hook', 'jab', 'upper', 'kick'];
// how far through each blow it lands, or the thing leaves your hand
const LANDS = { jab: 0.2, cross: 0.24, hook: 0.28, upper: 0.3, kick: 0.27, smash: 0.27, swipe: 0.22, poke: 0.26, throw: 0.22 };
/** The nth blow with a weapon: which move from js/moves.js, and how many seconds it takes. */
export function moveFor(weapon, n) {
  const w = WEAPONS[weapon], move = w.move || COMBO[n % COMBO.length], took = Math.min(0.55, w.every * 0.92);
  return { move, took, lands: took * LANDS[move] };
}
export const WEAPON = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));
/** The order they are listed in when choosing. */
export const ORDER = ['fist', 'bat', 'club', 'hammer', 'pan', 'pin', 'brolly', 'racket', 'baguette', 'ball', 'welly', 'egg', 'scone', 'apple', 'banana', 'orange'].map(id => WEAPON[id]);
const FRUIT = ORDER.filter(i => WEAPONS[i].fruit);
export const HIT_RADIUS = 0.75;

/** The part of a target nearest to a spot: a vehicle is big, everything else is a point. */
export function nearest(t, from) {
  const c = t.car;
  if (!c) return t;
  const cos = Math.cos(c.a), sin = Math.sin(c.a), dx = from.x - c.x, dy = from.y - c.y, l = c.spec.len / 2, w = c.spec.wid / 2;
  const f = Math.max(-l, Math.min(l, dx * cos + dy * sin)), s = Math.max(-w, Math.min(w, -dx * sin + dy * cos));
  return { x: c.x + cos * f - sin * s, y: c.y + sin * f + cos * s };
}

const LUNGE = 5;          // metres a second you step into a blow with

export function createWeapons(game) {
  // have: how many of each you are carrying (Infinity for things you don't use up)
  const state = { choice: WEAPON.fist, ready: 0, used: WEAPON.fist, move: 'jab', swing: 0, took: 1, blow: null, side: 1, blows: 0, landed: false, have: { [WEAPON.fist]: Infinity } };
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

  /** Swing or throw. targets: [{ x, y, lv, animal, ... }]. The blow lands a moment later, in step(). exact: straight at `towards`. */
  function attack(from, towards, targets, exact = false) {
    if (state.ready > 0) return null;
    const w = WEAPONS[state.choice];
    state.ready = w.every;
    const level = targets.filter(t => (t.lv || 0) === (from.lv || 0));
    const used = state.choice;
    const a = exact ? towards : aim(from, towards ?? from.a, level, w.reach ? w.reach + 1 : w.range);
    from.a = a;
    const m = moveFor(used, state.blows);
    Object.assign(state, { used, move: m.move, swing: m.took, took: m.took, side: -state.side, blows: state.blows + 1, landed: false });
    if (w.reach) {
      state.blow = { left: m.lands, a, used };
      if (from.vx !== undefined) { from.vx += Math.cos(a) * LUNGE; from.vy += Math.sin(a) * LUNGE; }
      return { weapon: state.choice, x: from.x, y: from.y, a };
    }
    if (--state.have[used] <= 0) {
      delete state.have[used];
      state.choice = WEAPON.fist;
    }
    if (w.fruit) state.choice = FRUIT[(FRUIT.indexOf(used) + 1) % FRUIT.length];      // whatever is next in the bag
    const shot = { weapon: used, x: from.x, y: from.y, px: from.x, py: from.y, a, left: w.range, lv: from.lv || 0, mine: true, wait: m.lands,
      dx: game.ride?.vx || 0, dy: game.ride?.vy || 0 };      // out of a car window, it keeps the car's speed
    shots.push(shot);
    return { weapon: shot.weapon, x: shot.x, y: shot.y, a };
  }

  /** Somebody else's throw, just to be seen. */
  function show(s) {
    const w = WEAPONS[s.weapon];
    if (w?.speed) shots.push({ ...s, px: s.x, py: s.y, left: w.range, lv: 0, mine: false, wait: moveFor(s.weapon, 0).lands });
  }

  function land(s) {
    if (WEAPONS[s.weapon].id === 'scone') {
      crumbs.push({ x: s.x, y: s.y, age: 0 });
      if (crumbs.length > 12) crumbs.shift();
    }
  }

  /** The fist, or whatever it is, gets there. */
  function strike(from, targets, hit) {
    const { a, used } = state.blow, w = WEAPONS[used];
    state.blow = null;
    for (const t of targets) {
      if ((t.lv || 0) !== (from.lv || 0)) continue;
      const at = nearest(t, from), d = Math.hypot(at.x - from.x, at.y - from.y);
      if (d < w.reach && Math.abs(wrap(angleTo(from, at) - a)) < w.arc) { state.landed = true; hit(t, used, a); }
    }
  }

  /** from: you, or nobody if you are in a car or out cold, and then the blow comes to nothing. */
  function step(dt, targets, hit, from) {
    state.ready -= dt; state.swing -= dt;
    if (state.blow && !from) state.blow = null;
    if (state.blow && (state.blow.left -= dt) <= 0) strike(from, targets, hit);
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i], w = WEAPONS[s.weapon];
      s.px = s.x; s.py = s.y;
      s.x += (s.dx || 0) * dt; s.y += (s.dy || 0) * dt;
      if ((s.wait -= dt) > 0) continue;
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

  /** A bag of fruit on your knee for as long as you ride in somebody's car. */
  function passenger(riding) {
    if (riding === !!state.have[FRUIT[0]]) return;
    for (const i of FRUIT) if (riding) state.have[i] = Infinity; else delete state.have[i];
    if (riding && state.choice === WEAPON.fist) state.choice = FRUIT[0];
    if (!riding && WEAPONS[state.choice].fruit) state.choice = WEAPON.fist;
  }

  /** Back to bare hands. */
  function empty() {
    state.have = { [WEAPON.fist]: Infinity };
    state.choice = WEAPON.fist;
  }

  return { state, shots, crumbs, attack, show, step, carried, select, give, empty, passenger,
    next: () => { const list = carried(); state.choice = list[(list.indexOf(state.choice) + 1) % list.length]; },
    eat(c) { const i = crumbs.indexOf(c); if (i >= 0) crumbs.splice(i, 1); } };
}
