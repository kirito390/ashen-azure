import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Axe, Flame, Utensils, BookOpen, Coins, Home, Pause, HelpCircle, Volume2, VolumeX, X, Play,
  RefreshCw, Swords, ChevronRight, Trophy,
} from 'lucide-react';
import './ht.css';
import {
  HT_HEROES, HT_HERO_MAP, HT_HERO_IDS, HT_BOSSES, HT_BOSS_MAP, HT_BOSS_IDS, HT_FOODS, HT_MATERIALS,
  HUNT_INTRO_SCRIPT, BOSS_INTRO_SCRIPTS, BOSS_CLEAR_SCRIPTS, WEAPON_MAX_LV, weaponUpgradeCost,
  loadHuntSave, saveHuntData, isBossUnlocked, totalWinsOfThree, MAP_POS,
  type HTHeroId, type HTBossId, type HTFoodId, type HTSave, type HTStoryLine,
} from './htData';
import {
  createHuntMatch, stepHt, emptyHTInput, computeHuntRewards, debugForceMove, type HTMatchState, type HTInput,
} from './htEngine';
import { renderHunt } from './htRender';
import { HuntAudio } from './htAudio';
import { assetUrl } from '../game/config';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';

type ViewKind = 'home' | 'battle';
type HomeTab = 'hunt' | 'forge' | 'camp' | 'codex';

interface StoryModal {
  title: string;
  lines: HTStoryLine[];
  idx: number;
  onDone?: () => void;
}

interface ResultData {
  win: boolean;
  reason: string;
  rank: string;
  mats: Record<string, number>;
  bonusMats: Record<string, number>;
  gold: number;
  stats: HTMatchState['stats'];
  elapsed: number;
  faints: number;
  bossId: HTBossId;
  elder: boolean;
}

const fmtTime = (sec: number) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

