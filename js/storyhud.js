// What the story puts on the screen: the job
// in hand, the card when somebody has something for you, and how each job ends.
import { setSiren } from './units.js';
import { WELCOME, STORY_UI, CAST, MISSIONS, WHY, ADOPT, GIVE_JOB } from './storytext.js';
import { store } from './save.js';
import { rival, COUNTDOWN } from './missions.js';
import { questOf } from './modes.js';
import { MODE_UI } from './text.js';
import { modeGoal } from './modehud.js';
import { raceHere } from './modedata.js';
import { createHelp } from './help.js';
import { LESSON } from './lesson.js';
import { createLessonCard } from './lessoncard.js';
import { settings, keyName } from './settings.js';
import { HELP } from './noticetext.js';

const $ = id => document.getElementById(id);
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, act, className = '') => {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', act);
  return b;
};

/** A line of help, for the controls in use. */
export function helpText(key) {
  const line = key === 'drive' && document.body.classList.contains('touch') && settings.steering !== 'thumb' ? settings.steering === 'wheel' ? HELP.wheel : HELP.arrows : HELP[key];
  if (typeof line === 'string') return line;
  if (document.body.classList.contains('touch')) return line.touch;
  const k = settings.keys, bound = { find: `${keyName(k.up)} ${keyName(k.left)} ${keyName(k.down)} ${keyName(k.right)}`, talk: keyName(k.getin), car: keyName(k.getin), back: keyName(k.getin), drive: keyName(k.up), lock: keyName(k.lock),
    brake: keyName(k.down), arrive: keyName(k.down), camera: keyName(k.camera), map: keyName(k.map), horn: keyName(k.horn), getout: keyName(k.getin), hit: keyName(k.hit), swap: keyName(k.weapon), target: keyName(k.lock), radio: keyName(k.radio), siren: keyName(k.siren), job: keyName(k.job) };
  bound.walk = bound.find;
  return line.keys.replace('{key}', bound[key]);
}

const GATE = 160;      // metres between the 5K's gates, for working out your place

