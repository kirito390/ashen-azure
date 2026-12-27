// 星咏魔女交响诗 · Canvas 4 轨音游高速公路渲染器

import { LANE_COLORS, LANE_DARK, LANE_KEYS, LANE_NAMES } from './cantusData';
import type { CsRun, FxEvent } from './cantusEngine';

export const CS_W = 880;
export const CS_H = 760;
export const LANE_W = 136;
export const HW_X = (CS_W - LANE_W * 4) / 2; // 168
export const LINE_Y = 650;
const TOP_Y = 24;

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; color: string; size: number;
  text?: string;
}

export interface RenderFxState {
  particles: Particle[];
  rings: { x: number; y: number; r: number; color: string; alpha: number }[];
  shake: number;
  flashColor: string;
  flashAlpha: number;
  recentComboText: string | null;
  recentComboAt: number;
}

export function createRenderFx(): RenderFxState {
  return { particles: [], rings: [], shake: 0, flashColor: '#fff', flashAlpha: 0, recentComboText: null, recentComboAt: 0 };
}

function spawnBurstParticles(fx: RenderFxState, x: number, y: number, color: string, count: number, power = 1): void {
  for (let i = 0; i < count; i++) {
    if (fx.particles.length > 450) break;
    const a = Math.random() * Math.PI * 2;
    const sp = (60 + Math.random() * 220) * power;
    fx.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0, maxLife: 0.35 + Math.random() * 0.35, color, size: 2 + Math.random() * 4,
    });
  }
}

