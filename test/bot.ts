// A simple scripted player. It uses the same buttons and shop as a person, and proves that the game can be finished.
import { TRACKS, BOTTOM, SKY, STACKS, CAMP_REPAIR, FISH, FURNACE, ID, QUARTERS, SHIP_X, UPGRADES, W, WALL, WEAPONS, type WeaponId } from '../src/data.ts';
import { Game, idle, newProgress, type Ev, type Input } from '../src/sim.ts';
import { isSoft, LAVA, PLATE } from '../src/world.ts';

export interface Log { minutes: number; trip: number; text: string }

export class Bot {
  g: Game;
  log: Log[] = [];
  deaths: string[] = [];
  frames = 0;
  shaft: number;
  state: 'shop' | 'walk' | 'down' | 'side' | 'home' = 'shop';
  dir = 1;
  target = 60;
  trapped = 0; stops = 0;
  private way: [number, number][] = [];
  private goalX: number | null = null; private homing = false;
  private hereX = 0; private hereY = 0; private sink = 0; private loiter = 0;
  private oldX = 0; private oldY = 0;
  private stuck = 0; private lastX = 0; private lastY = 0; private shake = 0;

  constructor(seed: number) {
    this.g = new Game(newProgress(seed));
    this.shaft = SHIP_X - 14;
  }
  /** Shortest open way from the machine to `goal`, in steps of one block. Null means the player would be trapped. */
  path(goal: (x: number, y: number) => boolean): [number, number][] | null {
    const w = this.g.world, X = Math.round(this.g.p.x), Y = Math.round(this.g.p.y), key = (x: number, y: number) => (y + 8) * W + x;
    const open = (x: number, y: number) => !w.solid(x, y) || isSoft(w.get(x, y));
    const free = (x: number, y: number) => x > 0 && x < W && y > -7 && open(x - 1, y - 1) && open(x, y - 1) && open(x - 1, y - 2) && open(x, y - 2);
    const from = new Map<number, number>(), todo: [number, number][] = [];
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(X + dx, Y + dy)) { todo.push([X + dx, Y + dy]); from.set(key(X + dx, Y + dy), -1); break; }
    for (let n = 0; n < todo.length; n++) {
      const [x, y] = todo[n];
      if (goal(x, y)) {
        const out: [number, number][] = [];
        for (let k = key(x, y); k !== -1; k = from.get(k)!) out.push([k % W, Math.floor(k / W) - 8]);
        return out.reverse();
      }
      for (const [a, b] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]]) if (!from.has(key(a, b)) && free(a, b)) { from.set(key(a, b), key(x, y)); todo.push([a, b]); }
    }
    return null;
  }

  /** Follows the way home. */
  private wayHome(i: ReturnType<typeof idle>) {
    const p = this.g.p;
    if (this.frames % 240 === 0) { if (Math.hypot(p.x - this.oldX, p.y - this.oldY) < 1) this.way = []; this.oldX = p.x; this.oldY = p.y; }
    if (!this.way.length || this.stuck > 45) {
      const R = this.g.world.rooms, sky = p.said.includes('tree') && p.y > SKY + 40, hell = p.reactor && p.y > R.reactor.y - 450, low = sky || hell || (p.quarters && p.y > R.quarters.y - 250), deep = low || (p.words.length >= 3 && p.y > R.murmur.y - 60), c = sky ? R.tree : hell ? R.reactor : low ? R.quarters : deep ? R.murmur : R.camp, camp = deep || (p.camp && p.y > c.y - 40);
      const glassy = !sky && p.ticket && p.said.includes('lineC') && p.y > TRACKS[2] - 160, line = glassy || (p.ticket && p.said.includes('lineB') && !hell && p.y > TRACKS[1] - 20);
      const w = (this.path((x, y) => (line ? y === TRACKS[glassy ? 2 : 1] : camp ? x > c.x + 1 && x < c.x + c.w - 1 && y === c.y + c.h : y <= 0))) ?? this.path((_, y) => y <= 0);
      if (!w) { this.trapped++; this.note(`trapped at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}`); this.g.rescue(); this.state = 'shop'; return; }
      this.way = w;
      this.stuck = 0;
    }
    while (this.way.length > 1 && Math.abs(this.way[0][0] - p.x) < 0.3 && Math.abs(this.way[0][1] - p.y) < 0.7) this.way.shift();
    // look ahead along a straight line
    let [tx, ty] = this.way[0];
    for (const [x, y] of this.way.slice(0, 12)) { if (x !== tx) break; ty = y; }
    if (Math.abs(tx - p.x) > 0.12) { if (tx > p.x) i.right = true; else i.left = true; }
    if (ty < p.y - 0.25 || (this.way.length > 1 && this.way[1][0] !== tx && ty <= p.y + 0.1 && this.g.vy > 0.5)) i.up = true;
    if (Math.abs(tx - p.x) > 1.5 && Math.hypot(tx - p.x, ty - p.y) > 3) this.way = [];
  }

  note(text: string) { this.log.push({ minutes: +(this.frames / 3600).toFixed(1), trip: this.g.p.trips, text: `${text} (${Math.round(this.g.p.y)} m)` }); }

  run(minutes: number, done: (g: Game) => boolean): boolean {
    while (this.frames < minutes * 3600) {
      this.frame();
      if (done(this.g)) return true;
    }
    return false;
  }

  private frame() {
    const g = this.g, p = g.p, i = idle();
    for (const e of g.events.splice(0)) this.hear(e);
    if (this.state === 'shop') { this.state = 'walk'; this.way = []; this.shop(); }
    const steer = (x: number) => { if (p.x < x - 0.12) i.right = true; else if (p.x > x + 0.12) i.left = true; };
    if (this.state === 'walk') {
      if (p.y > FURNACE && (this.lavaAhead() || this.lavaBelow())) i.up = true;
      if (Math.abs(p.x - this.shaft) < 0.4) this.state = 'down';
      else { steer(this.shaft); if (this.stuck > 90) i.up = true; }
    } else if (this.state === 'down') {
      i.down = true;
      if (p.y > FURNACE - 12 && this.lavaBelow()) { // step aside, on a floor if there is one
        if (g.ground) { this.shaft = this.dryColumn(p.x, p.y, p.y + 30, 22); this.state = 'walk'; } else i.down = false;
        if (!g.ground && g.vy > 4) i.up = true;
      }
      if (g.ground && g.dig.cells.some(([x, y]) => g.world.get(x, y) === PLATE || (p.y > WALL + 9 && g.hardness(x, y) === 99 && p.y < STACKS - 36)) && p.y < BOTTOM - 2 && !(p.y > SKY - 2 && p.y < SKY && !p.heated) && !(p.y > STACKS - 2 && p.y < STACKS && !p.tungsten) && !(p.y > WALL - 2 && p.y < WALL && !p.lining) && !(p.y > FURNACE - 2 && p.y < FURNACE && !p.boron) && !(p.y >= this.target - 1 && g.world.inRoom(p.x, p.y - 0.5))) { this.shaft += 9; this.state = 'walk'; } // the metal floor of a room
      else if (this.mustLeave()) this.state = 'home';
      else if (p.y >= this.target) { this.state = 'side'; const c = g.world.rooms.camp; if (Math.abs(p.y - c.y - 5) < 1) this.dir = c.x + 6 > p.x ? 1 : -1; if (this.goalX !== null && p.y > FURNACE) this.dir = this.goalX > p.x ? 1 : -1; }
      if (Math.abs(p.x - this.shaft) > 1.2) { i.down = false; steer(this.shaft); }
    } else if (this.state === 'side') {
      if (this.goalX !== null && p.y > FURNACE && p.y > this.target + 0.5) i.up = true; // back up to the level of the room
      if (p.y > FURNACE && (this.lavaAhead(this.dir) || this.lavaBelow())) i.up = true;
      if (this.dir > 0) i.right = true; else i.left = true;
      if (this.mustLeave() || Math.abs(p.x - this.shaft) > (p.y > FURNACE ? 70 : 45)) this.state = 'home';
    } else if (this.state === 'home') {
      if (p.ticket && (Math.abs(p.y - TRACKS[2]) < 0.6 || (Math.abs(p.y - TRACKS[1]) < 0.6 && !p.reactor))) { this.way = []; if (g.near === 'train') { g.ride('ship'); this.state = 'shop'; } } else if ((p.camp && g.near === 'camp') || (g.near === 'murmur' && p.words.length >= 5) || (g.near === 'quarters' && p.quarters) || (g.near === 'reactor' && p.reactor) || (g.near === 'tree' && p.said.includes('tree'))) { g.lift('ship'); this.state = 'shop'; } else if (g.near === 'murmur') { // rest here and carry on
        this.dir = -this.dir;
        this.shaft = Math.round(p.x) + 13 * this.dir;
        this.target = p.lining && p.parts.drill >= 4 ? FURNACE - 1 : p.said.includes('deck') ? 1980 : Math.min(WALL - 1, Math.max(p.record, 1800) + 60);
        this.way = [];
        this.state = 'walk';
      } else if (p.y < 0.2) { steer(SHIP_X); if (g.docked) this.state = 'shop'; } else {
        if (!g.fight) this.wayHome(i);
        if (p.power <= 0) { this.note('called the rescue rope'); g.rescue(); this.state = 'shop'; }
      }
    }
    // floating over a vent or bouncing on a mushroom gets nowhere: hold down for a moment, then turn back
    if (this.frames % 420 === 0) { if (Math.hypot(p.x - this.hereX, p.y - this.hereY) < 5 && p.y > 2) { this.sink = 90; this.way = []; if (this.state === 'side' && ++this.loiter > 1) { this.state = 'home'; this.loiter = 0; } } else this.loiter = 0; this.hereX = p.x; this.hereY = p.y; }
    if (this.sink > 0) { this.sink--; if (p.y > 1400) { i.up = false; i.down = true; } }
    if (p.y > FURNACE && g.world.get(Math.floor(p.x), Math.floor(p.y - 0.1)) === LAVA) this.sizzle = 60;
    if (this.sizzle > 0) { this.sizzle--; Object.assign(i, idle()); this.way = []; if (this.sizzle === 1 && this.state === 'down') { this.shaft = this.dryColumn(p.x, p.y, p.y + 30, 16); this.state = 'walk'; } }
    if (g.fight) { if (g.foes.some((f) => f.kind === 'arch')) this.duel(i); else if (g.foes.some((f) => f.kind === 'one')) this.mirror(i); else this.fishing(i); }
    if (p.quarters !== true && g.world.inRoom(p.x, p.y - 0.5) === 'quarters' && g.repairQuarters()) this.note('repaired Deck 9');
    if (g.near === 'reactor' && !p.reactor && g.startReactor()) this.note('started the Quiet Reactor');
    if (g.near === 'tree' && !p.said.includes('tree')) { p.said.push('tree'); g.unlock('island'); this.note('found the old tree'); }
    if (p.one === 'new' && !g.fight && g.near !== 'one' && g.world.inRoom(p.x, p.y - 0.5) === 'one') { const f = g.foes.find((q) => q.kind === 'one'); if (f) { Object.assign(i, idle()); if (f.x > p.x) i.right = true; else i.left = true; } }
    if (g.near === 'one' && p.one === 'new') { if (p.hull > 5 && p.power > 300) g.startFight(); else this.state = 'home'; }
    if (g.near === 'chair' && g.p.y > BOTTOM - 0.5 && g.canEnd('last')) { g.end('last'); this.note('sat down in the chair'); }
    if (g.near === 'arch' && !p.arch) { if (p.parts.hull >= 3 && p.hull > 5 && p.power > 330) g.startFight(); else if (this.state !== 'home') this.state = 'home'; }
    if (g.near === 'murmur') for (const k of Object.keys(p.cargo)) if (g.teach(+k)) this.note(`Murmur learned word ${p.words.length}`);
    // shake spiders off, shoot what is close
    if (g.wrap) { this.shake++; i.left = this.shake % 16 < 8; i.right = !i.left; i.down = i.up = false; }
    else if (!g.fight && g.foes.some((f) => !f.calm && f.kind !== 'fish' && Math.hypot(f.x - p.x, f.y - p.y) < 6)) i.fire = [this.frames % 90 < 45, this.frames % 90 >= 45];
    if (!g.fight && p.lamp === g.foes.some((f) => f.kind === 'fish' && Math.hypot(f.x - p.x, f.y - p.y) < 13)) g.lampSwitch(); // fish only follow light
    if (p.oxygen < 40) g.breatheIce();
    g.step(i);
    this.frames++;
    this.stuck = Math.hypot(p.x - this.lastX, p.y - this.lastY) < 0.01 ? this.stuck + 1 : 0;
    this.lastX = p.x; this.lastY = p.y;
    if (this.stuck > 60 * 12) { this.note(`stuck at ${p.x.toFixed(1)}, ${p.y.toFixed(1)} while ${this.state}`); this.stuck = 0; this.stops++; if (this.state === 'home') g.rescue(); this.way = []; this.state = this.state === 'home' ? 'shop' : 'home'; }
  }

  private sizzle = 0;
  /** The column near x with the least lava on the way down, the way a careful player picks a spot. */
  private dryColumn(x: number, y0: number, y1: number, spread: number): number {
    const w = this.g.world;
    let best = x, bad = 1e9;
    for (let c = Math.round(x) - spread; c <= x + spread; c += 2) {
      let n = Math.abs(c - x) * 0.02 + ((this.g.p.trips * 7 + c) % 5) * 0.1;
      for (let y = Math.max(FURNACE, Math.floor(y0)); y < y1; y++) for (const k of [-3, -1, 0, 2]) if (w.get(c + k, y) === LAVA) n++;
      if (n < bad) { bad = n; best = c; }
    }
    return best;
  }
  private lavaAhead(s = Math.sign(this.shaft - this.g.p.x)): boolean {
    const g = this.g, y = Math.floor(g.p.y);
    for (let d = 1; d < 5; d++) for (let k = 0; k < 3; k++) if (g.world.get(Math.floor(g.p.x + s * d), y + k) === LAVA) return true;
    return false;
  }
  private lavaBelow(): boolean {
    const g = this.g, w = g.world, x = Math.round(g.p.x), y = Math.floor(g.p.y);
    for (let d = 0; d < 9; d++) for (let k = -2; k < 2; k++) { if (w.get(x + k, y + d) === LAVA) return true; }
    return false;
  }

  /** Copy 1: keep a distance, fly over a charge, step aside from a jump. */
  private over = 0;
  mirror(i: Input) {
    const g = this.g, p = g.p, f = g.foes.find((q) => q.kind === 'one')!, r = g.world.rooms.one, dx = f.x - p.x;
    Object.assign(i, idle());
    const bolt = g.bolts.find((b) => Math.hypot(b.x - p.x, b.y - p.y + 1) < 3.5);
    if ((f.mode === 'charge' && Math.abs(dx) < 12) || bolt) i.up = p.y > r.y + 7;
    const away = f.mode === 'leap' || Math.abs(dx) < 6, want = away ? -Math.sign(dx || 1) : Math.abs(dx) > 11 ? Math.sign(dx) : 0;
    if (this.over && Math.abs(p.x - (r.x + r.w / 2)) < 10) this.over = 0;
    if ((want < 0 && p.x < r.x + 4) || (want > 0 && p.x > r.x + r.w - 4)) this.over = -want; // cornered: fly over them to the middle
    if (this.over) { i.up = p.y > r.y + 6; if (this.over > 0) i.right = true; else i.left = true; } else if (want < 0) i.left = true; else if (want > 0) i.right = true;
    i.fire = [true, true];
    i.aim = { x: f.x, y: f.y - 0.9 };
  }

  /** Drive into the glowing rod, then keep moving and shoot. */
  duel(i: Input) {
    const g = this.g, p = g.p, f = g.foes.find((q) => q.kind === 'arch')!, r = g.world.rooms.arch;
    Object.assign(i, idle());
    const go = (x: number, y: number) => {
      if (p.x < x - 0.4) i.right = true; else if (p.x > x + 0.4) i.left = true;
      if (y < p.y - 0.6 || (y < r.y + 10 && p.y > y - 1.2 && Math.abs(p.x - x) > 2.4)) i.up = true;
    };
    if (g.shielded) {
      const q = g.rods()[f.home], up = q.y < r.y + 10;
      if (up && p.y > q.y + 0.2) { // around the edge of the balcony
        if (p.x > r.x + 12.3) i.left = true; else if (p.x < r.x + 11.3) i.right = true;
        if (p.x < r.x + 12.8) i.up = true;
      } else go(q.x, q.y);
      if (up && p.y <= q.y + 0.2 && p.y > q.y - 1 && Math.abs(p.x - q.x) > 1.6) i.up = true;
    } else {
      const near = g.bolts.filter((b) => Math.hypot(b.x - p.x, b.y - p.y + 1) < 4)[0];
      if (near) { if (near.x > p.x) i.left = true; else i.right = true; i.up = near.y > p.y - 1; } else go(Math.max(r.x + 4, Math.min(r.x + r.w - 4, f.x + (p.x < f.x ? -7 : 7))), r.y + r.h);
      i.fire = [true, true];
    }
    i.aim = { x: f.x, y: f.y - 1.4 };
  }

  /** Stand on the shore, lamp on. Step aside when the fish jumps, shoot while it is stuck. */
  private fishing(i: Input) {
    const g = this.g, p = g.p, r = p.lake!, f = g.foes.find((q) => q.kind === 'oldfish');
    if (!f) return;
    Object.assign(i, idle());
    if (!p.lamp) g.lampSwitch();
    const a = r.x + 1.6, b = r.x + 5.4, spot = f.mode === 'jump' ? (f.x + f.vx * 0.5 < r.x + 3.5 ? b : a) : f.mode === 'aim' ? b : p.x < r.x + 3.5 ? a : b;
    if (p.x < spot - 0.3) i.right = true; else if (p.x > spot + 0.3) i.left = true;
    if (p.y > r.y + 5.1 || (f.mode === 'jump' && Math.abs(f.x - p.x) < 3.4)) i.up = true;
    if (f.mode === 'stuck') i.fire = [true, true];
  }

  private hear(e: Ev) {
    if (e.e === 'dead') { this.deaths.push(e.why); this.note(`lost a copy (${e.why})`); this.state = 'shop'; }
    if (e.e === 'dock') this.state = 'shop';
    if (e.e === 'end') this.note('reached the painted wall');
    if (e.e === 'boss') this.note(`${e.kind} ${e.what}`);
    if (e.e === 'radio' && e.key === 'z3') this.note('the Bloom');
    if (e.e === 'radio' && e.key === 'z1') this.note('Blue Shafts');
    if (e.e === 'radio' && e.key === 'z2') this.note('Brine Dark');
  }

  private mustLeave(): boolean {
    const g = this.g, p = g.p;
    const back = g.home, extra = (Math.abs(p.x - this.shaft) / 6) / g.maxOxygen;
    const air = g.has('oxygen') ? p.oxygen / g.maxOxygen : 1;
    return air < back.oxygen + extra + 0.08 || p.power / g.maxPower < back.power + 0.1 || (g.has('hull') && p.hull <= 1) || (g.usedSlots >= g.maxSlots && this.target < 1300) || (g.usedSlots >= g.maxSlots && p.y > 1450 && this.target < STACKS - 5) || g.p.rad > 1.5 || (g.usedSlots >= g.maxSlots && p.y > FURNACE && !p.reactor);
  }

  private shop() {
    const g = this.g, p = g.p;
    if (!g.docked) g.goHome();
    g.unload();
    if (g.buildRebreather()) this.note('built the Rebreather');
    if (p.said.includes('crush') && g.buildRibs()) this.note('built the Ribbed hull');
    if (p.said.includes('deck') && g.buildLining()) this.note('built the Lead lining');
    if (p.said.includes('frost') && g.buildHeated()) this.note('built the Heated hull');
    if (p.said.includes('glass') && g.buildTungsten()) this.note('built the Tungsten shell');
    if (p.said.includes('bell') && g.buildBoron()) this.note('built the Boron hull');
    if (p.rebreather && !p.camp && p.parts.drill >= 2 && g.need(CAMP_REPAIR)) {
      // drive the repair parts down to Camp Tallow
      g.sellAll();
      for (const [n, k] of CAMP_REPAIR) g.loadUp(ID[n], k);
      this.shaft = g.world.rooms.camp.x + 6 + [0, 9, -9, 12, -12][p.trips % 5];
      if (Math.abs(this.shaft - SHIP_X) < 11) this.shaft = g.world.rooms.camp.x < SHIP_X ? SHIP_X - 12 : SHIP_X + 12; // not through the landing pad
      this.target = g.world.rooms.camp.y + 5;
      return;
    }
    g.sellAll();
    for (;;) {
      const u = UPGRADES.filter((q) => g.canBuy(q)).sort((a, b) => a.price - b.price)[0];
      const w = (Object.keys(WEAPONS) as WeaponId[]).find((k) => !p.owned.includes(k) && g.reached(WEAPONS[k].zone) && p.credits >= WEAPONS[k].price);
      if (u && g.buy(u)) this.note(`bought ${u.part} ${u.level}`); else if (w && g.buyWeapon(w)) this.note(`bought ${w}`); else break;
    }
    const best = p.owned.filter((k) => k !== 'magnet').sort((a, b) => WEAPONS[b].dmg - WEAPONS[a].dmg);
    if (best.length > 1) { g.fit(best[0], 0); g.fit(best[1], 1); }
    this.dir = -this.dir;
    if (p.parts.oxygen < 2) this.target = 60 + p.trips * 14;
    else if (p.parts.battery < 2 || p.parts.drill < 2 || !p.rebreather) this.target = Math.min(560, 200 + p.trips * 16);
    else if (!p.camp) this.target = 560;
    else this.target = Math.min(WALL - 1, p.record + 160);
    this.shaft = SHIP_X - 14 - (Math.floor(p.trips / 3) % 6) * 5;
    if (p.quarters || (p.lining && p.parts.drill >= 4 && p.words.length >= 5)) {
      const r = g.world.rooms.quarters, there = p.quarters;
      for (const [n, k] of QUARTERS) if (!there) g.loadUp(ID[n], k);
      g.lift(there ? 'quarters' : 'murmur');
      const from = there ? r : g.world.rooms.murmur;
      this.shaft = Math.round(from.x + from.w / 2) + (p.trips % 2 ? 13 : -13) + (Math.floor(p.trips / 2) % 3) * 4;
      this.target = p.boron && p.parts.drill >= 5 ? (p.tungsten && p.parts.drill >= 6 ? (p.heated ? BOTTOM - 0.5 : SKY - 1) : STACKS - 1) : p.said.includes('bell') ? 2560 + ((p.trips * 90) % 400) : FURNACE - 1;
      const q = g.world.rooms;
      if (!there && QUARTERS.every(([n, k]) => (p.cargo[ID[n]] ?? 0) >= k)) { this.shaft = r.x + 6; this.target = r.y + r.h; return; }
      if (p.said.includes('bell') && !p.boron && (p.store[ID['Radium salt']] ?? 0) < 3) { g.lift('murmur'); this.shaft = q.murmur.x + 7 + (p.trips % 2 ? 1 : -1) * (13 + ((p.trips * 3) % 24)); this.target = WALL + 7; return; } // green salt in the hot layer
      if (p.boron && p.parts.drill >= 5) {
        const rods = (p.store[ID['Control rod']] ?? 0) + (p.cargo[ID['Control rod']] ?? 0);
        this.homing = false;
        if (p.reactor) { this.homing = true; if (p.said.includes('tree')) g.lift('tree'); else if (p.said.includes('lineC') && p.ticket && p.tungsten && (p.heated || !p.said.includes('frost'))) g.ride('lineC'); else g.lift('reactor'); this.shaft = Math.round(p.arch ? q.arch.x - 6 : q.arch.x + 9); if (!p.arch) this.target = p.parts.hull < 3 ? 3820 : q.arch.y + q.arch.h; } else if (rods >= 4) { this.homing = true; g.loadUp(ID['Control rod'], 4); this.shaft = q.reactor.x + 12; this.target = q.reactor.y + q.reactor.h; } else this.target = 3480 + ((p.trips * 37) % 200);
        if (!p.reactor && p.said.includes('lineB') && (p.ticket || g.buyTicket())) g.ride('lineB');
        const aim = this.target > 3780 ? this.shaft : p.reactor ? this.shaft : this.shaft, y = g.p.y;
        this.goalX = this.target > STACKS - 5 || !this.homing || this.target === 3820 ? null : aim;
        if (p.arch && p.said.includes('glass') && (!p.tungsten || (p.said.includes('frost') && !p.heated))) { this.target = 3760 + ((p.trips * 13) % 90); this.goalX = null; } // gather tungsten and cobalt first
        if (p.said.includes('tree') || (p.heated && g.p.y > STACKS)) { this.goalX = null; this.shaft = SHIP_X - 5; return; }
        this.shaft = this.dryColumn(aim, y, this.target, p.reactor ? (p.arch ? 26 : 8) : 44);
      }
    } else if (p.words.length >= 5) {
      g.lift('murmur');
      this.shaft = Math.round(g.world.rooms.murmur.x + 7) + (p.trips % 2 ? 13 : -13);
      this.target = p.said.includes('deck') ? 1900 + ((p.trips * 70) % 280) : WALL - 1;
    } else if (p.camp) {
      if (p.ribs && p.parts.drill >= 3) for (const k of Object.keys(p.store)) if (!p.words.includes(+k)) g.loadUp(+k, 1); // things for Murmur to name
      g.lift('camp');
      this.shaft = Math.round(g.world.rooms.camp.x + 6) + (p.trips % 2 ? 11 : -11);
      this.target = Math.min(WALL - 1, Math.max(g.world.rooms.camp.y + 60, p.record + 160));
      if (p.parts.drill < 3 || p.owned.length < 2 || p.parts.hull < 2) this.target = Math.min(this.target, FISH - 12);
      else if (p.lake && !p.fish) { this.shaft = p.lake.x + 4; this.target = p.lake.y + 5; } else if (p.fish && !p.ribs) this.target = 1395;
      else if (p.fish) { const m = g.world.rooms.murmur; this.shaft = m.x + 7; this.target = m.y + m.h; }
    }
  }
}
