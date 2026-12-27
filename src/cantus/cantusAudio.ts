// 星咏魔女交响诗 · Web Audio 实时多轨音乐合成与打击音效引擎
// 所有旋律、鼓、贝斯、和弦与魔法音效均用振荡器/噪声实时合成，无外部音频采样

import type { MusicScore } from './cantusChart';
import type { FxEvent } from './cantusEngine';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let sfxBus: GainNode | null = null;
let echoDelay: DelayNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
try { muted = localStorage.getItem('cs_muted') === '1'; } catch { /* ignore */ }

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(comp);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.62;
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
    sfxBus.connect(master);

    // 简易回声空间感
    echoDelay = ctx.createDelay(1.0);
    echoDelay.delayTime.value = 0.24;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    echoDelay.connect(lp);
    lp.connect(fb);
    fb.connect(echoDelay);
    lp.connect(musicBus);

    // 白噪声缓存
    noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1), ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  } catch {
    return null;
  }
}

export function csUnlockAudio(): void { ensureCtx(); }

export function csSetMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem('cs_muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.03);
}

export function csIsMuted(): boolean { return muted; }

export function csSetMusicDucked(duck: boolean): void {
  if (!ctx || !musicBus) return;
  const now = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(now);
  musicBus.gain.setTargetAtTime(duck ? 0.0 : 0.62, now, 0.04);
}

function midiToFreq(m: number): number { return 440 * Math.pow(2, (m - 69) / 12); }

function envGain(t: number, peak: number, attack: number, decay: number, dur: number, dest: AudioNode): GainNode {
  if (!ctx) throw new Error('no ctx');
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.01, dur + decay));
  g.connect(dest);
  return g;
}

function tone(t: number, freq: number, dur: number, type: OscillatorType, peak: number, dest: AudioNode, attack = 0.006, decay = 0.05, detune = 0, slideTo?: number): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  if (detune) o.detune.setValueAtTime(detune, t);
  const g = envGain(t, peak, attack, decay, dur, dest);
  o.connect(g);
  o.start(t);
  o.stop(t + dur + decay + 0.05);
  o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { /* ignore */ } };
}

function noise(t: number, dur: number, peak: number, filterType: BiquadFilterType, freq: number, dest: AudioNode): void {
  if (!ctx || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = filterType;
  f.frequency.setValueAtTime(freq, t);
  const g = envGain(t, peak, 0.002, 0.02, dur, dest);
  src.connect(f);
  f.connect(g);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
  src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch { /* ignore */ } };
}

// ---------------- 器乐 ----------------
function playKick(t: number, gain: number): void {
  if (!ctx || !musicBus) return;
  tone(t, 155, 0.13, 'sine', gain, musicBus, 0.002, 0.04, 0, 42);
}

function playSnare(t: number, gain: number): void {
  if (!ctx || !musicBus) return;
  noise(t, 0.11, gain * 0.8, 'bandpass', 1900, musicBus);
  tone(t, 210, 0.08, 'triangle', gain * 0.5, musicBus, 0.002, 0.03, 0, 140);
}

function playHat(t: number, gain: number): void {
  if (!ctx || !musicBus) return;
  noise(t, 0.035, gain, 'highpass', 7800, musicBus);
}

function playClap(t: number, gain: number): void {
  if (!ctx || !musicBus) return;
  noise(t, 0.05, gain * 0.6, 'bandpass', 1300, musicBus);
  noise(t + 0.018, 0.08, gain * 0.8, 'bandpass', 1400, musicBus);
}

function playBass(t: number, durMs: number, midi: number, gain: number): void {
  if (!ctx || !musicBus) return;
  const f = midiToFreq(midi);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(700, t);
  lp.frequency.exponentialRampToValueAtTime(220, t + Math.min(0.3, durMs / 1000));
  lp.connect(musicBus);
  tone(t, f, durMs / 1000, 'sawtooth', gain * 0.75, lp, 0.008, 0.06);
  tone(t, f / 2, durMs / 1000, 'sine', gain * 0.6, musicBus, 0.008, 0.05);
}

