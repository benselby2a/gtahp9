// The story's words: characters, the parish council cast, missions, side jobs and the fair.
// (The rest of the game's words are in text.js.)

export const STORY_UI = {
  talk: 'Talk',
  notNow: 'Not now',
  take: 'Take the job',
  again: 'Do it again',
  quit: 'Give up',
  adopt: 'Take the dog home',
  saved: 'Saved game',
  code: 'Your save code',
  copy: 'Copy',
  copied: 'Copied',
  paste: 'Paste a save code',
  load: 'Load',
  badCode: 'That code is not one of ours.',
  wipe: 'Start afresh',
  wipeSure: 'Sure? Tap again',
  done: 'Job done',
  failed: 'Job failed',
  paid: 'You were paid £{n}.',
  retry: 'Try again', skip: 'Skip', skipped: 'Tutorial skipped. It’s in Settings if you want it.', lesson: 'Play the tutorial',
  stunt: 'Stunt course', fairName: 'Charter Fair',
  log: {
    title: 'Mission log', active: 'Active now', idle: 'Not active', locked: 'Locked until the rest are done', from: 'From {name}.',
    extra: 'Side jobs done: {jobs}. Gnomes found: {gnomes} of {of}.',
  },
  gnomes: 'Gnome found: {n} of 25. £{pay}.',
  allGnomes: 'All 25 gnomes! A proper job. £500, and no questions asked.',
  fair: 'The Charter Fair is in the Old Town today.',
  adopted: '{dog} is yours now. {dog} agrees.',
  metres: '{n} m',
  go: 'GO!',
  place: 'Place {n} of {of}',
  keys: 'T to talk or start a job',
};

/** In the order of PERKS in characters.js. */
export const TRAITS = [
  { name: 'Late for the 7:42', about: 'You run faster.' },
  { name: 'Friends on the council', about: 'Wanted stars fade sooner.' },
  { name: 'Born to drive', about: 'Your car grips better.' },
  { name: 'Careful owner', about: 'It takes a harder crash to damage your car.' },
];
/** Making your character. */
export const MAKER = {
  title: 'Who are you?', edit: 'Change your look', name: 'Your name', needName: 'You’ll need a name first.',
  hair: 'Hairstyle', dye: 'Hair colour', skin: 'Skin', top: 'Top', legs: 'Trousers', trait: 'Trait',
  styles: { short: 'Short', spiky: 'Spiky', curly: 'Curly', mohawk: 'Mohawk', bob: 'Bob', long: 'Long', bun: 'Bun', ponytail: 'Ponytail', pigtails: 'Pigtails', bald: 'Bald' },
  fair: 'Your trait stays until you start a new game. It’s off in races and Cops and robbers.',
  go: 'Start', save: 'Save', back: 'Back',
  newGame: 'New game', sureTitle: 'Start a new game?', newSure: 'This wipes your money, missions and gnomes. There’s no getting them back.', sureYes: 'Wipe it and start again', sureNo: 'Keep my game',
};

/** The cast, and what they say as you come near. */
export const CAST = {
  marjorie: { name: 'Marjorie, council chair', lines: ['With all due respect, no.', 'I hear what you’re saying. Now hear me.', 'I remember a similar slight in 1987.', 'Your parking was very brave.', 'We do things by the book here. I wrote it.', 'I’m not cross. This is my face.'] },
  clive: { name: 'Clive, vice-chair', lines: ['Quite right. Whatever it was.', 'Swings and roundabouts, isn’t it?', 'Marjorie says I may have an opinion on Friday.', 'I can see both sides. It’s exhausting.', 'Horses for courses. I’m not good with horses.', 'I agree. Before you say it.'] },
  pippa: { name: 'Reverend Pippa', lines: ['Bless you! Mind the bumper.', 'Never a dull moment in my line of work.', 'I only drove over it gently.', 'Sundays are chock-a-block. Well, Easter is.', 'Lovely to see you. Lovely to see anyone.', 'I’ve forgiven the hedge.'] },
  desmond: { name: 'Desmond, verger', lines: ['It’s my left foot again.', 'You don’t want to know what’s in the crypt.', 'I’ve got a corn you could stand on. I do.', 'The crypt’s damp. So are my socks.', 'Sit down, I’ll tell you about my arches.', 'Some say it’s gout. I say it’s character.'] },
  joan: { name: 'Joan, tea urn', lines: ['Slice of something?', 'It’s courgette. And some of the shed.', 'Nobody’s finished one yet. You could be first.', 'The urn’s been on since Easter.', 'Take two. They’re very structural.', 'I used what was there. There was a lot there.'] },
  walter: { name: 'Old Walter, farmer', lines: ['That reminds me of a goose.', 'Had a goose like you once.', 'It weren’t the fox. It were the goose.', 'My father knew a goose. Never recovered.', 'Gerald? I taught him everything. Regret it.', 'Is it Tuesday? The goose hates Tuesdays.'] },
  dabney: { name: 'PC Dabney', lines: ['Is this going to need a form?', 'I’m the whole force. Until Saturday.', 'Please don’t report anything near lunch.', 'I saw nothing. It saves paper.', 'Crime I can take. Triplicate I cannot.', 'I’ve a pasty going cold.'] },
};

