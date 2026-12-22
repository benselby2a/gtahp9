// Watches the frame time and turns the detail down (or back up) to keep it smooth.
export function createQuality(levels, apply) {
  let level = 0, time = 0, frames = 0, settle = 2, good = 0, raised = false;
  return {
    get level() { return level; },
    /** ms: time since the last frame. */
    frame(ms) {
      if (ms > 250) return;                       // the page was in the background
      if (settle > 0) { settle -= ms / 1000; return; }
      time += ms; frames++;
      if (time < 2000) return;
      const average = time / frames;
      time = frames = 0;
      if (average > 22 && level < levels - 1) { apply(++level); settle = 1; good = 0; }
      else if (average < 17.5 && level > 0 && !raised && ++good >= 10) { raised = true; good = 0; apply(--level); settle = 1; }
    },
  };
}
