// All sound is made here, from oscillators and noise: no audio files. Engines are engines.js.
import { watch } from './settings.js';

let ctx = null, sfx = null, hiss = null, volume = 0.8;
const apply = () => { if (ctx) sfx.gain.value = volume; };
watch(s => { volume = s.sound; apply(); });

/** Browsers only allow sound after a tap or key press. */
export function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      sfx = ctx.createGain();
      sfx.connect(ctx.destination);
      // one second of hiss, for crashes, skids and drums
      hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      apply();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

/** Silence while nobody is playing; unlock() brings it back. */
export const hush = () => { ctx?.suspend().catch(() => {}); };

/** What the longer-running sounds plug into, or null before the first tap. */
export const desk = () => ctx && { ctx, sfx, hiss };

/** One note. at is seconds from now; to is where the pitch slides to. */
function tone(freq, at, length, loud, type = 'square', to = freq) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.linearRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(sfx);
  osc.start(t);
  osc.stop(t + length);
}
/** A burst of hiss through a filter: the crunch in a crash, the tick of a drum. */
function noise(at, length, loud, freq, type = 'lowpass') {
  if (!ctx) return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), gain = ctx.createGain(), t = ctx.currentTime + at;
  src.buffer = hiss;
  f.type = type; f.frequency.value = freq;
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  src.connect(f).connect(gain).connect(sfx);
  src.start(t, Math.random() * (1 - length));
  src.stop(t + length);
}

export const bark = (loud = 1) => { tone(420, 0, 0.09, 0.06 * loud, 'sawtooth', 180); tone(400, 0.14, 0.09, 0.05 * loud, 'sawtooth', 170); };
export const horn = (loud = 1) => { tone(392, 0, 0.45, 0.12 * loud); tone(494, 0, 0.45, 0.1 * loud); };
export const beep = (loud = 1) => { tone(330, 0, 0.16, 0.08 * loud); tone(330, 0.22, 0.22, 0.08 * loud); };
export function crash(speed) {
  const hard = Math.min(1, speed / 25);
  tone(110, 0, 0.18, 0.08 + 0.17 * hard, 'sawtooth', 40);
  noise(0, 0.12 + 0.25 * hard, 0.1 + 0.3 * hard, 900 + 2200 * hard);
  if (speed > 9) noise(0.05, 0.25, 0.07, 3500, 'highpass');     // glass and trim
}
export const splash = () => noise(0, 0.3, 0.12, 1400, 'bandpass');
export const alarm = () => { for (let i = 0; i < 4; i++) tone(880, i * 0.3, 0.15, 0.05, 'square', 660); };
export const siren = (loud = 1) => { tone(660, 0, 0.3, 0.05 * loud, 'triangle'); tone(880, 0.3, 0.3, 0.05 * loud, 'triangle'); };
export const whoosh = () => noise(0, 0.14, 0.09, 900, 'bandpass');
export const smack = () => { tone(170, 0, 0.1, 0.14, 'square', 60); noise(0, 0.06, 0.15, 2000); tone(95, 0, 0.13, 0.22, 'sine', 40); };
export const footstep = run => { noise(0, 0.05, run ? 0.05 : 0.022, run ? 620 : 420); if (run) tone(80, 0, 0.05, 0.03, 'sine', 50); };
export const boom = () => { tone(90, 0, 0.5, 0.25, 'sawtooth', 30); noise(0, 0.6, 0.35, 700); };
export const fanfare = () => { tone(392, 0, 0.18, 0.07); tone(330, 0.2, 0.18, 0.07); tone(262, 0.4, 0.35, 0.07); };
