import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Sparkles, Layers, Dices, Swords, Trophy, Puzzle, BookOpen, HelpCircle,
  Coins, Heart, Shield, Zap, RefreshCw, Lock, Unlock, Play, FastForward,
  Volume2, VolumeX, Grid3x3, ArrowDownToLine, Copy, Download, ChevronRight,
} from 'lucide-react';
import { assetUrl } from '../game/config';
import { speakerImg } from '../components/GameIcons';
import {
  AC_UNITS, AC_UNIT_MAP, AC_SYNERGIES, AC_FATE_PAIRS, AC_ITEMS, ITEM_MAP,
  COST_COLORS, XP_NEED, CAMPAIGN_STAGES, AC_PUZZLES, AC_INTRO_SCRIPT, AC_CHECK_EVENTS,
  defaultACSave, loadACSave, writeACSave, acTierBadge,
  type ACUnitId, type ACMetaSave,
} from './acData';
import {
  BOARD_PX, CELL, PAD, GRID_N, BENCH_SIZE,
  createRun, resetPuzzleState, rollShop, toggleLockShop, buyXp, findUnit, buyShopCard,
  sellUnit, placeUnit, moveToBench, autoDeployBest, equipItem, unequipItem, applyCheckOption,
  startBattle, stepBattle, advanceBattle, nextRoundPrep, computeSynergyList, computeFateLinks,
  autoMerge,
  type ACRunState, type ACRoundSummary,
} from './acEngine';
import { renderAcBoard } from './acRender';
import { acSfx, acSetMuted } from './acAudio';
import './ac.css';

interface AcDebugApi {
  getState: () => unknown;
  openMode: (mode: 'campaign' | 'ladder' | 'puzzle', puzzleId?: string) => void;
  buyShop: (slot: number) => { ok: boolean; reason?: string };
  reroll: () => boolean;
  buyXp: () => boolean;
  toggleLock: () => void;
  place: (uid: number, col: number, row: number) => { ok: boolean; reason?: string };
  moveToBench: (uid: number) => { ok: boolean; reason?: string };
  autoDeploy: () => number;
  sell: (uid: number) => boolean;
  equip: (uid: number, itemId: string) => { ok: boolean; crafted?: string; reason?: string };
  unequip: (uid: number, idx: number) => boolean;
  startBattle: () => { ok: boolean; reason?: string };
  step: (seconds: number) => void;
  nextRound: () => void;
  continueEndless: () => void;
  resetPuzzle: () => void;
  applyCheck: (eventId: string, optIdx: number) => unknown;
  grantGold: (n: number) => void;
  grantItems: (arr: string[]) => void;
  giveUnit: (unitId: ACUnitId, star?: 1 | 2 | 3) => number | null;
  selectUnit: (uid: number | null) => void;
  closeAc: () => void;
}

declare global {
  interface Window { __acDebug?: AcDebugApi; }
}

function snapshotState(view: string, r: ACRunState, save: ACMetaSave) {
  const b = r.battle;
  const syn = computeSynergyList(r.board.map((p) => p.unit.unitId)).map((s) => ({ id: s.def.id, count: s.count, activeTier: s.activeTier, active: s.active, nextTh: s.nextTh }));
  const fate = computeFateLinks(r.board.map((p) => p.unit.unitId)).map((f) => ({ id: f.id, name: f.name }));
  return JSON.parse(JSON.stringify({
    view, mode: r.mode, puzzleId: r.puzzleId, phase: r.phase, round: r.round, hp: r.hp, maxHp: r.maxHp,
    gold: r.gold, level: r.level, xp: r.xp, xpNeed: XP_NEED[r.level] || 0,
    ladderScore: r.ladderScore,
    boardCount: r.board.length, board: r.board, bench: r.bench, shop: r.shop, shopLocked: r.shopLocked,
    itemsBag: r.itemsBag, synergies: syn, fateLinks: fate, checkCharges: r.checkCharges,
    activeBuffs: r.activeBuffs, lastMergeText: r.lastMergeText,
    opponent: { name: r.opponentName, title: r.opponentTitle, enemies: r.previewEnemies },
    lastBattleSummary: r.lastBattleSummary, lastCheckResult: r.lastCheckResult, endlessAfterWin: r.endlessAfterWin,
    battle: b ? { phase: b.phase, time: b.time, limit: b.limit, winner: b.winner, overtime: b.overtime, cutin: b.cutin, aliveP: b.units.filter((u) => u.team === 0 && u.hp > 0).length, aliveE: b.units.filter((u) => u.team === 1 && u.hp > 0).length } : null,
    save,
  }));
}

