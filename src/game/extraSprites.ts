import Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;

function makeTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx, w: number, h: number) => void) {
  if (scene.textures.exists(key)) return;
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  draw(cvs.getContext('2d')!, w, h);
  scene.textures.addCanvas(key, cvs);
}

function poly(ctx: Ctx, pts: number[][], fill: string, stroke = '#17131f', lw = 3) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}

function ell(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke = '#17131f', lw = 2.5) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = '#17131f', lw = 2.5) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function floorTile(scene: Phaser.Scene, key: string, base: string, alt: string, line: string, accent: string, mode: 'stone' | 'tech' | 'rune') {
  makeTex(scene, key, 256, 256, (ctx, w) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, w);
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c < 3; c++) {
        const x = c * 128 + (r % 2) * 64, y = r * 128;
        ctx.fillStyle = (r + c) % 2 === 0 ? alt : base;
        ctx.fillRect(x + 3, y + 3, 122, 122);
        ctx.strokeStyle = line; ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, 122, 122);
        if (mode === 'rune') {
          ctx.strokeStyle = accent; ctx.globalAlpha = 0.16; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(x + 64, y + 64, 30, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
    if (mode === 'tech') {
      ctx.strokeStyle = accent; ctx.globalAlpha = 0.22; ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(i * 64, 0); ctx.lineTo(i * 64, 40); ctx.lineTo(i * 64 + 24, 64); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = accent; ctx.globalAlpha = 0.18;
    for (let i = 0; i < 10; i++) ctx.fillRect(((i * 73) % w), ((i * 47) % w), 4, 4);
    ctx.globalAlpha = 1;
  });
}

