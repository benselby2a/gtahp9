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
  namePrompt: 'Your name',
  codePrompt: 'CODE',
  colour: 'Shirt colour',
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
  keys: 'WASD or arrows to move · E get in or out · Space handbrake · Shift run · F or click to hit · Q weapons · H horn · T talk or start a job · M map · G races and games',
  touch: 'Left thumb to walk, or drag left and right to turn the wheel · pedals and HIT on the right · tap the little map for the big one',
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

// ---------------------------------------------------------------- what people on foot say
// Two short lines of bubble at most: keep each under 60 characters.
const PASSING = [
  'That’s going in the newsletter.', 'Some of us are trying to stroll!', 'Twenty is plenty!', 'Lovely. Now slower.',
  'I saw that. I see everything.', 'Mind the hydrangeas!', 'Is that entirely necessary?', 'Where’s the fire? Is there one?',
  'My hat! Well, nearly.', 'This is not a rally, Trevor.', 'You’ll frighten the marrows!', 'I’m not angry. I’m telling people.',
  'Oh, very grand.', 'Slow down, it’s nearly elevenses.', 'That was a listed puddle!', 'Somebody’s late for a sub-committee.',
  'Indicate! It’s free!', 'I’ve written down some of your number.', 'Honestly. On a weekday.', 'Were you raised in Slough?',
  'Easy! I’ve got eggs!', 'Lovely car. Shame about you.', 'The speed bump was there for a reason.', 'I shall raise this. Loudly.',
  'You’ve upset the pigeons.', 'Not past the war memorial!', 'My nan drives like that. She’s banned.', 'We had a meeting about you!',
  'Careful, I’ve only just ironed this.', 'Oi! Respectfully!', 'That’s no way to treat a cul-de-sac.', 'Is it the goose? Are you fleeing?',
  'Wave next time, at least!', 'The verge! Think of the verge!', 'Some people have no bunting in them.', 'I’ve got a whistle somewhere.',
  'You’ll have the bollards off.', 'Far too brisk for this parish.', 'Was that third gear? Disgraceful.', 'Right. That’s a letter.',
  'Brake! It’s the other one!', 'I felt that in my cardigan.', 'Marjorie will hear of this.', 'Roads are for queuing!',
  'Do you mind? I’m mid-thought.', 'Ooh, somebody’s had a biscuit.', 'You drive like the Reverend!', 'There’s a perfectly good bus.',
  'Not on fête week!', 'Gently! It’s a market town!', 'My quiche wobbled!', 'Well, I never. Well, hardly ever.',
  'Calm down, it’s only Tuesday.', 'Look out for the cones! Both of them!', 'That’s vigorous.', 'Who taught you? Were they well?',
  'I’m making a face! Look!', 'Slow down, or at least look sorry.', 'The cat was watching that.', 'Another one for the minutes.',
];
const CHATS = [
  ['Lovely weather.', 'Too lovely, if anything.', 'I’ve written to someone about it.'],
  ['I don’t gossip.', 'But if I did, number twelve.', 'That’s all I’m saying. It’s the gazebo.'],
  ['Are you new?', 'I’ve only been here thirty-one years myself.', 'They’re still deciding.'],
  ['I’m just popping to the shop.', 'I’ve been just popping since ten.', 'Don’t tell Geoffrey.'],
  ['Have you seen the new bench?', 'It faces the wrong way.', 'Some say it faces the right way. We don’t speak.'],
  ['I entered a marrow this year.', 'It came second to a smaller marrow.', 'I want the judges investigated.'],
  ['Watch out for Gerald.', 'He had my sandwich on Friday.', 'And my bag. And, briefly, my husband.'],
  ['Joan gave me a slice of something.', 'Very generous. Very heavy.', 'I’m using it as a doorstop.'],
  ['We’ve had a new wheelie bin.', 'It’s a slightly different green.', 'The road hasn’t slept.'],
  ['I walk this way for my health.', 'And for the windows.', 'Number four have new curtains. Brave.'],
  ['The Reverend gave me a lift.', 'Very kind. Very quick.', 'I’ve since taken up religion.'],
  ['Do you sing?', 'Neither does our choir.', 'But they will not be stopped.'],
  ['I’m on a waiting list for an allotment.', 'Fourteen years.', 'I’ve started looking at old ones meaningfully.'],
  ['Big news. The hall kettle’s broken.', 'There’s been an emergency meeting.', 'With no tea. It got ugly.'],
  ['My grandson says I should go online.', 'So I did.', 'I’ve already been blocked by the Ramblers.'],
  ['Lost my reading glasses.', 'Looked everywhere.', 'Well, not clearly. I haven’t got my glasses.'],
  ['I’m not one to complain.', 'I keep it all in a folder.', 'Folder six, mostly.'],
  ['Did you hear the church bells?', 'Seventeen o’clock, apparently.', 'Desmond got his foot caught again.'],
  ['We’re having the hedge done.', 'He’s coming Tuesday.', 'He didn’t say which. It’s been since May.'],
  ['You look like a sensible person.', 'Would you second a motion?', 'Too late. You nodded. You’re treasurer.'],
];
const DOGGY = [
  'He’s never done this before!', 'Biscuit! BISCUIT! He’s friendly! He’s not listening!', 'He’s a rescue. We rescued him from Gerrards Cross.',
  'She’s barking at the parish boundary.', 'He only bites the council. Are you council?', 'She’s a cockapoo. She can’t help it.',
  'He’s had a sausage and now he wants a car.', 'We’ve been to classes. He was asked to leave.', 'Leave it! Leave it! He’s taking it.',
  'Nigel, heel! Not you, sir. The dog.', 'She’s smarter than me. It isn’t a high bar.', 'He thinks he’s a much larger dog.',
  'That’s his best stick. Don’t look at it.', 'We’re training him. Twelfth year.', 'He likes you. He also likes bins.',
  'Princess! Out of the hedge! Princess!', 'He’s not fat. He’s a winter spaniel.', 'I’m only walking him to get out of bingo.',
  'She chased the vicar once. Once a week.', 'Mind the lead. It’s had two of my ankles.',
];
const EXCUSES = [
  'Must dash. It’s bins.', 'Anyway, my soup won’t wait.', 'I’ve left something on. Possibly the iron.', 'Lovely chat. Never again.',
  'I’m due at a sub-committee.', 'Is that the time? It usually is.', 'I’d stay, but I don’t want to.', 'Toodle-oo. Mind the goose.',
];
// by temperament: polite, indignant, nosy, feisty
const BLOCKED = [
  ['Sorry. After you. No, after you.', 'Sorry! I’ll go round. Sorry.', 'Don’t mind me. Nobody does.'],
  ['I was here first.', 'I’ve got all day. I’m retired.', 'I shall simply stand here. Pointedly.'],
  ['Where are you off to, then?', 'Waiting for someone, are we?', 'Ooh. What’s going on here?'],
  ['Shift. I’ve got a casserole on.', 'Coming through!', 'Budge up, lamppost.'],
];
// by cause (bumped, honked at, followed, nearly run over), then by temperament
const PROVOKED = [
  ['Oh! Sorry. My fault. Was it?', 'I’m going to pretend that was the wind.'], ['Do you MIND?', 'That’s assault of the cardigan.'],
  ['Was that on purpose? Tell me everything.', 'Hang on, I’m getting my phone.'], ['Want some? I do Pilates.', 'Right. RIGHT. Hold my quiche.'],
  ['Sorry! Am I in your way? On the pavement?', 'Hello! Yes! Lovely horn.'], ['I heard you the first time.', 'How dare you. In a built-up area.'],
  ['Who are you honking at? Is it number nine?', 'Ooh, do it again, I’m filming.'], ['Honk this!', 'Come here and say that with your mouth.'],
  ['Can I help you? Sorry. Can I?', 'I’m only popping home. Slowly.'], ['Are you following me?', 'The ramblers meet on Thursdays. Join them.'],
  ['Are you following me? How exciting.', 'I’ll walk slower. So you can keep up.'], ['Keep walking. Past me.', 'You want my autograph or what?'],
  ['Sorry! Sorry. No, you hit me, but sorry.', 'No harm done. Some harm done.'], ['I’m taking your number!', 'That was a listed pensioner!'],
  ['I got all of that. All of it!', 'My sister is going to hear about this.'], ['Oi! I’ll have your wing mirror!', 'Get out and say sorry properly!'],
];
const GOOSE = ['HONK.', 'HONK HONK.', 'Hissssss.', 'HONK!', 'HONK?', 'Hsss. HONK.'];

