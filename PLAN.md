# GTA HP9: build plan

A top-down cartoon crime caper set in the real streets of Beaconsfield. It runs in a browser on phones and desktops, alone or with up to 3 friends.

Status: **plan awaiting approval; no game code written.** Research results are in section 2, decisions still needed are in section 12.

## 1. What has been agreed

| Topic | Decision |
|---|---|
| Look | GTA 1/2 view from above, clean cartoon art, day and night |
| Tone | Cartoon violence: cricket bat, cricket balls, throwable scones. People are knocked out and get up again |
| Handling | Arcade: quick, forgiving, easy to drift |
| Devices | One page for phone and desktop |
| Map | Holtspur, Old Town and New Town, including Bekonscot. Nothing south of the M40 |
| Names | Real streets and landmarks, parody names for businesses |
| Player | Choose from a few invented characters |
| Multiplayer | Rooms of up to 4 on Cloudflare: free roam, races, cops and robbers, co-op missions. Players can always attack each other |
| Hosting | Game on GitHub Pages from `main`; rooms on Cloudflare, deployed by linking this repo |
| Working method | Every finished piece of work is merged to `main` |

## 2. What the research found

### Drawing the town: use WebGL, not Canvas 2D
Both were tested here with the real Old Town buildings.

| | Canvas 2D | WebGL (three.js) |
|---|---|---|
| Drawn per frame | 24 to 40 nearby buildings, redrawn wall by wall | All 3,367 buildings, 8,000 trees and 40 cars, in 3 draw calls |
| Script time per frame | 11 to 27 ms, drawing included | 0.4 ms, drawing excluded |
| Same, processor slowed 4x | 69 to 125 ms | 1.3 ms |

The test machine has no graphics chip, so these figures can't predict a phone's frame rate, and the two columns don't measure quite the same thing. They do show that WebGL takes nearly all the work off the processor. A 60 fps frame allows 16.7 ms. A camera looking straight down at real 3D blocks also gives the leaning GTA 1 buildings for free. three.js adds about 126 KB compressed. **A real phone test is the first gate in stage 1.**

### Map data: ready, needs a wider box
- Source: OpenStreetMap through Overture Maps' public S3 bucket. A wider download was tested and takes about a minute.
- The drivable network is well connected: 66.6 km in one piece, with only scraps of 140 m or less cut off.
- The current `map.js` is 732 KB, or 227 KB gzipped, so loading is quick.
- Bekonscot and the Curzon Centre fit in the wider box. The golf club is about 2.4 km east of centre, too far out to include.
- The M40 has no junction inside the map, so it is scenery with traffic.
- The data has no traffic lights in the area and only about 60 individually mapped trees, so garden trees will be generated.

### Cloudflare: the free plan is enough
- A prototype room was run in Cloudflare's local runtime: 4 players joined, a 5th was refused, and 420-byte updates at 10 per second reached everyone. The relay added about 6 ms (25 ms at worst). Real internet delay comes on top.
- Free daily allowance: 100,000 requests and 13,000 GB-seconds. Twenty incoming WebSocket messages count as one request; outgoing messages are free.
- A full room at 10 updates per second uses 7,200 requests and about 461 GB-seconds an hour. That allows **about 14 hours of full-room play a day**, with requests running out first. Beyond that, rooms stop working until midnight UTC; nothing is charged.
- Each player downloads about 12 KB a second, or 43 MB an hour.
- Deploys no longer cut off active rooms at once: a busy room can keep its old code for up to 5 minutes. The game must reconnect by itself anyway.
- Builds from GitHub: 3,000 free minutes a month, and the server can live in a subfolder of this repo.

### Netcode
- At 10 updates a second, other players need to be drawn about 150 ms in the past to look smooth. Your own car always responds instantly.
- Giving control of an object to whoever is interacting with it is a proven approach for small co-operative games. Its weak spot is objects that stay pressed together, so pile-ups need care.

### iPhone limits to design around
- Sound only starts after the first tap.
- The page can't lock the screen to landscape, so portrait must work properly.
- The system can cancel a touch at any time; the controls must treat that as letting go.
- Safari may delete saved progress after 7 days without a visit. Progress therefore gets a short "save code" that can be copied.
- Expect the connection to drop when the page goes to the background. Not confirmed by the research, so it needs testing on a phone.

