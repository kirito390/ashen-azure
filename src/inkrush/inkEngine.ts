// 墨火无间 · 纯逻辑 60Hz 武侠动作战斗引擎
// 与渲染 / DOM / Audio 完全解耦；所有计时使用秒（固定步长 dt 调用 stepFight）
// 特性：杀气攻防、架势破甲、弹反拼刀、红光危招与看破、飞行道具弹反、处决特写、肉鸽秘卷、Style 华丽度、输入缓冲与取消

import { getBoss, getHero, type BossDef, type BossMoveDef, type HeroDef } from './inkData';

export const ARENA_W = 1280;
export const GROUND_Y = 592;
export const WALL_L = 70;
export const WALL_R = 1210;

export interface FighterInput {
  left?: boolean;
  right?: boolean;
  up?: boolean;
  light?: boolean;
  heavy?: boolean;
  parry?: boolean;
  dash?: boolean;
  ult?: boolean;
  execute?: boolean;
  support?: boolean;
}

export type PAct = 'idle' | 'light' | 'heavy' | 'parry' | 'dash' | 'hurt' | 'ult';
export type BState = 'intro' | 'idle' | 'windup' | 'strike' | 'recover' | 'stagger' | 'broken' | 'phase' | 'dying' | 'dead';

export interface Projectile {
  id: number;
  x: number;
  y: number; // 高度（地面为0，向上为正）
  vx: number;
  vy: number;
  dmg: number;
  friendly: boolean;
  reflected: boolean;
  kind: 'dart' | 'wave' | 'sword';
  life: number;
  color: string;
}

export interface Hazard {
  id: number;
  x: number;
  r: number;
  warnLeft: number;
  warnTotal: number;
  activeLeft: number;
  dmg: number;
  hitDone: boolean;
}

export interface InkFx {
  type: 'slash' | 'heavy' | 'parry' | 'hurt' | 'redFail' | 'reflect' | 'dash' | 'jump' | 'ult' | 'execute' | 'support' | 'supportBurst' | 'postureBreak' | 'seeThrough' | 'charmSave' | 'erupt' | 'win' | 'lose' | 'bossHit' | 'phase' | 'warn';
  x: number;
  y: number;
  dir: number;
  text?: string;
  color?: string;
  value?: number;
  step?: number;
}

export interface FightStats {
  parries: number;
  reflects: number;
  redDodges: number;
  seeThroughs: number;
  executions: number;
  ults: number;
  hitsTaken: number;
  dmgDealt: number;
  maxCombo: number;
}

export interface HeroMods {
  maxHp: number;
  speed: number;
  lightDurMul: number;
  lightDmgMul: number;
  heavyDmgMul: number;
  heavyPostureAdd: number;
  heavyCost: number;
  parryWindow: number; // 秒
  parryPosture: number;
  dashCd: number; // 秒
  passiveShaqi: number; // 每秒回复
  lifesteal: boolean;
  parryHeal: number;
  redPunish: boolean;
  qiGainMul: number;
  ultDmgMul: number;
  dmgTakenMul: number;
  waveEvery: number; // 0 关闭，3 表示每3次轻击
  styleGainMul: number;
  comboStyleDmg: boolean;
}

export interface BossRuntime {
  def: BossDef;
  x: number;
  facing: number;
  hp: number;
  maxHp: number;
  posture: number;
  postureIdleT: number;
  state: BState;
  stateT: number;
  windupTotal: number;
  move: BossMoveDef | null;
  strikeHitDone: boolean;
  redHitPlayer: boolean;
  phase: 1 | 2;
  exposedT: number;
  aiDelay: number;
  lastMoveId: string;
  lungeVx: number;
  poiseMul: number; // 抗连续硬直韧性（0.45~1.0，攻击时回复，防无限锁）
}

export interface InkFight {
  hero: HeroDef;
  boss: BossRuntime;
  mods: HeroMods;
  buffIds: string[];
  px: number;
  py: number;
  vy: number;
  facing: number;
  pAct: PAct;
  actT: number;
  actDur: number;
  hitMoment: number;
  hitDone: boolean;
  comboStep: number; // 0..4 轻击段数
  comboResetT: number;
  lightSwingCount: number;
  queued: 'light' | 'heavy' | 'dash' | 'parry' | null;
  parryWindowT: number;
  parryCdT: number;
  parryBufT: number;
  dashT: number;
  dashDir: number;
  dashCdT: number;
  dashBoostT: number;
  invulnT: number;
  hp: number;
  maxHp: number;
  shaqi: number;
  qi: number;
  style: number;
  styleIdleT: number;
  comboHits: number;
  comboTimer: number;
  charmUsed: boolean;
  projectiles: Projectile[];
  hazards: Hazard[];
  nextProjId: number;
  nextHazId: number;
  fx: InkFx[];
  stats: FightStats;
  status: 'intro' | 'playing' | 'won' | 'lost';
  introT: number;
  cinematicT: number;
  cinematicMax: number;
  cinematicKind: 'ult' | 'execute' | 'kill' | 'support' | null;
  supportCharge: number;
  supportCount: number;
  lastSupportDmg: number;
  timeSec: number;
  score: number;
  resultGrade: string;
  resultScore: number;
  phaseBanner: string | null;
  phaseBannerT: number;
  rngState: number;
}

function mulberry(state: number): [number, number] {
  let a = state >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [r, a >>> 0];
}

function rnd(run: InkFight): number {
  const [r, s] = mulberry(run.rngState);
  run.rngState = s;
  return r;
}

export function computeHeroMods(hero: HeroDef, buffIds: string[]): HeroMods {
  const has = (id: string) => buffIds.includes(id);
  return {
    maxHp: hero.baseHp + (has('iron_body') ? 35 : 0),
    speed: hero.speed,
    lightDurMul: (hero.id === 'feiren' ? 0.84 : 1) * (has('rapid_edge') ? 0.84 : 1),
    lightDmgMul: has('rapid_edge') ? 1.14 : 1,
    heavyDmgMul: has('heavy_storm') ? 1.35 : 1,
    heavyPostureAdd: (hero.id === 'mobai' ? 6 : 0) + (has('heavy_storm') ? 12 : 0),
    heavyCost: has('shaqi_tide') ? 15 : 22,
    parryWindow: 0.2 + hero.parryBonusMs / 1000 + (has('parry_master') ? 0.035 : 0),
    parryPosture: 22 + (hero.id === 'guzhu' ? 8 : 0) + (has('parry_master') ? 10 : 0),
    dashCd: has('shadow_dash') ? 0.5 * 0.65 : 0.5,
    passiveShaqi: 2 + (has('shaqi_tide') ? 6 : 0),
    lifesteal: has('drink_blood'),
    parryHeal: has('drink_blood') ? 5 : 0,
    redPunish: has('red_punish'),
    qiGainMul: has('qi_flow') ? 1.35 : 1,
    ultDmgMul: has('qi_flow') ? 1.35 : 1,
    dmgTakenMul: has('iron_body') ? 0.88 : 1,
    waveEvery: has('sword_wave') ? 3 : 0,
    styleGainMul: has('combo_style') ? 1.4 : 1,
    comboStyleDmg: has('combo_style'),
  };
}

