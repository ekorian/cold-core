// Every balance number in the game lives in this file.

export const W = 640; // world width in blocks, one block is one metre
export const CRUSH = 1400; // where this version of the game stops
export const H = CRUSH + 40;
export const SHIP_X = 322;

export interface Item { name: string; price: number; zones: number[]; rate: number; use: string }

/** `rate` is the share of rock that becomes this ore, in percent. Order must match ITEMS in tools/build_art.py. */
export const ITEMS: Item[] = [
  { name: 'Scrap alloy', price: 6, zones: [0], rate: 3.6, use: 'Bits of your own ship' },
  { name: 'Water ice', price: 8, zones: [0, 1], rate: 1.3, use: 'Press R: 20 seconds of air' },
  { name: 'Nickel', price: 14, zones: [0], rate: 2.4, use: 'Batteries' },
  { name: 'Airstone', price: 12, zones: [0, 1], rate: 0.9, use: 'Holds air. Rebreather' },
  { name: 'Rubber sap', price: 10, zones: [0, 1], rate: 0.4, use: 'Seals. Rebreather' },
  { name: 'Lithium', price: 35, zones: [1], rate: 2.4, use: 'Power cells. Ambrose can plant it' },
  { name: 'Methane ice', price: 28, zones: [1], rate: 1.1, use: 'A flare makes it explode' },
  { name: 'Titanium', price: 55, zones: [1], rate: 1.2, use: 'Hulls and domes' },
  { name: 'Frozen bug', price: 80, zones: [1], rate: 0.5, use: 'Someone down here loves these' },
  { name: 'Spring steel', price: 48, zones: [1, 2], rate: 0.5, use: 'For a later machine part' },
  { name: 'Cork stone', price: 35, zones: [1, 2], rate: 0.4, use: 'For a later machine part' },
  { name: 'Halite', price: 70, zones: [2], rate: 2.2, use: 'Coolant' },
  { name: 'Cobalt', price: 110, zones: [2], rate: 1.1, use: 'Better cells' },
  { name: 'Lumen gland', price: 140, zones: [2], rate: 0.4, use: 'A light that grows' },
  { name: 'Manganese', price: 95, zones: [2], rate: 1.4, use: 'Tools' },
  { name: 'Breathless pearl', price: 140, zones: [], rate: 0, use: 'Only found inside Dead Air' },
  { name: 'Lead', price: 80, zones: [2], rate: 0.6, use: 'For a later machine part' },
  { name: 'Cargo pod', price: 0, zones: [0], rate: 0.16, use: 'Fell off the ship' },
];
export const ID = Object.fromEntries(ITEMS.map((i, n) => [i.name, n])) as Record<string, number>;
export const POD = ID['Cargo pod'];

export const ZONES = [
  { name: 'Frost Field', from: 0, theme: 'snow', temp: -70, heat: 0.2, biomes: ['Debris field', 'Ice spires', 'Cargo trail'] },
  { name: 'Blue Shafts', from: 200, theme: 'ice', temp: -55, heat: 0.15, biomes: ['Clear ice', 'Cracked ice', 'Full of webs'] },
  { name: 'The Brine Dark', from: 700, theme: 'salt', temp: -10, heat: 0.05, biomes: ['Still sea', 'Salt forest', 'Vents'] },
];

/** The screen starts empty. Each gauge appears once, in this order, and stays. It does nothing before it is visible. */
export type Gauge = 'power' | 'depth' | 'cargo' | 'oxygen' | 'credits' | 'hull' | 'weapons' | 'heat';
export const GAUGES: Record<Gauge, { name: string; line: string }> = {
  power: { name: 'Power', line: 'That is your battery. The drill, the jets and the lamp all drink from it.' },
  depth: { name: 'Depth', line: 'You are underground now. I will count the metres. It calms me.' },
  cargo: { name: 'Cargo', line: 'Your first ore. Bring it up to the ship and I will pay you for it.' },
  oxygen: { name: 'Oxygen', line: 'The hatch is sealed. From here on, you breathe what you brought.' },
  credits: { name: 'Credits', line: 'Credits. You can spend them on yourself. I will not judge.' },
  hull: { name: 'Hull', line: 'Something down here has claws. That is how many hits you can take.' },
  weapons: { name: 'Weapons', line: 'Two weapon slots. Every shot comes out of the same battery.' },
  heat: { name: 'Temperature', line: 'It is getting cold. The heater is automatic, and it uses power.' },
};

