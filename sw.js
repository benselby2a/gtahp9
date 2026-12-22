// Keeps a copy of the game on the device, so that it opens with no signal. The network is
// always tried first, so that nobody is left on an old build that their friends can't join.
const CACHE = 'bucks';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'map.js',
  'lib/three.module.min.js', 'lib/three.core.min.js',
  'icons/favicon-32.png', 'icons/favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png',
  ...('animals art audio bigcars bubbles buildings cars chatter daynight drivers figures folkview friends furniture fxview game ground hud '
    + 'input lobby loose main mesh net night pavements people pigeons plants protocol puddles quality render roads shapes share sharefolk '
    + 'sharetraffic skids smooth stack streetview text town townsfolk traffic trafficview trains trainview util vehicles version wake world')
    .split(' ').map(name => `js/${name}.js`),
];
const PATIENCE = 4000;      // on a poor signal, use our copy rather than wait

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const page = request.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // an invite link is the same page whatever follows the question mark
    const kept = () => cache.match(request, { ignoreSearch: page });
    const fresh = fetch(request.url, { cache: 'no-cache' }).then(async response => {
      if (response.ok && !(page && new URL(request.url).search)) await cache.put(request, response.clone());
      return response;
    });
    event.waitUntil(fresh.catch(() => {}));
    const slow = new Promise(resolve => setTimeout(resolve, PATIENCE)).then(kept);
    try {
      return await Promise.race([fresh, slow.then(copy => copy || fresh)]);
    } catch (error) {
      const copy = await kept();
      if (copy) return copy;
      throw error;
    }
  })());
});