export function styleName(style: number): string {
  if (style >= 80) return '墨神';
  if (style >= 60) return '剑圣';
  if (style >= 40) return '剑豪';
  if (style >= 20) return '利刃';
  return '凡铁';
}

export function createFight(heroId: string, bossId: string, opts?: { buffIds?: string[]; hp?: number; seed?: number; score?: number }): InkFight {
  const hero = getHero(heroId);
  const bossDef = getBoss(bossId);
  const buffIds = (opts?.buffIds || []).slice();
  const mods = computeHeroMods(hero, buffIds);
  const maxHp = mods.maxHp;
  const curHp = opts?.hp !== undefined ? Math.max(1, Math.min(maxHp, opts.hp)) : maxHp;

  return {
    hero,
    boss: {
      def: bossDef, x: 880, facing: -1, hp: bossDef.hp, maxHp: bossDef.hp,
      posture: 0, postureIdleT: 0, state: 'intro', stateT: 1.4, windupTotal: 1,
      move: null, strikeHitDone: false, redHitPlayer: false, phase: 1, exposedT: 0, aiDelay: 0.25, lastMoveId: '', lungeVx: 0, poiseMul: 1,
    },
    mods,
    buffIds,
    px: 400,
    py: 0,
    vy: 0,
    facing: 1,
    pAct: 'idle',
    actT: 0,
    actDur: 0,
    hitMoment: 0,
    hitDone: false,
    comboStep: 0,
    comboResetT: 0,
    lightSwingCount: 0,
    queued: null,
    parryWindowT: 0,
    parryCdT: 0,
    parryBufT: 0,
    dashT: 0,
    dashDir: 1,
    dashCdT: 0,
    dashBoostT: 0,
    invulnT: 0,
    hp: curHp,
    maxHp: maxHp,
    shaqi: 40,
    qi: 0,
    style: 10,
    styleIdleT: 0,
    comboHits: 0,
    comboTimer: 0,
    charmUsed: false,
    projectiles: [],
    hazards: [],
    nextProjId: 1,
    nextHazId: 1,
    fx: [],
    stats: { parries: 0, reflects: 0, redDodges: 0, seeThroughs: 0, executions: 0, ults: 0, hitsTaken: 0, dmgDealt: 0, maxCombo: 0 },
    status: 'intro',
    introT: 1.5,
    cinematicT: 0,
    cinematicMax: 0,
    cinematicKind: null,
    supportCharge: 60,
    supportCount: 0,
    lastSupportDmg: 0,
    timeSec: 0,
    score: opts?.score || 0,
    resultGrade: '',
    resultScore: 0,
    phaseBanner: null,
    phaseBannerT: 0,
    rngState: opts?.seed ?? 12345,
  };
}

export function drainInkFx(run: InkFight): InkFx[] {
  const out = run.fx;
  run.fx = [];
  return out;
}

function addStyle(run: InkFight, amount: number): void {
  run.style = Math.max(0, Math.min(100, run.style + amount * run.mods.styleGainMul));
  if (amount > 0) run.styleIdleT = 0;
}

function bumpCombo(run: InkFight): void {
  run.comboHits += 1;
  run.comboTimer = 2.6;
  if (run.comboHits > run.stats.maxCombo) run.stats.maxCombo = run.comboHits;
}

function currentDmgMult(run: InkFight, isHeavy = false): number {
  let m = run.hero.atkMul * (isHeavy ? run.mods.heavyDmgMul : run.mods.lightDmgMul);
  if (run.boss.state === 'broken') m *= 1.45;
  if (run.boss.exposedT > 0) m *= run.mods.redPunish ? 1.45 : 1.18;
  if (run.mods.comboStyleDmg && run.style >= 40) m *= 1.2;
  return m;
}

function addPostureToBoss(run: InkFight, amount: number): void {
  const b = run.boss;
  if (b.state === 'dying' || b.state === 'dead' || b.state === 'broken') return;
  b.posture = Math.min(100, b.posture + amount);
  b.postureIdleT = 0;
  if (b.posture >= 100) {
    b.state = 'broken';
    b.stateT = 4.5;
    b.move = null;
    b.exposedT = 0;
    b.lungeVx = 0;
    run.fx.push({ type: 'postureBreak', x: b.x, y: 165, dir: 0, text: '架势崩解 · 破！', color: '#fbbf24' });
  }
}

function dealDamageToBoss(run: InkFight, rawDmg: number, postureAdd: number, isHeavy = false, direct = false): void {
  const b = run.boss;
  if (b.state === 'dying' || b.state === 'dead' || run.status === 'won') return;
  const dmg = direct ? rawDmg : rawDmg * currentDmgMult(run, isHeavy);
  const finalDmg = Math.max(1, Math.round(dmg));
  b.hp = Math.max(0, b.hp - finalDmg);
  run.stats.dmgDealt += finalDmg;
  run.score += finalDmg * 0.8 + (isHeavy ? 15 : 6);
  addPostureToBoss(run, postureAdd);
  bumpCombo(run);

  run.fx.push({
    type: isHeavy ? 'heavy' : 'bossHit',
    x: b.x + (rnd(run) - 0.5) * 40, y: 115 + rnd(run) * 60, dir: run.facing,
    value: finalDmg, color: isHeavy ? '#d97706' : '#b91c1c',
  });

  // 阶段转换：半血进入二阶段（除非正在被处决/破甲）
  if (b.hp > 0 && b.phase === 1 && b.hp <= b.maxHp * 0.5 && b.state !== 'broken') {
    b.phase = 2;
    b.poiseMul = 1;
    b.state = 'phase';
    b.stateT = 1.35;
    b.move = null;
    b.lungeVx = 0;
    run.phaseBanner = `${b.def.title} · 二阶段「${b.def.quotePhase2.slice(0, 12)}…」`;
    run.phaseBannerT = 3.2;
    run.fx.push({ type: 'phase', x: b.x, y: 200, dir: 0, text: b.def.quotePhase2, color: b.def.color });
  }

  if (b.hp <= 0) {
    b.hp = 0;
    b.state = 'dying';
    b.stateT = 1.6;
    b.move = null;
    b.lungeVx = 0;
    run.projectiles = [];
    run.hazards = [];
    run.cinematicT = 1.15;
    run.cinematicMax = 1.15;
    run.cinematicKind = 'kill';
    run.invulnT = 6;
    run.fx.push({ type: 'ult', x: b.x, y: 130, dir: run.facing, text: '墨尽 · 一剑断境', color: '#c83e36' });
  }
}

