// The first job of a new game, which shows you the controls one at a time: drive to the car park
// behind the bakery, see off the two men who are waiting there, and take a croissant back to Marjorie. What to say next, and the men themselves.
// No words and no drawing here: see HELP in noticetext.js.
import { running } from './missions.js';
import { inSight } from './wanted.js';
import { WEAPON } from './weapons.js';
import { roadAt } from './world.js';
import { hasRadio } from './radio.js';
import { DOWN, FIGHT, react } from './reactions.js';

export const LESSON = {
  id: 'first',
  tips: [[6, 'drive'], [13, 'brake'], [20, 'radio'], [27, 'horn']],      // seconds driving along a street, not in the car park, and what is said until then
  moving: 3,            // m/s that counts as driving
  map: 15,              // seconds in the car before giving up on you opening the big map
  walk: 9,              // metres on foot before anybody turns up
  arrive: 90,           // metres off when told to slow down
  home: 30,             // metres from Marjorie when told to get out and walk up to her
  from: 21, lost: 28,   // metres: how far off he starts, and when he has lost you
  tough: 3,             // what it takes to put him down: most people are 2
  swap: 1,              // once he has had this much, you are told about weapons
  mate: { after: 0.5, tough: 2, from: 11 },      // his friend turns up once he has had this much, and nearer
  ahead: 16, aside: 2.5,                         // metres: somebody this far in front of a slow car is worth the horn
};

export function createLesson(game) {
  let mine = null;      // the car you came in
  let men = [], from = null, wheel = 0, sat = 0, mapped = false, switched = false;      // men: { w, out, slow, mate }
  const on = () => { const s = game.story?.state; return running(s) && s.id === LESSON.id ? s : null; };

  /** Somebody turns up ahead of you, so that you see him coming, where there is nothing between you and him. */
  function summon(man) {
    const p = game.person, off = man.mate ? LESSON.mate.from : LESSON.from;
    let at = null;
    for (let i = 0; !at && i < 14; i++) {
      const a = p.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.45, x = p.x + Math.cos(a) * off, y = p.y + Math.sin(a) * off;
      if (game.story.places.open(x, y) && inSight(game.world, x, y, p.x, p.y, off + 1)) at = { x, y };
    }
    at ||= { x: p.x + Math.cos(p.a) * 6, y: p.y + Math.sin(p.a) * 6 };
    man.w = game.folk.villain(game.share?.id || 1, at.x, at.y, man.mate ? LESSON.mate.tough : LESSON.tough, man.mate ? 17 : 8);
    man.slow = 0;
  }
  const gone = man => !man.w || man.w.off || (!man.out && !man.w.thug);
  function clear() { for (const { w } of men) if (w?.thug) game.folk.remove(w); men = []; switched = false; }

  /** One fixed step of the men, while they are wanted. */
  function step(dt) {
    const s = on(), p = game.person;
    if (!s) mine = null; else if (game.car) mine = game.car;
    if (!s || s.step > 2) {
      // over: they go about their business like anybody else
      for (const { w } of men) { w.thug = false; if (w.state === FIGHT) w.state = 0; }
      men = [];
      return;
    }
    if (s.step < 2 && men.length) clear();
    if (s.step !== 2) { from = null; return; }
    if (game.car) return;
    // you get a little way from the car first
    from ||= { x: p.x, y: p.y };
    if (!men.length) {
      if (Math.hypot(p.x - from.x, p.y - from.y) < LESSON.walk) return;
      men.push({ mate: false, out: false });
      game.trouble.weapons.give(WEAPON.brolly); game.trouble.weapons.select(WEAPON.fist);
    }
    if (men.length === 1 && men[0].w?.hurt >= LESSON.mate.after) men.push({ mate: true, out: false });
    for (const man of men) {
      if (man.out) continue;
      if (gone(man)) summon(man);
      if (man.w.state === DOWN) { man.out = true; man.w.thug = false; continue; }      // he has had enough
      const d = Math.hypot(man.w.x - p.x, man.w.y - p.y);
      // held up by a hedge, or left behind: he tries another way
      man.slow = d > 3 && man.w.speed < 1 ? man.slow + dt : 0;
      if (d > LESSON.lost || man.slow > 3) { game.folk.remove(man.w); summon(man); }
      react(man.w, FIGHT, { id: game.share?.id || 1, x: p.x, y: p.y });
    }
    // whether you have changed who you are aiming at since there were two of them
    const { lock } = game.trouble;
    if (men.length === 2 && lock.state.chosen && lock.state.at?.folk && men.some(m => m.w === lock.state.at.folk)) switched = true;
  }
  const standing = () => men.filter(m => m.w && !m.out && !m.w.off).map(m => m.w);

  const onStreet = car => { const s = roadAt(game.world, car.x, car.y, car.lv); return !!s && s.e.t !== 'service' && s.e.t !== 'track'; };

  /** Somebody in the road in front of you, and you hardly moving: what a horn is for. */
  function heldUp(car) {
    if (Math.hypot(car.vx, car.vy) > 5) return false;
    const cos = Math.cos(car.a), sin = Math.sin(car.a);
    return game.all.some(c => {
      if (c === car || c.off || c.driver !== 'ai' || c.lv !== car.lv) return false;
      const x = c.x - car.x, y = c.y - car.y, f = x * cos + y * sin;
      return f > 0 && f < LESSON.ahead && Math.abs(-x * sin + y * cos) < LESSON.aside;
    });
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
    if (s.step === 0) { wheel = sat = 0; mapped = false; return { say: 'car', at: nearestCar() }; }
    if (s.step === 1) {
      if (!car) return { say: 'out', at: nearestCar() };
      // the map comes first, before setting off
      if (!mapped && (sat += dt) < LESSON.map) return { say: 'map', at };
      const speed = Math.hypot(car.vx, car.vy);
      if (speed > LESSON.moving && onStreet(car)) wheel += dt;
      const far = Math.hypot(at.x - car.x, at.y - car.y);
      if (far < LESSON.arrive) return { say: 'arrive', at };
      if (wheel && heldUp(car)) return { say: 'horn', at };
      const say = LESSON.tips.find(([t]) => wheel < t)?.[1] || 'follow';
      return { say: say === 'radio' && !hasRadio(game) ? 'follow' : say, at };
    }
    if (s.step === 4) {
      const me = car || game.person, near = Math.hypot(at.x - me.x, at.y - me.y) < LESSON.home;
      if (!car) return near ? { say: 'give', at } : { say: 'back', at: wayBack() };
      return near ? { say: 'getout', at } : { say: 'home', at };
    }
    if (car) return { say: 'getout', at: null };
    if (s.step === 2) {
      const left = standing();
      if (!left.length) return { say: men.length ? 'hit' : 'shop', at };
      if (left.length === 2 && !switched) return { say: 'target', at };
      return { say: men[0].w.hurt >= LESSON.swap && game.trouble.weapons.state.choice === WEAPON.fist ? 'swap' : 'hit', at };
    }
    return { say: 'pastry', at };
  }

  return { step, next, nearestCar, wayBack,
    /** The big map has been opened. */
    looked() { mapped = true; },
    get thugs() { return standing(); }, get beaten() { return men.length === 2 && men.every(m => m.out); } };
}
