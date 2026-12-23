// Every word the player sees. The game's name is set here (and once in index.html).
export const NAME = 'GTA:Bucks';

export const UI = {
  start: 'Start',
  carryOnGame: 'Continue',
  loading: 'Loading',
  getIn: 'Get in',
  getOut: 'Get out',
  go: 'GO',
  brake: 'BRAKE',
  close: 'Close',
  friends: 'Play with friends',
  friendsAbout: 'Up to 4 of you in one town. Make a room, then send the others an invite.',
  haveCode: 'Got a code from a friend?',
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
  mapTitle: 'Beaconsfield', you: 'You', findMe: 'Find me',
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
  pausedRoom: 'The others carry on without you. Main menu leaves the room.',
  resume: 'Carry on',
  mainMenu: 'Main menu',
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
  'Private road. Private verge. Private opinions.',
  'Free range eggs. The hens have been told.',
  'Lost: one tortoise. Last seen Tuesday, so can’t be far.',
  'Farm shop. Eggs: £9. Honesty box: contactless only.',
  'Please drive slowly. Marjorie is writing it down.',
  'Church fête Saturday. Bring a chair. Not ours.',
  'Polite request: please admire the wisteria.',
  'No ball games. No games. No.',
  'Best Kept Verge 1987. Never forget.',
  'Lost: one drone. Found: one very cross swan.',
  'Slow: ducks with strong opinions.',
  'Neighbourhood Watch. We are, constantly.',
  'Slow down. Property prices are sleeping.',
  'Do not feed the goose. He will take it anyway.',
  'Parking for residents, their guests and nobody else’s guests.',
  'Artisan car boot sale. Boots by appointment.',
  'Jumble sale: all jumble must be of a high standard.',
  'Cake stall closed. Joan has been baking.',
  'Wine club tonight. Book club cancelled. Same people.',
  'Speed bumps cancelled after speed bump meeting.',
  'Yoga moved to the hall. The hall has not been told.',
  'Planning notice: conservatory. Objections: yes.',
  'Would the owner of the gazebo please explain.',
  'Allotment waiting list: 14 years. Be brave.',
  'Residents only. You know who you are. So do we.',
  'Quiet please: committee sulking.',
  'Ramblers meet Thursdays. Or wander off.',
  'Pop-up cheese shop. Popped down for lunch.',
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
  'I’ve got a roof box! And I’ll use it!',
  'That’s a lease car, you animal!',
  'You’ve spilled my kombucha!',
  'We’re late for Mandarin!',
  'There’s a cello in the back!',
  'I had RIGHT of WAY. And right of lawn!',
  'My other car’s even crosser!',
  'I’m on the school run! At a weekend!',
  'You’ve set off my heated seats!',
  'Oh, well DONE. Slow clap.',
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
  'I’m a very calm person. ASK ANYONE.',
  'I shall be writing to The Times.',
  'My husband’s a barrister. Well, a barista.',
  'We’ll swap details. And Christmas cards.',
  'I’ve got a dashcam and a grudge.',
  'With the greatest respect. And I mean none.',
];

// From a driver whose car you have just taken.
export const JACKED = [
  'That’s my car! I’ve only just hoovered it!',
  'Bring it back by six. I’ve got choir.',
  'You could have asked!',
  'The seat’s set just how I like it!',
  'I’m telling Marjorie!',
  'Mind the clutch. It’s shy.',
  'There’s a cool bag in there! With good cheese!',
  'At least take your shoes off!',
  'Leave the National Trust sticker alone!',
  'The boot’s full of recycling! Thank you!',
  'I’ve got a parking permit for that until March!',
  'Don’t change the station! It’s The Archers!',
];

/** Said by wardens, officers, crews and the dog, over their heads. */
export const UNIT_LINES = {
  warden: ['Excuse me! EXCUSE me!', 'I have a clipboard!', 'Stop, in the name of the parish!', 'You can’t leave that there.', 'Is that a residents’ bay I see before me?', 'Two wheels on the kerb. TWO.'],
  officer: ['Stop there. I’ve got paperwork.', 'Don’t make me run. I’ve had a pasty.', 'PC Dabney says stop!', 'Come along. My tea’s going cold.', 'We don’t have crime here. Look at the hanging baskets.', 'Now then. Think of the property prices.'],
  medic: ['On a scale of one to ten, how much fuss?', 'Don’t move. You’ll spoil my notes.', 'Have you had a sit down?', 'It’s a sprained dignity. Very common round here.'],
  fireman: ['It’s the same car. It’s always the same car.', 'Stand back. Further. Bit more.', 'Who had the barbecue?', 'It’s always the wood-fired pizza oven.'],
  dog: ['WOOF!', 'Woof. Woof woof.'],
};
/** From drivers pulling over for a siren. */
export const YIELD = ['After you! No, after you!', 'I’m pulling over! I’m pulling over!', 'Off you pop! Mind how you go!', 'I’m on the verge! In both senses!', 'It’s all right, we pay our council tax!'];

export const WANTED_NAMES = ['', 'Tutting', 'Strongly Worded Letter', 'Neighbourhood Watch', 'Actual Police', 'Front Page of the Local Paper'];
export const WANTED_GONE = ['They’ve stopped for a cup of tea.', 'Everyone has lost interest. It’s lunch.', 'The committee has moved on to bins.', 'Somebody’s asked for planning permission. You’re old news.', 'It’s been forgiven, but it will be mentioned at Christmas.'];
export const ARRESTED = [
  'You have been fined £{n} and made treasurer.', 'PC Dabney has filled in a form. It cost you £{n}.',
  'Fined £{n}. The police station thanks you for your custom.', 'You are bound over to judge the marrows. Also £{n}.',
  'Fined £{n}, and your name has come up at book club.', 'Released with a caution and a leaflet about composting. £{n}.',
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
export const WEAPON_NAMES = ['Cricket bat', 'Cricket balls', 'Scones', 'Bare hands', 'Hammer', 'Frying pan', 'Baguette', 'Rolling pin', 'Umbrella', 'Golf club', 'Tennis racket', 'Eggs', 'Wellies'];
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
  legend: { mission: 'New mission', job: 'Side job', race: 'Race', pubs: 'The pub dash', cops: 'Cops and robbers', stunt: 'Stunts', fair: 'Fair' },
  short: 'Games',
  close: 'Close',
  stop: 'Stop the game',
  routes: { five: '5K race', loop: 'Old Town loop, 3 laps', dash: 'Holtspur dash' },
  pubRace: 'The pub dash',
  pubAbout: 'Three minutes. As many pubs and bars as you can, in any order. You’re driving, so it’s lime and soda.',
  pubs: 'Pubs: {n}/{of}. Any order',
  pubIn: ['{pub}: one lime and soda, please.', '{pub}: just the crisps, thanks.', '{pub}: “We do a lovely Sunday roast.”',
    '{pub}: “Have you booked?”', '{pub}: in, wave, out.', '{pub}: “Dog friendly. People, less so.”'],
  pubOut: 'Your car has been barred.',
  pubOver: 'Time, ladies and gentlemen, please!',
  onePub: '{n} pub', manyPubs: '{n} pubs',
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
