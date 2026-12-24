// Start-up and the fixed 60-steps-a-second loop.
import { watchHeight } from './screen.js';
import { UI, LOADING, LOAD_STEPS } from './text.js';
import { createGame, stepGame, getInOrOut, startTraffic, spillLoad, honked, stepStreets, moveStreets } from './game.js';
import { createRenderer, LEVELS } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createQuality } from './quality.js';
import { unlock, hush } from './audio.js';
import { createMusic } from './music.js';
import { createHearing } from './heard.js';
import { createEngines } from './engines.js';
import { createSettingsView } from './settingsview.js';
import { settings, keep, keyName } from './settings.js';
import { TIPS, RADIO, FIRST } from './noticetext.js';
import { createShopHud } from './shophud.js';
import { askCharacter } from './charscreen.js';
import { atShop, repairCar, repairCost } from './shop.js';
import { CAR_UI } from './noticetext.js';
import { createTroubleHud } from './troublehud.js';
import { createShare } from './share.js';
import { createLobby } from './lobby.js';
import { createFriends } from './friends.js';
import { VERSION, BUILD } from './version.js';
import { createWake } from './wake.js';
import { DAY } from './daynight.js';
import { createStoryHud } from './storyhud.js';
import { createModeHud } from './modehud.js';
import { createClockFace } from './clockface.js';
import { createInvite } from './invite.js';
import { showKeys } from './keyhints.js';
import { helpText } from './storyhud.js';
import { createWelcome } from './welcome.js';
import { keyOf } from './lockon.js';
import { load, store, fresh, loadWhere, storeWhere, clearWhere } from './save.js';
import { MAKER, STORY_UI } from './storytext.js';
import { hasRadio } from './radio.js';
import { setSiren, sirenOn, hasSiren } from './units.js';
import { VEHICLE_JOBS } from './missiondata.js';
import { running } from './missions.js';
import { LESSON } from './lesson.js';
import { whereNow, resume, opening } from './resume.js';
import { createUpdateCheck, createRestart, CHECK } from './update.js';

const STEP = 1 / 60;
const NEW_GAME = 'bucks.newgame';     // set across the reload that starts one from the main menu
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

watchHeight();
let ready = false, broken = false;
const music = createMusic();
function broke(e) {
  // never got going: stay on the loading screen and offer another go
  if (!ready) {
    $('loadline').textContent = `${UI.broke} (${e?.message || e})`;
    loader.stuck();
    return;
  }
  // the game has stopped: the only way on is to start it again
  if (!broken) {
    broken = true;
    $('play').textContent = UI.tryAgain;
    $('play').addEventListener('click', e => { e.stopImmediatePropagation(); location.reload(); }, true);
    for (const id of ['newgame', 'friends', 'lobby', 'rejoin']) $(id).hidden = true;
  }
  $('title').hidden = false;
  $('tap').hidden = true;
  $('loading').textContent = `${UI.broke} (${e?.message || e})`;
}
addEventListener('error', e => broke(e.error || e.message));
addEventListener('unhandledrejection', e => broke(e.reason));

