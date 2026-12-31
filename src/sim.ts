import {
  BADGES, BATTERY, BORON, BOTTOM, SKY, HEATED, NULLED, ENDINGS, COINS, PLATES, type Ending, type Perk, TALK_LOGS, FILED, OVERDUE, STACKS, TUNGSTEN, SHARDS, SKILLS, type Skill, CAMP_REPAIR, CLIMB, DRAW, DRILL_DMG, FISH, FOES, FURNACE, GIFT, H, HULL, ICE_AIR, ID, ITEMS, LAMP, LAST_BREATH, LINING, OXYGEN, PER_SLOT, POD,
  MACHINES, NET, QUARTERS, REACTOR, REBREATHER, RIBS, SHIP_X, SILK, SLOTS, SPELLS, START, TASTY, TRACKS, TREAT, UPGRADES, W, WALL, WEAPONS, WORDS, WORKERS, ZONES,
  type DriverId, type Gauge, type Kind, type MachineId, type Mood, type Part, type Spell, type Upgrade, type WeaponId,
} from './data.ts';
import { hash } from './rng.ts';
import { LOGS } from './story.ts';
import { AIR, BRINE, CLOUD, DEAD, DOOR, FLESH, GATE_THICK, GROWTH, HEDGE, HOT, HULL as DECK, isOre, isSoft, isSolid, LAVA, PANE, makeWorld, ORE, packMap, PLATE, PRESS, RED, ROCK, SOIL, unpackMap, WAX, World, type Room, type RoomId } from './world.ts';

export interface Input {
  left: boolean; right: boolean; up: boolean; down: boolean;
  fire: [boolean, boolean];
  /** Where the player points, in blocks. Null means: aim at the nearest enemy. */
  aim: { x: number; y: number } | null;
}
export const idle = (): Input => ({ left: false, right: false, up: false, down: false, fire: [false, false], aim: null });

export type Bag = Record<number, number>;
export interface Wreck { x: number; y: number; copy: number; bag: Bag }
export interface Foe {
  kind: Kind; x: number; y: number; vx: number; vy: number; hp: number; mode: string; t: number; flip: boolean; home: number; hurt: number; calm?: boolean; frozen?: number;
}
export interface Shot { kind: 'flare' | 'rivet' | 'frost'; x: number; y: number; vx: number; vy: number; t: number; stuck: boolean }
/** Something thrown at the player. */
export interface Bolt { x: number; y: number; vx: number; vy: number; t: number; kind: 'spark' | 'spore' | 'fire' | 'book' }
export interface Loose { x: number; y: number; vy: number; id: number }
export interface Icicle { x: number; y: number; vy: number; t: number }

export type Ev =
  | { e: 'dug'; x: number; y: number; t: number } | { e: 'ore'; x: number; y: number; id: number } | { e: 'clink'; x: number; y: number }
  | { e: 'hit' } | { e: 'puff'; x: number; y: number; big?: boolean } | { e: 'boom'; x: number; y: number } | { e: 'shot'; w: WeaponId }
  | { e: 'arc'; pts: { x: number; y: number }[] } | { e: 'gauge'; g: Gauge } | { e: 'radio'; key: string } | { e: 'note'; text: string }
  | { e: 'unlock'; id: MachineId | DriverId } | { e: 'boss'; kind: Kind; what: 'meet' | 'beaten' } | { e: 'grow'; x: number; y: number; hedge: boolean } | { e: 'bounce' } | { e: 'cast' } | { e: 'lake' } | { e: 'dead'; why: string } | { e: 'dock' } | { e: 'end'; at: 'deck' | 'bell' | 'glass' | 'frost' } | { e: 'over' } | { e: 'memory'; n: number } | { e: 'pulse'; x: number; y: number } | { e: 'page' } | { e: 'beam'; pts: { x: number; y: number }[] } | { e: 'strike'; x: number; y: number } | { e: 'rod' } | { e: 'sizzle' } | { e: 'log'; n: number } | { e: 'truth' } | { e: 'horn' } | { e: 'door' }
  | { e: 'thud' } | { e: 'click' } | { e: 'splash' } | { e: 'ice' };

/** Everything that is kept between sessions, apart from the dug blocks. */
export interface Progress {
  v: 1; seed: number; copy: number; credits: number; parts: Record<Part, number>; owned: WeaponId[]; slots: [WeaponId | null, WeaponId | null];
  rebreather: boolean; camp: boolean; soup: boolean; gauges: Gauge[]; machines: MachineId[]; drivers: DriverId[];
  look: { m: MachineId; v: number; d: DriverId }; cargo: Bag; store: Bag; wrecks: Wreck[]; market: Bag; record: number; said: string[]; mood: Mood;
  trips: number; tea: number; bertha: 'new' | 'friend'; bugs: number; plants: { id: number; trip: number }[]; grown: ('lamp' | 'beetle' | 'bench')[]; pods: number; sold: number; bought: number;
  x: number; y: number; oxygen: number; power: number; hull: number; lamp: boolean; tripOn: boolean;
  /** Which world generator made this save. 1 knew only the first three zones. */
  gen: number; ribs: boolean; fish: boolean; fishHp: number; lake: Room | null; words: number[]; truffle: 'new' | 'friend'; pads: [number, number][]; healed: boolean; beans: boolean;
  rad: number; lining: boolean; quarters: boolean; cabins: number[]; logs: number; graves: boolean; truth: boolean; spare: boolean; grave: Bag;
  tansy: number; spells: Spell[]; bees: number; returned: number; hiveShut: number; ticket: boolean; dined: number;
  boron: boolean; reactor: boolean; arch: boolean; friend: boolean; aster: boolean; flown: number; bolts: number[]; storm: boolean; badges: boolean;
  tungsten: boolean; first: boolean; seen: number[]; skills: Skill[]; books: number; filed: number; mark: [number, number] | null; sent: number;
  heated: boolean; nulled: boolean; coins: number; wish: boolean; mint: boolean; cabin: boolean; perks: Perk[]; napped: number;
  one: 'new' | 'friend'; rider: boolean; ambrose: boolean; ends: Ending[]; last: boolean; over: boolean;
}
export const BOSSES: Kind[] = ['bertha', 'oldfish', 'truffle', 'arch', 'one'];

const DT = 1 / 60;
const EPS = 1e-6;

export function newProgress(seed: number): Progress {
  return {
    v: 1, seed, copy: 42, credits: 0, parts: { ...START }, owned: [], slots: [null, null], rebreather: false, camp: false, soup: false, gauges: [],
    machines: ['digger'], drivers: ['miner'], look: { m: 'digger', v: 0, d: 'miner' }, cargo: {}, store: {}, wrecks: [], market: {}, record: 0, said: [], mood: 'calm',
    trips: 0, tea: -1, bertha: 'new', bugs: 0, plants: [], grown: [], pods: 0, sold: 0, bought: 0,
    x: SHIP_X, y: 0, oxygen: OXYGEN[1], power: BATTERY[1], hull: HULL[1], lamp: true, tripOn: false,
    gen: 2, ribs: false, fish: false, fishHp: FOES.oldfish.hp, lake: null, words: [], truffle: 'new', pads: [], healed: false, beans: false,
    rad: 0, lining: false, quarters: false, cabins: [], logs: 0, graves: false, truth: false, spare: false, grave: {},
    tansy: 0, spells: [], bees: 0, returned: 0, hiveShut: -1, ticket: false, dined: -1,
    boron: false, reactor: false, arch: false, friend: false, aster: false, flown: -1, bolts: [0, 0, 0, 0, 0, 0], storm: false, badges: false,
    tungsten: false, first: false, seen: [], skills: [], books: 0, filed: 0, mark: null, sent: -1,
    heated: false, nulled: false, coins: -1, wish: false, mint: false, cabin: false, perks: [], napped: -1,
    one: 'new', rider: false, ambrose: false, ends: [], last: false, over: false,
  };
}

export class Game {
  p: Progress;
  world: World;
  explored = new Uint8Array((W / 4) * (H / 4));
  events: Ev[] = [];
  foes: Foe[] = [];
  shots: Shot[] = [];
  loose: Loose[] = [];
  bolts: Bolt[] = [];
  /** Seconds left of a shrinkcap and of an upcap. */
  tiny = 0; flip = 0;
  /** How warm the machine looks to a lava slime, and how long a piece of hanging rain still cools it. */
  warm = 0; cool = 0;
  strikes: { x: number; y: number; t: number }[] = [];
  /** With scanner 2: a room nobody has seen yet. */
  hint2: { x: number; y: number } | null = null;
  private grow = new Map<number, number>();
  ice: Icicle[] = [];
  vx = 0; vy = 0; face = 1; ground = true; time = 0;
  /** Current digging: which way, how far along, and what blocks. */
  dig: { dir: 'down' | 'side' | 'up' | null; k: number; cells: [number, number][] } = { dir: null, k: 0, cells: [] };
  jets = false; hover = 4; wet = false; climbing = false;
  safe = 0; wrap: { foe: Foe; shakes: number; last: number; t: number } | null = null;
  gasp = 0; freeze = 0; slow = 0;
  wait: [number, number] = [0, 0];
  fight = false; private met = new Set<Kind>();
  scan: { x: number; y: number; id: number } | null = null;
  private seen = new Set<number>();
  private hint = 0; private shook = new Set<number>();

  constructor(p: Progress, dug?: string, explored?: string) {
    const old = p.gen === undefined, base = newProgress(p.seed);
    this.p = p = { ...base, ...p, parts: { ...base.parts, ...p.parts }, gen: 2 };
    if (p.coins < 0) p.coins = p.cabins.length * 7; // cabins opened before version 1.0 had coins too
    this.world = makeWorld(p.seed);
    p.seed = this.world.seed;
    if (dug) this.world.unpack(dug, old);
    if (explored) unpackMap(explored, this.explored);
    for (const [x, y] of p.pads) this.world.deco[y * W + x] = 9;
    for (const k of p.cabins) this.doorCells(k).forEach(([x, y]) => { this.world.t[y * W + x] = AIR; });
    if (p.lake) this.clearLake(p.lake);
    if (old && p.y > FISH - 4) this.goHome();
    if (this.box(p.x, p.y) && !this.makeRoom()) this.goHome();
    this.reveal();
  }

  static load(text: string): Game {
    const s = JSON.parse(text);
    if (s.p?.v !== 1) throw new Error('unknown save');
    return new Game(s.p, s.dug, s.seen);
  }
  save(): string {
    return JSON.stringify({ p: this.p, dug: this.world.pack(), seen: packMap(this.explored) });
  }

  // ---- numbers that depend on parts and skins
  /** Half the width, and the height, in blocks. */
  get hw() { return this.tiny > 0 ? 0.45 : 0.92; }
  get tall() { return this.tiny > 0 ? 0.9 : 1.84; }
  get zone() { return this.world.zone(this.p.x, this.p.y); }
  get depth() { return Math.max(0, Math.round(this.p.y)); }
  get maxHull() { return Math.max(1, HULL[this.p.parts.hull] - (this.p.look.m === 'spider' ? 1 : 0) - (this.p.look.d === 'mage' ? 1 : 0) + (this.p.look.d === 'golem' ? 1 : 0) - (this.p.look.d === 'stardust' ? 1 : 0) + (this.p.perks.includes('soup') ? 1 : 0) + (this.p.soup ? (this.p.beans ? 2 : 1) : 0) - Math.floor(this.p.rad)); }
  get maxOxygen() { return OXYGEN[this.p.parts.oxygen] + (this.p.look.d === 'diver' ? 60 : 0) + (this.p.skills.includes('breath') ? 180 : 0); }
  /** What the jets use per second. */
  get jetDraw() { return DRAW.jets * (this.p.parts.jets >= 3 ? 0.5 : 1) * (this.p.skills.includes('feather') ? 0.75 : 1) * (this.p.nulled ? 0.5 : 1); }
  /** Better prices for people with a good story. */
  private get charm() { return (this.p.look.d === 'explorer' ? 0.95 : 1) * (this.p.skills.includes('haggle') ? 1.15 : 1) * (this.p.perks.includes('cards') ? 1.1 : 1); }
  get maxPower() { return BATTERY[this.p.parts.battery] + (this.p.spare ? 60 : 0); }
  get maxSlots() { return SLOTS[this.p.parts.cargo] - (this.p.look.m === 'bee' ? 4 : 0); }
  get usedSlots() { return Object.values(this.p.cargo).reduce((a, n) => a + Math.ceil(n / PER_SLOT), 0); }
  get lampReach() { return (LAMP[this.p.parts.lamp] + (this.p.grown.includes('lamp') ? 2 : 0) + (this.p.look.m === 'star' ? 3 : 0)) * (this.p.power > 0 ? 1 : 0.5); }
  get climb() { return CLIMB[this.p.parts.jets] + (this.p.look.m === 'bee' ? 3 : 0); }
  /** IRIS feels guilty after telling the truth: 10% off. */
  cost(price: number, id?: WeaponId): number {
    if (id === 'plasma' && this.p.friend) price /= 2; // Copy 17 knows where the old one is
    return this.p.truth ? Math.round(price * 0.9) : price;
  }
  private dmg(id: WeaponId) { return WEAPONS[id].dmg * (this.p.spells.includes('bigger') ? 1.25 : 1); }
  get heatDraw() { return this.has('heat') && this.p.y > 20 && this.cool <= 0 && (this.p.mood !== 'warm' || this.zone === 5) ? ZONES[this.zone].heat * (this.p.look.m === 'cap' ? 1.5 : 1) * (this.p.heated ? 0.6 : 1) : 0; }
  get docked() { return this.p.y < 0.5 && Math.abs(this.p.x - SHIP_X) < 9; }
  /** What the climb to the nearest refill costs, as a share of each full gauge. Shown as a mark on the bars. */
  get home() {
    const { camp, murmur, quarters, reactor, tree } = this.world.rooms, y = this.p.y;
    const far = this.p.said.includes('tree') && y > tree.y ? y - tree.y - tree.h : this.p.reactor && y > reactor.y ? y - reactor.y - reactor.h : this.p.quarters && y > quarters.y ? y - quarters.y - quarters.h : this.p.words.length >= 3 && y > murmur.y ? y - murmur.y - murmur.h : this.p.camp && y > camp.y ? y - camp.y - camp.h : y;
    const line = !this.p.ticket ? 1e9 : this.p.said.includes('lineC') && y > TRACKS[2] ? y - TRACKS[2] : this.p.said.includes('lineB') && y > TRACKS[1] ? y - TRACKS[1] : 1e9;
    const t = Math.max(0, Math.min(far, line)) / Math.min(this.climb, this.zone === 2 ? 8 : 99) * 1.2 + (far > 20 ? 4 : 0);
    return { oxygen: Math.min(1, t / this.maxOxygen), power: Math.min(1, (t * (DRAW.idle + this.jetDraw + this.heatDraw)) / this.maxPower) };
  }
  has(g: Gauge) { return this.p.gauges.includes(g); }
  need(list: [string, number][], bag: Bag = this.p.store) { return list.every(([n, k]) => (bag[ID[n]] ?? 0) >= k); }

  emit(e: Ev) { this.events.push(e); }
  show(g: Gauge) { if (!this.has(g)) { this.p.gauges.push(g); this.emit({ e: 'gauge', g }); } }
  say(key: string, once = true) {
    if (once) { if (this.p.said.includes(key)) return; this.p.said.push(key); }
    this.emit({ e: 'radio', key });
  }

  /** The closest thing the E key works on. */
  get near(): 'ship' | 'door' | 'train' | 'aster' | 'well' | 'nodoor' | RoomId | null {
    if (this.docked) return 'ship';
    if (this.p.y < 1) return Math.abs(this.p.x - SHIP_X - 14) < 1.8 && this.p.said.includes('coins') ? 'well' : null;
    const r = this.world.inRoom(this.p.x, this.p.y - 0.5);
    if (r === 'bertha' || r === 'truffle') return this.fight || !this.foes.some((f) => f.kind === r && Math.abs(f.x - this.p.x) < 7) ? null : r;
    if (r === 'locker') return this.p.drivers.includes('diver') ? null : r;
    if (r === 'one') return this.fight || !this.foes.some((f) => f.kind === 'one' && Math.abs(f.x - this.p.x) < 8) ? null : r;
    if (r === 'arch') return this.fight || this.p.arch || !this.foes.some((f) => f.kind === 'arch') ? null : r;
    if (r) return r;
    if (this.p.y > BOTTOM - 2 && this.p.y < BOTTOM + 1 && this.hasPlates && Math.abs(this.p.x - SHIP_X + 40) < 2) return 'nodoor';
    const c = this.world.storm;
    if (this.p.y > FURNACE && Math.abs(this.p.x - c.x - 1) < 4 && this.world.inStorm(this.p.x, this.p.y - 1)) return 'aster';
    if (this.trainHere && this.inTunnel()) return 'train';
    return this.zone >= 4 && this.door() >= 0 ? 'door' : null;
  }

