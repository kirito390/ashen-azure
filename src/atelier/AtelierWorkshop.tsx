import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, PenTool, Compass, Sparkles, Eraser, Undo2, Play, RotateCcw, BookOpen, Check,
  ChevronLeft, ChevronRight, Volume2, VolumeX, Swords, Trash2, RotateCw, Wand2, Trophy, Save, FolderOpen, Move,
} from 'lucide-react';
import {
  Pt, PlacedSign, PlacedSigil, SigilKind, SignKind, SpellProfile,
  SIGILS, SIGIL_ORDER, SIGNS, SIGN_ORDER,
  analyzeSpell, analyzeStrokeToRing, closeOpenRingStrokes, makeSign, ringToStroke,
} from './runeEngine';
import { drawSpellOnParchment, drawSigilSymbol, drawSignSymbol } from './runeDraw';
import { ATELIER_LEVELS, A, evaluateChecklist, isLevelReady } from './atelierLevels';
import { AtelierTrialSim, TrialSnapshot, TRIAL_W, TRIAL_H } from './trialSim';
import { AtelierAudio } from './atelierAudio';
import { speakerImg } from '../components/GameIcons';
import './atelier.css';

type ToolMode = 'pen' | 'compass' | 'sign' | 'sigil' | 'star' | 'erase';

interface DraftSnapshot { strokes: Pt[][]; signs: PlacedSign[]; sigil: PlacedSigil | null; starPoly: { sides: number; r: number } | null; }

interface JournalEntry {
  id: string; levelTitle: string; name: string; grade: string; power: number; neatness: number; date: string;
  draft: DraftSnapshot;
}

const LS_JOURNAL = 'grimoire_atelier_journal_v2';
const LS_CLEARED = 'grimoire_atelier_cleared_v1';
const LS_MASTER = 'grimoire_atelier_master_v1';

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
function saveJson(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* quota safe */ }
}

function compactDraft(d: DraftSnapshot): DraftSnapshot {
  return {
    strokes: d.strokes.map((s) => {
      const out: Pt[] = [];
      for (let i = 0; i < s.length; i += 2) { const p = s[i]!; out.push({ x: Math.round(p.x), y: Math.round(p.y) }); }
      const last = s[s.length - 1];
      if (last && out.length > 0) out.push({ x: Math.round(last.x), y: Math.round(last.y) });
      return out;
    }),
    signs: d.signs.map((s) => ({ ...s })),
    sigil: d.sigil ? { ...d.sigil } : null,
    starPoly: d.starPoly ? { ...d.starPoly } : null,
  };
}

// Cache parchment paper texture once
let paperCache: HTMLCanvasElement | null = null;
function getPaperCanvas(): HTMLCanvasElement {
  if (paperCache) return paperCache;
  const c = document.createElement('canvas');
  c.width = 800; c.height = 800;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(400, 380, 60, 400, 400, 560);
  g.addColorStop(0, '#fbf1d9'); g.addColorStop(0.65, '#f1e2c2'); g.addColorStop(1, '#dcc494');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 800, 800);
  // Paper fibers & specks
  for (let i = 0; i < 3200; i++) {
    const x = (i * 97.13) % 800, y = (i * 57.71) % 800;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(146, 104, 48, 0.07)' : 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(x, y, (i % 3) + 1, 1);
  }
  // Faint geometric guide circles & compass rose
  ctx.strokeStyle = 'rgba(146, 104, 48, 0.13)'; ctx.lineWidth = 1;
  for (const r of [90, 150, 210, 275, 330]) { ctx.beginPath(); ctx.arc(400, 400, r, 0, Math.PI * 2); ctx.stroke(); }
  ctx.setLineDash([4, 8]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(400 + Math.cos(a) * 60, 400 + Math.sin(a) * 60); ctx.lineTo(400 + Math.cos(a) * 346, 400 + Math.sin(a) * 346); ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(120, 53, 15, 0.28)';
  ctx.font = "13px 'Noto Serif SC', serif"; ctx.textAlign = 'center';
  const labels = ['北 · 子', '丑', '寅', '东 · 卯', '辰', '巳', '南 · 午', '未', '申', '西 · 酉', '戌', '亥'];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(labels[k]!, 400 + Math.cos(a) * 356, 400 + Math.sin(a) * 356 + 4);
  }
  // Double ornamental border
  ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)'; ctx.lineWidth = 2.5;
  ctx.strokeRect(18, 18, 764, 764);
  ctx.lineWidth = 1; ctx.strokeRect(25, 25, 750, 750);
  for (const [cx, cy] of [[25, 25], [775, 25], [25, 775], [775, 775]]) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#b45309'; ctx.fillRect(-8, -8, 16, 16);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(120, 53, 15, 0.42)'; ctx.font = "italic 15px Georgia, serif";
  ctx.fillText('Liber Sigillorum · Ex Officina Pilorum Acutorum', 400, 764);
  paperCache = c;
  return c;
}

// Draw mentor template dashed ghost guides so player sees where to trace or place
function drawTemplateGuides(ctx: CanvasRenderingContext2D, levelId: number, time: number) {
  ctx.save();
  ctx.setLineDash([6, 6]); ctx.lineDashOffset = -time * 16;
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)'; ctx.lineWidth = 2;
  if (levelId === 0) {
    // Highlight the gap arc from 0.82π to 1.25π on r=168
    ctx.beginPath(); ctx.arc(400, 400, 168, Math.PI * 0.82, Math.PI * 1.25); ctx.stroke();
  }
  ctx.restore();
}

