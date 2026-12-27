// 墨火无间 · Web Audio 合成刀剑音效与战鼓背景
// 金属铿锵、弹反磬鸣、太鼓战鼓、刀风、处决轰鸣与古筝五声拨弦胜利乐句

import type { InkFx } from './inkEngine';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfxBus: GainNode | null = null;
let bgmBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
try { muted = localStorage.getItem('ir_muted') === '1'; } catch { /* ignore */ }

function ensure(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.35; bgmBus.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  } catch { return null; }
}

export function irUnlock(): void { ensure(); }

export function irSetMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem('ir_muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.03);
}

export function irIsMuted(): boolean { return muted; }

function env(t: number, peak: number, attack: number, dur: number, dest: AudioNode): GainNode {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}

function osc(t: number, freq: number, endFreq: number | null, dur: number, type: OscillatorType, peak: number, dest: AudioNode): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur * 0.8);
  const g = env(t, peak, 0.003, dur, dest);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + 0.03);
  o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* ignore */ } };
}

function noise(t: number, dur: number, peak: number, type: BiquadFilterType, f0: number, f1: number, dest: AudioNode, q = 1): void {
  if (!ctx || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = type;
  bp.Q.value = q;
  bp.frequency.setValueAtTime(f0, t);
  bp.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = env(t, peak, 0.004, dur, dest);
  src.connect(bp); bp.connect(g);
  src.start(t, Math.random() * 0.6);
  src.stop(t + dur + 0.03);
  src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch { /* ignore */ } };
}

let parryPitchIdx = 0;
const PARRY_SCALES = [1760, 2093, 2349, 2637, 3136, 2349, 2637];

export function playIrSfx(kind: 'swing' | 'heavy' | 'hit' | 'parry' | 'reflect' | 'redWarn' | 'dash' | 'jump' | 'hurt' | 'ult' | 'execute' | 'break' | 'see' | 'click' | 'win' | 'lose' | 'charm' | 'support'): void {
  const c = ensure();
  if (!c || !sfxBus) return;
  const bus = sfxBus;
  const t = c.currentTime + 0.002;

  switch (kind) {
    case 'swing':
      noise(t, 0.13, 0.24, 'bandpass', 1800, 480, bus, 1.8);
      break;
    case 'heavy':
      noise(t, 0.26, 0.32, 'bandpass', 1100, 240, bus, 1.4);
      osc(t, 120, 55, 0.24, 'sine', 0.35, bus);
      break;
    case 'hit':
      noise(t, 0.07, 0.22, 'bandpass', 2600, 1200, bus, 2);
      osc(t, 320, 110, 0.09, 'triangle', 0.25, bus);
      osc(t, 1880 + Math.random() * 220, 1500, 0.07, 'square', 0.045, bus);
      break;
    case 'parry': {
      // 金属磬鸣 + 高泛音剑啸（五声音阶轮换，连续弹反如编钟！）
      const f = PARRY_SCALES[parryPitchIdx++ % PARRY_SCALES.length];
      osc(t, f, f * 0.995, 0.42, 'sine', 0.2, bus);
      osc(t, f * 1.5, f * 1.5, 0.24, 'sine', 0.09, bus);
      osc(t, f * 2.07, f * 1.95, 0.14, 'triangle', 0.06, bus);
      noise(t, 0.045, 0.32, 'highpass', 5200, 7800, bus);
      osc(t, 320, 95, 0.1, 'triangle', 0.25, bus);
      break;
    }
    case 'reflect':
      osc(t, 1320, 2640, 0.22, 'sine', 0.18, bus);
      osc(t, 990, 1980, 0.2, 'triangle', 0.12, bus);
      noise(t, 0.06, 0.22, 'highpass', 4000, 7000, bus);
      break;
    case 'redWarn':
      // 「危」低音大鼓 + 不协和金属压迫音
      osc(t, 92, 42, 0.5, 'sine', 0.55, bus);
      osc(t, 310, 285, 0.45, 'sawtooth', 0.09, bus);
      osc(t, 329, 302, 0.45, 'sawtooth', 0.08, bus);
      break;
    case 'dash':
      noise(t, 0.18, 0.2, 'bandpass', 900, 2400, bus, 1.2);
      break;
    case 'jump':
      noise(t, 0.12, 0.11, 'bandpass', 1200, 2200, bus, 1.5);
      break;
    case 'hurt':
      osc(t, 170, 62, 0.22, 'sawtooth', 0.18, bus);
      noise(t, 0.15, 0.28, 'lowpass', 900, 300, bus);
      break;
    case 'ult':
    case 'execute': {
      // 战鼓连击 + 拔刀大劈 + 锣鸣
      for (let i = 0; i < 5; i++) osc(t + i * 0.06, 110 - i * 8, 50, 0.14, 'sine', 0.3, bus);
      noise(t + 0.2, 0.25, 0.4, 'bandpass', 3600, 700, bus, 1.5);
      osc(t + 0.2, 280, 42, 0.7, 'sawtooth', 0.2, bus);
      osc(t + 0.22, 440, 435, 1.2, 'sine', 0.16, bus);
      osc(t + 0.22, 662, 650, 1.0, 'sine', 0.09, bus);
      break;
    }
    case 'break':
      osc(t, 220, 70, 0.45, 'sawtooth', 0.22, bus);
      osc(t + 0.04, 1318, 1318, 0.5, 'sine', 0.18, bus);
      osc(t + 0.08, 1760, 1760, 0.6, 'sine', 0.16, bus);
      noise(t, 0.22, 0.32, 'highpass', 2800, 6000, bus);
      break;
    case 'see':
      [1174, 1568, 2093].forEach((f, i) => osc(t + i * 0.045, f, f, 0.35, 'triangle', 0.14, bus));
      break;
    case 'charm':
      [1046, 1318, 1568, 2093].forEach((f, i) => osc(t + i * 0.06, f, f, 0.45, 'sine', 0.14, bus));
      break;
    case 'support': {
      // 伊蕾娜千风呼啸（白噪声带通上扫）+ 水晶风铃上行琶音 + 芙莉莲魔炮蓄能嗡鸣与星屑轰爆
      noise(t, 0.62, 0.28, 'bandpass', 280, 3400, bus, 1.6);
      const arp = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
      arp.forEach((f, i) => {
        osc(t + i * 0.065, f, f * 1.02, 0.45, 'sine', 0.12, bus);
        osc(t + i * 0.065, f * 2, f * 2, 0.25, 'triangle', 0.05, bus);
      });
      osc(t + 0.05, 110, 440, 0.52, 'sawtooth', 0.09, bus);
      const tb = t + 0.58;
      osc(tb, 135, 36, 0.85, 'sine', 0.55, bus);
      osc(tb, 300, 58, 0.7, 'sawtooth', 0.22, bus);
      noise(tb, 0.45, 0.5, 'lowpass', 2600, 220, bus, 0.9);
      noise(tb, 0.22, 0.25, 'highpass', 3800, 7000, bus, 0.5);
      [1760, 2093, 2637, 3520].forEach((f, i) => osc(tb + 0.06 + i * 0.05, f, f * 0.99, 0.7, 'sine', 0.09, bus));
      break;
    }
    case 'click':
      osc(t, 740, 620, 0.05, 'triangle', 0.08, bus);
      break;
    case 'win': {
      // 古筝五声宫商角徵羽刮奏
      const guzheng = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      guzheng.forEach((f, i) => {
        osc(t + i * 0.075, f, f * 0.99, 0.55, 'triangle', 0.16, bus);
        osc(t + i * 0.075, f * 2, f * 2, 0.25, 'sine', 0.05, bus);
      });
      break;
    }
    case 'lose':
      [523, 494, 440, 349].forEach((f, i) => osc(t + i * 0.22, f, f * 0.97, 0.42, 'triangle', 0.14, bus));
      break;
  }
}

