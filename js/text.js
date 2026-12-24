// Every word the player sees.

export const UI = {
  start: 'Start',
  carryOnGame: 'Continue',
  loading: 'Loading',
  getIn: 'Get in',
  getOut: 'Get out',
  horn: 'Horn', siren: 'Siren',
  rideAlong: 'Ride along',
  clock: 'The time is {time}',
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
  rejoin: 'Rejoin room', yourRooms: 'Your rooms', with: 'with {who}', and: ' and ', forget: 'Forget room {code}',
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
    full: 'That room is full: four’s a crowd. You are playing alone.',
    old: 'Your game is out of date. Please refresh the page.',
    newer: 'Your game is newer than the room’s. Ask the others to refresh.',
    replaced: 'You joined this room from somewhere else.',
  },
  mapTitle: 'Beaconsfield', you: 'You', findMe: 'Find me',
  policeStation: 'Police Station',
  hit: 'HIT', throw: 'THROW', retarget: 'Change target',
  swap: 'Choose a weapon',
  health: 'Health',
  wanted: 'Wanted',
  carryOn: 'Carry on',
  newVersion: 'A new version is ready.',
  updateNow: 'Update',
  later: 'Later',
  pausedTitle: 'Paused',
  pausedLine: 'Put the kettle on. No rush.',
  pausedRoom: 'The others carry on without you. Main menu leaves the room.',
  resume: 'Carry on',
  mainMenu: 'Main menu',
  arrestedTitle: 'Arrested',
  hospitalTitle: 'Knocked out',
  tryAgain: 'Try again',
  broke: 'It’s all gone a bit pear-shaped. Sorry about that.',
};

/** What it is doing while it loads, and how many of them. */
export const LOAD_STEPS = {
  roads: ['Working out the roads and junctions', '{n} stretches of road'],
  ground: ['Laying out the ground', 'Grass, tarmac and hills'],
  buildings: ['Putting up the buildings near you', '{done} of {n}. The rest go up as you play.'],
  trees: ['Planting the trees', '{n} of them'],
  people: ['Parking the cars and waking the neighbours', '{n} cars'],
  light: ['Turning on the lights', 'Drawing the first picture'],
};

export const LOADING = [
  'Straightening the hanging baskets…',
  'Faffing about with the settings…',
  'Counting wheelie bins. Twice.',
  'Waking the goose. Regrettably.',
  'Laying out very small cones…',
  'Apologising to the road surface…',
  'Taking you round the houses…',
];

export const ROAD_CLOSED = [
  'Road closed. We don’t know why either.',
  'Road closed until further notice. This is the further notice.',
  'No through road. No through anything.',
  'Roadworks. No works.',
  'Road closed. It is what it is.',
  'Diversion ahead. Behind you, really.',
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
  'Some of us have homes to go to!',
  'I heard you the first time.',
  'That is simply not on!',
  'You’ve dented my Tuesday.',
  'Sorry! No, you hit me. Sorry.',
  'That’s a bit rich, coming from you!',
  'I only washed it on Sunday!',
  'Mind the paintwork. It’s beige!',
  'Well, that takes the biscuit!',
  'Do you mind? I’m indicating.',
  'My coffee was in that holder!',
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
  'I hear what you’re saying. You’re wrong.',
  'I’m not angry. I’m just disappointed.',
  'Look me in the headlights.',
  'You’ve had my mirror AND my faith.',
  'That’s going to cost an arm and a leg.',
  'I was in a perfectly good mood.',
  'I’m a very calm person. ASK ANYONE.',
  'Someone better call the rozzers.',
  'My husband’s a barrister. Well, a barista.',
  'We’ll swap details. And Christmas cards.',
  'I’ve got a dashcam and a grudge.',
  'With the greatest respect. And I mean none.',
];

// From a driver whose car you have just taken.
export const JACKED = [
  'That’s my car! I’ve only just hoovered it!',
  'Bring it back by six. I’ve got tennis.',
  'You could have asked!',
  'The seat’s set just how I like it!',
  'Well, that’s just not cricket!',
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
  warden: ['Excuse me! EXCUSE me!', 'I have a clipboard!', 'We do things by the book here!', 'You can’t leave that there.', 'Is that a residents’ bay I see before me?', 'Two wheels on the kerb. TWO.'],
  officer: ['Stop there. I’ve got paperwork.', 'Don’t make me run. I’ve had a pasty.', 'PC Dabney says stop!', 'Come along. My tea’s going cold.', 'We don’t have crime here. It’s all storms in teacups.', 'Now then. Think of the property prices.'],
  medic: ['On a scale of one to ten, how much fuss?', 'Don’t move. You’ll spoil my notes.', 'Have you had a sit down?', 'It’s a sprained dignity. Very common round here.'],
  fireman: ['It’s the same car. It’s always the same car.', 'Stand back. Further. Bit more.', 'Who had the barbecue?', 'It’s always the wood-fired pizza oven.'],
  dog: ['WOOF!', 'Woof. Woof woof.'],
};
/** From drivers pulling over for a siren. */
export const YIELD = ['After you! No, after you!', 'I’m pulling over! I’m pulling over!', 'Off you pop! Mind how you go!', 'I’m on the verge! In both senses!', 'It’s all right, we pay our council tax!', 'Look sharp, it’s the rozzers!'];

