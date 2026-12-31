// Every balance number in the game lives in this file.

export const W = 640; // world width in blocks, one block is one metre
export const SALT_END = 1400; // the first three zones end here
export const FISH = 1342; // where the Old Fish breaks the floor
export const WALL = 2200; // the painted wall
export const FURNACE = 3000; // the hot steel door of the Red Decks
export const STACKS = 3900; // here the rock turns to glass
export const SKY = 4800; // a wall of frost, and a blue sky behind it
export const BOTTOM = 5900; // the engine casing, the end of the world
export const H = BOTTOM + 160; // two secret places lie below it
export const TRACK = 2510; // the floor of the Night Train tunnel
export const TRACKS = [TRACK, 3400, 4300]; // lines A, B and C
export const SHIP_X = 322;

export interface Item { name: string; price: number; zones: number[]; rate: number; use: string; eat?: string }

/** `rate` is the share of rock that becomes this ore, in percent. Order must match ITEMS in tools/build_art.py. */
export const ITEMS: Item[] = [
  { name: 'Scrap alloy', price: 6, zones: [0], rate: 3.6, use: 'Bits of your own ship' },
  { name: 'Water ice', price: 8, zones: [0, 1], rate: 1.3, use: 'Melts into 20 seconds of air' },
  { name: 'Nickel', price: 14, zones: [0], rate: 2.4, use: 'Batteries' },
  { name: 'Airstone', price: 12, zones: [0, 1], rate: 0.9, use: 'Holds air. Rebreather' },
  { name: 'Rubber sap', price: 10, zones: [0, 1], rate: 0.4, use: 'Seals. Rebreather' },
  { name: 'Lithium', price: 35, zones: [1], rate: 2.4, use: 'Power cells. Ambrose can plant it' },
  { name: 'Methane ice', price: 28, zones: [1], rate: 1.1, use: 'A flare makes it explode' },
  { name: 'Titanium', price: 55, zones: [1], rate: 1.2, use: 'Hulls and domes' },
  { name: 'Frozen bug', price: 80, zones: [1], rate: 0.5, use: 'Someone down here loves these' },
  { name: 'Spring steel', price: 48, zones: [1, 2], rate: 0.5, use: 'Bends and comes back. Ribbed hull' },
  { name: 'Cork stone', price: 35, zones: [1, 2], rate: 0.4, use: 'Soft stone. Ribbed hull' },
  { name: 'Halite', price: 70, zones: [2], rate: 2.2, use: 'Coolant' },
  { name: 'Cobalt', price: 110, zones: [2], rate: 1.1, use: 'Better cells' },
  { name: 'Lumen gland', price: 140, zones: [2], rate: 0.4, use: 'A light that grows' },
  { name: 'Manganese', price: 95, zones: [2], rate: 1.4, use: 'Tools' },
  { name: 'Breathless pearl', price: 140, zones: [], rate: 0, use: 'Only found inside Dead Air' },
  { name: 'Lead', price: 80, zones: [2], rate: 0.6, use: 'Stops radiation. Lead lining' },
  { name: 'Cargo pod', price: 0, zones: [0], rate: 0.16, use: 'Fell off the ship' },
  { name: 'Biogel', price: 180, zones: [3], rate: 2.2, use: 'Repairs one hit', eat: 'Use' },
  { name: 'Neural coral', price: 240, zones: [3], rate: 1.4, use: 'It remembers where it was' },
  { name: 'Seed core', price: 320, zones: [3], rate: 0.4, use: 'Can be planted at Camp Tallow' },
  { name: 'Osmium', price: 280, zones: [3], rate: 1.2, use: 'Heavy, and proud of it' },
  { name: 'Pressed gem', price: 320, zones: [], rate: 0, use: 'Only found inside the Crush' },
  { name: 'Gill plank', price: 60, zones: [], rate: 3, use: 'Smells of soup' },
  { name: 'Bouncecap', price: 75, zones: [], rate: 1.7, use: 'Stand it on the floor: a jump pad that stays', eat: 'Place' },
  { name: 'Shrinkcap', price: 140, zones: [], rate: 1.1, use: 'Makes the machine tiny for 30 seconds', eat: 'Eat' },
  { name: 'Upcap', price: 160, zones: [], rate: 0.9, use: 'Up becomes down for 15 seconds', eat: 'Eat' },
  { name: 'Blackcap', price: 220, zones: [], rate: 0.8, use: 'Eats all the radiation in you', eat: 'Eat' },
  { name: 'Moonmilk', price: 190, zones: [], rate: 0.8, use: 'Repairs everything, and charges a little', eat: 'Drink' },
  { name: 'Truffle heart', price: 900, zones: [], rate: 0, use: 'The rarest thing in the Great Cap' },
  { name: 'Circuit slab', price: 420, zones: [4], rate: 1.7, use: 'For the lights in Deck 9' },
  { name: 'Access key', price: 0, zones: [4], rate: 0.5, use: 'Opens one sealed cabin' },
  { name: 'Superconductor', price: 560, zones: [4], rate: 1, use: 'Cold, blue and very smug' },
  { name: 'Crew log', price: 90, zones: [4], rate: 0.3, use: 'Somebody wrote this. Ambrose can plant it' },
  { name: 'Boron crystal', price: 380, zones: [4], rate: 0.8, use: 'Soaks up radiation. For the next gate' },
  { name: 'Radium salt', price: 560, zones: [], rate: 0, use: 'Only in hot rock. Glows in the hold' },
  { name: 'Pitchblende', price: 420, zones: [], rate: 0, use: 'Only in hot rock. Heavy and warm' },
  { name: 'Royal jelly', price: 520, zones: [], rate: 1.2, use: 'Repairs everything and fills your air', eat: 'Eat' },
  { name: 'Amber wax', price: 380, zones: [], rate: 1.8, use: 'Repairs two hits on the spot', eat: 'Use' },
  { name: 'Singing comb', price: 610, zones: [], rate: 1, use: 'Everybody nearby calms down for 8 seconds', eat: 'Play' },
  { name: 'Uranium', price: 800, zones: [], rate: 0, use: 'Only in hot rock. Do not keep it under your pillow' },
  { name: 'Plasma glass', price: 980, zones: [5], rate: 1.1, use: 'Lava that made an effort' },
  { name: 'Fused gold', price: 1100, zones: [5], rate: 0.9, use: 'It used to be the captain\'s bathtub' },
  { name: 'Control rod', price: 900, zones: [5], rate: 0.7, use: 'For the Quiet Reactor' },
  { name: 'Tungsten', price: 650, zones: [5], rate: 1.1, use: 'For the next gate' },
  { name: 'Uranium glass', price: 780, zones: [5], rate: 0.5, use: 'Collectors love it. It loves them back' },
  { name: 'Cobalt-60', price: 900, zones: [5], rate: 0.5, use: 'For the next gate' },
  { name: 'Firesalt', price: 1100, zones: [5], rate: 0.5, use: 'Never cools down. Heated hull' },
  { name: 'Felt moss', price: 850, zones: [5], rate: 0.5, use: 'Soft, and very stubborn about warmth. Heated hull' },
  { name: 'Badge', price: 0, zones: [5], rate: 0.25, use: 'Warden Kest would love these' },
  { name: 'Solid lightning', price: 1250, zones: [], rate: 0, use: 'Fills the battery at once', eat: 'Use' },
  { name: 'Hanging rain', price: 900, zones: [], rate: 0, use: 'Keeps you cool for a minute. Slimes lose you', eat: 'Use' },
  { name: 'Thunder in a jar', price: 1500, zones: [], rate: 0, use: 'Blows a hole around you. You are fine', eat: 'Open' },
  { name: 'Memory shard', price: 1500, zones: [6], rate: 0.9, use: 'The Librarian trades them for things you used to know' },
  { name: 'Quantum salt', price: 1800, zones: [6], rate: 0.7, use: 'Marks this spot. The next pinch brings you back to it', eat: 'Pinch' },
  { name: 'Name plate', price: 0, zones: [6], rate: 0.3, use: 'One for each of you. Somebody will want these' },
  { name: 'Iridium', price: 2100, zones: [6], rate: 0.8, use: 'The hardest thing that still shines' },
  { name: 'Thorium', price: 1300, zones: [6], rate: 0.9, use: 'Warm, calm and very old' },
  { name: 'Corium', price: 2600, zones: [6], rate: 0.35, use: 'Heavy. Do not lick, says Dr. Okonjo' },
  { name: 'Overdue book', price: 0, zones: [], rate: 0, use: 'Stamped 300 years ago. The Librarian is not angry' },
  { name: 'Dark ice', price: 4500, zones: [], rate: 1.5, use: 'Fuel. One piece would lift a ship' },
  { name: 'Star seed', price: 5200, zones: [], rate: 1, use: 'Small, warm, and in no hurry. It could start an engine' },
  { name: 'Null metal', price: 4800, zones: [], rate: 1.4, use: 'Weighs nothing. Weightless frame' },
  { name: 'Your first helmet', price: 0, zones: [], rate: 0, use: 'It has your name in it, and it still fits' },
  { name: 'Frozen flame', price: 3900, zones: [], rate: 1.2, use: 'Two minutes without needing the heater', eat: 'Hold' },
];
/** Only grows inside the Great Cap. */
/** On the islands of the Cold Core. */
export const SKY_ITEMS = ['Dark ice', 'Star seed', 'Null metal', 'Frozen flame'];
/** Only in the Honey Works. */
export const HIVE_ITEMS = ['Royal jelly', 'Amber wax', 'Singing comb'];
export const CAP_ITEMS = ['Gill plank', 'Bouncecap', 'Shrinkcap', 'Upcap', 'Blackcap', 'Moonmilk'];
export const ID = Object.fromEntries(ITEMS.map((i, n) => [i.name, n])) as Record<string, number>;
export const POD = ID['Cargo pod'];

