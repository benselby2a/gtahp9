// How you like the game: kept on this device. No drawing and no page here, so it can be tested.

import { SEASONS } from './treekinds.js';

export const KEY_ACTIONS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', handbrake: 'Space', sprint: 'ShiftLeft',
  getin: 'KeyE', hit: 'KeyF', weapon: 'KeyQ', horn: 'KeyH', siren: 'KeyL', map: 'KeyM', job: 'KeyT', games: 'KeyG', repair: 'KeyR', camera: 'KeyC', lock: 'KeyX', radio: 'KeyV',
};
/** These work whatever you choose above, so nobody can lock themselves out. */
export const ALSO = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  Enter: 'getin', KeyJ: 'hit', ShiftRight: 'sprint',
};
/** Never given to anything else: Escape closes, numbers pick weapons. */
export const RESERVED = /^(Escape|Enter|Tab|Arrow|Digit|F\d)/;

export const fresh = still => ({
  lefty: true,            // the joystick on the right and the buttons on the left
  v: 3,                   // before 2 there was no 'thumb' to choose; before 3 the joystick began on the left
  steering: 'thumb',      // one thumb for everything; or 'wheel' or 'buttons', with pedals
  easy: true,             // slows for sharp bends and when you let go; walking turns into running
  mute: false,            // silences everything, whatever the volumes below
  sound: 0.8,
  music: true,            // and how loud it is
  tune: 0.5,
  radio: false,           // the car radio, instead of the game's own music
  speech: true,           // people say their lines aloud
  voices: { f: 'mix', m: 'mix' },      // women's and men's: one of the device's own voices, or a mixture
  still: !!still,         // reduced motion
  safe: false,            // colour-safe markers
  fps: false,             // the frame rate and detail level, in the corner
  sky: 'clock',           // how it looks: by the game's clock, or always 'day' or 'night'
  season: 'date',         // the trees: by the calendar, or always 'spring', 'summer', 'autumn' or 'winter'
  view: 'above',          // or 'chase', from behind
  told: 0,                // which one-off hints have been given
  keys: { ...KEY_ACTIONS },
});

export function clean(data, still) {
  const out = fresh(still);
  if (!data || typeof data !== 'object') return out;
  for (const k of ['lefty', 'still', 'safe', 'easy', 'fps', 'speech', 'music', 'radio', 'mute']) if (typeof data[k] === 'boolean') out[k] = data[k];
  if (!(data.v >= 3)) out.lefty = true;      // an older 'left' was only what it came with
  if (data.steering === 'buttons' || (data.steering === 'wheel' && data.v >= 2)) out.steering = data.steering;
  if (data.view === 'chase') out.view = 'chase';
  if (data.sky === 'day' || data.sky === 'night') out.sky = data.sky;
  if (SEASONS.includes(data.season)) out.season = data.season;
  for (const k of ['f', 'm']) if (typeof data.voices?.[k] === 'string') out.voices[k] = data.voices[k].slice(0, 200);
  if (Number.isInteger(data.told)) out.told = data.told & 15;
  for (const k of ['sound', 'tune']) if (Number.isFinite(data[k])) out[k] = Math.max(0, Math.min(1, data[k]));
  for (const action of Object.keys(KEY_ACTIONS)) {
    const code = data.keys?.[action];
    if (typeof code === 'string' && !RESERVED.test(code)) rebind(out, action, code);
  }
  return out;
}

/** Gives a key to an action. Whoever had it takes this action's old one. False if not allowed. */
export function rebind(settings, action, code) {
  if (!(action in KEY_ACTIONS) || RESERVED.test(code)) return false;
  const other = Object.keys(settings.keys).find(a => settings.keys[a] === code);
  if (other) settings.keys[other] = settings.keys[action];
  settings.keys[action] = code;
  return true;
}

/** What a key press means, or null. */
export function actionFor(settings, code) {
  return Object.keys(settings.keys).find(a => settings.keys[a] === code) || ALSO[code] || null;
}

export const keyName = code => ({ Space: 'Space', ShiftLeft: 'Shift', ControlLeft: 'Ctrl', AltLeft: 'Alt' })[code]
  || code.replace(/^(Key|Numpad)/, '');

const STORE = 'bucks.settings';
const wantsStill = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
function load() {
  try { return clean(JSON.parse(localStorage.getItem(STORE)), wantsStill()); } catch { return fresh(wantsStill()); }
}
/** The one copy everything reads. Change it, then call keep(). */
export const settings = load();
const watchers = [];
export const watch = fn => { watchers.push(fn); fn(settings); };
export function keep() {
  try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private browsing */ }
  for (const fn of watchers) fn(settings);
}
