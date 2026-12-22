# Progress

**Stage 3b (on the pavement) is built and waiting for a playtest.** Next: the user's feedback, then stage 4.

## Works
- Walking and driving the wider town; drag to steer; a chase camera leans back behind the car; crashes and smashing; two road levels; minimap and full map.
- Traffic (about 20 near each player, 12–16 on slow phones): keeps left, queues, gives way, passes obstacles; drivers honk, shout, get out. Delivery vans stop and drop parcels, and spill when hit. You can take any of their cars once it is slow.
- 90 parked cars plus taxi, float, tractor, bus and a Vinny & Ted van near the start, and 4x4s across two spaces.
- Street furniture breaks off (for everyone); trains through the station; one-hour day with lights. Solo starts at 10:00; rooms use the server's clock. `?hour=22` to look at night.
- Rooms of 4 by code or link; names and shirt colours; friends on both maps; shared cars, bumps, shoved parked cars, broken hedges and horn.
- Rejoins after a reload or a dropped line. Solo play needs no server.
- Shop signs use real names (user's choice). Van slogans in `docs/design.md` were written for parody names: check them in 3a.
- About 25 pedestrians near you (fewer on low detail): they chat when you walk up, shout at fast cars, jump clear, and react to being blocked, bumped, honked at, followed or nearly run over, by temperament.
- Dogs on leads and loose in parks, cats on walls, bins and bonnets, Gerald in the Old Town. Spilled sausage rolls draw dogs; fish and chips draw Gerald. None can be run over.
- Speech bubbles stack, with a colour per speaker when several talk.
- Stage 2b: varied roofs, chimneys, doors, shopfronts; kerbs, markings, crossings, gardens; rounder cars with steering wheels and brake lights; people from parts. Map credit is in the README only.
- Detail is built per tile near you (`town.detail`) and drops with the quality level.
- Version and commit time bottom left. A room only takes players on the same build.
- Tests: `node tests/run.js` (about a minute); `node tests/e2e-rooms.mjs` (~25 s, local Worker, 150 ms lag and jitter).

## Waiting on the user
- Stage 3b: try it, including the frame rate on a full street.
- Stage 3a feedback, if any. Stage 2 "done" still needs a drive with a second device on the live site.

## Not yet confirmed
- Smooth on a real phone. Traffic handover tested in Node and two browsers, not on two real devices. Gamepad never tried with a real pad.

## Known oddities
- People pick paths simply: some cross roads at odd spots, and can turn back at a fence.
- Each device moves lead dogs and spilled food itself, so they can differ slightly between screens.
- Drivers' shouts are not yet tracked for repeats; pedestrians' lines are.
- Busy spots are about 90–130 draw calls and up to 195k triangles; not measured on a phone.
- Traffic in a real knot can squeeze through itself after ~20 s rather than jam for good.
- A train hit is harder on cars than people, who are just shoved aside.
- Zebra crossings and give-way lines are placed by rule, not from the map.
- Making a tile of detail takes ~15 ms on a desktop (worst 30), so a slow phone may hitch once when driving into a new area.
- Only two road bridges are true decks (Amersham Road, Station Road); car park decks are flat.
- M40 bridges are cut off at the barrier.
- Lamp posts have no collision. Walkers pass slowly through hedges but not fences.
- Sound is only horn, bump and alarm until stage 6.
- Friends' cars are shown slightly in the past, so a hard bump can look a little different on each screen.

## Also in place
- Cloudflare builds `gtahp9` from `main`: deploy `npx wrangler deploy`, rooms only.
- `tools/route-5k.json`: the 5K race route, for stage 5.
