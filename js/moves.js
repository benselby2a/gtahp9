// How people move: walking, running, standing about, and what they do with their hands.
// Angles are in radians. Forwards is positive for a hip, a shoulder or an elbow; a knee bends the
// other way. A change of what somebody is doing is blended over a moment, so nothing snaps.
import { clamp, lerp } from './util.js';
import { strideAt, footAt, bend, LEG as BONES, SIZE } from './stride.js';

const BLEND = 0.13;                           // seconds to go from one thing to the next
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// a pose, as numbers: the order they are kept in
const N = 25, HIPS = 0, LEAN = 1, TWIST = 2, ROLL = 3, NOD = 4, LOOK = 5;
const ARM = 6;       // for each arm: shoulder, out to the side, across the chest, elbow
const HAND = 22;     // how far each hand is closed: 0 open, 2 a fist
const WRIST = 24;    // how far what you hold is tipped forward: 0 across the arm, 1.57 along it
const LEG = 14;      // for each leg: hip, knee, ankle, out to the side

const pose = new Float32Array(N);
const arm = (i, up, elbow, out = 0, across = 0) => { const k = ARM + i * 4; pose[k] = up; pose[k + 1] = out; pose[k + 2] = across; pose[k + 3] = elbow; };
// where each foot is to go, worked out into a hip and a knee once everything else has had its say
const FEET = [0, 1].map(() => ({ x: 0, y: 0, tip: 0, out: 0, set: false })), bent = { hip: 0, knee: 0 };
/** A leg held just so, off the ground: no foot to place. */
const leg = (i, hip, knee, foot = -(hip + knee), out = 0) => { const k = LEG + i * 4; pose[k] = hip; pose[k + 1] = knee; pose[k + 2] = foot; pose[k + 3] = out; FEET[i].set = true; };
function plant() {
  FEET.forEach((f, i) => {
    if (f.set) return;
    bend(f.x, BONES.hip + pose[HIPS] - BONES.ankle - f.y, bent);
    const k = LEG + i * 4;
    pose[k] = bent.hip; pose[k + 1] = bent.knee; pose[k + 2] = f.tip - bent.hip - bent.knee; pose[k + 3] = f.out;
  });
}
/** Side on, left foot forward and knees soft, as far as k. */
function stance(k = 1) {
  FEET[0].x += 0.15 * k; FEET[1].x -= 0.17 * k; FEET[1].y += 0.025 * k; FEET[1].tip -= 0.2 * k;
  for (const f of FEET) f.out += 0.1 * k;
  pose[HIPS] -= 0.05 * k;
}