for (const el of document.querySelectorAll('[data-text]')) el.textContent = UI[el.dataset.text];
$('version').textContent = `v${VERSION} · ${new Date(BUILD).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
$('loadline').textContent = LOADING[Math.floor(Math.random() * LOADING.length)];
// something to know about the game while you wait, and another every few seconds
let tipped = -9e9, tipNumber = Math.floor(Math.random() * TIPS.length);
function newTip() {
  if (performance.now() - tipped < 3500) return;
  tipped = performance.now();
  const tip = TIPS[tipNumber++ % TIPS.length], text = typeof tip === 'string' ? tip : tip[matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'];
  $('loadtip').textContent = text.replace(/\{(\w+)\}/g, (_, action) => keyName(settings.keys[action]));
}
newTip();
const tipping = setInterval(() => { if ($('loader').hidden) clearInterval(tipping); else newTip(); }, 500);

// a newer build on the site? start again with it, once nobody would lose anything by it (see `busy` in start)
let busy = () => !broken, doing = () => 'menu';
const restart = createRestart({ busy: late => busy(late), go(remember) {
  remember(doing());
  $('loadline').textContent = UI.newUpdate;
  $('loadtip').textContent = '';
  $('loader').hidden = false;
  loader.at(0.1);
  setTimeout(() => location.reload(), 1500);      // long enough to read it
} });
const before = restart.returned();
if (before) $('loadline').textContent = UI.newUpdate;
const updates = createUpdateCheck(restart.found);
setInterval(restart.step, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updates.look(); });
addEventListener('online', () => updates.look());
setInterval(() => updates.look(), CHECK.every);
setTimeout(() => updates.look(), 8000);

// move the bar on, and let it be drawn before the next heavy piece of work
const STAGES = { roads: 0.6, ground: 0.72, trees: 0.8, buildings: 0.84, people: 0.88, light: 0.94 };      // where on the bar each begins
const times = [];      // [stage, when it began], to see what takes the time
function reach(stage, { n = 0, done = 0 } = {}) {
  const [what, count] = LOAD_STEPS[stage], at = Object.values(STAGES), i = Object.keys(STAGES).indexOf(stage), number = v => v.toLocaleString('en-GB');
  loader.at(STAGES[stage] + (n ? done / n : 0) * ((at[i + 1] || 1) - STAGES[stage]));
  loader.say(what, count.replace('{n}', number(n)).replace('{done}', number(done)));
  newTip();
  music(null, 'title', 0, false);
  if (times.at(-1)?.[0] !== stage) times.push([stage, Math.round(performance.now())]);
  return new Promise(go => requestAnimationFrame(() => setTimeout(go)));
}
start();

// keep a copy for playing with no signal (?sw tries it on a test server)
if (location.protocol === 'https:' || params.has('sw')) navigator.serviceWorker?.register('sw.js').catch(() => {});

async function start() {
  loader.downloaded();
  const stayAwake = createWake();
  if (!window.MAP) return loader.stuck();      // the map never arrived
  await reach('roads', { n: window.MAP.edges.length });
  const game = createGame(window.MAP, load());
  const view = await createRenderer($('game'), game, reach);
  const input = createInput(document.body);
  const hud = createHud(game, () => tales.guide);
  const trouble = createTroubleHud(game);
  const tales = createStoryHud(game, view, { say: trouble.say, caught: trouble.caught, open: () => trouble.open, offer: trouble.offer });
  const sport = createModeHud(game, { caught: trouble.caught, closeMap: () => hud.toggleMap(false), goTo: hud.goTo, say: trouble.say, scored: () => lobby.refresh() });
  const clockFace = createClockFace(game);
  const invite = createInvite(game, trouble.say);
  const quality = createQuality(LEVELS.length, view.setQuality);
  const prefs = createSettingsView(game, { lesson: () => { hud.toggleMap(false); unpause(); teach(null); } }), shop = createShopHud(game);
  const engines = createEngines(game);
  startTraffic(game);
  // ?fair brings the Charter Fair to town
  if (params.has('fair')) game.fair.force = true;
  // ?hour=22 starts the clock at that time of day
  // on your own, the time carries on from when you left, and the first time is what it really is; a room keeps its own clock
  const today = new Date(), left = loadWhere()?.clock;
  game.clock = Number.isFinite(left) && !params.has('hour') ? left : +(params.get('hour') ?? today.getHours() + today.getMinutes() / 60) / 24 * DAY.seconds;

  const hearing = createHearing(game);

  showKeys();
  const welcome = createWelcome();
  let stationTimer = 0;
  const station = document.querySelector('#station');
  let roaming = false;      // whether the traffic and people have gone with the camera behind the menus
  let playing = false, last = performance.now(), owed = 0;
  // an iPhone leaves sound stopped after you switch away: the next touch brings it back
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(type, () => unlock(), true);
  addEventListener('resize', () => { view.resize(); hud.resize(); });

  // you make a character once, the first time you play, and are offered the same one again when you start a new game
  const save = game.story.save;
  const make = (then, from) => askCharacter(from, made => { Object.assign(save, made, { made: 1 }); store(save); then(); });
  const withYou = then => save.made ? then() : make(then, { ...save, name: save.name || lobby.before });
  const begin = () => withYou(go);
  function startAgain() {
    make(() => {
      const { money, done, gnomes, dog, jobs, taught } = fresh();
      Object.assign(save, { money, done, gnomes, dog, jobs, taught });
      game.trouble.money = money;
      game.story.pets.delete('mine');
      store(save);
      clearWhere();
      settings.view = 'above';      // the camera as it first was, whatever you have changed it to since
      keep();
      if (!playing) return enter();
      // a game is waiting behind the menu: only loading afresh clears all of it away
      playing = false;
      try { sessionStorage.setItem(NEW_GAME, '1'); } catch { /* private browsing */ }
      location.reload();
    }, save);      // as you were last time, to keep or to change
  }
  function enter() {
    unlock();
    stayAwake();
    // on your own, you carry on from where you left off
    const where = loadWhere();
    if (!game.share.id) resume(game, where);
    comeBack();
    // a new game opens with a welcome and the tutorial; a room gets straight on
    const how = game.share.id || lobby.inRoom() || game.story.step || before === 'playing' ? null : opening(save, where);
    if (how) teach(save.name, how === 'ask');
    playing = true;
    setInterval(keepPlace, 2000);
    toGame();
  }
  /** The welcome, and then Marjorie has the tutorial for them, if they want it. With no name, it is being played again. back: they left part way through it, so only ask. */
  function teach(name, back = false) {
    document.body.classList.add('welcoming');
    welcome[back ? 'ask' : 'show'](name, play => {
      document.body.classList.remove('welcoming');
      input.actions.length = 0;
      unlock();
      if (play) { if (back || name === null) game.story.relearn(); }
      else if (!save.taught) { save.taught = 1; store(save); trouble.say(STORY_UI.skipped, 5); }
    });
  }
  let learnt = false;      // the tutorial is just done, and its card is still up
  /** Then how the rest of the game works. */
  function more() {
    learnt = false;
    document.body.classList.add('welcoming');
    welcome.more(() => { document.body.classList.remove('welcoming'); input.actions.length = 0; });
  }
  /** From the streets behind the menus to your own. */
  function comeBack() {
    if (!game.tour) return;
    game.tour = null;
    if (roaming) moveStreets(game);
    roaming = false;
  }
  function toGame() {
    atMenu = false;
    $('title').hidden = true;
    document.body.classList.add('playing');
    input.actions.length = 0;
  }
  // Start or Carry on: into the game, or back into the one left waiting behind the main menu
  const go = () => {
    if (!playing) return enter();
    if (!atMenu) return;
    unlock();
    paused = false;
    comeBack();
    toGame();
  };
  // where to carry on from, in case the game is closed
  const keepPlace = () => { if (playing && !welcome.open) storeWhere(whereNow(game)); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) keepPlace(); });
  addEventListener('pagehide', keepPlace);
  // The pause card stops the game. In a room the others carry on, so only your own hands come off.
  let paused = false, atMenu = false;
  function pause() {
    hush();
    paused = !game.share.id;
    $('pausedline').textContent = game.share.id ? UI.pausedRoom : UI.pausedLine;
    $('paused').hidden = false;
    input.actions.length = 0;
    $('resume').focus();
  }
  function unpause() {
    paused = false;
    $('paused').hidden = true;
    input.actions.length = 0;
    unlock();
  }
  // the title screen again, with the game waiting behind it
  function toMenu() {
    keepPlace();
    lobby.leave();
    $('rejoin').hidden = true;
    lobby.rooms();
    hush();
    hud.toggleMap(false);
    paused = atMenu = true;
    $('paused').hidden = true;
    document.body.classList.remove('playing');
    play.textContent = UI.carryOnGame;
    play.classList.remove('second');
    again.hidden = !save.made;
    $('lobby').hidden = true;
    $('title').hidden = false;
    play.focus();
  }
  // Hidden, minimised or behind another window, the game stops and so does all sound. In a room
  // there is no card, and the sound comes back when you do.
  let behind = false;
  const away = () => {
    behind = true;
    hush();
    if (playing && !atMenu && !game.share.id && !paused) pause();
  };
  const back = () => { behind = document.hidden; if (playing && !atMenu && $('paused').hidden && !document.hidden) unlock(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) away(); else back(); });
  addEventListener('blur', away);
  addEventListener('focus', back);
  $('resume').addEventListener('click', unpause);
  $('mainmenu').addEventListener('click', toMenu);

  let lobby = null;
  game.share = createShare(game, data => lobby.send(data));
  const drawFriends = createFriends(view, game);
  let spread = false;
  lobby = createLobby(game.share, () => { spread = false; go(); }, { ready: withYou, get name() { return save.name; }, wins: id => ({ n: game.modes.winsOf(id), crown: game.modes.leads(id) }), get board() { return game.modes.board; }, seat: board => game.modes.seat(board) });

  const play = $('play');
  if (save.made && !lobby.offered) play.textContent = UI.carryOnGame;      // a game is under way
  play.hidden = false;
  $('friends').hidden = false;
  (lobby.offered || play).focus();
  play.addEventListener('click', begin);
  const again = $('newgame');
  again.hidden = !save.made;
  again.textContent = MAKER.newGame;
  const sure = $('sure'), [wipe, keepIt] = sure.querySelectorAll('button');
  $('suretitle').textContent = MAKER.sureTitle;
  $('surewords').textContent = MAKER.newSure;
  wipe.textContent = MAKER.sureYes; keepIt.textContent = MAKER.sureNo;
  again.addEventListener('click', () => { sure.showModal(); keepIt.focus(); });
  wipe.addEventListener('click', () => { sure.close(); startAgain(); });
  keepIt.addEventListener('click', () => sure.close());
  sure.addEventListener('click', e => { if (e.target === sure) sure.close(); });      // outside the card
  sure.addEventListener('keydown', e => e.stopPropagation());      // the game's own keys would swallow Enter

  /** Before the menu, one tap: until there has been one, browsers allow no sound. */
  function first() {
    const cover = $('tap'), button = cover.querySelector('button');
    button.textContent = FIRST[matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'];
    const on = e => {
      if (e.type === 'keydown') { if (e.key === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopImmediatePropagation(); }
      removeEventListener('keydown', on, true);
      cover.hidden = true;
      $('title').hidden = false;
      (lobby.offered || play).focus();
    };
    cover.addEventListener('click', on, { once: true });
    addEventListener('keydown', on, true);
    $('title').hidden = true;
    cover.hidden = false;
    button.focus();
  }

  let onSomebody = false;       // the mouse went down on a person, not on the ground
  let swing = false, freeze = 0;

  function act(action) {
    if (action === 'getin' && game.modes.held) return;
    if (prefs.isOpen || welcome.open) return;
    if (!$('paused').hidden) { if (action === 'pause' || action === 'closemap') unpause(); return; }
    // Escape closes whatever is open; with nothing open, it pauses
    if (action === 'pause' || (action === 'closemap' && !(hud.mapOpen || trouble.open || tales.open || sport.open || shop.isOpen))) return pause();
    if (action === 'camera') { settings.view = settings.view === 'chase' ? 'above' : 'chase'; keep(); }
    else if (action === 'games') sport.menu();
    else if (action === 'getin') {
      if (game.story.nearCast()) tales.meet(game.story.nearCast());
      else if (atShop(game)) { shop.open(); hearing.shop(); }
      else getInOrOut(game);
    } else if (action === 'job') tales.startJob();
    else if (action === 'repair' && game.car) {
      const price = repairCost(game.car), how = repairCar(game);
      if (how === 'done') hearing.fixed();
      if (CAR_UI[how]) trouble.say(CAR_UI[how].replace('{n}', price), 4);
    }
    else if (action === 'map') { hud.toggleMap(); game.story.lesson.looked(); }
    else if (action === 'closemap') { hud.toggleMap(false); tales.close(); sport.menu(false); shop.open(false); }
    else if (action === 'attack') swing = true;
    else if (action === 'lock') { if (!game.car) game.trouble.lock.next({ ...game.person, id: game.share?.id || 1 }, game.trouble.targets()); }
    else if (action === 'weapon') trouble.menu();
    else if (action === 'closearms') trouble.menu(false);
    else if (action.startsWith('pick') && tales.open) tales.choose(+action.slice(4) - 1);
    else if (action.startsWith('pick')) trouble.pick(+action.slice(4) - 1);
    else if (action === 'radio' && hasRadio(game)) {
      settings.radio = !settings.radio;
      hearing.radio(settings.radio);
      keep();
      station.textContent = settings.radio ? RADIO.on : RADIO.off;
      station.hidden = false;
      clearTimeout(stationTimer);
      stationTimer = setTimeout(() => { station.hidden = true; }, 2500);
    } else if (action === 'siren' && game.car) setSiren(game.car, !sirenOn(game.car));
    else if (action === 'horn' && game.car) { hearing.horn(); game.share.horn(); honked(game, game.car.x, game.car.y); }
  }

  function frame(now) {
    const ms = Math.max(0, now - last), dt = Math.min(ms / 1000, 0.1);
    last = now;
    let controls = input.read(!!game.car);
    if (playing && !atMenu) for (const a of input.actions.splice(0)) act(a);
    else input.actions.length = 0;
    const hushed = !playing || paused || welcome.open || tales.stopped || hud.mapOpen || prefs.isOpen;
    clockFace();
    hearing.listen(view.view.yaw);
    engines(hushed, dt);
    music(game, !playing || atMenu ? 'title' : paused && !prefs.isOpen ? 'paused' : 'game', dt);
    view.view.idle = hushed;
    // behind the menus, a look round the town
    Object.assign(view.view, { touring: !playing || atMenu, tick: dt });
    if (view.view.cut) {
      view.view.cut = false;
      // the streets come alive wherever the camera goes, unless a job or a chase is waiting for you to come back to it
      if (!playing || !(game.story.step || game.modes.on || game.trouble.wanted.stars || game.share.id)) { roaming = true; moveStreets(game); }
    }
    if (atMenu && roaming) {
      for (owed = Math.min(owed + dt, 5 * STEP); owed >= STEP; owed -= STEP) stepStreets(game, STEP);
      view.draw(owed / STEP, dt);
      requestAnimationFrame(frame);
      return;
    }
    if (learnt && !trouble.open && !tales.open && !paused) more();
    if (paused || welcome.open || tales.stopped) {
      view.draw(owed / STEP, 0);
      requestAnimationFrame(frame);
      return;
    }
    if (!playing || !$('paused').hidden || hud.mapOpen || trouble.open || tales.open || sport.open || prefs.isOpen || shop.isOpen) { controls = {}; swing = false; }
    // on the grid: no jumping the start
    if (game.modes.held) controls = {};
    // seen from behind, or from a car that the town turns round, the stick means "that way on the screen"
    if ((view.view.chase || game.ride) && !game.car && controls.mx !== undefined) {
      const { mx, my } = controls, cos = Math.cos(view.view.yaw), sin = Math.sin(view.view.yaw);
      controls.mx = mx * cos + my * sin; controls.my = my * cos - mx * sin;
    }
    // tapped or clicked on somebody: they are who you mean from now on
    for (const tap of input.taps.splice(0)) {
      if (!playing || game.car || controls.mx === undefined) continue;
      const on = view.pick(game.trouble.targets().filter(o => keyOf(o) && !(o.player && game.modes.secret(o.player.id, o.player.person))), tap.x, tap.y);
      if (on) { game.trouble.lock.choose(on); navigator.vibrate?.(12); }
      onSomebody = !!on;
    }
    if (!input.aiming) onSomebody = false;
    const aim = controls.aimAt && !onSomebody && view.groundAt(controls.aimAt.x, controls.aimAt.y), me = game.person;
    game.trouble.aimAt = aim ? Math.atan2(aim.y - me.y, aim.x - me.x) : null;
    if (playing && (swing || controls.attack)) game.trouble.attack = true;
    // everything stops dead for an instant when a blow lands (never in a room: the clocks must agree)
    freeze -= dt;
    owed = freeze > 0 ? 0 : Math.min(owed + dt, 5 * STEP);
    while (owed >= STEP) {
      owed -= STEP;
      stepGame(game, controls, STEP);
      swing = false;
      hearing.step();
      if (game.car?.jolt) { game.car.jolt = 0; view.jolt(); }
      for (const e of game.events) {
        view.effect(e);
        hearing.event(e);
        if (e.type === 'thwack' && e.yours && !settings.still) { if (!game.share.id) freeze = 0.055; navigator.vibrate?.(18); }
        if (e.type === 'hurt' && !settings.still) navigator.vibrate?.(35);
        trouble.event(e);
        tales.event(e);
        if (e.type === 'story' && e.what === 'won' && e.id === LESSON.id) learnt = true;
      }
      for (const e of game.share.step(now - owed * 1000, game.events)) {
        if (e.type === 'horn') {
          hearing.event(e);
          honked(game, e.x, e.y, e.from);
        } else if (e.type === 'struck') game.trouble.landed(e.hit, e.from);
        else if (e.type === 'shot') game.trouble.weapons.show(e.shot);
        else if (e.type === 'honk') hearing.event(e);
        else if (e.type === 'spill') spillLoad(game, e.car);
        else view.effect(e);
      }
      // so that four people don't start out standing inside each other
      if (!spread && game.share.id) {
        spread = true;
        if (!game.car && Math.hypot(game.person.x - game.start.person.x, game.person.y - game.start.person.y) < 1) {
          const a = game.start.car.a, d = (game.share.id - 1) * 1.3;
          game.person.x = game.person.px = game.person.x + Math.cos(a) * d;
          game.person.y = game.person.py = game.person.y + Math.sin(a) * d;
        }
      }
    }
    drawFriends(owed / STEP);
    view.routeLine(hud.line);
    view.draw(owed / STEP, dt);
    // said once, the first time each matters
    const tell = (bit, key) => { if (!(settings.told & bit)) { settings.told |= bit; keep(); trouble.say(helpText(key), 7); } };
    if (playing && !game.car && game.trouble.lock.state.at && game.trouble.weapons.state.swing > 0) tell(2, 'lock');
    if (playing && game.car && !game.modes.on && game.story.save.taught) {
      if (VEHICLE_JOBS[game.car.type]) tell(4, 'job'); else if (hasSiren(game.car)) tell(8, 'siren');
    }
    trouble.update(dt);
    tales.update(dt);
    sport.update();
    invite.update();
    shop.update();
    hud.update(dt);
    hud.frame(ms, view.view.level, LEVELS.length, settings.fps || params.has('fps'));
    if (playing) quality.frame(ms - view.town.rising.spent);      // building the town is no reason to lower the detail
    requestAnimationFrame(frame);
  }
  // the first picture is the slowest: keep the screen up until it is done
  await reach('light');
  view.view.touring = true;
  view.draw(0, 0);
  loader.at(1);
  times.push(['done', Math.round(performance.now())]);
  ready = true;
  let straightIn = false;
  try { straightIn = !!sessionStorage.getItem(NEW_GAME); sessionStorage.removeItem(NEW_GAME); } catch { /* private browsing */ }
  // a new build waits for the end of a job, a race, a chase, a room, or anything open on the screen
  // (but a job left lying holds it up only so long: it starts again beside whoever gave it)
  busy = late => !broken && (game.share.id || lobby.inRoom() || !$('select').hidden || !$('lobby').hidden || sure.open || prefs.isOpen || game.modes.on
    || (playing && !late && (learnt || running(game.story.state) || game.trouble.wanted.stars || welcome.open || tales.open || sport.open || shop.isOpen || trouble.open)));
  doing = () => { keepPlace(); return !playing || atMenu ? 'menu' : paused ? 'paused' : running(game.story.state) && game.story.state.id === LESSON.id ? 'lesson' : 'playing'; };
  if (straightIn || (before && before !== 'menu')) enter(); else first();
  if (before === 'paused') pause();
  loader.done();
  last = performance.now();
  requestAnimationFrame(frame);
  window.bucks = { game, view, times };      // handy when testing
}
