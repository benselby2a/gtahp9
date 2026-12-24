// Everything that goes wrong for you: fighting, health, the wanted level, arrests, hospital,
// money and parking tickets. Ties together the police, the rescue services and the damage.
import { createWanted, inSight } from './wanted.js';
import { createUnits, FOOT_KINDS, isPoliceVan } from './units.js';
import { createPolice } from './police.js';
import { createRescue } from './rescue.js';
import { createLock } from './lockon.js';
import { createWeapons, WEAPONS, nearest } from './weapons.js';
import { crashes, stepDamage, knock } from './damage.js';
import { witness, fling, ATTACKED, DOWN, FIGHT } from './reactions.js';
import { temperOf, GOOSE } from './townsfolk.js';
import { onRoadNear } from './pilot.js';
import { roadAt, buildingAt } from './world.js';
import { pushOut } from './people.js';
import { wrap } from './util.js';
import { speedOf } from './vehicles.js';

export const TROUBLE = {
  health: 100, heal: 4, healAfter: 6,
  crowd: 15,                 // most damage a second that villagers can do between them
  punch: 9, goose: 6, soft: 5, spare: 40, bang: 30,
  knock: 6,                  // m/s: a car going faster than this sends people flying
  runOver: 35,               // and this is what it does to another player
  money: 200, fine: 40, minFine: 80, bill: 60, ticket: 30,
  parked: 30,                // seconds left on the road before the warden's sticker
  safe: 6,                   // seconds of peace after a restart
  dazed: 4,                  // seconds a patrol car stops for when something hits its windscreen
  slowed: 0.3,               // how much of your pace is left with a police dog on your ankle
};
const RESTART = { arrest: 'police', hospital: 'medical' };

