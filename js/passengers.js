// Riding in a friend's car. They drive and send where it is, as ever; you are pinned to it, and
// can still throw things. Everybody works out who is in which car from what the riders say
// (`in` in the story's news: whose car). No drawing here.
import { nearSeg, clamp } from './util.js';
import { corners, speedOf } from './vehicles.js';
import { buildingAt, insideMap } from './world.js';
import { pushOut } from './people.js';

export const RIDE = {
  seats: 3, few: { sport: 1, float: 1, tractor: 1 },      // besides the driver
  reach: 1.8, slow: 4,       // metres from the car, and how fast it may be going, to get in
  leave: 5,                  // m/s: any faster and you stay put
  thrown: 7,                 // m/s you leave at if it blows up
};
const seatsIn = c => c.spec.toy ? 0 : RIDE.few[c.type] ?? RIDE.seats;

/** Whatever you are in or on: a car you drive, one you ride in, or your own two feet. */
export const meOf = game => game.car || game.ride || game.person;

/** The car this player is driving, or null. */
export const drivenBy = (game, id) => id === (game.share?.id || 1) ? game.car
  : game.all.find(c => !c.off && c.owner === id && c.driver === 'peer') || null;

/** The car this friend is riding in, or null. */
export const rideOf = (game, p) => p.shown && !p.foot && p.note?.me?.in ? drivenBy(game, p.note.me.in) : null;

/** Who is riding with a driver, lowest number first: their place in the list is their seat. */
export function ridersWith(game, driver) {
  const out = [];
  if (game.ride && game.ride.owner === driver) out.push(game.share.id);
  for (const p of game.share?.peers.values() || []) if (p.shown && !p.foot && p.note?.me?.in === driver) out.push(p.id);
  return out.sort((a, b) => a - b);
}

/** A friend's car you could hop into from where you stand, or null. */
export function rideInReach(game) {
  if (game.car || game.ride || !game.share?.id) return null;
  const p = game.person;
  let best = null, least = RIDE.reach;
  for (const c of game.all) {
    if (c.off || c.driver !== 'peer' || !c.owner || c.wreck || c.burning || c.lv !== p.lv || Math.abs(c.x - p.x) > 8 || Math.abs(c.y - p.y) > 8 || speedOf(c) > RIDE.slow) continue;
    const pts = corners(c), d = Math.min(...pts.map((a, i) => nearSeg(p.x, p.y, ...a, ...pts[(i + 1) % 4]).d));
    if (d < least && ridersWith(game, c.owner).length < seatsIn(c)) { best = c; least = d; }
  }
  return best;
}

export function hopIn(game, c) {
  game.ride = c;
  pin(game);
}

/** Beside a car, where there is room to stand: kerb side first, then the other, then behind. Or null. */
export function beside(game, c) {
  const cos = Math.cos(c.a), sin = Math.sin(c.a), out = c.spec.wid / 2 + 0.7;
  for (const [f, s] of [[0, -out], [0, out], [-c.spec.len / 2 - 0.8, 0], [c.spec.len / 2 + 0.8, 0]]) {
    const x = c.x + cos * f - sin * s, y = c.y + sin * f + cos * s;
    if (c.lv === 0 && (buildingAt(game.world, x, y) || !insideMap(game.world, x, y))) continue;
    if (game.all.some(o => o !== c && !o.off && o.lv === c.lv && Math.hypot(o.x - x, o.y - y) < o.spec.wid / 2 + 0.3)) continue;
    return { x, y };
  }
  return null;
}

/** Out you get. whatever: even if it is moving, or there is nowhere good to stand. */
export function hopOut(game, whatever = false) {
  const c = game.ride, p = game.person;
  if (!c || (!whatever && speedOf(c) > RIDE.leave)) return false;
  const at = beside(game, c);
  if (!at && !whatever) return false;
  game.ride = null;
  const { x, y } = at || c;
  Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0, lv: c.lv, a: c.a, pa: c.a });
  if (!at) pushOut(game.world, p, game.all);
  return true;
}

function pin(game) {
  const c = game.ride, p = game.person;
  Object.assign(p, { px: p.x, py: p.y, x: c.x, y: c.y, vx: clamp(c.vx, -60, 60), vy: clamp(c.vy, -60, 60), lv: c.lv, pa: p.a });
}

/** One fixed step of being driven about. input's stick only says which way to face, and throw. */
export function stepRide(game, input) {
  const c = game.ride, p = game.person;
  if (c.off || c.driver !== 'peer' || !game.share?.id) return hopOut(game, true);      // they got out, or have gone
  if (c.wreck) {
    hopOut(game, true);
    const a = Math.atan2(p.y - c.y, p.x - c.x);
    Object.assign(p, { vx: Math.cos(a) * RIDE.thrown, vy: Math.sin(a) * RIDE.thrown });
    game.trouble.blown();
    return;
  }
  pin(game);
  game.pointing = Math.hypot(input.mx || 0, input.my || 0) > 0.25;
  if (game.pointing) p.a = Math.atan2(input.my, input.mx);
}

const ROOF = { sport: 1.25, float: 1.9, van: 2.15, delivery: 2.15, ambulance: 2.5, watch: 1.75, suv: 1.75, fire: 2.9, bus: 2.9, tractor: 2.3 };
/** Metres up to the top of a car. */
export const roofOf = c => ROOF[c.type] ?? 1.5;
const SEATS = [[-0.05, 0], [-0.24, -0.4], [-0.24, 0.4]];      // share of the car's length, and metres across
/** Where a rider sticks out of the roof of a car that is drawn at x, y facing a. up: their feet, above the ground. */
export function seatAt(game, c, id, x, y, a) {
  const n = Math.max(0, ridersWith(game, c.owner).indexOf(id)), [f, s] = SEATS[n % SEATS.length], cos = Math.cos(a), sin = Math.sin(a), l = c.spec.len * f;
  return { n, x: x + cos * l - sin * s, y: y + sin * l + cos * s, up: roofOf(c) - 1.05 };
}
