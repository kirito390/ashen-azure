import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Volume2, VolumeX, HelpCircle, Sparkles, Swords, Shield, Zap, BookOpen, Trophy,
  ChevronRight, Lock, Check, RotateCcw, Layers, Flame, SkipForward, Info, Wand2, ScrollText, Star,
} from 'lucide-react';
import { assetUrl } from '../game/config';
import { speakerImg, SPEAKER_META, Glyph } from '../components/GameIcons';
import { ELEMENTS } from '../game/elements';
import type { ElementId } from '../game/elements';
import {
  CHARACTERS, TACTIC_CARDS, OPPONENTS, STARTER_IDS, DICE_META,
} from './cardData';
import {
  createMatch, useSkill, playCard, switchActive, toggleDie, rerollDice, tuneDice, requestEndTurn,
  canUseSkill, isCardPlayable, validTargetsFor, estimateSkillDamage, getSwitchCost, aiStep,
  getSide, validTargetsFor as validTargets,
} from './cardEngine';
import type { MatchState, SideKey } from './cardEngine';
import { CardAudio } from './cardAudio';
import './card.css';

const LS_UNLOCKED = 'grimoire_cards_unlocked_v1';
const LS_CLEARED = 'grimoire_cards_cleared_v1';
const LS_WINS = 'grimoire_cards_wins_v1';
const LS_TEAM = 'grimoire_cards_team_v1';

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function saveJson(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore quota */ }
}

function getRankTitle(wins: number): string {
  if (wins >= 5) return '星月牌圣';
  if (wins >= 3) return '黄金秘藏大师';
  if (wins >= 1) return '星尘旅人牌手';
  return '见习旅人牌手';
}

interface LiveFx { id: number; type: string; side?: SideKey; charIdx?: number; text: string; sub?: string; color: string; bornAt: number }

