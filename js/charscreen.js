// Making your character: a name, hair, colours and a trait. Later on, just the hair and clothes.
import { MAKER, TRAITS } from './storytext.js';
import { PARTS, TRAIT_COUNT, lookOf } from './characters.js';
import { cleanName } from './protocol.js';
import { createPortrait } from './portrait.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (className, text = '') => Object.assign(el('button', className, text), { type: 'button' });
const css = c => '#' + c.toString(16).padStart(6, '0');

/** now: the character to begin with. then(character) once it is finished; Back changes nothing. */
export function askCharacter(now, then, { edit = false } = {}) {
  const root = document.getElementById('select'), back = document.activeElement;
  const made = { name: cleanName(now.name), trait: now.trait, hair: now.hair, dye: now.dye, skin: now.skin, top: now.top, legs: now.legs };
  const card = el('div', 'card'), head = el('div', 'you'), canvas = el('canvas'), side = el('div'), said = el('p', 'said');
  said.setAttribute('role', 'alert');
  const portrait = createPortrait(canvas);
  canvas.setAttribute('aria-hidden', 'true');
  side.append(el('h2', '', edit ? MAKER.edit : MAKER.title));

  const name = Object.assign(el('input'), { maxLength: 12, value: made.name, placeholder: MAKER.name, autocomplete: 'nickname', enterKeyHint: 'done' });
  name.setAttribute('aria-label', MAKER.name);
  name.addEventListener('input', () => { said.textContent = ''; });
  name.addEventListener('keydown', e => { if (e.key === 'Enter') name.blur(); });
  if (!edit) side.append(name, said);
  head.append(canvas, side);
  card.append(head);

  /** A row of things to pick one of. */
  function group(key, count, dress, kind) {
    const box = el('div', kind);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', MAKER[key]);
    const all = Array.from({ length: count }, (_, i) => {
      const b = button();
      dress(b, i);
      b.addEventListener('click', () => pick(i));
      box.append(b);
      return b;
    });
    const mark = () => all.forEach((b, n) => b.setAttribute('aria-pressed', n === made[key]));
    const pick = i => { made[key] = i; mark(); if (key !== 'trait') portrait.show(lookOf(made)); };
    mark();
    card.append(el('h3', '', MAKER[key]), box);
  }
  for (const [key, list] of Object.entries(PARTS)) {
    if (edit && key === 'skin') continue;
    if (key === 'hair') group(key, list.length, (b, i) => { b.textContent = MAKER.styles[list[i]]; }, 'styles');
    else group(key, list.length, (b, i) => { b.style.background = css(list[i]); b.setAttribute('aria-label', `${MAKER[key]} ${i + 1}`); }, 'colours');
  }
  if (!edit) {
    group('trait', TRAIT_COUNT, (b, i) => b.append(el('b', '', TRAITS[i].name), el('small', '', TRAITS[i].about)), 'traits');
    card.append(el('p', 'fair', MAKER.fair));
  }

  function close() {
    portrait.close();
    root.hidden = true;
    root.replaceChildren();
    back?.focus?.({ preventScroll: true });
  }
  const go = button('go', edit ? MAKER.save : MAKER.go), leave = button('second', MAKER.back), foot = el('div', 'foot');
  go.addEventListener('click', () => {
    made.name = edit ? made.name : cleanName(name.value);
    if (!made.name && !edit) { said.textContent = MAKER.needName; root.scrollTop = 0; name.focus(); return; }
    close();
    then(made);
  });
  leave.addEventListener('click', close);
  foot.append(leave, go);
  card.append(foot);
  root.replaceChildren(card);
  root.hidden = false;
  root.scrollTop = 0;
  portrait.show(lookOf(made));
}
