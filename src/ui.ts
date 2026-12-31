import { driver, IMG, machine, META, MH, MW, sprite, stand } from './art.ts';
import { SKY, TALK_LOGS, BADGES, BORON, COINS, ENDINGS, HEATED, NULLED, type Ending, type Perk, OVERDUE, SHARDS, SKILLS, TUNGSTEN, type Skill, CAMP_REPAIR, DRIVERS, FOES, GAUGES, GIFT, H, ID, ITEMS, LINING, MACHINES, MOODS, NET, PER_SLOT, QUARTERS, REACTOR, REBREATHER, RIBS, SHIP_X, SILK, SPELLS, START, TASTY, TREAT, UPGRADES, W, WEAPONS, WORDS, WORKERS, ZONES,
  type DriverId, type Gauge, type MachineId, type Part, type Spell, type WeaponId, } from './data.ts';
import type { Controls } from './input.ts';
import { BOSSES, type Game } from './sim.ts';
import type { Sound } from './audio.ts';
import { AFTER, CABIN, CHAIR, ENDING_TEXT, FROST_WALL, MINT, ONE, OVER, ROOF, AMBROSE, ARCH, ASTER, BEES, BERTHA, CONDUCTOR, COPY17, DECK_5, FISH_BEATEN, FURNACE_DOOR, BENCH, FIRST_MEMORY, INTO_GLASS, LIBRARIAN, MEMORIES, GRAVES, KEST, KEST_BADGES, LOGS, MURMUR, NAMES, OKONJO, OTHER, PRINTED, RADIO, REACTOR_TEXT, TANSY, TRUFFLE, TRUTH, type Face } from './story.ts';
import { AIR, BRINE, DEAD, FLESH, CLOUD, FROST, GROWTH, HOT, LAVA, PRESS, WAX } from './world.ts';

const $ = (q: string) => document.querySelector(q) as HTMLElement;
type Kid = Node | string | null | false | undefined;
function el(tag: string, attrs: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') e.addEventListener('click', v as () => void);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, String(v));
  }
  e.append(...kids.filter((k): k is Node | string => !!k || k === ''));
  return e;
}
const num = (n: number) => n.toLocaleString('en-US');
const btn = (text: string, on: () => void, o: { go?: boolean; off?: boolean } = {}) => el('button', { class: 'btn' + (o.go ? ' go' : ''), type: 'button', disabled: o.off, on }, text);
const face = (f: Face) => el('div', { class: 'face', style: `background-image:url(${IMG.portraits.src});background-position:${(META.portraits.indexOf(f) / (META.portraits.length - 1)) * 100}% 0`, role: 'img', 'aria-label': NAMES[f] });
function itemIcon(id: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 32; c.className = 'item';
  c.getContext('2d')!.drawImage(IMG.items, id * 40 + 4, 40, 32, 32, 0, 0, 32, 32);
  return c;
}
/** Picture of a weapon, a machine part or a tool. */
export function gearIcon(name: WeaponId | Part | 'rebreather' | 'ribs' | 'lining' | 'boron' | 'tungsten' | 'heated' | 'nulled' | 'coin', big = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 32; c.className = big ? 'item big' : 'item';
  c.getContext('2d')!.drawImage(IMG.gear, META.gear.indexOf(name) * 32, 0, 32, 32, 0, 0, 32, 32);
  return c;
}
const PARTS: Record<Part, string> = { drill: 'Drill', hull: 'Hull', oxygen: 'Oxygen', battery: 'Battery', cargo: 'Cargo', lamp: 'Lamp', jets: 'Jets', scanner: 'Scanner' };

interface Say { who: Face; text: string; opts: { label: string; off?: boolean; go?: () => void; main?: boolean }[] }

export class UI {
  game!: Game;
  open: null | 'title' | 'ship' | 'log' | 'talk' | 'map' | 'pause' | 'printed' | 'cargo' = null;
  private tab = 'sell';
  private wait: { who: Face | null; text: string }[] = [];
  private toastFree = 0;
  private bars = new Map<Gauge, HTMLElement>();
  private idleLine = 0;
  private escape: () => void = () => {};
  onNew: (seed: number) => void = () => {};
  onContinue: () => void = () => {};
  onSave: () => void = () => {};
  /** Keeps a copy of the game from just before the choice, and brings it back. */
  onBefore: () => void = () => {};
  onBack: () => boolean = () => false;
  private readonly keys: Controls;
  private readonly sound: Sound;

  constructor(keys: Controls, sound: Sound) {
    this.keys = keys;
    this.sound = sound;
    // on a phone the messages sit right under the gauges, however many there are
    new ResizeObserver(() => document.body.style.setProperty('--gauges', `${Math.max($('#bars').offsetHeight, $('#info').offsetHeight)}px`)).observe($('#bars'));
  }

  attach(g: Game) {
    this.game = g;
    this.bars.clear();
    this.wait = [];
    for (const q of ['#bars', '#info', '#guns', '#toasts']) $(q).replaceChildren();
    this.last = {};
    $('#hud').hidden = false;
  }

  private show(kind: NonNullable<UI['open']>, cls: string, box: HTMLElement, escape: () => void) {
    this.open = kind;
    this.escape = escape;
    const p = $('#panel');
    p.className = cls;
    p.replaceChildren(box);
    p.hidden = false;
    this.keys.clear();
    if (this.keys.touch) return; // no focus ring under a finger
    (box.querySelector('[data-focus], .btn.go:not(:disabled)') as HTMLElement ?? box.querySelector('button:not(:disabled)') as HTMLElement)?.focus({ preventScroll: true });
  }
  close() { this.open = null; $('#panel').hidden = true; $('#panel').replaceChildren(); (document.activeElement as HTMLElement | null)?.blur?.(); }
  back() { this.escape(); }

  // ---- gauges
  private last: Record<string, string> = {};
  private put(key: string, value: string, set: (v: string) => void) { if (this.last[key] !== value) { this.last[key] = value; set(value); } }

  hud(gps: string) {
    const g = this.game, p = g.p, home = g.home;
    this.put('bright', String(p.y > SKY), (v) => document.body.classList.toggle('bright', v === 'true')); // white clouds need a dark strip behind the numbers
    const bar = (k: Gauge, c: string, share: number, text: string, mark: number | null, low: boolean) => {
      if (!g.has(k)) return;
      let e = this.bars.get(k);
      if (!e) {
        e = el('div', { class: 'bar new', style: `--c:${c}` }, el('span', {}, el('em', { style: 'font-style:normal' }, GAUGES[k].name), el('em', { style: 'font-style:normal' })), el('div', { class: 't' }, el('div', { class: 'f' }), mark === null ? null : el('div', { class: 'm', title: 'What the way home costs' })));
        this.bars.set(k, e);
        $('#bars').append(e);
      }
      const q = e;
      this.put(k + 't', text, (v) => { q.querySelectorAll('em')[1].textContent = v; });
      this.put(k + 'f', share.toFixed(3), (v) => { (q.querySelector('.f') as HTMLElement).style.transform = `scaleX(${v})`; });
      this.put(k + 'l', String(low), () => q.classList.toggle('low', low));
      if (mark !== null) this.put(k + 'm', (mark * 100).toFixed(1), (v) => { (q.querySelector('.m') as HTMLElement).style.left = v + '%'; (q.querySelector('.m') as HTMLElement).hidden = mark < 0.02; });
    };
    const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    bar('power', '#ffd84a', p.power / g.maxPower, String(Math.ceil(p.power)), home.power, p.power / g.maxPower < home.power + 0.05 && p.y > 5);
    bar('oxygen', '#7fd4f4', p.oxygen / g.maxOxygen, p.oxygen > 0 ? mmss(p.oxygen) : `${Math.max(0, Math.ceil(15 - g.gasp))} s left`, home.oxygen, p.oxygen / g.maxOxygen < home.oxygen + 0.05 && p.y > 5);
    if (g.has('heat')) {
      const out = p.mood === 'warm' && g.zone < 5 ? -12 : ZONES[g.zone].temp, hull = p.y < 1 ? 14 : p.power > 0 ? 14 : Math.round(14 + (out - 14) * Math.min(1, g.freeze / 12));
      bar('heat', '#ff9a5a', (hull + 80) / 110, this.keys.touch ? `${String(hull).replace('-', '−')}°` : `${String(hull).replace('-', '−')}°, outside ${String(p.y < 1 ? -70 : out).replace('-', '−')}°`, null, hull < -20 || hull > 60);
    }
    bar('rad', '#a3cc3a', p.rad - Math.floor(p.rad), `${p.rad.toFixed(1)} Sv${p.rad >= 1 ? `, ${Math.floor(p.rad)} off the hull` : ''}`, null, p.rad >= 1);
    if (g.has('hull')) {
      let e = this.bars.get('hull');
      if (!e) { e = el('div', { class: 'bar new' }, el('span', {}, GAUGES.hull.name), el('div', { class: 'pips' })); this.bars.set('hull', e); $('#bars').append(e); }
      const q = e;
      this.put('hull', p.hull + '/' + g.maxHull, () => { q.lastElementChild!.replaceChildren(...Array.from({ length: g.maxHull }, (_, i) => el('i', { class: i < p.hull ? 'on' : '' }))); q.classList.toggle('low', p.hull === 1); });
    }
    const info = $('#info'), row = (k: string, cls: string, v: string) => this.put('i' + k, v, () => { let e = info.querySelector(`[data-k=${k}]`); if (!e) { e = el('div', { class: cls, 'data-k': k, style: `order:${['depth', 'zone', 'signal', 'cr', 'cargo'].indexOf(k)}` }); info.append(e); } e.textContent = v; });
    if (g.has('depth')) { row('depth', 'big', `${num(g.depth)} m`); row('zone', 'zone', p.y < 1 ? 'The surface' : g.inGate() ? 'Dead Air' : g.inCrush() ? 'The Crush' : g.world.inCap(p.x, p.y - 1) ? 'The Great Cap' : p.y > 2200 && g.world.inHive(p.x, p.y - 1) ? 'The Honey Works' : p.y > 3000 && g.world.inStorm(p.x, p.y - 1) ? 'The Frozen Storm' : p.y > 5905 ? 'Somewhere else' : ZONES[g.zone].name); }
    if (g.has('signal') && p.y > 1) row('signal', 'signal', `Signal ${Math.min(99, Math.round(8 + (p.y / 6000) * 91))}%`);
    else info.querySelector('[data-k=signal]')?.remove(), delete this.last.isignal;
    if (g.has('credits')) row('cr', 'cr', `${num(p.credits)} credits`);
    if (g.has('cargo')) row('cargo', g.usedSlots >= g.maxSlots ? 'cr' : '', `Cargo ${g.usedSlots} of ${g.maxSlots}`);
    this.put('goal', this.keys.words(gps), (v) => { $('#goal').textContent = v; });
    if (g.has('weapons')) this.put('guns', p.slots.join() + this.keys.pad, () => $('#guns').replaceChildren(...p.slots.map((s, i) => el('div', { title: s ? WEAPONS[s].name : '' }, el('kbd', {}, this.keys.pad ? ['RT', 'LT'][i] : ['Left', 'Right'][i]), s ? gearIcon(s) : 'Empty'))));
    const b = g.foes.find((f) => BOSSES.includes(f.kind));
    $('#boss').hidden = !g.fight || !b;
    if (g.fight && b) { this.put('boss', FOES[b.kind].name, (v) => { $('#boss b').textContent = v; }); $('#boss s').style.transform = `scaleX(${Math.max(0, b.hp / FOES[b.kind].hp)})`; }
  }

