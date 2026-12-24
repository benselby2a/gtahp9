// What is kept on the device, and the short code that carries it elsewhere (Safari can throw
// away saved data after a week). Numbers and one cleaned name, so a code can't carry anything odd.
import { cleanName } from './protocol.js';

/** taught: whether you have done, or skipped, the job that shows you the controls.
    made: whether a character has been made yet. hair to legs, and dye (hair colour), are places in the lists in characters.js. */
export const fresh = () => ({ name: '', trait: 0, hair: 0, skin: 2, top: 0, legs: 0, made: 0, money: 200, done: 0, gnomes: 0, dog: 0, jobs: 0, taught: 0, dye: 0 });
const LIMITS = { trait: 0, hair: 9, skin: 9, top: 9, legs: 9, made: 1, money: 9999999, done: 63, gnomes: 2 ** 25 - 1, dog: 1, jobs: 99999, taught: 1, dye: 9 };      // the order in a code: only ever add to the end. trait is always 0: characters had one once, and codes still have its place
const KEYS = Object.keys(LIMITS);
// codes from before you could make a character. who was one of four
const OLD_KEYS = ['who', 'money', 'done', 'gnomes', 'dog', 'jobs', 'picked'];
const PREFIX = 'BKS';

const check = parts => {
  let h = 7;
  for (const c of parts.join('-')) h = (h * 31 + c.charCodeAt(0)) % 46656;
  return h.toString(36).padStart(3, '0');
};

export function encode(save) {
  const name = [...new TextEncoder().encode(save.name)].map(b => b.toString(16).padStart(2, '0')).join('');
  const parts = [...KEYS.map(k => Math.round(save[k]).toString(36)), name];
  return [PREFIX, ...parts, check(parts)].join('-').toUpperCase();
}

/** The save inside a code, or null if it is not a sensible one. */
export function decode(code) {
  const bits = String(code || '').trim().toLowerCase().split('-');
  if (bits.shift() !== PREFIX.toLowerCase()) return null;
  // taught and then dye came last, so a code from before them is one or two short
  const sum = bits.pop(), old = bits.length === OLD_KEYS.length, keys = old ? OLD_KEYS : KEYS.slice(0, Math.max(KEYS.length - 2, bits.length - 1));
  if (check(bits) !== sum || bits.length !== keys.length + (old ? 0 : 1)) return null;
  const hex = old ? '' : bits.pop();
  if (!bits.every(p => /^[0-9a-z]{1,6}$/.test(p)) || !/^([0-9a-f]{2}){0,48}$/.test(hex)) return null;
  const name = new TextDecoder().decode(new Uint8Array((hex.match(/../g) || []).map(h => parseInt(h, 16))));
  return clean({ ...Object.fromEntries(keys.map((k, i) => [k, parseInt(bits[i], 36)])), name });
}

export function clean(data) {
  const save = fresh(), from = { ...data };
  for (const k of KEYS) if (Number.isFinite(from[k])) save[k] = Math.max(0, Math.min(LIMITS[k], Math.round(from[k])));
  save.name = cleanName(typeof from.name === 'string' ? from.name : '');
  if (!save.name) save.made = 0;
  if (save.made && data.taught === undefined) save.taught = 1;      // playing since before there was one
  return save;
}

const KEY = 'bucks.save';
export function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); }
}
export function store(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private browsing */ }
}

// where you were, to carry on from: this device only, never in a code
const WHERE = 'bucks.where';
let forgotten = false;
export function loadWhere() {
  try { return JSON.parse(localStorage.getItem(WHERE)); } catch { return null; }
}
export function storeWhere(where) {
  if (where && !forgotten) try { localStorage.setItem(WHERE, JSON.stringify(where)); } catch { /* private browsing */ }
}
/** Somebody new starts at the beginning. */
export function clearWhere() {
  try { localStorage.removeItem(WHERE); } catch { /* private browsing */ }
}
/** A different save is on its way: whereabouts belong to the old one. */
export function forgetWhere() {
  forgotten = true;
  clearWhere();
}
