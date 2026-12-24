// Start-up and the fixed 60-steps-a-second loop.
import { watchHeight } from './screen.js';
import { NAME, UI, LOADING } from './text.js';
import { createGame, stepGame, getInOrOut, startTraffic, spillLoad, honked } from './game.js';
import { createRenderer, LEVELS } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createQuality } from './quality.js';
import { unlock, hush, horn, crash, splash, alarm, beep, bark, siren, whoosh, smack, footstep, boom, fanfare } from './audio.js';
import { createEngines } from './engines.js';
import { createSettingsView } from './settingsview.js';
import { settings, keep } from './settings.js';
import { createShopHud } from './shophud.js';
import { askCharacter } from './charscreen.js';
import { atShop, repairCar, repairCost } from './shop.js';
import { CAR_UI } from './noticetext.js';
import { createTroubleHud } from './troublehud.js';
import { sirenOn } from './units.js';
import { createShare } from './share.js';
import { createLobby } from './lobby.js';
import { createFriends } from './friends.js';
import { VERSION, BUILD } from './version.js';
import { createWake } from './wake.js';
import { DAY } from './daynight.js';
import { createStoryHud } from './storyhud.js';
import { createModeHud } from './modehud.js';
import { createInvite } from './invite.js';
import { showKeys } from './keyhints.js';
import { helpText } from './storyhud.js';
import { LESSON } from './lesson.js';
import { createWelcome } from './welcome.js';
import { keyOf } from './lockon.js';
import { load, store, fresh, loadWhere, storeWhere, clearWhere } from './save.js';
import { MAKER, STORY_UI } from './storytext.js';
import { whereNow, resume } from './resume.js';
import { createUpdateCheck, CHECK } from './update.js';

const STEP = 1 / 60;
const NEW_GAME = 'bucks.newgame';     // set across the reload that starts one from the main menu
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

watchHeight();
let ready = false, broken = false;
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
  $('loading').textContent = `${UI.broke} (${e?.message || e})`;
}
addEventListener('error', e => broke(e.error || e.message));
addEventListener('unhandledrejection', e => broke(e.reason));

