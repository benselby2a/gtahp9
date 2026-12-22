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

const BLUSH = new THREE.Color(0xe0604a), BLUSHED = skin => new THREE.Color(skin).lerp(BLUSH, 0.3).getHex();
const mesh = (draw, fine) => {
  const s = shapes(fine);
  draw(s);
  return new THREE.Mesh(s.geometry(), material);
};

function hairdo(s, y, hair, style) {
  if (style === 'bald') return;
  if (style === 'mohawk') {
    for (let i = 0; i < 6; i++) s.box(0.17 - i * 0.085, y + 0.55 - Math.max(0, i - 3) * 0.1, 0, 0.1, 0.3 - Math.abs(i - 2) * 0.03, 0.075, hair);
    return;
  }
  for (const z of [0.236, -0.236]) s.ball(0.04, y + 0.3, z, 0.06, 0.1, 0.03, hair, 8);                  // sideburns
  s.ball(0.12, y + 0.44, 0.05, 0.13, 0.075, 0.17, hair, 14);                                            // fringe
  s.turned(-0.035, 0, [[y + 0.35, 0.25, 0.262], [y + 0.4, 0.257, 0.272], [y + 0.46, 0.225, 0.24], [y + 0.51, 0.15, 0.165], [y + 0.535, 0.01, 0.01]], hair, 18);
  s.turned(-0.12, 0, [[y + 0.1, 0.1, 0.17], [y + 0.15, 0.155, 0.23], [y + 0.26, 0.178, 0.258], [y + 0.42, 0.17, 0.25]], hair, 18);
  if (style === 'long') s.turned(-0.16, 0, [[y - 0.2, 0.09, 0.2], [y - 0.14, 0.13, 0.27], [y + 0.05, 0.155, 0.29], [y + 0.3, 0.15, 0.26]], hair, 18);
  if (style === 'bun') s.ball(-0.31, y + 0.42, 0, 0.13, 0.12, 0.13, hair, 14);
  if (style === 'bob') s.turned(-0.09, 0, [[y + 0.02, 0.17, 0.27], [y + 0.06, 0.2, 0.31], [y + 0.2, 0.21, 0.312], [y + 0.4, 0.2, 0.27]], hair, 20);
  if (style === 'ponytail') {
    s.post(-0.3, 0, 0.08, 0.08, y + 0.3, y + 0.42, 0xd8433b, 8);
    s.turned(-0.36, 0, [[y - 0.26, 0.02, 0.02], [y - 0.18, 0.06, 0.055], [y + 0.1, 0.1, 0.085], [y + 0.34, 0.09, 0.08], [y + 0.42, 0.04, 0.04]], hair, 12);
  }
  if (style === 'pigtails') for (const z of [0.35, -0.35]) {
    s.post(-0.08, z * 0.9, 0.06, 0.06, y + 0.24, y + 0.32, 0xd8433b, 8);
    s.turned(-0.08, z, [[y - 0.16, 0.015, 0.015], [y - 0.08, 0.055, 0.055], [y + 0.12, 0.095, 0.09], [y + 0.26, 0.07, 0.07], [y + 0.3, 0.02, 0.02]], hair, 12);
  }
  if (style === 'curly') {
    s.ball(-0.05, y + 0.46, 0, 0.26, 0.2, 0.29, hair, 18);
    for (let i = 0; i < 9; i++) {
      const a = 0.85 + i / 8 * (Math.PI * 2 - 1.7);
      s.ball(-0.04 + Math.cos(a) * 0.23, y + 0.36 + (i % 2) * 0.09, Math.sin(a) * 0.27, 0.115, 0.125, 0.115, hair, 10);
    }
    for (const [x, z] of [[0.1, 0.1], [0.1, -0.1], [-0.08, 0.17], [-0.08, -0.17], [-0.22, 0], [0, 0]]) s.ball(x, y + 0.6 - Math.hypot(x, z) * 0.35, z, 0.12, 0.1, 0.12, hair, 10);
  }
  if (style === 'spiky') for (const [x, z, h] of [[0.13, 0, 0.2], [0.06, 0.14, 0.18], [0.06, -0.14, 0.18], [-0.05, 0, 0.26], [-0.12, 0.16, 0.2], [-0.12, -0.16, 0.2], [-0.21, 0, 0.2]]) {
    s.post(x, z, 0.085, 0.085, y + 0.44, y + 0.46 + h, hair, 6, 0.1);
  }
}

