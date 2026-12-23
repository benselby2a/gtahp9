// Being hit, going down and getting up, as you see it on anybody: neighbours, police, other players.
import { clamp } from './util.js';

const FLINCH = 0.38, FALL = 0.5, RISE = 0.9;       // seconds
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/**
 * Keep one for each person. down: are they on the ground? struck: a number that changes when they are
 * hit. how: what walk() is to be told, changed here. Returns how far over they are, 0 to 1.
 */
export function tumble(o, { down, struck = 0 }, dt, how) {
  if (o.down === undefined) Object.assign(o, { down, struck, over: down ? 1 : 0, flinch: 0, side: 1, fall: 1, rise: 1 });
  if (struck > o.struck) { o.flinch = 1; o.side = -o.side; }
  o.struck = struck;
  if (down !== o.down) { o.down = down; if (down) o.fall = 0; else o.rise = 0; }
  o.flinch = Math.max(0, o.flinch - dt / FLINCH);
  if (down) {
    o.fall = Math.min(1, o.fall + dt / FALL);
    how.act = o.fall < 1 ? 'fall' : 'down';
    how.k = o.fall < 1 ? o.fall : undefined;
    // slowly at first, then all at once, with a bump at the end
    return o.over = o.fall ** 2.2 - 0.05 * Math.sin(Math.PI * clamp((o.fall - 0.8) / 0.2, 0, 1));
  }
  if (o.rise < 1) {
    o.rise = Math.min(1, o.rise + dt / RISE);
    how.act = 'rise'; how.k = o.rise;
    return o.over = 1 - ease((o.rise - 0.08) / 0.6);
  }
  if (o.flinch > 0) { how.hit = o.flinch; how.side = o.side; }
  return o.over = 0;
}

/** Lays a model over on its back by that much. ground: how high the ground is there. */
export function lay(model, over, ground = 0) {
  model.rotation.z = over * Math.PI / 2;
  model.position.y = ground + over * 0.35;
  if (model.userData.shadow) model.userData.shadow.visible = over < 0.2;
}
