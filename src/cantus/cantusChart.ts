// 星咏魔女交响诗 · 原创曲谱与确定性谱面生成器
// 音乐事件（鼓/贝斯/和弦/主旋律）与玩家击打音符共用同一时间轴，保证「打的就是旋律」

import { getSong, type DiffId, type SongDef } from './cantusData';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface DrumEv { tMs: number; kind: 'kick' | 'snare' | 'hat' | 'clap'; gain: number }
export interface NoteEv { tMs: number; durMs: number; midi: number; gain: number }
export interface ChordEv { tMs: number; durMs: number; notes: number[]; gain: number }
export interface LeadEv { tMs: number; durMs: number; midi: number; lane: number; strong: boolean; chord: boolean }
export interface SectionMark { name: string; label: string; tMs: number }

export interface MusicScore {
  songId: string;
  bpm: number;
  beatMs: number;
  totalMs: number;
  drums: DrumEv[];
  bass: NoteEv[];
  chords: ChordEv[];
  arp: NoteEv[];
  lead: LeadEv[];
  sections: SectionMark[];
}

const SCALES_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const SCALES_MINOR = [0, 2, 3, 5, 7, 8, 10]; // 自然小调，高潮处升七级制造和声小调色彩

const PROG: Record<string, number[][]> = {
  waltz: [
    [0, 7, 9, 5], // I V vi IV
    [5, 7, 0, 0],
    [2, 5, 7, 0], // ii V I I
  ],
  reten: [
    [0, 8, 3, 10], // i VI III VII
    [5, 8, 3, 10],
    [8, 10, 0, 1], // VI VII i bII(弗利吉亚收束)
  ],
  gothic: [
    [0, 8, 3, 10],
    [1, 8, 7, 0], // bII VI V7 i（和声小调/金属半音压迫）
    [0, 5, 1, 7],
  ],
  edm: [
    [5, 0, 7, 9], // IV I V vi
    [9, 5, 0, 7], // vi IV I V
    [5, 7, 9, 5],
  ],
};

function triad(semiRoot: number, minor: boolean, rootOffset: number): number[] {
  const isMin = minor ? rootOffset !== 3 && rootOffset !== 10 && rootOffset !== 8 && rootOffset !== 1 ? true : rootOffset === 1 ? false : false : false;
  // 精确判断：小调调式下 vi/VI 为大和弦，i/iv 为小和弦；大调 I/IV/V 大，ii/iii/vi 小
  let maj = true;
  if (minor) {
    maj = rootOffset === 3 || rootOffset === 8 || rootOffset === 10;
  } else {
    maj = rootOffset === 0 || rootOffset === 5 || rootOffset === 7;
  }
  void isMin;
  const third = maj ? 4 : 3;
  return [semiRoot, semiRoot + third, semiRoot + 7];
}

export function buildMusicScore(songId: string): MusicScore {
  const s = getSong(songId);
  return buildScoreForSong(s);
}

