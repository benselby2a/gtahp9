// Notices when a newer build is on the site than the one being played: now and then, and whenever
// the game comes back into view (an iPhone can keep a game open for days). Then starts the game again by itself.
import { BUILD } from './version.js';

export const CHECK = { every: 5 * 60 * 1000, soonest: 30 * 1000 };

/** The build named in the text of a version.js, or null. */
export const buildIn = text => /BUILD = '([^']+)'/.exec(text || '')?.[1] || null;

/** show(build) is called each time a newer build is found. look() checks now. */
export function createUpdateCheck(show, get = fetch, build = BUILD) {
  let asked = -Infinity;
  async function look(now = performance.now()) {
    if (now - asked < CHECK.soonest) return;
    asked = now;
    try {
      // the query keeps the offline copy from answering for the site
      const reply = await get(`js/version.js?check=${Date.now()}`, { cache: 'no-store' });
      const found = reply.ok && buildIn(await reply.text());
      if (found && found > build) show(found);
    } catch { /* no signal: ask another time */ }
  }
  return { look };
}

const BACK = 'bucks.updated';      // set across the restart: { build, at, was }
export const RESTART = { again: 10 * 60 * 1000 };      // if the new build didn't arrive (poor signal), leave it this long before another go

/** Restarts for a new build as soon as nothing would be lost. busy() says whether something would; go(state) does it. */
export function createRestart({ busy, go, now = Date.now, store = sessionStorage }) {
  let last = null, wanted = null;
  try { last = JSON.parse(store.getItem(BACK)); } catch { /* private browsing */ }
  function step() {
    if (!wanted || busy() || (last?.build === wanted && now() - last.at < RESTART.again)) return;
    last = { build: wanted, at: now() };
    wanted = null;
    go(was => { try { store.setItem(BACK, JSON.stringify({ ...last, was })); } catch { /* private browsing */ } });
  }
  return {
    step,
    found(build) { wanted = build; step(); },
    /** After a restart: what you were doing ('playing', 'paused' or 'menu'), once. */
    returned() {
      const was = last?.was || null;
      if (was) { delete last.was; try { store.setItem(BACK, JSON.stringify(last)); } catch { /* private browsing */ } }
      return was;
    },
  };
}
