// Turns the map data into the things game rules need: what you can bump into, the roads,
// the two road levels, street names and the edges of the map. No drawing here.
import { raiseRows, onPlatform } from './newtown.js';
import { TREES, SORTS, WEST, NORTH } from './treedata.js';
import { ROOM } from './treeroom.js';
import { KINDS, likely } from './treekinds.js';
import { areaKind } from './buildingstyle.js';
import { addPlots, inFront, gardenTrees } from './gardens.js';
import { namePlates } from './nameplates.js';
import { Grid, rng, SEED, inPoly, nearSeg, clamp } from './util.js';

export const DRIVE = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'track', 'living_street']);
export const MAIN = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
export const PAVEMENT = 2.2;          // width of pavement beside a road
const HARD_AREAS = new Set(['park_lot', 'paved', 'bays', 'yard', 'dirt', 'com']);
export const SAPLING = 0.3;           // trunks thinner than this snap
// share of spots along each kind of road that have a tree
const VERGES = { residential: 0.88, unclassified: 0.92, tertiary: 0.88, secondary: 0.85, primary: 0.8, trunk: 0.85, service: 0.2 };
const VERGE_TOWN = 0.12;               // the Old and New Towns' shopping streets have few
const VERGE_GAP = 4.6;                 // metres between them: a car has to pick its way through
// no trees here, whatever the photographs say
const BARE = ['pitch', 'sport', 'park_lot', 'bays', 'paved', 'yard', 'com', 'water', 'pool'];

/** afresh: work out where there is room for trees, rather than use the answers in treeroom.js. */
export function createWorld(map, afresh = false) {
  const world = {
    map,
    solids: new Grid(16),      // wall segments, hedge sections, tree trunks
    roads: new Grid(32),       // drivable road segments
    decks: new Grid(32),       // bridge deck segments
    buildingGrid: new Grid(32),
    hardGrid: new Grid(32),
    bound: map.bound,
    trees: [],
    broken: new Set(),
  };
  raiseRows(map);
  addRoads(world);
  addBuildings(world);
  addBoundary(world);
  addDecks(world);
  addBarriers(world);
  world.plates = namePlates(world);
  world.fences = 0;
  addPlots(world);
  world.room = addTrees(world, !afresh);
  for (const a of map.areas) if (HARD_AREAS.has(a.k)) addPoly(world.hardGrid, a.p, a);
  buildGraph(world);
  return world;
}

function box(p) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
  }
  return [x0, y0, x1, y1];
}
const addPoly = (grid, p, item) => grid.add(item, ...box(p));

export function segment(world, s) {
  const dx = s.bx - s.ax, dy = s.by - s.ay, len = Math.hypot(dx, dy) || 1;
  s.len = len;
  if (s.nx === undefined) { s.nx = dy / len; s.ny = -dx / len; }
  world.solids.add(s, Math.min(s.ax, s.bx), Math.min(s.ay, s.by), Math.max(s.ax, s.bx), Math.max(s.ay, s.by));
  return s;
}

function addRoads(world) {
  for (const e of world.map.edges) {
    if (!DRIVE.has(e.t)) continue;
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const s = { ax: e.p[i], ay: e.p[i + 1], bx: e.p[i + 2], by: e.p[i + 3], w: e.w, e, lv: e.l || 0 };
      const m = e.w / 2 + PAVEMENT;
      world.roads.add(s, Math.min(s.ax, s.bx) - m, Math.min(s.ay, s.by) - m, Math.max(s.ax, s.bx) + m, Math.max(s.ay, s.by) + m);
    }
  }
}

// Buildings wound so that the outward normal of each wall is known: the car is only ever pushed out.
function addBuildings(world) {
  world.map.buildings.forEach((b, id) => {
    if (b.k === 'o') return;                      // open roofs and shelters
    addPoly(world.buildingGrid, b.p, b);
    let area = 0;
    for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) area += b.p[j] * b.p[i + 1] - b.p[i] * b.p[j + 1];
    const out = area > 0 ? 1 : -1;
    for (let i = 0, j = b.p.length - 2; i < b.p.length; j = i, i += 2) {
      const ax = b.p[j], ay = b.p[j + 1], bx = b.p[i], by = b.p[i + 1], len = Math.hypot(bx - ax, by - ay);
      if (len < 0.05) continue;
      segment(world, { kind: 'wall', ax, ay, bx, by, nx: out * (by - ay) / len, ny: -out * (bx - ax) / len, oneSided: true, lv: 0, id });
    }
  });
}

