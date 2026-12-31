import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { WALL } from '../src/data.ts';
import { Bot } from './bot.ts';

/** A scripted player has to finish these worlds with the normal buttons, without getting trapped. */
export function finish(seeds: number[]) {
  for (const seed of seeds) {
    test(`a scripted player finishes world ${seed}`, () => {
      const b = new Bot(seed);
      const done = b.run(260, (g) => { if (!g.p.camp && g.near === 'camp') g.repairCamp(); return g.p.said.includes('deck'); });
      const minutes = b.frames / 3600;
      assert.ok(done, `stopped at ${b.g.p.record} m`);
      assert.equal(b.trapped, 0);
      assert.ok(b.g.p.record >= WALL - 8 && b.g.p.fish && b.g.p.ribs);
      assert.ok(b.deaths.length <= 6, `lost ${b.deaths.length} copies`);
      assert.ok(minutes > 50 && minutes < 240, `took ${minutes.toFixed(0)} minutes`);
    });
  }
}
