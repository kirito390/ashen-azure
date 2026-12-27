// 《星夜魔导格斗祭》Canvas 2D 舞台、立绘角色、残影、飞行道具与打击特效渲染器
import type { FtMatchState, FtFighter, FtProjectile, FtFx } from './ftgEngine';
import { GROUND_Y, STAGE_W, STAGE_H, FT_CHAR_MAP } from './ftgEngine';
import { FT_STAGES, FT_SPRITES } from './ftgData';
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

interface AfterImage { x: number; y: number; facing: number; art: string; life: number; color: string; drawH: number }
const afterImages: AfterImage[] = [];
let lastTickSeen = 0;

function spriteFor(f: FtFighter): string {
  const set = FT_SPRITES[f.charId];
  if (f.state === 'attack' && f.atk) {
    const p = f.atk.skill.pose;
    return p === 'atk' ? set.atkArt : p === 'cast' ? set.castArt : set.blockArt;
  }
  if (f.state === 'block' || f.state === 'blockstun' || f.counterTimer > 0) return set.blockArt;
  if (f.state === 'dash' || f.state === 'walk') return set.atkArt;
  if (f.state === 'win') return set.castArt;
  return set.idleArt;
}

function drawHexGrid(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string, alpha = 0.8, rot = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  const hex = (x: number, y: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  };
  hex(0, 0, radius);
  hex(-radius * 1.5 * 0.85, -radius * 0.72, radius * 0.9);
  hex(radius * 1.5 * 0.85, -radius * 0.72, radius * 0.9);
  hex(-radius * 1.5 * 0.85, radius * 0.72, radius * 0.9);
  hex(radius * 1.5 * 0.85, radius * 0.72, radius * 0.9);
  ctx.globalAlpha = alpha * 0.28;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFighterSprite(ctx: CanvasRenderingContext2D, f: FtFighter, art: string, timeSec: number): void {
  const im = getImg(art);
  if (!im.complete || im.naturalWidth <= 0) {
    // 图片尚未加载完成时的剪影兜底（绝不空白）
    ctx.save();
    ctx.fillStyle = FT_CHAR_MAP[f.charId].color;
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y - f.y - 90, 34, 90, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  const charDef = FT_CHAR_MAP[f.charId];
  const baseH = 262 * charDef.scale;
  let drawH = baseH;
  let scaleX = 1, scaleY = 1;
  let rot = 0;
  let ox = 0, oy = 0;

  if (f.state === 'idle' || f.state === 'intro' || f.state === 'win') {
    const bob = Math.sin(timeSec * 4.2 + (f.side === 'p1' ? 0 : 1.4));
    scaleY = 1 + bob * 0.012;
    scaleX = 1 - bob * 0.008;
  } else if (f.state === 'walk') {
    const bob = Math.sin(timeSec * 13);
    oy = -Math.abs(bob) * 5;
    rot = f.facing * 0.035;
  } else if (f.state === 'crouch') {
    scaleY = 0.76; scaleX = 1.08;
  } else if (f.state === 'block' || f.state === 'blockstun') {
    scaleX = 0.96; scaleY = 0.96;
    ox = -f.facing * 8;
  } else if (f.state === 'dash') {
    rot = f.facing * 0.16;
    scaleX = 1.08; scaleY = 0.94;
  } else if (f.state === 'hitstun') {
    rot = -f.facing * 0.24;
    ox = -f.facing * 8;
  } else if (f.state === 'launched') {
    const spin = Math.max(-1.1, Math.min(0.4, f.vy / -900));
    rot = -f.facing * (0.55 + Math.abs(spin) * 0.4);
  } else if (f.state === 'knockdown') {
    rot = -f.facing * 1.5;
    drawH = baseH * 0.92;
    oy = -22;
  } else if (f.state === 'attack' && f.atk) {
    const sk = f.atk.skill;
    const frame = f.atk.frame;
    if (frame < sk.startup) {
      const p = frame / Math.max(1, sk.startup);
      ox = -f.facing * 12 * p;
      scaleX = 1 - 0.06 * p; scaleY = 1 + 0.04 * p;
    } else if (frame < sk.startup + sk.active) {
      ox = f.facing * 14;
      scaleX = 1.1; scaleY = 0.97;
      if (sk.heightType === 'low') { scaleY = 0.82; scaleX = 1.12; }
      if (sk.slot === 'throw') { rot = f.facing * 0.14; ox = f.facing * 22; }
    } else {
      ox = f.facing * 4;
    }
  }

  const drawW = drawH * (im.naturalWidth / im.naturalHeight);
  const feetY = GROUND_Y - f.y + 4 + oy;

  // 地面投影（随跳跃高度变淡变小）
  ctx.save();
  const shadowScale = Math.max(0.35, 1 - f.y / 460);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 5, 56 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x + ox, feetY);
  ctx.scale(f.facing * scaleX, scaleY);
  ctx.rotate(rot);

  // 满能量金色气场 / 50 能量微光
  if (f.meter >= 50 && f.hp > 0) {
    ctx.save();
    ctx.globalAlpha = f.meter >= 100 ? 0.42 : 0.18;
    const g = ctx.createRadialGradient(0, -drawH * 0.42, 10, 0, -drawH * 0.42, drawW * 0.62);
    g.addColorStop(0, f.meter >= 100 ? '#fde047' : charDef.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -drawH * 0.42, drawW * 0.62, drawH * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.drawImage(im, -drawW * 0.5, -drawH, drawW, drawH);
  ctx.restore();

  // 受击白闪覆盖（hitstun 前 4 帧或 hitstop 命中时）
  const flashActive = (f.state === 'hitstun' && f.stateFrame < 6) || (f.state === 'launched' && f.stateFrame < 8);
  if (flashActive && tintCtx) {
    const pad = 8;
    const cw = Math.ceil(drawW + pad * 2), ch = Math.ceil(drawH + pad * 2);
    if (tintCanvas.width < cw || tintCanvas.height < ch) {
      tintCanvas.width = Math.max(tintCanvas.width, cw + 100);
      tintCanvas.height = Math.max(tintCanvas.height, ch + 100);
    }
    tintCtx.clearRect(0, 0, cw, ch);
    tintCtx.globalCompositeOperation = 'source-over';
    tintCtx.drawImage(im, pad, pad, drawW, drawH);
    tintCtx.globalCompositeOperation = 'source-in';
    tintCtx.fillStyle = '#ffffff';
    tintCtx.fillRect(0, 0, cw, ch);
    tintCtx.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(f.x + ox, feetY);
    ctx.scale(f.facing * scaleX, scaleY);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.62;
    ctx.drawImage(tintCanvas, 0, 0, cw, ch, -drawW * 0.5 - pad, -drawH - pad, cw, ch);
    ctx.restore();
  }

  // 防御护盾与反击护盾（六边形法阵）
  if (f.state === 'block' || f.state === 'blockstun' || f.counterTimer > 0) {
    const sx = f.x + f.facing * 38, sy = GROUND_Y - f.y - 108;
    const isCounter = f.counterTimer > 0;
    drawHexGrid(ctx, sx, sy, isCounter ? 50 : 42, isCounter ? '#5eead4' : charDef.color, 0.9, timeSec * 0.5 * f.facing);
  }

  // 反击架势光圈文字提示（玩家可读性）
  if (f.counterTimer > 0) {
    ctx.save();
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#5eead4';
    ctx.textAlign = 'center';
    ctx.fillText('蜂巢屏障 · 自动反击中', f.x, feetY - drawH - 10);
    ctx.restore();
  }

  // 角色脚底玩家编号小牌（P1 蓝 / P2 红，本地对战时方便区分）
  ctx.save();
  ctx.fillStyle = f.side === 'p1' ? 'rgba(56,189,248,0.92)' : 'rgba(244,63,94,0.92)';
  ctx.beginPath();
  ctx.roundRect(f.x - 14, GROUND_Y + 14, 28, 16, 4);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.side === 'p1' ? '1P' : '2P', f.x, GROUND_Y + 26);
  ctx.restore();
}

function drawProjectiles(ctx: CanvasRenderingContext2D, s: FtMatchState, timeSec: number): void {
  for (const p of s.projectiles) {
    const sy = GROUND_Y - p.y;
    ctx.save();
    if (p.kind === 'beam') {
      const len = p.w;
      const left = p.facing > 0 ? p.x - len / 2 : p.x - len / 2;
      const h = p.h;
      const pulse = 0.85 + 0.15 * Math.sin(timeSec * 50);
      // 外层辉光
      const g = ctx.createLinearGradient(0, sy - h, 0, sy + h);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.35, p.color);
      g.addColorStop(0.5, '#ffffff');
      g.addColorStop(0.65, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.92 * pulse;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(left + len / 2, sy, len / 2, h * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.9;
      ctx.fillRect(left, sy - h * 0.2, len, h * 0.4);
      // 炮口星环
      const muzzleX = p.facing > 0 ? left : left + len;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(muzzleX, sy, h * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      drawHexGrid(ctx, muzzleX, sy, h * 0.5, p.color, 0.75, timeSec * 2);
    } else if (p.kind === 'trap') {
      const gy = GROUND_Y + 3;
      const fade = Math.min(1, p.life / 40);
      ctx.globalAlpha = fade;
      ctx.translate(p.x, gy);
      ctx.scale(1, 0.32);
      const grd = ctx.createRadialGradient(0, 0, 4, 0, 0, p.w * 0.55);
      grd.addColorStop(0, p.color + 'aa');
      grd.addColorStop(0.7, p.color + '44');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(0, 0, p.w * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.rotate(timeSec * 1.8);
      ctx.strokeRect(-p.r * 0.9, -p.r * 0.9, p.r * 1.8, p.r * 1.8);
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 5; i++) {
        const a = (Math.PI * 2 / 5) * i;
        ctx.fillStyle = '#fdf4ff';
        ctx.beginPath(); ctx.arc(Math.cos(a) * p.r * 0.7, Math.sin(a) * p.r * 0.7, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (p.kind === 'wolf') {
      // 月之油黑狼矢量剪影
      const gy = GROUND_Y;
      ctx.translate(p.x, gy);
      ctx.scale(p.facing, 1);
      const run = Math.sin(timeSec * 28);
      // 紫色焰尾拖影
      const tg = ctx.createLinearGradient(-110, -40, 0, -40);
      tg.addColorStop(0, 'rgba(168,85,247,0)');
      tg.addColorStop(1, 'rgba(168,85,247,0.7)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(-115, -34); ctx.lineTo(-30, -74); ctx.lineTo(10, -34); ctx.lineTo(-30, -8); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1a1026';
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-42, -34);
      ctx.lineTo(-22, -68); // 背脊焰鬃
      ctx.lineTo(-4, -62);
      ctx.lineTo(22, -78); // 头耳
      ctx.lineTo(34, -72);
      ctx.lineTo(48, -58); // 吻部
      ctx.lineTo(32, -46);
      ctx.lineTo(24, -30);
      ctx.lineTo(38 + run * 10, -2);
      ctx.lineTo(24 + run * 10, -2);
      ctx.lineTo(10, -28);
      ctx.lineTo(-14, -28);
      ctx.lineTo(-32 + run * 12, -2);
      ctx.lineTo(-46 + run * 12, -2);
      ctx.lineTo(-34, -36);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 发光金瞳
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(30, -64, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'storm') {
      // 伊蕾娜星屑风暴：巨型旋转风柱与星屑符文
      ctx.translate(p.x, GROUND_Y);
      const h = p.h;
      const w = p.w;
      const g = ctx.createLinearGradient(0, -h, 0, 0);
      g.addColorStop(0, 'rgba(56,189,248,0.05)');
      g.addColorStop(0.5, 'rgba(52,211,153,0.45)');
      g.addColorStop(1, 'rgba(56,189,248,0.65)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, 0);
      ctx.bezierCurveTo(-w * 0.9, -h * 0.35, -w * 0.4, -h * 0.65, -w * 0.8, -h);
      ctx.lineTo(w * 0.8, -h);
      ctx.bezierCurveTo(w * 0.4, -h * 0.65, w * 0.9, -h * 0.35, w * 0.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3;
      for (let k = 0; k < 6; k++) {
        const yy = -((timeSec * 260 + k * 60) % h);
        const ww = w * (0.25 + 0.45 * (1 + yy / h));
        ctx.beginPath();
        ctx.ellipse(0, yy, ww * 0.6, 12, Math.sin(timeSec * 6 + k) * 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 22px serif';
      for (let k = 0; k < 6; k++) {
        const yy = -((timeSec * 300 + k * 63) % h);
        ctx.fillText('✦', Math.sin(timeSec * 5 + k * 1.3) * w * 0.45, yy);
      }
    } else if (p.kind === 'rain') {
      // 月落星雨：金色/淡紫流星拖尾
      ctx.translate(p.x, sy);
      const grad = ctx.createLinearGradient(0, -160, 0, 10);
      grad.addColorStop(0, 'rgba(233,213,255,0)');
      grad.addColorStop(1, p.color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.r * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, -150); ctx.lineTo(0, 0); ctx.stroke();
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r * 1.2);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.45, p.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // 普通魔弹 orb：发光球体 + 彗星尾 + 符文环
      ctx.translate(p.x, sy);
      // 拖尾
      for (let t = 1; t <= 4; t++) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.28 * (5 - t) / 4;
        ctx.beginPath();
        ctx.ellipse(-p.facing * t * p.r * 0.85, 0, p.r * (1.1 - t * 0.18), p.r * 0.7 * (1.1 - t * 0.18), 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, p.r * 1.65);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, p.r * 1.65, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.save();
      ctx.rotate(timeSec * 8);
      ctx.strokeRect(-p.r * 0.85, -p.r * 0.85, p.r * 1.7, p.r * 1.7);
      ctx.restore();
    }
    ctx.restore();
  }
}

function drawFx(ctx: CanvasRenderingContext2D, s: FtMatchState): void {
  for (const fx of s.fx) {
    const p = 1 - fx.life / fx.maxLife;
    const sy = GROUND_Y - fx.y;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    if (fx.kind === 'ring' || fx.kind === 'justGuard' || fx.kind === 'clash') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = fx.kind === 'justGuard' ? 8 : 4;
      ctx.beginPath();
      ctx.arc(fx.x, sy, Math.max(4, fx.size * (0.3 + p * 0.9)), 0, Math.PI * 2);
      ctx.stroke();
      if (fx.kind === 'justGuard') {
        drawHexGrid(ctx, fx.x, sy, fx.size * 0.45, fx.color, 0.8 * (1 - p), p * 1.5);
      }
    } else if (fx.kind === 'dust') {
      ctx.fillStyle = fx.color;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.ellipse(fx.x + k * fx.size * p, GROUND_Y - 4 - (2 - Math.abs(k)) * p * 14, fx.size * 0.35 * (1 - p * 0.5), 7 * (1 - p), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (fx.kind === 'block') {
      drawHexGrid(ctx, fx.x, sy, fx.size * 0.55, fx.color, 0.95, p * 0.5);
    } else if (fx.kind === 'slash') {
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 9 * (1 - p);
      ctx.beginPath();
      ctx.arc(fx.x, sy, fx.size * (0.5 + p * 0.6), -0.9, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (fx.text) {
      ctx.font = `900 ${fx.size}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(fx.text, fx.x, sy - p * 55);
      ctx.fillStyle = fx.color;
      ctx.fillText(fx.text, fx.x, sy - p * 55);
    } else {
      // hit / spark 星形爆点
      ctx.fillStyle = fx.color;
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.5;
      const spikes = 8;
      ctx.beginPath();
      const rr = fx.size * (1 - p * 0.65);
      for (let i = 0; i < spikes * 2; i++) {
        const a = (Math.PI / spikes) * i + p * 0.8;
        const r = i % 2 === 0 ? rr : rr * 0.36;
        const px = fx.x + Math.cos(a) * r, py = sy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawAmbience(ctx: CanvasRenderingContext2D, stageId: string, timeSec: number): void {
  ctx.save();
  // 舞台专属环境粒子（星屑/雪花/月光微粒）
  const color = stageId === 'schoolnight' ? 'rgba(244,114,182,0.4)' : stageId === 'snowruins' ? 'rgba(255,255,255,0.7)' : 'rgba(125,211,252,0.55)';
  ctx.fillStyle = color;
  for (let i = 0; i < 28; i++) {
    const seedX = (i * 173) % STAGE_W;
    const seedY = (i * 97) % 620;
    const x = (seedX + timeSec * (12 + (i % 5) * 4) * (i % 2 ? 1 : -1) + STAGE_W) % STAGE_W;
    const y = (seedY + timeSec * (stageId === 'snowruins' ? 32 : -10) + 620) % 620;
    const r = 1.4 + (i % 3) * 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderFt(ctx: CanvasRenderingContext2D, s: FtMatchState, canvasW: number, canvasH: number, timeSec: number): void {
  const scaleX = canvasW / STAGE_W;
  const scaleY = canvasH / STAGE_H;
  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

  const stage = FT_STAGES.find((st) => st.id === s.stageId) || FT_STAGES[0];
  // 背景图缓存
  const bgImg = getImg(stage.bg);

  // 镜头震动与轻微动态推近
  const shakeX = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 2 : 0;
  const shakeY = s.shake > 0 ? (Math.random() - 0.5) * s.shake * 1.4 : 0;
  const zoom = s.phase === 'roundEnd' ? 1.05 : s.cutin ? 1.03 : 1.0;
  ctx.translate(STAGE_W / 2 + shakeX, STAGE_H / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-STAGE_W / 2, -STAGE_H / 2);

  // 绘制舞台背景
  if (bgImg.complete && bgImg.naturalWidth > 0) {
    const ir = bgImg.naturalWidth / bgImg.naturalHeight;
    const cr = STAGE_W / STAGE_H;
    let dw = STAGE_W, dh = STAGE_H, dx = 0, dy = 0;
    if (ir > cr) { dh = STAGE_H; dw = dh * ir; dx = -(dw - STAGE_W) / 2; }
    else { dw = STAGE_W; dh = dw / ir; dy = -(dh - STAGE_H) / 2; }
    ctx.drawImage(bgImg, dx, dy, dw, dh);
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    g.addColorStop(0, '#0b1026'); g.addColorStop(1, stage.floorColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  }

  // 地面统一压暗反光层（保证角色脚站得稳且任何背景都融合作战地平线）
  const fg = ctx.createLinearGradient(0, GROUND_Y - 18, 0, STAGE_H);
  fg.addColorStop(0, 'rgba(4,8,20,0)');
  fg.addColorStop(0.14, stage.floorColor + 'aa');
  fg.addColorStop(1, stage.floorColor + 'ee');
  ctx.fillStyle = fg;
  ctx.fillRect(-40, GROUND_Y - 18, STAGE_W + 80, STAGE_H - GROUND_Y + 60);
  ctx.strokeStyle = stage.floorLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-40, GROUND_Y + 4); ctx.lineTo(STAGE_W + 40, GROUND_Y + 4);
  ctx.stroke();
  // 地面透视格线
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 14; i++) {
    const x = i * 100;
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 4); ctx.lineTo(x - 45, STAGE_H + 20); ctx.stroke();
  }

  drawAmbience(ctx, stage.id, timeSec);

  // 角色残影更新（高速突进/升龙时留下彩色残影）
  const doAfterimages = s.tick !== lastTickSeen;
  if (doAfterimages) {
    lastTickSeen = s.tick;
    for (const f of [s.p1, s.p2]) {
      const fast = f.state === 'dash' || (f.state === 'attack' && f.atk && f.atk.skill.moveForward && f.atk.frame >= 4 && f.atk.frame <= 22) || (f.state === 'attack' && f.atk && f.atk.skill.jumpSelfVy && f.atk.frame < 20);
      if (fast && s.tick % 3 === 0) {
        afterImages.push({ x: f.x, y: f.y, facing: f.facing, art: spriteFor(f), life: 10, color: FT_CHAR_MAP[f.charId].color, drawH: 262 * FT_CHAR_MAP[f.charId].scale });
      }
    }
    for (let i = afterImages.length - 1; i >= 0; i--) {
      afterImages[i].life -= 1;
      if (afterImages[i].life <= 0) afterImages.splice(i, 1);
    }
  }

  // 画残影
  for (const ai of afterImages) {
    const im = getImg(ai.art);
    if (!im.complete || im.naturalWidth <= 0) continue;
    const w = ai.drawH * (im.naturalWidth / im.naturalHeight);
    ctx.save();
    ctx.globalAlpha = (ai.life / 10) * 0.34;
    ctx.translate(ai.x, GROUND_Y - ai.y + 4);
    ctx.scale(ai.facing, 1);
    ctx.drawImage(im, -w / 2, -ai.drawH, w, ai.drawH);
    // 叠一层主色调制营造残影感
    ctx.globalCompositeOperation = 'source-atop';
    ctx.restore();
  }

  // 后排角色先画、前排后画（站得近重叠时视觉层次）
  const order = s.p1.x <= s.p2.x ? [s.p1, s.p2] : [s.p2, s.p1];
  for (const f of order) drawFighterSprite(ctx, f, spriteFor(f), timeSec);

  drawProjectiles(ctx, s, timeSec);
  drawFx(ctx, s);

  // 攻击轨迹刀光弧线（当角色处于近战 active 帧时画锐利月牙刀光）
  for (const f of [s.p1, s.p2]) {
    if (f.state === 'attack' && f.atk) {
      const sk = f.atk.skill;
      if (!sk.projectile && f.atk.frame >= sk.startup && f.atk.frame < sk.startup + sk.active + 3 && sk.heightType !== 'throw') {
        ctx.save();
        const cx = f.x + f.facing * (sk.range * 0.55);
        const cy = GROUND_Y - f.y - (sk.boxYOffset ?? 65) - (sk.boxH ?? 95) * 0.4;
        ctx.translate(cx, cy);
        ctx.scale(f.facing, 1);
        ctx.globalAlpha = 0.88;
        ctx.strokeStyle = sk.color;
        ctx.lineWidth = sk.damage >= 85 ? 13 : 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, sk.range * 0.52, -0.85, 0.85);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  ctx.restore();

  // 屏幕闪光覆盖
  if (s.flash) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = Math.max(0, s.flash.alpha * (1 - (s.tick - (s.flash.untilTick - 18)) / 22));
    ctx.fillStyle = s.flash.color;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.restore();
  }
}
