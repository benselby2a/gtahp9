// The law, such as it is: a warden on foot, the Neighbourhood Watch in their 4x4s, police
// cars, officers, the police dog and, for the front page, a helicopter. No drawing here.
import { UNIT, SIREN } from './units.js';
import { steerTo, roadPath } from './pilot.js';
import { walled } from './pavements.js';
import { inSight } from './wanted.js';

export const LAW = {
  warden: 4.6, officer: 5.4, dog: 7.8,      // you sprint at 7
  chase: 19, watch: 15,                     // m/s
  arrest: 1.5, reach: 1.6,                  // seconds beside you while nearly still
  still: 2.2,                               // m/s that counts as nearly still
  hold: 4, scone: 9,                        // seconds the dog hangs on, and is busy with a scone
  cars: [0, 0, 0, 0, 2, 3],                 // police cars at each level
  heli: 13,                                 // how fast the searchlight moves
};
const HOMES = { police: 'police', watch: 'library' };

export function createPolice(game, units) {
  const state = { nearly: 0, heli: null, holding: 0, after: 0 };
  const wait = {};        // seconds before another of something turns up

  const pois = key => game.world.map.pois[key];
  const cool = (key, dt) => (wait[key] = (wait[key] || 0) - dt) <= 0;

  /** Keep a vehicle of ours in this slot, or send it away if it isn't wanted. */
  function vehicle(i, kind, wanted, ctx, dt) {
    const car = units.slot(i);
    if (!car || car.remote) return null;
    if (car.off) {
      if (!wanted || !cool('car' + i, dt)) return null;
      const at = units.arrival(kind, ctx.me, pois(HOMES[kind]), ctx.players, 100 + i * 8);
      if (!at) return null;
      wait['car' + i] = 6;
      return units.place(car, kind, at);
    }
    // stolen from under them: it is the player's now
    if (!units.mine(car)) return null;
    if (!wanted) { leave(car, ctx, dt); return null; }
    car.ai.line = SIREN;
    car.leaving = 0;
    return car;
  }

  function leave(car, ctx, dt) {
    car.ai.line = 0;
    car.roadblock = null;
    car.leaving = (car.leaving || 0) + dt;
    const d = Math.hypot(car.x - ctx.me.x, car.y - ctx.me.y) || 1;
    steerTo(game.world, car, { x: car.x + (car.x - ctx.me.x) / d * 150, y: car.y + (car.y - ctx.me.y) / d * 150, top: 10 }, dt, ctx.players);
    if (car.leaving > 15 || ctx.players.every(p => Math.hypot(p.x - car.x, p.y - car.y) > 70)) {
      units.remove(car);
      for (const f of units.feet.filter(f => f.car === car)) units.dropFoot(f);
    }
  }

  function chase(car, ctx, dt) {
    const me = ctx.me, out = units.feet.find(f => f.car === car && f.kind === 'officer');
    const d = Math.hypot(me.x - car.x, me.y - car.y);
    if (out) { car.control = { handbrake: true }; return; }
    // slow or on foot and close by: somebody gets out to have a word
    const stopped = ctx.speed < 4 && (ctx.foot ? d < 16 : d < 11);
    if (stopped && Math.hypot(car.vx, car.vy) < 8) {
      car.control = { handbrake: true };
      if (Math.hypot(car.vx, car.vy) < 2) { const at = units.doorOf(car); units.addFoot('officer', at.x, at.y, { car }); }
      return;
    }
    const lead = Math.min(1, d / 40);
    steerTo(game.world, car, { x: me.x + me.vx * lead, y: me.y + me.vy * lead, top: LAW.chase, stop: 7, ram: !ctx.foot }, dt, ctx.players);
  }

  function block(car, ctx, dt) {
    const me = ctx.me;
    // moved on once you have gone well past or elsewhere
    if (car.roadblock && Math.hypot(car.roadblock.x - me.x, car.roadblock.y - me.y) > 190) car.roadblock = null;
    car.roadblock ||= units.ahead(me, ctx.heading, ctx.players);
    if (!car.roadblock) return steerTo(game.world, car, { x: me.x, y: me.y, top: LAW.watch, stop: 14 }, dt, ctx.players);
    const b = car.roadblock, d = Math.hypot(b.x - car.x, b.y - car.y);
    if (d > 5) return steerTo(game.world, car, { x: b.x, y: b.y, top: LAW.watch, stop: 4 }, dt, ctx.players);
    car.control = { handbrake: true };
    // swing across the road once nobody is near enough to see it happen
    if (ctx.players.every(p => Math.hypot(p.x - car.x, p.y - car.y) > 45)) Object.assign(car, { a: b.a, pa: b.a, w: 0 });
  }

  /** Straight there if the way is clear, otherwise round by the road. */
  function wayTo(f, me, dt) {
    f.think = (f.think || 0) - dt;
    if (f.think <= 0) {
      f.think = 1.5;
      f.path = Math.hypot(me.x - f.x, me.y - f.y) > 6 && !(inSight(game.world, f.x, f.y, me.x, me.y, 90) && !walled(game.world, f.x, f.y, me.x, me.y))
        ? roadPath(game.world, f.x, f.y, me.x, me.y) : null;
      // don't go back to a junction already behind
      const p = f.path;
      while (p?.length > 1 && Math.hypot(p[1][0] - f.x, p[1][1] - f.y) < Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) + 2) p.shift();
    }
    while (f.path?.length && Math.hypot(f.path[0][0] - f.x, f.path[0][1] - f.y) < 3) f.path.shift();
    return f.path?.length ? { x: f.path[0][0], y: f.path[0][1] } : me;
  }

  function onFoot(f, ctx, dt) {
    if (f.down > 0) { f.down -= dt; f.px = f.x; f.py = f.y; f.speed = 0; return; }
    const me = ctx.me, d = Math.hypot(me.x - f.x, me.y - f.y);
    const away = f.kind === 'warden' ? ctx.stars < 2 : ctx.stars < 4;
    if (away || d > (f.kind === 'warden' ? 90 : 60)) {
      // back to the car, or off home
      if (f.car && !f.car.off && units.goFoot(f, f.car.x, f.car.y, LAW.officer, dt, 2) > 2 && d < 70) return;
      if (!f.car && d < 45) { units.goFoot(f, f.x * 2 - me.x, f.y * 2 - me.y, 2.5, dt); return; }
      wait[f.kind] = 8;
      return units.dropFoot(f);
    }
    // stuck somewhere far off: give up, and somebody fresh turns up
    if (d < (f.gained ?? Infinity) - 5 || d < 15) { f.gained = d; f.since = 0; }
    else if ((f.since = (f.since || 0) + dt) > 12) {
      wait[f.kind] = 1;
      return units.dropFoot(f);
    }
    if (f.kind === 'dog') {
      const scone = ctx.scones.find(s => Math.hypot(s.x - f.x, s.y - f.y) < 20);
      if (scone && !(f.busy > 0)) { f.busy = LAW.scone; f.scone = scone; }
      f.busy -= dt;
      if (f.busy > 0) { units.goFoot(f, f.scone.x, f.scone.y, LAW.dog, dt, 0.5); if (f.speed === 0) ctx.eat(f.scone); return; }
      f.held = d < 1.1 && ctx.foot ? (f.held || 0) + dt : Math.max(0, (f.held || 0) - dt);
      if (f.held > 0 && f.held < LAW.hold) state.holding = 0.1;
      // lets go for a breather, so that it can be got away from
      if (f.held >= LAW.hold) { f.busy = 3; f.scone = { x: f.x, y: f.y }; f.held = 0; }
      units.goFoot(f, me.x, me.y, LAW.dog, dt, 0.8);
      return;
    }
    const reach = ctx.foot ? LAW.reach : LAW.reach + ctx.wid / 2 + 0.6;
    const to = wayTo(f, me, dt);
    units.goFoot(f, to.x, to.y, f.kind === 'warden' ? LAW.warden : LAW.officer, dt, to !== me ? 0.3 : ctx.foot ? 1 : reach - 0.3);
    if (Math.hypot(me.x - f.x, me.y - f.y) < reach && ctx.speed < LAW.still && !ctx.safe) state.after += dt;
    else f.t = 0;
  }

  function helicopter(ctx, dt) {
    const me = ctx.me;
    if (ctx.stars < 5) {
      const h = state.heli;
      if (!h) return;
      h.x += 20 * dt; h.y -= 12 * dt;
      h.leaving = (h.leaving || 0) + dt;
      if (h.leaving > 5) state.heli = null;
      return;
    }
    const h = state.heli ||= { x: me.x - 80, y: me.y - 60, t: 0 };
    h.leaving = 0;
    h.t += dt;
    // loses you among the trees
    const lost = game.trouble.wanted.hidden(me.x, me.y);
    const tx = lost ? h.x + Math.cos(h.t) * 20 : me.x + Math.cos(h.t * 0.9) * 7, ty = lost ? h.y + Math.sin(h.t) * 20 : me.y + Math.sin(h.t * 0.9) * 7;
    const d = Math.hypot(tx - h.x, ty - h.y) || 1, go = Math.min(d, LAW.heli * dt * (d > 40 ? 2.5 : 1));
    h.x += (tx - h.x) / d * go; h.y += (ty - h.y) / d * go;
  }

  /**
   * One step. ctx: { me: {x,y,vx,vy}, foot, speed, heading, wid, stars, players, safe, scones, eat }
   * Returns true when you have been arrested.
   */
  function step(ctx, dt) {
    const stars = ctx.stars;
    state.holding = Math.max(0, state.holding - dt);
    // the warden, on foot, from two stars
    const warden = units.feet.find(f => f.kind === 'warden');
    if (!warden && stars >= 2 && stars < 4 && cool('warden', dt)) {
      const at = units.arrival('hatch', ctx.me, null, ctx.players, 60);
      if (at) units.addFoot('warden', at.x, at.y);
    }
    for (const i of UNIT.watch) {
      const car = vehicle(i, 'watch', stars >= 3 && (stars < 5 || i === UNIT.watch[0]), ctx, dt);
      if (car) block(car, ctx, dt);
    }
    UNIT.police.forEach((i, n) => {
      const car = vehicle(i, 'police', n < LAW.cars[stars], ctx, dt);
      if (!car) return;
      if (stars >= 5 && n === 2) block(car, ctx, dt); else chase(car, ctx, dt);
    });
    if (stars >= 4 && !units.feet.some(f => f.kind === 'dog') && cool('dog', dt)) {
      const from = units.feet.find(f => f.kind === 'officer');
      if (from) { units.addFoot('dog', from.x, from.y, { car: from.car }); wait.dog = 12; }
    }
    state.after = 0;
    for (const f of [...units.feet]) if (f.kind === 'warden' || f.kind === 'officer' || f.kind === 'dog') onFoot(f, ctx, dt);
    state.nearly = state.after > 0 ? state.nearly + dt : Math.max(0, state.nearly - dt * 2);
    helicopter(ctx, dt);
    return state.nearly >= LAW.arrest;
  }

  /** Has anybody got eyes on you? */
  function seeing(ctx) {
    const { x, y } = ctx.me, h = state.heli;
    if (h && ctx.stars >= 5 && Math.hypot(h.x - x, h.y - y) < 16 && !game.trouble.wanted.hidden(x, y)) return true;
    if (units.feet.some(f => !(f.down > 0) && ['warden', 'officer', 'dog'].includes(f.kind) && inSight(game.world, f.x, f.y, x, y, 40))) return true;
    return [...UNIT.watch, ...UNIT.police].some(i => {
      const c = units.slot(i);
      return units.mine(c) && c.ai.line & SIREN && inSight(game.world, c.x, c.y, x, y);
    });
  }

  return { state, step, seeing, reset() { state.nearly = state.holding = 0; state.heli = null; for (const k of Object.keys(wait)) delete wait[k]; } };
}