  // ---- one frame, always 1/60 s
  step(i: Input) {
    this.time += DT;
    this.railway();
    this.pushing = i.left || i.right;
    this.safe = Math.max(0, this.safe - DT);
    this.flip = Math.max(0, this.flip - DT);
    if (this.tiny > 0 && (this.tiny -= DT) <= 0) { this.tiny = 0; if (this.box(this.p.x, this.p.y) && !this.makeRoom()) this.tiny = 1; }
    this.slow = Math.max(0, this.slow - DT);
    this.wait = [Math.max(0, this.wait[0] - DT), Math.max(0, this.wait[1] - DT)];
    const x0 = this.p.x, y0 = this.p.y;
    this.move(i);
    this.gauges();
    if (this.p.y > 3) { this.fire(i, 0); this.fire(i, 1); }
    this.spawn();
    this.stepFoes();
    this.stepShots();
    this.stepIce();
    this.stepLoose();
    this.stepBolts();
    this.regrow();
    this.lightning();
    this.remember();
    if (this.p.look.m === 'crystal' && !this.docked && this.p.y > 2 && Math.floor(this.time / 1.5) !== Math.floor((this.time - DT) / 1.5)) this.useScanner(true);
    if (Math.floor(x0) !== Math.floor(this.p.x) || Math.floor(y0) !== Math.floor(this.p.y)) { this.reveal(); this.milestones(); }
  }

  // ---- the Night Train: every 45 seconds, 9 seconds at the platform
  trainAt = 0;
  get trainClock() { return this.time % 45; }
  get trainHere() { return this.trainClock > 3 && this.trainClock < 12; }
  get nextTrain() { return Math.ceil(this.trainClock < 12 ? 0 : 48 - this.trainClock); }
  /** The closest railway line: A at 2,510 m, B at 3,400 m. */
  get track() { return TRACKS.reduce((a, b) => (Math.abs(b - this.p.y) < Math.abs(a - this.p.y) ? b : a)); }
  inTunnel() { return this.p.y > this.track - 5 && this.p.y < this.track + 0.5; }
  private railway() {
    if (this.trainClock >= DT || Math.abs(this.p.y - this.track) > 40) return;
    this.trainAt = this.p.x;
    this.emit({ e: 'horn' });
    this.say('horn');
  }
  /** The train fills your air and your battery. It only stops where you have been. */
  ride(to: 'ship' | 'quarters' | 'hive' | 'graves' | 'copy' | 'reactor' | 'lineB' | 'lineC') {
    if (to === 'ship') this.goHome();
    else if (to === 'lineB' || to === 'lineC') this.jump(SHIP_X, TRACKS[to === 'lineB' ? 1 : 2]);
    else { const r = this.world.rooms[to]; this.jump(r.x + r.w / 2 - 3, r.y + r.h); }
    this.p.oxygen = this.maxOxygen;
    this.p.power = this.maxPower;
  }
  buyTicket(): boolean {
    if (this.p.ticket || this.p.credits < 500) return false;
    this.p.credits -= 500;
    return (this.p.ticket = true);
  }
  /** One dish per trip, a different one each time. */
  get menu(): { id: number; price: number } {
    const id = ID[['Moonmilk', 'Royal jelly', 'Upcap', 'Amber wax', 'Shrinkcap', 'Blackcap'][Math.floor(hash(this.p.trips, 8, this.p.seed) * 6)]];
    return { id, price: Math.round(ITEMS[id].price * 1.4) };
  }
  dine(): boolean {
    const { id, price } = this.menu;
    if (this.p.dined === this.p.trips || this.p.credits < price || !this.take(id)) return false;
    this.p.credits -= price;
    this.p.dined = this.p.trips;
    return true;
  }

  // ---- sealed cabins
  private doorCells(k: number): [number, number][] {
    const r = this.world.cabins[k];
    return r ? [r.x - 1, r.x + r.w].flatMap((x) => [1, 2, 3].map((d): [number, number] => [x, r.y + d]).filter(([a, b]) => this.world.get(a, b) === DOOR)) : [];
  }
  /** The closed door next to the machine, or -1. */
  door(): number {
    const p = this.p;
    return this.world.cabins.findIndex((r) => Math.abs(p.y - r.y - r.h) < 2.5 && p.x > r.x - 5 && p.x < r.x + r.w + 5 && this.doorCells(this.world.cabins.indexOf(r)).some(([x]) => Math.abs(x + 0.5 - p.x) < 2.6));
  }
  openDoor(): boolean {
    const k = this.door(), key = ID['Access key'];
    if (k < 0 || !this.p.cargo[key]) return false;
    if (!--this.p.cargo[key]) delete this.p.cargo[key];
    for (const [x, y] of this.doorCells(k)) this.world.set(x, y, AIR);
    this.p.cabins.push(k);
    this.p.coins += 7;
    this.say('coins');
    this.emit({ e: 'door' });
    return true;
  }

  /** Growing back in a tight spot: the ground gives in first, if the drill could break it. */
  private makeRoom(): boolean {
    const p = this.p, w = this.world, list: [number, number][] = [];
    p.x = Math.max(this.hw, Math.min(W - this.hw, p.x));
    for (const x of [p.x, Math.round(p.x)]) {
      list.length = 0;
      for (let cy = Math.floor(p.y - this.tall + EPS); cy <= Math.floor(p.y - EPS); cy++) for (let cx = Math.floor(x - this.hw + EPS); cx <= Math.floor(x + this.hw - EPS); cx++) if (w.solid(cx, cy)) list.push([cx, cy]);
      if (list.some(([a, b]) => this.hardness(a, b) > p.parts.drill + 1)) continue;
      p.x = x;
      for (const [a, b] of list) this.open(a, b);
      return true;
    }
    return false;
  }

  private box(x: number, y: number): boolean {
    for (let cy = Math.floor(y - this.tall + EPS); cy <= Math.floor(y - EPS); cy++) {
      for (let cx = Math.floor(x - this.hw + EPS); cx <= Math.floor(x + this.hw - EPS); cx++) if (this.world.solid(cx, cy)) return true;
    }
    return false;
  }

  private move(i: Input) {
    const p = this.p, w = this.world, powered = p.power > 0;
    let dir = (i.right ? 1 : 0) - (i.left ? 1 : 0);
    if (this.wrap) {
      if (dir && dir !== this.wrap.last) { this.wrap.last = dir; this.wrap.shakes++; }
    }
    if (dir) this.face = dir;
    const under = w.get(Math.floor(p.x), Math.floor(p.y - 0.9)), feet = w.get(Math.floor(p.x), Math.floor(p.y - 0.1));
    this.wet = under === BRINE || under === LAVA;
    this.warm = Math.max(0, this.warm - DT);
    this.cool = Math.max(0, this.cool - DT);
    if ((under === LAVA || feet === LAVA) && p.look.m !== 'hat') { this.say('lava'); this.warm = 3; if (this.safe <= 0) { this.emit({ e: 'sizzle' }); this.hurt(); this.safe = 2.6; this.vy = -13; this.shore = this.findShore(); this.toShore = 1.1; } }
    this.toShore = Math.max(0, this.toShore - DT);
    const wall = (s: number) => this.box(p.x + s * 0.06, p.y - 0.02);
    const drag = (p.look.d === 'diver' && !this.wet ? 0.85 : 1) * (p.look.d === 'weaver' ? 0.92 : p.look.d === 'golem' ? 0.9 : 1) * (this.wet && p.look.d !== 'diver' ? 0.65 : 1) * (this.slow > 0 || this.wrap ? 0.4 : 1) * (this.p.returned < WORKERS && p.y > WALL && w.inHive(p.x, p.y - 1) ? 0.55 : 1);
    const shaft = p.y > WALL && this.flip <= 0 && w.lifts.some((l) => Math.abs(l.x + 0.5 - p.x) < 0.9 && p.y > l.y0 + 1.9 && p.y < l.y1 + 0.2);

    // where the drill points
    const up = this.flip > 0; // an upcap: the ceiling is the floor
    let want: 'down' | 'side' | 'up' | null = null;
    if (!this.wrap && powered) {
      if (i.down && !i.up && this.ground) want = up ? 'up' : 'down';
      else if (dir && wall(dir) && (this.ground || i.up || this.wet || shaft || this.hovering(i))) want = 'side';
      else if (i.up && !up && this.box(p.x, p.y - 0.04) && this.gap(p.y - 0.04) === null) want = 'up';
    }
    const cells: [number, number][] = [];
    const mid = this.tiny > 0 ? Math.floor(p.x) + 0.5 : Math.max(1, Math.min(W - 1, Math.round(p.x)));
    if (want === 'down' || want === 'up') {
      const r = want === 'down' ? Math.floor(p.y + 0.05) : Math.floor(p.y - this.tall - 0.05);
      for (const cx of this.tiny > 0 ? [mid - 0.5] : [mid - 1, mid]) if (w.solid(cx, r)) cells.push([cx, r]);
      if (want === 'up' && !up && p.parts.drill < 4 && !cells.every(([a, b]) => isSoft(w.get(a, b)))) cells.length = 0;
    } else if (want === 'side') {
      const c = Math.floor(p.x + dir * (this.hw + 0.1)), r = Math.floor(p.y - 0.05);
      for (const cy of this.tiny > 0 ? [r] : [r, r - 1]) if (w.solid(c, cy)) cells.push([c, cy]);
      if (Math.floor(p.y - this.tall + EPS) < r - 1 && w.solid(c, r - 2)) cells.push([c, r - 2]);
    }
    const same = cells.length > 0 && this.dig.dir === want && this.dig.cells.some(([a, b]) => cells.some(([c, d]) => a === c && b === d));
    if (!same) this.dig = { dir: cells.length ? want : null, k: 0, cells };
    else this.dig.cells = cells;
    if (cells.length) this.drill(dir);

    // sideways
    const speed = 6.5 * drag;
    const target = this.dig.dir ? 0 : this.toShore > 0 && !dir ? this.shore * 7.5 : dir * speed;
    const turn = p.look.m === 'island' ? 0.35 : 0.9;
    this.vx += Math.max(-turn, Math.min(turn, target - this.vx));
    if (this.dig.dir === 'down' || this.dig.dir === 'up') this.vx = Math.max(-3, Math.min(3, (mid - p.x) * 10));

    // up and down
    const legs = p.look.m === 'spider' && (wall(1) || wall(-1));
    this.climbing = legs && i.up;
    this.jets = false;
    if (up) {
      if (i.up && powered) { this.jets = true; this.use(this.jetDraw); this.vy = Math.min(8, this.vy + 34 * DT); } else this.vy = Math.max(-13, this.vy - 27 * DT);
    } else if (shaft && !(i.down && !i.up)) { this.vy += ((i.up && this.dig.dir !== 'side' ? -11 : 0) - this.vy) * 0.12; this.say('liftUp'); } else if (this.climbing) this.vy = this.dig.dir === 'side' ? 0 : -6.5;
    else if (this.hovering(i)) { this.vy *= 0.8; this.hover -= DT; this.use(this.jetDraw / 2); this.jets = true; } else if (i.up && powered) {
      this.jets = true;
      this.use(this.jetDraw);
      const top = this.wet ? Math.min(8, this.climb) : this.climb;
      this.vy = this.dig.dir === 'side' ? this.vy * 0.7 : Math.max(-top, this.vy - (this.vy > 0 ? 70 : 34) * DT);
    } else if (legs && !this.ground && !i.down) this.vy = Math.min(this.vy + 26 * DT, 2.5);
    else this.vy = Math.min(this.vy + (this.wet ? 9 : 27) * DT, this.wet ? (i.down ? 6 : 2.6) : !i.down && p.look.m === 'bee' ? 8 : !i.down && p.look.m === 'island' ? 5 : !i.down && p.look.d === 'stardust' ? 10 : 17);

    this.springs(i);

    // slide along walls, one axis at a time
    let nx = Math.max(this.hw, Math.min(W - this.hw, p.x + this.vx * DT));
    if (this.box(nx, p.y) && !this.ground && dir) { // flying past the mouth of a side tunnel
      for (let d = 0.08; d < 0.6; d += 0.08) for (const s of [-d, d]) if (!this.box(nx, p.y + s) && !this.box(p.x, p.y + s)) { p.y += Math.sign(s) * Math.min(d, 6 * DT); this.vy *= 0.6; nx = p.x; d = 1; break; }
    }
    if (this.box(nx, p.y)) {
      nx = this.vx > 0 ? Math.floor(p.x + this.hw - EPS) + 1 - this.hw : Math.floor(p.x - this.hw + EPS) + this.hw;
      if (Math.abs(nx - p.x) > 0.2 || this.box(nx, p.y)) nx = p.x;
      this.vx = 0;
    }
    p.x = nx;
    const ny = p.y + this.vy * DT;
    if (this.box(p.x, ny) && ((this.vy < 0 && i.up) || (this.vy > 0 && i.down)) && this.slip(ny)) return;
    if (this.box(p.x, ny)) {
      if (this.vy > 0) { p.y = Math.max(p.y, Math.floor(ny)); if (this.box(p.x, p.y)) p.y = Math.floor(p.y); this.ground = true; } else { p.y = Math.min(p.y, Math.ceil(ny - this.tall) + this.tall); this.ground = up; }
      this.vy = 0;
    } else { p.y = ny; this.ground = this.box(p.x, p.y + (up ? -0.03 : 0.03)) || this.onIce; }
    if (p.y < -7) { p.y = -7; this.vy = Math.max(0, this.vy); }
    if (this.ground) this.hover = Math.min(4, this.hover + DT * 2);
    if (this.ground && p.y > STACKS) this.panes(); else this.crack = 0;
  }

