import assert from 'node:assert/strict';
import { test } from 'bun:test';
import { BADGES, BORON, STACKS, FOES, FURNACE, ID, NET, REACTOR, TRACKS, W, WEAPONS } from '../src/data.ts';
import { Game, type Foe } from '../src/sim.ts';
import { AIR, CLOUD, LAVA, makeWorld, ORE, packMap, RED, unpackMap, World } from '../src/world.ts';
import { cave, deep, fresh, run } from './helpers.ts';

const ready = (g: Game) => { deep(g); Object.assign(g.p, { ribs: true, fish: true, rebreather: true, lining: true, boron: true }); Object.assign(g.p.parts, { drill: 5, hull: 3, battery: 3, oxygen: 3, jets: 2 }); g.p.hull = 8; g.p.power = 400; g.p.oxygen = 900; g.p.gauges.push('rad'); };
const hall = (g: Game, y = 3150, w = 26, h = 7) => { cave(g, 150, y, w, h); for (let x = 135; x < 165; x++) for (let d = 0; d < 3; d++) g.world.set(x, y + d, RED); ready(g); };
const add = (g: Game, kind: 'slime' | 'arch', x: number, y: number) => { const f: Foe = { kind, x, y, vx: 0, vy: 0, hp: FOES[kind].hp, mode: 'walk', t: 0, flip: true, home: 0, hurt: 0 }; g.foes.push(f); return f; };
const fingerprint = (w: World) => { let a = 2166136261, b = a; for (let i = 0; i < W * 2996; i++) { a = Math.imul(a ^ w.t[i], 16777619); b = Math.imul(b ^ w.deco[i], 16777619); } return [a >>> 0, b >>> 0]; };

test('zones one to five are still the ones from version 0.3, so old saves fit', () => {
  assert.deepEqual(fingerprint(new World(5)), [1874617879, 3607393372]);
  assert.deepEqual(fingerprint(new World(22)), [2389136703, 1140838701]);
});

test('the furnace door is one closed layer that needs the Boron hull, and the way out needs the Archsorcerer', () => {
  const g = fresh(), w = g.world;
  g.p.parts.drill = 6; g.p.lining = true;
  for (let x = 0; x < W; x++) {
    for (let y = FURNACE; y < FURNACE + 9; y++) { assert.ok(w.solid(x, y)); assert.equal(g.hardness(x, y), 99); }
    for (let y = STACKS - 34; y < STACKS - 31; y++) { assert.ok(w.solid(x, y)); assert.equal(g.hardness(x, y), 99); }
  }
  g.p.boron = true; g.p.arch = true;
  assert.equal(g.hardness(200, FURNACE + 1), 6);
  assert.equal(g.hardness(200, STACKS - 33), 6);
  assert.equal(g.hardness(200, STACKS), 99);
  for (const [n, k] of BORON) assert.ok(w.t.filter((t) => t === ORE + ID[n]).length > k * 20, n);
});

test('rooms of the Red Decks are whole, and no lava touches the people in them', () => {
  for (const seed of [2, 9, 11]) {
    const w = makeWorld(seed);
    for (const id of ['copy', 'reactor', 'arch'] as const) {
      const r = w.rooms[id];
      for (let x = r.x; x < r.x + r.w; x++) assert.ok(w.solid(x, r.y + r.h));
      for (let y = r.y - 3; y < r.y + r.h + 2; y++) for (let x = r.x - 3; x < r.x + r.w + 3; x++) assert.notEqual(w.get(x, y), LAVA);
    }
    for (let x = 0; x < W; x++) assert.equal(w.get(x, TRACKS[1] - 1), AIR);
    assert.ok(w.storm.bolts.every((b) => b.filter(([x, y]) => w.get(x, y) === ORE + ID['Solid lightning']).length >= 4));
    assert.ok(w.t.includes(CLOUD) && w.t.includes(LAVA));
  }
});

test('lava costs one hit and throws the machine ashore, unless it is the Cart', () => {
  for (const cart of [false, true]) {
    const g = fresh();
    hall(g);
    for (let x = 144; x < 156; x++) for (let d = 0; d < 2; d++) g.world.set(x, 3150 + d, LAVA);
    if (cart) g.p.look.m = 'hat';
    g.jump(147, 3149);
    ready(g);
    const hits = run(g, 4).filter((e) => e.e === 'hit').length;
    assert.equal(hits > 0, !cart);
    assert.ok(hits <= 2, `${hits} hits`);
    if (!cart) assert.ok(g.p.x < 144.5 || g.p.x > 155.5, `still in the pool at ${g.p.x}`);
  }
});

test('lava flows into a tunnel, but not far', () => {
  const g = fresh();
  hall(g);
  g.world.set(150, 3150, LAVA);
  for (let x = 151; x < 260; x++) g.world.t[3150 * W + x] = AIR;
  g.world.set(151, 3150, RED);
  g.world.dig(151, 3150);
  let n = 0;
  for (let x = 150; x < 260; x++) if (g.world.get(x, 3150) === LAVA) n++;
  assert.ok(n > 5 && n < 45, `${n} blocks`);
});

test('a slime follows heat, loses a cool machine, and splits in two', () => {
  const g = fresh();
  hall(g);
  const s = add(g, 'slime', 158, 3150);
  g.cool = 60;
  for (let k = 0; k < 120; k++) { g.warm = 3; run(g, 1 / 60); }
  assert.ok(Math.abs(s.x - 158) < 2.5);
  g.cool = 0;
  for (let k = 0; k < 150 && Math.abs(s.x - g.p.x) > 3; k++) { g.warm = 3; run(g, 1 / 60); }
  assert.ok(s.x < 156);
  g.strike(s, 999);
  assert.equal(g.foes.filter((f) => f.kind === 'slimelet').length, 2);
});

