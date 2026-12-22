// Who you are today: asked as each game starts, with the last one already picked.
import { STORY_UI, WHO } from './storytext.js';
import { CHARACTERS } from './characters.js';
import { store } from './save.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (className, text = '') => Object.assign(el('button', className, text), { type: 'button' });

export function createCharScreen(save) {
  const root = document.getElementById('select');
  /** Show the four, and call then() once one is taken. */
  return function ask(then) {
    const card = el('div', 'card'), go = button('go');
    const cards = CHARACTERS.map((c, i) => {
      const b = button('who');
      const shirt = el('i');
      shirt.style.background = '#' + c.look.shirt.toString(16).padStart(6, '0');
      const name = el('b', '', WHO[i].name);
      name.prepend(shirt);
      b.append(name, el('p', '', WHO[i].story), el('small', '', WHO[i].about));
      b.addEventListener('click', () => pick(i));
      return b;
    });
    function pick(i) {
      save.who = i;
      cards.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
      go.textContent = STORY_UI.playAs.replace('{name}', WHO[i].name);
    }
    go.addEventListener('click', () => {
      save.picked = 1;
      store(save);
      root.hidden = true;
      then();
    });
    card.append(el('h2', '', STORY_UI.who), ...cards, go);
    root.replaceChildren(card);
    pick(save.who);
    root.hidden = false;
    go.focus({ preventScroll: true });
    root.scrollTop = 0;
  };
}
