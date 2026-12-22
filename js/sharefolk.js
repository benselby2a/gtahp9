// Who looks after which people and animals, on the same lines as the traffic: only the owner
// hands one on, the nearest player adopts it if the owner goes quiet, and a counter settles
// any argument.
import { FOLK, GOOSE, IDLE } from './townsfolk.js';
import { HANDOVER } from './sharetraffic.js';

const MARGIN = 15;
const newer = (a, b) => ((a - b) & 255) > 0 && ((a - b) & 255) < 128;

export function shareFolk(game) {
  const folk = game.folk;
  let out = [], checked = 0;

  const record = w => ({
    slot: w.slot, owner: w.owner, epoch: w.epoch, gone: w.off, loose: !!w.loose, shove: w.shove > 0, dir: w.dir || 1,
    seed: w.seed || 0, dog: w.dog || 0, x: w.x || 0, y: w.y || 0, a: w.a || 0, state: w.state || IDLE, path: w.path || 0, s: w.s || 0,
    set: w.sayT > 0 ? w.set : 0, line: w.line || 0, part: w.part || 0, target: w.target || 0,
    dx: w.pet ? w.pet.x - w.x : 0, dy: w.pet ? w.pet.y - w.y : 0,
  });

  function mine(w, me) {
    w.owner = me; w.remote = false; w.stuck = 0;
    w.timer = w.downT = 6;
    if (w.sayT > 0) w.sayT = FOLK.say;
    if (!w.loose && folk.ground.paths[w.path]) w.s = folk.ground.nearest(w.path, w.x, w.y);
  }

  /** From another player. */
  function hear(list, from, me, now) {
    for (const r of list) {
      const w = folk.list[r.slot];
      if (!w || (r.slot !== GOOSE && !folk.ground.paths[r.path])) continue;
      if (!w.off && !(newer(r.epoch, w.epoch) || (r.epoch === w.epoch && (from === w.owner || r.owner < w.owner)))) continue;
      if (r.gone) { if (!w.off) folk.remove(w); w.epoch = r.epoch; continue; }
      if (w.off || w.seed !== r.seed || w.dog !== r.dog) folk.fill(w, { ...r });
      if (r.set && (w.set !== r.set || w.line !== r.line || !(w.sayT > 0))) folk.decks.mark(r.set, r.line);
      Object.assign(w, { epoch: r.epoch, owner: r.owner, loose: r.loose, dir: r.dir, state: r.state, path: r.path, s: r.s,
        set: r.set, line: r.line, part: r.part, sayT: r.set ? 1 : 0, hurt: 0, target: r.target, shove: r.shove ? 0.3 : 0, remote: true, heard: now,
        to: { x: r.x, y: r.y, a: r.a, dx: r.dx, dy: r.dy } });
      if (r.owner === me) mine(w, me);
    }
  }

  const distance = (w, p) => Math.hypot(w.x - p.x, w.y - p.y);

  function hand(me, others, self) {
    for (const w of folk.list) {
      if (w.off || w.remote) continue;
      let best = null, bestD = Math.min(FOLK.near, distance(w, self) - MARGIN);
      for (const p of others) if (distance(w, p.person) < bestD) { best = p; bestD = distance(w, p.person); }
      if (!best) continue;
      w.owner = best.id; w.epoch = (w.epoch + 1) & 255; w.remote = true; w.heard = null;
      w.to = null;
      out.push(record(w));
    }
  }

  /** Call every step. */
  function update(me, peers, now) {
    const self = game.car || game.person;
    for (const w of folk.list) {
      if (w.off || !w.remote) continue;
      w.heard ??= now;
      // ease towards where they were last heard of
      w.px = w.x; w.py = w.y; w.pa = w.a;
      if (w.to) {
        const k = 0.2;
        w.x += (w.to.x - w.x) * k; w.y += (w.to.y - w.y) * k; w.a = w.to.a;
        if (w.pet && w.loose) {
          const d = w.pet;
          d.px = d.x; d.py = d.y;
          d.x += (w.x + w.to.dx - d.x) * k; d.y += (w.y + w.to.dy - d.y) * k;
          d.speed = Math.hypot(d.x - d.px, d.y - d.py) * 60;
          if (d.speed > 0.3) d.a = Math.atan2(d.y - d.py, d.x - d.px);
        }
      }
      w.speed = Math.hypot(w.x - w.px, w.y - w.py) * 60;
      const gone = !peers.has(w.owner), quiet = now - w.heard;
      if (!gone && quiet < HANDOVER.quiet) continue;
      const d = distance(w, self);
      const nearest = [...peers.values()].every(q => !q.shown || q.id === w.owner || distance(w, q.person) > d || (distance(w, q.person) === d && q.id > me));
      if (nearest && d < FOLK.gone) { w.epoch = (w.epoch + 1) & 255; mine(w, me); }
      else if (quiet > HANDOVER.lost || (gone && d > FOLK.gone)) folk.remove(w);
    }
    if (peers.size && now - checked > HANDOVER.every) { checked = now; hand(me, [...peers.values()].filter(p => p.shown), self); }
  }

  return {
    hear,
    update,
    records(me) {
      const list = out;
      out = [];
      for (const w of folk.list) {
        if (w.gone) { w.gone = false; if (w.off) list.push({ ...record(w), owner: me }); }
        if (!w.off && !w.remote) { w.owner = me; list.push(record(w)); }
      }
      return list;
    },
    /** Joining somebody else's town: their villagers are the real ones. */
    reset() {
      for (const w of folk.list) { if (!w.off) folk.remove(w); w.epoch = 0; w.gone = false; }
      out = [];
    },
    keep() { for (const w of folk.list) if (!w.off) mine(w, 1); out = []; },
  };
}
