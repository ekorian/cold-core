import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { BOTTOM, FILED, FOES, ID, ITEMS, OVERDUE, SHARDS, SKILLS, SLOTS, STACKS, TRACKS, TUNGSTEN, W, WEAPONS, type Skill } from '../src/data.ts';
import { Game, type Foe } from '../src/sim.ts';
import { FIRST_MEMORY, MEMORIES } from '../src/story.ts';
import { AIR, GLASS, makeWorld, ORE, PANE, World } from '../src/world.ts';
import { cave, deep, fresh, run } from './helpers.ts';

const ready = (g: Game) => { deep(g); Object.assign(g.p, { ribs: true, fish: true, rebreather: true, lining: true, boron: true, tungsten: true, arch: true }); Object.assign(g.p.parts, { drill: 6, hull: 3, battery: 3, oxygen: 3, jets: 2 }); g.p.hull = 8; g.p.power = 400; g.p.oxygen = 900; g.p.gauges.push('rad'); };
const hall = (g: Game, y = 4030, w = 26, h = 8) => { cave(g, 150, y, w, h); for (let x = 135; x < 166; x++) for (let d = 0; d < 3; d++) g.world.set(x, y + d, GLASS); ready(g); };
const add = (g: Game, kind: 'golem' | 'book', x: number, y: number) => { const f: Foe = { kind, x, y, vx: 0, vy: 0, hp: FOES[kind].hp, mode: 'walk', t: 0, flip: true, home: 0, hurt: 0 }; g.foes.push(f); return f; };

test('zones one to six are still the ones from version 0.4, so old saves fit', () => {
  for (const [seed, solid, plants, blocks] of [[5, 2452647398, 4061010082, 331183155], [22, 1068659419, 1588374441, 2900091447]]) {
    const w = new World(seed);
    let a = 2166136261, b = a, c = a;
    for (let i = 0; i < W * 3896; i++) { a = Math.imul(a ^ +w.solid(i % W, (i / W) | 0), 16777619); b = Math.imul(b ^ w.deco[i], 16777619); c = Math.imul(c ^ w.t[i], 16777619); }
    assert.deepEqual([a >>> 0, b >>> 0, c >>> 0], [solid, plants, blocks]);
  }
});

test('the last hot layer needs the Tungsten shell, and the frost at the bottom is closed', () => {
  const g = fresh();
  g.p.parts.drill = 7;
  for (let x = 0; x < W; x++) for (let y = STACKS; y < STACKS + 9; y++) { assert.ok(g.world.solid(x, y)); assert.equal(g.hardness(x, y), 99); }
  g.p.tungsten = true;
  assert.equal(g.hardness(200, STACKS + 1), 7);
  for (let x = 0; x < W; x++) assert.equal(g.hardness(x, BOTTOM), 99);
  for (const [n, k] of TUNGSTEN) assert.ok(g.world.t.filter((t) => t === ORE + ID[n]).length > k * 20, n);
});

test('the library is complete: rooms, line C, ten scenes and enough overdue books', () => {
  for (const seed of [2, 9, 11]) {
    const w = makeWorld(seed);
    for (const id of ['reading', 'memory'] as const) { const r = w.rooms[id]; for (let x = r.x; x < r.x + r.w; x++) { assert.ok(w.solid(x, r.y + r.h)); assert.equal(w.get(x, r.y), AIR); } }
    for (let x = 0; x < W; x++) assert.equal(w.get(x, TRACKS[2] - 1), AIR);
    assert.equal(w.memories.length, MEMORIES.length);
    for (const [x, y] of w.memories) assert.ok(w.get(x, y) === AIR && w.solid(x, y + 1));
    assert.ok(w.t.filter((t) => t === ORE + ID['Overdue book']).length >= OVERDUE);
    assert.ok(w.t.includes(PANE));
  }
});

test('a thin shelf holds the machine for a moment, then breaks', () => {
  const g = fresh();
  hall(g);
  for (let x = 140; x < 160; x++) g.world.set(x, 4026, PANE);
  g.jump(150, 4026);
  ready(g);
  run(g, 0.4);
  assert.ok(Math.abs(g.p.y - 4026) < 0.05);
  run(g, 1.5);
  assert.equal(g.p.y, 4030);
});

test('books land on the roof without hurting, and a golem takes one and is done with you', () => {
  const g = fresh();
  hall(g);
  const one = add(g, 'book', 153, 4028);
  const hull = g.p.hull;
  for (let k = 0; k < 180; k++) { g.foes = g.foes.filter((f) => f === one); run(g, 1 / 60); }
  assert.equal(g.p.books, 1);
  assert.equal(g.p.hull, hull);
  const m = add(g, 'golem', 156, 4030);
  for (let k = 0; k < 6 && !m.calm; k++) run(g, 0.5, { right: true });
  assert.ok(m.calm);
  assert.equal(g.p.books, 0);
  assert.equal(g.p.filed, 1);
  g.p.filed = FILED - 1; g.p.books = 1;
  add(g, 'golem', g.p.x + 2, 4030);
  run(g, 0.3);
  assert.ok(g.p.drivers.includes('golem'));
});

