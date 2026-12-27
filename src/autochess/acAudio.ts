// 《因缘星盘》轻量 Web Audio 合成音效（无外部音频依赖）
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

export function acSetMuted(m: boolean): void { muted = m; }

function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, delay = 0, slideTo?: number): void {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch { /* ignore */ }
}

export const acSfx = {
  click: () => tone(640, 0.06, 'triangle', 0.08),
  buy: () => { tone(660, 0.09, 'triangle', 0.1); tone(990, 0.12, 'sine', 0.1, 0.06); },
  merge: () => { tone(523, 0.12, 'triangle', 0.12); tone(659, 0.12, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); tone(1046, 0.28, 'sine', 0.14, 0.24); },
  equip: () => { tone(880, 0.14, 'sine', 0.1, 0, 1320); tone(1320, 0.2, 'triangle', 0.08, 0.09); },
  reroll: () => { for (let i = 0; i < 5; i++) tone(420 + i * 60 + Math.random() * 80, 0.04, 'square', 0.035, i * 0.04); },
  sell: () => { tone(780, 0.08, 'sine', 0.09); tone(520, 0.1, 'sine', 0.08, 0.06); },
  start: () => { tone(220, 0.35, 'sawtooth', 0.08, 0, 440); tone(330, 0.3, 'triangle', 0.1, 0.1); tone(660, 0.4, 'sine', 0.12, 0.2); },
  skill: () => tone(520, 0.22, 'sine', 0.09, 0, 1180),
  boom: () => { tone(130, 0.45, 'sawtooth', 0.14, 0, 40); tone(80, 0.5, 'triangle', 0.15, 0.02, 30); },
  dice: () => { for (let i = 0; i < 7; i++) tone(300 + Math.random() * 500, 0.045, 'square', 0.05, i * 0.055); },
  win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.12, i * 0.11)); },
  lose: () => { [440, 392, 330, 262].forEach((f, i) => tone(f, 0.28, 'sawtooth', 0.07, i * 0.13)); },
  victory: () => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.13, i * 0.13)); },
};
