// Playing with friends: the choices on the title screen and the room panel while you play.
import { UI, MODE_UI } from './text.js';
import { COLOURS, cleanCode, cleanName, cleanColour, makeCode, validCode } from './protocol.js';
import { connect } from './net.js';
import { cleanRooms, remember } from './myrooms.js';

const $ = id => document.getElementById(id);
const REMEMBER = 12 * 3600 * 1000;

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('bucks.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('bucks.' + k, JSON.stringify(v)); } catch { /* private browsing */ } },
};

function setUrl(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code); else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}

/** play() starts the game. share is the shared-town rules. you: { name, ready(then), wins(id) }: ready sees that you have a character; wins is { n, crown }; board and seat(board) are the room's scoreboard. */
export function createLobby(share, play, you) {
  const profile = store.get('profile') || {};
  const before = cleanName(profile.name);      // from when a room asked for a name of its own
  profile.colour = cleanColour(profile.colour ?? Math.floor(Math.random() * COLOURS.length));

  const codeBox = $('code');
  codeBox.placeholder = UI.codePrompt;
  const swatches = COLOURS.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = '#' + c.toString(16).padStart(6, '0');
    b.setAttribute('aria-label', `${UI.colour} ${i + 1}`);
    b.addEventListener('click', () => pick(i));
    $('swatches').append(b);
    return b;
  });
  const pick = i => { profile.colour = i; swatches.forEach((b, n) => b.setAttribute('aria-pressed', n === i)); };
  pick(profile.colour);

  let net = null, room = null, status = '';

  function panel() {
    $('room').hidden = !room;
    if (!room) return;
    $('roomcode').textContent = `${UI.room} ${room}`;
    $('roomstatus').textContent = UI.status[status] || '';
    const me = { name: profile.name, colour: profile.colour, you: true, id: share.id };
    const rows = [me, ...share.peers.values()].map(p => {
      const li = document.createElement('li');
      li.style.setProperty('--colour', '#' + COLOURS[cleanColour(p.colour)].toString(16).padStart(6, '0'));
      li.textContent = (p.name || UI.someone) + (p.you ? ` (${UI.you})` : '');
      const { n, crown } = you.wins(p.id);
      if (n) li.textContent = `${crown ? '👑 ' : ''}${li.textContent} · ${(n === 1 ? MODE_UI.oneWin : MODE_UI.wins).replace('{n}', n)}`;
      return li;
    });
    $('players').replaceChildren(...rows);
    const friends = [...share.peers.values()].map(p => p.name).filter(Boolean);
    if (status === 'on' && friends.length) store.set('rooms', remember(store.get('rooms'), room, friends, you.board, Date.now()));
  }

  /** In a room, or on the way into one. */
  const inRoom = () => room !== null;
  function leave() {
    net?.close();
    net = null;
    room = null;
    share.stop();
    store.set('room', null);
    setUrl(null);
    you.seat({});
    panel();
  }

  function join(code) {
    if (!validCode(code)) { codeBox.focus(); return; }
    you.ready(() => enter(code));
  }

  function enter(code) {
    profile.name = you.name;
    store.set('profile', profile);
    $('lobby').hidden = true;
    net?.close();
    share.stop();
    room = code;
    status = '';
    you.seat(cleanRooms(store.get('rooms')).find(r => r.code === code)?.board);
    store.set('room', { code, at: Date.now() });
    setUrl(code);
    net = connect(code, profile, {
      text(m) { share.message(m, performance.now()); panel(); },
      binary(b) { share.binary(b, performance.now()); },
      status(s) {
        status = s;
        if (s !== 'on' && s !== 'joining') share.stop();
        if (s === 'full' || s === 'old' || s === 'newer') { store.set('room', null); setUrl(null); you.seat({}); }
        panel();
      },
    });
    panel();
    play();
  }

  // a link, or the room you were in before closing the page
  const linked = cleanCode(new URLSearchParams(location.search).get('room'));
  const saved = store.get('room');
  const offer = validCode(linked) ? linked : saved && Date.now() - saved.at < REMEMBER ? saved.code : null;
  if (offer) {
    $('rejoin').textContent = `${offer === linked ? UI.join : UI.rejoin} ${offer}`;
    $('rejoin').hidden = false;
    $('rejoin').addEventListener('click', () => join(offer));
    $('play').textContent = UI.alone;
    $('play').classList.add('second');
  }

  /** On the title screen: the rooms you have shared, and who with. */
  const company = names => UI.with.replace('{who}', names.length > 1 ? names.slice(0, -1).join(', ') + UI.and + names.at(-1) : names[0]);
  function rooms() {
    const all = cleanRooms(store.get('rooms')), offered = !$('rejoin').hidden && offer, list = all.filter(r => r.code !== offered), box = $('myrooms');
    const last = all.find(r => r.code === offered);
    if (last) $('rejoin').replaceChildren(`${UI.rejoin} ${offered}`, Object.assign(document.createElement('small'), { textContent: company(last.with) }));
    box.hidden = !list.length;
    box.replaceChildren(Object.assign(document.createElement('h2'), { textContent: UI.yourRooms }), ...list.map(r => {
      const row = document.createElement('div'), go = document.createElement('button'), bin = document.createElement('button');
      row.className = 'row';
      go.type = bin.type = 'button';
      go.append(Object.assign(document.createElement('b'), { textContent: r.code }), Object.assign(document.createElement('small'), { textContent: company(r.with) }));
      go.addEventListener('click', () => join(r.code));
      bin.className = 'second';
      bin.textContent = '✕';
      bin.setAttribute('aria-label', UI.forget.replace('{code}', r.code));
      bin.addEventListener('click', () => { store.set('rooms', cleanRooms(store.get('rooms')).filter(o => o.code !== r.code)); rooms(); });
      row.append(go, bin);
      return row;
    }));
  }
  rooms();

  // the pop-up over the title screen
  const open = on => { $('lobby').hidden = !on; $(on ? 'create' : 'friends').focus(); };
  $('friends').addEventListener('click', () => open(true));
  $('closelobby').addEventListener('click', () => open(false));
  $('lobby').addEventListener('click', e => { if (e.target === $('lobby')) open(false); });
  addEventListener('keydown', e => { if (e.code === 'Escape' && !$('lobby').hidden && $('select').hidden) open(false); });
  $('create').addEventListener('click', () => join(makeCode(Math.random)));
  $('joinform').addEventListener('submit', e => { e.preventDefault(); join(cleanCode(codeBox.value)); });
  codeBox.addEventListener('input', () => { codeBox.value = cleanCode(codeBox.value); });
  $('play').addEventListener('click', () => { if (offer && !room) { store.set('room', null); setUrl(null); } });

  $('leave').addEventListener('click', leave);
  $('copylink').addEventListener('click', async () => {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('room', room);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ url: url.href });
      else { await navigator.clipboard.writeText(url.href); $('copylink').textContent = UI.copied; setTimeout(() => { $('copylink').textContent = UI.copyLink; }, 2000); }
    } catch { /* closed the share sheet */ }
  });

  return {
    send: data => net?.send(data),
    refresh: panel, before, leave, inRoom, rooms,
    get offered() { return offer ? $('rejoin') : null; },
  };
}
