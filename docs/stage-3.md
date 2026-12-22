# Stage 3: living town

Also read: `docs/design.md` sections "Town life", "Driving and walking" (vehicle table) and "Multiplayer" (who controls what).

## Build
1. **Traffic** that keeps left, follows the road network, queues, gives way and honks. About 20 cars near each player, removed out of sight.
2. **Pedestrians** on pavements who dodge and comment. About 25 near each player. None near schools.
3. **Speech bubbles** when you walk up to a pedestrian, plus shouts at passing cars. See "Town life" for the rules.
4. **Reactions to being blocked or provoked,** for pedestrians and drivers, by temperament. Being attacked comes in stage 4.
5. **Dogs** on leads and loose in woods and parks. They bark, chase cars and always leap clear; nothing can hurt them. **Cats** on walls, bins and car bonnets, with the same protection.
6. **Gerald the goose** in the Old Town, chasing people on foot. The rest of the cast arrive in stage 5.
7. **Parked cars** from the shared seed, including 4x4s across two spaces.
8. **Trains** through the station, timed by the shared clock.
9. **Remaining vehicles:** delivery vans for six businesses (one van model, different paint, slogans in `js/text.js`), making drops and spilling their loads, plus taxi, bus, milk float, tractor. Police car, ambulance and fire engine come in stage 4 and the dodgem in stage 5.
10. **Day and night:** 24-minute day, headlights, street lights, lit windows.
11. **Handover** of traffic, pedestrians and animals between devices, nearest player in charge, with a margin to stop flicker. One device takes over a whole pile-up.
12. **Jokes:** first 60 passing shouts, 60 conversation lines and 20 dog-owner lines, from `docs/humour.md`.

## Done when
- Traffic runs for 30 simulated minutes without a permanent jam.
- With 4 players, handover produces no duplicate or vanishing cars.
- Walking up to any pedestrian gets a readable bubble on a phone in portrait, and lines don't repeat until the set is used up.
- Standing in front of someone never traps them or you: they get round, or push past, within 5 seconds.
- A stopped delivery van never blocks a road for good.
- No dog, cat or goose can be run over, and leads never stretch across a road or through a building.
- The phone frame rate is still acceptable with a full street.
- The user has tried it.
