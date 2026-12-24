# Grand Theft Beaconsfield

Top-down cartoon driving game set in Beaconsfield. Phones and desktops, solo or online rooms of up to 4.

## Starting a session
0. Run `git config core.hooksPath tools/hooks` so each commit stamps `js/version.js` (the version shown bottom left).
1. Read `PROGRESS.md`. All the planned stages are built: work now comes from what the user asks for.
2. Don't read `docs/stage-*.md` or `PLAN.md` unless a request needs a decision they record.

## Rules
- Always merge finished work to `main` and push. GitHub Pages serves the root of `main`.
- Plain JavaScript modules, no build step, no CDN. three.js is stored in `lib/` at a fixed version.
- One job per file. Split any file that passes about 500 lines.
- Game rules never import three.js or touch the page, so they can be tested in Node.
- All player-facing words live in `js/text.js` (the story's in `js/storytext.js`, pedestrians' in `js/folktext.js`, settings, help, car and shop in `js/noticetext.js`). The game's name, Grand Theft Beaconsfield (GTB for short), is in `index.html`, `manifest.webmanifest`, `icons/logo.svg` and the icon images.
- Handling and tuning numbers live in one table per system.
- Anything random that players must agree on comes from the shared seed, never `Math.random()`.
- Real street, landmark and business names (`docs/names.md`). No real business in a crime storyline (the wanted level is cleared only at a made-up stall).
- Schools and nurseries: plain unnamed buildings, no pedestrians, no missions.
- What people say is dry Middle England (“mustn’t grumble”, “that takes the biscuit”, “bit of a mare”), not village fête: no more bunting, marrows, raffles, quiche or parish committees (the user asked, 2026-12-24).
- Cartoon violence only: people are knocked out and get up again.
- Don't write anyone's home address or postcode into the repo.
- No map credit on screen (the user asked, 2026-12-22). The OpenStreetMap credit stays in `README.md`.

## Saving tokens
- **Never open or print `map.js`, `js/treedata.js`, `js/treeroom.js`, `tools/osm/` or `lib/`.** Query the map with a short Node script that prints a few lines.
- Search for what you need instead of reading whole files.
- Tests print one line when they pass and only the failure when they don't.
- Keep tests quick: no fixed sleeps where you can wait for a condition, and no drawing that nobody looks at.
- Take screenshots only when the look has changed, at low resolution. Use `tools/shot.mjs`; don't write a new harness.
- Farm work out (the user asked, 2026-12-24): they send requests as they come, you decide who does what. Give independent parts, in separate files, to subagents at once; do small jobs, and any touching the same files, yourself. Tell each agent which files are its own, and not to commit. You check, test, merge and report.

