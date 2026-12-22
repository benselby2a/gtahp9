// The saved game, on its own page of the settings: your code, loading one, and starting afresh.
import { STORY_UI } from './storytext.js';
import { encode, decode, store, fresh, forgetWhere } from './save.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, type = 'button', className = '') => Object.assign(el('button', className, text), { type });

export function savePanel(game) {
  const save = game.story.save, panel = el('div', 'savepanel');
  const code = el('code', '', encode(save)), said = el('p');
  const copy = button(STORY_UI.copy);
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code.textContent); copy.textContent = STORY_UI.copied; } catch { /* select it by hand */ }
  });
  const form = el('form'), box = el('input');
  Object.assign(box, { placeholder: STORY_UI.paste, autocomplete: 'off', spellcheck: false, enterKeyHint: 'go' });
  form.append(box, button(STORY_UI.load, 'submit'));

  /** Take on a different save and start the game again from it. */
  function swap(next) {
    Object.assign(save, next);
    game.trouble.money = save.money;      // or the running game would write the old sum back
    store(save);
    forgetWhere();
    location.reload();
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const found = decode(box.value);
    if (found) swap(found); else said.textContent = STORY_UI.badCode;
  });
  const wipe = button(STORY_UI.wipe, 'button', 'second');
  let sure = false;
  wipe.addEventListener('click', () => {
    if (!sure) { sure = true; wipe.textContent = STORY_UI.wipeSure; return; }
    swap(fresh());
  });
  panel.append(el('p', '', STORY_UI.code), code, copy, form, said, wipe);
  return panel;
}
