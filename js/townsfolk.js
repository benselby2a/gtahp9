// The people on the pavements: walking, getting out of the way, chatting and taking offence.
// Like the traffic, each player's device looks after the people nearest to it, in slots of its
// own. No drawing and no words here: a person only says which line, by number.
import { rng, SEED, wrap } from './util.js';
import { pushOut } from './people.js';
import { levelFor } from './world.js';
import { createPavements } from './pavements.js';
import { stepDog, stepGoose, tether, danger, clearOfCars, carsNear, ANIMALS } from './animals.js';
import { createDecks, SET, TRIGGERS } from './chatter.js';
import { struck, behave, fling, react as setAbout, DOWN, FIGHT } from './reactions.js';

export const PER_PLAYER = 32, SLOTS = PER_PLAYER * 4 + 1, GOOSE = SLOTS - 1;
export const FOLK = {
  want: 25, near: 90, gone: 125,
  // nobody appears or goes where a player could see it: metres on foot; in a car, at a
  // standstill and for each m/s; then how deep the ring beyond that is
  sight: 38, drive: 48, ahead: 1.1, fastest: 35, ring: 45,
  open: 80,                // how far off they start when you can see down the road
  mains: 0.15,             // most of your people who may be on a main road
  dogs: 0.18,              // share who have one with them
  loose: 3,                // most loose dogs near one player
  walk: 1.4, run: 2.8,
  talk: 2.5, leave: 4.5,   // metres to start a chat, and to give it up
  hold: 2.5,               // seconds you must stay with someone before they chat
  remark: 0.1, between: 20,   // share who say something in passing, and seconds between those
  law: 16, copter: 30,                 // metres at which a police car is remarked on
  say: 3,                  // seconds a line stays up
  dodge: 11,               // m/s: faster than this and most people can't get out of the way
};
/** A horn, and who minds. Lists go by temper, as below. */
export const HONK = {
  far: 14,                          // metres
  speak: [0.4, 0.7, 0.55, 0.85],    // share with something to say
  glare: 2.6,                       // seconds the cross ones stand and face you
  attack: [0, 0.01, 0, 0.12],       // share who come for you; more each time you have already annoyed them
};
/** 0 polite (most), 1 indignant, 2 nosy, 3 feisty. */
export const temperOf = seed => [0, 0, 0, 0, 1, 1, 2, 2, 3][seed % 9];
// how often each cause gets words out of them
const SPEAKS = { bumped: 0.35, followed: 1, nearly: 0.6 };
const WAIT = [0.3, 2.5, 1.4, 0.4];       // how long each will stand there before getting round you
export const IDLE = 0, TALK = 1;
/** How far off a player can see, or nearly: further the faster they drive. */
export const sightOf = p => p.open ? FOLK.open : p.foot === false ? FOLK.drive + Math.min(p.speed || 0, FOLK.fastest) * FOLK.ahead : FOLK.sight;
const reach = ctx => Math.max(FOLK.near, sightOf(ctx.players.find(p => p.id === ctx.id) || ctx.players[0]) + FOLK.ring);

