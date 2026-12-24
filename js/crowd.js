// People take up room: you can't walk through anybody on their feet. Stand still and passers-by
// go round you; lean on somebody and they shuffle aside, so nobody is ever trapped.
import { pushOut } from './people.js';
import { buildingAt } from './world.js';
import { errand } from './drivers.js';
import { GOOSE } from './townsfolk.js';
import { DOWN } from './reactions.js';

export const CROWD = {
  apart: 0.8,           // metres between the middles of two people
  most: 0.15,           // furthest anybody is moved in one step, so that nobody jumps
  round: 0.5,           // how much of that is sideways, between two of them
  give: 0.9,            // m/s that somebody being leaned on gives way at
};

/** Everybody on their feet near a spot: { o: who, or null if they stay put, x, y }. */
function standing(game, p) {
  const out = [], near = (x, y) => Math.abs(x - p.x) < 2 && Math.abs(y - p.y) < 2;
  const add = (x, y, o = null) => { if (near(x, y)) out.push({ x, y, o }); };
  if (p.lv === 0) {
    for (const w of game.folk.list) if (!w.off && w.state !== DOWN && !(w.rise > 0) && !w.leap) add(w.x, w.y, w.remote || w.slot === GOOSE ? null : w);
    for (const f of game.trouble.units.feet) if (f.kind !== 'dog' && !(f.down > 0)) add(f.x, f.y, f);
    for (const at of Object.values(game.story.places.haunts)) add(at.x, at.y);
    for (const c of game.traffic.cars) {
      const e = !c.off && c.lv === 0 && errand(c);      // out delivering, or having it out with somebody
      if (e) add(c.x + Math.cos(c.a) * e.f - Math.sin(c.a) * e.s, c.y + Math.sin(c.a) * e.f + Math.cos(c.a) * e.s);
    }
    const step = game.story.state?.step;
    if (step) for (const at of step.points ? game.story.targets() : [step.at]) {
      const prop = at && (at.prop || step.prop);
      if (prop === 'owner' || prop === 'suspect') add(at.x, at.y);
      else if (prop === 'fare') add(at.x + 2, at.y);
    }
  }
  for (const q of game.share?.peers.values() || []) {
    if (!q.shown || !q.foot) { continue; }
    if (!q.down && q.person.lv === p.lv) add(q.person.x, q.person.y);
    if (p.lv === 0) for (const f of q.feet || []) if (f.kind !== 'dog' && !(f.down > 0)) add(f.x, f.y);
  }
  return out;
}

/** Nobody stands inside anybody else: passers-by, those fighting or after you, police on foot and the cast. */
function spread(game) {
  const all = [];
  for (const w of game.folk.list) if (!w.off && w.state !== DOWN && !(w.rise > 0) && !w.leap && !w.fly) all.push({ o: w, fixed: w.remote || w.slot === GOOSE });
  for (const f of game.trouble.units.feet) if (f.kind !== 'dog' && !(f.down > 0)) all.push({ o: f });
  for (const at of Object.values(game.story.places.haunts)) all.push({ o: at, fixed: true });
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.fixed && b.fixed) continue;
      let dx = a.o.x - b.o.x, dy = a.o.y - b.o.y;
      if (Math.abs(dx) >= CROWD.apart || Math.abs(dy) >= CROWD.apart) continue;
      let d = Math.hypot(dx, dy);
      if (d >= CROWD.apart) continue;
      if (d < 0.01) { dx = Math.cos(i); dy = Math.sin(i); d = 1; }
      const nx = dx / d, ny = dy / d, deep = Math.min(CROWD.most, CROWD.apart - Math.hypot(a.o.x - b.o.x, a.o.y - b.o.y)) / (a.fixed || b.fixed ? 1 : 2);
      // each keeps to the same hand, so that two who meet head on go round each other
      for (const [w, way] of [[a, 1], [b, -1]]) {
        if (w.fixed) continue;
        w.o.x += (nx - ny * CROWD.round) * deep * way; w.o.y += (ny + nx * CROWD.round) * deep * way;
        pushOut(game.world, w.o, game.all);
      }
    }
  }
}

/** Call once everybody has moved. */
export function keepApart(game, dt) {
  spread(game);
  const p = game.person;
  if (game.car || game.ride) return;
  const was = { x: p.x, y: p.y };
  let moved = false;
  for (const { o, x, y } of standing(game, p)) {
    let dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
    if (d >= CROWD.apart) continue;
    if (d < 0.01) { dx = Math.cos(p.a + Math.PI); dy = Math.sin(p.a + Math.PI); d = 1; }
    const nx = dx / d, ny = dy / d, deep = Math.min(CROWD.most, CROWD.apart - Math.hypot(p.x - x, p.y - y)), into = -(p.vx * nx + p.vy * ny);
    const walking = Math.hypot(p.vx, p.vy) > 0.3;
    if (walking || !o) {
      p.x += nx * deep; p.y += ny * deep;
      moved = true;
      if (into > 0) { p.vx += nx * into; p.vy += ny * into; }
    }
    if (!o) continue;
    // they give way a little to somebody pushing, and slide round somebody who isn't
    const back = walking ? into > 0.3 ? CROWD.give * dt : 0 : deep;
    // round whichever side of you they are already on
    const aside = back * 0.7 * (Math.sin(o.a) * nx - Math.cos(o.a) * ny < 0 ? -1 : 1);
    if (!back) continue;
    o.x += -nx * back - ny * aside; o.y += -ny * back + nx * aside;
    pushOut(game.world, o, game.all);
  }
  if (!moved) return;
  pushOut(game.world, p, game.all);
  if (p.lv === 0 && buildingAt(game.world, p.x, p.y)) Object.assign(p, was);
}
