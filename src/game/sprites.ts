import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

function makeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx, w: number, h: number) => void) {
  if (scene.textures.exists(key)) return;
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext('2d')!;
  draw(ctx, w, h);
  scene.textures.addCanvas(key, cvs);
}

function poly(ctx: Ctx, pts: number[][], fill: string, stroke = '#17131f', lw = 3) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke = '#17131f', lw = 2.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function generateSprites(scene: Phaser.Scene) {
  // Soft glow sprite
  makeTex(scene, 'fx_glow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  // Magic circle with runes
  makeTex(scene, 'fx_circle', 512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    const ring = (r: number, lw: number, dash?: number[]) => {
      ctx.beginPath();
      ctx.setLineDash(dash || []);
      ctx.lineWidth = lw;
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    ring(238, 4);
    ring(226, 2);
    ring(192, 2, [10, 8]);
    ring(166, 3);
    ring(98, 2);
    // Hexagram
    ctx.lineWidth = 3;
    for (let tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i * 2 * Math.PI) / 3 + tri * (Math.PI / 3) - Math.PI / 2;
        const x = c + Math.cos(a) * 166;
        const y = c + Math.sin(a) * 166;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Rune characters around outer ring
    const runes = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.translate(c + Math.cos(a) * 207, c + Math.sin(a) * 207);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(runes[i % runes.length], 0, 0);
      ctx.restore();
    }
  });

  // Hexagonal shield texture
  makeTex(scene, 'fx_hex', 256, 256, (ctx, w) => {
    const c = w / 2;
    const hex = (x: number, y: number, r: number, fill: string | null, lw: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.lineWidth = lw;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    };
    hex(c, c, 112, 'rgba(255,255,255,0.12)', 4);
    for (let row = -2; row <= 2; row++) {
      for (let col = -2; col <= 2; col++) {
        const x = c + col * 36 + (row % 2 ? 18 : 0);
        const y = c + row * 31;
        if (Math.hypot(x - c, y - c) < 84) hex(x, y, 19, 'rgba(255,255,255,0.07)', 1.6);
      }
    }
  });

  // Projectiles & pickups
  makeTex(scene, 'pr_star', 64, 64, (ctx, w) => {
    const c = w / 2;
    const g = ctx.createRadialGradient(c, c, 2, c, c, 30);
    g.addColorStop(0, 'rgba(255,235,160,0.9)');
    g.addColorStop(1, 'rgba(255,200,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, w);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 20 : 8.5;
      const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffd23f';
    ctx.fill();
    ctx.strokeStyle = '#fff6d6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ell(ctx, c - 2, c - 2, 4, 4, '#ffffff', 'none', 0);
  });

  makeTex(scene, 'pr_zolt', 96, 40, (ctx, w, h) => {
    const g = ctx.createLinearGradient(4, 0, w - 4, 0);
    g.addColorStop(0, 'rgba(94,234,212,0)');
    g.addColorStop(0.4, 'rgba(56,189,248,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(2, h / 2);
    ctx.quadraticCurveTo(w * 0.5, 2, w - 4, h / 2);
    ctx.quadraticCurveTo(w * 0.5, h - 2, 2, h / 2);
    ctx.fill();
    ell(ctx, w - 20, h / 2, 13, 6, '#ffffff', 'none', 0);
  });

  makeTex(scene, 'pr_orb', 44, 44, (ctx, w) => {
    const c = w / 2;
    const g = ctx.createRadialGradient(c - 4, c - 4, 2, c, c, 19);
    g.addColorStop(0, '#f5d0fe');
    g.addColorStop(0.45, '#c084fc');
    g.addColorStop(1, '#6b21a8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(c, c, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 3; ctx.stroke();
    ell(ctx, c - 5, c - 6, 4, 3, 'rgba(255,255,255,0.85)', 'none', 0);
  });

  makeTex(scene, 'pr_crescent', 56, 56, (ctx, w) => {
    const c = w / 2;
    ctx.beginPath();
    ctx.arc(c, c, 22, -1.1, 1.1, false);
    ctx.arc(c + 10, c, 19, 1.05, -1.05, true);
    ctx.closePath();
    ctx.fillStyle = '#e879f9';
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  makeTex(scene, 'pr_coin', 40, 40, (ctx, w) => {
    const c = w / 2;
    ell(ctx, c, c, 16, 16, '#d69900', '#5c3d08', 3);
    ell(ctx, c, c, 12, 12, '#f5c542', '#b87b0d', 1.5);
    ctx.fillStyle = '#8a5a0b';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const r = i % 2 === 0 ? 8 : 3.5;
      if (i === 0) ctx.moveTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      else ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
  });

  makeTex(scene, 'pr_gem', 36, 44, (ctx, w, h) => {
    poly(ctx, [[w / 2, 3], [w - 5, h * 0.36], [w / 2, h - 3], [5, h * 0.36]], '#67e8f9', '#0e7490', 2.5);
    poly(ctx, [[w / 2, 3], [w - 5, h * 0.36], [w / 2, h * 0.5]], '#a5f3fc', 'none', 0);
  });

  makeTex(scene, 'pr_potion', 48, 56, (ctx, w, h) => {
    ctx.fillStyle = '#c4a078';
    ctx.fillRect(w / 2 - 6, 6, 12, 10);
    ctx.strokeStyle = '#17131f'; ctx.lineWidth = 2.5; ctx.strokeRect(w / 2 - 6, 6, 12, 10);
    ctx.beginPath();
    ctx.moveTo(w / 2 - 8, 16); ctx.lineTo(w / 2 - 16, 30);
    ctx.arc(w / 2, 34, 16, Math.PI * 0.85, Math.PI * 0.15, false);
    ctx.lineTo(w / 2 + 8, 16); ctx.closePath();
    ctx.fillStyle = 'rgba(248,113,113,0.92)'; ctx.fill(); ctx.stroke();
    ell(ctx, w / 2 - 6, 32, 4, 7, 'rgba(255,255,255,0.6)', 'none', 0);
  });

  makeTex(scene, 'spr_chest', 112, 96, (ctx, w, h) => {
    ctx.fillStyle = '#7c4a21';
    ctx.fillRect(14, 42, 84, 40);
    ctx.strokeStyle = '#1d1209'; ctx.lineWidth = 4; ctx.strokeRect(14, 42, 84, 40);
    ctx.beginPath();
    ctx.roundRect(12, 18, 88, 28, [10, 10, 2, 2]);
    ctx.fillStyle = '#9a5d2b'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d69900';
    ctx.fillRect(24, 18, 8, 64); ctx.fillRect(80, 18, 8, 64);
    ctx.strokeStyle = '#5c3d08'; ctx.lineWidth = 2;
    ctx.strokeRect(24, 18, 8, 64); ctx.strokeRect(80, 18, 8, 64);
    ctx.fillStyle = '#f5c542';
    ctx.fillRect(w / 2 - 10, 38, 20, 24);
    ctx.strokeStyle = '#3f2907'; ctx.strokeRect(w / 2 - 10, 38, 20, 24);
    ctx.fillStyle = '#2c1a06';
    ctx.beginPath(); ctx.arc(w / 2, 48, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(w / 2 - 1.5, 48, 3, 7);
  });

  makeTex(scene, 'spr_mimic', 120, 110, (ctx, w) => {
    // Lower base
    poly(ctx, [[14, 58], [106, 58], [102, 96], [18, 96]], '#6e3f1c', '#160d06', 4);
    // Tongue
    ctx.beginPath();
    ctx.moveTo(54, 62); ctx.quadraticCurveTo(40, 86, 66, 88); ctx.quadraticCurveTo(78, 84, 66, 62);
    ctx.fillStyle = '#ef4444'; ctx.fill(); ctx.stroke();
    // Teeth lower
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 7; i++) {
      const x = 22 + i * 12;
      poly(ctx, [[x, 60], [x + 10, 60], [x + 5, 47]], '#f8fafc', '#1c1917', 1.5);
    }
    // Upper lid
    poly(ctx, [[12, 42], [20, 18], [100, 18], [108, 42]], '#8b4f24', '#160d06', 4);
    // Teeth upper
    for (let i = 0; i < 8; i++) {
      const x = 16 + i * 11.5;
      poly(ctx, [[x, 41], [x + 10, 41], [x + 5, 56]], '#ffffff', '#1c1917', 1.5);
    }
    // Angry eyes on lid
    ell(ctx, 40, 30, 7, 6, '#fde047', '#17131f', 2);
    ell(ctx, 80, 30, 7, 6, '#fde047', '#17131f', 2);
    ctx.fillStyle = '#17131f';
    ctx.fillRect(38, 27, 4, 7); ctx.fillRect(78, 27, 4, 7);
    // Gold trim
    ctx.fillStyle = '#d69900'; ctx.fillRect(56, 74, 10, 14);
  });

  // Elaina character sprite (front 3/4 view, broom & wand)
  makeTex(scene, 'spr_elaina', 160, 184, (ctx) => {
    // Soft shadow on ground
    ell(ctx, 80, 168, 36, 9, 'rgba(0,0,0,0.35)', 'none', 0);
    // Broom diagonal behind
    ctx.save();
    ctx.translate(80, 120); ctx.rotate(-0.35);
    ctx.fillStyle = '#8b5a2b'; ctx.fillRect(-76, 26, 130, 7);
    ctx.strokeStyle = '#2b1a0c'; ctx.lineWidth = 2.5; ctx.strokeRect(-76, 26, 130, 7);
    poly(ctx, [[-72, 22], [-98, 16], [-102, 44], [-72, 36]], '#d6a759', '#2b1a0c', 2.5);
    ctx.restore();

    // Flowing back hair
    poly(ctx, [[52, 52], [34, 86], [26, 128], [52, 120], [110, 124], [126, 88], [108, 52]], '#dfe3ee', '#3a3550', 3);
    poly(ctx, [[46, 72], [34, 112], [54, 106]], '#b9b2d6', 'none', 0);

    // Black robe / cape
    poly(ctx, [[56, 96], [42, 154], [118, 154], [104, 96]], '#1e1b26', '#120f18', 3.5);
    poly(ctx, [[68, 102], [62, 150], [96, 150], [92, 102]], '#2f2b3d', 'none', 0);
    // Gold hem
    ctx.fillStyle = '#d69900'; ctx.fillRect(46, 147, 68, 4);
    // White collar
    poly(ctx, [[66, 90], [80, 106], [94, 90]], '#f8fafc', '#3a3550', 2);
    // Star brooch
    ctx.fillStyle = '#f0b929';
    ctx.beginPath(); ctx.arc(80, 112, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c4a03'; ctx.lineWidth = 1.5; ctx.stroke();

    // Face
    ell(ctx, 80, 68, 22, 23, '#ffe4d1', '#3a2b33', 3);
    // Hair bangs
    poly(ctx, [[58, 64], [60, 48], [100, 46], [102, 64], [92, 56], [84, 66], [76, 56], [66, 64]], '#eceef6', '#3a3550', 2.5);
    // Eyes (violet)
    ell(ctx, 71, 71, 4.5, 6, '#7c3aed', '#2e1065', 1.5);
    ell(ctx, 90, 71, 4.5, 6, '#7c3aed', '#2e1065', 1.5);
    ell(ctx, 70, 69, 1.8, 2.2, '#ffffff', 'none', 0);
    ell(ctx, 89, 69, 1.8, 2.2, '#ffffff', 'none', 0);
    // Blush & smile
    ell(ctx, 65, 78, 4.5, 2.5, 'rgba(244,114,182,0.45)', 'none', 0);
    ell(ctx, 95, 78, 4.5, 2.5, 'rgba(244,114,182,0.45)', 'none', 0);
    ctx.strokeStyle = '#7c3f46'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(80, 79, 4, 0.1, Math.PI - 0.1); ctx.stroke();

    // Witch hat (wide brim + crooked cone + lavender band + rose)
    poly(ctx, [[46, 50], [62, 12], [82, 2], [114, 18], [100, 26], [110, 50]], '#221e2c', '#0d0b12', 3.5);
    poly(ctx, [[50, 45], [106, 45], [109, 51], [47, 51]], '#9f8ac4', '#2c243f', 2);
    ell(ctx, 42, 53, 44, 11, '#1d1926', '#0d0b12', 3.5);
    // Rose on hat left
    ell(ctx, 58, 44, 8, 8, '#a64d68', '#3f1d2b', 2);
    ell(ctx, 58, 44, 4, 4, '#d4829b', 'none', 0);

    // Wand in right hand with star tip
    ctx.strokeStyle = '#7c5230'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(104, 118); ctx.lineTo(138, 88); ctx.stroke();
    ell(ctx, 104, 118, 8, 8, '#1e1b26', '#0d0b12', 2);
    ell(ctx, 140, 86, 8, 8, '#fde047', '#a16207', 2);
  });

  // Frieren character sprite
  makeTex(scene, 'spr_frieren', 168, 186, (ctx) => {
    ell(ctx, 84, 170, 34, 9, 'rgba(0,0,0,0.35)', 'none', 0);
    // Twin-tails behind
    poly(ctx, [[58, 52], [36, 62], [26, 118], [40, 142], [50, 104]], '#eef2f7', '#475569', 3);
    poly(ctx, [[110, 52], [132, 62], [142, 118], [128, 142], [118, 104]], '#eef2f7', '#475569', 3);
    ell(ctx, 53, 55, 6, 7, '#1e293b', '#0f172a', 1.5);
    ell(ctx, 115, 55, 6, 7, '#1e293b', '#0f172a', 1.5);

    // Robe back skirt
    poly(ctx, [[62, 98], [44, 158], [124, 158], [106, 98]], '#e2e8f0', '#475569', 3);
    poly(ctx, [[72, 100], [64, 156], [104, 156], [96, 100]], '#3b6ea5', '#1e3a5f', 2.5);
    // Gold trim
    ctx.fillStyle = '#eab308'; ctx.fillRect(48, 152, 72, 4);
    // Coat capelet shoulders
    poly(ctx, [[58, 92], [110, 92], [116, 112], [52, 112]], '#f8fafc', '#475569', 3);
    ell(ctx, 60, 96, 5, 5, '#eab308', '#78350f', 1.5);
    ell(ctx, 108, 96, 5, 5, '#eab308', '#78350f', 1.5);

    // Elf ears (long horizontal)
    poly(ctx, [[60, 68], [30, 62], [58, 78]], '#ffe4d1', '#7c5c4c', 2.5);
    poly(ctx, [[108, 68], [138, 62], [110, 78]], '#ffe4d1', '#7c5c4c', 2.5);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(34, 68, 3, 7); ctx.fillRect(131, 68, 3, 7);

    // Face
    ell(ctx, 84, 68, 21, 22, '#ffe8d8', '#475569', 3);
    // Bangs & crown
    poly(ctx, [[63, 62], [66, 46], [102, 46], [105, 62], [95, 54], [88, 63], [81, 54], [73, 63]], '#f1f5f9', '#475569', 2.5);
    // Calm green eyes
    ell(ctx, 76, 70, 4.2, 5.5, '#16a34a', '#14532d', 1.5);
    ell(ctx, 92, 70, 4.2, 5.5, '#16a34a', '#14532d', 1.5);
    ell(ctx, 75, 68, 1.6, 2, '#ffffff', 'none', 0);
    ell(ctx, 91, 68, 1.6, 2, '#ffffff', 'none', 0);
    // Calm mouth
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(81, 80); ctx.lineTo(87, 80); ctx.stroke();

    // Staff on right with crescent ring & glowing crystal
    ctx.strokeStyle = '#7c5230'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(130, 158); ctx.lineTo(144, 32); ctx.stroke();
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(145, 26, 14, 0.35, Math.PI * 2 - 0.35); ctx.stroke();
    ell(ctx, 145, 26, 7, 9, '#5eead4', '#0f766e', 2);
  });

  // Enemies
  makeTex(scene, 'ene_slime', 96, 88, (ctx, w) => {
    ctx.beginPath();
    ctx.moveTo(14, 74);
    ctx.quadraticCurveTo(8, 24, w / 2, 18);
    ctx.quadraticCurveTo(w - 8, 24, w - 14, 74);
    ctx.quadraticCurveTo(w / 2, 82, 14, 74);
    ctx.fillStyle = '#34d399'; ctx.fill();
    ctx.strokeStyle = '#065f46'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.ellipse(34, 38, 10, 6, -0.4, 0, Math.PI * 2); ctx.fill();
    ell(ctx, 38, 54, 4.5, 6, '#064e3b', 'none', 0);
    ell(ctx, 58, 54, 4.5, 6, '#064e3b', 'none', 0);
    // Droplets on head
    poly(ctx, [[w / 2, 6], [w / 2 - 6, 18], [w / 2 + 6, 18]], '#6ee7b7', '#065f46', 2);
  });

  makeTex(scene, 'ene_imp', 96, 104, (ctx, w) => {
    // Wings
    poly(ctx, [[26, 50], [4, 24], [10, 62], [24, 68]], '#7e22ce', '#2e1065', 3);
    poly(ctx, [[70, 50], [92, 24], [86, 62], [72, 68]], '#7e22ce', '#2e1065', 3);
    // Horns
    poly(ctx, [[34, 30], [26, 8], [44, 24]], '#e9d5ff', '#2e1065', 2);
    poly(ctx, [[62, 30], [70, 8], [52, 24]], '#e9d5ff', '#2e1065', 2);
    // Body
    ell(ctx, w / 2, 58, 24, 28, '#9333ea', '#2e1065', 4);
    ell(ctx, w / 2, 38, 20, 18, '#a855f7', '#2e1065', 3);
    ell(ctx, 40, 38, 4.5, 4, '#fde047', 'none', 0);
    ell(ctx, 56, 38, 4.5, 4, '#fde047', 'none', 0);
    ctx.strokeStyle = '#2e1065'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(40, 47); ctx.lineTo(56, 47); ctx.stroke();
  });

  makeTex(scene, 'ene_skel', 100, 116, (ctx) => {
    // Cloak
    poly(ctx, [[32, 46], [22, 102], [78, 102], [68, 46]], '#7f1d1d', '#450a0a', 3);
    // Skull head
    ell(ctx, 50, 34, 19, 20, '#f1f5f9', '#334155', 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(40, 52, 20, 6);
    ell(ctx, 43, 34, 5, 6, '#0f172a', 'none', 0);
    ell(ctx, 57, 34, 5, 6, '#0f172a', 'none', 0);
    ell(ctx, 43, 34, 2, 2, '#ef4444', 'none', 0);
    ell(ctx, 57, 34, 2, 2, '#ef4444', 'none', 0);
    // Sword
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(76, 66); ctx.lineTo(96, 26); ctx.stroke();
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(70, 58); ctx.lineTo(84, 64); ctx.stroke();
    // Shield small
    ell(ctx, 26, 72, 13, 18, '#64748b', '#1e293b', 3);
  });

  makeTex(scene, 'ene_garg', 116, 108, (ctx) => {
    poly(ctx, [[38, 46], [2, 16], [10, 66], [32, 70]], '#64748b', '#1e293b', 3.5);
    poly(ctx, [[78, 46], [114, 16], [106, 66], [84, 70]], '#64748b', '#1e293b', 3.5);
    ell(ctx, 58, 60, 26, 28, '#94a3b8', '#334155', 4);
    ell(ctx, 58, 38, 22, 20, '#cbd5e1', '#334155', 3.5);
    poly(ctx, [[42, 24], [38, 8], [50, 20]], '#94a3b8', '#334155', 2);
    poly(ctx, [[74, 24], [78, 8], [66, 20]], '#94a3b8', '#334155', 2);
    ell(ctx, 50, 38, 4.5, 4, '#fb923c', 'none', 0);
    ell(ctx, 66, 38, 4.5, 4, '#fb923c', 'none', 0);
    poly(ctx, [[50, 50], [54, 58], [58, 50]], '#f8fafc', '#334155', 1);
  });

  makeTex(scene, 'ene_shield', 124, 128, (ctx) => {
    // Knight body behind shield
    ell(ctx, 56, 56, 26, 32, '#4c1d95', '#1e1b4b', 3);
    ell(ctx, 56, 30, 20, 20, '#6d28d9', '#1e1b4b', 3);
    poly(ctx, [[40, 20], [34, 2], [50, 14]], '#c4b5fd', '#1e1b4b', 2);
    poly(ctx, [[72, 20], [78, 2], [62, 14]], '#c4b5fd', '#1e1b4b', 2);
    ell(ctx, 50, 30, 4, 4, '#fb7185', 'none', 0);
    // Big tower shield on front-right
    poly(ctx, [[58, 34], [112, 40], [108, 98], [84, 116], [60, 98]], '#94a3b8', '#1e293b', 4);
    poly(ctx, [[66, 44], [104, 48], [100, 92], [84, 104], [68, 92]], '#475569', '#1e293b', 2);
    ctx.fillStyle = '#d69900';
    ctx.fillRect(80, 48, 8, 52);
  });

  // Bosses
  makeTex(scene, 'boss_mimic', 230, 200, (ctx, w) => {
    ctx.save();
    ctx.scale(1.9, 1.9);
    ctx.drawImage(scene.textures.get('spr_mimic').getSourceImage() as HTMLCanvasElement, 0, 0);
    ctx.restore();
    // Golden crown on top
    poly(ctx, [[72, 34], [68, 4], [90, 20], [115, -6 + 12], [140, 20], [162, 4], [158, 34]], '#f5c542', '#78350f', 4);
    ell(ctx, 115, 24, 6, 6, '#ef4444', '#7f1d1d', 2);
  });

  makeTex(scene, 'boss_general', 220, 240, (ctx) => {
    // Cape
    poly(ctx, [[60, 72], [20, 214], [200, 214], [160, 72]], '#7f1d1d', '#450a0a', 5);
    // Big body armor
    poly(ctx, [[68, 80], [152, 80], [168, 180], [52, 180]], '#374151', '#111827', 5);
    poly(ctx, [[80, 90], [140, 90], [146, 150], [74, 150]], '#991b1b', '#450a0a', 3);
    // Shoulder pauldrons with spikes
    ell(ctx, 56, 92, 26, 24, '#52525b', '#18181b', 4);
    ell(ctx, 164, 92, 26, 24, '#52525b', '#18181b', 4);
    // Horned helm
    poly(ctx, [[80, 68], [66, 8], [96, 50]], '#e5e7eb', '#27272a', 4);
    poly(ctx, [[140, 68], [154, 8], [124, 50]], '#e5e7eb', '#27272a', 4);
    ell(ctx, 110, 66, 34, 32, '#1f2937', '#111827', 4);
    // Glowing visor eyes
    poly(ctx, [[88, 62], [104, 66], [102, 72], [88, 68]], '#ef4444', 'none', 0);
    poly(ctx, [[132, 62], [116, 66], [118, 72], [132, 68]], '#ef4444', 'none', 0);
    // Giant greatsword
    poly(ctx, [[162, 180], [176, 180], [206, 56], [190, 40], [168, 156]], '#cbd5e1', '#1e293b', 4);
    ctx.fillStyle = '#d69900'; ctx.fillRect(156, 160, 38, 12);
  });

  makeTex(scene, 'boss_aura', 220, 260, (ctx) => {
    // Shadow glow under boss
    ell(ctx, 110, 240, 58, 12, 'rgba(232,121,249,0.18)', 'none', 0);
    // Dark violet gown skirt
    poly(ctx, [[88, 108], [44, 236], [176, 236], [132, 108]], '#2b1038', '#12051c', 4);
    // Gown center royal panel & gold hem
    poly(ctx, [[100, 112], [80, 232], [140, 232], [120, 112]], '#5b1b78', '#3b0764', 2);
    ctx.fillStyle = '#d69900'; ctx.fillRect(60, 228, 100, 5);
    // Back hair crown
    ell(ctx, 110, 74, 34, 32, '#c4b5fd', '#4c1d95', 3);
    // Two side hair curtains leaving bodice visible
    poly(ctx, [[80, 56], [60, 108], [66, 204], [88, 166], [92, 96]], '#d8b4fe', '#4c1d95', 3);
    poly(ctx, [[140, 56], [160, 108], [154, 204], [132, 166], [128, 96]], '#d8b4fe', '#4c1d95', 3);
    // High-collared bodice & shoulders
    poly(ctx, [[88, 104], [132, 104], [138, 138], [82, 138]], '#3b0764', '#12051c', 3);
    poly(ctx, [[98, 104], [122, 104], [118, 126], [102, 126]], '#f5e8ff', '#4c1d95', 2);
    ctx.fillStyle = '#d69900'; ctx.fillRect(84, 134, 52, 6);
    // Puff sleeves & right arm holding scale
    ell(ctx, 80, 114, 11, 13, '#4c1d95', '#12051c', 2.5);
    ell(ctx, 140, 114, 11, 13, '#4c1d95', '#12051c', 2.5);
    ctx.strokeStyle = '#f5e8ff'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(140, 122); ctx.lineTo(158, 134); ctx.stroke();
    // Face
    ell(ctx, 110, 76, 23, 25, '#f5e8ff', '#4c1d95', 3);
    // Sharp bangs
    poly(ctx, [[86, 72], [88, 50], [132, 50], [134, 72], [122, 61], [114, 71], [106, 60], [98, 71]], '#e9d5ff', '#4c1d95', 2.5);
    // Demon horns (curved, high contrast)
    ctx.strokeStyle = '#1e0738'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(92, 52); ctx.quadraticCurveTo(62, 24, 80, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, 52); ctx.quadraticCurveTo(158, 24, 140, 6); ctx.stroke();
    ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(92, 52); ctx.quadraticCurveTo(62, 24, 80, 6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(128, 52); ctx.quadraticCurveTo(158, 24, 140, 6); ctx.stroke();
    // Cold cyan eyes & confident smirk
    ell(ctx, 101, 80, 4.5, 6, '#38bdf8', '#0c4a6e', 1.5);
    ell(ctx, 119, 80, 4.5, 6, '#38bdf8', '#0c4a6e', 1.5);
    ctx.strokeStyle = '#581c87'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(110, 89, 6, 0.2, Math.PI - 0.4); ctx.stroke();

    // Golden balance scale held high in right hand
    ctx.strokeStyle = '#d69900'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(170, 52); ctx.lineTo(170, 168); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(142, 66); ctx.lineTo(198, 60); ctx.stroke();
    ctx.strokeStyle = '#f5c542'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(146, 66); ctx.lineTo(137, 94); ctx.lineTo(157, 94); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(194, 60); ctx.lineTo(185, 88); ctx.lineTo(205, 88); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#d69900'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(158, 168); ctx.lineTo(182, 168); ctx.stroke();
    ell(ctx, 170, 50, 5, 5, '#f5c542', '#78350f', 1.5);
  });

  // Assist NPCs: Fern (purple long hair) & Saya (charcoal witch)
  makeTex(scene, 'npc_fern', 160, 184, (ctx) => {
    ell(ctx, 80, 168, 34, 9, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[54, 48], [32, 95], [30, 152], [52, 146], [108, 146], [130, 152], [126, 92], [106, 48]], '#5b2b82', '#2e1065', 3);
    poly(ctx, [[58, 94], [44, 156], [116, 156], [102, 94]], '#312e81', '#1e1b4b', 3);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(50, 150, 60, 4);
    poly(ctx, [[64, 90], [80, 106], [96, 90]], '#f8fafc', '#334155', 2);
    ell(ctx, 80, 68, 21, 22, '#ffe8d8', '#475569', 3);
    poly(ctx, [[59, 64], [62, 48], [98, 48], [101, 64], [90, 55], [80, 64], [70, 55]], '#6d28d9', '#2e1065', 2.5);
    ell(ctx, 72, 70, 4, 5.5, '#6d28d9', '#2e1065', 1.5);
    ell(ctx, 88, 70, 4, 5.5, '#6d28d9', '#2e1065', 1.5);
    ctx.strokeStyle = '#7c5230'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(112, 152); ctx.lineTo(134, 54); ctx.stroke();
    ell(ctx, 135, 50, 9, 9, '#c084fc', '#581c87', 2);
  });

  makeTex(scene, 'npc_saya', 160, 186, (ctx) => {
    ell(ctx, 80, 170, 34, 9, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[52, 52], [32, 92], [36, 132], [56, 124], [108, 124], [124, 132], [128, 90], [108, 52]], '#4b5563', '#1f2937', 3);
    poly(ctx, [[56, 96], [42, 154], [118, 154], [104, 96]], '#1f2937', '#0f172a', 3.5);
    poly(ctx, [[66, 90], [80, 106], [94, 90]], '#e5e7eb', '#374151', 2);
    ell(ctx, 80, 68, 21, 22, '#ffe4d1', '#3a2b33', 3);
    poly(ctx, [[59, 64], [62, 48], [98, 48], [101, 64], [88, 56], [78, 64], [68, 56]], '#6b7280', '#1f2937', 2.5);
    ell(ctx, 72, 71, 4.2, 5.5, '#4f46e5', '#1e1b4b', 1.5);
    ell(ctx, 88, 71, 4.2, 5.5, '#4f46e5', '#1e1b4b', 1.5);
    poly(ctx, [[48, 50], [64, 12], [96, 6], [110, 50]], '#27272a', '#09090b', 3.5);
    ell(ctx, 42, 53, 44, 10, '#18181b', '#09090b', 3);
    poly(ctx, [[50, 45], [106, 45], [108, 50], [48, 50]], '#64748b', 'none', 0);
  });

  // Props
  makeTex(scene, 'prop_rock', 120, 100, (ctx) => {
    poly(ctx, [[18, 82], [8, 54], [32, 24], [72, 16], [106, 38], [110, 80]], '#475569', '#1e293b', 4);
    poly(ctx, [[32, 24], [72, 16], [88, 40], [42, 48]], '#64748b', 'none', 0);
    poly(ctx, [[22, 78], [38, 60], [68, 64], [80, 82]], 'rgba(52,211,153,0.35)', 'none', 0);
  });

  makeTex(scene, 'prop_tree', 160, 210, (ctx) => {
    ctx.fillStyle = '#3f2a1d'; ctx.fillRect(70, 160, 20, 40);
    poly(ctx, [[80, 10], [26, 96], [134, 96]], '#1e3a2f', '#0f241d', 3);
    poly(ctx, [[80, 44], [14, 138], [146, 138]], '#274e40', '#0f241d', 3);
    poly(ctx, [[80, 86], [8, 176], [152, 176]], '#1f4235', '#0f241d', 3);
  });

  makeTex(scene, 'prop_pillar', 120, 190, (ctx) => {
    ctx.fillStyle = '#57534e'; ctx.fillRect(24, 162, 72, 20);
    ctx.strokeStyle = '#292524'; ctx.lineWidth = 3; ctx.strokeRect(24, 162, 72, 20);
    ctx.fillStyle = '#78716c'; ctx.fillRect(36, 30, 48, 134);
    ctx.strokeRect(36, 30, 48, 134);
    ctx.fillStyle = '#57534e'; ctx.fillRect(42, 34, 8, 126); ctx.fillRect(62, 34, 6, 126);
    ctx.fillStyle = '#a8a29e'; ctx.fillRect(28, 18, 64, 14);
    ctx.strokeRect(28, 18, 64, 14);
  });

  // Arena floor tiles (one per act palette)
  const floorPalettes = [
    ['#26323b', '#2d3b46', '#1d272f', '#3b5560'],
    ['#2c263b', '#342d46', '#221c2e', '#4a3e64'],
    ['#32302c', '#3b3934', '#272520', '#575249'],
    ['#1f373b', '#264247', '#172b2f', '#35616a'],
    ['#2b1e36', '#342441', '#201626', '#52366b'],
  ];
  floorPalettes.forEach((pal, idx) => {
    makeTex(scene, `floor_${idx}`, 256, 256, (ctx, w) => {
      ctx.fillStyle = pal[0];
      ctx.fillRect(0, 0, w, w);
      // Stone blocks (seamless-ish offsets)
      for (let r = 0; r < 4; r++) {
        for (let c = -1; c < 4; c++) {
          const x = c * 64 + (r % 2) * 32;
          const y = r * 64;
          ctx.fillStyle = (r + c) % 2 === 0 ? pal[1] : pal[0];
          ctx.fillRect(x + 2, y + 2, 60, 60);
          ctx.strokeStyle = pal[2];
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, 60, 60);
        }
      }
      // Tiny moss / magic flecks
      ctx.fillStyle = pal[3];
      for (let i = 0; i < 24; i++) {
        const x = ((i * 73) % 250), y = ((i * 131) % 250);
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, y, 3, 3);
      }
      ctx.globalAlpha = 1;
    });
  });

  // ---------------- Sword Art Online crossover sprites ----------------

  // Kirito: spiky black hair, black coat tails, dual blades
  makeTex(scene, 'npc_kirito', 164, 190, (ctx) => {
    ell(ctx, 80, 174, 34, 8, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[58, 92], [32, 166], [66, 156], [78, 170], [104, 158], [126, 168], [104, 92]], '#151821', '#050608', 3.5);
    ctx.fillStyle = '#334155'; ctx.fillRect(36, 152, 24, 4);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(52, 98); ctx.lineTo(30, 40); ctx.stroke();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(20, 50); ctx.lineTo(44, 42); ctx.stroke();
    poly(ctx, [[66, 92], [94, 92], [98, 146], [62, 146]], '#262d3d', '#0b0e14', 2.5);
    ell(ctx, 80, 66, 20, 21, '#f5d6bc', '#2c2424', 3);
    poly(ctx, [[56, 68], [52, 44], [62, 48], [62, 30], [74, 38], [82, 24], [90, 38], [104, 30], [102, 48], [110, 44], [104, 70], [96, 54], [86, 60], [74, 53], [64, 60]], '#181c26', '#06070a', 2.8);
    ell(ctx, 73, 68, 3.8, 5, '#d97706', '#451a03', 1.2);
    ell(ctx, 89, 68, 3.8, 5, '#d97706', '#451a03', 1.2);
    ctx.strokeStyle = '#7c5c4c'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(77, 78); ctx.lineTo(85, 77); ctx.stroke();
    poly(ctx, [[104, 122], [142, 74], [148, 70], [144, 80], [112, 128]], '#93c5fd', '#1e3a8a', 2.5);
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(108, 122); ctx.lineTo(143, 76); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(100, 118); ctx.lineTo(116, 130); ctx.stroke();
    ell(ctx, 106, 124, 6, 6, '#0f172a', '#050608', 1.5);
  });

  // Asuna: long chestnut hair, white/red KoB uniform, silver rapier
  makeTex(scene, 'npc_asuna', 160, 188, (ctx) => {
    ell(ctx, 80, 172, 32, 8, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[56, 48], [38, 92], [40, 152], [60, 136], [102, 136], [122, 152], [122, 90], [104, 48]], '#b4532a', '#5c2410', 3);
    poly(ctx, [[60, 122], [52, 148], [108, 148], [100, 122]], '#dc2626', '#7f1d1d', 3);
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(64, 148, 10, 20); ctx.fillRect(86, 148, 10, 20);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5; ctx.strokeRect(64, 148, 10, 20); ctx.strokeRect(86, 148, 10, 20);
    poly(ctx, [[60, 88], [100, 88], [106, 124], [54, 124]], '#f8fafc', '#334155', 3);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(76, 90, 8, 34);
    ctx.fillStyle = '#eab308'; ctx.fillRect(56, 118, 48, 4);
    ell(ctx, 80, 66, 20, 21, '#ffe4d0', '#7c3f2c', 2.8);
    poly(ctx, [[60, 64], [63, 47], [97, 47], [100, 64], [90, 54], [82, 62], [74, 53], [64, 62]], '#d9773b', '#6b2f14', 2.2);
    ell(ctx, 73, 69, 3.8, 5, '#b45309', '#451a03', 1.2);
    ell(ctx, 88, 69, 3.8, 5, '#b45309', '#451a03', 1.2);
    ell(ctx, 72, 67.5, 1.4, 1.8, '#ffffff', 'none', 0);
    ell(ctx, 87, 67.5, 1.4, 1.8, '#ffffff', 'none', 0);
    ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(80, 77, 3.5, 0.1, Math.PI - 0.1); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(106, 108); ctx.lineTo(152, 98); ctx.stroke();
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(106, 108, 6, 0, Math.PI * 2); ctx.stroke();
    ell(ctx, 152, 98, 4, 4, '#ffffff', 'none', 0);
  });

  // Kobold soldier
  makeTex(scene, 'ene_kobold', 112, 122, (ctx) => {
    ctx.strokeStyle = '#4a2f1d'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(46, 90); ctx.quadraticCurveTo(18, 98, 12, 80); ctx.stroke();
    poly(ctx, [[38, 56], [74, 56], [84, 98], [28, 98]], '#6b4226', '#29170c', 3.5);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(32, 76, 48, 6);
    ell(ctx, 56, 40, 24, 22, '#6e4832', '#26170d', 3.5);
    poly(ctx, [[36, 54], [76, 54], [84, 64], [56, 70], [28, 64]], '#5c3a24', '#26170d', 3);
    poly(ctx, [[38, 28], [26, 8], [50, 22]], '#6e4832', '#26170d', 3);
    poly(ctx, [[74, 28], [86, 8], [62, 22]], '#6e4832', '#26170d', 3);
    ell(ctx, 46, 38, 4.5, 4, '#facc15', 'none', 0);
    ell(ctx, 66, 38, 4.5, 4, '#facc15', 'none', 0);
    poly(ctx, [[42, 60], [46, 67], [50, 60]], '#ffffff', 'none', 0);
    poly(ctx, [[62, 60], [66, 67], [70, 60]], '#ffffff', 'none', 0);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(84, 98); ctx.lineTo(102, 22); ctx.stroke();
    poly(ctx, [[92, 22], [114, 14], [116, 42], [98, 40]], '#cbd5e1', '#334155', 3);
  });

  // Dungeon beetle
  makeTex(scene, 'ene_beetle', 116, 108, (ctx, w) => {
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(34 + i * 20, 66); ctx.lineTo(14 + i * 16, 94); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(54 + i * 18, 66); ctx.lineTo(76 + i * 18, 94); ctx.stroke();
    }
    ell(ctx, w / 2, 56, 36, 30, '#0d9488', '#042f2e', 4);
    ctx.strokeStyle = '#042f2e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(w / 2, 26); ctx.lineTo(w / 2, 86); ctx.stroke();
    ell(ctx, 42, 46, 9, 12, 'rgba(167,243,208,0.45)', 'none', 0);
    ell(ctx, w / 2, 26, 18, 13, '#0f766e', '#042f2e', 3);
    poly(ctx, [[w / 2 - 4, 20], [w / 2, 2], [w / 2 + 8, 16]], '#5eead4', '#042f2e', 2);
    ell(ctx, w / 2 - 8, 28, 3.5, 3, '#fbbf24', 'none', 0);
    ell(ctx, w / 2 + 8, 28, 3.5, 3, '#fbbf24', 'none', 0);
  });

  // Boss: Illfang Kobold Lord
  makeTex(scene, 'boss_kobold', 230, 244, (ctx) => {
    poly(ctx, [[56, 68], [34, 214], [196, 214], [174, 68]], '#7f1d1d', '#450a0a', 5);
    poly(ctx, [[70, 84], [160, 84], [172, 178], [58, 178]], '#5c3a24', '#1f1209', 5);
    ell(ctx, 115, 122, 38, 34, '#8a5a36', '#26170d', 3);
    ctx.fillStyle = '#1c1917'; ctx.fillRect(62, 164, 106, 14);
    ell(ctx, 115, 170, 12, 12, '#f1f5f9', '#44403c', 2);
    ell(ctx, 56, 92, 28, 26, '#57534e', '#1c1917', 4);
    ell(ctx, 174, 92, 28, 26, '#57534e', '#1c1917', 4);
    poly(ctx, [[40, 76], [26, 46], [58, 68]], '#e7e5e4', '#44403c', 3);
    poly(ctx, [[190, 76], [204, 46], [172, 68]], '#e7e5e4', '#44403c', 3);
    ell(ctx, 115, 58, 38, 34, '#4e2f1d', '#1f1209', 4);
    poly(ctx, [[76, 52], [84, 20], [146, 20], [154, 52], [115, 40]], '#78716c', '#1c1917', 4);
    ell(ctx, 98, 58, 6, 5, '#ef4444', '#450a0a', 1.5);
    ell(ctx, 132, 58, 6, 5, '#ef4444', '#450a0a', 1.5);
    poly(ctx, [[90, 72], [140, 72], [132, 86], [98, 86]], '#2b170d', '#1f1209', 2);
    poly(ctx, [[96, 73], [101, 82], [106, 73]], '#ffffff', 'none', 0);
    poly(ctx, [[124, 73], [129, 82], [134, 73]], '#ffffff', 'none', 0);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(176, 210); ctx.lineTo(204, 34); ctx.stroke();
    poly(ctx, [[182, 36], [224, 14], [228, 78], [194, 70]], '#cbd5e1', '#1e293b', 4);
    poly(ctx, [[196, 24], [188, 42], [196, 60]], '#e2e8f0', '#1e293b', 3);
  });

  // Boss: Heathcliff «The Commander» data echo
  makeTex(scene, 'boss_heathcliff', 230, 268, (ctx) => {
    poly(ctx, [[68, 72], [24, 250], [206, 250], [162, 72]], '#9f1239', '#4c0519', 5);
    poly(ctx, [[96, 80], [76, 244], [154, 244], [134, 80]], '#f8fafc', '#334155', 4);
    ctx.fillStyle = '#eab308'; ctx.fillRect(80, 236, 70, 6);
    poly(ctx, [[78, 78], [152, 78], [164, 150], [66, 150]], '#e2e8f0', '#334155', 4);
    ctx.fillStyle = '#eab308'; ctx.fillRect(110, 88, 10, 52); ctx.fillRect(94, 104, 42, 9);
    poly(ctx, [[72, 86], [66, 52], [96, 76]], '#9f1239', '#4c0519', 3);
    poly(ctx, [[158, 86], [164, 52], [134, 76]], '#9f1239', '#4c0519', 3);
    ell(ctx, 115, 48, 25, 28, '#f2d2b6', '#57534e', 3.5);
    poly(ctx, [[90, 46], [92, 22], [138, 22], [140, 46], [128, 34], [110, 34]], '#292524', '#0c0a09', 3);
    ctx.strokeStyle = '#44403c'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(102, 44); ctx.lineTo(111, 43); ctx.moveTo(119, 43); ctx.lineTo(128, 44); ctx.stroke();
    ell(ctx, 107, 51, 3, 3.5, '#1c1917', 'none', 0);
    ell(ctx, 123, 51, 3, 3.5, '#1c1917', 'none', 0);
    ctx.beginPath(); ctx.moveTo(109, 62); ctx.lineTo(121, 62); ctx.stroke();
    poly(ctx, [[22, 96], [74, 90], [78, 182], [50, 212], [24, 184]], '#f5f5f4', '#a16207', 5);
    poly(ctx, [[30, 104], [68, 99], [70, 176], [50, 200], [32, 178]], '#eab308', '#78350f', 2.5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(46, 110, 9, 74); ctx.fillRect(33, 134, 35, 9);
    poly(ctx, [[166, 168], [180, 166], [202, 28], [194, 12], [182, 26]], '#e2e8f0', '#334155', 4);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(176, 156); ctx.lineTo(195, 32); ctx.stroke();
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(156, 160); ctx.lineTo(190, 152); ctx.stroke();
  });

  // SAO Aincrad data grid floor tiles
  const saoPalettes = [
    ['#122622', '#17302b', '#0d1d1a', '#10b981'],
    ['#26211d', '#2f2923', '#1a1613', '#34d399'],
    ['#182230', '#1e2b3c', '#101822', '#38bdf8'],
  ];
  saoPalettes.forEach((pal, idx) => {
    makeTex(scene, `floor_sao_${idx}`, 256, 256, (ctx, w) => {
      ctx.fillStyle = pal[0];
      ctx.fillRect(0, 0, w, w);
      for (let r = 0; r < 2; r++) {
        for (let c = -1; c < 3; c++) {
          const x = c * 128 + (r % 2) * 64;
          const y = r * 128;
          ctx.fillStyle = (r + c) % 2 === 0 ? pal[1] : pal[0];
          ctx.fillRect(x + 3, y + 3, 122, 122);
          ctx.strokeStyle = pal[2];
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 2, y + 2, 124, 124);
          ctx.strokeStyle = pal[3];
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 6, y + 6, 116, 116);
          ctx.globalAlpha = 1;
        }
      }
      ctx.fillStyle = pal[3];
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 8; i++) {
        ctx.fillRect((i * 37) % 248, (i * 61) % 248, 5, 5);
      }
      ctx.globalAlpha = 1;
    });
  });
}

