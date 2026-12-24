// What the story looks like: the cast at their haunts, markers and props for the step in hand,
// gnomes, the dogs that follow you, and the Charter Fair.
import * as THREE from '../lib/three.module.min.js';
import { questOf } from './modes.js';
import { personModel, lookFor } from './figures.js';
import { walk } from './moves.js';
import { shapes, material } from './shapes.js';
import { CASTS } from './sunlight.js';
import { dogShape, catShape } from './folkview.js';
import { nearSeg } from './util.js';
import { nameTag, signModel } from './art.js';
import { carModel } from './cars.js';
import { TYPES } from './vehicles.js';
import { lookOf } from './characters.js';
import { CAST, FAIR_SIGN, SUSPECT, THIEF } from './storytext.js';
import { runner, rival } from './missions.js';
import { RIVALS } from './missiondata.js';
import { settings } from './settings.js';
import { SHOP_UI, CAR_UI } from './noticetext.js';

const SEEN = 90, NAMED = 14, TALKS = 9;
const CROWN = { ...lookOf({ skin: 2 }), shirt: 0x4a4a58, trousers: 0x2a2a30 };
const LOOKS = {
  marjorie: { hair: 0x9a9aa0, style: 'bun', shirt: 0x8a52b8, clothes: 'dress' },
  clive: { hair: 0x5a3b22, style: 'bald', shirt: 0x34405c, clothes: 'jacket' },
  pippa: { hair: 0xb0522c, style: 'long', shirt: 0x2a2a30, clothes: 'jumper' },
  desmond: { hair: 0xeeeae2, style: 'short', shirt: 0x6b5a44, clothes: 'jumper' },
  joan: { hair: 0xeeeae2, style: 'bun', shirt: 0xf2c13c, clothes: 'dress' },
  walter: { hair: 0x9a9aa0, style: 'short', shirt: 0x39a06a, clothes: 'jacket', hat: 'flatcap' },
  dabney: { hair: 0x2a1d18, style: 'short', shirt: 0x1f3f7a, clothes: 'hiviz', hat: 'cap' },
};

