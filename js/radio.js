// The car radio: one made-up station. A song, a few words from the presenter, an advert, and another song.
// It carries on where it was each time you get in. Its words are in radiotext.js.
import { RADIO } from './radiotext.js';

/** Seconds in one turn of each loop. The file runs on a little after it. */
export const SONGS = {
  riley: 62.3427, elevator: 81.9397, sunny: 50.9727, bossa: 82.2663, surf: 79.0588,
  amok: 88.3477, chase: 75.2411, getaway: 61.2772, hyperfun: 71.9799, weasel: 74.2854,
};
export const RADIO_MIX = {
  loud: 1.4, voice: 1.25,         // against the game's own music; and the presenter, against people talking
  chased: 0.25,                   // how loud it is left on in a police chase
  first: 0.55,                    // switched on this far through a song, as if it had been on all along
  gap: 0.6, lost: 8,              // seconds before and after the presenter; and before trying again with no signal
  plays: ['bossa', 'surf', 'riley', 'elevator', 'sunny', 'hyperfun', 'weasel', 'getaway'],
};

/** Whether you can hear the radio: it is on, and you are in a car. */
export const tuned = (game, where, settings) => where === 'game' && settings.radio && !!(game.car || game.ride);

/** Everything in turn, in a new order each time round, and never the same thing twice running. */
export function shuffled(list, random = Math.random) {
  let left = [], last = null;
  return () => {
    if (!left.length) {
      left = list.slice();
      for (let i = left.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [left[i], left[j]] = [left[j], left[i]]; }
      if (left.at(-1) === last) left.unshift(left.pop());
    }
    return (last = left.pop());
  };
}

/**
 * presenter: say(text, who) and busy(), who being 'radio' or 'advert'. Returns a step for each frame: whether anybody is listening, the
 * seconds gone, whether it is turned down (when the presenter keeps quiet), and how to start and stop a song.
 */
export function createRadio(presenter, random) {
  const nextSong = shuffled(RADIO_MIX.plays, random), nextLine = shuffled(RADIO.lines, random), nextNews = shuffled(RADIO.news, random), nextAdvert = shuffled(RADIO.adverts, random);
  let name = nextSong(), at = SONGS[name] * RADIO_MIX.first, song = null, rest = 0, breaks = 0;
  const script = [];                                  // still to be said, as [words, who]
  return function step(listening, dt, low, start, stop) {
    if (!listening) { if (song) { stop(song); song = null; } return; }
    if (rest > 0) {                                   // between songs
      if (presenter.busy()) return;
      if (low) script.length = 0;
      if (script.length) presenter.say(...script.shift());
      else if ((rest -= dt) <= 0) { name = nextSong(); at = 0; }
      return;
    }
    song ||= start(name, at);
    if (song.failed) { song = null; rest = RADIO_MIX.lost; return; }
    if (song.src) at += dt;                           // not until it has come
    if (at < SONGS[name] - 2) return;                 // and faded out before it would begin again
    stop(song);
    song = null; rest = RADIO_MIX.gap * 3;
    script.push([breaks++ % 2 ? nextLine() : nextNews(), 'radio'], [nextAdvert(), 'advert']);
  };
}