test('without a book a golem throws one, and it hurts', () => {
  const g = fresh();
  hall(g);
  g.p.lamp = false;
  add(g, 'golem', 158, 4030);
  let hits = 0;
  for (let k = 0; k < 10; k++) hits += run(g, 1).filter((e) => e.e === 'hit').length;
  assert.ok(hits > 0);
});

test('a scene in the glass is seen once and gives a shard', () => {
  const g = fresh(), [x, y] = g.world.memories[3];
  ready(g);
  g.jump(x + 0.5, y + 1);
  ready(g);
  const seen = run(g, 0.5).filter((e) => e.e === 'memory');
  assert.equal(seen.length, 1);
  assert.deepEqual(g.p.seen, [3]);
  assert.equal(g.have('Memory shard'), 1);
  assert.equal(run(g, 0.5).filter((e) => e.e === 'memory').length, 0);
  assert.equal(FIRST_MEMORY.length, 4);
});

test('the Librarian: skills for shards, from the hold and the ship together, and the Geode for overdue books', () => {
  const g = fresh();
  g.p.cargo[ID['Memory shard']] = 1;
  g.p.store[ID['Memory shard']] = SHARDS - 1;
  const air = g.maxOxygen;
  assert.ok(g.relearn('breath'));
  assert.equal(g.maxOxygen, air + 180);
  assert.equal(g.have('Memory shard'), 0);
  assert.equal(g.relearn('hands'), false);
  g.p.store[ID['Nickel']] = 10;
  const before = g.quote(ID['Nickel'], 5);
  g.p.store[ID['Memory shard']] = SHARDS * 3;
  for (const s of Object.keys(SKILLS) as Skill[]) if (s !== 'breath') assert.ok(g.relearn(s));
  assert.ok(g.quote(ID['Nickel'], 5) > before);
  g.p.store[ID['Overdue book']] = OVERDUE;
  assert.ok(g.returnOverdue());
  assert.ok(g.p.machines.includes('crystal'));
});

test('the Geode finds ore by itself', () => {
  const g = fresh();
  hall(g);
  g.p.look.m = 'crystal';
  g.p.parts.scanner = 0;
  g.world.set(158, 4032, ORE + ID['Corium']);
  run(g, 2);
  assert.ok(g.scan);
});

test('quantum salt takes you home with the cargo, and back once', () => {
  const g = fresh();
  hall(g);
  g.p.cargo = { [ID['Quantum salt']]: 1, [ID['Iridium']]: 6 };
  assert.ok(g.eat(ID['Quantum salt']));
  assert.ok(g.docked);
  assert.equal(g.p.store[ID['Iridium']], 6);
  const h = Game.load(g.save());
  assert.ok(h.backToMark());
  assert.ok(Math.abs(h.p.x - 150) < 1 && Math.abs(h.p.y - 4030) < 1);
  h.goHome();
  assert.equal(h.backToMark(), false);
});

test('Cargo 4 sends one full load home per trip', () => {
  const g = fresh();
  hall(g);
  g.p.parts.cargo = 4;
  assert.equal(g.maxSlots, SLOTS[4]);
  for (let k = 0; k < SLOTS[4] * 5; k++) assert.ok(g.take(ID['Thorium']));
  assert.ok(g.take(ID['Iridium']));
  assert.equal(g.p.store[ID['Thorium']], SLOTS[4] * 5);
  for (let k = 0; k < SLOTS[4] * 5 - 5; k++) assert.ok(g.take(ID['Thorium']));
  assert.equal(g.take(ID['Corium']), false);
});

test('Jets 3 and a light foot save power, and the echo pulse hits everybody', () => {
  const g = fresh();
  hall(g);
  const full = g.jetDraw;
  g.p.parts.jets = 3; g.p.skills = ['feather'];
  assert.ok(Math.abs(g.jetDraw - full * 0.375) < 1e-9);
  const a = add(g, 'golem', 143, 4030), b = add(g, 'golem', 158, 4030);
  a.mode = b.mode = 'stun'; a.t = b.t = 9;
  g.p.owned = ['echo']; g.p.slots = ['echo', null];
  run(g, 0.2, { fire: [true, false] });
  assert.equal(a.hp, FOES.golem.hp - WEAPONS.echo.dmg);
  assert.equal(b.hp, FOES.golem.hp - WEAPONS.echo.dmg);
});

test('a memory shard grows into a bench at Ambrose', () => {
  const g = fresh();
  g.p.cargo[ID['Memory shard']] = 1;
  assert.ok(g.plant(ID['Memory shard']));
  g.p.trips += 2;
  assert.equal(g.harvest().length, 1);
  assert.ok(g.p.grown.includes('bench'));
  assert.ok(ITEMS.length < 180, 'ores and walls share one byte');
});
