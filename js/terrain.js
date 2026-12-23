// Lifts everything on to the hills as it is drawn. The town and all that moves in it are built as
// if the ground were flat; here every corner of every shape is raised by the height of the land
// under it, less the height where you are, so the ground at your feet is always at 0.
import * as THREE from '../lib/three.module.min.js';
import { hill, heights, GRID } from './hills.js';
import { sunlit } from './sunlight.js';
import { hills } from './hillshader.js';
import { as, list, tri, geometry } from './mesh.js';
import { KIND } from './surfaces.js';

const UNDER = 0.35;         // how far below the ground the land itself is drawn, to hide what is behind a hill
const PIECE = 10;           // squares of the grid to a side

const map = new THREE.DataTexture(heights, GRID.cols, GRID.rows, THREE.RedFormat, THREE.FloatType);
map.needsUpdate = true;
hills.hillMap.value = map;

/** Where you are: the height everything else is measured from. */
export function standAt(x, y) { hills.hillBase.value = hill(x, y); }
/** Height of the ground as drawn. */
export const rise = (x, y) => hill(x, y) - hills.hillBase.value;

/** The land, drawn before anything on it. */
export function addTerrain(group, colour) {
  const material = sunlit(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), true);
  const { west, north, step, cols, rows } = GRID;
  // out to the horizon, level with the edge of what was surveyed
  const line = (from, n) => [from - 900, from - 300, ...Array.from({ length: n }, (_, i) => from + i * step), from + (n - 1) * step + 300, from + (n - 1) * step + 900];
  const xs = line(west, cols), ys = line(north, rows);
  for (let a = 0; a < xs.length - 1; a += PIECE) for (let b = 0; b < ys.length - 1; b += PIECE) {
    const t = list(0);
    as(KIND.grass, () => {
      for (let i = a; i < Math.min(a + PIECE, xs.length - 1); i++) for (let j = b; j < Math.min(b + PIECE, ys.length - 1); j++) {
        const at = (p, q) => [xs[p], -UNDER, ys[q]];
        tri(t, at(i, j), at(i + 1, j), at(i + 1, j + 1), colour); tri(t, at(i, j), at(i + 1, j + 1), at(i, j + 1), colour);
      }
    });
    const mesh = new THREE.Mesh(geometry(t), material);
    mesh.renderOrder = -50;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
}