function hurtPlayer(run: InkFight, rawDmg: number, red: boolean, srcX: number): void {
  if (run.invulnT > 0 || run.status !== 'playing' && run.status !== 'intro') return;
  const b = run.boss;
  if (b.state === 'dying' || b.state === 'dead') return;

  let dmg = rawDmg * run.mods.dmgTakenMul * (red && run.parryWindowT > 0 ? 0.85 : 1);
  // 护命金符
  if (run.hp - dmg <= 0 && run.buffIds.includes('paper_charm') && !run.charmUsed) {
    run.charmUsed = true;
    run.hp = 1;
    run.invulnT = 2.0;
    run.pAct = 'idle';
    run.parryWindowT = 0;
    // 震退 Boss
    const pushDir = b.x >= run.px ? 1 : -1;
    b.x = Math.max(WALL_L + 60, Math.min(WALL_R - 60, b.x + pushDir * 170));
    b.state = 'stagger';
    b.stateT = 1.3;
    b.move = null;
    run.score += 120;
    run.fx.push({ type: 'charmSave', x: run.px, y: 110, dir: -pushDir, text: '护命金符 · 挡死！', color: '#f59e0b' });
    return;
  }

  run.hp = Math.max(0, run.hp - dmg);
  run.stats.hitsTaken += 1;
  run.comboHits = 0;
  run.comboTimer = 0;
  addStyle(run, -24);
  run.qi = Math.min(100, run.qi + 7 * run.mods.qiGainMul);

  if (red) {
    b.redHitPlayer = true;
    run.invulnT = 0.8;
    run.fx.push({ type: 'redFail', x: run.px, y: 135, dir: run.px < srcX ? -1 : 1, text: run.parryWindowT > 0 ? '危！红光不可弹反' : `-${Math.round(dmg)}`, color: '#dc2626' });
  } else {
    run.invulnT = 0.7;
    run.fx.push({ type: 'hurt', x: run.px, y: 120, dir: run.px < srcX ? -1 : 1, value: Math.round(dmg), text: `-${Math.round(dmg)}`, color: '#dc2626' });
  }

  // 打断当前普通动作进入受击僵直与击退
  if (run.pAct !== 'ult') {
    run.pAct = 'hurt';
    run.actT = 0;
    run.actDur = 0.24;
    run.parryWindowT = 0;
    run.queued = null;
    const push = run.px < srcX ? -105 : 105;
    run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + push * 0.65));
  }

  if (run.hp <= 0) {
    run.status = 'lost';
    b.state = 'idle';
    b.move = null;
    run.fx.push({ type: 'lose', x: run.px, y: 120, dir: 0, text: '败北 · 剑折墨散', color: '#dc2626' });
  }
}

function tryBossParryOrHit(run: InkFight, rawDmg: number, red: boolean, srcX: number): void {
  if (run.invulnT > 0) return;
  if (!red && run.parryWindowT > 0) {
    // 弹反成功！
    run.parryWindowT = Math.max(0.06, run.parryWindowT * 0.5);
    run.invulnT = Math.max(run.invulnT, 0.22);
    run.shaqi = Math.min(100, run.shaqi + 22);
    run.qi = Math.min(100, run.qi + 14 * run.mods.qiGainMul);
    run.hp = Math.min(run.maxHp, run.hp + run.mods.parryHeal);
    addStyle(run, 11);
    run.stats.parries += 1;
    run.supportCharge = Math.min(100, run.supportCharge + 9);
    run.score += 130;
    const b = run.boss;
    addPostureToBoss(run, run.mods.parryPosture);
    // 若因架势满进了 broken，保留 broken；否则进入 stagger 硬直
    if (b.state !== 'broken' && b.hp > 0) {
      b.state = 'stagger';
      b.stateT = 0.66 * b.poiseMul;
      b.poiseMul = Math.max(0.45, b.poiseMul - 0.16);
      b.move = null;
      b.lungeVx = -b.facing * 60;
    }
    run.fx.push({ type: 'parry', x: (run.px + srcX) / 2, y: 125, dir: run.px < srcX ? 1 : -1, text: '弹反！', color: '#fbbf24' });
    return;
  }
  hurtPlayer(run, rawDmg, red, srcX);
}

// ---------------- 玩家动作启动 ----------------
function startLight(run: InkFight): void {
  run.parryBufT = 0;
  const nextCombo = run.comboResetT > 0 ? (run.comboStep % 4) + 1 : 1;
  run.comboStep = nextCombo;
  run.pAct = 'light';
  run.actT = 0;
  const baseDur = nextCombo === 4 ? 0.36 : 0.24;
  run.actDur = baseDur * run.mods.lightDurMul;
  run.hitMoment = (nextCombo === 4 ? 0.15 : 0.08) * run.mods.lightDurMul;
  run.hitDone = false;
  run.comboResetT = 0.85;
  // 自动面向 Boss 并小突进贴身（高速战斗不追怪）
  const b = run.boss;
  run.facing = b.x >= run.px ? 1 : -1;
  const dist = Math.abs(b.x - run.px);
  const lunge = nextCombo === 4 ? 75 : 58;
  if (dist > 95) {
    run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + run.facing * Math.min(lunge, dist - 80)));
  }
  run.fx.push({ type: 'slash', x: run.px, y: 95, dir: run.facing, step: nextCombo, color: run.hero.accentInk });
}

function startHeavy(run: InkFight): void {
  run.pAct = 'heavy';
  run.parryBufT = 0;
  run.actT = 0;
  run.actDur = 0.5 * (run.buffIds.includes('heavy_storm') ? 0.84 : 1);
  run.hitMoment = 0.2 * (run.buffIds.includes('heavy_storm') ? 0.84 : 1);
  run.hitDone = false;
  run.comboStep = 0;
  run.comboResetT = 0.5;
  const b = run.boss;
  run.facing = b.x >= run.px ? 1 : -1;
  const fullPower = run.shaqi >= run.mods.heavyCost;
  if (fullPower) run.shaqi -= run.mods.heavyCost;
  else run.shaqi = 0;
  run.fx.push({ type: 'heavy', x: run.px, y: 95, dir: run.facing, text: fullPower ? '破势！' : '轻蓄重劈' });
}

function startParry(run: InkFight): void {
  run.pAct = 'parry';
  run.queued = null;
  run.parryBufT = 0;
  run.actT = 0;
  run.actDur = run.mods.parryWindow + 0.13; // 窗口 + 短后摇
  run.hitMoment = 99;
  run.hitDone = true;
  run.parryWindowT = run.mods.parryWindow;
  run.parryCdT = run.mods.parryWindow + 0.13; // 冷却与收势同步结束，支持无缝连弹
  run.fx.push({ type: 'dash', x: run.px, y: 85, dir: run.facing, text: '架剑', color: '#fbbf24' });
}

function startDash(run: InkFight, dir?: number): void {
  run.parryBufT = 0;
  run.queued = null;
  run.pAct = 'dash';
  run.actT = 0;
  run.actDur = 0.18;
  run.dashT = 0.18;
  const d = dir !== undefined && dir !== 0 ? dir : run.facing;
  run.dashDir = d;
  run.facing = d;
  run.dashCdT = run.mods.dashCd;
  run.invulnT = Math.max(run.invulnT, 0.27); // 无敌帧覆盖整个冲刺+余韵
  run.dashBoostT = 1.5;
  run.parryWindowT = 0;
  run.queued = null;
  run.fx.push({ type: 'dash', x: run.px, y: 60, dir: -d, color: run.hero.accentInk });
}

