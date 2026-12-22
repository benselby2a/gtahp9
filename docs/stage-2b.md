# Stage 2b: graphics

Make the town and the things in it look better, without making phones slower.

Most of the work is in `js/town.js` (about 440 lines, so split it first: buildings, ground, plants) and `js/art.js`.

## Build
1. **Buildings:** pitched and varied roofs, chimneys, doors and windows, shopfronts with awnings, more shades of brick and tile. Vinny & Ted gets a little extra.
2. **Ground:** kerbs, road markings (junctions, crossings, parking bays), varied grass and pavement, driveways, flowerbeds and hanging baskets.
3. **Cars:** curved bodies, proper windscreens, wheels that turn and steer, brake lights. Each type easy to tell apart from above.
4. **People:** rounder shapes and clearer faces and clothes, built so later stages can make many different villagers from the same parts.

## Rules
- All drawn in code: no image or model files.
- Detail comes and goes with the levels in `js/quality.js`; the lowest looks about as it does now.
- Nothing that changes collisions, the map or what rooms send.
- Outlines, skid marks, smoke and softer shadows are not part of this stage.

## Done when
- Before and after screenshots of the same three places (Old Town, New Town shops, a residential street), in portrait and landscape.
- Draw calls and triangles counted before and after at the busiest of those places, and reported to the user.
- Cars, people and signs are still readable on a phone.
- The quick tests and the room test pass.
- The user has tried it on their phone, with `?fps`, and is happy with the look and the frame rate.
