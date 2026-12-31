import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { FOES, ID, SHIP_X, TREAT, W, WALL, WORDS } from '../src/data.ts';
import { Game, idle, newProgress, type Ev, type Foe } from '../src/sim.ts';
import { BRINE, FLESH, GATE_THICK, GROWTH, HEDGE, makeWorld, ORE, PRESS, ROCK, World } from '../src/world.ts';
import { Bot } from './bot.ts';
import { cave, deep, fresh, run } from './helpers.ts';

const bloom = (g: Game, w = 16, h = 8) => { cave(g, 200, 1600, w, h); deep(g); Object.assign(g.p, { ribs: true, fish: true, rebreather: true, hull: 5 }); g.p.parts.hull = 2; g.p.parts.drill = 3; g.p.hull = 5; };
const creature = (g: Game, kind: 'mage' | 'capling' | 'crab', x: number, y = 1600) => { const f: Foe = { kind, x, y, vx: 0, vy: 0, hp: FOES[kind].hp, mode: 'walk', t: 0, flip: true, home: 0, hurt: 0, calm: kind === 'capling' }; g.foes.push(f); return f; };

test('the first three zones are still the ones from version 0.1, so old saves fit', () => {
  for (const [seed, want] of [[5, 3145794791], [22, 1529519081]]) {
    const w = new World(seed);
    let h = 2166136261;
    for (let i = 0; i < W * 1330; i++) { h = Math.imul(h ^ w.t[i], 16777619); h = Math.imul(h ^ w.deco[i], 16777619); }
    assert.equal(h >>> 0, want);
  }
});

test('a save from version 0.1 loads, and gets the new things', () => {
  const g = fresh();
  g.jump(SHIP_X + 20, 0);
  run(g, 6, { down: true });
  const s = JSON.parse(g.save());
  for (const k of ['gen', 'ribs', 'fish', 'fishHp', 'lake', 'words', 'truffle', 'pads', 'healed', 'beans']) delete s.p[k];
  s.p.credits = 77;
  const h = Game.load(JSON.stringify(s));
  assert.equal(h.p.credits, 77);
  assert.deepEqual(h.p.words, []);
  assert.deepEqual(h.world.t, g.world.t);
  assert.ok(Math.abs(h.p.y - g.p.y) < 0.01);
});

test('the Crush is a sealed layer, and needs the Ribbed hull and a beaten fish', () => {
  const g = fresh(), w = g.world, e = w.edges[3][200];
  for (let x = 0; x < W; x++) for (let y = w.edges[3][x]; y < w.edges[3][x] + GATE_THICK; y++) assert.ok(w.get(x, y) === PRESS || w.get(x, y) >= ORE);
  g.p.parts.drill = 3;
  assert.equal(g.hardness(200, e + 1), 99);
  g.p.ribs = true;
  assert.equal(g.hardness(200, e + 1), 99);
  g.p.fish = true;
  assert.ok(g.hardness(200, e + 1) <= 4);
  assert.equal(g.hardness(-1, e + 1), 99);
});

test('the Old Fish: the floor breaks, it only takes damage on the shore, and it drinks the lake', () => {
  const g = fresh();
  cave(g, 200, 1345);
  g.p.x = 199.5;
  deep(g);
  Object.assign(g.p, { owned: ['rivet', 'arc'], slots: ['rivet', 'arc'], hull: 5, power: 150 });
  g.p.parts.hull = 2;
  run(g, 0.3, { right: true });
  assert.ok(g.p.lake && g.fight);
  const f = g.foes.find((q) => q.kind === 'oldfish')!;
  g.strike(f, 100);
  assert.equal(f.hp, FOES.oldfish.hp);
  const b = new Bot(11);
  b.g = g; b.state = 'down';
  b.run(6, (q) => q.p.fish || !q.fight);
  assert.ok(g.p.fish, 'the scripted player lost');
  assert.ok(g.has('signal'));
  const r = g.p.lake!;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) assert.notEqual(g.world.get(x, y), BRINE);
});

test('tunnels in the Bloom grow shut, and the machine can always push through, even upwards', () => {
  const g = fresh();
  bloom(g, 6, 6);
  for (let y = 1590; y < 1594; y++) for (const x of [199, 200]) g.world.set(x, y, GROWTH);
  for (let y = 1594; y < 1600; y++) for (const x of [198, 201]) g.world.set(x, y, ROCK);
  run(g, 5, { up: true });
  assert.ok(g.p.y < 1595, `stuck at ${g.p.y}`);
});

test('a hedge mage hides the machine in a hedge, and one hit stops the spell', () => {
  const g = fresh();
  bloom(g);
  const m = creature(g, 'mage', 205);
  m.home = 2;
  run(g, 1.6);
  assert.ok(g.world.t.includes(HEDGE));
  bloom(g);
  const n = creature(g, 'mage', 205);
  run(g, 0.4);
  assert.equal(n.mode, 'cast');
  g.strike(g.foes.find((q) => q.kind === 'mage')!, 5);
  assert.equal(n.mode, 'stun');
});

test('Drill 4 drills upwards, Drill 3 does not', () => {
  for (const [level, moves] of [[3, false], [4, true]] as const) {
    const g = fresh();
    bloom(g, 6, 3);
    g.p.parts.drill = level;
    run(g, 5, { up: true });
    assert.equal(g.p.y < 1596, moves, `drill ${level} ended at ${g.p.y}`);
  }
});

