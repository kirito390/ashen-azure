// 《源初织者 · 神格狩猎》Canvas 2D 狩猎场渲染器（1600×1000 逻辑分辨率，2.5D 俯视）
import type { HTMatchState, HTHeroState, HTBossState, HTTelegraph, HTFx } from './htEngine';
import { pointInTelegraph } from './htEngine';
import { MAP_POS } from './htData';
import { assetUrl } from '../game/config';

const imgCache = new Map<string, HTMLImageElement>();
const tintCanvas = document.createElement('canvas');
const tintCtx = tintCanvas.getContext('2d');

function getImg(rel: string): HTMLImageElement {
  const url = assetUrl(rel);
  let im = imgCache.get(url);
  if (!im) {
    im = new Image();
    im.src = url;
    imgCache.set(url, im);
  }
  return im;
}

function drawTinted(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, color: string, alpha: number, flipX: boolean) {
  if (!tintCtx || alpha <= 0) return;
  if (tintCanvas.width < w || tintCanvas.height < h) {
    tintCanvas.width = Math.max(tintCanvas.width, Math.ceil(w));
    tintCanvas.height = Math.max(tintCanvas.height, Math.ceil(h));
  }
  tintCtx.clearRect(0, 0, tintCanvas.width, tintCanvas.height);
  tintCtx.save();
  tintCtx.globalCompositeOperation = 'source-over';
  tintCtx.drawImage(im, 0, 0, w, h);
  tintCtx.globalCompositeOperation = 'source-atop';
  tintCtx.globalAlpha = alpha;
  tintCtx.fillStyle = color;
  tintCtx.fillRect(0, 0, w, h);
  tintCtx.restore();
  ctx.save();
  if (flipX) {
    ctx.translate(x + w / 2, y);
    ctx.scale(-1, 1);
    ctx.drawImage(tintCanvas, 0, 0, w, h, -w / 2, 0, w, h);
  } else {
    ctx.drawImage(tintCanvas, 0, 0, w, h, x, y, w, h);
  }
  ctx.restore();
}

