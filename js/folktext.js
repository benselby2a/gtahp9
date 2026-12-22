// What people on foot say. Two short lines of bubble at most: keep each under 60 characters.
// Which comes next is chatter.js; the numbers it uses are the keys of LINES.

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
  'Is that a licence or a raffle prize?', 'I’ve had gentler tractors.', 'You’ll curdle the milk!',
  'Some of us are carrying a trifle!', 'Steady! I’m on new hips.', 'Not so fast past the flower show!',
  'My petunias felt that.', 'Do you have a note from your mother?', 'That’s a lot of engine for a Tuesday.',
  'I’m telling the lollipop lady.', 'There are moles under there, you know.', 'Please! The bunting is fragile.',
  'Were you chased by a committee?', 'Very dramatic. No.', 'Oh, smashing. Literally nearly.',
  'I can hear you being irresponsible.', 'The bench has feelings. Probably.', 'One of those, are you?',
  'I’m going to frown about this all week.', 'You’ve blown my raffle tickets about!', 'That’s not how the bus does it.',
  'Mind my knees, they’re vintage.', 'Slow! Ducks! Well, one duck!', 'I shall need a sit down now.',
  'Is there a fire at the garden centre?', 'You’ve ruffled Mrs Tubb.', 'Lawks! And I don’t even say lawks.',
  'Twice round, is it? Show off.', 'I’ve got your number plate. Most of it. The 7.', 'Kindly go more sluggishly!',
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
  ['My sourdough died.', 'I had it two years.', 'There’s a small service Friday. Bring butter.'],
  ['I’ve joined a book club.', 'We haven’t read anything.', 'It’s mainly about Sheila.'],
  ['The hanging baskets are in.', 'Mine’s lower than next door’s.', 'I’ve complained to the bracket man.'],
  ['I saw a fox in a bin.', 'Bold as you like.', 'Or Desmond. It was dusk.'],
  ['How’s your hip?', 'Which one?', 'The interesting one. Sit down.'],
  ['The fête needs a tombola.', 'I’ve donated some bath salts.', 'I won them there. It’s my ninth year.'],
  ['We’ve got a new neighbour.', 'Very quiet. Keeps to himself.', 'I’m furious. Nothing to report.'],
  ['I’ve taken up bell ringing.', 'I’m not allowed near the bells yet.', 'I practise on the neighbours’.'],
  ['My car failed its test.', 'Something about the floor.', 'There isn’t one. I’d wondered.'],
  ['Did you vote on the bench?', 'I voted for both.', 'Now I’m on the bench committee. Both of them.'],
  ['I’m writing my memoirs.', 'Chapter one is about parking.', 'So are two to nine.'],
  ['The library’s fined me.', 'Forty-one pence.', 'I’m taking it to Strasbourg.'],
  ['Cup of tea?', 'I’ve had seven.', 'Go on then. I’m not using my sleep.'],
  ['The choir sang at the hospital.', 'It was very moving.', 'Several patients moved.'],
  ['I’ve been metal detecting.', 'Found something very old.', 'My own wedding ring. Don’t mention it.'],
  ['We’re downsizing.', 'From a house to a house.', 'A smaller one. Same amount of jigsaws.'],
  ['Geoffrey’s retired.', 'He’s home all day now.', 'I’ve started going to anything. Anything.'],
  ['There’s a man selling honey.', 'On an honesty box.', 'I’ve never been so tested.'],
  ['My hedge won a mention.', 'Only a mention.', 'But they spelled it right, mostly.'],
  ['Have you got the time?', 'I’ve got all of it.', 'Would you like to hear about my knee?'],
  ['The vicar’s sermon was short.', 'Eight minutes.', 'We thought she was ill.'],
  ['I put the wrong bin out.', 'Everyone saw.', 'We’re thinking of moving.'],
  ['My daughter lives in London.', 'She eats breakfast standing up.', 'I blame the government. Or the flats.'],
  ['I’ve ordered a garden gnome.', 'Just the one.', 'Mustn’t look like we’re showing off.'],
  ['The goose got into the church.', 'Right up the aisle.', 'Further than my Sandra ever got.'],
  ['Do you like my new coat?', 'It was a bargain.', 'It’s my old coat. I’ve washed it.'],
  ['I’m in charge of the raffle.', 'Total power.', 'It’s changed me. Ticket?'],
  ['There’s a yoga class on Mondays.', 'I did the one where you lie down.', 'I’ve been doing it since 1998.'],
  ['My tomatoes are early.', 'Don’t tell Clive.', 'He’ll want it minuted and then he’ll want one.'],
  ['The postman’s grown a beard.', 'Without any consultation.', 'Parcels feel different now.'],
  ['I’ve found a lump in my garden.', 'Turned out to be a tortoise.', 'We’ve been feeding a stone since June.'],
  ['Neighbourhood Watch met last night.', 'We watched each other.', 'Nobody came out of it well.'],
  ['I’m learning Spanish.', 'For the holiday.', 'We’re going to Wales. It’s a long game.'],
  ['Somebody’s knitted the postbox a hat.', 'There’s been a complaint.', 'It was me. Mine was better.'],
  ['I had the chimney swept.', 'Lovely man.', 'He’s still up there, I think.'],
  ['We lost the pub quiz.', 'By one point.', 'Capital of Peru. I said Keith.'],
  ['I never have the radio on.', 'Except all day.', 'For the traffic. There’s a tractor.'],
  ['My husband makes model trains.', 'The whole loft.', 'I’ve not seen the Christmas decorations since 2009.'],
  ['I’m on a diet.', 'Nothing after six.', 'Except things that are already open.'],
  ['The fair’s coming.', 'I shall disapprove.', 'From the dodgems, mostly.'],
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
  ['Sorry. After you. No, after you.', 'Sorry! I’ll go round. Sorry.', 'Don’t mind me. Nobody does.', 'Sorry. I’m a bit in your way. Or you’re in mine.'],
  ['I was here first.', 'I’ve got all day. I’m retired.', 'I shall simply stand here. Pointedly.', 'This is obstruction. I looked it up.'],
  ['Where are you off to, then?', 'Waiting for someone, are we?', 'Ooh. What’s going on here?', 'Are you waiting for Sandra too?'],
  ['Shift. I’ve got a casserole on.', 'Coming through!', 'Budge up, lamppost.', 'Move, or I start singing.'],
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
  ['I’m sure you didn’t mean that!', 'Sorry! Sorry! I’m leaving!', 'Not the cardigan! I’m off!', 'Oh! I’ve only got biscuits!'],
  ['I’m ringing someone. Right now.', 'That’s it. I’m reporting you.', 'Hello, police? It’s a BAT.', 'This will be in my statement.'],
  ['Ooh! Somebody fetch somebody!', 'Did everyone see that? HELP!', 'Help! And bring a camera!', 'Is this for the television?'],
  ['Right. RIGHT. Hold my quiche.', 'You’ve picked the wrong pensioner!', 'I did judo. In 1974. Come here.', 'Come on then! I’ve had a sherry!'],
];
const WITNESS = [
  ['Somebody do something! Not me!', 'I didn’t see anything! I did.', 'Oh dear. Oh dear oh dear.', 'Stop it! Please! If convenient!'],
  ['I saw that! I’m a witness!', 'Nine nine nine? It’s happening.', 'I’ve got your description!', 'That is not allowed here!'],
  ['Desmond! Come and look!', 'Help! Also, what did they do?', 'I’m getting all of this.', 'I can’t look. I’m looking.'],
  ['Oi! Leave Brenda alone!', 'Two can play at that!', 'Right. Sleeves up.', 'Pick on somebody my size!'],
];
const HELPED = ['Ten out of ten fuss. Thank you.', 'Where am I? Is it bin day?', 'I’m fine. Don’t tell my sister.', 'Was that the goose?'];

/** Indexed by the set numbers in chatter.js. */
export const LINES = {
  1: { list: PASSING }, 2: { list: CHATS }, 3: { list: DOGGY }, 4: { list: EXCUSES },
  5: { list: BLOCKED, grouped: true }, 6: { list: PROVOKED, grouped: true }, 7: { list: GOOSE }, 8: { list: SPLASHED }, 9: { list: REMARKS },
  10: { list: ATTACKED, grouped: true }, 11: { list: WITNESS, grouped: true }, 12: { list: HELPED },
};
