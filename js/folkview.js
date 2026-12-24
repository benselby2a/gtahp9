// The people and animals on screen. A town full of them has to be cheap, so people who look alike
// share one skin, and each is a single draw; shadows and leads are one draw each.
import * as THREE from '../lib/three.module.min.js';
import { personModel, lookFor } from './figures.js';
import { bodyGeometry } from './bodies.js';
import { walk } from './moves.js';
import { tumble, lay } from './knocks.js';
import { shapes, material } from './shapes.js';
import { CASTS, smudge } from './sunlight.js';
import { sortFor } from './voices.js';
import { wordsFor, SET } from './chatter.js';
import { temperOf, GOOSE, TALK } from './townsfolk.js';
import { DOWN, FIGHT, FLEE, PHONE } from './reactions.js';
import { lerp, wrap } from './util.js';

const SEEN = 110, LOOKS = 36, FINE = 0.5;
const BLOWS = ['cross', 'jab', 'hook'];      // what somebody having a go at you throws
const DOGS = [0xd9a85a, 0x2a2226, 0xc98d62, 0xf3f1ea, 0x7a5230];
const COATS = [0x2a2226, 0xd9822b, 0x8d9096, 0xf3f1ea];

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
    let shade = 0, lead = 0, faces = 0;
    const shadow = (x, z, size) => { if (shade < MOST) shadows.setMatrixAt(shade++, m4.makeScale(size, 1, size).setPosition(x + 0.3 * size, 0.04, z + 0.4 * size)); };
    const used = new Set();
    for (const w of game.folk.list) {
      if (w.off || !seen(w)) continue;
      const x = lerp(w.px, w.x, blend), z = lerp(w.py, w.y, blend), a = w.pa + wrap(w.a - w.pa) * blend;
      const step = w.speed > 0.3 ? Math.floor(time * (w.speed > 2 ? 8 : 4) + w.slot) % 4 : 1;
      const goose = w.slot === GOOSE, look = w.seed % LOOKS;
      // at most one new face a frame: they are a lot of work
      if (!goose && !cache.has('p' + look) && faces++) continue;
      used.add(w.slot);
      const skin = goose ? null : get('p' + look, () => bodyGeometry(lookFor(look * 97 + 3), FINE));
      let m = people.get(w.slot);
      if (!m) {
        people.set(w.slot, m = goose ? mesh(1.15) : personModel(undefined, FINE, skin));
        if (!goose) scene.add(m);
      }
      m.visible = true;
      m.position.set(x, 0, z);
      m.rotation.y = -a;
      if (goose) {
        const s = step === 0 ? 1 : step === 2 ? -1 : 0;
        m.geometry = get('goose' + s, () => gooseShape(s));
        shadow(x, z, 0.9);
        continue;
      }
      m.userData.skin.geometry = skin;
      const slow = w.speed < 0.3, down = w.state === DOWN;
      let act = null;
      if (w.state === PHONE) act = 'film';
      else if (w.state === FIGHT && slow) act = 'guard';
      else if (w.state === FLEE && slow) act = 'rage';
      else if (w.sayT > 0) {
        const t = temperOf(w.seed);
        if (w.set === SET.provoked || w.set === SET.blocked) act = slow ? [null, 'fold', 'film', 'rage'][t] : null;
        else if (w.set === SET.passing || w.set === SET.splashed || (w.loose && w.set === SET.dog)) act = 'wave';
        else if (w.state === TALK) act = 'talk';
      }
      const u = m.userData;
      if (u.seed !== w.seed) { u.seed = w.seed; u.knocks = {}; u.a = a; u.hitting = 0; }
      const how = { act };
      // a blow, or just a shove from somebody who has had enough
      if (w.shove > 0 && !u.shoving) { u.hitting = 1; u.blows = (u.blows || 0) + 1; }
      u.shoving = w.shove > 0;
      if (u.hitting > 0) {
        if (w.state === FIGHT) { how.act = BLOWS[u.blows % BLOWS.length]; how.k = 1 - u.hitting; } else how.act = 'shove';
        u.hitting -= dt / 0.45;
      }
      lay(m, tumble(u.knocks, { down, struck: w.struck }, dt, how));
      // people turn round, they don't spin on the spot
      u.a = wrap(u.a + wrap(a - u.a) * (1 - Math.exp(-dt * 11)));
      m.rotation.y = -u.a;
      const speed = down || how.act === 'rise' ? 0 : w.speed;
      walk(m, u.gone = (u.gone || 0) + speed * dt, speed, how);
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
      out.push({ id: 'w' + w.slot, sort: w.thug ? 'm' : sortFor(lookFor(w.seed % LOOKS * 97 + 3)), text: wordsFor(w.set, w.line, w.part), x: w.x, y: w.slot === GOOSE ? 1.9 : 2.5, z: w.y, r: 0.8 });
    }
    return out;
  }

  return { draw, speakers };
}