export function performExecution(run: InkFight): boolean {
  const b = run.boss;
  if (run.status !== 'playing' || b.state !== 'broken' || run.pAct === 'ult') return false;
  const dmg = Math.round(b.maxHp * 0.24 + 170);
  run.stats.executions += 1;
  run.shaqi = Math.min(100, run.shaqi + 30);
  run.qi = Math.min(100, run.qi + 22);
  run.invulnT = 2.0;
  b.posture = 0;
  b.exposedT = 0;
  b.state = 'stagger';
  b.stateT = 1.4;
  b.move = null;
  const side = run.px <= b.x ? -1 : 1;
  run.px = Math.max(WALL_L, Math.min(WALL_R, b.x + side * 118));
  run.facing = b.x >= run.px ? 1 : -1;
  run.pAct = 'ult';
  run.actT = 0;
  run.actDur = 1.15;
  run.hitDone = true;
  run.cinematicT = 1.15;
  run.cinematicMax = 1.15;
  run.cinematicKind = 'execute';
  run.score += 650;
  addStyle(run, 25);
  run.fx.push({ type: 'execute', x: b.x, y: 130, dir: run.facing, text: '处决 · 墨断山河', color: '#c83e36' });
  // 伤害在特写推进到一半时结算（写在 step 中标记）
  pendingCinematicDmg.set(run, { dmg, posture: 0, applied: false });
  return true;
}

export function startSupport(run: InkFight): boolean {
  if (run.supportCharge < 100 || run.status !== 'playing' || run.cinematicT > 0) return false;
  const b = run.boss;
  if (b.state === 'dying' || b.state === 'dead') return false;
  run.supportCharge = 0;
  run.supportCount += 1;
  run.qi = Math.min(100, run.qi + 20);
  run.invulnT = Math.max(run.invulnT, 2.4);
  run.pAct = 'ult';
  run.actT = 0;
  run.actDur = 1.3;
  run.hitDone = true;
  run.parryBufT = 0;
  run.queued = null;
  run.cinematicT = 1.3;
  run.cinematicMax = 1.3;
  run.cinematicKind = 'support';
  run.score += 320;
  addStyle(run, 20);
  // 伊蕾娜千风星涡卷回敌方飞剑反戈一击
  for (const p of run.projectiles) {
    if (!p.friendly) { p.friendly = true; p.reflected = true; p.vx = -p.vx * 1.3; p.dmg = Math.round(p.dmg * 1.5); p.color = '#67e8f9'; }
  }
  const supportDmg = Math.round(200 + b.maxHp * 0.08);
  run.lastSupportDmg = supportDmg;
  run.fx.push({ type: 'support', x: b.x, y: 140, dir: run.facing, text: '风葬星河', color: '#38bdf8' });
  pendingCinematicDmg.set(run, { dmg: supportDmg, posture: 38, applied: false, kind: 'support' });
  return true;
}

const pendingCinematicDmg = new WeakMap<InkFight, { dmg: number; posture: number; applied: boolean; kind?: 'ult' | 'execute' | 'support' }>();

function startUlt(run: InkFight): boolean {
  if (run.qi < 100 || run.status !== 'playing') return false;
  const b = run.boss;
  run.qi = 0;
  run.stats.ults += 1;
  run.invulnT = 2.0;
  run.pAct = 'ult';
  run.parryBufT = 0;
  run.queued = null;
  run.actT = 0;
  run.actDur = 1.0;
  run.hitDone = true;
  run.facing = b.x >= run.px ? 1 : -1;
  // 瞬间贴身到 Boss 面前
  run.px = Math.max(WALL_L, Math.min(WALL_R, b.x - run.facing * 110));
  run.cinematicT = 1.0;
  run.cinematicMax = 1.0;
  run.cinematicKind = 'ult';
  run.score += 450;
  addStyle(run, 20);
  run.fx.push({ type: 'ult', x: run.px, y: 130, dir: run.facing, text: run.hero.ultName, color: run.hero.accentInk });
  const ultDmg = Math.round(300 * run.hero.ultDmgMul * run.mods.ultDmgMul);
  pendingCinematicDmg.set(run, { dmg: ultDmg, posture: 34, applied: false });
  return true;
}

function applyPlayerActionInput(run: InkFight, input: FighterInput): void {
  // 处决优先
  if (input.execute && run.boss.state === 'broken') {
    if (performExecution(run)) return;
  }
  if (input.support) {
    if (startSupport(run)) return;
    run.fx.push({ type: 'dash', x: run.px, y: 120, dir: run.facing, text: '星风共鸣未满', color: '#67e8f9' });
  }

  const act = run.pAct;
  // 可取消检查：轻击命中判定后、重击命中判定后均可被瞬步/弹反取消后摇
  const cancelableAfterHit = (act === 'light' && run.hitDone && run.actT >= run.hitMoment + 0.035) ||
                             (act === 'heavy' && run.hitDone && run.actT >= run.hitMoment + 0.1);
  const freeState = act === 'idle' || cancelableAfterHit || (act === 'hurt' && run.actT >= run.actDur * 0.5);

  // 奥义（仅自由态释放）
  if (input.ult && run.qi >= 100 && (freeState || act === 'parry')) {
    startUlt(run);
    return;
  }

  // 瞬步（随时取消非 ult/hurt 动作）
  if (input.dash && run.dashCdT <= 0 && act !== 'ult' && act !== 'hurt') {
    const d = input.left && !input.right ? -1 : input.right && !input.left ? 1 : undefined;
    startDash(run, d);
    return;
  }

  // 弹反（250ms 保质期输入缓冲：轻/重击收势、弹反窗口结束、受击后半段均可接续，绝不吞键）
  if (input.parry) run.parryBufT = 0.25;
  const parryCancelOk = (act === 'light' && run.actT >= run.hitMoment + 0.05) ||
                        (act === 'heavy' && run.actT >= run.hitMoment + 0.12) ||
                        (act === 'parry' && run.parryWindowT <= 0) ||
                        (act === 'dash' && run.actT >= run.actDur * 0.65);
  const freeForParry = act === 'idle' || parryCancelOk || (act === 'hurt' && run.actT >= run.actDur * 0.5);
  if (run.parryBufT > 0) {
    if (run.parryCdT <= 0 && freeForParry) {
      run.parryBufT = 0;
      startParry(run);
      return;
    }
    input = { ...input, parry: false };
  }

  if (!freeState) {
    // 输入缓冲（包含受击僵直期间：恢复起身瞬间立刻执行，绝不吞键）
    if (input.light && (act === 'light' || act === 'parry' || act === 'hurt')) run.queued = 'light';
    if (input.heavy && (act === 'light' || act === 'parry' || act === 'hurt')) run.queued = 'heavy';
    return;
  }

  if (input.heavy) { startHeavy(run); return; }
  if (input.light) { startLight(run); return; }

  if (input.up && run.py <= 0.5 && run.vy <= 0) {
    run.vy = 1060;
    run.py = 1;
    run.fx.push({ type: 'jump', x: run.px, y: 20, dir: 0, color: '#6b7280' });
  }
}

