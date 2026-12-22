// The ambulance and the fire engine: one of each per player, sent to whoever that device
// looks after who is out cold, and to its burning cars. No drawing here.
import { UNIT, SIREN, WATER } from './units.js';
import { steerTo, onRoadNear } from './pilot.js';
import { DOWN, getUp } from './reactions.js';

export const RESCUE = {
  speed: 17,
  stop: { ambulance: 9, fire: 12 },   // how close they pull up
  treat: 2.5, douse: 3.5,             // seconds of work
  spray: 18,                          // reach of the water
  give: 50,                           // seconds before they are moved up to the job
  walk: 3.2,
};
const HOMES = { ambulance: 'medical', fire: 'holtspur' };

export function createRescue(game, units) {
  const jobs = { ambulance: null, fire: null };

  const downed = () => game.folk.list.filter(w => !w.off && !w.remote && w.state === DOWN);
  const burning = () => game.all.filter(c => !c.off && !c.remote && c.burning > 0);
  const stillThere = (kind, t) => kind === 'ambulance' ? !t.off && !t.remote && t.state === DOWN : !t.off && !t.remote && t.burning > 0;

  function call(kind, ctx) {
    const list = kind === 'ambulance' ? downed() : burning();
    if (!list.length) return;
    const near = o => Math.hypot(o.x - ctx.me.x, o.y - ctx.me.y);
    const target = list.sort((a, b) => near(a) - near(b))[0];
    const car = units.slot(UNIT[kind][0]);
    if (!car || car.remote) return;
    if (car.off) {
      const at = units.arrival(kind, target, game.world.map.pois[HOMES[kind]], ctx.players, 90);
      if (!at) return;
      units.place(car, kind, at);
    } else if (!units.mine(car)) return;
    jobs[kind] = { car, target, age: 0, work: 0, crew: null, done: false };
  }

  /** Sent home: drive off, and vanish once out of the way. */
  function leave(kind, job, ctx, dt) {
    const car = job.car;
    car.ai.line = 0;
    job.gone = (job.gone || 0) + dt;
    const d = Math.hypot(car.x - job.from.x, car.y - job.from.y) || 1;
    steerTo(game.world, car, { x: car.x + (car.x - job.from.x) / d * 120, y: car.y + (car.y - job.from.y) / d * 120, top: 11 }, dt, ctx.players);
    // somebody else needs them
    if ((kind === 'ambulance' ? downed() : burning()).length && job.gone > 2) jobs[kind] = null;
    else if (job.gone > 14 || ctx.players.every(p => Math.hypot(p.x - car.x, p.y - car.y) > 60)) { units.remove(car); jobs[kind] = null; }
  }

  function attend(kind, ctx, dt) {
    const job = jobs[kind];
    if (!job) return call(kind, ctx);
    const { car, target } = job;
    // stolen, or blown up: that is the end of that one
    if (car.off || !units.mine(car)) { if (job.crew) units.dropFoot(job.crew); jobs[kind] = null; return; }
    if (job.done) return leave(kind, job, ctx, dt);
    const finish = () => {
      job.done = true;
      job.from = { x: target.x, y: target.y };
      if (job.crew) { units.dropFoot(job.crew); job.crew = null; }
      car.ai.line = 0;
    };
    if (!stillThere(kind, target)) return finish();

    job.age += dt;
    car.ai.line = SIREN;
    const spot = onRoadNear(game.world, target.x, target.y);
    const d = Math.hypot(target.x - car.x, target.y - car.y);
    const arrived = d < RESCUE.stop[kind] + 4 || Math.hypot(spot.x - car.x, spot.y - car.y) < 6;
    if (!arrived && !job.crew) {
      steerTo(game.world, car, { x: spot.x, y: spot.y, top: RESCUE.speed, stop: 4 }, dt, ctx.players);
      if (job.age > RESCUE.give) {
        Object.assign(car, { x: spot.x, y: spot.y, px: spot.x, py: spot.y, a: spot.a, pa: spot.a, vx: 0, vy: 0, safe: { x: spot.x, y: spot.y, a: spot.a } });
        car.pilot = null;
      }
      return;
    }
    car.control = { handbrake: true };
    const who = kind === 'ambulance' ? 'medic' : 'fireman';
    if (!job.crew) {
      const at = units.doorOf(car);
      job.crew = units.addFoot(who, at.x, at.y);
    }
    const crew = job.crew, far = Math.hypot(target.x - crew.x, target.y - crew.y);
    const reach = kind === 'ambulance' ? 1.3 : 6;
    if (far > reach && crew.t < 12) { crew.t += dt; units.goFoot(crew, target.x, target.y, RESCUE.walk, dt, reach - 0.2); }
    else {
      crew.px = crew.x; crew.py = crew.y; crew.speed = 0;
      crew.a = Math.atan2(target.y - crew.y, target.x - crew.x);
      job.work += dt;
      if (kind === 'fire') { car.ai.line = SIREN | WATER; car.spray = target; }
      if (job.work > (kind === 'ambulance' ? RESCUE.treat : RESCUE.douse)) {
        if (kind === 'ambulance') getUp(target, true);
        else { target.burning = 0; target.hp = 0; target.wreck = true; }
        finish();
      }
    }
  }

  return {
    jobs,
    step(ctx, dt) { attend('ambulance', ctx, dt); attend('fire', ctx, dt); },
    reset() { jobs.ambulance = jobs.fire = null; },
  };
}
