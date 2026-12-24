// The cards a new game opens with: hello, and who to talk to for the tutorial. And those for when that
// is done: how missions and challenges work, and how to spot them. The words are WELCOME in storytext.js.
import { WELCOME as W } from './storytext.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

export function createWelcome() {
  const root = document.getElementById('welcome');
  let pages = [], at = 0, then = null, yes = '', no = '';

  const button = (text, act, className = '') => {
    const b = el('button', className, text);
    b.type = 'button';
    b.addEventListener('click', act);
    return b;
  };
  function finish(play) {
    root.hidden = true;
    root.replaceChildren();
    then(play);
  }

  const hello = name => [el('h2', '', W.title.replace('{name}', name)), ...W.hello.map(t => el('p', '', t))];
  /** A heading and some things to know, each with its picture. */
  function points(title, all) {
    const list = el('ul', 'todo');
    for (const [icon, what, about] of all) {
      const item = el('li'), words = el('div');
      words.append(el('b', '', what), el('span', '', about));
      item.append(el('i', '', icon), words);
      list.append(item);
    }
    return [el('h2', '', title), list];
  }
  const start = () => [el('span', 'tag', W.tag), el('h2', '', W.startTitle), ...W.start.map(t => el('p', '', t))];

  function draw() {
    const card = el('div', 'card'), last = at === pages.length - 1;
    card.append(...pages[at]());
    const on = button(last ? yes : W.next, () => { if (last) finish(true); else { at++; draw(); } }, 'go');
    card.append(on);
    if (last && no) card.append(button(no, () => finish(false), 'second'));
    if (pages.length > 1) {
      const dots = el('div', 'dots');
      dots.setAttribute('aria-label', W.page.replace('{n}', at + 1).replace('{of}', pages.length));
      pages.forEach((_, i) => dots.append(el('i', i === at ? 'on' : '')));
      card.append(dots);
    }
    root.replaceChildren(card);
    root.scrollTop = 0;
    root.hidden = false;
    on.focus();
  }
  // Enter and Space press the button that is lit, and do nothing in the game behind
  addEventListener('keydown', e => { if (!root.hidden) e.stopImmediatePropagation(); }, true);

  return {
    get open() { return !root.hidden; },
    /** name: who to greet, or null to leave that card out. done(play): whether they want the tutorial. */
    show(name, done) {
      pages = [...(name === null ? [] : [() => hello(name)]), start];
      at = 0; then = done; yes = W.go; no = W.skip;
      draw();
    },
    /** The tutorial is done: what else there is, and how it works. */
    more(done) {
      pages = [() => points(W.missionsTitle, W.missions), () => points(W.otherTitle, W.other)];
      at = 0; then = done; yes = W.gotIt; no = '';
      draw();
    },
    /** For somebody who left part way through the tutorial: one card, to start it again or skip it. */
    ask(name, done) {
      pages = [() => [el('span', 'tag', W.tag), el('h2', '', W.backTitle.replace('{name}', name)), ...W.back.map(t => el('p', '', t))]];
      at = 0; then = done; yes = W.again; no = W.skip;
      draw();
    },
  };
}
