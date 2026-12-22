// What knocks do to a car: dents, then smoke, then flames and a cartoon bang. No drawing here.

export const DAMAGE = {
  from: 7,            // closing speed below this does nothing
  each: 1.7,          // points lost per m/s above it
  dent: 70, smoke: 40,
  fuse: 4,            // seconds of flames before the bang
  burn: 60,           // and how long it burns after, if nobody comes
  heal: 120,          // metres away before a wreck is quietly put right
};

export const healthOf = c => c.hp ?? 100;

export function knock(c, amount) {
  if (c.off || c.remote || c.wreck || c.burning || c.spec.toy) return;
  c.hp = Math.max(0, healthOf(c) - amount * (c.tough ?? 1));
  if (c.hp <= 0) c.burning = 0.001;
}

/** Crash events from the last step. */
export function crashes(events) {
  for (const e of events) {
    if (e.type !== 'crash' || e.speed <= DAMAGE.from) continue;
    for (const c of [e.car, e.other]) if (c) knock(c, (e.speed - DAMAGE.from) * DAMAGE.each * Math.min(1.3, 2.6 / (c.spec.mass + 1)));
  }
}

/**
 * Flames to bang to burnt out. bang(car) is called at the moment it goes up.
 * players: where everybody is, so that wrecks are only mended out of sight.
 */
export function stepDamage(cars, players, dt, bang) {
  for (const c of cars) {
    if (c.off || c.remote) continue;
    if (c.burning > 0) {
      const was = c.burning;
      c.burning += dt;
      if (was < DAMAGE.fuse && c.burning >= DAMAGE.fuse) { c.wreck = true; bang(c); }
      if (c.burning > DAMAGE.fuse + DAMAGE.burn) c.burning = 0;
    }
    if ((c.wreck || healthOf(c) < 100) && !c.driver && !c.burning && players.every(p => Math.hypot(p.x - c.x, p.y - c.y) > DAMAGE.heal)) {
      c.hp = 100;
      c.wreck = false;
    }
  }
}

/** The state of a car as one byte, and back again, for the others in the room. */
export const damageByte = c => c.burning > 0 ? (c.wreck ? 202 : 201) : c.wreck ? 200 : Math.round(healthOf(c));
export function applyByte(c, b) {
  c.burning = b === 201 ? Math.max(0.001, c.burning || 0) : b === 202 ? Math.max(DAMAGE.fuse, c.burning || 0) : 0;
  c.wreck = b === 200 || b === 202;
  c.hp = b > 100 ? 0 : b >= 200 ? 0 : b;
}
