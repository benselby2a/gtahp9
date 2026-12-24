// Trouble on screen: wardens, officers and crews, the police dog, things thrown, stars round
// knocked-out heads, smoke and flames, flashing lights, water and the helicopter.
import * as THREE from '../lib/three.module.min.js';
import { personModel, dropPerson } from './figures.js';
import { walk } from './moves.js';
import { shapes, material } from './shapes.js';
import { sirenOn, WATER } from './units.js';
import { healthOf, DAMAGE } from './damage.js';
import { DOWN } from './reactions.js';
import { tumble, lay } from './knocks.js';
import { WEAPONS, WEAPON } from './weapons.js';
import { weaponGeometry } from './weaponmodels.js';
import { sortFor } from './voices.js';
import { UNIT_LINES } from './text.js';
import { heightAt } from './deckheight.js';
import { lerp, wrap } from './util.js';

const SEEN = 75;
const LOOKS = {
  warden: { skin: 0xf2c39a, hair: 0x9a9aa0, shirt: 0x23262f, trousers: 0x2a2a30, style: 'short', hat: 'flatcap', clothes: 'hiviz', build: 1.1 },
  officer: { skin: 0xc98d62, hair: 0x2a1d18, shirt: 0x1f2f6a, trousers: 0x1c2030, style: 'short', hat: 'cap', clothes: 'hiviz', build: 1.05 },
  medic: { skin: 0xffd6b8, hair: 0x5a3b22, shirt: 0x2f8f55, trousers: 0x25503a, style: 'bun', hat: 'none', clothes: 'jumper', build: 1 },
  fireman: { skin: 0xe8b084, hair: 0x2a1d18, shirt: 0xd9a21b, trousers: 0x3a3428, style: 'short', hat: 'cap', clothes: 'jacket', build: 1.15 },
};

/** A pool of things that are used afresh each frame. */
function pool(scene, make) {
  const all = [];
  let used = 0;
  return {
    next() {
      const o = all[used] || (all.push(make()), scene.add(all[used]), all[used]);
      o.visible = true;
      used++;
      return o;
    },
    done() { for (let i = used; i < all.length; i++) all[i].visible = false; used = 0; },
  };
}
const see = (colour, opacity) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false });

function starShape() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.09 : 0.22;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}
function dogGeometry() {
  const s = shapes(), coat = 0x6b4a2a, black = 0x201c1c;
  for (const x of [0.24, -0.24]) for (const z of [0.14, -0.14]) s.box(x, 0.15, z, 0.1, 0.32, 0.1, coat);
  s.box(0, 0.45, 0, 0.75, 0.32, 0.34, black);
  s.box(0.42, 0.68, 0, 0.32, 0.3, 0.3, coat);
  s.box(0.64, 0.62, 0, 0.2, 0.15, 0.18, black);
  for (const z of [0.1, -0.1]) s.box(0.38, 0.9, z, 0.08, 0.2, 0.08, black);
  s.box(-0.45, 0.56, 0, 0.28, 0.1, 0.1, coat);
  s.box(0.05, 0.62, 0, 0.3, 0.04, 0.36, 0xd8f23c);
  return s.geometry();
}
function helicopterGeometry() {
  const s = shapes(), navy = 0x23305c;
  s.post(0, 0, 1.3, 0.9, 0, 1.1, navy, 10, 0.75);
  s.box(1.0, 0.7, 0, 0.7, 0.55, 1.2, 0x7fa6c4);
  s.box(-2.2, 0.65, 0, 2.4, 0.28, 0.28, navy);
  s.box(-3.3, 1.0, 0, 0.3, 0.9, 0.14, 0xf2d22c);
  for (const z of [0.8, -0.8]) s.box(0, -0.25, z, 2.4, 0.1, 0.12, 0x444450);
  s.box(0, 1.25, 0, 0.3, 0.25, 0.3, 0x444450);
  return s.geometry();
}

