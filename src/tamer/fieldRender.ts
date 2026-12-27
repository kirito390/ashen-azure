// 《星灵封印录》野外 Canvas 2D 渲染器（只读 TFieldState）
import { SPECIES_MAP, T_MAPS, TELEM_MAP, T_ITEM_MAP } from './tData';
import type { TFieldState, TWild } from './fieldEngine';
import { FIELD_W, FIELD_H, wildCatchPreview } from './fieldEngine';
import { assetUrl } from '../game/config';

const imgCache = new Map<string, HTMLImageElement>();

export function getCachedImg(relOrFull: string): HTMLImageElement {
  const full = relOrFull.startsWith('/') || relOrFull.startsWith('http') ? relOrFull : assetUrl(relOrFull);
  let im = imgCache.get(full);
  if (!im) {
    im = new Image();
    im.src = full;
    imgCache.set(full, im);
  }
  return im;
}

function drawImgCover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  if (!im.complete || im.naturalWidth === 0) return;
  const ir = im.naturalWidth / im.naturalHeight;
  const tr = w / h;
  let dw = w, dh = h, dx = x, dy = y;
  if (ir > tr) { dh = h; dw = h * ir; dx = x - (dw - w) / 2; }
  else { dw = w; dh = w / ir; dy = y - (dh - h) / 2; }
  ctx.drawImage(im, dx, dy, dw, dh);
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

function alphaColor(col: string, alphaHex: string): string {
  if (col.startsWith('#')) return col.length === 4 ? col + col.slice(1) + alphaHex : col + alphaHex;
  const m = col.match(/hsla?\(([^)]+)\)/i);
  if (m) {
    const parts = m[1].split(',').map((x) => x.trim());
    const a = parseInt(alphaHex, 16) / 255;
    return 'hsla(' + parts[0] + ', ' + (parts[1] || '100%') + ', ' + (parts[2] || '50%') + ', ' + a.toFixed(3) + ')';
  }
  return col;
}

