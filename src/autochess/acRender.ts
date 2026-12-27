// 《因缘星盘 · 心象自走棋》Canvas 2D 棋盘与战斗渲染器
import {
  AC_UNIT_MAP, AC_UNITS, COST_COLORS, AC_FATE_PAIRS,
} from './acData';
import {
  GRID_N, CELL, PAD, BOARD_PX, cellCenter,
  type ACRunState, type ACFightUnit,
} from './acEngine';
import { assetUrl } from '../game/config';

const imgCache = new Map<string, HTMLImageElement>();

function getImg(path: string): HTMLImageElement | null {
  if (!path) return null;
  const key = path.startsWith('art/') ? assetUrl(path) : path;
  let im = imgCache.get(key);
  if (!im) {
    im = new Image();
    im.src = key;
    imgCache.set(key, im);
  }
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

// 模块加载即预取全部立绘与棋盘底图，避免进入棋盘还在下载
if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    AC_UNITS.forEach((u) => { getImg(u.art); getImg(u.avatar); });
    getImg('art/ac_table.jpg');
  }, 0);
}

export interface AcRenderOptions {
  time: number;
  selectedUid: number | null;
  selectedBagItem: string | null;
  hoverCell: { col: number; row: number } | null;
  dragUnitUid: number | null;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx: CanvasRenderingContext2D, x: number, y: number, star: number): void {
  ctx.save();
  ctx.font = 'bold 15px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = star >= 2 ? 8 : 3;
  ctx.fillStyle = star === 3 ? '#fde047' : star === 2 ? '#fbbf24' : '#e2e8f0';
  const txt = '★'.repeat(star);
  ctx.fillText(txt, x, y);
  ctx.restore();
}