export const ZONES = [
  { name: 'Frost Field', from: 0, theme: 'snow', temp: -70, heat: 0.2, biomes: ['Debris field', 'Ice spires', 'Cargo trail'] },
  { name: 'Blue Shafts', from: 200, theme: 'ice', temp: -55, heat: 0.15, biomes: ['Clear ice', 'Cracked ice', 'Full of webs'] },
  { name: 'The Brine Dark', from: 700, theme: 'salt', temp: -10, heat: 0.05, biomes: ['Still sea', 'Salt forest', 'Vents'] },
  { name: 'The Bloom', from: 1400, theme: 'bloom', temp: 15, heat: 0, biomes: ['Spores', 'Coral', 'Asleep'] },
  { name: 'Hull Nine', from: 2200, theme: 'snow', temp: 5, heat: 0, biomes: ['Great hall', 'Kitchens', 'Observatory'] },
  { name: 'The Red Decks', from: 3000, theme: 'scorch', temp: 180, heat: 0.25, biomes: ['Forge', 'Sealed', 'Flooded with coolant'] },
  { name: 'The Memory Stacks', from: 3900, theme: 'glass', temp: -20, heat: 0.1, biomes: ['City', 'Childhood', 'Static'] },
  { name: 'The Cold Core', from: 4800, theme: 'meadow', temp: -150, heat: 0.3, biomes: ['Sky', 'Sky', 'Sky'] },
];

