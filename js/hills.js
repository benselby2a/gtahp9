// The lie of the land. The rules of the game are flat: everything keeps its place on the map, and
// is lifted on to the hills as it is drawn (js/terrain.js). Only a driver feels a slope.
import { WEST, NORTH, STEP, COLS, ROWS, HILLS } from './hilldata.js';

const bytes = Uint8Array.from(atob(HILLS), c => c.charCodeAt(0));
/** Metres above the sea at each point of the grid. */
export const heights = Float32Array.from(new Uint16Array(bytes.buffer), v => v / 100);
export const GRID = { west: WEST, north: NORTH, step: STEP, cols: COLS, rows: ROWS };

/** Height of the ground, in metres above the sea. The shader in js/terrain.js does the same sum. */
export function hill(x, y) {
  const u = Math.max(0, Math.min(COLS - 1.001, (x - WEST) / STEP)), v = Math.max(0, Math.min(ROWS - 1.001, (y - NORTH) / STEP));
  const i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, k = j * COLS + i;
  return (heights[k] * (1 - p) + heights[k + 1] * p) * (1 - q) + (heights[k + COLS] * (1 - p) + heights[k + COLS + 1] * p) * q;
}
/** How steeply the ground climbs in the direction a: 0.1 is one in ten. */
export const climb = (x, y, a) => (hill(x + Math.cos(a) * 3, y + Math.sin(a) * 3) - hill(x - Math.cos(a) * 3, y - Math.sin(a) * 3)) / 6;

/** The height a building stands at: near its highest corner, with foundations below. { at, drop } */
export function footing(p) {
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < p.length; i += 2) { const h = hill(p[i], p[i + 1]); low = Math.min(low, h); high = Math.max(high, h); }
  const at = high - Math.min((high - low) * 0.35, 0.5);
  return { at, drop: at - low + 0.4 };
}
