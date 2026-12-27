// Web Audio synthesizer for Star-Moon Card Pavilion (independent of Phaser & Atelier audio).

export class CardAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private lastHit = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.24;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() { this.ensure(); }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.16, delay = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.018, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  private noise(dur: number, vol = 0.12, filterFreq = 1800, delay = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + delay + dur);
    f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(ctx.currentTime + delay);
  }

  dice() {
    const base = 1500 + Math.random() * 600;
    for (let i = 0; i < 3; i++) {
      this.tone(base + i * 240, 0.045, 'triangle', 0.09, i * 0.055);
    }
  }
  select() { this.tone(760, 0.07, 'sine', 0.09, 0, 980); }
  flip() { this.noise(0.11, 0.1, 2400, 0, 900); }
  card() { this.noise(0.14, 0.14, 2000, 0, 700); this.tone(620, 0.16, 'triangle', 0.08, 0.03, 880); }
  heal() { this.tone(523.25, 0.22, 'sine', 0.13); this.tone(659.25, 0.25, 'sine', 0.12, 0.08); this.tone(783.99, 0.32, 'sine', 0.1, 0.16); }
  shield() { this.tone(420, 0.18, 'triangle', 0.14, 0, 660); this.tone(840, 0.16, 'sine', 0.08, 0.04); }

  hit() {
    const now = performance.now();
    if (now - this.lastHit < 65) return;
    this.lastHit = now;
    this.noise(0.16, 0.18, 950, 0, 220);
    this.tone(220, 0.18, 'sawtooth', 0.12, 0, 65);
  }

  react(colorSeed = 0) {
    const baseFreqs = [523.25, 587.33, 659.25, 698.46, 783.99, 880];
    const f = baseFreqs[colorSeed % baseFreqs.length];
    this.noise(0.24, 0.15, 1400, 0, 380);
    this.tone(f, 0.3, 'triangle', 0.15, 0);
    this.tone(f * 1.25, 0.32, 'triangle', 0.12, 0.06);
    this.tone(f * 1.5, 0.4, 'sine', 0.12, 0.12);
  }

  burst() {
    this.tone(180, 0.55, 'sawtooth', 0.09, 0, 960);
    this.tone(240, 0.55, 'triangle', 0.1, 0.05, 1280);
    this.noise(0.5, 0.22, 600, 0.48, 90);
    this.tone(110, 0.7, 'sine', 0.24, 0.48, 38);
    this.tone(440, 0.5, 'triangle', 0.12, 0.55, 880);
  }

  ko() {
    this.tone(320, 0.45, 'sawtooth', 0.14, 0, 60);
    this.noise(0.35, 0.18, 500, 0, 80);
  }

  packReveal() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, i) => this.tone(f, 0.45, 'sine', 0.11, i * 0.085));
  }

  victory() {
    const seq = [523.25, 659.25, 783.99, 1046.5];
    seq.forEach((f, i) => this.tone(f, i === 3 ? 0.65 : 0.2, 'triangle', 0.15, i * 0.14));
  }

  defeat() {
    const seq = [392, 349.23, 311.13, 261.63];
    seq.forEach((f, i) => this.tone(f, 0.32, 'sine', 0.13, i * 0.2));
  }
}