for (const el of document.querySelectorAll('[data-text]')) el.textContent = el.dataset.text === 'name' ? NAME : UI[el.dataset.text];
$('version').textContent = `v${VERSION} · ${new Date(BUILD).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
$('loadline').textContent = LOADING[Math.floor(Math.random() * LOADING.length)];
loader.at(0.65);

// a newer build on the site? offer it (a reload fetches the whole game afresh)
let later = false;
const updates = createUpdateCheck(() => { if (!later) $('update').hidden = false; });
// the old page stays up while the new one is fetched, so say that something is happening
$('updatenow').addEventListener('click', () => {
  $('update').hidden = true;
  $('loader').hidden = false;
  loader.at(0.1);
  location.reload();
});
$('updatelater').addEventListener('click', () => { later = true; $('update').hidden = true; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { later = false; updates.look(); } });
addEventListener('online', () => updates.look());
setInterval(() => updates.look(), CHECK.every);
setTimeout(() => updates.look(), 8000);

// move the bar on, and let it be drawn before the next heavy piece of work
const reach = n => new Promise(done => { loader.at(n); requestAnimationFrame(() => setTimeout(done, 30)); });
start();

// keep a copy for playing with no signal (?sw tries it on a test server)
if (location.protocol === 'https:' || params.has('sw')) navigator.serviceWorker?.register('sw.js').catch(() => {});

async function start() {
  await reach(0.7);
  const stayAwake = createWake();
  if (!window.MAP) return loader.stuck();      // the map never arrived
  const game = createGame(window.MAP, load());
  await reach(0.78);
  const view = createRenderer($('game'), game);
  await reach(0.94);
  const input = createInput(document.body);
  const hud = createHud(game, params.has('fps') ? {} : null, () => tales.guide);
  const trouble = createTroubleHud(game);
  const tales = createStoryHud(game, view, { say: trouble.say, caught: trouble.caught, open: () => trouble.open, offer: trouble.offer });
  const sport = createModeHud(game, { caught: trouble.caught, closeMap: () => hud.toggleMap(false), scored: () => lobby.refresh() });
  const invite = createInvite(game, trouble.say);
  const quality = createQuality(LEVELS.length, view.setQuality);
  if (params.has('fps')) $('fps').hidden = false;
  const prefs = createSettingsView(game, { lesson: () => { hud.toggleMap(false); unpause(); teach(null); } }), shop = createShopHud(game);
  const engines = createEngines(game);
  startTraffic(game);
  // ?fair brings the Charter Fair to town
  if (params.has('fair')) game.fair.force = true;
  // ?hour=22 starts the clock at that time of day
  // on your own, the day starts at the time it really is; a room keeps its own clock
  const today = new Date();
  game.clock = +(params.get('hour') ?? today.getHours() + today.getMinutes() / 60) / 24 * DAY.seconds;

  let beeped = 0;
  const earshot = e => { const me = game.car || game.person; return Math.hypot(e.x - me.x, e.y - me.y); };
  function honk(e) {
    const d = earshot(e);
    if (d < 50 && performance.now() - beeped > 700) { beeped = performance.now(); beep(1 - d / 60); }
  }

  showKeys();
  const welcome = createWelcome();
  let playing = false, last = performance.now(), owed = 0;
  // an iPhone leaves sound stopped after you switch away: the next touch brings it back
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(type, () => playing && !atMenu && unlock(), true);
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
    if (!game.share.id) resume(game, loadWhere());
    // a new game opens with a welcome and the tutorial; a room gets straight on
    const under = game.story.state?.id === LESSON.id && !!game.story.step;
    if (!game.share.id && !lobby.inRoom() && !save.taught && !save.done && !under && !game.story.step) teach(save.name);
    playing = true;
    setInterval(keepPlace, 2000);
    toGame();
  }
  /** The welcome, and then Marjorie has the tutorial for them, if they want it. With no name, it is being played again. */
  function teach(name) {
    document.body.classList.add('welcoming');
    welcome.show(name, play => {
      document.body.classList.remove('welcoming');
      input.actions.length = 0;
      unlock();
      if (play) { if (name === null) game.story.relearn(); }
      else if (!save.taught) { save.taught = 1; store(save); trouble.say(STORY_UI.skipped, 5); }
    });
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
    toGame();
  };
  // where to carry on from, in case the game is closed
  const keepPlace = () => { if (playing) storeWhere(whereNow(game)); };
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
  // Hidden or minimised, the game stops. In a room there is no card.
  document.addEventListener('visibilitychange', () => {
    if (!playing || atMenu || !document.hidden) return;
    hush();
    if (!game.share.id) pause();
  });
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
  let sure = false;
  again.addEventListener('click', () => {
    sure = !sure;
    again.textContent = sure ? MAKER.newSure : MAKER.newGame;
    $('pair').classList.toggle('asking', sure);
    if (!sure) startAgain();
  });

  let onSomebody = false;       // the mouse went down on a person, not on the ground
  let swing = false, wailed = 0, freeze = 0, feet = 0;
  // the nearest siren, heard now and again
  function sirens(now) {
    if (now - wailed < 650) return;
    let near = Infinity;
    for (const c of game.all) if (sirenOn(c)) near = Math.min(near, earshot(c));
    if (near < 90) { wailed = now; siren(1 - near / 100); }
  }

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
      else if (atShop(game)) shop.open();
      else getInOrOut(game);
    } else if (action === 'job') tales.startJob();
    else if (action === 'repair' && game.car) {
      const price = repairCost(game.car), how = repairCar(game);
      if (how === 'done') fanfare();
      if (CAR_UI[how]) trouble.say(CAR_UI[how].replace('{n}', price), 4);
    }
    else if (action === 'map') hud.toggleMap();
    else if (action === 'closemap') { hud.toggleMap(false); tales.close(); sport.menu(false); shop.open(false); }
    else if (action === 'attack') swing = true;
    else if (action === 'lock') { if (!game.car) game.trouble.lock.next(game.person, game.trouble.targets()); }
    else if (action === 'weapon') trouble.menu();
    else if (action === 'closearms') trouble.menu(false);
    else if (action.startsWith('pick')) trouble.pick(+action.slice(4) - 1);
    else if (action === 'horn' && game.car) { horn(); game.share.horn(); honked(game, game.car.x, game.car.y); }
  }

  function frame(now) {
    const ms = Math.max(0, now - last), dt = Math.min(ms / 1000, 0.1);
    last = now;
    let controls = input.read(!!game.car);
    if (playing && !atMenu) for (const a of input.actions.splice(0)) act(a);
    else input.actions.length = 0;
    const hushed = !playing || paused || welcome.open || hud.mapOpen || prefs.isOpen;
    engines(hushed);
    if (paused || welcome.open) {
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
      if (!game.car) {
        const run = Math.hypot(me.vx, me.vy) > 5.2, step = Math.floor(me.stride / (run ? 1.46 : 0.9));
        if (step !== feet) { feet = step; footstep(run); }
      }
      if (game.car?.jolt) { game.car.jolt = 0; view.jolt(); }
      for (const e of game.events) {
        view.effect(e);
        if (e.type === 'crash' && (e.car === game.car || e.other === game.car)) crash(e.speed);
        if (e.type === 'alarm' && earshot(e.car) < 60) alarm();
        if (e.type === 'honk') honk(e);
        if (e.type === 'bark' && earshot(e) < 30) bark(1 - earshot(e) / 30);
        if (e.type === 'swing') whoosh();
        if (e.type === 'splash' && earshot(e) < 20) splash();
        if (e.type === 'thwack' || e.type === 'hurt') smack();
        if (e.type === 'thwack' && e.yours && !settings.still) { if (!game.share.id) freeze = 0.055; navigator.vibrate?.(18); }
        if (e.type === 'hurt' && !settings.still) navigator.vibrate?.(35);
        if (e.type === 'bang' && earshot(e) < 80) boom();
        if (e.type === 'arrested' || e.type === 'hospital') fanfare();
        trouble.event(e);
        tales.event(e);
      }
      for (const e of game.share.step(now - owed * 1000, game.events)) {
        if (e.type === 'horn') {
          if (earshot(e) < 80) horn(0.5);
          honked(game, e.x, e.y, e.from);
        } else if (e.type === 'struck') game.trouble.landed(e.hit, e.from);
        else if (e.type === 'shot') game.trouble.weapons.show(e.shot);
        else if (e.type === 'honk') honk(e);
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
    if (playing) sirens(now);
    // said once, the first time each matters
    const tell = (bit, key) => { if (!(settings.told & bit)) { settings.told |= bit; keep(); trouble.say(helpText(key), 7); } };
    if (playing && game.car && input.kind === 'touch' && settings.steering === 'thumb' && game.story.save.done) tell(1, 'thumb');
    if (playing && !game.car && game.trouble.lock.state.at && game.trouble.weapons.state.swing > 0) tell(2, 'lock');
    trouble.update(dt);
    tales.update(dt);
    sport.update();
    invite.update();
    shop.update();
    hud.update(dt);
    hud.frame(ms, view.view.level);
    quality.frame(ms);
    requestAnimationFrame(frame);
  }
  // the first picture is the slowest: keep the screen up until it is done
  view.draw(0, 0);
  loader.at(1);
  ready = true;
  loader.done();
  last = performance.now();
  requestAnimationFrame(frame);
  try { if (sessionStorage.getItem(NEW_GAME)) { sessionStorage.removeItem(NEW_GAME); enter(); } } catch { /* private browsing */ }
  window.bucks = { game, view };      // handy when testing
}
