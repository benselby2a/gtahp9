// The New Town: which buildings are its brick parades, how tall those stand, and the six places
// everybody knows. Worked out from photographs of Station Road and Penn Road. No drawing here.
import { areaOf } from './frontage.js';

/** The two kinds of row: dark brick with big gables, and the older one with a bay to every shop. */
const THIRTIES = [-725, -1140, -425, -845], EDWARDIAN = [-800, -1375, -640, -1140];
const within = (x, y, [x0, y0, x1, y1]) => x > x0 && x < x1 && y > y0 && y < y1;
/** metres to the top of the roof, where the map has no survey to say */
const HIGH = { thirties: 9.4, small: 8, edwardian: 8.2, park: 7.8, station: 5.6 };
const BIG = 400, LEAST = 45;

/** walls: where the ways in are, if not simply by the road. big: a whole supermarket. sign: where its name goes, if not on the fascia. */
export const KEY = {
  'The Chiltern': { sign: 'cinema' },
  'The Beech House': { sign: 'terrace' },
  "GAIL's Bakery": {},
  Waitrose: { walls: [[-686, -1203], [-597, -1208]], big: true },
  "Sainsbury's": { big: true },
};
export const keyOf = name => (Object.hasOwn(KEY, name) ? KEY[name] : null);

/** 'thirties', 'edwardian', 'modern' (a supermarket), 'station', 'park' (a car park), or null. */
export function rowOf(b) {
  if (b.k === 't') return 'station';
  if (b.k === 'p') return 'park';
  if (!b.s || b.q || b.police || (b.k && b.k !== 'r')) return null;
  if (keyOf(b.s[0])?.big) return 'modern';
  if (Math.abs(areaOf(b.p)) < LEAST) return null;
  const x = b.p[0], y = b.p[1];
  return within(x, y, THIRTIES) ? 'thirties' : within(x, y, EDWARDIAN) ? 'edwardian' : null;
}

/** Gives the rows their height. Safe to do twice. */
export function raiseRows(map) {
  for (const b of map.buildings) {
    const row = rowOf(b);
    if (!row || row === 'modern' || b.r) continue;
    b.h = Math.max(row === 'station' ? 0 : b.h, row === 'thirties' && Math.abs(areaOf(b.p)) < BIG / 3 ? HIGH.small : HIGH[row]);
    if (row === 'station') b.h = HIGH.station;
  }
}

/** Whether a spot is on the station's platforms, or the tracks between. */
export function onPlatform(map, x, y) {
  const s = map.pois?.station;
  return !!s && x > s.x - 100 && x < s.x + 62 && y > s.y - 1 && y < s.y + 31;
}