export function applyRenderFx(fx: RenderFxState, evs: FxEvent[], r: CsRun): void {
  for (const e of evs) {
    const lane = e.lane ?? 0;
    const cx = HW_X + lane * LANE_W + LANE_W / 2;
    switch (e.type) {
      case 'hit': {
        const col = e.judgment === 'perfect' ? '#fde047' : e.judgment === 'great' ? '#67e8f9' : '#86efac';
        spawnBurstParticles(fx, cx, LINE_Y, LANE_COLORS[lane], e.judgment === 'perfect' ? 16 : 10, e.kind === 'burst' ? 1.6 : 1);
        fx.rings.push({ x: cx, y: LINE_Y, r: 22, color: col, alpha: 0.9 });
        if (e.kind === 'burst') fx.rings.push({ x: cx, y: LINE_Y, r: 30, color: '#fbbf24', alpha: 1 });
        break;
      }
      case 'holdDone':
        spawnBurstParticles(fx, cx, LINE_Y, '#a5f3fc', 18, 1.2);
        fx.rings.push({ x: cx, y: LINE_Y, r: 26, color: '#67e8f9', alpha: 1 });
        break;
      case 'parry':
        spawnBurstParticles(fx, cx, LINE_Y - 30, '#f0abfc', 26, 1.5);
        fx.rings.push({ x: cx, y: LINE_Y - 30, r: 20, color: '#e879f9', alpha: 1 });
        fx.flashColor = '#c084fc';
        fx.flashAlpha = 0.14;
        break;
      case 'miss':
        spawnBurstParticles(fx, cx, LINE_Y, '#64748b', 8, 0.6);
        fx.shake = Math.max(fx.shake, 7);
        break;
      case 'curseHit':
        spawnBurstParticles(fx, cx, LINE_Y, '#a855f7', 22, 1.4);
        fx.shake = Math.max(fx.shake, 14);
        fx.flashColor = '#a855f7';
        fx.flashAlpha = 0.28;
        break;
      case 'fever':
        fx.flashColor = '#fde047';
        fx.flashAlpha = 0.4;
        fx.rings.push({ x: CS_W / 2, y: LINE_Y, r: 40, color: '#fde047', alpha: 1 });
        for (let i = 0; i < 60; i++) spawnBurstParticles(fx, Math.random() * CS_W, LINE_Y + 40, LANE_COLORS[i % 4], 1, 2);
        break;
      case 'bossBreak':
        fx.flashColor = '#fde047';
        fx.flashAlpha = 0.55;
        fx.shake = 22;
        for (let i = 0; i < 40; i++) spawnBurstParticles(fx, HW_X + Math.random() * LANE_W * 4, 120 + Math.random() * 200, '#fde047', 3, 2.5);
        break;
    }
    void r;
  }
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number): void {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

export function renderLiveCanvas(ctx: CanvasRenderingContext2D, r: CsRun, fx: RenderFxState, dtSec: number, nowPerf: number): void {
  const accent = r.opts.mode === 'story' ? LANE_COLORS[2] : '#38bdf8';
  ctx.save();
  if (fx.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
    fx.shake *= Math.pow(0.04, dtSec);
  } else {
    fx.shake = 0;
  }

  // 背景舞台底
  const bgGrad = ctx.createLinearGradient(0, 0, 0, CS_H);
  const feverOn = r.feverLeftMs > 0;
  bgGrad.addColorStop(0, feverOn ? '#2a1458' : '#0b0d24');
  bgGrad.addColorStop(0.6, feverOn ? '#18144a' : '#0e1330');
  bgGrad.addColorStop(1, '#1a1438');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-40, -40, CS_W + 80, CS_H + 80);

  // 侧翼灯光与节拍均衡器
  const beatMs = r.score.beatMs;
  const beatPhase = r.timeMs >= 0 ? 1 - ((r.timeMs % beatMs) / beatMs) : 0;
  for (let side = 0; side < 2; side++) {
    const baseX = side === 0 ? 26 : CS_W - 26 - 96;
    for (let b = 0; b < 16; b++) {
      const hBase = 18 + 60 * Math.abs(Math.sin(nowPerf * 0.004 + b * 0.55 + side)) * (0.5 + beatPhase * 0.7);
      const x = baseX + b * 6;
      ctx.fillStyle = feverOn ? LANE_COLORS[(b + Math.floor(nowPerf / 200)) % 4] : `${accent}44`;
      ctx.fillRect(x, CS_H - 40 - hBase, 4, hBase);
    }
  }

  // 轨道底板
  const hwW = LANE_W * 4;
  const hwGrad = ctx.createLinearGradient(0, 0, 0, LINE_Y);
  hwGrad.addColorStop(0, 'rgba(8, 10, 28, 0.86)');
  hwGrad.addColorStop(1, 'rgba(18, 18, 46, 0.94)');
  ctx.fillStyle = hwGrad;
  ctx.fillRect(HW_X, 0, hwW, CS_H);

  // Fever 星空隧道流光
  if (feverOn) {
    for (let i = 0; i < 24; i++) {
      const speed = 1.6 + (i % 3) * 0.6;
      const yy = ((nowPerf * 0.45 * speed + i * 97) % (LINE_Y + 80));
      const xx = HW_X + ((i * 67) % hwW);
      ctx.fillStyle = LANE_COLORS[i % 4] + '55';
      ctx.beginPath();
      ctx.arc(xx, yy, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = `rgba(253, 224, 71, ${0.35 + 0.25 * Math.sin(nowPerf * 0.012)})`;
    ctx.lineWidth = 3;
    ctx.strokeRect(HW_X - 2, 0, hwW + 4, CS_H);
  }

  // 轨道分隔线与轨道底色
  for (let l = 0; l < 4; l++) {
    const x = HW_X + l * LANE_W;
    const isHeld = r.laneHeld[l] || r.holdNoteIdx[l] >= 0 || r.opts.autoPlay && r.timeMs - r.lanePressFx[l] < 70;
    if (isHeld) {
      const lg = ctx.createLinearGradient(0, 80, 0, CS_H);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(1, `${LANE_COLORS[l]}44`);
      ctx.fillStyle = lg;
      ctx.fillRect(x + 2, 80, LANE_W - 4, CS_H - 80);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CS_H);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(HW_X - 2, -4, hwW + 4, CS_H + 8);

  // 节拍参考线（每半拍一条细线，增强节奏空间感）
  const approachMs = 1150 / (r.opts.noteSpeed || 1.4);
  const span = LINE_Y - TOP_Y;
  const firstHalfBeat = Math.floor((r.timeMs - 100) / (beatMs / 2)) * (beatMs / 2);
  for (let t = firstHalfBeat; t < r.timeMs + approachMs + 100; t += beatMs / 2) {
    if (t < r.timeMs - 80) continue;
    const y = LINE_Y - ((t - r.timeMs) / approachMs) * span;
    const isBar = Math.round(t % (beatMs * 4)) === 0;
    ctx.strokeStyle = isBar ? 'rgba(232, 121, 249, 0.24)' : 'rgba(148, 163, 184, 0.11)';
    ctx.lineWidth = isBar ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(HW_X, y);
    ctx.lineTo(HW_X + hwW, y);
    ctx.stroke();
  }

  // 判定线光带
  const lineGlow = ctx.createLinearGradient(0, LINE_Y - 24, 0, LINE_Y + 24);
  lineGlow.addColorStop(0, 'rgba(253, 224, 71, 0)');
  lineGlow.addColorStop(0.5, feverOn ? 'rgba(253, 224, 71, 0.32)' : 'rgba(232, 121, 249, 0.24)');
  lineGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = lineGlow;
  ctx.fillRect(HW_X, LINE_Y - 24, hwW, 48);
  ctx.strokeStyle = feverOn ? '#fde047' : '#f0abfc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(HW_X, LINE_Y);
  ctx.lineTo(HW_X + hwW, LINE_Y);
  ctx.stroke();

  // 底部接收器
  for (let l = 0; l < 4; l++) {
    const cx = HW_X + l * LANE_W + LANE_W / 2;
    const active = r.laneHeld[l] || (r.opts.autoPlay && r.timeMs - r.lanePressFx[l] < 80);
    ctx.beginPath();
    ctx.roundRect(xOfLane(l) + 12, LINE_Y - 24, LANE_W - 24, 48, 12);
    ctx.fillStyle = active ? LANE_COLORS[l] : LANE_DARK[l] + 'cc';
    ctx.fill();
    ctx.lineWidth = active ? 4 : 2.5;
    ctx.strokeStyle = active ? '#ffffff' : LANE_COLORS[l];
    ctx.stroke();

    ctx.fillStyle = active ? '#0b1020' : '#f8fafc';
    ctx.font = '900 22px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(LANE_KEYS[l], cx, LINE_Y - 3);
    ctx.font = '700 11px "Noto Sans SC", sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(LANE_NAMES[l], cx, LINE_Y + 13);
    ctx.globalAlpha = 1;
  }

  // 长条 Hold 先画（在普通音符下层）
  for (const n of r.notes) {
    if (n.state !== 'holding' && n.state !== 'pending') continue;
    if (n.kind !== 'hold') continue;
    const yHead = LINE_Y - ((n.tMs - r.timeMs) / approachMs) * span;
    const yTail = LINE_Y - ((n.endMs - r.timeMs) / approachMs) * span;
    if (yTail > LINE_Y + 60 || yHead < TOP_Y - 80) continue;
    const x = xOfLane(n.lane) + 28;
    const w = LANE_W - 56;
    const top = Math.max(TOP_Y - 20, yTail);
    const bot = n.state === 'holding' ? LINE_Y : Math.min(LINE_Y + 30, yHead);
    if (bot <= top) continue;
    const hg = ctx.createLinearGradient(0, top, 0, bot);
    hg.addColorStop(0, `${LANE_COLORS[n.lane]}66`);
    hg.addColorStop(1, `${LANE_COLORS[n.lane]}dd`);
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.roundRect(x, top, w, bot - top, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 尾端帽
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(x - 4, Math.max(TOP_Y - 20, yTail - 5), w + 8, 10, 5);
    ctx.fill();
  }

  // 普通音符与破咒星弹
  for (const n of r.notes) {
    if (n.state !== 'pending') continue;
    const y = LINE_Y - ((n.tMs - r.timeMs) / approachMs) * span;
    if (y < -50 || y > LINE_Y + 55) continue;
    const cx = HW_X + n.lane * LANE_W + LANE_W / 2;
    if (n.kind === 'hold') {
      // 长按头：双层环
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx - (LANE_W / 2 - 22), y - 14, LANE_W - 44, 28, 14);
      ctx.fill();
      ctx.fillStyle = LANE_COLORS[n.lane];
      ctx.beginPath();
      ctx.roundRect(cx - (LANE_W / 2 - 27), y - 9, LANE_W - 54, 18, 9);
      ctx.fill();
    } else if (n.kind === 'burst') {
      // 破咒星弹：金色大五角星 + 光环
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(nowPerf * 0.003);
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;
      drawStar(ctx, 0, 0, 5, 34, 16);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fffbeb';
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#78350f';
      ctx.font = '900 13px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('破', cx, y + 1);
    } else {
      // 普通音符：魔法晶石菱形
      ctx.save();
      ctx.translate(cx, y);
      ctx.shadowColor = LANE_COLORS[n.lane];
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, -21);
      ctx.lineTo(LANE_W / 2 - 24, 0);
      ctx.lineTo(0, 21);
      ctx.lineTo(-(LANE_W / 2 - 24), 0);
      ctx.closePath();
      ctx.fillStyle = LANE_COLORS[n.lane];
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }
  }

  // Boss 禁音符（暗紫诅咒球，沿轨道落下，抵达判定线时按对应轨道击碎）
  for (const orb of r.orbs) {
    if (orb.resolved) continue;
    const y = LINE_Y - ((orb.tMs - r.timeMs) / approachMs) * span;
    if (y < -60 || y > LINE_Y + 30) continue;
    const cx = HW_X + orb.lane * LANE_W + LANE_W / 2;
    ctx.save();
    ctx.shadowColor = '#c026d3';
    ctx.shadowBlur = 22;
    const og = ctx.createRadialGradient(cx, y, 4, cx, y, 30);
    og.addColorStop(0, '#f5d0fe');
    og.addColorStop(0.45, '#a855f7');
    og.addColorStop(1, '#3b0764');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(cx, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f0abfc';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 15px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('咒', cx, y);
    ctx.restore();
  }

  // 粒子与光环
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life += dtSec;
    if (p.life >= p.maxLife) { fx.particles.splice(i, 1); continue; }
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.vy += 320 * dtSec;
    const a = 1 - p.life / p.maxLife;
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  for (let i = fx.rings.length - 1; i >= 0; i--) {
    const rg = fx.rings[i];
    rg.r += dtSec * 260;
    rg.alpha -= dtSec * 2.6;
    if (rg.alpha <= 0) { fx.rings.splice(i, 1); continue; }
    ctx.globalAlpha = rg.alpha;
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 判定文字与连击（显示在轨道中上部，不挡底部视野）
  if (r.lastJudgment && r.timeMs - r.lastJudgment.timeMs < 650 && r.timeMs >= 0) {
    const lj = r.lastJudgment;
    const age = r.timeMs - lj.timeMs;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - age / 650);
    ctx.font = 'italic 900 38px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = lj.color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = lj.color;
    ctx.fillText(lj.label, CS_W / 2, 285 - (age * 0.02));
    ctx.shadowBlur = 0;
    if (lj.label !== 'MISS' && lj.label !== 'HOLD BREAK') {
      const sign = lj.deltaMs > 0 ? '+' : '';
      ctx.font = '700 14px monospace';
      ctx.fillStyle = Math.abs(lj.deltaMs) <= 20 ? '#e2e8f0' : lj.deltaMs < 0 ? '#7dd3fc' : '#fda4af';
      ctx.fillText(`${Math.abs(lj.deltaMs) <= 15 ? 'FAST/SLOW OK' : lj.deltaMs < 0 ? '偏早 FAST' : '偏晚 LATE'} ${sign}${lj.deltaMs}ms`, CS_W / 2, 314 - (age * 0.02));
    }
    ctx.restore();
  }

  // 左侧 COMBO
  if (r.combo >= 2) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = feverOn ? '#fde047' : '#ffffff';
    ctx.font = '900 48px "Noto Sans SC", sans-serif';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;
    ctx.fillText(String(r.combo), HW_X / 2 + 6, 250);
    ctx.shadowBlur = 0;
    ctx.font = '800 14px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('COMBO', HW_X / 2 + 6, 286);
    ctx.restore();
  }

  // 右侧实时分数与 ACC
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '900 24px monospace';
  ctx.fillText(String(Math.round(r.scoreVal)), CS_W - HW_X / 2 - 6, 240);
  ctx.font = '700 13px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('SCORE', CS_W - HW_X / 2 - 6, 268);
  ctx.restore();

  // 开头倒数
  if (r.timeMs < 0) {
    const sec = Math.ceil(-r.timeMs / 1000);
    ctx.save();
    ctx.fillStyle = 'rgba(6, 8, 22, 0.62)';
    ctx.fillRect(0, 0, CS_W, CS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f0abfc';
    ctx.font = '800 26px "Noto Sans SC", sans-serif';
    ctx.fillText('准备 · 举起指挥棒，聆听咏唱节拍', CS_W / 2, CS_H / 2 - 90);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 120px "Noto Sans SC", sans-serif';
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 40;
    ctx.fillText(String(Math.max(1, sec)), CS_W / 2, CS_H / 2 + 10);
    ctx.restore();
  }

  // Fever 顶部横幅
  if (feverOn) {
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.92)';
    ctx.beginPath();
    ctx.roundRect(CS_W / 2 - 170, 20, 340, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#1c1004';
    ctx.font = '900 16px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`✦ 领域展开 · 星屑魔炮增幅中 (${(r.feverLeftMs / 1000).toFixed(1)}s)`, CS_W / 2, 37);
    ctx.restore();
  }

  if (r.bossBroken) {
    ctx.save();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.fillRect(0, CS_H / 2 - 46, CS_W, 92);
    ctx.fillStyle = '#1c1004';
    ctx.font = '900 44px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦ 魔王结界 · 完全击破！ ✦', CS_W / 2, CS_H / 2);
    ctx.restore();
  }

  // 闪光覆盖
  if (fx.flashAlpha > 0.01) {
    ctx.globalAlpha = fx.flashAlpha;
    ctx.fillStyle = fx.flashColor;
    ctx.fillRect(-40, -40, CS_W + 80, CS_H + 80);
    ctx.globalAlpha = 1;
    fx.flashAlpha *= Math.pow(0.02, dtSec);
  }

  ctx.restore();
}

function xOfLane(l: number): number {
  return HW_X + l * LANE_W;
}
