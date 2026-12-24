// Fitting speech bubbles together so that none covers another. No drawing here.
const GAP = 6;
export const TAIL = 16;       // the tail comes no nearer to a corner than this
const clash = (a, ay, b, by) => a.x < b.x + b.w && a.x + a.w > b.x && ay < by + b.h + GAP && ay + a.h + GAP > by;

/**
 * Out of the way of the player, who is never to be covered: b slides to one side as far as its tail
 * still reaches the speaker, or failing that goes under a speaker who is lower on screen than the player.
 * b: { x, y, w, h, tail: the speaker across the screen, under: just below the speaker }, moved in place.
 */
export function dodge(b, player, width) {
  if (!clash(b, b.y, player, player.y)) return b;
  const reach = x => x >= 4 && x + b.w <= width - 4 && b.tail >= x + TAIL && b.tail <= x + b.w - TAIL;
  const sides = [player.x - b.w - 1, player.x + player.w + 1].filter(reach).sort((p, q) => Math.abs(p - b.x) - Math.abs(q - b.x));
  if (sides.length) b.x = sides[0];
  else if (b.under >= player.y + player.h + GAP) b.y = b.under;
  return b;
}

/**
 * boxes: [{ x, y, w, h }] where each would like to be. Returns the height for each, or null
 * if there is no room. The lowest on screen stays put; the rest go above, or failing that below.
 * taken: boxes that nothing may cover, such as the player.
 */
export function stack(boxes, height, taken = []) {
  const out = boxes.map(() => null), placed = taken.map(b => ({ b, y: b.y }));
  const order = boxes.map((_, i) => i).sort((i, j) => boxes[j].y - boxes[i].y || i - j);
  for (const i of order) {
    const b = boxes[i];
    let y = b.y, hit;
    while ((hit = placed.find(p => clash(b, y, p.b, p.y)))) y = hit.y - b.h - GAP;
    if (y < 4) {
      y = b.y;
      while ((hit = placed.find(p => clash(b, y, p.b, p.y)))) y = hit.y + hit.b.h + GAP;
      if (y + b.h > height - 4) continue;
    }
    out[i] = y;
    placed.push({ b, y });
  }
  return out;
}

/** A colour nobody else talking has, kept for as long as they go on talking. */
export function colourFor(taken, id, colours) {
  if (!taken.has(id)) {
    const used = new Set(taken.values());
    taken.set(id, colours.find(c => !used.has(c)) || colours[taken.size % colours.length]);
  }
  return taken.get(id);
}