test('mushrooms: tiny fits a one block tunnel, and growing back never traps the machine', () => {
  const g = fresh();
  bloom(g, 8, 4);
  g.p.cargo[ID['Shrinkcap']] = 1;
  assert.ok(g.eat(ID['Shrinkcap']));
  run(g, 12, { right: true });
  assert.ok(g.p.x > 208, `only reached ${g.p.x}`);
  assert.ok(g.world.solid(206, 1598), 'the tunnel should be one block high');
  run(g, 20);
  assert.equal(g.tiny, 0);
  const x = g.p.x;
  run(g, 2, { left: true });
  assert.ok(g.p.x < x - 1);
});

test('mushrooms: an upcap puts the machine on the ceiling and back', () => {
  const g = fresh();
  bloom(g, 10, 7);
  g.p.cargo[ID['Upcap']] = 1;
  assert.ok(g.eat(ID['Upcap']));
  run(g, 3);
  assert.ok(g.p.y < 1595.1 && g.ground, `at ${g.p.y}`);
  run(g, 14);
  assert.equal(g.p.y, 1600);
});

test('mushrooms: a bouncecap makes a jump pad that is saved', () => {
  const g = fresh();
  bloom(g, 10, 12);
  g.p.cargo[ID['Bouncecap']] = 1;
  assert.ok(g.eat(ID['Bouncecap']));
  g.p.y = 1593;
  let top = 1600;
  for (let k = 0; k < 240; k++) { g.step(idle()); if (g.p.y > 1597) top = 1600; top = Math.min(top, g.p.y); }
  assert.ok(g.events.some((e) => e.e === 'bounce') && top < 1594);
  assert.equal(Game.load(g.save()).world.deco[1599 * W + 200], 9);
});

test('biogel repairs one hit, and is not wasted on a whole machine', () => {
  const g = fresh();
  bloom(g);
  g.p.cargo[ID['Biogel']] = 2;
  assert.equal(g.eat(ID['Biogel']), null);
  g.p.hull = 2;
  assert.ok(g.eat(ID['Biogel']));
  assert.equal(g.p.hull, 3);
  assert.equal(g.p.cargo[ID['Biogel']], 1);
});

test('Murmur: three words for air, five for the root, ten for the Witch', () => {
  const g = fresh(), r = g.world.rooms.murmur;
  deep(g);
  g.jump(r.x + 6, r.y + r.h);
  for (let k = 0; k < WORDS; k++) g.p.cargo[k] = 1;
  for (let k = 0; k < 3; k++) assert.ok(g.teach(k));
  assert.equal(g.teach(0), false);
  g.p.oxygen = 50;
  run(g, 0.1);
  assert.equal(g.p.oxygen, g.maxOxygen);
  for (let k = 3; k < WORDS; k++) assert.ok(g.teach(k));
  assert.ok(g.p.drivers.includes('witch'));
  g.lift('ship');
  assert.ok(g.docked);
  g.lift('murmur');
  assert.equal(g.near, 'murmur');
});

test('Old Truffle: biogel makes a friend, and a fight can be won', () => {
  const a = fresh();
  a.p.cargo[ID['Biogel']] = TREAT;
  assert.ok(a.treat());
  assert.ok(a.p.machines.includes('cap'));
  const g = fresh(), r = g.world.rooms.truffle;
  deep(g);
  Object.assign(g.p, { owned: ['frost', 'arc'], slots: ['frost', 'arc'] });
  g.jump(r.x + 6, r.y + r.h);
  run(g, 0.3, { right: true });
  g.startFight();
  const seen: Ev[] = [];
  for (let k = 0; k < 90 && g.fight; k++) { g.p.hull = 3; g.p.power = 150; seen.push(...run(g, 1, { fire: [true, true], left: k % 6 < 2, right: k % 6 > 3, up: k % 3 === 0 })); }
  assert.ok(seen.some((e) => e.e === 'boss' && e.kind === 'truffle' && e.what === 'beaten'));
  assert.equal(g.p.cargo[ID['Truffle heart']], 1);
});

test('the frost sprayer freezes a creature, and the machine can stand on it', () => {
  const g = fresh();
  bloom(g);
  const c = creature(g, 'mage', 200.2);
  c.frozen = 2.5;
  g.p.y = 1597;
  run(g, 1);
  assert.ok(Math.abs(g.p.y - (1600 - FOES.mage.h)) < 0.05, `at ${g.p.y}`);
});

test('the Great Cap has its own ground and food, and the painted wall is closed without lead', () => {
  for (const seed of [1, 22]) {
    const w = makeWorld(seed), found = new Set<number>();
    for (let y = 1840; y < 1980; y++) for (let x = 0; x < W; x++) if (w.inCap(x, y)) found.add(w.get(x, y));
    assert.ok(found.has(FLESH));
    for (const n of ['Bouncecap', 'Shrinkcap', 'Upcap', 'Blackcap', 'Moonmilk']) assert.ok(found.has(ORE + ID[n]), n);
    const g = new Game(newProgress(seed));
    Object.assign(g.p, { ribs: true, fish: true });
    g.p.parts.drill = 4;
    for (let x = 0; x < W; x++) assert.equal(g.hardness(x, WALL + 1), 99);
  }
});