export type Part = 'drill' | 'hull' | 'oxygen' | 'battery' | 'cargo' | 'lamp' | 'jets' | 'scanner';
export const START: Record<Part, number> = { drill: 1, hull: 1, oxygen: 1, battery: 1, cargo: 1, lamp: 1, jets: 1, scanner: 0 };
export const HULL = [0, 3, 5], OXYGEN = [0, 5 * 60, 9 * 60], BATTERY = [0, 150, 270], SLOTS = [0, 12, 18], LAMP = [0, 5, 8], CLIMB = [0, 9, 13];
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
  { part: 'drill', level: 3, what: 'Digs much faster', price: 2400, zone: 2 },
];

export type WeaponId = 'flare' | 'rivet' | 'arc';
export const WEAPONS: Record<WeaponId, { name: string; what: string; dmg: number; power: number; price: number; zone: number; wait: number }> = {
  flare: { name: 'Flare gun', what: 'Burns, and lights the cave for 10 seconds', dmg: 14, power: 3, price: 300, zone: 0, wait: 0.4 },
  rivet: { name: 'Rivet cannon', what: 'Straight shot with good range', dmg: 24, power: 4, price: 800, zone: 1, wait: 0.35 },
  arc: { name: 'Arc coil', what: 'Jumps between enemies, twice as strong in salt water', dmg: 38, power: 6, price: 2200, zone: 2, wait: 0.7 },
};
export const DRILL_DMG = 8;

/** Built once at the ship. Survives death. */
export const REBREATHER: [string, number][] = [['Airstone', 15], ['Rubber sap', 5]];
export const CAMP_REPAIR: [string, number][] = [['Titanium', 10], ['Lithium', 10]];

export const DRAW = { idle: 0.1, drill: 0.4, jets: 0.55 };
export const ICE_AIR = 20;
export const LAST_BREATH = 15; // seconds you have once the oxygen is gone

export type MachineId = 'digger' | 'spider';
export type DriverId = 'miner' | 'explorer' | 'weaver' | 'diver';
export const MACHINES: Record<MachineId, { name: string; what: string; trade: string; how: string }> = {
  digger: { name: 'The Digger', what: 'Tracks, a cabin and a good drill. Nothing strange about it.', trade: 'No gift, no price', how: 'You start with it' },
  spider: { name: 'Spider Legs', what: 'The spiders built it for you, to say sorry.', trade: 'Climbs walls without power, one hit less', how: 'Win over Bertha, 620 m' },
};
export const DRIVERS: Record<DriverId, { name: string; what: string; trade: string; how: string }> = {
  miner: { name: 'The Miner', what: 'Helmet, apron, sandwich.', trade: 'No gift, no price', how: 'You start as this one' },
  explorer: { name: 'The Explorer', what: 'Found a hat, became a different person.', trade: 'Notices cargo pods, sells ore for 5% less', how: 'In a cargo pod in the Frost Field' },
  weaver: { name: 'The Weaver', what: 'Wears spider silk. It never tears.', trade: 'Spiders are friendly, walks a little slower', how: 'Bring Bertha 10 frozen bugs' },
  diver: { name: 'The Diver', what: 'For places with no air, or too much water.', trade: 'One more minute of air, walks slower', how: 'The Brine Dark, 1,000 m' },
};

export type Kind = 'crab' | 'spider' | 'fish' | 'bertha';
export const FOES: Record<Kind, { name: string; hp: number; w: number; h: number }> = {
  crab: { name: 'Ice crab', hp: 30, w: 0.8, h: 0.85 },
  spider: { name: 'Shaft spider', hp: 60, w: 0.9, h: 0.6 },
  fish: { name: 'Brine jaw', hp: 95, w: 1.4, h: 1.1 },
  bertha: { name: 'Bertha', hp: 340, w: 2.5, h: 1.75 },
};
export const GIFT = 3, SILK = 10; // frozen bugs for Bertha: to make friends, then for the Weaver

/** What the flower on Ambrose's hat says about your next trip. */
export type Mood = 'calm' | 'spiders' | 'vein' | 'warm';
export const MOODS: Record<Mood, { flower: number; line: string }> = {
  calm: { flower: -1, line: 'No flower today. Nothing is coming. Stay for tea.' },
  spiders: { flower: 1, line: 'Blue. The spiders are out walking. They mean well. Mostly.' },
  vein: { flower: 2, line: 'Yellow. There is a fat vein not far from your shaft. My hat is never wrong.' },
  warm: { flower: 4, line: 'Orange. A warm day down below. Your heater can sleep, but mind the methane.' },
};
