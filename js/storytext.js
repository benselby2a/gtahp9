// The story's words: characters, the parish council cast, missions, side jobs and the fair.
// (The rest of the game's words are in text.js.)

export const STORY_UI = {
  who: 'Who are you today?',
  playAs: 'Play as {name}',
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
  retry: 'Try again',
  log: {
    title: 'Mission log', active: 'Active now', idle: 'Not active', locked: 'Locked until the rest are done', from: 'From {name}.',
    extra: 'Side jobs done: {jobs}. Gnomes found: {gnomes} of {of}.',
  },
  gnomes: 'Gnome found: {n} of 25. £{pay}.',
  allGnomes: 'All 25 gnomes! The parish pays a £500 bounty and asks no questions.',
  fair: 'The Charter Fair is in the Old Town today.',
  adopted: '{dog} is yours now. {dog} agrees.',
  metres: '{n} m',
  go: 'GO!',
  place: 'Place {n} of {of}',
  keys: 'T to talk or start a job',
};

/** In the order of CHARACTERS in characters.js. */
export const WHO = [
  { name: 'Nigel', about: 'Commuter. Runs faster.',
    story: 'Has caught the 7:42 to Marylebone for nineteen years, mostly at a sprint. Then came a day off. He does not know what to do with his hands.' },
  { name: 'Barbara', about: 'Parish council. Stars fade faster.',
    story: 'Twenty-six years a councillor. Knows where every form is filed and which ones can be lost. Nothing ever quite sticks to Barbara.' },
  { name: 'Tarquin', about: 'Bored heir. Better grip.',
    story: 'Will one day inherit a large house and most of a lake. Until then he drives round things. His mother thinks he is at a cheese course.' },
  { name: 'Dot', about: 'Milk float, retired. Vehicles take less damage.',
    story: 'Delivered milk for thirty-one years without a scratch, or one anybody could prove. Retired on Friday. Bored by Saturday.' },
];

/** The cast, and what they say as you come near. */
export const CAST = {
  marjorie: { name: 'Marjorie, council chair', lines: ['I have minuted that.', 'Item one: you. Item two: your parking.', 'I remember a similar slight in 1987.', 'Clive! Second this.', 'We do things properly here. Eventually.', 'I’m not cross. I’m chairing.'] },
  clive: { name: 'Clive, vice-chair', lines: ['Seconded.', 'I second that. And the opposite.', 'Marjorie says I may have an opinion on Friday.', 'Is this a motion? I love a motion.', 'I’ve been vice since before it was fashionable.', 'Seconded, before you say it.'] },
  pippa: { name: 'Reverend Pippa', lines: ['Bless you! Mind the bumper.', 'Everyone’s welcome. Stall holders by eight.', 'I only drove over it gently.', 'The fête is not a game. It is a campaign.', 'Lovely to see you. Lovely to see anyone.', 'I’ve forgiven the hedge.'] },
  desmond: { name: 'Desmond, verger', lines: ['It’s my left foot again.', 'You don’t want to know what’s in the crypt.', 'I’ve got a corn you could stand on. I do.', 'The crypt’s damp. So are my socks.', 'Sit down, I’ll tell you about my arches.', 'Some say it’s gout. I say it’s character.'] },
  joan: { name: 'Joan, tea urn', lines: ['Slice of something?', 'It’s courgette. And some of the shed.', 'Nobody’s finished one yet. You could be first.', 'The urn’s been on since Easter.', 'Take two. They’re very structural.', 'I used what was there. There was a lot there.'] },
  walter: { name: 'Old Walter, farmer', lines: ['That reminds me of a goose.', 'Had a goose like you once.', 'It weren’t the fox. It were the goose.', 'My father knew a goose. Never recovered.', 'Gerald? I taught him everything. Regret it.', 'Is it Tuesday? The goose hates Tuesdays.'] },
  dabney: { name: 'PC Dabney', lines: ['Is this going to need a form?', 'I’m the whole force. Until Saturday.', 'Please don’t report anything near lunch.', 'I saw nothing. It saves paper.', 'Crime I can take. Triplicate I cannot.', 'I’ve a pasty going cold.'] },
};

