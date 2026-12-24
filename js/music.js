// The music: which song goes with what you are doing, and playing it. A song is fetched only when
// it is first wanted (sw.js then keeps it on the device), and one fades into the next. The files
// are cut by tools/build_music.py; who wrote them is in music/CREDITS.md.
import { isPoliceVan } from './units.js';
import { settings } from './settings.js';
import { createRadio, tuned, RADIO_MIX, SONGS } from './radio.js';

export { SONGS };
/** What there is to choose from for each part of the game: a different one each time. */
export const MOODS = {
  title: ['riley', 'elevator', 'sunny'], drive: ['bossa'], patrol: ['surf'], chase: ['amok', 'chase'],
  getaway: ['getaway'], race: ['hyperfun'], gnome: ['weasel'],
};
export const MUSIC = {
  loud: 0.7,                      // at full volume, against the rest of the sounds
  chased: 2,                      // wanted stars that make it a chase
  steady: 1, after: 4,          // seconds before a change of mood counts; and before a chase is over
  open: 0.2, in: 0.6, out: 0.4,   // seconds to fade
  cut: 0.03,                      // the radio switched off: at once, but without a click
  talk: 0.45,                     // how far it drops while somebody is speaking
};
const MODE = { race: 'race', pubs: 'race', trifle: 'race', gnome: 'gnome', parking: 'gnome', getaway: 'getaway', cops: 'chase' };

/** What sort of music this moment wants, or null for none. where: 'title', 'paused' or 'game'. */
export function moodOf(game, where) {
  if (where !== 'game') return where === 'title' ? 'title' : null;
  if (game.modes?.on) return MODE[game.modes.state?.kind] || null;
  const car = game.car || game.ride;
  if (game.trouble?.wanted.stars >= MUSIC.chased) return 'chase';
  return !car ? null : car.type === 'police' || isPoliceVan(car) ? 'patrol' : 'drive';
}

/** Holds on to a mood until another has lasted. Returns a function of (mood, seconds). */
export function settle() {
  let mood = null, next = null, held = 0;
  return (want, dt) => {
    if (want === mood) { next = mood; held = 0; return mood; }
    if (want === 'title') { next = mood = want; held = 0; return mood; }      // as soon as the game opens
    if (want !== next) { next = want; held = 0; }
    held += dt;
    if (held >= (mood === 'chase' ? MUSIC.after : MUSIC.steady)) { mood = want; held = 0; }
    return mood;
  };
}

export function createMusic() {
  const calm = settle(), turns = {}, radio = createRadio(), files = new Map();
  let ctx = null, out = null, set = null, now = null, mood = null;
  let heard = false, silent = null;      // the radio was on a moment ago; the mood that has no music because you have just switched it off

  // browsers only allow sound after a tap or key press; and none of it from behind another window
  const wake = () => {
    try {
      if (!ctx) {
        if (!settings.music && !settings.radio) return;
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
        set = ctx.createGain(); set.connect(out);      // the car radio's own volume
      }
      if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    } catch { ctx = null; }
  };
  const sleep = () => { ctx?.suspend().catch(() => {}); };
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, wake, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : ctx && wake()));
  addEventListener('blur', sleep);
  addEventListener('focus', () => ctx && wake());

  const fetched = name => files.get(name) || files.set(name, fetch(new URL(`../music/${name}.mp3`, import.meta.url)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))).get(name);
  /** The next song for a mood: a different one each time. */
  const turn = mood => { turns[mood] = (turns[mood] ?? Math.floor(Math.random() * MOODS[mood].length)) + 1; return MOODS[mood][turns[mood] % MOODS[mood].length]; };
  // the title song comes with the page, and plays at once where the browser allows that, or else at the first tap
  let opening = settings.music ? turn('title') : null;
  if (opening) { fetched(opening).catch(() => {}); if (!document.hidden && document.hasFocus()) wake(); }

  /** Fades a song in, from so many seconds into it, as soon as it has come. */
  function start(name, into = out, at = 0) {
    const song = { gain: ctx.createGain(), src: null, over: false, failed: false };
    song.gain.gain.value = 0;
    song.gain.connect(into);
    const coming = fetched(name);
    files.delete(name);      // decoding empties it, and the browser keeps its own copy
    coming
      .then(bytes => (song.over ? null : new Promise((yes, no) => ctx.decodeAudioData(bytes, yes, no))))
      .then(buffer => {
        if (!buffer || song.over) return;
        song.src = ctx.createBufferSource();
        // the start of the file is clear of the odd silent moment that some browsers put there
        Object.assign(song.src, { buffer, loop: true, loopStart: 0.2, loopEnd: 0.2 + SONGS[name] });
        song.src.connect(song.gain);
        song.src.start(0, 0.2 + at);
        song.gain.gain.setValueAtTime(0, ctx.currentTime);
        song.gain.gain.linearRampToValueAtTime(1, ctx.currentTime + (into === out && mood === 'title' ? MUSIC.open : MUSIC.in));
      }).catch(() => { song.over = song.failed = true; });      // no signal: no music, until the mood next changes
    return song;
  }
  function stop(song, fade = MUSIC.out) {
    song.over = true;
    if (!song.src) return;
    const g = song.gain.gain, t = ctx.currentTime, was = g.value;
    g.cancelScheduledValues(t);
    g.setValueAtTime(was, t);
    g.linearRampToValueAtTime(0, t + fade);
    song.src.stop(t + fade + 0.1);
    song.src.onended = () => { song.gain.disconnect(); song.src.buffer = null; };
  }

  /** Once a frame, and while loading. where: as for moodOf; talking: whether to keep it down. */
  return function step(game, where, dt, talking) {
    if (!ctx || ctx.state !== 'running') return;
    out.gain.setTargetAtTime((settings.mute ? 0 : settings.tune) * MUSIC.loud * (talking ? MUSIC.talk : 1), ctx.currentTime, 0.25);
    const is = calm(settings.music ? moodOf(game, where) : null, dt), chased = is === 'chase';
    const listening = tuned(game, where, settings);
    // the radio has the car to itself, except in a chase, when it is turned down
    set.gain.setTargetAtTime(chased ? RADIO_MIX.chased : RADIO_MIX.loud, ctx.currentTime, 0.4);
    radio(listening, dt, (name, at) => start(name, set, at), song => stop(song, settings.radio ? MUSIC.out : MUSIC.cut));
    // switched off means quiet: the game's own music waits until something else is going on
    if (heard && !settings.radio) silent = is;
    else if (listening || is !== silent) silent = null;
    heard = listening;
    const want = (listening || silent) && !chased ? null : is;
    if (want === mood) return;
    mood = want;
    if (now) { stop(now); now = null; }
    if (!mood) return;
    now = start(mood === 'title' && opening || turn(mood));
    if (mood === 'title') opening = null;
  };
}
