// Every mission and side job, written as data: a list of steps for missions.js to judge.
// Words are in storytext.js, matched by id and step number. No drawing here.
//
// Step kinds: goto (reach a spot), collect (reach several, in any order), path (several, in
// order), take (get into a kind of vehicle), escape (lose the police), chase (stay close to
// somebody on the move), fight (knock down the man in js/lesson.js).
// Extras: r radius, limit seconds, foot / car (who counts), stop (must be nearly still), hold
// seconds there, heat stars given, careful (a bump fails it), unscratched (damage fails it),
// giant, prop (what to draw at the spot), carry (who was here now has the dog).
import { rng, SEED } from './util.js';

export const STORY = ['train', 'tea', 'range', 'model', 'five', 'orders'];
export const GIVER = { first: 'marjorie', train: 'marjorie', tea: 'joan', range: 'walter', model: 'clive', five: 'desmond', orders: 'marjorie' };
export const PAY = { first: 50, train: 100, tea: 150, range: 200, model: 300, five: 250, orders: 500, taxi: 25, round: 60, ambulance: 80, carfire: 60, cat: 40, stunt: 75, lostdog: 50 };
/** The job each kind of vehicle offers. */
export const VEHICLE_JOBS = { taxi: ['taxi'], delivery: ['round'], ambulance: ['ambulance'], fire: ['carfire', 'cat'] };
export const JOB_GIVER = { pippa: 'lostdog' };

/** The other runners in the 5K, who have all brought cars. Speeds in metres a second. */
export const RIVALS = [{ speed: 12, colour: 1 }, { speed: 14, colour: 3 }, { speed: 15.5, colour: 4 }];
const BEKON = P => P.map.pois.bekonscot;

/** The steps of one run. seed picks the random spots, so every device builds the same. */
export function build(id, seed, places, map) {
  const P = { map }, at = places.haunts, pois = map.pois, random = rng(SEED + seed);
  const newTown = pois.waitrose, pick = list => list[Math.floor(random() * list.length)];
  switch (id) {
    // a new game's first job, which shows you the controls: js/lesson.js says how
    case 'first': {
      const [end] = places.scatter(SEED + 64, newTown, 1, 160, 320, 50, true);
      return [
        { kind: 'goto', foot: true, r: 2, at: places.parcel, prop: 'parcel' },
        { kind: 'goto', car: true, r: 5000, at: places.parcel },
        { kind: 'goto', car: true, stop: true, r: 13, at: end },
        { kind: 'fight', r: 1.5 },
        { kind: 'goto', foot: true, r: 2.5, at: places.spot(end.x, end.y, 1.6), prop: 'friend' },
      ];
    }
    case 'train': return [
      { kind: 'goto', car: true, r: 3000, at: at.marjorie },
      { kind: 'goto', r: 40, at: places.road(pois.station.x, pois.station.y), limit: 240 },
    ];
    case 'tea': return [{ kind: 'collect', r: 9, limit: 300, prop: 'parcel', points: places.scatter(SEED + 41, newTown, 6, 40, 320, 110) }];
    case 'range': return [
      { kind: 'take', types: ['suv'] },
      { kind: 'goto', r: 14, car: 'suv', unscratched: true, at: places.road(at.walter.x, at.walter.y) },
    ];
    case 'model': {
      const b = BEKON(P), gate = places.spot(b.x, b.y, 1.5);
      return [
        { kind: 'goto', r: 25, at: gate },
        { kind: 'collect', r: 3, foot: true, giant: true, prop: 'loco', points: [places.spot(b.x + 14, b.y + 10, 1)] },
        { kind: 'escape', heat: 3, limit: 240 },
        { kind: 'goto', r: 25, at: gate, prop: 'loco' },
      ];
    }
    case 'five': {
      const [x, y] = places.fiveKLine[0];
      return [
        { kind: 'goto', car: true, stop: true, r: 12, at: { x, y }, grid: true },
        { kind: 'path', car: true, r: 14, prop: 'gate', points: places.fiveK, route: places.fiveKLine, rivals: RIVALS },
      ];
    }
    case 'orders': {
      const flight = places.flight, end = flight[flight.length - 1];
      return [
        { kind: 'goto', r: 12, at: { x: flight[0][0], y: flight[0][1] }, prop: 'suspect' },
        { kind: 'chase', route: flight, speed: 9, r: 16, need: 6 },
        { kind: 'collect', r: 3, foot: true, prop: 'form', points: [places.spot(end[0], end[1], 1)], dropped: true },
        { kind: 'goto', r: 4, foot: true, at: at.marjorie },
      ];
    }
    case 'taxi': {
      const ranks = places.scatter(seed, pois.townhall, 2, 30, 900, 350, true);
      return [
        { kind: 'goto', car: 'taxi', stop: true, r: 9, at: ranks[0], prop: 'fare', limit: 150 },
        { kind: 'goto', car: 'taxi', stop: true, r: 10, at: ranks[1], limit: 150 },
      ];
    }
    case 'round': return [{ kind: 'collect', car: 'delivery', r: 10, limit: 180, careful: true, prop: 'parcel', points: places.scatter(seed, pois.holtspur, 3, 80, 600, 180, true) }];
    case 'ambulance': {
      const [sick] = places.scatter(seed, pois.medical, 1, 250, 900, 50, true);
      return [
        { kind: 'goto', car: 'ambulance', stop: true, r: 10, at: sick, prop: 'casualty', limit: 120 },
        { kind: 'goto', car: 'ambulance', r: 18, at: places.road(pois.medical.x, pois.medical.y), limit: 120 },
      ];
    }
    case 'carfire': {
      const [fire] = places.scatter(seed, pois.holtspur, 1, 200, 800, 50, true);
      return [
        { kind: 'goto', car: 'fire', r: 14, at: fire, prop: 'fire', limit: 120 },
        { kind: 'goto', car: 'fire', stop: true, r: 14, at: fire, prop: 'fire', hold: 5, limit: 90 },
      ];
    }
    case 'cat': {
      // the same tree every time, because it is the same cat
      const tree = places.road(pois.walkwood.x + 200, pois.walkwood.y + 100);
      return [
        { kind: 'goto', car: 'fire', r: 14, at: tree, prop: 'cat', limit: 150 },
        { kind: 'goto', car: 'fire', stop: true, r: 14, at: tree, prop: 'cat', hold: 5, limit: 90 },
      ];
    }
    case 'stunt': return [{ kind: 'path', car: true, r: 9, limit: 75, prop: 'gate', points: places.stunt.gates }];
    case 'lostdog': {
      const parks = places.scatter(seed, pick([pois.church, pois.townhall]), 2, 90, 300, 120);
      return [
        { kind: 'goto', foot: true, r: 2.5, at: parks[0], prop: 'dog', carry: true },
        { kind: 'goto', foot: true, r: 3, at: parks[1], prop: 'owner' },
      ];
    }
    default: return null;
  }
}