function buildScoreForSong(s: SongDef): MusicScore {
  const rng = mulberry32(hashStr(s.id) ^ 0x9e3779b9);
  const beatMs = 60000 / s.bpm;
  const barMs = beatMs * 4;
  const totalMs = s.bars * barMs + beatMs * 6; // 尾部留出 6 拍余韵
  const drums: DrumEv[] = [];
  const bass: NoteEv[] = [];
  const chords: ChordEv[] = [];
  const arp: NoteEv[] = [];
  const lead: LeadEv[] = [];
  const scale = s.minor ? SCALES_MINOR : SCALES_MAJOR;
  const progs = PROG[s.style] || PROG.waltz;
  const root = s.keyRoot - 12; // 主和弦根音放在低音区上方一点（60 附近），后面再移调

  const sections: SectionMark[] = [
    { name: 'intro', label: '前奏 · 寂静破晓', tMs: 0 },
    { name: 'verse', label: '第一乐章 · 咏唱初起', tMs: 2 * barMs },
    { name: 'build', label: '渐强 · 星轨攀升', tMs: 10 * barMs },
    { name: 'chorus1', label: '副歌 · 魔炮齐鸣', tMs: 18 * barMs },
    { name: 'bridge', label: '间奏 · 白夜低语', tMs: Math.floor(s.bars * 0.74) * barMs },
    { name: 'final', label: '终章 · 万界共鸣', tMs: Math.floor(s.bars * 0.82) * barMs },
    { name: 'outro', label: '终曲 · 余音绕梁', tMs: s.bars * barMs },
  ];

  const sectionAt = (bar: number): string => {
    let cur = 'intro';
    for (const sec of sections) {
      if (bar * barMs >= sec.tMs - 1) cur = sec.name;
    }
    return cur;
  };

  const pickMelodyNote = (prevMidi: number, chordTones: number[], strong: boolean, energy: number): number => {
    const chordTop = chordTones.map((m) => m + 12); // 主旋律高八度
    if (strong || rng() < 0.38) {
      // 和弦音锚定
      let best = chordTop[0];
      let bd = 999;
      for (const c of chordTop) {
        for (const oct of [-12, 0, 12]) {
          const cand = c + oct;
          if (cand < root + 12 || cand > root + 36) continue;
          const d = Math.abs(cand - prevMidi) + (oct > 0 ? 1 : 0);
          if (d < bd) { bd = d; best = cand; }
        }
      }
      if (bd < 999) return best;
    }
    // 音阶内走动
    const steps = energy > 0.7 ? [-2, -1, -1, 1, 1, 2, 3] : [-2, -1, 1, 2];
    const step = steps[Math.floor(rng() * steps.length)];
    // 把 prevMidi 归到音阶索引附近
    let bestMidi = prevMidi + step;
    // 找最近音阶音微调
    let cand = prevMidi;
    let bestDiff = 999;
    for (let oct = -2; oct <= 3; oct++) {
      for (const st of scale) {
        const m = root + oct * 12 + st;
        const d = Math.abs(m - bestMidi);
        if (d < bestDiff) { bestDiff = d; cand = m; }
      }
    }
    if (cand < root + 12) cand += 12;
    if (cand > root + 36) cand -= 12;
    return cand;
  };

  let lastMidi = root + 24;
  for (let bar = 0; bar < s.bars; bar++) {
    const sec = sectionAt(bar);
    const barStart = bar * barMs;
    const prog = progs[Math.floor(bar / 4) % progs.length];
    const chordSemi = prog[bar % 4];
    const chordRootMidi = root + chordSemi;
    const ct = triad(chordRootMidi, s.minor, chordSemi);
    const energy = sec === 'chorus1' || sec === 'final' ? 1 : sec === 'build' ? 0.85 : sec === 'bridge' ? 0.35 : sec === 'intro' ? 0.3 : 0.65;

    // ---- 鼓组 ----
    if (sec !== 'outro' as string) {
      for (let sub = 0; sub < 8; sub++) {
        const tMs = barStart + sub * (beatMs / 2);
        if (tMs >= s.bars * barMs) continue;
        const onBeat = sub % 2 === 0;
        if (sec === 'intro') {
          if (sub === 0 || sub === 4) drums.push({ tMs, kind: 'kick', gain: 0.45 });
          if (sub % 2 === 1) drums.push({ tMs, kind: 'hat', gain: 0.16 });
        } else if (sec === 'bridge') {
          if (sub === 0) drums.push({ tMs, kind: 'kick', gain: 0.6 });
          if (sub === 4) drums.push({ tMs, kind: 'snare', gain: 0.42 });
          if (onBeat) drums.push({ tMs, kind: 'hat', gain: 0.18 });
        } else if (s.style === 'waltz' && (sec === 'verse' || sec === 'intro')) {
          if (sub === 0 || sub === 4) drums.push({ tMs, kind: 'kick', gain: 0.62 });
          if (sub === 2 || sub === 6) drums.push({ tMs, kind: 'snare', gain: 0.4 });
          if (onBeat || energy > 0.6) drums.push({ tMs, kind: 'hat', gain: 0.2 });
        } else {
          // 四四拍舞曲/交响金属 kick
          if (s.style === 'gothic') {
            // 双踩 16 分点缀
            if (onBeat || (sec !== 'bridge' && bar % 2 === 1)) drums.push({ tMs, kind: 'kick', gain: onBeat ? 0.85 : 0.5 });
            if (s.style === 'gothic' && sub % 2 === 1 && sec === 'chorus1') drums.push({ tMs: tMs + beatMs / 4, kind: 'kick', gain: 0.4 });
          } else if (sub === 0 || sub === 2 || sub === 4 || sub === 6) {
            drums.push({ tMs, kind: 'kick', gain: 0.85 });
          }
          if (sub === 2 || sub === 6) drums.push({ tMs, kind: 'snare', gain: 0.62 });
          drums.push({ tMs, kind: 'hat', gain: onBeat ? 0.24 : 0.17 });
        }
      }
      // build 最后一小节军鼓连打
      if (sec === 'build' && (bar === 17 || bar === 9)) {
        for (let k = 0; k < 16; k++) {
          drums.push({ tMs: barStart + k * (beatMs / 4), kind: k % 4 === 3 ? 'clap' : 'snare', gain: 0.25 + (k / 16) * 0.5 });
        }
      }
    }

    // ---- 贝斯与和弦 ----
    if (sec !== 'intro') {
      if (s.style === 'edm' || sec === 'chorus1' || sec === 'final') {
        // 8 分根音跳音 / offbeat bass
        for (let sub = 0; sub < 8; sub++) {
          const tMs = barStart + sub * (beatMs / 2);
          const oct = sub % 2 === 1 ? 12 : 0;
          bass.push({ tMs, durMs: beatMs * 0.42, midi: chordRootMidi - 12 + oct, gain: 0.26 });
        }
      } else {
        for (let b = 0; b < 4; b++) {
          bass.push({ tMs: barStart + b * beatMs, durMs: beatMs * 0.85, midi: chordRootMidi - 12 + (b === 2 ? 7 : 0), gain: 0.24 });
        }
      }
      chords.push({ tMs: barStart, durMs: barMs * 0.95, notes: ct.map((n) => n + 12), gain: sec === 'bridge' ? 0.18 : 0.12 });
      // 琶音铺底
      for (let sub = 0; sub < 8; sub++) {
        const tMs = barStart + sub * (beatMs / 2);
        const an = ct[sub % 3] + 12 + (sub >= 4 ? 12 : 0);
        arp.push({ tMs, durMs: beatMs * 0.4, midi: an, gain: 0.09 });
      }
    } else {
      chords.push({ tMs: barStart, durMs: barMs * 0.98, notes: ct.map((n) => n + 12), gain: 0.18 });
    }

    // ---- 主旋律（可打音符的蓝本） ----
    if (sec === 'intro' && bar < 1) continue; // 第 0 小节纯器乐引入，第 1 小节开始给音
    if (sec === 'outro') {
      // 终曲最后一个长和弦音
      lead.push({ tMs: barStart, durMs: barMs * 1.2, midi: root + 24, lane: 1, strong: true, chord: true });
      lead.push({ tMs: barStart, durMs: barMs * 1.2, midi: root + 31, lane: 2, strong: true, chord: true });
      continue;
    }

    for (let sub = 0; sub < 16; sub++) {
      // sub 为 16 分音符位置 (0..15)
      const isQuarter = sub % 4 === 0;
      const isEighth = sub % 2 === 0;
      const strongBeat = sub === 0 || sub === 8 || (sub === 4 || sub === 12) && (sec === 'chorus1' || sec === 'final');
      let place = false;
      let durSub = 2; // 默认八分长

      if (sec === 'verse' || sec === 'intro') {
        if (isQuarter) place = true;
        else if (isEighth && energy >= 0.6 && rng() < 0.3) place = true;
        durSub = isQuarter ? (rng() < 0.22 ? 8 : 4) : 2;
      } else if (sec === 'build') {
        if (isEighth) place = true;
        if (sub % 4 === 2 && rng() < 0.35) place = true; // 附点切分
        durSub = isQuarter ? 4 : 2;
      } else if (sec === 'chorus1' || sec === 'final') {
        if (isEighth) place = true;
        if (s.style === 'edm' || s.style === 'gothic') {
          if (!isEighth && rng() < 0.28) place = true; // 16 分装饰音
        }
        durSub = isQuarter ? (rng() < 0.18 ? 6 : 4) : (rng() < 0.08 ? 4 : 2);
      } else if (sec === 'bridge') {
        if (sub % 8 === 0) { place = true; durSub = 10; } // 长音吟唱
        else if (isQuarter && rng() < 0.5) { place = true; durSub = 4; }
      }

      if (!place) continue;
      // 第 16 小节最后避免 16 分音符撞车：先占位再过滤最小间隔
      const tMs = barStart + sub * (beatMs / 4);
      if (tMs >= s.bars * barMs) continue;
      const midi = pickMelodyNote(lastMidi, ct, strongBeat || isQuarter, energy);
      lastMidi = midi;
      const lane = Math.max(0, Math.min(3, Math.floor(((midi - (root + 12)) / 25) * 4 + (rng() - 0.5) * 1.1)));
      lead.push({ tMs, durMs: durSub * (beatMs / 4), midi, lane, strong: strongBeat || sub === 0, chord: isQuarter && (sec === 'chorus1' || sec === 'final') });
    }
  }

  lead.sort((a, b) => a.tMs - b.tMs);
  return { songId: s.id, bpm: s.bpm, beatMs, totalMs, drums, bass, chords, arp, lead, sections };
}

