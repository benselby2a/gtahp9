# GTA:Bucks: plan

A top-down cartoon crime caper set in the real streets of Beaconsfield.

## Agreed

| Topic | Decision |
|---|---|
| Name | GTA:Bucks. "GTA" is a trademark, so the name is set in one place in case it has to change |
| Start | Outside Vinny & Ted in the Old Town |
| Humour | Lots of gentle middle-England village comedy, all original: `docs/humour.md` |
| Look | GTA 1/2 view from above, clean cartoon art, day and night |
| Tone | Cartoon violence: cricket bat, cricket balls, throwable scones. People are knocked out and get up again |
| Handling | Arcade: quick, forgiving, easy to drift |
| Devices | One page for phone and desktop |
| Map | Holtspur, Old Town and New Town, including Bekonscot. Nothing south of the M40 |
| Names | Real streets and landmarks, parody names for businesses, except Vinny & Ted |
| Player | Choose from a few invented characters |
| Multiplayer | Rooms of up to 4 on Cloudflare: free roam, races, cops and robbers, co-op missions. Players can always attack each other |
| Hosting | Game on GitHub Pages from `main`; rooms on Cloudflare, deployed by linking this repo |
| Working method | Every finished piece of work is merged to `main` |

## Stages

Each stage ends on `main`, live on the site, with a list of things to try.

| Stage | Result | Brief |
|---|---|---|
| 1. Driving | Walk and drive around the whole town, phone and desktop | `docs/stage-1.md` |
| 2. Rooms | Up to 4 people driving together | `docs/stage-2.md` |
| 2b. Graphics | Better buildings, ground, cars and people | `docs/stage-2b.md` |
| 3a. On the road | Traffic, delivery vans, parked cars, breakable street furniture, trains, day and night | `docs/stage-3a.md` |
| 3b. On the pavement | Pedestrians who talk and react, dogs, cats, Gerald the goose | `docs/stage-3b.md` |
| 4. Trouble | Weapons, damage, wanted levels, police, ambulance, fire engine | `docs/stage-4.md` |
| 5. Story and modes | Characters, missions, the village cast, adoptable dogs, races, cops and robbers | `docs/stage-5.md` |
| 6. Polish | Sound, detail, more jokes, settings | `docs/stage-6.md` |

## Working routine

1. Say **"Start the next stage"**. Claude reads `PROGRESS.md` and that stage's brief, builds, tests, and merges to `main`.
2. Play it, then send all your feedback in one message.
3. Claude fixes it, updates `PROGRESS.md` and merges again.
4. Type `/clear`, or start a new session on this repo, and repeat.

## Main risks

| Risk | What we do about it |
|---|---|
| Too slow on older phones | Phone test in stage 1; automatic quality levels |
| Handling isn't fun | Playtest and tune before building on it |
| Multiplayer feels jerky | Built second, so everything after it is made to work with it |
| Multi-car pile-ups misbehave online | One device takes over the whole pile-up; test specifically |
| Too much content | Stages 1 to 4 already make a complete game; missions can be added one at a time |

## More detail
- `docs/design.md`: how everything in the game works
- `docs/names.md`: parody names for shops, pubs and restaurants
- `docs/humour.md`: tone, cast and sample lines
- `docs/research.md`: test results, limits and sources
