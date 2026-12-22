// Speech bubbles over whoever is talking: upright, readable, on screen, never over the
// controls, at most four at once with the nearest first. Pedestrians use these from 3b.
import * as THREE from '../lib/three.module.min.js';
import { clamp } from './util.js';

const MOST = 4, FAR = 45;

export function createBubbles(parent, camera) {
  const pool = Array.from({ length: MOST }, () => {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.hidden = true;
    parent.append(el);
    return el;
  });
  const v = new THREE.Vector3();

  /** speakers: [{ text, x, y (height), z }]; me: {x, y} on the ground. */
  return function update(speakers, me) {
    const near = speakers.map(s => ({ ...s, d: Math.hypot(s.x - me.x, s.z - me.y) })).filter(s => s.d < FAR).sort((a, b) => a.d - b.d).slice(0, MOST);
    const touch = document.body.classList.contains('touch'), driving = document.body.classList.contains('driving');
    pool.forEach((el, i) => {
      const s = near[i];
      el.hidden = !s;
      if (!s) return;
      if (el.textContent !== s.text) el.textContent = s.text;
      v.set(s.x, s.y, s.z).project(camera);
      const w = el.offsetWidth, h = el.offsetHeight;
      // clear of the map at the top and of thumbs and pedals at the bottom
      const bottom = innerHeight - (touch ? (driving ? 250 : 150) : 90);
      const x = clamp((v.x + 1) / 2 * innerWidth - w / 2, 8, innerWidth - w - 8);
      let y = clamp((1 - v.y) / 2 * innerHeight - h - 8, 56, Math.max(56, bottom - h));
      if (x < 200 && y < 200) y = 200;
      el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    });
  };
}