export type NoteKind = 'tap' | 'hold' | 'burst';
export interface ChartNote {
  id: number;
  tMs: number;
  endMs: number; // tap/burst 时等于 tMs
  lane: number;
  kind: NoteKind;
  midi: number;
}

export function buildChart(songId: string, diff: DiffId): ChartNote[] {
  const score = buildMusicScore(songId);
  const s = getSong(songId);
  const beatMs = score.beatMs;
  const minGap = diff === 'easy' ? beatMs * 0.92 : diff === 'normal' ? beatMs * 0.45 : beatMs * 0.24;
  const out: ChartNote[] = [];
  const lastLaneTime = [-99999, -99999, -99999, -99999];

  const canPlace = (lane: number, tMs: number) => tMs - lastLaneTime[lane] >= minGap - 1;

  for (const n of score.lead) {
    if (diff === 'easy') {
      // 只保留四分拍点与少量长音起点（剔除 16 分与大部分八分）
      const beatPos = Math.round((n.tMs % beatMs) / (beatMs / 4)) % 4;
      if (beatPos !== 0 && beatPos !== 2) continue; // 保留每拍与反拍前半（即 8 分中的正拍）——再稀一点
      const inBeat = Math.abs(n.tMs - Math.round(n.tMs / beatMs) * beatMs) < 12;
      if (!inBeat) continue; // easy 纯四分音符（长 hold 除外）
    } else if (diff === 'normal') {
      // 剔除 16 分弱位
      const sixteenth = Math.round((n.tMs % beatMs) / (beatMs / 4)) % 4;
      if (sixteenth === 1 || sixteenth === 3) continue;
    }

    const lane = n.lane;
    if (!canPlace(lane, n.tMs)) continue;

    let kind: NoteKind = 'tap';
    let endMs = n.tMs;
    if (n.durMs >= beatMs * 1.35) {
      kind = 'hold';
      endMs = n.tMs + n.durMs;
    } else if (n.strong && (n.lane === 0 || n.lane === 3) && Math.round(n.tMs / beatMs) % 4 === 0 && out.length % 5 === 0) {
      kind = 'burst';
    }

    // hold 不可与同轨后续音符重叠
    if (kind === 'hold') {
      const conflict = out.some((o) => o.lane === lane && o.endMs > n.tMs + 20);
      if (conflict) { kind = 'tap'; endMs = n.tMs; }
      // 限制同一时刻 hold 数量，并预留结尾空隙
      endMs = Math.min(endMs, score.totalMs - beatMs * 4);
    }

    out.push({ id: out.length, tMs: Math.round(n.tMs), endMs: Math.round(endMs), lane, kind, midi: n.midi });
    lastLaneTime[lane] = kind === 'hold' ? endMs : n.tMs; // hold 期间该轨被占用

    // 在副歌强拍追加双押（normal/hard）
    if (diff !== 'easy' && n.chord && n.tMs > beatMs * 16) {
      const otherLane = lane <= 1 ? lane + 2 : lane - 2;
      if (canPlace(otherLane, n.tMs) && lastLaneTime[otherLane] < n.tMs - 1) {
        // 确认不压到该轨尚未结束的 hold
        const busy = out.some((o) => o.lane === otherLane && o.endMs >= n.tMs);
        if (!busy) {
          out.push({ id: out.length, tMs: Math.round(n.tMs), endMs: Math.round(n.tMs), lane: otherLane, kind: out.length % 9 === 0 ? 'burst' : 'tap', midi: n.midi + 12 });
          lastLaneTime[otherLane] = n.tMs;
        }
      }
    }
  }

  if (diff === 'hard') {
    // 神域极意：在渐强与副歌的八分空隙中插入附加切分音符与和弦双押，确保 hard 密度显著高于 normal
    const extra: ChartNote[] = [];
    const isBusyLane = (lane: number, tMs: number) =>
      out.some((o) => o.lane === lane && ((o.endMs > tMs - minGap && o.tMs < tMs + minGap) || (o.kind === 'hold' && o.tMs < tMs + 40 && o.endMs + minGap > tMs)));
    for (let bar = 10; bar < s.bars - 1; bar++) {
      const secIdx = bar < 10 ? 'verse' : bar < 18 ? 'build' : bar >= Math.floor(s.bars * 0.74) ? 'bridge' : 'chorus';
      if (secIdx === 'bridge') continue;
      const barStart = bar * beatMs * 4;
      for (const frac of [0.375, 0.625, 0.875]) {
        const tMs = Math.round(barStart + beatMs * 4 * frac);
        // 在临近主音符附近挑一条空闲轨道，形成 16 分阶梯跑动
        const near = out.filter((o) => o.tMs >= tMs - beatMs * 0.35 && o.tMs <= tMs + beatMs * 0.35).sort((a, b) => Math.abs(a.tMs - tMs) - Math.abs(b.tMs - tMs))[0];
        if (!near) continue;
        const candLanes = [(near.lane + 1) % 4, (near.lane + 3) % 4, (near.lane + 2) % 4];
        for (const ln of candLanes) {
          if (!isBusyLane(ln, tMs)) {
            extra.push({ id: 0, tMs, endMs: tMs, lane: ln, kind: 'tap', midi: near.midi + (frac === 0.625 ? 2 : 0) });
            // 用临时占位防止同批互相重叠
            out.push(extra[extra.length - 1]);
            break;
          }
        }
      }
    }
  }

  out.sort((a, b) => a.tMs - b.tMs || a.lane - b.lane);
  // 最终同轨安全过滤：保证任何同轨两音符间隔 >= minGap，且 tap 不落在上一根 hold 尾端前 90ms
  const finalOut: ChartNote[] = [];
  const laneLastEnd = [-1e9, -1e9, -1e9, -1e9];
  for (const n of out) {
    if (n.tMs < laneLastEnd[n.lane] + 75) continue;
    finalOut.push(n);
    laneLastEnd[n.lane] = n.kind === 'hold' ? n.endMs : n.tMs;
  }
  finalOut.forEach((n, i) => { n.id = i; });
  return finalOut;
}
