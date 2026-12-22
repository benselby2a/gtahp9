// Every word the player sees. The game's name is set here (and once in index.html).
export const NAME = 'GTA:Bucks';

export const UI = {
  start: 'Start',
  loading: 'Loading',
  getIn: 'Get in',
  getOut: 'Get out',
  go: 'GO',
  brake: 'BRAKE',
  handbrake: 'DRIFT',
  horn: 'HORN',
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
  keys: 'WASD or arrows to move · E get in or out · Space handbrake · Shift run · H horn · M map',
  touch: 'Left thumb to walk, or drag left and right to steer · pedals on the right · tap the little map for the big one',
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