function playPadChord(t: number, durMs: number, notes: number[], gain: number, style: string): void {
  if (!ctx || !musicBus) return;
  const per = gain / Math.max(1, notes.length);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = style === 'gothic' ? 1100 : 1800;
  lp.connect(musicBus);
  for (const n of notes) {
    const f = midiToFreq(n);
    const type: OscillatorType = style === 'gothic' ? 'sawtooth' : 'triangle';
    const o1 = ctx.createOscillator();
    o1.type = type;
    o1.frequency.value = f;
    o1.detune.value = -6;
    const o2 = ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.value = f;
    o2.detune.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(per, t + 0.14);
    g.gain.setValueAtTime(per, t + durMs / 1000 - 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durMs / 1000 + 0.18);
    o1.connect(g);
    o2.connect(g);
    g.connect(lp);
    const stopAt = t + durMs / 1000 + 0.22;
    o1.start(t); o2.start(t);
    o1.stop(stopAt); o2.stop(stopAt);
    o1.onended = () => { try { o1.disconnect(); o2.disconnect(); g.disconnect(); } catch { /* ignore */ } };
  }
}

function playArp(t: number, durMs: number, midi: number, gain: number): void {
  if (!ctx || !musicBus || !echoDelay) return;
  const g = envGain(t, gain, 0.004, 0.06, durMs / 1000, musicBus);
  const send = ctx.createGain();
  send.gain.value = 0.5;
  g.connect(send);
  send.connect(echoDelay);
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = midiToFreq(midi);
  o.connect(g);
  o.start(t);
  o.stop(t + durMs / 1000 + 0.1);
  o.onended = () => { try { o.disconnect(); g.disconnect(); send.disconnect(); } catch { /* ignore */ } };
}

function playLeadBg(t: number, durMs: number, midi: number, style: string): void {
  if (!ctx || !musicBus || !echoDelay) return;
  const f = midiToFreq(midi);
  const g = envGain(t, 0.055, 0.012, 0.09, durMs / 1000, musicBus);
  const send = ctx.createGain();
  send.gain.value = 0.35;
  g.connect(send);
  send.connect(echoDelay);
  const o = ctx.createOscillator();
  o.type = style === 'edm' ? 'sawtooth' : style === 'gothic' ? 'square' : 'triangle';
  o.frequency.value = f;
  if (style === 'edm' || style === 'gothic') {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    o.connect(lp);
    lp.connect(g);
  } else {
    o.connect(g);
  }
  o.start(t);
  o.stop(t + durMs / 1000 + 0.12);
  o.onended = () => { try { o.disconnect(); g.disconnect(); send.disconnect(); } catch { /* ignore */ } };
}

// ---------------- 旋律打击音效（玩家击打触发真实音高！） ----------------
export function csPlayNoteHit(midi: number, judgment: string, kind: string, fever: boolean): void {
  const c = ensureCtx();
  if (!c || !sfxBus || !echoDelay) return;
  const t = c.currentTime + 0.003;
  const f = midiToFreq(midi);
  const scaleBoost = judgment === 'perfect' ? 1 : judgment === 'great' ? 0.85 : 0.6;
  // 清脆钟琴/钢片琴双层泛音
  const g = envGain(t, 0.2 * scaleBoost, 0.003, 0.14, 0.16, sfxBus);
  const send = c.createGain();
  send.gain.value = 0.45;
  g.connect(send);
  send.connect(echoDelay);
  const o1 = c.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = f;
  o1.connect(g);
  const o2 = c.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = f * 2;
  const g2 = c.createGain();
  g2.gain.value = 0.35;
  o2.connect(g2);
  g2.connect(g);
  o1.start(t); o2.start(t);
  o1.stop(t + 0.35); o2.stop(t + 0.35);
  o1.onended = () => { try { o1.disconnect(); o2.disconnect(); g2.disconnect(); g.disconnect(); send.disconnect(); } catch { /* ignore */ } };
  if (fever) tone(t, f * 3, 0.09, 'sine', 0.05, sfxBus, 0.002, 0.04);
  if (kind === 'burst') {
    // 破咒星弹发射魔炮音
    tone(t, 920, 0.24, 'sawtooth', 0.13, sfxBus, 0.004, 0.08, 0, 180);
    noise(t, 0.2, 0.14, 'lowpass', 1400, sfxBus);
  }
}

