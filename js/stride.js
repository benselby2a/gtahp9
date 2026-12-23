// Where feet go as somebody walks or runs, and how a leg bends to put them there. A planted foot
// stays exactly where it was put: the body passes over it. No drawing here, and nothing random.
// Lengths are the figure's own (it is drawn 1.25 times larger); angles are in radians.
import { clamp, lerp } from './util.js';

export const LEG = { thigh: 0.36, shin: 0.34, hip: 0.8, ankle: 0.1 }, SIZE = 1.25;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// speed in m/s: how far a foot is carried past while planted, and the share of the time it is down
const AT = [[0, 0.2, 0.7], [1.3, 0.46, 0.62], [4, 0.6, 0.4], [7.4, 0.68, 0.28], [12, 0.7, 0.24]];
/** { reach, down, cycle }: cycle is the metres covered by a left and a right step. */
export function strideAt(speed) {
  let i = 1;
  while (i < AT.length - 1 && AT[i][0] < speed) i++;
  const [a, b] = [AT[i - 1], AT[i]], k = clamp((speed - a[0]) / (b[0] - a[0]), 0, 1);
  const reach = lerp(a[1], b[1], k), down = lerp(a[2], b[2], k);
  return { reach, down, cycle: reach / down * SIZE };
}

/** A foot at q (0 to 1) of its cycle, from the hip: { x forwards, y above the ground, tip: toes up }. */
export function footAt(q, { reach, down }, run, out) {
  q -= Math.floor(q);
  const heel = lerp(0.075, 0.1, run), off = 0.75, land = lerp(0.3, 0.06, run);
  if (q < down) {
    const u = q / down, up = ease((u - 0.62) / 0.38);
    out.x = reach * (0.5 - u); out.y = heel * up;
    out.tip = land * (1 - ease(u / 0.18)) - off * up;
  } else {
    // the heel swings up behind, the knee drives through, and the leg reaches out to land
    const u = (q - down) / (1 - down), lift = lerp(0.07, 0.3, run);
    out.x = reach * (ease(u) - 0.5) + lerp(0.03, 0.06, run) * Math.sin(Math.PI * u);
    out.y = heel * (1 - ease(u * 1.5)) + lift * Math.sin(Math.PI * u ** 0.8);
    out.tip = lerp(-off, land, ease(u * 1.25));
  }
  return out;
}

/** Bends a leg so that the ankle is x in front of the hip and `drop` below it: { hip, knee }. */
export function bend(x, drop, out) {
  const { thigh: a, shin: b } = LEG, d = clamp(Math.hypot(x, drop), 0.2, (a + b) * 0.9995);
  const top = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), inside = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  out.hip = Math.atan2(x, drop) + top; out.knee = inside - Math.PI;
  return out;
}
