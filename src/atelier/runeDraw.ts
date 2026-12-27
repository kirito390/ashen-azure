import { Pt, PlacedSign, PlacedSigil, SignKind, SigilKind, SpellProfile, SIGNS, SIGILS } from './runeEngine';

// Vector-render helpers shared by the parchment canvas, trial canvas and grimoire thumbnails.

export function drawSigilSymbol(ctx: CanvasRenderingContext2D, kind: SigilKind, x: number, y: number, r: number, color: string, glow = true) {
  ctx.save();
  ctx.translate(x, y);
  if (glow) { ctx.shadowColor = color; ctx.shadowBlur = 14; }
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.max(2, r * 0.085);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  if (kind === 'fire') {
    for (let i = 0; i < 3; i++) {
      ctx.save(); ctx.rotate((i * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.bezierCurveTo(r * 0.42, -r * 0.5, r * 0.34, -r * 0.05, 0, r * 0.12);
      ctx.bezierCurveTo(-r * 0.34, -r * 0.05, -r * 0.42, -r * 0.5, 0, -r * 0.95);
      ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.32); ctx.lineTo(r * 0.28, 0); ctx.lineTo(0, r * 0.32); ctx.lineTo(-r * 0.28, 0); ctx.closePath();
    ctx.fillStyle = '#fff7ed'; ctx.fill();
  } else if (kind === 'water') {
    for (let i = 0; i < 3; i++) {
      ctx.save(); ctx.rotate((i * Math.PI * 2) / 3 - Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, -0.45, 1.2);
      ctx.stroke();
      ctx.beginPath();
      const dx = Math.cos(0.45) * r * 0.85, dy = Math.sin(0.45) * r * 0.85;
      ctx.moveTo(dx * 0.72, dy * 0.72);
      ctx.quadraticCurveTo(dx * 1.25, dy * 1.25, dx * 0.86, dy * 1.2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fillStyle = '#e0f2fe'; ctx.fill();
  } else if (kind === 'wind') {
    for (let i = 0; i < 3; i++) {
      ctx.save(); ctx.rotate((i * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.15, -r * 0.55, r * 0.72, -r * 0.72, r * 0.88, -r * 0.22);
      ctx.bezierCurveTo(r * 0.62, -r * 0.38, r * 0.35, -r * 0.25, r * 0.12, r * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.48, -r * 0.5); ctx.lineTo(r * 0.62, -r * 0.72);
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2); ctx.fillStyle = '#f0fdfa'; ctx.fill();
  } else if (kind === 'earth') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.88, py = Math.sin(a) * r * 0.88;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.22; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.5, 0); ctx.lineTo(0, r * 0.5); ctx.lineTo(-r * 0.5, 0); ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(r * 0.85, 0); ctx.stroke();
  } else {
    // Light: 8-pointed star
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      const rr = i % 2 === 0 ? r * 0.95 : r * 0.36;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.globalAlpha = 0.25; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fillStyle = '#fef9c3'; ctx.fill();
  }
  ctx.restore();
}

// Draws a keystone sign pointing along angle (inverted flips physical orientation by π + purple frame)
export function drawSignSymbol(
  ctx: CanvasRenderingContext2D,
  kind: SignKind,
  x: number,
  y: number,
  size: number,
  angle: number,
  inverted: boolean,
  selected = false,
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Keystone backing disc
  const col = inverted ? '#e879f9' : SIGNS[kind].color;
  ctx.strokeStyle = selected ? '#ffffff' : col;
  ctx.lineWidth = selected ? 2.6 : 1.6;
  ctx.globalAlpha = alpha * 0.45;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.88, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = alpha;

  ctx.rotate(angle + (inverted ? Math.PI : 0));
  ctx.shadowColor = col; ctx.shadowBlur = 10;
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = Math.max(2, size * 0.13);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const s = size;

  if (kind === 'column') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.28); ctx.lineTo(s * 0.25, -s * 0.28);
    ctx.moveTo(-s * 0.62, s * 0.28); ctx.lineTo(s * 0.25, s * 0.28);
    ctx.moveTo(s * 0.15, -s * 0.48); ctx.lineTo(s * 0.65, 0); ctx.lineTo(s * 0.15, s * 0.48);
    ctx.stroke();
  } else if (kind === 'dispersion') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.58, 0); ctx.lineTo(-s * 0.1, 0);
    for (const a of [-0.55, 0, 0.55]) {
      ctx.moveTo(-s * 0.1, 0);
      ctx.lineTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(-s * 0.58, 0, s * 0.13, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'levitation') {
    ctx.beginPath();
    ctx.arc(0, s * 0.1, s * 0.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, -s * 0.12); ctx.lineTo(-s * 0.72, s * 0.2);
    ctx.moveTo(s * 0.55, -s * 0.12); ctx.lineTo(s * 0.72, s * 0.2);
    ctx.moveTo(0, s * 0.45); ctx.lineTo(0, s * 0.68);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -s * 0.22, s * 0.14, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'thrust') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.42); ctx.lineTo(-s * 0.15, 0); ctx.lineTo(-s * 0.62, s * 0.42);
    ctx.moveTo(-s * 0.08, -s * 0.42); ctx.lineTo(s * 0.42, 0); ctx.lineTo(-s * 0.08, s * 0.42);
    ctx.moveTo(s * 0.3, -s * 0.42); ctx.lineTo(s * 0.78, 0); ctx.lineTo(s * 0.3, s * 0.42);
    ctx.stroke();
  } else if (kind === 'attract') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.58, 0.3, Math.PI * 1.65);
    ctx.quadraticCurveTo(-s * 0.15, s * 0.05, s * 0.05, -s * 0.05);
    ctx.stroke();
    // Arrow tip pointing inward
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.2); ctx.lineTo(s * 0.08, -s * 0.05); ctx.lineTo(-s * 0.08, s * 0.2);
    ctx.stroke();
  } else if (kind === 'bind') {
    ctx.strokeRect(-s * 0.42, -s * 0.42, s * 0.84, s * 0.84);
    ctx.beginPath();
    ctx.moveTo(-s * 0.6, 0); ctx.lineTo(s * 0.6, 0);
    ctx.moveTo(0, -s * 0.6); ctx.lineTo(0, s * 0.6);
    ctx.stroke();
  } else if (kind === 'expand') {
    ctx.beginPath();
    // Four outward corner brackets
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.moveTo(sx * s * 0.2, sy * s * 0.5); ctx.lineTo(sx * s * 0.5, sy * s * 0.5); ctx.lineTo(sx * s * 0.5, sy * s * 0.2);
    }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.14, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'repeat') {
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.48, 0.4, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.52, -s * 0.3); ctx.lineTo(s * 0.56, s * 0.08); ctx.lineTo(s * 0.2, -s * 0.04);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();

  if (inverted) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f5d0fe';
    ctx.font = `bold ${Math.max(10, Math.round(size * 0.46))}px 'Noto Sans SC', sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#a21caf'; ctx.shadowBlur = 6;
    ctx.fillText('逆', x, y + size * 1.12);
    ctx.restore();
  }
}

// Draw complete geometric star-web connecting signs inside ring (pentagram/hexagram style)
export function drawStarWeb(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, signs: PlacedSign[], color: string, alpha: number) {
  if (signs.length < 2 || r < 30) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.009);
  // Connect each sign to non-adjacent signs for inner star web + outer polygon
  for (let i = 0; i < signs.length; i++) {
    const a = signs[i]!; if (!a) continue;
    for (let j = i + 1; j < signs.length; j++) {
      const b = signs[j]!; if (!b) continue;
      const adjacent = (j - i === 1) || (i === 0 && j === signs.length - 1);
      ctx.globalAlpha = alpha * (adjacent ? 0.85 : 0.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();
  void cx; void cy;
}

export function drawStarPolygonGuide(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, sides: number, color: string, alpha: number, time: number) {
  if (sides < 3) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.05);
  // Star {n / floor(n/2)} or skip-1 polygon
  const step = sides >= 5 ? 2 : 1;
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const idx = (i * step) % sides;
    const a = (idx / sides) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawRingTicks(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, alpha: number, rot = 0, count = 36) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.4;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate((i / count) * Math.PI * 2);
    const inner = r * 0.94;
    const outer = i % 3 === 0 ? r * 1.04 : r * 0.985;
    ctx.beginPath(); ctx.moveTo(inner, 0); ctx.lineTo(outer, 0); ctx.stroke();
    if (i % 3 === 0) {
      ctx.beginPath(); ctx.arc(r * 1.07, 0, Math.max(1.6, r * 0.012), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// Draw the complete spell on parchment (logical 800x800 coords)
export function drawSpellOnParchment(
  ctx: CanvasRenderingContext2D,
  strokes: Pt[][],
  profile: SpellProfile,
  opts: { time: number; starPoly: { sides: number; r: number } | null; selectedSignId: string | null; hoverSignId?: string | null; toolMode: string },
) {
  const { time } = opts;
  const sigCol = profile.elemColor;

  // Closed nested rings glow
  for (let idx = profile.rings.length - 1; idx >= 0; idx--) {
    const ring = profile.rings[idx]; if (!ring) continue;
    ctx.save();
    // Deep sepia/gold ink underlay for crisp contrast on light parchment
    ctx.strokeStyle = idx === 0 ? '#78350f' : '#92400e';
    ctx.lineWidth = idx === 0 ? 8.5 : 5.8;
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2); ctx.stroke();
    // Luminous element ink core
    ctx.strokeStyle = idx === 0 ? sigCol : '#d97706';
    ctx.shadowColor = sigCol; ctx.shadowBlur = idx === 0 ? 12 : 7;
    ctx.lineWidth = idx === 0 ? 4.4 : 3.0;
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(ring.cx, ring.cy, ring.r, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    if (idx === 0) {
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8; ctx.globalAlpha = 0.75;
      ctx.beginPath(); ctx.arc(ring.cx, ring.cy, ring.r - 10, 0, Math.PI * 2); ctx.stroke();
      drawRingTicks(ctx, ring.cx, ring.cy, ring.r + 2, '#78350f', 0.85, time * 0.12, 48);
      drawRingTicks(ctx, ring.cx, ring.cy, ring.r - 22, sigCol, 0.65, -time * 0.15, 36);
    } else {
      drawRingTicks(ctx, ring.cx, ring.cy, ring.r, '#92400e', 0.7, -time * 0.18, 24);
    }
    ctx.restore();
  }

  // Raw hand-drawn strokes (ink body with slight shimmer; closed ones already highlighted above)
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let si = 0; si < strokes.length; si++) {
    const s = strokes[si]; if (!s || s.length < 2) continue;
    // Check if this stroke belongs to a closed ring (skip raw re-stroke to keep clean? Keep thin inner ink texture)
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(s[0]!.x, s[0]!.y);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i]!.x, s[i]!.y);
    ctx.stroke();
    ctx.strokeStyle = profile.closed ? sigCol : '#d97706';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Highlight gaps of open rings in dashed gold line (hinting player where to close!)
  for (const or of profile.openRings) {
    const bins = new Uint8Array(72);
    for (const p of or.pts) {
      const a = Math.atan2(p.y - or.cy, p.x - or.cx);
      const b = (Math.floor(((a + Math.PI) / (Math.PI * 2)) * 72) + 72) % 72;
      bins[b] = 1;
    }
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -time * 30;
    ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
    let drawing = false;
    ctx.beginPath();
    for (let k = 0; k <= 144; k++) {
      const b = k % 72;
      const a = (b / 72) * Math.PI * 2 - Math.PI;
      const missing = bins[b] === 0;
      const px = or.cx + Math.cos(a) * or.r, py = or.cy + Math.sin(a) * or.r;
      if (missing) {
        if (!drawing) { ctx.moveTo(px, py); drawing = true; } else ctx.lineTo(px, py);
      } else drawing = false;
    }
    ctx.stroke();
    ctx.restore();
  }

  // Geometric star-web between signs
  if (profile.outer) {
    drawStarWeb(ctx, profile.outer.cx, profile.outer.cy, profile.outer.r, profile.signs, '#92400e', profile.closed ? 0.62 : 0.34);
  }
  if (opts.starPoly && profile.outer) {
    drawStarPolygonGuide(ctx, profile.outer.cx, profile.outer.cy, opts.starPoly.r, opts.starPoly.sides, '#b45309', 0.58, time);
  }

  // Sigil (either placed or ghost prompt in center if none)
  if (profile.rawSigil) {
    drawSigilSymbol(ctx, profile.rawSigil.kind, profile.rawSigil.x, profile.rawSigil.y, (profile.rawSigil.size || 40), SIGILS[profile.rawSigil.kind].color, true);
  } else if (opts.toolMode === 'sigil' || profile.outer) {
    const cx = profile.outer ? profile.outer.cx : 400, cy = profile.outer ? profile.outer.cy : 400;
    ctx.save();
    ctx.globalAlpha = 0.22 + Math.sin(time * 4) * 0.08;
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Placed signs (raw signs so outside-ring ones show dimmed & clearly marked!)
  for (const s of profile.rawSigns) {
    const active = profile.signs.some((a) => a.id === s.id);
    drawSignSymbol(ctx, s.kind, s.x, s.y, 24, s.angle, s.inverted, opts.selectedSignId === s.id || opts.hoverSignId === s.id, active ? 1 : 0.6);
  }
}

// Draw a cast rune on the trial battlefield (compact world-scale rune around (x,y))
export function drawCastRune(ctx: CanvasRenderingContext2D, profile: SpellProfile, x: number, y: number, scale: number, alpha: number, time: number, progress: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const col = profile.elemColor;
  const baseR = Math.min(210, Math.max(55, (profile.outer ? profile.outer.r : 150) * 0.42)) * profile.sizeScale * scale;

  ctx.shadowColor = col; ctx.shadowBlur = 22;
  ctx.strokeStyle = col;
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, baseR * (0.7 + progress * 0.3), 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, baseR * 0.9 * (0.7 + progress * 0.3), 0, Math.PI * 2); ctx.stroke();

  ctx.rotate(time * 0.9);
  drawRingTicks(ctx, 0, 0, baseR, '#ffffff', 0.75, 0, 28);
  ctx.rotate(-time * 2.1);

  // Inner star polygon
  const n = Math.max(3, Math.min(8, profile.signs.length || (profile.sigil ? 5 : 3)));
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  const step = n >= 5 ? 2 : 1;
  for (let i = 0; i <= n; i++) {
    const a = (((i * step) % n) / n) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * baseR * 0.84, py = Math.sin(a) * baseR * 0.84;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Signs mini keystone marks
  ctx.rotate(time * 1.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sx = Math.cos(a) * baseR * 0.72, sy = Math.sin(a) * baseR * 0.72;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(-time * 1.2 - time * 0.9);

  if (profile.sigil) {
    drawSigilSymbol(ctx, profile.sigil.kind, 0, 0, baseR * 0.3, col, true);
  } else if (profile.pureRingExplosion) {
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath(); ctx.arc(0, 0, baseR * 0.22 * (1 + Math.sin(time * 30) * 0.2), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
