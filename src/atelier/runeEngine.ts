// Pure geometry & spell-synthesis engine for Witch Hat Atelier x Grimoire Archive workshop.
// Canon rules (Kamome Shirahama / Witch Hat Atelier):
//  - Sigil (center) defines element (Fire, Water, Wind, Earth, Light).
//  - Signs / Keystones around the sigil shape behavior (column, dispersion, levitation, thrust, etc.).
//  - Closing the outer Ring activates the spell; larger & neater = stronger & more stable.
//  - Sign Inversion reverses a sign's effect; Nested rings combine spells; a ring with no sigil/sign explodes.

export interface Pt { x: number; y: number; }

export type SigilKind = 'fire' | 'water' | 'wind' | 'earth' | 'light';
export type SignKind = 'column' | 'dispersion' | 'levitation' | 'thrust' | 'attract' | 'bind' | 'expand' | 'repeat';

export interface SigilInfo { id: SigilKind; name: string; en: string; color: string; hex: number; desc: string; }
export const SIGILS: Record<SigilKind, SigilInfo> = {
  fire: { id: 'fire', name: '火元素印', en: 'PYRE SIGIL', color: '#fb923c', hex: 0xfb923c, desc: '烈焰与爆裂。碰撞或绽放时产生灼热火海与爆炸。' },
  water: { id: 'water', name: '水元素印', en: 'WATER SIGIL', color: '#38bdf8', hex: 0x38bdf8, desc: '流水与润泽。高速射流、范围水幕与甘霖降雨。' },
  wind: { id: 'wind', name: '风元素印', en: 'WIND SIGIL', color: '#5eead4', hex: 0x5eead4, desc: '疾风与浮力。风刃回旋、推进气流与飞行浮力核心。' },
  earth: { id: 'earth', name: '土元素印', en: 'EARTH SIGIL', color: '#fbbf24', hex: 0xfbbf24, desc: '岩土与晶石。地刺突起、晶盾护体与重力重压。' },
  light: { id: 'light', name: '光元素印', en: 'LIGHT SIGIL', color: '#fde047', hex: 0xfde047, desc: '星光与辉耀。贯穿光束、星芒闪耀，对魔晶护盾克制。' },
};

export const SIGIL_ORDER: SigilKind[] = ['fire', 'water', 'wind', 'earth', 'light'];

export interface SignInfo {
  id: SignKind; name: string; en: string; color: string;
  desc: string; invertedName: string; invertedDesc: string;
}
export const SIGNS: Record<SignKind, SignInfo> = {
  column: { id: 'column', name: '柱状楔符', en: 'COLUMN', color: '#7dd3fc', desc: '向单一方向高速喷射柱状流（直线贯穿光束/水柱/火柱）。', invertedName: '逆·重流抛射', invertedDesc: '反转：喷流改为高压低速的重型抛射弹，落点大范围爆炸！' },
  dispersion: { id: 'dispersion', name: '扩散楔符', en: 'DISPERSION', color: '#a5f3fc', desc: '让魔力向四周均匀扩散（放射状多向弹幕环）。', invertedName: '逆·聚束浓缩', invertedDesc: '反转：四散魔力收束为一点，凝成超贯穿聚能重炮！' },
  levitation: { id: 'levitation', name: '悬浮楔符', en: 'LEVITATION', color: '#e9d5ff', desc: '赋予轻盈悬浮力：灵弹追踪缓飞，飞行物获得向上浮力。', invertedName: '逆·重载下压', invertedDesc: '反转：悬浮力变为向下重压，弹道砸地震荡，飞行物下坠！' },
  thrust: { id: 'thrust', name: '推力楔符', en: 'THRUST', color: '#fca5a5', desc: '沿符号朝向施加推进力：弹道加速、推力加强，是飞行法阵的动力源。', invertedName: '逆·逆向推力', invertedDesc: '反转：推力方向调转 180°（可用于飞行减速、反向推进与刹车！）。' },
  attract: { id: 'attract', name: '拉拽楔符', en: 'ATTRACT', color: '#c084fc', desc: '在落点生成引力漩涡，把周围魔物与敌人向中心拉扯并持续绞伤。', invertedName: '逆·排斥冲击', invertedDesc: '反转：引力变斥力！释放强力环形冲击波把周围敌人狠狠弹开。' },
  bind: { id: 'bind', name: '束缚楔符', en: 'BIND', color: '#fde047', desc: '绘制金色束缚锁链，禁锢范围内敌人使其无法移动。', invertedName: '逆·净化解封', invertedDesc: '反转：解除封印净化邪气——驱散敌方弹幕并为施法者恢复生命！' },
  expand: { id: 'expand', name: '扩大楔符', en: 'EXPANSION', color: '#f9a8d4', desc: '扩张法阵作用范围与弹体体积（如扩大之印），覆盖更广。', invertedName: '逆·缩小精炼', invertedDesc: '反转：施放「缩小印」！体积缩小换取更高伤害、穿透与弹速！' },
  repeat: { id: 'repeat', name: '重复楔符', en: 'REPETITION', color: '#bef264', desc: '触发回响重复：法阵激活后每隔片刻自动重复施放同一法术。', invertedName: '逆·蓄能延时爆', invertedDesc: '反转：延迟引爆——法阵先静默蓄能膨胀，随后一次性轰出巨额星爆！' },
};

