import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { BATTERY, FOES, FURNACE, ID, LINING, QUARTERS, SHIP_X, TRACK, W, WALL, WEAPONS, WORKERS } from '../src/data.ts';
import { Game, newProgress, type Ev, type Foe } from '../src/sim.ts';
import { LOGS } from '../src/story.ts';
import { AIR, bytesToText, DOOR, HOT, HULL, makeWorld, ORE, World } from '../src/world.ts';
import { cave, deep, fresh, run } from './helpers.ts';

const ready = (g: Game) => { deep(g); Object.assign(g.p, { ribs: true, fish: true, rebreather: true, lining: true }); Object.assign(g.p.parts, { drill: 4, hull: 2, battery: 3, oxygen: 3, jets: 2 }); g.p.hull = 5; g.p.power = 400; g.p.oxygen = 900; g.p.gauges.push('rad'); };
const hall = (g: Game, y = 2300, w = 24, h = 6) => { cave(g, 200, y, w, h); for (let x = 188; x < 213; x++) g.world.set(x, y, HULL); ready(g); };
const add = (g: Game, kind: 'sorcerer' | 'bee', x: number, y: number, mode = 'walk', calm = false) => { const f: Foe = { kind, x, y, vx: 0, vy: 0, hp: FOES[kind].hp, mode, t: 0, flip: true, home: 0, hurt: 0, calm }; g.foes.push(f); return f; };

test('zones one to four keep the shape they had in version 0.2, so old saves fit', () => {
  for (const [seed, shape, plants] of [[5, 2292598271, 205581587], [22, 2846917621, 3217599352]]) {
    const w = new World(seed);
    let a = 2166136261, b = a;
    for (let i = 0; i < W * 2196; i++) { a = Math.imul(a ^ +w.solid(i % W, (i / W) | 0), 16777619); b = Math.imul(b ^ w.deco[i], 16777619); }
    assert.equal(a >>> 0, shape);
    assert.equal(b >>> 0, plants);
  }
});

test('the painted wall and the hot rock are one closed layer that needs the Lead lining', () => {
  const g = fresh();
  g.p.parts.drill = 5;
  for (let x = 0; x < W; x++) for (let y = WALL; y < WALL + 9; y++) { assert.ok(g.world.solid(x, y)); assert.equal(g.hardness(x, y), 99); }
  for (const [n] of LINING) assert.ok(g.world.countAboveGate(n) > 0 || g.world.t.includes(ORE + ID[n]));
  g.p.lining = true;
  assert.equal(g.hardness(200, WALL + 1), 5);
  for (let x = 0; x < W; x++) assert.equal(g.hardness(x, FURNACE), 99);
});

test('every room and cabin in Hull Nine is complete and does not overlap another', () => {
  for (const seed of [1, 9]) {
    const w = makeWorld(seed), all = [...Object.values(w.rooms).filter((r) => r.y > WALL), ...w.cabins];
    assert.ok(w.cabins.length > 40 && w.lifts.length > 15);
    for (const [i, a] of all.entries()) {
      assert.ok(a.x > 2 && a.x + a.w < W - 2);
      for (let x = a.x; x < a.x + a.w; x++) assert.ok(w.solid(x, a.y + a.h), 'floor');
      for (const b of all.slice(i + 1)) assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h);
    }
    for (const r of w.cabins) assert.ok([r.x - 1, r.x + r.w].some((x) => w.get(x, r.y + 1) === DOOR));
    for (let x = 0; x < W; x++) assert.equal(w.get(x, TRACK - 1), AIR);
  }
});

test('hot rock fills the radiation gauge, a full bar costs a hit, and Dr. Okonjo washes it off', () => {
  const g = fresh();
  hall(g);
  for (let x = 196; x < 204; x++) g.world.set(x, 2300, HOT);
  run(g, 60);
  assert.ok(g.p.rad > 0.4 && g.p.rad < 2, `rad ${g.p.rad}`);
  g.p.rad = 1.2;
  const most = g.maxHull;
  g.p.rad = 0;
  assert.equal(g.maxHull, most + 1);
  g.p.rad = 1.2;
  g.p.cargo[ID['Blackcap']] = 1;
  assert.ok(g.eat(ID['Blackcap']));
  assert.equal(g.p.rad, 0);
  g.p.rad = 2;
  g.goHome();
  assert.equal(g.p.rad, 0);
});

