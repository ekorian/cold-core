import { BOTTOM, SKY, STACKS, FOES, FURNACE, H, ID, ITEMS, MOODS, POD, SHIP_X, TRACKS, W, WALL, ZONES } from './data.ts';
import { hash } from './rng.ts';
import { BOSSES, type Ev, type Game } from './sim.ts';
import { AIR, BRINE, CLOUD, DEAD, FROST, GLASS, PANE, TURF, DOOR, FLESH, GROWTH, HEDGE, HOT, HULL, isOre, isSolid, LAVA, ORE, PAINT, PLATE, PRESS, RED, SOIL, WAX } from './world.ts';
import { IMG, machine, META, MH, MW, prop, sprite, stand, type Prop } from './art.ts';

const T = 32, CH = 8, CP = CH * T;
const THEME = META.themes;
const AMBIENT = [0.42, 0.38, 0.26, 0.5, 0.46, 0.5, 0.46, 0.97];
const DUST = ['#a9bccd', '#6cb4e4', '#4f9c84', '#b06ae0', '#a8b8e8', '#ff9a5a', '#9ff0ec', '#8ad860'];
const FONT = '"Jersey 10", monospace';

interface Bit { x: number; y: number; vx: number; vy: number; t: number; c: string; s: number }
interface Pop { x: number; y: number; t: number; text: string; c: string }

