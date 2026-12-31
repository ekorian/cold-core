import '@fontsource/jersey-10/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import './style.css';
import { loadArt } from './art.ts';
import { Sound } from './audio.ts';
import { FURNACE, SHIP_X } from './data.ts';
import { Controls } from './input.ts';
import { Renderer } from './render.ts';
import { Game, idle, newProgress, type Ev } from './sim.ts';
import { UNLOCK } from './story.ts';
import { TouchPad } from './touch.ts';
import { gearIcon, UI } from './ui.ts';

const SAVE = 'cold-core-save-1';
const store = {
  get: () => { try { return localStorage.getItem(SAVE); } catch { return null; } },
  set: (v: string) => { try { localStorage.setItem(SAVE, v); return true; } catch { return false; } },
};

async function boot() {
  await Promise.all([loadArt(), document.fonts.load('20px "Jersey 10"'), document.fonts.load('500 16px "Barlow"')]);
  const canvas = document.querySelector('#view') as HTMLCanvasElement;
  const sound = new Sound(), keys = new Controls(canvas), ui = new UI(keys, sound), view = new Renderer(canvas);
  try { sound.muted = localStorage.getItem('cold-core-mute') === '1'; } catch { /* storage is off */ }

  const pad = new TouchPad(keys);
  const touchMode = () => { document.body.classList.toggle('touch', keys.touch); view.resize(); };
  keys.onTouch = touchMode;
  touchMode();

  let game: Game, playing = false, sinceSave = 0, warned = false, pendingDock = false, truth = false;
  const load = (): Game | null => { const s = store.get(); if (!s) return null; try { return Game.load(s); } catch (e) { console.warn('The saved game could not be read', e); return null; } };
  const save = () => { if (!playing) return; sinceSave = 0; if (!store.set(game.save()) && !warned) { warned = true; ui.say(null, 'This browser does not let the game save. Progress is lost when you close the page.'); } };

  const saved = load();
  game = saved ?? new Game(newProgress(7));
  view.reset(game);
  const enter = (g: Game) => {
    game = g; playing = true;
    ui.attach(g); view.reset(g); ui.close(); g.events = [];
    if (g.p.over) ui.over();
    if (!g.p.said.includes('wake')) { g.say('wake'); g.say('wake2'); }
    save();
  };
  ui.onNew = (seed) => enter(new Game(newProgress(seed)));
  ui.onContinue = () => enter(playing ? game : load() ?? new Game(newProgress(7)));
  ui.onSave = save;
  ui.onBefore = () => { try { localStorage.setItem(SAVE + '-before', game.save()); } catch { /* storage is full or off */ } };
  ui.onBack = () => { try { const s = localStorage.getItem(SAVE + '-before'); if (s) { enter(Game.load(s)); return true; } } catch { /* storage is off */ } return false; };
  keys.menuOpen = () => ui.open !== null;
  keys.onAny = () => sound.start();
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (playing && !ui.open) ui.pause(); } });

  const use = () => {
    const n = game.near;
    if (n === 'ship') { if (game.ground) ui.ship('sell'); } else if (n === 'garden') ui.ambrose(); else if (n === 'bertha') ui.bertha(); else if (n === 'camp') ui.camp(); else if (n === 'murmur') ui.murmur(); else if (n === 'truffle') ui.truffle(); else if (n === 'door') { if (!game.openDoor()) ui.say(null, 'Sealed. You need an access key on board. They are stuck in the walls of Hull Nine.'); } else if (n && n in ui.ark) ui.ark[n as keyof typeof ui.ark](); else if (n === 'locker') game.openLocker();
  };
  keys.onAction = (a) => {
    if (ui.open) { ui.back(); return; }
    if (a === 'use') use();
    else if (a === 'lamp') game.lampSwitch();
    else if (a === 'ice') { if (!game.breatheIce() && game.has('oxygen')) ui.say(null, game.p.cargo[1] ? 'Your oxygen is already full.' : 'No water ice on board.'); } else if (a === 'scan') { if (!game.useScanner()) ui.say(null, game.p.parts.scanner ? 'Nothing in range, or no power.' : 'No scanner fitted. The ship sells one once you reach the Brine Dark.'); } else if (a === 'rope') { if (game.p.y > 1 && !game.docked) ui.rope(); } else if (a === 'map') ui.map();
    else if (a === 'cargo') ui.cargo();
    else ui.pause();
  };

  const hear = (e: Ev) => {
    if (keys.touch && (e.e === 'hit' || e.e === 'boom')) navigator.vibrate?.(e.e === 'hit' ? 70 : 140);
    view.event(e, game);
    sound.event(e);
    if (e.e === 'radio') ui.radio(e.key);
    else if (e.e === 'gauge') ui.gauge(e.g);
    else if (e.e === 'note') ui.say(null, e.text);
    else if (e.e === 'unlock') { ui.say(null, UNLOCK[e.id]); save(); } else if (e.e === 'boss') { ui.boss(e.kind, e.what); save(); } else if (e.e === 'dead') { view.snap(game); ui.printed(e.why); save(); } else if (e.e === 'end') { ui.theEnd(e.at); save(); } else if (e.e === 'log') ui.log(e.n); else if (e.e === 'over') { save(); ui.over(); } else if (e.e === 'memory') { ui.scene(e.n); save(); } else if (e.e === 'truth') truth = true; else if (e.e === 'dock') pendingDock = true;
  };

  const LABEL = { ship: 'Open the ship', garden: 'Talk to Old Ambrose', bertha: 'Talk to Bertha', camp: 'Camp Tallow', murmur: 'Talk to Murmur', truffle: 'Talk to Old Truffle', other: 'Look inside', tansy: 'Talk to Tansy', quarters: 'Deck 9 Quarters', kest: 'Talk to Warden Kest', graves: 'Look around', hive: 'Talk to Accountant Two', door: 'Open the sealed door', train: 'Board the Night Train', copy: 'Talk to Copy 17', reactor: 'The Quiet Reactor', arch: 'Talk to the Archsorcerer', aster: 'Talk to Pilot Aster', reading: 'Talk to the Librarian', memory: 'Look into the glass', tree: 'The old tree', one: 'Talk to Copy 1', chair: 'The chair', mint: 'Talk to a Blank', cabin: 'Cabin Zero', well: 'Look into the well', nodoor: 'Knock on the door', locker: 'Open the locker' };
  let last = performance.now(), left = 0, bellAt = 0;
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    keys.poll();
    const run = playing && !ui.open;
    if (run) {
      left += dt;
      const input = keys.read((x, y) => view.toWorld(x, y));
      for (let n = 0; left >= 1 / 60 && n < 6; n++) {
        left -= 1 / 60;
        const y = game.p.y;
        game.step(input);
        if (Math.abs(game.p.y - y) > 20) view.snap(game);
        const seen = game.events;
        game.events = [];
        seen.forEach(hear);
        if (ui.open) break;
      }
      if (left > 0.1) left = 0;
      if ((sinceSave += dt) > 8) save();
      if (pendingDock) { pendingDock = false; save(); }
      if (truth && !ui.open && game.docked) { truth = false; ui.truth(); }
    } else if (!playing) { game.p.x = saved ? game.p.x : SHIP_X - 7; if (!saved) game.step(idle()); game.events = []; }
    const goal = playing ? game.goal() : null, near = run && game.ground ? game.near : null;
    view.draw(game, dt, near && !keys.touch ? `${keys.pad ? 'X' : keys.key('KeyE')}: ${LABEL[near]}` : null, goal && goal.x !== undefined && game.has('depth') ? { x: goal.x, y: goal.y! } : null);
    const p = game.p;
    pad.update({
      on: run && keys.touch, near: near ? LABEL[near] : null, ice: game.has('oxygen') && !!p.cargo[1] && p.oxygen < game.maxOxygen - 15, scan: p.parts.scanner > 0 && p.y > 1, lamp: p.y > 20 ? p.lamp : null,
      rope: p.y > 40 && !game.docked && p.power < game.maxPower * 0.25, cargo: game.has('cargo'), map: game.has('depth'), guns: p.slots.map((k) => (k ? gearIcon(k) : null)), gunKey: p.slots.join(),
    });
    if (run && p.y > FURNACE - 20 && Math.floor(game.time / 9) !== bellAt) { bellAt = Math.floor(game.time / 9); if (bellAt % 5 === 0) sound.toll(Math.max(0.03, 0.2 - Math.abs(p.y - 3850) / 6000)); }
    sound.loop(run && game.dig.dir !== null, run && game.jets, game.dig.k);
    if (playing) { ui.hud(goal!.text); ui.tick(run || ui.open === 'talk' ? dt : 0); }
    requestAnimationFrame(loop);
  };
  document.querySelector('#loading')?.remove();
  ui.title(!!saved);
  requestAnimationFrame(loop);

  // for tests and for the curious: open the console and type coldcore.game
  Object.assign(window, { coldcore: { get game() { return game; }, ui, view, keys, save } });
}
if (location.protocol.startsWith('http')) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: './manifest.webmanifest' }));
void boot();
