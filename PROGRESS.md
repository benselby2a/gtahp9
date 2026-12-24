# Progress
**Stage 6 (polish) is built, with a shop and more, and waiting for a playtest.** Next: the user's feedback. No stage 7.

## Works
What each file does is in CLAUDE.md. Here: what the code doesn't say, and what the user asked for.
- Real business names on shopfronts, several to a long building; home-run ones are not named (`tools/build_map.py`, shop order `NEW_FRONTS`). About 100 signs that had no room are `b.u`.
- Pedestrians are only created or removed beyond what you can see, and keep mostly to side streets.
- Real hills: the rules stay flat and the shader lifts everything as drawn. Only your own car feels them (`HANDLING.weight`).
- Old Town from the user's photographs (2026-12-23); other pubs' colours are guesses (`js/inns.js`). New Town from their photographs too, but the fronts of the station, The Chiltern, Beech House, Waitrose, Sainsbury's and GAIL's are from descriptions or guessed. Photographs would settle both.
- Sound: real recordings, nobody has judged them by ear yet. Songs by Kevin MacLeod; none on foot. Car radio (Horse and Hound FM) replaces them when on and is turned down in a police chase (user asked); no presenter, news or adverts (user asked). People speak in bubbles only, no voices (user asked). The iPhone silent switch should silence the game (`audioSession`), not yet tried on a real one. Sound starts on.
- Settings include wheel or buttons, joystick side (right unless changed), reduced motion, colour-safe markers, `?fps`, key bindings. One character each, made at the first Start or New game, picked with arrows, all on one phone screen; no attributes (user asked). Friends see it.
- Nothing steers for you (user asked). Easy controls slow for bends. You can’t walk through people. People go round café tables and planters, but not yet the station's or Bekonscot's.
- Patrol cars are normal British ones (user asked); the station is a beach patrol, “The Police”, from the user's photograph; people call them the rozzers.
- Behind the menus the camera tours busy streets. All signs stand upright; from above, shop signs lean to be read. A new game starts in the car park with car and Marjorie in view; on a computer the tutorial's words are large and yellow; only optional tips stop the game, not steps you must take. Pause also happens by itself when the window is hidden; a room can't be paused. Solo games carry on where you left off.
- Races and the pub dash start only at their own start line (user asked).
- Offline copy checks every file against `files.json` and fetches only what changed.
- 63,000 trees: real ones with measured heights, woods from winter satellite photographs, garden trees by likelihood. Season by date or Settings. No verge trees between a house and its road (user asked).
- A day lasts 24 minutes. Christmas lights 1 Dec to 6 Jan. Slow phones drop shadows, then textures. Surveyed roofs (Environment Agency LIDAR, `b.r`) wait on its site, which refuses us (429).
- Only a made-up stall near the start clears the wanted level. Car health is five chunks that mend by themselves. Friends can ride in your car (up to 3, on the sunroof) and throw things. Games for two or more are in `js/partygames.js`; a game asks everybody first, only those who say yes are moved. Wins and the last 3 rooms are kept by name on each device.
- Joke boards on verges are gone (user asked); closed roads keep theirs.

## Waiting on the user
- Playtest on a real iPhone: frame rate, sound, the new controls. No performance work has been measured on a phone.
- The four new games have only been played by the tests, never by people: whether they are fun, and the numbers in `PARTY`.
- Whether to add: rewards per mission, saved weapons, a real radio station. A real game of cops and robbers; stage 2's second-device drive on the live site.

## Not yet confirmed
- No mission played through by hand. A first-time player has not tried mission 1. A new solo game opens with two welcome cards (`js/welcome.js`; how missions and challenges work comes after the tutorial) and a tutorial job, `first` (`js/lesson.js`): Marjorie sends you to GAIL’s, you park behind it, are mugged by two men, so as to learn Change target (X, a button on a computer), and take a croissant back to her; it can be skipped, or replayed from Settings (`save.taught`).

## Known oddities
- Drawing at full detail: about 200 calls, 400k triangles, plus the shadow maps. Left alone: animals check every car each step; the map and three.js load in full (1.3 MB as sent, 2026-12-24).
- Loading: the town within 330 m is built first, the rest while you play (`RISE` in `js/town.js`); cars and faces are made when first near. The bar's stages are `LOAD_STEPS`. A change to the map, plots, signs or trees needs `node tools/build_treeroom.mjs` (a test says so).
- A few police tests in `tests/trouble.test.js` fail now and then (officers spawn with `Math.random`); one spot they miss about half the time, as before the trees (measured 2026-12-23).
- Computer racers drive through traffic. Weapons are not saved. People pick paths simply. Each device runs its own police, rescue, computer dodgems, followers and spilled food.

Cloudflare builds `gtahp9` (rooms only) from `main`; `js/route5k.js` comes from `tools/route-5k.json`.
