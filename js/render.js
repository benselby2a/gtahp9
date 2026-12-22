// The scene and the camera: looks straight down, zooms out with speed, and draws what moves.
import * as THREE from '../lib/three.module.min.js';
import { buildTown, underDeck, DECK_Y } from './town.js';
import { COLOURS } from './ground.js';
import { setBroken } from './plants.js';
import { carModel, animateCar } from './cars.js';
import { personModel, walk, dropPerson } from './figures.js';
import { marker, signModel, debris } from './art.js';
import { signSpots } from './buildings.js';
import { shopSign } from './shopsigns.js';
import { createScenery } from './scenery.js';
import { createXmas, festive } from './xmas.js';
import { speedOf } from './vehicles.js';
import { createTrafficView } from './trafficview.js';
import { createStreet } from './streetview.js';
import { createTrainView } from './trainview.js';
import { createNight } from './night.js';
import { createBubbles } from './bubbles.js';
import { createSkids } from './skids.js';
import { createEffects } from './fxview.js';
import { createFolkView } from './folkview.js';
import { createTroubleView } from './troubleview.js';
import { createStoryView } from './storyview.js';
import { createRouteLine } from './routeline.js';
import { CHARACTERS } from './characters.js';
import { holdWeapon } from './weaponmodels.js';
import { WEAPON } from './weapons.js';
import { rng, SEED, lerp, wrap, clamp, inPoly } from './util.js';
import { roadAt, buildingAt, MAIN } from './world.js';
import { settings } from './settings.js';
import { BUSINESSES, MADE_UP, SIGNS, ROAD_CLOSED, SHOUTS, ARGUE, JACKED, YIELD } from './text.js';

const FOV = 40, TAN = Math.tan(FOV * Math.PI / 360);
// how the camera rides behind a car: leant back from straight down, with the car low on screen
// span: metres across at a standstill; widen: extra for each m/s
const CHASE = { tilt: 0.88, low: 0.33, lead: 0.2, span: 19, widen: 0.6 };
const SIGN_NEAR = 95, SIGN_FAR = 140;
export const LEVELS = [
  { ratio: 2, shadows: true, windows: true, trees: 1, detail: 2, wheels: true, traffic: 20, folk: 25 },
  { ratio: 1.5, shadows: true, windows: true, trees: 1, detail: 2, wheels: true, traffic: 20, folk: 25 },
  { ratio: 1.25, shadows: true, windows: true, trees: 0.6, detail: 1, wheels: true, traffic: 16, folk: 20 },
  { ratio: 1, shadows: false, windows: false, trees: 0.4, detail: 0, wheels: false, traffic: 12, folk: 14 },
];

const CAR_SEEN = 150;      // metres: well beyond the edges of the picture at any zoom

