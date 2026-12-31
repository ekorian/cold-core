import { CAP_ITEMS, H, ID, ITEMS, POD, REBREATHER, RIBS, SALT_END, SHIP_X, W, WALL, ZONES } from './data.ts';
import { hash, noise, rng } from './rng.ts';

export const AIR = 0, ROCK = 1, BRINE = 2, PLATE = 3, SOIL = 4, DEAD = 5, PRESS = 6, GROWTH = 7, HEDGE = 8, FLESH = 9, ORE = 16;
export const GATE_THICK = 6;

export const isOre = (t: number) => t >= ORE;
/** Living walls. The machine pushes through these in any direction, so they can never trap it. */
export const isSoft = (t: number) => t === GROWTH || t === HEDGE;
export const isSolid = (t: number) => t !== AIR && t !== BRINE;

/** A room, in blocks: x and y are the top left corner of the open space. */
export interface Room { x: number; y: number; w: number; h: number }
export type RoomId = 'garden' | 'bertha' | 'camp' | 'locker' | 'murmur' | 'truffle';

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
  /** The Great Cap: one giant mushroom per world, with its own ground. */
  cap!: { x: number; y: number; rx: number; ry: number };

  constructor(seed: number) {
    this.seed = seed;
    this.biome = ZONES.map((_, i) => Math.floor(hash(i, 77, seed) * 3));
    for (let z = 1; z < ZONES.length; z++) {
      this.edges[z] = Int16Array.from({ length: W }, (_, x) => ZONES[z].from + Math.round((noise(x / 34, z * 9, seed) - 0.5) * 36 + (noise(x / 9, z * 9 + 4, seed) - 0.5) * 8));
    }
    this.generate();
  }

  zone(x: number, y: number): number {
    const c = x < 0 ? 0 : x >= W ? W - 1 : x | 0;
    return y >= this.edges[3][c] ? 3 : y >= this.edges[2][c] ? 2 : y >= this.edges[1][c] ? 1 : 0;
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
    if ([this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1)].includes(BRINE)) this.flood(x, y);
  }

  /** Water runs down and sideways, never up. */
  private flood(x: number, y: number) {
    const todo = [[x, y]];
    for (let n = 0; todo.length && n < 900; n++) {
      const [cx, cy] = todo.pop()!;
      if (this.get(cx, cy) !== AIR || cy < 0 || cy >= this.edges[3][Math.max(0, Math.min(W - 1, cx))] - 1) continue; // the sea stays above the Crush
      this.set(cx, cy, BRINE);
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
  }

  /** Ore grows in small clusters. */
  private scatter(R: () => number, y0: number, y1: number) {
    const { t } = this;
    for (let y = y0; y < y1 - 2; y++) {
      for (let x = 1; x < W - 1; x++) {
        if (t[y * W + x] !== ROCK) continue;
        const z = y1 === SALT_END ? Math.min(2, this.zone(x, y)) : 3;
        let r = R() * 100;
        for (let k = 0; k < ITEMS.length; k++) {
          const it = ITEMS[k];
          if (!it.zones.includes(z)) continue;
          const size = k === POD ? 1 : 2.5;
          r -= it.rate / size;
          if (r > 0) continue;
          let cx = x, cy = y;
          for (let n = k === POD ? 1 : 1 + Math.floor(R() * 4); n > 0; n--) {
            if (cy > 2 && cy < y1 - 2 && cx > 0 && cx < W - 1 && t[cy * W + cx] === ROCK && Math.min(y1 === SALT_END ? 2 : 3, this.zone(cx, cy)) === z) t[cy * W + cx] = ORE + k;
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
    for (let y = SALT_END - 40; y < H; y++) {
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