/** The screen starts empty. Each gauge appears once, in this order, and stays. It does nothing before it is visible. */
export type Gauge = 'power' | 'depth' | 'cargo' | 'oxygen' | 'credits' | 'hull' | 'weapons' | 'heat' | 'signal' | 'rad';
export const GAUGES: Record<Gauge, { name: string; line: string }> = {
  power: { name: 'Power', line: 'That is your battery. The drill, the jets and the lamp all drink from it.' },
  depth: { name: 'Depth', line: 'You are underground now. I will count the metres. It calms me.' },
  cargo: { name: 'Cargo', line: 'Your first ore. Bring it up to the ship and I will pay you for it.' },
  oxygen: { name: 'Oxygen', line: 'The hatch is sealed. From here on, you breathe what you brought.' },
  credits: { name: 'Credits', line: 'Credits. You can spend them on yourself. I will not judge.' },
  hull: { name: 'Hull', line: 'Something down here has claws. That is how many hits you can take.' },
  weapons: { name: 'Weapons', line: 'Two weapon slots. Every shot comes out of the same battery.' },
  heat: { name: 'Temperature', line: 'It is getting cold. The heater is automatic, and it uses power.' },
  rad: { name: 'Radiation', line: 'New gauge. Each full bar takes one hit from your hull until Dr. Okonjo treats you. Blackcaps from the Great Cap eat it too.' },
  signal: { name: 'Signal', line: 'The voice has words now. The deeper you go, the clearer it gets. I would rather not say whose voice it is.' },
};

