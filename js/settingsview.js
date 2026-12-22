// The settings card, opened from the title screen or the big map.
import { SETTINGS_UI as T } from './noticetext.js';
import { savePanel } from './savepanel.js';
import { STORY_UI } from './storytext.js';
import { settings, keep, rebind, fresh, keyName, KEY_ACTIONS } from './settings.js';

const $ = id => document.getElementById(id);
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, act, className = '') => {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', act);
  return b;
};

export function createSettingsView(game) {
  const root = $('settings');
  let waiting = null;          // the action that the next key press is for
  let saving = false;          // on the saved game page

  const row = (label, control) => {
    const r = el('label', 'set');
    r.append(el('span', '', label), control);
    return r;
  };
  const toggle = (label, on, flip) => {
    const b = button(on ? T.on : T.off, () => { flip(); keep(); draw(label); });
    b.setAttribute('aria-pressed', on);
    b.dataset.name = label;
    return row(label, b);
  };
  const slider = (label, key) => {
    const s = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, step: 5, value: Math.round(settings[key] * 100) });
    s.addEventListener('input', () => { settings[key] = s.value / 100; keep(); });
    return row(label, s);
  };
  const choice = (label, a, b, isA, pick) => {
    const c = button(isA ? a : b, () => { pick(!isA); keep(); draw(label); });
    c.dataset.name = label;
    return row(label, c);
  };

  // one button that goes round its choices
  const cycle = (label, names, now, pick) => {
    const keys = Object.keys(names), c = button(names[now], () => { pick(keys[(keys.indexOf(now) + 1) % keys.length]); keep(); draw(label); });
    c.dataset.name = label;
    return row(label, c);
  };

  function draw(focus) {
    if (saving) {
      const page = el('div', 'card');
      page.append(el('h2', '', STORY_UI.saved), savePanel(game), button(T.back, () => { saving = false; draw(); }, 'primary'));
      root.replaceChildren(page);
      return;
    }
    const card = el('div', 'card');
    card.append(el('h2', '', T.title),
      slider(T.sound, 'sound'), 
      choice(T.steering, T.wheel, T.buttons, settings.steering === 'wheel', wheel => { settings.steering = wheel ? 'wheel' : 'buttons'; }),
      toggle(T.lefty, settings.lefty, () => { settings.lefty = !settings.lefty; }),
      toggle(T.still, settings.still, () => { settings.still = !settings.still; }),
      toggle(T.safe, settings.safe, () => { settings.safe = !settings.safe; }),
      cycle(T.sky, T.skies, settings.sky, next => { settings.sky = next; }),
      button(STORY_UI.saved, () => { saving = true; draw(); }, 'wide'));
    const keys = el('div', 'keylist');
    keys.append(el('h3', '', T.keys), el('p', '', T.keysAbout));
    for (const action of Object.keys(KEY_ACTIONS)) {
      const b = button(waiting === action ? T.press : keyName(settings.keys[action]), () => { waiting = action; draw(action); });
      b.dataset.name = action;
      keys.append(row(T.actions[action], b));
    }
    keys.append(button(T.resetKeys, () => { settings.keys = fresh().keys; keep(); draw(); }, 'second'));
    card.append(keys, button(T.done, () => open(false), 'primary'));
    const scroll = root.scrollTop;
    root.replaceChildren(card);
    root.scrollTop = scroll;
    if (focus) root.querySelector(`[data-name="${focus}"]`)?.focus();
  }

  // ahead of the game's own handler, so that the key being chosen doesn't also do something
  addEventListener('keydown', e => {
    if (root.hidden || (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    if (waiting) {
      e.preventDefault(); e.stopImmediatePropagation();
      const action = waiting;
      if (e.code === 'Escape') waiting = null;
      else if (rebind(settings, action, e.code)) { waiting = null; keep(); }
      draw(action);
    } else if (e.code === 'Escape') { e.stopImmediatePropagation(); open(false); }
  }, true);

  function open(on = root.hidden) {
    waiting = null;
    saving = false;
    root.hidden = !on;
    if (on) draw();
  }
  for (const id of ['titlesettings', 'mapsettings']) {
    $(id).textContent = T.title;
    $(id).addEventListener('click', () => open(true));
  }

  return { open, get isOpen() { return !root.hidden; } };
}
