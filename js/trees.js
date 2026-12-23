// Drawing trees: six kinds, in leaf or bare. Each kind is a list of clumps of leaves on a
// trunk; in winter the same list gives the boughs and twigs. Which kind stands where is in
// world.js, and the time of year in treekinds.js.
import * as THREE from '../lib/three.module.min.js';
import { rng, SEED } from './util.js';
import { ROOM } from './mesh.js';
import { sunlit, CASTS } from './sunlight.js';
import { KINDS } from './treekinds.js';

const GROVE = 100;      // metres across: trees are drawn a square at a time, and only the nearest in full
const PRESSED = 0.55;   // from above they are drawn this much of their height, or you would see nothing else
const SQUAT = 0.09;     // trees are stretched upwards when placed; this undoes it for which way a leaf faces

// One across is the reach of the branches, and one up is the whole height.
// clumps: [x, up, z, how wide, how deep, how light]; trunk: [width at the foot, at the top, how high, colour]
const SHAPES = {
  beech: { trunk: [0.12, 0.05, 0.62, 0x8c877c], from: 0.2, twig: 0x7d6455,
    clumps: [[0, 0.62, 0, 0.8, 0.3, 0.96], [0.46, 0.46, 0.3, 0.52, 0.2, 0.86], [-0.44, 0.48, 0.34, 0.52, 0.2, 0.9], [0.04, 0.45, -0.52, 0.5, 0.2, 0.84], [-0.2, 0.82, -0.14, 0.5, 0.18, 1.1], [0.26, 0.78, 0.14, 0.46, 0.17, 1.05]] },
  oak: { trunk: [0.135, 0.08, 0.5, 0x6d5c48], from: 0.22, twig: 0x6a5a4a,
    clumps: [[0.55, 0.55, 0.12, 0.45, 0.2, 0.92], [-0.52, 0.52, 0.22, 0.46, 0.19, 0.88], [0.1, 0.5, 0.56, 0.44, 0.19, 0.9], [-0.06, 0.53, -0.56, 0.45, 0.2, 0.84], [0.24, 0.78, -0.14, 0.46, 0.2, 1.08], [-0.26, 0.76, 0.1, 0.44, 0.19, 1.04], [0, 0.6, 0, 0.55, 0.24, 0.9]] },
  birch: { trunk: [0.09, 0.03, 0.86, 0xe6e2da], from: 0.25, twig: 0x6e4d50,
    clumps: [[0.36, 0.4, 0.2, 0.46, 0.17, 0.9], [-0.36, 0.44, 0.1, 0.45, 0.17, 0.94], [0.02, 0.48, -0.36, 0.45, 0.17, 0.88], [0.14, 0.64, 0.18, 0.44, 0.16, 1.02], [-0.14, 0.7, -0.12, 0.4, 0.15, 1.06], [0.02, 0.86, 0.02, 0.28, 0.14, 1.16]] },
  pine: { trunk: [0.12, 0.06, 0.88, 0x9a6443], from: 0.55, twig: 0x8a5a3e,
    clumps: [[0.42, 0.66, 0.2, 0.52, 0.09, 0.86], [-0.46, 0.7, 0.14, 0.5, 0.09, 0.9], [0.06, 0.74, -0.46, 0.5, 0.09, 0.86], [0.2, 0.86, 0.1, 0.55, 0.1, 1.04], [-0.18, 0.91, -0.06, 0.46, 0.09, 1.12]] },
  conifer: { trunk: [0.13, 0.05, 0.3, 0x5f4a3a], skirts: [[0.06, 0.95, 0.42], [0.26, 0.8, 0.4], [0.46, 0.62, 0.34], [0.66, 0.42, 0.34]] },
  garden: { trunk: [0.09, 0.05, 0.5, 0x7a5c48], from: 0.26, twig: 0x74564a,
    clumps: [[0, 0.64, 0, 0.78, 0.32, 1], [0.4, 0.52, 0.26, 0.5, 0.2, 0.9], [-0.36, 0.55, -0.3, 0.52, 0.21, 0.92], [-0.1, 0.8, 0.12, 0.48, 0.19, 1.1]] },
};
// leaf colours by the time of year; the first is for any season not given
const LEAVES = {
  beech: { summer: [0x4c8a3a, 0x437f38, 0x5a9640], spring: [0x86b84a, 0x79ae48], autumn: [0xc07a34, 0xb5652c, 0xd0923e] },
  oak: { summer: [0x4a7d34, 0x3f7230, 0x5b8638], spring: [0x93a848, 0x87a044], autumn: [0xa8803a, 0x94702f, 0x8a8038] },
  birch: { summer: [0x74a048, 0x6a9a4a], spring: [0x9cc458, 0x8fbc56], autumn: [0xe0b83c, 0xd4a634] },
  pine: { summer: [0x568a5c, 0x5f946e, 0x4f8258] },
  conifer: { summer: [0x44804c, 0x4d8c50, 0x669450, 0x427a5c] },
  garden: { summer: [0x5f9a44, 0x4f8c40, 0x7a3f4a, 0x86a848], spring: [0xf3bccb, 0xf7e9ea, 0xeea6bd, 0x8fbf58], autumn: [0xc8452f, 0xd9772e, 0xe0a83a] },
};
/** The wind: seconds gone by, and how strong. */
export const wind = { value: new THREE.Vector2(0, 1) };

