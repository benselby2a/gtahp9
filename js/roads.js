// The lanes traffic drives along: one for each direction of each road, kept to the left.
import { MAIN } from './world.js';
import { clamp, nearSeg } from './util.js';

const TRAFFIC = new Set([...MAIN, 'unclassified', 'residential', 'living_street']);
const RANK = { trunk: 5, primary: 4, secondary: 3, tertiary: 2 };
const SMOOTH = 2.5;      // metres either side that round off a corner

export function createLanes(world) {
  const nodes = world.map.nodes, links = [], from = new Map(), arms = new Map();
  for (const e of world.map.edges) {
    if (!TRAFFIC.has(e.t) || e.d || !world.connected.has(e.a) || !world.connected.has(e.b)) continue;
    for (const forward of e.o ? [true] : [true, false]) {
      const p = [];
      for (let i = 0; i < e.p.length; i += 2) p.push([e.p[i], e.p[i + 1]]);
      if (!forward) p.reverse();
      const at = [0];
      for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      const link = { i: links.length, e, p, at, len: at[at.length - 1], from: forward ? e.a : e.b, to: forward ? e.b : e.a,
        half: e.w / 2, off: e.o ? 0 : Math.max(e.w / 4, 1.3), main: MAIN.has(e.t), rank: RANK[e.t] || 1, lv: e.l ? 1 : 0, back: null };
      if (link.len < 0.5) continue;
      links.push(link);
      if (!from.has(link.from)) from.set(link.from, []);
      from.get(link.from).push(link);
    }
  }
  for (const l of links) l.back = (from.get(l.to) || []).find(o => o.e === l.e && o.to === l.from) || null;
  for (const e of world.map.edges) {
    if (!TRAFFIC.has(e.t) && e.t !== 'service') continue;
    for (const n of [e.a, e.b]) arms.set(n, (arms.get(n) || 0) + 1);
  }

  // a road that only leads to a dead end is no place for passing traffic
  const dead = new Set();
  for (let again = true; again;) {
    again = false;
    for (const l of links) {
      if (dead.has(l)) continue;
      if (!(from.get(l.to) || []).some(o => o !== l.back && !dead.has(o))) { dead.add(l); again = true; }
    }
  }
  for (const l of links) l.dead = dead.has(l);

  /** The point a distance along a link, on the centre line. */
  function centre(link, s) {
    const { p, at } = link;
    let i = 1;
    while (i < at.length - 1 && at[i] < s) i++;
    const k = clamp((s - at[i - 1]) / ((at[i] - at[i - 1]) || 1), 0, 1);
    return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
  }

  /** As centre(), but running on into the roads before and after. */
  function ahead(link, next, prev, s) {
    if (s > link.len && next) return lane(next, s - link.len);
    if (s < 0 && prev) return lane(prev, prev.len + s);
    return lane(link, s);
  }
  function lane(link, s) {
    const [x, y] = centre(link, s), [ax, ay] = centre(link, s - 0.5), [bx, by] = centre(link, s + 0.5);
    const len = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / len, uy = (by - ay) / len;
    return [x + uy * link.off, y - ux * link.off];
  }

  /** Where the lane is and which way it goes, with the corners rounded: { x, y, a }. */
  function pose(link, next, prev, s) {
    const a = ahead(link, next, prev, s - SMOOTH), b = ahead(link, next, prev, s), c = ahead(link, next, prev, s + SMOOTH);
    return { x: (a[0] + b[0] * 2 + c[0]) / 4, y: (a[1] + b[1] * 2 + c[1]) / 4, a: Math.atan2(c[1] - a[1], c[0] - a[0]) };
  }

  /** Where to go at the end of a link. The same answer for the same number. */
  function nextLink(link, number, want = null) {
    let list = (from.get(link.to) || []).filter(o => o !== link.back);
    if (!list.length) return link.back;
    const open = list.filter(o => !o.dead);
    if (open.length) list = open;
    if (want) { const some = list.filter(want); if (some.length) list = some; }
    const h = Math.imul(number ^ Math.imul(link.i + 1, 2654435761), 1597334677) >>> 0;
    return list[(h >>> 8) % list.length];
  }

  /** How far along a link is nearest to a point. */
  function nearest(link, x, y) {
    let best = 0, bestD = Infinity;
    for (let i = 1; i < link.p.length; i++) {
      const n = nearSeg(x, y, ...link.p[i - 1], ...link.p[i]);
      if (n.d < bestD) { bestD = n.d; best = link.at[i - 1] + (link.at[i] - link.at[i - 1]) * n.t; }
    }
    return best;
  }

  return { links, from, pose, nextLink, nearest, junction: n => (arms.get(n) || 0) > 2, node: n => nodes[n] };
}
