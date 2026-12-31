import type { DriverId, Ending, MachineId } from './data.ts';

export type Face = 'iris' | 'okonjo' | 'ambrose' | 'bertha' | 'fish' | 'murmur' | 'truffle' | 'kest' | 'tansy' | 'conductor' | 'bee' | 'arch' | 'copy' | 'aster' | 'slime' | 'librarian' | 'first' | 'blank';
export const NAMES: Record<Face, string> = { iris: 'IRIS', okonjo: 'Dr. Okonjo', ambrose: 'Old Ambrose', bertha: 'Bertha', fish: 'The Old Fish', murmur: 'Murmur', truffle: 'Old Truffle', kest: 'Warden Kest', tansy: 'Tansy', conductor: 'The Conductor', bee: 'Accountant Two', arch: 'The Archsorcerer', copy: 'Copy 17', aster: 'Pilot Aster', slime: 'A lava slime', librarian: 'The Librarian', first: 'The signal', blank: 'A Blank' };

/** One line on the radio. Each key is said once per save. */
export const RADIO: Record<string, string> = {
  wake: 'Good morning. We crashed six days ago and there is power for forty more. Please dig.',
  wake2: 'Your machine says 42 on the door. That is a serial number. Do not read into it.',
  first: 'That is ore. I would like all of it, please.',
  z1: 'Blue Shafts. The ice is older here. If you see a web, knock first.',
  hum: 'I am picking up humming at 650 metres. Machines do not hum. Off-key, I mean.',
  gate: 'That orange layer is Dead Air. It eats oxygen, and your drill refuses to touch it. Build a Rebreather at the ship first.',
  gateIn: 'The Rebreather is holding. Six more metres. Do not sneeze.',
  z2: 'The Brine Dark. That is salt water, and it is not empty. If something likes your lamp, [[press {KeyF}|switch it off]]. In the dark they swim right past you.',
  tallow: 'There is an old dome close by. Camp Tallow. The people who lived there left in good order. They even washed up.',
  sea: 'Something large just swam past below you. It is not on any of my lists. I have added a list.',
  signal: 'I am hearing a voice from further down. It sounds like yours. That will be an echo.',
  full: 'Cargo is full. Come up and sell, or leave it for the next you. I mean, for next time.',
  noPower: 'The battery is empty. You can still walk. [[Press {KeyH}|Tap the hook]] and I will send the rescue rope, but the cargo stays.',
  noAir: 'No oxygen left. You have fifteen seconds. Water ice will help. [[Press {KeyR}|Tap the snowflake]].',
  half: 'Half of your air is gone. This is a good moment to think about home.',
  hard: 'That rock is too hard for this drill. There is a better one in the shop.',
  crush: 'Stop there. That grey layer is the Crush. It would fold you like a letter. The workshop can build a Ribbed hull for it.',
  crushIn: 'The ribs are holding. The rock is leaning on you and it seems to enjoy it. Look for pressed gems.',
  fishFirst: 'The rock will not open. I think it is waiting for you to finish with the fish. Rocks are like that here.',
  oldfish: 'That was the floor. That is the fish. It likes your lamp, so stand on the shore and let it jump. When it lies there, hit it.',
  stuck: 'Now! It is stuck! And it just coughed up a battery. I have charged yours with it.',
  hard3: 'This purple ground is too much for your drill. Drill 3 will do it.',
  z3: 'The Bloom. Air pressure is fine, temperature is fine, and everything is singing. I do not have a page for this.',
  vent: 'Those vents blow warm air. You can ride them up for free. Hold down if you would rather not.',
  grow: 'The tunnel behind you is growing shut. It is soft. Push against it and it gives way, even above you.',
  hedge: 'Somebody small just wrapped you in a hedge. Hit them while they wave their arms and nothing happens.',
  radioVoice: 'Something nearby is repeating our radio calls. With better pronunciation than mine.',
  cap: 'You are inside one single mushroom. It has weather. Some of what grows here can be eaten. Look in your inventory.',
  geiger: 'My counter clicked. It has never clicked before. I had to look up what it is for.',
  deck: 'Stop drilling. That is paint. Under the paint there is steel, and on the steel there is a number.',
  lining: 'My counter does not like that wall. Hot rock behind the paint. The workshop can make a Lead lining. The Bloom has lead, in grey lumps.',
  hard4: 'This is hull steel. Drill 4 can do it. Drill 3 can only annoy it.',
  z4: 'You are inside something. Corridors. Lamps. A window with nothing behind it. I am going to be quiet for a moment and think.',
  dose: 'You are standing next to hot rock. Do not stay for lunch.',
  liftUp: 'The lifts have no power, and they still work. Hold up to rise, down to sink. Do not ask me how. I asked. It is spells.',
  rails: 'There are rails near 2,500 metres. I would say nothing has run on them for 300 years, but they are warm.',
  horn: 'Was that a horn?',
  hive: 'Bees. A whole deck of them, with a reception desk. Please do not hit anybody. They keep records.',
  lostBee: 'That bee has a badge. It works at the Honey Works, around 2,700 metres. I think it would like a lift home.',
  boron: 'This door is hotter than the lead can take. A Boron hull would do it. The violet crystals and the green salt are both in Hull Nine.',
  hard5: 'Scorched steel. Drill 5 goes through it. Drill 4 makes a nice sound.',
  z5: 'The Red Decks. A hundred and eighty degrees, a strong smell of soup, and a bell. The cooler is on, and it is not happy.',
  lava: 'That is lava. It is exactly as bad as it looks. Out, out, out.',
  frozen: 'It is minus twenty in here, inside a furnace. That is a thunderstorm, and it has stopped. Please take the lightning gently.',
  storm4: 'The lightning is humming. You have taken a lot of it. There are six bolts, and I think it is counting.',
  stormOn: 'It remembered. The storm has started again. Watch for the bright spots on the floor and do not stand on them.',
  lineB: 'Rails again, at 3,400 metres. Line B. The train charges you while you ride. Somebody has swept the platform.',
  archFirst: 'The way down is locked, with a spell and a padlock. The key belongs to whoever rings that bell.',
  glass: 'Below this the rock turns to glass, and the glass is full of pictures. One of them is of my own keyboard, from the front.',
  tungsten: 'It glows, and boron is not enough this time. A Tungsten shell would be. Tungsten and cobalt are both in the Red Decks.',
  hard6: 'This glass is older than the ship. Drill 6 can cut it. Please cut gently. It is full of people.',
  z6: 'The Memory Stacks. A library. The books are loose, and something large is tidying up. I would whisper, if I had a whisper.',
  pane: 'The thin shelves only hold you for a moment. They are meant for poetry.',
  book: 'You have a book on the roof. They like your lamp. The golems want them back, so just drive up to one.',
  filed: 'It bowed. I have never been bowed at. It was probably for you.',
  lineC: 'Line C, at 4,300 metres. The timetable is in Latin and it is still on time.',
  sig1: 'Hello. You can hear me properly now, I think. I am sorry about the noise. It was me. I am you. I was the first.',
  sig2: 'I did not call you here to blame you. I called because I had to choose alone, and I do not think I chose well.',
  sig3: 'It is not far now. It is cold, and then it is not. Bring somebody, if you have somebody.',
  frost: 'It is a hundred and fifty below on the other side of that wall. The heater will not do it. And there is light behind it. Daylight.',
  heated: 'A hundred and fifty below, and it is leaning on the wall. You need a Heated hull. Firesalt and felt moss, both from the Red Decks.',
  z7: 'I do not have a word for this. There is a sky. There is a SKY. I am going to need you to describe the clouds.',
  sig4: 'Ambrose and I planted all this. It took eleven years. He wanted tulips. I wanted somewhere to look up.',
  sig5: 'I am on the big island near the bottom. I will be the one who looks like you. Please do not be polite. Be honest.',
  bottom: 'That is the engine casing. It is the bottom of everything. Three hundred years of digging, and here is a floor.',
  coins: 'There were seven old coins under the mattress. They are worth nothing, except that there is a well beside the ship, and it is a very deep well. It takes 42.',
  bell: 'I can hear a bell from below. It is noon, apparently. It is noon every nine minutes.',
  flower: 'Ambrose says his hat will tell you about each trip. I checked. It is a hat.',
};

