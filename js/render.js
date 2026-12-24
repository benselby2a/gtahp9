// The scene: draws whatever moves, and the signs. The camera is in camera.js.
import { tall } from './screen.js';
import * as THREE from '../lib/three.module.min.js';
import { buildTown, underDeck } from './town.js';
import { createCamera } from './camera.js';
import { heightAt, slopeAt } from './deckheight.js';
import { setBroken } from './plants.js';
import { wind } from './trees.js';
import { seasonFor } from './treekinds.js';
import { carModel, animateCar } from './cars.js';
import { personModel, dropPerson, lookFor } from './figures.js';
import { createGait } from './gait.js';
import { marker, debris } from './art.js';
import { createSigns } from './signs.js';
import { createScenery } from './scenery.js';
import { createXmas, festive } from './xmas.js';
import { createTrafficView } from './trafficview.js';
import { createStreet } from './streetview.js';
import { createTrainView } from './trainview.js';
import { createNight } from './night.js';
import { createBubbles } from './bubbles.js';
import { sortFor } from './voices.js';
import { createSkids } from './skids.js';
import { createEffects } from './fxview.js';
import { createFolkView } from './folkview.js';
import { createTroubleView } from './troubleview.js';
import { createLockView } from './lockview.js';
import { createStoryView } from './storyview.js';
import { createPartyView } from './partyview.js';
import { seatAt } from './passengers.js';
import { createRouteLine } from './routeline.js';
import { lookOf, lookKey } from './characters.js';
import { holdWeapon } from './weaponmodels.js';
import { createSun } from './sunlight.js';
import { hourAt, daytime } from './daynight.js';
import { TRAFFIC } from './traffic.js';
import { settings, watch } from './settings.js';
import { rise } from './terrain.js';
import { lerp, wrap, clamp } from './util.js';
import { buildingAt } from './world.js';
import { SHOUTS, ARGUE, JACKED, YIELD } from './text.js';

// sun: real shadows, rather than ones painted on the ground; rich: brick, tiles, grass and so on
// leaves: how near a tile of trees must be, in metres, to be drawn in full
export const LEVELS = [
  { sun: true, rich: true, leaves: 25, ratio: 2, shadows: true, windows: true, detail: 2, wheels: true, traffic: 20, folk: 25 },
  { sun: true, rich: true, leaves: 12, ratio: 1.5, shadows: true, windows: true, detail: 2, wheels: true, traffic: 20, folk: 25 },
  { sun: false, rich: true, leaves: 0, ratio: 1.25, shadows: true, windows: true, detail: 1, wheels: true, traffic: 16, folk: 20 },
  { sun: false, rich: false, leaves: -999, ratio: 1, shadows: false, windows: false, detail: 0, wheels: false, traffic: 12, folk: 14 },
];

const CAR_SEEN = 150;      // metres: well beyond the edges of the picture at any zoom

