// Puts the fixed town together in square tiles, so that only what is on screen gets drawn.
// The plain town is built once; close-up detail is made for the tiles near you as you go.
import * as THREE from '../lib/three.module.min.js';
import { nearSeg } from './util.js';
import { DRIVE } from './world.js';
import { DECK_Y, surveyDecks, deckHeight } from './deckheight.js';
import { TILE, Tiles, list, quad, ribbon, dashes, block, fill, geometry } from './mesh.js';
import { sunlit, CASTS } from './sunlight.js';
import { addTerrain } from './terrain.js';
import { L, COLOURS, groundBase, groundIndex, groundDetail } from './ground.js';
import { building } from './buildings.js';
import { addLandmarks } from './landmarks.js';
import { addBarriers } from './plants.js';
import { addTrees } from './trees.js';

export { TILE };
const DETAIL_NEAR = 110, DETAIL_FAR = 190;
// which detail lists go at which level: "trim" lasts longer than "fine"
const TRIM = ['drive', 'kerb', 'apron', 'paint', 'trim'], FINE = ['tuft', 'slab', 'fine'];

// how far from the start the town is built before you play, and how near it must never be missing
// (metres); milliseconds of building in each frame, playing and not
const RISE = { first: 330, must: 130, play: 4, idle: 20, view: 240 };

/** Metres from x, y to a tile. */
function tileAway(key, x, y) {
  const [i, j] = key.split(',').map(Number);
  return Math.hypot(Math.max(i * TILE - x, 0, x - (i + 1) * TILE), Math.max(j * TILE - y, 0, y - (j + 1) * TILE));
}

export async function buildTown(world, stage, start) {
  const map = world.map;
  await stage('ground');
  surveyDecks(world);
  const tiles = new Tiles(), group = new THREE.Group();
  groundBase(tiles, map);
  addTerrain(group, COLOURS.grass);

  // shadows lie on the ground, cast to the south-east
  for (const b of map.buildings) {
    const d = Math.min(b.h, 10) * 0.45, p = b.p;
    const t = tiles.get(p[0], p[1], L.shadow);
    fill(t, p.map((v, i) => v + d * (i % 2 ? 0.8 : 0.6)), 0, 0x000000);
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      quad(t, [p[j], 0, p[j + 1]], [p[i], 0, p[i + 1]], [p[i] + d * 0.6, 0, p[i + 1] + d * 0.8], [p[j] + d * 0.6, 0, p[j + 1] + d * 0.8], 0x000000);
    }
  }

  addLandmarks(tiles, world);

  // the edges of the world: a crash barrier by the M40, thick hedge elsewhere
  const p = map.bound;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const len = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), south = p[i + 1] > -300 && p[j + 1] > -300;
    for (let d = 0; d < len; d += 6) {
      const k = Math.min(len, d + 6);
      const seg = [p[j] + (p[i] - p[j]) * d / len, p[j + 1] + (p[i + 1] - p[j + 1]) * d / len, p[j] + (p[i] - p[j]) * k / len, p[j + 1] + (p[i + 1] - p[j + 1]) * k / len];
      const t = tiles.get(seg[0], seg[1], L.walls);
      if (south) {
        ribbon(tiles.get(seg[0], seg[1], L.shadow), seg, 3, 0, 0x000000, 0, false);
        ribbon(t, seg, 0.35, 0.8, d % 12 ? 0xd8dbe0 : 0xd4483c, 0, false);
        quad(t, [seg[0], 0.45, seg[1]], [seg[2], 0.45, seg[3]], [seg[2], 0.8, seg[3]], [seg[0], 0.8, seg[1]], 0xaab0b8);
      } else {
        ribbon(t, seg, 3.4, 1.6, d % 12 ? 0x3f7a3a : 0x478441);
        quad(t, [seg[0], 0, seg[1]], [seg[2], 0, seg[3]], [seg[2], 1.6, seg[3]], [seg[0], 1.6, seg[1]], 0x2f5c2d);
      }
    }
  }

  // closed roads: a striped barrier in front of the edge
  for (const [x, z, a, w] of map.closures) {
    const t = tiles.get(x, z, L.walls), cx = x - Math.cos(a) * 1.8, cz = z - Math.sin(a) * 1.8, n = Math.ceil(w / 0.9);
    for (let k = 0; k < n; k++) {
      const o = (k + 0.5) / n * w - w / 2;
      block(t, cx - Math.sin(a) * o, 0.5, cz + Math.cos(a) * o, 0.85, 0.7, 0.85, k % 2 ? 0xf4f4f0 : 0xe0453a);
    }
  }

  const flatMat = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false }), true);
  const shadowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.18, blending: THREE.CustomBlending });
  const solidMat = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
  const meshOf = t => {
    const ground = t.layer < L.walls;
    const mesh = new THREE.Mesh(geometry(t, ground), t.layer === L.shadow ? shadowMat : ground ? flatMat : solidMat);
    mesh.renderOrder = ground ? t.layer - 20 : 0;
    mesh.matrixAutoUpdate = false;
    if (t.layer === L.walls) mesh.layers.enable(CASTS.still);
    return mesh;
  };
  const shadows = [], windows = [];
  const add = t => {
    const mesh = meshOf(t);
    if (t.layer === L.shadow) shadows.push(mesh);
    if (t.layer === L.windows) windows.push(mesh);
    group.add(mesh);
  };
  // the far side of town can wait
  const later = new Map();      // tile -> lists
  for (const [k, t] of tiles.tiles) {
    if (!t.pos.length) continue;
    const key = k.slice(0, k.lastIndexOf(','));
    if (tileAway(key, start.x, start.y) < RISE.first) add(t);
    else if (later.has(key)) later.get(key).push(t);
    else later.set(key, [t]);
  }

  const breakables = new Map();      // id -> { mesh, index, matrix }
  await stage('trees', { n: world.trees.length });
  const trees = addTrees(world, group, breakables);
  addBarriers(world, group, breakables);
  const decks = addDecks(map, group);
  const rising = createRising(map, later, add);
  let shown = performance.now();
  const count = () => ({ n: map.buildings.length, done: rising.done });
  await stage('buildings', count());
  // enough to begin with: the rest go up while you are on the title screen, or on your way
  while (rising.work(start.x, start.y, 120, RISE.first)) if (performance.now() > shown + 120) { await stage('buildings', count()); shown = performance.now(); }
  const detail = createDetail(world, group, meshOf);
  return { group, breakables, trees, shadows, windows, decks, detail, rising };
}

