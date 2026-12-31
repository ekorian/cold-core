import type { MachineId, DriverId } from './data.ts';

export type Face = 'iris' | 'okonjo' | 'ambrose' | 'bertha';
export const NAMES: Record<Face, string> = { iris: 'IRIS', okonjo: 'Dr. Okonjo', ambrose: 'Old Ambrose', bertha: 'Bertha' };

/** One line on the radio. Each key is said once per save. */
export const RADIO: Record<string, string> = {
  wake: 'Good morning. We crashed six days ago and there is power for forty more. Please dig.',
  wake2: 'Your machine says 42 on the door. That is a serial number. Do not read into it.',
  first: 'That is ore. I would like all of it, please.',
  z1: 'Blue Shafts. The ice is older here. If you see a web, knock first.',
  hum: 'I am picking up humming at 650 metres. Machines do not hum. Off-key, I mean.',
  gate: 'That orange layer is Dead Air. It eats oxygen, and your drill refuses to touch it. Build a Rebreather at the ship first.',
  gateIn: 'The Rebreather is holding. Six more metres. Do not sneeze.',
  z2: 'The Brine Dark. That is salt water, and it is not empty. Press F if something likes your lamp.',
  tallow: 'There is an old dome close by. Camp Tallow. The people who lived there left in good order. They even washed up.',
  sea: 'Something large just swam past below you. It is not on any of my lists. I have added a list.',
  signal: 'I am hearing a voice from further down. It sounds like yours. That will be an echo.',
  full: 'Cargo is full. Come up and sell, or leave it for the next you. I mean, for next time.',
  noPower: 'The battery is empty. You can still walk. Press H and I will send the rescue rope, but the cargo stays.',
  noAir: 'No oxygen left. You have fifteen seconds. Water ice will help. Press R.',
  half: 'Half of your air is gone. This is a good moment to think about home.',
  hard: 'That rock is too hard for this drill. There is a better one in the shop.',
  crush: 'Stop there. Below this line the pressure would fold you like a letter.',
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

export const UNLOCK: Record<MachineId | DriverId, string> = {
  digger: '', miner: '',
  spider: 'New machine: Spider Legs. Change it in the garage at the ship.',
  explorer: 'There was a hat in that pod. New driver: The Explorer. Change in the garage.',
  weaver: 'New driver: The Weaver. Shaft spiders will leave you alone.',
  diver: 'An old locker, and a good suit in it. New driver: The Diver.',
};

export const THE_END = 'This is the Crush. The rock leans on everything, and MOLE-42 is made of thin metal and optimism. '
  + 'Past it there is a purple light, and somebody singing. That is where the next chapter starts. '
  + 'You can keep digging above this line for as long as you like.';