export function handleInkAudioFx(fxs: InkFx[]): void {
  for (const e of fxs) {
    switch (e.type) {
      case 'slash': playIrSfx('swing'); break;
      case 'heavy': playIrSfx('heavy'); break;
      case 'bossHit': playIrSfx('hit'); break;
      case 'parry': playIrSfx('parry'); break;
      case 'reflect': playIrSfx('reflect'); break;
      case 'hurt': case 'redFail': playIrSfx('hurt'); break;
      case 'dash': playIrSfx('dash'); break;
      case 'jump': playIrSfx('jump'); break;
      case 'ult': playIrSfx('ult'); break;
      case 'execute': playIrSfx('execute'); break;
      case 'support': playIrSfx('support'); break;
      case 'supportBurst': playIrSfx('heavy'); break;
      case 'postureBreak': playIrSfx('break'); break;
      case 'seeThrough': playIrSfx('see'); break;
      case 'charmSave': playIrSfx('charm'); break;
      case 'warn': playIrSfx('redWarn'); break;
      case 'erupt': playIrSfx('heavy'); break;
      case 'phase': playIrSfx('redWarn'); break;
      case 'win': playIrSfx('win'); break;
      case 'lose': playIrSfx('lose'); break;
    }
  }
}

// 极简战鼓背景节奏器（96 BPM 鼓点，战斗时轻敲太鼓烘托氛围）
let bgmTimer: number | null = null;
let beatIdx = 0;
export function irStartDrums(): void {
  if (bgmTimer !== null) return;
  bgmTimer = window.setInterval(() => {
    const c = ensure();
    if (!c || !bgmBus || muted || c.state !== 'running') return;
    const t = c.currentTime + 0.02;
    const pat = beatIdx % 8;
    if (pat === 0 || pat === 3 || pat === 4 || pat === 7) {
      osc(t, 96, 42, 0.22, 'sine', pat === 0 ? 0.32 : 0.2, bgmBus);
    }
    if (pat % 2 === 1) noise(t, 0.04, 0.05, 'highpass', 6500, 8000, bgmBus);
    beatIdx++;
  }, 312); // 96bpm 八分音符间隔 312ms
}

export function irStopDrums(): void {
  if (bgmTimer !== null) { window.clearInterval(bgmTimer); bgmTimer = null; }
}
