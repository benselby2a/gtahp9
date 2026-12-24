// Shopping: food that puts you right, things to hit with, and two favours, each at its own kind
// of shop. What is sold and what it does; where the shops are is in places.js. No drawing here.
import { WEAPON, WEAPONS } from './weapons.js';
import { healthOf } from './damage.js';

export const SHOP = {
  reach: 3.5,          // metres from the counter
  mend: 12,            // how close a car must be for the repair kit
  health: 100,
};
export const STOCK = [
  { id: 'roll', at: 'food', price: 5, hp: 30 },
  { id: 'pasty', at: 'food', price: 9, hp: 60 },
  { id: 'fryup', at: 'food', price: 15, hp: 100 },
  { id: 'baguette', at: 'food', price: 6, weapon: WEAPON.baguette },
  { id: 'scone', at: 'food', price: 8, weapon: WEAPON.scone },
  { id: 'ball', at: 'sport', price: 12, weapon: WEAPON.ball },
  { id: 'egg', at: 'food', price: 5, weapon: WEAPON.egg },
  { id: 'racket', at: 'sport', price: 15, weapon: WEAPON.racket },
  { id: 'club', at: 'sport', price: 45, weapon: WEAPON.club },
  { id: 'pin', at: 'tools', price: 18, weapon: WEAPON.pin },
  { id: 'pan', at: 'tools', price: 20, weapon: WEAPON.pan },
  { id: 'hammer', at: 'tools', price: 30, weapon: WEAPON.hammer },
  { id: 'bat', at: 'sport', price: 35, weapon: WEAPON.bat },
  { id: 'kit', at: 'tools', price: 60 },        // mends the car you left nearby
  { id: 'word', at: 'quiet', price: 150 },      // somebody has a word, and the stars go
];

/** The shop you are standing at the door of, or nothing. */
export const atShop = game => (!game.car && !game.ride && !game.modes.on && game.person.lv === 0
  && game.story.places.shops.find(s => Math.hypot(s.x - game.person.x, s.y - game.person.y) < SHOP.reach)) || null;

function damaged(game) {
  const p = game.person;
  let best = null, d = SHOP.mend;
  for (const c of game.all) {
    if (c.off || c.remote || c.spec.toy || (!c.wreck && !c.burning && healthOf(c) >= 100)) continue;
    const n = Math.hypot(c.x - p.x, c.y - p.y);
    if (n < d) { d = n; best = c; }
  }
  return best;
}

/** Why it can't be bought just now, or null: 'poor', 'full' (no use for it) or 'none'. */
export function refusal(game, item) {
  const t = game.trouble;
  if (item.hp && t.hp >= SHOP.health) return 'full';
  if (item.weapon !== undefined) {
    const have = t.weapons.state.have[item.weapon] || 0;
    // things you throw stack up to three lots; anything else you only need one of
    if (have >= (WEAPONS[item.weapon].ammo * 3 || 1)) return 'full';
  }
  if (item.id === 'kit' && !damaged(game)) return 'none';
  if (item.id === 'word' && !t.wanted.stars) return 'none';
  return t.money < item.price ? 'poor' : null;
}

export function buy(game, id) {
  const item = STOCK.find(s => s.id === id), t = game.trouble;
  if (!item || atShop(game)?.kind !== item.at || refusal(game, item)) return false;
  if (item.hp) t.hp = Math.min(SHOP.health, t.hp + item.hp);
  else if (item.weapon !== undefined) t.weapons.give(item.weapon);
  else if (item.id === 'kit') Object.assign(damaged(game), { hp: 100, wreck: false, burning: 0 });
  else t.wanted.clear();
  t.money -= item.price;
  return true;
}

/** The garages: drive on, stop, and pay to have the knocks taken out. */
export const GARAGE = { reach: 7, per: 2, least: 10, slow: 2 };   // health points to the pound

export const atGarage = game => !!game.car && !game.modes.on && game.car.lv === 0 && Math.hypot(game.car.vx, game.car.vy) < GARAGE.slow
  && game.story.places.garages.some(g => Math.hypot(g.x - game.car.x, g.y - game.car.y) < GARAGE.reach);

export const repairCost = car => Math.max(GARAGE.least, Math.ceil((100 - healthOf(car)) / GARAGE.per));

/** 'done', or why not: 'away', 'fine', 'poor' or 'gone' (a wreck is past it). */
export function repairCar(game) {
  const car = game.car, t = game.trouble;
  if (!atGarage(game)) return 'away';
  if (car.wreck || car.burning) return 'gone';
  if (healthOf(car) >= 100) return 'fine';
  const price = repairCost(car);
  if (t.money < price) return 'poor';
  t.money -= price;
  car.hp = 100;
  return 'done';
}
