# Research findings

Done on 22 December 2026, before any building.

## Drawing the town: use WebGL, not Canvas 2D
Both were tested here with the real Old Town buildings.

| | Canvas 2D | WebGL (three.js) |
|---|---|---|
| Drawn per frame | 24 to 40 nearby buildings, redrawn wall by wall | All 3,367 buildings, 8,000 trees and 40 cars, in 3 draw calls |
| Script time per frame | 11 to 27 ms, drawing included | 0.4 ms, drawing excluded |
| Same, processor slowed 4x | 69 to 125 ms | 1.3 ms |

The test machine has no graphics chip, so these figures can't predict a phone's frame rate, and the two columns don't measure quite the same thing. They do show that WebGL takes nearly all the work off the processor. A 60 fps frame allows 16.7 ms. A camera looking straight down at real 3D blocks also gives the leaning GTA 1 buildings for free. three.js adds about 126 KB compressed. **A real phone test is the first gate in stage 1.**

## Map data: ready, needs a wider box
- Source: OpenStreetMap through Overture Maps' public S3 bucket. A wider download was tested and takes about a minute.
- The drivable network is well connected: 66.6 km in one piece, with only scraps of 140 m or less cut off.
- The current `map.js` is 732 KB, or 227 KB gzipped, so loading is quick.
- Bekonscot and the Curzon Centre fit in the wider box. The golf club is about 2.4 km east of centre, too far out to include.
- The M40 has no junction inside the map, so it is scenery with traffic.
- The data has no traffic lights in the area and only about 60 individually mapped trees, so garden trees will be generated.

## Cloudflare
The free plan is enough.

- A prototype room was run in Cloudflare's local runtime: 4 players joined, a 5th was refused, and 420-byte updates at 10 per second reached everyone. The relay added about 6 ms (25 ms at worst). Real internet delay comes on top.
- Free daily allowance: 100,000 requests and 13,000 GB-seconds. Twenty incoming WebSocket messages count as one request; outgoing messages are free.
- A full room at 10 updates per second uses 7,200 requests and about 461 GB-seconds an hour. That allows **about 14 hours of full-room play a day**, with requests running out first. Beyond that, rooms stop working until midnight UTC; nothing is charged.
- Each player downloads about 12 KB a second, or 43 MB an hour.
- Deploys no longer cut off active rooms at once: a busy room can keep its old code for up to 5 minutes. The game must reconnect by itself anyway.
- Builds from GitHub: 3,000 free minutes a month, and the server can live in a subfolder of this repo.

## Netcode
- At 10 updates a second, other players need to be drawn about 150 ms in the past to look smooth. Your own car always responds instantly.
- Giving control of an object to whoever is interacting with it is a proven approach for small co-operative games. Its weak spot is objects that stay pressed together, so pile-ups need care.

## iPhone limits to design around
- Sound only starts after the first tap.
- The page can't lock the screen to landscape, so portrait must work properly.
- The system can cancel a touch at any time; the controls must treat that as letting go.
- Safari may delete saved progress after 7 days without a visit. Progress therefore gets a short "save code" that can be copied.
- Expect the connection to drop when the page goes to the background. Not confirmed by the research, so it needs testing on a phone.

## Local facts worth using
- The Charter Fair has been held in the Old Town since 1269, now on 10 May. Some residents want it scrapped.
- Bekonscot was the first model village in the world, and has a model of Enid Blyton's house.
- Terry Pratchett was born here. G. K. Chesterton lived in Grove Road. Disraeli was Earl of Beaconsfield.
- *Brief Encounter* is said to have filmed around Station Parade (the claim is uncited), and the Royal Saracens Head appears in *Thunderball*.
- Nick Park began the first *Wallace and Gromit* film at the film school.

## Sources
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [WebSockets](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) and [deferred code updates](https://developers.cloudflare.com/changelog/post/2026-10-30-durable-objects-deferred-code-updates/) (read through search extracts)
- [Workers Builds limits](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) and [subfolder setup](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits): 100 GB of traffic a month, far more than needed
- Glenn Fiedler on [snapshot interpolation](https://gafferongames.com/post/snapshot_interpolation), [state synchronisation](https://gafferongames.com/post/state_synchronization/) and [shared control in networked physics](https://developers.meta.com/horizon/blog/networked-physics-in-virtual-reality-networking-a-stack-of-cubes-with-unity-and-physx/)
- [iOS Safari game problems](https://abratabia.com/mobile-web-games/ios-safari-gotchas.php) and [mobile web game guide](https://app.cinevva.com/tutorials/mobile-friendly-web-games.html) (developer blogs)
- [Beaconsfield](https://en.wikipedia.org/wiki/Beaconsfield) on Wikipedia and [the fair's record](https://heritageportal.buckinghamshire.gov.uk/Monument/MBC25590) at the Bucks Heritage Portal
- Rendering, map and room tests: run for this plan on 22 December 2026