function applyMeleeSwingHit(run: InkFight, isHeavy: boolean): void {
  const b = run.boss;
  if (b.state === 'dying' || b.state === 'dead') return;
  const dx = b.x - run.px;
  const dist = Math.abs(dx);
  const reach = isHeavy ? 185 : (run.comboStep === 4 ? 175 : 148);
  const inFront = (dx * run.facing >= -55);

  // 普通近战打不到高空目标？Boss 始终地面判定（leapSlam 时也在半空可被打到）
  if (dist <= reach + b.def.scale * 0.4 && inFront && run.py < 190) {
    let rawDmg = isHeavy ? 46 : [0, 22, 24, 26, 38][Math.max(1, run.comboStep)];
    if (run.dashBoostT > 0 && !isHeavy && run.buffIds.includes('shadow_dash')) rawDmg *= 1.35;
    const posture = isHeavy ? (28 + run.mods.heavyPostureAdd) : (run.comboStep === 4 ? 14 : 7);
    dealDamageToBoss(run, rawDmg, posture, isHeavy);

    // 杀气与剑意收益（仅真正命中时给，鼓励进攻）
    if (!isHeavy) {
      run.shaqi = Math.min(100, run.shaqi + 9);
      run.qi = Math.min(100, run.qi + 5.5 * run.mods.qiGainMul);
      addStyle(run, run.py > 10 ? 6 : 4.2);
      if (run.mods.lifesteal) run.hp = Math.min(run.maxHp, run.hp + rawDmg * currentDmgMult(run) * 0.06);

      // 墨浪剑气：每第 N 次轻击发出远程剑气
      run.lightSwingCount += 1;
      if (run.mods.waveEvery > 0 && run.lightSwingCount % run.mods.waveEvery === 0) {
        spawnProjectile(run, run.px + run.facing * 50, 95, run.facing * 820, 0, 30, true, 'wave', run.hero.accentInk, false);
      }
    } else {
      run.shaqi = Math.min(100, run.shaqi + 8);
      run.qi = Math.min(100, run.qi + 8 * run.mods.qiGainMul);
      addStyle(run, 8);
    }
  }
}

// ---------------- Boss AI 与招式 ----------------
function chooseBossMove(run: InkFight): void {
  const b = run.boss;
  const moves = b.def.moves.filter((m) => (!m.phase2Only || b.phase === 2));
  const dist = Math.abs(run.px - b.x);
  let totalW = 0;
  const weights = moves.map((m) => {
    let w = m.weight;
    if (m.minRange !== undefined && dist < m.minRange) w *= 0.15;
    if (m.maxRange !== undefined && dist > m.maxRange) w *= 0.15;
    if (m.id === b.lastMoveId) w *= 0.32; // 避免连续同一招枯燥
    totalW += w;
    return w;
  });
  let pick = rnd(run) * totalW;
  let chosen: BossMoveDef = moves[0];
  for (let i = 0; i < moves.length; i++) {
    pick -= weights[i];
    if (pick <= 0) { chosen = moves[i]; break; }
  }

  b.facing = run.px >= b.x ? 1 : -1;
  b.move = chosen;
  b.lastMoveId = chosen.id;
  b.state = 'windup';
  const enrage = b.phase === 2 ? 0.88 : 1;
  const windSec = (chosen.windupMs / 1000) * enrage;
  b.stateT = windSec;
  b.windupTotal = windSec;
  b.strikeHitDone = false;
  b.redHitPlayer = false;
  b.lungeVx = 0;

  if (chosen.kind === 'aoeRain') {
    // 在预警阶段就生成地面预警圈，让玩家提前跑位/跳跃
    run.hazards = [];
    const count = b.phase === 2 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const offset = i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * (115 + rnd(run) * 65) * Math.ceil(i / 2);
      const hx = Math.max(WALL_L + 40, Math.min(WALL_R - 40, run.px + offset));
      run.hazards.push({
        id: run.nextHazId++,
        x: hx,
        r: 98,
        warnLeft: windSec + i * 0.24,
        warnTotal: windSec + i * 0.24,
        activeLeft: 0.38,
        dmg: chosen.dmg,
        hitDone: false,
      });
    }
  }
}

function spawnProjectile(run: InkFight, x: number, y: number, vx: number, vy: number, dmg: number, friendly: boolean, kind: Projectile['kind'], color: string, reflected: boolean): void {
  run.projectiles.push({
    id: run.nextProjId++, x, y, vx, vy, dmg, friendly, reflected, kind, life: 3.2, color,
  });
}

function fireBossProjectiles(run: InkFight, m: BossMoveDef): void {
  const b = run.boss;
  const count = m.projCount || 3;
  const speed = m.projSpeed || 640;
  const startX = b.x + b.facing * 50;
  const startY = 108;
  const dx = run.px - startX;
  const dy = (run.py + 85) - startY;
  const baseAngle = Math.atan2(dy, dx);
  for (let i = 0; i < count; i++) {
    const spread = count === 1 ? 0 : (i - (count - 1) / 2) * 0.11;
    const a = baseAngle + spread;
    spawnProjectile(run, startX, startY, Math.cos(a) * speed, Math.sin(a) * speed, m.dmg, false, 'sword', b.def.color, false);
  }
}