export function csPlaySfx(kind: 'miss' | 'parry' | 'curse' | 'fever' | 'bossBreak' | 'win' | 'fail' | 'click' | 'qteHit' | 'qteMiss' | 'tap' | 'holdTick'): void {
  const c = ensureCtx();
  if (!c || !sfxBus) return;
  const sb = sfxBus;
  const t = c.currentTime + 0.002;
  switch (kind) {
    case 'miss':
      tone(t, 140, 0.16, 'sawtooth', 0.12, sfxBus, 0.004, 0.05, 0, 85);
      break;
    case 'parry':
      tone(t, 880, 0.12, 'square', 0.07, sfxBus, 0.002, 0.05);
      tone(t + 0.04, 1320, 0.15, 'sine', 0.1, sfxBus, 0.002, 0.06);
      noise(t, 0.08, 0.12, 'highpass', 4200, sfxBus);
      break;
    case 'curse':
      tone(t, 220, 0.28, 'sawtooth', 0.12, sfxBus, 0.01, 0.1, 0, 75);
      noise(t, 0.22, 0.1, 'lowpass', 600, sfxBus);
      break;
    case 'fever': {
      const notes = [60, 64, 67, 72, 76, 79, 84];
      notes.forEach((m, i) => tone(t + i * 0.045, midiToFreq(m), 0.3, 'sawtooth', 0.07, sb, 0.004, 0.1));
      break;
    }
    case 'bossBreak':
      noise(t, 0.6, 0.3, 'lowpass', 1800, sfxBus);
      tone(t, 320, 0.7, 'sawtooth', 0.18, sb, 0.01, 0.2, 0, 48);
      [72, 76, 79, 84].forEach((m) => tone(t + 0.18, midiToFreq(m), 0.6, 'triangle', 0.1, sb, 0.01, 0.2));
      break;
    case 'win':
      [60, 64, 67, 72, 76].forEach((m, i) => tone(t + i * 0.09, midiToFreq(m), 0.45, 'triangle', 0.13, sb, 0.008, 0.15));
      break;
    case 'fail':
      [67, 63, 60, 55].forEach((m, i) => tone(t + i * 0.16, midiToFreq(m), 0.35, 'sawtooth', 0.08, sb, 0.01, 0.12));
      break;
    case 'click':
      tone(t, 660, 0.05, 'sine', 0.08, sfxBus, 0.002, 0.02);
      break;
    case 'tap':
      noise(t, 0.025, 0.06, 'bandpass', 2600, sfxBus);
      break;
    case 'holdTick':
      tone(t, 1760, 0.03, 'sine', 0.03, sfxBus, 0.002, 0.01);
      break;
    case 'qteHit':
      noise(t, 0.11, 0.2, 'highpass', 2800, sfxBus);
      tone(t, 1480, 0.14, 'square', 0.08, sfxBus, 0.002, 0.05, 12);
      tone(t, 2217, 0.1, 'sine', 0.09, sfxBus, 0.002, 0.05);
      break;
    case 'qteMiss':
      tone(t, 120, 0.2, 'sawtooth', 0.12, sfxBus, 0.004, 0.05, 0, 65);
      break;
  }
}

