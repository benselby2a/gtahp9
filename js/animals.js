// Dogs, cats and Gerald. None of them can be run over: whatever comes, they are elsewhere.
// No drawing here.
import { rng, SEED, clamp } from './util.js';
import { roadAt, buildingAt } from './world.js';
import { walled } from './pavements.js';

const chance = rng(SEED + 12);
export const ANIMALS = {
  lead: 1.6,
  dog: { speed: 4.5, chase: 6, scent: 35, bark: 9 },
  goose: { home: [0, 10], range: 110, sees: 16, walk: 0.9, chase: 3.2, patience: 9, rest: 14, scent: 55 },
  cats: 70,
};

const CELL = 32, NONE = [];
/** The cars by where they are, so that nobody has to look at every one in town: near(x, y) gives those within 32 metres and a few more. */
export function carsNear(cars) {
  const cells = new Map(), key = (x, y) => Math.floor(x / CELL) * 4096 + Math.floor(y / CELL);
  for (const c of cars) {
    const k = key(c.x, c.y), list = cells.get(k);
    if (list) list.push(c); else cells.set(k, [c]);
  }
  return (x, y) => {
    let out = NONE;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) {
      const list = cells.get(key(x + i * CELL, y + j * CELL));
      if (list) out = out === NONE ? list : out.concat(list);
    }
    return out;
  };
}

/** Is a car bearing down on this spot? Returns the way to leap, or null. */
export function danger(x, y, cars, margin = 0.8) {
  for (const c of cars) {
    if (c.off || c.lv !== 0 || Math.abs(c.x - x) > 30 || Math.abs(c.y - y) > 30) continue;
    const speed = Math.hypot(c.vx, c.vy);
    const cos = Math.cos(c.a), sin = Math.sin(c.a), dx = x - c.x, dy = y - c.y;
    const f = dx * cos + dy * sin, s = -dx * sin + dy * cos, l = c.spec.len / 2, w = c.spec.wid / 2;
    // already on top of us, or about to be
    const under = Math.abs(f) < l + 0.4 && Math.abs(s) < w + 0.4;
    let coming = false;
    if (speed > 2.5) {
      const along = (dx * c.vx + dy * c.vy) / speed, across = Math.abs(dx * c.vy - dy * c.vx) / speed;
      coming = along > 0 && along < speed * 0.7 + l + 1 && across < w + margin;
    }
    if (!under && !coming) continue;
    const ux = speed > 0.5 ? c.vx / speed : cos, uy = speed > 0.5 ? c.vy / speed : sin;
    const way = Math.sign(ux * dy - uy * dx) || 1;
    return { x: -uy * way, y: ux * way, car: c, under };
  }
  return null;
}

/** Moves something out from under every car at once: the last line of defence. */
export function clearOfCars(o, cars, r = 0.3) {
  for (let pass = 0; pass < 2; pass++) {
    for (const c of cars) {
      if (c.off || c.lv !== 0 || Math.abs(c.x - o.x) > 8 || Math.abs(c.y - o.y) > 8) continue;
      const cos = Math.cos(c.a), sin = Math.sin(c.a), l = c.spec.len / 2 + r, w = c.spec.wid / 2 + r;
      const f = (o.x - c.x) * cos + (o.y - c.y) * sin, s = -(o.x - c.x) * sin + (o.y - c.y) * cos;
      if (Math.abs(f) >= l || Math.abs(s) >= w) continue;
      const out = (Math.sign(s) || 1) * (w - Math.abs(s));
      o.x -= sin * out; o.y += cos * out;
    }
  }
}

const towards = (o, x, y, speed, dt) => {
  const dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy);
  if (d < 0.05) return 0;
  const step = Math.min(d, speed * dt);
  o.x += dx / d * step; o.y += dy / d * step;
  o.a = Math.atan2(dy, dx);
  return step / dt;
};