function drawMedallion(ctx: CanvasRenderingContext2D, art: string, x: number, y: number, radius: number, ringColor: string, bob = 0): void {
  ctx.save();
  ctx.translate(x, y - bob);
  // 底光晕
  const g = ctx.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius * 1.3);
  g.addColorStop(0, alphaColor(ringColor, '66'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2);
  ctx.fill();
  // 圆形裁剪立绘
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0a2340';
  ctx.fill();
  ctx.clip();
  const im = getCachedImg(art);
  if (im.complete && im.naturalWidth > 0) {
    ctx.drawImage(im, -radius, -radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = ringColor;
    ctx.font = `${Math.round(radius)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 0);
  }
  ctx.restore();
  // 外环
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 2, -Math.PI * 0.8, -Math.PI * 0.2);
  ctx.stroke();
  ctx.restore();
}

export function renderField(
  ctx: CanvasRenderingContext2D,
  f: TFieldState,
  vw: number,
  vh: number,
): void {
  const map = T_MAPS.find((m) => m.id === f.mapId) || T_MAPS[0];
  // 相机跟随玩家并夹在地图边界内
  const camX = Math.max(0, Math.min(Math.max(0, FIELD_W - vw), f.px - vw / 2));
  const camY = Math.max(0, Math.min(Math.max(0, FIELD_H - vh), f.py - vh / 2));

  // 背景大图 + 柔和遮罩
  ctx.fillStyle = map.groundColor;
  ctx.fillRect(0, 0, vw, vh);
  const bg = getCachedImg(map.bg);
  const parX = camX * 0.15, parY = camY * 0.15;
  drawImgCover(ctx, bg, -parX - 30, -parY - 30, vw + 60, vh + 60);
  ctx.fillStyle = 'rgba(5, 24, 34, 0.26)';
  ctx.fillRect(0, 0, vw, vh);

  ctx.save();
  ctx.translate(-camX, -camY);

  // 世界范围边缘法阵边框与网格纹
  ctx.strokeStyle = map.accentColor + '66';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, FIELD_W - 40, FIELD_H - 40);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let gx = 80; gx < FIELD_W - 40; gx += 80) {
    for (let gy = 80; gy < FIELD_H - 40; gy += 80) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 地面特殊光环标记稀有魔物栖息地中心
  if (map.specialSpawn) {
    ctx.save();
    ctx.strokeStyle = map.id === 'sanctuary' ? 'rgba(196,181,253,0.35)' : 'rgba(251,191,36,0.25)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD_W * 0.5, FIELD_H * 0.18, 140, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 准星
  if (f.aimValid) {
    const pulse = 1 + Math.sin(f.time * 8) * 0.12;
    ctx.save();
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(f.aimX, f.aimY, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(f.aimX - 26, f.aimY); ctx.lineTo(f.aimX - 10, f.aimY);
    ctx.moveTo(f.aimX + 10, f.aimY); ctx.lineTo(f.aimX + 26, f.aimY);
    ctx.moveTo(f.aimX, f.aimY - 26); ctx.lineTo(f.aimX, f.aimY - 10);
    ctx.moveTo(f.aimX, f.aimY + 10); ctx.lineTo(f.aimX, f.aimY + 26);
    ctx.stroke();
    ctx.restore();
  }

  // 深度排序绘制实体（障碍、宝箱、魔物、伙伴、玩家）
  type Drawable = { y: number; draw: () => void };
  const list: Drawable[] = [];

  for (const o of f.obstacles) {
    if (o.x < camX - 90 || o.x > camX + vw + 90 || o.y < camY - 120 || o.y > camY + vh + 80) continue;
    list.push({
      y: o.y,
      draw: () => {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(o.x, o.y + 18, o.r * 0.9, o.r * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        if (o.kind === 'tree') {
          ctx.fillStyle = '#4a2c1a';
          ctx.fillRect(o.x - 7, o.y - 10, 14, 28);
          ctx.fillStyle = map.id === 'forest' ? '#1f5d3a' : '#2d4a3e';
          ctx.beginPath(); ctx.arc(o.x, o.y - 34, o.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = map.id === 'forest' ? '#2f7a4b' : '#3d6350';
          ctx.beginPath(); ctx.arc(o.x - 12, o.y - 42, o.r * 0.62, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#38bdf855';
          ctx.beginPath(); ctx.arc(o.x + 10, o.y - 50, 5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = '#3f3f46';
          ctx.beginPath();
          ctx.moveTo(o.x - o.r, o.y + 16);
          ctx.lineTo(o.x - o.r * 0.6, o.y - o.r * 0.7);
          ctx.lineTo(o.x + o.r * 0.3, o.y - o.r * 0.9);
          ctx.lineTo(o.x + o.r, o.y + 10);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#71717a88';
          ctx.beginPath();
          ctx.moveTo(o.x - o.r * 0.5, o.y - 5);
          ctx.lineTo(o.x + o.r * 0.2, o.y - o.r * 0.75);
          ctx.lineTo(o.x + o.r * 0.4, o.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      },
    });
  }

  for (const c of f.chests) {
    if (c.opened) continue;
    if (c.x < camX - 60 || c.x > camX + vw + 60) continue;
    list.push({
      y: c.y,
      draw: () => {
        ctx.save();
        const bob = Math.sin(f.time * 4 + c.id) * 3;
        const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 38);
        glow.addColorStop(0, 'rgba(253,224,71,0.55)');
        glow.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(c.x, c.y, 38, 0, Math.PI * 2); ctx.fill();
        ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = '#78350f';
        roundRect(ctx, -17, -12, 34, 24, 4);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-4, -4, 8, 10);
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦', 0, -18);
        ctx.restore();
      },
    });
  }

  // 魔物
  for (const w of f.monsters) {
    if (w.x < camX - 90 || w.x > camX + vw + 90 || w.y < camY - 100 || w.y > camY + vh + 80) continue;
    list.push({ y: w.y, draw: () => drawWild(ctx, f, w) });
  }

  // 首发跟随伙伴
  list.push({
    y: f.partnerY,
    draw: () => {
      const psp = SPECIES_MAP[f.partnerSpeciesId];
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(f.partnerX, f.partnerY + 22, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      drawMedallion(ctx, psp.art, f.partnerX, f.partnerY, 24, f.partnerFlash > 0 ? '#fde047' : '#5eead4', Math.sin(f.time * 5) * 2);
      ctx.save();
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#99f6e4';
      ctx.fillText(`伙伴 ${psp.name}`, f.partnerX, f.partnerY + 42);
      if (f.partnerCd > 0) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10px sans-serif';
        ctx.fillText(`协战 ${f.partnerCd.toFixed(1)}s`, f.partnerX, f.partnerY + 55);
      }
      ctx.restore();
    },
  });

  // 玩家小魔女（紫帽伊蕾娜风剪影）
  list.push({
    y: f.py,
    draw: () => {
      ctx.save();
      ctx.translate(f.px, f.py);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 20, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
      // 披风身体
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(-18, 19); ctx.lineTo(18, 19); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5; ctx.stroke();
      // 头发脸
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath(); ctx.arc(0, -11, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(f.fx * 4 - 3, -11, 1.6, 0, Math.PI * 2); ctx.arc(f.fx * 4 + 3, -11, 1.6, 0, Math.PI * 2); ctx.fill();
      // 女巫帽
      ctx.fillStyle = '#3b0764';
      ctx.beginPath();
      ctx.moveTo(-20, -18); ctx.lineTo(20, -18); ctx.lineTo(8, -23); ctx.lineTo(4, -38); ctx.lineTo(-5, -22);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-17, -19); ctx.lineTo(17, -19); ctx.stroke();
      // 标签
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('契约师', 0, 35);
      ctx.restore();
    },
  });

  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();

  // 投射物（带抛物线高度 z 与地面投影）
  for (const p of f.projs) {
    const u = Math.min(1, p.t / p.dur);
    const x = p.sx + (p.tx - p.sx) * u;
    const y0 = p.sy + (p.ty - p.sy) * u;
    const z = Math.sin(u * Math.PI) * p.arcH;
    const y = y0 - z;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y0 + 6, 10, 4, 0, 0, Math.PI * 2); ctx.fill();

    if (p.kind === 'bullet') {
      const col = TELEM_MAP[p.elem || 'rock'].color;
      ctx.shadowColor = col; ctx.shadowBlur = 16;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'food') {
      ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 12;
      ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍯', x, y);
    } else if (p.kind === 'spray') {
      ctx.shadowColor = '#67e8f9'; ctx.shadowBlur = 12;
      ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('💨', x, y);
    } else {
      // 封印水晶球
      const itemId = p.itemId || 'ball_std';
      const col = itemId === 'ball_super' ? '#fbbf24' : itemId === 'ball_elem' ? '#c084fc' : '#38bdf8';
      ctx.shadowColor = col; ctx.shadowBlur = 20;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(x - 3, y - 3, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 摇晃中的封印球舞台特写
  if (f.activeCap) {
    const cap = f.activeCap;
    // 地面聚焦暗角
    const spot = ctx.createRadialGradient(cap.x, cap.y, 20, cap.x, cap.y, 240);
    spot.addColorStop(0, 'rgba(0,0,0,0)');
    spot.addColorStop(1, 'rgba(2,10,20,0.52)');
    ctx.fillStyle = spot;
    ctx.beginPath(); ctx.arc(cap.x, cap.y, 240, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(cap.x, cap.y);
    // 旋转魔法阵光环
    ctx.strokeStyle = cap.phase === 'shake' ? 'rgba(253,224,71,0.75)' : 'rgba(56,189,248,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 4, 44, f.time * 1.5, f.time * 1.5 + Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 4, 36, -f.time * 2, -f.time * 2 + Math.PI * 1.4); ctx.stroke();

    if (cap.phase === 'absorb') {
      const u = Math.min(1, cap.t / 0.55);
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -8, 10 + (1 - u) * 60, 0, Math.PI * 2); ctx.stroke();
      ctx.font = 'bold 16px sans-serif';
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'center';
      ctx.fillText('星光收束中……', 0, -66);
    } else {
      // 摇晃角度：前 0.55s 摆动，0.55~0.95s 静止悬念
      const sc = cap.shakeClock;
      const env = sc < 0.55 ? Math.sin((sc / 0.55) * Math.PI) : 0;
      const angle = Math.sin(sc * 26) * 0.42 * env;
      ctx.rotate(angle);
      const col = cap.itemId === 'ball_super' ? '#fbbf24' : cap.itemId === 'ball_elem' ? '#c084fc' : '#38bdf8';
      ctx.shadowColor = col; ctx.shadowBlur = 26;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(0, -4, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(-5, -9, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -4, 18, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(0, -4, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // 三星进度与小提示
      ctx.save();
      ctx.translate(cap.x, cap.y);
      for (let i = 0; i < 3; i++) {
        const sx = (i - 1) * 22;
        ctx.font = '17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = i < cap.shakeIdx ? '#fde047' : 'rgba(148,163,184,0.35)';
        ctx.fillText('★', sx, -38);
      }
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      const msg = sc < 0.55 ? '封印球摇晃中……' : '……屏住呼吸……';
      ctx.fillText(msg, 0, -60);
    }
    ctx.restore();
  }

  // 粒子
  for (const p of f.parts) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 浮动文字
  for (const t of f.floats) {
    const a = Math.max(0, Math.min(1, t.life / t.maxLife * 1.4));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `900 ${t.size || 16}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4;
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }

  ctx.restore();

  // 屏幕右上角小地图
  drawMinimap(ctx, f, vw);

  void T_ITEM_MAP;
}

function drawWild(ctx: CanvasRenderingContext2D, f: TFieldState, w: TWild): void {
  const sp = SPECIES_MAP[w.speciesId];
  const radius = w.isSpecial ? (sp.rarity === 'legendary' ? 40 : 35) : 30;
  const bob = Math.sin(w.phase) * 2.5;

  ctx.save();
  // 地面椭圆影
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(w.x, w.y + radius * 0.72, radius * 0.85, radius * 0.28, 0, 0, Math.PI * 2); ctx.fill();

  // 稀有/传说底部光环
  if (w.isSpecial || w.shiny) {
    ctx.strokeStyle = w.shiny ? `hsl(${(f.time * 140) % 360}, 95%, 68%)` : '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y + radius * 0.72, radius * 1.2, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  const ringColor = w.shiny ? `hsl(${(f.time * 120 + w.x) % 360}, 90%, 65%)` : sp.color;
  drawMedallion(ctx, sp.art, w.x, w.y, radius, ringColor, bob);

  // 状态气泡图标
  let badge = '';
  let bcol = '#fde047';
  if (w.state === 'sleep') { badge = '💤 熟睡'; bcol = '#c4b5fd'; }
  else if (w.state === 'happy') { badge = '❤ 开心'; bcol = '#f472b6'; }
  else if (w.state === 'para') { badge = '⚡ 麻痹'; bcol = '#67e8f9'; }
  else if (w.state === 'flee') { badge = '💨 逃跑'; bcol = '#fca5a5'; }
  if (w.shiny) { badge = (badge ? badge + ' ' : '') + '✨闪光'; }

  const topY = w.y - radius - 20;
  ctx.save();
  ctx.textAlign = 'center';
  if (badge) {
    ctx.font = 'bold 11px sans-serif';
    const bw = ctx.measureText(badge).width + 14;
    ctx.fillStyle = 'rgba(10, 22, 40, 0.85)';
    roundRect(ctx, w.x - bw / 2, topY - 13, bw, 18, 8);
    ctx.fill();
    ctx.fillStyle = bcol;
    ctx.fillText(badge, w.x, topY + 1);
  }

  // 名字与等级
  ctx.font = 'bold 11px sans-serif';
  const nameText = `${w.shiny ? '✦' : ''}Lv.${w.level} ${sp.name}`;
  const nw = Math.max(86, ctx.measureText(nameText).width + 20);
  ctx.fillStyle = 'rgba(5, 20, 36, 0.82)';
  roundRect(ctx, w.x - nw / 2, w.y + radius - 4, nw, 40, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = w.shiny ? '#fde047' : '#f0f9ff';
  ctx.fillText(nameText, w.x, w.y + radius + 11);

  // HP 条
  const hpR = Math.max(0, Math.min(1, w.hp / w.maxHp));
  ctx.fillStyle = 'rgba(2, 10, 20, 0.9)';
  roundRect(ctx, w.x - nw / 2 + 6, w.y + radius + 15, nw - 12, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = hpR < 0.3 ? '#4ade80' : '#38bdf8'; // 绿色代表低血可抓最佳时机
  if (hpR > 0) {
    roundRect(ctx, w.x - nw / 2 + 6, w.y + radius + 15, (nw - 12) * hpR, 5, 2.5);
    ctx.fill();
  }

  // 实时捕获率标签
  const prob = wildCatchPreview(f, w);
  const pct = Math.round(prob * 100);
  const pcol = pct >= 70 ? '#4ade80' : pct >= 38 ? '#fde047' : '#fb7185';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillStyle = pcol;
  ctx.fillText(`捕获 ${pct}%`, w.x, w.y + radius + 33);
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, f: TFieldState, vw: number): void {
  const compact = vw < 680;
  const mw = compact ? 108 : 148, mh = compact ? 72 : 96;
  const x = vw - mw - 10, y = compact ? 96 : 118;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 20, 34, 0.82)';
  roundRect(ctx, x, y, mw, mh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const sx = (mw - 16) / FIELD_W;
  const sy = (mh - 16) / FIELD_H;
  for (const w of f.monsters) {
    ctx.fillStyle = w.shiny ? '#f472b6' : w.isSpecial ? '#fde047' : 'rgba(125, 211, 252, 0.75)';
    ctx.beginPath();
    ctx.arc(x + 8 + w.x * sx, y + 8 + w.y * sy, w.isSpecial ? 3.2 : 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // 宝箱点
  ctx.fillStyle = '#f59e0b';
  for (const c of f.chests) {
    if (!c.opened) ctx.fillRect(x + 8 + c.x * sx - 1.5, y + 8 + c.y * sy - 1.5, 3, 3);
  }
  // 玩家白点
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + 8 + f.px * sx, y + 8 + f.py * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '9px sans-serif';
  ctx.fillStyle = '#93c5fd';
  ctx.fillText('生态小地图', x + 8, y + mh - 4);
  ctx.restore();
}
