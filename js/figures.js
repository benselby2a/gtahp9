// People, put together from parts, so that later stages can make any number of different
// villagers: each is described by a "look" and drawn from the same pieces.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { rng } from './util.js';

export const PARTS = {
  skin: [0xf2c39a, 0xe8b084, 0xc98d62, 0x9d6a48, 0x6e4a35, 0xffd6b8],
  hair: [0x5a3b22, 0x2a1d18, 0xd9a85a, 0xb0522c, 0x9a9aa0, 0xeeeae2],
  shirt: [0xe8603c, 0x2f6fd0, 0x39a06a, 0x8a52b8, 0xd8433b, 0xf2c13c, 0x4a4a58, 0xf3f1ea],
  trousers: [0x34405c, 0x4a4a52, 0x6b5a44, 0x2a2a30, 0x7a3a3a],
  style: ['short', 'long', 'bun', 'bald'],
  hat: ['none', 'cap', 'bobble', 'flatcap'],
  clothes: ['jumper', 'jacket', 'dress', 'hiviz'],
};
export const YOU = { skin: 0xf2c39a, hair: 0x5a3b22, shirt: 0xe8603c, trousers: 0x34405c, style: 'short', hat: 'none', clothes: 'jacket', build: 1 };

/** A look for somebody new, the same everywhere for the same number. */
export function lookFor(seed) {
  const random = rng(seed), pick = list => list[Math.floor(random() * list.length)];
  return {
    skin: pick(PARTS.skin), hair: pick(PARTS.hair), shirt: pick(PARTS.shirt), trousers: pick(PARTS.trousers), style: pick(PARTS.style),
    hat: random() < 0.3 ? pick(PARTS.hat) : 'none', clothes: pick(PARTS.clothes), build: 0.9 + random() * 0.25,
  };
}

const BLUSH = new THREE.Color(0xe0604a);
const mesh = draw => {
  const s = shapes();
  draw(s);
  return new THREE.Mesh(s.geometry(), material);
};

function hairdo(s, y, hair, style) {
  if (style === 'bald') return;
  if (style === 'mohawk') {
    for (let i = 0; i < 6; i++) s.box(0.17 - i * 0.085, y + 0.55 - Math.max(0, i - 3) * 0.1, 0, 0.1, 0.3 - Math.abs(i - 2) * 0.03, 0.075, hair);
    return;
  }
  for (const z of [0.2, -0.2]) s.box(0.04, y + 0.3, z * 1.16, 0.12, 0.18, 0.05, hair);                 // sideburns
  s.post(0.15, 0.06, 0.13, 0.16, y + 0.42, y + 0.52, hair, 8, 0.5);                                   // fringe
  s.post(-0.05, 0, 0.25, 0.275, y + 0.38, y + 0.5, hair, 10, 0.72);
  s.post(-0.13, 0, 0.17, 0.25, y + 0.14, y + 0.4, hair, 8);
  if (style === 'long') s.post(-0.17, 0, 0.16, 0.3, y - 0.18, y + 0.22, hair, 8, 0.9);
  if (style === 'bun') s.post(-0.29, 0, 0.13, 0.13, y + 0.3, y + 0.5, hair, 8, 0.7);
  if (style === 'bob') s.post(-0.08, 0, 0.22, 0.32, y + 0.04, y + 0.42, hair, 12, 0.88);
  if (style === 'ponytail') {
    s.post(-0.3, 0, 0.08, 0.08, y + 0.3, y + 0.42, 0xd8433b, 8);
    s.post(-0.38, 0, 0.07, 0.07, y - 0.2, y + 0.4, hair, 8, 1.5);
  }
  if (style === 'pigtails') for (const z of [0.35, -0.35]) {
    s.post(-0.08, z * 0.9, 0.06, 0.06, y + 0.24, y + 0.32, 0xd8433b, 8);
    s.post(-0.08, z, 0.06, 0.06, y - 0.12, y + 0.28, hair, 8, 1.6);
  }
  if (style === 'curly') {
    s.post(-0.05, 0, 0.27, 0.3, y + 0.4, y + 0.66, hair, 12, 0.7);
    for (let i = 0; i < 9; i++) {
      const a = 0.85 + i / 8 * (Math.PI * 2 - 1.7);
      s.post(-0.04 + Math.cos(a) * 0.25, Math.sin(a) * 0.29, 0.1, 0.1, y + 0.24 + (i % 2) * 0.06, y + 0.52 + (i % 2) * 0.06, hair, 7, 0.75);
    }
  }
  if (style === 'spiky') for (const [x, z, h] of [[0.13, 0, 0.2], [0.06, 0.14, 0.18], [0.06, -0.14, 0.18], [-0.05, 0, 0.26], [-0.12, 0.16, 0.2], [-0.12, -0.16, 0.2], [-0.21, 0, 0.2]]) {
    s.post(x, z, 0.085, 0.085, y + 0.44, y + 0.46 + h, hair, 6, 0.1);
  }
}

