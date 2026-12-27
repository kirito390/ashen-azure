// 星咏魔女交响诗 · 纯逻辑节奏判定与 Boss 对波引擎
// 与 DOM / Canvas / Web Audio 完全解耦，支持 Node 确定性测试与浏览器手动时钟调试

import { BONDS, type DiffId } from './cantusData';
import { buildChart, buildMusicScore, mulberry32, type ChartNote, type MusicScore } from './cantusChart';

export type Judgment = 'perfect' | 'great' | 'good' | 'miss';

export interface LiveNote extends ChartNote {
  state: 'pending' | 'holding' | 'hit' | 'missed';
  judgment: Judgment | null;
  nextTickMs: number;
  headJudged: boolean;
}

export interface CurseOrb {
  id: number;
  tMs: number;
  lane: number;
  resolved: boolean;
  parried: boolean;
  warned: boolean;
}

export interface FxEvent {
  type: 'hit' | 'miss' | 'holdDone' | 'parry' | 'curseHit' | 'tapEmpty' | 'fever' | 'bossBreak' | 'win' | 'fail' | 'warn';
  lane?: number;
  judgment?: Judgment;
  kind?: string;
  midi?: number;
  deltaMs?: number;
  fever?: boolean;
  timeMs: number;
}

export interface CsResult {
  score: number;
  rank: 'SSS' | 'SS' | 'S' | 'A' | 'B' | 'C';
  maxCombo: number;
  counts: { perfect: number; great: number; good: number; miss: number };
  accuracy: number; // 0..100
  fullCombo: boolean;
  allPerfect: boolean;
  cleared: boolean;
  bossBroken: boolean;
  bossHpLeft: number;
  bossMaxHp: number;
  parries: number;
  feverCount: number;
  totalNotes: number;
}

export interface CsRunOptions {
  songId: string;
  diff: DiffId;
  bondId?: string;
  mode: 'free' | 'story';
  actIndex?: number;
  bossHp?: number;
  noteSpeed?: number; // 1.0 ~ 3.0
  offsetMs?: number; // -200..200
  autoPlay?: boolean;
  practice?: boolean;
  seed?: number;
}

export interface CsRun {
  opts: CsRunOptions;
  score: MusicScore;
  status: 'playing' | 'result' | 'failed';
  timeMs: number; // 从 -3000ms 开始（3 秒倒数）
  durationMs: number;
  notes: LiveNote[];
  totalHeads: number;
  scoreVal: number;
  combo: number;
  maxCombo: number;
  counts: { perfect: number; great: number; good: number; miss: number };
  hp: number;
  maxHp: number;
  resonance: number;
  feverLeftMs: number;
  feverCount: number;
  bossHp: number;
  bossMaxHp: number;
  bossBroken: boolean;
  bossBreakTimerMs: number;
  parries: number;
  laneHeld: boolean[];
  holdNoteIdx: number[]; // 每轨当前按住的 LiveNote 索引，-1 无
  lanePressFx: number[]; // 每轨最近按下时刻 timeMs（供渲染光效）
  laneReleaseFx: number[];
  orbs: CurseOrb[];
  nextOrbIdx: number;
  fxEvents: FxEvent[];
  lastJudgment: { label: string; color: string; deltaMs: number; timeMs: number; lane: number } | null;
  comboMilestone: string | null;
  sectionLabel: string;
  sectionIdx: number;
  regenAccMs: number;
  result: CsResult | null;
  rngState: number;
}

const BASE_PERFECT = 48;
const BASE_GREAT = 100;
const BASE_GOOD = 150;
export const LEAD_IN_MS = 3000;

export function getBond(bondId?: string) {
  return BONDS.find((b) => b.id === bondId) || null;
}

