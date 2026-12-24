// The tutorial, stopping the game until you have read it, for things you could miss: not for what you have to do
// to get any further, which the bar at the top says by itself. What it says
// is worked out in help.js and lesson.js; not in a room, where the others can't wait.
import { WELCOME as W } from './storytext.js';
import { settings, actionFor } from './settings.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const WAIT = 350;      // milliseconds before it can be dismissed, or a thumb on its way down would do it unread
// which of HELP, and the button each is about
const WORTH = { map: 'mini', brake: 'brake', radio: 'radio', camera: 'camera', horn: 'horn', swap: 'weapon', target: 'retarget' };
// and those that are only lit up, while the bar at the top says it
const LIT = { ...WORTH, walk: 'stick' };
const ROOM = 6;        // pixels between a button and the ring round it

export function createLessonCard() {
  const root = document.getElementById('lesson'), paused = document.getElementById('paused');
  const seen = new Set();
  let opened = 0, about = '', lit = null;
  const buttonFor = key => { const b = document.getElementById(LIT[key] || ''); return b?.getClientRects().length ? b : null; };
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
      if (seen.has(key) || !(key in WORTH)) return;
      seen.add(key);
      about = key;
      const card = el('div', 'card'), ok = el('button', 'go', W.gotIt);
      ok.type = 'button';
      ok.addEventListener('click', close);
      card.append(el('span', 'tag', W.tag), el('p', '', text), ok);
      root.replaceChildren(card);
      // everything but the button it is about goes dim, and the card keeps to the other end of the screen
      const b = buttonFor(key), at = b?.getBoundingClientRect();
      root.classList.toggle('pointing', !!b);
      root.classList.toggle('low', !!b && at.top + at.height / 2 < innerHeight / 2);
      if (b) {
        const ring = el('i', 'ring'), size = v => v + ROOM * 2 + 'px';
        Object.assign(ring.style, { left: at.left - ROOM + 'px', top: at.top - ROOM + 'px', width: size(at.width), height: size(at.height), borderRadius: `calc(${getComputedStyle(b).borderRadius} + ${ROOM}px)` });
        // pressing it there and then does what it always does
        ring.addEventListener('pointerdown', e => {
          e.preventDefault();
          root.hidden = true;
          if (b.dataset.tap) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: e.pointerType }));
          else if (b.id === 'mini') b.click();
        });
        root.append(ring);
      }
      root.hidden = false;
      opened = performance.now();
      ok.focus({ preventScroll: true });
    },
    drop() { root.hidden = true; },
    /** The button that the words at the top are about, or none, stays lit. */
    light(key) {
      const b = key ? buttonFor(key) : null;
      if (b === lit) return;
      lit?.classList.remove('hinted');
      b?.classList.add('hinted');
      lit = b;
    },
    /** The tutorial has begun again. */
    fresh() { seen.clear(); },
  };
}
