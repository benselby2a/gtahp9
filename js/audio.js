// Just the horns, bumps and car alarms for now. Proper sound arrives in stage 6.
let ctx = null;

/** Browsers only allow sound after a tap or key press. */
export function unlock() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

/** Silence while nobody is playing; unlock() brings it back. */
export const hush = () => { ctx?.suspend().catch(() => {}); };

function tone(freq, start, length, volume, type = 'square', to = freq) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.linearRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + length);
}

export const bark = (loud = 1) => { tone(420, 0, 0.09, 0.06 * loud, 'sawtooth', 180); tone(400, 0.14, 0.09, 0.05 * loud, 'sawtooth', 170); };
export const horn = (loud = 1) => { tone(392, 0, 0.45, 0.12 * loud); tone(494, 0, 0.45, 0.1 * loud); };
export const beep = (loud = 1) => { tone(330, 0, 0.16, 0.08 * loud); tone(330, 0.22, 0.22, 0.08 * loud); };
export const thud = speed => tone(110, 0, 0.18, Math.min(0.25, speed / 60), 'sawtooth', 40);
export const alarm = () => { for (let i = 0; i < 4; i++) tone(880, i * 0.3, 0.15, 0.05, 'square', 660); };
export const siren = (loud = 1) => { tone(660, 0, 0.3, 0.05 * loud, 'triangle'); tone(880, 0.3, 0.3, 0.05 * loud, 'triangle'); };
export const whoosh = () => tone(300, 0, 0.12, 0.04, 'triangle', 90);
export const smack = () => tone(170, 0, 0.1, 0.14, 'square', 60);
export const boom = () => { tone(90, 0, 0.5, 0.25, 'sawtooth', 30); tone(200, 0, 0.2, 0.1, 'square', 40); };
export const fanfare = () => { tone(392, 0, 0.18, 0.07); tone(330, 0.2, 0.18, 0.07); tone(262, 0.4, 0.35, 0.07); };
