# Stage 2: rooms

Up to 4 people drive around the same town together.

Also read: `docs/design.md` section "Multiplayer"; `docs/research.md` sections "Cloudflare" and "Netcode".

## Build
1. **Server** (`server/`): a Worker with one Durable Object per room, using the hibernation WebSocket API.
2. **Client** (`js/net.js`): create and join by code or link, 10 updates a second, 150 ms smoothing, reconnect.
3. **Shared cars:** getting in goes through the room in order, so two people can't take one car.
4. **Bumping:** each device works out its own car's collisions against where it sees the others.
5. **Player names and colours,** shown as text only, never as page markup.
6. **Dashboard steps** for the user: link this repo, leave the root directory at the top, deploy command `npx wrangler deploy` (the Worker `gtahp9`, rooms only). The Worker's name must match its config file. Check the current Cloudflare docs first; planning could only read them through search extracts.

## Prototype that worked locally
```js
export class Room extends DurableObject {
  async fetch() {
    const all = this.ctx.getWebSockets();
    if (all.length >= 4) return new Response('full', {status: 409});
    const used = new Set(all.map(w => w.deserializeAttachment().id));
    let id = 0; while (used.has(id)) id++;
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server); server.serializeAttachment({id});
    return new Response(null, {status: 101, webSocket: client});
  }
  webSocketMessage(ws, m) { /* stamp sender id into byte 0, send to the other sockets */ }
}
```
Config: a `durable_objects` binding plus `migrations: [{tag: "v1", new_sqlite_classes: ["Room"]}]`. Wrangler 4 also accepts a newer `exports` setting instead of `migrations`; the two can't be combined. Run locally with `npx wrangler dev`.

## Protection
Accept only the game's own site (and localhost in development). Limit message size and rate. Refuse a different game version with "please refresh". Room codes are five letters without lookalikes. No text chat.

## Done when
- Four automated browsers share a room and a fifth is refused politely.
- It still plays with 150 ms delay and jitter added.
- Closing and reopening the page rejoins the same room.
- Solo play works with the server unreachable.
- The user has driven around with a second device on the live site, including switching apps on an iPhone and coming back.
