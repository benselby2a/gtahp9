# Design

What the game is. Build order is in the stage briefs; lines of dialogue are in `humour.md`.

## The map

- **Extent:** about 3.6 km west to east and 2 km north to south. West edge past Holtspur, east edge past the London End roundabout, north edge past Bekonscot, south edge the M40.
- **Edges:** crash barrier and embankment along the M40. The other sides get roadworks on roads ("Road closed. We don't know why either") and thick hedges elsewhere. Road bridges over the M40 are closed.
- **Levels:** ground and bridge deck, so cars pass over and under each other at the railway.
- **Buildings:** real footprints and heights, pitched roofs on houses, varied brick, render and tile. Shops get parody signs. Vinny & Ted keeps its real name. Landmarks get hand-made detail: the church tower, station, Town Hall, Bekonscot, film studios.
- **Ground:** roads with pavements and markings, drives, car parks, woods, pitches, pools, hedges.
- **Generated extras:** garden trees, parked cars, wheelie bins, post boxes, benches. They come from a fixed seed, so every player sees the same ones without sending any data.
- **Landmark safety:** schools and nurseries are plain buildings with no name, missions or pedestrians.

- **Start:** outside Vinny & Ted, 10-12 The Broadway, Old Town.

## Controls

| Action | Phone | Desktop | Gamepad |
|---|---|---|---|
| Walk / steer | Left thumb joystick | WASD or arrows | Left stick |
| Accelerate, brake | Right thumb pedals | W and S | Triggers |
| Handbrake | Button | Space | A |
| Sprint | Push joystick to the edge | Shift | A |
| Get in or out | Button, shown when near a car | E | Y |
| Hit / throw | Button; throws aim at the nearest target | Mouse aim, left and right click | X / B |
| Horn | Button | H | Left stick click |
| Map | Tap minimap | M | Back |

- Joystick steering points the car where the thumb points, which is easier than left and right on a touchscreen. A "left and right buttons" option is in settings.
- Buttons are at least 44 px, stay clear of the notch and home bar, and can be swapped for left-handers.
- In portrait the view zooms out slightly and the controls sit below the action.

## Driving and walking

- Fixed 60 steps a second, so handling is the same on every device.
- Each car has speed along and across its direction. Tyre grip removes the sideways part; the handbrake cuts grip, which makes the drift. Grass slows you, kerbs jolt, hedges break, trees and walls stop you.
- Cars collide as rectangles, buildings as their real outlines, using a grid so only nearby things are checked.

| Vehicle | Character |
|---|---|
| Hatchback | The all-rounder |
| 4x4 | Heavy, goes anywhere, parks badly |
| Sports car | Fastest, slides, fragile |
| Van | Slow to stop, smashes through things |
| Delivery van | A van in a shop's colours; spills its load when hit |
| Taxi | Starts fare jobs |
| Bus | Enormous, unstoppable, turns like a bus |
| Milk float | 15 mph, almost indestructible |
| Tractor | Slow, ignores mud and hedges |
| Police car | Fast, has a siren |
| Ambulance | Quick but top-heavy, has a siren |
| Fire engine | Huge, has a siren and a water cannon that shoves cars and soaks people |
| Dodgem | Tiny, bounces off everything |

All values live in one table so they can be tuned after each playtest.

## Collisions

Arcade physics, not a simulation: no realistic crumpling, no demolished buildings.

| You hit | What happens |
|---|---|
| Building or wall | Never moves. Head-on stops you dead; a shallow angle scrapes along |
| Moving car | Both are shoved and spun, by weight, speed and where the hit lands |
| Parked car | Slides and spins; alarm goes off |
| Bin, bollard, sign, post box, bench | Breaks off and tumbles, slowing you a little |
| Hedge or fence | You smash through, lose speed and leave a gap |
| Tree | Saplings snap, big trees stop you |
| Loose loads (barrels, gnomes) | Roll, bounce and knock into other things |
| People | Dive clear. From stage 4 they can be sent flying, then get up |
| Dogs, cats, Gerald | Always leap clear |

- **Force matters:** a nudge does nothing, a knock dents, a big crash smokes and eventually ends in a cartoon bang.
- **Weights:** dodgem, hatchback, sports car, 4x4, milk float, van, tractor, ambulance, fire engine, bus, lightest first.
- **Online:** cars, people and what is broken stay in step for everyone. Rolling debris is worked out separately on each device and may differ slightly.
- **Repairs:** broken things come back once no player is nearby.
- **Limits:** about 40 loose pieces at a time, oldest removed first.

