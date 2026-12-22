// What the room server and the game agree on: codes, names, limits and the binary update.
// Imported by the browser, the Worker and the tests, so nothing here may touch any of them.
export const PLAYERS = 4;
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';     // no I, L or O
export const COLOURS = [0xe8603c, 0x2f6fd0, 0x2f9e6a, 0x8a52b8, 0xd9a21b, 0xd6478c];
export const MAX_BYTES = 8192;
export const RATE = { perSecond: 30, burst: 60 };
export const CLOSE = { full: 4001, old: 4002, newer: 4003, replaced: 4004, abuse: 4005 };

export const validCode = code => typeof code === 'string' && code.length === 5 && [...code].every(c => CODE_LETTERS.includes(c));
export const cleanCode = text => [...String(text || '').toUpperCase()].filter(c => CODE_LETTERS.includes(c)).join('').slice(0, 5);
export const makeCode = random => Array.from({ length: 5 }, () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]).join('');
export const cleanName = text => [...String(text || '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 12).join('').trim();
export const cleanColour = n => Number.isInteger(+n) && +n >= 0 && +n < COLOURS.length ? +n : 0;

export const STATE = 0, SNAPSHOT = 1;
const HEAD = 19, CAR = 19, TRAFFIC = 29, FOLK = 23, MAX_SMASH = 300;
const metres = v => i16(v * 8), near = v => Math.max(-127, Math.min(127, Math.round(v * 4)));

const angle = a => Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 10000);
const i16 = v => Math.max(-32767, Math.min(32767, Math.round(v)));
// Broken things are 'b12' (hedge or fence), 't12' (tree) or 'f12' (street furniture).
const packId = id => (id[0] === 't' ? 0x80000000 : id[0] === 'f' ? 0x40000000 : 0) + +id.slice(1);
const unpackId = n => n >= 0x80000000 ? 't' + (n - 0x80000000) : n >= 0x40000000 ? 'f' + (n - 0x40000000) : 'b' + n;

/**
 * { kind, to, time, foot, horn, x, y, a, lv, cars: [{ i, x, y, a, vx, vy, w, lv }], smashed: [id],
 *   traffic: [{ slot, owner, epoch, gone, rail, drop, spilled, taken, driven, type, colour, x, y, a, vx, vy, link, s, lat, serial, mood, line }],
 *   folk: [{ slot, owner, epoch, gone, loose, shove, dir, seed, dog, x, y, a, state, path, s, set, line, part, target, dx, dy }] }
 * Byte 0 is left for the server to write the sender's number into.
 */
export function pack(m) {
  const smashed = (m.smashed || []).slice(-MAX_SMASH), cars = m.cars || [], traffic = (m.traffic || []).slice(0, 96), folk = (m.folk || []).slice(0, 130);
  const view = new DataView(new ArrayBuffer(HEAD + 1 + cars.length * CAR + 2 + smashed.length * 4 + 1 + traffic.length * TRAFFIC + 1 + folk.length * FOLK));
  view.setUint8(1, m.kind || STATE);
  view.setUint8(2, m.to || 0);
  view.setUint8(3, (m.foot ? 1 : 0) | (m.horn ? 2 : 0));
  view.setUint32(4, m.time >>> 0);
  view.setFloat32(8, m.x); view.setFloat32(12, m.y);
  view.setInt16(16, angle(m.a));
  view.setUint8(18, m.lv);
  let at = HEAD;
  view.setUint8(at++, cars.length);
  for (const c of cars) {
    view.setUint16(at, c.i);
    view.setFloat32(at + 2, c.x); view.setFloat32(at + 6, c.y);
    view.setInt16(at + 10, angle(c.a));
    view.setInt16(at + 12, i16(c.vx * 100)); view.setInt16(at + 14, i16(c.vy * 100));
    view.setInt16(at + 16, i16(c.w * 1000));
    view.setUint8(at + 18, c.lv);
    at += CAR;
  }
  view.setUint8(at++, Math.min(255, smashed.length >> 8));
  view.setUint8(at++, smashed.length & 255);
  for (const id of smashed) { view.setUint32(at, packId(id)); at += 4; }
  view.setUint8(at++, traffic.length);
  for (const t of traffic) {
    view.setUint8(at, t.slot); view.setUint8(at + 1, t.owner); view.setUint8(at + 2, t.epoch);
    view.setUint8(at + 3, (t.gone ? 1 : 0) | (t.rail ? 2 : 0) | (t.spilled ? 4 : 0) | (t.taken ? 8 : 0) | (t.driven ? 16 : 0));
    view.setUint8(at + 4, t.type); view.setUint8(at + 5, t.colour);
    view.setFloat32(at + 6, t.x); view.setFloat32(at + 10, t.y);
    view.setInt16(at + 14, angle(t.a));
    view.setInt16(at + 16, i16(t.vx * 100)); view.setInt16(at + 18, i16(t.vy * 100));
    view.setUint16(at + 20, t.link); view.setUint16(at + 22, Math.min(65535, Math.round(t.s * 16)));
    view.setInt8(at + 24, Math.max(-127, Math.min(127, Math.round(t.lat * 10))));
    view.setUint8(at + 25, t.serial); view.setUint8(at + 26, t.mood); view.setUint8(at + 27, t.line);
    view.setUint8(at + 28, Math.min(255, Math.round(t.drop * 10)));
    at += TRAFFIC;
  }
  view.setUint8(at++, folk.length);
  for (const w of folk) {
    view.setUint8(at, w.slot); view.setUint8(at + 1, w.owner); view.setUint8(at + 2, w.epoch);
    view.setUint8(at + 3, (w.gone ? 1 : 0) | (w.loose ? 2 : 0) | (w.shove ? 4 : 0) | (w.dir < 0 ? 8 : 0));
    view.setUint16(at + 4, w.seed); view.setUint8(at + 6, w.dog);
    view.setInt16(at + 7, metres(w.x)); view.setInt16(at + 9, metres(w.y));
    view.setInt8(at + 11, Math.round(Math.atan2(Math.sin(w.a), Math.cos(w.a)) * 40));
    view.setUint8(at + 12, w.state);
    view.setUint16(at + 13, w.path); view.setUint16(at + 15, Math.min(65535, Math.round(w.s * 8)));
    view.setUint8(at + 17, w.set); view.setUint8(at + 18, w.line); view.setUint8(at + 19, w.part); view.setUint8(at + 20, w.target);
    view.setInt8(at + 21, near(w.dx)); view.setInt8(at + 22, near(w.dy));
    at += FOLK;
  }
  return view.buffer.slice(0, at);
}

/** The reverse, or null if it is not a sensible message. */
export function unpack(buffer) {
  try {
    const view = new DataView(buffer);
    const flags = view.getUint8(3);
    const m = { from: view.getUint8(0), kind: view.getUint8(1), to: view.getUint8(2), foot: !!(flags & 1), horn: !!(flags & 2),
      time: view.getUint32(4), x: view.getFloat32(8), y: view.getFloat32(12), a: view.getInt16(16) / 10000, lv: view.getUint8(18), cars: [], smashed: [], traffic: [], folk: [] };
    if (!Number.isFinite(m.x + m.y)) return null;
    let at = HEAD;
    for (let n = view.getUint8(at++); n > 0; n--, at += CAR) {
      const c = { i: view.getUint16(at), x: view.getFloat32(at + 2), y: view.getFloat32(at + 6), a: view.getInt16(at + 10) / 10000,
        vx: view.getInt16(at + 12) / 100, vy: view.getInt16(at + 14) / 100, w: view.getInt16(at + 16) / 1000, lv: view.getUint8(at + 18) };
      if (Number.isFinite(c.x + c.y)) m.cars.push(c);
    }
    let count = view.getUint16(at);
    for (at += 2; count > 0; count--, at += 4) m.smashed.push(unpackId(view.getUint32(at)));
    for (let n = view.getUint8(at++); n > 0; n--, at += TRAFFIC) {
      const f = view.getUint8(at + 3);
      const t = { slot: view.getUint8(at), owner: view.getUint8(at + 1), epoch: view.getUint8(at + 2), gone: !!(f & 1), rail: !!(f & 2), spilled: !!(f & 4), taken: !!(f & 8), driven: !!(f & 16),
        type: view.getUint8(at + 4), colour: view.getUint8(at + 5), x: view.getFloat32(at + 6), y: view.getFloat32(at + 10), a: view.getInt16(at + 14) / 10000,
        vx: view.getInt16(at + 16) / 100, vy: view.getInt16(at + 18) / 100, link: view.getUint16(at + 20), s: view.getUint16(at + 22) / 16,
        lat: view.getInt8(at + 24) / 10, serial: view.getUint8(at + 25), mood: view.getUint8(at + 26), line: view.getUint8(at + 27), drop: view.getUint8(at + 28) / 10 };
      if (Number.isFinite(t.x + t.y)) m.traffic.push(t);
    }
    for (let n = view.getUint8(at++); n > 0; n--, at += FOLK) {
      const f = view.getUint8(at + 3);
      m.folk.push({ slot: view.getUint8(at), owner: view.getUint8(at + 1), epoch: view.getUint8(at + 2), gone: !!(f & 1), loose: !!(f & 2), shove: !!(f & 4), dir: f & 8 ? -1 : 1,
        seed: view.getUint16(at + 4), dog: view.getUint8(at + 6), x: view.getInt16(at + 7) / 8, y: view.getInt16(at + 9) / 8, a: view.getInt8(at + 11) / 40,
        state: view.getUint8(at + 12), path: view.getUint16(at + 13), s: view.getUint16(at + 15) / 8,
        set: view.getUint8(at + 17), line: view.getUint8(at + 18), part: view.getUint8(at + 19), target: view.getUint8(at + 20),
        dx: view.getInt8(at + 21) / 4, dy: view.getInt8(at + 22) / 4 });
    }
    return m;
  } catch { return null; }
}
