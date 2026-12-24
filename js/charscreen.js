// Making your character: a name, hair and colours, each with arrows either side. Later on, just the hair and clothes.
import { MAKER } from './storytext.js';
import { PARTS, lookOf } from './characters.js';
import { cleanName } from './protocol.js';
import { createPortrait } from './portrait.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (className, text = '') => Object.assign(el('button', className, text), { type: 'button' });
const css = c => '#' + c.toString(16).padStart(6, '0');

/** now: the character to begin with. then(character) once it is finished; Back changes nothing. */
export function askCharacter(now, then, { edit = false } = {}) {
  const root = document.getElementById('select'), back = document.activeElement;
  const made = { name: cleanName(now.name), hair: now.hair, dye: now.dye, skin: now.skin, top: now.top, legs: now.legs };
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

  /** One part: what it is now, between arrows that go round all there is. Colours show the ones either side too. */
  function part(key, list) {
    const box = el('div', 'part'), now = el('div', 'now'), at = n => (made[key] + n + list.length) % list.length;
    box.dataset.part = key;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', MAKER[key]);
    now.setAttribute('aria-live', 'polite');
    const draw = () => {
      if (key === 'hair') { now.textContent = MAKER.styles[list[made[key]]]; return; }
      now.replaceChildren(...[-1, 0, 1].map(n => { const c = el('i'); c.style.background = css(list[at(n)]); return c; }));
      now.setAttribute('aria-label', MAKER.nth.replace('{n}', made[key] + 1).replace('{of}', list.length));
    };
    const arrow = (step, className, label, d) => {
      const b = button(className);
      b.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
      b.setAttribute('aria-label', `${label}: ${MAKER[key]}`);
      b.addEventListener('click', () => { made[key] = at(step); draw(); portrait.show(lookOf(made)); });
      return b;
    };
    draw();
    box.append(el('span', '', MAKER[key]), arrow(-1, 'prev', MAKER.before, 'M15 5l-7 7 7 7'), now, arrow(1, 'next', MAKER.after, 'M9 5l7 7-7 7'));
    return box;
  }
  const parts = el('div', 'parts');
  for (const [key, list] of Object.entries(PARTS)) if (!edit || key !== 'skin') parts.append(part(key, list));
  card.append(parts);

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
