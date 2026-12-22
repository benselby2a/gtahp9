// Every word the player sees. The game's name is set here (and once in index.html).
export const NAME = 'GTA:Bucks';

export const UI = {
  start: 'Start',
  loading: 'Loading',
  getIn: 'Get in',
  getOut: 'Get out',
  go: 'GO',
  brake: 'BRAKE',
  close: 'Close',
  friends: 'Play with friends',
  alone: 'Play alone',
  create: 'Make a room',
  join: 'Join room',
  joinCode: 'Join',
  rejoin: 'Rejoin room',
  codePrompt: 'CODE',
  colour: 'Name tag colour',
  room: 'Room',
  copyLink: 'Invite',
  copied: 'Copied',
  leave: 'Leave',
  you: 'you',
  someone: 'A neighbour',
  status: {
    joining: 'Finding the room…',
    on: '',
    lost: 'Lost the room. Still trying. Carry on meanwhile.',
    full: 'That room is full: four is a committee. You are playing alone.',
    old: 'Your game is out of date. Please refresh the page.',
    newer: 'Your game is newer than the room’s. Ask the others to refresh.',
    replaced: 'You joined this room from somewhere else.',
  },
  mapTitle: 'Beaconsfield',
  policeStation: 'Police Station',
  hit: 'HIT',
  swap: 'Choose a weapon',
  health: 'Health',
  wanted: 'Wanted',
  carryOn: 'Carry on',
  newVersion: 'A new version is ready.',
  updateNow: 'Update',
  later: 'Later',
  pausedTitle: 'Paused',
  pausedLine: 'The parish will wait.',
  resume: 'Carry on',
  arrestedTitle: 'Arrested',
  hospitalTitle: 'Knocked out',
  tryAgain: 'Try again',
  broke: 'Something has gone wrong. The parish council has been informed.',
};

export const LOADING = [
  'Straightening the hanging baskets…',
  'Convening a sub-committee…',
  'Counting wheelie bins. Twice.',
  'Waking the goose. Regrettably.',
  'Laying out very small cones…',
  'Apologising to the road surface…',
  'Reading last year’s minutes…',
];

export const ROAD_CLOSED = [
  'Road closed. We don’t know why either.',
  'Road closed until further notice. This is the further notice.',
  'No through road. No through anything.',
  'Roadworks. No works.',
  'Closed pending a meeting about the meeting.',
  'Diversion ahead. Behind you, really.',
];

export const SIGNS = [
  'Polite notice: this is the second notice.',
  'Free range eggs. The hens have been told.',
  'Lost: one tortoise. Last seen Tuesday, so can’t be far.',
  'Please drive slowly. Marjorie is writing it down.',
  'Church fête Saturday. Bring a chair. Not ours.',
  'No ball games. No games. No.',
  'Best Kept Verge 1987. Never forget.',
  'Slow: ducks with strong opinions.',
  'Neighbourhood Watch. We are, constantly.',
  'Do not feed the goose. He will take it anyway.',
  'Parking for residents, their guests and nobody else’s guests.',
  'Jumble sale: all jumble must be of a high standard.',
  'Cake stall closed. Joan has been baking.',
  'Speed bumps cancelled after speed bump meeting.',
  'Yoga moved to the hall. The hall has not been told.',
  'Would the owner of the gazebo please explain.',
  'Allotment waiting list: 14 years. Be brave.',
  'Quiet please: committee sulking.',
  'Ramblers meet Thursdays. Or wander off.',
  'Vote YES to the new bench. Or NO. Just vote.',
  'Danger: low-flying cricket balls.',
  'Please do not lean on the historic wall. It leans enough.',
  'Beware of the committee.',
  'Footpath. Eventually.',
  'Jam for sale. Ask no questions.',
  'Please shut the gate. Whichever gate.',
  'Speed awareness: are you aware? Good.',
  'Horse manure £1. Bring own bag. Please.',
  'Caution: elderly Labrador crossing. Allow a week.',
  'Plant sale. No refunds, no haggling, no Clive.',
  'This verge is resting.',
  'Found: one glove. Not a good one.',
  'Open Gardens. Judge quietly.',
  'Slow down. We know your mother.',
  'Village hall car park. Village hall cars only.',
  'Missing: the sign that was here.',
  'Bell ringing practice Friday. We apologise.',
  'Twenty is plenty. Fifteen is lovely.',
  'No cold callers. Lukewarm by appointment.',
  'Scarecrow competition. Some are councillors.',
];

