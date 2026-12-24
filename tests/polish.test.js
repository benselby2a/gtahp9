import { sortVoices, voiceOf, aloud } from '../js/voices.js';
import { moodOf, settle, SONGS, MOODS } from '../js/music.js';
import { rng } from '../js/util.js';
import { createRadio, tuned } from '../js/radio.js';
import { RADIO } from '../js/radiotext.js';
import { sirenOn, setSiren } from '../js/units.js';
import { pack, unpack } from '../js/protocol.js';
import { createQuality } from '../js/quality.js';
import { fullHeight } from '../js/screen.js';
import { MODE_UI } from '../js/text.js';
import { surveyDecks, heightAt, DECK_Y } from '../js/deckheight.js';
import { whereNow, resume, opening } from '../js/resume.js';
import { marks, LOOK } from '../js/mapmarks.js';
import { STORY_UI, MISSIONS } from '../js/storytext.js';
import { readFileSync, copyFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assert, test, run, MAP, DT } from './helpers.js';
import { clean, fresh, rebind, actionFor } from '../js/settings.js';
import { createHelp } from '../js/help.js';
import { createTrains } from '../js/trains.js';
import { revs, mixOf } from '../js/engines.js';
import { recordings, placed, ENGINES, ENGINE_OF } from '../js/sounds.js';
import { handsAt, timeOf } from '../js/clockface.js';
import { judge, startRun } from '../js/missions.js';
import { STOCK, buy, refusal, repairCar, repairCost } from '../js/shop.js';
import { WEAPON } from '../js/weapons.js';
import { createGame, stepGame, enterCar, startTraffic, getInOrOut } from '../js/game.js';
import { LINES } from '../js/folktext.js';
import { ROAD_CLOSED, SHOUTS, ARGUE, JACKED, YIELD } from '../js/text.js';
import { HELP, SETTINGS_UI } from '../js/noticetext.js';

test('settings keep only what makes sense', () => {
  assert.deepEqual(clean(null), fresh());
  const s = clean({ sound: 7, steering: 'shouting', lefty: true, still: 'yes', keys: { up: 'Escape', down: 'KeyI' } });
  assert.equal(s.sound, 1);
  assert.ok(!s.mute && clean({ mute: true }).mute);      // sound is on until you turn it off
  assert.equal(s.steering, 'thumb');
  // the wheel was all there was before; now it has to have been chosen
  assert.equal(clean({ steering: 'wheel' }).steering, 'thumb');
  assert.equal(clean({ steering: 'wheel', v: 2 }).steering, 'wheel');
  assert.equal(clean({ steering: 'buttons' }).steering, 'buttons');
  // the joystick is on the right, unless the left has been chosen since that was so
  assert.equal(fresh().lefty, true);
  assert.equal(clean({ lefty: false, v: 2 }).lefty, true);
  assert.equal(clean({ lefty: false, v: 3 }).lefty, false);
  assert.equal(s.still, false);
  assert.equal(s.keys.up, 'KeyW');
  assert.equal(s.keys.down, 'KeyI');
  assert.equal(clean({}, true).still, true);
});

test('a key given to one job is taken from the other', () => {
  const s = fresh();
  assert.ok(rebind(s, 'horn', 'KeyE'));
  assert.equal(actionFor(s, 'KeyE'), 'horn');
  assert.equal(actionFor(s, 'KeyH'), 'getin');
  assert.ok(!rebind(s, 'horn', 'Escape'));
  assert.equal(actionFor(s, 'ArrowUp'), 'up');
});

test('the first job explains itself, a step at a time, and then stops', () => {
  const g = createGame(MAP);
  const help = createHelp(g), steps = s => { for (let i = 0; i < s / DT; i++) stepGame(g, {}, DT); };
  assert.equal(help.next(DT, false).say, 'find');
  g.story.save.taught = 1;
  assert.equal(help.next(DT, false).say, 'next');
  const at = g.story.places.haunts.marjorie;
  Object.assign(g.person, { x: at.x + 1, y: at.y, px: at.x + 1, py: at.y });
  assert.equal(help.next(DT, false).say, 'talk');
  assert.equal(help.next(DT, true).say, 'take');
  g.story.accept(g.story.offers('marjorie')[0]);
  steps(0.2);
  const tip = help.next(DT, false);
  assert.equal(tip.say, 'car');
  assert.ok(tip.at);
  enterCar(g, g.cars[0]);
  steps(0.2);
  assert.equal(help.next(DT, false).say, 'drive');
  assert.equal(help.next(5, false).say, 'stuck');
  g.story.save.done = 1;
  assert.equal(help.next(DT, false), null);
});

