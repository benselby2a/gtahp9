// Speech bubbles over whoever is talking: upright, readable, and always above the speaker,
// at most four at once with the nearest first. They never cover one another: a later one
// stacks above, and when several are talking each has its own colour.
import { tall } from './screen.js';
import * as THREE from '../lib/three.module.min.js';
import { rise } from './terrain.js';
import { clamp } from './util.js';
import { overhear } from './voices.js';
import { stack, colourFor } from './stack.js';

const MOST = 4, FAR = 45;
const PLAIN = '#fffdf2';
export const TINTS = ['#ffe27a', '#a8dcff', '#ffc2d4', '#c4eda6'];

export function createBubbles(parent, camera) {
  const pool = Array.from({ length: MOST }, () => {
    const el = document.createElement('div');
    el.className = 'bubble';
    el.hidden = true;
    el.append(document.createElement('span'));
    parent.append(el);
    return el;
  });
  const colours = new Map();      // who has which, for as long as they are talking
  const v = new THREE.Vector3(), up = new THREE.Vector3();
  const onScreen = (x, y, z) => {
    v.set(x, y + rise(x, z), z).project(camera);
    if (v.z > 1) return { x: -1, y: -1 };        // behind the camera
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * tall() };
  };

  /** speakers: [{ id, text, x, y (height), z, r (how far they stick out) }]; me: {x, y} on the ground. */
  return function update(speakers, me) {
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);      // towards the top of the screen
    const near = speakers.map(s => ({ ...s, d: Math.hypot(s.x - me.x, s.z - me.y), at: onScreen(s.x, s.y, s.z) }))
      // no bubble without a speaker to put it over
      .filter(s => s.d < FAR && s.at.x > 0 && s.at.x < innerWidth && s.at.y > 0 && s.at.y < tall())
      .sort((a, b) => a.d - b.d).slice(0, MOST);
    overhear(near);
    for (const id of colours.keys()) if (!near.some(s => s.id === id)) colours.delete(id);

    const map = document.getElementById('mini').getBoundingClientRect();
    const boxes = near.map((s, i) => {
      const el = pool[i], words = el.firstChild;
      el.hidden = false;
      if (words.textContent !== s.text) words.textContent = s.text;
      const top = onScreen(s.x + up.x * s.r, s.y + up.y * s.r, s.z + up.z * s.r);
      const w = el.offsetWidth, h = el.offsetHeight;
      // only nudged to stay on the screen: the tail keeps pointing at them
      let x = clamp(s.at.x - w / 2, 4, innerWidth - w - 4);
      const y = Math.max(4, top.y - h - 10);
      // slide out from under the little map, as far as the tail can still reach them
      if (y < map.bottom && x < map.right) x = Math.max(x, Math.min(map.right + 4, s.at.x - 16, innerWidth - w - 4));
      return { el, s, x, y, w, h };
    });
    for (let i = near.length; i < MOST; i++) pool[i].hidden = true;

    const ys = stack(boxes, tall());
    boxes.forEach((b, i) => {
      const { el, s } = b, y = ys[i];
      el.hidden = y === null;
      if (y === null) return;
      el.style.background = near.length > 1 ? colourFor(colours, s.id, TINTS) : PLAIN;
      el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(y)}px)`;
      el.style.setProperty('--tail', `${Math.round(clamp(s.at.x - b.x, 16, b.w - 16))}px`);
      // raised above another: a longer stalk down to whoever said it
      el.style.setProperty('--stalk', `${Math.max(0, Math.round(b.y - y))}px`);
      // lower ones in front, so that a stalk passes behind them
      el.style.zIndex = Math.round(y) + 10;
    });
  };
}