/** title, what the cast member says, each step's instruction, and how it turned out. */
export const MISSIONS = {
  first: {
    title: 'A small errand', brief: 'You’re new. Good. Fetch me an almond croissant from GAIL’s: take your car, and use the car park round the back. It is a pastry. It could not be simpler.',
    steps: ['Get into a car', 'Park behind GAIL’s', 'Walk round to GAIL’s', 'Pick up the almond croissant', 'Take it back to Marjorie'],
    done: 'One almond croissant, barely squashed. That’s how every mission goes: talk, follow the blue line, improvise. Marjorie has a proper job for you now.',
  },
  train: {
    title: 'The 7:42', brief: 'My nephew’s hamper is on the 7:42, and it will not wait. Borrow a car. Borrow it nicely. Get to the station.',
    steps: ['Get into any car', 'Reach Beaconsfield Station before the 7:42'],
    done: 'You made the 7:42, and the hamper is safe. Marjorie’s nephew may now eat.',
  },
  tea: {
    title: 'Cream Tea Run', brief: 'Six cream teas for the New Town, while the scones are still soft. Softer than usual, I mean.',
    steps: ['Deliver six cream teas in the New Town'],
    done: 'Six cream teas delivered. Joan says the jam has seen better days.',
  },
  range: {
    title: 'Range Against the Machine', brief: 'Some fool’s parked a great big 4x4 across my gate. Well, somewhere. Fetch one, any one, bring it to me. Not a mark on it.',
    steps: ['Find a 4x4 and get in', 'Bring it to Walter without a scratch'],
    done: 'Walter has his 4x4, without a mark on it. He is deeply suspicious.',
  },
  model: {
    title: 'Model Citizen', brief: 'The council’s anniversary display needs a locomotive. Bekonscot has lovely ones. We’ll call it a loan. Bob’s your uncle.',
    steps: ['Go to Bekonscot Model Village', 'Borrow the tiny locomotive', 'Lose the police', 'Take the locomotive home again'],
    done: 'The little locomotive is home. The model villagers are still talking about the giant.',
  },
  five: {
    title: 'Beaconsfield 5K', brief: 'The town 5K. Nobody has run it since 1987, so we drive it now. Marjorie, Clive and I have all entered. Please win. My feet can’t bear their gloating.',
    steps: ['Drive to the 5K start line and stop', 'Race round the 5K course'],
    done: 'You won the 5K. Desmond’s feet have never been happier.',
  },
  orders: {
    title: 'Last Orders', brief: 'A man from County Hall has a form that cancels the Charter Fair. He’s by the church. He must not post it.',
    steps: ['Find Mr Pemberton-Grimes by the church', 'Chase him through the Old Town and stay close', 'Pick up the form', 'Take the form to Marjorie'],
    done: 'The form was never posted. The Charter Fair goes ahead.',
  },
  taxi: { title: 'Taxi fare', brief: 'A fare is waiting.', steps: ['Stop by your fare', 'Drop them off'], done: 'Your fare tipped you a humbug.' },
  round: { title: 'Delivery round', brief: 'Three drops.', steps: ['Make three drops without a bump'], done: 'Three parcels delivered, none of them rattling more than before.' },
  ambulance: { title: 'Ambulance run', brief: 'Someone has come over all peculiar.', steps: ['Stop by the patient', 'Get them to the Medical Centre'], done: 'The patient is comfortable and has a great deal to say.' },
  carfire: { title: 'Car fire', brief: 'A barbecue has got above itself.', steps: ['Drive to the car fire', 'Hold still and hose it'], done: 'The fire is out. The owner maintains it was nearly done.' },
  cat: { title: 'Cat up a tree', brief: 'Mr Tibbs is up there again.', steps: ['Drive to the tree', 'Hold still and raise the ladder'], done: 'Mr Tibbs is down. He has already filed to go back up.' },
  stunt: { title: 'Stunt course', brief: 'Every gate, at speed, for the cameras.', steps: ['Drive through every gate'], done: 'The film school calls your driving “raw” and will not say more.' },
  lostdog: { title: 'Lost dog', brief: 'Poor Biscuit’s gone walkabout and his owner is beside herself. Would you? On foot, he’s shy of engines.', steps: ['Find Biscuit', 'Walk Biscuit home'], done: 'Biscuit is home. Biscuit has not learned anything.' },
};