export function createRenderer(canvas, game) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLOURS.grass);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 800);
  camera.rotation.order = 'YXZ';      // turn first, then look straight down
  camera.rotation.x = -Math.PI / 2;
  const town = buildTown(game.world);
  scene.add(town.group);

  const cars = game.cars.map(c => { const m = carModel(c.type, c.spec, c.colour); scene.add(m); return m; });
  let person = personModel(), playing = 0;
  const ring = marker(), bits = debris(scene);
  scene.add(person, ring);
  const signs = makeSigns(game.world);
  const traffic = createTrafficView(scene, game), street = createStreet(scene, town, game), drawTrains = createTrainView(scene, game);
  const folk = createFolkView(scene, game), trouble = createTroubleView(scene, game), story = createStoryView(scene, game);
  const routeLine = createRouteLine(scene, game);
  const skids = createSkids(scene), fx = createEffects(scene, game);
  const scenery = createScenery(scene, game), xmas = festive(new Date()) ? createXmas(scene, game) : null;
  const night = createNight(scene, camera, town, game), bubbles = createBubbles(document.getElementById('bubbles'), camera);
  const view = { span: 40, x: game.person.x, y: game.person.y, shake: 0, level: 0, yaw: 0, tilt: 0 };

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[view.level].ratio));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  function setQuality(level) {
    view.level = level;
    const q = LEVELS[level];
    for (const m of town.shadows) m.visible = q.shadows;
    for (const m of town.windows) m.visible = q.windows;
    for (const m of town.trees) m.count = Math.ceil(m.instanceMatrix.count * q.trees);
    town.detail.setLevel(q.detail);
    game.want = q.traffic;
    game.wantFolk = q.folk;
    resize();
  }

  function updateSigns(x, y) {
    let made = 0;
    for (const s of signs) {
      const d = Math.hypot(s.x - x, s.y - y);
      if (!s.mesh && d < SIGN_NEAR && made < 2) {
        made++;
        if (s.wall) {
          s.shop = shopSign(s.text, s.wall, s.h);
          s.mesh = s.shop.mesh;
        } else {
          s.mesh = signModel(s.text, s.width, s.style);
          s.mesh.position.set(s.x, s.h, s.y);
        }
        scene.add(s.mesh);
      } else if (s.mesh && d > SIGN_FAR) {
        scene.remove(s.mesh);
        if (s.shop) s.shop.dispose();
        else { s.mesh.material.map.dispose(); s.mesh.material.dispose(); s.mesh.geometry.dispose(); }
        s.mesh = s.shop = null;
      }
      // boards on verges turn to be read; fascias stay fixed to their buildings
      if (s.mesh && !s.shop) s.mesh.rotation.z = view.yaw;
    }
  }

  /** blend: how far we are between the last two fixed steps. */
  function draw(blend, dt) {
    const place = (m, o) => {
      m.position.set(lerp(o.px, o.x, blend), o.lv ? DECK_Y + 0.05 : 0, lerp(o.py, o.y, blend));
      m.rotation.y = -(o.pa + wrap(o.a - o.pa) * blend);
    };
    game.cars.forEach((c, i) => {
      // nothing to do for one that is nowhere near the picture
      cars[i].visible = !c.off && Math.abs(c.x - view.x) < CAR_SEEN && Math.abs(c.y - view.y) < CAR_SEEN;
      if (!cars[i].visible) return;
      place(cars[i], c);
      animateCar(cars[i], c, dt, LEVELS[view.level].wheels);
    });
    // whoever you have chosen to be
    const who = game.story.save.who;
    if (who !== playing) {
      playing = who;
      scene.remove(person);
      dropPerson(person);
      person = personModel(CHARACTERS[who].look);
      scene.add(person);
    }
    const car = game.car, p = game.person;
    person.visible = !car;
    place(person, p);
    // a giant in the model village
    person.scale.setScalar(game.story.step?.giant && !car && Math.hypot(p.x - game.world.map.pois.bekonscot.x, p.y - game.world.map.pois.bekonscot.y) < 90 ? 3.2 : 1.25);
    // the swing of the bat
    const { swing, choice } = game.trouble.weapons.state;
    holdWeapon(person, choice);
    if (!car) walk(person, p.stride, Math.hypot(p.vx, p.vy));
    // held out in front, where it can be seen
    if (!car && choice !== WEAPON.fist) person.userData.arms[1].rotation.z = 0.9;
    const punching = !car && swing > 0 && choice === WEAPON.fist;
    person.userData.arms[1].scale.y = punching ? 1.4 : 1;
    // a punch goes straight out; anything held comes down from overhead
    if (!car && swing > 0) person.userData.arms[1].rotation.z = punching ? Math.PI / 2 : 0.4 + swing * 9;
    const me = car || p;
    const x = lerp(me.px, me.x, blend), y = lerp(me.py, me.y, blend);
    ring.position.set(x, (me.lv ? DECK_Y : 0) + 0.1, y);
    ring.scale.setScalar(car ? car.spec.len * 0.55 : 1);
    // the ring also finds your car under a tree, or behind a house between it and the camera
    ring.visible = !car || hidden(x, y);

    const speed = car ? speedOf(car) : 0, portrait = camera.aspect < 1;
    // reduced motion: north stays up, and no leaning, shaking or zooming with speed
    const still = settings.still;
    const span = car ? CHASE.span + (still ? 12 : Math.min(speed, 40) * CHASE.widen) : 22;
    view.span += (span * (portrait ? 1.05 : 1.12) - view.span) * Math.min(1, dt * 1.6);
    const height = view.span / (2 * TAN * Math.min(1, camera.aspect));
    const lead = still ? 0 : CHASE.lead, k = Math.min(1, dt * 4);
    view.lx = lerp(view.lx || 0, car ? car.vx * lead : 0, k);
    view.ly = lerp(view.ly || 0, car ? car.vy * lead : 0, k);
    view.shake = still ? 0 : view.shake * Math.exp(-dt * 6);
    view.x = x + view.lx; view.y = y + view.ly;
    // in a car the town turns so that you always drive up the screen; on foot north is up
    const heading = car && !still ? car.pa + wrap(car.a - car.pa) * blend : -Math.PI / 2;
    view.yaw = wrap(view.yaw + wrap(Math.atan2(-Math.cos(heading), -Math.sin(heading)) - view.yaw) * Math.min(1, dt * 7));
    camera.rotation.y = view.yaw;
    // behind the wheel the camera leans back to look up the road; on foot it looks straight down
    view.tilt += ((car && !still ? CHASE.tilt : 0) - view.tilt) * Math.min(1, dt * 3);
    camera.rotation.x = view.tilt - Math.PI / 2;
    // aim ahead of a car so that it sits low on screen; keep the walker above the thumbs
    const below = 2 * height * TAN * (car ? (still ? 0 : -CHASE.low) : portrait ? 0.11 : 0);
    const back = below + height * Math.sin(view.tilt);
    camera.position.set(view.x + Math.sin(view.yaw) * back + (Math.random() - 0.5) * view.shake, height * Math.cos(view.tilt),
      view.y + Math.cos(view.yaw) * back + (Math.random() - 0.5) * view.shake);

    for (const d of town.decks) {
      const under = !me.lv && underDeck(d, x, y);
      d.mesh.material.opacity = lerp(d.mesh.material.opacity, under ? 0.35 : 1, Math.min(1, dt * 8));
    }
    updateSigns(view.x, view.y);
    town.detail.update(view.x, view.y);
    bits.update(dt);
    traffic.draw(blend, dt, view, LEVELS[view.level].wheels);
    street.update(dt);
    drawTrains();
    folk.draw(blend, dt, view);
    trouble.draw(blend, dt, view);
    story.draw(dt, view);
    skids.update(game.all, view, dt, LEVELS[view.level].wheels);
    fx.draw(dt, view);
    const driven = traffic.driven();
    game.cars.forEach((c, i) => { if (c.driver && !c.off && !c.spec.toy) driven.push([cars[i], c]); });
    night.update(driven);
    scenery.update(view, dt, LEVELS[view.level].detail, night.darkness);
    xmas?.update(night.darkness);
    camera.updateMatrixWorld();
    bubbles([...speakers(), ...folk.speakers(), ...trouble.speakers(), ...story.speakers()], me);
    // hidden things need no positions working out: with all the pools, that is most of the scene
    for (const o of scene.children) o.matrixWorldAutoUpdate = o.visible;
    renderer.render(scene, camera);
  }

  function speakers() {
    const out = [];
    for (const c of game.traffic.cars) {
      if (c.off) continue;
      if (c.ai.yielding > 0 && c.slot % 3 === 0) out.push({ id: 'y' + c.slot, text: YIELD[c.slot % YIELD.length], x: c.x, y: (c.lv ? DECK_Y : 0) + 1.6, z: c.y, r: c.spec.len / 2 });
      if (c.ai.mood < 2) continue;
      const lines = c.ai.mood === 3 ? ARGUE : SHOUTS, on = c.ai.mood === 3 && traffic.driverAt(c);
      // over the driver once they are out, otherwise over the car
      out.push({ id: 'c' + c.slot, text: lines[c.ai.line % lines.length], x: on ? on.x : c.x, y: (c.lv ? DECK_Y : 0) + (on ? 2.2 : 1.6), z: on ? on.z : c.y,
        r: on ? 1 : c.spec.len / 2 });
    }
    for (const t of traffic.thrown()) out.push({ id: 't' + t.line, text: JACKED[t.line % JACKED.length], x: t.x, y: t.y + 2.2, z: t.z, r: 1 });
    return out;
  }

  const groves = new Map(), GROVE = 32;
  for (const t of game.world.trees) {
    const k = `${Math.floor(t.x / GROVE)},${Math.floor(t.y / GROVE)}`;
    (groves.get(k) || groves.set(k, []).get(k)).push(t);
  }
  function underTree(x, y) {
    const i = Math.floor(x / GROVE), j = Math.floor(y / GROVE);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      if (groves.get(`${a},${b}`)?.some(t => Math.abs(t.x - x) < t.crown && Math.abs(t.y - y) < t.crown)) return true;
    }
    return false;
  }

  function hidden(x, y) {
    if (underTree(x, y)) return true;
    const slope = Math.tan(view.tilt);
    for (let d = 3; d <= 15; d += 3) {
      const b = buildingAt(game.world, x + Math.sin(view.yaw) * d, y + Math.cos(view.yaw) * d);
      if (b && b.h * slope > d) return true;
    }
    return false;
  }

  const onView = o => Math.hypot(o.x - view.x, o.y - view.y) < 40;
  function effect(e) {
    const mine = e.car && e.car === game.car;
    if (e.type === 'splash' && onView(e)) { fx.splash(e); if (mine) fx.shout('splash', e.x, e.y); }
    else if (e.type === 'crash' && e.speed > 6 && onView(e)) fx.shout('crash', e.x, e.y);
    else if (e.type === 'smash' && onView(e)) fx.shout('smash', e.x, e.y);
    else if (e.type === 'thwack' && onView(e)) fx.shout('thwack', e.x, e.y);
    else if (e.type === 'bang' && onView(e)) { fx.shout('bang', e.x, e.y); bits.burst(e.x, e.y, 0xff8a2a, 22, 0.5); bits.burst(e.x, e.y, 0x555058, 14, 0.6); view.shake = Math.max(view.shake, 1.8); }
    else if (e.type === 'hurt') view.shake = Math.max(view.shake, 0.4);
    if (e.type === 'smash') {
      setBroken(town, e.solid.id, true);
      if (e.solid.kind === 'prop') { street.knock(e.solid, e.vx, e.vy); bits.burst(e.x, e.y, 0xd8dbe0, 6, 0.2); }
      else bits.burst(e.x, e.y, e.solid.kind === 'fence' ? 0x9c7a52 : 0x47833d, 10);
      if (mine) view.shake = Math.max(view.shake, 0.5);
    } else if (e.type === 'alarm') traffic.alarm(e.car);
    else if (e.type === 'jacked') traffic.jacked(e.car);
    else if (e.type === 'spilled') bits.burst(e.x, e.y, 0xc29a62, 8, 0.3); else if (e.type === 'broken') setBroken(town, e.solid.id, true);
    else if (e.type === 'repair') setBroken(town, e.solid.id, false);
    else if (e.type === 'crash') {
      bits.burst(e.x, e.y, 0xffd84a, Math.min(14, Math.round(e.speed)), 0.22);
      if (mine || e.other === game.car) view.shake = Math.max(view.shake, clamp(e.speed * 0.09, 0, 2.2));
    }
  }

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), point = new THREE.Vector3();
  /** The spot on the ground under a point on the screen, or null. */
  function groundAt(sx, sy) {
    ray.setFromCamera(new THREE.Vector2(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2), camera);
    return ray.ray.intersectPlane(ground, point) ? { x: point.x, y: point.z } : null;
  }

  setQuality(0);
  return { renderer, scene, routeLine, draw, resize, setQuality, effect, view, groundAt, jolt: () => { view.shake = Math.max(view.shake, 0.35); } };
}

