// What the maps mark besides the shops: who has a mission, where the races and games are, and
// the waypoint you set by tapping. No page or drawing setup here beyond the marks themselves.
import { course, crawl, ROUTES, patch } from './modedata.js';
import { CAST, STORY_UI } from './storytext.js';
import { MODE_UI } from './text.js';

export const LOOK = {
  mission: { colour: '#e8a000', letter: '!' },
  job: { colour: '#6a6478', letter: '!' },
  race: { colour: '#e8403a', letter: 'R' },
  pubs: { colour: '#8a4a1c', letter: 'P' },
  cops: { colour: '#1b3a8a', letter: 'C' },
  stunt: { colour: '#0f8f8f', letter: 'S' },
  fair: { colour: '#d63c96', letter: 'F' },
};
export const ARRIVED = 14;      // metres: the waypoint has done its job

/** [{ kind, name, x, y }] just now. */
export function marks(game) {
  const { story, modes } = game, places = story.places, pois = game.world.map.pois, out = [];
  if (modes.on) return out;
  for (const [who, at] of Object.entries(places.haunts)) {
    // a mission you have done can still be played again, but isn't marked
    const offer = story.offers(who).find(o => !o.again);
    if (offer) out.push({ kind: offer.kind === 'mission' ? 'mission' : 'job', name: CAST[who].name, x: at.x, y: at.y });
  }
  for (const id of ROUTES) {
    const [x, y] = course(id, places, pois).route[0];
    out.push({ kind: 'race', name: MODE_UI.routes[id], x, y });
  }
  const { start: first } = crawl(game.world);
  out.push({ kind: 'pubs', name: MODE_UI.pubRace, x: first.x, y: first.y });
  const start = patch(0, places, pois).robbers;
  out.push({ kind: 'cops', name: MODE_UI.cops, x: start.x, y: start.y });
  out.push({ kind: 'stunt', name: STORY_UI.stunt, x: places.stunt.at.x, y: places.stunt.at.y });
  if (game.fair.on) out.push({ kind: 'fair', name: STORY_UI.fairName, x: game.fair.at.x, y: game.fair.at.y });
  return out;
}

export function badge(c, x, y, r, kind) {
  const { colour, letter } = LOOK[kind];
  c.beginPath(); c.arc(x, y, r, 0, 7);
  c.fillStyle = colour; c.strokeStyle = '#fff'; c.lineWidth = r * 0.25; c.fill(); c.stroke();
  c.font = `800 ${r * 1.4}px 'Trebuchet MS', system-ui`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  c.fillText(letter, x, y + r * 0.05);
  c.textBaseline = 'alphabetic';
}

export function pin(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y); c.arc(x, y - r * 1.5, r * 0.8, Math.PI * 0.8, Math.PI * 2.2); c.closePath();
  c.fillStyle = '#14c8e8'; c.strokeStyle = '#2b2233'; c.lineWidth = r * 0.25; c.fill(); c.stroke();
}

/** You, on the big map: nothing else there is as big, or has a glow. a is which way you face, or where to look if you are off the edge. */
export function youMark(c, x, y, a, r, label) {
  c.beginPath(); c.arc(x, y, r * 1.9, 0, 7);
  c.fillStyle = '#e8403a55'; c.fill();
  c.beginPath(); c.arc(x, y, r, 0, 7);
  c.fillStyle = '#fff'; c.strokeStyle = '#2b2233'; c.lineWidth = r * 0.2; c.fill(); c.stroke();
  c.save(); c.translate(x, y); c.rotate(a); c.scale(r * 0.72, r * 0.72);
  c.beginPath(); c.moveTo(1, 0); c.lineTo(-0.7, 0.75); c.lineTo(-0.35, 0); c.lineTo(-0.7, -0.75); c.closePath();
  c.fillStyle = '#e8403a'; c.fill();
  c.restore();
  c.font = `800 ${r}px 'Trebuchet MS', system-ui`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const w = c.measureText(label).width + r * 0.9, h = r * 1.35, top = y + r * 1.25;
  c.beginPath(); c.arc(x - w / 2 + h / 2, top + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); c.arc(x + w / 2 - h / 2, top + h / 2, h / 2, -Math.PI / 2, Math.PI / 2); c.closePath();
  c.fillStyle = '#e8403a'; c.strokeStyle = '#fff'; c.lineWidth = r * 0.14; c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.fillText(label, x, top + h * 0.54);
  c.textBaseline = 'alphabetic';
}