export type Part = 'drill' | 'hull' | 'oxygen' | 'battery' | 'cargo' | 'lamp' | 'jets' | 'scanner';
export const START: Record<Part, number> = { drill: 1, hull: 1, oxygen: 1, battery: 1, cargo: 1, lamp: 1, jets: 1, scanner: 0 };
export const HULL = [0, 3, 5, 8], OXYGEN = [0, 5 * 60, 9 * 60, 16 * 60], BATTERY = [0, 150, 270, 500], SLOTS = [0, 12, 18, 28, 40], LAMP = [0, 5, 8, 12], CLIMB = [0, 9, 13, 17];
export const PER_SLOT = 5;

export interface Upgrade { part: Part; level: number; what: string; price: number; zone: number }
export const UPGRADES: Upgrade[] = [
  { part: 'lamp', level: 2, what: 'Lights 8 blocks instead of 5', price: 150, zone: 0 },
  { part: 'cargo', level: 2, what: '18 slots instead of 12', price: 200, zone: 0 },
  { part: 'oxygen', level: 2, what: '9 minutes of air instead of 5', price: 250, zone: 0 },
  { part: 'drill', level: 2, what: 'Breaks salt rock, digs faster', price: 900, zone: 1 },
  { part: 'battery', level: 2, what: '270 units instead of 150', price: 700, zone: 1 },
  { part: 'hull', level: 2, what: '5 hits instead of 3', price: 700, zone: 1 },
  { part: 'scanner', level: 1, what: 'Points to the best ore nearby', price: 1500, zone: 2 },
  { part: 'jets', level: 2, what: 'Climbs faster. Hold up and down together to hover for 4 seconds', price: 1800, zone: 2 },
  { part: 'drill', level: 3, what: 'Breaks the ground of the Bloom, digs much faster', price: 2400, zone: 2 },
  { part: 'battery', level: 3, what: '500 units instead of 270', price: 4500, zone: 3 },
  { part: 'oxygen', level: 3, what: '16 minutes of air instead of 9', price: 5000, zone: 3 },
  { part: 'cargo', level: 3, what: '28 slots instead of 18', price: 5000, zone: 3 },
  { part: 'drill', level: 4, what: 'Drills upwards too. Hold the jets against a ceiling', price: 7000, zone: 3 },
  { part: 'lamp', level: 3, what: 'Lights 12 blocks instead of 8', price: 8000, zone: 4 },
  { part: 'drill', level: 5, what: 'Digs very fast. The red plating below 3,000 m needs it', price: 12000, zone: 4 },
  { part: 'scanner', level: 2, what: 'Reaches further, and finds rooms you have not seen', price: 24000, zone: 5 },
  { part: 'hull', level: 3, what: '8 hits instead of 5, and dents repair slowly', price: 28000, zone: 5 },
  { part: 'drill', level: 6, what: 'Digs through steel like snow', price: 36000, zone: 5 },
  { part: 'jets', level: 3, what: 'Climbs very fast, for half the power', price: 60000, zone: 6 },
  { part: 'cargo', level: 4, what: '40 slots, and the first full load of a trip flies home by itself', price: 60000, zone: 6 },
  { part: 'drill', level: 7, what: 'The last drill. Nothing is too hard', price: 80000, zone: 6 },
];

