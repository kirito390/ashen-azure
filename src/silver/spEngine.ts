// 《白银雾都事件簿 · 记忆宫殿》纯逻辑引擎（调查、液银共鸣、证物指证、记忆宫殿演绎、犯罪重演、多结局 + 6×6 三消街机）
import {
  SP_CASES, SP_CLUES, SP_CARRY_OVER_CLUES, SP_ENDINGS, getSpEnding,
  type SpCaseDef, type SpScriptLine, type SpSuspect,
} from './spData';

export type SPMainMode =
  | 'introScript' | 'search' | 'interrogate' | 'breakScript' | 'postScript'
  | 'palace' | 'reenact' | 'outroScript' | 'caseEnd' | 'finalChoice' | 'ending';

export interface SpRun {
  caseIndex: number;            // 0..2
  mode: SPMainMode;
  bg: string;
  script: SpScriptLine[];
  scriptIdx: number;
  foundHotspots: string[];
  clueIds: string[];
  activeHotspotId: string | null;
  silverVision: boolean;
  sanity: number;
  maxSanity: number;
  arcadeCharm: number;          // 街机护盾：下次指错免扣理智
  mistakes: number;             // 问询指错总次数
  palaceMistakes: number;
  suspectIdx: number;
  brokenSuspects: number[];
  solvedLies: string[];         // "suspectIdx:lineIdx"
  selectedLineIdx: number | null;
  selectedClueId: string | null;
  lastFeedback: string | null;
  lastPresentation: { correct: boolean; clueId: string; lineIdx: number; suspectIdx: number; text: string; time: number } | null;
  palaceAssignments: (string | null)[];
  palaceWrongSlots: number[];
  palaceHints: string[];
  caseRank: 'S' | 'A' | 'B' | null;
  clueCollectPct: number;
  reenactIdx: number;
  endingId: string | null;
  returnMode: 'interrogate' | 'palace';
  endingEvents: string[];       // 本次运行触发过的结局（供 UI 持久化去重）
}

export function getCaseDef(r: SpRun): SpCaseDef {
  return SP_CASES[r.caseIndex] || SP_CASES[0];
}

export function createCaseRun(caseIndex: number): SpRun {
  const idx = Math.max(0, Math.min(SP_CASES.length - 1, caseIndex));
  const c = SP_CASES[idx];
  const clueIds: string[] = [];
  for (const cid of (SP_CARRY_OVER_CLUES[idx + 1] || [])) {
    if (SP_CLUES[cid] && !clueIds.includes(cid)) clueIds.push(cid);
  }
  return {
    caseIndex: idx,
    mode: 'introScript',
    bg: c.introScript[0]?.bg || c.coverBg,
    script: c.introScript,
    scriptIdx: 0,
    foundHotspots: [],
    clueIds,
    activeHotspotId: null,
    silverVision: false,
    sanity: 5, maxSanity: 5, arcadeCharm: 0,
    mistakes: 0, palaceMistakes: 0,
    suspectIdx: 0, brokenSuspects: [], solvedLies: [],
    selectedLineIdx: null, selectedClueId: null,
    lastFeedback: null, lastPresentation: null,
    palaceAssignments: new Array(c.palaceSlots.length).fill(null),
    palaceWrongSlots: [], palaceHints: [],
    caseRank: null, clueCollectPct: 0,
    reenactIdx: 0,
    endingId: null,
    returnMode: 'interrogate',
    endingEvents: [],
  };
}

export function currentScriptLine(r: SpRun): SpScriptLine | null {
  return r.script[r.scriptIdx] || null;
}

function startScript(r: SpRun, lines: SpScriptLine[], mode: SPMainMode): void {
  r.script = lines;
  r.scriptIdx = 0;
  r.mode = mode;
  r.bg = lines[0]?.bg || (mode === 'outroScript' ? getCaseDef(r).reenactBg : getCaseDef(r).searchBg);
}

