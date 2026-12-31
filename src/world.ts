import { BOTTOM, CAP_ITEMS, FURNACE, H, HIVE_ITEMS, ID, ITEMS, POD, REBREATHER, RIBS, SALT_END, SHIP_X, SKY, SKY_ITEMS, STACKS, TRACK, TRACKS, W, WALL, ZONES } from './data.ts';
import { hash, noise, rng } from './rng.ts';

export const AIR = 0, ROCK = 1, BRINE = 2, PLATE = 3, SOIL = 4, DEAD = 5, PRESS = 6, GROWTH = 7, HEDGE = 8, FLESH = 9, PAINT = 10, HOT = 11, HULL = 12, WAX = 13, DOOR = 14, LAVA = 15, ORE = 16, RED = 200, CLOUD = 202, GLASS = 203, PANE = 204, FROST = 205, TURF = 206;
export const GATE_THICK = 6;

export const isOre = (t: number) => t >= ORE && t < RED;
/** Living walls. The machine pushes through these in any direction, so they can never trap it. */
export const isSoft = (t: number) => t === GROWTH || t === HEDGE;
export const isSolid = (t: number) => t !== AIR && t !== BRINE && t !== LAVA;

/** A room, in blocks: x and y are the top left corner of the open space. */
export interface Room { x: number; y: number; w: number; h: number }
export type RoomId = 'garden' | 'bertha' | 'camp' | 'locker' | 'murmur' | 'truffle' | 'other' | 'tansy' | 'quarters' | 'kest' | 'graves' | 'hive' | 'copy' | 'reactor' | 'arch' | 'reading' | 'memory' | 'tree' | 'one' | 'chair' | 'mint' | 'cabin';

export class World {
  readonly seed: number;
  readonly t = new Uint8Array(W * H);
  /** Plants and icicles in natural caves. 0 is none. */
  readonly deco = new Uint8Array(W * H);
  /** Blocks that differ from the generated world. This is what gets saved. */
  readonly changed = new Map<number, number>();
  readonly edges: Int16Array[] = [];
  readonly biome: number[];
  rooms!: Record<RoomId, Room>;
  /** The Honey Works: a deck that belongs to the bees. */
  honey!: { x: number; y: number; rx: number; ry: number };
  /** The Frozen Storm, with its bolts of solid lightning. */
  storm!: { x: number; y: number; rx: number; ry: number; bolts: [number, number][][] };
  /** The islands of the Cold Core: the same in every world. */
  islands: { x: number; y: number; w: number; deep: number }[] = [];
  /** Where your first helmet lies. */
  helmet: [number, number] = [0, 0];
  /** Old scenes floating in the glass of the Memory Stacks. */
  memories: [number, number][] = [];
  /** Sealed cabins in Hull Nine, and the shafts where the lifts still run, on spells. */
  cabins: Room[] = [];
  lifts: { x: number; y0: number; y1: number }[] = [];
  /** The Great Cap: one giant mushroom per world, with its own ground. */
  cap!: { x: number; y: number; rx: number; ry: number };

  constructor(seed: number) {
    this.seed = seed;
    this.biome = ZONES.map((_, i) => Math.floor(hash(i, 77, seed) * 3));
    for (let z = 1; z < 4; z++) {
      this.edges[z] = Int16Array.from({ length: W }, (_, x) => ZONES[z].from + Math.round((noise(x / 34, z * 9, seed) - 0.5) * 36 + (noise(x / 9, z * 9 + 4, seed) - 0.5) * 8));
    }
    this.edges[4] = new Int16Array(W).fill(WALL);
    this.edges[5] = new Int16Array(W).fill(FURNACE);
    this.edges[6] = new Int16Array(W).fill(STACKS);
    this.edges[7] = new Int16Array(W).fill(SKY);
    this.generate();
  }

  zone(x: number, y: number): number {
    const c = x < 0 ? 0 : x >= W ? W - 1 : x | 0;
    return y >= SKY ? 7 : y >= STACKS ? 6 : y >= FURNACE ? 5 : y >= WALL ? 4 : y >= this.edges[3][c] ? 3 : y >= this.edges[2][c] ? 2 : y >= this.edges[1][c] ? 1 : 0;
  }

  get(x: number, y: number): number {
    if (y < 0) return AIR;
    if (x < 0 || x >= W || y >= H) return PRESS;
    return this.t[y * W + x];
  }

  solid(x: number, y: number): boolean {
    return isSolid(this.get(x, y));
  }

