import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { test, run, assert } from './helpers.js';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const SITE = 'https://game.test/';

const print = text => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0${text}`).digest('hex');
const git = (...args) => spawnSync('git', args, { cwd: new URL('..', import.meta.url), encoding: 'utf8', maxBuffer: 1e8 }).stdout;
const paths = new Function(`${/const FILES = \[[^]*?\];/.exec(source)[0]} return FILES`)().filter(f => f !== './');

/** The offline copy's script, run against a pretend network and pretend caches. */
function device() {
  const stores = new Map(), handlers = {};
  const net = { build: 'one', slow: null, down: false };
  const url = r => new URL(r.url ?? r, SITE).href;
  const fetch = async r => {
    if (net.down) throw new TypeError('offline');
    const path = url(r).slice(SITE.length).split('?')[0];
    net.asked++;
    if (path === 'files.json') return new Response(JSON.stringify(new Proxy({}, {
      ownKeys: () => paths, getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }), get: (_, p) => typeof p === 'string' && p !== 'toJSON' ? print(`${net.build}:${p}`) : undefined })));
    if (path === net.slow?.path) await net.slow.until;
    return new Response(`${net.stale === path ? 'one' : net.build}:${path || 'index.html'}`);
  };
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      match: async r => store.get(url(r))?.clone(),
      put: async (r, response) => void store.set(url(r), response),
    };
  };
  const caches = { open, delete: async n => stores.delete(n), keys: async () => [...stores.keys()] };
  const self = { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {}, matchAll: async () => [{ url: SITE, navigate: async () => { net.restarted = true; } }] } };
  const location = { origin: new URL(SITE).origin };
  const Request = function (path) { return { url: url(path), method: 'GET' }; };
  // the four seconds of patience pass at once if something is held up, and not at all otherwise
  new Function('self', 'caches', 'fetch', 'location', 'Request', 'setTimeout', source)(
    self, caches, fetch, location, Request, (fn, ms, value) => net.slow && setTimeout(fn, 20, value));
  const ask = async (path, mode = 'cors') => {
    let reply;
    handlers.fetch({ request: { url: SITE + path, method: 'GET', mode }, respondWith: p => { reply = p; }, waitUntil() {} });
    return (await reply).text();
  };
  const install = async () => { let done; handlers.install({ waitUntil: p => { done = p; } }); await done; };
  const activate = async () => { let done; handlers.activate({ waitUntil: p => { done = p; } }); await done; };
  const start = async () => [await ask('?room=ABCDE', 'navigate'), await ask('map.js'), await ask('js/main.js')];
  return { net, stores, install, activate, start, ask, open };
}
const all = build => [`${build}:index.html`, `${build}:map.js`, `${build}:js/main.js`];

// the other tests never load the screen files, so a slip in one would only show in a browser
test('every script parses', () => {
  const dir = new URL('../js/', import.meta.url);
  // all in one go: a Node for each takes ten times as long
  const parse = `const fs = require('fs'), vm = require('vm');
    for (const f of fs.readdirSync('.')) try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(f + ': ' + e.message); }`;
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '-e', parse], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.stdout + r.stderr, '');
});

test('a new build is used whole, and the old one is thrown away', async () => {
  const d = device();
  await d.install();
  d.net.build = 'two';
  assert.deepEqual(await d.start(), all('two'));
  assert.equal(d.stores.size, 2, [...d.stores.keys()].join());
});

test('with no signal the saved copy opens', async () => {
  const d = device();
  await d.install();
  d.net.down = true;
  assert.deepEqual(await d.start(), all('one'));
});

test('on a slow signal it is all old, never a mix, and the new one is there next time', async () => {
  const d = device();
  await d.install();
  let arrive;
  d.net.build = 'two';
  d.net.slow = { path: 'map.js', until: new Promise(r => { arrive = r; }) };
  assert.equal(await d.ask('', 'navigate'), 'one:index.html');
  arrive();
  d.net.slow = null;
  const saved = async () => (await (await d.open('bucks-meta')).match(SITE + 'ready')).text();
  for (const was = await saved(); await saved() === was;) await new Promise(r => setTimeout(r, 5));      // the late download finishes
  assert.equal(await d.ask('map.js'), 'one:map.js', 'the page that is loading keeps to its copy');
  d.net.down = true;
  assert.deepEqual(await d.start(), all('two'));
});

test('a half-updated site is refused, and the old copy is used whole', async () => {
  const d = device();
  await d.install();
  Object.assign(d.net, { build: 'two', stale: 'js/main.js' });
  assert.deepEqual(await d.start(), all('one'));
  d.net.stale = null;
  assert.deepEqual(await d.start(), all('two'));
});

test('a new offline script arriving while a page loads does not swap its files', async () => {
  const d = device();
  await d.install();
  assert.equal(await d.ask('', 'navigate'), 'one:index.html');
  d.net.build = 'two';
  await d.install();
  assert.equal(await d.ask('js/main.js'), 'one:js/main.js');
  assert.deepEqual(await d.start(), all('two'));
});

// if this fails, turn the hook on (git config core.hooksPath tools/hooks) and commit again:
// phones refuse a build whose list is wrong
test('only what changed is fetched, and nothing at all when nothing has', async () => {
  const d = device();
  await d.install();
  d.net.asked = 0;
  await d.start();
  assert.equal(d.net.asked, 1, 'just the list');
});

test('a copy that was never checked is replaced and its page starts again', async () => {
  const d = device();
  await (await d.open('bucks-meta')).put('current', new Response('bucks-old'));
  await (await d.open('bucks-old')).put('js/main.js', new Response('mixed'));
  await d.install();
  await d.activate();
  assert.ok(d.net.restarted);
  assert.deepEqual(await d.start(), all('one'));
  d.net.restarted = false;
  d.net.build = 'two';
  await d.install();
  await d.activate();
  assert.ok(!d.net.restarted, 'a checked one is left in peace');
});

test('the list of fingerprints matches the last commit', () => {
  const list = JSON.parse(git('show', 'HEAD:files.json') || '{}'), tree = new Map(git('ls-tree', '-r', 'HEAD').split('\n').filter(Boolean).map(l => [l.split('\t')[1], l.split(/\s+/)[2]]));
  assert.ok(Object.keys(list).length > 100);
  for (const f of Object.keys(list)) assert.equal(list[f], tree.get(f), f);
  // a file added since the last commit is not in it yet
  for (const f of paths) if (tree.has(f)) assert.ok(list[f], f);
});

test('a newer build on the site is noticed, and an older or missing one is not', async () => {
  const { createUpdateCheck, CHECK } = await import('../js/update.js');
  const served = async (text, ok = true) => {
    let shown = 0, asked = '';
    const check = createUpdateCheck(() => shown++, async url => { asked = url; return { ok, text: async () => text }; }, '2026-12-22T10:00:00Z');
    await check.look(CHECK.soonest);
    await check.look(CHECK.soonest + 1);      // too soon to ask again
    assert.match(asked, /js\/version\.js\?check=/);
    return shown;
  };
  assert.equal(await served("export const BUILD = '2026-12-22T11:00:00Z';"), 1);
  assert.equal(await served("export const BUILD = '2026-12-22T10:00:00Z';"), 0);
  assert.equal(await served("export const BUILD = '2026-12-22T09:00:00Z';"), 0);
  assert.equal(await served('<h1>not found</h1>', false), 0);
});

test('a new build is fetched, then restarts the game once nothing would be lost, and not over and over', async () => {
  const { createRestart, RESTART } = await import('../js/update.js');
  const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  let busy = true, went = 0, time = 1e6, here = false;
  const settle = () => new Promise(r => setTimeout(r));
  const page = () => createRestart({ busy: late => busy && !late, go: remember => { went++; remember('playing'); }, prepare: async () => here, now: () => time, store });
  let r = page();
  assert.equal(r.returned(), null);
  busy = false;
  r.found('b2');
  await settle();
  assert.equal(went, 0, 'not before it has arrived');
  here = busy = true;
  r.step(); await settle();
  time += RESTART.retry;
  r.step(); await settle();
  assert.equal(went, 0, 'not in the middle of something');
  busy = false;
  r.step(); r.step();
  assert.equal(went, 1);
  // the new build never came up: the old one is back, and doesn't go round in circles
  r = page();
  assert.equal(r.returned(), 'playing');
  assert.equal(page().returned(), null, 'only once');
  r.found('b2');
  await settle();
  assert.equal(went, 1);
  time += RESTART.again;
  r.step(); await settle();
  assert.equal(went, 2);
  // a job left lying doesn't hold it up for ever
  busy = true;
  r = page();
  r.found('b3');
  await settle();
  assert.equal(went, 2);
  time += RESTART.patience + 1;
  r.found('b3');
  assert.equal(went, 3);
});

test('a song is kept once it has been played, without being part of the build', async () => {
  assert.ok(!paths.some(f => f.startsWith('music/')));
  assert.match(source, /MUSIC = '(?!bucks)/);      // or tidy() would throw it away
});

await run('offline');
