// Touch, keyboard and mouse, and gamepad, turned into one set of controls.
import { clamp } from './util.js';

export function createInput(root) {
  const keys = new Set(), actions = [], touch = { stick: null, held: new Map() };
  let used = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  const pad = { buttons: [] };
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob');
  const RADIUS = 56;
  const LOCK = 75;          // drag this far sideways for full steering
  let wheel = false;        // in a car the left thumb is a steering wheel

  const use = kind => {
    used = kind;
    document.body.classList.toggle('touch', kind === 'touch');
  };
  use(used);

  addEventListener('keydown', e => {
    if (e.repeat || e.target.tagName === 'INPUT') return;
    const k = e.code;
    if (/^(Arrow|Space)/.test(k)) e.preventDefault();
    keys.add(k);
    use('keys');
    if (k === 'KeyE' || k === 'Enter') actions.push('getin');
    if (k === 'KeyM' || k === 'Escape') actions.push(k === 'KeyM' ? 'map' : 'closemap');
    if (k === 'KeyH') actions.push('horn');
  });
  addEventListener('keyup', e => keys.delete(e.code));
  const letGo = () => {
    keys.clear(); touch.held.clear(); touch.stick = null; stick.classList.remove('on');
    root.querySelectorAll('.down').forEach(el => el.classList.remove('down'));
  };
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => document.hidden && letGo());

  // left half of the screen is the joystick, wherever the thumb lands
  const zone = root.querySelector('#stickzone');
  zone.addEventListener('pointerdown', e => {
    if (touch.stick) return;
    use('touch');
    zone.setPointerCapture(e.pointerId);
    touch.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px';
    stick.classList.add('on');
    knob.style.transform = 'translate(-50%, -50%)';
  });
  zone.addEventListener('pointermove', e => {
    const s = touch.stick;
    if (!s || s.id !== e.pointerId) return;
    let dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (wheel) {
      // the centre follows a thumb that overshoots, so steering back answers at once
      if (Math.abs(dx) > LOCK) { s.x = e.clientX - Math.sign(dx) * LOCK; dx = Math.sign(dx) * LOCK; stick.style.left = s.x + 'px'; }
      s.dx = dx / LOCK; s.dy = 0;
      knob.style.transform = `translate(calc(-50% + ${s.dx * RADIUS}px), -50%)`;
      return;
    }
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) { dx *= RADIUS / d; dy *= RADIUS / d; }
    s.dx = dx / RADIUS; s.dy = dy / RADIUS;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const end = e => { if (touch.stick?.id === e.pointerId) { touch.stick = null; stick.classList.remove('on'); } };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  for (const el of root.querySelectorAll('[data-hold], [data-tap]')) {
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (e.pointerType === 'touch') use('touch');
      if (el.dataset.tap) { actions.push(el.dataset.tap); return; }
      el.setPointerCapture(e.pointerId);
      touch.held.set(e.pointerId, el.dataset.hold);
      el.classList.add('down');
    });
    const up = e => { touch.held.delete(e.pointerId); el.classList.remove('down'); };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }
  addEventListener('contextmenu', e => e.preventDefault());

  function readPad() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!g) return null;
    const pressed = g.buttons.map(b => b.pressed);
    for (const [i, action] of [[3, 'getin'], [8, 'map'], [10, 'horn']]) if (pressed[i] && !pad.buttons[i]) actions.push(action);
    pad.buttons = pressed;
    const dead = v => Math.abs(v) < 0.18 ? 0 : v;
    const out = { x: dead(g.axes[0] || 0), y: dead(g.axes[1] || 0), go: g.buttons[7]?.value || 0, stop: g.buttons[6]?.value || 0, a: !!pressed[0] };
    if (out.x || out.y || out.go > 0.1 || out.stop > 0.1 || out.a) use('pad');
    return out;
  }

  /** driving: whether the player is in a car right now. */
  function read(driving) {
    if (driving !== wheel) {
      wheel = driving;
      stick.classList.toggle('wheel', wheel);
      // start again from wherever the thumb is now
      if (touch.stick) { touch.stick.x += touch.stick.dx * (wheel ? RADIUS : LOCK); touch.stick.dx = touch.stick.dy = 0; knob.style.transform = 'translate(-50%, -50%)'; }
    }
    const has = (...k) => k.some(c => keys.has(c));
    const held = new Set(touch.held.values());
    let kx = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft');
    let ky = has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp');
    const g = readPad();
    const out = { mx: 0, my: 0, sprint: false, throttle: 0, steer: 0, handbrake: false };
    if (driving) {
      out.throttle = clamp((-ky > 0 ? 1 : 0) - (ky > 0 ? 1 : 0) + (held.has('go') ? 1 : 0) - (held.has('brake') ? 1 : 0) + (g ? g.go - g.stop : 0), -1, 1);
      const s = touch.stick;
      // small drags steer gently
      const drag = s ? Math.sign(s.dx) * Math.abs(s.dx) ** 1.4 : 0;
      out.steer = clamp(kx + (g ? g.x : 0) + drag, -1, 1);
      out.handbrake = has('Space') || held.has('handbrake') || !!g?.a;
    } else {
      const s = touch.stick;
      out.mx = kx + (g ? g.x : 0) + (s ? s.dx : 0);
      out.my = ky + (g ? g.y : 0) + (s ? s.dy : 0);
      out.sprint = has('ShiftLeft', 'ShiftRight') || !!g?.a || (!!s && Math.hypot(s.dx, s.dy) > 0.95);
    }
    return out;
  }

  return { read, actions, get kind() { return used; } };
}
