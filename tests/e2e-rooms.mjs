// Two browsers in a room, on the Worker run locally. The rules of a full room of four are tested without
// browsers (party, modes, rooms, town), so this is only what needs a real page, socket and server:
//   (cd server && npm install) && node tests/e2e-rooms.mjs [screenshot folder]
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { base, root, player, choose, friends, wait, shoot, check, ready, errors } from './browserkit.mjs';

const worker = spawn(root + 'server/node_modules/.bin/wrangler', ['dev', '-c', root + 'wrangler.jsonc', '--port', '8787', '--var', 'ALLOW_LOCAL:1'], { cwd: root + 'server', detached: true,
  env: { ...process.env, WRANGLER_SEND_METRICS: 'false' } });
let log = '';
for (const s of [worker.stdout, worker.stderr]) s.on('data', d => { log += d; });
const stopWorker = () => { try { process.kill(-worker.pid); } catch { /* gone */ } };
const inRoom = (page, n) => wait(page, n => window.bucks.game.share.peers.size === n - 1 && window.bucks.game.share.id > 0, n);

await check('rooms in browsers', async () => {
  // the first page loads while the server starts
  const [a] = await Promise.all([player('Ann'), (async () => {
    for (let n = 0; !(await fetch('http://localhost:8787').then(() => true, () => false)); n++) {
      if (n > 300) throw new Error(`no server: ${log}`);
      await new Promise(r => setTimeout(r, 100));
    }
  })()]);
  // no origin is turned away
  assert.ok(await new Promise(done => {
    const ws = new WebSocket('ws://localhost:8787/room/ABCDE');
    ws.onopen = () => done(false);
    ws.onerror = () => done(true);
  }), 'a connection from nowhere is refused');

  await friends(a, 'Ann');
  await inRoom(a, 1);
  const code = new URL(a.url()).searchParams.get('room');
  // somebody with a link, and an awkward name
  let b = await player('Bob', `${base}?lag=150&jitter=50&room=${code}`);
  await b.click('#friends');
  await b.click('#closelobby');
  await b.click('#rejoin');
  for (let i = 0; i < 20 && !/^6 /.test(await b.getAttribute('#select [data-part=top] .now', 'aria-label')); i++) await b.click('#select [data-part=top] .next');
  await choose(b, '<img src=x>');
  let both = [a, b];
  const everyone = (fn, arg) => Promise.all(both.map(p => wait(p, fn, arg)));
  await Promise.all(both.map(p => inRoom(p, 2)));
  await wait(a, () => [...window.bucks.game.share.peers.values()].some(p => p.note?.me?.look?.top === 5));
  assert.equal(await a.evaluate(() => document.querySelectorAll('#players img').length), 0, 'names are only text');
  // the newcomer sees the first player's traffic
  await wait(b, () => window.bucks.game.traffic.cars.some(c => !c.off && c.remote));

  // both reach for the same car, one each side of it
  await Promise.all(both.map((p, i) => p.evaluate(side => {
    const { person, cars: [c] } = window.bucks.game, x = c.x - Math.sin(c.a) * side, y = c.y + Math.cos(c.a) * side;
    Object.assign(person, { x, y, px: x, py: y, vx: 0, vy: 0 });
  }, i ? 1.6 : -1.6)));
  await Promise.all(both.map(p => p.keyboard.press('e')));
  await everyone(() => !!window.bucks.game.car || window.bucks.game.cars[0].driver === 'peer');
  const drivers = await Promise.all(both.map(p => p.evaluate(() => !!window.bucks.game.car)));
  assert.equal(drivers.filter(Boolean).length, 1, `one driver, got ${drivers}`);
  const driver = drivers[0] ? a : b, start = await a.evaluate(() => [window.bucks.game.start.car.x, window.bucks.game.start.car.y]);
  await driver.keyboard.down('w');
  await wait(driver, ([x, y]) => Math.hypot(window.bucks.game.cars[0].x - x, window.bucks.game.cars[0].y - y) > 5, start);
  await shoot(driver === a ? b : a, 'driving.png');
  await driver.keyboard.up('w');
  await driver.keyboard.down('s');
  await wait(driver, () => { const c = window.bucks.game.cars[0]; return c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a) < 0.5; });
  await driver.keyboard.up('s');
  await wait(driver, () => Math.hypot(window.bucks.game.cars[0].vx, window.bucks.game.cars[0].vy) < 0.05);
  const truth = await driver.evaluate(() => { const c = window.bucks.game.cars[0]; return [c.x, c.y]; });
  const there = p => wait(p, ([x, y]) => Math.hypot(window.bucks.game.cars[0].x - x, window.bucks.game.cars[0].y - y) < 1, truth);
  await Promise.all(both.map(there));

  // closing and opening the page again rejoins the same room, and finds the car where it now is
  const context = b.context();
  await b.close();
  await inRoom(a, 1);
  b = await context.newPage();
  b.on('pageerror', e => errors.push(`again: ${e.message}`));
  await b.goto(base);
  await ready(b);
  assert.ok((await b.textContent('#rejoin')).includes(code));
  await b.click('#rejoin');
  both = [a, b];
  await Promise.all(both.map(p => inRoom(p, 2)));
  await there(b);

  // two more fill it, and there is no room for a fifth
  assert.equal(await a.evaluate(async code => {
    const { BUILD } = await import('/js/version.js'), join = n => new Promise(done => {
      const ws = new WebSocket(`ws://localhost:8787/room/${code}?${new URLSearchParams({ v: BUILD, k: 'k' + n, n: 'x', c: 0 })}`);
      ws.onclose = e => done(e.code); ws.onmessage = () => done(ws);
    });
    const two = [await join(1), await join(2)], fifth = await join(3); two.forEach(ws => ws.close?.()); return two.every(ws => ws.close) ? typeof fifth : `closed ${two}`;
  }, code), 'number');
  await inRoom(a, 2);

  // a side job is everybody's, and so is giving it up
  await a.evaluate(() => window.bucks.game.story.start('tea'));
  await everyone(() => window.bucks.game.story.state?.id === 'tea');
  await b.evaluate(() => window.bucks.game.story.quit());
  await everyone(() => window.bucks.game.story.state?.why === 'quit');

  // whoever is asked says yes on the card
  const propose = async (from, start) => {
    await from.evaluate(() => { if (window.bucks.game.modes.on) window.bucks.game.modes.stop(); });
    await everyone(() => !window.bucks.game.modes.on);
    await from.evaluate(start);
    const other = both.find(p => p !== from);
    await other.waitForSelector('#invite button.go', { state: 'visible' });
    await shoot(other, 'invite.png');
    await other.click('#invite button.go');
  };
  await propose(b, () => window.bucks.game.modes.cops());
  await everyone(() => window.bucks.game.modes.on && window.bucks.game.car);
  const cars = await Promise.all(both.map(p => p.evaluate(() => window.bucks.game.cars.indexOf(window.bucks.game.car))));
  assert.notEqual(cars[0], cars[1], 'a car each');
  await shoot(a, 'cops.png');
  // a getaway: both in the one car
  await propose(b, () => window.bucks.game.modes.party('getaway'));
  await everyone(() => { const { modes, share, car, ride } = window.bucks.game; return modes.on && modes.state.kind === 'getaway' && (modes.state.driver === share.id ? car : ride?.owner); });
  // and one played out, whose winner is chalked up in the room's list
  await propose(a, () => window.bucks.game.modes.party('gnome'));
  await everyone(() => window.bucks.game.modes.on && window.bucks.game.modes.state.kind === 'gnome' && window.bucks.game.car);
  const boss = await a.evaluate(() => window.bucks.game.modes.hosting) ? a : b;
  await boss.evaluate(() => { const { game } = window.bucks, [x, y] = game.modes.state.at; Object.assign(game.car, { x, y, px: x, py: y, vx: 0, vy: 0 }); });
  await everyone(() => window.bucks.game.modes.state.holder);
  await wait(boss, () => window.bucks.game.modes.state.tally[window.bucks.game.share.id] > 1);
  await boss.evaluate(() => { window.bucks.game.modes.state.t0 -= 200; });
  await everyone(() => document.querySelector('#players').textContent.includes('👑'));
  await shoot(boss, 'result.png');

  // the pause card can't stop a room; its Main menu leaves it, and the room is kept, with its wins
  await b.evaluate(() => { document.querySelector('#caught').hidden = true; });
  await b.click('#pause');
  await wait(b, t => window.bucks.game.clock !== t, await b.evaluate(() => window.bucks.game.clock));
  await b.click('#mainmenu');
  await wait(b, () => !document.querySelector('#title').hidden && !window.bucks.game.share.id);
  assert.match(await b.textContent('#myrooms'), /with /);
  await b.click('#myrooms .row button');
  await wait(b, () => window.bucks.game.share.id > 0 && document.querySelector('#players').textContent.includes('👑'));

  // the server vanishes: play carries on, alone
  stopWorker();
  await wait(a, () => document.querySelector('#roomstatus').textContent.includes('Lost'));
  await wait(a, t => window.bucks.game.time > t, await a.evaluate(() => window.bucks.game.time));
}, stopWorker);
