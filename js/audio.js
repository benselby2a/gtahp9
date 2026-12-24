// Plays the recordings in sounds/ from where they happen. What there is to play is in sounds.js;
// engines, sirens and skids, which carry on, are engines.js.
import { watch } from './settings.js';
import { SOUNDS, HORNS, recordings, placed } from './sounds.js';

// An iPhone's silent switch silences the game: this says that it is only a game, not a music player.
try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* not offered */ }

let ctx = null, out = null, volume = 0.8;
const files = new Map(), ready = new Map(), last = new Map();      // name: bytes on their way; name: decoded; sound: the one just used
const ear = { x: 0, y: 0, yaw: 0 };
const apply = () => { if (ctx) out.gain.value = volume; };
watch(s => { volume = s.mute ? 0 : s.sound; apply(); });

// fetched at once, so that they are there by the first tap; one that fails is simply silent
for (const name of recordings()) {
  const bytes = fetch(new URL(`../sounds/${name}.mp3`, import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  files.set(name, bytes);
}

/** Browsers only allow sound after a tap or key press. */
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createGain();
      // several loud things at once are squeezed, not broken up
      const limit = ctx.createDynamicsCompressor();
      Object.entries({ threshold: -10, knee: 8, ratio: 12, attack: 0.003, release: 0.2 }).forEach(([k, v]) => { limit[k].value = v; });
      out.connect(limit).connect(ctx.destination);
      for (const [name, bytes] of files) bytes.then(b => b && ctx.decodeAudioData(b, s => ready.set(name, s), () => {}));
      apply();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

/** Silence while nobody is playing; unlock() brings it back. */
export const hush = () => { ctx?.suspend().catch(() => {}); };

/** What the sounds that carry on plug into, or null before the first tap. */
export const desk = () => ctx && { ctx, out, ready, ear };

/** Where you are listening from, and which way the camera is turned. */
export const listen = (x, y, yaw) => { Object.assign(ear, { x, y, yaw }); };

/** at: { x, y } in the town, or nothing for a sound of your own. more: { loud, rate, after (seconds), far }. */
function start(name, spec, at, more = {}) {
  const sample = ready.get(name);
  if (!ctx || ctx.state !== 'running' || !sample) return;
  const heard = at ? placed(at.x - ear.x, at.y - ear.y, more.far || spec.far || 50, ear.yaw) : { loud: 1, pan: 0 };
  const loud = spec.loud * (more.loud ?? 1) * heard.loud;
  if (loud < 0.004) return;
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = sample;
  src.playbackRate.value = (more.rate || 1) * (1 + (Math.random() * 2 - 1) * (spec.vary || 0));
  gain.gain.value = loud;
  let end = src.connect(gain);
  if (at) {
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = heard.clear;
    end = end.connect(dull);
    if (ctx.createStereoPanner) { const pan = ctx.createStereoPanner(); pan.pan.value = heard.pan; end = end.connect(pan); }
  }
  end.connect(out);
  src.start(ctx.currentTime + (more.after || 0));
}

export function play(sound, at, more) {
  const spec = SOUNDS[sound], from = spec.files.filter(f => spec.files.length < 2 || f !== last.get(sound));
  const name = from[Math.floor(Math.random() * from.length)];
  last.set(sound, name);
  start(name, spec, at, more);
}

/** The radio switched on, as it finds the station, or off with a short burst. Made here: it is only noise. */
export function crackle(on) {
  if (!ctx || ctx.state !== 'running') return;
  const long = on ? 0.75 : 0.28, t = ctx.currentTime, rate = ctx.sampleRate;
  const hiss = ctx.createBuffer(1, Math.ceil(long * rate), rate), wave = hiss.getChannelData(0);
  let level = 1;
  for (let i = 0; i < wave.length; i++) {
    if (i % 400 === 0) level = 0.45 + Math.random() * 0.55;      // it comes and goes
    wave[i] = (Math.random() * 2 - 1) * level + (Math.random() < 0.0008 ? Math.random() * 2 - 1 : 0);
  }
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = hiss;
  Object.assign(band, { type: 'bandpass' });
  band.Q.value = 0.7;
  band.frequency.setValueAtTime(on ? 900 : 2600, t);
  band.frequency.exponentialRampToValueAtTime(on ? 3200 : 700, t + long);
  gain.gain.setValueAtTime(0.35, t);
  gain.gain.setValueAtTime(0.35, t + long * 0.6);
  gain.gain.linearRampToValueAtTime(0, t + long);
  src.connect(band).connect(gain).connect(out);
  src.start();
}

/** A car's horn: each kind has its own. */
export function horn(type, at, more = {}) {
  const [name, rate] = HORNS[type] || HORNS.other;
  start(name, { loud: 0.4, far: 80 }, at, { ...more, rate: rate * (more.rate || 1) });
}
export const alarm = at => { for (let i = 0; i < 4; i++) horn('other', at, { after: i * 0.75, loud: 0.6, rate: 1.12 }); };

export function crash(speed, at) {
  const hard = Math.min(1, speed / 22);
  play('crash', at, { loud: 0.3 + 0.7 * hard, rate: 1.15 - 0.3 * hard });
  if (hard > 0.3) play('thump', at, { loud: hard });
  if (speed > 11) play('glass', at, { loud: 0.4 + 0.6 * hard, after: 0.05 });
}
