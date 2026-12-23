// What knocks do to a car: dents, then smoke, then flames and a cartoon bang. Its health is in five
// chunks: a hard crash takes one off, anything less does nothing, and they come back by themselves. No drawing here.

export const DAMAGE = {
  chunk: 20,          // points in each of the five
  severe: 13,         // closing speed, in m/s, that takes one off a small car
  again: 1.2,         // seconds before another crash counts, so that one pile-up is one chunk
  rest: 8, mend: 1.5, // seconds after a knock before it starts to mend, and points a second from then
  dent: 81, smoke: 41,       // four chunks or fewer; two or fewer
  fuse: 4,            // seconds of flames before the bang
  burn: 60,           // and how long it burns after, if nobody comes
  heal: 120,          // metres away before a wreck is quietly put right
};

export const healthOf = c => c.hp ?? 100;

export function knock(c, amount) {
  if (c.off || c.remote || c.wreck || c.burning || c.spec.toy) return;
  c.hp = Math.max(0, healthOf(c) - amount * (c.tough ?? 1));
  c.knocked = 0;
  if (c.hp <= 0) c.burning = 0.001;
}

/** How fast it has to hit something for it to count: heavy ones, and a careful owner's, take more. */
const hard = c => DAMAGE.severe * Math.min(1.3, Math.max(1, c.spec.mass / 2)) * (2 - (c.tough ?? 1));

/** Crash events from the last step. */
export function crashes(events) {
  for (const e of events) {
    if (e.type !== 'crash') continue;
    for (const c of [e.car, e.other]) {
      if (!c || e.speed < hard(c) || c.bashed > 0) continue;
      c.bashed = DAMAGE.again;
      knock(c, DAMAGE.chunk / (c.tough ?? 1));      // always the whole chunk
    }
  }
}

/**
 * Flames to bang to burnt out. bang(car) is called at the moment it goes up.
 * players: where everybody is, so that wrecks are only mended out of sight.
 */
export function stepDamage(cars, players, dt, bang) {
  for (const c of cars) {
    if (c.off || c.remote) continue;
    if (c.bashed > 0) c.bashed -= dt;
    if (healthOf(c) < 100 && !c.wreck && !c.burning) {
      c.knocked = (c.knocked || 0) + dt;
      if (c.knocked > DAMAGE.rest) c.hp = Math.min(100, c.hp + DAMAGE.mend * dt);
    }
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
