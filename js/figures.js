// People, put together from parts, so that later stages can make any number of different
// villagers: each is described by a "look" and drawn from the same pieces.
import * as THREE from '../lib/three.module.min.js';
import { material } from './shapes.js';
import { bodyGeometry, JOINTS } from './bodies.js';
import { CASTS, smudge } from './sunlight.js';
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

const REACH = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 14);      // hills lift things
const rest = JOINTS.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z));

/**
 * A person facing +x, drawn a bit larger than life so they are easy to see.
 * fine: less for one of a crowd. body: a skin to share with others who look the same.
 * What it hands back is moved by walk() in js/moves.js.
 */
export function personModel(look = YOU, fine = 1, body = null) {
  const group = new THREE.Group(), bones = JOINTS.map(() => new THREE.Bone());
  JOINTS.forEach(([from, x, y, z], i) => {
    const up = JOINTS[from] || [0, 0, 0, 0];
    bones[i].position.set(x - up[1], y - up[2], z - up[3]);
    if (from >= 0) bones[from].add(bones[i]);
  });
  const skin = new THREE.SkinnedMesh(body || bodyGeometry(look, fine), material);
  skin.boundingSphere = REACH;
  skin.add(bones[0]);
  skin.bind(new THREE.Skeleton(bones, rest), new THREE.Matrix4());
  skin.layers.enable(CASTS.moving);
  group.add(skin);
  if (!body) {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12).rotateX(-Math.PI / 2), smudge);
    shadow.position.set(0.3, 0.04, 0.4);
    group.add(shadow);
    group.userData.shadow = shadow;
  }
  group.scale.setScalar(1.25);
  group.userData = {
    shadow: group.userData.shadow, skin, shared: !!body, hips: bones[0], back: bones[1], head: bones[2],
    arms: [bones[3], bones[5]], elbows: [bones[4], bones[6]], legs: [bones[7], bones[10]], knees: [bones[8], bones[11]], feet: [bones[9], bones[12]], hands: [bones[13], bones[14]],
  };
  return group;
}

/** Throws away what a person who has gone was drawn with. */
export function dropPerson(model) {
  const { skin, shared } = model.userData;
  skin.skeleton.dispose();
  model.traverse(o => { if (o.geometry && !(shared && o === skin)) o.geometry.dispose(); });
}
