import { idle, type Input } from './sim.ts';

export type Action = 'use' | 'lamp' | 'scan' | 'ice' | 'rope' | 'map' | 'cargo' | 'pause';
/** Physical keys, so the layout of the keyboard does not matter. */
const HOLD: Record<string, 'left' | 'right' | 'up' | 'down'> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'up', ArrowUp: 'up', Space: 'up', KeyS: 'down', ArrowDown: 'down',
};
const TAP: Record<string, Action> = { KeyE: 'use', KeyF: 'lamp', KeyQ: 'scan', KeyR: 'ice', KeyH: 'rope', KeyM: 'map', Tab: 'cargo', Escape: 'pause', KeyP: 'pause' };
const PAD: [number, Action][] = [[2, 'use'], [3, 'lamp'], [4, 'scan'], [5, 'ice'], [8, 'map'], [9, 'pause'], [10, 'cargo']];

export class Controls {
  private held = new Set<string>();
  private buttons = [false, false];
  private mouse: { x: number; y: number } | null = null;
  private padWas: boolean[] = [];
  private names = new Map<string, string>();
  pad = false;
  /** True once the player uses a finger. Thumb stick and buttons are in touch.ts. */
  touch = matchMedia('(pointer: coarse)').matches;
  stick = { left: false, right: false, up: false, down: false };
  touchJets = false;
  touchFire: [boolean, boolean] = [false, false];
  onTouch: () => void = () => {};
  onAction: (a: Action) => void = () => {};
  onAny: () => void = () => {};
  menuOpen: () => boolean = () => false;

  constructor(canvas: HTMLCanvasElement) {
    const nav = navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } };
    nav.keyboard?.getLayoutMap?.().then((m) => { this.names = m; }).catch(() => {});
    addEventListener('pointerdown', (e) => { const t = e.pointerType !== 'mouse'; if (t !== this.touch) { this.touch = t; this.onTouch(); } }, true);
    addEventListener('pointerup', () => this.onAny(), true); // iPhones start sound on the way up
    addEventListener('keydown', (e) => {
      this.onAny();
      this.pad = false;
      if (this.touch && (HOLD[e.code] || TAP[e.code])) { this.touch = false; this.onTouch(); }
      const typing = e.target instanceof HTMLInputElement;
      if (typing && e.code !== 'Escape') return;
      const a = TAP[e.code];
      if (this.menuOpen()) { if (a === 'pause' || a === 'map' || a === 'cargo') { if (a !== 'cargo' || !e.shiftKey) { if (a === 'pause') { e.preventDefault(); this.onAction(a); } } } return; }
      if (HOLD[e.code] || a) e.preventDefault();
      if (HOLD[e.code]) this.held.add(e.code);
      if (a && !e.repeat) this.onAction(a);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.clear());
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; this.mouse = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerdown', (e) => { this.onAny(); if (e.pointerType !== 'mouse') return; this.pad = false; this.mouse = { x: e.clientX, y: e.clientY }; if (e.button === 0) this.buttons[0] = true; if (e.button === 2) this.buttons[1] = true; });
    addEventListener('pointerup', (e) => { if (e.button === 0) this.buttons[0] = false; if (e.button === 2) this.buttons[1] = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  clear() { this.held.clear(); this.buttons = [false, false]; this.touchJets = false; this.touchFire = [false, false]; Object.assign(this.stick, { left: false, right: false, up: false, down: false }); }

  /** Texts can say one thing for the keyboard and another for touch: [[Press {KeyE}|Tap the button]]. */
  words(text: string): string {
    return text.replace(/\[\[(.*?)\|(.*?)\]\]/g, (_, a, b) => (this.touch ? b : a)).replace(/\{(\w+)\}/g, (_, k) => this.key(k));
  }

  /** What is printed on the key, for example Z instead of W on a French keyboard. */
  key(code: string): string {
    const n = this.names.get(code);
    if (n) return n.toUpperCase();
    return code.replace('Key', '').replace('Arrow', '');
  }

  read(toWorld: (x: number, y: number) => { x: number; y: number }): Input {
    const i = idle();
    for (const c of this.held) if (HOLD[c]) i[HOLD[c]] = true;
    if (this.touch) {
      i.left ||= this.stick.left; i.right ||= this.stick.right; i.down ||= this.stick.down; i.up ||= this.stick.up || this.touchJets;
      i.fire = [...this.touchFire];
      return i;
    }
    i.fire = [this.buttons[0], this.buttons[1]];
    i.aim = this.mouse && !this.pad ? toWorld(this.mouse.x, this.mouse.y) : null;
    const g = navigator.getGamepads?.().find((p) => p && p.connected);
    if (g) {
      const b = (k: number) => !!g.buttons[k]?.pressed, ax = g.axes[0] ?? 0, ay = g.axes[1] ?? 0;
      const L = ax < -0.4 || b(14), R = ax > 0.4 || b(15), U = b(0) || ay < -0.6 || b(12), D = ay > 0.6 || b(13);
      if (L || R || U || D || b(6) || b(7)) this.pad = true;
      i.left ||= L; i.right ||= R; i.up ||= U; i.down ||= D;
      if (this.pad) { i.fire = [i.fire[0] || b(7), i.fire[1] || b(6)]; i.aim = null; }
    }
    return i;
  }

  /** Gamepad buttons that count once per press. In menus the pad moves the focus. */
  poll() {
    const g = navigator.getGamepads?.().find((p) => p && p.connected);
    if (!g) return;
    const now = g.buttons.map((b) => b.pressed), ay = g.axes[1] ?? 0, ax = g.axes[0] ?? 0;
    now[20] = ay < -0.6; now[21] = ay > 0.6; now[22] = ax < -0.6; now[23] = ax > 0.6;
    const hit = (k: number) => now[k] && !this.padWas[k];
    if (now.some((v, k) => v && !this.padWas[k])) { this.pad = true; this.onAny(); }
    if (this.menuOpen()) {
      const all = [...document.querySelectorAll<HTMLElement>('#panel button:not(:disabled), #panel input')], at = all.indexOf(document.activeElement as HTMLElement);
      const go = hit(13) || hit(15) || hit(21) || hit(23) ? 1 : hit(12) || hit(14) || hit(20) || hit(22) ? -1 : 0;
      if (go && all.length) { const el = all[(at + go + all.length) % all.length]; el.focus(); el.scrollIntoView({ block: 'nearest' }); }
      if (hit(0)) (document.activeElement as HTMLElement | null)?.click?.();
      if (hit(1) || hit(9)) this.onAction('pause');
    } else for (const [k, a] of PAD) if (hit(k)) this.onAction(a);
    this.padWas = now;
  }
}