export type WeaponId = 'flare' | 'rivet' | 'arc' | 'frost' | 'magnet' | 'plasma' | 'echo';
export const WEAPONS: Record<WeaponId, { name: string; what: string; dmg: number; power: number; price: number; zone: number; wait: number }> = {
  flare: { name: 'Flare gun', what: 'Burns, and lights the cave for 10 seconds', dmg: 14, power: 3, price: 300, zone: 0, wait: 0.4 },
  rivet: { name: 'Rivet cannon', what: 'Straight shot with good range', dmg: 24, power: 4, price: 800, zone: 1, wait: 0.35 },
  arc: { name: 'Arc coil', what: 'Jumps between enemies, twice as strong in salt water', dmg: 38, power: 6, price: 2200, zone: 2, wait: 0.7 },
  frost: { name: 'Frost sprayer', what: 'Short range. Freezes enemies, and you can stand on them', dmg: 55, power: 6, price: 6000, zone: 3, wait: 0.55 },
  magnet: { name: 'Magnet hook', what: 'Pulls ore out of the wall and small enemies off their feet', dmg: 75, power: 7, price: 10000, zone: 4, wait: 0.5 },
  plasma: { name: 'Plasma lance', what: 'Goes through walls and everybody behind them', dmg: 125, power: 11, price: 32000, zone: 5, wait: 0.8 },
  echo: { name: 'Echo pulse', what: 'Hits everybody you can see, all at once', dmg: 190, power: 14, price: 70000, zone: 6, wait: 1.4 },
};
export const DRILL_DMG = 8;

/** Built once at the ship. Survives death. */
export const REBREATHER: [string, number][] = [['Airstone', 15], ['Rubber sap', 5]];
export const RIBS: [string, number][] = [['Spring steel', 12], ['Cork stone', 6]];
export const LINING: [string, number][] = [['Lead', 20], ['Osmium', 5]];
export const BORON: [string, number][] = [['Boron crystal', 15], ['Radium salt', 3]];
export const TUNGSTEN: [string, number][] = [['Tungsten', 15], ['Cobalt-60', 5]];
export const HEATED: [string, number][] = [['Firesalt', 10], ['Felt moss', 5]];
export const NULLED: [string, number][] = [['Null metal', 6]];
export const REACTOR: [string, number][] = [['Control rod', 4]];
export const QUARTERS: [string, number][] = [['Access key', 1], ['Circuit slab', 6]];
export const CAMP_REPAIR: [string, number][] = [['Titanium', 10], ['Lithium', 10]];

export const DRAW = { idle: 0.1, drill: 0.4, jets: 0.55 };
export const ICE_AIR = 20;
export const LAST_BREATH = 15; // seconds you have once the oxygen is gone