function addBoundary(world) {
  const p = world.bound;
  let area = 0;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1];
  const inward = area > 0 ? -1 : 1;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const ax = p[j], ay = p[j + 1], bx = p[i], by = p[i + 1], len = Math.hypot(bx - ax, by - ay);
    // lv null: the edge of the world blocks both levels
    segment(world, { kind: 'edge', ax, ay, bx, by, nx: inward * (by - ay) / len, ny: -inward * (bx - ax) / len, oneSided: true, lv: null });
  }
}

function addDecks(world) {
  const list = [];
  for (const e of world.map.edges) {
    if (!e.l) continue;
    const half = e.w / 2 + 0.8;
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const s = { ax: e.p[i], ay: e.p[i + 1], bx: e.p[i + 2], by: e.p[i + 3], half, e };
      list.push(s);
      world.decks.add(s, Math.min(s.ax, s.bx) - half, Math.min(s.ay, s.by) - half, Math.max(s.ax, s.bx) + half, Math.max(s.ay, s.by) + half);
    }
  }
  // parapets down both sides, leaving gaps where another deck joins
  for (const s of list) {
    const len = Math.hypot(s.bx - s.ax, s.by - s.ay);
    if (len < 0.2) continue;
    const nx = (s.by - s.ay) / len, ny = -(s.bx - s.ax) / len;
    for (const side of [1, -1]) {
      const ox = nx * side * s.half, oy = ny * side * s.half, n = Math.max(1, Math.ceil(len / 3));
      for (let k = 0; k < n; k++) {
        const ax = s.ax + ox + (s.bx - s.ax) * k / n, ay = s.ay + oy + (s.by - s.ay) * k / n;
        const bx = s.ax + ox + (s.bx - s.ax) * (k + 1) / n, by = s.ay + oy + (s.by - s.ay) * (k + 1) / n;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        const joins = list.some(o => o !== s && o.e !== s.e && nearSeg(mx, my, o.ax, o.ay, o.bx, o.by).d < o.half - 0.3);
        if (!joins) segment(world, { kind: 'wall', ax, ay, bx, by, lv: 1 });
      }
    }
  }
}

/** The deck segment under a point, or null. */
export function deckAt(world, x, y, margin = 0) {
  for (const s of world.decks.near(x, y, 1)) {
    if (nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < s.half + margin) return s;
  }
  return null;
}

/**
 * Which level something is on. You climb onto a deck only from one of its ends, heading along it,
 * so passing underneath never lifts you up.
 */
export function levelFor(world, lv, x, y, heading, isCar) {
  if (lv === 1) return deckAt(world, x, y, 0.5) ? 1 : 0;
  for (const s of world.decks.near(x, y, 1)) {
    if (isCar && !DRIVE.has(s.e.t)) continue;
    const p = s.e.p, n = p.length;
    for (const [ex, ey, fx, fy] of [[p[0], p[1], p[2], p[3]], [p[n - 2], p[n - 1], p[n - 4], p[n - 3]]]) {
      const len = Math.hypot(fx - ex, fy - ey) || 1, ux = (fx - ex) / len, uy = (fy - ey) / len;
      const along = (x - ex) * ux + (y - ey) * uy, across = Math.abs((x - ex) * uy - (y - ey) * ux);
      if (along > -1 && along < 3 && across < s.half && Math.abs(Math.cos(heading) * ux + Math.sin(heading) * uy) > 0.6) return 1;
    }
  }
  return 0;
}

// Hedges and fences break section by section; walls do not.
function addBarriers(world) {
  let section = 0;
  for (const l of world.map.lines) {
    const kind = { h: 'hedge', f: 'fence', w: 'wall' }[l.k];
    if (!kind) continue;
    for (let i = 0; i + 3 < l.p.length; i += 2) {
      const x0 = l.p[i], y0 = l.p[i + 1], x1 = l.p[i + 2], y1 = l.p[i + 3];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
      for (let k = 0; k < n; k++) {
        const ax = x0 + (x1 - x0) * k / n, ay = y0 + (y1 - y0) * k / n;
        const bx = x0 + (x1 - x0) * (k + 1) / n, by = y0 + (y1 - y0) * (k + 1) / n;
        if (roadAt(world, (ax + bx) / 2, (ay + by) / 2, 0, 0.6)) continue;     // a gate or a gap
        segment(world, { kind, ax, ay, bx, by, lv: 0, id: kind === 'wall' ? undefined : 'b' + section++ });
      }
    }
  }
}

