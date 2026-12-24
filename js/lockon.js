// Who your blows and throws are meant for. Somebody near is locked on to by itself, whoever is
// going for you first; tap anybody else to change it. No drawing here.
import { wrap } from './util.js';
import { FIGHT } from './reactions.js';

export const LOCK = {
  near: 10,            // metres within which somebody is picked for you
  far: 22,             // how far a pick of your own lasts
  behind: 1.4,         // metres each radian off to one side counts for
  foe: 6,              // metres nearer that somebody going for you counts as
  keep: 1.5,           // how much better another must be before it moves by itself
  swipe: 2,            // metres beyond a weapon's reach at which you still turn to them
};

/** Who a target is, however often the list is made again. */
export const keyOf = t => (t.folk ? 'w' + t.folk.slot : t.player ? 'p' + t.player.id : t.foot ? `f${t.theirs?.id ?? ''}:${t.foot.id}` : null);

const speedOf = t => {
  const o = t.player ? t.player.person : t.folk || t.foot;
  if (o.vx !== undefined) return { x: o.vx, y: o.vy };
  const v = o.speed || 0;
  return { x: Math.cos(o.a || 0) * v, y: Math.sin(o.a || 0) * v };
};

export function createLock() {
  const state = { at: null, chosen: false };
  let key = null;

  /** you: { x, y, a, lv, id }. rules: { law: whether the police are fair game, hidden(player) }. */
  function step(you, targets, rules = {}) {
    if (!you) return drop();
    const far = t => Math.hypot(t.x - you.x, t.y - you.y);
    const score = t => far(t) + Math.abs(wrap(Math.atan2(t.y - you.y, t.x - you.x) - you.a)) * LOCK.behind
      - (t.folk?.state === FIGHT && t.folk.target === you.id ? LOCK.foe : 0);
    const list = targets.filter(t => keyOf(t) && (t.lv || 0) === (you.lv || 0) && !(t.player && rules.hidden?.(t.player)));
    let now = key && list.find(t => keyOf(t) === key);
    if (now && far(now) > (state.chosen ? LOCK.far : LOCK.near * 1.2)) now = null;
    if (!now) state.chosen = false;
    if (!state.chosen) {
      let best = null, least = now ? score(now) - LOCK.keep : Infinity;
      for (const t of list) {
        // wardens, officers and crews only once they are after you: never by accident
        if (far(t) > LOCK.near || (t.foot && !(rules.law && ['warden', 'officer', 'watch', 'police'].includes(t.foot.kind)))) continue;
        const s = score(t);
        if (s < least) { least = s; best = t; }
      }
      now = best || now;
    }
    state.at = now || null;
    key = now ? keyOf(now) : null;
  }
  function drop() { state.at = null; state.chosen = false; key = null; }

  /** You tapped this one. */
  function choose(t) {
    if (!t || !keyOf(t)) return;
    state.at = t; key = keyOf(t); state.chosen = true;
  }

  /** The next one round, for a key or a button: whoever is going for you first, then everybody else. */
  function next(you, targets) {
    const foe = t => +(t.folk?.state === FIGHT && t.folk.target === you.id);
    const list = targets.filter(t => keyOf(t) && (t.lv || 0) === (you.lv || 0) && Math.hypot(t.x - you.x, t.y - you.y) < LOCK.far)
      .sort((a, b) => foe(b) - foe(a) || Math.atan2(a.y - you.y, a.x - you.x) - Math.atan2(b.y - you.y, b.x - you.x));
    if (list.length) choose(list[(list.findIndex(t => keyOf(t) === key) + 1) % list.length]);
  }

  /** Whether there is anybody else to change to. */
  const others = (you, targets) => !!state.at && targets.some(t => keyOf(t) && keyOf(t) !== key && (t.lv || 0) === (you.lv || 0) && Math.hypot(t.x - you.x, t.y - you.y) < LOCK.far);

  /** Which way to swing or throw from here to get them, or null if they are out of it. */
  function aim(from, w) {
    const t = state.at;
    if (!t) return null;
    const d = Math.hypot(t.x - from.x, t.y - from.y);
    if (d > (w.reach ? w.reach + LOCK.swipe : w.range)) return null;
    // throw to where they will be
    const v = w.speed ? speedOf(t) : { x: 0, y: 0 }, lead = w.speed ? d / w.speed + 0.1 : 0;
    return Math.atan2(t.y + v.y * lead - from.y, t.x + v.x * lead - from.x);
  }
  return { state, step, choose, next, others, aim, drop };
}
