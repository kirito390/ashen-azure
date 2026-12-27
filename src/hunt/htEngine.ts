// 《源初织者 · 神格狩猎》60Hz 固定步长纯逻辑引擎（无 DOM / 无 localStorage 依赖，可在 Node 仿真）
import {
  HT_HEROES, HT_HERO_MAP, HT_BOSS_MAP, HT_FOODS, MAP_POS,
  type HTHeroId, type HTBossId, type HTFoodId, type HTFoodDef, type HTBossDef, type HTHeroDef, type HTBossMove, type HTPartDef,
} from './htData';

export interface HTInput {
  left: boolean; right: boolean; up: boolean; down: boolean;
  lp: boolean; hp: boolean; skill: boolean; dodge: boolean; guard: boolean;
  ult: boolean; divine: boolean; rescue: boolean;
}

export function emptyHTInput(): HTInput {
  return { left: false, right: false, up: false, down: false, lp: false, hp: false, skill: false, dodge: false, guard: false, ult: false, divine: false, rescue: false };
}

export type HeroLifeState = 'normal' | 'roll' | 'downed' | 'out';
export type BossStateKind = 'move' | 'windup' | 'recover' | 'stagger' | 'stun';

export interface HTHeroState {
  id: HTHeroId;
  idx: number;
  def: HTHeroDef;
  x: number; y: number; vx: number; vy: number;
  facing: number; // 弧度朝向
  hp: number; maxHp: number;
  shield: number; shieldT: number;
  state: HeroLifeState;
  rollT: number; rollCd: number; rollAngle: number;
  invulnT: number; pdCd: number; hasteT: number;
  charging: boolean; chargeT: number; aiWantCharge: number;
  atkCd: number; skillCd: number;
  pose: 'idle' | 'atk'; poseT: number; hitFlashT: number;
  lpStep: number; lastLpAt: number;
  guardHold: number; guarding: boolean; parryT: number; parryFlashT: number;
  burst: { left: number; interval: number; t: number; dmg: number; partMul: number } | null;
  downT: number; reviveProg: number; outT: number; lastHitAgo: number;
  divineT: number; divineKCd: number; divineLCd: number;
  weaponLv: number; food: HTFoodDef;
  aiCycleT: number;
  prevIn: HTInput;
}

export interface HTPartState {
  def: HTPartDef;
  hp: number; maxHp: number; broken: boolean;
}

export interface HTBossState {
  id: HTBossId;
  def: HTBossDef;
  x: number; y: number; angle: number; radius: number;
  hp: number; maxHp: number;
  phase2: boolean;
  stagger: number;
  state: BossStateKind;
  stateT: number; stateDur: number;
  move: HTBossMove | null;
  batchId: number;
  moveCds: Record<string, number>;
  parts: HTPartState[];
  shackleT: number; vortexSlowT: number; atkAnimT: number;
  dashT: number; dashVx: number; dashVy: number;
  execUsed: boolean;
  staggerCount: number;
  hitFlashT: number;
  enrageRoarT: number;
}

export interface HTTelegraph {
  id: number;
  batchId: number;
  kind: 'circle' | 'cone' | 'line' | 'ring';
  x: number; y: number;
  angle: number;
  r: number; rIn: number; len: number; w: number; halfAngle: number;
  windup: number; t: number;
  anchorBoss: boolean;      // 圆心/环心跟随巨兽
  followOrigin: boolean;    // 扇形/直线起点跟随巨兽
  followAngle: boolean;     // 前摇前 62% 角度跟随巨兽，之后锁定
  damage: number; color: string; label: string; moveId: string;
  lingering: number; parryInterrupt: boolean; dashDist: number;
}

export interface HTHazard {
  id: number; x: number; y: number; r: number; t: number; life: number; tickT: number;
  damage: number; color: string; label: string;
}

export interface HTProjectile {
  id: number; ownerIdx: number; x: number; y: number; vx: number; vy: number; r: number;
  dmg: number; partMul: number; pierce: number; graceT: number; life: number;
  kind: 'blade' | 'bolt' | 'lance' | 'divine'; color: string;
}

export interface HTPickup {
  id: number; x: number; y: number; kind: 'mat' | 'godcore';
  matName?: string; qty: number; t: number; color: string;
}

export interface HTVortex {
  id: number; x: number; y: number; r: number; t: number; life: number; tickT: number; dmg: number; ownerIdx: number;
}

export interface HTFx {
  id: number; kind: 'slash' | 'ring' | 'burst' | 'beam' | 'text' | 'godBeast' | 'pillar' | 'heal' | 'slashWave';
  x: number; y: number; x2?: number; y2?: number; angle?: number; r?: number; w?: number;
  color: string; life: number; maxLife: number; text?: string; size?: number; img?: string;
}

export interface HTCinematic {
  kind: 'ult' | 'divine';
  heroId: HTHeroId;
  t: number; dur: number;
  name: string; quote: string; art: string;
}

export interface HTStats {
  dmgDealt: number; maxCombo: number; partsBroken: number; staggers: number; executions: number;
  parries: number; perfectDodges: number; unisons: number; divines: number; rescues: number;
  carts: number; damageTaken: number;
}

export interface HTMatchState {
  tick: number;
  bossId: HTBossId;
  elder: boolean;
  foodId: HTFoodId;
  food: HTFoodDef;
  heroes: HTHeroState[];
  heroIdx: number;
  boss: HTBossState;
  telegraphs: HTTelegraph[];
  hazards: HTHazard[];
  projectiles: HTProjectile[];
  pickups: HTPickup[];
  vortexes: HTVortex[];
  fx: HTFx[];
  energy: number;            // 团队共鸣能量 0..100（R 合体大招）
  divineGauge: number;       // 神格槽 0..100（F 神格凭依变身）
  faints: number;            // 猫车次数，满 3 失败
  maxFaints: number;
  timeLeft: number;
  limitSec: number;
  elapsed: number;
  phase: 'fight' | 'win' | 'fail';
  failReason: string;
  cutin: HTCinematic | null;
  banner: { text: string; sub: string; color: string; t: number } | null;
  slowmoT: number;
  shake: number;
  flash: { color: string, alpha: number, t: number } | null;
  rng: number;
  nextId: number;
  nextBatch: number;
  combo: { count: number; dmg: number; t: number };
  lootMats: Record<string, number>;
  autoPilot: boolean;
  debugIdleTeamT: number;
  mouseWorld: { x: number; y: number } | null;
  mouseAimFreshT: number;
  logs: string[];
  events: { type: string; text?: string }[];
  stats: HTStats;
}

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

