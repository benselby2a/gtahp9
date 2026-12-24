// Watches the frame time and turns the detail down (or back up) to keep it smooth, and remembers
// on this device what suited it, so that the next visit starts there.
// slow, quick: average milliseconds a frame that turn it down, or let it be turned up. window: ms in
// each average. good: how many quick averages in a row it takes to go up. rest: ms before trying a
// level again that has twice proved too much.
const QUALITY = { slow: 22, quick: 17.5, window: 2000, good: 10, rest: 3 * 24 * 3600e3 };
const STORE = 'bucks.quality';

export const memory = {
  read() { try { return JSON.parse(localStorage.getItem(STORE)); } catch { return null; } },
  write(data) { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch { /* private browsing: start afresh each time */ } },
};

/** store: where the level is kept. now: the time in ms. */
export function createQuality(levels, apply, store = memory, now = Date.now) {
  const kept = store.read(), whole = n => Number.isInteger(n) && n >= 0 && n < levels;
  let level = whole(kept?.level) ? kept.level : 0;
  let firm = kept?.firm > 0 && kept.firm <= now() ? kept.firm : 0;      // when a level it had gone back up to failed again
  let time = 0, frames = 0, settle = 2, good = 0, raised = false;
  if (level) apply(level);
  function change(to) {
    level = to; settle = 1; good = 0;
    apply(level);
    store.write({ level, firm });
  }
  return {
    get level() { return level; },
    /** ms: time since the last frame. */
    frame(ms) {
      if (ms > 250) return;                       // the page was in the background
      if (settle > 0) { settle -= ms / 1000; return; }
      time += ms; frames++;
      if (time < QUALITY.window) return;
      const average = time / frames;
      time = frames = 0;
      if (average > QUALITY.slow && level < levels - 1) {
        if (raised) firm = now();
        change(level + 1);
      } else if (average >= QUALITY.quick) good = 0;
      else if (level > 0 && now() - firm > QUALITY.rest && ++good >= QUALITY.good) { raised = true; change(level - 1); }
    },
  };
}