/** Legs and swinging arms. q: where in the cycle, 0 to 1; pace: 0 standing to 1 walking; run: 0 to 1. */
function gait(q, stride, pace, run) {
  for (const i of [0, 1]) {
    const f = footAt(q + i * 0.5, stride, run, FEET[i]), s = Math.cos((q + i * 0.5) * 2 * Math.PI);
    f.x = (f.x - run * 0.05) * pace; f.y *= pace; f.tip *= pace; f.out = 0; f.set = false;
    // an arm goes with the other leg, the elbow opening behind and closing in front
    arm(i, -pace * lerp(0.4, 0.85, run) * s - run * 0.12, lerp(0.16, 0.26, pace) + run * 1.25 - pace * s * lerp(0.14, 0.32, run), 0.07 + run * 0.06, run * 0.3);
  }
  pose[HAND] = pose[HAND + 1] = lerp(0.35, 1.5, run);
  // walking, you are highest over the planted foot; running, lowest over it and highest in the air
  const over = Math.cos((q - stride.down / 2) * 4 * Math.PI), forward = q * 2 * Math.PI;
  pose[HIPS] = pace * (lerp(0.016, -0.034, run) * over - lerp(0.036, 0.07, run));
  pose[LEAN] = pace * lerp(0.05, 0.24, run);
  pose[TWIST] = pace * lerp(0.1, 0.26, run) * Math.cos(forward);
  pose[ROLL] = -pace * lerp(0.05, 0.035, run) * Math.sin(forward);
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
  for (const i of [0, 1]) { pose[ARM + i * 4] += still * 0.03 * breath; FEET[i].out += still * 0.05; FEET[i].x += still * (i ? -0.03 : 0.03); }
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
  /** Going over backwards: arms thrown up, knees giving way. */
  fall(k) {
    const e = ease(k * 1.4);
    arm(0, lerp(0.6, 1.7, e), 0.5, 0.95 * e, 0); arm(1, lerp(0.8, 2.2, e), 0.6, 0.8 * e, 0);
    leg(0, 0.75 * e * (1 - k * 0.6), -1.1 * e * (1 - k * 0.7), 0.1, 0.16); leg(1, 0.4 * e, -0.9 * e, 0.1, 0.12);
    pose[LEAN] = 0.3 * Math.sin(Math.PI * k); pose[NOD] += 0.5 * e * (1 - k); pose[LOOK] = 0.4 * e;
  },
  /** Getting up: k from 0, flat out, to 1, standing. Sit, a hand down, one knee, and up. */
  rise(k) {
    const sit = ease(k / 0.35), kneel = ease((k - 0.3) / 0.35), up = ease((k - 0.62) / 0.38), low = 1 - up;
    pose[LEAN] = lerp(0.95 * sit, 0.5, kneel) * low; pose[NOD] = -0.3 * low; pose[TWIST] = 0.3 * sit * low;
    arm(0, lerp(0.3, 0.9, kneel) * low, 0.4 + 0.5 * low, 0.35 * low); arm(1, lerp(-0.9 * sit, 0.7, kneel) * low, 0.25, 0.5 * low);
    pose[HIPS] = -0.4 * Math.sin(Math.PI * Math.min(1, kneel * 0.5 + up * 0.5));
    leg(0, 1.35 * low * Math.max(sit, 0.2), -1.5 * low * Math.max(sit, 0.2), 0.1 * low); leg(1, lerp(0.9 * sit, -0.1, kneel) * low, lerp(-1.1 * sit, -1.5, kneel) * low, lerp(0, -0.5, kneel) * low);
  },
  guard(t) {
    stance(); const bob = Math.sin(t * 7) * 0.012, sway = Math.sin(t * 2.3) * 0.05;
    arm(0, 1, 1.95 + sway, 0.1, 0.34); arm(1, 0.72, 2.15 - sway, 0.1, 0.36);
    pose[LEAN] += 0.12; pose[TWIST] += -0.28; pose[LOOK] += 0.26; pose[ROLL] += sway * 0.4; pose[HIPS] += bob - 0.01; pose[NOD] += 0.1;
  },
  /** Holding something, ready to use it. */
  hold() { arm(1, 0.42, 0.72, 0.14, 0.05); },
  // the blows: each winds up, lands about a quarter of the way through, and comes back to the guard
  jab(k, t) {
    ACTS.guard(t); const out = blow(k, 0.2);
    arm(0, lerp(1, 1.53, out), lerp(1.95, 0.05, out), 0.03, lerp(0.34, 0.1, out));
    pose[TWIST] = -0.28 - 0.32 * out; pose[LOOK] = -pose[TWIST]; pose[LEAN] += 0.12 * out; FEET[0].x += 0.09 * out;
  },
  cross(k, t) {
    ACTS.guard(t); const out = blow(k, 0.24);
    arm(1, lerp(0.72, 1.53, out), lerp(2.15, 0.04, out), 0.03, lerp(0.36, 0.14, out));
    // it comes from the back foot, which turns up on to its toes
    pose[TWIST] = lerp(-0.34, 0.66, out); pose[LOOK] = -pose[TWIST]; pose[LEAN] += 0.2 * out; pose[HIPS] -= 0.02 * out; FEET[1].y += 0.06 * out; FEET[1].tip -= 0.5 * out;
  },
  hook(k, t) {
    ACTS.guard(t); const back = Math.sin(Math.PI * clamp(k / 0.22, 0, 1)), out = blow(k, 0.28);
    arm(0, lerp(1, 1.42, out), lerp(1.95, 1.45, out), lerp(0.1, 0.35, out) + back * 0.4, lerp(0.34, 1, out) - back * 0.4);
    pose[TWIST] = -0.28 + back * 0.3 - 0.55 * out ; pose[ROLL] += 0.08 * out; pose[LOOK] = -pose[TWIST]; FEET[0].tip -= 0.35 * out; FEET[0].y += 0.05 * out;
  },
  upper(k, t) {
    ACTS.guard(t); const dip = Math.sin(Math.PI * clamp(k / 0.26, 0, 1)), out = blow(k, 0.3);
    arm(1, lerp(0.72, 1.75, out) - dip * 0.6, lerp(2.15, 1.35, out) - dip * 0.5, 0.05, 0.3);
    pose[HIPS] += -0.09 * dip + 0.05 * out; pose[TWIST] = lerp(-0.4, 0.5, out); pose[LOOK] = -pose[TWIST]; pose[LEAN] += 0.12 * dip - 0.18 * out; FEET[1].y += 0.05 * out; FEET[1].tip -= 0.4 * out;
  },
  kick(k, t) {
    ACTS.guard(t);
    // the knee comes up first, then the leg snaps out, and folds again before it is put down
    const knee = ease(k / 0.17) * (1 - ease((k - 0.6) / 0.35)), out = ease((k - 0.12) / 0.15) * (1 - ease((k - 0.38) / 0.22));
    FEET[0].x -= 0.13 * knee; FEET[0].tip = 0; pose[HIPS] += 0.03 * knee;
    if (knee > 0.02) leg(1, lerp(-0.2, lerp(1.25, 1.5, out), knee), lerp(-0.5, lerp(-1.75, -0.06, out), knee), lerp(0, 0.2, out));
    pose[LEAN] -= 0.1 * knee + 0.34 * out; pose[NOD] += 0.3 * out; pose[TWIST] = lerp(-0.28, 0.3, out); pose[LOOK] = -pose[TWIST];
    arm(0, 0.7, 1.5, 0.3 * out + 0.1, 0.2); arm(1, lerp(0.7, -0.3, out), 1.2, 0.35 * out + 0.1);
  },
  /** Right over the top and down: a hammer, a rolling pin. */
  smash(k) {
    stance(); const up = ease(k / 0.14), down = ease((k - 0.12) / 0.16), back = ease((k - 0.55) / 0.45);
    arm(1, lerp(lerp(lerp(0.42, 2.75, up), 0.55, down), 0.42, back), lerp(lerp(lerp(0.72, 1.35, up), 0.12, down), 0.72, back), 0.08, lerp(-0.1, 0.25, down) * (1 - back));
    arm(0, lerp(1, -0.45, down) * (1 - back), 0.8, 0.25);
    pose[TWIST] = lerp(-0.4, 0.45, down) * (1 - back); pose[LOOK] = -pose[TWIST] * 0.9; pose[LEAN] += lerp(-0.18, 0.42, down) * (1 - back); pose[HIPS] -= 0.07 * down * (1 - back);
  },
  /** Flat and across with both hands, one way and then the other: bats, clubs, rackets and pans. */
  swipe(k, t, side) {
    stance(); const wind = ease(k / 0.13), cut = ease((k - 0.1) / 0.24), back = ease((k - 0.58) / 0.42), from = side > 0 ? -1 : 1, turn = lerp(from * wind, -from, cut) * (1 - back);
    arm(1, lerp(1.25, 0.42, back), lerp(0.42, 0.72, back), 0.12, 0.25 + turn * 0.75);
    arm(0, lerp(1.2, 0.2, back), lerp(0.75, 0.4, back), 0.05, lerp(0.85 - turn * 0.35, 0.1, back));
    pose[TWIST] = turn * 0.75; pose[LOOK] = -turn * 0.65; pose[LEAN] += 0.12 * (1 - back); pose[ROLL] += turn * 0.06;
    pose[WRIST] = 1.3 * wind * (1 - back);
    const heel = turn > 0 ? 1 : 0; FEET[heel].y += 0.05 * Math.abs(turn); FEET[heel].tip -= 0.35 * Math.abs(turn);
  },
  /** Straight at them, off the front foot: umbrellas and long loaves. */
  poke(k) {
    stance(); const wind = Math.sin(Math.PI * clamp(k / 0.2, 0, 1)), out = blow(k, 0.26);
    arm(1, lerp(0.42, 1.42, out) - wind * 0.5, lerp(0.72, 0.1, out) + wind * 0.9, 0.05, 0.2 * out); arm(0, -0.5 * out, 0.8, 0.2 + 0.7 * out);
    pose[WRIST] = 0.9 * wind + 1.5 * out;
    pose[TWIST] = lerp(-0.2, 0.55, out); pose[LOOK] = -pose[TWIST]; pose[LEAN] += 0.24 * out; pose[HIPS] -= 0.05 * out; FEET[0].x += 0.16 * out;
  },
  /** Overarm, with the front arm pointing the way and a follow through. */
  throw(k) {
    stance(); const wind = ease(k / 0.13), go = ease((k - 0.1) / 0.2), back = ease((k - 0.6) / 0.4);
    arm(1, lerp(lerp(lerp(0.42, 2.3, wind), 0.6, go), 0.42, back), lerp(lerp(lerp(0.72, 1.7, wind), 0.1, go), 0.72, back), lerp(0.5 * wind, 0.05, go), lerp(-0.2, 0.55, go) * (1 - back));
    arm(0, lerp(1.45 * wind, -0.6, go) * (1 - back), 0.35 + 0.6 * go, 0.12);
    pose[TWIST] = lerp(-0.6 * wind, 0.6, go) * (1 - back); pose[LOOK] = -pose[TWIST]; pose[LEAN] += lerp(-0.2 * wind, 0.35, go) * (1 - back);
    FEET[0].x += 0.1 * go * (1 - back); FEET[1].y += 0.08 * go * (1 - back); FEET[1].tip -= 0.6 * go * (1 - back);
  },
};
/** 0 to 1 and back: out fast, held for an instant, home slower. */
const blow = (k, at) => (k < at ? ease(k / at) ** 1.5 : 1 - ease((k - at - 0.1) / 0.5));