  set(x: number, y: number, v: number) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    this.t[y * W + x] = v;
    this.changed.set(y * W + x, v);
  }

  /** Opens a block, and lets salt water run in if it touches some. */
  dig(x: number, y: number) {
    this.set(x, y, AIR);
    const near = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1)];
    if (near.includes(BRINE)) this.flood(x, y, BRINE, 900);
    else if (near.includes(LAVA)) this.flood(x, y, LAVA, 40); // lava is slow and does not get far
  }

  /** Water runs down and sideways, never up. */
  private flood(x: number, y: number, liquid: number, most: number) {
    const todo = [[x, y]];
    for (let n = 0; todo.length && n < most; n++) {
      const [cx, cy] = todo.pop()!;
      if (this.get(cx, cy) !== AIR || cy < 0 || (liquid === BRINE && cy < WALL && cy >= this.edges[3][Math.max(0, Math.min(W - 1, cx))] - 1)) continue; // the sea stays above the Crush
      this.set(cx, cy, liquid);
      todo.push([cx - 1, cy], [cx + 1, cy], [cx, cy + 1]);
    }
  }

  private generate() {
    const { t, seed, deco } = this, R = rng(seed ^ 0x5bd1e995);
    // caves: wide in the snow, tall wells in the ice, long halls in the salt
    // The first three zones are made exactly as in version 0.1, or saved games would not fit their world any more.
    const shape = [[14, 9], [8, 24], [30, 9]];
    const cut = [[0.69, 0.66, 0.7], [0.67, 0.63, 0.66], [0.64, 0.66, 0.65]];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (y >= SALT_END) { t[y * W + x] = PRESS; continue; }
        const z = Math.min(2, this.zone(x, y)), [sx, sy] = shape[z];
        const n = noise(x / sx, y / sy, seed + z) * 0.72 + noise(x / 4, y / 4, seed + 9) * 0.28;
        const open = y > 24 && n > cut[z][this.biome[z]] + Math.max(0, 60 - y) * 0.003;
        t[y * W + x] = open ? AIR : ROCK;
      }
    }
    this.scatter(R, 3, SALT_END);
    this.pools(R);
    // Dead Air: a sealed layer across the whole map
    for (let x = 0; x < W; x++) {
      const e = this.edges[2][x];
      for (let y = e - 1; y <= e + GATE_THICK; y++) t[y * W + x] = y === e - 1 || y === e + GATE_THICK ? ROCK : DEAD;
    }
    for (let i = 0; i < 260; i++) {
      const x = 4 + Math.floor(R() * (W - 8));
      t[(this.edges[2][x] + 1 + Math.floor(R() * 4)) * W + x] = ORE + ID['Breathless pearl'];
    }
    this.placeRooms(R);
    this.bloom(rng(seed ^ 0x1b873593));
    this.hull(rng(seed ^ 0x52dce729));
    this.red(rng(seed ^ 0x2545f491));
    this.stacks(rng(seed ^ 0x3c6ef372));
    this.core();
    for (let x = SHIP_X - 9; x < SHIP_X + 9; x++) t[x] = PLATE;
    for (let y = 8; y < WALL; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (t[i] !== AIR || this.inRoom(x, y)) continue;
        const h = hash(x, y, seed + 3), below = t[i + W];
        if (y > SALT_END && (below === ROCK || below === FLESH)) { this.sprout(x, y, h); continue; }
        if (t[i + W] === ROCK && h < 0.16) deco[i] = h < 0.05 ? 2 : 1;
        else if (t[i - W] === ROCK && h > 0.86) deco[i] = 3;
        else if (this.zone(x, y) === 1 && t[i - W] === ROCK && isSolid(t[i - 1]) && h < (this.biome[1] === 2 ? 0.6 : 0.3)) deco[i] = 4;
        else if (this.zone(x, y) === 1 && t[i - W] === ROCK && isSolid(t[i + 1]) && h < (this.biome[1] === 2 ? 0.6 : 0.3)) deco[i] = 5;
      }
    }
    this.leadVeins();
  }

  /** Version 0.3 added lead to the Bloom. It only replaces plain rock, so older saves keep their tunnels. */
  private leadVeins() {
    const { t } = this;
    for (let y = 1450; y < WALL - 6; y++) for (let x = 2; x < W - 2; x++) {
      if (hash(x, y, this.seed + 71) > 0.005) continue;
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (t[(y + b) * W + x + a] === ROCK && hash(x + a, y + b, this.seed + 73) < 0.8) t[(y + b) * W + x + a] = ORE + ID['Lead'];
    }
  }

  /** Ore grows in small clusters. */
  private scatter(R: () => number, y0: number, y1: number, ground = ROCK, zone = ground === HULL ? 4 : 3) {
    const { t } = this, here = ZONES.map((_, z) => ITEMS.map((it, k) => ({ k, cut: it.rate / (k === POD ? 1 : 2.5), ok: it.zones.includes(z) })).filter((q) => q.ok));
    for (let y = y0; y < y1 - 2; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (t[y * W + x] !== ground) continue;
        const z = y1 === SALT_END ? Math.min(2, this.zone(x, y)) : zone;
        let r = R() * 100;
        for (const { k, cut } of here[z]) {
          r -= cut;
          if (r > 0) continue;
          let cx = x, cy = y;
          for (let n = k === POD ? 1 : 1 + Math.floor(R() * 4); n > 0; n--) {
            if (cy > 2 && cy < y1 - 2 && cx > 0 && cx < W - 1 && t[cy * W + cx] === ground && Math.min(y1 === SALT_END ? 2 : zone, this.zone(cx, cy)) === z) t[cy * W + cx] = ORE + k;
            if (R() < 0.5) cx += R() < 0.5 ? 1 : -1; else cy += 1;
          }
          break;
        }
      }
    }
  }

  /** Each cave of the Brine Dark is filled to its own flat level. */
  private pools(R: () => number) {
    const { t } = this, seen = new Uint8Array(W * H), top = ZONES[2].from - 30;
    for (let i = top * W; i < SALT_END * W; i++) {
      if (t[i] !== AIR || seen[i]) continue;
      const cells = [i];
      seen[i] = 1;
      let lo = H, hi = 0;
      for (let n = 0; n < cells.length; n++) {
        const c = cells[n], x = c % W, y = (c / W) | 0;
        lo = Math.min(lo, y); hi = Math.max(hi, y);
        for (const d of [x > 0 ? c - 1 : c, x < W - 1 ? c + 1 : c, c - W, c + W]) if (t[d] === AIR && !seen[d] && d >= top * W) { seen[d] = 1; cells.push(d); }
      }
      if (cells.length < 12) continue;
      const fill = this.biome[2] === 0 ? 0.75 : 0.5, level = hi - (hi - lo + 1) * (R() < 0.8 ? fill * (0.6 + R() * 0.5) : 0);
      for (const c of cells) { const y = (c / W) | 0; if (y > level && this.zone(c % W, y) >= 2) t[c] = BRINE; }
    }
  }

  private placeRooms(R: () => number) {
    const side = R() < 0.5 ? 1 : -1, off = (a: number, b: number) => Math.round(a + R() * (b - a));
    const gx = SHIP_X + side * off(38, 62), bx = SHIP_X - side * off(34, 56), cx = SHIP_X + off(-24, 24), lx = SHIP_X + side * off(36, 66);
    const cy = Math.max(...this.edges[2].slice(cx - 12, cx + 12)) + GATE_THICK + 14;
    this.rooms = {
      garden: { x: gx - 6, y: 645, w: 12, h: 5 },
      bertha: { x: bx - 14, y: 611, w: 28, h: 9 },
      camp: { x: cx - 6, y: cy, w: 12, h: 5 },
      locker: { x: lx - 4, y: 996, w: 8, h: 4 },
    } as Record<RoomId, Room>;
    for (const [id, r] of Object.entries(this.rooms)) this.carve(id, r, id === 'garden' ? SOIL : id === 'bertha' ? ROCK : PLATE);
  }

  private carve(id: string, r: Room, floor: number, walls = ROCK) {
    {
      for (let y = r.y - 2; y < r.y + r.h + 2; y++) {
        for (let x = r.x - 2; x < r.x + r.w + 2; x++) {
          const inside = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
          const round = id === 'bertha' && (y === r.y || y === r.y + 1) && (x < r.x + 3 - (y - r.y) || x >= r.x + r.w - 3 + (y - r.y));
          this.t[y * W + x] = inside && !round ? AIR : y >= r.y + r.h && y < r.y + r.h + (floor === PLATE ? 1 : 2) && x >= r.x && x < r.x + r.w ? floor : walls;
        }
      }
    }
  }

  // ---- the Bloom
  inCap(x: number, y: number): boolean {
    const c = this.cap;
    return ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 < 1 && y < c.y + c.ry * 0.62;
  }

  private bloom(R: () => number) {
    const { t, seed } = this, off = (a: number, b: number) => Math.round(a + R() * (b - a)), side = R() < 0.5 ? 1 : -1;
    this.cap = { x: SHIP_X + side * off(46, 70), y: off(1880, 1930), rx: 38, ry: 27 };
    const cut = [0.6, 0.62, 0.59][this.biome[3]];
    for (let y = SALT_END - 40; y < WALL + 3; y++) {
      for (let x = 0; x < W; x++) {
        const e = this.edges[3][x];
        if (y < e - 1) continue;
        if (y < e + GATE_THICK) { t[y * W + x] = y === e - 1 ? ROCK : PRESS; continue; }
        if (y >= WALL) { t[y * W + x] = y < WALL + 3 ? PLATE : PRESS; continue; }
        const cap = this.inCap(x, y), n = noise(x / 19, y / 13, seed + 31) * 0.75 + noise(x / 4, y / 4, seed + 37) * 0.25;
        t[y * W + x] = y > e + GATE_THICK + 2 && y < WALL - 2 && n > (cap ? 0.57 : cut) ? AIR : cap ? FLESH : ROCK;
      }
    }
    this.scatter(R, SALT_END - 40, WALL);
    for (let i = 0; i < 230; i++) {
      const x = 4 + Math.floor(R() * (W - 8));
      t[(this.edges[3][x] + 1 + Math.floor(R() * 4)) * W + x] = ORE + ID['Pressed gem'];
    }
    // the Great Cap has its own things in its own ground
    const c = this.cap, flesh: number[] = [];
    for (let y = c.y - c.ry; y < c.y + c.ry; y++) for (let x = c.x - c.rx; x < c.x + c.rx; x++) if (t[y * W + x] === FLESH) flesh.push(y * W + x);
    for (const i of flesh) {
      let r = R() * 100;
      for (const n of CAP_ITEMS) if ((r -= ITEMS[ID[n]].rate) < 0) { t[i] = ORE + ID[n]; break; }
    }
    for (let k = 0; k < 3; k++) t[flesh[Math.floor(R() * flesh.length)]] = ORE + ID['Truffle heart'];
    this.rooms.truffle = { x: c.x - 12, y: c.y - 1, w: 24, h: 10 };
    this.rooms.murmur = { x: SHIP_X - side * off(28, 50) - 7, y: 1794, w: 14, h: 6 };
    this.carve('truffle', this.rooms.truffle, FLESH, FLESH);
    this.carve('murmur', this.rooms.murmur, SOIL);
  }

  /** Mushrooms, small plants and spore vents on the cave floors of the Bloom. */
  private sprout(x: number, y: number, h: number) {
    const { t, deco } = this, i = y * W + x, room = (n: number, w: number) => { for (let k = 0; k < n; k++) for (let d = -w; d <= w; d++) if (isSolid(t[i - k * W + d]) || deco[i - k * W + d] > 5) return false; return true; };
    if (h < 0.1 && room(4, 1)) deco[i] = 6;
    else if (h < 0.2 && room(4, 0)) deco[i] = 7;
    else if (h < (this.biome[3] === 0 ? 0.26 : 0.23) && room(7, 0)) deco[i] = 8;
    else if (h < 0.42) deco[i] = h < 0.3 ? 2 : 1;
  }

  // ---- Hull Nine
  inHive(x: number, y: number): boolean {
    const c = this.honey;
    return ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 < 1;
  }

  /** Not caves this time: decks with corridors and halls, sealed cabins, lift shafts and one railway. */
  private hull(R: () => number) {
    const { t, deco } = this, off = (a: number, b: number) => Math.round(a + R() * (b - a)), side = R() < 0.5 ? 1 : -1;
    const put = (x: number, y: number, v: number) => { if (x > 1 && x < W - 2 && y > WALL + 9 && y < FURNACE) t[y * W + x] = v; };
    for (let y = WALL; y < STACKS; y++) for (let x = 0; x < W; x++) t[y * W + x] = y < WALL + 3 ? PAINT : y < WALL + 9 ? HOT : y < FURNACE ? HULL : y < FURNACE + 6 ? HOT : PRESS;
    // hot pockets, where the reactor leaks
    for (let k = 0; k < 90; k++) {
      const cx = off(10, W - 10), cy = off(WALL + 30, FURNACE - 14), r = 2 + R() * 2.5;
      for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < r) put(cx + x, cy + y, HOT);
    }
    // corridors and halls, deck by deck
    for (let y = WALL + 16; y < FURNACE - 10; y += 12) {
      for (let x = 4 + off(0, 12); x < W - 12;) {
        const w = off(14, 34), tall = R() < 0.25 ? off(7, 9) : 4;
        if (R() < 0.78) for (let cx = x; cx < x + w; cx++) for (let cy = y + 4 - tall; cy < y + 4; cy++) put(cx, cy, AIR);
        x += w + off(3, 10);
      }
    }
    for (let k = 0; k < 60; k++) {
      const x = off(8, W - 9), y0 = off(WALL + 14, FURNACE - 90), y1 = Math.min(FURNACE - 7, y0 + off(50, 120));
      if (this.lifts.some((l) => Math.abs(l.x - x) < 9 && l.y0 < y1 + 6 && l.y1 > y0 - 6)) continue;
      this.lifts.push({ x, y0, y1 });
      for (let y = y0; y < y1; y++) for (let d = -1; d <= 1; d++) put(x + d, y, AIR);
    }
    this.scatter(R, WALL + 9, FURNACE, HULL);
    for (let i = WALL * W; i < (FURNACE + 6) * W; i++) if (t[i] === HOT && R() < 0.09) t[i] = ORE + ID[R() < 0.6 ? 'Pitchblende' : 'Radium salt'];
    // the Honey Works
    this.honey = { x: SHIP_X + side * off(48, 74), y: off(2670, 2720), rx: 36, ry: 24 };
    const c = this.honey;
    for (let y = c.y - c.ry; y <= c.y + c.ry; y++) {
      for (let x = c.x - c.rx; x <= c.x + c.rx; x++) {
        if (!this.inHive(x, y)) continue;
        const n = noise(x / 9, y / 6, this.seed + 51) * 0.8 + noise(x / 3, y / 3, this.seed + 53) * 0.2;
        let v = n > 0.52 ? AIR : WAX, r = R() * 100;
        if (v === WAX) for (const k of HIVE_ITEMS) if ((r -= ITEMS[ID[k]].rate) < 0) { v = ORE + ID[k]; break; }
        put(x, y, v);
      }
    }
    // the Night Train runs from one end of the ark to the other
    for (let x = 0; x < W; x++) {
      for (let y = TRACK - 6; y < TRACK; y++) t[y * W + x] = AIR;
      t[TRACK * W + x] = HULL;
      if (isOre(t[(TRACK - 7) * W + x])) t[(TRACK - 7) * W + x] = HULL;
    }
    const near = (a: number, b: number, s = side) => SHIP_X + s * off(a, b);
    Object.assign(this.rooms, {
      other: { x: near(10, 26) - 6, y: 2346, w: 12, h: 4 },
      tansy: { x: near(16, 40, -side) - 7, y: 2396, w: 14, h: 5 },
      quarters: { x: near(6, 22, -side) - 6, y: TRACK - 5, w: 12, h: 5 },
      kest: { x: near(20, 44, -side) - 8, y: 2596, w: 16, h: 5 },
      graves: { x: near(30, 50, -side) - 22, y: 2794, w: 44, h: 7 },
      hive: { x: c.x - 9, y: c.y - 3, w: 18, h: 6 },
    });
    for (const id of ['other', 'tansy', 'quarters', 'kest', 'graves', 'hive'] as const) this.carve(id, this.rooms[id], PLATE, id === 'hive' ? WAX : HULL);
    for (let y = TRACK - 6; y < TRACK; y++) for (let d = 1; d < 3; d++) { const q = this.rooms.quarters; t[y * W + q.x - d] = t[y * W + q.x + q.w - 1 + d] = AIR; } // the train stops at the quarters
    this.lifts = this.lifts.filter((l) => !Object.values(this.rooms).some((r) => l.x > r.x - 4 && l.x < r.x + r.w + 4 && l.y0 < r.y + r.h + 3 && l.y1 > r.y - 3) && !(l.y0 < TRACK + 2 && l.y1 > TRACK - 8) && !this.inHive(l.x, l.y0) && !this.inHive(l.x, l.y1) && !this.inHive(l.x, (l.y0 + l.y1) / 2));
    // sealed cabins: steel all around, one door
    for (let k = 0; k < 400 && this.cabins.length < 70; k++) {
      const r = { x: off(8, W - 18), y: WALL + 16 + 12 * off(1, 63), w: 6, h: 4 }, pad = { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 };
      const hits = (q: Room) => pad.x < q.x + q.w && pad.x + pad.w > q.x && pad.y < q.y + q.h && pad.y + pad.h > q.y;
      if (r.y > FURNACE - 14 || hits({ x: 0, y: TRACK - 8, w: W, h: 10 }) || Object.values(this.rooms).some(hits) || this.cabins.some(hits) || this.lifts.some((l) => hits({ x: l.x - 2, y: l.y0, w: 5, h: l.y1 - l.y0 })) || this.inHive(r.x, r.y) || this.inHive(r.x + r.w, r.y + r.h)) continue;
      const left = R() < 0.5;
      for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) t[y * W + x] = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h ? AIR : PLATE;
      for (let y = r.y + 1; y < r.y + r.h; y++) {
        t[y * W + (left ? r.x - 1 : r.x + r.w)] = DOOR;
        for (let d = 2; d < 5; d++) t[y * W + (left ? r.x - d : r.x + r.w - 1 + d)] = AIR; // a landing in front of the door
      }
      const loot = ['Crew log', R() < 0.5 ? 'Superconductor' : 'Circuit slab', R() < 0.5 ? 'Boron crystal' : 'Superconductor'];
      loot.forEach((n, q) => { t[(r.y + r.h - 1) * W + r.x + 1 + q * 2] = ORE + ID[n]; });
      this.cabins.push(r);
    }
    // furniture
    for (let y = WALL + 12; y < FURNACE - 1; y++) {
      for (let x = 3; x < W - 3; x++) {
        const i = y * W + x, h = hash(x, y, this.seed + 61);
        if (t[i] !== AIR || !isSolid(t[i + W]) || t[i + W] === PLATE || h > 0.09 || isSolid(t[i - 1]) || isSolid(t[i + 1]) || isSolid(t[i - W]) || isSolid(t[i - 2 * W])) continue;
        deco[i] = this.inHive(x, y) ? 0 : h < 0.035 ? 10 : h < 0.055 ? 11 : h < 0.07 ? 12 : h < 0.08 ? 13 : 0;
      }
    }
  }

  // ---- the Red Decks
  inStorm(x: number, y: number): boolean {
    const c = this.storm;
    return ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 < 1;
  }

  /** The furnace: halls with lava on the floor, chimneys, one frozen storm, and line B of the Night Train. */
  private red(R: () => number) {
    const { t, deco } = this, off = (a: number, b: number) => Math.round(a + R() * (b - a)), side = R() < 0.5 ? 1 : -1, top = FURNACE + 9;
    const put = (x: number, y: number, v: number) => { if (x > 1 && x < W - 2 && y > top && y < STACKS - 1) t[y * W + x] = v; };
    for (let y = FURNACE; y < STACKS + 9; y++) for (let x = 0; x < W; x++) {
      if (y < FURNACE + 6 && isOre(t[y * W + x])) continue;
      t[y * W + x] = y < top ? HOT : y < STACKS ? RED : y < STACKS + 9 ? HOT : PRESS;
    }
    for (let k = 0; k < 120; k++) {
      const cx = off(10, W - 10), cy = off(top + 20, STACKS - 14), r = 2 + R() * 2.5;
      for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, y) < r) put(cx + x, cy + y, HOT);
    }
    // halls, some with a step down in the middle where the lava collects
    for (let y = top + 8; y < STACKS - 16; y += 14) {
      for (let x = 4 + off(0, 14); x < W - 14;) {
        const w = off(16, 38), tall = off(5, 8), pool = R() < (this.biome[5] === 1 ? 0.28 : 0.42), wet = this.biome[5] === 2 && R() < 0.6;
        if (R() < 0.76) for (let cx = x; cx < x + w; cx++) {
          for (let cy = y + 6 - tall; cy < y + 6; cy++) put(cx, cy, AIR);
          if (pool && cx > x + 4 && cx < x + w - 5) for (let d = 0; d < 2; d++) put(cx, y + 6 + d, wet ? BRINE : LAVA);
        }
        x += w + off(4, 10);
      }
    }
    for (let k = 0; k < 46; k++) { // chimneys, with hot air at the bottom
      const x = off(8, W - 9), y0 = off(top + 8, STACKS - 70), y1 = y0 + off(16, 50);
      for (let y = y0; y < y1; y++) for (let d = -1; d <= 1; d++) if (t[y * W + x + d] !== LAVA && t[y * W + x + d] !== BRINE) put(x + d, y, AIR);
    }
    this.scatter(R, top, STACKS, RED, 5);
    for (let i = FURNACE * W; i < STACKS * W; i++) if (t[i] === HOT && R() < 0.12) t[i] = ORE + ID[R() < 0.7 ? 'Uranium' : 'Radium salt'];
    for (const y0 of [TRACKS[1]]) for (let x = 0; x < W; x++) {
      for (let y = y0 - 6; y < y0; y++) t[y * W + x] = AIR;
      for (const y of [y0 - 7, y0, y0 + 1]) t[y * W + x] = RED;
    }
    this.frozenStorm(R, side, off);
    for (let y = STACKS - 34; y < STACKS - 31; y++) for (let x = 0; x < W; x++) t[y * W + x] = RED; // the locked layer below the Archsorcerer
    const near = (a: number, b: number, s = side) => SHIP_X + s * off(a, b);
    Object.assign(this.rooms, {
      copy: { x: near(12, 34, -side) - 7, y: 3496, w: 14, h: 5 },
      reactor: { x: near(10, 30) - 9, y: 3693, w: 18, h: 7 },
      arch: { x: near(4, 24, -side) - 17, y: 3836, w: 34, h: 14 },
    });
    for (const id of ['copy', 'reactor', 'arch'] as const) this.carve(id, this.rooms[id], PLATE, RED);
    for (let x = 14; x < 20; x++) t[(this.rooms.arch.y + 8) * W + this.rooms.arch.x + x] = PLATE; // his balcony
    for (const r of [this.rooms.copy, this.rooms.reactor, this.rooms.arch]) for (let y = r.y - 6; y < r.y + r.h + 5; y++) for (let x = r.x - 5; x < r.x + r.w + 5; x++) if (t[y * W + x] === LAVA || t[y * W + x] === BRINE) t[y * W + x] = RED; // no lava next to people
    for (let y = top; y < STACKS - 1; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x, h = hash(x, y, this.seed + 81);
      if (t[i] !== AIR || t[i + W] !== RED || h > 0.1 || this.inStorm(x, y) || this.inRoom(x, y) || TRACKS.includes(y + 1)) continue;
      if (h < 0.016 && !isSolid(t[i - 5 * W])) deco[i] = 8;
      else if (!isSolid(t[i - 1]) && !isSolid(t[i + 1]) && !isSolid(t[i - 2 * W])) deco[i] = h < 0.045 ? 10 : h < 0.065 ? 11 : h < 0.08 ? 12 : 0;
    }
  }

  /** A thunderstorm that froze in the hottest place there is. */
  private frozenStorm(R: () => number, side: number, off: (a: number, b: number) => number) {
    const { t } = this, c = (this.storm = { x: SHIP_X + side * off(46, 72), y: off(3270, 3330), rx: 34, ry: 21, bolts: [] as [number, number][][] });
    for (let y = c.y - c.ry - 3; y <= c.y + c.ry + 3; y++) for (let x = c.x - c.rx - 3; x <= c.x + c.rx + 3; x++) {
      const d = ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2;
      if (d < 1) t[y * W + x] = d > 0.8 || y > c.y + c.ry * 0.55 + Math.sin(x / 5) * 2 ? CLOUD : AIR;
      else if (d < 1.3 && (t[y * W + x] === LAVA || t[y * W + x] === BRINE)) t[y * W + x] = RED;
    }
    for (const bx of [-20, -13, -5, 5, 13, 20]) {
      const pts: [number, number][] = [];
      let x = c.x + bx + off(-2, 2);
      for (let y = c.y - c.ry; y < c.y + c.ry * 0.62; y++) {
        if (!this.inStorm(x, y)) continue;
        if (t[y * W + x] === CLOUD) { if (pts.length) break; continue; }
        pts.push([x, y]);
        if (y % 3 === 1 || R() < 0.35) t[y * W + x] = ORE + ID['Solid lightning'];
        if (R() < 0.55 && pts.length > 2) x += R() < 0.5 ? 1 : -1;
      }
      c.bolts.push(pts);
    }
    for (let k = 0; k < 46; k++) {
      const x = c.x + off(-28, 28), y = c.y + off(-14, 8);
      if (t[y * W + x] === AIR) t[y * W + x] = ORE + ID['Hanging rain'];
    }
    for (let k = 0, n = 0; k < 200 && n < 5; k++) { const i = (c.y + off(8, 18)) * W + c.x + off(-24, 24); if (t[i] === CLOUD) { t[i] = ORE + ID['Thunder in a jar']; n++; } }
  }

  // ---- the Memory Stacks
  /** A library of glass: wide halls full of hanging shelves. Some shelves are only a thin pane. */
  private stacks(R: () => number) {
    const { t, deco, seed } = this, off = (a: number, b: number) => Math.round(a + R() * (b - a)), side = R() < 0.5 ? 1 : -1, top = STACKS + 9;
    for (let y = top; y < SKY + 9; y++) for (let x = 0; x < W; x++) {
      if (y >= SKY) { t[y * W + x] = y < SKY + 9 ? FROST : PRESS; continue; }
      const n = noise(x / 27, y / 13, seed + 91) * 0.78 + noise(x / 5, y / 5, seed + 93) * 0.22;
      t[y * W + x] = y > top + 3 && y < SKY - 4 && n > 0.53 ? AIR : GLASS;
    }
    // shelves
    for (let y = top + 10; y < SKY - 10; y += 7) {
      for (let x = 6; x < W - 16;) {
        const w = off(4, 9), thin = R() < 0.4;
        let free = R() < 0.62;
        for (let k = -1; free && k <= w; k++) if (t[y * W + x + k] !== AIR || t[(y - 3) * W + x + k] !== AIR || t[(y + 3) * W + x + k] !== AIR) free = false;
        if (free) for (let k = 0; k < w; k++) t[y * W + x + k] = thin ? PANE : GLASS;
        x += free ? w + off(3, 7) : 3;
      }
    }
    this.scatter(R, top, SKY - 1, GLASS, 6);
    for (let k = 0; k < 110; k++) { // hot spots, where the reactor dreams
      const cx = off(10, W - 10), cy = off(top + 20, SKY - 14), r = 1.6 + R() * 2;
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) < r && t[(cy + y) * W + cx + x] === GLASS) t[(cy + y) * W + cx + x] = R() < 0.14 ? ORE + ID['Corium'] : HOT;
    }
    const line = TRACKS[2];
    for (let x = 0; x < W; x++) {
      for (let y = line - 6; y < line; y++) t[y * W + x] = AIR;
      for (const y of [line - 7, line, line + 1]) t[y * W + x] = GLASS;
    }
    const near = (a: number, b: number, s = side) => SHIP_X + s * off(a, b);
    Object.assign(this.rooms, { reading: { x: near(8, 30) - 11, y: 4172, w: 22, h: 8 }, memory: { x: near(14, 40, -side) - 9, y: 4392, w: 18, h: 8 } });
    for (const id of ['reading', 'memory'] as const) this.carve(id, this.rooms[id], PLATE, GLASS);
    // somewhere to stand, with room above
    const spot = (y0: number, y1: number, spread: number): [number, number] => {
      for (let k = 0; k < 4000; k++) {
        const x = SHIP_X + off(-spread, spread), y = off(y0, y1), i = y * W + x;
        if (t[i] === AIR && t[i + W] === GLASS && t[i - W] === AIR && t[i - 2 * W] === AIR && t[i + 1] === AIR && t[i - 1] === AIR && !this.inRoom(x, y) && Math.abs(y - line) > 9) return [x, y];
      }
      return [SHIP_X, y1];
    };
    for (let k = 0; k < 10; k++) this.memories.push(spot(top + 12 + k * 84, top + 12 + (k + 1) * 84, 90));
    for (let k = 0; k < 5; k++) { const [x, y] = spot(3960 + k * 130, 3960 + (k + 1) * 130, 70); t[y * W + x] = ORE + ID['Overdue book']; }
    for (let y = top + 4; y < SKY - 2; y++) for (let x = 3; x < W - 3; x++) {
      const i = y * W + x, h = hash(x, y, seed + 97);
      if (t[i] !== AIR || t[i + W] !== GLASS || h > 0.13 || this.inRoom(x, y) || y + 1 === line || isSolid(t[i - 1]) || isSolid(t[i + 1]) || isSolid(t[i - W]) || isSolid(t[i - 2 * W])) continue;
      deco[i] = h < 0.06 ? 10 : h < 0.075 ? 11 : h < 0.09 ? 12 : h < 0.1 ? 8 : 0;
    }
  }

  // ---- the Cold Core
  /** A blue sky, five kilometres down. It does not depend on the seed: everybody finds the same place. */
  private core() {
    const { t, deco } = this, R = rng(5900), off = (a: number, b: number) => Math.round(a + R() * (b - a)), top = SKY + 9, S = SHIP_X;
    for (let y = top; y < H; y++) t.fill(y < BOTTOM ? AIR : y < BOTTOM + 4 ? PLATE : PRESS, y * W, (y + 1) * W);
    const isle = (x: number, y: number, w: number, deep: number) => {
      this.islands.push({ x, y, w, deep });
      for (let c = 0; c < w; c++) {
        const u = Math.abs((c + 0.5) / w - 0.5) * 2, d = Math.max(1, Math.round(deep * (1 - u ** 2.4) + (hash(x + c, y, 9) - 0.5) * 2.4));
        for (let k = 0; k < d; k++) t[(y + k) * W + x + c] = TURF;
      }
    };
    const rooms = { tree: { x: S - 14, y: 4990, w: 24, h: 10 }, one: { x: S - 22, y: 5786, w: 44, h: 14 }, chair: { x: S - 9, y: BOTTOM - 10, w: 18, h: 10 } };
    isle(S - 17, 5000, 31, 9);
    isle(S - 25, 5800, 50, 6);
    const free = (x: number, y: number, w: number, deep: number) => this.islands.every((q) => x > q.x + q.w + 3 || x + w < q.x - 3 || y > q.y + q.deep + 7 || y + deep < q.y - 7) && !(y > BOTTOM - 26) && !Object.values(rooms).some((r) => x < r.x + r.w + 2 && x + w > r.x - 2 && y < r.y + r.h && y + deep > r.y - 4);
    for (let k = 0; k < 2600 && this.islands.length < 150; k++) {
      const w = off(8, 26), deep = off(3, 5 + w / 4), x = off(6, W - 34), y = off(top + 12, BOTTOM - 40), near = Math.abs(x + w / 2 - S) < 130;
      if ((near || R() < 0.3) && free(x, y, w, deep)) isle(x, y, w, deep);
    }
    for (const q of this.islands) for (let y = q.y + 1; y < q.y + q.deep + 2; y++) for (let x = q.x; x < q.x + q.w; x++) {
      if (t[y * W + x] !== TURF || q.y === 5800) continue;
      let r = R() * 100;
      for (const n of SKY_ITEMS) if ((r -= ITEMS[ID[n]].rate) < 0) { t[y * W + x] = ORE + ID[n]; break; }
    }
    const h = this.islands.filter((q) => q.y > 5300 && q.y < 5600 && Math.abs(q.x - S) < 90)[2];
    this.helmet = [h.x + (h.w >> 1), h.y - 1];
    for (const q of this.islands) { // trees, flowers and warm air
      if (q.y === 5800 || q.y === 5000) continue;
      for (let c = 2; c < q.w - 2; c++) {
        const i = (q.y - 1) * W + q.x + c, u = hash(q.x + c, q.y, 13);
        if (i === this.helmet[1] * W + this.helmet[0]) continue;
        deco[i] = c === (q.w >> 1) && q.w > 14 && u < 0.6 ? 14 : u < 0.1 ? 8 : u < 0.5 ? 15 : 0;
      }
    }
    t[this.helmet[1] * W + this.helmet[0]] = ORE + ID['Your first helmet'];
    Object.assign(this.rooms, rooms, { mint: { x: S + 40, y: BOTTOM + 40, w: 30, h: 11 }, cabin: { x: S - 76, y: BOTTOM + 90, w: 26, h: 10 } });
    for (const id of ['mint', 'cabin'] as const) {
      const r = this.rooms[id];
      for (let y = r.y; y <= r.y + r.h; y++) t.fill(y === r.y + r.h ? (id === 'cabin' ? SOIL : PLATE) : AIR, y * W + r.x, y * W + r.x + r.w);
    }
    if (hash(this.seed, 20, 6) < 0.05) for (let y = BOTTOM; y < this.rooms.mint.y; y++) t.fill(AIR, y * W + this.rooms.mint.x + 13, y * W + this.rooms.mint.x + 16); // one world in twenty has a hole in the floor
  }

  /** The Old Fish breaks the floor: a lake opens around this point, with a ledge on each side. */
  openLake(px: number, py: number): Room {
    const r: Room = { x: Math.max(3, Math.min(W - 33, Math.round(px) - 15)), y: Math.round(py) - 3, w: 30, h: 13 };
    for (let y = r.y; y < r.y + r.h + 2; y++) {
      for (let x = r.x - 1; x <= r.x + r.w; x++) {
        const edge = x < r.x || x >= r.x + r.w || y >= r.y + r.h, ledge = y >= r.y + 5 && (x < r.x + 7 || x >= r.x + r.w - 7);
        if (edge || ledge) { if (!this.solid(x, y)) this.set(x, y, ROCK); } else this.set(x, y, y < r.y + 5 ? AIR : BRINE);
      }
    }
    return r;
  }

  inRoom(x: number, y: number): RoomId | null {
    for (const [id, r] of Object.entries(this.rooms)) if (x >= r.x && x < r.x + r.w && y >= r.y - 0.01 && y <= r.y + r.h) return id as RoomId;
    return null;
  }

  /** How many of each ore exists above Dead Air. */
  countAboveGate(name: string): number {
    const v = ORE + ID[name];
    let n = 0;
    for (let x = 0; x < W; x++) for (let y = 0; y < this.edges[2][x]; y++) if (this.t[y * W + x] === v) n++;
    return n;
  }

  /** Dig changes as text: gap, length and new value for each run of blocks. */
  pack(): string {
    const keys = [...this.changed.keys()].sort((a, b) => a - b), out: number[] = [];
    const num = (n: number) => { while (n > 127) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); };
    let at = 0;
    for (let i = 0; i < keys.length;) {
      const v = this.changed.get(keys[i])!;
      let n = 1;
      while (keys[i + n] === keys[i] + n && this.changed.get(keys[i] + n) === v) n++;
      num(keys[i] - at); num(n); out.push(v);
      at = keys[i] + n; i += n;
    }
    return bytesToText(out);
  }

  unpack(text: string, old = false) {
    const b = textToBytes(text);
    let i = 0, at = 0;
    const num = () => { let n = 0, s = 0; for (;;) { const c = b[i++]; n |= (c & 127) << s; if (c < 128) return n; s += 7; } };
    while (i < b.length) {
      at += num();
      const n = num(), v = b[i++];
      for (let k = 0; k < n; k++, at++) {
        if (old && ((at / W) | 0) >= this.edges[3][at % W] - 1) continue; // version 0.1 had solid rock here
        this.t[at] = v;
        this.changed.set(at, v);
      }
    }
  }
}