export function generateExtraSprites(scene: Phaser.Scene) {
  // ---------------- BOFURI Characters ----------------
  makeTex(scene, 'npc_maple', 176, 196, (ctx) => {
    ell(ctx, 92, 182, 40, 9, 'rgba(0,0,0,0.38)', 'none', 0);
    // Twin tails behind
    poly(ctx, [[58, 50], [26, 66], [16, 126], [34, 140], [44, 106], [56, 92]], '#1b1723', '#07060a', 3.2);
    poly(ctx, [[122, 50], [152, 66], [162, 126], [146, 140], [138, 106], [124, 92]], '#1b1723', '#07060a', 3.2);
    // Bows
    poly(ctx, [[54, 44], [34, 30], [36, 52], [54, 50]], '#2a2035', '#09070d', 2.5);
    poly(ctx, [[126, 44], [146, 30], [144, 52], [126, 50]], '#2a2035', '#09070d', 2.5);
    // Legs & skirt armor
    ctx.fillStyle = '#17151f'; ctx.fillRect(72, 142, 12, 28); ctx.fillRect(102, 142, 12, 28);
    poly(ctx, [[62, 118], [122, 118], [134, 150], [90, 158], [50, 150]], '#221d2e', '#09070d', 3);
    ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(58, 144); ctx.lineTo(90, 150); ctx.lineTo(126, 144); ctx.stroke();
    // Torso black glossy armor
    poly(ctx, [[64, 88], [116, 88], [124, 122], [56, 122]], '#262133', '#09070d', 3.2);
    poly(ctx, [[74, 92], [106, 92], [98, 114], [82, 114]], '#4c3b6b', '#17131f', 1.5);
    ell(ctx, 90, 104, 7, 7, '#a855f7', '#1e1033', 1.5);
    // Head & hair
    ell(ctx, 90, 66, 24, 25, '#ffe5d6', '#4a2f35', 3);
    poly(ctx, [[62, 68], [60, 44], [74, 34], [90, 32], [106, 34], [120, 44], [118, 68], [110, 54], [100, 62], [90, 52], [78, 62], [68, 56]], '#1e1929', '#08060c', 3);
    ell(ctx, 81, 68, 4.4, 5.8, '#8b5cf6', '#2e1065', 1.4);
    ell(ctx, 99, 68, 4.4, 5.8, '#8b5cf6', '#2e1065', 1.4);
    ell(ctx, 80, 66, 1.5, 2, '#ffffff', 'none', 0);
    ell(ctx, 98, 66, 1.5, 2, '#ffffff', 'none', 0);
    ctx.strokeStyle = '#9f1239'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(90, 79, 4, 0.15, Math.PI - 0.15); ctx.stroke();
    // Right hand dagger (新月)
    poly(ctx, [[124, 120], [152, 88], [158, 82], [156, 92], [130, 124]], '#e2e8f0', '#334155', 2.2);
    // Huge tower shield with purple maw crystal
    poly(ctx, [[8, 72], [56, 66], [60, 152], [34, 178], [10, 154]], '#1f1b2b', '#07060a', 4);
    poly(ctx, [[14, 80], [50, 76], [53, 148], [34, 168], [16, 148]], '#2f2842', '#8b5cf6', 2.2);
    poly(ctx, [[24, 110], [34, 96], [44, 110], [44, 128], [34, 136], [24, 128]], '#c026d3', '#4a044e', 2);
    poly(ctx, [[27, 114], [34, 105], [41, 114], [38, 122], [30, 122]], '#f0abfc', 'none', 0);
  });

  makeTex(scene, 'npc_maple_mech', 210, 220, (ctx) => {
    ell(ctx, 105, 206, 52, 10, 'rgba(0,0,0,0.4)', 'none', 0);
    // Thruster wings
    poly(ctx, [[66, 80], [16, 24], [30, 96], [12, 128], [62, 118]], '#1e293b', '#020617', 3.5);
    poly(ctx, [[144, 80], [194, 24], [180, 96], [198, 128], [148, 118]], '#1e293b', '#020617', 3.5);
    poly(ctx, [[30, 40], [22, 80], [46, 96]], '#38bdf8', '#0ea5e9', 1.5);
    poly(ctx, [[180, 40], [188, 80], [164, 96]], '#38bdf8', '#0ea5e9', 1.5);
    // Legs mecha
    poly(ctx, [[78, 138], [98, 138], [94, 194], [72, 194]], '#e2e8f0', '#1e293b', 3);
    poly(ctx, [[112, 138], [132, 138], [138, 194], [116, 194]], '#e2e8f0', '#1e293b', 3);
    poly(ctx, [[66, 190], [98, 190], [98, 204], [64, 204]], '#334155', '#020617', 3);
    poly(ctx, [[112, 190], [144, 190], [146, 204], [112, 204]], '#334155', '#020617', 3);
    // Torso
    poly(ctx, [[68, 88], [142, 88], [154, 136], [105, 150], [56, 136]], '#0f172a', '#020617', 4);
    poly(ctx, [[82, 94], [128, 94], [134, 126], [105, 136], [76, 126]], '#e2e8f0', '#334155', 2.5);
    ell(ctx, 105, 112, 13, 13, '#a855f7', '#4c1d95', 3);
    ell(ctx, 105, 112, 6, 6, '#f0abfc', 'none', 0);
    // Head + twin tails
    ell(ctx, 105, 62, 25, 26, '#ffe5d6', '#4a2f35', 3);
    poly(ctx, [[76, 62], [76, 38], [105, 30], [134, 38], [134, 62], [122, 50], [112, 56], [98, 46], [86, 56]], '#1e1b2e', '#08070d', 3);
    poly(ctx, [[80, 40], [62, 28], [68, 50]], '#94a3b8', '#1e293b', 2);
    poly(ctx, [[130, 40], [148, 28], [142, 50]], '#94a3b8', '#1e293b', 2);
    ell(ctx, 95, 64, 4.5, 6, '#a855f7', '#3b0764', 1.5);
    ell(ctx, 115, 64, 4.5, 6, '#a855f7', '#3b0764', 1.5);
    // Giant mecha jaw shield
    poly(ctx, [[12, 70], [64, 80], [66, 172], [30, 190], [6, 150]], '#1e293b', '#020617', 4);
    poly(ctx, [[20, 84], [56, 92], [56, 158], [30, 172], [18, 146]], '#334155', '#a855f7', 2.5);
    ell(ctx, 36, 124, 12, 14, '#a855f7', '#e9d5ff', 2);
    // Cannon blade right
    poly(ctx, [[152, 104], [204, 72], [208, 86], [160, 124]], '#cbd5e1', '#1e293b', 3);
  });

  makeTex(scene, 'npc_sally', 172, 192, (ctx) => {
    ell(ctx, 88, 178, 32, 8, 'rgba(0,0,0,0.35)', 'none', 0);
    // Ponytail
    poly(ctx, [[62, 46], [36, 40], [30, 86], [48, 78], [56, 62]], '#4c3b63', '#1d152b', 2.8);
    // Scarf flowing
    poly(ctx, [[64, 86], [36, 96], [22, 118], [48, 112], [70, 96]], '#7c3aed', '#2e1065', 2.5);
    // Legs
    ctx.fillStyle = '#241c33'; ctx.fillRect(72, 140, 10, 26); ctx.fillRect(94, 140, 10, 26);
    ell(ctx, 76, 168, 10, 5, '#1e1b2e'); ell(ctx, 100, 168, 10, 5, '#1e1b2e');
    // Rogue outfit
    poly(ctx, [[64, 126], [112, 126], [120, 146], [56, 146]], '#2e2545', '#141021', 2.8);
    poly(ctx, [[64, 88], [108, 88], [114, 126], [60, 126]], '#383052', '#141021', 3);
    poly(ctx, [[80, 90], [96, 90], [94, 122], [82, 122]], '#d8b4fe', 'none', 0);
    // Head + bob hair
    ell(ctx, 86, 64, 23, 23, '#ffe5d6', '#4a2f35', 2.8);
    poly(ctx, [[60, 66], [60, 40], [86, 32], [112, 40], [112, 66], [104, 72], [102, 54], [88, 58], [78, 50], [66, 60], [64, 74]], '#4c3b63', '#1d152b', 3);
    ell(ctx, 78, 66, 4.2, 5.5, '#6d28d9', '#2e1065', 1.2);
    ell(ctx, 96, 66, 4.2, 5.5, '#6d28d9', '#2e1065', 1.2);
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(87, 76, 4, 0.1, Math.PI - 0.1); ctx.stroke();
    // Twin daggers
    poly(ctx, [[114, 116], [152, 96], [158, 92], [154, 100], [118, 124]], '#e2e8f0', '#1e3a8a', 2.2);
    poly(ctx, [[58, 116], [26, 90], [20, 88], [24, 96], [54, 124]], '#e2e8f0', '#1e3a8a', 2.2);
  });

  // ---------------- Yuan Zun Characters ----------------
  makeTex(scene, 'npc_zhouyuan', 180, 200, (ctx) => {
    ell(ctx, 86, 184, 40, 9, 'rgba(0,0,0,0.38)', 'none', 0);
    // Flowing black-gold robe & sleeves
    poly(ctx, [[62, 92], [110, 92], [126, 176], [46, 176]], '#1c1917', '#050505', 3.5);
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(54, 166); ctx.lineTo(86, 170); ctx.lineTo(118, 166); ctx.stroke();
    poly(ctx, [[62, 92], [36, 118], [42, 138], [66, 120]], '#292524', '#09090b', 3);
    poly(ctx, [[110, 92], [134, 114], [128, 134], [106, 118]], '#292524', '#09090b', 3);
    // Gold dragon embroidery
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(86, 118, 12, 0.3, 5.6); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(64, 134, 44, 5);
    // Hair topknot & crown
    ell(ctx, 86, 62, 23, 25, '#f5d5b8', '#4a2c1d', 3);
    poly(ctx, [[62, 62], [62, 38], [86, 30], [110, 38], [110, 62], [100, 48], [86, 52], [74, 46]], '#171717', '#050505', 2.8);
    ell(ctx, 86, 28, 9, 12, '#171717', '#050505', 2.5);
    poly(ctx, [[76, 24], [86, 12], [96, 24], [92, 34], [80, 34]], '#facc15', '#78350f', 2.5);
    ell(ctx, 79, 63, 3.8, 4.8, '#ca8a04', '#422006', 1.2);
    ell(ctx, 94, 63, 3.8, 4.8, '#ca8a04', '#422006', 1.2);
    // Giant Tian Yuan Brush
    ctx.save();
    ctx.translate(124, 126); ctx.rotate(-0.35);
    rr(ctx, -5, -62, 10, 98, 4, '#3f3f46', '#18181b', 2.5);
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 1.6;
    for (let y = -52; y < 24; y += 14) { ctx.beginPath(); ctx.moveTo(-4, y); ctx.lineTo(4, y + 6); ctx.stroke(); }
    poly(ctx, [[-9, -62], [9, -62], [6, -96], [0, -112], [-6, -96]], '#fef3c7', '#b45309', 2.5);
    poly(ctx, [[-4, -96], [4, -96], [0, -112]], '#f59e0b', 'none', 0);
    ctx.restore();
  });

  makeTex(scene, 'npc_yaoyao', 184, 208, (ctx) => {
    ell(ctx, 92, 192, 40, 9, 'rgba(0,0,0,0.3)', 'none', 0);
    // Long flowing blue-black hair behind
    poly(ctx, [[62, 46], [40, 84], [32, 178], [58, 166], [92, 184], [126, 166], [150, 178], [142, 84], [122, 46]], '#1e293b', '#0b1324', 3.2);
    // Flowing white-gold fairy skirt
    poly(ctx, [[64, 108], [120, 108], [146, 182], [92, 192], [38, 182]], '#f8fafc', '#cbd5e1', 3);
    ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(50, 176); ctx.lineTo(92, 184); ctx.lineTo(134, 176); ctx.stroke();
    poly(ctx, [[66, 88], [118, 88], [122, 112], [62, 112]], '#ffffff', '#94a3b8', 2.5);
    poly(ctx, [[80, 90], [104, 90], [102, 120], [82, 120]], '#e2f1ff', 'none', 0);
    // Wide sleeves
    poly(ctx, [[66, 92], [34, 122], [44, 146], [70, 118]], '#f8fafc', '#cbd5e1', 2.5);
    poly(ctx, [[118, 92], [150, 120], [140, 144], [114, 118]], '#f8fafc', '#cbd5e1', 2.5);
    // Face & front hair
    ell(ctx, 92, 62, 23, 25, '#fff1e6', '#57534e', 2.8);
    poly(ctx, [[66, 64], [64, 36], [92, 28], [120, 36], [118, 64], [108, 46], [98, 54], [86, 46], [74, 54]], '#1e293b', '#0b1324', 2.8);
    ell(ctx, 84, 63, 4, 5, '#0d9488', '#134e4a', 1.2);
    ell(ctx, 100, 63, 4, 5, '#0d9488', '#134e4a', 1.2);
    // Forehead divine seal & jade hairpin
    poly(ctx, [[92, 43], [95, 48], [92, 53], [89, 48]], '#eab308', '#a16207', 1);
    ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(66, 40); ctx.lineTo(120, 34); ctx.stroke();
    // Gourd
    ell(ctx, 148, 124, 9, 10, '#7dd3fc', '#0369a1', 2);
    ell(ctx, 148, 110, 6, 6, '#bae6fd', '#0369a1', 2);
  });

  makeTex(scene, 'npc_silver', 150, 180, (ctx) => {
    ell(ctx, 75, 166, 32, 7, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[50, 90], [100, 90], [108, 152], [42, 152]], '#94a3b8', '#1e293b', 3);
    poly(ctx, [[64, 96], [86, 96], [84, 134], [66, 134]], '#e2e8f0', '#475569', 2);
    ell(ctx, 75, 114, 8, 8, '#22d3ee', '#0e7490', 2);
    ctx.fillStyle = '#64748b'; ctx.fillRect(52, 152, 16, 14); ctx.fillRect(82, 152, 16, 14);
    ell(ctx, 75, 56, 22, 24, '#cbd5e1', '#1e293b', 3);
    poly(ctx, [[56, 54], [94, 54], [90, 66], [60, 66]], '#0f172a', '#22d3ee', 2);
    ctx.fillStyle = '#22d3ee'; ctx.fillRect(62, 58, 26, 3);
    poly(ctx, [[100, 110], [138, 66], [144, 62], [140, 72], [108, 118]], '#e2e8f0', '#0e7490', 2.5);
  });

  makeTex(scene, 'npc_tuntun', 100, 100, (ctx) => {
    ell(ctx, 50, 88, 26, 6, 'rgba(0,0,0,0.3)', 'none', 0);
    poly(ctx, [[26, 44], [16, 24], [38, 34]], '#7f1d1d', '#450a0a', 2.5);
    poly(ctx, [[74, 44], [84, 24], [62, 34]], '#7f1d1d', '#450a0a', 2.5);
    ell(ctx, 50, 56, 30, 28, '#991b1b', '#450a0a', 3);
    ell(ctx, 50, 66, 18, 14, '#fca5a5', 'none', 0);
    ell(ctx, 38, 50, 6, 7, '#facc15', '#713f12', 1.5);
    ell(ctx, 62, 50, 6, 7, '#facc15', '#713f12', 1.5);
    ell(ctx, 50, 60, 4, 3, '#450a0a', 'none', 0);
  });

  // ---------------- BOFURI Mobs & Bosses ----------------
  makeTex(scene, 'ene_bee', 110, 110, (ctx) => {
    ell(ctx, 34, 36, 18, 12, 'rgba(224,242,254,0.85)', '#64748b', 2);
    ell(ctx, 76, 36, 18, 12, 'rgba(224,242,254,0.85)', '#64748b', 2);
    ell(ctx, 55, 62, 26, 22, '#facc15', '#422006', 3);
    ctx.fillStyle = '#1c1917'; ctx.fillRect(40, 42, 8, 40); ctx.fillRect(58, 42, 8, 40);
    ell(ctx, 78, 58, 12, 12, '#fde047', '#422006', 2.5);
    ell(ctx, 82, 56, 3, 4, '#ef4444', '#7f1d1d', 1);
    poly(ctx, [[28, 62], [10, 66], [28, 72]], '#475569', '#1e293b', 2);
  });

  makeTex(scene, 'ene_explode', 112, 112, (ctx) => {
    ell(ctx, 56, 58, 34, 32, '#ea580c', '#7c2d12', 3.5);
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 34); ctx.lineTo(50, 50); ctx.lineTo(44, 62); ctx.lineTo(64, 78); ctx.stroke();
    ell(ctx, 44, 52, 5, 6, '#fef08a', '#7c2d12', 1.5);
    ell(ctx, 68, 52, 5, 6, '#fef08a', '#7c2d12', 1.5);
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(56, 26); ctx.quadraticCurveTo(64, 10, 74, 14); ctx.stroke();
    ell(ctx, 76, 14, 6, 6, '#fde047', '#ef4444', 2);
  });

  makeTex(scene, 'ene_venombug', 116, 116, (ctx) => {
    ell(ctx, 58, 62, 34, 30, '#4d7c0f', '#1a2e05', 3.5);
    ell(ctx, 58, 54, 24, 20, '#65a30d', '#1a2e05', 2.5);
    poly(ctx, [[34, 46], [24, 24], [44, 38]], '#a3e635', '#1a2e05', 2.5);
    poly(ctx, [[82, 46], [92, 24], [72, 38]], '#a3e635', '#1a2e05', 2.5);
    ell(ctx, 44, 62, 6, 7, '#d946ef', '#4a044e', 1.5);
    ell(ctx, 72, 62, 6, 7, '#d946ef', '#4a044e', 1.5);
    ctx.strokeStyle = '#1a2e05'; ctx.lineWidth = 4;
    for (let s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(58 + s * 28, 48 + i * 12); ctx.lineTo(58 + s * 48, 40 + i * 18); ctx.stroke();
      }
    }
  });

  makeTex(scene, 'ene_rival_knight', 150, 176, (ctx) => {
    ell(ctx, 75, 164, 34, 7, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[48, 80], [102, 80], [112, 152], [38, 152]], '#991b1b', '#450a0a', 3);
    poly(ctx, [[56, 86], [94, 86], [98, 138], [52, 138]], '#e2e8f0', '#334155', 3);
    ell(ctx, 75, 56, 24, 26, '#e2e8f0', '#334155', 3.5);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(56, 52, 38, 8);
    poly(ctx, [[69, 32], [75, 10], [84, 32]], '#ef4444', '#7f1d1d', 2);
    poly(ctx, [[106, 128], [128, 52], [134, 44], [134, 56], [114, 132]], '#f8fafc', '#475569', 2.5);
    poly(ctx, [[32, 96], [52, 94], [54, 138], [42, 148], [30, 136]], '#b91c1c', '#450a0a', 2.5);
  });

  makeTex(scene, 'ene_rival_mage', 150, 176, (ctx) => {
    ell(ctx, 75, 164, 32, 7, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[52, 80], [98, 80], [114, 160], [36, 160]], '#1d4ed8', '#172554', 3);
    poly(ctx, [[66, 82], [84, 82], [88, 154], [62, 154]], '#93c5fd', 'none', 0);
    ell(ctx, 75, 58, 22, 23, '#fde68a', '#78350f', 2.5);
    poly(ctx, [[44, 44], [106, 44], [76, 6]], '#1e40af', '#172554', 3);
    ell(ctx, 75, 44, 34, 8, '#2563eb', '#172554', 2.5);
    ell(ctx, 68, 58, 3.2, 4.5, '#1e3a8a'); ell(ctx, 82, 58, 3.2, 4.5, '#1e3a8a');
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(118, 150); ctx.lineTo(124, 40); ctx.stroke();
    ell(ctx, 125, 34, 10, 10, '#38bdf8', '#e0f2fe', 2);
  });

  makeTex(scene, 'boss_poison_dragon', 310, 300, (ctx) => {
    // Wings
    poly(ctx, [[96, 120], [6, 22], [28, 110], [2, 160], [74, 182]], '#3f2b63', '#160b29', 5);
    poly(ctx, [[214, 120], [304, 22], [282, 110], [308, 160], [236, 182]], '#3f2b63', '#160b29', 5);
    // Body & neck
    ell(ctx, 155, 206, 74, 66, '#2f5d3a', '#0c2918', 5);
    poly(ctx, [[116, 178], [194, 178], [184, 256], [126, 256]], '#4c1d95', '#1e0836', 4);
    ctx.fillStyle = '#65a30d';
    for (let y = 186; y < 246; y += 14) ctx.fillRect(134, y, 42, 7);
    // Horns
    poly(ctx, [[108, 82], [76, 22], [122, 62]], '#a855f7', '#3b0764', 3.5);
    poly(ctx, [[202, 82], [234, 22], [188, 62]], '#a855f7', '#3b0764', 3.5);
    // Dragon head
    ell(ctx, 155, 102, 56, 50, '#4c1d95', '#1e0836', 5);
    poly(ctx, [[108, 108], [202, 108], [192, 156], [155, 168], [118, 156]], '#581c87', '#1e0836', 4.5);
    // Fangs & maw
    ctx.fillStyle = '#2a0628'; ctx.fillRect(118, 126, 74, 26);
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) {
      poly(ctx, [[122 + i * 12, 126], [128 + i * 12, 126], [125 + i * 12, 138]], '#ffffff', 'none', 0);
      poly(ctx, [[126 + i * 12, 152], [132 + i * 12, 152], [129 + i * 12, 140]], '#ffffff', 'none', 0);
    }
    // Toxic glow eyes
    ell(ctx, 130, 92, 11, 9, '#4ade80', '#052e16', 2.5);
    ell(ctx, 180, 92, 11, 9, '#4ade80', '#052e16', 2.5);
    ell(ctx, 131, 92, 4, 7, '#052e16'); ell(ctx, 179, 92, 4, 7, '#052e16');
    // Venom drips
    ell(ctx, 136, 164, 5, 9, '#84cc16', '#365314', 1.5);
    ell(ctx, 174, 164, 5, 9, '#84cc16', '#365314', 1.5);
  });

  makeTex(scene, 'boss_icebird', 320, 300, (ctx) => {
    // Grand ice wings
    poly(ctx, [[140, 120], [10, 20], [38, 82], [8, 92], [52, 126], [22, 150], [130, 174]], '#bae6fd', '#0369a1', 4.5);
    poly(ctx, [[180, 120], [310, 20], [282, 82], [312, 92], [268, 126], [298, 150], [190, 174]], '#bae6fd', '#0369a1', 4.5);
    ctx.fillStyle = '#e0f2fe';
    for (let i = 0; i < 5; i++) {
      poly(ctx, [[120 - i * 18, 110 + i * 10], [30 - i * 3, 34 + i * 24], [100 - i * 12, 128 + i * 10]], '#f0f9ff', 'none', 0);
      poly(ctx, [[200 + i * 18, 110 + i * 10], [290 + i * 3, 34 + i * 24], [220 + i * 12, 128 + i * 10]], '#f0f9ff', 'none', 0);
    }
    // Body & tail feathers
    poly(ctx, [[146, 200], [110, 286], [138, 272], [160, 294], [182, 272], [210, 286], [174, 200]], '#7dd3fc', '#0369a1', 3.5);
    ell(ctx, 160, 166, 44, 54, '#e0f2fe', '#0284c7', 4);
    // Head & beak
    ell(ctx, 160, 96, 30, 30, '#f0f9ff', '#0284c7', 4);
    poly(ctx, [[150, 106], [170, 106], [160, 130]], '#f59e0b', '#78350f', 2.5);
    // Ice crown
    poly(ctx, [[136, 72], [140, 42], [152, 62], [160, 32], [168, 62], [180, 42], [184, 72]], '#38bdf8', '#0369a1', 3);
    ell(ctx, 148, 92, 5, 6, '#0c4a6e'); ell(ctx, 172, 92, 5, 6, '#0c4a6e');
  });

  makeTex(scene, 'boss_gm', 290, 310, (ctx) => {
    // System halo rings
    ctx.strokeStyle = '#10b981'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(145, 110, 108, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([12, 8]); ctx.strokeStyle = '#34d399';
    ctx.beginPath(); ctx.arc(145, 110, 124, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // Cape
    poly(ctx, [[84, 90], [30, 286], [260, 286], [206, 90]], '#1e293b', '#020617', 5);
    // Torso white-gold mech
    poly(ctx, [[86, 90], [204, 90], [214, 190], [145, 214], [76, 190]], '#f8fafc', '#334155', 5);
    poly(ctx, [[110, 104], [180, 104], [172, 178], [118, 178]], '#0f172a', '#10b981', 3);
    ell(ctx, 145, 140, 16, 16, '#ef4444', '#7f1d1d', 3);
    // Legs
    poly(ctx, [[96, 204], [136, 204], [128, 292], [88, 292]], '#e2e8f0', '#334155', 4);
    poly(ctx, [[154, 204], [194, 204], [202, 292], [162, 292]], '#e2e8f0', '#334155', 4);
    // Masked head
    ell(ctx, 145, 58, 36, 38, '#f8fafc', '#334155', 4.5);
    poly(ctx, [[114, 52], [176, 52], [168, 72], [122, 72]], '#0f172a', '#ef4444', 2.5);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(122, 59, 46, 5);
    // Giant red pierce spear
    poly(ctx, [[218, 240], [236, 236], [266, 22], [258, 4], [248, 20]], '#ef4444', '#450a0a', 4);
    ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(228, 226); ctx.lineTo(256, 26); ctx.stroke();
  });

  // ---------------- Yuan Zun Mobs & Bosses ----------------
  makeTex(scene, 'ene_rogue', 144, 172, (ctx) => {
    ell(ctx, 72, 160, 30, 7, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[48, 82], [96, 82], [108, 156], [36, 156]], '#134e4a', '#042f2e', 3);
    poly(ctx, [[56, 88], [88, 88], [92, 136], [52, 136]], '#2dd4bf', '#115e59', 2);
    ell(ctx, 72, 56, 22, 23, '#f5d5b8', '#4a2c1d', 2.8);
    poly(ctx, [[50, 52], [72, 26], [94, 52], [86, 44], [58, 44]], '#334155', '#0f172a', 2.5);
    ell(ctx, 65, 57, 3.2, 4, '#0f172a'); ell(ctx, 80, 57, 3.2, 4, '#0f172a');
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(116, 156); ctx.lineTo(120, 26); ctx.stroke();
    poly(ctx, [[120, 8], [130, 32], [110, 32]], '#cbd5e1', '#334155', 2);
  });

  makeTex(scene, 'ene_serpent', 130, 130, (ctx) => {
    ctx.strokeStyle = '#14532d'; ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(62, 76, 32, 0, Math.PI * 1.8); ctx.stroke();
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(62, 76, 32, 0.2, Math.PI * 1.7); ctx.stroke();
    ell(ctx, 78, 38, 22, 17, '#15803d', '#052e16', 3);
    poly(ctx, [[66, 26], [58, 10], [74, 22]], '#eab308', '#713f12', 2);
    poly(ctx, [[90, 26], [98, 10], [82, 22]], '#eab308', '#713f12', 2);
    ell(ctx, 72, 36, 4, 5, '#facc15'); ell(ctx, 86, 36, 4, 5, '#facc15');
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(92, 46); ctx.lineTo(110, 50); ctx.lineTo(116, 46); ctx.stroke();
  });

  makeTex(scene, 'ene_crow', 124, 116, (ctx) => {
    poly(ctx, [[56, 58], [4, 22], [18, 58], [4, 72], [54, 78]], '#422006', '#1c0a00', 3);
    poly(ctx, [[68, 58], [120, 22], [106, 58], [120, 72], [70, 78]], '#422006', '#1c0a00', 3);
    ell(ctx, 62, 62, 22, 24, '#78350f', '#1c0a00', 3);
    ell(ctx, 62, 40, 16, 16, '#92400e', '#1c0a00', 2.5);
    poly(ctx, [[56, 44], [68, 44], [62, 56]], '#facc15', '#713f12', 2);
    ell(ctx, 56, 38, 3.5, 4, '#fef08a'); ell(ctx, 68, 38, 3.5, 4, '#fef08a');
  });

  makeTex(scene, 'ene_puppet', 146, 172, (ctx) => {
    ell(ctx, 73, 160, 32, 7, 'rgba(0,0,0,0.35)', 'none', 0);
    poly(ctx, [[48, 84], [98, 84], [104, 152], [42, 152]], '#78350f', '#451a03', 3.5);
    poly(ctx, [[58, 90], [88, 90], [88, 140], [58, 140]], '#b45309', '#451a03', 2.5);
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(56, 118, 34, 5);
    ell(ctx, 73, 54, 23, 24, '#92400e', '#451a03', 3.5);
    ctx.fillStyle = '#fef08a'; ctx.fillRect(60, 50, 26, 6);
    poly(ctx, [[50, 36], [56, 22], [90, 22], [96, 36]], '#b45309', '#451a03', 2.5);
  });

  makeTex(scene, 'boss_wuhuang', 280, 300, (ctx) => {
    // Serpent python aura behind
    ctx.strokeStyle = '#6d28d9'; ctx.lineWidth = 34;
    ctx.beginPath(); ctx.arc(140, 132, 104, Math.PI * 0.9, Math.PI * 2.2); ctx.stroke();
    ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.arc(140, 132, 104, Math.PI * 0.95, Math.PI * 2.15); ctx.stroke();
    ell(ctx, 236, 56, 24, 20, '#7e22ce', '#3b0764', 3);
    ell(ctx, 230, 52, 5, 6, '#fde047'); ell(ctx, 244, 52, 5, 6, '#fde047');
    // Crimson cloak & armor
    poly(ctx, [[86, 94], [24, 280], [256, 280], [194, 94]], '#991b1b', '#450a0a', 5);
    poly(ctx, [[98, 90], [182, 90], [190, 196], [90, 196]], '#7f1d1d', '#450a0a', 4.5);
    // Gold armor trim & serpent motif
    poly(ctx, [[110, 102], [170, 102], [164, 178], [116, 178]], '#f59e0b', '#78350f', 3);
    ctx.strokeStyle = '#7e22ce'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(140, 140, 18, 0, Math.PI * 1.7); ctx.stroke();
    poly(ctx, [[86, 96], [62, 74], [74, 118]], '#f59e0b', '#78350f', 3);
    poly(ctx, [[194, 96], [218, 74], [206, 118]], '#f59e0b', '#78350f', 3);
    // Head & crown
    ell(ctx, 140, 62, 30, 32, '#f5d5b8', '#4a2c1d', 4);
    poly(ctx, [[108, 62], [108, 32], [140, 24], [172, 32], [172, 62], [156, 46], [124, 46]], '#1c1917', '#09090b', 3.5);
    poly(ctx, [[122, 28], [132, 8], [140, 20], [148, 8], [158, 28]], '#eab308', '#78350f', 2.5);
    ctx.strokeStyle = '#3b0764'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(122, 56); ctx.lineTo(132, 53); ctx.moveTo(158, 56); ctx.lineTo(148, 53); ctx.stroke();
    ell(ctx, 128, 64, 4, 5, '#a855f7'); ell(ctx, 152, 64, 4, 5, '#a855f7');
    // Halberd
    poly(ctx, [[214, 268], [224, 268], [236, 34], [228, 34]], '#57534e', '#1c1917', 3);
    poly(ctx, [[232, 22], [266, 46], [234, 68], [222, 44]], '#a855f7', '#3b0764', 3.5);
  });

  makeTex(scene, 'boss_shengyuan', 300, 320, (ctx) => {
    // Sacred rings
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = i === 0 ? '#fef08a' : '#ffffff'; ctx.lineWidth = 4 - i;
      ctx.setLineDash(i ? [10, 8] : []);
      ctx.beginPath(); ctx.arc(150, 120, 124 - i * 16, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ell(ctx, 150 + Math.cos(a) * 120, 120 + Math.sin(a) * 120, 9, 9, '#fef08a', '#ca8a04', 2);
    }
    // Holy robes
    poly(ctx, [[102, 96], [40, 300], [260, 300], [198, 96]], '#fefce8', '#ca8a04', 4.5);
    poly(ctx, [[118, 100], [182, 100], [178, 292], [122, 292]], '#fef08a', '#a16207', 3);
    // Shoulder armor
    poly(ctx, [[96, 104], [70, 80], [82, 130]], '#facc15', '#854d0e', 3);
    poly(ctx, [[204, 104], [230, 80], [218, 130]], '#facc15', '#854d0e', 3);
    // Pale hair & white-gold face mask
    poly(ctx, [[104, 52], [96, 150], [122, 138], [178, 138], [204, 150], [196, 52]], '#fef9c3', '#a16207', 3.5);
    ell(ctx, 150, 64, 32, 35, '#fffbeb', '#a16207', 4);
    poly(ctx, [[122, 60], [178, 60], [170, 76], [130, 76]], '#1c1917', '#ca8a04', 2);
    ctx.fillStyle = '#facc15'; ctx.fillRect(128, 65, 16, 5); ctx.fillRect(156, 65, 16, 5);
    poly(ctx, [[142, 28], [150, 12], [158, 28]], '#eab308', '#854d0e', 2);
    // Sacred staff
    ctx.strokeStyle = '#ca8a04'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(238, 294); ctx.lineTo(238, 32); ctx.stroke();
    ell(ctx, 238, 26, 14, 14, '#fef08a', '#ca8a04', 3);
  });

  // ---------------- Projectile textures ----------------
  makeTex(scene, 'pr_dagger', 52, 22, (ctx) => {
    poly(ctx, [[4, 11], [14, 6], [40, 8], [48, 11], [40, 14], [14, 16]], '#e2e8f0', '#7c3aed', 2);
    ctx.fillStyle = '#a855f7'; ctx.fillRect(12, 8, 4, 6);
  });

  makeTex(scene, 'pr_ink', 56, 56, (ctx) => {
    const g = ctx.createRadialGradient(28, 28, 2, 28, 28, 24);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#fde047'); g.addColorStop(1, 'rgba(234,179,8,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(28, 28, 24, 0, Math.PI * 2); ctx.fill();
    ell(ctx, 28, 28, 10, 10, '#facc15', '#fef08a', 2);
  });

  makeTex(scene, 'pr_poison', 48, 48, (ctx) => {
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, '#ecfccb'); g.addColorStop(0.45, '#84cc16'); g.addColorStop(1, 'rgba(168,85,247,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(24, 24, 22, 0, Math.PI * 2); ctx.fill();
    ell(ctx, 24, 24, 11, 11, '#a3e635', '#4d7c0f', 2);
  });

  makeTex(scene, 'pr_lance', 80, 20, (ctx) => {
    poly(ctx, [[2, 10], [18, 3], [72, 6], [79, 10], [72, 14], [18, 17]], '#f0abfc', '#a855f7', 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(12, 8, 60, 4);
  });

  makeTex(scene, 'pr_rune', 52, 52, (ctx) => {
    ctx.save(); ctx.translate(26, 26); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(250,204,21,0.3)'; ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.fillRect(-15, -15, 30, 30); ctx.strokeRect(-15, -15, 30, 30);
    ctx.restore();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(18, 26); ctx.lineTo(34, 26); ctx.moveTo(26, 18); ctx.lineTo(26, 34); ctx.stroke();
  });

  makeTex(scene, 'pr_crystal', 44, 30, (ctx) => {
    poly(ctx, [[2, 15], [18, 3], [42, 15], [18, 27]], '#bae6fd', '#0284c7', 2);
    poly(ctx, [[10, 15], [20, 8], [34, 15]], '#ffffff', 'none', 0);
  });

  // ---------------- Floor tiles ----------------
  floorTile(scene, 'floor_shield_0', '#16241c', '#1d2f24', '#0b1510', '#4ade80', 'stone');
  floorTile(scene, 'floor_shield_1', '#1b2a3a', '#22354a', '#0f1c28', '#7dd3fc', 'stone');
  floorTile(scene, 'floor_shield_2', '#121a26', '#1a2536', '#090f18', '#34d399', 'tech');
  floorTile(scene, 'floor_yuan_0', '#14241d', '#1b2f25', '#09140f', '#a3e635', 'rune');
  floorTile(scene, 'floor_yuan_1', '#2b2117', '#372a1c', '#18120b', '#fbbf24', 'rune');
  floorTile(scene, 'floor_yuan_2', '#1f1b2e', '#2a2340', '#120e1c', '#c084fc', 'rune');
}
