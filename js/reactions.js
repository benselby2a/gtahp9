// What a townsperson does when somebody goes for them, or for a neighbour: run, report it,
// fetch help or have a go back, according to temperament. No drawing and no words here.
import { wrap } from './util.js';
import { SET } from './chatter.js';

export const DOWN = 2, FLEE = 3, FIGHT = 4, PHONE = 5;     // 0 is idle, 1 chatting
export const ATTACKED = {
  down: 40,            // longest anybody lies there before getting up by themselves
  flee: 9, fight: 14, phone: 3.5,
  witness: 16,         // metres within which others take notice
  mob: 3,              // most who will set about one person
  run: 4.2, punch: 1.4,
  car: 12,             // metres: how far they chase somebody at the wheel before giving up
  rise: 0.9,           // seconds to get back on their feet
  stagger: [2, 0.16], floor: [2.6, 0.32],      // knocked back: metres a second, and for how long
};
const BY_TEMPER = [FLEE, PHONE, PHONE, FIGHT];   // polite, indignant, nosy, feisty

export function getUp(w, helped = false) {
  w.state = 0; w.hurt = 0; w.downT = 0;
  w.rise = ATTACKED.rise;
  w.cool = 20; w.cross = 2; w.crossT = 60;
  if (helped) { w.set = SET.helped; w.line = w.seed % 4; w.part = 0; w.sayT = 3; }
}

/** Sent flying by a car going (vx, vy): over they go, to get up later. */
export function fling(w, vx, vy) {
  if (w.state === DOWN) return false;
  w.state = DOWN; w.downT = ATTACKED.down; w.sayT = 0; w.leap = null; w.hurt = 2;
  w.fly = { x: vx * 0.6, y: vy * 0.6, t: 0.45 };
  return true;
}

/** Start reacting. by: { id, x, y }. */
export function react(w, how, by) {
  if (w.state === DOWN) return;
  w.state = how; w.target = by.id; w.fromX = by.x; w.fromY = by.y;
  w.timer = how === FLEE ? ATTACKED.flee : how === FIGHT ? ATTACKED.fight : ATTACKED.phone;
}

/** Hit. say(w, set, group) speaks; temper is 0 to 3. Returns true if that knocked them out. */
export function struck(w, power, by, temper, say) {
  if (w.state === DOWN) return false;
  w.hurt = (w.hurt || 0) + power;
  w.struck = (w.struck || 0) + 1;
  // knocked back a step, or off their feet, facing whoever did it
  const enough = w.tough || 2, [push, t] = w.hurt >= enough ? ATTACKED.floor : ATTACKED.stagger, a = Math.atan2(w.y - by.y, w.x - by.x);
  w.fly = { x: Math.cos(a) * push, y: Math.sin(a) * push, t };
  w.a = wrap(a + Math.PI);
  if (w.hurt >= enough) {
    w.state = DOWN; w.downT = ATTACKED.down; w.sayT = 0; w.leap = null;
    return true;
  }
  react(w, BY_TEMPER[temper], by);
  say(w, SET.attacked, temper);
  return false;
}

/** Somebody nearby saw it. fighters is how many are already at it. */
export function witness(w, by, temper, fighters, say, speak) {
  if (w.state !== 0 && w.state !== 1) return;
  const how = temper === 3 && fighters >= ATTACKED.mob ? PHONE : BY_TEMPER[temper];
  react(w, how, by);
  if (speak) say(w, SET.witness, temper);
}

/** Metres from the side of a car to x, y. */
function byCar(p, x, y) {
  const dx = x - p.x, dy = y - p.y, c = Math.cos(p.a || 0), s = Math.sin(p.a || 0);
  return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - (p.len || 4.4) / 2), Math.max(0, Math.abs(dy * c - dx * s) - (p.wid || 1.9) / 2));
}

/** One step for somebody reacting. Returns { x, y, speed } to head for. */
export function behave(w, players, dt) {
  if (w.state === DOWN) {
    w.downT -= dt;
    if (w.downT <= 0) getUp(w);
    return null;
  }
  const p = players.find(o => o.id === w.target);
  w.timer -= dt;
  if (!p || w.timer <= 0) { w.state = 0; w.cool = 15; return null; }
  const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy) || 1;
  if (w.state === FLEE) return { x: w.x - dx / d * 8, y: w.y - dy / d * 8, speed: ATTACKED.run };
  if (w.state === PHONE) { w.a = wrap(Math.atan2(dy, dx)); return null; }
  // fighting: go for them on foot, or thump the car if it was the horn that did it; and give up on anybody who drives off
  if (p.foot ? d > 25 : !w.irate || d > ATTACKED.car + 6 || p.speed > 6 && d > 5) { w.state = 0; w.cool = 15; return null; }
  w.a = wrap(Math.atan2(dy, dx));
  if (p.foot ? d < 1.2 : byCar(p, w.x, w.y) < 0.75) {
    w.punch = (w.punch || 0) - dt;
    if (w.punch <= 0) { w.punch = ATTACKED.punch; w.shove = 0.4; }
    return null;
  }
  return { x: p.x, y: p.y, speed: ATTACKED.run };
}
