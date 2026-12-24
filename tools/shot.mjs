// For looking at the game: a local server and a phone-sized browser, past the loading screen
// and into the game. In a script of your own, or `node tools/shot.mjs out.png`.
//   const { page, errors, done } = await open();   then page.evaluate(() => window.bucks.game…)
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname;
const types = { js: 'text/javascript', html: 'text/html', css: 'text/css', svg: 'image/svg+xml', png: 'image/png' };

/** play: past the title screen; welcome: leave a new game's first card up. */
export async function open({ play = true, welcome = false, ...opts } = {}) {
  const server = createServer(async (q, r) => {
    const path = new URL(q.url, 'http://x').pathname;
    try {
      const body = await readFile(root + (path === '/' ? 'index.html' : path.slice(1)));
      r.writeHead(200, { 'content-type': types[path.split('.').pop()] || 'text/html' });
      r.end(body);
    } catch { r.writeHead(404); r.end(); }
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 402, height: 750 }, hasTouch: true, isMobile: true, ...opts });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  if (play) {
    await Promise.race([page.tap('#tap', { timeout: 40000 }).then(() => page.tap('#play')), new Promise((_, no) => page.once('pageerror', no))]);      // don't wait for a page that has failed
    await page.fill('#select input', 'Sam');
    await page.tap('#select .go');
    await page.waitForFunction(() => document.body.classList.contains('playing'));
    if (!welcome) for (let i = 0; i < 4; i++) await page.tap('#welcome .go');
  }
  return { page, errors, done: async () => { await browser.close(); server.close(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { page, errors, done } = await open();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: process.argv[2] || 'shot.png' });
  console.log(errors.slice(0, 3).join('\n') || 'ok');
  await done();
}