function stepBoss(run: InkFight, dt: number): void {
  const b = run.boss;
  b.exposedT = Math.max(0, b.exposedT - dt);
  if (run.phaseBannerT > 0) run.phaseBannerT = Math.max(0, run.phaseBannerT - dt);

  // 架势自然回落
  b.postureIdleT += dt;
  if (b.postureIdleT > 3.2 && b.state !== 'broken') b.posture = Math.max(0, b.posture - dt * 6.5);

  b.stateT -= dt;

  // 攻击与招式状态下韧性缓慢回升
  if (b.state === 'windup' || b.state === 'strike' || b.state === 'recover' || b.state === 'idle') {
    b.poiseMul = Math.min(1, b.poiseMul + dt * 0.16);
  }

  switch (b.state) {
    case 'intro':
      if (b.stateT <= 0) b.state = 'idle';
      break;
    case 'phase':
      // 二阶段咆哮推开周围玩家但不造成伤害
      if (Math.abs(run.px - b.x) < 160) {
        run.px = Math.max(WALL_L, Math.min(WALL_R, b.x - b.facing * -170));
      }
      if (b.stateT <= 0) { b.state = 'idle'; b.aiDelay = 0.15; }
      break;
    case 'stagger':
      b.x = Math.max(WALL_L + 40, Math.min(WALL_R - 40, b.x + b.lungeVx * dt));
      b.lungeVx *= Math.pow(0.05, dt);
      if (b.stateT <= 0) { b.state = 'idle'; b.aiDelay = 0.18; }
      break;
    case 'broken':
      if (b.stateT <= 0) { b.posture = 0; b.state = 'idle'; b.aiDelay = 0.2; }
      break;
    case 'idle': {
      b.facing = run.px >= b.x ? 1 : -1;
      b.aiDelay -= dt;
      const dist = Math.abs(run.px - b.x);
      // 缓慢接近或拉开到擅长距离
      const moveSpeed = b.def.styleSpeed * (b.phase === 2 ? 1.15 : 1);
      if (dist > 230) {
        b.x += b.facing * moveSpeed * dt;
        b.x = Math.max(WALL_L + 50, Math.min(WALL_R - 50, b.x));
      } else if (dist < 90 && rnd(run) < 0.015) {
        b.x -= b.facing * moveSpeed * 0.8 * dt;
      }
      if (b.aiDelay <= 0 && run.status === 'playing') {
        chooseBossMove(run);
      }
      break;
    }
    case 'windup': {
      // 前摇前半段缓慢转身追踪，后半段锁定方向（给玩家绕后与闪避空间！）
      if (b.stateT > b.windupTotal * 0.45) {
        b.facing = run.px >= b.x ? 1 : -1;
      }
      if (b.stateT <= 0 && b.move) {
        const m = b.move;
        b.state = 'strike';
        b.stateT = m.activeMs / 1000;
        b.strikeHitDone = false;
        b.redHitPlayer = false;
        b.lungeVx = m.lunge ? b.facing * (m.lunge / Math.max(0.12, m.activeMs / 1000)) : 0;
        if (m.kind === 'proj') fireBossProjectiles(run, m);
        if (m.red) run.fx.push({ type: 'warn', x: b.x, y: 220, dir: b.facing, text: m.name, color: '#dc2626' });
      }
      break;
    }
    case 'strike': {
      const m = b.move;
      if (!m) { b.state = 'recover'; b.stateT = 0.3; break; }
      // 突进位移
      if (m.kind !== 'roar' && m.kind !== 'aoeRain' && m.kind !== 'proj') {
        b.x += b.lungeVx * dt;
        // Boss 突进不穿墙
        b.x = Math.max(WALL_L + 30, Math.min(WALL_R - 30, b.x));
      }

      // 近战判定（在 strike 窗口内执行一次）
      if (!b.strikeHitDone && m.kind !== 'proj' && m.kind !== 'aoeRain') {
        b.strikeHitDone = true;
        const dx = run.px - b.x;
        const inRange = m.kind === 'roar' || m.kind === 'spin'
          ? Math.abs(dx) <= m.reach + b.def.scale * 0.3
          : (dx * b.facing >= -35 && Math.abs(dx) <= m.reach + b.def.scale * 0.35);
        const heightOk = pyVulnerableToStrike(run, m);
        if (inRange && heightOk) {
          tryBossParryOrHit(run, m.dmg, m.red, b.x);
        }
      }

      if (b.stateT <= 0) {
        // 红光「危」收尾：若全程没伤到玩家 → 触发【看破】！
        if (m.red && !b.redHitPlayer && b.hp > 0) {
          run.stats.redDodges += 1;
          run.stats.seeThroughs += 1;
          run.supportCharge = Math.min(100, run.supportCharge + 12);
          run.qi = Math.min(100, run.qi + 10 * run.mods.qiGainMul);
          run.score += 180;
          addStyle(run, 14);
          b.exposedT = run.mods.redPunish ? 4.0 : 2.2;
          if ((b.state as string) !== 'broken') {
            b.state = 'stagger';
            b.stateT = (run.mods.redPunish ? 1.45 : 1.05) * Math.max(0.6, b.poiseMul);
            b.move = null;
            b.lungeVx = -b.facing * 40;
          }
          run.fx.push({ type: 'seeThrough', x: run.px, y: 170, dir: run.facing, text: '看破危招！', color: '#0d9488' });
          break;
        }
        b.state = 'recover';
        b.stateT = m.recoverMs / 1000;
        b.lungeVx = 0;
      }
      break;
    }
    case 'recover':
      b.lungeVx = 0;
      if (b.stateT <= 0) { b.state = 'idle'; b.aiDelay = 0.12 + rnd(run) * 0.2; }
      break;
    case 'dying':
      if (b.stateT <= 0) {
        b.state = 'dead';
        finishFight(run, true);
      }
      break;
    case 'dead':
      break;
  }
}

function pyVulnerableToStrike(run: InkFight, m: BossMoveDef): boolean {
  if (m.kind === 'roar') return run.py < 120; // 狮吼/爆炎波可轻功跃过
  return run.py < 145; // 地面近战斩击跳跃高度超过 145 可躲开下段
}

function finishFight(run: InkFight, won: boolean): void {
  if (run.status === 'won' || run.status === 'lost') return;
  run.status = won ? 'won' : 'lost';
  if (won) {
    const timeBonus = Math.max(0, Math.round(3200 - run.timeSec * 45));
    const noHitBonus = run.stats.hitsTaken === 0 ? 2000 : 0;
    const hpBonus = Math.round((run.hp / run.maxHp) * 800);
    run.resultScore = Math.round(run.score + timeBonus + hpBonus + noHitBonus);
    run.resultGrade = computeGrade(run, run.resultScore);
    run.score = run.resultScore;
    run.fx.push({ type: 'win', x: run.px, y: 120, dir: run.facing, text: `通关 · ${run.resultGrade} 级`, color: '#d97706' });
  } else {
    run.resultScore = Math.round(run.score * 0.3);
    run.resultGrade = 'D';
  }
}

function computeGrade(run: InkFight, totalScore: number): string {
  let pts = totalScore;
  pts -= run.stats.hitsTaken * 120;
  pts += run.stats.parries * 60 + run.stats.executions * 150 + run.stats.reflects * 40;
  if (pts >= 8500 && run.stats.hitsTaken <= 5) return 'S+';
  if (pts >= 6500) return 'S';
  if (pts >= 4800) return 'A';
  if (pts >= 3200) return 'B';
  return 'C';
}

