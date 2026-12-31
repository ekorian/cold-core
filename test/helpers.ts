import { Game, idle, newProgress, type Ev, type Input } from '../src/sim.ts';
import { AIR, ROCK } from '../src/world.ts';

export const fresh = (seed = 11) => new Game(newProgress(seed));
export const run = (g: Game, seconds: number, keys: Partial<Input> = {}) => {
  const seen: Ev[] = [];
  for (let k = 0; k < seconds * 60; k++) { g.step({ ...idle(), ...keys }); seen.push(...g.events.splice(0)); }
  return seen;
};
/** Clears a box and puts the machine on its floor. */
export const cave = (g: Game, x: number, y: number, w = 12, h = 6, fill = AIR) => {
  for (let cy = y - h - 1; cy <= y; cy++) for (let cx = x - w / 2 - 1; cx <= x + w / 2; cx++) g.world.set(cx, cy, cy === y || cy < y - h || cx < x - w / 2 || cx === x + w / 2 ? ROCK : fill);
  g.jump(x, y);
};
export const deep = (g: Game) => { g.p.tripOn = true; g.p.gauges.push('power', 'depth', 'cargo', 'oxygen', 'hull', 'heat'); };
