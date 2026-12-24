// One Durable Object per room. It hands out places and cars, and passes everything else along.
import { DurableObject } from 'cloudflare:workers';
import { PLAYERS, MAX_BYTES, RATE, CLOSE, validCode, cleanName, cleanColour } from '../js/protocol.js';

const STALE = 20000;      // silent this long and your place can be taken

export function allowedOrigin(origin, env) {
  if ((env.ORIGINS || '').split(',').includes(origin)) return true;
  return !!env.ALLOW_LOCAL && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), code = url.pathname.match(/^\/room\/([A-Z]+)$/)?.[1];
    if (!code || !validCode(code)) return new Response('Grand Theft Beaconsfield rooms', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
    if (!allowedOrigin(request.headers.get('Origin'), env)) return new Response('not from here', { status: 403 });
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(request);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.buckets = new WeakMap();
  }

  members() {
    return this.ctx.getWebSockets().map(ws => ({ ws, ...ws.deserializeAttachment() })).filter(m => !m.gone);
  }

  async fetch(request) {
    const q = new URL(request.url).searchParams;
    const [client, server] = Object.values(new WebSocketPair());
    const version = (q.get('v') || '').slice(0, 40), key = (q.get('k') || '').slice(0, 40);
    // browsers can't read why an upgrade failed, so accept and then close with the reason
    const refuse = code => {
      server.accept();
      server.close(code, 'refused');
      return new Response(null, { status: 101, webSocket: client });
    };

    // coming back after a dropout: the old place is yours again
    for (const m of this.members()) if (key && m.key === key) this.drop(m, CLOSE.replaced);
    let here = this.members();
    if (here.length && version !== here[0].v) return refuse(version < here[0].v ? CLOSE.old : CLOSE.newer);
    if (here.length >= PLAYERS) {
      const quiet = m => Date.now() - Math.max(m.seq, this.ctx.getWebSocketAutoResponseTimestamp(m.ws)?.getTime() || 0) > STALE;
      const sleeper = here.find(quiet);
      if (!sleeper) return refuse(CLOSE.full);
      this.drop(sleeper, CLOSE.replaced);
      here = this.members();
    }

    const used = new Set(here.map(m => m.id));
    let id = 1;
    while (used.has(id)) id++;
    const me = { id, key, v: version, seq: Date.now(), name: cleanName(q.get('n')), colour: cleanColour(q.get('c')), car: null };
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(me);
    server.send(JSON.stringify({ t: 'welcome', id, now: Date.now(), peers: here.map(peer) }));
    this.tell({ t: 'join', peer: peer(me) }, server);
    return new Response(null, { status: 101, webSocket: client });
  }

  tell(message, except) {
    const text = JSON.stringify(message);
    for (const m of this.members()) if (m.ws !== except) m.ws.send(text);
  }

  drop(m, code) {
    const { ws, ...data } = m;
    ws.serializeAttachment({ ...data, gone: true });
    try { ws.close(code, 'bye'); } catch { /* already closed */ }
    this.tell({ t: 'leave', id: data.id }, ws);
  }

  allow(ws) {
    const now = Date.now();
    const b = this.buckets.get(ws) || { n: RATE.burst, at: now };
    b.n = Math.min(RATE.burst, b.n + (now - b.at) / 1000 * RATE.perSecond) - 1;
    b.at = now;
    this.buckets.set(ws, b);
    return b.n >= 0;
  }

  webSocketMessage(ws, data) {
    const me = ws.deserializeAttachment();
    if (me.gone) return;
    const size = typeof data === 'string' ? data.length : data.byteLength;
    if (size > MAX_BYTES || !this.allow(ws)) return this.drop({ ws, ...me }, CLOSE.abuse);
    if (typeof data !== 'string') {
      if (size < 4) return;
      new Uint8Array(data)[0] = me.id;
      for (const m of this.members()) if (m.ws !== ws) m.ws.send(data);
      return;
    }
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    const car = msg?.car;
    if (!Number.isInteger(car) || car < 0 || car > 999) return;
    // messages are handled one at a time, so only the first to ask gets a car
    if (msg.t === 'claim') {
      if (this.members().some(m => m.car === car && m.ws !== ws)) return ws.send(JSON.stringify({ t: 'denied', car }));
      if (me.car !== null && me.car !== car) this.tell({ t: 'car', car: me.car, id: null });
      ws.serializeAttachment({ ...me, car });
      this.tell({ t: 'car', car, id: me.id });
    } else if (msg.t === 'release' && me.car === car) {
      ws.serializeAttachment({ ...me, car: null });
      this.tell({ t: 'car', car, id: null });
    }
  }

  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }

  gone(ws) {
    const me = ws.deserializeAttachment();
    if (me && !me.gone) this.drop({ ws, ...me }, 1000);
  }
}

const peer = m => ({ id: m.id, name: m.name, colour: m.colour, seq: m.seq, car: m.car });