export const SIGN_ORDER: SignKind[] = ['column', 'dispersion', 'levitation', 'thrust', 'attract', 'bind', 'expand', 'repeat'];

export interface PlacedSign {
  id: string;
  kind: SignKind;
  x: number;
  y: number;
  angle: number; // orientation in radians
  inverted: boolean;
}

export interface PlacedSigil {
  kind: SigilKind;
  x: number;
  y: number;
  size?: number; // visual radius of sigil (default 38)
}

export interface RingFit {
  id: string;
  cx: number;
  cy: number;
  r: number;
  errRatio: number;
  coverage: number; // 0..1 via 72 angular bins
  closed: boolean;
  pts: Pt[];
}

export interface StarPoly {
  sides: number; // 3..8
  r: number; // radius
}

export interface SpellProfile {
  closed: boolean;
  castable: boolean;
  rings: RingFit[]; // closed rings, outermost first
  openRings: RingFit[];
  outer: RingFit | null;
  sigil: PlacedSigil | null; // active sigil inside outer ring
  rawSigil: PlacedSigil | null;
  signs: PlacedSign[]; // active signs inside outer ring
  rawSigns: PlacedSign[];
  outsideSignsCount: number;
  starPoly: StarPoly | null;
  neatness: number; // 0..100
  symmetry: number; // 0..100
  stability: number; // 0..100
  sizeFactor: number;
  nestedBonus: number;
  power: number;
  range: number;
  effectRadius: number;
  speedMult: number;
  repeatWaves: number;
  burstCount: number; // radial projectiles for burst mode (0 if none)
  focusBolt: boolean; // dispersion inverted
  beamCount: number; // piercing column bolts
  heavyLob: boolean;
  homing: number;
  vortexCount: number;
  repulseCount: number;
  bindSeconds: number;
  cleanse: boolean;
  sizeScale: number;
  pierceBonus: number;
  gravityCrush: number;
  delayCharge: number;
  pureRingExplosion: boolean;
  elemColor: string;
  elemHex: number;
  name: string;
  enName: string;
  tag: string;
  desc: string;
  traits: string[];
  warnings: string[];
  grade: 'SS' | 'S' | 'A' | 'B' | 'C';
  // Flight specific vectors (for Skysoaring seal)
  flightLift: number; // upward accel px/s^2 contribution (per levitation)
  flightThrustX: number;
  flightThrustY: number;
}

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Least-squares circle fit (Kasa algebraic fit with tiny regularization) + 72-bin angular coverage
export function fitCircleFromPoints(pts: Pt[], id = 'r'): { cx: number; cy: number; r: number; errRatio: number; coverage: number } | null {
  const n = pts.length;
  if (n < 5) return null;
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0;
  for (const p of pts) {
    const z = p.x * p.x + p.y * p.y;
    sx += p.x; sy += p.y; sxx += p.x * p.x; syy += p.y * p.y; sxy += p.x * p.y;
    sxz += p.x * z; syz += p.y * z; sz += z;
  }
  // Solve [sxx sxy sx; sxy syy sy; sx sy n] * [A, B, C]^T = [sxz, syz, sz]^T
  const m = [
    [sxx, sxy, sx],
    [sxy, syy, sy],
    [sx, sy, n + 1e-6],
  ];
  const b = [sxz, syz, sz];
  // Gaussian elimination with partial pivot
  for (let col = 0; col < 3; col++) {
    let piv = col;
    for (let r = col + 1; r < 3; r++) {
      const mr = m[r], mp = m[piv];
      if (mr && mp && Math.abs(mr[col]) > Math.abs(mp[col])) piv = r;
    }
    if (piv !== col) {
      const tmp = m[col] as number[]; m[col] = m[piv] as number[]; m[piv] = tmp;
      const tb = b[col] as number; b[col] = b[piv] as number; b[piv] = tb;
    }
    const rowC = m[col];
    if (!rowC) return null;
    const diag = rowC[col] || 1e-9;
    for (let r = col + 1; r < 3; r++) {
      const rowR = m[r]; if (!rowR) continue;
      const f = (rowR[col] || 0) / diag;
      for (let k = col; k < 3; k++) rowR[k] = (rowR[k] || 0) - f * (rowC[k] || 0);
      b[r] = (b[r] || 0) - f * (b[col] || 0);
    }
  }
  const C = (b[2] || 0) / ((m[2]?.[2]) || 1e-9);
  const B = ((b[1] || 0) - (m[1]?.[2] || 0) * C) / ((m[1]?.[1]) || 1e-9);
  const A = ((b[0] || 0) - (m[0]?.[2] || 0) * C - (m[0]?.[1] || 0) * B) / ((m[0]?.[0]) || 1e-9);
  const cx = A / 2, cy = B / 2;
  const rVal = C + cx * cx + cy * cy;
  const r = rVal > 0 ? Math.sqrt(rVal) : 0;
  if (r < 1) return null;
  let sumSq = 0;
  const bins = new Uint8Array(72);
  const markAngle = (a: number) => {
    const b = (Math.floor(((a + Math.PI) / (Math.PI * 2)) * 72) + 72) % 72;
    bins[b] = 1;
  };
  for (const p of pts) {
    const d = Math.hypot(p.x - cx, p.y - cy);
    sumSq += (d - r) * (d - r);
    markAngle(Math.atan2(p.y - cy, p.x - cx));
  }
  // Interpolate along consecutive segments so sparse pointermove points (fast hand-drawn circles) still trace full arc!
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const aa = Math.atan2(a.y - cy, a.x - cx);
    const ab = Math.atan2(b.y - cy, b.x - cx);
    const diff = wrapAngle(ab - aa);
    if (Math.abs(diff) > 1.6) continue; // skip huge jumps between separate arc lifts
    const mx = (a.x + b.x) / 2 - cx, my = (a.y + b.y) / 2 - cy;
    const midD = Math.hypot(mx, my);
    if (Math.abs(midD - r) > r * 0.38) continue; // skip chords cutting through interior
    const steps = Math.max(1, Math.ceil(Math.abs(diff) / 0.035));
    for (let k = 1; k < steps; k++) markAngle(aa + (diff * k) / steps);
  }
  let covered = 0;
  for (let i = 0; i < 72; i++) if (bins[i]) covered++;
  const sigma = Math.sqrt(sumSq / n);
  return { cx, cy, r, errRatio: sigma / r, coverage: covered / 72 };
}