### Local facts worth using
- The Charter Fair has been held in the Old Town since 1269, now on 10 May. Some residents want it scrapped.
- Bekonscot was the first model village in the world, and has a model of Enid Blyton's house.
- Terry Pratchett was born here. G. K. Chesterton lived in Grove Road. Disraeli was Earl of Beaconsfield.
- *Brief Encounter* is said to have filmed around Station Parade (the claim is uncited), and the Royal Saracens Head appears in *Thunderball*.
- Nick Park began the first *Wallace and Gromit* film at the film school.

## 3. The map

- **Extent:** about 3.6 km west to east and 2 km north to south. West edge past Holtspur, east edge past the London End roundabout, north edge past Bekonscot, south edge the M40.
- **Edges:** crash barrier and embankment along the M40. The other sides get roadworks on roads ("Road closed. We don't know why either") and thick hedges elsewhere. Road bridges over the M40 are closed.
- **Levels:** ground and bridge deck, so cars pass over and under each other at the railway.
- **Buildings:** real footprints and heights, pitched roofs on houses, varied brick, render and tile. Shops get parody signs. Landmarks get hand-made detail: the church tower, station, Town Hall, Bekonscot, film studios.
- **Ground:** roads with pavements and markings, drives, car parks, woods, pitches, pools, hedges.
- **Generated extras:** garden trees, parked cars, wheelie bins, post boxes, benches. They come from a fixed seed, so every player sees the same ones without sending any data.
- **Landmark safety:** schools and nurseries are plain buildings with no name, missions or pedestrians.

## 4. Controls

| Action | Phone | Desktop | Gamepad |
|---|---|---|---|
| Walk / steer | Left thumb joystick | WASD or arrows | Left stick |
| Accelerate, brake | Right thumb pedals | W and S | Triggers |
| Handbrake | Button | Space | A |
| Sprint | Push joystick to the edge | Shift | A |
| Get in or out | Button, shown when near a car | E | Y |
| Hit / throw | Button; throws aim at the nearest target | Mouse aim, left and right click | X / B |
| Horn | Button | H | Left stick click |
| Map | Tap minimap | M | Back |

- Joystick steering points the car where the thumb points, which is easier than left and right on a touchscreen. A "left and right buttons" option is in settings.
- Buttons are at least 44 px, stay clear of the notch and home bar, and can be swapped for left-handers.
- In portrait the view zooms out slightly and the controls sit below the action.

## 5. Driving and walking

- Fixed 60 steps a second, so handling is the same on every device.
- Each car has speed along and across its direction. Tyre grip removes the sideways part; the handbrake cuts grip, which makes the drift. Grass slows you, kerbs jolt, hedges break, trees and walls stop you.
- Cars collide as rectangles, buildings as their real outlines, using a grid so only nearby things are checked.

| Vehicle | Character |
|---|---|
| Hatchback | The all-rounder |
| 4x4 | Heavy, goes anywhere, parks badly |
| Sports car | Fastest, slides, fragile |
| Van | Slow to stop, smashes through things |
| Taxi | Starts fare jobs |
| Bus | Enormous, unstoppable, turns like a bus |
| Milk float | 15 mph, almost indestructible |
| Tractor | Slow, ignores mud and hedges |
| Police car | Fast, has a siren |
| Dodgem | Tiny, bounces off everything |

All values live in one table so they can be tuned after each playtest.

## 6. Town life

- **Traffic** keeps left, follows the road network, slows for bends, queues, gives way and honks. About 20 cars near each player.
- **Pedestrians** use pavements, jump clear and complain. About 25 near each player.
- **Trains** run to a clock through the station and flatten anything on the line.
- **Charter Fair:** in the game's calendar it takes over the Old Town every seventh day, with dodgems.
- **Day and night:** 24 minutes per day, with headlights, street lights and lit windows.

## 7. Trouble

| Stars | Name | Response |
|---|---|---|
| 1 | Tutting | Pedestrians tell you off |
| 2 | Strongly Worded Letter | A traffic warden pursues on foot |
| 3 | Neighbourhood Watch | Residents' 4x4s block roads |
| 4 | Actual Police | Police cars chase and ram |
| 5 | Front Page of the Local Paper | More police, roadblocks, helicopter searchlight |