export const AcGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<ACMetaSave>(() => loadACSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [view, setView] = useState<'home' | 'play'>('home');
  const viewRef = useRef(view);
  viewRef.current = view;

  const runRef = useRef<ACRunState>(createRun({ mode: 'campaign', seed: 20261225 }));
  const countedRef = useRef<Set<ACRunState>>(new Set());

  const [, setHudTick] = useState(0);
  const forceHud = useCallback(() => setHudTick((t) => t + 1), []);

  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  const [selectedUid, setSelectedUid] = useState<number | null>(null);
  const [selectedBagItem, setSelectedBagItem] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [showHelp, setShowHelp] = useState(false);
  const [showCheck, setShowCheck] = useState(false);
  const [checkEventId, setCheckEventId] = useState('chk_bridge');
  const [showIntro, setShowIntro] = useState(false);
  const [introIdx, setIntroIdx] = useState(0);
  const [codexFilter, setCodexFilter] = useState<number | 'all'>('all');
  const [synDetailId, setSynDetailId] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);
  const [puzzleHintOpen, setPuzzleHintOpen] = useState(false);
  const [deckInput, setDeckInput] = useState(save.savedDeckCode || '');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const optsRef = useRef({ time: 0, selectedUid, selectedBagItem, hoverCell, dragUnitUid: null as number | null });
  optsRef.current = { ...optsRef.current, selectedUid, selectedBagItem, hoverCell };

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // 存档同步
  const persistProgress = useCallback((r: ACRunState) => {
    const cur = { ...saveRef.current };
    let changed = false;
    if (r.mode === 'campaign') {
      const bestR = r.phase === 'victory' ? CAMPAIGN_STAGES.length : (r.round > CAMPAIGN_STAGES.length || r.lastBattleSummary?.win ? r.round : r.round - 1);
      if (bestR > cur.bestCampaignRound) { cur.bestCampaignRound = bestR; changed = true; }
      if ((r.phase === 'victory' || (r.round >= CAMPAIGN_STAGES.length && r.lastBattleSummary?.win)) && !cur.campaignCleared) { cur.campaignCleared = true; changed = true; }
    }
    if (r.mode === 'ladder') {
      if (r.ladderScore !== cur.ladderScore) { cur.ladderScore = r.ladderScore; changed = true; }
      if (r.ladderScore > cur.ladderBestScore) { cur.ladderBestScore = r.ladderScore; changed = true; }
    }
    if (r.streak > cur.bestStreak) { cur.bestStreak = r.streak; changed = true; }
    if (r.mode === 'puzzle' && r.puzzleId && r.phase === 'reward' && r.lastBattleSummary?.win && !cur.puzzlesCleared.includes(r.puzzleId)) {
      cur.puzzlesCleared = [...cur.puzzlesCleared, r.puzzleId];
      changed = true;
    }
    if ((r.phase === 'gameover' || r.phase === 'victory') && !countedRef.current.has(r)) {
      countedRef.current.add(r);
      cur.runsPlayed += 1;
      if (r.phase === 'victory') cur.runsWon += 1;
      changed = true;
    }
    if (changed) { setSave(cur); writeACSave(cur); }
  }, []);

  const startMode = useCallback((mode: 'campaign' | 'ladder' | 'puzzle', puzzleId?: string) => {
    const curSave = loadACSave();
    const r = createRun({
      mode,
      puzzleId: mode === 'puzzle' ? (puzzleId || 'pz_merge') : undefined,
      ladderScore: mode === 'ladder' ? (curSave.ladderScore || 1000) : undefined,
    });
    runRef.current = r;
    setSelectedUid(null);
    setSelectedBagItem(null);
    setPuzzleHintOpen(false);
    setShowCheck(false);
    setDeckInput(curSave.savedDeckCode || '');
    setView('play');
    viewRef.current = 'play';
    forceHud();
  }, [forceHud]);

  // 主循环：战斗推进与画布渲染
  useEffect(() => {
    if (view !== 'play') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let animTime = 0;
    let frameNo = 0;
    let prevPhase = runRef.current.phase;

    const loop = (now: number) => {
      const dt = Math.min(0.12, Math.max(0, (now - last) / 1000));
      last = now;
      animTime += dt;
      const r = runRef.current;

      if (r.phase === 'battle' && r.battle) {
        const stepDt = 1 / 60;
        acc += dt * (speedRef.current === 2 ? 2 : 1);
        let steps = 0;
        while (acc >= stepDt && steps < 14 && r.phase === 'battle') {
          stepBattle(r, stepDt);
          acc -= stepDt;
          steps++;
        }
        if (prevPhase === 'battle' && r.phase !== 'battle') {
          persistProgress(r);
          if (r.phase === 'victory') acSfx.victory();
          else if (r.lastBattleSummary?.win) acSfx.win();
          else acSfx.lose();
        }
        prevPhase = r.phase;
        frameNo++;
        if (frameNo % 5 === 0 || r.phase !== 'battle') forceHud();
      } else {
        prevPhase = r.phase;
      }

      optsRef.current.time = animTime;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderAcBoard(ctx, r, optsRef.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [view, forceHud, persistProgress]);

  // 键盘快捷键（捕获阶段拦截，避免穿透到主游戏）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (showIntro) { setShowIntro(false); return; }
        if (showCheck) { setShowCheck(false); return; }
        if (showHelp) { setShowHelp(false); return; }
        if (synDetailId) { setSynDetailId(null); return; }
        onClose();
        return;
      }
      if (viewRef.current !== 'play') return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const r = runRef.current;
      if ((e.code === 'KeyD' || e.key === 'd' || e.key === 'D') && r.phase === 'prep' && r.mode !== 'puzzle' && !showHelp && !showCheck) {
        if (rollShop(r, true)) { acSfx.reroll(); forceHud(); }
        else showToast('金币不足（刷新需 2 金币）');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, showIntro, showCheck, showHelp, synDetailId, forceHud, showToast]);

  // 调试接口
  useEffect(() => {
    const api: AcDebugApi = {
      getState: () => snapshotState(viewRef.current, runRef.current, saveRef.current),
      openMode: (mode, puzzleId) => startMode(mode, puzzleId),
      buyShop: (slot) => { const res = buyShopCard(runRef.current, slot); if (res.ok) acSfx.buy(); forceHud(); return res; },
      reroll: () => { const ok = rollShop(runRef.current, true); forceHud(); return ok; },
      buyXp: () => { const ok = buyXp(runRef.current); forceHud(); return ok; },
      toggleLock: () => { toggleLockShop(runRef.current); forceHud(); },
      place: (uid, col, row) => { const res = placeUnit(runRef.current, uid, col, row); forceHud(); return res; },
      moveToBench: (uid) => { const res = moveToBench(runRef.current, uid); forceHud(); return res; },
      autoDeploy: () => { const n = autoDeployBest(runRef.current); forceHud(); return n; },
      sell: (uid) => { const ok = sellUnit(runRef.current, uid); forceHud(); return ok; },
      equip: (uid, itemId) => { const res = equipItem(runRef.current, uid, itemId); forceHud(); return res; },
      unequip: (uid, idx) => { const ok = unequipItem(runRef.current, uid, idx); forceHud(); return ok; },
      startBattle: () => { const res = startBattle(runRef.current); forceHud(); return res; },
      step: (seconds) => { advanceBattle(runRef.current, seconds); persistProgress(runRef.current); forceHud(); },
      nextRound: () => { nextRoundPrep(runRef.current); persistProgress(runRef.current); forceHud(); },
      continueEndless: () => {
        const r = runRef.current;
        r.endlessAfterWin = true; r.phase = 'reward';
        nextRoundPrep(r); persistProgress(r); forceHud();
      },
      resetPuzzle: () => { runRef.current = resetPuzzleState(runRef.current); setSelectedUid(null); setSelectedBagItem(null); forceHud(); },
      applyCheck: (eventId, optIdx) => { const res = applyCheckOption(runRef.current, eventId, optIdx); forceHud(); return res; },
      grantGold: (n) => { runRef.current.gold += n; forceHud(); },
      grantItems: (arr) => { runRef.current.itemsBag.push(...arr); forceHud(); },
      giveUnit: (unitId, star = 1) => {
        const rr = runRef.current;
        const bi = rr.bench.findIndex((x) => !x);
        if (bi < 0) return null;
        const uid = rr.nextUid++;
        rr.bench[bi] = { uid, unitId, star, items: [] };
        autoMerge(rr);
        forceHud();
        return uid;
      },
      selectUnit: (uid) => setSelectedUid(uid),
      closeAc: () => onClose(),
    };
    window.__acDebug = api;
    return () => { if (window.__acDebug === api) delete window.__acDebug; };
  }, [startMode, forceHud, persistProgress, onClose]);

  // 棋盘指针交互：点选 + 拖拽双支持 + 背包直接穿装备
  const canvasCellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * BOARD_PX;
    const y = ((e.clientY - rect.top) / rect.height) * BOARD_PX;
    return { col: Math.floor((x - PAD) / CELL), row: Math.floor((y - PAD) / CELL) };
  };
  const dragRef = useRef<{ uid: number; startCol: number; startRow: number; startX: number; startY: number; moved: boolean } | null>(null);

  const onCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = runRef.current;
    if (r.phase !== 'prep') return;
    const { col, row } = canvasCellFromEvent(e);
    const p = r.board.find((x) => x.col === col && x.row === row);
    if (p && row >= 4 && row < GRID_N) {
      // 若手上有背包丝线且点击的是我方棋子 → 直接穿戴！
      if (selectedBagItem) {
        const res = equipItem(r, p.unit.uid, selectedBagItem);
        if (res.ok) {
          acSfx.equip();
          showToast(res.crafted ? `✦ 编织成功：【${ITEM_MAP[res.crafted].name}】！` : `已为 ${AC_UNIT_MAP[p.unit.unitId].name} 穿戴丝线`);
          setSelectedUid(p.unit.uid);
          setSelectedBagItem(null);
        } else showToast(res.reason || '无法穿戴');
        forceHud();
        return;
      }
      setSelectedUid(p.unit.uid);
      dragRef.current = { uid: p.unit.uid, startCol: col, startRow: row, startX: e.clientX, startY: e.clientY, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else if (selectedUid !== null && row >= 4 && row < GRID_N && col >= 0 && col < GRID_N) {
      // 点选备战席棋子后点击空格 → 上阵；点选棋盘棋子后点击空格 → 移动
      const res = placeUnit(r, selectedUid, col, row);
      if (res.ok) {
        acSfx.click();
        setSelectedBagItem(null);
      } else showToast(res.reason || '无法放置到此格');
      forceHud();
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { col, row } = canvasCellFromEvent(e);
    setHoverCell(col >= 0 && col < GRID_N && row >= 0 && row < GRID_N ? { col, row } : null);
    if (dragRef.current) {
      if (Math.hypot(e.clientX - dragRef.current.startX, e.clientY - dragRef.current.startY) > 10) dragRef.current.moved = true;
      dragRef.current.uid = dragRef.current.uid;
      optsRef.current.dragUnitUid = dragRef.current.uid;
    }
  };

  const onCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    optsRef.current.dragUnitUid = null;
    dragRef.current = null;
    if (!d) return;
    const { col, row } = canvasCellFromEvent(e);
    if (d.moved && col >= 0 && col < GRID_N && row >= 4 && row < GRID_N && (col !== d.startCol || row !== d.startRow)) {
      const r = runRef.current;
      const res = placeUnit(r, d.uid, col, row);
      if (res.ok) acSfx.click(); else showToast(res.reason || '无法移动');
      forceHud();
    }
  };

  const r = runRef.current;
  const isPuzzle = r.mode === 'puzzle';
  const puzzleDef = AC_PUZZLES.find((p) => p.id === r.puzzleId) || AC_PUZZLES[0];
  const stageDef = r.mode === 'campaign' ? (CAMPAIGN_STAGES[r.round - 1] || null) : null;

  // 羁绊与因缘
  const boardIds = r.board.map((p) => p.unit.unitId);
  const synList = computeSynergyList(boardIds);
  const activeSynCount = synList.filter((s) => s.active).length;
  const fateList = AC_FATE_PAIRS.map((fp) => ({ ...fp, active: computeFateLinks(boardIds).some((x) => x.id === fp.id) }));
  const activeFateCount = fateList.filter((f) => f.active).length;

  // 选中棋子详情
  const selFound = selectedUid !== null ? findUnit(r, selectedUid) : null;
  const selUnit = selFound?.unit || null;
  const selDef = selUnit ? AC_UNIT_MAP[selUnit.unitId] : null;

  const handleBuySlot = (slot: number) => {
    const res = buyShopCard(r, slot);
    if (res.ok) {
      if (r.lastMergeText && r.lastMergeText.includes('升星') && r.log[0]?.includes('升星')) acSfx.merge(); else acSfx.buy();
    } else showToast(res.reason || '购买失败');
    forceHud();
  };

  const handleStartBattle = () => {
    const res = startBattle(r);
    if (res.ok) {
      setSelectedBagItem(null);
      acSfx.start();
      forceHud();
    } else showToast(res.reason || '无法开战');
  };

  const handleNextRound = () => {
    nextRoundPrep(r);
    persistProgress(r);
    setSelectedBagItem(null);
    setSelectedUid(null);
    acSfx.click();
    forceHud();
  };

  const handleContinueEndless = () => {
    r.endlessAfterWin = true;
    r.phase = 'reward';
    nextRoundPrep(r);
    persistProgress(r);
    acSfx.start();
    forceHud();
  };

  const handleResetPuzzle = () => {
    runRef.current = resetPuzzleState(r);
    setSelectedUid(null);
    setSelectedBagItem(null);
    setPuzzleHintOpen(false);
    acSfx.click();
    forceHud();
  };

  const openCheckModal = () => {
    if (r.checkCharges <= 0) { showToast('本阶段因缘检定次数已用完（每 3 回合恢复 1 次）'); return; }
    const evId = (r.round + r.checkCharges) % 2 === 0 ? 'chk_bridge' : 'chk_fairy';
    setCheckEventId(evId);
    r.lastCheckResult = null;
    setShowCheck(true);
    acSfx.click();
    forceHud();
  };
  const activeCheckEvent = AC_CHECK_EVENTS.find((e) => e.id === checkEventId) || AC_CHECK_EVENTS[0];

  const handleCheckOpt = (optIdx: number) => {
    const res = applyCheckOption(r, checkEventId, optIdx);
    if (res) {
      acSfx.dice();
      if (res.success) window.setTimeout(() => acSfx.merge(), 320);
    }
    forceHud();
  };

  // 阵容码导出/导入
  const exportDeckCode = () => {
    const compact = r.board.map((p) => [p.unit.unitId, p.unit.star, p.col, p.row]);
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    setDeckInput(code);
    const next = { ...saveRef.current, savedDeckCode: code };
    setSave(next); writeACSave(next);
    try { void navigator.clipboard?.writeText(code); } catch { /* ignore */ }
    acSfx.click();
    showToast('当前阵容码已生成并保存！可复制分享给好友');
  };

  const importDeckCode = () => {
    try {
      const raw = JSON.parse(decodeURIComponent(escape(atob(deckInput.trim())))) as [ACUnitId, number, number, number][];
      if (!Array.isArray(raw) || raw.length === 0) throw new Error('empty');
      const rr = runRef.current;
      if (rr.phase !== 'prep') { showToast('请在准备阶段导入阵容'); return; }
      // 清空现有布阵回备战席（可腾位）
      let placedCount = 0;
      for (const [uidStr, star, col, row] of raw) {
        const unitId = uidStr as ACUnitId;
        if (!AC_UNIT_MAP[unitId]) continue;
        // 查找已有同名同星棋子
        let cand = rr.board.find((p) => p.unit.unitId === unitId && p.unit.star === star);
        let onBoardAlready = true;
        if (!cand) {
          const bi = rr.bench.findIndex((b) => b && b.unitId === unitId && b.star === star);
          if (bi >= 0) { cand = { col: -1, row: -1, unit: rr.bench[bi]! }; onBoardAlready = false; }
        }
        if (!cand) {
          const cost = AC_UNIT_MAP[unitId].cost;
          if (rr.gold >= cost) {
            rr.gold -= cost;
            const inst = { uid: rr.nextUid++, unitId, star: (star === 2 || star === 3 ? star : 1) as 1 | 2 | 3, items: [] };
            rr.bench[rr.bench.findIndex((x) => !x)] = inst;
            cand = { col: -1, row: -1, unit: inst };
            onBoardAlready = false;
          }
        }
        if (cand) {
          if (!onBoardAlready) {
            const bi = rr.bench.findIndex((b) => b && b.uid === cand!.unit.uid);
            const targetOcc = rr.board.find((p) => p.col === col && p.row === row && p.unit.uid !== cand!.unit.uid);
            if (targetOcc && !onBoardAlready) continue;
            if (bi >= 0) rr.bench[bi] = null;
            rr.board = rr.board.filter((p) => p.unit.uid !== cand!.unit.uid);
            if (rr.board.length < rr.level || targetOcc) {
              rr.board.push({ col, row, unit: cand.unit });
              placedCount++;
            } else if (bi >= 0) rr.bench[bi] = cand.unit;
          } else {
            cand.col = col; cand.row = row;
            placedCount++;
          }
        }
      }
      acSfx.merge();
      showToast(`阵容码解析成功，已就位 ${placedCount} 名棋子（金币不足或未拥有的棋子会自动跳过）`);
      forceHud();
    } catch {
      showToast('阵容码无效，请粘贴完整的阵容码字符串');
    }
  };

  const tierBadge = acTierBadge(save.ladderScore);
  const shopSynergyPreview = (uid: ACUnitId) => {
    const u = AC_UNIT_MAP[uid];
    const others = boardIds.filter((id) => id !== uid);
    const synBefore = computeSynergyList(others);
    const synAfter = computeSynergyList([...others, uid]);
    for (const sa of synAfter) {
      if (sa.count > (synBefore.find((b) => b.def.id === sa.def.id)?.count || 0) && sa.active) return `✦ 可激活【${sa.def.id}】`;
    }
    return null;
  };

  const root = (
    <div className="acg-root" data-testid="ac-root" data-view={view}>
      {view === 'home' ? (
        <div className="acg-home">
          <div className="acg-home-top">
            <div className="acg-eyebrow"><Layers size={15} /> HONKAI NEXUS ANIMA INSPIRED · 因缘精灵自走棋</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="acg-btn" onClick={() => { setIntroIdx(0); setShowIntro(true); }} data-testid="ac-intro-btn"><Sparkles size={15} /> 序章剧情</button>
              <button className="acg-btn" onClick={() => setShowHelp(true)} data-testid="ac-help-btn-home"><HelpCircle size={15} /> 玩法指南</button>
              <button className="acg-btn" onClick={() => { const m = !muted; setMuted(m); acSetMuted(m); }} data-testid="ac-mute-btn">{muted ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>
              <button className="acg-btn" onClick={onClose} title="关闭" data-testid="ac-close-home"><X size={18} /></button>
            </div>
          </div>

          <div className="acg-hero">
            <div className="acg-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/ac_key.jpg')})` }} />
            <div className="acg-hero-shade" />
            <div className="acg-hero-body">
              <div className="acg-eyebrow">8×8 星盘棋盘 · 元理与特性羁绊 · 因缘丝线编织</div>
              <h1 className="acg-hero-title">因缘星盘 · 心象自走棋</h1>
              <div className="acg-hero-sub">
                当《崩坏：因缘精灵》的捉宠自走棋与 CRPG 房车冒险，遇上伊蕾娜、芙莉莲、桐人、梅普露与周元夭夭——20 名心象棋子、5 大元理 × 5 大特性、7 组专属「因缘丝线」羁绊连线、8 种装备编织神器！经营金币利息、D 牌追三星、激活双人因缘奥义，或者去「因缘斗技场」冲击宗师段位、在「残局解谜」里一子定乾坤！
              </div>
              <div className="acg-hero-actions">
                <button className="acg-btn gold" onClick={() => startMode('campaign')} data-testid="ac-hero-campaign"><Play size={16} /> 开启位面旅途</button>
                <button className="acg-btn purple" onClick={() => startMode('ladder')} data-testid="ac-hero-ladder"><Trophy size={16} /> 进入因缘斗技场</button>
                <span className="acg-pill" data-testid="ac-tier-badge" style={{ borderColor: tierBadge.color, color: tierBadge.color }}>
                  {tierBadge.icon} {tierBadge.name} · {save.ladderScore} 分
                </span>
              </div>
            </div>
          </div>

          <div className="acg-section-title"><span>三大玩法模式</span><small>本地存档自动记录最高关卡 / 斗技场积分 / 残局通关 / 最高连胜</small></div>
          <div className="acg-modes">
            <div className="acg-mode-card">
              <h3><CompassIcon /> 位面旅途（PVE 十幕战役）</h3>
              <p>从幽禁星门苏醒的旅行者，在 10 幕专属剧情关卡中迎战魔物先锋、爆裂研究会、剑士公会与星穹秘术议会，终幕挑战「星环神权代行者」镜像议会！第 1～9 幕胜利直接推进下一幕，失利扣血继续旅途；第 10 幕为决战首领关，耗尽生命前击败即通关，通关后可继续无尽征途。</p>
              <p style={{ color: '#fbbf24', fontWeight: 700 }}>最高纪录：第 {save.bestCampaignRound} 幕 {save.campaignCleared ? '· 🏆 已通关十幕' : ''} · 最佳连胜 {save.bestStreak}</p>
              <button className="acg-btn gold" onClick={() => startMode('campaign')} data-testid="ac-mode-campaign">开始位面旅途 <ChevronRight size={15} /></button>
            </div>
            <div className="acg-mode-card" style={{ borderColor: 'rgba(251, 191, 36, 0.4)' }}>
              <h3><Trophy size={18} style={{ color: '#fbbf24' }} /> 因缘斗技场（排位积分）</h3>
              <p>致敬《崩坏：因缘精灵》官方段位玩法！模拟真实玩家流派对手——「六秘术星爆法核」「四剑士狂风快刀」「惠惠一炮清屏」「灵渊圣佑不死鸟」……对手强度随积分动态提升。获胜 +18～26 分、失利 -8 分，从青铜见习师一路冲上神格因缘宗师！</p>
              <p style={{ color: tierBadge.color, fontWeight: 700 }}>当前段位：{tierBadge.icon} {tierBadge.name}（{save.ladderScore} 分） · 历史最高 {save.ladderBestScore}</p>
              <button className="acg-btn purple" onClick={() => startMode('ladder')} data-testid="ac-mode-ladder">匹配斗技场对手 <ChevronRight size={15} /></button>
            </div>
            <div className="acg-mode-card" style={{ borderColor: 'rgba(56, 189, 248, 0.4)' }}>
              <h3><Puzzle size={18} style={{ color: '#38bdf8' }} /> 残局解谜（残局推演室）</h3>
              <p>固定棋盘与背包，无随机 D 牌干扰的纯策略残局！考验你是否真正理解「三合一升星与装备合成」「初始法力与先手法则」「4 人口上限下的羁绊取舍」。不拼运气，只拼脑子。</p>
              <p style={{ color: '#7dd3fc', fontWeight: 700 }}>破解进度：{save.puzzlesCleared.length} / {AC_PUZZLES.length}</p>
              <div style={{ fontSize: 11.5, color: '#94a3b8' }}>点击下方残局卡片直接挑战 ↓</div>
            </div>
          </div>

          <div className="acg-puzzles" style={{ marginTop: 12 }}>
            {AC_PUZZLES.map((pz, i) => {
              const cleared = save.puzzlesCleared.includes(pz.id);
              return (
                <div key={pz.id} className={`acg-pz-card ${cleared ? 'cleared' : ''}`} data-testid={`ac-puzzle-card-${pz.id}`}>
                  <h4>{cleared ? '🏅 ' : '🧩 '}{pz.name}</h4>
                  <p><b style={{ color: '#e2e8f0' }}>{pz.subtitle}</b><br />{pz.goal}</p>
                  <button className={`acg-btn ${cleared ? '' : 'cyan'}`} onClick={() => startMode('puzzle', pz.id)} data-testid={`ac-puzzle-pick-${pz.id}`}>
                    {cleared ? '再次推演' : `挑战残局 ${i + 1}`} <ChevronRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="acg-section-title"><span>心象与精灵图鉴（{AC_UNITS.length}）</span><small>点击费用筛选 · 元理 = 种族阵营，特性 = 职业定位</small></div>
          <div className="acg-codex-filter" data-testid="ac-codex-filter-bar">
            <button className={`acg-chip ${codexFilter === 'all' ? 'active' : ''}`} onClick={() => setCodexFilter('all')} data-testid="ac-codex-filter-all">全部</button>
            {[1, 2, 3, 4, 5].map((c) => (
              <button key={c} className={`acg-chip ${codexFilter === c ? 'active' : ''}`} style={{ color: COST_COLORS[c] }} onClick={() => setCodexFilter(c)} data-testid={`ac-codex-filter-${c}`}>{c} 费</button>
            ))}
          </div>
          <div className="acg-codex-grid" data-testid="ac-codex">
            {AC_UNITS.filter((u) => codexFilter === 'all' || u.cost === codexFilter).map((u) => (
              <div key={u.id} className="acg-unit-card" style={{ '--cost-c': COST_COLORS[u.cost] } as React.CSSProperties} data-testid={`ac-codex-unit-${u.id}`}>
                <div className="acg-unit-card-top">
                  <img className="acg-avatar" src={assetUrl(u.avatar)} alt={u.name} style={u.isMonster ? {} : { objectFit: 'cover' }} />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 14, color: '#f8fafc' }}>{u.name}</div>
                    <div style={{ fontSize: 11, color: COST_COLORS[u.cost], fontWeight: 700 }}>{'★'.repeat(u.cost)} {u.cost} 费 · {u.title}</div>
                    <div style={{ marginTop: 3 }}>
                      <span className="acg-tag" style={{ color: '#fde68a' }}>{u.yuanli}</span>
                      <span className="acg-tag" style={{ color: '#93c5fd' }}>{u.texing}</span>
                    </div>
                  </div>
                </div>
                <div className="acg-unit-card-body">
                  <div style={{ color: u.skill.color, fontWeight: 700, marginBottom: 3 }}>【{u.skill.name}】</div>
                  <div>{u.skill.desc}</div>
                  <div style={{ marginTop: 4, color: '#94a3b8', fontSize: 11 }}>HP {u.hp} · 攻击 {u.atk} · 射程 {u.range} 格{u.assassin ? ' · 刺客开局跳后排' : ''}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="acg-section-title"><span>元理与特性速查表</span><small>同名棋子只计 1 层羁绊（上场 3 只莎莉也只算 1 个「学院」！）</small></div>
          <div className="acg-syn-list" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}>
            {AC_SYNERGIES.map((s) => (
              <div key={s.id} className="acg-syn-item" style={{ '--syn-c': s.color, cursor: 'default' } as React.CSSProperties}>
                <b style={{ color: s.color }}>{s.name}</b>
                <div className="th" style={{ color: '#cbd5e1', lineHeight: 1.5 }}>
                  {s.thresholds.map((t, i) => <div key={t}>【{t} 人】{s.descs[i]}</div>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="acg-play">
          {/* 顶栏 */}
          <div className="acg-topbar">
            <div className="acg-stat-pills">
              <span className="acg-pill" data-testid="ac-hp-text" style={{ color: r.hp > 35 ? '#4ade80' : '#f87171' }}><Heart size={14} /> {r.hp} HP</span>
              {!isPuzzle && (
                <>
                  <span className="acg-pill" data-testid="ac-gold-text" style={{ color: '#fbbf24' }}><Coins size={14} /> {r.gold} 金 <small data-testid="ac-interest-text">下回合利息 +{Math.min(5, Math.floor(r.gold / 10))}</small></span>
                  <span className="acg-pill" data-testid="ac-level-text">Lv.{r.level} 人口 {r.board.length}/{r.level} {r.level < 9 ? <small>(经验 {r.xp}/{XP_NEED[r.level]})</small> : <small>MAX</small>}</span>
                </>
              )}
              <span className="acg-pill" data-testid="ac-round-text">{isPuzzle ? '残局推演' : r.mode === 'ladder' ? `斗技场第 ${r.round} 场` : `第 ${r.round} 幕`}{r.mode === 'ladder' ? ` · 积分 ${r.ladderScore}` : ''}</span>
              {!isPuzzle && <span className="acg-pill" style={{ color: '#94a3b8', fontSize: 12 }}>{r.streak > 0 ? `🔥 连胜 ${r.streak}` : r.streak < 0 ? `连败 ${-r.streak}` : '无连胜连败'}</span>}
            </div>
            <div className="acg-opp-bar">
              <span className="acg-stage-badge">{r.opponentTitle}</span>
              <span data-testid="ac-opp-text">对手：{r.opponentName}</span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {isPuzzle && (
                <button className="acg-btn cyan" onClick={() => { setView('home'); viewRef.current = 'home'; }} data-testid="ac-puzzle-back-home">残局列表</button>
              )}
              {!isPuzzle && (
                <button className="acg-btn" onClick={exportDeckCode} title="把当前棋盘站位导出为阵容码" data-testid="ac-deck-copy-btn"><Copy size={14} /> 阵容码</button>
              )}
              <button className="acg-btn" onClick={() => setShowHelp(true)} data-testid="ac-help-btn"><HelpCircle size={14} /></button>
              <button className="acg-btn" onClick={() => { setSpeed(speed === 1 ? 2 : 1); }} data-testid="ac-speed-btn" data-speed={speed}><FastForward size={14} /> {speed}×</button>
              <button className="acg-btn danger" onClick={() => { setView('home'); viewRef.current = 'home'; }} data-testid="ac-exit-to-home" title="返回大厅">大厅</button>
              <button className="acg-btn" onClick={onClose} data-testid="ac-close-play" title="关闭自走棋"><X size={16} /></button>
            </div>
          </div>

          <div className="acg-main-grid">
            {/* 左：棋盘 */}
            <div>
              <div className="acg-board-wrap">
                <canvas ref={canvasRef} width={BOARD_PX} height={BOARD_PX} data-testid="ac-board-canvas"
                  onPointerDown={onCanvasPointerDown} onPointerMove={onCanvasPointerMove} onPointerUp={onCanvasPointerUp}
                  onPointerLeave={() => setHoverCell(null)} />
                {r.phase === 'battle' && r.battle && (
                  <div className="acg-battle-overlay-bar">
                    <div className="acg-live-badge" data-testid="ac-battle-status"
                      data-phase={r.battle.phase} data-winner={r.battle.winner || ''} data-time={r.battle.time.toFixed(1)}>
                      ⚔ 自动战斗中 · 我方存活 {r.battle.units.filter((u) => u.team === 0 && u.hp > 0).length} : {r.battle.units.filter((u) => u.team === 1 && u.hp > 0).length} 敌方 · {r.battle.time.toFixed(1)}s
                    </div>
                    <button className="acg-btn" onClick={() => { advanceBattle(r, 60); persistProgress(r); if (r.lastBattleSummary?.win) acSfx.win(); else acSfx.lose(); forceHud(); }} data-testid="ac-skip-battle"><FastForward size={14} /> 跳过战斗</button>
                  </div>
                )}
                {r.phase === 'battle' && r.battle?.cutin && (
                  <div className="acg-cutin" style={{ '--ci-c': r.battle.cutin.color } as React.CSSProperties} data-testid="ac-cutin">
                    <div className="acg-cutin-inner">
                      <img className="acg-cutin-img" src={assetUrl(r.battle.cutin.art)} alt={r.battle.cutin.name} />
                      <div>
                        <div style={{ color: r.battle.cutin.color, fontWeight: 800, fontSize: 13, letterSpacing: 2 }}>ULTIMATE CUT-IN · 因缘奥义</div>
                        <div className="acg-cutin-title">{r.battle.cutin.name}</div>
                        <div className="acg-cutin-sk">「{r.battle.cutin.skillName}」</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 备战席 */}
              <div className="acg-panel" style={{ marginTop: 10 }}>
                <h4>
                  <span>备战席（9 格）· {selectedBagItem ? `已选丝线【${ITEM_MAP[selectedBagItem]?.name}】，点备战席棋子或棋盘棋子穿戴` : '点棋子选中，再点棋盘空格即可上阵'}</span>
                  <button className="acg-btn cyan" style={{ minHeight: 28, padding: '3px 9px', fontSize: 12 }} onClick={() => { const n = autoDeployBest(r); acSfx.click(); forceHud(); showToast(`自动上阵已就位 ${n} 名棋子`); }} disabled={r.phase !== 'prep'} data-testid="ac-auto-deploy">一键最强上阵</button>
                </h4>
                <div className="acg-bench-grid" data-testid="ac-bench-grid">
                  {Array.from({ length: BENCH_SIZE }).map((_, i) => {
                    const b = r.bench[i] || null;
                    return (
                      <button key={i} className={`acg-bench-slot ${b ? '' : 'empty'} ${b && selectedUid === b.uid ? 'selected' : ''}`}
                        style={b ? { borderColor: COST_COLORS[AC_UNIT_MAP[b.unitId].cost] } : {}}
                        onClick={() => {
                          if (!b) return;
                          if (selectedBagItem && r.phase === 'prep') {
                            const res = equipItem(r, b.uid, selectedBagItem);
                            if (res.ok) { acSfx.equip(); setSelectedBagItem(null); showToast(res.crafted ? `合成【${ITEM_MAP[res.crafted].name}】！` : '穿戴成功'); }
                            else showToast(res.reason || '穿戴失败');
                            forceHud();
                            return;
                          }
                          setSelectedUid(b.uid === selectedUid ? null : b.uid);
                          acSfx.click();
                        }}
                        data-testid={`ac-bench-${i}`} data-uid={b ? b.uid : ''} data-unit-id={b ? b.unitId : ''} data-star={b ? b.star : ''}>
                        {b ? (
                          <>
                            <img src={assetUrl(AC_UNIT_MAP[b.unitId].avatar)} alt={AC_UNIT_MAP[b.unitId].name} />
                            <span className="nm">{AC_UNIT_MAP[b.unitId].name}</span>
                            <span className="st">{'★'.repeat(b.star)}{b.items.length > 0 ? ` · ${b.items.length}装` : ''}</span>
                          </>
                        ) : '+'}
                      </button>
                    );
                  })}
                </div>
                {r.lastMergeText && r.phase === 'prep' && <div className="acg-last-merge" style={{ marginTop: 6 }} data-testid="ac-merge-banner">✨ {r.lastMergeText}</div>}
              </div>

              {/* 商店（非残局） */}
              {!isPuzzle ? (
                <div className="acg-shop-row" style={{ marginTop: 8 }}>
                  {r.shop.map((id, idx) => {
                    if (!id) return <div key={idx} className="acg-shop-card sold" data-testid={`ac-shop-card-${idx}`}>已购入</div>;
                    const def = AC_UNIT_MAP[id];
                    const hint = shopSynergyPreview(id);
                    return (
                      <div key={idx} className="acg-shop-card" style={{ '--cost-c': COST_COLORS[def.cost] } as React.CSSProperties} data-testid={`ac-shop-card-${idx}`} data-unit-id={id}>
                        <div className="acg-shop-top" onClick={() => handleBuySlot(idx)}>
                          <img src={assetUrl(def.avatar)} alt={def.name} />
                          <div>
                            <div className="acg-shop-name">{def.name}</div>
                            <div className="acg-shop-tags">{def.yuanli} · {def.texing}</div>
                            {hint && <div style={{ fontSize: 10, color: '#fde047', fontWeight: 700, marginTop: 2 }}>{hint}</div>}
                          </div>
                        </div>
                        <button className="acg-shop-buy-btn" disabled={r.phase !== 'prep' || r.gold < def.cost} onClick={() => handleBuySlot(idx)} data-testid={`ac-buy-${idx}`}>
                          <Coins size={12} /> {def.cost} 金币购买
                        </button>
                      </div>
                    );
                  })}
                  <div className="acg-shop-side">
                    <button className="acg-btn" disabled={r.phase !== 'prep' || r.gold < 2} onClick={() => { if (rollShop(r, true)) { acSfx.reroll(); forceHud(); } else showToast('金币不足'); }} data-testid="ac-reroll"><RefreshCw size={14} /> D 牌刷新 2金</button>
                    <button className="acg-btn" disabled={r.phase !== 'prep' || r.level >= 9 || r.gold < 4} onClick={() => { if (buyXp(r)) { acSfx.buy(); forceHud(); } else showToast('无法购买经验（金币不足或已满级）'); }} data-testid="ac-buy-xp"><ArrowDownToLine size={14} /> 买经验 4金</button>
                    <button className={`acg-btn ${r.shopLocked ? 'purple' : ''}`} onClick={() => { toggleLockShop(r); acSfx.click(); forceHud(); }} data-testid="ac-lock-shop" data-locked={r.shopLocked ? '1' : '0'}>
                      {r.shopLocked ? <Lock size={14} /> : <Unlock size={14} />} {r.shopLocked ? '已锁定' : '锁定商店'}
                    </button>
                  </div>
                </div>
              ) : (
                /* 残局控制栏 */
                <div className="acg-panel" style={{ marginTop: 8, borderColor: 'rgba(56, 189, 248, 0.5)' }} data-testid="ac-puzzle-panel">
                  <h4><span>🧩 {puzzleDef.name}（已拥有 {r.board.length}/{r.level} 人口）</span><span style={{ color: '#7dd3fc', fontSize: 12 }}>残局模式 · 商店限购首格</span></h4>
                  <p style={{ margin: '0 0 8px', fontSize: 12.5, color: '#cbd5e1', lineHeight: 1.6 }} data-testid="ac-puzzle-goal">目标：{puzzleDef.goal}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="acg-btn cyan" onClick={() => setPuzzleHintOpen(!puzzleHintOpen)} data-testid="ac-puzzle-hint"><Sparkles size={14} /> {puzzleHintOpen ? '收起提示' : '查看导师提示'}</button>
                    <button className="acg-btn" onClick={handleResetPuzzle} data-testid="ac-puzzle-reset"><RefreshCw size={14} /> 重置残局</button>
                    {puzzleDef.shop.length > 0 && (
                      <button className="acg-btn gold" disabled={r.phase !== 'prep' || !r.shop[0]} onClick={() => handleBuySlot(0)} data-testid="ac-puzzle-buy-shop0" style={{ fontSize: 12 }}>
                        购买首格【{puzzleDef.shop[0] ? AC_UNIT_MAP[puzzleDef.shop[0]].name : ''}】（{puzzleDef.shop[0] ? AC_UNIT_MAP[puzzleDef.shop[0]].cost : 0}金）
                      </button>
                    )}
                  </div>
                  {puzzleDef.shop.length > 0 && r.shop[0] && (
                    <div style={{ marginTop: 8, maxWidth: 260 }} className="acg-shop-card" data-testid="ac-puzzle-shop-card" data-unit-id={r.shop[0]}>
                      <div className="acg-shop-top">
                        <img src={assetUrl(AC_UNIT_MAP[r.shop[0]].avatar)} alt="" />
                        <div className="acg-shop-name">{AC_UNIT_MAP[r.shop[0]].name}（{AC_UNIT_MAP[r.shop[0]].cost} 金）</div>
                      </div>
                    </div>
                  )}
                  {puzzleHintOpen && <div className="acg-item-tip" style={{ marginTop: 8, padding: 10, background: 'rgba(56, 189, 248, 0.1)', borderRadius: 10, color: '#e0f2fe' }} data-testid="ac-puzzle-hint-text">💡 {puzzleDef.hint}</div>}
                </div>
              )}
            </div>

            {/* 右：信息面板列 */}
            <div className="acg-side">
              {/* 准备阶段主操作 */}
              <div className="acg-panel" style={{ borderColor: 'rgba(251, 191, 36, 0.4)' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {r.phase === 'prep' && (
                    <button className="acg-btn gold" style={{ flex: 1, fontSize: 16, padding: '11px 14px' }} onClick={handleStartBattle} data-testid="ac-start-battle"><Swords size={18} /> 开始战斗！</button>
                  )}
                  {!isPuzzle && r.phase === 'prep' && (
                    <button className="acg-btn purple" onClick={openCheckModal} data-testid="ac-check-btn"><Dices size={16} /> 因缘检定（剩 {r.checkCharges}）</button>
                  )}
                </div>
                {r.phase === 'prep' && !isPuzzle && (
                  <div style={{ marginTop: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input value={deckInput} onChange={(e) => setDeckInput(e.target.value)} placeholder="粘贴阵容码一键抄作业…" data-testid="ac-deck-code-input"
                      style={{ flex: 1, minWidth: 0, background: 'rgba(15, 23, 42, 0.9)', border: '1px solid rgba(148,163,184,0.35)', borderRadius: 8, color: '#e2e8f0', padding: '7px 10px', fontSize: 12 }} />
                    <button className="acg-btn" onClick={importDeckCode} data-testid="ac-deck-import-btn"><Download size={14} /> 导入</button>
                  </div>
                )}
                <div style={{ marginTop: 8, fontSize: 12, color: '#94a3b8', lineHeight: 1.6 }} data-testid="ac-stage-intro">
                  {isPuzzle ? puzzleDef.story : (stageDef ? stageDef.intro : `${r.opponentTitle} —— 对手站位已在上半场预演，观察敌方刺客与法师位置，针对性调整你的阵型与因缘羁绊！`)}
                </div>
              </div>

              {/* 羁绊面板 */}
              <div className="acg-panel" data-testid="ac-synergy-panel" data-active-count={activeSynCount}>
                <h4><span>元理与特性羁绊</span><span style={{ fontSize: 12, color: activeSynCount ? '#fde047' : '#94a3b8' }}>已激活 {activeSynCount}</span></h4>
                <div className="acg-syn-list">
                  {synList.map((s) => {
                    const relevant = s.count > 0 || boardIds.some((id) => (s.def.kind === 'yuanli' ? AC_UNIT_MAP[id].yuanli : AC_UNIT_MAP[id].texing) === s.def.id);
                    if (!relevant) return null;
                    const thText = s.def.thresholds.map((t, i) => {
                      const on = s.count >= t;
                      return <span key={t} style={{ color: on ? s.def.color : '#94a3b8', fontWeight: on ? 700 : 400, marginRight: 5 }}>{t}</span>;
                    });
                    return (
                      <div key={s.def.id} className={`acg-syn-item ${s.active ? 'active' : ''}`} style={{ '--syn-c': s.def.color } as React.CSSProperties}
                        onClick={() => setSynDetailId(synDetailId === s.def.id ? null : s.def.id)} data-testid={`ac-synergy-item-${s.def.id}`} data-count={s.count} data-active={s.active ? '1' : '0'}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                          <span style={{ color: s.active ? s.def.color : '#e2e8f0' }}>{s.def.id}{s.def.kind === 'yuanli' ? '·元理' : ''}</span>
                          <span>{s.count} 人</span>
                        </div>
                        <div className="th">阈值 {thText}{s.active ? ` · ${s.def.descs[s.activeTier].slice(0, 14)}…` : ''}</div>
                      </div>
                    );
                  })}
                  {boardIds.length === 0 && <div style={{ fontSize: 12, color: '#64748b' }}>上场棋子后在此查看激活的元理与特性羁绊。</div>}
                </div>
                {synDetailId && (() => {
                  const sd = synList.find((x) => x.def.id === synDetailId);
                  if (!sd) return null;
                  return (
                    <div className="acg-item-tip" style={{ marginTop: 8, padding: 8, background: 'rgba(251, 191, 36, 0.08)', borderRadius: 8 }} data-testid="ac-synergy-detail">
                      <b style={{ color: sd.def.color }}>{sd.def.name}（{sd.count} 人）</b>
                      {sd.def.thresholds.map((t, i) => <div key={t} style={{ color: sd.count >= t ? '#fde68a' : '#94a3b8' }}>· {t} 人：{sd.def.descs[i]}</div>)}
                    </div>
                  );
                })()}
              </div>

              {/* 因缘丝线连线 */}
              <div className="acg-panel" data-testid="ac-fate-panel" data-active-count={activeFateCount}>
                <h4><span>♥ 因缘丝线（角色连携）</span><span style={{ fontSize: 12, color: activeFateCount ? '#fbbf24' : '#94a3b8' }}>连线 {activeFateCount}/7</span></h4>
                <div className="acg-fate-list">
                  {fateList.map((f) => (
                    <div key={f.id} className={`acg-fate-row ${f.active ? 'active' : ''}`} data-testid={`ac-fate-${f.id}`} data-active={f.active ? '1' : '0'} title={f.desc}>
                      <span className="acg-fate-dot" style={{ background: f.color }} />
                      <span style={{ flex: 1 }}>{AC_UNIT_MAP[f.a].name} × {AC_UNIT_MAP[f.b].name}</span>
                      <span style={{ fontSize: 10.5, color: f.active ? '#fde047' : '#64748b' }}>{f.active ? '♥ 已共鸣' : '未激活'}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 丝线背包 */}
              <div className="acg-panel" data-testid="ac-bag-panel">
                <h4><span>因缘丝线背包（{r.itemsBag.length}）</span><span style={{ fontSize: 11.5, color: '#94a3b8' }}>点丝线 → 点棋子穿戴/编织</span></h4>
                <div className="acg-bag" data-testid="ac-bag">
                  {r.itemsBag.map((it, idx) => {
                    const item = ITEM_MAP[it];
                    return (
                      <button key={`${it}_${idx}`} className={`acg-bag-item ${selectedBagItem === it ? 'selected' : ''}`}
                        style={{ borderColor: selectedBagItem === it ? '#fde047' : item?.color }} title={`${item?.name}：${item?.desc}`}
                        onClick={() => {
                          if (selectedBagItem === it) { setSelectedBagItem(null); return; }
                          setSelectedBagItem(it);
                          if (selUnit && r.phase === 'prep') {
                            const res = equipItem(r, selUnit.uid, it);
                            if (res.ok) { acSfx.equip(); setSelectedBagItem(null); showToast(res.crafted ? `✦ 合成神器【${ITEM_MAP[res.crafted].name}】！` : `已为 ${selDef?.name} 穿戴【${item?.name}】`); forceHud(); }
                          } else {
                            showToast(`已选中【${item?.name}】，点击棋盘或备战席的棋子穿戴（或看下方配方说明）`);
                          }
                        }}
                        data-testid={`ac-bag-item-${idx}`} data-item-id={it}>
                        {item?.icon || '🔹'}
                      </button>
                    );
                  })}
                  {r.itemsBag.length === 0 && <span style={{ fontSize: 12, color: '#64748b' }}>背包空空如也——赢下回合或完成因缘检定可获得丝线！</span>}
                </div>
                <div className="acg-item-tip" style={{ color: selectedBagItem ? '#fde68a' : '#94a3b8' }}>
                  {selectedBagItem ? `已选中【${ITEM_MAP[selectedBagItem]?.name}】：${ITEM_MAP[selectedBagItem]?.desc}。${selUnit ? `点击「给选中棋子穿戴」或直接点棋子穿戴。` : '请点击一名棋子穿戴。'}` : '编织配方：大剑+大剑=无尽星刃｜大剑+魔导=科技丝刃（吸血）｜魔导+蓝晶=大天使｜弓+蓝晶=青龙刀（回蓝）｜大剑+弓=巨人猎手｜腰带+锁甲=狂徒｜锁甲+弓=反甲｜腰带+蓝晶=冰心'}
                </div>
              </div>

              {/* 选中棋子详情 */}
              <div className="acg-panel" data-testid="ac-unit-inspector">
                {selUnit && selDef ? (
                  <div className="acg-inspector">
                    <div className="acg-insp-head">
                      <img src={assetUrl(selDef.art)} alt={selDef.name} style={selDef.isMonster ? { objectFit: 'cover', borderRadius: '50%', width: 62, height: 62 } : {}} />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 900, fontSize: 16, color: selDef.color }}>{selDef.name} <span style={{ color: '#fbbf24' }}>{'★'.repeat(selUnit.star)}</span></div>
                        <div style={{ fontSize: 11.5, color: '#cbd5e1' }}>{selDef.cost} 费 · {selDef.yuanli} / {selDef.texing} · {selFound?.inBoard ? `棋盘 (${(selFound.col ?? 0) + 1}, ${(selFound.row ?? 0) + 1})` : '备战席'}</div>
                        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>HP {Math.round(selDef.hp * (selUnit.star === 1 ? 1 : selUnit.star === 2 ? 1.8 : 3.2))} · ATK {Math.round(selDef.atk * (selUnit.star === 1 ? 1 : selUnit.star === 2 ? 1.8 : 3.2))} · 蓝 {selDef.manaStart}/{selDef.manaMax}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: 12, color: '#e2e8f0', lineHeight: 1.5 }}>
                      <b style={{ color: selDef.skill.color }}>【{selDef.skill.name}】</b>{selDef.skill.desc}
                      {selDef.passive && <div style={{ color: '#fbbf24', marginTop: 3 }}>被动：{selDef.passive}</div>}
                    </div>
                    <div className="acg-item-slots">
                      {selUnit.items.map((it, i) => (
                        <button key={i} className="acg-item-slot" onClick={() => { if (unequipItem(r, selUnit.uid, i)) { acSfx.click(); forceHud(); } }} disabled={r.phase !== 'prep'}
                          title="点击卸下回背包" data-testid={`ac-unequip-${i}`}>
                          {ITEM_MAP[it]?.icon} {ITEM_MAP[it]?.name} ×
                        </button>
                      ))}
                      {selUnit.items.length === 0 && <span style={{ fontSize: 11.5, color: '#64748b' }}>未穿戴丝线（最多 3 件，基础丝线放一起自动合成）</span>}
                    </div>
                    {r.phase === 'prep' && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button className="acg-btn cyan" style={{ fontSize: 12, padding: '6px 10px' }} disabled={!selectedBagItem}
                          onClick={() => {
                            if (!selectedBagItem) { showToast('请先在上方丝线背包点击选择一件丝线'); return; }
                            const res = equipItem(r, selUnit.uid, selectedBagItem);
                            if (res.ok) { acSfx.equip(); setSelectedBagItem(null); showToast(res.crafted ? `✦ 编织成功：【${ITEM_MAP[res.crafted].name}】！` : '穿戴成功！'); }
                            else showToast(res.reason || '穿戴失败');
                            forceHud();
                          }} data-testid="ac-equip-selected"><Zap size={13} /> 穿戴选中丝线</button>
                        {selFound?.inBoard ? (
                          <button className="acg-btn" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => { const res = moveToBench(r, selUnit.uid); if (!res.ok) showToast(res.reason || '无法下阵'); else acSfx.click(); forceHud(); }} data-testid="ac-unboard-selected"><Grid3x3 size={13} /> 下阵回备战席</button>
                        ) : null}
                        <button className="acg-btn danger" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => { const refund = selDef.cost * (selUnit.star === 1 ? 1 : selUnit.star === 2 ? 3 : 8); if (sellUnit(r, selUnit.uid)) { acSfx.sell(); setSelectedUid(null); showToast(`已出售，回收 ${refund} 金币`); forceHud(); } }} data-testid="ac-sell-selected">出售 +{selDef.cost * (selUnit.star === 1 ? 1 : selUnit.star === 2 ? 3 : 8)}金</button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: '#94a3b8', lineHeight: 1.7 }}>点击棋盘上的我方棋子或备战席头像，即可查看属性技能、穿戴/卸下丝线、下阵或出售。提示：棋子脚下光环颜色代表费用（灰 1 / 蓝 2 / 紫 3 / 金 4 / 红 5），棋盘金色曲线代表已激活的【因缘丝线】。</div>
                )}
              </div>
            </div>
          </div>

          {/* 回合结算 / 失败 / 通关弹窗 */}
          {(r.phase === 'reward' || r.phase === 'gameover' || r.phase === 'victory') && r.lastBattleSummary && (
            <AcResultModal
              r={r}
              sum={r.lastBattleSummary}
              onNext={handleNextRound}
              onContinueEndless={handleContinueEndless}
              onResetPuzzle={handleResetPuzzle}
              onRestart={() => startMode(r.mode, r.puzzleId || undefined)}
              onBackHome={() => { setView('home'); viewRef.current = 'home'; persistProgress(r); }}
            />
          )}
        </div>
      )}

      {/* 序章 AVG */}
      {showIntro && (
        <div className="acg-modal-mask" data-testid="ac-intro-overlay" onClick={() => setShowIntro(false)}>
          <div className="acg-story-card" onClick={(e) => e.stopPropagation()}>
            {(() => {
              const line = AC_INTRO_SCRIPT[introIdx] || AC_INTRO_SCRIPT[0];
              const img = line.speaker === 'maple' ? assetUrl('art/face_maple.jpg') : line.speaker === 'narrator' ? assetUrl('art/ac_key.jpg') : (speakerImg(line.speaker) || assetUrl('art/face_elaina.jpg'));
              const name = line.customName || (line.speaker === 'narrator' ? '星盘纪事' : line.speaker);
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, textAlign: 'left' }}>
                    <img src={img} alt={name} style={{ width: 78, height: 78, borderRadius: 14, objectFit: 'cover', border: '2px solid #fbbf24' }} />
                    <div>
                      <div style={{ fontSize: 12, color: '#fbbf24', letterSpacing: 1 }}>PROLOGUE {introIdx + 1} / {AC_INTRO_SCRIPT.length}</div>
                      <div className="acg-story-speaker">{name}</div>
                    </div>
                  </div>
                  <p style={{ fontSize: 15, lineHeight: 1.85, color: '#f1f5f9', textAlign: 'left', minHeight: 70 }}>{line.text}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14 }}>
                    <button className="acg-btn" onClick={() => setShowIntro(false)} data-testid="ac-intro-close">跳过序章</button>
                    <button className="acg-btn gold" onClick={() => { if (introIdx + 1 >= AC_INTRO_SCRIPT.length) { setShowIntro(false); startMode('campaign'); } else { setIntroIdx(introIdx + 1); acSfx.click(); } }} data-testid="ac-intro-next">
                      {introIdx + 1 >= AC_INTRO_SCRIPT.length ? '踏入星盘开战' : '继续'} <ChevronRight size={15} />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* CRPG 检定弹窗 */}
      {showCheck && (
        <div className="acg-modal-mask" onClick={() => setShowCheck(false)}>
          <div className="acg-modal" onClick={(e) => e.stopPropagation()} data-testid="ac-check-modal">
            <div className="acg-eyebrow"><Dices size={14} /> CRPG 分支检定 · D20 骰子命运</div>
            <h3 style={{ marginTop: 6 }}>{activeCheckEvent.title}</h3>
            <p>{activeCheckEvent.story}</p>
            {(!r.lastCheckResult ? activeCheckEvent.options.map((opt, i) => (
              <button key={i} className="acg-check-opt" onClick={() => handleCheckOpt(i)} data-testid={`ac-check-opt-${i}`}>
                <div style={{ fontWeight: 800 }}>{opt.label} <span style={{ color: '#fbbf24', marginLeft: 6 }}>[{opt.attr}检定 DC {opt.dc} · 加值 +{opt.bonus}]</span></div>
                <small>成功奖励：{opt.successDesc}（失败也保底获得安慰金币）</small>
              </button>
            )) : (
              <div className="acg-inc-table" style={{ display: 'block', textAlign: 'center' }} data-testid="ac-check-result" data-success={r.lastCheckResult.success ? '1' : '0'}>
                <div style={{ fontSize: 34, fontWeight: 900, color: r.lastCheckResult.success ? '#4ade80' : '#f87171' }}>🎲 {r.lastCheckResult.roll}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#fde68a' }}>点数 {r.lastCheckResult.roll} + 属性加值 = {r.lastCheckResult.total} {r.lastCheckResult.success ? '≥' : '<'} DC {r.lastCheckResult.dc}（{r.lastCheckResult.success ? '检定成功！' : '检定未过'}）</div>
                <p style={{ marginTop: 8 }}>{r.lastCheckResult.text}</p>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12, gap: 8 }}>
              <button className="acg-btn gold" onClick={() => { setShowCheck(false); forceHud(); }} data-testid="ac-check-close">返回整备</button>
            </div>
          </div>
        </div>
      )}

      {/* 玩法指南弹窗 */}
      {showHelp && (
        <div className="acg-modal-mask" onClick={() => setShowHelp(false)}>
          <div className="acg-modal" onClick={(e) => e.stopPropagation()} data-testid="ac-help-modal">
            <div className="acg-eyebrow"><BookOpen size={14} /> 因缘星盘 · 旅行者手册</div>
            <h3 style={{ marginTop: 6 }}>玩法指南与高手进阶</h3>
            <div style={{ fontSize: 13, lineHeight: 1.8, color: '#e2e8f0' }}>
              <p><b style={{ color: '#fbbf24' }}>1. 基本规则：</b>在 8×8 棋盘下半区（第 5～8 行）部署棋子，点击「开始战斗」后双方自动寻敌、普攻回蓝、满蓝释放技能。准备阶段观察上半场半透明的「敌方预演立牌」，针对性布阵。</p>
              <p><b style={{ color: '#fbbf24' }}>2. 人口与等级：</b>初始 Lv.4（最多同时上场 4 名棋子）。花 4 金币买 4 点经验升级（最高 Lv.9），等级越高不仅人口越多，商店刷出高费棋子的概率也越高（快捷键 D = D 牌刷新）。</p>
              <p><b style={{ color: '#fbbf24' }}>3. 经济利息：</b>每回合基础收入 5 金 + 利息 <code>min(5, floor(金币/10))</code> + 连胜/连败奖励（最多 +3）+ 胜场 +1 金。留 50 金吃满 5 利息是滚雪球的核心！把「宝箱怪幼兽」放上场并赢下战斗，若它存活还能额外爆 +2 金币！</p>
              <p><b style={{ color: '#fbbf24' }}>4. 三合一升星与共享卡池：</b>同名同星棋子凑够 3 只自动合成更高 1 星（最高 3 星），装备自动合并继承（超出 3 件溢出的退回背包）。1～5 费卡池全局限量（26/20/16/11/7 张），卖掉棋子会把对应张数归还卡池。</p>
              <p><b style={{ color: '#fbbf24' }}>5. 元理 / 特性羁绊：</b>羁绊分「元理」（星旅/学院/锋刃/灵渊/第五魔法）与「特性」（秘术/剑士/游侠/圣佑/爆裂）。<b>同名棋子不重复计数</b>，所以分散收集不同角色才能激活更多羁绊！</p>
              <p><b style={{ color: '#fbbf24' }}>6. 因缘丝线连线（CP 连携）：</b>特定两位角色同时在场会亮起发光丝线（如伊蕾娜×芙莉莲、芙莉莲×菲伦、桐人×亚丝娜、梅普露×莎莉、周元×夭夭、青子×有珠、惠惠×洛琪希），赋予独家强力连携被动！</p>
              <p><b style={{ color: '#fbbf24' }}>7. 因缘丝线（装备）：</b>背包里的基础丝线与棋子身上的基础丝线会自动编织成 8 种高级神器。披甲流用狂徒+反甲，物理大 C 用无尽+巨人猎手，法师用青龙刀+大天使，开局抢节奏用星泪蓝晶丝（+40 蓝）。</p>
              <p><b style={{ color: '#fbbf24' }}>8. CRPG 检定：</b>在房车整备事件中掷 20 面骰 + 属性加值挑战难度 DC，检定成功赢取全队赐福与神器丝线，失败也有安慰金币保底，绝不让你空手而归。</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
              <button className="acg-btn gold" onClick={() => setShowHelp(false)} data-testid="ac-help-close">明白了</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="acg-toast-msg" data-testid="ac-toast">{toast}</div>}
    </div>
  );

  return createPortal(root, document.body);
};

function CompassIcon() {
  return <Grid3x3 size={18} style={{ color: '#fbbf24' }} />;
}

const AcResultModal: React.FC<{
  r: ACRunState;
  sum: ACRoundSummary;
  onNext: () => void;
  onContinueEndless: () => void;
  onResetPuzzle: () => void;
  onRestart: () => void;
  onBackHome: () => void;
}> = ({ r, sum, onNext, onContinueEndless, onResetPuzzle, onRestart, onBackHome }) => {
  const isEnd = r.phase === 'gameover' || r.phase === 'victory';
  const title = r.phase === 'victory' ? '🏆 位面旅途通关 · 神格织者登顶！' : r.phase === 'gameover' ? '星盘破碎 · 旅途终结' : (r.mode === 'puzzle' ? (sum.win ? '残局破解成功！' : '棋差一着，残局未解') : sum.title);
  const curTier = r.mode === 'ladder' ? acTierBadge(r.ladderScore) : null;

  return (
    <div className="acg-modal-mask" data-testid="ac-round-result" data-win={sum.win ? '1' : '0'} data-phase={r.phase}>
      <div className="acg-modal">
        <div className="acg-eyebrow">{r.mode === 'puzzle' ? '残局推演结算' : r.mode === 'ladder' ? '因缘斗技场结算' : `位面旅途 · 第 ${r.round} 幕`}</div>
        <h3 style={{ marginTop: 6, color: sum.win || r.phase === 'victory' ? '#fde047' : '#f87171' }} data-testid="ac-result-title">{title}</h3>
        <p style={{ margin: '6px 0' }}>
          战斗耗时 <b>{sum.durationSec}s</b> · 我方剩余 <b>{sum.playerSurvivors}</b> 子 / 敌方剩余 <b>{sum.enemySurvivors}</b> 子
          {!sum.win && r.mode !== 'puzzle' ? ` · 损失生命 -${sum.damageToPlayer}` : ''}
        </p>

        {r.mode !== 'puzzle' && (
          <div className="acg-inc-table" data-testid="ac-income-table">
            <span>基础整备金：<b>+{sum.income.base}</b></span>
            <span>利息收入：<b style={{ color: '#fbbf24' }}>+{sum.income.interest}</b></span>
            <span>连胜/连败奖励：<b>+{sum.income.streakBonus}</b></span>
            <span>胜场奖励：<b>+{sum.income.winBonus}</b></span>
            <span>宝箱怪理财：<b style={{ color: '#4ade80' }}>+{sum.income.mimicBonus}</b></span>
            <span>总收入：<b style={{ color: '#fde047' }} data-testid="ac-income-total">+{sum.income.total}</b></span>
          </div>
        )}

        {sum.itemsFound.length > 0 && (
          <p style={{ color: '#7dd3fc' }}>本回合掉落丝线：{sum.itemsFound.map((it) => `${ITEM_MAP[it]?.icon}${ITEM_MAP[it]?.name}`).join('、')}（已入背包）</p>
        )}
        {r.mode === 'ladder' && curTier && (
          <p style={{ color: curTier.color, fontWeight: 800 }} data-testid="ac-ladder-score-delta">
            斗技场积分 {sum.scoreDelta !== undefined && sum.scoreDelta > 0 ? `+${sum.scoreDelta}` : sum.scoreDelta} → 当前 {r.ladderScore} 分（{curTier.icon} {curTier.name}）
          </p>
        )}
        {r.phase === 'victory' && (
          <p style={{ color: '#fde68a', lineHeight: 1.8 }}>
            你击败了星环神权代行者，亲手编织的因缘连系了整个位面！伊蕾娜提着裙摆向你致意：「哎呀，打得真漂亮呢——虽然比我稍微差一点点啦。」<br />
            你可以继续挑战 <b>第 11 幕之后的无尽星盘征途</b>，或者返回大厅开启「因缘斗技场」冲击宗师！
          </p>
        )}
        {r.mode === 'puzzle' && sum.win && (
          <p style={{ color: '#fde68a' }}>已点亮该残局的通关徽章并永久记录到本地存档。想要验证其他解法的极限，可以随时重新推演！</p>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: 16 }}>
          {r.mode === 'puzzle' ? (
            <>
              <button className="acg-btn cyan" onClick={onResetPuzzle} data-testid="ac-result-puzzle-retry"><RefreshCw size={15} /> 重新推演本残局</button>
              <button className="acg-btn gold" onClick={onBackHome} data-testid="ac-result-back-puzzle-home">返回残局大厅</button>
            </>
          ) : (
            <>
              {r.phase === 'reward' && <button className="acg-btn gold" onClick={onNext} data-testid="ac-next-round">进入下一回合 <ChevronRight size={15} /></button>}
              {r.phase === 'victory' && <button className="acg-btn purple" onClick={onContinueEndless} data-testid="ac-continue-endless">继续无尽挑战（第 11 幕+）</button>}
              {isEnd && <button className="acg-btn gold" onClick={onRestart} data-testid="ac-restart-run">再来一局</button>}
              <button className="acg-btn" onClick={onBackHome} data-testid="ac-back-home">返回玩法大厅</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AcGame;