export function advanceScript(r: SpRun): void {
  const cur = currentScriptLine(r);
  if (cur?.bg) r.bg = cur.bg;
  if (r.scriptIdx < r.script.length - 1) {
    r.scriptIdx += 1;
    const nx = r.script[r.scriptIdx];
    if (nx?.bg) r.bg = nx.bg;
    return;
  }
  // 本段剧本结束
  if (r.mode === 'introScript') {
    r.mode = 'search';
  } else if (r.mode === 'breakScript') {
    const c = getCaseDef(r);
    // 找下一个未击破嫌疑人
    const nextUnbroken = c.suspects.findIndex((_, i) => !r.brokenSuspects.includes(i));
    if (nextUnbroken < 0) {
      startScript(r, c.postSuspectScript, 'postScript');
    } else {
      r.suspectIdx = nextUnbroken;
      r.selectedLineIdx = null;
      r.selectedClueId = null;
      r.mode = 'interrogate';
    }
  } else if (r.mode === 'postScript') {
    r.mode = 'palace';
  } else if (r.mode === 'outroScript') {
    r.mode = getCaseDef(r).index < 3 ? 'caseEnd' : 'finalChoice';
  }
}

export function skipWholeScript(r: SpRun): void {
  let guard = 0;
  const modeAtStart = r.mode;
  while (modeAtStart === r.mode && r.mode.endsWith('Script') && guard++ < 60) {
    advanceScript(r);
  }
}

// ---------------- 现场搜查 ----------------
export function toggleSilverVision(r: SpRun, force?: boolean): boolean {
  r.silverVision = force !== undefined ? force : !r.silverVision;
  return r.silverVision;
}

export function inspectHotspot(r: SpRun, hotspotId: string): { ok: boolean; reason?: string; already?: boolean; clueId?: string } {
  if (r.mode !== 'search') return { ok: false, reason: '当前不在现场搜查阶段' };
  const c = getCaseDef(r);
  const h = c.hotspots.find((x) => x.id === hotspotId);
  if (!h) return { ok: false, reason: '未找到该热点' };
  if (h.silverOnly && !r.silverVision) {
    return { ok: false, reason: '这里似乎有什么东西，但肉眼看不见……开启右上角【液银共鸣视野】试试！' };
  }
  const already = r.foundHotspots.includes(h.id);
  if (!already) {
    r.foundHotspots.push(h.id);
    if (!r.clueIds.includes(h.clueId)) r.clueIds.push(h.clueId);
  }
  r.activeHotspotId = h.id;
  return { ok: true, already, clueId: h.clueId };
}

export function closeHotspotModal(r: SpRun): void {
  r.activeHotspotId = null;
}

export function missingKeyClueNames(r: SpRun): string[] {
  const c = getCaseDef(r);
  const names: string[] = [];
  for (const kid of c.requiredKeyIds) {
    if (!r.clueIds.includes(kid)) {
      const cl = SP_CLUES[kid];
      if (cl) names.push(cl.name);
    }
  }
  return names;
}

export function uncollectedSilverHotspots(r: SpRun): number {
  const c = getCaseDef(r);
  return c.hotspots.filter((h) => h.silverOnly && !r.foundHotspots.includes(h.id)).length;
}

export function finishSearch(r: SpRun): { ok: boolean; missing?: string[] } {
  if (r.mode !== 'search') return { ok: false };
  const missing = missingKeyClueNames(r);
  if (missing.length > 0) {
    r.lastFeedback = `还有 ${missing.length} 件关键 ★ 线索未勘查：${missing.join('、')}${uncollectedSilverHotspots(r) > 0 ? (r.silverVision ? '（液银痕迹已在视野中显形，点击蓝圈 ✦ 热点即可收集）' : '（其中含隐藏的液银痕迹，记得开启【液银共鸣视野】）') : ''}`;
    return { ok: false, missing };
  }
  const c = getCaseDef(r);
  r.mode = 'interrogate';
  r.bg = c.searchBg;
  const nextUnbroken = c.suspects.findIndex((_, i) => !r.brokenSuspects.includes(i));
  r.suspectIdx = nextUnbroken >= 0 ? nextUnbroken : 0;
  r.selectedLineIdx = null;
  r.selectedClueId = null;
  r.lastFeedback = null;
  return { ok: true };
}

// ---------------- 问询与矛盾指证 ----------------
export function selectTestimony(r: SpRun, lineIdx: number): void {
  if (r.mode !== 'interrogate') return;
  const sus = getCaseDef(r).suspects[r.suspectIdx];
  if (lineIdx < 0 || lineIdx >= sus.lines.length) return;
  // 已被击破的谎言句不允许重复指证（但允许查看）
  r.selectedLineIdx = lineIdx;
}

