import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Volume2, VolumeX, HelpCircle, Swords, Users, Crosshair, Trophy, Sparkles, Play,
  RotateCcw, List, Pause, ChevronRight, ChevronLeft, Home, Gamepad2, Zap, Shield, Award,
} from 'lucide-react';
import './ftg.css';
import {
  FT_CHARS, FT_CHAR_MAP, FT_CHAR_IDS, FT_STAGES, FT_SPRITES, ARCADE_SCRIPTS, LOCAL_VERSUS_BANTER,
} from './ftgData';
import type { FighterId, FtLine } from './ftgData';
import {
  createFtMatch, stepFt, advanceFt, emptyInput,
} from './ftgEngine';
import type { FtMatchState, InputState, Difficulty, FtEvent } from './ftgEngine';
import { renderFt } from './ftgRender';
import { FtAudio } from './ftgAudio';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';
import { assetUrl } from '../game/config';

const FT_FACE_MAP: Record<FighterId, string> = { elaina: 'art/face_elaina.jpg', frieren: 'art/face_frieren.jpg', aoko: 'art/face_aoko.jpg', alice: 'art/face_alice.jpg' };

type View = 'home' | 'select' | 'battle';
type GameMode = 'arcade' | 'versus' | 'practice';

interface StoryState {
  title: string;
  lines: FtLine[];
  idx: number;
  onDone?: () => void;
}

interface FtMetaSave {
  clearedChars: FighterId[];
  bestScores: Partial<Record<FighterId, number>>;
  totalMatches: number;
  wins: number;
  maxComboRecord: number;
}

const SAVE_KEY = 'grimoire_ftg_save_v1';

function loadMeta(): FtMetaSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { clearedChars: [], bestScores: {}, totalMatches: 0, wins: 0, maxComboRecord: 0 };
    const p = JSON.parse(raw) as Partial<FtMetaSave>;
    return {
      clearedChars: Array.isArray(p.clearedChars) ? p.clearedChars.filter((c) => FT_CHAR_MAP[c as FighterId]) as FighterId[] : [],
      bestScores: p.bestScores || {},
      totalMatches: p.totalMatches || 0,
      wins: p.wins || 0,
      maxComboRecord: p.maxComboRecord || 0,
    };
  } catch {
    return { clearedChars: [], bestScores: {}, totalMatches: 0, wins: 0, maxComboRecord: 0 };
  }
}

function saveMeta(m: FtMetaSave) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(m)); } catch { /* ignore */ }
}

const COMBO_RECIPES: Record<FighterId, string[]> = {
  elaina: ['基础目押：J 轻刺 → K 疾风回旋杖 → L 风刃魔弹（三段连击）', '突进连段：→+L 流星扫帚突命中击倒后前压起手', '帅气超杀链：J → K（命中取消）→ Space「苍穹星屑风暴」', '对空升龙：对手跳过来时按 ←+L「旋风升龙杖」无敌对空'],
  frieren: ['远程炮台：L 连发 Zoltraak 超高速魔弹压制对手走位', '防反神技：←+L（后+必杀）展开蜂巢屏障，受击自动反击光弹', '下段起攻：↓+K 贴地扫杖击倒 → 前冲 K → Space 星陨魔弹炮', '对波必胜：EX Zoltraak（↓↘→+L 耗 20 能量）五连光弹穿透弹幕'],
  aoko: ['最凶快拳：J(3帧) → J → K → L（近身压制目押链）', '浮空连段：→+L 红宝石冲拳打浮空 → 前冲 K → Space 青子轰月', '凹招翻盘：←+L 青炎升龙拳（14 帧无敌）打退压起身', '轰月一炮：满 100 能量放 Space 自动升级 MAX 轰月魔炮'],
  alice: ['童话封锁：→+L 在对手身前 200px 布置星落陷阱 → 退后 L 放黑狼', '陷阱连段：对手踩中陷阱浮空 → 前冲 K 夜鸦群啄 → Space 月冕星雨', '防空截击：对手起跳瞬间按 ←+L 发射斜掠黑鸦群', '双狼压制：↓↘→+L（EX 耗 20 能量）召唤双生月狼破蹲防'],
};

