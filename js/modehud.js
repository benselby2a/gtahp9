// What races and cops and robbers put on the screen: the menu, the goal bar's words and results.
import { MODE_UI as T, UI } from './text.js';
import { RACE, COPS, PUBS, course, crawl, starts, raceHere } from './modedata.js';
import { PARTY, PARTY_KINDS } from './partygames.js';
import { rival } from './missions.js';

const $ = id => document.getElementById(id);
const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const fill = (line, values) => line.replace(/\{(\w+)\}/g, (_, k) => values[k]);
const clockface = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const bits = n => { let k = 0; for (; n; n >>= 1) k += n & 1; return k; };

/** The same for the games in partygames.js: what to do, and how long is left. */
function partyGoal(game, g, since) {
  const me = game.share?.id || 1, t = since - PARTY.count, P = PARTY[g.kind], S = T[g.kind];
  const note = t < 0 ? String(Math.ceil(-t)) : t < 1.5 ? T.go : clockface(Math.max(0, (g.limit || P.time) - t));
  let text = '';
  if (g.kind === 'gnome') text = g.holder === me ? S.mine : g.holder ? fill(S.theirs, { who: game.share?.peers.get(g.holder)?.name || UI.someone }) : S.loose;
  else if (g.kind === 'parking') {
    const got = g.taken.find(k => k[0] === me);
    text = got ? fill(S.done, { marks: S.marks[got[2]] }) : g.taken.length >= g.bays.length ? S.full : fill(S.go, { lot: g.lot ? fill(S.at, { lot: g.lot }) : '' });
  } else if (g.kind === 'getaway') {
    const n = bits(g.bits), of = COPS.need;
    text = t < 0 ? S.ready : g.driver !== me ? fill(S.throw, { n: Math.min(n, of), of }) : n >= of ? S.away : fill(S.grab, { n, of });
  } else text = g.driver === me ? fill(S.drive, { to: g.to, n: Math.ceil(game.modes.progress.left ?? g.left) }) : fill(S.guard, { n: Math.ceil(g.left) });
  return { text, note };
}

/** { text, note } for the goal bar while a game is on. */
export function modeGoal(game) {
  const modes = game.modes, g = modes.state, since = game.clock - g.t0;
  if (g.ph === 'over') return { text: T.winner[g.win] || T.party[g.kind]?.[0] || '', note: '' };
  if (PARTY_KINDS.includes(g.kind)) return partyGoal(game, g, since);
  if (g.kind === 'race') {
    const { points, rivals } = course(g.route, game.story.places, game.world.map.pois), mine = modes.progress;
    if (mine.t) return { text: fill(T.finished, { t: clockface(mine.t) }), note: '' };
    const wait = RACE.count - since;
    let note = wait > 0 ? String(Math.ceil(wait)) : wait > -1.5 ? T.go : clockface(since - RACE.count);
    // alone, say where you are among the committee
    if (wait <= -1.5 && g.order.length === 1) {
      const run = { t0: g.t0 }, step = { route: course(g.route, game.story.places, game.world.map.pois).route, rivals };
      const ahead = rivals.filter((_, n) => rival(run, step, n, game.clock).gone > mine.cp * RACE.gate).length;
      note = fill(T.place, { n: ahead + 1, of: rivals.length + 1 });
    }
    return { text: fill(T.race, { route: T.routes[g.route].split(',')[0], n: mine.cp, of: points.length }), note };
  }
  if (g.kind === 'pubs') {
    const mine = modes.progress, of = crawl(game.world).pubs.length, wait = RACE.count - since;
    const toast = mine.last && game.clock - mine.last.at < 3 && fill(T.pubIn[mine.cp % T.pubIn.length], { pub: mine.last.name });
    return { text: mine.out ? T.pubOut : toast || fill(T.pubs, { n: mine.cp, of }),
      note: wait > 0 ? String(Math.ceil(wait)) : wait > -1.5 ? T.go : clockface(Math.max(0, RACE.count + PUBS.time - since)) };
  }
  const me = game.share?.id || 1, side = modes.role(me), took = modes.took;
  const wait = COPS.count + (side === 'police' ? COPS.lead : 0) - since;
  const text = wait > 0 ? T.ready[side] : g.caught.includes(me) ? T.nicked
    : side === 'police' ? fill(T.chase, { n: took, of: COPS.bags })
    : took >= COPS.need ? T.away : fill(T.grab, { n: took, of: COPS.need });
  return { text, note: wait > 0 ? String(Math.ceil(wait)) : clockface(Math.max(0, COPS.count + COPS.round - since)) };
}