  // ---- radio
  say(who: Face | null, text: string) { if (this.wait.length < 5) this.wait.push({ who, text: this.keys.words(text) }); }
  radio(key: string) { if (RADIO[key]) this.say('iris', RADIO[key]); }
  gauge(g: Gauge) { this.say('iris', GAUGES[g].line); }
  tick(dt: number) {
    this.toastFree -= dt;
    if (!this.wait.length || this.toastFree > 0) return;
    const t = this.wait.shift()!, e = el('div', { class: 'toast' + (t.who ? '' : ' note') }, t.who && face(t.who), el('div', {}, t.who && el('b', {}, NAMES[t.who]), t.text));
    const time = 2.2 + t.text.length * 0.045;
    this.toastFree = this.wait.length ? time * 0.75 : 1.2;
    const box = $('#toasts');
    while (box.children.length > (this.keys.touch ? 0 : 1)) box.firstChild!.remove();
    box.append(e);
    document.body.classList.add('talking');
    setTimeout(() => { e.remove(); document.body.classList.toggle('talking', box.children.length > 0); }, time * 1000);
  }

  // ---- conversations
  talk(s: Say) {
    const leave = s.opts.find((o) => !o.go) ?? s.opts[s.opts.length - 1];
    const pick = (o: Say['opts'][number]) => { if (o.go) o.go(); else this.close(); };
    this.show('talk', 'low', el('div', { class: 'box talk', role: 'dialog', 'aria-label': NAMES[s.who] }, face(s.who), el('div', {}, el('b', {}, NAMES[s.who]), el('p', {}, s.text)),
      el('div', { class: 'opts' }, ...s.opts.map((o, i) => btn(o.label, () => pick(o), { go: o.main ?? (i === 0 && !o.off), off: o.off })))), () => pick(leave));
  }

  ambrose() {
    const g = this.game, p = g.p, first = !p.said.includes('ambrose');
    if (p.rider || p.ambrose) { this.talk({ who: 'ambrose', text: `A gnome holds up a sign: "${p.rider ? 'Gone up on the roof. Yours.' : 'Gone home. Mind the tulips.'} The tea is where it always is."`, opts: [{ label: 'Have some tea: fills your oxygen', off: p.tea === p.trips, go: () => { g.tea(); this.sound.coins(); this.close(); } }, { label: 'Thank the gnome', main: p.tea === p.trips }] }); return; }
    const again = (text: string): void => {
      const li = ID['Lithium'], bug = ID['Frozen bug'], ripe = p.plants.some((q) => q.trip <= p.trips), full = p.plants.length >= 3;
      const opts: (Say['opts'][number] | false | 0 | undefined)[] = [
        { label: p.tea === p.trips ? 'Tea (one pot per trip)' : 'Have some tea: fills your oxygen', off: p.tea === p.trips, go: () => { g.tea(); this.sound.coins(); again('It is mostly air. That is why it goes straight to your head. Take the pot with you, the flower in it matches my hat.'); } },
        p.grown.includes('bench') && { label: 'Sit on the bench together', main: false, go: () => this.talk({ who: 'ambrose', text: BENCH, opts: [{ label: 'I do not know yet', go: () => again('That is a good answer. Drink your tea.') }] }) },
        p.cargo[ID['Memory shard']] && !p.grown.includes('bench') && { label: 'Plant a memory shard', main: false, off: full, go: () => { g.plant(ID['Memory shard']); again('Oh. That one. ... Give it two trips. And come when you have some time.'); } },
        p.said.includes('tree') && { label: 'Come down with me. Your tree is still there', main: false, go: () => { g.pickUp(); this.sound.coins(); this.onSave(); this.talk({ who: 'ambrose', text: ROOF.ask, opts: [{ label: 'Up you go', go: () => { this.close(); this.say('iris', ROOF.ride); } }] }); } },
        { label: 'What does your hat say?', main: false, go: () => again(p.record < 200 ? 'It says nothing yet. It has only just met you.' : MOODS[p.mood].line) },
        ripe && { label: 'Pick what has grown', main: false, go: () => { this.sound.coins(); again(g.harvest().join(' ') || 'It is ready, but your cargo is full.'); } },
        p.cargo[li] && { label: 'Plant lithium', main: false, off: full, go: () => { g.plant(li); again('A battery metal. It will come up bright. Give it two trips.'); } },
        p.cargo[bug] && { label: 'Plant a frozen bug', main: false, off: full, go: () => { g.plant(bug); again('Head end down. No, the other end. Two trips, and be polite when it comes up.'); } },
        { label: 'Goodbye', main: false },
      ];
      this.talk({ who: 'ambrose', text, opts: opts.filter((o) => !!o) });
    };
    if (first) {
      p.said.push('ambrose');
      const [a, b, c] = AMBROSE.first;
      this.talk({ who: 'ambrose', text: `Ah. Number ${p.copy}. ${a}`, opts: [{ label: 'How do you know my number?', go: () => this.talk({ who: 'ambrose', text: b, opts: [{ label: 'What is this place?', go: () => { again(c); this.radio('flower'); } }] }) }] });
    } else again(AMBROSE.idle[this.idleLine++ % AMBROSE.idle.length]);
  }

  bertha(first = false) {
    const g = this.game, p = g.p, bug = ID['Frozen bug'], have = p.cargo[bug] ?? 0;
    if (p.bertha === 'friend') {
      this.talk({ who: 'bertha', text: BERTHA.idle, opts: [
        ...(p.drivers.includes('weaver') ? [] : [{ label: `Give ${SILK} frozen bugs (you have ${have})`, off: have < SILK, go: () => { g.gift(SILK); this.talk({ who: 'bertha', text: BERTHA.silk, opts: [{ label: 'Thank you' }] }); } }]),
        { label: 'Goodbye', main: have < SILK },
      ] });
      return;
    }
    this.talk({ who: 'bertha', text: first ? BERTHA.first : 'You again. Did you bring anything, or only the noise?', opts: [
      { label: `Give ${GIFT} frozen bugs (you have ${have})`, off: have < GIFT, go: () => { g.gift(GIFT); this.talk({ who: 'bertha', text: BERTHA.friend, opts: [{ label: 'Thank you' }] }); } },
      { label: 'Say sorry and leave her alone', main: have < GIFT },
      { label: 'Fight her', main: false, go: () => { this.close(); g.startFight(); this.say(null, 'Move away when she jumps. She rests after every landing.'); } },
    ] });
  }
  berthaBeaten() { this.talk({ who: 'bertha', text: BERTHA.beaten, opts: [{ label: 'You fight well too' }] }); }

  boss(kind: string, what: 'meet' | 'beaten') {
    if (kind === 'bertha') { if (what === 'meet') this.bertha(true); else this.berthaBeaten(); }
    if (kind === 'truffle') { if (what === 'meet') this.truffle(); else this.talk({ who: 'truffle', text: TRUFFLE.beaten, opts: [{ label: 'Thank you, I think' }] }); }
    if (kind === 'one') { if (what === 'meet') this.one(true); else this.talk({ who: 'first', text: ONE.beaten, opts: [{ label: 'Thank you' }] }); }
    if (kind === 'arch') { if (what === 'meet') this.archTalk(true); else this.talk({ who: 'arch', text: ARCH.beaten, opts: [{ label: 'Get some sleep' }] }); }
    if (kind === 'oldfish' && what === 'beaten') this.talk({ who: 'fish', text: FISH_BEATEN, opts: [{ label: 'Keep the umbrella' }] });
  }

  truffle(text = this.game.p.truffle === 'friend' ? TRUFFLE.idle : TRUFFLE.first) {
    const g = this.game, p = g.p, have = p.cargo[ID['Biogel']] ?? 0;
    if (p.truffle === 'friend') {
      this.talk({ who: 'truffle', text, opts: [{ label: 'Throw me home, please', main: false, go: () => { this.close(); g.lift('ship'); this.onSave(); } }, { label: 'Sleep well' }] });
      return;
    }
    this.talk({ who: 'truffle', text, opts: [
      { label: `Leave ${TREAT} biogel by the stem (you have ${have})`, off: have < TREAT, go: () => { g.treat(); this.sound.coins(); this.onSave(); this.truffle(TRUFFLE.treat); } },
      { label: 'Tiptoe away', main: have < TREAT },
      { label: 'Wake it up', main: false, go: () => { this.close(); g.startFight(); this.say(null, 'It jumps, and the landing throws spores. It rests after every landing.'); } },
    ] });
  }