function drawTelegraph(ctx: CanvasRenderingContext2D, tg: HTTelegraph) {
  const p = Math.min(1, tg.t / Math.max(0.01, tg.windup));
  const imminent = p > 0.78;
  ctx.save();
  const pathShape = (scaleP: boolean) => {
    ctx.beginPath();
    if (tg.kind === 'circle') {
      ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
    } else if (tg.kind === 'ring') {
      ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.arc(tg.x, tg.y, tg.rIn, 0, Math.PI * 2, true);
    } else if (tg.kind === 'cone') {
      ctx.moveTo(tg.x, tg.y);
      ctx.arc(tg.x, tg.y, tg.len * (scaleP ? p : 1), tg.angle - tg.halfAngle, tg.angle + tg.halfAngle);
      ctx.closePath();
    } else {
      ctx.save();
      ctx.translate(tg.x, tg.y);
      ctx.rotate(tg.angle);
      ctx.rect(0, -tg.w / 2, tg.len * (scaleP ? p : 1), tg.w);
      ctx.restore();
    }
  };

  // 全危险范围淡红底 + 亮描边
  pathShape(false);
  ctx.fillStyle = imminent ? 'rgba(248, 113, 113, 0.26)' : 'rgba(239, 68, 68, 0.15)';
  ctx.fill('evenodd');
  ctx.lineWidth = imminent ? 3.5 : 2.5;
  ctx.strokeStyle = imminent ? '#fecaca' : tg.color;
  ctx.setLineDash(imminent ? [] : [10, 7]);
  ctx.stroke();
  ctx.setLineDash([]);

  // 随前摇进度填充的内芯（直观倒计时）
  ctx.fillStyle = imminent ? 'rgba(254, 202, 202, 0.46)' : 'rgba(248, 113, 113, 0.3)';
  if (tg.kind === 'circle') {
    ctx.beginPath(); ctx.arc(tg.x, tg.y, Math.max(2, tg.r * p), 0, Math.PI * 2); ctx.fill();
  } else if (tg.kind === 'ring') {
    ctx.globalAlpha = 0.12 + 0.32 * p;
    ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); ctx.arc(tg.x, tg.y, tg.rIn, 0, Math.PI * 2, true);
    ctx.fill('evenodd'); ctx.globalAlpha = 1;
  } else {
    pathShape(true);
    ctx.fill();
  }

  // 直线冲锋箭头方向指示
  if (tg.kind === 'line') {
    ctx.save();
    ctx.translate(tg.x, tg.y);
    ctx.rotate(tg.angle);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let d = 70; d < tg.len; d += 95) {
      ctx.beginPath();
      ctx.moveTo(d, 0); ctx.lineTo(d - 20, -14); ctx.lineTo(d - 14, 0); ctx.lineTo(d - 20, 14);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawBoss(ctx: CanvasRenderingContext2D, s: HTMatchState) {
  const b: HTBossState = s.boss;
  const t = s.tick / 60;
  // 脚下阴影与阶段光环
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + b.radius * 0.72, b.radius * 1.05, b.radius * 0.36, 0, 0, Math.PI * 2); ctx.fill();

  if (b.state === 'stagger') {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.ellipse(b.x, b.y + b.radius * 0.5, b.radius * 1.35, b.radius * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  } else if (b.phase2) {
    ctx.save();
    ctx.translate(b.x, b.y + b.radius * 0.55);
    ctx.rotate(t * 0.6);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.12, a, a + 0.22); ctx.stroke();
    }
    ctx.restore();
  }

  const im = getImg(b.def.img);
  const drawH = b.radius * 2.7;
  const drawW = im && im.naturalWidth && im.naturalHeight ? drawH * (im.naturalWidth / im.naturalHeight) : drawH;
  const flipX = Math.cos(b.angle) > 0; // 立绘默认朝左
  const bob = b.state === 'stagger' ? 8 : Math.sin(t * 3.2) * 4;
  const breathe = 1 + Math.sin(t * 2.8) * 0.016;
  const chargeScale = b.state === 'windup' ? 1 + Math.sin(t * 30) * 0.02 : 1;
  const sx = drawW * breathe * chargeScale;
  const sy = drawH * breathe * chargeScale * (b.state === 'stagger' ? 0.82 : 1);

  ctx.save();
  ctx.translate(b.x, b.y + bob);
  if (b.state === 'stagger') ctx.rotate(0.12);
  if (flipX) ctx.scale(-1, 1);
  if (im && im.complete && im.naturalWidth > 0) {
    ctx.drawImage(im, -sx / 2, -sy * 0.86, sx, sy);
  } else {
    ctx.fillStyle = b.def.color;
    ctx.beginPath(); ctx.arc(0, -40, b.radius, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (b.hitFlashT > 0 && im && im.complete && im.naturalWidth > 0) {
    ctx.save();
    ctx.translate(b.x, b.y + bob);
    if (b.state === 'stagger') ctx.rotate(0.12);
    drawTinted(ctx, im, -sx / 2, -sy * 0.86, sx, sy, '#ffffff', 0.65, flipX);
    ctx.restore();
  }

  // 蓄力能量球（嘴部/锤头聚能）
  if (b.state === 'windup' && b.move) {
    const gx = b.x + Math.cos(b.angle) * b.radius * 0.95;
    const gy = b.y - b.radius * 0.55 + Math.sin(b.angle) * b.radius * 0.5;
    const p = Math.min(1, b.stateT / Math.max(0.1, b.stateDur));
    const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, 28 + p * 55);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, b.move.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(gx, gy, 28 + p * 55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = b.move.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(gx, gy, 18 + (1 - p) * 45, 0, Math.PI * 2); ctx.stroke();
  }

  // 部位标记与小耐久条（直观战略指引）
  for (const p of b.parts) {
    const c = Math.cos(b.angle), sn = Math.sin(b.angle);
    const px = b.x + p.def.ox * c - p.def.oy * sn;
    const py = b.y + p.def.ox * sn + p.def.oy * c - 66;
    ctx.save();
    const bw = 92, bh = 7;
    ctx.fillStyle = p.broken ? 'rgba(30, 41, 59, 0.85)' : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = p.broken ? 'rgba(148, 163, 184, 0.5)' : '#fbbf24';
    ctx.lineWidth = 1.2;
    roundRect(ctx, px - bw / 2, py - 18, bw, 30, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = p.broken ? '#94a3b8' : '#fde68a';
    ctx.font = '700 11px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.broken ? `${p.def.name.slice(0, 5)}·破` : p.def.name, px, py - 5);
    if (!p.broken) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - (bw - 12) / 2, py + 1, bw - 12, bh - 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(px - (bw - 12) / 2, py + 1, (bw - 12) * Math.max(0, p.hp / p.maxHp), bh - 2);
    } else {
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(px - 30, py + 3); ctx.lineTo(px + 30, py + 5); ctx.stroke();
    }
    ctx.restore();
  }

  // 失衡星星环绕
  if (b.state === 'stagger') {
    for (let i = 0; i < 5; i++) {
      const a = t * 3.5 + (i / 5) * Math.PI * 2;
      const sx2 = b.x + Math.cos(a) * b.radius * 0.7;
      const sy2 = b.y - b.radius * 1.1 + Math.sin(a) * 16;
      drawStar(ctx, sx2, sy2, 11, '#fde047');
    }
  }
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    if (i === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawHero(ctx: CanvasRenderingContext2D, s: HTMatchState, h: HTHeroState) {
  if (h.state === 'out') return;
  const t = s.tick / 60;
  ctx.save();

  if (h.state === 'downed') {
    ctx.fillStyle = 'rgba(248, 113, 113, 0.2)';
    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 4, 46, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef2f2';
    ctx.font = '900 16px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`重伤 ${h.downT.toFixed(1)}s`, h.x, h.y - 38);
    // 救援读条
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(h.x - 40, h.y - 30, 80, 7);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(h.x - 40, h.y - 30, 80 * h.reviveProg, 7);
    // 倒地横放立绘
    const imD = getImg(h.def.imgIdle);
    if (imD && imD.complete && imD.naturalWidth > 0) {
      ctx.save();
      ctx.translate(h.x, h.y + 4);
      ctx.rotate(Math.PI * 0.42);
      ctx.globalAlpha = 0.8;
      ctx.drawImage(imD, -36, -36, 72, 72);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  const isActive = h.idx === s.heroIdx;
  // 神格凭依巨兽金色幻影附体！
  if (h.divineT > 0) {
    const bim = getImg(s.boss.def.img);
    if (bim && bim.complete && bim.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = 0.22 + Math.sin(t * 8) * 0.06;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(bim, h.x - 120, h.y - 205, 240, 240);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(h.x, h.y + 6, 52 + Math.sin(t * 7) * 4, 24, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // 地面团队环
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(h.x, h.y + 6, 30, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = isActive ? '#fde047' : h.def.color;
  ctx.lineWidth = isActive ? 3.5 : 2.2;
  ctx.beginPath(); ctx.ellipse(h.x, h.y + 6, isActive ? 36 : 29, isActive ? 15 : 12, 0, 0, Math.PI * 2); ctx.stroke();

  // 蓄力光环与瞄准线
  if (h.charging) {
    const c = Math.min(1, h.chargeT / 0.85);
    ctx.strokeStyle = c >= 0.98 ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 3 + c * 3;
    ctx.beginPath(); ctx.arc(h.x, h.y - 34, 34 - c * 14, 0, Math.PI * 2); ctx.stroke();
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 2;
    const len = h.id === 'kirito' ? 210 : 620;
    ctx.beginPath(); ctx.moveTo(h.x, h.y - 26); ctx.lineTo(h.x + Math.cos(h.facing) * len, h.y - 26 + Math.sin(h.facing) * len); ctx.stroke();
    ctx.restore();
  }

  // 护盾六边泡
  if (h.shield > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(94, 234, 212, ${0.55 + Math.sin(t * 6) * 0.2})`;
    ctx.fillStyle = 'rgba(45, 212, 191, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = t * 0.5 + (i / 6) * Math.PI * 2;
      const px = h.x + Math.cos(a) * 48, py = h.y - 36 + Math.sin(a) * 48;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // 立绘
  const im = getImg(h.pose === 'atk' || h.burst ? h.def.imgAtk : h.def.imgIdle);
  const drawH = h.divineT > 0 ? 128 : 112;
  const drawW = im && im.naturalWidth && im.naturalHeight ? drawH * (im.naturalWidth / im.naturalHeight) : drawH * 0.7;
  const flipX = Math.cos(h.facing) < 0;
  const bob = h.state === 'roll' ? 0 : Math.sin(t * 6 + h.idx) * 2.5;

  ctx.save();
  ctx.translate(h.x, h.y + bob);
  if (h.state === 'roll') {
    const p = h.rollT / 0.26;
    ctx.globalAlpha = 0.92;
    ctx.scale(1.08 - p * 0.18, 0.82 + p * 0.18);
  }
  if (im && im.complete && im.naturalWidth > 0) {
    drawTinted(ctx, im, -drawW / 2, -drawH + 8, drawW, drawH, '#ffffff', h.hitFlashT > 0 || h.parryFlashT > 0 ? 0.65 : 0, flipX);
    ctx.save();
    if (flipX) { ctx.scale(-1, 1); }
    if (h.hitFlashT <= 0 && h.parryFlashT <= 0) ctx.drawImage(im, -drawW / 2, -drawH + 8, drawW, drawH);
    ctx.restore();
  } else {
    ctx.fillStyle = h.def.color;
    ctx.beginPath(); ctx.arc(0, -30, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // 弹反 / 格挡盾弧（朝面向方向）
  if (h.parryT > 0 || h.parryFlashT > 0 || h.guarding) {
    const gold = h.parryT > 0 || h.parryFlashT > 0;
    ctx.save();
    ctx.strokeStyle = gold ? '#fde047' : '#60a5fa';
    ctx.lineWidth = gold ? 7 : 5;
    ctx.shadowColor = gold ? '#fde047' : '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(h.x, h.y - 34, 44, h.facing - 0.95, h.facing + 0.95);
    ctx.stroke();
    ctx.restore();
  }

  // 主控箭头与名字血条
  ctx.save();
  ctx.textAlign = 'center';
  if (isActive) {
    ctx.fillStyle = '#fde047';
    const ty = h.y - drawH - 22 + Math.sin(t * 6) * 4;
    ctx.beginPath(); ctx.moveTo(h.x, ty + 11); ctx.lineTo(h.x - 9, ty - 3); ctx.lineTo(h.x + 9, ty - 3); ctx.closePath(); ctx.fill();
  }
  const barW = 66;
  ctx.font = `800 12px "Noto Sans SC", sans-serif`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.fillStyle = isActive ? '#fde047' : '#e2e8f0';
  const label = `${h.def.name}${isActive ? '·P1' : ''}`;
  ctx.strokeText(label, h.x, h.y - drawH - 2);
  ctx.fillText(label, h.x, h.y - drawH - 2);
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  ctx.fillRect(h.x - barW / 2 - 1, h.y - drawH + 3, barW + 2, 6);
  ctx.fillStyle = h.hp / h.maxHp < 0.3 ? '#ef4444' : '#22c55e';
  ctx.fillRect(h.x - barW / 2, h.y - drawH + 4, barW * Math.max(0, h.hp / h.maxHp), 4);
  ctx.restore();

  ctx.restore();
}

function drawFx(ctx: CanvasRenderingContext2D, f: HTFx) {
  const p = Math.max(0, f.life / f.maxLife);
  ctx.save();
  ctx.globalAlpha = Math.min(1, p * 1.3);
  if (f.kind === 'slash') {
    ctx.strokeStyle = f.color;
    ctx.lineWidth = Math.max(4, 18 * p);
    ctx.shadowColor = f.color; ctx.shadowBlur = 18;
    const a = f.angle || 0;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r || 120, a - (f.w || 1.5) * 0.5, a + (f.w || 1.5) * 0.5); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, 6 * p);
    ctx.stroke();
  } else if (f.kind === 'slashWave') {
    ctx.strokeStyle = f.color;
    ctx.shadowColor = f.color; ctx.shadowBlur = 20;
    ctx.lineWidth = 10 * p + 3;
    const a = f.angle || 0;
    const rad = (f.r || 200) * (1 - p * 0.55);
    const ox = f.x + Math.cos(a) * (f.r || 200) * (1 - p) * 0.5;
    const oy = f.y + Math.sin(a) * (f.r || 200) * (1 - p) * 0.5;
    ctx.beginPath(); ctx.arc(ox, oy, rad, a - 0.9, a + 0.9); ctx.stroke();
  } else if (f.kind === 'ring') {
    const r = (f.r || 80) * (1.1 - p * 0.7);
    ctx.strokeStyle = f.color;
    ctx.lineWidth = (f.w || 4) * p + 1;
    ctx.beginPath(); ctx.arc(f.x, f.y, Math.max(2, r), 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'burst') {
    const r = f.r || 150;
    const g = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, f.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = p * 0.85;
    ctx.beginPath(); ctx.arc(f.x, f.y, r * (1.1 - p * 0.25), 0, Math.PI * 2); ctx.fill();
  } else if (f.kind === 'beam') {
    ctx.strokeStyle = f.color;
    ctx.shadowColor = f.color; ctx.shadowBlur = 24;
    ctx.lineWidth = (f.w || 40) * p;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2 ?? f.x, f.y2 ?? f.y); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, (f.w || 40) * p * 0.36);
    ctx.stroke();
  } else if (f.kind === 'pillar') {
    const r = (f.r || 80) * (0.6 + (1 - p) * 0.6);
    const g = ctx.createLinearGradient(f.x, f.y - 560, f.x, f.y);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, f.color);
    ctx.fillStyle = g;
    ctx.globalAlpha = p * 0.75;
    ctx.beginPath();
    ctx.moveTo(f.x - r * 0.4, f.y - 560); ctx.lineTo(f.x + r * 0.4, f.y - 560);
    ctx.lineTo(f.x + r, f.y); ctx.lineTo(f.x - r, f.y);
    ctx.closePath(); ctx.fill();
  } else if (f.kind === 'heal') {
    ctx.strokeStyle = f.color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y - (1 - p) * 40, (f.r || 60) * (1 - p * 0.4), 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'godBeast') {
    const im = f.img ? getImg(f.img) : null;
    const t = 1 - p;
    const gx = f.x + ((f.x2 ?? f.x) - f.x) * t;
    const gy = f.y + ((f.y2 ?? f.y) - f.y) * t;
    ctx.globalAlpha = p * 0.85;
    ctx.globalCompositeOperation = 'lighter';
    if (im && im.complete && im.naturalWidth > 0) {
      const sz = f.r || 360;
      ctx.drawImage(im, gx - sz / 2, gy - sz * 0.72, sz, sz);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6 * p;
    ctx.beginPath(); ctx.arc(f.x2 ?? f.x, f.y2 ?? f.y, 220 * (1 - p * 0.6), 0, Math.PI * 2); ctx.stroke();
  } else if (f.kind === 'text') {
    const size = f.size || 20;
    ctx.font = `900 ${size}px "Noto Sans SC", "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2,6,23,0.92)';
    ctx.fillStyle = f.color;
    const ty = f.y - (1 - p) * 42;
    ctx.strokeText(f.text || '', f.x, ty);
    ctx.fillText(f.text || '', f.x, ty);
  }
  ctx.restore();
}

export function renderHunt(ctx: CanvasRenderingContext2D, s: HTMatchState, width: number, height: number) {
  void width; void height;
  ctx.save();
  // 震屏
  if (s.shake > 0.2) {
    const a = s.tick * 1.7;
    ctx.translate(Math.cos(a * 3.1) * s.shake * 0.5, Math.sin(a * 2.7) * s.shake * 0.5);
  }

  // 1. 狩猎场地图背景
  const mapImg = getImg(s.boss.def.mapImg);
  if (mapImg.complete && mapImg.naturalWidth > 0) {
    ctx.drawImage(mapImg, 0, 0, MAP_POS.w, MAP_POS.h);
  } else {
    ctx.fillStyle = '#141c2b'; ctx.fillRect(0, 0, MAP_POS.w, MAP_POS.h);
  }
  // 略压暗四周并勾勒可活动椭圆边界
  const bgShade = ctx.createRadialGradient(MAP_POS.cx, MAP_POS.cy, 300, MAP_POS.cx, MAP_POS.cy, 940);
  bgShade.addColorStop(0, 'rgba(4, 8, 22, 0.04)');
  bgShade.addColorStop(1, 'rgba(3, 6, 18, 0.52)');
  ctx.fillStyle = bgShade;
  ctx.fillRect(0, 0, MAP_POS.w, MAP_POS.h);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([16, 14]);
  ctx.beginPath(); ctx.ellipse(MAP_POS.cx, MAP_POS.cy, MAP_POS.rx + 10, MAP_POS.ry + 10, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // 2. 残留地面危害
  for (const hz of s.hazards) {
    const fade = Math.min(1, hz.life / 0.8) * 0.55;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = hz.color;
    ctx.beginPath(); ctx.ellipse(hz.x, hz.y, hz.r, hz.r * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // 3. 预警红圈/扇形/直线/环
  for (const tg of s.telegraphs) drawTelegraph(ctx, tg);

  // 4. 掉落光球
  for (const pk of s.pickups) {
    const bob = Math.sin(pk.t * 5) * 6;
    ctx.save();
    ctx.shadowColor = pk.color; ctx.shadowBlur = 20;
    ctx.strokeStyle = pk.color;
    ctx.globalAlpha = 0.3;
    ctx.beginPath(); ctx.moveTo(pk.x, pk.y - 90); ctx.lineTo(pk.x, pk.y + 8); ctx.lineWidth = 3; ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.translate(pk.x, pk.y - 18 + bob);
    ctx.rotate(pk.t * 2.2);
    ctx.fillStyle = pk.color;
    const r = pk.kind === 'godcore' ? 17 : 13;
    ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.75, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 5. 星屑风龙卷
  for (const v of s.vortexes) {
    ctx.save();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const a = s.tick * 0.09 + (k / 5) * Math.PI * 2;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(v.x, v.y - k * 14, v.r * (1 - k * 0.13), v.r * (1 - k * 0.13) * 0.45, 0, a, a + Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. 子弹时间画面边框提示（Canvas 层面）
  if (s.slowmoT > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + Math.sin(s.tick * 0.5) * 0.15})`;
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, MAP_POS.w - 16, MAP_POS.h - 16);
    ctx.restore();
  }

  // 7. 按 Y 深度绘制 Boss 与存活猎人（2.5D 前后遮挡自然）
  const items: { y: number; draw: () => void }[] = [];
  items.push({ y: s.boss.y + s.boss.radius * 0.55, draw: () => drawBoss(ctx, s) });
  for (const h of s.heroes) {
    if (h.state === 'out') continue;
    items.push({ y: h.y + (h.state === 'downed' ? -10 : 6), draw: () => drawHero(ctx, s, h) });
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // 8. 投射物
  for (const p of s.projectiles) {
    ctx.save();
    const a = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(a);
    ctx.shadowColor = p.color; ctx.shadowBlur = 18;
    ctx.strokeStyle = p.color;
    ctx.lineCap = 'round';
    if (p.kind === 'blade') {
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.8, -1.2, 1.2); ctx.stroke();
    } else if (p.kind === 'lance') {
      ctx.lineWidth = 12; ctx.strokeStyle = p.color;
      ctx.beginPath(); ctx.moveTo(-58, 0); ctx.lineTo(22, 0); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
    } else {
      ctx.lineWidth = p.kind === 'divine' ? 12 : 9;
      ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(8, 0, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 9. 特效
  for (const f of s.fx) drawFx(ctx, f);

  // 10. 鼠标瞄准准星（手动 PC 模式）
  if (s.mouseWorld && !s.autoPilot && s.mouseAimFreshT < 3) {
    const m = s.mouseWorld;
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(m.x, m.y, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m.x - 20, m.y); ctx.lineTo(m.x - 7, m.y); ctx.moveTo(m.x + 7, m.y); ctx.lineTo(m.x + 20, m.y); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // 屏幕闪光
  if (s.flash) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.55, Math.max(0, s.flash.alpha * (s.flash.t * 2.5)));
    ctx.fillStyle = s.flash.color;
    ctx.fillRect(0, 0, MAP_POS.w, MAP_POS.h);
    ctx.restore();
  }

  // 未用引用避免 TS 警告（pointInTelegraph 保留给调试命中提示使用）
  void pointInTelegraph;
}