/** Collects corners: position, colour, which way it faces, and whether it is leaf (1) or bark (0). */
function corners() {
  const pos = [], col = [], nor = [], leaf = [];
  const put = (p, c, n, l) => { pos.push(...p); col.push(...c); nor.push(n[0], n[1] * SQUAT, n[2]); leaf.push(l); };
  return { put, geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', pos, 3], ['color', col, 3], ['normal', nor, 3], ['leaf', leaf, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    return g;
  } };
}

/** A tapering bough of so many sides, from a to b. */
function limb(out, a, b, r0, r1, colour, sides) {
  const c = new THREE.Color(colour), way = new THREE.Vector3(b[0] - a[0], (b[1] - a[1]) * 3.5, b[2] - a[2]).normalize();
  const u = new THREE.Vector3(way.y, way.z, way.x).cross(way).normalize(), v = u.clone().cross(way);
  const at = (p, r, t) => { const x = Math.cos(t) * r, y = Math.sin(t) * r; return [p[0] + u.x * x + v.x * y, p[1] + (u.y * x + v.y * y) / 3.5, p[2] + u.z * x + v.z * y]; };
  const face = t => [u.x * Math.cos(t) + v.x * Math.sin(t), (u.y * Math.cos(t) + v.y * Math.sin(t)) * 3.5, u.z * Math.cos(t) + v.z * Math.sin(t)];
  for (let i = 0; i < sides; i++) {
    const s = i / sides * Math.PI * 2, e = (i + 1) / sides * Math.PI * 2;
    const quad = [[a, r0, s], [a, r0, e], [b, r1, e], [a, r0, s], [b, r1, e], [b, r1, s]];
    for (const [p, r, t] of r1 ? quad : quad.slice(0, 3)) out.put(at(p, r, t), [c.r, c.g, c.b], face(t), 0);
  }
}

/** A clump of leaves. fine: rounder and lumpier, for close to. */
function clump(out, [x, y, z, wide, deep, k], fine) {
  const g = new THREE.IcosahedronGeometry(1, fine ? 1 : 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map(j => [p.getX(i + j), p.getY(i + j), p.getZ(i + j)]), mid = [0, 1, 2].map(q => (v[0][q] + v[1][q] + v[2][q]) / 3);
    for (const n of v) {
      // lumps, the same wherever two faces meet; each face keeps some of its own light, like leaves
      const lump = 1 + (fine ? 0.09 : 0.06) * Math.sin(n[0] * 7 + x * 9) * Math.sin(n[1] * 6 + 1) + 0.08 * Math.sin(n[2] * 8 + z * 5);
      const s = k * (0.86 + 0.16 * n[1] + (lump - 1) * 1.8);
      out.put([x + n[0] * lump * wide, y + n[1] * lump * deep, z + n[2] * lump * wide], [s, s, s], n.map((q, a) => (q * 0.55 + mid[a] * 0.45)).map((q, a) => a === 1 ? q * 3 : q), 1);
    }
  }
}