- Stars fade once nobody can see you, faster in woods. Changing car helps.
- **Arrested:** an officer stays next to you for 1.5 seconds while you are nearly still. You pay a fine and restart at the Town Hall.
- **Knocked out:** health reaches zero. You pay a bill and restart at the medical centre.
- **Car damage** goes from dents to smoke to a cartoon bang that throws you clear.

## 8. Characters, missions and jokes

| Character | Perk |
|---|---|
| Nigel, commuter | Runs faster |
| Barbara, parish council | Stars fade faster |
| Tarquin, bored heir | Better grip |
| Dot, retired milk float driver | Vehicles take less damage |

| Mission | Outline |
|---|---|
| 1. The 7:42 | Reach the station before the train. Teaches driving |
| 2. Cream Tea Run | Six deliveries in the New Town against the clock |
| 3. Range Against the Machine | Steal a 4x4 and return it unscratched |
| 4. Model Citizen | Take a tiny locomotive from Bekonscot, stomping about as a giant, then lose the police |
| 5. Beaconsfield 5K | Race around the route from the Scalextric map |
| 6. Last Orders | Someone is trying to cancel the Charter Fair. Chase them through the Old Town |

- **Co-op:** all six work with 1 to 4 players. Money is shared, deliveries can be split up, and a mission fails only if everyone is out.
- **Side jobs:** taxi fares, 25 hidden gnomes, stunt course at the film studios.
- **Parody shops (first draft):** Waitless, Painsbury's, Tedious Express, Wellies, Dregs, Majestipsy, Wobblies Garden Centre, The Royal Sausage Head, The Old Town Liar, The Overweight Labrador. No real business appears in a crime storyline.
- **Running jokes:** growing potholes, tickets after 30 seconds of parking, 4x4s across two spaces, a librarian who only says "Ook", trains "delayed: leaves on a different line".

## 9. Multiplayer

**Joining:** "Play with friends" creates a five-letter code and a link. Up to 4 people; you can join mid-game and rejoin after a dropout. No accounts, no public room list. Communication is by preset shouts and a horn, with no text chat, so there is nothing to moderate.

**Modes**

| Mode | Rules |
|---|---|
| Free roam | Everyone in the same town; the wanted level is individual |
| Race | Choose a route (5K, Old Town loop, Holtspur dash), 3 laps or point to point |
| Cops and robbers | 2 v 2, 1 v 2 or 1 v 3. Robbers collect loot and escape; police arrest them. 5-minute rounds, then swap |
| Co-op missions | The six missions together |

**Who controls what**

| Thing | Controlled by |
|---|---|
| Your character and car | Your device |
| Traffic, pedestrians, police | The nearest player's device; handed over with a margin so control doesn't flicker |
| Missions, races, rounds, scores | The player who has been in the room longest; passes on if they leave |
| Time of day, trains, fair, parked cars | Nobody: worked out from a shared clock and seed |
| Membership, codes, 4-player limit | The Cloudflare room |

- **Updates:** compact binary, 10 a second, sent together in one message. Position, angle, speed and state take about 18 bytes per object. Idle players send less.
- **Hits:** the attacker's device decides and tells the victim's device, which applies the damage.
- **Getting in a car:** requests go through the room in order, so two people can't take the same car.
- **Trust:** a determined cheat could cheat. That is acceptable for private rooms among friends.
- **Server protection:** only accepts connections from the game's site, limits message size and rate, and refuses mismatched game versions with "please refresh".
- **If rooms are unavailable:** solo play carries on.

## 10. How the code is organised

Plain JavaScript modules with no build step, so Pages serves the repo as it is.

```
index.html          page, menus, HUD
css/game.css
js/main.js          start-up and game loop
js/world.js         map loading, collision grid, road network, route finding
js/render.js        three.js scene, camera, lighting
js/art.js           models for cars, people and landmarks
js/input.js         keyboard, mouse, touch, gamepad
js/vehicles.js      handling and vehicle table
js/people.js        walking, fighting, pedestrians
js/traffic.js       AI drivers and trains
js/police.js        wanted level and pursuit
js/missions.js      mission scripts and side jobs
js/net.js           rooms, updates, smoothing, handover
js/audio.js         engine, effects, radio (all generated, no files)
js/hud.js           minimap, map, messages
js/text.js          every joke, sign and line of dialogue, easy to edit
lib/three.module.min.js   fixed version, stored here
map.js              generated map
tools/              map download and build
server/             Cloudflare Worker and its settings
tests/              automated checks
```