/** The drivable road segment under a point (within its half width plus margin), or null. */
export function roadAt(world, x, y, lv = 0, margin = 0) {
  let best = null, bestD = Infinity;
  for (const s of world.roads.near(x, y, 1)) {
    if (s.lv !== lv) continue;
    const d = nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d - s.w / 2;
    if (d <= margin && d < bestD) { best = s; bestD = d; }
  }
  return best;
}

/** Metres to the edge of the nearest road at ground level, as far as roadAt looks; less than 0 on one. */
function roadGap(world, x, y) {
  let gap = Infinity;
  for (const s of world.roads.near(x, y, 1)) if (!s.lv) gap = Math.min(gap, nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d - s.w / 2);
  return gap;
}

/** 'road', 'pave' or 'grass'. */
export function surfaceAt(world, x, y, lv = 0) {
  if (lv === 1 || roadAt(world, x, y, 0, 0)) return 'road';
  if (roadAt(world, x, y, 0, PAVEMENT)) return 'pave';
  for (const a of world.hardGrid.near(x, y, 0)) if (inPoly(a.p, x, y)) return 'road';
  return 'grass';
}

export function buildingAt(world, x, y) {
  for (const b of world.buildingGrid.near(x, y, 0)) if (inPoly(b.p, x, y)) return b;
  return null;
}

export const insideMap = (world, x, y) => inPoly(world.bound, x, y);

/** Name of the street you are on or beside, or ''. */
export function streetAt(world, x, y, lv = 0) {
  let name = '', best = 25;
  for (const s of world.roads.near(x, y, 24)) {
    if (!s.e.n) continue;
    const d = nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d + (s.lv === lv ? 0 : 6);
    if (d < best) { best = d; name = s.e.n; }
  }
  return name;
}

/** Tells one map from another, so that answers for one are never used for another. */
export const mapMark = map => [map.edges, map.buildings, map.points, map.lines].map(l => l?.length || 0).join('.');
const THIN = 0.4;      // metres taken off a crown at a time, until it clears the road