export const PRINTED = [
  'Welcome back. I mean, welcome. The number on the door is new. Everything else is as you left it.',
  'Good morning again. For the first time. Your digger is still down there, with your cargo in it.',
  'There you are. You look well. You always look exactly this well.',
  'I changed the number on the door while you were out. Please do not count.',
];

export const OKONJO = [
  { at: 0, text: 'Do not lick the samples. That is a rule now.' },
  { at: 60, text: 'This snow is not from the sky. It grew. I have asked it how, and I am waiting.' },
  { at: 200, text: 'Those webs have rooms in them. One has a tiny doormat. I would wipe your tracks.' },
  { at: 620, text: 'A spider the size of a van, and she likes frozen bugs. Bring her three before you bring her a drill.' },
  { at: 640, text: 'You met a gardener. Under 650 metres of ice. I am going to sit down for a moment.' },
  { at: 710, text: 'A salt sea, with no wind and small waves. Something is making the waves.' },
  { at: 1420, text: 'Mushrooms as tall as houses, and small people in hoods who study them. We should compare notes. They threw something at your drill? Then later.' },
  { at: 1850, text: 'One mushroom with weather inside. If it is asleep, feed it something sweet. Biogel, I think. Five should do.' },
  { at: 2300, text: 'So the sorcerers live in a spaceship and think the lifts are magic. I explained lifts to one on the radio. They wrote it down as a poem.' },
  { at: 2700, text: 'I analysed the honey. It is honey. I analysed it again, with toast.' },
  { at: 3040, text: 'I asked for a lava slime in a jar. The jar is gone. The table is gone. The slime is very pleased with itself.' },
  { at: 3480, text: 'You found somebody down there with your face and a kettle. I have questions. Mostly about the kettle.' },
  { at: 4000, text: 'A golem brought back my library card. I never had a library card. It has my signature and a photograph of me laughing. I am keeping it.' },
  { at: 4500, text: 'I looked at a splinter of the glass under the microscope. There was a small me in it, looking at a splinter of glass. I went for a walk.' },
  { at: 5000, text: 'You say there are clouds. Under the planet. I have closed my notebook. Some things should just be looked at.' },
  { at: 5890, text: 'Whatever you do down there, I will write down that it was well considered. I always do.' },
  { at: 4790, text: 'Daylight. Under 4,800 metres of planet. I have packed a hat. For you. I am not going down there.' },
  { at: 3890, text: 'Glass that remembers. If it shows you something with me in it, I was not singing. That was the microscope.' },
  { at: 2990, text: 'Forty-one diggers, all with your seat position. I checked your file. It has one page, and the page is new.' },
  { at: 2190, text: 'Paint. In our colour. With a deck number, in our handwriting. I am going to need the big notebook.' },
  { at: 1300, text: 'I compared the voice in the signal with your voice. I would like to run it again before I say anything.' },
];

