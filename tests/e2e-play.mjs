// Does the game start, and can you play it? One browser, no rooms. Run it for any change to the page:
//   node tests/e2e-play.mjs
import assert from 'node:assert/strict';
import { player, choose, check, wait, base } from './browserkit.mjs';

await check('playing in a browser', async () => {
  const p = await player('Solo', base), game = fn => p.evaluate(fn), hidden = v => game(`Object.defineProperty(document, 'hidden', { value: ${v}, configurable: true }); document.dispatchEvent(new Event('visibilitychange'))`);
  await p.click('#play');
  await choose(p, 'Solo');
  while (await p.isVisible('#welcome')) await p.click('#welcome .go');
  const time = () => game(() => window.bucks.game.time), going = async () => wait(p, t => window.bucks.game.time > t, await time());

  // the tutorial: the camera first, which stops the game until you have read it; what you must do is only said
  await p.waitForSelector('#lesson:not([hidden])');
  await p.keyboard.press('c');
  await wait(p, () => window.bucks.view.view.chase);
  await p.keyboard.press('c');
  await going();
  assert.equal(await p.isVisible('#lesson'), false);
  await game(() => { const { person, story } = window.bucks.game, at = story.places.haunts.marjorie; Object.assign(person, { x: at.x - 1.2, y: at.y }); });
  await p.waitForSelector('#getin:not([hidden])');
  await p.keyboard.press('e');
  await p.waitForSelector('#talk:not([hidden])');
  await p.keyboard.press('t');
  await wait(p, () => window.bucks.game.story.state?.id === 'first' && window.bucks.game.story.step);
  await game(() => { const { person, cars: [c] } = window.bucks.game; Object.assign(person, { x: c.x + Math.sin(c.a) * 1.7, y: c.y - Math.cos(c.a) * 1.7 }); });
  await wait(p, () => /in/i.test(document.querySelector('#getin').textContent));
  await p.keyboard.press('e');
  // first thing in the car, the map
  await p.waitForSelector('#lesson:not([hidden])');
  const stopped = await time();
  await p.waitForTimeout(400);
  assert.equal(await time(), stopped);
  await p.keyboard.press('Enter');
  await going();
  await p.keyboard.press('m');
  await p.waitForSelector('#bigmap:not([hidden])');
  await p.keyboard.press('Escape');

  // driving, the horn and the radio
  const at = await game(() => window.bucks.game.car.x);
  await p.keyboard.down('w');
  await wait(p, x => Math.abs(window.bucks.game.car.x - x) > 4, at);
  await p.keyboard.up('w');
  await p.keyboard.press('h');
  await p.keyboard.press('v');
  await p.waitForSelector('#station:not([hidden])');
  await p.keyboard.press('v');

  // out of sight, it stops; and back
  await hidden(true);
  await p.waitForSelector('#paused:not([hidden])');
  await hidden(false);
  await p.click('#resume');
  await going();
  // the menu, sound and settings, and carrying on
  await p.click('#pause');
  await p.click('#mainmenu');
  await p.click('#title .mute');
  assert.ok(await game(() => JSON.parse(localStorage.getItem('bucks.settings')).mute));
  await p.click('#titlesettings');
  for (const page of ['visuals', 'sounds', 'gameplay']) { await p.click(`#settings [data-name=${page}]`); await p.click('#settings .primary'); }
  await p.click('#settings .primary');
  await p.click('#play');
  await going();
  await p.click('#pause');
  await p.click('#mainmenu');
  await game(async () => { const { settings } = await import('/js/settings.js'); settings.view = 'chase'; });
  // a new game asks whether you are sure, then offers the character you had last time
  await p.click('#newgame');
  await p.click('#sure .second');
  await p.click('#newgame');
  await p.click('#sure button:not(.second)');
  assert.equal(await p.isVisible('#sure'), false);
  assert.equal(await p.inputValue('#select input'), 'Solo');
  assert.equal(await p.textContent('#select [data-part=hair] .now'), 'Spiky');
  // and looks from above again
  await p.click('#select .go');
  await p.waitForSelector('#welcome:not([hidden])', { timeout: 60000 });
  assert.equal(await game(() => JSON.parse(localStorage.getItem('bucks.settings')).view), 'above');
});
