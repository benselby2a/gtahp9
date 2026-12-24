// The card that asks whether you want to play a game somebody in the room has suggested, and tells
// whoever suggested it how it is going. It never stops what you are doing. The rules are in modes.js.
import { MODE_UI as T, UI } from './text.js';
import { ASK } from './modedata.js';

const el = (tag, text = '', className = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const fill = (line, values) => line.replace(/\{(\w+)\}/g, (_, k) => values[k]);
const nameOfGame = g => g.kind === 'race' ? T.routes[g.route] : g.kind === 'pubs' ? T.pubRace : g.kind === 'cops' ? T.cops : T.party[g.kind][0];
const about = g => g.kind === 'race' ? T.invite.race : g.kind === 'pubs' ? T.pubAbout : g.kind === 'cops' ? T.copsAbout : T.party[g.kind][1];

export function createInvite(game, say) {
  const card = document.getElementById('invite'), modes = game.modes;
  let shown = '', choices = [], told = 0, asked = 0;

  function show(text, more, buttons) {
    card.replaceChildren(el('b', text), ...(more ? [el('p', more)] : []));
    const row = el('div', '', 'row');
    choices = buttons.map(([label, act], i) => {
      const b = el('button', label, i ? 'second' : 'go');
      b.type = 'button';
      b.dataset.key = i ? 'N' : 'Y';
      b.disabled = !act;
      b.addEventListener('click', () => { act?.(); b.blur(); });
      row.append(b);
      return b;
    });
    card.append(row);
    card.hidden = false;
    card.classList.toggle('waiting', !choices.length);
    document.body.classList.toggle('asked', !!choices.length);      // any result card waits its turn
  }

  function update() {
    const g = game.share?.id ? modes.state : null, me = game.share?.id;
    if (g && g.n !== told && g.ph !== 'ask') {
      told = g.n;
      if (g.why === 'few' && g.by === me) say(T.invite.few, 5);
      // they have started, and this device isn't in it
      if ((g.ph === 'go' || g.ph === 'over') && !g.ids.includes(me)) say(fill(T.invite.without, { game: nameOfGame(g) }), 6);
    }
    const mine = g?.by === me, reply = modes.reply;
    if (!g || g.ph !== 'ask' || (!mine && reply === false)) {
      if (shown) document.body.classList.remove('asked');
      card.hidden = true;
      shown = '';
      choices = [];
      return;
    }
    if (g.n !== asked) { asked = g.n; if (!mine) navigator.vibrate?.(30); }
    const left = Math.max(0, Math.ceil(ASK.time - (game.clock - g.t0))), key = `${g.n}:${g.v}:${left}:${reply}`;
    if (key === shown) return;
    const fresh = shown.split(':')[0] !== String(g.n) || shown.split(':')[3] !== String(reply) || shown.split(':')[1] !== String(g.v);
    shown = key;
    if (fresh) {
      const what = { who: game.share.peers.get(g.by)?.name || UI.someone, game: nameOfGame(g), n: g.yes.length - 1 };
      if (mine) show(fill(T.invite.asking, what), what.n ? fill(what.n === 1 ? T.invite.one : T.invite.some, what) : '', [[T.invite.now, modes.enough ? () => modes.now() : null], [T.invite.cancel, () => modes.stop()]]);
      else if (reply) show(fill(T.invite.joined, what), '', []);
      else show(fill(T.invite.asks, what), about(g) + (game.story.step ? ` ${T.invite.mission}` : ''), [[T.invite.yes, () => modes.answer(true)], [T.invite.no, () => modes.answer(false)]]);
      card.append(el('small'));
    }
    card.lastChild.textContent = fill(T.invite.left, { n: left });
  }

  // Y and N, whatever else they do, while there is something to answer
  addEventListener('keydown', e => {
    const b = { KeyY: choices[0], KeyN: choices[1] }[e.code];
    if (!b || card.hidden || e.repeat || e.target.tagName === 'INPUT' || !document.getElementById('settings').hidden) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    b.click();
  }, true);

  return { update };
}
