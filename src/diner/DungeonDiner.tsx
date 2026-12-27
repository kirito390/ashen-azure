import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Volume2, VolumeX, HelpCircle, Flame, Sparkles, BookOpen, ChefHat, Swords, Home, Users, ArrowLeft, Play, Pause, Heart,
} from 'lucide-react';
import { assetUrl } from '../game/config';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';
import {
  BUFFS, CHAPTERS, DINERS, EXPEDITION_MAPS, HUNTERS, INGREDIENTS, INGREDIENT_ORDER, METHOD_META, RECIPES,
} from './dinerData';
import type { ChapterDef, DishResult, DinerId, IngredientId, ReactionResult } from './dinerData';
import { addPantry, buyIngredient, canCookRecipe, consumePantry, loadSave, pantryAvgFresh, sellIngredient, unlockRecipesForDay, writeSave } from './dinerSave';
import type { DinerSave } from './dinerSave';
import { DinerAudio } from './dinerAudio';
import {
  TILE, bagCounts, createExpState, performAttack, performDodge, performInteract, performRecall, performSpecial, stepExpedition,
} from './expeditionEngine';
import type { ExpState } from './expeditionEngine';
import { renderExpedition } from './expeditionRender';
import { CookingStudio } from './CookingStudio';
import { TastingTable } from './TastingTable';
import './diner.css';

interface Props { onClose: () => void; }

type Mode = 'hall' | 'chapter_prep' | 'expedition' | 'cook' | 'taste';
type HallTab = 'story' | 'free' | 'codex' | 'pantry';

interface StoryModal {
  title: string;
  art?: string;
  lines: { speaker: string; text: string }[];
  kind: 'intro' | 'outro';
  day: number;
  nextLabel: string;
}

