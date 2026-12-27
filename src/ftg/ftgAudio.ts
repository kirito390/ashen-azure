// 《星夜魔导格斗祭》Web Audio 合成音效与战斗配乐（纯程序合成，零外部音频资源）
export class FtAudio {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmMode: 'off' | 'menu' | 'battle' = 'off';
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
    this.stopBgm();
    try { if (this.ctx) void this.ctx.close(); this.ctx = null; } catch { /* ignore */ }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, delay = 0, endFreq?: number): void {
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
      if (endFreq && endFreq > 0) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch { /* ignore */ }
  }

  private noise(dur: number, gain = 0.08, filterFreq = 1200, type: BiquadFilterType = 'bandpass', delay = 0): void {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.setValueAtTime(filterFreq, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch { /* ignore */ }
  }

  click(): void { this.tone(660, 0.06, 'triangle', 0.05, 0, 880); }
  whoosh(): void { this.noise(0.12, 0.05, 1600, 'bandpass'); }

  hit(heavy = false): void {
    if (heavy) {
      this.tone(150, 0.2, 'sine', 0.22, 0, 42);
      this.noise(0.16, 0.16, 900, 'lowpass');
      this.tone(420, 0.07, 'square', 0.04, 0, 120);
    } else {
      this.tone(210, 0.1, 'sine', 0.14, 0, 70);
      this.noise(0.07, 0.1, 1500, 'bandpass');
    }
  }

  slash(): void { this.noise(0.16, 0.1, 2600, 'bandpass'); this.tone(880, 0.12, 'sawtooth', 0.035, 0, 240); }

  magic(): void {
    this.tone(523.25, 0.16, 'triangle', 0.07, 0, 1046);
    this.tone(783.99, 0.18, 'sine', 0.06, 0.03, 1568);
    this.noise(0.14, 0.04, 3200, 'highpass');
  }

  block(): void {
    this.tone(1180, 0.1, 'square', 0.045, 0, 820);
    this.tone(1760, 0.09, 'triangle', 0.04, 0.01);
    this.noise(0.05, 0.05, 2400, 'highpass');
  }

  justGuard(): void {
    // 清脆的金属圣钟泛音 + 上扬星光
    this.tone(1318.5, 0.5, 'sine', 0.13);
    this.tone(1975.5, 0.45, 'sine', 0.09, 0.02);
    this.tone(2637, 0.35, 'triangle', 0.05, 0.05);
    this.tone(659, 0.22, 'triangle', 0.08, 0.04, 1318);
    this.noise(0.12, 0.08, 4200, 'highpass');
  }

  throwHit(): void { this.noise(0.18, 0.12, 600, 'lowpass'); this.tone(120, 0.24, 'sine', 0.2, 0.04, 40); }

  superFlash(isMax = false): void {
    // 超杀定格：上升和弦 + 低频轰鸣 + 高频星光
    const base = isMax ? 220 : 196;
    this.tone(base, 0.55, 'sawtooth', 0.06, 0, base * 2);
    this.tone(base * 1.25, 0.55, 'sawtooth', 0.05, 0.03, base * 2.5);
    this.tone(base * 1.5, 0.6, 'triangle', 0.06, 0.06, base * 3);
    this.tone(65, 0.7, 'sine', 0.22, 0.35, 32);
    this.noise(0.65, 0.14, 1800, 'lowpass', 0.34);
    this.tone(1568, 0.4, 'sine', 0.07, 0.36, 3136);
  }

  ko(): void {
    this.tone(95, 0.8, 'sine', 0.26, 0, 28);
    this.noise(0.5, 0.18, 500, 'lowpass');
    this.tone(440, 0.8, 'triangle', 0.06, 0.05, 220);
  }

  roundBell(): void {
    this.tone(880, 0.35, 'triangle', 0.1);
    this.tone(1174.7, 0.4, 'triangle', 0.1, 0.22);
    if (true) this.tone(1318.5, 0.55, 'sine', 0.11, 0.44);
  }

  victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.3, 'triangle', 0.09, i * 0.12));
    this.tone(1046.5, 0.7, 'sine', 0.1, 0.5);
  }

  lose(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => this.tone(n, 0.3, 'triangle', 0.08, i * 0.16));
  }

  startBgm(mode: 'menu' | 'battle'): void {
    if (this.bgmMode === mode && this.bgmTimer !== null) return;
    this.stopBgm();
    this.bgmMode = mode;
    if (this.muted) return;
    const bpm = mode === 'battle' ? 132 : 92;
    const stepMs = Math.round((60_000 / bpm) / 2);
    // D 小调夜曲走向：D - Bb - F - C（史诗幻想战斗感）
    const bassRoots = [73.42, 58.27, 87.31, 65.41];
    const arpNotes = [293.66, 349.23, 440, 587.33, 523.25, 440, 349.23, 329.63];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const bar = Math.floor(this.bgmStep / 8) % 4;
      const sub = this.bgmStep % 8;
      const root = bassRoots[bar];
      if (sub === 0 || sub === 4 || (mode === 'battle' && sub === 6)) {
        this.tone(root, 0.2, 'sawtooth', 0.022);
        this.tone(110, 0.09, 'sine', mode === 'battle' ? 0.05 : 0.025, 0, 45); // kick
      }
      if (mode === 'battle' && (sub % 2 === 1)) this.noise(0.03, 0.012, 6000, 'highpass'); // hat
      const note = arpNotes[(this.bgmStep + bar * 2) % arpNotes.length] * (bar === 1 ? 0.89 : 1);
      if (mode === 'battle' || sub % 2 === 0) this.tone(note, 0.18, 'triangle', mode === 'battle' ? 0.018 : 0.015);
      this.bgmStep += 1;
    }, stepMs);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) { window.clearInterval(this.bgmTimer); this.bgmTimer = null; }
    this.bgmMode = 'off';
  }
}