/** On the police station, and its cars. */
export const POLICE_SIGN = { the: 'The', name: 'Police', call: 'Call 999 for details', cars: 'ROZZERS' };
export const WANTED_NAMES = ['', 'Tutting', 'Strongly Worded Letter', 'Neighbourhood Watch', 'Actual Police', 'Front Page of the Local Paper'];
export const WANTED_GONE = ['The rozzers have stopped for a cup of tea.', 'Everyone has lost interest. It’s lunch.', 'It was all a storm in a teacup.', 'Somebody’s asked for planning permission. You’re old news.', 'It’s been forgiven, but it will be mentioned at Christmas.'];
export const ARRESTED = [
  'Fined £{n}. Fair play, you gave them a run for it.', 'PC Dabney has filled in a form. It cost you £{n}.',
  'Fined £{n}. The police station thanks you for your custom.', 'Fined £{n}. Still, mustn’t grumble.',
  'Fined £{n}, and your name has come up at book club.', 'Released with a caution and a very long sigh. £{n}.',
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
  report: 'Somebody has called the rozzers.',
  animal: 'You swung at an animal. Everyone saw.',
};
export const WEAPON_NAMES = ['Cricket bat', 'Cricket balls', 'Scones', 'Bare hands', 'Hammer', 'Frying pan', 'Baguette', 'Rolling pin', 'Umbrella', 'Golf club', 'Tennis racket', 'Eggs', 'Wellies', 'Apple', 'Banana', 'Orange'];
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
  raceStart: 'Start race', raceGo: '{race}: start', raceFar: '{race}: show me the way ({far})',
  raceWhere: 'Races begin at their own start line. Choose one to be shown the way.', raceThere: 'Follow the blue line to the start, then press Start race.',
  raceAbout: 'Alone, you race Marjorie, Clive and Desmond.',
  side: { robber: 'robber', police: 'police', driver: 'driver', thrower: 'thrower', van: 'trifle', escort: 'escort' },
  needsFriends: 'Games for two or more',
  busy: 'There’s a game on just now. You can start another when it ends.',
  invite: {
    asks: '{who} wants to play {game}', yes: 'Join', no: 'Not now', joined: 'You’re in {game}. Waiting for the others…',
    asking: 'Asking the others about {game}…', one: '1 is in so far.', some: '{n} are in so far.', now: 'Start now', cancel: 'Cancel', left: '{n} seconds left',
    race: 'First to the finish.', mission: 'Your mission carries on for anybody who says no.',
    few: 'Nobody fancied it. Try offering biscuits.', without: 'The others are playing {game}. You can join the next one.',
  },
  wins: '{n} wins', oneWin: '1 win', tonight: 'Wins so far', winsOf: '{who}: {n}',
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
  party: {
    gnome: ['Pass the Gnome', 'Hold the stolen gnome for as long as you can. Bump into whoever has it to take it. Three minutes.'],
    parking: ['Parking Wars', 'Three rounds, and never enough spaces. Park in a green one and stop. The neater you park, the more you score.'],
    getaway: ['Getaway Driver', 'One of you drives, the rest throw eggs and scones at the police behind. Grab 4 loot bags and get away.'],
    trifle: ['Protect the Trifle', 'One of you drives a van with a trifle on top. The rest clear the way. Every bump costs some pudding.'],
  },
  gnome: { loose: 'Grab the gnome!', mine: 'You have the gnome! Keep away from everybody', theirs: '{who} has the gnome. Bump them!', score: '{who}: {n} sec', over: 'The gnome goes home' },
  parking: { go: 'Park in a green space{lot}', at: ' at {lot}', done: 'Parked! {marks}', full: 'Full. You could try Gerrards Cross.', over: 'Parking Wars: final score', next: 'Round {n} of {of}. One space fewer next time.',
    last: 'Round {n} of {of}', marks: ['', 'Just about in.', 'Tidy. 2 points.', 'Perfect! 3 points.'], line: '{who}: {n} (+{got})', none: 'Nobody managed to park.' },
  getaway: { ready: 'Get in, get in!', grab: 'Loot {n}/{of}. Stay ahead of the police', away: 'That’s the lot. To the gate!', throw: 'Throw things at the police cars! Loot {n}/{of}', win: 'You got away!', lose: 'Nicked',
    why: { away: 'With the loot, and egg on somebody else’s face.', nicked: 'The driver stopped to be polite.', wrecked: 'The getaway car didn’t.', late: 'You took so long that it was all insured.', left: 'Your crew went home.' } },
  trifle: { drive: 'Trifle to {to}. {n}% left', guard: 'Clear the way for the van. {n}% left', win: 'Trifle delivered!', lose: 'No pudding today', took: '{n}% of a trifle, served with {n}% of the dignity.',
    why: { eaten: 'There is nothing left but the cherry.', wrecked: 'The van is a write-off. So is the custard.', late: 'They had cheese instead.', nicked: 'The police have it. With spoons.', left: 'The party broke up.' } },
  point: '{who}: {n}',
};