export const DungeonDiner: React.FC<Props> = ({ onClose }) => {
  const [save, setSave] = useState<DinerSave>(() => loadSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [mode, setMode] = useState<Mode>('hall');
  const [hallTab, setHallTab] = useState<HallTab>('story');
  const [muted, setMuted] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [storyModal, setStoryModal] = useState<StoryModal | null>(null);
  const [codexSubTab, setCodexSubTab] = useState<'recipes' | 'ings'>('recipes');

  const [activeChapter, setActiveChapter] = useState<ChapterDef | null>(null);
  const [hunterId, setHunterId] = useState<string>('senshi');
  const [cookPreferred, setCookPreferred] = useState<string | undefined>(undefined);
  const [lastDish, setLastDish] = useState<DishResult | null>(null);
  const [contextChapterDay, setContextChapterDay] = useState<number | null>(null);

  // Expedition runtime state
  const [expUiTick, setExpUiTick] = useState(0);
  const [expPaused, setExpPaused] = useState(false);
  const expRef = useRef<ExpState | null>(null);
  const expPausedRef = useRef(false);
  expPausedRef.current = expPaused;
  const expLootHandledRef = useRef(false);
  const [expEndInfo, setExpEndInfo] = useState<ExpState | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [canvasDim, setCanvasDim] = useState({ w: 960, h: 540 });
  const keysRef = useRef<Set<string>>(new Set());
  const mouseHeldRef = useRef(false);
  const mousePosRef = useRef<{ x: number; y: number } | null>(null);
  const joyRef = useRef<{ active: boolean; id: number; ox: number; oy: number; dx: number; dy: number }>({ active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 });
  const [joyUi, setJoyUi] = useState({ dx: 0, dy: 0, active: false });

  const audioRef = useRef<DinerAudio | null>(null);
  if (!audioRef.current) audioRef.current = new DinerAudio();
  const audio = audioRef.current;
  audio.muted = muted;

  const timersRef = useRef<number[]>([]);
  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timersRef.current = timersRef.current.filter((t) => t !== id); fn(); }, ms);
    timersRef.current.push(id);
    return id;
  }, []);
  const clearTimers = useCallback(() => { timersRef.current.forEach((t) => clearTimeout(t)); timersRef.current = []; }, []);

  useEffect(() => {
    return () => { clearTimers(); audio.dispose(); audioRef.current = null; };
  }, [audio, clearTimers]);

  const mutateSave = useCallback((mutator: (s: DinerSave) => void) => {
    setSave((prev) => {
      const next: DinerSave = JSON.parse(JSON.stringify(prev));
      mutator(next);
      writeSave(next);
      saveRef.current = next;
      return next;
    });
  }, []);

  const unlockedDinerIds = useMemo<DinerId[]>(() => {
    const maxDay = activeChapter ? activeChapter.day : (save.completedDays.length > 0 ? Math.min(5, Math.max(...save.completedDays) + 1) : 1);
    return DINERS.filter((d) => d.unlockDay <= maxDay || save.completedDays.includes(4) || save.completedDays.includes(3)).map((d) => d.id);
  }, [activeChapter, save.completedDays]);

  // ---- Chapter flow ----
  const openChapter = useCallback((day: number, withIntro = true) => {
    const ch = CHAPTERS.find((c) => c.day === day);
    if (!ch) return;
    audio.unlock(); audio.click();
    setActiveChapter(ch);
    setContextChapterDay(day);
    setExpEndInfo(null);
    if (withIntro) {
      setStoryModal({ title: `第 ${ch.day} 幕 · ${ch.title}`, art: ch.art, lines: ch.intro, kind: 'intro', day: ch.day, nextLabel: '前往远征准备（也可以直接下厨）' });
    } else {
      setMode('chapter_prep');
    }
  }, [audio]);

  const handleStoryPrimary = useCallback(() => {
    if (!storyModal) return;
    audio.click();
    const m = storyModal;
    setStoryModal(null);
    if (m.kind === 'intro') {
      setMode('chapter_prep');
    } else {
      setMode('hall');
      setHallTab('story');
    }
  }, [storyModal, audio]);

  // ---- Expedition lifecycle ----
  const beginExpedition = useCallback((mapId: string, hunter: string, buffId: string | null, chDay: number | null, seed?: number) => {
    audio.unlock();
    clearTimers();
    const st = createExpState(mapId, hunter, buffId, seed ?? (Math.floor(Date.now() % 1000000) + 17));
    expRef.current = st;
    expLootHandledRef.current = false;
    expPausedRef.current = false;
    setExpPaused(false);
    setExpEndInfo(null);
    setContextChapterDay(chDay);
    setMode('expedition');
    setExpUiTick((n) => n + 1);
  }, [audio, clearTimers]);

  const handleExpEnded = useCallback((st: ExpState) => {
    if (expLootHandledRef.current) return;
    expLootHandledRef.current = true;
    setExpEndInfo(JSON.parse(JSON.stringify(st)) as ExpState);
    if (st.status === 'ko') audio.bad(); else audio.win();
  }, [audio]);

  const collectLoot = useCallback((goCook: boolean) => {
    const st = expRef.current;
    if (!st) return;
    if (st.banked.length > 0) {
      mutateSave((s) => {
        for (const b of st.banked) addPantry(s, b.id, b.qty, b.fresh);
        s.activeBuff = null; // meal buff consumed by this expedition
      });
    } else {
      mutateSave((s) => { s.activeBuff = null; });
    }
    audio.pickup();
    setExpEndInfo(null);
    expRef.current = null;
    const ch = activeChapter;
    if (goCook && ch) {
      setCookPreferred(ch.goalDishId);
      setMode('cook');
    } else {
      setMode('hall');
      setHallTab('story');
    }
  }, [activeChapter, audio, mutateSave]);

  // Expedition RAF loop + canvas drawing
  useEffect(() => {
    if (mode !== 'expedition') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudAcc = 0;

    const draw = () => {
      const s = expRef.current;
      const canvas = canvasRef.current;
      if (!s || !canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
      }
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const zoom = cw < 560 ? 0.8 : 0.95;
      const vw = cw / zoom, vh = ch / zoom;
      const worldW = s.map.cols * TILE, worldH = s.map.rows * TILE;
      const camX = worldW <= vw ? worldW / 2 : Math.max(vw / 2, Math.min(worldW - vw / 2, s.player.x));
      const camY = worldH <= vh ? worldH / 2 : Math.max(vh / 2, Math.min(worldH - vh / 2, s.player.y));
      renderExpedition(ctx, s, camX, camY, cw / zoom, ch / zoom, zoom);
      ctx.restore();
    };

    const loop = (now: number) => {
      const s = expRef.current;
      if (s && s.status === 'playing') {
        let dtReal = (now - last) / 1000;
        last = now;
        if (dtReal > 0.1) dtReal = 0.1;
        if (!expPausedRef.current) {
          acc += dtReal;
          const stepDt = 1 / 60;
          let guard = 0;
          while (acc >= stepDt && guard < 8) {
            const k = keysRef.current;
            let mx = 0, my = 0;
            if (k.has('w') || k.has('arrowup')) my -= 1;
            if (k.has('s') || k.has('arrowdown')) my += 1;
            if (k.has('a') || k.has('arrowleft')) mx -= 1;
            if (k.has('d') || k.has('arrowright')) mx += 1;
            if (joyRef.current.active) { mx += joyRef.current.dx; my += joyRef.current.dy; }
            const wantAtk = k.has('j') || k.has(' ') || mouseHeldRef.current;
            stepExpedition(s, mx, my, wantAtk, stepDt);
            acc -= stepDt;
            guard++;
          }
        }
        if (s.status !== 'playing') handleExpEnded(s);
        draw();
        hudAcc += dtReal;
        if (hudAcc > 0.12) { hudAcc = 0; setExpUiTick((n) => n + 1); }
      } else {
        last = now;
        if (s && !expLootHandledRef.current) handleExpEnded(s);
        draw();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [mode, handleExpEnded]);

  // Resize observer for canvas box
  useEffect(() => {
    if (mode !== 'expedition') return;
    const el = canvasBoxRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w > 20 && h > 20) setCanvasDim({ w: Math.floor(w), h: Math.floor(h) });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mode]);

  // Global keyboard for expedition
  useEffect(() => {
    if (mode !== 'expedition') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        e.stopPropagation(); e.preventDefault();
        if (expRef.current && expRef.current.status === 'playing') {
          setExpPaused((p) => !p);
        }
        return;
      }
      // Stop all gameplay keys from reaching underlying Phaser scene
      if ([' ', 'w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'j', 'e', 'q', 'f', 'shift'].includes(k) || e.code === 'Space') {
        e.stopPropagation();
        if (k === ' ' || e.code === 'Space' || k.startsWith('arrow')) e.preventDefault();
      }
      keysRef.current.add(k === ' ' ? ' ' : k);
      const s = expRef.current;
      if (!s || s.status !== 'playing' || expPausedRef.current) return;
      if (k === 'e') { if (performInteract(s)) audio.pickup(); }
      if (k === 'q') { if (performSpecial(s)) audio.fire(); }
      if (k === 'shift' || k === 'k') { if (performDodge(s)) audio.dodge(); }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current.delete(k === ' ' ? ' ' : k);
    };
    const onBlur = () => { keysRef.current.clear(); mouseHeldRef.current = false; };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      keysRef.current.clear();
    };
  }, [mode, audio]);

  // Global modal-level Escape handling when NOT in expedition (expedition handles its own pause)
  useEffect(() => {
    if (mode === 'expedition') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation(); e.preventDefault();
      if (helpOpen) { setHelpOpen(false); return; }
      if (storyModal) {
        // Esc closes story modal without triggering its action (jump straight to hall/prep safe)
        setStoryModal(null);
        if (storyModal.kind === 'intro' && mode === 'hall') setMode('chapter_prep');
        return;
      }
      if (mode === 'hall') closeAll();
      else if (mode === 'cook') { setMode(contextChapterDay && activeChapter ? 'chapter_prep' : 'hall'); }
      else { setMode('hall'); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [mode, helpOpen, storyModal, closeAll, contextChapterDay, activeChapter]);

  function closeAll() {
    clearTimers();
    onClose();
  }

  // ---- Cooking result & Tasting commit ----
  const handleCooked = useCallback((dish: DishResult) => {
    const r = RECIPES.find((x) => x.id === dish.recipeId);
    mutateSave((s) => {
      if (r) for (const n of r.needs) consumePantry(s, n.id, n.qty);
      for (const ex of dish.extraIngredients) {
        if ((s.pantry[ex] || 0) > 0) consumePantry(s, ex, 1);
      }
      const rank = (q: string) => (q === 'S' ? 4 : q === 'A' ? 3 : q === 'B' ? 2 : 1);
      const prevCodex = s.codexDishes[dish.recipeId] || { count: 0, bestScore: 0, bestQuality: 'C', lastDishArt: dish.art };
      s.codexDishes[dish.recipeId] = {
        count: prevCodex.count + 1,
        bestScore: Math.max(prevCodex.bestScore, dish.totalScore),
        bestQuality: rank(dish.quality) > rank(prevCodex.bestQuality) ? dish.quality : prevCodex.bestQuality,
        lastDishArt: dish.art,
      };
      s.customLog.unshift({ name: dish.name, art: dish.art, score: dish.totalScore, quality: dish.quality, at: Date.now() });
      s.customLog = s.customLog.slice(0, 20);
      s.bestScore = Math.max(s.bestScore, dish.totalScore);
      s.totalCooked += 1;
    });
    setLastDish(dish);
    setMode('taste');
    setExpUiTick((n) => n + 1);
  }, [mutateSave]);

  const handleTasteCommit = useCallback((dish: DishResult, reactions: ReactionResult[], buffId: string, goldReward: number) => {
    void dish;
    mutateSave((s) => {
      for (const r of reactions) {
        s.affinity[r.dinerId] = Math.max(0, Math.min(100, (s.affinity[r.dinerId] || 0) + r.affinityGain));
        if (r.toleranceDelta > 0) s.tolerance[r.dinerId] = Math.min(8, (s.tolerance[r.dinerId] || 0) + r.toleranceDelta);
        s.tastedCount[r.dinerId] = (s.tastedCount[r.dinerId] || 0) + 1;
      }
      s.activeBuff = buffId;
      s.gold += goldReward;
    });
  }, [mutateSave]);

  const handleContinueGoal = useCallback(() => {
    const ch = activeChapter;
    if (!ch) { setMode('hall'); return; }
    audio.win();
    mutateSave((s) => {
      if (!s.completedDays.includes(ch.day)) {
        s.completedDays.push(ch.day);
        s.completedDays.sort((a, b) => a - b);
        s.gold += 60;
      }
      unlockRecipesForDay(s, Math.min(5, ch.day + 1));
    });
    setStoryModal({
      title: `第 ${ch.day} 幕 · 圆满收官`,
      art: ch.art, lines: ch.outroWin, kind: 'outro', day: ch.day,
      nextLabel: ch.day < 5 ? `收下饱食便当，开启第 ${ch.day + 1} 幕传说` : '见证黄金乡大团圆（进入自由食堂时代）',
    });
    setMode('hall');
  }, [activeChapter, audio, mutateSave]);

  // Debug API
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('debug') !== '1') return;
    const api = {
      getState: () => ({
        mode, hallTab,
        save: JSON.parse(JSON.stringify(saveRef.current)) as DinerSave,
        storyOpen: !!storyModal,
        helpOpen,
        dish: lastDish ? JSON.parse(JSON.stringify(lastDish)) as DishResult : null,
        expPaused: expPausedRef.current,
        hunterId,
        exp: expRef.current ? {
          status: expRef.current.status, time: expRef.current.time, timeLeft: expRef.current.timeLeft,
          mapId: expRef.current.mapId, hunterId: expRef.current.hunter.id,
          player: JSON.parse(JSON.stringify(expRef.current.player)),
          mobs: expRef.current.mobs.map((m) => ({ uid: m.uid, type: m.type, hp: m.hp, maxHp: m.maxHp, x: m.x, y: m.y, disguised: m.disguised, gazeMode: m.gazeMode })),
          nodes: expRef.current.nodes.filter((n) => !n.harvested).map((n) => ({ ingId: n.ingId, x: n.x, y: n.y })),
          traps: expRef.current.traps.map((t) => ({ x: t.x, y: t.y, disarmed: t.disarmed, kind: t.kind })),
          bag: bagCounts(expRef.current),
          kills: expRef.current.kills,
          harvestedCount: expRef.current.harvestedCount,
          buff: expRef.current.buff,
          banked: expRef.current.banked,
          endReason: expRef.current.endReason,
        } : null,
      }),
      openHall: () => { setStoryModal(null); setHelpOpen(false); setMode('hall'); },
      closeStory: () => handleStoryPrimary(),
      startChapter: (day: number, withIntro = true) => openChapter(day, withIntro),
      beginExpedition: (mapId: string, hunter = 'senshi', buffId: string | null = null, chDay: number | null = null, seed = 777) => beginExpedition(mapId, hunter, buffId, chDay, seed),
      stepExp: (seconds: number, mx = 0, my = 0, attack = false) => {
        const s = expRef.current;
        if (!s) return null;
        const n = Math.round(seconds * 60);
        for (let i = 0; i < n; i++) {
          if (s.status !== 'playing') break;
          stepExpedition(s, mx, my, attack, 1 / 60);
        }
        if (s.status !== 'playing') handleExpEnded(s);
        setExpUiTick((x) => x + 1);
        return { status: s.status, hp: s.player.hp, bag: bagCounts(s), kills: s.kills };
      },
      teleportExp: (tileX: number, tileY: number) => {
        const s = expRef.current; if (!s) return;
        s.player.x = tileX * TILE + TILE / 2; s.player.y = tileY * TILE + TILE / 2;
      },
      attackExp: () => { const s = expRef.current; if (s) { s.player.atkTimer = 0; return performAttack(s); } return false; },
      specialExp: () => { const s = expRef.current; if (s) { s.player.specialCd = 0; return performSpecial(s); } return false; },
      interactExp: () => { const s = expRef.current; return s ? performInteract(s) : false; },
      recallExp: () => { const s = expRef.current; if (s) { performRecall(s); handleExpEnded(s); } },
      giveIngredients: (obj: Record<string, number>) => {
        mutateSave((s) => { for (const [k, v] of Object.entries(obj)) addPantry(s, k as IngredientId, v, 98); });
      },
      giveGold: (g: number) => { mutateSave((s) => { s.gold += g; }); },
      debugGrantProgress: (upToDay: number) => {
        mutateSave((s) => {
          const days = Math.max(1, Math.min(5, upToDay)) - 1;
          s.completedDays = Array.from({ length: days }, (_, i) => i + 1);
          unlockRecipesForDay(s, Math.max(1, Math.min(5, upToDay)));
          if (!s.affinity.luna) s.affinity.luna = 6;
        });
      },
      setModeCook: (recipeId?: string) => { setCookPreferred(recipeId); setMode('cook'); },
    };
    (window as unknown as { __dinerDebug: typeof api }).__dinerDebug = api;
    return () => { delete (window as unknown as { __dinerDebug?: typeof api }).__dinerDebug; };
  });

  // ---- Render helpers ----
  const currentDayToPlay = useMemo(() => {
    for (let d = 1; d <= 5; d++) if (!save.completedDays.includes(d)) return d;
    return 5;
  }, [save.completedDays]);

  const mapUnlocked = (mapId: string) => {
    if (mapId === 'map1') return true;
    if (mapId === 'map2') return save.completedDays.includes(1);
    if (mapId === 'map3') return save.completedDays.includes(2);
    return save.completedDays.includes(3); // map4 unlocked after day 3 (and available in day 4 chapter)
  };

  const renderStoryModal = () => {
    if (!storyModal) return null;
    return (
      <div className="dn-modal-backdrop" data-testid="diner-story-modal">
        <div className="dn-modal dn-story-modal">
          <div className="dn-story-art" style={storyModal.art ? { backgroundImage: `url(${assetUrl(storyModal.art)})` } : undefined} />
          <div className="dn-story-body">
            <div className="dn-kicker">✦ 魔物料理食堂 · 剧情物语</div>
            <h2 className="dn-story-title">{storyModal.title}</h2>
            <div className="dn-story-lines">
              {storyModal.lines.map((l, i) => {
                const m = SPEAKER_META[l.speaker] || SPEAKER_META.narrator;
                const isLunaLarge = l.speaker === 'luna' || l.speaker === 'laios' || l.speaker === 'marcille' || l.speaker === 'senshi' || l.speaker === 'chilchuck';
                const bustImg = isLunaLarge ? assetUrl(`art/port_${l.speaker}.jpg`) : speakerImg(l.speaker);
                return (
                  <div key={i} className="dn-story-line">
                    {bustImg ? (
                      <img src={bustImg} alt={m.name} className="dn-story-avatar" />
                    ) : (
                      <div className="dn-story-narr-ico">📖</div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ color: m.color, fontWeight: 800, fontSize: '0.82rem', marginBottom: 2 }}>{m.name === '旅人旁白' ? '旁白' : m.name}</div>
                      <p className="dn-story-text">{l.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="dn-story-actions">
              <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={handleStoryPrimary} data-testid="story-continue-btn">
                {storyModal.nextLabel} <ChevronRightIcon />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHall = () => {
    const activeBuff = save.activeBuff ? BUFFS[save.activeBuff] : null;
    return (
      <div className="dn-hall" data-testid="dn-hall">
        <div className="dn-topbar">
          <div className="dn-top-left">
            <button className="dn-btn dn-btn-ghost" onClick={closeAll} data-testid="dn-close-hall"><Home size={14} /> 返回书库</button>
            <span className="dn-top-title">迷宫饭 · 万界魔物料理食堂</span>
          </div>
          <div className="dn-top-right">
            <span className="dn-pill gold" data-testid="dn-gold">🪙 {save.gold} G</span>
            <span className="dn-pill dn-hide-sm">🍳 已烹饪 {save.totalCooked} 锅</span>
            <span className="dn-pill dn-hide-sm">🏆 最高分 {save.bestScore}</span>
            <button className="dn-btn" onClick={() => setHelpOpen(true)} data-testid="dn-help-btn"><HelpCircle size={15} /> 玩法指南</button>
            <button className="dn-btn dn-btn-ghost" onClick={() => setMuted(!muted)} aria-label="切换音效">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
            <button className="dn-btn dn-btn-ghost" onClick={closeAll} data-testid="dn-close-x" aria-label="关闭"><X size={16} /></button>
          </div>
        </div>

        <div className="dn-hall-scroll">
          <div className="dn-hall-inner">
            <div className="dn-hero" style={{ backgroundImage: `url(${assetUrl('art/diner_key.jpg')})` }}>
              <div className="dn-hero-shade" />
              <div className="dn-hero-content">
                <div className="dn-hero-kicker">《迷宫饭》 × 《魔女之旅》 × 《葬送的芙莉莲》 × 新番彩蛋《蘑菇魔女》</div>
                <h1 className="dn-hero-title">迷宫饭 · 万界魔物料理食堂</h1>
                <p className="dn-hero-desc">
                  魔物不只是魔物，还是迷宫送给我们的晚餐！组建远征队下地城猎取走菇、蛇尾鸡与铠甲软体，回营地用森西的精金盾锅施展三段式料理魔法——切配去毒、控火颠勺、调味出锅，然后端上圆桌，看傲娇玛露希尔一边哭一边添饭，陪孤独的黑魔女露娜吃人生第一顿团圆饭！
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14, alignItems: 'center' }}>
                  <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={() => openChapter(currentDayToPlay, true)} data-testid="hall-continue-btn">
                    <Swords size={17} /> {save.completedDays.length >= 5 ? '重温最终幕剧情' : `继续剧情：第 ${currentDayToPlay} 幕`}
                  </button>
                  <button className="dn-btn dn-btn-cyan" onClick={() => { audio.click(); setHallTab('free'); }} data-testid="hall-free-btn">
                    <Flame size={15} /> 自由采集与烹饪
                  </button>
                  {activeBuff && (
                    <span className="dn-active-buff-pill" style={{ borderColor: activeBuff.color }} data-testid="active-buff-pill">
                      {activeBuff.icon} 下次远征便当：{activeBuff.name}
                    </span>
                  )}
                  {save.completedDays.length >= 5 && <span className="dn-clear-stamp">👑 全五幕大团圆通关 · 恶食之王认证食堂</span>}
                </div>
              </div>
            </div>

            <div className="dn-tabs">
              <button className={`dn-tab ${hallTab === 'story' ? 'active' : ''}`} onClick={() => setHallTab('story')} data-testid="hall-tab-story"><BookOpen size={15} /> 剧情五幕</button>
              <button className={`dn-tab ${hallTab === 'free' ? 'active' : ''}`} onClick={() => setHallTab('free')} data-testid="hall-tab-free"><Swords size={15} /> 自由远征</button>
              <button className={`dn-tab ${hallTab === 'codex' ? 'active' : ''}`} onClick={() => setHallTab('codex')} data-testid="hall-tab-codex"><ChefHat size={15} /> 菜谱与魔物图鉴</button>
              <button className={`dn-tab ${hallTab === 'pantry' ? 'active' : ''}`} onClick={() => setHallTab('pantry')} data-testid="hall-tab-pantry"><Heart size={15} /> 仓库与好感度</button>
            </div>

            {hallTab === 'story' && (
              <div className="dn-chapter-grid" data-testid="dn-story-list">
                {CHAPTERS.map((ch) => {
                  const unlockedCh = ch.day === 1 || save.completedDays.includes(ch.day - 1);
                  const done = save.completedDays.includes(ch.day);
                  const goalR = RECIPES.find((r) => r.id === ch.goalDishId);
                  return (
                    <div key={ch.id} className={`dn-chapter-card ${done ? 'done' : ''} ${!unlockedCh ? 'locked' : ''}`} data-testid={`chapter-card-${ch.id}`}>
                      <div className="dn-chapter-art" style={{ backgroundImage: `url(${assetUrl(ch.art)})` }}>
                        <span className="dn-day-badge">第 {ch.day} 幕</span>
                        {done && <span className="dn-done-badge">✓ 已圆满收官</span>}
                        {!unlockedCh && <span className="dn-lock-badge">🔒 通关上一幕解锁</span>}
                      </div>
                      <div className="dn-chapter-body">
                        <h3>{ch.title}</h3>
                        <p className="dn-ch-sub">{ch.subtitle}</p>
                        <div className="dn-ch-goal">目标主菜：{goalR?.name}</div>
                        <div className="dn-ch-gather">建议采集：{ch.gatherGoal.map((g) => `${INGREDIENTS[g.id].emoji}${INGREDIENTS[g.id].name}×${g.qty}`).join('、')}</div>
                        <button
                          type="button"
                          className={`dn-btn ${unlockedCh ? (done ? 'dn-btn-ghost' : 'dn-btn-gold') : 'dn-btn-ghost'} dn-ch-play`}
                          disabled={!unlockedCh}
                          onClick={() => openChapter(ch.day, true)}
                          data-testid={`play-chapter-${ch.day}`}
                        >
                          {done ? '重温本幕故事' : unlockedCh ? '开启本幕物语' : '尚未解锁'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {hallTab === 'free' && (
              <div data-testid="dn-free-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <div>
                    <h3 style={{ margin: 0 }}>🧭 选择迷宫采集地（共 4 张独立生态地图）</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#d6c9b4' }}>采集的食材永久存入食堂仓库，可随时做任何已解锁料理。带上试吃获得的「饱食便当」出征属性暴涨！</p>
                  </div>
                  <button className="dn-btn dn-btn-gold" onClick={() => { setCookPreferred(undefined); setActiveChapter(null); setMode('cook'); }} data-testid="free-cook-btn">
                    <ChefHat size={15} /> 直接进厨房自由做菜
                  </button>
                </div>
                <div className="dn-map-grid">
                  {EXPEDITION_MAPS.map((mp) => {
                    const ok = mapUnlocked(mp.id);
                    const mobsList = Array.from(new Set(mp.spawnPoints.map((s) => s.type)));
                    const dropsPreview = Array.from(new Set(mobsList.map((t) => t === 'egg_nest' ? 'basilisk_egg' : t === 'luna_shroom' ? 'luna_mush' : ({ mushling: 'mushroom', scorp: 'scorpion', slime_mob: 'slime', basilisk: 'basilisk_meat', armor_knight: 'armor_flesh', mimic_chest: 'mimic_flesh', gold_mush: 'gold_truffle' } as Record<string, IngredientId>)[t] || 'mushroom')));
                    return (
                      <div key={mp.id} className={`dn-map-card ${!ok ? 'locked' : ''}`} data-testid={`map-card-${mp.id}`}>
                        <div className="dn-map-art" style={{ backgroundImage: `url(${assetUrl(mp.art)})` }} />
                        <div style={{ padding: 12 }}>
                          <b style={{ color: '#fde68a', fontSize: '0.98rem' }}>{mp.name}</b>
                          <p style={{ fontSize: '0.76rem', color: '#cbd5e1', margin: '4px 0 8px' }}>{mp.subtitle}</p>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                            {dropsPreview.map((id) => <span key={id} className="dn-mini-drop" title={INGREDIENTS[id].name}>{INGREDIENTS[id].emoji} {INGREDIENTS[id].name.slice(0, 4)}</span>)}
                          </div>
                          {ok ? (
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                              <select className="dn-select" value={hunterId} onChange={(e) => setHunterId(e.target.value)} data-testid={`free-hunter-select-${mp.id}`}>
                                {HUNTERS.map((h) => <option key={h.id} value={h.id}>领队：{h.name}</option>)}
                              </select>
                              <button
                                type="button"
                                className="dn-btn dn-btn-gold"
                                onClick={() => { setActiveChapter(null); setContextChapterDay(null); beginExpedition(mp.id, hunterId, save.activeBuff, null); }}
                                data-testid={`free-map-start-${mp.id}`}
                              >
                                <Swords size={14} /> 出发采集
                              </button>
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.76rem', color: '#fca5a5' }}>🔒 {mp.id === 'map2' ? '通关第 1 幕解锁' : mp.id === 'map3' ? '通关第 2 幕解锁' : '通关第 3 幕解锁'}</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {hallTab === 'codex' && (
              <div data-testid="dn-codex-panel">
                <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                  <button className={`dn-btn ${codexSubTab === 'recipes' ? 'dn-btn-gold' : 'dn-btn-ghost'}`} onClick={() => setCodexSubTab('recipes')} data-testid="codex-sub-recipes">魔物料理菜谱 ({save.unlockedRecipes.length}/{RECIPES.length})</button>
                  <button className={`dn-btn ${codexSubTab === 'ings' ? 'dn-btn-gold' : 'dn-btn-ghost'}`} onClick={() => setCodexSubTab('ings')} data-testid="codex-sub-ings">魔物食材解剖小课堂 ({INGREDIENT_ORDER.length})</button>
                </div>
                {codexSubTab === 'recipes' ? (
                  <div className="dn-codex-recipe-grid">
                    {RECIPES.map((r) => {
                      const unlockedR = save.unlockedRecipes.includes(r.id);
                      const best = save.codexDishes[r.id];
                      return (
                        <div key={r.id} className="dn-codex-recipe-card" data-testid={`codex-recipe-${r.id}`}>
                          {unlockedR ? (
                            <>
                              <img src={assetUrl(r.art)} alt={r.name} style={r.artFilter ? { filter: r.artFilter } : undefined} />
                              <div style={{ padding: 10 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                                  <b style={{ color: '#fde68a', fontSize: '0.88rem' }}>{r.name}</b>
                                  {best && <span className={`dn-q-badge q-${best.bestQuality}`}>{best.bestQuality}</span>}
                                </div>
                                <p style={{ fontSize: '0.73rem', color: '#cbd5e1', margin: '5px 0' }}>{r.desc}</p>
                                <div style={{ fontSize: '0.7rem', color: '#fcd34d' }}>
                                  配方：{r.needs.map((n) => `${INGREDIENTS[n.id].emoji}${INGREDIENTS[n.id].name}×${n.qty}`).join(' + ')} · {METHOD_META[r.method].name}
                                </div>
                                <div style={{ fontSize: '0.68rem', color: '#94a3b8', margin: '5px 0 8px' }}>
                                  {best ? `已做 ${best.count} 次 · 最高分 ${best.bestScore}` : '尚未亲手烹制'}
                                </div>
                                <button className="dn-btn dn-btn-ghost" style={{ width: '100%', padding: '5px 8px', fontSize: '0.75rem' }} onClick={() => { setCookPreferred(r.id); setActiveChapter(null); setContextChapterDay(null); setMode('cook'); }} data-testid={`cook-from-codex-${r.id}`}>
                                  去灶台做这道菜
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="dn-locked-codex">
                              <div style={{ fontSize: '2rem' }}>🔒</div>
                              <b>{r.name}</b>
                              <span>推进至第 {r.dayUnlock} 幕自动解锁配方</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="dn-ing-grid">
                    {INGREDIENT_ORDER.map((id) => {
                      const ing = INGREDIENTS[id];
                      return (
                        <div key={id} className="dn-ing-card">
                          <div className="dn-ing-card-top">
                            <span className="dn-ing-emoji" style={{ borderColor: ing.color }}>{ing.emoji}</span>
                            <div>
                              <b style={{ color: ing.color }}>{ing.name}</b>
                              <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                                {'★'.repeat(ing.rarity)} · {ing.category === 'seasoning' ? '调味料' : ing.category === 'meat' ? '肉类食材' : ing.category === 'plant' ? '植物/菌菇' : '魔力生物'}
                                {ing.toxicity > 0 ? ` · 毒性 ${ing.toxicity} 级` : ' · 无毒放心'}
                              </div>
                            </div>
                          </div>
                          <p style={{ fontSize: '0.75rem', color: '#cbd5e1', margin: '6px 0' }}>{ing.desc}</p>
                          <div className="dn-part-note">🔪 {ing.partDesc}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {hallTab === 'pantry' && (
              <div data-testid="dn-pantry-panel">
                <div className="dn-pantry-columns">
                  <div>
                    <h3 style={{ marginTop: 0 }}>🧺 食堂食材仓库（可出售富余食材换金币）</h3>
                    <div className="dn-pantry-list">
                      {INGREDIENT_ORDER.map((id) => {
                        const q = save.pantry[id] || 0;
                        const fresh = pantryAvgFresh(save, id);
                        const ing = INGREDIENTS[id];
                        return (
                          <div key={id} className={`dn-pantry-item ${q === 0 ? 'empty' : ''}`} data-testid={`pantry-${id}`}>
                            <span style={{ fontSize: '1.4rem' }}>{ing.emoji}</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <b>{ing.name}</b> <span style={{ color: q > 0 ? '#fde047' : '#64748b' }}>×{q}</span>
                              {q > 0 && <div style={{ fontSize: '0.68rem', color: '#86efac' }}>平均鲜度 {Math.round(fresh)} / 100</div>}
                            </div>
                            <button type="button" className="dn-btn dn-btn-ghost dn-btn-tiny" disabled={q === 0} onClick={() => { mutateSave((s) => { sellIngredient(s, id, 1); }); audio.pickup(); }} data-testid={`sell-ing-${id}`}>
                              卖 1 个 (+{Math.max(1, Math.round(ing.price * 0.6))}G)
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h3 style={{ marginTop: 0 }}>💕 餐桌羁绊 · 全员好感度与真香驯化记录</h3>
                    <div className="dn-aff-list">
                      {DINERS.map((d) => {
                        const aff = save.affinity[d.id] || 0;
                        const tol = save.tolerance[d.id] || 0;
                        const avatar = assetUrl(d.id === 'laios' || d.id === 'marcille' || d.id === 'senshi' || d.id === 'chilchuck' || d.id === 'luna' ? `art/port_${d.id}.jpg` : 'art/diner_key.jpg');
                        return (
                          <div key={d.id} className="dn-aff-card">
                            <img src={d.speaker === 'elaina' || d.speaker === 'frieren' ? speakerImg(d.speaker) : avatar} alt={d.name} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <b style={{ color: d.color }}>{d.name}</b>
                                <span style={{ fontSize: '0.76rem', color: '#fda4af' }}>♥ {aff} / 100</span>
                              </div>
                              <div className="dn-aff-bar"><div style={{ width: `${aff}%`, background: d.color }} /></div>
                              {d.id === 'marcille' && (
                                <div style={{ fontSize: '0.7rem', color: '#86efac', marginTop: 3 }}>
                                  🌱 玛露希尔「真香耐受度」：{tol} 级（越高越不容易拒绝魔物料理，B/A 级料理也会主动添饭！）
                                </div>
                              )}
                              <div style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: 3 }}>{d.favoriteNote}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderChapterPrep = () => {
    const ch = activeChapter || CHAPTERS[0];
    const activeBuff = save.activeBuff ? BUFFS[save.activeBuff] : null;
    const goalR = RECIPES.find((r) => r.id === ch.goalDishId)!;
    const canCookNow = canCookRecipe(save, goalR.id);
    return (
      <div className="dn-prep-page" data-testid="chapter-prep-page">
        <div className="dn-topbar">
          <div className="dn-top-left">
            <button className="dn-btn dn-btn-ghost" onClick={() => { setMode('hall'); setActiveChapter(null); }} data-testid="prep-back-hall"><ArrowLeft size={14} /> 回食堂大厅</button>
            <span className="dn-top-title">第 {ch.day} 幕 · 出征前作战厨房会议</span>
          </div>
          <div className="dn-top-right"><span className="dn-pill gold">🪙 {save.gold} G</span></div>
        </div>
        <div className="dn-prep-scroll">
          <div className="dn-prep-hero">
            <img src={assetUrl(ch.art)} alt={ch.title} />
            <div>
              <div className="dn-kicker">第 {ch.day} 幕 · 目标主菜「{goalR.name}」</div>
              <h2 style={{ margin: '4px 0 8px' }}>{ch.title}</h2>
              <p style={{ color: '#e7d7b8', fontSize: '0.86rem', margin: 0 }}>{ch.subtitle}</p>
              <div className="dn-goal-box">
                <b>🎯 本章目标料理配方</b>：{goalR.needs.map((n) => `${INGREDIENTS[n.id].emoji} ${INGREDIENTS[n.id].name} × ${n.qty}`).join(' ＋ ')}（当前库存：{goalR.needs.map((n) => `${save.pantry[n.id] || 0}`).join(' / ')}）
                <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 4 }}>推荐烹调方式：{METHOD_META[goalR.method].name}（{METHOD_META[goalR.method].vessel}）</div>
              </div>
              {activeBuff && (
                <div className="dn-active-buff-box" style={{ borderColor: activeBuff.color }}>
                  {activeBuff.icon} 已携带饱食便当【{activeBuff.name}】：{activeBuff.desc}（本次远征结束后消耗）
                </div>
              )}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
                <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={() => beginExpedition(ch.mapId, hunterId, save.activeBuff, ch.day)} data-testid="enter-expedition-btn">
                  <Swords size={17} /> 进入迷宫采集食材
                </button>
                <button className="dn-btn dn-btn-cyan dn-btn-lg" onClick={() => { setCookPreferred(goalR.id); setMode('cook'); }} data-testid="skip-to-cook-btn">
                  <ChefHat size={17} /> {canCookNow ? '食材已够！直接去灶台烹饪' : '去灶台（缺食材可现场补给）'}
                </button>
              </div>
            </div>
          </div>

          <h3 style={{ color: '#fde68a', marginBottom: 8 }}>🧑‍🍳 选择本次下地城的领队（每人有专属武器与 Q 键绝活）：</h3>
          <div className="dn-hunter-grid">
            {HUNTERS.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`dn-hunter-card ${hunterId === h.id ? 'selected' : ''}`}
                onClick={() => { setHunterId(h.id); audio.click(); }}
                data-testid={`hunter-select-${h.id}`}
              >
                <img src={speakerImg(h.speaker)} alt={h.name} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ color: h.color, fontSize: '0.95rem' }}>{h.name}</b>
                  <div style={{ fontSize: '0.73rem', color: '#cbd5e1', margin: '3px 0' }}>{h.desc}</div>
                  <div style={{ fontSize: '0.7rem', color: '#fcd34d' }}>{h.perk}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderExpeditionScreen = () => {
    const s = expRef.current;
    if (!s) return null;
    const counts = bagCounts(s);
    const hpPct = (s.player.hp / s.player.maxHp) * 100;
    const sp = s.hunter.id;

    return (
      <div className="dn-exp" data-testid="exp-screen" data-status={s.status}>
        <div className="dn-exp-top">
          <div className="dn-exp-top-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <img src={speakerImg(s.hunter.speaker)} alt="" className="dn-exp-leader-face" />
              <div style={{ minWidth: 0 }}>
                <b style={{ color: s.hunter.color, fontSize: '0.84rem' }}>{s.hunter.name} · {s.map.name.split('·')[0]}</b>
                <div className="dn-exp-bars">
                  <div className="dn-mini-bar hp"><div style={{ width: `${hpPct}%` }} /></div>
                  <span style={{ fontSize: '0.7rem' }}>HP {Math.ceil(s.player.hp)}/{s.player.maxHp}</span>
                  <div className="dn-mini-bar mp"><div style={{ width: `${s.player.mp}%` }} /></div>
                </div>
              </div>
            </div>
            <div className="dn-exp-top-right">
              <span className="dn-pill" data-testid="exp-time">⏱ {Math.ceil(s.timeLeft)}s</span>
              <span className="dn-pill dn-hide-sm">⚔ 讨伐 {s.kills}</span>
              <button className="dn-btn dn-btn-ghost dn-btn-tiny" onClick={() => setExpPaused(!expPaused)} data-testid="exp-pause-btn">{expPaused ? <Play size={13} /> : <Pause size={13} />} {expPaused ? '继续' : '暂停'}</button>
              <button className="dn-btn dn-btn-gold dn-btn-tiny" onClick={() => { performRecall(s); handleExpEnded(s); }} data-testid="exp-recall-btn">吹哨回营</button>
            </div>
          </div>
          <div className="dn-exp-bag-row" data-testid="exp-bag">
            <span style={{ fontSize: '0.7rem', color: '#fcd34d' }}>🎒 背包（{s.picked.length}）：</span>
            {Object.keys(counts).length === 0 && <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>空空如也——去把魔物变成食材吧！</span>}
            {(Object.entries(counts) as [IngredientId, number][]).map(([id, q]) => (
              <span key={id} className="dn-bag-chip">{INGREDIENTS[id].emoji}{INGREDIENTS[id].name.slice(0, 3)}×{q}</span>
            ))}
            {s.buff && <span className="dn-bag-chip" style={{ borderColor: s.buff.color, color: s.buff.color }} data-testid="exp-buff-badge">{s.buff.icon} {s.buff.name}</span>}
          </div>
        </div>

        <div className="dn-exp-body">
          <div className="dn-exp-canvas-wrap" ref={canvasBoxRef}>
            <canvas
              ref={canvasRef}
              className="dn-exp-canvas"
              style={{ width: canvasDim.w, height: canvasDim.h }}
              data-testid="exp-canvas"
              onMouseDown={(e) => {
                const canvas = canvasRef.current; if (!canvas) return;
                const rect = canvas.getBoundingClientRect();
                mouseHeldRef.current = true;
                mousePosRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
                audio.unlock();
                const s0 = expRef.current;
                if (s0 && !expPausedRef.current) {
                  // Convert screen click to approximate aim direction relative to player on screen (player near center)
                  const dx = (e.clientX - rect.left) - rect.width / 2, dy = (e.clientY - rect.top) - rect.height / 2;
                  const l = Math.hypot(dx, dy) || 1;
                  s0.player.dirX = dx / l; s0.player.dirY = dy / l;
                  performAttack(s0, s0.player.x + s0.player.dirX * 100, s0.player.y + s0.player.dirY * 100);
                  audio.slash();
                }
              }}
              onMouseUp={() => { mouseHeldRef.current = false; }}
              onMouseLeave={() => { mouseHeldRef.current = false; }}
            />

            {/* Event feed */}
            <div className="dn-exp-log" data-testid="exp-log">
              {s.log.slice(0, 4).map((l, i) => <div key={`${i}-${l.slice(0, 8)}`} style={{ opacity: 1 - i * 0.2 }}>{l}</div>)}
            </div>

            {/* Virtual joystick (visible on mobile / touch) */}
            <div
              className="dn-joy-zone"
              data-testid="exp-joystick"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const r = e.currentTarget.getBoundingClientRect();
                joyRef.current = { active: true, id: e.pointerId, ox: r.left + r.width / 2, oy: r.top + r.height / 2, dx: 0, dy: 0 };
              }}
              onPointerMove={(e) => {
                const j = joyRef.current;
                if (!j.active || j.id !== e.pointerId) return;
                const dx = (e.clientX - j.ox) / 42, dy = (e.clientY - j.oy) / 42;
                const l = Math.hypot(dx, dy);
                const nx = l > 1 ? dx / l : dx, ny = l > 1 ? dy / l : dy;
                j.dx = nx; j.dy = ny;
                setJoyUi({ dx: nx, dy: ny, active: true });
              }}
              onPointerUp={() => { joyRef.current.active = false; joyRef.current.dx = 0; joyRef.current.dy = 0; setJoyUi({ dx: 0, dy: 0, active: false }); }}
              onPointerCancel={() => { joyRef.current.active = false; setJoyUi({ dx: 0, dy: 0, active: false }); }}
            >
              <div className="dn-joy-base"><div className="dn-joy-knob" style={{ transform: `translate(${joyUi.dx * 26}px, ${joyUi.dy * 26}px)` }} /></div>
            </div>

            {expPaused && (
              <div className="dn-exp-paused-badge" data-testid="exp-paused-badge">⏸ 已暂停 · 看清小地图规划路线后再出发</div>
            )}
          </div>

          <div className="dn-exp-actions">
            <button type="button" className="dn-btn dn-btn-gold" onClick={() => { audio.unlock(); if (!expPausedRef.current && performAttack(expRef.current!)) audio.slash(); }} data-testid="exp-btn-atk">⚔ 攻击 (J/空格)</button>
            <button type="button" className="dn-btn dn-btn-cyan" onClick={() => { audio.unlock(); if (performInteract(expRef.current!)) audio.pickup(); }} data-testid="exp-btn-interact">🧺 采集/互动 (E)</button>
            <button type="button" className="dn-btn dn-btn-gold" onClick={() => { audio.unlock(); if (performSpecial(expRef.current!)) audio.fire(); }} data-testid="exp-btn-special">
              ✨ {sp === 'senshi' ? '旋风斧 (Q)' : sp === 'laios' ? '犬吠威吓 (Q)' : sp === 'elaina' ? '十向风刃 (Q)' : sp === 'chilchuck' ? '飞刀扇 (Q)' : '大爆炎 (Q)'}
            </button>
            <button type="button" className="dn-btn dn-btn-ghost" onClick={() => { if (performDodge(expRef.current!)) audio.dodge(); }} data-testid="exp-btn-dodge">💨 翻滚闪避 (Shift)</button>
          </div>
          <div className="dn-exp-tip-line">
            💡 右侧小地图：青色方块 = 撤离传送门（靠近按 E 撤离），绿点 = 香草/蛋/蓝菇采集点，红点 = 魔物（奇尔查克能看见紫色宝箱怪伪装！）· 蛇尾鸡蓄力黄扇形出现快躲开！
          </div>
        </div>

        {expEndInfo && (
          <div className="dn-modal-backdrop" data-testid="exp-result-modal">
            <div className="dn-modal dn-exp-result">
              <div className="dn-story-art" style={{ backgroundImage: `url(${assetUrl(expEndInfo.map.art)})`, minHeight: 120 }} />
              <div className="dn-story-body">
                <div className="dn-kicker">{expEndInfo.status === 'ko' ? '💫 远征小插曲' : '🎉 远征采集归来'}</div>
                <h2 className="dn-story-title">{expEndInfo.status === 'ko' ? '哎呀，被魔物抬回来了！' : `收获满满：${expEndInfo.harvestedCount} 份战利品`}</h2>
                <p style={{ color: '#e7d7b8', fontSize: '0.86rem', lineHeight: 1.6 }}>{expEndInfo.endReason}</p>
                {expEndInfo.banked.length > 0 ? (
                  <div className="dn-banked-grid" data-testid="banked-list">
                    {expEndInfo.banked.map((b) => (
                      <div key={b.id} className="dn-banked-item">
                        <span style={{ fontSize: '1.6rem' }}>{INGREDIENTS[b.id].emoji}</span>
                        <div><b>{INGREDIENTS[b.id].name}</b><div style={{ fontSize: '0.72rem', color: '#86efac' }}>数量 ×{b.qty} · 鲜度 {b.fresh}</div></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#94a3b8', fontSize: '0.84rem', margin: '10px 0' }}>这次没带回食材——没关系，森西的仓库里还有备用粮！</div>
                )}
                <div style={{ fontSize: '0.74rem', color: '#94a3b8', margin: '8px 0 14px' }}>统计：讨伐魔物 {expEndInfo.kills} 只 · 用时 {Math.round(expEndInfo.time)} 秒{expEndInfo.buff ? ` · 饱食便当「${expEndInfo.buff.name}」已生效完毕` : ''}</div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {contextChapterDay && activeChapter ? (
                    <>
                      <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={() => collectLoot(true)} data-testid="collect-loot-cook-btn">
                        <ChefHat size={16} /> 存入仓库 · 马上去灶台做菜
                      </button>
                      <button className="dn-btn dn-btn-ghost" onClick={() => collectLoot(false)} data-testid="collect-loot-hall-btn">先回食堂大厅</button>
                    </>
                  ) : (
                    <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={() => collectLoot(false)} data-testid="collect-loot-hall-btn">
                      存入仓库 · 回食堂大厅
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return createPortal(
    <div className="dn-root" data-testid="diner-root" data-mode={mode}>
      {mode === 'hall' && renderHall()}
      {mode === 'chapter_prep' && renderChapterPrep()}
      {mode === 'expedition' && renderExpeditionScreen()}
      {mode === 'cook' && (
        <div className="dn-standalone-wrap">
          <CookingStudio
            save={save}
            preferredRecipeId={cookPreferred}
            chapterGoalDishId={contextChapterDay && activeChapter ? activeChapter.goalDishId : undefined}
            audio={audio}
            onCooked={handleCooked}
            onSaveMutate={mutateSave}
            onBack={() => { setMode(activeChapter && contextChapterDay ? 'chapter_prep' : 'hall'); }}
          />
        </div>
      )}
      {mode === 'taste' && lastDish && (
        <div className="dn-standalone-wrap">
          <TastingTable
            dish={lastDish}
            save={save}
            unlockedDinerIds={unlockedDinerIds}
            isChapterGoal={!!(contextChapterDay && activeChapter && lastDish.recipeId === activeChapter.goalDishId)}
            chapterGoalName={activeChapter?.title || undefined}
            audio={audio}
            onCommit={handleTasteCommit}
            onContinueGoal={handleContinueGoal}
            onFreeRoam={() => { setMode('hall'); setHallTab('story'); setContextChapterDay(null); }}
          />
        </div>
      )}

      {renderStoryModal()}

      {helpOpen && (
        <div className="dn-modal-backdrop" data-testid="diner-help-modal" onClick={() => setHelpOpen(false)}>
          <div className="dn-modal dn-help-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, color: '#fde68a' }}>🍲 魔物料理食堂 · 经营指南</h2>
              <button className="dn-btn dn-btn-ghost" onClick={() => setHelpOpen(false)} data-testid="close-help-btn"><X size={16} /></button>
            </div>
            <div className="dn-help-grid">
              <div className="dn-help-card">
                <b style={{ color: '#fbbf24' }}>1. 迷宫狩猎采集（俯视角动作）</b>
                <p>WASD / 方向键移动；鼠标点击或 J / 空格攻击（按住连击）；E 采集香草、拔曼德拉草、收鸡蛋，靠近青色传送门按 E 撤离；Q 释放领队绝活；Shift 翻滚闪避。手机有虚拟摇杆与触屏按钮。</p>
              </div>
              <div className="dn-help-card">
                <b style={{ color: '#fb7185' }}>魔物生态小贴士</b>
                <p>行走菇死后留孢子雾（伊蕾娜风刃或 Q 可吹散）；蛇尾鸡眼睛发黄光时正在蓄力「石化凝视」，地面黄色扇形亮起时赶紧往侧面跑！宝箱怪平时伪装成宝箱；奇尔查克免疫陷阱、能拆陷阱、采集双倍还能看穿伪装。</p>
              </div>
              <div className="dn-help-card">
                <b style={{ color: '#4ade80' }}>2. 三段式料理工坊</b>
                <p>① 切配：光标移入绿色/金色区间点「切下去」（3 刀），毒素魔物刀工越好去毒越干净；怕失手可勾「焯水预处理」。② 火候：按住添柴鼓风升温、松开降温，温度留在绿色带内，金色提示亮起按翻面！也可以直接请「森西接手控火」。③ 调味：撒调料让指针落进 55–78 黄金咸鲜带后出锅！</p>
              </div>
              <div className="dn-help-card">
                <b style={{ color: '#c084fc' }}>3. 试吃真香与饱食循环</b>
                <p>7 位角色各有口味与真香台词差分：玛露希尔有 5 档「魔物真香耐受度」成长；奇尔查克讨厌甜味；莱欧斯痴迷起司蛋糕与新奇魔物；芙莉莲专注光盘；露娜渴望一起共食。毒素 ≥2.4 会触发全员看「蘑菇小人跳舞」搞笑幻觉！吃完获得「饱食便当 Buff」加成下一次迷宫远征属性，形成越吃越强、越强吃越好的正向循环。</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

const ChevronRightIcon = () => <span style={{ fontWeight: 900, marginLeft: 4 }}>›</span>;
