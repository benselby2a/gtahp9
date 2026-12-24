// The settings: a menu leading to a page each for visuals, sounds, gameplay and so on.
import { SETTINGS_UI as T } from './noticetext.js';
import { savePanel } from './savepanel.js';
import { STORY_UI, MISSIONS, CAST, MAKER } from './storytext.js';
import { askCharacter } from './charscreen.js';
import { store } from './save.js';
import { voices, speak, canSpeak, quiet, castSort } from './voices.js';
import { settings, keep, watch, rebind, fresh, keyName, KEY_ACTIONS } from './settings.js';

const $ = id => document.getElementById(id);
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, act, className = '') => {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', act);
  return b;
};

const playing = () => document.body.classList.contains('playing');

export function createSettingsView(game, { lesson }) {
  const root = $('settings');
  let waiting = null;          // the action that the next key press is for
  let turn = 0;                // whose voice to try next
  let sub = 'menu';            // which of PAGES is up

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

  /** Voices on or off, and which for whom. Changing one lets you hear it. */
  function speech() {
    const who = toggle(T.speech, settings.speech, () => { settings.speech = !settings.speech; if (!settings.speech) quiet(); });
    if (!settings.speech) return [who];
    const list = voices();
    if (!list.length) return [who, el('p', '', T.noVoices)];
    const hear = sort => { const names = Object.keys(CAST).filter(k => !sort || castSort(k) === sort), k = names[turn++ % names.length], said = CAST[k].lines; speak(said[turn % said.length], k, { card: true }); };
    const picks = Object.entries(T.voices).map(([sort, label]) => {
      const pick = document.createElement('select');
      pick.append(new Option(T.mix, 'mix'), ...list.map(v => new Option(v.name, v.voiceURI)));
      pick.value = list.some(v => v.voiceURI === settings.voices[sort]) ? settings.voices[sort] : 'mix';
      pick.addEventListener('change', () => { settings.voices[sort] = pick.value; keep(); hear(sort); });
      return row(label, pick);
    });
    return [who, ...picks, button(T.hear, () => hear(), 'wide')];
  }

  function missionLog() {
    const L = STORY_UI.log, story = game.story, list = el('ul', 'log');
    for (const m of story.log()) {
      const item = el('li', m.done ? 'done' : m.active ? 'now' : '');
      item.append(el('span', 'tick', m.done ? '✓' : '○'), el('b', '', MISSIONS[m.id].title),
        el('small', '', `${L.from.replace('{name}', CAST[m.who].name)} ${m.active ? L.active : m.locked ? L.locked : L.idle}`));
      list.append(item);
    }
    let gnomes = 0;
    for (let i = 0; i < story.gnomeCount; i++) if (story.save.gnomes & (1 << i)) gnomes++;
    return [list, el('p', '', L.extra.replace('{jobs}', story.save.jobs).replace('{gnomes}', gnomes).replace('{of}', story.gnomeCount))];
  }

  /** Everything on or off: here, and on the title and pause cards. */
  const flipSound = () => { settings.mute = !settings.mute; if (settings.mute) quiet(); keep(); };
  const soundWords = () => settings.mute ? T.muted : T.unmuted;
  function soundButton() {
    const b = button(soundWords(), () => { flipSound(); draw('mute'); }, 'wide');
    b.dataset.name = 'mute';
    return b;
  }
  for (const b of document.querySelectorAll('.mute')) {
    b.addEventListener('click', flipSound);
    watch(() => { b.setAttribute('aria-label', T.sounds); b.setAttribute('aria-pressed', !settings.mute); });
  }

  function changeLook() {
    const save = game.story.save;
    askCharacter(save, ({ hair, dye, top, legs }) => { Object.assign(save, { hair, dye, top, legs }); store(save); }, { edit: true });
  }

  function keyList() {
    const keys = el('div', 'keylist');
    keys.append(el('h3', '', T.keys), el('p', '', T.keysAbout));
    for (const action of Object.keys(KEY_ACTIONS)) {
      const b = button(waiting === action ? T.press : keyName(settings.keys[action]), () => { waiting = action; draw(action); });
      b.dataset.name = action;
      keys.append(row(T.actions[action], b));
    }
    keys.append(button(T.resetKeys, () => { settings.keys = fresh().keys; keep(); draw(); }, 'second'));
    return keys;
  }

  /** Each page's contents. The first is the menu that leads to the rest. */
  const PAGES = {
    menu: () => [
      ...Object.keys(T.pages).map(id => turnTo(id, T.pages[id])),
      ...(game.story.save.made ? [button(MAKER.edit, changeLook, 'wide')] : []),
      ...(playing() && !game.share?.id && !game.story.step && !game.modes.on ? [button(STORY_UI.lesson, () => { open(false); lesson(); }, 'wide')] : []),
      turnTo('log', STORY_UI.log.title), turnTo('saved', STORY_UI.saved)],
    visuals: () => [
      choice(T.view, T.above, T.chase, settings.view === 'above', above => { settings.view = above ? 'above' : 'chase'; }),
      cycle(T.sky, T.skies, settings.sky, next => { settings.sky = next; }),
      cycle(T.season, T.seasons, settings.season, next => { settings.season = next; }),
      toggle(T.still, settings.still, () => { settings.still = !settings.still; }),
      toggle(T.safe, settings.safe, () => { settings.safe = !settings.safe; }),
      toggle(T.fps, settings.fps, () => { settings.fps = !settings.fps; })],
    sounds: () => [
      soundButton(),
      slider(T.sound, 'sound'),
      toggle(T.music, settings.music, () => { settings.music = !settings.music; }),
      ...(settings.music ? [slider(T.tune, 'tune')] : []),
      ...(canSpeak ? speech() : []),
      el('small', '', T.musicBy)],
    gameplay: () => [
      cycle(T.steering, T.steerings, settings.steering, next => { settings.steering = next; }),
      choice(T.side, T.left, T.right, !settings.lefty, left => { settings.lefty = !left; }),
      toggle(T.easy, settings.easy, () => { settings.easy = !settings.easy; }),
      keyList()],
    log: missionLog,
    saved: () => [savePanel(game)],
  };
  const TITLES = { menu: T.title, ...T.pages, log: STORY_UI.log.title, saved: STORY_UI.saved };
  function turnTo(id, words) {
    const b = button(words, () => { sub = id; draw(); }, 'wide');
    b.dataset.name = id;
    return b;
  }
  /** Back to the menu, on the button you came by. */
  function goBack() { const from = sub; waiting = null; sub = 'menu'; quiet(); draw(from); }

  let drawn = '';
  function draw(focus) {
    const card = el('div', 'card'), body = el('div', 'body'), scroll = drawn === sub ? root.querySelector('.body')?.scrollTop || 0 : 0;
    body.append(...PAGES[sub]());
    card.append(el('h2', '', TITLES[sub]), body, sub === 'menu' ? button(T.done, () => open(false), 'primary') : button(T.back, goBack, 'primary'));
    root.replaceChildren(card);
    body.scrollTop = scroll;
    drawn = sub;
    (focus ? root.querySelector(`[data-name="${focus}"]`) : root.querySelector('.primary'))?.focus({ preventScroll: true });
  }

  // ahead of the game's own handler, so that the key being chosen doesn't also do something
  addEventListener('keydown', e => {
    if (root.hidden || !$('select').hidden || (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    if (waiting) {
      e.preventDefault(); e.stopImmediatePropagation();
      const action = waiting;
      if (e.code === 'Escape') waiting = null;
      else if (rebind(settings, action, e.code)) { waiting = null; keep(); }
      draw(action);
    } else if (e.code === 'Escape') { e.stopImmediatePropagation(); if (sub === 'menu') open(false); else goBack(); }
  }, true);

  function open(on = root.hidden) {
    waiting = null;
    sub = 'menu';
    drawn = '';
    root.hidden = !on;
    if (on) draw(); else quiet();
  }
  for (const id of ['titlesettings', 'mapsettings', 'pausesettings']) {
    $(id).textContent = T.title;
    $(id).addEventListener('click', () => open(true));
  }

  // some browsers only know their voices a moment after they are asked
  globalThis.speechSynthesis?.addEventListener?.('voiceschanged', () => { if (!root.hidden && sub === 'sounds' && !waiting && document.activeElement?.tagName !== 'SELECT') draw(); });
  voices();
  return { open, get isOpen() { return !root.hidden; } };
}