/** stage(name, { n, done }): says on the loading screen what comes next, and waits until that has been drawn. */
export async function createRenderer(canvas, game, stage) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const rig = createCamera(scene, game), { camera, view } = rig;
  const town = await buildTown(game.world, stage, game.start.person), sun = createSun(renderer, scene);
  scene.add(town.group);
  await stage('people', { n: game.cars.length });

  // made when first near: only so many in a frame, and well before they come into the picture
  const cars = [], NEW_CARS = 2;
  const modelOf = i => { const c = game.cars[i]; if (!cars[i]) scene.add(cars[i] = carModel(c.type, c.spec, c.colour)); return cars[i]; };
  let person = personModel(), playing = 0;
  const ring = marker(), bits = debris(scene);
  scene.add(person, ring);
  const signs = createSigns(scene, game.world);
  const traffic = createTrafficView(scene, game), street = createStreet(scene, town, game), drawTrains = createTrainView(scene, game);
  const folk = createFolkView(scene, game), trouble = createTroubleView(scene, game), locked = createLockView(scene, game), story = createStoryView(scene, game), party = createPartyView(scene, game);
  const routeLine = createRouteLine(scene, game);
  const skids = createSkids(scene), fx = createEffects(scene, game);
  const scenery = createScenery(scene, game), xmas = festive(new Date()) ? createXmas(scene, game) : null;
  const night = createNight(scene, camera, town, game), bubbles = createBubbles(document.getElementById('bubbles'), camera);

  const gait = createGait(game);
  watch(s => { if (town.trees.dress(seasonFor(s.season, new Date()))) sun.changed(); });

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[view.level].ratio));
    renderer.setSize(innerWidth, tall(), false);
    rig.resize();
  }

  let dressed = 0;      // how many tiles of windows and shadows have been told whether to show
  function dress() {
    const q = LEVELS[view.level];
    for (const m of town.shadows) m.visible = q.shadows && !q.sun;
    for (const m of town.windows) m.visible = q.windows;
    dressed = town.windows.length + town.shadows.length;
  }
  function setQuality(level) {
    rig.setLevel(level);
    const q = LEVELS[level];
    dress();
    sun.setLevel(q.sun, q.rich);
    town.detail.setLevel(q.detail);
    game.wantFolk = q.folk;
    resize();
  }

  /** blend: how far we are between the last two fixed steps. */
  let faded = 1;
  function draw(blend, dt) {
    const place = (m, o) => {
      const x = lerp(o.px, o.x, blend), y = lerp(o.py, o.y, blend), a = o.pa + wrap(o.a - o.pa) * blend;
      m.position.set(x, heightAt(x, y, o.lv), y);
      m.rotation.set(0, -a, slopeAt(x, y, a, o.lv));
    };
    let made = 0;
    game.cars.forEach((c, i) => {
      // nothing to do for one that is nowhere near the picture
      const seen = !c.off && Math.abs(c.x - view.x) < CAR_SEEN && Math.abs(c.y - view.y) < CAR_SEEN;
      if (cars[i]) cars[i].visible = seen;
      else if (seen && (c === game.car || c === game.ride || made++ < NEW_CARS)) modelOf(i);
      if (!seen || !cars[i]) return;
      place(cars[i], c);
      animateCar(cars[i], c, dt, LEVELS[view.level].wheels);
      gait.sway(cars[i], c, dt);
    });
    // whoever you have made
    const who = lookKey(game.story.save);
    if (who !== playing) {
      playing = who;
      scene.remove(person);
      dropPerson(person);
      person = personModel(lookOf(game.story.save));
      scene.add(person);
    }
    const lift = game.ride, car = game.car || lift, p = game.person;
    person.visible = !game.car;
    place(person, p);
    if (lift) {
      // up through the sunroof
      const x = lerp(lift.px, lift.x, blend), y = lerp(lift.py, lift.y, blend), at = seatAt(game, lift, game.share.id, x, y, lift.pa + wrap(lift.a - lift.pa) * blend);
      person.position.set(at.x, heightAt(x, y, lift.lv) + at.up, at.y);
      person.rotation.set(0, person.rotation.y, 0);
    }
    // a giant in the model village
    person.scale.setScalar(game.story.step?.giant && !car && Math.hypot(p.x - game.world.map.pois.bekonscot.x, p.y - game.world.map.pois.bekonscot.y) < 90 ? 3.2 : 1.25);
    holdWeapon(person, game.trouble.weapons.state.choice);
    if (!game.car) gait.you(person, lift ? { ...p, vx: 0, vy: 0 } : p, dt);
    const me = car || p;
    const x = lerp(me.px, me.x, blend), y = lerp(me.py, me.y, blend);
    ring.position.set(x, heightAt(x, y, me.lv) + 0.1, y);
    ring.scale.setScalar(car ? car.spec.len * 0.55 : 1);
    // the ring finds you under a tree, or behind a house between you and the camera
    ring.visible = !view.chase && hidden(x, y);

    if (view.touring) rig.tour(view.tick || 0, town.rising.prepare(rig.next.x, rig.next.y));
    else rig.update(x, y, me, car, me.pa + wrap(me.a - me.pa) * blend, dt);
    if (faded !== view.fade) canvas.style.opacity = faded = view.fade;

    wind.value.set(settings.still ? 0 : wind.value.x + dt, settings.still ? 0 : 1);
    if (town.trees.near(view.touring ? view.x : x, view.touring ? view.y : y, LEVELS[view.level].leaves, view.chase)) sun.changed();
    for (const d of town.decks) {
      const under = !view.chase && !me.lv && underDeck(d, x, y);
      d.mesh.material.opacity = lerp(d.mesh.material.opacity, under ? 0.35 : 1, Math.min(1, dt * 8));
    }
    signs(view);
    town.detail.update(view.x, view.y);
    if (view.touring ? town.rising.grown : town.rising.update(view.x, view.y, view.idle)) sun.changed();
    if (town.windows.length + town.shadows.length > dressed) dress();
    bits.update(dt);
    traffic.draw(blend, dt, view, LEVELS[view.level].wheels);
    street.update(dt);
    drawTrains();
    folk.draw(blend, dt, view);
    trouble.draw(blend, dt, view);
    locked(dt);
    story.draw(dt, view);
    party(blend, dt);
    skids.update(game.all, view, dt, LEVELS[view.level].wheels);
    fx.draw(dt, view);
    const driven = traffic.driven();
    game.cars.forEach((c, i) => { if (c.driver && !c.off && !c.spec.toy && cars[i]) driven.push([cars[i], c]); });
    night.update(driven);
    game.want = LEVELS[view.level].traffic * lerp(1, TRAFFIC.night, night.darkness);      // quieter roads after dark
    scenery.update(view, dt, LEVELS[view.level].detail, night.darkness);
    xmas?.update(night.darkness);
    camera.updateMatrixWorld();
    bubbles([...speakers(), ...folk.speakers(), ...trouble.speakers(), ...story.speakers()], me);
    // hidden things need no positions working out: with all the pools, that is most of the scene
    for (const o of scene.children) o.matrixWorldAutoUpdate = o.visible;
    const hour = hourAt(game.clock);
    sun.update(view, settings.sky === 'day' ? daytime(hour) : hour, night.darkness);
    renderer.render(scene, camera);
  }

  function speakers() {
    const out = [];
    for (const c of game.traffic.cars) {
      if (c.off) continue;
      if (c.ai.yielding > 0 && c.driver === 'ai' && !c.remote && c.slot % 3 === 0) out.push({ id: 'y' + c.slot, text: YIELD[c.slot / 3 % YIELD.length], x: c.x, y: heightAt(c.x, c.y, c.lv) + 1.6, z: c.y, r: c.spec.len / 2 });
      if (c.ai.mood < 2) continue;
      const lines = c.ai.mood === 3 ? ARGUE : SHOUTS, on = c.ai.mood === 3 && traffic.driverAt(c), sort = sortFor(lookFor(c.slot * 31 + 5));
      // over the driver once they are out, otherwise over the car
      out.push({ id: 'c' + c.slot, sort, text: lines[c.ai.line % lines.length], x: on ? on.x : c.x, y: heightAt(c.x, c.y, c.lv) + (on ? 2.2 : 1.6), z: on ? on.z : c.y,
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

  const onView = o => Math.hypot(o.x - view.x, o.y - view.y) < (view.chase ? 60 : 40);
  function effect(e) {
    if (e.type === 'smash' || e.type === 'broken' || e.type === 'repair') sun.changed();
    const mine = e.car && e.car === game.car;
    if (e.type === 'splash' && onView(e)) { fx.splash(e); if (mine) fx.shout('splash', e.x, e.y); }
    else if (e.type === 'crash' && e.speed > 6 && onView(e)) fx.shout('crash', e.x, e.y);
    else if (e.type === 'smash' && onView(e)) fx.shout('smash', e.x, e.y);
    else if (e.type === 'splat' && onView(e)) bits.burst(e.x, e.y, 0xffd84a, 12, 0.22);
    else if (e.type === 'thwack' && onView(e)) { fx.shout('thwack', e.x, e.y); bits.burst(e.x, e.y, 0xfff1b8, 7, 0.14); if (e.yours) view.shake = Math.max(view.shake, 0.5); }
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
    ray.setFromCamera(new THREE.Vector2(sx / innerWidth * 2 - 1, 1 - sy / tall() * 2), camera);
    ground.constant = 0;
    if (!ray.ray.intersectPlane(ground, point)) return null;
    // the land there may be higher or lower than here: a few goes find it
    for (let i = 0; i < 4; i++) { ground.constant = -rise(point.x, point.z); if (!ray.ray.intersectPlane(ground, point)) return null; }
    return { x: point.x, y: point.z };
  }

  const spot = new THREE.Vector3();
  /** Which of these is under a tap: the nearest on screen, within a thumb's width. */
  function pick(list, sx, sy, within = 56) {
    let best = null, least = within;
    for (const o of list) {
      spot.set(o.x, heightAt(o.x, o.y, o.lv || 0) + 1.1 + rise(o.x, o.y), o.y).project(camera);
      if (spot.z > 1) continue;
      const d = Math.hypot((spot.x + 1) / 2 * innerWidth - sx, (1 - spot.y) / 2 * tall() - sy);
      if (d < least) { least = d; best = o; }
    }
    return best;
  }

  setQuality(0);
  return { town, pick, renderer, scene, routeLine, draw, resize, setQuality, effect, view, groundAt, jolt: () => { view.shake = Math.max(view.shake, 0.35); } };
}
