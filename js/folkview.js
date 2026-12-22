// The people and animals on screen. A town full of them has to be cheap, so each one is a
// single mesh that swaps between a few poses; shadows and leads are one draw each.
import * as THREE from '../lib/three.module.min.js';
import { personModel, lookFor, dropPerson } from './figures.js';
import { shapes, material } from './shapes.js';
import { CASTS, smudge } from './sunlight.js';
import { wordsFor, SET } from './chatter.js';
import { temperOf, GOOSE, TALK } from './townsfolk.js';
import { DOWN, FIGHT, FLEE, PHONE } from './reactions.js';
import { lerp, wrap } from './util.js';

const SEEN = 110, LOOKS = 36, SCALE = 1.25;
const DOGS = [0xd9a85a, 0x2a2226, 0xc98d62, 0xf3f1ea, 0x7a5230];
const COATS = [0x2a2226, 0xd9822b, 0x8d9096, 0xf3f1ea];

/** One mesh's worth of a person in a pose: legs and arms are angles, forwards is positive. */
function posed(look, legs, arms) {
  const model = personModel(look, 0.6), [shadow, ...parts] = model.children;
  model.userData.legs.forEach((l, i) => { l.rotation.z = legs[i]; });
  model.userData.arms.forEach((a, i) => { a.rotation.z = arms[i]; });
  const pos = [], col = [], nor = [];
  for (const part of parts) {
    part.updateMatrix();
    const g = part.geometry.clone().applyMatrix4(part.matrix);
    for (const v of g.attributes.position.array) pos.push(v);
    for (const v of g.attributes.color.array) col.push(v);
    for (const v of g.attributes.normal.array) nor.push(v);
    g.dispose();
  }
  dropPerson(model);
  shadow.geometry.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
const POSES = {
  stand: [[0, 0], [0, 0]], left: [[0.5, -0.5], [-0.4, 0.4]], right: [[-0.5, 0.5], [0.4, -0.4]],
  folded: [[0, 0], [1.1, 1.1]], filming: [[0, 0], [0.1, 2.1]], waving: [[0, 0], [0.2, 2.7]],
};

export function dogShape(colour, step) {
  const s = shapes(), leg = step * 0.1;
  for (const [x, z, k] of [[0.22, 0.13, 1], [0.22, -0.13, -1], [-0.22, 0.13, -1], [-0.22, -0.13, 1]]) s.box(x + leg * k, 0.13, z, 0.09, 0.28, 0.09, colour);
  s.box(0, 0.4, 0, 0.68, 0.3, 0.32, colour);
  s.box(0.38, 0.62, 0, 0.3, 0.28, 0.28, colour);
  s.box(0.57, 0.56, 0, 0.16, 0.14, 0.17, colour, 0x2a2226);
  for (const z of [0.16, -0.16]) s.box(0.34, 0.66, z, 0.13, 0.24, 0.07, 0x6b4a30);
  s.box(-0.4, 0.58, 0, 0.09, 0.3, 0.08, colour);
  s.box(0.24, 0.5, 0, 0.07, 0.34, 0.34, 0xd8433b);       // collar
  return s.geometry();
}
export function catShape(colour) {
  const s = shapes();
  s.post(0, 0, 0.2, 0.15, 0, 0.28, colour, 8, 0.8);
  s.post(0.17, 0, 0.13, 0.13, 0.24, 0.46, colour, 8, 0.9);
  for (const z of [0.08, -0.08]) { s.post(0.17, z, 0.05, 0.05, 0.45, 0.57, colour, 4, 0.1); s.box(0.3, 0.38, z * 0.7, 0.02, 0.05, 0.05, 0x8fd14f); }
  s.box(-0.33, 0.06, 0.06, 0.34, 0.08, 0.08, colour);
  return s.geometry();
}
function gooseShape(step) {
  const s = shapes(), white = 0xf7f5ee, orange = 0xf08a28;
  for (const [z, k] of [[0.13, 1], [-0.13, -1]]) { s.box(0.02 + step * 0.12 * k, 0.17, z, 0.08, 0.34, 0.08, orange); s.box(0.1 + step * 0.12 * k, 0.03, z, 0.24, 0.05, 0.16, orange); }
  s.post(-0.05, 0, 0.45, 0.3, 0.3, 0.72, white, 10, 0.75);
  s.post(-0.48, 0, 0.16, 0.12, 0.5, 0.72, white, 6, 0.2);
  s.post(0.3, 0, 0.11, 0.11, 0.6, 1.28, white, 8, 0.75);
  s.post(0.34, 0, 0.14, 0.12, 1.22, 1.44, white, 8, 0.85);
  s.box(0.54, 1.3, 0, 0.22, 0.08, 0.11, orange);
  for (const z of [0.1, -0.1]) s.box(0.42, 1.37, z, 0.05, 0.05, 0.03, 0x241c20);
  return s.geometry();
}

export function createFolkView(scene, game) {
  const cache = new Map(), people = new Map(), dogs = new Map(), cats = [];
  const get = (key, make) => cache.get(key) || cache.set(key, make()).get(key);
  const mesh = (scale = 1) => { const m = new THREE.Mesh(undefined, material); m.scale.setScalar(scale); m.layers.enable(CASTS.moving); scene.add(m); return m; };
  const MOST = 400;
  const shadows = new THREE.InstancedMesh(new THREE.CircleGeometry(0.46, 10).rotateX(-Math.PI / 2),
    smudge, MOST);
  shadows.frustumCulled = false;
  const leads = new THREE.BufferGeometry(), line = new Float32Array(MOST * 6);
  leads.setAttribute('position', new THREE.BufferAttribute(line, 3));
  const lines = new THREE.LineSegments(leads, new THREE.LineBasicMaterial({ color: 0x8a2f28 }));
  lines.frustumCulled = false;
  scene.add(shadows, lines);
  const m4 = new THREE.Matrix4();
  let time = 0, centre = { x: 0, y: 0 };
  const seen = o => Math.abs(o.x - centre.x) < SEEN && Math.abs(o.y - centre.y) < SEEN;

  function draw(blend, dt, view) {
    time += dt;
    centre = view;
    let shade = 0, lead = 0;
    const shadow = (x, z, size) => { if (shade < MOST) shadows.setMatrixAt(shade++, m4.makeScale(size, 1, size).setPosition(x + 0.3 * size, 0.04, z + 0.4 * size)); };
    const used = new Set();
    for (const w of game.folk.list) {
      if (w.off || !seen(w)) continue;
      used.add(w.slot);
      const x = lerp(w.px, w.x, blend), z = lerp(w.py, w.y, blend), a = w.pa + wrap(w.a - w.pa) * blend;
      const step = w.speed > 0.3 ? Math.floor(time * (w.speed > 2 ? 8 : 4) + w.slot) % 4 : 1;
      let m = people.get(w.slot);
      if (!m) people.set(w.slot, m = mesh(w.slot === GOOSE ? 1.15 : SCALE));
      m.visible = true;
      m.position.set(x, 0, z);
      m.rotation.y = -a;
      if (w.slot === GOOSE) {
        const s = step === 0 ? 1 : step === 2 ? -1 : 0;
        m.geometry = get('goose' + s, () => gooseShape(s));
        shadow(x, z, 0.9);
        continue;
      }
      let pose = step === 0 ? 'left' : step === 2 ? 'right' : 'stand';
      if (w.state === PHONE) pose = 'filming';
      else if (w.state === FIGHT && w.speed < 0.3) pose = w.shove > 0 ? 'waving' : 'folded';
      else if (w.state === FLEE && w.speed < 0.3) pose = 'waving';
      // out cold, flat on their back
      const down = w.state === DOWN;
      if (down) pose = 'stand';
      m.rotation.z = down ? Math.PI / 2 : 0;
      m.position.y = down ? 0.35 : 0;
      if (pose === 'stand' && w.sayT > 0 && !down) {
        const t = temperOf(w.seed);
        if (w.set === SET.provoked || w.set === SET.blocked) pose = t === 1 ? 'folded' : t === 2 ? 'filming' : t === 3 ? 'waving' : 'stand';
        else if (w.set === SET.passing || w.set === SET.splashed || (w.loose && w.set === SET.dog)) pose = 'waving';
        else if (w.state === TALK && w.part === 1) pose = 'waving';
      }
      const look = w.seed % LOOKS;
      m.geometry = get(`p${look} ${pose}`, () => posed(lookFor(look * 97 + 3), ...POSES[pose]));
      shadow(x, z, 1);
      const d = w.pet;
      if (!d) continue;
      let dm = dogs.get(w.slot);
      if (!dm) dogs.set(w.slot, dm = mesh(1.2));
      const dx = lerp(d.px, d.x, blend), dz = lerp(d.py, d.y, blend), coat = DOGS[w.seed % DOGS.length];
      const s = d.speed > 0.3 ? (Math.floor(time * 9) % 2) * 2 - 1 : 0;
      dm.visible = true;
      dm.geometry = get(`d${coat} ${s}`, () => dogShape(coat, s));
      dm.position.set(dx, d.leap ? 0.5 : 0, dz);
      dm.rotation.y = -(d.speed > 0.3 ? d.a : a);
      shadow(dx, dz, 0.6);
      if (!w.loose && lead < MOST) {
        const c = Math.cos(a), sn = Math.sin(a);
        line.set([x - sn * 0.5 + c * 0.1, 0.95, z + c * 0.5 + sn * 0.1, dx + Math.cos(-dm.rotation.y) * 0.3, 0.6, dz + Math.sin(-dm.rotation.y) * 0.3], lead++ * 6);
      }
    }
    for (const [slot, m] of people) if (!used.has(slot)) m.visible = false;
    for (const [slot, m] of dogs) if (!used.has(slot) || !game.folk.list[slot].pet) m.visible = false;

    game.cats.cats.forEach((c, i) => {
      let m = cats[i];
      if (!seen(c)) { if (m) m.visible = false; return; }
      if (!m) { m = cats[i] = mesh(1.25); m.geometry = get('c' + c.coat, () => catShape(COATS[c.coat])); }
      m.visible = true;
      const up = c.leap ? 0.5 : Math.hypot(c.ox, c.oy) > 0.4 ? 0 : c.h;
      m.position.set(c.x + c.ox, up + (c.moving ? Math.abs(Math.sin(time * 9)) * 0.05 : 0), c.y + c.oy);
      m.rotation.y = -c.a;
    });
    shadows.count = shade;
    shadows.instanceMatrix.needsUpdate = true;
    leads.setDrawRange(0, lead * 2);
    leads.attributes.position.needsUpdate = true;
  }

  /** Who is saying something just now, for the bubbles. */
  function speakers() {
    const out = [];
    for (const w of game.folk.list) {
      if (w.off || !(w.sayT > 0) || !w.set || !seen(w)) continue;
      out.push({ id: 'w' + w.slot, text: wordsFor(w.set, w.line, w.part), x: w.x, y: w.slot === GOOSE ? 1.9 : 2.5, z: w.y, r: 0.8 });
    }
    return out;
  }

  return { draw, speakers };
}
