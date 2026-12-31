import meta from './assets/meta.json';

const urls = import.meta.glob('./assets/*.png', { eager: true, import: 'default' }) as Record<string, string>;
export type Pic = HTMLImageElement;
export const IMG: Record<string, Pic> = {};
export const META = meta;
export type Prop = keyof typeof meta.props;
export type Sprite = keyof typeof meta.sprites;

export async function loadArt() {
  await Promise.all(Object.entries(urls).map(async ([path, url]) => {
    const im = new Image();
    im.src = url;
    await im.decode();
    IMG[path.split('/').pop()!.replace('.png', '')] = im;
  }));
}

export function prop(g: CanvasRenderingContext2D, name: Prop, x: number, y: number) {
  const [sx, sy, w, h] = meta.props[name];
  g.drawImage(IMG.props, sx, sy, w, h, Math.round(x), Math.round(y), w, h);
}
export const propSize = (name: Prop) => meta.props[name].slice(2) as [number, number];
/** Same, but standing on a floor and centred. */
export function stand(g: CanvasRenderingContext2D, name: Prop, x: number, floor: number) {
  const [w, h] = propSize(name);
  prop(g, name, x - w / 2, floor - h);
}

/** Creatures look right in the sheet when `right` is true for them. */
const FACES_RIGHT: Record<string, boolean> = { crab: false, spider: true, fish: true, bertha: true, ambrose: true, gnome: true, oldfish: true, mage: true, truffle: true, murmur: true, capling: true, sorcerer: false, bee: true, tansy: true, kest: true, conductor: true, fire: true, slime: true, slimelet: true, arch: false, copy: true, aster: true, golem: false, librarian: false, book: true, blank: true, cook: true };
export function sprite(g: CanvasRenderingContext2D, name: Sprite, frame: number, x: number, floor: number, left = false) {
  const [sy, w, h, n] = meta.sprites[name], i = ((Math.floor(frame) % n) + n) % n;
  g.save();
  g.translate(Math.round(x), Math.round(floor - h));
  if (left === FACES_RIGHT[name]) g.scale(-1, 1);
  g.drawImage(IMG.sprites, i * w, sy, w, h, -Math.round(w / 2), 0, w, h);
  g.restore();
}

export interface Look { m: string; v: number; d: string }
export const MW = meta.machine.w, MH = meta.machine.h;

/** The machine with its driver. (0, 0) is the top left of the 100 x 92 sprite, facing right. */
export function machine(g: CanvasRenderingContext2D, look: Look, frame: number, drill: { x: number; y: number; down: boolean; up?: boolean; turn: number } | null, empty = false) {
  const [wx, wy, ww, wh] = meta.machine.window, f = ((frame % 4) + 4) % 4;
  if (drill) {
    g.save();
    g.translate(drill.x, drill.y);
    if (drill.down || drill.up) g.rotate(drill.up ? -Math.PI / 2 : Math.PI / 2);
    g.drawImage(IMG.drill, (drill.turn % 4) * 34, 0, 34, 30, 0, -15, 34, 30);
    g.restore();
  }
  g.fillStyle = empty ? '#1c2636' : '#9fd8f0';
  g.fillRect(wx, wy, ww, wh);
  if (!empty) {
    g.fillStyle = '#c8ecfa';
    g.fillRect(wx, wy, ww, 5);
    const keys = Object.keys(meta.drivers), row = keys.indexOf(look.d), [n, w, h, cx] = meta.drivers[look.d as 'miner'];
    const sx = Math.max(0, cx - (ww >> 1)), sw = Math.min(ww, w - sx);
    g.drawImage(IMG.drivers, (Math.floor(frame / 6) % n) * 64 + sx, row * 56 + 56 - h + ({ miner: 4, witch: 13, mage: 4, golem: 2 }[look.d] ?? 0), sw, wh - 1, wx + Math.max(0, (ww >> 1) - cx), wy + 1, sw, wh - 1);
  }
  g.drawImage(IMG.machines, f * MW, (meta.machine.order.indexOf(look.m) * 3 + look.v) * MH, MW, MH, 0, 0, MW, MH);
}

export function driver(g: CanvasRenderingContext2D, d: string, frame: number) {
  const keys = Object.keys(meta.drivers), [n, w, h] = meta.drivers[d as 'miner'];
  g.drawImage(IMG.drivers, (frame % n) * 64, keys.indexOf(d) * 56 + 56 - h, w, h, Math.round(32 - w / 2), 56 - h, w, h);
}
