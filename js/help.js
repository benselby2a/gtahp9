// First-time help, in the first job of a new game (js/lesson.js) and then in mission 1: what to do next, and where. Gone for good once that job is
// done. No words and no drawing here: see HELP in noticetext.js.
import { running } from './missions.js';
import { GIVER } from './missiondata.js';
import { LESSON } from './lesson.js';
import { settings } from './settings.js';

const LOOK = 6;        // seconds the camera is mentioned for, first of all, unless you try it sooner

export function createHelp(game) {
  let looked = 0, was = null;
  /** { say: a key of HELP, at: where to head, or null }, or null when there is nothing to add. playing: not still at the menus. */
  function next(dt, cardOpen, playing = true) {
    const story = game.story, state = story.state, car = game.car;
    if (game.modes.on) return null;
    if (running(state) && state.id === LESSON.id) return story.lesson.next(dt);
    if (story.save.done && story.save.taught) return null;
    if (running(state)) {
      if (state.id !== 'train') return null;
      if (!car) return { say: state.step ? 'out' : 'car', at: story.lesson.nearestCar() };
      return { say: 'drive', at: story.targets()[0] || null };
    }
    const at = story.places.haunts.marjorie;
    if (cardOpen) return { say: 'take', at: null };
    if (playing && !story.save.taught && looked < LOOK) {
      was ??= settings.view;
      looked = settings.view === was ? looked + dt : LOOK;
      if (looked < LOOK) return { say: 'camera', at };
    }
    if (story.nearCast() === GIVER.first) return { say: 'talk', at: null };
    return { say: story.save.taught ? 'next' : 'find', at };
  }
  return { next };
}