/** Layers of drooping branches, one above another. */
function skirts(out, layers, fine) {
  const sides = fine ? 14 : 8;
  layers.forEach(([y, r, h], n) => {
    for (let i = 0; i < sides; i++) {
      const at = (j, up) => {
        const t = (j + n * 0.5) / sides * Math.PI * 2, wavy = j % 2 ? 0.82 : 1.04, c = Math.cos(t), s = Math.sin(t);
        const shade = up ? 1.12 : j % 2 ? 0.7 : 0.92;
        out.put(up ? [0, y + h, 0] : [c * r * wavy, y + (j % 2 ? 0.03 : 0), s * r * wavy], [shade, shade, shade], [c, 1.6, s], 1);
      };
      at(i, 1); at((i + 1) % sides, 0); at(i, 0);
    }
  });
}

function shape(name, bare, fine) {
  const s = SHAPES[name], out = corners(), [foot, top, high, bark] = s.trunk, random = rng(SEED + name.length * 7);
  limb(out, [0, 0, 0], [0, high, 0], foot, top, bark, fine ? 7 : 4);
  if (s.skirts) { skirts(out, s.skirts, fine); return out.geometry(); }
  s.clumps.forEach((c, i) => {
    const [x, y, z, wide, deep] = c, off = Math.hypot(x, z) > 0.1;
    const start = [0, Math.min(high * 0.95, s.from + (y - s.from) * (off ? 0.35 : 0.7)), 0];
    if (off && (bare || y < 0.75)) limb(out, start, [x, y - (bare ? 0 : deep * 0.4), z], top * 0.95, bare ? 0.022 : 0.03, bark, fine ? 5 : 3);
    if (!bare) return clump(out, c, fine);
    // twigs fan out to where the edge of the leaves was
    const many = fine ? 13 : 6;
    for (let n = 0; n < many; n++) {
      const t = (n + random() * 0.6) * 2.4 + i, up = 1 - (n + 0.5) / many * 1.55, flat = Math.sqrt(1 - Math.min(1, up * up));
      const tip = [x + Math.cos(t) * flat * wide, y + up * deep, z + Math.sin(t) * flat * wide], along = 0.1 + random() * 0.3;
      const root = [x * (1 - along) + start[0] * along, y * (1 - along) + start[1] * along, z * (1 - along)];
      limb(out, root, tip, fine ? 0.02 : 0.034, 0, s.twig, 3);
      if (!fine) continue;
      for (const [part, turn] of [[0.45, 0.7], [0.68, -0.7]]) {
        const a = root.map((q, k) => q + (tip[k] - q) * part), dx = tip[0] - a[0], dz = tip[2] - a[2];
        limb(out, a, [a[0] + dx * Math.cos(turn) - dz * Math.sin(turn), tip[1] + 0.02, a[2] + dx * Math.sin(turn) + dz * Math.cos(turn)], 0.011, 0, s.twig, 3);
      }
    }
  });
  return out.geometry();
}

// Close to, leaves thin out into ragged edges with sky between them.
const RAGGED = `
if (vLeaf > 0.5 && sunOn.w > 0.0) {
  highp vec3 p = vOwn * 4.6 + sin(vOwn.yzx * 6.0) * 0.7, i = floor(p);
  float one = hash(i.xz + i.y * 17.0), far = smoothstep(0.05, 0.2, max(length(dFdx(vOwn)), length(dFdy(vOwn))));
  float square = abs(dot(normalize(vFace), normalize(vAt - cameraPosition)));
  if (one > square * 2.2 + 0.16 + far) discard;
  // and right in front of your eye they part, so that you can always see where you are
  if (hash(i.zy + i.x * 13.0) > smoothstep(2.0, 8.0, length(vAt - cameraPosition)) * 1.1) discard;
  diffuseColor.rgb *= mix(0.74 + 0.5 * one, 1.0, far);
}
#include <alphatest_fragment>`;

