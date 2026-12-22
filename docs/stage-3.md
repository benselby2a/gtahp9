# Stage 3: living town

Also read: `docs/design.md` sections "Town life", "Driving and walking" (vehicle table) and "Multiplayer" (who controls what).

## Build
1. **Traffic** that keeps left, follows the road network, queues, gives way and honks. About 20 cars near each player, removed out of sight.
2. **Pedestrians** on pavements who dodge and comment. About 25 near each player. None near schools.
3. **Parked cars** from the shared seed, including 4x4s across two spaces.
4. **Trains** through the station, timed by the shared clock.
5. **Remaining vehicles:** taxi, bus, milk float, tractor. The police car comes in stage 4 and the dodgem in stage 5.
6. **Day and night:** 24-minute day, headlights, street lights, lit windows.
7. **Handover** of traffic and pedestrians between devices, nearest player in charge, with a margin to stop flicker. One device takes over a whole pile-up.
8. **Jokes:** first 60 pedestrian lines, from `docs/humour.md`.

## Done when
- Traffic runs for 30 simulated minutes without a permanent jam.
- With 4 players, handover produces no duplicate or vanishing cars.
- The phone frame rate is still acceptable with a full street.
- The user has tried it.
