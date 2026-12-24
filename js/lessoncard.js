// The tutorial, stopping the game until you have read it, for things you could miss: not for what you have to do
// to get any further, which the bar at the top says by itself. What it says
// is worked out in help.js and lesson.js; not in a room, where the others can't wait.
import { WELCOME as W } from './storytext.js';
import { settings, actionFor } from './settings.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const WAIT = 350;      // milliseconds before it can be dismissed, or a thumb on its way down would do it unread
const WORTH = ['map', 'brake', 'radio', 'camera', 'horn', 'swap', 'target'];      // which of HELP

export function createLessonCard() {
  const root = document.getElementById('lesson'), paused = document.getElementById('paused');
  const seen = new Set();
  let opened = 0, about = '';
  const close = () => { if (performance.now() - opened > WAIT) root.hidden = true; };
  // any of the usual keys will do, and the game behind hears none of them
  addEventListener('keydown', e => {
    if (root.hidden || !paused.hidden) return;
    // doing what it says is as good as reading it
    if (actionFor(settings, e.code) === about) { root.hidden = true; return; }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (!e.repeat && ['Enter', 'Space', 'Escape', 'KeyE'].includes(e.code)) close();
  }, true);

  return {
    get open() { return !root.hidden; },
    /** Something to say, the first time it comes up. key: which of HELP. */
    tell(key, text) {
      if (seen.has(key) || !WORTH.includes(key)) return;
      seen.add(key);
      about = key;
      const card = el('div', 'card'), ok = el('button', 'go', W.gotIt);
      ok.type = 'button';
      ok.addEventListener('click', close);
      card.append(el('span', 'tag', W.tag), el('p', '', text), ok);
      root.replaceChildren(card);
      root.hidden = false;
      opened = performance.now();
      ok.focus({ preventScroll: true });
    },
    drop() { root.hidden = true; },
    /** The tutorial has begun again. */
    fresh() { seen.clear(); },
  };
}
