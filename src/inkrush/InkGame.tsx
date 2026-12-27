import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Swords, Sparkles, HelpCircle, Volume2, VolumeX, BookOpen,
  RotateCcw, Home, Pause, Flame, ChevronRight, Wind,
} from 'lucide-react';
import { assetUrl } from '@/game/config';
import {
  HEROES, BOSSES, BUFFS, IR_PROLOGUE, IR_EPILOGUE, TEA_COMMENTS, BOSS_LORE, TEA_COMMENTS_EXTRA, TEA_SUPPORT_BONUS, IR_LORE_PAGES, isIrPageUnlocked,
  getHero, getBoss, getBuff, loadIRSave, writeIRSave,
  type IRMetaSave, type IRRecord, type BossMoveDef, type IrScriptLine,
} from './inkData';
import {
  createFight, stepFight, drainInkFx, performExecution, botThink, createBotMemory,
  styleName,
  type InkFight, type FighterInput, type BotMemory,
} from './inkEngine';
import { renderInkFight, createInkRenderState, preloadInkImages, applyInkFx, IR_W, IR_H, type InkRenderState } from './inkRender';
import { irUnlock, irSetMuted, irIsMuted, playIrSfx, handleInkAudioFx, irStartDrums, irStopDrums } from './inkAudio';
import './ink.css';

type View = 'home' | 'script' | 'fight' | 'tea' | 'result' | 'finale';

interface IrDebugApi {
  getState: () => unknown;
  startSingle: (heroId: string, bossId: string, opts?: { buffIds?: string[]; ai?: boolean; manual?: boolean }) => void;
  startRush: (heroId: string, opts?: { skipStory?: boolean; manual?: boolean }) => void;
  startBossNow: (heroId: string, bossId: string, opts?: { buffIds?: string[]; rush?: boolean; stage?: number; manual?: boolean; seed?: number }) => void;
  setManualClock: (flag: boolean) => void;
  step: (frames: number) => void;
  press: (action: 'light' | 'heavy' | 'parry' | 'dash' | 'ult' | 'jump' | 'execute' | 'support') => void;
  hold: (dir: 'left' | 'right', down: boolean) => void;
  setAi: (flag: boolean) => void;
  setRes: (qi: number, shaqi?: number, support?: number) => void;
  togglePause: (flag?: boolean) => void;
  skipScript: () => void;
  nextScript: () => void;
  pickBuff: (buffId: string) => void;
  retryFight: () => void;
  goHome: () => void;
  closeIr: () => void;
}

declare global {
  interface Window {
    __irDebug?: IrDebugApi;
  }
}

const GRADE_SCORE: Record<string, number> = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2 };

function bestGradeOf(a: string, b: string): string {
  return (GRADE_SCORE[a] || 0) >= (GRADE_SCORE[b] || 0) ? a : b;
}