test('the engine drops its revs at a gear change', () => {
  assert.ok(revs(8) < revs(6.9));
  for (const v of [5, 12, 20, 30]) assert.ok(revs(v, 0) < 0.45 && revs(v, 0) < revs(v, 1) - 0.2, `coasting at ${v}`);
  for (let v = 0; v < 60; v += 0.5) assert.ok(revs(v) > 0 && revs(v) <= 1);
});

test('there are as many jokes as the guide asks for', () => {
  const flat = k => LINES[k].grouped ? LINES[k].list.flat() : LINES[k].list;
  const count = (...k) => k.reduce((n, i) => n + flat(i).length, 0);
  assert.ok(count(1, 7, 8, 9) + SHOUTS.length + ARGUE.length + JACKED.length + YIELD.length >= 150, 'shouts');
  assert.ok(count(2) >= 60, 'conversations');
  assert.ok(count(5, 6, 10, 11, 12) >= 80, 'reactions');
  assert.ok(count(3) >= 20, 'dog owners');
  // a line's number goes to the others as one byte
  for (const k of Object.keys(LINES)) assert.ok(flat(k).length < 256);
  for (const line of Object.keys(LINES).flatMap(k => flat(k).flat())) assert.ok(line.length <= 60, line);
  for (const list of [ROAD_CLOSED]) assert.equal(new Set(list).size, list.length, 'a line twice');
  assert.ok(HELP.find.keys.includes('{key}') && SETTINGS_UI.actions.up);
});

test('the shops sell what they say, to somebody who can pay', () => {
  const g = createGame(MAP), t = g.trouble;
  const shops = g.story.places.shops, go = kind => { const s = shops.find(o => o.kind === kind); Object.assign(g.person, { x: s.x, y: s.y }); return s; };
  assert.equal(shops.length, 8, 'every named business is on the map');
  for (const s of shops) assert.ok(STOCK.some(i => i.at === s.kind));
  assert.ok(!buy(g, 'roll'), 'not at the counter');
  go('food');
  assert.equal(refusal(g, STOCK.find(s => s.id === 'roll')), 'full');
  t.hp = 20;
  assert.ok(buy(g, 'pasty'));
  assert.equal(t.hp, 80);
  assert.equal(t.money, 191);
  assert.ok(!buy(g, 'bat'), 'not sold here');
  go('sport');
  assert.ok(buy(g, 'bat'));
  assert.ok(t.weapons.state.have[WEAPON.bat]);
  assert.ok(!buy(g, 'bat'), 'one is enough');
  const at = go('tools');
  g.cars[0].hp = 30;
  Object.assign(g.cars[0], { x: at.x + 5, y: at.y });
  assert.ok(buy(g, 'kit'));
  assert.equal(g.cars[0].hp, 100);
  go('quiet');
  t.wanted.atLeast(2);
  t.money = 10;
  assert.ok(!buy(g, 'word'));
  t.money = 200;
  assert.ok(buy(g, 'word'));
  assert.equal(t.wanted.stars, 0);
});

test('a garage mends the car you drive on to it, for money', () => {
  const g = createGame(MAP), t = g.trouble, car = g.cars[0];
  assert.equal(g.story.places.garages.length, 3);
  enterCar(g, car);
  car.hp = 40;
  assert.equal(repairCar(g), 'away');
  Object.assign(car, g.story.places.garages[0], { vx: 0, vy: 0 });
  t.money = 5;
  assert.equal(repairCar(g), 'poor');
  t.money = 100;
  assert.equal(repairCost(car), 30);
  assert.equal(repairCar(g), 'done');
  assert.deepEqual([car.hp, t.money], [100, 70]);
  assert.equal(repairCar(g), 'fine');
});

