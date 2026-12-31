// A simple scripted player. It uses the same buttons and shop as a person, and proves that the game can be finished.
import { CAMP_REPAIR, CRUSH, ID, SHIP_X, UPGRADES, WEAPONS, type WeaponId } from '../src/data.ts';
import { Game, idle, newProgress, type Ev } from '../src/sim.ts';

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
  private stuck = 0; private lastX = 0; private lastY = 0; private shake = 0;

  constructor(seed: number) {
    this.g = new Game(newProgress(seed));
    this.shaft = SHIP_X - 14;
  }
  /** Shortest open way from the machine to `goal`, in steps of one block. Null means the player would be trapped. */
  path(goal: (x: number, y: number) => boolean): [number, number][] | null {
    const w = this.g.world, X = Math.round(this.g.p.x), Y = Math.round(this.g.p.y), key = (x: number, y: number) => (y + 8) * 640 + x;
    const free = (x: number, y: number) => x > 0 && x < 640 && y > -7 && !w.solid(x - 1, y - 1) && !w.solid(x, y - 1) && !w.solid(x - 1, y - 2) && !w.solid(x, y - 2);
    const from = new Map<number, number>(), todo: [number, number][] = [];
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(X + dx, Y + dy)) { todo.push([X + dx, Y + dy]); from.set(key(X + dx, Y + dy), -1); break; }
    for (let n = 0; n < todo.length; n++) {
      const [x, y] = todo[n];
      if (goal(x, y)) {
        const out: [number, number][] = [];
        for (let k = key(x, y); k !== -1; k = from.get(k)!) out.push([k % 640, Math.floor(k / 640) - 8]);
        return out.reverse();
      }
      for (const [a, b] of [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]]) if (!from.has(key(a, b)) && free(a, b)) { from.set(key(a, b), key(x, y)); todo.push([a, b]); }
    }
    return null;
  }

  /** Follows the way home. */
  private wayHome(i: ReturnType<typeof idle>) {
    const p = this.g.p;
    if (!this.way.length || this.stuck > 45) {
      const c = this.g.world.rooms.camp, camp = p.camp && p.y > c.y - 40;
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

  note(text: string) { this.log.push({ minutes: +(this.frames / 3600).toFixed(1), trip: this.g.p.trips, text }); }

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
      if (this.mustLeave()) this.state = 'home';
      else if (p.y >= this.target) { this.state = 'side'; const c = g.world.rooms.camp; if (Math.abs(p.y - c.y - 5) < 1) this.dir = c.x + 6 > p.x ? 1 : -1; }
      if (Math.abs(p.x - this.shaft) > 1.2) { i.down = false; steer(this.shaft); }
    } else if (this.state === 'side') {
      if (this.dir > 0) i.right = true; else i.left = true;
      if (this.mustLeave() || Math.abs(p.x - this.shaft) > 45) this.state = 'home';
    } else if (this.state === 'home') {
      if (p.camp && g.near === 'camp') { g.lift(); this.state = 'shop'; } else if (p.y < 0.2) { steer(SHIP_X); if (g.docked) this.state = 'shop'; } else {
        this.wayHome(i);
        if (p.power <= 0) { this.note('called the rescue rope'); g.rescue(); this.state = 'shop'; }
      }
    }
    // shake spiders off, shoot what is close
    if (g.wrap) { this.shake++; i.left = this.shake % 16 < 8; i.right = !i.left; i.down = i.up = false; }
    if (g.foes.some((f) => !f.calm && Math.hypot(f.x - p.x, f.y - p.y) < 6)) i.fire = [true, true];
    if (p.lamp === g.foes.some((f) => f.kind === 'fish' && Math.hypot(f.x - p.x, f.y - p.y) < 13)) g.lampSwitch(); // fish only follow light
    if (p.oxygen < 40) g.breatheIce();
    g.step(i);
    this.frames++;
    this.stuck = Math.hypot(p.x - this.lastX, p.y - this.lastY) < 0.01 ? this.stuck + 1 : 0;
    this.lastX = p.x; this.lastY = p.y;
    if (this.stuck > 60 * 12) { this.note(`stuck at ${p.x.toFixed(1)}, ${p.y.toFixed(1)} while ${this.state}`); this.stuck = 0; this.stops++; if (this.state === 'home') g.rescue(); this.way = []; this.state = this.state === 'home' ? 'shop' : 'home'; }
  }

  private hear(e: Ev) {
    if (e.e === 'dead') { this.deaths.push(e.why); this.note(`lost a copy (${e.why})`); this.state = 'shop'; }
    if (e.e === 'dock') this.state = 'shop';
    if (e.e === 'end') this.note('reached the Crush');
    if (e.e === 'radio' && e.key === 'z1') this.note('Blue Shafts');
    if (e.e === 'radio' && e.key === 'z2') this.note('Brine Dark');
  }

  private mustLeave(): boolean {
    const g = this.g, p = g.p;
    const back = g.home, extra = (Math.abs(p.x - this.shaft) / 6) / g.maxOxygen;
    const air = g.has('oxygen') ? p.oxygen / g.maxOxygen : 1;
    return air < back.oxygen + extra + 0.08 || p.power / g.maxPower < back.power + 0.1 || (g.has('hull') && p.hull <= 1) || (g.usedSlots >= g.maxSlots && this.target < 1300);
  }

  private shop() {
    const g = this.g, p = g.p;
    if (!g.docked) g.goHome();
    g.unload();
    if (g.buildRebreather()) this.note('built the Rebreather');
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
    else this.target = Math.min(CRUSH - 1, p.record + 160);
    this.shaft = SHIP_X - 14 - (Math.floor(p.trips / 3) % 6) * 5;
    if (p.camp) {
      g.lift();
      this.shaft = Math.round(g.world.rooms.camp.x + 6) + (p.trips % 2 ? 11 : -11);
      this.target = Math.min(CRUSH - 1, Math.max(g.world.rooms.camp.y + 60, p.record + 160));
    }
  }
}