export const MOVES = Object.keys(ACTS);
const CLENCHED = new Set(['guard', 'jab', 'cross', 'hook', 'upper', 'kick', 'hold', 'smash', 'swipe', 'poke', 'throw', 'rage']), OPEN = new Set(['wave', 'hail', 'shove', 'fall']);

function put(rig, p) {
  if (rig.weapon) rig.weapon.rotation.z = -p[WRIST];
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
 * how: { act: one of ACTS, k: how far through it, side: which way, lean, bank, hit: 1 just struck, fading to 0 }.
 */
export function walk(model, stride, speed, how = {}) {
  const rig = model.userData, now = performance.now() / 1000;
  const m = rig.motion ||= { last: now, stride, phase: model.id * 0.27, speed: 0, pace: 0, run: 0, act: null, from: new Float32Array(N), is: new Float32Array(N), mix: 1, off: model.id * 2.3 };
  const dt = Math.min(0.1, now - m.last), quick = 1 - Math.exp(-dt * 16);
  m.last = now;
  m.pace += (clamp(speed / 0.7, 0, 1) - m.pace) * quick;
  m.run += (ease((speed - 1.9) / 3.6) - m.run) * quick;
  m.speed += (speed - m.speed) * quick;
  const step = strideAt(m.speed);
  m.phase += clamp(Math.abs(stride - m.stride), 0, 0.4) / step.cycle * (SIZE / model.scale.x);
  m.stride = stride;
  const t = now + m.off, act = how.act || null;
  gait(m.phase, step, m.pace, m.run);
  idle(t, 1 - m.pace);
  pose[WRIST] = 0;
  pose[LEAN] += how.lean || 0;
  pose[ROLL] += how.bank || 0;
  if (act) ACTS[act](how.k ?? t, t, how.side || 1);
  if (how.hit > 0) {
    // knocked back on your heels, head and shoulders first
    const h = how.hit * how.hit, s = how.side || 1;
    pose[LEAN] -= 0.42 * h; pose[TWIST] += 0.5 * h * s; pose[NOD] += 0.45 * h; pose[LOOK] += 0.4 * h * s; pose[ROLL] += 0.1 * h * s; pose[HIPS] -= 0.06 * h;
    FEET[1].x -= 0.16 * h; for (const i of [0, 1]) { pose[ARM + i * 4] += 0.35 * h; pose[ARM + i * 4 + 1] += 0.45 * h; }
  }
  plant();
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