export const AMBROSE = {
  first: ['You are early. Or late. I stopped checking.', 'Mind the tulips. That one bites, but only on Tuesdays.', 'Sit. The tea is hot, and it is mostly air. You can use some.'],
  idle: [
    'I planted a spoon once. We do not talk about the spoon.',
    'Deeper? In those boots?',
    'The gnomes help. Or at least they are here.',
    'There was a sky down there once. I will tell you when you are older. Older than you usually get.',
  ],
};

export const BERTHA = {
  first: 'Eight feet on the doorstep, and you bring a DRILL. Did nobody knock where you come from?',
  friend: 'Three bugs, still frozen. You have manners after all. The small ones made you something. Legs. Everybody needs legs.',
  beaten: 'Enough! Enough. I am sitting down. You fight like somebody with a schedule. Take the legs. The small ones insist.',
  silk: 'Ten bugs. That is a proper dinner. Here is a dress. It never tears, and my family will know you by it.',
  idle: 'Wipe your tracks. And tell the small ones to come home before dark. It is always dark. They know what I mean.',
};

export const FISH_BEATEN = 'It looked at you for a while. Then it coughed up a safe with 1,500 credits and an umbrella, drank the whole lake, and left through the floor. The voice in the signal is saying words now. It says: come down.';

export const MURMUR = {
  first: ['Good morning. We crashed six days ago and there is power for forty more. Please dig.', 'Ahem. That was not mine. I learned it from the box in your cabin. I am a mushroom. I think. It has not come up.', 'I have many sentences and few words. Bring me a thing, and tell me what it is called. I will keep the thing.'],
  idle: ['You are warm. Stay. That was a joke. Was it?', 'Somebody with your voice came by, long ago. They were kind. They cried a little. Are you still sad?', 'The small ones in hoods write down everything I say. Yesterday I said nothing, and they wrote that down too.'],
  rest: 'I like you. You can breathe here now. I have moved some air around. It was in the way.',
  root: 'I have grown a root up to your ship. It is quick and only a little damp. Use it when you like.',
  all: 'Ten words! Now I can say: the cobalt is under the biogel. It is not true, but I can say it. Take this hat. A witch left it, and she was much too loud.',
};