test('the frozen storm wakes up after all six bolts have been mined', () => {
  const g = fresh();
  ready(g);
  const { bolts } = g.world.storm, id = ORE + ID['Solid lightning'];
  const mine = (b: [number, number][]) => { let n = 0; for (const [x, y] of b) { if (n === 3) return; if (g.world.get(x, y) !== id) g.world.set(x, y, id); g.p.cargo = {}; g['open'](x, y); n++; } };
  bolts.slice(0, 5).forEach(mine);
  assert.equal(g.p.storm, false);
  mine(bolts[5]);
  assert.equal(g.p.storm, true);
  g.jump(g.world.storm.x, g.world.storm.y);
  g.p.tripOn = true;
  let strikes = 0;
  for (let k = 0; k < 8; k++) strikes += run(g, 1).filter((e) => e.e === 'strike').length;
  assert.ok(strikes > 3);
});

test('things from the storm: a full battery, rain, and a hole', () => {
  const g = fresh();
  hall(g);
  g.p.power = 30;
  g.p.cargo = { [ID['Solid lightning']]: 1, [ID['Hanging rain']]: 1, [ID['Thunder in a jar']]: 1 };
  assert.ok(g.eat(ID['Solid lightning']));
  assert.equal(g.p.power, g.maxPower);
  assert.ok(g.eat(ID['Hanging rain']) && g.cool > 50);
  const hull = g.p.hull;
  assert.ok(g.eat(ID['Thunder in a jar']));
  assert.equal(g.world.get(150, 3150), AIR);
  assert.equal(g.p.hull, hull);
});

test('the plasma lance goes through a wall and everybody behind it', () => {
  const g = fresh();
  hall(g);
  for (let y = 3143; y < 3150; y++) g.world.set(154, y, RED);
  const a = add(g, 'slime', 157, 3150), b = add(g, 'slime', 160, 3150);
  a.mode = b.mode = 'stun'; a.t = b.t = 9;
  g.p.owned = ['plasma']; g.p.slots = ['plasma', null];
  run(g, 0.2, { fire: [true, false], aim: { x: 160, y: 3149.2 } });
  assert.equal(a.hp, FOES.slime.hp - WEAPONS.plasma.dmg);
  assert.equal(b.hp, FOES.slime.hp - WEAPONS.plasma.dmg);
});

test('the Archsorcerer: his shield only opens rod by rod, and he ends without a hat, not without a life', () => {
  const g = fresh(), r = g.world.rooms.arch;
  ready(g);
  g.jump(r.x + 6, r.y + r.h);
  ready(g);
  run(g, 0.3, { right: true });
  g.startFight();
  const f = g.foes.find((q) => q.kind === 'arch')!;
  for (let k = 0; k < 3; k++) {
    const before = f.hp;
    g.strike(f, 500);
    assert.equal(f.hp, before, 'the shield should hold');
    const rod = g.rods()[k];
    g.p.x = rod.x; g.p.y = rod.y; g.p.hull = 8;
    run(g, 0.1);
    assert.equal(f.home, k + 1);
    for (let n = 0; n < 20 && g.fight; n++) g.strike(f, 100);
    if (k < 2) assert.ok(Math.abs(f.hp - FOES.arch.hp * (1 - (k + 1) / 3)) < 1);
  }
  assert.ok(g.p.arch && !g.fight);
  assert.ok(g.p.machines.includes('hat'));
  assert.ok(g.foes.some((q) => q.kind === 'arch' && q.calm));
});

test('the Quiet Reactor: slimes out, rods in, then free power and lifts', () => {
  const g = fresh(), r = g.world.rooms.reactor;
  ready(g);
  g.jump(r.x + 8, r.y + r.h);
  run(g, 0.3, { right: true });
  for (const [n, k] of REACTOR) g.p.cargo[ID[n]] = k;
  assert.ok(g.slimesInReactor());
  assert.equal(g.startReactor(), false);
  g.foes = [];
  assert.ok(g.startReactor());
  g.lift('ship');
  g.lift('reactor');
  assert.equal(g.near, 'reactor');
  hall(g);
  g.p.power = 100;
  run(g, 5);
  assert.ok(g.p.power > 100);
});

test('Copy 17, Pilot Aster and Warden Kest each keep their promise', () => {
  const g = fresh();
  hall(g);
  g.p.cargo[ID['Moonmilk']] = 1;
  const full = g.cost(WEAPONS.plasma.price, 'plasma');
  assert.equal(g.treat17(), 'Moonmilk');
  assert.equal(g.cost(WEAPONS.plasma.price, 'plasma'), full / 2);
  g.p.cargo[ID['Superconductor']] = NET;
  assert.ok(g.catchAster());
  g.p.cargo = { [ID['Fused gold']]: 7 };
  assert.ok(g.airmail());
  assert.equal(g.p.store[ID['Fused gold']], 7);
  g.p.cargo = { [ID['Fused gold']]: 1 };
  assert.equal(g.airmail(), false);
  g.p.cargo = { [ID['Badge']]: BADGES };
  assert.ok(g.giveBadges());
});

test('the explored map packs small and comes back the same', () => {
  const g = fresh(), m = new Uint8Array(g.explored.length), back = new Uint8Array(m.length);
  for (let i = 0; i < m.length; i++) m[i] = (i % 97 < 13 || i > m.length - 5) ? 1 : 0;
  unpackMap(packMap(m), back);
  assert.deepEqual(back, m);
  assert.ok(packMap(g.explored).length < 400);
});
