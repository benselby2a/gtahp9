// The camera: looking down from above, or riding behind you. Also the sky and the haze,
// which only the view from behind can see.
import { tall } from './screen.js';
import * as THREE from '../lib/three.module.min.js';
import { SKY } from './sunlight.js';
import { speedOf } from './vehicles.js';
import { buildingAt } from './world.js';
import { heightAt } from './deckheight.js';
import { rise, standAt } from './terrain.js';
import { COLOURS } from './ground.js';
import { settings } from './settings.js';
import { lerp, wrap } from './util.js';

const FOV = 40, TAN = Math.tan(FOV * Math.PI / 360);
// from above, how the camera leans behind a car: back from straight down, with the car low on screen
// span: metres across at a standstill; widen: extra for each m/s
const ABOVE = { tilt: 0.88, low: 0.33, lead: 0.2, span: 19, widen: 0.6 };
// from behind. back and up are for a car of no length; ahead is where it looks
const BEHIND = {
  car: { back: 5.6, up: 2.8, perLength: [0.75, 0.3], ahead: 7, look: 1.1, turn: 5 },
  foot: { back: 6.8, up: 4.2, perLength: [0, 0], ahead: 4, look: 1.7, turn: 2.4 },
  fov: { tall: 66, wide: 54 }, rush: 9,        // degrees, and extra at full tilt
  span: 15,                                    // name tags and the like are sized for this
  centre: 28,                                  // metres ahead of you that the detail is centred on
  under: 1.9,                                  // how high it goes beneath branches
  closest: 2.2, jut: 2.4,                      // nearest to you, and clear of any wall
};
/** How far you can see from behind, by detail level: [where the haze starts, where it ends]. */
const SIGHT = [[110, 300], [100, 270], [80, 210], [55, 150]];

// behind the menus: how far round and above each place, how fast (radians a second), and seconds at each and to fade
const TOUR = { out: 62, up: 30, look: 5, turn: 0.045, stay: 16, fade: 1.2, stops: ['church', 'station', 'saracens', 'waitrose', 'townhall', 'bekonscot'] };