/** Businesses the map names only on the building: they get a sign with that name too. */
export const BUSINESSES = [
  'Pyramid Pharmacy', 'Boots Opticians', 'Signature House', 'Beaconsfield Carpets and Flooring', 'Waiting Room',
  'The Frost Partnership', 'Reloved Boutique', 'The Curzon Centre', 'Old Town Koko’S', 'The Old Bengal', 'Londis',
  'Inland Homes', 'Revolution', 'Beaconsfield Dental Practice',
];
// for shops the map has no name for
const OTHER = ['Closed Wednesdays', 'Back in Five Minutes', 'Formerly a Bank'];
export const MADE_UP = {
  hair: ['Fringe Benefits', 'The Mane Complaint', 'Short Notice'],
  gift: ['Sorry Darling', 'Petal to the Metal', 'Thoughtful-ish'],
  clothes: ['Gilets & Sons', 'Mostly Navy', 'The Linen Incident'],
  food: ['The Reluctant Scone', 'Brunch by Appointment', 'Curry Favour'],
  home: ['Fifty Shades of Taupe', 'Cushions Etc. Etc.', 'The Kitchen Island Nation'],
  property: ['Offers In Excess', 'Deceptively Spacious'],
  other: OTHER,
};

// Delivery vans, in the order of SHOPS in traffic.js. The jokes are about the village, never the business.
export const LIVERIES = [
  { name: 'Waitrose', slogan: 'Please mind the hydrangeas' },
  { name: 'Sainsbury’s', slogan: 'Knock twice. The dog is shy' },
  { name: 'Dobbies Garden Centre', slogan: 'Gnomes travel at their own risk' },
  { name: 'Greggs', slogan: 'Still warm. Please don’t chase' },
  { name: 'The Old Town Friar', slogan: 'Gerald, this is not for you' },
  { name: 'Vinny & Ted', slogan: '' },
];

// What drivers shout. Kept short enough to read while driving.
export const SHOUTS = [
  'Some of us have a jam to judge!',
  'I heard you the first time.',
  'This is a bus stop of the mind!',
  'You’ve dented my Tuesday.',
  'Sorry! No, you hit me. Sorry.',
  'That’s going in the newsletter.',
  'I only washed it on Sunday!',
  'Mind the paintwork. It’s beige!',
  'I shall be raising this.',
  'Do you mind? I’m indicating.',
  'My quiche was on that seat!',
  'Honestly. In daylight.',
];
export const ARGUE = [
  'Right. I’m writing your number down.',
  'I’ve got all day. I’m retired.',
  'Do you know who I know? Marjorie.',
  'I’m not angry. I’m minuting it.',
  'Look me in the headlights.',
  'You’ve had my mirror AND my faith.',
  'We’ll see what the committee says.',
  'I was in a perfectly good mood.',
];

// From a driver whose car you have just taken.
export const JACKED = [
  'That’s my car! I’ve only just hoovered it!',
  'Bring it back by six. I’ve got choir.',
  'You could have asked!',
  'The seat’s set just how I like it!',
  'I’m telling Marjorie!',
  'Mind the clutch. It’s shy.',
];

/** Said by wardens, officers, crews and the dog, over their heads. */
export const UNIT_LINES = {
  warden: ['Excuse me! EXCUSE me!', 'I have a clipboard!', 'Stop, in the name of the parish!', 'You can’t leave that there.'],
  officer: ['Stop there. I’ve got paperwork.', 'Don’t make me run. I’ve had a pasty.', 'PC Dabney says stop!', 'Come along. My tea’s going cold.'],
  medic: ['On a scale of one to ten, how much fuss?', 'Don’t move. You’ll spoil my notes.', 'Have you had a sit down?'],
  fireman: ['It’s the same car. It’s always the same car.', 'Stand back. Further. Bit more.', 'Who had the barbecue?'],
  dog: ['WOOF!', 'Woof. Woof woof.'],
};
/** From drivers pulling over for a siren. */
export const YIELD = ['After you! No, after you!', 'I’m pulling over! I’m pulling over!', 'Ooh, a siren. How exciting.', 'Off you pop! Mind how you go!'];