export function createRun(opts: CsRunOptions): CsRun {
  const score = buildMusicScore(opts.songId);
  const chart = buildChart(opts.songId, opts.diff);
  const bond = getBond(opts.bondId);
  const maxHp = bond?.passive === 'hpRegen' ? 110 : 100;
  const mode = opts.mode;
  const bossMaxHp = opts.bossHp ?? (mode === 'story' ? 50000 : 0);

  const notes: LiveNote[] = chart.map((c) => ({
    ...c,
    state: 'pending',
    judgment: null,
    nextTickMs: 0,
    headJudged: false,
  }));

  // 生成 Boss 禁音符时刻表（纯确定性，避开同轨前 400ms 内音符密集处以外的区域也安全——禁音符只需按轨道拍击，若与正常音符重合直接视为顺路击破！）
  const orbs: CurseOrb[] = [];
  if (mode === 'story' && bossMaxHp > 0) {
    const rng = mulberry32((opts.seed ?? 777) + opts.songId.length * 131 + (opts.actIndex ?? 0) * 997);
    const beatMs = score.beatMs;
    const interval = (opts.actIndex ?? 0) >= 2 ? 2.0 : (opts.actIndex ?? 0) === 1 ? 2.5 : 3.0;
    let lane = Math.floor(rng() * 4);
    for (let t = beatMs * 32; t < score.totalMs - beatMs * 8; t += beatMs * interval) {
      lane = (lane + 1 + Math.floor(rng() * 3)) % 4;
      orbs.push({ id: orbs.length, tMs: Math.round(t), lane, resolved: false, parried: false, warned: false });
    }
  }

  return {
    opts,
    score,
    status: 'playing',
    timeMs: -LEAD_IN_MS,
    durationMs: score.totalMs,
    notes,
    totalHeads: notes.length,
    scoreVal: 0,
    combo: 0,
    maxCombo: 0,
    counts: { perfect: 0, great: 0, good: 0, miss: 0 },
    hp: mode === 'story' ? 90 : 100,
    maxHp,
    resonance: 0,
    feverLeftMs: 0,
    feverCount: 0,
    bossHp: bossMaxHp,
    bossMaxHp,
    bossBroken: false,
    bossBreakTimerMs: 0,
    parries: 0,
    laneHeld: [false, false, false, false],
    holdNoteIdx: [-1, -1, -1, -1],
    lanePressFx: [-99999, -99999, -99999, -99999],
    laneReleaseFx: [-99999, -99999, -99999, -99999],
    orbs,
    nextOrbIdx: 0,
    fxEvents: [],
    lastJudgment: null,
    comboMilestone: null,
    sectionLabel: '准备',
    sectionIdx: -1,
    regenAccMs: 0,
    result: null,
    rngState: opts.seed ?? 42,
  };
}

function scoreMult(r: CsRun): number {
  let m = r.feverLeftMs > 0 ? 2 : 1;
  const bond = getBond(r.opts.bondId);
  if (bond?.passive === 'scoreBoost') m *= 1.12;
  return m;
}

function perfectWindow(r: CsRun): number {
  const bond = getBond(r.opts.bondId);
  return BASE_PERFECT + (bond?.passive === 'perfectWindow' ? 6 : 0);
}

function dealBossDamage(r: CsRun, dmg: number): void {
  if (r.opts.mode !== 'story' || r.bossMaxHp <= 0 || r.bossBroken) return;
  r.bossHp = Math.max(0, r.bossHp - dmg);
  if (r.bossHp <= 0 && !r.bossBroken) {
    r.bossBroken = true;
    r.bossBreakTimerMs = 1600;
    r.scoreVal += 15000; // 破盾奖励
    r.fxEvents.push({ type: 'bossBreak', timeMs: r.timeMs });
  }
}

