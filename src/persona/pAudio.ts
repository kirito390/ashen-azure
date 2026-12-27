// Web Audio 合成音效 — 影时回廊
export class PAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  unlock(): void {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      // ignore
    }
  }

  dispose(): void {
    try {
      if (this.ctx) void this.ctx.close();
      this.ctx = null;
    } catch {
      // ignore
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0, slideTo?: number): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch {
      // ignore
    }
  }

  private noise(dur: number, gain = 0.08, delay = 0, highpass = 600): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = highpass;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(t0);
    } catch {
      // ignore
    }
  }

  click(): void { this.tone(740, 0.06, 'triangle', 0.05); }
  card(): void { this.noise(0.12, 0.06, 0, 1800); this.tone(1200, 0.1, 'sine', 0.04, 0.03, 1600); }
  slash(): void { this.noise(0.16, 0.1, 0, 900); this.tone(520, 0.12, 'sawtooth', 0.05, 0, 160); }
  magic(): void { this.tone(420, 0.28, 'sine', 0.07, 0, 980); this.tone(630, 0.24, 'triangle', 0.05, 0.04, 1320); }
  explosion(): void { this.noise(0.45, 0.14, 0, 120); this.tone(110, 0.4, 'sawtooth', 0.09, 0, 38); }
  weak(): void {
    this.noise(0.18, 0.09, 0, 2400);
    this.tone(1568, 0.14, 'triangle', 0.09, 0);
    this.tone(2093, 0.18, 'triangle', 0.09, 0.07);
    this.tone(2637, 0.26, 'sine', 0.08, 0.14);
  }
  oneMore(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.08, i * 0.06));
  }
  allOut(): void {
    this.noise(0.7, 0.18, 0, 90);
    this.tone(82, 0.65, 'sawtooth', 0.12, 0, 32);
    // 爵士定格和弦
    [220, 261.63, 329.63, 392, 493.88].forEach((f) => this.tone(f, 1.1, 'triangle', 0.045, 0.45));
  }
  theurgy(): void {
    this.tone(261.63, 0.8, 'sine', 0.08, 0);
    this.tone(392, 0.8, 'sine', 0.07, 0.1);
    this.tone(523.25, 0.9, 'triangle', 0.08, 0.2);
    this.explosion();
  }
  heal(): void {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) => this.tone(f, 0.32, 'sine', 0.06, i * 0.08));
  }
  guard(): void { this.tone(330, 0.18, 'triangle', 0.07, 0, 220); }
  levelUp(): void {
    [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.07, i * 0.08));
  }
  velvet(): void {
    this.tone(196, 1.2, 'sine', 0.08, 0);
    this.tone(293.66, 1.2, 'sine', 0.07, 0.12);
    this.tone(392, 1.4, 'triangle', 0.06, 0.25);
  }
  hurt(): void { this.tone(180, 0.14, 'sawtooth', 0.06, 0, 90); }
  victory(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.08, i * 0.12));
  }
}
