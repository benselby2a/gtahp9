# Progress

**Stage 2b (graphics) is built and waiting for a try on a real phone with `?fps`.** Rooms are live on the Worker `gtahp9` and tested with two browsers; not yet with two real devices. Next: the user's feedback, then stage 3a.

## Works
- Walking and driving the wider town; drag to steer with the car facing up; 90 parked cars; crashes and smashing; two road levels; minimap and full map.
- Rooms of 4 by code or link; names and shirt colours; friends on both maps; shared cars, bumps, shoved parked cars, broken hedges and horn.
- Rejoins after a reload or a dropped line. Solo play needs no server.
- Shop signs use real names (user's choice). Van slogans in `docs/design.md` were written for parody names: check them in 3a.
- Stage 2b: varied roofs, chimneys, doors, shopfronts; kerbs, markings, crossings, gardens; rounder cars with steering wheels and brake lights; people from parts. Map credit on the main menu only.
- Detail is built per tile near you (`town.detail`) and drops with the quality level.
- Version and commit time bottom left. A room only takes players on the same build.
- Tests: `node tests/run.js` (~2 s); `node tests/e2e-rooms.mjs` (~25 s, local Worker, 150 ms lag and jitter).

## Waiting on the user
- Stage 2b: happy with the look and frame rate on their phone.
- Stage 2 "done" needs a drive with a second device on the live site, including switching apps on an iPhone.

## Not yet confirmed
- Smooth on a real phone. Rooms on the live Worker only tried from two browsers on one machine. Gamepad never tried with a real pad.

## Known oddities
- Busiest spot went from 54 to 82 draw calls and 49k to 132k triangles (up to 170k by Vinny & Ted).
- Zebra crossings and give-way lines are placed by rule, not from the map.
- Making a tile of detail takes ~15 ms on a desktop (worst 30), so a slow phone may hitch once when driving into a new area.
- Only two road bridges are true decks (Amersham Road, Station Road); car park decks are flat.
- M40 bridges are cut off at the barrier.
- Walkers pass slowly through hedges but not fences.
- Sound is only horn, bump and alarm until stage 6.
- Friends' cars are shown slightly in the past, so a hard bump can look a little different on each screen.

## Also in place
- Cloudflare builds `gtahp9` from `main`: deploy `npx wrangler deploy`, rooms only.
- `tools/route-5k.json`: the 5K race route, for stage 5.