export function createTroubleView(scene, game) {
  let time = 0, centre = { x: 0, y: 0 };
  const people = new Map();
  const dogShape = dogGeometry();
  const geometry = {
    star: starShape(), ball: new THREE.SphereGeometry(0.2, 8, 6), puff: new THREE.SphereGeometry(0.5, 7, 5),
    lamp: new THREE.BoxGeometry(0.36, 0.22, 0.42), ticket: new THREE.BoxGeometry(0.5, 0.06, 0.36),
  };
  const mesh = (g, m) => new THREE.Mesh(g, m);
  const plain = colour => new THREE.MeshBasicMaterial({ color: colour, side: THREE.DoubleSide });
  const starPool = pool(scene, () => mesh(geometry.star, plain(0xffe14a)));
  const flying = pool(scene, () => mesh(geometry.ball, material));
  const smoke = pool(scene, () => mesh(geometry.puff, see(0x6a6470, 0.55)));
  const flames = pool(scene, () => mesh(geometry.puff, see(0xff8a1e, 0.85)));
  const water = pool(scene, () => mesh(geometry.puff, see(0x8fd4ff, 0.75)));
  const blue = pool(scene, () => mesh(geometry.lamp, plain(0x2f7bff)));
  const glow = pool(scene, () => mesh(new THREE.CircleGeometry(1.3, 14).rotateX(-Math.PI / 2), see(0x3a80ff, 0.3)));
  const dents = pool(scene, () => mesh(geometry.ticket, plain(0x39333f)));
  const pickups = pool(scene, () => mesh(geometry.ball, material));
  const halos = pool(scene, () => mesh(new THREE.RingGeometry(0.6, 0.82, 20).rotateX(-Math.PI / 2), see(0xffe14a, 0.8)));
  // the path of a swing
  const arc = mesh(new THREE.BufferGeometry(), see(0xffffff, 0.55));
  arc.material.side = THREE.DoubleSide;
  arc.visible = false;
  scene.add(arc);
  let arcFor = -1;
  // a burst at the end of a punch
  const burst = mesh(new THREE.CircleGeometry(0.55, 16).rotateZ(0).rotateY(Math.PI / 2), see(0xffe14a, 0.95));
  const points = burst.geometry.attributes.position;
  for (let i = 1; i < points.count; i++) if (i % 2) points.setXYZ(i, 0, points.getY(i) * 0.45, points.getZ(i) * 0.45);
  burst.material.side = THREE.DoubleSide;
  burst.visible = false;
  scene.add(burst);
  function punched(t) {
    const { swing, took, used, landed } = t.weapons.state, p = game.person;
    const out = swing > 0 && landed && !game.car && used === WEAPON.fist ? Math.max(0, Math.sin(Math.PI * Math.min(1, 1.6 * (1 - swing / took) - 0.1))) : 0;
    burst.visible = out > 0.3;
    if (!burst.visible) return;
    burst.position.set(p.x + Math.cos(p.a) * 1.45, 1.75, p.y + Math.sin(p.a) * 1.45);
    burst.rotation.set(0, -p.a, 0);
    burst.scale.setScalar(out);
  }
  function swung(t) {
    punched(t);
    const { swing, took, used } = t.weapons.state, w = WEAPONS[used], p = game.person;
    arc.visible = swing > 0 && !game.car && w.move === 'swipe';
    if (!arc.visible) return;
    if (arcFor !== used) {
      arcFor = used;
      arc.geometry.dispose();
      arc.geometry = new THREE.RingGeometry(w.reach * 0.55, w.reach, 16, 1, -w.arc, w.arc * 2).rotateX(-Math.PI / 2);
    }
    arc.position.set(p.x, 1, p.y);
    arc.rotation.y = -p.a;
    arc.material.opacity = 0.5 * Math.max(0, Math.sin(Math.PI * Math.min(1, (1 - swing / took) * 1.7)));
  }
  const ticket = mesh(geometry.ticket, plain(0xf2d22c));
  ticket.visible = false;

  const heli = new THREE.Group(), body = mesh(helicopterGeometry(), material), rotor = new THREE.Group();
  for (const a of [0, Math.PI / 2]) {
    const blade = mesh(new THREE.BoxGeometry(6.4, 0.05, 0.28), see(0x2a2830, 0.7));
    blade.rotation.y = a;
    rotor.add(blade);
  }
  rotor.position.y = 1.45;
  heli.add(body, rotor);
  heli.scale.setScalar(0.7);
  const beam = mesh(new THREE.CircleGeometry(7, 28).rotateX(-Math.PI / 2), see(0xfff6c0, 0.28));
  beam.position.y = 0.15;
  heli.visible = beam.visible = false;
  scene.add(heli, beam, ticket);

  const seen = o => Math.abs(o.x - centre.x) < SEEN && Math.abs(o.y - centre.y) < SEEN;
  /** Stars going round a head. */
  function dizzy(x, z, y = 1.2) {
    for (let i = 0; i < 3; i++) {
      const a = time * 3 + i * 2.1;
      starPool.next().position.set(x + Math.cos(a) * 0.6, y, z + Math.sin(a) * 0.6);
    }
  }

  const theirs = () => [...(game.share?.peers.values() || [])].filter(p => p.shown).flatMap(p => p.feet.map(f => ({ ...f, key: `${p.id}:${f.id}` })));
  const everyone = () => [...game.trouble.units.feet.map(f => ({ ...f, key: 'me:' + f.id })), ...theirs()];

  function figures(blend, dt) {
    const used = new Set();
    for (const f of everyone()) {
      if (!seen(f)) continue;
      const key = f.key + f.kind;
      let m = people.get(key);
      if (!m) {
        m = f.kind === 'dog' ? new THREE.Mesh(dogShape, material) : personModel(LOOKS[f.kind]);
        if (f.kind === 'dog') m.scale.setScalar(1.35);
        people.set(key, m);
        scene.add(m);
      }
      used.add(key);
      const x = lerp(f.px, f.x, blend), z = lerp(f.py, f.y, blend), down = f.down > 0;
      const how = {}, u = m.userData, over = f.kind === 'dog' ? +down : tumble(u.knocks ||= {}, { down, struck: f.struck }, dt, how);
      m.position.set(x, 0, z);
      m.rotation.set(0, -(f.pa + wrap(f.a - f.pa) * blend), 0);
      lay(m, over);
      if (f.kind !== 'dog') {
        const speed = down || how.act ? 0 : f.speed;
        walk(m, u.gone = (u.gone || 0) + speed * dt, speed, how);
      }
      if (down) dizzy(x, z, 1);
    }
    for (const [key, m] of people) {
      if (used.has(key)) continue;
      scene.remove(m);
      if (!m.isMesh) dropPerson(m);
      people.delete(key);
    }
  }

  function vehicles() {
    const blink = Math.floor(time * 5) % 2;
    for (const c of game.all) {
      if (c.off || !seen(c)) continue;
      const y = heightAt(c.x, c.y, c.lv), cos = Math.cos(c.a), sin = Math.sin(c.a);
      const at = (o, f, s, h) => { o.position.set(c.x + cos * f - sin * s, y + h, c.y + sin * f + cos * s); o.rotation.y = -c.a; return o; };
      if (sirenOn(c)) {
        const high = c.type === 'fire' || c.type === 'ambulance' ? 2.75 : 2;
        const side = blink ? 1 : -1;
        at(blue.next(), c.spec.len * 0.08, side * c.spec.wid * 0.25, high);
        at(glow.next(), 0, side * c.spec.wid, 0.12);
      }
      const hp = healthOf(c);
      // dents, then smoke, then flames
      if (hp < DAMAGE.dent) {
        for (let i = 0; i < (hp < DAMAGE.smoke ? 4 : 2); i++) at(dents.next(), c.spec.len * [0.33, -0.38, 0.4, -0.1][i], c.spec.wid * [0.3, -0.25, -0.35, 0.42][i], 1.15);
      }
      if (hp < DAMAGE.smoke && !(c.wreck && !c.burning)) {
        for (let i = 0; i < 3; i++) {
          const k = (time * 0.8 + i / 3) % 1, puff = at(smoke.next(), c.spec.len * 0.33 - k, 0, 1.2 + k * 3);
          puff.scale.setScalar(0.5 + k * 1.5);
        }
      }
      if (c.burning) {
        for (let i = 0; i < 4; i++) {
          const flame = at(flames.next(), c.spec.len * [0.3, -0.05, -0.3, 0.1][i], Math.sin(i * 2.6) * 0.5, 1.3 + Math.abs(Math.sin(time * 9 + i)) * 0.5);
          flame.scale.setScalar(0.7 + Math.sin(time * 13 + i * 3) * 0.25);
        }
      }
      if (c.type === 'fire' && c.ai?.line & WATER) {
        // another player's engine: we only know that it is on, and which way it faces
        const to = !c.remote && c.spray || { x: c.x + cos * 12, y: c.y + sin * 12 };
        const fx = c.x + cos * c.spec.len * 0.3, fz = c.y + sin * c.spec.len * 0.3;
        for (let i = 0; i < 12; i++) {
          const k = (time * 1.6 + i / 12) % 1, drop = water.next();
          drop.position.set(lerp(fx, to.x, k), 2.4 + Math.sin(k * Math.PI) * 2 - k * 1.6, lerp(fz, to.y, k));
          drop.scale.setScalar(0.35 + k * 0.6);
        }
      }
    }
  }

  return {
    draw(blend, dt, view) {
      time += dt;
      centre = view;
      const t = game.trouble;
      figures(blend, dt);
      vehicles();
      for (const s of t.weapons.shots) {
        const w = WEAPONS[s.weapon], gone = 1 - s.left / w.range;
        if (s.wait > 0) continue;
        const o = flying.next();
        o.geometry = weaponGeometry(s.weapon);
        o.scale.setScalar(1.3);
        o.rotation.set(0, -s.a, -time * 14);
        o.position.set(lerp(s.px, s.x, blend), 1.2 + Math.sin(gone * Math.PI) * 1.2, lerp(s.py, s.y, blend));
      }
      swung(t);
      for (const it of game.armoury.items) {
        if (it.gone > 0 || !seen(it)) continue;
        const o = pickups.next();
        o.geometry = weaponGeometry(it.weapon);
        o.scale.setScalar(1.3);
        o.position.set(it.x, 0.7 + Math.sin(time * 3 + it.x) * 0.15, it.y);
        o.rotation.y = time * 1.5;
        halos.next().position.set(it.x, 0.12, it.y);
      }
      for (const c of t.weapons.crumbs) {
        const o = flying.next();
        o.geometry = weaponGeometry(WEAPON.scone);
        o.scale.setScalar(1);
        o.rotation.set(0, 0, 0);
        o.position.set(c.x, 0.15, c.y);
      }
      for (const w of game.folk.list) if (!w.off && w.state === DOWN && seen(w)) dizzy(w.x, w.y, 1);
      const park = t.park;
      ticket.visible = !!(park?.done && seen(park.car) && !park.car.driver);
      if (ticket.visible) ticket.position.set(park.car.x + Math.cos(park.car.a) * park.car.spec.len * 0.2, 1.9, park.car.y + Math.sin(park.car.a) * park.car.spec.len * 0.2);
      const h = t.police.state.heli;
      heli.visible = beam.visible = !!h;
      if (h) {
        // flown a little to one side, so that it doesn't hide what it is looking at
        heli.position.set(h.x + 5, 11, h.y - 4);
        heli.rotation.y = -Math.atan2(game.person.y - h.y, game.person.x - h.x);
        rotor.rotation.y = time * 22;
        beam.position.x = h.x; beam.position.z = h.y;
      }
      for (const p of [starPool, flying, smoke, flames, water, blue, glow, dents, pickups, halos]) p.done();
    },
    /** What wardens, officers and the rest are saying: one line each, now and then. */
    speakers() {
      const out = [];
      for (const f of everyone()) {
        const n = f.key.charCodeAt(f.key.length - 1) * 7 + f.kind.length, phase = (time + n) % 7;
        if (f.down > 0 || phase > 2.2 || !seen(f)) continue;
        const lines = UNIT_LINES[f.kind];
        out.push({ id: 'u' + f.key, sort: f.kind === 'dog' ? '' : sortFor(LOOKS[f.kind]), text: lines[(Math.floor((time + n) / 7) + n) % lines.length], x: f.x, y: f.kind === 'dog' ? 1.6 : 2.5, z: f.y, r: 0.8 });
      }
      return out;
    },
  };
}
