// Words for stage 6: parish notices, settings and first-time help.

export const COUNCIL = [
  'The dog-waste bin will be moved four feet left. Objections run to nine pages.',
  'Item 1: apologies for absence. Received from nobody, and we noticed.',
  'The motion to shorten meetings was discussed for three hours and deferred.',
  'The Best Kept Verge award is suspended pending an inquiry into scissors.',
  'Would whoever returned the church hall chairs please return the correct chairs.',
  'The Christmas lights sub-committee has dissolved over the word “warm”.',
  'The bus shelter consultation is now in its second shelter.',
  'Residents are reminded that the pond is not a car park, however it looks.',
  'The goose has been written to. The goose has not replied.',
  'Minutes of the last meeting are approved, except the bit about Clive.',
  'A working party on working parties will report when one can be formed.',
  'Planning: an application for a slightly larger porch has split the parish.',
  'The new bench will face north, south or a compromise.',
  'Allotment holders are asked to stop measuring each other’s marrows at night.',
  'The biscuit budget is exhausted. Members are asked to bring their own.',
  'Pothole 7 has been named after the chair, at the chair’s insistence.',
  'Lost property includes one set of teeth. No questions, please come.',
  'The fête will go ahead whatever the weather, and whatever Joan bakes.',
  'Wheelie bins may now be personalised within reason. Reason to be decided.',
  'The speed sign has been praising everyone. An engineer has been called.',
  'Bell ringers are reminded that 3 a.m. is not “practically morning”.',
  'Grit will be available in July, as agreed in error.',
  'The war on moles has ended in a negotiated settlement.',
  'Would the person pruning the parish oak please stop at once, and come down.',
  'Correspondence: forty-one letters about a hedge, one in favour.',
  'The maypole has been found. The ribbons have not.',
  'Dogs on leads past the cricket, and owners too, if Saturday’s anything to go by.',
  'A vote of thanks to the tea rota was carried, then disputed by the tea rota.',
  'The clock will remain four minutes fast, out of respect for tradition.',
  'Scarecrows must not resemble serving councillors. Again.',
  'The parish website now has a second page. Do not all visit at once.',
  'The footpath diversion has been diverted.',
  'Members are asked not to second their own motions, Marjorie.',
  'The defibrillator box is not for sandwiches.',
  'Snow plan: stay in. Flood plan: stay upstairs. Goose plan: run.',
  'The raffle hamper has been opened early. Inquiries continue.',
  'An extraordinary meeting will be held about the ordinary meeting.',
  'The charity duck race was abandoned after the ducks formed a union.',
  'Noise complaints about the Silence Sub-Committee have been upheld.',
  'Any Other Business: there was. We regret asking.',
];

export const SETTINGS_UI = {
  title: 'Settings', done: 'Done', back: 'Back', on: 'On', off: 'Off',
  sound: 'Sound', steering: 'Steering', wheel: 'Wheel', buttons: 'Buttons',
  lefty: 'Left-handed', still: 'Reduced motion', safe: 'Colour-safe markers',
  keys: 'Keys', keysAbout: 'Tap one, then press the new key. Arrows, Enter and Escape always work.', press: 'Press a key…', resetKeys: 'Put the keys back',
  actions: {
    up: 'Forward', down: 'Back', left: 'Left', right: 'Right', handbrake: 'Handbrake', sprint: 'Run', getin: 'Get in or out',
    hit: 'Hit or throw', weapon: 'Choose weapon', horn: 'Horn', map: 'Map', job: 'Talk or start a job', games: 'Races and games', repair: 'Repair at a garage',
  },
};

/** The first job, one step at a time. {key} is filled in with the key to press. */
export const HELP = {
  find: { touch: 'Your left thumb walks. Follow the gold route to Marjorie.', keys: 'Walk with {key}. Follow the gold route to Marjorie.' },
  talk: { touch: 'That’s Marjorie. Tap Talk.', keys: 'That’s Marjorie. Press {key} to talk.' },
  take: { touch: 'Tap “Take the job”.', keys: 'Click “Take the job”.' },
  car: { touch: 'Walk to the car and tap Get in.', keys: 'Walk to the car and press {key}.' },
  drive: { touch: 'Hold GO. Drag your left thumb sideways to steer. Follow the gold route.', keys: '{key} to go, arrows or A and D to steer. Follow the gold route.' },
  arrows: 'Hold GO. ◀ and ▶ steer. Follow the gold route.',
  stuck: { touch: 'Stuck? Hold BRAKE to reverse.', keys: 'Stuck? Hold back to reverse.' },
  out: 'Back in a car to carry on.',
};

/** Behind the wheel, and at the garage. */
export const CAR_UI = {
  mph: '{n} mph', car: 'Car', smoking: 'Smoking', fire: 'ON FIRE',
  sign: 'BODGE & DAUGHTER · REPAIRS', repair: 'Repair £{n}',
  done: 'Good as new. Mostly. £{n}.', poor: 'Bodge & Daughter don’t do credit. It’s £{n}.',
};

/** The Village Stores. */
export const SHOP_UI = {
  title: 'The Village Stores', button: 'Shop', leave: 'Leave', sign: 'THE VILLAGE STORES',
  parts: { food: 'Food', weapons: 'Weapons', other: 'Other items' },
  hello: 'Morning. Don’t touch the marmalade.',
  purse: 'You have £{n} · health {hp}',
  thanks: ['Lovely. That’s the till full.', 'Don’t eat it all at once.', 'You didn’t get that from me.', 'Exact money. Show-off.'],
  icons: { roll: '🌭', pasty: '🥟', fryup: '🍳', kit: '🧰', word: '🤫' },
  items: { roll: 'Sausage roll', pasty: 'Cornish pasty', fryup: 'Full English', kit: 'Repair kit', word: 'A quiet word' },
  heals: { roll: 'a bit better', pasty: 'much better', fryup: 'as good as new' },
  about: { kit: 'mends the car outside', word: 'your stars go away' },
  why: { poor: 'can’t afford it', full: 'you’ve no room', none: 'no need just now' },
};
