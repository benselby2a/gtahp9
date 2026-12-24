// On a computer, the key that does the same as each button, in brackets after its words. It follows
// whatever keys you have chosen. style.css shows them (data-key), and hides them on a touch screen.
import { settings, watch, keyName } from './settings.js';

const FIXED = { pause: 'Esc', closemap: 'Esc', resume: 'Esc', closelobby: 'Esc' };      // these are never changed
const BOUND = { getin: 'getin', horn: 'horn', siren: 'siren', repair: 'repair', job: 'job', weapon: 'weapon', retarget: 'lock', camera: 'camera', radio: 'radio', mapkey: 'map', roomgames: 'games', mapgames: 'games' };

export function showKeys() {
  const put = (id, key) => { document.getElementById(id).dataset.key = key; };
  for (const [id, key] of Object.entries(FIXED)) put(id, key);
  document.querySelector('#caught button').dataset.key = 'Enter';
  watch(() => { for (const [id, action] of Object.entries(BOUND)) put(id, keyName(settings.keys[action])); });
}
