// First-time help, in the first job of a new game (js/lesson.js) and then in mission 1: what to do next, and where. Gone for good once that job is
// done. No words and no drawing here: see HELP in noticetext.js.
import { running } from './missions.js';
import { GIVER } from './missiondata.js';
import { LESSON } from './lesson.js';

const STUCK = 4;        // seconds nearly still at the wheel before mentioning reverse

export function createHelp(game) {
  let still = 0;

  /** { say: a key of HELP, at: where to head, or null }, or null when there is nothing to add. */
  function next(dt, cardOpen) {
    const story = game.story, state = story.state, car = game.car;
    if (game.modes.on) return null;
    if (running(state) && state.id === LESSON.id) return story.lesson.next(dt);
    if (story.save.done && story.save.taught) return null;
    if (running(state)) {
      if (state.id !== 'train') return null;
      if (!car) return { say: state.step ? 'out' : 'car', at: story.lesson.nearestCar() };
      still = Math.hypot(car.vx, car.vy) < 0.8 ? still + dt : 0;
      return { say: still > STUCK ? 'stuck' : 'drive', at: story.targets()[0] || null };
    }
    const at = story.places.haunts.marjorie;
    if (cardOpen) return { say: 'take', at: null };
    if (story.nearCast() === GIVER.first) return { say: 'talk', at: null };
    return { say: story.save.taught ? 'next' : 'find', at };
  }
  return { next };
}
