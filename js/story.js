// The story on this device: who is offering what, the run under way, and what you have to show for
// it. In a room the player who has been there longest judges the run and the rest follow along;
// it passes on if they leave, or hide their game. No drawing and no words here.
import { createPlaces, GNOMES } from './places.js';
import { build, STORY, GIVER, PAY, VEHICLE_JOBS, JOB_GIVER } from './missiondata.js';
import { startRun, judge, quit, running, stamp, targets } from './missions.js';
import { speedOf } from './vehicles.js';
import { healthOf } from './damage.js';
import { createLesson, LESSON } from './lesson.js';
import { perkOf, partsOf } from './characters.js';
import { drivenBy, rideOf, meOf } from './passengers.js';
import { rng, SEED } from './util.js';
import { pushOut } from './people.js';

export const REACH = { cast: 3, gnome: 1.4, stunt: 25 };
const GNOME_PAY = 20, ALL_GNOMES = 500, BUMP = 7;

export function createStory(game, save) {
  const places = createPlaces(game.world, game.start), random = rng(SEED + 53 + (save.jobs || 0));
  let state = null, steps = [], builtFor = '', hosting = true;
  let ask = null, asked = 0, outRun = 0, knocks = 0, seen = '', watched = 0, settled = 0, lastStamp = '', fairTold = false;
  const handled = new Map();
  const lesson = createLesson(game);
  const pets = new Map();          // the dogs following people about, by key
  game.trouble.money = save.money;

  const note = (what, more) => game.events.push({ type: 'story', what, ...more });
  const peers = () => [...(game.share?.peers.values() || [])];
  const myId = () => game.share?.id || 1;
  /** Is there somebody here longer than me who is still playing? A hidden game says nothing. */
  const outranked = () => peers().some(p => p.older && p.shown);
  /** How far on a run is, so that nobody takes an old account over a newer one. */
  const progress = s => s ? [s.n, s.result ? 1 : 0, s.step, s.bits, s.held] : [0];
  const further = (a, b) => {
    const x = progress(a), y = progress(b), i = x.findIndex((v, n) => v !== y[n]);
    return i >= 0 && x[i] > (y[i] ?? -1);
  };

  const stepsFor = s => {
    if (!s) return [];
    const key = `${s.id}:${s.seed}`;
    if (key !== builtFor) { builtFor = key; steps = build(s.id, s.seed, places, game.world.map); }
    return steps;
  };
  const step = () => running(state) ? stepsFor(state)[state.step] : null;

  function status() {
    const c = game.car, p = game.person;
    return { car: c?.type || null, in: game.ride?.owner || 0, wrecked: !!c && !!(c.wreck || c.burning), hp: c ? Math.round(healthOf(c)) : 100, speed: c ? Math.round(speedOf(c) * 10) / 10 : Math.round(Math.hypot(p.vx, p.vy) * 10) / 10,
      out: !!state && outRun === state.n, knocks, seen, beat: lesson.beaten, look: partsOf(save), dog: save.dog };
  }

  function players() {
    const p = game.car || game.person;
    const out = [{ id: myId(), x: p.x, y: p.y, a: p.a, foot: !game.car && !game.ride, stars: game.trouble.wanted.stars, ...status() }];
    for (const q of peers()) if (q.shown && q.note?.me) out.push({ ...q.note.me, id: q.id, x: q.person.x, y: q.person.y, a: q.person.a, foot: !!q.foot, stars: q.stars });
    return out;
  }

  function begin(id, seed) {
    if (running(state) || !build(id, seed, places, game.world.map)) return;
    state = startRun(id, seed, (state?.n || 0) + 1, game.clock);
  }
  const handle = q => { if (q.quit) { if (state) quit(state); } else begin(q.id, q.seed); };

  /** Say what you want; the one in charge sees to it. */
  function request(q) {
    if (hosting) handle(q);
    else ask = { k: ++asked, ...q };
  }

  function take(save_) {
    const id = state.id, i = STORY.indexOf(id);
    game.trouble.money += PAY[id];
    if (i >= 0) save_.done |= 1 << i;
    else if (id === LESSON.id) save_.taught = 1;
    else save_.jobs++;
    note('won', { id, pay: PAY[id] });
  }

  /** What has changed since last time, for this player. */
  function notice() {
    if (!state) return;
    // it is somebody else's while you are off playing a game; come back before it ends and it is yours again
    if (game.modes?.on && state.why !== 'quit') { if (!running(state)) settled = state.n; return; }
    if (running(state)) watched = state.n;
    const now = stamp(state) + state.result;
    if (now === lastStamp) return;
    lastStamp = now;
    if (running(state)) {
      const s = step();
      if (s.heat) game.trouble.wanted.atLeast(s.heat);
      seen = stamp(state);
      note(state.step ? 'step' : 'start', { id: state.id });
    } else if (watched === state.n && settled !== state.n) {
      settled = state.n;
      if (state.result === 'won') take(save);
      else if (state.id === LESSON.id && state.why === 'quit') { save.taught = 1; note('skipped'); }
      else note('failed', { id: state.id, why: state.why });
    }
  }

  /** Behind their owner on foot; aboard when they are in a car. */
  function heel(key, owner, car, dt, start) {
    let d = pets.get(key);
    const tx = owner.x - Math.cos(owner.a) * 1.4, ty = owner.y - Math.sin(owner.a) * 1.4;
    if (!d) pets.set(key, d = { x: start?.x ?? tx, y: start?.y ?? ty, a: owner.a, speed: 0 });
    const dx = tx - d.x, dy = ty - d.y, far = Math.hypot(dx, dy);
    d.car = car;
    d.speed = 0;
    if (car || far > 25) Object.assign(d, { x: owner.x, y: owner.y, a: owner.a });
    else if (far > 0.3) {
      const go = Math.min(far, (far > 4 ? 8 : 4.5) * dt);
      d.x += dx / far * go; d.y += dy / far * go;
      d.a = Math.atan2(dy, dx);
      d.speed = go / dt;
    }
    d.kept = true;
  }
  const carOf = id => {
    const q = id === myId() ? null : game.share?.peers.get(id);
    return q ? drivenBy(game, id) || rideOf(game, q) : game.car || game.ride;
  };

  function dogs(dt) {
    for (const d of pets.values()) d.kept = false;
    if (save.dog) heel('mine', meOf(game), carOf(myId()), dt);
    for (const q of peers()) if (q.shown && q.note?.me?.dog) heel('p' + q.id, carOf(q.id) || q.person, carOf(q.id), dt);
    if (running(state) && state.id === 'lostdog' && state.by) {
      const q = state.by === myId() ? null : peers().find(o => o.id === state.by);
      const owner = state.by === myId() ? game.car || game.person : q && (carOf(q.id) || q.person);
      if (owner) heel('lost', owner, carOf(state.by), dt, stepsFor(state)[0].at);
    }
    for (const [key, d] of pets) if (!d.kept) pets.delete(key);
  }

  function gnomes() {
    if (game.car || game.ride) return;
    const p = game.person;
    places.gnomes.forEach((g, i) => {
      if (save.gnomes & (1 << i) || Math.abs(g.x - p.x) > REACH.gnome || Math.abs(g.y - p.y) > REACH.gnome || Math.hypot(g.x - p.x, g.y - p.y) > REACH.gnome) return;
      save.gnomes |= 1 << i;
      game.trouble.money += GNOME_PAY;
      const found = places.gnomes.filter((_, n) => save.gnomes & (1 << n)).length;
      note('gnome', { found, pay: GNOME_PAY });
      if (found === places.gnomes.length) { game.trouble.money += ALL_GNOMES; note('allgnomes'); }
    });
  }

  // what your trait is worth
  let tuned = null;
  function perks() {
    const perk = perkOf(save.trait, !!game.modes?.on);
    game.person.pace = perk.pace;
    game.trouble.wanted.quick = perk.fade;
    if (tuned && tuned !== game.car) Object.assign(tuned, { grip: 1, tough: 1 });
    tuned = game.car;
    if (tuned) Object.assign(tuned, { grip: perk.grip, tough: perk.tough });
  }

  function update(dt) {
    for (const e of game.events) {
      if (running(state) && (e.type === 'arrested' || e.type === 'hospital')) outRun = state.n;
      if (e.type === 'crash' && e.speed > BUMP && game.car && (e.car === game.car || e.other === game.car)) knocks++;
    }
    perks();
    hosting = !outranked() && !game.share?.settling(performance.now());
    for (const q of peers()) {
      const theirs = q.note?.s;
      // the newest account wins, so someone coming back doesn't turn the clock back
      if (theirs && further(theirs, state)) state = { ...theirs };
      // the timer is whatever the one in charge says: ours may have stopped while we were away
      else if (theirs && !hosting && state && stamp(theirs) === stamp(state) && theirs.id === state.id && theirs.seed === state.seed) state.t0 = theirs.t0;
    }
    for (const q of peers()) {
      const wants = q.note?.q;
      if (!wants || handled.get(q.id) === wants.k) continue;
      handled.set(q.id, wants.k);
      if (hosting) handle(wants);
    }
    for (const id of handled.keys()) if (!game.share?.peers.has(id)) handled.delete(id);
    if (game.share?.id && running(state) && state.id === LESSON.id) quit(state);      // for one player
    lesson.step(dt);
    if (hosting && running(state)) {
      // whoever has gone off to play a game is not on the job
      const list = players().filter(p => !game.modes?.plays(p.id));
      if (list.length) judge(state, stepsFor(state), list, game.clock, dt);
    }
    if (hosting) ask = null;
    notice();
    gnomes();
    dogs(dt);
    if (!fairTold && game.fair?.on) { fairTold = true; note('fair'); }
    save.money = game.trouble.money;
  }

  // every job but the last is open from the start; the last is the finale
  const FINALE = STORY.length - 1, REST = (1 << FINALE) - 1;
  const unlocked = i => i < FINALE || (save.done & REST) === REST || !!(save.done & (1 << i));

  /** What one of the cast has for you just now. */
  function offers(who) {
    if (running(state)) return [];
    // a new game starts with hers
    if (who === GIVER[LESSON.id] && !save.taught && !game.share?.id) return [{ kind: 'mission', id: LESSON.id, again: false }];
    const out = STORY.map((id, i) => ({ id, i })).filter(o => GIVER[o.id] === who && unlocked(o.i))
      .map(o => ({ kind: 'mission', id: o.id, again: !!(save.done & (1 << o.i)) }));
    if (JOB_GIVER[who]) out.push({ kind: 'job', id: JOB_GIVER[who] });
    if (who === 'walter' && !save.dog) out.push({ kind: 'adopt' });
    return out.sort((a, b) => !!a.again - !!b.again);
  }

  function accept(offer) {
    if (offer.kind === 'adopt') {
      save.dog = 1;
      note('adopted');
    } else request({ id: offer.id, seed: 1 + Math.floor(random() * 60000) });
  }

  /** The cast member close enough to speak to, or null. */
  function nearCast() {
    if (game.car || game.ride || game.modes?.on) return null;
    const p = game.person;
    return Object.keys(places.haunts).find(k => Math.hypot(places.haunts[k].x - p.x, places.haunts[k].y - p.y) < REACH.cast) || null;
  }

  /** A side job this vehicle, or this spot, has for you. */
  function jobHere() {
    const c = game.car;
    if (!c || running(state) || game.modes?.on) return null;
    const jobs = VEHICLE_JOBS[c.type];
    if (jobs) return { id: jobs[save.jobs % jobs.length], label: c.type };
    const at = places.stunt.at;
    return Math.hypot(c.x - at.x, c.y - at.y) < REACH.stunt ? { id: 'stunt', label: 'stunt' } : null;
  }

  /** Mr Cast: who has something new for you, to be flagged. */
  const waiting = who => offers(who).some(o => o.kind === 'mission' && !o.again);

  /** Back beside whoever gives a mission, on foot, nobody after you. */
  function visit(id) {
    game.ride = null;
    const at = places.haunts[GIVER[id]], p = game.person, c = game.car;
    if (c) {
      c.driver = null;
      game.car = null;
      if (game.share?.id && !c.ai) game.share.getOut(c);
    }
    Object.assign(p, { x: at.x + 1.5, y: at.y + 1.5, px: at.x + 1.5, py: at.y + 1.5, vx: 0, vy: 0, lv: 0 });
    pushOut(game.world, p, game.all);
    // the lesson needs a car close by: the one you started with comes home
    const own = game.cars[0], home = game.start.car;
    if (id === LESSON.id && !own.driver && !own.off && !own.wreck) Object.assign(own, { x: home.x, y: home.y, a: home.a, px: home.x, py: home.y, pa: home.a, vx: 0, vy: 0, w: 0, lv: 0 });
    game.trouble.wanted.clear();
  }
  /** Another go at a mission, from the start. */
  function retry(id) {
    if (running(state) || game.modes?.on || !(STORY.includes(id) || id === LESSON.id)) return false;
    visit(id);
    request({ id, seed: state?.id === id ? state.seed : 1 + Math.floor(random() * 60000) });
    return true;
  }

  /** The tutorial again: Marjorie has it for you, as she did at the start. */
  function relearn() {
    if (running(state) || game.modes?.on) return;
    save.taught = 0;
    visit(LESSON.id);
  }

  /** Every mission, and how you stand with it. */
  const log = () => STORY.map((id, i) => ({ id, who: GIVER[id], done: !!(save.done & (1 << i)), active: !!running(state) && state.id === id, locked: !unlocked(i) }));

  return {
    places, pets, save, players, retry, relearn, log, lesson,
    get state() { return state; },
    get step() { return step(); },
    get hosting() { return hosting; },
    get gnomeCount() { return GNOMES; },
    targets: () => !running(state) ? [] : step().kind === 'fight' ? (lesson.thugs.length ? lesson.thugs : [step().at]) : targets(state, step(), game.clock),
    stepsFor: () => stepsFor(state),
    /** What the others need to hear from us. */
    note: () => ({ me: status(), ...(ask && { q: ask }), ...(hosting && state && { s: { ...state, held: Math.round(state.held * 10) / 10 } }) }),
    /** The clock has leapt, on going into a room: a mission under way keeps the time it had left. */
    shift(by) { if (running(state)) state.t0 += by; },
    update, offers, accept, waiting, nearCast, jobHere,
    start: id => request({ id, seed: 1 + Math.floor(random() * 60000) }),
    quit: () => request({ quit: true }),
  };
}
