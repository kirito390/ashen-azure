import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Play, Volume2, VolumeX, HelpCircle, Sparkles, Zap, Trophy, Music, Users,
  Pause, RotateCcw, Home, ChevronRight, Star, Flame, CheckCircle2, Shield, FastForward,
} from 'lucide-react';
import { assetUrl } from '@/game/config';
import {
  SONGS, DIFFS, CHARS, BONDS, STORY_ACTS, LANE_KEYS, LANE_NAMES, LANE_COLORS,
  getSong, loadCSSave, writeCSSave,
  type DiffId, type CSMetaSave, type ScriptLine, type SongRecord,
} from './cantusData';
import {
  createRun, stepRun, laneDown, laneUp, activateFever, drainFx,
  createQte, pressQte, stepQte, qteSummary,
  type CsRun, type QteState,
} from './cantusEngine';
import { renderLiveCanvas, createRenderFx, applyRenderFx, CS_W, CS_H, type RenderFxState } from './cantusRender';
import {
  csUnlockAudio, csSetMuted, csIsMuted, csSetMusicDucked, csPlaySfx,
  createCursor, resetCursor, scheduleMusic, handleAudioFx,
} from './cantusAudio';
import './cantus.css';

type View = 'home' | 'script' | 'live' | 'qte' | 'cutin' | 'result' | 'failed' | 'chapterEnd' | 'finale';

interface CsDebugApi {
  getState: () => unknown;
  startFree: (songId: string, diff: DiffId, opts?: { autoPlay?: boolean; practice?: boolean; bondId?: string }) => void;
  startStoryAct: (actIndex: number, diff?: DiffId, opts?: { autoPlay?: boolean; practice?: boolean }) => void;
  skipScript: () => void;
  nextScript: () => void;
  setManualClock: (flag: boolean) => void;
  step: (dtMs: number) => void;
  stepTo: (targetSongMs: number) => void;
  press: (lane: number) => void;
  noteState: (id: number) => unknown;
  up: (lane: number) => void;
  tap: (lane: number) => void;
  fever: () => void;
  setAuto: (flag: boolean) => void;
  startQte: () => void;
  qtePress: (lane: number) => void;
  qteStep: (dtMs: number) => void;
  finishQteAuto: (winAll: boolean) => void;
  cutinNext: () => void;
  goHome: () => void;
  closeCs: () => void;
}

declare global {
  interface Window {
    __csDebug?: CsDebugApi;
  }
}

function rankColor(rank: string): string {
  switch (rank) {
    case 'SSS': return '#fde047';
    case 'SS': return '#f0abfc';
    case 'S': return '#67e8f9';
    case 'A': return '#86efac';
    case 'B': return '#93c5fd';
    default: return '#cbd5e1';
  }
}

function recKey(songId: string, diff: string) { return `${songId}:${diff}`; }

