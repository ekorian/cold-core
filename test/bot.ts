// A simple scripted player. It uses the same buttons and shop as a person, and proves that the game can be finished.
import { BOTTOM, CAMP_REPAIR, FISH, ID, QUARTERS, SHIP_X, UPGRADES, W, WALL, WEAPONS, type WeaponId } from '../src/data.ts';
import { Game, idle, newProgress, type Ev, type Input } from '../src/sim.ts';
import { isSoft, PLATE } from '../src/world.ts';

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
      const R = this.g.world.rooms, low = p.quarters && p.y > R.quarters.y - 250, deep = low || (p.words.length >= 3 && p.y > R.murmur.y - 60), c = low ? R.quarters : deep ? R.murmur : R.camp, camp = deep || (p.camp && p.y > c.y - 40);
      const w = this.path((x, y) => (camp ? x > c.x + 1 && x < c.x + c.w - 1 && y === c.y + c.h : y <= 0));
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
      if (Math.abs(p.x - this.shaft) < 0.4) this.state = 'down';
      else { steer(this.shaft); if (this.stuck > 90) i.up = true; }
    } else if (this.state === 'down') {
      i.down = true;
      if (g.ground && g.dig.cells.some(([x, y]) => g.world.get(x, y) === PLATE || (p.y > WALL + 9 && g.hardness(x, y) === 99)) && p.y < BOTTOM - 2 && !(p.y > WALL - 2 && p.y < WALL && !p.lining)) { this.shaft += 9; this.state = 'walk'; } // the metal floor of a room
      else if (this.mustLeave()) this.state = 'home';
      else if (p.y >= this.target) { this.state = 'side'; const c = g.world.rooms.camp; if (Math.abs(p.y - c.y - 5) < 1) this.dir = c.x + 6 > p.x ? 1 : -1; }
      if (Math.abs(p.x - this.shaft) > 1.2) { i.down = false; steer(this.shaft); }
    } else if (this.state === 'side') {
      if (this.dir > 0) i.right = true; else i.left = true;
      if (this.mustLeave() || Math.abs(p.x - this.shaft) > 45) this.state = 'home';
    } else if (this.state === 'home') {
      if ((p.camp && g.near === 'camp') || (g.near === 'murmur' && p.words.length >= 5) || (g.near === 'quarters' && p.quarters)) { g.lift('ship'); this.state = 'shop'; } else if (g.near === 'murmur') { // rest here and carry on
        this.dir = -this.dir;
        this.shaft = Math.round(p.x) + 13 * this.dir;
        this.target = p.lining && p.parts.drill >= 4 ? BOTTOM - 1 : p.said.includes('deck') ? 1980 : Math.min(WALL - 1, Math.max(p.record, 1800) + 60);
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
    if (g.fight) this.fishing(i);
    if (p.quarters !== true && g.world.inRoom(p.x, p.y - 0.5) === 'quarters' && g.repairQuarters()) this.note('repaired Deck 9');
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
    return air < back.oxygen + extra + 0.08 || p.power / g.maxPower < back.power + 0.1 || (g.has('hull') && p.hull <= 1) || (g.usedSlots >= g.maxSlots && this.target < 1300) || (g.usedSlots >= g.maxSlots && p.y > 1450 && this.target < BOTTOM - 1) || g.p.rad > 1.5;
  }

  private shop() {
    const g = this.g, p = g.p;
    if (!g.docked) g.goHome();
    g.unload();
    if (g.buildRebreather()) this.note('built the Rebreather');
    if (p.said.includes('crush') && g.buildRibs()) this.note('built the Ribbed hull');
    if (p.said.includes('deck') && g.buildLining()) this.note('built the Lead lining');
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
      this.target = BOTTOM - 1;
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