export const InkGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<IRMetaSave>(() => loadIRSave());
  const saveRef = useRef(save); saveRef.current = save;
  const updateSave = useCallback((patch: Partial<IRMetaSave>) => {
    const next = { ...saveRef.current, ...patch };
    saveRef.current = next;
    setSave(next);
    writeIRSave(next);
  }, []);

  const [view, setView] = useState<View>('home');
  const viewRef = useRef(view); viewRef.current = view;
  const [mode, setMode] = useState<'rush' | 'single'>('rush');
  const modeRef = useRef<'rush' | 'single'>('rush'); modeRef.current = mode;
  const [heroId, setHeroId] = useState(save.lastHero || 'mobai');
  const heroRef = useRef(heroId); heroRef.current = heroId;
  const [selBossId, setSelBossId] = useState('forge');
  const selBossRef = useRef(selBossId); selBossRef.current = selBossId;

  const [ownedBuffs, setOwnedBuffs] = useState<string[]>([]);
  const buffsRef = useRef<string[]>([]); buffsRef.current = ownedBuffs;
  const [buffChoices, setBuffChoices] = useState<string[]>([]);
  const [rushStage, setRushStage] = useState(0); // 当前第几境 0..4
  const rushStageRef = useRef(0); rushStageRef.current = rushStage;
  const [carryHp, setCarryHp] = useState<number | undefined>(undefined);
  const carryHpRef = useRef<number | undefined>(undefined); carryHpRef.current = carryHp;
  const [carryScore, setCarryScore] = useState(0);
  const carryScoreRef = useRef(0); carryScoreRef.current = carryScore;
  const [showPages, setShowPages] = useState(false);
  const pagesOpenRef = useRef(false); pagesOpenRef.current = showPages;
  const [selPageId, setSelPageId] = useState<string>('page_prologue');
  const [lastWinSummary, setLastWinSummary] = useState<{ bossId: string; grade: string; timeSec: number; parries: number; executions: number; supports: number } | null>(null);
  const [teaVariant, setTeaVariant] = useState(0);
  const lastWinSummaryRef = useRef<{ bossId: string; grade: string; timeSec: number; parries: number; executions: number; supports: number } | null>(null);

  const [aiEnabled, setAiEnabled] = useState(false);
  const aiRef = useRef(false); aiRef.current = aiEnabled;
  const botMemRef = useRef<BotMemory>(createBotMemory(777));
  const [showPause, setShowPause] = useState(false);
  const pauseRef = useRef(false); pauseRef.current = showPause;
  const [showHelp, setShowHelp] = useState(false);
  const helpRef = useRef(false); helpRef.current = showHelp;
  const [showCodex, setShowCodex] = useState(false);
  const [muted, setMuted] = useState(() => irIsMuted());
  const [, setHudTick] = useState(0);
  const hudRef = useRef(0);
  const forceHud = useCallback(() => { hudRef.current += 1; setHudTick(hudRef.current); }, []);

  // 剧情
  const [scriptLines, setScriptLines] = useState<IrScriptLine[]>([]);
  const [scriptIdx, setScriptIdx] = useState(0);
  const scriptIdxRef = useRef(0); scriptIdxRef.current = scriptIdx;
  const [typedCount, setTypedCount] = useState(0);
  const scriptDoneCbRef = useRef<(() => void) | null>(null);
  const curLine = view === 'script' ? scriptLines[scriptIdx] : undefined;

  // 结算信息
  const [resultInfo, setResultInfo] = useState<{ won: boolean; bossId: string; grade: string; score: number; timeSec: number; parries: number; hitsTaken: number; reflects: number; executions: number; maxCombo: number } | null>(null);
  const resultInfoRef = useRef<typeof resultInfo>(null);
  const [finaleScore, setFinaleScore] = useState(0);

  const fightRef = useRef<InkFight | null>(null);
  const endedRef = useRef<InkFight | null>(null);
  const renderStRef = useRef<InkRenderState>(createInkRenderState());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const manualClockRef = useRef(false);

  // 输入缓冲与持续按键
  const heldRef = useRef({ left: false, right: false });
  const pressRef = useRef<{ light: boolean; heavy: boolean; parry: boolean; dash: boolean; ult: boolean; jump: boolean; execute: boolean; support: boolean }>({
    light: false, heavy: false, parry: false, dash: false, ult: false, jump: false, execute: false, support: false,
  });

  const clearAllInputs = useCallback(() => {
    heldRef.current.left = false; heldRef.current.right = false;
    for (const k of Object.keys(pressRef.current) as (keyof typeof pressRef.current)[]) pressRef.current[k] = false;
  }, []);

  const pushPress = useCallback((action: keyof typeof pressRef.current) => {
    pressRef.current[action] = true;
  }, []);

  // 预加载美术
  useEffect(() => {
    irUnlock();
    const srcs = [HEROES.map((h) => h.portrait), BOSSES.map((b) => [b.portrait, b.bg]), ['art/ir_key.jpg', 'art/ir_cut_ink.jpg', 'art/face_elaina_smile.jpg', 'art/face_frieren.jpg', 'art/face_elaina.jpg']].flat(3) as string[];
    preloadInkImages(renderStRef.current, srcs);
    return () => { irStopDrums(); };
  }, []);

  useEffect(() => {
    if (view === 'fight' && !showPause) irStartDrums();
    else irStopDrums();
  }, [view, showPause]);

  const startFightNow = useCallback((
    hId: string, bId: string,
    opts: { buffIds?: string[]; rush?: boolean; stage?: number; hp?: number; score?: number; ai?: boolean; manual?: boolean; seed?: number } = {},
  ) => {
    irUnlock();
    const hero = getHero(hId);
    const buffIds = (opts.buffIds ?? buffsRef.current).slice();
    const maxHp = hero.baseHp + (buffIds.includes('iron_body') ? 35 : 0);
    const useHp = opts.hp !== undefined ? Math.min(maxHp, opts.hp) : opts.hp;
    const f = createFight(hId, bId, { buffIds, hp: useHp, score: opts.score ?? carryScoreRef.current, seed: opts.seed ?? ((Date.now() % 99991) + bId.length * 17) });
    fightRef.current = f;
    endedRef.current = null;
    botMemRef.current = createBotMemory(777 + bId.length * 31);
    setHeroId(hId); heroRef.current = hId;
    selBossRef.current = bId; setSelBossId(bId);
    if (opts.rush) {
      const stg = opts.stage ?? 0;
      setRushStage(stg); rushStageRef.current = stg;
      setMode('rush'); modeRef.current = 'rush';
    } else {
      setMode('single'); modeRef.current = 'single';
    }
    if (opts.buffIds) { setOwnedBuffs(opts.buffIds.slice()); buffsRef.current = opts.buffIds.slice(); }
    const aiOn = opts.ai !== undefined ? opts.ai : aiRef.current;
    setAiEnabled(aiOn); aiRef.current = aiOn;
    if (opts.manual !== undefined) manualClockRef.current = opts.manual;
    clearAllInputs();
    setShowPause(false); pauseRef.current = false;
    setShowHelp(false); helpRef.current = false;
    setResultInfo(null);
    setView('fight');
    viewRef.current = 'fight';
    forceHud();
  }, [clearAllInputs, forceHud]);

  const startScript = useCallback((lines: IrScriptLine[], onDone: () => void) => {
    scriptDoneCbRef.current = onDone;
    setScriptLines(lines);
    scriptIdxRef.current = 0;
    setScriptIdx(0);
    setTypedCount(0);
    setView('script');
    viewRef.current = 'script';
    playIrSfx('click');
  }, []);

  const finishScript = useCallback(() => {
    if (viewRef.current !== 'script') return;
    const cb = scriptDoneCbRef.current;
    scriptDoneCbRef.current = null;
    if (cb) cb();
  }, []);

  const nextScriptLine = useCallback(() => {
    if (viewRef.current !== 'script') return;
    const ln = scriptLines[scriptIdxRef.current];
    if (!ln) { finishScript(); return; }
    if (typedCount < ln.text.length) { setTypedCount(ln.text.length); return; }
    if (scriptIdxRef.current < scriptLines.length - 1) {
      scriptIdxRef.current += 1;
      setScriptIdx(scriptIdxRef.current);
      playIrSfx('click');
    } else finishScript();
  }, [scriptLines, typedCount, finishScript]);

  useEffect(() => {
    if (view !== 'script' || !curLine) return;
    setTypedCount(0);
    let n = 0;
    const iv = window.setInterval(() => {
      n += 2;
      if (n >= curLine.text.length) { setTypedCount(curLine.text.length); window.clearInterval(iv); }
      else setTypedCount(n);
    }, 20);
    return () => window.clearInterval(iv);
  }, [view, scriptIdx, curLine]);

  const computeBuffChoices = useCallback((stage: number, owned: string[]): string[] => {
    const avail = BUFFS.filter((b) => !owned.includes(b.id)).map((b) => b.id);
    // 确定性但随关卡洗牌的前三
    let seed = (stage + 1) * 9973 + owned.length * 131;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = avail.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [avail[i], avail[j]] = [avail[j], avail[i]];
    }
    return avail.slice(0, 3);
  }, []);

  const handleBossWin = useCallback((f: InkFight) => {
    const b = f.boss.def;
    const prev: IRRecord | undefined = saveRef.current.records[b.id];
    const rec: IRRecord = {
      wins: (prev?.wins || 0) + 1,
      bestScore: Math.max(prev?.bestScore || 0, f.resultScore),
      bestTimeSec: prev?.bestTimeSec ? Math.min(prev.bestTimeSec, Math.round(f.timeSec * 10) / 10) : Math.round(f.timeSec * 10) / 10,
      bestGrade: prev ? bestGradeOf(prev.bestGrade, f.resultGrade) : f.resultGrade,
      fewestHits: prev ? Math.min(prev.fewestHits, f.stats.hitsTaken) : f.stats.hitsTaken,
    };
    const loreSet = new Set(saveRef.current.unlockedLore);
    loreSet.add(b.id);
    if (f.stats.parries >= 5) loreSet.add('page_parry');
    if (f.stats.seeThroughs >= 2) loreSet.add('page_see');
    if (f.supportCount >= 1) loreSet.add('page_support');
    const lore = Array.from(loreSet);
    updateSave({ records: { ...saveRef.current.records, [b.id]: rec }, unlockedLore: lore, lastHero: f.hero.id });
    irStopDrums();

    const summary = { bossId: b.id, grade: f.resultGrade, timeSec: f.timeSec, parries: f.stats.parries, executions: f.stats.executions, supports: f.supportCount };
    setLastWinSummary(summary);
    lastWinSummaryRef.current = summary;
    setTeaVariant(Math.floor(Math.random() * 3));

    if (modeRef.current === 'rush' && viewRef.current !== 'result') {
      if (rushStageRef.current < BOSSES.length - 1) {
        const nextBuffs = computeBuffChoices(rushStageRef.current, buffsRef.current);
        setBuffChoices(nextBuffs);
        const healedHp = Math.min(f.maxHp, Math.round(f.hp + f.maxHp * 0.42));
        carryHpRef.current = healedHp; setCarryHp(healedHp);
        carryScoreRef.current = f.score; setCarryScore(f.score);
        setView('tea');
        viewRef.current = 'tea';
      } else {
        // 五境全破！进入出画尾声
        const s = saveRef.current;
        updateSave({ rushClears: s.rushClears + 1, bestRushScore: Math.max(s.bestRushScore, f.score) });
        setFinaleScore(f.score);
        startScript(IR_EPILOGUE, () => {
          setView('finale');
          viewRef.current = 'finale';
        });
      }
    } else {
      const ri = {
        won: true, bossId: b.id, grade: f.resultGrade, score: f.resultScore, timeSec: f.timeSec,
        parries: f.stats.parries, hitsTaken: f.stats.hitsTaken, reflects: f.stats.reflects, executions: f.stats.executions, maxCombo: f.stats.maxCombo,
      };
      setResultInfo(ri); resultInfoRef.current = ri;
      setView('result');
      viewRef.current = 'result';
    }
    forceHud();
  }, [computeBuffChoices, forceHud, mode, startScript, updateSave]);

  const handleBossLose = useCallback((f: InkFight) => {
    irStopDrums();
    const ri = {
      won: false, bossId: f.boss.def.id, grade: 'D', score: f.resultScore || Math.round(f.score * 0.3), timeSec: f.timeSec,
      parries: f.stats.parries, hitsTaken: f.stats.hitsTaken, reflects: f.stats.reflects, executions: f.stats.executions, maxCombo: f.stats.maxCombo,
    };
    setResultInfo(ri); resultInfoRef.current = ri;
    setView('result');
    viewRef.current = 'result';
    forceHud();
  }, [forceHud]);

  const processStepAndFx = useCallback((f: InkFight, frames: number) => {
    const dt = 1 / 60;
    for (let i = 0; i < frames; i++) {
      if (f.status !== 'playing' && f.status !== 'intro') break;
      // 组帧输入：第一帧消耗所有按键队列，后续子步仅保留持续方向
      let inp: FighterInput = {};
      if (aiRef.current) {
        inp = botThink(f, botMemRef.current, dt);
      } else {
        const p = pressRef.current;
        inp = {
          left: heldRef.current.left,
          right: heldRef.current.right,
          light: p.light && i === 0,
          heavy: p.heavy && i === 0,
          parry: p.parry && i === 0,
          dash: p.dash && i === 0,
          ult: p.ult && i === 0,
          up: p.jump && i === 0,
          execute: p.execute && i === 0,
          support: p.support && i === 0,
        };
        if (i === 0) {
          p.light = false; p.heavy = false; p.parry = false; p.dash = false; p.ult = false; p.jump = false; p.execute = false; p.support = false;
        }
      }
      stepFight(f, inp, dt);
      const fxs = drainInkFx(f);
      if (fxs.length) {
        applyInkFx(renderStRef.current, fxs, f);
        handleInkAudioFx(fxs);
      }
      // 状态完成后立即处理转场（击杀特写/结局转场在 check 中）
      if ((f.status as string) === 'won' && endedRef.current !== f) {
        endedRef.current = f;
        handleBossWin(f);
        break;
      }
      if ((f.status as string) === 'lost' && endedRef.current !== f) {
        endedRef.current = f;
        handleBossLose(f);
        break;
      }
    }
    forceHud();
  }, [forceHud, handleBossLose, handleBossWin]);

  // Live rAF 渲染循环
  useEffect(() => {
    if (view !== 'fight') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudLast = 0;
    const loop = (now: number) => {
      const wallDt = Math.min(0.08, Math.max(0, (now - last) / 1000));
      last = now;
      const f = fightRef.current;
      if (f) {
        if (!manualClockRef.current && !pauseRef.current && !helpRef.current) {
          acc += wallDt;
          let steps = 0;
          while (acc >= 1 / 60 && steps < 6) {
            acc -= 1 / 60;
            steps++;
            processStepAndFx(f, 1);
            if (viewRef.current !== 'fight') break;
          }
          if (viewRef.current !== 'fight') { return; }
        }
        const cv = canvasRef.current;
        if (cv) {
          const ctx = cv.getContext('2d');
          if (ctx) renderInkFight(ctx, f, renderStRef.current, (pauseRef.current || manualClockRef.current) ? 0 : wallDt, now);
        }
        if (now - hudLast > 60) { hudLast = now; forceHud(); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); irStopDrums(); };
  }, [view, forceHud, processStepAndFx]);

  // 键盘操作
  useEffect(() => {
    const mapCode = (code: string): 'light' | 'heavy' | 'parry' | 'dash' | 'ult' | 'jump' | 'execute' | 'support' | null => {
      if (code === 'KeyJ') return 'light';
      if (code === 'KeyK' || code === 'KeyU') return 'heavy';
      if (code === 'KeyL') return 'parry';
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') return 'dash';
      if (code === 'KeyQ' || code === 'KeyI') return 'ult';
      if (code === 'KeyW' || code === 'ArrowUp') return 'jump';
      if (code === 'KeyR') return 'execute';
      if (code === 'KeyE') return 'support';
      return null;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (helpRef.current) { setShowHelp(false); return; }
        if (pagesOpenRef.current) { setShowPages(false); return; }
        if (showCodex) { setShowCodex(false); return; }
        const v = viewRef.current;
        if (v === 'fight') {
          const np = !pauseRef.current;
          pauseRef.current = np; setShowPause(np);
          clearAllInputs();
        } else if (v === 'script') {
          finishScript();
        } else if (v === 'home') {
          irStopDrums();
          onClose();
        } else {
          irStopDrums();
          setView('home'); viewRef.current = 'home';
          forceHud();
        }
        return;
      }
      if (viewRef.current === 'script' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) nextScriptLine();
        return;
      }
      if (viewRef.current !== 'fight') return;
      if (pauseRef.current || helpRef.current) return;

      if (e.code === 'KeyA' || e.code === 'ArrowLeft') { e.preventDefault(); heldRef.current.left = true; return; }
      if (e.code === 'KeyD' || e.code === 'ArrowRight') { e.preventDefault(); heldRef.current.right = true; return; }
      const act = mapCode(e.code);
      if (act) {
        e.preventDefault(); e.stopPropagation();
        if (!e.repeat) {
          if (aiRef.current) { setAiEnabled(false); aiRef.current = false; }
          pushPress(act);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') heldRef.current.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') heldRef.current.right = false;
    };

    const onBlur = () => { heldRef.current.left = false; heldRef.current.right = false; };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [clearAllInputs, finishScript, forceHud, nextScriptLine, onClose, pushPress, showCodex]);

  const goHome = useCallback(() => {
    irStopDrums();
    endedRef.current = fightRef.current;
    fightRef.current = null;
    scriptDoneCbRef.current = null;
    clearAllInputs();
    setShowPause(false); pauseRef.current = false;
    setView('home'); viewRef.current = 'home';
    forceHud();
  }, [clearAllInputs, forceHud]);

  const pickBuff = useCallback((buffId: string) => {
    if (viewRef.current !== 'tea') return;
    const nextBuffs = buffsRef.current.includes(buffId) ? buffsRef.current : [...buffsRef.current, buffId];
    buffsRef.current = nextBuffs;
    setOwnedBuffs(nextBuffs);
    const nextStage = rushStageRef.current + 1;
    const nextBoss = BOSSES[nextStage];
    if (!nextBoss) { goHome(); return; }
    // 若刚选了金刚不坏，把额外生命一并加上
    let hpNext = carryHpRef.current;
    if (buffId === 'iron_body' && hpNext !== undefined) hpNext += 35;
    playIrSfx('click');
    startFightNow(heroRef.current, nextBoss.id, { buffIds: nextBuffs, rush: true, stage: nextStage, hp: hpNext, score: carryScoreRef.current });
  }, [goHome, startFightNow]);

  // 调试接口（渲染期同步镜像，避免 useEffect 异步重挂导致读到旧闭包）
  const dbgCtxRef = useRef({
    mode, buffChoices, showCodex, muted, scriptLines, lastWinSummary, resultInfo, finaleScore,
    startFightNow, processStepAndFx, pushPress, forceHud, clearAllInputs, startScript,
    finishScript, nextScriptLine, pickBuff, goHome, onClose,
  });
  dbgCtxRef.current = {
    mode, buffChoices, showCodex, muted, scriptLines, lastWinSummary, resultInfo, finaleScore,
    startFightNow, processStepAndFx, pushPress, forceHud, clearAllInputs, startScript,
    finishScript, nextScriptLine, pickBuff, goHome, onClose,
  };
  useEffect(() => {
    const api: IrDebugApi = {
      getState: () => {
        const f = fightRef.current;
        const c = dbgCtxRef.current;
        return JSON.parse(JSON.stringify({
          view: viewRef.current, mode: c.mode, rushStage: rushStageRef.current, ownedBuffs: buffsRef.current, buffChoices: c.buffChoices,
          aiEnabled: aiRef.current, paused: pauseRef.current, showHelp: helpRef.current, showCodex: c.showCodex, heroId: heroRef.current, selectedBossId: selBossRef.current,
          save: saveRef.current, muted: c.muted,
          script: viewRef.current === 'script' ? { idx: scriptIdxRef.current, len: c.scriptLines.length } : null,
          fight: f ? {
            status: f.status, timeSec: f.timeSec, px: f.px, py: f.py, facing: f.facing,
            hp: f.hp, maxHp: f.maxHp, shaqi: f.shaqi, qi: f.qi, style: f.style, comboHits: f.comboHits,
            pAct: f.pAct, invulnT: f.invulnT, parryWindowT: f.parryWindowT, dashCdT: f.dashCdT, charmUsed: f.charmUsed,
            bossHp: f.boss.hp, bossMaxHp: f.boss.maxHp, bossX: f.boss.x, bossState: f.boss.state, bossStateT: f.boss.stateT,
            bossMoveId: f.boss.move?.id || null, bossMoveRed: !!f.boss.move?.red, bossPosture: f.boss.posture,
            bossPhase: f.boss.phase, bossExposedT: f.boss.exposedT,
            cinematicT: f.cinematicT, cinematicKind: f.cinematicKind, supportCharge: f.supportCharge, supportCount: f.supportCount,
            stats: f.stats, resultGrade: f.resultGrade, resultScore: f.resultScore,
            projectiles: f.projectiles.length, hazards: f.hazards.length,
          } : null,
          lastWinSummary: lastWinSummaryRef.current, resultInfo: resultInfoRef.current, finaleScore: c.finaleScore,
        }));
      },
      startSingle: (hId, bId, opts) => {
        setMode('single');
        buffsRef.current = (opts?.buffIds || []).slice();
        setOwnedBuffs(buffsRef.current);
        carryScoreRef.current = 0;
        dbgCtxRef.current.startFightNow(hId, bId, { buffIds: opts?.buffIds || [], rush: false, ai: opts?.ai, manual: opts?.manual });
      },
      startRush: (hId, opts) => {
        buffsRef.current = []; setOwnedBuffs([]);
        carryScoreRef.current = 0; setCarryScore(0);
        carryHpRef.current = undefined; setCarryHp(undefined);
        setHeroId(hId); heroRef.current = hId;
        if (opts?.skipStory) {
          dbgCtxRef.current.startFightNow(hId, BOSSES[0].id, { buffIds: [], rush: true, stage: 0, score: 0, manual: opts?.manual });
        } else {
          dbgCtxRef.current.startScript(IR_PROLOGUE, () => dbgCtxRef.current.startFightNow(hId, BOSSES[0].id, { buffIds: [], rush: true, stage: 0, score: 0 }));
        }
      },
      startBossNow: (hId, bId, opts) => {
        const rush = opts?.rush ?? false;
        const buffIds = opts?.buffIds ?? buffsRef.current;
        buffsRef.current = buffIds.slice();
        setOwnedBuffs(buffsRef.current);
        carryScoreRef.current = 0; setCarryScore(0);
        dbgCtxRef.current.startFightNow(hId, bId, { buffIds, rush, stage: opts?.stage ?? 0, score: 0, manual: opts?.manual, seed: opts?.seed });
      },
      setManualClock: (flag) => { manualClockRef.current = flag; },
      step: (frames) => {
        const f = fightRef.current;
        if (f && viewRef.current === 'fight' && !pauseRef.current) dbgCtxRef.current.processStepAndFx(f, Math.max(0, Math.min(20000, frames)));
      },
      press: (action) => { dbgCtxRef.current.pushPress(action); },
      hold: (dir, down) => { heldRef.current[dir] = down; },
      setAi: (flag) => { setAiEnabled(flag); aiRef.current = flag; botMemRef.current = createBotMemory(777); dbgCtxRef.current.forceHud(); },
      setRes: (qi, shaqi, support) => {
        const f = fightRef.current;
        if (!f) return;
        f.qi = Math.max(0, Math.min(100, qi));
        if (shaqi !== undefined) f.shaqi = Math.max(0, Math.min(100, shaqi));
        if (support !== undefined) f.supportCharge = Math.max(0, Math.min(100, support));
        dbgCtxRef.current.forceHud();
      },
      togglePause: (flag) => {
        const np = flag !== undefined ? flag : !pauseRef.current;
        pauseRef.current = np; setShowPause(np);
        if (np) dbgCtxRef.current.clearAllInputs();
        dbgCtxRef.current.forceHud();
      },
      skipScript: () => dbgCtxRef.current.finishScript(),
      nextScript: () => dbgCtxRef.current.nextScriptLine(),
      pickBuff: (buffId) => dbgCtxRef.current.pickBuff(buffId),
      retryFight: () => {
        const f = fightRef.current;
        if (!f) return;
        const isRush = dbgCtxRef.current.mode === 'rush';
        dbgCtxRef.current.startFightNow(f.hero.id, f.boss.def.id, { buffIds: buffsRef.current, rush: isRush, stage: rushStageRef.current, hp: undefined, score: isRush ? carryScoreRef.current : 0 });
      },
      goHome: () => dbgCtxRef.current.goHome(),
      closeIr: () => { irStopDrums(); dbgCtxRef.current.onClose(); },
    };
    window.__irDebug = api;
    return () => { if (window.__irDebug === api) delete window.__irDebug; };
  }, []);

  // ---------------- 视图渲染 ----------------
  const renderScript = () => {
    const line = curLine || { speaker: 'narrator' as const, text: '' };
    const done = typedCount >= line.text.length;
    const txt = done ? line.text : line.text.slice(0, typedCount);
    const meta = line.speaker === 'elaina' ? { name: '伊蕾娜（入画神魂）', color: '#1d4ed8', avatar: 'art/face_elaina_smile.jpg' }
      : line.speaker === 'frieren' ? { name: '芙莉莲（入画精灵）', color: '#3f6212', avatar: 'art/face_frieren.jpg' }
      : line.speaker === 'sage' ? { name: '墨境画灵 · 无名之声', color: '#991b1b', avatar: 'art/ir_key.jpg' }
      : { name: '长卷纪事', color: '#3f3f46', avatar: null };
    return (
      <div className="ir-script-wrap" data-testid="ir-script-stage">
        <div className="ir-scroll-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid #1b1b1e', paddingBottom: 12, marginBottom: 18 }}>
            <span className="ir-seal">六十六日录 · 长卷入画</span>
            <span style={{ fontSize: 13, color: '#52525b' }}>{scriptIdx + 1} / {scriptLines.length}（空格 / 点击继续 · Esc 跳过本段）</span>
          </div>
          <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
            {meta.avatar ? (
              <img src={assetUrl(meta.avatar)} alt={meta.name} style={{ width: 110, height: 110, objectFit: 'cover', borderRadius: '50%', border: '3px solid #1b1b1e', flexShrink: 0 }} />
            ) : (
              <div style={{ width: 92, height: 92, borderRadius: '50%', background: '#1b1b1e', color: '#f7f2e7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38, flexShrink: 0, fontFamily: 'serif' }}>墨</div>
            )}
            <div style={{ flex: 1, cursor: 'pointer' }} data-testid="ir-script-box" onClick={nextScriptLine}>
              <div style={{ fontWeight: 900, fontSize: 20, color: meta.color, marginBottom: 10 }}>{meta.name}</div>
              <p style={{ fontSize: 18, lineHeight: 1.95, minHeight: 110, margin: 0, color: '#1c1917' }} data-testid="ir-script-text">{txt}</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button className="ir-btn" onClick={(e) => { e.stopPropagation(); finishScript(); }} data-testid="ir-script-skip">跳过剧情</button>
                <button className="ir-btn red" onClick={(e) => { e.stopPropagation(); nextScriptLine(); }} data-testid="ir-script-next">{scriptIdx === scriptLines.length - 1 && done ? '入画！' : '继续'} <ChevronRight size={15} /></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHome = () => {
    const loreB = getBoss(selBossId) || BOSSES[0];
    const lore = BOSS_LORE[loreB.id] || BOSS_LORE[BOSSES[0].id];
    return (
    <div data-testid="ir-home">
      <div className="ir-hero-banner" style={{ backgroundImage: `url(${assetUrl('art/ir_key.jpg')})` }}>
        <div className="ir-hero-banner-shade" />
        <div className="ir-hero-inner">
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="ir-seal">第 13 弹 · 水墨武侠动作</span>
            <span className="ir-pill">致敬 2026.10.29《影之刃零》发售 & TGA 最佳动作游戏</span>
          </div>
          <h1 className="ir-title-main">墨火无间 · 武林极道试炼</h1>
          <p style={{ maxWidth: 660, lineHeight: 1.85, fontSize: 15, color: '#27272a', margin: '0 0 14px' }}>
            伊蕾娜与芙莉莲被一幅东方神秘水墨长卷《六十六日录》吸入画中！魂魄附于三位画卷剑客之身，破熔炉、竹海、剑阁、古祠、绝顶五境高手——<b>杀气攒刀、弹反拼刀、架势破甲处决、红光危招看破</b>，在一招一式的留白与朱砂里打出最漂亮的江湖！
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            <span className="ir-pill">杀气资源攻防一体</span>
            <span className="ir-pill">白锋弹反 / 红光「危」看破</span>
            <span className="ir-pill">飞剑反弹 · 架势处决</span>
            <span className="ir-pill">竹亭茶寮 · 肉鸽 12 心法</span>
            <span className="ir-pill">AI 剑客观战演示</span><span className="ir-pill" style={{ borderColor: '#0891b2', color: '#0e7490' }}>E 画外支援 · 双魔女合体奥义</span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="ir-btn red" style={{ fontSize: 16, padding: '11px 24px' }} onClick={() => {
              irUnlock(); playIrSfx('click');
              buffsRef.current = []; setOwnedBuffs([]);
              carryScoreRef.current = 0; setCarryScore(0);
              carryHpRef.current = undefined; setCarryHp(undefined);
              setMode('rush');
              startScript(IR_PROLOGUE, () => startFightNow(heroRef.current, BOSSES[0].id, { buffIds: [], rush: true, stage: 0, score: 0 }));
            }} data-testid="ir-hero-rush"><Flame size={17} /> 极道五境 · 开启肉鸽连战</button>
            <button className="ir-btn ink" onClick={() => {
              irUnlock(); playIrSfx('click');
              setMode('single');
              startFightNow(heroRef.current, selBossRef.current, { buffIds: [], rush: false, score: 0 });
            }} data-testid="ir-hero-single"><Swords size={16} /> 直接单挑所选 Boss</button>
            <button className="ir-btn" onClick={() => {
              irUnlock(); playIrSfx('click');
              setMode('single');
              startFightNow(heroRef.current, selBossRef.current, { buffIds: [], rush: false, score: 0, ai: true });
            }} data-testid="ir-hero-watch"><Sparkles size={16} /> AI 剑客水墨观战演示</button>
            <span className="ir-pill">五境全通次数：<b>{save.rushClears}</b></span>
          </div>
        </div>
      </div>

      <div className="ir-wrap">
        <h3 className="ir-sec-title">一、择剑 · 选择入画侠客</h3>
        <div className="ir-hero-grid">
          {HEROES.map((h) => (
            <button key={h.id} className={`ir-hero-pick ${heroId === h.id ? 'selected' : ''}`} onClick={() => { setHeroId(h.id); heroRef.current = h.id; updateSave({ lastHero: h.id }); playIrSfx('click'); }} data-testid={`ir-hero-select-${h.id}`} data-selected={heroId === h.id ? '1' : '0'}>
              <img className="ir-hero-pic" src={assetUrl(h.portrait)} alt={h.name} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 22, fontWeight: 900 }}>{h.name}</span>
                  <span className="ir-seal" style={{ background: h.color, fontSize: 10.5, padding: '2px 6px' }}>{h.title.split(' · ')[0]}</span>
                </div>
                <div style={{ fontSize: 12.5, color: '#52525b', margin: '4px 0' }}>{h.weapon} · 生命 {h.baseHp} · 移速 {h.speed}</div>
                <div style={{ fontSize: 12.5, lineHeight: 1.55, color: '#3f3f46' }}>{h.desc}</div>
                <div style={{ fontSize: 12, color: '#991b1b', fontWeight: 700, marginTop: 6 }}>★ {h.passiveText}</div>
                <div style={{ fontSize: 11.5, color: '#6d28d9', fontWeight: 700, marginTop: 3 }}>奥义：{h.ultName}</div>
              </div>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h3 className="ir-sec-title" style={{ margin: 0 }}>二、试剑 · 五境 Boss 谱</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="ir-btn" onClick={() => { setShowCodex(true); playIrSfx('click'); }} data-testid="ir-codex-btn"><BookOpen size={15} /> 剑谱招式图鉴</button>
            <button className="ir-btn" onClick={() => setShowHelp(true)} data-testid="ir-help-btn-home"><HelpCircle size={15} /> 操作与心法指南</button>
          </div>
        </div>
        <div className="ir-boss-grid">
          {BOSSES.map((b) => {
            const selected = selBossId === b.id;
            const rec = save.records[b.id];
            return (
              <div key={b.id} className={`ir-card ir-boss-card ${selected ? 'selected' : ''}`} onClick={() => { setSelBossId(b.id); selBossRef.current = b.id; playIrSfx('click'); }} data-testid={`ir-boss-card-${b.id}`} data-selected={selected ? '1' : '0'}>
                <div className="ir-boss-img-box">
                  <img className="ir-boss-img" src={assetUrl(b.bg)} alt={b.name} />
                  <img className="ir-boss-portrait-fg" src={assetUrl(b.portrait)} alt={b.title} />
                  <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 6 }}>
                    <span className="ir-seal">第 {['一', '二', '三', '四', '五'][b.index]} 境</span>
                    {rec && <span className="ir-pill" style={{ background: '#fef3c7', borderColor: '#b45309', color: '#92400e' }}>{rec.bestGrade} 级</span>}
                  </div>
                </div>
                <div style={{ padding: 12 }}>
                  <div style={{ fontSize: 19, fontWeight: 900 }}>{b.title}</div>
                  <div style={{ fontSize: 12, color: '#991b1b', fontWeight: 700, margin: '2px 0 6px' }}>HP {b.hp} · 「{b.epithet}」</div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.6, color: '#44403c', minHeight: 60 }}>{b.counterTip}</div>
                  {rec && <div style={{ fontSize: 11.5, color: '#57534e', marginTop: 6 }}>最佳 {rec.bestGrade} · 最快 {rec.bestTimeSec}s · 胜 {rec.wins} 次</div>}
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <button className="ir-btn ink" style={{ flex: 1, fontSize: 12.5, padding: '6px 8px' }} onClick={(e) => { e.stopPropagation(); startFightNow(heroId, b.id, { buffIds: [], rush: false, score: 0 }); }} data-testid={`ir-fight-boss-${b.id}`}><Swords size={13} /> 立即单挑</button>
                    <button className="ir-btn" style={{ fontSize: 12.5, padding: '6px 8px' }} onClick={(e) => { e.stopPropagation(); startFightNow(heroId, b.id, { buffIds: [], rush: false, score: 0, ai: true }); }} data-testid={`ir-watch-boss-${b.id}`} title="AI 自动对战演示">AI 观战</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* 影境人物志：选中 Boss 的小传与伊蕾娜/芙莉莲双人批注手账 */}
        <div className="ir-card" style={{ marginTop: 20, background: 'linear-gradient(135deg, #f8f2e4, #ebe2cd)', borderColor: '#44403c' }} data-testid="ir-boss-lore" data-boss={loreB.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="ir-seal">影境人物志 · 观画人手账</span>
              <b style={{ fontSize: 18, fontFamily: '"STKaiti","KaiTi",serif' }}>{loreB.title} · 「{loreB.epithet}」</b>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {BOSSES.map((tb, idx) => (
                <button
                  key={tb.id}
                  className={`ir-btn ${tb.id === loreB.id ? 'red' : ''}`}
                  style={{ fontSize: 12, padding: '4px 10px', minHeight: 30 }}
                  onClick={() => { setSelBossId(tb.id); selBossRef.current = tb.id; playIrSfx('click'); }}
                  data-testid={`ir-lore-tab-${tb.id}`}
                >{['壹', '贰', '叁', '肆', '伍'][idx]} · {tb.name.split(' · ').pop()}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
            <div style={{ borderRight: '1px dashed rgba(68,64,60,0.35)', paddingRight: 16 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#991b1b', marginBottom: 8 }}>⚔️ 兵器与形制：{lore.weapon}</div>
              <p style={{ fontSize: 14, lineHeight: 1.85, color: '#292524', margin: 0, textAlign: 'justify' }} data-testid="ir-lore-story">{lore.story}</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'rgba(255,251,235,0.75)', padding: '10px 12px', borderRadius: 8, borderLeft: '3px solid #1d4ed8' }}>
                <img src={assetUrl('art/face_elaina_smile.jpg')} alt="伊蕾娜" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #1b1b1e', flexShrink: 0 }} />
                <div style={{ fontSize: 13, lineHeight: 1.7 }} data-testid="ir-lore-elaina"><b style={{ color: '#1d4ed8' }}>伊蕾娜朱批：</b>{lore.elaina}</div>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: 'rgba(255,251,235,0.75)', padding: '10px 12px', borderRadius: 8, borderLeft: '3px solid #65a30d' }}>
                <img src={assetUrl('art/face_frieren.jpg')} alt="芙莉莲" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #1b1b1e', flexShrink: 0 }} />
                <div style={{ fontSize: 13, lineHeight: 1.7 }} data-testid="ir-lore-frieren"><b style={{ color: '#3f6212' }}>芙莉莲旁批：</b>{lore.frieren}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="ir-card" style={{ marginTop: 22, background: '#e6decb' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <img src={assetUrl('art/face_elaina_smile.jpg')} alt="伊蕾娜" style={{ width: 54, height: 54, borderRadius: '50%', border: '2px solid #1b1b1e', objectFit: 'cover' }} />
            <div style={{ flex: 1, minWidth: 220 }}>
              <b style={{ color: '#991b1b' }}>伊蕾娜的入画手账：</b>
              <span style={{ fontSize: 13.5 }}>「后来发现，这卷《六十六日录》是从一个叫『影境』的东方世界漂来的——听说那边有个只剩六十六天性命的剑客『魂』，还有会跳舞的铁血狮子！芙莉莲说她想跟金瞳狮王学踩梅花桩，我觉得还是先练好弹反再说～」</span>
              <div style={{ marginTop: 8 }}><button className="ir-btn gold" style={{ fontSize: 12.5, padding: '5px 12px' }} onClick={() => { setShowPages(true); playIrSfx('click'); }} data-testid="ir-pages-btn-home">📖 翻阅《六十六日录》残页手账</button></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
  };

  const renderFight = () => {
    const f = fightRef.current;
    if (!f) return null;
    const b = f.boss;
    const heroHpPct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
    const bossHpPct = Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100));
    const isBroken = b.state === 'broken';
    const moveTag = b.move && (b.state === 'windup' || b.state === 'strike')
      ? (b.move.red ? `危 · ${b.move.name.replace(/（危）/g, '')}` : `白锋 · ${b.move.name}`)
      : isBroken ? '气绝破甲中' : b.state === 'stagger' ? '硬直破绽' : '';

    return (
      <div className="ir-fight-shell" data-testid="ir-fight-view">
        <div className="ir-fight-hud">
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 800, marginBottom: 4 }}>
              <span>{f.hero.name} · 生命</span>
              <span data-testid="ir-hero-hp-text">{Math.ceil(f.hp)} / {f.maxHp}</span>
            </div>
            <div className="ir-bar-outer"><div className="ir-bar-inner" style={{ width: `${heroHpPct}%`, background: heroHpPct > 35 ? 'linear-gradient(90deg,#16a34a,#84cc16)' : '#ef4444' }} data-testid="ir-hero-hp-bar" /></div>
            <div style={{ display: 'flex', gap: 8, marginTop: 6, alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: '#fca5a5', fontWeight: 700 }}>杀气</span>
              <div className="ir-bar-outer" style={{ height: 8, flex: 1 }}><div className="ir-bar-inner" style={{ width: `${f.shaqi}%`, background: 'linear-gradient(90deg,#dc2626,#f97316)' }} data-testid="ir-shaqi-bar" /></div>
              <span style={{ fontSize: 11.5, color: '#d8b4fe', fontWeight: 700 }}>剑意 {Math.floor(f.qi)}</span>
            </div>
            <div className="ir-bar-outer" style={{ height: 5, marginTop: 3 }}><div className="ir-bar-inner" style={{ width: `${f.qi}%`, background: '#c084fc' }} data-testid="ir-qi-bar" /></div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4, alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: '#67e8f9', fontWeight: 800, whiteSpace: 'nowrap' }}>星风</span>
              <div className="ir-bar-outer" style={{ height: 6, flex: 1 }}><div className="ir-bar-inner" style={{ width: `${f.supportCharge}%`, background: f.supportCharge >= 100 ? 'linear-gradient(90deg,#22d3ee,#818cf8,#fbbf24)' : 'linear-gradient(90deg,#0891b2,#38bdf8)' }} data-testid="ir-support-bar" /></div>
              <span style={{ fontSize: 10.5, fontWeight: 800, color: f.supportCharge >= 100 ? '#fde047' : '#a5f3fc', whiteSpace: 'nowrap' }} data-testid="ir-support-text">{f.supportCharge >= 100 ? '✦ 风葬可放 E' : `${Math.floor(f.supportCharge)}%`}</span>
            </div>
          </div>

          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ fontSize: 13, color: '#fde68a', fontWeight: 800 }}>
              {mode === 'rush' ? `极道连战 · 第 ${rushStage + 1} / 5 境` : '自由试剑 · 单挑切磋'} · <span data-testid="ir-fight-time">{f.timeSec.toFixed(1)}s</span>
            </div>
            <div style={{ margin: '6px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20, fontWeight: 900, color: f.style >= 60 ? '#fbbf24' : f.style >= 40 ? '#38bdf8' : '#f5efe3' }} data-testid="ir-style-text">{styleName(f.style)}</span>
              <div style={{ width: 110 }} className="ir-bar-outer"><div className="ir-bar-inner" style={{ width: `${f.style}%`, background: 'linear-gradient(90deg,#a3e635,#38bdf8,#fbbf24)' }} data-testid="ir-style-bar" /></div>
              {f.comboHits >= 2 && <span style={{ fontSize: 16, fontWeight: 900, color: '#fca5a5' }} data-testid="ir-combo-count">{f.comboHits} 连斩</span>}
            </div>
            <div style={{ fontSize: 11.5, color: '#a1a1aa' }}>累计得分 {Math.round(f.score)} · 已获秘卷 {buffsRef.current.length} 卷</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button className={`ir-btn ${aiEnabled ? 'gold' : ''}`} style={{ fontSize: 12, minHeight: 32, padding: '4px 10px' }} onClick={() => { setAiEnabled(!aiEnabled); aiRef.current = !aiEnabled; forceHud(); }} data-testid="ir-ai-btn" data-active={aiEnabled ? '1' : '0'} title="开启后由 AI 剑客自动接招弹反，可纯观赏">
                <Sparkles size={13} /> AI 剑客：{aiEnabled ? '开' : '关'}
              </button>
              <button className="ir-btn" style={{ fontSize: 12, minHeight: 32, padding: '4px 10px' }} onClick={() => setShowHelp(true)} data-testid="ir-fight-help"><HelpCircle size={13} /></button>
              <button className="ir-btn" style={{ fontSize: 12, minHeight: 32, padding: '4px 10px' }} onClick={() => { const np = !pauseRef.current; pauseRef.current = np; setShowPause(np); clearAllInputs(); }} data-testid="ir-pause-btn"><Pause size={13} /></button>
              <button className="ir-btn" style={{ fontSize: 12, minHeight: 32, padding: '4px 10px' }} onClick={goHome} data-testid="ir-exit-fight"><Home size={13} /> 退出</button>
            </div>
            <div style={{ fontSize: 11.5, color: '#d6d3d1' }}>左键/J 斩 · K 破势 · L/右键 弹反 · Space 瞬步 · W 轻功 · Q 奥义 · E 风葬支援</div>
          </div>
        </div>

        {/* Boss 血条与架势条 */}
        <div style={{ maxWidth: 1280, margin: '0 auto 8px', background: 'rgba(247,242,231,0.96)', border: '2px solid #1f1f23', borderRadius: 6, padding: '8px 14px' }} data-testid="ir-boss-hud">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, flexWrap: 'wrap', gap: 6 }}>
            <b style={{ fontSize: 15 }}>{b.def.title} {b.phase === 2 ? <span className="ir-seal" style={{ marginLeft: 6 }}>第贰相 · 狂暴</span> : <span className="ir-pill" style={{ marginLeft: 6, fontSize: 11 }}>第壹相</span>}</b>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              {moveTag && <span className="ir-seal" style={{ background: b.move?.red && b.state !== 'broken' ? '#dc2626' : b.move ? '#0e7490' : '#b45309' }} data-testid="ir-boss-move-tag">{moveTag}</span>}
              <span style={{ fontWeight: 800, color: '#991b1b' }} data-testid="ir-boss-hp-text">{Math.ceil(b.hp)} / {b.maxHp}</span>
            </div>
          </div>
          <div className="ir-bar-outer" style={{ marginTop: 5, background: '#d6d3d1', height: 14 }}>
            <div className="ir-bar-inner" style={{ width: `${bossHpPct}%`, background: b.phase === 2 ? 'linear-gradient(90deg,#991b1b,#ef4444)' : 'linear-gradient(90deg,#c0392b,#e67e22)' }} data-testid="ir-boss-hp-bar" />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5 }}>
            <span style={{ fontSize: 11.5, fontWeight: 800, color: isBroken ? '#b45309' : '#57534e' }}>架势</span>
            <div className="ir-bar-outer" style={{ height: 7, flex: 1, background: '#e7e5e4' }}><div className="ir-bar-inner" style={{ width: `${b.posture}%`, background: isBroken ? '#f59e0b' : '#b45309' }} data-testid="ir-posture-bar" /></div>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: isBroken ? '#b45309' : '#57534e' }} data-testid="ir-posture-text">{isBroken ? '破！可处决' : `${Math.round(b.posture)}%`}</span>
          </div>
        </div>

        <div className="ir-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={IR_W}
            height={IR_H}
            data-testid="ir-canvas"
            onContextMenu={(e) => { e.preventDefault(); }}
            onMouseDown={(e) => {
              e.preventDefault();
              if (pauseRef.current || helpRef.current) return;
              if (aiRef.current) { setAiEnabled(false); aiRef.current = false; }
              if (e.button === 0) pushPress('light');
              else if (e.button === 2) pushPress('parry');
            }}
          />

          {/* 全屏特写层 */}
          {f.cinematicT > 0 && (
            <div className="ir-cine-layer" style={{ backgroundImage: `url(${assetUrl(f.cinematicKind === 'support' ? 'art/ir_cut_support.jpg' : 'art/ir_cut_ink.jpg')})` }} data-testid="ir-cinematic" data-kind={f.cinematicKind || 'ult'}>
              <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '14px 42px', background: f.cinematicKind === 'support' ? 'rgba(8,18,32,0.86)' : 'rgba(15,15,18,0.82)', borderTop: `4px solid ${f.cinematicKind === 'support' ? '#22d3ee' : '#c0392b'}`, borderBottom: `4px solid ${f.cinematicKind === 'support' ? '#22d3ee' : '#c0392b'}`, transform: 'skewX(-8deg)', boxShadow: f.cinematicKind === 'support' ? '0 0 44px rgba(34,211,238,0.45)' : undefined }}>
                <div style={{ color: f.cinematicKind === 'support' ? '#67e8f9' : '#fbbf24', fontSize: 16, fontWeight: 900, letterSpacing: 4, marginBottom: 6 }}>
                  {f.cinematicKind === 'execute' ? '破甲 · 一击处决' : f.cinematicKind === 'kill' ? '终式 · 墨断山河' : f.cinematicKind === 'support' ? '画外支援 · 伊蕾娜 × 芙莉莲 合体奥义' : '奥义 · 剑意爆发'}
                </div>
                <div style={{ color: '#fffbeb', fontSize: 'clamp(26px, 4.2vw, 52px)', fontWeight: 900, fontFamily: '"STKaiti","KaiTi","Noto Serif SC",serif', letterSpacing: 4 }} data-testid="ir-cinematic-title">
                  {f.cinematicKind === 'execute' ? '处决 · 墨断山河' : f.cinematicKind === 'kill' ? `${f.hero.name} · 一剑定乾坤` : f.cinematicKind === 'support' ? '千风星涡 · 风葬星河' : f.hero.ultName}
                </div>
              </div>
              {f.cinematicKind === 'support' && (
                <div style={{ position: 'relative', zIndex: 2, marginTop: 18, background: 'rgba(8,18,32,0.82)', border: '1.5px solid rgba(103,232,249,0.65)', borderRadius: 999, padding: '8px 24px', color: '#ecfeff', fontSize: 'clamp(12px, 1.35vw, 16px)', fontWeight: 700, letterSpacing: 1, textAlign: 'center' }} data-testid="ir-support-quote">
                  <span style={{ color: '#93c5fd' }}>伊蕾娜：「芙莉莲小姐，把这片墨海借风掀开吧！」</span>
                  <span style={{ margin: '0 10px', color: '#67e8f9' }}>✦</span>
                  <span style={{ color: '#e2e8f0' }}>芙莉莲：「嗯，魔力的话，我还是很拿手的。」</span>
                </div>
              )}
            </div>
          )}

          {/* 破防处决浮窗按钮 */}
          {isBroken && f.cinematicT <= 0 && (
            <button className="ir-exec-float" onClick={() => { performExecution(f); forceHud(); }} data-testid="ir-execute-btn">
              ⚔️ 破！点击处决（快捷键 R）
            </button>
          )}

          {/* Boss 开场/二阶段台词气泡 + 伊蕾娜芙莉莲观战解说（特写演出期间隐藏） */}
          {f.cinematicT > 0 ? null : b.state === 'intro' || (f.phaseBannerT > 0 && b.phase === 2) ? (
            <div className="ir-speech-bubble" data-testid="ir-boss-quote">
              <div style={{ fontSize: 30 }}>{b.def.title.includes('狮') ? '🦁' : b.def.title.includes('赤炼') ? '🔥' : '🗡️'}</div>
              <div style={{ fontSize: 13, lineHeight: 1.55, color: '#1c1917' }}>
                <b style={{ color: b.def.color }}>{b.def.name}：</b>{b.phase === 2 && f.phaseBannerT > 0 ? b.def.quotePhase2 : b.def.quoteIntro}
              </div>
            </div>
          ) : (
            <div className="ir-speech-bubble" style={{ opacity: 0.9 }} data-testid="ir-companion-tip">
              <img src={assetUrl('art/face_elaina.jpg')} alt="伊蕾娜" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
              <div style={{ fontSize: 12, lineHeight: 1.5 }}>
                {b.state === 'windup' && b.move?.red ? '⚠️ 红光「危」来了！不能弹反——快用【瞬步 Space】或【跳跃 W】躲开，躲开就有【看破】硬直奖励！'
                  : b.state === 'windup' ? '看到白锋剑芒了！等刀快落到身上时按【L / 鼠标右键】弹反，弹中就能削一大格架势！'
                  : isBroken ? '太好了，架势打空了！快按【R】或者点上方金按钮处决他！'
                  : '弹反削架势、重击破势也削架势，把架势条打满就能处决！'}
              </div>
            </div>
          )}
        </div>

        {/* 触屏 / 鼠标操作台 */}
        <div className="ir-touch-pad" data-testid="ir-touch-pad">
          <div className="ir-pad-group">
            <button className="ir-tbtn" onPointerDown={(e) => { e.preventDefault(); heldRef.current.left = true; }} onPointerUp={() => { heldRef.current.left = false; }} onPointerLeave={() => { heldRef.current.left = false; }} data-testid="ir-btn-left">←<small>左移 A</small></button>
            <button className="ir-tbtn" onPointerDown={(e) => { e.preventDefault(); heldRef.current.right = true; }} onPointerUp={() => { heldRef.current.right = false; }} onPointerLeave={() => { heldRef.current.right = false; }} data-testid="ir-btn-right">→<small>右移 D</small></button>
            <button className="ir-tbtn" onPointerDown={(e) => { e.preventDefault(); pushPress('jump'); }} data-testid="ir-btn-jump"><Wind size={15} /><small>轻功 W</small></button>
            <button className="ir-tbtn dash" onPointerDown={(e) => { e.preventDefault(); pushPress('dash'); }} data-testid="ir-btn-dash">💨<small>瞬步 Space</small></button>
          </div>
          <div className="ir-pad-group">
            <button className="ir-tbtn dark" style={{ background: '#1f1f23', color: '#fff' }} onPointerDown={(e) => { e.preventDefault(); if (aiRef.current) { setAiEnabled(false); aiRef.current = false; } pushPress('light'); }} data-testid="ir-btn-light">斩<small>轻击 J / 左键</small></button>
            <button className="ir-tbtn dark" style={{ background: '#ea580c', color: '#fff', borderColor: '#7c2d12' }} onPointerDown={(e) => { e.preventDefault(); if (aiRef.current) { setAiEnabled(false); aiRef.current = false; } pushPress('heavy'); }} data-testid="ir-btn-heavy">破<small>重击 K</small></button>
            <button className="ir-tbtn parry" style={{ minWidth: 88, minHeight: 62 }} onPointerDown={(e) => { e.preventDefault(); if (aiRef.current) { setAiEnabled(false); aiRef.current = false; } pushPress('parry'); }} data-testid="ir-btn-parry">🛡️ 弹反<small>L / 右键</small></button>
            <button className={'ir-tbtn ult' + (f.qi >= 100 ? ' dark' : '')} onPointerDown={(e) => { e.preventDefault(); pushPress('ult'); }} data-testid="ir-btn-ult" style={f.qi >= 100 ? { background: '#dc2626', color: '#fff', boxShadow: '0 0 16px rgba(220,38,38,0.6)' } : undefined}>✦<small>奥义 Q ({Math.floor(f.qi)})</small></button>
            <button className={'ir-tbtn' + (f.supportCharge >= 100 ? ' dark' : '')} onPointerDown={(e) => { e.preventDefault(); pushPress('support'); }} data-testid="ir-btn-support" title="星风共鸣满 100 时呼唤画外伊蕾娜与芙莉莲释放合体奥义【风葬星河】" style={f.supportCharge >= 100 ? { background: 'linear-gradient(135deg,#0891b2,#4f46e5)', color: '#fff', borderColor: '#155e75', boxShadow: '0 0 16px rgba(34,211,238,0.65)', minWidth: 96 } : { background: '#ecfeff', borderColor: '#67e8f9', color: '#155e75', minWidth: 96 }}>🌪️ 支援<small>E · 风葬 {Math.floor(f.supportCharge)}%</small></button>
          </div>
        </div>

        {/* 暂停弹窗 */}
        {showPause && (
          <div className="ir-modal-mask" data-testid="ir-pause-modal">
            <div className="ir-modal" style={{ maxWidth: 560, textAlign: 'center' }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 26, fontFamily: '"STKaiti","KaiTi",serif' }}>收剑入鞘 · 小憩片刻</h3>
              <p style={{ color: '#57534e', fontSize: 13.5 }}>当前对手：{b.def.title}（生命 {Math.ceil(b.hp)}/{b.maxHp}）<br />克制要诀：{b.def.counterTip}</p>
              {buffsRef.current.length > 0 && (
                <div style={{ margin: '12px 0', display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {buffsRef.current.map((id) => { const bd = getBuff(id); return bd ? <span key={id} className="ir-pill" style={{ borderColor: bd.color }}>{bd.icon} {bd.name}</span> : null; })}
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
                <button className="ir-btn red" onClick={() => { setShowPause(false); pauseRef.current = false; }} data-testid="ir-resume-btn">▶ 继续战斗</button>
                <button className="ir-btn" onClick={() => startFightNow(heroRef.current, b.def.id, { buffIds: buffsRef.current, rush: mode === 'rush', stage: rushStageRef.current, score: mode === 'rush' ? carryScoreRef.current : 0 })} data-testid="ir-restart-boss-btn"><RotateCcw size={14} /> 重打本 Boss</button>
                <button className="ir-btn gold" onClick={() => { setAiEnabled(true); aiRef.current = true; setShowPause(false); pauseRef.current = false; }} data-testid="ir-pause-ai-btn"><Sparkles size={14} /> 让 AI 剑客接管</button>
                <button className="ir-btn ink" onClick={goHome} data-testid="ir-pause-quit-btn"><Home size={14} /> 退出画卷</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderTea = () => {
    const lastB = lastWinSummary ? getBoss(lastWinSummary.bossId) : BOSSES[rushStage];
    const stageIdx = Math.min(3, rushStage);
    const usedSupport = (lastWinSummary?.supports || 0) > 0;
    const variants = [TEA_COMMENTS[stageIdx], ...(TEA_COMMENTS_EXTRA[stageIdx] || [])].filter((v) => Array.isArray(v) && v.length >= 3);
    const comments = usedSupport ? (TEA_SUPPORT_BONUS[stageIdx] || TEA_COMMENTS[stageIdx]) : (variants[teaVariant % Math.max(1, variants.length)] || TEA_COMMENTS[0]);
    return (
      <div className="ir-tea-wrap" data-testid="ir-tea">
        <div className="ir-tea-grid">
          <div className="ir-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, background: '#1f1f23', color: '#f7f2e7' }}>
            <div>
              <div className="ir-seal">第 {['一', '二', '三', '四'][rushStage]} 境已破 · 竹亭煮茶</div>
              <h2 style={{ margin: '8px 0 4px', fontSize: 30, fontFamily: '"STKaiti","KaiTi",serif' }}>击败 {lastB.title} · 评级 {lastWinSummary?.grade}</h2>
              <div style={{ fontSize: 13.5, color: '#d6d3d1' }}>用时 {lastWinSummary?.timeSec.toFixed(1)}s · 弹反 {lastWinSummary?.parries} 次 · 处决 {lastWinSummary?.executions} 次 · 下一场生命已恢复 42% 至 {carryHp} / 上限！</div>
            </div>
            <div style={{ fontSize: 46, fontWeight: 900, color: '#fbbf24', fontFamily: '"STKaiti","KaiTi",serif' }}>{lastWinSummary?.grade}</div>
          </div>

          <div className="ir-card" style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 20 }}>☕ 亭中观剑录 · 伊蕾娜与芙莉莲的茶歇点评</h3>
              {usedSupport && <span className="ir-seal" style={{ background: '#0891b2' }} data-testid="ir-tea-support-badge">✦ 触发过风葬星河 · 画外支援追加特别篇</span>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {comments.map((c, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', background: '#f1ebdd', padding: '8px 12px', borderRadius: 8 }}>
                  <img src={assetUrl(i === 1 ? 'art/face_frieren.jpg' : 'art/face_elaina_smile.jpg')} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #1b1b1e' }} />
                  <div style={{ fontSize: 14, lineHeight: 1.6 }}>
                    <b style={{ color: i === 1 ? '#3f6212' : '#1d4ed8', marginRight: 8 }}>{i === 1 ? '芙莉莲' : '伊蕾娜'}：</b>{c}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <h3 className="ir-sec-title" style={{ marginTop: 24 }}>📜 选择一卷「心法秘卷」（三选一 · 强化后续剑招）</h3>
          <div className="ir-buff-grid">
            {buffChoices.map((bid, idx) => {
              const bd = getBuff(bid);
              if (!bd) return null;
              return (
                <button key={bid} className="ir-buff-card" onClick={() => pickBuff(bid)} data-testid={`ir-buff-card-${bid}`} data-slot={idx}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <span style={{ fontSize: 40 }}>{bd.icon}</span>
                    <span className="ir-seal" style={{ background: bd.color }}>秘卷 · 第{['一', '二', '三'][idx]}签</span>
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 900, marginBottom: 8, fontFamily: '"STKaiti","KaiTi",serif' }}>{bd.name}</div>
                  <p style={{ fontSize: 14, lineHeight: 1.75, color: '#27272a', margin: '0 0 12px' }}>{bd.desc}</p>
                  <div style={{ fontSize: 13, color: '#991b1b', fontStyle: 'italic' }}>{bd.flavor}</div>
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 700 }}>已修心法：</span>
            {buffsRef.current.length === 0 ? <span style={{ fontSize: 12.5, color: '#78716c' }}>（尚未修习秘卷）</span> :
              buffsRef.current.map((id) => { const b = getBuff(id); return b ? <span key={id} className="ir-pill" style={{ borderColor: b.color }}>{b.icon} {b.name}</span> : null; })}
          </div>
        </div>
      </div>
    );
  };

  const renderResult = () => {
    const ri = resultInfo;
    if (!ri) return null;
    const b = getBoss(ri.bossId);
    return (
      <div className="ir-script-wrap" data-testid="ir-result" data-won={ri.won ? '1' : '0'}>
        <div className="ir-scroll-box" style={{ textAlign: 'center', maxWidth: 820 }}>
          <div className="ir-seal" style={{ background: ri.won ? '#c0392b' : '#3f3f46' }}>{ri.won ? '试剑功成 · 名动江湖' : '剑折墨散 · 胜败乃兵家常事'}</div>
          <h2 style={{ fontSize: 38, margin: '14px 0 6px', fontFamily: '"STKaiti","KaiTi",serif' }}>
            {ri.won ? `力破 · ${b.title}` : `惜败于 · ${b.title}`}
          </h2>
          <p style={{ color: '#57534e', fontSize: 14 }}>{ri.won ? b.quoteDefeat : b.quoteIntro}</p>
          <div style={{ fontSize: 76, fontWeight: 900, color: ri.won ? '#b45309' : '#71717a', fontFamily: '"STKaiti","KaiTi",serif', margin: '8px 0' }} data-testid="ir-result-grade">{ri.grade}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, margin: '16px 0 22px' }}>
            <div className="ir-card" style={{ padding: 12 }}><div style={{ fontSize: 12, color: '#78716c' }}>总得分</div><b style={{ fontSize: 22 }} data-testid="ir-result-score">{ri.score}</b></div>
            <div className="ir-card" style={{ padding: 12 }}><div style={{ fontSize: 12, color: '#78716c' }}>用时</div><b style={{ fontSize: 22 }}>{ri.timeSec.toFixed(1)}s</b></div>
            <div className="ir-card" style={{ padding: 12 }}><div style={{ fontSize: 12, color: '#78716c' }}>弹反 / 反弹</div><b style={{ fontSize: 22 }}>{ri.parries} / {ri.reflects}</b></div>
            <div className="ir-card" style={{ padding: 12 }}><div style={{ fontSize: 12, color: '#78716c' }}>受击 / 处决</div><b style={{ fontSize: 22 }}>{ri.hitsTaken} / {ri.executions}</b></div>
          </div>

          {!ri.won && (
            <div className="ir-card" style={{ background: '#fef3c7', borderColor: '#b45309', textAlign: 'left', marginBottom: 20, fontSize: 14, lineHeight: 1.75 }}>
              <b style={{ color: '#92400e' }}>破敌锦囊 · {b.title}：</b>{b.counterTip}
              <div style={{ marginTop: 6, color: '#1c1917' }}>💡 小贴士：不想反复受虐也可以开启【AI 剑客】观看高手过招偷学节奏，或点「本战 AI 代打」直接看这招怎么接！</div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {!ri.won ? (
              <>
                <button className="ir-btn red" style={{ fontSize: 15, padding: '10px 20px' }} onClick={() => {
                  startFightNow(heroRef.current, b.id, { buffIds: buffsRef.current, rush: mode === 'rush', stage: rushStageRef.current, hp: undefined, score: mode === 'rush' ? carryScoreRef.current : 0 });
                }} data-testid="ir-retry-fight"><RotateCcw size={16} /> 满血重试本 Boss（保留秘卷）</button>
                <button className="ir-btn gold" onClick={() => {
                  startFightNow(heroRef.current, b.id, { buffIds: buffsRef.current, rush: mode === 'rush', stage: rushStageRef.current, hp: undefined, score: mode === 'rush' ? carryScoreRef.current : 0, ai: true });
                }} data-testid="ir-ai-carry-btn"><Sparkles size={16} /> 本战 AI 剑客代打示范</button>
                {mode === 'rush' && (
                  <button className="ir-btn" onClick={() => {
                    buffsRef.current = []; setOwnedBuffs([]);
                    startFightNow(heroRef.current, BOSSES[0].id, { buffIds: [], rush: true, stage: 0, score: 0 });
                  }} data-testid="ir-restart-rush">从第一境重开连战</button>
                )}
              </>
            ) : (
              <button className="ir-btn red" style={{ fontSize: 15, padding: '10px 22px' }} onClick={() => startFightNow(heroRef.current, b.id, { buffIds: buffsRef.current, rush: false, score: 0 })} data-testid="ir-play-again-single">再战一场</button>
            )}
            <button className="ir-btn ink" onClick={goHome} data-testid="ir-result-home"><Home size={16} /> 返回画卷大厅</button>
          </div>
        </div>
      </div>
    );
  };

  const renderFinale = () => (
    <div className="ir-script-wrap" style={{ backgroundImage: `linear-gradient(rgba(236,229,213,0.88), rgba(236,229,213,0.92)), url(${assetUrl('art/ir_key.jpg')})`, backgroundSize: 'cover', backgroundPosition: 'center' }} data-testid="ir-finale">
      <div className="ir-scroll-box" style={{ textAlign: 'center', maxWidth: 900 }}>
        <span className="ir-seal" style={{ fontSize: 14, padding: '6px 14px' }}>极道五境 · 全破出画</span>
        <h2 style={{ fontSize: 44, fontFamily: '"STKaiti","KaiTi",serif', margin: '16px 0 8px' }}>六十六日尽 · 一笔出江湖</h2>
        <div style={{ fontSize: 26, fontWeight: 900, color: '#b45309', marginBottom: 18 }}>本轮极道总分：{finaleScore}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 8, margin: '16px 0 20px' }} className="ir-finale-bosses">
          {BOSSES.map((b) => (
            <div key={b.id} className="ir-card" style={{ padding: 8, textAlign: 'center' }}>
              <img src={assetUrl(b.portrait)} alt={b.name} style={{ width: '100%', height: 110, objectFit: 'contain' }} />
              <div style={{ fontSize: 13, fontWeight: 800 }}>{b.name}</div>
              <div style={{ fontSize: 11, color: '#16a34a', fontWeight: 700 }}>✓ 已折服</div>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 15, color: '#44403c', lineHeight: 1.85 }}>五境皆破，画卷重启！你的每一招弹反与看破，都已经写进了这幅《六十六日录》的新一页。</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
          <button className="ir-btn red" style={{ fontSize: 15, padding: '11px 24px' }} onClick={() => {
            buffsRef.current = []; setOwnedBuffs([]); carryScoreRef.current = 0;
            startScript(IR_PROLOGUE, () => startFightNow(heroRef.current, BOSSES[0].id, { buffIds: [], rush: true, stage: 0, score: 0 }));
          }} data-testid="ir-finale-again"><Flame size={16} /> 再闯一次极道五境</button>
          <button className="ir-btn ink" onClick={goHome} data-testid="ir-finale-home"><Home size={16} /> 回到画卷大厅</button>
        </div>
      </div>
    </div>
  );

  const moveBadge = (m: BossMoveDef) => m.red ? <span className="ir-seal" style={{ background: '#dc2626' }}>红光 · 危（不可弹）</span> : <span className="ir-seal" style={{ background: '#0e7490' }}>白锋 · 可弹反</span>;

  const rootNode = (
    <div className="ir-root" data-testid="ir-root" data-view={view}>
      {view !== 'fight' && (
        <div className="ir-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 900 }}>
            <span style={{ fontSize: 24, fontFamily: '"STKaiti","KaiTi",serif' }}>墨火无间</span>
            <span style={{ fontSize: 12, color: '#78716c', fontWeight: 600 }}>INK RUSH · 武林极道试炼</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {view !== 'home' && <button className="ir-btn" onClick={goHome} data-testid="ir-nav-home"><Home size={14} /> 大厅</button>}
            <button className="ir-btn gold" onClick={() => { setShowPages(true); playIrSfx('click'); }} data-testid="ir-pages-btn"><BookOpen size={14} /> 残页 {IR_LORE_PAGES.filter((p) => isIrPageUnlocked(p, save.unlockedLore)).length}/{IR_LORE_PAGES.length}</button>
            <button className="ir-btn" onClick={() => { setShowCodex(true); playIrSfx('click'); }} data-testid="ir-codex-top"><BookOpen size={14} /> 剑谱</button>
            <button className="ir-btn" onClick={() => setShowHelp(true)} data-testid="ir-help-btn"><HelpCircle size={14} /> 指南</button>
            <button className="ir-btn" onClick={() => { const m = !muted; irSetMuted(m); setMuted(m); }} data-testid="ir-mute-btn">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button className="ir-btn" onClick={() => { irStopDrums(); onClose(); }} data-testid="ir-close-top" title="关闭"><X size={17} /></button>
          </div>
        </div>
      )}

      {view === 'home' && renderHome()}
      {view === 'script' && renderScript()}
      {view === 'fight' && renderFight()}
      {view === 'tea' && renderTea()}
      {view === 'result' && renderResult()}
      {view === 'finale' && renderFinale()}

      {/* 剑谱 Boss 招式图鉴弹窗 */}
      {showCodex && (
        <div className="ir-modal-mask" onClick={() => setShowCodex(false)} data-testid="ir-codex-mask">
          <div className="ir-modal" onClick={(e) => e.stopPropagation()} data-testid="ir-codex-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 24, fontFamily: '"STKaiti","KaiTi",serif' }}>📖 五境剑谱 · Boss 招式全解</h3>
              <button className="ir-btn" onClick={() => setShowCodex(false)} data-testid="ir-codex-close"><X size={15} /> 关闭</button>
            </div>
            <p style={{ fontSize: 13.5, color: '#57534e', marginTop: 0 }}>记住一句话：<b style={{ color: '#0e7490' }}>白锋剑芒可弹反</b>，<b style={{ color: '#dc2626' }}>朱红「危」字不可弹（用瞬步无敌或轻功跳跃躲开，躲开触发【看破】硬直）</b>。</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {BOSSES.map((b) => (
                <div key={b.id} className="ir-card" style={{ background: '#f2ecdd' }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <img src={assetUrl(b.portrait)} alt={b.name} style={{ width: 74, height: 90, objectFit: 'contain' }} />
                    <div>
                      <b style={{ fontSize: 19 }}>{b.title}</b>
                      <div style={{ fontSize: 12.5, color: '#991b1b', marginTop: 3 }}>{b.counterTip}</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {b.moves.map((m) => (
                      <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, background: '#fffdf7', padding: '6px 10px', borderRadius: 4, fontSize: 13 }}>
                        <span style={{ fontWeight: 800 }}>{m.name}</span>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
                          <span>前摇 {m.windupMs}ms · 伤 {m.dmg}</span>
                          {moveBadge(m)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 《六十六日录》残页手账收集阅览弹窗 */}
      {showPages && (() => {
        const unlockedCount = IR_LORE_PAGES.filter((p) => isIrPageUnlocked(p, save.unlockedLore)).length;
        const curPage = IR_LORE_PAGES.find((p) => p.id === selPageId) || IR_LORE_PAGES[0];
        const isUnlocked = isIrPageUnlocked(curPage, save.unlockedLore);
        return (
          <div className="ir-modal-mask" onClick={() => setShowPages(false)} data-testid="ir-pages-mask">
            <div className="ir-modal" style={{ maxWidth: 1020, background: '#f3ecdc' }} onClick={(e) => e.stopPropagation()} data-testid="ir-pages-modal">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="ir-seal">画卷集藏</span>
                  <h3 style={{ margin: 0, fontSize: 24, fontFamily: '"STKaiti","KaiTi",serif' }}>《六十六日录》残页手账</h3>
                  <span className="ir-pill" style={{ background: '#fef3c7', borderColor: '#b45309', color: '#92400e' }} data-testid="ir-pages-count">已收录 {unlockedCount} / {IR_LORE_PAGES.length}</span>
                </div>
                <button className="ir-btn" onClick={() => setShowPages(false)} data-testid="ir-pages-close"><X size={15} /> 关闭</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(210px, 260px) 1fr', gap: 16 }} className="ir-pages-grid">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '66vh', overflowY: 'auto', paddingRight: 4 }}>
                  {IR_LORE_PAGES.map((p) => {
                    const un = isIrPageUnlocked(p, save.unlockedLore);
                    const active = curPage.id === p.id;
                    return (
                      <button
                        key={p.id}
                        className={`ir-btn ${active ? 'ink' : ''}`}
                        style={{ justifyContent: 'space-between', textAlign: 'left', padding: '9px 12px', opacity: un || active ? 1 : 0.78, borderColor: active ? '#1b1b1e' : un ? '#b45309' : '#a8a29e' }}
                        onClick={() => { setSelPageId(p.id); playIrSfx('click'); }}
                        data-testid={`ir-page-item-${p.id}`}
                        data-unlocked={un ? '1' : '0'}
                      >
                        <span style={{ fontSize: 13 }}><b>{p.no}</b><br />{un ? p.title : '墨团 · 未收录'}</span>
                        <span style={{ fontSize: 14 }}>{un ? '🔖' : '🔒'}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="ir-card" style={{ margin: 0, background: '#fbf7ee', borderColor: '#57534e' }} data-testid="ir-page-detail" data-unlocked={isUnlocked ? '1' : '0'}>
                  <div style={{ position: 'relative', borderRadius: 6, overflow: 'hidden', border: '2px solid #1f1f23', background: '#1f1f23', height: 220, marginBottom: 14 }}>
                    <img
                      src={assetUrl(curPage.art)}
                      alt={curPage.title}
                      style={{ width: '100%', height: '100%', objectFit: curPage.art.endsWith('.png') && !curPage.art.includes('bg_') && !curPage.art.includes('key') && !curPage.art.includes('cut_') ? 'contain' : 'cover', filter: isUnlocked ? 'none' : 'blur(9px) brightness(0.45) grayscale(0.7)', transform: isUnlocked ? 'none' : 'scale(1.12)' }}
                    />
                    {!isUnlocked && (
                      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#f8fafc', textAlign: 'center', padding: 16 }}>
                        <div style={{ fontSize: 32, marginBottom: 6 }}>🔒</div>
                        <div style={{ fontSize: 18, fontWeight: 900, fontFamily: '"STKaiti","KaiTi",serif' }}>这一页还浸在浓墨里</div>
                      </div>
                    )}
                    <div style={{ position: 'absolute', bottom: 10, left: 12, background: 'rgba(15,15,18,0.78)', color: '#fde68a', fontSize: 12, padding: '4px 10px', borderRadius: 4, fontWeight: 700 }}>{curPage.no}</div>
                  </div>
                  {isUnlocked ? (
                    <div>
                      <h4 style={{ margin: '0 0 6px', fontSize: 23, fontFamily: '"STKaiti","KaiTi",serif', color: '#1c1917' }}>{curPage.title}</h4>
                      <div style={{ fontSize: 13, color: '#b91c1c', fontWeight: 700, fontFamily: '"STKaiti","KaiTi",serif', letterSpacing: 1, marginBottom: 10 }}>「{curPage.poem}」</div>
                      <p style={{ fontSize: 14, lineHeight: 1.95, color: '#292524', margin: 0, textAlign: 'justify' }}>{curPage.text}</p>
                      <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', fontSize: 12.5, color: '#57534e' }}>
                        <img src={assetUrl(curPage.speaker === 'elaina' ? 'art/face_elaina_smile.jpg' : 'art/face_frieren.jpg')} alt="" style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid #1b1b1e' }} />
                        <span>—— 收录于 {curPage.speaker === 'elaina' ? '伊蕾娜' : '芙莉莲'}的入画卷末</span>
                      </div>
                    </div>
                  ) : (
                    <div style={{ textAlign: 'center', padding: '12px 8px 18px' }}>
                      <h4 style={{ margin: '0 0 8px', fontSize: 20, fontFamily: '"STKaiti","KaiTi",serif' }}>残页 · 尚未揭开</h4>
                      <p style={{ fontSize: 13.5, color: '#57534e', lineHeight: 1.8, margin: '0 auto', maxWidth: 420 }}>解锁线索：{curPage.unlockHint}<br />（击败对手、精进剑技或唤来画外支援，墨页便会自己显形。）</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 操作与心法指南 */}
      {showHelp && (
        <div className="ir-modal-mask" onClick={() => setShowHelp(false)} data-testid="ir-help-mask">
          <div className="ir-modal" onClick={(e) => e.stopPropagation()} data-testid="ir-help-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 24, fontFamily: '"STKaiti","KaiTi",serif' }}>⚔️ 入画剑客手册</h3>
              <button className="ir-btn" onClick={() => setShowHelp(false)} data-testid="ir-help-close"><X size={15} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <div className="ir-card" style={{ fontSize: 13.5, lineHeight: 1.85 }}>
                <b style={{ color: '#991b1b', fontSize: 16 }}>键位与连招</b><br />
                · <b>A / D</b> 或 ← / →：左右疾行<br />
                · <b>J</b> / 鼠标左键：四段轻击连斩（连按自动接段，命中后可用瞬步/弹反取消后摇）<br />
                · <b>K</b> / U：重击·破势（耗 22 杀气，大幅削架势；杀气不足也可轻蓄重劈）<br />
                · <b>L</b> / 鼠标右键：弹反拼刀（可架飞剑打回）<br />
                · <b>Space / Shift</b>：残影瞬步（带无敌帧，可穿 Boss 身）<br />
                · <b>W / ↑</b>：轻功跃起（可跳过地面斩与红圈爆炸）<br />
                · <b>Q / I</b>：剑意满 100 放奥义特写<br />
                · <b>E</b> / 触屏【支援】键：星风共鸣满 100 时呼唤画外魔女释放合体奥义【千风星涡 · 风葬星河】<br />
                · <b>R</b>：Boss 破甲时发动处决<br />
                · 鼠标/触屏玩家也可直接用画面下方的按钮台操作！
              </div>
              <div className="ir-card" style={{ fontSize: 13.5, lineHeight: 1.85 }}>
                <b style={{ color: '#0e7490', fontSize: 16 }}>核心三律：杀气、架势、危</b><br />
                1. <b>杀气</b>：命中与弹反涨杀气，驱动重击。鼓励进攻压制，不是慢吞吞等回合！<br />
                2. <b>架势</b>：弹反与重击会快速填满 Boss 架势条；满 100% Boss「气绝破甲」4.5 秒，此时伤害 +45%，按【R】触发处决特写打出 24% 最大生命真伤！<br />
                3. <b>红光危招与看破</b>：「危」不可弹反（按弹反会挨重击）。但只要在红光落下前躲开（瞬步无敌或跳起），红光落空瞬间 Boss 就会<b>露出破绽硬直 + 承伤加成</b>，这叫【看破】！
              </div>
              <div className="ir-card" style={{ fontSize: 13.5, lineHeight: 1.85 }}>
                <b style={{ color: '#b45309', fontSize: 16 }}>肉鸽连战与华丽度</b><br />
                「极道五境」连战每破一位 Boss，都会在竹亭煮茶时回复 42% 生命，并从 3 张随机<b>心法秘卷</b>中三选一（吸血、瞬步强化、弹反强化、剑气外放、护命金符等 12 种）。秘卷保留至本轮结束。<br />
                <b>Style 华丽度</b>：连续命中、空中斩击、弹反会提升称号（凡铁→利刃→剑豪→剑圣→墨神），挨打会掉。海外玩家盛赞《影之刃零》：「打得漂亮比通关更重要」——在这里也是真理！<br />
                <b style={{ color: '#0891b2' }}>画外支援【风葬星河】</b>：伊蕾娜与芙莉莲虽附身侠客，魔女本尊的记忆却封在画卷外的星风里。战斗中「星风共鸣」自动回复，弹反成功 +9%、看破危招 +12%；满 100% 按【E】或点右下角【支援】键，两位魔女便撕开《六十六日录》的宣纸次元壁——伊蕾娜掀起千风星涡卷回敌方飞剑，芙莉莲接一记星屑魔炮贯穿！造成最大生命比例魔法伤害并猛削 38 点架势，同时为附身侠客回复 8% 生命、30 点杀气与 20 点剑意（弹反与看破可显著加快星风积攒，让高手更频繁地呼唤支援）。<br />
                遇到困难？随时点【AI 剑客】看它现场演示弹反与看破！
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(rootNode, document.body);
};

export default InkGame;
