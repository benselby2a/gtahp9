// Turning ten updates a second into smooth movement, drawn a little in the past.
import { wrap, lerp } from './util.js';

export const DELAY = 150;       // ms behind the newest we could have
const REACH = 200;              // how far we guess ahead when an update is late

/** One sender's clock. Turns their times into ours, using the quickest message seen lately. */
export function clock() {
  let offset = null;
  return {
    hear(time, now) { offset = offset === null ? now - time : Math.min(offset + 1, now - time); },
    at: now => now - offset - DELAY,      // the moment in their time to draw
  };
}

export function track() {
  const samples = [];
  return {
    add(s) {
      if (samples.length && s.time <= samples[samples.length - 1].time) return;
      samples.push(s);
      if (samples.length > 20) samples.shift();
    },
    get last() { return samples[samples.length - 1]; },
    at(t) {
      while (samples.length > 2 && samples[1].time <= t) samples.shift();
      const [a, b] = samples;
      if (!a) return null;
      if (!b || t <= a.time) return t > a.time ? ahead(a, t) : a;
      if (t >= b.time) return ahead(b, t);
      const k = (t - a.time) / (b.time - a.time);
      return { ...b, x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), a: wrap(a.a + wrap(b.a - a.a) * k) };
    },
  };
}

function ahead(s, t) {
  const dt = Math.min(t - s.time, REACH) / 1000;
  return { ...s, x: s.x + (s.vx || 0) * dt, y: s.y + (s.vy || 0) * dt };
}
