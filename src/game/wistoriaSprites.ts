import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

function makeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx, w: number, h: number) => void) {
  if (scene.textures.exists(key)) return;
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;
  draw(ctx, w, h);
  scene.textures.addCanvas(key, cvs);
}

function poly(ctx: Ctx, pts: number[][], fill: string, stroke = '#0b1020', lw = 3) {
  if (!pts[0]) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p) ctx.lineTo(p[0], p[1]); }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke = '#0b1020', lw = 2.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = '#0b1020', lw = 2.5) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function floorTile(scene: Phaser.Scene, key: string, base: string, alt: string, line: string, accent: string, mode: 'stone' | 'rune' | 'star') {
  makeTex(scene, key, 256, 256, (ctx, w) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, w);
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c < 3; c++) {
        const x = c * 128 + (r % 2) * 64, y = r * 128;
        ctx.fillStyle = (r + c) % 2 === 0 ? alt : base;
        ctx.fillRect(x + 3, y + 3, 122, 122);
        ctx.strokeStyle = line; ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, 122, 122);
        ctx.strokeStyle = accent;
        if (mode === 'rune') {
          ctx.globalAlpha = 0.2; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(x + 64, y + 64, 32, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(x + 64, y + 64, 20, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.beginPath(); ctx.moveTo(x + 64, y + 64);
            ctx.lineTo(x + 64 + Math.cos(a) * 32, y + 64 + Math.sin(a) * 32); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        } else if (mode === 'star') {
          ctx.globalAlpha = 0.18; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 64, y + 30); ctx.lineTo(x + 64, y + 98);
          ctx.moveTo(x + 30, y + 64); ctx.lineTo(x + 98, y + 64);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.fillStyle = accent; ctx.globalAlpha = 0.16;
    for (let i = 0; i < 12; i++) ctx.fillRect(((i * 73) % w), ((i * 47) % w), 3, 3);
    ctx.globalAlpha = 1;
  });
}

