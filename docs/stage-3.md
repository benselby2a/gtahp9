# Stage 3: living town

Also read: `docs/design.md` sections "Town life", "Driving and walking" (vehicle table) and "Multiplayer" (who controls what).

## Build
1. **Traffic** that keeps left, follows the road network, queues, gives way and honks. About 20 cars near each player, removed out of sight.
2. **Pedestrians** on pavements who dodge and comment. About 25 near each player. None near schools.
3. **Dogs** on leads and loose in woods and parks. They bark, chase cars and always leap clear; nothing can hurt them. **Cats** on walls, bins and car bonnets, with the same protection.
4. **Gerald the goose** in the Old Town, chasing people on foot. The rest of the cast arrive in stage 5.
5. **Parked cars** from the shared seed, including 4x4s across two spaces.
6. **Trains** through the station, timed by the shared clock.
7. **Remaining vehicles:** delivery vans for six businesses (one van model, different paint, slogans in `js/text.js`), making drops and spilling their loads, plus taxi, bus, milk float, tractor. Police car, ambulance and fire engine come in stage 4 and the dodgem in stage 5.
8. **Day and night:** 24-minute day, headlights, street lights, lit windows.
9. **Handover** of traffic, pedestrians and animals between devices, nearest player in charge, with a margin to stop flicker. One device takes over a whole pile-up.
10. **Jokes:** first 60 pedestrian lines and 20 dog-owner lines, from `docs/humour.md`.

## Done when
- Traffic runs for 30 simulated minutes without a permanent jam.
- With 4 players, handover produces no duplicate or vanishing cars.
- A stopped delivery van never blocks a road for good.
- No dog, cat or goose can be run over, and leads never stretch across a road or through a building.
- The phone frame rate is still acceptable with a full street.
- The user has tried it.