test('losing the car loses a driving job, unless somebody else still has one', () => {
  const steps = [{ kind: 'goto', car: true, r: 3, at: { x: 0, y: 0 } }], one = { id: 1, x: 50, y: 0, foot: false, speed: 0, wrecked: true };
  const go = (list, st = steps) => { const s = startRun('train', 1, 1, 0); judge(s, st, list, 1, DT); return s.why; };
  assert.equal(go([one]), 'wrecked');
  assert.equal(go([one, { id: 2, x: 9, y: 0, foot: false, speed: 0 }]), '');
  assert.equal(go([one], [{ kind: 'collect', r: 3, points: [{ x: 0, y: 0 }] }]), '', 'a job done on foot goes on');
});

test('a wrecked car ends a race', () => {
  const g = createGame(MAP), run = s => { for (let i = 0; i < s / DT; i++) stepGame(g, {}, DT); };
  g.modes.race('dash');
  run(6);
  assert.ok(g.car);
  g.car.wreck = true;
  run(1);
  assert.equal(g.modes.state.why, 'wrecked');
});

// nothing else loads the page's own modules in Node, so a slip in one would only show in a browser
test('every script parses', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bucks-'));
  for (const f of readdirSync('js').filter(f => f.endsWith('.js'))) {
    const copy = join(dir, f.replace(/js$/, 'mjs'));
    copyFileSync(join('js', f), copy);
    execFileSync(process.execPath, ['--check', copy], { stdio: 'pipe' });
  }
  rmSync(dir, { recursive: true });
});

test('trains keep left, on their own tracks', () => {
  const t = createTrains(MAP);
  for (const d of [200, t.station, t.length - 200]) {
    const east = t.onTrack(d, 1), west = t.onTrack(d, -1);
    assert.ok(west.y - east.y > 2.8, 'the westbound is to the south');
  }
});

test('a failed mission can be had again from the start, and the log keeps count', () => {
  const g = createGame(MAP), story = g.story, at = story.places.haunts.marjorie;
  const run = () => { for (let i = 0; i < 5; i++) stepGame(g, {}, DT); };
  assert.equal(story.log().length, 6);
  assert.ok(story.log().every(m => !m.done && !m.active));
  story.start('train'); run();
  assert.equal(story.log().find(m => m.id === 'train').active, true);
  assert.ok(!story.retry('tea'), 'one at a time');
  story.quit(); run();
  enterCar(g, g.cars[0]);
  g.trouble.wanted.atLeast(2);
  assert.ok(story.retry('train'));
  run();
  assert.equal(g.car, null);
  assert.ok(Math.hypot(g.person.x - at.x, g.person.y - at.y) < 5);
  assert.equal(g.trouble.wanted.stars, 0);
  assert.equal(story.state.id, 'train');
});

test('you carry on where you left off, and a mission under way starts again', () => {
  const g = createGame(MAP);
  const gone = { x: g.world.map.pois.waitrose.x, y: g.world.map.pois.waitrose.y, lv: 0, driving: true, mission: null };
  assert.ok(resume(g, gone));
  for (const o of [g.person, g.cars[0]]) assert.ok(Math.hypot(o.x - gone.x, o.y - gone.y) < 60);
  assert.equal(whereNow(g).mission, null);
  const h = createGame(MAP);
  assert.ok(resume(h, { x: 0, y: 0, mission: 'tea' }));
  assert.equal(whereNow(h).mission, 'tea');
  assert.ok(!resume(createGame(MAP), null));
  assert.ok(!resume(createGame(MAP), { x: 1e9, y: 0 }));
});