export const OTHER = 'A digger, just like yours. The number on the door is 39. The seat is set to your height. There is a sandwich box on it, and it is your sandwich box. It is empty and washed.';

export const TANSY = {
  first: 'You drove THROUGH THE WALL. With a spell on the front of your cart that eats steel! I am Tansy. I am a sorcerer, second class. Teach me a word of it. Please.',
  words: [
    { word: 'Gasket', reply: 'Gasket. GASKET. Oh, that is a strong one. The kettle just apologised to me.' },
    { word: 'Torque', reply: 'Torque! My hat is spinning. Is it supposed to spin? I like it.' },
    { word: 'Warranty', reply: 'Warranty... Everything in the room went very quiet. I will only use that one in an emergency.' },
  ],
  done: 'Three words! That makes you my teacher and me your apprentice, or the other way round. Take my spare hood. And I can put spells on your weapons, if you pay for the candles.',
  idle: ['My grandmother said the lifts were once moved by something called "maintenance". A powerful being, I think.', 'The others throw fire. It is always the same arc. They only learned the one page.', 'We found a book called Emergency Procedures. It is the holiest book we have. Step one is: remain calm.'],
};

export const KEST = {
  first: 'Badge, please. No badge? Finally, somebody new. Do you know how long it has been? Do not answer. I am not cleared for that.',
  again: ['Number %. That is not the number you had last time. I have to make a new badge. I love making badges.', 'The sorcerers bring me soup on Fridays. I do not know which day is Friday. They do not either. We agree on it.', 'What is behind the door? I guard it. I do not look at it. That would be a different job.'],
  book: 'There is a visitor book on his table. Your signature is in it eleven times. The last one says: do not go to 2,800.',
};

export const CONDUCTOR = {
  ticket: 'Good evening. Ticket, please. No ticket? Then that will be 500 credits, once, for all time. We have never had a passenger, so I made up the price.',
  aboard: 'All aboard. That is you. I have never missed a stop. Nobody has ever got off at one, either. Where to?',
};

export const LIBRARIAN = {
  first: 'Shhh. ... Thank you. You may talk now. I am the Librarian. I put things in order. I have been doing it for 300 years, and yesterday I finished the letter A.',
  idle: ['Memories are filed by how warm they are. It is not a good system, but it is an honest one.', 'The small golems throw books. They are young. Nine hundred years, perhaps.', 'Somebody comes here in every one of your numbers. They all stop at the same shelf. It is at 4,400. I dust it.'],
  books: 'Three books, returned. Let me see. "How to Drive a Digger", "Tulips for Beginners", "Forty Days". You are 300 years late. The fine is... no. There is no fine. Please take this instead. It grew behind the encyclopedias.',
  skill: 'There. You knew this once. It is a pleasure to give a thing back to the person who lost it.',
  all: 'That was the last of what I had of you. You are quite complete now. More than most.',
};

/** Scenes in the glass, from the top of the Stacks to the bottom. */
export const MEMORIES = [
  { name: 'A kitchen', text: 'Eleven people around a table for six. Somebody has made pancakes in the shape of the ship. The captain eats the engine first.' },
  { name: 'A snowball', text: 'The first morning after landing. A child throws a snowball at a robot arm. The robot arm thinks about it, and throws one back.' },
  { name: 'A long corridor', text: 'Nine hundred beds with glass lids. People are saying goodnight to each other. "Six days," says a voice you know. It is IRIS, and she sounds very young.' },
  { name: 'Two gardeners', text: 'Ambrose, with brown hair. Next to him somebody in your boots, laughing, with a tulip bulb in each hand. "Here?" "No. Lower. Much lower."' },
  { name: 'A yellow digger', text: 'It is brand new. Somebody is painting a number on the door with a very small brush. It says 1. They step back to look, and they are proud of it.' },
  { name: 'A purple light', text: 'The Bloom, when it was small. It was the size of a dinner plate, and it was singing. It was singing because it was getting too warm.' },
  { name: 'An argument', text: 'IRIS and the one in the digger. "Nine hundred people," says IRIS. "And one of those," says the other, and points at the wall. The wall hums a little. Nobody wins.' },
  { name: 'A printer', text: 'A door behind a wall. A light goes on. Somebody opens their eyes, says "Good morning", and then: "Oh. No. What did I do?" IRIS says: "Nothing yet."' },
  { name: 'An empty chair', text: 'One seat, one switch, under a painted blue sky. Somebody has left a sandwich box on it, so the next one will know that they are in the right place.' },
  { name: 'A window', text: 'You, looking into the glass, right now. The one inside waves first.' },
];