function judgeHit(r: CsRun, n: LiveNote, j: Judgment, deltaMs: number, auto = false): void {
  if (n.headJudged) return;
  n.headJudged = true;
  n.judgment = j;

  if (j === 'miss') {
    n.state = 'missed';
    r.counts.miss += 1;
    r.combo = 0;
    if (!r.bossBroken) {
      let loss = r.opts.mode === 'story' ? (n.kind === 'burst' ? 11 : 7) : 5;
      const bond = getBond(r.opts.bondId);
      if (bond?.passive === 'parryPower') loss *= 0.7;
      r.hp -= loss;
      if (n.kind === 'burst' && r.opts.mode === 'story' && !r.bossBroken) {
        r.bossHp = Math.min(r.bossMaxHp, r.bossHp + 1600); // 破咒弹漏掉 Boss 回血
      }
    }
    r.lastJudgment = { label: 'MISS', color: '#94a3b8', deltaMs, timeMs: r.timeMs, lane: n.lane };
    r.fxEvents.push({ type: 'miss', lane: n.lane, judgment: 'miss', kind: n.kind, deltaMs, timeMs: r.timeMs });
    return;
  }

  n.state = n.kind === 'hold' ? 'holding' : 'hit';
  n.nextTickMs = r.timeMs + 100;
  if (j === 'perfect') r.counts.perfect += 1;
  else if (j === 'great') r.counts.great += 1;
  else r.counts.good += 1;

  r.combo += 1;
  if (r.combo > r.maxCombo) r.maxCombo = r.combo;
  if (r.combo > 0 && r.combo % 50 === 0) r.comboMilestone = `${r.combo} COMBO!`;

  const base = j === 'perfect' ? 1000 : j === 'great' ? 700 : 400;
  r.scoreVal += Math.round((base + Math.min(r.combo, 100) * 5) * scoreMult(r));

  const bond = getBond(r.opts.bondId);
  if (r.feverLeftMs <= 0) {
    let gain = j === 'perfect' ? 4.5 : j === 'great' ? 3 : 1.8;
    if (bond?.passive === 'resonanceGain') gain *= 1.3;
    else if (bond?.passive === 'feverPower') gain *= 1.2;
    r.resonance = Math.min(100, r.resonance + gain);
  }

  let heal = j === 'perfect' ? 1.2 : j === 'great' ? 0.7 : 0.15;
  if (bond?.passive === 'perfectWindow' && j === 'perfect') heal += 0.4;
  r.hp = Math.min(r.maxHp, r.hp + heal);

  const dmgBase = j === 'perfect' ? 420 : j === 'great' ? 280 : 120;
  let dmg = dmgBase * (r.feverLeftMs > 0 ? 1.5 : 1);
  if (n.kind === 'burst') {
    let bDmg = 1500;
    if (bond?.passive === 'scoreBoost') bDmg *= 1.2;
    if (bond?.passive === 'parryPower') bDmg *= 1.5;
    dmg += bDmg;
  }
  dealBossDamage(r, Math.round(dmg));

  if (n.kind === 'hold') r.holdNoteIdx[n.lane] = n.id;

  r.lastJudgment = {
    label: j === 'perfect' ? 'PERFECT' : j === 'great' ? 'GREAT' : 'GOOD',
    color: j === 'perfect' ? '#fde047' : j === 'great' ? '#67e8f9' : '#86efac',
    deltaMs,
    timeMs: r.timeMs,
    lane: n.lane,
  };
  r.fxEvents.push({ type: 'hit', lane: n.lane, judgment: j, kind: n.kind, midi: n.midi, deltaMs, fever: r.feverLeftMs > 0, timeMs: r.timeMs });
  void auto;
}

function completeHold(r: CsRun, idx: number): void {
  const n = r.notes[idx];
  if (n.state !== 'holding') return;
  n.state = 'hit';
  r.holdNoteIdx[n.lane] = -1;
  r.combo += 1;
  if (r.combo > r.maxCombo) r.maxCombo = r.combo;
  r.scoreVal += Math.round(650 * scoreMult(r));
  r.hp = Math.min(r.maxHp, r.hp + 1.5);
  if (r.feverLeftMs <= 0) r.resonance = Math.min(100, r.resonance + 2.5);
  dealBossDamage(r, 450);
  r.fxEvents.push({ type: 'holdDone', lane: n.lane, midi: n.midi, timeMs: r.timeMs });
}

function parryOrb(r: CsRun, orb: CurseOrb): void {
  if (orb.resolved) return;
  orb.resolved = true;
  orb.parried = true;
  r.parries += 1;
  r.scoreVal += Math.round(350 * scoreMult(r));
  const bond = getBond(r.opts.bondId);
  let dmg = 680;
  if (bond?.passive === 'parryPower') dmg *= 1.5;
  if (r.feverLeftMs > 0) dmg *= 1.5;
  dealBossDamage(r, Math.round(dmg));
  if (r.feverLeftMs <= 0) r.resonance = Math.min(100, r.resonance + 4);
  r.hp = Math.min(r.maxHp, r.hp + 1);
  r.fxEvents.push({ type: 'parry', lane: orb.lane, timeMs: r.timeMs });
}

