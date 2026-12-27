import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Sparkles, Search, Scale, BookOpen, HelpCircle, Heart, Home, Play, Lock,
  Eye, Zap, Shield, ChevronRight, SkipForward, Trophy, Unlock, Volume2, VolumeX,
  Gem, RotateCcw, FileText, Clock, ArrowRight, CheckCircle2,
} from 'lucide-react';
import { assetUrl } from '../game/config';
import type { SpScriptLine } from './spData';
import {
  SP_CASES, SP_CHARS, SP_CLUES, SP_ENDINGS, SP_CARRY_OVER_CLUES, getSpEnding,
  defaultSPSave, loadSPSave, writeSPSave, getSpEnding as _ge,
  type SPMetaSave, type SpCharId,
} from './spData';
import {
  createCaseRun, currentScriptLine, advanceScript, skipWholeScript,
  toggleSilverVision, inspectHotspot, closeHotspotModal, missingKeyClueNames,
  uncollectedSilverHotspots, finishSearch, selectTestimony, selectEvidence, presentEvidence,
  retryFromBadEnding, setPalaceSlot, clearPalaceSlot, submitPalace, advanceReenact,
  chooseFinalBranch, getCaseDef, isSuspectBrokenNow,
  createMatch3, trySwapMatch3, claimMatch3Reward, M3_TYPES, M3_TARGET, M3_MOVES,
  type SpRun, type M3State,
} from './spEngine';
import { spSfx, spSetMuted } from './spAudio';
import './sp.css';

interface SpDebugApi {
  getState: () => unknown;
  startCase: (idx: number) => void;
  skipScript: () => void;
  nextScript: () => void;
  toggleSilver: (force?: boolean) => void;
  inspect: (id: string) => { ok: boolean; reason?: string };
  closeClue: () => void;
  finishSearch: () => { ok: boolean; missing?: string[] };
  selectLine: (i: number) => void;
  selectClue: (id: string | null) => void;
  present: (clueId?: string, lineIdx?: number) => unknown;
  retryBadEnding: () => void;
  setSlot: (i: number, cardId: string) => boolean;
  clearSlot: (i: number) => void;
  submitPalace: () => unknown;
  nextReenact: () => void;
  chooseBranch: (b: 'dawn' | 'justice' | 'standard') => void;
  openArcade: () => void;
  closeArcade: () => void;
  m3Swap: (i: number, j: number) => unknown;
  m3Restart: () => void;
  closeSp: () => void;
}

declare global { interface Window { __spDebug?: SpDebugApi; } }

function charMeta(id: string) { return SP_CHARS[(id as SpCharId) in SP_CHARS ? (id as SpCharId) : 'narrator']; }