export const FtgGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [view, setView] = useState<View>('home');
  const viewRef = useRef<View>('home'); viewRef.current = view;
  const [mode, setMode] = useState<GameMode>('arcade');
  const modeRef = useRef<GameMode>('arcade'); modeRef.current = mode;
  const [selP1, setSelP1] = useState<FighterId>('elaina');
  const [selP2, setSelP2] = useState<FighterId>('frieren');
  const [stageId, setStageId] = useState<string>('mansion');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const [casualArcade, setCasualArcade] = useState(false);

  const [meta, setMeta] = useState<FtMetaSave>(() => loadMeta());
  const metaRef = useRef(meta); metaRef.current = meta;

  const [match, setMatch] = useState<FtMatchState | null>(null);
  const matchRef = useRef<FtMatchState | null>(null); matchRef.current = match;
  const matchIdRef = useRef(1);
  const resultRecordedFor = useRef(0);

  const [arcadeInfo, setArcadeInfo] = useState<{ charId: FighterId; stageIdx: number } | null>(null);
  const arcadeRef = useRef<{ charId: FighterId; stageIdx: number } | null>(null);
  arcadeRef.current = arcadeInfo;

  const [story, setStory] = useState<StoryState | null>(null);
  const storyRef = useRef<StoryState | null>(null); storyRef.current = story;

  const [helpOpen, setHelpOpen] = useState(false);
  const [moveListOpen, setMoveListOpen] = useState(false);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [showTouch, setShowTouch] = useState(() => typeof window !== 'undefined' && (window.innerWidth < 900 || 'ontouchstart' in window));
  const [muted, setMuted] = useState(false);
  const [, setHudTick] = useState(0);

  const audioRef = useRef<FtAudio | null>(null);
  if (!audioRef.current) audioRef.current = new FtAudio();
  const audio = audioRef.current;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const tapKeysRef = useRef<Set<string>>(new Set());
  const manualRef = useRef(false);
  const bgmStartedRef = useRef(false);
  const debugEventsRef = useRef<FtEvent[]>([]);
  const virtualDirRef = useRef<{ left: boolean; right: boolean; up: boolean; down: boolean }>({ left: false, right: false, up: false, down: false });
  const virtualDirUntilRef = useRef<{ left: number; right: number; up: number; down: number }>({ left: 0, right: 0, up: 0, down: 0 });
  const virtualPulseRef = useRef<Record<string, number>>({ lp: 0, hp: 0, sp: 0, th: 0, gr: 0, sup: 0 });
  const forceHud = () => setHudTick((t) => t + 1);

  const pausedNow = useCallback(() => {
    return !!storyRef.current || helpOpen || moveListOpen || pauseMenuOpen;
  }, [helpOpen, moveListOpen, pauseMenuOpen]);

  const ensureAudioAndBgm = useCallback(() => {
    audio.unlock();
    if (!bgmStartedRef.current && !audio.muted) {
      bgmStartedRef.current = true;
      audio.startBgm(viewRef.current === 'battle' ? 'battle' : 'menu');
    }
  }, [audio]);

  const updateMeta = useCallback((mut: (m: FtMetaSave) => void) => {
    const next: FtMetaSave = JSON.parse(JSON.stringify(metaRef.current));
    mut(next);
    metaRef.current = next;
    setMeta(next);
    saveMeta(next);
  }, []);

  const handleEvents = useCallback((evs: FtEvent[], m: FtMatchState) => {
    if (!evs.length) return;
    debugEventsRef.current.push(...evs);
    if (debugEventsRef.current.length > 180) debugEventsRef.current.splice(0, debugEventsRef.current.length - 180);
    for (const e of evs) {
      switch (e.type) {
        case 'hit': audio.hit(e.heavy); break;
        case 'block': audio.block(); break;
        case 'justGuard': audio.justGuard(); break;
        case 'throw': audio.throwHit(); break;
        case 'tech': case 'clash': audio.block(); break;
        case 'counter': audio.magic(); break;
        case 'super': audio.superFlash(!!e.max); break;
        case 'ko': audio.ko(); break;
        case 'roundStart': audio.roundBell(); if (viewRef.current === 'battle' && !pausedNow()) { bgmStartedRef.current = true; if (!audio.muted) audio.startBgm('battle'); } break;
        case 'matchEnd': audio.stopBgm(); if (m.mode === 'versus' || m.winner === 'p1') audio.victory(); else audio.lose(); break;
        case 'skill': if (e.sfx === 'slash' || e.sfx === 'light') audio.whoosh(); break;
        default: break;
      }
    }
  }, [audio, pausedNow]);

  const recordMatchEnd = useCallback((m: FtMatchState) => {
    if (m.phase !== 'matchEnd' || resultRecordedFor.current === matchIdRef.current) return;
    resultRecordedFor.current = matchIdRef.current;
    const bestCombo = Math.max(m.p1.stats.maxCombo, m.p2.stats.maxCombo);
    updateMeta((mm) => {
      mm.totalMatches += 1;
      if (m.winner === 'p1' && m.mode !== 'versus') mm.wins += 1;
      mm.maxComboRecord = Math.max(mm.maxComboRecord, bestCombo);
      if (m.mode === 'arcade' && m.winner === 'p1') {
        const cid = m.p1.charId;
        const stageBonus = ((arcadeRef.current?.stageIdx || 0) + 1) * 2000;
        const score = stageBonus + Math.round(m.p1.hp * 2) + bestCombo * 100 + m.p1.stats.justGuards * 150 + m.p1.stats.supersUsed * 80;
        mm.bestScores[cid] = Math.max(mm.bestScores[cid] || 0, score);
      }
    });
    forceHud();
  }, [updateMeta]);

  // 主循环：固定步长物理 + 每帧渲染 Canvas + 20Hz 同步 HUD
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudCounter = 0;
    const tick = (now: number) => {
      const m = matchRef.current;
      if (m && viewRef.current === 'battle' && canvasRef.current) {
        const canvas = canvasRef.current;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = canvas.clientWidth || 960, ch = canvas.clientHeight || 540;
        if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
          canvas.width = Math.round(cw * dpr);
          canvas.height = Math.round(ch * dpr);
        }
        if (!manualRef.current && !pausedNow()) {
          const dtMs = Math.min(80, now - last);
          acc += dtMs / 1000;
          const stepSec = 1 / 60;
          let steps = 0;
          while (acc >= stepSec && steps < 5) {
            const in1 = buildInput('p1', m.p2Human);
            const in2 = buildInput('p2', m.p2Human);
            stepFt(m, in1, in2);
            tapKeysRef.current.clear();
            acc -= stepSec;
            steps += 1;
            if (m.hitstop <= 0 && !m.cutin) {
              for (const k of Object.keys(virtualPulseRef.current)) {
                if (virtualPulseRef.current[k] > 0) virtualPulseRef.current[k] -= 1;
              }
            }
          }
          if (steps === 5) acc = 0;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) renderFt(ctx, m, canvas.width, canvas.height, now / 1000);
        if (m.events.length) handleEvents(m.events.splice(0), m);
        recordMatchEnd(m);
        hudCounter += 1;
        if (hudCounter % 3 === 0 || m.cutin || m.phase === 'matchEnd') forceHud();
      } else {
        acc = 0;
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function buildInput(side: 'p1' | 'p2', p2Human: boolean): InputState {
    const inp = emptyInput();
    const ks = keysRef.current;
    if (side === 'p1') {
      inp.left = ks.has('KeyA') || (!p2Human && ks.has('ArrowLeft'));
      inp.right = ks.has('KeyD') || (!p2Human && ks.has('ArrowRight'));
      inp.up = ks.has('KeyW') || (!p2Human && ks.has('ArrowUp'));
      inp.down = ks.has('KeyS') || (!p2Human && ks.has('ArrowDown'));
      inp.lp = ks.has('KeyJ'); inp.hp = ks.has('KeyK'); inp.sp = ks.has('KeyL');
      inp.th = ks.has('KeyU'); inp.gr = ks.has('KeyI'); inp.sup = ks.has('Space');
      const tk = tapKeysRef.current;
      if (tk.has('KeyA') || (!p2Human && tk.has('ArrowLeft'))) inp.left = true;
      if (tk.has('KeyD') || (!p2Human && tk.has('ArrowRight'))) inp.right = true;
      if (tk.has('KeyW') || (!p2Human && tk.has('ArrowUp'))) inp.up = true;
      if (tk.has('KeyS') || (!p2Human && tk.has('ArrowDown'))) inp.down = true;
      if (tk.has('KeyJ')) inp.lp = true;
      if (tk.has('KeyK')) inp.hp = true;
      if (tk.has('KeyL')) inp.sp = true;
      if (tk.has('KeyU')) inp.th = true;
      if (tk.has('KeyI')) inp.gr = true;
      if (tk.has('Space')) inp.sup = true;
      const vd = virtualDirRef.current, vu = virtualDirUntilRef.current, now = performance.now();
      if (vd.left || vu.left > now) inp.left = true;
      if (vd.right || vu.right > now) inp.right = true;
      if (vd.up || vu.up > now) inp.up = true;
      if (vd.down || vu.down > now) inp.down = true;
      const vp = virtualPulseRef.current;
      if (vp.lp > 0) inp.lp = true;
      if (vp.hp > 0) inp.hp = true;
      if (vp.sp > 0) inp.sp = true;
      if (vp.th > 0) inp.th = true;
      if (vp.gr > 0) inp.gr = true;
      if (vp.sup > 0) inp.sup = true;
    } else {
      inp.left = ks.has('ArrowLeft'); inp.right = ks.has('ArrowRight');
      inp.up = ks.has('ArrowUp'); inp.down = ks.has('ArrowDown');
      inp.lp = ks.has('KeyM') || ks.has('Numpad1');
      inp.hp = ks.has('Comma') || ks.has('Numpad2');
      inp.sp = ks.has('Period') || ks.has('Numpad3');
      inp.th = ks.has('Slash') || ks.has('Numpad4');
      inp.gr = ks.has('KeyN') || ks.has('Numpad5');
      inp.sup = ks.has('Enter') || ks.has('Numpad6');
      const tk2 = tapKeysRef.current;
      if (tk2.has('ArrowLeft')) inp.left = true;
      if (tk2.has('ArrowRight')) inp.right = true;
      if (tk2.has('ArrowUp')) inp.up = true;
      if (tk2.has('ArrowDown')) inp.down = true;
      if (tk2.has('KeyM') || tk2.has('Numpad1')) inp.lp = true;
      if (tk2.has('Comma') || tk2.has('Numpad2')) inp.hp = true;
      if (tk2.has('Period') || tk2.has('Numpad3')) inp.sp = true;
      if (tk2.has('Slash') || tk2.has('Numpad4')) inp.th = true;
      if (tk2.has('KeyN') || tk2.has('Numpad5')) inp.gr = true;
      if (tk2.has('Enter') || tk2.has('Numpad6')) inp.sup = true;
    }
    return inp;
  }

  // 剧情弹窗（逐句 AVG）
  const openStory = useCallback((title: string, lines: FtLine[], onDone?: () => void) => {
    if (!lines || !lines.length) { if (onDone) onDone(); return; }
    const st: StoryState = { title, lines, idx: 0, onDone };
    storyRef.current = st;
    setStory(st);
  }, []);

  const closeStoryFinish = useCallback(() => {
    const cur = storyRef.current;
    storyRef.current = null;
    setStory(null);
    if (cur && cur.onDone) cur.onDone();
  }, []);

  const nextStoryLine = useCallback(() => {
    const cur = storyRef.current;
    if (!cur) return;
    if (cur.idx + 1 < cur.lines.length) {
      const nx = { ...cur, idx: cur.idx + 1 };
      storyRef.current = nx;
      setStory(nx);
      audio.click();
    } else {
      closeStoryFinish();
    }
  }, [audio, closeStoryFinish]);

  // 开战与街机流程
  const startBattleMatch = useCallback((p1Char: FighterId, p2Char: FighterId, mMode: GameMode, stgId: string, diffLv: Difficulty) => {
    setMode(mMode);
    modeRef.current = mMode;
    const m = createFtMatch({
      p1: p1Char, p2: p2Char, mode: mMode, stageId: stgId, aiDifficulty: diffLv,
      seed: ((Date.now() % 1_000_000) ^ Math.floor(Math.random() * 99999)) >>> 0,
    });
    matchIdRef.current += 1;
    manualRef.current = false;
    resultRecordedFor.current = 0;
    matchRef.current = m;
    setMatch(m);
    setView('battle');
    setMoveListOpen(false);
    setPauseMenuOpen(false);
    keysRef.current.clear();
    tapKeysRef.current.clear();
    virtualPulseRef.current = { lp: 0, hp: 0, sp: 0, th: 0, gr: 0, sup: 0 };
    audio.unlock();
    audio.stopBgm();
    bgmStartedRef.current = true;
    if (!audio.muted) audio.startBgm('battle');
  }, [audio]);

  const launchArcadeStage = useCallback((charId: FighterId, idx: number, withIntro = true) => {
    const script = ARCADE_SCRIPTS[charId];
    const stg = script.stages[idx] || script.stages[0];
    const diffLv: Difficulty = casualArcade ? 'easy' : stg.aiDifficulty;
    setArcadeInfo({ charId, stageIdx: stg.stageIndex });
    startBattleMatch(charId, stg.opponent, 'arcade', stg.stageId, diffLv);
    if (withIntro) {
      openStory(`${script.arcTitle} · 第 ${stg.stageIndex + 1} 战 ${stg.bossTitle || ''}`, stg.intro);
    }
  }, [casualArcade, openStory, startBattleMatch]);

  const handleArcadeNextAfterWin = useCallback(() => {
    const arc = arcadeRef.current;
    const m = matchRef.current;
    if (!arc || !m) return;
    const script = ARCADE_SCRIPTS[arc.charId];
    const stg = script.stages[arc.stageIdx];
    openStory(`${script.arcTitle} · 战后`, stg.win, () => {
      if (arc.stageIdx < script.stages.length - 1) {
        launchArcadeStage(arc.charId, arc.stageIdx + 1, true);
      } else {
        updateMeta((mm) => {
          if (!mm.clearedChars.includes(arc.charId)) mm.clearedChars.push(arc.charId);
        });
        openStory(`${script.arcTitle} · 结局`, script.ending, () => {
          setMatch(null); matchRef.current = null;
          setArcadeInfo(null);
          setView('home');
          if (!audio.muted) { audio.startBgm('menu'); }
        });
      }
    });
  }, [launchArcadeStage, openStory, updateMeta, audio]);

  const startPracticeFromSelect = useCallback(() => {
    startBattleMatch(selP1, selP2, 'practice', stageId, diff);
  }, [selP1, selP2, stageId, diff, startBattleMatch]);

  // 键盘监听（capture 阶段拦截防串场到 Phaser）
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      ensureAudioAndBgm();
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter') {
          if (viewRef.current === 'battle') {
            e.preventDefault();
            e.stopPropagation();
          } else if (e.code === 'Space') {
            e.preventDefault();
            e.stopPropagation();
          }
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (helpOpen) { setHelpOpen(false); return; }
        if (storyRef.current) { closeStoryFinish(); return; }
        if (moveListOpen) { setMoveListOpen(false); return; }
        if (pauseMenuOpen) { setPauseMenuOpen(false); return; }
        if (viewRef.current === 'battle') { setPauseMenuOpen(true); return; }
        if (viewRef.current === 'select') { setView('home'); return; }
        onClose();
        return;
      }
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      keysRef.current.add(e.code);
      if (!e.repeat) tapKeysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => { keysRef.current.delete(e.code); };
    const onBlur = () => { keysRef.current.clear(); tapKeysRef.current.clear(); virtualDirRef.current = { left: false, right: false, up: false, down: false }; };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [helpOpen, moveListOpen, pauseMenuOpen, closeStoryFinish, ensureAudioAndBgm, onClose]);

  useEffect(() => {
    return () => { audio.dispose(); audioRef.current = null; };
  }, [audio]);

  // 调试接口
  useEffect(() => {
    (window as unknown as { __ftgDebug?: unknown }).__ftgDebug = {
      getState: () => {
        const m = matchRef.current;
        const snapF = (f: NonNullable<FtMatchState['p1']> | null) => f ? ({
          charId: f.charId, x: f.x, y: f.y, vx: f.vx, vy: f.vy, hp: f.hp, maxHp: f.maxHp, meter: f.meter,
          state: f.state, facing: f.facing, atkId: f.atk?.id || null, atkFrame: f.atk?.frame ?? -1,
          crouching: f.crouching, comboTaken: f.comboTaken, justGuard: f.justGuard,
          stats: { ...f.stats },
        }) : null;
        return {
          view: viewRef.current,
          mode: modeRef.current,
          manual: manualRef.current,
          paused: pausedNow(),
          arcade: arcadeRef.current ? { ...arcadeRef.current } : null,
          storyOpen: !!storyRef.current,
          storyIdx: storyRef.current?.idx ?? -1,
          storyTotal: storyRef.current?.lines.length ?? 0,
          storyTitle: storyRef.current?.title || '',
          save: JSON.parse(JSON.stringify(metaRef.current)) as FtMetaSave,
          match: m ? {
            phase: m.phase, round: m.round, p1Wins: m.p1Wins, p2Wins: m.p2Wins, winner: m.winner,
            timerSec: Math.ceil(m.roundTimeFrames / 60), tick: m.tick, stageId: m.stageId,
            p1: snapF(m.p1), p2: snapF(m.p2),
            projectiles: m.projectiles.map((p) => ({ kind: p.kind, x: p.x, y: p.y, owner: p.owner, pierce: p.pierce })),
            cutin: m.cutin ? { name: m.cutin.skillName, isMax: m.cutin.isMax } : null,
            banner: m.banner ? m.banner.text : null,
            combo: m.hitCounter ? { side: m.hitCounter.side, count: m.hitCounter.count, damage: m.hitCounter.damage } : null,
            stats: { ...m.stats },
          } : null,
        };
      },
      getRecentEvents: () => debugEventsRef.current.slice(),
      clearRecentEvents: () => { debugEventsRef.current = []; },
      manualMode: (on = true) => { manualRef.current = on; forceHud(); },
      resumeAuto: () => { manualRef.current = false; },
      step: (frames: number, p1Partial?: Partial<InputState>, p2Partial?: Partial<InputState>) => {
        const m = matchRef.current;
        if (!m) return null;
        manualRef.current = true;
        const i1 = { ...emptyInput(), ...(p1Partial || {}) };
        const i2 = { ...emptyInput(), ...(p2Partial || {}) };
        const evs = advanceFt(m, Math.max(1, Math.min(20000, Math.floor(frames))), i1, i2);
        handleEvents(evs, m);
        recordMatchEnd(m);
        forceHud();
        return { phase: m.phase, p1Hp: m.p1.hp, p2Hp: m.p2.hp, p1Meter: m.p1.meter, p2Meter: m.p2.meter, events: evs.map((e) => e.type) };
      },
      teleport: (p1X: number, p2X: number) => {
        const m = matchRef.current;
        if (!m) return;
        m.p1.x = p1X; m.p2.x = p2X;
        m.p1.facing = p2X >= p1X ? 1 : -1;
        m.p2.facing = p1X >= p2X ? 1 : -1;
        forceHud();
      },
      setVitals: (v: { p1Hp?: number; p2Hp?: number; p1Meter?: number; p2Meter?: number }) => {
        const m = matchRef.current;
        if (!m) return;
        if (v.p1Hp !== undefined) m.p1.hp = Math.max(0, Math.min(m.p1.maxHp, v.p1Hp));
        if (v.p2Hp !== undefined) m.p2.hp = Math.max(0, Math.min(m.p2.maxHp, v.p2Hp));
        if (v.p1Meter !== undefined) m.p1.meter = Math.max(0, Math.min(100, v.p1Meter));
        if (v.p2Meter !== undefined) m.p2.meter = Math.max(0, Math.min(100, v.p2Meter));
        forceHud();
      },
      startArcade: (charId: FighterId, stageIdx = 0) => {
        launchArcadeStage(charId, stageIdx, true);
      },
      startMatch: (p1: FighterId, p2: FighterId, mode: GameMode = 'versus', stg = 'mansion') => {
        startBattleMatch(p1, p2, mode, stg, diff);
      },
      skipStory: () => { if (storyRef.current) closeStoryFinish(); },
      autoFightP1: (on: boolean) => { const m = matchRef.current; if (m) m.p1AiAuto = on; },
      closeFtg: () => onClose(),
    };
    return () => { delete (window as unknown as { __ftgDebug?: unknown }).__ftgDebug; };
  });

  // 触摸/虚拟按键辅助
  const pulseVirtual = (key: 'lp' | 'hp' | 'sp' | 'th' | 'gr' | 'sup') => {
    ensureAudioAndBgm();
    virtualPulseRef.current[key] = 2;
  };
  const dirDown = (d: 'left' | 'right' | 'up' | 'down') => {
    ensureAudioAndBgm();
    virtualDirRef.current[d] = true;
    virtualDirUntilRef.current[d] = performance.now() + 160;
  };
  const dirUp = (d: 'left' | 'right' | 'up' | 'down') => { virtualDirRef.current[d] = false; };

  const openSelectFor = (m: GameMode) => {
    ensureAudioAndBgm();
    audio.click();
    setMode(m);
    modeRef.current = m;
    setArcadeInfo(null);
    setMatch(null); matchRef.current = null;
    setView('select');
    if (!audio.muted) audio.startBgm('menu');
  };

  const confirmSelectStart = () => {
    ensureAudioAndBgm();
    audio.click();
    if (mode === 'arcade') {
      launchArcadeStage(selP1, 0, true);
    } else if (mode === 'practice') {
      startPracticeFromSelect();
    } else {
      const banter = LOCAL_VERSUS_BANTER;
      startBattleMatch(selP1, selP2, 'versus', stageId, diff);
      openStory('黑美女子学院 · 秘密对战会开幕', banter);
    }
  };

  // ================= 渲染子视图 =================
  const renderHome = () => (
    <div data-testid="ftg-home">
      <div className="ft-hero">
        <div className="ft-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/ftg_key.jpg')})` }} />
        <div className="ft-hero-shade" />
        <div className="ft-hero-in">
          <div className="ft-eyebrow">THEATRICAL FIGHTING CROSSOVER · 剧场版《魔法使之夜》纪念企划</div>
          <h1 className="ft-hero-title">星夜魔导格斗祭</h1>
          <p style={{ margin: 0, color: '#dbeafe', fontSize: 14, lineHeight: 1.75, maxWidth: 580 }}>
            当三咲町的魔术刻印遇上星门裂隙——伊蕾娜、芙莉莲、苍崎青子、久远寺有珠四位术士在四大舞台上展开正统 60 帧横版格斗！
            经典「下↘前」搓招、影之刃零式精准弹反（Just Guard）、投技拆投、飞行道具对波与全屏立绘超杀 Cut-in；场外还有《感谢对战》大小姐观战席为你呐喊吐槽！
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <span className="ft-chip gold" data-testid="ft-cleared-count"><Trophy size={12} /> 街机已通关 {meta.clearedChars.length} / 4</span>
            <span className="ft-chip">总对局 {meta.totalMatches} · 胜场 {meta.wins}</span>
            <span className="ft-chip">最高连段纪录：{meta.maxComboRecord} HITS</span>
          </div>
        </div>
      </div>

      <div className="ft-grid-3">
        <div className="ft-mode-card" style={{ borderColor: 'rgba(56,189,248,0.6)' }}>
          <div className="ft-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/ftg_stage_mansion.jpg')})` }} />
          <div className="mc-shade" />
          <div className="mc-in">
            <span className="ft-chip gold" style={{ alignSelf: 'flex-start' }}>ARCADE STORY · 剧情街机</span>
            <h3 style={{ fontSize: 22, margin: '4px 0' }}>街机剧情模式</h3>
            <p style={{ color: '#cbd5e1' }}>任选伊蕾娜、芙莉莲、苍崎青子或久远寺有珠，体验 4 条专属三幕剧情线（共 16 场故事战）！观战席的夜绘美绪与深月绫全程热血解说，击败暴走 Boss 解锁角色通关徽章与专属结局。</p>
            <button className="ft-btn cyan" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => openSelectFor('arcade')} data-testid="ft-mode-arcade">
              <Swords size={15} /> 踏入星夜剧情街机 <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="ft-mode-card" style={{ borderColor: 'rgba(251,113,133,0.5)' }}>
          <div className="ft-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/ftg_stage_school.jpg')})` }} />
          <div className="mc-shade" />
          <div className="mc-in">
            <span className="ft-chip" style={{ alignSelf: 'flex-start', color: '#fda4af', borderColor: 'rgba(251,113,133,0.5)' }}>LOCAL VERSUS · 本地双人</span>
            <h3 style={{ fontSize: 22, margin: '4px 0' }}>本地双人对战</h3>
            <p style={{ color: '#cbd5e1' }}>黑美女子学院午夜秘密对战会！同一键盘两人对战（P1 用 WASD+JKL，P2 用方向键+M,.），各自挑选角色与舞台，三局两胜制，堂堂正正「感谢对战」！</p>
            <button className="ft-btn red" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => openSelectFor('versus')} data-testid="ft-mode-versus">
              <Users size={15} /> 开启本地双人对决 <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="ft-mode-card" style={{ borderColor: 'rgba(52,211,153,0.5)' }}>
          <div className="ft-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/ftg_stage_snowforest.jpg')})` }} />
          <div className="mc-shade" />
          <div className="mc-in">
            <span className="ft-chip" style={{ alignSelf: 'flex-start', color: '#6ee7b7', borderColor: 'rgba(52,211,153,0.5)' }}>TRAINING · 格斗道场</span>
            <h3 style={{ fontSize: 22, margin: '4px 0' }}>自由练习模式</h3>
            <p style={{ color: '#cbd5e1' }}>无限血量自动恢复、一键满能量、木桩行为切换（站立 / 蹲防 / 自动防御 / AI 实战），随时打开出招表与连段配方练习 236 搓招与 Just Guard 弹反！</p>
            <button className="ft-btn" style={{ marginTop: 'auto', alignSelf: 'flex-start', borderColor: '#34d399' }} onClick={() => openSelectFor('practice')} data-testid="ft-mode-practice">
              <Crosshair size={15} /> 进入自由练习道场 <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      <h3 style={{ fontSize: 20, margin: '6px 0 12px', color: '#f8fafc' }}>参战术士 · 四大流派</h3>
      <div className="ft-grid-4">
        {FT_CHARS.map((c) => (
          <div key={c.id} className="ft-fighter-card" style={{ cursor: 'default', borderColor: c.color + '55' }} data-testid={`ft-profile-${c.id}`}>
            <span className="ft-chip" style={{ color: c.color, borderColor: c.color + '66', fontSize: 10.5 }}>{c.work}</span>
            <div className="ft-fighter-sprite">
              <img src={assetUrl(FT_SPRITES[c.id].idleArt)} alt={c.name} />
            </div>
            <h3 style={{ fontSize: 21 }}>{c.name}</h3>
            <div style={{ fontSize: '12px', fontWeight: 800, color: c.color }}>{c.title}</div>
            <p style={{ fontSize: '12px', color: '#cbd5e1' }}><strong>流派：</strong>{c.archetype}</p>
            <p style={{ fontSize: 11.5, color: '#a5b4fc' }}>{c.lore}</p>
            {meta.clearedChars.includes(c.id) && <span className="ft-chip gold" style={{ marginTop: 'auto' }}>🏆 街机剧情已通关（最高分 {meta.bestScores[c.id] || 0}）</span>}
          </div>
        ))}
      </div>
    </div>
  );

  const renderSelect = () => {
    const arcScript = mode === 'arcade' ? ARCADE_SCRIPTS[selP1] : null;
    return (
      <div data-testid="ftg-select">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
          <div>
            <div className="ft-eyebrow">CHARACTER SELECT</div>
            <h2 data-testid="ft-sel-title" style={{ margin: '4px 0 0', fontSize: 26 }}>
              {mode === 'arcade' ? '街机剧情模式 · 选择你的主角' : mode === 'versus' ? '本地双人对战 · 双方选角' : '自由练习模式 · 选择角色与木桩'}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="ft-btn ghost sm" onClick={() => setView('home')} data-testid="ft-select-back"><ChevronLeft size={14} /> 返回主菜单</button>
            <button className="ft-btn gold" onClick={confirmSelectStart} data-testid="ft-start-match">
              <Swords size={15} /> {mode === 'arcade' ? '开启街机剧情' : mode === 'versus' ? '开始双人对决' : '进入练习道场'}
            </button>
          </div>
        </div>

        {mode === 'arcade' ? (
          <div className="ft-grid-4" style={{ marginBottom: 18 }}>
            {FT_CHARS.map((c) => {
              const sel = selP1 === c.id;
              const scr = ARCADE_SCRIPTS[c.id];
              return (
                <div
                  key={c.id}
                  className={`ft-fighter-card ${sel ? 'selected' : ''}`}
                  onClick={() => { audio.click(); setSelP1(c.id); }}
                  data-testid={`ft-p1-pick-${c.id}`}
                  data-selected={sel ? '1' : '0'}
                >
                  <span className="ft-chip" style={{ fontSize: 10.5, color: c.color }}>{scr.arcTitle}</span>
                  <div className="ft-fighter-sprite"><img src={assetUrl(FT_SPRITES[c.id].idleArt)} alt={c.name} /></div>
                  <h3 style={{ fontSize: 22 }}>{c.name}</h3>
                  <div style={{ fontSize: 12, color: c.color, fontWeight: 800 }}>{c.archetype}</div>
                  <p style={{ fontSize: 11.5 }}>{c.strengths.join('；')}</p>
                  {meta.clearedChars.includes(c.id) && <span className="ft-chip gold">🏆 已通关</span>}
                  {sel && (
                    <div style={{ width: '100%', marginTop: 4, background: 'rgba(4,10,30,0.6)', borderRadius: 8, padding: 8, textAlign: 'left' }}>
                      <div style={{ fontSize: 11, fontWeight: 900, color: '#fde047', marginBottom: 4 }}>三幕对手路线：</div>
                      {scr.stages.map((st, i) => (
                        <div key={i} data-testid={`ft-arcade-preview-${i}`} style={{ fontSize: 11, color: '#c7d2fe', padding: '2px 0' }}>
                          第 {i + 1} 战：{FT_CHAR_MAP[st.opponent].name}（{FT_STAGES.find((s) => s.id === st.stageId)?.name.split(' · ')[0]}）
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, marginBottom: 18 }}>
            <div className="ft-card" style={{ borderColor: 'rgba(56,189,248,0.5)' }}>
              <h4 style={{ color: '#38bdf8', fontSize: 17 }}>1P 出战角色：<span data-testid="ft-sel-p1-name">{FT_CHAR_MAP[selP1].name}</span></h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img src={assetUrl(FT_SPRITES[selP1].idleArt)} alt="" style={{ height: 130, width: 110, objectFit: 'contain' }} />
                <p style={{ fontSize: 12 }}>{FT_CHAR_MAP[selP1].archetype}<br />HP {FT_CHAR_MAP[selP1].hp} · {FT_CHAR_MAP[selP1].title}</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                {FT_CHAR_IDS.map((id) => (
                  <button key={id} className={`ft-pick-mini ${selP1 === id ? 'active' : ''}`} onClick={() => { audio.click(); setSelP1(id); }} data-testid={`ft-p1-pick-${id}`}>
                    <img src={assetUrl(FT_SPRITES[id].idleArt)} alt={FT_CHAR_MAP[id].name} />
                    <span>{FT_CHAR_MAP[id].name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="ft-card" style={{ borderColor: 'rgba(251,113,133,0.5)' }}>
              <h4 style={{ color: '#fb7185', fontSize: 17 }}>{mode === 'versus' ? '2P 出战角色：' : '练习木桩角色：'}<span data-testid="ft-sel-p2-name">{FT_CHAR_MAP[selP2].name}</span></h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img src={assetUrl(FT_SPRITES[selP2].idleArt)} alt="" style={{ height: 130, width: 110, objectFit: 'contain' }} />
                <p style={{ fontSize: 12 }}>{FT_CHAR_MAP[selP2].archetype}<br />HP {FT_CHAR_MAP[selP2].hp} · {FT_CHAR_MAP[selP2].title}</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                {FT_CHAR_IDS.map((id) => (
                  <button key={id} className={`ft-pick-mini ${selP2 === id ? 'active' : ''}`} onClick={() => { audio.click(); setSelP2(id); }} data-testid={`ft-p2-pick-${id}`}>
                    <img src={assetUrl(FT_SPRITES[id].idleArt)} alt={FT_CHAR_MAP[id].name} />
                    <span>{FT_CHAR_MAP[id].name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {mode !== 'arcade' && (
          <div className="ft-card" style={{ marginBottom: 18 }}>
            <h4>选择对决舞台（4 大主题舞台）</h4>
            <div className="ft-stage-pick">
              {FT_STAGES.map((st) => (
                <button key={st.id} className={`ft-stage-btn ${stageId === st.id ? 'active' : ''}`} onClick={() => { audio.click(); setStageId(st.id); }} data-testid={`ft-stage-pick-${st.id}`}>
                  <img src={assetUrl(st.bg)} alt={st.name} />
                  <span>{st.name}</span>
                </button>
              ))}
            </div>
            {mode === 'versus' && (
              <div style={{ marginTop: 8, fontSize: 12.5, color: '#fda4af' }}>本地双人键位：1P = WASD 移动 + J 轻 / K 重 / L 必杀 / U 投 / I 防 / 空格超杀；2P = 方向键移动 + M 轻 / , 重 / . 必杀 / / 投 / N 防 / Enter 超杀（兼容小键盘 1–6）。</div>
            )}
          </div>
        )}

        {mode !== 'arcade' && (
          <div className="ft-card" style={{ marginBottom: 18, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <strong style={{ fontSize: 13.5 }}>AI 强度档位（非纯双人或木桩 AI 模式生效）：</strong>
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button key={d} className={`ft-btn sm ${diff === d ? 'gold' : 'ghost'}`} onClick={() => setDiff(d)} data-testid={`ft-diff-${d}`}>
                {d === 'easy' ? '新手适应' : d === 'normal' ? '标准立回' : '大师强者'}
              </button>
            ))}
          </div>
        )}

        {mode === 'arcade' && (
          <div className="ft-card" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h4>剧情辅助开关</h4>
              <p style={{ fontSize: 12 }}>「休闲剧情模式」会把剧情对手强度统一降为新手适应，适合想完整看完 16 场剧情演出的玩家。</p>
            </div>
            <button className={`ft-btn sm ${casualArcade ? 'gold' : 'ghost'}`} onClick={() => setCasualArcade((v) => !v)} data-testid="ft-casual-toggle">
              {casualArcade ? '✓ 休闲剧情已开启' : '开启休闲剧情模式'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderHud = (m: FtMatchState) => {
    const pct = (hp: number, max: number) => `${Math.max(0, Math.min(100, (hp / max) * 100))}%`;
    const hpClass = (hp: number, max: number) => (hp / max <= 0.25 ? 'low' : hp / max >= 0.5 ? 'high' : '');
    const c1 = FT_CHAR_MAP[m.p1.charId], c2 = FT_CHAR_MAP[m.p2.charId];
    return (
      <>
        <div className="ft-hud">
          <div className="ft-side-hud">
            <div className="ft-hp-row">
              <div className="ft-avatar"><img src={assetUrl(FT_SPRITES[m.p1.charId].idleArt)} alt={c1.name} /></div>
              <div className="ft-hp-col">
                <div className="ft-name-line"><span>{c1.name} <span style={{ fontSize: 10, color: '#93c5fd' }}>1P</span></span><span>{Math.ceil(m.p1.hp)}</span></div>
                <div className="ft-hp-bar">
                  <div className="ft-hp-trail" style={{ width: pct(m.p1.hp, m.p1.maxHp) }} />
                  <div className={`ft-hp-fill ${hpClass(m.p1.hp, m.p1.maxHp)}`} data-testid="ft-hp-p1" data-value={m.p1.hp} style={{ width: pct(m.p1.hp, m.p1.maxHp) }} />
                </div>
                <div className="ft-win-gems">
                  <div className={`ft-gem ${m.p1Wins >= 1 ? 'won' : ''}`} /><div className={`ft-gem ${m.p1Wins >= 2 ? 'won' : ''}`} />
                </div>
              </div>
            </div>
          </div>

          <div className="ft-timer-box">
            <div className="ft-timer-num" data-testid="ft-timer">{Math.max(0, Math.ceil(m.roundTimeFrames / 60))}</div>
            <div className="ft-round-label">ROUND {m.round}</div>
          </div>

          <div className="ft-side-hud" style={{ direction: 'rtl' }}>
            <div className="ft-hp-row" style={{ direction: 'ltr' }}>
              <div className="ft-hp-col" style={{ direction: 'ltr' }}>
                <div className="ft-name-line"><span>{m.p2Human ? '2P ' : ''}{c2.name}</span><span>{Math.ceil(m.p2.hp)}</span></div>
                <div className="ft-hp-bar">
                  <div className="ft-hp-trail" style={{ width: pct(m.p2.hp, m.p2.maxHp) }} />
                  <div className={`ft-hp-fill ${hpClass(m.p2.hp, m.p2.maxHp)}`} data-testid="ft-hp-p2" data-value={m.p2.hp} style={{ width: pct(m.p2.hp, m.p2.maxHp) }} />
                </div>
                <div className="ft-win-gems">
                  <div className={`ft-gem ${m.p2Wins >= 1 ? 'won' : ''}`} /><div className={`ft-gem ${m.p2Wins >= 2 ? 'won' : ''}`} />
                </div>
              </div>
              <div className="ft-avatar" style={{ borderColor: c2.color }}><img src={assetUrl(FT_SPRITES[m.p2.charId].idleArt)} alt={c2.name} /></div>
            </div>
          </div>
        </div>

        <div className="ft-meter-strip">
          <div className="ft-meter-box">
            <div className="ft-meter-lbl"><span>1P EX 能量</span><span>{m.p1.meter >= 100 ? '★ MAX 超杀就绪!' : m.p1.meter >= 50 ? '超杀可放!' : `${Math.floor(m.p1.meter)}/100`}</span></div>
            <div className="ft-meter-bar"><div className={`ft-meter-fill ${m.p1.meter >= 50 ? 'ready' : ''}`} style={{ width: `${m.p1.meter}%` }} data-testid="ft-meter-p1" data-value={m.p1.meter} /><div className="ft-meter-seg" /></div>
          </div>
          <div className="ft-meter-box" style={{ textAlign: 'right' }}>
            <div className="ft-meter-lbl"><span>{m.p2.meter >= 100 ? 'MAX 超杀就绪!' : m.p2.meter >= 50 ? '超杀可放!' : `${Math.floor(m.p2.meter)}/100`}</span><span>{m.p2Human ? '2P' : 'CPU'} EX 能量</span></div>
            <div className="ft-meter-bar" style={{ transform: 'skewX(16deg)' }}><div className={`ft-meter-fill ${m.p2.meter >= 50 ? 'ready' : ''}`} style={{ left: 'auto', right: 0, width: `${m.p2.meter}%` }} /><div className="ft-meter-seg" /></div>
          </div>
        </div>

        {m.hitCounter && m.hitCounter.count >= 2 && m.hitCounter.untilTick > m.tick && (
          <div className={`ft-combo-badge ${m.hitCounter.side === 'p1' ? 'left' : 'right'}`} data-testid="ft-combo-counter">
            <div className="ft-combo-num">{m.hitCounter.count} HITS</div>
            <div style={{ fontSize: 15, color: '#7dd3fc', marginTop: 4 }}>{m.hitCounter.damage} DAMAGE</div>
          </div>
        )}

        {m.banner && (
          <div className="ft-banner" data-testid="ft-banner" data-text={m.banner.text}>
            <div className="ft-banner-main" style={{ color: m.banner.color }}>{m.banner.text}</div>
            {m.banner.sub && <div className="ft-banner-sub">{m.banner.sub}</div>}
          </div>
        )}
      </>
    );
  };

  const renderBattle = () => {
    const m = matchRef.current;
    if (!m) return null;
    const c1 = FT_CHAR_MAP[m.p1.charId];
    const stage = FT_STAGES.find((st) => st.id === m.stageId) || FT_STAGES[0];
    return (
      <div className="ft-battle-shell" data-testid="ftg-battle" data-phase={m.phase}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 14px', background: 'rgba(12,18,42,0.95)', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12, color: '#cbd5e1' }}>
            <span className="ft-chip gold">{mode === 'arcade' ? `街机第 ${(arcadeInfo?.stageIdx ?? 0) + 1} / 3 战` : mode === 'versus' ? '本地双人对战' : '自由练习道场'}</span>
            <span style={{ color: c1.color, fontWeight: 800 }}>{c1.name}</span>
            <span style={{ color: '#64748b' }}>VS</span>
            <span style={{ color: FT_CHAR_MAP[m.p2.charId].color, fontWeight: 800 }}>{FT_CHAR_MAP[m.p2.charId].name}</span>
            <span className="ft-hide-sm" style={{ color: '#94a3b8' }}>· {stage.name}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="ft-btn sm ghost" onClick={() => setMoveListOpen((v) => !v)} data-testid="ft-movelist-btn"><List size={13} /> 出招表 {moveListOpen ? '×' : ''}</button>
            <button className="ft-btn sm ghost" onClick={() => setShowTouch((v) => !v)} data-testid="ft-touch-toggle"><Gamepad2 size={13} /> 虚拟键 {showTouch ? '开' : '关'}</button>
            <button className="ft-btn sm gold" onClick={() => setPauseMenuOpen(true)} data-testid="ft-pause-btn"><Pause size={13} /> 菜单 (Esc)</button>
          </div>
        </div>

        <div className="ft-stage-box" data-testid="ft-stage-box">
          <canvas ref={canvasRef} className="ft-canvas" data-testid="ft-canvas" />
          {renderHud(m)}

          {/* 出招表浮层 */}
          {moveListOpen && (
            <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(390px, 92%)', zIndex: 12, background: 'rgba(7, 12, 32, 0.95)', borderLeft: '1px solid rgba(129,140,248,0.5)', padding: 14, overflowY: 'auto' }} data-testid="ft-movelist-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ color: c1.color, fontSize: 15 }}>{c1.name} · 出招与连段表</strong>
                <button className="ft-icon-btn" onClick={() => setMoveListOpen(false)} data-testid="ft-movelist-close"><X size={14} /></button>
              </div>
              <div style={{ fontSize: 11.5, color: '#cbd5e1', marginBottom: 8 }}>方向以角色面朝对手为准：← 为后撤，→ 为前进。按住后方向（拉后）或按 I 都能防御！</div>
              {Object.values(c1.skills).map((sk) => (
                <div key={sk.id} style={{ borderBottom: '1px solid rgba(129,140,248,0.16)', padding: '5px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, fontWeight: 800 }}>
                    <span style={{ color: sk.color }}>{sk.name}</span><span style={{ color: '#fde047', fontSize: 11 }}>{sk.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#a5b4fc', marginTop: 2 }}>{sk.desc}</div>
                </div>
              ))}
              <div style={{ marginTop: 10, padding: 8, background: 'rgba(30,58,138,0.28)', borderRadius: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 900, color: '#fde047', marginBottom: 4 }}>推荐连段配方</div>
                {COMBO_RECIPES[m.p1.charId].map((r, i) => <div key={i} style={{ fontSize: 11.5, color: '#e0e7ff', marginBottom: 3 }}>• {r}</div>)}
              </div>
            </div>
          )}
        </div>

        {/* 练习模式实时工具栏 */}
        {mode === 'practice' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '7px 14px', background: 'rgba(16,26,60,0.95)', alignItems: 'center' }} data-testid="ft-practice-bar">
            <span style={{ fontSize: 12, fontWeight: 800, color: '#6ee7b7' }}>道场设置：</span>
            <button className={`ft-btn sm ${m.practice.infHp ? 'gold' : 'ghost'}`} onClick={() => { m.practice.infHp = !m.practice.infHp; forceHud(); }} data-testid="ft-opt-infhp">无限回血 {m.practice.infHp ? '开' : '关'}</button>
            <button className={`ft-btn sm ${m.practice.infMeter ? 'gold' : 'ghost'}`} onClick={() => { m.practice.infMeter = !m.practice.infMeter; forceHud(); }} data-testid="ft-opt-infmet">无限能量 {m.practice.infMeter ? '开' : '关'}</button>
            {(['stand', 'crouch', 'block', 'ai'] as const).map((b) => (
              <button key={b} className={`ft-btn sm ${m.practice.dummyBehavior === b ? 'cyan' : 'ghost'}`} onClick={() => { m.practice.dummyBehavior = b; forceHud(); }} data-testid={`ft-opt-dummy-${b}`}>
                {b === 'stand' ? '木桩站立' : b === 'crouch' ? '木桩蹲姿' : b === 'block' ? '木桩自动防' : 'AI 实战陪练'}
              </button>
            ))}
            <button className="ft-btn sm ghost" onClick={() => { m.p1.x = 370; m.p2.x = 910; m.p1.y = 0; m.p2.y = 0; m.p1.hp = m.p1.maxHp; m.p2.hp = m.p2.maxHp; m.p1.meter = 0; m.p2.meter = 0; m.p1.state = 'idle'; m.p2.state = 'idle'; m.p1.atk = null; m.p2.atk = null; m.projectiles = []; forceHud(); }} data-testid="ft-opt-reset-pos">重置位置与血量</button>
          </div>
        )}

        {/* 桌面快速键位提示条（无虚拟键时显示） */}
        {!showTouch && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', padding: '7px 10px', background: '#070c1d', fontSize: 11.5, color: '#cbd5e1' }}>
            <span><span className="ft-kbd">A/D</span>移动</span>
            <span><span className="ft-kbd">W/S</span>跳/蹲</span>
            <span><span className="ft-kbd">J</span>轻击</span>
            <span><span className="ft-kbd">K</span>重击</span>
            <span><span className="ft-kbd">L</span>必杀</span>
            <span><span className="ft-kbd">U</span>投技</span>
            <span><span className="ft-kbd">I</span>防御/弹反</span>
            <span><span className="ft-kbd">Space</span>超杀</span>
            <span style={{ color: '#fde047' }}>技巧：↓+L 或 ←+L 变招，↓↘→+L 放 EX 必杀，拉后也能防！</span>
          </div>
        )}

        {/* 手机/鼠标虚拟操作面板 */}
        {showTouch && (
          <div className="ft-touch-panel" data-testid="ft-touch-panel">
            <div className="ft-dpad" aria-label="方向键">
              <div />
              <button className="ft-dpad-btn" data-testid="ft-dir-up" onPointerDown={() => dirDown('up')} onPointerUp={() => dirUp('up')} onPointerLeave={() => dirUp('up')} onPointerCancel={() => dirUp('up')}>↑</button>
              <div />
              <button className="ft-dpad-btn" data-testid="ft-dir-left" onPointerDown={() => dirDown('left')} onPointerUp={() => dirUp('left')} onPointerLeave={() => dirUp('left')} onPointerCancel={() => dirUp('left')}>←</button>
              <button className="ft-dpad-btn" data-testid="ft-dir-down" onPointerDown={() => dirDown('down')} onPointerUp={() => dirUp('down')} onPointerLeave={() => dirUp('down')} onPointerCancel={() => dirUp('down')}>↓</button>
              <button className="ft-dpad-btn" data-testid="ft-dir-right" onPointerDown={() => dirDown('right')} onPointerUp={() => dirUp('right')} onPointerLeave={() => dirUp('right')} onPointerCancel={() => dirUp('right')}>→</button>
            </div>
            <div style={{ fontSize: 10.5, color: '#94a3b8', textAlign: 'center', maxWidth: 170 }}>
              点按出招 · 长按方向移动<br />按住「防」或左下「←拉后」格挡
            </div>
            <div className="ft-act-pad">
              <button className="ft-pad-btn lp" data-testid="ft-btn-lp" onPointerDown={() => pulseVirtual('lp')}>轻 J</button>
              <button className="ft-pad-btn hp" data-testid="ft-btn-hp" onPointerDown={() => pulseVirtual('hp')}>重 K</button>
              <button className="ft-pad-btn sp" data-testid="ft-btn-sp" onPointerDown={() => pulseVirtual('sp')}>必杀 L</button>
              <button className="ft-pad-btn th" data-testid="ft-btn-th" onPointerDown={() => pulseVirtual('th')}>投 U</button>
              <button className="ft-pad-btn gr" data-testid="ft-btn-gr" onPointerDown={() => pulseVirtual('gr')}>防 I</button>
              <button className="ft-pad-btn sup" data-testid="ft-btn-sup" onPointerDown={() => pulseVirtual('sup')}>超杀</button>
            </div>
          </div>
        )}

        {/* 超杀全屏立绘 Cut-in */}
        {m.cutin && (
          <div className="ft-cutin-layer" data-testid="ft-super-cutin" data-max={m.cutin.isMax ? '1' : '0'}>
            <div className="ft-cutin-art-box">
              <img src={assetUrl(m.cutin.art)} alt={m.cutin.skillName} />
            </div>
            <div className="ft-cutin-text">
              <div className="ft-cutin-tag">{m.cutin.isMax ? '★ MAX ULTIMATE · 极限超杀' : 'ULTIMATE · 超杀解放'}</div>
              <div className="ft-cutin-name">{m.cutin.skillName}</div>
              <div className="ft-cutin-quote">{m.cutin.quote}</div>
            </div>
          </div>
        )}

        {/* 比赛结算弹窗 */}
        {m.phase === 'matchEnd' && !story && (
          <div className="ft-mask" data-testid="ft-result-modal">
            <div className="ft-modal" style={{ maxWidth: 560, textAlign: 'center' }}>
              <div className="ft-eyebrow" style={{ color: m.winner === 'p1' || mode === 'versus' ? '#fde047' : '#fb7185' }}>
                {mode === 'arcade' ? 'STAGE CLEAR' : mode === 'versus' ? 'VICTORY · 感谢对战' : 'TRAINING MATCH OVER'}
              </div>
              <h2 data-testid="ft-result-title" style={{ fontSize: 32, margin: '10px 0', color: m.winner === 'p1' ? '#fde047' : m.winner === 'draw' ? '#cbd5e1' : '#fb7185' }}>
                {mode === 'versus' ? `${m.winner === 'draw' ? '双方平手' : (m.winner === 'p1' ? c1.name : FT_CHAR_MAP[m.p2.charId].name) + ' 获胜！'}` : m.winner === 'p1' ? '胜 利 · VICTORY！' : '败 北 · CONTINUE？'}
              </h2>
              <div style={{ fontSize: 14, color: '#c7d2fe', marginBottom: 12 }}>最终大比分：<strong style={{ color: '#fde047', fontSize: 20 }}>{m.p1Wins} : {m.p2Wins}</strong></div>
              <div className="ft-grid-3" style={{ marginBottom: 14, gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <div className="ft-card" style={{ padding: 10 }}><span style={{ fontSize: 11, color: '#a5b4fc' }}>1P 最高连段</span><strong style={{ fontSize: 20, color: '#7dd3fc' }}>{m.p1.stats.maxCombo} HITS</strong></div>
                <div className="ft-card" style={{ padding: 10 }}><span style={{ fontSize: 11, color: '#a5b4fc' }}>1P 超杀释放</span><strong style={{ fontSize: 20, color: '#fde047' }}>{m.p1.stats.supersUsed} 次</strong></div>
                <div className="ft-card" style={{ padding: 10 }}><span style={{ fontSize: 11, color: '#a5b4fc' }}>1P 精准弹反</span><strong style={{ fontSize: 20, color: '#5eead4' }}>{m.p1.stats.justGuards} 次</strong></div>
              </div>
              {mode === 'arcade' && m.winner !== 'p1' && (
                <p style={{ fontSize: 13, color: '#fda4af', lineHeight: 1.6 }}>{ARCADE_SCRIPTS[arcadeInfo?.charId || m.p1.charId].stages[arcadeInfo?.stageIdx || 0].lose[0]?.text}</p>
              )}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                {mode === 'arcade' && m.winner === 'p1' ? (
                  <button className="ft-btn gold" onClick={handleArcadeNextAfterWin} data-testid="ft-result-next">
                    {(arcadeInfo?.stageIdx ?? 0) < 2 ? '进入战后剧情 · 下一场' : '迎接大结局'} <ChevronRight size={15} />
                  </button>
                ) : mode === 'arcade' ? (
                  <>
                    <button className="ft-btn primary ft-btn gold" onClick={() => { if (arcadeRef.current) launchArcadeStage(arcadeRef.current.charId, arcadeRef.current.stageIdx, false); }} data-testid="ft-retry-match"><RotateCcw size={14} /> 立即重试本场</button>
                    <button className="ft-btn ghost" onClick={() => openSelectFor('arcade')} data-testid="ft-back-select">更换角色</button>
                  </>
                ) : (
                  <>
                    <button className="ft-btn gold" onClick={() => {
                      const p1c = m.p1.charId, p2c = m.p2.charId, stg = m.stageId;
                      startBattleMatch(p1c, p2c, mode, stg, diff);
                    }} data-testid="ft-rematch"><RotateCcw size={14} /> 再来一局</button>
                    <button className="ft-btn ghost" onClick={() => openSelectFor(mode)} data-testid="ft-back-select">重新选人</button>
                  </>
                )}
                <button className="ft-btn ghost" onClick={() => { setMatch(null); matchRef.current = null; setArcadeInfo(null); setView('home'); if (!audio.muted) audio.startBgm('menu'); }} data-testid="ft-back-home">回主菜单</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderStoryModal = () => {
    if (!story) return null;
    const line = story.lines[story.idx] || story.lines[0];
    if (!line) return null;
    const metaSp = SPEAKER_META[line.speaker];
    const who = line.customName || metaSp?.name || (FT_CHAR_MAP[line.speaker as FighterId]?.name) || '旁白';
    const whoColor = line.customColor || metaSp?.color || FT_CHAR_MAP[line.speaker as FighterId]?.color || '#93c5fd';
    let portraitNode: React.ReactNode = <div className="narr-orb">✦</div>;
    if (line.customAvatar) {
      portraitNode = <img src={assetUrl(line.customAvatar)} alt={who} className="ava" />;
    } else if (FT_CHAR_MAP[line.speaker as FighterId]) {
      portraitNode = <img src={assetUrl(FT_FACE_MAP[line.speaker as FighterId])} alt={who} className="ava" />;
    } else {
      const im = speakerImg(line.speaker);
      if (im) portraitNode = <img src={im} alt={who} className="ava" />;
    }
    const isLast = story.idx >= story.lines.length - 1;
    return (
      <div className="ft-mask" onClick={() => nextStoryLine()} data-testid="ft-story-modal">
        <div className="ft-modal" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div>
              <div className="ft-eyebrow">STORY MODE · 星夜物语</div>
              <h3 style={{ margin: '4px 0 0', fontSize: 19, color: '#fde047' }}>{story.title}</h3>
            </div>
            <span className="ft-chip">对话 {story.idx + 1} / {story.lines.length}</span>
          </div>
          <div className="ft-vn-box" onClick={nextStoryLine}>
            <div className="ft-vn-portrait">{portraitNode}</div>
            <div className="ft-vn-text">
              <div className="ft-vn-who" data-testid="ft-story-who" style={{ color: whoColor }}>{who}</div>
              <div className="ft-vn-line" data-testid="ft-story-text" data-idx={story.idx}>{line.text}</div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
            <button className="ft-btn ghost" onClick={closeStoryFinish} data-testid="ft-story-skip">跳过本场剧情 ▶▶</button>
            <button className="ft-btn gold" onClick={nextStoryLine} data-testid="ft-story-next">{isLast ? '继续 ▶' : '下一句'} <ChevronRight size={14} /></button>
          </div>
        </div>
      </div>
    );
  };

  const renderPauseModal = () => pauseMenuOpen && (
    <div className="ft-mask" data-testid="ft-pause-modal">
      <div className="ft-modal" style={{ maxWidth: 460, textAlign: 'center' }}>
        <h3 style={{ fontSize: 26, color: '#fde047', marginTop: 0 }}>比赛暂停 · PAUSED</h3>
        <p style={{ fontSize: 13, color: '#cbd5e1' }}>星夜不会催促任何人。深呼吸，想好下一套连招再上场！</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
          <button className="ft-btn cyan" onClick={() => setPauseMenuOpen(false)} data-testid="ft-pause-resume">继续战斗</button>
          <button className="ft-btn gold" onClick={() => {
            setPauseMenuOpen(false);
            const m = matchRef.current;
            if (!m) return;
            if (mode === 'arcade' && arcadeRef.current) launchArcadeStage(arcadeRef.current.charId, arcadeRef.current.stageIdx, false);
            else startBattleMatch(m.p1.charId, m.p2.charId, mode, m.stageId, diff);
          }} data-testid="ft-pause-retry">重新开始本场比赛</button>
          <button className="ft-btn ghost" onClick={() => { setPauseMenuOpen(false); openSelectFor(mode); }}>返回角色选择</button>
          <button className="ft-btn red" onClick={() => { setPauseMenuOpen(false); setMatch(null); matchRef.current = null; setArcadeInfo(null); setView('home'); }} data-testid="ft-quit-battle">退出到主菜单</button>
        </div>
      </div>
    </div>
  );

  const renderHelpModal = () => helpOpen && (
    <div className="ft-mask" onClick={() => setHelpOpen(false)} data-testid="ft-help-modal">
      <div className="ft-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 22, color: '#fde047' }}>格斗手册 · 键位与进阶技巧</h3>
          <button className="ft-icon-btn" onClick={() => setHelpOpen(false)} data-testid="ft-help-close"><X size={16} /></button>
        </div>
        <div className="ft-help-grid">
          <div className="ft-card">
            <h4 style={{ color: '#38bdf8' }}>1P 键位（剧情 / 练习 / 双人通用）</h4>
            <p>
              <span className="ft-kbd">A</span><span className="ft-kbd">D</span> 左右移动（按住「远离对手方向」即拉后自动防御）<br />
              <span className="ft-kbd">W</span> 跳跃 · <span className="ft-kbd">S</span> 下蹲（蹲防可防下段）<br />
              <span className="ft-kbd">J</span> 轻攻击 · <span className="ft-kbd">K</span> 重攻击<br />
              <span className="ft-kbd">L</span> 必杀技（裸按 / →+L / ←+L 三种变招）<br />
              <span className="ft-kbd">U</span> 近身投技（破防） · <span className="ft-kbd">I</span> 防御架势 / 精准弹反<br />
              <span className="ft-kbd">Space</span> 超杀（耗 50 能量，满 100 自动升 MAX）<br />
              剧情/练习时也可直接用方向键移动，空格键放大招！
            </p>
          </div>
          <div className="ft-card">
            <h4 style={{ color: '#fb7185' }}>2P 键位（本地双人对战）</h4>
            <p>
              <span className="ft-kbd">←</span><span className="ft-kbd">→</span> 移动 · <span className="ft-kbd">↑</span> 跳 · <span className="ft-kbd">↓</span> 蹲<br />
              <span className="ft-kbd">M</span> 轻击（或小键盘 1）<br />
              <span className="ft-kbd">,</span> 重击（或小键盘 2）<br />
              <span className="ft-kbd">.</span> 必杀（或小键盘 3）<br />
              <span className="ft-kbd">/</span> 投技（或小键盘 4）<br />
              <span className="ft-kbd">N</span> 防御/弹反（或小键盘 5）<br />
              <span className="ft-kbd">Enter</span> 超杀（或小键盘 6）
            </p>
          </div>
          <div className="ft-card">
            <h4 style={{ color: '#fde047' }}>进阶机制（正统格斗博弈）</h4>
            <p>
              • <strong>经典搓招</strong>：↓ → ↘（下、下前、前）按 L 触发 <strong>EX 强化必杀</strong>（耗 20 能量）；←↙↓（下、下后、后）或 ←+L 触发对空/防御技。<br />
              • <strong>Just Guard 精准弹反</strong>（致敬《影之刃零》TGA 最佳动作杀气博弈）：在对手攻击即将命中的前 6 帧刚按下 I（或刚按下后方向），触发金色火花：0 伤害、回复 18 能量、近战对手陷入 16 帧大硬直任你反打！<br />
              • <strong>站防与蹲防</strong>：中段技能站防蹲防都挡得住；<strong>下段扫腿（↓+K）与有珠黑狼</strong>专破站防，必须按住 ↓（蹲防）才能防住！<br />
              • <strong>投技与拆投</strong>：U 投技无视防御，近身抓住扔飞；被投前 10 帧内你也按 U 就能触发<strong>投技拆解</strong>双方弹开。
            </p>
          </div>
          <div className="ft-card">
            <h4 style={{ color: '#6ee7b7' }}>连段取消与能量系统</h4>
            <p>
              • <strong>目押链</strong>：轻击 J 命中后可连按 J 接重击 K，重击/普通技命中或被防住时按 L 可<strong>必杀取消</strong>，或按 Space 直接<strong>超杀取消</strong>。<br />
              • <strong>伤害修正</strong>：连招越往后单发伤害越低（最低 32%），倒地期间无敌不会被鞭尸，保证每场都有翻盘机会。<br />
              • <strong>对波抵消</strong>：普通魔弹相撞会同时湮灭（厚血黑狼和超杀光束不会被抵消）。<br />
              • 每局能量继承，三局两胜，60 秒倒计时按血量比例判胜。
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <button className="ft-btn cyan" onClick={() => setHelpOpen(false)} data-testid="ft-help-ok">明白了，上场！</button>
        </div>
      </div>
    </div>
  );

  return createPortal(
    <div className="ft-root" data-testid="ftg-root" data-view={view} onPointerDown={ensureAudioAndBgm}>
      <div className="ft-top">
        <div className="ft-brand" onClick={() => {
          if (view === 'battle') setPauseMenuOpen(true);
          else if (view === 'select') setView('home');
          else onClose();
        }}>
          <div className="ft-logo" />
          <div>
            <div className="ft-title">星夜魔导格斗祭</div>
            <div className="ft-sub">MAGUS CLASH · 魔法使之夜 × 魔女之旅 × 芙莉莲</div>
          </div>
        </div>
        <div className="ft-top-actions">
          {view !== 'home' && (
            <button className="ft-btn sm ghost" onClick={() => { if (view === 'battle') setPauseMenuOpen(true); else setView('home'); }} data-testid="ft-nav-home">
              <Home size={13} /> {view === 'battle' ? '战斗菜单' : '主菜单'}
            </button>
          )}
          <span className="ft-chip gold ft-hide-sm"><Trophy size={11} /> 通关 {meta.clearedChars.length}/4</span>
          <button className="ft-icon-btn" onClick={() => setHelpOpen(true)} title="操作与出招指南" data-testid="ft-help-btn"><HelpCircle size={16} /></button>
          <button className="ft-icon-btn" onClick={() => {
            audio.muted = !audio.muted;
            setMuted(audio.muted);
            if (audio.muted) audio.stopBgm();
            else { bgmStartedRef.current = true; audio.unlock(); audio.startBgm(viewRef.current === 'battle' ? 'battle' : 'menu'); }
          }} title={muted ? '开启声音' : '静音'} data-testid="ft-mute-btn">{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
          <button className="ft-icon-btn" onClick={() => { if (view === 'battle') setPauseMenuOpen(true); else onClose(); }} title={view === 'battle' ? '打开战斗菜单 (Esc)' : '关闭 (Esc)'} data-testid="ftg-close-btn"><X size={18} /></button>
        </div>
      </div>

      {view === 'home' && <div className="ft-body">{renderHome()}</div>}
      {view === 'select' && <div className="ft-body">{renderSelect()}</div>}
      {view === 'battle' && renderBattle()}

      {renderStoryModal()}
      {renderPauseModal()}
      {renderHelpModal()}
      <div style={{ display: 'none' }}><Sparkles size={1} /><Play size={1} /><Shield size={1} /><Zap size={1} /><Award size={1} /></div>
    </div>,
    document.body,
  );
};