export class Renderer {
  private readonly out: CanvasRenderingContext2D;
  private readonly buf = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  private readonly dark = document.createElement('canvas');
  private readonly dg: CanvasRenderingContext2D;
  private shade!: ImageData;
  private chunks = new Map<number, HTMLCanvasElement>();
  private patterns: CanvasPattern[] = [];
  private hive!: CanvasPattern;
  private bits: Bit[] = [];
  private pops: Pop[] = [];
  private pulses: { x: number; y: number; t: number }[] = [];
  private beams: { pts: { x: number; y: number }[]; t: number }[] = [];
  private arcs: { pts: { x: number; y: number }[]; t: number }[] = [];
  private shake = 0;
  private flash = 0;
  private drillOut = 1;
  private lastTime = -1;
  private lastDig: 'down' | 'side' | 'up' | null = null;
  private digFor = 0;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly canvas: HTMLCanvasElement;
  scale = 2; vw = 640; vh = 360;
  camX = 0; camY = 0;
  private anchor = 0.5;
  tick = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.out = canvas.getContext('2d', { alpha: false })!;
    this.g = this.buf.getContext('2d', { alpha: false })!;
    this.dg = this.dark.getContext('2d')!;
    for (let z = 0; z < ZONES.length; z++) this.patterns.push(this.g.createPattern(IMG['back' + z], 'repeat')!);
    this.hive = this.g.createPattern(IMG.hive, 'repeat')!;
    this.resize();
    addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
  }

  resize() {
    const d = devicePixelRatio || 1, w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    this.canvas.width = w; this.canvas.height = h;
    const touch = document.body.classList.contains('touch'), tall = h > w;
    // on a phone the picture is closer, and in portrait the digger sits above the thumbs
    this.scale = Math.max(1, touch ? Math.floor(Math.min(w / (tall ? 330 : 520), h / (tall ? 480 : 230)) * 2) / 2 : Math.floor(Math.min(w / 560, h / 320)));
    this.anchor = touch && tall ? 0.48 : 0.5;
    this.vw = Math.ceil(w / this.scale); this.vh = Math.ceil(h / this.scale);
    this.buf.width = this.vw; this.buf.height = this.vh;
    this.dark.width = Math.ceil(this.vw / 4) + 1; this.dark.height = Math.ceil(this.vh / 4) + 1;
    this.shade = this.dg.createImageData(this.dark.width, this.dark.height);
    this.g.imageSmoothingEnabled = false;
  }

  /** New world or loaded save. */
  reset(game: Game) {
    this.chunks.clear();
    this.bits = []; this.pops = []; this.arcs = [];
    this.snap(game);
  }
  snap(game: Game) { this.camX = game.p.x * T; this.camY = game.p.y * T - 60; }

  /** Turns a position on the page into blocks. */
  toWorld(px: number, py: number) {
    const k = (devicePixelRatio || 1) / this.scale;
    return { x: (px * k + this.left) / T, y: (py * k + this.top) / T };
  }
  private get left() { return Math.round(this.camX - this.vw / 2); }
  private get top() { return Math.round(this.camY - this.vh * this.anchor); }

  dirty(x: number, y: number) {
    for (const cy of new Set([Math.floor((y - 1) / CH), Math.floor((y + 1) / CH)])) {
      for (const cx of new Set([Math.floor((x - 1) / CH), Math.floor((x + 1) / CH)])) this.chunks.delete(cy * 1000 + cx);
    }
  }

  event(e: Ev, game: Game) {
    const spray = (x: number, y: number, n: number, c: string, v: number) => {
      for (let i = 0; i < n; i++) this.bits.push({ x: x * T, y: y * T, vx: (Math.random() - 0.5) * v, vy: (Math.random() - 0.7) * v, t: 0.3 + Math.random() * 0.5, c, s: 2 + (i % 3) });
    };
    if (e.e === 'dug') {
      spray(e.x + 0.5, e.y + 0.5, 7, DUST[game.world.zone(e.x, e.y)], 190);
      this.dirty(e.x, e.y);
      if (game.world.get(e.x, e.y) === BRINE) this.chunks.clear();
    }
    if (e.e === 'ore') this.pops.push({ x: e.x * T, y: e.y * T - 10, t: 1.3, text: '+1 ' + ITEMS[e.id].name, c: ITEMS[e.id].price >= 100 ? '#ffd84a' : '#f2f7fb' });
    if (e.e === 'clink') spray(e.x, e.y, 3, '#fff3a8', 120);
    if (e.e === 'puff') spray(e.x, e.y, e.big ? 22 : 9, '#dceaf6', e.big ? 240 : 150);
    if (e.e === 'boom') { spray(e.x, e.y, 40, '#ffb84a', 420); this.shake = 0.5; this.chunks.clear(); }
    if (e.e === 'grow') { this.dirty(e.x, e.y); if (e.hedge) spray(e.x + 0.5, e.y + 0.5, 3, '#8ce07a', 120); }
    if (e.e === 'lake') { this.chunks.clear(); this.shake = 0.7; }
    if (e.e === 'door') this.chunks.clear();
    if (e.e === 'bounce') spray(game.p.x, game.p.y, 12, '#ffd8f0', 200);
    if (e.e === 'splash') for (const f of game.foes) if (f.kind === 'oldfish') spray(f.x, f.y - 1, 26, '#a8f0e0', 340);
    if (e.e === 'thud') this.shake = 0.25;
    if (e.e === 'hit') { this.shake = 0.3; this.flash = 0.25; }
    if (e.e === 'pulse') this.pulses.push({ x: e.x, y: e.y, t: 0.6 });
    if (e.e === 'memory' || e.e === 'page') spray(game.p.x, game.p.y - 1.5, 26, '#dffcff', 260);
    if (e.e === 'beam') this.beams.push({ pts: e.pts, t: 0.25 });
    if (e.e === 'strike') { this.arcs.push({ pts: [{ x: e.x, y: e.y - 12 }, { x: e.x + 1, y: e.y - 6 }, { x: e.x, y: e.y }], t: 0.2 }); spray(e.x, e.y, 14, '#ffe45a', 260); this.shake = Math.max(this.shake, 0.15); }
    if (e.e === 'rod') spray(game.p.x, game.p.y - 1, 30, '#8df0e0', 320);
    if (e.e === 'sizzle') spray(game.p.x, game.p.y, 26, '#ff9a2a', 330);
    if (e.e === 'arc') this.arcs.push({ pts: e.pts, t: 0.14 });
    if (e.e === 'dock') this.chunks.clear();
  }

  // ---- terrain, drawn once per 8 x 8 blocks and kept
  private theme(x: number, y: number, t: number, game: Game): number {
    if (t === DEAD) return THEME.indexOf('amber');
    if (t === PRESS) return THEME.indexOf('hard');
    if (t === WAX) return THEME.indexOf('honey');
    if (t === TURF || (y > SKY + 8 && isOre(t))) return THEME.indexOf('meadow');
    if (t === GLASS || t === PANE) return THEME.indexOf('glass');
    if (t === FROST) return THEME.indexOf('frost');
    if (t === CLOUD || (y > FURNACE && isOre(t) && game.world.inStorm(x, y))) return THEME.indexOf('storm');
    if (t === HOT || (y >= WALL && isOre(t) && (ITEMS[t - ORE].name === 'Radium salt' || ITEMS[t - ORE].name === 'Pitchblende' || t - ORE === ID['Corium'] || t - ORE === ID['Uranium']))) return THEME.indexOf('hot');
    if (y > WALL && isOre(t) && game.world.inHive(x, y)) return THEME.indexOf('honey');
    if (t === HEDGE) return THEME.indexOf('hedge');
    if (t === SOIL) return THEME.indexOf('grass');
    if (t === FLESH || (y > 1500 && (t === GROWTH || isOre(t)) && game.world.inCap(x, y))) return THEME.indexOf('flesh');
    const r = game.world.rooms.garden;
    if (x >= r.x - 2 && x < r.x + r.w + 2 && y >= r.y - 2 && y < r.y + r.h + 2) return THEME.indexOf('grass');
    return THEME.indexOf(ZONES[game.world.zone(x, y)].theme);
  }

  private chunk(game: Game, kx: number, ky: number): HTMLCanvasElement {
    const key = ky * 1000 + kx, had = this.chunks.get(key);
    if (had) return had;
    if (this.chunks.size > 90) this.chunks.delete(this.chunks.keys().next().value!);
    const c = document.createElement('canvas');
    c.width = c.height = CP;
    const g = c.getContext('2d')!, w = game.world, x0 = kx * CH, y0 = ky * CH;
    g.translate(-x0 * T, -y0 * T);
    // 16 px cells, two per block each way
    const solid = (cx: number, cy: number) => w.solid(cx >> 1, cy >> 1) && (cy < STACKS * 2 || w.get(cx >> 1, cy >> 1) !== PANE), kind = (cx: number, cy: number) => w.get(cx >> 1, cy >> 1);
    for (let pass = 0; pass < 2; pass++) {
      for (let cy = y0 * 2 - 2; cy < (y0 + CH) * 2 + 2; cy++) {
        for (let cx = x0 * 2 - 2; cx < (x0 + CH) * 2 + 2; cx++) {
          if (cy < 0 || (!solid(cx, cy) && kind(cx, cy) !== PANE)) continue;
          let t = kind(cx, cy);
          const px = cx * 16, py = cy * 16;
          if ((cy >> 1) >= WALL + 3 && isOre(t) && THEME[this.theme(cx >> 1, cy >> 1, t, game)] === 'snow') t = HULL;
          if ((cy >> 1) >= FURNACE + 9 && isOre(t) && THEME[this.theme(cx >> 1, cy >> 1, t, game)] === 'scorch') t = RED;
          if (t === PANE) { if (!pass) { g.fillStyle = 'rgba(160,240,244,.42)'; g.fillRect(px, py, 16, (cy & 1) ? 0 : 9); g.fillStyle = '#eafffd'; g.fillRect(px, py, 16, (cy & 1) ? 0 : 2); g.fillStyle = 'rgba(92,196,204,.9)'; g.fillRect(px, py + 8, 16, (cy & 1) ? 0 : 2); } continue; }
          if (t === HULL || t === RED) { this.steel(g, cx, cy, px, py, pass, solid, kind); continue; }
          if (t === DOOR) { if (!pass) { g.fillStyle = '#1a2a54'; g.fillRect(px, py, 16, 16); g.fillStyle = '#4a66a8'; g.fillRect(px + (cx & 1 ? 0 : 3), py, 13, 16); g.fillStyle = '#ffd84a'; if (!(cy & 1)) g.fillRect(px + 6, py + 6, 4, 4); g.fillStyle = '#26315e'; g.fillRect(px, py + 15, 16, 1); } continue; }
          if (t === PAINT) t = PLATE;
          if (t === PLATE) {
            if (!pass && !(cx & 1) && !(cy & 1)) prop(g, (cy >> 1) > FURNACE && (cy >> 1) < SKY ? 'redplate' : isSolid(w.get(cx >> 1, (cy >> 1) - 1)) ? 'plate' : 'platetop', px, py);
            continue;
          }
          const L = !solid(cx - 1, cy), R = !solid(cx + 1, cy), U = !solid(cx, cy - 1), D = !solid(cx, cy + 1);
          const ox = this.theme(cx >> 1, cy >> 1, t, game) * 72, tile = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number) => g.drawImage(IMG.tiles, ox + sx, sy, sw, sh, dx, dy, sw, sh);
          const sx = L ? 4 : R ? 52 : 20 + 16 * (cx & 1), sy = U ? 6 : D ? 54 : 22;
          if (!pass) {
            if (L || R || U || D) tile(sx, sy, 16, 16, px, py);
            else if (hash(cx, cy, 5) < 0.34) tile(20, 38, 16, 16, px, py);
            else tile(36, 22, 16, 16, px, py);
          } else {
            if (U) tile(sx, 0, 16, 6, px, py - 6);
            if (D) tile(sx, 70, 16, 8, px, py + 16);
            if (L && !U && !D) tile(0, 22, 4, 16, px - 4, py);
            if (R && !U && !D) tile(68, 22, 4, 16, px + 16, py);
          }
        }
      }
    }
    for (let y = y0 - 1; y <= y0 + CH; y++) {
      for (let x = x0 - 1; x <= x0 + CH; x++) { const t = w.get(x, y); if (isOre(t)) g.drawImage(IMG.items, (t - ORE) * 40, 0, 40, 40, x * T - 4, y * T - 4, 40, 40); }
    }
    // the painted wall at the bottom
    if (y0 + CH > WALL && y0 < WALL + 3) {
      for (let x = x0; x < x0 + CH; x++) for (let y = WALL; y < WALL + 3; y++) {
        if (w.get(x, y) !== PAINT) continue;
        g.save(); g.beginPath(); g.rect(x * T, y * T, T, T); g.clip();
      g.fillStyle = 'rgba(240,246,252,.82)'; g.fillRect(x0 * T, WALL * T + 5, CP, 76);
      g.fillStyle = '#d8432e'; g.fillRect(x0 * T, WALL * T + 12, CP, 7);
      g.fillStyle = '#b4c2d4'; for (let i = 0; i < 9; i++) g.fillRect((x0 + hash(kx, i) * CH) * T, WALL * T + 24 + hash(i, kx) * 50, 9, 2);
      if (kx % 2 === 0) { g.fillStyle = '#1c2f52'; g.font = '40px "Jersey 10"'; g.fillText('DECK 5', x0 * T + 60, WALL * T + 62); }
        g.restore();
      }
    }
    this.chunks.set(key, c);
    return c;
  }

  /** Hull steel: big riveted panels, with a bright edge where there is a corridor. */
  private steel(g: CanvasRenderingContext2D, cx: number, cy: number, px: number, py: number, pass: number, solid: (x: number, y: number) => boolean, kind: (x: number, y: number) => number) {
    if (!pass) {
      const [sx, sy] = META.props[kind(cx, cy) === RED || cy >= (FURNACE + 9) * 2 ? 'redpanel' : 'panel'];
      g.drawImage(IMG.props, sx + (((cx % 6) + 6) % 6) * 16, sy + (cy % 4) * 16, 16, 16, px, py, 16, 16);
      g.fillStyle = 'rgba(12,18,48,.5)';
      g.fillRect(px, py, 16, 16);
      return;
    }
    const open = (x: number, y: number) => !solid(x, y) || kind(x, y) === DOOR, red = cy >= (FURNACE + 9) * 2;
    if ((cy >> 1) >= STACKS - 34 && (cy >> 1) < STACKS - 31) { g.fillStyle = cx + cy & 1 ? 'rgba(168,120,255,.5)' : 'rgba(90,47,176,.55)'; g.fillRect(px, py, 16, 16); if (cx % 8 === 0 && (cy >> 1) === STACKS - 33) { g.fillStyle = '#ffd84a'; g.fillRect(px + 2, py + 2, 12, 10); g.fillStyle = '#3a1c7a'; g.fillRect(px + 7, py + 5, 2, 4); } }
    if (open(cx, cy - 1)) { g.fillStyle = red ? '#ff9a7a' : '#a8b8e8'; g.fillRect(px, py, 16, 3); g.fillStyle = red ? '#b04038' : '#6474b0'; g.fillRect(px, py + 3, 16, 3); g.fillStyle = '#141830'; g.fillRect(px, py + 6, 16, 1); }
    if (open(cx, cy + 1)) { g.fillStyle = red ? '#8a2f2c' : '#4a5a94'; g.fillRect(px, py + 12, 16, 4); g.fillStyle = '#141830'; g.fillRect(px, py + 11, 16, 1); }
    if (open(cx - 1, cy)) { g.fillStyle = red ? '#b04038' : '#6474b0'; g.fillRect(px, py, 3, 16); }
    if (open(cx + 1, cy)) { g.fillStyle = red ? '#b04038' : '#6474b0'; g.fillRect(px + 13, py, 3, 16); }
  }

  // ---- one picture
  draw(game: Game, dt: number, prompt: string | null, showGoal: { x: number; y: number } | null, hideMachine = false) {
    const { g } = this, p = game.p, w = game.world;
    this.tick += dt * 60;
    const lookX = p.x * T + game.face * 26 * (this.vw > 500 ? 1 : 0.4), lookY = p.y * T - (p.y < 6 ? 74 : 34) + Math.max(-40, Math.min(60, game.vy * 4));
    if (Math.abs(lookY - this.camY) > 24 * T) this.snap(game); // a lift, a train, or a new copy
    const ease = 1 - Math.exp(-dt * 7);
    this.camX += (lookX - this.camX) * ease;
    this.camY += (lookY - this.camY) * ease;
    this.camX = this.vw >= W * T ? (W * T) / 2 : Math.max(this.vw / 2, Math.min(W * T - this.vw / 2, this.camX));
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt);
    const j = this.calm ? 0 : this.shake * 14, L = this.left + Math.round((Math.random() - 0.5) * j), O = this.top + Math.round((Math.random() - 0.5) * j);
    const X0 = Math.floor(L / T), X1 = Math.floor((L + this.vw) / T), Y0 = Math.floor(O / T), Y1 = Math.floor((O + this.vh) / T);

    g.setTransform(1, 0, 0, 1, 0, 0);
    if (O < 0) this.sky(L, O);
    // cave walls behind everything, one column of blocks at a time because the zone borders wave
    if (O + this.vh > 0) {
      for (let z = 0; z < ZONES.length; z++) this.patterns[z].setTransform(new DOMMatrix().translate(-Math.round(L * 0.6), -Math.round(O * 0.6)));
      for (let x = Math.max(0, X0); x <= Math.min(W - 1, X1); x++) {
        const cut = [0, w.edges[1][x], w.edges[2][x], w.edges[3][x], WALL, FURNACE, STACKS, SKY + 9, H];
        for (let z = 0; z < ZONES.length; z++) {
          const a = Math.max(cut[z], Y0), b = Math.min(cut[z + 1], Y1 + 1);
          if (b <= a) continue;
          g.fillStyle = this.patterns[z];
          g.fillRect(x * T - L, a * T - O, T, (b - a) * T);
        }
      }
    }
    if (Y1 > WALL && game.world.honey) this.hiveWalls(game, L, O, X0, X1, Y0, Y1);
    if (Y1 > FURNACE) this.stormWalls(game, L, O, X0, X1, Y0, Y1);
    g.translate(-L, -O);
    this.roomsBehind(game, X0, X1, Y0, Y1);
    for (let ky = Math.floor(Math.max(0, Y0) / CH); ky <= Math.floor(Y1 / CH); ky++) {
      for (let kx = Math.floor(X0 / CH); kx <= Math.floor(X1 / CH); kx++) if (Y1 >= 0) g.drawImage(this.chunk(game, kx, ky), kx * CP, ky * CP);
    }
    this.plants(game, X0, X1, Y0, Y1);
    if (Y0 < 1) this.surface(game);
    this.roomsFront(game, X0, X1, Y0, Y1);
    this.things(game, dt, hideMachine);
    this.water(game, X0, X1, Y0, Y1);
    this.light(game, L, O);
    for (const b of this.bits) {
      b.t -= dt; b.vy += 500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.fillStyle = b.c;
      g.fillRect(b.x | 0, b.y | 0, b.s, b.s);
    }
    this.bits = this.bits.filter((b) => b.t > 0).slice(-260);

    const o = this.out, s = this.scale;
    o.imageSmoothingEnabled = false;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.drawImage(this.buf, 0, 0, this.vw * s, this.vh * s);
    if (this.flash > 0) { o.fillStyle = `rgba(216,67,46,${this.flash * 1.2})`; o.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    this.words(game, dt, L, O, prompt, showGoal);
  }

  private sky(L: number, O: number) {
    const { g } = this, up = -O;
    g.fillStyle = '#070c1c';
    g.fillRect(0, 0, this.vw, Math.min(this.vh, up));
    const row = (name: string, k: number, y: number) => {
      const im = IMG[name], off = (((L * k) % im.width) + im.width) % im.width;
      for (let x = -off; x < this.vw; x += im.width) g.drawImage(im, Math.round(x), y);
    };
    const im = IMG.sky, sx = Math.round((this.vw - im.width) / 2 - (L - SHIP_X * T + this.vw / 2) * 0.04), sy = up - 330;
    for (let i = 0; i < 120; i++) {
      const x = hash(i, 1, 4) * this.vw, y = up - 40 - hash(i, 2, 4) * 460;
      g.fillStyle = hash(i, 3, 4) < 0.3 ? '#ffffff' : '#7a9cc8';
      g.fillRect(x | 0, y | 0, 1, 1);
    }
    for (let n = -2; n <= 2; n++) { // mirrored copies left and right, so the picture has no edge
      g.save();
      g.translate(sx + n * im.width + (n & 1 ? im.width : 0), sy);
      if (n & 1) g.scale(-1, 1);
      g.drawImage(im, 0, 0);
      g.restore();
    }
    row('far', 0.12, up - 150);
    row('near', 0.25, up - 138);
    g.fillStyle = '#141c2c';
    g.fillRect(0, up - 4, this.vw, 8);
  }

  private surface(game: Game) {
    const { g } = this, s = SHIP_X * T;
    stand(g, 'ship', s + 130, 6);
    stand(g, 'lamp', s - 190, 2);
    stand(g, 'crates', s - 236, 2);
    stand(g, 'barrel', s - 150, 2);
    stand(g, 'lamp', s + 262, 2);
    if (game.p.said.includes('coins')) stand(g, 'well', s + 14 * T, 3);
    if (game.p.tea >= 0) { // the pot Ambrose gave you shows the flower of the next trip
      const f = MOODS[game.p.mood].flower;
      g.fillStyle = '#3f8a34'; if (f >= 0) g.fillRect(s - 120, -26, 2, 14);
      g.fillStyle = '#7a4c2c'; g.fillRect(s - 126, -12, 14, 12); g.fillStyle = '#b07a44'; g.fillRect(s - 128, -14, 18, 3);
      if (f >= 0) this.flower(f, s - 125, -38);
    }
    for (let i = 0; i < 40; i++) {
      const x = ((hash(i, 1) * 900 + this.tick * 0.35 * (0.5 + hash(i, 2))) % 900) - 450 + this.camX, y = ((hash(i, 3) * 400 + this.tick * (0.5 + hash(i, 4))) % 400) - 400;
      g.fillStyle = '#dcebf4';
      g.fillRect(x | 0, y | 0, 2, 2);
    }
  }
  private flower(i: number, x: number, y: number) {
    const [sx, sy] = META.props.flowers;
    this.g.drawImage(IMG.props, sx + i * 13, sy, 13, 13, Math.round(x), Math.round(y), 13, 13);
  }

  private visible(r: { x: number; y: number; w: number; h: number }, X0: number, X1: number, Y0: number, Y1: number) {
    return r.x < X1 + 3 && r.x + r.w > X0 - 3 && r.y < Y1 + 3 && r.y + r.h > Y0 - 3;
  }

  private hiveWalls(game: Game, L: number, O: number, X0: number, X1: number, Y0: number, Y1: number) {
    const { g } = this, w = game.world, c = w.honey;
    if (X1 < c.x - c.rx - 1 || X0 > c.x + c.rx + 1 || Y1 < c.y - c.ry - 1 || Y0 > c.y + c.ry + 1) return;
    this.hive.setTransform(new DOMMatrix().translate(-Math.round(L * 0.6), -Math.round(O * 0.6)));
    for (const fill of ['#260f03', this.hive]) {
      g.fillStyle = fill;
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (!w.solid(x, y) && w.inHive(x, y)) g.fillRect(x * T - L, y * T - O, T, T);
    }
  }

  private stormWalls(game: Game, L: number, O: number, X0: number, X1: number, Y0: number, Y1: number) {
    const { g } = this, w = game.world, c = w.storm;
    if (X1 < c.x - c.rx - 1 || X0 > c.x + c.rx + 1 || Y1 < c.y - c.ry - 1 || Y0 > c.y + c.ry + 1) return;
    for (let y = Y0; y <= Y1; y++) {
      g.fillStyle = `hsl(228 46% ${10 + (1 - (y - c.y + c.ry) / (c.ry * 2)) * 9}%)`;
      for (let x = X0; x <= X1; x++) if (!w.solid(x, y) && w.inStorm(x, y)) g.fillRect(x * T - L, y * T - O, T, T);
      if (isSolid(w.get(c.x, y))) continue;
    }
  }

  private roomsBehind(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g } = this, R = game.world.rooms;
    if (Y1 > BOTTOM + 10) {
      g.fillStyle = '#0a101c'; g.fillRect(X0 * T, (BOTTOM + 4) * T, (X1 - X0 + 1) * T, 200 * T);
      for (const [r, a, b] of [[R.mint, '#143844', '#0c222a'], [R.cabin, '#7a5a3a', '#4a3020']] as const) { g.fillStyle = b; g.fillRect(r.x * T, r.y * T, r.w * T, r.h * T); g.fillStyle = a; g.fillRect(r.x * T + 8, r.y * T + 8, r.w * T - 16, r.h * T - 8); }
    }
    if (this.visible(R.garden, X0, X1, Y0, Y1)) g.drawImage(IMG.garden, R.garden.x * T, R.garden.y * T);
    for (const r of [R.camp, R.locker]) {
      if (!this.visible(r, X0, X1, Y0, Y1)) continue;
      const x = r.x * T, y = r.y * T, w = r.w * T, h = r.h * T;
      for (let i = 0; i < r.w; i++) for (let k = 0; k < r.h; k++) prop(g, 'plate', x + i * T, y + k * T);
      g.fillStyle = 'rgba(8,12,34,.62)';
      g.fillRect(x, y, w, h);
      if (r === R.camp) {
        for (let i = 0; i < 3; i++) {
          const cx = x + 74 + i * 118, on = game.p.camp;
          g.fillStyle = '#26315e'; g.fillRect(cx - 26, y + 30, 52, 42);
          g.fillStyle = on ? '#f0c878' : '#0e2a30'; g.fillRect(cx - 22, y + 34, 44, 34);
          if (on) { g.fillStyle = '#fff0c0'; g.fillRect(cx - 22, y + 34, 44, 6); }
          g.fillStyle = '#26315e'; g.fillRect(cx - 2, y + 30, 4, 42);
        }
      }
    }
  }

  private roomsFront(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, R = game.world.rooms, p = game.p;
    if (this.visible(R.garden, X0, X1, Y0, Y1)) {
      const r = R.garden, x = r.x * T, f = (r.y + r.h) * T;
      stand(g, 'tree', x + 306, f + 3);
      stand(g, 'lamp', x + 62, f + 2);
      stand(g, 'shroom', x + 366, f + 3);
      stand(g, 'shroom2', x + 18, f + 3);
      for (const [dx, h, c] of [[36, 30, 0], [92, 20, 2], [110, 34, 5], [244, 26, 4], [262, 38, 1], [340, 22, 6]] as const) {
        const sway = this.calm ? 0 : Math.round(Math.sin(tick / 40 + dx) * 1.4);
        g.fillStyle = '#2f7a34'; g.fillRect(x + dx, f - h, 2, h); g.fillStyle = '#4aa03a'; g.fillRect(x + dx - 4, f - (h >> 1), 5, 2); g.fillRect(x + dx + 1, f - (h >> 1) - 4, 5, 2);
        this.flower(c, x + dx - 5 + sway, f - h - 8);
      }
      p.plants.forEach((q, i) => {
        const px = x + 128 + i * 20, ripe = q.trip <= p.trips;
        g.fillStyle = '#4a2c1c'; g.fillRect(px - 7, f - 4, 14, 5);
        g.fillStyle = '#4aa03a'; g.fillRect(px - 1, f - (ripe ? 18 : 9), 2, ripe ? 14 : 5); g.fillRect(px - 5, f - (ripe ? 13 : 8), 10, 2);
        if (ripe) g.drawImage(IMG.items, q.id * 40 + 4, 40, 32, 32, px - 8, f - 32, 16, 16);
      });
      const order = [1, 2, 2, 3, 3, 4, 5, 6, 7, 7, 6, 6, 5, 4, 3, 2], i = game.near === 'garden' ? 6 : order[Math.floor(tick / 26) % 16];
      const ax = x + 210, left = p.x * T < ax, [, , ah] = META.sprites.ambrose, hat = META.hat[i];
      const home = !p.rider && !p.ambrose;
      if (home) sprite(g, 'ambrose', i, ax, f, left);
      else { sprite(g, 'gnome', 1, ax, f, left); g.fillStyle = '#7a4c2c'; g.fillRect(ax + 22, f - 26, 3, 26); g.fillStyle = '#e8c088'; g.fillRect(ax + 8, f - 40, 34, 16); g.fillStyle = '#4a2c1c'; g.fillRect(ax + 12, f - 35, 26, 2); g.fillRect(ax + 12, f - 30, 18, 2); }
      const fl = MOODS[p.mood].flower;
      if (fl >= 0 && home) {
        const hx = left ? ax + 23 - hat[0] : ax - 23 + hat[0], hy = f - ah + hat[1];
        g.fillStyle = '#3f8a34'; g.fillRect(hx, hy - 4, 2, 7);
        this.flower(fl, hx - 5, hy - 14);
      }
      const walk = Math.sin(tick / 160) * 34;
      sprite(g, 'gnome', tick / 12, x + 84 + walk, f, Math.cos(tick / 160) < 0);
      sprite(g, 'gnome', 1, x + 326, f, true);
    }
    if (this.visible(R.bertha, X0, X1, Y0, Y1)) {
      const r = R.bertha, x = r.x * T, y = r.y * T, w = r.w * T;
      const web = (wx: number, wy: number, fx: number, fy: number, k: number) => { g.save(); g.translate(wx, wy); g.scale(fx * k, fy * k); prop(g, 'web', 0, 0); g.restore(); };
      web(x + 64, y, 1, 1, 2); web(x + w - 64, y, -1, 1, 2); web(x, y + r.h * T, 1, -1, 1); web(x + w, y + r.h * T, -1, -1, 1); web(x + w / 2 - 40, y, 1, 1, 1); web(x + w / 2 + 120, y, -1, 1, 1);
      stand(g, 'lamp', x + 150, y + r.h * T + 2);
      stand(g, 'lamp', x + w - 150, y + r.h * T + 2);
      stand(g, 'barrel', x + 190, y + r.h * T + 2);
    }
    if (this.visible(R.murmur, X0, X1, Y0, Y1)) {
      const r = R.murmur, x = r.x * T, f = (r.y + r.h) * T, n = Math.min(10, p.words.length);
      const breath = this.calm ? 0 : Math.round(Math.sin(tick / 45) * 1.5), hum = game.near === 'murmur' && !this.calm ? Math.round(Math.sin(tick / 5)) : 0;
      stand(g, 'shroom', x + 30, f + 2); stand(g, 'shroom2', x + 420, f + 2); stand(g, 'plant3', x + 392, f + 2); stand(g, 'bush3', x + 60, f + 2);
      sprite(g, 'murmur', 0, x + 300 + hum, f + 3 + breath, false);
      // the radio it learned to talk from
      g.fillStyle = '#4a2c1c'; g.fillRect(x + 352, f - 20, 28, 20); g.fillStyle = '#b07a44'; g.fillRect(x + 354, f - 18, 24, 16); g.fillStyle = '#1c100c'; g.fillRect(x + 357, f - 15, 10, 10); g.fillStyle = tick % 60 < 30 ? '#ffd84a' : '#8a5a10'; g.fillRect(x + 371, f - 14, 4, 3); g.fillStyle = '#9aa2b4'; g.fillRect(x + 375, f - 34, 1, 14);
      p.words.slice(0, n).forEach((id, i) => g.drawImage(IMG.items, id * 40 + 4, 40, 32, 32, x + 96 + (i % 5) * 26, f - 24 - Math.floor(i / 5) * 24, 22, 22)); // its collection
    }
    if (Y1 > WALL) this.ark(game, X0, X1, Y0, Y1);
    if (this.visible(R.camp, X0, X1, Y0, Y1)) {
      const r = R.camp, x = r.x * T, f = (r.y + r.h) * T;
      stand(g, 'crates', x + 48, f + 1); stand(g, 'barrel', x + 100, f + 1); stand(g, 'lamp', x + 344, f + 1);
      if (p.camp) for (let i = 0; i < 4; i++) stand(g, i % 2 ? 'plant2' : 'plant0', x + 246 + i * 22, f + 1);
    }
    if (this.visible(R.locker, X0, X1, Y0, Y1)) {
      const r = R.locker, x = r.x * T + 176, f = (r.y + r.h) * T, open = p.drivers.includes('diver');
      g.fillStyle = '#1a2a54'; g.fillRect(x, f - 62, 34, 62); g.fillStyle = open ? '#060a18' : '#4a66a8'; g.fillRect(x + 3, f - 59, 28, 56);
      if (!open) { g.fillStyle = '#a8b8e8'; g.fillRect(x + 25, f - 34, 3, 8); g.fillStyle = '#26315e'; for (let i = 0; i < 3; i++) g.fillRect(x + 8, f - 54 + i * 4, 18, 2); }
      stand(g, 'barrel', x - 60, f + 1);
    }
  }

  private parked?: HTMLCanvasElement;
  /** The forty-one diggers of the Graveyard, drawn once because there are so many. */
  private park(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 1440; c.height = MH + 22;
    const g = c.getContext('2d')!;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 14; i++) {
      const n = row ? 41 - i : 27 - i;
      g.save(); g.translate(20 + i * 98 + (row ? 0 : 44), row ? 22 : 2);
      g.filter = `brightness(${row ? 0.8 : 0.45}) saturate(${0.25 + n / 80})`;
      machine(g, { m: 'digger', v: n % 3, d: 'miner' }, 0, null, true);
      g.filter = 'none';
      if (row) { g.fillStyle = '#e8eef8'; g.font = '13px "Jersey 10"'; g.fillText(String(n), 65, 68); }
      g.restore();
    }
    return c;
  }

  /** Everything that stands around in Hull Nine. */
  private ark(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, w = game.world, R = w.rooms, p = game.p, see = (id: keyof typeof R) => this.visible(R[id], X0, X1, Y0, Y1), left = (x: number) => p.x * T < x;
    for (const l of w.lifts) {
      if (l.x < X0 - 2 || l.x > X1 + 2 || l.y1 < Y0 || l.y0 > Y1) continue;
      g.fillStyle = 'rgba(127,212,244,.13)';
      g.fillRect((l.x - 1) * T, l.y0 * T, 3 * T, (l.y1 - l.y0) * T);
      g.fillStyle = '#4a5a94';
      g.fillRect((l.x - 1) * T + 3, l.y0 * T, 3, (l.y1 - l.y0) * T); g.fillRect((l.x + 2) * T - 6, l.y0 * T, 3, (l.y1 - l.y0) * T);
      for (let y = Math.max(l.y0, Y0); y < Math.min(l.y1, Y1 + 1); y++) for (let k = 0; k < 2; k++) { const u = (tick * 0.7 + hash(l.x, y, k) * 32) % 32; g.fillStyle = k ? '#c8a0f4' : '#8df0e0'; g.fillRect((l.x - 0.7 + hash(y, k, l.x) * 2.3) * T, (y + 1) * T - u, 2, 4); }
    }
    if (see('other')) {
      const r = R.other, f = (r.y + r.h) * T, x = r.x * T;
      g.save(); g.translate(x + 150, f - MH); g.filter = 'brightness(.85) saturate(.8)'; machine(g, { m: 'digger', v: 0, d: 'miner' }, 0, { x: 84, y: MH - 27, down: false, turn: 0 }, true); g.filter = 'none';
      g.fillStyle = '#fff3a8'; g.font = '13px "Jersey 10"'; g.fillText('39', 66, 68); g.restore();
      stand(g, 'server', x + 60, f + 1); stand(g, 'lamp', x + 330, f + 1);
    }
    if (see('tansy')) {
      const r = R.tansy, f = (r.y + r.h) * T, x = r.x * T;
      stand(g, 'rail', x + 80, f + 1); stand(g, 'server', x + 390, f + 1); stand(g, 'shroom2', x + 30, f + 1);
      sprite(g, 'tansy', tick / 14, x + 270, f + 1 + (this.calm ? 0 : Math.round(Math.sin(tick / 24) * 2)), left(x + 270));
      for (let i = 0; i < 5; i++) { g.fillStyle = ['#ffe98a', '#a8ccff', '#ffffff'][i % 3]; g.fillRect(x + 270 + Math.sin(tick / 30 + i * 1.3) * 26 | 0, f - 24 + Math.cos(tick / 22 + i * 2) * 18 | 0, 2, 2); }
    }
    if (see('quarters')) {
      const r = R.quarters, f = (r.y + r.h) * T, x = r.x * T, on = p.quarters;
      g.fillStyle = on ? '#7a4a2c' : '#26315e'; g.fillRect(x + 30, f - 26, 84, 12); g.fillRect(x + 30, f - 40, 6, 40); g.fillRect(x + 108, f - 26, 6, 26); g.fillStyle = on ? '#d8432e' : '#3a4678'; g.fillRect(x + 40, f - 34, 66, 9); g.fillStyle = '#e8eef8'; g.fillRect(x + 38, f - 37, 16, 7);
      stand(g, 'server', x + 170, f + 1); stand(g, 'pod', x + 330, f + 1); stand(g, 'lamp', x + 246, f + 1);
      if (on) { g.fillStyle = '#ffe98a'; g.fillRect(x + 150, f - 52, 4, 3); g.fillRect(x + 160, f - 52, 4, 3); }
    }
    if (see('kest')) {
      const r = R.kest, f = (r.y + r.h) * T, x = r.x * T;
      stand(g, 'elevator', x + 440, f + 1); stand(g, 'barrel', x + 60, f + 1); stand(g, 'lamp', x + 130, f + 1);
      g.fillStyle = '#4a2c1c'; g.fillRect(x + 236, f - 20, 54, 5); g.fillRect(x + 242, f - 15, 4, 15); g.fillRect(x + 280, f - 15, 4, 15); g.fillStyle = '#e8eef8'; g.fillRect(x + 252, f - 23, 20, 3);
      sprite(g, 'kest', tick / 24, x + 350, f + 1, left(x + 350));
    }
    if (see('graves')) {
      const r = R.graves, f = (r.y + r.h) * T, x = r.x * T;
      this.parked ??= this.park();
      g.drawImage(this.parked, x, f - this.parked.height);
      stand(g, 'lamp', x + 700, f + 1);
    }
    if (see('hive')) {
      const r = R.hive, f = (r.y + r.h) * T, x = r.x * T, dy = this.calm ? 0 : Math.round(Math.sin(tick / 12) * 3);
      g.fillStyle = '#7a3a0a'; g.fillRect(x + 340, f - 30, 90, 30); g.fillStyle = '#f0ac2e'; g.fillRect(x + 336, f - 34, 98, 6); g.fillStyle = '#fff0a6'; g.fillRect(x + 352, f - 44, 14, 10); g.fillRect(x + 370, f - 41, 14, 7);
      sprite(g, 'bee', tick / 3, x + 400, f - 44 + dy, left(x + 400));
      for (let i = 0; i < p.returned; i++) sprite(g, 'bee', tick / 3 + i, x + 60 + i * 38, f - 60 + Math.sin(tick / 14 + i) * 9, i % 2 > 0);
      for (const dx of [40, 190, 300, 500]) { const h = 26 + hash(dx, 2) * 50; g.fillStyle = '#f0ac2e'; g.fillRect(x + dx, r.y * T, 5, h); g.fillStyle = '#fff0a6'; g.fillRect(x + dx, r.y * T, 2, h); g.fillStyle = '#ffd257'; g.fillRect(x + dx - 1, r.y * T + h, 7, 6); }
    }
    for (const line of TRACKS) if (Y1 >= line - 6 && Y0 <= line) this.train(game, X0, X1, line);
    if (Y1 > FURNACE) this.furnace(game, X0, X1, Y0, Y1);
    if (Y1 > STACKS) this.library(game, X0, X1, Y0, Y1);
    if (Y1 > SKY) this.core(game, X0, X1, Y0, Y1);
    for (const k of w.cabins.keys()) { // a light over every sealed door
      const r = w.cabins[k];
      if (p.cabins.includes(k) || !this.visible(r, X0, X1, Y0, Y1)) continue;
      const door = w.get(r.x - 1, r.y + 1) === DOOR ? r.x - 1 : r.x + r.w;
      g.fillStyle = tick % 80 < 40 ? '#ffd84a' : '#8a6a1a';
      g.fillRect(door * T + 12, r.y * T + 12, 8, 6);
    }
  }

  /** The people and things of the Red Decks. */
  private furnace(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, w = game.world, R = w.rooms, p = game.p, see = (id: keyof typeof R) => this.visible(R[id], X0, X1, Y0, Y1), left = (x: number) => p.x * T < x;
    if (see('copy')) {
      const r = R.copy, f = (r.y + r.h) * T, x = r.x * T;
      g.save(); g.translate(x + 10, f - MH); g.filter = 'brightness(.8) saturate(.55)'; machine(g, { m: 'digger', v: 1, d: 'miner' }, 0, null, true); g.filter = 'none'; g.fillStyle = '#fff3a8'; g.font = '13px "Jersey 10"'; g.fillText('17', 66, 68); g.restore();
      g.fillStyle = '#4a2c1c'; g.fillRect(x + 300, f - 24, 62, 5); g.fillRect(x + 306, f - 19, 4, 19); g.fillRect(x + 352, f - 19, 4, 19);
      g.fillStyle = '#8a90a0'; g.fillRect(x + 322, f - 37, 16, 13); g.fillRect(x + 338, f - 34, 6, 3); g.fillRect(x + 326, f - 40, 8, 3);
      for (let i = 0; i < 3; i++) { const u = (tick * 0.5 + i * 14) % 42; g.fillStyle = `rgba(240,240,255,${0.7 - u / 60})`; g.fillRect(x + 343 + Math.sin(u / 7) * 4 | 0, f - 38 - u | 0, 4, 4); }
      sprite(g, 'copy', tick / 16, x + 270, f + 1, left(x + 270)); stand(g, 'barrel', x + 400, f + 1);
      if (p.friend) { g.fillStyle = '#ffd84a'; g.fillRect(x + 346, f - 30, 8, 6); }
    }
    if (see('reactor')) {
      const r = R.reactor, f = (r.y + r.h) * T, x = (r.x + r.w / 2) * T, on = p.reactor;
      g.fillStyle = '#2a1418'; g.fillRect(x - 58, f - 150, 116, 150); g.fillStyle = '#6a2a2c'; g.fillRect(x - 52, f - 144, 104, 138);
      g.fillStyle = on ? '#0e3a34' : '#1c0c10'; g.fillRect(x - 40, f - 130, 80, 112);
      for (let i = 0; i < 4; i++) { const h = on ? 84 + Math.sin(tick / 26 + i * 1.6) * 14 : 30; g.fillStyle = on ? '#8df0c0' : '#4a5060'; g.fillRect(x - 32 + i * 18, f - 20 - h, 10, h); g.fillStyle = on ? '#eafff4' : '#6a7080'; g.fillRect(x - 32 + i * 18, f - 20 - h, 4, h); }
      stand(g, 'server', x - 180, f + 1); stand(g, 'server', x + 180, f + 1); stand(g, 'elevator', x + 110, f + 1);
    }
    if (see('arch')) {
      const r = R.arch, f = (r.y + r.h) * T, x = r.x * T, boss = game.foes.find((q) => q.kind === 'arch'), next = game.fight && game.shielded ? boss?.home ?? 9 : 9;
      g.fillStyle = '#7a5a1a'; g.fillRect(x + 536, r.y * T, 6, 40); const sw = this.calm ? 0 : Math.sin(tick / 30) * 0.12; g.save(); g.translate(x + 539, r.y * T + 34); g.rotate(sw); g.fillStyle = '#e0a41a'; g.fillRect(-16, 0, 32, 30); g.fillRect(-23, 26, 46, 8); g.fillStyle = '#fff3a8'; g.fillRect(-12, 2, 5, 24); g.fillStyle = '#5a3a10'; g.fillRect(-4, 33, 8, 7); g.restore();
      game.rods().forEach((q, i) => {
        const qx = q.x * T, qf = q.y * T, out = p.arch || (boss && boss.home > i), glow = i === next;
        g.fillStyle = '#3a4256'; g.fillRect(qx - 14, qf - 12, 28, 12);
        g.fillStyle = glow ? (tick % 30 < 15 ? '#fffbe0' : '#ffd84a') : '#8df0e0';
        if (!out) { g.fillRect(qx - 5, qf - 62, 10, 52); g.fillStyle = '#eafff4'; g.fillRect(qx - 5, qf - 62, 3, 52); if (glow) { g.fillStyle = '#ffd84a'; g.fillRect(qx - 3, qf - 88 + Math.sin(tick / 8) * 4, 7, 14); g.fillRect(qx - 7, qf - 78 + Math.sin(tick / 8) * 4, 15, 5); } }
      });
      stand(g, 'lamp', x + 160, f + 1); stand(g, 'lamp', x + r.w * T - 160, f + 1);
    }
    const c = w.storm;
    if (this.visible({ x: c.x - c.rx, y: c.y - c.ry, w: c.rx * 2, h: c.ry * 2 }, X0, X1, Y0, Y1)) {
      if (!p.storm) for (const b of c.bolts) {
        for (let k = 1; k < b.length; k++) {
          const [ax, ay] = b[k - 1], [bx, by] = b[k];
          if (by < Y0 - 1 || ay > Y1 + 1) continue;
          for (const [wd, col] of [[7, 'rgba(120,160,255,.35)'], [3, '#ffe45a'], [1, '#ffffff']] as const) { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); g.moveTo(ax * T + 16, ay * T + 16); g.lineTo(bx * T + 16 + (hash(bx, by) - 0.5) * 12, by * T + 16); g.stroke(); }
        }
      }
      for (let i = 0; i < 70; i++) { // rain: still at first, falling once the storm wakes up
        const rx = c.x - c.rx * 0.8 + hash(i, 1, 9) * c.rx * 1.6, fall = p.storm ? (tick * 0.35 + hash(i, 3, 9) * 60) % 60 : 0, ry = c.y - c.ry * 0.7 + ((hash(i, 2, 9) * c.ry * 1.2 + fall) % (c.ry * 1.2));
        if (w.solid(Math.floor(rx), Math.floor(ry))) continue;
        g.fillStyle = '#8fc4ee'; g.fillRect(rx * T | 0, ry * T | 0, 2, p.storm ? 9 : 5);
      }
      const ax = c.x * T + 34, ay = p.aster ? this.floorUnder(w, c.x + 1, c.y) * T : (c.y - 3) * T + Math.sin(tick / 60) * 2;
      g.save(); g.translate(ax, ay); if (!p.aster) g.rotate(-0.35); sprite(g, 'aster', p.aster ? tick / 14 : 0, 0, 0, left(ax)); g.restore();
      if (!p.aster) { g.fillStyle = '#e8eef8'; g.fillRect(ax - 22, ay - 74, 44, 5); g.fillRect(ax - 27, ay - 69, 54, 5); g.fillRect(ax - 20, ay - 64, 1, 34); g.fillRect(ax + 20, ay - 64, 1, 34); }
    }
    for (const s of game.strikes) { g.fillStyle = `rgba(255,228,90,${0.3 + (0.9 - s.t) * 0.6})`; g.fillRect(s.x * T - 22, s.y * T - 4, 44, 5); g.fillRect(s.x * T - 1, s.y * T - 160, 2, 156); }
  }
  /** The people, scenes and shelves of the Memory Stacks. */
  private library(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, w = game.world, R = w.rooms, p = game.p, see = (id: keyof typeof R) => this.visible(R[id], X0, X1, Y0, Y1), left = (x: number) => p.x * T < x;
    const spine = ['#5cc4cc', '#e08a98', '#8ad8a0', '#c0a0f0', '#ffd98a', '#8ab4e8'];
    const pile = (x: number, f: number, n: number, k: number) => { for (let i = 0; i < n; i++) { g.fillStyle = spine[(i + k) % 6]; g.fillRect(x + ((i * 7 + k) % 5), f - 7 - i * 7, 26, 6); g.fillStyle = 'rgba(8,20,40,.4)'; g.fillRect(x + ((i * 7 + k) % 5), f - 3 - i * 7, 26, 2); } };
    if (see('reading')) {
      const r = R.reading, f = (r.y + r.h) * T, x = r.x * T;
      for (const dx of [16, 130, 560]) { g.fillStyle = '#17485a'; g.fillRect(x + dx, f - 150, 84, 150); g.fillStyle = '#0b2a3a'; for (let k = 0; k < 4; k++) g.fillRect(x + dx + 5, f - 144 + k * 36, 74, 30); for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) { const h = 17 + hash(i, k, dx) * 11 | 0; g.fillStyle = spine[Math.floor(hash(i, k, dx + 1) * 6)]; g.fillRect(x + dx + 7 + i * 8, f - 114 + k * 36 - h, 6, h); } }
      g.fillStyle = '#7a4c2c'; g.fillRect(x + 372, f - 34, 96, 8); g.fillRect(x + 380, f - 26, 7, 26); g.fillRect(x + 453, f - 26, 7, 26); pile(x + 384, f - 34, 5, 2); pile(x + 430, f - 34, 3, 4);
      g.fillStyle = '#ffd98a'; g.fillRect(x + 416, f - 58, 12, 10); g.fillStyle = '#8a5a10'; g.fillRect(x + 421, f - 48, 3, 14);
      sprite(g, 'librarian', tick / 34, x + 322, f + 2, left(x + 322));
      if (Math.floor(tick / 40) % 3 === 0) { g.fillStyle = '#ffffff'; g.fillRect(x + 392, f - 82, 14, 4); }
    }
    if (see('memory')) {
      const r = R.memory, f = (r.y + r.h) * T, x = (r.x + r.w / 2) * T, on = Math.sin(tick / 40) * 0.12;
      g.fillStyle = '#23606e'; g.fillRect(x - 104, f - 200, 208, 200); g.fillStyle = `rgba(${200 + on * 200 | 0},250,255,.92)`; g.fillRect(x - 96, f - 192, 192, 184);
      g.fillStyle = '#8fd4e8'; g.fillRect(x - 96, f - 74, 192, 66); g.fillStyle = '#5cb8d0'; g.fillRect(x - 96, f - 40, 192, 32);
      g.save(); g.translate(x - 74, f - 8 - MH); g.filter = 'saturate(0) brightness(1.7)'; machine(g, { m: 'digger', v: 0, d: 'miner' }, 0, null, true); g.filter = 'none'; g.fillStyle = '#1c2f52'; g.font = '13px "Jersey 10"'; g.fillText('1', 68, 68); g.restore();
      g.fillStyle = '#3a4256'; g.fillRect(x + 62, f - 50, 6, 42); g.fillRect(x + 54, f - 54, 22, 8); g.fillStyle = '#d8432e'; g.fillRect(x + 62, f - 66 + (p.first ? 8 : 0), 6, 12);
      g.save(); g.filter = 'saturate(.1) brightness(1.4)'; sprite(g, 'copy', tick / 22, x + 44, f - 8, false); g.restore();
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 86, f - 184, 6, 130); g.fillRect(x - 74, f - 184, 3, 90);
      stand(g, 'lamp', x - 200, f + 1); stand(g, 'lamp', x + 200, f + 1);
    }
    for (const [n, [mx, my]] of w.memories.entries()) {
      if (mx < X0 - 3 || mx > X1 + 3 || my < Y0 - 3 || my > Y1 + 3) continue;
      const x = mx * T + 16, y = my * T - 8 + (this.calm ? 0 : Math.round(Math.sin(tick / 32 + n) * 4)), done = p.seen.includes(n);
      g.globalAlpha = done ? 0.35 : 1;
      g.fillStyle = '#5cc4cc'; g.fillRect(x - 21, y - 27, 42, 46); g.fillStyle = done ? '#17485a' : '#eafffd'; g.fillRect(x - 18, y - 24, 36, 40);
      const hues = [['#ffd98a', '#e08a4a'], ['#cfe8ff', '#ffffff'], ['#8ab4e8', '#3a5a9c'], ['#8ad8a0', '#3f8a34'], ['#ffd84a', '#8a5a10'], ['#d66cff', '#6a2aa0'], ['#ff9a7a', '#8a2f2c'], ['#8ff4ff', '#17607a'], ['#9fd4ff', '#2a72b8'], ['#ffffff', '#5cc4cc']][n];
      g.fillStyle = hues[0]; g.fillRect(x - 16, y - 22, 32, 22); g.fillStyle = hues[1]; g.fillRect(x - 16, y - 2, 32, 16); g.fillRect(x - 5, y - 14, 10, 14);
      if (!done) for (let i = 0; i < 5; i++) { const a = tick / 26 + i * 1.26; g.fillStyle = '#ffffff'; g.fillRect(x + Math.cos(a) * 32 | 0, y - 4 + Math.sin(a) * 32 | 0, 3, 3); }
      g.globalAlpha = 1;
    }
  }

  /** The blue sky, the old tree, the last island, the chair, and the two places below them. */
  private core(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, R = game.world.rooms, p = game.p, see = (id: keyof typeof R) => this.visible(R[id], X0, X1, Y0, Y1), left = (x: number) => p.x * T < x, S = SHIP_X;
    if (see('tree')) {
      const r = R.tree, f = (r.y + r.h) * T, x = r.x * T;
      const [sx, sy, w, h] = META.props.tree;
      g.drawImage(IMG.props, sx, sy, w, h, x + 330, f - h * 2 + 5, w * 2, h * 2);
      g.fillStyle = '#7a4c2c'; g.fillRect(x + 424, f - 74, 40, 20); g.fillStyle = '#e8c088'; g.fillRect(x + 426, f - 72, 36, 16); g.fillStyle = '#4a2c1c'; g.fillRect(x + 430, f - 68, 24, 2); g.fillRect(x + 430, f - 63, 18, 2);
      for (const [dx, hh, c] of [[40, 26, 0], [70, 36, 5], [104, 22, 2], [196, 30, 4], [560, 34, 1], [610, 24, 6], [660, 30, 0]] as const) { g.fillStyle = '#2f7a34'; g.fillRect(x + dx, f - hh, 2, hh); this.flower(c, x + dx - 5, f - hh - 8); }
      if (!p.machines.includes('island')) { const by = f - 150 + (this.calm ? 0 : Math.sin(tick / 30) * 6); g.fillStyle = '#c8a878'; g.fillRect(x + 250, by + 30, 2, f - by - 40); g.drawImage(IMG.machines, 0, META.machine.order.indexOf('island') * 3 * MH, MW, MH, x + 200, by - 60, MW, MH); }
      if (p.ambrose) { sprite(g, 'ambrose', 6 + Math.floor(tick / 60) % 2, x + 330, f, left(x + 330)); g.fillStyle = '#8a90a0'; g.fillRect(x + 356, f - 12, 12, 12); g.fillRect(x + 368, f - 9, 4, 2); }
    }
    if (see('chair')) {
      const r = R.chair, f = (r.y + r.h) * T, x = (r.x + r.w / 2) * T, on = tick % 90 < 45;
      g.fillStyle = '#26315e'; g.fillRect(x - 190, f - 12, 380, 12); g.fillStyle = '#a8b8e8'; g.fillRect(x - 190, f - 14, 380, 3);
      g.fillStyle = '#3a2418'; g.fillRect(x - 22, f - 44, 40, 8); g.fillRect(x - 22, f - 84, 8, 44); g.fillRect(x - 20, f - 36, 5, 24); g.fillRect(x + 12, f - 36, 5, 24); g.fillStyle = '#d8432e'; g.fillRect(x - 14, f - 80, 5, 34); g.fillRect(x - 16, f - 48, 32, 5);
      if (!p.ends.includes('home')) { g.fillStyle = '#e0a41a'; g.fillRect(x - 8, f - 60, 20, 12); g.fillStyle = '#fff3a8'; g.fillRect(x - 8, f - 60, 20, 3); }
      g.fillStyle = '#4a5a94'; g.fillRect(x + 62, f - 54, 8, 42); g.fillRect(x + 50, f - 60, 32, 10); g.fillStyle = '#d8432e'; g.save(); g.translate(x + 66, f - 58); g.rotate(-0.5); g.fillRect(-3, -26, 6, 26); g.fillRect(-6, -32, 12, 9); g.restore();
      g.fillStyle = on ? '#8df0e0' : '#2a7a72'; g.fillRect(x + 90, f - 30, 5, 5);
      if (p.one === 'friend') sprite(g, 'copy', tick / 22, x - 120, f - 12, false);
    }
    if (p.y > BOTTOM - 30 && game.hasPlates) { const x = (S - 40) * T, f = BOTTOM * T; g.fillStyle = '#5a3420'; g.fillRect(x - 24, f - 76, 48, 76); g.fillStyle = '#b07a44'; g.fillRect(x - 20, f - 72, 40, 72); g.fillStyle = '#ffd98a'; g.fillRect(x - 10, f - 62, 20, 18); g.fillStyle = '#fff6d8'; g.fillRect(x - 8, f - 60, 7, 14); g.fillStyle = '#ffd84a'; g.fillRect(x + 11, f - 34, 4, 5); }
    if (see('mint')) {
      const r = R.mint, f = (r.y + r.h) * T, x = r.x * T;
      for (const dx of [250, 640]) { // coin presses
        const down = this.calm ? 0 : Math.max(0, Math.sin(tick / 14 + dx)) * 16;
        g.fillStyle = '#5a3420'; g.fillRect(x + dx - 24, f - 20, 48, 20); g.fillStyle = '#c98f52'; g.fillRect(x + dx - 24, f - 20, 48, 3); g.fillStyle = '#566779'; g.fillRect(x + dx - 22, f - 92, 6, 72); g.fillRect(x + dx + 16, f - 92, 6, 72); g.fillRect(x + dx - 26, f - 98, 52, 12); g.fillStyle = '#93a6b5'; g.fillRect(x + dx - 6, f - 86, 12, 34 + down); g.fillRect(x + dx - 13, f - 54 + down, 26, 8);
      }
      for (let i = 0; i < 190; i++) { const u = (hash(i, 1, 3) + hash(i, 2, 3) - 1) * 120, h = (1 - Math.abs(u) / 120) * 46 * hash(i, 3, 3); g.fillStyle = i % 3 ? '#e0a41a' : '#ffe98a'; g.fillRect(x + 450 + u | 0, f - 6 - h | 0, 8, 5); }
      for (let i = 0; i < 6; i++) { const u = (tick * 1.6 + i * 50) % 300; g.fillStyle = '#ffd84a'; g.fillRect(x + 446 + (i % 3) * 6, r.y * T + u, 7, 5); }
      for (const [dx, k] of [[200, 0], [330, 1], [560, 2], [700, 3], [860, 1]]) { sprite(g, 'blank', tick / 14 + k, x + dx, f + 1, left(x + dx)); if (p.mint && k === 0) { /* the first one has a face now, because it asked for one */ g.fillStyle = '#4a2a22'; const s = left(x + dx) ? -1 : 1; g.fillRect(x + dx + s * 2 - 3, f - 37, 2, 3); g.fillRect(x + dx + s * 2 + 3, f - 37, 2, 3); g.fillRect(x + dx + s * 2 - 2, f - 31, 6, 2); } }
    }
    if (see('cabin')) {
      const r = R.cabin, f = (r.y + r.h) * T, x = r.x * T;
      // the front room: papered wall, boards, a window with snow in it, a shelf, a hanging lamp
      const top = f - 190, wall = (c: string, a: number, b: number, ww: number, hh: number) => { g.fillStyle = c; g.fillRect(x + a, b, ww, hh); };
      wall('#f2bd78', 8, top, 330, 190);
      for (let i = 14; i < 330; i += 22) wall('#eab06a', i, top, 8, 130);
      wall('#a8683a', 8, f - 60, 330, 60); for (let i = 8; i < 330; i += 26) wall('#8f5630', i, f - 56, 2, 56); wall('#7a4526', 8, f - 62, 330, 4);
      wall('#5a3420', 8, top - 10, 338, 10); wall('#5a3420', 336, top, 10, 190); wall('#7a4a2c', 8, top - 10, 338, 3);
      wall('#5a3420', 40, top + 36, 64, 58); wall('#24345a', 45, top + 41, 54, 48); wall('#e8f2ff', 45, top + 79, 54, 10); wall('#5a3420', 70, top + 41, 4, 48);
      wall('#5a3420', 214, top + 70, 84, 5); for (const [a, hh, c] of [[220, 18, '#c8503c'], [228, 22, '#3a7a9a'], [237, 16, '#e0b040'], [246, 21, '#5a8a4a'], [268, 12, '#d8dce4'], [284, 14, '#b06a3a']] as const) wall(c, a, top + 70 - hh, 7, hh);
      wall('#3a2418', 171, top, 2, 34); wall('#c8503c', 160, top + 34, 24, 8); wall('#fff2b8', 164, top + 42, 16, 5);
      g.fillStyle = 'rgba(255,236,170,.16)'; g.beginPath(); g.moveTo(x + 164, top + 46); g.lineTo(x + 180, top + 46); g.lineTo(x + 262, f); g.lineTo(x + 84, f); g.fill();
      stand(g, 'house', x + 700, f + 2); stand(g, 'lamp', x + 580, f + 1); stand(g, 'barrel', x + 610, f + 1);
      for (const [dx, hh, c] of [[360, 26, 0], [390, 34, 2], [420, 22, 5], [450, 30, 4], [480, 24, 6]] as const) { g.fillStyle = '#2f7a34'; g.fillRect(x + dx, f - hh, 2, hh); this.flower(c, x + dx - 5, f - hh - 8); }
      g.fillStyle = '#5a3420'; g.fillRect(x + 90, f - 30, 170, 8); g.fillRect(x + 100, f - 22, 7, 22); g.fillRect(x + 244, f - 22, 7, 22);
      for (const [dx, name, k] of [[74, 'copy', 0], [130, 'cook', 2], [186, 'copy', 1], [236, 'cook', 3], [310, 'copy', 2]] as const) sprite(g, name, tick / 18 + k, x + dx, f, dx > 170);
      g.fillStyle = '#5a3420'; g.fillRect(x + 90, f - 30, 170, 8); g.fillStyle = '#ffffff'; for (const dx of [110, 124, 170, 204, 216]) g.fillRect(x + dx, f - 34, 9, 4);
      g.fillStyle = '#b8c4d4'; g.fillRect(x + 146, f - 42, 16, 12); for (let i = 0; i < 3; i++) { const u = (tick * 0.5 + i * 13) % 40; g.fillStyle = `rgba(255,255,255,${0.7 - u / 58})`; g.fillRect(x + 150 + Math.sin(u / 6) * 4 | 0, f - 46 - u | 0, 4, 4); }
      g.fillStyle = '#8a5a34'; g.fillRect(x + 276, f - 26, 24, 5); g.fillRect(x + 278, f - 21, 4, 21); g.fillRect(x + 294, f - 21, 4, 21); g.fillRect(x + 296, f - 52, 4, 28); // the empty chair
      for (let i = 0; i < 40; i++) { const ux = x + 340 + hash(i, 1, 5) * 480, uy = f - ((tick * (0.4 + hash(i, 2, 5) * 0.5) + hash(i, 3, 5) * 320) % 320); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(ux | 0, uy | 0, 2, 2); }
    }
  }

  private meadow(d: number, x: number, y: number) {
    const { g, tick } = this, cx = x * T + 16, f = y * T + T;
    if (d === 14) { stand(g, 'tree', cx, f + 3); return; }
    const c = Math.floor(hash(x, y, 6) * 7), h = 12 + hash(y, x, 6) * 20 | 0, s = this.calm ? 0 : Math.round(Math.sin(tick / 38 + x) * 1.5);
    g.fillStyle = '#3f8a34'; g.fillRect(cx, f - h, 2, h); this.flower(c, cx - 5 + s, f - h - 8);
  }

  private floorUnder(w: Game['world'], x: number, y: number) { while (!w.solid(x, y) && y < BOTTOM) y++; return y; }

  private train(game: Game, X0: number, X1: number, line: number) {
    const { g } = this, f = line * T, c = game.trainClock, x0 = Math.max(0, X0), x1 = Math.min(W, X1 + 1);
    g.fillStyle = '#2a2016'; for (let x = x0 * 2; x < x1 * 2; x++) g.fillRect(x * 16 + 2, f - 5, 10, 5);
    g.fillStyle = '#8a96ac'; g.fillRect(x0 * T, f - 8, (x1 - x0) * T, 3);
    g.fillStyle = '#ffe98a'; for (let x = Math.ceil(x0 / 9) * 9; x < x1; x += 9) { g.fillRect(x * T, f - 184, 14, 4); }
    // arrives in 3 seconds, waits 9, leaves
    const far = c < 3 ? -((3 - c) ** 2) * 180 : c > 12 ? ((c - 12) ** 2) * 180 : 0;
    if (c > 18 || Math.abs(far) > 2600) return;
    const x = Math.round(game.trainAt * T + far), w = IMG.train.width;
    for (const d of [-w * 1.5, -w * 0.5, w * 0.5]) g.drawImage(IMG.train, Math.round(x + d), f - 96);
    if (c > 3 && c < 12) sprite(g, 'conductor', this.tick / 20, x + 70, f - 6, game.p.x * T < x + 70);
  }

  private plants(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g } = this, w = game.world;
    for (let y = Math.max(1, Y0 - 1); y <= Math.min(H - 2, Y1 + 8); y++) {
      for (let x = Math.max(1, X0 - 2); x <= Math.min(W - 2, X1 + 2); x++) {
        const d = w.deco[y * W + x];
        if (!d || w.solid(x, y)) continue;
        const z = w.zone(x, y), px = x * T, py = y * T;
        if (d >= 10) {
          if (w.solid(x, y + 1) && y <= Y1 + 3) { if (z === 7) this.meadow(d, x, y); else if (z === 6) this.bookshelf(d, x, y); else if (z === 5) this.forge(d, x, y); else this.furniture(d, w.biome[4], x, y); }
          continue;
        }
        if (d >= 6) {
          if (!w.solid(x, y + 1)) continue;
          const c = Math.floor(hash(x, y, 21) * 4), sway = this.calm ? 0 : Math.round(Math.sin(this.tick / 50 + x) * 1);
          if (d === 6) stand(g, `big${c}` as Prop, px + 16 + sway, py + T + 3);
          else if (d === 7) stand(g, `mid${c}` as Prop, px + 16 + sway, py + T + 3);
          else if (d === 9) stand(g, 'pad', px + 16, py + T + 4);
          else {
            g.fillStyle = '#3a1c56'; g.fillRect(px + 4, py + T - 6, 24, 8); g.fillStyle = '#d66cff'; g.fillRect(px + 8, py + T - 7, 16, 3);
            for (let i = 0; i < 9; i++) { const k = (this.tick * (0.9 + hash(i, x)) + hash(x, i) * 260) % 260; if (w.solid(x, Math.floor(y + 1 - k / T))) continue; g.fillStyle = i % 2 ? '#f0c0ff' : '#b8ffcf'; g.fillRect(px + 16 + Math.sin(k / 22 + i) * 15, py + T - 6 - k, 3, 3); }
          }
          continue;
        }
        if (y > Y1 + 1) continue;
        if (d <= 2 && w.solid(x, y + 1)) stand(g, (d === 2 ? 'plant' : 'bush') + z as Prop, px + 16, py + T + 2);
        else if (d === 3 && w.solid(x, y - 1)) { g.drawImage(IMG.tiles, THEME.indexOf(ZONES[z].theme) * 72 + 20, 54, 16, 24, px + 8, py, 16, 24); if (z === 1) prop(g, 'icicle', px + 8, py); } else if (d >= 4 && w.solid(x, y - 1)) {
          g.save();
          g.translate(d === 4 ? px : px + T, py);
          g.scale(d === 4 ? 1 : -1, 1);
          prop(g, 'web', 0, 0);
          g.restore();
        }
      }
    }
  }

  private bookshelf(d: number, x: number, y: number) {
    const { g } = this, cx = x * T + 16, f = y * T + T, spine = ['#5cc4cc', '#e08a98', '#8ad8a0', '#c0a0f0', '#ffd98a', '#8ab4e8'], n = 2 + Math.floor(hash(x, y, 3) * 5);
    if (d === 11) { // a reading lamp
      g.fillStyle = '#2f7a86'; g.fillRect(cx - 1, f - 40, 3, 40); g.fillRect(cx - 9, f - 3, 19, 3); g.fillStyle = '#ffd98a'; g.fillRect(cx - 10, f - 52, 21, 13); g.fillStyle = '#fff6d8'; g.fillRect(cx - 7, f - 40, 15, 3);
    } else if (d === 12) { g.fillStyle = '#7a4c2c'; g.fillRect(cx - 9, f - 58, 3, 58); g.fillRect(cx + 7, f - 58, 3, 58); for (let k = 0; k < 6; k++) g.fillRect(cx - 9, f - 52 + k * 9, 19, 2); } else for (let i = 0; i < n; i++) { g.fillStyle = spine[Math.floor(hash(i, x, y) * 6)]; const dx = (hash(x, i, y) - 0.5) * 8 | 0; g.fillRect(cx - 13 + dx, f - 6 - i * 6, 26, 5); g.fillStyle = 'rgba(8,20,40,.35)'; g.fillRect(cx - 13 + dx, f - 2 - i * 6, 26, 1); }
  }

  private forge(d: number, x: number, y: number) {
    const { g, tick } = this, cx = x * T + 16, f = y * T + T;
    if (d === 11) { // a brazier
      g.fillStyle = '#3a1a1c'; g.fillRect(cx - 2, f - 22, 4, 22); g.fillRect(cx - 11, f - 28, 22, 7); g.fillRect(cx - 8, f - 2, 16, 3);
      for (let i = 0; i < 5; i++) { const h = 7 + Math.abs(Math.sin(tick / 7 + i * 1.7 + x)) * 13; g.fillStyle = i % 2 ? '#ffd84a' : '#ff8a2a'; g.fillRect(cx - 10 + i * 4, f - 28 - h, 4, h); }
    } else if (d === 12) { g.fillStyle = '#3a4256'; g.fillRect(cx - 14, f - 20, 30, 8); g.fillRect(cx - 20, f - 18, 8, 4); g.fillRect(cx - 5, f - 12, 12, 7); g.fillRect(cx - 11, f - 5, 24, 5); g.fillStyle = '#8a96ac'; g.fillRect(cx - 14, f - 20, 30, 2); } else stand(g, 'barrel', cx, f + 1);
  }

  private furniture(d: number, biome: number, x: number, y: number) {
    const { g } = this, cx = x * T + 16, f = y * T + T;
    if (d === 11) stand(g, 'lamp', cx, f + 1);
    else if (d === 13) stand(g, 'pod', cx, f + 1);
    else if (d === 12) stand(g, biome === 1 ? 'barrel' : 'server', cx, f + 1);
    else if (biome === 0) stand(g, 'rail', cx, f + 1);
    else if (biome === 1) { // a cauldron
      g.fillStyle = '#1c2036'; g.fillRect(cx - 14, f - 18, 28, 15); g.fillRect(cx - 17, f - 21, 34, 4); g.fillRect(cx - 11, f - 3, 4, 3); g.fillRect(cx + 7, f - 3, 4, 3); g.fillStyle = '#8fdc8a'; g.fillRect(cx - 13, f - 21, 26, 2);
      for (let i = 0; i < 3; i++) { const u = (this.tick * 0.5 + i * 17 + x * 5) % 40; g.fillStyle = `rgba(200,255,200,${1 - u / 40})`; g.fillRect(cx - 9 + i * 8, f - 24 - u, 3, 3); }
    } else { // a telescope
      g.fillStyle = '#6474b0'; g.fillRect(cx - 1, f - 26, 3, 26); g.fillRect(cx - 9, f - 3, 19, 3); g.save(); g.translate(cx, f - 28); g.rotate(-0.6); g.fillStyle = '#b98a4a'; g.fillRect(-16, -4, 30, 8); g.fillStyle = '#ffe98a'; g.fillRect(14, -5, 4, 10); g.restore();
    }
  }

  private things(game: Game, dt: number, hideMachine: boolean) {
    const { g, tick } = this, p = game.p;
    for (const k of p.wrecks) {
      g.save();
      g.translate(Math.round(k.x * T - 50), Math.round(k.y * T - MH));
      g.filter = 'grayscale(.75) brightness(.8)';
      machine(g, { m: 'digger', v: 0, d: 'miner' }, 0, { x: 84, y: MH - 27, down: false, turn: 0 }, true);
      g.filter = 'none';
      g.restore();
    }
    for (const l of game.loose) g.drawImage(IMG.items, l.id * 40 + 4, 40, 32, 32, Math.round(l.x * T - 10), Math.round(l.y * T - 10 + Math.sin(tick / 14 + l.x) * 2), 20, 20);
    for (const s of game.ice) prop(g, 'icicle', s.x * T - 8 + (s.t > 0 ? Math.sin(tick) * 1.5 : 0), s.y * T - 24);
    for (const f of game.foes) {
      const x = f.x * T, y = f.y * T, moving = (Math.abs(f.vx) > 0.3 || f.kind === 'fish' || f.kind === 'oldfish') && !f.frozen;
      if (f.hurt > 0) g.filter = 'brightness(2.2)';
      else if ((f.frozen ?? 0) > 0) g.filter = 'hue-rotate(150deg) saturate(.5) brightness(1.7)';
      if (f.kind === 'truffle') {
        const sq = this.calm ? 0 : f.calm ? Math.sin(tick / 40) * 0.03 : Math.max(-0.12, Math.min(0.12, -f.vy / 90)) + (f.mode === 'rest' ? Math.sin(tick / 4) * 0.03 : 0);
        g.save(); g.translate(x, y + 2); g.scale(1 - sq, 1 + sq); sprite(g, 'truffle', 0, 0, 0); g.restore();
        g.filter = 'none';
        if (f.calm) for (let i = 0; i < 3; i++) { const k = (tick * 0.5 + i * 40) % 120; g.fillStyle = `rgba(255,240,250,${1 - k / 120})`; const zx = x + 34 + k * 0.3 | 0, zy = y - 92 - k * 0.6 | 0, zs = 5 + (k >> 5); g.fillRect(zx, zy, zs, 2); g.fillRect(zx, zy + zs, zs, 2); for (let q = 0; q < zs; q++) g.fillRect(zx + zs - q, zy + q, 2, 2); }
        continue;
      }
      if (f.kind === 'capling') { sprite(g, 'capling', Math.floor(hash(f.home, 7) * 3), x, y + 1 - (f.vy === 0 && !this.calm ? Math.abs(Math.sin(tick / 12)) : 0), f.flip); g.filter = 'none'; continue; }
      if (f.kind === 'mage' && f.mode === 'cast') for (let i = 0; i < 7; i++) { const a = tick / 7 + i * 0.9, r = 8 + f.t * 16; g.fillStyle = ['#8ce07a', '#ffe98a', '#a8dcff'][i % 3]; g.fillRect(x + Math.cos(a) * r | 0, y - 18 + Math.sin(a) * r | 0, 3, 3); }
      if (f.kind === 'spider' && f.mode === 'hang') {
        g.strokeStyle = 'rgba(226,240,255,.6)';
        g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x, y - 34); g.stroke();
        sprite(g, 'spider', Math.floor(tick / 40), x, y, f.flip);
      } else if (f.kind === 'spider' && f.mode === 'drop') {
        g.strokeStyle = 'rgba(226,240,255,.5)';
        g.beginPath(); g.moveTo(x, y - 20); g.lineTo(x, y - 90); g.stroke();
        sprite(g, 'spider', tick / 4, x, y, f.flip);
      } else if (f.kind === 'sorcerer') sprite(g, 'sorcerer', f.mode === 'cast' ? 2 + (1 - Math.max(0, f.t)) * 5 : f.t > 1.55 && f.mode === 'walk' ? 7 + (1.9 - f.t) * 5 : Math.floor(tick / 22) % 2, x, y + 2, f.flip);
      else if (f.kind === 'arch') {
        const n = f.home, hot = f.mode === 'cast' ? 2 + (1 - Math.max(0, f.t)) * 4 : f.mode === 'stalk' ? 7 + Math.floor(tick / 12) % 2 : Math.floor(tick / 24) % 2, bobY = this.calm ? 0 : Math.round(Math.sin(tick / 26) * 3);
        sprite(g, 'arch', f.calm ? Math.floor(tick / 30) % 2 : hot, x, y + bobY, f.flip);
        // the hat grows with his temper
        const tall = 22 + n * 20, hx = x + (f.flip ? 8 : -8) * 0, hy = y - 78 + bobY;
        for (let k = 0; k < tall; k += 2) { const wd = Math.max(2, Math.round(17 * (1 - k / tall))), lean = Math.round(Math.sin(k / 15 + tick / 34) * (k / 9)); g.fillStyle = (k >> 1) % 7 === 3 ? '#ffd84a' : k % 4 ? '#5a2fb0' : '#6f42cc'; g.fillRect(hx - wd + lean, hy - k, wd * 2, 2); }
        g.fillStyle = '#3a1c7a'; g.fillRect(hx - 26, hy, 52, 5); g.fillStyle = '#ffd84a'; g.fillRect(hx - 17, hy - 4, 34, 3);
        if (game.fight && game.shielded) { g.strokeStyle = tick % 20 < 10 ? 'rgba(141,240,224,.9)' : 'rgba(141,240,224,.5)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y - 52, 56, 74, 0, 0, Math.PI * 2); g.stroke(); }
      } else if (f.kind === 'one') {
        g.save(); g.translate(Math.round(x), Math.round(y - MH) + (f.mode === 'charge' && f.t > 0.75 ? Math.floor(tick / 2) % 2 * 2 : 0)); if (f.flip) g.scale(-1, 1); g.translate(-MW / 2, 0);
        g.filter = f.hurt > 0 ? 'saturate(0) brightness(2.6)' : 'saturate(.08) brightness(1.65)';
        machine(g, { m: 'digger', v: 0, d: 'miner' }, Math.abs(f.vx) > 0.4 ? Math.floor(tick / 5) : 0, { x: 58 + (f.mode === 'charge' ? 30 : 16), y: MH - 27, down: false, turn: f.mode === 'charge' ? Math.floor(tick / 2) : 0 });
        g.filter = 'none'; g.fillStyle = '#1c2f52'; g.font = '13px "Jersey 10"'; if (!f.flip) g.fillText('1', 68, 68); g.restore();
        if (f.mode === 'aim') { g.fillStyle = tick % 8 < 4 ? '#ffffff' : '#8df0e0'; g.fillRect((x + (f.flip ? -40 : 34)) | 0, (y - 46) | 0, 7, 7); }
      } else if (f.kind === 'book') { const c = Math.floor(hash(f.home, 5) * 4); sprite(g, 'book', c * 2 + Math.floor(tick / 9 + f.home) % 2, x, y, f.flip); } else if (f.kind === 'golem') {
        sprite(g, 'golem', f.mode === 'charge' ? tick / 4 : moving ? tick / 10 : 0, x, y + 1 + (f.mode === 'charge' ? Math.floor(tick / 3) % 2 : 0), f.flip);
        if (f.calm) { const bx = x + (f.flip ? -18 : 18); g.fillStyle = '#e08a98'; g.fillRect(bx - 7, y - 30, 14, 10); g.fillStyle = '#ffffff'; g.fillRect(bx - 5, y - 28, 10, 6); } else if (f.mode === 'cast') sprite(g, 'book', 2, x, y - 44, f.flip);
      } else if (f.kind === 'bee') { sprite(g, 'bee', f.mode === 'lost' ? tick / 9 : tick / 3, x, y, f.flip); if (f.mode === 'lost') { g.fillStyle = '#ffd84a'; g.fillRect((x | 0) + 1, (y - 30) | 0, 3, 7); g.fillRect((x | 0) + 1, (y - 21) | 0, 3, 3); } } else sprite(g, f.kind as 'crab', moving ? tick / 7 : f.kind === 'bertha' ? tick / 60 : 0, x, y + 1, f.kind === 'bertha' && f.calm ? f.x > p.x : f.flip);
      g.filter = 'none';
      if (!f.calm && !BOSSES.includes(f.kind) && f.hp < FOES[f.kind].hp) {
        g.fillStyle = '#0a101c'; g.fillRect((x | 0) - 13, (y - FOES[f.kind].h * T - 9) | 0, 26, 4);
        g.fillStyle = '#ff8a5a'; g.fillRect((x | 0) - 12, (y - FOES[f.kind].h * T - 8) | 0, Math.max(1, (24 * f.hp) / FOES[f.kind].hp) | 0, 2);
      }
    }
    for (const s of game.shots) {
      const x = (s.x * T) | 0, y = (s.y * T) | 0;
      if (s.kind === 'frost') { g.fillStyle = Math.random() < 0.5 ? '#dff9ff' : '#7fd4f4'; const r = 3 + (0.42 - s.t) * 16 | 0; g.fillRect(x - (r >> 1), y - (r >> 1), r, r); if (Math.random() < 0.5) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, t: 0.25, c: '#dff9ff', s: 2 }); } else if (s.kind === 'flare') { g.fillStyle = tick % 8 < 4 ? '#ff8a4a' : '#ffd84a'; g.fillRect(x - 3, y - 3, 6, 6); g.fillStyle = '#fff6d0'; g.fillRect(x - 1, y - 1, 3, 3); if (Math.random() < 0.3) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -60, t: 0.3, c: '#ffb84a', s: 2 }); } else { g.fillStyle = '#ffe98a'; g.fillRect(x - 5, y - 1, 10, 3); g.fillStyle = '#ffffff'; g.fillRect(x - 1, y - 1, 4, 3); }
    }
    for (const b of game.bolts) {
      const x = (b.x * T) | 0, y = (b.y * T) | 0;
      if (b.kind === 'book') { g.save(); g.translate(x, y); g.rotate(tick / 7); g.drawImage(IMG.sprites, 64, META.sprites.book[0], 32, 32, -16, -16, 32, 32); g.restore(); } else if (b.kind === 'fire') { g.drawImage(IMG.sprites, (Math.floor(tick / 5) % 3) * 26, META.sprites.fire[0], 26, 26, x - 13, y - 13, 26, 26); if (Math.random() < 0.4) this.bits.push({ x, y, vx: (Math.random() - 0.5) * 50, vy: -40, t: 0.3, c: '#ff8a4a', s: 2 }); } else if (b.kind === 'spark') { g.fillStyle = tick % 6 < 3 ? '#8ce07a' : '#ffe98a'; g.fillRect(x - 4, y - 4, 8, 8); g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - 2, 4, 4); } else { g.fillStyle = '#e8a0c0'; g.fillRect(x - 5, y - 5, 10, 10); g.fillStyle = '#ffe6f2'; g.fillRect(x - 3, y - 4, 4, 4); }
    }
    for (const q of this.pulses) { q.t -= dt; const r = (0.6 - q.t) * 900; for (const [k, a] of [[0, 0.8], [26, 0.45], [54, 0.2]]) if (r > k) { g.strokeStyle = `rgba(220,250,255,${a * q.t * 1.6})`; g.lineWidth = 5; g.beginPath(); g.ellipse(q.x * T, q.y * T, r - k, (r - k) * 0.7, 0, 0, Math.PI * 2); g.stroke(); } }
    this.pulses = this.pulses.filter((q) => q.t > 0);
    for (const b of this.beams) {
      b.t -= dt;
      const [A, B] = b.pts;
      for (const [wd, c] of [[14, 'rgba(200,120,255,.35)'], [7, '#d8a0ff'], [3, '#ffffff']] as const) { g.strokeStyle = c; g.lineWidth = wd * Math.max(0.2, b.t * 4); g.beginPath(); g.moveTo(A.x * T, A.y * T); g.lineTo(B.x * T, B.y * T); g.stroke(); }
    }
    this.beams = this.beams.filter((b) => b.t > 0);
    for (const a of this.arcs) {
      a.t -= dt;
      for (let i = 1; i < a.pts.length; i++) {
        const A = a.pts[i - 1], B = a.pts[i], n = 8;
        g.fillStyle = Math.random() < 0.5 ? '#dff9ff' : '#7fdcf2';
        let x = A.x * T, y = A.y * T;
        for (let k = 1; k <= n; k++) {
          const nx = A.x * T + ((B.x - A.x) * T * k) / n + (k < n ? (Math.random() - 0.5) * 14 : 0), ny = A.y * T + ((B.y - A.y) * T * k) / n + (k < n ? (Math.random() - 0.5) * 14 : 0), len = Math.max(Math.abs(nx - x), Math.abs(ny - y), 1);
          for (let q = 0; q <= len; q += 2) g.fillRect(x + ((nx - x) * q) / len, y + ((ny - y) * q) / len, 2, 2);
          x = nx; y = ny;
        }
      }
    }
    this.arcs = this.arcs.filter((a) => a.t > 0);
    if (hideMachine) return;

    if (game.dig.dir) { this.lastDig = game.dig.dir; this.digFor = 0.2; } else if ((this.digFor -= dt) <= 0) this.lastDig = null; // no flicker between two blocks
    const digging = this.lastDig, side = digging === 'side', upward = digging === 'up', down = digging === 'down' || (upward && game.flip > 0), over = upward && !down, w = game.world;
    const blocked = w.solid(Math.floor(p.x + game.face * 1.5), Math.floor(p.y - 0.9));
    this.drillOut += ((side || (!blocked && !down && !over) ? 1 : 0) - this.drillOut) * Math.min(1, dt * 14);
    const moving = Math.abs(game.vx) > 0.4 || (game.climbing && Math.abs(game.vy) > 0.5), wob = digging && !this.calm ? Math.floor(tick / 3) % 2 : 0;
    const turn = digging ? Math.floor(tick / 2) : 0;
    if (game.jets && !game.flip && !game.tiny) {
      for (const jx of [-22, 14]) {
        const h = 9 + Math.random() * 9;
        g.fillStyle = '#ff8a4a'; g.fillRect((p.x * T + jx) | 0, (p.y * T - 3) | 0, 9, h | 0);
        g.fillStyle = '#ffe98a'; g.fillRect((p.x * T + jx + 2) | 0, (p.y * T - 3) | 0, 5, (h * 0.6) | 0);
      }
    }
    const still = game.time === this.lastTime; // a menu is open
    this.lastTime = game.time;
    if (!still && game.safe > 0 && Math.floor(tick / 5) % 2 && game.safe < 1.55) return;
    g.save();
    g.translate(Math.round(p.x * T), Math.round(p.y * T - MH) + (side ? wob : 0) - (down ? wob : 0));
    if (game.face < 0) g.scale(-1, 1);
    if (game.tiny > 0) { g.translate(0, MH / 2); g.scale(0.5, 0.5); }
    if (game.flip > 0) { g.translate(0, MH - (game.tall * T) / (game.tiny > 0 ? 0.5 : 1) + MH); g.scale(1, -1); }
    g.translate(-MW / 2, 0);
    if (p.grown.includes('lamp')) { g.fillStyle = '#3f8a34'; g.fillRect(66, 22, 2, 10); this.flower(3, 61, 12); }
    if (p.rider) { g.save(); g.scale(1, 1); sprite(g, 'ambrose', 6, 30, 34, false); g.restore(); }
    for (let i = 0; i < p.books; i++) { g.fillStyle = ['#e08a98', '#8ad8a0', '#c0a0f0', '#ffd98a', '#5cc4cc'][i]; g.fillRect(44 + (i % 2) * 3, 26 - i * 5, 24, 5); g.fillStyle = '#ffffff'; g.fillRect(46 + (i % 2) * 3, 28 - i * 5, 20, 1); }
    machine(g, p.look, moving ? Math.floor(tick / 5) : 0, down ? { x: 50, y: MH - 14 + Math.round(game.dig.k * 8), down: true, turn } : over ? { x: 50, y: 34 - Math.round(game.dig.k * 8), down: false, up: true, turn } : { x: Math.round(58 + this.drillOut * 30), y: MH - 27, down: false, turn });
    g.restore();
    if (p.grown.includes('beetle')) { g.fillStyle = '#1f6a5a'; const bx = p.x * T - game.face * 40 + Math.sin(tick / 20) * 6, by = p.y * T - 80 + Math.sin(tick / 9) * 4; g.fillRect(bx | 0, by | 0, 7, 5); g.fillStyle = '#8df0d0'; g.fillRect((bx + 1) | 0, by | 0, 3, 2); g.fillStyle = '#dff9ff'; g.fillRect((bx + (tick % 6 < 3 ? -2 : 3)) | 0, (by - 3) | 0, 5, 3); }
  }

  private water(game: Game, X0: number, X1: number, Y0: number, Y1: number) {
    const { g, tick } = this, w = game.world;
    for (let y = Math.max(0, Y0); y <= Y1; y++) {
      for (let x = X0; x <= X1; x++) {
        if (w.get(x, y) === LAVA) {
          const top = w.get(x, y - 1) !== LAVA, s = this.calm ? 0 : tick;
          g.fillStyle = '#c8380e'; g.fillRect(x * T, y * T + (top ? 5 : 0), T, T - (top ? 5 : 0));
          for (let i = 0; i < 3; i++) { const u = (s * 0.12 + hash(x, y, i) * 40) % 40; g.fillStyle = i ? '#ff7a1a' : '#8a1f0a'; g.fillRect(x * T + hash(i, x, y) * 22, y * T + 8 + ((u + i * 8) % 20), 10, 4); }
          if (top) for (let i = 0; i < 4; i++) { const h = Math.round(Math.sin(s / 30 + x * 1.1 + i * 0.8) * 2); g.fillStyle = '#ffd84a'; g.fillRect(x * T + i * 8, y * T + 4 + h, 8, 3); g.fillStyle = '#ff9a2a'; g.fillRect(x * T + i * 8, y * T + 7 + h, 8, 3); }
          continue;
        }
        if (w.get(x, y) !== BRINE) continue;
        g.fillStyle = 'rgba(38,128,124,.42)';
        const top = w.get(x, y - 1) === AIR;
        g.fillRect(x * T, y * T + (top ? 4 : 0), T, T - (top ? 4 : 0));
        if (top) for (let i = 0; i < 4; i++) { const h = this.calm ? 0 : Math.round(Math.sin(tick / 22 + x * 1.3 + i * 0.8) * 1.5); g.fillStyle = '#a8f0e0'; g.fillRect(x * T + i * 8, y * T + 3 + h, 8, 2); } else if (hash(x, y, 8) < 0.12 && !this.calm) { g.fillStyle = 'rgba(200,255,240,.5)'; g.fillRect(x * T + 12, y * T + 32 - ((tick * 0.4 + hash(x, y) * 60) % 60), 3, 3); }
      }
    }
  }

  private light(game: Game, L: number, O: number) {
    const p = game.p, z = game.zone, w = this.dark.width, h = this.dark.height, d = this.shade.data;
    const deep = Math.min(1, Math.max(0, p.y / 26)), amb = 0.92 + (AMBIENT[z] - 0.92) * deep;
    const S: [number, number, number][] = [];
    const add = (x: number, y: number, r: number) => S.push([(x - L) / 4, (y - O) / 4, r / 4]);
    const flick = this.calm ? 0 : Math.sin(this.tick / 9) * 2;
    add(p.x * T, p.y * T - 26, p.lamp ? game.lampReach * T * 1.22 + flick : 74);
    if (p.lamp && p.power > 0) add(p.x * T + game.face * game.lampReach * 13, p.y * T - 26, game.lampReach * T * 0.9);
    for (const s of game.shots) if (s.kind === 'flare') add(s.x * T, s.y * T, 190 + flick * 3);
    for (const b of game.bolts) add(b.x * T, b.y * T, b.kind === 'fire' ? 120 : 44);
    if (game.fight && p.lake) add((p.lake.x + 15) * T, (p.lake.y + 5) * T, 520);
    if (O + this.vh > FURNACE * T) { // lava lights the halls
      const w2 = game.world; let n = 0;
      for (let y = Math.max(FURNACE, Math.floor(O / T) - 3); y < (O + this.vh) / T + 3 && n < 14; y++) for (let x = Math.floor(L / T) - 3; x < (L + this.vw) / T + 3 && n < 14; x++) if (x % 4 === 0 && w2.get(x, y) === LAVA && w2.get(x, y - 1) === AIR) { add(x * T, y * T, 150); n++; }
      const c = w2.storm; if (Math.abs(p.x - c.x) < c.rx + 24 && Math.abs(p.y - c.y) < c.ry + 16) add(c.x * T, (c.y - 2) * T, c.rx * T * 0.95);
    }
    for (const q of game.loose) add(q.x * T, q.y * T, 26);
    const R = game.world.rooms, room = (r: { x: number; y: number; w: number; h: number }, k: number) => { if (Math.abs(r.x - p.x) < 40 && Math.abs(r.y - p.y) < 24) add((r.x + r.w / 2) * T, (r.y + r.h / 2) * T, r.w * T * k); };
    room(R.garden, 0.95);
    room(R.bertha, 0.62);
    room(R.murmur, 0.8);
    if (p.y > WALL - 10) {
      for (const id of ['other', 'tansy', 'kest', 'graves', 'hive'] as const) room(R[id], 0.62);
      room(R.quarters, p.quarters ? 0.85 : 0.45);
      if (Math.abs(p.y - game.track) < 20) { const c = game.trainClock; if (c < 14) add((game.trainAt) * T, (game.track - 1.5) * T, 420); }
      if (p.y > FURNACE) { room(R.copy, 0.75); room(R.reactor, p.reactor ? 0.8 : 0.4); room(R.arch, 0.62); }
      if (p.y > STACKS - 10) { room(R.reading, 0.72); room(R.memory, 0.8); for (const [n, [mx, my]] of game.world.memories.entries()) if (Math.abs(mx - p.x) < 26 && Math.abs(my - p.y) < 18) add(mx * T, my * T, p.seen.includes(n) ? 60 : 150); }
    }
    room(R.truffle, 0.62);
    if (p.camp) room(R.camp, 0.85);
    for (let y = 0, i = 3; y < h; y++) {
      const wy = O + y * 4, a = wy < 0 ? Math.max(amb, 0.8) : amb;
      for (let x = 0; x < w; x++, i += 4) {
        let v = a;
        for (let k = 0; k < S.length; k++) { const q = S[k], dx = x - q[0], dy = (y - q[1]) * 1.1, r = q[2]; if (dx > r * 1.2 || dx < -r * 1.2 || dy > r * 1.2 || dy < -r * 1.2) continue; const n = 1.22 - Math.sqrt(dx * dx + dy * dy) / r; if (n > v) v = n; }
        d[i - 3] = 3; d[i - 2] = 5; d[i - 1] = 16;
        d[i] = v >= 1 ? 0 : 255 - Math.round(v * 10) * 25.5;
      }
    }
    this.dg.putImageData(this.shade, 0, 0);
    this.g.drawImage(this.dark, L, O, w * 4, h * 4);
  }

  // ---- crisp text, drawn at full screen resolution
  private words(game: Game, dt: number, L: number, O: number, prompt: string | null, goal: { x: number; y: number } | null) {
    const o = this.out, s = this.scale, size = Math.max(16 * (devicePixelRatio || 1), 9 * s), p = game.p;
    o.textAlign = 'center';
    o.lineJoin = 'round';
    const put = (text: string, x: number, y: number, c: string, k = 1) => {
      o.font = `${Math.round(size * k)}px ${FONT}`;
      o.lineWidth = size / 4; o.strokeStyle = '#070c18'; o.fillStyle = c;
      o.strokeText(text, x, y); o.fillText(text, x, y);
    };
    for (const q of this.pops) { q.t -= dt; q.y -= dt * 26; o.globalAlpha = Math.min(1, q.t * 2.5); put(q.text, (q.x - L) * s, (q.y - O) * s, q.c); }
    o.globalAlpha = 1;
    this.pops = this.pops.filter((q) => q.t > 0).slice(-7);
    if (prompt) put(prompt, (p.x * T - L) * s, (p.y * T - O - 76) * s, '#ffe98a', 1.1);
    const arrow = (x: number, y: number, c: string, label: string) => {
      const sx = (x * T - L) * s, sy = (y * T - O) * s, cw = this.canvas.width, ch = this.canvas.height, m = size * 2.4;
      if (sx > m && sx < cw - m && sy > m && sy < ch - m) return false;
      const px = (p.x * T - L) * s, py = (p.y * T - O - 30) * s, a = Math.atan2(sy - py, sx - px), r = Math.min(cw, ch) * 0.3, ax = px + Math.cos(a) * r, ay = py + Math.sin(a) * r;
      o.save(); o.translate(ax, ay); o.rotate(a); o.fillStyle = c; o.strokeStyle = '#070c18'; o.lineWidth = s * 2;
      o.beginPath(); o.moveTo(size * 0.7, 0); o.lineTo(-size * 0.35, -size * 0.5); o.lineTo(-size * 0.35, size * 0.5); o.closePath(); o.stroke(); o.fill(); o.restore();
      put(label, ax, ay + size * 1.25, c, 0.9);
      return true;
    };
    if (game.hint2) arrow(game.hint2.x, game.hint2.y, '#c8a0f4', 'Something hidden');
    if (goal && Math.hypot(goal.x - p.x, goal.y - p.y) > 9) arrow(goal.x, goal.y, '#ffd84a', `${Math.round(Math.hypot(goal.x - p.x, goal.y - p.y))} m`);
    if (game.scan) {
      const q = game.scan;
      if (game.world.get(Math.floor(q.x), Math.floor(q.y)) !== ORE + q.id) game.scan = null;
      else if (!arrow(q.x, q.y, '#8df0e0', ITEMS[q.id].name)) { o.strokeStyle = '#8df0e0'; o.lineWidth = s * 1.5; const r = (15 + Math.sin(this.tick / 8) * 3) * s; o.strokeRect((q.x * T - L) * s - r, (q.y * T - O) * s - r, r * 2, r * 2); put(ITEMS[q.id].name, (q.x * T - L) * s, (q.y * T - O - 26) * s, '#8df0e0'); }
    }
    if (p.look.d === 'explorer') {
      const X = Math.floor(p.x), Y = Math.floor(p.y), pod = ORE + POD;
      for (let y = Math.max(0, Y - 12); y < Y + 12; y++) for (let x = X - 18; x < X + 18; x++) if (game.world.get(x, y) === pod) { o.strokeStyle = '#e8843c'; o.lineWidth = s; const r = (18 + Math.sin(this.tick / 10) * 2) * s; o.strokeRect((x * T + 16 - L) * s - r, (y * T + 16 - O) * s - r, r * 2, r * 2); }
    }
  }
}