function head(s, look) {
  const y = 1.5, { skin, hair, style, hat } = look;
  s.turned(0, 0, [[y - 0.03, 0.1, 0.1], [y + 0.01, 0.17, 0.155], [y + 0.07, 0.222, 0.205], [y + 0.15, 0.25, 0.24], [y + 0.25, 0.257, 0.252],
    [y + 0.34, 0.25, 0.25], [y + 0.41, 0.215, 0.22], [y + 0.46, 0.14, 0.145], [y + 0.485, 0.01, 0.01]], skin, 22);
  for (const z of [0.09, -0.09]) {
    s.ball(0.224, y + 0.265, z, 0.034, 0.06, 0.052, 0xffffff, 14);
    s.ball(0.244, y + 0.26, z * 0.96, 0.022, 0.038, 0.03, 0x241c20, 12);
    s.ball(0.264, y + 0.278, z * 0.96 + 0.01, 0.006, 0.011, 0.01, 0xffffff, 6);                          // a glint in the eye
    s.soft(0.225, y + 0.352, z, 0.05, 0.028, 0.12, 0.012, hair);                                        // eyebrows
    s.ball(-0.01, y + 0.23, z * 2.8, 0.05, 0.07, 0.03, skin, 10);                                       // ears
    s.ball(0.205, y + 0.165, z * 1.5, 0.03, 0.03, 0.04, BLUSHED(skin), 10);
  }
  s.ball(0.262, y + 0.19, 0, 0.045, 0.042, 0.04, skin, 12);
  s.soft(0.226, y + 0.085, 0, 0.035, 0.03, 0.12, 0.012, 0x9a4a44);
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
  s.turned(0, 0, [[0.68, 0.13, 0.22], [0.72, 0.18, 0.28], [0.82, 0.195, 0.295]], clothes === 'dress' ? shirt : trousers, 18);
  s.turned(0, 0, [[0.8, 0.2, 0.3], [1, 0.21, 0.315], [1.2, 0.223, 0.335], [1.31, 0.226, 0.34], [1.38, 0.205, 0.31], [1.43, 0.16, 0.235], [1.47, 0.1, 0.12]], shirt, 20);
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

/** A person facing +x, drawn a bit larger than life so they are easy to see. fine: less for one of a crowd. */
export function personModel(look = YOU, fine = 1) {
  const group = new THREE.Group();
  const legs = [-0.15, 0.15].map(z => {
    const leg = mesh(s => {
      s.turned(0, 0, [[-0.64, 0.11, 0.11], [-0.45, 0.112, 0.112], [-0.34, 0.124, 0.12], [-0.2, 0.122, 0.122], [0, 0.134, 0.134], [0.05, 0.1, 0.1]], look.clothes === 'dress' ? look.skin : look.trousers, 14);
      if (look.clothes !== 'dress') s.post(0, 0, 0.128, 0.128, -0.62, -0.56, look.trousers, 10);         // turn-ups
      else s.post(0, 0, 0.12, 0.12, -0.6, -0.46, 0xf3f1ea, 10);                                          // socks
      const shoe = look.clothes === 'jumper' ? 0xf3f1ea : 0x2a2226;
      s.post(0.07, 0, 0.21, 0.13, -0.72, -0.68, shoe === 0x2a2226 ? 0x6b4a34 : 0x8d9096, 10);              // soles
      s.turned(0.07, 0, [[-0.68, 0.2, 0.125], [-0.64, 0.195, 0.123], [-0.6, 0.165, 0.112, -0.02], [-0.56, 0.12, 0.1, -0.05]], shoe, 16);
      s.box(0.13, -0.585, 0, 0.12, 0.02, 0.07, shoe === 0x2a2226 ? 0x6a5a5e : 0x2f6fd0);                   // laces
    }, fine);
    leg.position.set(0, 0.72, z);
    return leg;
  });
  const arms = [-0.41, 0.41].map(z => {
    const arm = mesh(s => {
      s.turned(0, 0, [[-0.48, 0.09, 0.09], [-0.32, 0.092, 0.092], [-0.24, 0.101, 0.099], [-0.1, 0.103, 0.103], [0, 0.112, 0.108], [0.05, 0.09, 0.085], [0.08, 0.02, 0.02]], look.clothes === 'hiviz' ? 0xd8f23c : look.shirt, 14);
      s.post(0, 0, 0.1, 0.1, -0.5, -0.45, look.clothes === 'jacket' ? 0x2a2226 : look.shirt, 10);         // cuffs
      s.post(0, 0, 0.07, 0.07, -0.56, -0.48, look.skin, 8);
      s.ball(0.01, -0.6, 0, 0.082, 0.085, 0.052, look.skin, 12);                                    // hand
      s.ball(0.085, -0.6, 0, 0.03, 0.055, 0.026, look.skin, 8);                                              // thumb
      for (const f of [-0.045, -0.015, 0.015, 0.045]) s.ball(0.01 + f, -0.69, 0, 0.018, 0.055, 0.028, look.skin, 6);
    }, fine);
    arm.position.set(0, 1.34, z);
    return arm;
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12).rotateX(-Math.PI / 2), shadowMaterial);
  shadow.position.set(0.3, 0.04, 0.4);
  const body = mesh(s => { torso(s, look); head(s, look); }, fine);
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
