// What drivers do when they are blocked or bumped, and the delivery drivers' errands.
// No drawing and no words here: a driver only says which line, by number.
import { speedOf } from './vehicles.js';
import { clamp } from './util.js';

export const TEMPER = { honk: 2, shout: 4.5, getOut: 8, outFor: 7, calm: 4, hard: 7 };
export const DROP = 11;       // seconds to carry a parcel to a door and back

const byPlayer = o => o && (o.driver === 'player' || o.driver === 'peer' || o.person);

/**
 * Moods: 0 calm, 1 honking, 2 shouting, 3 out of the car. Returns true while the car should stay put.
 */
export function temper(car, ctx, dt, events) {
  const ai = car.ai;
  const set = mood => {
    if (ai.mood === mood) return;
    ai.mood = mood; ai.moodTime = 0;
    if (mood) ai.line = (ai.line + car.slot * 7 + mood) & 255;
    if (mood === 1 || mood === 2) events.push({ type: 'honk', x: car.x, y: car.y });
  };
  ai.moodTime += dt;

  if (car.bumped) {
    car.bumped = false;
    // only people mind: two villagers bumping each other just look away
    const by = ctx.cars.find(o => o !== car && byPlayer(o) && Math.hypot(o.x - car.x, o.y - car.y) < (o.spec.len + car.spec.len) / 2 + 1.5);
    if (by && ai.calm <= 0) {
      const hard = speedOf(by) > TEMPER.hard || speedOf(car) > 4 || ai.mood === 2 && ai.moodTime > 1;
      if (ai.mood < 2) set(2);
      if (hard) ai.cross = 1.5;
      ai.moodTime = 0;
    }
  }
  if (ai.cross > 0 && (ai.cross -= dt) <= 0) set(3);

  if (ai.mood === 3) {
    if (ai.moodTime > TEMPER.outFor) { set(0); ai.calm = 12; ai.wait = 0; return false; }
    return true;
  }
  ai.calm -= dt;
  if (byPlayer(ai.blocker) && ai.calm <= 0) {
    if (ai.wait > TEMPER.getOut) set(3);
    else if (ai.wait > TEMPER.shout) set(2);
    else if (ai.wait > TEMPER.honk) set(Math.max(1, ai.mood));
  } else if (ai.mood && ai.moodTime > TEMPER.calm && !ai.cross) set(0);
  return false;
}

/** Every so often a delivery van stops half on the pavement. Returns how to drive, or null. */
export function delivery(car, dt, random, cars) {
  const ai = car.ai, link = ai.link;
  if (ai.drop > 0) {
    ai.drop -= dt;
    if (ai.drop <= 0) { ai.drop = 0; ai.nextDrop = 25 + random() * 35; ai.latWant = 0; return null; }
  } else {
    ai.nextDrop -= dt;
    if (ai.nextDrop > 0 || link.main || link.lv || link.len - ai.s < 18 || ai.s < 8 || ai.mood || ai.wait > 0) return null;
    // only where there is room to get round: nothing else parked or waiting nearby
    if (cars.some(o => o !== car && !o.off && Math.abs(o.x - car.x) < 18 && Math.abs(o.y - car.y) < 18)) { ai.nextDrop = 3; return null; }
    ai.drop = DROP;
  }
  return { lat: -(link.half - link.off - 0.1), limit: ai.drop > DROP - 1.2 ? 2 : 0 };
}

/** Where the driver has got to: [along the car, out to the side, heading, walking]. */
export function errand(c) {
  const ai = c.ai, w = c.spec.wid / 2;
  if (ai.drop > 0) {
    const p = 1 - ai.drop / DROP, go = clamp((p - 0.15) / 0.3, 0, 1), back = clamp((p - 0.6) / 0.3, 0, 1);
    if (p < 0.12 || p > 0.93) return null;
    const out = w + 0.6 + (go - back) * 3.6;
    return { f: 0.6, s: -out, a: back > 0 ? Math.PI / 2 : -Math.PI / 2, moving: (go > 0 && go < 1) || (back > 0 && back < 1), parcel: p < 0.5 };
  }
  if (ai.mood === 3) return { f: 0.7, s: w + 0.75, a: 0, moving: false, angry: true };
  return null;
}