const SPLASHED = [
  'My good slacks!', 'I’ve only just dried out from Tuesday!', 'Oh, lovely. Gutter soup.', 'That went in my ear!',
  'I’m drenched! I’m minuting it!', 'My perm!', 'Thank you SO much.', 'These were suede!',
  'Now I’m all soggy. So is my list.', 'That puddle was minding its business!', 'I didn’t ask for a bath!', 'Right down the wellington.',
];

// said in passing, now and then
const REMARKS = [
  'Morning.', 'Afternoon. Or is it?', 'Lovely day for it.', 'Don’t mind me.',
  'Mind the step. There isn’t one.', 'Hello! No, sorry, thought you were Brian.', 'Bit nippy.', 'Bin day tomorrow. Or yesterday.',
  'Nice coat.', 'Still here, then?', 'Can’t stop.', 'Looks like rain. It usually does.',
  'Seen a goose? Asking for safety.', 'All right? Good. Don’t elaborate.', 'Fête’s on Saturday. Allegedly.', 'You didn’t see me.',
  'Oh! Hello. Goodbye.', 'Watch the puddles.', 'I’m only out for stamps.', 'Keeping busy?',
];

// somebody has gone for them: polite, indignant, nosy, feisty
const ATTACKED = [
  ['I’m sure you didn’t mean that!', 'Sorry! Sorry! I’m leaving!', 'Not the cardigan! I’m off!'],
  ['I’m ringing someone. Right now.', 'That’s it. I’m reporting you.', 'Hello, police? It’s a BAT.'],
  ['Ooh! Somebody fetch somebody!', 'Did everyone see that? HELP!', 'Help! And bring a camera!'],
  ['Right. RIGHT. Hold my quiche.', 'You’ve picked the wrong pensioner!', 'I did judo. In 1974. Come here.'],
];
const WITNESS = [
  ['Somebody do something! Not me!', 'I didn’t see anything! I did.', 'Oh dear. Oh dear oh dear.'],
  ['I saw that! I’m a witness!', 'Nine nine nine? It’s happening.', 'I’ve got your description!'],
  ['Desmond! Come and look!', 'Help! Also, what did they do?', 'I’m getting all of this.'],
  ['Oi! Leave Brenda alone!', 'Two can play at that!', 'Right. Sleeves up.'],
];
const HELPED = ['Ten out of ten fuss. Thank you.', 'Where am I? Is it bin day?', 'I’m fine. Don’t tell my sister.', 'Was that the goose?'];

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

/** Indexed by the set numbers in chatter.js. */
export const LINES = {
  1: { list: PASSING }, 2: { list: CHATS }, 3: { list: DOGGY }, 4: { list: EXCUSES },
  5: { list: BLOCKED, grouped: true }, 6: { list: PROVOKED, grouped: true }, 7: { list: GOOSE }, 8: { list: SPLASHED }, 9: { list: REMARKS },
  10: { list: ATTACKED, grouped: true }, 11: { list: WITNESS, grouped: true }, 12: { list: HELPED },
};

/** Races, and cops and robbers. */
export const MODE_UI = {
  games: 'Races and games',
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
  noTime: 'did not finish',
  round: 'Round {n} of {of}',
  winner: { robbers: 'The robbers got away', police: 'The police win' },
  why: { away: 'With the loot, and no apology.', caught: 'Every robber is helping with enquiries.', time: 'Time ran out. It was teatime.', left: 'The other side went home.' },
  over: 'Cops and robbers: final score',
  point: '{who}: {n}',
};