export type MachineId = 'digger' | 'spider' | 'cap' | 'bee' | 'hat' | 'crystal' | 'island' | 'star';
export type DriverId = 'miner' | 'explorer' | 'weaver' | 'diver' | 'witch' | 'mage' | 'golem' | 'stardust';
export const MACHINES: Record<MachineId, { name: string; what: string; trade: string; how: string }> = {
  digger: { name: 'The Digger', what: 'Tracks, a cabin and a good drill. Nothing strange about it.', trade: 'No gift, no price', how: 'You start with it' },
  spider: { name: 'Spider Legs', what: 'The spiders built it for you, to say sorry.', trade: 'Climbs walls without power, one hit less', how: 'Win over Bertha, 620 m' },
  cap: { name: 'Toadstool', what: 'It rained in the garage and this happened.', trade: 'Heals one hit per trip, slow in the cold', how: 'Old Truffle, in the Great Cap' },
  bee: { name: 'The Bumble', what: 'It should not be able to fly. It nearly can.', trade: 'Climbs faster and glides, 4 fewer cargo slots', how: 'Bring six lost workers back to the Honey Works' },
  hat: { name: 'Wizard\'s Cart', what: 'It floats because nobody told it to stop.', trade: 'Lava does not touch it, uses 10% more power', how: 'Beat the Archsorcerer, 3,850 m' },
  crystal: { name: 'The Geode', what: 'Grown in a library, very quietly.', trade: 'Points to the best ore by itself, drills 10% slower', how: 'Bring three overdue books to the Librarian, 4,180 m' },
  island: { name: 'Small Island', what: 'There is a tree on it. The tree has opinions.', trade: 'Glides down safely, turns slowly', how: 'Tied to the old tree, 5,000 m' },
  star: { name: 'The Night Sky', what: 'Somebody parked a piece of the sky.', trade: 'Lights 3 blocks further. Everybody sees you coming', how: 'Finish the story' },
};
export const DRIVERS: Record<DriverId, { name: string; what: string; trade: string; how: string }> = {
  miner: { name: 'The Miner', what: 'Helmet, apron, sandwich.', trade: 'No gift, no price', how: 'You start as this one' },
  explorer: { name: 'The Explorer', what: 'Found a hat, became a different person.', trade: 'Notices cargo pods, sells ore for 5% less', how: 'In a cargo pod in the Frost Field' },
  weaver: { name: 'The Weaver', what: 'Wears spider silk. It never tears.', trade: 'Spiders are friendly, walks a little slower', how: 'Bring Bertha 10 frozen bugs' },
  diver: { name: 'The Diver', what: 'For places with no air, or too much water.', trade: 'One more minute of air, walks slower', how: 'The Brine Dark, 1,000 m' },
  witch: { name: 'The Witch', what: 'The hat came first.', trade: 'Mushrooms last twice as long. Bees will be nervous', how: 'Teach Murmur ten words, 1,800 m' },
  mage: { name: 'The Apprentice', what: 'Passed the exam by accident.', trade: 'Weapons use 10% less power, one hit less', how: 'Teach Tansy three machine words, 2,400 m' },
  golem: { name: 'The Golem', what: 'Solid rock, soft heart.', trade: 'One more hit, 10% slower', how: 'Give five books back to crystal golems' },
  stardust: { name: 'Stardust', what: 'You can see tomorrow through the sleeves.', trade: 'Falls slowly, one hit less', how: 'Finish the story' },
};

