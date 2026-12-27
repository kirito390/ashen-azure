// 墨火无间 · 水墨 Canvas 2D 战斗渲染器
// 宣纸肌理 + 泼墨刀光 + 立绘动态骨骼位移/倾斜/残影 + 「危」朱红印章与「白锋」剑芒提示

import { ARENA_W, GROUND_Y, type InkFight, type InkFx } from './inkEngine';
import { assetUrl } from '@/game/config';

export const IR_W = ARENA_W; // 1280
export const IR_H = 720;

export interface InkParticle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string;
  shape: 'ink' | 'spark' | 'petal' | 'drop';
}

export interface FloatText {
  x: number; y: number; vy: number;
  text: string; color: string; size: number; life: number; maxLife: number;
  font: string;
}

export interface InkRenderState {
  images: Map<string, HTMLImageElement>;
  particles: InkParticle[];
  texts: FloatText[];
  arcs: { x: number; y: number; dir: number; color: string; life: number; max: number; r: number; wide: boolean; red?: boolean }[];
  shake: number;
  hurtFlash: number;
  parryFlash: number;
  trail: { x: number; py: number; facing: number; life: number }[];
  trailTimer: number;
  ambientT: number;
  lastPlayerAttackFx: number;
}

export function createInkRenderState(): InkRenderState {
  const st: InkRenderState = {
    images: new Map(),
    particles: [],
    texts: [],
    arcs: [],
    shake: 0,
    hurtFlash: 0,
    parryFlash: 0,
    trail: [],
    trailTimer: 0,
    ambientT: 0,
    lastPlayerAttackFx: -99,
  };
  return st;
}

export function preloadInkImages(st: InkRenderState, srcs: string[]): void {
  for (const s of srcs) {
    if (st.images.has(s)) continue;
    const im = new Image();
    im.src = assetUrl(s);
    st.images.set(s, im);
  }
}

function getImg(st: InkRenderState, src: string): HTMLImageElement | undefined {
  if (!st.images.has(src)) preloadInkImages(st, [src]);
  return st.images.get(src);
}

function inkParticles(st: InkRenderState, x: number, y: number, color: string, count: number, power = 1, shape: InkParticle['shape'] = 'ink'): void {
  for (let i = 0; i < count; i++) {
    if (st.particles.length > 420) break;
    const a = Math.random() * Math.PI * 2;
    const sp = (50 + Math.random() * 280) * power;
    st.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 110 * power,
      life: 0, maxLife: 0.3 + Math.random() * 0.45, size: 2.5 + Math.random() * (shape === 'ink' ? 9 : 4), color, shape,
    });
  }
}

function floatText(st: InkRenderState, x: number, y: number, text: string, color: string, size = 26, calligraphy = false): void {
  st.texts.push({
    x, y, vy: -85, text, color, size, life: 0, maxLife: 0.95,
    font: calligraphy ? '"STKaiti", "KaiTi", "Noto Serif SC", serif' : '"Noto Sans SC", sans-serif',
  });
}