export function selectEvidence(r: SpRun, clueId: string | null): void {
  if (r.mode !== 'interrogate') return;
  r.selectedClueId = clueId;
}

function isLineBroken(r: SpRun, susIdx: number, lineIdx: number): boolean {
  return r.solvedLies.includes(`${susIdx}:${lineIdx}`);
}

export function isSuspectBrokenNow(r: SpRun, susIdx: number): boolean {
  const sus = getCaseDef(r).suspects[susIdx];
  return sus.lines.every((l, li) => !l.isLie || isLineBroken(r, susIdx, li));
}

function buildBreakScript(sus: SpSuspect, lineIdx: number): SpScriptLine[] {
  const line = sus.lines[lineIdx];
  const rawParts = (line.breakText || `${sus.title}被你的证据噎住了，半天说不出话。`).split('\n').filter((s) => s.trim());
  return rawParts.map((t) => {
    const trimmed = t.trim();
    const isStage = (trimmed.startsWith('（') && trimmed.endsWith('）')) || (trimmed.startsWith('(') && trimmed.endsWith(')'));
    if (isStage) return { speaker: 'narrator', text: trimmed.replace(/^[（(]|[）)]$/g, '') };
    return { speaker: line.breakSpeaker || sus.charId, text: trimmed };
  });
}

export function presentEvidence(r: SpRun, clueIdOverride?: string, lineIdxOverride?: number): { ok: boolean; correct?: boolean; reason?: string; suspectBroken?: boolean; allBroken?: boolean; feedback?: string } {
  if (r.mode !== 'interrogate') return { ok: false, reason: '当前不在问询阶段' };
  const lineIdx = lineIdxOverride !== undefined ? lineIdxOverride : r.selectedLineIdx;
  if (lineIdx === null || lineIdx === undefined) {
    return { ok: false, reason: '请先点击左侧一句【证词】选中它（高亮），再从下方手账选择证物点击「矛盾指证」！' };
  }
  const clueId = clueIdOverride || r.selectedClueId;
  if (!clueId) return { ok: false, reason: '请先在证物手账里点击选择一件要出示的【证物】！' };
  if (!r.clueIds.includes(clueId)) return { ok: false, reason: '你尚未获得这件证物' };

  const c = getCaseDef(r);
  const sus = c.suspects[r.suspectIdx];
  const line = sus.lines[lineIdx];

  if (isLineBroken(r, r.suspectIdx, lineIdx)) {
    r.lastFeedback = '这句谎话已经被你拆穿过了！看看还有没有其他仍在嘴硬的证词。';
    return { ok: false, reason: r.lastFeedback };
  }

  if (line.isLie && (line.validClues || []).includes(clueId)) {
    // 指证成功！
    r.solvedLies.push(`${r.suspectIdx}:${lineIdx}`);
    r.sanity = Math.min(r.maxSanity, r.sanity + 1);
    r.selectedLineIdx = null;
    r.selectedClueId = null;
    r.lastFeedback = null;
    r.lastPresentation = { correct: true, clueId, lineIdx, suspectIdx: r.suspectIdx, text: '矛盾指证成立！', time: Date.now() };
    if (line.unlockClueId && SP_CLUES[line.unlockClueId] && !r.clueIds.includes(line.unlockClueId)) {
      r.clueIds.push(line.unlockClueId);
    }

    const brokenNow = isSuspectBrokenNow(r, r.suspectIdx);
    if (brokenNow) {
      if (!r.brokenSuspects.includes(r.suspectIdx)) r.brokenSuspects.push(r.suspectIdx);
      // 播放破防改口小剧场
      startScript(r, buildBreakScript(sus, lineIdx), 'breakScript');
      const allBroken = c.suspects.every((_, i) => r.brokenSuspects.includes(i));
      return { ok: true, correct: true, suspectBroken: true, allBroken };
    } else {
      // 灰姑娘这类多谎言句对象：击破了其中一句后停留在原对象并显示小剧场，播完回到本人继续
      r.returnMode = 'interrogate';
      // 单人未完全破防时，用临时脚本但保持 suspectIdx 不变：利用 breakScript 逻辑扩展
      // 在 advanceScript 的 breakScript 分支中 nextUnbroken 会找到当前嫌疑人（因为还没进 brokenSuspects），自动留在当前嫌疑人！
      startScript(r, buildBreakScript(sus, lineIdx), 'breakScript');
      return { ok: true, correct: true, suspectBroken: false, allBroken: false };
    }
  }

  // 指证失败：扣理智（先扣街机护盾）
  r.mistakes += 1;
  let msg = '';
  if (r.arcadeCharm > 0) {
    r.arcadeCharm -= 1;
    msg = `【街机护身符生效】这次失误没有扣理智！${line.hint}`;
  } else {
    r.sanity = Math.max(0, r.sanity - 1);
    msg = `指证不成立（理智 -1）！${line.hint}`;
  }
  r.lastFeedback = msg;
  r.lastPresentation = { correct: false, clueId, lineIdx, suspectIdx: r.suspectIdx, text: msg, time: Date.now() };

  if (r.sanity <= 0) {
    triggerBadEnding(r, 'interrogate');
  }
  return { ok: true, correct: false, feedback: msg };
}