test('bridges climb from the road at each end, and the camera choice is kept', () => {
  const g = createGame(MAP);
  surveyDecks(g.world);
  const e = g.world.map.edges.find(e => e.l && e.t === 'trunk'), n = e.p.length;
  assert.ok(heightAt(e.p[0], e.p[1], 1) < 0.2 && heightAt(e.p[n - 2], e.p[n - 1], 1) < 0.2, 'the ends meet the road');
  let top = 0;
  for (let i = 0; i + 3 < n; i += 2) for (let t = 0; t <= 1; t += 0.05) top = Math.max(top, heightAt(e.p[i] + (e.p[i + 2] - e.p[i]) * t, e.p[i + 1] + (e.p[i + 3] - e.p[i + 1]) * t, 1));
  assert.ok(top > DECK_Y - 0.3, `high enough for a train: ${top}`);
  assert.equal(heightAt(e.p[0], e.p[1], 0), 0);
  assert.equal(clean({ view: 'chase' }).view, 'chase');
  assert.equal(clean({ view: 'x' }).view, 'above');
});

test('a home-screen iPhone is filled to the bottom, and nothing else is stretched', () => {
  const phone = { width: 402, height: 874 };
  assert.equal(fullHeight(402, 812, phone, true), 874);
  assert.equal(fullHeight(402, 874, phone, true), 874);
  assert.equal(fullHeight(402, 700, phone, false), 700, 'in the browser');
  assert.equal(fullHeight(874, 402, phone, true), 402, 'on its side');
  assert.equal(fullHeight(402, 500, phone, true), 500, 'with the keyboard up');
});

test('the maps mark who has a mission, each race and the games', () => {
  const g = createGame(MAP);
  g.story.save.taught = 1;
  const kinds = () => marks(g).map(m => m.kind);
  assert.equal(kinds().filter(k => k === 'race').length, 3);
  for (const k of ['mission', 'cops', 'stunt']) assert.ok(kinds().includes(k), k);
  for (const m of marks(g)) assert.ok(LOOK[m.kind] && m.name && Number.isFinite(m.x + m.y), m.kind);
  assert.deepEqual(Object.keys(MODE_UI.legend), Object.keys(LOOK), 'each mark is explained');
  // once they are all done, only side jobs are left of the cast
  const jobs = kinds().filter(k => k === 'job').length;
  g.story.save.done = 63;
  assert.ok(!kinds().includes('mission'));
  const givers = Object.keys(g.story.places.haunts).filter(who => g.story.offers(who).some(o => o.kind !== 'mission'));
  assert.equal(kinds().filter(k => k === 'job').length, givers.length);
  assert.ok(givers.length >= jobs);
});

test('voices: everybody keeps one of their own, British ones first, and nobody reads out a honk', () => {
  const v = (name, lang, localService = true) => ({ name, lang, localService, voiceURI: name });
  const list = sortVoices([v('Samantha', 'en-US'), v('Zarvox', 'en-US'), v('Anna', 'de-DE'), v('Kate', 'en-GB'), v('Daniel', 'en_GB')]);
  assert.deepEqual(list.map(o => o.name), ['Daniel', 'Kate', 'Samantha']);
  assert.equal(voiceOf('marjorie', list).voice.name, 'Kate');
  assert.equal(voiceOf('walter', list).voice.name, 'Daniel');
  assert.equal(voiceOf('w3', list, 'f', { f: 'Samantha', m: 'Daniel' }).voice.name, 'Samantha');
  assert.equal(voiceOf('w3', list, 'm', { f: 'Samantha' }).voice.name, 'Daniel');
  assert.equal(voiceOf('w3', []).voice, null);
  const all = Array.from({ length: 30 }, (_, i) => voiceOf('w' + i, list));
  assert.ok(new Set(all.map(o => o.pitch)).size > 20 && all.every(o => o.pitch >= 0.65 && o.pitch <= 1.4));
  assert.deepEqual(voiceOf('w3', list), voiceOf('w3', list));
  assert.equal(aloud('HONK.'), ''); assert.equal(aloud('Hissssss.'), ''); assert.equal(aloud('Right. *slaps thighs* Better be off.'), 'Right.  Better be off.');
});

