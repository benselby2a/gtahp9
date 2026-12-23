// The marker round whoever you are aiming at: four corners on the ground and a pointer overhead.
// Faint while it is only a suggestion, bright once you tap somebody or start hitting.
import * as THREE from '../lib/three.module.min.js';
import { heightAt } from './deckheight.js';
import { settings } from './settings.js';

const RED = 0xff4436, BLUE = 0x3fb4ff;        // blue for colour-safe markers
const BUSY = 3;                               // seconds it stays bright after a blow

export function createLockView(scene, game) {
  const paint = new THREE.MeshBasicMaterial({ color: RED, transparent: true, depthTest: false, side: THREE.DoubleSide });
  const mark = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 8, 1, i * Math.PI / 2 - 0.42, 0.84).rotateX(-Math.PI / 2), paint);
    arc.renderOrder = 70;
    mark.add(arc);
  }
  const point = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 4).rotateX(Math.PI), paint);
  point.renderOrder = 71;
  scene.add(mark, point);
  let who = null, since = 0, busy = 0, time = 0;

  return function draw(dt) {
    const { lock, weapons } = game.trouble, at = lock.state.at;
    time += dt; since += dt; busy = weapons.state.swing > 0 ? BUSY : busy - dt;
    mark.visible = point.visible = !!at && !game.car;
    if (!mark.visible) { who = null; return; }
    const o = at.folk || at.player?.person || at.foot;
    if (o !== who) { who = o; since = 0; }
    const x = o.x, z = o.y, y = heightAt(x, z, at.lv || 0), sure = lock.state.chosen || busy > 0;
    // closes in on somebody new
    const near = Math.min(1, since / 0.18), size = 1.9 - 0.9 * near;
    mark.position.set(x, y + 0.12, z);
    mark.scale.setScalar(size);
    mark.rotation.y = settings.still ? 0 : time * 0.8;
    point.position.set(x, y + 2.85 + (settings.still ? 0 : Math.sin(time * 5) * 0.07), z);
    paint.color.set(settings.safe ? BLUE : RED);
    paint.opacity = sure ? 0.95 : 0.45;
  };
}
