// Models for things that move: cars, the player, debris. Also the writing on signs.
import * as THREE from '../lib/three.module.min.js';

export const PAINT = [0xd8433b, 0x2f6fd0, 0xf2c13c, 0x39a06a, 0xf3f1ea, 0x8a52b8];
const material = new THREE.MeshBasicMaterial({ vertexColors: true });

/** Merge coloured boxes into one geometry, with the light baked in. */
function boxes(parts) {
  const pos = [], col = [], c = new THREE.Color();
  const shades = [0.72, 0.66, 1.08, 0.5, 0.88, 0.6];     // +x -x +y -y +z -z
  for (const [x, y, z, w, h, d, colour, taper = 1] of parts) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) > 0 ? taper : 1;
      pos.push(p.getX(i) * k + x, p.getY(i) + y, p.getZ(i) * k + z);
      c.setHex(colour).multiplyScalar(shades[Math.floor(i / 6)]);
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
function shadow(length, width) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(length, width), shadowMaterial);
  m.rotation.x = -Math.PI / 2;
  m.position.set(0.35, 0.04, 0.45);
  return m;
}

const carCache = new Map();
/** A car facing +x. */
export function carModel(type, spec, colour) {
  const key = type + colour;
  let geometry = carCache.get(key);
  if (!geometry) {
    const l = spec.len, w = spec.wid, paint = PAINT[colour % PAINT.length], glass = 0x2d4256, tyre = 0x1d1b22;
    const parts = [];
    for (const x of [l * 0.31, -l * 0.31]) for (const z of [w / 2 - 0.12, -w / 2 + 0.12]) parts.push([x, 0.34, z, 0.8, 0.68, 0.34, tyre]);
    const body = type === 'suv' ? 0.75 : type === 'van' ? 0.8 : type === 'sport' ? 0.45 : 0.6;
    parts.push([0, 0.35 + body / 2, 0, l, body, w, paint]);
    const top = 0.35 + body;
    if (type === 'van') {
      parts.push([-l * 0.14, top + 0.55, 0, l * 0.68, 1.1, w, paint], [l * 0.27, top + 0.3, 0, l * 0.16, 0.6, w * 0.9, glass, 0.85]);
      parts.push([-l * 0.14, top + 1.13, 0, l * 0.6, 0.06, w * 0.75, 0xffffff]);
    } else {
      const cab = { hatch: [-0.1, 0.52, 0.55], suv: [-0.12, 0.62, 0.65], sport: [-0.12, 0.4, 0.4] }[type];
      parts.push([l * cab[0], top + cab[2] / 2, 0, l * cab[1], cab[2], w * 0.9, glass, 0.82]);
      parts.push([l * cab[0] - 0.08, top + cab[2] + 0.05, 0, l * cab[1] * 0.62, 0.12, w * 0.76, paint]);
      if (type === 'sport') parts.push([0.05, top + 0.02, 0.22, l, 0.04, 0.2, 0xffffff], [0.05, top + 0.02, -0.22, l, 0.04, 0.2, 0xffffff], [-l / 2 + 0.2, top + 0.25, 0, 0.35, 0.1, w, tyre]);
      if (type === 'suv') for (const z of [0.55, -0.55]) parts.push([-l * 0.12, top + cab[2] + 0.18, z, l * 0.45, 0.1, 0.12, tyre]);
    }
    for (const z of [w * 0.32, -w * 0.32]) parts.push([l / 2, 0.35 + body * 0.65, z, 0.12, 0.24, 0.4, 0xfff3b0], [-l / 2, 0.35 + body * 0.65, z, 0.12, 0.24, 0.4, 0xff5040]);
    carCache.set(key, geometry = boxes(parts));
  }
  const group = new THREE.Group();
  group.add(shadow(spec.len + 0.2, spec.wid + 0.2), new THREE.Mesh(geometry, material));
  return group;
}