function triggerBadEnding(r: SpRun, returnMode: 'interrogate' | 'palace'): void {
  r.returnMode = returnMode;
  r.endingId = 'ending_frame';
  r.mode = 'ending';
  r.endingEvents.push('ending_frame');
  r.lastFeedback = null;
}

export function retryFromBadEnding(r: SpRun): void {
  r.sanity = r.maxSanity;
  r.selectedLineIdx = null;
  r.selectedClueId = null;
  r.lastFeedback = '已恢复全部理智。深呼吸，重新核对证词与证物——这次一定可以！';
  r.mode = r.returnMode || 'interrogate';
}

// ---------------- 记忆宫殿 ----------------
export function setPalaceSlot(r: SpRun, slotIndex: number, cardId: string): boolean {
  if (r.mode !== 'palace') return false;
  const c = getCaseDef(r);
  if (slotIndex < 0 || slotIndex >= c.palaceSlots.length) return false;
  if (!c.palaceCards.some((k) => k.id === cardId)) return false;
  // 若该卡已在其他槽位，交换两者位置（防重复）
  const prevHere = r.palaceAssignments[slotIndex];
  const otherSlot = r.palaceAssignments.findIndex((cid, i) => i !== slotIndex && cid === cardId);
  r.palaceAssignments[slotIndex] = cardId;
  if (otherSlot >= 0) r.palaceAssignments[otherSlot] = prevHere || null;
  r.palaceWrongSlots = r.palaceWrongSlots.filter((i) => i !== slotIndex);
  return true;
}

export function clearPalaceSlot(r: SpRun, slotIndex: number): void {
  if (slotIndex < 0 || slotIndex >= r.palaceAssignments.length) return;
  r.palaceAssignments[slotIndex] = null;
}

export function submitPalace(r: SpRun): { ok: boolean; win: boolean; wrongSlots: number[]; rank?: 'S' | 'A' | 'B' } {
  if (r.mode !== 'palace') return { ok: false, win: false, wrongSlots: [] };
  const c = getCaseDef(r);
  const wrongSlots: number[] = [];
  for (let i = 0; i < c.palaceSlots.length; i++) {
    if (r.palaceAssignments[i] !== c.palaceSlots[i].answerCardId) wrongSlots.push(i);
  }
  r.palaceWrongSlots = wrongSlots;
  if (wrongSlots.length > 0) {
    r.palaceMistakes += 1;
    r.palaceHints = wrongSlots.map((i) => c.palaceFailHints[i] || '这块记忆碎片的位置不对。');
    return { ok: true, win: false, wrongSlots };
  }
  // 全对！评级
  const totalKeyHotspots = c.hotspots.filter((h) => h.isKey).length;
  const foundKeyCount = c.hotspots.filter((h) => h.isKey && r.foundHotspots.includes(h.id)).length;
  const keyPct = totalKeyHotspots > 0 ? foundKeyCount / totalKeyHotspots : 1;
  const totalHotspots = c.hotspots.length;
  const allPct = totalHotspots > 0 ? r.foundHotspots.length / totalHotspots : 1;
  r.clueCollectPct = Math.round(allPct * 100);

  let rank: 'S' | 'A' | 'B' = 'B';
  if (r.mistakes === 0 && r.palaceMistakes === 0 && keyPct >= 1) rank = 'S';
  else if (r.mistakes <= 2 && keyPct >= 1) rank = 'A';
  r.caseRank = rank;
  r.reenactIdx = 0;
  r.mode = 'reenact';
  r.palaceHints = [];
  return { ok: true, win: true, wrongSlots: [], rank };
}

