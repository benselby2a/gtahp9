// The weight in how you and your car move: leaning into a start, digging in to stop, banking
// round a bend, a guard kept up after a fight, and a car's body rolling on its springs.
import { walk } from './moves.js';
import { holdsWell } from './weaponmodels.js';
import { SWING, WEAPON, WEAPONS } from './weapons.js';
import { settings } from './settings.js';
import { clamp, wrap } from './util.js';

const LEAN = { push: 0.028, bank: 0.05, most: 0.3, quick: 13 };       // radians for each m/s²
const TURN = 24;           // how fast your body comes round to where you are going
const GUARD = 1.1;         // seconds your fists stay up
const SPRINGS = { pitch: 0.0042, roll: 0.0052, most: 0.075, quick: 7 };

export function createGait(game) {
  const me = { a: null, vx: 0, vy: 0, lean: 0, bank: 0, guard: 0 };

  function you(model, p, dt) {
    const { swing, side, blows, choice } = game.trouble.weapons.state, fists = choice === WEAPON.fist, cos = Math.cos(p.a), sin = Math.sin(p.a);
    // a blow faces its target at once; otherwise you swing round
    const want = -model.rotation.y;
    if (me.a === null || swing > 0) me.a = want;
    me.a = wrap(me.a + wrap(want - me.a) * (1 - Math.exp(-dt * TURN)));
    model.rotation.y = -me.a;
    if (dt > 0) {
      const ax = clamp((p.vx - me.vx) / dt, -40, 40), ay = clamp((p.vy - me.vy) / dt, -40, 40), k = 1 - Math.exp(-dt * LEAN.quick);
      const still = settings.still ? 0 : 1;
      me.lean += (still * clamp((ax * cos + ay * sin) * LEAN.push, -LEAN.most, LEAN.most) - me.lean) * k;
      me.bank += (still * clamp((-ax * sin + ay * cos) * LEAN.bank * 0.4, -LEAN.most * 0.6, LEAN.most * 0.6) - me.bank) * k;
      me.vx = p.vx; me.vy = p.vy;
    }
    const speed = Math.hypot(p.vx, p.vy), how = { lean: me.lean, bank: me.bank, side };
    if (swing > 0) {
      me.guard = GUARD;
      how.k = 1 - swing / SWING;
      // left, right, and then the boot
      how.act = !fists ? WEAPONS[choice].reach ? 'swing' : 'throw' : blows % 3 ? 'punch' : 'kick';
    } else {
      me.guard -= dt;
      how.act = holdsWell(choice) ? 'hold' : me.guard > 0 && speed < 5 ? 'guard' : null;
    }
    walk(model, p.stride, speed, how);
  }

  /** The body of a car on its springs: nose up under power, down under braking, out on a bend. */
  function sway(model, c, dt) {
    const s = model.userData.sway ||= { f: 0, pitch: 0, roll: 0 };
    if (!dt) return;
    const cos = Math.cos(c.a), sin = Math.sin(c.a), f = c.vx * cos + c.vy * sin, k = 1 - Math.exp(-dt * SPRINGS.quick), on = c.driver && !settings.still ? 1 : 0;
    const push = clamp((f - s.f) / dt, -30, 30);
    s.f = f;
    s.pitch += (on * clamp(push * SPRINGS.pitch, -SPRINGS.most, SPRINGS.most) - s.pitch) * k;
    s.roll += (on * clamp((c.w || 0) * f * SPRINGS.roll, -SPRINGS.most, SPRINGS.most) - s.roll) * k;
    model.rotation.order = 'YZX';
    model.rotation.z += s.pitch;
    model.rotation.x = -s.roll;
  }
  return { you, sway };
}
