// 《白银雾都事件簿》维多利亚悬疑合成音效（Web Audio 纯振荡器合成）
let ctx: AudioContext | null = null;
let muted = false;

function ac(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

export function spSetMuted(m: boolean): void { muted = m; }

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.1, delay = 0, slideTo?: number): void {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch { /* ignore */ }
}

function noiseBurst(dur: number, vol: number, delay = 0, filterFreq = 2400): void {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq; f.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t0);
  } catch { /* ignore */ }
}

export const spSfx = {
  click: () => tone(520, 0.05, 'triangle', 0.07),
  page: () => { noiseBurst(0.12, 0.07, 0, 1800); },
  clue: () => { tone(880, 0.12, 'sine', 0.09); tone(1174, 0.18, 'sine', 0.09, 0.08); tone(1568, 0.3, 'triangle', 0.08, 0.16); },
  silverOn: () => { tone(440, 0.5, 'sine', 0.08, 0, 1320); tone(660, 0.6, 'triangle', 0.06, 0.1, 1760); },
  silverOff: () => tone(880, 0.3, 'sine', 0.06, 0, 330),
  objection: () => {
    // 低音重鼓 + 铜管强奏和弦 + 玻璃碎裂噪声
    tone(110, 0.35, 'sawtooth', 0.16, 0, 55);
    tone(220, 0.28, 'sawtooth', 0.12, 0.02, 220);
    tone(330, 0.35, 'sawtooth', 0.1, 0.03, 330);
    tone(523, 0.5, 'triangle', 0.12, 0.12);
    tone(659, 0.5, 'triangle', 0.1, 0.14);
    tone(784, 0.6, 'triangle', 0.11, 0.16);
    noiseBurst(0.35, 0.18, 0.12, 4200);
  },
  wrong: () => { tone(220, 0.25, 'sawtooth', 0.11, 0, 160); tone(185, 0.32, 'sawtooth', 0.11, 0.16, 120); },
  breakMind: () => { noiseBurst(0.4, 0.2, 0, 3200); [880, 740, 622, 523, 392].forEach((f, i) => tone(f, 0.2, 'triangle', 0.1, i * 0.05)); },
  palacePlace: () => tone(660, 0.12, 'sine', 0.09, 0, 990),
  palaceWin: () => { [392, 493, 587, 784, 987].forEach((f, i) => tone(f, 0.45, 'sine', 0.11, i * 0.1)); },
  clockChime: () => { tone(523, 1.1, 'sine', 0.11); tone(1046, 0.8, 'sine', 0.05); },
  pop: (combo = 1) => { tone(540 + combo * 110, 0.11, 'triangle', 0.1, 0, 780 + combo * 120); },
  badEnd: () => { [330, 311, 262, 196].forEach((f, i) => tone(f, 0.55, 'sawtooth', 0.09, i * 0.22)); },
  winEnd: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, i * 0.12)); },
};