export const WHY = {
  time: 'You ran out of time.',
  wrecked: 'The car is no longer a car. That rather ends it.',
  out: 'Everyone is out of action.',
  scratched: 'Scratched. It was beige, and now it is beige with a line.',
  spilled: 'You bumped it. Everything inside is now one thing.',
  gone: 'He got away, and posted it.',
  beaten: 'Beaten to the line. They will be unbearable.',
  quit: 'You gave up. No harm done. Not even tutting.',
};

export const ADOPT = {
  dog: 'Crumpet',
  brief: 'This one turned up after the goose saw his owner off. Crumpet. Likes windows. Want him?',
  have: 'How’s Crumpet? Still eating gateposts?',
};

/** The cards that open a new game. */
export const WELCOME = {
  title: 'Welcome to Beaconsfield, {name}',
  hello: ['It’s a nice town. Nice people, nice hedges, very strong views on parking.', 'You’ve just moved in, with £200, a small red car and no plans. The neighbours have noticed.'],
  missionsTitle: 'How missions work',
  missions: [
    ['❗', 'Look for the !', 'Anybody with one over their head has a job for you. They’re on the maps too.'],
    ['💬', 'Walk up and talk', 'They’ll tell you what they want. Take the job, or don’t.'],
    ['🔵', 'Follow the blue line', 'It’s the way by road. The box at the top says what to do next.'],
    ['🔁', 'If it goes wrong', 'Try again from the start. Nobody need know.'],
  ],
  otherTitle: 'Challenges, and everything else',
  other: [
    ['🏁', 'Races and games', 'Coloured badges on the map: tap one to see what it is. Start them with Races and games, on the big map.'],
    ['🛍️', 'Shops and garages', 'Food if you’re hurt, repairs for the car, and a sturdier umbrella.'],
    ['🚗', 'Or just drive about', 'Borrow any car. The police may want a word.'],
  ],
  tag: 'Tutorial', startTitle: 'Start with Marjorie',
  start: ['She chairs the council, and she’s standing just along the pavement with a ! over her head.', 'Go and talk to her. She has a small errand, and you’ll pick up the controls as you go.'],
  next: 'Next', go: 'Find Marjorie', skip: 'Skip the tutorial', page: 'Card {n} of {of}',
  done: 'Tutorial complete',
  // for somebody who left before the end of it
  backTitle: 'Welcome back, {name}', back: ['You hadn’t finished the tutorial. Start it again, or skip it and get on with things?'], again: 'Start the tutorial again',
};
/** The man behind the bakery, one after another. */
export const THIEF = ['There’s two of us. We car share.', 'Croissant money. Now, please.', 'I know where you’re going. Hand it over.', 'I’ve been doing yoga for this.', 'There’s ONE almond one left and it’s mine.', 'I’m from the good end of Gerrards Cross!'];
export const FAIR_SIGN = 'CHARTER FAIR · DODGEMS';
export const SUSPECT = 'Mr Pemberton-Grimes';
export const GIVE_JOB = { taxi: 'For hire', delivery: 'Deliveries', ambulance: '999 call', fire: '999 call', stunt: 'Start stunts' };
