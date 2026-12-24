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
const HEAD = 19, CAR = 20, TRAFFIC = 30, FOLK = 23, MAX_SMASH = 300;
const FOOT = 9, HIT = 5, SHOT = 7;
const metres = v => i16(v * 8), near = v => Math.max(-127, Math.min(127, Math.round(v * 4)));

const angle = a => Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 10000);
const i16 = v => Math.max(-32767, Math.min(32767, Math.round(v)));
// Broken things are 'b12' (hedge or fence), 't12' (tree) or 'f12' (street furniture).
const packId = id => (id[0] === 't' ? 0x80000000 : id[0] === 'f' ? 0x40000000 : 0) + +id.slice(1);
const unpackId = n => n >= 0x80000000 ? 't' + (n - 0x80000000) : n >= 0x40000000 ? 'f' + (n - 0x40000000) : 'b' + n;

/**
 * { kind, to, time, foot, horn, siren, x, y, a, lv, cars: [{ i, x, y, a, vx, vy, w, lv }], smashed: [id],
 *   traffic: [{ slot, owner, epoch, gone, rail, drop, spilled, taken, driven, type, colour, x, y, a, vx, vy, link, s, lat, serial, mood, line }],
 *   folk: [{ slot, owner, epoch, gone, loose, shove, dir, seed, dog, x, y, a, state, path, s, set, line, part, target, dx, dy }] }
 *   note: { } (the story's news, as JSON on the end)
 *   stars, down, feet: [{ id, kind, x, y, a, state }], hits: [{ to, what, target, weapon, a }], shots: [{ weapon, x, y, a }]
 * Byte 0 is left for the server to write the sender's number into.
 */
export function pack(m) {
  const smashed = (m.smashed || []).slice(-MAX_SMASH), cars = m.cars || [], traffic = (m.traffic || []).slice(0, 124), folk = (m.folk || []).slice(0, 130);
  const feet = (m.feet || []).slice(0, 8), hits = (m.hits || []).slice(0, 12), shots = (m.shots || []).slice(0, 8);
  const note = m.note ? new TextEncoder().encode(JSON.stringify(m.note)) : new Uint8Array(0);
  const view = new DataView(new ArrayBuffer(2 + note.length + HEAD + 1 + cars.length * CAR + 2 + smashed.length * 4 + 1 + traffic.length * TRAFFIC + 1 + folk.length * FOLK
    + 2 + 1 + feet.length * FOOT + 1 + hits.length * HIT + 1 + shots.length * SHOT));
  view.setUint8(1, m.kind || STATE);
  view.setUint8(2, m.to || 0);
  view.setUint8(3, (m.foot ? 1 : 0) | (m.horn ? 2 : 0) | (m.siren ? 4 : 0));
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
    view.setUint8(at + 19, c.hp ?? 100);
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
    view.setUint8(at + 29, t.hp ?? 100);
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
  view.setUint8(at++, m.stars || 0);
  view.setUint8(at++, m.down ? 1 : 0);
  view.setUint8(at++, feet.length);
  for (const f of feet) {
    view.setUint8(at, f.id); view.setUint8(at + 1, f.kind);
    view.setInt16(at + 2, metres(f.x)); view.setInt16(at + 4, metres(f.y));
    view.setInt16(at + 6, angle(f.a)); view.setUint8(at + 8, f.state);
    at += FOOT;
  }
  view.setUint8(at++, hits.length);
  for (const h of hits) {
    view.setUint8(at, h.to); view.setUint8(at + 1, h.what); view.setUint8(at + 2, h.target); view.setUint8(at + 3, h.weapon);
    view.setInt8(at + 4, Math.round(Math.atan2(Math.sin(h.a), Math.cos(h.a)) * 40));
    at += HIT;
  }
  view.setUint8(at++, shots.length);
  for (const s of shots) {
    view.setUint8(at, s.weapon);
    view.setInt16(at + 1, metres(s.x)); view.setInt16(at + 3, metres(s.y)); view.setInt16(at + 5, angle(s.a));
    at += SHOT;
  }
  view.setUint16(at, note.length);
  new Uint8Array(view.buffer).set(note, at + 2);
  return view.buffer.slice(0, at + 2 + note.length);
}

