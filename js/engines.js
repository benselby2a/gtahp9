// The sounds that carry on: your engine, the nearest other one, and tyres letting go.
import { desk } from './audio.js';
import { speedOf } from './vehicles.js';

const GEARS = [0, 7, 13, 21, 45];        // m/s where each gear starts

/** How hard the engine is turning, 0 to 1, with a drop at each gear change. */
export function revs(speed) {
  let g = 1;
  while (g < GEARS.length - 1 && speed > GEARS[g]) g++;
  return 0.25 + 0.75 * Math.min(1, (speed - GEARS[g - 1] * 0.6) / (GEARS[g] - GEARS[g - 1] * 0.6));
}

export function createEngines(game) {
  let made = null;
  function voice(ctx, out) {
    const osc = ctx.createOscillator(), sub = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = 'sawtooth'; sub.type = 'square';
    filter.type = 'lowpass';
    gain.gain.value = 0;
    osc.connect(filter); sub.connect(filter);
    filter.connect(gain).connect(out);
    osc.start(); sub.start();
    return (pitch, volume) => {
      const t = ctx.currentTime;
      gain.gain.setTargetAtTime(volume, t, 0.08);
      if (!volume) return;
      osc.frequency.setTargetAtTime(pitch, t, 0.05);
      sub.frequency.setTargetAtTime(pitch / 2.02, t, 0.05);
      filter.frequency.setTargetAtTime(pitch * 5, t, 0.05);
    };
  }
  function build() {
    const d = desk();
    if (!d) return null;
    const src = d.ctx.createBufferSource(), filter = d.ctx.createBiquadFilter(), gain = d.ctx.createGain();
    src.buffer = d.hiss; src.loop = true;
    filter.type = 'bandpass'; filter.frequency.value = 1800; filter.Q.value = 3;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(d.sfx);
    src.start();
    return { mine: voice(d.ctx, d.sfx), other: voice(d.ctx, d.sfx), skid: v => gain.gain.setTargetAtTime(v, d.ctx.currentTime, 0.05) };
  }

  /** quiet: a menu is up or the game has stopped. */
  return function update(quiet) {
    made ||= build();
    if (!made) return;
    const car = quiet ? null : game.car;
    if (car) {
      const speed = speedOf(car), deep = car.spec.len > 5 ? 0.7 : 1;
      made.mine((48 + 95 * revs(speed)) * deep, 0.035 + Math.min(0.03, speed / 700));
      const slide = Math.abs(-car.vx * Math.sin(car.a) + car.vy * Math.cos(car.a));
      made.skid(slide > 4 ? Math.min(0.12, (slide - 4) / 60) : 0);
    } else { made.mine(0, 0); made.skid(0); }
    const me = game.car || game.person;
    let near = null, d = 35;
    if (!quiet) for (const c of game.all) {
      if (c === game.car || c.off || !c.driver || c.spec.toy || Math.abs(c.x - me.x) > d || Math.abs(c.y - me.y) > d) continue;
      const n = Math.hypot(c.x - me.x, c.y - me.y);
      if (n < d) { d = n; near = c; }
    }
    made.other(near ? 45 + 80 * revs(speedOf(near)) : 0, near ? 0.03 * (1 - d / 35) : 0);
  };
}