export function createTrouble(game) {
  const wanted = createWanted(game.world), units = createUnits(game), police = createPolice(game, units),
    rescue = createRescue(game, units), weapons = createWeapons(game), lock = createLock();
  const t = { wanted, units, police, rescue, weapons, lock, hp: TROUBLE.health, money: TROUBLE.money, safe: 0, hurtAt: -99,
    crowd: TROUBLE.crowd, attack: false, aimAt: null, outbox: [], shots: [], reports: [], struck: new Map(), ram: 0, park: null, was: null, stars: 0 };

  const note = (type, more) => game.events.push({ type, ...more });
  const me = () => game.car || game.person;
  const myId = () => game.share?.id || 1;
  const peers = () => [...(game.share?.peers.values() || [])].filter(p => p.shown);

  /** Everything a bat or a ball could connect with. */
  function targets() {
    const out = [];
    for (const w of game.folk.list) {
      if (w.off) continue;
      if (w.slot === GOOSE) out.push({ x: w.x, y: w.y, animal: w });
      else if (w.state !== DOWN) out.push({ x: w.x, y: w.y, folk: w });
      if (w.pet) out.push({ x: w.pet.x, y: w.pet.y, animal: w.pet });
    }
    for (const c of game.cats.cats) out.push({ x: c.x + c.ox, y: c.y + c.oy, animal: c });
    for (const f of units.feet) if (!(f.down > 0)) out.push({ x: f.x, y: f.y, ...(f.kind === 'dog' ? { animal: f } : { foot: f }) });
    for (const p of peers()) {
      if (p.foot && !p.down) out.push({ x: p.person.x, y: p.person.y, lv: p.person.lv, player: p });
      for (const f of p.feet || []) if (!(f.down > 0)) out.push({ x: f.x, y: f.y, ...(f.kind === 'dog' ? { animal: f } : { foot: f, theirs: p }) });
    }
    // vehicles last, so that a ball meant for somebody beside one finds them first
    for (const c of game.all) if (!c.off && c !== game.car && c !== game.ride && Math.abs(c.x - me().x) < 30 && Math.abs(c.y - me().y) < 30) out.push({ x: c.x, y: c.y, lv: c.lv, car: c });
    return out;
  }

  /** Squared up to a car, with nobody in reach: it is the car you mean. */
  function atCar(p, w, list) {
    const on = lock.state.at;
    if (!w.reach || !on || Math.hypot(on.x - p.x, on.y - p.y) < w.reach) return false;
    return list.some(o => {
      const at = o.car && o.lv === p.lv && nearest(o, p);
      return at && Math.hypot(at.x - p.x, at.y - p.y) < w.reach && Math.abs(wrap(Math.atan2(at.y - p.y, at.x - p.x) - p.a)) < 0.8;
    });
  }

  const EARLY = 0.2;       // seconds
  const LAW = ['police', 'watch', 'ambulance', 'fire'];
  /** Dents for a vehicle of ours. Its alarm goes off, or its driver has something to say. */
  function dent(c, power) {
    knock(c, power);
    if (c.driver === 'ai' && c.ai && !c.unit && c.ai.mood < 2) { Object.assign(c.ai, { mood: 2, moodTime: 0, line: (c.ai.line + 5) & 255 }); note('honk', { x: c.x, y: c.y }); }
    else if (!c.driver) note('alarm', { car: c });
  }

  let chased = false;      // by the police, because the game being played says so
  /** Egg on the windscreen: the law has to stop and find the wipers. */
  const daze = c => { if (c.unit && (c.type === 'police' || c.type === 'watch') && !c.ai.taken) c.dazed = TROUBLE.dazed; };

  /** From a friend's window: whichever patrol car is nearest, allowing for how fast you are both going. */
  function pursuer(w, list) {
    const p = game.person;
    let best = null, least = (w.range || 0) * 0.9;
    for (const { car: c } of list) {
      if (!c || c.wreck || c.dazed > 0 || c.lv !== p.lv || !c.unit || c.ai.taken || (c.type !== 'police' && c.type !== 'watch')) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < least) { best = c; least = d; }
    }
    if (!best) return null;
    const t = least / w.speed;
    return Math.atan2(best.y + (best.vy - p.vy) * t - p.y, best.x + (best.vx - p.vx) * t - p.x);
  }

  /** You took a swing at a vehicle. */
  function bash(c, weapon, a) {
    const w = WEAPONS[weapon];
    if (!w.car) return;
    note('thwack', { x: c.x, y: c.y, yours: true });
    if (c.wreck || c.burning) return;
    if (w.speed) note('splat', { x: c.x, y: c.y });
    if (LAW.includes(c.type)) wanted.add('officer'); else wanted.add('vandal');
    if (!c.remote) { if (w.speed) daze(c); return dent(c, w.car); }
    // somebody else's to look after
    const slot = c.slot !== undefined, target = slot ? c.slot : game.cars.indexOf(c);
    if (c.owner) t.outbox.push({ to: c.owner, what: slot ? 4 : 3, target, weapon, a });
  }

  const speaker = (w, set, group) => Object.assign(w, { set, line: game.folk.decks.draw(set, group), part: 0, sayT: 3 });

  /** Those who saw it happen, and may ring somebody about it. */
  function witnesses(at, victim) {
    let fighters = game.folk.list.filter(w => !w.off && w.state === FIGHT).length, spoke = 0;
    const by = { id: myId(), x: me().x, y: me().y };
    for (const w of game.folk.list) {
      if (w.off || w === victim || w.slot === GOOSE || w.state === DOWN || !inSight(game.world, w.x, w.y, at.x, at.y, ATTACKED.witness)) continue;
      const temper = temperOf(w.seed);
      if (!w.remote) {
        witness(w, by, temper, fighters, speaker, spoke < 2);
        if (w.state === FIGHT) fighters++;
        spoke++;
      }
      // the indignant and the nosy get on the phone
      if ((temper === 1 || temper === 2) && t.reports.length < 3 && !t.reports.some(r => r.w === w)) t.reports.push({ w, t: ATTACKED.phone });
    }
  }

  /** You hit something. */
  function hit(target, weapon, a) {
    const w = WEAPONS[weapon];
    if (target.car) return bash(target.car, weapon, a);
    if (target.animal) {
      // it is somewhere else by the time you get there, and everybody saw you try
      const o = target.animal;
      o.leap = { x: -Math.sin(a) * 8, y: Math.cos(a) * 8, t: 0.3 };
      wanted.atLeast();
      note('animal', { x: target.x, y: target.y });
      return;
    }
    note('thwack', { x: target.x, y: target.y, yours: true });
    if (w.fruit) note('splat', { x: target.x, y: target.y });
    if (target.player) {
      target.player.struck = (target.player.struck || 0) + 1;
      t.outbox.push({ to: target.player.id, what: 0, target: 0, weapon, a });
    } else if (target.foot) {
      wanted.add('officer');
      if (target.theirs) t.outbox.push({ to: target.theirs.id, what: 2, target: target.foot.id, weapon, a });
      else strikeFoot(target.foot, w.power);
    } else if (target.folk && w.power) {
      const p = target.folk, by = { id: myId(), x: me().x, y: me().y };
      if (!p.thug) wanted.add('hit');                  // you may defend yourself
      if (p.remote) t.outbox.push({ to: p.owner, what: 1, target: p.slot, weapon, a });
      else if (game.folk.strike(p, w.power, by) && !p.thug) wanted.add('knockout');
      if (!p.thug) witnesses(target, p);
    } else if (target.folk) note('scone', { x: target.x, y: target.y });
  }

  const CAR = 255;           // sent in place of a weapon's number

  /** Is this spot under the nose or wheels of the car? */
  const under = (c, x, y) => {
    const cos = Math.cos(c.a), sin = Math.sin(c.a), dx = x - c.x, dy = y - c.y;
    return Math.abs(dx * cos + dy * sin) < c.spec.len / 2 + 0.5 && Math.abs(-dx * sin + dy * cos) < c.spec.wid / 2 + 0.5;
  };

  /** Driving into people. They get up again. */
  function runOver(dt) {
    for (const [o, left] of t.struck) if (left - dt <= 0) t.struck.delete(o); else t.struck.set(o, left - dt);
    const c = game.car;
    if (!c || speedOf(c) < TROUBLE.knock) return;
    for (const target of targets()) {
      const o = target.folk || target.foot || target.player;
      if (!o || (target.lv || 0) !== c.lv || t.struck.has(o) || !under(c, target.x, target.y) || (target.folk && o.leap)) continue;
      t.struck.set(o, 2);
      note('thwack', { x: target.x, y: target.y });
      const a = Math.atan2(c.vy, c.vx);
      if (target.player) t.outbox.push({ to: o.id, what: 0, target: 0, weapon: CAR, a });
      else if (target.foot) {
        wanted.add('officer');
        if (target.theirs) t.outbox.push({ to: target.theirs.id, what: 2, target: o.id, weapon: CAR, a });
        else strikeFoot(o, 2);
      } else {
        if (!o.thug) wanted.add('knockout');
        if (o.remote) t.outbox.push({ to: o.owner, what: 1, target: o.slot, weapon: CAR, a });
        else fling(o, c.vx, c.vy);
        if (!o.thug) witnesses(target, o);
      }
    }
  }

  const strikeFoot = (f, power) => { f.hurt += power; f.struck = (f.struck || 0) + 1; if (f.hurt >= 2) { f.hurt = 0; f.down = 10; } };

  /** Somebody else's device says their blow landed on something of ours. */
  function landed(h, from) {
    const w = h.weapon === CAR ? { damage: TROUBLE.runOver, power: 2 } : WEAPONS[h.weapon];
    if (!w || h.to !== myId()) return;
    if (h.what === 0) hurt(w.damage, { a: h.a, push: 7 });
    else if (h.what === 1) {
      const p = game.folk.list[h.target], by = peers().find(q => q.id === from);
      if (p && !p.off && !p.remote && h.weapon === CAR) fling(p, Math.cos(h.a) * 10, Math.sin(h.a) * 10);
      else if (p && !p.off && !p.remote && by) game.folk.strike(p, w.power, { id: from, x: by.person.x, y: by.person.y });
    } else if (h.what === 3 || h.what === 4) {
      const c = (h.what === 3 ? game.cars : game.traffic.cars)[h.target];
      if (c && !c.off && !c.remote) { if (w.speed) daze(c); dent(c, w.car || 0); }
    } else {
      const f = units.feet.find(o => o.id === h.target);
      if (f) strikeFoot(f, w.power);
    }
  }

  function hurt(amount, { a = null, push = 0 } = {}) {
    if (t.safe > 0) return;
    t.hp = Math.max(0, t.hp - amount);
    t.hurtAt = game.time;
    if (a !== null && !game.car && !game.ride) { game.person.vx += Math.cos(a) * push; game.person.vy += Math.sin(a) * push; }
    note('hurt', { amount });
  }

  /** Villagers laying into you, through the 'shove' events they send. */
  function shoves() {
    for (const e of game.events) {
      if (e.type !== 'shove' || game.car || game.ride) continue;
      // the man in the first job pulls his punches, and never finishes you off
      const amount = Math.min(e.goose ? TROUBLE.goose : e.soft ? Math.min(TROUBLE.soft, Math.max(0, t.hp - TROUBLE.spare)) : TROUBLE.punch, t.crowd);
      t.crowd -= amount;
      if (amount > 0) hurt(amount);
    }
  }

  /** A car has gone up with a bang. */
  function bang(car) {
    note('bang', { x: car.x, y: car.y, car });
    if (car.driver === 'ai') { game.traffic.abandon(car); return; }
    if (game.car !== car) return;
    const p = game.person, side = car.spec.wid / 2 + 1.2;
    let x = car.x - Math.sin(car.a) * side, y = car.y + Math.cos(car.a) * side;
    if (buildingAt(game.world, x, y)) { x = car.x + Math.sin(car.a) * side; y = car.y - Math.cos(car.a) * side; }
    Object.assign(p, { x, y, px: x, py: y, lv: car.lv, vx: (x - car.x) * 7, vy: (y - car.y) * 7 });
    pushOut(game.world, p, game.all);
    car.driver = null;
    game.car = null;
    hurt(TROUBLE.bang);
  }

  /** The car you were riding in has gone up. */
  const blown = () => hurt(TROUBLE.bang);

  /** Put back on your feet somewhere sensible, with a clean slate. */
  function restart(why) {
    const poi = game.world.map.pois[RESTART[why]];
    const road = onRoadNear(game.world, poi.x, poi.y);
    const p = game.person;
    game.ride = null;
    if (game.car) {
      const c = game.car;
      c.driver = null;
      game.car = null;
      if (game.share?.id && !c.ai) game.share.getOut(c);
    }
    // on the pavement, towards the building, and not inside it or a car
    let spot = { x: road.x, y: road.y };
    const to = Math.atan2(poi.y - road.y, poi.x - road.x);
    // the police station has a doorstep to be shown off
    if (poi.door) spot = poi.door;
    else search: for (const off of [5, 4.2, 6, 3.4, 8]) {
      for (const turn of [0, 0.7, -0.7, 1.6, -1.6, Math.PI]) {
        const x = road.x + Math.cos(to + turn) * off, y = road.y + Math.sin(to + turn) * off;
        if (buildingAt(game.world, x, y) || game.all.some(c => !c.off && Math.hypot(c.x - x, c.y - y) < 3.5)) continue;
        spot = { x, y };
        break search;
      }
    }
    Object.assign(p, { x: spot.x, y: spot.y, px: spot.x, py: spot.y, vx: 0, vy: 0, lv: 0 });
    pushOut(game.world, p, game.all);
    t.hp = TROUBLE.health;
    t.safe = TROUBLE.safe;
    wanted.clear();
    police.reset();
    units.clear();
    rescue.reset();
    t.reports.length = 0;
    for (const w of game.folk.list) if (!w.off && !w.remote && w.target === myId() && w.state > DOWN) w.state = 0;
  }

  function arrest() {
    weapons.empty();       // confiscated
    const fine = Math.max(TROUBLE.minFine, TROUBLE.fine * wanted.stars);
    t.money = Math.max(0, t.money - fine);
    note('arrested', { amount: fine });
    restart('arrest');
  }
  function hospital() {
    t.money = Math.max(0, t.money - TROUBLE.bill);
    note('hospital', { amount: TROUBLE.bill });
    restart('hospital');
  }

  /** Walk over something and it is yours. Out of a shop's doorway, somebody may mind. */
  function collect(dt) {
    if (game.car || game.ride) return;
    game.armoury.step(dt, game.person, it => {
      if (!weapons.give(it.weapon)) return false;
      note('pickup', { weapon: it.weapon, shop: it.shop });
      const seen = it.shop && game.folk.list.some(w => !w.off && w.state !== DOWN && inSight(game.world, w.x, w.y, it.x, it.y, ATTACKED.witness));
      if (seen) wanted.add('nick');
      return true;
    });
  }

  /** A car you left on the road gets a sticker after half a minute. */
  function parking(dt) {
    if (game.car) { t.park = null; return; }
    const c = t.was;
    if (c && !c.off && !c.driver && !t.park && !c.ai && !c.spec.toy && roadAt(game.world, c.x, c.y)) t.park = { car: c, t: 0, done: false };
    const p = t.park;
    if (!p || p.done) return;
    if (p.car.driver || p.car.off || speedOf(p.car) > 1) { t.park = null; return; }
    if ((p.t += dt) >= TROUBLE.parked) {
      p.done = true;
      t.money = Math.max(0, t.money - TROUBLE.ticket);
      note('ticket', { amount: TROUBLE.ticket, car: p.car });
    }
  }

  function context(players) {
    const who = me();
    const speed = Math.hypot(who.vx, who.vy);
    const c = game.car || game.ride;
    return { me: who, foot: !c, speed, heading: speed > 1 ? Math.atan2(who.vy, who.vx) : who.a, wid: c?.spec.wid || 0,
      stars: wanted.stars, players, safe: t.safe > 0, scones: weapons.crumbs, eat: weapons.eat };
  }

  function step(players, dt) {
    t.safe -= dt;
    t.ram -= dt;
    t.crowd = Math.min(TROUBLE.crowd, t.crowd + TROUBLE.crowd * dt);
    if (t.hp < TROUBLE.health && game.time - t.hurtAt > TROUBLE.healAfter) t.hp = Math.min(TROUBLE.health, t.hp + TROUBLE.heal * dt);

    // taking things that aren't yours
    const car = game.car;
    if (car && car !== t.was) {
      if (t.was) wanted.changedCar();
      // a parked ambulance or fire engine is the volunteers', and there are jobs to do in it
      if (car.type === 'police' || car.type === 'watch' || isPoliceVan(car) || (car.slot !== undefined && (car.type === 'ambulance' || car.type === 'fire'))) wanted.atLeast(3);
      else if (game.events.some(e => e.type === 'jacked' && e.car === car)) wanted.add('jack');
    }
    if (car) t.was = car;

    for (const e of game.events) {
      if (e.type === 'smash' && e.car === car && car) wanted.add('smash');
      // ramming the law
      if (e.type === 'crash' && e.speed > 6 && car && t.ram <= 0) {
        const other = e.car === car ? e.other : e.other === car ? e.car : null;
        if (other && (other.type === 'police' || other.type === 'watch') && wanted.stars && speedOf(car) > 5) { wanted.add('ram'); t.ram = 3; }
      }
    }
    for (let i = t.reports.length - 1; i >= 0; i--) {
      const r = t.reports[i];
      if (r.w.off || r.w.state === DOWN) t.reports.splice(i, 1);
      else if ((r.t -= dt) <= 0) { t.reports.splice(i, 1); wanted.add('report'); note('report', { x: r.w.x, y: r.w.y }); }
    }

    weapons.passenger(!!game.ride);
    const list = targets();
    lock.step(car || t.hp <= 0 ? null : { x: game.person.x, y: game.person.y, a: game.person.a, lv: game.person.lv, id: myId() }, list,
      { law: wanted.stars > 0, hidden: p => game.modes?.secret(p.id, p.person) });
    // a tap that comes a moment too soon is kept, not lost
    t.wish = t.attack ? EARLY : (t.wish || 0) - dt;
    if (t.wish > 0 && !car && t.hp > 0) {
      const w = WEAPONS[weapons.state.choice], p = game.person, foe = game.ride && t.aimAt === null && !game.pointing && w.speed ? pursuer(w, list) : null,
        on = foe ?? (t.aimAt === null && !(game.ride && game.pointing) && (lock.state.chosen || !atCar(p, w, list)) ? lock.aim(p, w) : null);
      const shot = weapons.attack(p, on ?? t.aimAt, list, on !== null);
      if (shot) { t.wish = 0; t.shots.push(shot); note('swing', shot); }
    }
    t.attack = false;
    weapons.step(dt, list, hit, !car && t.hp > 0 ? game.person : null);
    shoves();
    collect(dt);
    runOver(dt);

    crashes(game.events);
    stepDamage(game.all, players, dt, bang);

    // no law and no tickets while a game is on
    const sport = game.modes?.on;
    if (sport) {
      wanted.clear(); t.reports.length = 0; t.park = null;
      if (game.modes.law) { wanted.atLeast(game.modes.law); chased = true; }      // unless being chased is the game
    }
    if (chased && !game.modes.law) { chased = false; wanted.clear(); police.reset(); }

    const ctx = context(players);
    const caught = police.step(ctx, dt);
    rescue.step(ctx, dt);
    for (const f of units.feet) if (f.down > 0 && (f.kind === 'medic' || f.kind === 'fireman')) f.down -= dt;

    // a dog on your ankle
    if (police.state.holding > 0 && !car) { game.person.vx *= TROUBLE.slowed ** (dt * 10); game.person.vy *= TROUBLE.slowed ** (dt * 10); }

    if (!sport) parking(dt);

    const who = me();
    wanted.step(dt, police.seeing(ctx), who.x, who.y);
    if (wanted.stars !== t.stars) {
      note('stars', { stars: wanted.stars, was: t.stars });
      t.stars = wanted.stars;
    }

    if (t.hp <= 0) hospital();
    else if (caught && sport) game.modes.nabbed();
    else if (caught) arrest();
  }

  Object.assign(t, { step, targets, hit, hurt, blown, landed, restart, kinds: FOOT_KINDS });
  return t;
}