test('music: the right sort for what you are doing, a file for each song, and no chopping and changing', () => {
  const game = (more = {}, stars = 0) => ({ trouble: { wanted: { stars } }, ...more });
  assert.equal(moodOf(game(), 'title'), 'title');
  assert.equal(moodOf(game(), 'game'), null);
  assert.equal(moodOf(game({ car: { type: 'hatch' } }), 'game'), 'drive');
  assert.equal(moodOf(game({ car: { type: 'police' } }), 'game'), 'patrol');
  assert.equal(moodOf(game({ car: { type: 'police' } }, 3), 'game'), 'chase');
  assert.equal(moodOf(game({ modes: { on: true, state: { kind: 'gnome' } } }), 'game'), 'gnome');
  assert.equal(moodOf(game({ car: { type: 'hatch' } }, 5), 'paused'), null);
  for (const list of Object.values(MOODS)) for (const name of list) assert.ok(SONGS[name] && readFileSync(`music/${name}.mp3`).length > 1e5, name);
  const calm = settle();
  assert.equal(calm('drive', 1), null);
  assert.equal(calm(null, 1), null);
  assert.equal(calm('drive', 1), null);
  assert.equal(calm('drive', 1), 'drive');
  assert.equal(calm(null, 1), 'drive');
  assert.equal(calm('drive', 1), 'drive');
});

test('the car radio: a song, a few words, another song; and it waits while nobody is listening', () => {
  assert.ok(RADIO.news.length >= 12 && RADIO.adverts.length >= 12 && [...RADIO.lines, ...RADIO.news, ...RADIO.adverts].every(l => l.length <= 120));
  const played = [], spoken = [], radio = createRadio({ say: t => spoken.push(t), busy: () => false }, rng(5));
  const start = (name, at) => (played.push([name, at]), { src: {} }), stop = () => {};
  const listen = (seconds, on = true, low = false) => { for (let t = 0; t < seconds; t += 0.5) radio(on, 0.5, low, start, stop); };
  listen(10); listen(500, false); listen(1);
  assert.equal(played.length, 2);
  assert.equal(played[0][0], played[1][0]);                // the same song, where it had got to
  assert.ok(played[1][1] > played[0][1] + 9 && played[1][1] < played[0][1] + 11);
  listen(400);
  assert.ok(played.length >= 5 && Math.abs((played.length - 2) * 2 - spoken.length) <= 2 && spoken.length >= 8 && RADIO.adverts.includes(spoken[1]), `${played.length} ${spoken.length}`);
  assert.ok(played.slice(2).every(([name, at], i) => at === 0 && name !== played[i + 1][0]));
  listen(200, true, true);
  assert.equal(spoken.length, new Set(spoken).size);
  const car = { car: { type: 'hatch' } };
  assert.ok(tuned(car, 'game', { radio: true }) && !tuned(car, 'paused', { radio: true }) && !tuned({}, 'game', { radio: true }) && !tuned(car, 'game', { radio: false }));
});

test('the siren has a switch, in a parked police car and in one taken from the police, and friends hear of it', () => {
  const g = createGame(MAP), car = g.cars.find(c => c.type === 'police');
  enterCar(g, car);
  assert.ok(!sirenOn(car));
  setSiren(car, true); assert.ok(sirenOn(car));
  car.driver = null; assert.ok(!sirenOn(car));
  const taken = { type: 'fire', driver: 'player', ai: { line: 3 } };
  setSiren(taken, false); assert.ok(!sirenOn(taken) && taken.ai.line === 2);
  const hatch = { type: 'hatch', driver: 'player' };
  setSiren(hatch, true); assert.ok(!sirenOn(hatch));
  assert.ok(unpack(pack({ time: 0, x: 0, y: 0, a: 0, lv: 0, siren: true })).siren);
});

test('a car pulling over for a siren stops saying so once you take it', () => {
  const game = createGame(MAP);
  startTraffic(game);
  for (let i = 0; i < 240 && !game.traffic.active().length; i++) stepGame(game, {}, DT);
  game.cars.length = 0;
  const c = game.traffic.active()[0];
  Object.assign(c, { vx: 0, vy: 0 });
  c.ai.yielding = 1.5;
  Object.assign(game.person, { x: c.x, y: c.y, lv: c.lv });
  assert.ok(getInOrOut(game) && game.car === c, 'did not get in');
  assert.equal(c.ai.yielding, 0);
});

