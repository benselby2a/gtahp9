// Four browsers in a room, on the Worker run locally. Slow, so not part of run.js:
//   (cd server && npm install) && node tests/e2e-rooms.mjs [screenshot folder]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, shots = process.argv[2];
const types = { js: 'text/javascript', html: 'text/html', css: 'text/css', json: 'application/json', webmanifest: 'application/json', png: 'image/png', svg: 'image/svg+xml' };
const site = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try {
    const body = await readFile(root + path.slice(1));
    res.writeHead(200, { 'content-type': types[path.split('.').pop()] || 'text/plain' }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => site.listen(8123, r));

const worker = spawn(root + 'server/node_modules/.bin/wrangler', ['dev', '-c', root + 'wrangler.jsonc', '--port', '8787', '--var', 'ALLOW_LOCAL:1'], { cwd: root + 'server', detached: true,
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
let log = '';
for (const s of [worker.stdout, worker.stderr]) s.on('data', d => { log += d; });
const stopWorker = () => { try { process.kill(-worker.pid); } catch { /* gone */ } };
for (let n = 0; !(await fetch('http://localhost:8787').then(() => true, () => false)); n++) {
  if (n > 300) { console.log(log); stopWorker(); process.exit(1); }
  await new Promise(r => setTimeout(r, 100));
}

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const base = 'http://localhost:8123/';
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000, polling: 100 });

// Software 3D is most of the run time and nobody is looking, so the graphics calls do nothing until a picture is wanted.
function noDrawing() {
  const gl = window.WebGL2RenderingContext.prototype;
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const real = gl[name];
    gl[name] = function (...args) { if (window.draw) real.apply(this, args); };
  }
}
/** The first game asks you to make a character. */
async function choose(page, name) {
  await page.fill('#select input', name);
  await page.click('#select [data-part=hair] .next');
  await page.click('#select .go');
}
const ready = async page => { await page.click('#tap', { timeout: 60000 }); await page.waitForSelector('#play:not([hidden])'); };
async function shoot(page, file) {
  if (!shots) return;
  await page.evaluate(() => { window.draw = true; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${file}` });
  await page.evaluate(() => { window.draw = false; });
}
async function player(name, url = base + '?lag=150&jitter=50', options = {}) {
  const context = await browser.newContext({ viewport: { width: 640, height: 400 }, ...options });
  await context.addInitScript(noDrawing);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await ready(page);
  return page;
}
async function friends(page, name, code) {
  await page.click('#friends');
  if (code) { await page.fill('#code', code); await page.click('#joinform button'); }
  else await page.click('#create');
  await choose(page, name);
}
const inRoom = (page, n) => wait(page, n => window.bucks.game.share.peers.size === n - 1 && window.bucks.game.share.id > 0, n);

try {
  // wrong site and no origin are turned away
  const refused = await new Promise(done => {
    const ws = new WebSocket('ws://localhost:8787/room/ABCDE');
    ws.onopen = () => done(false);
    ws.onerror = () => done(true);
  });
  assert.ok(refused, 'a connection from nowhere is refused');

  const a = await player('Ann');
  await friends(a, 'Ann');
  await inRoom(a, 1);
  const code = new URL(a.url()).searchParams.get('room');
  const [b, c, d, e] = await Promise.all([player('Bob'), player('<img src=x>'), player('Dee', `${base}?lag=150&jitter=50&room=${code}`), player('Eve')]);
  await friends(b, 'Bob', code);
  await friends(c, '<img src=x>', code);
  await d.click('#friends');
  await d.click('#closelobby');
  await d.click('#rejoin');
  for (let i = 0; i < 20 && !/^6 /.test(await d.getAttribute('#select [data-part=top] .now', 'aria-label')); i++) await d.click('#select [data-part=top] .next');
  await choose(d, 'Dee');
  const all = [a, b, c, d];
  for (const p of all) await inRoom(p, 4);
  await wait(a, () => [...window.bucks.game.share.peers.values()].some(p => p.name === 'Dee' && p.note?.me?.look?.top === 5)).catch(async () => assert.fail('Dee looks like ' + await a.evaluate(() => JSON.stringify([...window.bucks.game.share.peers.values()].map(p => [p.name, p.note?.me])))));
  assert.equal(await c.evaluate(() => document.querySelectorAll('#players img').length), 0, 'names are only text');

  await friends(e, 'Eve', code);
  await wait(e, () => document.querySelector('#roomstatus').textContent.includes('full'));
  await inRoom(a, 4);

  // the newcomers see the first player's traffic
  await wait(b, () => window.bucks.game.traffic.cars.some(c => !c.off && c.remote));

  // two reach for the same car
  // (people make room for each other, so by now they may have been nudged out of reach: one each side of it)
  await Promise.all([a, b].map((p, i) => p.evaluate(side => {
    const { person, cars: [c] } = window.bucks.game, x = c.x - Math.sin(c.a) * side, y = c.y + Math.cos(c.a) * side;
    Object.assign(person, { x, y, px: x, py: y, vx: 0, vy: 0 });
  }, i ? 1.6 : -1.6)));
  await Promise.all([a.keyboard.press('e'), b.keyboard.press('e')]);
  await wait(a, () => !!window.bucks.game.car || window.bucks.game.cars[0].driver === 'peer');
  await wait(b, () => !!window.bucks.game.car || window.bucks.game.cars[0].driver === 'peer');
  const drivers = await Promise.all([a, b].map(p => p.evaluate(() => !!window.bucks.game.car)));
  assert.equal(drivers.filter(Boolean).length, 1, `one driver, got ${drivers}`);
  const driver = drivers[0] ? a : b;
  await driver.keyboard.down('w');
  await driver.waitForTimeout(1200);
  await shoot(c, 'driving.png');
  await driver.keyboard.up('w');
  await driver.keyboard.down('s');
  await wait(driver, () => { const c = window.bucks.game.cars[0]; return c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a) < 0.5; });
  await driver.keyboard.up('s');
  // until it has rolled to a stop and everyone has heard
  await wait(driver, () => Math.hypot(window.bucks.game.cars[0].vx, window.bucks.game.cars[0].vy) < 0.05);
  const where = p => p.evaluate(() => { const c = window.bucks.game.cars[0]; return [c.x, c.y]; });
  const truth = await where(driver), start = await c.evaluate(() => [window.bucks.game.start.car.x, window.bucks.game.start.car.y]);
  assert.ok(Math.hypot(truth[0] - start[0], truth[1] - start[1]) > 4, 'the car moved');
  const there = p => wait(p, ([x, y]) => Math.hypot(window.bucks.game.cars[0].x - x, window.bucks.game.cars[0].y - y) < 1, truth)
    .catch(async () => assert.fail(`cars apart: ${await where(p)} and ${truth}`));
  await Promise.all(all.map(there));

  // closing and opening the page again rejoins the same room
  const context = d.context();
  await d.close();
  await inRoom(a, 3);
  const again = await context.newPage();
  again.on('pageerror', e => errors.push(`again: ${e.message}`));
  await again.goto(base);
  await ready(again);
  assert.ok((await again.textContent('#rejoin')).includes(code));
  await again.click('#rejoin');
  await inRoom(again, 4);
  await inRoom(a, 4);
  // and finds the moved car where it now is
  await there(again);

  // somebody starts a side job and everybody hears of it, then it is given up
  await c.evaluate(() => window.bucks.game.story.start('tea'));
  for (const p of [a, b, c, again]) await wait(p, () => window.bucks.game.story.state?.id === 'tea');
  await b.evaluate(() => window.bucks.game.story.quit());
  for (const p of [a, b, c, again]) await wait(p, () => window.bucks.game.story.state?.why === 'quit');

  // whoever is asked says yes on the card; a phone's shape for one of them, to look at
  const everybody = [a, b, c, again];
  const propose = async (from, start, look) => {
    // nobody can start another while the last is going on
    await from.evaluate(() => { if (window.bucks.game.modes.on) window.bucks.game.modes.stop(); });
    await Promise.all(everybody.map(p => wait(p, () => !window.bucks.game.modes.on)));
    const others = everybody.filter(p => p !== from);
    await from.evaluate(start);
    await Promise.all(others.map(p => p.waitForSelector('#invite button.go', { state: 'visible' })));
    if (look) {
      const was = b.viewportSize();
      await b.setViewportSize({ width: 390, height: 740 });
      await shoot(b, 'invite.png');
      await b.setViewportSize({ width: 740, height: 360 });
      await shoot(b, 'invite-wide.png');
      await b.setViewportSize(was);
      await shoot(from, 'asking.png');
    }
    await Promise.all(others.map(p => p.click('#invite button.go')));
  };

  // cops and robbers: everybody is lined up in a car of their own, and can stop it
  await propose(c, () => window.bucks.game.modes.cops(), true);
  for (const p of [a, b, c, again]) await wait(p, () => window.bucks.game.modes.on && window.bucks.game.car);
  const cars = await Promise.all([a, b, c, again].map(p => p.evaluate(() => window.bucks.game.cars.indexOf(window.bucks.game.car))));
  assert.equal(new Set(cars).size, 4, `a car each: ${cars}`);
  await shoot(a, 'cops.png');
  await b.evaluate(() => window.bucks.game.modes.stop());
  for (const p of [a, b, c, again]) await wait(p, () => window.bucks.game.modes.state?.why === 'stopped');

  // a getaway: everybody in the one car, and nobody else's stars
  await propose(c, () => window.bucks.game.modes.party('getaway'));
  await Promise.all(everybody.map(p => wait(p, () => window.bucks.game.modes.on && window.bucks.game.modes.state.kind === 'getaway' && (window.bucks.game.modes.state.driver === window.bucks.game.share.id ? window.bucks.game.car : window.bucks.game.ride?.owner))));
  // looked at together: a late word from the driver can put somebody out for a frame before they are back in
  let riding = [];
  for (let n = 0; n < 40 && riding.filter(Boolean).length !== 3; n++) riding = await Promise.all(everybody.map(p => p.evaluate(() => window.bucks.game.ride?.owner || 0)));
  assert.equal(riding.filter(Boolean).length, 3, `three along for the ride: ${riding}`);
  await shoot(everybody[riding.findIndex(Boolean)], 'getaway.png');
  // the rest start, and the first two to finish are chalked up in the room's list
  for (const kind of ['trifle', 'parking', 'gnome']) {
    await propose(a, { trifle: () => window.bucks.game.modes.party('trifle'), parking: () => window.bucks.game.modes.party('parking'), gnome: () => window.bucks.game.modes.party('gnome') }[kind]);
    await Promise.all(everybody.map(p => wait(p, k => window.bucks.game.modes.on && window.bucks.game.modes.state.kind === k && window.bucks.game.car, kind)));
    await shoot(a, `${kind}.png`);
  }
  const boss = everybody[(await Promise.all(everybody.map(p => p.evaluate(() => window.bucks.game.modes.hosting)))).indexOf(true)];
  await boss.evaluate(() => { const { game } = window.bucks, g = game.modes.state, [x, y] = g.at; Object.assign(game.car, { x, y, px: x, py: y, vx: 0, vy: 0 }); });
  await Promise.all(everybody.map(p => wait(p, () => window.bucks.game.modes.state.holder)));
  await boss.waitForFunction(() => window.bucks.game.modes.state.tally[window.bucks.game.share.id] > 1);
  await shoot(boss, 'holder.png');
  await boss.evaluate(() => { window.bucks.game.modes.state.t0 -= 200; });
  await Promise.all(everybody.map(p => wait(p, () => document.querySelector('#players').textContent.includes('👑'))));
  await shoot(boss, 'result.png');

  // a phone on its side, to look at
  const phone = await player('Pat', base, { viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await shoot(phone, 'title.png');
  await phone.click('#friends');
  await shoot(phone, 'lobby.png');

  // the pause card can't stop a room; its Main menu leaves it, and you can make another from there
  await c.evaluate(() => { document.querySelector('#caught').hidden = true; });      // whatever the last game left up
  await c.click('#pause');
  const before = await c.evaluate(() => window.bucks.game.clock);
  await wait(c, t => window.bucks.game.clock !== t, before);
  await c.click('#mainmenu');
  await wait(c, () => !document.querySelector('#title').hidden && !window.bucks.game.share.id);
  // the room is kept, with who was in it, and so are the wins
  assert.match(await c.textContent('#myrooms'), /with /);
  await shoot(c, 'myrooms.png');
  await c.click('#myrooms .row button');
  await wait(c, () => window.bucks.game.share.id > 0 && document.querySelector('#players').textContent.includes('👑'));
  await c.evaluate(() => { document.querySelector('#caught').hidden = true; });
  await c.click('#pause');
  await c.click('#mainmenu');
  await wait(c, () => !document.querySelector('#title').hidden && !window.bucks.game.share.id);
  await c.click('#friends');
  await c.click('#create');
  await wait(c, () => document.querySelector('#title').hidden && window.bucks.game.share.id > 0);

  // the server vanishes: play carries on, alone
  stopWorker();
  await wait(a, () => document.querySelector('#roomstatus').textContent.includes('Lost'));
  const solo = await player('Solo', base);
  await solo.click('#play');
  await choose(solo, 'Solo');
  for (let n = 0; n < 3; n++) await solo.click('#welcome .go');
  await solo.click('#welcome .second');      // the welcome: straight past the tutorial
  await solo.evaluate(() => { const { person, cars: [c] } = window.bucks.game; Object.assign(person, { x: c.x + Math.sin(c.a) * 1.7, y: c.y - Math.cos(c.a) * 1.7 }); });
  await solo.keyboard.press('e');
  await wait(solo, () => !!window.bucks.game.car);
  // a new game offers the character you had last time
  await solo.click('#pause');
  await solo.click('#mainmenu');
  await solo.click('#title .mute');
  assert.ok(await solo.evaluate(() => JSON.parse(localStorage.getItem('bucks.settings')).mute));
  await solo.click('#titlesettings');
  for (const page of ['visuals', 'sounds', 'gameplay']) { await solo.click(`#settings [data-name=${page}]`); await solo.click('#settings .primary'); }
  await solo.click('#settings .primary');
  await solo.click('#newgame');
  await solo.click('#sure .second');      // it asks whether you are sure: no, and then yes
  await solo.click('#newgame');
  await solo.click('#sure button:not(.second)');
  assert.equal(await solo.isVisible('#sure'), false);      // out of the way of the character screen
  assert.equal(await solo.inputValue('#select input'), 'Solo');
  assert.equal(await solo.textContent('#select [data-part=hair] .now'), 'Spiky');
  await friends(await player('Lone', base), 'Lone');

  assert.deepEqual(errors, []);
  console.log('ok rooms in browsers');
} catch (error) {
  console.log(`FAIL rooms in browsers, line ${/e2e-rooms.mjs:(\d+):\d+\)?\n(?!.*e2e-rooms)/.exec(error.stack + '\n')?.[1]}\n  ${error.message}\n  ${errors.join('\n  ')}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  stopWorker();
  site.close();
}
