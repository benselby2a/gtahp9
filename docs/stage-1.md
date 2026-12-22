# Stage 1: driving

Walk and drive around the real town, on a phone or a desktop. No traffic, people, police or online play yet.

Also read: `docs/design.md` sections "The map", "Controls", "Driving and walking" and "Collisions".

## Build, in this order
1. **Wider map.** Update both tools and rebuild `map.js`.
   - New origin: Vinny & Ted, about 51.60142, -0.63700.
   - Download box, in degrees: west -0.6793, south 51.5926, east -0.6227, north 51.6189.
   - Metres from the new origin: x -2900 to 750, y -1750 to the M40 (x east, y south). Replace the circle with this outline. The southern edge follows the M40.
   - Drop schools' and nurseries' names. Remove leftover places south of the M40.
   - Setup: `pip install pyarrow s3fs shapely`. The download takes about a minute.
   - Known gaps: no traffic lights in the data; Bekonscot and the Curzon Centre fall outside the old circle but inside the new box.
2. **World rules** (`js/world.js`): collision grid, road network, two road levels, street-name lookup, map edges.
3. **Handling** (`js/vehicles.js`, `js/people.js`): walking, plus hatchback, 4x4, sports car and van. Collisions with buildings, trees, hedges, fences and other cars, using weight and angle. Street furniture and dents come later.
4. **Drawing** (`js/render.js`, `js/art.js`): three.js looking straight down through a perspective camera; whole town merged into a few meshes; pitched roofs; instanced trees.
5. **Controls** (`js/input.js`): touch, keyboard and mouse, gamepad.
6. **Display** (`js/hud.js`): minimap, full map, street name, get-in button, title screen.
7. **Quality levels:** measure frame time and reduce resolution, trees and shadows automatically. Show a frame counter with `?fps`.
8. **First jokes** (`js/text.js`): title screen, loading lines, road-closed signs, about 20 signs, plus shop names on buildings from `docs/names.md`. See `docs/humour.md`.

## Start of the game
The player stands outside **Vinny & Ted**, 10-12 The Broadway, Old Town. Its sign uses the real name. A hatchback is parked nearby. Place both on real pavement and road, not inside a building.

## Done when
- A test car drives between random points on the main roads for 10 simulated minutes without getting stuck or ending up inside a building.
- Head-on and glancing hits on walls behave differently, a van shoves a hatchback further than the reverse, and top-speed crashes never pass through anything.
- A car on a bridge and one beneath it don't collide.
- The player can't leave the map on foot or by car.
- Screens look right on phone and desktop sizes, portrait and landscape, with no page errors.
- The holding page is replaced and the live site works.
- **The user confirms it is smooth on their phone and fun to drive.** If it isn't smooth, fix that before stage 2.
