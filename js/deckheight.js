// How high a bridge is at each point: it climbs from the road at each end, so that nothing jumps
// up on to it. Only for show: the rules just know "on the bridge" and "not". No drawing here.
import { nearSeg, clamp } from './util.js';

export const DECK_Y = 3.9;      // high enough for a train underneath
const RAMP = 18;                // metres to climb it
const smooth = t => t * t * (3 - 2 * t);

let decks = null;

/** Works out, for each piece of deck, how far each end is from solid ground. */
export function surveyDecks(world) {
  const edges = world.map.edges.filter(e => e.l), ground = new Set(), far = new Map();
  for (const e of world.map.edges) if (!e.l) { ground.add(e.a); ground.add(e.b); }
  const count = new Map(), length = new Map();
  for (const e of edges) {
    for (const n of [e.a, e.b]) count.set(n, (count.get(n) || 0) + 1);
    let d = 0;
    for (let i = 2; i < e.p.length; i += 2) d += Math.hypot(e.p[i] - e.p[i - 2], e.p[i + 1] - e.p[i - 1]);
    length.set(e, d);
  }
  for (const [n, c] of count) far.set(n, c === 1 || ground.has(n) ? 0 : Infinity);
  for (let k = 0; k < edges.length; k++) for (const e of edges) {
    far.set(e.a, Math.min(far.get(e.a), far.get(e.b) + length.get(e)));
    far.set(e.b, Math.min(far.get(e.b), far.get(e.a) + length.get(e)));
  }
  decks = { world, length, far };
}

/** Height of one deck at a point on or beside it. */
export function deckHeight(e, x, y) {
  let least = Infinity, along = 0, gone = 0;
  for (let i = 0; i + 3 < e.p.length; i += 2) {
    const n = nearSeg(x, y, e.p[i], e.p[i + 1], e.p[i + 2], e.p[i + 3]), len = Math.hypot(e.p[i + 2] - e.p[i], e.p[i + 3] - e.p[i + 1]);
    if (n.d < least) { least = n.d; along = gone + n.t * len; }
    gone += len;
  }
  const d = Math.min(along + decks.far.get(e.a), gone - along + decks.far.get(e.b));
  return DECK_Y * smooth(clamp(d / RAMP, 0, 1));
}

/** Height of whatever is at x, y on level lv. */
export function heightAt(x, y, lv) {
  if (!(lv > 0) || !decks) return 0;
  let best = null, least = Infinity;
  for (const s of decks.world.decks.near(x, y, 2)) {
    const d = nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d;
    if (d < least) { least = d; best = s.e; }
  }
  return best ? deckHeight(best, x, y) + 0.05 : 0;
}

/** Nose up (radians) for something facing a. */
export function slopeAt(x, y, a, lv) {
  if (!(lv > 0)) return 0;
  const c = Math.cos(a) * 1.5, s = Math.sin(a) * 1.5;
  return Math.atan2(heightAt(x + c, y + s, lv) - heightAt(x - c, y - s, lv), 3);
}