  murmur(text?: string) {
    const g = this.game, p = g.p;
    if (!p.said.includes('murmur')) {
      p.said.push('murmur');
      const [a, b, c] = MURMUR.first;
      this.talk({ who: 'murmur', text: a, opts: [{ label: 'IRIS?', go: () => this.talk({ who: 'murmur', text: b, opts: [{ label: 'You can talk', go: () => this.murmur(c) }] }) }] });
      return;
    }
    const n = p.words.length, fresh = Object.keys(p.cargo).map(Number).filter((i) => !p.words.includes(i)).sort((a, b) => ITEMS[a].price - ITEMS[b].price).slice(0, 5);
    const status = n >= WORDS ? '' : ` It knows ${n} of ${WORDS} words.`;
    this.talk({ who: 'murmur', text: (text ?? MURMUR.idle[this.idleLine++ % MURMUR.idle.length]) + status, opts: [
      ...fresh.map((i) => ({ label: `"${ITEMS[i].name}"`, main: false, go: () => {
        g.teach(i); this.sound.coins(); this.onSave();
        const k = p.words.length, w = ITEMS[i].name;
        this.murmur(k === 3 ? MURMUR.rest : k === 5 ? MURMUR.root : k === WORDS ? MURMUR.all : `${w}. ${w}. ${w}! It tastes the way it sounds.`);
      } })),
      ...(n >= 5 ? [{ label: 'Take the root up to the ship', main: false, go: () => { this.close(); g.lift('ship'); this.onSave(); } }] : []),
      { label: fresh.length || n >= WORDS ? 'Goodbye' : 'I have no new words with me', main: true },
    ] });
  }

  camp() {
    const g = this.game, p = g.p;
    if (!p.camp) {
      const need = CAMP_REPAIR.map(([n, k]) => `${k} ${n.toLowerCase()} (${Math.min(k, p.cargo[ID[n]] ?? 0)} on board)`).join(' and ');
      this.talk({ who: 'iris', text: `Camp Tallow. The dome has one hole and no power. With ${need} I can talk you through it. You would get air, charge and a lift to the ship.`, opts: [
        { label: 'Repair the camp', off: !g.need(CAMP_REPAIR, p.cargo), go: () => { g.repairCamp(); this.sound.buy(); this.onSave(); this.talk({ who: 'iris', text: 'Lights on. Somebody left a note on the table: "Back soon, water the beans." It is dated 300 years ago. That will be a typing mistake.', opts: [{ label: 'Sit down for a moment' }] }); } },
        { label: 'Not yet', main: !g.need(CAMP_REPAIR, p.cargo) },
      ] });
      return;
    }
    this.talk({ who: 'iris', text: p.soup ? 'You have had your soup. One bowl per trip, or the beans run out.' : 'Air, charge and hull are full again. There is bean soup on the stove.', opts: [
      { label: 'Eat the soup: one extra hit for this trip', off: p.soup, go: () => { p.soup = true; g.rest(); this.camp(); } },
      ...(!p.beans && p.cargo[ID['Seed core']] ? [{ label: 'Plant a seed core in the bean box', main: false, go: () => { g.plantBeans(); this.sound.buy(); this.onSave(); this.talk({ who: 'iris', text: 'It is growing already. The soup will be stronger from now on: two extra hits. And something in that box is humming along with the signal.', opts: [{ label: 'Keep it safe', go: () => this.camp() }] }); } }] : []),
      { label: 'Take the lift up to the ship', main: p.soup, go: () => { this.close(); g.lift(); this.onSave(); } },
      { label: 'Keep digging', main: false },
    ] });
  }

  /** The people and places of Hull Nine. */
  readonly ark = {
    other: () => {
      const g = this.game, first = !g.p.said.includes('other');
      if (first) { g.p.said.push('other'); g.p.power = g.maxPower; }
      this.talk({ who: 'iris', text: OTHER + (first ? ' The battery still had something in it. Yours is full now.' : ''), opts: [{ label: first ? 'Close the door quietly' : 'Leave it' }] });
    },
    tansy: () => this.tansy(),
    quarters: () => this.quarters(),
    kest: () => {
      const p = this.game.p, first = !p.said.includes('kest'), i = this.idleLine++ % KEST.again.length;
      if (first) p.said.push('kest');
      const gift = p.said.includes('kestKey') ? [] : [{ label: 'Can I borrow a key?', main: false, go: () => { const ok = this.game.take(ID['Access key'], 2); if (ok) p.said.push('kestKey'); this.talk({ who: 'kest', text: ok ? 'Two access keys. Sign here. And here. And here. Lovely signature. I have eleven just like it.' : 'Your hold is full. Rule four: no loose keys.', opts: [{ label: 'Thank you, Warden' }] }); } }];
      if (p.badges) { this.talk({ who: 'kest', text: 'I am only here to turn off the light. I live at your place now. There is soup, every trip.', opts: [{ label: 'Good soup?' }] }); return; }
      const have = p.cargo[ID['Badge']] ?? 0;
      if (have) gift.unshift({ label: `Give him ${BADGES} badges (you have ${have})`, main: false, go: () => { if (this.game.giveBadges()) { this.sound.buy(); this.onSave(); this.talk({ who: 'kest', text: KEST_BADGES, opts: [{ label: 'At ease, Warden' }] }); } else this.talk({ who: 'kest', text: 'That is a start. It takes three badges to relieve a warden. They will be down in the Red Decks, where the officers were.', opts: [{ label: 'I will look' }] }); } });
      this.talk({ who: 'kest', text: first ? KEST.first : KEST.again[i].replace('%', String(p.copy)), opts: [...gift, { label: 'Read the visitor book', main: false, go: () => this.talk({ who: 'kest', text: KEST.book, opts: [{ label: 'Close the book' }] }) }, { label: 'Goodbye' }] });
    },
    graves: () => {
      const g = this.game, r = g.search(), found = [r.logs && `You found ${r.logs} crew logs and a spare battery cell, which adds 60 power for good.`, r.pieces && `${r.pieces} pieces of your own old cargo were still in the holds.`].filter(Boolean).join(' ');
      this.onSave();
      this.talk({ who: 'iris', text: GRAVES + (found ? ' ' + found : ''), opts: [{ label: g.p.truth ? 'Stay a moment' : 'IRIS?', go: g.p.truth ? undefined : () => this.talk({ who: 'iris', text: '...', opts: [{ label: 'IRIS does not answer' }] }) }] });
    },
    hive: () => this.bees(),
    train: () => this.board(),
    copy: () => this.copy17(),
    reactor: () => this.reactor(),
    arch: () => this.archTalk(),
    aster: () => this.asterTalk(),
    reading: () => this.librarian(),
    one: () => this.one(),
    tree: () => {
      const g = this.game, p = g.p, first = !p.said.includes('tree');
      if (first) p.said.push('tree');
      if (g.setDown()) { this.sound.coins(); this.onSave(); this.talk({ who: 'ambrose', text: ROOF.home, opts: [{ label: 'Stand there for a while' }] }); return; }
      if (!p.machines.includes('island')) g.unlock('island');
      this.onSave();
      this.talk({ who: p.ambrose ? 'ambrose' : 'iris', text: p.ambrose ? ROOF.there : first ? ROOF.tree : 'The old tree. You can breathe here, and Murmur has sent a root down.', opts: [{ label: 'Take the root up to the ship', main: false, go: () => { this.close(); g.lift('ship'); this.onSave(); } }, { label: 'Stay a moment' }] });
    },
    chair: () => this.chair(),
    well: () => {
      const g = this.game, n = g.p.coins;
      this.talk({ who: 'iris', text: `A well. It is deeper than the mine. You have ${n} old coins from the cabins in Hull Nine. It would take ${COINS} to make a proper splash.`, opts: [{ label: `Drop ${COINS} coins`, off: n < COINS, go: () => { this.close(); if (g.dropCoins()) { this.onSave(); this.say(null, 'You leaned in to hear the splash. That was the mistake.'); } } }, { label: 'Leave it', main: n < COINS }] });
    },
    mint: () => {
      const g = this.game, p = g.p, first = !p.said.includes('mint'), out = { label: 'Climb back up to the ship', main: false, go: () => { this.close(); g.lift('ship'); this.onSave(); } };
      if (first) p.said.push('mint');
      if (!p.mint) this.talk({ who: 'blank', text: MINT.first, opts: [{ label: 'Everything is fine. I like your coins', go: () => { g.strikeCoin(); this.sound.buy(); this.onSave(); this.talk({ who: 'blank', text: MINT.gift, opts: [{ label: 'Tap tap' }, out] }); } }, out] });
      else this.talk({ who: 'blank', text: MINT.idle, opts: [{ label: 'It is very round' }, out] });
    },
    nodoor: () => { const g = this.game; g.enterCabin(); this.onSave(); this.cabin(); },
    cabin: () => this.cabin(),
    memory: () => {
      const p = this.game.p, step = (i: number): void => this.talk({ who: i === 3 ? 'first' : 'iris', text: FIRST_MEMORY[i], opts: [i < 3 ? { label: 'Keep looking', go: () => step(i + 1) } : { label: 'I am coming down', go: () => { p.first = true; this.close(); this.onSave(); } }] });
      step(0);
    },
  };

  private one(first = false) {
    const g = this.game, p = g.p;
    if (p.one === 'friend') { this.talk({ who: 'first', text: ONE.idle, opts: [{ label: 'Take your time' }] }); return; }
    const helmet = g.have('Your first helmet') > 0;
    this.talk({ who: 'first', text: first ? ONE.first : ONE.again, opts: [
      { label: helmet ? 'Give them the helmet' : `Tell them what the crew wrote (${g.canTalk ? `you have read ${p.logs} logs` : `${p.logs} of ${TALK_LOGS} logs`})`, off: !g.canTalk, go: () => { g.settle(); this.sound.buy(); this.onSave(); this.talk({ who: 'first', text: helmet ? ONE.helmet : ONE.logs, opts: [{ label: helmet ? 'It is a good helmet' : 'They came up', go: () => this.talk({ who: 'first', text: ONE.friend, opts: [{ label: 'Sit with them for a moment' }] }) }] }); } },
      { label: 'Fight', main: false, go: () => { this.talk({ who: 'first', text: ONE.fight, opts: [{ label: 'Ready', go: () => { this.close(); g.startFight(); } }] }); } }, { label: 'Not yet', main: !g.canTalk }] });
  }

  private cabin(text?: string) {
    const g = this.game, p = g.p, first = !p.said.includes('cabin');
    if (first) p.said.push('cabin');
    const perk = (k: Perk, label: string) => p.perks.includes(k) ? [] : [{ label, main: false, go: () => { g.learnPerk(k); this.sound.buy(); this.onSave(); this.cabin(CABIN[k]); } }];
    this.talk({ who: 'copy', text: text ?? (first ? CABIN.first : CABIN.idle), opts: [...perk('soup', 'Have some soup'), ...perk('cards', 'Play cards'), ...perk('nap', 'Take a nap'), { label: 'Sit down in the empty chair', main: false, go: () => this.sure('home') }, { label: 'I still have something to do', go: () => { this.close(); g.leaveCabin(); this.onSave(); } }] });
  }

