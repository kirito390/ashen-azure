import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Play, Pause, Volume2, VolumeX, HelpCircle, Swords, Shield, Zap, Trophy,
  ChevronRight, RotateCcw, ArrowRight, Sparkles, BookOpen, AlertTriangle, Home, SkipForward, Heart,
} from 'lucide-react';
import { assetUrl } from '../game/config';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';
import { OPERATORS, OPERATOR_ORDER, ENEMIES, TD_COLS, TD_ROWS, TD_CELL, TD_W, TD_H } from './tdData';
import type { Dir } from './tdData';
import { TD_LEVELS, ENDLESS_LEVEL } from './tdLevels';
import type { TDLevelDef } from './tdLevels';
import {
  createTDState, stepEngine, deployOperator, retreatOperator, activateSkill, canActivateSkill,
  canDeployOperator, getOpDeployCost, startBattle, callNextWaveEarly, effectiveBlockCount,
  opEffectiveAtk, opEffectiveDef, autoPlayAction, getPriorityList, spawnEnemy, getLevelDef } from './tdEngine';
import type { TDState } from './tdEngine';
import { renderTDCanvas, RENDER_SCALE } from './tdRender';
import { TDAudio } from './tdAudio';
import './td.css';

const LS_STARS = 'grimoire_td_stars_v1';
const LS_ENDLESS = 'grimoire_td_endless_best_v1';

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function saveJson(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}

const DIR_LABEL: Record<Dir, string> = { right: '朝右 →', down: '朝下 ↓', left: '朝左 ←', up: '朝上 ↑' };

