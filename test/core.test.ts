import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { BOTTOM, COINS, ENDINGS, FOES, HEATED, ID, NULLED, PLATES, SHIP_X, SKY, TALK_LOGS, UPGRADES, W, type Ending } from '../src/data.ts';
import { Game, type Ev } from '../src/sim.ts';
import { AFTER, ENDING_TEXT, FIRST_MEMORY } from '../src/story.ts';
import { AIR, ORE, TURF, World } from '../src/world.ts';
import { Bot } from './bot.ts';
import { deep, fresh, run } from './helpers.ts';

const ready = (g: Game) => { deep(g); Object.assign(g.p, { ribs: true, fish: true, rebreather: true, lining: true, boron: true, tungsten: true, heated: true, arch: true }); Object.assign(g.p.parts, { drill: 7, hull: 3, battery: 3, oxygen: 3, jets: 3 }); g.p.hull = 8; g.p.power = 500; g.p.oxygen = 900; g.p.gauges.push('rad'); };
const enter = (g: Game, id: 'tree' | 'one' | 'chair') => { const r = g.world.rooms[id]; ready(g); g.jump(r.x + 6, r.y + r.h); ready(g); return run(g, 0.3, { right: true }); };

test('zones one to seven are still the ones from version 0.5, so old saves fit', () => {
  for (const [seed, solid, plants, blocks] of [[5, 639214583, 2242141030, 2693320283], [22, 2518321595, 1285588028, 1471164576]]) {
    const w = new World(seed);
    let a = 2166136261, b = a, c = a;
    for (let i = 0; i < W * 4796; i++) { a = Math.imul(a ^ +w.solid(i % W, (i / W) | 0), 16777619); b = Math.imul(b ^ w.deco[i], 16777619); c = Math.imul(c ^ w.t[i], 16777619); }
    assert.deepEqual([a >>> 0, b >>> 0, c >>> 0], [solid, plants, blocks]);
  }
});

test('the sky is the same in every world, and holds what the endings need', () => {
  const a = new World(3), b = new World(44);
  assert.deepEqual(a.t.slice((SKY + 9) * W, BOTTOM * W), b.t.slice((SKY + 9) * W, BOTTOM * W));
  const n = (name: string) => a.t.filter((t) => t === ORE + ID[name]).length;
  for (const name of ['Star seed', 'Dark ice', 'Null metal', 'Frozen flame']) assert.ok(n(name) > 30, name);
  assert.equal(n('Your first helmet'), 1);
  for (const id of ['tree', 'one'] as const) { const r = a.rooms[id]; for (let x = r.x + 2; x < r.x + r.w - 2; x++) { assert.equal(a.get(x, r.y + r.h), id === 'tree' && a.get(x, r.y + r.h) >= ORE && a.get(x, r.y + r.h) < 200 ? a.get(x, r.y + r.h) : TURF); assert.equal(a.get(x, r.y), AIR); } }
});

test('the frost needs the Heated hull, and the engine casing never breaks', () => {
  const g = fresh();
  g.p.parts.drill = 7;
  for (let x = 0; x < W; x++) for (let y = SKY; y < SKY + 9; y++) { assert.ok(g.world.solid(x, y)); assert.equal(g.hardness(x, y), 99); }
  g.p.store = Object.fromEntries(HEATED.map(([n, k]) => [ID[n], k]));
  assert.ok(g.buildHeated());
  assert.equal(g.hardness(200, SKY + 1), 7);
  for (let x = 0; x < W; x++) assert.equal(g.hardness(x, BOTTOM), 99);
  const jets = g.jetDraw;
  g.p.store = Object.fromEntries(NULLED.map(([n, k]) => [ID[n], k]));
  assert.ok(g.buildNulled());
  assert.equal(g.jetDraw, jets / 2);
});

test('Ambrose rides down on the roof, and stays at his tree', () => {
  const g = fresh();
  g.pickUp();
  enter(g, 'tree');
  assert.equal(g.near, 'tree');
  assert.ok(g.setDown());
  assert.ok(g.p.ambrose && !g.p.rider);
  assert.equal(g.setDown(), false);
  const h = fresh();
  h.pickUp(); h.p.y = 500;
  h.die('air');
  assert.ok(!h.p.rider && !h.p.ambrose, 'he walks home when the machine is lost');
});