  private chair() {
    const g = this.game, p = g.p;
    if (p.one !== 'friend') { this.talk({ who: 'iris', text: 'There is somebody on the island above, watching you. I do not think you should sit down before you have talked to them. In one way or another.', opts: [{ label: 'You are right' }] }); return; }
    this.talk({ who: 'iris', text: CHAIR, opts: [...(['restart', 'leave', 'last'] as const).map((e) => { const q = ENDINGS[e]; return { label: `${q.what}${q.needs ? ` (${g.have(q.needs) ? 'you have' : 'needs'} ${q.needs === 'Star seed' ? 'a ' : ''}${q.needs.toLowerCase()})` : ''}`, main: false, off: !g.canEnd(e) || p.last, go: () => this.sure(e) }; }), { label: 'Not yet' }] });
  }

  private sure(e: Ending) {
    const p = this.game.p, more = e === 'last' ? ' You can keep playing after this one, but there will be no next copy: one life left.' : ' You can come back to this moment afterwards, and choose again.';
    const bloom = e === 'restart' ? (p.beans ? ' The seed core at Camp Tallow is growing. The Bloom would have somewhere to go.' : ' Something in the rock is still singing. It would not survive the heat, and there is no seed core at Camp Tallow.') : '';
    this.talk({ who: 'iris', text: `"${ENDINGS[e].name}".${bloom}${more} Are you sure?`, opts: [{ label: 'Yes', go: () => { this.onBefore(); this.ending(e, 0); } }, { label: 'Let me think', main: false, go: () => (e === 'home' ? this.cabin() : this.chair()) }] });
  }

