// The trains, one model a carriage.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { CASTS } from './sunlight.js';
import { TRAIN } from './trains.js';
import { DECK_Y } from './deckheight.js';

function carriage(head) {
  const s = shapes(), l = TRAIN.long, w = TRAIN.wide, side = 0x2f5fa8;
  s.box(0, 0.45, 0, l - 1, 0.5, w * 0.7, 0x2b2a30);
  s.box(0, 1.35, 0, l, 1.3, w, side);
  s.box(0, 2.2, 0, l - 0.4, 0.55, w + 0.02, 0x2d4256);
  for (let x = -l / 2 + 1; x < l / 2; x += 2.6) s.box(x, 2.2, 0, 0.3, 0.56, w + 0.04, side);
  s.box(0, 2.75, 0, l, 0.55, w, side, 0xc7ccd4);
  for (const x of [-5, 1, 6]) s.box(x, 3.1, 0, 2.6, 0.18, w * 0.55, 0x8d9096);
  if (head) {
    s.box(l / 2 + 0.05, 1.7, 0, 0.15, 2.2, w * 0.96, 0xf2c13c);
    for (const z of [w * 0.3, -w * 0.3]) s.box(l / 2 + 0.16, 1.1, z, 0.1, 0.3, 0.4, 0xfffbe0);
  }
  return s.geometry();
}

export function createTrainView(scene, game) {
  const geometry = [carriage(false), carriage(true)], pool = [];
  return function draw() {
    const list = game.carriages;
    while (pool.length < list.length) { const m = new THREE.Mesh(geometry[0], material); m.layers.enable(CASTS.moving); scene.add(m); pool.push(m); }
    pool.forEach((m, i) => {
      const t = list[i];
      m.visible = !!t;
      if (!t) return;
      m.geometry = geometry[t.head ? 1 : 0];
      m.position.set(t.x, 0.1 + t.up * DECK_Y, t.y);
      m.rotation.y = -t.a;
    });
  };
}