test('a sorcerer always throws the same arc: it misses up close and hits further away', () => {
  for (const [away, hit] of [[2.5, false], [9, true]] as const) {
    const g = fresh();
    hall(g);
    const s = add(g, 'sorcerer', 200 + away, 2300);
    let hits = 0;
    for (let k = 0; k < 3 * 60; k++) { s.x = 200 + away; g.step({ left: false, right: false, up: false, down: false, fire: [false, false], aim: null }); g.foes = g.foes.filter((f) => f === s); hits += g.events.splice(0).filter((e) => e.e === 'hit').length; }
    assert.equal(hits > 0, hit, `${away} blocks away`);
  }
});

test('the lift shafts carry the machine up without using the jets', () => {
  const g = fresh(), l = g.world.lifts.find((q) => q.y1 - q.y0 > 50)!;
  ready(g);
  g.jump(l.x + 0.5, l.y1);
  const power = g.p.power;
  for (let k = 0; k < 5; k++) { run(g, 1, { up: true }); g.foes = []; }
  assert.ok(g.p.y < l.y1 - 30, `only reached ${g.p.y}`);
  assert.ok(power - g.p.power < 3);
});

test('a sealed cabin opens with one key, and stays open after loading', () => {
  const g = fresh(), r = g.world.cabins[3];
  ready(g);
  const left = g.world.get(r.x - 1, r.y + 1) === DOOR;
  g.jump(left ? r.x - 2 : r.x + r.w + 2, r.y + r.h);
  assert.equal(g.near, 'door');
  assert.equal(g.openDoor(), false);
  g.p.cargo[ID['Access key']] = 1;
  assert.ok(g.openDoor());
  assert.equal(g.p.cargo[ID['Access key']], undefined);
  const h = Game.load(g.save()), q = h.world.cabins[3];
  assert.notEqual(h.world.get(left ? q.x - 1 : q.x + q.w, q.y + 1), DOOR);
});

test('crew logs are read in order and do not fill the hold', () => {
  const g = fresh();
  hall(g);
  for (let x = 204; x < 206; x++) for (const y of [2298, 2299]) g.world.set(x, y, ORE + ID['Crew log']);
  const seen = run(g, 4, { right: true }).filter((e): e is Extract<Ev, { e: 'log' }> => e.e === 'log');
  assert.deepEqual(seen.map((e) => e.n), [0, 1, 2, 3]);
  assert.equal(g.p.cargo[ID['Crew log']], undefined);
  assert.ok(LOGS.length >= 12);
});

test('the Night Train comes by, sells one ticket and one dish per trip, and fills the air', () => {
  const g = fresh();
  ready(g);
  g.p.credits = 3000;
  g.jump(150, TRACK);
  let came = false;
  for (let k = 0; k < 50 && !came; k++) { run(g, 1); g.foes = []; came = g.near === 'train'; }
  assert.ok(came);
  assert.ok(g.buyTicket());
  assert.equal(g.buyTicket(), false);
  assert.ok(g.dine());
  assert.equal(g.dine(), false);
  g.p.oxygen = 20;
  g.ride('quarters');
  assert.equal(g.p.oxygen, g.maxOxygen);
  assert.equal(g.near, 'quarters');
});

test('Deck 9: repaired with a key and six slabs, then it is a base with a lift', () => {
  const g = fresh(), r = g.world.rooms.quarters;
  ready(g);
  g.jump(r.x + 5, r.y + r.h);
  assert.equal(g.repairQuarters(), false);
  for (const [n, k] of QUARTERS) g.p.cargo[ID[n]] = k;
  assert.ok(g.repairQuarters());
  g.p.oxygen = 5;
  run(g, 0.1);
  assert.equal(g.p.oxygen, g.maxOxygen);
  g.lift('ship');
  assert.ok(g.docked);
  g.lift('quarters');
  assert.equal(g.near, 'quarters');
});

