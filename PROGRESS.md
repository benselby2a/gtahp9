# Progress
**Stage 6 (polish) is built, with a shop and more, and waiting for a playtest.** Next: the user's feedback. No stage 7.

## Works
- Real business names on shopfronts, small ones included, several to a long building; home-run ones are not named (`tools/build_map.py`). Hanging signs name each shop again, and about 100 more that had no room (`b.u`).
- Pedestrians are only created or removed beyond what you can see (further when driving), and keep mostly to side streets.
- Real hills: the rules stay flat, and the shader lifts everything as it is drawn (`js/hills.js`, `js/hillshader.js`; heights from `tools/build_hills.py`, smoothed). Only your own car feels them (`HANDLING.weight`).
- The Old Town is from the user's photographs (2026-12-23): flint church, Royal Saracens Head, cottages and shopfronts. Other pubs' colours are guesses (`js/inns.js`); photographs would settle them.
- The New Town is from the user's photographs too: rows of shops (`js/newtown.js`, `js/parades.js`), and close detail on the station, The Chiltern (Wetherspoon's, the old cinema), Beech House, Waitrose, Sainsbury's and GAIL's (`js/keyplaces.js`, `js/station.js`). Those six fronts are from descriptions or guessed: photographs would settle them. Shop order is set in `tools/build_map.py` (`NEW_FRONTS`).
- Sound is generated; no radio (user: only worth it with a real station). Settings (title screen and big map): volume, wheel or buttons, joystick side (right unless changed), reduced motion, colour-safe markers, key bindings, and the saved game on its own page. One character each, made at the first Start or New game (`js/charscreen.js`): name, hairstyle, hair colour, clothes, trait. Friends see it; traits are off in races and cops and robbers. Hair and clothes change in Settings.
- A failed mission offers Try again (back beside its giver). Driving jobs, races and cops and robbers end if your car is destroyed. Settings: Mission log. ! marks who has a job. The pub dash (`PUBS` in `js/modedata.js`): most pubs in 3 minutes. The road line shows the next stop and the one after (`js/roadline.js`), and fades in a little way ahead of you (`CLEAR` in `js/routeline.js`).
- Player steering is eased (`HANDLING` in `js/vehicles.js`). Nothing steers for you (the user asked). On foot: quick starts, a run that gathers (`WALK`), a stick whose centre follows the thumb, blows that step in, stop time for an instant and queue early taps.
- People are one jointed skin each (`js/bodies.js`, about 10,000 triangles, crowds fewer), moved by `js/moves.js`. Feet are planted (`js/stride.js`), blows land when they arrive (`moveFor` in `js/weapons.js`), and everybody staggers, falls and gets up (`js/knocks.js`). 13 weapons, about 250 lying about (`js/armoury.js`). One thumb walks and drives (`js/input.js`); easy controls slow for bends (`HANDLING` in `js/vehicles.js`); blows go to whoever is locked on (`js/lockon.js`). You can’t walk through people (`js/crowd.js`).
- Pause button (Escape, or Start on a gamepad): carry on, settings, main menu. The game waits behind the title screen; in a room it can’t stop, and Main menu leaves the room. Solo games carry on where you left off (`js/resume.js`); a mission under way starts again.
- Camera button (C) swaps between above and behind you (`js/camera.js`); bridges climb (`js/deckheight.js`). Models are smooth-shaded (`turned`, `ball`, `soft` in `js/shapes.js`): about 8,000 triangles a car; far trees less.
- The offline copy (`sw.js`) checks every file against `files.json` (written by the commit hook) and fetches only what changed.
- 63,000 trees: real ones with measured heights (`tools/build_trees.py`), in six kinds (`js/trees.js`): woods from winter satellite photographs, garden trees by likelihood. Bare, blossom, green or autumn by the date, or as Settings says. Seen from above they are drawn at 0.55 of their height (`PRESSED`). Thick verges out of town (`VERGES` in `js/world.js`), but none between a house and its road (the user asked). Houses have lawns, drives (45 with cars on), paths and low hedges (`js/gardens.js`). Name plates stand at road ends (`js/nameplates.js`).
- Look: cloud shadows, smoke, leaves, Christmas lights (1 Dec to 6 Jan); sun, shadows and shine (`js/sunlight.js`, `js/surfaces.js`); `LEVELS` in `js/render.js` drops shadows, then textures, on slow phones. Traffic thins at night (`TRAFFIC.night`).
- Buildings follow their area's look (`js/buildingstyle.js`); roofs are worked out from the outline (`js/roofs.js`). Surveyed ones (Environment Agency LIDAR, `b.r`) wait on its site, which refuses us (429).
- The big map shows you as a glowing “You” marker, or “Find me” at the edge (tap it) when dragged away. Both maps mark new missions (not ones you've done), side jobs, races and games; tap the big map to set a waypoint; a blue road line leads to it, or to the mission's next place; Cops and robbers can be started from its mark.
- Shops are real businesses (`js/places.js`): Tesco Express, Waitrose and Sainsbury’s Local (food), Nuts About Bolts (tools, repair kit), Jolly Good Sport (ball, bat). A made-up stall near the start clears the wanted level. Car health is five chunks: a hard crash takes one, and they mend by themselves (`DAMAGE`). Car parks have real spaces (`js/parking.js`, `world.bays`), 1,440 of them, with up to 110 cars.
- Friends can ride in your car (Ride along; up to 3, sticking out of the sunroof) and throw things from it (`js/passengers.js`). Games for two or more besides cops and robbers: Pass the Gnome, Parking Wars, Getaway Driver, Protect the Trifle (`js/partygames.js`, numbers in `PARTY`). In a room a game asks everybody first (20 seconds, `ASK`): only those who say yes are moved, and a mission carries on for the rest (`js/invite.js`). Wins are kept by name, on every device that was there, with the last 3 rooms and who was in them (`js/myrooms.js`); the leader wears a crown.
- Joke boards on verges are gone (the user asked); closed roads keep theirs. On a computer, buttons show their keys (`js/keyhints.js`). New game offers your last character.
- Stages 1-5 (driving to rooms of 4). Tests: `node tests/run.js`, `node tests/e2e-rooms.mjs`.

## Waiting on the user
- Playtest on a real iPhone: frame rate, sound, the new controls. No performance work has been measured on a phone.
- The four new games have only been played by the tests, never by people: whether they are fun, and the numbers in `PARTY`.
- Whether to add: rewards per mission, saved weapons, a real radio station. A real game of cops and robbers; stage 2's second-device drive on the live site.

## Not yet confirmed
- No mission played through by hand. A first-time player has not tried mission 1. A new solo game opens with welcome cards (`js/welcome.js`) and a tutorial job, `first` (`js/lesson.js`): Marjorie sends you to GAIL’s, you park behind it, are mugged, and take a croissant back to her; it can be skipped, or replayed from Settings (`save.taught`).

## Known oddities
- Drawing at full detail: about 200 calls, 400k triangles, plus the shadow maps. Left alone: animals check every car each step; `map.js` (950 KB) and three.js load in full.
- A few police tests in `tests/trouble.test.js` fail now and then (officers spawn with `Math.random`); one spot they miss about half the time, as before the trees (measured 2026-12-23).
- Computer racers drive through traffic. Weapons are not saved. People pick paths simply. Each device runs its own police, rescue, computer dodgems, followers and spilled food.

Cloudflare builds `gtahp9` (rooms only) from `main`; `js/route5k.js` comes from `tools/route-5k.json`.
