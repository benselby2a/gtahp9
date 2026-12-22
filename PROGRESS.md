# Progress

**Stage 4 (trouble) is built and waiting for a playtest.** Next: the user's feedback, then stage 5a.

## Works
- Weapons: start bare-handed; find bat, balls, scones, baguette, pan on pavements, and hammer, bat, pan, baguette outside made-up shops; Q or the weapon button opens a menu; arrest confiscates. What you pick up is per device. Weapons dent vehicles. Shop fascias in brand colours (js/shopsigns.js); trains pass under road bridges.
- Trouble: F or click to hit (HIT button on phones); health; car damage to cartoon bang; fast cars send people flying (they get up; most dive clear of slower ones); five wanted levels (warden, Watch 4x4s, police, dog, roadblocks, helicopter); ambulance and fire engine; arrest, hospital, money, parking tickets. Attacks, police and damage show in rooms. Arrests and police cars start at a police station by the railway station (an invented spot).
- 90 parked cars; rejoins after a reload; version bottom left (a room needs the same build).
- Walking and driving the wider town; drag to steer; a chase camera leans back behind the car; crashes and smashing; two road levels; minimap and full map.
- Traffic (about 20 near each player, 12–16 on slow phones): keeps left, queues, gives way, passes obstacles; drivers honk, shout, get out. Delivery vans stop and drop parcels, and spill when hit. You can take any of their cars once it is slow.
- Street furniture breaks off (for everyone); trains through the station; one-hour day with lights. Solo starts at 10:00; rooms use the server's clock. `?hour=22` to look at night.
- Rooms of 4 by code or link; names and shirt colours; friends on both maps; shared cars, bumps, shoved parked cars, broken hedges and horn.
- Shop signs use real names (user's choice). Van slogans in `docs/design.md` were written for parody names: check them in 3a.
- About 25 pedestrians near you (fewer on low detail): they chat if you stay with them a few seconds (otherwise only the odd remark), sometimes shout at fast cars, jump clear, and react to being blocked, bumped, honked at, followed or nearly run over, by temperament.
- Dogs on leads and loose in parks, cats on walls, bins and bonnets, Gerald in the Old Town. Spilled sausage rolls draw dogs; fish and chips draw Gerald. None can be run over.
- Skid marks, tyre smoke, puddle splashes, pigeons and comic crash words.
- iPhone home screen: takes a new build whole or not at all, opens offline (solo), full screen, screen stays awake, sound returns after switching apps.
- Speech bubbles stack, with a colour per speaker when several talk.
- Stage 2b graphics; map credit is in the README only.
- Tests: `node tests/run.js` (about a minute); `node tests/e2e-rooms.mjs` (~25 s, local Worker, 150 ms lag and jitter).

## Waiting on the user
- Stages 3b and 4, the effects and the home screen changes: try them on a real iPhone, including frame rate.
- Stage 2 "done" still needs a drive with a second device on the live site.

## Not yet confirmed
- Smooth on a real phone. Traffic handover tested in Node and two browsers, not on two real devices. Gamepad never tried with a real pad.

## Known oddities
- Each player's device runs their own police and rescue (no handover): they vanish if that player leaves. Others' officers aren't solid.
- Officers may climb a fence when stuck. Scones on the ground are seen only by whoever threw them.
- People pick paths simply: some cross roads at odd spots, and can turn back at a fence.
- Each device moves lead dogs and spilled food itself, so they can differ slightly between screens.
- Busy spots are about 90–130 draw calls and up to 195k triangles; not measured on a phone.
- Traffic in a real knot can squeeze through itself after ~20 s rather than jam for good.
- A train hit is harder on cars than people, who are just shoved aside.
- Zebra crossings and give-way lines are placed by rule, not from the map.
- Making a tile of detail takes ~15 ms on a desktop (worst 30), so a slow phone may hitch once when driving into a new area.
- Only two road bridges are true decks (Amersham Road, Station Road); car park decks are flat.
- M40 bridges are cut off at the barrier; lamp posts have no collision.
- Sound is only a few simple beeps (horn, bumps, siren, bat, bang) until stage 6.

Also: Cloudflare builds `gtahp9` (rooms only) from `main`; `tools/route-5k.json` is the 5K route for stage 5.