function drawWill(ctx: Ctx, bladeColor: string, bladeGlow: boolean) {
  // Ground shadow
  ell(ctx, 88, 186, 42, 10, 'rgba(0,0,0,0.4)', 'none', 0);

  // Flowing dark blue cloak behind shoulders
  poly(ctx, [[54, 84], [26, 122], [20, 170], [46, 176], [62, 144]], '#172554', '#070d1f', 3);
  poly(ctx, [[118, 84], [146, 124], [148, 168], [126, 174], [110, 142]], '#1e3a8a', '#070d1f', 3);
  ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(28, 164); ctx.lineTo(44, 168); ctx.stroke();

  // Boots & legs
  rr(ctx, 68, 142, 15, 36, 4, '#1e293b', '#080c16', 2.5);
  rr(ctx, 96, 142, 15, 36, 4, '#1e293b', '#080c16', 2.5);
  rr(ctx, 64, 172, 21, 12, 3, '#0f172a', '#050810', 2);
  rr(ctx, 94, 172, 21, 12, 3, '#0f172a', '#050810', 2);

  // White & blue academy uniform torso
  poly(ctx, [[62, 88], [114, 88], [120, 136], [56, 136]], '#f1f5f9', '#0f172a', 3);
  poly(ctx, [[74, 90], [102, 90], [98, 128], [78, 128]], '#1d4ed8', '#0f172a', 2);
  // Gold belt & buckle
  rr(ctx, 56, 128, 64, 10, 3, '#78350f', '#1c0f05', 2);
  rr(ctx, 82, 127, 14, 12, 2, '#fbbf24', '#451a03', 2);
  // Shoulder pads
  poly(ctx, [[54, 88], [66, 82], [70, 96], [52, 100]], '#1e40af', '#0f172a', 2.5);
  poly(ctx, [[110, 82], [122, 88], [124, 100], [106, 96]], '#1e40af', '#0f172a', 2.5);

  // Arms
  rr(ctx, 46, 96, 16, 34, 6, '#e2e8f0', '#0f172a', 2.5);
  rr(ctx, 114, 94, 18, 34, 6, '#e2e8f0', '#0f172a', 2.5);
  ell(ctx, 52, 130, 8, 8, '#ffe4d6', '#4a2c2a', 2);
  ell(ctx, 124, 128, 8, 8, '#ffe4d6', '#4a2c2a', 2);

  // Head & spiky black hair
  ell(ctx, 88, 62, 23, 24, '#ffe8dc', '#3b2424', 3);
  // Spiky hair back & crown
  poly(ctx, [
    [64, 70], [58, 50], [48, 44], [60, 38], [56, 24], [72, 28], [78, 16], [88, 26],
    [100, 16], [106, 28], [122, 24], [118, 38], [130, 44], [118, 52], [114, 70],
    [108, 54], [98, 50], [92, 56], [84, 48], [76, 56], [68, 52],
  ], '#18181b', '#050508', 3);
  // Hair sheen
  ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(72, 32); ctx.lineTo(78, 24); ctx.moveTo(98, 28); ctx.lineTo(104, 36); ctx.stroke();

  // Eyes (sharp blue-grey)
  ell(ctx, 79, 65, 4.2, 5, '#2563eb', '#0f172a', 1.5);
  ell(ctx, 97, 65, 4.2, 5, '#2563eb', '#0f172a', 1.5);
  ell(ctx, 78.4, 63.4, 1.4, 1.8, '#ffffff', 'none', 0);
  ell(ctx, 96.4, 63.4, 1.4, 1.8, '#ffffff', 'none', 0);
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(73, 58); ctx.lineTo(83, 60); ctx.moveTo(103, 58); ctx.lineTo(93, 60); ctx.stroke();
  ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(84, 78); ctx.lineTo(92, 78); ctx.stroke();

  // Greatsword (held forward-right, diagonal)
  ctx.save();
  ctx.translate(124, 124);
  ctx.rotate(-0.52);
  if (bladeGlow) {
    ctx.shadowColor = bladeColor; ctx.shadowBlur = 22;
    poly(ctx, [[-10, -4], [96, -9], [124, 0], [96, 9], [-10, 4]], bladeColor, bladeColor, 5);
    ctx.shadowBlur = 0;
  }
  // Hilt & pommel
  rr(ctx, -28, -4, 22, 8, 3, '#3f3f46', '#09090b', 2);
  ell(ctx, -30, 0, 6, 6, '#d4af37', '#451a03', 2);
  // Crossguard
  poly(ctx, [[-8, -20], [2, -22], [6, -6], [6, 6], [2, 22], [-8, 20], [-4, 6], [-4, -6]], '#eab308', '#451a03', 2.2);
  // Blade body
  const grad = ctx.createLinearGradient(6, -8, 6, 8);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, bladeGlow ? bladeColor : '#cbd5e1');
  grad.addColorStop(1, '#94a3b8');
  poly(ctx, [[6, -7], [102, -6], [118, 0], [102, 6], [6, 7]], grad as unknown as string, '#1e293b', 2);
  // Fix gradient fill manually (poly expects string; use ctx directly)
  ctx.beginPath(); ctx.moveTo(6, -7); ctx.lineTo(102, -6); ctx.lineTo(118, 0); ctx.lineTo(102, 6); ctx.lineTo(6, 7); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
  // Fullered glow line
  ctx.strokeStyle = bladeGlow ? '#ffffff' : '#f8fafc'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(104, 0); ctx.stroke();
  ctx.restore();
}