export function applyInkFx(st: InkRenderState, fxs: InkFx[], run: InkFight): void {
  for (const e of fxs) {
    switch (e.type) {
      case 'slash': {
        st.arcs.push({ x: e.x + e.dir * 45, y: GROUND_Y - e.y, dir: e.dir, color: e.color || '#1f2937', life: 0, max: 0.18, r: e.step === 4 ? 135 : 100, wide: e.step === 4 });
        inkParticles(st, e.x, GROUND_Y - 85, 'rgba(30,30,30,0.75)', 5, 0.7, 'ink');
        break;
      }
      case 'heavy':
        st.arcs.push({ x: e.x + e.dir * 55, y: GROUND_Y - e.y, dir: e.dir, color: '#d97706', life: 0, max: 0.26, r: 145, wide: true });
        st.shake = Math.max(st.shake, 6);
        break;
      case 'bossHit':
        inkParticles(st, e.x, GROUND_Y - 110, '#1f2937', 10, 1.0, 'ink');
        inkParticles(st, e.x, GROUND_Y - 110, '#c83e36', 5, 0.9, 'drop');
        if (e.value !== undefined) floatText(st, e.x, GROUND_Y - 185, String(e.value), e.color || '#991b1b', 27);
        break;
      case 'parry':
        st.parryFlash = 0.22;
        st.shake = Math.max(st.shake, 8);
        inkParticles(st, e.x, GROUND_Y - 120, '#fbbf24', 26, 1.5, 'spark');
        inkParticles(st, e.x, GROUND_Y - 120, '#fffbeb', 12, 1.8, 'spark');
        floatText(st, e.x, GROUND_Y - 210, e.text || '弹反！', '#f59e0b', 38, true);
        break;
      case 'reflect':
        st.parryFlash = 0.16;
        inkParticles(st, e.x, GROUND_Y - 110, '#fbbf24', 18, 1.4, 'spark');
        floatText(st, e.x, GROUND_Y - 200, e.text || '反弹！', '#d97706', 30, true);
        break;
      case 'hurt':
        st.hurtFlash = 0.4;
        st.shake = Math.max(st.shake, 11);
        inkParticles(st, e.x, GROUND_Y - 100, '#dc2626', 16, 1.3, 'drop');
        if (e.text) floatText(st, e.x, GROUND_Y - 175, e.text, '#dc2626', 28);
        break;
      case 'redFail':
        st.hurtFlash = 0.55;
        st.shake = Math.max(st.shake, 15);
        inkParticles(st, e.x, GROUND_Y - 100, '#dc2626', 26, 1.7, 'ink');
        floatText(st, e.x, GROUND_Y - 190, e.text || '红光！', '#dc2626', 28, true);
        break;
      case 'dash':
        inkParticles(st, e.x, GROUND_Y - 55, 'rgba(40,40,45,0.7)', 12, 0.9, 'ink');
        break;
      case 'jump':
        inkParticles(st, e.x, GROUND_Y - 8, 'rgba(80,80,80,0.5)', 8, 0.7, 'ink');
        break;
      case 'ult':
        st.shake = Math.max(st.shake, 14);
        inkParticles(st, e.x, GROUND_Y - 100, e.color || '#c83e36', 42, 2.2, 'ink');
        inkParticles(st, e.x, GROUND_Y - 100, '#fbbf24', 28, 2.4, 'spark');
        break;
      case 'support':
        st.shake = Math.max(st.shake, 12);
        break;
      case 'supportBurst': {
        st.shake = Math.max(st.shake, 20);
        st.parryFlash = 0.32;
        st.arcs.push({ x: e.x, y: GROUND_Y - 115, dir: 1, color: '#67e8f9', life: 0, max: 0.42, r: 210, wide: true });
        st.arcs.push({ x: e.x, y: GROUND_Y - 115, dir: -1, color: '#38bdf8', life: 0, max: 0.38, r: 175, wide: true });
        inkParticles(st, e.x, GROUND_Y - 120, '#22d3ee', 45, 2.6, 'spark');
        inkParticles(st, e.x, GROUND_Y - 120, '#818cf8', 32, 2.4, 'spark');
        inkParticles(st, e.x, GROUND_Y - 120, '#fde047', 24, 2.8, 'spark');
        inkParticles(st, e.x, GROUND_Y - 120, 'rgba(30,30,36,0.7)', 22, 1.6, 'ink');
        if (e.text) floatText(st, e.x, GROUND_Y - 235, e.text, '#0891b2', 38, true);
        break;
      }
      case 'execute':
        st.shake = Math.max(st.shake, 18);
        inkParticles(st, e.x, GROUND_Y - 100, '#c83e36', 60, 2.6, 'drop');
        inkParticles(st, e.x, GROUND_Y - 100, '#18181b', 40, 2.2, 'ink');
        break;
      case 'postureBreak':
        st.shake = Math.max(st.shake, 12);
        inkParticles(st, e.x, GROUND_Y - 120, '#fbbf24', 34, 1.7, 'spark');
        floatText(st, e.x, GROUND_Y - 235, '架势崩解 · 破！', '#f59e0b', 38, true);
        break;
      case 'seeThrough':
        inkParticles(st, e.x, GROUND_Y - 110, '#0d9488', 24, 1.4, 'spark');
        floatText(st, e.x, GROUND_Y - 215, '看破危招！', '#0d9488', 36, true);
        break;
      case 'charmSave':
        inkParticles(st, e.x, GROUND_Y - 110, '#fde047', 40, 1.8, 'spark');
        floatText(st, e.x, GROUND_Y - 220, '护命金符！', '#d97706', 36, true);
        break;
      case 'erupt':
        st.shake = Math.max(st.shake, 5);
        inkParticles(st, e.x, GROUND_Y - 20, '#dc2626', 22, 1.5, 'drop');
        inkParticles(st, e.x, GROUND_Y - 20, '#1f2937', 16, 1.3, 'ink');
        break;
      case 'phase':
        st.shake = Math.max(st.shake, 14);
        inkParticles(st, e.x, GROUND_Y - 100, e.color || '#c83e36', 45, 2.2, 'ink');
        if (e.text) floatText(st, e.x, GROUND_Y - 240, e.text, e.color || '#c83e36', 26, true);
        break;
      case 'win':
        inkParticles(st, e.x, GROUND_Y - 110, '#fbbf24', 50, 2.0, 'petal');
        floatText(st, e.x, GROUND_Y - 230, e.text || '胜！', '#b45309', 46, true);
        break;
      case 'lose':
        inkParticles(st, e.x, GROUND_Y - 110, '#18181b', 40, 1.6, 'ink');
        break;
    }
    void run;
  }
}

