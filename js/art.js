// The writing on signs and over players' heads, the ring round you, and flying bits.
import * as THREE from '../lib/three.module.min.js';

/** A ring that shows where you are even behind a tree or a chimney. */
export function marker() {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.1, 24), new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true, opacity: 0.8, depthTest: false }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 70;       // above the dark of night
  return m;
}

/** A board with writing on both sides, standing upright on two legs. y: the way it faces, for its rotation. Its own height off the ground is set here. */
export function signModel(text, width, style) {
  const look = { road: ['#fffdf2', '#2b2233', '#2b2233'], closed: ['#f2c13c', '#2b2233', '#2b2233'] }[style];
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
  const back = new THREE.Mesh(mesh.geometry, mesh.material), low = 0.9, wood = new THREE.MeshBasicMaterial({ color: 0x6b4a34 });
  back.rotation.y = Math.PI;
  back.position.z = -0.08;
  mesh.position.y = low + height / 2;
  const posts = new THREE.Group();
  for (const side of [-0.36, 0.36]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, low + height, 0.07), wood);
    post.position.set(side * width, -low / 2, -0.04);
    posts.add(post);
  }
  mesh.add(back);
  mesh.add(posts);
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
  sprite.renderOrder = 71;
  sprite.userData.aspect = canvas.width / canvas.height;
  return sprite;
}