export const TowerDefense: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const audioRef = useRef<TDAudio | null>(null);
  if (!audioRef.current) audioRef.current = new TDAudio();
  const audio = audioRef.current;

  const [screen, setScreen] = useState<'hall' | 'battle'>('hall');
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [storyModal, setStoryModal] = useState<{ levelId: string; title: string; lines: { speaker: string; name?: string; text: string }[] } | null>(null);

  const [starsMap, setStarsMap] = useState<Record<string, number>>(() => loadJson(LS_STARS, {}));
  const [endlessBest, setEndlessBest] = useState<number>(() => loadJson(LS_ENDLESS, 0));

  // Engine state (mutable ref for RAF, hudTick for React re-render)
  const stateRef = useRef<TDState | null>(null);
  const [, setHudTick] = useState(0);
  const bumpHud = useCallback(() => setHudTick((n) => n + 1), []);

  const [deployCharId, setDeployCharId] = useState<string | null>(null);
  const [selectedOpUid, setSelectedOpUid] = useState<number | null>(null);
  const [pendingCell, setPendingCell] = useState<{ col: number; row: number } | null>(null);
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 832, h: 448 });
  const [skillStrip, setSkillStrip] = useState<{ name: string; quote: string; color: string; speaker: string; key: number } | null>(null);
  const [endModal, setEndModal] = useState<{ status: 'victory' | 'defeat'; stars: number; wave: number; kills: number; lp: number } | null>(null);
  const [hintFlash, setHintFlash] = useState<{ charId: string; col: number; row: number; text: string } | null>(null);

  const viewRef = useRef({ deployCharId, selectedOpUid, hoverCell, pendingCell });
  viewRef.current = { deployCharId, selectedOpUid, hoverCell, pendingCell };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardWrapRef = useRef<HTMLDivElement | null>(null);
  const processedEndRef = useRef(false);
  const lastSkillNonceRef = useRef(0);
  const lastAlertNonceRef = useRef(0);
  const audioFxSeenRef = useRef<Set<number>>(new Set());
  const timersRef = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  // Handle persistent rewards / end states consistently (called from RAF, UI actions, and debug step)
  const handleEndIfNeeded = useCallback((s: TDState) => {
    if (s.status !== 'victory' && s.status !== 'defeat') return;
    if (processedEndRef.current) return;
    processedEndRef.current = true;

    let earnedStars = 0;
    if (s.status === 'victory' && !s.isEndless) {
      earnedStars = s.lp === s.lpMax ? 3 : s.lp >= Math.ceil(s.lpMax * 0.4) ? 2 : 1;
      const cur = loadJson<Record<string, number>>(LS_STARS, {});
      const nx = { ...cur, [s.levelId]: Math.max(cur[s.levelId] || 0, earnedStars) };
      saveJson(LS_STARS, nx);
      setStarsMap(nx);
      audio.victory();
    } else if (s.status === 'defeat') {
      audio.defeat();
      if (s.isEndless) {
        const reached = Math.max(1, s.waveIndex + 1);
        const best = Math.max(loadJson<number>(LS_ENDLESS, 0), reached);
        saveJson(LS_ENDLESS, best);
        setEndlessBest(best);
      }
    }
    const waveNum = s.waveIndex + 1;
    const stats = { status: s.status as 'victory' | 'defeat', stars: earnedStars, wave: waveNum, kills: s.kills, lp: s.lp };
    later(() => {
      if (stateRef.current === s) setEndModal(stats);
    }, 600);
  }, [audio, later]);

  // RAF loop: fixed timestep simulation + 60fps canvas render + 10Hz HUD sync + audio cues
  useEffect(() => {
    if (screen !== 'battle') return;
    let raf = 0;
    let lastNow = performance.now();
    let acc = 0;
    let hudTimer = 0;
    const FIXED = 1 / 60;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const s = stateRef.current;
      const canvas = canvasRef.current;
      if (!s || !canvas) { lastNow = now; return; }
      const dtReal = Math.min(0.06, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;

      if (s.status === 'playing' && !s.paused) {
        acc += dtReal * s.speed;
        let guard = 0;
        while (acc >= FIXED && guard < 20) {
          stepEngine(s, FIXED);
          acc -= FIXED;
          guard++;
        }
        if (guard >= 20) acc = 0;
      }

      // Draw canvas
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const v = viewRef.current;
        renderTDCanvas(ctx, s, {
          hoverCell: v.hoverCell,
          deployCharId: v.deployCharId,
          selectedOpUid: v.selectedOpUid,
          highlightedCharIds: [],
        });
      }

      // Audio cues from new fx
      for (const f of s.fx) {
        if (audioFxSeenRef.current.has(f.id)) continue;
        audioFxSeenRef.current.add(f.id);
        if (f.kind === 'explosion') audio.boom();
        else if (f.kind === 'beam') audio.laser();
        else if (f.kind === 'interrupt') audio.interrupt();
        else if (f.kind === 'gold_wave') audio.gold();
        else if (f.kind === 'slam') audio.thunder();
        else if (f.kind === 'enemy_die') audio.hit();
        else if (f.kind === 'wind' || f.kind === 'bolt' || f.kind === 'orb') audio.shoot();
      }
      if (audioFxSeenRef.current.size > 1200) {
        const cutoff = s.nextFxId - 600;
        for (const id of audioFxSeenRef.current) if (id < cutoff) audioFxSeenRef.current.delete(id);
      }

      hudTimer += dtReal;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        handleEndIfNeeded(s);
        bumpHud();
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [screen, bumpHud, handleEndIfNeeded, audio]);

  // ResizeObserver for crisp aspect-fit board
  useEffect(() => {
    if (screen !== 'battle') return;
    const el = boardWrapRef.current;
    if (!el) return;
    const update = () => {
      const ratio = TD_W / TD_H;
      if (window.innerWidth <= 760) {
        // Mobile: derive size purely from container width (never feed child height back into parent measurement)
        const cw = el.clientWidth - 8;
        if (cw <= 20) return;
        const w = Math.max(180, Math.floor(cw));
        const h = Math.round(w / ratio);
        setBoxSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
        return;
      }
      const cw = el.clientWidth - 12;
      const ch = el.clientHeight - 12;
      if (cw <= 10 || ch <= 10) return;
      let w = cw, h = w / ratio;
      if (h > ch) { h = ch; w = h * ratio; }
      const fw = Math.max(120, Math.floor(w)), fh = Math.max(60, Math.floor(h));
      setBoxSize((prev) => (prev.w === fw && prev.h === fh ? prev : { w: fw, h: fh }));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => { ro.disconnect(); window.removeEventListener('resize', update); };
  }, [screen]);

  // Watch for skill banners & alert toasts & gold chant alarm sound via polling on hudTick
  useEffect(() => {
    if (screen !== 'battle') return;
    const s = stateRef.current;
    if (!s) return;
    if (s.skillBanner && s.skillBanner.nonce !== lastSkillNonceRef.current) {
      lastSkillNonceRef.current = s.skillBanner.nonce;
      const b = s.skillBanner;
      const def = OPERATORS[b.charId];
      setSkillStrip({ name: b.skillName, quote: b.quote, color: b.color, speaker: def.speaker, key: b.nonce });
      audio.skill();
      later(() => setSkillStrip((cur) => (cur && cur.key === b.nonce ? null : cur)), 2300);
    }
    if (s.alertMessage && s.alertMessage.nonce !== lastAlertNonceRef.current) {
      lastAlertNonceRef.current = s.alertMessage.nonce;
      if (s.alertMessage.text.includes('马哈特正在咏唱')) audio.alarm();
      later(() => { if (stateRef.current) stateRef.current.alertMessage = null; bumpHud(); }, 2300);
    }
  });

  // Level lifecycle
  const enterLevel = useCallback((levelId: string, seed?: number, withStory = true) => {
    clearTimers();
    audio.unlock();
    const level = getLevelDef(levelId);
    const fresh = createTDState(levelId, seed);
    stateRef.current = fresh;
    processedEndRef.current = false;
    lastSkillNonceRef.current = 0;
    lastAlertNonceRef.current = 0;
    audioFxSeenRef.current = new Set();
    setDeployCharId(null);
    setSelectedOpUid(null);
    setPendingCell(null);
    setEndModal(null);
    setSkillStrip(null);
    setHintFlash(null);
    setStoryModal(null);
    setScreen('battle');
    if (withStory && level.intro.length > 0) {
      setStoryModal({ levelId, title: `${level.chapter} · ${level.name}`, lines: level.intro });
    }
    bumpHud();
  }, [clearTimers, audio, bumpHud]);

  const backToHall = useCallback(() => {
    clearTimers();
    stateRef.current = null;
    setScreen('hall');
    setStoryModal(null);
    setEndModal(null);
    setDeployCharId(null);
    setSelectedOpUid(null);
    setPendingCell(null);
    setSkillStrip(null);
    audio.click();
  }, [clearTimers, audio]);

  const closeAll = useCallback(() => {
    clearTimers();
    onClose();
  }, [clearTimers, onClose]);

  // Board interactions
  const pickOperatorCard = useCallback((charId: string) => {
    const s = stateRef.current;
    if (!s || s.status === 'victory' || s.status === 'defeat') return;
    audio.unlock();
    setHintFlash(null);
    const onField = s.operators.find((o) => o.charId === charId);
    if (onField) {
      // Already deployed -> select operator to inspect / cast skill
      setDeployCharId(null);
      setPendingCell(null);
      setSelectedOpUid(onField.uid);
      audio.click();
      bumpHud();
      return;
    }
    if (deployCharId === charId) {
      setDeployCharId(null);
      setPendingCell(null);
    } else {
      setDeployCharId(charId);
      setSelectedOpUid(null);
      setPendingCell(null);
      audio.click();
      const cost = getOpDeployCost(s, charId);
      if (s.dp < cost) {
        s.alertMessage = { text: `部署费用不足（需要 ${cost} DP，当前 ${Math.floor(s.dp)}）`, color: '#fde68a', nonce: ++s.nextUid };
      } else if ((s.cooldowns[charId] || 0) > 0) {
        s.alertMessage = { text: `该干员再部署冷却中（剩余 ${Math.ceil(s.cooldowns[charId])} 秒）`, color: '#fde68a', nonce: ++s.nextUid };
      }
    }
    bumpHud();
  }, [deployCharId, audio, bumpHud]);

  const handleCanvasClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    const canvas = canvasRef.current;
    if (!s || !canvas || s.status === 'victory' || s.status === 'defeat') return;
    audio.unlock();
    setHintFlash(null);
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * TD_COLS);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * TD_ROWS);
    if (col < 0 || col >= TD_COLS || row < 0 || row >= TD_ROWS) return;

    if (deployCharId) {
      const chk = canDeployOperator(s, deployCharId, col, row);
      if (chk.ok) {
        setPendingCell({ col, row }); // open direction compass!
        audio.click();
      } else {
        // If clicking an already deployed operator while holding a card, inspect them instead
        const hitOp = s.operators.find((o) => o.col === col && o.row === row);
        if (hitOp) {
          setSelectedOpUid(hitOp.uid);
          setDeployCharId(null);
          setPendingCell(null);
          audio.click();
        } else {
          s.alertMessage = { text: chk.reason || '此处不可部署', color: '#fca5a5', nonce: ++s.nextUid };
          audio.click();
        }
      }
      bumpHud();
      return;
    }

    // No card in hand -> inspect operator on clicked cell
    const hitOp = s.operators.find((o) => o.col === col && o.row === row);
    if (hitOp) {
      setSelectedOpUid(hitOp.uid);
      audio.click();
    } else {
      setSelectedOpUid(null);
    }
    bumpHud();
  }, [deployCharId, audio, bumpHud]);

  const handleCanvasMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor(((e.clientX - rect.left) / rect.width) * TD_COLS);
    const row = Math.floor(((e.clientY - rect.top) / rect.height) * TD_ROWS);
    if (col >= 0 && col < TD_COLS && row >= 0 && row < TD_ROWS) {
      if (!hoverCell || hoverCell.col !== col || hoverCell.row !== row) setHoverCell({ col, row });
    }
  }, [hoverCell]);

  const doPlaceWithDir = useCallback((dir: Dir) => {
    const s = stateRef.current;
    if (!s || !deployCharId || !pendingCell) return;
    const res = deployOperator(s, deployCharId, pendingCell.col, pendingCell.row, dir);
    if (res.ok) {
      audio.deploy();
      const placedUid = s.operators[s.operators.length - 1]?.uid;
      setDeployCharId(null);
      setPendingCell(null);
      setSelectedOpUid(placedUid ?? null);
    } else {
      audio.retreat();
    }
    bumpHud();
  }, [deployCharId, pendingCell, audio, bumpHud]);

  const doActivateSelectedSkill = useCallback(() => {
    const s = stateRef.current;
    if (!s || selectedOpUid === null) return;
    audio.unlock();
    const res = activateSkill(s, selectedOpUid);
    if (!res.ok) audio.click();
    bumpHud();
  }, [selectedOpUid, audio, bumpHud]);

  const doRetreatSelected = useCallback(() => {
    const s = stateRef.current;
    if (!s || selectedOpUid === null) return;
    const res = retreatOperator(s, selectedOpUid);
    if (res.ok) { audio.retreat(); setSelectedOpUid(null); }
    bumpHud();
  }, [selectedOpUid, audio, bumpHud]);

  const doStartBattle = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    audio.unlock();
    const r = startBattle(s);
    if (r.ok) { audio.skill(); setStoryModal(null); }
    bumpHud();
  }, [audio, bumpHud]);

  const doTogglePause = useCallback(() => {
    const s = stateRef.current;
    if (!s || s.status !== 'playing') return;
    s.paused = !s.paused;
    audio.click();
    bumpHud();
  }, [audio, bumpHud]);

  const doCallWave = useCallback(() => {
    const s = stateRef.current;
    if (!s) return;
    const r = callNextWaveEarly(s);
    if (r.ok) audio.deploy(); else audio.click();
    bumpHud();
  }, [audio, bumpHud]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (rulesOpen) { setRulesOpen(false); return; }
        if (storyModal) { setStoryModal(null); return; }
        if (pendingCell) { setPendingCell(null); return; }
        if (deployCharId) { setDeployCharId(null); return; }
        if (selectedOpUid !== null) { setSelectedOpUid(null); return; }
        if (endModal) { backToHall(); return; }
        if (screen === 'battle') { backToHall(); return; }
        closeAll();
        return;
      }
      if (screen !== 'battle' || rulesOpen || storyModal) return;
      const s = stateRef.current;
      if (!s) return;
      if (e.key === ' ' || e.code === 'Space' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (s.status === 'prep') doStartBattle();
        else doTogglePause();
      } else if (e.key === 'q' || e.key === 'Q') {
        doActivateSelectedSkill();
      } else if (pendingCell && deployCharId) {
        if (e.key === 'ArrowRight') doPlaceWithDir('right');
        else if (e.key === 'ArrowLeft') doPlaceWithDir('left');
        else if (e.key === 'ArrowUp') doPlaceWithDir('up');
        else if (e.key === 'ArrowDown') doPlaceWithDir('down');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rulesOpen, storyModal, pendingCell, deployCharId, selectedOpUid, endModal, screen, closeAll, backToHall, doStartBattle, doTogglePause, doActivateSelectedSkill, doPlaceWithDir]);

  const aiStepBusyRef = useRef(false);
  // Debug API
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('debug') !== '1') return;
    const api = {
      getState: () => {
        const s = stateRef.current;
        return {
          screen,
          deployCharId, selectedOpUid, pendingCell,
          stars: loadJson<Record<string, number>>(LS_STARS, {}),
          endlessBest: loadJson<number>(LS_ENDLESS, 0),
          storyOpen: !!storyModal,
          endModalOpen: !!endModal,
          match: s ? (JSON.parse(JSON.stringify(s)) as TDState) : null,
        };
      },
      openHall: () => { backToHall(); },
      startLevel: (levelId: string, seed = 12345) => { enterLevel(levelId, seed, false); },
      deploy: (charId: string, col: number, row: number, dir: Dir = 'right') => {
        const s = stateRef.current; if (!s) return null;
        const r = deployOperator(s, charId, col, row, dir);
        bumpHud();
        return { ...r, state: JSON.parse(JSON.stringify(s)) };
      },
      retreat: (uid: number) => {
        const s = stateRef.current; if (!s) return null;
        const r = retreatOperator(s, uid); bumpHud();
        return { ...r, state: JSON.parse(JSON.stringify(s)) };
      },
      activateSkill: (uid: number) => {
        const s = stateRef.current; if (!s) return null;
        const r = activateSkill(s, uid); bumpHud();
        return { ...r, state: JSON.parse(JSON.stringify(s)) };
      },
      spawn: (typeId: string, pathIndex = 0, segIndex = 1) => {
        const s = stateRef.current; if (!s) return null;
        const e = spawnEnemy(s, typeId, pathIndex, segIndex);
        bumpHud();
        return e ? JSON.parse(JSON.stringify(e)) : null;
      },
      startBattle: () => { doStartBattle(); },
      callWave: () => { doCallWave(); },
      setPaused: (p: boolean) => { const s = stateRef.current; if (s) { s.paused = p; bumpHud(); } },
      setSpeed: (sp: 1 | 2) => { const s = stateRef.current; if (s) { s.speed = sp; bumpHud(); } },
      step: (seconds: number, ignorePause = true) => {
        const s = stateRef.current; if (!s) return null;
        if (aiStepBusyRef.current) return null;
        aiStepBusyRef.current = true;
        try {
          const dt = 1 / 60;
          const n = Math.round(seconds / dt);
          const savedPaused = s.paused;
          if (ignorePause) s.paused = false;
          for (let i = 0; i < n; i++) {
            if (s.status !== 'playing') break;
            stepEngine(s, dt);
          }
          s.paused = savedPaused;
          handleEndIfNeeded(s);
          // Render once immediately
          const canvas = canvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) renderTDCanvas(ctx, s, { hoverCell: null, deployCharId: null, selectedOpUid, highlightedCharIds: [] });
          }
          bumpHud();
          return JSON.parse(JSON.stringify(s));
        } finally {
          aiStepBusyRef.current = false;
        }
      },
      autoPlay: (maxSeconds = 420, tickInterval = 0.25) => {
        const s = stateRef.current; if (!s) return null;
        aiStepBusyRef.current = true;
        try {
          const dt = 1 / 60;
          const maxSteps = Math.round(maxSeconds / dt);
          const actionEvery = Math.max(1, Math.round(tickInterval / dt));
          const savedPaused = s.paused;
          s.paused = false;
          let lastSkillToneAt = -99;
          for (let i = 0; i < maxSteps; i++) {
            if (s.status !== 'playing' && s.status !== 'prep') break;
            if (i % actionEvery === 0) autoPlayAction(s);
            stepEngine(s, dt);
            if (s.skillBanner && s.time - lastSkillToneAt > 2) lastSkillToneAt = s.time;
          }
          s.paused = savedPaused;
          handleEndIfNeeded(s);
          const canvas = canvasRef.current;
          if (canvas) {
            const ctx = canvas.getContext('2d');
            if (ctx) renderTDCanvas(ctx, s, { hoverCell: null, deployCharId: null, selectedOpUid, highlightedCharIds: [] });
          }
          bumpHud();
          return JSON.parse(JSON.stringify(s));
        } finally {
          aiStepBusyRef.current = false;
        }
      },
    };
    (window as unknown as { __tdDebug: typeof api }).__tdDebug = api;
    return () => { delete (window as unknown as { __tdDebug?: typeof api }).__tdDebug; };
  });

  const bgArt = screen === 'battle' && stateRef.current ? assetUrl(getLevelDef(stateRef.current.levelId).bgArt) : assetUrl('art/td_key.jpg');

  // ---------------- Hall render ----------------
  const renderHall = () => {
    const levels: TDLevelDef[] = [...TD_LEVELS, ENDLESS_LEVEL];
    return (
      <div className="td-hall">
        <div className="td-topbar">
          <div className="td-top-left">
            <button className="td-btn td-btn-ghost" onClick={closeAll} data-testid="td-close-from-hall"><ChevronRight size={15} style={{ transform: 'rotate(180deg)' }} /> 返回书库</button>
            <span className="td-title td-hall-title">魔女防线 · 星月塔防</span>
          </div>
          <div className="td-top-right">
            <span className="td-stat-pill td-hide-sm" style={{ color: '#fde047' }}><Trophy size={14} /> 已获星章 {Object.values(starsMap).reduce((a, b) => a + b, 0)} / 9</span>
            {endlessBest > 0 && <span className="td-stat-pill wave td-hide-sm">无尽最佳：第 {endlessBest} 波</span>}
            <button className="td-btn" onClick={() => setRulesOpen(true)} data-testid="td-rules-btn"><HelpCircle size={14} /> 塔防指南</button>
            <button className="td-btn td-btn-ghost" onClick={() => { const m = !muted; setMuted(m); audio.muted = m; }}>{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
          </div>
        </div>
        <div className="td-hall-scroll">
          <div className="td-hall-inner">
            <div className="td-hall-hero">
              <div className="td-hall-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/td_key.jpg')})` }} />
              <div className="td-hall-hero-shade" />
              <div className="td-eyebrow">✦ 《明日方舟》塔防机制 × 《无职转生》洛琪希 × 《美好世界》惠惠 × 《芙莉莲》黄金乡马哈特</div>
              <h1 className="td-hero-title">魔女防线 · 星月塔防</h1>
              <p className="td-hero-desc">
                多元裂隙在星辉圣所外张开，而「黄金乡马哈特」正率领被成金诅咒强化的魔物大军逼近圣晶！部署费 DP 回复、地面阻挡与高台远程、四朝向射程布阵、撤退再部署与技力充能——<b>派莎莉先锋击杀回费，让梅普露黑盾扛住千军，用芙莉莲 Zoltraak 洞穿魔潮、洛琪希「豪雷积雨云」乱魔打断马哈特咏唱，再让惠惠一发「Explosion」清空全场（然后躺平 10 秒）！</b>
              </p>
              <div style={{ position: 'relative', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="td-btn td-btn-gold" style={{ padding: '10px 20px', fontSize: '0.95rem' }} onClick={() => enterLevel('ch1_meadow')} data-testid="hall-start-ch1">
                  <Swords size={17} /> 开启第一章剧情战役 <ChevronRight size={16} />
                </button>
                <button className="td-btn" onClick={() => setRulesOpen(true)}><BookOpen size={15} /> 3 分钟掌握规则</button>
              </div>
            </div>

            <div className="td-sec-head">
              <h3 className="td-sec-title">✦ 战役章节与无尽试炼（满血通关获 3 星完美评价）</h3>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>通关第 1 章后自动衔接洛琪希与惠惠登场的第 2 章剧情</span>
            </div>
            <div className="td-levels-grid">
              {levels.map((lv) => {
                const st = starsMap[lv.id] || 0;
                const clear = st > 0;
                return (
                  <div key={lv.id} className="td-level-card" data-testid={`level-card-${lv.id}`}>
                    <div className="td-level-art" style={{ backgroundImage: `url(${assetUrl(lv.bgArt)})` }}>
                      <span className="td-level-stars">{'★'.repeat(st)}{'☆'.repeat(3 - st)}</span>
                    </div>
                    <div className="td-level-body">
                      <span className="td-level-ch">{lv.chapter} · 难度 {'★'.repeat(lv.difficulty)}</span>
                      <h4 className="td-level-name">{lv.name}</h4>
                      <p className="td-level-sub">{lv.subtitle}</p>
                      <div className="td-level-meta">
                        <span>圣晶耐久 {lv.lp}</span>
                        <span>初始 DP {lv.startDp}</span>
                        <span>{lv.isEndless ? '∞ 无限波次' : `${lv.waves.length} 波敌军`}</span>
                      </div>
                      <div className="td-level-foot">
                        <span style={{ color: clear ? '#4ade80' : '#fcd34d', fontWeight: 700 }}>
                          {lv.isEndless ? (endlessBest ? `最佳第 ${endlessBest} 波` : '挑战极限') : clear ? `最佳 ${st} 星` : '未通关'}
                        </span>
                        <button className="td-btn td-btn-gold" style={{ padding: '5px 11px', fontSize: '0.78rem' }} onClick={() => enterLevel(lv.id)} data-testid={`play-level-${lv.id}`}>
                          {lv.isEndless ? '进入无尽' : clear ? '再次出击' : '出战'} <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="td-sec-head">
              <h3 className="td-sec-title">✦ 出战干员图鉴（8 名跨作品干员 · 全部初始可用）</h3>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>物理打高魔抗、法术破重甲、飞行只对空、Boss 看阻挡数！</span>
            </div>
            <div className="td-codex-grid">
              {OPERATOR_ORDER.map((id) => {
                const d = OPERATORS[id];
                return (
                  <div key={id} className="td-codex-card">
                    <img src={assetUrl(d.cardArt)} alt={d.name} />
                    <div style={{ minWidth: 0 }}>
                      <div className="td-codex-name">
                        <span>{d.name}</span>
                        <span className="td-codex-role" style={{ background: `${d.color}26`, color: d.color, border: `1px solid ${d.color}55` }}>{d.role}</span>
                        <span style={{ fontSize: '0.68rem', color: '#fde047' }}>⬡{d.cost}</span>
                      </div>
                      <div className="td-codex-txt"><b style={{ color: '#93c5fd' }}>特性：</b>{d.traitDesc}</div>
                      <div className="td-codex-txt" style={{ color: '#e2e8f0' }}><b style={{ color: d.color }}>技能【{d.skillName}】</b></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ---------------- Battle render ----------------
  const renderBattle = () => {
    const s = stateRef.current;
    if (!s) return null;
    const level = getLevelDef(s.levelId);
    const selOp = selectedOpUid !== null ? s.operators.find((o) => o.uid === selectedOpUid) : undefined;
    const holdDef = deployCharId ? OPERATORS[deployCharId] : null;
    const skillChk = selOp ? canActivateSkill(s, selOp.uid) : null;
    const mahatEnemy = s.enemies.find((e) => e.typeId === 'mahat' && e.hp > 0);
    const castingMahat = mahatEnemy && mahatEnemy.casting ? mahatEnemy : null;
    const roxyOp = s.operators.find((o) => o.charId === 'roxy' && o.hp > 0);

    return (
      <div className="td-battle" data-testid="td-battle-screen">
        <div className="td-topbar">
          <div className="td-top-left">
            <button className="td-btn td-btn-ghost" onClick={backToHall} data-testid="td-back-hall">
              <Home size={13} /><span className="td-hide-sm"> 战役大厅</span>
            </button>
            <span className="td-title td-hide-sm">{level.chapter} · {level.name}</span>
          </div>
          <div className="td-top-right" style={{ flexWrap: 'nowrap' }}>
            <span className="td-stat-pill lp" data-testid="td-lp-pill" title="圣晶耐久（敌人进入蓝门会扣除）"><Heart size={12} /> {s.lp}/{s.lpMax}</span>
            <span className="td-stat-pill dp" data-testid="td-dp-pill" title="部署费用 DP（随时间回复）">⬡ {Math.floor(s.dp)}</span>
            <span className="td-stat-pill wave" data-testid="td-wave-pill">{s.waveIndex < 0 ? '准备' : `${s.waveIndex + 1}/${s.isEndless ? '∞' : s.waves.length}`}</span>
          </div>
          <div className="td-top-right">
            <button
              className={`td-btn ${s.paused && s.status === 'playing' ? 'td-btn-cyan' : 'td-btn-ghost'}`}
              onClick={doTogglePause}
              disabled={s.status !== 'playing'}
              title="暂停 / 继续（空格或 P 键；暂停中也能部署与开技能）"
              data-testid="td-pause-btn"
            >
              {s.paused ? <Play size={14} /> : <Pause size={14} />}<span className="td-hide-sm">{s.paused ? ' 继续' : ' 暂停'}</span>
            </button>
            <button className="td-btn td-btn-ghost" onClick={() => { s.speed = s.speed === 1 ? 2 : 1; audio.click(); bumpHud(); }} data-testid="td-speed-btn" title="切换战斗倍速">
              {s.speed}×
            </button>
            <button className="td-btn td-btn-ghost td-hide-sm" onClick={() => setRulesOpen(true)} title="规则说明"><HelpCircle size={15} /></button>
            <button className="td-btn td-btn-ghost" onClick={() => { const m = !muted; setMuted(m); audio.muted = m; }}><Volume2 size={14} style={{ display: muted ? 'none' : 'block' }} />{muted && <VolumeX size={14} />}</button>
            <button className="td-btn td-btn-ghost" onClick={closeAll} title="关闭塔防返回幻界书库"><X size={15} /></button>
          </div>
        </div>

        <div className="td-mid">
          <div className="td-board-wrap" ref={boardWrapRef}>
            <div className="td-canvas-box" style={{ width: boxSize.w, height: boxSize.h }} data-testid="td-canvas-box">
              <canvas
                ref={canvasRef}
                className="td-canvas"
                width={TD_W * RENDER_SCALE}
                height={TD_H * RENDER_SCALE}
                style={{ width: boxSize.w, height: boxSize.h }}
                onClick={handleCanvasClick}
                onMouseMove={handleCanvasMove}
                onMouseLeave={() => setHoverCell(null)}
                data-testid="td-canvas"
              />

              {/* Top center overlays on board */}
              <div className="td-board-overlay-top">
                {s.status === 'prep' && (
                  <div className="td-prep-pill" data-testid="td-prep-pill">
                    <span><b style={{ color: '#fde047' }}>部署准备阶段</b><span className="td-prep-hint-txt"> · 点下方干员卡 → 点格子 → 选朝向</span></span>
                    <button className="td-btn td-btn-gold" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={doStartBattle} data-testid="start-battle-btn">
                      <Swords size={13} /> 开始作战
                    </button>
                  </div>
                )}
                {s.status === 'playing' && s.paused && (
                  <div className="td-prep-pill" style={{ borderColor: '#38bdf8', color: '#bae6fd' }} data-testid="paused-banner">
                    <Pause size={13} /> 已暂停 · 可安心思考布阵与开启技能（空格继续）
                  </div>
                )}
                {castingMahat && (
                  <div className="td-chant-alert" data-testid="chant-alert">
                    <AlertTriangle size={16} />
                    <span>马哈特咏唱「万物成金」 {castingMahat.castLeft.toFixed(1)}s！</span>
                    <button
                      type="button"
                      className="td-btn td-btn-cyan"
                      style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                      onClick={() => {
                        if (roxyOp) {
                          setDeployCharId(null); setSelectedOpUid(roxyOp.uid);
                          audio.click(); bumpHud();
                          if (canActivateSkill(s, roxyOp.uid).ok) doActivateSkillFor(roxyOp.uid);
                        } else {
                          setDeployCharId('roxy');
                          s.alertMessage = { text: '洛琪希尚未在场！请在发光的高台 R 格部署洛琪希！', color: '#38bdf8', nonce: ++s.nextUid };
                          bumpHud();
                        }
                      }}
                      data-testid="chant-counter-btn"
                    >
                      {roxyOp && canActivateSkill(s, roxyOp.uid).ok ? '⚡ 立即乱魔打断！' : '定位洛琪希'}
                    </button>
                  </div>
                )}
              </div>

              {/* Skill activation strip */}
              {skillStrip && (
                <div key={skillStrip.key} className="td-skill-strip" style={{ ['--sc' as string]: skillStrip.color }} data-testid="skill-strip">
                  <img src={speakerImg(skillStrip.speaker)} alt="" />
                  <div style={{ minWidth: 0 }}>
                    <div className="td-skill-strip-name">✦ {skillStrip.name}</div>
                    <div className="td-skill-strip-quote">「{skillStrip.quote}」</div>
                  </div>
                </div>
              )}

              {/* Direction picker compass */}
              {pendingCell && holdDef && (
                <div
                  className="td-dir-pad"
                  style={{ left: `${((pendingCell.col + 0.5) / TD_COLS) * 100}%`, top: `${((pendingCell.row + 0.5) / TD_ROWS) * 100}%` }}
                  data-testid="dir-compass"
                >
                  <button className="td-dir-btn" style={{ left: 0, top: -46 }} onClick={() => doPlaceWithDir('up')} data-testid="dir-up" title="朝上部署">↑</button>
                  <button className="td-dir-btn" style={{ left: 0, top: 46 }} onClick={() => doPlaceWithDir('down')} data-testid="dir-down" title="朝下部署">↓</button>
                  <button className="td-dir-btn" style={{ left: -46, top: 0 }} onClick={() => doPlaceWithDir('left')} data-testid="dir-left" title="朝左部署">←</button>
                  <button className="td-dir-btn" style={{ left: 46, top: 0 }} onClick={() => doPlaceWithDir('right')} data-testid="dir-right" title="朝右部署">→</button>
                  <button className="td-dir-cancel" onClick={() => setPendingCell(null)} title="取消本次部署位置（不扣费）" data-testid="dir-cancel">×</button>
                </div>
              )}

              {/* Toast alert message */}
              {s.alertMessage && <ToastItem key={s.alertMessage.nonce} msg={s.alertMessage} />}

              {/* Selected operator quick action floating bar on narrow screens (also handy on desktop) */}
              {selOp && (
                <div className="td-quick-op-bar" style={{ position: 'absolute', right: 6, bottom: 6, zIndex: 17, display: 'flex', gap: 5 }}>
                  <button
                    type="button"
                    className="td-btn td-btn-gold"
                    disabled={!skillChk?.ok}
                    onClick={doActivateSelectedSkill}
                    style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                    data-testid="quick-skill-btn"
                  >
                    <Zap size={12} /> {selOp.skillMode === 'idle' ? (selOp.sp >= OPERATORS[selOp.charId].spCost - 0.001 ? '开技能 Q' : `SP ${Math.floor(selOp.sp)}/${OPERATORS[selOp.charId].spCost}`) : '生效中'}
                  </button>
                  <button type="button" className="td-btn td-btn-ghost" onClick={doRetreatSelected} style={{ padding: '5px 8px', fontSize: '0.72rem' }} data-testid="quick-retreat-btn">
                    撤退
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Side inspector & info panel */}
          <aside className="td-side" data-testid="td-side-panel">
            {selOp ? (() => {
              const def = OPERATORS[selOp.charId];
              const skChk = canActivateSkill(s, selOp.uid);
              return (
                <>
                  <div className="td-card td-card-tall" data-testid="td-inspector">
                    <div className="td-inspect-head">
                      <img src={assetUrl(def.cardArt)} alt={def.name} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>{def.name} <span style={{ fontSize: '0.68rem', color: def.color }}>{def.role}</span></div>
                        <div style={{ fontSize: '0.66rem', color: '#94a3b8' }}>{DIR_LABEL[selOp.dir]} · 格 ({selOp.col},{selOp.row})</div>
                        <div className="td-bar" style={{ marginTop: 5 }}>
                          <div className="td-bar-fill" style={{ width: `${(selOp.hp / selOp.maxHp) * 100}%`, background: selOp.hp / selOp.maxHp > 0.4 ? '#22c55e' : '#ef4444' }} />
                        </div>
                        <div style={{ fontSize: '0.66rem', color: '#cbd5e1', marginTop: 2 }}>HP {Math.ceil(selOp.hp)} / {selOp.maxHp} · 击杀 {selOp.kills}</div>
                      </div>
                    </div>
                    <div className="td-kv-grid">
                      <div className="td-kv">攻击<b>{Math.round(opEffectiveAtk(selOp))}</b></div>
                      <div className="td-kv">防御<b>{Math.round(opEffectiveDef(selOp))}</b></div>
                      <div className="td-kv">阻挡<b>{effectiveBlockCount(selOp)}</b></div>
                    </div>
                  </div>

                  <div className="td-card td-card-tall">
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: def.color }}>✦ 技能：{def.skillName}</div>
                    <div style={{ margin: '6px 0 4px', display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#cbd5e1' }}>
                      <span>{selOp.skillMode === 'active' ? `技能生效中：${selOp.skillLeft.toFixed(1)}s` : selOp.skillMode === 'exhausted' ? `虚脱恢复中：${Math.ceil(selOp.exhaustedLeft)}s` : selOp.skillMode === 'casting' ? '爆裂咏唱中…' : `技力 SP：${Math.floor(selOp.sp)} / ${def.spCost}`}</span>
                    </div>
                    <div className="td-bar">
                      <div
                        className="td-bar-fill"
                        style={{
                          width: `${Math.min(100, selOp.skillMode === 'active' ? (selOp.skillLeft / Math.max(1, def.skillDur)) * 100 : (selOp.sp / def.spCost) * 100)}%`,
                          background: skChk.ok ? 'linear-gradient(90deg,#fbbf24,#fde047)' : def.color,
                        }}
                      />
                    </div>
                    <p className="td-skill-desc">{def.skillDesc}</p>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className={`td-btn ${skChk.ok ? 'td-btn-gold' : 'td-btn-ghost'}`}
                        disabled={!skChk.ok}
                        onClick={doActivateSelectedSkill}
                        style={{ flex: 1, padding: '8px 8px' }}
                        data-testid="td-skill-btn"
                      >
                        <Zap size={14} /> {skChk.ok ? '开启技能 (Q)' : '未就绪'}
                      </button>
                      <button type="button" className="td-btn td-btn-red" onClick={doRetreatSelected} data-testid="td-retreat-btn" style={{ padding: '8px 9px' }}>
                        撤退
                      </button>
                    </div>
                    {!skChk.ok && <div style={{ fontSize: '0.67rem', color: '#fcd34d', marginTop: 5 }}>{skChk.reason}</div>}
                  </div>

                  <div className="td-card td-card-tall">
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#93c5fd' }}>特性「{def.traitName}」</div>
                    <p className="td-skill-desc" style={{ marginBottom: 0 }}>{def.traitDesc}</p>
                    <button className="td-btn td-btn-ghost" style={{ marginTop: 6, width: '100%', padding: '4px 8px', fontSize: '0.7rem' }} onClick={() => { setSelectedOpUid(null); bumpHud(); }}>收起详情</button>
                  </div>
                </>
              );
            })() : (
              <>
                <div className="td-card td-card-tall">
                  <div style={{ fontWeight: 800, fontSize: '0.88rem', color: '#fde68a', marginBottom: 5 }}>
                    {s.status === 'prep' ? '✦ 作战准备简报' : s.waveIndex >= 0 ? `✦ ${s.waves[s.waveIndex]?.title || '敌军波次'}` : '✦ 作战情报'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#cbd5e1', lineHeight: 1.6 }}>
                    场上敌人：<b style={{ color: '#fb7185' }}>{s.enemies.length}</b> · 待入场：<b>{s.pendingSpawns.length}</b> · 累计击杀：<b style={{ color: '#fde047' }}>{s.kills}</b>
                  </div>
                  {holdDef && (
                    <div style={{ marginTop: 6, fontSize: '0.74rem', color: '#5eead4', lineHeight: 1.5 }} data-testid="deploy-hint">
                      已拿起【{holdDef.name}】：请点击<b>{holdDef.laneType === 'melee' ? '地面格 M（金色）' : '高台格 R（青色）'}</b>，再选择朝向！（Esc 取消）
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                    {s.status === 'prep' && (
                      <button className="td-btn td-btn-gold" onClick={doStartBattle} data-testid="side-start-battle">
                        <Swords size={14} /> 开始作战（Space）
                      </button>
                    )}
                    {s.status === 'playing' && s.pendingSpawns.length === 0 && s.waveIndex + 1 < s.waves.length && (
                      <button className="td-btn td-btn-cyan" onClick={doCallWave} data-testid="call-wave-btn">
                        <SkipForward size={14} /> 提前下一波（+2 DP）
                      </button>
                    )}
                    <button
                      className="td-btn td-btn-ghost"
                      style={{ fontSize: '0.73rem', padding: '5px 8px' }}
                      onClick={() => showTacticalHint(s)}
                      data-testid="tactical-hint-btn"
                    >
                      <Sparkles size={12} /> 战术部署建议
                    </button>
                  </div>
                  {hintFlash && <div style={{ marginTop: 7, fontSize: '0.72rem', color: '#fde68a', lineHeight: 1.5 }}>💡 {hintFlash.text}</div>}
                </div>

                <div className="td-card" style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#93c5fd', marginBottom: 6 }}>已部署干员（{s.operators.length} / 同场最多 99）· 点击选中</div>
                  <div className="td-mini-op-list">
                    {s.operators.length === 0 && <div style={{ fontSize: '0.72rem', color: '#64748b' }}>尚未部署任何干员。点击底部干员卡开始布置！</div>}
                    {s.operators.map((o) => {
                      const d = OPERATORS[o.charId];
                      return (
                        <button key={o.uid} className="td-mini-op" onClick={() => { setSelectedOpUid(o.uid); audio.click(); bumpHud(); }} data-testid={`field-op-chip-${o.charId}`}>
                          <img src={speakerImg(d.speaker)} alt="" />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <b>{d.name}</b>
                              <span style={{ color: o.goldLeft > 0 ? '#facc15' : o.skillMode === 'idle' && o.sp >= d.spCost ? '#fde047' : '#94a3b8', fontSize: '0.68rem' }}>
                                {o.goldLeft > 0 ? '金化' : o.skillMode === 'idle' && o.sp >= d.spCost ? '技力满' : o.skillMode === 'active' ? '技能中' : o.skillMode === 'exhausted' ? '虚脱' : `${Math.floor(o.sp)}/${d.spCost}`}
                              </span>
                            </div>
                            <div className="td-bar" style={{ height: 4, marginTop: 3 }}>
                              <div className="td-bar-fill" style={{ width: `${(o.hp / o.maxHp) * 100}%`, background: '#22c55e' }} />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>

        {/* Bottom operator roster cards */}
        <div className="td-hand-bar" data-testid="td-hand-bar">
          {OPERATOR_ORDER.map((id) => {
            const def = OPERATORS[id];
            const onField = s.operators.find((o) => o.charId === id);
            const cd = s.cooldowns[id] || 0;
            const cost = getOpDeployCost(s, id);
            const canAfford = s.dp >= cost;
            const canDeployNow = !onField && cd <= 0 && canAfford;
            const isPicked = deployCharId === id;
            const isSelField = onField && selectedOpUid === onField.uid;
            return (
              <button
                key={id}
                type="button"
                data-testid={`td-op-card-${id}`}
                className={`td-op-card ${canDeployNow ? 'is-ready' : ''} ${isPicked || isSelField ? 'is-picked' : ''} ${!onField && !canDeployNow ? 'is-dim' : ''}`}
                onClick={() => pickOperatorCard(id)}
                title={`${def.name}（${def.role}）费用 ${cost} DP · ${DIR_LABEL.right ? '生命 ' + def.maxHp + ' 攻击 ' + def.atk + ' 防御 ' + def.def : ''}\n特性：${def.traitDesc}\n技能：${def.skillDesc}${onField ? '\n已部署——点击选中该干员' : cd > 0 ? `\n再部署冷却剩余 ${Math.ceil(cd)} 秒` : ''}`}
              >
                <img className="td-op-art" src={assetUrl(def.cardArt)} alt={def.name} />
                <span className={`td-op-cost ${!canAfford ? 'not-enough' : ''}`}>{cost}</span>
                <span className="td-op-role-tag">{def.laneType === 'melee' ? `地·${def.role}` : `高·${def.role}`}</span>
                <div className="td-op-name">{def.name}</div>
                <div className="td-op-state" style={{ color: onField ? '#4ade80' : cd > 0 ? '#94a3b8' : canAfford ? '#5eead4' : '#fb7185' }}>
                  {onField ? (onField.goldLeft > 0 ? '金化中' : onField.skillMode === 'idle' && onField.sp >= def.spCost ? '技力已满!' : '已部署') : cd > 0 ? '冷却中' : canAfford ? '可部署' : '费用不足'}
                </div>
                {cd > 0 && !onField && (
                  <div className="td-op-cd-cover">{Math.ceil(cd)}s<small>再部署冷却</small></div>
                )}
                {onField && onField.skillMode === 'idle' && (
                  <div style={{ position: 'absolute', left: 0, bottom: 0, height: 3, background: onField.sp >= def.spCost ? '#fde047' : def.color, width: `${(onField.sp / def.spCost) * 100}%` }} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );

    function doActivateSkillFor(uid: number) {
      const st = stateRef.current;
      if (!st) return;
      const r = activateSkill(st, uid);
      if (r.ok) audio.skill();
      bumpHud();
    }

    function showTacticalHint(st: TDState) {
      const list = getPriorityList(st.levelId);
      for (const p of list) {
        if (st.operators.some((o) => o.col === p.col && o.row === p.row) || st.operators.some((o) => o.charId === p.charId)) continue;
        setHintFlash({ charId: p.charId, col: p.col, row: p.row, text: `推荐将【${OPERATORS[p.charId].name}】部署在格 (${p.col}, ${p.row})，朝向「${DIR_LABEL[p.dir]}」。` });
        setDeployCharId(p.charId);
        bumpHud();
        break;
      }
      if (!hintFlash && deployCharId === null) {
        setHintFlash({ charId: '', col: 0, row: 0, text: '主力阵型已基本成形！留意技力满时及时开技能，Boss 出现时记得让梅普露顶在最前。' });
      }
      audio.click();
    }
  };

  // Story modal (intro before battle)
  const renderStoryModal = () => {
    if (!storyModal) return null;
    return (
      <div className="td-mask" data-testid="td-story-modal">
        <div className="td-modal">
          <div style={{ fontSize: '0.75rem', color: '#fde68a', letterSpacing: '0.14em', marginBottom: 4 }}>✦ 作战前剧情 · STORY</div>
          <h3 className="td-modal-title">{storyModal.title}</h3>
          <div style={{ marginTop: 10 }}>
            {storyModal.lines.map((l, i) => {
              const m = SPEAKER_META[l.speaker] || SPEAKER_META.narrator;
              return (
                <div key={i} className="td-story-line">
                  {speakerImg(l.speaker) && <img src={speakerImg(l.speaker)} alt={m.name} style={{ borderColor: m.color }} />}
                  <div>
                    <div className="td-story-sp" style={{ color: m.color }}>{l.name || m.name}</div>
                    <p className="td-story-txt">{l.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
            <button className="td-btn td-btn-ghost" onClick={() => setRulesOpen(true)}><BookOpen size={14} /> 查看操作指南</button>
            <button className="td-btn td-btn-gold" onClick={() => { setStoryModal(null); audio.skill(); }} data-testid="td-close-story-btn">
              <Swords size={15} /> 进入部署阶段（摆好干员再开战） <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Rules modal
  const renderRules = () => {
    if (!rulesOpen) return null;
    return (
      <div className="td-mask" onClick={() => setRulesOpen(false)} data-testid="td-rules-modal">
        <div className="td-modal" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="td-modal-title">🛡 星月塔防 · 战术指南</h3>
            <button className="td-btn td-btn-ghost" onClick={() => setRulesOpen(false)}><X size={16} /></button>
          </div>
          <div className="td-rules-grid" style={{ marginTop: 12 }}>
            <div className="td-card"><b>① 三步部署法（支持手机触屏）</b>点底部干员卡 → 点棋盘发光格（近战选金色 <b>M</b> 地面格，远程选青色 <b>R</b> 高台格）→ 点出现的方向箭头选择朝向。方向决定射程覆盖区域！</div>
            <div className="td-card"><b>② 费用 DP 与撤退再部署</b>DP 随时间回复（莎莉技能击杀敌人额外回 DP、伊蕾娜光环每秒 +0.15 DP）。手动撤退返还 50% DP，干员阵亡不退费；撤退或阵亡后进入再部署冷却，再次部署费用微涨。</div>
            <div className="td-card"><b>③ 阻挡数与飞行单位</b>近战干员可拦停敌人，干员「阻挡数」≥ 敌人「阻挡需求」才能拦住（Boss 巴尔坎需挡 2，马哈特需挡 3，只有梅普露能单人拦马哈特！）。<b>飞行魔蝠</b>无视地面阻挡，只能用高台远程或威尔开技能击落！</div>
            <div className="td-card"><b>④ 物理 vs 法术双轨防御</b>重甲魔像物防 280（刀剑砍不动），法抗仅 20%（用术师轰！）；暗咒魔导师法抗 68%（用威尔、莎莉物理切！）。敌人头顶黄条为护盾，优先于生命扣除。</div>
            <div className="td-card"><b>⑤ 技力 SP 与技能（Q 键）</b>干员在场每秒自动回复 1 SP，满后点击技能按钮或按 Q 开启。暂停中也能下干员和开技能！快捷键：<b>Space / P</b> 暂停继续、<b>Q</b> 开选中干员技能、<b>Esc</b> 取消选择。</div>
            <div className="td-card"><b>⑥ 两大必杀机制彩蛋</b>【惠惠 Explosion】在射程内自选敌群密集点引爆 2600 伤害无视 80% 双抗——代价是放完倒地虚脱 10 秒！【洛琪希 豪雷积雨云】全图水雷 DoT + 减速 +「乱魔」领域：马哈特咏唱「万物成金」4.5 秒读条时开启或正在下雨都能直接打断并反噬眩晕他！</div>
          </div>
          <div style={{ marginTop: 12, fontSize: '0.8rem', color: '#cbd5e1', background: 'rgba(255,255,255,0.04)', padding: '10px 12px', borderRadius: 10 }}>
            <b style={{ color: '#fde68a' }}>常见魔物速查：</b>
            {Object.values(ENEMIES).map((e) => (
              <div key={e.id} style={{ marginTop: 4 }}>· <b style={{ color: e.color }}>{e.name}</b>（HP {e.hp} · 物防 {e.def} · 法抗 {e.res}% · 挡需 {e.blockNeed}）：{e.desc}</div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
            <button className="td-btn td-btn-gold" onClick={() => setRulesOpen(false)}>明白了！</button>
          </div>
        </div>
      </div>
    );
  };

  // Result modal with story epilogue
  const renderEndModal = () => {
    if (!endModal || !stateRef.current) return null;
    const s = stateRef.current;
    const level = getLevelDef(s.levelId);
    const isWin = endModal.status === 'victory';
    const nextLevel = level.id === 'ch1_meadow' ? TD_LEVELS[1] : level.id === 'ch2_snow' ? TD_LEVELS[2] : null;
    return (
      <div className="td-mask" data-testid="td-result-modal">
        <div className="td-modal" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.8rem', letterSpacing: '0.2em', color: isWin ? '#fde68a' : '#94a3b8' }}>{isWin ? '✦ OPERATION CLEARED · 作战成功' : 'OPERATION FAILED · 防线失守'}</div>
          <h3 className="td-modal-title" style={{ fontSize: '1.9rem', marginTop: 4 }}>{isWin ? '圣 晶 屹 立' : '星 辉 暂 黯'}</h3>
          {isWin && !level.isEndless && (
            <div className="td-result-stars" data-testid="result-stars">{'★'.repeat(endModal.stars)}{'☆'.repeat(3 - endModal.stars)}</div>
          )}
          {level.isEndless && !isWin && (
            <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#fde047', margin: '10px 0' }}>坚守至第 {endModal.wave} 波 · 历史最佳第 {Math.max(endlessBest, endModal.wave)} 波</div>
          )}
          <div className="td-result-stats">
            <span className="td-stat-pill">剩余耐久 {endModal.lp} / {level.lp}</span>
            <span className="td-stat-pill">击杀魔物 {endModal.kills}</span>
            <span className="td-stat-pill">作战时长 {Math.floor(s.time)}s</span>
          </div>

          {isWin && level.outroWin.length > 0 && (
            <div style={{ textAlign: 'left', marginBottom: 14, maxHeight: 250, overflowY: 'auto', touchAction: 'pan-y' }}>
              {level.outroWin.map((l, i) => {
                const m = SPEAKER_META[l.speaker] || SPEAKER_META.narrator;
                return (
                  <div key={i} className="td-story-line" style={{ padding: 8, marginBottom: 6 }}>
                    {speakerImg(l.speaker) && <img src={speakerImg(l.speaker)} alt="" style={{ width: 40, height: 40 }} />}
                    <div>
                      <div className="td-story-sp" style={{ color: m.color, fontSize: '0.78rem' }}>{m.name}</div>
                      <p className="td-story-txt" style={{ fontSize: '0.78rem' }}>{l.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!isWin && (
            <div style={{ textAlign: 'left', fontSize: '0.8rem', color: '#fde68a', background: 'rgba(240,185,41,0.08)', border: '1px solid rgba(240,185,41,0.3)', padding: '10px 12px', borderRadius: 10, lineHeight: 1.65, marginBottom: 14 }}>
              💡 军师复盘建议：{level.outroLoseTip}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            {isWin && nextLevel && (
              <button className="td-btn td-btn-gold" onClick={() => enterLevel(nextLevel.id)} data-testid="td-next-chapter">
                <Sparkles size={15} /> 前往{nextLevel.chapter}：{nextLevel.name} <ChevronRight size={15} />
              </button>
            )}
            <button className="td-btn td-btn-gold" onClick={() => enterLevel(level.id, undefined, false)} data-testid="td-retry-level">
              <RotateCcw size={14} /> {isWin ? '重玩本关刷三星' : '立即重整再战'}
            </button>
            <button className="td-btn td-btn-ghost" onClick={backToHall} data-testid="td-result-hall">返回战役大厅</button>
          </div>
        </div>
      </div>
    );
  };

  return createPortal(
    <div className="td-root" data-testid="td-root" data-screen={screen}>
      <div className="td-bg-layer" style={{ backgroundImage: `url(${bgArt})` }} />
      {screen === 'hall' ? renderHall() : renderBattle()}
      {renderStoryModal()}
      {renderRules()}
      {renderEndModal()}
    </div>,
    document.body,
  );
};

function ToastItem({ msg }: { msg: { text: string; color: string; nonce: number } }) {
  return (
    <div className="td-alert-toast" style={{ ['--tc' as string]: msg.color }} data-testid="td-toast">
      {msg.text}
    </div>
  );
}
