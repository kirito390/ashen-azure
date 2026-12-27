// Web Audio synthesizer: spell SFX, hits, coins, chimes, and two procedural music moods.

export type SfxName =
  | 'star' | 'zolt' | 'hit' | 'kill' | 'coin' | 'gem' | 'dash' | 'switch'
  | 'special' | 'hurt' | 'chest' | 'mimic' | 'levelup' | 'ui' | 'ult' | 'win' | 'lose' | 'shield' | 'slash' | 'comboWind' | 'comboFire' | 'system'
  | 'parry' | 'bite' | 'poison' | 'thunder' | 'brush' | 'dragon' | 'realm' | 'break';

const MUTE_KEY = 'ashen_azure.muted';
const throttleMap = new Map<string, number>();

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private mood: 'none' | 'field' | 'boss' | 'sao' | 'shield' | 'yuan' = 'none';
  private step = 0;
  muted = false;
  private disposed = false;

  constructor() {
    try { this.muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* ignore */ }
  }

  private ensure(): AudioContext | null {
    if (this.disposed) return null;
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.36;
        // gentle echo for spell/melody space
        const delay = this.ctx.createDelay(1.5);
        delay.delayTime.value = 0.33;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.25;
        this.musicGain.connect(this.master);
        this.musicGain.connect(delay);
        delay.connect(fb);
        fb.connect(delay);
        delay.connect(this.master);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() { this.ensure(); }

  dispose() {
    this.disposed = true;
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    if (this.ctx && this.ctx.state !== 'closed') this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try { localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0'); } catch { /* ignore */ }
    const ctx = this.ensure();
    if (this.master && ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, ctx.currentTime, 0.05);
    return this.muted;
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0, dest?: AudioNode | null) {
   try {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || this.master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
   } catch { /* audio context closed mid-callback */ }
  }

  private noise(dur: number, vol = 0.18, freq = 1400, delay = 0) {
   try {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.7);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter).connect(g).connect(this.master);
    src.start(ctx.currentTime + delay);
   } catch { /* audio context closed mid-callback */ }
  }

  sfx(name: SfxName) {
    if (this.disposed || this.muted) return;
    const now = performance.now();
    const minGap = name === 'star' || name === 'zolt' || name === 'hit' ? 45 : name === 'gem' ? 55 : name === 'brush' ? 40 : 0;
    if (minGap > 0 && now - (throttleMap.get(name) || 0) < minGap) return;
    throttleMap.set(name, now);

    switch (name) {
      case 'star':
        this.tone(980 + Math.random() * 120, 1520, 0.11, 'triangle', 0.06);
        break;
      case 'zolt':
        this.tone(260, 980, 0.15, 'sawtooth', 0.06);
        this.tone(1280, 640, 0.14, 'sine', 0.07);
        break;
      case 'hit':
        this.noise(0.06, 0.12, 1800);
        this.tone(200, 90, 0.06, 'triangle', 0.08);
        break;
      case 'kill':
        this.noise(0.2, 0.2, 900);
        this.tone(320, 80, 0.2, 'triangle', 0.12);
        break;
      case 'coin':
        this.tone(1046.5, 1046.5, 0.08, 'sine', 0.12);
        this.tone(1318.5, 1568, 0.16, 'sine', 0.11, 0.05);
        break;
      case 'gem':
        this.tone(740, 1180, 0.12, 'sine', 0.07);
        break;
      case 'dash':
        this.noise(0.18, 0.18, 1100);
        this.tone(500, 180, 0.16, 'sine', 0.08);
        break;
      case 'switch':
        this.tone(523.25, 1046.5, 0.18, 'triangle', 0.14);
        this.tone(783.99, 1567.98, 0.22, 'sine', 0.1, 0.04);
        break;
      case 'special':
        this.noise(0.35, 0.2, 1500);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, f * 1.4, 0.3, 'triangle', 0.09, i * 0.04));
        break;
      case 'shield':
        this.tone(330, 660, 0.28, 'sine', 0.15);
        this.tone(990, 880, 0.35, 'triangle', 0.08, 0.05);
        break;
      case 'hurt':
        this.noise(0.22, 0.28, 500);
        this.tone(220, 70, 0.28, 'sawtooth', 0.2);
        break;
      case 'chest':
        this.tone(392, 523.25, 0.14, 'triangle', 0.14);
        this.tone(523.25, 783.99, 0.2, 'triangle', 0.14, 0.1);
        break;
      case 'mimic':
        this.noise(0.25, 0.3, 700);
        this.tone(180, 65, 0.3, 'sawtooth', 0.2);
        this.tone(260, 95, 0.25, 'square', 0.1, 0.08);
        break;
      case 'levelup':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, f, 0.32, 'triangle', 0.13, i * 0.07));
        break;
      case 'ui':
        this.tone(660, 880, 0.08, 'sine', 0.12);
        break;
      case 'ult':
        this.noise(0.7, 0.26, 600);
        [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, f * 1.5, 1.2, i % 2 ? 'triangle' : 'sine', 0.12, i * 0.05));
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((f, i) => this.tone(f, f, 0.65, 'triangle', 0.14, i * 0.12));
        break;
      case 'slash':
        this.noise(0.09, 0.22, 3600);
        this.tone(1600, 480, 0.09, 'sawtooth', 0.05);
        break;
      case 'system':
        this.tone(880, 880, 0.12, 'sine', 0.11, 0);
        this.tone(1174.66, 1174.66, 0.12, 'sine', 0.11, 0.08);
        this.tone(1760, 1760, 0.26, 'sine', 0.12, 0.16);
        break;
      case 'comboWind':
        this.noise(1.1, 0.22, 700);
        [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, f * 1.6, 0.7, 'triangle', 0.07, i * 0.12));
        break;
      case 'comboFire':
        this.noise(0.8, 0.4, 950);
        this.tone(120, 38, 0.85, 'sawtooth', 0.28);
        this.tone(1400, 320, 0.7, 'sawtooth', 0.14);
        [523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((f, i) => this.tone(f, f, 0.9, 'sine', 0.1, 0.05 + i * 0.03));
        break;
      case 'parry':
        this.tone(1320, 1980, 0.18, 'triangle', 0.16);
        this.tone(660, 990, 0.24, 'sine', 0.13, 0.03);
        this.noise(0.08, 0.12, 5200);
        break;
      case 'bite':
        this.noise(0.16, 0.26, 750);
        this.tone(240, 65, 0.22, 'sawtooth', 0.16);
        this.tone(420, 120, 0.14, 'square', 0.08, 0.06);
        break;
      case 'poison':
        this.tone(420, 150, 0.3, 'sine', 0.09);
        this.noise(0.28, 0.1, 620);
        break;
      case 'thunder':
        this.noise(0.42, 0.3, 1200);
        this.tone(180, 42, 0.45, 'sawtooth', 0.18);
        this.tone(1900, 320, 0.2, 'square', 0.06);
        break;
      case 'brush':
        this.tone(740, 1180, 0.12, 'triangle', 0.08);
        this.tone(1180, 660, 0.1, 'sine', 0.05, 0.02);
        break;
      case 'dragon':
        this.tone(110, 55, 1.1, 'sawtooth', 0.2);
        this.tone(220, 330, 0.9, 'triangle', 0.12, 0.1);
        this.noise(0.9, 0.2, 520);
        [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => this.tone(f, f, 0.7, 'sine', 0.08, 0.1 + i * 0.08));
        break;
      case 'realm':
        [261.63, 329.63, 392, 493.88, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, f * 1.02, 0.8, 'triangle', 0.11, i * 0.075));
        this.noise(0.5, 0.14, 3000);
        break;
      case 'break':
        this.noise(0.3, 0.3, 2600);
        this.tone(880, 220, 0.3, 'square', 0.1);
        this.tone(1320, 440, 0.25, 'triangle', 0.1, 0.04);
        break;
      case 'lose':
        [392, 349.23, 311.13, 261.63].forEach((f, i) => this.tone(f, f * 0.96, 0.5, 'triangle', 0.14, i * 0.18));
        break;
    }
  }

  setMusic(mood: 'none' | 'field' | 'boss' | 'sao' | 'shield' | 'yuan') {
    if (mood === this.mood) return;
    this.mood = mood;
    this.step = 0;
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    if (mood === 'none') return;
    const ctx = this.ensure();
    if (!ctx) return;
    const interval = mood === 'boss' ? 210 : mood === 'sao' ? 185 : mood === 'shield' ? 230 : mood === 'yuan' ? 300 : 420;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.disposed || !this.musicGain) return;
      const i = this.step++;
      if (this.mood === 'field') {
        // Melancholic wandering Celtic-ish arpeggio in D minor
        const scale = [293.66, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33];
        const pattern = [0, 2, 4, 5, 4, 2, 3, 1, 0, 2, 4, 6, 5, 4, 2, 3];
        const note = scale[pattern[i % pattern.length]];
        this.tone(note, note, 1.4, 'sine', 0.11, 0, this.musicGain);
        if (i % 8 === 0) {
          const bass = [146.83, 130.81, 110.0, 123.47][Math.floor(i / 8) % 4];
          this.tone(bass, bass, 3.2, 'triangle', 0.1, 0, this.musicGain);
        }
      } else if (this.mood === 'sao') {
        // Fast techno-fantasy arpeggio in E minor for SAO Aincrad mode
        const arp = [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 493.88, 349.23, 440.0, 523.25, 698.46, 659.25, 523.25, 440.0, 392.0];
        const n = arp[i % arp.length];
        this.tone(n, n, 0.2, 'triangle', 0.065, 0, this.musicGain);
        this.tone(n * 2, n * 2, 0.1, 'sine', 0.025, 0.04, this.musicGain);
        if (i % 4 === 0) {
          const roots = [82.41, 65.41, 73.42, 98.0];
          const r = roots[Math.floor(i / 16) % 4];
          this.tone(r, r * 0.96, 0.55, 'sawtooth', 0.06, 0, this.musicGain);
          this.noise(0.05, 0.04, 5000);
        }
      } else if (this.mood === 'shield') {
        // Cheerful JRPG battle groove for Maple's guild raid
        const lead = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
        const n = lead[i % lead.length];
        this.tone(n, n, 0.24, 'square', 0.032, 0, this.musicGain);
        this.tone(n, n, 0.22, 'triangle', 0.055, 0.02, this.musicGain);
        if (i % 2 === 0) {
          const bass = [130.81, 164.81, 196.0, 174.61][Math.floor(i / 8) % 4];
          this.tone(bass, bass, 0.32, 'sawtooth', 0.05, 0, this.musicGain);
        }
        if (i % 4 === 2) this.noise(0.04, 0.03, 6000);
      } else if (this.mood === 'yuan') {
        // Pentatonic guzheng-like plucks (D Gong pentatonic) with taiko pulse
        const scale = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
        const pat = [5, 4, 2, 3, 1, 2, 0, 3, 4, 2, 5, 7, 6, 5, 4, 2];
        const n = scale[pat[i % pat.length]];
        this.tone(n, n * 0.995, 0.85, 'triangle', 0.075, 0, this.musicGain);
        this.tone(n * 2, n * 2, 0.18, 'sine', 0.025, 0.01, this.musicGain);
        if (i % 8 === 0) {
          const roots = [73.42, 98.0, 110.0, 82.41];
          const r = roots[Math.floor(i / 8) % 4];
          this.tone(r, r, 2.2, 'triangle', 0.1, 0, this.musicGain);
          this.tone(62, 40, 0.32, 'sine', 0.16, 0, this.musicGain);
        }
        if (i % 8 === 4) this.tone(58, 36, 0.26, 'sine', 0.11, 0, this.musicGain);
      } else {
        // Driving boss pulse in D harmonic minor
        const riff = [293.66, 293.66, 311.13, 293.66, 349.23, 329.63, 293.66, 277.18];
        this.tone(riff[i % 8], riff[i % 8], 0.18, 'sawtooth', 0.045, 0, this.musicGain);
        if (i % 4 === 0) this.tone(73.42, 55, 0.25, 'sine', 0.16, 0, this.musicGain);
        if (i % 2 === 1) this.noise(0.04, 0.03, 6000);
      }
    }, interval);
  }
}