test('Tansy: three words make an Apprentice, and a spell makes weapons hit harder', () => {
  const g = fresh();
  hall(g);
  for (let k = 0; k < 3; k++) g.teachTansy();
  assert.ok(g.p.drivers.includes('mage'));
  g.p.credits = 6000;
  assert.ok(g.learn('bigger'));
  assert.equal(g.p.credits, 0);
  g.p.owned = ['rivet'];
  g.p.slots = ['rivet', null];
  const s = add(g, 'sorcerer', 205, 2300, 'stun');
  s.t = 9;
  run(g, 0.3, { fire: [true, false] });
  assert.equal(FOES.sorcerer.hp - s.hp, WEAPONS.rivet.dmg * 1.25);
});

test('the bees: lost workers come along, six of them make the Bumble, and hitting one closes the deck', () => {
  const g = fresh(), r = g.world.rooms.hive, bug = ID['Frozen bug'];
  hall(g);
  add(g, 'bee', 202, 2299, 'lost', true);
  run(g, 0.5, { right: true });
  assert.equal(g.p.bees, 1);
  g.p.bees = WORKERS;
  assert.equal(g.returnBees(), WORKERS);
  assert.ok(g.p.machines.includes('bee'));
  g.jump(r.x + 6, r.y + r.h);
  g.p.cargo[bug] = 2;
  assert.equal(g.sellToBees(bug), 480);
  const b = add(g, 'bee', r.x + 9, r.y + 4, 'walk', true);
  g.strike(b, 5);
  assert.equal(b.calm, false);
  g.p.cargo[bug] = 1;
  assert.equal(g.sellToBees(bug), 0);
  g.p.trips += 3;
  assert.equal(g.sellToBees(bug), 240);
});

test('the magnet hook pulls ore out of the wall', () => {
  const g = fresh();
  hall(g);
  g.p.owned = ['magnet'];
  g.p.slots = ['magnet', null];
  g.world.set(207, 2298, ORE + ID['Superconductor']);
  run(g, 0.2, { fire: [true, false], aim: { x: 207.5, y: 2298.5 } });
  assert.equal(g.p.cargo[ID['Superconductor']], 1);
});

test('the Graveyard: logs, a spare cell, old cargo, and then IRIS tells the truth', () => {
  const g = fresh();
  ready(g);
  for (let k = 0; k < 5; k++) { g.p.wrecks.push({ x: 1, y: 1, copy: 42 + k, bag: { 0: 2 } }); }
  g.p.wrecks = g.p.wrecks.slice(0, 3);
  g.p.cargo = { 2: 4 };
  g.p.y = 500;
  g.die('air');
  assert.equal(g.p.grave[0], 2);
  g.p.tripOn = true;
  const power = g.maxPower, got = g.search();
  assert.deepEqual(got, { logs: 3, pieces: 2 });
  assert.equal(g.maxPower, power + 60);
  assert.ok(power >= BATTERY[3]);
  g.events = [];
  g.goHome();
  assert.ok(g.events.some((e) => e.e === 'truth'));
  g.p.truth = true;
  assert.equal(g.cost(1000), 900);
});

test('version 0.2 saves load and keep their place', () => {
  const g = fresh();
  g.jump(SHIP_X + 20, 0);
  run(g, 4, { down: true });
  const s = JSON.parse(g.save());
  for (const k of ['rad', 'lining', 'quarters', 'cabins', 'logs', 'graves', 'truth', 'spare', 'grave', 'tansy', 'spells', 'bees', 'returned', 'hiveShut', 'ticket', 'dined']) delete s.p[k];
  s.seen = bytesToText(g.explored).slice(0, 40000); // the map used to be stored without packing
  const h = Game.load(JSON.stringify(s));
  assert.deepEqual(h.explored.slice(0, 20000), g.explored.slice(0, 20000));
  assert.deepEqual(h.p.cabins, []);
  assert.equal(h.p.rad, 0);
  assert.ok(Math.abs(h.p.y - g.p.y) < 0.01);
  assert.equal(new Game(newProgress(3)).p.gen, 2);
});
