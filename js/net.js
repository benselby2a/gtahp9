// The line to the room: connect, keep it alive, reconnect. ?lag=150&jitter=50 slows it for testing.
import { CLOSE } from './protocol.js';
import { BUILD } from './version.js';

const LIVE = 'wss://gtahp9-rooms.benselby2a.workers.dev';
const PING = 4000, SILENT = 12000;
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const params = new URLSearchParams(location.search);
const SERVER = local ? params.get('server') || 'ws://localhost:8787' : LIVE;
const LAG = +params.get('lag') || 0, JITTER = +params.get('jitter') || 0;

/** Holds messages back, in order, to stand in for a poor connection. */
function slow(fn) {
  if (!LAG && !JITTER) return fn;
  let due = 0;
  return (...args) => {
    due = Math.max(due, performance.now() + LAG + Math.random() * JITTER);
    setTimeout(() => fn(...args), due - performance.now());
  };
}

function key() {
  let k = sessionStorage.getItem('bucks.key');
  if (!k) sessionStorage.setItem('bucks.key', k = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16)).join(''));
  return k;
}

/**
 * handlers: text(object), binary(buffer), status('joining' | 'on' | 'lost' | 'full' | 'old' | 'newer' | 'replaced')
 */
export function connect(code, profile, handlers) {
  let socket = null, retry = null, tries = 0, heard = 0, closed = false;

  function open() {
    clearTimeout(retry);
    if (closed) return;
    handlers.status('joining');
    const q = new URLSearchParams({ v: BUILD, k: key(), n: profile.name, c: profile.colour });
    const ws = socket = new WebSocket(`${SERVER}/room/${code}?${q}`);
    ws.binaryType = 'arraybuffer';
    heard = performance.now();
    const arrive = slow(data => {
      if (ws !== socket) return;
      if (typeof data !== 'string') return handlers.binary(data);
      if (data === 'pong') return;
      let message;
      try { message = JSON.parse(data); } catch { return; }
      if (message.t === 'welcome') { tries = 0; handlers.status('on'); }
      handlers.text(message);
    });
    ws.onmessage = e => { heard = performance.now(); arrive(e.data); };
    ws.onclose = e => {
      if (ws !== socket) return;
      socket = null;
      const why = Object.keys(CLOSE).find(k => CLOSE[k] === e.code);
      if (why && why !== 'abuse') { stop(); handlers.status(why); return; }
      lost();
    };
  }

  function lost() {
    handlers.status('lost');
    retry = setTimeout(open, Math.min(8000, 500 * 2 ** tries++));
  }

  function restart() {
    const old = socket;
    socket = null;
    old?.close();
    tries = 0;
    handlers.status('lost');
    open();
  }

  const beat = setInterval(() => {
    if (!socket || document.hidden) return;
    if (performance.now() - heard > SILENT) restart();
    else if (socket.readyState === WebSocket.OPEN) socket.send('ping');
  }, PING);

  // phones drop the line when you switch apps, often without saying so
  let hiddenAt = 0;
  const visible = () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!socket || socket.readyState !== WebSocket.OPEN || Date.now() - hiddenAt > 3000) restart();
    else heard = performance.now();
  };
  document.addEventListener('visibilitychange', visible);
  addEventListener('online', restart);

  function stop() {
    closed = true;
    clearTimeout(retry);
    clearInterval(beat);
    document.removeEventListener('visibilitychange', visible);
    removeEventListener('online', restart);
    const old = socket;
    socket = null;
    old?.close(1000);
  }

  const send = slow(data => { if (socket?.readyState === WebSocket.OPEN) socket.send(data); });
  open();
  return { send, close: stop };
}
