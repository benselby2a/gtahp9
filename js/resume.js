// Where you were when you left, and putting you back there next time. No page or storage here
// (save.js keeps it).
import { onRoadNear } from './pilot.js';
import { pushOut } from './people.js';
import { insideMap, buildingAt } from './world.js';
import { MISSIONS } from './storytext.js';
import { GIVER } from './missiondata.js';
import { DAY } from './daynight.js';

const tenth = v => Math.round(v * 10) / 10;

/** What to keep just now, or null in the middle of a race or cops and robbers. */
export function whereNow(game) {
  if (game.modes.on) return null;
  const me = game.car || game.person, mission = game.story.log().find(m => m.active);
  return { x: tenth(me.x), y: tenth(me.y), lv: me.lv || 0, driving: !!game.car, mission: mission?.id || null, clock: Math.round(game.clock % (DAY.seconds * 7)) };
}

/** How to open a game on your own: 'new' for the welcome, 'ask' if they left part way through the tutorial, or null for straight in. */
export const opening = (save, where) => save.taught || save.done ? null : where ? 'ask' : 'new';

/** A mission under way starts again beside whoever gave it; otherwise you are where you were. */
export function resume(game, where) {
  if (!where) return false;
  if (where.mission && GIVER[where.mission] && MISSIONS[where.mission] && game.story.retry(where.mission)) return true;
  const { x, y } = where, world = game.world;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !insideMap(world, x, y)) return false;
  const p = game.person;
  let at = { x, y, lv: where.lv === 1 || where.lv === -1 ? where.lv : 0 };
  if (buildingAt(world, x, y)) at = { ...onRoadNear(world, x, y), lv: 0 };
  // you left at the wheel: the car you started with is waiting at the kerb
  if (where.driving) {
    const road = onRoadNear(world, at.x, at.y), car = game.cars[0];
    Object.assign(car, { x: road.x, y: road.y, a: road.a, px: road.x, py: road.y, pa: road.a, vx: 0, vy: 0, w: 0, lv: 0, safe: { x: road.x, y: road.y, a: road.a } });
    at = { x: road.x - Math.sin(road.a) * 2.2, y: road.y + Math.cos(road.a) * 2.2, lv: 0 };
  }
  Object.assign(p, { x: at.x, y: at.y, px: at.x, py: at.y, lv: at.lv, vx: 0, vy: 0 });
  pushOut(world, p, game.all);
  return true;
}
