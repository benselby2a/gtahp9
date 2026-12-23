import assert from 'node:assert/strict';
globalThis.window = globalThis;
await import('../map.js');
export const MAP = window.MAP;
export { assert };

export const DT = 1 / 60;
const tests = [];
export const test = (name, fn) => tests.push([name, fn]);
export async function run(label) {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); } catch (e) { failed++; console.log(`FAIL ${label}: ${name}\n  ${e.message}`); }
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