const solid = draw => {
  const s = shapes();
  draw(s);
  return s.geometry();
};
const PROPS = {
  gnome: () => solid(s => {
    s.post(0, 0, 0.18, 0.22, 0, 0.32, 0x2f6fd0, 8, 0.8); s.post(0, 0, 0.16, 0.16, 0.32, 0.55, 0xf2c39a, 8);
    s.post(0.08, 0, 0.14, 0.14, 0.28, 0.42, 0xf3f1ea, 8, 0.6); s.post(0, 0, 0.19, 0.19, 0.52, 0.98, 0xd8433b, 8, 0.05);
  }),
  croissant: () => solid(s => { for (let k = -3; k <= 3; k++) s.ball(Math.sin(k * 0.42) * 0.62, 0.62 + Math.sin(k * 0.42 + 1.57) * 0.12, Math.cos(k * 0.42) * 0.62 - 0.4, 0.21 - Math.abs(k) * 0.035, 0.24 - Math.abs(k) * 0.045, 0.24 - Math.abs(k) * 0.045, k % 2 ? 0xc98438 : 0xdc9b4a); }),
  parcel: () => solid(s => { s.box(0, 0.35, 0, 0.7, 0.6, 0.7, 0xc29a62, 0xd8b27a); s.box(0, 0.67, 0, 0.74, 0.04, 0.16, 0xd8433b); }),
  // a pint big enough to steer by
  pint: () => solid(s => {
    s.post(0, 0, 0.62, 0.5, 0, 1.75, 0xd98a1c, 12); s.post(0, 0, 0.66, 0.66, 1.75, 2.15, 0xfff6e0, 12);
    s.box(0.82, 1.45, 0, 0.42, 0.16, 0.2, 0xf3f1ea); s.box(0.82, 0.6, 0, 0.42, 0.16, 0.2, 0xf3f1ea); s.box(1.0, 1.02, 0, 0.16, 1, 0.2, 0xf3f1ea);
  }),
  loco: () => solid(s => {
    s.box(0, 0.22, 0, 1.3, 0.16, 0.6, 0x2a2830); s.box(-0.36, 0.55, 0, 0.45, 0.55, 0.56, 0xd8433b, 0x2b2233);
    s.post(0.2, 0, 0.24, 0.24, 0.3, 0.72, 0x2f7a46, 10); s.post(0.45, 0, 0.09, 0.12, 0.72, 1.02, 0x2a2830, 8);
    for (const x of [-0.4, 0.05, 0.45]) for (const z of [0.33, -0.33]) s.wheel(x, 0.16, z, 0.16, 0.08, 0x1d1b22, 0xf2c13c);
  }),
  form: () => solid(s => { s.box(0, 0.6, 0, 0.6, 0.06, 0.45, 0xfffdf2); for (const z of [-0.1, 0.02, 0.14]) s.box(0, 0.64, z, 0.4, 0.01, 0.04, 0x2a2830); }),
  flame: () => solid(s => { s.post(0, 0, 0.7, 0.7, 0, 1.6, 0xff8a1e, 7, 0.05); s.post(0.5, 0.3, 0.4, 0.4, 0, 1.1, 0xffd84a, 6, 0.05); s.post(-0.45, -0.2, 0.45, 0.45, 0, 1.2, 0xe8403a, 6, 0.05); }),
  tree: () => solid(s => { s.post(0, 0, 0.3, 0.3, 0, 2.6, 0x7a5a3a, 8); s.post(0, 0, 1.7, 1.7, 2.3, 3.4, 0x47833d, 10, 0.8); }),
  gate: () => solid(s => {
    for (const z of [2.4, -2.4]) s.box(0, 1.3, z, 0.25, 2.6, 0.25, 0xf3f1ea);
    for (let i = 0; i < 8; i++) s.box(0, 2.7, -2.1 + i * 0.6, 0.2, 0.35, 0.6, i % 2 ? 0x2b2233 : 0xffd45c);
  }),
  // colour-safe: somebody with a job gets a blue exclamation mark, not the gold arrow
  stall: () => solid(s => {
    s.box(0, 0.5, 0, 0.9, 1, 3, 0x7a5a3a, 0xd8b27a);
    for (const z of [-1.55, 1.55]) for (const x of [-0.8, 0.6]) s.box(x, 1.4, z, 0.14, 2.8, 0.14, 0x2f5f4a);
    for (let i = 0; i < 6; i++) s.box(-0.1, 2.85, -1.4 + i * 0.56, 2, 0.18, 0.56, i % 2 ? 0xf3f1ea : 0x39a06a);
    for (const [z, c] of [[-1, 0xe2b43c], [-0.4, 0xc29a62], [0.2, 0xd8433b], [0.8, 0xc29a62]]) s.box(0.05, 1.12, z, 0.45, 0.22, 0.4, c);
  }),
  // an open workshop behind a painted bay
  flag: () => solid(s => { s.post(0, 0, 0.55, 0.55, 0, 1.1, 0xffd45c, 4, 0.02); s.post(0, 0, 0.02, 0.02, -1.1, 0, 0xffd45c, 4, 27); }),
  dogHead: () => solid(s => {
    s.box(0, 0, 0, 0.36, 0.32, 0.32, 0xd9a85a); s.box(0.24, -0.07, 0, 0.2, 0.15, 0.18, 0xd9a85a, 0x2a2226);
    for (const z of [0.2, -0.2]) s.box(-0.1, 0.03, z, 0.26, 0.26, 0.07, 0x6b4a30);
    s.box(0.2, -0.17, 0, 0.1, 0.02, 0.09, 0xe86a7a);
  }),
};