// ---------------- 主步进 ----------------
export function stepFight(run: InkFight, input: FighterInput, dt: number): void {
  if (run.status === 'won' || run.status === 'lost') return;

  // 特写停顿：冻结战场，但推进 pendingCinematic 伤害结算
  if (run.cinematicT > 0) {
    run.cinematicT = Math.max(0, run.cinematicT - dt);
    const pend = pendingCinematicDmg.get(run);
    if (pend && !pend.applied && run.cinematicT <= run.cinematicMax * 0.48) {
      pend.applied = true;
      dealDamageToBoss(run, pend.dmg, pend.posture, true, true);
      if (pend.kind === 'support') {
        run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.08));
        run.shaqi = Math.min(100, run.shaqi + 30);
        const bb = run.boss;
        if (bb.hp > 0 && bb.state !== 'broken' && bb.state !== 'phase' && bb.state !== 'dying') {
          bb.state = 'stagger';
          bb.stateT = 1.4;
          bb.move = null;
          bb.lungeVx = 0;
        }
      }
      // 处决固定伤害（已在 dealDamageToBoss direct 处理）
      if (run.boss.hp <= 0) return;
    }
    if (run.cinematicT <= 0) {
      if (run.cinematicKind === 'support') {
        run.fx.push({ type: 'supportBurst', x: run.boss.x, y: 135, dir: run.facing, text: `风葬 -${run.lastSupportDmg}`, color: '#22d3ee' });
      }
      if (run.cinematicKind === 'kill') run.boss.stateT = Math.min(run.boss.stateT, 0.15);
      run.cinematicKind = null;
      if (run.pAct === 'ult') { run.pAct = 'idle'; run.actT = 0; }
      // 若处决后 Boss 死亡由 dealDamageToBoss 处理；此处兜底
      if (run.boss.hp <= 0 && run.boss.state !== 'dying' && run.boss.state !== 'dead') {
        run.boss.hp = 0;
        run.boss.state = 'dying';
        run.boss.stateT = 1.2;
      }
    }
    return;
  }

  if (run.status === 'intro') {
    run.introT -= dt;
    run.boss.stateT = Math.max(0.05, run.introT);
    if (run.introT <= 0) {
      run.status = 'playing';
      run.boss.state = 'idle';
      run.boss.aiDelay = 0.3;
    }
    return;
  }

  run.timeSec += dt;


  // 计时器衰减
  run.invulnT = Math.max(0, run.invulnT - dt);
  run.parryWindowT = Math.max(0, run.parryWindowT - dt);
  run.parryCdT = Math.max(0, run.parryCdT - dt);
  run.parryBufT = Math.max(0, run.parryBufT - dt);
  run.dashCdT = Math.max(0, run.dashCdT - dt);
  run.dashBoostT = Math.max(0, run.dashBoostT - dt);
  run.comboResetT = Math.max(0, run.comboResetT - dt);
  run.phaseBannerT = Math.max(0, run.phaseBannerT - dt);

  // 杀气自然恢复
  run.shaqi = Math.min(100, run.shaqi + run.mods.passiveShaqi * dt);
  run.supportCharge = Math.min(100, run.supportCharge + 1.6 * dt);

  // 华丽度衰减
  run.styleIdleT += dt;
  if (run.styleIdleT > 3.0) run.style = Math.max(0, run.style - dt * 7.5);

  // 连击窗口
  if (run.comboTimer > 0) {
    run.comboTimer -= dt;
    if (run.comboTimer <= 0) run.comboHits = 0;
  }

  // 垂直物理
  if (run.py > 0 || run.vy > 0) {
    run.py += run.vy * dt;
    run.vy -= 2750 * dt;
    if (run.py <= 0) { run.py = 0; run.vy = 0; }
  }

  // 处理玩家动作状态推进
  stepPlayerAction(run, input, dt);

  // Boss 推进
  stepBoss(run, dt);


  // 飞行道具
  stepProjectiles(run, dt);
  // 地面预警圈
  stepHazards(run, dt);

  // 分离重叠（玩家与 Boss 不重叠站立，允许穿过但不完全重叠视觉）
  const minSep = 52;
  const dx = run.px - run.boss.x;
  if (Math.abs(dx) < minSep) {
    const push = (minSep - Math.abs(dx)) / 2;
    const s = dx >= 0 ? 1 : -1;
    run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + s * push));
    run.boss.x = Math.max(WALL_L + 40, Math.min(WALL_R - 40, run.boss.x - s * push));
  }
}

function stepPlayerAction(run: InkFight, input: FighterInput, dt: number): void {
  run.actT += dt;

  // 移动（动作中移动速度受限）
  const moveInput = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  if (run.pAct === 'idle') {
    if (moveInput !== 0) {
      run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + moveInput * run.mods.speed * dt));
      run.facing = moveInput;
      // 朝 Boss 方向贴近时会自动面向
      if (Math.abs(run.px - run.boss.x) < 120) run.facing = run.boss.x >= run.px ? 1 : -1;
    }
  } else if (run.pAct === 'light' && run.actT > run.hitMoment) {
    if (moveInput !== 0) run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + moveInput * run.mods.speed * 0.35 * dt));
  }

  // Dash 位移
  if (run.pAct === 'dash') {
    run.px = Math.max(WALL_L, Math.min(WALL_R, run.px + run.dashDir * 1420 * dt));
    if (run.actT >= run.actDur) {
      run.pAct = 'idle';
      run.actT = 0;
    }
  }

  // 轻击命中帧
  if (run.pAct === 'light' && !run.hitDone && run.actT >= run.hitMoment) {
    run.hitDone = true;
    applyMeleeSwingHit(run, false);
  }
  // 重击命中帧
  if (run.pAct === 'heavy' && !run.hitDone && run.actT >= run.hitMoment) {
    run.hitDone = true;
    applyMeleeSwingHit(run, true);
  }

  // 动作完成检查
  if (run.actT >= run.actDur) {
    if (run.pAct === 'light' || run.pAct === 'heavy' || run.pAct === 'parry') {
      const q = run.queued;
      run.queued = null;
      run.pAct = 'idle';
      run.actT = 0;
      if (q === 'light') { startLight(run); return; }
      if (q === 'heavy') { startHeavy(run); return; }
      if (q === 'parry' && run.parryCdT <= 0) { startParry(run); return; }
      if (q === 'dash' && run.dashCdT <= 0) { startDash(run); return; }
      run.pAct = 'idle';
    } else if (run.pAct === 'hurt') {
      const q = run.queued;
      run.queued = null;
      run.pAct = 'idle';
      run.actT = 0;
      if (q === 'light') { startLight(run); return; }
      if (q === 'heavy') { startHeavy(run); return; }
      if (q === 'parry' && run.parryCdT <= 0) { startParry(run); return; }
    } else if (run.pAct === 'ult' && run.cinematicT <= 0) {
      run.pAct = 'idle';
      run.actT = 0;
    }
  }

  // 将当前输入送入（可取消/缓冲/新动作）
  applyPlayerActionInput(run, input);

  // 动作状态结束自动回到 idle（parry 后摇等）
  if (run.pAct === 'parry' && run.actT >= run.actDur) { run.pAct = 'idle'; run.actT = 0; }
}