export const CardGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const audioRef = useRef<CardAudio | null>(null);
  if (!audioRef.current) audioRef.current = new CardAudio();
  const audio = audioRef.current;

  const [muted, setMuted] = useState(false);
  const [cutinEnabled, setCutinEnabled] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);

  const [unlocked, setUnlocked] = useState<string[]>(() => {
    const saved = loadJson<string[]>(LS_UNLOCKED, STARTER_IDS);
    return Array.from(new Set([...STARTER_IDS, ...saved.filter((id) => !!CHARACTERS[id])]));
  });
  const unlockedRef = useRef(unlocked);
  unlockedRef.current = unlocked;

  const [cleared, setCleared] = useState<string[]>(() => loadJson<string[]>(LS_CLEARED, []));
  const clearedRef = useRef(cleared);
  clearedRef.current = cleared;
  const [wins, setWins] = useState<number>(() => loadJson<number>(LS_WINS, 0));
  const [team, setTeam] = useState<string[]>(() => {
    const saved = loadJson<string[]>(LS_TEAM, ['elaina', 'frieren', 'zy']);
    const valid = saved.filter((id) => STARTER_IDS.includes(id) || loadJson<string[]>(LS_UNLOCKED, []).includes(id));
    const base = valid.length === 3 ? valid : ['elaina', 'frieren', 'zy'];
    return base;
  });
  const teamRef = useRef(team);
  teamRef.current = team;

  const [selOpp, setSelOpp] = useState(0);
  const [screen, setScreen] = useState<'lobby' | 'match'>('lobby');
  const [snap, setSnap] = useState<MatchState | null>(null);
  const stateRef = useRef<MatchState | null>(null);
  const [selectedHand, setSelectedHand] = useState<number | null>(null);
  const [hoverCostIndices, setHoverCostIndices] = useState<number[]>([]);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);

  const [intro, setIntro] = useState<{ lines: { speaker: string; text: string }[]; idx: number; opponentIndex: number; mode: 'start' } | null>(null);
  const [cutin, setCutin] = useState<{ charId: string; name: string; quote: string; color: string; art: string; nonce: number; sideLabel: string } | null>(null);
  const cutinRef = useRef(cutin);
  cutinRef.current = cutin;

  const [reactionBanner, setReactionBanner] = useState<{ name: string; color: string; bonusText: string; key: number } | null>(null);
  const [liveFx, setLiveFx] = useState<LiveFx[]>([]);
  const [resultInfo, setResultInfo] = useState<{ winner: SideKey; rewardIds: string[]; lines: { speaker: string; text: string }[] } | null>(null);
  const [flipped, setFlipped] = useState<boolean[]>([false, false]);

  const timersRef = useRef<number[]>([]);
  const aiTimerRef = useRef<number | null>(null);
  const seenFxRef = useRef<Set<number>>(new Set());
  const processedWinnerForRef = useRef<MatchState | null>(null);
  const lastBurstNonceRef = useRef(0);
  const lastReactNonceRef = useRef(0);
  const lastToastNonceRef = useRef(0);
  const [toastMsg, setToastMsg] = useState<{ text: string; color: string; nonce: number } | null>(null);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((x) => x !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (aiTimerRef.current !== null) { window.clearTimeout(aiTimerRef.current); aiTimerRef.current = null; }
  }, []);

  const commit = useCallback((next: MatchState) => {
    stateRef.current = next;
    setSnap(next);
    // Extract fresh FX events
    const fresh = next.fx.filter((e) => !seenFxRef.current.has(e.id));
    if (fresh.length > 0) {
      const now = performance.now();
      for (const e of fresh) seenFxRef.current.add(e.id);
      setLiveFx((prev) => [...prev, ...fresh.map((e) => ({ ...e, bornAt: now }))].slice(-32));
    }
  }, []);

  // Prune expired floating numbers periodically
  useEffect(() => {
    const t = window.setInterval(() => {
      const now = performance.now();
      setLiveFx((prev) => (prev.length ? prev.filter((x) => now - x.bornAt < (x.type === 'ko' ? 2350 : 1520)) : prev));
    }, 300);
    return () => window.clearInterval(t);
  }, []);

  // Unmount cleanup
  useEffect(() => {
    return () => { clearAllTimers(); };
  }, [clearAllTimers]);

  // AI turn scheduling (pauses while cutin is showing)
  useEffect(() => {
    if (screen !== 'match' || !snap || snap.winner || snap.turn !== 'ai' || cutin) return;
    const delay = speed === 2 ? 300 : 660;
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const cur = stateRef.current;
      if (!cur || cur.winner || cur.turn !== 'ai') return;
      const draft = structuredClone(cur);
      const label = aiStep(draft, 'ai');
      void label;
      // Sound cues from newest fx
      const newestFx = draft.fx.slice(-6);
      if (draft.lastBurst && draft.lastBurst.nonce > lastBurstNonceRef.current) {
        // handled by burst effect
      } else if (newestFx.some((f) => f.type === 'react')) audio.react(newestFx.length);
      else if (newestFx.some((f) => f.type === 'ko')) audio.ko();
      else if (newestFx.some((f) => f.type === 'damage')) audio.hit();
      else if (newestFx.some((f) => f.type === 'heal')) audio.heal();
      else if (newestFx.some((f) => f.type === 'shield')) audio.shield();
      else audio.card();
      commit(draft);
    }, delay);
    return () => { if (aiTimerRef.current !== null) { window.clearTimeout(aiTimerRef.current); aiTimerRef.current = null; } };
  }, [snap, screen, cutin, speed, commit, audio]);

  // Cutin trigger
  useEffect(() => {
    if (!snap?.lastBurst) return;
    if (snap.lastBurst.nonce === lastBurstNonceRef.current) return;
    lastBurstNonceRef.current = snap.lastBurst.nonce;
    if (!cutinEnabled) return;
    const b = snap.lastBurst;
    setCutin({ charId: b.charId, name: b.name, quote: b.quote, color: b.color, art: b.art, nonce: b.nonce, sideLabel: b.side === 'player' ? '我方 · ' : '对方 · ' });
    audio.burst();
    later(() => setCutin(null), 2350);
  }, [snap?.lastBurst, cutinEnabled, audio, later]);

  // Reaction banner trigger
  useEffect(() => {
    if (!snap?.lastReaction) return;
    if (snap.lastReaction.nonce === lastReactNonceRef.current) return;
    lastReactNonceRef.current = snap.lastReaction.nonce;
    const r = snap.lastReaction;
    setReactionBanner({ name: r.name, color: r.color, bonusText: r.bonusText, key: r.nonce });
    later(() => setReactionBanner((cur) => (cur && cur.key === r.nonce ? null : cur)), 1950);
  }, [snap?.lastReaction, later]);

  // Toast trigger
  useEffect(() => {
    if (!snap?.toast) return;
    if (snap.toast.nonce === lastToastNonceRef.current) return;
    lastToastNonceRef.current = snap.toast.nonce;
    setToastMsg(snap.toast);
    later(() => setToastMsg((cur) => (cur && cur.nonce === snap.toast!.nonce ? null : cur)), 2300);
  }, [snap?.toast, later]);

  // Match end -> result & pack rewards (unlock persistence is synchronous & idempotent; modal open is delayed & match-guarded)
  useEffect(() => {
    if (screen !== 'match' || !snap || !snap.winner) return;
    if (processedWinnerForRef.current === snap) return;
    processedWinnerForRef.current = snap;
    const cur = snap;
    const opp = OPPONENTS[cur.opponentIndex];
    if (cur.winner === 'player') {
      audio.victory();
      const wasCleared = clearedRef.current.includes(opp.id);
      const newIds = opp.unlockIds.filter((id) => !unlockedRef.current.includes(id));
      const showIds = newIds.length > 0 ? newIds : (!wasCleared ? [...opp.unlockIds] : []);
      const nextUnlocked = Array.from(new Set([...unlockedRef.current, ...opp.unlockIds]));
      unlockedRef.current = nextUnlocked;
      setUnlocked(nextUnlocked);
      saveJson(LS_UNLOCKED, nextUnlocked);
      const nxCleared = wasCleared ? clearedRef.current : [...clearedRef.current, opp.id];
      clearedRef.current = nxCleared;
      setCleared(nxCleared);
      saveJson(LS_CLEARED, nxCleared);
      setWins((prev) => {
        const nx = prev + 1; saveJson(LS_WINS, nx); return nx;
      });
      setFlipped([false, false]);
      later(() => {
        if (stateRef.current !== cur || stateRef.current.winner !== 'player') return;
        setResultInfo({ winner: 'player', rewardIds: showIds, lines: opp.winLines });
      }, 650);
    } else {
      audio.defeat();
      later(() => {
        if (stateRef.current !== cur || stateRef.current.winner !== 'ai') return;
        setResultInfo({ winner: 'ai', rewardIds: [], lines: opp.loseLines });
      }, 650);
    }
  }, [snap, screen, later, audio]);

  // Lobby selection helpers
  const startIntroFor = useCallback((oppIdx: number) => {
    audio.unlock();
    audio.flip();
    setSelOpp(oppIdx);
    setIntro({ lines: OPPONENTS[oppIdx].introLines, idx: 0, opponentIndex: oppIdx, mode: 'start' });
  }, [audio]);

  const beginMatch = useCallback((oppIdx: number, seed?: number, customTeam?: string[]) => {
    clearAllTimers();
    audio.unlock();
    audio.dice();
    const chosenTeam = (customTeam && customTeam.length === 3 ? customTeam : teamRef.current).slice(0, 3);
    const m = createMatch(oppIdx, chosenTeam, seed ?? undefined);
    processedWinnerForRef.current = null;
    seenFxRef.current = new Set(m.fx.map((f) => f.id));
    lastBurstNonceRef.current = 0;
    lastReactNonceRef.current = 0;
    lastToastNonceRef.current = m.toast ? m.toast.nonce : 0;
    setIntro(null);
    setCutin(null);
    setResultInfo(null);
    setSelectedHand(null);
    setReactionBanner(null);
    setLiveFx([]);
    setLogOpen(false);
    setSelOpp(oppIdx);
    setScreen('match');
    commit(m);
  }, [clearAllTimers, audio, commit]);

  const backToLobby = useCallback(() => {
    clearAllTimers();
    setIntro(null);
    setCutin(null);
    setResultInfo(null);
    setSelectedHand(null);
    setRulesOpen(false);
    setReactionBanner(null);
    setLiveFx([]);
    setScreen('lobby');
    stateRef.current = null;
    setSnap(null);
    audio.flip();
  }, [clearAllTimers, audio]);

  const closeAll = useCallback(() => {
    clearAllTimers();
    onClose();
  }, [clearAllTimers, onClose]);

  // Player action wrappers
  const doSkill = useCallback((kind: 'normal' | 'skill' | 'burst') => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    setSelectedHand(null);
    const draft = structuredClone(cur);
    draft.pending = null;
    const res = useSkill(draft, 'player', kind);
    if (res.ok) {
      if (kind === 'burst') { if (!cutinEnabled) audio.burst(); }
      else {
        const lastR = draft.fx.slice(-5);
        if (lastR.some((f) => f.type === 'react')) audio.react(lastR.length);
        else audio.hit();
      }
    } else {
      audio.flip();
    }
    commit(draft);
  }, [commit, audio, cutinEnabled]);

  const doSwitch = useCallback((idx: number) => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    setSelectedHand(null);
    const draft = structuredClone(cur);
    draft.pending = null;
    const res = switchActive(draft, 'player', idx);
    if (res.ok) audio.flip(); else audio.select();
    commit(draft);
  }, [commit, audio]);

  const doPlayCardNow = useCallback((handIdx: number, targetIdx?: number) => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    setSelectedHand(null);
    const draft = structuredClone(cur);
    draft.pending = null;
    const res = playCard(draft, 'player', handIdx, targetIdx);
    if (res.ok) {
      const newFx = draft.fx.slice(-6);
      if (newFx.some((f) => f.type === 'react')) audio.react(newFx.length);
      else if (newFx.some((f) => f.type === 'damage')) audio.hit();
      else if (newFx.some((f) => f.type === 'heal')) audio.heal();
      else if (newFx.some((f) => f.type === 'shield')) audio.shield();
      else audio.card();
    } else audio.select();
    commit(draft);
  }, [commit, audio]);

  const startPickTargetForCard = useCallback((handIdx: number) => {
    const cur = stateRef.current;
    if (!cur) return;
    const cardId = cur.player.hand[handIdx];
    const def = TACTIC_CARDS[cardId];
    if (!def || def.targetMode === 'none') { doPlayCardNow(handIdx); return; }
    const chk = isCardPlayable(cur, 'player', handIdx);
    if (!chk.ok) return;
    const draft = structuredClone(cur);
    draft.pending = { handIndex: handIdx, targetMode: def.targetMode };
    setSelectedHand(null);
    setHoverCostIndices(chk.indices);
    audio.select();
    commit(draft);
  }, [commit, audio, doPlayCardNow]);

  const onCharCardClick = useCallback((sideKey: SideKey, idx: number) => {
    const cur = stateRef.current;
    if (!cur || cur.winner) return;
    audio.unlock();
    if (sideKey === 'player' && cur.pending) {
      const pool = validTargetsFor(cur, 'player', cur.pending.targetMode);
      if (pool.includes(idx)) {
        const hIdx = cur.pending.handIndex;
        doPlayCardNow(hIdx, idx);
      }
      return;
    }
    if (sideKey === 'ai' && cur.pending) {
      const pool = validTargetsFor(cur, 'player', cur.pending.targetMode);
      if (pool.includes(idx)) {
        const hIdx = cur.pending.handIndex;
        doPlayCardNow(hIdx, idx);
      }
      return;
    }
    if (sideKey === 'player') {
      if (selectedHand !== null) setSelectedHand(null);
      if (idx !== cur.player.activeIdx) doSwitch(idx);
    }
  }, [selectedHand, doPlayCardNow, doSwitch, audio]);

  const doToggleDie = useCallback((i: number) => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    const draft = structuredClone(cur);
    toggleDie(draft, i);
    audio.dice();
    commit(draft);
  }, [commit, audio]);

  const doReroll = useCallback(() => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    const draft = structuredClone(cur);
    const r = rerollDice(draft, 'player');
    if (r.ok) audio.dice();
    commit(draft);
  }, [commit, audio]);

  const doTuneSelectedHand = useCallback((handIdx: number) => {
    const cur = stateRef.current;
    if (!cur) return;
    audio.unlock();
    const draft = structuredClone(cur);
    const r = tuneDice(draft, 'player', handIdx);
    if (r.ok) audio.dice();
    setSelectedHand(null);
    commit(draft);
  }, [commit, audio]);

  const doEndTurn = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.winner || cur.turn !== 'player' || cur.player.passed) return;
    audio.unlock();
    setSelectedHand(null);
    setHoverCostIndices([]);
    const draft = structuredClone(cur);
    requestEndTurn(draft, 'player');
    audio.flip();
    commit(draft);
  }, [commit, audio]);

  // Roster toggle
  const toggleRoster = useCallback((id: string) => {
    if (!unlocked.includes(id)) return;
    audio.select();
    setTeam((prev) => {
      let next: string[];
      if (prev.includes(id)) {
        next = prev.length <= 1 ? prev : prev.filter((x) => x !== id);
      } else {
        next = [...prev, id].slice(-3);
      }
      saveJson(LS_TEAM, next);
      return next;
    });
  }, [unlocked, audio]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (rulesOpen) { setRulesOpen(false); return; }
        if (intro) { setIntro(null); return; }
        if (cutin) { setCutin(null); return; }
        if (snap?.pending) {
          const d = structuredClone(snap); d.pending = null; setHoverCostIndices([]); commit(d); return;
        }
        if (selectedHand !== null) { setSelectedHand(null); return; }
        if (screen === 'match') { backToLobby(); return; }
        closeAll();
        return;
      }
      if (rulesOpen || resultInfo) return;
      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault(); e.stopPropagation();
        if (cutin) { setCutin(null); return; }
        if (intro) {
          setIntro((cur) => cur ? (cur.idx + 1 < cur.lines.length ? { ...cur, idx: cur.idx + 1 } : null) : null);
          if (intro.idx + 1 >= intro.lines.length) beginMatch(intro.opponentIndex);
          return;
        }
        if (screen === 'match') doEndTurn();
        return;
      }
      if (screen === 'match' && !intro && !cutin) {
        if (e.key === '1') doSkill('normal');
        else if (e.key === '2') doSkill('skill');
        else if (e.key === '3') doSkill('burst');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rulesOpen, intro, cutin, snap?.pending, selectedHand, screen, resultInfo, closeAll, backToLobby, commit, doEndTurn, doSkill, beginMatch]);

  // Debug API
  useEffect(() => {
    const isDebug = new URLSearchParams(window.location.search).get('debug') === '1';
    if (!isDebug) return;
    const api = {
      getState: () => {
        const cur = stateRef.current;
        return {
          screen, selOpp,
          unlocked: [...unlockedRef.current],
          team: [...teamRef.current],
          savedUnlocked: loadJson<string[]>(LS_UNLOCKED, []),
          cleared: loadJson<string[]>(LS_CLEARED, []),
          wins: loadJson<number>(LS_WINS, 0),
          cutinOpen: !!cutinRef.current,
          resultOpen: !!resultInfo,
          introOpen: !!intro,
          match: cur ? JSON.parse(JSON.stringify(cur)) as MatchState : null,
        };
      },
      openLobby: () => backToLobby(),
      setTeam: (ids: string[]) => {
        const valid = ids.filter((id) => !!CHARACTERS[id]).slice(0, 3);
        if (valid.length === 3) { teamRef.current = valid; setTeam(valid); }
        return [...teamRef.current];
      },
      startMatch: (oppIdx = 0, seed = 20261224) => {
        beginMatch(oppIdx, seed);
        return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null;
      },
      setCutinEnabled: (v: boolean) => setCutinEnabled(v),
      clearCutin: () => setCutin(null),
      useSkill: (kind: 'normal' | 'skill' | 'burst') => {
        doSkill(kind);
        return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null;
      },
      playCard: (handIdx: number, targetIdx?: number) => {
        doPlayCardNow(handIdx, targetIdx);
        return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null;
      },
      switchTo: (i: number) => { doSwitch(i); return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null; },
      toggleDie: (i: number) => { doToggleDie(i); return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null; },
      reroll: () => { doReroll(); return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null; },
      tune: (handIdx: number) => { doTuneSelectedHand(handIdx); return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null; },
      endTurn: () => { doEndTurn(); return stateRef.current ? JSON.parse(JSON.stringify(stateRef.current)) : null; },
      smartPlayerStep: () => {
        if (aiTimerRef.current !== null) { window.clearTimeout(aiTimerRef.current); aiTimerRef.current = null; }
        const cur = stateRef.current;
        if (!cur) return null;
        const draft = structuredClone(cur);
        if (draft.turn === 'player' && !draft.player.passed && !draft.winner) {
          aiStep(draft, 'player');
        }
        setCutin(null);
        commit(draft);
        return { turn: draft.turn, round: draft.round, winner: draft.winner, match: JSON.parse(JSON.stringify(draft)) };
      },
      stepAiNow: (maxSteps = 40) => {
        if (aiTimerRef.current !== null) { window.clearTimeout(aiTimerRef.current); aiTimerRef.current = null; }
        const cur = stateRef.current;
        if (!cur) return null;
        const draft = structuredClone(cur);
        const startRound = draft.round;
        let steps = 0;
        while (draft.turn === 'ai' && !draft.winner && steps < maxSteps) {
          if (draft.round !== startRound) break;
          aiStep(draft, 'ai');
          steps++;
          if (draft.turn !== 'ai') break;
          if (draft.player.passed && draft.ai.passed) break;
        }
        setCutin(null);
        commit(draft);
        return { steps, winner: draft.winner, round: draft.round, turn: draft.turn, match: JSON.parse(JSON.stringify(draft)) };
      },
      // Deterministic test helpers
      setDice: (faces: string[]) => {
        const cur = stateRef.current; if (!cur) return null;
        const draft = structuredClone(cur);
        draft.player.dice = faces.slice(0, 14) as MatchState['player']['dice'];
        draft.player.selectedDice = [];
        commit(draft); return JSON.parse(JSON.stringify(draft));
      },
      setCharAura: (sideKey: SideKey, charIdx: number, aura: string | null) => {
        const cur = stateRef.current; if (!cur) return null;
        const draft = structuredClone(cur);
        getSide(draft, sideKey).chars[charIdx].aura = (aura as ElementId | null);
        commit(draft); return JSON.parse(JSON.stringify(draft));
      },
      setCharEnergy: (sideKey: SideKey, charIdx: number, energy: number) => {
        const cur = stateRef.current; if (!cur) return null;
        const draft = structuredClone(cur);
        getSide(draft, sideKey).chars[charIdx].energy = energy;
        commit(draft); return JSON.parse(JSON.stringify(draft));
      },
      setCharHp: (sideKey: SideKey, charIdx: number, hp: number) => {
        const cur = stateRef.current; if (!cur) return null;
        const draft = structuredClone(cur);
        getSide(draft, sideKey).chars[charIdx].hp = hp;
        commit(draft); return JSON.parse(JSON.stringify(draft));
      },
      setCharStats: (sideKey: SideKey, charIdx: number, patch: Partial<MatchState['player']['chars'][number]>) => {
        const cur = stateRef.current; if (!cur) return null;
        const draft = structuredClone(cur);
        Object.assign(getSide(draft, sideKey).chars[charIdx], patch);
        commit(draft); return JSON.parse(JSON.stringify(draft));
      },
    };
    (window as unknown as { __cardDebug: typeof api }).__cardDebug = api;
    return () => {
      delete (window as unknown as { __cardDebug?: typeof api }).__cardDebug;
    };
  });

  // Decorative stars memo
  const stars = useMemo(() => Array.from({ length: 28 }, (_, i) => ({
    left: `${(i * 37.7) % 100}%`, top: `${(i * 53.3) % 100}%`, delay: `${(i % 7) * 0.5}s`,
  })), []);

  const bgArt = screen === 'match' && snap
    ? assetUrl(OPPONENTS[snap.opponentIndex].bg)
    : assetUrl('art/card_key.jpg');

  const renderRingSvg = (cls: string) => (
    <svg className={`cg-ring-svg ${cls}`} viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.45">
      <circle cx="100" cy="100" r="94" /><circle cx="100" cy="100" r="88" strokeDasharray="2 3" />
      <circle cx="100" cy="100" r="72" /><circle cx="100" cy="100" r="64" strokeDasharray="6 2" />
      <polygon points="100,10 178,55 178,145 100,190 22,145 22,55" />
      <polygon points="100,28 162,136 38,136" strokeWidth="0.6" />
      <polygon points="100,172 162,64 38,64" strokeWidth="0.6" />
    </svg>
  );

  // Character card renderer
  const renderCharCard = (sideKey: SideKey, idx: number) => {
    if (!snap) return null;
    const s = getSide(snap, sideKey);
    const c = s.chars[idx];
    const def = CHARACTERS[c.id];
    const isActive = s.activeIdx === idx;
    const alive = c.hp > 0;
    const hpPct = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
    const hpCls = hpPct <= 30 ? 'low' : hpPct <= 60 ? 'mid' : '';
    const auraColor = c.aura ? ELEMENTS[c.aura].color : 'transparent';
    const isPendingTarget = !!snap.pending && sideKey !== undefined;
    const isValidTarget = snap.pending ? validTargets(snap, 'player', snap.pending.targetMode).includes(idx) && (
      (snap.pending.targetMode.startsWith('ally') && sideKey === 'player') ||
      (snap.pending.targetMode === 'enemyAny' && sideKey === 'ai')
    ) : false;

    // FX for this card
    const cardFx = liveFx.filter((f) => f.side === sideKey && f.charIdx === idx).slice(-4);
    const isHit = cardFx.some((f) => f.type === 'damage' || f.type === 'react');

    // Switch ability for bench player cards
    const switchCost = getSwitchCost(snap, 'player');
    const canSwitchHere = sideKey === 'player' && alive && !isActive && snap.turn === 'player' && !s.passed && !snap.winner && !snap.pending;

    return (
      <div key={`${sideKey}-${idx}-${c.id}`} style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <button
          type="button"
          data-testid={`char-${sideKey}-${idx}`}
          data-char-id={c.id}
          className={`cg-ccard ${isActive ? 'is-active' : ''} ${!alive ? 'is-dead' : ''} ${isValidTarget ? (sideKey === 'player' ? 'is-targetable' : 'is-targetable-enemy') : ''} ${isHit ? 'is-hit' : ''}`}
          style={{ ['--aura-c' as string]: c.aura ? `${auraColor}88` : 'transparent' }}
          onClick={() => onCharCardClick(sideKey, idx)}
          title={`${def.name}（${def.title}）\n生命 ${c.hp}/${c.maxHp} · 护盾 ${c.shield} · 能量 ${c.energy}\n被动：${def.passiveName}——${def.passiveDesc}`}
        >
          <div className="cg-ccard-art-wrap">
            <img className="cg-ccard-art" src={assetUrl(def.art)} alt={def.name} draggable={false} />
            <div className="cg-ccard-aura" />
            <div className="cg-ccard-grad" />
          </div>
          <div className="cg-ccard-top">
            <span className="cg-elem-badge" style={{ background: ELEMENTS[def.elem].color }}>{ELEMENTS[def.elem].name}</span>
            {isActive && alive ? <span className="cg-front-tag">出战中</span> : <span className="cg-bench-tag">{alive ? '后台' : '倒下'}</span>}
          </div>
          <div className="cg-ccard-status">
            {c.frozen && <span className="cg-st-badge" style={{ color: '#67e8f9' }}>❄ 冻结</span>}
            {c.aura && !c.frozen && <span className="cg-st-badge" style={{ color: auraColor }}>{ELEMENTS[c.aura].name}附着</span>}
            {c.quicken && <span className="cg-st-badge" style={{ color: '#d8b4fe' }}>激化域</span>}
            {c.poisonRounds > 0 && <span className="cg-st-badge" style={{ color: '#e879f9' }}>☠ 毒{c.poisonRounds}</span>}
            {c.combo > 0 && <span className="cg-st-badge" style={{ color: '#38bdf8' }}>连击×{c.combo}</span>}
            {c.atkBonus > 0 && <span className="cg-st-badge" style={{ color: '#f59e0b' }}>攻+{c.atkBonus}</span>}
            {c.mastery > 0 && <span className="cg-st-badge" style={{ color: '#e879f9' }}>精+{c.mastery}</span>}
            {c.primeHits > 0 && <span className="cg-st-badge" style={{ color: '#38bdf8' }}>解放×{c.primeHits}</span>}
            {c.thorns > 0 && <span className="cg-st-badge" style={{ color: '#c084fc' }}>反甲{c.thorns}</span>}
          </div>
          <div className="cg-ccard-bottom">
            <div className="cg-ccard-name-row">
              <span>{def.name}</span>
              <span style={{ color: c.hp <= 3 ? '#fb7185' : '#fde68a' }}>{c.hp}/{c.maxHp}</span>
            </div>
            <div className="cg-hp-bar"><div className={`cg-hp-fill ${hpCls}`} style={{ width: `${hpPct}%` }} /></div>
            <div className="cg-hp-text-row">
              <span style={{ color: '#93c5fd' }}>🛡 {c.shield > 0 ? `护盾 ${c.shield}` : '无护盾'}</span>
              {c.id === 'will' && !c.undyingUsed && alive && <span style={{ color: '#7dd3fc', fontSize: '0.56rem' }}>不屈✦</span>}
            </div>
            <div className="cg-energy-row">
              <div className="cg-energy-pips" title={`能量 ${c.energy}/${def.burstEnergy}（满能量可放爆发）`}>
                {Array.from({ length: def.burstEnergy }, (_, k) => (
                  <span key={k} className={`cg-pip ${k < c.energy ? 'on' : ''}`} />
                ))}
              </div>
              <span style={{ fontSize: '0.6rem', color: c.energy >= def.burstEnergy ? '#fde047' : '#94a3b8', fontWeight: 700 }}>⚡{c.energy}</span>
            </div>
          </div>
          {/* Floating numbers layer */}
          <div className="cg-fx-layer">
            {cardFx.map((f, fi) => (
              <div
                key={f.id}
                className={`cg-float-num ${f.type === 'react' ? 'is-react' : ''} ${f.type === 'ko' ? 'is-ko' : ''}`}
                style={{ color: f.color, top: f.type === 'react' ? `${12 + (fi % 2) * 16}%` : f.type === 'ko' ? '38%' : `${32 + (fi % 3) * 11}%` }}
              >
                {f.text}
                {f.sub && <small>{f.sub}</small>}
              </div>
            ))}
          </div>
        </button>
        {/* External switch button for clarity (kept outside button element to avoid nested button warning) */}
        {canSwitchHere && (
          <button
            type="button"
            data-testid={`switch-${idx}`}
            className="cg-switch-mini"
            style={{ maxWidth: 118, marginTop: -6, position: 'relative', zIndex: 4, boxShadow: '0 4px 10px rgba(0,0,0,0.5)' }}
            onClick={(e) => { e.stopPropagation(); doSwitch(idx); }}
          >
            切换 · {switchCost}骰
          </button>
        )}
        {isPendingTarget && isValidTarget && (
          <div style={{ fontSize: '0.66rem', color: sideKey === 'player' ? '#4ade80' : '#fb7185', fontWeight: 700, marginTop: 3 }}>
            点击选择TA
          </div>
        )}
      </div>
    );
  };

  // Skill button helper
  const renderSkillBtn = (kind: 'normal' | 'skill' | 'burst') => {
    if (!snap) return null;
    const s = snap.player;
    const c = s.chars[s.activeIdx];
    const cd = CHARACTERS[c.id];
    const chk = canUseSkill(snap, 'player', kind);
    const costMatch = kind === 'normal' ? cd.normal.costMatch : kind === 'skill' ? cd.skill.costMatch : 0;
    const costAny = kind === 'normal' ? cd.normal.costAny : kind === 'skill' ? cd.skill.costAny : 0;
    const name = kind === 'burst' ? cd.burstName : kind === 'skill' ? cd.skill.name : cd.normal.name;
    const estDmg = kind !== 'burst' ? estimateSkillDamage(snap, 'player', kind) : null;
    const elemColor = ELEMENTS[cd.elem].color;
    const keyLabel = kind === 'normal' ? '1' : kind === 'skill' ? '2' : '3';
    return (
      <button
        key={kind}
        type="button"
        data-testid={`skill-${kind}`}
        className={`cg-skill-btn ${kind === 'burst' ? 'is-burst' : ''}`}
        disabled={!chk.ok}
        onMouseEnter={() => setHoverCostIndices(chk.ok ? chk.indices : [])}
        onMouseLeave={() => setHoverCostIndices([])}
        onClick={() => doSkill(kind)}
        title={`${cd.passiveName}：${cd.passiveDesc}\n\n${name}：${kind === 'burst' ? cd.burstDesc : (kind === 'skill' ? cd.skill.desc : cd.normal.desc)}\n${chk.ok ? '点击立即施放（快捷键 ' + keyLabel + '）' : '当前不可用：' + chk.reason}`}
      >
        <span className="cg-skill-name" style={{ color: kind === 'burst' ? '#fde047' : elemColor }}>
          {kind === 'burst' ? <Zap size={13} /> : kind === 'skill' ? <Wand2 size={12} /> : <Swords size={12} />}
          {name}
        </span>
        <span className="cg-skill-meta">
          {kind === 'burst' ? (
            <span className="cg-cost-pip" style={{ background: 'linear-gradient(135deg,#eab308,#ca8a04)', color: '#1c1004' }}>⚡{cd.burstEnergy}</span>
          ) : (
            <>
              {Array.from({ length: costMatch }, (_, k) => (
                <span key={`m${k}`} className="cg-cost-pip" style={{ background: elemColor, color: '#0b1220' }}>{ELEMENTS[cd.elem].name}</span>
              ))}
              {Array.from({ length: costAny }, (_, k) => (
                <span key={`a${k}`} className="cg-cost-pip any">任</span>
              ))}
            </>
          )}
          {estDmg !== null && <span style={{ color: '#fda4af', fontWeight: 700 }}>≈{estDmg}伤</span>}
          {kind !== 'burst' && c.energy < 3 && <span style={{ color: '#fde047' }}>+{kind === 'normal' ? 1 : 2}⚡</span>}
          {kind === 'burst' && !chk.ok && <span style={{ color: '#94a3b8' }}>{c.energy}/{cd.burstEnergy}能</span>}
        </span>
      </button>
    );
  };

  // Lobby render
  const renderLobby = () => {
    const opp = OPPONENTS[selOpp];
    return (
      <div className="cg-lobby">
        <div className="cg-topbar">
          <div className="cg-brand">
            <button className="cg-btn cg-btn-ghost" onClick={closeAll} title="返回幻界书库主大厅 (Esc)">
              <ChevronRight size={15} style={{ transform: 'rotate(180deg)' }} /> 返回书库
            </button>
            <div>
              <div className="cg-brand-title">七圣幻牌 · 星月牌馆</div>
              <div className="cg-brand-sub">GENIUS GRIMOIRE · STAR-MOON PAVILION</div>
            </div>
          </div>
          <div className="cg-top-actions">
            <span className="cg-pill-rank"><Trophy size={13} /> {getRankTitle(wins)} · 胜场 {wins}</span>
            <button className="cg-btn cg-btn-ghost" onClick={() => { setRulesOpen(true); audio.flip(); }} title="查看规则与元素反应表">
              <HelpCircle size={15} /> 规则
            </button>
            <button className="cg-btn cg-btn-ghost" onClick={() => { const m = !muted; setMuted(m); audio.muted = m; }} title="音效开关">
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </div>
        </div>

        <div className="cg-lobby-scroll">
          <div className="cg-lobby-wrap">
            <div className="cg-hero-banner">
              <div className="cg-hero-banner-bg" style={{ backgroundImage: `url(${assetUrl('art/card_legend.jpg')})` }} />
              <div className="cg-hero-banner-shade" />
              <div className="cg-hero-content">
                <div className="cg-hero-eyebrow">✦ 米哈游七圣召唤玩法 × 双魔女 × 全联动角色池</div>
                <h1 className="cg-hero-title">星月牌馆 · 传说开幕</h1>
                <p className="cg-hero-desc">
                  三人小队出战、8 枚元素骰投掷与重投、双方交替行动的硬核回合制卡牌对决！蒸发融化、超载击飞换人、感电雷链、永冻控场——元素高等论在牌桌上同样致命。击败三位镇馆牌手，开启传说卡包，把<b>桐人、亚丝娜、威尔、可可、阿乌拉、爱尔法莉亚</b>全部收入你的卡组！
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="cg-btn cg-btn-gold" onClick={() => startIntroFor(selOpp)} data-testid="lobby-quick-challenge">
                    <Swords size={15} /> 挑战当前对手：{opp.hostName} <ChevronRight size={15} />
                  </button>
                  <button className="cg-btn cg-btn-ghost" onClick={() => setRulesOpen(true)}>
                    <BookOpen size={14} /> 1 分钟上手规则
                  </button>
                </div>
              </div>
            </div>

            <div className="cg-sec-head">
              <div className="cg-sec-title"><Trophy size={17} /> ① 选择镇馆牌手（每位首胜掉落 2 张专属角色卡）</div>
              <span className="cg-sec-note">已击败 {cleared.length} / {OPPONENTS.length} 位牌手</span>
            </div>
            <div className="cg-opp-grid">
              {OPPONENTS.map((o, i) => {
                const isSel = selOpp === i;
                const isCleared = cleared.includes(o.id);
                const unlockNames = o.unlockIds.map((id) => CHARACTERS[id].name).join('、');
                return (
                  <button
                    key={o.id}
                    type="button"
                    data-testid={`opp-card-${i}`}
                    className={`cg-opp-card ${isSel ? 'is-sel' : ''}`}
                    style={{ ['--oc' as string]: o.themeColor }}
                    onClick={() => { setSelOpp(i); audio.select(); }}
                  >
                    <div className="cg-opp-art" style={{ backgroundImage: `url(${assetUrl(o.bg)})` }}>
                      <span className="cg-opp-stars">{'★'.repeat(o.stars)}{'☆'.repeat(3 - o.stars)}</span>
                      <div className="cg-opp-host-ava"><img src={speakerImg(o.hostSpeaker)} alt={o.hostName} /></div>
                    </div>
                    <div className="cg-opp-body">
                      <div>
                        <div className="cg-opp-name"><span>{o.hostName}</span></div>
                        <div className="cg-opp-title">{o.hostTitle}</div>
                      </div>
                      <div className="cg-opp-team-mini">
                        {o.team.map((cid, k) => (
                          <img key={cid + k} src={assetUrl(CHARACTERS[cid].art)} alt={CHARACTERS[cid].name} title={CHARACTERS[cid].name} />
                        ))}
                        <div className="cg-opp-team-names">
                          出战阵容：<br />
                          <b>{o.team.map((cid) => CHARACTERS[cid].name).join(' · ')}</b>
                        </div>
                      </div>
                      <div className="cg-opp-reward">
                        首胜奖励解锁：<b style={{ color: '#fde68a' }}>{unlockNames}</b>
                      </div>
                      <div className="cg-opp-foot">
                        <span className={isCleared ? 'cg-tag-done' : 'cg-tag-todo'}>
                          {isCleared ? '✓ 已击败（可反复切磋）' : '◆ 尚未击败'}
                        </span>
                        <span
                          role="button"
                          tabIndex={0}
                          data-testid={`challenge-opp-${i}`}
                          className="cg-btn cg-btn-gold"
                          style={{ padding: '5px 11px', fontSize: '0.78rem' }}
                          onClick={(e) => { e.stopPropagation(); startIntroFor(i); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); startIntroFor(i); } }}
                        >
                          挑战 <ChevronRight size={13} />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="cg-sec-head">
              <div className="cg-sec-title"><Sparkles size={17} /> ② 编成你的 3 人出战小队（已解锁 {unlocked.length} / {Object.keys(CHARACTERS).length}）</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="cg-sec-note">点击角色卡上阵 / 撤下（保持满 3 人最佳）</span>
                <button className="cg-btn cg-btn-ghost" style={{ padding: '4px 9px', fontSize: '0.72rem' }} onClick={() => { setTeam(['elaina', 'frieren', 'zy']); saveJson(LS_TEAM, ['elaina', 'frieren', 'zy']); }}>
                  <RotateCcw size={12} /> 默认魔女小队
                </button>
              </div>
            </div>
            <div className="cg-roster-grid">
              {Object.values(CHARACTERS).map((cd) => {
                const isUnlocked = unlocked.includes(cd.id);
                const pickIdx = team.indexOf(cd.id);
                const srcOpp = cd.unlockBy >= 0 ? OPPONENTS[cd.unlockBy].hostName : '';
                return (
                  <button
                    key={cd.id}
                    type="button"
                    data-testid={`roster-${cd.id}`}
                    className={`cg-rchar ${pickIdx >= 0 ? 'is-picked' : ''} ${!isUnlocked ? 'is-locked' : ''}`}
                    onClick={() => toggleRoster(cd.id)}
                    title={`${cd.name} · ${cd.title}\n元素：${ELEMENTS[cd.elem].name} · 生命上限 ${cd.maxHp}\n被动【${cd.passiveName}】${cd.passiveDesc}\n战技【${cd.skill.name}】${cd.skill.desc}\n爆发【${cd.burstName}】${cd.burstDesc}${!isUnlocked ? `\n（击败 ${srcOpp} 后解锁）` : ''}`}
                  >
                    <img className="cg-rchar-art" src={assetUrl(cd.art)} alt={cd.name} />
                    {pickIdx >= 0 && <span className="cg-rchar-order">出战 {pickIdx + 1}</span>}
                    {!isUnlocked && <span className="cg-rchar-lock"><Lock size={11} style={{ verticalAlign: -2, marginRight: 2 }} />击败{srcOpp.split(' ')[0]}解锁</span>}
                    <div className="cg-rchar-info">
                      <div className="cg-rchar-name">
                        <span>{cd.name}</span>
                        <span className="cg-rchar-elem" style={{ color: ELEMENTS[cd.elem].color }}>{ELEMENTS[cd.elem].name}</span>
                      </div>
                      <div className="cg-rchar-sub">{isUnlocked ? `${cd.skill.name} · HP ${cd.maxHp}` : '秘藏未解锁'}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="cg-lobby-cta-bar" style={{ marginTop: 20 }}>
              <div style={{ fontSize: '0.84rem', color: '#e2d9c8' }}>
                当前出战小队：<b style={{ color: '#fde68a' }}>{team.map((id) => CHARACTERS[id].name).join(' + ')}</b>
                {team.length !== 3 && <span style={{ color: '#fb7185', marginLeft: 8 }}>（未满 3 人，开局将自动补满）</span>}
              </div>
              <button className="cg-btn cg-btn-gold" style={{ padding: '10px 22px', fontSize: '0.95rem' }} onClick={() => startIntroFor(selOpp)} data-testid="lobby-main-challenge">
                <Swords size={17} /> 挑战【{opp.hostName}】 · 开启对局
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Match render
  const renderMatch = () => {
    if (!snap) return null;
    const opp = OPPONENTS[snap.opponentIndex];
    const aiS = snap.ai;
    const myS = snap.player;
    const myFront = myS.chars[myS.activeIdx];
    const myFrontDef = CHARACTERS[myFront.id];
    const lastLog = snap.log[snap.log.length - 1];
    const isMyTurn = snap.turn === 'player' && !myS.passed && !snap.winner;

    return (
      <div className="cg-board" data-testid="cg-board">
        {/* Topbar */}
        <div className="cg-topbar">
          <div className="cg-brand">
            <button className="cg-btn cg-btn-ghost" style={{ padding: '5px 9px', fontSize: '0.76rem' }} onClick={backToLobby} data-testid="back-lobby-btn" title="返回牌馆大厅 (Esc)">
              <span className="cg-back-full">← 牌馆大厅</span><span className="cg-back-mini">← 大厅</span>
            </button>
            <div className="cg-round-title-wrap">
              <div className="cg-brand-title cg-round-title" style={{ fontSize: '1rem' }}>第 {snap.round} 轮 · vs {opp.hostName}</div>
            </div>
          </div>
          <div className="cg-turn-mid" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minWidth: 0 }}>
            <span
              className="cg-pill-rank"
              data-testid="turn-indicator"
              style={{
                borderColor: isMyTurn ? 'rgba(240,185,41,0.6)' : 'rgba(168,85,247,0.5)',
                color: isMyTurn ? '#fde68a' : '#d8b4fe',
                background: isMyTurn ? 'rgba(240,185,41,0.16)' : 'rgba(168,85,247,0.14)',
              }}
            >
              <span className="cg-m-round-only">{snap.round}轮 · </span>{snap.winner ? '对局结束' : isMyTurn ? '✦ 你的回合' : snap.turn === 'ai' ? '对方行动中…' : '请继续行动'}
            </span>
            {aiS.passed && !snap.winner && <span className="cg-pass-badge cg-pass-extra" style={{ fontSize: '0.66rem' }}>对方已结束本轮</span>}
          </div>
          <div className="cg-top-actions">
            <button className="cg-btn cg-btn-ghost" style={{ padding: '5px 8px' }} onClick={() => setLogOpen(!logOpen)} title="实时战报记录" data-testid="log-toggle-btn">
              <ScrollText size={14} /><span className="cg-hide-sm"> 战报</span>
            </button>
            <button className="cg-btn cg-btn-ghost cg-hide-sm" style={{ padding: '5px 8px', fontSize: '0.74rem' }} onClick={() => setSpeed(speed === 1 ? 2 : 1)} title="AI 行动速度">
              {speed}×
            </button>
            <button className="cg-btn cg-btn-ghost cg-hide-sm" style={{ padding: '5px 8px' }} onClick={() => { setCutinEnabled(!cutinEnabled); }} title={cutinEnabled ? '爆发特写：开启' : '爆发特写：关闭'}>
              <Sparkles size={14} color={cutinEnabled ? '#fde047' : '#64748b'} />
            </button>
            <button className="cg-btn cg-btn-ghost" style={{ padding: '5px 8px' }} onClick={() => setRulesOpen(true)} title="规则与元素反应表">
              <HelpCircle size={15} />
            </button>
            <button className="cg-btn cg-btn-ghost" style={{ padding: '5px 8px' }} onClick={() => { const m = !muted; setMuted(m); audio.muted = m; }}>
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <button className="cg-btn cg-btn-ghost" style={{ padding: '5px 8px' }} onClick={closeAll} title="关闭星月牌馆，返回幻界书库">
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Enemy zone */}
        <div className="cg-enemy-zone">
          <div className="cg-host-box">
            <div className="cg-host-top">
              <img className="cg-host-ava" src={speakerImg(opp.hostSpeaker)} alt={opp.hostName} style={{ borderColor: opp.themeColor }} />
              <div>
                <div className="cg-host-name">{opp.hostName}</div>
                <div className="cg-host-title">{opp.hostTitle}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="cg-cardbacks">
                {aiS.hand.slice(0, 7).map((_, i) => <span key={i} className="cg-cardback" />)}
              </div>
              <span className="cg-hand-count-chip">手牌 {aiS.hand.length}</span>
            </div>
            <div className="cg-mini-stats">
              <span>牌库 {aiS.deck.length}</span><span>弃牌 {aiS.discard.length}</span>
              <span>重投 {aiS.rerollLeft}</span>
            </div>
          </div>

          <div className="cg-char-row" data-testid="enemy-char-row">
            {[0, 1, 2].map((i) => renderCharCard('ai', i))}
          </div>

          <div className="cg-side-mid">
            <div className="cg-summon-box">
              <div className="cg-zone-label">对方支援区（轮末自动攻击）</div>
              <div className="cg-summon-list">
                {aiS.summons.length === 0 && <span style={{ fontSize: '0.68rem', color: '#64748b' }}>暂无召唤物</span>}
                {aiS.summons.map((sm) => (
                  <span key={sm.uid} className="cg-summon-chip" style={{ color: sm.color, borderColor: `${sm.color}55` }}>
                    ✦ {sm.name} · {sm.roundsLeft}轮
                  </span>
                ))}
              </div>
            </div>
            <div className="cg-summon-box" style={{ minHeight: 54 }}>
              <div className="cg-zone-label">我方支援区</div>
              <div className="cg-summon-list">
                {myS.summons.length === 0 && <span style={{ fontSize: '0.68rem', color: '#64748b' }}>暂无召唤物</span>}
                {myS.summons.map((sm) => (
                  <span key={sm.uid} className="cg-summon-chip" style={{ color: sm.color, borderColor: `${sm.color}55` }}>
                    ✦ {sm.name} · {sm.roundsLeft}轮
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Center dice & clash band */}
        <div className="cg-center-band">
          <div className="cg-clash-text" style={{ color: lastLog?.color || '#e2e8f0' }} title={lastLog?.text}>
            {lastLog ? lastLog.text : '星盘就绪，请掷出你的元素之力！'}
          </div>

          <div className="cg-dice-dock">
            <div className="cg-dice-row" data-testid="player-dice-row">
              {myS.dice.map((face, i) => {
                const dm = DICE_META[face];
                const planned = hoverCostIndices.includes(i);
                const sel = myS.selectedDice.includes(i);
                return (
                  <button
                    key={i}
                    type="button"
                    data-testid={`die-${i}`}
                    data-face={face}
                    className={`cg-die ${sel ? 'is-sel' : ''} ${planned ? 'is-planned' : ''}`}
                    style={{ background: dm.bg, color: dm.color === '#fde68a' && face === 'omni' ? '#fff' : undefined }}
                    onClick={() => doToggleDie(i)}
                    title={`${dm.name}元素骰${face === 'omni' ? '（万能骰：可替代任意元素骰！）' : ''} · 点击勾选/取消勾选以免费重投`}
                  >
                    <span className="cg-die-glyph" style={{ color: face === 'omni' ? '#fff7d6' : dm.color }}>{dm.glyph}</span>
                    <span className="cg-die-sub" style={{ color: face === 'omni' ? '#fff' : dm.color }}>{face === 'omni' ? '万能' : '元素'}</span>
                  </button>
                );
              })}
            </div>
            <div className="cg-die-btns">
              <button
                type="button"
                data-testid="reroll-btn"
                className="cg-btn cg-btn-ghost"
                style={{ padding: '4px 11px', fontSize: '0.74rem' }}
                disabled={!isMyTurn || myS.rerollLeft <= 0 || myS.selectedDice.length === 0}
                onClick={doReroll}
              >
                <RotateCcw size={13} /> 重投选中骰（免费剩 {myS.rerollLeft}）
              </button>
              <span className="cg-dice-hint">点骰子勾选重投 ｜ 弃 1 张手牌可「调和」换成本系骰（剩 {myS.tuningLeft}/2 次，快速行动）</span>
            </div>
          </div>

          {/* AI mini dice indicator */}
          <div className="cg-ai-dice-mini">
            对方余骰 {aiS.dice.length}：
            {aiS.dice.slice(0, 10).map((f, i) => (
              <span key={i} className="cg-mini-die" style={{ background: DICE_META[f].bg, color: DICE_META[f].color }}>{DICE_META[f].glyph}</span>
            ))}
          </div>
        </div>

        {/* Player zone */}
        <div className="cg-player-zone">
          <div className="cg-player-top-row">
            <div className="cg-player-info-card">
              <div className="cg-player-ava-stack">
                <img src={speakerImg('elaina')} alt="伊蕾娜" />
                <img src={speakerImg('frieren')} alt="芙莉莲" />
              </div>
              <div className="cg-player-info-text">
                星月组合 · <b>我方</b><br />
                牌库 <b>{myS.deck.length}</b> · 弃牌 <b>{myS.discard.length}</b><br />
                手牌 <b>{myS.hand.length}/7</b>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="cg-skill-bar" data-testid="skill-bar">
                {myFront.hp > 0 ? renderSkillBtn('normal') : <span style={{ fontSize: '0.75rem', color: '#fb7185' }}>当前前台倒下</span>}
                {myFront.hp > 0 && renderSkillBtn('skill')}
                {myFront.hp > 0 && renderSkillBtn('burst')}
              </div>
              <div style={{ fontSize: '0.68rem', color: '#94a3b8', textAlign: 'center' }} title={myFrontDef.passiveDesc}>
                前台【{myFrontDef.name}】被动「{myFrontDef.passiveName}」：{myFrontDef.passiveDesc}
              </div>
            </div>

            <div className="cg-turn-ctrl">
              <button
                type="button"
                data-testid="end-turn-btn"
                className="cg-btn cg-btn-red cg-end-turn-btn"
                disabled={!isMyTurn}
                onClick={doEndTurn}
              >
                {myS.passed ? '已结束本轮' : isMyTurn ? '结束回合' : '对方回合中…'} <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>SPACE</span>
              </button>
              <div className="cg-turn-hint">
                {isMyTurn ? (myS.passed ? '等待对方行动' : `切换角色需 ${getSwitchCost(snap, 'player')} 枚任意骰 · 切人/普攻/战技后交换行动权`) : '观看对方操作，或点「规则」查看反应表'}
              </div>
            </div>
          </div>

          {/* Player char row */}
          <div className="cg-char-row" data-testid="player-char-row">
            {[0, 1, 2].map((i) => renderCharCard('player', i))}
          </div>
        </div>

        {/* Hand dock */}
        <div className="cg-hand-zone">
          <div className="cg-hand-row" data-testid="hand-row">
            {myS.hand.length === 0 && <span className="cg-empty-hand">手牌已空 · 每轮结束自动补抽 2 张牌，或使用魔导书页 / 可可战技补牌</span>}
            {myS.hand.map((cid, idx) => {
              const def = TACTIC_CARDS[cid];
              if (!def) return null;
              const chk = isCardPlayable(snap, 'player', idx);
              return (
                <button
                  key={`${cid}-${idx}`}
                  type="button"
                  data-testid={`hand-card-${idx}`}
                  data-card-id={cid}
                  className={`cg-tcard ${!chk.ok ? 'is-unaffordable' : ''} ${selectedHand === idx ? 'is-sel' : ''}`}
                  style={{ ['--tc' as string]: def.color }}
                  onClick={() => {
                    audio.select();
                    setHoverCostIndices(chk.ok ? chk.indices : []);
                    setSelectedHand(selectedHand === idx ? null : idx);
                  }}
                  onMouseEnter={() => { if (chk.ok) setHoverCostIndices(chk.indices); }}
                  onMouseLeave={() => setHoverCostIndices([])}
                >
                  <div className="cg-tcard-head">
                    <span>{def.kindLabel}</span>
                    <span className={`cg-tcard-cost ${def.costAny === 0 ? 'zero' : ''}`}>{def.costAny}</span>
                  </div>
                  {def.fast && <span className="cg-tcard-fast">⚡快速</span>}
                  <div className="cg-tcard-icon"><Glyph name={def.glyph} size={30} /></div>
                  <div className="cg-tcard-name">{def.name}</div>
                  <div className="cg-tcard-tag">{def.fast ? '快速 · 不换回合' : def.targetMode === 'none' ? '普通行动' : '需选目标'}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected hand detail popup */}
        {selectedHand !== null && myS.hand[selectedHand] && (() => {
          const cardId = myS.hand[selectedHand];
          const def = TACTIC_CARDS[cardId];
          const chk = isCardPlayable(snap, 'player', selectedHand);
          const canTune = isMyTurn && myS.tuningLeft > 0;
          const targetLabel = def.targetMode === 'allyBench' ? '我方后台队友' : def.targetMode === 'allyAny' ? '我方任意角色' : def.targetMode === 'enemyAny' ? '敌方任意角色（含后排）' : '无需选目标';
          return (
            <div className="cg-detail-pop" style={{ ['--tc' as string]: def.color }} data-testid="hand-detail">
              <div className="cg-detail-head">
                <span className="cg-detail-title">{def.name}</span>
                <button className="cg-btn cg-btn-ghost" style={{ padding: '2px 7px' }} onClick={() => setSelectedHand(null)}><X size={14} /></button>
              </div>
              <div className="cg-detail-meta">
                <span style={{ color: def.color, fontWeight: 700 }}>{def.kindLabel}</span>
                <span>费用：<b style={{ color: '#fde68a' }}>{def.costAny}</b> 枚任意骰</span>
                <span>{def.fast ? '⚡ 快速行动（不交换回合）' : '普通行动（打出后交换行动权）'}</span>
                <span>目标：{targetLabel}</span>
              </div>
              <p className="cg-detail-desc">{def.desc}</p>
              {!chk.ok && <div style={{ fontSize: '0.74rem', color: '#fca5a5', marginBottom: 7 }}>⚠ 当前无法打出：{chk.reason}</div>}
              <div className="cg-detail-actions">
                <div className="cg-detail-btn-row">
                  <button
                    type="button"
                    data-testid="detail-play-btn"
                    className="cg-btn cg-btn-gold"
                    disabled={!chk.ok}
                    onClick={() => {
                      if (def.targetMode === 'none') doPlayCardNow(selectedHand);
                      else startPickTargetForCard(selectedHand);
                    }}
                  >
                    <Swords size={14} /> {def.targetMode === 'none' ? '打出此牌' : '选择目标打出'}
                  </button>
                  <button
                    type="button"
                    data-testid="detail-tune-btn"
                    className="cg-btn cg-btn-ghost"
                    disabled={!canTune}
                    onClick={() => doTuneSelectedHand(selectedHand)}
                    title="元素调和：弃掉这张手牌，将最多 3 枚勾选骰（未勾选则自动选 2 枚非本系骰）转换为当前前台角色的元素骰！快速行动，不交换回合。"
                  >
                    <Wand2 size={14} /> 元素调和换骰（剩 {myS.tuningLeft}）
                  </button>
                </div>
                <div className="cg-tune-tip">
                  💡 小贴士：{def.fast ? '这张牌是快速行动，打完仍然轮到你继续操作！' : '普通牌打完后会轮到对手行动（若对手已结束回合则你继续行动）。'} 若缺本系骰，可先勾选骰子再点「元素调和」精准转骰。
                </div>
              </div>
            </div>
          );
        })()}

        {/* Target picking banner */}
        {snap.pending && (
          <div className="cg-target-banner" data-testid="target-banner">
            <span>
              🎯 打出【{TACTIC_CARDS[myS.hand[snap.pending.handIndex]]?.name}】：请点击
              <b style={{ color: '#4ade80' }}>
                {snap.pending.targetMode === 'enemyAny' ? '敌方发光的角色卡' : '我方发光的角色卡'}
              </b>
            </span>
            <button className="cg-btn cg-btn-gold" style={{ padding: '3px 10px', fontSize: '0.74rem' }} onClick={() => doPlayCardNow(snap.pending!.handIndex)}>
              默认目标直接打出
            </button>
            <button className="cg-btn cg-btn-ghost" style={{ padding: '3px 9px', fontSize: '0.74rem' }} onClick={() => { const d = structuredClone(snap); d.pending = null; setHoverCostIndices([]); commit(d); }}>
              取消
            </button>
          </div>
        )}

        {/* Reaction banner */}
        {reactionBanner && (
          <div key={reactionBanner.key} className="cg-react-banner" style={{ ['--rc' as string]: reactionBanner.color }} data-testid="reaction-banner">
            <div className="cg-react-name">✦ {reactionBanner.name}</div>
            {reactionBanner.bonusText && <div className="cg-react-sub">{reactionBanner.bonusText}</div>}
          </div>
        )}

        {/* Toast */}
        {toastMsg && (
          <div key={toastMsg.nonce} className="cg-toast" style={{ ['--tc' as string]: toastMsg.color }} data-testid="cg-toast">
            {toastMsg.text}
          </div>
        )}

        {/* Battle log drawer */}
        {logOpen && (
          <div className="cg-log-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.76rem', color: '#fde68a' }}>
              <b>实时战斗记录</b>
              <button className="cg-btn cg-btn-ghost" style={{ padding: '0 6px' }} onClick={() => setLogOpen(false)}><X size={12} /></button>
            </div>
            {[...snap.log].reverse().slice(0, 40).map((l) => (
              <div key={l.id} className="cg-log-line" style={{ color: l.color || '#cbd5e1' }}>{l.text}</div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Intro dialogue overlay
  const renderIntro = () => {
    if (!intro) return null;
    const line = intro.lines[intro.idx] || intro.lines[0];
    const meta = SPEAKER_META[line.speaker] || SPEAKER_META.narrator;
    return (
      <div className="cg-modal-mask" style={{ zIndex: 99995 }} data-testid="intro-overlay">
        <div className="cg-modal" style={{ background: 'linear-gradient(180deg, #131b30, #090d19)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ color: '#fde68a', fontSize: '0.8rem', letterSpacing: '0.15em' }}>✦ 牌桌剧情 · {OPPONENTS[intro.opponentIndex].hostTitle}</span>
            <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{intro.idx + 1} / {intro.lines.length}</span>
          </div>
          <h3 className="cg-modal-title">{OPPONENTS[intro.opponentIndex].hostName}</h3>
          <div className="cg-dialog-box">
            {speakerImg(line.speaker) && <img src={speakerImg(line.speaker)} alt={meta.name} />}
            <div>
              <div className="cg-dialog-speaker" style={{ color: meta.color }}>{meta.name}</div>
              <p className="cg-dialog-text">{line.text}</p>
            </div>
          </div>
          <div style={{ fontSize: '0.78rem', color: '#a8b3c7', background: 'rgba(240,185,41,0.07)', padding: '9px 12px', borderRadius: 10, marginBottom: 14, lineHeight: 1.6 }}>
            <Trophy size={13} style={{ verticalAlign: -2, marginRight: 4, color: '#fbbf24' }} />
            {OPPONENTS[intro.opponentIndex].rewardDesc}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <button className="cg-btn cg-btn-ghost" onClick={() => beginMatch(intro.opponentIndex)} data-testid="intro-skip-btn">
              <SkipForward size={14} /> 跳过对话 · 直接抽牌开局
            </button>
            <button
              className="cg-btn cg-btn-gold"
              data-testid="intro-next-btn"
              onClick={() => {
                audio.flip();
                if (intro.idx + 1 < intro.lines.length) setIntro({ ...intro, idx: intro.idx + 1 });
                else beginMatch(intro.opponentIndex);
              }}
            >
              {intro.idx + 1 < intro.lines.length ? '继续对话' : '抽牌开局！'} <ChevronRight size={15} />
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
      <div className="cg-modal-mask" data-testid="rules-modal" onClick={() => setRulesOpen(false)}>
        <div className="cg-modal" onClick={(e) => e.stopPropagation()}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="cg-modal-title">📜 星月牌馆规则与高等元素论</h3>
            <button className="cg-btn cg-btn-ghost" onClick={() => setRulesOpen(false)}><X size={16} /></button>
          </div>
          <div className="cg-modal-sub">灵感源自米哈游《原神》「七圣召唤」，融入《幻界书库》星月元素反应与「爆发只耗能量」的爽快规则。</div>
          <div className="cg-rules-grid">
            <div className="cg-rule-card"><b>🎲 元素骰与万能星彩骰</b>每轮开始双方各掷 8 枚元素骰。普攻需「1 枚本系骰 + 2 枚任意骰」，战技需「2 枚本系骰 + 1 枚任意骰」。<b style={{ display: 'inline', color: '#fde047' }}>万能星彩骰（✦）</b>可替代任何元素骰！</div>
            <div className="cg-rule-card"><b>⚡ 元素爆发只消耗能量！</b>普攻回复 1 点能量、战技回复 2 点、受击回复 1 点（上限 3）。能量满后点击大招按钮<b>无需消耗任何元素骰</b>，立即释放高伤爆发并播放专属特写！</div>
            <div className="cg-rule-card"><b>🔄 交替行动与「快速行动」</b>双方轮流执行动作：打普通行动（普攻/战技/爆发/普通切人/普通手牌）后轮到对方；若对方已「结束回合」，你可以一直行动到自己也结束。<b style={{ display: 'inline', color: '#5eead4' }}>⚡快速行动</b>牌和元素调和<b>不交换行动权</b>！</div>
            <div className="cg-rule-card"><b>🔄 免费重投与元素调和</b>每轮有 1 次免费重投：点选骰子托盘中不满意的骰子，再点「重投选中骰」。若还缺本系骰，可点手牌→「元素调和」：弃掉该手牌把骰子变成当前前台角色的元素（每轮限 2 次，快速行动）。</div>
            <div className="cg-rule-card"><b>🛡 生命、护盾与能量</b>伤害优先扣护盾再扣生命；有护盾时梅普露还能减伤 1。受击获得能量方便反打大招。一名角色倒下时，下一名存活队友<b>免费自动登场</b>；三人全灭即输掉对局！</div>
            <div className="cg-rule-card"><b>❄ 冻结与碎冰</b>水 + 冰触发「冻结」：目标无法普攻/战技/爆发（可花 1 骰切到后台或用松饼解冻）。受到非水/非冰攻击时触发<b style={{ display: 'inline' }}>碎冰 +2 伤害</b>并解除冻结。切换角色或回能是反制冻结的关键！</div>
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#fde68a', marginTop: 8 }}>✦ 牌桌元素反应速查表（基于七元素反应模块）</div>
          <table className="cg-react-table">
            <thead><tr><th>反应</th><th>触发组合</th><th>牌桌效果</th></tr></thead>
            <tbody>
              <tr><td style={{ color: '#7dd3fc' }}>蒸发 / 融化</td><td>水↔火 / 火↔冰</td><td>增幅倍率：水打火、火打冰为 2.0 倍；反向为 1.5 倍（受元素精通额外加成）</td></tr>
              <tr><td style={{ color: '#f87171' }}>超载</td><td>火 + 雷</td><td>伤害 +2，并引发爆炸把敌方前台<b>强制击退换到下一名队友</b></td></tr>
              <tr><td style={{ color: '#a5f3fc' }}>超导</td><td>冰 + 雷</td><td>本次伤害 +1，并对敌方所有存活后台各造成 2 点寒冰余波</td></tr>
              <tr><td style={{ color: '#c084fc' }}>感电</td><td>水 + 雷</td><td>本次伤害 +1，雷链弹跳所有后台各 1 伤，并保留雷附着供连锁</td></tr>
              <tr><td style={{ color: '#67e8f9' }}>冻结</td><td>水 + 冰</td><td>目标冻结无法攻击，需切人、松饼解冻或吃碎冰</td></tr>
              <tr><td style={{ color: '#5eead4' }}>扩散</td><td>风 + 火/水/雷/冰</td><td>本次 +1，并把敌方前台的元素传染附着给所有存活后台（各受 1 伤）</td></tr>
              <tr><td style={{ color: '#fde047' }}>结晶</td><td>岩 + 火/水/雷/冰</td><td>本次 +1，并为攻击方前台角色凝成 2 点护盾</td></tr>
              <tr><td style={{ color: '#d8b4fe' }}>原激化 / 燃烧 / 绽放</td><td>草（孢子瓶/毒汤）+ 雷 / 火 / 水</td><td>原激化挂「激化域」使下次雷/草 +2；燃烧 +1 挂火；绽放草原核爆裂 +2</td></tr>
            </tbody>
          </table>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
            <button className="cg-btn cg-btn-gold" onClick={() => setRulesOpen(false)}>明白了，上桌决斗！</button>
          </div>
        </div>
      </div>
    );
  };

  // Result & Pack reveal modal
  const renderResult = () => {
    if (!resultInfo || !snap || cutin) return null;
    const isWin = resultInfo.winner === 'player';
    const myS = snap.player;
    const rewardIds = resultInfo.rewardIds;
    const allFlipped = rewardIds.length > 0 && rewardIds.every((_, i) => flipped[i]);

    return (
      <div className="cg-modal-mask" data-testid="result-modal">
        <div className="cg-modal cg-result-wrap cg-result-modal">
          <div style={{ fontSize: '0.8rem', letterSpacing: '0.24em', color: isWin ? '#fde68a' : '#94a3b8' }}>
            {isWin ? '✦ DUEL VICTORY · 对局胜利 ✦' : 'DUEL DEFEAT · 惜败'}
          </div>
          <div className="cg-result-title" style={{ color: isWin ? '#fde047' : '#94a3b8' }} data-testid="result-title">
            {isWin ? '星 辰 加 冕' : '魔 力 暂 竭'}
          </div>
          <div style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>{snap.endReason} · 历时 {snap.round} 轮</div>

          <div className="cg-result-stats">
            <div className="cg-rstat"><b>{myS.totalDamageDealt}</b><span>累计伤害</span></div>
            <div className="cg-rstat"><b>{myS.reactionsTriggered}</b><span>触发元素反应</span></div>
            <div className="cg-rstat"><b>{myS.cardsPlayed}</b><span>打出手牌</span></div>
            <div className="cg-rstat"><b>{snap.round}</b><span>对局轮数</span></div>
          </div>

          {/* Post-game character lines */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'left', marginBottom: 14 }}>
            {resultInfo.lines.slice(0, 2).map((l, i) => {
              const meta = SPEAKER_META[l.speaker] || SPEAKER_META.narrator;
              return (
                <div key={i} className="cg-dialog-box" style={{ marginBottom: 0, padding: 10 }}>
                  {speakerImg(l.speaker) && <img src={speakerImg(l.speaker)} alt={meta.name} style={{ width: 50, height: 50 }} />}
                  <div>
                    <div className="cg-dialog-speaker" style={{ color: meta.color, fontSize: '0.82rem', marginBottom: 3 }}>{meta.name}</div>
                    <p className="cg-dialog-text" style={{ fontSize: '0.8rem', lineHeight: 1.6 }}>{l.text}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {rewardIds.length > 0 && (
            <div style={{ borderTop: '1px dashed rgba(240,185,41,0.35)', paddingTop: 12 }}>
              <div style={{ fontFamily: 'var(--cg-serif)', fontSize: '1.1rem', color: '#fde68a', fontWeight: 800 }}>
                ✦ 传说卡包开启 · 新角色解锁 ✦
              </div>
              <div style={{ fontSize: '0.78rem', color: '#cbd5e1', marginTop: 4 }}>点击金色卡背翻开你的专属角色卡（永久保存至本地收藏）</div>
              <div className="cg-pack-stage" data-testid="pack-stage">
                {rewardIds.map((cid, i) => {
                  const cd = CHARACTERS[cid];
                  return (
                    <button
                      key={cid}
                      type="button"
                      data-testid={`pack-card-${i}`}
                      className={`cg-pack-card ${flipped[i] ? 'is-flipped' : ''}`}
                      onClick={() => {
                        audio.packReveal();
                        setFlipped((prev) => prev.map((v, k) => (k === i ? true : v)));
                      }}
                    >
                      <div className="cg-pack-face cg-pack-back">
                        <div className="cg-pack-back-star">✦</div>
                        <div className="cg-pack-back-label">星月秘藏</div>
                        <div style={{ fontSize: '0.7rem', color: '#c4b5fd' }}>点击翻开</div>
                      </div>
                      <div className="cg-pack-face cg-pack-front">
                        <span className="cg-new-ribbon">NEW</span>
                        <img src={assetUrl(cd.art)} alt={cd.name} />
                        <div className="cg-pack-front-foot">
                          {cd.name} · {ELEMENTS[cd.elem].name}
                          <small>{cd.title}</small>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {!allFlipped && (
                <button className="cg-btn cg-btn-gold" onClick={() => { audio.packReveal(); setFlipped(rewardIds.map(() => true)); }} data-testid="pack-flip-all">
                  <Star size={14} /> 一键翻开全部卡牌
                </button>
              )}
              {allFlipped && (
                <div style={{ color: '#4ade80', fontWeight: 700, fontSize: '0.88rem' }}>
                  ✓ 已获得 {rewardIds.map((id) => CHARACTERS[id].name).join(' 与 ')}！已自动加入可用角色池。
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
            {rewardIds.length > 0 && allFlipped && (
              <button
                className="cg-btn cg-btn-gold"
                onClick={() => {
                  // Auto-put new characters into team so player can try them right away
                  const others = teamRef.current.filter((id) => !rewardIds.includes(id));
                  const merged = [...rewardIds, ...others].slice(0, 3);
                  teamRef.current = merged; setTeam(merged); saveJson(LS_TEAM, merged);
                  backToLobby();
                }}
                data-testid="result-use-new"
              >
                <Sparkles size={15} /> 用新角色编入小队并返回大厅
              </button>
            )}
            <button className="cg-btn cg-btn-gold" onClick={() => beginMatch(snap.opponentIndex)} data-testid="result-rematch">
              <RotateCcw size={14} /> 再来一局
            </button>
            <button className="cg-btn cg-btn-ghost" onClick={backToLobby} data-testid="result-lobby-btn">返回牌馆大厅</button>
            <button className="cg-btn cg-btn-ghost" onClick={closeAll}>关闭牌馆</button>
          </div>
        </div>
      </div>
    );
  };

  const modalOpenInside = rulesOpen || !!intro || !!resultInfo || screen === 'match';
  // Prevent Phaser from reacting to Space / pointer when this portal is up (Home.tsx also tracks cardsOpen).
  void modalOpenInside;

  return createPortal(
    <div className="cg-root" data-testid="card-game-root" data-screen={screen}>
      <div className="cg-cosmos">
        <div className="cg-cosmos-bg" style={{ backgroundImage: `url(${bgArt})` }} />
        <div className="cg-cosmos-tint" />
        {renderRingSvg('')}
        {renderRingSvg('inner')}
        <div className="cg-stars">
          {stars.map((s, i) => <span key={i} className="cg-star-dot" style={{ left: s.left, top: s.top, animationDelay: s.delay }} />)}
        </div>
      </div>

      {screen === 'lobby' ? renderLobby() : renderMatch()}
      {renderIntro()}
      {renderRules()}
      {renderResult()}

      {/* Burst Ultimate Cinematic Cutin */}
      {cutin && (
        <div className="cg-cutin" style={{ ['--bc' as string]: cutin.color }} onClick={() => setCutin(null)} data-testid="burst-cutin">
          <div className="cg-cutin-bg" />
          <div className="cg-cutin-beams" />
          <div className="cg-cutin-ring">
            <svg viewBox="0 0 200 200" width="100%" height="100%" fill="none" stroke="currentColor" strokeWidth="0.7">
              <circle cx="100" cy="100" r="92" /><circle cx="100" cy="100" r="84" strokeDasharray="3 3" />
              <circle cx="100" cy="100" r="66" />
              <polygon points="100,12 176,144 24,144" strokeWidth="1" />
              <polygon points="100,188 176,56 24,56" strokeWidth="1" />
            </svg>
          </div>
          <img className="cg-cutin-art" src={assetUrl(cutin.art)} alt={CHARACTERS[cutin.charId].name} />
          <div className="cg-cutin-letterbox top" />
          <div className="cg-cutin-letterbox bottom" />
          <div className="cg-cutin-text">
            <div className="cg-cutin-eyebrow">✦ 元素爆发 · {cutin.sideLabel}{CHARACTERS[cutin.charId].title}</div>
            <div className="cg-cutin-skill">{cutin.name}</div>
            <div className="cg-cutin-quote">「{cutin.quote}」</div>
          </div>
          <div className="cg-cutin-skip">点击任意处跳过 ▸</div>
        </div>
      )}
    </div>,
    document.body,
  );
};
