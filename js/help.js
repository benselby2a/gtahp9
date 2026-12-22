// First-time help, inside mission 1: what to do next, and where. Gone for good once that job is
// done. No words and no drawing here: see HELP in noticetext.js.
import { running } from './missions.js';

const STUCK = 4;        // seconds nearly still at the wheel before mentioning reverse

export function createHelp(game) {
  let still = 0;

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

  /** { say: a key of HELP, at: where to head, or null }, or null when there is nothing to add. */
  function next(dt, cardOpen) {
    const story = game.story, state = story.state, car = game.car;
    if (story.save.done || game.modes.on) return null;
    if (running(state)) {
      if (state.id !== 'train') return null;
      if (!car) return { say: state.step ? 'out' : 'car', at: nearestCar() };
      still = Math.hypot(car.vx, car.vy) < 0.8 ? still + dt : 0;
      return { say: still > STUCK ? 'stuck' : 'drive', at: story.targets()[0] || null };
    }
    const at = story.places.haunts.marjorie;
    if (cardOpen) return { say: 'take', at: null };
    if (story.nearCast() === 'marjorie') return { say: 'talk', at: null };
    return { say: 'find', at };
  }
  return { next };
}