export const WANTED_NAMES = ['', 'Tutting', 'Strongly Worded Letter', 'Neighbourhood Watch', 'Actual Police', 'Front Page of the Local Paper'];
export const WANTED_GONE = ['They’ve stopped for a cup of tea.', 'Everyone has lost interest. It’s lunch.', 'The committee has moved on to bins.'];
export const ARRESTED = [
  'You have been fined £{n} and made treasurer.', 'PC Dabney has filled in a form. It cost you £{n}.',
  'Fined £{n}. The police station thanks you for your custom.', 'You are bound over to judge the marrows. Also £{n}.',
];
export const HOSPITAL = [
  'The nurse says you’ll be fine. Joan has sent a cake. The nurse says to reconsider. Bill: £{n}.',
  'Diagnosis: a bit much. Prescription: a sit down. Bill: £{n}.',
  'You’ve been stitched up, medically. Parking was extra. Bill: £{n}.',
];
export const NOTICES = {
  pickup: 'You picked up: {what}.',
  took: 'Borrowed from {shop}: {what}.',
  ticket: 'Parking ticket: £{n}. You left it on the road.',
  report: 'Somebody has made a phone call.',
  animal: 'You swung at an animal. Everyone saw.',
};
export const WEAPON_NAMES = ['Cricket bat', 'Cricket balls', 'Scones', 'Bare hands', 'Hammer', 'Frying pan', 'Baguette'];
export const SHOP_NAMES = { hardware: 'Nuts About Bolts', sports: 'Jolly Good Sport', kitchen: 'Pots & Pardons', bakery: 'The Daily Crust' };

/** What pops out of a crash, a smash or a puddle. */
export const BANGS = {
  crash: ['BONK!', 'CRUNCH!', 'KERPOW!', 'THWACK!', 'DOINK!'],
  smash: ['CRACK!', 'CLONK!', 'TWANG!'],
  splash: ['SPLOSH!', 'SPLASH!'],
  thwack: ['THWOCK!', 'BOFF!', 'HOWZAT!', 'PFFT!'],
  bang: ['KABLOOEY!', 'FWOOMPH!'],
};

/** Races, and cops and robbers. */
export const MODE_UI = {
  games: 'Races and games',
  start: 'Start', clear: 'Clear', waypoint: 'Your waypoint',
  legend: { mission: 'New mission', again: 'Replay or job', race: 'Race', cops: 'Cops and robbers', stunt: 'Stunts', fair: 'Fair' },
  short: 'Games',
  close: 'Close',
  stop: 'Stop the game',
  routes: { five: '5K race', loop: 'Old Town loop, 3 laps', dash: 'Holtspur dash' },
  cops: 'Cops and robbers',
  copsAbout: 'Robbers grab 4 loot bags and get away. Police stop beside them to arrest. 5-minute rounds, then swap.',
  needFriend: 'Needs at least one friend in your room.',
  raceAbout: 'Alone, you race Marjorie, Clive and Desmond.',
  side: { robber: 'robber', police: 'police' },
  ready: { robber: 'You are a robber. Get ready…', police: 'You are the police. Count to ten…' },
  grab: 'Grab the loot ({n}/{of})',
  away: 'Loot bagged. Make your getaway!',
  chase: 'Arrest the robbers. Loot taken: {n}/{of}',
  nicked: 'You’ve been nicked. Watch the others.',
  race: '{route}: {n}/{of}',
  finished: 'Finished in {t}. Waiting for the others…',
  place: 'Place {n} of {of}',
  go: 'GO!',
  rivals: ['Marjorie', 'Clive', 'Desmond'],
  you: 'You',
  result: 'Race over',
  stopped: 'The game was stopped.',
  wrecked: 'Your car is a write-off. So is your race.',
  noTime: 'did not finish',
  round: 'Round {n} of {of}',
  winner: { robbers: 'The robbers got away', police: 'The police win' },
  why: { wrecked: 'No police car left to chase in.', away: 'With the loot, and no apology.', caught: 'Every robber is helping with enquiries.', time: 'Time ran out. It was teatime.', left: 'The other side went home.' },
  over: 'Cops and robbers: final score',
  point: '{who}: {n}',
};
