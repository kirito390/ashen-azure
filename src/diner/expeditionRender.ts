import type { ExpState, Mob } from './expeditionEngine';
import { TILE, isWallTile, angleDiff } from './expeditionEngine';
import { INGREDIENTS } from './dinerData';
import { speakerImg } from '../components/GameIcons';


const portraitCache: Record<string, HTMLImageElement> = {};
function getPortrait(speaker: string): HTMLImageElement | null {
  if (!portraitCache[speaker]) {
    const src = speakerImg(speaker);
    if (!src) return null;
    const im = new Image();
    im.src = src;
    portraitCache[speaker] = im;
  }
  const im = portraitCache[speaker];
  return im.complete && im.naturalWidth > 0 ? im : null;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderExpedition(ctx: CanvasRenderingContext2D, s: ExpState, camX: number, camY: number, viewW: number, viewH: number, zoom = 1) {
  const map = s.map;
  const worldW = map.cols * TILE, worldH = map.rows * TILE;
  ctx.save();
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.fillStyle = '#0c0f17';
  ctx.fillRect(0, 0, viewW, viewH);

  // Camera transform
  const shakeX = s.shake > 0 ? Math.sin(s.time * 70) * s.shake * 10 : 0;
  const shakeY = s.shake > 0 ? Math.cos(s.time * 65) * s.shake * 10 : 0;
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX + shakeX, -camY + shakeY);

  const palette = {
    moss: { floorA: '#1d2924', floorB: '#1a2520', grout: '#131c18', wallTop: '#3d4f45', wallSide: '#25332c', wallEdge: '#567062', glow: 'rgba(132,204,22,0.07)' },
    greenhouse: { floorA: '#243024', floorB: '#202b20', grout: '#182019', wallTop: '#4a5c3e', wallSide: '#2d3a26', wallEdge: '#7d9865', glow: 'rgba(74,222,128,0.08)' },
    vault: { floorA: '#282333', floorB: '#231f2e', grout: '#181522', wallTop: '#4e4468', wallSide: '#2f2840', wallEdge: '#8b76b8', glow: 'rgba(250,204,21,0.06)' },
    garden: { floorA: '#1b1d33', floorB: '#181a2e', grout: '#111326', wallTop: '#39386a', wallSide: '#222246', wallEdge: '#6c6ab5', glow: 'rgba(129,140,248,0.1)' },
  }[map.theme];

  // Floor tiles visible region
  const x0 = Math.max(0, Math.floor((camX - viewW / (2 * zoom)) / TILE) - 1);
  const x1 = Math.min(map.cols - 1, Math.ceil((camX + viewW / (2 * zoom)) / TILE) + 1);
  const y0 = Math.max(0, Math.floor((camY - viewH / (2 * zoom)) / TILE) - 1);
  const y1 = Math.min(map.rows - 1, Math.ceil((camY + viewH / (2 * zoom)) / TILE) + 1);

  for (let r = y0; r <= y1; r++) {
    for (let c = x0; c <= x1; c++) {
      const px = c * TILE, py = r * TILE;
      if (isWallTile(map, c, r)) continue;
      ctx.fillStyle = (c + r) % 2 === 0 ? palette.floorA : palette.floorB;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = palette.grout;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
      // Subtle decorative moss/magic speckle deterministic by coords
      const h = (c * 73856093) ^ (r * 19349663);
      if (h % 7 === 0) {
        ctx.fillStyle = palette.glow;
        ctx.beginPath(); ctx.arc(px + (h % 30) + 8, py + ((h >> 4) % 30) + 8, 5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Floor life: moss tufts, pebbles & tiny glowing cave mushrooms (deterministic hash)
  for (let r = y0; r <= y1; r++) {
    for (let c = x0; c <= x1; c++) {
      if (isWallTile(map, c, r)) continue;
      const h = ((c * 73856093) ^ (r * 19349663)) >>> 0;
      const px = c * TILE, py = r * TILE;
      if (h % 5 === 0) {
        // Tiny cave moss tuft
        ctx.strokeStyle = map.theme === 'garden' ? 'rgba(129,140,248,0.35)' : 'rgba(110,168,92,0.32)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(px + 14, py + 36); ctx.lineTo(px + 12, py + 29);
        ctx.moveTo(px + 16, py + 36); ctx.lineTo(px + 17, py + 27);
        ctx.moveTo(px + 18, py + 36); ctx.lineTo(px + 21, py + 30);
        ctx.stroke();
      } else if (h % 11 === 0) {
        // Glowing micro mushroom cluster
        const cap = map.theme === 'garden' ? '#818cf8' : map.theme === 'vault' ? '#facc15' : '#34d399';
        ctx.fillStyle = 'rgba(230,230,230,0.55)';
        ctx.fillRect(px + 32, py + 14, 2, 5);
        ctx.fillStyle = cap;
        ctx.globalAlpha = 0.7;
        ctx.beginPath(); ctx.arc(px + 33, py + 14, 3.5, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (h % 7 === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(px + 28, py + 24, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // Warm torch light pools along corridors (lighten blend radial gradients)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const lightSpots = [map.startPos, map.exitPos, ...map.herbSpots.slice(0, 5).map((h) => ({ x: h.x, y: h.y }))];
  lightSpots.forEach((pt, i) => {
    const lx = pt.x * TILE + TILE / 2, ly = pt.y * TILE + TILE / 2;
    const flick = 0.14 + Math.sin(s.time * 6.5 + i * 2.1) * 0.025;
    const lg = ctx.createRadialGradient(lx, ly, 6, lx, ly, 135);
    if (map.theme === 'garden') {
      lg.addColorStop(0, `rgba(99,102,241,${flick * 1.25})`); lg.addColorStop(0.55, `rgba(139,92,246,${flick * 0.45})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      lg.addColorStop(0, `rgba(251,191,36,${flick})`); lg.addColorStop(0.5, `rgba(245,158,11,${flick * 0.42})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(lx, ly, 135, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();

  // Exit portal beacon
  const ex = map.exitPos.x * TILE + TILE / 2, ey = map.exitPos.y * TILE + TILE / 2;
  ctx.save();
  ctx.translate(ex, ey);
  const pulse = 0.85 + Math.sin(s.time * 4) * 0.15;
  const eg = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
  eg.addColorStop(0, 'rgba(103,232,249,0.75)'); eg.addColorStop(0.5, 'rgba(56,189,248,0.3)'); eg.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(0, 0, 46 * pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 3;
  ctx.setLineDash([8, 5]); ctx.lineDashOffset = -s.time * 30;
  ctx.beginPath(); ctx.ellipse(0, 6, 30, 16, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(18, 2); ctx.lineTo(0, 14); ctx.lineTo(-18, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0b1220';
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('E 撤离', 0, 44);
  ctx.restore();

  // Spores clouds (under entities)
  for (const sp of s.spores) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.55, sp.ttl * 0.22);
    const g = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, sp.r);
    const col = sp.blue ? '129,140,248' : '163,230,53';
    g.addColorStop(0, `rgba(${col},0.85)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Traps
  for (const t of s.traps) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.fillStyle = t.disarmed ? 'rgba(30,41,59,0.6)' : 'rgba(15,23,42,0.75)';
    rr(ctx, -18, -18, 36, 36, 6); ctx.fill();
    ctx.strokeStyle = t.disarmed ? '#475569' : '#64748b'; ctx.lineWidth = 1.5; ctx.stroke();
    if (!t.disarmed) {
      const warn = t.cycleT >= 1.1 && t.cycleT < 1.6; // about to trigger soon (cycle wraps)
      const active = t.cycleT < 1.1;
      if (active) {
        ctx.fillStyle = t.kind === 'flame' ? '#f97316' : '#cbd5e1';
        if (t.kind === 'flame') {
          for (let i = 0; i < 5; i++) {
            ctx.beginPath(); ctx.arc(Math.sin(s.time * 20 + i) * 8, -4 - i * 5, 7 - i, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = 'rgba(250,204,21,0.5)'; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
        } else {
          for (const [dx, dy] of [[-9, -9], [9, -9], [0, 0], [-9, 9], [9, 9]]) {
            ctx.beginPath(); ctx.moveTo(dx - 4, dy + 5); ctx.lineTo(dx, dy - 10); ctx.lineTo(dx + 4, dy + 5); ctx.closePath(); ctx.fill();
          }
        }
      } else if (warn) {
        ctx.strokeStyle = 'rgba(251,146,60,0.9)'; ctx.lineWidth = 2;
        ctx.strokeRect(-17, -17, 34, 34);
      } else {
        ctx.fillStyle = t.kind === 'flame' ? '#7c2d12' : '#334155';
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#64748b'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✕', 0, 0);
    }
    ctx.restore();
  }

  // Harvest nodes
  for (const n of s.nodes) {
    if (n.harvested) continue;
    const bob = Math.sin(s.time * 3 + n.bobSeed) * 2.5;
    ctx.save();
    ctx.translate(n.x, n.y + bob);
    const info = INGREDIENTS[n.ingId];
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 13 - bob, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    if (n.ingId === 'basilisk_egg') {
      ctx.fillStyle = '#78350f';
      ctx.beginPath(); ctx.ellipse(0, 6, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
      for (const [ex0, ey0] of [[-6, 0], [6, 0], [0, -5]]) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.ellipse(ex0, ey0, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.arc(ex0 - 2, ey0 - 3, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (n.ingId === 'luna_mush') {
      for (const [ox, oy, sc] of [[-8, 4, 0.75], [8, 5, 0.7], [0, -3, 1]]) {
        ctx.fillStyle = '#e0e7ff';
        ctx.fillRect(ox - 3 * sc, oy - 6 * sc, 6 * sc, 12 * sc);
        ctx.fillStyle = '#6366f1';
        ctx.beginPath(); ctx.arc(ox, oy - 6 * sc, 11 * sc, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a5f3fc';
        ctx.beginPath(); ctx.arc(ox - 3 * sc, oy - 9 * sc, 2 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.shadowColor = '#818cf8'; ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(129,140,248,0.45)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 22 + Math.sin(s.time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
    } else {
      // Seasoning herb / salt crystal / spice / honey
      ctx.fillStyle = info.color;
      ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(info.emoji, 0, 1);
    }
    // Label pill
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    const label = info.name.replace('洞穴', '').replace('迷宫', '');
    const tw = ctx.measureText(label).width + 10;
    ctx.fillStyle = 'rgba(8,12,22,0.78)';
    rr(ctx, -tw / 2, 16, tw, 15, 4); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.fillText(label, 0, 24);
    ctx.restore();
  }

  // Walls (drawn after floor, 2.5D block look)
  for (let r = y0; r <= y1; r++) {
    for (let c = x0; c <= x1; c++) {
      if (!isWallTile(map, c, r)) continue;
      const px = c * TILE, py = r * TILE;
      const belowOpen = !isWallTile(map, c, r + 1);
      ctx.fillStyle = palette.wallSide;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = palette.wallTop;
      ctx.fillRect(px + 2, py + 2, TILE - 4, belowOpen ? TILE - 14 : TILE - 4);
      ctx.strokeStyle = palette.grout; ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2, py + 2, TILE - 4, belowOpen ? TILE - 14 : TILE - 4);
      if (belowOpen) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(px, py + TILE - 12, TILE, 12);
        ctx.fillStyle = palette.wallEdge;
        ctx.fillRect(px + 2, py + 2, TILE - 4, 2.5);
      }
    }
  }

  // Basilisk gaze telegraphs (under player/mobs for visibility? Above floor, below sprites -> draw here)
  for (const m of s.mobs) {
    if (m.gazeMode === 'idle') continue;
    ctx.save();
    ctx.translate(m.x, m.y);
    const ang = m.gazeAngle;
    if (m.gazeMode === 'windup') {
      const blink = 0.25 + (1 - m.gazeT / 1.35) * 0.4 + Math.sin(s.time * 22) * 0.08;
      ctx.fillStyle = `rgba(250, 204, 21, ${blink * 0.55})`;
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.95)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 240, ang - 0.36, ang + 0.36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // warning icon
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('⚠ 石化凝视!', Math.cos(ang) * 80, Math.sin(ang) * 80 - 10);
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.5)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 245, ang - 0.38, ang + 0.38); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 18; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * 16, Math.sin(ang) * 16); ctx.lineTo(Math.cos(ang) * 235, Math.sin(ang) * 235); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(Math.cos(ang) * 16, Math.sin(ang) * 16); ctx.lineTo(Math.cos(ang) * 235, Math.sin(ang) * 235); ctx.stroke();
    }
    ctx.restore();
  }

  // Sort mobs & player by y for depth
  const drawables: { y: number; draw: () => void }[] = [];
  for (const m of s.mobs) drawables.push({ y: m.y, draw: () => drawMob(ctx, m, s.time) });
  drawables.push({ y: s.player.y, draw: () => drawPlayer(ctx, s) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Projectiles
  for (const pr of s.projectiles) {
    ctx.save();
    ctx.fillStyle = pr.color;
    ctx.shadowColor = pr.color; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(pr.x - 1, pr.y - 1, pr.r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // FX
  for (const f of s.fx) {
    const p = 1 - f.ttl / f.maxTtl;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.ttl / f.maxTtl + 0.15));
    if (f.kind === 'slash') {
      ctx.strokeStyle = f.color; ctx.lineWidth = 7 * (1 - p) + 2;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 50) * (0.7 + p * 0.3), (f.angle || 0) - 0.9, (f.angle || 0) + 0.9); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 50) * (0.72 + p * 0.3), (f.angle || 0) - 0.85, (f.angle || 0) + 0.85); ctx.stroke();
    } else if (f.kind === 'ring') {
      ctx.strokeStyle = f.color; ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 30) * (0.4 + p * 0.6), 0, Math.PI * 2); ctx.stroke();
    } else if (f.kind === 'burst') {
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, (f.r || 20) * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
    } else if (f.kind === 'text' && f.text) {
      ctx.font = `900 ${f.text.length > 5 ? 13 : 16}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(8,12,22,0.9)'; ctx.lineWidth = 4;
      const ty = f.y - p * 28;
      ctx.strokeText(f.text, f.x, ty);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, ty);
    }
    ctx.restore();
  }

  ctx.restore();

  // Screen-space guidance arrows & minimap
  drawMinimap(ctx, s, viewW, viewH);
  drawGuidance(ctx, s, camX, camY, viewW, viewH, zoom, worldW, worldH);
}

function drawMob(ctx: CanvasRenderingContext2D, m: Mob, time: number) {
  ctx.save();
  ctx.translate(m.x, m.y);
  const r = m.radius;

  // Mimic disguise: draw innocent-looking treasure chest until revealed
  if (m.disguised) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#92400e'; rr(ctx, -19, -12, 38, 25, 4); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.strokeRect(-19, -10, 38, 6);
    ctx.fillStyle = '#fde047'; ctx.fillRect(-4, -7, 8, 9);
    ctx.fillStyle = '#fef3c7'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('宝箱', 0, 24);
    ctx.restore();
    return;
  }

  // Bob / hop animation
  const hop = m.type === 'slime_mob' ? Math.abs(Math.sin(time * 6 + m.uid)) * -7 : Math.sin(time * 5 + m.uid) * -2;
  ctx.translate(0, hop);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(0, r * 0.8 - hop, r * 1.05, r * 0.38, 0, 0, Math.PI * 2); ctx.fill();

  if (m.stunLeft > 0) {
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -r - 10, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde047'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('💫', 0, -r - 7);
  }

  ctx.fillStyle = m.flash > 0 ? '#ffffff' : m.spec.color;
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 3;

  if (m.type === 'mushling') {
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#fef3c7';
    rr(ctx, -7, -2, 14, 18, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#c29562';
    ctx.beginPath(); ctx.arc(0, -2, r + 4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5e6cb';
    ctx.beginPath(); ctx.arc(-7, -9, 3.5, 0, Math.PI * 2); ctx.arc(6, -11, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-3, 7, 1.8, 0, Math.PI * 2); ctx.arc(3, 7, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (m.type === 'slime_mob') {
    ctx.fillStyle = m.flash > 0 ? '#fff' : 'rgba(56,189,248,0.85)';
    ctx.beginPath(); ctx.ellipse(0, 3, r + 3, r * 0.88, 0, Math.PI, 0); ctx.lineTo(r + 3, 10); ctx.quadraticCurveTo(0, 15, -r - 3, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(224,242,254,0.85)';
    ctx.beginPath(); ctx.arc(-5, -3, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4, 5, 2, 0, Math.PI * 2); ctx.arc(4, 5, 2, 0, Math.PI * 2); ctx.fill();
  } else if (m.type === 'scorp') {
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#dc2626';
    ctx.beginPath(); ctx.ellipse(0, 2, r * 0.85, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Tail curl
    ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r + 3); ctx.quadraticCurveTo(0, -r - 16, 6, -r - 12); ctx.stroke();
    ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(6, -r - 12, 3, 0, Math.PI * 2); ctx.fill();
    // Claws
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#ef4444'; ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-r - 2, -4, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(r + 2, -4, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (m.type === 'basilisk') {
    // Serpent coil body
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#16a34a';
    ctx.beginPath(); ctx.ellipse(0, 10, r + 4, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(8, 18, r * 0.8, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Rooster body & wings
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#f59e0b';
    ctx.beginPath(); ctx.ellipse(-2, -2, r * 0.8, r * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Head & red comb
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#dc2626';
    ctx.beginPath(); ctx.arc(0, -r + 2, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-5, -r - 6, 5, 0, Math.PI * 2); ctx.arc(2, -r - 8, 5, 0, Math.PI * 2); ctx.arc(7, -r - 4, 4, 0, Math.PI * 2); ctx.fill();
    // Beak & glowing yellow eye during windup
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.moveTo(8, -r + 2); ctx.lineTo(18, -r + 4); ctx.lineTo(8, -r + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = m.gazeMode !== 'idle' ? '#fef08a' : '#111827';
    ctx.beginPath(); ctx.arc(4, -r + 1, m.gazeMode !== 'idle' ? 3.6 : 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (m.type === 'armor_knight') {
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#94a3b8';
    rr(ctx, -r * 0.75, -r * 0.6, r * 1.5, r * 1.4, 5); ctx.fill(); ctx.stroke();
    // Helmet
    ctx.beginPath(); ctx.arc(0, -r * 0.65, r * 0.62, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(-r * 0.62, -r * 0.65, r * 1.24, 6);
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(r * 0.4, -r * 0.6); ctx.stroke();
    // Sword & shield
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(r + 5, 10); ctx.lineTo(r + 10, -r); ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.arc(-r - 2, 4, 8, 0, Math.PI * 2); ctx.fill();
  } else if (m.type === 'gold_mush') {
    // Gold golem mushroom
    ctx.shadowColor = '#facc15'; ctx.shadowBlur = 16;
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#eab308';
    ctx.beginPath(); ctx.arc(0, -2, r + 4, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#a16207';
    rr(ctx, -9, -2, 18, 20, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(-8, -11, 3, 0, Math.PI * 2); ctx.arc(7, -12, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (m.type === 'mimic_chest') {
    // Opened mimic with teeth & tongue!
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#7c2d12';
    rr(ctx, -r, -4, r * 2, r + 6, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#450a0a'; rr(ctx, -r + 2, -8, r * 2 - 4, 10, 3); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(i * 5 - 2, -7); ctx.lineTo(i * 5, 0); ctx.lineTo(i * 5 + 2, -7); ctx.fill();
    }
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.ellipse(0, 8, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = m.flash > 0 ? '#fff' : '#92400e';
    ctx.save(); ctx.rotate(-0.25);
    rr(ctx, -r, -22, r * 2, 12, 4); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // HP bar & nameplate
  ctx.save();
  ctx.translate(m.x, m.y);
  const bw = Math.max(30, m.radius * 2);
  ctx.fillStyle = 'rgba(8,12,22,0.85)';
  ctx.fillRect(-bw / 2 - 1, -m.radius - 18, bw + 2, 6);
  ctx.fillStyle = m.type === 'gold_mush' ? '#facc15' : '#ef4444';
  ctx.fillRect(-bw / 2, -m.radius - 17, bw * Math.max(0, m.hp / m.maxHp), 4);
  ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = m.spec.color;
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
  ctx.strokeText(m.spec.name, 0, -m.radius - 23);
  ctx.fillText(m.spec.name, 0, -m.radius - 23);
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, s: ExpState) {
  const p = s.player;
  ctx.save();
  ctx.translate(p.x, p.y);
  const blink = p.invuln > 0 && Math.floor(s.time * 18) % 2 === 0;
  ctx.globalAlpha = blink ? 0.55 : 1;

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(0, 14, 20, 8, 0, 0, Math.PI * 2); ctx.fill();

  // Outer glow when special ready
  if (p.specialCd <= 0) {
    ctx.strokeStyle = s.hunter.color; ctx.globalAlpha *= 0.5;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 23 + Math.sin(s.time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = blink ? 0.55 : 1;
  }

  // Portrait disc
  ctx.fillStyle = '#0b1220';
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = s.hunter.color; ctx.lineWidth = 3.2; ctx.stroke();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 17.5, 0, Math.PI * 2); ctx.clip();
  const im = getPortrait(s.hunter.speaker);
  if (im) ctx.drawImage(im, -18, -18, 36, 36);
  else { ctx.fillStyle = s.hunter.color; ctx.fillRect(-18, -18, 36, 36); }
  ctx.restore();

  // Direction pointer chevron outside ring
  const ang = Math.atan2(p.dirY, p.dirX);
  ctx.save();
  ctx.rotate(ang);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(29, 0); ctx.lineTo(20, -6); ctx.lineTo(20, 6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();

  ctx.restore();
  ctx.save();
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.lineWidth = 3.5;
  ctx.strokeText(s.hunter.name, p.x, p.y + 34);
  ctx.fillStyle = '#fde68a'; ctx.fillText(s.hunter.name, p.x, p.y + 34);
  ctx.restore();
}

function drawMinimap(ctx: CanvasRenderingContext2D, s: ExpState, viewW: number, viewH: number) {
  const map = s.map;
  const mw = 144, mh = (map.rows / map.cols) * mw;
  const ox = viewW - mw - 12, oy = 12;
  const sc = mw / (map.cols * TILE);
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,22,0.82)';
  rr(ctx, ox - 5, oy - 5, mw + 10, mh + 10, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(251,191,36,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      ctx.fillStyle = isWallTile(map, c, r) ? '#475569' : '#1e293b';
      ctx.fillRect(ox + c * TILE * sc, oy + r * TILE * sc, TILE * sc + 0.3, TILE * sc + 0.3);
    }
  }
  // Exit
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(ox + map.exitPos.x * TILE * sc - 2, oy + map.exitPos.y * TILE * sc - 2, 5, 5);
  // Harvestable nodes (tiny green)
  ctx.fillStyle = '#4ade80';
  for (const n of s.nodes) if (!n.harvested) ctx.fillRect(ox + n.x * sc - 1.2, oy + n.y * sc - 1.2, 2.6, 2.6);
  // Mobs (red dots, disguised yellow)
  for (const m of s.mobs) {
    if (m.hp <= 0) continue;
    ctx.fillStyle = m.disguised ? (s.player.charId === 'chilchuck' ? '#e879f9' : '#a16207') : '#fb7185';
    ctx.beginPath(); ctx.arc(ox + m.x * sc, oy + m.y * sc, m.type === 'basilisk' || m.type === 'gold_mush' ? 2.8 : 2, 0, Math.PI * 2); ctx.fill();
  }
  // Player (bright gold)
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(ox + s.player.x * sc, oy + s.player.y * sc, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawGuidance(ctx: CanvasRenderingContext2D, s: ExpState, camX: number, camY: number, viewW: number, viewH: number, zoom: number, _ww: number, _wh: number) {
  // Edge arrow to exit if exit is offscreen, plus nearest harvest node hint
  const ex = s.map.exitPos.x * TILE + TILE / 2, ey = s.map.exitPos.y * TILE + TILE / 2;
  const sx = viewW / 2 + (ex - camX) * zoom, sy = viewH / 2 + (ey - camY) * zoom;
  if (sx < 24 || sx > viewW - 24 || sy < 24 || sy > viewH - 24) {
    const cx = viewW / 2, cy = viewH / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const rx = (viewW / 2) - 34, ry = (viewH / 2) - 34;
    const t = Math.min(Math.abs(rx / (Math.cos(a) || 1e-4)), Math.abs(ry / (Math.sin(a) || 1e-4)));
    const ax = cx + Math.cos(a) * t, ay = cy + Math.sin(a) * t;
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(a);
    ctx.fillStyle = 'rgba(8,12,22,0.85)';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-7, -9); ctx.lineTo(-3, 0); ctx.lineTo(-7, 9); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
