// Web Audio API procedural sound effects for Diner mode (no external audio files)
export class DinerAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  private ac(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() { this.ac(); }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, delay = 0, slideTo?: number) {
    const ctx = this.ac();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, filterType: BiquadFilterType = 'lowpass', freq = 1000, gain = 0.12, delay = 0) {
    const ctx = this.ac();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const flt = ctx.createBiquadFilter(); flt.type = filterType; flt.frequency.value = freq;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(t0);
  }

  click() { this.tone(660, 0.06, 'triangle', 0.07); }
  chop(perfect = false) {
    this.noise(0.07, 'bandpass', 1800, 0.18);
    this.tone(240, 0.06, 'square', 0.06, 0, 120);
    if (perfect) { this.tone(1046, 0.12, 'sine', 0.09, 0.02); this.tone(1568, 0.16, 'sine', 0.07, 0.06); }
  }
  sizzle() { this.noise(0.35, 'highpass', 2600, 0.08); this.noise(0.2, 'bandpass', 1200, 0.06, 0.08); }
  bubble() { this.tone(320, 0.11, 'sine', 0.08, 0, 180); this.tone(440, 0.09, 'sine', 0.06, 0.08, 260); }
  season() { this.noise(0.16, 'highpass', 4200, 0.09); this.noise(0.12, 'highpass', 5200, 0.06, 0.1); }
  ding() {
    [880, 1108, 1318, 1760].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, i * 0.08));
  }
  slash() { this.noise(0.12, 'bandpass', 2400, 0.1); this.tone(520, 0.09, 'triangle', 0.05, 0, 220); }
  fire() { this.noise(0.28, 'lowpass', 700, 0.15); this.tone(160, 0.22, 'sawtooth', 0.04, 0, 70); }
  hit() { this.noise(0.08, 'lowpass', 900, 0.13); this.tone(150, 0.08, 'triangle', 0.08, 0, 80); }
  hurt() { this.tone(220, 0.16, 'sawtooth', 0.08, 0, 110); }
  pickup() { this.tone(620, 0.09, 'sine', 0.09); this.tone(930, 0.14, 'sine', 0.09, 0.06); }
  howl() { this.tone(300, 0.55, 'sawtooth', 0.06, 0, 560); this.tone(280, 0.5, 'triangle', 0.06, 0.1, 500); }
  dodge() { this.noise(0.14, 'bandpass', 1600, 0.08); }
  heart() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.35, 'sine', 0.07, i * 0.09)); }
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.09, i * 0.09)); }
  bad() { this.tone(300, 0.22, 'sawtooth', 0.06, 0, 210); this.tone(210, 0.3, 'triangle', 0.06, 0.15, 130); }

  dispose() { try { if (this.ctx) void this.ctx.close(); } catch { /* noop */ } this.ctx = null; }
}