function rand(s: HTMatchState): number {
  // mulberry32 可复现种子随机
  s.rng = (s.rng + 0x6D2B79F5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rr(s: HTMatchState, a: number, b: number): number { return a + (b - a) * rand(s); }

export function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}
function angDiff(a: number, b: number): number {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
function lerpAngle(a: number, b: number, t: number): number {
  return a + angDiff(b, a) * Math.min(1, Math.max(0, t));
}
export function clampArena(x: number, y: number): { x: number; y: number } {
  const dx = (x - MAP_POS.cx) / MAP_POS.rx;
  const dy = (y - MAP_POS.cy) / MAP_POS.ry;
  const l = Math.hypot(dx, dy);
  if (l <= 1) return { x, y };
  return { x: MAP_POS.cx + (dx / l) * MAP_POS.rx, y: MAP_POS.cy + (dy / l) * MAP_POS.ry };
}

function pushFx(s: HTMatchState, fx: Omit<HTFx, 'id' | 'maxLife'>): void {
  s.fx.push({ ...fx, id: s.nextId++, maxLife: fx.life });
  if (s.fx.length > 240) s.fx.splice(0, s.fx.length - 240);
}

function burstFx(s: HTMatchState, x: number, y: number, color: string, n: number, spd: number): void {
  // 用环形 + 多束短线表现粒子爆发，避免 fx 数量爆炸
  for (let i = 0; i < Math.min(n, 10); i++) {
    const a = (i / Math.min(n, 10)) * TAU + rand(s) * 0.4;
    const r = spd * 0.08 * rr(s, 0.6, 1.2);
    pushFx(s, { kind: 'beam', x, y, x2: x + Math.cos(a) * r, y2: y + Math.sin(a) * r, color, life: 0.26, w: 3 });
  }
  pushFx(s, { kind: 'ring', x, y, r: Math.max(24, spd * 0.16), color, life: 0.36, w: 3 });
}

function setBanner(s: HTMatchState, text: string, sub: string, color: string, dur = 2.6): void {
  s.banner = { text, sub, color, t: dur };
}
function addLog(s: HTMatchState, text: string): void {
  s.logs.unshift(text);
  if (s.logs.length > 28) s.logs.length = 28;
}

export interface HTCreateOptions {
  bossId: HTBossId;
  heroWeaponLv: Record<HTHeroId, number>;
  foodId: HTFoodId;
  elder?: boolean;
  seed?: number;
}

export function createHuntMatch(opts: HTCreateOptions): HTMatchState {
  const bossDef = HT_BOSS_MAP[opts.bossId] || HT_BOSS_MAP.hydra;
  const food = HT_FOODS.find((f) => f.id === opts.foodId) || HT_FOODS[3];
  const elderMul = opts.elder ? 1.42 : 1;
  const heroes: HTHeroState[] = HT_HEROES.map((def, idx) => {
    const lv = Math.max(1, Math.min(10, opts.heroWeaponLv[def.id] || 1));
    const maxHp = Math.round(def.maxHp * food.hpMul);
    return {
      id: def.id, idx, def,
      x: MAP_POS.cx - 340 - idx * 55,
      y: MAP_POS.cy - 120 + idx * 120,
      vx: 0, vy: 0,
      facing: 0,
      hp: maxHp, maxHp, shield: 0, shieldT: 0,
      state: 'normal', rollT: 0, rollCd: 0, rollAngle: 0,
      invulnT: 1.2, pdCd: 0, hasteT: 0,
      charging: false, chargeT: 0, aiWantCharge: 0.8,
      atkCd: 0, skillCd: 0, pose: 'idle', poseT: 0, hitFlashT: 0,
      lpStep: 0, lastLpAt: -10,
      guardHold: 0, guarding: false, parryT: 0, parryFlashT: 0,
      burst: null, downT: 0, reviveProg: 0, outT: 0, lastHitAgo: 10,
      divineT: 0, divineKCd: 0, divineLCd: 0,
      weaponLv: lv, food, aiCycleT: idx * 0.7,
      prevIn: emptyHTInput(),
    };
  });
  const hpScale = elderMul;
  const boss: HTBossState = {
    id: bossDef.id, def: bossDef,
    x: MAP_POS.cx + 310, y: MAP_POS.cy,
    angle: Math.PI, radius: bossDef.radius,
    hp: Math.round(bossDef.hp * hpScale), maxHp: Math.round(bossDef.hp * hpScale),
    phase2: false, stagger: 0,
    state: 'move', stateT: 0, stateDur: 1.8,
    move: null, batchId: 1,
    moveCds: {}, parts: bossDef.parts.map((p) => ({ def: p, hp: p.partHp, maxHp: p.partHp, broken: false })),
    shackleT: 0, vortexSlowT: 0, atkAnimT: 0,
    dashT: 0, dashVx: 0, dashVy: 0, execUsed: false, staggerCount: 0,
    hitFlashT: 0, enrageRoarT: 0,
  };
  const s: HTMatchState = {
    tick: 0, bossId: bossDef.id, elder: !!opts.elder, foodId: food.id, food,
    heroes, heroIdx: 0, boss,
    telegraphs: [], hazards: [], projectiles: [], pickups: [], vortexes: [], fx: [],
    energy: 20, divineGauge: 10, faints: 0, maxFaints: 3,
    timeLeft: 240, limitSec: 240, elapsed: 0,
    phase: 'fight', failReason: '', cutin: null, banner: null,
    slowmoT: 0, shake: 0, flash: null,
    rng: (opts.seed ?? 20261225) >>> 0, nextId: 1, nextBatch: 1,
    combo: { count: 0, dmg: 0, t: 0 }, lootMats: {},
    autoPilot: false, debugIdleTeamT: 0, mouseWorld: null, mouseAimFreshT: 99,
    logs: [], events: [],
    stats: {
      dmgDealt: 0, maxCombo: 0, partsBroken: 0, staggers: 0, executions: 0,
      parries: 0, perfectDodges: 0, unisons: 0, divines: 0, rescues: 0, carts: 0, damageTaken: 0,
    },
  };
  setBanner(s, `狩猎开始 · ${bossDef.name}`, opts.elder ? '历战 · 神怒 模式 —— 猫车 3 次即任务失败！' : '剪断伪神丝线，夺取神格！', bossDef.color, 3.2);
  return s;
}

export function partWorldPos(s: HTMatchState, p: HTPartState): { x: number; y: number } {
  const c = Math.cos(s.boss.angle), sn = Math.sin(s.boss.angle);
  return {
    x: s.boss.x + p.def.ox * c - p.def.oy * sn,
    y: s.boss.y + p.def.ox * sn + p.def.oy * c,
  };
}

export function pointInTelegraph(tg: HTTelegraph, x: number, y: number, pad = 0): boolean {
  const dx = x - tg.x, dy = y - tg.y;
  if (tg.kind === 'circle') return Math.hypot(dx, dy) <= tg.r + pad;
  if (tg.kind === 'ring') {
    const d = Math.hypot(dx, dy);
    return d >= tg.rIn - pad && d <= tg.r + pad;
  }
  if (tg.kind === 'cone') {
    const d = Math.hypot(dx, dy);
    if (d > tg.len + pad || d < 1) return d < 45 + pad;
    const da = Math.abs(angDiff(Math.atan2(dy, dx), tg.angle));
    return da <= tg.halfAngle + Math.atan2(pad, Math.max(30, d));
  }
  // line
  const c = Math.cos(tg.angle), sn = Math.sin(tg.angle);
  const along = dx * c + dy * sn;
  const perp = Math.abs(-dx * sn + dy * c);
  return along >= -pad && along <= tg.len + pad && perp <= tg.w * 0.5 + pad;
}

function nearestUnbrokenPart(s: HTMatchState, hx: number, hy: number): HTPartState | null {
  let best: HTPartState | null = null;
  let bd = Infinity;
  for (const p of s.boss.parts) {
    if (p.broken) continue;
    const wp = partWorldPos(s, p);
    const d = dist(hx, hy, wp.x, wp.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function breakPart(s: HTMatchState, p: HTPartState): void {
  if (p.broken) return;
  p.broken = true;
  p.hp = 0;
  s.stats.partsBroken += 1;
  s.boss.stagger = Math.min(100, s.boss.stagger + 24);
  s.divineGauge = Math.min(100, s.divineGauge + 14);
  const wp = partWorldPos(s, p);
  s.shake = Math.max(s.shake, 16);
  s.flash = { color: '#fde047', alpha: 0.25, t: 0.3 };
  burstFx(s, wp.x, wp.y, '#fde047', 10, 340);
  pushFx(s, { kind: 'text', x: wp.x, y: wp.y - 60, color: '#fde047', life: 1.5, text: `部位破坏 · ${p.def.name}!`, size: 28 });
  setBanner(s, `部位破坏 · ${p.def.name}`, p.def.effectDesc, '#fde047', 3.2);
  s.events.push({ type: 'partBreak', text: p.def.name });
  addLog(s, `★ 部位破坏「${p.def.name}」！${p.def.effectDesc}`);
  // 掉落素材光球 2~3 枚 + 神格核心 1 枚
  const matPool = s.boss.def.dropTable;
  const drops = 2 + (rand(s) < 0.5 ? 1 : 0);
  for (let i = 0; i < drops; i++) {
    const a = rand(s) * TAU, r = 60 + rand(s) * 90;
    const pos = clampArena(wp.x + Math.cos(a) * r, wp.y + Math.sin(a) * r);
    const m = matPool[Math.floor(rand(s) * matPool.length)];
    s.pickups.push({ id: s.nextId++, x: pos.x, y: pos.y, kind: 'mat', matName: m.mat, qty: m.qty[0], t: 0, color: '#93c5fd' });
  }
  const ga = rand(s) * TAU;
  const gp = clampArena(wp.x + Math.cos(ga) * 120, wp.y + Math.sin(ga) * 120);
  s.pickups.push({ id: s.nextId++, x: gp.x, y: gp.y, kind: 'godcore', qty: 1, t: 0, color: '#fde047' });
  // 特殊部位战术收益
  if (s.boss.id === 'titan' && p.def.id === 'hammer' && s.boss.state !== 'stagger') {
    enterStagger(s, 4.5, '重锤臂被斩断，泰坦当场跪倒！');
  }
  if (s.boss.id === 'nodus' && p.def.id === 'core') {
    addLog(s, '★ 神格崩解！诺德巨像受到的全队伤害永久提升 18%！');
  }
  checkStaggerTrigger(s);
}

function enterStagger(s: HTMatchState, dur = 10, reason?: string): void {
  const b = s.boss;
  if (b.state === 'stagger') {
    b.stateDur = Math.max(b.stateDur, dur);
    return;
  }
  b.state = 'stagger';
  b.stateT = 0;
  b.stateDur = dur;
  b.staggerCount += 1;
  b.stagger = 100;
  b.execUsed = false;
  // 清理当前风up红圈，让玩家放心输出与处决
  s.telegraphs = s.telegraphs.filter((tg) => tg.batchId !== b.batchId);
  b.move = null;
  b.dashT = 0;
  for (const o of s.heroes) { o.atkCd = 0; o.charging = false; o.chargeT = 0; }
  s.stats.staggers += 1;
  s.shake = Math.max(s.shake, 18);
  s.flash = { color: '#fde047', alpha: 0.28, t: 0.35 };
  setBanner(s, 'WEAKNESS · 巨兽失衡倒地！', reason || '靠近巨兽按 K（重攻击）触发处决爆发，全队输出 ×1.5！', '#fde047', 3.5);
  pushFx(s, { kind: 'text', x: b.x, y: b.y - b.radius - 40, color: '#fde047', life: 2.2, text: '失衡倒地！按 K 处决！', size: 30 });
  s.events.push({ type: 'stagger' });
  addLog(s, '★ 巨兽失衡值被打满，轰然倒地！快去按 K 处决！');
}

function checkStaggerTrigger(s: HTMatchState): void {
  const b = s.boss;
  if (b.state !== 'stagger' && b.stagger >= 100 && b.hp > 0 && s.phase === 'fight') {
    enterStagger(s, 8);
  }
}

function dealDamageToBoss(s: HTMatchState, rawDmg: number, h: HTHeroState, partMul: number, hitX: number, hitY: number, ignoreRange = false): number {
  const b = s.boss;
  if (s.phase !== 'fight' || b.hp <= 0) return 0;
  void ignoreRange;
  let mul = 1;
  if (h) {
    const atkMul = (1 + (h.weaponLv - 1) * 0.11) * h.food.atkMul;
    mul *= atkMul;
    if (h.id === b.def.weakHero) mul *= 1.15;
    if (h.id === 'frieren' && b.hp < b.maxHp * 0.3) mul *= 1.2;
    if (h.hasteT > 0) mul *= 1.22;
    if (h.divineT > 0) mul *= 1.15;
  } else {
    const lvAvg = s.heroes.reduce((a, x) => a + x.weaponLv, 0) / 3;
    mul *= (1 + (lvAvg - 1) * 0.11) * s.food.atkMul;
  }
  const coreBroken = b.parts.find((p) => p.def.id === 'core')?.broken;
  if (coreBroken) mul *= 1.18;
  if (b.state === 'stagger') mul *= 1.5;
  const dmg = Math.max(1, Math.round(rawDmg * mul));
  b.hp = Math.max(0, b.hp - dmg);
  b.hitFlashT = 0.1;
  s.stats.dmgDealt += dmg;

  // 连击计数
  if (s.combo.t <= 0) { s.combo.count = 0; s.combo.dmg = 0; }
  s.combo.count += 1;
  s.combo.dmg += dmg;
  s.combo.t = 2.6;
  if (s.combo.count > s.stats.maxCombo) s.stats.maxCombo = s.combo.count;

  // 部位与失衡累积
  const p = nearestUnbrokenPart(s, hitX, hitY);
  if (p) {
    p.hp -= dmg * partMul * 3.2;
    if (p.hp <= 0) breakPart(s, p);
  }
  b.stagger = Math.min(100, b.stagger + dmg * 0.011 * (partMul >= 1.5 ? 1.3 : 1) * Math.max(0.42, 1 - b.staggerCount * 0.22));
  s.energy = Math.min(100, s.energy + (h && h.divineT > 0 ? 1.4 : 0.85));
  s.divineGauge = Math.min(100, s.divineGauge + (h && h.divineT > 0 ? 0 : 0.16));

  pushFx(s, { kind: 'text', x: hitX + rr(s, -22, 22), y: hitY - rr(s, 10, 45), color: b.state === 'stagger' ? '#fde047' : (h ? h.def.color : '#fde047'), life: 0.65, text: String(dmg), size: partMul >= 1.6 ? 28 : 21 });
  if (dmg >= 150) burstFx(s, hitX, hitY, h ? h.def.color : '#fde047', 6, 240);

  // 阶段转换与阶段神格核心掉落
  if (!b.phase2 && b.hp > 0 && b.hp <= b.maxHp * 0.58) {
    b.phase2 = true;
    b.enrageRoarT = 1.7;
    b.state = 'stun';
    b.stateT = 0;
    b.stateDur = 1.7;
    b.move = null;
    s.telegraphs = s.telegraphs.filter((tg) => tg.batchId !== b.batchId);
    s.shake = Math.max(s.shake, 20);
    s.flash = { color: '#ef4444', alpha: 0.34, t: 0.55 };
    setBanner(s, `神格解放 · ${b.def.name} 神怒觉醒！`, '招式强化并解锁神怒奥义！注意头顶与脚下新预警！', '#f87171', 3.8);
    s.events.push({ type: 'enrage' });
    addLog(s, `⚠ ${b.def.name} 进入【神怒】第二阶段！`);
    // 神怒解放吐出神格核心
    const gp = clampArena(b.x - 160, b.y + 120);
    s.pickups.push({ id: s.nextId++, x: gp.x, y: gp.y, kind: 'godcore', qty: 1, t: 0, color: '#fde047' });
  }

  if (b.hp <= 0) {
    winMatch(s);
  } else {
    checkStaggerTrigger(s);
  }
  return dmg;
}

function winMatch(s: HTMatchState): void {
  if (s.phase !== 'fight') return;
  s.phase = 'win';
  s.boss.hp = 0;
  s.telegraphs = [];
  s.hazards = [];
  s.projectiles = [];
  s.cutin = null;
  s.boss.dashT = 0;
  for (let i = 0; i < 5; i++) {
    const a = rand(s) * TAU, r = rand(s) * s.boss.radius;
    burstFx(s, s.boss.x + Math.cos(a) * r, s.boss.y + Math.sin(a) * r, i % 2 ? '#fde047' : s.boss.def.color, 10, 420);
  }
  pushFx(s, { kind: 'ring', x: s.boss.x, y: s.boss.y, r: 380, color: '#fde047', life: 1.2, w: 10 });
  s.shake = 26;
  s.flash = { color: '#fde047', alpha: 0.4, t: 0.7 };
  setBanner(s, '狩猎完成 · GOD SLAIN', `${s.boss.def.name} 的神格已被织者们夺取！`, '#fde047', 8);
  s.events.push({ type: 'win' });
  addLog(s, `★ 讨伐成功！用时 ${s.elapsed.toFixed(1)} 秒，猫车 ${s.faints} 次。`);
}

export function computeHuntRewards(s: HTMatchState): { mats: Record<string, number>; gold: number; rank: string; bonusMats: Record<string, number> } {
  const mats: Record<string, number> = { ...s.lootMats };
  const bonusMats: Record<string, number> = {};
  if (s.phase === 'win') {
    // 任务基础报酬：按掉落表抽 4 次 + 部位破坏保底追加
    let rolls = 4 + Math.floor(s.stats.partsBroken * 0.5);
    rolls = Math.round(rolls * s.food.dropMul);
    for (let i = 0; i < rolls; i++) {
      const totW = s.boss.def.dropTable.reduce((a, d) => a + d.weight, 0);
      let pick = rand(s) * totW;
      let chosen = s.boss.def.dropTable[0];
      for (const d of s.boss.def.dropTable) { pick -= d.weight; if (pick <= 0) { chosen = d; break; } }
      const q = Math.round(rr(s, chosen.qty[0], chosen.qty[1] + 0.99));
      mats[chosen.mat] = (mats[chosen.mat] || 0) + q;
      bonusMats[chosen.mat] = (bonusMats[chosen.mat] || 0) + q;
    }
    // 部位破坏专属保底奖励
    const partMatMap: Record<string, string> = {
      head: '海皇冰角', hammer: '熔炉神铁', wing: '雷龙天翼', core: '诺德神瞳', horn: s.boss.id === 'hydra' ? '海皇冰角' : '星穹雷玉', tail: '苍渊逆鳞', wings: '源初神格',
    };
    for (const p of s.boss.parts) {
      if (p.broken) {
        const pm = partMatMap[p.def.id] || '源初星髓';
        const add = Math.max(1, Math.round(1 * s.food.dropMul));
        mats[pm] = (mats[pm] || 0) + add;
        bonusMats[pm] = (bonusMats[pm] || 0) + add;
      }
    }
  } else {
    // 狩猎失败保留一半野外拾取素材
    for (const k of Object.keys(mats)) mats[k] = Math.floor(mats[k] * 0.5);
  }
  const baseGold = s.phase === 'win' ? Math.round((420 + s.boss.def.dangerStars * 140 + (s.elder ? 500 : 0)) * (s.food.id === 'lucky' ? 1.35 : 1)) : 80;
  const rank = s.phase !== 'win' ? '—' : (s.faints === 0 && s.elapsed < 105 ? 'S' : (s.faints <= 1 && s.elapsed < 155 ? 'A' : 'B'));
  return { mats, gold: baseGold, rank, bonusMats };
}

function endMatchFail(s: HTMatchState, reason: string): void {
  if (s.phase !== 'fight') return;
  s.phase = 'fail';
  s.failReason = reason;
  s.cutin = null;
  setBanner(s, '任务失败 · QUEST FAILED', reason, '#f87171', 8);
  s.events.push({ type: 'fail', text: reason });
  addLog(s, `✖ 狩猎失败：${reason}`);
}

function damageHero(s: HTMatchState, h: HTHeroState, amount: number, opts: { parryable?: boolean; parryInterrupt?: boolean; label: string; sourceX?: number; sourceY?: number }): boolean {
  if (s.phase !== 'fight') return false;
  if (h.state !== 'normal' && h.state !== 'roll') return false;

  // 1. 无敌帧（翻滚或受击后无敌）
  if (h.invulnT > 0 || h.state === 'roll') {
    if (h.state === 'roll' && h.pdCd <= 0) {
      // 极限闪避 Perfect Dodge
      h.pdCd = 0.65;
      h.hasteT = 3.2;
      h.invulnT = Math.max(h.invulnT, 0.4);
      s.slowmoT = Math.max(s.slowmoT, 0.85);
      s.energy = Math.min(100, s.energy + 10);
      s.stats.perfectDodges += 1;
      pushFx(s, { kind: 'ring', x: h.x, y: h.y, r: 110, color: '#38bdf8', life: 0.5, w: 5 });
      pushFx(s, { kind: 'text', x: h.x, y: h.y - 70, color: '#7dd3fc', life: 1.1, text: 'PERFECT DODGE 极限闪避!', size: 24 });
      s.flash = { color: '#38bdf8', alpha: 0.13, t: 0.3 };
      s.events.push({ type: 'perfectDodge' });
      if (h.id === 'elaina') {
        for (const o of s.heroes) if (o.state === 'normal' || o.state === 'roll') o.hp = Math.min(o.maxHp, o.hp + 45);
        pushFx(s, { kind: 'text', x: h.x, y: h.y - 102, color: '#34d399', life: 1.2, text: '风之加护 · 全队 +45', size: 19 });
      }
      addLog(s, `✦ ${h.def.name} 触发极限闪避！进入子弹时间，输出强化 3 秒。`);
    }
    return false;
  }

  // 2. 精准弹反窗口
  if (h.parryT > 0 && opts.parryable !== false) {
    h.parryT = 0;
    h.parryFlashT = 0.45;
    s.energy = Math.min(100, s.energy + 14);
    s.boss.stagger = Math.min(100, s.boss.stagger + 20);
    s.stats.parries += 1;
    s.shake = Math.max(s.shake, 10);
    pushFx(s, { kind: 'ring', x: h.x, y: h.y, r: 95, color: '#fde047', life: 0.45, w: 7 });
    pushFx(s, { kind: 'text', x: h.x, y: h.y - 74, color: '#fde047', life: 1.1, text: 'PARRY · 精准弹反!', size: 26 });
    burstFx(s, h.x, h.y - 20, '#fde047', 8, 280);
    s.events.push({ type: 'parry' });
    addLog(s, `✦ ${h.def.name} 精准弹反了「${opts.label}」！`);
    if (opts.parryInterrupt && s.boss.state === 'windup') {
      s.telegraphs = s.telegraphs.filter((tg) => tg.batchId !== s.boss.batchId);
      s.boss.state = 'stun';
      s.boss.stateT = 0;
      s.boss.stateDur = 2.2;
      s.boss.move = null;
      s.boss.dashT = 0;
      setBanner(s, '精准弹反 · 蓄力打断！', `${h.def.name} 硬生生挡停了「${opts.label}」！`, '#fde047', 2.4);
      addLog(s, `✦ 弹反打断了巨兽蓄力，进入 2.2 秒大硬直！`);
      checkStaggerTrigger(s);
    }
    return false;
  }

  // 3. 减伤计算
  let dmg = amount * (s.elder ? 1.22 : 1) * (s.boss.phase2 ? 1.12 : 1);
  const mitigated = h.guarding || h.guardHold > 0;
  if (mitigated) dmg *= 0.3;
  if (h.divineT > 0) dmg *= 0.5;
  if (h.burst) dmg *= 0.5;
  dmg = Math.max(1, Math.round(dmg));

  if (h.shield > 0) {
    const ab = Math.min(h.shield, dmg);
    h.shield -= ab;
    dmg -= ab;
    pushFx(s, { kind: 'ring', x: h.x, y: h.y, r: 48, color: '#5eead4', life: 0.28, w: 3 });
  }
  h.lastHitAgo = 0;
  if (dmg > 0) {
    h.hp = h.divineT > 0 ? Math.max(1, h.hp - dmg) : Math.max(0, h.hp - dmg);
    h.hitFlashT = 0.24;
    s.stats.damageTaken += dmg;
    s.energy = Math.min(100, s.energy + dmg * 0.025);
    pushFx(s, { kind: 'text', x: h.x, y: h.y - 50, color: '#f87171', life: 0.7, text: `-${dmg}`, size: 21 });
    if (h.idx === s.heroIdx) s.shake = Math.max(s.shake, 8);
    s.events.push({ type: 'hurt' });
  }

  if (h.hp <= 0) enterDowned(s, h);
  return true;
}

function enterDowned(s: HTMatchState, h: HTHeroState): void {
  h.state = 'downed';
  h.downT = 14;
  h.reviveProg = 0;
  h.charging = false;
  h.burst = null;
  h.divineT = 0;
  h.guarding = false;
  h.hp = 0;
  s.events.push({ type: 'downed' });
  addLog(s, `⚠ ${h.def.name} 重伤倒地！14 秒内靠近（130 像素内）自动救援！`);
  const aliveIdx = s.heroes.findIndex((o) => o.idx !== h.idx && (o.state === 'normal' || o.state === 'roll'));
  if (h.idx === s.heroIdx) {
    if (aliveIdx >= 0) {
      s.heroIdx = aliveIdx;
      setBanner(s, `${h.def.name} 重伤倒地！`, `已切换操控 ${s.heroes[aliveIdx].def.name} —— 靠近倒地队友自动读条救援！`, '#fb923c', 3.0);
    } else {
      handleCart(s, '小队全员同时力竭倒地');
    }
  }
}

function handleCart(s: HTMatchState, reason: string): void {
  s.faints += 1;
  s.stats.carts += 1;
  s.events.push({ type: 'cart' });
  s.shake = Math.max(s.shake, 16);
  if (s.faints >= s.maxFaints) {
    endMatchFail(s, `${reason}，猫车达到 3 次上限（${s.faints}/${s.maxFaints}）。`);
    return;
  }
  setBanner(s, `猫车急救 · 第 ${s.faints} / ${s.maxFaints} 次`, `${reason}！猎人被猫车推回营地，即将满血归队。`, '#fb923c', 3.2);
  for (const o of s.heroes) {
    if (o.state === 'downed') {
      o.state = 'out';
      o.outT = 4.5;
      o.hp = 0;
    }
  }
  if (s.heroes[s.heroIdx].state !== 'normal' && s.heroes[s.heroIdx].state !== 'roll') {
    const nextAlive = s.heroes.find((o) => o.state === 'normal' || o.state === 'roll');
    if (nextAlive) s.heroIdx = nextAlive.idx;
  }
}

function partWeakMul(s: HTMatchState, partId?: string): number {
  if (!partId) return 1;
  const p = s.boss.parts.find((x) => x.def.id === partId);
  return p && p.broken ? 1 : 0;
}
function partIsBroken(s: HTMatchState, partId?: string): boolean {
  if (!partId) return false;
  const p = s.boss.parts.find((x) => x.def.id === partId);
  return !!(p && p.broken);
}

function chooseBossMove(s: HTMatchState, targetDist: number): HTBossMove {
  const b = s.boss;
  const avail = b.def.moves.filter((m) => {
    if (m.stage2Only && !b.phase2) return false;
    if (m.disabledByPart && partIsBroken(s, m.disabledByPart)) return false;
    const cd = b.moveCds[m.id] || 0;
    return cd <= 0;
  });
  const pool = avail.length ? avail : b.def.moves.filter((m) => !m.stage2Only && !(m.disabledByPart && partIsBroken(s, m.disabledByPart)));
  const weights = pool.map((m) => {
    let w = m.weight;
    if (m.maxDist !== undefined && targetDist > m.maxDist) w *= 0.25;
    if (m.minDist !== undefined && targetDist < m.minDist) w *= 0.25;
    return w;
  });
  let tot = weights.reduce((a, w) => a + w, 0);
  let r = rand(s) * tot;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0] || b.def.moves[0];
}

function startBossWindup(s: HTMatchState, m: HTBossMove): void {
  const b = s.boss;
  b.state = 'windup';
  b.stateT = 0;
  b.move = m;
  b.batchId = s.nextBatch++;
  b.moveCds[m.id] = m.cd * (b.phase2 ? 0.8 : 1);
  const weakMul = partIsBroken(s, m.weakenPart) ? 0.7 : 1;
  const fastMul = b.shackleT > 0 ? 1.2 : 1;
  const w = m.windup * fastMul;

  const mk = (partial: Partial<HTTelegraph>): HTTelegraph => ({
    id: s.nextId++, batchId: b.batchId, kind: 'circle', x: b.x, y: b.y, angle: b.angle,
    r: 100, rIn: 0, len: 400, w: 120, halfAngle: 30 * DEG,
    windup: w, t: 0, anchorBoss: false, followOrigin: false, followAngle: false,
    damage: m.damage * (partIsBroken(s, m.weakenPart) ? 0.75 : 1), color: m.color, label: m.name, moveId: m.id,
    lingering: m.lingering || 0, parryInterrupt: !!m.parryInterrupt, dashDist: 0,
    ...partial,
  });

  if (m.kind === 'circle') {
    s.telegraphs.push(mk({ kind: 'circle', anchorBoss: true, x: b.x, y: b.y, r: (m.r || 300) * weakMul }));
  } else if (m.kind === 'cone') {
    s.telegraphs.push(mk({ kind: 'cone', followOrigin: true, followAngle: true, len: (m.len || 500) * (weakMul < 1 ? 0.85 : 1), halfAngle: (m.halfAngle || 32) * DEG * weakMul }));
  } else if (m.kind === 'line') {
    s.telegraphs.push(mk({ kind: 'line', followOrigin: true, followAngle: true, len: m.len || 700, w: (m.w || 150) * weakMul, dashDist: m.dashDist || 0 }));
  } else if (m.kind === 'ring') {
    s.telegraphs.push(mk({ kind: 'ring', anchorBoss: true, r: (m.r || 700), rIn: (m.rIn || 360) }));
  } else if (m.kind === 'multiCircle') {
    const count = Math.max(2, Math.round((m.count || 4) * (m.id === 't_erupt' && partIsBroken(s, 'horn') ? 0.6 : 1)));
    const targets = s.heroes.filter((h) => h.state === 'normal' || h.state === 'roll');
    const poolH = targets.length ? targets : [s.heroes[0]];
    let maxW = w;
    for (let i = 0; i < count; i++) {
      const th = poolH[i % poolH.length];
      const a = rand(s) * TAU, rad = i === 0 ? 0 : rr(s, 40, 230);
      const pos = clampArena(th.x + Math.cos(a) * rad, th.y + Math.sin(a) * rad);
      const tgW = w * (1 + (i % 3) * 0.14);
      maxW = Math.max(maxW, tgW);
      s.telegraphs.push(mk({ kind: 'circle', x: pos.x, y: pos.y, r: (m.r || 120) * weakMul, windup: tgW, followOrigin: false, followAngle: false }));
    }
    b.stateDur = maxW + 0.12;
  } else if (m.kind === 'novaBeam') {
    let beams = m.beams || 4;
    if (m.id === 'n_beams' && partIsBroken(s, 'wings')) beams = 2;
    const baseA = b.angle;
    for (let i = 0; i < beams; i++) {
      const off = beams === 1 ? 0 : ((i / (beams - 1)) - 0.5) * (m.id === 'n_judge' ? Math.PI : 2.4);
      s.telegraphs.push(mk({
        kind: 'line', x: b.x, y: b.y, angle: baseA + off, followOrigin: true, followAngle: false,
        len: m.len || 900, w: (m.w || 110) * weakMul,
      }));
    }
  }
  b.atkAnimT = w + 0.3;
  s.events.push({ type: 'windup', text: m.name });
  addLog(s, `${b.def.name} 正在蓄力「${m.name}」——${m.sub}`);
}

function detonateTelegraph(s: HTMatchState, tg: HTTelegraph): void {
  const b = s.boss;
  // 特效
  if (tg.kind === 'circle') {
    pushFx(s, { kind: 'burst', x: tg.x, y: tg.y, r: tg.r, color: tg.color, life: 0.5, w: 6 });
    pushFx(s, { kind: 'pillar', x: tg.x, y: tg.y, r: tg.r * 0.8, color: tg.color, life: 0.45 });
    burstFx(s, tg.x, tg.y, tg.color, 8, tg.r * 1.4);
  } else if (tg.kind === 'ring') {
    pushFx(s, { kind: 'ring', x: tg.x, y: tg.y, r: (tg.r + tg.rIn) / 2, color: tg.color, life: 0.55, w: tg.r - tg.rIn });
  } else if (tg.kind === 'line') {
    const ex = tg.x + Math.cos(tg.angle) * tg.len;
    const ey = tg.y + Math.sin(tg.angle) * tg.len;
    pushFx(s, { kind: 'beam', x: tg.x, y: tg.y, x2: ex, y2: ey, color: tg.color, life: 0.5, w: tg.w });
  } else if (tg.kind === 'cone') {
    pushFx(s, { kind: 'slash', x: tg.x, y: tg.y, angle: tg.angle, r: tg.len, w: tg.halfAngle * 2, color: tg.color, life: 0.55 });
  }
  if (b && dist(tg.x, tg.y, b.x, b.y) < 600) s.shake = Math.max(s.shake, 7);
  s.events.push({ type: 'blast' });

  if (tg.dashDist > 0) {
    b.dashT = 0.26;
    b.dashVx = Math.cos(tg.angle) * (tg.dashDist / 0.26);
    b.dashVy = Math.sin(tg.angle) * (tg.dashDist / 0.26);
  }

  for (const h of s.heroes) {
    if (h.state !== 'normal' && h.state !== 'roll') continue;
    // 判定盒比视觉预警略微内缩 10px，擦边容错
    if (pointInTelegraph(tg, h.x, h.y, -10)) {
      damageHero(s, h, tg.damage, { parryable: true, parryInterrupt: tg.parryInterrupt, label: tg.label, sourceX: tg.x, sourceY: tg.y });
    }
  }

  if (tg.lingering > 0) {
    if (tg.kind === 'circle') {
      s.hazards.push({ id: s.nextId++, x: tg.x, y: tg.y, r: tg.r * 0.62, t: 0, life: tg.lingering, tickT: 0.4, damage: 26, color: tg.color, label: `${tg.label}·余烬` });
    } else if (tg.kind === 'cone') {
      for (let i = 1; i <= 3; i++) {
        const d = tg.len * (i / 4);
        s.hazards.push({ id: s.nextId++, x: tg.x + Math.cos(tg.angle) * d, y: tg.y + Math.sin(tg.angle) * d, r: tg.len * tg.halfAngle * 0.45, t: 0, life: tg.lingering, tickT: 0.4, damage: 22, color: tg.color, label: `${tg.label}·寒霜` });
      }
    }
  }
}

function meleeHitBoss(s: HTMatchState, h: HTHeroState, range: number, arcRad: number, dmg: number, partMul: number, color: string): boolean {
  const b = s.boss;
  const d = dist(h.x, h.y, b.x, b.y);
  const maxReach = range + b.radius * 0.88;
  const toBoss = Math.atan2(b.y - h.y, b.x - h.x);
  const inArc = Math.abs(angDiff(toBoss, h.facing)) <= arcRad * 0.5 + Math.asin(Math.min(0.95, b.radius / Math.max(b.radius + 10, d)));
  const hit = d <= maxReach && inArc;
  const fxA = h.facing;
  pushFx(s, { kind: 'slash', x: h.x, y: h.y, angle: fxA, r: range + 45, w: Math.min(2.6, arcRad + 0.4), color, life: 0.22 });
  if (hit) {
    const hitX = h.x + Math.cos(toBoss) * Math.min(d, b.radius * 0.75);
    const hitY = h.y + Math.sin(toBoss) * Math.min(d, b.radius * 0.75);
    dealDamageToBoss(s, dmg, h, partMul, hitX, hitY);
    s.events.push({ type: 'hit' });
    return true;
  }
  s.events.push({ type: 'swing' });
  return false;
}

function spawnHeroProj(s: HTMatchState, h: HTHeroState, angle: number, kind: HTProjectile['kind'], speed: number, r: number, dmg: number, partMul: number, pierce: number, life: number, color: string): void {
  s.projectiles.push({
    id: s.nextId++, ownerIdx: h.idx,
    x: h.x + Math.cos(angle) * 26, y: h.y + Math.sin(angle) * 26,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r, dmg, partMul, pierce, graceT: 0, life, kind, color,
  });
}

function doHeavyAttack(s: HTMatchState, h: HTHeroState, chargeRatio: number): void {
  const c = Math.max(0.16, Math.min(1, chargeRatio));
  h.charging = false;
  h.pose = 'atk'; h.poseT = 0.32;
  h.atkCd = 0.44 * h.food.cdMul;
  const aim = h.facing;
  s.events.push({ type: 'heavy' });

  if (h.id === 'kirito') {
    const b = s.boss;
    const dB = dist(h.x, h.y, b.x, b.y);
    const stopMargin = b.radius * 0.72 + 18;
    const dash = Math.min(110 + 150 * c, Math.max(0, dB - stopMargin));
    const nx = h.x + Math.cos(aim) * dash, ny = h.y + Math.sin(aim) * dash;
    const p = clampArena(nx, ny);
    h.x = p.x; h.y = p.y;
    if (dist(h.x, h.y, b.x, b.y) <= 360 + b.radius) h.facing = Math.atan2(b.y - h.y, b.x - h.x);
    pushFx(s, { kind: 'slashWave', x: h.x, y: h.y, angle: h.facing, r: 260 + 90 * c, color: '#38bdf8', life: 0.32 });
    meleeHitBoss(s, h, 200 + 70 * c, 2.8, 95 + 215 * c, 1.85, '#7dd3fc');
    burstFx(s, h.x + Math.cos(aim) * 60, h.y + Math.sin(aim) * 60, '#38bdf8', 6, 260);
  } else if (h.id === 'elaina') {
    spawnHeroProj(s, h, aim, 'lance', 1480, 26, 85 + 180 * c, 1.8, 3, 0.75, '#34d399');
    pushFx(s, { kind: 'ring', x: h.x + Math.cos(aim) * 30, y: h.y + Math.sin(aim) * 30, r: 60, color: '#34d399', life: 0.3, w: 4 });
  } else {
    const len = 920;
    const ex = h.x + Math.cos(aim) * len, ey = h.y + Math.sin(aim) * len;
    pushFx(s, { kind: 'beam', x: h.x, y: h.y, x2: ex, y2: ey, color: '#5eead4', life: 0.42, w: 52 + 42 * c });
    pushFx(s, { kind: 'ring', x: h.x, y: h.y, r: 70, color: '#5eead4', life: 0.3, w: 4 });
    // 光束与巨兽圆碰撞
    const b = s.boss;
    const dx = b.x - h.x, dy = b.y - h.y;
    const proj = Math.max(0, Math.min(len, dx * Math.cos(aim) + dy * Math.sin(aim)));
    const px = h.x + Math.cos(aim) * proj, py = h.y + Math.sin(aim) * proj;
    if (dist(b.x, b.y, px, py) <= b.radius * 0.92 + 28 + 20 * c) {
      dealDamageToBoss(s, 115 + 255 * c, h, 1.65, px, py);
      burstFx(s, px, py, '#5eead4', 8, 320);
      s.events.push({ type: 'hit' });
    }
  }
}

function doLightAttack(s: HTMatchState, h: HTHeroState): void {
  h.pose = 'atk'; h.poseT = 0.2;
  h.lpStep = s.elapsed - h.lastLpAt <= 1.1 ? (h.lpStep + 1) % 3 : 0;
  h.lastLpAt = s.elapsed;
  const speedMul = h.hasteT > 0 ? 1.25 : 1;
  const aim = h.facing;
  if (h.id === 'kirito') {
    h.atkCd = 0.3 * h.food.cdMul / speedMul;
    const mult = h.lpStep === 2 ? 1.4 : 1;
    meleeHitBoss(s, h, 155, 2.3, 62 * mult, 1.2, '#38bdf8');
    if (h.lpStep === 2) spawnHeroProj(s, h, aim, 'blade', 900, 20, 42, 1.1, 2, 0.5, '#7dd3fc');
  } else if (h.id === 'elaina') {
    h.atkCd = 0.4 * h.food.cdMul / speedMul;
    for (const off of [-0.22, 0, 0.22]) spawnHeroProj(s, h, aim + off, 'blade', 920, 14, 36, 0.95, 1, 0.85, '#34d399');
    s.events.push({ type: 'shoot' });
  } else {
    h.atkCd = 0.35 * h.food.cdMul / speedMul;
    spawnHeroProj(s, h, aim, 'bolt', 1340, 12, 54, 1.0, 1, 0.75, '#5eead4');
    s.events.push({ type: 'shoot' });
  }
}


function doDivineLight(s: HTMatchState, h: HTHeroState): void {
  h.pose = 'atk'; h.poseT = 0.24;
  h.atkCd = 0.32;
  const aim = h.facing;
  if (h.id === 'kirito') {
    meleeHitBoss(s, h, 250, 3.0, 150 + h.weaponLv * 15, 1.7, '#fde047');
    spawnHeroProj(s, h, aim, 'divine', 1100, 28, 90, 1.4, 2, 0.7, '#fde047');
  } else if (h.id === 'elaina') {
    for (const off of [-0.28, 0, 0.28]) spawnHeroProj(s, h, aim + off, 'divine', 1120, 20, 82 + h.weaponLv * 8, 1.4, 2, 0.85, '#fde047');
  } else {
    const ex = h.x + Math.cos(aim) * 960, ey = h.y + Math.sin(aim) * 960;
    pushFx(s, { kind: 'beam', x: h.x, y: h.y, x2: ex, y2: ey, color: '#fde047', life: 0.3, w: 58 });
    const b = s.boss;
    const proj = Math.max(0, Math.min(960, (b.x - h.x) * Math.cos(aim) + (b.y - h.y) * Math.sin(aim)));
    const px = h.x + Math.cos(aim) * proj, py = h.y + Math.sin(aim) * proj;
    if (dist(b.x, b.y, px, py) <= b.radius * 0.92 + 50) dealDamageToBoss(s, 210 + h.weaponLv * 20, h, 1.6, px, py);
  }
  s.events.push({ type: 'shoot' });
}

function doDivineHeavy(s: HTMatchState, h: HTHeroState): void {
  h.divineKCd = 2.4;
  h.pose = 'atk'; h.poseT = 0.3;
  const tx = h.x + Math.cos(h.facing) * 190, ty = h.y + Math.sin(h.facing) * 190;
  pushFx(s, { kind: 'burst', x: tx, y: ty, r: 260, color: '#fde047', life: 0.55, w: 8 });
  pushFx(s, { kind: 'pillar', x: tx, y: ty, r: 170, color: '#fde047', life: 0.5 });
  burstFx(s, tx, ty, '#fde047', 10, 420);
  const b = s.boss;
  if (dist(b.x, b.y, tx, ty) <= 260 + b.radius * 0.9) {
    dealDamageToBoss(s, 360 + h.weaponLv * 45, h, 2.2, tx, ty);
  }
  s.shake = Math.max(s.shake, 12);
  s.events.push({ type: 'heavy' });
}

function doDivineSkill(s: HTMatchState, h: HTHeroState): void {
  h.divineLCd = 5.5;
  const b = s.boss;
  pushFx(s, { kind: 'godBeast', x: h.x, y: h.y, x2: b.x, y2: b.y, img: b.def.img, color: '#fde047', life: 0.85, r: b.radius * 2.2 });
  pushFx(s, { kind: 'burst', x: b.x, y: b.y, r: 380, color: '#fde047', life: 0.6, w: 10 });
  dealDamageToBoss(s, 560 + h.weaponLv * 70, h, 2.5, b.x, b.y);
  b.stagger = Math.min(100, b.stagger + 26);
  s.shake = Math.max(s.shake, 18);
  s.flash = { color: '#fde047', alpha: 0.2, t: 0.35 };
  s.events.push({ type: 'super' });
  setBanner(s, `${b.def.godskillName} · 本相解放`, `${h.def.name} 借用巨兽神格之力反噬本体！`, '#fde047', 2.4);
  checkStaggerTrigger(s);
}

function doSkillL(s: HTMatchState, h: HTHeroState): void {
  h.skillCd = h.def.skillCd * h.food.cdMul;
  h.pose = 'atk'; h.poseT = 0.32;
  if (h.id === 'kirito') {
    h.burst = { left: 9, interval: 0.065, t: 0, dmg: 46 + h.weaponLv * 6, partMul: 1.35 };
    const d = dist(h.x, h.y, s.boss.x, s.boss.y);
    if (d > 130) {
      const step = Math.min(220, d - 120);
      const a = Math.atan2(s.boss.y - h.y, s.boss.x - h.x);
      const p = clampArena(h.x + Math.cos(a) * step, h.y + Math.sin(a) * step);
      h.x = p.x; h.y = p.y;
      h.facing = a;
    }
    addLog(s, `${h.def.name} 施展【${h.def.skillName}】九段连斩！`);
  } else if (h.id === 'elaina') {
    const b = s.boss;
    s.vortexes.push({ id: s.nextId++, x: b.x, y: b.y, r: 175, t: 0, life: 4.5, tickT: 0.1, dmg: 36 + h.weaponLv * 4, ownerIdx: h.idx });
    addLog(s, `${h.def.name} 召唤【星屑风龙卷】席卷巨兽！`);
  } else {
    for (const o of s.heroes) {
      if (o.state === 'out') continue;
      o.shield = Math.max(o.shield, 210 + h.weaponLv * 18);
      o.shieldT = 9;
      pushFx(s, { kind: 'heal', x: o.x, y: o.y, r: 62, color: '#5eead4', life: 0.7 });
    }
    s.boss.shackleT = 4.5;
    addLog(s, `${h.def.name} 展开【蜂巢圣盾结界】护住全队，并束缚巨兽！`);
  }
  s.events.push({ type: 'skill' });
}

function doExecution(s: HTMatchState, h: HTHeroState): void {
  const b = s.boss;
  b.execUsed = true;
  const dmgBase = 320 + h.weaponLv * 50;
  const pos = clampArena(b.x - Math.cos(b.angle) * b.radius * 0.4, b.y - Math.sin(b.angle) * b.radius * 0.4);
  h.x = pos.x; h.y = pos.y;
  h.facing = Math.atan2(b.y - h.y, b.x - h.x);
  h.pose = 'atk'; h.poseT = 0.5;
  h.invulnT = 1.2;
  s.stats.executions += 1;
  dealDamageToBoss(s, dmgBase, h, 2.4, b.x, b.y);
  pushFx(s, { kind: 'burst', x: b.x, y: b.y, r: 360, color: '#fde047', life: 0.7, w: 12 });
  pushFx(s, { kind: 'slash', x: b.x, y: b.y, angle: h.facing, r: 420, w: 2.4, color: '#ffffff', life: 0.5 });
  s.shake = Math.max(s.shake, 24);
  s.flash = { color: '#ffffff', alpha: 0.35, t: 0.35 };
  s.slowmoT = Math.max(s.slowmoT, 0.45);
  setBanner(s, `处决 · 星陨神裂斩！`, `${h.def.name} 对失衡巨兽要害发动致命一击！`, '#fde047', 2.4);
  s.events.push({ type: 'exec' });
  addLog(s, `★ ${h.def.name} 触发处决爆发，重创 ${b.def.name}！`);
}

function resolveUltImpact(s: HTMatchState): void {
  const b = s.boss;
  const active = s.heroes[s.heroIdx];
  s.telegraphs = [];
  s.hazards = [];
  for (const h of s.heroes) {
    if (h.state === 'out' || h.state === 'downed') continue;
    pushFx(s, { kind: 'beam', x: h.x, y: h.y, x2: b.x, y2: b.y, color: h.def.color, life: 0.75, w: 64 });
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.25);
    h.shield = Math.max(h.shield, 180);
    h.shieldT = Math.max(h.shieldT, 6);
    h.invulnT = Math.max(h.invulnT, 1.5);
  }
  pushFx(s, { kind: 'burst', x: b.x, y: b.y, r: 560, color: '#fde047', life: 0.9, w: 16 });
  pushFx(s, { kind: 'ring', x: b.x, y: b.y, r: 480, color: '#38bdf8', life: 0.9, w: 14 });
  burstFx(s, b.x, b.y, '#fde047', 10, 600);
  s.shake = 30;
  s.flash = { color: '#fde047', alpha: 0.45, t: 0.6 };
  dealDamageToBoss(s, 640 + b.maxHp * 0.085, active, 2.1, b.x, b.y);
  b.stagger = Math.min(100, b.stagger + 38);
  s.events.push({ type: 'unisonHit' });
  addLog(s, `★ 合体奥义【星环织阵 · 三相神陨】命中！震碎了所有预警攻击！`);
  if (s.phase === 'fight') checkStaggerTrigger(s);
}


function getAimAngle(s: HTMatchState, h: HTHeroState, mx: number, my: number): number {
  const isMainHuman = h.idx === s.heroIdx && !s.autoPilot;
  if (isMainHuman && s.mouseWorld && s.mouseAimFreshT < 3) {
    return Math.atan2(s.mouseWorld.y - h.y, s.mouseWorld.x - h.x);
  }
  const dBoss = dist(h.x, h.y, s.boss.x, s.boss.y);
  // 近战有方向键输入时优先朝移动方向挥砍，方便风筝转身
  if ((mx !== 0 || my !== 0) && (h.id === 'kirito' || dBoss > 560)) {
    return Math.atan2(my, mx);
  }
  return Math.atan2(s.boss.y - h.y, s.boss.x - h.x);
}

function updateHero(s: HTMatchState, h: HTHeroState, inp: HTInput, dt: number): void {
  const prev = h.prevIn;
  const edge = (k: keyof HTInput) => inp[k] && !prev[k];

  h.atkCd = Math.max(0, h.atkCd - dt);
  h.skillCd = Math.max(0, h.skillCd - dt);
  h.rollCd = Math.max(0, h.rollCd - dt);
  h.invulnT = Math.max(0, h.invulnT - dt);
  h.pdCd = Math.max(0, h.pdCd - dt);
  h.hasteT = Math.max(0, h.hasteT - dt);
  h.poseT = Math.max(0, h.poseT - dt);
  if (h.poseT <= 0) h.pose = 'idle';
  h.hitFlashT = Math.max(0, h.hitFlashT - dt);
  h.parryT = Math.max(0, h.parryT - dt);
  h.parryFlashT = Math.max(0, h.parryFlashT - dt);
  h.guardHold = Math.max(0, h.guardHold - 1);
  h.divineT = Math.max(0, h.divineT - dt);
  h.divineKCd = Math.max(0, h.divineKCd - dt);
  h.divineLCd = Math.max(0, h.divineLCd - dt);
  h.lastHitAgo += dt;
  h.aiCycleT += dt;
  if (h.shieldT > 0) {
    h.shieldT -= dt;
    if (h.shieldT <= 0) h.shield = 0;
  }

  if (h.state === 'out') {
    h.outT -= dt;
    if (h.outT <= 0) {
      const p = clampArena(MAP_POS.cx - 480 + h.idx * 90, MAP_POS.cy + 260);
      h.x = p.x; h.y = p.y;
      h.hp = h.maxHp;
      h.state = 'normal';
      h.invulnT = 2.2;
      pushFx(s, { kind: 'heal', x: h.x, y: h.y, r: 90, color: h.def.color, life: 0.7 });
      addLog(s, `${h.def.name} 从营地满血归队！`);
      s.events.push({ type: 'revive' });
    }
    h.prevIn = { ...inp };
    return;
  }

  if (h.state === 'downed') {
    h.downT -= dt;
    let rate = 0;
    for (const o of s.heroes) {
      if (o.idx !== h.idx && (o.state === 'normal' || o.state === 'roll') && dist(o.x, o.y, h.x, h.y) < 138) {
        rate += (o.prevIn.rescue ? 2 : 1) / 1.6;
      }
    }
    h.reviveProg = Math.min(1, h.reviveProg + rate * dt);
    if (h.reviveProg >= 1) {
      h.state = 'normal';
      h.hp = Math.round(h.maxHp * 0.55);
      h.invulnT = 2.0;
      h.reviveProg = 0;
      s.stats.rescues += 1;
      pushFx(s, { kind: 'heal', x: h.x, y: h.y, r: 90, color: '#34d399', life: 0.7 });
      pushFx(s, { kind: 'text', x: h.x, y: h.y - 60, color: '#34d399', life: 1.2, text: '救援成功！', size: 24 });
      s.events.push({ type: 'revive' });
      addLog(s, `${h.def.name} 被队友扶起，重返战斗！`);
    } else if (h.downT <= 0) {
      handleCart(s, `${h.def.name} 倒地超时未获救援`);
    }
    h.prevIn = { ...inp };
    return;
  }

  // 体力自然回复（脱离受击 4 秒后 + 猫饭回复）
  if (h.hp > 0 && h.lastHitAgo > 4) h.hp = Math.min(h.maxHp, h.hp + (8 + h.food.regenPerSec) * dt);
  else if (h.food.regenPerSec > 0 && h.hp > 0) h.hp = Math.min(h.maxHp, h.hp + h.food.regenPerSec * 0.35 * dt);
  if (h.id === 'frieren' && h.shield > 0) h.hp = Math.min(h.maxHp, h.hp + 8 * dt);

  const mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  const ml = Math.hypot(mx, my) || 1;
  const nx = mx / ml, ny = my / ml;

  // 瞄准与朝向
  h.facing = getAimAngle(s, h, mx, my);

  // 防御 / 弹反
  if (edge('guard')) {
    h.parryT = h.id === 'kirito' ? 0.29 : 0.25;
    h.guardHold = 7;
  }
  h.guarding = (inp.guard || h.guardHold > 0) && h.state === 'normal' && !h.charging;

  // 翻滚（最高优先级机动，可取消蓄力）
  if (edge('dodge') && h.rollCd <= 0 && h.state !== 'roll') {
    h.state = 'roll';
    h.rollT = 0;
    h.rollCd = 0.5;
    h.rollAngle = (mx !== 0 || my !== 0) ? Math.atan2(my, mx) : Math.atan2(h.y - s.boss.y, h.x - s.boss.x);
    h.invulnT = Math.max(h.invulnT, 0.27);
    h.charging = false;
    h.chargeT = 0;
    h.burst = null;
    pushFx(s, { kind: 'ring', x: h.x, y: h.y, r: 36, color: '#e2e8f0', life: 0.25, w: 3 });
    s.events.push({ type: 'dodge' });
  }

  if (h.state === 'roll') {
    h.rollT += dt;
    const spd = 880 * (1 - 0.45 * (h.rollT / 0.26));
    h.vx = Math.cos(h.rollAngle) * spd;
    h.vy = Math.sin(h.rollAngle) * spd;
    h.x += h.vx * dt; h.y += h.vy * dt;
    if (h.rollT >= 0.26) { h.state = 'normal'; h.vx = 0; h.vy = 0; }
    h.prevIn = { ...inp };
    return;
  }

  // 合体大招（由主控或 AutoPilot 释放）
  if (edge('ult') && s.energy >= 100 && !s.cutin && s.phase === 'fight') {
    s.energy = 0;
    s.stats.unisons += 1;
    s.cutin = { kind: 'ult', heroId: h.id, t: 0, dur: 1.2, name: '星环织阵 · 三相神陨', quote: h.def.ultQuote, art: h.def.cutinArt };
    s.events.push({ type: 'ultCutin' });
    h.prevIn = { ...inp };
    return;
  }

  // 神格凭依变身
  if (edge('divine') && s.divineGauge >= 100 && h.divineT <= 0 && s.phase === 'fight') {
    s.divineGauge = 0;
    h.divineT = 14;
    h.divineKCd = 0;
    h.divineLCd = 0;
    h.charging = false;
    h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.25);
    s.stats.divines += 1;
    s.cutin = { kind: 'divine', heroId: h.id, t: 0, dur: 0.85, name: s.boss.def.godskillName, quote: '以汝之神格，铸吾之锋刃！', art: h.def.cutinArt };
    s.events.push({ type: 'divineCutin' });
    addLog(s, `★ ${h.def.name} 夺取神格，进入【${s.boss.def.godskillName}】形态 14 秒！`);
    h.prevIn = { ...inp };
    return;
  }

  // 星爆气流斩突进连段结算
  if (h.burst) {
    const bu = h.burst;
    bu.t += dt;
    while (bu.t >= bu.interval && bu.left > 0) {
      bu.t -= bu.interval;
      bu.left -= 1;
      h.facing = Math.atan2(s.boss.y - h.y, s.boss.x - h.x);
      meleeHitBoss(s, h, 210, 3.2, bu.dmg, bu.partMul, '#38bdf8');
      pushFx(s, { kind: 'slash', x: s.boss.x + rr(s, -80, 80), y: s.boss.y + rr(s, -80, 80), angle: rand(s) * TAU, r: 130, w: 1.4, color: '#7dd3fc', life: 0.16 });
    }
    if (bu.left <= 0) h.burst = null;
  }

  // 失衡处决：可随时取消普通后摇立即爆发（每次失衡限一次）
  if (inp.hp && s.boss.state === 'stagger' && !s.boss.execUsed && dist(h.x, h.y, s.boss.x, s.boss.y) < s.boss.radius + 200) {
    doExecution(s, h);
    h.prevIn = { ...inp };
    return;
  }
  // K 蓄力
  if (edge('hp') && h.atkCd <= 0) {
    if (h.divineT > 0) {
      if (h.divineKCd <= 0) doDivineHeavy(s, h);
    } else if (!h.charging) {
      h.charging = true;
      h.chargeT = 0;
      h.aiWantCharge = 0.85;
    }
  }
  if (h.charging) {
    h.chargeT += dt;
    if ((!inp.hp && h.chargeT > 0.025) || h.chargeT >= 0.85) {
      doHeavyAttack(s, h, h.chargeT / 0.85);
    }
  }

  // J 轻攻击（支持按住连发，流畅手感）
  if (inp.lp && !h.charging && !h.burst && h.atkCd <= 0) {
    if (h.divineT > 0) doDivineLight(s, h);
    else doLightAttack(s, h);
  }

  // L 技能
  if (edge('skill') && h.skillCd <= 0) {
    if (h.divineT > 0) doDivineSkill(s, h);
    else doSkillL(s, h);
  }

  // 普通移动
  if (h.state === 'normal') {
    let spd = h.def.speed * (h.guarding ? 0.5 : h.charging ? 0.42 : 1);
    if (h.hasteT > 0 || h.id === 'elaina' && h.hasteT > 0) spd *= 1.18;
    h.vx = nx * spd * (mx !== 0 || my !== 0 ? 1 : 0);
    h.vy = ny * spd * (mx !== 0 || my !== 0 ? 1 : 0);
    h.x += h.vx * dt;
    h.y += h.vy * dt;
  }

  h.prevIn = { ...inp };
}


// ---- 智能狩猎大脑（AI 队友与玩家 AutoPilot 共用，基于候选点安全评分） ----
function dangerScoreAt(s: HTMatchState, x: number, y: number): { score: number; maxUrgency: number } {
  let score = 0;
  let maxUrgency = 0;
  for (const tg of s.telegraphs) {
    if (pointInTelegraph(tg, x, y, 22)) {
      const u = Math.min(1, tg.t / tg.windup);
      score += 120 + u * 260;
      if (u > maxUrgency) maxUrgency = u;
    }
  }
  for (const hz of s.hazards) {
    if (dist(x, y, hz.x, hz.y) < hz.r + 20) score += 55;
  }
  return { score, maxUrgency };
}

export function computeHunterBrain(s: HTMatchState, idx: number): HTInput {
  const inp = emptyHTInput();
  const h = s.heroes[idx];
  const b = s.boss;
  if (!h || (h.state !== 'normal' && h.state !== 'roll')) return inp;
  const isMainAuto = idx === s.heroIdx && s.autoPilot;

  // 主控大招/变身决策（队友 AI 不抢放全屏大招）
  if (isMainAuto) {
    if (s.energy >= 100 && !s.cutin && b.state !== 'windup') { inp.ult = true; return inp; }
    if (s.divineGauge >= 100 && h.divineT <= 0) { inp.divine = true; return inp; }
  }
  if (h.divineT > 0) {
    // 变身期间积极使用强化技能
    if (h.divineLCd <= 0 && dist(h.x, h.y, b.x, b.y) < 760) inp.skill = true;
    else if (h.divineKCd <= 0) inp.hp = true;
    else inp.lp = true;
  }

  // 1. 优先救援附近倒地队友
  let rescueTarget: HTHeroState | null = null;
  for (const o of s.heroes) {
    if (o.idx !== h.idx && o.state === 'downed' && dist(h.x, h.y, o.x, o.y) < 430) {
      const ds = dangerScoreAt(s, o.x, o.y);
      if (ds.maxUrgency < 0.75) { rescueTarget = o; break; }
    }
  }

  // 2. 拾取神格核心 / 素材（主控 AutoPilot 优先捡神格）
  let lootTarget: HTPickup | null = null;
  let bestLootD = isMainAuto ? 520 : 240;
  for (const pk of s.pickups) {
    const d = dist(h.x, h.y, pk.x, pk.y);
    const scoreD = pk.kind === 'godcore' ? d * 0.5 : d;
    if (scoreD < bestLootD) { bestLootD = scoreD; lootTarget = pk; }
  }

  const selfDanger = dangerScoreAt(s, h.x, h.y);
  const prefDist = h.id === 'kirito' ? b.radius + 95 : h.id === 'elaina' ? b.radius + 230 : b.radius + 390;
  const toBossA = Math.atan2(b.y - h.y, b.x - h.x);
  const dBoss = dist(h.x, h.y, b.x, b.y);

  // 候选移动目标点评估（当前点 + 环形 16 向 × 2 距离）
  const moveGoal: { x: number; y: number } = (() => {
    if (rescueTarget) return { x: rescueTarget.x, y: rescueTarget.y };
    if (selfDanger.score > 0) return { x: h.x, y: h.y }; // 纯避险交给候选点评分
    if (lootTarget && dist(h.x, h.y, lootTarget.x, lootTarget.y) > 30) return { x: lootTarget.x, y: lootTarget.y };
    // 绕巨兽侧后走位

    const desiredA = Math.atan2(h.y - b.y, h.x - b.x) + 0.55 * (idx === 0 ? 1 : idx === 1 ? -0.8 : 1);
    return { x: b.x + Math.cos(desiredA) * prefDist, y: b.y + Math.sin(desiredA) * prefDist };
  })();

  let bestX = h.x, bestY = h.y, bestScore = Infinity;
  const evalSpot = (px: number, py: number) => {
    const p = clampArena(px, py);
    const ds = dangerScoreAt(s, p.x, p.y);
    let sc = ds.score * 10;
    sc += dist(p.x, p.y, moveGoal.x, moveGoal.y) * 0.6;
    if (rescueTarget && dist(p.x, p.y, rescueTarget.x, rescueTarget.y) < 110) sc -= 90;
    // 别贴巨兽正脸太近（尤其远程）
    const db = dist(p.x, p.y, b.x, b.y);
    if (db < b.radius + 50) sc += 180;
    // 轻微粘滞避免抖动
    if (Math.abs(px - h.x) < 1 && Math.abs(py - h.y) < 1) sc -= 14;
    if (sc < bestScore) { bestScore = sc; bestX = p.x; bestY = p.y; }
  };
  evalSpot(h.x, h.y);
  for (const rad of [115, 225]) {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      evalSpot(h.x + Math.cos(a) * rad, h.y + Math.sin(a) * rad);
    }
  }

  const dx = bestX - h.x, dy = bestY - h.y;
  if (Math.hypot(dx, dy) > 16) {
    inp.left = dx < -12; inp.right = dx > 12;
    inp.up = dy < -12; inp.down = dy > 12;
  }

  // 高紧迫度危险且需要位移时用翻滚无敌帧脱身
  if (selfDanger.maxUrgency > 0.72 && Math.hypot(dx, dy) > 65 && h.rollCd <= 0) {
    inp.dodge = true;
    return inp;
  }

  // 救援站桩读条
  if (rescueTarget && dist(h.x, h.y, rescueTarget.x, rescueTarget.y) < 126) {
    inp.rescue = true;
    inp.left = inp.right = inp.up = inp.down = false;
    if (selfDanger.score > 0) {
      // 有危险则打断救援逃跑
    } else {
      return inp;
    }
  }

  // 安全时输出与弹反
  const inDangerSoon = selfDanger.maxUrgency > 0.45;
  if (!inDangerSoon) {
    // 失衡处决优先
    if (b.state === 'stagger' && !b.execUsed && dBoss < b.radius + 175) {
      inp.hp = true;
      return inp;
    }
    // 弹反时机：boss 蓄力可打断招式且临近爆发、且自身在预警内
    if (b.state === 'windup' && b.move && b.move.parryInterrupt) {
      const myTg = s.telegraphs.find((tg) => tg.batchId === b.batchId && pointInTelegraph(tg, h.x, h.y, -10));
      if (myTg && myTg.t > myTg.windup * 0.78 && myTg.t < myTg.windup - 0.08 && h.parryT <= 0 && !h.charging) {
        // 不逃跑，原地举盾弹反
        inp.left = inp.right = inp.up = inp.down = false;
        inp.guard = true;
        inp.lp = false;
        return inp;
      }
    }

    // L 技能
    if (h.skillCd <= 0 && h.divineT <= 0) {
      if ((h.id === 'frieren' && (b.state === 'windup' || s.heroes.some((o) => o.hp < o.maxHp * 0.7))) || dBoss < 680) {
        inp.skill = true;
      }
    }

    // 轻/重攻击节奏
    const attackRangeOk = h.id === 'kirito' ? dBoss < b.radius + 200 : dBoss < 880;
    if (attackRangeOk) {
      if (h.charging) {
        // 蓄力保持到目标时长（默认 0.72s，失衡时满蓄）
        if (h.chargeT < (b.state === 'stagger' ? 0.85 : 0.68)) inp.hp = true;
        else inp.hp = false; // 松开触发重击
      } else {
        const cyc = h.aiCycleT % 2.6;
        if (cyc > 1.75 && h.atkCd <= 0 && h.divineT <= 0) {
          inp.hp = true;
          if (!h.prevIn.hp) h.aiWantCharge = 0.7;
        } else {
          inp.lp = true;
        }
      }
    } else if (h.charging) {
      // 距离太远直接松开落空不如继续靠近
      h.charging = false;
      h.chargeT = 0;
    }
  }

  return inp;
}

function updateBoss(s: HTMatchState, dt: number): void {
  const b = s.boss;
  b.hitFlashT = Math.max(0, b.hitFlashT - dt);
  b.atkAnimT = Math.max(0, b.atkAnimT - dt);
  b.shackleT = Math.max(0, b.shackleT - dt);
  b.vortexSlowT = Math.max(0, b.vortexSlowT - dt);
  for (const k of Object.keys(b.moveCds)) b.moveCds[k] = Math.max(0, b.moveCds[k] - dt);

  if (b.state === 'stagger') {
    b.stateT += dt;
    b.dashT = 0;
    if (b.stateT >= b.stateDur) {
      b.state = 'move';
      b.stateT = 0;
      b.stateDur = rr(s, 1.4, 2.1);
      b.stagger = 0;
      b.execUsed = false;
    }
    return;
  }
  if (b.state === 'stun') {
    b.stateT += dt;
    b.dashT = 0;
    if (b.stateT >= b.stateDur) {
      b.state = 'move';
      b.stateT = 0;
      b.stateDur = rr(s, 1.1, 1.9);
    }
    return;
  }

  // 冲锋突进位移
  if (b.dashT > 0) {
    const step = Math.min(dt, b.dashT);
    b.x += b.dashVx * step;
    b.y += b.dashVy * step;
    const p = clampArena(b.x, b.y);
    b.x = p.x; b.y = p.y;
    b.dashT -= step;
    if (b.dashT <= 0) { b.dashT = 0; b.dashVx = 0; b.dashVy = 0; }
  }

  // 目标选择：最近的未倒地猎人
  let target: HTHeroState | null = null;
  let bestD = Infinity;
  for (const h of s.heroes) {
    if (h.state !== 'normal' && h.state !== 'roll') continue;
    const d = dist(b.x, b.y, h.x, h.y);
    if (d < bestD) { bestD = d; target = h; }
  }
  if (!target) {
    // 全员倒地/场外，朝中心缓慢移动
    target = s.heroes[0];
    bestD = dist(b.x, b.y, MAP_POS.cx, MAP_POS.cy);
  }
  const ta = Math.atan2(target.y - b.y, target.x - b.x);
  const slowMul = (b.shackleT > 0 ? 0.7 : 1) * (b.vortexSlowT > 0 ? 0.6 : 1) * (b.phase2 ? 1.12 : 1);

  b.stateT += dt;
  if (b.state === 'move') {
    b.stagger = Math.max(0, b.stagger - 4.5 * dt);
    b.angle = lerpAngle(b.angle, ta, 2.6 * slowMul * dt);
    const stopD = b.radius + 110;
    if (bestD > stopD) {
      b.x += Math.cos(b.angle) * b.def.speed * slowMul * dt;
      b.y += Math.sin(b.angle) * b.def.speed * slowMul * dt;
      const p = clampArena(b.x, b.y);
      b.x = p.x; b.y = p.y;
    }
    if (b.stateT >= b.stateDur) {
      const m = chooseBossMove(s, bestD);
      startBossWindup(s, m);
    }
  } else if (b.state === 'windup') {
    const m = b.move;
    if (m && (m.kind === 'cone' || m.kind === 'line')) {
      // 前摇前 62% 可缓慢转向追踪目标，之后锁定朝向让玩家横向走位
      const ratio = b.stateT / Math.max(0.1, b.stateDur);
      if (ratio < 0.62) b.angle = lerpAngle(b.angle, ta, 3.2 * slowMul * dt);
    }
    if (b.stateT >= b.stateDur) {
      b.state = 'recover';
      b.stateT = 0;
      b.stateDur = (m ? m.recover : 1.3) * (b.phase2 ? 0.88 : 1);
    }
  } else if (b.state === 'recover') {
    if (b.stateT >= b.stateDur) {
      b.state = 'move';
      b.stateT = 0;
      b.stateDur = rr(s, 1.2, 2.2);
      b.move = null;
    }
  }
}

function updateTelegraphs(s: HTMatchState, wdt: number): void {
  const b = s.boss;
  const keep: HTTelegraph[] = [];
  for (const tg of s.telegraphs) {
    // 若对应批次已经被弹反/失衡取消则移除
    tg.t += wdt;
    if (tg.anchorBoss) { tg.x = b.x; tg.y = b.y; }
    if (tg.followOrigin) {
      const off = tg.kind === 'cone' ? b.radius * 0.35 : b.radius * 0.4;
      tg.x = b.x + Math.cos(b.angle) * off;
      tg.y = b.y + Math.sin(b.angle) * off;
      if (tg.followAngle && b.state === 'windup') {
        tg.angle = b.angle;
      }
    }
    if (tg.t >= tg.windup) {
      detonateTelegraph(s, tg);
    } else {
      keep.push(tg);
    }
  }
  s.telegraphs = keep;
}

function updateWorldObjects(s: HTMatchState, wdt: number, hdt: number): void {
  const b = s.boss;

  // 残留地带
  s.hazards = s.hazards.filter((hz) => {
    hz.t += wdt;
    hz.tickT -= wdt;
    if (hz.tickT <= 0) {
      hz.tickT = 0.5;
      for (const h of s.heroes) {
        if ((h.state === 'normal' || h.state === 'roll') && dist(h.x, h.y, hz.x, hz.y) < hz.r) {
          damageHero(s, h, hz.damage, { parryable: false, label: hz.label, sourceX: hz.x, sourceY: hz.y });
        }
      }
    }
    return hz.t < hz.life;
  });

  // 伊蕾娜风龙卷
  s.vortexes = s.vortexes.filter((v) => {
    v.t += hdt;
    v.tickT -= hdt;
    b.vortexSlowT = 0.25;
    if (v.tickT <= 0) {
      v.tickT = 0.375;
      if (dist(v.x, v.y, b.x, b.y) < v.r + b.radius) {
        const owner = s.heroes[v.ownerIdx];
        dealDamageToBoss(s, v.dmg, owner, 1.1, b.x + rr(s, -70, 70), b.y + rr(s, -70, 70));
      }
    }
    return v.t < v.life;
  });

  // 猎人投射物
  s.projectiles = s.projectiles.filter((p) => {
    p.life -= hdt;
    p.graceT = Math.max(0, p.graceT - hdt);
    p.x += p.vx * hdt;
    p.y += p.vy * hdt;
    if (p.life <= 0) return false;
    if (p.x < -60 || p.x > MAP_POS.w + 60 || p.y < -60 || p.y > MAP_POS.h + 60) return false;
    if (b.hp > 0 && p.graceT <= 0 && dist(p.x, p.y, b.x, b.y) <= b.radius * 0.9 + p.r) {
      const owner = s.heroes[p.ownerIdx];
      dealDamageToBoss(s, p.dmg, owner, p.partMul, p.x, p.y);
      burstFx(s, p.x, p.y, p.color, 4, 170);
      s.events.push({ type: 'hit' });
      p.pierce -= 1;
      p.graceT = 0.2;
      if (p.pierce <= 0) return false;
    }
    return true;
  });

  // 掉落物磁吸与拾取
  s.pickups = s.pickups.filter((pk) => {
    pk.t += hdt;
    for (const h of s.heroes) {
      if (h.state !== 'normal' && h.state !== 'roll') continue;
      const d = dist(h.x, h.y, pk.x, pk.y);
      if (d < 120) {
        const pull = 480 * hdt;
        pk.x += ((h.x - pk.x) / Math.max(1, d)) * Math.min(d, pull);
        pk.y += ((h.y - pk.y) / Math.max(1, d)) * Math.min(d, pull);
      }
      if (d < 42) {
        if (pk.kind === 'godcore') {
          if (s.divineGauge >= 100) {
            for (const o of s.heroes) if (o.hp > 0) o.hp = Math.min(o.maxHp, o.hp + 140);
            s.energy = Math.min(100, s.energy + 15);
            pushFx(s, { kind: 'text', x: h.x, y: h.y - 64, color: '#fde047', life: 1.1, text: '神格共鸣 · 全队回复+能量!', size: 20 });
          } else {
            s.divineGauge = Math.min(100, s.divineGauge + 45);
            pushFx(s, { kind: 'text', x: h.x, y: h.y - 64, color: '#fde047', life: 1.1, text: '神格碎片 +45%!', size: 21 });
          }
          s.events.push({ type: 'godPickup' });
        } else {
          const m = pk.matName || '源初星髓';
          s.lootMats[m] = (s.lootMats[m] || 0) + pk.qty;
          pushFx(s, { kind: 'text', x: h.x, y: h.y - 54, color: '#93c5fd', life: 1.0, text: `+${pk.qty} ${m}`, size: 18 });
          s.events.push({ type: 'pickup' });
        }
        return false;
      }
    }
    return true;
  });

  // 推离巨兽身体（不可站在巨兽中心重叠）与队友间软分散
  for (const h of s.heroes) {
    if (h.state !== 'normal' && h.state !== 'roll') continue;
    const d = dist(h.x, h.y, b.x, b.y);
    const minD = b.radius * 0.68 + 22;
    if (d < minD && d > 0.01) {
      h.x = b.x + ((h.x - b.x) / d) * minD;
      h.y = b.y + ((h.y - b.y) / d) * minD;
      const p = clampArena(h.x, h.y);
      h.x = p.x; h.y = p.y;
    }
  }
  for (let i = 0; i < s.heroes.length; i++) {
    for (let j = i + 1; j < s.heroes.length; j++) {
      const a = s.heroes[i], c = s.heroes[j];
      if ((a.state !== 'normal' && a.state !== 'roll') || (c.state !== 'normal' && c.state !== 'roll')) continue;
      const d = dist(a.x, a.y, c.x, c.y);
      if (d < 66 && d > 0.01) {
        const push = (66 - d) * 0.5;
        a.x -= ((c.x - a.x) / d) * push; a.y -= ((c.y - a.y) / d) * push;
        c.x += ((c.x - a.x) / d) * push; c.y += ((c.y - a.y) / d) * push;
      }
    }
  }

  // 特效与计时衰减
  s.fx = s.fx.filter((f) => { f.life -= hdt; return f.life > 0; });
}

export function stepHt(s: HTMatchState, rawPlayerInput: HTInput, dt = 1 / 60): void {
  // 特效在非战斗结算阶段依旧播放
  if (s.phase !== 'fight') {
    for (const f of s.fx) f.life -= dt;
    s.fx = s.fx.filter((f) => f.life > 0);
    if (s.banner) { s.banner.t -= dt; if (s.banner.t <= 0) s.banner = null; }
    s.flash = null;
    s.shake = 0;
    return;
  }

  s.tick += 1;
  s.shake = Math.max(0, s.shake - dt * 40);
  if (s.flash) { s.flash.t -= dt; if (s.flash.t <= 0) s.flash = null; }
  if (s.banner) { s.banner.t -= dt; if (s.banner.t <= 0) s.banner = null; }
  s.combo.t = Math.max(0, s.combo.t - dt);
  s.mouseAimFreshT += dt;

  // Cut-in 全屏特写期间巨兽时停
  if (s.cutin) {
    s.cutin.t += dt;
    for (const f of s.fx) f.life -= dt * 0.5;
    s.fx = s.fx.filter((f) => f.life > 0);
    if (s.cutin.t >= s.cutin.dur) {
      const wasUlt = s.cutin.kind === 'ult';
      s.cutin = null;
      if (wasUlt) resolveUltImpact(s);
    }
    return;
  }

  s.elapsed += dt;
  s.debugIdleTeamT = Math.max(0, s.debugIdleTeamT - dt);
  s.timeLeft = Math.max(0, s.timeLeft - dt);
  if (s.timeLeft <= 0) {
    endMatchFail(s, '狩猎时间耗尽（4 分钟时限已到），巨兽遁入星环裂隙。');
    return;
  }

  const inSlow = s.slowmoT > 0;
  s.slowmoT = Math.max(0, s.slowmoT - dt);
  const wdt = dt * (inSlow ? 0.38 : 1);
  const hdt = dt * (inSlow ? 0.85 : 1);

  for (const h of s.heroes) {
    const isMain = h.idx === s.heroIdx;
    const inp = !isMain && s.debugIdleTeamT > 0 ? emptyHTInput() : (isMain && !s.autoPilot ? rawPlayerInput : computeHunterBrain(s, h.idx));
    updateHero(s, h, inp, hdt);
  }

  updateBoss(s, wdt);
  updateTelegraphs(s, wdt);
  updateWorldObjects(s, wdt, hdt);
}

export function advanceHt(s: HTMatchState, frames: number, input: HTInput = emptyHTInput()): HTMatchState {
  const n = Math.max(0, Math.min(60000, Math.floor(frames)));
  for (let i = 0; i < n; i++) {
    stepHt(s, input, 1 / 60);
    if (s.phase !== 'fight' && s.fx.length === 0) break;
  }
  return s;
}

export function debugForceMove(s: HTMatchState, moveId: string): boolean {
  const m = s.boss.def.moves.find((x) => x.id === moveId);
  if (!m) return false;
  s.telegraphs = s.telegraphs.filter((tg) => tg.batchId !== s.boss.batchId);
  s.boss.moveCds[moveId] = 0;
  startBossWindup(s, m);
  return true;
}

// 纯函数仿真辅助：跑一场 AutoPilot 狩猎
export function simulateHunt(opts: HTCreateOptions, maxSeconds = 245): { phase: 'win' | 'fail' | 'timeout'; seconds: number; faints: number; hpLeft: number; stats: HTStats; partsBroken: number } {
  const s = createHuntMatch(opts);
  s.autoPilot = true;
  const maxTicks = Math.floor(maxSeconds * 60);
  let t = 0;
  for (; t < maxTicks; t++) {
    stepHt(s, emptyHTInput(), 1 / 60);
    if (s.phase !== 'fight') break;
  }
  return {
    phase: s.phase === 'fight' ? 'timeout' : s.phase,
    seconds: +(t / 60).toFixed(1),
    faints: s.faints,
    hpLeft: Math.round(s.boss.hp),
    stats: { ...s.stats },
    partsBroken: s.stats.partsBroken,
  };
}
