import type { Action, Controls } from './input.ts';

const DEAD = 13; // how far the thumb has to move, in CSS pixels
const REACH = 46;

const svg = (body: string) => `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${body}</svg>`;
/** Small pixel pictures for the round buttons. */
const ART: Record<string, string> = {
  jets: svg('<path d="M5 0h2v1h1v1h1v1h1v2H8V4H7v4H5V4H4v1H2V3h1V2h1V1h1zM4 9h4v1H7v2H5v-2H4z"/>'),
  lamp: svg('<path d="M4 1h4v1h1v4H8v1H7v1H5V7H4V6H3V2h1zM5 9h2v2H5zM0 3h2v1H0zM10 3h2v1h-2zM1 0h1v1H1zM10 0h1v1h-1z"/>'),
  map: svg('<path d="M1 2h3v8H1zM5 1h2v8H5zM8 2h3v8H8z"/>'),
  cargo: svg('<path d="M4 1h4v2H7V2H5v1H4zM2 3h8v1h1v6h-1v1H2v-1H1V4h1zM5 6v1h2V6z" fill-rule="evenodd"/>'),
  pause: svg('<path d="M3 2h2v8H3zM7 2h2v8H7z"/>'),
  ice: svg('<path d="M5 0h2v2h1v1H7v2h2V4h1v1h2v2h-2v1H9V7H7v2h1v1H7v2H5v-2H4V9h1V7H3v1H2V7H0V5h2V4h1v1h2V3H4V2h1z"/>'),
  scan: svg('<path d="M4 1h3v1h1v1h1v3H8v1h1v1h1v1h1v2h-1v-1H9V9H8V8H7v1H4V8H3V7H2V4h1V3h1zM4 4v2h1v1h2V6h1V4H7V3H5v1z" fill-rule="evenodd"/>'),
  rope: svg('<path d="M5 0h2v5H5zM3 5h2v1h2V5h2v4H8v2H4V9h1v1h2V8H3z"/>'),
};

const LABEL: Record<string, string> = { jets: 'Jets', lamp: 'Lamp', map: 'Map', cargo: 'Inventory', pause: 'Pause', ice: 'Use water ice as air', scan: 'Scanner', rope: 'Rescue rope' };

/** Thumb stick and buttons for phones and tablets. Weapons aim by themselves. */
export class TouchPad {
  readonly root = document.createElement('div');
  private readonly stick = document.createElement('div');
  private readonly knob = document.createElement('i');
  private readonly use = document.createElement('button');
  private readonly guns: HTMLButtonElement[] = [];
  private readonly small: Partial<Record<Action, HTMLButtonElement>> = {};
  private readonly keys: Controls;
  private shown = '';

  constructor(keys: Controls) {
    this.keys = keys;
    this.root.id = 'touch';
    this.root.hidden = true;
    this.stick.className = 'stick';
    this.stick.append(this.knob);
    const zone = document.createElement('div');
    zone.className = 'zone';
    this.thumb(zone);
    const right = document.createElement('div');
    right.className = 'right';
    for (const k of [1, 0] as const) {
      const b = this.button('gun', '', k ? 'Right weapon' : 'Left weapon');
      this.hold(b, (on) => { keys.touchFire[k] = on; });
      this.guns[k] = b;
      right.append(b);
    }
    const jets = this.button('jets', ART.jets, LABEL.jets);
    this.hold(jets, (on) => { keys.touchJets = on; });
    right.append(jets);
    const bar = document.createElement('div');
    bar.className = 'actions';
    for (const a of ['scan', 'ice', 'lamp', 'rope', 'cargo', 'map', 'pause'] as Action[]) {
      const b = this.button('small ' + a, ART[a], LABEL[a]);
      b.addEventListener('click', () => keys.onAction(a));
      this.small[a] = b;
      if (a === 'pause') this.root.append(b); else bar.append(b);
    }
    this.use.type = 'button';
    this.use.className = 'btn go use';
    this.use.hidden = true;
    this.use.addEventListener('click', () => keys.onAction('use'));
    this.root.append(zone, this.stick, right, bar, this.use);
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    document.body.append(this.root);
  }

  private button(cls: string, html: string, label: string) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tb ' + cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    return b;
  }

  private hold(b: HTMLElement, set: (on: boolean) => void) {
    const up = () => { set(false); b.classList.remove('on'); };
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.keys.onAny(); set(true); b.classList.add('on'); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up);
  }

  /** The stick appears wherever the left thumb lands. */
  private thumb(zone: HTMLElement) {
    let id = -1, ox = 0, oy = 0;
    const s = this.keys.stick;
    const stop = () => { id = -1; s.left = s.right = s.up = s.down = false; this.stick.classList.remove('on'); this.stick.style.cssText = ''; this.knob.style.transform = ''; };
    zone.addEventListener('pointerdown', (e) => {
      if (id >= 0) return;
      e.preventDefault();
      this.keys.onAny();
      id = e.pointerId; ox = e.clientX; oy = e.clientY;
      zone.setPointerCapture(id);
      this.stick.style.left = ox + 'px'; this.stick.style.top = oy + 'px'; this.stick.style.bottom = 'auto';
      this.stick.classList.add('on');
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, REACH / d);
      this.knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const far = d > DEAD, ax = Math.abs(dx) / d, ay = Math.abs(dy) / d;
      // straight down or up is easy to hit, the diagonals are narrower
      s.left = far && dx < 0 && ax > 0.45; s.right = far && dx > 0 && ax > 0.45;
      s.down = far && dy > 0 && ay > 0.6; s.up = far && dy < 0 && ay > 0.6;
      if (d > REACH * 1.6) { ox += dx * (1 - (REACH * 1.6) / d); oy += dy * (1 - (REACH * 1.6) / d); this.stick.style.left = ox + 'px'; this.stick.style.top = oy + 'px'; }
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId === id) stop(); });
  }

  /** Shows only the buttons that do something right now. */
  update(o: { on: boolean; near: string | null; ice: boolean; scan: boolean; lamp: boolean | null; rope: boolean; cargo: boolean; map: boolean; guns: (HTMLCanvasElement | null)[]; gunKey: string }) {
    const key = JSON.stringify([o.on, o.near, o.ice, o.scan, o.lamp, o.rope, o.cargo, o.map, o.gunKey]);
    if (key === this.shown) return;
    this.shown = key;
    this.root.hidden = !o.on;
    this.use.hidden = !o.near;
    this.use.textContent = o.near ?? '';
    this.small.ice!.hidden = !o.ice;
    this.small.scan!.hidden = !o.scan;
    this.small.rope!.hidden = !o.rope;
    this.small.cargo!.hidden = !o.cargo;
    this.small.map!.hidden = !o.map;
    this.small.lamp!.hidden = o.lamp === null;
    this.small.lamp!.classList.toggle('off', o.lamp === false);
    o.guns.forEach((c, k) => { this.guns[k].hidden = !c; if (c) this.guns[k].replaceChildren(c); });
  }
}