export function createCamera(scene, game) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 800);
  camera.rotation.order = 'YXZ';      // turn first, then tilt
  camera.rotation.x = -Math.PI / 2;
  const view = { span: 40, x: game.person.x, y: game.person.y, shake: 0, level: 0, yaw: 0, tilt: 0, chase: false };
  const above = new THREE.Color(COLOURS.grass), haze = new THREE.Fog(SKY.low, 100, 300);
  const sky = createSky();
  scene.add(sky);
  let room = 9, rush = 0, stoop = 0;

  function swap(chase) {
    view.chase = chase;
    game.chase = chase;                 // so that nobody turns up in plain sight
    sky.visible = chase;
    scene.background = chase ? null : above;
    scene.fog = chase ? haze : null;
    lens();
    if (!chase) game.facing = null;
  }
  function lens() {
    const [from, to] = SIGHT[view.level];
    haze.near = from; haze.far = to;
    camera.near = view.chase ? 0.5 : 5;
    camera.far = view.chase ? to + 10 : 800;
    camera.fov = view.chase ? (camera.aspect < 1 ? BEHIND.fov.tall : BEHIND.fov.wide) + rush * BEHIND.rush : FOV;
    camera.updateProjectionMatrix();
  }

  function overhead(x, y, car, heading, dt) {
    const speed = car ? speedOf(car) : 0, portrait = camera.aspect < 1;
    // reduced motion: north stays up, and no leaning, shaking or zooming with speed
    const still = settings.still;
    const span = car ? ABOVE.span + (still ? 12 : Math.min(speed, 40) * ABOVE.widen) : 22;
    view.span += (span * (portrait ? 1.05 : 1.12) - view.span) * Math.min(1, dt * 1.6);
    const height = view.span / (2 * TAN * Math.min(1, camera.aspect));
    const lead = still ? 0 : ABOVE.lead, k = Math.min(1, dt * 4);
    view.lx = lerp(view.lx || 0, car ? car.vx * lead : 0, k);
    view.ly = lerp(view.ly || 0, car ? car.vy * lead : 0, k);
    view.x = x + view.lx; view.y = y + view.ly;
    // in a car the town turns so that you always drive up the screen; on foot north is up
    const face = car && !still ? heading : -Math.PI / 2;
    view.yaw = wrap(view.yaw + wrap(Math.atan2(-Math.cos(face), -Math.sin(face)) - view.yaw) * Math.min(1, dt * 7));
    camera.rotation.y = view.yaw;
    // behind the wheel the camera leans back to look up the road; on foot it looks straight down
    view.tilt += ((car && !still ? ABOVE.tilt : 0) - view.tilt) * Math.min(1, dt * 3);
    camera.rotation.x = view.tilt - Math.PI / 2;
    // aim ahead of a car so that it sits low on screen; keep the walker above the thumbs
    const below = 2 * height * TAN * (car ? (still ? 0 : -ABOVE.low) : portrait ? 0.11 : 0);
    const back = below + height * Math.sin(view.tilt);
    camera.position.set(view.x + Math.sin(view.yaw) * back + (Math.random() - 0.5) * view.shake, height * Math.cos(view.tilt),
      view.y + Math.cos(view.yaw) * back + (Math.random() - 0.5) * view.shake);
  }

  /** How far back there is room for the camera before it meets a building. */
  function clear(x, y, bx, by, far, from, up) {
    for (let d = 1; d < far + BEHIND.jut; d += 0.6) {
      // with room to spare for the awnings and signs that stick out
      for (const side of [0, 1.3, -1.3]) {
        const b = buildingAt(game.world, x + bx * d - by * side, y + by * d + bx * side);
        if (b && b.h + 0.4 > from + up * d / far) return Math.min(far, Math.max(BEHIND.closest, d - BEHIND.jut));
      }
    }
    return far;
  }

  /** Whether branches would come between the camera and you. */
  function leafy(x, y, bx, by, far) {
    for (const t of game.world.solids.near(x + bx * far * 0.6, y + by * far * 0.6, 6.5)) {
      if (t.kind !== 'tree' || t.crown < 1.7 || game.world.broken.has(t.id)) continue;
      const along = Math.max(0.5, Math.min(far + 0.5, (t.x - x) * bx + (t.y - y) * by));
      if (Math.hypot(x + bx * along - t.x, y + by * along - t.y) < t.crown * 0.95) return true;
    }
    return false;
  }

  function behind(x, y, me, car, heading, dt, fresh) {
    const s = car ? BEHIND.car : BEHIND.foot, len = car ? car.spec.len : 0;
    const off = wrap(Math.atan2(-Math.cos(heading), -Math.sin(heading)) - view.yaw);
    if (fresh) view.yaw = wrap(view.yaw + off);
    // in a car it swings round after you; on foot it drifts round, and walking towards it doesn't spin it
    else if (car) view.yaw = wrap(view.yaw + off * Math.min(1, dt * s.turn));
    else view.yaw = wrap(view.yaw + Math.sin(off) * Math.min(1, Math.hypot(me.vx, me.vy) / 3) * dt * s.turn);
    const fx = -Math.sin(view.yaw), fy = -Math.cos(view.yaw), ground = heightAt(x, y, me.lv);
    view.floor = fresh ? ground : lerp(view.floor || 0, ground, Math.min(1, dt * 8));
    const far = s.back + len * s.perLength[0], up = s.up + len * s.perLength[1];
    const space = clear(x, y, -fx, -fy, far, 1.2, up);
    room = fresh || space < room ? space : lerp(room, space, Math.min(1, dt * 2.5));
    // squeezed up against a wall, it looks down over your head instead
    const low = leafy(x, y, -fx, -fy, room) ? 1 : 0;
    stoop = fresh ? low : lerp(stoop, low, Math.min(1, dt * 3));
    const lift = lerp(up + (far - room) * 0.45, BEHIND.under, stoop), jog = () => (Math.random() - 0.5) * view.shake * 0.3;
    // it follows the road: down over the brow of a hill, and never into the bank behind
    const reach = room + s.ahead, behindYou = rise(x - fx * room, y - fy * room), before = rise(x + fx * s.ahead, y + fy * s.ahead);
    const stand = Math.max(lift - before * 0.7, behindYou + Math.min(lift, 1.4));
    camera.position.set(x - fx * room + jog(), view.floor + stand + jog(), y - fy * room + jog());
    camera.rotation.y = view.yaw;
    camera.rotation.x = -Math.atan2(stand - s.look - before, reach);
    const quick = settings.still ? 0 : car ? Math.min(1, speedOf(car) / 35) : Math.max(0, Math.hypot(me.vx, me.vy) - 4.2) * 0.17;
    const was = rush;
    rush = lerp(rush, quick, Math.min(1, dt * 2));
    if (Math.abs(rush - was) > 0.0005 || fresh) lens();
    view.span = BEHIND.span;
    view.tilt = Math.PI / 2 + camera.rotation.x;
    view.x = x + fx * BEHIND.centre; view.y = y + fy * BEHIND.centre;
    view.lx = view.ly = 0;
    game.facing = Math.atan2(fy, fx);
    sky.position.copy(camera.position);
  }

  let stop = 0, shown = 0, turned = 0, toured = false;
  const stopAt = n => game.world.map.pois[TOUR.stops[n % TOUR.stops.length]];
  /** Behind the menus: slowly round one place after another. ready: whether the next has been built yet. */
  function tour(dt, ready) {
    if (!view.chase) swap(true);
    if (!toured) shown = 0;
    toured = true;
    if (!settings.still) shown += dt;
    if (shown > TOUR.stay) { if (ready) { stop++; shown = 0; } else shown = TOUR.stay / 2 + (shown - TOUR.stay); }
    const { x, y } = stopAt(stop), a = stop * 2.1 + (turned += settings.still ? 0 : dt * TOUR.turn);
    // it only fades away once there is somewhere to go
    view.fade = Math.min(1, settings.still ? 1 : shown / TOUR.fade, ready ? (TOUR.stay - shown) / TOUR.fade : 1);
    standAt(x, y);
    const cx = x + Math.cos(a) * TOUR.out, cy = y + Math.sin(a) * TOUR.out, up = Math.max(TOUR.up, rise(cx, cy) + TOUR.up / 2);
    camera.position.set(cx, up, cy);
    view.yaw = wrap(Math.atan2(cx - x, cy - y));
    camera.rotation.y = view.yaw;
    camera.rotation.x = -Math.atan2(up - TOUR.look, TOUR.out);
    view.tilt = Math.PI / 2 + camera.rotation.x;
    Object.assign(view, { x, y, span: BEHIND.span, shake: 0, lx: 0, ly: 0 });
    sky.position.copy(camera.position);
  }

  swap(false);
  return {
    camera, view, tour,
    /** The place after this one, to have it built in time. */
    get next() { return stopAt(stop + 1); },
    /** x, y: where you are drawn; heading: which way you are drawn facing. */
    update(x, y, me, car, heading, dt) {
      const chase = settings.view === 'chase', fresh = chase !== view.chase || toured;
      if (fresh) { swap(chase); if (!chase) { view.span = 24; if (toured) { view.tilt = 0; view.yaw = 0; } } }
      toured = false;
      view.fade = 1;
      standAt(x, y);
      view.shake = settings.still ? 0 : view.shake * Math.exp(-dt * 6);
      if (chase) behind(x, y, me, car, heading, dt, fresh || Math.hypot(x - (view.wasX ?? x), y - (view.wasY ?? y)) > 20);
      else overhead(x, y, car, heading, dt);
      view.wasX = x; view.wasY = y;
    },
    resize() { camera.aspect = innerWidth / tall(); lens(); },
    setLevel(level) { view.level = level; lens(); },
  };
}