// Mini vector thumbnail for Journal cards
const JournalThumb: React.FC<{ entry: JournalEntry }> = ({ entry }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cvs = ref.current; if (!cvs) return;
    const ctx = cvs.getContext('2d'); if (!ctx) return;
    const S = 196; // render at 196 backing pixels, crisp downscaled by CSS
    cvs.width = S; cvs.height = S;
    const prof = analyzeSpell(entry.draft.strokes, entry.draft.signs, entry.draft.sigil, entry.draft.starPoly);
    ctx.fillStyle = '#f7ecd2'; ctx.fillRect(0, 0, S, S);
    const k = S / 800;
    const cx = prof.outer ? prof.outer.cx : 400, cy = prof.outer ? prof.outer.cy : 400;
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.2;
    for (const r of prof.rings) {
      ctx.beginPath(); ctx.arc(r.cx, r.cy, r.r * k, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = prof.elemColor; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(r.cx, r.cy, (r.r - 7) * k, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.2;
    }
    for (const or of prof.openRings) {
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#0284c7';
      ctx.beginPath(); ctx.arc(or.cx, or.cy, or.r * k, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (entry.draft.starPoly) {
      const sp = entry.draft.starPoly;
      const n = sp.sides, st = n >= 5 ? 2 : 1;
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (((i * st) % n) / n) * Math.PI * 2 - Math.PI / 2;
        const px = (cx - 400) * k + S / 2 + Math.cos(a) * sp.r * k, py = (cy - 400) * k + S / 2 + Math.sin(a) * sp.r * k;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // Connect active signs
    if (prof.signs.length >= 2) {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.2; ctx.globalAlpha = 0.7;
      ctx.beginPath();
      prof.signs.forEach((s, i) => { const px = s.x * k, py = s.y * k; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (prof.rawSigil) drawSigilSymbol(ctx, prof.rawSigil.kind, prof.rawSigil.x * k, prof.rawSigil.y * k, Math.max(12, (prof.rawSigil.size || 40) * k * 1.15), SIGILS[prof.rawSigil.kind].color, false);
    for (const sg of prof.rawSigns) drawSignSymbol(ctx, sg.kind, sg.x * k, sg.y * k, Math.max(8, 24 * k * 1.45), sg.angle, sg.inverted, false, 1);
  }, [entry]);
  return <canvas ref={ref} width={196} height={196} className="j-thumb-canvas" />;
};

const AtelierStoryModal: React.FC<{
  title: string; subtitle: string; cg: string; lines: { speaker: string; name: string; color: string; text: string }[];
  onDone: () => void;
}> = ({ title, subtitle, cg, lines, onDone }) => {
  const [idx, setIdx] = useState(0);
  const [chars, setChars] = useState(0);
  const line = lines[idx] || lines[0];
  useEffect(() => {
    setChars(0);
    if (!line) return;
    let n = 0;
    const t = window.setInterval(() => { n += 2; setChars(n); if (n >= line.text.length) window.clearInterval(t); }, 22);
    return () => window.clearInterval(t);
  }, [idx, line?.text]);

  if (!line) return null;
  const typing = chars < line.text.length;
  const next = () => {
    if (typing) { setChars(line.text.length); return; }
    if (idx < lines.length - 1) setIdx(idx + 1); else onDone();
  };

  return (
    <div className="at-modal-backdrop" onClick={next}>
      <div className="at-story-card" onClick={(e) => e.stopPropagation()}>
        <div className="at-story-bg" style={{ backgroundImage: `url(${cg})` }} />
        <div className="at-story-shade" />
        <div className="at-story-top">
          <span>{subtitle}</span>
          <button className="at-ghost-btn" onClick={onDone}>跳过剧情 →</button>
        </div>
        <div className="at-story-bottom">
          <h2>{title}</h2>
          <div className="at-dialog-box" onClick={next}>
            {line.speaker !== 'nar' && speakerImg(line.speaker) && <img className="at-portrait" src={speakerImg(line.speaker)} alt={line.name} style={{ borderColor: line.color }} />}
            <div className="at-dialog-text">
              <strong style={{ color: line.color }}>{line.name}</strong>
              <p>{line.text.slice(0, chars)}<span className="at-caret">{typing ? '▎' : ''}</span></p>
              <span className="at-next-hint">{typing ? '点击显示全文' : idx === lines.length - 1 ? '点击开始执笔试炼 ✦' : `点击继续（${idx + 1}/${lines.length}）▼`}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AtelierWorkshop: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const audioRef = useRef<AtelierAudio | null>(null);
  if (!audioRef.current) audioRef.current = new AtelierAudio();
  const audio = audioRef.current;

  const [levelId, setLevelId] = useState(0);
  const level = ATELIER_LEVELS[levelId] || ATELIER_LEVELS[0]!;

  const initialDraft = useMemo(() => ATELIER_LEVELS[0]!.buildDraft(), []);
  const [strokes, setStrokes] = useState<Pt[][]>(initialDraft.strokes);
  const [signs, setSigns] = useState<PlacedSign[]>(initialDraft.signs);
  const [sigil, setSigil] = useState<PlacedSigil | null>(initialDraft.sigil);
  const [starPoly, setStarPoly] = useState<{ sides: number; r: number } | null>(initialDraft.starPoly);

  const profile = useMemo(() => analyzeSpell(strokes, signs, sigil, starPoly), [strokes, signs, sigil, starPoly]);
  const checklist = useMemo(() => evaluateChecklist(levelId, profile), [levelId, profile]);
  const levelReady = useMemo(() => isLevelReady(levelId, profile), [levelId, profile]);

  const [view, setView] = useState<'draw' | 'trial'>('draw');
  const [tool, setTool] = useState<ToolMode>('pen');
  const [activeSignKind, setActiveSignKind] = useState<SignKind>('column');
  const [activeSigilKind, setActiveSigilKind] = useState<SigilKind>('fire');
  const [starSides, setStarSides] = useState(5);
  const [selectedSignId, setSelectedSignId] = useState<string | null>(null);
  const [showChecklist, setShowChecklist] = useState(true);

  const [storyOpen, setStoryOpen] = useState(true);
  const [journalOpen, setJournalOpen] = useState(false);
  const [clearModal, setClearModal] = useState(false);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [clearedMap, setClearedMap] = useState<Record<string, string>>(() => loadJson<Record<string, string>>(LS_CLEARED, {}));
  const [journal, setJournal] = useState<JournalEntry[]>(() => loadJson<JournalEntry[]>(LS_JOURNAL, []));
  const [masterBadge, setMasterBadge] = useState<boolean>(() => !!loadJson<string>(LS_MASTER, ''));
  const [trialSnap, setTrialSnap] = useState<TrialSnapshot | null>(null);
  const [sandboxSub, setSandboxSub] = useState<'swarm' | 'dummy' | 'crystals'>('swarm');
  const [trialKey, setTrialKey] = useState(0);

  // Refs for 60fps canvas loops
  const paperCanvasRef = useRef<HTMLCanvasElement>(null);
  const trialCanvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<AtelierTrialSim | null>(null);
  const profileRef = useRef(profile); profileRef.current = profile;
  const strokesRef = useRef(strokes); strokesRef.current = strokes;
  const viewRef = useRef(view); viewRef.current = view;
  const toolRef = useRef(tool); toolRef.current = tool;
  const selectedRef = useRef(selectedSignId); selectedRef.current = selectedSignId;
  const starPolyRef = useRef(starPoly); starPolyRef.current = starPoly;
  const hoverSignRef = useRef<string | null>(null);
  const drawRef = useRef<{
    active: boolean; mode: ToolMode; pts: Pt[]; sx: number; sy: number; cx: number; cy: number;
    dragSignId: string | null; moved: boolean; startSX: number; startSY: number;
  }>({ active: false, mode: 'pen', pts: [], sx: 0, sy: 0, cx: 400, cy: 400, dragSignId: null, moved: false, startSX: 0, startSY: 0 });
  const hoverTrialRef = useRef<{ x: number; y: number } | null>(null);
  const historyRef = useRef<DraftSnapshot[]>([]);
  const clearShownRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const pushHistory = useCallback(() => {
    historyRef.current.push({
      strokes: strokesRef.current.map((s) => s.map((p) => ({ ...p }))),
      signs: signs.map((s) => ({ ...s })),
      sigil: sigil ? { ...sigil } : null,
      starPoly: starPoly ? { ...starPoly } : null,
    });
    if (historyRef.current.length > 30) historyRef.current.shift();
  }, [signs, sigil, starPoly]);

  const doUndo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (!prev) { showToast('没有可撤销的笔触了'); return; }
    setStrokes(prev.strokes); setSigns(prev.signs); setSigil(prev.sigil); setStarPoly(prev.starPoly);
    setSelectedSignId(null);
    audio.place();
  }, [audio, showToast]);

  const loadDraft = useCallback((idx: number) => {
    const lv = ATELIER_LEVELS[idx] || ATELIER_LEVELS[0]!;
    const d = lv.buildDraft();
    setStrokes(d.strokes); setSigns(d.signs); setSigil(d.sigil); setStarPoly(d.starPoly);
    setSelectedSignId(null); historyRef.current = [];
  }, []);

  const goLevel = useCallback((idx: number, withStory = true) => {
    const safe = Math.max(0, Math.min(ATELIER_LEVELS.length - 1, idx));
    simRef.current = null;
    setView('draw');
    setClearModal(false);
    clearShownRef.current = false;
    loadDraft(safe);
    setLevelId(safe);
    setStoryOpen(withStory);
  }, [loadDraft]);

  const enterTrial = useCallback(() => {
    if (!levelReady) { audio.error(); showToast('法阵尚未满足本课全部课题条件（查看左侧清单打勾项）'); return; }
    audio.unlock();
    simRef.current = new AtelierTrialSim(level.mode, levelId, profileRef.current, audio);
    setTrialSnap(simRef.current.getState());
    clearShownRef.current = false;
    setClearModal(false);
    setView('trial');
    setTrialKey((k) => k + 1);
    audio.place();
  }, [levelReady, level.mode, levelId, audio, showToast]);

  // Restart current trial with latest spell
  const restartTrial = useCallback(() => {
    if (!simRef.current) { enterTrial(); return; }
    simRef.current.setSpell(profileRef.current);
    simRef.current.reset();
    setTrialSnap(simRef.current.getState());
    setClearModal(false);
    clearShownRef.current = false;
    audio.place();
  }, [enterTrial, audio]);

  // Keyboard: undo, Escape, WASD in trial
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); doUndo(); return; }
      if (e.code === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        if (storyOpen) setStoryOpen(false);
        else if (journalOpen) setJournalOpen(false);
        else if (clearModal) setClearModal(false);
        else onClose();
        return;
      }
      if (simRef.current) simRef.current.keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => { if (simRef.current) simRef.current.keys.delete(e.code); };
    const onBlur = () => { if (simRef.current) simRef.current.keys.clear(); };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [doUndo, storyOpen, journalOpen, clearModal, onClose]);

  // Cleanup audio & raf on unmount
  useEffect(() => {
    audio.unlock();
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, [audio]);

  // 60fps canvas render loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let startT = last;
    const loop = (now: number) => {
      const time = (now - startT) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (viewRef.current === 'draw') {
        const cvs = paperCanvasRef.current;
        const ctx = cvs?.getContext('2d');
        if (cvs && ctx) {
          ctx.clearRect(0, 0, 800, 800);
          ctx.drawImage(getPaperCanvas(), 0, 0);
          drawSpellOnParchment(ctx, strokesRef.current, profileRef.current, {
            time, starPoly: starPolyRef.current, selectedSignId: selectedRef.current, hoverSignId: hoverSignRef.current, toolMode: toolRef.current,
          });
          drawTemplateGuides(ctx, levelId, time);

          // Live in-progress drawing preview
          const dr = drawRef.current;
          if (dr.active) {
            if (dr.mode === 'compass') {
              const lastP = dr.pts[dr.pts.length - 1] || { x: dr.sx, y: dr.sy };
              const r = Math.max(0, Math.hypot(lastP.x - dr.sx, lastP.y - dr.sy));
              ctx.save();
              ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 3.5; ctx.setLineDash([10, 6]);
              ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 10;
              ctx.beginPath(); ctx.arc(dr.sx, dr.sy, Math.max(1, r), 0, Math.PI * 2); ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = '#0369a1'; ctx.beginPath(); ctx.arc(dr.sx, dr.sy, 5, 0, Math.PI * 2); ctx.fill();
              ctx.font = "bold 20px 'Noto Sans SC', sans-serif";
              ctx.fillText(`R = ${Math.round(r)}`, dr.sx + 12, dr.sy - 12);
              ctx.restore();
            } else if (dr.pts.length >= 2) {
              ctx.save();
              ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
              ctx.beginPath(); ctx.moveTo(dr.pts[0]!.x, dr.pts[0]!.y);
              for (let i = 1; i < dr.pts.length; i++) ctx.lineTo(dr.pts[i]!.x, dr.pts[i]!.y);
              ctx.stroke();
              ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.4;
              ctx.stroke();
              // Live ring-closure percentage badge near tip
              if (dr.pts.length >= 12) {
                const rf = analyzeStrokeToRing(dr.pts, 'live');
                if (rf) {
                  const pTip = dr.pts[dr.pts.length - 1]!;
                  const pct = Math.round(rf.coverage * 100);
                  ctx.fillStyle = rf.closed ? 'rgba(22, 163, 74, 0.92)' : 'rgba(15, 23, 42, 0.82)';
                  ctx.beginPath(); ctx.roundRect(pTip.x + 14, pTip.y - 30, 92, 28, 8); ctx.fill();
                  ctx.fillStyle = '#ffffff'; ctx.font = "bold 15px 'Noto Sans SC', sans-serif";
                  ctx.fillText(rf.closed ? `闭合 ${pct}%` : `轨迹 ${pct}%`, pTip.x + 22, pTip.y - 10);
                }
              }
              ctx.restore();
            }
          }

          // Sparkle motes around closed outer ring
          const p = profileRef.current;
          if (p.outer) {
            ctx.save();
            for (let i = 0; i < 18; i++) {
              const a = time * (0.4 + (i % 3) * 0.15) + (i / 18) * Math.PI * 2;
              const rr = p.outer.r + Math.sin(time * 2 + i) * 8;
              ctx.fillStyle = p.elemColor; ctx.globalAlpha = 0.35 + (i % 4) * 0.14;
              ctx.beginPath(); ctx.arc(p.outer.cx + Math.cos(a) * rr, p.outer.cy + Math.sin(a) * rr, 2.4, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
          }
        }
      } else {
        const sim = simRef.current;
        const cvs = trialCanvasRef.current;
        if (sim && cvs) {
          sim.step(dt);
          sim.draw(cvs.getContext('2d')!, hoverTrialRef.current);
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [levelId]);

  // Poll trial snapshot for React HUD + detect win
  useEffect(() => {
    if (view !== 'trial') return;
    const t = window.setInterval(() => {
      const sim = simRef.current; if (!sim) return;
      const s = sim.getState();
      setTrialSnap(s);
      if (s.won && !clearShownRef.current && levelId < 6) {
        clearShownRef.current = true;
        setClearModal(true);
        const nextCleared = { ...clearedMap, [levelId]: s.rank };
        setClearedMap(nextCleared);
        saveJson(LS_CLEARED, nextCleared);
        if (levelId === 5) {
          saveJson(LS_MASTER, '1');
          setMasterBadge(true);
        }
        // Auto-save winning glyph into journal!
        autoSaveJournal(profileRef.current, true);
      }
    }, 110);
    return () => window.clearInterval(t);
  }, [view, levelId, clearedMap]);

  // Live sync spell into sim so player can tweak between casts
  useEffect(() => {
    if (simRef.current) simRef.current.setSpell(profile);
  }, [profile]);

  const autoSaveJournal = (prof: SpellProfile, silent = false) => {
    if (!prof.castable) { if (!silent) showToast('法阵尚未闭合激活，无法收进手账'); return; }
    const entry: JournalEntry = {
      id: `j_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      levelTitle: level.title,
      name: prof.name, grade: prof.grade, power: prof.power, neatness: prof.neatness,
      date: new Date().toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
      draft: compactDraft({ strokes: strokesRef.current, signs, sigil, starPoly }),
    };
    const next = [entry, ...journal].slice(0, 18);
    setJournal(next);
    saveJson(LS_JOURNAL, next);
    if (!silent) { audio.place(); showToast(`已收进法阵手账：《${prof.name}》`); }
  };

  // ---- Parchment pointer helpers ----
  const toPaperPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * 800, y: ((e.clientY - r.top) / Math.max(1, r.height)) * 800 };
  };

  const findSignAt = (x: number, y: number): PlacedSign | null => {
    for (let i = signs.length - 1; i >= 0; i--) {
      const s = signs[i];
      if (s && Math.hypot(s.x - x, s.y - y) < 29) return s;
    }
    return null;
  };

  const onPaperDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    audio.unlock();
    const p = toPaperPt(e);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }

    if (e.button === 2) {
      // Right click deletes hit sign
      const hit = findSignAt(p.x, p.y);
      if (hit) { pushHistory(); setSigns(signs.filter((s) => s.id !== hit.id)); showToast('已移除该楔符'); }
      return;
    }

    // Universal sign grab: pressing directly on an existing keystone always selects & drags it first (even in pen mode)
    const hitSign = findSignAt(p.x, p.y);
    if (hitSign && tool !== 'erase' && tool !== 'sigil' && tool !== 'star') {
      setSelectedSignId(hitSign.id);
      drawRef.current = { ...drawRef.current, active: false, dragSignId: hitSign.id, moved: false, startSX: p.x, startSY: p.y };
      return;
    }

    if (tool === 'sign') {
      // Place new sign (angle radial outward from outer ring center)
      pushHistory();
      const cx = profile.outer ? profile.outer.cx : 400, cy = profile.outer ? profile.outer.cy : 400;
      const angle = Math.atan2(p.y - cy, p.x - cx);
      const ns = makeSign(activeSignKind, p.x, p.y, angle);
      setSigns([...signs, ns]);
      setSelectedSignId(ns.id);
      audio.place();
      showToast(`已放置「${SIGNS[activeSignKind].name}」${activeSignKind === 'thrust' ? '（推力朝符号指向）' : ''}`);
      return;
    }

    if (tool === 'sigil') {
      pushHistory();
      setSigil({ kind: activeSigilKind, x: p.x, y: p.y, size: 44 });
      setSelectedSignId(null);
      audio.place();
      showToast(`已盖印「${SIGILS[activeSigilKind].name}」`);
      return;
    }

    if (tool === 'star') {
      const cx = profile.outer ? profile.outer.cx : 400, cy = profile.outer ? profile.outer.cy : 400;
      const r = Math.max(45, Math.min(340, Math.hypot(p.x - cx, p.y - cy)));
      setStarPoly({ sides: starSides, r });
      audio.place();
      showToast(`已绘入 ${starSides} 芒星轨辅助线`);
      return;
    }

    if (tool === 'erase') {
      eraseAt(p.x, p.y);
      drawRef.current = { ...drawRef.current, active: true, mode: 'erase', pts: [], sx: p.x, sy: p.y, cx: 400, cy: 400, dragSignId: null };
      return;
    }

    // pen or compass
    drawRef.current = { active: true, mode: tool, pts: [p], sx: p.x, sy: p.y, cx: p.x, cy: p.y, dragSignId: null, moved: false, startSX: p.x, startSY: p.y };
    setSelectedSignId(null);
  };

  const eraseAt = (x: number, y: number) => {
    const hit = findSignAt(x, y);
    if (hit) { setSigns((prev) => prev.filter((s) => s.id !== hit.id)); audio.place(); return; }
    if (sigil && Math.hypot(sigil.x - x, sigil.y - y) < 40) { setSigil(null); audio.place(); return; }
    let removed = false;
    setStrokes((prev) => {
      const filtered = prev.filter((s) => !s.some((pt) => Math.hypot(pt.x - x, pt.y - y) < 24));
      if (filtered.length !== prev.length) removed = true;
      return filtered;
    });
    if (removed) audio.pen();
  };

  const onPaperMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toPaperPt(e);
    const dr = drawRef.current;
    if (dr.dragSignId) {
      const id = dr.dragSignId;
      if (Math.hypot(p.x - dr.startSX, p.y - dr.startSY) > 3) dr.moved = true;
      setSigns((prev) => prev.map((s) => s.id === id ? { ...s, x: Math.max(40, Math.min(760, p.x)), y: Math.max(40, Math.min(760, p.y)) } : s));
      return;
    }
    if (dr.active) {
      if (dr.mode === 'erase') { eraseAt(p.x, p.y); return; }
      const last = dr.pts[dr.pts.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 3.2) {
        if (dr.pts.length < 1200) {
          dr.pts.push(p);
          audio.pen();
        }
      }
      return;
    }
    const hover = findSignAt(p.x, p.y);
    hoverSignRef.current = hover ? hover.id : null;
    e.currentTarget.style.cursor = hover ? 'pointer' : (tool === 'pen' || tool === 'compass' ? 'crosshair' : 'cell');
  };

  const onPaperUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    const dr = drawRef.current;
    if (dr.dragSignId) {
      const id = dr.dragSignId;
      dr.dragSignId = null;
      if (dr.moved) audio.place();
      else {
        // Click on existing sign without drag: select it (already selected in down)
      }
      setSelectedSignId(id);
      void id;
      return;
    }
    if (!dr.active) return;
    dr.active = false;
    if (dr.mode === 'erase') return;

    if (dr.mode === 'compass') {
      const r = Math.hypot((dr.pts[dr.pts.length - 1]?.x || dr.sx) - dr.sx, (dr.pts[dr.pts.length - 1]?.y || dr.sy) - dr.sy);
      const finalR = r >= 40 ? r : 140;
      pushHistory();
      const ring = ringToStroke(Math.min(368, finalR), dr.sx, dr.sy, 0, Math.PI * 2, 120);
      const nextStrokes = [...strokesRef.current, ring];
      const nextProf = analyzeSpell(nextStrokes, signs, sigil, starPoly);
      setStrokes(nextStrokes);
      if (!profile.closed && nextProf.closed) { audio.ringClose(); showToast('外环闭合，法阵共鸣激活！'); }
      else audio.place();
      return;
    }

    if (dr.pts.length >= 4) {
      pushHistory();
      const nextStrokes = [...strokesRef.current, dr.pts];
      const nextProf = analyzeSpell(nextStrokes, signs, sigil, starPoly);
      setStrokes(nextStrokes);
      if (!profile.closed && nextProf.closed) { audio.ringClose(); showToast('外环闭合，法阵被唤醒了！'); }
      else if (!nextProf.closed) {
        const rf = analyzeStrokeToRing(dr.pts, 'tmp');
        if (rf && !rf.closed) showToast(`这一圈还差 ${Math.round((1 - rf.coverage) * 100)}% 闭合——可补画缺口或点「补全外环」`);
      }
    } else if (dr.pts.length > 0) {
      // Tap on parchment in pen mode with an open ring: check if clicked near gap to auto-close!
      if (profile.openRings.length > 0) {
        const p = dr.pts[0]!;
        const nearOpen = profile.openRings.some((or) => Math.abs(Math.hypot(p.x - or.cx, p.y - or.cy) - or.r) < 28);
        if (nearOpen) closeAllOpenRings();
      }
    }
  };

  const closeAllOpenRings = () => {
    if (profile.openRings.length === 0) { showToast('当前没有未闭合的缺口圆环'); return; }
    pushHistory();
    const next = closeOpenRingStrokes(strokesRef.current);
    const nextProf = analyzeSpell(next, signs, sigil, starPoly);
    setStrokes(next);
    audio.ringClose();
    showToast(nextProf.closed ? `已补齐缺口！外环闭合，「${nextProf.name}」激活` : '已补全缺口');
  };

  const invertSignById = (id: string) => {
    pushHistory();
    setSigns((prev) => prev.map((s) => s.id === id ? { ...s, inverted: !s.inverted } : s));
    audio.invert();
    showToast('已反转符号朝向（效果反转！）');
  };

  const moveSelectedInsideRing = () => {
    if (!selectedSignId) return;
    const target = signs.find((s) => s.id === selectedSignId);
    if (!target || !profile.outer) { showToast('请先选中一枚楔符，并确保有闭合外环'); return; }
    pushHistory();
    const cx = profile.outer.cx, cy = profile.outer.cy;
    const dx = target.x - cx, dy = target.y - cy;
    const d = Math.max(1, Math.hypot(dx, dy));
    const newR = Math.min(profile.outer.r * 0.68, Math.max(54, d * 0.5));
    const nx = cx + (dx / d) * newR, ny = cy + (dy / d) * newR;
    const newAngle = Math.atan2(ny - cy, nx - cx);
    setSigns(signs.map((s) => s.id === selectedSignId ? { ...s, x: nx, y: ny, angle: newAngle } : s));
    audio.place();
    showToast('已将楔符移入外环回路内！');
  };

  const clearCanvas = () => {
    pushHistory();
    setStrokes([]); setSigns([]); setSigil(null); setStarPoly(null); setSelectedSignId(null);
    audio.place();
    showToast('羊皮纸已铺新，可自由手绘你的法阵');
  };

  const clearStrokesOnly = () => {
    pushHistory();
    setStrokes([]); setSelectedSignId(null);
    showToast('已擦除全部笔迹（保留盖好的印记，可用规尺补画圆环）');
  };

  const selectedSign = signs.find((s) => s.id === selectedSignId) || null;

  // Quick radial placement helper from side panel: place selected sign on ring at a nice free slot
  const placeSignFromPanel = (kind: SignKind) => {
    setActiveSignKind(kind);
    setTool('sign');
    showToast(`已选「${SIGNS[kind].name}」：在画布环内点击放置，或点击右侧「一键入环」快速摆放到空位`);
  };

  const placeSignAutoSlot = (kind: SignKind) => {
    pushHistory();
    const cx = profile.outer ? profile.outer.cx : 400, cy = profile.outer ? profile.outer.cy : 400;
    const r = profile.outer ? Math.min(profile.outer.r * 0.68, 160) : 120;
    // Find angle least crowded by existing active signs
    const angles = signs.map((s) => Math.atan2(s.y - cy, s.x - cx));
    let bestA = -Math.PI / 2, bestScore = -1;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      let minDist = Math.PI;
      for (const b of angles) {
        let diff = Math.abs(a - b);
        while (diff > Math.PI) diff -= Math.PI * 2;
        minDist = Math.min(minDist, Math.abs(diff));
      }
      if (minDist > bestScore) { bestScore = minDist; bestA = a; }
    }
    const sx = cx + Math.cos(bestA) * r, sy = cy + Math.sin(bestA) * r;
    const ns = makeSign(kind, sx, sy, bestA);
    setSigns([...signs, ns]);
    setSelectedSignId(ns.id);
    audio.place();
    showToast(`已将「${SIGNS[kind].name}」摆放到环内空位`);
  };

  const placeSigilCenter = (kind: SigilKind) => {
    pushHistory();
    setActiveSigilKind(kind);
    const cx = profile.outer ? profile.outer.cx : 400, cy = profile.outer ? profile.outer.cy : 400;
    setSigil({ kind, x: cx, y: cy, size: 44 });
    setTool('pen');
    audio.place();
    showToast(`「${SIGILS[kind].name}」已置于法阵中心`);
  };

  // Trial pointer
  const toTrialPt = (e: React.PointerEvent<HTMLCanvasElement>): Pt => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / Math.max(1, r.width)) * TRIAL_W, y: ((e.clientY - r.top) / Math.max(1, r.height)) * TRIAL_H };
  };
  const onTrialDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    audio.unlock();
    const p = toTrialPt(e);
    hoverTrialRef.current = p;
    if (simRef.current) simRef.current.castAt(p.x, p.y);
    setTrialSnap(simRef.current ? simRef.current.getState() : null);
  };

  const completedCount = ATELIER_LEVELS.filter((l) => l.id < 6 && clearedMap[String(l.id)]).length;
  const clearLine = level.clearQuote;
  const rankInfo = trialSnap?.rank || 'A';

  // Expose debug hooks for Playwright verification (only with ?debug=1)
  useEffect(() => {
    if (!window.location.search.includes('debug=1')) return;
    const w = window as unknown as Record<string, unknown>;
    w.__atelierDebug = {
      getProfile: () => analyzeSpell(strokesRef.current, signs, sigil, starPolyRef.current),
      getChecklist: () => evaluateChecklist(levelId, analyzeSpell(strokesRef.current, signs, sigil, starPolyRef.current)),
      isReady: () => isLevelReady(levelId, analyzeSpell(strokesRef.current, signs, sigil, starPolyRef.current)),
      getLevelId: () => levelId,
      getView: () => viewRef.current,
      getTrialState: () => simRef.current ? simRef.current.getState() : null,
      stepTrial: (seconds: number) => {
        const sim = simRef.current; if (!sim) return null;
        const steps = Math.ceil(seconds * 60);
        for (let i = 0; i < steps; i++) sim.step(1 / 60);
        setTrialSnap(sim.getState());
        return sim.getState();
      },
      castTrialAt: (x: number, y: number) => { const r = simRef.current?.castAt(x, y) || false; setTrialSnap(simRef.current?.getState() || null); return r; },
      goLevel: (i: number) => goLevel(i, false),
      enterTrial: () => enterTrial(),
      restartTrial: () => restartTrial(),
      launchSkiff: () => simRef.current?.launchSkiff(),
      closeOpenRings: () => closeAllOpenRings(),
      clearCanvas: () => clearCanvas(),
      addRingStroke: (cx: number, cy: number, r: number) => {
        const next = [...strokesRef.current, ringToStroke(r, cx, cy, 0, Math.PI * 2, 110)];
        setStrokes(next);
      },
      setStrokeData: (s: Pt[][]) => setStrokes(s),
      placeSigil: (k: SigilKind, x = 400, y = 400) => { setSigil({ kind: k, x, y, size: 44 }); },
      addSign: (k: SignKind, x: number, y: number, inverted = false) => {
        const angle = Math.atan2(y - 400, x - 400);
        setSigns((prev) => [...prev, makeSign(k, x, y, angle, inverted)]);
      },
      invertFirstSign: () => { if (signs[0]) invertSignById(signs[0].id); },
      setTool: (t: ToolMode) => setTool(t),
      selectSignKind: (k: SignKind) => { setActiveSignKind(k); setTool('sign'); },
      loadDraftTemplate: (i: number) => loadDraft(i),
    };
    return () => { delete w.__atelierDebug; };
  }, [signs, sigil, starPoly, levelId, enterTrial, restartTrial, goLevel, loadDraft]);

  const body = (
    <div className="atelier-overlay" data-view={view} data-level={levelId}>
      {/* Top header */}
      <header className="atelier-topbar">
        <div className="atelier-brand">
          <span className="at-brand-star">✦</span>
          <div>
            <strong>星环绘阵工坊</strong>
            <span>WITCH HAT ATELIER × 幻界书库</span>
          </div>
          {masterBadge && <span className="at-master-badge" title="已通过终局大考">♛ 星环大魔导师</span>}
        </div>

        <div className="atelier-view-tabs">
          <button className={`at-tab ${view === 'draw' ? 'is-active' : ''}`} onClick={() => setView('draw')}>
            <PenTool size={15} /> 绘阵羊皮纸
          </button>
          <button
            className={`at-tab ${view === 'trial' ? 'is-active' : ''} ${!levelReady && view !== 'trial' ? 'is-dim' : ''}`}
            onClick={() => { if (levelReady) enterTrial(); else showToast('请先满足本课课题清单（全部打勾）再进入试演！'); }}
          >
            <Swords size={15} /> 试演法阵场 {levelReady && view !== 'trial' && <span className="at-dot-ready" />}
          </button>
        </div>

        <div className="atelier-top-actions">
          <div className="at-lesson-nav">
            <button className="at-icon-btn" disabled={levelId <= 0} onClick={() => goLevel(levelId - 1)} title="上一课"><ChevronLeft size={16} /></button>
            <select
              className="at-select"
              aria-label="选择工坊课程"
              value={levelId}
              onChange={(e) => goLevel(Number(e.target.value))}
            >
              {ATELIER_LEVELS.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.id < 6 ? `${lv.title}${clearedMap[String(lv.id)] ? ` [${clearedMap[String(lv.id)]}]` : ''}` : lv.title}
                </option>
              ))}
            </select>
            <button className="at-icon-btn" disabled={levelId >= ATELIER_LEVELS.length - 1} onClick={() => goLevel(levelId + 1)} title="下一课"><ChevronRight size={16} /></button>
          </div>
          <button className="at-icon-btn" onClick={() => setJournalOpen(true)} title="法阵手账（已存法阵可随时载入）">
            <BookOpen size={16} /> <span className="at-btn-label">手账 {journal.length}</span>
          </button>
          <button className="at-icon-btn" onClick={() => setMuted(audio.toggleMute())} title="音效开关">
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button className="at-close-btn" onClick={onClose} title="返回幻界书库大厅（Esc）">
            <X size={17} /> <span className="at-btn-label">返回大厅</span>
          </button>
        </div>
      </header>

      {/* Sub header lesson progress bar */}
      <div className="atelier-subbar">
        <div className="at-sub-lesson">
          <strong>{level.title}</strong>
          <span>{level.subtitle}</span>
        </div>
        <div className="at-progress-chips">
          <span className="at-chip-gold">导师进度：{completedCount}/6 课</span>
          {clearedMap[String(levelId)] && <span className="at-chip-ok">本课已通过 · 最佳 {clearedMap[String(levelId)]} 级</span>}
          <button className="at-mini-btn" onClick={() => setStoryOpen(true)}><BookOpen size={12} /> 重看本课剧情</button>
          <button className="at-mini-btn" onClick={() => loadDraft(levelId)}><FolderOpen size={12} /> 重置导师草稿</button>
        </div>
      </div>

      {view === 'draw' ? (
        <div className="atelier-draw-body">
          {/* Left column: tools & checklist */}
          <aside className="at-left-panel">
            <div className="at-card at-goal-card">
              <div className="at-card-head" onClick={() => setShowChecklist((v) => !v)}>
                <span><Check size={14} /> 本课课题清单</span>
                <b>{checklist.filter((c) => c.done).length}/{checklist.length}</b>
              </div>
              {showChecklist && (
                <>
                  <ul className="at-checklist">
                    {checklist.map((c, i) => (
                      <li key={i} className={c.done ? 'done' : ''}>
                        <span className="at-check-icon">{c.done ? '✓' : '○'}</span>
                        <span>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="at-goal-tip">{level.goalText}</p>
                </>
              )}
            </div>

            <div className="at-card">
              <div className="at-card-title"><PenTool size={13} /> 银尖笔与法器</div>
              <div className="at-tool-grid">
                <button className={`at-tool-btn ${tool === 'pen' ? 'is-active' : ''}`} onClick={() => setTool('pen')} title="自由手绘圆环与线条，绕满一圈闭合"><PenTool size={15} /> 银尖自由笔</button>
                <button className={`at-tool-btn ${tool === 'compass' ? 'is-active' : ''}`} onClick={() => setTool('compass')} title="按住拖动从圆心拉出工整圆环；单击直接生成半径140圆环"><Compass size={15} /> 规尺画圆</button>
                <button className={`at-tool-btn ${tool === 'star' ? 'is-active' : ''}`} onClick={() => setTool('star')} title="在环内绘制多边形星轨几何线"><Sparkles size={15} /> 几何星轨</button>
                <button className={`at-tool-btn ${tool === 'erase' ? 'is-active' : ''}`} onClick={() => setTool('erase')} title="点击或拖动擦除笔迹/符号"><Eraser size={15} /> 墨擦橡皮</button>
              </div>
              {tool === 'star' && (
                <div className="at-star-row">
                  {[3, 4, 5, 6, 8].map((n) => <button key={n} className={`at-chip-btn ${starSides === n ? 'is-active' : ''}`} onClick={() => setStarSides(n)}>{n}芒</button>)}
                </div>
              )}
              <div className="at-quick-row">
                <button className="at-mini-btn gold" onClick={closeAllOpenRings} disabled={profile.openRings.length === 0} title="自动补全所有留缺口的外环">✦ 补全外环闭合</button>
                <button className="at-mini-btn" onClick={doUndo} title="Ctrl+Z"><Undo2 size={12} /> 撤销</button>
                <button className="at-mini-btn" onClick={clearStrokesOnly} title="只擦掉圆环笔迹">擦笔迹</button>
                <button className="at-mini-btn danger" onClick={clearCanvas}>清空</button>
              </div>
              <p className="at-tool-note">小技巧：点击圆环缺口虚线处可一键闭合；<b>Ctrl+Z</b> 撤销任意操作。</p>
            </div>

            <div className="at-card">
              <div className="at-card-title"><Wand2 size={13} /> 元素印 Sigil（置于中心决定属性）</div>
              <div className="at-sigil-row">
                {SIGIL_ORDER.map((k) => (
                  <button
                    key={k}
                    className={`at-sigil-btn ${sigil?.kind === k ? 'is-active' : ''}`}
                    style={{ borderColor: sigil?.kind === k ? SIGILS[k].color : undefined, color: SIGILS[k].color }}
                    onClick={() => placeSigilCenter(k)}
                    title={`${SIGILS[k].desc}（点击立即盖到环中心；也可选盖印工具在任意处盖）`}
                  >
                    <SigilIconMini kind={k} /> <span>{SIGILS[k].name.slice(0, 1)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="at-card at-signs-card">
              <div className="at-card-title"><Sparkles size={13} /> 楔符 Signs（点击放置或摆入空位）</div>
              <div className="at-sign-list">
                {SIGN_ORDER.map((k) => {
                  const info = SIGNS[k];
                  return (
                    <div key={k} className={`at-sign-item ${activeSignKind === k && tool === 'sign' ? 'is-active' : ''}`}>
                      <button className="at-sign-main" onClick={() => placeSignFromPanel(k)} title={`${info.desc}\n【${info.invertedName}】${info.invertedDesc}`}>
                        <SignIconMini kind={k} />
                        <span><b>{info.name}</b><small>{info.desc.split('（')[0].split('：')[0]}</small></span>
                      </button>
                      <button className="at-sign-quick" onClick={() => placeSignAutoSlot(k)} title="自动摆放到环内空隙（角度指向圆外）">入环</button>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Center: Parchment canvas */}
          <main className="at-center-stage">
            <div className="at-parchment-wrap">
              <div className="at-canvas-status-bar">
                <span className={`at-status-pill ${profile.closed ? 'ok' : 'warn'}`}>
                  {profile.closed ? `外环已闭合 · 嵌套 ${profile.rings.length} 层` : profile.openRings.length > 0 ? '外环留有缺口（未激活）' : '未画外环（未激活）'}
                </span>
                <span className="at-hint-line">{level.hintText}</span>
              </div>
              <div className="at-canvas-frame">
                <canvas
                  ref={paperCanvasRef}
                  width={800}
                  height={800}
                  className="at-parchment-canvas"
                  aria-label="法阵羊皮纸画布"
                  onContextMenu={(e) => e.preventDefault()}
                  onPointerDown={onPaperDown}
                  onPointerMove={onPaperMove}
                  onPointerUp={onPaperUp}
                  onPointerCancel={() => { drawRef.current.active = false; drawRef.current.dragSignId = null; }}
                  onDoubleClick={(e) => {
                    const p = toPaperPt(e as unknown as React.PointerEvent<HTMLCanvasElement>);
                    const hit = findSignAt(p.x, p.y);
                    if (hit) invertSignById(hit.id);
                  }}
                />
              </div>
            </div>

            {/* Selected sign inspector */}
            {selectedSign && (
              <div className="at-inspector-bar">
                <span className="at-insp-name" style={{ color: selectedSign.inverted ? '#e879f9' : SIGNS[selectedSign.kind].color }}>
                  {selectedSign.inverted ? SIGNS[selectedSign.kind].invertedName : SIGNS[selectedSign.kind].name}
                </span>
                <button className="at-mini-btn gold" onClick={() => invertSignById(selectedSign.id)}><RotateCw size={12} /> 反转朝向（双击符号亦可）</button>
                <button className="at-mini-btn" onClick={moveSelectedInsideRing}><Move size={12} /> 移入环内</button>
                <button className="at-mini-btn" disabled={!profile.outer} onClick={() => {
                  if (!profile.outer) return;
                  pushHistory();
                  setSigns(signs.map((s) => s.id === selectedSign.id ? { ...s, angle: Math.atan2(s.y - profile.outer!.cy, s.x - profile.outer!.cx) } : s));
                  showToast('已将符号朝向调整为指向圆外径向');
                }}>径向朝外</button>
                <button className="at-mini-btn danger" onClick={() => { pushHistory(); setSigns(signs.filter((s) => s.id !== selectedSign.id)); setSelectedSignId(null); }}><Trash2 size={12} /> 删除</button>
              </div>
            )}
          </main>

          {/* Right column: spell analysis parchment scroll */}
          <aside className="at-right-panel">
            <div className={`at-card at-scroll-card ${profile.closed ? 'is-awake' : ''}`} style={{ borderColor: profile.closed ? `${profile.elemColor}66` : undefined }}>
              <div className="at-scroll-eyebrow">{profile.tag} · 预估评级 <b className="at-grade-inline" style={{ color: profile.elemColor }}>{profile.grade}</b></div>
              <h3 className="at-spell-name" style={{ color: profile.closed ? profile.elemColor : '#92400e' }}>{profile.name}</h3>
              <div className="at-spell-en">{profile.enName}</div>
              <p className="at-spell-desc">{profile.desc}</p>

              {profile.traits.length > 0 && (
                <div className="at-traits-wrap">
                  {profile.traits.map((t) => <span key={t} className="at-trait-chip">{t}</span>)}
                </div>
              )}

              <div className="at-stat-bars">
                <StatBar label="魔力威力" value={Math.min(100, profile.power / 6)} text={`${profile.power}`} color="#fb923c" />
                <StatBar label="射程距离" value={Math.min(100, profile.range / 10)} text={`${profile.range}`} color="#38bdf8" />
                <StatBar label="工整圆度" value={profile.neatness} text={`${profile.neatness}%`} color="#fbbf24" />
                <StatBar label="稳定对称" value={profile.stability} text={`${profile.stability}%（对称 ${profile.symmetry}）`} color="#5eead4" />
              </div>

              <div className="at-readout-grid">
                <div><small>外环半径</small><strong>{profile.outer ? Math.round(profile.outer.r) : '—'}</strong></div>
                <div><small>嵌套环数</small><strong>{profile.rings.length} 层</strong></div>
                <div><small>有效楔符</small><strong>{profile.signs.length} 枚</strong></div>
                <div><small>作用半径</small><strong>{profile.effectRadius || '—'}</strong></div>
              </div>

              {profile.warnings.length > 0 && (
                <div className="at-warn-list">
                  {profile.warnings.map((w, i) => <p key={i}>⚠ {w}</p>)}
                </div>
              )}

              <div className="at-scroll-ctas">
                {!profile.closed && profile.openRings.length > 0 && (
                  <button className="at-primary-btn gold" onClick={closeAllOpenRings}>✦ 补全缺口 · 闭合外环</button>
                )}
                <button className={`at-primary-btn ${levelReady ? 'shine' : ''}`} disabled={!levelReady} onClick={enterTrial}>
                  <Swords size={16} /> 刻入现实 · 前往试演法阵场
                </button>
                <button className="at-secondary-btn" onClick={() => autoSaveJournal(profile, false)} disabled={!profile.castable}>
                  <Save size={14} /> 收藏法阵到「法阵手账」
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : (
        <div className="atelier-trial-body">
          <div className="at-trial-top-cards">
            <div className="at-trial-progress-box">
              <strong>{level.title} · 试演场</strong>
              <span>{trialSnap?.progressLabel || '正在布置试演场…'}</span>
              <small>当前法阵：《{profile.name}》 · 威力 {profile.power}（羊皮纸改动实时生效）</small>
            </div>
            <div className="at-trial-bars">
              {level.mode !== 'fly' && level.mode !== 'ignite' && (
                <>
                  <div className="at-res-line"><span>学徒生命</span><div className="at-res-track"><i style={{ width: `${Math.max(0, ((trialSnap?.playerHp || 0) / 120) * 100)}%`, background: '#fb7185' }} /></div><b>{trialSnap?.playerHp || 120}</b></div>
                  <div className="at-res-line"><span>墨水魔力</span><div className="at-res-track"><i style={{ width: `${Math.min(100, ((trialSnap?.playerMp || 0) / 100) * 100)}%`, background: '#38bdf8' }} /></div><b>{trialSnap?.infiniteMp ? '∞' : (trialSnap?.playerMp || 0)}</b></div>
                </>
              )}
              {level.mode === 'boss' && (
                <div className="at-res-line"><span>魔墨巨像</span><div className="at-res-track"><i style={{ width: `${Math.max(0, ((trialSnap?.bossHp || 0) / Math.max(1, trialSnap?.bossMaxHp || 1)) * 100)}%`, background: '#c084fc' }} /></div><b>{trialSnap?.bossHp}</b></div>
              )}
            </div>
            <div className="at-trial-actions">
              {level.mode === 'fly' && (
                <button className="at-primary-btn gold" disabled={!!trialSnap?.skiff.launched || trialSnap?.won} onClick={() => simRef.current?.launchSkiff()}>
                  <Play size={14} /> {trialSnap?.skiff.launched ? '信使飞行中（点天空补墨）' : '释放光之信使'}
                </button>
              )}
              {level.mode === 'sandbox' && (
                <div className="at-sandbox-modes">
                  {([['swarm', '墨灵潮涌'], ['dummy', 'DPS 巨像'], ['crystals', '魔晶矩阵']] as const).map(([k, label]) => (
                    <button key={k} className={`at-mini-btn ${sandboxSub === k ? 'gold' : ''}`} onClick={() => { simRef.current?.setSandboxSub(k); setSandboxSub(k); setTrialSnap(simRef.current?.getState() || null); }}>{label}</button>
                  ))}
                </div>
              )}
              <button className="at-secondary-btn" onClick={restartTrial}><RotateCcw size={14} /> 重置试演</button>
              <button className="at-secondary-btn" onClick={() => setView('draw')}><PenTool size={14} /> 回羊皮纸改阵</button>
              <button className="at-secondary-btn" onClick={() => setJournalOpen(true)}><BookOpen size={14} /> 手账</button>
            </div>
          </div>

          <div className="at-trial-canvas-wrap">
            <canvas
              key={trialKey}
              ref={trialCanvasRef}
              width={TRIAL_W}
              height={TRIAL_H}
              className="at-trial-canvas"
              aria-label="法阵试演战场画布"
              onPointerDown={onTrialDown}
              onPointerMove={(e) => { hoverTrialRef.current = toTrialPt(e); }}
              onPointerLeave={() => { hoverTrialRef.current = null; }}
            />

            {/* Lost overlay */}
            {trialSnap?.lost && (
              <div className="at-trial-overlay-msg">
                <div className="at-result-card">
                  <div className="at-result-eyebrow" style={{ color: '#fb7185' }}>试炼受挫 · 墨痕未干</div>
                  <h2>{level.mode === 'fly' ? '光之信使坠入了星夜云海' : '墨弹击中了你的施法斗篷！'}</h2>
                  <p>伊蕾娜：「失败只是法阵还差一点微调。把悬浮力加足一点，或者让束缚与净化楔符保护你——再来一次吧。」</p>
                  <div className="at-modal-btns">
                    <button className="at-primary-btn gold" onClick={restartTrial}><RotateCcw size={15} /> 立即重试（保留当前法阵）</button>
                    <button className="at-secondary-btn" onClick={() => setView('draw')}><PenTool size={14} /> 回羊皮纸修改法阵</button>
                  </div>
                </div>
              </div>
            )}

            {/* Clear overlay */}
            {clearModal && trialSnap?.won && (
              <div className="at-trial-overlay-msg">
                <div className="at-result-card victory">
                  <div className="at-result-eyebrow"><Trophy size={15} /> 课题达成 · CONSENT OF THE RING</div>
                  <div className="at-rank-big">{rankInfo}</div>
                  <h2>{level.title} · 试演成功！</h2>
                  <div className="at-result-stats">
                    <div><small>用时</small><b>{trialSnap.elapsed.toFixed(1)}s</b></div>
                    <div><small>施法次数</small><b>{trialSnap.casts}</b></div>
                    <div><small>法阵威力</small><b>{trialSnap.spellPower}</b></div>
                    <div><small>剩余生命</small><b>{trialSnap.playerHp}/{trialSnap.playerMaxHp}</b></div>
                  </div>
                  <div className="at-clear-quote">
                    <strong style={{ color: clearLine.color }}>{clearLine.name}：</strong>{clearLine.text}
                  </div>
                  <div className="at-modal-btns">
                    <button className="at-primary-btn gold" onClick={() => goLevel(levelId + 1)}><Sparkles size={15} /> 前往下一课：{ATELIER_LEVELS[levelId + 1]?.title.split(' · ')[1]}</button>
                    <button className="at-secondary-btn" onClick={restartTrial}>再演一次刷更高评价</button>
                    <button className="at-secondary-btn" onClick={() => setView('draw')}>回羊皮纸欣赏法阵</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile floating trial CTA */}
      {view === 'draw' && (
        <div className="at-mobile-cta-bar">
          <div className="at-mcb-info">
            <strong style={{ color: profile.closed ? profile.elemColor : '#fbbf24' }}>{profile.name}</strong>
            <span>威力 {profile.power} · {levelReady ? '课题清单已达成 ✓' : `清单完成 ${checklist.filter((c) => c.done).length}/${checklist.length}`}</span>
          </div>
          <button
            className="at-primary-btn gold"
            onClick={() => levelReady ? enterTrial() : showToast(`还需完成课题：${checklist.find((c) => !c.done)?.label || '闭合外环'}`)}
          >
            <Swords size={15} /> 前往试演
          </button>
        </div>
      )}

      {/* Toast */}
      {toast && <div className="at-toast">{toast}</div>}

      {/* Story modal */}
      {storyOpen && (
        <AtelierStoryModal
          title={level.title}
          subtitle={level.subtitle}
          cg={level.cg}
          lines={level.intro}
          onDone={() => setStoryOpen(false)}
        />
      )}

      {/* Journal modal */}
      {journalOpen && (
        <div className="at-modal-backdrop" onClick={() => setJournalOpen(false)}>
          <div className="at-journal-card" onClick={(e) => e.stopPropagation()}>
            <div className="at-journal-head">
              <div><h2><BookOpen size={18} /> 我的法阵手账</h2><p>记录你亲手画下的每一枚几何法阵（本地保存）。点击「载入」可随时还原到羊皮纸继续改良或试演！</p></div>
              <button className="at-close-btn" onClick={() => setJournalOpen(false)}><X size={16} /> 关闭</button>
            </div>
            {journal.length === 0 ? (
              <div className="at-journal-empty">手账还是空白的。画好一枚法阵后，点击右侧「收藏法阵到手账」即可永久收录它的矢量手稿。</div>
            ) : (
              <div className="at-journal-grid">
                {journal.map((j) => (
                  <div key={j.id} className="at-journal-item">
                    <JournalThumb entry={j} />
                    <div className="at-j-info">
                      <strong>{j.name}</strong>
                      <span>评级 {j.grade} · 威力 {j.power} · 工整 {j.neatness}%</span>
                      <small>{j.date} · {j.levelTitle}</small>
                      <div className="at-j-btns">
                        <button className="at-mini-btn gold" onClick={() => {
                          setStrokes(j.draft.strokes.map((s) => s.map((p) => ({ ...p }))));
                          setSigns(j.draft.signs.map((s) => ({ ...s })));
                          setSigil(j.draft.sigil ? { ...j.draft.sigil } : null);
                          setStarPoly(j.draft.starPoly ? { ...j.draft.starPoly } : null);
                          setView('draw');
                          setJournalOpen(false);
                          showToast(`已从手账载入《${j.name}》`);
                        }}>载入画布</button>
                        <button className="at-mini-btn danger" onClick={() => {
                          const next = journal.filter((x) => x.id !== j.id);
                          setJournal(next); saveJson(LS_JOURNAL, next);
                        }}>删除</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return createPortal(body, document.body);
};

const StatBar: React.FC<{ label: string; value: number; text: string; color: string }> = ({ label, value, text, color }) => (
  <div className="at-stat-row">
    <span>{label}</span>
    <div className="at-stat-track"><i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>
    <b>{text}</b>
  </div>
);

const SigilIconMini: React.FC<{ kind: SigilKind }> = ({ kind }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, 28, 28);
    drawSigilSymbol(ctx, kind, 14, 14, 11, SIGILS[kind].color, false);
  }, [kind]);
  return <canvas ref={ref} width={28} height={28} style={{ width: 26, height: 26 }} />;
};

const SignIconMini: React.FC<{ kind: SignKind }> = ({ kind }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d'); if (!ctx) return;
    ctx.clearRect(0, 0, 32, 32);
    drawSignSymbol(ctx, kind, 16, 16, 12, 0, false, false, 1);
  }, [kind]);
  return <canvas ref={ref} width={32} height={32} style={{ width: 28, height: 28, flexShrink: 0 }} />;
};

// Speaker map augmentation for Coco happens in GameIcons.tsx.
void A;