export function createStoryView(scene, game) {
  const story = game.story, cache = new Map();
  const geometry = (key, make = PROPS[key]) => cache.get(key) || cache.set(key, make()).get(key);
  const mesh = (key, make) => { const m = new THREE.Mesh(geometry(key, make), material); m.visible = false; m.layers.enable(CASTS.moving); scene.add(m); return m; };
  const person = look => { const m = personModel({ ...CROWN, ...look }); m.visible = false; m.layers.enable(CASTS.moving); scene.add(m); return m; };

  const cast = Object.entries(story.places.haunts).map(([id, at]) => {
    const model = person(LOOKS[id]), tag = nameTag(CAST[id].name, 0x4a3d5c);
    // a ! over anybody with something for you: gold for something new, grey for the rest
    const badges = { fresh: nameTag('!', 0xe8a000), safe: nameTag('!', 0x1d6fd8), more: nameTag('!', 0x6a6478) };
    model.position.set(at.x, 0, at.y);
    for (const b of Object.values(badges)) { b.visible = false; scene.add(b); }
    scene.add(tag);
    return { id, at, model, tag, badges, line: 0, near: false, since: 0 };
  });

  // markers on the ground where the step wants you
  const ringGeometry = new THREE.RingGeometry(0.82, 1, 28).rotateX(-Math.PI / 2);
  // hidden by buildings, but never lost in the ground it lies on
  const ringLook = new THREE.MeshBasicMaterial({ color: 0xffd45c, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const marks = Array.from({ length: 14 }, () => {
    const ring = new THREE.Mesh(ringGeometry, ringLook);
    ring.renderOrder = 60; ring.visible = false;
    scene.add(ring);
    return { ring, arrow: mesh('flag'), props: new Map() };
  });
  const folk = { fare: person(lookFor(21)), casualty: person(lookFor(33)), owner: person(lookFor(47)), suspect: person({ shirt: 0x6a6872, trousers: 0x6a6872, style: 'bald' }) };
  const suspectCar = carModel('float', TYPES.float, 1);
  const suspectTag = nameTag(SUSPECT, 0xb8473c);
  suspectCar.visible = suspectTag.visible = false;
  scene.add(suspectCar, suspectTag);
  const rivals = RIVALS.map(r => {
    const m = carModel('sport', TYPES.sport, r.colour);
    m.visible = false;
    scene.add(m);
    return m;
  });
  // real shops have their own fascias: a small board marks the spot, on the side away from the road and facing it. Only the stall is built
  const marked = (at, text, width, style, stall = null) => {
    const sign = signModel(text, width, style);
    let road = null;
    for (const s of game.world.roads.near(at.x, at.y, 40)) { const n = nearSeg(at.x, at.y, s.ax, s.ay, s.bx, s.by); if (!road || n.d < road.d) road = n; }
    const a = road ? Math.atan2(road.y - at.y, road.x - at.x) : Math.PI / 2, back = stall ? 0 : 1.3;
    sign.position.x = at.x - Math.cos(a) * back + (stall ? 1.4 : 0); sign.position.z = at.y - Math.sin(a) * back;
    sign.rotation.y = Math.PI / 2 - a;
    sign.visible = false;
    scene.add(sign);
    stall?.position.set(at.x - 1.4, 0, at.y);
    return { at, stall, sign };
  };
  const stalls = story.places.shops.map(at => at.kind === 'quiet' ? marked(at, SHOP_UI.quietSign, 1.6, 'closed', mesh('stall')) : marked(at, SHOP_UI.sign, 1.6, 'closed'));
  const garages = story.places.garages.map(at => marked(at, `${at.name} · ${CAR_UI.sign}`, 3.6, 'road'));
  const catMesh = mesh('cat', () => catShape(0x2a2226));

  const gnomes = story.places.gnomes.map(g => {
    const m = mesh('gnome');
    m.position.set(g.x, 0, g.y);
    m.scale.setScalar(1.7);
    return m;
  });
  const dogs = new Map();

  const fair = new THREE.Group();
  {
    const { x, y, r } = game.fair.at;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x5b5866, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    floor.position.set(x, 0.06, y);
    const rail = new THREE.Mesh(solid(s => {
      const n = 36;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, px = Math.cos(a) * r, pz = Math.sin(a) * r;
        s.post(px, pz, 0.28, 0.28, 0, 0.55, i % 2 ? 0xd8433b : 0xf3f1ea, 6);
        if (i % 6 === 0) {
          s.box(px, 1.9, pz, 0.14, 3.8, 0.14, 0xf3f1ea);
          s.post(px, pz, 0.6, 0.6, 3.8, 4.7, i % 12 ? 0x2f6fd0 : 0xf2c13c, 8, 0.05);
        }
        const flag = [0xd8433b, 0xf2c13c, 0x2f6fd0, 0x39a06a][i % 4], b = a + Math.PI / n;
        s.box(Math.cos(b) * r, 3, Math.sin(b) * r, 0.3, 0.45, 0.3, flag);
      }
    }), material);
    rail.position.set(x, 0, y);
    const sign = signModel(FAIR_SIGN, 5, 'closed');
    sign.position.x = x; sign.position.z = y + r + 1.5;
    fair.add(floor, rail, sign);
    fair.visible = false;
    scene.add(fair);
  }

  let time = 0, beat = 0, chat = [];      // beat stands still with reduced motion
  const near = (o, view, far = SEEN) => Math.abs(o.x - view.x) < far && Math.abs(o.y - view.y) < far;

  function stepProps(view) {
    const quest = questOf(game), step = quest.step, spots = quest.targets();
    const state = game.modes.on ? game.modes.run : story.state;
    for (const m of Object.values(folk)) m.visible = false;
    suspectCar.visible = suspectTag.visible = catMesh.visible = false;
    marks.forEach((mark, i) => {
      for (const p of mark.props.values()) p.visible = false;
      const at = spots[i];
      mark.ring.visible = !!at && step.kind !== 'chase';
      mark.arrow.visible = !!at;
      if (!at) return;
      const r = Math.min(step.r || 3, 14);
      mark.ring.position.set(at.x, 0.15, at.y);
      mark.ring.scale.setScalar(r * (0.92 + Math.sin(beat * 4) * 0.08));
      mark.arrow.position.set(at.x, 6 + Math.sin(beat * 3) * 0.6, at.y);
      mark.arrow.rotation.y = beat * 2;
    });
    for (const m of rivals) m.visible = false;
    if (!step || !state) return;
    // the others in the race, waiting on the grid and then away
    const race = step.grid ? story.stepsFor()[state.step + 1] : step;
    if (race.rivals) rivals.forEach((m, n) => {
      const at = rival(step.grid ? { t0: game.clock } : state, race, n, game.clock);
      m.visible = true;
      m.position.set(at.x, 0, at.y);
      m.rotation.y = -at.a;
    });
    if (step.kind === 'chase') {
      const him = runner(state, step, game.clock);
      suspectCar.visible = suspectTag.visible = true;
      suspectCar.position.set(him.x, 0, him.y);
      suspectCar.rotation.y = -him.a;
      suspectTag.position.set(him.x, 3.4, him.y);
      const h = view.span * 0.032;
      suspectTag.scale.set(h * suspectTag.userData.aspect, h, 1);
      return;
    }
    const places = step.points ? spots : [step.at];
    places.forEach((at, i) => {
      const mark = marks[i];
      const prop = at && (at.prop || step.prop);      // some steps have nowhere to go: take a car, lose the police
      if (!mark || !prop || !near(at, view)) return;
      // off to one side of where you have to be, so that you can see it
      if (prop === 'fare' || prop === 'casualty' || prop === 'owner' || prop === 'suspect') {
        const m = folk[prop];
        m.visible = true;
        const dx = prop === 'casualty' || prop === 'fare' ? 2 : 0;
        m.position.set(at.x + dx, prop === 'casualty' ? 0.35 : 0, at.y);
        m.rotation.z = prop === 'casualty' ? Math.PI / 2 : 0;
        walk(m, 0, 0, { act: prop === 'fare' ? 'hail' : prop === 'casualty' ? 'down' : prop === 'owner' ? 'rage' : null });
        return;
      }
      if (prop === 'cat') { catMesh.visible = true; catMesh.position.set(at.x + 4, 3.45, at.y); catMesh.scale.setScalar(1.6); }
      const key = prop === 'cat' ? 'tree' : prop === 'fire' ? 'flame' : prop;
      if (prop === 'dog' && state.by) return;
      let p = mark.props.get(key);
      if (!p) mark.props.set(key, p = key === 'dog' ? mesh('dog-0', () => dogShape(0xd9a85a, 0)) : mesh(key));
      p.visible = true;
      p.position.set(at.x + (key === 'tree' || key === 'flame' ? 4 : 0), 0, at.y);
      p.scale.setScalar(key === 'flame' ? 1 + Math.sin(time * 13 + i) * 0.15 : key === 'gate' ? 1 : 1.3);
      if (key === 'gate') {
        const before = step.points[state.bits - 1] || game.person;
        p.rotation.y = -Math.atan2(at.y - before.y, at.x - before.x);
      }
    });
  }

  function drawDogs(view) {
    for (const [key, d] of story.pets) {
      let m = dogs.get(key);
      if (!m) dogs.set(key, m = { body: mesh('dog-0', () => dogShape(0xd9a85a, 0)), head: mesh('dogHead') });
      const show = near(d, view);
      m.body.visible = show && !d.car;
      m.head.visible = show && !!d.car;
      if (!show) continue;
      if (d.car) {
        // out of the back window, ears flapping
        const c = d.car, cos = Math.cos(c.a), sin = Math.sin(c.a), f = -c.spec.len * 0.14, s = -c.spec.wid / 2 - 0.2;
        m.head.position.set(c.x + cos * f - sin * s, 1.3 + Math.sin(time * 9) * 0.04, c.y + sin * f + cos * s);
        m.head.rotation.y = -c.a;
        m.head.scale.setScalar(1.3);
      } else {
        const trot = d.speed > 0.3 ? (Math.floor(time * 9) % 2) * 2 - 1 : 0;
        m.body.geometry = geometry(`dog${trot}`, () => dogShape(0xd9a85a, trot));
        m.body.position.set(d.x, 0, d.y);
        m.body.rotation.y = -d.a;
        m.body.scale.setScalar(1.2);
      }
    }
    for (const [key, m] of dogs) if (!story.pets.has(key)) m.body.visible = m.head.visible = false;
  }

  function draw(dt, view) {
    time += dt;
    beat = settings.still ? 0 : time;
    const me = game.car || game.person;
    chat = [];
    for (const c of cast) {
      const show = near(c.at, view), d = Math.hypot(c.at.x - me.x, c.at.y - me.y);
      c.model.visible = show;
      const offer = show && !game.modes.on && story.offers(c.id)[0];
      const kind = !offer ? null : offer.kind === 'mission' && !offer.again ? (settings.safe ? 'safe' : 'fresh') : 'more';
      for (const [name, badge] of Object.entries(c.badges)) {
        badge.visible = name === kind;
        if (!badge.visible) continue;
        const h = view.span * (kind === 'more' ? 0.045 : 0.065);
        badge.position.set(c.at.x, 3.3, c.at.y);
        badge.scale.set(h * badge.userData.aspect, h, 1);
        // above the name, and bobbing
        badge.center.set(0.5, -1 - Math.sin(beat * 3) * 0.12);
      }
      c.tag.visible = show && d < NAMED;
      if (c.tag.visible) {
        const h = view.span * 0.03;
        c.tag.position.set(c.at.x, 3.3, c.at.y);
        c.tag.scale.set(h * c.tag.userData.aspect, h, 1);
        c.tag.center.set(0.5, -0.6);
      }
      if (!show) continue;
      // looking your way, and with something to say when you arrive
      if (d < NAMED) c.model.rotation.y = -Math.atan2(me.y - c.at.y, me.x - c.at.x);
      const close = d < TALKS && !game.car;
      if (close && !c.near) { c.line = (c.line + 1) % CAST[c.id].lines.length; c.since = time; }
      c.near = close;
      if (close && time - c.since < 4) chat.push({ id: 'k' + c.id, text: CAST[c.id].lines[c.line], x: c.at.x, y: 2.5, z: c.at.y, r: 0.8 });
      walk(c.model, 0, 0, { act: close ? 'talk' : null });
    }
    stepProps(view);
    // one of them speaks at a time
    const thieves = story.lesson.thugs, turn = Math.floor(time / 5), thief = thieves[turn % (thieves.length || 1)];
    if (thief && !(thief.sayT > 0) && time % 5 < 3.5) chat.push({ id: 'thief' + thief.slot, sort: 'm', text: THIEF[turn % THIEF.length], x: thief.x, y: 2.5, z: thief.y, r: 0.8 });
    for (const s of [...stalls, ...garages]) {
      s.sign.visible = near(s.at, view);
      if (s.stall) s.stall.visible = s.sign.visible;
    }
    gnomes.forEach((m, i) => { m.visible = !(story.save.gnomes & (1 << i)) && near(story.places.gnomes[i], view, 60); });
    drawDogs(view);
    fair.visible = game.fair.on;
  }

  return { draw, speakers: () => chat };
}