function drawCharacterSprite(
  ctx: CanvasRenderingContext2D, st: InkRenderState, src: string,
  x: number, groundY: number, h: number, facing: number,
  rot: number, scaleX: number, scaleY: number,
  flashColor: string | null, flashAlpha: number, alpha = 1,
): void {
  const img = getImg(st, src);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, groundY);
  ctx.scale(facing, 1);
  ctx.rotate(rot * facing); // 在角色局部坐标旋转（前倾/后仰与朝向一致）
  ctx.scale(scaleX, scaleY);
  if (img && img.complete && img.naturalWidth > 0) {
    const ratio = img.naturalWidth / img.naturalHeight;
    const w = h * ratio;
    ctx.drawImage(img, -w / 2, -h, w, h);
    if (flashColor && flashAlpha > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      // 轻量闪光：半透明圆角覆盖在立绘区域
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha * alpha;
      ctx.fillRect(-w / 2, -h, w, h);
    }
  } else {
    // 未加载完成时水墨剪影兜底
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.roundRect(-28, -h * 0.82, 56, h * 0.82, 20);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -h * 0.88, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBladeArc(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, r: number, color: string, progress: number, wide: boolean, red = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(-0.75 + progress * 1.5);
  const alpha = Math.max(0, 1 - progress);
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, -r, r, r * 0.6);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.45, red ? 'rgba(220,38,38,0.85)' : color);
  grad.addColorStop(1, red ? '#fde047' : '#ffffff');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, r, -Math.PI * 0.42, Math.PI * (wide ? 0.36 : 0.26), false);
  ctx.arc(0, 0, r * (wide ? 0.58 : 0.72), Math.PI * (wide ? 0.36 : 0.26), -Math.PI * 0.42, true);
  ctx.closePath();
  ctx.fill();
  // 干笔飞白外缘墨粒
  ctx.strokeStyle = red ? 'rgba(185,28,28,0.55)' : 'rgba(24,24,27,0.35)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
}

