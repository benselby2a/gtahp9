# Stage 3a: on the road

Also read: `docs/design.md` sections "Collisions", "Town life" (traffic, vans, trains, day and night), "Driving and walking" (vehicle table) and "Multiplayer" (who controls what).

## Build
1. **Traffic** that keeps left, follows the road network, queues, gives way and honks. About 20 cars near each player, removed out of sight.
2. **Drivers' reactions** when blocked or hit: honk, shout, then get out to argue. Shouts use a simple speech bubble, which 3b builds on.
3. **Parked cars** from the shared seed, including 4x4s across two spaces. Alarms go off when hit.
4. **Remaining vehicles:** taxi, bus, milk float, tractor, and delivery vans for six businesses (one van model, different paint, slogans in `js/text.js`) that make drops. Police car, ambulance and fire engine come in stage 4, the dodgem in stage 5.
5. **Street furniture and loose loads:** bins, bollards, signs, post boxes and benches break off and tumble; vans spill their loads. Broken things repair themselves when nobody is near.
6. **Trains** through the station, timed by the shared clock.
7. **Day and night:** 24-minute day, headlights, street lights, lit windows.
8. **Handover** of traffic between devices, nearest player in charge, with a margin to stop flicker. One device takes over a whole pile-up.

## Done when
- Traffic runs for 30 simulated minutes without a permanent jam.
- With 4 players, handover produces no duplicate or vanishing cars.
- A six-car pile-up settles within a few seconds, online too, with nothing jittering or stuck inside anything else.
- A stopped delivery van never blocks a road for good.
- Broken street furniture is broken for everyone in the room.
- The phone frame rate is still acceptable on a busy road.
- The user has tried it.
