// How people move: walking, running, standing about, and what they do with their hands.
// Angles are in radians. Forwards is positive for a hip, a shoulder or an elbow; a knee bends the
// other way. A change of what somebody is doing is blended over a moment, so nothing snaps.
import { clamp, lerp } from './util.js';

const STEP = { walk: 3.5, run: 2.15 };        // radians of the cycle for each metre: longer strides when running
const BLEND = 0.13;                           // seconds to go from one thing to the next
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// a pose, as numbers: the order they are kept in
const N = 24, HIPS = 0, LEAN = 1, TWIST = 2, ROLL = 3, NOD = 4, LOOK = 5;
const ARM = 6;       // for each arm: shoulder, out to the side, across the chest, elbow
const HAND = 22;     // how far each hand is closed: 0 open, 2 a fist
const LEG = 14;      // for each leg: hip, knee, ankle, out to the side

const pose = new Float32Array(N);
const arm = (i, up, elbow, out = 0, across = 0) => { const k = ARM + i * 4; pose[k] = up; pose[k + 1] = out; pose[k + 2] = across; pose[k + 3] = elbow; };
const leg = (i, hip, knee, foot = -(hip + knee), out = 0) => { const k = LEG + i * 4; pose[k] = hip; pose[k + 1] = knee; pose[k + 2] = foot; pose[k + 3] = out; };

/** Legs and swinging arms. p: where in the cycle; pace: 0 standing to 1 walking; run: 0 to 1. */
function gait(p, pace, run) {
  for (const i of [0, 1]) {
    const q = p + i * Math.PI, s = Math.sin(q), c = Math.cos(q), lift = Math.max(0, Math.cos(q + 0.45)) ** 1.4;
    const hip = pace * (lerp(0.46, 0.78, run) * s + run * 0.16), knee = -pace * (lerp(0.1, 0.3, run) + lerp(0.95, 1.65, run) * lift);
    // flat while it carries you, heel first going down, toes last coming up
    const foot = -(hip + knee) * (1 - lift * 0.75) - pace * lerp(0.28, 0.5, run) * Math.max(0, -s) * Math.max(0, 0.6 - c) + pace * 0.22 * Math.max(0, s) * (1 - run);
    leg(i, hip, knee, foot);
    arm(i, -pace * lerp(0.42, 0.95, run) * s - run * 0.1, lerp(0.16, 0.24, pace) + run * 1.25 - pace * s * lerp(0.12, 0.3, run), 0.07 + run * 0.06, run * 0.3);
  }
  pose[HAND] = pose[HAND + 1] = lerp(0.35, 1.5, run);
  pose[HIPS] = pace * (lerp(0.018, 0.05, run) * Math.cos(p * 2 + 0.5) - lerp(0.02, 0.055, run));
  pose[LEAN] = pace * lerp(0.05, 0.24, run);
  pose[TWIST] = pace * lerp(0.1, 0.24, run) * Math.sin(p);
  pose[ROLL] = pace * 0.045 * Math.cos(p);
  pose[NOD] = -pose[LEAN] * 0.7;
  pose[LOOK] = -pose[TWIST];
}

/** Standing about: breathing, shifting weight, and a look round now and then. */
function idle(t, still) {
  if (still <= 0) return;
  const breath = Math.sin(t * 1.9), shift = Math.sin(t * 0.43);
  pose[HIPS] += still * -0.006 * (1 + shift * shift);
  pose[LEAN] += still * 0.018 * breath;
  pose[ROLL] += still * 0.028 * shift;
  pose[LOOK] += still * 0.55 * ease(Math.sin(t * 0.37) * 3 - 1.6) - still * 0.5 * ease(Math.sin(t * 0.29 + 2) * 3 - 1.8);
  for (const i of [0, 1]) { pose[ARM + i * 4] += still * 0.03 * breath; pose[LEG + i * 4 + 3] += still * 0.05; }
}