/** A dome that is pale at the edge and blue overhead, with a few clouds painted on. */
function createSky() {
  const group = new THREE.Group(), plain = { fog: false, depthTest: false, depthWrite: false };
  const dome = new THREE.SphereGeometry(100, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), p = dome.attributes.position;
  const low = new THREE.Color(SKY.low), high = new THREE.Color(SKY.high), c = new THREE.Color(), col = [];
  for (let i = 0; i < p.count; i++) { c.copy(low).lerp(high, Math.min(1, Math.max(0, p.getY(i) / 62))); col.push(c.r, c.g, c.b); }
  dome.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const back = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, ...plain }));
  back.renderOrder = -100;
  back.material.defines = { FLAT: '' };
  group.add(back);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, ...plain }), grey = new THREE.MeshBasicMaterial({ color: 0xe3edf4, side: THREE.DoubleSide, ...plain });
  white.defines = grey.defines = { FLAT: '' };
  const puff = new THREE.CircleGeometry(1, 14);
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group(), a = i / 9 * Math.PI * 2 + (i % 3) * 0.2, up = 14 + (i * 7) % 19, size = 3 + (i * 5) % 4;
    for (const [mat, drop, order] of [[grey, -0.35, -99], [white, 0, -98]]) {
      for (const [x, y, r] of [[-1.5, 0, 0.7], [-0.6, 0.35, 1], [0.5, 0.2, 0.9], [1.5, -0.05, 0.6]]) {
        const m = new THREE.Mesh(puff, mat);
        m.position.set(x * size, (y + drop) * size * 0.6, 0);
        m.scale.set(r * size, r * size * 0.6, 1);
        m.renderOrder = order;
        cloud.add(m);
      }
    }
    cloud.position.set(Math.cos(a) * 90, up, Math.sin(a) * 90);
    cloud.lookAt(0, up * 0.5, 0);
    group.add(cloud);
  }
  return group;
}