/** The buildings and distant ground, put up a tile at a time: the nearest first, and a little in each frame. later: tile -> lists ready to draw. */
function createRising(map, later, add) {
  const waiting = new Map();      // tile -> the buildings in it
  map.buildings.forEach((b, i) => {
    const key = `${Math.floor(b.p[0] / TILE)},${Math.floor(b.p[1] / TILE)}`;
    if (!waiting.has(key)) waiting.set(key, []);
    waiting.get(key).push(i);
  });
  for (const key of later.keys()) if (!waiting.has(key)) waiting.set(key, []);
  let now = null, done = 0, spent = 0;      // now: the tile being built
  function nearest(x, y) {
    let best = null, d = Infinity;
    for (const key of waiting.keys()) { const at = tileAway(key, x, y); if (at < d) { d = at; best = key; } }
    return { key: best, d };
  }
  /** Builds for so many milliseconds, no further off than within. Returns whether there is more to do there. */
  function work(x, y, budget, within = Infinity) {
    const until = performance.now() + budget;
    do {
      if (!now) {
        const { key, d } = nearest(x, y);
        if (!key || d > within) return false;
        now = { key, list: waiting.get(key), next: 0, walls: list(L.walls), windows: list(L.windows), flat: later.get(key) || [] };
        waiting.delete(key);
      }
      while (now.next < now.list.length && performance.now() < until) {
        const i = now.list[now.next++];
        building(now, null, map.buildings[i], i);
        done++;
      }
      if (now.next < now.list.length) return true;
      while (now.flat.length && performance.now() < until) add(now.flat.pop());
      if (now.flat.length) return true;
      for (const t of [now.walls, now.windows]) if (t.pos.length) add(t);
      now = null;
    } while (performance.now() < until);
    return waiting.size > 0;
  }
  return {
    work,
    get done() { return done; },
    get left() { return waiting.size + (now ? 1 : 0); },
    /** Milliseconds it took from the last frame. */
    get spent() { return spent; },
    /** Whether anything was finished by the last prepare(). */
    grown: false,
    /** Once a frame instead of update(), behind the menus: has a place built before it is shown, and then the rest. Returns whether it is. */
    prepare(x, y) {
      const before = waiting.size, from = performance.now(), more = work(x, y, RISE.idle, RISE.view);
      if (!more && (waiting.size || now)) work(x, y, RISE.idle);
      this.grown = waiting.size !== before;
      spent = performance.now() - from;
      return !more;
    },
    /** Once a frame. idle: nobody is playing. Returns whether something new is standing. */
    update(x, y, idle) {
      spent = 0;
      if (!waiting.size && !now) return false;
      const before = waiting.size, from = performance.now();
      // set down somewhere new: there has to be a town there
      if (nearest(x, y).d < RISE.must || (now && tileAway(now.key, x, y) < RISE.must)) while (work(x, y, 50, RISE.must)) { /* until it is all there */ }
      else work(x, y, idle ? RISE.idle : RISE.play);
      spent = performance.now() - from;
      return waiting.size !== before;
    },
  };
}

