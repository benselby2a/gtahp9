// Says when a newer build is on the site than the one being played: now and then, and whenever
// the game comes back into view (an iPhone can keep a game open for days).
import { BUILD } from './version.js';

export const CHECK = { every: 5 * 60 * 1000, soonest: 30 * 1000 };

/** The build named in the text of a version.js, or null. */
export const buildIn = text => /BUILD = '([^']+)'/.exec(text || '')?.[1] || null;

/** show() is called each time a newer build is found. look() checks now. */
export function createUpdateCheck(show, get = fetch, build = BUILD) {
  let asked = -Infinity;
  async function look(now = performance.now()) {
    if (now - asked < CHECK.soonest) return;
    asked = now;
    try {
      // the query keeps the offline copy from answering for the site
      const reply = await get(`js/version.js?check=${Date.now()}`, { cache: 'no-store' });
      const found = reply.ok && buildIn(await reply.text());
      if (found && found > build) show();
    } catch { /* no signal: ask another time */ }
  }
  return { look };
}
