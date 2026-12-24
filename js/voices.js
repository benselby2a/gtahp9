// People saying their lines aloud, with the voices the phone or computer already has. One speaks
// at a time, the nearest first; everybody keeps a pitch and pace of their own. Which voices there
// are depends on the device, so a missing or refused one is simply silent.
import { settings } from './settings.js';
import { CAST } from './storytext.js';

export const SPEECH = {
  far: 16,                         // metres: further off than this, only the bubble
  pitch: { f: [0.95, 1.4], m: [0.65, 1.1] }, rate: [0.92, 1.14],
  longest: 25,                     // seconds: some browsers never say that they have finished
};
/** [pitch, pace, a woman's voice or a man's] */
const TUNED = {
  marjorie: [0.95, 0.94, 'f'], clive: [1.05, 0.95, 'm'], pippa: [1.25, 1.14, 'f'], desmond: [0.75, 0.88, 'm'],
  joan: [1.12, 0.96, 'f'], walter: [0.6, 0.84, 'm'], dabney: [0.88, 1.06, 'm'],
};
const FEMALE = /female|kate|serena|martha|hazel|susan|libby|sonia|maisie|stephanie|fiona|moira|samantha|karen|tessa|catherine|zira|flo|shelley|sandy/i;
const MALE = /\bmale|daniel|arthur|george|ryan|thomas|oliver|jamie|rishi|gordon|aaron|david|mark|reed|rocko|eddy/i;
// Apple's joke voices: singing, bells and robots
const JOKES = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe|fred|junior|ralph|kathy/i;

export const castSort = who => TUNED[who][2];
/** Going by how they look: which sort of voice. */
export const sortFor = look => look.clothes === 'dress' || ['bun', 'long', 'bob', 'ponytail', 'pigtails'].includes(look.style) ? 'f' : 'm';

/** The voices worth offering, British ones first. */
export function sortVoices(all) {
  const plain = all.filter(v => /^en\b/i.test(v.lang.replace('_', '-')) && !JOKES.test(v.name)), british = v => /^en.gb/i.test(v.lang) ? 0 : 1;
  return plain.sort((a, b) => british(a) - british(b) || a.name.localeCompare(b.name));
}

/** How somebody sounds: { pitch, rate, voice }, the same every time. sort: 'f' or 'm'. choices: for each, a voice's voiceURI or 'mix'. */
export function voiceOf(who, voices, sort, choices = {}) {
  let h = 7;
  for (const c of who) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  h = Math.imul(h ^ h >>> 15, 2246822519) >>> 0;
  const part = (n, [lo, hi]) => lo + (hi - lo) * ((h >>> n & 255) / 255);
  sort = TUNED[who]?.[2] || sort || (h & 1 ? 'f' : 'm');
  const [pitch, rate] = TUNED[who] || [part(0, SPEECH.pitch[sort]), part(8, SPEECH.rate)];
  let voice = voices.find(v => v.voiceURI === choices[sort]);
  if (!voice) {
    // ones on the device itself if there are any: they work offline, and at once
    const here = voices.some(v => v.localService) ? voices.filter(v => v.localService) : voices;
    const british = here.filter(v => /^en.gb/i.test(v.lang)), pool = british.length > 1 ? british : here;
    const like = pool.filter(v => (sort === 'f' ? FEMALE : MALE).test(v.name)), from = like.length ? like : pool;
    voice = from[(h >>> 16) % (from.length || 1)] || null;
  }
  return { pitch, rate, voice };
}

/** What is worth saying aloud: no honks, barks or stage directions. */
export const aloud = text => /^(honk|h?i?ss|woof|hsss)/i.test(text) ? '' : text.replace(/\*[^*]*\*/g, '').replace(/[“”]/g, '').trim();

const synth = globalThis.speechSynthesis, castIds = Object.keys(CAST);
export const canSpeak = !!synth;
let now = null, last = new Map(), woken = false, silent = true;      // nobody speaks until the game has begun
export const talking = () => !!now;
export const voices = () => sortVoices(synth?.getVoices() || []);

export function quiet() { now = null; synth?.cancel(); }
/** While a card is up or the game is away, passers-by keep it to themselves. */
export function holdTongues(on) { if (on && !silent && now && !now.card) quiet(); silent = on; }

/** iPhones only let a page speak once it has done so in answer to a tap. */
export function wakeVoices() {
  if (woken || !synth) return;
  woken = true;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  synth.speak(u);
}

export function speak(text, who, { loud = 1, card = false, sort = '' } = {}) {
  const words = aloud(text), volume = Math.min(1, settings.sound * loud);
  if (!synth || settings.mute || !words || volume < 0.02) return;
  quiet();
  const u = new SpeechSynthesisUtterance(words), { pitch, rate, voice } = voiceOf(who, voices(), sort, settings.voices);
  Object.assign(u, { pitch, rate, volume, lang: voice?.lang || 'en-GB' });
  if (voice) u.voice = voice;
  const mine = now = { u, card, at: performance.now() };      // kept, or some browsers forget to say when it ends
  u.onend = u.onerror = () => { if (now === mine) now = null; };
  synth.speak(u);
}

/** One of the cast, on their card. */
export const speakCard = (who, text) => { if (settings.speech) speak(text, who, { card: true }); };

/** Every frame: whoever has bubbles up, nearest first, as { id, text, d, sort }. Each line is said once, if nobody else is talking. */
export function overhear(near) {
  if (!synth || !settings.speech) { last.clear(); return; }
  for (const id of last.keys()) if (!near.some(s => s.id === id)) last.delete(id);
  if (now && performance.now() - now.at > SPEECH.longest * 1000) quiet();
  for (const s of near) {
    if (last.get(s.id) === s.text) continue;
    last.set(s.id, s.text);
    const who = castIds.find(k => s.id.endsWith(k)) || '';
    if (now || silent || s.d > SPEECH.far) continue;
    speak(s.text, who || s.id, { loud: 1 - 0.7 * s.d / SPEECH.far, sort: s.sort });
  }
}
