// Synthesized sound effects for Star-Moon Tower Defense (no external audio files).
export class TDAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private lastSfx: Record<string, number> = {};

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.22;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }

  unlock() { this.ensure(); }

  private gate(key: string, ms: number): boolean {
    const now = performance.now();
    if (this.lastSfx[key] && now - this.lastSfx[key] < ms) return false;
    this.lastSfx[key] = now;
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.15, delay = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.016, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private noise(dur: number, vol = 0.14, filterFreq = 1200, delay = 0, slideTo?: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + delay + dur);
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(ctx.currentTime + delay);
  }

  click() { this.tone(780, 0.06, 'sine', 0.09, 0, 980); }
  deploy() { this.noise(0.14, 0.16, 500, 0, 160); this.tone(320, 0.18, 'triangle', 0.14, 0, 620); this.tone(640, 0.2, 'sine', 0.1, 0.06); }
  retreat() { this.tone(520, 0.18, 'triangle', 0.12, 0, 220); }
  shoot() { if (!this.gate('shoot', 90)) return; this.tone(900 + Math.random() * 250, 0.09, 'triangle', 0.07, 0, 420); }
  laser() { if (!this.gate('laser', 110)) return; this.tone(1400, 0.2, 'sawtooth', 0.07, 0, 500); this.tone(2100, 0.16, 'sine', 0.06, 0, 900); }
  hit() { if (!this.gate('hit', 110)) return; this.noise(0.08, 0.08, 900, 0, 300); }
  boom() { this.noise(0.95, 0.35, 900, 0, 60, 'lowpass'); this.tone(140, 0.9, 'sine', 0.32, 0, 32); this.noise(0.55, 0.2, 1600, 0.05, 240); }
  thunder() { this.noise(0.8, 0.22, 700, 0, 90); this.tone(110, 0.7, 'sawtooth', 0.1, 0, 45); }
  gold() { if (!this.gate('gold', 300)) return; for (let i = 0; i < 4; i++) this.tone(1320 + i * 330, 0.35, 'sine', 0.07, i * 0.06); }
  interrupt() { this.noise(0.3, 0.2, 3400, 0, 1200); for (let i = 0; i < 4; i++) this.tone(1600 - i * 240, 0.16, 'triangle', 0.11, i * 0.04); }
  alarm() { if (!this.gate('alarm', 900)) return; this.tone(660, 0.18, 'square', 0.07, 0, 520); this.tone(660, 0.18, 'square', 0.07, 0.25, 520); }
  skill() { this.tone(440, 0.3, 'triangle', 0.13, 0, 880); this.tone(660, 0.35, 'sine', 0.1, 0.08, 1320); }
  victory() { const seq = [523.25, 659.25, 783.99, 1046.5]; seq.forEach((f, i) => this.tone(f, i === 3 ? 0.7 : 0.22, 'triangle', 0.15, i * 0.15)); }
  defeat() { const seq = [392, 349.23, 311.13, 261.63]; seq.forEach((f, i) => this.tone(f, 0.34, 'sine', 0.13, i * 0.2)); }
}
