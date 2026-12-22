// The other players on screen: their walkers and the name floating over each of them.
import * as THREE from '../lib/three.module.min.js';
import { nameTag } from './art.js';
import { personModel, dropPerson, walk } from './figures.js';
import { CHARACTERS } from './characters.js';
import { COLOURS } from './protocol.js';
import { heightAt } from './deckheight.js';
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

  return function draw(blend) {
    const peers = game.share.peers;
    for (const [id, m] of models) if (!peers.has(id)) { remove(m); models.delete(id); }
    for (const p of peers.values()) {
      let m = models.get(p.id);
      const side = game.modes.role(p.id);
      const label = (p.name || UI.someone) + (side && game.modes.on ? ` · ${MODE_UI.side[side]}` : '');
      const who = p.note?.me?.who || 0;
      if (m && (m.label !== label || m.colour !== p.colour || m.who !== who)) { remove(m); m = null; }
      if (!m) {
        m = { label, colour: p.colour, who, person: personModel({ ...(CHARACTERS[who] || CHARACTERS[0]).look, shirt: COLOURS[p.colour] }), tag: nameTag(label, COLOURS[p.colour]) };
        view.scene.add(m.person, m.tag);
        models.set(p.id, m);
      }
      const car = game.all.find(c => !c.off && c.owner === p.id && c.driver === 'peer');
      const o = car || p.person;
      const x = lerp(o.px, o.x, blend), z = lerp(o.py, o.y, blend), y = heightAt(x, z, o.lv);
      m.person.visible = p.shown && !car && p.foot;
      m.person.position.set(x, y, z);
      m.person.rotation.y = -(o.pa + wrap(o.a - o.pa) * blend);
      if (m.person.visible) walk(m.person, p.person.stride, Math.hypot(p.person.vx, p.person.vy));
      m.tag.visible = p.shown && !game.modes.secret(p.id, p.person);
      m.tag.position.set(x, y + 3.5, z);
      // the same size on screen however far out the camera is
      const h = view.view.span * 0.032;
      m.tag.scale.set(h * m.tag.userData.aspect, h, 1);
      // above them on screen, whichever way the town is turned
      m.tag.center.set(0.5, -0.9);
    }
  };
}
