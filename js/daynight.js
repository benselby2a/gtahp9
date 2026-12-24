// The time of day: a whole day passes in 24 minutes of the shared clock, a minute to the hour, so that nobody plays for long without seeing the night. No drawing here.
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

const SUN = { rise: 4.8, set: 20.7, low: 0.38, high: 0.95 };      // hours, and radians above the ground
/** Which way the sun is, as [east, up, south]: it crosses from east to west by way of the south. */
export function sunAt(hour) {
  const t = clamp((hour - SUN.rise) / (SUN.set - SUN.rise), 0, 1), round = t * Math.PI, up = SUN.low + (SUN.high - SUN.low) * Math.sin(round);
  return [Math.cos(round) * Math.cos(up), Math.sin(up), (0.25 + 0.75 * Math.sin(round)) * Math.cos(up)].map((v, _, a) => v / Math.hypot(...a));
}
/** The hour to light the town by when someone has asked for it always to be day. */
export const daytime = hour => 8 + hour / 24 * 9;