export function renderInkFight(ctx: CanvasRenderingContext2D, run: InkFight, st: InkRenderState, dtSec: number, nowMs: number): void {
  st.ambientT += dtSec;
  const b = run.boss;
  const t = st.ambientT;

  ctx.save();
  if (st.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * st.shake * 2, (Math.random() - 0.5) * st.shake * 2);
    st.shake *= Math.pow(0.008, dtSec);
  } else st.shake = 0;

  // 1. 战场背景（带轻微缩放）
  const bgImg = getImg(st, b.def.bg);
  ctx.fillStyle = '#e9e3d5';
  ctx.fillRect(-40, -40, IR_W + 80, IR_H + 80);
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const iw = bgImg.naturalWidth, ih = bgImg.naturalHeight;
    const targetRatio = IR_W / IR_H;
    let sw = iw, sh = ih, sx = 0, sy = 0;
    if (iw / ih > targetRatio) { sw = ih * targetRatio; sx = (iw - sw) / 2; }
    else { sh = iw / targetRatio; sy = (ih - sh) / 2; }
    ctx.globalAlpha = run.status === 'lost' ? 0.55 : 0.95;
    ctx.drawImage(bgImg, sx, sy, sw, sh, -16, -12, IR_W + 32, IR_H + 24);
    ctx.globalAlpha = 1;
  }

  // 宣纸柔光与底部水墨地面晕染（增强立绘可读性）
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y - 90, 0, IR_H);
  floorGrad.addColorStop(0, 'rgba(235, 229, 214, 0)');
  floorGrad.addColorStop(0.45, 'rgba(236, 230, 216, 0.72)');
  floorGrad.addColorStop(1, 'rgba(224, 216, 198, 0.94)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y - 90, IR_W, IR_H - GROUND_Y + 90);

  // 地面水波纹与墨痕
  ctx.strokeStyle = 'rgba(30, 30, 34, 0.24)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, GROUND_Y + 4);
  ctx.bezierCurveTo(400, GROUND_Y - 4, 880, GROUND_Y + 8, 1240, GROUND_Y + 2);
  ctx.stroke();

  // 飘动墨雾带
  for (let i = 0; i < 4; i++) {
    const mx = ((t * (18 + i * 7) + i * 360) % (IR_W + 400)) - 200;
    const my = GROUND_Y - 140 - i * 55;
    const g = ctx.createRadialGradient(mx, my, 10, mx, my, 220);
    g.addColorStop(0, 'rgba(255, 253, 246, 0.22)');
    g.addColorStop(1, 'rgba(255, 253, 246, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(mx - 220, my - 90, 440, 180);
  }

  // 2. 地面预警圈（红光危 AoE）
  for (const h of run.hazards) {
    ctx.save();
    const cy = GROUND_Y + 4;
    if (h.warnLeft > 0) {
      const p = 1 - h.warnLeft / h.warnTotal;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.15)';
      ctx.beginPath(); ctx.ellipse(h.x, cy, h.r, h.r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.ellipse(h.x, cy, h.r, h.r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      // 收缩内圈指示爆炸时机
      ctx.strokeStyle = 'rgba(220,38,38,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(h.x, cy, h.r * (1 - p * 0.85), h.r * 0.32 * (1 - p * 0.85), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.font = '900 22px "STKaiti", "KaiTi", serif';
      ctx.textAlign = 'center';
      ctx.fillText('危', h.x, cy - 8);
    } else {
      const k = Math.max(0, h.activeLeft / 0.38);
      const grad = ctx.createLinearGradient(h.x, cy - 320 * k, h.x, cy);
      grad.addColorStop(0, 'rgba(220,38,38,0)');
      grad.addColorStop(0.5, 'rgba(220,38,38,0.72)');
      grad.addColorStop(1, 'rgba(24,24,27,0.92)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(h.x - h.r, cy);
      for (let x = -h.r; x <= h.r; x += 18) {
        const hh = (0.4 + Math.abs(Math.sin(x * 0.13 + t * 20)) * 0.6) * 310 * k;
        ctx.lineTo(h.x + x, cy - hh);
      }
      ctx.lineTo(h.x + h.r, cy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Boss 地面架势条与影子
  ctx.save();
  const bShadowScale = Math.max(0.4, 1 - 0.3);
  ctx.fillStyle = 'rgba(20, 20, 25, 0.32)';
  ctx.beginPath(); ctx.ellipse(b.x, GROUND_Y + 4, 74 * bShadowScale, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Boss 攻击预警地面范围提示（前摇阶段）
  if (b.state === 'windup' && b.move && b.move.kind !== 'aoeRain' && b.move.kind !== 'proj') {
    const m = b.move;
    ctx.save();
    ctx.fillStyle = m.red ? `rgba(220,38,38,${0.14 + 0.1 * Math.sin(t * 25)})` : `rgba(255,255,255,${0.12 + 0.06 * Math.sin(t * 18)})`;
    if (m.kind === 'roar' || m.kind === 'spin') {
      ctx.beginPath(); ctx.ellipse(b.x, GROUND_Y + 2, m.reach, m.reach * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = m.red ? '#dc2626' : 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2; ctx.stroke();
    } else {
      const sx = b.facing > 0 ? b.x : b.x - m.reach;
      ctx.fillRect(sx, GROUND_Y - 8, m.reach, 14);
    }
    ctx.restore();
  }

  // 4. 角色残影（瞬步时留下水墨残像）
  st.trailTimer += dtSec;
  if (run.pAct === 'dash' && st.trailTimer > 0.025) {
    st.trailTimer = 0;
    st.trail.push({ x: run.px, py: run.py, facing: run.facing, life: 0.28 });
  }
  for (let i = st.trail.length - 1; i >= 0; i--) {
    const tr = st.trail[i];
    tr.life -= dtSec;
    if (tr.life <= 0) { st.trail.splice(i, 1); continue; }
    drawCharacterSprite(ctx, st, run.hero.portrait, tr.x, GROUND_Y - tr.py, 205, tr.facing, 0, 1.04, 1, null, 0, tr.life * 0.9);
  }

  // 5. Boss 立绘
  let bRot = 0, bSx = 1, bSy = 1, bDy = 0, bAlpha = 1, bFlash: string | null = null, bFlashA = 0;
  if (b.state === 'idle') {
    bDy = Math.sin(t * 3.2) * 3;
    bRot = Math.sin(t * 1.6) * 0.02;
  } else if (b.state === 'windup' && b.move) {
    const charge = 1 - Math.max(0, b.stateT / b.windupTotal);
    bRot = -0.13 * charge;
    bSx = 1 - charge * 0.06; bSy = 1 + charge * 0.03;
    if (b.move.red) {
      bFlash = '#dc2626'; bFlashA = 0.18 + 0.14 * Math.sin(t * 30) * charge;
    }
  } else if (b.state === 'strike') {
    bRot = 0.2; bSx = 1.09; bSy = 0.96;
    bDy = Math.sin(t * 40) * 4;
  } else if (b.state === 'recover') {
    bRot = 0.07; bDy = 4;
  } else if (b.state === 'stagger') {
    bRot = -0.2; bDy = Math.sin(t * 35) * 5;
  } else if (b.state === 'broken') {
    bRot = -0.26; bSy = 0.84; bDy = 26;
  } else if (b.state === 'phase') {
    bSy = 1.08; bSx = 1.06; bRot = -0.1 + Math.sin(t * 45) * 0.04;
    bFlash = b.def.color; bFlashA = 0.2;
  } else if (b.state === 'dying' || b.state === 'dead') {
    bRot = -0.5; bSy = 0.9; bDy = 20;
    bAlpha = b.state === 'dead' ? 0.25 : Math.max(0.15, b.stateT / 1.6);
  }
  if (run.pAct === 'light' && run.hitDone && run.actT - run.hitMoment < 0.08) { bFlash = '#ffffff'; bFlashA = 0.25; }

  const bossH = b.def.width + (b.phase === 2 && b.state !== 'dying' ? 12 : 0);
  drawCharacterSprite(ctx, st, b.def.portrait, b.x, GROUND_Y + bDy, bossH, b.facing, bRot, bSx, bSy, bFlash, bFlashA, bAlpha);

  // Boss 二阶段煞气焰环
  if (b.phase === 2 && b.state !== 'dying' && b.state !== 'dead') {
    ctx.save();
    ctx.strokeStyle = `rgba(200, 62, 54, ${0.25 + 0.15 * Math.sin(t * 8)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(b.x, GROUND_Y + 4, 85 + Math.sin(t * 6) * 8, 18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Boss 头顶「危」印章或「白锋」剑芒提示
  if (b.state === 'windup' && b.move && b.move.kind !== 'proj') {
    const topY = GROUND_Y - bossH - 42;
    if (b.move.red) {
      ctx.save();
      const pulse = 1 + Math.sin(t * 28) * 0.12;
      ctx.translate(b.x, topY);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.roundRect(-34, -36, 68, 68, 12); ctx.fill();
      ctx.strokeStyle = '#fee2e2';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-27, -29, 54, 54, 8); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "STKaiti", "KaiTi", "Noto Serif SC", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('危', 0, 2);
      ctx.restore();
    } else if (b.move.kind !== 'aoeRain') {
      // 白色剑芒星：提示玩家可弹反！越接近出手越亮
      const p = 1 - Math.max(0, b.stateT / b.windupTotal);
      ctx.save();
      ctx.translate(b.x, topY + 10);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.6 + p * 0.4})`;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16 + p * 20;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + Math.PI / 4;
        ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * 8, Math.sin(a + Math.PI / 4) * 8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0e7490';
      ctx.font = '800 13px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('可弹反', 0, 52);
      ctx.restore();
    }
  }

  // Boss 破防金「破」字提示
  if (b.state === 'broken') {
    ctx.save();
    const topY = GROUND_Y - bossH - 30 + Math.sin(t * 6) * 5;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
    ctx.shadowColor = '#f59e0b'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(b.x, topY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#451a03';
    ctx.font = '900 36px "STKaiti", "KaiTi", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('破', b.x, topY + 2);
    ctx.font = '800 16px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#92400e';
    ctx.fillText(`按 R 处决（剩 ${b.stateT.toFixed(1)}s）`, b.x, topY + 52);
    ctx.restore();
  }

  // 6. 玩家影子与立绘
  const pShadowW = Math.max(22, 52 - run.py * 0.1);
  ctx.fillStyle = `rgba(20, 20, 25, ${Math.max(0.1, 0.3 - run.py * 0.0008)})`;
  ctx.beginPath(); ctx.ellipse(run.px, GROUND_Y + 4, pShadowW, 10, 0, 0, Math.PI * 2); ctx.fill();

  let pRot = 0, pSx = 1, pSy = 1, pDy = 0, pFlash: string | null = null, pFlashA = 0;
  if (run.pAct === 'light') {
    const p = run.actT / Math.max(0.05, run.actDur);
    pRot = p < 0.35 ? -0.08 : 0.16;
    pSx = 1 + 0.08 * Math.sin(p * Math.PI);
  } else if (run.pAct === 'heavy') {
    pRot = run.actT < run.hitMoment ? -0.22 : 0.26;
    pSx = 1.06;
  } else if (run.pAct === 'parry') {
    pRot = -0.06; pSy = 0.96;
    // 架剑护光（弹反有效窗口内）
    if (run.parryWindowT > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.6 + Math.sin(t * 40) * 0.3})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(run.px + run.facing * 18, GROUND_Y - 95, 56, run.facing > 0 ? -1.2 : Math.PI - 1.2, run.facing > 0 ? 1.2 : Math.PI + 1.2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (run.pAct === 'dash') {
    pSx = 1.14; pSy = 0.92; pRot = 0.16;
  } else if (run.pAct === 'hurt') {
    pRot = -0.24; pFlash = '#dc2626'; pFlashA = 0.28;
  } else if (run.py > 0) {
    pRot = run.vy > 0 ? -0.14 : 0.1;
  } else {
    pDy = Math.sin(t * 4.5) * 2.5;
  }

  const heroDrawH = 208;
  drawCharacterSprite(ctx, st, run.hero.portrait, run.px, GROUND_Y + pDy, heroDrawH, run.facing, pRot, pSx, pSy, pFlash, pFlashA, 1);

  // 玩家挥砍刀光（攻击动作自带刀光）
  for (const a of st.arcs) a.life;
  // 把引擎 slash 事件产生的 arcs 在这里渲染（统一放在下方 arcs 更新循环里）

  // 7. 飞行道具
  for (const p of run.projectiles) {
    const py = GROUND_Y - p.y;
    ctx.save();
    ctx.translate(p.x, py);
    ctx.rotate(Math.atan2(-p.vy, p.vx));
    if (p.kind === 'wave') {
      // 玩家墨浪剑气
      ctx.fillStyle = p.color || '#38bdf8';
      ctx.shadowColor = p.color || '#38bdf8'; ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(-26, -34); ctx.quadraticCurveTo(34, 0, -26, 34); ctx.quadraticCurveTo(-4, 0, -26, -34);
      ctx.fill();
    } else {
      // 飞剑 / 竹签
      ctx.strokeStyle = p.reflected ? '#fbbf24' : p.color;
      ctx.shadowColor = p.reflected ? '#f59e0b' : p.color;
      ctx.shadowBlur = p.reflected ? 18 : 8;
      ctx.lineWidth = p.reflected ? 6 : 4;
      ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(22, 0); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(16, -7); ctx.lineTo(16, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.reflected ? '#fde047' : '#c83e36';
      ctx.fillRect(-32, -8, 4, 16);
    }
    ctx.restore();
    // 拖尾墨点
    if (Math.random() < 0.5) {
      inkParticles(st, p.x, py, p.reflected ? '#fbbf24' : 'rgba(40,40,48,0.4)', 1, 0.2, p.reflected ? 'spark' : 'ink');
    }
  }

  // 8. 刀光弧渲染与粒子/文字推进
  for (let i = st.arcs.length - 1; i >= 0; i--) {
    const a = st.arcs[i];
    a.life += dtSec;
    if (a.life >= a.max) { st.arcs.splice(i, 1); continue; }
    drawBladeArc(ctx, a.x, a.y, a.dir, a.r, a.color, a.life / a.max, a.wide, a.color === '#dc2626');
  }

  for (let i = st.particles.length - 1; i >= 0; i--) {
    const p = st.particles[i];
    p.life += dtSec;
    if (p.life >= p.maxLife) { st.particles.splice(i, 1); continue; }
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.vy += (p.shape === 'petal' ? 80 : 520) * dtSec;
    const a = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.shape === 'spark') {
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillRect(-p.size * 1.5, -1, p.size * 3, 2);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.shape === 'ink' ? a * 0.8 + 0.2 : 1), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const inCine = run.cinematicT > 0;
  if (inCine) { st.texts.length = 0; }
  for (let i = st.texts.length - 1; i >= 0 && !inCine; i--) {
    const ft = st.texts[i];
    ft.life += dtSec;
    if (ft.life >= ft.maxLife) { st.texts.splice(i, 1); continue; }
    ft.y += ft.vy * dtSec;
    ft.vy *= Math.pow(0.1, dtSec);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
    ctx.font = `900 ${ft.size}px ${ft.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  // 玩家受击红晕 / 弹反金晕
  if (st.hurtFlash > 0.01) {
    const g = ctx.createRadialGradient(IR_W / 2, IR_H / 2, IR_H * 0.25, IR_W / 2, IR_H / 2, IR_W * 0.65);
    g.addColorStop(0, 'rgba(220,38,38,0)');
    g.addColorStop(1, `rgba(220,38,38,${st.hurtFlash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, IR_W, IR_H);
    st.hurtFlash *= Math.pow(0.01, dtSec);
  }
  if (st.parryFlash > 0.01) {
    ctx.fillStyle = `rgba(253, 224, 71, ${st.parryFlash * 0.4})`;
    ctx.fillRect(0, 0, IR_W, IR_H);
    st.parryFlash *= Math.pow(0.005, dtSec);
  }

  // 开场横幅
  if (run.status === 'intro') {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 20, 24, 0.55)';
    ctx.fillRect(0, 0, IR_W, IR_H);
    ctx.fillStyle = 'rgba(244, 238, 224, 0.95)';
    ctx.fillRect(IR_W / 2 - 330, IR_H / 2 - 95, 660, 190);
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 3;
    ctx.strokeRect(IR_W / 2 - 320, IR_H / 2 - 85, 640, 170);
    ctx.fillStyle = '#18181b';
    ctx.textAlign = 'center';
    ctx.font = '900 50px "STKaiti", "KaiTi", "Noto Serif SC", serif';
    ctx.fillText(b.def.title, IR_W / 2, IR_H / 2 - 8);
    ctx.fillStyle = '#9f1239';
    ctx.font = '700 22px "Noto Serif SC", serif';
    ctx.fillText(`「${b.def.epithet}」 · 极道试炼`, IR_W / 2, IR_H / 2 + 42);
    ctx.restore();
  }

  ctx.restore();
}