// a word taken out of the text files leaves "undefined" on screen
test('every story word the page asks for is there', () => {
  for (const f of readdirSync('js').filter(f => f.endsWith('.js'))) {
    for (const [, key] of readFileSync(join('js', f), 'utf8').matchAll(/STORY_UI\.(\w+)/g)) assert.ok(STORY_UI[key] !== undefined, `${f}: ${key}`);
  }
  for (const [id, m] of Object.entries(MISSIONS)) assert.ok(m.done, id);
});

test('five jobs are open from the start and the last waits for them', () => {
  const g = createGame(MAP), open = () => ['marjorie', 'joan', 'walter', 'clive', 'desmond']
    .flatMap(who => g.story.offers(who)).filter(o => o.kind === 'mission').map(o => o.id);
  g.story.save.taught = 1;
  assert.deepEqual(open().sort(), ['five', 'model', 'range', 'tea', 'train']);
  g.story.save.done = 31;
  assert.ok(open().includes('orders'));
});

test('every sound has its recording, in the offline copy too, and they fade and move to the side as they should', () => {
  const sw = readFileSync('sw.js', 'utf8'), made = readdirSync('sounds').filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4));
  assert.deepEqual([...new Set(recordings())].sort(), made.sort());
  for (const name of made) assert.ok(new RegExp(`\\b${name}\\b`).test(sw), `${name} is not in sw.js`);
  assert.ok(placed(5, 0, 50, 0).loud > placed(30, 0, 50, 0).loud);
  assert.equal(placed(60, 0, 50, 0).loud, 0);
  assert.ok(placed(20, 0, 50, 0).pan > 0 && placed(-20, 0, 50, 0).pan < 0);
});

test('engines rise with the revs and never stretch a recording far', () => {
  for (const kind of Object.keys(ENGINES)) {
    let last = 0;
    for (let r = 0.25; r <= 1; r += 0.05) {
      const m = mixOf(kind, r);
      assert.ok(m.idle.rate > last, kind); last = m.idle.rate;
      for (const part of [m.idle, m.run]) if (part.loud > 0.3) assert.ok(part.rate > 0.4 && part.rate < 2.3, `${kind} ${r.toFixed(2)} ${part.rate}`);
    }
  }
  assert.ok(Object.values(ENGINE_OF).every(k => ENGINES[k]));
});

test('leaving part way through the tutorial brings a question, not the whole welcome', () => {
  assert.equal(opening({ taught: 0, done: 0 }, null), 'new');
  assert.equal(opening({ taught: 0, done: 0 }, { x: 1, y: 1 }), 'ask');
  assert.equal(opening({ taught: 1, done: 0 }, { x: 1, y: 1 }), null);
  assert.equal(opening({ taught: 0, done: 1 }, { x: 1, y: 1 }), null);
});

test('the clock by the map', () => {
  assert.deepEqual(handsAt(15.5), { hour: 105, minute: 180 });
  assert.equal(timeOf(9.1), '9:06');
  assert.equal(timeOf(23.9999), '23:59');
});

test('the detail level is remembered, and one that keeps failing is left alone for a few days', () => {
  let kept = null, at = 1e12;
  const store = { read: () => kept && { ...kept }, write: d => { kept = d; } }, applied = [];
  const visit = () => createQuality(4, l => applied.push(l), store, () => at);
  const play = (q, ms, seconds) => { for (let t = 0; t < seconds * 1000; t += ms) { q.frame(ms); at += ms; } };
  let q = visit();
  assert.deepEqual(applied, []);
  play(q, 40, 7);
  const low = q.level;
  assert.ok(low > 0);
  q = visit();
  assert.equal(applied.at(-1), low);                 // starts where it left off
  play(q, 16.7, 30);
  assert.equal(q.level, low - 1);                    // quick for a while: up one
  play(q, 40, 2);
  assert.equal(q.level, low);
  play(q, 16.7, 60);
  q = visit(); play(q, 16.7, 60);
  assert.equal(q.level, low);                        // it has had its chance
  at += 4 * 24 * 3600e3;
  q = visit(); play(q, 16.7, 30);
  assert.equal(q.level, low - 1);
  for (const bad of [{ level: 9 }, { level: 'x' }, { level: -1 }, 5, { firm: 1e15 }]) { kept = bad; assert.equal(visit().level, 0); }
});

await run('polish');
