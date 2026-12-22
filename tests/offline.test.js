import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test, run, assert } from './helpers.js';

const source = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const SITE = 'https://game.test/';

/** The offline copy's script, run against a pretend network and pretend caches. */
function device() {
  const stores = new Map(), handlers = {};
  const net = { build: 'one', slow: null, down: false };
  const url = r => new URL(r.url ?? r, SITE).href;
  const fetch = async r => {
    if (net.down) throw new TypeError('offline');
    const path = url(r).slice(SITE.length).split('?')[0];
    if (path === net.slow?.path) await net.slow.until;
    return new Response(`${net.build}:${path}`);
  };
  const open = async name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name);
    return {
      match: async r => store.get(url(r))?.clone(),
      put: async (r, response) => void store.set(url(r), response),
      addAll: async list => {
        const got = await Promise.all(list.map(async r => [url(r), await fetch(r)]));
        for (const [k, v] of got) store.set(k, v);
      },
    };
  };
  const caches = { open, delete: async n => stores.delete(n), keys: async () => [...stores.keys()] };
  const self = { addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  const location = { origin: new URL(SITE).origin };
  const Request = function (path) { return { url: url(path), method: 'GET' }; };
  // the four seconds of patience pass at once, after anything that is not held up
  new Function('self', 'caches', 'fetch', 'location', 'Request', 'setTimeout', source)(
    self, caches, fetch, location, Request, (fn, ms, value) => setTimeout(fn, 20, value));
  const ask = async (path, mode = 'cors') => {
    let reply;
    handlers.fetch({ request: { url: SITE + path, method: 'GET', mode }, respondWith: p => { reply = p; }, waitUntil() {} });
    return (await reply).text();
  };
  const install = async () => { let done; handlers.install({ waitUntil: p => { done = p; } }); await done; };
  const start = async () => [await ask('?room=ABCDE', 'navigate'), await ask('map.js'), await ask('js/main.js')];
  return { net, stores, install, start, ask };
}
const all = build => [`${build}:index.html`, `${build}:map.js`, `${build}:js/main.js`];

// the other tests never load the screen files, so a slip in one would only show in a browser
test('every script parses', () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(new URL(f, dir)) });
    assert.equal(r.status, 0, `${f}: ${String(r.stderr).split('\n').find(l => l.includes('Error'))}`);
  }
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
  await new Promise(r => setTimeout(r, 10));      // the late download finishes
  assert.equal(await d.ask('map.js'), 'one:map.js', 'the page that is loading keeps to its copy');
  d.net.down = true;
  assert.deepEqual(await d.start(), all('two'));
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

await run('offline');