/** The nearest dropped food of these kinds. */
function food(loose, x, y, kinds, far) {
  let best = null, bestD = far;
  for (const f of loose.list) {
    if (!kinds.includes(f.type) || f.lv) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}
const eat = (loose, f) => { const i = loose.list.indexOf(f); if (i >= 0) loose.list.splice(i, 1); };

/**
 * One dog. owner is the walker it belongs to; loose dogs roam, others stay on the lead.
 * Each device does this for itself for dogs on leads, which follow their owner.
 */
export function stepDog(world, owner, cars, loose, dt, events) {
  const d = owner.pet, T = ANIMALS.dog;
  d.px = d.x; d.py = d.y; d.bark -= dt;
  let speed = 0;
  const flee = danger(d.x, d.y, cars, 1);
  if (flee) d.leap = { x: flee.x * 8, y: flee.y * 8, t: 0.3 };
  // something to bark at
  const car = cars.find(c => !c.off && c.lv === 0 && Math.abs(c.x - d.x) < T.bark && Math.abs(c.y - d.y) < T.bark && Math.hypot(c.vx, c.vy) > 3);
  if (car && d.bark <= 0) { d.bark = 2.5; events.push({ type: 'bark', x: d.x, y: d.y }); }
  const snack = food(loose, d.x, d.y, ['roll'], T.scent);

  if (d.leap) {
    d.x += d.leap.x * dt; d.y += d.leap.y * dt;
    if ((d.leap.t -= dt) <= 0) d.leap = null;
    speed = 8;
  } else if (owner.loose) {
    if (snack) { speed = towards(d, snack.x, snack.y, T.chase, dt); if (Math.hypot(snack.x - d.x, snack.y - d.y) < 0.5) eat(loose, snack); }
    else if (car) speed = towards(d, car.x, car.y, T.chase, dt);
    else {
      d.wander -= dt;
      if (d.wander <= 0) { d.wander = 1.5 + chance() * 2; d.tx = owner.x + (chance() - 0.5) * 16; d.ty = owner.y + (chance() - 0.5) * 16; }
      speed = towards(d, d.tx, d.ty, T.speed, dt);
    }
  } else {
    // at heel, unless there is something better at the end of the lead
    const cos = Math.cos(owner.a), sin = Math.sin(owner.a);
    let tx = owner.x - cos * 0.5 - sin * 0.8, ty = owner.y - sin * 0.5 + cos * 0.8;
    const lure = snack || car;
    if (lure) {
      const dx = lure.x - owner.x, dy = lure.y - owner.y, far = Math.hypot(dx, dy) || 1;
      tx = owner.x + dx / far * Math.min(far, ANIMALS.lead); ty = owner.y + dy / far * Math.min(far, ANIMALS.lead);
      if (snack && Math.hypot(snack.x - d.x, snack.y - d.y) < 0.5) eat(loose, snack);
    }
    speed = towards(d, tx, ty, T.speed, dt);
  }
  for (const s of d.leap ? [] : world.solids.near(d.x, d.y, 0.3)) {
    if (s.r !== undefined || s.kind !== 'wall' || !s.oneSided) continue;
    const out = (d.x - s.ax) * s.nx + (d.y - s.ay) * s.ny, along = ((d.x - s.ax) * (s.bx - s.ax) + (d.y - s.ay) * (s.by - s.ay)) / (s.len * s.len);
    if (out < 0.25 && out > -1 && along > 0 && along < 1) { d.x += s.nx * (0.25 - out); d.y += s.ny * (0.25 - out); }
  }
  // a leap is only as long as the lead
  if (!owner.loose) tether(world, owner);
  clearOfCars(d, cars);
  d.speed = speed;
}

/** A lead is never longer than it is, and never goes over a road or through anything. */
export function tether(world, owner) {
  const d = owner.pet, dx = d.x - owner.x, dy = d.y - owner.y, far = Math.hypot(dx, dy);
  if (far > ANIMALS.lead) { d.x = owner.x + dx / far * ANIMALS.lead; d.y = owner.y + dy / far * ANIMALS.lead; }
  const bad = (x, y) => buildingAt(world, x, y) || (!roadAt(world, owner.x, owner.y) && roadAt(world, x, y));
  if (bad(d.x, d.y) || bad((d.x + owner.x) / 2, (d.y + owner.y) / 2) || walled(world, owner.x, owner.y, d.x, d.y)) { d.x = owner.x; d.y = owner.y; }
}

/** Gerald. g is a walker of his own; players are those on foot and in cars alike. */
export function stepGoose(world, g, players, cars, loose, dt, events, speak) {
  const G = ANIMALS.goose;
  g.rest -= dt; g.hiss -= dt;
  const flee = danger(g.x, g.y, cars, 1.2);
  if (flee) { g.leap = { x: flee.x * 7, y: flee.y * 7, t: 0.35 }; if (g.hiss <= 0) { g.hiss = 3; speak(g); } }
  let speed = 0;
  const chips = food(loose, g.x, g.y, ['fish', 'chips'], G.scent);
  const home = Math.hypot(g.x - G.home[0], g.y - G.home[1]);
  const prey = g.rest <= 0 && players.filter(p => p.foot && !p.lv && Math.hypot(p.x - g.x, p.y - g.y) < G.sees).sort((a, b) => Math.hypot(a.x - g.x, a.y - g.y) - Math.hypot(b.x - g.x, b.y - g.y))[0];
  if (g.leap) {
    g.x += g.leap.x * dt; g.y += g.leap.y * dt;
    if ((g.leap.t -= dt) <= 0) g.leap = null;
    speed = 7;
  } else if (chips) {
    speed = towards(g, chips.x, chips.y, G.chase, dt);
    if (Math.hypot(chips.x - g.x, chips.y - g.y) < 0.6) { eat(loose, chips); speak(g); }
  } else if (prey && home < G.range) {
    g.chased += dt;
    g.target = prey.id;
    if (Math.hypot(prey.x - g.x, prey.y - g.y) > 0.9) speed = towards(g, prey.x, prey.y, G.chase, dt);
    else { g.rest = G.rest; g.shove = 0.4; speak(g); }
    if (g.hiss <= 0) { g.hiss = 2.5; speak(g); }
    if (g.chased > G.patience) { g.rest = G.rest; g.chased = 0; }
  } else {
    g.chased = 0;
    g.wander -= dt;
    if (g.wander <= 0) {
      g.wander = 4 + chance() * 6;
      const far = home > G.range * 0.6;
      g.tx = far ? G.home[0] : g.x + (chance() - 0.5) * 14; g.ty = far ? G.home[1] : g.y + (chance() - 0.5) * 14;
    }
    speed = towards(g, g.tx, g.ty, G.walk, dt);
  }
  g.speed = speed;
}

// ---------------------------------------------------------------- cats
// Where they sit comes from the seed, and their strolls from the clock, so nothing is sent.
export function createCats(world, parked, quiet) {
  const random = rng(SEED + 11), cats = [];
  const bins = world.props.filter(p => p.type === 'bin' && !quiet(p.x, p.y));
  const walls = [...new Set([...world.solids.map.values()].flat())].filter(s => s.kind === 'wall' && s.lv === 0 && !s.oneSided && !quiet(s.ax, s.ay));
  const beds = parked.filter(c => (c.type === 'hatch' || c.type === 'suv') && !quiet(c.x, c.y));
  const houses = world.map.edges.filter(e => e.t === 'residential' && !e.l && !e.d);
  const pick = list => list[Math.floor(random() * list.length)];
  for (let i = 0; i < ANIMALS.cats; i++) {
    const cat = { x: 0, y: 0, h: 0, a: random() * 6.3, coat: Math.floor(random() * 4), leap: null, ox: 0, oy: 0, moving: false };
    const roll = i % 7;
    if (roll < 2 && bins.length) { const b = pick(bins); Object.assign(cat, { kind: 'bin', bin: b, x: b.x, y: b.y, h: 0.95 }); }
    else if (roll === 2 && walls.length) { const w = pick(walls); Object.assign(cat, { kind: 'wall', x: (w.ax + w.bx) / 2, y: (w.ay + w.by) / 2, h: 1.1 }); }
    else if (roll < 5 && beds.length) { const c = pick(beds); Object.assign(cat, { kind: 'bonnet', car: c, x: c.x, y: c.y, h: 0.95, at: [c.x, c.y] }); }
    else {
      const e = pick(houses), k = 2 * Math.floor(random() * (e.p.length / 2 - 1));
      const [ax, ay, bx, by] = e.p.slice(k, k + 4), len = Math.hypot(bx - ax, by - ay) || 1;
      const nx = -(by - ay) / len * (e.w / 2 + 1.4), ny = (bx - ax) / len * (e.w / 2 + 1.4), mx = (ax + bx) / 2, my = (ay + by) / 2;
      if (quiet(mx, my)) continue;
      Object.assign(cat, { kind: 'stroll', from: [mx + nx, my + ny], to: [mx - nx, my - ny], every: 30 + random() * 40, offset: random() * 70, x: mx + nx, y: my + ny });
    }
    cats.push(cat);
  }

  function step(clock, all, broken, dt) {
    const near = carsNear(all);
    for (const c of cats) {
      let x = c.x, y = c.y;
      c.moving = false;
      if (c.kind === 'stroll') {
        const n = (clock + c.offset) / c.every, go = clamp((n % 1) * c.every / 6, 0, 1), flip = Math.floor(n) % 2;
        const [a, b] = flip ? [c.to, c.from] : [c.from, c.to];
        x = a[0] + (b[0] - a[0]) * go; y = a[1] + (b[1] - a[1]) * go;
        c.a = Math.atan2(b[1] - a[1], b[0] - a[0]);
        c.moving = go > 0 && go < 1;
      } else if (c.kind === 'bonnet') {
        const car = c.car, still = Math.hypot(car.vx, car.vy) < 2 && Math.hypot(car.x - c.at[0], car.y - c.at[1]) < 6;
        const cos = Math.cos(car.a), sin = Math.sin(car.a), f = car.spec.len * 0.33;
        if (still) { x = car.x + cos * f; y = car.y + sin * f; c.h = 0.95; c.a = car.a + 1.6; c.off = false; }
        else if (!c.off) { c.off = true; c.h = 0; x = c.at[0] - sin * 3; y = c.at[1] + cos * 3; }
      } else if (c.kind === 'bin' && broken.has(c.bin.id)) c.h = 0;
      else if (c.kind === 'bin') c.h = 0.95;
      const cars = near(x, y);
      // leap clear, then stroll back once it is quiet
      const flee = c.kind === 'bonnet' && !c.off ? null : danger(x + c.ox, y + c.oy, cars, 1);
      if (flee) c.leap = { x: flee.x * 8, y: flee.y * 8, t: 0.3 };
      if (c.leap) {
        c.ox += c.leap.x * dt; c.oy += c.leap.y * dt;
        if ((c.leap.t -= dt) <= 0) c.leap = null;
      } else { const k = Math.min(1, dt * 0.4); c.ox -= c.ox * k; c.oy -= c.oy * k; }
      const spot = { x: x + c.ox, y: y + c.oy };
      if (!(c.kind === 'bonnet' && !c.off)) clearOfCars(spot, cars, 0.25);
      c.ox = spot.x - x; c.oy = spot.y - y;
      c.x = x; c.y = y;
    }
  }

  return { cats, step };
}
