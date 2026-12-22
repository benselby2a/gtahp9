// What is kept on the device, and the short code that carries it elsewhere (Safari can throw
// away saved data after a week). Nothing here but numbers, so a code can't carry anything odd.

export const fresh = () => ({ who: 0, money: 200, done: 0, gnomes: 0, dog: 0, jobs: 0, picked: 0 });
const KEYS = ['who', 'money', 'done', 'gnomes', 'dog', 'jobs', 'picked'];
const LIMITS = { who: 3, money: 9999999, done: 63, gnomes: 2 ** 25 - 1, dog: 1, jobs: 99999, picked: 1 };
const PREFIX = 'BKS';

const check = parts => {
  let h = 7;
  for (const c of parts.join('-')) h = (h * 31 + c.charCodeAt(0)) % 46656;
  return h.toString(36).padStart(3, '0');
};

export function encode(save) {
  const parts = KEYS.map(k => Math.round(save[k]).toString(36));
  return [PREFIX, ...parts, check(parts)].join('-').toUpperCase();
}

/** The save inside a code, or null if it is not a sensible one. */
export function decode(code) {
  const bits = String(code || '').trim().toLowerCase().split('-');
  if (bits.length !== KEYS.length + 2 || bits[0] !== PREFIX.toLowerCase()) return null;
  const parts = bits.slice(1, -1);
  if (check(parts) !== bits[bits.length - 1] || !parts.every(p => /^[0-9a-z]{1,6}$/.test(p))) return null;
  return clean(Object.fromEntries(KEYS.map((k, i) => [k, parseInt(parts[i], 36)])));
}

export function clean(data) {
  const save = fresh();
  for (const k of KEYS) if (Number.isFinite(data?.[k])) save[k] = Math.max(0, Math.min(LIMITS[k], Math.round(data[k])));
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
/** A different save is on its way: whereabouts belong to the old one. */
export function forgetWhere() {
  forgotten = true;
  try { localStorage.removeItem(WHERE); } catch { /* private browsing */ }
}
