// The character you are making, turning round in a small picture of its own.
import * as THREE from '../lib/three.module.min.js';
import { personModel, dropPerson } from './figures.js';
import { walk } from './moves.js';
import { withoutSun } from './sunlight.js';
import { settings } from './settings.js';

export function createPortrait(canvas) {
  const wide = 150, tall = 190;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setSize(wide, tall, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, wide / tall, 0.5, 20);
  camera.position.set(6.7, 2, 0);
  camera.lookAt(0, 1.4, 0);
  let model = null, on = true, turn = 0.5, last = performance.now();
  function frame(now) {
    if (!on) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!settings.still) turn += dt * 0.8;
    if (model) { model.rotation.y = turn; walk(model, settings.still ? 0 : now / 500, settings.still ? 0 : 2); }
    withoutSun(() => renderer.render(scene, camera));
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    show(look) {
      if (model) { scene.remove(model); dropPerson(model); }
      scene.add(model = personModel(look));
    },
    /** A phone allows only a few of these at once, so let go of it. */
    close() {
      on = false;
      if (model) dropPerson(model);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