function head(s, look) {
  const y = 1.5, { skin, hair, style, hat } = look;
  s.post(0, 0, 0.19, 0.19, y - 0.02, y + 0.08, skin, 10, 1.3);        // chin
  s.post(0, 0, 0.25, 0.25, y + 0.08, y + 0.34, skin, 14);
  s.post(0, 0, 0.25, 0.25, y + 0.34, y + 0.47, skin, 14, 0.68);
  for (const z of [0.09, -0.09]) {
    s.box(0.235, y + 0.27, z, 0.05, 0.11, 0.1, 0xffffff);
    s.box(0.262, y + 0.26, z, 0.03, 0.07, 0.055, 0x241c20);
    s.box(0.225, y + 0.355, z, 0.06, 0.03, 0.12, hair);               // eyebrows
    s.post(-0.01, z * 3, 0.06, 0.045, y + 0.17, y + 0.29, skin, 6);   // ears
  }
  s.box(0.27, y + 0.19, 0, 0.09, 0.08, 0.075, skin);
  s.box(0.24, y + 0.08, 0, 0.04, 0.04, 0.13, 0x9a4a44);
  for (const z of [0.09, -0.09]) s.box(0.279, y + 0.285, z + 0.012, 0.01, 0.022, 0.02, 0xffffff);      // a glint in the eye
  for (const z of [0.15, -0.15]) s.box(0.222, y + 0.16, z, 0.03, 0.05, 0.06, new THREE.Color(skin).lerp(BLUSH, 0.3).getHex());
  hairdo(s, y, hair, style);
  if (hat === 'cap') {
    s.post(-0.02, 0, 0.27, 0.27, y + 0.4, y + 0.55, 0x2b4a8a, 10, 0.6);
    s.box(0.28, y + 0.42, 0, 0.24, 0.04, 0.3, 0x2b4a8a);
  } else if (hat === 'bobble') {
    s.post(-0.02, 0, 0.275, 0.275, y + 0.37, y + 0.47, 0xd8433b, 10);
    s.post(-0.02, 0, 0.26, 0.26, y + 0.47, y + 0.62, 0xf3f1ea, 10, 0.55);
    s.post(-0.02, 0, 0.09, 0.09, y + 0.62, y + 0.76, 0xd8433b, 8, 0.6);
  } else if (hat === 'flatcap') {
    s.post(0.03, 0, 0.31, 0.29, y + 0.42, y + 0.52, 0x7a6e56, 10, 0.75);
  }
}

function torso(s, look) {
  const { shirt, clothes, trousers } = look;
  s.post(0, 0, 0.19, 0.29, 0.7, 0.82, clothes === 'dress' ? shirt : trousers, 10);
  s.post(0, 0, 0.2, 0.3, 0.82, 1.3, shirt, 14, 1.14);
  s.post(0, 0, 0.228, 0.342, 1.3, 1.46, shirt, 14, 0.68);                       // shoulders
  s.post(0, 0, 0.1, 0.11, 1.44, 1.52, look.skin, 8);
  if (clothes === 'jacket') {
    s.box(0.215, 1.1, 0, 0.04, 0.5, 0.17, 0xf3f1ea);                            // shirt showing
    for (const z of [0.1, -0.1]) s.box(0.19, 1.43, z, 0.1, 0.05, 0.09, 0xf3f1ea);
    s.box(0.19, 0.84, 0, 0.05, 0.07, 0.4, 0x2a2226);
  } else if (clothes === 'dress') {
    s.post(0, 0, 0.32, 0.42, 0.55, 0.92, shirt, 10, 0.64);
    s.box(0.2, 0.93, 0, 0.05, 0.08, 0.44, 0xf3f1ea);
  } else if (clothes === 'hiviz') {
    s.post(0, 0, 0.215, 0.318, 0.86, 1.36, 0xd8f23c, 10, 1.1);
    for (const y of [0.98, 1.16]) s.post(0, 0, 0.235, 0.34, y, y + 0.06, 0xd9dde2, 10);
  } else s.post(0, 0, 0.13, 0.15, 1.42, 1.48, 0xf3f1ea, 10);                    // collar
  // the back, which is what you see most from behind
  const dark = shadeOf(shirt), under = shadeOf(trousers);
  if (clothes !== 'dress') {
    for (const z of [0.12, -0.12]) s.box(-0.185, 0.77, z, 0.03, 0.09, 0.1, under);                      // back pockets
    s.post(0, 0, 0.212, 0.312, 0.81, 0.87, clothes === 'jumper' ? dark : 0x2a2226, 12);                 // hem or belt
  }
  if (clothes === 'jacket') {
    s.box(-0.225, 1.02, 0, 0.02, 0.36, 0.02, dark);                                                     // seam
    s.box(-0.215, 1.27, 0, 0.03, 0.03, 0.5, dark);
    for (const z of [0.17, -0.17]) s.box(0.2, 0.98, z, 0.05, 0.03, 0.13, dark);
    for (const y of [0.95, 1.08, 1.21]) s.box(0.238, y, 0.03, 0.015, 0.03, 0.03, 0x2a2226);
  } else if (clothes === 'jumper') {
    for (const y of [1.02, 1.12]) s.post(0, 0, 0.218, 0.322, y, y + 0.045, dark, 12, 1.02);              // stripes
  } else if (clothes === 'hiviz') for (const z of [0.17, -0.17]) s.box(-0.02, 1.16, z, 0.49, 0.4, 0.05, 0xd9dde2);
}
const shadeOf = c => new THREE.Color(c).multiplyScalar(0.6).getHex();

