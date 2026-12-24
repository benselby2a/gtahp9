// Keeps a copy of the game on the device, so that it opens with no signal. Each start tries
// to fetch the whole game afresh, so that nobody is left on an old build. A page is only ever
// given files from one complete copy, never a mix of old and new.
const META = 'bucks-meta';      // remembers which copy is which
const MUSIC = 'gtahp9-music';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'map.js',
  'lib/three.module.min.js', 'lib/three.core.min.js',
  'icons/logo.svg', 'icons/favicon-32.png', 'icons/favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png',
  ...('clutter radio music lessoncard heard passengers partygames partyview keyhints treeroom clockface sounds invite myrooms animals armoury art audio bigcars bubbles buildings cars characters charscreen portrait screen chatter damage daynight drivers fair figures folkview friends furniture fxview game ground hud '
    + 'input lobby loose main mesh missiondata missions net night pavements people pigeons pilot places plants police policestyle protocol puddles quality reactions render rescue roads roofs route5k save shapes share sharefolk '
    + 'sharetraffic skids smooth bodies moves stride knocks lockon lockview crowd gait frontage church forecourt newtown parades keyplaces highstreet station inns oldtown gardens gardenview nameplates signs stack sunlight surfaces hills hilldata hillshader terrain modedata engines mapmarks camera deckheight treedata treekinds trees buildingstyle resume routeline roadline scenery xmas settings settingsview savepanel help lesson welcome folktext noticetext landmarks shop shophud modehud modes story parking storyhud storytext storyview streetview shopsigns text town townsfolk traffic trafficview trains trainview trouble troublehud troubleview units update util vehicles version wake wanted weaponmodels weapons world')
    .split(' ').map(name => `js/${name}.js`),
  ...('step1 step2 step3 crash1 crash2 crash3 glass1 glass2 glass3 thump boom splash splat swing1 swing2 smack1 smack2 smack3 door fix shop coins gnome win lose tap '
    + 'horn siren bark1 bark2 skid small_run big_run beetle_idle beetle_run').split(' ').map(name => `sounds/${name}.mp3`),
];
const PATIENCE = 4000;          // on a poor signal, use the saved copy rather than wait

async function read(key) {
  const entry = await (await caches.open(META)).match(key);
  return entry ? entry.text() : null;
}
const write = async (key, value) => (await caches.open(META)).put(key, new Response(value));
const fetching = new Set();

/** Git's own fingerprint of a file, as listed in files.json when the build was committed. */
async function fingerprint(buffer) {
  const head = new TextEncoder().encode(`blob ${buffer.byteLength}\0`), all = new Uint8Array(head.length + buffer.byteLength);
  all.set(head); all.set(new Uint8Array(buffer), head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(b => b.toString(16).padStart(2, '0')).join('');
}

/** The copies on the device, each with its list. One from before there were lists has none, and could be a mix. */
async function copies() {
  const names = new Set([await read('ready'), await read('current')].filter(Boolean));
  return Promise.all([...names].map(async name => {
    const cache = await caches.open(name), list = await cache.match('files.json');
    return { name, cache, list: list ? await list.json() : null };
  }));
}

/** One file of the build in `list`: from a copy we have if it hasn't changed, else from the site. */
async function fetchFile(file, list, have) {
  const path = file === './' ? 'index.html' : file, want = list[path];
  for (const copy of have) {
    const kept = (!copy.list || copy.list[path] === want) && await copy.cache.match(file);
    if (kept && (copy.list || want === await fingerprint(await kept.clone().arrayBuffer()))) return kept;
  }
  // while a new build is going out the site can hand over an old file: refuse it
  for (const url of [file, `${file}?v=${want}`]) {
    const reply = await fetch(new Request(url, { cache: 'no-cache' }));
    if (reply.ok && want === await fingerprint(await reply.clone().arrayBuffer())) return reply;
  }
  throw new Error(`${file} is not from this build`);
}

/** Puts the site's build in a cache of its own. Its name, once all of it is in; if any fails, nothing is kept. */
async function download() {
  const list = await (await fetch(new Request(`files.json?at=${Date.now()}`, { cache: 'no-store' }))).json();
  const have = await copies(), same = have.find(c => c.list && FILES.every(f => f === './' || c.list[f] === list[f]));
  if (same) {
    await write('ready', same.name);
    return same.name;
  }
  const name = `bucks-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  fetching.add(name);
  try {
    const cache = await caches.open(name);
    await Promise.all(FILES.map(async f => cache.put(new Request(f), await fetchFile(f, list, have))));
    await cache.put(new Request('files.json'), new Response(JSON.stringify(list)));
    await write('ready', name);
    return name;
  } catch (error) {
    await caches.delete(name);
    throw error;
  } finally {
    fetching.delete(name);
  }
}

// throw away copies that nothing will use again
async function tidy() {
  const keep = new Set([META, await read('current'), await read('ready'), ...fetching]);
  for (const name of await caches.keys()) if (name.startsWith('bucks') && !keep.has(name)) await caches.delete(name);
}

/** Choose the copy a page that is just starting will be built from. */
async function choose(update) {
  const slow = new Promise(resolve => setTimeout(resolve, PATIENCE, null));
  let name = await Promise.race([update.catch(() => null), slow]);
  // too slow or no signal: one that finished late last time, else the one we have
  name ||= await read('ready') || await read('current') || await update.catch(() => null);
  if (name) await write('current', name);
  await tidy();
  return name;
}

async function from(name, request) {
  const copy = name && await (await caches.open(name)).match(request);
  return copy || fetch(request);
}

/** Songs are not part of a build: each is fetched when it is first played, and kept. A recut one needs a new name. */
async function song(request) {
  const kept = await caches.open(MUSIC), had = await kept.match(request);
  if (had) return had;
  const reply = await fetch(request);
  if (reply.status === 200) await kept.put(request, reply.clone()).catch(() => {});      // no room: it still plays
  return reply;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const name = await download(), now = (await copies()).find(c => c.name !== name);
    // a page may be loading from the current copy at this moment, so the next start moves to this
    // one. But a copy that was never checked is dropped at once, and any page using it starts again
    if (!await read('current')) await write('current', name);
    else if (now && !now.list) { await write('current', name); await write('restart', '1'); }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  await self.clients.claim();
  if (await read('restart') !== '1') return;
  await write('restart', '0');
  for (const page of await self.clients.matchAll({ type: 'window' })) page.navigate(page.url).catch(() => {});
})()));

// a page has seen that there is a newer build: fetch it now, and say whether it is all here
self.addEventListener('message', event => {
  if (event.data !== 'fetch') return;
  event.waitUntil(download().then(() => true, () => false).then(ok => event.ports[0]?.postMessage(ok)));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;
  if (request.mode === 'navigate') {
    // an invite link is the same page whatever follows the question mark
    if (!/(\/|index\.html)$/.test(url.pathname)) return;
    const update = download();
    event.waitUntil(update.catch(() => {}));      // let a slow one finish, for next time
    event.respondWith(choose(update).then(name => from(name, 'index.html')));
  } else if (/\/music\/[^/]+\.mp3$/.test(url.pathname)) event.respondWith(song(request));
  else event.respondWith(read('current').then(name => from(name, request)));
});