export const HuntGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [view, setView] = useState<ViewKind>('home');
  const [homeTab, setHomeTab] = useState<HomeTab>('hunt');
  const [selFood, setSelFood] = useState<HTFoodId>('meat');
  const [elder, setElder] = useState(false);
  const [save, setSave] = useState<HTSave>(() => loadHuntSave());
  const [helpOpen, setHelpOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [story, setStory] = useState<StoryModal | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const [touchOn, setTouchOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [forgeMsg, setForgeMsg] = useState('');
  const [, setHudTick] = useState(0);
  const [codexSel, setCodexSel] = useState<HTBossId>('hydra');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audio = useMemo(() => new HuntAudio(), []);
  const audioRef = useRef<HuntAudio>(audio);
  const matchRef = useRef<HTMatchState | null>(null);
  const viewRef = useRef<ViewKind>('home');
  const manualRef = useRef(false);
  const lastRecordedRef = useRef<HTMatchState | null>(null);
  const resultTimerRef = useRef<number | null>(null);
  const saveRef = useRef<HTSave>(save);
  const storyRef = useRef<StoryModal | null>(null);
  const resultRef = useRef<ResultData | null>(null);
  const flagsRef = useRef({ help: false, pause: false, story: false, result: false });
  const keysRef = useRef<Set<string>>(new Set());
  const tapKeysRef = useRef<Set<string>>(new Set());
  const mouseDownRef = useRef(false);
  const touchDirRef = useRef({ left: false, right: false, up: false, down: false });
  const virtualPulseRef = useRef({ lp: 0, hp: 0, skill: 0, dodge: 0, guard: 0, ult: 0, divine: 0 });
  const touchHpHeldRef = useRef(false);

  saveRef.current = save;
  viewRef.current = view;
  storyRef.current = story;
  resultRef.current = result;
  flagsRef.current = { help: helpOpen, pause: pauseOpen, story: !!story, result: !!result };

  const forceHud = useCallback(() => setHudTick((t) => t + 1), []);
  const ensureAudio = useCallback(() => {
    audio.unlock();
    if (!audio.muted) audio.startBgm(viewRef.current === 'home' ? 'menu' : 'hunt');
  }, [audio]);

  useEffect(() => {
    audio.muted = muted;
  }, [audio, muted]);

  useEffect(() => {
    audio.startBgm('menu');
    return () => {
      audio.dispose();
      if (resultTimerRef.current !== null) window.clearTimeout(resultTimerRef.current);
    };
  }, [audio]);

  const openStory = useCallback((title: string, lines: HTStoryLine[], onDone?: () => void) => {
    if (!lines || !lines.length) { if (onDone) onDone(); return; }
    const st: StoryModal = { title, lines, idx: 0, onDone };
    storyRef.current = st;
    setStory(st);
    keysRef.current.clear();
    tapKeysRef.current.clear();
  }, []);

  const closeStoryFinish = useCallback(() => {
    const cur = storyRef.current;
    if (!cur) return;
    storyRef.current = null;
    setStory(null);
    const cb = cur.onDone;
    if (cb) cb();
    forceHud();
  }, [forceHud]);

  const nextStoryLine = useCallback(() => {
    const cur = storyRef.current;
    if (!cur) return;
    audio.click();
    if (cur.idx >= cur.lines.length - 1) closeStoryFinish();
    else {
      const next = { ...cur, idx: cur.idx + 1 };
      storyRef.current = next;
      setStory(next);
    }
  }, [audio, closeStoryFinish]);

  const switchHero = useCallback((idx: number) => {
    const m = matchRef.current;
    if (!m || m.phase !== 'fight') return;
    const h = m.heroes[idx];
    if (!h || (h.state !== 'normal' && h.state !== 'roll')) return;
    if (m.heroIdx !== idx) {
      m.heroIdx = idx;
      h.invulnT = Math.max(h.invulnT, 0.3);
      m.logs.unshift(`切换主控：${h.def.name}`);
      audio.playEvent('click');
      forceHud();
    }
  }, [audio, forceHud]);

  const cycleHero = useCallback(() => {
    const m = matchRef.current;
    if (!m) return;
    for (let off = 1; off <= 3; off++) {
      const idx = (m.heroIdx + off) % 3;
      const h = m.heroes[idx];
      if (h.state === 'normal' || h.state === 'roll') { switchHero(idx); return; }
    }
  }, [switchHero]);

  const startMatchCore = useCallback((bossId: HTBossId, foodId: HTFoodId, isElder: boolean, chargeFood: boolean) => {
    const sv = saveRef.current;
    const foodDef = HT_FOODS.find((f) => f.id === foodId) || HT_FOODS[3];
    let actualFood = foodId;
    if (chargeFood && foodDef.cost > sv.gold) actualFood = 'none';
    if (chargeFood) {
      const f2 = HT_FOODS.find((f) => f.id === actualFood) || HT_FOODS[3];
      const next = { ...sv, gold: Math.max(0, sv.gold - f2.cost) };
      saveRef.current = next;
      setSave(next);
      saveHuntData(next);
    }
    const m = createHuntMatch({
      bossId, foodId: actualFood, elder: isElder,
      heroWeaponLv: { ...saveRef.current.weaponLv },
      seed: ((Date.now() % 1000000) ^ Math.floor(Math.random() * 99991)) >>> 0,
    });
    matchRef.current = m;
    lastRecordedRef.current = null;
    manualRef.current = false;
    if (resultTimerRef.current !== null) { window.clearTimeout(resultTimerRef.current); resultTimerRef.current = null; }
    setResult(null); resultRef.current = null;
    setPauseOpen(false); setHelpOpen(false);
    setStory(null); storyRef.current = null;
    keysRef.current.clear(); tapKeysRef.current.clear();
    viewRef.current = 'battle';
    setView('battle');
    audio.unlock();
    audio.stopBgm();
    if (!audio.muted) audio.startBgm('hunt');
    forceHud();
    return m;
  }, [audio, forceHud]);

  const launchBossFromUI = useCallback((bossId: HTBossId) => {
    ensureAudio();
    audio.click();
    const sv = saveRef.current;
    if (!isBossUnlocked(bossId, sv)) return;
    startMatchCore(bossId, selFood, elder, true);
    const lines = BOSS_INTRO_SCRIPTS[bossId];
    if (lines && lines.length) openStory(`狩猎委托 · ${HT_BOSS_MAP[bossId].name}`, lines);
  }, [audio, elder, ensureAudio, openStory, selFood, startMatchCore]);

  const returnHome = useCallback(() => {
    if (resultTimerRef.current !== null) { window.clearTimeout(resultTimerRef.current); resultTimerRef.current = null; }
    matchRef.current = null;
    setResult(null); resultRef.current = null;
    setPauseOpen(false); setHelpOpen(false);
    storyRef.current = null; setStory(null);
    viewRef.current = 'home';
    setView('home');
    manualRef.current = false;
    audio.stopBgm();
    if (!audio.muted) audio.startBgm('menu');
    forceHud();
  }, [audio, forceHud]);

  const recordMatchEnd = useCallback((m: HTMatchState, immediateModal = false) => {
    if (lastRecordedRef.current === m) return;
    lastRecordedRef.current = m;
    const rew = computeHuntRewards(m);
    const prev = saveRef.current;
    const mats = { ...prev.mats };
    for (const [k, v] of Object.entries(rew.mats)) mats[k] = (mats[k] || 0) + v;
    const win = m.phase === 'win';
    const next: HTSave = {
      ...prev,
      mats,
      gold: prev.gold + rew.gold,
      hunts: prev.hunts + 1,
      unisonCount: prev.unisonCount + m.stats.unisons,
      breakCount: prev.breakCount + m.stats.partsBroken,
      cleared: { ...prev.cleared, [m.bossId]: (prev.cleared[m.bossId] || 0) + (win ? 1 : 0) },
      elderCleared: { ...prev.elderCleared, [m.bossId]: (prev.elderCleared[m.bossId] || 0) + (win && m.elder ? 1 : 0) },
      bestTime: {
        ...prev.bestTime,
        [m.bossId]: win ? (prev.bestTime[m.bossId] === null ? m.elapsed : Math.min(prev.bestTime[m.bossId]!, m.elapsed)) : prev.bestTime[m.bossId],
      },
      endingSeen: prev.endingSeen || (win && m.bossId === 'nodus'),
    };
    saveRef.current = next;
    setSave(next);
    saveHuntData(next);
    const rd: ResultData = {
      win, reason: m.failReason, rank: rew.rank, mats: rew.mats, bonusMats: rew.bonusMats, gold: rew.gold,
      stats: { ...m.stats }, elapsed: m.elapsed, faints: m.faints, bossId: m.bossId, elder: m.elder,
    };
    const showModal = () => {
      resultRef.current = rd;
      setResult(rd);
      forceHud();
    };
    if (resultTimerRef.current !== null) { window.clearTimeout(resultTimerRef.current); resultTimerRef.current = null; }
    if (immediateModal || manualRef.current) showModal();
    else resultTimerRef.current = window.setTimeout(showModal, 1350);
  }, [forceHud]);

  const handleEvents = useCallback((evs: { type: string; text?: string }[]) => {
    for (const e of evs) {
      if (e.type === 'ultCutin' || e.type === 'divineCutin') { /* handled in tick */ }
      audio.playEvent(e.type);
    }
  }, [audio]);

  // 主循环
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let hudCounter = 0;
    const tick = (now: number) => {
      const dtReal = Math.min(0.1, (now - last) / 1000);
      last = now;
      const m = matchRef.current;
      if (viewRef.current === 'battle' && m) {
        const fl = flagsRef.current;
        const paused = fl.help || fl.pause || fl.story || fl.result;
        if (!manualRef.current && !paused) {
          acc += dtReal;
          let steps = 0;
          while (acc >= 1 / 60 && steps < 5) {
            const mNow = matchRef.current;
            if (!mNow) break;
            const pIn = buildPlayerInput();
            stepHt(mNow, pIn, 1 / 60);
            if (!mNow.cutin) {
              for (const k of Object.keys(virtualPulseRef.current) as (keyof typeof virtualPulseRef.current)[]) {
                if (virtualPulseRef.current[k] > 0) virtualPulseRef.current[k] -= 1;
              }
            }
            acc -= 1 / 60;
            steps += 1;
          }
          if (steps === 5) acc = 0;
          if (m.events.length) handleEvents(m.events.splice(0));
          if (m.phase !== 'fight') recordMatchEnd(m);
        } else {
          acc = 0;
        }
        const cvs = canvasRef.current;
        if (cvs) {
          const ctx = cvs.getContext('2d');
          if (ctx) renderHunt(ctx, m, cvs.width, cvs.height);
        }
        hudCounter += 1;
        if (hudCounter % 3 === 0 || m.cutin || m.banner) forceHud();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function buildPlayerInput(): HTInput {
    const inp = emptyHTInput();
    const m = matchRef.current;
    if (!m) return inp;
    const ks = keysRef.current;
    const tk = tapKeysRef.current;
    const td = touchDirRef.current;
    const vp = virtualPulseRef.current;

    inp.left = ks.has('KeyA') || ks.has('ArrowLeft') || td.left || tk.has('KeyA') || tk.has('ArrowLeft');
    inp.right = ks.has('KeyD') || ks.has('ArrowRight') || td.right || tk.has('KeyD') || tk.has('ArrowRight');
    inp.up = ks.has('KeyW') || ks.has('ArrowUp') || td.up || tk.has('KeyW') || tk.has('ArrowUp');
    inp.down = ks.has('KeyS') || ks.has('ArrowDown') || td.down || tk.has('KeyS') || tk.has('ArrowDown');

    inp.lp = ks.has('KeyJ') || tk.has('KeyJ') || vp.lp > 0 || mouseDownRef.current;
    inp.hp = ks.has('KeyK') || tk.has('KeyK') || vp.hp > 0 || touchHpHeldRef.current;
    inp.skill = ks.has('KeyL') || tk.has('KeyL') || vp.skill > 0;
    inp.dodge = ks.has('Space') || tk.has('Space') || ks.has('ShiftLeft') || vp.dodge > 0;
    inp.guard = ks.has('KeyI') || tk.has('KeyI') || vp.guard > 0;
    inp.ult = ks.has('KeyR') || tk.has('KeyR') || vp.ult > 0;
    inp.divine = ks.has('KeyF') || tk.has('KeyF') || vp.divine > 0;
    inp.rescue = ks.has('KeyE') || tk.has('KeyE');
    return inp;
  }

  // 键盘监听
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Escape') {
        e.preventDefault();
        if (helpOpen) { setHelpOpen(false); return; }
        if (storyRef.current) { closeStoryFinish(); return; }
        if (resultRef.current) { returnHome(); return; }
        if (pauseOpen) { setPauseOpen(false); return; }
        if (viewRef.current === 'battle') { setPauseOpen(true); audio.click(); return; }
        onClose();
        return;
      }
      if (storyRef.current) {
        if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); nextStoryLine(); }
        return;
      }
      if (viewRef.current !== 'battle') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (helpOpen || pauseOpen || resultRef.current) return;

      if (!e.repeat) {
        if (e.code === 'KeyQ') { e.preventDefault(); cycleHero(); return; }
        if (e.code === 'Digit1') { switchHero(0); return; }
        if (e.code === 'Digit2') { switchHero(1); return; }
        if (e.code === 'Digit3') { switchHero(2); return; }
        tapKeysRef.current.add(e.code);
        ensureAudio();
      }
      keysRef.current.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => { keysRef.current.delete(e.code); };
    const onBlur = () => { keysRef.current.clear(); tapKeysRef.current.clear(); mouseDownRef.current = false; touchHpHeldRef.current = false; touchDirRef.current = { left: false, right: false, up: false, down: false }; };
    window.addEventListener('keydown', onDown, true);
    window.addEventListener('keyup', onUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      window.removeEventListener('keyup', onUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [audio, closeStoryFinish, cycleHero, ensureAudio, helpOpen, nextStoryLine, onClose, pauseOpen, returnHome, switchHero]);

  // 调试接口
  useEffect(() => {
    const api = {
      getState: () => {
        const m = matchRef.current;
        const st = storyRef.current;
        const storyWho = st ? (st.lines[st.idx]?.customName || SPEAKER_META[st.lines[st.idx]?.speaker]?.name || HT_HERO_MAP[st.lines[st.idx]?.speaker as HTHeroId]?.name || '旁白') : '';
        return {
          view: viewRef.current, homeTab, manual: manualRef.current,
          storyOpen: !!storyRef.current, storyIdx: st ? st.idx : -1, storyTotal: st ? st.lines.length : 0, storyWho,
          resultOpen: !!resultRef.current, helpOpen, pauseOpen,
          save: JSON.parse(JSON.stringify(saveRef.current)) as HTSave,
          match: m ? {
            phase: m.phase, failReason: m.failReason, bossId: m.bossId, elder: m.elder, foodId: m.foodId,
            timeLeft: m.timeLeft, elapsed: m.elapsed, faints: m.faints, heroIdx: m.heroIdx,
            energy: m.energy, divineGauge: m.divineGauge, slowmoT: m.slowmoT, autoPilot: m.autoPilot,
            lootMats: { ...m.lootMats }, pickups: m.pickups.length, pickupList: m.pickups.map((pk) => ({ x: pk.x, y: pk.y, kind: pk.kind })),
            cutin: m.cutin ? { kind: m.cutin.kind, name: m.cutin.name } : null,
            banner: m.banner ? m.banner.text : null,
            boss: {
              id: m.boss.id, name: m.boss.def.name, x: m.boss.x, y: m.boss.y, hp: m.boss.hp, maxHp: m.boss.maxHp,
              phase2: m.boss.phase2, state: m.boss.state, stagger: m.boss.stagger, moveName: m.boss.move ? m.boss.move.name : null,
              parts: m.boss.parts.map((p) => ({ id: p.def.id, name: p.def.name, hp: p.hp, maxHp: p.maxHp, broken: p.broken })),
            },
            heroes: m.heroes.map((h) => ({ id: h.id, name: h.def.name, x: h.x, y: h.y, hp: h.hp, maxHp: h.maxHp, shield: h.shield, state: h.state, divineT: h.divineT, skillCd: h.skillCd, atkCd: h.atkCd, charging: h.charging, chargeT: h.chargeT })),
            telegraphs: m.telegraphs.map((t) => ({ kind: t.kind, x: t.x, y: t.y, r: t.r, t: t.t, windup: t.windup, label: t.label })),
            stats: { ...m.stats },
          } : null,
        };
      },
      manualMode: (on = true) => { manualRef.current = on; forceHud(); },
      resumeAuto: () => { manualRef.current = false; },
      setAutoPilot: (on: boolean) => { const m = matchRef.current; if (m) m.autoPilot = on; forceHud(); },
      step: (frames: number, partial?: Partial<HTInput>) => {
        const m = matchRef.current;
        if (!m) return null;
        manualRef.current = true;
        const n = Math.max(1, Math.min(60000, Math.floor(frames)));
        for (let i = 0; i < n; i++) {
          const inp = partial ? { ...buildPlayerInput(), ...partial } : buildPlayerInput();
          stepHt(m, inp, 1 / 60);
          tapKeysRef.current.clear();
          if (!m.cutin) {
            for (const k of Object.keys(virtualPulseRef.current) as (keyof typeof virtualPulseRef.current)[]) {
              if (virtualPulseRef.current[k] > 0) virtualPulseRef.current[k] -= 1;
            }
          }
          m.events.length = 0; // debug 步进不触发音效轰炸，状态全部可读
          if (m.phase !== 'fight') { recordMatchEnd(m, true); break; }
        }
        if (m.phase !== 'fight') recordMatchEnd(m, true);
        forceHud();
        return { phase: m.phase, bossHp: m.boss.hp, elapsed: m.elapsed, faints: m.faints, stats: { ...m.stats } };
      },
      startHunt: (bossId: HTBossId = 'hydra', foodId: HTFoodId = 'meat', isElder = false) => {
        startMatchCore(bossId, foodId, isElder, false);
      },
      skipStory: () => { if (storyRef.current) closeStoryFinish(); },
      teleport: (x: number, y: number) => {
        const m = matchRef.current; if (!m) return;
        m.heroes[m.heroIdx].x = x; m.heroes[m.heroIdx].y = y;
        forceHud();
      },
      moveBoss: (x: number, y: number) => {
        const m = matchRef.current; if (!m) return;
        m.boss.x = x; m.boss.y = y;
        const h = m.heroes[m.heroIdx];
        m.boss.angle = Math.atan2(h.y - y, h.x - x);
        forceHud();
      },
      switchHero: (idx: number) => switchHero(idx),
      setGauges: (v: { energy?: number; divineGauge?: number; bossHpRatio?: number; heroHp?: number; bossStagger?: number }) => {
        const m = matchRef.current; if (!m) return;
        if (v.energy !== undefined) m.energy = Math.max(0, Math.min(100, v.energy));
        if (v.divineGauge !== undefined) m.divineGauge = Math.max(0, Math.min(100, v.divineGauge));
        if (v.bossHpRatio !== undefined) {
          m.boss.hp = Math.max(1, Math.min(m.boss.maxHp, Math.round(m.boss.maxHp * v.bossHpRatio)));
          if (v.bossHpRatio <= 0.58) m.boss.phase2 = true;
        }
        if (v.heroHp !== undefined) { const h = m.heroes[m.heroIdx]; h.hp = Math.max(1, Math.min(h.maxHp, v.heroHp)); h.invulnT = 0; }
        if (v.bossStagger !== undefined) m.boss.stagger = Math.max(0, Math.min(100, v.bossStagger));
        forceHud();
      },
      setBossIdle: (sec = 5) => {
        const m = matchRef.current; if (!m) return;
        m.telegraphs = []; m.hazards = [];
        m.boss.state = 'stun'; m.boss.stateT = 0; m.boss.stateDur = sec; m.boss.move = null; m.boss.dashT = 0;
        for (const h of m.heroes) { h.atkCd = 0; h.invulnT = 0; h.charging = false; h.chargeT = 0; h.burst = null; h.guarding = false; h.guardHold = 0; h.parryT = 0; h.prevIn = emptyHTInput(); }
        virtualPulseRef.current = { lp: 0, hp: 0, skill: 0, dodge: 0, guard: 0, ult: 0, divine: 0 };
      },
      setTeamIdle: (sec = 20) => { const m = matchRef.current; if (m) m.debugIdleTeamT = sec; },
      stepKeyboard: (frames: number) => {
        const m = matchRef.current;
        if (!m) return null;
        manualRef.current = true;
        const n = Math.max(1, Math.min(60000, Math.floor(frames)));
        for (let i = 0; i < n; i++) {
          stepHt(m, buildPlayerInput(), 1 / 60);
          tapKeysRef.current.clear(); // 首帧吃到瞬时点按后清空，长按由 keysRef 持续供给
          if (!m.cutin) {
            for (const k of Object.keys(virtualPulseRef.current) as (keyof typeof virtualPulseRef.current)[]) {
              if (virtualPulseRef.current[k] > 0) virtualPulseRef.current[k] -= 1;
            }
          }
          m.events.length = 0;
          if (m.phase !== 'fight') { recordMatchEnd(m, true); break; }
        }
        forceHud();
        return { phase: m.phase, bossHp: m.boss.hp };
      },
      addTestCircle: (windupSec = 0.4, damage = 200) => {
        const m = matchRef.current; if (!m) return;
        const h = m.heroes[m.heroIdx];
        m.telegraphs.push({
          id: m.nextId++, batchId: m.nextBatch++, kind: 'circle', x: h.x, y: h.y, angle: 0,
          r: 170, rIn: 0, len: 0, w: 0, halfAngle: 0, windup: windupSec, t: 0,
          anchorBoss: false, followOrigin: false, followAngle: false, damage, color: '#ef4444', label: '试炼轰击',
          moveId: 'testCircle', lingering: 0, parryInterrupt: true, dashDist: 0,
        });
      },
      forceMove: (moveId: string) => {
        const m = matchRef.current; if (!m) return;
        debugForceMove(m, moveId);
        forceHud();
      },
      grantMats: (mats: Record<string, number>, gold = 0) => {
        const next = JSON.parse(JSON.stringify(saveRef.current)) as HTSave;
        for (const [k, v] of Object.entries(mats)) next.mats[k] = (next.mats[k] || 0) + v;
        next.gold += gold;
        saveRef.current = next; setSave(next); saveHuntData(next);
      },
      closeHunt: () => onClose(),
    };
    (window as unknown as { __huntDebug?: typeof api }).__huntDebug = api;
    return () => { delete (window as unknown as { __huntDebug?: unknown }).__huntDebug; };
  });

  // 铁匠铺升级
  const upgradeWeapon = useCallback((hid: HTHeroId) => {
    const sv = saveRef.current;
    const lv = sv.weaponLv[hid];
    if (lv >= WEAPON_MAX_LV) return;
    const c = weaponUpgradeCost(lv);
    const okMat = Object.entries(c.mats).every(([k, v]) => (sv.mats[k] || 0) >= v);
    if (!okMat || sv.gold < c.gold) { setForgeMsg('素材或金币不足——去讨伐对应巨兽收集吧！'); audio.playEvent('hurt'); return; }
    const mats = { ...sv.mats };
    for (const [k, v] of Object.entries(c.mats)) mats[k] -= v;
    const next: HTSave = { ...sv, gold: sv.gold - c.gold, mats, weaponLv: { ...sv.weaponLv, [hid]: lv + 1 } };
    saveRef.current = next; setSave(next); saveHuntData(next);
    setForgeMsg(`锻造成功！${HT_HERO_MAP[hid].weaponName} 升至 Lv.${lv + 1}，全队基础攻击倍率 +11%！`);
    audio.playEvent('parry');
    audio.playEvent('partBreak');
  }, [audio]);

  const buyMat = useCallback((name: string, price: number) => {
    const sv = saveRef.current;
    if (sv.gold < price) { setForgeMsg('金币不足，去狩猎赚取报酬吧！'); return; }
    const next: HTSave = { ...sv, gold: sv.gold - price, mats: { ...sv.mats, [name]: (sv.mats[name] || 0) + 1 } };
    saveRef.current = next; setSave(next); saveHuntData(next);
    setForgeMsg(`购入 1 份「${name}」！`);
    audio.playEvent('pickup');
  }, [audio]);

  const touchDirDown = (d: 'left' | 'right' | 'up' | 'down') => { ensureAudio(); touchDirRef.current[d] = true; };
  const touchDirUp = (d: 'left' | 'right' | 'up' | 'down') => { touchDirRef.current[d] = false; };
  const pulseBtn = (k: keyof typeof virtualPulseRef.current) => { ensureAudio(); virtualPulseRef.current[k] = 2; };

  const hudMatch0 = matchRef.current;
  const activeMoveInfo = hudMatch0 && hudMatch0.boss.move && hudMatch0.boss.state === 'windup' ? { name: hudMatch0.boss.move.name, sub: hudMatch0.boss.move.sub, color: hudMatch0.boss.move.color } : null;

  const hudMatch = matchRef.current;
  const pActive = hudMatch ? hudMatch.heroes[hudMatch.heroIdx] : null;

  const renderStoryModal = () => {
    const st = story;
    if (!st) return null;
    const line = st.lines[st.idx] || st.lines[0];
    const meta = SPEAKER_META[line.speaker];
    const who = line.customName || meta?.name || HT_HERO_MAP[line.speaker as HTHeroId]?.name || '旁白';
    const av = speakerImg(line.speaker) || HT_HERO_MAP[line.speaker as HTHeroId]?.face || assetUrl('art/ht_key.jpg');
    return (
      <div className="ht-mask" data-testid="ht-story-modal" onClick={() => nextStoryLine()}>
        <div className="ht-modal" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span className="ht-chip gold">{st.title}</span>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>对话 {st.idx + 1} / {st.lines.length}</span>
          </div>
          <div className="ht-story-row">
            <img className="ht-story-ava" src={av} alt={who} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div data-testid="ht-story-who" style={{ fontSize: 17, fontWeight: 900, color: meta?.color || '#fbbf24', marginBottom: 8 }}>{who}</div>
              <div data-testid="ht-story-text" style={{ fontSize: 15, lineHeight: 1.85, color: '#e2e8f0', minHeight: 76 }}>{line.text}</div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 20, flexWrap: 'wrap' }}>
            <button className="ht-btn sm" onClick={() => closeStoryFinish()} data-testid="ht-story-skip">跳过剧情 ▶▶</button>
            <button className="ht-btn gold" onClick={() => nextStoryLine()} data-testid="ht-story-next">{st.idx >= st.lines.length - 1 ? '进入狩猎 ▶' : '下一句'} <ChevronRight size={15} /></button>
          </div>
        </div>
      </div>
    );
  };

  const renderHome = () => (
    <div className="ht-body" data-testid="ht-home-scroll">
      <div className="ht-container">
        <div className="ht-hero-banner" style={{ backgroundImage: `url(${assetUrl('art/ht_key.jpg')})` }}>
          <div className="ht-hero-content">
            <div className="ht-eyebrow">NODUSFALL INSPIRED · CO-OP GODHUNT ACTION RPG</div>
            <h1 className="ht-hero-title">源初织者 · 神格狩猎</h1>
            <p className="ht-hero-desc">
              神权陨落之夜，天穹浮现巨大的源初星环。三名织者猎人——黑衣剑士桐人、灰之魔女伊蕾娜、千年精灵芙莉莲——结下共斗契约：
              走位躲避巨兽前摇红圈、精准弹反与极限闪避、斩角断翼破坏部位、失衡倒地处决、<b style={{ color: '#fde047' }}>夺取神格变身巨兽形态</b>反打本体！
              讨伐所得素材回营地锻造升级武器，吃饱猫饭再出发！
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              <span className="ht-chip gold"><Trophy size={12} /> 累计狩猎 {save.hunts} 场 · 讨伐成功 {(save.cleared.hydra || 0) + (save.cleared.titan || 0) + (save.cleared.dragon || 0) + (save.cleared.nodus || 0)} 次</span>
              <span className="ht-chip cyan">部位破坏 {save.breakCount} 次 · 合体奥义 {save.unisonCount} 次</span>
              {save.endingSeen && <span className="ht-chip gold">👑 已获称号：神格织者</span>}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="ht-btn gold" onClick={() => { ensureAudio(); audio.click(); openStory('序章 · 源初之结与织者誓约', HUNT_INTRO_SCRIPT, () => { const nx = { ...saveRef.current, introSeen: true }; saveRef.current = nx; setSave(nx); saveHuntData(nx); }); }} data-testid="ht-intro-story-btn">
                <Play size={14} /> 观看开场剧情 · 源初之结
              </button>
              <button className="ht-btn cyan" onClick={() => { setHomeTab('hunt'); document.querySelector('.ht-body')?.scrollTo({ top: 260, behavior: 'smooth' }); }}>前往狩猎委托</button>
              <button className="ht-btn" onClick={() => setHomeTab('forge')}><Axe size={14} /> 铁匠铺强化武器</button>
            </div>
          </div>
        </div>

        <div className="ht-tabs" role="tablist">
          <button className={`ht-tab ${homeTab === 'hunt' ? 'active' : ''}`} onClick={() => { audio.click(); setHomeTab('hunt'); }} data-testid="ht-tab-hunt"><Swords size={15} /> 巨兽讨伐</button>
          <button className={`ht-tab ${homeTab === 'forge' ? 'active' : ''}`} onClick={() => { audio.click(); setHomeTab('forge'); }} data-testid="ht-tab-forge"><Axe size={15} /> 铁匠铺锻造</button>
          <button className={`ht-tab ${homeTab === 'camp' ? 'active' : ''}`} onClick={() => { audio.click(); setHomeTab('camp'); }} data-testid="ht-tab-camp"><Utensils size={15} /> 猫饭营地</button>
          <button className={`ht-tab ${homeTab === 'codex' ? 'active' : ''}`} onClick={() => { audio.click(); setHomeTab('codex'); }} data-testid="ht-tab-codex"><BookOpen size={15} /> 巨兽图鉴与攻略</button>
        </div>

        {homeTab === 'hunt' && (
          <>
            <div className="ht-elder-bar">
              <div>
                <div style={{ fontWeight: 900, color: '#fdba74', fontSize: 14 }}>当前战前猫饭：{HT_FOODS.find((f) => f.id === selFood)?.icon} {HT_FOODS.find((f) => f.id === selFood)?.name}</div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 3 }}>{HT_FOODS.find((f) => f.id === selFood)?.desc}（佣金 {HT_FOODS.find((f) => f.id === selFood)?.cost} 金币，金币不足时自动免费出征）</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <button className="ht-btn sm" onClick={() => { setHomeTab('camp'); audio.click(); }}>更换猫饭</button>
                <button className={`ht-btn sm ${elder ? 'red' : ''}`} onClick={() => { setElder(!elder); audio.click(); }} data-testid="ht-elder-toggle">
                  <Flame size={13} /> 历战·神怒模式：{elder ? '开启' : '关闭'}
                </button>
              </div>
            </div>
            <div className="ht-boss-grid">
              {HT_BOSSES.map((b) => {
                const unlocked = isBossUnlocked(b.id, save);
                const weakHero = HT_HERO_MAP[b.weakHero];
                return (
                  <div key={b.id} className={`ht-boss-card ${unlocked ? '' : 'locked'}`} data-testid={`ht-boss-card-${b.id}`} style={{ borderColor: `${b.color}66` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: b.color, fontSize: 12, fontWeight: 900 }}>危险度 {'★'.repeat(b.dangerStars)}</span>
                      <span className="ht-chip">已讨伐 {save.cleared[b.id] || 0}</span>
                    </div>
                    <div className="ht-boss-art-box" style={{ background: `radial-gradient(circle, ${b.color}30 0%, rgba(0,0,0,0) 70%)` }}>
                      <img src={assetUrl(b.img)} alt={b.name} />
                    </div>
                    <div className="ht-boss-name">{b.name}</div>
                    <div className="ht-boss-title">{b.title} · {b.mapName}</div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.6 }}>
                      弱点猎人：<b style={{ color: weakHero.color }}>{weakHero.name}（+15%）</b><br />
                      推荐讨伐时长 1–2 分钟 · 猫车上限 3 次
                    </div>
                    <div className="ht-part-row">
                      {b.parts.map((p) => <span key={p.id} className="ht-part-pill" title={p.effectDesc}>✂ {p.name}</span>)}
                    </div>
                    {unlocked ? (
                      <>
                        <div style={{ fontSize: '11.5px', color: '#94a3b8', marginBottom: 10 }}>
                          最佳纪录：{save.bestTime[b.id] !== null ? `${save.bestTime[b.id]!.toFixed(1)} 秒` : '尚未讨伐'}
                        </div>
                        <button className="ht-btn gold" style={{ marginTop: 'auto' }} onClick={() => launchBossFromUI(b.id)} data-testid={`ht-start-boss-${b.id}`}>
                          <Axe size={15} /> 出发讨伐{elder ? '（历战）' : ''}
                        </button>
                      </>
                    ) : (
                      <div style={{ marginTop: 'auto' }}>
                        <div style={{ fontSize: 12, color: '#fbbf24', marginBottom: 8 }} data-testid="ht-nodus-lock-text">
                          🔒 最终首领封印：讨伐前三头巨兽累计满 2 次后解禁（当前 {totalWinsOfThree(save)} / 2）
                        </div>
                        <button className="ht-btn" disabled style={{ width: '100%' }} data-testid={`ht-start-boss-${b.id}`}>封印未解除</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {homeTab === 'forge' && (
          <>
            {forgeMsg && <div className="ht-elder-bar" style={{ borderColor: '#34d399', color: '#86efac' }} data-testid="ht-forge-msg">{forgeMsg}</div>}
            <div className="ht-forge-grid">
              {HT_HEROES.map((h) => {
                const lv = save.weaponLv[h.id];
                const maxed = lv >= WEAPON_MAX_LV;
                const cost = maxed ? null : weaponUpgradeCost(lv);
                const okAll = cost ? (save.gold >= cost.gold && Object.entries(cost.mats).every(([k, v]) => (save.mats[k] || 0) >= v)) : false;
                return (
                  <div key={h.id} className="ht-panel-card" data-testid={`ht-weapon-card-${h.id}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <img src={assetUrl(h.face)} alt={h.name} style={{ width: 54, height: 54, borderRadius: '50%', border: `2px solid ${h.color}`, objectFit: 'cover' }} />
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 900 }}>{h.name} · {h.weaponName}</div>
                        <div style={{ fontSize: 12, color: h.color }}>{h.role}</div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: 13, fontWeight: 800 }}>
                      <span>强化等级 Lv.{lv} / {WEAPON_MAX_LV}</span>
                      <span style={{ color: '#fde047' }} data-testid={`ht-weapon-lv-${h.id}`}>攻击倍率 +{Math.round((lv - 1) * 11)}%</span>
                    </div>
                    <div className="ht-lv-bar"><div className="ht-lv-fill" style={{ width: `${(lv / WEAPON_MAX_LV) * 100}%` }} /></div>
                    {maxed ? (
                      <div style={{ color: '#fde047', fontWeight: 900, padding: '10px 0' }}>✦ 已满级觉醒星纹，刀光与魔弹附带星环金辉！</div>
                    ) : (
                      <>
                        <div style={{ fontSize: 12.5, color: '#cbd5e1', marginBottom: 8 }}>下级提升：攻击倍率 +{Math.round(lv * 11)}%（+11%）· 处决与奥义伤害同步提升</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                          <span className={`ht-cost-chip ${save.gold >= cost!.gold ? 'ok' : 'lack'}`}>🪙 金币 {cost!.gold}（有 {save.gold}）</span>
                          {Object.entries(cost!.mats).map(([k, v]) => (
                            <span key={k} className={`ht-cost-chip ${(save.mats[k] || 0) >= v ? 'ok' : 'lack'}`}>{k} ×{v}（有 {save.mats[k] || 0}）</span>
                          ))}
                        </div>
                        <button className={`ht-btn ${okAll ? 'gold' : ''}`} style={{ width: '100%' }} disabled={!okAll} onClick={() => upgradeWeapon(h.id)} data-testid={`ht-upgrade-btn-${h.id}`}>
                          <Axe size={15} /> 强化锻造至 Lv.{lv + 1}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="ht-panel-card" style={{ marginTop: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 900, marginBottom: 6 }}>🎒 素材仓库与公会补给店</div>
              <div style={{ fontSize: 12.5, color: '#94a3b8' }}>野外发光光球自动磁吸拾取；部位破坏直接掉落珍稀素材；狩猎成功另有任务报酬（失败也保留一半拾取素材）。</div>
              <div className="ht-mat-bag" data-testid="ht-mat-bag">
                {HT_MATERIALS.map((m) => (
                  <span key={m.id} className="ht-chip" style={{ borderColor: `${m.color}55`, color: m.color }}>{m.name} × {save.mats[m.id] || 0}</span>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                <button className="ht-btn sm" onClick={() => buyMat('源初星髓', 60)}>🪙 60 购买「源初星髓」</button>
                <button className="ht-btn sm" onClick={() => buyMat('苍渊逆鳞', 120)}>🪙 120 购买「苍渊逆鳞」</button>
                <button className="ht-btn sm" onClick={() => buyMat('熔炉神铁', 140)}>🪙 140 购买「熔炉神铁」</button>
              </div>
            </div>
          </>
        )}

        {homeTab === 'camp' && (
          <div className="ht-camp-grid">
            <div className="ht-panel-card">
              <img className="ht-camp-img" src={assetUrl('art/ht_camp.jpg')} alt="猫饭与锻造营地" />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 14 }}>
                <img src={assetUrl('art/face_maple.jpg')} alt="梅普露" style={{ width: 48, height: 48, borderRadius: '50%', border: '2px solid #c084fc', objectFit: 'cover' }} />
                <div style={{ fontSize: 13, lineHeight: 1.65, color: '#e2e8f0' }}>
                  <b style={{ color: '#c084fc' }}>公会接待员 · 梅普露：</b>「打巨兽之前一定要好好吃饭！要是害怕被秒，就多吃点加血的、带上芙莉莲姐姐的护盾——实在不行全点防御力嘛！」
                </div>
              </div>
            </div>
            <div className="ht-panel-card">
              <div style={{ fontSize: 16, fontWeight: 900, marginBottom: 12 }}>🍳 誓约猫饭食堂（点击选择你的默认出征料理）</div>
              {HT_FOODS.map((f) => (
                <div key={f.id} className={`ht-food-card ${selFood === f.id ? 'selected' : ''}`} onClick={() => { setSelFood(f.id); audio.click(); }} data-testid={`ht-food-pick-${f.id}`}>
                  <div style={{ fontSize: 32 }}>{f.icon}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, color: f.color }}>
                      <span>{f.name}</span>
                      <span style={{ color: '#fde68a', fontSize: 12 }}>{f.cost > 0 ? `🪙 ${f.cost}` : '免费'}</span>
                    </div>
                    <div style={{ fontSize: 12.5, color: '#cbd5e1', marginTop: 4, lineHeight: 1.6 }}>{f.desc}</div>
                  </div>
                </div>
              ))}
              <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 8 }}>当前已选：<b style={{ color: '#fde047' }}>{HT_FOODS.find((x) => x.id === selFood)?.name}</b>（将在你点击「出发讨伐」时自动上桌）</div>
            </div>
          </div>
        )}

        {homeTab === 'codex' && (
          <>
            <div className="ht-panel-card" style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#fde047', marginBottom: 8 }}>📜 织者战斗手册（核心机制一览）</div>
              <div style={{ fontSize: 13, lineHeight: 1.85, color: '#cbd5e1' }}>
                · <b>预警颜色与形状</b>：地面上闪烁的红橙色区域即巨兽攻击范围——外圈显示完整范围，<b>内部亮芯随倒计时逐渐填满</b>，填满即爆炸。扇形与直线前摇前 62% 会缓慢转向追踪你，后 38% 锁定方向——横向走位或翻滚闪避！<br />
                · <b>Just-Parry 精准弹反（I 键）</b>：被近战或物理冲击命中前 0.25 秒内按下 `I`，触发金色弹反：0 伤害、团队能量 +14、巨兽失衡值 +20，<b>还能直接打断正在蓄力的招式使其硬直 2.2 秒</b>！<br />
                · <b>极限闪避（Space 键）</b>：翻滚自带无敌帧，在敌人爆炸/挥击命中瞬间翻滚穿过即触发「极限闪避」，进入 0.38 倍子弹时间并强化自身输出！<br />
                · <b>部位破坏</b>：巨兽身上悬浮两条部位血条。集中重蓄力 `K` 或技能打爆部位，即可永久削弱对应招式（如<b>雷龙破翼后不再高空轰炸</b>）并掉落大量素材与神格核心！<br />
                · <b>神格夺取（F 键）</b>：拾取金色「神格核心」或部位破坏积攒神格槽至 100%，按 `F` 化身巨兽神格形态 14 秒，普通技与蓄力全部替换为巨额伤害的巨兽神技！<br />
                · <b>救援与猫车</b>：队友重伤倒地后有 14 秒救援时间，<b>靠近其 130 像素内即自动读条扶起</b>（按 E 加速）。超时未救或全队同时倒地则触发「猫车」，<b>猫车满 3 次任务失败</b>！按 `Q` 或数字 `1/2/3` 随时切换操控三名队友。
              </div>
            </div>
            <div className="ht-codex-grid">
              {HT_BOSSES.map((b) => (
                <div key={b.id} className="ht-panel-card" onClick={() => setCodexSel(b.id)} style={{ cursor: 'pointer', borderColor: codexSel === b.id ? b.color : undefined }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                    <img src={assetUrl(b.img)} alt={b.name} style={{ width: 64, height: 64, objectFit: 'contain' }} />
                    <div>
                      <div style={{ fontWeight: 900, fontSize: 15 }}>{b.name}</div>
                      <div style={{ fontSize: 11, color: b.color }}>{b.myth}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.7 }}>{b.lore}</div>
                  <div style={{ marginTop: 8 }}>
                    {b.moves.map((m) => (
                      <div key={m.id} className="ht-move-item">
                        <b>{m.stage2Only ? '【神怒】' : ''}{m.name}</b>（前摇 {m.windup}s）<br />
                        <span style={{ color: '#94a3b8' }}>{m.sub}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 11.5, color: '#fde047' }}>
                    神格凭依形态：{b.godskillName} —— {b.godskillDesc}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderBattle = () => {
    const m = hudMatch;
    if (!m || !pActive) return null;
    const b = m.boss;
    const food = m.food;
    const heroSkillName = pActive.divineT > 0 ? '神格奥义·本相' : pActive.def.skillName;
    return (
      <div className="ht-battle-wrap" data-testid="ht-battle-wrap">
        <div className="ht-canvas-box" data-testid="ht-canvas-box">
          <canvas
            id="hunt-canvas"
            ref={canvasRef}
            width={MAP_POS.w}
            height={MAP_POS.h}
            data-testid="hunt-canvas"
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              m.mouseWorld = { x: ((e.clientX - r.left) / r.width) * MAP_POS.w, y: ((e.clientY - r.top) / r.height) * MAP_POS.h };
              m.mouseAimFreshT = 0;
            }}
            onMouseDown={(e) => {
              ensureAudio();
              if (e.button === 0) mouseDownRef.current = true;
              if (e.button === 2) pulseBtn('dodge');
            }}
            onMouseUp={(e) => { if (e.button === 0) mouseDownRef.current = false; }}
            onContextMenu={(e) => e.preventDefault()}
          />
          {/* 顶部巨兽血条 */}
          <div className="ht-boss-hud" data-testid="ht-boss-hud">
            <div className="ht-boss-hud-head">
              <span>{m.elder ? '🔥 历战 · ' : ''}{b.def.name}{b.phase2 ? <span style={{ color: '#f87171' }}>（神怒）</span> : ''}</span>
              <span className="ht-boss-hp-num" data-testid="ht-boss-hp-text">{b.hp} / {b.maxHp}</span>
              <span style={{ color: m.timeLeft < 30 ? '#f87171' : '#fde68a' }} data-testid="ht-timer-text">⏱ {fmtTime(m.timeLeft)}</span>
            </div>
            <div className="ht-boss-hp-track"><div className={`ht-boss-hp-fill ${b.phase2 ? 'p2' : ''}`} style={{ width: `${(b.hp / b.maxHp) * 100}%` }} /></div>
            <div className="ht-boss-parts-hud">
              {b.parts.map((p) => (
                <span key={p.def.id} className={`ht-part-hud-chip ${p.broken ? 'broken' : ''}`} data-testid={`ht-part-chip-${p.def.id}`} data-broken={p.broken ? '1' : '0'}>
                  {p.broken ? '✔' : '✂'} {p.def.name.slice(0, 5)} {p.broken ? '已破' : `${Math.max(0, Math.ceil((p.hp / p.maxHp) * 100))}%`}
                </span>
              ))}
              <span className="ht-part-hud-chip" style={{ color: m.faints > 0 ? '#fb923c' : '#fde68a' }} data-testid="ht-faint-chip">🐱 猫车 {m.faints} / {m.maxFaints}</span>
            </div>
          </div>

          {activeMoveInfo && (
            <div className="ht-windup-banner" data-testid="ht-windup-banner" style={{ borderColor: activeMoveInfo.color }}>
              ⚠ {activeMoveInfo.name} · {activeMoveInfo.sub}
            </div>
          )}

          {m.slowmoT > 0 && <div className="ht-slowmo-pill" data-testid="ht-slowmo-pill">⚡ 极限闪避 · 子弹时间</div>}

          {m.banner && (
            <div className="ht-banner-center" data-testid="ht-banner">
              <div className="ht-banner-title" style={{ color: m.banner.color }}>{m.banner.text}</div>
              <div className="ht-banner-sub">{m.banner.sub}</div>
            </div>
          )}

          {/* 小队头像栏 */}
          <div className="ht-party-list" data-testid="ht-party-list">
            {m.heroes.map((h) => {
              const stTxt = h.state === 'downed' ? `重伤 ${h.downT.toFixed(0)}s` : h.state === 'out' ? `猫车归队 ${Math.ceil(h.outT)}s` : h.idx === m.heroIdx ? '操控中' : 'AI 队友';
              return (
                <div key={h.id} className={`ht-hero-card ${h.idx === m.heroIdx ? 'active' : ''}`} onClick={() => switchHero(h.idx)} data-testid={`ht-hero-card-${h.id}`} data-state={h.state}>
                  <div className="ht-hero-card-top">
                    <img src={assetUrl(h.def.face)} alt={h.def.name} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 900 }}>
                        <span>{h.def.name}</span>
                        <span style={{ color: h.state === 'downed' ? '#f87171' : h.idx === m.heroIdx ? '#fde047' : '#94a3b8', fontSize: 10 }}>{stTxt}</span>
                      </div>
                    </div>
                  </div>
                  <div className="ht-mini-hp">
                    <div style={{ height: '100%', width: `${(h.hp / h.maxHp) * 100}%`, background: h.hp / h.maxHp < 0.3 ? '#ef4444' : '#22c55e' }} />
                    {h.shield > 0 && <div className="ht-mini-shield" style={{ width: `${Math.min(100, (h.shield / h.maxHp) * 100)}%` }} />}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="ht-battle-log">
            {m.logs.slice(0, 4).map((l, i) => <div key={`${i}-${l.slice(0, 8)}`} style={{ opacity: 1 - i * 0.2 }}>{l}</div>)}
          </div>
        </div>

        {/* 下方能量与技能栏 */}
        <div className="ht-dock" data-testid="ht-dock">
          <div className="ht-bars-row">
            <div className="ht-gauge">
              <div className="ht-gauge-label"><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 6 }}>✦ 星环共鸣（R 合体大招）</span><span style={{ flexShrink: 0 }}>{Math.floor(m.energy)}/100</span></div>
              <div className="ht-gauge-track"><div className="ht-gauge-fill-e" style={{ width: `${m.energy}%` }} /></div>
            </div>
            <div className="ht-gauge">
              <div className="ht-gauge-label"><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: 6 }}>👑 神格槽（F 神格变身）</span><span style={{ flexShrink: 0 }}>{Math.floor(m.divineGauge)}/100</span></div>
              <div className="ht-gauge-track"><div className="ht-gauge-fill-d" style={{ width: `${m.divineGauge}%` }} /></div>
            </div>
          </div>
          <div className="ht-skills-row">
            <div className="ht-skill-group">
              <button className="ht-skill-btn" onClick={() => pulseBtn('lp')} data-testid="ht-dock-lp"><b>J 轻攻</b><span>{pActive.def.weaponName.slice(0, 4)}</span></button>
              <button className="ht-skill-btn" onClick={() => pulseBtn('hp')} data-testid="ht-dock-hp"><b>K {m.boss.state === 'stagger' && !m.boss.execUsed ? '处决！' : '蓄力'}</b><span>{pActive.def.heavyName}</span></button>
              <button className="ht-skill-btn" onClick={() => pulseBtn('skill')} data-testid="ht-dock-skill"><b>L {pActive.skillCd > 0 ? `${pActive.skillCd.toFixed(1)}s` : '技能'}</b><span>{heroSkillName}</span></button>
              <button className="ht-skill-btn" onClick={() => pulseBtn('dodge')} data-testid="ht-dock-dodge"><b>Space 翻滚</b><span>无敌帧/极限闪避</span></button>
              <button className="ht-skill-btn" onClick={() => pulseBtn('guard')} data-testid="ht-dock-guard"><b>I 弹反</b><span>精准弹反/按住防御</span></button>
              <button className={`ht-skill-btn divine-ready ${m.divineGauge >= 100 ? 'ult-ready' : ''}`} onClick={() => pulseBtn('divine')} disabled={m.divineGauge < 100} data-testid="ht-divine-btn">
                <b style={{ color: m.divineGauge >= 100 ? '#fde047' : undefined }}>F 神格变身</b><span>{pActive.divineT > 0 ? `凭依中 ${pActive.divineT.toFixed(0)}s` : '夺取巨兽神技'}</span>
              </button>
              <button className={`ht-skill-btn ${m.energy >= 100 ? 'ult-ready' : ''}`} onClick={() => pulseBtn('ult')} disabled={m.energy < 100} data-testid="ht-ult-btn">
                <b>⚡ R 星环织阵</b><span>{m.energy >= 100 ? '合体奥义 点击释放' : '三人合体大招'}</span>
              </button>
            </div>
            <div className="ht-dock-extras" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className={`ht-btn sm ${m.autoPilot ? 'cyan' : ''}`} onClick={() => { m.autoPilot = !m.autoPilot; forceHud(); }} data-testid="ht-autopilot-btn">{m.autoPilot ? '🤖 托管中（点击接管）' : '🤖 自动狩猎托管'}</button>
              <button className="ht-btn sm" onClick={() => { cycleHero(); }} data-testid="ht-switch-btn"><RefreshCw size={13} /> 换人 Q</button>
            </div>
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center' }}>
            当前料理：{food.icon} {food.name} · 操控：<b style={{ color: pActive.def.color }}>{pActive.def.name}</b>（Q / 1·2·3 换人） · 鼠标左键连射瞄准 · 靠近倒地队友自动救援 · Esc 菜单
          </div>
        </div>

        {/* 虚拟触屏面板 */}
        <div className={`ht-touch-panel ${touchOn ? 'show' : ''}`} data-testid="ht-touch-panel">
          <div className="ht-tpad-dirs">
            <div />
            <button className="ht-tdir" data-testid="ht-dir-up" onPointerDown={() => touchDirDown('up')} onPointerUp={() => touchDirUp('up')} onPointerLeave={() => touchDirUp('up')} onPointerCancel={() => touchDirUp('up')}>↑</button>
            <div />
            <button className="ht-tdir" data-testid="ht-dir-left" onPointerDown={() => touchDirDown('left')} onPointerUp={() => touchDirUp('left')} onPointerLeave={() => touchDirUp('left')} onPointerCancel={() => touchDirUp('left')}>←</button>
            <button className="ht-tdir" data-testid="ht-dir-down" onPointerDown={() => touchDirDown('down')} onPointerUp={() => touchDirUp('down')} onPointerLeave={() => touchDirUp('down')} onPointerCancel={() => touchDirUp('down')}>↓</button>
            <button className="ht-tdir" data-testid="ht-dir-right" onPointerDown={() => touchDirDown('right')} onPointerUp={() => touchDirUp('right')} onPointerLeave={() => touchDirUp('right')} onPointerCancel={() => touchDirUp('right')}>→</button>
          </div>
          <div className="ht-tpad-mid">
            <div className="ht-tmid-row">
              <button className="ht-tmini" onClick={() => pulseBtn('ult')} data-testid="ht-touch-ult" style={{ opacity: m.energy >= 100 ? 1 : 0.5 }}>⚡大招</button>
              <button className="ht-tmini" onClick={() => pulseBtn('divine')} data-testid="ht-touch-divine" style={{ opacity: m.divineGauge >= 100 ? 1 : 0.5 }}>👑神格</button>
              <button className="ht-tmini" onClick={() => cycleHero()} data-testid="ht-touch-swap">🔄换人</button>
            </div>
            <div style={{ fontSize: 10, color: '#94a3b8' }}>点按出招 · 长按蓄力</div>
          </div>
          <div className="ht-tpad-acts">
            <button className="ht-tact" style={{ background: '#0284c7' }} data-testid="ht-btn-lp" onPointerDown={() => pulseBtn('lp')}>轻 J</button>
            <button
              className="ht-tact" style={{ background: '#ea580c' }} data-testid="ht-btn-hp"
              onPointerDown={() => { touchHpHeldRef.current = true; pulseBtn('hp'); }}
              onPointerUp={() => { touchHpHeldRef.current = false; }}
              onPointerLeave={() => { touchHpHeldRef.current = false; }}
              onPointerCancel={() => { touchHpHeldRef.current = false; }}
            >重 K</button>
            <button className="ht-tact" style={{ background: '#7c3aed' }} data-testid="ht-btn-skill" onPointerDown={() => pulseBtn('skill')}>技 L</button>
            <button className="ht-tact" style={{ background: '#059669' }} data-testid="ht-btn-dodge" onPointerDown={() => pulseBtn('dodge')}>闪避</button>
            <button className="ht-tact" style={{ background: '#d97706' }} data-testid="ht-btn-guard" onPointerDown={() => pulseBtn('guard')}>弹反</button>
            <button className="ht-tact" style={{ background: '#475569' }} onClick={() => setPauseOpen(true)} data-testid="ht-touch-menu">菜单</button>
          </div>
        </div>
      </div>
    );
  };

  const renderResultModal = () => {
    const r = result;
    if (!r) return null;
    const b = HT_BOSS_MAP[r.bossId];
    const canReviewStory = r.win && (BOSS_CLEAR_SCRIPTS[r.bossId]?.length || 0) > 0;
    return (
      <div className="ht-mask" data-testid="ht-result-modal">
        <div className="ht-modal">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div className="ht-eyebrow" style={{ color: r.win ? '#fde047' : '#f87171' }}>{r.win ? 'QUEST CLEAR · 神格夺取成功' : 'QUEST FAILED · 狩猎委托失败'}</div>
              <div style={{ fontSize: 25, fontWeight: 900, color: r.win ? '#fde047' : '#f87171' }} data-testid="ht-result-title">{r.win ? `讨伐完成 · ${b.name}` : '任务失败 · 猫车整备'}</div>
              <div style={{ fontSize: 12.5, color: '#94a3b8', marginTop: 4 }}>{r.win ? `${b.defeatLine}（${r.elder ? '历战·神怒难度' : '标准难度'}）` : r.reason}</div>
            </div>
            <div className="ht-result-rank" data-testid="ht-result-rank">{r.rank}</div>
          </div>

          <div className="ht-result-stats" data-testid="ht-result-stats">
            <div className="ht-stat-box"><b>{r.elapsed.toFixed(1)}s</b><span>狩猎用时</span></div>
            <div className="ht-stat-box"><b>{r.faints} / 3</b><span>猫车次数</span></div>
            <div className="ht-stat-box"><b>{r.stats.partsBroken}</b><span>部位破坏</span></div>
            <div className="ht-stat-box"><b>{r.stats.executions}</b><span>失衡处决</span></div>
            <div className="ht-stat-box"><b>{r.stats.parries}</b><span>精准弹反</span></div>
            <div className="ht-stat-box"><b>{r.stats.perfectDodges}</b><span>极限闪避</span></div>
            <div className="ht-stat-box"><b>{r.stats.divines}</b><span>神格变身</span></div>
            <div className="ht-stat-box"><b>{r.stats.maxCombo}</b><span>最高连击</span></div>
          </div>

          <div style={{ background: 'rgba(15, 23, 42, 0.8)', borderRadius: 12, padding: '12px 14px', border: '1px solid rgba(251,191,36,0.25)' }}>
            <div style={{ fontSize: 13.5, fontWeight: 900, color: '#fde047', marginBottom: 8 }}>🎁 狩猎收获（已自动存入公会仓库与钱包）</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }} data-testid="ht-result-mats">
              <span className="ht-chip gold">🪙 金币 +{r.gold}</span>
              {Object.keys(r.mats).length === 0 && <span style={{ fontSize: 12, color: '#94a3b8' }}>本次未拾取到额外素材</span>}
              {Object.entries(r.mats).map(([k, v]) => <span key={k} className="ht-chip">{k} ×{v}</span>)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18, flexWrap: 'wrap' }}>
            {canReviewStory && (
              <button className="ht-btn cyan" onClick={() => { setResult(null); resultRef.current = null; openStory(`战后回声 · ${b.name}`, BOSS_CLEAR_SCRIPTS[r.bossId], () => { resultRef.current = r; setResult(r); }); }} data-testid="ht-result-story">战后剧情回顾</button>
            )}
            {!r.win && <button className="ht-btn gold" onClick={() => startMatchCore(r.bossId, selFood, r.elder, false)} data-testid="ht-retry-hunt"><RefreshCw size={14} /> 立即重试本场</button>}
            <button className="ht-btn sm" onClick={() => startMatchCore(r.bossId, selFood, r.elder, false)} data-testid="ht-hunt-again">再来一局同委托</button>
            <button className={`ht-btn ${r.win ? 'gold' : ''}`} onClick={() => { const targetTab = r.win ? 'forge' : 'camp'; returnHome(); setHomeTab(targetTab); }} data-testid="ht-result-home">{r.win ? '回公会整备 · 去锻造升级' : '回公会吃猫饭调整'}</button>
          </div>
        </div>
      </div>
    );
  };

  const node = (
    <div className="ht-root" data-testid="hunt-root" data-view={view}>
      <div className="ht-topbar">
        <div className="ht-brand">
          <div className="ht-brand-icon"><Axe size={19} /></div>
          <div>
            <div className="ht-brand-title">源初织者 · 神格狩猎</div>
            <div className="ht-brand-sub">GODWEAVE HUNTERS · 米哈游《源初之结 NODUSFALL》×《怪物猎人》× 双魔女与刀剑神域同人共斗</div>
          </div>
        </div>
        <div className="ht-top-actions">
          <span className="ht-chip gold" data-testid="ht-gold-chip"><Coins size={13} /> {save.gold}</span>
          {view === 'home' ? (
            <>
              <span className="ht-chip">最高单武器 Lv.{Math.max(save.weaponLv.kirito, save.weaponLv.elaina, save.weaponLv.frieren)}</span>
              <button className="ht-btn sm" onClick={() => { setHelpOpen(true); audio.click(); }} data-testid="ht-help-btn"><HelpCircle size={14} /> 操作说明</button>
            </>
          ) : (
            <>
              <button className="ht-btn sm" onClick={() => { setTouchOn(!touchOn); }} data-testid="ht-touch-toggle">{touchOn ? '🎮 虚拟键 开' : '🎮 虚拟键 关'}</button>
              <button className="ht-btn sm" onClick={() => { setHelpOpen(true); audio.click(); }} data-testid="ht-help-btn-battle"><HelpCircle size={14} /> 帮助</button>
              <button className="ht-btn sm gold" onClick={() => setPauseOpen(true)} data-testid="ht-pause-btn"><Pause size={14} /> 菜单</button>
            </>
          )}
          <button className="ht-btn sm" onClick={() => setMuted(!muted)} title="音效开关" data-testid="ht-mute-btn">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
          <button className="ht-btn sm" onClick={() => { if (view === 'home') onClose(); else returnHome(); }} title={view === 'home' ? '返回主界面' : '返回狩猎公会'} data-testid="ht-top-back">
            {view === 'home' ? <X size={17} /> : <Home size={16} />}
          </button>
        </div>
      </div>

      {view === 'home' ? renderHome() : renderBattle()}

      {/* 超杀与神格 Cut-in */}
      {view === 'battle' && hudMatch?.cutin && (
        <div className={`ht-cutin-layer ${hudMatch.cutin.kind === 'divine' ? 'divine' : ''}`} data-testid="ht-cutin" data-kind={hudMatch.cutin.kind}>
          <div className="ht-cutin-art"><img src={assetUrl(hudMatch.cutin.art)} alt={hudMatch.cutin.name} /></div>
          <div className="ht-cutin-info">
            <span className="ht-cutin-tag">{hudMatch.cutin.kind === 'ult' ? 'UNISON · 三人合体奥义' : 'DIVINE · 夺取神格凭依'}</span>
            <div className="ht-cutin-title" data-testid="ht-cutin-title">{hudMatch.cutin.name}</div>
            <div className="ht-cutin-quote">「{hudMatch.cutin.quote}」</div>
            <div className="ht-cutin-party">
              {HT_HEROES.map((h) => <img key={h.id} src={assetUrl(h.face)} alt={h.name} />)}
            </div>
          </div>
          <button className="ht-btn sm ht-cutin-skip" onClick={() => { const m = matchRef.current; if (m && m.cutin) { m.cutin.t = m.cutin.dur + 0.01; } forceHud(); }} data-testid="ht-cutin-skip">跳过演出 ▶</button>
        </div>
      )}

      {renderStoryModal()}
      {renderResultModal()}

      {/* 帮助弹窗 */}
      {helpOpen && (
        <div className="ht-mask" data-testid="ht-help-modal" onClick={() => setHelpOpen(false)}>
          <div className="ht-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, color: '#fde047', fontSize: 20 }}>织者狩猎操作手册</h3>
              <button className="ht-btn sm" onClick={() => setHelpOpen(false)} data-testid="ht-help-close"><X size={14} /> 关闭</button>
            </div>
            <table className="ht-key-table">
              <tbody>
                <tr><td>W A S D / 方向键</td><td>走位移动（鼠标移动控制主控猎人攻击瞄准方向）</td></tr>
                <tr><td>J（或按住鼠标左键）</td><td>轻攻击连击：桐人近战剑斩 / 伊蕾娜三向风刃 / 芙莉莲高速 Zoltraak</td></tr>
                <tr><td>K（按住蓄力，松开释放）</td><td>重蓄力攻击（部位破坏主力）；巨兽失衡倒地且靠近时按 K = 处决爆发</td></tr>
                <tr><td>L</td><td>角色专属技能：星爆气流斩（桐人）/ 星屑风龙卷（伊蕾娜）/ 蜂巢圣盾结界（芙莉莲）</td></tr>
                <tr><td>Space 或 Shift</td><td>翻滚闪避（带无敌帧；穿弹瞬间触发「极限闪避」子弹时间）</td></tr>
                <tr><td>I</td><td>精准弹反（按下瞬间 0.25 秒窗口）；按住为普通格挡减伤 70%</td></tr>
                <tr><td>F</td><td>神格槽满 100 时「夺取神格变身」：变身为当前巨兽神格形态 14 秒</td></tr>
                <tr><td>R</td><td>星环共鸣能量满 100 时释放三人合体奥义「星环织阵 · 三相神陨」</td></tr>
                <tr><td>Q / 数字键 1·2·3</td><td>切换当前操控的小队成员（桐人 / 伊蕾娜 / 芙莉莲，其余成员由 AI 共斗操控）</td></tr>
                <tr><td>E</td><td>靠近倒地队友时自动救援，按住 E 加速读条</td></tr>
                <tr><td>Esc</td><td>打开暂停菜单 / 关闭当前弹窗 / 在公会主页关闭本特别篇</td></tr>
              </tbody>
            </table>
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
              <button className="ht-btn gold" onClick={() => setHelpOpen(false)} data-testid="ht-help-ok">明白了，出发狩猎！</button>
            </div>
          </div>
        </div>
      )}

      {/* 暂停菜单 */}
      {pauseOpen && (
        <div className="ht-mask" data-testid="ht-pause-modal">
          <div className="ht-modal" style={{ maxWidth: 480, textAlign: 'center' }}>
            <h3 style={{ color: '#fde047', marginTop: 0 }}>狩猎暂停 · 战术菜单</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
              <button className="ht-btn gold" onClick={() => setPauseOpen(false)} data-testid="ht-pause-resume"><Play size={15} /> 继续狩猎</button>
              {hudMatch && <button className="ht-btn cyan" onClick={() => startMatchCore(hudMatch.bossId, selFood, hudMatch.elder, false)} data-testid="ht-pause-retry"><RefreshCw size={15} /> 重新开始本次委托</button>}
              <button className="ht-btn" onClick={() => { setPauseOpen(false); returnHome(); }} data-testid="ht-quit-battle"><Home size={15} /> 放弃委托回公会</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(node, document.body);
};

export default HuntGame;
