// Words for stage 6: settings, first-time help, the car and the shop.

export const RADIO = { on: 'Horse and Hound FM. Not bad, considering.', off: 'Radio off.' };
/** The first button, once the game has loaded. */
export const FIRST = { touch: 'Tap to play', keys: 'Click to play' };

export const SETTINGS_UI = {
  title: 'Settings', pages: { visuals: 'Visuals', sounds: 'Sounds', gameplay: 'Gameplay' }, done: 'Done', back: 'Back', on: 'On', off: 'Off',
  sounds: 'Sound', muted: 'Sound: off 🔇', unmuted: 'Sound: on 🔊',
  sound: 'Volume', music: 'Music', tune: 'Music volume', musicBy: 'Music by Kevin MacLeod (incompetech.com), CC BY 4.0', speech: 'Voices', voices: { f: 'Female characters', m: 'Male characters' }, mix: 'A mixture', hear: 'Hear them', noVoices: 'This device has no English voices for the game to use.',
  steering: 'Touch driving', steerings: { thumb: 'One thumb', wheel: 'Wheel and pedals', buttons: 'Buttons and pedals' }, easy: 'Easy controls',
  sky: 'Sky', skies: { clock: 'Clock', day: 'Day', night: 'Night' },
  season: 'Trees', seasons: { date: 'By the date', spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' },
  view: 'Camera', above: 'From above', chase: 'From behind', side: 'Joystick side', left: 'Left (buttons right)', right: 'Right (buttons left)', still: 'Reduced motion', safe: 'Colour-safe markers',
  fps: 'Show frame rate', speed: '{fps} fps · slowest {worst} ms · detail {level} of {levels}',
  keys: 'Keys', keysAbout: 'Tap one, then press the new key. Arrows, Enter and Escape always work.', press: 'Press a key…', resetKeys: 'Put the keys back',
  actions: {
    up: 'Forward', down: 'Back', left: 'Left', right: 'Right', handbrake: 'Handbrake, or hit on foot', sprint: 'Run', getin: 'Get in or out',
    hit: 'Hit or throw', weapon: 'Choose weapon', horn: 'Horn', siren: 'Siren', map: 'Map', job: 'Talk or start a job', games: 'Races and games', repair: 'Repair at a garage', camera: 'Change camera', lock: 'Aim at somebody else', radio: 'Car radio',
  },
};

/** While the game loads. {map} and so on are filled in with your own keys. */
export const TIPS = [
  { touch: 'Tap the little map to see the whole town. Tap a place on it to be shown the way.', keys: 'Press {map} for the map of the whole town. Click a place on it to be shown the way.' },
  { touch: 'Get in a taxi and tap For hire to pick up fares.', keys: 'Get in a taxi and press {job} to pick up fares.' },
  'Delivery vans have parcels to drop. Ambulances and fire engines have 999 calls.',
  { touch: 'Somebody in the way? Tap Horn. They may take it badly.', keys: 'Somebody in the way? Press {horn} for the horn. They may take it badly.' },
  { touch: 'Anything with blue lights has a siren. Tap it and traffic pulls over.', keys: 'Anything with blue lights has a siren. Press {siren} and traffic pulls over.' },
  { touch: 'In a car, tap the radio for Horse and Hound FM. Not bad, considering.', keys: 'In a car, press {radio} for Horse and Hound FM. Not bad, considering.' },
  { touch: 'Two people after you? Tap the one you want to aim at.', keys: 'Two people after you? Press {lock} to change who you’re aiming at.' },
  { touch: 'Tap the camera button to drive from behind the car.', keys: 'Press {camera} to drive from behind the car.' },
  'There are 25 gnomes hidden round Beaconsfield. Somebody misses them.',
  'Look for the ! over people’s heads. Joan, Walter, Clive and Desmond all have jobs for you.',
  'Park where you shouldn’t and you’ll get a ticket. The wardens never sleep.',
  'Rozzers after you? Get out of sight and stay there until the stars go.',
  'Play with friends: up to four of you can share a town. One code, no sign-up.',
  'Ride in a friend’s car and there’s fruit to throw out of the window.',
  'Races, Pass the Gnome, Parking Wars and more are under Races and games, on the map.',
  'Car smoking? Take it to a garage before it does something worse.',
  'Hungry? A sausage roll puts back a bit of health. A full English does the lot.',
];

/** The first job, one step at a time. {key} is filled in with the key to press. */
export const HELP = {
  brake: { touch: 'Hold BRAKE, or pull your thumb back, to slow for corners.', keys: 'Press {key} to slow for corners, and Space for the handbrake.' },
  camera: { touch: 'Tap the camera button to see from behind, or from above.', keys: 'Press {key} to see from behind, or from above.' },
  map: { touch: 'Tap the little map to see the whole town.', keys: 'Press {key} to see the whole town.' },
  horn: { touch: 'Somebody in the way? Tap Horn.', keys: 'Somebody in the way? Press {key} for the horn.' },
  follow: 'Follow the blue line to the car park behind GAIL’s.',
  arrive: { touch: 'Nearly there. Hold BRAKE and park in the ring.', keys: 'Nearly there. Hold {key} and park in the ring.' },
  getout: { touch: 'Tap Get out.', keys: 'Press {key} to get out.' },
  hit: { touch: 'You’re being mugged! Tap HIT until they think better of it.', keys: 'You’re being mugged! Press {key} until they think better of it.' },
  swap: { touch: 'Tap the fist to swap to the umbrella, then HIT.', keys: 'Press {key} to swap to the umbrella, then hit him with it.' },
  target: { touch: 'He’s brought a friend! Tap the other one to aim at him instead.', keys: 'He’s brought a friend! Press {key} to aim at the other one.' },
  radio: { touch: 'Fancy some music? Tap the radio, next to the horn.', keys: 'Fancy some music? Press {key} for the radio.' },
  siren: { touch: 'This one has a siren. Tap Siren and everybody gets out of your way.', keys: 'This one has a siren. Press {key} and everybody gets out of your way.' },
  job: { touch: 'There’s work to be had in this. Tap the job button to start.', keys: 'There’s work to be had in this. Press {key} to start.' },
  shop: 'Parked. Now walk round to the front of GAIL’s.',
  pastry: 'That’s them told. Go and get that croissant from GAIL’s.',
  back: { touch: 'Got it. Now back to Marjorie: walk to the car and tap Get in.', keys: 'Got it. Now back to Marjorie: walk to the car and press {key}.' },
  home: 'Follow the blue line back to Marjorie.',
  give: 'There’s Marjorie. Walk up and hand it over.',
  next: 'Marjorie has a proper job for you. Follow the gold route.',
  find: { touch: 'Drag the joystick to walk. Marjorie is the one with the ! over her head.', keys: 'Walk with {key}. Marjorie is the one with the ! over her head.' },
  talk: { touch: 'That’s Marjorie. Tap Talk.', keys: 'That’s Marjorie. Press {key} to talk.' },
  take: { touch: 'Tap “Take the job”.', keys: 'Click “Take the job”.' },
  car: { touch: 'Walk to the car and tap Get in.', keys: 'Walk to the car and press {key}.' },
  drive: { touch: 'Hold a thumb down to go, and slide it to steer. Follow the blue line.', keys: '{key} to go, arrows or A and D to steer. Follow the blue line.' },
  wheel: 'Hold GO. Drag the wheel sideways to steer. Follow the blue line.',
  arrows: 'Hold GO. ◀ and ▶ steer. Follow the blue line.',
  stuck: { touch: 'Stuck? Pull your thumb back, or hold BRAKE, to reverse.', keys: 'Stuck? Hold back to reverse.' },
  out: 'Back in a car to carry on.',
  thumb: 'New: one thumb drives. Hold it down to go, slide to steer, pull back to stop. The wheel is still in Settings.',
  lock: { touch: 'You aim at whoever is marked. Tap somebody else to change it.', keys: 'You aim at whoever is marked. Click somebody else, or press {key}, to change it.' },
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
