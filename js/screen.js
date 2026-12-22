// How tall the screen really is. An iPhone playing from the home screen reports a page that is
// short by the height of the clock bar, which would leave a strip along the bottom.

/** w, h: what the page is told; device: the screen, always as if upright; app: opened from the home screen. */
export function fullHeight(w, h, device, app) {
  const missing = device.height - h;
  return app && w === device.width && h > w && missing > 0 && missing <= 100 ? device.height : h;
}

export const tall = () => fullHeight(innerWidth, innerHeight, screen, navigator.standalone === true);

/** Keeps the style sheet told. Call it before anything that measures the screen on a resize. */
export function watchHeight() {
  const tell = () => document.documentElement.style.setProperty('--tall', `${tall()}px`);
  addEventListener('resize', tell);
  tell();
}
