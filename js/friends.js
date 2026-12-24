// The other players on screen: their walkers and the name floating over each of them.
import * as THREE from '../lib/three.module.min.js';
import { nameTag } from './art.js';
import { personModel, dropPerson } from './figures.js';
import { walk } from './moves.js';
import { tumble, lay } from './knocks.js';
import { holdWeapon, holdsWell } from './weaponmodels.js';
import { WEAPON, WEAPONS, moveFor } from './weapons.js';
import { lookOf, lookKey } from './characters.js';
import { COLOURS } from './protocol.js';
import { heightAt } from './deckheight.js';
import { drivenBy, rideOf, seatAt } from './passengers.js';
import { lerp, wrap } from './util.js';
import { UI, MODE_UI } from './text.js';

export function createFriends(view, game) {
  const models = new Map();

  function remove(m) {
    view.scene.remove(m.person, m.tag);
    dropPerson(m.person);
    m.tag.material.map.dispose();
    m.tag.material.dispose();
  }

  /** What another player's hands are doing, going by the last blow we heard of. */
  function blows(m, p, now, how) {
    const b = p.blow;
    if (b && b.n !== m.blow) { m.blow = b.n; m.at = now; m.side = -(m.side || 1); }
    const holding = b && WEAPONS[b.weapon] ? b.weapon : WEAPON.fist;
    holdWeapon(m.person, holding);
    if (!b) return;
    const { move, took } = moveFor(holding, b.n), t = now - m.at;
    if (t < took) Object.assign(how, { act: move, k: t / took, side: m.side });
    else if (holdsWell(holding)) how.act = 'hold';
    else if (t < 1.4) how.act = 'guard';
  }

  let last = 0;
  return function draw(blend) {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - last), peers = game.share.peers;
    for (const [id, m] of models) if (!peers.has(id)) { remove(m); models.delete(id); }
    for (const p of peers.values()) {
      let m = models.get(p.id);
      const side = game.modes.role(p.id);
      const label = (p.name || UI.someone) + (side && game.modes.on ? ` · ${MODE_UI.side[side]}` : '');
      const look = p.note?.me?.look, who = lookKey(look);
      if (m && (m.label !== label || m.colour !== p.colour || m.who !== who)) { remove(m); m = null; }
      if (!m) {
        m = { label, colour: p.colour, who, person: personModel(lookOf(look)), tag: nameTag(label, COLOURS[p.colour]) };
        view.scene.add(m.person, m.tag);
        models.set(p.id, m);
      }
      const car = drivenBy(game, p.id), lift = car ? null : rideOf(game, p), o = car || lift || p.person;
      const x = lerp(o.px, o.x, blend), z = lerp(o.py, o.y, blend), y = heightAt(x, z, o.lv);
      m.person.visible = p.shown && !car && (p.foot || !!lift);
      m.person.position.set(x, y, z);
      const way = lift ? p.person : o, seat = lift && seatAt(game, lift, p.id, x, z, lift.pa + wrap(lift.a - lift.pa) * blend);
      m.person.rotation.y = -(way.pa + wrap(way.a - way.pa) * blend);
      if (seat) m.person.position.set(seat.x, y + seat.up, seat.y);
      if (m.person.visible) {
        const how = {};
        blows(m, p, now, how);
        lay(m.person, tumble(m.knocks ||= {}, { down: !!p.down, struck: p.struck }, dt, how), m.person.position.y);
        walk(m.person, p.person.stride, lift ? 0 : Math.hypot(p.person.vx, p.person.vy), how);
      }
      m.tag.visible = p.shown && !game.modes.secret(p.id, p.person);
      m.tag.position.set(x, y + 3.5, z);
      // the same size on screen however far out the camera is
      const h = view.view.span * 0.032;
      m.tag.scale.set(h * m.tag.userData.aspect, h, 1);
      // above them on screen, whichever way the town is turned
      m.tag.center.set(0.5, seat ? -2.1 - seat.n * 1.1 : -0.9);
    }
    last = now;
  };
}
