// Front gardens on the ground: mown lawns, drives with their edging and dropped kerbs, paths up
// to the door and flowerbeds. Where they go is worked out in js/gardens.js.
import { rng } from './util.js';
import { PAVEMENT, roadAt } from './world.js';
import { KIND } from './surfaces.js';
import { as, tri, quad, disc, ribbon, shaded } from './mesh.js';

const LAWNS = [0x9bd65c, 0x93cc58, 0xa3d765, 0x8fca5e], MOWN = 1.3;       // width of a mower's stripe
const DRIVES = [[0xb5583f, KIND.paving], [0x55545c, KIND.tarmac], [0xdcc48e, KIND.plain], [0xd3cabb, KIND.paving], [0x8d5a4a, KIND.paving]];
const EDGING = 0xf0ebdf, SOIL = 0x6b4f38, BLOOMS = [0xe8485c, 0xf2c13c, 0xf4efff, 0xb45ad0, 0xff8a4a];

export function gardens(out, world, items) {
  const plots = world.plotOf ||= new Map(world.plots.map(p => [p.i, p]));
  for (const i of items.buildings) if (plots.has(i)) garden(out, world, plots.get(i));
}

function garden(out, world, plot) {
  const { w, edge, drive, half } = plot, random = rng(plot.seed + 5), at = (u, d) => [w.x + w.tx * u + w.nx * d, w.y + w.ty * u + w.ny * d], v = p => [p[0], 0, p[1]];
  const lawn = LAWNS[Math.floor(random() * LAWNS.length)];
  // stripes run from the house to the road, each ending where the pavement begins
  as(KIND.grass, () => {
    let stripe = 0;
    for (let k = 0; k + 1 < edge.length; k++) {
      const [u0, d0] = edge[k], [u1, d1] = edge[k + 1], n = Math.max(1, Math.round((u1 - u0) / MOWN));
      for (let q = 0; q < n; q++, stripe++) {
        const a = q / n, b = (q + 1) / n, u = u0 + (u1 - u0) * a, z = u0 + (u1 - u0) * b;
        quad(out.drive, v(at(u, 0)), v(at(z, 0)), v(at(z, d0 + (d1 - d0) * b)), v(at(u, d0 + (d1 - d0) * a)), shaded(lawn, stripe % 2 ? 1.05 : 0.93));
      }
    }
  });
  const strip = (u, wide, from, to, colour, kind) => {
    ribbon(out.drive, [...at(u, from), ...at(u, to)], wide + 0.44, 0, EDGING, 0, false);
    as(kind, () => ribbon(out.drive, [...at(u, from), ...at(u, to)], wide, 0, colour, 0, false));
  };
  const beds = [];
  if (plot.path !== null) {
    const far = edge.reduce((best, e) => Math.abs(e[0]) < Math.abs(best[0]) ? e : best)[1];
    strip(0, 1.2, 0, far + 0.1, 0xd9cfba, KIND.paving);
    beds.push([-0.95, 0.95]);
  }
  if (drive) {
    const [colour, kind] = DRIVES[Math.floor(random() * DRIVES.length)], { u, d, wide, back } = drive;
    strip(u, wide, -back, d + 0.15, colour, kind);
    beds.push([u - wide / 2 - 0.4, u + wide / 2 + 0.4]);
    // over the pavement: smooth tarmac, a flare each side, and the kerb dropped to the road
    if (plot.made) {
      const a = at(u - wide / 2, d - 0.05), b = at(u + wide / 2, d - 0.05), c = at(u + wide / 2 + 0.7, d + PAVEMENT - 0.2), e = at(u - wide / 2 - 0.7, d + PAVEMENT - 0.2);
      as(KIND.tarmac, () => { tri(out.apron, v(a), v(b), v(c), 0x85828a); tri(out.apron, v(a), v(c), v(e), 0x85828a); });
      ribbon(out.apron, [...e, ...c], 0.28, 0, 0xa7a29a, 0, false);
    }
  }
  if (random() < 0.7) {
    const bloom = BLOOMS[Math.floor(random() * BLOOMS.length)];
    for (let u = -half + 0.5; u < half - 0.3; u += 0.75) {
      if (beds.some(([a, b]) => u > a - 0.4 && u < b + 0.4)) continue;
      const [x, y] = at(u, 0.75);
      if (roadAt(world, x, y, 0, 1.5)) continue;
      disc(out.drive, x, y, 0.55, 0, SOIL, 6);
      disc(out.drive, x, y, 0.38, 0, 0x4f8f3c, 6);
      for (let k = 0; k < 2; k++) disc(out.drive, x + (random() - 0.5) * 0.5, y + (random() - 0.5) * 0.5, 0.16, 0, bloom, 5);
    }
  }
}