// ---------------- 多轨谱面调度器 ----------------
export interface MusicCursor {
  drums: number;
  bass: number;
  chords: number;
  arp: number;
  lead: number;
}

export function createCursor(): MusicCursor {
  return { drums: 0, bass: 0, chords: 0, arp: 0, lead: 0 };
}

export function resetCursor(cur: MusicCursor, score: MusicScore, fromMs: number): void {
  const seek = (arr: { tMs: number }[]) => {
    let i = 0;
    while (i < arr.length && arr[i].tMs < fromMs - 10) i++;
    return i;
  };
  cur.drums = seek(score.drums);
  cur.bass = seek(score.bass);
  cur.chords = seek(score.chords);
  cur.arp = seek(score.arp);
  cur.lead = seek(score.lead);
}

export function scheduleMusic(score: MusicScore, cur: MusicCursor, songTimeMs: number, style: string, lookaheadMs = 170): void {
  const c = ensureCtx();
  if (!c || !musicBus || muted) {
    // 静音时也要推进游标，避免恢复时瞬间补播旧音符
    resetCursor(cur, score, songTimeMs);
    return;
  }
  const minMs = songTimeMs - 45;
  const maxMs = songTimeMs + lookaheadMs;
  const toCtxTime = (tMs: number) => c.currentTime + Math.max(0, (tMs - songTimeMs) / 1000);

  while (cur.drums < score.drums.length) {
    const ev = score.drums[cur.drums];
    if (ev.tMs > maxMs) break;
    if (ev.tMs >= minMs) {
      const when = toCtxTime(ev.tMs);
      if (ev.kind === 'kick') playKick(when, ev.gain);
      else if (ev.kind === 'snare') playSnare(when, ev.gain);
      else if (ev.kind === 'clap') playClap(when, ev.gain);
      else playHat(when, ev.gain);
    }
    cur.drums++;
  }
  while (cur.bass < score.bass.length) {
    const ev = score.bass[cur.bass];
    if (ev.tMs > maxMs) break;
    if (ev.tMs >= minMs) playBass(toCtxTime(ev.tMs), ev.durMs, ev.midi, ev.gain);
    cur.bass++;
  }
  while (cur.chords < score.chords.length) {
    const ev = score.chords[cur.chords];
    if (ev.tMs > maxMs) break;
    if (ev.tMs >= minMs) playPadChord(toCtxTime(ev.tMs), ev.durMs, ev.notes, ev.gain, style);
    cur.chords++;
  }
  while (cur.arp < score.arp.length) {
    const ev = score.arp[cur.arp];
    if (ev.tMs > maxMs) break;
    if (ev.tMs >= minMs) playArp(toCtxTime(ev.tMs), ev.durMs, ev.midi, ev.gain);
    cur.arp++;
  }
  while (cur.lead < score.lead.length) {
    const ev = score.lead[cur.lead];
    if (ev.tMs > maxMs) break;
    if (ev.tMs >= minMs) playLeadBg(toCtxTime(ev.tMs), ev.durMs, ev.midi, style);
    cur.lead++;
  }
}

export function handleAudioFx(fxs: FxEvent[]): void {
  for (const f of fxs) {
    switch (f.type) {
      case 'hit':
        csPlayNoteHit(f.midi ?? 72, f.judgment || 'perfect', f.kind || 'tap', !!f.fever);
        break;
      case 'holdDone':
        csPlaySfx('holdTick');
        break;
      case 'miss':
        csPlaySfx('miss');
        break;
      case 'parry':
        csPlaySfx('parry');
        break;
      case 'curseHit':
        csPlaySfx('curse');
        break;
      case 'tapEmpty':
        csPlaySfx('tap');
        break;
      case 'fever':
        csPlaySfx('fever');
        break;
      case 'bossBreak':
        csPlaySfx('bossBreak');
        break;
      case 'win':
        csPlaySfx('win');
        break;
      case 'fail':
        csPlaySfx('fail');
        break;
    }
  }
}
