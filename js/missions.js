// Judges a mission as it runs. The state is small and plain, so that the player in charge can
// send it to the others and whoever takes over can carry on from it. No drawing here.
//
// players: [{ id, x, y, foot, car, hp, speed, stars, out, knocks, seen, wrecked, beat }]
//   beat: the man they were to fight is down;
//   car is the kind of vehicle they are in, or null; seen is the step they last caught up with.

export const stamp = s => `${s.n}:${s.step}`;

/** A new run. n counts runs, so that each can be told from the last. */
export const startRun = (id, seed, n, clock) => ({ n, id, seed, step: 0, t0: clock, bits: 0, held: 0, hp: 0, by: 0, knocks: {}, result: '', why: '' });
export const running = s => !!s && !s.result;

/** Where somebody on the run is, after going a distance along a route of [x, y] pairs. */
export function along(route, d) {
  for (let i = 1; i < route.length; i++) {
    const [ax, ay] = route[i - 1], [bx, by] = route[i], len = Math.hypot(bx - ax, by - ay);
    if (d <= len && len > 0) return { x: ax + (bx - ax) * d / len, y: ay + (by - ay) * d / len, a: Math.atan2(by - ay, bx - ax), done: false };
    d -= len;
  }
  const [x, y] = route[route.length - 1];
  return { x, y, a: 0, done: true };
}

export const HEAD_START = 2;
export const COUNTDOWN = 3;
/** Where a rival in a race is. n is which of them, so that they line up side by side. */
export function rival(state, step, n, clock) {
  const gone = Math.max(0, clock - state.t0 - COUNTDOWN) * step.rivals[n].speed, at = along(step.route, gone);
  const side = (n - 1) * 2.4;
  return { ...at, x: at.x - Math.sin(at.a) * side, y: at.y + Math.cos(at.a) * side, gone };
}
export const runner = (state, step, clock) => along(step.route, Math.max(0, clock - state.t0 - HEAD_START) * step.speed);

/** The spots still to be reached, for markers and the maps. */
export function targets(state, step, clock) {
  if (!running(state)) return [];
  if (step.kind === 'goto') return step.r > 1000 ? [] : [step.at];
  if (step.kind === 'collect') return step.points.filter((_, i) => !(state.bits & (1 << i)));
  if (step.kind === 'path') return step.points.slice(state.bits, state.bits + 1);
  if (step.kind === 'chase') return [runner(state, step, clock)];
  return [];
}

const suits = (step, p) => !p.out
  && (!step.foot || p.foot)
  && (!step.car || (!p.foot && (step.car === true || p.car === step.car)))
  && (!step.stop || p.speed < 2.5);
const within = (p, at, r) => Math.hypot(p.x - at.x, p.y - at.y) <= r;

function finish(state, result, why = '') {
  state.result = result;
  state.why = why;
}
export const quit = state => { if (running(state)) finish(state, 'failed', 'quit'); };

function advance(state, steps, clock) {
  state.step++;
  if (state.step >= steps.length) {
    state.step = steps.length - 1;
    return finish(state, 'won');
  }
  Object.assign(state, { t0: clock, bits: 0, held: 0, knocks: {} });
}

/** One look at how it is going. Changes the state in place. */
/** Jobs that can't be done without wheels: losing the car loses these. */
export const onWheels = steps => steps.some(s => s.car || s.kind === 'take' || s.kind === 'path' || s.kind === 'chase');

export function judge(state, steps, players, clock, dt) {
  if (!running(state)) return;
  const step = steps[state.step];
  if (players.length && players.every(p => p.out)) return finish(state, 'failed', 'out');
  // somebody else in a sound car can carry on with it
  if (onWheels(steps) && players.some(p => p.wrecked) && !players.some(p => !p.out && !p.foot && !p.wrecked)) return finish(state, 'failed', 'wrecked');
  if (step.limit && clock - state.t0 > step.limit) return finish(state, 'failed', 'time');
  for (const p of players) {
    if (p.out || p.foot) continue;
    if (step.careful) {
      state.knocks[p.id] ??= p.knocks || 0;
      if ((p.knocks || 0) !== state.knocks[p.id]) return finish(state, 'failed', 'spilled');
    }
    if (step.unscratched && p.car === 'suv' && p.hp < state.hp) return finish(state, 'failed', 'scratched');
    if (step.unscratched && p.car === 'suv') state.hp = p.hp;      // it mends as you go
  }

  const able = players.filter(p => suits(step, p));
  if (step.kind === 'goto') {
    const there = able.find(p => within(p, step.at, step.r));
    if (!there) return;
    if (step.hold && (state.held += dt) < step.hold) return;
    if (step.carry) state.by = there.id;
    advance(state, steps, clock);
  } else if (step.kind === 'collect') {
    step.points.forEach((at, i) => { if (able.some(p => within(p, at, step.r))) state.bits |= 1 << i; });
    if (state.bits === (1 << step.points.length) - 1) advance(state, steps, clock);
  } else if (step.kind === 'path') {
    const racing = step.rivals && clock - state.t0 >= COUNTDOWN;
    if (step.rivals && !racing) return;
    if (able.some(p => within(p, step.points[state.bits], step.r))) state.bits++;
    if (state.bits >= step.points.length) advance(state, steps, clock);
    else if (racing && step.rivals.some((_, n) => rival(state, step, n, clock).done)) finish(state, 'failed', 'beaten');
  } else if (step.kind === 'take') {
    const driver = able.find(p => !p.foot && step.types.includes(p.car));
    if (!driver) return;
    state.hp = driver.hp;
    state.by = driver.id;
    advance(state, steps, clock);
  } else if (step.kind === 'escape') {
    // wait until everyone has been given their stars before looking to see that they've gone
    if (clock - state.t0 > 3 && players.every(p => p.out || (p.seen === stamp(state) && !p.stars))) advance(state, steps, clock);
  } else if (step.kind === 'fight') {
    if (players.some(p => p.beat)) advance(state, steps, clock);
  } else if (step.kind === 'chase') {
    const him = runner(state, step, clock);
    if (able.some(p => within(p, him, step.r)) && clock - state.t0 > HEAD_START) state.held += dt;
    if (state.held >= step.need) advance(state, steps, clock);
    else if (him.done) finish(state, 'failed', 'gone');
  }
}