export const FIRST_MEMORY = [
  'The oldest glass there is. Somebody is standing in it, in a white digger, at the bottom of the world. They are you. They are crying a little, and one hand is on a switch.',
  'The engine is running, and it is warm, and everything that sings in the rock is dying of it. If the engine stops, nine hundred people stay asleep. If it runs, the Bloom is gone. There is nobody to ask.',
  'Ambrose is standing behind them. He does not say anything. The hand moves. All the lights go out, and it gets very quiet, and a little later something small begins to sing again.',
  'Then the one in the glass picks up a microphone. "If anybody ever finds this," they say, "please come down. I would like to know what you would have done."',
];

export const BENCH = 'You sit next to Ambrose. For a while nobody says anything. "I saw it, you know," he says. "The switch. I never told anyone. I thought, if I plant enough things, it will come out even." He pours you some tea. "Did it?"';

export const COPY17 = {
  first: 'Oh. A new one. What number are they up to? %? They are getting quicker. Sit down. I am seventeen. I stopped here, and I kept the kettle.',
  idle: ['I got further than you, once. That is why I stopped.', 'She says forty days. She said forty days to me too. That was a long time ago.', 'The one who started it is still down there. At the bottom, under the sky. I could not look them in the face. It is my face.'],
  ask: 'I have not tasted anything but steam for ninety years. If you ever find something sweet, think of me.',
  treat: 'Is that... oh. Oh, that is good. All right. There is a plasma lance in my old digger, and I told your ship to sell it to you for half. And listen: further down, in the glass, there is a memory of the first day. Look at it. Somebody should.',
};

export const REACTOR_TEXT = {
  slimes: 'The Quiet Reactor. It has not hummed in 300 years. There are slimes sleeping in it, because it is still a little warm. They have to leave first.',
  rods: 'It is empty now. With 4 control rods (% on board) it would run again: free charge everywhere in the Red Decks, and lifts between all your bases.',
  on: 'It hums. In tune, with the signal. The lifts are awake. I can feel every floor. That is a strange sentence for a computer.',
};

export const ASTER = {
  first: 'HELLO! Sorry. I shout. I ejected eighty years ago, and I am still falling. One centimetre an hour. I have had time to think about my landing.',
  net: 'If somebody hung a net of superconductor under me, five pieces would do, I would just stop. I would like to stop. Then I could fly things for you!',
  done: 'I STOPPED! Oh, the ground. Hello, ground. Right. Once per trip, tell me from your inventory, and I fly everything you carry up to the ship. I never drop anything. Except me.',
};

export const ARCH = {
  first: 'WHO rings back at my bell? I ring it at noon, so the furnace does not feel alone. It has been noon for three hundred years. And you come through my DOOR. With a DRILL.',
  again: 'You again. The furnace asked about you. I told it you were rude.',
  beaten: 'Stop. Stop! I am out of hats. ... You pulled the rods, and it did not go out. It is still warm. I thought it needed me. I have not slept since my grandfather. Take the cart. Take the padlock key. If you go down there, tell the one at the switch that we kept the lights on.',
};

export const KEST_BADGES = 'Three badges! Commander, Second Commander, and Toast. That makes you... let me see... my superior. I have waited so long to be told to leave. The door? It is a broom cupboard. I looked, once. I will come and guard your apartment instead. I bring soup.';

