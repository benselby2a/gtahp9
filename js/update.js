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
export const RESTART = {
  again: 2 * 60 * 1000,        // if the old build came up again all the same, leave it this long before another go
  retry: 20 * 1000,            // and this long if the new one couldn't be fetched
  patience: 2 * 60 * 1000,     // how long a job, a chase or the tutorial can hold it up: one left lying would do so for ever
  reply: 60 * 1000,            // longest to wait for the service worker to say that it has it
};

/** Has the service worker fetch the new build while you play, so that the restart is quick and sure to get it. Whether it did. */
export function fetchBuild(worker = navigator.serviceWorker?.controller) {
  if (!worker) return Promise.resolve(true);
  return new Promise(done => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = e => done(!!e.data);
    setTimeout(done, RESTART.reply, true);      // one from before it could answer
    worker.postMessage('fetch', [port2]);
  });
}

/**
 * Restarts for a new build once it has been fetched and nothing would be lost. busy(late) says whether something
 * would: late is true when it has waited long enough. go(remember) does it.
 */
export function createRestart({ busy, go, prepare = fetchBuild, now = Date.now, store = sessionStorage }) {
  let last = null, wanted = null, since = 0, has = null, asking = false, askAt = 0;
  try { last = JSON.parse(store.getItem(BACK)); } catch { /* private browsing */ }
  function step() {
    if (!wanted || (last?.build === wanted && now() - last.at < RESTART.again)) return;
    if (has !== wanted) {
      if (asking || now() < askAt) return;
      const build = wanted;
      asking = true;
      prepare().catch(() => false).then(ok => { asking = false; if (ok) has = build; else askAt = now() + RESTART.retry; step(); });
      return;
    }
    if (busy(now() - since > RESTART.patience)) return;
    last = { build: wanted, at: now() };
    wanted = null;
    go(was => { try { store.setItem(BACK, JSON.stringify({ ...last, was })); } catch { /* private browsing */ } });
  }
  return {
    step,
    found(build) { if (!wanted) since = now(); wanted = build; step(); },
    /** After a restart: what you were doing ('playing', 'lesson', 'paused' or 'menu'), once. */
    returned() {
      const was = last?.was || null;
      if (was) { delete last.was; try { store.setItem(BACK, JSON.stringify(last)); } catch { /* private browsing */ } }
      return was;
    },
  };
}
