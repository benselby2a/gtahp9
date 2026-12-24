// The little clock on the rim of the map: the time in the game. Its face darkens with the sky.
import { UI } from './text.js';
import { hourAt, darkness } from './daynight.js';

/** How far round the hands are, in degrees. */
export const handsAt = hour => ({ hour: hour % 12 * 30, minute: hour % 1 * 360 });
export const timeOf = hour => { const m = Math.floor(hour * 60 + 1e-6) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

export function createClockFace(game) {
  const face = document.getElementById('clock'), hours = face.querySelector('.hours'), minutes = face.querySelector('.minutes');
  face.querySelector('.marks').setAttribute('d', Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6, r = i % 3 ? 36 : 31;
    return `M${50 + Math.sin(a) * r} ${50 - Math.cos(a) * r}L${50 + Math.sin(a) * 40} ${50 - Math.cos(a) * 40}`;
  }).join(''));
  let shown = '';
  return function update() {
    const hour = hourAt(game.clock), time = timeOf(hour);
    if (time === shown) return;
    shown = time;
    const at = handsAt(hour);
    hours.setAttribute('transform', `rotate(${at.hour} 50 50)`);
    minutes.setAttribute('transform', `rotate(${at.minute} 50 50)`);
    face.classList.toggle('night', darkness(hour) > 0.5);
    face.setAttribute('aria-label', UI.clock.replace('{time}', time));
  };
}
