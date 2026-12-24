// The first job of a new game, which shows you the controls one at a time: drive to the car park
// behind the bakery, see off the man who is waiting there, and take a croissant back to Marjorie. What to say next, and the man himself.
// No words and no drawing here: see HELP in noticetext.js.
import { running } from './missions.js';
import { inSight } from './wanted.js';
import { WEAPON } from './weapons.js';
import { DOWN, FIGHT, react } from './reactions.js';

export const LESSON = {
  id: 'first',
  tips: [[14, 'drive'], [22, 'brake'], [30, 'camera'], [38, 'map'], [46, 'horn']],      // seconds at the wheel, and what is said until then
  walk: 9,              // metres on foot before anybody turns up
  arrive: 90,           // metres off when told to slow down
  home: 30,             // metres from Marjorie when told to get out and walk up to her
  stuck: 4,             // seconds nearly still before mentioning reverse
  from: 21, lost: 28,   // metres: how far off he starts, and when he has lost you
  tough: 3,             // what it takes to put him down: most people are 2
  swap: 1,              // once he has had this much, you are told about weapons
};

export function createLesson(game) {
  let mine = null;      // the car you came in
  let thug = null, from = null, wheel = 0, still = 0, slow = 0;
  const on = () => { const s = game.story?.state; return running(s) && s.id === LESSON.id ? s : null; };

  /** He turns up ahead of you, so that you see him coming, where there is nothing between you and him. */
  function summon() {
    const p = game.person;
    let at = null;
    for (let i = 0; !at && i < 14; i++) {
      const a = p.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45, x = p.x + Math.cos(a) * LESSON.from, y = p.y + Math.sin(a) * LESSON.from;
      if (game.story.places.open(x, y) && inSight(game.world, x, y, p.x, p.y, LESSON.from + 1)) at = { x, y };
    }
    at ||= { x: p.x + Math.cos(p.a) * 6, y: p.y + Math.sin(p.a) * 6 };
    thug = game.folk.villain(game.share?.id || 1, at.x, at.y, LESSON.tough);
    slow = 0;
  }

  /** One fixed step of the man, while he is wanted. */
  function step(dt) {
    const s = on(), p = game.person;
    if (!s) mine = null; else if (game.car) mine = game.car;
    if (!s || s.step > 2) {
      // over: he goes about his business like anybody else
      if (thug) { thug.thug = false; if (thug.state === FIGHT) thug.state = 0; thug = null; }
      return;
    }
    if (s.step < 2 && thug) { game.folk.remove(thug); thug = null; }
    if (s.step !== 2) { from = null; return; }
    if (game.car) return;
    // he lets you get a little way from the car first
    from ||= { x: p.x, y: p.y };
    if (!thug && Math.hypot(p.x - from.x, p.y - from.y) < LESSON.walk) return;
    if (!thug || thug.off || !thug.thug) { summon(); game.trouble.weapons.give(WEAPON.brolly); game.trouble.weapons.select(WEAPON.fist); }
    if (thug.state === DOWN) return;
    const d = Math.hypot(thug.x - p.x, thug.y - p.y);
    // held up by a hedge, or left behind: he tries another way
    slow = d > 3 && thug.speed < 1 ? slow + dt : 0;
    if (d > LESSON.lost || slow > 3) { game.folk.remove(thug); summon(); }
    react(thug, FIGHT, { id: game.share?.id || 1, x: p.x, y: p.y });
  }

  function nearestCar() {
    const p = game.person;
    let best = null, d = Infinity;
    for (const c of game.all) {
      if (c.off || c.wreck || c.burning || c.driver || c.spec.toy || c.lv !== p.lv) continue;
      const n = Math.hypot(c.x - p.x, c.y - p.y);
      if (n < d) { d = n; best = c; }
    }
    return best && { x: best.x, y: best.y };
  }

  /** On foot with the croissant: the car you came in, or another if that has gone. Null once you are in one, or as good as there. */
  function wayBack() {
    const s = on();
    if (!s || s.step !== 4 || game.car) return null;
    const p = game.person, at = game.story.targets()[0];
    if (!at || Math.hypot(at.x - p.x, at.y - p.y) < LESSON.home) return null;
    return mine && !mine.off && !mine.wreck && !mine.burning && !mine.driver ? { x: mine.x, y: mine.y } : nearestCar();
  }

  /** { say: a key of HELP, at: where to head, or null }. */
  function next(dt) {
    const s = on(), car = game.car, at = game.story.targets()[0] || null;
    if (!s) return null;
    if (s.step === 0) { wheel = 0; return { say: 'car', at: nearestCar() }; }
    if (s.step === 1) {
      if (!car) return { say: 'out', at: nearestCar() };
      const speed = Math.hypot(car.vx, car.vy);
      if (speed > 1) wheel += dt;
      still = speed < 0.8 ? still + dt : 0;
      const far = Math.hypot(at.x - car.x, at.y - car.y);
      if (far < LESSON.arrive) return { say: 'arrive', at };
      if (still > LESSON.stuck) return { say: 'stuck', at };
      return { say: LESSON.tips.find(([t]) => wheel < t)?.[1] || 'follow', at };
    }
    if (s.step === 4) {
      const me = car || game.person, near = Math.hypot(at.x - me.x, at.y - me.y) < LESSON.home;
      if (!car) return near ? { say: 'give', at } : { say: 'back', at: wayBack() };
      still = Math.hypot(car.vx, car.vy) < 0.8 ? still + dt : 0;
      return near ? { say: 'getout', at } : { say: still > LESSON.stuck ? 'stuck' : 'home', at };
    }
    if (car) return { say: 'getout', at: null };
    if (s.step === 2 && !thug) return { say: 'shop', at };
    if (s.step === 2) return { say: thug.hurt >= LESSON.swap && game.trouble.weapons.state.choice === WEAPON.fist ? 'swap' : 'hit', at };
    return { say: 'pastry', at };
  }

  return { step, next, nearestCar, wayBack, get thug() { return thug && !thug.off && thug.thug ? thug : null; }, get beaten() { return !!thug && thug.state === DOWN; } };
}
