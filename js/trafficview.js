// The other drivers on screen: their cars, hazard lights, and the drivers themselves when
// they get out to argue or take a parcel to a door.
import * as THREE from '../lib/three.module.min.js';
import { carModel, animateCar } from './cars.js';
import { personModel, lookFor, walk, dropPerson } from './figures.js';
import { DROP } from './drivers.js';
import { heightAt } from './deckheight.js';
import { lerp, wrap, clamp } from './util.js';

const SEEN = 120;      // beyond this a car is not drawn

export function createTrafficView(scene, game) {
  const slots = new Map();
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb02e }), lamp = new THREE.BoxGeometry(0.3, 0.2, 0.3);
  const box = new THREE.BoxGeometry(0.45, 0.35, 0.45), card = new THREE.MeshBasicMaterial({ color: 0xc29a62 });
  const flashes = new Map();       // parked cars with their alarm going
  const thrown = [];               // drivers who have just lost their cars
  let time = 0;

  function lights(model, spec) {
    const g = new THREE.Group();
    for (const x of [1, -1]) {
      for (const z of [1, -1]) {
        const m = new THREE.Mesh(lamp, amber);
        m.position.set(x * (spec.len / 2 - 0.1), 1.05, z * (spec.wid / 2 - 0.1));
        g.add(m);
      }
    }
    model.add(g);
    return g;
  }

  function slotFor(c) {
    let s = slots.get(c.slot);
    const key = c.type + c.colour;
    if (s && s.key !== key) { scene.remove(s.car); s.car = null; }
    if (!s) slots.set(c.slot, s = { key, car: null, driver: null, hazards: null });
    if (!s.car) { s.key = key; s.car = carModel(c.type, c.spec, c.colour); s.hazards = null; scene.add(s.car); }
    return s;
  }

  function driverFor(s, c) {
    if (!s.driver) {
      s.driver = personModel(lookFor(c.slot * 31 + 5), 0.6);
      s.parcel = new THREE.Mesh(box, card);
      s.parcel.position.set(0.45, 0.95, 0);
      s.driver.add(s.parcel);
      scene.add(s.driver);
    }
    return s.driver;
  }

  /** Where the driver has got to: [along the car, out to the side, heading, walking]. */
  function errand(c) {
    const ai = c.ai, w = c.spec.wid / 2;
    if (ai.drop > 0) {
      const p = 1 - ai.drop / DROP, go = clamp((p - 0.15) / 0.3, 0, 1), back = clamp((p - 0.6) / 0.3, 0, 1);
      if (p < 0.12 || p > 0.93) return null;
      const out = w + 0.6 + (go - back) * 3.6;
      return { f: 0.6, s: -out, a: back > 0 ? Math.PI / 2 : -Math.PI / 2, moving: (go > 0 && go < 1) || (back > 0 && back < 1), parcel: p < 0.5 };
    }
    if (ai.mood === 3) return { f: 0.7, s: w + 0.75, a: 0, moving: false, angry: true };
    return null;
  }

  return {
    /** Where the driver is standing, for their speech bubble. */
    driverAt(c) { const s = slots.get(c.slot); return s?.driver?.visible ? s.driver.position : null; },
    alarm(car) { flashes.set(car, 4); },
    /** The driver is out on the road, waving, while somebody else has the wheel. */
    jacked(c) {
      const model = personModel(lookFor(c.slot * 31 + 5), 0.6), side = c.spec.wid / 2 + 1.1;
      model.position.set(c.x - Math.sin(c.a) * side, heightAt(c.x, c.y, c.lv), c.y + Math.cos(c.a) * side);
      model.rotation.y = -(c.a - Math.PI / 2);
      scene.add(model);
      thrown.push({ model, left: 7, line: c.slot + c.colour });
      if (thrown.length > 4) scene.remove(thrown.shift().model);
    },
    thrown: () => thrown.map(t => ({ x: t.model.position.x, y: t.model.position.y, z: t.model.position.z, line: t.line })),
    draw(blend, dt, centre, wheels) {
      time += dt;
      const blink = time % 0.8 < 0.4, used = new Set();
      for (const c of game.traffic.cars) {
        if (c.off || Math.abs(c.x - centre.x) > SEEN || Math.abs(c.y - centre.y) > SEEN) continue;
        const s = slotFor(c);
        used.add(c.slot);
        const x = lerp(c.px, c.x, blend), y = lerp(c.py, c.y, blend), a = c.pa + wrap(c.a - c.pa) * blend;
        s.car.visible = true;
        s.car.position.set(x, heightAt(x, y, c.lv), y);
        s.car.rotation.y = -a;
        animateCar(s.car, c, dt, wheels && Math.abs(x - centre.x) < 40 && Math.abs(y - centre.y) < 40);
        const flashing = c.ai.drop > 0 || (!c.rail && !c.ai.taken);
        if (flashing && !s.hazards) s.hazards = lights(s.car, c.spec);
        if (s.hazards) s.hazards.visible = flashing && blink;
        const e = errand(c);
        if (e) {
          const d = driverFor(s, c), cos = Math.cos(a), sin = Math.sin(a);
          d.visible = true;
          d.position.set(x + cos * e.f - sin * e.s, heightAt(c.x, c.y, c.lv), y + sin * e.f + cos * e.s);
          d.rotation.y = -(a + e.a);
          s.parcel.visible = !!e.parcel;
          walk(d, time * 3, e.moving ? 3 : 0);
          if (e.angry) d.userData.arms.forEach((arm, i) => { arm.rotation.z = 2.2 + Math.sin(time * 11 + i * 2) * 0.5; });
        } else if (s.driver) s.driver.visible = false;
      }
      for (const [slot, s] of slots) {
        if (used.has(slot)) continue;
        if (s.car) s.car.visible = false;
        if (s.driver) { scene.remove(s.driver); dropPerson(s.driver); s.driver = null; }
      }
      for (let i = thrown.length - 1; i >= 0; i--) {
        const t = thrown[i];
        t.left -= dt;
        t.model.userData.arms.forEach((arm, n) => { arm.rotation.z = 2.2 + Math.sin(time * 11 + n * 2) * 0.5; });
        if (t.left <= 0) { scene.remove(t.model); dropPerson(t.model); thrown.splice(i, 1); }
      }
      for (const [car, left] of flashes) {
        const s = car.flash ||= (() => {
          const g = new THREE.Group();
          scene.add(g);
          lights(g, car.spec);
          return g;
        })();
        s.position.set(car.x, heightAt(car.x, car.y, car.lv), car.y);
        s.rotation.y = -car.a;
        s.visible = left > 0 && blink && !car.driver;
        if (left - dt <= 0) { scene.remove(s); car.flash = null; flashes.delete(car); } else flashes.set(car, left - dt);
      }
    },
    /** Models of cars with somebody in, for their headlights. */
    driven() {
      const out = [];
      for (const c of game.traffic.cars) if (!c.off && c.driver && slots.get(c.slot)?.car?.visible) out.push([slots.get(c.slot).car, c]);
      return out;
    },
  };
}
