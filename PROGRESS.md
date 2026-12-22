# Progress

**Stage 5a (story) is built and waiting for a playtest.** Next: the user's feedback, then stage 5b (races, cops and robbers).

## Works
- Story: choose Nigel, Barbara, Tarquin or Dot (one perk each); seven cast at haunts; six missions in order, given by talking; side jobs (taxi, delivery round, ambulance, car fire, cat up a tree, stunt gates at the film school, lost dog), 25 gnomes, one adoptable dog; Charter Fair with dodgems on game day 1, 8, 15… (`?fair` forces it); saved on the device with a save code.
- In rooms one run is shared; the longest-present player who isn't hidden judges it. Hiding the game pauses solo play only.
- Phones: steering wheel (drag left and right anywhere on the left half); no accidental zoom.
- Weapons, fighting, five wanted levels, emergency services, arrest, hospital, money, tickets (stage 4).
- Driving, walking, traffic, pedestrians, animals, breakable street things, trains, day and night, rooms of 4 (stages 1–3).
- About 49,000 trees, including verge trees along streets. Shop fascias always face their street.
- Tests: `node tests/run.js` (about 1½ minutes); `node tests/e2e-rooms.mjs` (local Worker).

## Waiting on the user
- Playtest of 5a, including frame rate on a real iPhone with the extra trees.
- Stage 2 "done" still needs a drive with a second device on the live site.

## Not yet confirmed
- No mission has been played through by hand: they are tested by moving players to each spot. Time limits are guesses.
- Smooth on a real phone; two real devices; a real gamepad.

## Known oddities
- The 5K is a car race against three computer cars (the fastest takes about 5½ minutes). Rivals drive through traffic. Stage 5b's 5K race can build on it.
- The fair is one hour in seven in rooms; solo, every new game starts on a fair day.
- Each device moves its own computer dodgems, lead dogs, followers and spilled food.
- Each player's device runs their own police and rescue: they vanish if that player leaves.
- People pick paths simply; officers may climb a fence when stuck.
- Only two road bridges are true decks. Sound is simple beeps until stage 6.

Also: Cloudflare builds `gtahp9` (rooms only) from `main`; `js/route5k.js` comes from `tools/route-5k.json`.