export type Kind = 'crab' | 'spider' | 'fish' | 'bertha' | 'mage' | 'capling' | 'oldfish' | 'truffle' | 'sorcerer' | 'bee' | 'slime' | 'slimelet' | 'arch' | 'golem' | 'book' | 'one';
export const FOES: Record<Kind, { name: string; hp: number; w: number; h: number }> = {
  crab: { name: 'Ice crab', hp: 30, w: 0.8, h: 0.85 },
  spider: { name: 'Shaft spider', hp: 60, w: 0.9, h: 0.6 },
  fish: { name: 'Brine jaw', hp: 95, w: 1.4, h: 1.1 },
  bertha: { name: 'Bertha', hp: 340, w: 2.5, h: 1.75 },
  mage: { name: 'Hedge mage', hp: 160, w: 0.8, h: 0.95 },
  sorcerer: { name: 'Sorcerer', hp: 220, w: 0.9, h: 1.3 },
  slime: { name: 'Lava slime', hp: 360, w: 1.5, h: 0.8 },
  slimelet: { name: 'Small lava slime', hp: 110, w: 0.8, h: 0.45 },
  golem: { name: 'Crystal golem', hp: 540, w: 1.1, h: 1.35 },
  one: { name: 'Copy 1', hp: 5200, w: 2.6, h: 1.9 },
  book: { name: 'Loose book', hp: 1, w: 0.7, h: 0.6 },
  arch: { name: 'The Archsorcerer', hp: 3000, w: 1.8, h: 2.7 },
  bee: { name: 'Worker bee', hp: 60, w: 0.8, h: 0.6 },
  capling: { name: 'Capling', hp: 40, w: 0.8, h: 0.8 },
  oldfish: { name: 'The Old Fish', hp: 700, w: 2.6, h: 2 },
  truffle: { name: 'Old Truffle', hp: 900, w: 2.4, h: 2.9 },
};
/** The four ways it can end. */
export const ENDINGS = {
  restart: { name: 'Restart', what: 'Wake everyone. The planet flies again', needs: 'Star seed' },
  leave: { name: 'Leave', what: 'Fly home with the sleepers. Leave Vesper in peace', needs: 'Dark ice' },
  last: { name: 'Last copy', what: 'Give the printer\'s power to the sleepers. You will be the last of you', needs: null },
  home: { name: 'Cabin Zero', what: 'Sit down', needs: null },
} as const;
export type Ending = keyof typeof ENDINGS;
/** What the copies in Cabin Zero teach you, one each. */
export type Perk = 'soup' | 'cards' | 'nap';
export const COINS = 42; // old coins for the well. Every opened cabin has seven
export const PLATES = 8; // name plates for the door with no number
export const TALK_LOGS = 12; // crew logs you need to have read before Copy 1 will talk
export const OVERDUE = 3; // books the Librarian is missing
export const FILED = 5; // books given back to golems before one of them comes along
export const SHARDS = 4; // memory shards for one skill
/** Things you used to know. The Librarian gives them back. */
export const SKILLS = {
  hands: { name: 'Steady hands', what: 'You drill 20% faster' },
  breath: { name: 'A deep breath', what: 'Three more minutes of air' },
  feather: { name: 'A light foot', what: 'Jets use 25% less power' },
  haggle: { name: 'A good story', what: 'Everything sells for 15% more' },
};
export type Skill = keyof typeof SKILLS;
export const NET = 5; // superconductors to catch Pilot Aster
export const BADGES = 3; // for Warden Kest
export const TASTY = ['Royal jelly', 'Moonmilk', 'Truffle heart']; // what Copy 17 misses
export const WORKERS = 6; // lost bees to bring home
export const SPELLS = {
  bigger: { name: 'Bigger', what: 'Every weapon hits 25% harder', price: 6000 },
  sooner: { name: 'Sooner', what: 'Every weapon is ready 25% sooner', price: 9000 },
};
export type Spell = keyof typeof SPELLS;
export const WORDS = 10; // different things Murmur wants to hear the name of
export const TREAT = 5; // biogel for Old Truffle
export const GIFT = 3, SILK = 10; // frozen bugs for Bertha: to make friends, then for the Weaver

/** What the flower on Ambrose's hat says about your next trip. */
export type Mood = 'calm' | 'spiders' | 'vein' | 'warm';
export const MOODS: Record<Mood, { flower: number; line: string }> = {
  calm: { flower: -1, line: 'No flower today. Nothing is coming. Stay for tea.' },
  spiders: { flower: 1, line: 'Blue. The spiders are out walking. They mean well. Mostly.' },
  vein: { flower: 2, line: 'Yellow. There is a fat vein not far from your shaft. My hat is never wrong.' },
  warm: { flower: 4, line: 'Orange. A warm day down below. Your heater can sleep, but mind the methane.' },
};