## Files
| File | Job |
|---|---|
| `js/main.js` | start-up, fixed 60 Hz loop |
| `js/game.js` | player, parked cars, getting in and out, repairs |
| `js/world.js` | map loading, collision grid, road network, routes, levels |
| `js/vehicles.js`, `js/people.js` | handling and crashes; walking (fighting later) |
| `js/render.js` | moving things on screen |
| `js/camera.js` | the camera from above, from behind, and down the busy streets behind the menus (`TOUR`); sky and haze |
| `js/treedata.js`, `js/treekinds.js` | where the real trees are, how tall and what kind (from `tools/build_trees.py`; never open); the kinds, and the seasons by date |
| `js/trees.js` | drawing trees: six kinds, in leaf or bare, ragged close to, swaying |
| `js/deckheight.js` | how high a bridge is at each point |
| `js/hills.js`, `js/hilldata.js` | how high the ground is, and how steep (for the rules too); the heights (from `tools/build_hills.py`; never open) |
| `js/hillshader.js`, `js/terrain.js` | lifts everything drawn on to the hills; the land itself, and heights measured from where you are |
| `js/town.js` | puts the town together in tiles: near the start first, the rest a little in each frame (`createRising`); bridges; close-up detail near you |
| `js/buildingstyle.js` | what each part of town is built of: walls, roofs, beams |
| `js/inns.js` | the Old Town's pubs and restaurants: colours, timbers, awnings and the picture on each sign |
| `js/oldtown.js`, `js/church.js`, `js/forecourt.js` | drawing the Old Town: timbering, sashes, porches, shopfronts, chimneys; St Mary's tower and churchyard; pub tables, tubs and what stands outside the Saracens Head |
| `js/newtown.js`, `js/parades.js` | the New Town: which buildings are its rows of shops, their height, the six key places; drawing the rows and their shopfronts |
| `js/keyplaces.js`, `js/station.js`, `js/highstreet.js` | the key places' fronts; the station's platforms, canopies, bridge and boards; paving, planters and mini-roundabout |
| `js/roofs.js` | pitched roofs: a ridge for each wing of a building |
| `js/surfaces.js`, `js/sunlight.js` | brick, tiles, grass, glass and paint, worked out in the shader (`KIND`); the sun and its shadows (`sunlit`, `CASTS`) |
| `js/buildings.js`, `js/ground.js`, `js/plants.js` | houses and shops; ground, roads and markings; hedges, fences |
| `js/cars.js`, `js/bigcars.js` | car models, wheels and brake lights |
| `js/figures.js`, `js/bodies.js`, `js/moves.js` | people: looks (`lookFor`) and joints; the one skin over them; every way they move (`walk`, `ACTS`) |
| `js/stride.js`, `js/knocks.js` | where feet are planted and how a leg bends to reach (tested in Node); being hit, falling and getting up, for anybody |
| `js/gait.js` | the weight in how you and cars move: leaning, guard, springs |
| `js/mesh.js`, `js/shapes.js` | drawing helpers for the fixed town and for moving models |
| `js/art.js` | signs, name tags, the ring, flying bits |
| `js/input.js` | keyboard, touch (a stick to walk, a wheel and pedals to drive, or one thumb for both), mouse, gamepad |
| `js/hud.js`, `js/quality.js` | minimap, big map, buttons, frame rate; automatic detail levels, remembered on the device |
| `js/screen.js` | the screen's true height (home-screen iPhones report it short) |
| `js/resume.js` | where you were when you left, and carrying on from there |
| `js/routeline.js`, `js/roadline.js` | the blue line on the road to where you go next, and a paler one to the place after; which places, and the way by road, or along the pavement on foot |
| `js/mapmarks.js` | missions, races, games, the waypoint and you on the maps |
| `js/signs.js`, `js/shopsigns.js` | where every sign goes; shop fascias, hanging signs in each business's colours, and street name plates |
| `js/nameplates.js` | which corner each street's name plate stands on |
| `js/gardens.js`, `js/gardenview.js` | each house's plot: drive, path, front hedge, and where trees may not stand (`inFront`); drawing lawns, drives and flowerbeds |
| `js/frontage.js` | which way a building faces, and on to which road |
| `js/sounds.js`, `js/audio.js`, `js/engines.js`, `js/heard.js` | every sound: its recordings, loudness and reach; playing them, placed around you; engines, skids and sirens; which event makes which sound |
| `sounds/`, `tools/build_sounds.py` | the recordings, who made them (`CREDITS.md`, keep it true); cutting them to size |
| `js/treeroom.js` | which trees there is room for, worked out beforehand (from `tools/build_treeroom.mjs`; never open) |
| `js/text.js`, `js/util.js` | words; maths and seeded random |
| `js/folktext.js`, `js/noticetext.js` | what people on foot say; settings, help, loading tips, car and shop words |
| `js/settings.js`, `js/settingsview.js`, `js/savepanel.js` | settings and key bindings; their menu and its pages (`PAGES`); its saved game page |
| `js/shop.js`, `js/shophud.js` | shops and garages: what they sell and do (the businesses are listed in `places.js`); the shop's card |
| `js/welcome.js` | a new game's opening cards: hello, and who to talk to first; after the tutorial, how missions and challenges work |
| `js/parking.js` | car parks: a space everywhere one fits along the lanes, and the cars in them |
| `js/lessoncard.js` | the tutorial's card, which stops the game for each new thing until dismissed |
| `js/lesson.js`, `js/help.js` | the tutorial (a croissant from GAIL's and back to Marjorie), which shows the controls, and its two muggers; what to do next, until mission 1 is done |
| `js/scenery.js`, `js/xmas.js` | cloud shadows, chimney smoke, leaves; December's lights and trees |
| `js/landmarks.js` | Town Hall, Bekonscot, film school, Vinny & Ted |
| `js/roads.js`, `js/traffic.js`, `js/drivers.js` | traffic lanes; driving, queuing, giving way; tempers and delivery drops |
| `js/trouble.js`, `js/wanted.js` | health, arrest, hospital, money, tickets; the wanted level |
| `js/policestyle.js` | the beach-patrol look of the police station (pink lettering, tower, palms, cones); its cars are normal British ones (the user asked) |
| `js/police.js`, `js/rescue.js`, `js/units.js`, `js/pilot.js` | wardens to helicopter; ambulance and fire engine; their slots and crews; driving them |
| `js/weapons.js`, `js/reactions.js`, `js/damage.js` | fists and weapons; how people take being hit; dents to bang |
| `js/lockon.js`, `js/lockview.js` | who you are aiming at, by itself or tapped; the marker round them |
| `js/armoury.js`, `js/weaponmodels.js` | where weapons lie and which shops have them; what they look like |
| `js/troubleview.js`, `js/troublehud.js` | what trouble looks like; health, stars, money, cards |
| `js/charscreen.js`, `js/portrait.js` | making your character, and changing its look; the turning picture of it |
| `js/story.js` | what is on offer, the run under way, gnomes, dogs, perks, sharing it in a room |
| `js/missions.js`, `js/missiondata.js` | judging a run; every mission and side job as a list of steps |
| `js/places.js`, `js/route5k.js` | where the cast, gnomes and jobs are; the 5K course |
| `js/modes.js`, `js/modedata.js`, `js/modehud.js` | races, the pub dash and cops and robbers: rounds, scores and who has won most; courses and numbers; menu and results |
| `js/partygames.js`, `js/partyview.js` | Pass the Gnome, Parking Wars, Getaway Driver, Protect the Trifle: their rules and numbers; the gnome, trifle, spaces and crown |
| `js/invite.js`, `js/myrooms.js` | the card asking who wants to play a game; rooms kept on this device, with friends and wins |
| `js/passengers.js` | riding in a friend's car: getting in and out, seats, who is in what |
| `js/music.js`, `music/`, `tools/build_music.py` | which song goes with what, fetching it when first needed, and fading; the loops and who wrote them (`CREDITS.md`); cutting them |
| `js/radio.js` | the car radio, one made-up station with music only, and none in emergency vehicles (the user asked): what plays when, the length of each song |
| `js/clockface.js` | the clock on the map: the time in the game |
| `js/keyhints.js` | the key in brackets on each button, on a computer |
| `js/fair.js`, `js/characters.js`, `js/save.js` | Charter Fair and dodgems; what a character can look like; saving and save codes |
| `js/storyview.js`, `js/storyhud.js` | cast, markers and props; goal bar, talk card, title choices |
| `js/pavements.js`, `js/townsfolk.js` | where people walk; pedestrians, chats and reactions |
| `js/crowd.js` | people take up room: nobody can walk through or stand in anybody |
| `js/animals.js`, `js/sharefolk.js` | dogs, cats, Gerald; who looks after which person |
| `js/chatter.js`, `js/stack.js` | which line comes next (words in `text.js`); fitting bubbles together, and never over the player |
| `js/folkview.js` | people and animals on screen, one mesh each |
| `js/puddles.js`, `js/pigeons.js` | where water lies and who splashes; pigeons taking off |
| `js/clutter.js` | where tables, planters, tubs and the like stand in front of buildings, so that people go round them |
| `js/skids.js`, `js/fxview.js` | skid marks and tyre smoke; puddles, splashes, pigeons and crash words |
| `js/furniture.js`, `js/loose.js`, `js/trains.js`, `js/daynight.js` | breakable street things; spilt loads; trains; time of day |
| `js/trafficview.js`, `js/streetview.js`, `js/trainview.js`, `js/night.js`, `js/bubbles.js` | what each of those looks like; speech bubbles |
| `js/sharetraffic.js` | who looks after which traffic car, and handing it over |
| `js/protocol.js` | what client and server share: codes, names, limits, binary update |
| `js/net.js`, `js/share.js`, `js/smooth.js` | socket and reconnecting; shared-town rules; smoothing |
| `js/lobby.js`, `js/friends.js` | title screen choices and room panel; other players on screen |
| `sw.js`, `js/wake.js` | offline copy (list every new file in `sw.js`); screen staying awake |
| `js/update.js` | starts the game again, by itself, when the site has a newer build and nothing would be lost |
| `js/version.js`, `files.json`, `tools/hooks/` | version and commit time; every file's fingerprint, so phones never mix builds; written by the hook |
| `server/` | the rooms: one Durable Object per room |
| `wrangler.jsonc` | the Cloudflare Worker `gtahp9`: rooms only, not the website |
| `icons/`, `manifest.webmanifest` | browser and home screen icons |
| `tools/` | map download and build (Python); `shot.mjs` screenshots |
| `tests/` | `node tests/run.js` (quick; `TIMES=1` shows the slow ones); `node tests/e2e-play.mjs` (does it start and play, one browser); `node tests/e2e-rooms.mjs` (two browsers and the local Worker, after `npm install` in `server/`); `browserkit.mjs` is what those share |

Update this table when files are added or change job.

## Ending a piece of work
1. Small change: `node tests/e2e-play.mjs` and the `tests/*.test.js` files for what you touched. Anything bigger: `node tests/run.js` too, and `node tests/e2e-rooms.mjs` if rooms, sharing or games changed. Never push without `e2e-play` passing.
2. Update `PROGRESS.md`. Keep it under 40 lines by replacing old detail.
3. Merge to `main`, push, and give the user a short list of things to try.
4. After their feedback is fixed and merged, tell them it's a good time to `/clear`.
