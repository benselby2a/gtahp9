// What the party games look like: the gnome and whoever has it, the trifle on its van, the spaces
// to fight over, and the crown on whoever has won most this evening.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { CASTS } from './sunlight.js';
import { BAY } from './parking.js';
import { drivenBy, rideOf, roofOf } from './passengers.js';
import { heightAt } from './deckheight.js';
import { settings } from './settings.js';
import { lerp } from './util.js';

const HEAD = 2.25;      // metres up to the top of anybody
const solid = draw => { const s = shapes(); draw(s); return s.geometry(); };
const MODELS = {
  gnome: s => {
    s.post(0, 0, 0.4, 0.48, 0, 0.7, 0x2f6fd0, 9, 0.8); s.post(0, 0, 0.34, 0.34, 0.7, 1.15, 0xf2c39a, 9);
    s.post(0.18, 0, 0.3, 0.3, 0.6, 0.95, 0xf3f1ea, 9, 0.6); s.post(0, 0, 0.42, 0.42, 1.1, 2.1, 0xd8433b, 9, 0.05);
  },
  // sponge, jelly, custard, cream and a cherry, in the good glass bowl
  trifle: s => {
    s.post(0, 0, 0.5, 0.5, 0, 0.1, 0xd9eef5, 14); s.post(0, 0, 0.2, 0.2, 0.1, 0.25, 0xd9eef5, 10);
    s.post(0, 0, 0.7, 0.55, 0.25, 0.5, 0xd8a860, 14); s.post(0, 0, 0.8, 0.7, 0.5, 0.8, 0xd02a48, 14);
    s.post(0, 0, 0.88, 0.8, 0.8, 1.1, 0xf6cf4a, 14); s.post(0, 0, 0.9, 0.9, 1.1, 1.35, 0xfffdf2, 14, 0.7);
    for (let i = 0; i < 6; i++) s.ball(Math.cos(i * 1.05) * 0.5, 1.32, Math.sin(i * 1.05) * 0.5, 0.17, 0.15, 0.17, 0xfffdf2);
    s.ball(0, 1.5, 0, 0.17, 0.17, 0.17, 0xc01830);
  },
  crown: s => {
    s.post(0, 0, 0.4, 0.36, 0, 0.2, 0xf2c13c, 10);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, x = Math.cos(a) * 0.34, z = Math.sin(a) * 0.34;
      s.post(x, z, 0.12, 0.12, 0.2, 0.5, 0xf2c13c, 5, 0.1);
      s.ball(x, 0.54, z, 0.07, 0.07, 0.07, i % 2 ? 0x2f6fd0 : 0xd8433b);
    }
  },
};

export function createPartyView(scene, game) {
  let time = 0, squash = 0, was = null;
  const make = key => { const m = new THREE.Mesh(solid(MODELS[key]), material); m.visible = false; m.layers.enable(CASTS.moving); scene.add(m); return m; };
  const gnome = make('gnome'), trifle = make('trifle'), crowns = [];

  // a space to fight over: a painted panel, green while it is going and red once it isn't
  const w = BAY.wide / 2 - 0.12, l = BAY.long / 2 - 0.12, panel = new THREE.PlaneGeometry(l * 2, w * 2).rotateX(-Math.PI / 2);
  const paint = colour => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.55, depthWrite: false });
  const free = paint(0x39d06a), gone = paint(0xe8403a);
  const bays = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(panel, free); m.visible = false; m.renderOrder = 2; scene.add(m); return m; });

  /** Where somebody is, and how high the top of them is. */
  function top(id, blend) {
    const p = id === (game.share?.id || 1) ? null : game.share?.peers.get(id);
    if (p && !p.shown) return null;
    const mine = !p, car = drivenBy(game, id), lift = car ? null : mine ? game.ride : rideOf(game, p), o = car || lift || (mine ? game.person : p.person);
    const x = lerp(o.px, o.x, blend), z = lerp(o.py, o.y, blend);
    return { o, x, z, a: o.a, ground: heightAt(x, z, o.lv), up: car ? roofOf(car) : lift ? roofOf(lift) + 1.2 : HEAD };
  }

  return function draw(blend, dt) {
    time += dt;
    const modes = game.modes, g = modes.on ? modes.state : null, go = g?.ph === 'go', bob = settings.still ? 0 : Math.sin(time * 4) * 0.08;

    gnome.visible = false;
    if (go && g.kind === 'gnome' && g.holder) {
      const at = top(g.holder, blend);
      if (at) {
        gnome.visible = true;
        gnome.position.set(at.x, at.ground + at.up + 0.1 + bob, at.z);
        gnome.rotation.y = settings.still ? -at.a : time * 1.5;
      }
    }

    trifle.visible = false;
    if (go && g.kind === 'trifle') {
      const van = drivenBy(game, g.driver), left = g.driver === (game.share?.id || 1) ? modes.progress.left ?? 100 : g.left;
      if (was !== null && left < was) squash = 1;
      was = left;
      if (van) {
        const x = lerp(van.px, van.x, blend), z = lerp(van.py, van.y, blend), full = 0.35 + 0.65 * left / 100, shake = settings.still ? 0 : 0.04 + squash * 0.22;
        squash = Math.max(0, squash - dt);
        trifle.visible = true;
        trifle.position.set(x, heightAt(x, z, van.lv) + roofOf(van), z);
        trifle.scale.set(1.25 + Math.sin(time * 17) * shake * 0.4, 1.25 * full + Math.sin(time * 17 + 1.5) * shake * 0.5, 1.25 - Math.sin(time * 17) * shake * 0.4);
        trifle.rotation.set(Math.sin(time * 9) * shake, -van.a, Math.cos(time * 8) * shake);
      }
    } else was = null;

    bays.forEach((m, i) => {
      const b = go && g.kind === 'parking' && g.bays[i];
      m.visible = !!b;
      if (!b) return;
      m.position.set(b[0], heightAt(b[0], b[1], 0) + 0.06, b[1]);
      m.rotation.y = -b[2];
      m.material = g.taken.some(k => k[1] === i) ? gone : free;
    });

    let n = 0;
    if (game.share?.id) for (const id of [game.share.id, ...game.share.peers.keys()]) {
      const at = modes.leads(id) && !modes.secret(id, game.share.peers.get(id)?.person || game.person) && top(id, blend);
      if (!at) continue;
      const m = crowns[n] ||= make('crown');
      n++;
      m.visible = true;
      m.position.set(at.x, at.ground + at.up + (gnome.visible && g.holder === id ? 2.3 : trifle.visible && g.driver === id ? 2.2 : 0.1) + bob, at.z);
      m.rotation.y = -at.a;
      m.scale.setScalar(at.o.spec ? 1.7 : 0.95);
    }
    for (; n < crowns.length; n++) crowns[n].visible = false;
  };
}
