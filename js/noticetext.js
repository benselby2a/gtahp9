// Words for stage 6: settings, first-time help, the car and the shop.

export const SETTINGS_UI = {
  title: 'Settings', done: 'Done', back: 'Back', on: 'On', off: 'Off',
  sound: 'Sound', steering: 'Steering', wheel: 'Wheel', buttons: 'Buttons',
  sky: 'Sky', skies: { clock: 'Clock', day: 'Day', night: 'Night' },
  view: 'Camera', above: 'From above', chase: 'From behind', help: 'Steering help', lefty: 'Left-handed', still: 'Reduced motion', safe: 'Colour-safe markers',
  keys: 'Keys', keysAbout: 'Tap one, then press the new key. Arrows, Enter and Escape always work.', press: 'Press a key…', resetKeys: 'Put the keys back',
  actions: {
    up: 'Forward', down: 'Back', left: 'Left', right: 'Right', handbrake: 'Handbrake', sprint: 'Run', getin: 'Get in or out',
    hit: 'Hit or throw', weapon: 'Choose weapon', horn: 'Horn', map: 'Map', job: 'Talk or start a job', games: 'Races and games', repair: 'Repair at a garage', camera: 'Change camera',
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
  sign: 'REPAIRS', repair: 'Repair £{n}',
  done: 'Good as new. Mostly. £{n}.', poor: 'Bodge & Daughter don’t do credit. It’s £{n}.',
};

/** The shops, and the made-up stall. */
export const SHOP_UI = {
  stall: 'A man with a stall', button: 'Shop', leave: 'Leave', sign: 'SHOP', quietSign: 'PSST',
  parts: { food: 'Food', weapons: 'Weapons', other: 'Other items' },
  hello: 'Morning. What can we do for you?', psst: 'I didn’t see you. You didn’t see me.',
  purse: 'You have £{n} · health {hp}',
  thanks: ['Lovely. That’s the till full.', 'Don’t eat it all at once.', 'Would you like the receipt?', 'Exact money. Show-off.'],
  icons: { roll: '🌭', pasty: '🥟', fryup: '🍳', kit: '🧰', word: '🤫' },
  items: { roll: 'Sausage roll', pasty: 'Cornish pasty', fryup: 'Full English', kit: 'Repair kit', word: 'A quiet word' },
  heals: { roll: 'a bit better', pasty: 'much better', fryup: 'as good as new' },
  about: { kit: 'mends the car outside', word: 'your stars go away' },
  why: { poor: 'can’t afford it', full: 'you’ve no room', none: 'no need just now' },
};