function leafy(ragged) {
  const m = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true }), true), sun = m.onBeforeCompile;
  m.defines.LEAFY = '';
  m.onBeforeCompile = shader => {
    sun(shader);
    shader.uniforms.wind = wind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float leaf;\nuniform highp vec2 wind;\nvarying float vLeaf;\nvarying highp vec3 vOwn;')
      // bark keeps its own colour
      .replace('#include <color_vertex>', 'vColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, leaf);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vLeaf = leaf;
  vOwn = mat3(instanceMatrix) * position;
  highp vec2 blow = wind.x * vec2(1.1, 0.83) + instanceMatrix[3].xz * 0.21 + position.yy * 1.7;
  transformed.xz += (sin(blow) + 0.35 * leaf * sin(blow.yx * 3.7 + position.zx * 5.0)) * position.y * position.y * 0.035 * wind.y;`);
    if (ragged) shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;\nvarying highp vec3 vOwn;').replace('#include <alphatest_fragment>', RAGGED);
  };
  m.customProgramCacheKey = () => 'tree' + ragged;
  return m;
}

const made = new Map();
/** Each shape is made once, when it is first wanted. */
function shapeOf(name, bare, fine) {
  const k = `${name}${bare}${fine}`;
  if (!made.has(k)) made.set(k, shape(name, bare, fine));
  return made.get(k);
}

/** Every tree in the world. dress(season) puts the leaves on, or takes them off. */
export function addTrees(world, group, breakables) {
  const random = rng(SEED + 3), lots = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const t of world.trees) {
    const i = Math.floor(t.x / GROVE), j = Math.floor(t.y / GROVE), k = `${i},${j},${t.what}`;
    if (!lots.has(k)) lots.set(k, { i, j, what: t.what, items: [] });
    q.setFromAxisAngle(up, random() * 7);
    m.compose(new THREE.Vector3(t.x, 0, t.y), q, new THREE.Vector3(t.crown, t.tall, t.crown));
    lots.get(k).items.push({ id: t.id, matrix: m.clone(), luck: random(), pale: 0.9 + random() * 0.2 });
  }
  const plain = leafy(false), ragged = leafy(true), all = new THREE.Group(), colour = new THREE.Color();
  group.add(all);
  const meshes = [...lots.values()].map(({ i, j, what, items }) => {
    const name = KINDS[what].name, mesh = new THREE.InstancedMesh(shapeOf(name, false, false), plain, items.length);
    items.forEach((it, n) => {
      mesh.setMatrixAt(n, it.matrix);
      mesh.setColorAt(n, colour.set(0xffffff));
      breakables.set(it.id, { mesh, index: n, matrix: it.matrix });
    });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += ROOM;
    mesh.layers.enable(CASTS.still);
    all.add(mesh);
    return { mesh, items, name, what, x: (i + 0.5) * GROVE, y: (j + 0.5) * GROVE, near: null };
  });
  let season = '', chase = null;

  function dress(to) {
    if (to === season) return false;
    season = to;
    for (const t of meshes) {
      t.bare = to === 'winter' && !KINDS[t.what].ever;
      t.near = null;
      const hues = LEAVES[t.name][to] || LEAVES[t.name].summer;
      t.items.forEach((it, n) => t.mesh.setColorAt(n, colour.set(hues[Math.floor(it.luck * hues.length)]).multiplyScalar(it.pale)));
      t.mesh.instanceColor.needsUpdate = true;
    }
    return true;
  }
  /** The trees round you are drawn in full; the rest are too far off to tell. True if what they cast has changed. */
  function near(x, y, reach, behind) {
    const turned = chase !== behind;
    chase = behind;
    if (turned) all.scale.y = behind ? 1 : PRESSED;
    for (const t of meshes) {
      const close = Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) - GROVE / 2 < reach;
      if (close === t.near) continue;
      t.near = close;
      t.mesh.geometry = shapeOf(t.name, t.bare, close);
      t.mesh.material = close ? ragged : plain;
    }
    return turned;
  }
  return { dress, near, meshes };
}