/** The close-up detail: made a tile at a time as you get near, thrown away once far behind. */
function createDetail(world, group, meshOf) {
  const index = groundIndex(world), made = new Map();
  let level = 2;          // 2: everything, 1: trim only, 0: none
  const show = m => { for (const mesh of m.trim) mesh.visible = level > 0; for (const mesh of m.fine) mesh.visible = level > 1; };

  function make(key) {
    const items = index.get(key), out = {};
    for (const name of [...TRIM, ...FINE]) out[name] = list(L[name]);
    groundDetail(out, world, key, items);
    for (const i of items.buildings) building({ trim: out.trim, fine: out.fine }, world, world.map.buildings[i], i);
    const m = { trim: [], fine: [] };
    for (const [names, into] of [[TRIM, m.trim], [FINE, m.fine]]) {
      for (const name of names) if (out[name].pos.length) into.push(meshOf(out[name]));
    }
    group.add(...m.trim, ...m.fine);
    show(m);
    made.set(key, m);
  }

  const away = tileAway;

  return {
    made,
    setLevel(v) { level = v; for (const m of made.values()) show(m); },
    /** Makes at most one tile a call, the nearest first. */
    update(x, y) {
      for (const [key, m] of made) {
        if (away(key, x, y) < DETAIL_FAR) continue;
        for (const mesh of [...m.trim, ...m.fine]) { group.remove(mesh); mesh.geometry.dispose(); }
        made.delete(key);
      }
      if (!level) return;
      let best = null, bestD = DETAIL_NEAR;
      for (let i = Math.floor((x - DETAIL_NEAR) / TILE); i <= Math.floor((x + DETAIL_NEAR) / TILE); i++) {
        for (let j = Math.floor((y - DETAIL_NEAR) / TILE); j <= Math.floor((y + DETAIL_NEAR) / TILE); j++) {
          const key = `${i},${j}`, d = away(key, x, y);
          if (!made.has(key) && index.has(key) && d < bestD) { best = key; bestD = d; }
        }
      }
      if (best) make(best);
    },
  };
}

/** Bridges, each with its own material so it can fade when you are under it. */
function addDecks(map, group) {
  const list = [];
  /** The same line with a point every couple of metres, so that it can bend up and over. */
  const often = p => {
    const out = [p[0], p[1]];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const n = Math.max(1, Math.ceil(Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) / 2));
      for (let k = 1; k <= n; k++) out.push(p[i] + (p[i + 2] - p[i]) * k / n, p[i + 1] + (p[i + 3] - p[i + 1]) * k / n);
    }
    return out;
  };
  const make = (line, width, road, rail, edge) => {
    const p = edge ? often(line) : line;
    const t = { pos: [], col: [] };
    if (rail) {
      ribbon(t, p, 3.6, DECK_Y, 0x9b8f7e, 0, false);
      dashes(t, p, 2.4, DECK_Y + 0.02, 0x6d5642, 0.3, 0.7);
      for (const side of [0.75, -0.75]) ribbon(t, p, 0.14, DECK_Y + 0.04, 0x4a4a52, side, false);
    } else {
      ribbon(t, p, width + 1.6, DECK_Y - 0.03, 0xc4bfb6, 0, false);
      ribbon(t, p, width, DECK_Y, road ? 0x6a6a74 : 0xd6c6a2, 0, false);
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, az, bx, bz] = p.slice(i, i + 4), len = Math.hypot(bx - ax, bz - az) || 1;
        const nx = -(bz - az) / len, nz = (bx - ax) / len;
        for (const side of [1, -1]) {
          const o = side * (width / 2 + 0.8);
          quad(t, [ax + nx * o, DECK_Y - 0.6, az + nz * o], [bx + nx * o, DECK_Y - 0.6, bz + nz * o], [bx + nx * o, DECK_Y + 0.6, bz + nz * o], [ax + nx * o, DECK_Y + 0.6, az + nz * o], 0xa4604c);
          ribbon(t, [ax, az, bx, bz], 0.45, DECK_Y + 0.6, 0xd9d2c4, o, false);
        }
      }
    }
    if (edge) {
      // built flat, then bent; near the ends the sides go down to the ground
      for (let i = 0; i < t.pos.length; i += 3) {
        const h = deckHeight(edge, t.pos[i], t.pos[i + 2]), low = t.pos[i + 1] < DECK_Y - 0.5;
        t.pos[i + 1] = low && h < 3 ? 0 : Math.max(0.02, t.pos[i + 1] - DECK_Y + h);
      }
    }
    const mesh = new THREE.Mesh(geometry(t), sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true }), true));
    mesh.layers.enable(CASTS.still);
    mesh.renderOrder = 1;
    group.add(mesh);
    list.push({ mesh, p, half: width / 2 + 0.8 });
  };
  for (const e of map.edges) if (e.l) make(e.p, e.w, DRIVE.has(e.t), false, e);
  for (const r of map.rails) if (r.l && !r.u) make(r.p, 3, false, true);
  return list;
}

export function underDeck(deck, x, y) {
  for (let i = 0; i + 3 < deck.p.length; i += 2) {
    if (nearSeg(x, y, deck.p[i], deck.p[i + 1], deck.p[i + 2], deck.p[i + 3]).d < deck.half + 1.5) return true;
  }
  return false;
}