/** What the hands (and once, a foot) are doing. k: how far through it, 0 to 1, or a clock. */
const ACTS = {
  talk(t) { arm(1, 0.55 + Math.sin(t * 3.1) * 0.25, 1.35 + Math.sin(t * 4.3) * 0.35, 0.18, 0.1); arm(0, 0.3 + Math.sin(t * 2.3 + 1) * 0.15, 0.9 + Math.sin(t * 3.7) * 0.3, 0.15, 0.1); pose[NOD] += Math.sin(t * 3.4) * 0.06; },
  wave(t) { arm(1, 0.25, 0.35 + Math.sin(t * 9) * 0.35, 2.55 + Math.sin(t * 9) * 0.22); pose[ROLL] += 0.04; },
  hail(t) { arm(1, 0.35, 0.15, 2.75 + Math.sin(t * 8) * 0.25); },
  film(t) { arm(1, 1.2, 0.75, 0.05, 0.42); arm(0, 1.05, 0.95, 0.02, 0.5); pose[TWIST] += Math.sin(t * 0.8) * 0.12; },
  fold() { arm(0, 0.52, 1.62, 0.12, 0.95); arm(1, 0.66, 1.62, 0.12, 0.95); pose[LEAN] -= 0.07; },
  rage(t) { for (const i of [0, 1]) arm(i, 2.2 + Math.sin(t * 11 + i * 2) * 0.45, 0.7 + Math.sin(t * 11 + i) * 0.4, 0.25); pose[LEAN] += 0.1; pose[HIPS] += Math.abs(Math.sin(t * 6)) * 0.03; },
  shove(t) { for (const i of [0, 1]) arm(i, 1.35, 0.35 + 0.3 * Math.sin(t * 12), 0.05, 0.1); pose[LEAN] += 0.25; },
  // flat out
  down() { arm(0, 0.35, 0.5, 0.95); arm(1, 2.1, 0.7, 0.7); leg(0, 0.05, -0.1, -0.5, 0.2); leg(1, 0.55, -1, -0.3, 0.12); pose[LOOK] = 0.6; pose[LEAN] = 0; pose[TWIST] = 0; },
  guard(t) { arm(0, 0.85, 1.9, 0.12, 0.3); arm(1, 0.62, 2, 0.12, 0.3); pose[LEAN] += 0.1; pose[TWIST] += 0.16; pose[HIPS] += Math.sin(t * 9) * 0.012 - 0.02; },
  /** Holding something, ready to swing it. */
  hold() { arm(1, 0.42, 0.62, 0.14, 0.05); },
  punch(k, t, side) {
    ACTS.guard(t);
    const out = k < 0.3 ? ease(k / 0.3) : 1 - ease((k - 0.42) / 0.58), i = side > 0 ? 1 : 0;
    arm(i, lerp(0.62, 1.5, out), lerp(2, 0.04, out), 0.05, lerp(0.3, 0.12, out));
    pose[TWIST] = side * lerp(-0.1, 0.62, out); pose[LOOK] = -pose[TWIST]; pose[LEAN] += 0.16 * out;
  },
  kick(k, t) {
    ACTS.guard(t);
    const out = k < 0.35 ? ease(k / 0.35) : 1 - ease((k - 0.5) / 0.5);
    leg(1, lerp(0.1, 1.45, out), lerp(-1.1, -0.05, out), 0.25 * out); leg(0, -0.12 * out, -0.18 * out);
    pose[LEAN] -= 0.42 * out; pose[NOD] += 0.3 * out; pose[TWIST] = 0.25 * out;
  },
  swing(k) {
    const down = ease((k - 0.12) / 0.34), back = ease((k - 0.6) / 0.4);
    arm(1, lerp(lerp(2.5, 0.35, down), 0.42, back), lerp(lerp(1.1, 0.1, down), 0.62, back), 0.1, lerp(-0.15, 0.4, down) * (1 - back));
    arm(0, lerp(0.9, -0.5, down) * (1 - back), 0.7, 0.2);
    pose[TWIST] = lerp(-0.45, 0.5, down) * (1 - back); pose[LEAN] += lerp(-0.12, 0.3, down) * (1 - back); pose[LOOK] = -pose[TWIST] * 0.8;
  },
  throw(k) { ACTS.swing(k); pose[LEAN] += 0.1; },
};

const CLENCHED = new Set(['guard', 'punch', 'kick', 'hold', 'swing', 'throw', 'rage']), OPEN = new Set(['wave', 'hail', 'shove']);

function put(rig, p) {
  rig.hips.position.y = 0.8 + p[HIPS];
  rig.hips.rotation.x = p[ROLL];
  rig.back.rotation.set(-p[ROLL] * 1.6, p[TWIST], -p[LEAN]);
  rig.head.rotation.set(0, p[LOOK], -p[NOD]);
  for (const i of [0, 1]) {
    const side = i ? 1 : -1, a = ARM + i * 4, l = LEG + i * 4;
    rig.arms[i].rotation.set(-side * p[a + 1], side * p[a + 2], p[a]);
    rig.elbows[i].rotation.z = p[a + 3];
    rig.hands[i].rotation.x = side * p[HAND + i];
    rig.legs[i].rotation.set(-side * p[l + 3] - p[ROLL], 0, p[l]);
    rig.knees[i].rotation.z = p[l + 1];
    rig.feet[i].rotation.z = p[l + 2];
  }
}

/**
 * Moves a person from personModel(). stride: metres gone; speed: metres a second.
 * how: { act: one of ACTS, k: how far through it, side: which fist, lean, bank }.
 */
export function walk(model, stride, speed, how = {}) {
  const rig = model.userData, now = performance.now() / 1000;
  const m = rig.motion ||= { last: now, stride, phase: model.id * 1.7, pace: 0, run: 0, act: null, from: new Float32Array(N), is: new Float32Array(N), mix: 1, off: model.id * 2.3 };
  const dt = Math.min(0.1, now - m.last), quick = 1 - Math.exp(-dt * 16);
  m.last = now;
  m.pace += (clamp(speed / 1.6, 0, 1) - m.pace) * quick;
  m.run += (ease((speed - 3.9) / 2.2) - m.run) * quick;
  m.phase += clamp(Math.abs(stride - m.stride), 0, 0.4) * lerp(STEP.walk, STEP.run, m.run);
  m.stride = stride;
  const t = now + m.off, act = how.act || null;
  gait(m.phase, m.pace, m.run);
  idle(t, 1 - m.pace);
  pose[LEAN] += how.lean || 0;
  pose[ROLL] += how.bank || 0;
  if (act) ACTS[act](how.k ?? t, t, how.side || 1);
  if (CLENCHED.has(act)) pose[HAND] = pose[HAND + 1] = 2;
  else if (OPEN.has(act)) pose[HAND] = pose[HAND + 1] = 0.05;
  if (act !== m.act) { m.act = act; m.from.set(m.is); m.mix = m.started ? 0 : 1; }
  m.started = true;
  // a blow has to be quick: it blends in half the time
  m.mix = Math.min(1, m.mix + dt / (how.k === undefined ? BLEND : BLEND / 3));
  const e = ease(m.mix);
  for (let i = 0; i < N; i++) m.is[i] = lerp(m.from[i], pose[i], e);
  put(rig, m.is);
}