/** say and caught: the notices and cards of troublehud.js. */
export function createStoryHud(game, view, { say, caught, open: cardOpen, offer }) {
  const story = game.story, save = story.save;
  const help = createHelp(game), lessons = createLessonCard();
  let guide = null, race = null;      // race: the one whose start line you are at
  const goal = $('goal'), arrow = $('pointer'), far = $('far'), words = $('goaltext'), clock = $('timer'), quit = $('quit'), job = $('job'), talk = $('talk');
  quit.textContent = STORY_UI.quit;
  quit.addEventListener('click', () => questOf(game) === story ? story.quit() : game.modes.stop());
  let shown = '', kept = '', since = 0, offering = null, choices = [];      // choices: the buttons that take a job, on the card that is up

  const close = () => { talk.hidden = true; };

  /** The card from one of the cast. */
  function meet(who) {
    const offers = story.offers(who);
    const card = el('div', 'card'), takes = [];
    card.append(el('h2', '', CAST[who].name));
    const line = offers.length ? offers[0].kind === 'adopt' ? ADOPT.brief : MISSIONS[offers[0].id].brief : CAST[who].lines[Math.floor(Math.random() * CAST[who].lines.length)];
    if (!offers.length) card.append(el('p', '', line));
    for (const o of offers) {
      const block = el('div', 'offer');
      if (o.kind === 'adopt') block.append(el('p', '', ADOPT.brief), button(STORY_UI.adopt, () => { story.accept(o); close(); }));
      else {
        const m = MISSIONS[o.id];
        block.append(el('h3', '', m.title), el('p', '', m.brief), button(o.again ? STORY_UI.again : STORY_UI.take, () => { story.accept(o); close(); }));
      }
      // the first by the same key as any other job, the rest by number
      const take = block.querySelector('button');
      take.dataset.key = takes.length ? takes.length + 1 : keyName(settings.keys.job);
      takes.push(take);
      card.append(block);
    }
    if (who === 'walter' && save.dog) card.append(el('p', '', ADOPT.have));
    const no = button(STORY_UI.notNow, close, 'second');
    no.dataset.key = 'Esc';
    card.append(no);
    choices = takes;
    talk.replaceChildren(card);
    talk.hidden = false;
  }

  job.addEventListener('pointerdown', e => { e.preventDefault(); startJob(); });
  function startJob() {
    if (!talk.hidden) return choices[0]?.click();
    const near = story.nearCast();
    if (near) meet(near);
    else if (race) { if (race === 'pubs') game.modes.pubs(); else game.modes.race(race); }
    else if (offering) { story.start(offering.id); setSiren(game.car, true); }      // off to an emergency, if it has one
  }

  function event(e) {
    if (e.type !== 'story') return;
    if (e.what === 'won' || e.what === 'failed') {
      const m = MISSIONS[e.id];
      const title = e.what === 'won' && e.id === LESSON.id ? WELCOME.done : `${e.what === 'won' ? STORY_UI.done : STORY_UI.failed}: ${m.title}`;
      const line = e.what === 'won' ? `${m.done} ${STORY_UI.paid.replace('{n}', e.pay)}` : WHY[e.why];
      // an arrest card is already up: don't cover it
      if (cardOpen()) say(line, 6); else caught(title, line);
      if (e.what === 'failed') offer(STORY_UI.retry, () => story.retry(e.id));
    } else if (e.what === 'start') { if (e.id === LESSON.id) lessons.fresh(); say(MISSIONS[e.id].title, 3); }
    else if (e.what === 'skipped') say(STORY_UI.skipped, 5);
    else if (e.what === 'gnome') say(STORY_UI.gnomes.replace('{n}', e.found).replace('{pay}', e.pay), 4, '🍄');
    else if (e.what === 'allgnomes') say(STORY_UI.allGnomes, 8, '🍄');
    else if (e.what === 'fair') say(STORY_UI.fair, 5, '🎡');
    else if (e.what === 'adopted') say(STORY_UI.adopted.replaceAll('{dog}', ADOPT.dog), 5, '🐶');
  }

  /** Which way, and how far, as seen on the screen. */
  function point(to) {
    const me = game.car || game.person, spots = to ? [to] : questOf(game).targets();
    let best = null, d = Infinity;
    for (const t of spots) {
      const n = Math.hypot(t.x - me.x, t.y - me.y);
      if (n < d) { d = n; best = t; }
    }
    arrow.hidden = far.hidden = !best;
    if (!best) return;
    const yaw = view.view.yaw, dx = best.x - me.x, dy = best.y - me.y;
    const up = -dx * Math.sin(yaw) - dy * Math.cos(yaw), right = dx * Math.cos(yaw) - dy * Math.sin(yaw);
    arrow.style.transform = `rotate(${Math.atan2(right, up)}rad)`;
    far.textContent = STORY_UI.metres.replace('{n}', Math.round(d / 5) * 5);
  }

  /** A new instruction jumps out at you; style.css only does it for the tutorial's. */
  let told = '';
  function fresh() {
    if (words.textContent === told) return;
    told = words.textContent;
    goal.classList.remove('new');
    void goal.offsetWidth;      // so that it starts again
    goal.classList.add('new');
  }

  function update(dt) {
    const sport = game.modes.on ? modeGoal(game) : null;
    const state = story.state, step = sport ? null : story.step, near = story.nearCast();
    offering = story.jobHere();
    race = !offering && !near && !step && !sport && !game.modes.busy ? raceHere(game) : null;
    const label = race ? MODE_UI.raceStart : offering && GIVE_JOB[offering.label];
    job.hidden = !label;
    if (label && job.textContent !== label) job.textContent = label;
    if (!talk.hidden && !near) close();
    const tip = help.next(dt, !talk.hidden, document.body.classList.contains('playing'));
    guide = tip?.at || null;
    goal.hidden = !step && !sport && !tip;
    document.body.classList.toggle('onjob', !goal.hidden);
    quit.hidden = !step && !sport;
    const lesson = step && state.id === LESSON.id;
    quit.textContent = lesson ? STORY_UI.skip : STORY_UI.quit;
    if (lesson || (tip && !step && !story.save.taught && !game.share?.id)) words.dataset.lesson = WELCOME.tag;
    else delete words.dataset.lesson;
    lessons.light(words.dataset.lesson && document.body.classList.contains('playing') && tip?.say);
    if (words.dataset.lesson && tip && document.body.classList.contains('playing') && !document.body.classList.contains('welcoming') && talk.hidden && !cardOpen() && !game.share?.id) lessons.tell(tip.say, helpText(tip.say));
    if (tip && !step) {
      const text = helpText(tip.say);
      if (text !== shown) { shown = text; words.textContent = text; clock.textContent = ''; }
      point(guide);
    }
    if (sport) {
      const key = `${sport.text}|${sport.note}`;
      if (key !== shown) { shown = key; words.textContent = sport.text; clock.textContent = sport.note; }
      point();
    }
    if (step) {
      const text = MISSIONS[state.id].steps[state.step];
      const count = step.kind === 'collect' && step.points.length > 1 ? ` (${step.points.filter((_, i) => state.bits & (1 << i)).length}/${step.points.length})`
        : step.kind === 'path' ? ` (${state.bits}/${step.points.length})`
        : step.kind === 'chase' ? ` (${Math.min(100, Math.round(state.held / step.need * 100))}%)`
        : step.hold ? ` (${Math.min(100, Math.round(state.held / step.hold * 100))}%)` : '';
      const left = step.limit ? Math.max(0, Math.ceil(step.limit - (game.clock - state.t0))) : null;
      const time = left === null ? '' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      let note = time;
      if (step.rivals) {
        const wait = COUNTDOWN - (game.clock - state.t0);
        const ahead = step.rivals.filter((_, n) => rival(state, step, n, game.clock).gone > state.bits * GATE).length;
        note = wait > 0 ? String(Math.ceil(wait)) : wait > -1.5 ? STORY_UI.go : STORY_UI.place.replace('{n}', ahead + 1).replace('{of}', step.rivals.length + 1);
      }
      const full = tip ? helpText(tip.say) : text + count;
      const key = `${full}|${note}`;
      if (key !== shown) { shown = key; words.textContent = full; clock.textContent = note; }
      point(story.targets().length ? null : guide);
    }
    fresh();
    // keep what you have, now and then
    if ((since += dt) > 1) {
      since = 0;
      const now = JSON.stringify(save);
      if (now !== kept) { kept = now; store(save); }
    }
  }
  addEventListener('pagehide', () => store(save));

  return { update, event, meet, startJob, close, choose: n => choices[n]?.click(), get open() { return !talk.hidden; }, 
    /** Whether the tutorial has stopped the game. A room can't wait, even one you have only just got into. */
    get stopped() { if (game.share?.id) lessons.drop(); return lessons.open; },
    /** Where the first-time help is pointing, for the maps to draw a route to. */
    get guide() { return guide; } };
}
