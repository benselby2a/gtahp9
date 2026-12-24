// The rooms you have shared with friends, kept on this device: the code, who was there and who had
// won what, so that you can all come back to it. No page here, so it can be tested.
import { validCode, cleanName } from './protocol.js';

export const KEEP = { rooms: 3, friends: 3, names: 16 };

/** A scoreboard ({ '@name': wins }) with anything odd left out: it may have come from somebody else. */
export function cleanBoard(board) {
  const all = Object.entries(board && typeof board === 'object' ? board : {})
    .filter(([k, n]) => k[0] === '@' && k.length <= 25 && Number.isInteger(n) && n > 0 && n < 1e5);
  return Object.fromEntries(all.sort((a, b) => b[1] - a[1]).slice(0, KEEP.names));
}

/** Two copies of it put together. Wins only ever go up, so the higher is the later. */
export function mergeBoards(a, b) {
  const out = { ...a };
  for (const [k, n] of Object.entries(cleanBoard(b))) if (!(out[k] >= n)) out[k] = n;
  return cleanBoard(out);
}

/** [{ code, at, with: [names], board }], the latest first. */
export function cleanRooms(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter(r => r && validCode(r.code) && !seen.has(r.code) && seen.add(r.code))
    .map(r => ({ code: r.code, at: Number(r.at) || 0, with: (Array.isArray(r.with) ? r.with : []).filter(n => typeof n === 'string').map(cleanName).filter(Boolean).slice(0, KEEP.friends), board: cleanBoard(r.board) }))
    .filter(r => r.with.length).sort((a, b) => b.at - a.at).slice(0, KEEP.rooms);
}

/** The list once you have been in this room with these friends. One that nobody else came to isn't worth keeping. */
export function remember(list, code, friends, board, at) {
  const rooms = cleanRooms(list), old = rooms.find(r => r.code === code);
  const names = [...new Set([...friends, ...(old?.with || [])])];
  return cleanRooms([{ code, at, with: names, board: mergeBoards(old?.board, board) }, ...rooms.filter(r => r !== old)]);
}
