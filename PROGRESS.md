# Progress

**Stage 1 (driving) is built and waiting for playtesting.** Next: the user's feedback, then stage 2 (`docs/stage-2.md`).

## Works
- Playtest change: drag left and right to steer, and the view turns so the car faces up.
- Wider map (origin Vinny & Ted, M40 along the south), start outside the pub.
- Walking; hatchback, 4x4, sports car, van; 90 parked cars; crashes, smashed hedges, fences and saplings.
- Two road levels, closed roads, shop signs, joke boards, minimap and draggable full map.
- Touch, keyboard and gamepad; automatic quality; `?fps` shows the frame rate.
- `node tests/run.js`: crash rules, bridges, ten minutes of test driving.

## Not yet confirmed
- **Smooth and fun on a real phone.** Only tested in headless Chromium. Settle this before stage 2.
- Gamepad never tried with a real pad.

## Waiting on the user
- Turn on GitHub Pages if it is not on: Settings, Pages, branch `main`, folder `/ (root)`.
- Before stage 2 can go live: link this repo in the Cloudflare dashboard. Stage 2 supplies the steps.

## Known oddities
- Only two road bridges are true decks (Amersham Road, Station Road); car park decks are flat.
- M40 bridges are cut off at the barrier.
- Walkers pass slowly through hedges but not fences.
- Sound is only horn, bump and alarm until stage 6.

## Also in place
- `tools/route-5k.json`: the 5K race route, for stage 5.
