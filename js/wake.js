// Stops the screen dimming while the game is being played, where the browser allows it.
export function createWake() {
  let wanted = false, lock = null;
  async function ask() {
    if (!wanted || lock || document.hidden) return;
    try {
      lock = await navigator.wakeLock?.request('screen') || null;
      lock?.addEventListener('release', () => { lock = null; });
    } catch { lock = null; }      // low battery, or not allowed: no harm done
  }
  document.addEventListener('visibilitychange', ask);
  return () => { wanted = true; ask(); };
}
