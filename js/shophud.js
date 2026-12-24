// The shop's card: what there is, what it costs, and why not.
import { SHOP_UI as T } from './noticetext.js';
import { WEAPON_NAMES } from './text.js';
import { WEAPONS } from './weapons.js';
import { STOCK, atShop, refusal, buy } from './shop.js';

const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

export function createShopHud(game) {
  const root = document.getElementById('shop');
  let said = '';

  function draw() {
    const card = el('div', 'card'), shop = atShop(game);
    if (!shop) return;
    card.append(el('h2', '', shop.name || T.stall), el('p', '', said || (shop.name ? T.hello : T.psst)));
    card.append(el('p', 'purse', T.purse.replace('{n}', game.trouble.money).replace('{hp}', Math.round(game.trouble.hp))));
    let part = '';
    for (const item of STOCK.filter(i => i.at === shop.kind)) {
      const kind = item.hp ? 'food' : item.weapon !== undefined ? 'weapons' : 'other';
      if (kind !== part) card.append(el('h3', '', T.parts[part = kind]));
      const why = refusal(game, item), weapon = item.weapon !== undefined;
      const b = el('button', 'item');
      b.type = 'button';
      b.disabled = !!why;
      b.append(el('span', 'icon', weapon ? WEAPONS[item.weapon].icon : T.icons[item.id]),
        el('span', 'what', weapon ? WEAPON_NAMES[item.weapon] : T.items[item.id]),
        el('small', '', why ? T.why[why] : item.hp ? T.heals[item.id] : T.about[item.id] || ''),
        el('b', '', `£${item.price}`));
      b.addEventListener('click', () => { if (buy(game, item.id)) said = T.thanks[Math.floor(Math.random() * T.thanks.length)]; draw(); });
      card.append(b);
    }
    const shut = el('button', 'second', T.leave);
    shut.dataset.key = 'Esc';
    shut.type = 'button';
    shut.addEventListener('click', () => open(false));
    card.append(shut);
    const scroll = root.scrollTop;
    root.replaceChildren(card);
    root.scrollTop = scroll;
  }
  function open(on = true) {
    said = '';
    root.hidden = !on;
    if (on) draw();
  }

  return {
    open,
    get isOpen() { return !root.hidden; },
    /** Walking off, or being marched off, shuts it. */
    update() { if (!root.hidden && !atShop(game)) open(false); },
  };
}
