// What each part of town is built of: brick, render, timber and tiles, so that a street looks
// like itself. Worked out from where a building is and its own seed. No drawing here.
import { rng, SEED } from './util.js';

const RED = [0xa8503c, 0xb0604a, 0x9d4f3f, 0xb8624a], PALE = [0xf1ece0, 0xf4e8cf, 0xe8dcc0, 0xf6f2ea];
const CLAY = [0x9b5540, 0x94483c, 0x8a4436, 0xa8613f, 0x7d3f3a], SLATE = [0x5a5862, 0x4f5663, 0x626a76];
/** pale: share rendered rather than brick; slate: share not tiled; timber and hung: share with beams, or tiles on the upper walls. */
export const LOOKS = {
  // the Old Town's coaching inns and cottages
  old: { brick: RED, pale: 0.5, roofs: CLAY, slate: 0.1, timber: 0.45, hung: 0 },
  // the New Town that came with the railway
  new: { brick: RED, pale: 0.35, roofs: CLAY, slate: 0.15, timber: 0.12, hung: 0.35 },
  // big houses in big gardens, arts and crafts or trying to be
  villa: { brick: RED, pale: 0.45, roofs: [0x8a4436, 0x7d3f3a, 0x6e4a42, 0x94483c], slate: 0.12, timber: 0.15, hung: 0.35 },
  // post-war estates: lighter brick, concrete tiles
  estate: { brick: [0xb9855f, 0xc49a72, 0xb0705a, 0xa87858, 0xbf8a66], pale: 0.15, roofs: [0x7a5a48, 0x6e5a50, 0x84604c, 0x6a625f, 0x8a5f4c], slate: 0.1, timber: 0, hung: 0.25 },
};
// metres from Vinny & Ted, the middle of the map
const OLD = [-4, 50, 320], NEW = [-485, -1174, 420], CELL = 45, SAME = 0.7;
const within = (x, y, [cx, cy, r]) => Math.hypot(x - cx, y - cy) < r;

export function areaKind(x, y, size) {
  if (within(x, y, OLD)) return 'old';
  if (within(x, y, NEW)) return 'new';
  return size > 150 ? 'villa' : 'estate';
}

/** { wall, pale, roof, timber, hung } for a building at x, y with this much floor. */
export function styleOf(x, y, size, index) {
  const kind = areaKind(x, y, size), look = LOOKS[kind], own = rng(SEED + 8101 + index);
  // houses built together match, more often than not; the Old Town never agreed on anything
  const street = rng(SEED + 9001 + Math.floor(x / CELL) * 613 + Math.floor(y / CELL) * 7919);
  const r = kind !== 'old' && own() < SAME ? street : own;
  const pick = list => list[Math.floor(r() * list.length)];
  const pale = r() < look.pale, wall = pick(pale ? PALE : look.brick), roof = pick(r() < look.slate ? SLATE : look.roofs), extra = r();
  return { wall, pale, roof, timber: pale && extra < look.timber, hung: extra > 1 - look.hung };
}