export function laneDown(r: CsRun, lane: number): { ok: boolean; empty?: boolean; reason?: string } {
  if (lane < 0 || lane > 3) return { ok: false };
  r.laneHeld[lane] = true;
  r.lanePressFx[lane] = r.timeMs;
  if (r.status !== 'playing') return { ok: false, reason: 'not_playing' };

  const inputTime = r.timeMs + (r.opts.offsetMs || 0);

  // 优先判定破咒反击（若同一时刻既有禁音符又有普通音符，二者都触发，手感爽快！）
  for (const orb of r.orbs) {
    if (!orb.resolved && orb.lane === lane && Math.abs(orb.tMs - inputTime) <= 175) {
      parryOrb(r, orb);
    }
  }

  const gw = BASE_GOOD;
  let best: LiveNote | null = null;
  let bestAbs = 1e9;
  for (const n of r.notes) {
    if (n.lane !== lane || n.state !== 'pending') continue;
    if (n.tMs - inputTime > gw) break; // notes 按 tMs 排序，后面更远
    const d = Math.abs(n.tMs - inputTime);
    if (d <= gw && d < bestAbs) { best = n; bestAbs = d; }
  }

  if (!best) {
    r.fxEvents.push({ type: 'tapEmpty', lane, timeMs: r.timeMs });
    return { ok: false, empty: true };
  }

  const delta = Math.round(inputTime - best.tMs);
  const abs = Math.abs(delta);
  const pw = perfectWindow(r);
  const j: Judgment = abs <= pw ? 'perfect' : abs <= BASE_GREAT ? 'great' : 'good';
  judgeHit(r, best, j, delta);
  return { ok: true };
}

export function laneUp(r: CsRun, lane: number): void {
  if (lane < 0 || lane > 3) return;
  r.laneHeld[lane] = false;
  r.laneReleaseFx[lane] = r.timeMs;
  if (r.status !== 'playing') return;
  const idx = r.holdNoteIdx[lane];
  if (idx < 0) return;
  const n = r.notes[idx];
  if (n.state !== 'holding') { r.holdNoteIdx[lane] = -1; return; }
  const inputTime = r.timeMs + (r.opts.offsetMs || 0);
  r.holdNoteIdx[lane] = -1;
  if (r.opts.autoPlay || inputTime >= n.endMs - 140) {
    completeHold(r, idx);
  } else {
    // 松手过早：长音尾判失败
    n.state = 'missed';
    n.judgment = 'miss';
    r.counts.miss += 1;
    r.combo = 0;
    if (!r.bossBroken) r.hp -= 4;
    r.lastJudgment = { label: 'HOLD BREAK', color: '#fb923c', deltaMs: 0, timeMs: r.timeMs, lane };
    r.fxEvents.push({ type: 'miss', lane, judgment: 'miss', kind: 'hold', timeMs: r.timeMs });
  }
}

export function activateFever(r: CsRun): boolean {
  if (r.status !== 'playing' || r.resonance < 100 || r.feverLeftMs > 0) return false;
  const bond = getBond(r.opts.bondId);
  r.resonance = 0;
  r.feverLeftMs = bond?.passive === 'feverPower' ? 16000 : 12000;
  r.feverCount += 1;
  r.hp = Math.min(r.maxHp, r.hp + 10);
  dealBossDamage(r, bond?.passive === 'feverPower' ? 3400 : 2600);
  r.fxEvents.push({ type: 'fever', timeMs: r.timeMs });
  return true;
}

function computeRank(acc: number, cleared: boolean): CsResult['rank'] {
  if (!cleared) return 'C';
  if (acc >= 98) return 'SSS';
  if (acc >= 95) return 'SS';
  if (acc >= 90) return 'S';
  if (acc >= 80) return 'A';
  if (acc >= 70) return 'B';
  return 'C';
}

