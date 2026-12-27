import { OPERATORS, ENEMIES, TD_COLS, TD_ROWS, TD_CELL, TD_W, TD_H } from './tdData';
import type { Dir } from './tdData';
import { speakerImg } from '../components/GameIcons';
import { assetUrl } from '../game/config';
import {
  getLevelPaths, getLevelDef, tileAt, getRangeSet, getOpDeployCost, effectiveBlockCount, opEffectiveDef,
} from './tdEngine';
import type { TDState, TDOperator, TDEnemy } from './tdEngine';

// High-DPI canvas internal resolution factor
export const RENDER_SCALE = 2;

const imgCache = new Map<string, HTMLImageElement>();
function getImg(src: string): HTMLImageElement {
  let im = imgCache.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  return im;
}

const boardCache = new Map<string, HTMLCanvasElement>();

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCachedBoard(levelId: string): HTMLCanvasElement {
  const cached = boardCache.get(levelId);
  if (cached) return cached;
  const level = getLevelDef(levelId);
  const c = document.createElement('canvas');
  c.width = TD_W * RENDER_SCALE;
  c.height = TD_H * RENDER_SCALE;
  const ctx = c.getContext('2d')!;
  ctx.scale(RENDER_SCALE, RENDER_SCALE);

  const theme = level.theme;
  const isSnow = theme === 'snow';
  const isGold = theme === 'gold' || theme === 'endless';

  // Background base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, TD_H);
  if (isSnow) { bg.addColorStop(0, '#1a2838'); bg.addColorStop(1, '#162232'); }
  else if (isGold) { bg.addColorStop(0, '#1c1624'); bg.addColorStop(1, '#120e18'); }
  else { bg.addColorStop(0, '#1d2f27'); bg.addColorStop(1, '#16251f'); }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TD_W, TD_H);

  // Determine road cells from paths
  const roadSet = new Set<string>();
  for (const path of level.paths) {
    for (const [c, r] of path) roadSet.add(`${c},${r}`);
  }

  for (let r = 0; r < TD_ROWS; r++) {
    for (let col = 0; col < TD_COLS; col++) {
      const x = col * TD_CELL, y = r * TD_CELL;
      const t = level.grid[r][col];
      const seed = (col * 73 + r * 131) % 97;

      if (roadSet.has(`${col},${r}`) && t !== 'M') {
        // Stone road slab
        ctx.fillStyle = isSnow ? '#34455a' : isGold ? '#2f2738' : '#2e353c';
        ctx.fillRect(x, y, TD_CELL, TD_CELL);
        ctx.strokeStyle = 'rgba(0,0,0,0.32)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 1, y + 1, TD_CELL - 2, TD_CELL - 2);
        // Inner slab joints
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
        ctx.beginPath();
        ctx.moveTo(x + TD_CELL * 0.5, y + 4);
        ctx.lineTo(x + TD_CELL * 0.5, y + TD_CELL - 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(x + 3, y + 3, TD_CELL - 6, 5);
      } else if (t !== 'M' && t !== 'S' && t !== 'B') {
        // Non-road terrain
        ctx.fillStyle = isSnow ? (seed % 2 === 0 ? '#243548' : '#26384c') : isGold ? (seed % 2 === 0 ? '#211a2b' : '#241d2f') : (seed % 2 === 0 ? '#22382b' : '#263d2f');
        ctx.fillRect(x, y, TD_CELL, TD_CELL);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.strokeRect(x + 0.5, y + 0.5, TD_CELL - 1, TD_CELL - 1);
        // Little grass blades / snow speckles / gold flecks
        ctx.fillStyle = isSnow ? 'rgba(226,232,240,0.16)' : isGold ? 'rgba(250,204,21,0.12)' : 'rgba(134,239,172,0.12)';
        for (let k = 0; k < 5; k++) {
          const px = x + ((seed * 13 + k * 19) % 50) + 6;
          const py = y + ((seed * 7 + k * 23) % 50) + 6;
          ctx.fillRect(px, py, 3, 2);
        }
      }

      // Scenery walls / rocks on '#'
      if (t === '#') {
        if (isSnow) {
          // Ice crystal cluster
          ctx.fillStyle = '#4c7396';
          ctx.beginPath(); ctx.moveTo(x + 16, y + 50); ctx.lineTo(x + 26, y + 12); ctx.lineTo(x + 40, y + 20); ctx.lineTo(x + 44, y + 52); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#8ecae6';
          ctx.beginPath(); ctx.moveTo(x + 26, y + 12); ctx.lineTo(x + 32, y + 26); ctx.lineTo(x + 26, y + 50); ctx.lineTo(x + 16, y + 50); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#bfe8ff';
          ctx.beginPath(); ctx.moveTo(x + 36, y + 22); ctx.lineTo(x + 50, y + 10); ctx.lineTo(x + 52, y + 50); ctx.lineTo(x + 42, y + 50); ctx.closePath(); ctx.fill();
        } else if (isGold) {
          // Golden pillar block
          const g = ctx.createLinearGradient(x + 12, y, x + 52, y);
          g.addColorStop(0, '#854d0e'); g.addColorStop(0.5, '#eab308'); g.addColorStop(1, '#713f12');
          ctx.fillStyle = g;
          rr(ctx, x + 12, y + 10, 40, 46, 5); ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.fillRect(x + 9, y + 8, 46, 7);
          ctx.fillRect(x + 9, y + 50, 46, 6);
        } else {
          // Lush foliage bush
          ctx.fillStyle = '#14532d';
          ctx.beginPath(); ctx.arc(x + 24, y + 34, 18, 0, Math.PI * 2); ctx.arc(x + 40, y + 34, 17, 0, Math.PI * 2); ctx.arc(x + 32, y + 22, 18, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#16a34a';
          ctx.beginPath(); ctx.arc(x + 28, y + 26, 12, 0, Math.PI * 2); ctx.arc(x + 40, y + 32, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(187,247,208,0.5)';
          ctx.beginPath(); ctx.arc(x + 25, y + 20, 4, 0, Math.PI * 2); ctx.fill();
        }
      }

      // High-ground ranged tile 'R': raised 3D platform
      if (t === 'R') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        rr(ctx, x + 5, y + 10, TD_CELL - 10, TD_CELL - 6, 7); ctx.fill();
        ctx.fillStyle = isSnow ? '#2f4a63' : '#2b4a57';
        rr(ctx, x + 5, y + 4, TD_CELL - 10, TD_CELL - 12, 6); ctx.fill();
        ctx.fillStyle = isSnow ? '#405e7d' : '#3b6473';
        rr(ctx, x + 7, y + 5, TD_CELL - 14, TD_CELL - 17, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(94,234,212,0.45)';
        ctx.lineWidth = 1.4;
        rr(ctx, x + 7, y + 5, TD_CELL - 14, TD_CELL - 17, 5); ctx.stroke();
        // Rune emblem in middle
        ctx.strokeStyle = 'rgba(94,234,212,0.32)';
        ctx.beginPath(); ctx.arc(x + TD_CELL / 2, y + TD_CELL / 2 - 2, 12, 0, Math.PI * 2); ctx.stroke();
      }

      // Melee deploy pad 'M'
      if (t === 'M') {
        ctx.fillStyle = isSnow ? '#475569' : '#3f4652';
        rr(ctx, x + 4, y + 4, TD_CELL - 8, TD_CELL - 8, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(251,191,36,0.62)';
        ctx.lineWidth = 2;
        rr(ctx, x + 5, y + 5, TD_CELL - 10, TD_CELL - 10, 7); ctx.stroke();
        ctx.strokeStyle = 'rgba(251,191,36,0.24)';
        ctx.lineWidth = 1;
        rr(ctx, x + 10, y + 10, TD_CELL - 20, TD_CELL - 20, 5); ctx.stroke();
        // Shield chevron hint
        ctx.strokeStyle = 'rgba(251,191,36,0.4)';
        ctx.beginPath();
        ctx.moveTo(x + 22, y + 28); ctx.lineTo(x + 32, y + 22); ctx.lineTo(x + 42, y + 28); ctx.lineTo(x + 32, y + 40); ctx.closePath();
        ctx.stroke();
      }
    }
  }

  // Flowing golden path guide dashed line connecting paths
  for (const path of level.paths) {
    ctx.save();
    ctx.strokeStyle = isGold ? 'rgba(250,204,21,0.22)' : 'rgba(253,230,138,0.18)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    path.forEach(([col, r], idx) => {
      const px = col * TD_CELL + TD_CELL / 2, py = r * TD_CELL + TD_CELL / 2;
      if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Spawn portals 'S' & Base crystal 'B' drawn in dynamic loop (need animation) but draw base pad now
  for (let r = 0; r < TD_ROWS; r++) {
    for (let col = 0; col < TD_COLS; col++) {
      if (level.grid[r][col] === 'B') {
        const cx = col * TD_CELL + TD_CELL / 2, cy = r * TD_CELL + TD_CELL / 2;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 36);
        g.addColorStop(0, 'rgba(56,189,248,0.45)');
        g.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, 36, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  boardCache.set(levelId, c);
  return c;
}

export interface RenderViewState {
  hoverCell: { col: number; row: number } | null;
  deployCharId: string | null;
  selectedOpUid: number | null;
  highlightedCharIds: string[]; // for advisor hints
}

export function renderTDCanvas(ctx: CanvasRenderingContext2D, state: TDState, view: RenderViewState) {
  const level = getLevelDef(state.levelId);
  ctx.save();
  ctx.scale(RENDER_SCALE, RENDER_SCALE);

  // Camera shake
  if (state.shake > 0.01) {
    const mag = state.shake * 7;
    const sx = Math.sin(state.time * 95) * mag;
    const sy = Math.cos(state.time * 83) * mag;
    ctx.translate(sx, sy);
  }

  // 1. Static map background
  ctx.drawImage(drawCachedBoard(level.id), 0, 0, TD_W, TD_H);

  // 2. Deployable highlights when holding a card
  if (view.deployCharId) {
    const def = OPERATORS[view.deployCharId];
    for (let r = 0; r < TD_ROWS; r++) {
      for (let c = 0; c < TD_COLS; c++) {
        const t = tileAt(level, c, r);
        const match = def.laneType === 'melee' ? t === 'M' : t === 'R';
        if (!match) continue;
        const occupied = state.operators.some((o) => o.col === c && o.row === r);
        const cost = getOpDeployCost(state, def.id);
        const affordable = state.dp >= cost;
        const x = c * TD_CELL, y = r * TD_CELL;
        if (occupied || !affordable) {
          ctx.fillStyle = 'rgba(239,68,68,0.12)';
          ctx.fillRect(x + 2, y + 2, TD_CELL - 4, TD_CELL - 4);
        } else {
          const pulse = 0.22 + Math.sin(state.time * 5 + c * 0.3) * 0.08;
          ctx.fillStyle = def.laneType === 'ranged' ? `rgba(94,234,212,${pulse})` : `rgba(251,191,36,${pulse})`;
          ctx.fillRect(x + 2, y + 2, TD_CELL - 4, TD_CELL - 4);
          ctx.strokeStyle = def.laneType === 'ranged' ? '#5eead4' : '#fbbf24';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 3, y + 3, TD_CELL - 6, TD_CELL - 6);
        }
      }
    }
    // Hover range preview
    if (view.hoverCell) {
      const { col, row } = view.hoverCell;
      const t = tileAt(level, col, row);
      const okType = def.laneType === 'melee' ? t === 'M' : t === 'R';
      if (okType) {
        const rangeSet = getRangeSet(def.id, col, row, 'right', false);
        ctx.fillStyle = 'rgba(94,234,212,0.2)';
        for (const key of rangeSet) {
          const [rc, rr2] = key.split(',').map(Number);
          ctx.fillRect(rc * TD_CELL + 1, rr2 * TD_CELL + 1, TD_CELL - 2, TD_CELL - 2);
        }
      }
    }
  }

  // 3. Selected deployed operator range overlay
  if (view.selectedOpUid !== null && !view.deployCharId) {
    const sel = state.operators.find((o) => o.uid === view.selectedOpUid);
    if (sel) {
      const rangeSet = getRangeSet(sel.charId, sel.col, sel.row, sel.dir, sel.skillMode === 'active');
      ctx.fillStyle = 'rgba(56,189,248,0.2)';
      ctx.strokeStyle = 'rgba(125,211,252,0.35)';
      ctx.lineWidth = 1;
      for (const key of rangeSet) {
        const [rc, rr2] = key.split(',').map(Number);
        ctx.fillRect(rc * TD_CELL + 1, rr2 * TD_CELL + 1, TD_CELL - 2, TD_CELL - 2);
        ctx.strokeRect(rc * TD_CELL + 1, rr2 * TD_CELL + 1, TD_CELL - 2, TD_CELL - 2);
      }
      // Link lines to enemies blocked by this operator
      ctx.strokeStyle = 'rgba(251,191,36,0.7)';
      ctx.setLineDash([4, 4]);
      for (const eid of sel.blockedUids) {
        const e = state.enemies.find((x) => x.uid === eid);
        if (e) {
          ctx.beginPath(); ctx.moveTo(sel.x, sel.y); ctx.lineTo(e.x, e.y); ctx.stroke();
        }
      }
      ctx.setLineDash([]);
    }
  }

  // Advisor tile highlights
  if (view.highlightedCharIds.length > 0 && !view.deployCharId) {
    // subtle shimmer
  }

  // 4. Portals (S) & Base Crystal (B) animated
  for (let r = 0; r < TD_ROWS; r++) {
    for (let c = 0; c < TD_COLS; c++) {
      const t = tileAt(level, c, r);
      const cx = c * TD_CELL + TD_CELL / 2, cy = r * TD_CELL + TD_CELL / 2;
      if (t === 'S') {
        ctx.save();
        const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 28);
        g.addColorStop(0, '#f0abfc'); g.addColorStop(0.45, '#a21caf'); g.addColorStop(1, 'rgba(88,28,135,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(state.time * 1.6);
        ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.restore();
      } else if (t === 'B') {
        ctx.save();
        ctx.translate(cx, cy - 2 + Math.sin(state.time * 2.4) * 2);
        // Rotating halo
        ctx.strokeStyle = 'rgba(103,232,249,0.75)'; ctx.lineWidth = 2;
        ctx.save(); ctx.rotate(state.time);
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // Faceted crystal
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, -5); ctx.lineTo(9, 16); ctx.lineTo(-9, 16); ctx.lineTo(-13, -5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a5f3fc';
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, -5); ctx.lineTo(0, -1); ctx.lineTo(-13, -5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(4, -5); ctx.lineTo(0, -1); ctx.lineTo(-4, -5); ctx.closePath(); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.strokeStyle = '#082f49'; ctx.lineWidth = 3;
        ctx.strokeText('圣晶', cx, cy + 31); ctx.fillText('圣晶', cx, cy + 31);
      }
    }
  }

  // 5. Direction facing arrow on ground for hovered deploy cell (fixed right preview) or selected op
  if (view.selectedOpUid !== null && !view.deployCharId) {
    const sel = state.operators.find((o) => o.uid === view.selectedOpUid);
    if (sel) drawFacingChevron(ctx, sel.x, sel.y, sel.dir, '#fde047');
  }

  // 6. Draw ground shadows / enemy effects under units first, then units sorted by y for depth
  type DrawItem = { y: number; type: 'op' | 'enemy'; op?: TDOperator; enemy?: TDEnemy };
  const items: DrawItem[] = [];
  for (const op of state.operators) items.push({ y: op.y, type: 'op', op });
  for (const e of state.enemies) items.push({ y: e.y, type: 'enemy', enemy: e });
  items.sort((a, b) => a.y - b.y);

  for (const it of items) {
    if (it.type === 'op' && it.op) drawOperatorUnit(ctx, it.op, state.time, view.selectedOpUid === it.op.uid);
    else if (it.enemy) drawEnemyUnit(ctx, it.enemy, state.time);
  }

  // 7. FX layer
  drawFxLayer(ctx, state);

  // 8. Megumin pre-nuke glowing magic circle target
  if (state.nuke) {
    const p = 1 - state.nuke.left / state.nuke.total;
    ctx.save();
    ctx.translate(state.nuke.x, state.nuke.y);
    ctx.strokeStyle = `rgba(239,68,68,${0.6 + p * 0.4})`;
    ctx.lineWidth = 3 + p * 3;
    ctx.beginPath(); ctx.arc(0, 0, 140 * (1.1 - p * 0.35), 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.rotate(p * 6);
    ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * 100, y = Math.sin(a) * 100;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  // 9. Global rain overlay (Roxy Cumulonimbus)
  if (state.rainLeft > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 45, 88, 0.26)';
    ctx.fillRect(0, 0, TD_W, TD_H);
    // Falling rain streaks
    ctx.strokeStyle = 'rgba(125,211,252,0.48)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const t = state.time;
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 73 + t * 260) % (TD_W + 120)) - 60;
      const ry = ((i * 131 + t * 980) % (TD_H + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 24);
    }
    ctx.stroke();
    // Occasional lightning bolt (deterministic 2.8s cadence windows)
    const boltIdx = Math.floor(t * 1.4);
    const boltPhase = (t * 1.4) % 1;
    if (boltPhase < 0.22) {
      const bx = ((boltIdx * 197) % 740) + 40;
      ctx.strokeStyle = `rgba(224,242,254,${1 - boltPhase / 0.22})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      let lx = bx, ly = 0;
      ctx.moveTo(lx, ly);
      for (let k = 0; k < 9; k++) {
        lx += (((boltIdx * 31 + k * 47) % 40) - 20);
        ly += 48;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Screen flash overlay
  if (state.screenFlash) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(0.65, state.screenFlash.alpha));
    ctx.fillStyle = state.screenFlash.color;
    ctx.fillRect(-20, -20, TD_W + 40, TD_H + 40);
    ctx.restore();
  }

  ctx.restore();
}

function drawFacingChevron(ctx: CanvasRenderingContext2D, x: number, y: number, dir: Dir, color: string) {
  ctx.save();
  ctx.translate(x, y);
  const angle = dir === 'right' ? 0 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : -Math.PI / 2;
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.shadowColor = color; ctx.shadowBlur = 6;
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(20, -8); ctx.lineTo(22, 0); ctx.lineTo(20, 8); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawOperatorUnit(ctx: CanvasRenderingContext2D, op: TDOperator, time: number, selected: boolean) {
  const def = OPERATORS[op.charId];
  const r = 22;
  // Base glow / skill ring
  ctx.save();
  if (op.skillMode === 'active') {
    ctx.save();
    ctx.translate(op.x, op.y);
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.arc(0, 0, r + 11, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = def.color + '33';
    ctx.beginPath(); ctx.arc(op.x, op.y, r + 13, 0, Math.PI * 2); ctx.fill();
  }
  // Base disc shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(op.x, op.y + 10, r + 4, 9, 0, 0, Math.PI * 2); ctx.fill();

  // Outer class-colored ring
  ctx.fillStyle = '#0b1220';
  ctx.beginPath(); ctx.arc(op.x, op.y, r + 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = selected ? '#ffffff' : def.color;
  ctx.lineWidth = selected ? 3.5 : 2.5;
  ctx.beginPath(); ctx.arc(op.x, op.y, r + 2, 0, Math.PI * 2); ctx.stroke();

  // Portrait image clipped circle
  ctx.save();
  ctx.beginPath(); ctx.arc(op.x, op.y, r - 1, 0, Math.PI * 2); ctx.clip();
  const src = speakerImg(def.speaker);
  const im = src ? getImg(src) : null;
  if (im && im.complete && im.naturalWidth > 0) {
    ctx.drawImage(im, op.x - r, op.y - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = def.color;
    ctx.fillRect(op.x - r, op.y - r, r * 2, r * 2);
    ctx.fillStyle = '#0b1220'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.name[0], op.x, op.y);
  }

  // Golden statue overlay
  if (op.goldLeft > 0) {
    ctx.fillStyle = 'rgba(234,179,8,0.72)';
    ctx.fillRect(op.x - r, op.y - r, r * 2, r * 2);
    ctx.fillStyle = 'rgba(254,249,195,0.55)';
    ctx.beginPath(); ctx.moveTo(op.x - 16, op.y + 12); ctx.lineTo(op.x + 10, op.y - 18); ctx.lineTo(op.x + 15, op.y - 12); ctx.lineTo(op.x - 10, op.y + 16); ctx.closePath(); ctx.fill();
  }
  // Exhausted greyout
  if (op.skillMode === 'exhausted') {
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(op.x - r, op.y - r, r * 2, r * 2);
  }
  ctx.restore();

  // Facing chevron
  drawFacingChevron(ctx, op.x, op.y, op.dir, op.skillMode === 'active' ? '#fde047' : def.color);

  // HP bar & SP bar above head
  const barW = 40, bx = op.x - barW / 2, by = op.y - r - 16;
  ctx.fillStyle = 'rgba(5,10,20,0.85)';
  rr(ctx, bx - 1, by - 1, barW + 2, 7, 3); ctx.fill();
  const hpPct = Math.max(0, op.hp / op.maxHp);
  ctx.fillStyle = hpPct > 0.55 ? '#22c55e' : hpPct > 0.28 ? '#f59e0b' : '#ef4444';
  rr(ctx, bx, by, barW * hpPct, 5, 2.5); ctx.fill();

  // SP bar below hp bar
  const spPct = op.skillMode === 'active' ? (op.skillLeft / Math.max(1, def.skillDur)) : op.sp / def.spCost;
  ctx.fillStyle = 'rgba(5,10,20,0.8)';
  ctx.fillRect(bx, by + 7, barW, 3);
  ctx.fillStyle = op.skillMode === 'active' ? '#38bdf8' : spPct >= 0.999 && op.skillMode === 'idle' ? '#fde047' : '#eab308';
  ctx.fillRect(bx, by + 7, barW * Math.max(0, Math.min(1, spPct)), 3);

  // Ready-to-cast pulsing star badge on upper-right
  if (op.skillMode === 'idle' && op.sp >= def.spCost - 0.001 && op.goldLeft <= 0) {
    const pulse = 0.75 + Math.sin(time * 7) * 0.25;
    ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.beginPath(); ctx.arc(op.x + r - 2, op.y - r + 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1c1004'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Q', op.x + r - 2, op.y - r + 2.5);
  }

  // Block badge for melee on bottom right of disc
  if (def.laneType === 'melee') {
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    rr(ctx, op.x + 8, op.y + 9, 24, 13, 4); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`挡${effectiveBlockCount(op)}`, op.x + 20, op.y + 15.5);
  }

  // Status label above HP bar when gold/exhausted/stun
  if (op.goldLeft > 0) drawTag(ctx, op.x, by - 13, `金化 ${Math.ceil(op.goldLeft)}s`, '#facc15');
  else if (op.skillMode === 'exhausted') drawTag(ctx, op.x, by - 13, `虚脱 ${Math.ceil(op.exhaustedLeft)}s`, '#a78bfa');
  else if (op.stunLeft > 0) drawTag(ctx, op.x, by - 13, `眩晕 ${op.stunLeft.toFixed(1)}s`, '#fb7185');
  else if (op.skillMode === 'casting') drawTag(ctx, op.x, by - 13, 'EXPLOSION!!', '#ef4444');

  ctx.restore();
}

function drawTag(ctx: CanvasRenderingContext2D, x: number, y: number, text: string, color: string) {
  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  const w = ctx.measureText(text).width + 10;
  ctx.fillStyle = 'rgba(8,12,22,0.88)';
  rr(ctx, x - w / 2, y - 7, w, 14, 5); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawEnemyUnit(ctx: CanvasRenderingContext2D, e: TDEnemy, time: number) {
  const def = ENEMIES[e.typeId];
  const r = def.size;
  ctx.save();
  const bob = def.boss === 'mahat' ? Math.sin(time * 3) * 3 : 0;
  const y = e.y + bob;

  // Flying shadow on ground below
  if (def.flying) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + 20, r * 0.85, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(e.x, e.y + r * 0.72, r * 1.05, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Slow aura ring
  if (e.slowLeft > 0 || e.effSlow) {
    ctx.strokeStyle = 'rgba(56,189,248,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + r * 0.6, r + 4, r * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Per-type custom vector art
  if (e.typeId === 'imp') {
    ctx.fillStyle = '#7e22ce';
    ctx.beginPath(); ctx.arc(e.x, y, r * 0.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.arc(e.x - 2, y - 3, r * 0.5, 0, Math.PI * 2); ctx.fill();
    // Horns
    ctx.fillStyle = '#e9d5ff';
    ctx.beginPath(); ctx.moveTo(e.x - 9, y - 8); ctx.lineTo(e.x - 14, y - 19); ctx.lineTo(e.x - 4, y - 11); ctx.fill();
    ctx.beginPath(); ctx.moveTo(e.x + 9, y - 8); ctx.lineTo(e.x + 14, y - 19); ctx.lineTo(e.x + 4, y - 11); ctx.fill();
    // Eyes
    ctx.fillStyle = '#fde047';
    ctx.fillRect(e.x - 6, y - 2, 4, 3); ctx.fillRect(e.x + 2, y - 2, 4, 3);
  } else if (e.typeId === 'wolf') {
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(e.x - r, y + 4); ctx.lineTo(e.x - r - 5, y - 6); ctx.lineTo(e.x - 4, y - 8);
    ctx.lineTo(e.x + 4, y - 14); ctx.lineTo(e.x + 8, y - 8); ctx.lineTo(e.x + r + 5, y - 3);
    ctx.lineTo(e.x + r, y + 3); ctx.lineTo(e.x - 6, y + 7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(e.x + 6, y - 7, 3, 3);
  } else if (e.typeId === 'golem') {
    const g = ctx.createLinearGradient(e.x - r, y - r, e.x + r, y + r);
    g.addColorStop(0, '#94a3b8'); g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    rr(ctx, e.x - r, y - r * 0.85, r * 2, r * 1.65, 6); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.5; ctx.stroke();
    // Shoulder rocks
    ctx.fillStyle = '#64748b';
    rr(ctx, e.x - r - 5, y - r, 10, r, 3); ctx.fill();
    rr(ctx, e.x + r - 5, y - r, 10, r, 3); ctx.fill();
    // Rune core
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(e.x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath(); ctx.arc(e.x - 1.5, y - 1.5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.typeId === 'bat') {
    const flap = Math.sin(time * 20 + e.uid) * 10;
    ctx.fillStyle = '#be185d';
    ctx.strokeStyle = '#fbcfe8'; ctx.lineWidth = 1;
    // Left wing
    ctx.beginPath();
    ctx.moveTo(e.x - 3, y - 6);
    ctx.lineTo(e.x - 20, y - 16 - flap); ctx.lineTo(e.x - 17, y - 2 - flap * 0.4); ctx.lineTo(e.x - 12, y + 2); ctx.lineTo(e.x - 4, y + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Right wing
    ctx.beginPath();
    ctx.moveTo(e.x + 3, y - 6);
    ctx.lineTo(e.x + 20, y - 16 - flap); ctx.lineTo(e.x + 17, y - 2 - flap * 0.4); ctx.lineTo(e.x + 12, y + 2); ctx.lineTo(e.x + 4, y + 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Body
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath(); ctx.arc(e.x, y - 3, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.fillRect(e.x - 4, y - 4, 2.5, 2.5); ctx.fillRect(e.x + 1.5, y - 4, 2.5, 2.5);
  } else if (e.typeId === 'witch') {
    ctx.fillStyle = '#701a75';
    ctx.beginPath(); ctx.moveTo(e.x, y - r - 4); ctx.lineTo(e.x + r, y + r); ctx.lineTo(e.x - r, y + r); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#f0abfc';
    ctx.fillRect(e.x - 5, y - 7, 3, 3); ctx.fillRect(e.x + 2, y - 7, 3, 3);
    // Floating orb
    const ox = e.x + 13 + Math.cos(time * 4) * 2, oy = y - 8 + Math.sin(time * 4) * 3;
    ctx.fillStyle = '#e879f9';
    ctx.beginPath(); ctx.arc(ox, oy, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.typeId === 'goldknight') {
    const g = ctx.createLinearGradient(e.x - r, y - r, e.x + r, y + r);
    g.addColorStop(0, '#fde047'); g.addColorStop(0.5, '#ca8a04'); g.addColorStop(1, '#fef08a');
    ctx.fillStyle = g;
    rr(ctx, e.x - r * 0.85, y - r * 0.7, r * 1.7, r * 1.5, 5); ctx.fill();
    ctx.strokeStyle = '#713f12'; ctx.lineWidth = 1.8; ctx.stroke();
    // Helmet & plume
    ctx.fillStyle = '#eab308';
    ctx.beginPath(); ctx.arc(e.x, y - r * 0.7, r * 0.62, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(e.x - 2, y - r * 1.25, 4, 8);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(e.x - 7, y - r * 0.7, 14, 2.5);
    // Sword
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(e.x + r, y + 8); ctx.lineTo(e.x + r + 9, y - 14); ctx.stroke();
  } else if (e.typeId === 'ogre') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath(); ctx.arc(e.x, y + 2, r * 0.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(e.x, y, r * 0.7, 0, Math.PI * 2); ctx.fill();
    // Iron helmet horns
    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(e.x, y - 5, r * 0.65, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(e.x - 12, y - 6); ctx.lineTo(e.x - 20, y - 18); ctx.lineTo(e.x - 7, y - 9); ctx.fill();
    ctx.beginPath(); ctx.moveTo(e.x + 12, y - 6); ctx.lineTo(e.x + 20, y - 18); ctx.lineTo(e.x + 7, y - 9); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.fillRect(e.x - 7, y - 3, 4, 3); ctx.fillRect(e.x + 3, y - 3, 4, 3);
    // Axe handle
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(e.x + 16, y + 14); ctx.lineTo(e.x + 22, y - 18); ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(e.x + 22, y - 18, 8, -0.6, Math.PI + 0.6); ctx.fill();
  } else if (e.typeId === 'balkan') {
    // Boss 1 Balkan: obsidian-crimson warlord
    const aura = ctx.createRadialGradient(e.x, y, 6, e.x, y, r + 18);
    aura.addColorStop(0, 'rgba(244,63,94,0.4)'); aura.addColorStop(1, 'rgba(244,63,94,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(e.x, y, r + 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    rr(ctx, e.x - r * 0.9, y - r * 0.7, r * 1.8, r * 1.6, 8); ctx.fill();
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#be123c';
    rr(ctx, e.x - r * 0.55, y - r * 0.4, r * 1.1, r * 0.8, 4); ctx.fill();
    // Crown horns
    ctx.fillStyle = '#fde047';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(e.x + k * 10 - 4, y - r * 0.75);
      ctx.lineTo(e.x + k * 12, y - r * 1.2 - (k === 0 ? 6 : 0));
      ctx.lineTo(e.x + k * 10 + 4, y - r * 0.75);
      ctx.fill();
    }
    ctx.fillStyle = '#fb7185'; ctx.fillRect(e.x - 9, y - 10, 6, 4); ctx.fillRect(e.x + 3, y - 10, 6, 4);
  } else if (e.typeId === 'mahat') {
    // Boss 2 Mahat: golden mandala + floating golden archmage
    ctx.save();
    ctx.translate(e.x, y + 4);
    ctx.rotate(time * 0.9);
    ctx.strokeStyle = 'rgba(250,204,21,0.65)'; ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(0, 0, r + 20, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Golden halo behind
    const hg = ctx.createRadialGradient(e.x, y - 6, 4, e.x, y - 6, 48);
    hg.addColorStop(0, 'rgba(253,224,71,0.6)'); hg.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(e.x, y - 6, 48, 0, Math.PI * 2); ctx.fill();

    // Golden robes
    const rg = ctx.createLinearGradient(e.x - 22, y - 20, e.x + 22, y + 32);
    rg.addColorStop(0, '#fef08a'); rg.addColorStop(0.45, '#eab308'); rg.addColorStop(1, '#78350f');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(e.x, y - 24); ctx.lineTo(e.x + 24, y + 32); ctx.lineTo(e.x - 24, y + 32); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2; ctx.stroke();
    // Pale hair & head
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(e.x, y - 19, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(e.x, y - 22, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(e.x - 6, y - 19, 3.5, 2.5); ctx.fillRect(e.x + 2.5, y - 19, 3.5, 2.5);
    // Golden crown
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath(); ctx.moveTo(e.x - 10, y - 26); ctx.lineTo(e.x - 12, y - 35); ctx.lineTo(e.x - 4, y - 29); ctx.lineTo(e.x, y - 37); ctx.lineTo(e.x + 4, y - 29); ctx.lineTo(e.x + 12, y - 35); ctx.lineTo(e.x + 10, y - 26); ctx.closePath(); ctx.fill();
    // Golden staff
    ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(e.x + 20, y + 26); ctx.lineTo(e.x + 22, y - 30); ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(e.x + 22, y - 33, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Shield bar (gold shell) & HP bar above head
  const barW = def.boss ? 66 : 34;
  const topY = y - r - (def.boss ? 30 : 15);
  ctx.fillStyle = 'rgba(5,10,20,0.85)';
  rr(ctx, e.x - barW / 2 - 1, topY - 1, barW + 2, 6, 3); ctx.fill();
  ctx.fillStyle = def.boss ? '#f43f5e' : '#ef4444';
  rr(ctx, e.x - barW / 2, topY, barW * Math.max(0, e.hp / e.maxHp), 4, 2); ctx.fill();
  if (e.shield > 0) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(e.x - barW / 2, topY - 4, barW * Math.min(1, e.shield / Math.max(1, def.shield || e.shield)), 2.5);
  }

  // Boss label & casting bar
  if (def.boss === 'mahat') {
    drawTag(ctx, e.x, topY - 13, e.phase === 2 ? '马哈特 · 黄金领域' : '黄金乡 · 马哈特', '#fde047');
    if (e.casting) {
      const pct = 1 - e.castLeft / Math.max(0.1, e.castTotal);
      const w = 110, bx = e.x - w / 2, by = topY - 36;
      ctx.fillStyle = 'rgba(15,10,0,0.92)';
      rr(ctx, bx - 2, by - 2, w + 4, 14, 5); ctx.fill();
      ctx.fillStyle = '#facc15';
      rr(ctx, bx, by, w * Math.min(1, Math.max(0, pct)), 10, 4); ctx.fill();
      ctx.fillStyle = '#fffbeb'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('万物成金咏唱中…', e.x, by + 5.5);
      // Rising golden beam
      ctx.save();
      ctx.globalAlpha = 0.35 + pct * 0.4;
      const bg = ctx.createLinearGradient(e.x - 16, e.y - 140, e.x + 16, e.y);
      bg.addColorStop(0, 'rgba(250,204,21,0)'); bg.addColorStop(1, 'rgba(250,204,21,0.9)');
      ctx.fillStyle = bg;
      ctx.fillRect(e.x - 14, e.y - 150, 28, 120);
      ctx.restore();
    }
  } else if (def.boss === 'balkan') {
    drawTag(ctx, e.x, topY - 12, '大将 · 挡2', '#fb7185');
  }

  if (e.stunLeft > 0) drawTag(ctx, e.x, topY - (def.boss ? 27 : 22), '眩晕', '#38bdf8');
  ctx.restore();
}

function drawFxLayer(ctx: CanvasRenderingContext2D, state: TDState) {
  for (const f of state.fx) {
    const p = Math.max(0, Math.min(1, 1 - f.ttl / Math.max(0.001, f.maxTtl)));
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    // Floating text (damage numbers, +1 DP)
    if (f.text) {
      ctx.globalAlpha = Math.min(1, alpha * 1.4);
      const fontSize = f.color === '#fb7185' ? 13 : f.text.startsWith('💥') ? 20 : f.text.includes('+1 DP') ? 16 : 15;
      ctx.font = `900 ${fontSize}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(5,8,16,0.9)';
      const yy = f.y - p * 30;
      ctx.strokeText(f.text, f.x, yy);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, yy);
      ctx.restore();
      continue;
    }

    switch (f.kind) {
      case 'orb': case 'wind': case 'bolt': case 'fireball': case 'water': case 'enemy_bolt': {
        const x2 = f.x2 ?? f.x, y2 = f.y2 ?? f.y;
        const curX = f.x + (x2 - f.x) * p;
        const curY = f.y + (y2 - f.y) * p;
        // Faint tracer trail
        ctx.globalAlpha = alpha * 0.35;
        ctx.strokeStyle = f.color; ctx.lineWidth = f.kind === 'wind' ? 4 : 3;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(curX, curY); ctx.stroke();
        // Projectile head glow
        ctx.globalAlpha = alpha;
        const g = ctx.createRadialGradient(curX, curY, 1, curX, curY, f.kind === 'fireball' ? 13 : 9);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, f.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(curX, curY, f.kind === 'fireball' ? 13 : 9, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'beam': {
        const x2 = f.x2 ?? f.x, y2 = f.y2 ?? f.y;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = 'rgba(34,211,238,0.32)'; ctx.lineWidth = 28;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = f.color; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(x2, y2); ctx.stroke();
        break;
      }
      case 'slash': {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = f.color; ctx.lineWidth = 3.5 * (1 - p * 0.5);
        ctx.beginPath(); ctx.arc(f.x, f.y, 16 + p * 8, -0.8 + p * 2, 1.2 + p * 2); ctx.stroke();
        break;
      }
      case 'boom_small': {
        ctx.globalAlpha = alpha * 0.85;
        const r = (f.r || 32) * (0.4 + p * 0.6);
        const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
        g.addColorStop(0, '#fef08a'); g.addColorStop(0.5, f.color); g.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'explosion': {
        const maxR = f.r || 190;
        const capY = Math.max(86, f.y - 96); // clamp mushroom cap so it never clips above the board
        // Ground scorch crater
        ctx.globalAlpha = Math.min(1, alpha * 1.2) * 0.85;
        const sg = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, maxR * 0.62);
        sg.addColorStop(0, '#09090b'); sg.addColorStop(0.6, '#1c1917'); sg.addColorStop(0.88, 'rgba(154,52,18,0.75)'); sg.addColorStop(1, 'rgba(234,88,12,0)');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, maxR * 0.62, maxR * 0.42, 0, 0, Math.PI * 2); ctx.fill();

        // Blinding initial core flash
        if (p < 0.32) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - p / 0.32) * 0.92;
          const fg = ctx.createRadialGradient(f.x, f.y, 5, f.x, f.y, maxR * 1.15);
          fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.3, '#fef08a'); fg.addColorStop(0.65, '#ef4444'); fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(f.x, f.y, maxR * 1.15, 0, Math.PI * 2); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }

        // Double expanding shockwave rings
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 11 * (1 - p) + 2;
        ctx.beginPath(); ctx.ellipse(f.x, f.y, maxR * (0.2 + p * 0.95), maxR * (0.14 + p * 0.65), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, maxR * (0.15 + p * 0.85), 0, Math.PI * 2); ctx.stroke();

        // Mushroom stem (fiery column connecting crater to cap)
        const stemTop = Math.min(f.y, capY + 18);
        const stemH = Math.max(12, f.y - stemTop);
        ctx.globalAlpha = alpha * 0.95;
        const stemW = 20 + (1 - p) * 14;
        const g = ctx.createLinearGradient(f.x - stemW, stemTop, f.x + stemW, f.y + 8);
        g.addColorStop(0, '#fde047'); g.addColorStop(0.35, '#f97316'); g.addColorStop(0.75, '#b91c1c'); g.addColorStop(1, '#450a0a');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(f.x - stemW * 0.7, f.y + 6);
        ctx.quadraticCurveTo(f.x - stemW * 1.3, (f.y + stemTop) * 0.5, f.x - stemW * 1.15, stemTop);
        ctx.lineTo(f.x + stemW * 1.15, stemTop);
        ctx.quadraticCurveTo(f.x + stemW * 1.3, (f.y + stemTop) * 0.5, f.x + stemW * 0.7, f.y + 6);
        ctx.closePath(); ctx.fill();
        // Bright inner stem core
        ctx.fillStyle = 'rgba(254,240,138,0.75)';
        ctx.beginPath(); ctx.ellipse(f.x, (f.y + stemTop) * 0.5, stemW * 0.38, stemH * 0.46, 0, 0, Math.PI * 2); ctx.fill();

        // Outer dark crimson smoke ring for volume
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + p * 0.35;
          const cx = f.x + Math.cos(a) * (42 + p * 46);
          const cy = capY + Math.sin(a) * (14 + p * 14) - 4;
          const rad = (24 + (k % 3) * 6) * (1 - p * 0.3);
          ctx.globalAlpha = alpha * 0.8;
          ctx.fillStyle = '#450a0a';
          ctx.beginPath(); ctx.arc(cx, cy, rad + 5, 0, Math.PI * 2); ctx.fill();
        }
        // Mushroom cap volumetric billowing puffs
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2 + p * 0.45;
          const ringR = k % 2 === 0 ? 0.45 : 1.0;
          const cx = f.x + Math.cos(a) * (34 + p * 42) * ringR;
          const cy = capY + Math.sin(a) * (10 + p * 9) * ringR - (ringR < 1 ? 14 : 0);
          const rad = (22 + (k % 3) * 7) * (1 - p * 0.28) * (ringR < 1 ? 1.15 : 1);
          const cg = ctx.createRadialGradient(cx - 4, cy - 6, 2, cx, cy, rad);
          cg.addColorStop(0, '#fef9c3'); cg.addColorStop(0.28, '#fde047'); cg.addColorStop(0.58, '#f97316'); cg.addColorStop(0.85, '#b91c1c'); cg.addColorStop(1, 'rgba(127,29,29,0.15)');
          ctx.globalAlpha = alpha;
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
        }

        // Flying embers & sparks
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.2;
        for (let k = 0; k < 32; k++) {
          const a = (k * 2.39996) % (Math.PI * 2);
          const spd = 130 + (k % 7) * 34;
          const ex = f.x + Math.cos(a) * spd * p, ey = f.y + Math.sin(a) * spd * p * 0.65 - p * p * 30;
          ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - Math.cos(a) * 14, ey - Math.sin(a) * 10); ctx.stroke();
        }
        break;
      }
      case 'slam': {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = f.color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 98) * (0.3 + p * 0.8), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(244,63,94,0.18)';
        ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 98) * (0.3 + p * 0.8), 0, Math.PI * 2); ctx.fill();
        // Ground cracks
        ctx.strokeStyle = '#fda4af'; ctx.lineWidth = 2;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(f.x + Math.cos(a) * 12, f.y + Math.sin(a) * 12);
          ctx.lineTo(f.x + Math.cos(a + 0.2) * 45, f.y + Math.sin(a + 0.2) * 45);
          ctx.lineTo(f.x + Math.cos(a) * (f.r || 98) * p, f.y + Math.sin(a) * (f.r || 98) * p);
          ctx.stroke();
        }
        break;
      }
      case 'interrupt': {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(f.x, f.y, 30 + p * (f.r || 120), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#99f6e4';
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          const d = (f.r || 120) * p * (0.7 + (k % 3) * 0.2);
          const sx = f.x + Math.cos(a) * d, sy = f.y + Math.sin(a) * d;
          ctx.save(); ctx.translate(sx, sy); ctx.rotate(a + p * 4);
          ctx.fillRect(-4, -2, 8, 4);
          ctx.restore();
        }
        break;
      }
      case 'gold_wave': case 'gold_cast': {
        const r = f.kind === 'gold_wave' ? (f.r || 1100) * p : 40 + Math.sin(p * Math.PI) * 70;
        ctx.globalAlpha = f.kind === 'gold_wave' ? alpha * 0.85 : 0.8;
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = f.kind === 'gold_wave' ? 18 * (1 - p) + 3 : 3;
        ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(4, r), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(2, r * 0.85), 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case 'skill_ring': case 'summon': case 'retreat': case 'enemy_die': case 'leak': {
        const baseR = f.r || 40;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = f.color; ctx.lineWidth = f.kind === 'enemy_die' ? 3 : 4;
        const rr2 = f.kind === 'retreat' ? baseR * (1 - p) + 4 : baseR * (0.35 + p * 0.75);
        ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(2, rr2), 0, Math.PI * 2); ctx.stroke();
        if (f.kind === 'leak' || f.kind === 'enemy_die') {
          ctx.fillStyle = f.color;
          ctx.globalAlpha = alpha * 0.4;
          ctx.beginPath(); ctx.arc(f.x, f.y, baseR * 0.6, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      default:
        break;
    }
    ctx.restore();
  }
}
