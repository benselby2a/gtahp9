// The sounds that carry on: your engine, the nearest others, the nearest siren, and tyres letting go.
// An engine is two recordings, ticking over and working, mixed and sped up as the revs rise.
import { desk } from './audio.js';
import { speedOf } from './vehicles.js';
import { sirenOn } from './units.js';
import { ENGINES, ENGINE_OF, SIREN, TURN, LEAD, placed } from './sounds.js';

const GEARS = [0, 7, 13, 21, 45];        // m/s where each gear starts
export const MIX = { mine: 0.55, other: 0.45, cruise: 0.35, skid: 0.3, siren: 0.3, others: 2, near: 45, wail: 130, sound: 200 };      // sound: m/s, slower than life so that you notice it pass. cruise: how hard anybody else's engine is taken to be working

/** How hard the engine is turning, 0 to 1, with a drop at each gear change. work: 1 with your foot down, 0 coasting, when it all but ticks over. */
export function revs(speed, work = 1) {
  let g = 1;
  while (g < GEARS.length - 1 && speed > GEARS[g]) g++;
  return 0.25 + 0.75 * (0.25 + 0.75 * work) * Math.min(1, (speed - GEARS[g - 1] * 0.6) / (GEARS[g] - GEARS[g - 1] * 0.6));
}

/** How to play a kind of engine at these revs: how fast each recording goes, and how much of each. */
export function mixOf(kind, r) {
  const e = ENGINES[kind], fires = e.low + (e.top - e.low) * Math.max(0, (r - 0.25) / 0.75);
  // no recording is stretched further than it has to be
  const run = e.idle[0] === e.run[0] ? 0 : Math.max(0, Math.min(1, (fires - e.idle[1] * 1.05) / (e.run[1] * 0.95 - e.idle[1] * 1.05)));
  return { idle: { loud: Math.cos(run * Math.PI / 2) * e.loud, rate: fires / e.idle[1] }, run: { loud: Math.sin(run * Math.PI / 2) * e.loud, rate: fires / e.run[1] } };
}