// Beaconsfield's own trees, where satellite photographs show them (tools/build_trees.py), and
// more along the verges from the shared seed, so that every player sees the same ones.
function addTrees(world, treesKnown) {
  const random = rng(SEED), pick = rng(SEED + 21), bare = new Grid(32), paths = new Grid(16), near = new Grid(8);
  for (const a of world.map.areas) if (BARE.includes(a.k)) addPoly(bare, a.p, a);
  // room to walk, and for trains
  for (const [list, gap] of [[world.map.edges.filter(e => !DRIVE.has(e.t)), 1.2], [world.map.rails, 3]]) {
    for (const e of list) for (let i = 0; i + 3 < e.p.length; i += 2) {
      const s = { ax: e.p[i], ay: e.p[i + 1], bx: e.p[i + 2], by: e.p[i + 3], gap: (e.w || 2) / 2 + gap };
      paths.add(s, Math.min(s.ax, s.bx) - s.gap, Math.min(s.ay, s.by) - s.gap, Math.max(s.ax, s.bx) + s.gap, Math.max(s.ay, s.by) + s.gap);
    }
  }
  /** Metres of branch either side if there is room for one here, or 0. */
  const room = (x, y, r, sure) => {
    if (world.plates.some(p => Math.abs(p.x - x) < 3.5 && Math.abs(p.y - y) < 3.5)) return 0;
    let road = null;
    for (const s of world.solids.near(x, y, 1)) if (s.id?.[0] === 'g' && nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < 1) return 0;
    if (!sure) {
      if (!insideMap(world, x, y)) return 0;
      road = roadGap(world, x, y);
      if (road <= PAVEMENT + 1) return 0;
      for (const s of paths.near(x, y, 0)) if (nearSeg(x, y, s.ax, s.ay, s.bx, s.by).d < s.gap) return 0;
      for (const a of bare.near(x, y, 0)) if (inPoly(a.p, x, y)) return 0;
      for (const t of near.near(x, y, 1.4)) if (Math.hypot(t.x - x, t.y - y) < 1.4) return 0;
      // branches reach over the pavement but leave the road in the light
      while (r > 1.6 && road <= r - 0.8) r -= THIN;
    }
    if ((road ?? roadGap(world, x, y)) <= 0.5 || deckAt(world, x, y, 3)) return 0;
    for (const b of world.buildingGrid.near(x, y, 3)) {
      if (inPoly(b.p, x, y) || inPoly(b.p, x + 2, y) || inPoly(b.p, x - 2, y) || inPoly(b.p, x, y + 2) || inPoly(b.p, x, y - 2)) return 0;
    }
    if (onPlatform(world.map, x, y)) return 0;
    if (inFront(world, x, y)) return 0;      // last: it takes the longest to tell
    return r;
  };
  // Working that out for every tree takes a phone seconds, and the answer never changes, so it comes
  // with the game (treeroom.js): a character for each, 0 for no room, else 1 more than how often it was thinned.
  const known = treesKnown && ROOM.of === mapMark(world.map) ? ROOM.for : null, found = [];
  let asked = 0;
  /** Whether there was room for it. what: a place in KINDS; tall: metres. */
  const place = (x, y, wide, sure, what = likely('garden', pick()), tall = 1.5 + wide * 2.2) => {
    let r = wide;
    if (known) {
      const k = known.charCodeAt(asked++) - 48;
      if (!k) return false;
      for (let n = 1; n < k; n++) r -= THIN;
    } else {
      r = room(x, y, wide, sure);
      found.push(String.fromCharCode(48 + (r ? 1 + Math.round((wide - r) / THIN) : 0)));
      if (!r) return false;
    }
    const trunk = r < 1.7 ? 0.2 : 0.35 + (r - 1.7) * 0.12;
    const tree = { kind: 'tree', x, y, r: trunk, crown: r * KINDS[what].slim, tall: Math.max(tall, r * 1.5), what, lv: 0, id: 't' + world.trees.length };
    world.trees.push(tree);
    near.add(tree, x, y, x, y);
    world.solids.add(tree, x - trunk, y - trunk, x + trunk, y + trunk);
    return true;
  };
  for (const [k, x, y] of world.map.points) if (k === 't') place(x, y, 2.8, true);
  for (const l of world.map.lines) {
    if (l.k !== 't') continue;
    for (let i = 0; i + 3 < l.p.length; i += 2) {
      const len = Math.hypot(l.p[i + 2] - l.p[i], l.p[i + 3] - l.p[i + 1]);
      for (let d = 0; d < len; d += 7) place(l.p[i] + (l.p[i + 2] - l.p[i]) * d / len, l.p[i + 1] + (l.p[i + 3] - l.p[i + 1]) * d / len, 2 + random(), false);
    }
  }
  const bytes = Uint8Array.from(atob(TREES), c => c.charCodeAt(0)), packed = new Uint32Array(bytes.buffer);
  const sorts = Uint8Array.from(atob(SORTS), c => c.charCodeAt(0));
  packed.forEach((t, i) => place(WEST + (t >>> 18) / 4, NORTH + (t >>> 4 & 0x3fff) / 4, 2 + (t & 15) / 3.7, false, sorts[i] & 7, sorts[i] >> 3));
  for (const [x, y, r] of gardenTrees(world)) place(x, y, r, false);
  // Verge trees, where there are no houses for them to stand in front of.
  const verge = rng(SEED + 9);
  for (const e of world.map.edges) {
    if (!VERGES[e.t] || e.l || e.d) continue;
    let next = 3;                   // carried round bends, which are made of short pieces
    for (let i = 0; i + 3 < e.p.length; i += 2) {
      const ax = e.p[i], ay = e.p[i + 1], dx = e.p[i + 2] - ax, dy = e.p[i + 3] - ay, len = Math.hypot(dx, dy) || 1;
      let d = next;
      for (; d < len; d += VERGE_GAP) {
        for (const side of [1, -1]) {
          const kind = areaKind(ax + dx * d / len, ay + dy * d / len);
          if (verge() > VERGES[e.t] * (kind === 'old' || kind === 'new' ? VERGE_TOWN : 1)) continue;
          const r = 1.9 + verge() * 1.5, back = verge() * 1.6, what = likely(kind === 'old' || kind === 'new' ? 'town' : 'verge', pick());
          // as near the road as there is room for one
          for (const more of [0, 1.7, 3.4, 5.1]) {
            const off = side * (e.w / 2 + PAVEMENT + 1.2 + back + more);
            if (place(ax + dx * d / len - dy / len * off, ay + dy * d / len + dx / len * off, r, false, what)) break;
          }
        }
      }
      next = d - len;
    }
  }
  return found.join('');
}