## Town life

- **Traffic** keeps left, follows the road network, slows for bends, queues, gives way and honks. About 20 cars near each player.
- **Pedestrians** use pavements, jump clear and complain. About 25 near each player.
- **Speech bubbles:** walk up to a pedestrian (within about 3 m) and they stop, turn to you and speak in a bubble above their head. Stay and they say more, up to three lines, then make an excuse and leave.
  - Lines suit the moment: greeting, weather, time of day, their dog, your driving, your wanted level, the street you're on.
  - Shouts at passing cars, dog owners, delivery drivers, paramedics and the cast use the same bubbles.
  - Bubbles stay upright and readable on a phone (at least 14 px, two short lines), stay on screen, and never cover the controls. At most four at once, nearest first.
  - Everyone in a room sees the same bubble with the same words.
- **Reactions:** each pedestrian has a temperament, and gets crosser each time you bother them. They calm down after about a minute.

| Temperament | Blocked | Provoked (bumped, honked at, followed, nearly run over) | Attacked |
|---|---|---|---|
| Polite (most) | "Sorry", steps round, "sorry" again | Apologises, then tuts | Runs, reports you |
| Indignant | Arms folded, refuses to move | Lectures you, takes your number plate | Whacks you with a handbag or umbrella |
| Nosy | Asks where you're going | Films you, tells others nearby | Hides and phones the police |
| Feisty | Pushes past | Shoves you, kicks your car | Chases you and fights back |

  - Friends and witnesses join in: some help the victim, some scold, some call the police. A reported attack adds to your wanted level; stopping the caller in time prevents it.
  - Drivers react too: they honk, then shout, then get out to argue. Feisty ones chase you, or take their car back.
  - People who have been knocked out remember it, and run or grumble when they next see you.
- **Dogs:** some pedestrians walk one on a lead (Labradors, spaniels, cockapoos, furious terriers). They bark, chase cars and pull owners off course. Loose dogs run in woods and parks with an owner shouting behind.
- **Delivery vans** in shop colours drive between their shop and residential streets, stop on the pavement with hazards on, and a driver carries a parcel to a door. All use the parody names, except Vinny & Ted's beer van.

| Van | Slogan | Spills |
|---|---|---|
| Waitless | "Your substitutions have been judged" | Quinoa, avocados |
| Painsbury's | "Something was missing. It still is" | Oranges |
| Wobblies Garden Centre | "We know where your gnome lives" | Compost, gnomes |
| Dregs | "Still warm, legally" | Sausage rolls, which every dog in range chases |
| The Old Town Liar | "Freshly caught, we're told" | Fish and chips, which attract Gerald |
| Vinny & Ted | Name only | Barrels that roll downhill |

- **Cats** sit on walls, bins and warm car bonnets, ignore everyone, and stroll across the road at the worst moment. Some ride on a parked car until you drive off, then step down in disgust.
- **Dogs and cats can't be hurt.** They always leap clear, whatever hits or is thrown at them. From stage 4, trying earns a star at once.
- **The cast** (see `humour.md`) wander about as people you can meet, each with a usual haunt and their own lines: Marjorie at the Town Hall, Clive two steps behind her, Reverend Pippa and Desmond at the church, Joan by her tea urn, Old Walter on his tractor, PC Dabney near the police car. One of each, shared by everyone in a room.
- **Gerald the goose** roams the Old Town and chases people on foot. Like the dogs, he can't be hurt. He can't be arrested either.
- **Trains** run to a clock through the station and flatten anything on the line.
- **Charter Fair:** in the game's calendar it takes over the Old Town every seventh day, with dodgems.
- **Day and night:** 24 minutes per day, with headlights, street lights and lit windows.

## Trouble

| Stars | Name | Response |
|---|---|---|
| 1 | Tutting | Pedestrians tell you off |
| 2 | Strongly Worded Letter | A traffic warden pursues on foot |
| 3 | Neighbourhood Watch | Residents' 4x4s block roads |
| 4 | Actual Police | Police cars chase and ram |
| 5 | Front Page of the Local Paper | More police, roadblocks, helicopter searchlight |

