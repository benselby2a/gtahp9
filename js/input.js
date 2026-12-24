// Touch, keyboard and mouse, and gamepad, turned into one set of controls.
import { clamp } from './util.js';
import { settings, actionFor, watch } from './settings.js';

export function createInput(root) {
  const keys = new Map(), actions = [], taps = [], touch = { stick: null, held: new Map() };
  let used = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys';
  const pad = { buttons: [] };
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob');
  const rim = root.querySelector('#wheel svg');
  const TURN = 110;       // degrees the drawn wheel goes at full lock
  // on foot: how far the knob goes, how much of that does nothing, and how much is a full walk
  const RADIUS = 46, DEAD = 0.14, FULL = 0.55;
  // how quickly the steering answers
  const STEER = {
    lock: 60,        // drag this far sideways for full steering
    curve: 1.1,      // above 1, small stick movements steer gently
    touch: 1,        // and the same for a thumb on the screen: even all the way, so the car does what the wheel shows
    keyStart: 0.6,   // share of full lock the moment a key goes down
    keyFull: 0.14,   // seconds of holding it to reach full lock
    tapStart: 0.5, tapFull: 0.16,       // the same, for the arrows on the screen
  };
  // driving with one thumb: down is go, sideways steers, pulled back brakes and then reverses
  const THUMB = {
    lock: 58,        // drag this far sideways for full steering
    slack: 0.04,     // this share of it does nothing, so a steady thumb goes straight
    back: 0.4,       // pulled back this far (of RADIUS) and it is the brake
    gather: 0.3,     // seconds to full power, so that a dab is only a nudge
  };
  const TAP = { ms: 260, px: 12 };       // quicker and stiller than this and a touch is a tap, not a push
  const JOG = 1.2;                       // seconds of walking on the keys before it becomes a run
  const curved = (v, by = STEER.curve) => Math.sign(v) * Math.abs(v) ** by;
  let keySteer = 0, readAt = performance.now();
  let click = null;          // where the mouse button went down, or is being held
  let mode = 'walk';        // what the left thumb is for: walk, or in a car thumb, wheel or buttons
  let power = 0, walked = 0;

  const use = kind => {
    used = kind;
    document.body.classList.toggle('touch', kind === 'touch');
  };
  use(used);

  // what each held key means, so that a rebinding never leaves one stuck down
  const TAPS = { getin: 'getin', map: 'map', horn: 'horn', siren: 'siren', job: 'job', games: 'games', repair: 'repair', weapon: 'weapon', hit: 'attack', camera: 'camera', radio: 'radio', lock: 'lock', pause: 'pause' };
  addEventListener('keydown', e => {
    if (e.repeat || e.target.tagName === 'INPUT') return;
    const k = e.code, does = actionFor(settings, k);
    if (does || /^(Arrow|Space)/.test(k)) e.preventDefault();
    if (does) keys.set(k, does);
    use('keys');
    if (does in TAPS) actions.push(TAPS[does]);
    else if (does === 'handbrake' && mode === 'walk') actions.push('attack');
    if (k === 'Escape') actions.push('closemap', 'closearms');
    if (/^Digit[1-7]$/.test(k)) actions.push('pick' + k.slice(5));
  });
  addEventListener('keyup', e => keys.delete(e.code));
  /** Nobody's thumb is on it: back to where it waits, faintly. */
  const rest = () => { touch.stick = null; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; knob.style.transform = 'translate(-50%, -50%)'; };
  const letGo = () => {
    keys.clear(); touch.held.clear(); rest();
    root.querySelectorAll('.down').forEach(el => el.classList.remove('down'));
  };
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => document.hidden && letGo());

  // one half of the screen (which, is in Settings) is the joystick, wherever the thumb lands
  const zone = root.querySelector('#stickzone');
  zone.addEventListener('pointerdown', e => {
    if (touch.stick || mode === 'buttons') return;
    use('touch');
    zone.setPointerCapture(e.pointerId);
    touch.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, at: performance.now(), far: 0 };
    power = 0;
    stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px';
    stick.classList.add('on');
    knob.style.transform = 'translate(-50%, -50%)';
  });
  zone.addEventListener('pointermove', e => {
    const s = touch.stick;
    if (!s || s.id !== e.pointerId) return;
    let dx = e.clientX - s.x, dy = e.clientY - s.y;
    s.far = Math.max(s.far, Math.hypot(dx, dy));
    if (mode === 'wheel') {
      // the centre follows a thumb that overshoots, so steering back answers at once
      if (Math.abs(dx) > STEER.lock) { s.x = e.clientX - Math.sign(dx) * STEER.lock; dx = Math.sign(dx) * STEER.lock; stick.style.left = s.x + 'px'; }
      s.dx = dx / STEER.lock; s.dy = 0;
      return;
    }
    if (mode === 'thumb') {
      // each way by itself, so that steering hard never lets go of the power
      const x = clamp(dx, -THUMB.lock, THUMB.lock), y = clamp(dy, -RADIUS, RADIUS);
      s.x += dx - x; s.y += dy - y;
      stick.style.left = s.x + 'px'; stick.style.top = s.y + 'px';
      s.dx = x / THUMB.lock; s.dy = y / RADIUS;
      const kx = s.dx * RADIUS, k = Math.min(1, RADIUS / (Math.hypot(kx, y) || 1));
      knob.style.transform = `translate(calc(-50% + ${kx * k}px), calc(-50% + ${y * k}px))`;
      return;
    }
    const d = Math.hypot(dx, dy);
    // the centre comes along behind the thumb, so turning back answers at once
    if (d > RADIUS) {
      dx *= RADIUS / d; dy *= RADIUS / d;
      s.x = e.clientX - dx; s.y = e.clientY - dy;
      stick.style.left = s.x + 'px'; stick.style.top = s.y + 'px';
    }
    s.dx = dx / RADIUS; s.dy = dy / RADIUS;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const end = e => {
    const s = touch.stick;
    if (s?.id !== e.pointerId) return;
    if (e.type === 'pointerup' && s.far < TAP.px && performance.now() - s.at < TAP.ms) taps.push({ x: e.clientX, y: e.clientY });
    rest();
  };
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

  // Nothing zooms the page by accident. iPhones ignore the viewport's limits, so two thumbs on
  // the controls would otherwise count as a pinch.
  const stop = e => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });     // trackpad pinch

  // a mouse aims: click where you want the bat or the scone to go
  const canvas = root.querySelector('#game');
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') { use('touch'); taps.push({ x: e.clientX, y: e.clientY }); return; }
    if (e.button !== 0) return;
    use('keys');
    taps.push({ x: e.clientX, y: e.clientY });
    click = { x: e.clientX, y: e.clientY };
    actions.push('attack');
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => { if (click) click = { x: e.clientX, y: e.clientY }; });
  for (const type of ['pointerup', 'pointercancel', 'blur']) canvas.addEventListener(type, () => { click = null; });

  function readPad() {
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!g) return null;
    const pressed = g.buttons.map(b => b.pressed);
    for (const [i, action] of [[3, 'getin'], [8, 'map'], [10, 'horn'], [12, 'siren'], [13, 'job'], [14, 'radio'], [2, 'attack'], [4, 'weapon'], [5, 'camera'], [11, 'lock'], [9, 'pause']]) if (pressed[i] && !pad.buttons[i]) actions.push(action);
    pad.buttons = pressed;
    const dead = v => Math.abs(v) < 0.18 ? 0 : v;
    const out = { x: dead(g.axes[0] || 0), y: dead(g.axes[1] || 0), go: g.buttons[7]?.value || 0, stop: g.buttons[6]?.value || 0, a: !!pressed[0], hit: !!pressed[2] || (g.buttons[7]?.value || 0) > 0.4 };
    if (out.x || out.y || out.go > 0.1 || out.stop > 0.1 || out.a) use('pad');
    return out;
  }

  const reach = m => (m === 'thumb' ? THUMB.lock : m === 'wheel' ? STEER.lock : RADIUS);

  /** driving: whether the player is in a car right now. */
  function read(driving) {
    const now = performance.now(), dt = Math.min(0.1, (now - readAt) / 1000), want = driving ? settings.steering : 'walk';
    readAt = now;
    if (want !== mode) {
      const s = touch.stick;
      // start again from wherever the thumb is now
      if (s) { s.x += s.dx * reach(mode); s.y += s.dy * RADIUS; s.dx = s.dy = 0; stick.style.left = s.x + 'px'; stick.style.top = s.y + 'px'; knob.style.transform = 'translate(-50%, -50%)'; }
      mode = want;
      power = walked = 0;
      stick.classList.toggle('wheel', mode === 'wheel' || mode === 'buttons');
    }
    const doing = new Set(keys.values()), has = a => doing.has(a);
    const held = new Set(touch.held.values());
    let kx = has('right') - has('left');
    let ky = has('down') - has('up');
    const g = readPad();
    const turn = clamp(kx + (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), -1, 1);
    // a tap on a key nudges; holding it winds on the rest of the lock
    const [least, most] = held.has('left') || held.has('right') ? [STEER.tapStart, STEER.tapFull] : [STEER.keyStart, STEER.keyFull];
    if (!turn) keySteer = 0;
    else if (Math.sign(keySteer) !== turn) keySteer = turn * least;
    else keySteer = clamp(keySteer + turn * dt * (1 - least) / most, -1, 1);
    const out = { mx: 0, my: 0, sprint: false, throttle: 0, steer: 0, handbrake: false };
    if (driving) {
      out.throttle = clamp((-ky > 0 ? 1 : 0) - (ky > 0 ? 1 : 0) + (held.has('go') ? 1 : 0) - (held.has('brake') ? 1 : 0) + (g ? g.go - g.stop : 0), -1, 1);
      const s = touch.stick;
      let thumb = s ? s.dx : 0;
      if (mode === 'thumb') {
        power = s && s.dy < THUMB.back ? Math.min(1, power + dt / THUMB.gather) : 0;
        if (s) out.throttle = s.dy < THUMB.back ? (held.has('brake') ? -1 : power) : -1;
        thumb = Math.sign(thumb) * Math.max(0, Math.abs(thumb) - THUMB.slack) / (1 - THUMB.slack);
      }
      out.steer = clamp(keySteer + (g ? curved(g.x) : 0) + curved(thumb, STEER.touch), -1, 1);
      out.easy = settings.easy;
      out.handbrake = has('handbrake') || held.has('handbrake') || !!g?.a;
      // the wheel shows where the thumb has it, not the gentler curve underneath
      rim.style.transform = `rotate(${clamp(keySteer + (g ? g.x : 0) + (s ? s.dx : 0), -1, 1) * TURN}deg)`;
    } else {
      const s = touch.stick;
      const push = s ? Math.hypot(s.dx, s.dy) : 0, firm = push < DEAD ? 0 : Math.min(1, (push - DEAD) / (FULL - DEAD)) / push;
      out.mx = kx + (g ? g.x : 0) + (s ? s.dx * firm : 0);
      out.my = ky + (g ? g.y : 0) + (s ? s.dy * firm : 0);
      // keep walking and it becomes a run; or push right to the edge, or hold the key, for one at once
      walked = kx || ky ? walked + dt : 0;
      out.sprint = has('sprint') || (settings.easy && walked > JOG) || !!g?.a || (!!g && Math.hypot(g.x, g.y) > 0.95) || (!!s && push > 0.88);
      // held down, it keeps swinging
      out.attack = has('hit') || has('handbrake') || held.has('attack') || !!g?.hit || !!click;
      out.aimAt = click;
    }
    return out;
  }

  watch(s => {
    document.body.classList.toggle('lefty', s.lefty);
    document.body.classList.toggle('steerbuttons', s.steering === 'buttons');
    document.body.classList.toggle('thumbdrive', s.steering === 'thumb');
    document.body.classList.toggle('still', s.still);
  });

  return { read, actions, taps, get aiming() { return !!click; }, get kind() { return used; } };
}