/** The explored map as text: how many tiles are dark, then lit, then dark again. */
export function packMap(m: Uint8Array): string {
  const out: number[] = [];
  for (let i = 0, v = 0; i < m.length; v ^= 1) { let n = 0; while (i < m.length && m[i] === v) { i++; n++; } for (let k = n; ; k >>>= 7) { if (k < 128) { out.push(k); break; } out.push((k & 127) | 128); } }
  return 'r:' + bytesToText(out);
}
export function unpackMap(s: string, into: Uint8Array) {
  if (!s.startsWith('r:')) { into.set(textToBytes(s).subarray(0, into.length)); return; } // up to version 0.3
  const b = textToBytes(s.slice(2));
  for (let i = 0, at = 0, v = 0; i < b.length; v ^= 1) { let n = 0, sh = 0; for (;;) { const c = b[i++]; n |= (c & 127) << sh; if (c < 128) break; sh += 7; } if (v) into.fill(1, at, at + n); at += n; }
}

export function bytesToText(b: ArrayLike<number>): string {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s);
}
export function textToBytes(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

/** A world is only accepted if the Rebreather can be built three times over from what lies above the gate. */
export function makeWorld(seed: number): World {
  for (let s = seed; ; s = (s + 7919) >>> 0) {
    const w = new World(s);
    if (REBREATHER.every(([n, k]) => w.countAboveGate(n) >= k * 3) && RIBS.every(([n, k]) => w.countAboveGate(n) >= k)) return w;
  }
}
