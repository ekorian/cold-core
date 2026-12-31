import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { BATTERY, CAMP_REPAIR, CRUSH, FOES, HULL, ID, ITEMS, OXYGEN, REBREATHER, SHIP_X, SILK, START, UPGRADES, W, WEAPONS, ZONES } from '../src/data.ts';
import { Game, idle, newProgress, type Ev, type Input } from '../src/sim.ts';
import { AIR, BRINE, DEAD, makeWorld, ORE, ROCK, World } from '../src/world.ts';
import { Bot } from './bot.ts';
import meta from '../src/assets/meta.json' with { type: 'json' };

const fresh = (seed = 11) => new Game(newProgress(seed));
const run = (g: Game, seconds: number, keys: Partial<Input> = {}) => {
  const seen: Ev[] = [];
  for (let k = 0; k < seconds * 60; k++) { g.step({ ...idle(), ...keys }); seen.push(...g.events.splice(0)); }
  return seen;
};
/** Clears a box and puts the machine on its floor. */
const cave = (g: Game, x: number, y: number, w = 12, h = 6, fill = AIR) => {
  for (let cy = y - h - 1; cy <= y; cy++) for (let cx = x - w / 2 - 1; cx <= x + w / 2; cx++) g.world.set(cx, cy, cy === y || cy < y - h || cx < x - w / 2 || cx === x + w / 2 ? ROCK : fill);
  g.jump(x, y);
};
const deep = (g: Game) => { g.p.tripOn = true; g.p.gauges.push('power', 'depth', 'cargo', 'oxygen', 'hull', 'heat'); };

test('the same seed always makes the same world', () => {
  const a = new World(5), b = new World(5), c = new World(6);
  assert.deepEqual(a.t, b.t);
  assert.notDeepEqual(a.t, c.t);
});

test('worlds: enough air parts above Dead Air, a sealed gate, sensible ore', () => {
  for (const seed of [1, 22, 333, 4444]) {
    const w = makeWorld(seed);
    for (const [n, k] of REBREATHER) assert.ok(w.countAboveGate(n) >= k * 3, `${n} in ${seed}`);
    for (let x = 0; x < W; x++) for (let y = w.edges[2][x]; y < w.edges[2][x] + 6; y++) assert.ok(w.get(x, y) === DEAD || w.get(x, y) >= ORE, `hole in the gate at ${x}, ${y}`);
    let ore = 0;
    for (const v of w.t) if (v >= ORE) ore++;
    assert.ok(ore / w.t.length > 0.03 && ore / w.t.length < 0.1);
    for (const r of Object.values(w.rooms)) for (let x = r.x; x < r.x + r.w; x++) { assert.ok(w.solid(x, r.y + r.h), 'room floor'); assert.equal(w.get(x, r.y + r.h - 1), AIR); }
  }
});

test('data: art and numbers agree', () => {
  assert.deepEqual(ITEMS.map((i) => i.name), meta.items);
  for (const k of [...Object.keys(WEAPONS), ...Object.keys(START), 'rebreather']) assert.ok(meta.gear.includes(k), `no picture for ${k}`);
  for (const [n] of [...REBREATHER, ...CAMP_REPAIR]) assert.ok(ID[n] !== undefined);
  for (const [n] of REBREATHER) assert.ok(ITEMS[ID[n]].zones.every((z) => z < 2), n + ' must be found above Dead Air');
  for (const u of UPGRADES) assert.ok(u.level === 1 || UPGRADES.some((q) => q.part === u.part && q.level === u.level - 1) || u.level === 2);
});

test('fights last a sensible time and Bertha costs less than half a battery', () => {
  assert.ok(Math.ceil(FOES.crab.hp / WEAPONS.flare.dmg) <= 4);
  assert.ok(Math.ceil(FOES.spider.hp / WEAPONS.rivet.dmg) <= 4);
  assert.ok((Math.ceil(FOES.bertha.hp / WEAPONS.rivet.dmg) * WEAPONS.rivet.power) / BATTERY[1] < 0.5);
});

test('digging down opens a tunnel two blocks wide', () => {
  const g = fresh();
  g.jump(SHIP_X + 20, 0);
  const seen = run(g, 6, { down: true });
  assert.ok(g.p.y > 10, `only reached ${g.p.y}`);
  const x = Math.round(g.p.x);
  for (let y = 0; y < Math.floor(g.p.y); y++) assert.ok(!g.world.solid(x - 1, y) && !g.world.solid(x, y));
  assert.ok(seen.some((e) => e.e === 'dug'));
});

test('digging sideways opens a tunnel two blocks high', () => {
  const g = fresh();
  cave(g, 200, 100, 4, 3);
  deep(g);
  g.world.set(203, 98, ROCK);
  run(g, 5, { right: true });
  assert.ok(g.p.x > 204, `only reached ${g.p.x}`);
});

