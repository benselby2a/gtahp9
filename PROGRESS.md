# Progress

**Stage 2 (rooms) is built and waiting for the server to be linked and tried on real devices.** Next: the user's feedback, then stage 2b, graphics (`docs/stage-2b.md`), before 3a.

## Works
- Walking and driving the wider town; drag to steer with the car facing up; 90 parked cars; crashes and smashing; two road levels; minimap and full map.
- Rooms of 4 by code or link; names and shirt colours; friends on both maps; shared cars, bumps, shoved parked cars, broken hedges and horn.
- Rejoins after a reload or a dropped line. Solo play needs no server.
- Version and commit time bottom left. A room only takes players on the same build.
- Tests: `node tests/run.js` (~2 s); `node tests/e2e-rooms.mjs` (~25 s, local Worker, 150 ms lag and jitter).

## Waiting on the user
- Cloudflare: a second Worker `gtahp9-rooms`, root directory `server`, deploy `npx wrangler deploy`.
- Stage 2 "done" needs a drive with a second device on the live site, including switching apps on an iPhone.

## Not yet confirmed
- Smooth on a real phone. Rooms only tried against the local Worker. Gamepad never tried with a real pad.

## Known oddities
- Only two road bridges are true decks (Amersham Road, Station Road); car park decks are flat.
- M40 bridges are cut off at the barrier.
- Walkers pass slowly through hedges but not fences.
- Sound is only horn, bump and alarm until stage 6.
- Friends' cars are shown slightly in the past, so a hard bump can look a little different on each screen.

## Also in place
- `tools/route-5k.json`: the 5K race route, for stage 5.