export const CantusGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<CSMetaSave>(() => loadCSSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const updateSave = useCallback((patch: Partial<CSMetaSave>) => {
    const next: CSMetaSave = { ...saveRef.current, ...patch };
    saveRef.current = next;
    setSave(next);
    writeCSSave(next);
  }, []);

  const [view, setView] = useState<View>('home');
  const viewRef = useRef(view);
  viewRef.current = view;

  const [homeTab, setHomeTab] = useState<'story' | 'free' | 'records'>('story');
  const homeTabRef = useRef(homeTab);
  homeTabRef.current = homeTab;

  const [selSongId, setSelSongId] = useState(save.lastSongId || 'aurora_waltz');
  const selSongRef = useRef(selSongId); selSongRef.current = selSongId;
  const [selDiff, setSelDiff] = useState<DiffId>(save.lastDiff || 'normal');
  const selDiffRef = useRef(selDiff); selDiffRef.current = selDiff;
  const [selBondId, setSelBondId] = useState(save.lastBond || 'bond_master');
  const selBondRef = useRef(selBondId); selBondRef.current = selBondId;
  const [noteSpeed, setNoteSpeed] = useState(save.noteSpeed || 1.4);
  const noteSpeedRef = useRef(noteSpeed); noteSpeedRef.current = noteSpeed;
  const [offsetMs, setOffsetMs] = useState(save.offsetMs || 0);
  const offsetMsRef = useRef(offsetMs); offsetMsRef.current = offsetMs;

  const [autoPlay, setAutoPlay] = useState(false);
  const autoPlayRef = useRef(false); autoPlayRef.current = autoPlay;
  const [practice, setPractice] = useState(false);
  const practiceRef = useRef(practice); practiceRef.current = practice;
  const [unlockActs, setUnlockActs] = useState(false);

  const [muted, setMuted] = useState(() => csIsMuted());
  const [showHelp, setShowHelp] = useState(false);
  const showHelpRef = useRef(false); showHelpRef.current = showHelp;
  const [showPause, setShowPause] = useState(false);
  const showPauseRef = useRef(false); showPauseRef.current = showPause;

  // 剧本
  const [scriptLines, setScriptLines] = useState<ScriptLine[]>([]);
  const [scriptIdx, setScriptIdx] = useState(0);
  const scriptIdxRef = useRef(0); scriptIdxRef.current = scriptIdx;
  const [typedCount, setTypedCount] = useState(0);
  const onScriptDoneRef = useRef<(() => void) | null>(null);
  const scriptFinishingRef = useRef(false);

  // 当前演出上下文
  const runRef = useRef<CsRun | null>(null);
  const endedRunRef = useRef<CsRun | null>(null);
  const isStoryRunRef = useRef(false);
  const activeActIdxRef = useRef(0);
  const storyDiffRef = useRef<DiffId>('normal');
  const storyRunOptsRef = useRef<{ autoPlay: boolean; practice: boolean }>({ autoPlay: false, practice: false });
  const [lastIsNewBest, setLastIsNewBest] = useState(false);
  const [, setHudTick] = useState(0);
  const hudTickRef = useRef(0);
  const forceHud = useCallback(() => { hudTickRef.current += 1; setHudTick(hudTickRef.current); }, []);

  // QTE
  const qteRef = useRef<QteState | null>(null);
  const qteDoneRef = useRef(false);
  const [qteOutcome, setQteOutcome] = useState<{ hits: number; total: number; tier: 'perfect' | 'good' | 'close' } | null>(null);
  const qteOutcomeRef = useRef(qteOutcome); qteOutcomeRef.current = qteOutcome;
  const [qteLastMsg, setQteLastMsg] = useState('');
  const [chapterClearInfo, setChapterClearInfo] = useState<{ actIndex: number; rank: string; tier: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderFxRef = useRef<RenderFxState>(createRenderFx());
  const cursorRef = useRef(createCursor());
  const manualClockRef = useRef(false);

  const toggleMute = useCallback(() => {
    csUnlockAudio();
    const m = !muted;
    csSetMuted(m);
    setMuted(m);
  }, [muted]);

  // 打开/挂载时解锁音频与预加载图片
  useEffect(() => {
    const unlock = () => csUnlockAudio();
    window.addEventListener('pointerdown', unlock);
    const imgs: string[] = [];
    SONGS.forEach((s) => imgs.push(s.stageBg));
    imgs.push('art/cs_key.jpg', 'art/cs_cut_elaina.jpg', 'art/cs_cut_madoka.jpg');
    Object.values(CHARS).forEach((c) => imgs.push(c.portrait));
    const loaded = imgs.map((src) => { const im = new Image(); im.src = assetUrl(src); return im; });
    void loaded;
    return () => {
      window.removeEventListener('pointerdown', unlock);
      csSetMusicDucked(false);
    };
  }, []);

  // 打字机
  const curScriptLine = view === 'script' ? scriptLines[scriptIdx] : undefined;
  useEffect(() => {
    if (view !== 'script' || !curScriptLine) return;
    setTypedCount(0);
    const full = curScriptLine.text;
    let n = 0;
    const iv = window.setInterval(() => {
      n += 2;
      if (n >= full.length) { setTypedCount(full.length); window.clearInterval(iv); }
      else setTypedCount(n);
    }, 22);
    return () => window.clearInterval(iv);
  }, [view, scriptIdx, curScriptLine]);

  const finishScript = useCallback(() => {
    if (viewRef.current !== 'script' || scriptFinishingRef.current) return;
    scriptFinishingRef.current = true;
    const cb = onScriptDoneRef.current;
    onScriptDoneRef.current = null;
    csPlaySfx('click');
    if (cb) cb();
    scriptFinishingRef.current = false;
  }, []);

  const nextScriptLine = useCallback(() => {
    if (viewRef.current !== 'script') return;
    const line = scriptLines[scriptIdxRef.current];
    if (!line) { finishScript(); return; }
    if (typedCount < line.text.length) { setTypedCount(line.text.length); return; }
    if (scriptIdxRef.current < scriptLines.length - 1) {
      scriptIdxRef.current = scriptIdxRef.current + 1;
      setScriptIdx(scriptIdxRef.current);
      csPlaySfx('click');
    } else {
      finishScript();
    }
  }, [scriptLines, typedCount, finishScript]);

  const startScript = useCallback((lines: ScriptLine[], onDone: () => void) => {
    onScriptDoneRef.current = onDone;
    scriptFinishingRef.current = false;
    setScriptLines(lines);
    scriptIdxRef.current = 0;
    setScriptIdx(0);
    setTypedCount(0);
    setView('script');
    viewRef.current = 'script';
    csPlaySfx('click');
  }, []);

  const recordResultToSave = useCallback((r: CsRun) => {
    const res = r.result;
    if (!res) return false;
    if (r.opts.mode === 'free' || isStoryRunRef.current) {
      const key = recKey(r.opts.songId, r.opts.diff);
      const prev = saveRef.current.records[key];
      const rankScore: Record<string, number> = { SSS: 7, SS: 6, S: 5, A: 4, B: 3, C: 2 };
      const better = res.cleared && (!prev || res.score > prev.bestScore);
      const prevBetter = prev && (rankScore[prev.bestRank] || 0) > (rankScore[res.rank] || 0);
      const newRank = better && !prevBetter ? res.rank : (prev ? (rankScore[prev.bestRank] >= rankScore[res.rank] ? prev.bestRank : res.rank) : res.rank);
      const merged: SongRecord = {
        bestScore: Math.max(prev?.bestScore || 0, res.score),
        bestRank: newRank,
        maxCombo: Math.max(prev?.maxCombo || 0, res.maxCombo),
        bestAcc: Math.max(prev?.bestAcc || 0, res.accuracy),
        fullCombo: !!(prev?.fullCombo || res.fullCombo),
        allPerfect: !!(prev?.allPerfect || res.allPerfect),
        clears: (prev?.clears || 0) + (res.cleared ? 1 : 0),
      };
      const records = { ...saveRef.current.records };
      if (res.cleared || !prev) records[key] = merged;
      updateSave({ records });
      return better;
    }
    return false;
  }, [updateSave]);

  const checkRunEnd = useCallback(() => {
    const r = runRef.current;
    if (!r || r.status === 'playing') return;
    if (endedRunRef.current === r) return;
    endedRunRef.current = r;
    csSetMusicDucked(true);
    for (let l = 0; l < 4; l++) laneUp(r, l);
    if (r.status === 'failed') {
      setView('failed');
      viewRef.current = 'failed';
    } else {
      const nb = recordResultToSave(r);
      setLastIsNewBest(nb);
      setView('result');
      viewRef.current = 'result';
    }
    forceHud();
  }, [forceHud, recordResultToSave]);

  const processLiveFx = useCallback((r: CsRun) => {
    const evs = drainFx(r);
    if (evs.length > 0) {
      applyRenderFx(renderFxRef.current, evs, r);
      handleAudioFx(evs);
    }
  }, []);

  const beginLive = useCallback((opts: Parameters<typeof createRun>[0], isStory: boolean, actIndex = 0, storyDiff: DiffId = opts.diff) => {
    csUnlockAudio();
    csSetMusicDucked(false);
    const r = createRun({
      songId: opts.songId,
      diff: opts.diff,
      bondId: opts.bondId || selBondRef.current,
      mode: opts.mode,
      actIndex: opts.actIndex,
      bossHp: opts.bossHp,
      noteSpeed: noteSpeedRef.current,
      offsetMs: offsetMsRef.current,
      autoPlay: opts.autoPlay ?? autoPlayRef.current,
      practice: opts.practice ?? practiceRef.current,
      seed: Date.now() % 100000,
    });
    runRef.current = r;
    endedRunRef.current = null;
    isStoryRunRef.current = isStory;
    activeActIdxRef.current = actIndex;
    storyDiffRef.current = storyDiff;
    storyRunOptsRef.current = { autoPlay: r.opts.autoPlay || false, practice: r.opts.practice || false };
    renderFxRef.current = createRenderFx();
    resetCursor(cursorRef.current, r.score, r.timeMs);
    setAutoPlay(r.opts.autoPlay || false);
    setPractice(r.opts.practice || false);
    setShowPause(false);
    showPauseRef.current = false;
    setView('live');
    viewRef.current = 'live';
    forceHud();
  }, [forceHud]);

  const startFreeUi = useCallback((songId: string, diff: DiffId, override?: { autoPlay?: boolean; practice?: boolean; bondId?: string }) => {
    setSelSongId(songId); selSongRef.current = songId;
    setSelDiff(diff); selDiffRef.current = diff;
    updateSave({ lastSongId: songId, lastDiff: diff });
    beginLive({ songId, diff, mode: 'free', autoPlay: override?.autoPlay ?? autoPlayRef.current, practice: override?.practice ?? practiceRef.current, bondId: override?.bondId || selBondRef.current }, false);
  }, [beginLive, updateSave]);

  const startStoryActUi = useCallback((actIndex: number, diffOverride?: DiffId, override?: { autoPlay?: boolean; practice?: boolean }) => {
    const act = STORY_ACTS[actIndex];
    if (!act) return;
    const diff = diffOverride || selDiffRef.current;
    setSelDiff(diff); selDiffRef.current = diff;
    activeActIdxRef.current = actIndex;
    storyDiffRef.current = diff;
    const bondId = selBondRef.current;
    beginLive({
      songId: act.songId, diff, mode: 'story', actIndex,
      bossHp: act.bossHp, bondId,
      autoPlay: override?.autoPlay ?? autoPlayRef.current,
      practice: override?.practice ?? practiceRef.current,
    }, true, actIndex, diff);
  }, [beginLive]);

  const startStoryFromScript = useCallback((actIndex: number, diff?: DiffId, override?: { autoPlay?: boolean; practice?: boolean }) => {
    const act = STORY_ACTS[actIndex];
    if (!act) return;
    activeActIdxRef.current = actIndex;
    storyDiffRef.current = diff || selDiffRef.current;
    const d = storyDiffRef.current;
    storyRunOptsRef.current = {
      autoPlay: override?.autoPlay ?? autoPlayRef.current,
      practice: override?.practice ?? practiceRef.current,
    };
    activeActIdxRef.current = actIndex;
    // 在进入剧情前记住本次演出覆盖参数，确保 intro 后 startStoryActUi 使用一致参数
    const runOptsSaved = { ...storyRunOptsRef.current };
    startScript(act.intro, () => {
      startStoryActUi(actIndex, d, runOptsSaved);
    });
    // 修正 'page' 播放副作用（startScript 内已处理）
  }, [startScript, startStoryActUi]);

  // QTE 完成处理
  const finishQteIfDone = useCallback(() => {
    const q = qteRef.current;
    if (!q || q.status !== 'done' || qteDoneRef.current) return;
    qteDoneRef.current = true;
    const summary = qteSummary(q);
    setQteOutcome(summary);
    qteOutcomeRef.current = summary;
    const s = saveRef.current;
    updateSave({
      bestQteHits: Math.max(s.bestQteHits, summary.hits),
      perfectQteWins: s.perfectQteWins + (summary.tier === 'perfect' ? 1 : 0),
    });
    setView('cutin');
    viewRef.current = 'cutin';
    csSetMusicDucked(true);
    csPlaySfx('win');
    forceHud();
  }, [forceHud, updateSave]);

  const startQte = useCallback(() => {
    csUnlockAudio();
    qteRef.current = createQte(Date.now() % 99991, 14);
    qteDoneRef.current = false;
    setQteLastMsg('拼刀开始！盯紧发光轨道，按下对应按键！');
    setView('qte');
    viewRef.current = 'qte';
    csSetMusicDucked(false);
    csPlaySfx('fever');
    forceHud();
  }, [forceHud]);

  const doQtePress = useCallback((lane: number) => {
    const q = qteRef.current;
    if (!q || viewRef.current !== 'qte' || q.status !== 'running') return;
    const ok = pressQte(q, lane);
    csPlaySfx(ok ? 'qteHit' : 'qteMiss');
    setQteLastMsg(ok ? `破！第 ${q.idx} 拍拼刀成功！` : `被震开！第 ${q.idx} 拍失准（目标为 ${LANE_KEYS[q.seq[q.idx - 1]]}）`);
    if ((q.status as string) === 'done') finishQteIfDone();
    forceHud();
  }, [finishQteIfDone, forceHud]);

  const doQteStep = useCallback((dtMs: number) => {
    const q = qteRef.current;
    if (!q || q.status !== 'running') return;
    const before = q.idx;
    stepQte(q, dtMs);
    if (q.idx > before) {
      csPlaySfx('qteMiss');
      setQteLastMsg(`慢了一拍！第 ${before + 1} 拍超时`);
    }
    if ((q.status as string) === 'done') finishQteIfDone();
    forceHud();
  }, [finishQteIfDone, forceHud]);

  const cutinNext = useCallback(() => {
    const actIdx = activeActIdxRef.current;
    const act = STORY_ACTS[actIdx];
    if (!act) { setView('home'); viewRef.current = 'home'; return; }
    const isPerfect = qteOutcomeRef.current?.tier === 'perfect';
    const lines = isPerfect ? [...act.afterWin, ...act.perfectWinExtra] : [...act.afterWin];
    // 记录战役通关与解锁
    const s = saveRef.current;
    const clearedActs = s.clearedActs.includes(actIdx) ? s.clearedActs : [...s.clearedActs, actIdx];
    const unlockedActs = Math.max(s.unlockedActs, Math.min(3, actIdx + 2));
    const storyEndingSeen = s.storyEndingSeen.includes(act.id) ? s.storyEndingSeen : [...s.storyEndingSeen, act.id];
    updateSave({ clearedActs, unlockedActs, storyEndingSeen });
    const rank = runRef.current?.result?.rank || 'A';
    startScript(lines, () => {
      csSetMusicDucked(false);
      if (actIdx < 2) {
        setChapterClearInfo({ actIndex: actIdx, rank, tier: isPerfect ? 'perfect' : (qteOutcomeRef.current?.tier || 'good') });
        setView('chapterEnd');
        viewRef.current = 'chapterEnd';
      } else {
        const sNow = saveRef.current;
        const allApCount = Object.values(sNow.records).filter((x) => x.allPerfect).length;
        const bonusEnding = isPerfect || allApCount >= 3 ? 'finale_legend' : 'finale_dawn';
        if (!sNow.storyEndingSeen.includes(bonusEnding)) {
          updateSave({ storyEndingSeen: [...saveRef.current.storyEndingSeen, bonusEnding] });
        }
        setView('finale');
        viewRef.current = 'finale';
        csPlaySfx('win');
      }
    });
  }, [startScript, updateSave]);

  // 返回大厅统一入口
  const goHome = useCallback(() => {
    csSetMusicDucked(false);
    if (runRef.current) {
      for (let l = 0; l < 4; l++) { runRef.current.opts.autoPlay = true; laneUp(runRef.current, l); }
      runRef.current.status = 'result';
    }
    endedRunRef.current = runRef.current;
    runRef.current = null;
    onScriptDoneRef.current = null;
    setShowPause(false);
    showPauseRef.current = false;
    setView('home');
    viewRef.current = 'home';
    forceHud();
  }, [forceHud]);

  // Live rAF 主循环
  useEffect(() => {
    if (view !== 'live') return;
    let raf = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    csSetMusicDucked(false);
    const r = runRef.current;
    if (r) resetCursor(cursorRef.current, r.score, r.timeMs);

    const loop = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastNow));
      lastNow = now;
      const run = runRef.current;
      if (run) {
        if (!manualClockRef.current && !showPauseRef.current && run.status === 'playing') {
          stepRun(run, dt);
          scheduleMusic(run.score, cursorRef.current, run.timeMs, getSong(run.opts.songId).style);
          processLiveFx(run);
        }
        const cv = canvasRef.current;
        if (cv) {
          const ctx = cv.getContext('2d');
          if (ctx) renderLiveCanvas(ctx, run, renderFxRef.current, showPauseRef.current ? 0 : dt / 1000, now);
        }
        if (now - lastHud > 45) {
          lastHud = now;
          forceHud();
        }
        checkRunEnd();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); };
  }, [view, checkRunEnd, forceHud, processLiveFx]);

  // QTE rAF 主循环
  useEffect(() => {
    if (view !== 'qte') return;
    let raf = 0;
    let lastNow = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(120, Math.max(0, now - lastNow));
      lastNow = now;
      if (!manualClockRef.current) doQteStep(dt);
      else forceHud();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [view, doQteStep, forceHud]);

  // 键盘与失焦处理
  useEffect(() => {
    const keyToLane = (code: string): number => {
      if (code === 'KeyD' || code === 'd' || code === 'D') return 0;
      if (code === 'KeyF' || code === 'f' || code === 'F') return 1;
      if (code === 'KeyJ' || code === 'j' || code === 'J') return 2;
      if (code === 'KeyK' || code === 'k' || code === 'K') return 3;
      return -1;
    };
    const doLaneDown = (lane: number) => {
      const r = runRef.current;
      if (!r || r.status !== 'playing') return;
      laneDown(r, lane);
      processLiveFx(r);
      forceHud();
    };
    const doLaneUp = (lane: number) => {
      const r = runRef.current;
      if (!r) return;
      laneUp(r, lane);
      processLiveFx(r);
      forceHud();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const v = viewRef.current;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (showHelpRef.current) { setShowHelp(false); return; }
        if (v === 'live') {
          const np = !showPauseRef.current;
          showPauseRef.current = np;
          setShowPause(np);
          csSetMusicDucked(np);
          if (np && runRef.current) for (let l = 0; l < 4; l++) laneUp(runRef.current, l);
          forceHud();
        } else if (v === 'script') {
          finishScript();
        } else if (v === 'home') {
          onClose();
        } else if (v === 'qte') {
          setView('result'); viewRef.current = 'result';
        } else {
          goHome();
        }
        return;
      }
      const lane = keyToLane(e.code || e.key);
      if (v === 'live') {
        if (lane >= 0) {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat && !showPauseRef.current) doLaneDown(lane);
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          e.stopPropagation();
          if (!e.repeat && !showPauseRef.current && runRef.current) {
            if (activateFever(runRef.current)) processLiveFx(runRef.current);
            forceHud();
          }
        }
      } else if (v === 'qte' && lane >= 0) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) doQtePress(lane);
      } else if (v === 'script' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) nextScriptLine();
      }
    };

    const onKeyUpSafe = (e: KeyboardEvent) => {
      const lane = keyToLane(e.code || e.key);
      if (lane >= 0 && runRef.current) {
        laneUp(runRef.current, lane);
        processLiveFx(runRef.current);
        forceHud();
      }
    };

    const onBlur = () => {
      const r = runRef.current;
      if (r) for (let l = 0; l < 4; l++) laneUp(r, l);
      forceHud();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUpSafe, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUpSafe, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [doQtePress, finishScript, forceHud, goHome, nextScriptLine, onClose, processLiveFx]);

  // 调试接口
  useEffect(() => {
    const api: CsDebugApi = {
      getState: () => {
        const r = runRef.current;
        const q = qteRef.current;
        const nextNote = r ? r.notes.find((n) => n.state === 'pending') || null : null;
        return JSON.parse(JSON.stringify({
          view: viewRef.current, homeTab: homeTabRef.current, paused: showPauseRef.current, showHelp: showHelpRef.current, muted,
          save: saveRef.current, autoPlay: autoPlayRef.current, practice: practiceRef.current, noteSpeed: noteSpeedRef.current, offsetMs: offsetMsRef.current,
          script: viewRef.current === 'script' ? { idx: scriptIdxRef.current, len: scriptLines.length, speaker: scriptLines[scriptIdxRef.current]?.speaker || null, text: scriptLines[scriptIdxRef.current]?.text || '' } : null,
          run: r ? {
            status: r.status, timeMs: r.timeMs, durationMs: r.durationMs, score: r.scoreVal, combo: r.combo, maxCombo: r.maxCombo,
            counts: r.counts, hp: r.hp, maxHp: r.maxHp, resonance: r.resonance, feverLeftMs: r.feverLeftMs,
            bossHp: r.bossHp, bossMaxHp: r.bossMaxHp, bossBroken: r.bossBroken, parries: r.parries,
            totalNotes: r.totalHeads, autoPlay: r.opts.autoPlay, mode: r.opts.mode, songId: r.opts.songId, diff: r.opts.diff,
            offsetMs: r.opts.offsetMs || 0, laneHeld: r.laneHeld,
            nextNote: nextNote ? { id: nextNote.id, tMs: nextNote.tMs, endMs: nextNote.endMs, lane: nextNote.lane, kind: nextNote.kind } : null,
            result: r.result,
          } : null,
          qte: q ? { status: q.status, idx: q.idx, total: q.seq.length, targetLane: q.seq[q.idx] ?? -1, hits: q.hits, stepTimeMs: q.stepTimeMs, stepLimitMs: q.stepLimitMs } : null,
          qteOutcome: qteOutcomeRef.current,
          chapterClearInfo,
        }));
      },
      startFree: (songId, diff, opts) => startFreeUi(songId, diff, opts),
      startStoryAct: (actIndex, diff, opts) => {
        const act = STORY_ACTS[actIndex];
        if (!act) return;
        activeActIdxRef.current = actIndex;
        storyDiffRef.current = diff || selDiffRef.current;
        storyRunOptsRef.current = { autoPlay: opts?.autoPlay ?? false, practice: opts?.practice ?? true };
        startStoryActUi(actIndex, storyDiffRef.current, storyRunOptsRef.current);
      },
      skipScript: () => finishScript(),
      nextScript: () => nextScriptLine(),
      setManualClock: (flag) => { manualClockRef.current = flag; },
      step: (dtMs) => {
        const r = runRef.current;
        if (r && r.status === 'playing' && viewRef.current === 'live') {
          stepRun(r, dtMs);
          processLiveFx(r);
          checkRunEnd();
          forceHud();
        }
      },
      stepTo: (targetSongMs) => {
        const r = runRef.current;
        if (r && viewRef.current === 'live') {
          let guard = 0;
          while (r.status === 'playing' && r.timeMs < targetSongMs - 0.01 && guard++ < 60000) {
            stepRun(r, Math.min(20, targetSongMs - r.timeMs));
            processLiveFx(r);
          }
          checkRunEnd();
          forceHud();
        }
      },
      noteState: (id) => {
        const r = runRef.current;
        if (!r || id < 0 || id >= r.notes.length) return null;
        const n = r.notes[id];
        return { id: n.id, state: n.state, judgment: n.judgment, kind: n.kind, tMs: n.tMs, endMs: n.endMs, lane: n.lane };
      },
      press: (lane) => {
        const r = runRef.current;
        if (r && r.status === 'playing') { laneDown(r, lane); processLiveFx(r); forceHud(); }
      },
      up: (lane) => {
        const r = runRef.current;
        if (r) { laneUp(r, lane); processLiveFx(r); forceHud(); }
      },
      tap: (lane) => {
        const r = runRef.current;
        if (r && r.status === 'playing') { laneDown(r, lane); laneUp(r, lane); processLiveFx(r); forceHud(); }
      },
      fever: () => {
        const r = runRef.current;
        if (r && activateFever(r)) processLiveFx(r);
        forceHud();
      },
      setAuto: (flag) => {
        const r = runRef.current;
        if (r) r.opts.autoPlay = flag;
        setAutoPlay(flag); autoPlayRef.current = flag;
        forceHud();
      },
      startQte: () => startQte(),
      qtePress: (lane) => doQtePress(lane),
      qteStep: (dtMs) => doQteStep(dtMs),
      finishQteAuto: (winAll) => {
        const q = qteRef.current;
        if (!q) return;
        let guard = 0;
        while (q.status === 'running' && guard++ < 200) {
          pressQte(q, winAll ? q.seq[q.idx] : (q.seq[q.idx] + 1) % 4);
        }
        finishQteIfDone();
      },
      cutinNext: () => cutinNext(),
      goHome: () => goHome(),
      closeCs: () => onClose(),
    };
    window.__csDebug = api;
    return () => { if (window.__csDebug === api) delete window.__csDebug; };
  }, [
    startFreeUi, startStoryActUi, finishScript, nextScriptLine, processLiveFx, checkRunEnd, forceHud,
    doQtePress, doQteStep, startQte, finishQteIfDone, cutinNext, goHome, onClose, scriptLines, chapterClearInfo, muted,
  ]);

  // ---------------- 渲染辅助 ----------------
  const curRun = runRef.current;
  const curSong = curRun ? getSong(curRun.opts.songId) : getSong(selSongId);
  const selectedBond = BONDS.find((b) => b.id === selBondId) || BONDS[0];
  const curAct = STORY_ACTS[activeActIdxRef.current];

  const avatarCircle = (charId: string, size = 30) => {
    const ch = CHARS[charId] || CHARS.elaina;
    return (
      <span style={{
        width: size, height: size, borderRadius: '50%', overflow: 'hidden', display: 'inline-flex',
        background: `radial-gradient(circle at 50% 35%, ${ch.color}55, #1e1b4b)`, border: `1.5px solid ${ch.color}`, flexShrink: 0,
      }}>
        <img src={assetUrl(ch.avatar)} alt={ch.name} style={{ width: '100%', height: ch.portrait === ch.avatar ? '170%' : '100%', objectFit: 'cover', objectPosition: ch.portrait === ch.avatar ? 'center top' : 'center 22%' }} />
      </span>
    );
  };

  const toggleAutoLive = () => {
    const r = runRef.current;
    if (!r) return;
    r.opts.autoPlay = !r.opts.autoPlay;
    setAutoPlay(r.opts.autoPlay);
    autoPlayRef.current = r.opts.autoPlay;
    csPlaySfx('click');
    forceHud();
  };

  const togglePracticeLive = () => {
    const r = runRef.current;
    if (!r) return;
    r.opts.practice = !r.opts.practice;
    setPractice(r.opts.practice);
    practiceRef.current = r.opts.practice;
    csPlaySfx('click');
    forceHud();
  };

  const renderScriptStage = () => {
    const line = curScriptLine || { speaker: 'narrator', text: '' };
    const ch = CHARS[line.speaker];
    const speakerName = line.customName || (line.speaker === 'narrator' ? '万界纪事' : ch ? ch.name : '？？？');
    const speakerColor = line.speaker === 'boss' ? '#fb7185' : ch ? ch.color : '#cbd5e1';
    const bg = line.bg || curSong.stageBg;
    // 同屏两位主角陪衬：当前说话者为焦，另一人为暗
    const secondChar = ch ? (ch.id === 'elaina' ? 'frieren' : 'elaina') : (curAct ? (curSong.coverChar) : 'elaina');
    const done = typedCount >= line.text.length;
    const shown = done ? line.text : line.text.slice(0, typedCount);

    return (
      <div data-testid="cs-script-stage">
        <div className="cs-stage" style={{ backgroundImage: `url(${assetUrl(bg)})` }}>
          <div className="cs-stage-shade" />
          <div className="cs-portraits">
            {line.speaker !== 'boss' && ch ? (
              <>
                <img src={assetUrl(ch.portrait)} alt={ch.name} className="cs-portrait active" />
                <img src={assetUrl(CHARS[secondChar].portrait)} alt="" className="cs-portrait" />
              </>
            ) : line.speaker === 'boss' ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 70, textAlign: 'center' }}>
                <div style={{
                  width: 210, height: 210, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 104, background: 'radial-gradient(circle, rgba(244,63,94,0.38), rgba(15,10,30,0.92) 70%)',
                  border: '3px solid rgba(251,113,133,0.7)', boxShadow: '0 0 80px rgba(244,63,94,0.55)',
                }}>{curAct?.bossIcon || '👑'}</div>
                <div style={{ marginTop: 14, fontSize: 20, fontWeight: 900, color: '#fda4af', letterSpacing: 2 }}>{curAct?.bossTitle || '寂静魔王'}</div>
              </div>
            ) : (
              <>
                <img src={assetUrl(CHARS[secondChar].portrait)} alt="" className="cs-portrait active" />
                <img src={assetUrl(CHARS.frieren.portrait)} alt="" className="cs-portrait" />
              </>
            )}
          </div>
          <div className="cs-dialog" data-testid="cs-script-box" onClick={nextScriptLine}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="cs-speaker-tag" style={{ color: speakerColor, borderColor: speakerColor }}>{speakerName}</span>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>{scriptIdx + 1} / {scriptLines.length}（点击对话框、空格或 Enter 继续 · Esc 跳过本段）</span>
            </div>
            <p style={{ fontSize: 17.5, lineHeight: 1.85, color: '#f8fafc', minHeight: 66, margin: '4px 0 14px' }} data-testid="cs-script-text">{shown}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="cs-btn ghost" onClick={(e) => { e.stopPropagation(); finishScript(); }} data-testid="cs-script-skip"><FastForward size={14} /> 跳过本段</button>
              <button className="cs-btn pink" onClick={(e) => { e.stopPropagation(); nextScriptLine(); }} data-testid="cs-script-next">{done && scriptIdx === scriptLines.length - 1 ? '演出开始 ▶' : '继续 ▶'}</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderLiveView = () => {
    const r = curRun;
    if (!r) return null;
    const bond = BONDS.find((b) => b.id === r.opts.bondId) || BONDS[0];
    const cA = CHARS[bond.chars[0]];
    const cB = CHARS[bond.chars[1]];
    const hpPct = Math.max(0, Math.min(100, (r.hp / r.maxHp) * 100));
    const feverOn = r.feverLeftMs > 0;
    const bossPct = r.bossMaxHp > 0 ? Math.max(0, Math.min(100, (r.bossHp / r.bossMaxHp) * 100)) : 0;

    return (
      <div className="cs-live-shell" style={{ backgroundImage: `linear-gradient(rgba(7,8,22,0.68), rgba(7,8,22,0.82)), url(${assetUrl(curSong.stageBg)})` }} data-testid="cs-live-view">
        <div className="cs-live-hud">
          <div style={{ flex: '1 1 230px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 900, fontSize: 15, color: curSong.accent }}>{curSong.title}</span>
              <span className="cs-pill" style={{ fontSize: 11 }}>{DIFFS.find((d) => d.id === r.opts.diff)?.name} · {r.opts.bondId ? bond.name.split('（')[0] : ''}</span>
            </div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }} data-testid="cs-section-label">{r.sectionLabel || '演出准备'}</div>
          </div>

          <div style={{ flex: '1 1 210px', minWidth: 190 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              <span style={{ color: hpPct > 35 ? '#86efac' : '#fb7185' }}>魔力共鸣 HP</span>
              <span data-testid="cs-hp-text">{Math.round(r.hp)} / {r.maxHp}</span>
            </div>
            <div className="cs-bar-track"><div className="cs-bar-fill" data-testid="cs-hp-bar" style={{ width: `${hpPct}%`, background: hpPct > 35 ? 'linear-gradient(90deg,#34d399,#a3e635)' : '#f43f5e' }} /></div>
            {r.opts.mode === 'story' && (
              <div style={{ marginTop: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 3, color: '#fda4af' }}>
                  <span>{curAct?.bossIcon} {curAct?.bossName}</span>
                  <span data-testid="cs-boss-hp-text">{r.bossBroken ? '已破盾' : `${Math.round(r.bossHp)}`}</span>
                </div>
                <div className="cs-bar-track"><div className="cs-bar-fill" data-testid="cs-boss-bar" style={{ width: `${bossPct}%`, background: 'linear-gradient(90deg,#e11d48,#f59e0b)' }} /></div>
              </div>
            )}
          </div>

          <div style={{ flex: '1 1 190px', minWidth: 175 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginBottom: 4, color: '#fde047' }}>
              <span>{feverOn ? '领域展开中！' : '咏唱共鸣槽'}</span>
              <span>{feverOn ? `${(r.feverLeftMs / 1000).toFixed(1)}s` : `${Math.floor(r.resonance)}%`}</span>
            </div>
            <div className="cs-bar-track"><div className="cs-bar-fill" data-testid="cs-reso-bar" style={{ width: `${feverOn ? (r.feverLeftMs / 16000) * 100 : r.resonance}%`, background: 'linear-gradient(90deg,#f59e0b,#fde047,#e879f9)' }} /></div>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 5 }}>
              PERFECT <b style={{ color: '#fde047' }} data-testid="cs-count-perfect">{r.counts.perfect}</b> · GREAT <b style={{ color: '#67e8f9' }}>{r.counts.great}</b> · GOOD {r.counts.good} · MISS <b style={{ color: '#fb7185' }} data-testid="cs-count-miss">{r.counts.miss}</b>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className={`cs-btn ${feverOn || r.resonance >= 100 ? 'gold' : 'ghost'}`} onClick={() => { if (activateFever(r)) processLiveFx(r); forceHud(); }} disabled={!feverOn && r.resonance < 100} data-testid="cs-fever-btn" data-ready={r.resonance >= 100 && !feverOn ? '1' : '0'} title="快捷键 Space">
              <Flame size={15} /> {feverOn ? '领域展开中' : '领域展开'}
            </button>
            <button className={`cs-btn ${r.opts.autoPlay ? 'cyan' : ''}`} onClick={toggleAutoLive} data-testid="cs-live-auto-toggle" data-active={r.opts.autoPlay ? '1' : '0'}>AUTO</button>
            {r.opts.mode === 'story' && (
              <button className={`cs-btn ${r.opts.practice ? 'cyan' : 'ghost'}`} onClick={togglePracticeLive} data-testid="cs-live-practice-toggle" data-active={r.opts.practice ? '1' : '0'} title="开启后 HP 不会归零，可安心听完">练习</button>
            )}
            <button className="cs-btn" onClick={() => { const np = !showPause; showPauseRef.current = np; setShowPause(np); csSetMusicDucked(np); forceHud(); }} data-testid="cs-pause-btn"><Pause size={14} /></button>
            <button className="cs-btn ghost" onClick={goHome} data-testid="cs-live-exit"><Home size={14} /></button>
          </div>
        </div>

        <div className="cs-stage-row">
          <div className="cs-side-actor">
            <div className="cs-pill" style={{ marginBottom: 8, borderColor: cA.color, color: cA.color }}>{cA.name} · 领唱</div>
            <img src={assetUrl(cA.portrait)} alt={cA.name} />
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4, textAlign: 'center', maxWidth: 210 }}>{cA.voiceRole}</div>
          </div>

          <div>
            <div className="cs-canvas-box">
              <canvas ref={canvasRef} width={CS_W} height={CS_H} data-testid="cs-canvas" />
            </div>
            <div className="cs-touch-lanes" style={{ marginTop: 10 }} data-testid="cs-touch-lanes">
              {[0, 1, 2, 3].map((l) => (
                <button
                  key={l}
                  className="cs-lane-btn"
                  style={{ background: r.laneHeld[l] ? LANE_COLORS[l] : `${LANE_COLORS[l]}22`, color: r.laneHeld[l] ? '#0b1020' : '#f8fafc', borderColor: LANE_COLORS[l] }}
                  onPointerDown={(e) => { e.preventDefault(); if (!showPauseRef.current) { laneDown(r, l); processLiveFx(r); forceHud(); } try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ } }}
                  onPointerUp={(e) => { e.preventDefault(); laneUp(r, l); forceHud(); }}
                  onPointerCancel={() => { laneUp(r, l); forceHud(); }}
                  data-testid={`cs-lane-btn-${l}`}
                >
                  {LANE_KEYS[l]} <small>{LANE_NAMES[l]}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="cs-side-actor">
            <div className="cs-pill" style={{ marginBottom: 8, borderColor: cB.color, color: cB.color }}>{cB.name} · 协奏</div>
            <img src={assetUrl(cB.portrait)} alt={cB.name} />
            {r.opts.mode === 'story' ? (
              <div className="cs-panel" style={{ marginTop: 10, padding: 12, fontSize: 12, lineHeight: 1.65, maxWidth: 230 }}>
                <div style={{ fontWeight: 800, color: '#fda4af', marginBottom: 4 }}>⚔️ Boss 特技：{curAct?.gimmick}</div>
                <div style={{ color: '#cbd5e1' }}>暗紫「咒」球到达判定线时按对应轨道即可破咒反击！金色「破」星弹命中可重创魔王。累计反击：<b style={{ color: '#e879f9' }} data-testid="cs-parry-count">{r.parries}</b></div>
              </div>
            ) : (
              <div className="cs-panel" style={{ marginTop: 10, padding: 12, fontSize: 12, lineHeight: 1.7, maxWidth: 230 }}>
                <div style={{ fontWeight: 800, color: '#fde047', marginBottom: 4 }}>✦ 羁绊被动：{bond.name.split('（')[0]}</div>
                <div style={{ color: '#cbd5e1' }}>{bond.desc}</div>
              </div>
            )}
          </div>
        </div>

        {showPause && (
          <div className="cs-modal-mask" data-testid="cs-pause-modal">
            <div className="cs-modal" style={{ maxWidth: 520, textAlign: 'center' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 24, color: '#f0abfc' }}>演出暂停 · 换气之间</h3>
              <p style={{ color: '#94a3b8', fontSize: 13.5, marginBottom: 20 }}>按 Esc 或点击下方按钮回到舞台。若觉得音符太快/太慢，可在下方调整下落速度。</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
                {[1.0, 1.4, 1.8, 2.4, 3.0].map((sp) => (
                  <button key={sp} className={`cs-btn ${Math.abs(noteSpeed - sp) < 0.05 ? 'gold' : ''}`} onClick={() => { setNoteSpeed(sp); noteSpeedRef.current = sp; r.opts.noteSpeed = sp; updateSave({ noteSpeed: sp }); }} data-testid={`cs-pause-speed-${sp}`}>{sp}x</button>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button className="cs-btn pink" onClick={() => { setShowPause(false); showPauseRef.current = false; csSetMusicDucked(false); if (r) resetCursor(cursorRef.current, r.score, r.timeMs); forceHud(); }} data-testid="cs-pause-resume">▶ 继续演出</button>
                <button className="cs-btn" onClick={() => { const o = r.opts; beginLive({ ...o }, isStoryRunRef.current, activeActIdxRef.current, storyDiffRef.current); }} data-testid="cs-pause-restart"><RotateCcw size={14} /> 重新开始</button>
                <button className="cs-btn ghost" onClick={goHome} data-testid="cs-pause-home"><Home size={14} /> 退出到选曲大厅</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderQte = () => {
    const q = qteRef.current;
    if (!q) return null;
    const target = q.seq[q.idx] ?? 0;
    const pct = q.status === 'running' ? Math.max(0, (1 - q.stepTimeMs / q.stepLimitMs) * 100) : 0;
    return (
      <div className="cs-qte-wrap" style={{ backgroundImage: `linear-gradient(rgba(8,8,24,0.55), rgba(8,8,24,0.85)), url(${assetUrl(curAct?.intro[0]?.bg || curSong.stageBg)})` }} data-testid="cs-qte-view">
        <div className="cs-qte-card" style={q.shakeUntilMs > q.totalMs ? { animation: 'spShake 0.25s linear', borderColor: '#f43f5e' } : undefined}>
          <div className="cs-eyebrow" style={{ color: '#fde047', fontWeight: 900, letterSpacing: 2, fontSize: 13 }}>⚔️ 终局咏唱 QTE · 咒文节拍拼刀 ⚔️</div>
          <h2 style={{ margin: '8px 0 4px', fontSize: 28, color: '#fff' }}>{curAct ? curAct.ultimateName : '星屑终极咏唱'}</h2>
          <p style={{ color: '#cbd5e1', fontSize: 14, margin: '4px 0' }}>按下高亮提示的轨道键（键盘 <span className="cs-kbd">D</span> <span className="cs-kbd">F</span> <span className="cs-kbd">J</span> <span className="cs-kbd">K</span> 或直接点击按钮）！14 拍连续对波，命中 ≥12 拍触发特级斩杀特写！</p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 24, margin: '12px 0', fontWeight: 800 }}>
            <span data-testid="cs-qte-progress" style={{ color: '#7dd3fc' }}>节拍 {Math.min(q.idx + 1, q.seq.length)} / {q.seq.length}</span>
            <span data-testid="cs-qte-hits" style={{ color: '#fde047' }}>成功 {q.hits}</span>
          </div>

          <div style={{ maxWidth: 480, margin: '0 auto' }} className="cs-bar-track">
            <div className="cs-bar-fill" style={{ width: `${pct}%`, background: pct > 30 ? 'linear-gradient(90deg,#34d399,#fde047)' : '#f43f5e' }} data-testid="cs-qte-timebar" />
          </div>

          <div className="cs-qte-key" style={{ background: LANE_COLORS[target], boxShadow: `0 0 60px ${LANE_COLORS[target]}` }} data-testid="cs-qte-target" data-lane={target}>
            {LANE_KEYS[target]}
            <span style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>{LANE_NAMES[target]}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, maxWidth: 560, margin: '0 auto 14px' }}>
            {[0, 1, 2, 3].map((l) => (
              <button key={l} className="cs-btn" style={{ borderColor: LANE_COLORS[l], fontSize: 20, fontWeight: 900, padding: '12px 0', background: target === l && q.status === 'running' ? `${LANE_COLORS[l]}44` : undefined }} onClick={() => doQtePress(l)} data-testid={`cs-qte-lane-${l}`}>
                {LANE_KEYS[l]}
              </button>
            ))}
          </div>
          <div style={{ minHeight: 24, color: '#fde68a', fontWeight: 700, fontSize: 14 }} data-testid="cs-qte-last">{qteLastMsg}</div>
        </div>
      </div>
    );
  };

  const renderCutin = () => {
    const act = curAct || STORY_ACTS[0];
    const o = qteOutcome || { hits: 0, total: 14, tier: 'good' as const };
    const isP = o.tier === 'perfect';
    return (
      <div style={{ position: 'relative', minHeight: 'calc(100vh - 64px)', overflow: 'hidden', background: '#05050f' }} data-testid="cs-cutin-view">
        <img src={assetUrl(act.cutinImg)} alt={act.ultimateName} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: 0.94 }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,5,18,0.35), rgba(5,5,18,0.15) 40%, rgba(5,5,18,0.96) 88%)' }} />
        <div style={{ position: 'relative', zIndex: 3, minHeight: 'calc(100vh - 64px)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '36px 24px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'inline-block', padding: '8px 26px', borderRadius: 999, fontWeight: 900, fontSize: 18, background: isP ? 'linear-gradient(90deg,#fde047,#f59e0b)' : 'linear-gradient(90deg,#67e8f9,#a78bfa)', color: '#0b1020', boxShadow: '0 0 40px rgba(253,224,71,0.5)' }} data-testid="cs-cutin-tier">
              {isP ? `✦ 特级斩杀 · QTE PERFECT ${o.hits}/${o.total} ✦` : o.tier === 'good' ? `✦ 精彩击破 · QTE ${o.hits}/${o.total} ✦` : `✦ 共鸣制胜 · QTE ${o.hits}/${o.total} ✦`}
            </div>
          </div>
          <div style={{ maxWidth: 960, margin: '0 auto', width: '100%', textAlign: 'center' }}>
            <h2 style={{ fontSize: 'clamp(28px, 4.5vw, 54px)', fontWeight: 900, margin: '0 0 10px', color: isP ? '#fde047' : '#f9a8d4', textShadow: '0 4px 30px rgba(0,0,0,0.9)', letterSpacing: 2 }} data-testid="cs-cutin-ultimate">
              {isP ? `「真 · ${act.ultimateName}」` : act.ultimateName}
            </h2>
            <p style={{ color: '#f8fafc', fontSize: 17, fontWeight: 600, textShadow: '0 2px 12px #000', marginBottom: 22 }}>
              {isP ? '漫天星屑化作一点寒芒，音浪贯穿了寂静的核心——这一击，连魔王都要为之侧耳！' : '歌声冲破了沉默的枷锁，舞台的灯光再次照亮了夜空！'}
            </p>
            <button className="cs-btn gold" style={{ fontSize: 17, padding: '12px 34px' }} onClick={cutinNext} data-testid="cs-cutin-next">迎接黎明 · 继续剧情 <ChevronRight size={18} /></button>
          </div>
        </div>
      </div>
    );
  };

  const renderResult = () => {
    const r = curRun;
    if (!r || !r.result) return null;
    const res = r.result;
    const isStory = r.opts.mode === 'story' || isStoryRunRef.current;
    return (
      <div className="cs-result-wrap" style={{ backgroundImage: `linear-gradient(rgba(8,8,24,0.72), rgba(8,8,24,0.88)), url(${assetUrl(curSong.stageBg)})` }} data-testid="cs-result-view">
        <div className="cs-result-card" data-cleared={res.cleared ? '1' : '0'} data-rank={res.rank}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#e879f9', letterSpacing: 2 }}>LIVE RESULT · 演出结算</div>
              <h2 style={{ margin: '4px 0 0', fontSize: 26, color: '#fff' }}>{curSong.title}</h2>
              <div style={{ fontSize: 13, color: '#94a3b8' }}>{DIFFS.find((d) => d.id === r.opts.diff)?.name} · {isStory ? (curAct?.name || '战役演出') : '自由交响 Live'}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              {res.fullCombo && <span className="cs-pill" style={{ background: res.allPerfect ? 'linear-gradient(90deg,#fde047,#f59e0b)' : 'linear-gradient(90deg,#38bdf8,#a78bfa)', color: '#0b1020', fontWeight: 900, border: 'none' }} data-testid="cs-fc-badge">{res.allPerfect ? 'ALL PERFECT' : 'FULL COMBO'}</span>}
              <div style={{ textAlign: 'center' }}>
                <div className="cs-rank-badge" data-testid="cs-rank-value" style={res.rank !== 'SSS' ? { background: 'none', WebkitTextFillColor: rankColor(res.rank), color: rankColor(res.rank), filter: 'none' } : undefined}>{res.rank}</div>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, margin: '22px 0' }}>
            <div className="cs-panel" style={{ padding: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>总分 SCORE {lastIsNewBest && <span style={{ color: '#fde047' }}>NEW!</span>}</div>
              <div style={{ fontSize: 28, fontWeight: 900, color: '#fde047', fontFamily: 'monospace' }} data-testid="cs-result-score">{res.score.toLocaleString()}</div>
            </div>
            <div className="cs-panel" style={{ padding: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>准确率 ACC</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#67e8f9' }} data-testid="cs-result-acc">{res.accuracy.toFixed(2)}%</div>
            </div>
            <div className="cs-panel" style={{ padding: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>最大连击 MAX COMBO</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#f0abfc' }} data-testid="cs-result-maxcombo">{res.maxCombo}</div>
            </div>
            <div className="cs-panel" style={{ padding: 14, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>破咒反击 / Fever</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: '#e2e8f0' }}>{res.parries} 次 / {res.feverCount} 回</div>
            </div>
          </div>

          <div className="cs-panel" style={{ display: 'flex', justifyContent: 'space-around', flexWrap: 'wrap', gap: 12, padding: 14, marginBottom: 16, fontWeight: 800, fontSize: 14 }}>
            <span style={{ color: '#fde047' }}>PERFECT {res.counts.perfect}</span>
            <span style={{ color: '#67e8f9' }}>GREAT {res.counts.great}</span>
            <span style={{ color: '#86efac' }}>GOOD {res.counts.good}</span>
            <span style={{ color: '#fb7185' }}>MISS {res.counts.miss}</span>
          </div>

          {isStory && (
            <div style={{ marginBottom: 16, padding: '10px 14px', borderRadius: 12, background: res.bossBroken ? 'rgba(250,204,21,0.14)' : 'rgba(56,189,248,0.1)', border: '1px solid rgba(253,224,71,0.3)', fontSize: 13.5, color: '#fde68a' }} data-testid="cs-boss-summary">
              {res.bossBroken ? `★ 你在曲中直接击溃了 Boss 魔力核心（破盾终结）！Boss 剩余生命：${res.bossHpLeft}` : `Boss 魔力残余 ${res.bossHpLeft}——撑到了曲终！接下来的终局 QTE 拼刀将决定终结演出的华丽程度。`}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            {isStory && res.cleared ? (
              <>
                <button className="cs-btn gold" style={{ fontSize: 16, padding: '12px 26px' }} onClick={startQte} data-testid="cs-go-qte"><Zap size={18} /> 进入终局 QTE 咏唱拼刀</button>
                <button className="cs-btn" onClick={() => { setQteOutcome({ hits: 0, total: 14, tier: 'good' }); qteOutcomeRef.current = { hits: 0, total: 14, tier: 'good' }; cutinNextDirectFromSkip(); }} data-testid="cs-skip-qte">跳过 QTE 看剧情</button>
              </>
            ) : null}
            <button className="cs-btn cyan" onClick={() => {
              const o = r.opts;
              beginLive({ ...o }, isStory, activeActIdxRef.current, storyDiffRef.current);
            }} data-testid="cs-result-retry"><RotateCcw size={15} /> 再演一曲</button>
            <button className="cs-btn ghost" onClick={() => { setHomeTab(isStory ? 'story' : 'free'); goHome(); }} data-testid="cs-result-home"><Home size={15} /> 返回大厅</button>
          </div>
        </div>
      </div>
    );
  };

  // 跳过 QTE 时直接记录战役并播尾声
  const cutinNextDirectFromSkip = () => {
    const actIdx = activeActIdxRef.current;
    const act = STORY_ACTS[actIdx];
    const s = saveRef.current;
    const clearedActs = s.clearedActs.includes(actIdx) ? s.clearedActs : [...s.clearedActs, actIdx];
    const unlockedActs = Math.max(s.unlockedActs, Math.min(3, actIdx + 2));
    updateSave({ clearedActs, unlockedActs });
    const rank = curRun?.result?.rank || 'A';
    startScript(act.afterWin, () => {
      if (actIdx < 2) {
        setChapterClearInfo({ actIndex: actIdx, rank, tier: 'skipped' });
        setView('chapterEnd'); viewRef.current = 'chapterEnd';
      } else {
        setView('finale'); viewRef.current = 'finale';
      }
    });
  };

  const renderFailed = () => {
    const r = curRun;
    const prog = r ? Math.max(0, Math.min(100, Math.round((r.timeMs / r.durationMs) * 100))) : 0;
    return (
      <div className="cs-result-wrap" style={{ backgroundImage: `linear-gradient(rgba(20,5,16,0.8), rgba(8,8,24,0.92)), url(${assetUrl(curSong.stageBg)})` }} data-testid="cs-failed">
        <div className="cs-result-card" style={{ maxWidth: 680, textAlign: 'center', borderColor: 'rgba(244,63,94,0.6)' }}>
          <div style={{ fontSize: 56, marginBottom: 8 }}>🎭💔</div>
          <h2 style={{ color: '#fb7185', fontSize: 30, margin: '0 0 10px' }}>魔力共鸣耗尽 · 演出中断</h2>
          <p style={{ color: '#cbd5e1', lineHeight: 1.8 }}>别灰心！每一次登台都是离完美更近一步。进度已推进至 <b style={{ color: '#fde047' }}>{prog}%</b>（得分 {Math.round(r?.scoreVal || 0)}）。</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 440, margin: '20px auto 0' }}>
            <button className="cs-btn cyan" style={{ padding: 12, fontSize: 15 }} onClick={() => {
              const o = curRun!.opts;
              beginLive({ ...o, practice: false }, true, activeActIdxRef.current, storyDiffRef.current);
            }} data-testid="cs-fail-retry"><RotateCcw size={16} /> 原设置重新挑战</button>
            <button className="cs-btn gold" style={{ padding: 12, fontSize: 15 }} onClick={() => {
              const o = curRun!.opts;
              beginLive({ ...o, practice: true }, true, activeActIdxRef.current, storyDiffRef.current);
            }} data-testid="cs-fail-practice"><Shield size={16} /> 开启练习保底再战（HP 不会归零，安心听完）</button>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="cs-btn ghost" onClick={() => { setHomeTab('story'); goHome(); }} data-testid="cs-fail-home"><Home size={15} /> 返回大厅换曲/换难度</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderChapterEnd = () => {
    const info = chapterClearInfo || { actIndex: activeActIdxRef.current, rank: 'A', tier: 'good' };
    const act = STORY_ACTS[info.actIndex];
    return (
      <div className="cs-result-wrap" style={{ backgroundImage: `linear-gradient(rgba(8,8,24,0.6), rgba(8,8,24,0.9)), url(${assetUrl(act?.intro[0]?.bg || 'art/cs_key.jpg')})` }} data-testid="cs-chapter-end">
        <div className="cs-result-card" style={{ maxWidth: 760, textAlign: 'center' }}>
          <div className="cs-pill" style={{ color: '#fde047', borderColor: '#fde047' }}>{act?.chapterTag} CLEAR</div>
          <h2 style={{ fontSize: 34, margin: '14px 0 8px', color: '#fff' }}>{act?.name} · 演出成功！</h2>
          <p style={{ color: '#cbd5e1', fontSize: 15, lineHeight: 1.8 }}>
            战役评级 <b style={{ color: rankColor(info.rank), fontSize: 20 }}>{info.rank}</b> · 终局 QTE 评价 <b style={{ color: '#fde047' }}>{info.tier === 'perfect' ? '特级斩杀' : info.tier === 'skipped' ? '跳过' : '精彩击破'}</b>
          </p>
          <p style={{ color: '#86efac', fontWeight: 700 }}>已自动解锁下一幕剧情并保存至本地记录。</p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 22 }}>
            {info.actIndex < 2 ? (
              <button className="cs-btn gold" style={{ fontSize: 16, padding: '12px 26px' }} onClick={() => startStoryFromScript(info.actIndex + 1, selDiffRef.current, { autoPlay: autoPlayRef.current, practice: practiceRef.current })} data-testid="cs-next-act">进入下一幕剧情 <ChevronRight size={16} /></button>
            ) : (
              <button className="cs-btn gold" onClick={() => setView('finale')} data-testid="cs-chapter-to-finale">前往最终安可结局</button>
            )}
            <button className="cs-btn ghost" onClick={goHome} data-testid="cs-chapter-home"><Home size={15} /> 返回星咏大厅</button>
          </div>
        </div>
      </div>
    );
  };

  const renderFinale = () => {
    const recs = Object.values(save.records);
    const apCount = recs.filter((r) => r.allPerfect).length;
    const sssCount = recs.filter((r) => r.bestRank === 'SSS').length;
    const legend = save.storyEndingSeen.includes('finale_legend');
    return (
      <div className="cs-hero" style={{ minHeight: 'calc(100vh - 64px)', backgroundImage: `url(${assetUrl('art/cs_key.jpg')})`, alignItems: 'center' }} data-testid="cs-finale" data-ending={legend ? 'finale_legend' : 'finale_dawn'}>
        <div className="cs-hero-shade" />
        <div className="cs-hero-inner" style={{ textAlign: 'center', maxWidth: 920, padding: 28, borderRadius: 24, background: 'rgba(8,9,24,0.82)', border: '1.5px solid rgba(253,224,71,0.5)', backdropFilter: 'blur(10px)' }}>
          <div className="cs-pill" style={{ borderColor: '#fde047', color: '#fde047' }}><CrownIcon /> 终幕安可 · 万界黎明</div>
          <h2 className="cs-title-xl" style={{ fontSize: 'clamp(28px, 4vw, 46px)' }}>{legend ? '星咏大魔导师 · 传说安可' : '黎明安可 · 万界重闻歌声'}</h2>
          <div style={{ textAlign: 'left', maxWidth: 760, margin: '12px auto', color: '#e2e8f0', lineHeight: 2, fontSize: 15.5 }}>
            <p>午夜过后的音乐祭广场上人山人海——那是曾被夺走歌声的人们，此刻正跟着节拍齐声哼唱。伊蕾娜把指挥棒轻轻抛向空中，芙莉莲的竖琴、小圆的神弓、焰的小提琴、艾琳的天平鞭与惠惠的定音鼓一起，奏响了只属于这个夜晚的返场曲。</p>
            <p>「旅行也好，魔法也好，音乐也好——」灰之魔女眨了眨眼，在漫天星光下落下了最后一个音符，「能让喜欢的人露出笑容，就是最好的魔法。」</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', margin: '18px 0' }}>
            <span className="cs-pill">已通关谱面：{recs.filter((r) => r.clears > 0).length} / 12</span>
            <span className="cs-pill">SSS 评级：{sssCount} / 12</span>
            <span className="cs-pill">ALL PERFECT：{apCount} / 12</span>
            <span className="cs-pill">特级 QTE 斩杀：{save.perfectQteWins} 次</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
            <button className="cs-btn gold" style={{ fontSize: 15, padding: '11px 24px' }} onClick={() => { setHomeTab('free'); goHome(); }} data-testid="cs-finale-encore"><Music size={16} /> 再来一曲自由安可</button>
            <button className="cs-btn ghost" onClick={goHome} data-testid="cs-finale-home"><Home size={15} /> 返回星咏大厅</button>
          </div>
        </div>
      </div>
    );
  };

  // ---------------- 大厅 ----------------
  const renderHome = () => {
    const totalCleared = Object.values(save.records).filter((r) => r.clears > 0).length;
    return (
      <div data-testid="cs-home">
        <div className="cs-hero" style={{ backgroundImage: `url(${assetUrl('art/cs_key.jpg')})` }}>
          <div className="cs-hero-shade" />
          <div className="cs-hero-inner">
            <div style={{ fontSize: 13, fontWeight: 800, color: '#f0abfc', letterSpacing: 2 }}><Music size={14} style={{ verticalAlign: -2 }} /> MAGIA CANTUS · 音游 × 魔法对波 × 魔女审判交响祭</div>
            <h1 className="cs-title-xl">星咏魔女交响诗</h1>
            <p style={{ maxWidth: 880, color: '#e2e8f0', fontSize: 15, lineHeight: 1.85, margin: '6px 0 14px' }}>
              当万界的「咏唱之声」被无音魔王夺去，唯有舞台上的旋律能重新点亮黎明。灰之魔女伊蕾娜挥起星光指挥棒，与芙莉莲、鹿目圆、晓美焰、白蔷薇裁判官艾琳与爆裂鼓手惠惠并肩登台——在 4 轨节奏下落中演奏原创合成交响，用金色破咒星弹与节拍反击轰碎魔王结界，以终局 QTE 拼刀斩出华丽终章！
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="cs-pill" style={{ borderColor: '#f0abfc', color: '#f5d0fe' }}>4 首原创合成曲 × 3 难度 = 12 谱面</span>
              <span className="cs-pill" style={{ borderColor: '#67e8f9', color: '#cffafe' }}>Tap / Hold 长音 / 破咒星弹 / 咒球节拍反击</span>
              <span className="cs-pill" style={{ borderColor: '#fde047', color: '#fef08a' }}>领域展开 Fever ×2 与终局 QTE 拼刀 Cut-in</span>
              <span className="cs-pill">致敬《魔圆·廻天》 · 魔裁×ガルパ · 交织的乐章 · マジルミエ</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="cs-btn gold" style={{ fontSize: 15, padding: '10px 20px' }} onClick={() => startStoryFromScript(0, 'normal', { autoPlay: autoPlayRef.current, practice: practiceRef.current })} data-testid="cs-hero-story"><Play size={16} /> 从第一幕开启交响战役</button>
              <button className="cs-btn pink" onClick={() => startFreeUi(selSongRef.current, selDiffRef.current, { autoPlay: false, practice: false })} data-testid="cs-hero-free"><Music size={15} /> 立即自由 Live 打歌</button>
              <button className="cs-btn cyan" onClick={() => startFreeUi(selSongRef.current, selDiffRef.current, { autoPlay: true, practice: true })} data-testid="cs-quick-auto"><Sparkles size={15} /> AUTO 全 Perfect 观赏模式</button>
              <span className="cs-pill" style={{ marginLeft: 4 }}>已通谱面 {totalCleared}/12 · 战役 {save.clearedActs.length}/3 幕</span>
            </div>
          </div>
        </div>

        <div className="cs-wrap">
          <div className="cs-tabs" data-testid="cs-home-tabs">
            <button className={`cs-tab ${homeTab === 'story' ? 'active' : ''}`} onClick={() => { setHomeTab('story'); csPlaySfx('click'); }} data-testid="cs-tab-story"><Flame size={14} style={{ verticalAlign: -2 }} /> 寂静魔王 · 交响战役（3 幕剧情 + QTE）</button>
            <button className={`cs-tab ${homeTab === 'free' ? 'active' : ''}`} onClick={() => { setHomeTab('free'); csPlaySfx('click'); }} data-testid="cs-tab-free"><Music size={14} style={{ verticalAlign: -2 }} /> 自由交响 Live（4 曲 × 3 难度）</button>
            <button className={`cs-tab ${homeTab === 'records' ? 'active' : ''}`} onClick={() => { setHomeTab('records'); csPlaySfx('click'); }} data-testid="cs-tab-records"><Trophy size={14} style={{ verticalAlign: -2 }} /> 奖杯殿堂与曲目成绩</button>
          </div>

          {homeTab === 'story' && (
            <div data-testid="cs-story-panel">
              <div className="cs-panel" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15, color: '#f0abfc', marginBottom: 6 }}>选择战役难度（三幕通用，可随时在大厅或演奏中切换 AUTO / 练习保底）</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {DIFFS.map((d) => (
                      <button key={d.id} className={`cs-btn ${selDiff === d.id ? 'gold' : ''}`} onClick={() => { setSelDiff(d.id); selDiffRef.current = d.id; updateSave({ lastDiff: d.id }); }} data-testid={`cs-story-diff-${d.id}`} data-selected={selDiff === d.id ? '1' : '0'}>
                        {d.name} {d.lv}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button className={`cs-btn ${autoPlay ? 'cyan' : 'ghost'}`} onClick={() => { const v = !autoPlay; setAutoPlay(v); autoPlayRef.current = v; }} data-testid="cs-story-auto" data-active={autoPlay ? '1' : '0'}>AUTO 观赏：{autoPlay ? '开' : '关'}</button>
                  <button className={`cs-btn ${practice ? 'cyan' : 'ghost'}`} onClick={() => { const v = !practice; setPractice(v); practiceRef.current = v; }} data-testid="cs-story-practice" data-active={practice ? '1' : '0'}>练习保底：{practice ? '开' : '关'}</button>
                  <button className="cs-btn ghost" onClick={() => setUnlockActs((u) => !u)} data-testid="cs-unlock-acts-btn">{unlockActs ? '🔓 自由选幕：已开启' : '🔒 开启自由选幕（任意试玩三幕）'}</button>
                </div>
              </div>

              <div className="cs-act-grid">
                {STORY_ACTS.map((act, i) => {
                  const locked = i >= save.unlockedActs && !unlockActs;
                  const cleared = save.clearedActs.includes(i);
                  const s = getSong(act.songId);
                  return (
                    <div key={act.id} className="cs-act-card" data-testid={`cs-act-card-${i}`} style={{ borderColor: locked ? 'rgba(100,116,139,0.35)' : act.bossColor }}>
                      <div className="cs-act-bg" style={{ backgroundImage: `url(${assetUrl(s.stageBg)})` }}>
                        <div className="cs-act-bg-shade" />
                        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6 }}>
                          <span className="cs-pill" style={{ background: 'rgba(8,9,24,0.8)', color: act.bossColor }}>{act.chapterTag}</span>
                          {cleared && <span className="cs-pill" style={{ background: 'rgba(20,83,45,0.85)', color: '#86efac' }}>✓ 已通关</span>}
                        </div>
                      </div>
                      <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                        <div style={{ fontSize: 20, fontWeight: 900, color: '#fff', marginTop: -8 }}>{act.name}</div>
                        <div style={{ fontSize: 13, color: act.bossColor, fontWeight: 700 }}>{act.bossIcon} 对手：{act.bossName}（{act.bossHp.toLocaleString()} HP）</div>
                        <div style={{ fontSize: 13, color: '#e2e8f0' }}><Music size={12} style={{ verticalAlign: -2 }} /> 曲目：《{s.title}》</div>
                        <div style={{ fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.7 }}><b style={{ color: '#fde68a' }}>{act.gimmick}</b>：{act.gimmickDesc}</div>
                        <div style={{ flex: 1 }} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.04)' }}>
                          {avatarCircle(act.intro[0]?.speaker === 'narrator' ? 'elaina' : 'elaina', 26)}
                          <span style={{ fontSize: 12, color: '#94a3b8' }}>终局大招：{act.ultimateName}</span>
                        </div>
                        <button className={`cs-btn ${locked ? 'ghost' : 'gold'}`} disabled={locked} onClick={() => startStoryFromScript(i, selDiffRef.current, { autoPlay: autoPlayRef.current, practice: practiceRef.current })} data-testid={`cs-start-act-${i}`}>
                          {locked ? '🔒 通关前一幕解锁（或开启自由选幕）' : <><Play size={14} /> {cleared ? '再次挑战本幕' : '进入剧情与舞台'}</>}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="cs-panel" style={{ marginTop: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#e879f9', marginBottom: 10 }}><Users size={16} /> 当前出战羁绊搭档（影响所有模式被动技能，可在自由 Live 页切换）</div>
                <div className="cs-char-row">
                  {BONDS.map((b) => (
                    <button key={b.id} className={`cs-bond-chip ${selBondId === b.id ? 'selected' : ''}`} onClick={() => { setSelBondId(b.id); selBondRef.current = b.id; updateSave({ lastBond: b.id }); }} data-testid={`cs-story-bond-${b.id}`}>
                      {avatarCircle(b.chars[0], 28)}{avatarCircle(b.chars[1], 28)}
                      <span style={{ fontSize: 12, fontWeight: 700 }}>{b.name.split('（')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {homeTab === 'free' && (
            <div data-testid="cs-free-panel">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 16, alignItems: 'start' }} className="cs-free-layout">
                <div>
                  <div className="cs-song-grid">
                    {SONGS.map((s) => {
                      const selected = selSongId === s.id;
                      const rec = save.records[recKey(s.id, selDiff)];
                      return (
                        <div key={s.id} className={`cs-song-card ${selected ? 'selected' : ''}`} onClick={() => { setSelSongId(s.id); selSongRef.current = s.id; csPlaySfx('click'); }} data-testid={`cs-song-card-${s.id}`} data-selected={selected ? '1' : '0'}>
                          <img className="cs-song-portrait" src={assetUrl(CHARS[s.coverChar].portrait)} alt="" />
                          <div style={{ position: 'relative', zIndex: 2, maxWidth: '72%' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, color: s.accent, letterSpacing: 1 }}>BPM {s.bpm} · {s.singerLabel}</div>
                            <div style={{ fontSize: 19, fontWeight: 900, color: '#fff', margin: '4px 0', lineHeight: 1.3 }}>{s.title}</div>
                            <div style={{ fontSize: 12.5, color: '#cbd5e1' }}>{s.subtitle}</div>
                          </div>
                          <div style={{ position: 'relative', zIndex: 2, marginTop: 86, background: 'rgba(8,10,26,0.72)', borderRadius: 10, padding: '7px 10px', fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.55 }}>
                            {s.tribute}
                          </div>
                          <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                            <span style={{ fontSize: 12, color: DIFFS.find((d) => d.id === selDiff)?.color, fontWeight: 800 }}>{DIFFS.find((d) => d.id === selDiff)?.name} {DIFFS.find((d) => d.id === selDiff)?.lv}</span>
                            <span style={{ fontSize: 13, fontWeight: 900, color: rec ? rankColor(rec.bestRank) : '#64748b' }}>{rec ? `${rec.bestRank} · ${(rec.bestScore / 1000).toFixed(0)}k` : '未通关'}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="cs-panel" style={{ marginTop: 16 }}>
                    <h4 style={{ margin: '0 0 10px', color: '#f0abfc' }}>难度选择（音符密度严格递增 · 高难度含 16 分切分与双押）</h4>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                      {DIFFS.map((d) => (
                        <button key={d.id} className={`cs-btn ${selDiff === d.id ? 'gold' : ''}`} style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '10px 14px', textAlign: 'left' }} onClick={() => { setSelDiff(d.id); selDiffRef.current = d.id; updateSave({ lastDiff: d.id }); }} data-testid={`cs-diff-${d.id}`} data-selected={selDiff === d.id ? '1' : '0'}>
                          <span style={{ fontSize: 15 }}>{d.name} · <span style={{ color: selDiff === d.id ? '#78350f' : d.color }}>{d.lv}</span></span>
                          <span style={{ fontSize: 11.5, fontWeight: 500, opacity: 0.85 }}>{d.desc}</span>
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: 'rgba(56,189,248,0.08)', fontSize: 12.5, color: '#cbd5e1' }} data-testid="cs-selected-song-story">
                      <b style={{ color: '#7dd3fc' }}>曲目导读：</b>{getSong(selSongId).story}
                    </div>
                  </div>
                </div>

                <div className="cs-panel" style={{ position: 'sticky', top: 76 }}>
                  <h4 style={{ margin: '0 0 10px', color: '#fde047', display: 'flex', alignItems: 'center', gap: 6 }}><Users size={16} /> 搭档羁绊（6 组 CP 被动）</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {BONDS.map((b) => (
                      <button key={b.id} className={`cs-bond-chip ${selBondId === b.id ? 'selected' : ''}`} onClick={() => { setSelBondId(b.id); selBondRef.current = b.id; updateSave({ lastBond: b.id }); }} data-testid={`cs-bond-${b.id}`} data-selected={selBondId === b.id ? '1' : '0'}>
                        {avatarCircle(b.chars[0], 34)}{avatarCircle(b.chars[1], 34)}
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 12.5, fontWeight: 800, color: selBondId === b.id ? '#fde047' : '#f8fafc' }}>{b.name}</div>
                          <div style={{ fontSize: 11, color: '#b9c6d8', lineHeight: 1.45 }}>{b.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div style={{ borderTop: '1px solid rgba(148,163,184,0.2)', marginTop: 14, paddingTop: 12 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: '#cbd5e1', marginBottom: 6 }}>音符下落速度（{noteSpeed.toFixed(1)}x）</div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {[1.0, 1.4, 1.8, 2.4, 3.0].map((sp) => (
                        <button key={sp} className={`cs-btn ${Math.abs(noteSpeed - sp) < 0.05 ? 'gold' : 'ghost'}`} style={{ minHeight: 32, padding: '4px 10px' }} onClick={() => { setNoteSpeed(sp); noteSpeedRef.current = sp; updateSave({ noteSpeed: sp }); }} data-testid={`cs-speed-${sp}`} data-selected={Math.abs(noteSpeed - sp) < 0.05 ? '1' : '0'}>{sp}x</button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, fontSize: 12.5 }}>
                      <span style={{ fontWeight: 700, color: '#cbd5e1' }}>判定延迟校准</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button className="cs-btn ghost" style={{ minHeight: 28, padding: '2px 8px' }} onClick={() => { const v = Math.max(-200, offsetMsRef.current - 10); setOffsetMs(v); offsetMsRef.current = v; updateSave({ offsetMs: v }); }} data-testid="cs-offset-minus">-10</button>
                        <b style={{ minWidth: 44, textAlign: 'center', color: '#7dd3fc' }} data-testid="cs-offset-val">{offsetMs}</b>
                        <button className="cs-btn ghost" style={{ minHeight: 28, padding: '2px 8px' }} onClick={() => { const v = Math.min(200, offsetMsRef.current + 10); setOffsetMs(v); offsetMsRef.current = v; updateSave({ offsetMs: v }); }} data-testid="cs-offset-plus">+10</button>
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>单位 ms。若总觉得按下去偏晚，点 + 补偿；偏早点 - 微调。</div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                    <button className={`cs-btn ${autoPlay ? 'cyan' : 'ghost'}`} style={{ flex: 1 }} onClick={() => { const v = !autoPlay; setAutoPlay(v); autoPlayRef.current = v; }} data-testid="cs-free-auto" data-active={autoPlay ? '1' : '0'}>AUTO：{autoPlay ? '开' : '关'}</button>
                  </div>
                  <button className="cs-btn pink" style={{ width: '100%', marginTop: 10, padding: '13px 0', fontSize: 16 }} onClick={() => startFreeUi(selSongRef.current, selDiffRef.current, { autoPlay: autoPlayRef.current, practice: false })} data-testid="cs-start-free">
                    <Play size={17} /> 开始自由 Live 演出
                  </button>
                  <button className="cs-btn cyan" style={{ width: '100%', marginTop: 8 }} onClick={() => startFreeUi(selSongRef.current, selDiffRef.current, { autoPlay: true, practice: true })} data-testid="cs-free-auto-watch">
                    <Sparkles size={15} /> 纯 AUTO 舞台观赏（解放双手）
                  </button>
                </div>
              </div>
            </div>
          )}

          {homeTab === 'records' && (
            <div data-testid="cs-records-panel">
              <div className="cs-panel" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <span className="cs-pill">QTE 单局最高成功：<b style={{ color: '#fde047' }}>{save.bestQteHits}</b> / 14</span>
                <span className="cs-pill">特级 QTE 斩杀次数：<b style={{ color: '#f0abfc' }}>{save.perfectQteWins}</b></span>
                <span className="cs-pill">已达成结局徽章：{save.storyEndingSeen.filter((x) => x.startsWith('finale')).length} / 2</span>
              </div>
              <div className="cs-panel" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr style={{ color: '#f0abfc', textAlign: 'left', borderBottom: '1px solid rgba(167,139,250,0.3)' }}>
                      <th style={{ padding: 10 }}>曲目</th><th style={{ padding: 10 }}>难度</th><th style={{ padding: 10 }}>评级</th><th style={{ padding: 10 }}>最高分</th><th style={{ padding: 10 }}>最大连击</th><th style={{ padding: 10 }}>准确率</th><th style={{ padding: 10 }}>徽章</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SONGS.flatMap((s) => DIFFS.map((d) => {
                      const rec = save.records[recKey(s.id, d.id)];
                      return (
                        <tr key={`${s.id}-${d.id}`} style={{ borderBottom: '1px solid rgba(148,163,184,0.12)' }} data-testid={`cs-record-${s.id}-${d.id}`}>
                          <td style={{ padding: 10, fontWeight: 700, color: s.accent }}>{s.title}</td>
                          <td style={{ padding: 10, color: d.color, fontWeight: 700 }}>{d.name} {d.lv}</td>
                          <td style={{ padding: 10, fontWeight: 900, color: rec ? rankColor(rec.bestRank) : '#475569' }}>{rec ? rec.bestRank : '—'}</td>
                          <td style={{ padding: 10, fontFamily: 'monospace' }}>{rec ? rec.bestScore.toLocaleString() : '—'}</td>
                          <td style={{ padding: 10 }}>{rec ? rec.maxCombo : '—'}</td>
                          <td style={{ padding: 10 }}>{rec ? `${rec.bestAcc.toFixed(2)}%` : '—'}</td>
                          <td style={{ padding: 10 }}>
                            {rec?.allPerfect ? <span className="cs-pill" style={{ color: '#fde047' }}>AP</span> : rec?.fullCombo ? <span className="cs-pill" style={{ color: '#38bdf8' }}>FC</span> : <span style={{ color: '#475569' }}>—</span>}
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const rootNode = (
    <div className="cs-root" data-testid="cs-root" data-view={view}>
      {view !== 'live' && (
        <div className="cs-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 14, color: '#f0abfc' }}>
            <Music size={18} /> 星咏魔女交响诗 · MAGIA CANTUS
            {view !== 'home' && <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 600 }}>（按 Esc 返回）</span>}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {view !== 'home' && <button className="cs-btn ghost" onClick={goHome} data-testid="cs-nav-home"><Home size={14} /> 大厅</button>}
            <button className="cs-btn" onClick={() => setShowHelp(true)} data-testid="cs-help-btn"><HelpCircle size={14} /> 玩法指南</button>
            <button className="cs-btn" onClick={toggleMute} data-testid="cs-mute-btn">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button className="cs-btn ghost" onClick={onClose} data-testid="cs-close-top" title="关闭音游"><X size={17} /></button>
          </div>
        </div>
      )}

      {view === 'home' && renderHome()}
      {view === 'script' && renderScriptStage()}
      {view === 'live' && renderLiveView()}
      {view === 'qte' && renderQte()}
      {view === 'cutin' && renderCutin()}
      {view === 'result' && renderResult()}
      {view === 'failed' && renderFailed()}
      {view === 'chapterEnd' && renderChapterEnd()}
      {view === 'finale' && renderFinale()}

      {/* 玩法指南弹窗 */}
      {showHelp && (
        <div className="cs-modal-mask" onClick={() => setShowHelp(false)} data-testid="cs-help-mask">
          <div className="cs-modal" onClick={(e) => e.stopPropagation()} data-testid="cs-help-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: '#f0abfc', fontSize: 22 }}>星咏指挥手册 · 玩法指南</h3>
              <button className="cs-btn ghost" onClick={() => setShowHelp(false)} data-testid="cs-help-close"><X size={16} /></button>
            </div>
            <div className="cs-help-grid">
              <div className="cs-panel" style={{ padding: 12 }}>
                <b style={{ color: '#38bdf8' }}>⌨️ 四轨操作</b>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: '#cbd5e1', margin: '6px 0 0' }}>
                  键盘 <span className="cs-kbd">D</span> <span className="cs-kbd">F</span> <span className="cs-kbd">J</span> <span className="cs-kbd">K</span> 对应从左到右 4 条轨道，触屏/鼠标也可直接按住屏幕下方 4 个轨道大按钮。<br />
                  <b>空拍不误伤</b>：在周围没有音符时按键只会发出轻鼓点，不扣血也不断连击！
                </p>
              </div>
              <div className="cs-panel" style={{ padding: 12 }}>
                <b style={{ color: '#fde047' }}>♦ 四种信号怎么打</b>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: '#cbd5e1', margin: '6px 0 0' }}>
                  · <b style={{ color: '#67e8f9' }}>晶石音符</b>：到达判定线时按下。<br />
                  · <b style={{ color: '#a78bfa' }}>长条 Hold</b>：按住不放直到尾端（提前松手会断连！）。<br />
                  · <b style={{ color: '#fde047' }}>金色「破」星弹</b>：命中发射魔炮重创 Boss；漏掉 Boss 会回血！<br />
                  · <b style={{ color: '#e879f9' }}>暗紫「咒」球</b>：Boss 禁音符，抵达判定线瞬间按对应轨道即可破咒反击（±175ms 宽限）。
                </p>
              </div>
              <div className="cs-panel" style={{ padding: 12 }}>
                <b style={{ color: '#f0abfc' }}>🔥 领域展开（Fever）</b>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: '#cbd5e1', margin: '6px 0 0' }}>
                  击打音符积攒「咏唱共鸣槽」，满 100% 后按 <span className="cs-kbd">Space</span> 或点「领域展开」：12～16 秒内得分 ×2、伤害 ×1.5、背景化作星屑隧道！
                </p>
              </div>
              <div className="cs-panel" style={{ padding: 12 }}>
                <b style={{ color: '#86efac' }}>⚔️ 判定与评级</b>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: '#cbd5e1', margin: '6px 0 0' }}>
                  PERFECT ≤48ms（师徒羁绊 +6ms）/ GREAT ≤100ms / GOOD ≤150ms，附偏早/偏晚毫秒提示与延迟校准。<br />
                  评级：SSS（≥98% 或 AP）、SS（≥95%）、S（≥90%）、A（≥80%）、B（≥70%）、C。
                </p>
              </div>
              <div className="cs-panel" style={{ padding: 12, gridColumn: '1 / -1' }}>
                <b style={{ color: '#fb7185' }}>🎭 战役与终局 QTE 拼刀</b>
                <p style={{ fontSize: 13, lineHeight: 1.8, color: '#cbd5e1', margin: '6px 0 0' }}>
                  故事战役 HP 归零会演出中断（可随时一键开启「练习保底」或切 AUTO 观看剧情），撑到曲终或提前打空 Boss 血条即获胜并进入 <b>终局 QTE 拼刀</b>：14 拍内按下发光目标轨道键，命中 ≥12 拍触发「特级斩杀」全屏 Cut-in 与专属剧情彩蛋！<br />
                  Esc 在演奏中暂停、在剧情中跳过本段、在大厅中关闭音游，绝不会误穿透主游戏。
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
  return createPortal(rootNode, document.body);
};

const CrownIcon: React.FC = () => <Star size={14} />;