export const BEES = {
  first: 'Four hundred and six, four hundred and seven, four hundred and... oh. A visitor. I am Accountant Two. Accountant One is on holiday. Since the crash. One, two, three...',
  idle: 'We are six workers short. They went out for flowers and turned left. If you find them, bring them home. And we pay triple for frozen bugs and seed cores. Do not ask what for.',
  back: 'They are back! All six! The numbers are correct! I have to sit down. I have to count sitting down. Take this. The floor will not stick to you any more, and your cart may call itself one of us.',
  shut: 'The Honey Works is closed. You know why. Come back in % trips, and bring a better mood.',
};

export const GRAVES = 'Forty-one diggers, neatly parked, in order. All empty. All with the seat set to your height. Number 1 is white and very old. Behind number 41 there is a free space, with a 42 painted on the floor.';
export const TRUTH = [
  'You went to 2,800. I was going to tell you. I have been going to tell you for some time.',
  'There is a printer behind my wall. When you stop answering, I print the next you. Same hands, same memories up to the first morning, same sandwich. You are number %.',
  'And it has not been six days. It has been longer. I say forty days because the ones who knew the real number stopped digging. I am sorry. Everything in the shop is ten percent off. I know that is not the same thing.',
];

/** Found in Hull Nine, in this order. */
export const LOGS = [
  'Day 1. We have landed. Hard, but in one piece, mostly. The captain says six days until we fly again.',
  'Day 6. The captain says forty days.',
  'Day 9. Somebody labelled the kettle "biohazard". It is only Marta\'s tea. The label stays.',
  'Day 31. The gardener has planted tulips on deck 2, in the corridor. Nobody has the heart to tell him. They are coming up.',
  'Day 40. The captain says forty days.',
  'Day 112. The children play a game where one is the lift and the others pray to it. It is quite funny.',
  'Day 390. The lift broke. The children fixed it. We did not ask how.',
  'Day 1,204. Marta\'s grandson wears a hood now. He says it helps him talk to the heating.',
  'Year 11. We sent somebody down in the digger to look at the engine. They came back quiet, and asked for a room without windows.',
  'Year 11. They went down again. The heating stopped. All of it, everywhere, at the same moment.',
  'Year 11. The one from the digger recorded a message and put it on repeat. Then they walked back in to the printer room.',
  'Year 60. The hoods have a bell now. They ring it for the furnace, so it does not feel forgotten.',
  'Year 114. A small mushroom on deck 4 said good morning to me. I said good morning back. What else do you do?',
  'Year 201. I am the last one who can read this. The others say it is a spell book. Maybe it is. Good night. Water the beans.',
];

export const TRUFFLE = {
  first: 'Zzz. Five more centuries. Zzz. If that is breakfast, leave it by the stem.',
  treat: 'Mmm. Sweet. You may stay. Something small has grown on your roof. That happens to people I like. I can also throw you home, if you ask nicely.',
  beaten: 'Fine. FINE. I am awake. Nobody has woken me since the ceiling was a sky. Here, take my heart. I have three, and that one snores.',
  idle: 'Zzz. Mind the ceiling. It is also me.',
};

export const UNLOCK: Record<MachineId | DriverId, string> = {
  digger: '', miner: '',
  spider: 'New machine: Spider Legs. Change it in the garage at the ship.',
  cap: 'New machine: Toadstool. It heals one hit per trip. Change it in the garage at the ship.',
  island: 'New machine: Small Island. It was tied to the tree with a very long rope.',
  star: 'New machine: The Night Sky. Somebody left the keys in it.',
  stardust: 'New driver: Stardust.',
  crystal: 'New machine: The Geode. It hums when it is near something good.',
  golem: 'New driver: The Golem. One more hit, and very good manners.',
  hat: 'New machine: The Wizard\'s Cart. It floats, and lava leaves it alone.',
  bee: 'New machine: The Bumble. It nearly flies.',
  mage: 'New driver: The Apprentice. Weapons use less power.',
  witch: 'New driver: The Witch. Mushrooms last twice as long.',
  explorer: 'There was a hat in that pod. New driver: The Explorer. Change in the garage.',
  weaver: 'New driver: The Weaver. Shaft spiders will leave you alone.',
  diver: 'An old locker, and a good suit in it. New driver: The Diver.',
};

export const DECK_5 = 'A painted wall, straight across the planet. White, a little scratched, and the letters are in your own language: DECK 5. '
  + 'My counter is clicking. You will need lead in the hull to go through, and a drill for steel. Somebody is walking up and down behind it.';

