import type { MachineId, DriverId } from './data.ts';

export type Face = 'iris' | 'okonjo' | 'ambrose' | 'bertha' | 'fish' | 'murmur' | 'truffle';
export const NAMES: Record<Face, string> = { iris: 'IRIS', okonjo: 'Dr. Okonjo', ambrose: 'Old Ambrose', bertha: 'Bertha', fish: 'The Old Fish', murmur: 'Murmur', truffle: 'Old Truffle' };

/** One line on the radio. Each key is said once per save. */
export const RADIO: Record<string, string> = {
  wake: 'Good morning. We crashed six days ago and there is power for forty more. Please dig.',
  wake2: 'Your machine says 42 on the door. That is a serial number. Do not read into it.',
  first: 'That is ore. I would like all of it, please.',
  z1: 'Blue Shafts. The ice is older here. If you see a web, knock first.',
  hum: 'I am picking up humming at 650 metres. Machines do not hum. Off-key, I mean.',
  gate: 'That orange layer is Dead Air. It eats oxygen, and your drill refuses to touch it. Build a Rebreather at the ship first.',
  gateIn: 'The Rebreather is holding. Six more metres. Do not sneeze.',
  z2: 'The Brine Dark. That is salt water, and it is not empty. If something likes your lamp, press F. In the dark they swim right past you.',
  tallow: 'There is an old dome close by. Camp Tallow. The people who lived there left in good order. They even washed up.',
  sea: 'Something large just swam past below you. It is not on any of my lists. I have added a list.',
  signal: 'I am hearing a voice from further down. It sounds like yours. That will be an echo.',
  full: 'Cargo is full. Come up and sell, or leave it for the next you. I mean, for next time.',
  noPower: 'The battery is empty. You can still walk. Press H and I will send the rescue rope, but the cargo stays.',
  noAir: 'No oxygen left. You have fifteen seconds. Water ice will help. Press R.',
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
  witch: 'New driver: The Witch. Mushrooms last twice as long.',
  explorer: 'There was a hat in that pod. New driver: The Explorer. Change in the garage.',
  weaver: 'New driver: The Weaver. Shaft spiders will leave you alone.',
  diver: 'An old locker, and a good suit in it. New driver: The Diver.',
};

export const THE_END = 'A painted wall, straight across the planet. White, a little scratched, and the letters are in your own language: DECK 5. '
  + 'Behind it something large is humming, and somebody is walking down a corridor. That is where the next chapter starts. '
  + 'There is still plenty to dig above this line.';