Game rules are kept apart from drawing so they can be tested without a browser.

## 11. Stages

Each stage ends on `main`, live on the site, with a short list of things to try.

### Stage 1: driving
Wider map, WebGL town, walking, four vehicles, collisions, bridges, both control schemes, minimap, street names.
**Done when:** every main road can be driven without getting stuck; automated tests drive a car for 10 simulated minutes without it ending up inside a building; phone and desktop screens are checked in both orientations; **you confirm it runs smoothly on your phone and the handling feels right.** If the phone struggles, cut trees, shadows and resolution before anything else is built.

### Stage 2: rooms
Cloudflare Worker, codes and links, seeing each other drive, bumping, sharing cars, reconnecting.
**Done when:** four automated browsers share a room; it still works with 150 ms delay and jitter added; closing and reopening the page rejoins. **You link the repo in the Cloudflare dashboard**; I'll write the exact steps.

### Stage 3: living town
Traffic, pedestrians, parked cars, trains, the remaining vehicles, day and night, control handover between devices.
**Done when:** traffic runs for 30 simulated minutes without permanent jams, and handover causes no duplicates or vanishing cars.

### Stage 4: trouble
Health, damage, weapons, wanted levels, wardens, police, arrest, hospital, money.
**Done when:** every wanted level can be reached and escaped, on foot and by car, alone and together.

### Stage 5: story and modes
Character choice, six missions, side jobs, races, cops and robbers, the fair, saving.
**Done when:** each mission can be completed and failed, with 1 and with 4 players.

### Stage 6: polish
Sound, radio, landmark detail, jokes, settings, accessibility (colour-safe markers, reduced motion, remappable keys), performance.
**Done when:** a first-time player can finish mission 1 on a phone without help.

### Main risks

| Risk | What we do about it |
|---|---|
| Too slow on older phones | Phone test in stage 1; automatic quality levels |
| Handling isn't fun | Playtest and tune before building on it |
| Multiplayer feels jerky | Built second, so everything after it is made to work with it |
| Multi-car pile-ups misbehave online | One device takes over the whole pile-up; test specifically |
| Too much content | Stages 1 to 4 already make a complete game; missions can be added one at a time |

## 12. Decisions needed

Each has a default that will be used unless you say otherwise.

1. **Title.** "GTA" is a trademark and the site is public. *Default: keep the repo name, call the game "HP9: Strongly Worded Letter".*
2. **Start point.** The repo is public and centred on a home-sized postcode area. *Default: start players in the Old Town and remove the postcode from the current files. Older commits would still contain it.*
3. **Local jokes.** People, pets, streets, potholes, parking. *Default: the draft above; `js/text.js` makes them easy to add later.*

## Sources
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [deferred code updates](https://developers.cloudflare.com/changelog/post/2026-10-30-durable-objects-deferred-code-updates/) (read through search extracts)
- [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) and [subfolder setup](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): 100 GB of traffic a month, far more than needed
- Glenn Fiedler on [snapshot interpolation](https://gafferongames.com/post/snapshot_interpolation), [state synchronisation](https://gafferongames.com/post/state_synchronization/) and [shared control in networked physics](https://developers.meta.com/horizon/blog/networked-physics-in-virtual-reality-networking-a-stack-of-cubes-with-unity-and-physx/)
- [iOS Safari game problems](https://abratabia.com/mobile-web-games/ios-safari-gotchas.php) and [mobile web game guide](https://app.cinevva.com/tutorials/mobile-friendly-web-games.html) (developer blogs)
- [Beaconsfield](https://en.wikipedia.org/wiki/Beaconsfield) on Wikipedia and [the fair's record](https://heritageportal.buckinghamshire.gov.uk/Monument/MBC25590) at the Bucks Heritage Portal
- Rendering, map and room tests: run for this plan on 22 December 2026