/** goTo: puts a waypoint on the map. */
export function createModeHud(game, { caught, closeMap, scored, goTo, say }) {
  const modes = game.modes, card = $('games');
  $('mapgames').textContent = T.games;
  $('roomgames').textContent = T.short;
  let shown = '', tally = '', put = false;      // put: a card of ours may be up

  const myId = () => game.share?.id || 1;
  const nameOf = id => id < 0 ? T.rivals[-id - 1] : id === myId() ? T.you : game.share?.peers.get(id)?.name || `#${id}`;

  const close = () => { card.hidden = true; };
  const begin = id => id === 'pubs' ? modes.pubs() : modes.race(id);
  function menu(open = card.hidden) {
    if (!open) return close();
    closeMap();
    const box = el('div', '', 'card');
    const button = (text, act, className = '') => {
      const b = el('button', text, className);
      b.type = 'button';
      b.addEventListener('click', () => { act(); close(); });
      box.append(b);
      return b;
    };
    box.append(el('h2', T.games));
    if (modes.busy) box.append(el('p', T.busy));
    const none = modes.busy;
    // a race starts from its own start line, and from anywhere else you are shown the way there
    const all = starts(game), here = raceHere(game), me = game.car || game.ride || game.person;
    const race = id => {
      const name = id === 'pubs' ? T.pubRace : T.routes[id], at = all[id], d = Math.hypot(at.x - me.x, at.y - me.y);
      const far = d < 1000 ? `${Math.max(1, Math.round(d / 50)) * 50} m` : `${(d / 1000).toFixed(1)} km`;
      const go = () => { goTo({ ...at, name, kind: id === 'pubs' ? 'pubs' : 'race' }); say(T.raceThere, 5); };
      button(fill(id === here ? T.raceGo : T.raceFar, { race: name, far }), id === here ? () => begin(id) : go).disabled = none;
    };
    box.append(el('p', T.raceWhere));
    for (const id of Object.keys(all)) if (id !== 'pubs') race(id);
    box.append(el('p', T.raceAbout));
    race('pubs');
    box.append(el('p', T.pubAbout));
    const company = [...(game.share?.peers.values() || [])].some(p => p.shown);
    box.append(el('h3', T.needsFriends));
    if (!company) box.append(el('p', T.needFriend));
    button(T.cops, () => modes.cops()).disabled = !company || none;
    box.append(el('p', T.copsAbout));
    for (const kind of PARTY_KINDS) {
      button(T.party[kind][0], () => modes.party(kind)).disabled = !company || none;
      box.append(el('p', T.party[kind][1]));
    }
    if (modes.on) button(T.stop, () => modes.stop(), 'second');
    button(T.close, () => {}, 'second').dataset.key = 'Esc';
    card.replaceChildren(box);
    card.hidden = false;
  }

  const scores = g => Object.entries(g.scores).sort((a, b) => b[1] - a[1]).map(([id, n]) => fill(T.point, { who: nameOf(+id), n })).join('\n');

  const everyone = () => [myId(), ...(game.share?.peers.keys() || [])];
  /** Who has won most so far this evening, for under a result. */
  function standings() {
    const list = everyone().map(id => [id, modes.winsOf(id)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
    return list.length ? `\n\n${T.tonight}\n${list.map(([id, n]) => (modes.leads(id) ? '👑 ' : '') + fill(T.winsOf, { who: nameOf(id), n })).join('\n')}` : '';
  }

  function partyResult(g) {
    const S = T[g.kind];
    if (g.kind === 'gnome') return [S.over, g.done.map(([id, n]) => fill(S.score, { who: nameOf(id), n })).join('\n')];
    if (g.kind === 'parking') {
      if (g.ph === 'end') return [S.over, scores(g)];
      const got = id => g.taken.find(k => k[0] === id)?.[2] || 0, more = g.round + 1 < g.rounds;
      return [T.party.parking[0], `${fill(more && g.bays.length > 1 ? S.next : S.last, { n: g.round + 1, of: g.rounds })}\n${g.taken.length ? '' : S.none + '\n'}`
        + g.ids.slice().sort((a, b) => g.scores[b] - g.scores[a]).map(id => fill(S.line, { who: nameOf(id), n: g.scores[id], got: got(id) })).join('\n')];
    }
    return g.win === 'gang' ? [S.win, g.kind === 'trifle' ? fill(S.took, { n: Math.ceil(g.left) }) : S.why[g.why]] : [S.lose, S.why[g.why]];
  }

  /** A card at the end of each round and each game. */
  function update() {
    const wins = JSON.stringify(modes.board);
    if (wins !== tally) { tally = wins; scored?.(); }
    const g = modes.state;
    if (!g) return;
    const now = `${g.n}:${g.round}:${g.ph}`;
    if (now === shown) return;
    const before = shown;
    shown = now;
    if (g.ph === 'ask') return;
    if (g.ph === 'go') {
      if (put) $('caught').hidden = true;      // the next round has begun
      put = false;
      return close();
    }
    // nothing to say about a game this device never saw running
    if (!before.startsWith(`${g.n}:`) || !(myId() in g.scores)) return;
    put = true;
    if (g.why === 'stopped') return caught(T.games, T.stopped);
    if (T.party[g.kind]) {
      if (g.why === 'left' && !T[g.kind].why) return caught(T.games, T.stopped);
      const [title, text] = partyResult(g);
      return caught(title, g.ph === 'end' ? text + standings() : text);
    }
    if (g.why === 'wrecked' && g.kind !== 'cops') return caught(T.result, T.wrecked);
    if (g.kind === 'race') {
      const lines = g.done.map(([id, t], i) => `${i + 1}. ${nameOf(id)}  ${clockface(t)}`);
      const late = [...g.ids, ...(g.order.length === 1 ? [-1, -2, -3] : [])].filter(id => !g.done.some(d => d[0] === id));
      return caught(T.result, [...lines, ...late.map(id => `${nameOf(id)}  ${T.noTime}`)].join('\n') + standings());
    }
    if (g.kind === 'pubs') return caught(T.pubOver, g.done.map(([id, n], i) => `${i + 1}. ${nameOf(id)}  ${fill(n === 1 ? T.onePub : T.manyPubs, { n })}`).join('\n') + standings());
    if (g.ph === 'over') caught(T.winner[g.win], `${fill(T.round, { n: g.round + 1, of: g.rounds })}. ${T.why[g.why]}\n${scores(g)}`);
    else caught(T.over, scores(g) + standings());
  }

  return { menu, update, get open() { return !card.hidden; } };
}
