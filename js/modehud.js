// What races and cops and robbers put on the screen: the menu, the goal bar's words and results.
import { MODE_UI as T } from './text.js';
import { ROUTES, RACE, COPS, PUBS, course, crawl } from './modedata.js';
import { rival } from './missions.js';

const $ = id => document.getElementById(id);
const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const fill = (line, values) => line.replace(/\{(\w+)\}/g, (_, k) => values[k]);
const clockface = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** { text, note } for the goal bar while a game is on. */
export function modeGoal(game) {
  const modes = game.modes, g = modes.state, since = game.clock - g.t0;
  if (g.ph === 'over') return { text: T.winner[g.win], note: '' };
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

export function createModeHud(game, { caught, closeMap }) {
  const modes = game.modes, card = $('games');
  $('mapgames').textContent = T.games;
  $('roomgames').textContent = T.short;
  let shown = '';

  const myId = () => game.share?.id || 1;
  const nameOf = id => id < 0 ? T.rivals[-id - 1] : id === myId() ? T.you : game.share?.peers.get(id)?.name || `#${id}`;

  const close = () => { card.hidden = true; };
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
    for (const id of ROUTES) button(T.routes[id], () => modes.race(id));
    box.append(el('p', T.raceAbout));
    button(T.pubRace, () => modes.pubs());
    box.append(el('p', T.pubAbout));
    const company = [...(game.share?.peers.values() || [])].some(p => p.shown);
    button(T.cops, () => modes.cops()).disabled = !company;
    box.append(el('p', company ? T.copsAbout : `${T.copsAbout} ${T.needFriend}`));
    if (modes.on) button(T.stop, () => modes.stop(), 'second');
    button(T.close, () => {}, 'second');
    card.replaceChildren(box);
    card.hidden = false;
  }

  const scores = g => Object.entries(g.scores).sort((a, b) => b[1] - a[1]).map(([id, n]) => fill(T.point, { who: nameOf(+id), n })).join('\n');

  /** A card at the end of each round and each game. */
  function update() {
    const g = modes.state;
    if (!g) return;
    const now = `${g.n}:${g.round}:${g.ph}`;
    if (now === shown) return;
    const before = shown;
    shown = now;
    if (g.ph === 'go') return close();
    // nothing to say about a game this device never saw running
    if (!before.startsWith(`${g.n}:`) || !(myId() in g.scores)) return;
    if (g.why === 'stopped') return caught(T.games, T.stopped);
    if (g.why === 'wrecked' && g.kind !== 'cops') return caught(T.result, T.wrecked);
    if (g.kind === 'race') {
      const lines = g.done.map(([id, t], i) => `${i + 1}. ${nameOf(id)}  ${clockface(t)}`);
      const late = [...g.ids, ...(g.order.length === 1 ? [-1, -2, -3] : [])].filter(id => !g.done.some(d => d[0] === id));
      return caught(T.result, [...lines, ...late.map(id => `${nameOf(id)}  ${T.noTime}`)].join('\n'));
    }
    if (g.kind === 'pubs') return caught(T.pubOver, g.done.map(([id, n], i) => `${i + 1}. ${nameOf(id)}  ${fill(n === 1 ? T.onePub : T.manyPubs, { n })}`).join('\n'));
    if (g.ph === 'over') caught(T.winner[g.win], `${fill(T.round, { n: g.round + 1, of: g.rounds })}. ${T.why[g.why]}\n${scores(g)}`);
    else caught(T.over, scores(g));
  }

  return { menu, update, get open() { return !card.hidden; } };
}