// ---------------------------------------------------------------- where the writing goes
const SIGN_ROOM = 6;      // metres clear of any building
const buildingClose = (world, x, y, r) => !!buildingAt(world, x, y)
  || [r / 2, r].some(d => Array.from({ length: 16 }, (_, k) => k / 16 * Math.PI * 2).some(a => buildingAt(world, x + Math.cos(a) * d, y + Math.sin(a) * d)));

function makeSigns(world) {
  const map = world.map, out = [], random = rng(SEED + 5);
  map.buildings.forEach((b, i) => {
    if (!b.s && !BUSINESSES.includes(b.n)) return;
    const [shop, type] = b.s || [], list = MADE_UP[type] || MADE_UP.other;
    const names = [shop || b.n || list[i % list.length], ...(b.m || []).map(m => m[0])];
    signSpots(world, b, names.length).forEach((wall, n) => out.push({ text: names[n], x: wall.x, y: wall.y, wall, h: b.h }));
  });
  map.closures.forEach(([x, y, a], i) => {
    out.push({ text: ROAD_CLOSED[i % ROAD_CLOSED.length], x: x - Math.cos(a) * 6, y: y - Math.sin(a) * 6, h: 2.2, width: 7, style: 'closed' });
  });
  // joke boards on verges: the first few near Vinny & Ted so you meet them early
  const roads = map.edges.filter(e => e.n && !e.l && (MAIN.has(e.t) || e.t === 'residential'));
  const nearby = roads.filter(e => Math.hypot(e.p[0], e.p[1]) < 250);
  const placed = [];
  for (let tries = 0; placed.length < 70 && tries < 3000; tries++) {
    const from = placed.length < 6 && nearby.length ? nearby : roads;
    const e = from[Math.floor(random() * from.length)];
    const i = 2 * Math.floor(random() * (e.p.length / 2 - 1));
    const [ax, ay, bx, by] = e.p.slice(i, i + 4), len = Math.hypot(bx - ax, by - ay);
    if (len < 8) continue;
    const side = random() < 0.5 ? 1 : -1, off = e.w / 2 + 3.4;
    const x = (ax + bx) / 2 - (by - ay) / len * side * off, y = (ay + by) / 2 + (bx - ax) / len * side * off;
    // the whole board must be in the open, with room for a wall to lean over it in the view
    if (buildingClose(world, x, y, SIGN_ROOM) || roadAt(world, x, y, 0, 1.5) || !inPoly(world.bound, x, y)) continue;
    if (placed.some(q => Math.hypot(q.x - x, q.y - y) < 90)) continue;
    placed.push({ text: SIGNS[placed.length % SIGNS.length], x, y, h: 1.4, width: 6, style: 'road' });
  }
  return out.concat(placed);
}
