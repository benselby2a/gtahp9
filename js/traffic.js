// The other drivers: who appears where, how they keep left, queue, give way and get round
// things, and how they find their way back after a knock. No drawing here.
// A slot is a car that can be in use or not; each player only ever creates traffic in their own.
import { rng, SEED, clamp, wrap } from './util.js';
import { createCar, overlaps, speedOf, TYPES } from './vehicles.js';
import { buildingAt } from './world.js';
import { createLanes } from './roads.js';
import { temper, delivery } from './drivers.js';
import { sirenOn } from './units.js';

export const PER_PLAYER = 24, SLOTS = PER_PLAYER * 4;
export const KINDS = ['hatch', 'suv', 'sport', 'van', 'taxi', 'delivery', 'bus', 'float', 'tractor', 'police', 'watch', 'ambulance', 'fire'];
// slots after the traffic's own, for police and rescue: seven for each player (see units.js)
export const UNIT_SLOTS = 28;
export const TRAFFIC = {
  want: 20,              // cars wanted near each player
  near: 170,             // what counts as near
  from: 90,              // no closer than this to anybody when they appear
  old: 320, newTown: 420,  // how far the Old Town and the New Town reach
  night: 0.3,            // and in the dead of night, anywhere
  outside: 0.5,          // share of the cars wanted when you are out of town
  quiet: 2,              // most of them on side streets out of town
  open: 135,             // the same when you can see down the road, from behind
  gone: 200,             // and removed beyond this
  unseen: 75,            // far enough away that nobody would see one vanish
  main: 13, side: 9,     // cruising speed
  accel: 3, brake: 8,
  slow: { bus: 10, float: 5, tractor: 6 },
};
const MIX = [['hatch', 30], ['suv', 18], ['sport', 6], ['van', 8], ['taxi', 8], ['delivery', 16], ['bus', 5], ['float', 4], ['tractor', 3]];
export const SHOPS = [['waitrose', 1], ['sainsburys', 1], ['dobbies', 1], ['greggs', 1], ['friar', 1], ['vinny', 1]].map(([id]) => id);

