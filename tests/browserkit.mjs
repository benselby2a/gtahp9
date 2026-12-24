// What the browser tests share: the game served from here, and players in browsers.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
export const PORT = +process.env.PORT || 8123, root = new URL('..', import.meta.url).pathname;
const types = { js: 'text/javascript', html: 'text/html', css: 'text/css', json: 'application/json', webmanifest: 'application/json', png: 'image/png', svg: 'image/svg+xml' };
const site = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html');
  try {
    const body = await readFile(root + path.slice(1));
    res.writeHead(200, { 'content-type': types[path.split('.').pop()] || 'text/plain' }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => site.listen(PORT, r));

export const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
export const errors = [], shots = process.argv[2];
export const base = `http://localhost:${PORT}/`;
export const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000, polling: 100 });

// Software 3D is most of the run time and nobody is looking, so the graphics calls do nothing until a picture is wanted.
function noDrawing() {
  const gl = window.WebGL2RenderingContext.prototype;
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const real = gl[name];
    gl[name] = function (...args) { if (window.draw) real.apply(this, args); };
  }
}
/** The first game asks you to make a character. */
export async function choose(page, name) {
  await page.fill('#select input', name);
  await page.click('#select [data-part=hair] .next');
  await page.click('#select .go');
}
export const ready = async page => { await page.click('#tap', { timeout: 60000 }); await page.waitForSelector('#play:not([hidden])'); };
export async function shoot(page, file) {
  if (!shots) return;
  await page.evaluate(() => { window.draw = true; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${file}` });
  await page.evaluate(() => { window.draw = false; });
}
export async function player(name, url = base + '?lag=150&jitter=50', options = {}) {
  const context = await browser.newContext({ viewport: { width: 640, height: 400 }, ...options });
  await context.addInitScript(noDrawing);
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  await page.goto(url);
  await ready(page);
  return page;
}
export async function friends(page, name, code) {
  await page.click('#friends');
  if (code) { await page.fill('#code', code); await page.click('#joinform button'); }
  else await page.click('#create');
  await choose(page, name);
}

/** Runs a test and says how it went, in one line if well. */
export async function check(label, body, after = () => {}) {
  try {
    await body();
    if (errors.length) throw new Error('errors on the page');
    console.log(`ok ${label}`);
  } catch (error) {
    console.log(`FAIL ${label}, line ${/tests\/e2e-\w+\.mjs:(\d+)/.exec(error.stack)?.[1]}\n  ${error.message}\n  ${errors.join('\n  ')}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
    after();
    site.close();
  }
}
