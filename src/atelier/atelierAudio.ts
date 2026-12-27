// Lightweight Web Audio synthesizer for the Atelier workshop (independent of Phaser AudioSystem).

export class AtelierAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  muted = false;
  private lastPenSfx = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.28;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() { this.ensure(); }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.18, delay = 0, slideTo?: number) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  pen() {
    const now = performance.now();
    if (now - this.lastPenSfx < 95) return;
    this.lastPenSfx = now;
    this.tone(1600 + Math.random() * 700, 0.05, 'triangle', 0.025, 0, 1100);
  }

  place() {
    this.tone(880, 0.14, 'sine', 0.14);
    this.tone(1320, 0.2, 'sine', 0.1, 0.05);
  }

  invert() {
    this.tone(520, 0.22, 'triangle', 0.14, 0, 1040);
    this.tone(1040, 0.18, 'sine', 0.1, 0.1, 780);
  }

  ringClose() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this.tone(n, 0.55, 'sine', 0.13, i * 0.055));
  }

  cast(elem: string) {
    if (elem === 'fire') { this.tone(220, 0.35, 'sawtooth', 0.12, 0, 70); this.tone(520, 0.2, 'triangle', 0.1); }
    else if (elem === 'water') { this.tone(640, 0.28, 'sine', 0.14, 0, 320); this.tone(920, 0.2, 'sine', 0.08, 0.06, 620); }
    else if (elem === 'wind') { this.tone(440, 0.32, 'triangle', 0.11, 0, 880); this.tone(660, 0.25, 'sine', 0.08, 0.05, 990); }
    else if (elem === 'earth') { this.tone(120, 0.3, 'square', 0.1, 0, 60); this.tone(240, 0.22, 'triangle', 0.1, 0.03); }
    else { this.tone(1046.5, 0.35, 'sine', 0.12); this.tone(1567.98, 0.3, 'sine', 0.09, 0.04); this.tone(523.25, 0.4, 'triangle', 0.08); }
  }

  explode() {
    this.tone(95, 0.6, 'sawtooth', 0.2, 0, 32);
    this.tone(64, 0.7, 'triangle', 0.22, 0.02, 24);
    this.tone(320, 0.25, 'square', 0.08, 0, 80);
  }

  hit() {
    this.tone(340 + Math.random() * 80, 0.07, 'square', 0.055, 0, 150);
  }

  error() {
    this.tone(180, 0.16, 'sawtooth', 0.1);
    this.tone(150, 0.22, 'sawtooth', 0.1, 0.1);
  }

  win() {
    const seq = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1318.5];
    seq.forEach((n, i) => { this.tone(n, 0.6, 'triangle', 0.14, i * 0.09); this.tone(n * 2, 0.45, 'sine', 0.06, i * 0.09 + 0.02); });
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.28;
    return this.muted;
  }

  dispose() {
    try { if (this.ctx) void this.ctx.close(); } catch { /* noop */ }
    this.ctx = null; this.master = null;
  }
}