export const SpGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<SPMetaSave>(() => loadSPSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [view, setView] = useState<'home' | 'play'>('home');
  const viewRef = useRef(view);
  viewRef.current = view;

  const runRef = useRef<SpRun | null>(null);
  const [, setHudTick] = useState(0);
  const forceHud = useCallback(() => setHudTick((t) => t + 1), []);

  const [muted, setMuted] = useState(false);
  const [unlockAll, setUnlockAll] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [showArcade, setShowArcade] = useState(false);
  const uiFlagsRef = useRef({ showHelp, showJournal, showArcade });
  uiFlagsRef.current = { showHelp, showJournal, showArcade };

  const [objectionFx, setObjectionFx] = useState<{ icon: string; name: string; clueDesc: string } | null>(null);
  const objTimer = useRef<number | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [selectedPalaceCard, setSelectedPalaceCard] = useState<string | null>(null);
  const [charmBank, setCharmBank] = useState(0);
  const charmBankRef = useRef(0);
  charmBankRef.current = charmBank;

  // 三消状态
  const m3Ref = useRef<M3State | null>(null);
  const [m3Selected, setM3Selected] = useState<number | null>(null);
  const [m3Msg, setM3Msg] = useState<string>('点击两个相邻的宝石交换，凑齐 3 个同色连成一线即可消除！');

  const clearRecordedRef = useRef<{ run: SpRun | null; done: boolean }>({ run: null, done: false });

  const recordEndingsIfNeeded = useCallback((r: SpRun) => {
    const cur = { ...saveRef.current, endings: [...saveRef.current.endings] };
    let changed = false;
    for (const eid of r.endingEvents) {
      if (!cur.endings.includes(eid)) { cur.endings.push(eid); changed = true; }
    }
    if (changed) { setSave(cur); writeAC_Safe(cur); }
  }, []);

  function writeAC_Safe(s: SPMetaSave) { writeSPSave(s); }

  // 案件结案与结局持久化
  useEffect(() => {
    const r = runRef.current;
    if (!r || view !== 'play') return;
    if (r.mode === 'caseEnd' || r.mode === 'finalChoice') {
      const rec = clearRecordedRef.current;
      if (rec.run !== r || !rec.done) {
        clearRecordedRef.current = { run: r, done: true };
        const cur: SPMetaSave = {
          ...saveRef.current,
          clearedCases: { ...saveRef.current.clearedCases },
          unlockedCases: Math.max(saveRef.current.unlockedCases, Math.min(3, r.caseIndex + 2)),
        };
        const cid = getCaseDef(r).id;
        const prevBest = cur.clearedCases[cid];
        const rankOrder = { S: 3, A: 2, B: 1 } as const;
        const rank = r.caseRank || 'B';
        if (!prevBest || rankOrder[rank] >= rankOrder[prevBest.rank]) {
          cur.clearedCases[cid] = { rank, bestCluesPct: r.clueCollectPct, mistakes: r.mistakes, clearedAt: new Date().toISOString() };
        }
        setSave(cur);
        writeSPSave(cur);
      }
    }
    if (r.mode === 'ending' && r.endingEvents.length > 0) {
      recordEndingsIfNeeded(r);
      if (r.endingId === 'ending_frame') spSfx.badEnd();
      else if (r.endingId) spSfx.winEnd();
    }
  }, [view, recordEndingsIfNeeded, runRef.current?.mode, runRef.current?.endingId, save.endings.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // 打字机效果（仅剧本段）
  const [typedCount, setTypedCount] = useState(0);
  const scriptMode = runRef.current && view === 'play' && runRef.current.mode.endsWith('Script') ? runRef.current.mode : '';
  const scriptIdx = runRef.current?.scriptIdx ?? 0;
  const fullLineText = runRef.current && scriptMode ? (currentScriptLine(runRef.current)?.text || '') : '';
  useEffect(() => {
    if (!scriptMode) return;
    setTypedCount(0);
    let c = 0;
    const iv = window.setInterval(() => {
      c += 2;
      if (c >= fullLineText.length) { setTypedCount(fullLineText.length); window.clearInterval(iv); }
      else setTypedCount(c);
    }, 20);
    return () => window.clearInterval(iv);
  }, [scriptMode, scriptIdx, runRef.current?.caseIndex, fullLineText.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const startRun = useCallback((caseIndex: number) => {
    const r = createCaseRun(caseIndex);
    r.arcadeCharm = charmBankRef.current;
    setCharmBank(0);
    runRef.current = r;
    clearRecordedRef.current = { run: r, done: false };
    setSelectedPalaceCard(null);
    setObjectionFx(null);
    setView('play');
    viewRef.current = 'play';
    window.scrollTo(0, 0);
    spSfx.page();
    forceHud();
  }, [forceHud]);

  const openArcade = useCallback(() => {
    if (!m3Ref.current || m3Ref.current.over || m3Ref.current.movesLeft === M3_MOVES) {
      if (!m3Ref.current) m3Ref.current = createMatch3(Date.now() % 1000000);
    }
    setM3Selected(null);
    setM3Msg('点击两个相邻的宝石交换，凑齐 3 个同色连成一线即可消除！');
    setShowArcade(true);
    spSfx.click();
  }, []);

  // 键盘 Escape 捕获拦截，避免穿透主游戏
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      const r = runRef.current;
      if (uiFlagsRef.current.showArcade) { setShowArcade(false); return; }
      if (uiFlagsRef.current.showHelp) { setShowHelp(false); return; }
      if (uiFlagsRef.current.showJournal) { setShowJournal(false); return; }
      if (r && r.activeHotspotId) { closeHotspotModal(r); forceHud(); return; }
      if (objectionFx) { setObjectionFx(null); return; }
      if (viewRef.current === 'play') { setView('home'); viewRef.current = 'home'; return; }
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose, forceHud, objectionFx]);

  // 调试接口
  useEffect(() => {
    const api: SpDebugApi = {
      getState: () => {
        const r = runRef.current;
        const m3 = m3Ref.current;
        return JSON.parse(JSON.stringify({
          view: viewRef.current,
          run: r ? {
            caseIndex: r.caseIndex, caseId: getCaseDef(r).id, mode: r.mode, phase: r.mode,
            bg: r.bg, scriptIdx: r.scriptIdx, scriptLen: r.script.length, currentLine: currentScriptLine(r),
            foundHotspots: r.foundHotspots, clueIds: r.clueIds, activeHotspotId: r.activeHotspotId, silverVision: r.silverVision,
            sanity: r.sanity, maxSanity: r.maxSanity, arcadeCharm: r.arcadeCharm, mistakes: r.mistakes, palaceMistakes: r.palaceMistakes,
            suspectIdx: r.suspectIdx, brokenSuspects: r.brokenSuspects, solvedLies: r.solvedLies,
            selectedLineIdx: r.selectedLineIdx, selectedClueId: r.selectedClueId, lastFeedback: r.lastFeedback, lastPresentation: r.lastPresentation,
            palaceAssignments: r.palaceAssignments, palaceWrongSlots: r.palaceWrongSlots, palaceHints: r.palaceHints,
            caseRank: r.caseRank, clueCollectPct: r.clueCollectPct, reenactIdx: r.reenactIdx, endingId: r.endingId, returnMode: r.returnMode,
          } : null,
          save: saveRef.current, charmBank,
          arcade: m3 ? { grid: m3.grid, score: m3.score, movesLeft: m3.movesLeft, target: m3.target, over: m3.over, lastGain: m3.lastGain } : null,
          modals: { ...uiFlagsRef.current, clueOpen: !!(r && r.activeHotspotId), objection: !!objectionFx },
        }));
      },
      startCase: (idx) => startRun(idx),
      skipScript: () => { if (runRef.current) skipWholeScript(runRef.current); forceHud(); },
      nextScript: () => { if (runRef.current) advanceScript(runRef.current); forceHud(); },
      toggleSilver: (force) => { if (runRef.current) toggleSilverVision(runRef.current, force); spSfx.silverOn(); forceHud(); },
      inspect: (id) => { const res = runRef.current ? inspectHotspot(runRef.current, id) : { ok: false }; if (res.ok) spSfx.clue(); forceHud(); return res; },
      closeClue: () => { if (runRef.current) closeHotspotModal(runRef.current); forceHud(); },
      finishSearch: () => { const res = runRef.current ? finishSearch(runRef.current) : { ok: false }; forceHud(); return res; },
      selectLine: (i) => { if (runRef.current) selectTestimony(runRef.current, i); forceHud(); },
      selectClue: (id) => { if (runRef.current) selectEvidence(runRef.current, id); forceHud(); },
      present: (clueId, lineIdx) => {
        const r = runRef.current;
        if (!r) return null;
        const beforeSan = r.sanity;
        const res = presentEvidence(r, clueId, lineIdx);
        if (res.correct) {
          const cid = (res as unknown as { clueId?: string }).clueId || r.lastPresentation?.clueId;
          const cl = cid ? SP_CLUES[cid] : undefined;
          if (cl) setObjectionFx({ icon: cl.icon, name: cl.name, clueDesc: cl.tag });
          spSfx.objection();
          if (objTimer.current) window.clearTimeout(objTimer.current);
          objTimer.current = window.setTimeout(() => { setObjectionFx(null); spSfx.breakMind(); }, 1350);
        } else if (res.ok === false || r.sanity < beforeSan) {
          spSfx.wrong();
          setShakeKey((k) => k + 1);
        }
        if (r.endingId === 'ending_frame') recordEndingsIfNeeded(r);
        forceHud();
        return res;
      },
      retryBadEnding: () => { if (runRef.current) retryFromBadEnding(runRef.current); forceHud(); },
      setSlot: (i, cardId) => { const ok = runRef.current ? setPalaceSlot(runRef.current, i, cardId) : false; if (ok) spSfx.palacePlace(); forceHud(); return ok; },
      clearSlot: (i) => { if (runRef.current) clearPalaceSlot(runRef.current, i); forceHud(); },
      submitPalace: () => {
        if (!runRef.current) return null;
        const res = submitPalace(runRef.current);
        if (res.win) spSfx.palaceWin(); else spSfx.wrong();
        forceHud();
        return res;
      },
      nextReenact: () => { if (runRef.current) { advanceReenact(runRef.current); spSfx.page(); } forceHud(); },
      chooseBranch: (b) => { if (runRef.current) { chooseFinalBranch(runRef.current, b); recordEndingsIfNeeded(runRef.current); } forceHud(); },
      openArcade: () => openArcade(),
      closeArcade: () => setShowArcade(false),
      m3Swap: (i, j) => {
        if (!m3Ref.current) m3Ref.current = createMatch3();
        const res = trySwapMatch3(m3Ref.current, i, j);
        if (res.ok) {
          spSfx.pop(res.cascades);
          if (m3Ref.current.score > saveRef.current.match3Best) {
            const s = { ...saveRef.current, match3Best: m3Ref.current.score };
            setSave(s); writeSPSave(s);
          }
        } else spSfx.wrong();
        setM3Msg(res.ok ? `消除成功！+${res.gained} 分${res.cascades > 1 ? `（连锁 ×${res.cascades}）` : ''}` : (res.reason || '无效操作'));
        forceHud();
        return res;
      },
      m3Restart: () => { m3Ref.current = createMatch3(Date.now() % 999999); setM3Selected(null); setM3Msg('新的一局开始！'); forceHud(); },
      closeSp: () => onClose(),
    };
    window.__spDebug = api;
    return () => { if (window.__spDebug === api) delete window.__spDebug; };
  }, [startRun, forceHud, openArcade, onClose, recordEndingsIfNeeded, charmBank, objectionFx]);

  const handlePresentUI = () => {
    const r = runRef.current;
    if (!r) return;
    const beforeSan = r.sanity;
    const res = presentEvidence(r);
    if (!res.ok) { spSfx.wrong(); setShakeKey((k) => k + 1); forceHud(); return; }
    if (res.correct) {
      const cid = r.lastPresentation?.clueId;
      const cl = cid ? SP_CLUES[cid] : undefined;
      if (cl) setObjectionFx({ icon: cl.icon, name: cl.name, clueDesc: cl.tag });
      spSfx.objection();
      if (objTimer.current) window.clearTimeout(objTimer.current);
      objTimer.current = window.setTimeout(() => { setObjectionFx(null); spSfx.breakMind(); }, 1350);
    } else {
      spSfx.wrong();
      setShakeKey((k) => k + 1);
      if (r.sanity === 0 && beforeSan > 0) spSfx.badEnd();
      if (r.endingId === 'ending_frame') recordEndingsIfNeeded(r);
    }
    forceHud();
  };

  const handleM3CellClick = (idx: number) => {
    if (!m3Ref.current) m3Ref.current = createMatch3();
    const m3 = m3Ref.current;
    if (m3.over) return;
    if (m3Selected === null) { setM3Selected(idx); spSfx.click(); return; }
    if (m3Selected === idx) { setM3Selected(null); return; }
    const res = trySwapMatch3(m3, m3Selected, idx);
    if (res.ok) {
      spSfx.pop(res.cascades);
      setM3Msg(`✨ 消除成功 +${res.gained} 分！${res.cascades > 1 ? `触发 ${res.cascades} 段连锁反应！` : ''}${m3.movesLeft === 0 ? ' 步数用完啦，快来结算吧！' : ''}`);
      if (m3.score > saveRef.current.match3Best) {
        const s = { ...saveRef.current, match3Best: m3.score };
        setSave(s); writeSPSave(s);
      }
    } else {
      spSfx.wrong();
      setM3Msg(res.reason || '试试别的组合');
      setM3Selected(null);
    }
    forceHud();
  };

  const handleClaimM3 = () => {
    if (!m3Ref.current) return;
    const res = claimMatch3Reward(m3Ref.current);
    if (!res.ok) { setM3Msg(res.reason || '分数还不够'); spSfx.wrong(); forceHud(); return; }
    const cur = runRef.current;
    if (cur && viewRef.current === 'play') {
      cur.arcadeCharm = Math.min(5, cur.arcadeCharm + res.rewardCharm);
      setM3Msg(`已获得 ${res.rewardCharm} 枚【街机护身符】，已加持到本次调查！`);
    } else {
      setCharmBank((b) => b + res.rewardCharm);
      setM3Msg(`已获得 ${res.rewardCharm} 枚【街机护身符】，将在下次进入案件时自动装备！`);
    }
    spSfx.palaceWin();
    // 领完重置新一局便于重复玩
    m3Ref.current = createMatch3(Date.now() % 999999);
    setM3Selected(null);
    forceHud();
  };

  // ================= 渲染 =================
  const r = runRef.current;
  const inPlay = view === 'play' && r !== null;

  // 剧本对话框内容
  let scriptOverlay: React.ReactNode = null;
  if (inPlay && r.mode.endsWith('Script')) {
    const line: SpScriptLine = currentScriptLine(r) || { speaker: 'narrator', text: '' };
    const cm = charMeta(line.speaker);
    const name = line.customName || (line.speaker === 'narrator' ? '雾都纪事' : cm.name);
    const doneTyping = typedCount >= line.text.length;
    const shownText = doneTyping ? line.text : line.text.slice(0, typedCount);
    const showPortrait = line.speaker !== 'narrator';
    const isRightSide = line.speaker === 'frieren' || line.speaker === 'cinderella';
    const bgSrc = assetUrl(r.bg || getCaseDef(r).searchBg);

    scriptOverlay = (
      <div className="sp-stage" style={{ backgroundImage: `url(${bgSrc})` }} data-testid="sp-script-stage">
        <div className="sp-stage-shade" />
        {showPortrait && (
          <div className={`sp-stage-char ${isRightSide ? 'right' : ''}`} key={`${line.speaker}_${r.suspectIdx}`}>
            <img src={assetUrl(cm.portrait)} alt={name} onError={(e) => { (e.target as HTMLImageElement).src = assetUrl('art/sp_key.jpg'); }} />
          </div>
        )}
        <div className="sp-box" data-testid="sp-script-box" onClick={() => {
          if (!doneTyping) { setTypedCount(line.text.length); return; }
          advanceScript(r);
          forceHud();
          spSfx.page();
        }}>
          <div className="sp-box-speaker" style={{ borderColor: line.speaker === 'narrator' ? 'rgba(148,163,184,0.4)' : `${cm.color}88` }}>
            <b style={{ color: line.speaker === 'narrator' ? '#d9ab4c' : cm.color }}>{name}</b>
            <small>{cm.faction}</small>
          </div>
          <p className="sp-box-text" data-testid="sp-script-text">{shownText}{!doneTyping ? '▌' : ''}</p>
          <div className="sp-box-ctrl">
            <div className="sp-progress-dots">
              {r.script.slice(0, Math.min(24, r.script.length)).map((_, i) => <i key={i} className={i <= r.scriptIdx ? 'on' : ''} />)}
              <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 8 }}>{r.scriptIdx + 1} / {r.script.length}（点击对话框：{doneTyping ? '下一句' : '显示全文'}）</span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="sp-btn ghost" onClick={(e) => { e.stopPropagation(); skipWholeScript(r); forceHud(); }} data-testid="sp-script-skip"><SkipForward size={14} /> 跳过本段剧情</button>
              <button className="sp-btn gold" onClick={(e) => { e.stopPropagation(); if (!doneTyping) setTypedCount(line.text.length); else advanceScript(r); forceHud(); }} data-testid="sp-script-next">
                {doneTyping ? '继续' : '显示全文'} <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const modeLabel = !inPlay ? '' : ({
    introScript: '序章剧情', search: '现场环境搜查', interrogate: '证人问询与矛盾指证', breakScript: '证词突破',
    postScript: '案情串联', palace: '记忆宫殿 · 逻辑演绎', reenact: '记忆宫殿 · 犯罪重演', outroScript: '结案尾声',
    caseEnd: '案件告破', finalChoice: '终章命运抉择', ending: '结局',
  } as Record<string, string>)[r.mode] || r.mode;

  const root = (
    <div className="sp-root" data-testid="sp-root" data-view={inPlay ? 'play' : 'home'} data-mode={inPlay ? r.mode : 'home'}>
      {/* 游玩顶栏 */}
      {inPlay && (
        <div className="sp-hud" data-testid="sp-hud">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="sp-badge">{getCaseDef(r).name}</span>
            <span className="sp-pill" style={{ color: '#ecd39b' }}>{modeLabel}</span>
            <span className="sp-pill" data-testid="sp-sanity-text" title="侦探理智：问询指错会扣理智，理智归零触发冤罪坏结局；指证成功恢复 1 点">
              <Heart size={14} color="#f43f5e" fill="#f43f5e" /> 理智 <b style={{ color: r.sanity >= 3 ? '#f9a8d4' : '#ef4444' }} data-testid="sp-sanity-num">{r.sanity}/{r.maxSanity}</b>
            </span>
            {r.arcadeCharm > 0 && <span className="sp-pill" data-testid="sp-charm-badge" style={{ color: '#67e8f9', borderColor: '#22d3ee' }}><Shield size={13} /> 护身符 ×{r.arcadeCharm}</span>}
            <span className="sp-pill"><FileText size={13} /> 手账证物 {r.clueIds.length}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="sp-btn" onClick={openArcade} data-testid="sp-open-arcade"><Gem size={14} color="#f43f5e" /> 消消乐街机</button>
            <button className="sp-btn" onClick={() => { setShowJournal(true); spSfx.page(); }} data-testid="sp-open-journal"><BookOpen size={14} /> 证物手账</button>
            <button className="sp-btn" onClick={() => setShowHelp(true)} data-testid="sp-help-btn"><HelpCircle size={14} /></button>
            <button className="sp-btn" onClick={() => { const m = !muted; setMuted(m); spSetMuted(m); }} data-testid="sp-mute-btn">{muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
            <button className="sp-btn ghost" onClick={() => { setView('home'); viewRef.current = 'home'; forceHud(); }} data-testid="sp-exit-home"><Home size={14} /> 案件大厅</button>
            <button className="sp-btn ghost" onClick={onClose} data-testid="sp-close-play" title="关闭游戏"><X size={16} /></button>
          </div>
        </div>
      )}

      {/* ==================== 大厅 ==================== */}
      {!inPlay && (
        <div className="sp-home" style={{ backgroundImage: `url(${assetUrl('art/sp_key.jpg')})` }} data-testid="sp-home">
          <div className="sp-home-shade" />
          <div className="sp-home-inner">
            <div className="sp-top-bar">
              <div className="sp-eyebrow"><Search size={15} /> SILVER PALACE DETECTIVE · 白银之城灵感推理特别篇</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="sp-btn" onClick={() => setShowHelp(true)} data-testid="sp-help-btn-home"><HelpCircle size={14} /> 推理指南</button>
                <button className="sp-btn" onClick={openArcade} data-testid="sp-arcade-btn-home"><Gem size={14} color="#f43f5e" /> 液银消消乐</button>
                <button className="sp-btn" onClick={() => { const m = !muted; setMuted(m); spSetMuted(m); }} data-testid="sp-mute-home">{muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
                <button className="sp-btn ghost" onClick={onClose} data-testid="sp-close-home" title="关闭"><X size={18} /></button>
              </div>
            </div>

            <h1 className="sp-hero-title sp-serif">白银雾都事件簿</h1>
            <div style={{ fontSize: 18, color: '#9ed9e2', letterSpacing: 4, fontWeight: 700, marginBottom: 10 }}>—— 记忆宫殿 · MEMORY PALACE ——</div>
            <div className="sp-hero-sub">
              菲莉亚娜 3 年，液银驱动的维多利亚巨城「白银城」。当《白银之城》的侦探推理、液银共鸣与记忆宫殿演绎，遇上灰之魔女伊蕾娜的毒舌放大镜与芙莉莲的千年魔力直觉——三起环环相扣的雾夜奇案，指向十五年前被五方势力联手封存的「焚尽灰姑娘」。搜查现场、拆穿伪证、拼合记忆碎片，你选择的黎明将决定这座城市的命运。
            </div>
            <div className="sp-badges">
              <span className="sp-badge">《白银之城》UE5 维多利亚侦探推理</span>
              <span className="sp-badge cy">伊蕾娜侦探 × 芙莉莲魔导顾问</span>
              <span className="sp-badge">3 大完整案件 · 4 种可收集结局</span>
              <span className="sp-badge cy">内置《开心消消乐》联动街机小游戏</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 }}>
              <button className="sp-btn gold" onClick={() => startRun(0)} data-testid="sp-hero-play1"><Play size={15} /> 从第一案开始调查</button>
              <button className="sp-btn" onClick={() => setUnlockAll(!unlockAll)} data-testid="sp-unlock-all-btn">
                {unlockAll ? <Unlock size={14} /> : <Lock size={14} />} {unlockAll ? '章节自由选案：已开启' : '开启章节自由选案（直接试玩任意案件）'}
              </button>
              <span className="sp-pill" style={{ fontSize: 12 }}>已解锁结局 {save.endings.length} / {SP_ENDINGS.length} · 已侦破案件 {Object.keys(save.clearedCases).length} / 3 · 街机最高分 {save.match3Best}</span>
            </div>

            <div className="sp-case-grid">
              {SP_CASES.map((c, idx) => {
                const isLocked = !unlockAll && idx + 1 > save.unlockedCases;
                const cleared = save.clearedCases[c.id];
                return (
                  <div key={c.id} className="sp-case-card" data-testid={`sp-case-card-${idx}`}>
                    <div className="sp-case-cover" style={{ backgroundImage: `url(${assetUrl(c.coverBg)})` }}>
                      {cleared && <div className="sp-case-rank-tag" style={{ color: cleared.rank === 'S' ? '#fbbf24' : cleared.rank === 'A' ? '#e2e8f0' : '#fb923c' }}>{cleared.rank}</div>}
                    </div>
                    <div className="sp-case-body">
                      <div className="sp-case-tags">{c.badge} {cleared ? `· 最佳线索收集 ${cleared.bestCluesPct}%` : ''}</div>
                      <h3>{c.name}</h3>
                      <p className="sub">{c.subtitle}</p>
                      <div style={{ flex: 1 }} />
                      <button className={`sp-btn ${isLocked ? 'ghost' : 'gold'}`} disabled={isLocked} onClick={() => startRun(idx)} data-testid={`sp-start-case-${idx}`}>
                        {isLocked ? <><Lock size={14} /> 侦破前一案后解锁</> : <><Play size={14} /> {cleared ? '重新调查本案' : '开始本案调查'}</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="sp-panels-2">
              <div className="sp-card" data-testid="sp-endings-panel">
                <h4><Trophy size={17} /> 结局收集图鉴（{save.endings.length} / {SP_ENDINGS.length}）</h4>
                <div className="sp-end-list">
                  {SP_ENDINGS.map((ed) => {
                    const unlocked = save.endings.includes(ed.id);
                    return (
                      <div key={ed.id} className={`sp-end-item ${unlocked ? 'unlocked' : ''}`} style={{ '--ec': ed.color } as React.CSSProperties} data-testid={`sp-ending-slot-${ed.id}`} data-unlocked={unlocked ? '1' : '0'}>
                        <div style={{ fontWeight: 800, color: unlocked ? ed.color : '#64748b', marginBottom: 4 }}>
                          {unlocked ? `【${ed.badge}】${ed.title}` : `【${ed.badge.split(' ')[0]}】？？？（未解锁）`}
                        </div>
                        <div style={{ color: unlocked ? '#cbd5e1' : '#7c8ba8' }}>
                          {unlocked ? ed.desc : ed.kind === 'bad' ? '解锁条件：在问询中理智归零（指错 5 次），可通关后随时故意体验。' : '解锁条件：侦破第三案终幕后做出对应的黎明抉择。'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="sp-card">
                <h4><Scale size={17} /> 白银城五大势力与魔导顾问</h4>
                <p style={{ fontSize: 12.5, lineHeight: 1.8, color: '#cbd5e1', margin: '0 0 10px' }}>
                  本作世界观致敬乐元素 Silver Studio 的 UE5 维多利亚侦探开放世界《白银之城》（2026 年 12 月 14 日全球公测）：由「液银」驱动的蒸汽都市、年号「菲莉亚娜 3 年」、1.0 首章区域「爵区」、以及「交际 / 侦察 / 判断 / 战斗」四维侦探玩法。五大势力「女仆协会、环河警局、朔那家族、联合矿物公司、侦探事务所」全部卷入主线谜团「焚尽灰姑娘」！
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(['elaina', 'frieren', 'maid', 'guard', 'miner', 'heir', 'cinderella'] as SpCharId[]).map((cid) => {
                    const cm = SP_CHARS[cid];
                    return (
                      <div key={cid} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(25,38,52,0.8)', borderRadius: 999, padding: '3px 10px 3px 4px', border: '1px solid rgba(217,171,76,0.25)' }}>
                        <img src={assetUrl(cm.avatar)} alt={cm.name} style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', background: '#0b1420' }} />
                        <span style={{ fontSize: 11.5, color: cm.color, fontWeight: 700 }}>{cm.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 游戏主视图 ==================== */}
      {inPlay && scriptOverlay}

      {inPlay && r.mode === 'search' && (() => {
        const c = getCaseDef(r);
        const keyTotal = c.requiredKeyIds.length;
        const keyFound = c.requiredKeyIds.filter((id) => r.clueIds.includes(id)).length;
        const silverLeft = uncollectedSilverHotspots(r);
        const activeHotspot = c.hotspots.find((h) => h.id === r.activeHotspotId) || null;
        const activeClue = activeHotspot ? SP_CLUES[activeHotspot.clueId] : null;

        return (
          <div className="sp-container" data-testid="sp-search-view">
            <div className="sp-sec-head">
              <div>
                <h2>{c.name} · 现场环境搜查</h2>
                <p>点击场景中闪烁的放大镜热点勘查证物。标有 ★ 的是破案必需的关键线索；泛着幽蓝荧光的是「液银共鸣」才能感知的隐藏痕迹！</p>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className={`sp-btn ${r.silverVision ? 'cyan' : ''}`} onClick={() => { const on = toggleSilverVision(r); spSfx.silverOn(); if (!on) spSfx.silverOff(); forceHud(); }} data-testid="sp-silver-toggle" data-active={r.silverVision ? '1' : '0'}>
                  <Eye size={15} /> 液银共鸣视野：{r.silverVision ? '开启中' : '关闭'}
                </button>
                <button className="sp-btn gold" onClick={() => { const res = finishSearch(r); if (res.ok) spSfx.page(); else spSfx.wrong(); forceHud(); }} data-testid="sp-finish-search">
                  勘查完毕 · 开始问询 <ChevronRight size={15} />
                </button>
              </div>
            </div>

            <div className={`sp-scene-wrap ${r.silverVision ? 'silver' : ''}`} data-testid="sp-scene-box" data-silver={r.silverVision ? '1' : '0'}>
              <div className="sp-scene-bg" style={{ backgroundImage: `url(${assetUrl(c.searchBg)})` }} />
              {r.silverVision && <div className="sp-silver-overlay" />}
              <div className="sp-fog-layer" />
              {c.hotspots.map((h) => {
                if (h.silverOnly && !r.silverVision) return null; // 隐藏液银热点在未开共鸣时不渲染不可见
                const found = r.foundHotspots.includes(h.id);
                return (
                  <button key={h.id}
                    className={`sp-pin ${found ? 'found' : ''} ${h.silverOnly ? 'silver' : ''}`}
                    style={{ left: `${h.x}%`, top: `${h.y}%` }}
                    onClick={() => { const res = inspectHotspot(r, h.id); if (res.ok) spSfx.clue(); else spSfx.wrong(); forceHud(); }}
                    data-testid={`sp-hotspot-${h.id}`} data-clue-id={h.clueId} data-found={found ? '1' : '0'} data-key={h.isKey ? '1' : '0'}
                    title={h.name}>
                    {found ? <CheckCircle2 size={20} /> : h.silverOnly ? '✦' : h.icon}
                    <span className="sp-pin-label">{found ? `已记录 · ${h.name}` : `${h.isKey ? '★ ' : ''}${h.name}`}</span>
                  </button>
                );
              })}
            </div>

            <div className="sp-search-bar">
              <div style={{ fontSize: 13, color: '#d6e0ea' }}>
                关键 ★ 线索进度：<b style={{ color: keyFound === keyTotal ? '#4ade80' : '#fbbf24' }} data-testid="sp-key-progress">{keyFound} / {keyTotal}</b>
                <span style={{ color: '#94a3b8', marginLeft: 12 }}>全部勘查热点：{r.foundHotspots.length} / {c.hotspots.length}</span>
              </div>
              {silverLeft > 0 && (
                <button className="sp-btn cyan" onClick={() => { toggleSilverVision(r, true); spSfx.silverOn(); forceHud(); }} data-testid="sp-silver-hint-btn">
                  <Sparkles size={14} /> {r.silverVision ? `提示：${silverLeft} 处液银痕迹已显形（寻找发光蓝圈 ✦ 标记）` : `提示：还有 ${silverLeft} 处隐藏的液银痕迹（点击开启共鸣）`}
                </button>
              )}
            </div>
            {r.lastFeedback && <div className="sp-feedback" data-testid="sp-feedback">⚠ {r.lastFeedback}</div>}

            {/* 线索发现卡弹窗 */}
            {activeHotspot && activeClue && (
              <div className="sp-modal-mask" onClick={() => { closeHotspotModal(r); forceHud(); }}>
                <div className="sp-modal" onClick={(e) => e.stopPropagation()} data-testid="sp-clue-modal" data-clue-id={activeClue.id}>
                  <div className="sp-eyebrow"><Search size={13} /> EVIDENCE FOUND · 现场勘查发现</div>
                  <div className="sp-clue-big-icon">{activeClue.icon}</div>
                  <h3>{activeClue.name}</h3>
                  <div style={{ marginBottom: 10 }}>
                    {activeClue.isKey ? <span className="sp-badge" style={{ color: '#fbbf24' }}>★ 关键线索</span> : <span className="sp-badge">补充线索</span>}
                    <span className="sp-badge cy">{activeClue.tag}</span>
                  </div>
                  <div style={{ padding: '12px 14px', borderRadius: 10, background: 'rgba(14, 24, 38, 0.8)', borderLeft: '3px solid #5eead4', marginBottom: 12 }}>
                    <div style={{ fontSize: 12, color: '#5eead4', fontWeight: 700, marginBottom: 4 }}>勘查现场记录</div>
                    <p style={{ margin: 0, fontSize: 13.5 }}>{activeHotspot.desc}</p>
                  </div>
                  <p style={{ color: '#f3e7ce', fontSize: 13.5 }}>{activeClue.desc}</p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
                    <button className="sp-btn gold" onClick={() => { closeHotspotModal(r); spSfx.click(); forceHud(); }} data-testid="sp-clue-collect-close"><CheckCircle2 size={15} /> 收入证物手账</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {inPlay && r.mode === 'interrogate' && (() => {
        const c = getCaseDef(r);
        const sus = c.suspects[r.suspectIdx];
        const cm = charMeta(sus.charId);
        const selClue = r.selectedClueId ? SP_CLUES[r.selectedClueId] : null;
        return (
          <div className="sp-container" data-testid="sp-interrogate-view">
            <div className="sp-sec-head">
              <div>
                <h2>{c.name} · 问询与矛盾指证</h2>
                <p>听取嫌疑人的证词，找出其中的【谎言句】——用证物手账里能戳穿它的证物发起「矛盾指证」。指错会扣 1 点理智，指对恢复 1 点理智！</p>
              </div>
            </div>

            <div className="sp-sus-dots">
              {c.suspects.map((s, i) => {
                const done = r.brokenSuspects.includes(i);
                const cur = i === r.suspectIdx;
                return <span key={i} className={`sp-sus-dot ${done ? 'done' : cur ? 'cur' : ''}`}>{done ? '✔ ' : cur ? '▶ ' : ''}{charMeta(s.charId).name}</span>;
              })}
            </div>

            <div className="sp-inter-grid">
              <div className="sp-sus-card" key={`sus_${shakeKey}`}>
                <div className="sp-sus-portrait-box">
                  <img src={assetUrl(cm.portrait)} alt={cm.name} />
                  <div style={{ position: 'absolute', top: 10, left: 10 }} className="sp-badge">{cm.faction}</div>
                </div>
                <div className="sp-sus-body">
                  <h3>{cm.name}</h3>
                  <div style={{ fontSize: 12, color: cm.color, fontWeight: 700 }}>{sus.title}</div>
                  <p>{sus.profile}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: '#fda4af', fontWeight: 700 }}>
                    <Heart size={14} fill="#f43f5e" /> 当前理智：
                    {Array.from({ length: r.maxSanity }).map((_, i) => (
                      <span key={i} style={{ fontSize: 16, color: i < r.sanity ? '#f43f5e' : 'rgba(148,163,184,0.3)' }}>♥</span>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <div className="sp-panel" data-testid="sp-testimony-list">
                  <h4><span><span className="sp-step-tag">1</span>嫌疑人证词（点击选中一句）</span><span style={{ fontSize: 12, color: '#94a3b8' }}>已击破 {sus.lines.filter((l, li) => !l.isLie || r.solvedLies.includes(`${r.suspectIdx}:${li}`)).length} / {sus.lines.length} 句已确认</span></h4>
                  {sus.lines.map((ln, li) => {
                    const broken = r.solvedLies.includes(`${r.suspectIdx}:${li}`);
                    const selected = r.selectedLineIdx === li;
                    return (
                      <button key={li} className={`sp-line-item ${selected ? 'selected' : ''} ${broken ? 'broken' : ''}`}
                        onClick={() => { selectTestimony(r, li); spSfx.click(); forceHud(); }}
                        data-testid={`sp-line-${li}`} data-selected={selected ? '1' : '0'} data-broken={broken ? '1' : '0'}>
                        <span className="sp-line-num">#{li + 1}</span>
                        <span style={{ flex: 1 }}>「{ln.text}」</span>
                        {broken && <span style={{ fontSize: 11, color: '#4ade80', fontWeight: 800, whiteSpace: 'nowrap' }}>✔ 已击破</span>}
                        {!broken && selected && <span style={{ fontSize: 11, color: '#fde047', fontWeight: 800, whiteSpace: 'nowrap' }}>已选中 ▶</span>}
                      </button>
                    );
                  })}
                  <div className="sp-panel" style={{ marginTop: 10, marginBottom: 0, background: 'rgba(8, 14, 24, 0.85)', padding: 10 }}>
                    <div style={{ fontSize: 12.5, color: '#e2e8f0', marginBottom: 8 }}>
                      <span className="sp-step-tag">2</span>当前选中证词：{r.selectedLineIdx !== null ? <span style={{ color: '#fde68a' }}>第 {r.selectedLineIdx + 1} 句「{sus.lines[r.selectedLineIdx].text.slice(0, 26)}…」</span> : <span style={{ color: '#f87171' }}>未选择（请先点上面一句证词）</span>}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span>当前出示证物：{selClue ? <b style={{ color: '#fde68a' }}>{selClue.icon} {selClue.name}</b> : <span style={{ color: '#f87171' }}>未选择（请点下方证物）</span>}</span>
                      <button className="sp-btn red" onClick={handlePresentUI} data-testid="sp-present-btn"><Zap size={17} /> 矛盾指证！</button>
                    </div>
                  </div>
                </div>

                {r.lastFeedback && (
                  <div className="sp-feedback" data-testid="sp-inter-feedback">
                    <b style={{ color: '#fbbf24' }}>伊蕾娜的提示纸条：</b>{r.lastFeedback}
                  </div>
                )}

                <div className="sp-panel" data-testid="sp-evidence-bag">
                  <h4><span><span className="sp-step-tag">3</span>证物手账（点击选择证物出示 · 共 {r.clueIds.length} 件）</span><span style={{ fontSize: 11.5, color: '#94a3b8' }}>★ 为关键证物</span></h4>
                  <div className="sp-clue-grid">
                    {r.clueIds.map((cid) => {
                      const cl = SP_CLUES[cid];
                      if (!cl) return null;
                      const selected = r.selectedClueId === cid;
                      return (
                        <button key={cid} className={`sp-clue-chip ${selected ? 'selected' : ''}`}
                          onClick={() => { selectEvidence(r, cid); spSfx.click(); forceHud(); }}
                          data-testid={`sp-evidence-${cid}`} data-selected={selected ? '1' : '0'}>
                          <span className="ic">{cl.icon}</span>
                          <span>{cl.isKey ? '★ ' : ''}{cl.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  {selClue && (
                    <div className="sp-clue-detail-strip" data-testid="sp-selected-clue-desc">
                      <b style={{ color: '#ecd39b' }}>【{selClue.name}】</b>：{selClue.desc}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {inPlay && r.mode === 'palace' && (() => {
        const c = getCaseDef(r);
        return (
          <div className="sp-container" data-testid="sp-palace-view">
            <div className="sp-palace-wrap" style={{ backgroundImage: `url(${assetUrl('art/sp_bg_palace.jpg')})` }}>
              <div className="sp-palace-shade" />
              <div className="sp-palace-inner">
                <div className="sp-sec-head">
                  <div>
                    <h2 style={{ color: '#fde68a', letterSpacing: 2 }}>✦ 记忆宫殿 · 逻辑演绎大厅</h2>
                    <p>伊蕾娜与芙莉莲的推理殿堂：将下方记忆卡片填入对应的逻辑槽位，拼出完整的真相因果链。</p>
                  </div>
                  <button className="sp-btn gold" onClick={() => { const res = submitPalace(r); if (res.win) spSfx.palaceWin(); else spSfx.wrong(); forceHud(); }} data-testid="sp-submit-palace">
                    ✦ 完成演绎 · 还原真相
                  </button>
                </div>

                <div className="sp-slots-grid" data-testid="sp-palace-slots">
                  {c.palaceSlots.map((sl, i) => {
                    const cid = r.palaceAssignments[i];
                    const card = cid ? c.palaceCards.find((k) => k.id === cid) : null;
                    const wrong = r.palaceWrongSlots.includes(i);
                    return (
                      <div key={sl.id} className={`sp-slot ${wrong ? 'wrong' : ''}`} data-testid={`sp-slot-${i}`} data-wrong={wrong ? '1' : '0'}
                        onClick={() => {
                          if (selectedPalaceCard) {
                            setPalaceSlot(r, i, selectedPalaceCard);
                            setSelectedPalaceCard(null);
                            spSfx.palacePlace();
                            forceHud();
                          }
                        }}>
                        <div className="sp-slot-q">槽位 {i + 1} · {sl.question}</div>
                        <div className={`sp-slot-val ${card ? '' : 'empty'}`}>
                          {card ? <><span style={{ fontSize: 20 }}>{card.icon}</span> {card.title}</> : '【点击下方卡片选择后在此填入，或用下方下拉框选择】'}
                        </div>
                        <select value={cid || ''} onClick={(e) => e.stopPropagation()} onChange={(e) => {
                          const v = e.target.value;
                          if (v) { setPalaceSlot(r, i, v); spSfx.palacePlace(); forceHud(); }
                          else { clearPalaceSlot(r, i); forceHud(); }
                        }} data-testid={`sp-slot-select-${i}`}>
                          <option value="">— 请选择记忆碎片 —</option>
                          {c.palaceCards.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.title}</option>)}
                        </select>
                        {cid && (
                          <div style={{ marginTop: 6, display: 'flex', justifyContent: 'flex-end' }}>
                            <button className="sp-btn ghost" style={{ minHeight: 26, padding: '2px 8px', fontSize: 11 }} onClick={(e) => { e.stopPropagation(); clearPalaceSlot(r, i); forceHud(); }} data-testid={`sp-slot-clear-${i}`}>清空此槽</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {selectedPalaceCard && (
                  <div className="sp-feedback hint" style={{ marginBottom: 10 }} data-testid="sp-pcard-selected-banner">
                    已选中记忆碎片【{c.palaceCards.find((k) => k.id === selectedPalaceCard)?.title}】→ 现在点击上方任意一个推理槽即可填入！
                  </div>
                )}

                <h4 style={{ color: '#ecd39b', fontSize: 14, margin: '8px 0 10px' }}>记忆碎片候选池（{c.palaceCards.length} 张 · 含干扰项，点击卡片选中后再点槽位填入）</h4>
                <div className="sp-pcard-grid">
                  {c.palaceCards.map((k) => {
                    const usedIn = r.palaceAssignments.indexOf(k.id);
                    const selected = selectedPalaceCard === k.id;
                    return (
                      <button key={k.id} className={`sp-pcard ${selected ? 'selected' : ''} ${usedIn >= 0 && !selected ? 'used' : ''}`}
                        onClick={() => { setSelectedPalaceCard(selected ? null : k.id); spSfx.click(); forceHud(); }}
                        data-testid={`sp-pcard-${k.id}`} data-selected={selected ? '1' : '0'} data-used-slot={usedIn}>
                        <div className="t" style={{ color: selected ? '#fde047' : k.color }}><span>{k.icon}</span>{k.title}</div>
                        <div className="s">{k.sub}{usedIn >= 0 ? `（已置于槽位 ${usedIn + 1}）` : ''}</div>
                      </button>
                    );
                  })}
                </div>

                {r.palaceHints.length > 0 && (
                  <div className="sp-feedback" style={{ marginTop: 12 }} data-testid="sp-palace-hints">
                    <b>记忆碎片产生排斥（以下槽位拼错）：</b>
                    {r.palaceHints.map((h, i) => <div key={i}>· {h}</div>)}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {inPlay && r.mode === 'reenact' && (() => {
        const c = getCaseDef(r);
        const st = c.reenactSteps[r.reenactIdx] || c.reenactSteps[0];
        return (
          <div className="sp-container" data-testid="sp-reenact-view">
            <div className="sp-sec-head">
              <div>
                <h2>记忆宫殿 · 犯罪与真相完整重演</h2>
                <p>逻辑链已闭合。记忆宫殿正在将零散的证据还原成十五年前与今夜的完整因果链。</p>
              </div>
              <button className="sp-btn gold" onClick={() => { advanceReenact(r); spSfx.clockChime(); forceHud(); }} data-testid="sp-reenact-next">
                {r.reenactIdx + 1 >= c.reenactSteps.length ? '完成重演 · 进入结案' : '下一幕重演'} <ChevronRight size={15} />
              </button>
            </div>
            <div className="sp-reenact" style={{ backgroundImage: `url(${assetUrl(c.reenactBg)})` }} data-testid="sp-reenact-scene" data-step={r.reenactIdx}>
              <div className="sp-spot-ring" style={{ left: `${st.focusX}%`, top: `${st.focusY}%` }} />
              <div className="sp-reenact-tag" style={{ left: `${st.focusX}%`, top: `${Math.max(8, st.focusY - 21)}%`, background: st.color }}>{st.actor}</div>
            </div>
            <div className="sp-panel" style={{ borderColor: st.color }}>
              <div className="sp-eyebrow">RECONSTRUCTION {r.reenactIdx + 1} / {c.reenactSteps.length}</div>
              <h3 className="sp-serif" style={{ color: '#fde68a', fontSize: 22, margin: '6px 0 8px' }} data-testid="sp-reenact-title">{st.title}</h3>
              <p style={{ color: '#eef2f6', fontSize: 15, lineHeight: 1.85, margin: 0 }} data-testid="sp-reenact-text">{st.text}</p>
            </div>
          </div>
        );
      })()}

      {inPlay && r.mode === 'caseEnd' && (
        <div className="sp-container" data-testid="sp-case-end">
          <div className="sp-card" style={{ textAlign: 'center', padding: 32, borderColor: '#fbbf24' }}>
            <div className="sp-eyebrow" style={{ justifyContent: 'center' }}>CASE CLOSED · 真相大白</div>
            <h2 className="sp-serif" style={{ fontSize: 32, color: '#fde68a', margin: '10px 0 14px' }}>{getCaseDef(r).name} · 侦破成功！</h2>
            <div style={{ fontSize: 74, fontWeight: 900, color: r.caseRank === 'S' ? '#fbbf24' : r.caseRank === 'A' ? '#e2e8f0' : '#fb923c', lineHeight: 1.1, textShadow: '0 0 30px rgba(251,191,36,0.35)' }} data-testid="sp-case-rank">{r.caseRank || 'A'}</div>
            <p style={{ color: '#cbd5e1' }}>评级说明：S = 问询零失误且记忆宫殿一次拼对；A = 指错不超过 2 次。本案累计指错 {r.mistakes} 次、记忆宫殿重排 {r.palaceMistakes} 次、全部热点勘查率 {r.clueCollectPct}%。</p>
            <p style={{ color: '#5eead4', fontWeight: 700 }}>已解锁下一案：{r.caseIndex + 1 < SP_CASES.length ? SP_CASES[r.caseIndex + 1].name : ''}（同时已记录最佳评级到本地存档）</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
              <button className="sp-btn gold" onClick={() => startRun(r.caseIndex + 1)} data-testid="sp-next-case">进入下一案 <ChevronRight size={16} /></button>
              <button className="sp-btn" onClick={() => { openArcade(); }} data-testid="sp-case-end-arcade"><Gem size={14} /> 去消消乐街机领护身符</button>
              <button className="sp-btn ghost" onClick={() => { setView('home'); viewRef.current = 'home'; forceHud(); }} data-testid="sp-back-home-end">返回案件大厅</button>
            </div>
          </div>
        </div>
      )}

      {inPlay && r.mode === 'finalChoice' && (
        <div className="sp-home" style={{ backgroundImage: `url(${assetUrl('art/sp_bg_theater.jpg')})` }} data-testid="sp-final-choice">
          <div className="sp-home-shade" />
          <div className="sp-home-inner" style={{ maxWidth: 1080 }}>
            <div className="sp-eyebrow">FINAL CHOICE · 菲莉亚娜 3 年 · 23:53</div>
            <h2 className="sp-serif" style={{ fontSize: 34, color: '#fde68a', margin: '10px 0' }}>午夜钟声前，白银城的黎明由你抉择</h2>
            <p style={{ color: '#e2e8f0', fontSize: 15, lineHeight: 1.8, maxWidth: 860 }}>
              灰铃把《责任豁免令》原件与三百四十二名遇难者名单交到你的手边。午夜十二点的钟声还有七分钟敲响——你可以让真相像野火一样烧遍广场，也可以让它走上庄严的法庭，或者……让这座城市先睡一个安稳觉。
            </p>
            <div className="sp-branch-grid">
              <button className="sp-branch-card" onClick={() => { chooseFinalBranch(r, 'dawn'); recordEndingsIfNeeded(r); forceHud(); }} data-testid="sp-branch-dawn">
                <span className="sp-badge" style={{ alignSelf: 'flex-start', color: '#fbbf24' }}>TRUE END · 路线 A</span>
                <h3 className="sp-serif" style={{ margin: 0, fontSize: 20, color: '#fde68a' }}>公开全部真相 · 交给报业与市民</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: '#cbd5e1' }}>把《豁免令》与名单复印送往全城的自由报业与工会广场。让阳光和民意融化十五年的浓雾——可能伴随动荡，但真相不再属于任何密室。</p>
                <span className="sp-btn gold" style={{ marginTop: 'auto' }}>选择这条黎明之路 <ArrowRight size={14} /></span>
              </button>
              <button className="sp-branch-card" onClick={() => { chooseFinalBranch(r, 'justice'); recordEndingsIfNeeded(r); forceHud(); }} data-testid="sp-branch-justice">
                <span className="sp-badge" style={{ alignSelf: 'flex-start', color: '#5eead4' }}>TRUE END · 路线 B</span>
                <h3 className="sp-serif" style={{ margin: 0, fontSize: 20, color: '#99f6e4' }}>移交监察庭 · 以法庭审判清算</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: '#cbd5e1' }}>连夜递交王室监察庭与独立法官密令，用法律程序把每一位签字者钉在被告席上，避免无辜市民在骚乱中受伤。缓慢，但步步为营。</p>
                <span className="sp-btn cyan" style={{ marginTop: 'auto' }}>选择法庭衡平之路 <ArrowRight size={14} /></span>
              </button>
              <button className="sp-branch-card" onClick={() => { chooseFinalBranch(r, 'standard'); recordEndingsIfNeeded(r); forceHud(); }} data-testid="sp-branch-standard">
                <span className="sp-badge" style={{ alignSelf: 'flex-start', color: '#cbd5e1' }}>NORMAL END</span>
                <h3 className="sp-serif" style={{ margin: 0, fontSize: 20, color: '#e2e8f0' }}>封存副本 · 按表面罪名移交结案</h3>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.7, color: '#94a3b8' }}>先让剧院和市面上的恐慌平息下来：把液银失窃与纵火责任按现行证据移交环河警局结案，十五年前的真相暂时封入档案。也许……只是暂时。</p>
                <span className="sp-btn ghost" style={{ marginTop: 'auto' }}>选择常规结案之路 <ArrowRight size={14} /></span>
              </button>
            </div>
          </div>
        </div>
      )}

      {inPlay && r.mode === 'ending' && (() => {
        const ed = getSpEnding(r.endingId || 'ending_dawn');
        const isBad = ed.kind === 'bad';
        return (
          <div className="sp-end-hero" style={{ backgroundImage: `url(${assetUrl(ed.bg)})` }} data-testid="sp-ending-screen" data-ending-id={ed.id}>
            <div className="sp-end-shade" />
            <div className="sp-end-inner" style={isBad ? { borderColor: 'rgba(244,63,94,0.6)' } : {}}>
              <div className="sp-eyebrow" style={{ color: isBad ? '#fb7185' : '#fbbf24' }}>{ed.badge} · 结局已收录进图鉴</div>
              <h2 className="sp-serif" style={{ fontSize: 34, color: isBad ? '#fda4af' : '#fde68a', margin: '8px 0 10px' }} data-testid="sp-ending-title">{ed.title}</h2>
              <p style={{ fontSize: 14.5, color: '#d6d2c8', lineHeight: 1.8, marginBottom: 20 }}>{ed.desc}</p>

              <div>
                {ed.script.map((ln, i) => {
                  const cm = charMeta(ln.speaker);
                  return (
                    <div key={i} className="sp-end-script-line">
                      {ln.speaker !== 'narrator' && <img src={assetUrl(cm.avatar)} alt={cm.name} />}
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 800, color: ln.speaker === 'narrator' ? '#d9ab4c' : cm.color, marginBottom: 4 }}>{ln.customName || cm.name}</div>
                        <div style={{ fontSize: 13.5, lineHeight: 1.75, color: '#e7e5e0' }}>{ln.text}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 20 }}>
                {isBad ? (
                  <>
                    <button className="sp-btn gold" onClick={() => { retryFromBadEnding(r); spSfx.page(); forceHud(); }} data-testid="sp-retry-bad-ending">✨ 恢复全部理智 · 重试本段（保留全部证物）</button>
                    <button className="sp-btn cyan" onClick={openArcade} data-testid="sp-bad-arcade"><Gem size={14} /> 去街机赢护身符护盾</button>
                    <button className="sp-btn" onClick={() => startRun(r.caseIndex)} data-testid="sp-restart-case-bad">重开本案</button>
                    <button className="sp-btn ghost" onClick={() => { setView('home'); viewRef.current = 'home'; forceHud(); }} data-testid="sp-bad-back-home">返回大厅</button>
                  </>
                ) : (
                  <>
                    <button className="sp-btn gold" onClick={() => { setView('home'); viewRef.current = 'home'; forceHud(); }} data-testid="sp-ending-home">返回大厅查看结局收集</button>
                    <button className="sp-btn cyan" onClick={() => startRun(r.caseIndex)} data-testid="sp-replay-this-case">重新游玩本案件</button>
                    <button className="sp-btn" onClick={openArcade} data-testid="sp-ending-arcade"><Gem size={14} /> 玩一局液银消消乐</button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 矛盾指证冲击特效 */}
      {objectionFx && (
        <div className="sp-obj-overlay" data-testid="sp-objection-fx">
          <div className="sp-obj-banner"><span>矛盾指证！</span></div>
          <div className="sp-obj-card">
            <span className="ic">{objectionFx.icon}</span>
            <div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>决定性证物 · {objectionFx.clueDesc}</div>
              <b>「{objectionFx.name}」</b>
            </div>
          </div>
        </div>
      )}

      {/* 证物手账总览弹窗 */}
      {showJournal && (
        <div className="sp-modal-mask" onClick={() => setShowJournal(false)}>
          <div className="sp-modal" style={{ maxWidth: 780 }} onClick={(e) => e.stopPropagation()} data-testid="sp-journal-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>侦探证物手账（{inPlay ? r.clueIds.length : 0} 件）</h3>
              <button className="sp-btn ghost" onClick={() => setShowJournal(false)} data-testid="sp-journal-close"><X size={16} /></button>
            </div>
            <p style={{ fontSize: 12.5, color: '#9fb3c4' }}>所有在搜查中找到的证物与问询中解锁的关键证词都会记入此处。前两案的关联证物会自动作为「跨案记忆证物」带入后续案件。</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {(inPlay ? r.clueIds : []).map((cid) => {
                const cl = SP_CLUES[cid];
                if (!cl) return null;
                return (
                  <div key={cid} style={{ padding: 10, borderRadius: 10, background: 'rgba(18,28,42,0.85)', border: '1px solid rgba(217,171,76,0.28)' }}>
                    <div style={{ fontWeight: 800, fontSize: 13, color: cl.isKey ? '#fde047' : '#e2e8f0', marginBottom: 4 }}>{cl.icon} {cl.name} {cl.isKey ? '★' : ''}</div>
                    <div style={{ fontSize: 11, color: '#7dd3fc', marginBottom: 5 }}>{cl.tag} · 第 {cl.originCase} 案</div>
                    <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.6 }}>{cl.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 推理指南弹窗 */}
      {showHelp && (
        <div className="sp-modal-mask" onClick={() => setShowHelp(false)}>
          <div className="sp-modal" onClick={(e) => e.stopPropagation()} data-testid="sp-help-modal">
            <h3>白银雾都 · 推理指南</h3>
            <div style={{ fontSize: 13.5, lineHeight: 1.85 }}>
              <p><b style={{ color: '#fbbf24' }}>① 现场搜查（侦察）：</b>点击场景中的放大镜热点收集证物。关键线索以 <b>★</b> 标记，全部收齐后方可进入问询。泛着蓝光的隐藏线索肉眼看不见——点击右上角【液银共鸣视野】（或下方的青色提示按钮）让它们显现！</p>
              <p><b style={{ color: '#fbbf24' }}>② 问询指证（判断）：</b>严格按「<b>1 点一句证词 → 2 点一件证物 → 3 点红色【矛盾指证！】按钮</b>」三步操作。证人只有说谎的那几句可以被击破（点真话说错话会扣 1 点理智）。每个谎言都支持 1～3 个合理的对应证物，不会故意刁难唯一解。</p>
              <p><b style={{ color: '#fbbf24' }}>③ 理智与坏结局：</b>初始理智 5 点，每成功指证一句恢复 1 点（不超过 5）。理智归零会进入坏结局《雾中冤罪》——但它也会被永久收录进你的结局图鉴！点击「恢复理智·重试本段」即可满状态原地复活、证据全保留。</p>
              <p><b style={{ color: '#fbbf24' }}>④ 记忆宫殿（逻辑）：</b>把所有线索抽象成「记忆碎片卡」，通过「点卡片→点槽位」或「槽位下拉菜单」填进每一个问题。点「完成演绎」时错误的槽位会变红并给出对应线索的提示，改到全对就能观看完整的「犯罪重演」！</p>
              <p><b style={{ color: '#5eead4' }}>⑤ 多结局收集（4 种）：</b>通关第三案后，在「午夜前的抉择」中有 <b>3 个不同结局</b>（两个真结局 + 一个普通结局）可选；第 <b>4 个坏结局</b>《雾中冤罪》在问询理智归零时解锁。全部 4 个都会记入大厅的【结局收集图鉴】。</p>
              <p><b style={{ color: '#f43f5e' }}>⑥ 《开心消消乐》联动街机：</b>顶栏随时可打开事务所角落的联动街机「液银消消乐」！玩 6×6 三消达到目标分数，即可领取<b>【街机护身符】</b>——在问询中替你抵挡一次指证扣理智！（最高纪录永久保存）</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
              <button className="sp-btn gold" onClick={() => setShowHelp(false)} data-testid="sp-help-close">明白了，开始推理</button>
            </div>
          </div>
        </div>
      )}

      {/* 液银消消乐街机弹窗 */}
      {showArcade && (() => {
        if (!m3Ref.current) m3Ref.current = createMatch3(Date.now() % 999999);
        const m3 = m3Ref.current;
        return (
          <div className="sp-modal-mask" data-testid="m3-modal" onClick={() => setShowArcade(false)}>
            <div className="sp-arcade-cab" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11.5, color: '#e8c36a' }}>致敬《白银之城》×《开心消消乐》公测联动</span>
                <button className="sp-btn ghost" style={{ minHeight: 28, padding: '2px 8px' }} onClick={() => setShowArcade(false)} data-testid="m3-close"><X size={15} /></button>
              </div>
              <div className="sp-arcade-marquee">✦ 液银消消乐 · 街机厅 ✦</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: '#e2e8f0', flexWrap: 'wrap', gap: 6 }}>
                <span>得分 <b style={{ color: '#fbbf24', fontSize: 18 }} data-testid="m3-score">{m3.score}</b> / {m3.target}</span>
                <span>剩余步数 <b style={{ color: '#67e8f9', fontSize: 18 }} data-testid="m3-moves">{m3.movesLeft}</b></span>
                <span>最高 <b style={{ color: '#c084fc' }}>{Math.max(save.match3Best, m3.score)}</b></span>
              </div>
              <div className="sp-m3-grid" data-testid="m3-grid">
                {m3.grid.map((v, i) => {
                  const meta = M3_TYPES[v] || M3_TYPES[0];
                  return (
                    <button key={i} className={`sp-m3-cell ${m3Selected === i ? 'sel' : ''}`}
                      style={{ background: `radial-gradient(circle at 40% 35%, rgba(255,255,255,0.22), rgba(0,0,0,0.35)), ${meta.color}33`, borderColor: `${meta.color}66` }}
                      onClick={() => handleM3CellClick(i)} data-testid={`m3-cell-${i}`} data-type={v}>
                      {meta.icon}
                    </button>
                  );
                })}
              </div>
              <div style={{ minHeight: 24, fontSize: 12.5, color: '#fde68a', textAlign: 'center' }} data-testid="m3-msg">{m3Msg}</div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', marginTop: 8 }}>
                <button className="sp-btn gold" disabled={m3.score < m3.target} onClick={handleClaimM3} data-testid="m3-claim">
                  🛡️ 领取街机护身符（{m3.score >= m3.target * 2 ? 2 : 1} 枚）
                </button>
                <button className="sp-btn" onClick={() => { m3Ref.current = createMatch3(Date.now() % 999999); setM3Selected(null); setM3Msg('新的一局开始！'); forceHud(); }} data-testid="m3-restart"><RotateCcw size={14} /> 重开一局</button>
                <button className="sp-btn ghost" onClick={() => setShowArcade(false)} data-testid="m3-close-bottom">返回调查</button>
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8', textAlign: 'center' }}>规则：相邻交换凑三同色，非三连自动弹回不扣步数。达到 {M3_TARGET} 分即可领护身符（在问询中抵挡指错扣理智）！</div>
            </div>
          </div>
        );
      })()}

      {shakeKey > 0 && <div style={{ display: 'none' }} data-shake={shakeKey} />}
    </div>
  );

  return createPortal(root, document.body);
};

export default SpGame;
