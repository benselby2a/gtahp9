// Speech bubbles over whoever is talking: upright, readable, and always above the speaker,
// at most four at once with the nearest first. Pedestrians use these from 3b.
import * as THREE from '../lib/three.module.min.js';
import { clamp } from './util.js';

const MOST = 4, FAR = 45;

export function createBubbles(parent, camera) {
  const pool = Array.from({ length: MOST }, () => {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.hidden = true;
    el.append(document.createElement('span'));
    parent.append(el);
    return el;
  });
  const v = new THREE.Vector3(), up = new THREE.Vector3();
  const onScreen = (x, y, z) => {
    v.set(x, y, z).project(camera);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
  };

  /** speakers: [{ text, x, y (height), z, r (how far they stick out) }]; me: {x, y} on the ground. */
  return function update(speakers, me) {
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);      // towards the top of the screen
    const near = speakers.map(s => ({ ...s, d: Math.hypot(s.x - me.x, s.z - me.y), at: onScreen(s.x, s.y, s.z) }))
      // no bubble without a speaker to put it over
      .filter(s => s.d < FAR && s.at.x > 0 && s.at.x < innerWidth && s.at.y > 0 && s.at.y < innerHeight)
      .sort((a, b) => a.d - b.d).slice(0, MOST);
    pool.forEach((el, i) => {
      const s = near[i];
      el.hidden = !s;
      if (!s) return;
      const words = el.firstChild;
      if (words.textContent !== s.text) words.textContent = s.text;
      const top = onScreen(s.x + up.x * s.r, s.y + up.y * s.r, s.z + up.z * s.r);
      const w = el.offsetWidth, h = el.offsetHeight;
      // only nudged to stay on the screen: the tail keeps pointing at them
      let x = clamp(s.at.x - w / 2, 4, innerWidth - w - 4);
      const y = Math.max(4, top.y - h - 10);
      // slide out from under the little map, as far as the tail can still reach them
      const map = document.getElementById('mini').getBoundingClientRect();
      if (y < map.bottom && x < map.right) x = Math.max(x, Math.min(map.right + 4, s.at.x - 16, innerWidth - w - 4));
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      el.style.setProperty('--tail', `${Math.round(clamp(s.at.x - x, 16, w - 16))}px`);
    });
  };
}
