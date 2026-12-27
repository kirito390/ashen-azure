// 《源初织者 · 神格狩猎》Web Audio 实时合成音效与狩猎氛围配乐（无外部音频文件）
export class HuntAudio {
  private ctx: AudioContext | null = null;
  muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private mode: 'menu' | 'hunt' = 'menu';

  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch { /* ignore */ }
  }

  dispose() {
    this.stopBgm();
    try { if (this.ctx) void this.ctx.close(); } catch { /* ignore */ }
    this.ctx = null;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.12, endFreq?: number, delay = 0) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }

  private noise(dur: number, gain = 0.12, filterFreq = 1200, type: BiquadFilterType = 'lowpass', delay = 0) {
    if (this.muted || !this.ctx) return;
    const c = this.ctx;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t0);
  }

  click() { this.unlock(); this.tone(680, 0.06, 'triangle', 0.08, 920); }

  playEvent(type: string) {
    if (this.muted || !this.ctx) return;
    switch (type) {
      case 'hit': this.noise(0.09, 0.1, 2200, 'bandpass'); this.tone(190, 0.08, 'triangle', 0.08, 90); break;
      case 'swing': this.noise(0.11, 0.06, 1600, 'bandpass'); break;
      case 'shoot': this.tone(880, 0.12, 'sine', 0.06, 420); break;
      case 'heavy': this.noise(0.26, 0.15, 900, 'lowpass'); this.tone(140, 0.24, 'sawtooth', 0.09, 55); break;
      case 'skill': this.tone(520, 0.25, 'triangle', 0.1, 1040); this.tone(780, 0.3, 'sine', 0.08, 1560, 0.06); break;
      case 'dodge': this.noise(0.14, 0.07, 2400, 'highpass'); break;
      case 'perfectDodge':
        this.tone(1200, 0.4, 'sine', 0.12, 320);
        this.tone(1800, 0.35, 'triangle', 0.08, 900, 0.05);
        break;
      case 'parry':
        this.tone(1560, 0.45, 'triangle', 0.18, 1540);
        this.tone(2340, 0.35, 'sine', 0.12);
        this.noise(0.14, 0.12, 4200, 'highpass');
        break;
      case 'blast': this.noise(0.42, 0.16, 520, 'lowpass'); this.tone(90, 0.35, 'sine', 0.13, 38); break;
      case 'windup': this.tone(210, 0.4, 'sawtooth', 0.035, 330); break;
      case 'hurt': this.noise(0.14, 0.12, 700, 'lowpass'); this.tone(180, 0.12, 'sawtooth', 0.08, 90); break;
      case 'partBreak':
        this.noise(0.5, 0.2, 1400, 'lowpass');
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.12, undefined, i * 0.07));
        break;
      case 'stagger':
        this.noise(0.6, 0.22, 500, 'lowpass');
        this.tone(70, 0.7, 'sawtooth', 0.14, 32);
        break;
      case 'exec':
        this.noise(0.45, 0.22, 2200, 'bandpass');
        [440, 660, 880, 1320].forEach((f, i) => this.tone(f, 0.3, 'sawtooth', 0.09, undefined, i * 0.05));
        break;
      case 'ultCutin':
        this.tone(110, 1.1, 'sawtooth', 0.1, 220);
        this.tone(220, 1.0, 'triangle', 0.1, 440, 0.08);
        break;
      case 'unisonHit':
        this.noise(0.8, 0.24, 1400, 'lowpass');
        [261.6, 329.6, 392, 523.3, 659.3, 784].forEach((f) => this.tone(f, 0.9, 'triangle', 0.09));
        break;
      case 'divineCutin':
        [330, 440, 554, 660, 880].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.11, undefined, i * 0.05));
        break;
      case 'enrage':
        this.tone(82, 1.2, 'sawtooth', 0.16, 62);
        this.noise(0.9, 0.14, 420, 'lowpass');
        break;
      case 'pickup': this.tone(980, 0.1, 'sine', 0.07, 1480); break;
      case 'godPickup': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.1, undefined, i * 0.05)); break;
      case 'downed': this.tone(330, 0.5, 'sawtooth', 0.1, 120); break;
      case 'revive': [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.1, undefined, i * 0.08)); break;
      case 'cart': this.tone(260, 0.5, 'triangle', 0.12, 130); this.tone(195, 0.6, 'triangle', 0.1, 98, 0.2); break;
      case 'win':
        [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.14, undefined, i * 0.14));
        break;
      case 'fail':
        [392, 349.2, 311.1, 261.6].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, undefined, i * 0.2));
        break;
      default: break;
    }
  }

  startBgm(mode: 'menu' | 'hunt') {
    this.unlock();
    this.mode = mode;
    if (this.bgmTimer !== null) return;
    const menuNotes = [220, 261.6, 329.6, 392, 440, 392, 329.6, 261.6];
    const huntNotes = [146.8, 174.6, 220, 233.1, 220, 174.6, 164.8, 146.8, 146.8, 220, 261.6, 293.7, 261.6, 220, 174.6, 164.8];
    const stepMs = mode === 'hunt' ? 230 : 430;
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const notes = this.mode === 'hunt' ? huntNotes : menuNotes;
      const n = notes[this.bgmStep % notes.length];
      const beat = this.bgmStep % 4 === 0;
      this.tone(n, mode === 'hunt' ? 0.22 : 0.55, 'triangle', mode === 'hunt' ? 0.028 : 0.025);
      if (mode === 'hunt' && beat) this.tone(n * 0.5, 0.2, 'sine', 0.035);
      if (this.mode === 'hunt' && this.bgmStep % 8 === 0) this.tone(n * 2, 0.5, 'sine', 0.018);
      this.bgmStep += 1;
    }, stepMs);
  }

  stopBgm() {
    if (this.bgmTimer !== null) { clearInterval(this.bgmTimer); this.bgmTimer = null; }
  }
}