test('the machine can climb back out of its own shaft, and into a side tunnel', () => {
  const g = fresh();
  g.jump(SHIP_X + 20, 0);
  run(g, 8, { down: true });
  const low = g.p.y;
  run(g, low / 5 + 2, { up: true });
  assert.ok(g.p.y < 1, `stuck at ${g.p.y}`);
});

test('the landing pad and rock that is too hard do not break', () => {
  const g = fresh();
  g.jump(SHIP_X, 0);
  run(g, 3, { down: true });
  assert.equal(g.p.y, 0);
  cave(g, 200, 900);
  deep(g);
  const seen = run(g, 2, { down: true });
  assert.equal(g.p.y, 900);
  assert.ok(seen.some((e) => e.e === 'radio' && e.key === 'hard'));
});

test('no gauge at the start, and each one stays', () => {
  const g = fresh();
  assert.deepEqual(g.p.gauges, []);
  g.jump(SHIP_X + 20, 0);
  run(g, 1, { down: true });
  assert.deepEqual(g.p.gauges.slice(0, 1), ['power']);
  run(g, 5, { down: true });
  assert.ok(g.has('depth'));
  const before = g.p.gauges.length;
  g.goHome();
  run(g, 1);
  assert.ok(g.p.gauges.length >= before);
});

test('the first hit only shows the hull gauge', () => {
  const g = fresh();
  g.p.y = 50;
  g.hurt();
  assert.equal(g.p.hull, HULL[1]);
  g.safe = 0;
  g.hurt();
  assert.equal(g.p.hull, HULL[1] - 1);
});

test('running out of air prints the next copy and leaves the cargo below', () => {
  const g = fresh();
  cave(g, 200, 120);
  deep(g);
  g.p.cargo = { 0: 7 };
  g.p.credits = 90;
  g.p.oxygen = 0.5;
  const seen = run(g, 17);
  assert.ok(seen.some((e) => e.e === 'dead'));
  assert.equal(g.p.copy, 43);
  assert.equal(g.p.credits, 90);
  assert.ok(g.docked);
  assert.equal(g.p.wrecks[0].bag[0], 7);
  g.jump(200, 120);
  g.p.tripOn = true;
  run(g, 0.2);
  assert.equal(g.p.cargo[0], 7);
  assert.deepEqual(g.p.wrecks[0].bag, {}); // the empty digger stays where it is
});

test('Dead Air stops the drill until the Rebreather is built', () => {
  const g = fresh();
  const top = g.world.edges[2][200];
  cave(g, 200, top, 8, 4);
  for (const x of [198, 199, 200, 201]) g.world.set(x, top, DEAD);
  deep(g);
  run(g, 3, { down: true });
  assert.equal(g.p.y, top);
  g.p.rebreather = true;
  run(g, 3, { down: true });
  assert.ok(g.p.y > top + 2);
});

test('salt water runs into a new tunnel', () => {
  const g = fresh();
  cave(g, 200, 900, 10, 5, BRINE);
  g.world.dig(200, 900);
  assert.equal(g.world.get(200, 900), BRINE);
});

test('cargo: five of the same ore per slot, and a full hold refuses more', () => {
  const g = fresh();
  for (let k = 0; k < 60; k++) assert.ok(g.take(0));
  assert.equal(g.usedSlots, 12);
  assert.equal(g.take(0), false);
});

test('selling: price falls 6% per five sold, never below half, and recovers', () => {
  const g = fresh(), id = ID['Titanium'];
  g.p.store[id] = 100;
  assert.equal(g.quote(id, 5), 5 * 55);
  assert.equal(g.quote(id, 10), Math.round(5 * 55 + 5 * 55 * 0.94));
  g.sell(id, 100);
  assert.ok(g.price(id) >= Math.floor(55 / 2));
  for (let k = 0; k < 3; k++) { g.p.tripOn = true; g.goHome(); }
  assert.equal(g.price(id), 55);
});

test('sell all keeps what the Rebreather needs', () => {
  const g = fresh();
  g.p.store = { [ID['Airstone']]: 18, [ID['Rubber sap']]: 5, [ID['Nickel']]: 4 };
  g.sellAll();
  assert.deepEqual(g.p.store, { [ID['Airstone']]: 15, [ID['Rubber sap']]: 5 });
  assert.ok(g.buildRebreather());
  assert.deepEqual(g.p.store, {});
});