function finalize(r: CsRun, cleared: boolean, failed: boolean): void {
  if (r.result) return;
  // 准确率按音符头权重（长按尾判权重 0.25 并入长按音符），尾判断裂额外计 miss
  const maxUnits = r.notes.reduce((acc, n) => acc + (n.kind === 'hold' ? 1.25 : 1), 0) || 1;
  const gotUnits = r.counts.perfect * 1 + r.counts.great * 0.82 + r.counts.good * 0.5;
  const accuracy = Math.max(0, Math.min(100, (gotUnits / maxUnits) * 100));
  const fc = r.counts.miss === 0 && gotUnits > 0;
  const ap = r.counts.miss === 0 && r.counts.great === 0 && r.counts.good === 0 && r.counts.perfect > 0;

  r.status = failed ? 'failed' : 'result';
  const rank = computeRank(accuracy, cleared && !failed);
  r.result = {
    score: Math.round(r.scoreVal),
    rank: failed ? 'C' : (ap ? 'SSS' : rank),
    maxCombo: r.maxCombo,
    counts: { ...r.counts },
    accuracy: Math.round(accuracy * 100) / 100,
    fullCombo: fc,
    allPerfect: ap,
    cleared: cleared && !failed,
    bossBroken: r.bossBroken,
    bossHpLeft: Math.round(r.bossHp),
    bossMaxHp: r.bossMaxHp,
    parries: r.parries,
    feverCount: r.feverCount,
    totalNotes: r.totalHeads,
  };
  r.fxEvents.push({ type: failed ? 'fail' : 'win', timeMs: r.timeMs });
}

function stepInner(r: CsRun, dt: number): void {
  if (r.status !== 'playing') return;
  r.timeMs += dt;
  const inputTime = r.timeMs + (r.opts.offsetMs || 0);

  // 段落标签更新
  for (let i = 0; i < r.score.sections.length; i++) {
    if (r.timeMs >= r.score.sections[i].tMs) r.sectionIdx = i;
  }
  if (r.sectionIdx >= 0) r.sectionLabel = r.score.sections[r.sectionIdx].label;

  if (r.feverLeftMs > 0) r.feverLeftMs = Math.max(0, r.feverLeftMs - dt);

  // 羁绊自动回血（只算正式演出部分）
  if (r.timeMs >= 0) {
    const bond = getBond(r.opts.bondId);
    if (bond?.passive === 'hpRegen') {
      r.regenAccMs += dt;
      while (r.regenAccMs >= 1000) {
        r.regenAccMs -= 1000;
        r.hp = Math.min(r.maxHp, r.hp + 1.2);
      }
    }
  }

  // Boss 禁音符出现预警 / 命中 / 超时
  for (const orb of r.orbs) {
    if (orb.resolved) continue;
    if (!orb.warned && r.timeMs >= orb.tMs - 1400) {
      orb.warned = true;
      r.fxEvents.push({ type: 'warn', lane: orb.lane, timeMs: r.timeMs });
    }
    if (r.opts.autoPlay && inputTime >= orb.tMs) {
      parryOrb(r, orb);
      continue;
    }
    if (inputTime > orb.tMs + 175) {
      orb.resolved = true;
      orb.parried = false;
      if (!r.bossBroken) {
        r.hp -= r.opts.mode === 'story' ? 8 : 4;
        r.bossHp = Math.min(r.bossMaxHp, r.bossHp + 350);
      }
      r.fxEvents.push({ type: 'curseHit', lane: orb.lane, timeMs: r.timeMs });
    }
  }

  // AUTO 自动击打（复用 laneDown / laneUp 标准判定路径）
  if (r.opts.autoPlay) {
    for (let lane = 0; lane < 4; lane++) {
      const hIdx = r.holdNoteIdx[lane];
      if (hIdx >= 0 && r.notes[hIdx].state === 'holding' && inputTime >= r.notes[hIdx].endMs) {
        laneUp(r, lane);
      }
    }
    for (const n of r.notes) {
      if (n.tMs - inputTime > 5) break;
      if (n.state === 'pending' && inputTime >= n.tMs) {
        laneDown(r, n.lane);
      }
    }
  }

  // 漏音与长按 tick（普通与 AUTO 共用一套尾判/掉落逻辑）
  for (const n of r.notes) {
    if (n.state === 'pending' && inputTime > n.tMs + BASE_GOOD) {
      judgeHit(r, n, 'miss', BASE_GOOD + 1);
    }
  }
  for (let lane = 0; lane < 4; lane++) {
    const idx = r.holdNoteIdx[lane];
    if (idx < 0) continue;
    const n = r.notes[idx];
    if (n.state !== 'holding') { r.holdNoteIdx[lane] = -1; continue; }
    while (n.nextTickMs > 0 && inputTime >= n.nextTickMs && n.nextTickMs < n.endMs) {
      n.nextTickMs += 100;
      r.scoreVal += Math.round(120 * scoreMult(r));
      dealBossDamage(r, 65);
      r.hp = Math.min(r.maxHp, r.hp + 0.15);
    }
    if (inputTime >= n.endMs) completeHold(r, idx);
  }

  // 失败判定（非练习且非 AUTO；自由模式不中断歌曲）
  if (r.hp <= 0 && r.opts.mode === 'story' && !r.opts.practice && !r.bossBroken) {
    r.hp = 0;
    finalize(r, false, true);
    return;
  }
  if (r.hp < 1) r.hp = 1;

  // Boss 提前击破后的胜利延迟
  if (r.bossBroken && r.bossBreakTimerMs > 0) {
    r.bossBreakTimerMs -= dt;
    if (r.bossBreakTimerMs <= 0) {
      r.scoreVal += Math.round(r.hp * 100);
      finalize(r, true, false);
      return;
    }
  }

  // 曲末判定
  const lastEnd = r.notes.length > 0 ? r.notes[r.notes.length - 1].endMs : 0;
  if (r.timeMs >= Math.max(r.durationMs, lastEnd + 1000) && !r.bossBroken) {
    // 终曲余波伤害（剩余生命转化为最后一击）
    dealBossDamage(r, Math.round(r.hp * 220));
    finalize(r, true, false);
  }
}