function drawBars(ctx: CanvasRenderingContext2D, x: number, barTopY: number, hp: number, maxHp: number, shield: number, mana: number, manaMax: number, team: 0 | 1): void {
  const w = 66, h = 7;
  const bx = x - w / 2, by = barTopY;
  ctx.fillStyle = 'rgba(5, 8, 20, 0.85)';
  roundRect(ctx, bx - 1, by - 1, w + 2, h + 9, 3);
  ctx.fill();
  // HP
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  ctx.fillStyle = team === 0 ? '#22c55e' : '#ef4444';
  ctx.fillRect(bx, by, w * ratio, h);
  if (shield > 0) {
    const sr = Math.min(1, shield / maxHp);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(bx, by, w * Math.min(1 - ratio, sr), h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, w, h);
  // Mana
  const mr = Math.max(0, Math.min(1, mana / Math.max(1, manaMax)));
  ctx.fillStyle = mana >= manaMax - 0.5 ? '#fde047' : '#38bdf8';
  ctx.fillRect(bx, by + h + 2, w * mr, 4);
}

function drawUnitBadge(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  unitId: keyof typeof AC_UNIT_MAP,
  star: number,
  team: 0 | 1,
  opts: { selected?: boolean; alpha?: number; hp?: number; maxHp?: number; shield?: number; mana?: number; manaMax?: number; stunT?: number; facingX?: number; facingY?: number; flash?: boolean; showStats?: boolean } = {},
): void {
  const def = AC_UNIT_MAP[unitId];
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  // 脚下光环与底座
  const ringColor = COST_COLORS[def.cost] || '#94a3b8';
  ctx.save();
  ctx.translate(x, y + 22);
  ctx.scale(1, 0.42);
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = team === 0 ? 'rgba(20, 184, 166, 0.22)' : 'rgba(244, 63, 94, 0.22)';
  ctx.fill();
  ctx.lineWidth = opts.selected ? 7 : 5;
  ctx.strokeStyle = opts.selected ? '#fde047' : ringColor;
  ctx.shadowColor = opts.selected ? '#fde047' : ringColor;
  ctx.shadowBlur = opts.selected ? 18 : 10;
  ctx.stroke();
  ctx.restore();

  // 立绘
  const im = getImg(def.art);
  const roundBadge = !!def.isMonster || !def.art.endsWith('.png');
  ctx.save();
  if (opts.flash) ctx.filter = 'brightness(2.1)';
  if (roundBadge) {
    // JPG 魔物图：圆形徽章裁切
    ctx.beginPath();
    ctx.arc(x, y - 6, 32, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.clip();
    if (im) ctx.drawImage(im, x - 33, y - 39, 66, 66);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y - 6, 32, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ringColor;
    ctx.stroke();
    ctx.restore();
  } else {
    if (im) {
      // 保持比例绘制放大立绘，撑满格子更醒目
      const targetH = 126;
      const ratio = im.naturalWidth / im.naturalHeight;
      const w = Math.min(116, targetH * ratio);
      ctx.drawImage(im, x - w / 2, y - 106, w, targetH);
    } else {
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(x, y - 12, 26, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  drawStars(ctx, x, y - (roundBadge ? 64 : 120), star);

  // 费用/小名牌
  ctx.save();
  ctx.font = 'bold 11px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const nm = def.name;
  const tw = Math.max(44, ctx.measureText(nm).width + 12);
  ctx.fillStyle = 'rgba(8, 12, 28, 0.82)';
  roundRect(ctx, x - tw / 2, y + 31, tw, 16, 5);
  ctx.fill();
  ctx.fillStyle = def.color;
  ctx.fillText(nm, x, y + 39);
  ctx.restore();

  const barY = roundBadge ? y - 56 : y - 108;
  if (opts.hp !== undefined && opts.maxHp) {
    drawBars(ctx, x, barY, opts.hp, opts.maxHp, opts.shield || 0, opts.mana || 0, opts.manaMax || 100, team);
  } else if (opts.mana !== undefined && opts.manaMax) {
    drawBars(ctx, x, barY, opts.maxHp || 100, opts.maxHp || 100, 0, opts.mana, opts.manaMax, team);
  }

  if ((opts.stunT || 0) > 0) {
    ctx.save();
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('✦ 眩晕 ✦', x, y - 80);
    ctx.restore();
  }
  ctx.restore();
}

function drawFateLinks(ctx: CanvasRenderingContext2D, r: ACRunState, time: number): void {
  const boardIds = new Set(r.board.map((p) => p.unit.unitId));
  AC_FATE_PAIRS.forEach((pair, idx) => {
    if (!boardIds.has(pair.a) || !boardIds.has(pair.b)) return;
    const pa = r.board.find((p) => p.unit.unitId === pair.a);
    const pb = r.board.find((p) => p.unit.unitId === pair.b);
    if (!pa || !pb) return;
    const ca = cellCenter(pa.col, pa.row), cb = cellCenter(pb.col, pb.row);
    const mx = (ca.x + cb.x) / 2, my = (ca.y + cb.y) / 2 - 44;
    ctx.save();
    ctx.strokeStyle = pair.color;
    ctx.shadowColor = pair.color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 36 - idx * 10;
    ctx.beginPath();
    ctx.moveTo(ca.x, ca.y - 10);
    ctx.quadraticCurveTo(mx, my, cb.x, cb.y - 10);
    ctx.stroke();
    ctx.setLineDash([]);
    // 中点爱心/星印
    const pulse = 1 + Math.sin(time * 4 + idx) * 0.15;
    ctx.font = `bold ${Math.round(16 * pulse)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText('♥', mx, my + 8);
    ctx.restore();
  });
}

export function renderAcBoard(ctx: CanvasRenderingContext2D, r: ACRunState, opts: AcRenderOptions): void {
  const t = opts.time;
  ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);

  // 1. 棋盘大理石底纹
  const tableIm = getImg('art/ac_table.jpg');
  if (tableIm) ctx.drawImage(tableIm, 0, 0, BOARD_PX, BOARD_PX);
  else {
    const g = ctx.createRadialGradient(420, 420, 40, 420, 420, 620);
    g.addColorStop(0, '#1e2b56'); g.addColorStop(1, '#0b1026');
    ctx.fillStyle = g; ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);
  }
  ctx.fillStyle = 'rgba(10, 14, 34, 0.42)';
  ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

  // 2. 8×8 方格
  for (let row = 0; row < GRID_N; row++) {
    for (let col = 0; col < GRID_N; col++) {
      const x = PAD + col * CELL, y = PAD + row * CELL;
      const isEnemyHalf = row < 4;
      const checker = (col + row) % 2 === 0;
      ctx.fillStyle = isEnemyHalf
        ? (checker ? 'rgba(168, 85, 247, 0.11)' : 'rgba(244, 63, 94, 0.09)')
        : (checker ? 'rgba(56, 189, 248, 0.14)' : 'rgba(20, 184, 166, 0.12)');
      roundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 10);
      ctx.fill();
      ctx.strokeStyle = isEnemyHalf ? 'rgba(192, 132, 252, 0.18)' : 'rgba(103, 232, 249, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 星盘刻印小点
      ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
      ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 3. 星界中线（第 4 行与第 5 行之间）
  const midY = PAD + 4 * CELL;
  ctx.save();
  const lg = ctx.createLinearGradient(PAD, midY, BOARD_PX - PAD, midY);
  lg.addColorStop(0, 'rgba(251, 191, 36, 0)'); lg.addColorStop(0.2, 'rgba(251, 191, 36, 0.85)');
  lg.addColorStop(0.5, 'rgba(103, 232, 249, 0.95)');
  lg.addColorStop(0.8, 'rgba(251, 191, 36, 0.85)'); lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.strokeStyle = lg; ctx.lineWidth = 2.5; ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(PAD, midY); ctx.lineTo(BOARD_PX - PAD, midY); ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.font = 'bold 13px "Noto Sans SC", sans-serif';
  ctx.fillStyle = 'rgba(251, 191, 36, 0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('✦ 我方因缘星盘布阵区（第 5～8 行）', PAD + 6, BOARD_PX - 10);
  ctx.fillStyle = 'rgba(244, 114, 182, 0.75)';
  ctx.textAlign = 'right';
  ctx.fillText('敌方预演阵位（第 1～4 行） ✦', BOARD_PX - PAD - 6, PAD - 10);
  ctx.restore();

  // 悬停格高亮
  if (opts.hoverCell && r.phase === 'prep') {
    const { col, row } = opts.hoverCell;
    if (col >= 0 && col < GRID_N && row >= 4 && row < GRID_N) {
      const valid = !opts.dragUnitUid || true;
      ctx.save();
      ctx.fillStyle = valid ? 'rgba(253, 224, 71, 0.24)' : 'rgba(239, 68, 68, 0.24)';
      ctx.strokeStyle = valid ? '#fde047' : '#ef4444';
      ctx.lineWidth = 3;
      roundRect(ctx, PAD + col * CELL + 4, PAD + row * CELL + 4, CELL - 8, CELL - 8, 10);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // 4. 准备阶段：敌方预演立牌 + 我方棋子 + 因缘连线
  if (r.phase !== 'battle' || !r.battle) {
    r.previewEnemies.forEach((e, idx) => {
      const c = cellCenter(e.col, e.row);
      drawUnitBadge(ctx, c.x, c.y, e.unitId, e.star, 1, { alpha: 0.62 + Math.sin(t * 2 + idx) * 0.06 });
    });
    drawFateLinks(ctx, r, t);

    const ordered = [...r.board].sort((a, b) => a.row - b.row);
    for (const p of ordered) {
      const u = p.unit;
      const def = AC_UNIT_MAP[u.unitId];
      // 估算面板血量（含星级与装备）用于布阵阶段显示
      const ibHp = u.items.reduce((s, it) => s + ((it === 'belt' ? 260 : it === 'warmog' ? 480 : it === 'frostheart' ? 250 : 0)), 0);
      const maxHp = Math.round(def.hp * (u.star === 1 ? 1 : u.star === 2 ? 1.8 : 3.2) + ibHp);
      const c = cellCenter(p.col, p.row);
      const bob = Math.sin(t * 2.6 + u.uid) * 2;
      drawUnitBadge(ctx, c.x, c.y + bob, u.unitId, u.star, 0, {
        selected: opts.selectedUid === u.uid,
        hp: maxHp, maxHp, mana: def.manaStart, manaMax: def.manaMax,
      });
      // 已穿丝线数量小标记
      if (u.items.length > 0) {
        ctx.save();
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(u.items.length === 1 ? '🔹' : u.items.length === 2 ? '🔹🔹' : '✦3✦', c.x + 40, c.y + 24);
        ctx.restore();
      }
    }
    return;
  }

  // 5. 战斗阶段：领域、棋子、投射物、特效
  const b = r.battle;

  for (const z of b.zones) {
    ctx.save();
    ctx.globalAlpha = 0.18 + Math.sin(t * 10) * 0.05;
    ctx.fillStyle = z.color;
    ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = z.color; ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40;
    ctx.stroke();
    ctx.restore();
  }

  const aliveUnits = b.units.filter((u) => u.hp > 0).sort((a, c) => a.y - c.y);
  for (const u of aliveUnits) {
    const lunge = u.castAnimT > 0 ? Math.sin((u.castAnimT / 0.45) * Math.PI) * 8 : 0;
    const ux = u.x + (u.facingX || 0) * lunge, uy = u.y + (u.facingY || 0) * lunge * 0.6;
    drawUnitBadge(ctx, ux, uy, u.unitId, u.star, u.team, {
      hp: u.hp, maxHp: u.maxHp, shield: u.shield, mana: u.mana, manaMax: u.manaMax,
      stunT: u.stunT, flash: u.hitFlashT > 0, facingX: u.facingX, facingY: u.facingY,
    });
    if ((u.invulnBlinkVisual || 0) > 0) {
      ctx.save();
      ctx.strokeStyle = '#e0e7ff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.arc(ux, uy - 10, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  // 投射物
  for (const p of b.projectiles) {
    ctx.save();
    ctx.shadowColor = p.color; ctx.shadowBlur = 12;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.75, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 特效
  for (const f of b.fx) {
    const prog = 1 - f.life / f.maxLife;
    const a = Math.max(0, 1 - prog);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = f.color; ctx.fillStyle = f.color;
    ctx.shadowColor = f.color; ctx.shadowBlur = 14;
    if (f.kind === 'ring' || f.kind === 'heal') {
      const rr = (f.r || 40) * (0.4 + prog * 0.8);
      ctx.lineWidth = f.w || 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, Math.PI * 2); ctx.stroke();
    } else if (f.kind === 'burst') {
      const rr = (f.r || 120) * Math.min(1, prog * 1.8);
      const g = ctx.createRadialGradient(f.x, f.y, rr * 0.1, f.x, f.y, rr);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, f.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, Math.PI * 2); ctx.fill();
    } else if (f.kind === 'beam') {
      ctx.lineCap = 'round';
      ctx.lineWidth = (f.w || 40) * a;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2 ?? f.x, f.y2 ?? f.y); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = (f.w || 40) * a * 0.4;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2 ?? f.x, f.y2 ?? f.y); ctx.stroke();
    } else if (f.kind === 'slash') {
      const ang = f.angle ?? 0;
      ctx.translate(f.x, f.y); ctx.rotate(ang);
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, (f.r || 50) * 0.7, -0.9, 0.9); ctx.stroke();
    } else if (f.kind === 'pillar') {
      const rr = (f.r || 80) * 0.5;
      const g = ctx.createLinearGradient(f.x - rr, 0, f.x + rr, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, f.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(f.x - rr, 0, rr * 2, f.y + rr * 0.5);
    } else if (f.kind === 'text') {
      ctx.font = `bold ${f.size || 18}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
      ctx.strokeText(f.text || '', f.x, f.y - prog * 34);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text || '', f.x, f.y - prog * 34);
    }
    ctx.restore();
  }

  // 顶部技能横幅 toast（画布内）
  b.toasts.forEach((ts, i) => {
    const alpha = Math.min(1, ts.t * 2);
    const w = ts.big ? 360 : 260, h = ts.big ? 56 : 42;
    const x = BOARD_PX / 2 - w / 2 + (i === 0 ? -70 : 90) * (b.toasts.length > 1 ? 1 : 0);
    const y = ts.big ? 16 + i * 62 : 14 + i * 46;
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, 'rgba(8, 12, 30, 0)'); g.addColorStop(0.18, 'rgba(12, 18, 42, 0.94)');
    g.addColorStop(0.82, 'rgba(12, 18, 42, 0.94)'); g.addColorStop(1, 'rgba(8, 12, 30, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = ts.color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 20, y); ctx.lineTo(x + w - 20, y); ctx.moveTo(x + 20, y + h); ctx.lineTo(x + w - 20, y + h); ctx.stroke();
    // 头像圆
    const av = getImg(ts.avatar);
    ctx.save();
    ctx.beginPath(); ctx.arc(x + 38, y + h / 2, h * 0.38, 0, Math.PI * 2); ctx.clip();
    if (av) ctx.drawImage(av, x + 38 - h * 0.38, y + h / 2 - h * 0.38, h * 0.76, h * 0.76);
    ctx.restore();
    ctx.font = `bold ${ts.big ? 17 : 14}px "Noto Sans SC", sans-serif`;
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'left';
    const uName = AC_UNIT_MAP[ts.unitId]?.name || ts.name;
    const skName = AC_UNIT_MAP[ts.unitId]?.skill.name || '';
    ctx.fillText(`${uName}${'★'.repeat(ts.star)} · ${skName}`, x + 68, y + h / 2 + 5);
    ctx.restore();
  });

  // 加时提示
  if (b.overtime) {
    ctx.save();
    ctx.font = 'bold 16px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f87171';
    ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 8;
    ctx.fillText('⚠ 星盘暴走·加时灼烧中 ⚠', BOARD_PX / 2, midY - 10);
    ctx.restore();
  }
}
