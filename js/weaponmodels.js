// What each weapon looks like, in the hand and on the ground. Drawn large, to be seen from above.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { WEAPONS } from './weapons.js';

const WOOD = 0xf0d296, DARK = 0x6b4a30, STEEL = 0xc9ccd4, BLACK = 0x2a2830, CRUST = 0xd99a3e;

// each points along +x, held at the origin
const DRAW = {
  bat(s) { s.box(0.12, 0, 0, 0.34, 0.09, 0.09, 0x2f6fd0); s.box(0.72, 0, 0, 0.9, 0.1, 0.26, WOOD); },
  ball(s) { s.post(0.14, 0, 0.19, 0.19, -0.17, 0.17, 0xd8332b, 10, 0.7); },
  scone(s) { s.post(0.14, 0, 0.21, 0.21, -0.12, 0.04, CRUST, 10); s.post(0.14, 0, 0.21, 0.21, 0.04, 0.16, 0xf2c878, 10, 0.6); },
  apple(s) { s.post(0.14, 0, 0.18, 0.18, -0.15, 0.15, 0xd23a2e, 10, 0.75); s.box(0.14, 0.2, 0, 0.04, 0.12, 0.04, DARK); s.box(0.2, 0.22, 0, 0.12, 0.03, 0.08, 0x4f9a3c); },
  banana(s) { s.box(-0.02, 0, 0.05, 0.2, 0.12, 0.12, 0xf2cf3a); s.box(0.16, 0, 0, 0.22, 0.14, 0.14, 0xf7d84a); s.box(0.34, 0, 0.05, 0.2, 0.12, 0.12, 0xf2cf3a); s.box(0.46, 0, 0.1, 0.07, 0.07, 0.07, DARK); },
  orange(s) { s.post(0.14, 0, 0.18, 0.18, -0.16, 0.16, 0xf08a24, 10, 0.7); s.box(0.14, 0.17, 0, 0.05, 0.03, 0.05, 0x3f7a35); },
  fist() {},
  hammer(s) { s.box(0.36, 0, 0, 0.75, 0.09, 0.1, DARK); s.box(0.76, 0, 0, 0.24, 0.22, 0.56, STEEL); },
  pan(s) { s.box(0.26, 0, 0, 0.55, 0.08, 0.1, BLACK); s.post(0.82, 0, 0.34, 0.34, -0.06, 0.06, BLACK, 14); s.post(0.82, 0, 0.26, 0.26, 0.06, 0.08, 0x55525c, 14); },
  baguette(s) {
    s.post(0.2, 0, 0.3, 0.13, -0.09, 0.09, CRUST, 8); s.post(0.66, 0, 0.3, 0.13, -0.09, 0.09, CRUST, 8); s.post(1.05, 0, 0.22, 0.12, -0.08, 0.08, CRUST, 8);
    for (const x of [0.25, 0.55, 0.85]) s.box(x, 0.095, 0, 0.09, 0.02, 0.18, 0xf7dfa8);
  },
  pin(s) { s.box(0.08, 0, 0, 0.2, 0.09, 0.09, DARK); s.box(0.5, 0, 0, 0.66, 0.2, 0.2, WOOD); s.box(0.92, 0, 0, 0.18, 0.09, 0.09, DARK); },
  brolly(s) {
    s.box(-0.08, 0, 0.07, 0.07, 0.07, 0.2, DARK); s.box(0.12, 0, 0, 0.42, 0.06, 0.06, DARK);
    s.box(0.5, 0, 0, 0.4, 0.17, 0.17, 0xb5262e); s.box(0.85, 0, 0, 0.34, 0.12, 0.12, 0xb5262e); s.box(0.36, 0, 0, 0.07, 0.19, 0.19, 0xf3f1ea); s.box(1.1, 0, 0, 0.2, 0.04, 0.04, STEEL);
  },
  club(s) { s.box(0.12, 0, 0, 0.36, 0.08, 0.08, BLACK); s.box(0.72, 0, 0, 0.9, 0.045, 0.045, STEEL); s.box(1.18, 0, 0.12, 0.13, 0.12, 0.34, STEEL); },
  racket(s) {
    s.box(0.16, 0, 0, 0.42, 0.08, 0.09, BLACK); s.box(0.42, 0, 0, 0.14, 0.06, 0.07, 0x2f6fd0);
    s.post(0.8, 0, 0.33, 0.33, -0.035, 0.035, 0x2f6fd0, 16); s.post(0.8, 0, 0.27, 0.27, 0.03, 0.045, 0xf3f1ea, 16);
    for (const z of [-0.14, 0, 0.14]) { s.box(0.8, 0.05, z, 0.46, 0.01, 0.015, 0x9a9aa0); s.box(0.8 + z, 0.05, 0, 0.015, 0.01, 0.46, 0x9a9aa0); }
  },
  egg(s) { s.post(0.12, 0, 0.1, 0.13, -0.15, 0, 0xf2dcc0, 10); s.post(0.12, 0, 0.13, 0.05, 0, 0.17, 0xf2dcc0, 10); },
  welly(s) { s.post(0.16, 0, 0.14, 0.15, -0.05, 0.42, 0x3f7a3a, 10); s.box(0.28, -0.12, 0, 0.44, 0.2, 0.24, 0x3f7a3a); s.box(0.28, -0.24, 0, 0.48, 0.06, 0.26, BLACK); },
};

const cache = new Map();
export function weaponGeometry(i) {
  if (!cache.has(i)) {
    const s = shapes();
    DRAW[WEAPONS[i].id](s);
    cache.set(i, s.geometry());
  }
  return cache.get(i);
}

/** Whether there is anything in the hand to hold up. */
export const holdsWell = i => WEAPONS[i].id !== 'fist';

/** The weapon in somebody's right hand: call each frame with its number (fists show nothing). */
export function holdWeapon(model, i) {
  let m = model.userData.weapon;
  if (!m) {
    m = model.userData.weapon = new THREE.Mesh(undefined, material);
    m.position.set(0.02, -0.36, 0);
    model.userData.elbows[1].add(m);
  }
  m.visible = WEAPONS[i].id !== 'fist';
  if (m.visible) m.geometry = weaponGeometry(i);
}