function arcCandidate(pts: Pt[]): { cx: number; cy: number; r: number; errRatio: number; coverage: number } | null {
  if (pts.length < 6) return null;
  const fit = fitCircleFromPoints(pts);
  if (!fit) return null;
  if (fit.r < 38 || fit.r > 375 || fit.errRatio > 0.25 || fit.coverage < 0.07) return null;
  return fit;
}

export function analyzeStrokeToRing(pts: Pt[], id: string): RingFit | null {
  const fit = arcCandidate(pts);
  if (!fit) return null;
  const { cx, cy, r, errRatio, coverage } = fit;
  if (coverage < 0.5) return null;
  const closed = coverage >= 0.86 && errRatio <= 0.22;
  return { id, cx, cy, r, errRatio, coverage, closed, pts };
}

export function strokeIsRingCandidate(pts: Pt[]): boolean {
  return arcCandidate(pts) !== null;
}

export function ringNeatness(rf: RingFit): number {
  return clamp(100 - rf.errRatio * 420, 25, 100);
}

// Cluster arc strokes that describe the same circle (so drawing a ring in 2 or 3 pen lifts still forms ONE ring!)
export function clusterStrokeRings(strokes: Pt[][]): RingFit[] {
  const cands: { cx: number; cy: number; r: number; pts: Pt[] }[] = [];
  for (let i = 0; i < strokes.length; i++) {
    const pts = strokes[i] || [];
    const fit = arcCandidate(pts);
    if (fit) cands.push({ cx: fit.cx, cy: fit.cy, r: fit.r, pts: pts.map((p) => ({ ...p })) });
  }
  cands.sort((a, b) => b.pts.length - a.pts.length);
  let clusters: { cx: number; cy: number; r: number; pts: Pt[] }[] = [];
  for (const c of cands) {
    const hit = clusters.find((m) => Math.hypot(m.cx - c.cx, m.cy - c.cy) < Math.max(26, c.r * 0.14) && Math.abs(m.r - c.r) < Math.max(20, c.r * 0.13));
    if (hit) {
      hit.pts = hit.pts.concat(c.pts);
      const f = fitCircleFromPoints(hit.pts);
      if (f) { hit.cx = f.cx; hit.cy = f.cy; hit.r = f.r; }
    } else {
      clusters.push({ cx: c.cx, cy: c.cy, r: c.r, pts: c.pts });
    }
  }
  const merged: typeof clusters = [];
  for (const c of clusters) {
    const hit = merged.find((m) => Math.hypot(m.cx - c.cx, m.cy - c.cy) < Math.max(26, c.r * 0.14) && Math.abs(m.r - c.r) < Math.max(20, c.r * 0.13));
    if (hit) {
      hit.pts = hit.pts.concat(c.pts);
      const f = fitCircleFromPoints(hit.pts);
      if (f) { hit.cx = f.cx; hit.cy = f.cy; hit.r = f.r; }
    } else merged.push(c);
  }
  clusters = merged;

  return clusters.map((cl, i) => {
    const f = fitCircleFromPoints(cl.pts)!;
    const closed = f.coverage >= 0.86 && f.errRatio <= 0.22;
    return { id: `rc_${i}`, cx: f.cx, cy: f.cy, r: f.r, errRatio: f.errRatio, coverage: f.coverage, closed, pts: cl.pts };
  });
}