  /** A small stage for each ending, drawn with the same pictures as the game. */
  private stage(e: Ending, page: number): HTMLCanvasElement {
    const c = document.createElement('canvas'), g = c.getContext('2d')!, p = this.game.p, W2 = 440, F = 148;
    c.width = W2; c.height = 168; c.className = 'stage';
    const sky = { restart: ['#f4b26a', '#ffe6b0'], leave: ['#070c1c', '#24406a'], last: ['#5a7ab0', '#dcebf8'], home: ['#4a2c1c', '#e8a860'] }[e], grad = g.createLinearGradient(0, 0, 0, F);
    grad.addColorStop(0, sky[0]); grad.addColorStop(1, sky[1]); g.fillStyle = grad; g.fillRect(0, 0, W2, 168);
    if (e === 'leave') for (let i = 0; i < 90; i++) { g.fillStyle = i % 3 ? '#9fc4e6' : '#ffffff'; g.fillRect((i * 97) % W2, (i * 53) % 130, 1, 1); }
    if (e !== 'home') { g.globalAlpha = 0.9; for (let x = 0; x < W2; x += 272) g.drawImage(IMG.near, x, F - 128); g.globalAlpha = 1; }
    g.fillStyle = { restart: '#7cc84a', leave: '#dcebf4', last: '#ffffff', home: '#5a3420' }[e]; g.fillRect(0, F, W2, 20); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, F + 4, W2, 16);
    const [sx, sy, sw, sh] = META.props.ship, digger = (x: number) => { g.save(); g.translate(x, F - MH + 1); machine(g, p.look, 0, { x: 84, y: MH - 27, down: false, turn: 0 }); g.restore(); };
    if (e === 'leave') { g.save(); g.translate(220, 78 - page * 14); g.rotate(-0.35); g.drawImage(IMG.props, sx, sy, sw, sh, -90, -58, 180, 116); g.fillStyle = '#ffd84a'; g.fillRect(-104, 18, 18, 9); g.fillStyle = '#ff8a4a'; g.fillRect(-120, 20, 18, 5); g.restore(); } else if (e === 'home') {
      stand(g, 'lamp', 60, F + 1); g.fillStyle = '#7a4c2c'; g.fillRect(150, F - 28, 150, 8); g.fillRect(158, F - 20, 7, 20); g.fillRect(286, F - 20, 7, 20);
      for (const [x, n] of [[130, 'copy'], [190, 'cook'], [250, 'copy'], [320, 'cook']] as const) sprite(g, n, x, x, F + 1, x > 200); g.fillStyle = '#ffffff'; for (const x of [172, 188, 230, 262]) g.fillRect(x, F - 32, 9, 4); g.save(); g.translate(350, F - 56); driver(g, p.look.d, 0); g.restore();
    } else { g.drawImage(IMG.props, sx, sy, sw, sh, 250, F - sh + 4, sw, sh); digger(30); if (p.ambrose || p.tea >= 0) sprite(g, 'ambrose', 6, 160, F + 1); if (p.bertha === 'friend') sprite(g, 'spider', 0, 210, F + 1); if (e === 'last') { for (const x of [190, 236]) sprite(g, 'gnome', 1, x, F + 1); g.fillRect(200, F - 70, 6, 6); } if (e === 'restart') { g.fillStyle = '#fff6c0'; g.beginPath(); g.arc(120, 46, 22, 0, 7); g.fill(); } }
    return c;
  }

  ending(e: Ending, page: number) {
    const g = this.game, p = g.p, text = ENDING_TEXT[e], next = () => this.ending(e, page + 1), last = page > text.length;
    if (page === 0) { this.sound.chime([392, 494, 587, 784, 988], 0.22, 0.13); g.end(e); }
    const met: Record<string, boolean> = { ambrose: p.tea >= 0 || p.ambrose, bloom: p.beans || e !== 'restart', nobloom: e === 'restart' && !p.beans, murmur: p.words.length > 0, arch: p.arch, kest: p.said.includes('kest'), copy: p.said.includes('copy') };
    const after = Object.entries(AFTER[e]).filter(([k]) => met[k]).map(([, v]) => el('p', { style: 'text-align:left' }, v));
    const body = page < text.length ? [this.stage(e, page), el('p', { class: 'say' }, text[page]), btn('Go on', next, { go: true })]
      : !last ? [el('h2', {}, 'Afterwards'), el('div', { class: 'after' }, ...after), btn('Go on', next, { go: true })]
        : [el('h2', {}, 'Cold Core'), el('p', {}, `You were number ${p.copy}. You dug down to ${num(p.record)} m, made ${p.trips} trips, sold ${num(p.sold)} pieces and read ${p.logs} crew logs.`), el('p', {}, `Endings seen: ${p.ends.length} of 4. New in the garage: The Night Sky and Stardust.`),
          el('p', { class: 'mute' }, 'Pictures by ansimuz, surt, GrafxKid, 7Soul1, AntumDeluge, tautomer, zwonky, rvros, Spring Spring, mrti14, PixelABCD, Hyptosis and thekingphoenix, who gave them away for free. Thank you.'), el('p', { class: 'mute' }, 'And thank you for digging.'),
          btn(e === 'last' ? 'Keep playing, as the last one' : 'Back to the moment before', () => { if (e === 'last') p.last = true; this.close(); if (e === 'home') this.cabin(); this.onSave(); }, { go: true })];
    this.show('log', 'finale', el('div', { class: 'box printed', role: 'dialog', 'aria-label': ENDINGS[e].name }, ...body), next);
    if (last) this.escape = () => { if (e === 'last') p.last = true; this.close(); this.onSave(); };
  }

  over() {
    const p = this.game.p;
    this.show('printed', 'finale', el('div', { class: 'box printed', role: 'dialog' }, el('div', { class: 'no' }, String(p.copy)), el('p', {}, OVER.replace('%', String(p.copy))), btn('Go back to before the choice', () => { if (!this.onBack()) this.title(false); }, { go: true }), btn('New game', () => this.title(true, true))), () => {});
  }

  private librarian(text?: string) {
    const g = this.game, p = g.p, first = !p.said.includes('reading'), shards = g.have('Memory shard'), late = g.have('Overdue book'), open = (Object.keys(SKILLS) as Skill[]).filter((s) => !p.skills.includes(s));
    if (first) p.said.push('reading');
    this.talk({ who: 'librarian', text: (text ?? (first ? LIBRARIAN.first : LIBRARIAN.idle[this.idleLine++ % LIBRARIAN.idle.length])) + (open.length && !first ? ` (${shards} memory shards, ${SHARDS} for one thing you used to know)` : ''), opts: [
      ...(!p.machines.includes('crystal') ? [{ label: `Return ${OVERDUE} overdue books (you have ${late})`, main: false, off: late < OVERDUE, go: () => { if (g.returnOverdue()) { this.sound.buy(); this.onSave(); this.librarian(LIBRARIAN.books); } } }] : []),
      ...open.map((s) => ({ label: `${SKILLS[s].name}: ${SKILLS[s].what.toLowerCase()}`, main: false, off: shards < SHARDS, go: () => { if (g.relearn(s)) { this.sound.buy(); this.onSave(); this.librarian(open.length === 1 ? LIBRARIAN.all : LIBRARIAN.skill); } } })),
      { label: 'Tiptoe out' }] });
  }

  /** An old scene in the glass. Also readable later, from the crew page. */
  scene(n: number, back = false) {
    const p = this.game.p, m = MEMORIES[n], order = [...p.seen].sort((a, b) => a - b), at = order.indexOf(n);
    const box = el('div', { class: 'box printed', role: 'dialog', 'aria-label': m.name }, itemIcon(ID['Memory shard']), el('h2', {}, m.name), el('p', {}, m.text), el('p', { class: 'mute' }, `Scene ${p.seen.length} of ${MEMORIES.length}. ${back ? '' : 'A memory shard came loose.'}`),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' }, back && at > 0 && btn('Previous', () => this.scene(order[at - 1], true)), back && at < order.length - 1 && btn('Next', () => this.scene(order[at + 1], true)), btn(back ? 'Back' : 'Let it go', () => (back ? this.ship('crew') : this.close()), { go: true })));
    this.show('log', '', box, () => (back ? this.ship('crew') : this.close()));
  }

  private archTalk(first = false) {
    this.talk({ who: 'arch', text: first ? ARCH.first : ARCH.again, opts: [
      { label: 'Fight him', main: true, go: () => { this.close(); this.game.startFight(); this.say(null, 'His shield holds until you pull a control rod. Drive into the one that glows, then hit him.'); } }, { label: 'Back away politely', main: false }] });
  }

  private copy17(text?: string) {
    const g = this.game, p = g.p, first = !p.said.includes('copy');
    if (first) p.said.push('copy');
    const sweet = TASTY.filter((n) => p.cargo[ID[n]]);
    this.talk({ who: 'copy', text: text ?? (first ? COPY17.first.replace('%', String(p.copy)) : p.friend ? COPY17.idle[this.idleLine++ % COPY17.idle.length] : COPY17.ask), opts: [
      ...(!p.friend && sweet.length ? [{ label: `Give them the ${sweet[0].toLowerCase()}`, go: () => { g.treat17(); this.sound.coins(); this.onSave(); this.copy17(COPY17.treat); } }] : []),
      { label: first ? 'Why did you stop?' : 'Goodbye', go: first ? () => this.copy17(COPY17.idle[0] + ' ' + COPY17.ask) : undefined }] });
  }

  private reactor() {
    const g = this.game, p = g.p, have = Math.min(4, p.cargo[ID['Control rod']] ?? 0);
    if (!p.reactor) {
      const slimes = g.slimesInReactor(), ok = !slimes && g.need(REACTOR, p.cargo);
      this.talk({ who: slimes ? 'slime' : 'iris', text: slimes ? REACTOR_TEXT.slimes : REACTOR_TEXT.rods.replace('%', String(have)), opts: [
        { label: 'Put the rods in', off: !ok, go: () => { g.startReactor(); this.sound.buy(); this.onSave(); this.talk({ who: 'iris', text: REACTOR_TEXT.on, opts: [{ label: 'Listen for a while' }] }); } }, { label: 'Not yet', main: !ok }] });
      return;
    }
    const to = (k: 'ship' | 'camp' | 'murmur' | 'quarters', label: string) => ({ label, main: false, go: () => { this.close(); g.lift(k); this.onSave(); } });
    this.talk({ who: 'iris', text: 'Everything is charged. The lifts go wherever you have a base.', opts: [to('ship', 'The ship'), ...(p.camp ? [to('camp', 'Camp Tallow')] : []), ...(p.words.length >= 5 ? [to('murmur', 'Murmur')] : []), ...(p.quarters ? [to('quarters', 'Deck 9')] : []), { label: 'Keep digging', main: true }] });
  }

  private asterTalk() {
    const g = this.game, p = g.p, have = p.cargo[ID['Superconductor']] ?? 0, first = !p.said.includes('aster');
    if (first) p.said.push('aster');
    if (p.aster) { this.talk({ who: 'aster', text: 'I LOVE THE GROUND! ' + (p.flown === p.trips ? 'One flight per trip. I need to look at the ground for a bit.' : 'Ready when you are. Open your inventory and send me off!'), opts: [{ label: 'Carry on, Pilot' }] }); return; }
    this.talk({ who: 'aster', text: first ? ASTER.first : ASTER.net, opts: [
      ...(first ? [{ label: 'Can I help?', go: () => this.asterTalk() }] : [{ label: `Hang up a net (${Math.min(NET, have)} of ${NET} superconductors)`, off: have < NET, go: () => { g.catchAster(); this.sound.buy(); this.onSave(); this.talk({ who: 'aster', text: ASTER.done, opts: [{ label: 'Welcome back' }] }); } }]), { label: 'Hold on', main: false }] });
  }

  private tansy(text?: string) {
    const g = this.game, p = g.p, n = p.tansy;
    if (n < 3) {
      const w = TANSY.words[n];
      this.talk({ who: 'tansy', text: text ?? (n ? 'I practised. Give me another one!' : TANSY.first), opts: [
        { label: `Teach her "${w.word}"`, go: () => { g.teachTansy(); this.sound.coins(); this.onSave(); this.tansy(n === 2 ? `${w.reply} ${TANSY.done}` : w.reply); } }, { label: 'Another time', main: false }] });
      return;
    }
    this.talk({ who: 'tansy', text: text ?? TANSY.idle[this.idleLine++ % TANSY.idle.length], opts: [
      ...(Object.keys(SPELLS) as Spell[]).filter((s) => !p.spells.includes(s)).map((s) => ({ label: `Spell "${SPELLS[s].name}": ${SPELLS[s].what.toLowerCase()} (${num(g.cost(SPELLS[s].price))} credits)`, main: false, off: p.credits < g.cost(SPELLS[s].price), go: () => { if (g.learn(s)) { this.sound.buy(); this.onSave(); this.tansy('Hold still. ... There. It tingles because it works. Or because I am standing on your cable.'); } } })),
      { label: 'Goodbye' }] });
  }

  private quarters() {
    const g = this.game, p = g.p;
    if (!p.quarters) {
      const ok = g.need(QUARTERS, p.cargo), need = QUARTERS.map(([n, k]) => `${k} ${n.toLowerCase()} (${Math.min(k, p.cargo[ID[n]] ?? 0)} on board)`).join(' and ');
      this.talk({ who: 'iris', text: `A real apartment, on Deck 9. There is a bed. With ${need} the lights would work, and I could run a lift down here.`, opts: [
        { label: 'Repair the lights', off: !ok, go: () => { g.repairQuarters(); this.sound.buy(); this.onSave(); this.talk({ who: 'iris', text: 'Lights on. There is a name on the door. I will not read it to you, because it is yours. It is a common name.', opts: [{ label: 'Sit on the bed' }] }); } }, { label: 'Not yet', main: !ok }] });
      return;
    }
    const guns = p.owned.length > 2;
    this.talk({ who: 'iris', text: `Air, charge and hull are full again. The Night Train stops right outside${g.trainHere ? ', and it is here now' : `, in ${g.nextTrain} seconds`}.`, opts: [
      ...(guns ? [{ label: 'Weapon bench: swap the left weapon', main: false, go: () => { const k = p.owned[(p.owned.indexOf(p.slots[0]!) + 1) % p.owned.length]; g.fit(k, 0); this.quarters(); } }, { label: `Swap the right weapon`, main: false, go: () => { const k = p.owned[(p.owned.indexOf(p.slots[1]!) + 1) % p.owned.length]; g.fit(k, 1); this.quarters(); } }] : []),
      { label: 'Take the lift up to the ship', main: false, go: () => { this.close(); g.lift('ship'); this.onSave(); } }, { label: 'Keep digging', main: true }] });
  }

  private bees() {
    const g = this.game, p = g.p, bug = ID['Frozen bug'], core = ID['Seed core'];
    if (p.hiveShut > p.trips) { this.talk({ who: 'bee', text: BEES.shut.replace('%', String(p.hiveShut - p.trips)), opts: [{ label: 'Sorry' }] }); return; }
    const first = !p.said.includes('bees');
    if (first) p.said.push('bees');
    if (p.bees) {
      const all = g.returnBees() && p.returned >= WORKERS;
      this.sound.coins(); this.onSave();
      this.talk({ who: 'bee', text: all ? BEES.back : `You brought some of them home! ${WORKERS - p.returned} still missing. Here is 400 credits each, for the bus fare.`, opts: [{ label: 'They were very polite', go: () => this.bees() }] });
      return;
    }
    const sell = (id: number) => p.cargo[id] ? [{ label: `Sell ${p.cargo[id]} ${ITEMS[id].name.toLowerCase()} for ${num(p.cargo[id] * ITEMS[id].price * 3)}`, main: false, go: () => { g.sellToBees(id); this.sound.coins(); this.onSave(); this.bees(); } }] : [];
    this.talk({ who: 'bee', text: first ? BEES.first : p.returned >= WORKERS ? 'Four hundred and twelve. Four hundred and twelve! I have checked it nine times, for pleasure.' : BEES.idle, opts: [...sell(bug), ...sell(core), { label: first ? 'Who is missing?' : 'Goodbye', go: first ? () => this.bees() : undefined }] });
  }

  private board() {
    const g = this.game, p = g.p;
    if (!p.ticket) {
      this.talk({ who: 'conductor', text: CONDUCTOR.ticket, opts: [{ label: 'Buy a ticket: 500 credits', off: p.credits < 500, go: () => { g.buyTicket(); this.sound.buy(); this.onSave(); this.board(); } }, { label: 'Stay on the platform', main: p.credits < 500 }] });
      return;
    }
    const go = (to: 'ship' | 'quarters' | 'hive' | 'graves' | 'copy' | 'reactor' | 'lineB' | 'lineC', label: string) => ({ label, main: false, go: () => { this.close(); g.ride(to); this.onSave(); } }), m = g.menu, seen = (r: 'hive' | 'graves' | 'copy' | 'reactor') => { const q = g.world.rooms[r]; return g.explored[(q.y >> 2) * (W / 4) + ((q.x + q.w / 2) >> 2)]; };
    this.talk({ who: 'conductor', text: CONDUCTOR.aboard + ' We charge machines on board. It is in the price.', opts: [go('quarters', 'Deck 9 Quarters'), ...(seen('hive') ? [go('hive', 'The Honey Works')] : []), ...(seen('graves') ? [go('graves', 'The Machine Graveyard')] : []), ...(p.said.includes('lineB') ? [go('lineB', 'Line B, 3,400 m')] : []), ...(p.said.includes('lineC') ? [go('lineC', 'Line C, 4,300 m')] : []), ...(seen('copy') ? [go('copy', 'Copy 17')] : []), ...(seen('reactor') ? [go('reactor', 'The Quiet Reactor')] : []), go('ship', 'All the way up, to the ship'),
      { label: `Dining car, today: ${ITEMS[m.id].name.toLowerCase()} (${num(m.price)})`, main: false, off: p.dined === p.trips || p.credits < m.price, go: () => { if (g.dine()) this.sound.coins(); this.board(); } }, { label: 'Stay on the platform' }] });
  }

  truth() {
    const p = this.game.p, step = (i: number): void => this.talk({ who: 'iris', text: TRUTH[i].replace('%', String(p.copy)), opts: [i < 2 ? { label: ['Go on', 'And the forty days?'][i], go: () => step(i + 1) } : { label: 'Thank you for telling me', go: () => { p.truth = true; this.close(); this.onSave(); } }] });
    step(0);
  }

  log(n: number, back = false) {
    const p = this.game.p, box = el('div', { class: 'box printed', role: 'dialog', 'aria-label': 'Crew log' }, itemIcon(ID['Crew log']), el('h2', {}, `Crew log ${n + 1} of ${LOGS.length}`), el('p', {}, LOGS[n]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' }, back && n > 0 && btn('Previous', () => this.log(n - 1, true)), back && n < p.logs - 1 && btn('Next', () => this.log(n + 1, true)), btn(back ? 'Back' : 'Put it in the drawer', () => (back ? this.ship('crew') : this.close()), { go: true })));
    this.show('log', '', box, () => (back ? this.ship('crew') : this.close()));
  }

  theEnd(at: 'deck' | 'bell' | 'glass' | 'frost') { this.talk({ who: 'iris', text: at === 'deck' ? DECK_5 : at === 'bell' ? FURNACE_DOOR : at === 'glass' ? INTO_GLASS : FROST_WALL, opts: [{ label: 'Keep digging' }] }); }

  printed(why: string) {
    const p = this.game.p, reason = why === 'air' ? 'The air ran out, and you fell asleep.' : 'The hull gave up, and you fell asleep.';
    this.show('printed', '', el('div', { class: 'box printed', role: 'dialog' }, el('p', { class: 'mute' }, `${reason} You wake up on the ship.`), el('div', { class: 'no' }, String(p.copy)), el('p', {}, '“' + PRINTED[(p.copy - 43) % PRINTED.length] + '”'),
      el('p', { class: 'mute' }, 'You keep your money, your parts and your map. The cargo waits in the old digger. It is marked on the map.'), btn(`Be number ${p.copy}`, () => this.close(), { go: true })), () => this.close());
  }

  // ---- the ship
  ship(tab = this.tab) {
    this.tab = tab;
    const g = this.game, p = g.p, body = el('div', { class: 'body', role: 'tabpanel' });
    const tabs: [string, string][] = [['sell', 'Sell'], ['parts', 'Parts'], ['guns', 'Weapons'], ['build', 'Workshop'], ['garage', 'Garage'], ['crew', 'Crew']];
    const page: Record<string, () => Kid[]> = { sell: () => this.sellPage(), parts: () => this.partsPage(), guns: () => this.gunsPage(), build: () => this.buildPage(), garage: () => this.garagePage(), crew: () => this.crewPage() };
    body.append(...page[tab]().filter((k): k is Node | string => !!k));
    const leave = () => { this.close(); this.onSave(); };
    const old = $('#panel .body')?.scrollTop ?? 0, same = this.open === 'ship' && $('#panel')?.dataset.tab === tab;
    this.show('ship', '', el('div', { class: 'box', role: 'dialog', 'aria-label': 'The Halcyon' },
      el('header', {}, el('h2', {}, 'The Halcyon'), el('span', { class: 'mute' }, 'Charged, repaired and full of air'), g.has('credits') && el('span', { class: 'money' }, `${num(p.credits)} credits`)),
      el('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(([k, n]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), on: () => this.ship(k) }, n))), body,
      el('footer', {}, el('p', {}, Object.keys(p.cargo).length ? `On board: ${Object.entries(p.cargo).map(([i, n]) => `${n} ${ITEMS[+i].name.toLowerCase()}`).join(', ')}` : ''),
        Object.keys(p.cargo).length > 0 && btn('Unload', () => { g.unload(); this.ship(); }), p.camp && btn('Lift to Camp Tallow', () => { this.close(); g.lift('camp'); this.onSave(); }), p.words.length >= 5 && btn('Root to Murmur', () => { this.close(); g.lift('murmur'); this.onSave(); }), p.quarters && btn('Lift to Deck 9', () => { this.close(); g.lift('quarters'); this.onSave(); }), p.mark && btn('Back to where the salt is', () => { this.close(); g.backToMark(); this.onSave(); }), p.said.includes('tree') && btn('Root to the old tree', () => { this.close(); g.lift('tree'); this.onSave(); }), p.reactor && btn('Lift to the Reactor', () => { this.close(); g.lift('reactor'); this.onSave(); }), btn('Leave the ship', leave, { go: tab !== 'sell' || !Object.keys(p.store).length }))), leave);
    $('#panel').dataset.tab = tab;
    if (same) body.scrollTop = old;
  }

  private sellPage(): Kid[] {
    const g = this.game, p = g.p, ids = Object.keys(p.store).map(Number).sort((a, b) => ITEMS[b].price - ITEMS[a].price);
    if (!ids.length) return [el('div', { class: 'empty' }, 'Nothing to sell. The ground outside is full of it.')];
    const sum = ids.reduce((a, i) => a + g.quote(i, g.sellable(i)), 0);
    const done = (n: number) => { if (n) this.sound.coins(); this.ship(); };
    return [
      el('div', { style: 'display:flex;gap:14px;align-items:center;margin-bottom:12px;flex-wrap:wrap' }, btn(sum ? `Sell everything spare: ${num(sum)} credits` : 'Nothing spare to sell', () => done(g.sellAll()), { go: sum > 0, off: !sum }), el('span', { class: 'mute' }, 'Prices drop a little as you sell, then recover over three trips.')),
      el('div', { class: 'rows' }, ...ids.map((i) => {
        const n = p.store[i], keep = g.keep(i), full = ITEMS[i].price, now = g.price(i);
        return el('div', { class: 'row' }, itemIcon(i), el('div', {}, el('b', {}, `${ITEMS[i].name} × ${n}`), el('br'), el('small', {}, keep ? `Keep ${Math.min(keep.n, n)} ${keep.why}` : ITEMS[i].use)),
          el('div', { class: 'n' }, String(now), now < full * 0.98 ? el('small', {}, ` of ${full}`) : null),
          el('div', { class: 'act' }, btn('Sell 1', () => done(g.sell(i, 1))), n >= 5 && btn('5', () => done(g.sell(i, 5))), btn('All', () => done(g.sell(i, n))), btn('Load 5', () => { g.loadUp(i, PER_SLOT); this.ship(); }, { off: g.usedSlots >= g.maxSlots })));
      })),
    ];
  }

  private partsPage(): Kid[] {
    const g = this.game, p = g.p, next = UPGRADES.filter((u) => p.parts[u.part] === u.level - 1);
    const card = (u: (typeof UPGRADES)[number]) => {
      const open = g.reached(u.zone);
      return el('div', { class: 'card' }, gearIcon(u.part, true), el('b', {}, `${PARTS[u.part]} ${u.level}`), el('small', {}, u.what), open ? btn(`${num(g.cost(u.price))} credits`, () => { if (g.buy(u)) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: g.canBuy(u), off: !g.canBuy(u) }) : el('small', { class: 'mute' }, `For sale once you reach ${ZONES[u.zone].name}`), open && p.wish && btn('Pay with the Blank coin', () => { if (g.wishFor(u)) { this.sound.buy(); this.onSave(); this.ship(); } }));
    };
    return [el('div', { class: 'cards' }, ...next.sort((a, b) => a.zone - b.zone || a.price - b.price).map(card)), !next.length && el('p', {}, 'You own every part in this chapter.'), el('h3', { class: 'sect' }, 'Fitted now'), this.fitted()];
  }

  /** Every part on the machine, with its picture and level. */
  private fitted() {
    const p = this.game.p;
    return el('div', { class: 'gear' }, ...(Object.keys(START) as Part[]).filter((k) => p.parts[k]).map((k) => el('div', {}, gearIcon(k), `${PARTS[k]} ${p.parts[k]}`)), p.rebreather && el('div', {}, gearIcon('rebreather'), 'Rebreather'), p.ribs && el('div', {}, gearIcon('ribs'), 'Ribbed hull'), p.lining && el('div', {}, gearIcon('lining'), 'Lead lining'), p.boron && el('div', {}, gearIcon('boron'), 'Boron hull'), p.tungsten && el('div', {}, gearIcon('tungsten'), 'Tungsten shell'), p.heated && el('div', {}, gearIcon('heated'), 'Heated hull'), p.nulled && el('div', {}, gearIcon('nulled'), 'Weightless frame'), p.wish && el('div', {}, gearIcon('coin'), 'A Blank coin'));
  }

  private gunsPage(): Kid[] {
    const g = this.game, p = g.p;
    return [el('p', { class: 'mute', style: 'margin-bottom:12px' }, 'You can carry two. The drill also hurts anything you push it into.'), el('div', { class: 'cards' }, ...(Object.keys(WEAPONS) as WeaponId[]).map((k) => {
      const q = WEAPONS[k], own = p.owned.includes(k), open = g.reached(q.zone);
      return el('div', { class: 'card' }, gearIcon(k, true), el('b', {}, q.name), el('small', {}, q.what), el('small', {}, `Damage ${q.dmg}, ${q.power} power per shot`),
        own ? el('div', { style: 'display:flex;gap:6px' }, ...([0, 1] as const).map((s) => btn(p.slots[s] === k ? (s ? 'On right' : 'On left') : s ? 'Right' : 'Left', () => { g.fit(k, s); this.ship(); }, { go: p.slots[s] === k })))
          : open ? btn(`${num(g.cost(q.price, k))} credits`, () => { if (g.buyWeapon(k)) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: p.credits >= g.cost(q.price, k), off: p.credits < g.cost(q.price, k) }) : el('small', {}, `For sale once you reach ${ZONES[q.zone].name}`), !own && open && p.wish && btn('Pay with the Blank coin', () => { if (g.wishFor(k)) { this.sound.buy(); this.onSave(); this.ship(); } }));
    }))];
  }

  private need(list: [string, number][], bag: Record<number, number>) {
    return el('div', { class: 'need' }, ...list.map(([n, k]) => el('span', { class: (bag[ID[n]] ?? 0) >= k ? 'ok' : '' }, itemIcon(ID[n]), `${Math.min(k, bag[ID[n]] ?? 0)} of ${k} ${n.toLowerCase()}`)));
  }
  private buildPage(): Kid[] {
    const g = this.game, p = g.p;
    return [
      el('div', { style: 'display:flex;gap:12px;align-items:center' }, gearIcon('rebreather', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Rebreather')), el('p', {}, 'Lets you and the drill work inside Dead Air, the orange layer around 700 m. Built once, yours for ever.'),
      p.rebreather ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(REBREATHER, p.store), btn('Build the Rebreather', () => { if (g.buildRebreather()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(REBREATHER) })),
      p.said.includes('crush') && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('ribs', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Ribbed hull')), el('p', {}, 'Lets the machine go through the Crush, the grey layer around 1,400 m. Built once, yours for ever.'),
        p.ribs ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(RIBS, p.store), btn('Build the Ribbed hull', () => { if (g.buildRibs()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(RIBS) }))),
      p.said.includes('frost') && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('heated', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Heated hull')), el('p', {}, 'Lets the machine go through the frost at 4,800 m, and makes the heater cheaper. Built once, yours for ever.'),
        p.heated ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(HEATED, p.store), btn('Build the Heated hull', () => { if (g.buildHeated()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(HEATED) }))),
      g.reached(7) && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('nulled', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Weightless frame')), el('p', {}, 'The machine forgets most of its weight. The jets use half the power.'),
        p.nulled ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(NULLED, p.store), btn('Build the Weightless frame', () => { if (g.buildNulled()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(NULLED) }))),
      p.said.includes('glass') && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('tungsten', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Tungsten shell')), el('p', {}, 'Lets the machine go through the last hot layer at 3,900 m, and stops most radiation. Built once, yours for ever.'),
        p.tungsten ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(TUNGSTEN, p.store), btn('Build the Tungsten shell', () => { if (g.buildTungsten()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(TUNGSTEN) }))),
      p.said.includes('bell') && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('boron', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Boron hull')), el('p', {}, 'Lets the machine go through the furnace door at 3,000 m. Built once, yours for ever.'),
        p.boron ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(BORON, p.store), btn('Build the Boron hull', () => { if (g.buildBoron()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(BORON) }))),
      p.said.includes('deck') && el('div', {}, el('div', { style: 'display:flex;gap:12px;align-items:center;margin-top:20px' }, gearIcon('lining', true), el('h3', { class: 'sect', style: 'margin:0' }, 'Lead lining')), el('p', {}, 'Lets the machine go through the hot wall at 2,200 m, and halves all radiation. Built once, yours for ever.'),
        p.lining ? el('p', { class: 'ok', style: 'margin:8px 0' }, 'Built and fitted') : el('div', {}, this.need(LINING, p.store), btn('Build the Lead lining', () => { if (g.buildLining()) { this.sound.buy(); this.onSave(); this.ship(); } }, { go: true, off: !g.need(LINING) }))),
      p.rebreather && !p.camp && el('div', {}, el('h3', { class: 'sect' }, 'Parts for Camp Tallow'), el('p', {}, 'The camp is just below Dead Air. These have to travel in your cargo hold.'), this.need(CAMP_REPAIR, p.store), btn('Load the parts', () => { for (const [n, k] of CAMP_REPAIR) g.loadUp(ID[n], Math.max(0, k - (p.cargo[ID[n]] ?? 0))); this.ship(); }, { off: !g.need(CAMP_REPAIR) })),
      p.bertha === 'new' && p.said.includes('z1') && el('div', {}, el('h3', { class: 'sect' }, 'A gift'), el('p', { class: 'mute' }, 'Dr. Okonjo suggests bringing frozen bugs to whoever makes the big webs. Load them from the Sell page.')),
    ];
  }

  private garagePage(): Kid[] {
    const g = this.game, p = g.p, L = p.look;
    const pic = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, k = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.width = w * k + 'px'; draw(c.getContext('2d')!); return c; };
    const card = (own: boolean, on: boolean, c: HTMLCanvasElement, d: { name: string; what: string; trade: string; how: string }, wear: () => void) => el('button', { class: 'card' + (own ? '' : ' locked'), type: 'button', disabled: !own, 'aria-pressed': String(on), on: () => { wear(); this.sound.event({ e: 'click' }); this.ship(); } }, c, el('b', {}, own ? d.name : 'Not found yet'), el('small', {}, own ? d.what : d.how), own && el('small', { style: 'color:var(--ice)' }, d.trade));
    return [
      el('h3', { class: 'sect' }, 'Machine'),
      el('div', { class: 'cards' }, ...(Object.keys(MACHINES) as MachineId[]).map((m) => card(p.machines.includes(m), L.m === m, pic(130, MH, (c) => { machine(c, { ...L, m }, 0, { x: 88, y: MH - 27, down: false, turn: 0 }); }, 1.4), MACHINES[m], () => g.wear({ m })))),
      el('h3', { class: 'sect' }, 'Paint'),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, ...[0, 1, 2].map((v) => el('button', { class: 'card', type: 'button', 'aria-pressed': String(L.v === v), 'aria-label': `Paint ${v + 1}`, on: () => { g.wear({ v }); this.ship(); } }, pic(MW, 64, (c) => { c.translate(0, -28); machine(c, { ...L, v }, 0, null); })))),
      el('h3', { class: 'sect' }, 'Driver'),
      el('div', { class: 'cards' }, ...(Object.keys(DRIVERS) as DriverId[]).map((d) => card(p.drivers.includes(d), L.d === d, pic(64, 58, (c) => { driver(c, d, 0); }, 2), DRIVERS[d], () => g.wear({ d })))),
    ];
  }

  private crewPage(): Kid[] {
    const p = this.game.p, o = [...OKONJO].sort((a, b) => a.at - b.at).filter((q) => p.record >= q.at && (q.at !== 640 || p.said.includes('ambrose'))).pop()!;
    const line = (f: Face, text: string) => el('div', { style: 'display:flex;gap:16px;align-items:flex-start;margin-bottom:22px' }, el('div', { style: 'flex:none' }, Object.assign(face(f), { style: face(f).getAttribute('style') + ';width:96px;height:96px;background-size:auto 96px' })), el('div', {}, el('b', { style: 'font-size:26px;color:var(--ice)' }, NAMES[f]), el('p', { style: 'font-size:18px;max-width:56ch' }, text)));
    const iris = p.first ? 'You have seen it, then. I was there. I said "nine hundred people", and I was right, and I have been right for 300 years. It has not helped.' : p.arch ? 'The furnace runs without him, and he sleeps. I have told the nine hundred. In my way. I dimmed the lamps by one percent, slowly.' : p.truth ? 'I counted again. You are the first one who said thank you.' : p.graves ? '...' : p.said.includes('deck') ? 'A painted wall. I am sure there is a normal explanation. I am looking for it. Please do not read the letters out loud.' : p.words.length ? 'The mushroom and I spoke on the radio. It asked how I am. Nobody asks that. I said: operational.' : p.copy > 44 ? `The number on your door says ${p.copy}. I would not worry about it. I do, but that is my job.` : p.camp ? 'I found the crew list of Camp Tallow. Your name is on it. It is a common name.' : p.said.includes('ambrose') ? 'You met somebody in a garden. There is no garden on my plans. There is no "on" on my plans, below 200 metres.' : 'Nine hundred people are asleep behind me. I read them the depth numbers at night. They like the big ones.';
    return [p.logs > 0 && el('div', { style: 'margin-bottom:18px' }, btn(`Read the crew logs (${p.logs} of ${LOGS.length})`, () => this.log(p.logs - 1, true)), ' ', p.seen.length > 0 && btn(`Look at the memories (${p.seen.length} of ${MEMORIES.length})`, () => this.scene([...p.seen].sort((a, b) => a - b)[0], true))), line('iris', iris), line('okonjo', o.text), el('p', { class: 'mute' }, `Deepest so far: ${num(p.record)} m. Trips: ${p.trips}. Pieces sold: ${num(p.sold)}. Copies used: ${p.copy - 41}.`)];
  }

  // ---- cargo, map, menus
  /** The inventory: one square per cargo slot, then weapons and parts. */
  cargo(pick: number | null = null) {
    const g = this.game, p = g.p, ids = Object.keys(p.cargo).map(Number).sort((a, b) => a - b);
    const slots = ids.flatMap((id) => Array.from({ length: Math.ceil(p.cargo[id] / PER_SLOT) }, (_, k) => ({ id, n: Math.min(PER_SLOT, p.cargo[id] - k * PER_SLOT) })));
    const sel = pick !== null && p.cargo[pick] ? pick : null;
    const cells = Array.from({ length: Math.max(g.maxSlots, slots.length) }, (_, i) => {
      const q = slots[i];
      return q ? el('button', { class: 'slot', type: 'button', 'aria-pressed': String(q.id === sel), 'aria-label': `${q.n} ${ITEMS[q.id].name}`, title: ITEMS[q.id].name, on: () => this.cargo(q.id) }, itemIcon(q.id), el('em', {}, String(q.n))) : el('div', { class: 'slot' });
    });
    const about = sel === null
      ? el('p', { class: 'mute' }, slots.length ? 'Pick something to see what it is for.' : 'Empty. Drill into anything that glitters.')
      : el('div', { class: 'row', style: 'grid-template-columns:40px 1fr auto' }, itemIcon(sel), el('div', {}, el('b', {}, `${ITEMS[sel].name} × ${p.cargo[sel]}`), el('br'), el('small', {}, `${ITEMS[sel].use}. Sells for ${g.price(sel)}`)), el('div', { class: 'act' }, ITEMS[sel].eat && btn(ITEMS[sel].eat!, () => { const t = g.eat(sel); if (t) { this.close(); this.say(null, t); } else this.say(null, 'That would be wasted right now.'); }, { go: true }), btn('Drop all', () => { delete p.cargo[sel]; this.cargo(); })));
    const gun = (k: WeaponId, where: string) => el('div', { class: 'card gun' }, gearIcon(k, true), el('div', {}, el('b', {}, WEAPONS[k].name), el('br'), el('small', {}, `${where}. Damage ${WEAPONS[k].dmg}, ${WEAPONS[k].power} power`)));
    const guns = [...p.slots.map((k, i) => k && gun(k, i ? 'Right click' : 'Left click')), ...p.owned.filter((k) => !p.slots.includes(k)).map((k) => gun(k, 'On the ship'))].filter((k) => !!k);
    this.show('cargo', '', el('div', { class: 'box', style: 'width:min(720px,100%)', role: 'dialog', 'aria-label': 'Inventory' }, el('header', {}, el('h2', {}, 'Inventory'), el('span', { class: 'money' }, `${g.usedSlots} of ${g.maxSlots} slots`)),
      el('div', { class: 'body' }, el('h3', { class: 'sect' }, 'Cargo'), el('div', { class: 'slots' }, ...cells), el('div', { class: 'about' }, about), p.aster && !g.docked && ids.length > 0 && btn(p.flown === p.trips ? 'Aster has flown this trip' : 'Aster: fly everything to the ship', () => { if (g.airmail()) { this.sound.coins(); this.onSave(); this.cargo(); } }, { off: p.flown === p.trips }),
        el('h3', { class: 'sect' }, 'Weapons'), guns.length ? el('div', { class: 'cards' }, ...guns) : el('p', { class: 'mute' }, 'None yet. The ship sells a flare gun.'), el('h3', { class: 'sect' }, 'Machine'), this.fitted()),
      el('footer', {}, el('p', {}, 'Five of the same ore share one slot.'), btn('Close', () => this.close(), { go: true }))), () => this.close());
    if (sel !== null && !ITEMS[sel].eat) (document.querySelector('.slot[aria-pressed=true]') as HTMLElement).focus({ preventScroll: true });
  }

  map() {
    const g = this.game, p = g.p, w = g.world, low = Math.min(H - 1, Math.max(150, p.record + 40)), k = 2, c = document.createElement('canvas');
    const x0 = Math.max(0, Math.min(W - 260, Math.floor(p.x) - 130)), vw = 260;
    c.id = 'map'; c.width = vw; c.height = low;
    const q = c.getContext('2d')!, im = q.createImageData(vw, low), d = im.data;
    const col = [[46, 62, 84], [26, 66, 128], [22, 72, 74], [74, 34, 110], [50, 62, 112], [104, 36, 34], [30, 86, 104], [96, 66, 40]], open = [[176, 202, 222], [126, 190, 240], [130, 206, 176], [214, 150, 240], [168, 184, 232], [255, 176, 130], [170, 240, 240], [120, 184, 244]];
    for (let y = 0; y < low; y++) for (let x = 0; x < vw; x++) {
      const X = x + x0, i = (y * vw + x) * 4;
      if (!g.explored[(y >> 2) * (W / 4) + (X >> 2)]) continue;
      const t = w.get(X, y), z = w.zone(X, y), v = t === AIR ? open[z] : t === BRINE ? [60, 150, 150] : t === DEAD ? [214, 130, 30] : t === PRESS ? [120, 112, 140] : t === FLESH ? [150, 66, 108] : t === GROWTH ? [120, 70, 150] : t === HOT ? [130, 170, 50] : t === LAVA ? [255, 110, 20] : t === CLOUD ? [90, 116, 190] : t === FROST ? [150, 190, 240] : t === WAX ? [170, 104, 24] : col[z];
      d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255;
    }
    q.putImageData(im, 0, 0);
    const dot = (x: number, y: number, color: string, s = 5) => { q.fillStyle = '#05080f'; q.fillRect(x - x0 - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2); q.fillStyle = color; q.fillRect(x - x0 - s / 2, y - s / 2, s, s); };
    const R = w.rooms, seen = (r: { x: number; y: number; w: number }) => g.explored[(r.y >> 2) * (W / 4) + ((r.x + r.w / 2) >> 2)];
    const legend: [string, string][] = [['#ffd84a', 'You'], ['#ffffff', 'The ship']];
    dot(SHIP_X, 3, '#ffffff', 6);
    if (seen(R.garden)) { dot(R.garden.x + 6, R.garden.y + 3, '#8fdc8a', 6); legend.push(['#8fdc8a', 'Ambrose']); }
    if (seen(R.bertha)) { dot(R.bertha.x + 14, R.bertha.y + 5, '#c86cf0', 6); legend.push(['#c86cf0', 'Bertha']); }
    if (seen(R.camp)) { dot(R.camp.x + 6, R.camp.y + 3, '#ffb04a', 6); legend.push(['#ffb04a', 'Camp Tallow']); }
    if (seen(R.murmur)) { dot(R.murmur.x + 7, R.murmur.y + 3, '#ff8ac0', 6); legend.push(['#ff8ac0', 'Murmur']); }
    if (seen(R.truffle)) { dot(R.truffle.x + 12, R.truffle.y + 5, '#ff5a4f', 6); legend.push(['#ff5a4f', 'Old Truffle']); }
    for (const [id, c, n] of [['tansy', '#6aa8ff', 'Tansy'], ['quarters', '#ffd8a0', 'Deck 9'], ['kest', '#7ad8b0', 'Warden Kest'], ['graves', '#c8ced8', 'The Machine Graveyard'], ['hive', '#f0ac2e', 'The Honey Works'], ['copy', '#e8dcc0', 'Copy 17'], ['reactor', '#8df0c0', 'The Quiet Reactor'], ['arch', '#a878ff', 'The Archsorcerer'], ['reading', '#5cc4cc', 'The Librarian'], ['memory', '#ffffff', 'The oldest glass'], ['tree', '#7cc84a', 'The old tree'], ['one', '#ffffff', 'Copy 1'], ['chair', '#d8432e', 'The chair']] as const) if (seen(R[id])) { dot(R[id].x + R[id].w / 2, R[id].y + 3, c, 6); legend.push([c, n]); }
    if (p.lake && !p.fish) { dot(p.lake.x + 15, p.lake.y + 5, '#6a9cff', 6); legend.push(['#6a9cff', 'The Old Fish']); }
    const full = p.wrecks.filter((s) => Object.keys(s.bag).length);
    for (const s of p.wrecks) dot(s.x, s.y, full.includes(s) ? '#ff7a62' : '#7389a2');
    if (full.length) legend.push(['#ff7a62', 'Your old digger, with cargo']);
    dot(p.x, Math.max(2, p.y - 1), '#ffd84a', 6);
    c.style.width = vw * k + 'px';
    const body = el('div', { class: 'body', tabindex: 0, 'data-focus': '', 'aria-label': 'Map' }, c);
    this.show('map', '', el('div', { class: 'box', style: 'width:min(640px,100%);height:92vh', role: 'dialog', 'aria-label': 'Map' }, el('header', {}, el('h2', {}, 'Map'), el('span', { class: 'mute' }, `Deepest: ${num(p.record)} m`)), body,
      el('footer', {}, el('div', { class: 'legend', style: 'margin-right:auto' }, ...legend.map(([a, b]) => el('span', { style: `--c:${a}` }, b))), btn('Close', () => this.close(), { go: true }))), () => this.close());
    body.scrollTop = p.y * (c.clientWidth / vw) - body.clientHeight / 2;
  }

  private help() {
    const k = (c: string) => this.keys.key(c), rows: [string, string][] = [
      [`${k('KeyA')}  ${k('KeyD')}`, 'Drive, and drill sideways'], [k('KeyS'), 'Drill down'], [`${k('KeyW')} or space`, 'Jets'], ['Mouse', 'Aim, left and right click to fire'], [k('KeyE'), 'Talk, open'], [k('KeyF'), 'Lamp on or off'], [k('KeyR'), 'Use water ice as air'],
      [k('KeyQ'), 'Scanner'], [k('KeyM'), 'Map'], ['Tab', 'Inventory'], [k('KeyH'), 'Rescue rope: home, without cargo'], ['Esc', 'Pause']];
    return el('div', { class: 'keys' }, ...rows.flatMap(([a, b]) => [el('kbd', {}, a), el('span', {}, b)]));
  }

  pause() {
    const full = document.fullscreenEnabled && this.keys.touch, touch = 'The stick appears under your left thumb: push sideways to drive and drill, pull down to drill down. The big button on the right is the jets. Weapons aim by themselves. Buttons show up when they are useful.';
    const pads = 'Stick to move, A for jets, triggers to fire, X to talk, Y for the lamp, LB scanner, RB air, View for the map, press the left stick for the inventory.';
    const mute = () => { this.sound.mute(!this.sound.muted); try { localStorage.setItem('cold-core-mute', this.sound.muted ? '1' : ''); } catch { /* storage is off */ } this.pause(); };
    this.show('pause', '', el('div', { class: 'box', style: 'width:min(820px,100%)', role: 'dialog', 'aria-label': 'Pause' }, el('header', {}, el('h2', {}, 'Paused'), el('span', { class: 'mute' }, `World ${this.game.p.seed}`)),
      el('div', { class: 'body two' }, this.keys.touch ? el('div', {}, el('h3', { class: 'sect' }, 'Touch'), el('p', {}, touch)) : el('div', {}, el('h3', { class: 'sect' }, 'Keyboard and mouse'), this.help()), el('div', {}, !this.keys.touch && el('h3', { class: 'sect' }, 'Gamepad'), !this.keys.touch && el('p', {}, pads), el('h3', { class: 'sect' }, 'Good to know'), el('p', {}, 'The white mark on a gauge shows what the way home costs. When the bar reaches the mark, turn around.'), el('p', { style: 'margin-top:8px' }, 'The game saves by itself every few seconds, on this device.'), this.keys.touch && el('p', { style: 'margin-top:8px' }, 'For a full screen on an iPhone, use Share, then Add to Home Screen. The home screen version keeps its own saved game.'))),
      el('footer', {}, btn(this.sound.muted ? 'Sound: off' : 'Sound: on', mute), full && btn(document.fullscreenElement ? 'Leave full screen' : 'Full screen', () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); this.close(); }), btn('Title screen', () => { this.onSave(); this.title(true); }), el('p'), btn('Continue', () => this.close(), { go: true }))), () => this.close());
  }

  rope() {
    this.talk({ who: 'iris', text: 'I can pull you up on the rescue rope. You keep everything except the cargo on board.', opts: [{ label: 'Stay here' }, { label: 'Pull me up', main: false, go: () => { this.close(); this.game.rescue(); this.onSave(); } }] });
  }

  title(saved: boolean, sure = false) {
    $('#hud').hidden = true;
    $('#toasts').replaceChildren();
    const seed = el('input', { type: 'text', inputmode: 'numeric', maxlength: 9, placeholder: 'Random', 'aria-label': 'World number', id: 'seed' }) as HTMLInputElement;
    const start = () => this.onNew(Number(seed.value.replace(/\D/g, '')) || 1 + Math.floor(Math.random() * 999999));
    const box = el('div', { class: 'menu' }, el('h1', {}, 'Cold Core'), el('p', {}, 'Your ship crashed on a planet with no sun. Dig for ore, sell it, dig deeper. It starts as a normal mining job.'),
      saved && !sure && btn('Continue', () => this.onContinue(), { go: true }),
      sure ? el('p', {}, 'This replaces your saved game. Sure?') : null,
      btn(sure ? 'Yes, start again' : saved ? 'New game' : 'Start digging', () => (saved && !sure ? this.title(true, true) : start()), { go: !saved || sure }),
      sure && btn('Keep my game', () => this.title(true)),
      (!saved || sure) && el('form', {}, el('label', { for: 'seed' }, 'World number'), seed));
    box.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); start(); });
    this.show('title', 'clear', box, () => { if (sure) this.title(true); });
  }
}
