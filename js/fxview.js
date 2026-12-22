// Puddles and their splashes, pigeons, and the comic words that pop out of a crash.
import * as THREE from '../lib/three.module.min.js';
import { shapes, material } from './shapes.js';
import { BANGS } from './text.js';

const DROPS = 90, BIRDS = 120, SEEN = 60;

function pigeon(wing) {
  const s = shapes();
  s.post(0, 0, 0.24, 0.16, 0.08, 0.32, 0x8d93a3, 8, 0.75);
  s.post(0.2, 0, 0.1, 0.1, 0.26, 0.46, 0x5f6678, 8, 0.8);
  s.box(0.32, 0.37, 0, 0.09, 0.05, 0.05, 0xf2a13c);
  s.box(-0.3, 0.2, 0, 0.22, 0.05, 0.14, 0x4a5060);
  for (const z of [1, -1]) s.box(-0.02, 0.24 + wing, z * (wing ? 0.3 : 0.17), 0.26, 0.05, wing ? 0.36 : 0.06, 0xb9bfcc);
  return s.geometry();
}

export function createEffects(scene, game) {
  const flat = new THREE.MeshBasicMaterial({ color: 0x7fb8d8, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const puddles = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), flat, game.puddles.list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), size = new THREE.Vector3();
  game.puddles.list.forEach((p, i) => puddles.setMatrixAt(i, m4.compose(v.set(p.x, 0.05, p.y), q.setFromAxisAngle(up, -p.a), size.set(p.r * 1.25, 1, p.r * 0.75))));
  puddles.computeBoundingSphere();

  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xbfe4f7 }), DROPS);
  const flock = [pigeon(0), pigeon(0.14)].map(g => new THREE.InstancedMesh(g, material, BIRDS));
  for (const m of [drops, ...flock]) { m.frustumCulled = false; m.count = 0; }
  scene.add(puddles, drops, ...flock);
  const water = [];
  let nextDrop = 0, time = 0, quiet = 0;

  // the words are drawn once each, then reused
  const pictures = new Map();
  function picture(word) {
    if (pictures.has(word)) return pictures.get(word);
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    const font = "900 76px 'Trebuchet MS', system-ui, sans-serif";
    c.font = font;
    canvas.width = Math.ceil(c.measureText(word).width) + 60; canvas.height = 150;
    const cx = canvas.width / 2, cy = 75;
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2, k = i % 2 ? 0.74 : 1;
      c.lineTo(cx + Math.cos(a) * cx * k, cy + Math.sin(a) * cy * k);
    }
    c.fillStyle = '#ffd45c'; c.fill();
    c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 12; c.strokeStyle = '#2b2233'; c.strokeText(word, cx, cy);
    c.fillStyle = '#e8433b'; c.fillText(word, cx, cy);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const out = { map, aspect: canvas.width / canvas.height };
    pictures.set(word, out);
    return out;
  }
  const words = Array.from({ length: 3 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
    s.visible = false; s.renderOrder = 72;
    scene.add(s);
    return { sprite: s, age: 9, aspect: 1 };
  });
  let nextWord = 0, pick = 0;

  /** kind: 'crash', 'smash' or 'splash'. */
  function shout(kind, x, z) {
    if (quiet > 0) return;
    quiet = 0.35;
    const list = BANGS[kind], p = picture(list[pick++ % list.length]), w = words[nextWord++ % words.length];
    w.sprite.material.map = p.map; w.sprite.material.needsUpdate = true;
    w.sprite.material.rotation = (Math.random() - 0.5) * 0.4;
    w.sprite.position.set(x, 2.5, z);
    w.age = 0; w.aspect = p.aspect;
  }

  function splash(e) {
    for (let i = 0; i < 18; i++) {
      water[nextDrop] = { x: e.x, y: 0.2, z: e.y, vx: e.vx * 0.25 + (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 5, vz: e.vy * 0.25 + (Math.random() - 0.5) * 7 };
      nextDrop = (nextDrop + 1) % DROPS;
    }
  }

  /** view: what the camera is looking at, and how much of it. */
  function draw(dt, view) {
    time += dt; quiet -= dt;
    let n = 0;
    for (const d of water) {
      if (!d || d.y <= 0) continue;
      d.vy -= 18 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y > 0) drops.setMatrixAt(n++, m4.makeTranslation(d.x, d.y, d.z));
    }
    drops.count = n;
    drops.instanceMatrix.needsUpdate = true;

    const count = [0, 0];
    for (const f of game.pigeons.flocks) {
      if (f.state === 'gone' || Math.abs(f.x - view.x) > SEEN || Math.abs(f.y - view.y) > SEEN) continue;
      const flying = f.state === 'flying';
      for (const b of f.birds) {
        let x = f.x + b.dx, y = 0, z = f.y + b.dy, a = b.a, frame = 0;
        if (flying) {
          x += Math.cos(b.fly) * b.speed * f.t; z += Math.sin(b.fly) * b.speed * f.t; y = b.lift * f.t + 0.3; a = b.fly;
          frame = Math.floor(time * 12 + b.phase) % 2;
        } else y = Math.max(0, Math.sin(time * 5 + b.phase * 3) - 0.8) * 0.4;      // a little hop now and then
        if (count[frame] < BIRDS) flock[frame].setMatrixAt(count[frame]++, m4.compose(v.set(x, y, z), q.setFromAxisAngle(up, -a), size.setScalar(1.25)));
      }
    }
    flock.forEach((m, i) => { m.count = count[i]; m.instanceMatrix.needsUpdate = true; });

    for (const w of words) {
      w.age += dt;
      w.sprite.visible = w.age < 0.9;
      if (!w.sprite.visible) continue;
      // pops up a touch too big, then settles
      const pop = w.age < 0.12 ? w.age / 0.12 * 1.2 : Math.max(1, 1.2 - (w.age - 0.12) * 2);
      const h = view.span * 0.075 * pop;
      w.sprite.scale.set(h * w.aspect, h, 1);
      w.sprite.position.y += dt * 1.5;
      w.sprite.material.opacity = Math.min(1, (0.9 - w.age) * 4);
    }
  }

  return { shout, splash, draw };
}
