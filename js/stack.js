// Fitting speech bubbles together so that none covers another. No drawing here.
const GAP = 6;
const clash = (a, ay, b, by) => a.x < b.x + b.w && a.x + a.w > b.x && ay < by + b.h + GAP && ay + a.h + GAP > by;

/**
 * boxes: [{ x, y, w, h }] where each would like to be. Returns the height for each, or null
 * if there is no room. The lowest on screen stays put; the rest go above, or failing that below.
 */
export function stack(boxes, height) {
  const out = boxes.map(() => null), placed = [];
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