- **Police dog** from four stars: faster than a player on foot, but a thrown scone distracts it.
- **Ambulance** comes to knocked-out people and gets them back on their feet. **Fire engine** comes to burning cars and puts them out. Both arrive whoever caused it, and don't chase you.
- **Sirens:** traffic pulls over, slowly and with much waving. Every emergency vehicle can be stolen, siren included, for an instant three stars.
- The fire engine starts from the real fire station in Holtspur, the ambulance from the medical centre, police cars from the Town Hall.
- Stars fade once nobody can see you, faster in woods. Changing car helps.
- **Arrested:** an officer stays next to you for 1.5 seconds while you are nearly still. You pay a fine and restart at the Town Hall.
- **Knocked out:** health reaches zero. You pay a bill and restart at the medical centre.
- **Car damage** goes from dents to smoke to a cartoon bang that throws you clear.

## Characters, missions and jokes

| Character | Perk |
|---|---|
| Nigel, commuter | Runs faster |
| Barbara, parish council | Stars fade faster |
| Tarquin, bored heir | Better grip |
| Dot, retired milk float driver | Vehicles take less damage |

| Mission | Outline |
|---|---|
| 1. The 7:42 | Reach the station before the train. Teaches driving |
| 2. Cream Tea Run | Six deliveries in the New Town against the clock |
| 3. Range Against the Machine | Steal a 4x4 and return it unscratched |
| 4. Model Citizen | Take a tiny locomotive from Bekonscot, stomping about as a giant, then lose the police |
| 5. Beaconsfield 5K | Race around the route from the Scalextric map |
| 6. Last Orders | Someone is trying to cancel the Charter Fair. Chase them through the Old Town |

- **Co-op:** all six work with 1 to 4 players. Money is shared, deliveries can be split up, and a mission fails only if everyone is out.
- **Dog jobs:** return lost dogs to their owners. Adopt one and it rides along with its head out of the window.
- **Emergency jobs:** ambulance runs, car fires, and getting cats out of trees with the fire engine. The cat is always back up the tree next time.
- **Delivery rounds:** drive a shop's van and make its drops against the clock without spilling the load.
- **Side jobs:** taxi fares, 25 hidden gnomes, stunt course at the film studios.
- **Parody shops (first draft):** Waitless, Painsbury's, Tedious Express, Wellies, Dregs, Majestipsy, Wobblies Garden Centre, The Royal Sausage Head, The Old Town Liar, The Overweight Labrador. No real business appears in a crime storyline.
- **Running jokes:** growing potholes, tickets after 30 seconds of parking, 4x4s across two spaces, a librarian who only says "Ook", trains "delayed: leaves on a different line".

## Multiplayer

**Joining:** "Play with friends" creates a five-letter code and a link. Up to 4 people; you can join mid-game and rejoin after a dropout. No accounts, no public room list. Communication is by preset shouts and a horn, with no text chat, so there is nothing to moderate.

**Modes**

| Mode | Rules |
|---|---|
| Free roam | Everyone in the same town; the wanted level is individual |
| Race | Choose a route (5K, Old Town loop, Holtspur dash), 3 laps or point to point |
| Cops and robbers | 2 v 2, 1 v 2 or 1 v 3. Robbers collect loot and escape; police arrest them. 5-minute rounds, then swap |
| Co-op missions | The six missions together |

**Who controls what**

| Thing | Controlled by |
|---|---|
| Your character and car | Your device |
| Traffic, pedestrians, dogs, cats, cast, Gerald, police, ambulances, fire engines | The nearest player's device; handed over with a margin so control doesn't flicker |
| Missions, races, rounds, scores | The player who has been in the room longest; passes on if they leave |
| Time of day, trains, fair, parked cars | Nobody: worked out from a shared clock and seed |
| Membership, codes, 4-player limit | The Cloudflare room |

- **Updates:** compact binary, 10 a second, sent together in one message. Position, angle, speed and state take about 18 bytes per object. Idle players send less.
- **Hits:** the attacker's device decides and tells the victim's device, which applies the damage.
- **Getting in a car:** requests go through the room in order, so two people can't take the same car.
- **Trust:** a determined cheat could cheat. That is acceptable for private rooms among friends.
- **Server protection:** only accepts connections from the game's site, limits message size and rate, and refuses mismatched game versions with "please refresh".
- **If rooms are unavailable:** solo play carries on.