  private shore = 1; private toShore = 0;
  /** The closer side of the lava pool: 1 is right, -1 is left. */
  private findShore(): number {
    const y = Math.floor(this.p.y - 0.1), x = Math.floor(this.p.x);
    for (let d = 1; d < 30; d++) for (const s of [1, -1]) if (this.world.get(x + s * d, y) !== LAVA && this.world.get(x + s * d, y) !== AIR) return s;
    return 1;
  }
  private crack = 0;
  /** Thin glass shelves hold the machine for a moment, not longer. */
  private panes() {
    const p = this.p, w = this.world, r = Math.floor(p.y + 0.05), under: [number, number][] = [];
    for (let x = Math.floor(p.x - this.hw + EPS); x <= Math.floor(p.x + this.hw - EPS); x++) if (w.solid(x, r)) under.push([x, r]);
    if (!under.length || under.some(([x, y]) => w.get(x, y) !== PANE)) { this.crack = 0; return; }
    if (this.crack === 0) this.emit({ e: 'ice' });
    if ((this.crack += DT) < 0.7) return;
    this.crack = 0;
    for (const [x, y] of under) this.open(x, y);
    this.say('pane');
  }
  private onIce = false;
  /** Mushroom caps and jump pads throw the machine up, spore vents lift it, and a frozen creature is a step. */
  private springs(i: Input) {
    const p = this.p, w = this.world;
    this.onIce = false;
    if (this.flip > 0 || i.down) return;
    for (const f of this.foes) {
      const top = f.y - FOES[f.kind].h;
      if (!f.frozen || this.vy < 0 || Math.abs(f.x - p.x) > this.hw + FOES[f.kind].w / 2 || p.y > top + 0.3 || p.y + this.vy * DT < top) continue;
      p.y = top; this.vy = 0; this.onIce = true;
    }
    if (p.y < 60) return;
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let y = cy - 1; y <= cy + 10; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        const d = x < 0 || x >= W || y >= H ? 0 : w.deco[y * W + x];
        if (d < 6 || !w.solid(x, y + 1)) continue;
        const dx = Math.abs(x + 0.5 - p.x);
        if (d === 8) {
          let clear = dx < 1.3 && p.y < y + 1.1;
          for (let k = cy; clear && k <= y; k++) if (w.solid(x, k)) clear = false;
          if (clear) { this.vy = Math.max(-6.5, this.vy - 62 * DT); this.say('vent'); }
          continue;
        }
        const top = y + 1 - (d === 9 ? 1.3 : 2.95), half = d === 6 ? 1.5 : d === 7 ? 1 : 0.6;
        if (this.vy > 2 && dx < half + this.hw * 0.7 && p.y <= top + 0.05 && p.y + this.vy * DT > top) { this.vy = d === 9 ? -19 : -14.5; this.emit({ e: 'bounce' }); }
      }
    }
  }

  /** How far to slide to fit an opening at height ny. Null when there is none. */
  private gap(ny: number): number | null {
    for (let d = 0.04; d < 0.9; d += 0.04) {
      for (const s of [-d, d]) {
        const x = this.p.x + s;
        if (x >= this.hw && x <= W - this.hw && !this.box(x, ny) && !this.box(x, this.p.y)) return s;
      }
    }
    return null;
  }

  /** The machine is almost as wide as its shafts, so it slides into an opening that is nearly lined up. */
  private slip(ny: number): boolean {
    const s = this.gap(ny);
    if (s === null) return false;
    this.p.x += Math.sign(s) * Math.min(Math.abs(s), 7 * DT);
    this.vy *= 0.7;
    this.vx = 0;
    return true;
  }

  private hovering(i: Input) { return this.p.parts.jets >= 2 && i.up && i.down && !this.ground && this.hover > 0 && this.p.power > 0; }
  private use(perSecond: number) { if (this.has('power')) this.p.power = Math.max(0, this.p.power - perSecond * DT * (this.p.look.m === 'hat' ? 1.1 : 1)); }

  hardness(x: number, y: number): number {
    const t = this.world.get(x, y);
    if (t === PLATE || t === DOOR) return 99;
    if (y >= BOTTOM || t === SOIL) return y >= SKY ? 99 : 1;
    if (y >= SKY && y < SKY + 9) return this.p.heated ? 7 : 99;
    if (y >= SKY) return 5;
    if (y >= WALL && y < WALL + 9) return this.p.lining ? 5 : 99;
    if (y >= STACKS && y < STACKS + 9) return this.p.tungsten ? 7 : 99;
    if (y >= STACKS) return t === PANE ? 1 : 7;
    if (y >= FURNACE && y < FURNACE + 9) return this.p.boron ? 6 : 99;
    if (y >= STACKS - 34 && y < STACKS - 31 && !this.p.arch) return 99; // his padlock, across the whole deck
    if (y >= FURNACE) return t === CLOUD || this.world.inStorm(x, y) ? 4 : 6;
    if (y >= WALL) return t === WAX || this.world.inHive(x, y) ? 3 : 5;
    if (t === PRESS) return this.p.ribs && this.p.fish && x >= 0 && x < W && y < WALL ? 3 : 99;
    if (isSoft(t)) return 1;
    if (t === FLESH || (isOre(t) && this.world.inCap(x, y))) return 2;
    return t === DEAD ? (this.p.rebreather ? 2 : 99) : t === SOIL ? 1 : this.world.zone(x, y) + 1;
  }

  private drill(dir: number) {
    const d = this.dig, L = this.p.parts.drill;
    const hard = Math.max(...d.cells.map(([x, y]) => this.hardness(x, y)));
    if (hard > L + 1) {
      const soft = d.cells.filter(([x, y]) => this.hardness(x, y) <= L + 1);
      if (!soft.length || d.dir !== 'side') {
        d.k = 0;
        if ((this.hint -= DT) <= 0) { this.hint = 0.5; this.emit({ e: 'clink', x: d.cells[0][0] + 0.5, y: d.cells[0][1] + 0.5 }); if (this.world.get(d.cells[0][0], d.cells[0][1]) === DEAD) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('gate', false); } } else if (this.world.get(d.cells[0][0], d.cells[0][1]) === PRESS && d.cells[0][1] < WALL && d.cells[0][0] > 0 && d.cells[0][0] < W - 1) { if (this.time > this.warned + 14) { this.warned = this.time; this.say(this.p.fish ? 'crush' : 'fishFirst', false); } } else if (d.cells[0][1] >= WALL && d.cells[0][1] < WALL + 9 && !this.p.lining) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('lining', false); } } else if (d.cells[0][1] >= FURNACE && d.cells[0][1] < FURNACE + 9 && !this.p.boron) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('boron', false); } } else if (d.cells[0][1] >= STACKS - 34 && d.cells[0][1] < STACKS - 31 && !this.p.arch) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('archFirst', false); } } else if (d.cells[0][1] >= STACKS && d.cells[0][1] < STACKS + 9 && !this.p.tungsten) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('tungsten', false); } } else if (d.cells[0][1] >= SKY && d.cells[0][1] < SKY + 9 && !this.p.heated) { if (this.time > this.warned + 14) { this.warned = this.time; this.say('heated', false); } } else if (d.cells[0][1] >= STACKS && hard < 99) this.say('hard6'); else if (d.cells[0][1] >= FURNACE && hard < 99) this.say('hard5'); else if (d.cells[0][1] >= WALL && hard < 99) this.say('hard4'); else if (hard < 99) this.say(this.zone === 3 ? 'hard3' : 'hard'); }
        if (!soft.length) return;
        if (d.dir !== 'side') return;
      }
      d.cells = soft;
    }
    this.warm = 3;
    const cold = this.freeze > 0 ? 1.6 : 1;
    d.k += (this.p.skills.includes('hands') ? 1.2 : 1) * (this.p.look.m === 'crystal' ? 0.9 : 1) * DT / ((0.27 * (1 + 0.3 * (Math.min(hard, L + 1) - 1)) * cold) / (1 + 0.45 * (L - 1)));
    this.use(DRAW.drill);
    if (d.k < 1) return;
    for (const [x, y] of d.cells) this.open(x, y);
    this.show('power');
    if (d.dir === 'down') this.vy = Math.max(this.vy, 9); else if (d.dir === 'up') this.vy = Math.min(this.vy, -7); else this.vx = dir * 6;
    this.dig = { dir: null, k: 0, cells: [] };
  }

  /** Breaks one block and gives what was in it. */
  private open(x: number, y: number) {
    const w = this.world, t = w.get(x, y);
    w.dig(x, y);
    this.emit({ e: 'dug', x, y, t });
    if (this.world.zone(x, y) === 3 && y < WALL && !w.inRoom(x, y)) { const cap = w.inCap(x, y); if (cap || hash(x, y, this.p.trips) < 0.3) this.grow.set(y * W + x, this.time + (cap ? 40 : 70)); }
    if (!isOre(t)) return;
    const id = t - ORE;
    if (id === POD) return this.pod(x, y);
    if (id === ID['Crew log'] && this.p.logs < LOGS.length) { this.p.logs++; this.emit({ e: 'log', n: this.p.logs - 1 }); return; }
    this.emit({ e: 'ore', x: x + 0.5, y: y + 0.5, id });
    if (id === ID['Solid lightning'] && w.inStorm(x, y)) this.unfreeze(x, y);
    if (!this.take(id)) this.loose.push({ x: x + 0.5, y: y + 0.6, vy: -3, id });
    if (id === ID['Methane ice'] && this.p.mood === 'warm' && hash(x, y, this.p.trips) < 0.3) this.boom(x + 0.5, y + 0.5);
  }

  take(id: number, n = 1): boolean {
    const c = this.p.cargo, have = c[id] ?? 0;
    if (this.usedSlots - Math.ceil(have / PER_SLOT) + Math.ceil((have + n) / PER_SLOT) > this.maxSlots) {
      if (this.p.parts.cargo >= 4 && this.p.sent !== this.p.trips && !this.docked) { // the hold closes its lid and flies home
        this.p.sent = this.p.trips;
        this.unload();
        this.emit({ e: 'note', text: 'The full hold closed its lid, said goodbye and flew home. It does that once per trip.' });
        return this.take(id, n);
      }
      this.say('full');
      return false;
    }
    c[id] = have + n;
    this.show('cargo');
    this.say('first');
    return true;
  }

  /** The ground of the Bloom closes again behind you. It stays soft. */
  private regrow() {
    if (!this.grow.size) return;
    for (const [k, at] of this.grow) {
      if (at > this.time) continue;
      const x = k % W, y = (k / W) | 0;
      if (Math.hypot(x + 0.5 - this.p.x, y - this.p.y) < 6) { this.grow.set(k, this.time + 6); continue; }
      this.grow.delete(k);
      if (this.world.get(x, y) !== AIR) continue;
      this.world.set(x, y, GROWTH);
      this.emit({ e: 'grow', x, y, hedge: false });
      this.say('grow');
    }
  }

  /** Take enough from each of the six bolts, and the storm remembers what it was doing. */
  private unfreeze(x: number, y: number) {
    const p = this.p, k = this.world.storm.bolts.findIndex((b) => b.some(([a, c]) => a === x && c === y));
    if (k < 0 || p.storm) return;
    p.bolts[k]++;
    const done = p.bolts.filter((n) => n >= 3).length;
    if (done >= 4) this.say('storm4');
    if (done >= 6) { p.storm = true; this.say('stormOn'); this.emit({ e: 'thud' }); }
  }
  private lightning() {
    const p = this.p;
    if (p.storm && p.y > FURNACE && this.world.inStorm(p.x, p.y - 1) && Math.floor(this.time * 1.1) !== Math.floor((this.time - DT) * 1.1)) this.strikes.push({ x: p.x + (hash(Math.floor(this.time * 7), 1) - 0.5) * 9 + this.vx * 0.5, y: p.y, t: 0.9 });
    for (const s of this.strikes) if ((s.t -= DT) <= 0) { this.emit({ e: 'strike', x: s.x, y: s.y }); if (Math.abs(s.x - p.x) < this.hw + 0.5) this.hurt(s); }
    this.strikes = this.strikes.filter((s) => s.t > 0);
  }

  /** Uses one piece from the cargo hold. Returns what happened, or null when it would be wasted. */
  eat(id: number): string | null {
    const p = this.p, n = ITEMS[id].name, long = p.look.d === 'witch' ? 2 : 1;
    if (!p.cargo[id]) return null;
    let out: string | null = null;
    if (n === 'Biogel' && p.hull < this.maxHull) { p.hull++; out = 'The gel crawled into a dent and pushed it out.'; }
    if (n === 'Moonmilk' && (p.hull < this.maxHull || p.power < this.maxPower - 30)) { p.hull = this.maxHull; p.power = Math.min(this.maxPower, p.power + 60); out = 'Moonmilk. The machine purrs. It did not do that before.'; }
    if (n === 'Shrinkcap') { this.tiny = 30 * long; out = `You are tiny. ${30 * long} seconds.`; }
    if (n === 'Upcap') { this.flip = 15 * long; this.ground = false; out = `Up is down. ${15 * long} seconds. Press down to drill into the ceiling.`; }
    if (n === 'Bouncecap' && this.ground && !this.flip && p.y > 1) {
      const x = Math.floor(p.x), y = Math.floor(p.y - 0.1);
      p.pads.push([x, y]);
      this.world.deco[y * W + x] = 9;
      if (p.pads.length > 12) { const [a, b] = p.pads.shift()!; this.world.deco[b * W + a] = 0; }
      out = 'A jump pad. Land on it.';
    }
    if (n === 'Blackcap' && p.rad > 0.05) { p.rad = 0; out = 'The blackcap ate the radiation, and burped.'; }
    if (n === 'Amber wax' && p.hull < this.maxHull) { p.hull = Math.min(this.maxHull, p.hull + 2); out = 'The wax ran into the dents and went hard. It smells of summer.'; }
    if (n === 'Royal jelly' && (p.hull < this.maxHull || p.oxygen < this.maxOxygen - 60)) { p.hull = this.maxHull; p.oxygen = this.maxOxygen; out = 'Royal jelly. For a moment you feel you own the place.'; }
    if (n === 'Singing comb') { const near = this.foes.filter((f) => !f.calm && !BOSSES.includes(f.kind) && Math.hypot(f.x - p.x, f.y - p.y) < 16); if (near.length) { for (const f of near) f.frozen = 8; out = 'The comb sings. Everybody stops to listen.'; } }
    if (n === 'Solid lightning' && p.power < this.maxPower - 40) { p.power = this.maxPower; out = 'The whole battery, at once. Your hair is standing up, and so is the machine\'s.'; }
    if (n === 'Hanging rain') { this.cool = 60 * long; out = `It rains on you, and only on you, for ${60 * long} seconds. The slimes cannot see you.`; }
    if (n === 'Frozen flame' && this.zone > 0) { this.cool = 120 * long; out = 'You hold a flame made of ice. It is very warm. The heater goes to sleep.'; }
    if (n === 'Quantum salt' && !this.docked && p.y > 5) {
      if (!--p.cargo[id]) delete p.cargo[id];
      const at: [number, number] = [p.x, p.y];
      this.goHome();
      p.mark = at;
      return 'You are at the ship. You are also still down there, a little. Use the button in the ship to become one person again.';
    }
    if (n === 'Thunder in a jar') { this.safe = Math.max(this.safe, 0.5); this.boom(p.x, p.y - 0.9, 3.6); out = 'You opened the jar. It said what it had to say.'; }
    if (out && !--p.cargo[id]) delete p.cargo[id];
    if (out) this.emit({ e: 'click' });
    return out;
  }

  private pod(x: number, y: number) {
    this.p.pods++;
    this.emit({ e: 'puff', x: x + 0.5, y: y + 0.5 });
    if (this.p.pods === 2 && !this.p.drivers.includes('explorer')) return this.unlock('explorer');
    const r = hash(x, y, this.p.seed);
    if (r < 0.4) { const c = 40 + Math.floor(r * 200); this.pay(c); this.emit({ e: 'note', text: `Cargo pod: ${c} credits in an envelope marked "biscuits".` }); } else if (r < 0.7) {
      let n = 0;
      while (n < 5 && this.take(ID['Airstone'])) n++;
      this.emit({ e: 'note', text: `Cargo pod: ${n} airstone, wrapped in a tea towel.` });
    } else {
      this.p.oxygen = Math.min(this.maxOxygen, this.p.oxygen + 90);
      this.p.power = Math.min(this.maxPower, this.p.power + 40);
      this.emit({ e: 'note', text: 'Cargo pod: a full air bottle and a warm battery.' });
    }
  }

  unlock(id: MachineId | DriverId) {
    const list = (id in MACHINES ? this.p.machines : this.p.drivers) as string[];
    if (list.includes(id)) return;
    list.push(id);
    this.emit({ e: 'unlock', id });
  }

  pay(n: number) { this.p.credits += n; if (n > 0) this.show('credits'); }

  // ---- air, power, cold
  private gauges() {
    const p = this.p;
    if (this.docked) {
      if (p.tripOn) this.dock();
      p.oxygen = this.maxOxygen; p.power = this.maxPower; p.hull = this.maxHull; this.gasp = 0; this.freeze = 0;
      return;
    }
    if (p.y > 3 && !p.tripOn) this.depart();
    const room = this.world.inRoom(p.x, p.y - 0.5);
    if ((p.camp && room === 'camp') || (p.words.length >= 3 && room === 'murmur') || (p.quarters && room === 'quarters') || (p.reactor && room === 'reactor') || (p.said.includes('tree') && room === 'tree') || room === 'mint' || room === 'cabin') { this.rest(); if (p.badges && room === 'quarters' && !p.soup) { p.soup = true; this.rest(); } return; }
    if (p.look.m === 'cap' && !p.healed && this.has('hull') && p.hull < this.maxHull && this.safe <= 0 && hash(Math.floor(this.time), 3) < 0.1) { p.healed = true; p.hull++; this.emit({ e: 'note', text: 'The Toadstool grew over a dent. One hit repaired.' }); }
    if (p.reactor && this.zone === 5) p.power = Math.min(this.maxPower, p.power + 0.45 * DT); // the Quiet Reactor feeds the whole furnace
    this.use(DRAW.idle + this.heatDraw);
    if (p.parts.hull >= 3 && this.has('hull') && p.hull < this.maxHull && Math.floor(this.time / 40) !== Math.floor((this.time - DT) / 40)) p.hull++;
    if (this.has('rad') && Math.floor(this.time * 6) !== Math.floor((this.time - DT) * 6)) {
      let hot = 0;
      for (let y = -4; y <= 2; y++) for (let x = -3; x <= 3; x++) if (this.world.get(Math.floor(p.x) + x, Math.floor(p.y) + y) === HOT) hot++;
      if (hot) { p.rad = Math.min(4, p.rad + Math.min(0.009, hot * 0.0007) * (p.tungsten ? 0.15 : p.boron ? 0.3 : p.lining ? 0.5 : 1)); if (p.hull > this.maxHull) p.hull = this.maxHull; if (p.rad > 0.3) this.say('dose'); }
    }
    if (this.has('oxygen') && p.y > 1) {
      const inside = this.world.get(Math.floor(p.x), Math.floor(p.y - 1)) !== PRESS && this.inGate();
      p.oxygen = Math.max(0, p.oxygen - DT * (inside && !p.rebreather ? 25 : 1));
      if (p.oxygen < this.maxOxygen / 2) this.say('half');
      if (p.oxygen <= 0) {
        if (this.gasp === 0) this.say('noAir', false);
        if ((this.gasp += DT) > LAST_BREATH) return this.die('air');
      } else this.gasp = 0;
    }
    if (p.power <= 0 && this.has('power')) {
      this.say('noPower');
      if (this.has('heat') && p.y > 60 && p.mood !== 'warm' && (this.freeze += DT) > 20) { this.freeze = 0.01; this.hurt(); }
    } else this.freeze = 0;
  }

  /** Dead Air stays dead even where the rock is gone. */
  inGate(): boolean {
    const e = this.world.edges[2][Math.max(0, Math.min(W - 1, Math.floor(this.p.x)))], y = this.p.y - 0.9;
    return y >= e && y < e + GATE_THICK;
  }

  /** Inside the Crush, the grey layer around 1,400 m. */
  inCrush(): boolean {
    const e = this.world.edges[3][Math.max(0, Math.min(W - 1, Math.floor(this.p.x)))], y = this.p.y - 0.9;
    return y >= e && y < e + GATE_THICK;
  }

  rest() {
    const p = this.p;
    p.oxygen = this.maxOxygen; p.power = this.maxPower; p.hull = this.maxHull; this.gasp = 0; this.freeze = 0;
  }

  /** Water ice from the cargo, 20 seconds of air each. */
  breatheIce(): boolean {
    const id = ID['Water ice'], n = this.p.cargo[id] ?? 0;
    if (!n || !this.has('oxygen') || this.p.oxygen >= this.maxOxygen - 1) return false;
    if (n === 1) delete this.p.cargo[id]; else this.p.cargo[id] = n - 1;
    this.p.oxygen = Math.min(this.maxOxygen, this.p.oxygen + ICE_AIR);
    this.emit({ e: 'click' });
    return true;
  }

  lampSwitch() { this.p.lamp = !this.p.lamp; this.emit({ e: 'click' }); }

  /** Quick marker home and back, from a pinch of quantum salt. */
  backToMark(): boolean {
    const m = this.p.mark;
    if (!m || !this.docked) return false;
    this.p.mark = null;
    this.jump(m[0], m[1]);
    if (this.box(this.p.x, this.p.y)) this.makeRoom();
    this.depart();
    return true;
  }

  useScanner(free = false): boolean {
    if (!free) {
      if (!this.p.parts.scanner || this.p.power < 2) return false;
      this.p.power -= 2;
    }
    let best = 0;
    this.scan = null;
    const px = Math.floor(this.p.x), py = Math.floor(this.p.y), R = free ? 16 : this.p.parts.scanner > 1 ? 40 : 24;
    if (!free) this.hint2 = null;
    if (R > 24) {
      const rooms = [...Object.values(this.world.rooms), ...this.world.cabins].map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 })).filter((r) => !this.explored[(Math.floor(r.y) >> 2) * (W / 4) + (Math.floor(r.x) >> 2)] && Math.hypot(r.x - px, r.y - py) < 90);
      this.hint2 = rooms.sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))[0] ?? null;
    }
    for (let y = Math.max(1, py - R); y < Math.min(BOTTOM, py + R); y++) {
      for (let x = Math.max(0, px - R); x < Math.min(W, px + R); x++) {
        const t = this.world.get(x, y);
        if (!isOre(t) || t - ORE === POD) continue;
        const v = ITEMS[t - ORE].price / (12 + Math.hypot(x - px, y - py));
        if (v > best) { best = v; this.scan = { x: x + 0.5, y: y + 0.5, id: t - ORE }; }
      }
    }
    if (!free) this.emit({ e: 'click' });
    return !!this.scan;
  }

  // ---- trips, death
  private depart() {
    this.p.tripOn = true;
    this.seen.clear();
    this.shook.clear();
    if (this.p.mood === 'vein') this.fatVein();
  }

  private dock() {
    const p = this.p;
    p.tripOn = false;
    p.soup = false;
    p.healed = false;
    p.trips++;
    if (p.rad >= 0.05) { p.rad = 0; this.emit({ e: 'note', text: 'Dr. Okonjo hosed the radiation off you. It took a while.' }); }
    this.foes = []; this.shots = []; this.ice = []; this.fight = false; this.wrap = null; this.scan = null;
    for (const [id, n] of Object.entries(p.cargo)) p.store[+id] = (p.store[+id] ?? 0) + n;
    p.cargo = {};
    for (const k of Object.keys(p.market)) { p.market[+k] -= 0.17; if (p.market[+k] <= 0) delete p.market[+k]; }
    const r = hash(p.trips, 5, p.seed);
    p.mood = p.record < 200 ? 'calm' : r < 0.28 ? 'spiders' : r < 0.6 ? 'vein' : r < 0.78 ? 'warm' : 'calm';
    this.emit({ e: 'dock' });
    if (p.graves && !p.truth) this.emit({ e: 'truth' });
  }

  /** A big cluster of the best ore the player can already break, close to an old tunnel. */
  private fatVein() {
    const p = this.p, w = this.world, r = (n: number) => hash(p.trips, n, p.seed);
    const tunnels = [...w.changed.entries()].filter(([k, v]) => v === AIR && k > W * 60);
    if (!tunnels.length) return;
    const deep = tunnels.sort((a, b) => b[0] - a[0]).slice(0, Math.ceil(tunnels.length / 2)), at = deep[Math.floor(r(1) * deep.length)][0];
    const cx = Math.max(6, Math.min(W - 7, (at % W) + (r(2) < 0.5 ? -7 : 7))), cy = (at / W) | 0, z = w.zone(cx, cy);
    const good = ITEMS.map((it, k) => ({ it, k })).filter(({ it, k }) => it.zones.includes(z) && k !== POD && it.name !== 'Seed core').sort((a, b) => b.it.price - a.it.price)[Math.floor(r(3) * 3)];
    for (let y = -2; y <= 2; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x * 0.7, y) < 2.1 && [ROCK, DECK, RED, 203].includes(w.get(cx + x, cy + y))) w.set(cx + x, cy + y, ORE + good.k);
  }

  die(why: string) {
    const p = this.p;
    if (p.perks.includes('nap') && p.napped !== p.trips) { // learned in Cabin Zero: a short nap instead
      p.napped = p.trips;
      p.hull = this.maxHull; p.oxygen = this.maxOxygen; p.power = Math.max(p.power, this.maxPower / 2);
      this.gasp = 0; this.safe = 3;
      this.emit({ e: 'note', text: 'You nodded off for eleven minutes, and woke up again. The others taught you that.' });
      return;
    }
    if (p.last) { p.over = true; p.hull = 1; this.emit({ e: 'over' }); return; }
    if (p.rider) { p.rider = false; this.emit({ e: 'note', text: 'Ambrose walked home. He says he knows a short cut, and will not say where.' }); }
    p.wrecks.push({ x: p.x, y: p.y, copy: p.copy, bag: p.cargo });
    if (p.wrecks.length > 3) for (const [id, n] of Object.entries(p.wrecks.shift()!.bag)) p.grave[+id] = (p.grave[+id] ?? 0) + n; // IRIS tows it away
    p.cargo = {};
    p.copy++;
    this.goHome();
    this.emit({ e: 'dead', why });
  }

  /** The rescue rope: you come home, the cargo does not. */
  rescue() {
    if (this.docked || this.p.y < 1) return;
    this.p.cargo = {};
    this.goHome();
    this.emit({ e: 'note', text: 'The rope pulled you up. The cargo is still down there somewhere, in small pieces.' });
  }

  /** Back at the ship, repaired and refilled. */
  goHome() {
    this.jump(SHIP_X - 5, 0);
    if (this.p.tripOn) this.dock();
    this.rest();
  }
  jump(x: number, y: number) {
    this.p.x = x; this.p.y = y; this.vx = this.vy = 0; this.wrap = null; this.dig = { dir: null, k: 0, cells: [] };
    this.foes = []; this.shots = []; this.ice = []; this.fight = false; this.gasp = 0; this.freeze = 0; this.slow = 0; this.scan = null; this.bolts = []; this.tiny = 0; this.flip = 0; this.strikes = []; this.cool = 0; this.hint2 = null;
    this.reveal();
  }
  /** The lift between the ship and Camp Tallow, and the root that Murmur grew. */
  lift(to: 'camp' | 'murmur' | 'quarters' | 'reactor' | 'tree' | 'ship' = this.docked ? 'camp' : 'ship') {
    if (to === 'ship') return this.goHome();
    const c = this.world.rooms[to], start = this.docked;
    this.jump(c.x + c.w / 2 - 2, c.y + c.h);
    if (start) this.depart();
  }

  hurt(from?: { x: number }) {
    if (this.safe > 0) return;
    this.safe = 1.6;
    this.emit({ e: 'hit' });
    if (from) { this.vx = Math.sign(this.p.x - from.x || 1) * 9; this.vy = Math.min(this.vy, -4); }
    if (!this.has('hull')) { this.show('hull'); return; } // the first hit only shows the gauge
    if (--this.p.hull <= 0) this.die('hull');
  }

  private milestones() {
    const p = this.p, y = p.y, z = this.zone;
    if (y > 10) this.show('depth');
    if (y > 60) this.show('oxygen');
    if (z >= 1) { this.show('heat'); this.say('z1'); }
    if (y > 560) this.say('hum');
    if (y > this.world.edges[2][Math.floor(p.x)] - 7 && y < 760 && !p.rebreather) { if (!p.said.includes('gate')) this.warned = this.time; this.say('gate'); }
    if (this.inGate() && p.rebreather) this.say('gateIn');
    if (z >= 2 && !this.inGate() && y > this.world.edges[2][Math.floor(p.x)] + GATE_THICK) { this.say('z2'); if (y > this.world.rooms.camp.y - 16) this.say('tallow'); }
    if (y > 1100) this.say('sea');
    if (y > 1250) this.say('signal');
    if (!p.fish && !this.fight && y >= FISH && z === 2) this.meetFish();
    if (z < 3 && y > this.world.edges[3][Math.floor(p.x)] - 5 && !p.said.includes('crush') && p.fish) { this.warned = this.time; this.say('crush'); }
    if (this.inCrush() && p.ribs) this.say('crushIn');
    if (z === 3 && !this.inCrush() && y > this.world.edges[3][Math.floor(p.x)] + GATE_THICK) {
      this.say('z3');
      if (Math.abs(y - 1790) < 60 && p.words.length < 1) this.say('radioVoice');
      if (this.world.inCap(p.x, y - 1)) this.say('cap');
      if (y > 2060) this.say('geiger');
    }
    if (y > 2060) this.show('rad');
    if (y > WALL - 5 && !p.said.includes('deck')) { this.say('deck'); this.emit({ e: 'end', at: 'deck' }); }
    if (z === 4 && y > WALL + 10) {
      this.say('z4');
      if (y > TRACKS[0] - 40 && y < TRACKS[0] + 20) this.say('rails');
      if (this.world.inHive(p.x, y - 1)) this.say('hive');
      if (y > FURNACE - 5 && !p.said.includes('bell')) { this.say('bell'); this.emit({ e: 'end', at: 'bell' }); }
    }
    if (z === 5 && y > FURNACE + 10) {
      this.say('z5');
      if (this.world.inStorm(p.x, y - 1)) this.say('frozen');
      if (y > TRACKS[1] - 30 && y < TRACKS[1] + 12) this.say('lineB');
      if (y > STACKS - 40 && !p.arch) this.say('archFirst');
      if (y > STACKS - 6 && p.arch && !p.said.includes('glass')) { this.say('glass'); this.emit({ e: 'end', at: 'glass' }); }
    }
    p.record = Math.max(p.record, this.depth);
    const room = this.world.inRoom(p.x, y - 0.5);
    if (room === 'reactor' && !p.reactor && !this.foes.some((f) => f.kind === 'slime' && Math.abs(f.x - p.x) < 20) && !this.met.has('slime')) {
      this.met.add('slime');
      const r = this.world.rooms.reactor;
      for (const x of [r.x + 3, r.x + r.w - 3]) this.foes.push({ kind: 'slime', x, y: r.y + r.h, vx: 0, vy: 0, hp: FOES.slime.hp, mode: 'walk', t: 1, flip: false, home: 0, hurt: 0 });
    }
    if (room === 'arch' && !p.arch && !this.foes.some((f) => f.kind === 'arch')) {
      const r = this.world.rooms.arch;
      this.foes = this.foes.filter((f) => BOSSES.includes(f.kind));
      this.foes.push({ kind: 'arch', x: r.x + r.w / 2, y: r.y + 7.5, vx: 0, vy: 0, hp: FOES.arch.hp, mode: 'sit', t: 0, flip: true, home: 0, hurt: 0, calm: true });
      if (!this.met.has('arch')) { this.met.add('arch'); this.emit({ e: 'boss', kind: 'arch', what: 'meet' }); }
    }
    if (z === 7 && y > SKY + 8) {
      this.say('z7');
      if (y > 5120) this.say('sig4');
      if (y > 5420) this.say('sig5');
      if (y > BOTTOM - 40) this.say('bottom');
    }
    if (room === 'one' && !this.foes.some((f) => f.kind === 'one')) {
      const r = this.world.rooms.one;
      this.foes = [{ kind: 'one', x: p.x < r.x + r.w / 2 ? r.x + r.w - 9 : r.x + 9, y: r.y + r.h, vx: 0, vy: 0, hp: FOES.one.hp, mode: 'sit', t: 0, flip: p.x < r.x + r.w / 2, home: 0, hurt: 0, calm: true }];
      if (p.one === 'new' && !this.met.has('one')) { this.met.add('one'); this.emit({ e: 'boss', kind: 'one', what: 'meet' }); }
    }
    if (z === 6 && y > STACKS + 10) {
      this.say('z6');
      if (y > TRACKS[2] - 30 && y < TRACKS[2] + 12) this.say('lineC');
      if (y > 4060) this.say('sig1');
      if (y > 4480) this.say('sig2');
      if (y > 4690) this.say('sig3');
      if (y > SKY - 6 && !p.said.includes('frost')) { this.say('frost'); this.emit({ e: 'end', at: 'frost' }); }
    }
    if ((room === 'bertha' || room === 'truffle') && !this.foes.some((f) => f.kind === room)) {
      const r = this.world.rooms[room], bx = p.x < r.x + r.w / 2 ? r.x + r.w - 5 : r.x + 5;
      this.foes.push({ kind: room, x: bx, y: r.y + r.h, vx: 0, vy: 0, hp: FOES[room].hp, mode: 'sit', t: 0, flip: bx > p.x, home: 0, hurt: 0, calm: true });
      if (p[room] === 'new' && !this.met.has(room)) { this.met.add(room); this.emit({ e: 'boss', kind: room, what: 'meet' }); }
    }
  }

  private clearLake(r: Room) {
    for (let y = r.y; y < r.y + r.h; y++) this.world.deco.fill(0, y * W + r.x, y * W + r.x + r.w);
  }
  private inLake(): boolean {
    const r = this.p.lake, p = this.p;
    return !!r && p.x > r.x - 1 && p.x < r.x + r.w + 1 && p.y > r.y - 3 && p.y < r.y + r.h + 1;
  }
  /** Below 1,340 m the floor breaks, wherever you are, and the Old Fish wants to know about your lamp. */
  private meetFish() {
    const p = this.p;
    if (!p.lake) {
      p.lake = this.world.openLake(p.x, p.y);
      this.clearLake(p.lake);
      this.emit({ e: 'lake' });
    }
    if (!this.inLake()) return;
    const r = p.lake;
    this.foes = []; // it scares everybody else away
    this.foes.push({ kind: 'oldfish', x: r.x + r.w / 2, y: r.y + r.h - 1, vx: 0, vy: 0, hp: p.fishHp, mode: 'swim', t: 2.5, flip: false, home: 0, hurt: 0 });
    this.fight = true;
    if (!p.lamp) this.lampSwitch();
    this.say('oldfish', false);
  }

  private reveal() {
    const cx = Math.floor(this.p.x / 4), cy = Math.floor(this.p.y / 4), r = 2;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (x >= 0 && x < W / 4 && y >= 0 && y < H / 4) this.explored[y * (W / 4) + x] = 1;
  }

  // ---- fighting
  private aimAt(i: Input): { x: number; y: number } {
    const ox = this.p.x, oy = this.p.y - 1.1;
    let tx = ox + this.face * 8, ty = oy;
    if (i.aim) { tx = i.aim.x; ty = i.aim.y; } else {
      const f = this.closest(ox, oy, 12);
      if (f) { tx = f.x; ty = f.y - FOES[f.kind].h / 2; }
    }
    const d = Math.hypot(tx - ox, ty - oy) || 1;
    return { x: (tx - ox) / d, y: (ty - oy) / d };
  }
  private closest(x: number, y: number, max: number, skip: Foe[] = []): Foe | null {
    let best: Foe | null = null, bd = max;
    for (const f of this.foes) { const d = Math.hypot(f.x - x, f.y - FOES[f.kind].h / 2 - y); if (!f.calm && !skip.includes(f) && d < bd) { bd = d; best = f; } }
    return best;
  }

  private fire(i: Input, k: 0 | 1) {
    const id = this.p.slots[k];
    if (!i.fire[k] || !id || this.wait[k] > 0) return;
    const g = WEAPONS[id], power = g.power * (this.p.look.d === 'mage' ? 0.9 : 1);
    if (this.p.power < power) return;
    this.wait[k] = g.wait * (this.p.spells.includes('sooner') ? 0.75 : 1);
    this.p.power -= power;
    const a = this.aimAt(i), ox = this.p.x + a.x * 1.3, oy = this.p.y - 1.1 + a.y;
    this.emit({ e: 'shot', w: id });
    this.warm = 3;
    if (id === 'plasma') this.lance(ox, oy, a);
    if (id === 'echo') {
      this.emit({ e: 'pulse', x: this.p.x, y: this.p.y - 1 });
      for (const f of [...this.foes]) if (!f.calm && Math.abs(f.x - this.p.x) < 15 && Math.abs(f.y - this.p.y) < 9) this.strike(f, this.dmg('echo'));
    }
    if (id === 'flare') this.shots.push({ kind: 'flare', x: ox, y: oy, vx: a.x * 15, vy: a.y * 15 - 3, t: 10, stuck: false });
    if (id === 'rivet') this.shots.push({ kind: 'rivet', x: ox, y: oy, vx: a.x * 28, vy: a.y * 28, t: 0.8, stuck: false });
    if (id === 'frost') for (const d of [-0.22, 0, 0.22]) this.shots.push({ kind: 'frost', x: ox, y: oy, vx: (a.x - a.y * d) * 13, vy: (a.y + a.x * d) * 13, t: 0.42, stuck: false });
    if (id === 'magnet') this.hook(ox, oy, a);
    if (id === 'arc') {
      const pts = [{ x: ox, y: oy }], done: Foe[] = [];
      let at = { x: ox + a.x * 3, y: oy + a.y * 3 };
      for (let n = 0; n < 3; n++) {
        const f = this.closest(at.x, at.y, n ? 5 : 6.5, done);
        if (!f) break;
        done.push(f);
        at = { x: f.x, y: f.y - FOES[f.kind].h / 2 };
        pts.push(at);
        this.strike(f, this.dmg('arc') * (this.world.get(Math.floor(at.x), Math.floor(at.y)) === BRINE ? 2 : 1));
      }
      if (pts.length === 1) pts.push(at);
      this.emit({ e: 'arc', pts });
    }
  }

  /** The plasma lance does not care about walls. */
  private lance(ox: number, oy: number, a: { x: number; y: number }) {
    const end = { x: ox + a.x * 16, y: oy + a.y * 16 };
    for (const f of [...this.foes]) {
      const fx = f.x - ox, fy = f.y - FOES[f.kind].h / 2 - oy, along = fx * a.x + fy * a.y;
      if (!f.calm && along > 0 && along < 16 && Math.abs(fx * a.y - fy * a.x) < FOES[f.kind].w / 2 + 0.6) this.strike(f, this.dmg('plasma'));
    }
    this.emit({ e: 'beam', pts: [{ x: ox, y: oy }, end] });
  }

  /** The magnet hook: the first thing in line comes to you, ore or enemy. */
  private hook(ox: number, oy: number, a: { x: number; y: number }) {
    let x = ox, y = oy;
    for (let d = 0; d < 10; d += 0.25) {
      x = ox + a.x * d; y = oy + a.y * d;
      const f = this.foes.find((q) => !q.calm && Math.abs(q.x - x) < FOES[q.kind].w / 2 + 0.3 && y > q.y - FOES[q.kind].h - 0.3 && y < q.y + 0.3);
      if (f) {
        if (!BOSSES.includes(f.kind)) { f.vx = -a.x * 12; f.vy = -6; if (f.mode !== 'cast') { f.mode = 'stun'; f.t = 0.8; } }
        this.strike(f, this.dmg('magnet'));
        break;
      }
      const cx = Math.floor(x), cy = Math.floor(y), t = this.world.get(cx, cy);
      if (!isSolid(t)) continue;
      if (isOre(t) && this.hardness(cx, cy) < 99) this.open(cx, cy); else this.emit({ e: 'clink', x, y });
      break;
    }
    this.emit({ e: 'arc', pts: [{ x: ox, y: oy }, { x, y }] });
  }

  strike(f: Foe, dmg: number) {
    if (f.kind === 'bee' && f.calm && f.mode !== 'lost') { // hurt one and the whole deck closes
      this.p.hiveShut = this.p.trips + 3;
      for (const q of this.foes) if (q.kind === 'bee' && q.mode !== 'lost') q.calm = false;
      this.emit({ e: 'note', text: 'You hit a worker. The Honey Works is closed to you for three trips.' });
    }
    if (f.calm) return;
    if (f.kind === 'oldfish' && f.mode !== 'stuck') { this.emit({ e: 'clink', x: f.x, y: f.y - 1 }); return; } // only when it lies on the shore
    if (f.kind === 'arch') { // each pulled rod opens him up for one third of his patience
      const floor = FOES.arch.hp * (1 - f.home / 3);
      if (f.hp <= floor) { this.emit({ e: 'clink', x: f.x, y: f.y - 1.5 }); return; }
      dmg = Math.min(dmg, f.hp - floor);
    }
    f.hp -= dmg;
    f.hurt = 0.15;
    if (f.mode === 'cast' && f.kind !== 'arch') { f.mode = 'stun'; f.t = 1.3; this.emit({ e: 'puff', x: f.x, y: f.y - 1 }); }
    if (f.kind === 'oldfish') this.p.fishHp = Math.max(1, f.hp); // its bruises stay
    if (f.hp > 0) return;
    if (BOSSES.includes(f.kind)) return this.win(f);
    if (this.wrap?.foe === f) this.wrap = null;
    this.emit({ e: 'puff', x: f.x, y: f.y - 0.4, big: true });
    this.foes = this.foes.filter((q) => q !== f);
    if (f.kind === 'slime') for (const s of [-1, 1]) this.foes.push({ kind: 'slimelet', x: f.x + s * 0.3, y: f.y, vx: s * 5, vy: -6, hp: FOES.slimelet.hp, mode: 'stun', t: 0.7, flip: s < 0, home: s, hurt: 0 });
  }

  /** Nobody dies here. They sit down, or leave. */
  private win(f: Foe) {
    const p = this.p;
    this.fight = false;
    this.bolts = [];
    this.foes = this.foes.filter((q) => q === f);
    Object.assign(f, { calm: true, mode: 'sit', hp: FOES[f.kind].hp, vx: 0 });
    if (f.kind === 'bertha') { p.bertha = 'friend'; this.unlock('spider'); }
    if (f.kind === 'truffle') { p.truffle = 'friend'; this.unlock('cap'); if (!this.take(ID['Truffle heart'])) p.store[ID['Truffle heart']] = (p.store[ID['Truffle heart']] ?? 0) + 1; }
    if (f.kind === 'one') p.one = 'friend';
    if (f.kind === 'arch') { p.arch = true; this.pay(8000); this.unlock('hat'); }
    if (f.kind === 'oldfish') {
      p.fish = true;
      this.foes = [];
      const r = p.lake!;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (this.world.get(x, y) === BRINE) this.world.set(x, y, AIR);
      this.emit({ e: 'lake' });
      this.pay(1500);
      this.show('signal');
    }
    this.emit({ e: 'boss', kind: f.kind, what: 'beaten' });
  }

  boom(x: number, y: number, size = 2.4) {
    this.emit({ e: 'boom', x, y });
    const R = Math.ceil(size);
    for (let cy = Math.floor(y) - R; cy <= y + R; cy++) {
      for (let cx = Math.floor(x) - R; cx <= x + R; cx++) {
        const t = this.world.get(cx, cy);
        if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) > size || !isSolid(t) || this.hardness(cx, cy) > (size > 3 ? 7 : 3)) continue;
        this.world.dig(cx, cy);
        this.emit({ e: 'dug', x: cx, y: cy, t });
        if (isOre(t) && t - ORE !== POD) this.loose.push({ x: cx + 0.5, y: cy + 0.6, vy: -3, id: t - ORE });
      }
    }
    for (const f of [...this.foes]) if (Math.hypot(f.x - x, f.y - y) < 4) this.strike(f, 60);
    if (Math.hypot(this.p.x - x, this.p.y - 0.9 - y) < 3) this.hurt({ x });
  }

  private stepShots() {
    for (const s of this.shots) {
      s.t -= DT;
      if (s.stuck) continue;
      if (s.kind === 'flare') s.vy += 14 * DT;
      s.x += s.vx * DT; s.y += s.vy * DT;
      const cx = Math.floor(s.x), cy = Math.floor(s.y), t = this.world.get(cx, cy);
      if (isSolid(t)) {
        if (s.kind === 'flare' && t === ORE + ID['Methane ice']) { this.world.set(cx, cy, AIR); this.boom(cx + 0.5, cy + 0.5); s.t = 0; } else if (s.kind === 'flare') { s.x -= s.vx * DT; s.y -= s.vy * DT; s.stuck = true; } else { s.t = 0; this.emit({ e: 'clink', x: s.x, y: s.y }); }
        continue;
      }
      const hit = this.foes.find((f) => (!f.calm || (f.kind === 'bee' && f.mode !== 'lost')) && Math.abs(f.x - s.x) < FOES[f.kind].w / 2 + 0.25 && s.y > f.y - FOES[f.kind].h - 0.25 && s.y < f.y + 0.2);
      if (hit && s.kind === 'frost') {
        if (!((hit.frozen ?? 0) > 2.1)) { if (!BOSSES.includes(hit.kind)) hit.frozen = 2.5; this.strike(hit, this.dmg('frost')); }
        s.t = 0;
      } else if (hit) { this.strike(hit, this.dmg(s.kind)); if (s.kind === 'flare') { s.stuck = true; s.t = Math.min(s.t, 4); } else s.t = 0; }
    }
    this.shots = this.shots.filter((s) => s.t > 0);
  }

  // ---- creatures
  private spawn() {
    const p = this.p, cx = Math.floor(p.x / 12), cy = Math.floor(p.y / 12);
    if (p.y < 70 || p.y > SKY || (this.fight && this.inLake())) return;
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        const key = y * 100 + x;
        if (y < 5 || x < 0 || this.seen.has(key)) continue;
        this.seen.add(key);
        const z = this.world.zone(x * 12 + 6, y * 12 + 6), r = (n: number) => hash(key, n, p.seed + p.trips);
        const extra = p.look.m === 'star' ? 1.35 : 1;
        const many = z === 1 ? (p.mood === 'spiders' ? 3 : r(0) < 0.55 ? 1 : 0) : r(0) < [0.55, 0, 0.34, this.world.biome[3] === 2 ? 0.22 : 0.34, 0.42, 0.42, 0.34, 0][z] * extra ? 1 : 0;
        if ((z === 3 && y * 12 > WALL - 14) || y * 12 > BOTTOM - 14) continue;
        if (z === 6 && r(1) < 0.5) for (let n = 0; n < 3; n++) this.place('book', x * 12, y * 12, (k) => r(700 + n * 40 + k));
        if (z === 5 && this.world.inStorm(x * 12 + 6, y * 12 + 6)) continue;
        if (z === 5 && r(1) < 0.16) this.place('sorcerer', x * 12, y * 12, (k) => r(600 + k));
        if (z === 4 && this.world.inHive(x * 12 + 6, y * 12 + 6)) { for (let n = 0; n < 2; n++) this.place('bee', x * 12, y * 12, (k) => r(300 + n * 40 + k)); continue; }
        if (z === 4 && r(2) < 0.14 && p.bees + p.returned < WORKERS) this.place('bee', x * 12, y * 12, (k) => r(400 + k));
        if (z === 4 && r(1) < 0.12) this.place('mage', x * 12, y * 12, (k) => r(500 + k));
        for (let n = 0; n < many; n++) this.place((['crab', 'spider', 'fish', 'mage', 'sorcerer', 'slime', 'golem'] as const)[z], x * 12, y * 12, (k) => r(10 + n * 40 + k));
        if (z === 3 && r(1) < 0.28) for (let n = 0; n < 2; n++) this.place('capling', x * 12, y * 12, (k) => r(200 + n * 40 + k));
      }
    }
    this.foes = this.foes.filter((f) => Math.abs(f.x - p.x) < 44 && Math.abs(f.y - p.y) < 34);
  }

  private place(kind: Kind, x0: number, y0: number, r: (k: number) => number) {
    const w = this.world;
    for (let k = 0; k < 14; k++) {
      const x = x0 + Math.floor(r(k * 2) * 12), y = y0 + Math.floor(r(k * 2 + 1) * 12);
      if (w.inRoom(x, y) || Math.hypot(x - this.p.x, y - this.p.y) < 7) continue;
      const here = w.get(x, y);
      const ok = kind === 'crab' || kind === 'mage' || kind === 'capling' || kind === 'sorcerer' || kind === 'slime' || kind === 'golem' ? here === AIR && w.solid(x, y + 1) : kind === 'spider' ? here === AIR && w.solid(x, y - 1) && w.get(x, y + 1) === AIR && w.get(x, y + 2) === AIR : kind === 'bee' || kind === 'book' ? here === AIR && w.get(x, y - 1) === AIR && w.get(x + 1, y) === AIR : here === BRINE && w.get(x + 1, y) === BRINE && w.get(x - 1, y) === BRINE;
      if (!ok) continue;
      const fy = kind === 'spider' ? y + FOES.spider.h : kind === 'fish' ? y + 0.9 : y + 1;
      this.foes.push({ kind, x: x + 0.5, y: fy, vx: 0, vy: 0, hp: FOES[kind].hp, mode: kind === 'spider' ? 'hang' : kind === 'bee' && !w.inHive(x, y) ? 'lost' : 'walk', t: r(90) * 3, flip: r(91) < 0.5, home: y, hurt: 0, calm: kind === 'capling' || (kind === 'bee' && (!w.inHive(x, y) || this.p.hiveShut <= this.p.trips)) || (kind === 'spider' && this.p.look.d === 'weaver') });
      return;
    }
  }

  private stepFoes() {
    const p = this.p, w = this.world;
    for (const f of [...this.foes]) {
      f.t -= DT;
      f.hurt = Math.max(0, f.hurt - DT);
      f.frozen = Math.max(0, (f.frozen ?? 0) - DT);
      if (f.frozen > 0) continue;
      const dx = p.x - f.x, dy = p.y - f.y, dist = Math.hypot(dx, dy), S = FOES[f.kind];
      if (this.wrap?.foe === f) { f.x = p.x + this.face * 0.6; f.y = p.y - 1; continue; }
      if (f.kind === 'crab') this.crab(f, dx, dist);
      else if (f.kind === 'spider') this.spider(f, dx, dy, dist);
      else if (f.kind === 'fish') this.fish(f, dx, dy, dist);
      else if (f.kind === 'mage') this.mage(f, dx, dy, dist);
      else if (f.kind === 'capling') this.capling(f, dx, dist);
      else if (f.kind === 'sorcerer') this.sorcerer(f, dx, dy, dist);
      else if (f.kind === 'bee') this.bee(f, dx, dy, dist);
      else if (f.kind === 'slime' || f.kind === 'slimelet') this.slime(f, dx, dist);
      else if (f.kind === 'arch') this.arch(f, dx, dy);
      else if (f.kind === 'one') this.first(f, dx, dy, dist);
      else if (f.kind === 'golem') this.golem(f, dx, dy, dist);
      else if (f.kind === 'book') this.book(f, dx, dy, dist);
      else if (f.kind === 'oldfish') this.oldFish(f, dx);
      else this.leaper(f, dx);
      // touching
      const touch = Math.abs(dx) < this.hw + S.w / 2 && f.y > p.y - this.tall && f.y - S.h < p.y;
      if (this.dig.dir === null && !f.calm && Math.abs(dx) < this.hw + S.w / 2 + 1 && Math.sign(dx) === -this.face && Math.abs(f.y - S.h / 2 - (p.y - 0.9)) < 1.4 && p.power > 0 && this.pushing) {
        this.bite += DT;
        if (this.bite > 0.22) { this.bite = 0; this.use(DRAW.drill); this.strike(f, DRILL_DMG); f.vx = this.face * 3; }
      }
      if (!touch || f.calm || this.safe > 0 || !this.foes.includes(f) || f.mode === 'stun' || f.mode === 'hang' || f.mode === 'rest' || f.kind === 'mage' || f.kind === 'sorcerer' || f.kind === 'arch' || f.kind === 'book' || (f.kind === 'golem' && f.mode !== 'charge') || (f.kind === 'fish' && !this.lampOn) || (f.kind === 'oldfish' && f.mode === 'stuck')) continue;
      if (f.kind === 'spider') { this.wrap = { foe: f, shakes: 0, last: 0, t: 3 }; this.emit({ e: 'note', text: 'Wrapped! Tap left and right to shake it off.' }); } else { if (f.kind === 'crab') p.power = Math.max(0, p.power - 8); this.hurt(f); if (f.kind === 'slime' || f.kind === 'slimelet') this.safe = 2.4; if (f.kind === 'oldfish' || f.mode === 'leap') continue; f.t = f.kind === 'fish' ? 4 : f.kind === 'slime' ? 2.6 : 1.4; f.mode = 'back'; }
    }
    if (this.wrap) {
      const q = this.wrap;
      q.t -= DT;
      if (q.shakes >= 5) { q.foe.mode = 'stun'; q.foe.t = 1.6; q.foe.vx = -this.face * 7; q.foe.vy = -6; this.wrap = null; this.safe = 1; this.strike(q.foe, 20); } else if (q.t <= 0) { q.foe.mode = 'stun'; q.foe.t = 1.2; q.foe.vx = -this.face * 6; q.foe.vy = -5; this.wrap = null; this.hurt(q.foe); }
    }
    const boss = this.fight ? this.foes.find((f) => BOSSES.includes(f.kind))?.kind : undefined;
    const sky = this.world.rooms.one; // no walls up here, so you may fly high and wide
    if (this.fight && !(boss === 'one' ? Math.abs(p.x - sky.x - sky.w / 2) < sky.w / 2 + 12 && p.y > sky.y - 26 && p.y < sky.y + sky.h + 14 : boss === 'oldfish' ? this.inLake() : boss && w.inRoom(p.x, p.y - 0.5) === boss)) {
      this.fight = false;
      this.bolts = [];
      this.foes = this.foes.filter((f) => !BOSSES.includes(f.kind));
      const bye = { bertha: 'Bertha lets you go. She is already sweeping the floor.', truffle: 'Old Truffle is asleep again before you reach the door.', oldfish: 'The Old Fish waits. It is good at that.', arch: 'The Archsorcerer calls after you that he was winning.', one: 'Copy 1 waits. They have had practice.' };
      this.emit({ e: 'note', text: bye[(boss ?? 'oldfish') as 'bertha'] });
    }
  }
  private bite = 0;
  private pushing = false;
  private warned = -99;

  /** Ground movement for creatures. Returns true when something is in the way. */
  private walk(f: Foe, speed: number): boolean {
    const w = this.world, hw = FOES[f.kind].w / 2;
    f.vy = Math.min(14, f.vy + 27 * DT);
    f.vx += Math.max(-0.6, Math.min(0.6, speed - f.vx));
    let bump = false;
    const nx = f.x + f.vx * DT, side = Math.floor(nx + Math.sign(f.vx) * hw);
    if (w.solid(side, Math.floor(f.y - 0.1))) { bump = true; f.vx = 0; } else f.x = nx;
    const ny = f.y + f.vy * DT;
    if (f.vy > 0 && w.solid(Math.floor(f.x), Math.floor(ny))) { f.y = Math.floor(ny); f.vy = 0; } else if (f.vy < 0 && w.solid(Math.floor(f.x), Math.floor(ny - FOES[f.kind].h))) f.vy = 0; else f.y = ny;
    if (speed) f.flip = speed < 0;
    return bump;
  }
  private get lampOn() { return this.p.lamp && this.p.power > 0; }

  private crab(f: Foe, dx: number, dist: number) {
    const lit = (this.lampOn && Math.sign(-dx) === this.face && dist < this.lampReach + 1) || this.shots.some((s) => s.kind === 'flare' && Math.hypot(s.x - f.x, s.y - f.y) < 6);
    let v = f.flip ? -1.2 : 1.2;
    if (f.mode === 'back') { v = -Math.sign(dx) * 4; if (f.t <= 0) f.mode = 'walk'; } else if (dist < 10 && Math.abs(this.p.y - f.y) < 4) v = lit ? (dist < 5 ? -Math.sign(dx) * 2.4 : 0) : Math.sign(dx) * 3.4;
    if (this.walk(f, v)) { if (f.vy === 0 && dist < 10 && !lit) f.vy = -9; else if (dist >= 10) { f.flip = !f.flip; f.vx = 0; } }
  }

  private spider(f: Foe, dx: number, dy: number, dist: number) {
    if (f.mode === 'hang') {
      if (f.calm) return;
      if (Math.abs(dx) < 1.7 && dy > 0.5 && dy < 10) { f.mode = 'drop'; this.emit({ e: 'ice' }); }
      return;
    }
    if (f.mode === 'drop') {
      f.y += 11 * DT;
      f.x += Math.sign(dx) * 1.2 * DT;
      if (this.world.solid(Math.floor(f.x), Math.floor(f.y))) { f.y = Math.floor(f.y); f.mode = 'stun'; f.t = 0.7; }
      return;
    }
    if (f.mode === 'stun') { this.walk(f, 0); f.vx *= 0.97; if (f.t <= 0) f.mode = 'walk'; return; }
    const bump = this.walk(f, dist < 12 ? Math.sign(dx) * 3.6 : f.flip ? -1 : 1);
    if (f.vy === 0 && (bump || (dist < 4.5 && f.t <= 0))) { f.vy = -9.5; f.t = 1.8; }
  }

  private fish(f: Foe, dx: number, dy: number, dist: number) {
    const w = this.world, likes = this.lampOn && dist < 10;
    if (f.mode === 'back') { f.vx = -Math.sign(dx) * 4; if (f.t <= 0) f.mode = 'walk'; } else if (likes) {
      const k = 6 / (dist || 1);
      f.vx += (dx * k - f.vx) * 0.05; f.vy += ((dy - 0.4) * k - f.vy) * 0.05;
    } else { f.vx += ((f.flip ? -1.4 : 1.4) - f.vx) * 0.04; f.vy += (Math.sin(this.time * 1.7 + f.home) * 0.5 - f.vy) * 0.05; }
    const nx = f.x + f.vx * DT, ny = f.y + f.vy * DT;
    if (w.get(Math.floor(nx + Math.sign(f.vx) * 0.6), Math.floor(f.y - 0.5)) === BRINE) f.x = nx; else { f.vx = -f.vx * 0.5; if (!likes) f.flip = !f.flip; }
    if (w.get(Math.floor(f.x), Math.floor(ny - (f.vy < 0 ? 0.9 : 0.1))) === BRINE) f.y = ny; else f.vy = 0;
    if (Math.abs(f.vx) > 0.3) f.flip = f.vx < 0;
  }

  startFight() {
    const f = this.foes.find((q) => q.kind === 'bertha' || q.kind === 'truffle' || q.kind === 'arch' || q.kind === 'one');
    if (!f) return;
    Object.assign(f, { calm: false, mode: 'stalk', t: 1.4, home: 0 });
    this.fight = true;
  }

  // ---- the Bloom
  private mage(f: Foe, dx: number, dy: number, dist: number) {
    const w = this.world, p = this.p, sees = p.look.d === 'witch' ? 8 : 11;
    if (f.mode === 'stun') { this.walk(f, 0); if (f.t <= 0) { f.mode = 'walk'; f.t = 1.5; } return; }
    if (f.mode === 'cast') {
      this.walk(f, 0);
      f.flip = dx < 0;
      if (f.t > 0) return;
      f.mode = 'walk';
      f.t = 2.6;
      if (f.home % 3 !== 0) { const k = 8 / (dist || 1); this.bolts.push({ kind: 'spark', x: f.x, y: f.y - 0.6, vx: dx * k, vy: (dy - 0.5) * k, t: 3 }); } else if (!w.inRoom(p.x, p.y - 0.5)) {
        // the spell: a hedge around the machine
        const cx = Math.floor(p.x), cy = Math.floor(p.y - 0.5);
        for (let y = cy - 3; y <= cy + 1; y++) for (let x = cx - 3; x <= cx + 2; x++) {
          if (w.get(x, y) !== AIR || (x + 1 > p.x - this.hw && x < p.x + this.hw && y + 1 > p.y - this.tall && y < p.y)) continue;
          w.set(x, y, HEDGE);
          this.emit({ e: 'grow', x, y, hedge: true });
        }
        this.say('hedge');
      }
      return;
    }
    const near = dist < sees && Math.abs(dy) < 8;
    if (near && f.t <= 0) { f.mode = 'cast'; f.t = 1.1; f.home++; this.emit({ e: 'cast' }); return; }
    if (this.walk(f, near ? (dist < 5 ? -Math.sign(dx) * 2.6 : 0) : f.flip ? -1 : 1) && !near) f.flip = !f.flip;
    if (near) f.flip = dx < 0;
  }

  /** Harmless. They hop, and they giggle when you come close. */
  private capling(f: Foe, dx: number, dist: number) {
    const bump = this.walk(f, f.vy === 0 && f.t > 0 ? 0 : dist < 5 ? -Math.sign(dx) * 3 : f.flip ? -1.4 : 1.4);
    if (f.vy === 0 && f.t <= 0) { f.vy = dist < 5 ? -8 : -5.5; f.t = 0.5 + hash(Math.floor(this.time * 3), f.home) * (dist < 5 ? 0.3 : 1.6); }
    if (bump) f.flip = !f.flip;
  }

  private oldFish(f: Foe, dx: number) {
    const r = this.p.lake!, sea = r.y + 5, left = r.x + 8.4, right = r.x + r.w - 8.4, angry = f.hp < FOES.oldfish.hp / 2;
    if (f.mode === 'swim') {
      const tx = this.p.lamp ? Math.max(left, Math.min(right, this.p.x)) : r.x + r.w / 2 + Math.sin(this.time * 0.6) * 5;
      f.vx += (Math.max(-7, Math.min(7, (tx - f.x) * 2)) - f.vx) * 0.05;
      f.x += f.vx * DT;
      f.y += (sea + 5.5 + Math.sin(this.time * 2) * 0.4 - f.y) * 0.05;
      if (Math.abs(f.vx) > 0.4) f.flip = f.vx < 0;
      if (!this.p.lamp) f.t = Math.max(f.t, 1); // even an empty battery leaves enough glow for a fish
      if (f.t <= 0) { f.mode = 'aim'; f.t = angry ? 0.6 : 0.9; this.emit({ e: 'ice' }); }
    } else if (f.mode === 'aim') {
      f.y += (sea + 6.2 - f.y) * 0.1;
      f.flip = dx < 0;
      if (f.t <= 0) { f.mode = 'jump'; f.vy = -19; f.vx = Math.max(-11, Math.min(11, dx * 0.95)); this.emit({ e: 'splash' }); }
    } else if (f.mode === 'jump') {
      f.vy += 27 * DT;
      f.x = Math.max(r.x + 1.5, Math.min(r.x + r.w - 1.5, f.x + f.vx * DT));
      f.y += f.vy * DT;
      const shore = f.x < r.x + 7 || f.x > r.x + r.w - 7;
      if (f.vy > 0 && shore && f.y >= sea) { f.y = sea; f.mode = 'stuck'; f.t = angry ? 2.4 : 3.2; f.vx = 0; this.emit({ e: 'thud' }); this.say('stuck'); this.p.power = Math.min(this.maxPower, this.p.power + 35); } else if (f.vy > 0 && f.y > sea + 4) { f.mode = 'swim'; f.t = angry ? 1 : 1.8; f.vx = 0; this.emit({ e: 'splash' }); }
    } else if (f.mode === 'stuck') { if (f.t <= 0) { f.mode = 'back'; f.vy = -7; f.vx = f.x < r.x + r.w / 2 ? 8 : -8; } } else {
      f.vy += 27 * DT;
      f.x += f.vx * DT; f.y += f.vy * DT;
      if (f.y > sea + 3 || (f.vy > 0 && f.x > left && f.x < right && f.y > sea + 1.5)) { f.mode = 'swim'; f.t = angry ? 1.2 : 2; this.emit({ e: 'splash' }); }
    }
  }

  /** Throws fire in an arc that never changes. Close to them it flies over your head. */
  private sorcerer(f: Foe, dx: number, dy: number, dist: number) {
    if (f.mode === 'stun') { this.walk(f, 0); if (f.t <= 0) { f.mode = 'walk'; f.t = 1.2; } return; }
    if (f.mode === 'cast') {
      this.walk(f, 0);
      if (f.t > 0) return;
      f.mode = 'walk';
      f.t = 1.9;
      this.bolts.push({ kind: 'fire', x: f.x, y: f.y - 1.2, vx: Math.sign(dx || 1) * 7.4, vy: -8.6, t: 4 });
      return;
    }
    const near = dist < 13 && Math.abs(dy) < 6;
    if (near && f.t <= 0) { f.mode = 'cast'; f.t = 1; f.flip = dx < 0; this.emit({ e: 'cast' }); return; }
    if (this.walk(f, near ? (dist > 9 ? Math.sign(dx) * 1.6 : 0) : f.flip ? -1.1 : 1.1) && !near) f.flip = !f.flip;
    if (near) f.flip = dx < 0;
  }

  private bee(f: Foe, dx: number, dy: number, dist: number) {
    const w = this.world, p = this.p;
    if (f.mode === 'lost' && dist < 2.4) {
      p.bees++;
      this.foes = this.foes.filter((q) => q !== f);
      this.emit({ e: 'click' });
      this.emit({ e: 'note', text: `A lost worker climbed on board. ${p.bees + p.returned} of ${WORKERS} found.` });
      this.say('lostBee');
      return;
    }
    const k = f.calm ? 0 : 5.5 / (dist || 1), wob = this.time * 2 + f.home;
    if (f.mode === 'back') { f.vx = -Math.sign(dx) * 4; f.vy = -2; if (f.t <= 0) f.mode = 'walk'; } else {
      f.vx += ((f.calm ? Math.sin(wob * 0.4) * 1.8 : dx * k) - f.vx) * 0.05;
      f.vy += ((f.calm ? Math.cos(wob) * 0.9 : (dy - 1) * k) - f.vy) * 0.05;
    }
    const nx = f.x + f.vx * DT, ny = f.y + f.vy * DT;
    if (w.solid(Math.floor(nx), Math.floor(f.y - 0.3))) f.vx = -f.vx; else f.x = nx;
    if (w.solid(Math.floor(f.x), Math.floor(ny - (f.vy < 0 ? 0.7 : 0)))) f.vy = -f.vy; else f.y = ny;
    if (Math.abs(f.vx) > 0.2) f.flip = f.vx < 0;
  }

  // ---- the Red Decks
  /** Slimes follow heat: drilling, jets and shots. Stop for a moment, or let it rain, and they lose interest. */
  private slime(f: Foe, dx: number, dist: number) {
    if (f.mode === 'stun') { this.walk(f, 0); f.vx *= 0.98; if (f.t <= 0) f.mode = 'walk'; return; }
    if (f.mode === 'back') { this.walk(f, -Math.sign(dx) * 3); if (f.t <= 0) f.mode = 'walk'; return; }
    const small = f.kind === 'slimelet', feels = this.warm > 0 && this.cool <= 0 && dist < 13;
    const bump = this.walk(f, feels ? Math.sign(dx) * (small ? 3.6 : 2.3) : f.flip ? -0.8 : 0.8);
    if (f.vy === 0 && feels && f.t <= 0 && dist < 7) { f.vy = small ? -9 : -8; f.t = small ? 1 : 1.7; }
    if (bump) { if (feels && f.vy === 0) f.vy = -9.5; else if (!feels) f.flip = !f.flip; }
  }

  /** Where the three control rods stand in his hall. Only the next one glows. */
  rods(): { x: number; y: number }[] {
    const r = this.world.rooms.arch;
    return [{ x: r.x + 3.5, y: r.y + r.h }, { x: r.x + 17, y: r.y + 8 }, { x: r.x + r.w - 3.5, y: r.y + r.h }];
  }
  get shielded(): boolean {
    const f = this.foes.find((q) => q.kind === 'arch');
    return !!f && f.hp <= FOES.arch.hp * (1 - f.home / 3);
  }

  private arch(f: Foe, dx: number, dy: number) {
    const r = this.world.rooms.arch, p = this.p, n = f.home;
    f.flip = dx < 0;
    if (f.calm) { f.y += (r.y + 7.5 - f.y) * 0.05; return; }
    if (this.shielded && n < 3) {
      const rod = this.rods()[n];
      if (Math.abs(p.x - rod.x) < 1.7 && Math.abs(p.y - rod.y) < 2.2) { f.home++; f.mode = 'stun'; f.t = 1.5; this.bolts = []; this.emit({ e: 'rod' }); this.emit({ e: 'thud' }); return; }
    }
    const spots = [[5, 13], [17, 7.2], [r.w - 5, 13], [9, 6], [r.w - 9, 6]];
    if (f.mode === 'stalk' || f.mode === 'stun') { if (f.t <= 0) { f.mode = 'glide'; f.t = 0.9; f.vx = Math.floor(hash(Math.floor(this.time * 10), n) * 5); } return; }
    if (f.mode === 'glide') {
      const [sx, sy] = spots[Math.max(0, Math.min(4, Math.round(f.vx)))];
      f.x += (r.x + sx - f.x) * 0.07; f.y += (r.y + sy - f.y) * 0.07;
      if (f.t <= 0) { f.mode = 'cast'; f.t = 1 - n * 0.15; this.emit({ e: 'cast' }); }
      return;
    }
    if (f.t > 0) return;
    const pick = Math.floor(hash(Math.floor(this.time * 10), 9) * (n > 1 ? 3 : 2)), many = 3 + n;
    if (pick === 0) for (let k = 0; k < many; k++) { const a = Math.atan2(dy - 0.6, dx) + (k - (many - 1) / 2) * 0.26; this.bolts.push({ kind: 'spark', x: f.x, y: f.y - 1.6, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, t: 4 }); }
    else if (pick === 1) for (let k = 0; k < many + 1; k++) this.bolts.push({ kind: 'spore', x: r.x + 3 + hash(k, Math.floor(this.time * 10)) * (r.w - 6), y: r.y + 1, vx: 0, vy: 0.5 + k * 0.1, t: 7 });
    else if (this.foes.length < 4) for (const s of [-1, 1]) this.foes.push({ kind: 'slimelet', x: f.x + s, y: f.y, vx: s * 4, vy: -3, hp: 60, mode: 'stun', t: 0.6, flip: s < 0, home: s, hurt: 0 });
    f.mode = 'stalk';
    f.t = 0.9 - n * 0.2;
  }

  // ---- the Memory Stacks
  /** Books fly toward the light and land on you. They do no harm, and golems want them back. */
  private book(f: Foe, dx: number, dy: number, dist: number) {
    const w = this.world, p = this.p, likes = this.lampOn && dist < 10 && p.books < 5, wob = this.time * 2.4 + f.home;
    if (dist < 1.5 && p.books < 5) {
      p.books++;
      this.foes = this.foes.filter((q) => q !== f);
      this.emit({ e: 'page' });
      this.say('book');
      this.emit({ e: 'note', text: p.books === 1 ? 'A book landed on the roof and stayed.' : `${p.books} books are sitting on the roof now.` });
      return;
    }
    f.vx += ((likes ? (dx / dist) * 4.4 : Math.sin(wob * 0.35) * 2) - f.vx) * 0.04;
    f.vy += ((likes ? ((dy - 1.4) / dist) * 4.4 : Math.cos(wob) * 1.1) - f.vy) * 0.06;
    const nx = f.x + f.vx * DT, ny = f.y + f.vy * DT;
    if (w.solid(Math.floor(nx), Math.floor(f.y - 0.3))) f.vx = -f.vx; else f.x = nx;
    if (w.solid(Math.floor(f.x), Math.floor(ny - (f.vy < 0 ? 0.7 : 0)))) f.vy = -f.vy; else f.y = ny;
    if (Math.abs(f.vx) > 0.2) f.flip = f.vx < 0;
  }

  /** Golems tidy up. They throw books, then themselves. Give one back and they are done with you. */
  private golem(f: Foe, dx: number, dy: number, dist: number) {
    const p = this.p;
    if (f.calm) { this.walk(f, f.flip ? -0.7 : 0.7); return; }
    if (p.books > 0 && dist < 3.6) {
      p.books--; p.filed++;
      f.calm = true;
      f.mode = 'walk';
      this.emit({ e: 'page' });
      this.say('filed');
      const gift = ID[['Iridium', 'Thorium', 'Memory shard'][p.filed % 3]];
      this.loose.push({ x: f.x, y: f.y - 1, vy: -6, id: gift });
      this.emit({ e: 'note', text: `The golem took the book, wiped it, and gave you ${ITEMS[gift].name.toLowerCase()} for a bookmark.` });
      if (p.filed >= FILED) this.unlock('golem');
      return;
    }
    if (f.mode === 'back' || f.mode === 'stun') { this.walk(f, 0); if (f.t <= 0) { f.mode = 'walk'; f.t = 1; } return; }
    if (f.mode === 'charge') { this.walk(f, (f.flip ? -1 : 1) * 7); if (f.t <= 0) { f.mode = 'stun'; f.t = 1.6; } return; }
    if (f.mode === 'cast') {
      this.walk(f, 0);
      if (f.t > 0) return;
      f.mode = 'walk';
      f.t = 2;
      const k = Math.min(9, 4 + dist * 0.5);
      this.bolts.push({ kind: 'book', x: f.x, y: f.y - 1.3, vx: Math.sign(dx || 1) * k, vy: -5.5, t: 3.5 });
      return;
    }
    const near = dist < 12 && Math.abs(dy) < 5;
    if (near && f.t <= 0) { f.flip = dx < 0; if (dist < 5) { f.mode = 'charge'; f.t = 0.9; this.emit({ e: 'ice' }); } else { f.mode = 'cast'; f.t = 0.7; } return; }
    if (this.walk(f, near ? Math.sign(dx) * 1.1 : f.flip ? -0.8 : 0.8) && !near) f.flip = !f.flip;
  }

  /** Old scenes hang in the air. Drive into one to see it. */
  private remember() {
    const p = this.p;
    if (p.y < STACKS) return;
    for (const [n, [x, y]] of this.world.memories.entries()) {
      if (p.seen.includes(n) || Math.abs(p.x - x - 0.5) > 1.6 || Math.abs(p.y - y - 1) > 2) continue;
      p.seen.push(n);
      if (!this.take(ID['Memory shard'])) p.store[ID['Memory shard']] = (p.store[ID['Memory shard']] ?? 0) + 1;
      this.emit({ e: 'memory', n });
    }
  }

  // ---- the Cold Core
  /** Copy 1 drives like you, jumps like you, and shoots whatever you carry on the left. */
  private first(f: Foe, dx: number, dy: number, dist: number) {
    const r = this.world.rooms.one, p = this.p, angry = f.hp < FOES.one.hp / 2;
    if (f.calm) { f.flip = dx < 0; this.walk(f, 0); return; }
    if (f.mode === 'back') { f.mode = 'rest'; f.t = 0.6; }
    if (f.mode === 'stalk') {
      this.walk(f, dist > 9 ? Math.sign(dx) * 4 : dist < 5 ? -Math.sign(dx) * 3 : 0);
      f.flip = dx < 0;
      if (f.t <= 0) {
        f.home = (f.home + 1 + Math.floor(hash(Math.floor(this.time * 9), 4) * 2)) % 3;
        f.mode = ['aim', 'charge', 'leap'][f.home]; f.t = f.home === 1 ? 1.1 : 0.65;
        if (f.home === 2) { f.vy = -13; f.vx = Math.max(-10, Math.min(10, dx * 0.9)); } else this.emit({ e: f.home ? 'ice' : 'cast' });
      }
    } else if (f.mode === 'aim') {
      this.walk(f, 0);
      f.flip = dx < 0;
      if (f.t <= 0) {
        const big = ['plasma', 'magnet', 'echo'].includes(p.slots[0] ?? ''), n = (big ? 5 : 3) + (angry ? 2 : 0), a = Math.atan2(dy - 0.4, dx);
        for (let k = 0; k < n; k++) { const b = a + (k - (n - 1) / 2) * 0.2; this.bolts.push({ kind: p.slots[0] === 'flare' ? 'fire' : 'spark', x: f.x, y: f.y - 1.2, vx: Math.cos(b) * 8, vy: Math.sin(b) * 8 - (p.slots[0] === 'flare' ? 4 : 0), t: 3 }); }
        f.mode = 'rest'; f.t = angry ? 0.5 : 0.8;
      }
    } else if (f.mode === 'charge') {
      if (f.t > 0.75) { this.walk(f, 0); f.flip = dx < 0; } else this.walk(f, (f.flip ? -1 : 1) * (angry ? 12 : 10));
      if (f.t <= 0) { f.mode = 'rest'; f.t = angry ? 0.8 : 1.2; this.sparks(f); }
    } else if (f.mode === 'leap') {
      this.walk(f, f.vx);
      if (f.vy === 0) { f.mode = 'rest'; f.t = angry ? 0.7 : 1.1; this.emit({ e: 'thud' }); this.sparks(f); for (const v of [-5, 5]) this.bolts.push({ kind: 'spore', x: f.x + Math.sign(v), y: f.y - 0.8, vx: v, vy: -2, t: 2.6 }); }
    } else { this.walk(f, 0); if (f.t <= 0) { f.mode = 'stalk'; f.t = angry ? 0.5 : 0.9; } }
    f.x = Math.max(r.x + 1.4, Math.min(r.x + r.w - 1.4, f.x));
  }

  /** Their old machine throws sparks when it stops hard, and yours drinks them. */
  private sparks(f: Foe) { this.p.power = Math.min(this.maxPower, this.p.power + 45); this.emit({ e: 'puff', x: f.x, y: f.y - 1 }); }

  /** Name plates for the door with no number. One world in fifty has it anyway. */
  get hasPlates() { return this.p.cabin || this.have('Name plate') >= PLATES || hash(this.p.seed, 50, 7) < 0.02; }
  enterCabin() { this.p.cabin = true; const r = this.world.rooms.cabin; this.jump(r.x + 4, r.y + r.h); }
  leaveCabin() { this.jump(SHIP_X - 40, BOTTOM); }
  learnPerk(k: Perk) { if (!this.p.perks.includes(k)) this.p.perks.push(k); if (this.p.hull > 0) this.p.hull = this.maxHull; }
  dropCoins(): boolean {
    if (this.p.coins < COINS) return false;
    this.p.coins -= COINS;
    const r = this.world.rooms.mint;
    this.jump(r.x + 5, r.y + r.h);
    this.p.tripOn = true;
    return true;
  }
  /** The Blanks strike one coin that buys any one thing. */
  strikeCoin(): boolean {
    if (this.p.mint) return false;
    return (this.p.mint = this.p.wish = true);
  }
  /** Ambrose rides on the roof. */
  pickUp() { this.p.rider = true; }
  setDown(): boolean {
    if (!this.p.rider) return false;
    this.p.rider = false;
    return (this.p.ambrose = true);
  }
  /** Copy 1 listens to somebody who has read what the crew wrote, or who brings back the helmet. */
  get canTalk() { return this.p.logs >= TALK_LOGS || this.have('Your first helmet') > 0; }
  settle() { this.p.one = 'friend'; }
  canEnd(e: Ending): boolean { const n = ENDINGS[e].needs; return e === 'home' ? this.p.cabin : this.p.one === 'friend' && (!n || this.have(n) > 0); }
  end(e: Ending) {
    if (!this.p.ends.includes(e)) this.p.ends.push(e);
    this.unlock('star');
    this.unlock('stardust');
  }

  private stepBolts() {
    for (const b of this.bolts) {
      b.t -= DT;
      if (b.kind === 'spore') { b.vx *= 0.985; b.vy = Math.min(1.6, b.vy + 5 * DT); }
      if (b.kind === 'fire') b.vy += 14 * DT;
      if (b.kind === 'book') b.vy += 11 * DT;
      b.x += b.vx * DT; b.y += b.vy * DT;
      if (this.world.solid(Math.floor(b.x), Math.floor(b.y))) { b.t = 0; this.emit({ e: 'puff', x: b.x, y: b.y }); }
      if (b.t > 0 && Math.abs(b.x - this.p.x) < this.hw + 0.15 && b.y > this.p.y - this.tall && b.y < this.p.y) { b.t = 0; this.hurt(b); if (!this.bolts.length) return; }
    }
    this.bolts = this.bolts.filter((b) => b.t > 0);
  }

  /** Bertha and Old Truffle fight the same way: walk, leap, rest. */
  private leaper(f: Foe, dx: number) {
    const full = FOES[f.kind].hp, r = this.world.rooms[f.kind as 'bertha' | 'truffle'];
    if (f.calm) { f.flip = dx < 0; return; }
    if (f.mode === 'back') { f.mode = 'rest'; f.t = 0.8; }
    if (f.mode === 'stalk') {
      this.walk(f, Math.sign(dx) * 3);
      if (f.t <= 0) { f.mode = 'leap'; f.vy = -13; f.vx = Math.max(-11, Math.min(11, dx * 1.05)); }
    } else if (f.mode === 'leap') {
      const keep = f.vx;
      this.walk(f, keep);
      if (f.vy === 0) {
        f.mode = 'rest'; f.t = f.hp < full / 2 ? 0.8 : 1.3; this.emit({ e: 'thud' });
        if (f.kind === 'truffle') for (const v of f.hp < full / 2 ? [-7, -4.5, -2, 2, 4.5, 7] : [-6, -3, 3, 6]) this.bolts.push({ kind: 'spore', x: f.x + Math.sign(v), y: f.y - 2.4, vx: v, vy: -5, t: 4.5 });
      }
    } else {
      this.walk(f, 0);
      if (f.t <= 0) { f.mode = 'stalk'; f.t = f.hp < full / 2 ? 0.7 : 1.3; }
    }
    f.x = Math.max(r.x + 1.3, Math.min(r.x + r.w - 1.3, f.x));
    if (f.kind === 'bertha' && !f.home && f.hp < full / 2) {
      f.home = 1;
      for (const x of [r.x + 6.5, r.x + r.w - 6.5]) this.foes.push({ kind: 'spider', x, y: r.y + 1, vx: 0, vy: 0, hp: FOES.spider.hp, mode: 'drop', t: 0, flip: false, home: 0, hurt: 0, calm: this.p.look.d === 'weaver' });
    }
  }

  // ---- loose things
  private stepIce() {
    const p = this.p, w = this.world, cx = Math.floor(p.x), cy = Math.floor(p.y - 2);
    if (this.zone === 1 && !this.docked) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let y = cy; y > cy - 9 && y > 0; y--) {
          if (w.solid(x, y)) break;
          const k = y * W + x;
          if (w.deco[k] !== 3 || this.shook.has(k) || !w.solid(x, y - 1)) continue;
          this.shook.add(k);
          if (hash(x, y, p.seed + 11) < (w.biome[1] === 1 ? 0.7 : 0.35)) { w.deco[k] = 0; this.ice.push({ x: x + 0.5, y: y + 0.75, vy: 0, t: 0.55 }); this.emit({ e: 'ice' }); }
        }
      }
    }
    for (const s of this.ice) {
      if ((s.t -= DT) > 0) continue;
      s.vy = Math.min(16, s.vy + 27 * DT);
      s.y += s.vy * DT;
      const me = Math.abs(s.x - p.x) < this.hw + 0.1 && s.y > p.y - this.tall && s.y < p.y;
      if (me) this.hurt();
      if (me || w.solid(Math.floor(s.x), Math.floor(s.y))) { s.vy = -1; this.emit({ e: 'puff', x: s.x, y: s.y }); }
    }
    this.ice = this.ice.filter((s) => s.vy >= 0);
  }

  private stepLoose() {
    const p = this.p, reach = p.grown.includes('beetle') ? 9 : 1.3, room = this.usedSlots < this.maxSlots;
    for (const l of this.loose) {
      const dx = p.x - l.x, dy = p.y - 0.9 - l.y, d = Math.hypot(dx, dy);
      if (room && reach > 2 && d < reach) { l.x += (dx / d) * 9 * DT; l.y += (dy / d) * 9 * DT; } else { l.vy = Math.min(12, l.vy + 27 * DT); if (l.vy > 0 && this.world.solid(Math.floor(l.x), Math.floor(l.y + 0.35 + l.vy * DT))) l.vy = 0; else l.y += l.vy * DT; }
      if (d < 1.4 && l.vy >= 0 && room && this.take(l.id)) { this.emit({ e: 'ore', x: l.x, y: l.y, id: l.id }); l.id = -1; }
    }
    this.loose = this.loose.filter((l) => l.id >= 0).slice(-80);
    for (const k of p.wrecks) {
      if (Math.abs(k.x - p.x) > 1.8 || Math.abs(k.y - p.y) > 2) continue;
      let got = 0;
      for (const [id, n] of Object.entries(k.bag)) {
        let left = n;
        while (left > 0 && this.take(+id)) { left--; got++; }
        if (left) k.bag[+id] = left; else delete k.bag[+id];
      }
      if (got) this.emit({ e: 'note', text: `You took ${got} pieces out of number ${k.copy}. The seat is still set to your height.` });
    }
  }

  // ---- shop
  /** How many of an item are still needed for something, so "sell all" leaves them alone. */
  keep(id: number): { n: number; why: string } | null {
    const p = this.p, find = (l: [string, number][]) => l.find(([n]) => ID[n] === id)?.[1];
    const a = !p.rebreather && find(REBREATHER);
    if (a) return { n: a, why: 'for the Rebreather' };
    const b = !p.camp && p.rebreather && find(CAMP_REPAIR);
    if (b) return { n: b, why: 'for Camp Tallow' };
    const d = !p.lining && this.reached(2) && find(LINING);
    if (d) return { n: d, why: 'for the Lead lining' };
    const w = !p.heated && this.reached(5) && find(HEATED);
    if (w) return { n: w, why: 'for the Heated hull' };
    const v = !p.nulled && find(NULLED);
    if (v) return { n: v, why: 'for the Weightless frame' };
    if (id === ID['Star seed'] || id === ID['Dark ice']) return { n: 1, why: 'for the chair' };
    if (id === ID['Your first helmet']) return { n: 9, why: 'because it is yours' };
    const t = !p.tungsten && this.reached(5) && find(TUNGSTEN);
    if (t) return { n: t, why: 'for the Tungsten shell' };
    if (id === ID['Memory shard'] && p.skills.length < Object.keys(SKILLS).length) return { n: SHARDS, why: 'for the Librarian' };
    if (id === ID['Overdue book'] || id === ID['Name plate']) return { n: 99, why: id === ID['Name plate'] ? 'for whoever is on it' : 'for the Librarian' };
    const o = !p.boron && this.reached(4) && find(BORON);
    if (o) return { n: o, why: 'for the Boron hull' };
    const u = !p.reactor && this.reached(5) && find(REACTOR);
    if (u) return { n: u, why: 'for the Quiet Reactor' };
    if (id === ID['Badge']) return { n: BADGES, why: 'for Warden Kest' };
    const q = !p.quarters && p.lining && find(QUARTERS);
    if (q) return { n: q, why: 'for Deck 9' };
    if (id === ID['Access key']) return { n: 9, why: 'for sealed cabins' };
    const c = !p.ribs && find(RIBS);
    if (c) return { n: c, why: 'for the Ribbed hull' };
    if (id === ID['Biogel'] && p.truffle === 'new') return { n: TREAT, why: 'for somebody who sleeps' };
    if (id === ID['Seed core'] && !p.beans) return { n: 1, why: 'for the bean box at Camp Tallow' };
    if (id === ID['Frozen bug'] && !p.drivers.includes('weaver')) return { n: GIFT + SILK - p.bugs, why: 'for Bertha' };
    return null;
  }
  price(id: number): number {
    return Math.round(ITEMS[id].price * (1 - Math.min(0.5, this.p.market[id] ?? 0)) * this.charm);
  }
  /** What the next n pieces are worth. Every five sold lowers the price by 6%, down to half. */
  quote(id: number, n: number): number {
    const m = this.p.market[id] ?? 0, f = this.charm;
    let sum = 0;
    for (let k = 0; k < n; k++) sum += ITEMS[id].price * (1 - Math.min(0.5, m + 0.06 * Math.floor(k / 5))) * f;
    return Math.round(sum);
  }
  sell(id: number, n: number): number {
    n = Math.min(n, this.p.store[id] ?? 0);
    if (n <= 0 || !ITEMS[id].price) return 0;
    const got = this.quote(id, n);
    this.p.store[id] -= n;
    if (!this.p.store[id]) delete this.p.store[id];
    this.p.market[id] = Math.min(0.5, (this.p.market[id] ?? 0) + 0.012 * n);
    this.p.sold += n;
    this.pay(got);
    return got;
  }
  sellable(id: number) { return Math.max(0, (this.p.store[id] ?? 0) - (this.keep(id)?.n ?? 0)); }
  sellAll(): number { return Object.keys(this.p.store).reduce((a, k) => a + this.sell(+k, this.sellable(+k)), 0); }

  /** Moves pieces from the ship's store into the cargo hold. */
  loadUp(id: number, n: number): number {
    let k = 0;
    while (k < n && (this.p.store[id] ?? 0) > 0 && this.take(id)) { k++; if (!--this.p.store[id]) delete this.p.store[id]; }
    return k;
  }
  unload() { for (const [id, n] of Object.entries(this.p.cargo)) this.p.store[+id] = (this.p.store[+id] ?? 0) + n; this.p.cargo = {}; }

  reached(z: number) { return z === 0 || this.p.said.includes('z' + z); }
  canBuy(u: Upgrade) { return this.p.parts[u.part] === u.level - 1 && this.reached(u.zone) && this.p.credits >= this.cost(u.price); }
  /** Pays with the coin from the Blank Mint: one thing, whatever it costs. */
  wishFor(what: Upgrade | WeaponId): boolean {
    const p = this.p, before = p.credits;
    if (!p.wish) return false;
    p.credits = 1e9;
    const ok = typeof what === 'string' ? this.buyWeapon(what) : this.buy(what);
    p.credits = before;
    if (ok) p.wish = false;
    return ok;
  }
  buy(u: Upgrade): boolean {
    if (!this.canBuy(u)) return false;
    this.p.credits -= this.cost(u.price);
    this.p.parts[u.part] = u.level;
    this.p.bought++;
    if (this.docked) this.rest();
    return true;
  }
  buyWeapon(id: WeaponId): boolean {
    const g = WEAPONS[id];
    if (this.p.owned.includes(id) || !this.reached(g.zone) || this.p.credits < this.cost(g.price, id)) return false;
    this.p.credits -= this.cost(g.price, id);
    this.p.owned.push(id);
    this.p.bought++;
    const free = this.p.slots.indexOf(null);
    if (free >= 0) this.p.slots[free] = id;
    this.show('weapons');
    return true;
  }
  fit(id: WeaponId, slot: 0 | 1) {
    const s = this.p.slots, other = slot ? 0 : 1;
    if (s[other] === id) s[other] = s[slot];
    s[slot] = id;
  }
  private spend(list: [string, number][], bag: Bag): boolean {
    if (!this.need(list, bag)) return false;
    for (const [n, k] of list) { bag[ID[n]] -= k; if (!bag[ID[n]]) delete bag[ID[n]]; }
    return true;
  }
  buildRebreather(): boolean {
    if (this.p.rebreather || !this.spend(REBREATHER, this.p.store)) return false;
    return (this.p.rebreather = true);
  }
  buildRibs(): boolean {
    if (this.p.ribs || !this.spend(RIBS, this.p.store)) return false;
    return (this.p.ribs = true);
  }
  buildHeated(): boolean {
    if (this.p.heated || !this.spend(HEATED, this.p.store)) return false;
    return (this.p.heated = true);
  }
  buildNulled(): boolean {
    if (this.p.nulled || !this.spend(NULLED, this.p.store)) return false;
    return (this.p.nulled = true);
  }
  buildTungsten(): boolean {
    if (this.p.tungsten || !this.spend(TUNGSTEN, this.p.store)) return false;
    return (this.p.tungsten = true);
  }
  /** Counts pieces on board and at the ship together. */
  have(name: string) { return (this.p.cargo[ID[name]] ?? 0) + (this.p.store[ID[name]] ?? 0); }
  private give(name: string, n: number): boolean {
    if (this.have(name) < n) return false;
    for (const bag of [this.p.cargo, this.p.store]) while (n > 0 && bag[ID[name]]) { n--; if (!--bag[ID[name]]) delete bag[ID[name]]; }
    return true;
  }
  relearn(s: Skill): boolean {
    if (this.p.skills.includes(s) || !this.give('Memory shard', SHARDS)) return false;
    this.p.skills.push(s);
    return true;
  }
  returnOverdue(): boolean {
    if (this.p.machines.includes('crystal') || !this.give('Overdue book', OVERDUE)) return false;
    this.unlock('crystal');
    return true;
  }
  buildBoron(): boolean {
    if (this.p.boron || !this.spend(BORON, this.p.store)) return false;
    return (this.p.boron = true);
  }
  /** The Quiet Reactor starts once the slimes are out and four rods are in. */
  startReactor(): boolean {
    if (this.p.reactor || this.slimesInReactor() || !this.spend(REACTOR, this.p.cargo)) return false;
    return (this.p.reactor = true);
  }
  slimesInReactor() { return this.foes.some((f) => (f.kind === 'slime' || f.kind === 'slimelet') && this.world.inRoom(f.x, f.y - 0.3) === 'reactor'); }
  /** Copy 17 has not tasted anything nice in a long time. */
  treat17(): string | null {
    const n = TASTY.find((q) => this.p.cargo[ID[q]]);
    if (!n || this.p.friend) return null;
    this.spend([[n, 1]], this.p.cargo);
    this.p.friend = true;
    return n;
  }
  catchAster(): boolean {
    if (this.p.aster || !this.spend([['Superconductor', NET]], this.p.cargo)) return false;
    return (this.p.aster = true);
  }
  /** Once per trip, Pilot Aster flies the whole hold up to the ship. */
  airmail(): boolean {
    const p = this.p;
    if (!p.aster || p.flown === p.trips || this.docked || !Object.keys(p.cargo).length) return false;
    p.flown = p.trips;
    this.unload();
    return true;
  }
  giveBadges(): boolean {
    if (this.p.badges || !this.spend([['Badge', BADGES]], this.p.cargo)) return false;
    return (this.p.badges = true);
  }
  buildLining(): boolean {
    if (this.p.lining || !this.spend(LINING, this.p.store)) return false;
    return (this.p.lining = true);
  }
  repairQuarters(): boolean {
    if (this.p.quarters || !this.spend(QUARTERS, this.p.cargo)) return false;
    return (this.p.quarters = true);
  }
  /** Tansy learns one machine word at a time. */
  teachTansy() { if (++this.p.tansy === 3) this.unlock('mage'); }
  learn(s: Spell): boolean {
    const c = this.cost(SPELLS[s].price);
    if (this.p.tansy < 3 || this.p.spells.includes(s) || this.p.credits < c) return false;
    this.p.credits -= c;
    this.p.spells.push(s);
    return true;
  }
  returnBees(): number {
    const n = this.p.bees;
    this.p.returned += n;
    this.p.bees = 0;
    if (n) this.pay(n * 400);
    if (this.p.returned >= WORKERS) this.unlock('bee');
    return n;
  }
  /** The bees pay triple for frozen bugs and seed cores. */
  sellToBees(id: number): number {
    const n = this.p.cargo[id] ?? 0, got = n * ITEMS[id].price * 3;
    if (!n || this.p.hiveShut > this.p.trips) return 0;
    delete this.p.cargo[id];
    this.pay(got);
    return got;
  }
  /** The Machine Graveyard: a spare cell, three crew logs, and whatever was in the diggers IRIS towed here. */
  search(): { logs: number; pieces: number } {
    const p = this.p, before = p.logs;
    if (!p.graves) { p.graves = true; p.spare = true; p.logs = Math.min(LOGS.length, p.logs + 3); }
    let pieces = 0;
    for (const [id, n] of Object.entries(p.grave)) { let left = n; while (left > 0 && this.take(+id)) { left--; pieces++; } if (left) p.grave[+id] = left; else delete p.grave[+id]; }
    return { logs: p.logs - before, pieces };
  }
  plantBeans(): boolean {
    if (this.p.beans || !this.spend([['Seed core', 1]], this.p.cargo)) return false;
    return (this.p.beans = true);
  }
  /** Murmur learns the name of one thing. It keeps the thing. */
  teach(id: number): boolean {
    const p = this.p;
    if (!p.cargo[id] || p.words.includes(id)) return false;
    if (!--p.cargo[id]) delete p.cargo[id];
    p.words.push(id);
    if (p.words.length >= WORDS) this.unlock('witch');
    return true;
  }
  /** Old Truffle likes biogel. It does not even open the other half of its cap. */
  treat(): boolean {
    if (this.p.truffle === 'friend' || !this.spend([['Biogel', TREAT]], this.p.cargo)) return false;
    this.p.truffle = 'friend';
    this.unlock('cap');
    return true;
  }
  repairCamp(): boolean {
    if (this.p.camp || !this.spend(CAMP_REPAIR, this.p.cargo)) return false;
    return (this.p.camp = true);
  }

  // ---- Ambrose and Bertha
  /** Tea is mostly air: one free refill per trip. */
  tea(): boolean {
    if (this.p.tea === this.p.trips) return false;
    this.p.tea = this.p.trips;
    this.p.oxygen = this.maxOxygen;
    this.gasp = 0;
    return true;
  }
  plant(id: number): boolean {
    if (!this.p.cargo[id] || this.p.plants.length >= 3) return false;
    if (!--this.p.cargo[id]) delete this.p.cargo[id];
    this.p.plants.push({ id, trip: this.p.trips + 2 });
    return true;
  }
  harvest(): string[] {
    const out: string[] = [];
    this.p.plants = this.p.plants.filter((q) => {
      if (q.trip > this.p.trips) return true;
      if (q.id === ID['Lithium'] && !this.p.grown.includes('lamp')) { this.p.grown.push('lamp'); out.push('The lithium came up as a lamp flower. It sits on your roof now, and your light reaches two blocks further.'); } else if (q.id === ID['Memory shard'] && !this.p.grown.includes('bench')) { this.p.grown.push('bench'); out.push('The shard came up as a bench. There is just enough room for two.'); } else if (q.id === ID['Frozen bug'] && !this.p.grown.includes('beetle')) { this.p.grown.push('beetle'); out.push('The bug came up as a beetle. It fetches dropped ore for you.'); } else {
        let n = 0;
        while (n < 4 && this.take(q.id)) n++;
        if (!n) return true;
        out.push(`A small bush of ${ITEMS[q.id].name.toLowerCase()}. You picked ${n}.`);
      }
      return false;
    });
    return out;
  }
  gift(n: number): boolean {
    const id = ID['Frozen bug'];
    if ((this.p.cargo[id] ?? 0) < n) return false;
    this.p.cargo[id] -= n;
    if (!this.p.cargo[id]) delete this.p.cargo[id];
    this.p.bugs += n;
    if (this.p.bertha === 'new') { this.p.bertha = 'friend'; this.unlock('spider'); }
    if (n >= SILK) this.unlock('weaver');
    return true;
  }
  openLocker() { this.unlock('diver'); }
  wear(l: Partial<Progress['look']>) { Object.assign(this.p.look, l); if (this.docked) this.rest(); }

  /** What to do next, for the line at the top of the screen. {KeyA} stands for whatever is printed on that key. */
  goal(): { text: string; x?: number; y?: number } {
    const p = this.p, rooms = this.world.rooms, at = (r: RoomId) => ({ x: rooms[r].x + rooms[r].w / 2, y: rooms[r].y + rooms[r].h });
    const got = (n: string) => (p.store[ID[n]] ?? 0) + (p.cargo[ID[n]] ?? 0);
    if (!p.sold) {
      if (Object.keys(p.cargo).length > 2 || (this.docked && Object.keys(p.store).length)) return { text: this.docked ? 'Sell your ore. [[Press {KeyE} at the ship|Tap the yellow button]]' : 'Take your ore up to the ship. [[Hold {KeyW} for the jets|Hold the round jets button]]', x: SHIP_X, y: 0 };
      if (p.y < 1) return { text: this.docked ? 'Drive off the metal pad with [[{KeyA} or {KeyD}|the stick, bottom left]]' : '[[Hold {KeyS}|Pull the stick down]] to drill down' };
      return { text: this.p.cargo && Object.keys(p.cargo).length ? 'Collect some more ore' : 'Drill into anything that glitters. [[{KeyA} and {KeyD} drill|Push the stick to drill]] sideways' };
    }
    if (!p.bought) return { text: `Buy your first upgrade at the ship, from ${Math.min(...UPGRADES.map((u) => u.price))} credits`, x: SHIP_X, y: 0 };
    if (!this.reached(1)) return { text: 'Reach the Blue Shafts, around 200 m' };
    if (!p.rebreather) {
      if (this.need(REBREATHER)) return { text: 'Build the Rebreather in the ship workshop', x: SHIP_X, y: 0 };
      return { text: 'Rebreather: ' + REBREATHER.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') };
    }
    if (p.y > 540 && p.y < 690 && p.tea < 0) return { text: 'Find out who is humming at 650 m', ...at('garden') };
    if (p.parts.drill < 2) return { text: 'Get Drill 2, the salt below 700 m is too hard for this one', x: SHIP_X, y: 0 };
    if (!this.reached(2)) return { text: 'Go through Dead Air, around 700 m' };
    if (!p.camp) return { text: `Repair Camp Tallow: ${CAMP_REPAIR.map(([n, k]) => `${Math.min(k, p.cargo[ID[n]] ?? 0)} of ${k} ${n.toLowerCase()}`).join(', ')} on board`, ...at('camp') };
    if (this.fight && !p.fish) return { text: 'Stand on the shore with your lamp on. Hit the fish while it is stuck' };
    if (!p.fish) return p.lake ? { text: 'Face the Old Fish', x: p.lake.x + 4, y: p.lake.y + 5 } : { text: `Follow the voice down, past ${FISH.toLocaleString('en-US')} m` };
    if (!p.ribs) return this.need(RIBS) ? { text: 'Build the Ribbed hull in the ship workshop', x: SHIP_X, y: 0 } : { text: 'Ribbed hull: ' + RIBS.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') };
    if (p.parts.drill < 3) return { text: 'Get Drill 3, the ground below the Crush is harder', x: SHIP_X, y: 0 };
    if (!this.reached(3)) return { text: 'Go through the Crush, around 1,400 m' };
    if (p.words.length < 3) return { text: p.words.length ? `Teach Murmur ${3 - p.words.length} more words` : 'Somebody at 1,800 m is repeating your radio', ...at('murmur') };
    if (!p.said.includes('deck')) return { text: 'Dig down to 2,200 m' };
    if (!p.lining) return this.need(LINING) ? { text: 'Build the Lead lining in the ship workshop', x: SHIP_X, y: 0 } : { text: 'Lead lining: ' + LINING.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') + (got('Lead') < 20 ? '. The Bloom has lead' : '') };
    if (p.parts.drill < 4) return { text: 'Get Drill 4, the ark is made of steel', x: SHIP_X, y: 0 };
    if (!this.reached(4)) return { text: 'Go through the painted wall at 2,200 m' };
    if (!p.quarters) return { text: `Repair the Deck 9 Quarters: ${QUARTERS.map(([n, k]) => `${Math.min(k, p.cargo[ID[n]] ?? 0)} of ${k} ${n.toLowerCase()}`).join(', ')} on board`, ...at('quarters') };
    if (!p.graves) return { text: 'IRIS does not want you to look at 2,800 m', ...at('graves') };
    if (!p.truth) return { text: 'Go home and ask IRIS about the forty-one diggers', x: SHIP_X, y: 0 };
    if (!p.said.includes('bell')) return { text: 'Find the bell, below 3,000 m' };
    if (!p.boron) return this.need(BORON) ? { text: 'Build the Boron hull in the ship workshop', x: SHIP_X, y: 0 } : { text: 'Boron hull: ' + BORON.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') + (got('Boron crystal') < 15 ? '. Both are in Hull Nine' : '. It is in the green rock') };
    if (p.parts.drill < 5) return { text: 'Get Drill 5, the red plating is harder than the grey', x: SHIP_X, y: 0 };
    if (!this.reached(5)) return { text: 'Go through the furnace door at 3,000 m' };
    if (this.fight && !p.arch) return { text: this.shielded ? 'Drive into the glowing rod' : 'His shield is off. Hit him' };
    if (!p.said.includes('copy')) return { text: 'Somebody has a kettle on at 3,500 m', ...at('copy') };
    if (!p.reactor) return { text: `Start the Quiet Reactor: ${Math.min(4, p.cargo[ID['Control rod']] ?? 0)} of 4 control rods on board`, ...at('reactor') };
    if (!p.arch) return { text: 'Talk to the Archsorcerer about the bell', ...at('arch') };
    if (!p.said.includes('glass')) return { text: 'Look at what shines below 3,900 m' };
    if (!p.tungsten) return this.need(TUNGSTEN) ? { text: 'Build the Tungsten shell in the ship workshop', x: SHIP_X, y: 0 } : { text: 'Tungsten shell: ' + TUNGSTEN.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') + '. Both are in the Red Decks' };
    if (p.parts.drill < 6) return { text: 'Get Drill 6, the glass is harder than steel', x: SHIP_X, y: 0 };
    if (!this.reached(6)) return { text: 'Go down into the glass at 3,900 m' };
    if (!p.said.includes('reading')) return { text: 'Somebody is stamping books at 4,180 m', ...at('reading') };
    if (!p.first) return { text: 'Find the oldest memory, around 4,400 m', ...at('memory') };
    if (!p.said.includes('frost')) return { text: 'Follow your own voice, down to 4,800 m' };
    if (!p.heated) return this.need(HEATED) ? { text: 'Build the Heated hull in the ship workshop', x: SHIP_X, y: 0 } : { text: 'Heated hull: ' + HEATED.map(([n, k]) => `${Math.min(k, got(n))} of ${k} ${n.toLowerCase()}`).join(', ') + '. Both are in the Red Decks' };
    if (!this.reached(7)) return { text: 'Go through the frost at 4,800 m' };
    if (this.fight && p.one === 'new') return { text: 'Keep moving. They only rest after a jump or a charge' };
    if (p.rider) return { text: 'Take Ambrose to the old tree', ...at('tree') };
    if (p.one === 'new') return { text: 'Somebody is waiting on the last island', ...at('one') };
    if (!p.ends.length) return { text: 'The chair is right below', ...at('chair') };
    if (p.truffle === 'new') return { text: 'Somebody is snoring inside the Great Cap', ...at('truffle') };
    return { text: `The story is told. Endings seen: ${p.ends.length} of 4` };
  }
}
