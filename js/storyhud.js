// What the story puts on the screen: who you are and your save code on the title screen, the job
// in hand, the card when somebody has something for you, and how each job ends.
import { STORY_UI, WHO, CAST, MISSIONS, WHY, ADOPT, GIVE_JOB } from './storytext.js';
import { CHARACTERS } from './characters.js';
import { encode, decode, store, fresh } from './save.js';
import { rival, COUNTDOWN } from './missions.js';
import { questOf } from './modes.js';
import { modeGoal } from './modehud.js';

const $ = id => document.getElementById(id);
const el = (tag, className = '', text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const button = (text, act, className = '') => {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', act);
  return b;
};

/** Before the game: who to be, and the save code. */
function titleScreen(save) {
  const who = $('who');
  const choose = () => [...who.children].forEach((b, i) => b.setAttribute('aria-pressed', i === save.who));
  who.replaceChildren(...CHARACTERS.map((c, i) => {
    const b = button('', () => { save.who = i; save.picked = 1; store(save); choose(); });
    b.append(el('b', '', WHO[i].name), el('small', '', WHO[i].about));
    return b;
  }));
  who.setAttribute('aria-label', STORY_UI.who);
  choose();

  const panel = $('savepanel'), code = $('savecode'), box = $('loadcode'), said = $('savesaid');
  $('saved').textContent = STORY_UI.saved;
  $('saved').addEventListener('click', () => { panel.hidden = !panel.hidden; code.textContent = encode(save); });
  $('copycode').textContent = STORY_UI.copy;
  $('copycode').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(encode(save)); $('copycode').textContent = STORY_UI.copied; } catch { /* select it by hand */ }
  });
  box.placeholder = STORY_UI.paste;
  $('loadgo').textContent = STORY_UI.load;
  $('loadform').addEventListener('submit', e => {
    e.preventDefault();
    const found = decode(box.value);
    if (!found) { said.textContent = STORY_UI.badCode; return; }
    store(found);
    Object.assign(save, found);
    location.reload();
  });
  const wipe = $('wipe');
  wipe.textContent = STORY_UI.wipe;
  let sure = false;
  wipe.addEventListener('click', () => {
    if (!sure) { sure = true; wipe.textContent = STORY_UI.wipeSure; return; }
    Object.assign(save, fresh());
    store(save);
    location.reload();
  });
}

const GATE = 160;      // metres between the 5K's gates, for working out your place

/** say and caught: the notices and cards of troublehud.js. */
export function createStoryHud(game, view, { say, caught, open: cardOpen }) {
  const story = game.story, save = story.save;
  titleScreen(save);
  const goal = $('goal'), arrow = $('pointer'), far = $('far'), words = $('goaltext'), clock = $('timer'), quit = $('quit'), job = $('job'), talk = $('talk');
  quit.textContent = STORY_UI.quit;
  quit.addEventListener('click', () => questOf(game) === story ? story.quit() : game.modes.stop());
  let shown = '', kept = '', since = 0, offering = null;

  const close = () => { talk.hidden = true; };

  /** The card from one of the cast. */
  function meet(who) {
    const offers = story.offers(who);
    const card = el('div', 'card');
    card.append(el('h2', '', CAST[who].name));
    if (!offers.length) card.append(el('p', '', CAST[who].lines[Math.floor(Math.random() * CAST[who].lines.length)]));
    for (const o of offers) {
      const block = el('div', 'offer');
      if (o.kind === 'adopt') block.append(el('p', '', ADOPT.brief), button(STORY_UI.adopt, () => { story.accept(o); close(); }));
      else {
        const m = MISSIONS[o.id];
        block.append(el('h3', '', m.title), el('p', '', m.brief), button(o.again ? STORY_UI.again : STORY_UI.take, () => { story.accept(o); close(); }));
      }
      card.append(block);
    }
    if (who === 'walter' && save.dog) card.append(el('p', '', ADOPT.have));
    card.append(button(STORY_UI.notNow, close, 'second'));
    talk.replaceChildren(card);
    talk.hidden = false;
  }

  job.addEventListener('pointerdown', e => { e.preventDefault(); startJob(); });
  function startJob() {
    const near = story.nearCast();
    if (near) meet(near);
    else if (offering) story.start(offering.id);
  }

  function event(e) {
    if (e.type !== 'story') return;
    if (e.what === 'won' || e.what === 'failed') {
      const m = MISSIONS[e.id];
      const title = `${e.what === 'won' ? STORY_UI.done : STORY_UI.failed}: ${m.title}`;
      const line = e.what === 'won' ? `${STORY_UI.paid.replace('{n}', e.pay)} ${STORY_UI.notice}. ${m.notice}` : WHY[e.why];
      // an arrest card is already up: don't cover it
      if (cardOpen()) say(line, 6); else caught(title, line);
    } else if (e.what === 'start') say(MISSIONS[e.id].title, 3);
    else if (e.what === 'gnome') say(STORY_UI.gnomes.replace('{n}', e.found).replace('{pay}', e.pay), 4);
    else if (e.what === 'allgnomes') say(STORY_UI.allGnomes, 8);
    else if (e.what === 'fair') say(STORY_UI.fair, 5);
    else if (e.what === 'adopted') say(STORY_UI.adopted.replaceAll('{dog}', ADOPT.dog), 5);
  }

  /** Which way, and how far, as seen on the screen. */
  function point() {
    const me = game.car || game.person, spots = questOf(game).targets();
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

  function update(dt) {
    const sport = game.modes.on ? modeGoal(game) : null;
    const state = story.state, step = sport ? null : story.step, near = story.nearCast();
    offering = story.jobHere();
    const label = offering && GIVE_JOB[offering.label];
    job.hidden = !label;
    if (label && job.textContent !== label) job.textContent = label;
    if (!talk.hidden && !near) close();
    goal.hidden = !step && !sport;
    document.body.classList.toggle('onjob', !!step || !!sport);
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
      const key = `${text}${count}|${note}`;
      if (key !== shown) { shown = key; words.textContent = text + count; clock.textContent = note; }
      point();
    }
    // keep what you have, now and then
    if ((since += dt) > 1) {
      since = 0;
      const now = JSON.stringify(save);
      if (now !== kept) { kept = now; store(save); }
    }
  }
  addEventListener('pagehide', () => store(save));

  return { update, event, meet, startJob, close, get open() { return !talk.hidden; } };
}