export function createFolk(world, seed = SEED + 13) {
  const ground = createPavements(world), random = rng(seed), decks = createDecks(random);
  const list = Array.from({ length: SLOTS }, (_, slot) => ({ slot, off: true, owner: 0, epoch: 0, remote: false, lv: 0 }));
  const honks = [];

  function fill(w, { seed, dog = 0, loose = false, path = 0, s = 0, dir = 1, x, y }) {
    Object.assign(w, { off: false, gone: false, remote: false, seed, dog, loose, path, s, dir, x, y, px: x, py: y, a: 0, pa: 0, lv: 0, lat: 0, latT: 0,
      state: IDLE, set: 0, line: 0, part: 0, sayT: 0, target: 0, cool: 0, shoutCool: 0, cross: 0, crossT: 0, blocked: 0, ghost: 0, followed: 0, held: 0, met: false,
      stuck: 0, speed: 0, leap: null, shove: 0, hurt: 0, struck: 0, fly: null, rise: 0, downT: 0, timer: 0, punch: 0, rest: 0, hiss: 0, chased: 0, thug: false, irate: false, glare: 0, tough: 0, wander: 0, tx: x, ty: y, odd: (seed % 17) / 17,
      pet: dog ? { x, y, px: x, py: y, a: 0, leap: null, bark: 0, wander: 0, tx: x, ty: y, speed: 0 } : null });
  }
  const remove = w => { w.off = true; w.remote = false; w.pet = null; };
  const active = () => list.filter(w => !w.off);

  function say(w, set, line, time = FOLK.say, part = 0) {
    Object.assign(w, { set, line, part, sayT: time });
  }
  const speakGoose = g => say(g, SET.goose, decks.draw(SET.goose), 1.6);

  /** from: how near a player they may be put; left out, out of everybody's sight. */
  function spawn(ctx, from) {
    const first = (Math.max(1, ctx.id) - 1) * PER_PLAYER;
    const w = list.slice(first, first + PER_PLAYER).find(o => o.off);
    if (!w) return false;
    const around = reach(ctx), least = from ?? Math.min(...ctx.players.map(sightOf));
    const clear = (x, y) => !ctx.players.some(p => Math.hypot(x - p.x, y - p.y) < (from ?? sightOf(p))) && !list.some(o => !o.off && Math.hypot(o.x - x, o.y - y) < 4)
      && !ctx.cars.some(c => Math.hypot(c.x - x, c.y - y) < 4);
    const near = (x, y) => Math.hypot(x - ctx.me.x, y - ctx.me.y) < around - 5;
    const onMains = list.filter(o => !o.off && o.owner === ctx.id && !o.loose && ground.paths[o.path]?.main).length;
    const mainsFull = onMains >= (ctx.want ?? FOLK.want) * FOLK.mains;
    const looseHere = list.filter(o => !o.off && o.loose && Math.hypot(o.x - ctx.me.x, o.y - ctx.me.y) < around).length;
    for (let tries = 0; tries < 60; tries++) {
      const who = Math.floor(random() * 65536);
      if (looseHere < FOLK.loose && tries < 20 && random() < 0.5) {
        const a = random() * 6.3, d = least + random() * (around - least), x = ctx.me.x + Math.cos(a) * d, y = ctx.me.y + Math.sin(a) * d;
        if (!ground.openAt(x, y) || !clear(x, y)) continue;
        fill(w, { seed: who, dog: 1 + who % 4, loose: true, x, y });
      } else {
        const i = Math.floor(random() * ground.paths.length), path = ground.paths[i];
        if (!path || (path.main && mainsFull) || (!near(path.p[0], path.p[1]) && !near(path.p[path.p.length - 2], path.p[path.p.length - 1]))) continue;
        const s = random() * path.len, at = ground.pose(i, s);
        if (!near(at.x, at.y) || !clear(at.x, at.y)) continue;
        fill(w, { seed: who, dog: random() < FOLK.dogs ? 1 + who % 4 : 0, path: i, s, dir: random() < 0.5 ? 1 : -1, x: at.x, y: at.y });
      }
      w.owner = ctx.id;
      w.epoch = (w.epoch + 1) & 255;
      return true;
    }
    return false;
  }

  /** Somebody who has come for you, in one of our own places: the furthest makes way if all are taken. */
  function villain(id, x, y, tough, seed = 8) {
    const first = (Math.max(1, id) - 1) * PER_PLAYER, ours = list.slice(first, first + PER_PLAYER);
    const w = ours.find(o => o.off) || ours.reduce((a, b) => Math.hypot(b.x - x, b.y - y) > Math.hypot(a.x - x, a.y - y) ? b : a);
    const path = ground.paths.reduce((best, p, i) => { const d = Math.hypot(p.p[0] - x, p.p[1] - y); return d < best.d ? { d, i } : best; }, { d: Infinity, i: 0 }).i;
    fill(w, { seed, path, s: 0, x, y });      // 8, 17, 26: the feisty sort
    return Object.assign(w, { thug: true, tough, owner: id, epoch: (w.epoch + 1) & 255 });
  }

  function hatch(ctx) {
    if (ctx.spawning === false) return;
    const g = list[GOOSE], [x, y] = ANIMALS.goose.home;
    if (!g.off || !ctx.players.some(p => Math.hypot(p.x - x, p.y - y) < FOLK.gone)) return;
    if (ctx.players.some(p => Math.hypot(p.x - x - 25, p.y - y) < (ctx.starting ? 12 : sightOf(p)))) return;
    fill(g, { seed: 0, x: x + 25, y });
    g.owner = ctx.id;
    g.epoch = (g.epoch + 1) & 255;
  }

  /** Water from a passing car: whoever of ours is close enough gets it. */
  function soak(e) {
    for (const w of list) {
      if (w.off || w.remote || w.slot === GOOSE || w.state === TALK || w.set === SET.splashed && w.sayT > 0 || Math.hypot(w.x - e.x, w.y - e.y) > 4.5) continue;
      say(w, SET.splashed, decks.draw(SET.splashed));
      w.cool = 6; w.shoutCool = 25;
    }
  }

  /** Somebody has given them cause. */
  function provoke(w, trigger, player) {
    if (w.cool > 0 || w.state > IDLE) return;
    // most people let it go
    if (random() >= SPEAKS[trigger]) { w.cool = 4; return; }
    const t = temperOf(w.seed);
    w.cross = Math.min(3, w.cross + 1); w.crossT = 60; w.cool = 6; w.target = player.id;
    const set = SET.provoked;
    say(w, set, decks.draw(set, TRIGGERS.indexOf(trigger) * 4 + t));
    if (t === 3 && trigger !== 'followed') w.shove = 0.4;
  }

  /** Somebody has sounded a horn near them. Most let it go; some answer; hardly any come for you, and only one at a time. */
  function hears(w, h) {
    if (w.cool > 0 || w.state > IDLE || w.dog) return;
    const t = temperOf(w.seed);
    if (random() >= HONK.speak[t]) { w.cool = 3; return; }
    w.cross = Math.min(3, w.cross + 1); w.crossT = 60; w.cool = 5; w.target = h.id;
    w.a = Math.atan2(h.y - w.y, h.x - w.x);
    if (t === 1 || t === 3 || w.cross > 1) w.glare = HONK.glare;
    say(w, SET.provoked, decks.draw(SET.provoked, TRIGGERS.indexOf('honked') * 4 + t));
    if (random() < HONK.attack[t] * w.cross && !list.some(o => !o.off && o.state === FIGHT)) { setAbout(w, FIGHT, h); w.irate = true; }
  }

  /** Stand and talk to whoever has walked up. */
  function chat(w, player) {
    w.state = TALK; w.target = player.id; w.blocked = 0;
    if (w.cross > 1) { say(w, SET.excuse, decks.draw(SET.excuse)); w.state = IDLE; w.cool = 20; }
    else if (w.dog) say(w, SET.dog, decks.draw(SET.dog));
    else say(w, SET.chat, decks.draw(SET.chat));
  }

  function talking(w, players) {
    const p = players.find(o => o.id === w.target);
    if (!p || !p.foot || Math.hypot(p.x - w.x, p.y - w.y) > FOLK.leave) { w.state = IDLE; w.cool = 8; w.sayT = Math.min(w.sayT, 1); return; }
    w.a = Math.atan2(p.y - w.y, p.x - w.x);
    if (w.sayT > 0) return;
    if (w.set === SET.chat && w.part < 2) say(w, SET.chat, w.line, FOLK.say, w.part + 1);
    else if (w.set !== SET.excuse) say(w, SET.excuse, decks.draw(SET.excuse));
    else { w.state = IDLE; w.cool = 40; w.set = 0; }
  }

  /** Where they are trying to get to, and how fast. */
  function heading(w, dt) {
    if (w.loose) {
      const d = w.pet, far = Math.hypot(d.x - w.x, d.y - w.y);
      if (w.sayT <= -15 && far > 7) say(w, SET.dog, decks.draw(SET.dog));
      return { x: d.x, y: d.y, speed: far > 3 ? FOLK.run : 0 };
    }
    const path = ground.paths[w.path];
    let ahead = ground.pose(w.path, w.s + w.dir * 1.2);
    // on to the next one at the end, or back the way we came
    if (w.dir > 0 ? w.s >= path.len - 0.3 : w.s <= 0.3) {
      const next = path.next[w.dir > 0 ? 1 : 0];
      if (next.length) {
        // given the choice, they keep off the main roads
        const quiet = next.filter(o => !ground.paths[o.i].main), from = quiet.length ? quiet : next;
        const to = from[(w.seed + w.path) % from.length];
        w.path = to.i; w.dir = to.end ? -1 : 1; w.s = to.end ? ground.paths[to.i].len : 0;
      } else w.dir = -w.dir;
      ahead = ground.pose(w.path, w.s + w.dir * 1.2);
    }
    const lat = w.lat + (w.odd - 0.5) * 0.6;
    const x = ahead.x - ahead.uy * lat, y = ahead.y + ahead.ux * lat;
    // only move the mark on once they have nearly caught it up
    if (Math.hypot(x - w.x, y - w.y) < 2.2 + Math.abs(lat)) w.s = Math.max(0, Math.min(ground.paths[w.path].len, w.s + w.dir * FOLK.walk * dt));
    return { x, y, speed: FOLK.walk * (0.85 + w.odd * 0.3) };
  }

  /** Set about, or mobbing somebody: nothing else is on their mind. */
  function react(w, ctx, dt) {
    w.sayT -= dt;
    w.px = w.x; w.py = w.y; w.pa = w.a;
    const goal = !(w.state !== DOWN && w.fly) && behave(w, ctx.players, dt);
    if (goal) {
      const d = Math.hypot(goal.x - w.x, goal.y - w.y) || 1, a = Math.atan2(goal.y - w.y, goal.x - w.x);
      const step = Math.min(d, goal.speed * dt);
      w.x += Math.cos(a) * step; w.y += Math.sin(a) * step;
      w.a = a;
    }
    if (w.fly) {
      w.x += w.fly.x * dt; w.y += w.fly.y * dt;
      pushOut(world, w, []);
      if ((w.fly.t -= dt) <= 0) w.fly = null;
    }
    if (w.state !== DOWN) {
      const flee = danger(w.x, w.y, ctx.cars, 0.7);
      if (flee) { w.x += flee.x * 6 * dt; w.y += flee.y * 6 * dt; }
      pushOut(world, w, ctx.cars);
      clearOfCars(w, ctx.cars);
    }
    w.speed = Math.hypot(w.x - w.px, w.y - w.py) / dt;
    if (w.state === IDLE) { w.irate = false; if (!w.loose) w.s = ground.nearest(w.path, w.x, w.y); }
  }

  // a player tearing along is often too quick for them; the traffic never is
  const tooFast = (w, car) => {
    const speed = Math.hypot(car.vx, car.vy);
    return (car.driver === 'player' || car.driver === 'peer') && speed > FOLK.dodge && (w.seed + Math.floor(speed)) % 3 > 0;
  };

  /** Somebody has hit one of ours. by: { id, x, y }. Returns true if that knocked them out. */
  const strike = (w, power, by) => struck(w, power, by, temperOf(w.seed), (o, set, group) => say(o, set, decks.draw(set, group)));

  function walkOne(w, ctx, dt) {
    w.cool -= dt; w.shoutCool -= dt; w.latT -= dt; w.ghost -= dt;
    if (w.latT <= 0) w.lat = 0;
    if (w.crossT > 0 && (w.crossT -= dt) <= 0) w.cross = 0;
    if (w.state >= DOWN) return react(w, ctx, dt);
    if (w.rise > 0) { w.rise -= dt; w.px = w.x; w.py = w.y; w.pa = w.a; w.speed = 0; return; }
    const onFoot = ctx.players.filter(p => p.foot && !p.lv && Math.abs(p.x - w.x) < 8 && Math.abs(p.y - w.y) < 8);

    // out of the way of traffic first
    const flee = danger(w.x, w.y, ctx.cars, 0.7);
    if (flee && !w.leap && !tooFast(w, flee.car)) {
      w.leap = { x: flee.x * 6, y: flee.y * 6, t: 0.3 };
      const driver = ctx.players.find(p => !p.foot && Math.hypot(p.x - flee.car.x, p.y - flee.car.y) < 3);
      if (driver) { w.state = IDLE; provoke(w, 'nearly', driver); }
    }
    // a shout at anybody tearing past
    if (w.shoutCool <= 0 && w.state === IDLE && w.sayT <= 0) {
      const car = ctx.players.find(p => !p.foot && p.speed > 8 && Math.hypot(p.x - w.x, p.y - w.y) < 11);
      if (car) { w.shoutCool = 25; if (random() < 0.2 && ctx.quiet <= 0) { ctx.quiet = 8; say(w, SET.passing, decks.draw(SET.passing)); } }
    }
    // and a word about any police car that turns up
    if (w.shoutCool <= 0 && w.state === IDLE && w.sayT <= 0 && ctx.law.some(c => Math.hypot(c.x - w.x, c.y - w.y) < FOLK.law)) {
      w.shoutCool = 25;
      if (random() < 0.4 && ctx.quiet <= 0) { ctx.quiet = 8; say(w, SET.rozzers, decks.draw(SET.rozzers)); }
    }
    if (w.shoutCool <= 0 && w.state === IDLE && w.sayT <= 0 && ctx.heli && Math.hypot(ctx.heli.x - w.x, ctx.heli.y - w.y) < FOLK.copter) {
      w.shoutCool = 25;
      if (random() < 0.4 && ctx.quiet <= 0) { ctx.quiet = 6; say(w, SET.copter, decks.draw(SET.copter)); }
    }
    for (const h of honks) if (Math.hypot(h.x - w.x, h.y - w.y) < HONK.far) hears(w, h);
    for (const p of onFoot) if (p.speed > 1 && Math.hypot(p.x - w.x, p.y - w.y) < 0.7 && w.ghost <= 0) provoke(w, 'bumped', p);

    // a chat takes staying with them; otherwise just the odd word in passing
    const near = onFoot.find(p => Math.hypot(p.x - w.x, p.y - w.y) < FOLK.talk && p.speed < 4.5);
    w.held = near ? w.held + dt : Math.max(0, w.held - dt * 2);
    if (near && !w.met) {
      w.met = true;
      if (w.cool <= 0 && w.sayT <= 0 && ctx.remarkQuiet <= 0 && random() < FOLK.remark) { ctx.remarkQuiet = FOLK.between; say(w, SET.remark, decks.draw(SET.remark)); }
    } else if (!w.held) w.met = false;
    if (w.state === IDLE && near && w.held >= FOLK.hold && w.cool <= 0 && !w.leap) chat(w, near);
    w.sayT -= dt;
    if (w.state === TALK) talking(w, ctx.players);

    w.px = w.x; w.py = w.y; w.pa = w.a;
    const goal = w.state === TALK ? null : heading(w, dt);
    let speed = goal?.speed || 0, ux = 0, uy = 0;
    if (w.glare > 0) { w.glare -= dt; speed = 0; }
    if (goal) {
      const d = Math.hypot(goal.x - w.x, goal.y - w.y) || 1;
      ux = (goal.x - w.x) / d; uy = (goal.y - w.y) / d;
    }
    // somebody standing in the way
    const inWay = speed && w.ghost <= 0 && onFoot.find(p => {
      const dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy);
      return d < 1.5 && dx * ux + dy * uy > d * 0.3;
    });
    if (inWay) {
      const t = temperOf(w.seed), was = w.blocked;
      w.blocked += dt;
      // only if you go on being in the way
      if (was < 1.2 && w.blocked >= 1.2 && w.sayT <= 0) { w.target = inWay.id; say(w, SET.blocked, decks.draw(SET.blocked, t)); }
      if (w.blocked < WAIT[t]) speed = 0;
      else if (w.latT <= 0) {
        w.lat = (inWay.x - w.x) * -uy + (inWay.y - w.y) * ux > 0 ? -1.3 : 1.3;
        w.latT = 2.5;
        if (t === 3) { w.shove = 0.4; w.target = inWay.id; w.ghost = 1.5; }
      }
      // no room to go round: push past
      if (w.blocked > 3.2) { w.ghost = 2.5; w.blocked = 0; }
    } else w.blocked = Math.max(0, w.blocked - dt * 0.5);
    // being followed
    const tail = speed && onFoot.find(p => p.speed > 0.8 && Math.hypot(p.x - w.x, p.y - w.y) < 6 && (p.x - w.x) * ux + (p.y - w.y) * uy < 0);
    w.followed = tail ? w.followed + dt : 0;
    if (w.followed > 8) { w.followed = -20; provoke(w, 'followed', tail); }

    if (w.leap) {
      w.x += w.leap.x * dt; w.y += w.leap.y * dt;
      if ((w.leap.t -= dt) <= 0) w.leap = null;
      speed = 6;
    } else if (speed) {
      w.x += ux * speed * dt; w.y += uy * speed * dt;
      w.a = wrap(w.a + wrap(Math.atan2(uy, ux) - w.a) * Math.min(1, dt * 8));
    }
    pushOut(world, w, ctx.cars);
    clearOfCars(w, ctx.cars);
    w.lv = levelFor(world, 0, w.x, w.y, w.a, false) && 0;
    w.speed = Math.hypot(w.x - w.px, w.y - w.py) / dt;
    // caught on something: turn about
    w.stuck = speed && w.speed < speed * 0.25 ? w.stuck + dt : 0;
    if (w.stuck > 1.5 && !w.loose) { w.dir = -w.dir; w.stuck = 0; w.s = ground.nearest(w.path, w.x, w.y); }
  }

  /**
   * One fixed step. ctx: { id, me, players: [{id,x,y,lv,foot,speed}], cars, loose, want, spawning }
   * Everybody's dogs are moved here too, and our own player is shoved if somebody has had enough.
   */
  function step(ctx, dt, events = []) {
    ctx.quiet = (step.quiet = (step.quiet || 0) - dt);
    ctx.remarkQuiet = (step.remark = (step.remark || 0) - dt);
    for (const e of events) if (e.type === 'splash') soak(e);
    const every = ctx.cars; ctx.law = every.filter(c => c.type === 'police' && !c.off && c.driver);
    const near = carsNear(every);
    for (const w of list) {
      if (w.off) continue;
      ctx.cars = near(w.x, w.y);
      if (!w.remote) {
        w.shove = Math.max(0, w.shove - dt);
        if (w.slot === GOOSE) {
          w.sayT -= dt; w.px = w.x; w.py = w.y; w.pa = w.a;
          stepGoose(world, w, ctx.players, ctx.cars, ctx.loose, dt, events, speakGoose);
          pushOut(world, w, ctx.cars);
          clearOfCars(w, ctx.cars);
        } else walkOne(w, ctx, dt);
        const unseen = ctx.players.every(p => Math.hypot(p.x - w.x, p.y - w.y) > Math.max(FOLK.gone, sightOf(p) + FOLK.ring + 35));
        if (unseen) { w.gone = true; remove(w); continue; }
      }
      if (w.pet && (!w.remote || !w.loose)) stepDog(world, w, ctx.cars, ctx.loose, dt, events);
      else if (w.pet) clearOfCars(w.pet, ctx.cars);
      // the shove lands on whoever it was meant for, on their own device
      if (w.shove > 0 && w.target === ctx.id && !w.shoved) { w.shoved = true; events.push({ type: 'shove', x: w.x, y: w.y, goose: w.slot === GOOSE, soft: w.thug }); }
      else if (!(w.shove > 0)) w.shoved = false;
    }
    ctx.cars = every;
    step.quiet = ctx.quiet;
    step.remark = ctx.remarkQuiet;
    honks.length = 0;
    hatch(ctx);
    const here = list.filter(w => !w.off && w.slot !== GOOSE && Math.hypot(w.x - ctx.me.x, w.y - ctx.me.y) < reach(ctx)).length;
    if (here < (ctx.want ?? FOLK.want) && ctx.spawning !== false) spawn(ctx);
  }

  function prefill(ctx) {
    for (let n = 0; n < (ctx.want ?? FOLK.want) * 3 && active().length < (ctx.want ?? FOLK.want); n++) spawn({ ...ctx, starting: true }, 8);
  }

  return { list, ground, decks, step, prefill, spawn, villain, fill, remove, active, strike, fling, tether: w => tether(world, w),
    honk: (x, y, id) => honks.push({ x, y, id }), clear: () => list.forEach(remove) };
}