// Close every open ring cluster by bridging only its uncovered angular bins
export function closeOpenRingStrokes(strokes: Pt[][]): Pt[][] {
  const next = strokes.map((s) => s.map((p) => ({ ...p })));
  const clusters = clusterStrokeRings(strokes);
  for (const rf of clusters) {
    if (rf.closed || rf.coverage < 0.2) continue;
    const bins = new Uint8Array(72);
    for (const p of rf.pts) {
      const a = Math.atan2(p.y - rf.cy, p.x - rf.cx);
      const b = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 72);
      bins[(b + 72) % 72] = 1;
    }
    const visitedRun = new Uint8Array(72);
    for (let b = 0; b < 72; b++) {
      if (bins[b] === 1 || visitedRun[b] === 1) continue;
      let len = 0;
      while (len < 72 && bins[(b + len) % 72] === 0) { visitedRun[(b + len) % 72] = 1; len++; }
      const baseStart = ((b - 0.6) / 72) * Math.PI * 2 - Math.PI;
      const span = ((len + 1.2) / 72) * Math.PI * 2;
      const steps = Math.max(6, Math.ceil((len + 2) * 1.5));
      const seg: Pt[] = [];
      for (let k = 0; k <= steps; k++) {
        const a = baseStart + (k / steps) * span;
        seg.push({ x: rf.cx + Math.cos(a) * rf.r, y: rf.cy + Math.sin(a) * rf.r });
      }
      next.push(seg);
    }
  }
  return next;
}