/** A person facing +x, drawn a bit larger than life so they are easy to see. */
export function personModel(shirt = 0xe8603c, hair = 0x5a3b22) {
  const group = new THREE.Group(), skin = 0xf2c39a;
  const mesh = parts => new THREE.Mesh(boxes(parts), material);
  const legs = [-0.17, 0.17].map(z => {
    const leg = mesh([[0, -0.35, 0, 0.24, 0.7, 0.24, 0x34405c], [0.08, -0.68, 0, 0.38, 0.14, 0.26, 0x2a2226]]);
    leg.position.set(0, 0.72, z);
    return leg;
  });
  const arms = [-0.43, 0.43].map(z => {
    const arm = mesh([[0, -0.25, 0, 0.2, 0.55, 0.2, shirt], [0, -0.58, 0, 0.17, 0.16, 0.17, skin]]);
    arm.position.set(0, 1.35, z);
    return arm;
  });
  group.add(shadow(0.8, 0.9), ...legs, ...arms, mesh([[0, 1.07, 0, 0.42, 0.72, 0.68, shirt], [0.02, 1.68, 0, 0.46, 0.44, 0.44, skin], [-0.04, 1.93, 0, 0.52, 0.16, 0.5, hair], [-0.22, 1.74, 0, 0.14, 0.32, 0.5, hair]]));
  group.scale.setScalar(1.25);
  group.userData = { legs, arms };
  return group;
}

export function walk(model, stride, speed) {
  const swing = speed > 0.3 ? Math.sin(stride * 3.2) * Math.min(1, speed / 4) * 0.8 : 0;
  model.userData.legs.forEach((l, i) => { l.rotation.z = i ? -swing : swing; });
  model.userData.arms.forEach((a, i) => { a.rotation.z = i ? swing : -swing; });
}

/** A ring that shows where you are even behind a tree or a chimney. */
export function marker() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.1, 24), new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.8, depthTest: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 5;
  return m;
}

/** A flat board with writing on it, to be read from above. */
export function signModel(text, width, style) {
  const look = { shop: ['#2b2233', '#fff6d8', '#f2c13c'], road: ['#fffdf2', '#2b2233', '#2b2233'], closed: ['#f2c13c', '#2b2233', '#2b2233'], vinny: ['#1f4a3a', '#fff6d8', '#fff6d8'] }[style];
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d');
  const size = 44, font = `700 ${size}px 'Trebuchet MS', system-ui, sans-serif`, limit = style === 'road' || style === 'closed' ? 420 : 900;
  x.font = font;
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? line + ' ' + word : word;
    if (line && x.measureText(next).width > limit) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  canvas.width = Math.ceil(Math.max(...lines.map(l => x.measureText(l).width))) + 36;
  canvas.height = lines.length * size * 1.15 + 24;
  x.fillStyle = look[0]; x.fillRect(0, 0, canvas.width, canvas.height);
  x.strokeStyle = look[2]; x.lineWidth = 6; x.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
  x.font = font; x.fillStyle = look[1]; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, canvas.width / 2, 12 + size * 1.15 * (i + 0.5)));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const height = width * canvas.height / canvas.width;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/** Bits that fly about when something is hit. */
export function debris(scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1), bits = [];
  for (let i = 0; i < 60; i++) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.visible = false;
    scene.add(mesh);
    bits.push({ mesh, life: 0, v: new THREE.Vector3() });
  }
  let next = 0;
  return {
    burst(x, y, colour, count, size = 0.35) {
      for (let i = 0; i < count; i++) {
        const b = bits[next++ % bits.length];
        b.life = 0.5 + Math.random() * 0.4;
        b.mesh.visible = true;
        b.mesh.material.color.setHex(colour);
        b.mesh.scale.setScalar(size * (0.5 + Math.random()));
        b.mesh.position.set(x, 0.8, y);
        b.v.set((Math.random() - 0.5) * 9, 3 + Math.random() * 5, (Math.random() - 0.5) * 9);
      }
    },
    update(dt) {
      for (const b of bits) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.v.y -= 18 * dt;
        b.mesh.position.addScaledVector(b.v, dt);
        b.mesh.position.y = Math.max(0.1, b.mesh.position.y);
        b.mesh.rotation.x += dt * 8; b.mesh.rotation.z += dt * 6;
        if (b.life <= 0) b.mesh.visible = false;
      }
    },
  };
}

/** A player's name, always facing the screen. Drawn as text, so it can only ever be text. */
export function nameTag(name, colour) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  const font = "700 40px 'Trebuchet MS', system-ui, sans-serif";
  c.font = font;
  canvas.width = Math.ceil(c.measureText(name).width) + 36;
  canvas.height = 56;
  c.font = font;
  c.fillStyle = '#' + colour.toString(16).padStart(6, '0');
  c.beginPath(); c.roundRect(2, 2, canvas.width - 4, 52, 26); c.fill();
  c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke();
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name, canvas.width / 2, 30);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }));
  sprite.renderOrder = 6;
  sprite.userData.aspect = canvas.width / canvas.height;
  return sprite;
}
