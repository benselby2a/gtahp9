// What trouble puts on the screen: health, stars, money, short notices and the card you get
// when you are arrested or knocked out.
import { UI, WANTED_NAMES, WANTED_GONE, ARRESTED, HOSPITAL, NOTICES, WEAPON_NAMES, SHOP_NAMES } from './text.js';
import { WEAPONS } from './weapons.js';
import { TROUBLE } from './trouble.js';

const $ = id => document.getElementById(id);
const pick = list => list[Math.floor(Math.random() * list.length)];

export function createTroubleHud(game) {
  const stars = $('stars'), bar = $('health'), fill = bar.firstElementChild, money = $('money'),
    notice = $('notice'), card = $('caught'), weapon = $('weapon'), arms = $('arms'), retarget = $('retarget'), attack = $('attack');
  let looked = 0;
  const [title, words, button] = card.firstElementChild.children;
  let left = 0, opened = 0, shown = '', risen = 0;
  bar.setAttribute('aria-label', UI.health);
  weapon.setAttribute('title', UI.swap);
  weapon.setAttribute('aria-label', UI.swap);
  arms.setAttribute('aria-label', UI.swap);

  const span = (kind, text) => Object.assign(document.createElement('span'), { className: kind, textContent: text });
  const count = i => Number.isFinite(game.trouble.weapons.state.have[i]) ? `×${game.trouble.weapons.state.have[i]}` : '';
  const face = i => [span('icon', WEAPONS[i].icon), span('name', WEAPON_NAMES[i]), span('count', count(i))];

  /** The list of what you are carrying, to choose from. */
  function list() {
    const w = game.trouble.weapons;
    arms.replaceChildren(...w.carried().map(i => {
      const b = document.createElement('button');
      b.append(...face(i));
      b.setAttribute('aria-pressed', i === w.state.choice);
      b.addEventListener('pointerdown', e => { e.preventDefault(); w.select(i); arms.hidden = true; });
      return b;
    }));
  }
  function menu(open = arms.hidden) {
    arms.hidden = !open;
    if (open) list();
  }
  // a second button, when what the card is about can be had another go at
  const again = $('again');
  let retry = null;
  again.addEventListener('click', () => { if (performance.now() - opened > 500) { card.hidden = true; retry?.(); } });
  // not too quick, or a thumb already on its way down dismisses it unread
  button.addEventListener('click', () => { if (performance.now() - opened > 500) card.hidden = true; });
  addEventListener('keydown', e => { if (!card.hidden && e.code === 'Enter' && performance.now() - opened > 800) card.hidden = true; });

  /** News, across the top, with a picture that says what sort. */
  function say(text, seconds = 3.5, icon = '📣') {
    // a new one each time, so that it drops in again
    notice.hidden = true;
    notice.replaceChildren(Object.assign(document.createElement('b'), { textContent: icon, ariaHidden: 'true' }), span('', text));
    void notice.offsetWidth;
    notice.hidden = false;
    left = seconds;
  }
  function caught(heading, line) {
    title.textContent = heading;
    words.textContent = line;
    card.hidden = false;
    again.hidden = true;
    opened = performance.now();
    notice.hidden = true;
    stars.hidden = true;
  }

  return {
    get open() { return !card.hidden; },
    menu, say,
    /** The big card, for the end of a job. */
    caught(heading, line) { caught(heading, line); },
    /** Put a button on the card that is up. */
    offer(label, act) { retry = act; again.textContent = label; again.hidden = false; },
    /** By number, as listed. */
    pick(n) { const w = game.trouble.weapons, i = w.carried()[n]; if (i !== undefined) { w.select(i); arms.hidden = true; } },
    event(e) {
      if (e.type === 'arrested' || e.type === 'hospital') arms.hidden = true;
      if (e.type === 'pickup') {
        say((e.shop ? NOTICES.took.replace('{shop}', SHOP_NAMES[e.shop]) : NOTICES.pickup).replace('{what}', WEAPON_NAMES[e.weapon]), 3, WEAPONS[e.weapon].icon);
        if (!arms.hidden) list();
      }
      if (e.type === 'arrested') caught(UI.arrestedTitle, pick(ARRESTED).replace('{n}', e.amount));
      else if (e.type === 'hospital') caught(UI.hospitalTitle, pick(HOSPITAL).replace('{n}', e.amount));
      else if (e.type === 'ticket') say(NOTICES.ticket.replace('{n}', e.amount), 5, '🎫');
      else if (e.type === 'report') say(NOTICES.report, 3.5, '📞');
      else if (e.type === 'animal') say(NOTICES.animal, 3.5, '🐾');
      else if (e.type === 'stars' && card.hidden) {
        if (!e.stars) { say(pick(WANTED_GONE), 4.5, '👮'); risen = 0; }
        // a step up is announced on the stars themselves
        else if (e.stars > e.was) { risen = 4; stars.classList.remove('up'); void stars.offsetWidth; stars.classList.add('up'); }
        else risen = 0;
      }
    },
    update(dt) {
      const t = game.trouble, n = t.wanted.stars;
      const held = t.weapons.state.choice;
      attack.textContent = WEAPONS[held].speed ? UI.throw : UI.hit;
      if (--looked < 0) { looked = 12; retarget.hidden = !!game.car || !t.lock.others(game.person, t.targets()); }
      const key = `${n} ${Math.ceil(t.hp)} ${t.money} ${held} ${count(held)} ${n && !t.wanted.seen}`;
      if (left > 0 && (left -= dt) <= 0) notice.hidden = true;
      if (risen > 0) risen -= dt;
      if (risen <= 0) stars.classList.remove('up');
      if (key === shown) return;
      shown = key;
      stars.hidden = !n;
      stars.textContent = '★'.repeat(n) + '☆'.repeat(5 - n);
      // faint while nobody can see you
      stars.style.opacity = t.wanted.seen ? 1 : 0.55;
      const name = document.createElement('small');
      name.textContent = WANTED_NAMES[n];
      stars.append(name);
      fill.style.width = `${t.hp / TROUBLE.health * 100}%`;
      bar.setAttribute('aria-valuenow', Math.ceil(t.hp));
      money.textContent = `£${t.money}`;
      weapon.replaceChildren(...face(held));
      if (game.car) arms.hidden = true;
    },
  };
}
