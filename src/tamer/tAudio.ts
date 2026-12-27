// 《星灵封印录》Web Audio 合成音效
export class TAudio {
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
    } catch { /* ignore */ }
  }

  dispose(): void {
    try { if (this.ctx) void this.ctx.close(); this.ctx = null; } catch { /* ignore */ }
  }

  private tone(f: number, d: number, type: OscillatorType = 'sine', g = 0.07, delay = 0, slide?: number): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + d);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(g, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(gain);
      gain.connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + d + 0.03);
    } catch { /* ignore */ }
  }

  private noise(d: number, g = 0.06, delay = 0, hp = 700): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const len = Math.floor(ctx.sampleRate * d);
      const b = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = b.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const s = ctx.createBufferSource(); s.buffer = b;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
      const gn = ctx.createGain(); gn.gain.setValueAtTime(g, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      s.connect(f); f.connect(gn); gn.connect(ctx.destination);
      s.start(t0);
    } catch { /* ignore */ }
  }

  click(): void { this.tone(680, 0.06, 'triangle', 0.05); }
  throwBall(): void { this.noise(0.18, 0.06, 0, 900); this.tone(420, 0.22, 'sine', 0.06, 0, 980); }
  absorb(): void { this.tone(880, 0.3, 'sine', 0.06, 0, 260); this.tone(1320, 0.25, 'triangle', 0.04, 0.08, 520); }
  shake(): void { this.tone(150, 0.09, 'triangle', 0.11, 0, 95); this.noise(0.06, 0.05, 0, 300); }
  catchSuccess(): void {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.08, i * 0.085));
    this.tone(2093, 0.5, 'sine', 0.05, 0.45);
  }
  breakout(): void { this.noise(0.2, 0.1, 0, 1200); this.tone(520, 0.25, 'sawtooth', 0.06, 0, 150); }
  hit(): void { this.noise(0.11, 0.09, 0, 500); this.tone(220, 0.12, 'square', 0.05, 0, 110); }
  superHit(): void { this.hit(); this.tone(780, 0.16, 'sawtooth', 0.07, 0.02, 420); }
  ult(): void {
    this.tone(220, 0.7, 'sawtooth', 0.08, 0, 660);
    this.noise(0.5, 0.12, 0.35, 150);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.08, 0.4 + i * 0.07));
  }
  heal(): void { [587, 740, 880, 1174].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.05, i * 0.07)); }
  levelUp(): void { [523, 587, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.07, i * 0.07)); }
  evolve(): void {
    [261.6, 329.6, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.07, i * 0.1));
    this.noise(0.8, 0.04, 0.2, 2400);
  }
  victory(): void { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, i * 0.12)); }
  coin(): void { this.tone(1318, 0.09, 'square', 0.04); this.tone(1760, 0.16, 'square', 0.04, 0.07); }
}
