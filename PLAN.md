# Plan

## Agreed
- **Style:** GTA 1/2 view from above, clean cartoon art, arcade handling, day and night.
- **Tone:** cartoon violence only. Cricket bat, cricket balls and throwable scones; people are knocked out and get up again.
- **Devices:** one page for phone (joystick, pedals, buttons) and desktop (keyboard, mouse, gamepad); portrait and landscape.
- **Map:** Holtspur, Old Town and New Town, including Bekonscot. The M40 is the southern edge and can't be crossed.
- **Names:** real streets and landmarks, parody names for businesses.
- **Player:** choose from a few invented characters.
- **Multiplayer:** rooms of up to 4, joined by link or code, no accounts. Free roam, races, cops and robbers, and co-op missions. Players can always attack each other. Solo play works offline.
- **Hosting:** game on GitHub Pages. Multiplayer server on Cloudflare (a Worker with one Durable Object per room, over WebSockets), deployed by linking this repo in the Cloudflare dashboard.
- **Networking:** each device controls its own player and the traffic and police nearest to it.

## Proposed, still open
- **Characters:** Nigel (runs faster), Barbara (wanted level fades faster), Tarquin (better handling), Dot (vehicles take less damage).
- **Missions:** The 7:42, Cream Tea Run, Range Against the Machine, Model Citizen, Beaconsfield 5K, Last Orders.
- **Parody names, places and running jokes:** first draft discussed; waiting for local in-jokes.

## Stages
1. Extended map, walking, driving, collisions, phone and desktop controls. Stop for a handling test.
2. Multiplayer rooms.
3. Shared traffic, pedestrians and trains.
4. Police, damage and cartoon weapons.
5. Missions, multiplayer modes, sound and polish.

## Known gaps in the current map
`map.js` is still the first version: a one-mile circle. It needs extending north and east (Bekonscot, the golf club and the east side of the Old Town) and cutting off at the M40.