// ---------------------------------------------------------------- road network and routes
function buildGraph(world) {
  const out = world.map.nodes.map(() => []), walks = world.map.nodes.map(() => []), back = world.map.nodes.map(() => []);
  for (const e of world.map.edges) {
    if (!DRIVE.has(e.t)) continue;
    let len = 0;
    for (let i = 0; i + 3 < e.p.length; i += 2) len += Math.hypot(e.p[i + 2] - e.p[i], e.p[i + 3] - e.p[i + 1]);
    const link = { e, len };
    out[e.a].push({ ...link, to: e.b, forward: true }); back[e.b].push(e.a);
    walks[e.a].push({ ...link, to: e.b, forward: true }); walks[e.b].push({ ...link, to: e.a, forward: false });
    if (!e.o) { out[e.b].push({ ...link, to: e.a, forward: false }); back[e.a].push(e.b); }
  }
  world.graph = out;
  world.walks = walks;      // the same on foot, when one-way streets don't matter
  // the biggest set of nodes that can all reach each other
  const flood = (start, next) => {
    const seen = new Set([start]), todo = [start];
    while (todo.length) for (const n of next(todo.pop())) if (!seen.has(n)) { seen.add(n); todo.push(n); }
    return seen;
  };
  let best = new Set();
  const done = new Set();
  for (let n = 0; n < out.length && best.size < out.length / 2; n++) {
    if (done.has(n) || !out[n].length) continue;
    const a = flood(n, i => out[i].map(l => l.to)), b = flood(n, i => back[i]);
    const both = new Set([...a].filter(i => b.has(i)));
    both.forEach(i => done.add(i));
    if (both.size > best.size) best = both;
  }
  world.connected = best;
}

/** Shortest drive between two road nodes, as a flat point list, or null. */
export function route(world, from, to, foot = false) {
  const nodes = world.map.nodes, dist = new Map([[from, 0]]), came = new Map(), open = [[0, from]];
  const h = n => Math.hypot(nodes[n][0] - nodes[to][0], nodes[n][1] - nodes[to][1]);
  while (open.length) {
    let k = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i;
    const [, n] = open.splice(k, 1)[0];
    if (n === to) break;
    for (const l of foot ? world.walks[n] : world.graph[n]) {
      const cost = dist.get(n) + l.len * (l.e.d || l.e.t === 'service' || l.e.t === 'track' ? 4 : 1);
      if (cost < (dist.get(l.to) ?? Infinity)) { dist.set(l.to, cost); came.set(l.to, [n, l]); open.push([cost + h(l.to), l.to]); }
    }
  }
  if (!came.has(to)) return from === to ? [...nodes[from]] : null;
  const legs = [];
  for (let n = to; n !== from; n = came.get(n)[0]) legs.push(came.get(n)[1]);
  const path = [...nodes[from]];
  for (const l of legs.reverse()) {
    const p = l.e.p, pts = [];
    for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
    if (!l.forward) pts.reverse();
    for (const q of pts.slice(1)) path.push(...q);
  }
  return path;
}

export const clampToMap = (world, x, y) => {
  const [x0, y0, x1, y1] = box(world.bound);
  return [clamp(x, x0, x1), clamp(y, y0, y1)];
};

/** A spot three metres out from whichever wall of a building is nearest a road, or null. */
export function doorstep(world, p) {
  let door = null, least = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const x = (p[i] + p[j]) / 2, y = (p[i + 1] + p[j + 1]) / 2;
    if (Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) < 3) continue;
    for (const s of world.roads.near(x, y, 20)) {
      const n = nearSeg(x, y, s.ax, s.ay, s.bx, s.by);
      if (s.lv || n.d <= 3 || n.d >= least) continue;
      const at = { x: x + (n.x - x) / n.d * 3, y: y + (n.y - y) / n.d * 3 };
      if (!buildingAt(world, at.x, at.y)) { least = n.d; door = at; }
    }
  }
  return door;
}