export function createEngines(game) {
  let made = null, eased = 0, gain = 0, wasSpeed = 0;

  /** One recording going round, at no volume until asked. */
  function loop(d, name, to) {
    const src = d.ctx.createBufferSource(), gain = d.ctx.createGain();
    src.buffer = d.ready.get(name);
    src.loop = true;
    src.loopStart = LEAD;
    src.loopEnd = LEAD + TURN;
    gain.gain.value = 0;
    src.connect(gain).connect(to);
    src.start(0, LEAD + Math.random() * TURN);
    return { src, set(loud, rate) { const t = d.ctx.currentTime; gain.gain.setTargetAtTime(loud, t, 0.07); if (loud) src.playbackRate.setTargetAtTime(rate, t, 0.06); } };
  }

  /** Something that can be heard from a place. */
  function voice(d) {
    const dull = d.ctx.createBiquadFilter(), pan = d.ctx.createStereoPanner?.();
    dull.type = 'lowpass';
    if (pan) dull.connect(pan).connect(d.out); else dull.connect(d.out);
    let kind = null, loops = null;
    return {
      place(clear, side) { const t = d.ctx.currentTime; dull.frequency.setTargetAtTime(clear, t, 0.1); pan?.pan.setTargetAtTime(side, t, 0.1); },
      engine(next, r, loud) {
        if (!loud) return loops?.forEach(l => l.set(0, 1));
        if (kind !== next) {
          loops?.forEach(l => { l.set(0, 1); l.src.stop(d.ctx.currentTime + 0.4); });
          const e = ENGINES[kind = next];
          loops = [loop(d, e.idle[0], dull), loop(d, e.run[0], dull)];
        }
        const m = mixOf(kind, r);
        loops[0].set(m.idle.loud * loud, m.idle.rate);
        loops[1].set(m.run.loud * loud, m.run.rate);
      },
      one(name, loud, rate) { loops ||= [loop(d, name, dull)]; loops[0].set(loud, rate); },
    };
  }

  function build() {
    const d = desk();
    // all of them, or wait: a loop can't be given its recording later
    if (!d || !['skid', ...Object.values(ENGINES).flatMap(e => [e.idle[0], e.run[0]])].every(n => d.ready.has(n))) return null;
    return { d, mine: voice(d), skid: voice(d), siren: voice(d), others: Array.from({ length: MIX.others }, () => ({ v: voice(d), car: null })) };
  }

  /** quiet: a menu is up or the game has stopped. */
  return function update(quiet, dt = 1 / 60) {
    made ||= build();
    if (!made) return;
    const { ear } = made.d, car = quiet ? null : game.car;
    if (car) {
      const speed = speedOf(car);
      // evened out first: a fast screen draws some frames in which nothing has moved
      gain += ((speed - wasSpeed) / Math.max(dt, 0.001) - gain) * Math.min(1, dt * 8);
      wasSpeed = speed;
      // it strains as you speed up and eases as you lift off
      eased += (Math.max(0, Math.min(1, gain / 5)) - eased) * Math.min(1, dt * 6);
      made.mine.place(1400 + 9000 * eased + 120 * speed, 0);
      made.mine.engine(ENGINE_OF[car.type] || 'small', revs(speed, eased), MIX.mine * (0.3 + 0.7 * eased));
      const slide = Math.abs(-car.vx * Math.sin(car.a) + car.vy * Math.cos(car.a)), k = Math.min(1, Math.max(0, (slide - 4) / 8));
      made.skid.place(9000, 0);
      made.skid.one('skid', MIX.skid * k, 0.9 + 0.2 * k);
    } else { made.mine.engine(null, 0, 0); made.skid.one('skid', 0, 1); eased = gain = wasSpeed = 0; }

    // the nearest few others; whoever is being heard keeps their place, so that nobody swaps voices
    const near = [];
    let wail = null, wailAt = MIX.wail;
    if (!quiet) for (const c of game.all) {
      const d = Math.hypot(c.x - ear.x, c.y - ear.y);
      if (d < wailAt && sirenOn(c)) { wailAt = d; wail = c; }
      if (c !== car && !c.off && c.driver && !c.spec.toy && c !== game.ride && d < MIX.near) near.push([d, c]);
    }
    near.sort((a, b) => a[0] - b[0]).splice(MIX.others);
    if (!quiet && game.ride) near[MIX.others - 1] = [0, game.ride];
    const wanted = near.filter(Boolean).map(n => n[1]);
    for (const o of made.others) if (!wanted.includes(o.car)) o.car = null;
    for (const c of wanted) if (!made.others.some(o => o.car === c)) { const free = made.others.find(o => !o.car); if (free) free.car = c; }
    for (const { v, car: c } of made.others) {
      if (!c) { v.engine(null, 0, 0); continue; }
      const at = placed(c.x - ear.x, c.y - ear.y, MIX.near, ear.yaw);
      v.place(at.clear, at.pan);
      v.engine(ENGINE_OF[c.type] || 'small', revs(speedOf(c), MIX.cruise), MIX.other * at.loud);
    }
    if (wail && made.d.ready.has('siren')) {
      // higher coming towards you, lower going away
      const me = game.car || game.ride || game.person, dx = wail.x - ear.x, dy = wail.y - ear.y, d = Math.hypot(dx, dy) || 1;
      const away = ((wail.vx - me.vx) * dx + (wail.vy - me.vy) * dy) / d, at = placed(dx, dy, MIX.wail, ear.yaw);
      made.siren.place(at.clear, at.pan);
      made.siren.one('siren', MIX.siren * (wail === car ? 0.5 : at.loud), SIREN * Math.max(0.85, Math.min(1.15, 1 - away / MIX.sound)));
    } else if (made.d.ready.has('siren')) made.siren.one('siren', 0, 1);
  };
}
