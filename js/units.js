// What police and rescue are made of: vehicles in traffic slots of their own, and people on
// foot (wardens, officers, crews and the police dog). Each device runs its own player's.
import { SLOTS } from './traffic.js';
import { overlaps, TYPES } from './vehicles.js';
import { pushOut } from './people.js';
import { buildingAt, insideMap } from './world.js';
import { wrap } from './util.js';
import { forget, roadPath, onRoadNear } from './pilot.js';

// which of a player's vehicle slots does what
export const UNIT = { watch: [0, 1], police: [2, 3, 4], ambulance: [5], fire: [6] };
export const PER_UNITS = 7;
export const FOOT_KINDS = ['warden', 'officer', 'medic', 'fireman', 'dog'];
export const SIREN = 1, WATER = 2;

/** The paint number of the van outside the police station, with their name on it in pink. */
export const THE_POLICE = 99;
export const isPoliceVan = c => c?.type === 'van' && c.colour === THE_POLICE;
export const hasSiren = c => ['police', 'watch', 'ambulance', 'fire'].includes(c?.type) || isPoliceVan(c);
/** An emergency vehicle that can be heard. One that was parked has a switch, for whoever is at the wheel. */
export const sirenOn = c => !c.off && hasSiren(c) && (c.ai ? !!(c.ai.line & SIREN) : !!c.siren && (c.driver === 'player' || c.driver === 'peer'));
export function setSiren(c, on) {
  if (!hasSiren(c)) return;
  if (c.ai) c.ai.line = on ? c.ai.line | SIREN : c.ai.line & ~SIREN; else c.siren = on;
}