/** title, what the cast member says, each step's instruction, and the notice afterwards. */
export const MISSIONS = {
  train: {
    title: 'The 7:42', brief: 'My nephew’s hamper is on the 7:42, and it will not wait. Borrow a car. Borrow it nicely. Get to the station.',
    steps: ['Get into any car', 'Reach Beaconsfield Station before the 7:42'],
    notice: 'Item 4: the 7:42 was delayed. It leaves on a different line.',
  },
  tea: {
    title: 'Cream Tea Run', brief: 'Six cream teas for the New Town, while the scones are still soft. Softer than usual, I mean.',
    steps: ['Deliver six cream teas in the New Town'],
    notice: 'The Cream Tea sub-committee reports six teas delivered and no survivors among the jam.',
  },
  range: {
    title: 'Range Against the Machine', brief: 'Some fool’s parked a great big 4x4 across my gate. Well, somewhere. Fetch one, any one, bring it to me. Not a mark on it.',
    steps: ['Find a 4x4 and get in', 'Bring it to Walter without a scratch'],
    notice: 'A 4x4 was returned unscratched. The owner is suspicious and has had it valeted.',
  },
  model: {
    title: 'Model Citizen', brief: 'The council’s anniversary display needs a locomotive. Bekonscot has lovely ones. We’ll call it a loan. Seconded.',
    steps: ['Go to Bekonscot Model Village', 'Borrow the tiny locomotive', 'Lose the police', 'Take the locomotive home again'],
    notice: 'The locomotive is back at Bekonscot. Model residents report a giant, and are seeking compensation.',
  },
  five: {
    title: 'Beaconsfield 5K', brief: 'The parish 5K. Nobody has run it since 1987, so we drive it now. Three of the committee are entering. Please beat them, my feet can’t bear their gloating.',
    steps: ['Drive to the 5K start line and stop', 'Race round the 5K course'],
    notice: 'The 5K has a new winner. The committee is looking into whether cars are allowed.',
  },
  orders: {
    title: 'Last Orders', brief: 'A man from County Hall has a form that cancels the Charter Fair. He’s by the church. He must not post it.',
    steps: ['Find Mr Pemberton-Grimes by the church', 'Chase him through the Old Town and stay close', 'Pick up the form', 'Take the form to Marjorie'],
    notice: 'The Charter Fair goes ahead. The form has been lost in committee, where it will be safe forever.',
  },
  taxi: { title: 'Taxi fare', brief: 'A fare is waiting.', steps: ['Stop by your fare', 'Drop them off'], notice: 'Your fare tipped you a humbug.' },
  round: { title: 'Delivery round', brief: 'Three drops.', steps: ['Make three drops without a bump'], notice: 'Three parcels delivered, none of them rattling more than before.' },
  ambulance: { title: 'Ambulance run', brief: 'Someone has come over all peculiar.', steps: ['Stop by the patient', 'Get them to the Medical Centre'], notice: 'The patient is comfortable and has a great deal to say.' },
  carfire: { title: 'Car fire', brief: 'A barbecue has got above itself.', steps: ['Drive to the car fire', 'Hold still and hose it'], notice: 'The fire is out. The owner maintains it was nearly done.' },
  cat: { title: 'Cat up a tree', brief: 'Mr Tibbs is up there again.', steps: ['Drive to the tree', 'Hold still and raise the ladder'], notice: 'Mr Tibbs is down. He has already filed to go back up.' },
  stunt: { title: 'Stunt course', brief: 'Every gate, at speed, for the cameras.', steps: ['Drive through every gate'], notice: 'The film school calls your driving “raw” and will not say more.' },
  lostdog: { title: 'Lost dog', brief: 'Poor Biscuit’s gone walkabout and his owner is beside herself. Would you? On foot, he’s shy of engines.', steps: ['Find Biscuit', 'Walk Biscuit home'], notice: 'Biscuit is home. Biscuit has not learned anything.' },
};

export const WHY = {
  time: 'You ran out of time.',
  wrecked: 'The car is no longer a car. That rather ends it.',
  out: 'Everyone is out of action.',
  scratched: 'Scratched. It was beige, and now it is beige with a line.',
  spilled: 'You bumped it. Everything inside is now one thing.',
  gone: 'He got away, and posted it.',
  beaten: 'Beaten to the line. They will be unbearable.',
  quit: 'You gave up. It has been minuted.',
};

export const ADOPT = {
  dog: 'Crumpet',
  brief: 'This one turned up after the goose saw his owner off. Crumpet. Likes windows. Want him?',
  have: 'How’s Crumpet? Still eating gateposts?',
};

export const FAIR_SIGN = 'CHARTER FAIR · DODGEMS';
export const SUSPECT = 'Mr Pemberton-Grimes';
export const GIVE_JOB = { taxi: 'Start a fare', delivery: 'Start a round', ambulance: 'Start a run', fire: 'Answer a call', stunt: 'Start stunts' };