export function advanceReenact(r: SpRun): void {
  if (r.mode !== 'reenact') return;
  const c = getCaseDef(r);
  if (r.reenactIdx < c.reenactSteps.length - 1) {
    r.reenactIdx += 1;
  } else {
    startScript(r, c.outroScript, 'outroScript');
  }
}

// ---------------- 结案与结局 ----------------
export function chooseFinalBranch(r: SpRun, branch: 'dawn' | 'justice' | 'standard'): string {
  if (r.mode !== 'finalChoice' && r.mode !== 'caseEnd') return '';
  const eid = branch === 'dawn' ? 'ending_dawn' : branch === 'justice' ? 'ending_justice' : 'ending_standard';
  r.endingId = eid;
  r.mode = 'ending';
  r.endingEvents.push(eid);
  return eid;
}

export function unlockNextCaseIndex(r: SpRun): number {
  return Math.min(SP_CASES.length, r.caseIndex + 2);
}

// ---------------- 6×6 「液银消消乐」三消街机纯逻辑引擎 ----------------
export const M3_SIZE = 6;
export const M3_TYPES = [
  { id: 0, icon: '💧', name: '液银滴', color: '#38bdf8' },
  { id: 1, icon: '💎', name: '晶石', color: '#a78bfa' },
  { id: 2, icon: '🌹', name: '玫瑰', color: '#f43f5e' },
  { id: 3, icon: '👑', name: '冠冕', color: '#fbbf24' },
  { id: 4, icon: '🕰️', name: '怀表', color: '#34d399' },
];
export const M3_TARGET = 2600;
export const M3_MOVES = 20;

export interface M3State {
  grid: number[]; // -1 表示空格（消除动画前）
  score: number;
  movesLeft: number;
  target: number;
  comboLast: number;
  lastGain: number;
  lastMatched: number[];
  over: boolean;
  rng: number;
}