function stepProjectiles(run: InkFight, dt: number): void {
  const b = run.boss;
  const playerCenterY = run.py + 85;

  for (const p of run.projectiles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0 || p.x < -50 || p.x > ARENA_W + 50) { p.dmg = -99999; continue; }

    if (!p.friendly) {
      // 敌方飞行道具撞玩家：可用弹反打回！
      if (Math.abs(p.x - run.px) < 44 && Math.abs(p.y - playerCenterY) < 78) {
        if (run.invulnT > 0) continue;
        if (run.parryWindowT > 0) {
          p.friendly = true;
          p.reflected = true;
          const dxB = b.x - p.x;
          const dyB = 115 - p.y;
          const len = Math.max(1, Math.hypot(dxB, dyB));
          const spd = Math.hypot(p.vx, p.vy) * 1.65;
          p.vx = (dxB / len) * spd;
          p.vy = (dyB / len) * spd;
          p.dmg = 115;
          p.color = '#f59e0b';
          run.parryWindowT = Math.max(run.parryWindowT * 0.5, 0.05);
          run.invulnT = Math.max(run.invulnT, 0.2);
          run.shaqi = Math.min(100, run.shaqi + 16);
          run.qi = Math.min(100, run.qi + 12 * run.mods.qiGainMul);
          addStyle(run, 10);
          run.stats.parries += 1;
          run.stats.reflects += 1;
          run.supportCharge = Math.min(100, run.supportCharge + 9);
          run.score += 160;
          addPostureToBoss(run, 14);
          run.fx.push({ type: 'reflect', x: p.x, y: p.y, dir: Math.sign(p.vx), text: '以彼之道！', color: '#f59e0b' });
        } else {
          hurtPlayer(run, p.dmg, false, p.x);
          p.dmg = -99999; // 销毁
        }
      }
    } else {
      // 我方/反弹飞行道具撞 Boss
      if (b.state !== 'dying' && b.state !== 'dead' && Math.abs(p.x - b.x) < b.def.scale + 36 && p.y > -20 && p.y < 260) {
        if (p.reflected) {
          dealDamageToBoss(run, p.dmg, 14, false, true);
          run.fx.push({ type: 'parry', x: p.x, y: p.y, dir: Math.sign(p.vx), color: '#fbbf24' });
        } else {
          dealDamageToBoss(run, p.dmg, 8, false);
        }
        p.dmg = -99999;
      }
    }
  }
  run.projectiles = run.projectiles.filter((p) => p.dmg > -90000);
}

function stepHazards(run: InkFight, dt: number): void {
  const keep: Hazard[] = [];
  for (const h of run.hazards) {
    if (h.warnLeft > 0) {
      h.warnLeft -= dt;
      if (h.warnLeft <= 0) {
        h.warnLeft = 0;
        run.fx.push({ type: 'erupt', x: h.x, y: 20, dir: 0, color: '#dc2626' });
      }
      keep.push(h);
      continue;
    }
    h.activeLeft -= dt;
    if (!h.hitDone) {
      if (Math.abs(run.px - h.x) <= h.r && run.py < 60 && run.invulnT <= 0) {
        h.hitDone = true;
        hurtPlayer(run, h.dmg, true, h.x);
      }
    }
    if (h.activeLeft > 0) keep.push(h);
  }
  run.hazards = keep;
}

// ---------------- AI 剑客（内置观战 & 平衡仿真） ----------------
export interface BotDecision {
  input: FighterInput;
  holdLeft: boolean;
  holdRight: boolean;
  lastPressFrame: number;
}

export interface BotMemory {
  reactRng: number;
  lightCd: number;
  preferJump: boolean;
}

export function createBotMemory(seed = 777): BotMemory {
  return { reactRng: seed >>> 0, lightCd: 0, preferJump: false };
}

export function botThink(run: InkFight, mem: BotMemory, dt: number): FighterInput {
  // 返回本帧的一次性触发动作与方向
  mem.lightCd = Math.max(0, mem.lightCd - dt);
  const inp: FighterInput = {};
  const b = run.boss;
  if (run.status !== 'playing' || run.cinematicT > 0) return inp;

  const dxB = b.x - run.px;
  const distB = Math.abs(dxB);
  const dirToBoss: -1 | 1 = dxB >= 0 ? 1 : -1;

  // 破甲处决
  if (b.state === 'broken') {
    if (distB > 120) {
      if (dxB < 0) inp.left = true; else inp.right = true;
    }
    if (run.pAct === 'idle' || run.pAct === 'light') {
      if (run.pAct === 'idle') inp.execute = true;
      if (!inp.execute) inp.light = true;
    }
    return inp;
  }

  // 危险红圈：优先离开地面预警圈（跳跃或横移）
  for (const h of run.hazards) {
    const imminent = h.warnLeft < 0.32 || h.warnLeft <= 0;
    if (Math.abs(run.px - h.x) < h.r + 25 && (imminent || h.activeLeft > 0)) {
      if (h.warnLeft < 0.14 && run.py <= 0.5) inp.up = true;
      if (h.x >= run.px) inp.left = true; else inp.right = true;
      if (run.dashCdT <= 0 && h.warnLeft < 0.12) inp.dash = true;
      return inp;
    }
  }

  // 飞剑接近：用弹反打回！
  const incomingProj = run.projectiles.find((p) => !p.friendly && ((p.vx > 0 && p.x < run.px) || (p.vx < 0 && p.x > run.px)) && Math.abs(p.x - run.px) < 118 && Math.abs(p.y - (run.py + 85)) < 90);
  if (incomingProj && run.parryCdT <= 0) {
    inp.parry = true;
    return inp;
  }

  // Boss 招式应对
  if (b.state === 'windup' && b.move) {
    const m = b.move;
    const wr = b.stateT; // 剩余前摇秒数
    if (m.red) {
      // 红光危：用瞬步无敌躲开（横向远离）
      if (wr < 0.18) {
        // 跳开或横向瞬步脱离
        if (m.kind === 'roar') {
          inp.up = true;
          if (run.dashCdT <= 0) inp.dash = true;
        } else {
          if (run.dashCdT <= 0) {
            // 向远离 Boss 方向瞬步（若贴墙则穿过 Boss 身后！）
            const escapeDir = (run.px < 200 ? 1 : run.px > 1080 ? -1 : (dirToBoss === 1 ? -1 : 1));
            if (escapeDir < 0) inp.left = true; else inp.right = true;
            inp.dash = true;
          } else if (run.py <= 0.5) {
            inp.up = true; // 瞬步 CD 时用跳跃（下段红光高度 <145 可跳过）
          }
        }
        return inp;
      } else if (m.kind !== 'aoeRain' && distB < m.reach + 20) {
        // 提前横向拉开一点（不过早跑出锁定追踪也无所谓）
        if (distB < 140) {
          if (dirToBoss === 1) inp.left = true; else inp.right = true;
        }
      }
      return inp;
    } else {
      // 普通可弹反招式：在判定来临前约 90ms 按下弹反
      const winStart = 0.085 + (run.mods.parryWindow - 0.2) * 0.35;
      if (wr <= winStart && wr > 0.015) {
        if (run.parryCdT <= 0 && run.pAct !== 'parry') inp.parry = true;
        return inp;
      }
      // 前摇未到弹反点时不乱出招，保持站位
      if (distB > 140 && m.lunge) {
        if (dxB < 0) inp.left = true; else inp.right = true;
      }
      return inp;
    }
  }

  // Boss 硬直/后摇/休整：全力输出！
  const bossVulnerable = b.state === 'stagger' || b.state === 'recover' || b.state === 'idle';
  if (run.qi >= 100 && (bossVulnerable || distB < 260)) {
    inp.ult = true;
    return inp;
  }
  if (bossVulnerable || (b.state === 'windup' && b.stateT > 0.28)) {
    if (distB > 155) {
      if (dxB < 0) inp.left = true; else inp.right = true;
      return inp;
    }
    if (mem.lightCd <= 0) {
      if (run.pAct === 'idle' || run.pAct === 'light') {
        if (run.shaqi >= 70 && b.posture >= 55 && run.pAct === 'idle') { inp.heavy = true; mem.lightCd = 0.35; }
        else { inp.light = true; mem.lightCd = 0.12; }
      }
    }
  }
  return inp;
}