/** The reverse, or null if it is not a sensible message. */
export function unpack(buffer) {
  try {
    const view = new DataView(buffer);
    const flags = view.getUint8(3);
    const m = { from: view.getUint8(0), kind: view.getUint8(1), to: view.getUint8(2), foot: !!(flags & 1), horn: !!(flags & 2), siren: !!(flags & 4),
      time: view.getUint32(4), x: view.getFloat32(8), y: view.getFloat32(12), a: view.getInt16(16) / 10000, lv: view.getUint8(18), cars: [], smashed: [], traffic: [], folk: [], stars: 0, down: false, feet: [], hits: [], shots: [] };
    if (!Number.isFinite(m.x + m.y)) return null;
    let at = HEAD;
    for (let n = view.getUint8(at++); n > 0; n--, at += CAR) {
      const c = { i: view.getUint16(at), x: view.getFloat32(at + 2), y: view.getFloat32(at + 6), a: view.getInt16(at + 10) / 10000,
        vx: view.getInt16(at + 12) / 100, vy: view.getInt16(at + 14) / 100, w: view.getInt16(at + 16) / 1000, lv: view.getUint8(at + 18), hp: view.getUint8(at + 19) };
      if (Number.isFinite(c.x + c.y)) m.cars.push(c);
    }
    let count = view.getUint16(at);
    for (at += 2; count > 0; count--, at += 4) m.smashed.push(unpackId(view.getUint32(at)));
    for (let n = view.getUint8(at++); n > 0; n--, at += TRAFFIC) {
      const f = view.getUint8(at + 3);
      const t = { slot: view.getUint8(at), owner: view.getUint8(at + 1), epoch: view.getUint8(at + 2), gone: !!(f & 1), rail: !!(f & 2), spilled: !!(f & 4), taken: !!(f & 8), driven: !!(f & 16),
        type: view.getUint8(at + 4), colour: view.getUint8(at + 5), x: view.getFloat32(at + 6), y: view.getFloat32(at + 10), a: view.getInt16(at + 14) / 10000,
        vx: view.getInt16(at + 16) / 100, vy: view.getInt16(at + 18) / 100, link: view.getUint16(at + 20), s: view.getUint16(at + 22) / 16,
        lat: view.getInt8(at + 24) / 10, serial: view.getUint8(at + 25), mood: view.getUint8(at + 26), line: view.getUint8(at + 27), drop: view.getUint8(at + 28) / 10, hp: view.getUint8(at + 29) };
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
    m.stars = view.getUint8(at++);
    m.down = !!view.getUint8(at++);
    for (let n = view.getUint8(at++); n > 0; n--, at += FOOT) {
      m.feet.push({ id: view.getUint8(at), kind: view.getUint8(at + 1), x: view.getInt16(at + 2) / 8, y: view.getInt16(at + 4) / 8, a: view.getInt16(at + 6) / 10000, state: view.getUint8(at + 8) });
    }
    for (let n = view.getUint8(at++); n > 0; n--, at += HIT) {
      m.hits.push({ to: view.getUint8(at), what: view.getUint8(at + 1), target: view.getUint8(at + 2), weapon: view.getUint8(at + 3), a: view.getInt8(at + 4) / 40 });
    }
    for (let n = view.getUint8(at++); n > 0; n--, at += SHOT) {
      m.shots.push({ weapon: view.getUint8(at), x: view.getInt16(at + 1) / 8, y: view.getInt16(at + 3) / 8, a: view.getInt16(at + 5) / 10000 });
    }
    const size = view.getUint16(at);
    m.note = size ? JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 2, size))) : null;
    return m;
  } catch { return null; }
}