export function createTraffic(world, seed = SEED + 7) {
  const lanes = createLanes(world), random = rng(seed);
  const cars = Array.from({ length: SLOTS + UNIT_SLOTS }, (_, slot) => Object.assign(createCar('hatch', 0, 0, 0), {
    slot, unit: slot >= SLOTS, off: true, owner: 0, epoch: 0, rail: true, ai: null,
  }));
  const starts = lanes.links.filter(l => !l.dead && l.len > 8);
  const { church, station, waitrose } = world.map.pois;
  const towns = [[church.x, church.y, TRAFFIC.old], [(station.x + waitrose.x) / 2, (station.y + waitrose.y) / 2, TRAFFIC.newTown]];
  const inTown = (x, y) => towns.some(([tx, ty, r]) => Math.hypot(x - tx, y - ty) < r);
  const wanted = ctx => (ctx.want ?? TRAFFIC.want) * (inTown(ctx.me.x, ctx.me.y) ? 1 : TRAFFIC.outside);
  const onQuiet = c => !c.off && !c.unit && !c.ai.taken && !c.ai.link.main && !inTown(c.x, c.y);

  const choose = (link, ai, slot) => lanes.nextLink(link, slot * 256 + ai.serial, ai.kind === 'bus' ? o => o.main : null);

  /** Put a slot into use (or change what is in it). state says where on the roads it is. */
  function fill(car, state) {
    const { kind, colour, link, s, serial = 0 } = state;
    car.type = kind; car.spec = TYPES[kind]; car.colour = colour; car.off = false; car.driver = 'ai';
    car.rail = true; car.remote = false; car.bumped = false; car.control = null;
    car.hp = 100; car.burning = 0; car.wreck = false; car.pilot = null;
    car.ai = { kind, link: lanes.links[link], s, serial, v: 0, lat: 0, latWant: 0, odo: 0, passed: 0, wait: 0, knocked: 0, back: 0,
      mood: 0, moodTime: 0, line: 0, calm: 0, blocker: null, squeeze: 0, stuck: 0, from: 0, drop: 0, nextDrop: 8 + random() * 30, spilled: false };
    car.ai.next = choose(car.ai.link, car.ai, car.slot);
    car.ai.prev = null;
  }

  function place(car) {
    const ai = car.ai, p = lanes.pose(ai.link, ai.next, ai.prev, ai.s);
    Object.assign(car, { x: p.x - Math.sin(p.a) * ai.lat, y: p.y + Math.cos(p.a) * ai.lat, a: p.a, lv: ai.link.lv, vx: 0, vy: 0, w: 0 });
    car.px = car.x; car.py = car.y; car.pa = car.a; car.safe = { x: car.x, y: car.y, a: car.a };
  }

  function remove(car) {
    car.off = true; car.ai = null; car.driver = null; car.remote = false; car.rail = true; car.vx = car.vy = car.w = 0;
  }

  const active = () => cars.filter(c => !c.off);
  const nearestPlayer = (car, players) => players.reduce((d, p) => Math.min(d, Math.hypot(p.x - car.x, p.y - car.y)), Infinity);

  function pickKind() {
    let n = random() * MIX.reduce((t, m) => t + m[1], 0);
    for (const [kind, share] of MIX) if ((n -= share) < 0) return kind;
    return 'hatch';
  }

  /** Try once to start a new car somewhere near `ctx.me` that nobody is watching. */
  function spawn(ctx, from = TRAFFIC.from) {
    const first = (Math.max(1, ctx.id) - 1) * PER_PLAYER;
    const car = cars.slice(first, first + PER_PLAYER).find(c => c.off);
    if (!car) return false;
    for (let tries = 0; tries < 60; tries++) {
      const link = starts[Math.floor(random() * starts.length)];
      if (!link || Math.hypot(link.p[0][0] - ctx.me.x, link.p[0][1] - ctx.me.y) > TRAFFIC.near + link.len) continue;
      const s = random() * link.len;
      let kind = pickKind();
      if (kind === 'bus' && !link.main) kind = 'hatch';
      if ((kind === 'float' || kind === 'tractor') && link.rank > 2) kind = 'van';
      const pose = lanes.pose(link, null, null, s);
      const d = Math.hypot(pose.x - ctx.me.x, pose.y - ctx.me.y);
      if (d > TRAFFIC.near - 5 || ctx.players.some(p => Math.hypot(pose.x - p.x, pose.y - p.y) < from)) continue;
      if (ctx.cars.some(o => Math.hypot(o.x - pose.x, o.y - pose.y) < 14)) continue;
      // out of town the side streets stay quiet
      if (!link.main && !inTown(pose.x, pose.y) && cars.filter(c => onQuiet(c) && Math.hypot(c.x - ctx.me.x, c.y - ctx.me.y) < TRAFFIC.near).length >= TRAFFIC.quiet) continue;
      fill(car, { kind, colour: Math.floor(random() * 6), link: link.i, s, serial: Math.floor(random() * 256) });
      car.owner = ctx.id;
      car.epoch = (car.epoch + 1) & 255;
      place(car);
      car.ai.v = TRAFFIC.side * 0.6;
      ctx.cars.push(car);
      return true;
    }
    return false;
  }

  /** What is in the way: { gap, o, side, width, speed } for the nearest thing, or null. */
  function ahead(car, ctx, reach) {
    const ai = car.ai, cos = Math.cos(car.a), sin = Math.sin(car.a), len = car.spec.len / 2, wid = car.spec.wid / 2;
    let best = null;
    const look = (o, x, y, a, ol, ow, speed) => {
      const dx = x - car.x, dy = y - car.y;
      const f = dx * cos + dy * sin;
      if (f <= 0 || f > reach + len + ol) return;
      const side = -dx * sin + dy * cos;
      const c = Math.abs(Math.cos(a - car.a)), s = Math.abs(Math.sin(a - car.a));
      const long = c * ol + s * ow, width = s * ol + c * ow, need = wid + width + 0.15;
      // far off, what matters is the line we are steering for; close up, where we are now
      const shift = ai.latWant - ai.lat, gap = f - len - long;
      if (Math.abs(side - shift) >= need && (gap > 3 || Math.abs(side) >= need)) return;
      // already alongside: only a real squeeze stops us, the check after moving does the rest
      if (gap < 0 && Math.abs(side) > need - 0.5) return;
      // each in the other's way: the lower number goes first
      if (o.ai?.blocker === car && car.slot < o.slot && ai.wait > 2 && gap > 0.3) return;
      if (!best || gap < best.gap) best = { gap, o, f, side, width, long, speed };
    };
    for (const o of ctx.cars) {
      if (o === car || o.off || (ai.squeeze > 0 && o.ai && o.rail) || o.lv !== car.lv || Math.abs(o.x - car.x) > reach + 12 || Math.abs(o.y - car.y) > reach + 12) continue;
      look(o, o.x, o.y, o.a, o.spec.len / 2, o.spec.wid / 2, speedOf(o));
    }
    for (const p of ctx.people) {
      if (p.lv === car.lv && Math.abs(p.x - car.x) < reach + 8 && Math.abs(p.y - car.y) < reach + 8) look(p, p.x, p.y, car.a, 0.5, 0.5, 0);
    }
    return best;
  }

  /** Should we wait before the junction at the end of this road? Returns how far off the line is, or null. */
  function giveWay(car, ctx) {
    const ai = car.ai, link = ai.link, left = link.len - ai.s;
    const line = 5 + car.spec.len / 2;
    if (ai.wait > 7 || left > line + 6 + ai.v * 1.2 || left < line - 1 || !lanes.junction(link.to)) return null;
    const [nx, ny] = lanes.node(link.to);
    for (const o of ctx.cars) {
      if (o === car || o.off || o.lv !== car.lv) continue;
      const d = Math.hypot(o.x - nx, o.y - ny);
      if (d > 30) continue;
      const theirs = o.ai && !o.ai.taken ? o.ai : null, moving = speedOf(o) > 0.7;
      const coming = theirs && theirs.link.to === link.to, theirLeft = coming ? theirs.link.len - theirs.s : 0;
      // one at a time in the middle
      const exit = theirs && theirs.link === ai.next;
      if (d < line && o.driver && (moving || exit) && !(coming && theirLeft >= line - 1) && !(theirs && theirs.link === link)) return left - line;
      if (!coming || theirs.link === link || ai.wait > 4) continue;
      if (theirs.link.rank > link.rank && moving && theirLeft < 22) return left - line;
      // equals: the one with the lower number goes first
      if (theirs.link.rank === link.rank && theirLeft < line + 2 && theirLeft > line - 2 && o.slot < car.slot && ai.wait < 3) return left - line;
    }
    return null;
  }

  /** Is there room to pull out round something? Returns the line to take, or null. */
  function wayRound(car, ctx, block) {
    const ai = car.ai, link = ai.link, need = car.spec.wid / 2 + block.width + 0.45;
    const at = ai.lat + block.side;
    // across to the far kerb one way, half up the pavement the other
    const most = link.half + link.off - 0.8, least = -(link.half - link.off) - 1.2;
    const lines = [at + need, at - need].sort((a, b) => Math.abs(a) - Math.abs(b));
    const cos = Math.cos(car.a), sin = Math.sin(car.a);
    for (const line of lines) {
      if (line > most || line < least) continue;
      const along = block.f, x = car.x + cos * along - sin * (line - ai.lat), y = car.y + sin * along + cos * (line - ai.lat);
      if (car.lv === 0 && buildingAt(world, x, y)) continue;
      const oncoming = ctx.cars.some(o => {
        if (o === car || o === block.o || o.off || o.lv !== car.lv) return false;
        const dx = o.x - car.x, dy = o.y - car.y, f = dx * cos + dy * sin, side = -dx * sin + dy * cos - (line - ai.lat);
        if (f < -2 || Math.abs(side) > car.spec.wid / 2 + o.spec.wid / 2) return false;
        // anybody facing us is waiting to come through, moving or not
        const coming = Math.cos(o.a - car.a) < -0.3;
        return f < (coming && speedOf(o) > 0.5 ? 35 : block.f + block.long + car.spec.len * 2 + (coming ? 4 : 0));
      });
      if (!oncoming) return line;
    }
    return null;
  }

  function advance(car) {
    const ai = car.ai;
    while (ai.s > ai.link.len && ai.next) {
      ai.s -= ai.link.len;
      ai.prev = ai.link;
      ai.link = ai.next;
      ai.serial = (ai.serial + 1) & 255;
      ai.next = choose(ai.link, ai, car.slot);
    }
    ai.s = Math.min(ai.s, ai.link.len);
  }

  function turnRound(car) {
    const ai = car.ai, back = ai.link.back;
    if (!back) return;
    ai.s = Math.max(0, back.len - ai.s);
    ai.lat = ai.link.off + back.off - ai.lat;
    ai.link = back; ai.prev = null;
    ai.latWant = 0; ai.wait = 0;
    ai.next = choose(back, ai, car.slot);
  }

  /** On its line: kinematic, so it never snags on a wall. */
  function cruise(car, ctx, dt, events, sirens) {
    const ai = car.ai, link = ai.link;
    let limit = TRAFFIC.slow[ai.kind] || (link.main ? TRAFFIC.main : TRAFFIC.side);
    const here = lanes.pose(link, ai.next, ai.prev, ai.s), soon = lanes.pose(link, ai.next, ai.prev, ai.s + 5 + ai.v);
    limit = Math.min(limit, Math.max(3.5, limit * (1 - Math.abs(wrap(soon.a - here.a)) / 1.7)));

    // the last resort in a knot of traffic: everyone breathes in
    // counted by ground covered, so that backing and filling doesn't reset it
    if (Math.abs(ai.odo - ai.from) > 4) { ai.from = ai.odo; ai.stuck = 0; } else if (!ai.drop && !ai.mood) ai.stuck += dt;
    if (ai.stuck > 20 + car.slot % 8) { ai.squeeze = 4; ai.stuck = 8; }
    if (ai.squeeze > 0) ai.squeeze -= dt;
    const block = ahead(car, ctx, 8 + ai.v * 1.8);
    ai.blocker = block && block.gap < 6 && block.speed < 1 ? block.o : null;
    if (block) limit = Math.min(limit, block.speed * Math.max(0, Math.cos((block.o.a ?? car.a) - car.a)) + Math.sqrt(Math.max(0, block.gap - 1.5) * TRAFFIC.brake));
    const line = giveWay(car, ctx);
    if (line !== null) limit = Math.min(limit, Math.sqrt(Math.max(0, line) * TRAFFIC.brake));

    // get round what isn't going to move; a queue is just waited in
    if (block && block.speed < 0.5 && block.gap < 14 && block.o.spec) {
      const o = block.o, theirs = o.ai && !o.ai.taken;
      const stuck = !o.driver || (theirs && (o.ai.drop > 0 || o.ai.mood === 3 || !o.rail));
      if (stuck || (!theirs && ai.wait > 6) || (ai.wait > 15 && Math.cos(o.a - car.a) < 0.3)) {
        const round = wayRound(car, ctx, block);
        if (round !== null) {
          ai.latWant = round;
          ai.passed = ai.odo + block.f + block.long + car.spec.len / 2 + 1;
          limit = Math.max(limit, block.gap > 1 ? 2.5 : 0);
        }
      }
    }
    if (ai.latWant && ai.odo > ai.passed && !ai.drop) ai.latWant = 0;

    const errand = ai.kind === 'delivery' ? delivery(car, dt, random, ctx.cars) : null;
    if (errand) { ai.latWant = errand.lat; limit = Math.min(limit, errand.limit); }
    if (temper(car, ctx, dt, events)) limit = 0;
    // a siren coming: pull in, slowly and with much waving
    const siren = !ai.drop && sirens.some(o => o.lv === car.lv && Math.abs(o.x - car.x) < 30 && Math.abs(o.y - car.y) < 30);
    if (siren) { ai.latWant = -Math.max(0, link.half - link.off - 0.2); limit = Math.min(limit, 1.6); ai.yielding = 1.5; }
    else if (ai.yielding > 0 && (ai.yielding -= dt) <= 0) ai.latWant = 0;

    ai.v = limit > ai.v ? Math.min(limit, ai.v + TRAFFIC.accel * dt) : Math.max(limit, ai.v - TRAFFIC.brake * 2 * dt);
    // nose to nose with somebody: back up and let them sort themselves out
    if (ai.wait > 7 + car.slot % 6 && block?.o.ai && block.gap < 2 && !ai.back) ai.back = 2;
    // pulled out and met somebody: give it up and tuck back in
    if (ai.latWant > 0.5 && ai.wait > 1.5 && !ai.back && block?.o.ai && Math.cos(block.o.a - car.a) < -0.3) { ai.back = 2.5; ai.latWant = 0; }
    if (ai.back > 0) {
      ai.back = Math.max(0, ai.back - dt);
      ai.v = ai.s > 0.1 ? -2 : 0;
      if (!ai.back) ai.wait = 2;
    }
    const s = ai.s, lat = ai.lat, was = { x: car.x, y: car.y, a: car.a };
    ai.s += ai.v * dt;
    const want = clamp(ai.latWant - ai.lat, -1, 1), rate = ai.wait > 0 || Math.abs(ai.v) > 0.3 ? 1.1 + Math.abs(ai.v) * 0.15 : 0;
    ai.lat += want * Math.min(1, rate * dt * 2);
    const link0 = ai.link, serial0 = ai.serial, prev0 = ai.prev, next0 = ai.next;
    advance(car);
    const p = lanes.pose(ai.link, ai.next, ai.prev, ai.s);
    car.a = wrap(car.a + clamp(wrap(p.a - car.a), -5 * dt, 5 * dt));
    car.x = p.x - Math.sin(p.a) * ai.lat; car.y = p.y + Math.cos(p.a) * ai.lat;
    car.lv = ai.link.lv;

    // never move into something: that keeps everything outside everything else
    const hit = ctx.cars.some(o => o !== car && !o.off && !(ai.squeeze > 0 && o.ai && o.rail) && o.lv === car.lv && Math.abs(o.x - car.x) < 12 && Math.abs(o.y - car.y) < 12
      && overlaps(car, o, 0.1) && !overlaps({ ...was, spec: car.spec }, o, 0.1));
    if (hit) {
      Object.assign(car, was);
      Object.assign(ai, { s, lat, link: link0, serial: serial0, prev: prev0, next: next0, v: 0 });
      // alongside something: don't swing back into it yet
      if (Math.abs(ai.latWant - ai.lat) > 0.3 && !ai.drop) { ai.latWant = ai.lat; ai.passed = ai.odo + 3; }
    } else ai.odo += ai.v * dt;

    car.vx = (car.x - was.x) / dt; car.vy = (car.y - was.y) / dt; car.w = wrap(car.a - was.a) / dt;
    car.px = was.x; car.py = was.y; car.pa = was.a;
    car.safe.x = car.x; car.safe.y = car.y; car.safe.a = car.a;
    ai.wait = ai.v < 0.4 && !ai.drop ? ai.wait + dt : ai.v > 1.5 ? 0 : ai.wait;
    ai.s = Math.max(0, ai.s);
  }

  /** Knocked off its line: brake, then drive properly back to it. */
  function recover(car, ctx, dt, events) {
    const ai = car.ai, speed = speedOf(car);
    ai.knocked += dt;
    ai.latWant = ai.lat;
    const angry = temper(car, ctx, dt, events);
    car.control = { handbrake: true };
    if (angry || ai.knocked < 1.2 || speed > 4) return;
    let s = lanes.nearest(ai.link, car.x, car.y);
    if (s > ai.link.len - 3 && ai.next) { ai.s = ai.link.len + 0.1; advance(car); s = lanes.nearest(ai.link, car.x, car.y); }
    ai.s = s;
    const here = lanes.pose(ai.link, ai.next, ai.prev, s);
    const lat = -(car.x - here.x) * Math.sin(here.a) + (car.y - here.y) * Math.cos(here.a);
    const along = (car.x - here.x) * Math.cos(here.a) + (car.y - here.y) * Math.sin(here.a);
    if (Math.abs(lat) < 2.2 && Math.abs(along) < 2 && Math.abs(wrap(car.a - here.a)) < 0.3 && car.lv === ai.link.lv) {
      car.rail = true; car.control = null;
      Object.assign(ai, { s: clamp(s + along, 0, ai.link.len), lat, latWant: 0, v: speed, knocked: 0, back: 0, wait: 0 });
      return;
    }
    const to = lanes.pose(ai.link, ai.next, ai.prev, s + 7);
    const aim = Math.atan2(to.y - car.y, to.x - car.x);
    const block = ahead(car, ctx, 2);
    if (ai.back > 0) {
      ai.back -= dt;
      car.control = { throttle: -0.5, aim };
    } else if ((block && block.gap < 0.6) || (ai.knocked > 4 && speed < 0.3)) {
      ai.back = 1.2;
      ai.knocked = 1.2;
    } else car.control = { throttle: speed < 4 ? 0.35 : 0, aim };
    ai.wait += dt;
  }

  /**
   * One fixed step for the traffic this device looks after.
   * ctx: { id, me: {x,y}, players: [{x,y}], cars: everything solid, people: [{x,y,lv}], want }
   */
  function step(ctx, dt, events = []) {
    const sirens = ctx.cars.filter(sirenOn);
    for (const car of cars) {
      if (car.off || car.remote) continue;
      const ai = car.ai;
      // police and rescue are driven elsewhere
      if (car.unit && !ai.taken) continue;
      // taken by a player: nothing to think about, and it goes once left far behind
      if (ai.taken) {
        if (!car.driver && nearestPlayer(car, ctx.players) > TRAFFIC.gone) { car.gone = true; remove(car); }
        continue;
      }
      if (car.bumped && car.rail === false && !ai.knocked) ai.knocked = 0.01;
      if (car.rail) cruise(car, ctx, dt, events, sirens);
      else recover(car, ctx, dt, events);
      const d = nearestPlayer(car, ctx.players);
      if (d > TRAFFIC.gone || (ai.wait > 18 && d > TRAFFIC.unseen)) { car.gone = true; remove(car); continue; }
      if (ai.wait > 25 && car.rail && !ai.mood) turnRound(car);
    }
    const near = cars.filter(c => !c.off && !c.unit && !c.ai.taken && Math.hypot(c.x - ctx.me.x, c.y - ctx.me.y) < TRAFFIC.near).length;
    if (near < wanted(ctx) && ctx.spawning !== false) spawn(ctx, ctx.open ? TRAFFIC.open : TRAFFIC.from);
  }

  /** Fill the streets before anyone has looked. */
  function prefill(ctx) {
    for (let n = 0; n < wanted(ctx) * 3 && active().length < wanted(ctx); n++) spawn(ctx, 25);
  }

  /** Its driver has had enough of it: it stays where it is, as anybody's. */
  function abandon(car) {
    Object.assign(car.ai, { taken: true, mood: 0, drop: 0 });
    Object.assign(car, { rail: false, control: null, driver: null });
  }

  return { cars, lanes, inTown, active, step, prefill, spawn, fill, place, remove, abandon, clear: () => cars.forEach(remove) };
}