export const FURNACE_DOOR = 'A hot steel door, and a bell behind it. The sorcerers call it the furnace. The plan of the ship calls it the furnace too. It is the first thing we have all agreed on. '
  + 'It is very red down there, and very hot, and something is ringing for lunch. Lead will not be enough. The workshop is thinking about boron.';

export const INTO_GLASS = 'The rock ends here. Below it there is glass, all the way down, and there are pictures in the glass. A kitchen. A birthday. Somebody in a yellow digger, laughing. '
  + 'A book flies past on the other side, and then another one, and something very large and polite is trying to put them in order. It is hot rock first, though. The workshop has an idea about tungsten.';

export const FROST_WALL = 'A wall of frost, and the drill will not even touch it. Your breath stops in the air and stays there. '
  + 'But there is light on the other side. It is not a lamp. It is blue, and it moves, like a sky with clouds in it. Somebody has planted a tree there, and it has leaves. '
  + 'The workshop says: firesalt and felt moss. It also says: bring a hat.';

/** With Ambrose on the roof, and when he gets off. */
export const ROOF = {
  ask: 'Down there? With you? I have not been down since the lights went out. ... Hold my watering can. No, wait, I will hold it.',
  ride: 'Ambrose is on the roof. He is telling the rock what it used to be.',
  tree: 'The rope is still tied. There is a small island on the end of it, bobbing. A sign on the trunk says: A. + 1, year 11.',
  home: 'He gets down very slowly. He puts his hand on the bark. "You grew," he says. For a while he only looks up. Then he says: "This will do. This will do very well. Go on, I will put the kettle on."',
  there: 'Look at that. Real clouds. I only ever sowed the one.',
};

export const ONE = {
  first: 'Hello. I would know those boots anywhere. I have waited 300 years for somebody to disagree with me, or to agree. I am not sure which I am more afraid of. Did you come to talk, or did you come to win?',
  again: 'You came back. I always do.',
  fight: 'Good. I would not believe me either.',
  beaten: 'Enough. You have been practising. ... So. It is your turn, then. The chair is right below. I will not stop you, and I will not tell you what I hope. That would not be fair on either of us.',
  logs: 'You have read what they wrote. All of them. Marta\'s tea, and the lift, and the children. ... I never read it. I did not dare. Tell me about the tulips on deck 2. Did they come up?',
  helmet: 'Is that my helmet? I threw it off the island the day I switched it off. It has a dent. It has my NAME in it. ... Our name. You keep it. It suits you.',
  friend: 'They came up. Of course they did. ... Thank you. The chair is right below. Whatever you choose, you will not be choosing alone. That was the only part I got wrong.',
  idle: 'I am just going to sit here and look at the sky a bit. Take your time. We have some.',
};

export const CHAIR = 'One seat, one switch, under a blue sky. There is a sandwich box on the seat, washed. The engine underneath is cold, and it has been waiting very politely. What do you do?';

export const ENDING_TEXT: Record<Ending, string[]> = {
  restart: [
    'You put the star seed where the light used to be. It takes a moment to look around. Then it says, in its own way: oh, HERE.',
    'The floor starts to hum. Far above you, nine hundred lids open, one after another, and nine hundred people say "Good morning" and "Is it six days already?"',
    'Vesper turns around, slowly, like somebody getting out of bed. For the first time in 300 years it goes somewhere.',
  ],
  leave: [
    'You take the dark ice, close the box, and leave the switch exactly as it is.',
    'The Halcyon was never very broken. She only needed one good push. She goes up through the snow with nine hundred people asleep on board, and IRIS reading them the numbers, bigger and bigger ones.',
    'Behind you Vesper gets small. It stays cold, and dark, and full of singing. Nobody will ever know, and it will be fine.',
  ],
  last: [
    'You do not touch the switch. You go and find the plug of the printer.',
    'It turns out it used a great deal of power, being sure that there would always be another you. It is enough for nine hundred people, and a stove, and lights along the corridor.',
    'They wake up, and look at the snow, and somebody throws the first snowball. The number on your door stays the same. After a while you take it off.',
  ],
  home: [
    'You sit down in the empty chair. It is exactly the right height.',
    'Somebody deals you in. Somebody else is winning, and is unbearable about it. The soup is ready. It is snowing outside, very slowly, upwards.',
    '"What number are you?" asks somebody, and somebody else says: "Leave it. They are home."',
  ],
};