export function generateWistoriaSprites(scene: Phaser.Scene) {
  makeTex(scene, 'npc_will', 184, 200, (ctx) => drawWill(ctx, '#cbd5e1', false));
  makeTex(scene, 'npc_will_anemo', 184, 200, (ctx) => drawWill(ctx, '#2dd4bf', true));
  makeTex(scene, 'npc_will_electro', 184, 200, (ctx) => drawWill(ctx, '#c084fc', true));
  makeTex(scene, 'npc_will_cryo', 184, 200, (ctx) => drawWill(ctx, '#67e8f9', true));

  makeTex(scene, 'npc_elfaria', 184, 210, (ctx) => {
    ell(ctx, 92, 198, 44, 10, 'rgba(0,0,0,0.38)', 'none', 0);
    // Long flowing silver hair behind
    poly(ctx, [[64, 52], [44, 92], [34, 168], [54, 186], [66, 142], [120, 142], [132, 186], [150, 164], [136, 90], [120, 52]], '#dbeafe', '#1e3a5f', 2.8);
    // Dress layers
    poly(ctx, [[68, 92], [116, 92], [140, 184], [92, 194], [44, 184]], '#e0f2fe', '#1e3a8a', 2.8);
    poly(ctx, [[76, 96], [108, 96], [120, 180], [92, 188], [64, 180]], '#ffffff', '#93c5fd', 1.8);
    // Gold/ice trims
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(52, 178); ctx.quadraticCurveTo(92, 190, 132, 178); ctx.stroke();
    // Bodice
    poly(ctx, [[70, 86], [114, 86], [110, 122], [74, 122]], '#93c5fd', '#1e3a8a', 2.4);
    ell(ctx, 92, 104, 6, 7, '#22d3ee', '#0e7490', 1.5);
    // Cape / sleeves
    poly(ctx, [[62, 90], [36, 124], [44, 150], [68, 124]], '#bae6fd', '#1e3a8a', 2.4);
    poly(ctx, [[122, 90], [146, 118], [138, 142], [118, 120]], '#bae6fd', '#1e3a8a', 2.4);
    // Face
    ell(ctx, 92, 62, 22, 24, '#fff1e6', '#475569', 2.6);
    ell(ctx, 83, 64, 4, 5.2, '#0284c7', '#082f49', 1.2);
    ell(ctx, 101, 64, 4, 5.2, '#0284c7', '#082f49', 1.2);
    ell(ctx, 82.2, 62.2, 1.4, 1.8, '#ffffff', 'none', 0);
    ell(ctx, 100.2, 62.2, 1.4, 1.8, '#ffffff', 'none', 0);
    // Bangs
    poly(ctx, [[70, 66], [68, 42], [80, 34], [92, 32], [106, 35], [116, 44], [114, 66], [106, 50], [100, 58], [92, 48], [84, 58], [76, 50]], '#f1f5f9', '#1e3a5f', 2.6);
    ctx.strokeStyle = '#be185d'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(92, 75, 4, 0.2, Math.PI - 0.2); ctx.stroke();
    // Ice crystal crown
    poly(ctx, [[72, 40], [74, 22], [83, 32], [92, 12], [101, 32], [110, 22], [112, 40]], '#67e8f9', '#0369a1', 2.2);
    ell(ctx, 92, 34, 3.5, 3.5, '#e0f2fe', '#0369a1', 1);
    // Crystal staff in right hand
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(152, 190); ctx.lineTo(150, 50); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(152, 190); ctx.lineTo(150, 50); ctx.stroke();
    poly(ctx, [[150, 20], [164, 44], [150, 66], [136, 44]], '#22d3ee', '#0e7490', 2.2);
    poly(ctx, [[150, 28], [158, 44], [150, 58], [143, 44]], '#ecfeff', 'none', 0);
  });

  makeTex(scene, 'boss_edwalth', 280, 300, (ctx) => {
    ell(ctx, 140, 284, 66, 12, 'rgba(0,0,0,0.42)', 'none', 0);
    // Golden lightning aura ring
    ctx.strokeStyle = 'rgba(250,204,21,0.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(140, 140, 118, 0, Math.PI * 2); ctx.stroke();
    // Flowing black cape
    poly(ctx, [[86, 80], [38, 150], [24, 262], [86, 250], [140, 264], [196, 250], [256, 262], [242, 150], [194, 80]], '#111827', '#030712', 4);
    poly(ctx, [[86, 80], [50, 250], [86, 244], [96, 110]], '#1f2937', 'none', 0);
    // Gold trim on cape
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 152); ctx.lineTo(28, 254); ctx.moveTo(240, 152); ctx.lineTo(252, 254); ctx.stroke();
    // Legs & high boots
    rr(ctx, 114, 210, 20, 58, 4, '#18181b', '#030712', 3);
    rr(ctx, 148, 210, 20, 58, 4, '#18181b', '#030712', 3);
    // Ornate black & gold coat
    poly(ctx, [[100, 88], [180, 88], [192, 200], [152, 224], [128, 224], [88, 200]], '#1c1917', '#030712', 3.5);
    poly(ctx, [[130, 92], [150, 92], [154, 210], [140, 220], [126, 210]], '#292524', '#eab308', 2.2);
    // Gold buttons & trim
    ctx.fillStyle = '#facc15';
    for (let y = 108; y <= 184; y += 18) { ctx.beginPath(); ctx.arc(134, y, 3.2, 0, Math.PI * 2); ctx.arc(146, y, 3.2, 0, Math.PI * 2); ctx.fill(); }
    // Epaulettes (gold)
    poly(ctx, [[82, 88], [106, 78], [110, 96], [84, 106]], '#fbbf24', '#451a03', 2.5);
    poly(ctx, [[174, 78], [198, 88], [196, 106], [170, 96]], '#fbbf24', '#451a03', 2.5);
    // High collar
    poly(ctx, [[112, 90], [110, 66], [128, 80], [140, 84], [152, 80], [170, 66], [168, 90]], '#292524', '#eab308', 2.4);
    // Face & long silver hair
    ell(ctx, 140, 58, 22, 25, '#fde8d7', '#292524', 2.8);
    poly(ctx, [[116, 62], [112, 34], [126, 22], [144, 20], [162, 26], [168, 44], [164, 82], [154, 78], [156, 52], [146, 40], [136, 52], [126, 44], [122, 76], [116, 82]], '#e5e7eb', '#1f2937', 2.6);
    ell(ctx, 131, 60, 4, 4.6, '#eab308', '#451a03', 1.2);
    ell(ctx, 149, 60, 4, 4.6, '#eab308', '#451a03', 1.2);
    ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(124, 53); ctx.lineTo(135, 55); ctx.moveTo(156, 53); ctx.lineTo(145, 55); ctx.stroke();
    // Thunder spear held diagonally to the right
    ctx.save();
    ctx.translate(192, 130); ctx.rotate(-0.85);
    ctx.shadowColor = '#facc15'; ctx.shadowBlur = 18;
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(120, 0); ctx.stroke();
    poly(ctx, [[110, -12], [148, 0], [110, 12], [118, 0]], '#fde047', '#b45309', 2.2);
    ctx.shadowBlur = 0;
    ctx.restore();
    // Electric arcs
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
    for (const [x, y] of [[60, 120], [220, 110], [80, 200], [214, 210]]) {
      ctx.beginPath(); ctx.moveTo(x - 14, y - 12); ctx.lineTo(x, y); ctx.lineTo(x - 8, y + 4); ctx.lineTo(x + 12, y + 18); ctx.stroke();
    }
  });

  makeTex(scene, 'boss_azdaha', 300, 320, (ctx) => {
    ell(ctx, 150, 300, 78, 13, 'rgba(0,0,0,0.5)', 'none', 0);
    // 4 spectral greatswords fanning behind back (魔剑翼)
    const blades = [
      [72, 148, 26, 24, -0.72], [92, 134, 58, 12, -0.42],
      [228, 148, 274, 24, 0.72], [208, 134, 242, 12, 0.42],
    ];
    for (const b of blades) {
      const [hx, hy, tx, ty] = b as number[];
      if (hx === undefined || hy === undefined || tx === undefined || ty === undefined) continue;
      ctx.save();
      ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 16;
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#f5d0fe'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();
    }
    // Tattered purple cape
    poly(ctx, [[96, 96], [42, 176], [24, 286], [68, 272], [96, 292], [134, 278], [168, 292], [204, 272], [276, 286], [258, 176], [204, 96]], '#2e1065', '#0f0524', 4);
    // Obsidian armor legs
    poly(ctx, [[112, 196], [138, 196], [132, 288], [104, 288]], '#18181b', '#050508', 3.2);
    poly(ctx, [[162, 196], [188, 196], [196, 288], [168, 288]], '#18181b', '#050508', 3.2);
    // Torso obsidian armor
    poly(ctx, [[102, 92], [198, 92], [210, 170], [182, 212], [118, 212], [90, 170]], '#1f1b2e', '#050508', 4);
    // Chest arcane core
    ctx.save(); ctx.shadowColor = '#d946ef'; ctx.shadowBlur = 20;
    poly(ctx, [[150, 118], [172, 146], [150, 178], [128, 146]], '#e879f9', '#4a044e', 2.5);
    ctx.restore();
    // Spiked pauldrons
    poly(ctx, [[74, 96], [52, 56], [88, 72], [112, 86], [100, 112]], '#2b2440', '#050508', 3.5);
    poly(ctx, [[226, 96], [248, 56], [212, 72], [188, 86], [200, 112]], '#2b2440', '#050508', 3.5);
    // Horned crown helmet
    poly(ctx, [[122, 74], [108, 28], [128, 48], [138, 30], [150, 20], [162, 30], [172, 48], [192, 28], [178, 74]], '#312e81', '#050508', 3.2);
    ell(ctx, 150, 72, 24, 20, '#1e1b4b', '#050508', 3);
    // Glowing eyes
    ctx.save(); ctx.shadowColor = '#f0abfc'; ctx.shadowBlur = 12;
    poly(ctx, [[130, 70], [144, 74], [132, 79]], '#f0abfc', 'none', 0);
    poly(ctx, [[170, 70], [156, 74], [168, 79]], '#f0abfc', 'none', 0);
    ctx.restore();
    // Giant abyss greatsword held right
    ctx.save();
    ctx.translate(216, 168); ctx.rotate(-0.35);
    ctx.shadowColor = '#a855f7'; ctx.shadowBlur = 22;
    poly(ctx, [[-36, -6], [-6, -6], [-6, 6], [-36, 6]], '#3f3f46', '#09090b', 2.5);
    poly(ctx, [[-6, -26], [10, -30], [16, -8], [16, 8], [10, 30], [-6, 26]], '#a855f7', '#2e1065', 2.5);
    poly(ctx, [[16, -14], [126, -12], [148, 0], [126, 14], [16, 14]], '#1e1b4b', '#4c1d95', 3);
    ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(126, 0); ctx.stroke();
    ctx.restore();
  });

  makeTex(scene, 'pr_lance_gold', 100, 24, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(250,204,21,0.05)');
    g.addColorStop(0.45, 'rgba(250,204,21,0.85)');
    g.addColorStop(1, '#ffffff');
    poly(ctx, [[2, h / 2], [62, 4], [w - 2, h / 2], [62, h - 4]], g as unknown as string, '#b45309', 1.5);
    ctx.beginPath(); ctx.moveTo(2, h / 2); ctx.lineTo(62, 4); ctx.lineTo(w - 2, h / 2); ctx.lineTo(62, h - 4); ctx.closePath();
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.5; ctx.stroke();
  });

  floorTile(scene, 'floor_wistoria_0', '#16233d', '#1c2d4f', '#0d1526', '#fbbf24', 'rune');
  floorTile(scene, 'floor_wistoria_1', '#1e1b38', '#27234a', '#100d20', '#f59e0b', 'rune');
  floorTile(scene, 'floor_wistoria_2', '#140f24', '#1d1633', '#090612', '#c084fc', 'star');
}
