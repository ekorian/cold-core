import type { Ev } from './sim.ts';

/** Every sound is made by the browser. There are no sound files. */
export class Sound {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private hiss!: AudioBuffer;
  private engine: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; f: BiquadFilterNode } | null = null;
  private jet: GainNode | null = null;
  private last: Record<string, number> = {};
  muted = false;

  /** Browsers only allow sound after a click or a key. */
  start() {
    if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    const c = (this.c = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = this.muted ? 0 : 0.5;
    this.out.connect(c.destination);
    this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = c.createOscillator(), sub = c.createOscillator(), gain = c.createGain(), f = c.createBiquadFilter();
    osc.type = 'sawtooth'; osc.frequency.value = 70; sub.type = 'square'; sub.frequency.value = 35;
    f.type = 'lowpass'; f.frequency.value = 420; gain.gain.value = 0;
    osc.connect(f); sub.connect(f); f.connect(gain); gain.connect(this.out);
    osc.start(); sub.start();
    this.engine = { osc, sub, gain, f };
    const n = c.createBufferSource(), jf = c.createBiquadFilter();
    n.buffer = this.hiss; n.loop = true; jf.type = 'bandpass'; jf.frequency.value = 520; jf.Q.value = 0.7;
    this.jet = c.createGain(); this.jet.gain.value = 0;
    n.connect(jf); jf.connect(this.jet); this.jet.connect(this.out); n.start();
  }
  mute(m: boolean) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.c.currentTime, 0.03); }

  loop(drilling: boolean, jets: boolean, k: number) {
    if (!this.c || !this.engine || !this.jet) return;
    const t = this.c.currentTime;
    this.engine.gain.gain.setTargetAtTime(drilling ? 0.13 : 0, t, 0.03);
    this.engine.osc.frequency.setTargetAtTime(72 + k * 34, t, 0.02);
    this.engine.f.frequency.setTargetAtTime(380 + k * 500, t, 0.02);
    this.jet.gain.setTargetAtTime(jets ? 0.16 : 0, t, 0.06);
  }

  private tone(f: number, to: number, len: number, vol = 0.2, type: OscillatorType = 'square', at = 0) {
    const c = this.c!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.02);
  }
  private noise(f: number, len: number, vol = 0.3, to = f) {
    const c = this.c!, t = c.currentTime, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.hiss; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(b); b.connect(g); g.connect(this.out); n.start(t, Math.random() * 0.5); n.stop(t + len);
  }
  chime(notes: number[], step = 0.08, vol = 0.14) { if (this.c) notes.forEach((n, i) => this.tone(n, n, 0.28, vol, 'triangle', i * step)); }

  event(e: Ev) {
    if (!this.c || this.muted) return;
    const now = this.c.currentTime, key = e.e;
    if (now - (this.last[key] ?? -1) < 0.045) return;
    this.last[key] = now;
    if (e.e === 'dug') this.noise(900, 0.14, 0.3, 160);
    else if (e.e === 'ore') this.chime([660, 990], 0.06);
    else if (e.e === 'clink') this.tone(1900, 1200, 0.07, 0.07);
    else if (e.e === 'hit') { this.tone(220, 60, 0.3, 0.3, 'sawtooth'); this.noise(600, 0.25, 0.3); }
    else if (e.e === 'puff') this.noise(1600, 0.25, 0.2, 200);
    else if (e.e === 'boom') { this.noise(700, 0.9, 0.7, 50); this.tone(110, 30, 0.7, 0.4, 'sine'); }
    else if (e.e === 'thud') { this.noise(300, 0.3, 0.6, 60); this.tone(80, 34, 0.3, 0.4, 'sine'); }
    else if (e.e === 'shot') e.w === 'flare' ? this.noise(2400, 0.35, 0.22, 400) : e.w === 'rivet' ? this.tone(420, 90, 0.09, 0.2) : e.w === 'frost' ? this.noise(5200, 0.3, 0.2, 1800) : e.w === 'magnet' ? this.tone(160, 900, 0.16, 0.22, 'triangle') : this.tone(1400, 200, 0.18, 0.14, 'sawtooth');
    else if (e.e === 'bounce') this.tone(180, 620, 0.22, 0.2, 'sine');
    else if (e.e === 'pulse') { this.tone(160, 1200, 0.5, 0.22, 'sine'); this.tone(320, 80, 0.7, 0.18, 'triangle'); }
    else if (e.e === 'memory') this.chime([392, 494, 587, 740, 988], 0.16, 0.12);
    else if (e.e === 'page') this.noise(3800, 0.18, 0.25, 1400);
    else if (e.e === 'beam') { this.tone(900, 120, 0.35, 0.25, 'sawtooth'); this.noise(3000, 0.3, 0.2, 400); }
    else if (e.e === 'strike') { this.noise(5000, 0.5, 0.45, 90); this.tone(1800, 60, 0.2, 0.2, 'square'); }
    else if (e.e === 'rod') this.chime([330, 440, 587, 880], 0.07, 0.2);
    else if (e.e === 'sizzle') this.noise(6000, 0.6, 0.35, 900);
    else if (e.e === 'horn') { this.tone(311, 311, 1.1, 0.16, 'sawtooth'); this.tone(370, 370, 1.1, 0.12, 'sawtooth'); this.tone(466, 466, 1.1, 0.1, 'sawtooth'); }
    else if (e.e === 'door') { this.tone(120, 70, 0.4, 0.3, 'square'); this.chime([784, 1046], 0.12); }
    else if (e.e === 'log') this.chime([587, 740, 880], 0.09);
    else if (e.e === 'cast') this.chime([1046, 1174, 1318, 1568], 0.12, 0.06);
    else if (e.e === 'grow' && e.hedge) this.noise(1200, 0.3, 0.25, 300);
    else if (e.e === 'splash') this.noise(1400, 0.5, 0.4, 120);
    else if (e.e === 'lake') { this.noise(500, 1.6, 0.7, 40); this.tone(70, 26, 1.4, 0.4, 'sine'); }
    else if (e.e === 'gauge') this.chime([523, 659, 784]);
    else if (e.e === 'unlock') this.chime([523, 659, 784, 1046, 1318], 0.09);
    else if (e.e === 'radio') this.chime([880, 740], 0.07, 0.06);
    else if (e.e === 'dock') this.chime([392, 523], 0.1);
    else if (e.e === 'dead') this.chime([392, 330, 262, 196], 0.16);
    else if (e.e === 'click') this.tone(700, 500, 0.05, 0.1);
    else if (e.e === 'ice') this.tone(2400, 1500, 0.12, 0.05, 'triangle');
  }
  /** The furnace bell. */
  toll(vol: number) { if (this.c && !this.muted) for (const [f, l] of [[196, 2.6], [392, 1.8], [523, 1.1]] as const) this.tone(f, f * 0.995, l, vol, 'sine'); }
  coins() { this.chime([988, 1318, 1568], 0.06, 0.12); }
  buy() { this.chime([440, 554, 659, 880], 0.07); }
}