/** What happened to everybody. Each line is only shown if you met them. */
export const AFTER: Record<Ending, Record<string, string>> = {
  restart: {
    ambrose: 'Ambrose is under his tree. He has planted a second one, in case somebody wants to sit opposite.',
    bloom: 'The seed core at Camp Tallow opened in time. The Bloom lives there now, in the shade, and is learning about beans.',
    nobloom: 'The rock has stopped singing. Sometimes, in the lift, somebody hums a little and cannot say where they know it from.',
    murmur: 'Murmur has a radio programme. It is on at six. It knows four hundred words and uses all of them.',
    arch: 'The Archsorcerer is awake again, and has been told that it is noon. He cried. Then he asked for a bigger bell.',
    kest: 'Warden Kest checks badges at the new door. There is a queue. It is the best day of his life.',
    copy: 'Copy 17 met Marta\'s great-great-grandchildren. They had brought a cake. It was very sweet.',
  },
  leave: {
    ambrose: 'Ambrose stayed. You can see his tree from up there, if you know where to look, and if you are being sentimental.',
    bloom: 'The Bloom is as big as a city now. It has a word for you. It is a warm one.',
    murmur: 'Murmur kept the radio. Every now and then it reaches you, very faintly: "You are warm. Stay. That was a joke."',
    arch: 'The Archsorcerer still rings the bell at noon. Down there, somebody has started ringing back.',
    kest: 'Warden Kest guards an apartment with nobody in it. The sorcerers bring him soup. He says it has never been safer.',
    copy: 'Copy 17 waved. Then they went down to the last island, and the two of them put the kettle on.',
  },
  last: {
    ambrose: 'Ambrose gives gardening lessons on Tuesdays. People bring their own spoons.',
    bloom: 'The children go down to listen to the Bloom on Sundays. It has started taking requests.',
    murmur: 'Murmur was elected to the council. It ran on a promise of more air.',
    arch: 'The Archsorcerer teaches physics. The hat is back. It is a little shorter.',
    kest: 'Warden Kest made nine hundred badges in one night. Yours says "Me".',
    copy: 'Copy 17 lives next door. You borrow each other\'s boots, because it makes no difference.',
  },
  home: {
    ambrose: 'Ambrose comes by on Thursdays. He always knows the way.',
    bloom: 'If you open the window you can hear the Bloom. Somebody here knows the second voice.',
    murmur: 'There is a very small mushroom on the windowsill. It has asked everybody\'s name.',
    arch: 'Far away, a bell. It is noon. It is always noon, and there is always soup.',
    kest: 'Somebody has written "Badge, please" on the door. Nobody will say who.',
    copy: 'Copy 17 moved in last week. They brought the kettle.',
  },
};
export const OVER = 'That was the last of you, and it was a good one. Number % stays on the door, because nobody wants to take it off. They planted something under it. It is coming up.';

export const MINT = {
  first: 'Tap. Tap tap. Tap. (The Blank holds up a slate: WELCOME. WE MAKE THE MONEY. NOBODY HAS COLLECTED ANY FOR 300 YEARS. IS EVERYTHING ALRIGHT?)',
  gift: 'Tap! (They all stop the presses for you. One of them polishes a new coin for a long time, bites it, although there is no mouth, and puts it in your hand. The slate says: GOOD FOR ONE THING. ANY THING.)',
  idle: 'Tap tap. (The slate says: WE STILL DO NOT KNOW WHAT IT IS FOR. BUT LOOK HOW ROUND IT IS.)',
};

export const CABIN = {
  first: 'A small house, a garden and warm light. Eleven people look up from a card game. They all have your face, at different ages. "Finally," says one. "We kept you a chair." Another one is already ladling soup.',
  idle: 'Shut the door, it is raining upwards again. Cards, soup, or a nap? Or sit down. There is no hurry. That is the whole point of this place.',
  soup: 'Copy 9 makes the soup. The secret is that you eat it. You feel one hit sturdier, for good.',
  cards: 'Copy 23 shows you how to keep a straight face. IRIS will pay you 10% more and never know why.',
  nap: 'Copy 31 teaches you the eleven-minute nap. Once per trip, you will simply wake up again.',
};
