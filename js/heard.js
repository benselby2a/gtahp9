// Which sound goes with what happens. The sounds are in sounds.js and played by audio.js.
import { play, crash, horn, alarm, listen, crackle } from './audio.js';

const STEP = { walk: 0.9, run: 1.46, fast: 5.2 };      // metres to a pace; m/s from which you are running

export function createHearing(game) {
  const me = () => game.car || game.ride || game.person;
  const recent = new Map();
  let feet = 0, inside = me() !== game.person, money = game.trouble.money, wins = null;
  /** Not again for a while: a scrape is a crash in every frame. */
  const again = (key, wait) => { const now = performance.now(); if (now - (recent.get(key) ?? -1e9) < wait) return false; recent.set(key, now); return true; };
  const carAt = e => game.all.find(c => Math.abs(c.x - e.x) < 3 && Math.abs(c.y - e.y) < 3);

  // every button clicks, whoever it belongs to, but the horn and radio speak for themselves
  document.addEventListener('click', e => { if (e.target.closest?.('button:not(#horn, #radio)')) play('tap'); }, true);

  return {
    /** Something has happened. */
    event(e) {
      if (e.type === 'crash') { if (again(e.car, 110)) crash(e.speed, e.car === game.car || e.other === game.car ? null : e.car); }
      else if (e.type === 'smash') play('crash', e, { loud: 0.45, rate: 1.25 });
      else if (e.type === 'alarm') alarm(e.car);
      else if (e.type === 'honk') { if (again('honk', 500)) horn(carAt(e)?.type, e, { loud: 0.8 }); }
      else if (e.type === 'horn') horn(carAt(e)?.type, e);
      else if (e.type === 'bark') play('bark', e);
      else if (e.type === 'swing') play('swing');
      else if (e.type === 'splash') play('splash', e);
      else if (e.type === 'thwack') { if (e.yours || again('thwack', 60)) play('smack', e); }
      else if (e.type === 'splat') play('splat', e);
      else if (e.type === 'shove' && game.car) play('smack', e, { rate: 0.8 });      // somebody thumping the roof
      else if (e.type === 'hurt') play('smack', null, { rate: 0.85 });
      else if (e.type === 'bang') play('boom', e);
      else if (e.type === 'pickup') play('gnome', null, { loud: 0.6, rate: 1.2 });
      else if (e.type === 'arrested' || e.type === 'hospital') play('lose');
      else if (e.type === 'story') {
        if (e.what === 'won') play('win');
        else if (e.what === 'failed') play('lose');
        else if (e.what === 'gnome' || e.what === 'allgnomes' || e.what === 'adopted') play('gnome');
        else if (e.what === 'step') play('gnome', null, { loud: 0.45 });
      }
    },
    horn: () => horn(game.car?.type),
    radio: crackle,
    fixed: () => play('fix'),
    shop: () => play('shop'),
    /** Once for each step of the game. */
    step() {
      const p = game.person, now = me() !== p;
      if (now !== inside) { inside = now; play('door', null, { rate: now ? 1 : 1.08 }); }
      if (!now) {
        const run = Math.hypot(p.vx, p.vy) > STEP.fast, pace = Math.floor(p.stride / (run ? STEP.run : STEP.walk));
        if (pace !== feet) { feet = pace; play('step', null, { loud: run ? 1 : 0.55 }); }
      }
      if (game.trouble.money > money) play('coins');
      money = game.trouble.money;
      const won = game.modes.winsOf(game.share?.id || 1), room = game.share?.id || 0;
      // in the same room as before: coming into one with wins kept isn't winning
      if (wins && wins.room === room && won === wins.won + 1 && game.modes.state) play('win');
      wins = { room, won };
    },
    /** Once a frame: you hear from where you are, whichever way the camera is turned. */
    listen: yaw => listen(me().x, me().y, yaw),
  };
}