/** A person facing +x, drawn a bit larger than life so they are easy to see. */
export function personModel(look = YOU) {
  const group = new THREE.Group();
  const legs = [-0.15, 0.15].map(z => {
    const leg = mesh(s => {
      s.post(0, 0, 0.115, 0.115, -0.64, 0.02, look.clothes === 'dress' ? look.skin : look.trousers, 10, 1.15);
      if (look.clothes !== 'dress') s.post(0, 0, 0.128, 0.128, -0.62, -0.56, look.trousers, 10);         // turn-ups
      else s.post(0, 0, 0.12, 0.12, -0.6, -0.46, 0xf3f1ea, 10);                                          // socks
      const shoe = look.clothes === 'jumper' ? 0xf3f1ea : 0x2a2226;
      s.post(0.07, 0, 0.21, 0.13, -0.72, -0.68, shoe === 0x2a2226 ? 0x6b4a34 : 0x8d9096, 10);              // soles
      s.post(0.07, 0, 0.2, 0.125, -0.68, -0.58, shoe, 10, 0.78);
      s.box(0.13, -0.585, 0, 0.12, 0.02, 0.07, shoe === 0x2a2226 ? 0x6a5a5e : 0x2f6fd0);                   // laces
    });
    leg.position.set(0, 0.72, z);
    return leg;
  });
  const arms = [-0.41, 0.41].map(z => {
    const arm = mesh(s => {
      s.post(0, 0, 0.09, 0.09, -0.48, 0.02, look.clothes === 'hiviz' ? 0xd8f23c : look.shirt, 10, 1.2);
      s.post(0, 0, 0.1, 0.1, -0.5, -0.45, look.clothes === 'jacket' ? 0x2a2226 : look.shirt, 10);         // cuffs
      s.post(0, 0, 0.07, 0.07, -0.56, -0.48, look.skin, 8);
      s.post(0.01, 0, 0.09, 0.055, -0.68, -0.54, look.skin, 8, 0.95);                                    // hand
      s.box(0.085, -0.585, 0, 0.05, 0.1, 0.045, look.skin);                                              // thumb
      for (const f of [-0.045, -0.015, 0.015, 0.045]) s.box(0.01 + f, -0.71, 0, 0.026, 0.08, 0.08, look.skin);
    });
    arm.position.set(0, 1.34, z);
    return arm;
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12).rotateX(-Math.PI / 2), shadowMaterial);
  shadow.position.set(0.3, 0.04, 0.4);
  const body = mesh(s => { torso(s, look); head(s, look); });
  body.scale.set(1, 1, look.build);
  group.add(shadow, ...legs, ...arms, body);
  group.scale.setScalar(1.25);
  group.userData = { legs, arms };
  return group;
}
const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });

export function walk(model, stride, speed) {
  const swing = speed > 0.3 ? Math.sin(stride * 3.2) * Math.min(1, speed / 4) * 0.8 : 0;
  model.userData.legs.forEach((l, i) => { l.rotation.z = i ? -swing : swing; });
  model.userData.arms.forEach((a, i) => { a.rotation.z = i ? swing : -swing; });
}

/** Throws away what a person who has gone was drawn with. */
export function dropPerson(model) {
  model.traverse(o => o.geometry?.dispose());
}