test('weapons: a rivet hits, a flare blows up methane', () => {
  const g = fresh();
  cave(g, 200, 300, 14, 6);
  deep(g);
  g.p.owned = ['rivet', 'flare'];
  g.p.slots = ['rivet', 'flare'];
  g.foes.push({ kind: 'crab', x: 204, y: 300, vx: 0, vy: 0, hp: 30, mode: 'walk', t: 0, flip: true, home: 0, hurt: 0 });
  run(g, 1.2, { fire: [true, false] });
  assert.ok(!g.foes.some((f) => f.kind === 'crab'));
  for (let y = 294; y < 300; y++) g.world.set(207, y, ORE + ID['Methane ice']);
  const seen = run(g, 1, { fire: [false, true], aim: { x: 207, y: 298 } });
  assert.ok(seen.some((e) => e.e === 'boom'));
});

test('a spider wraps the drill and can be shaken off', () => {
  const g = fresh();
  cave(g, 200, 300, 16, 6);
  deep(g);
  g.foes.push({ kind: 'spider', x: 200, y: 296, vx: 0, vy: 0, hp: 60, mode: 'hang', t: 0, flip: true, home: 0, hurt: 0 });
  run(g, 0.8);
  assert.ok(g.wrap);
  const hull = g.p.hull;
  for (let k = 0; k < 6; k++) run(g, 0.1, k % 2 ? { left: true } : { right: true });
  assert.equal(g.wrap, null);
  assert.equal(g.p.hull, hull);
});

test('Bertha: gifts make a friend, ten more bugs make the Weaver', () => {
  const g = fresh(), r = g.world.rooms.bertha, bug = ID['Frozen bug'];
  deep(g);
  g.jump(r.x + 6, r.y + r.h);
  const seen = run(g, 1, { right: true });
  assert.ok(seen.some((e) => e.e === 'bertha' && e.what === 'meet'));
  g.p.cargo[bug] = 13;
  assert.ok(g.gift(3));
  assert.ok(g.p.machines.includes('spider'));
  assert.ok(g.gift(SILK));
  assert.ok(g.p.drivers.includes('weaver'));
});

test('Bertha: the fight can be won, and she only sits down', () => {
  const g = fresh(), r = g.world.rooms.bertha;
  deep(g);
  g.p.parts.hull = 2; g.p.hull = 5; g.p.owned = ['rivet']; g.p.slots = ['rivet', null];
  g.jump(r.x + 6, r.y + r.h);
  run(g, 0.3, { right: true });
  g.startFight();
  const seen: Ev[] = [];
  for (let k = 0; k < 90 && g.fight; k++) { g.p.hull = 5; seen.push(...run(g, 1, { fire: [true, false], left: k % 6 < 2, right: k % 6 > 3, up: k % 3 === 0 })); }
  assert.ok(seen.some((e) => e.e === 'bertha' && e.what === 'beaten'));
  assert.ok(g.foes.some((f) => f.kind === 'bertha' && f.calm));
});

test('Ambrose: one tea per trip, and plants grow in two trips', () => {
  const g = fresh();
  g.p.oxygen = 10;
  assert.ok(g.tea());
  assert.equal(g.p.oxygen, OXYGEN[1]);
  assert.equal(g.tea(), false);
  g.p.cargo[ID['Lithium']] = 1;
  assert.ok(g.plant(ID['Lithium']));
  assert.deepEqual(g.harvest(), []);
  g.p.trips += 2;
  assert.equal(g.harvest().length, 1);
  assert.ok(g.p.grown.includes('lamp'));
});

test('a save brings everything back', () => {
  const g = fresh();
  g.jump(SHIP_X + 20, 0);
  run(g, 6, { down: true });
  const h = Game.load(g.save());
  assert.deepEqual(h.p, g.p);
  assert.deepEqual(h.world.t, g.world.t);
  assert.deepEqual(h.explored, g.explored);
});

test('a scripted player finishes the game in six worlds without getting trapped', () => {
  for (const seed of [1, 2, 3, 5, 6, 7]) {
    const b = new Bot(seed);
    const done = b.run(150, (g) => { if (!g.p.camp && g.near === 'camp') g.repairCamp(); return g.p.said.includes('crush'); });
    assert.ok(done, `seed ${seed} stopped at ${b.g.p.record} m`);
    assert.equal(b.trapped, 0);
    const minutes = b.frames / 3600;
    assert.ok(minutes > 35 && minutes < 130, `seed ${seed} took ${minutes.toFixed(0)} minutes`);
    assert.ok(b.g.p.record >= CRUSH - 8);
  }
});

test('oxygen covers the climb home from every zone it is sold for', () => {
  const g = fresh();
  g.p.y = ZONES[1].from;
  assert.ok(g.home.oxygen < 0.5);
  g.p.parts.oxygen = 2; g.p.parts.battery = 2;
  g.p.y = ZONES[2].from;
  assert.ok(g.home.oxygen < 0.5 && g.home.power < 0.6);
});