export function ringToStroke(r: number, cx = 400, cy = 400, startA = 0, endA = Math.PI * 2, count = 96): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= count; i++) {
    const a = startA + ((endA - startA) * i) / count;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

export function makeSign(kind: SignKind, x: number, y: number, angle: number, inverted = false, id = ''): PlacedSign {
  return { id: id || `s_${Math.random().toString(36).slice(2, 9)}`, kind, x, y, angle, inverted };
}

function computeSymmetry(signs: PlacedSign[], cx: number, cy: number): number {
  if (signs.length === 0) return 60;
  if (signs.length === 1) return 80;
  const angles = signs.map((s) => Math.atan2(s.y - cy, s.x - cx)).sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 0; i < angles.length; i++) {
    const a1 = angles[i] ?? 0;
    const a2 = i + 1 < angles.length ? (angles[i + 1] ?? 0) : (angles[0] ?? 0) + Math.PI * 2;
    gaps.push(Math.max(0.05, a2 - a1));
  }
  const mean = (Math.PI * 2) / gaps.length;
  let sq = 0;
  for (const g of gaps) sq += (g - mean) * (g - mean);
  const sd = Math.sqrt(sq / gaps.length) / mean;
  return clamp(Math.round(100 - sd * 125), 15, 100);
}

export function analyzeSpell(
  strokes: Pt[][],
  rawSigns: PlacedSign[],
  rawSigil: PlacedSigil | null,
  starPoly: StarPoly | null = null,
): SpellProfile {
  const allClusters = clusterStrokeRings(strokes);
  const closedMerged = allClusters.filter((r) => r.closed).sort((a, b) => b.r - a.r);
  const openMerged = allClusters.filter((r) => !r.closed).sort((a, b) => b.r - a.r);
  const outer = closedMerged[0] || null;
  const closed = !!outer;

  const activeSigns: PlacedSign[] = [];
  let outsideSignsCount = 0;
  for (const s of rawSigns) {
    if (outer && Math.hypot(s.x - outer.cx, s.y - outer.cy) <= outer.r * 0.98) activeSigns.push(s);
    else outsideSignsCount++;
  }

  const activeSigil = rawSigil && (!outer || Math.hypot(rawSigil.x - outer.cx, rawSigil.y - outer.cy) <= outer.r * 0.95) ? rawSigil : null;
  const neatness = outer ? Math.round(ringNeatness(outer) + (starPoly && starPoly.r > outer.r * 0.3 && starPoly.r < outer.r * 0.95 ? 3 : 0)) : 0;
  const neatClamped = Math.min(100, neatness);
  const symmetry = outer ? computeSymmetry(activeSigns, outer.cx, outer.cy) : 50;
  const sizeFactor = outer ? clamp(outer.r / 185, 0.55, 2.15) : 1;

  // Count sign kinds (normal & inverted separately)
  const cnt: Record<string, number> = {};
  for (const s of activeSigns) {
    const k = s.kind + (s.inverted ? '_inv' : '');
    cnt[k] = (cnt[k] || 0) + 1;
  }
  const eff = (k: string) => {
    const n = cnt[k] || 0;
    return n <= 4 ? n : 4 + Math.sqrt(n - 4);
  };

  const pureRingExplosion = !!closed && !activeSigil && activeSigns.length === 0;
  const stability = closed
    ? clamp(Math.round(neatClamped * 0.62 + symmetry * 0.38) - (pureRingExplosion ? 35 : 0), 8, 99)
    : 0;

  const nestedBonus = closed ? 1 + 0.18 * (closedMerged.length - 1) : 1;
  const neatMult = 0.7 + neatClamped / 330;
  const symMult = 0.55 + stability / 220;

  let sizeScale = 1, powerMul = 1, rangeMul = 1, speedMult = 1;
  let burstCount = 0, beamCount = 0;
  let focusBolt = false, heavyLob = false;
  let homing = 0, vortexCount = 0, repulseCount = 0, bindSeconds = 0, cleanse = false;
  let pierceBonus = 0, gravityCrush = 0, delayCharge = 0;
  let repeatWaves = 1;

  // Signs application
  const col = eff('column');
  if (col > 0) { beamCount += Math.min(5, Math.round(col)); powerMul *= 1 + 0.22 * col; rangeMul *= 1 + 0.2 * col; }
  const colInv = eff('column_inv');
  if (colInv > 0) { heavyLob = true; powerMul *= 1 + 0.3 * colInv; speedMult *= 0.78; }

  const disp = eff('dispersion');
  if (disp > 0) { burstCount = Math.round(8 + 6 * disp); powerMul *= Math.max(0.62, 1 - 0.055 * disp); }
  const dispInv = eff('dispersion_inv');
  if (dispInv > 0) { focusBolt = true; powerMul *= 1 + 0.45 * dispInv; rangeMul *= 1.2; }

  const lev = eff('levitation');
  if (lev > 0) { homing = 2.2 + lev * 0.9; }
  const levInv = eff('levitation_inv');
  if (levInv > 0) { gravityCrush = levInv; powerMul *= 1 + 0.12 * levInv; }

  const att = eff('attract');
  if (att > 0) vortexCount = Math.min(5, Math.round(att));
  const attInv = eff('attract_inv');
  if (attInv > 0) repulseCount = Math.min(5, Math.round(attInv));

  const bnd = eff('bind');
  if (bnd > 0) bindSeconds = 2.2 * bnd;
  const bndInv = eff('bind_inv');
  if (bndInv > 0) cleanse = true;

  const exp = eff('expand');
  if (exp > 0) { sizeScale *= clamp(Math.pow(1.32, exp), 1, 2.6); speedMult *= Math.pow(0.92, exp); }
  const expInv = eff('expand_inv');
  if (expInv > 0) { sizeScale *= clamp(Math.pow(0.72, expInv), 0.36, 1); powerMul *= 1 + 0.3 * expInv; pierceBonus += Math.round(expInv * 2); speedMult *= Math.pow(1.22, expInv); }

  const rep = eff('repeat');
  if (rep > 0) repeatWaves = Math.min(6, 1 + Math.round(rep));
  const repInv = eff('repeat_inv');
  if (repInv > 0) { delayCharge = repInv; powerMul *= 1 + 0.85 * repInv; }

  const sigil = activeSigil?.kind || null;
  const baseDmgMap: Record<string, number> = { fire: 58, water: 44, wind: 38, earth: 52, light: 50 };
  const baseDmg = sigil ? (baseDmgMap[sigil] ?? 50) : (pureRingExplosion ? 128 : 0);
  const power = closed ? Math.round(baseDmg * powerMul * sizeFactor * nestedBonus * neatMult * symMult * (focusBolt ? 1.25 : 1)) : 0;
  const range = closed ? Math.round(520 * rangeMul * (0.8 + sizeFactor * 0.2)) : 0;
  const effectRadius = closed ? Math.round((pureRingExplosion ? 135 : 105 + burstCount * 1.4) * sizeScale * (0.8 + sizeFactor * 0.25)) : 0;

  // Flight vectors from levitation & thrust signs
  let flightLift = 0, flightThrustX = 0, flightThrustY = 0;
  if (sigil === 'wind') flightLift += 130; // wind sigil innate slight buoyancy
  if (col > 0 || focusBolt) flightThrustX += 80 * (col + (focusBolt ? 2 : 0)); // strong jet push along aim/right
  for (const s of activeSigns) {
    if (s.kind === 'levitation') {
      flightLift += s.inverted ? -230 : 210; // gravity acceleration offset (~ -210 downward gravity balanced by +210 levitation)
    } else if (s.kind === 'thrust') {
      const dirA = s.angle + (s.inverted ? Math.PI : 0);
      // Slight downward-bias compensation none; pure vector
      const f = 210;
      flightThrustX += Math.cos(dirA) * f;
      flightThrustY += Math.sin(dirA) * f;
    } else if (s.kind === 'expand' && !s.inverted) {
      flightThrustX *= 1.06; flightLift *= 1.05;
    }
  }

  const elemInfo = sigil ? SIGILS[sigil] : null;
  const elemColor = pureRingExplosion ? '#e879f9' : (elemInfo ? elemInfo.color : '#cbd5e1');
  const elemHex = pureRingExplosion ? 0xe879f9 : (elemInfo ? elemInfo.hex : 0x94a3b8);

  // Name synthesis (canon spell names take priority when matching structure!)
  let name = '未闭合的墨稿';
  let enName = 'DORMANT DRAFT';
  let tag = '休眠中';
  let desc = closed ? '' : '外环尚未闭合成圆——法阵只有在外环闭合时才会被激活（可留缺口蓄势，点击「补全闭合」激活）。';
  const traits: string[] = [];
  if (beamCount > 0) traits.push(`${beamCount > 1 ? beamCount + ' 束' : ''}柱状贯穿流`);
  if (burstCount > 0) traits.push(`${burstCount} 向放射扩散`);
  if (focusBolt) traits.push('聚束超贯穿重炮');
  if (homing > 0) traits.push('悬浮追踪灵弹');
  if (gravityCrush > 0) traits.push('重载下压砸击');
  if (vortexCount > 0) traits.push('引力漩涡牵引');
  if (repulseCount > 0) traits.push('排斥冲击波');
  if (bindSeconds > 0) traits.push(`锁链禁锢 ${bindSeconds.toFixed(1)}s`);
  if (cleanse) traits.push('净化解封·回血消弹');
  if (repeatWaves > 1) traits.push(`回响重复 ×${repeatWaves}`);
  if (delayCharge > 0) traits.push('蓄能延迟星爆');
  if (sizeScale > 1.15) traits.push(`扩大印 ×${sizeScale.toFixed(2)}`);
  if (sizeScale < 0.9) traits.push(`缩小精炼 ×${sizeScale.toFixed(2)}`);
  if (pierceBonus > 0) traits.push(`额外穿透 +${pierceBonus}`);
  if (closedMerged.length > 1) traits.push(`嵌套圆环 ×${closedMerged.length}（共鸣 +${Math.round((nestedBonus - 1) * 100)}%）`);

  if (closed) {
    const sname = sigil ? SIGILS[sigil].name.replace('元素印', '') : '';
    const has = (k: SignKind) => activeSigns.some((s) => s.kind === k && !s.inverted);
    const hasInv = (k: SignKind) => activeSigns.some((s) => s.kind === k && s.inverted);

    if (pureRingExplosion) {
      name = '无铭爆环 · 空阵暴走';
      enName = 'UNINSCRIBED DISCHARGE';
      tag = '原作禁则彩蛋';
      desc = '只画了外环，中心没有元素印、周围也没有楔符——闭合的一瞬，被封锁的墨水魔力失去约束，化作纯粹的能量爆炸！';
    } else if (sigil === 'wind' && (has('levitation')) && (has('thrust') || beamCount > 0)) {
      name = '天翔滑翔阵 · Skysoaring Seal';
      enName = 'SKYSOARING SEAL';
      tag = '原作经典 · 王冠试炼';
      desc = '风之印记沉入阵底，悬浮与推力楔符横跨阵面——这正是可可在「王冠同意测试」中让木船与披风飞上天空的飞行法阵！';
    } else if (sigil === 'water' && has('column') && !has('dispersion')) {
      name = repeatWaves > 1 ? '连珠水柱阵 · Watershot Repeating' : '水弹喷射阵 · Watershot Seal';
      enName = 'WATERSHOT SEAL';
      tag = '原作经典 · 柱状射流';
      desc = '柱状楔符把流水压成高压射流，如同高压水炮般直线贯穿而出；取消扩散令每一滴水都凝聚成锋刃。';
    } else if (sigil === 'water' && (has('levitation') || has('dispersion'))) {
      name = has('levitation') && has('dispersion') ? '唤雨甘霖阵 · Rainbringer Seal' : has('levitation') ? '浮游水滴阵 · Floating Drops' : '散水雨幕阵';
      enName = has('levitation') ? 'RAINBRINGER SEAL' : 'DISPERSION WATER SEAL';
      tag = has('levitation') ? '原作经典 · 水云悬浮' : '水幕扩散';
      desc = has('levitation') && has('dispersion')
        ? '悬浮令水云停在空中，扩散令其化为漫天甘霖洒落——是浇灌苗床、扑灭烈焰的著名生活魔法。'
        : '以水元素印为源，楔符将魔力塑形成轻盈浮游的水珠与散落水幕。';
    } else if (sigil === 'fire' && (beamCount > 0 || burstCount > 0)) {
      name = burstCount > 0 ? '炎环爆散阵 · Pyre Nova' : '烈焰贯柱阵 · Pyre Pillar';
      enName = burstCount > 0 ? 'PYRE NOVA SEAL' : 'PYRE COLUMN SEAL';
      tag = '火系战阵';
      desc = burstCount > 0 ? '烈焰随扩散楔符向八方炸裂成环状火浪，将靠近的魔物尽数吞噬。' : '压缩的火元素被柱状楔符整束喷出，化作炽白贯穿火柱。';
    } else if (sigil === 'fire') {
      name = '浮焰火球阵 · Pyreball Seal';
      enName = 'PYREBALL SEAL';
      tag = '原作经典 · 浮焰火球';
      desc = '火元素印落入闭合圆环，绽放成一团悬浮炽烈火球，命中时炸开灼热火星。';
    } else if (sigil === 'light' && beamCount > 0) {
      name = focusBolt ? '极光聚束阵 · Prismatic Beam' : '光之束阵 · Light Beam Seal';
      enName = 'LIGHT BEAM SEAL';
      tag = '原作经典 · 贯穿光束';
      desc = '光元素在柱状结构引导下凝成极细极亮的辉光射束，轻易洞穿魔晶护盾。';
    } else if (sigil === 'light' && (has('levitation') || burstCount > 0)) {
      name = '光鸟信标阵 · Bird of Light Beacon';
      enName = 'BIRD OF LIGHT BEACON';
      tag = '原作经典 · 光鸟信标';
      desc = '悬浮与光元素交织，化作展翅的光之飞鸟与星芒信标，在夜空中照亮旅人前路。';
    } else if (sigil === 'earth' && gravityCrush > 0) {
      name = '山岳重压阵 · Lithic Crush';
      enName = 'LITHIC CRUSH SEAL';
      tag = '土系重压';
      desc = '把悬浮符号倒过来画——托举之力反转为山岳之重，岩晶轰然砸向大地。';
    } else {
      const topSign = activeSigns.length > 0 ? SIGNS[activeSigns[0]!.kind] : null;
      const invMark = activeSigns.some((s) => s.inverted) ? '·逆' : '';
      name = `${sname}之印${topSign ? '·' + topSign.name.replace('楔符', '') + '之阵' : '·纯素阵'}${invMark}`;
      enName = `${sigil ? sigil.toUpperCase() : 'ARCANE'} GLYPH`;
      tag = invMark ? '含反转楔符' : '自创法阵';
      desc = `以${elemInfo?.name || '无铭墨水'}为核心，由 ${activeSigns.length} 枚楔符塑形、${closedMerged.length} 层圆环收束的原创法阵。效果取决于楔符的种类、朝向与对称排布。`;
    }

    if (stability < 55) desc += '（注意：当前稳定度偏低，魔力流向可能偏移，建议补全圆度或对称摆放楔符。）';
  }

  const warnings: string[] = [];
  if (!closed && openMerged.length > 0) warnings.push('检测到留有缺口的圆环：补上缺口即可激活法阵！');
  else if (!closed) warnings.push('尚未画出外环：用自由笔绕一圈，或用「规尺画圆」工具拉出闭合外环。');
  if (outsideSignsCount > 0) warnings.push(`${outsideSignsCount} 枚楔符位于外环之外，未被回路连接（移入环内才会生效）。`);
  if (rawSigil && outer && !activeSigil) warnings.push('元素印不在最外环之内，当前未生效。');
  if (closed && symmetry < 45 && activeSigns.length >= 3) warnings.push('楔符分布偏离对称（一边过重），魔力输出有失稳倾向。');
  if (pureRingExplosion) warnings.push('原作禁则：外环内空无一物时，闭合瞬间会发生无差别爆炸！');

  const score = closed
    ? power * 0.95 + neatClamped * 7 + symmetry * 4 + (closedMerged.length - 1) * 85 + activeSigns.length * 22
    : 0;
  const grade: SpellProfile['grade'] = !closed ? 'C' : score >= 1120 ? 'SS' : score >= 880 ? 'S' : score >= 650 ? 'A' : score >= 440 ? 'B' : 'C';

  return {
    closed, castable: closed && (activeSigil !== null || pureRingExplosion),
    rings: closedMerged, openRings: openMerged, outer,
    sigil: activeSigil, rawSigil, signs: activeSigns, rawSigns, outsideSignsCount, starPoly,
    neatness: neatClamped, symmetry, stability, sizeFactor, nestedBonus,
    power, range, effectRadius, speedMult, repeatWaves, burstCount, focusBolt, beamCount, heavyLob,
    homing, vortexCount, repulseCount, bindSeconds, cleanse, sizeScale, pierceBonus, gravityCrush, delayCharge,
    pureRingExplosion, elemColor, elemHex, name, enName, tag, desc, traits, warnings, grade,
    flightLift, flightThrustX, flightThrustY,
  };
}

export { wrapAngle };
