import assert from 'node:assert/strict';
globalThis.window = globalThis;
await import('../map.js');
export const MAP = window.MAP;
export { assert };

const { createGame: start, buildWorld } = await import('../js/game.js');
let town = null;
/** A new game, in a town built once for them all: it takes most of a second, and games only change what is broken. */
export function createGame(map, save) {
  if (map !== MAP) return start(map, save);
  town ||= buildWorld(MAP);
  return start(map, save, { ...town, broken: new Set() });
}

export const DT = 1 / 60;
const tests = [];
export const test = (name, fn) => tests.push([name, fn]);
export async function run(label) {
  let failed = 0;
  for (const [name, fn] of tests) {
    const t0 = performance.now();
    try { await fn(); } catch (e) { failed++; console.log(`FAIL ${label}: ${name}\n  ${e.message}`); }
    if (process.env.TIMES) console.log(`${Math.round(performance.now() - t0)} ms ${label}: ${name}`);      // TIMES=1 to see which are slow
  }
  if (!failed) console.log(`ok ${label}: ${tests.length} checks`);
  else process.exitCode = 1;
}

/** An empty patch of world, so handling can be tested on its own. */
export function flatWorld(createWorld, extra = {}) {
  return createWorld({ flat: true, bound: [-500, -500, 500, -500, 500, 500, -500, 500], nodes: [], edges: [], buildings: [],
    points: [], lines: [], rails: [], closures: [], pois: {}, ...extra,
    areas: [{ k: 'paved', p: [-500, -500, 500, -500, 500, 500, -500, 500] }] });
}