export function createUnits(game) {
  const feet = [];
  let nextFoot = 1;

  const slot = i => game.traffic.cars[SLOTS + (Math.max(1, game.share?.id || 1) - 1) * PER_UNITS + i];
  const mine = c => c && !c.off && !c.remote && !c.ai.taken;

  /** Put one of our vehicles on the road at a spot. */
  function place(car, kind, at) {
    game.traffic.fill(car, { kind, colour: 0, link: 0, s: 0 });
    car.owner = game.share?.id || 1;
    car.epoch = (car.epoch + 1) & 255;
    Object.assign(car, { x: at.x, y: at.y, px: at.x, py: at.y, a: at.a, pa: at.a, vx: 0, vy: 0, w: 0, lv: 0, rail: false, safe: { x: at.x, y: at.y, a: at.a } });
    car.ai.line = SIREN;
    car.hp = 100; car.burning = 0; car.wreck = false;
    forget(car);
    if (!game.all.includes(car)) game.all.push(car);
    return car;
  }

  const clearFor = (kind, x, y, a, players, far) => {
    if (!insideMap(game.world, x, y) || buildingAt(game.world, x, y)) return false;
    if (players.some(p => Math.hypot(x - p.x, y - p.y) < far)) return false;
    const me = { x, y, a, spec: TYPES[kind] };
    return !game.all.some(o => !o.off && Math.abs(o.x - x) < 12 && Math.abs(o.y - y) < 12 && overlaps(me, o));
  };

  /** A place to appear: on a road, coming from `from`, out of everybody's way. */
  function arrival(kind, target, from, players, near = 110) {
    if (from && Math.hypot(from.x - target.x, from.y - target.y) < 350) {
      const spot = onRoadNear(game.world, from.x, from.y);
      if (clearFor(kind, spot.x, spot.y, spot.a, players, 30)) return spot;
    }
    const lanes = game.traffic.lanes, dir = from ? Math.atan2(from.y - target.y, from.x - target.x) : null;
    let best = null, bestScore = Infinity;
    for (let tries = 0; tries < 500; tries++) {
      const link = lanes.links[Math.floor(Math.random() * lanes.links.length)];
      if (link.dead || link.lv || Math.abs(link.p[0][0] - target.x) > near + 250 || Math.abs(link.p[0][1] - target.y) > near + 250) continue;
      const p = lanes.pose(link, null, null, Math.random() * link.len);
      const d = Math.hypot(p.x - target.x, p.y - target.y);
      if (d < 60 || d > near + 90 || !clearFor(kind, p.x, p.y, p.a, players, 60)) continue;
      const score = Math.abs(d - near) + (dir === null ? 0 : Math.abs(wrap(Math.atan2(p.y - target.y, p.x - target.x) - dir)) * 40);
      if (score < bestScore) { best = p; bestScore = score; }
    }
    return best;
  }

  /** Where to stand a roadblock: on the road ahead of somebody. Returns { x, y, a } across it. */
  function ahead(target, heading, players) {
    for (const d of [110, 150, 80]) {
      const ax = target.x + Math.cos(heading) * d, ay = target.y + Math.sin(heading) * d;
      const spot = onRoadNear(game.world, ax, ay);
      if (Math.hypot(spot.x - target.x, spot.y - target.y) < 60 || !roadPath(game.world, target.x, target.y, spot.x, spot.y).length) continue;
      if (players.some(p => Math.hypot(p.x - spot.x, p.y - spot.y) < 55)) continue;
      return { x: spot.x, y: spot.y, a: spot.a + Math.PI / 2 };
    }
    return null;
  }

  function addFoot(kind, x, y, more = {}) {
    const f = { id: nextFoot = nextFoot % 250 + 1, kind, x, y, px: x, py: y, a: 0, pa: 0, lv: 0, speed: 0, down: 0, hurt: 0, stuck: 0, side: -1, t: 0,
      best: Infinity, idle: 0, detour: 0, climb: 0, ...more };
    pushOut(game.world, f, game.all);
    feet.push(f);
    return f;
  }
  const dropFoot = f => { const i = feet.indexOf(f); if (i >= 0) feet.splice(i, 1); };

  /** Beside a vehicle, on whichever side is clear. */
  function doorOf(car) {
    for (const side of [-1, 1]) {
      const d = side * (car.spec.wid / 2 + 0.7), x = car.x - Math.sin(car.a) * d, y = car.y + Math.cos(car.a) * d;
      if (!buildingAt(game.world, x, y)) return { x, y };
    }
    return { x: car.x, y: car.y };
  }

  /** Walk or run towards a spot, round whatever is in the way. Returns how far is left. */
  function goFoot(f, x, y, speed, dt, stop = 0.8) {
    f.px = f.x; f.py = f.y; f.pa = f.a;
    const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy);
    if (d <= stop) { f.speed = 0; return d; }
    let a = Math.atan2(dy, dx);
    // no nearer for a while: try going round, and in the end climb over
    if (d < f.best - 0.5 || d > f.best + 8) { f.best = d; f.idle = 0; } else f.idle += dt;
    if (f.idle > 1.2 && f.detour <= 0 && f.climb <= 0) {
      f.idle = 0;
      f.side = -f.side;
      if (++f.stuck > 2) { f.climb = 1.5; f.stuck = 0; } else f.detour = 0.8 * f.stuck;
    }
    if (f.detour > 0) { f.detour -= dt; a += f.side * 1.6; }
    f.x += Math.cos(a) * speed * dt; f.y += Math.sin(a) * speed * dt;
    f.a = a;
    // over a fence or a bonnet, but never through a house
    if (f.climb > 0) f.climb -= dt; else pushOut(game.world, f, game.all);
    if (buildingAt(game.world, f.x, f.y) || !insideMap(game.world, f.x, f.y)) { f.x = f.px; f.y = f.py; f.climb = 0; }
    f.speed = Math.hypot(f.x - f.px, f.y - f.py) / dt;
    return d;
  }

  function remove(car) {
    if (!car || car.off) return;
    car.gone = true;
    forget(car);
    game.traffic.remove(car);
  }

  return { feet, slot, mine, place, arrival, ahead, addFoot, dropFoot, doorOf, goFoot, remove,
    clear() { feet.length = 0; for (let i = 0; i < PER_UNITS; i++) if (mine(slot(i))) remove(slot(i)); } };
}