test('Copy 1 can be talked to with the crew logs or the helmet', () => {
  const g = fresh();
  assert.equal(g.canTalk, false);
  g.p.logs = TALK_LOGS;
  assert.ok(g.canTalk);
  g.p.logs = 0;
  g.p.store[ID['Your first helmet']] = 1;
  assert.ok(g.canTalk);
  g.settle();
  assert.ok(g.canEnd('last'));
});

test('Copy 1 can be beaten, and then they sit down', () => {
  const g = fresh(1), seen = enter(g, 'one');
  assert.ok(seen.some((e: Ev) => e.e === 'boss' && e.kind === 'one' && e.what === 'meet'));
  Object.assign(g.p, { owned: ['plasma', 'frost'], slots: ['plasma', 'frost'] });
  g.startFight();
  const b = new Bot(1);
  b.g = g; b.state = 'down';
  b.run(4, (q) => !q.fight);
  assert.equal(g.p.one, 'friend');
  assert.ok(g.foes.some((f) => f.kind === 'one' && f.calm));
  assert.ok(FOES.one.hp > 4000);
});

test('the endings: each needs the right thing, all of them have words, and the first one opens the garage', () => {
  const g = fresh();
  for (const e of ['restart', 'leave', 'last', 'home'] as Ending[]) assert.equal(g.canEnd(e), false);
  g.settle();
  assert.ok(g.canEnd('last'));
  assert.equal(g.canEnd('restart'), false);
  g.p.store[ID['Star seed']] = 1; g.p.cargo[ID['Dark ice']] = 1; g.p.cabin = true;
  for (const e of Object.keys(ENDINGS) as Ending[]) {
    assert.ok(g.canEnd(e));
    assert.equal(ENDING_TEXT[e].length, 3);
    for (const who of ['ambrose', 'bloom', 'murmur', 'arch', 'kest', 'copy']) assert.ok(AFTER[e][who].length > 20, `${e} ${who}`);
    g.end(e);
  }
  assert.equal(g.p.ends.length, 4);
  assert.ok(g.p.machines.includes('star') && g.p.drivers.includes('stardust'));
  assert.equal(FIRST_MEMORY.length, 4);
});

test('the last copy has one life, and the game says so instead of printing', () => {
  const g = fresh();
  g.p.last = true; g.p.y = 400;
  g.die('air');
  assert.ok(g.p.over);
  assert.equal(g.p.copy, 42);
  assert.ok(g.events.some((e) => e.e === 'over'));
});

test('the well: coins from the cabins, once 42 are together, and one coin buys any one thing', () => {
  const g = fresh();
  assert.equal(g.p.coins, 0);
  assert.equal(g.dropCoins(), false);
  g.p.coins = COINS;
  assert.ok(g.dropCoins());
  assert.equal(g.near, 'mint');
  assert.ok(g.strikeCoin());
  assert.equal(g.strikeCoin(), false);
  g.lift('ship');
  assert.ok(g.docked);
  const u = UPGRADES.find((q) => q.part === 'drill' && q.level === 2)!;
  g.p.said.push('z1');
  assert.ok(g.wishFor(u));
  assert.equal(g.p.parts.drill, 2);
  assert.equal(g.p.credits, 0);
  assert.equal(g.wishFor(u), false);
});

test('cabins opened before version 1.0 count for the well', () => {
  const g = fresh(), s = JSON.parse(g.save());
  delete s.p.coins;
  s.p.cabins = [1, 2, 3, 4, 5, 6];
  assert.equal(Game.load(JSON.stringify(s)).p.coins, COINS);
});

test('Cabin Zero: name plates open the door, and the others teach soup, cards and naps', () => {
  const g = fresh();
  ready(g);
  g.jump(SHIP_X - 40, BOTTOM);
  assert.notEqual(g.near, 'nodoor');
  g.p.store[ID['Name plate']] = PLATES;
  assert.equal(g.near, 'nodoor');
  g.enterCabin();
  assert.equal(g.near, 'cabin');
  const hull = g.maxHull;
  g.learnPerk('soup'); g.learnPerk('nap'); g.learnPerk('cards');
  assert.equal(g.maxHull, hull + 1);
  g.leaveCabin();
  g.p.tripOn = true;
  g.die('air');
  assert.equal(g.p.copy, 42, 'the first time is only a nap');
  g.die('air');
  assert.equal(g.p.copy, 43);
});