function m3Rand(s: M3State): number {
  s.rng = (s.rng + 0x6D2B79F5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function m3FindMatches(grid: number[]): number[] {
  const marked = new Set<number>();
  const N = M3_SIZE;
  // 横向
  for (let r = 0; r < N; r++) {
    let start = 0;
    for (let c = 1; c <= N; c++) {
      const cur = c < N ? grid[r * N + c] : -999;
      const prev = grid[r * N + start];
      if (c === N || cur !== prev || cur < 0) {
        const runLen = c - start;
        if (runLen >= 3 && prev >= 0) {
          for (let k = start; k < c; k++) marked.add(r * N + k);
        }
        start = c;
      }
    }
  }
  // 纵向
  for (let c = 0; c < N; c++) {
    let start = 0;
    for (let r = 1; r <= N; r++) {
      const cur = r < N ? grid[r * N + c] : -999;
      const prev = grid[start * N + c];
      if (r === N || cur !== prev || cur < 0) {
        const runLen = r - start;
        if (runLen >= 3 && prev >= 0) {
          for (let k = start; k < r; k++) marked.add(k * N + c);
        }
        start = r;
      }
    }
  }
  return Array.from(marked).sort((a, b) => a - b);
}

export function m3HasValidMove(grid: number[]): boolean {
  const N = M3_SIZE;
  for (let i = 0; i < grid.length; i++) {
    const r = Math.floor(i / N), c = i % N;
    const neighbors = [];
    if (c + 1 < N) neighbors.push(i + 1);
    if (r + 1 < N) neighbors.push(i + N);
    for (const j of neighbors) {
      const copy = [...grid];
      const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      if (m3FindMatches(copy).length > 0) return true;
    }
  }
  return false;
}

function m3Refill(s: M3State): void {
  const N = M3_SIZE;
  // 重力下落
  for (let c = 0; c < N; c++) {
    const stack: number[] = [];
    for (let r = N - 1; r >= 0; r--) {
      const v = s.grid[r * N + c];
      if (v >= 0) stack.push(v);
    }
    for (let r = N - 1; r >= 0; r--) {
      s.grid[r * N + c] = stack.length > 0 ? stack.shift()! : Math.floor(m3Rand(s) * M3_TYPES.length);
    }
  }
}

export function createMatch3(seed = 20261225): M3State {
  const s: M3State = {
    grid: new Array(M3_SIZE * M3_SIZE).fill(0),
    score: 0, movesLeft: M3_MOVES, target: M3_TARGET,
    comboLast: 0, lastGain: 0, lastMatched: [], over: false, rng: seed >>> 0,
  };
  let guard = 0;
  do {
    for (let i = 0; i < s.grid.length; i++) {
      // 避免生成即三连
      let v = Math.floor(m3Rand(s) * M3_TYPES.length);
      let inner = 0;
      while (inner++ < 20) {
        const r = Math.floor(i / M3_SIZE), c = i % M3_SIZE;
        const leftBad = c >= 2 && s.grid[i - 1] === v && s.grid[i - 2] === v;
        const upBad = r >= 2 && s.grid[i - M3_SIZE] === v && s.grid[i - 2 * M3_SIZE] === v;
        if (!leftBad && !upBad) break;
        v = (v + 1 + Math.floor(m3Rand(s) * (M3_TYPES.length - 1))) % M3_TYPES.length;
      }
      s.grid[i] = v;
    }
    guard++;
  } while ((m3FindMatches(s.grid).length > 0 || !m3HasValidMove(s.grid)) && guard < 50);
  return s;
}

export function trySwapMatch3(s: M3State, i: number, j: number): { ok: boolean; matched: boolean; gained: number; cascades: number; reason?: string } {
  if (s.over) return { ok: false, matched: false, gained: 0, cascades: 0, reason: '本局已结束，请结算或再来一局' };
  if (i < 0 || j < 0 || i >= s.grid.length || j >= s.grid.length || i === j) {
    return { ok: false, matched: false, gained: 0, cascades: 0, reason: '无效位置' };
  }
  const ri = Math.floor(i / M3_SIZE), ci = i % M3_SIZE;
  const rj = Math.floor(j / M3_SIZE), cj = j % M3_SIZE;
  if (Math.abs(ri - rj) + Math.abs(ci - cj) !== 1) {
    return { ok: false, matched: false, gained: 0, cascades: 0, reason: '只能交换上下左右相邻的两个方块哦' };
  }
  // 尝试交换
  const tmp = s.grid[i]; s.grid[i] = s.grid[j]; s.grid[j] = tmp;
  let matches = m3FindMatches(s.grid);
  if (matches.length === 0) {
    s.grid[j] = s.grid[i]; s.grid[i] = tmp; // 换回
    return { ok: false, matched: false, gained: 0, cascades: 0, reason: '没有形成三连，步数不扣除，再试试别的组合吧！' };
  }

  s.movesLeft -= 1;
  let totalGain = 0;
  let cascades = 0;
  let comboMul = 1;
  while (matches.length > 0 && cascades < 12) {
    cascades++;
    s.comboLast = cascades;
    s.lastMatched = matches;
    const gain = Math.round(matches.length * 50 * comboMul);
    totalGain += gain;
    comboMul = Math.min(4, comboMul + 0.5);
    for (const idx of matches) s.grid[idx] = -1;
    m3Refill(s);
    matches = m3FindMatches(s.grid);
  }
  s.score += totalGain;
  s.lastGain = totalGain;

  // 死局洗牌
  if (!m3HasValidMove(s.grid)) {
    let guard = 0;
    do {
      for (let k = s.grid.length - 1; k > 0; k--) {
        const j2 = Math.floor(m3Rand(s) * (k + 1));
        const t = s.grid[k]; s.grid[k] = s.grid[j2]; s.grid[j2] = t;
      }
      guard++;
    } while ((m3FindMatches(s.grid).length > 0 || !m3HasValidMove(s.grid)) && guard < 60);
  }

  if (s.movesLeft <= 0) s.over = true;
  return { ok: true, matched: true, gained: totalGain, cascades };
}

export function claimMatch3Reward(s: M3State): { ok: boolean; rewardCharm: number; score: number; reason?: string } {
  if (s.score < s.target) {
    return { ok: false, rewardCharm: 0, score: s.score, reason: `得分达到 ${s.target} 分即可领取【街机护身符】奖励（当前 ${s.score} 分，还差 ${s.target - s.score} 分）` };
  }
  return { ok: true, rewardCharm: s.score >= s.target * 2 ? 2 : 1, score: s.score };
}

export function getAllSpCluesCount(): number {
  return Object.keys(SP_CLUES).length;
}