export function stepRun(r: CsRun, dtMs: number): void {
  if (r.status !== 'playing') return;
  let rem = Math.max(0, Math.min(dtMs, 2000));
  while (rem > 0 && r.status === 'playing') {
    const step = Math.min(40, rem);
    stepInner(r, step);
    rem -= step;
  }
}

export function drainFx(r: CsRun): FxEvent[] {
  const out = r.fxEvents;
  r.fxEvents = [];
  return out;
}

// ---------------- 终局 QTE 拼刀引擎 ----------------
export interface QteState {
  seq: number[];
  idx: number;
  hits: number;
  stepTimeMs: number;
  stepLimitMs: number;
  status: 'running' | 'done';
  events: { lane: number; ok: boolean; atMs: number }[];
  totalMs: number;
  shakeUntilMs: number;
  flashUntilMs: number;
}

export function createQte(seed = 2026, steps = 14): QteState {
  const rng = mulberry32(seed);
  const seq: number[] = [];
  for (let i = 0; i < steps; i++) {
    let l = Math.floor(rng() * 4);
    if (i >= 2 && seq[i - 1] === l && seq[i - 2] === l) l = (l + 1 + Math.floor(rng() * 3)) % 4;
    seq.push(l);
  }
  return {
    seq,
    idx: 0,
    hits: 0,
    stepTimeMs: 0,
    stepLimitMs: 1050,
    status: 'running',
    events: [],
    totalMs: 0,
    shakeUntilMs: -1,
    flashUntilMs: -1,
  };
}

function advanceQte(q: QteState, ok: boolean, lane: number): void {
  q.events.push({ lane, ok, atMs: q.totalMs });
  if (ok) q.hits += 1;
  q.idx += 1;
  q.stepTimeMs = 0;
  // 越到后面节奏越快（1050ms 渐降至 720ms），始终留有充足反应时间
  const progress = q.idx / q.seq.length;
  q.stepLimitMs = Math.round(1050 - progress * 330);
  if (q.idx >= q.seq.length) q.status = 'done';
}

export function pressQte(q: QteState, lane: number): boolean {
  if (q.status !== 'running') return false;
  const target = q.seq[q.idx];
  const ok = lane === target;
  if (ok) q.flashUntilMs = q.totalMs + 220;
  else q.shakeUntilMs = q.totalMs + 260;
  advanceQte(q, ok, lane);
  return ok;
}

export function stepQte(q: QteState, dtMs: number): void {
  if (q.status !== 'running') return;
  let rem = Math.max(0, dtMs);
  while (rem > 0 && q.status === 'running') {
    const d = Math.min(50, rem);
    q.totalMs += d;
    q.stepTimeMs += d;
    if (q.stepTimeMs >= q.stepLimitMs) {
      advanceQte(q, false, q.seq[q.idx]);
    }
    rem -= d;
  }
}

export function qteSummary(q: QteState): { hits: number; total: number; tier: 'perfect' | 'good' | 'close' } {
  const tier = q.hits >= 12 ? 'perfect' : q.hits >= 8 ? 'good' : 'close';
  return { hits: q.hits, total: q.seq.length, tier };
}
