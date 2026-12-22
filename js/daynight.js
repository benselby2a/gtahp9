// The time of day: a whole day passes in 24 minutes of the shared clock. No drawing here.
import { clamp } from './util.js';

export const DAY = { seconds: 24 * 60, dawn: 5, up: 7, dusk: 18, down: 20.5, start: 10 };

export const hourAt = clock => ((clock / DAY.seconds * 24) % 24 + 24) % 24;
/** 0 in broad daylight, 1 in the dead of night. */
export function darkness(hour) {
  if (hour >= DAY.up && hour <= DAY.dusk) return 0;
  if (hour > DAY.dusk) return clamp((hour - DAY.dusk) / (DAY.down - DAY.dusk), 0, 1);
  return clamp((DAY.up - hour) / (DAY.up - DAY.dawn), 0, 1);
}
/** Where the clock stands when a game starts alone: mid-morning. */
export const SOLO_START = DAY.start / 24 * DAY.seconds;
