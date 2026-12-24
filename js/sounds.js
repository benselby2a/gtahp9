// Every sound in the game: which recordings it uses, how loud, and how far off it can be heard.
// The recordings are in sounds/ (from tools/build_sounds.py; who made them is in sounds/CREDITS.md).
// No page and no audio here, so it can be tested. Playing them is audio.js; engines are engines.js.

// files: one is picked each time, never the same twice running. loud: 0 to 1. vary: how much the
// pitch wanders, so that no two are quite alike. far: metres at which it has faded away.
export const SOUNDS = {
  step: { files: ['step1', 'step2', 'step3'], loud: 0.32, vary: 0.08 },
  crash: { files: ['crash1', 'crash2', 'crash3'], loud: 0.6, vary: 0.12, far: 70 },
  glass: { files: ['glass1', 'glass2', 'glass3'], loud: 0.4, vary: 0.08, far: 60 },
  thump: { files: ['thump'], loud: 0.7, vary: 0.1, far: 70 },
  boom: { files: ['boom'], loud: 0.9, vary: 0.06, far: 130 },
  splash: { files: ['splash'], loud: 0.4, vary: 0.12, far: 25 },
  swing: { files: ['swing1', 'swing2'], loud: 0.35, vary: 0.1 },
  smack: { files: ['smack1', 'smack2', 'smack3'], loud: 0.65, vary: 0.1, far: 40 },
  splat: { files: ['splat'], loud: 0.5, vary: 0.12, far: 40 },
  bark: { files: ['bark1', 'bark2'], loud: 0.5, vary: 0.12, far: 35 },
  door: { files: ['door'], loud: 0.45, vary: 0.05 },
  fix: { files: ['fix'], loud: 0.5, vary: 0 },
  shop: { files: ['shop'], loud: 0.35, vary: 0.02 },
  coins: { files: ['coins'], loud: 0.4, vary: 0.03 },
  gnome: { files: ['gnome'], loud: 0.5, vary: 0 },
  win: { files: ['win'], loud: 0.6, vary: 0 },
  lose: { files: ['lose'], loud: 0.45, vary: 0 },
  tap: { files: ['tap'], loud: 0.25, vary: 0.03 },
};

/** Sounds that go round and round: seconds in one turn of each recording. */
export const TURN = 2;
/** The siren's two notes take 1.46 seconds, and were stretched to fill its turn: this puts them back. */
export const SIREN = 1.37;
/** What the builder adds at each end of a loop, so that the join never shows. */
export const LEAD = 0.2;

// Each engine is two recordings, ticking over and working: [file, how many times a second it fires in
// the recording]. low and top: how often it fires ticking over and flat out, which is what gives each
// its character. loud: beside the others.
export const ENGINES = {
  classic: { idle: ['beetle_idle', 39], run: ['beetle_run', 65], low: 37, top: 108, loud: 1 },
  small: { idle: ['small_run', 43], run: ['small_run', 43], low: 36, top: 92, loud: 0.9 },
  growl: { idle: ['big_run', 70], run: ['big_run', 70], low: 50, top: 135, loud: 1.1 },
  van: { idle: ['big_run', 70], run: ['big_run', 70], low: 38, top: 84, loud: 1 },
  heavy: { idle: ['big_run', 70], run: ['big_run', 70], low: 30, top: 62, loud: 1.2 },
};
export const ENGINE_OF = {
  hatch: 'classic', sport: 'growl', van: 'van', delivery: 'van', ambulance: 'van', bus: 'heavy', fire: 'heavy', tractor: 'heavy',
};      // the rest are small
// which horn, and how fast it is played: slower is deeper
export const HORNS = { other: ['horn', 1], hatch: ['horn', 1.18], sport: ['horn', 1.08], van: ['horn', 0.9], delivery: ['horn', 0.94], bus: ['horn', 0.7], fire: ['horn', 0.62], tractor: ['horn', 0.76] };

/** Everything to be fetched. */
export const recordings = () => [...new Set([...Object.values(SOUNDS).flatMap(s => s.files), ...Object.values(ENGINES).flatMap(e => [e.idle[0], e.run[0]]), ...Object.values(HORNS).map(h => h[0]), 'skid', 'siren'])];

/** What reaches you from a sound dx, dy metres away. yaw: which way the camera is turned. */
export function placed(dx, dy, far, yaw = 0) {
  const d = Math.hypot(dx, dy), k = Math.max(0, 1 - d / far);
  const right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
  return { loud: k * k, pan: Math.max(-0.8, Math.min(0.8, right / (d + 8))), clear: 700 + 15000 * k * k };      // clear: Hz, duller further off
}
