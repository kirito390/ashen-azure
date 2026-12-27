// 《星夜魔导格斗祭 · Magus Clash》 — 60 FPS 固定步长纯逻辑格斗引擎（无 DOM，可在 Node 直接仿真）
import { FT_CHAR_MAP, FT_STAGES } from './ftgData';
import type { FighterId, FtSkillDef } from './ftgData';

export type Side = 'p1' | 'p2';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type FighterState = 'intro' | 'idle' | 'walk' | 'dash' | 'jump' | 'crouch' | 'block' | 'blockstun' | 'hitstun' | 'launched' | 'knockdown' | 'wakeup' | 'attack' | 'ko' | 'win';
export type Phase = 'intro' | 'fight' | 'roundEnd' | 'matchEnd';

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const GROUND_Y = 606;
export const WALL_MIN = 64;
export const WALL_MAX = STAGE_W - 64;

export interface InputState {
  left: boolean; right: boolean; up: boolean; down: boolean;
  lp: boolean; hp: boolean; sp: boolean; th: boolean; gr: boolean; sup: boolean;
}

export function emptyInput(): InputState {
  return { left: false, right: false, up: false, down: false, lp: false, hp: false, sp: false, th: false, gr: false, sup: false };
}

export interface FtAttackInst {
  id: string;
  skill: FtSkillDef;
  frame: number;
  hitDone: boolean;         // 近战/投技是否已结算过（单次判定）
  hitConfirmed: boolean;    // 命中或被防住（可用于必杀/超杀取消）
  cancelUsed: boolean;
  spawnsRemaining: number;
  spawnTimer: number;
  isMax: boolean;
  air: boolean;
}

export interface FtFighter {
  side: Side;
  charId: FighterId;
  clock: number;
  x: number;
  y: number;              // 离地高度（0 为地面）
  vx: number;             // px/s
  vy: number;             // px/s（正值向上）
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  meter: number;          // 0..100
  state: FighterState;
  stateFrame: number;
  stunTimer: number;
  crouching: boolean;
  invuln: number;
  justGuard: number;
  blockHold: number;
  counterTimer: number;
  comboTaken: number;
  comboTakenDmg: number;
  juggleHits: number;
  atk: FtAttackInst | null;
  airAttacks: number;
  prevBtn: { lp: boolean; hp: boolean; sp: boolean; th: boolean; gr: boolean; sup: boolean; up: boolean; left: boolean; right: boolean };
  bufLp: number; bufHp: number; bufSp: number; bufTh: number; bufSup: number; bufUp: number;
  thPressAge: number;
  grPressAge: number;
  hist: { n: number; t: number }[];
  lastFwdTap: number; lastBackTap: number;
  guardSnap: { gr: boolean; back: boolean; down: boolean };
  aiForceSlot: string | null;
  aiGrHold: number; aiDownHold: number; aiRelease: number; aiThinkCd: number; aiPlanStep: number; aiMoveDir: number;
  stats: { damageDealt: number; supersUsed: number; maxSupersUsed: number; justGuards: number; throws: number; counters: number; maxCombo: number; maxComboDmg: number; roundsWon: number; exUsed: number };
}

export interface FtProjectile {
  id: number;
  owner: Side;
  kind: 'orb' | 'beam' | 'wolf' | 'trap' | 'rain' | 'storm';
  x: number;
  y: number;              // 中心离地高度
  vx: number;
  vy: number;
  gravity: number;
  r: number; w: number; h: number;
  color: string;
  label: string;
  damage: number;
  hitstun: number; blockstun: number; pushback: number;
  launchVy: number; knockbackVx: number; knockdown: boolean;
  heightType: 'mid' | 'low' | 'throw';
  life: number; maxLife: number;
  pierce: number;
  hitCooldown: number;
  canClash: boolean;
  isSuper: boolean;
  isMax: boolean;
  sfx: FtSkillDef['sfx'];
  meterGain: number;
  facing: 1 | -1;
}

export interface FtFx {
  id: number;
  kind: 'hit' | 'block' | 'justGuard' | 'dust' | 'spark' | 'ring' | 'slash' | 'clash' | 'magic' | 'ko';
  x: number; y: number;
  vx: number; vy: number;
  life: number; maxLife: number;
  color: string; size: number;
  text?: string;
}

export interface FtEvent {
  type: 'hit' | 'block' | 'justGuard' | 'throw' | 'tech' | 'clash' | 'super' | 'ko' | 'roundStart' | 'matchEnd' | 'skill' | 'counter';
  side?: Side;
  text?: string;
  skillId?: string;
  damage?: number;
  heavy?: boolean;
  sfx?: FtSkillDef['sfx'] | 'block';
  max?: boolean;
}

export interface FtMatchState {
  mode: 'arcade' | 'versus' | 'practice';
  rng: number;
  tick: number;
  phase: Phase;
  phaseTimer: number;
  round: number;
  roundTimeFrames: number;
  roundsToWin: number;
  p1Wins: number;
  p2Wins: number;
  winner: Side | 'draw' | null;
  stageId: string;
  aiDifficulty: Difficulty;
  p2Human: boolean;
  p1AiAuto: boolean;
  p1: FtFighter;
  p2: FtFighter;
  projectiles: FtProjectile[];
  fx: FtFx[];
  events: FtEvent[];
  log: string[];
  banner: { text: string; sub?: string; color: string; untilTick: number } | null;
  cutin: { side: Side; charId: FighterId; skillName: string; quote: string; art: string; isMax: boolean; untilTick: number } | null;
  hitstop: number;
  shake: number;
  flash: { color: string; alpha: number; untilTick: number } | null;
  hitCounter: { side: Side; count: number; damage: number; untilTick: number } | null;
  practice: { infHp: boolean; infMeter: boolean; dummyBehavior: 'stand' | 'crouch' | 'block' | 'ai' };
  stats: { totalHits: number; totalDamage: number; matchFrames: number };
  nextId: number;
}

function rnd(s: { rng: number }): number {
  let t = (s.rng += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pushLog(s: FtMatchState, text: string) {
  s.log.push(text);
  if (s.log.length > 60) s.log.shift();
}

function bodyHeight(f: FtFighter): number {
  if (f.state === 'knockdown') return 56;
  if (f.crouching || f.state === 'crouch') return 126;
  return 184;
}

function makeFighter(side: Side, charId: FighterId, x: number, facing: 1 | -1): FtFighter {
  const def = FT_CHAR_MAP[charId];
  return {
    side, charId, clock: 0, x, y: 0, vx: 0, vy: 0, facing,
    hp: def.hp, maxHp: def.hp, meter: 0,
    state: 'intro', stateFrame: 0, stunTimer: 0, crouching: false, invuln: 0, justGuard: 0, blockHold: 0, counterTimer: 0,
    comboTaken: 0, comboTakenDmg: 0, juggleHits: 0,
    atk: null, airAttacks: 0,
    prevBtn: { lp: false, hp: false, sp: false, th: false, gr: false, sup: false, up: false, left: false, right: false },
    bufLp: 0, bufHp: 0, bufSp: 0, bufTh: 0, bufSup: 0, bufUp: 0,
    thPressAge: 999, grPressAge: 999, hist: [], lastFwdTap: -999, lastBackTap: -999,
    guardSnap: { gr: false, back: false, down: false },
    aiForceSlot: null, aiGrHold: 0, aiDownHold: 0, aiRelease: 0, aiThinkCd: 14, aiPlanStep: 0, aiMoveDir: 0,
    stats: { damageDealt: 0, supersUsed: 0, maxSupersUsed: 0, justGuards: 0, throws: 0, counters: 0, maxCombo: 0, maxComboDmg: 0, roundsWon: 0, exUsed: 0 },
  };
}

// FighterState 包含 intro 用于入场站立，这里补全类型映射
const VALID_STATES: FighterState[] = ['idle', 'walk', 'dash', 'jump', 'crouch', 'block', 'blockstun', 'hitstun', 'launched', 'knockdown', 'wakeup', 'attack', 'ko', 'win'];
void VALID_STATES;
type InternalState = FighterState;

function setFighterState(f: FtFighter, st: InternalState) {
  f.state = st as FighterState;
  f.stateFrame = 0;
  if (st !== 'attack') {
    f.atk = null;
    f.counterTimer = 0;
  }
}

function resetFighterRound(f: FtFighter, x: number, facing: 1 | -1, fullReset: boolean) {
  const def = FT_CHAR_MAP[f.charId];
  f.x = x; f.y = 0; f.vx = 0; f.vy = 0; f.facing = facing;
  f.hp = def.hp; f.maxHp = def.hp;
  f.meter = fullReset ? 0 : f.meter;
  f.state = 'idle'; f.stateFrame = 0; f.stunTimer = 0; f.crouching = false; f.invuln = 0; f.justGuard = 0; f.blockHold = 0; f.counterTimer = 0;
  f.comboTaken = 0; f.comboTakenDmg = 0; f.juggleHits = 0; f.atk = null; f.airAttacks = 0;
  f.hist = []; f.bufLp = f.bufHp = f.bufSp = f.bufTh = f.bufSup = f.bufUp = 0; f.thPressAge = 999; f.grPressAge = 999;
  f.aiForceSlot = null; f.aiGrHold = 0; f.aiDownHold = 0; f.aiRelease = 0; f.aiThinkCd = 12; f.aiPlanStep = 0; f.aiMoveDir = 0;
  f.prevBtn = { lp: false, hp: false, sp: false, th: false, gr: false, sup: false, up: false, left: false, right: false };
  f.guardSnap = { gr: false, back: false, down: false };
  if (fullReset) {
    f.stats = { damageDealt: 0, supersUsed: 0, maxSupersUsed: 0, justGuards: 0, throws: 0, counters: 0, maxCombo: 0, maxComboDmg: 0, roundsWon: 0, exUsed: 0 };
  }
}

export function createFtMatch(cfg: {
  p1: FighterId;
  p2: FighterId;
  stageId?: string;
  mode: 'arcade' | 'versus' | 'practice';
  aiDifficulty?: Difficulty;
  roundsToWin?: number;
  seed?: number;
}): FtMatchState {
  const stageId = cfg.stageId && FT_STAGES.some((st) => st.id === cfg.stageId) ? cfg.stageId : 'mansion';
  const s: FtMatchState = {
    mode: cfg.mode,
    rng: (cfg.seed ?? 20261120) >>> 0 || 123456,
    tick: 0,
    phase: 'intro',
    phaseTimer: 72,
    round: 1,
    roundTimeFrames: 3600,
    roundsToWin: cfg.roundsToWin || 2,
    p1Wins: 0, p2Wins: 0, winner: null,
    stageId,
    aiDifficulty: cfg.aiDifficulty || 'normal',
    p2Human: cfg.mode === 'versus',
    p1AiAuto: false,
    p1: makeFighter('p1', cfg.p1, 370, 1),
    p2: makeFighter('p2', cfg.p2, STAGE_W - 370, -1),
    projectiles: [], fx: [], events: [], log: [],
    banner: { text: 'ROUND 1', sub: '星夜魔导格斗祭', color: '#f0b929', untilTick: 70 },
    cutin: null, hitstop: 0, shake: 0, flash: null, hitCounter: null,
    practice: { infHp: true, infMeter: false, dummyBehavior: 'stand' },
    stats: { totalHits: 0, totalDamage: 0, matchFrames: 0 },
    nextId: 1,
  };
  s.events.push({ type: 'roundStart', text: 'ROUND 1' });
  pushLog(s, `比赛开始：${FT_CHAR_MAP[cfg.p1].name} VS ${FT_CHAR_MAP[cfg.p2].name}`);
  return s;
}

export function numpadDir(f: FtFighter, inp: InputState): number {
  const fwd = f.facing > 0 ? inp.right : inp.left;
  const back = f.facing > 0 ? inp.left : inp.right;
  if (inp.down && fwd) return 3;
  if (inp.down && back) return 1;
  if (inp.down) return 2;
  if (inp.up && fwd) return 9;
  if (inp.up && back) return 7;
  if (inp.up) return 8;
  if (fwd) return 6;
  if (back) return 4;
  return 5;
}

function has236(f: FtFighter): boolean {
  const len = f.hist.length;
  let endIdx = -1;
  for (let i = len - 1; i >= 0; i--) {
    if (f.clock - f.hist[i].t > 26) break;
    if (f.hist[i].n === 6 || f.hist[i].n === 3) { endIdx = i; break; }
  }
  if (endIdx < 0) return false;
  for (let j = endIdx - 1; j >= 0 && endIdx - j <= 20; j--) {
    if (f.clock - f.hist[j].t > 26) break;
    if (f.hist[j].n === 2 || f.hist[j].n === 3) return true;
  }
  return false;
}

function has214(f: FtFighter): boolean {
  const len = f.hist.length;
  for (let i = len - 1; i >= 0; i--) {
    if (f.clock - f.hist[i].t > 24) break;
    if (f.hist[i].n === 4 || f.hist[i].n === 1) {
      for (let j = i - 1; j >= 0 && i - j <= 18; j--) {
        if (f.clock - f.hist[j].t > 24) break;
        if (f.hist[j].n === 2 || f.hist[j].n === 3) return true;
      }
    }
  }
  return false;
}

function inputActive(i: InputState): boolean {
  return !!(i.left || i.right || i.up || i.down || i.lp || i.hp || i.sp || i.th || i.gr || i.sup);
}

function updateInputBuffers(f: FtFighter, inp: InputState) {
  f.clock = f.clock || 0;
  f.thPressAge += 1;
  f.grPressAge += 1;
  const edge = (cur: boolean, prev: boolean) => cur && !prev;
  if (edge(inp.lp, f.prevBtn.lp)) f.bufLp = 5; else if (f.bufLp > 0) f.bufLp -= 1;
  if (edge(inp.hp, f.prevBtn.hp)) f.bufHp = 5; else if (f.bufHp > 0) f.bufHp -= 1;
  if (edge(inp.sp, f.prevBtn.sp)) f.bufSp = 5; else if (f.bufSp > 0) f.bufSp -= 1;
  if (edge(inp.th, f.prevBtn.th)) { f.bufTh = 5; f.thPressAge = 0; } else if (f.bufTh > 0) f.bufTh -= 1;
  if (edge(inp.sup, f.prevBtn.sup)) f.bufSup = 6; else if (f.bufSup > 0) f.bufSup -= 1;
  if (edge(inp.up, f.prevBtn.up)) f.bufUp = 5; else if (f.bufUp > 0) f.bufUp -= 1;
  if (edge(inp.gr, f.prevBtn.gr)) { f.justGuard = 7; f.grPressAge = 0; f.blockHold = 7; }

  // 双击前/后小冲刺（dash 或后撤步）
  if (edge(inp.right, f.prevBtn.right)) {
    if (f.facing > 0 && f.clock - f.lastFwdTap <= 14) {
      if (isActionable(f) && f.y <= 0.5) { f.vx = f.facing * FT_CHAR_MAP[f.charId].dashSpeed; setFighterState(f, 'dash'); }
      f.lastFwdTap = -999;
    } else f.lastFwdTap = f.clock;
  }
  if (edge(inp.left, f.prevBtn.left)) {
    if (f.facing < 0 && f.clock - f.lastFwdTap <= 14) {
      if (isActionable(f) && f.y <= 0.5) { f.vx = f.facing * FT_CHAR_MAP[f.charId].dashSpeed; setFighterState(f, 'dash'); }
      f.lastFwdTap = -999;
    } else f.lastFwdTap = f.clock;
  }

  f.prevBtn = { lp: inp.lp, hp: inp.hp, sp: inp.sp, th: inp.th, gr: inp.gr, sup: inp.sup, up: inp.up, left: inp.left, right: inp.right };

  const n = numpadDir(f, inp);
  const last = f.hist[f.hist.length - 1];
  if (!last || last.n !== n || f.clock - last.t >= 3) {
    f.hist.push({ n, t: f.clock });
    if (f.hist.length > 36) f.hist.shift();
  }

  const back = (f.facing > 0 ? inp.left : inp.right);
  f.guardSnap = { gr: inp.gr || f.blockHold > 0, back: back && !inp.up && !inp.lp && !inp.hp && !inp.sp, down: inp.down };
}

function pushFx(s: FtMatchState, fx: Omit<FtFx, 'id'>) {
  if (s.fx.length > 280) s.fx.splice(0, 40);
  s.fx.push({ ...fx, id: s.nextId++ });
}

function burstFx(s: FtMatchState, x: number, y: number, color: string, count: number, speed = 320, kind: FtFx['kind'] = 'spark') {
  for (let i = 0; i < count; i++) {
    const a = rnd(s) * Math.PI * 2;
    const v = (0.3 + rnd(s) * 0.7) * speed;
    const life = 14 + Math.floor(rnd(s) * 16);
    pushFx(s, { kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, color, size: 3 + rnd(s) * 5 });
  }
}

function spawnProjectileFrom(s: FtMatchState, f: FtFighter, sk: FtSkillDef) {
  const spec = sk.projectile;
  if (!spec) return;
  const isMax = !!f.atk?.isMax;
  const dmgMult = sk.slot === 'super' ? (isMax ? 1.35 : 1) : 1;
  const makeOne = (ox: number) => {
    const life = spec.lifeFrames;
    const h = spec.h || spec.r * 2;
    const cy = spec.kind === 'wolf' || spec.kind === 'trap'
      ? h * 0.5
      : spec.kind === 'beam' || spec.kind === 'storm'
        ? spec.spawnY + (spec.kind === 'beam' ? 0 : 0)
        : spec.spawnY;
    let px = f.x + f.facing * ((spec.kind === 'beam' ? (spec.w || 1400) * 0.5 + 26 : (spec.offsetX || 46)) + ox);
    let py = cy;
    if (spec.kind === 'rain' || spec.trackTarget) {
      const target = f.side === 'p1' ? s.p2 : s.p1;
      px = target.x + (rnd(s) - 0.5) * 150;
      py = (spec.spawnY || 430) + rnd(s) * 110;
    }
    const isRain = spec.kind === 'rain';
    const p: FtProjectile = {
      id: s.nextId++,
      owner: f.side,
      kind: spec.kind,
      x: Math.max(30, Math.min(STAGE_W - 30, px)),
      y: py,
      vx: f.facing * spec.speed,
      vy: spec.vy || 0,
      gravity: spec.gravity || 0,
      r: spec.r,
      w: spec.w || spec.r * 2,
      h,
      color: spec.color,
      label: sk.name,
      damage: Math.round(spec.damage * dmgMult),
      hitstun: spec.hitstun,
      blockstun: spec.blockstun,
      pushback: isRain ? 8 : spec.pushback,
      launchVy: isRain ? 120 : (spec.launchVy || 0),
      knockbackVx: spec.knockbackVx || 0,
      knockdown: isRain ? false : !!spec.knockdown,
      heightType: (spec.heightType as 'mid' | 'low') || 'mid',
      life, maxLife: life,
      pierce: spec.pierce,
      hitCooldown: 0,
      canClash: !!spec.canClash,
      isSuper: sk.slot === 'super',
      isMax,
      sfx: sk.sfx,
      meterGain: sk.meterGain ?? 8,
      facing: f.facing,
    };
    s.projectiles.push(p);
    pushFx(s, { kind: 'ring', x: px, y: py, vx: 0, vy: 0, life: 14, maxLife: 14, color: spec.color, size: spec.r * 2.1 });
  };
  makeOne(0);
}

function startAttack(s: FtMatchState, f: FtFighter, slot: string): boolean {
  const def = FT_CHAR_MAP[f.charId];
  const sk = def.skills[slot];
  if (!sk) return false;
  if (sk.cost && f.meter < sk.cost) return false;

  let isMax = false;
  if (sk.slot === 'super') {
    if (f.meter >= 100) { isMax = true; f.meter = 0; f.stats.maxSupersUsed += 1; }
    else { f.meter = Math.max(0, f.meter - (sk.cost || 50)); }
    f.stats.supersUsed += 1;
    s.cutin = {
      side: f.side, charId: f.charId, skillName: isMax ? `MAX · ${sk.name}` : sk.name,
      quote: sk.superQuote || '', art: sk.cutinArt || def.cutinArt, isMax, untilTick: s.tick + 44,
    };
    s.flash = { color: isMax ? '#fde047' : def.color, alpha: 0.4, untilTick: s.tick + 24 };
    s.events.push({ type: 'super', side: f.side, text: sk.name, skillId: sk.id, sfx: 'super', max: isMax });
    pushLog(s, `${def.name} 发动超杀「${isMax ? 'MAX ' : ''}${sk.name}」！`);
  } else if (sk.cost) {
    f.meter = Math.max(0, f.meter - sk.cost);
    f.stats.exUsed += 1;
    pushLog(s, `${def.name} 释放 ${sk.name}`);
  } else if (sk.slot === 'sp1' || sk.slot === 'sp2' || sk.slot === 'sp3') {
    pushLog(s, `${def.name} 使用 ${sk.name}`);
  }

  f.atk = {
    id: sk.id, skill: sk, frame: 0, hitDone: false, hitConfirmed: false, cancelUsed: false,
    spawnsRemaining: sk.projectile ? (sk.projectile.count || 1) : 0,
    spawnTimer: 0, isMax, air: f.y > 0,
  };
  f.state = 'attack';
  f.stateFrame = 0;
  f.crouching = slot === 'c_lp' || slot === 'c_hp';
  f.counterTimer = sk.counterStance || 0;
  if (sk.invulnFrames) f.invuln = Math.max(f.invuln, sk.invulnFrames);
  if (sk.jumpSelfVy) f.vy = sk.jumpSelfVy;
  f.bufLp = f.bufHp = f.bufSp = f.bufTh = f.bufSup = 0;

  pushFx(s, { kind: 'ring', x: f.x + f.facing * 36, y: f.y + 105, vx: 0, vy: 0, life: 12, maxLife: 12, color: sk.color, size: sk.slot === 'super' ? 90 : 44 });
  if (sk.sfx !== 'super') s.events.push({ type: 'skill', side: f.side, text: sk.name, skillId: sk.id, sfx: sk.sfx, heavy: sk.damage >= 85 || slot === 'c_hp' });
  return true;
}

function startSpecialByInput(s: FtMatchState, f: FtFighter, inp: InputState): boolean {
  const back = f.facing > 0 ? inp.left : inp.right;
  const fwd = f.facing > 0 ? inp.right : inp.left;
  if (has236(f) && f.meter >= 20) {
    if (startAttack(s, f, 'ex')) return true;
  }
  if (has214(f) || back) return startAttack(s, f, 'sp3');
  if (fwd) return startAttack(s, f, 'sp2');
  return startAttack(s, f, 'sp1');
}

function isActionable(f: FtFighter): boolean {
  return f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block';
}

function canBlockState(f: FtFighter): boolean {
  return f.y <= 0.5 && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun');
}

interface HitParams {
  damage: number;
  chip?: number;
  hitstun: number; blockstun: number; pushback: number;
  launchVy?: number; knockbackVx?: number; knockdown?: boolean;
  heightType: 'mid' | 'low' | 'throw';
  color: string;
  label: string;
  skill?: FtSkillDef;
  isSuper?: boolean;
  isMax?: boolean;
  meterGain?: number;
  sfx: FtSkillDef['sfx'];
  proj?: FtProjectile;
}

function fireCounterIfReady(s: FtMatchState, def: FtFighter, att: FtFighter): boolean {
  if (def.counterTimer <= 0) return false;
  const sk = def.atk?.skill;
  const cs = sk?.counterSpawn;
  def.counterTimer = 0;
  def.meter = Math.min(100, def.meter + 16);
  def.stats.counters += 1;
  if (sk) sk; // counter skill continues into short recovery visually
  if (cs) {
    const dummySk: FtSkillDef = { ...(sk || FT_CHAR_MAP[def.charId].skills.sp1), projectile: cs, cost: 0, slot: 'sp1', cutinArt: undefined };
    spawnProjectileFrom(s, def, dummySk);
  }
  if (att.atk && !att.atk.skill.projectile) {
    att.atk.hitDone = true;
    att.atk = null;
    setFighterState(att, 'hitstun');
    att.stunTimer = 20;
  }
  s.hitstop = Math.max(s.hitstop, 10);
  s.shake = Math.max(s.shake, 10);
  s.flash = { color: '#5eead4', alpha: 0.22, untilTick: s.tick + 14 };
  pushFx(s, { kind: 'ring', x: def.x + def.facing * 40, y: def.y + 105, vx: 0, vy: 0, life: 20, maxLife: 20, color: '#5eead4', size: 140 });
  burstFx(s, def.x + def.facing * 40, def.y + 105, '#5eead4', 24, 420);
  s.banner = { text: '魔力反击！', sub: '蜂巢屏障自动防御反击', color: '#5eead4', untilTick: s.tick + 70 };
  s.events.push({ type: 'counter', side: def.side, text: `${FT_CHAR_MAP[def.charId].name} 展开防御屏障并反击！`, sfx: 'magic' });
  pushLog(s, `${FT_CHAR_MAP[def.charId].name} 用蜂巢屏障防住了攻击并发动反击！`);
  return true;
}

function resolveHit(s: FtMatchState, att: FtFighter, def: FtFighter, hp: HitParams): 'hit' | 'block' | 'justGuard' | 'counter' | 'miss' {
  if (s.phase !== 'fight') return 'miss';
  if (def.hp <= 0 || def.state === 'knockdown' || def.state === 'wakeup' || def.state === 'ko' || def.invuln > 0) return 'miss';

  // 1. 反击架势
  if (hp.heightType !== 'throw' && def.counterTimer > 0) {
    if (fireCounterIfReady(s, def, att)) return 'counter';
  }

  // 2. 防御判定（投技不可防）
  let blocked = false;
  let lowCrush = false;
  if (hp.heightType !== 'throw' && canBlockState(def)) {
    const wantsBlock = def.guardSnap.gr || def.guardSnap.back;
    if (wantsBlock) {
      const crouchBlock = def.guardSnap.down || def.crouching;
      if (hp.heightType === 'low' && !crouchBlock) {
        lowCrush = true; // 下段技破站防
      } else {
        blocked = true;
      }
    }
  }

  const pushDir = (def.x >= att.x ? 1 : -1) as 1 | -1;

  if (blocked) {
    // Just Guard 精准弹反（按下防御键 6 帧内）
    if (def.justGuard > 0) {
      def.justGuard = 0;
      def.meter = Math.min(100, def.meter + 18);
      def.stats.justGuards += 1;
      def.hp = Math.min(def.maxHp, def.hp);
      if (!hp.proj) {
        // 近战攻击方被震出大硬直
        att.atk = null;
        setFighterState(att, 'hitstun');
        att.stunTimer = 16;
        att.vx = -pushDir * 120;
      } else {
        hp.proj.pierce -= 1;
        hp.proj.life = Math.min(hp.proj.life, 1);
      }
      s.hitstop = Math.max(s.hitstop, 12);
      s.shake = Math.max(s.shake, 12);
      s.flash = { color: '#fde047', alpha: 0.28, untilTick: s.tick + 16 };
      pushFx(s, { kind: 'justGuard', x: def.x - pushDir * 28, y: def.y + 110, vx: 0, vy: 0, life: 26, maxLife: 26, color: '#fde047', size: 120 });
      burstFx(s, def.x - pushDir * 28, def.y + 110, '#fde047', 30, 520);
      pushFx(s, { kind: 'spark', x: def.x, y: def.y + 190, vx: 0, vy: 0, life: 36, maxLife: 36, color: '#fde047', size: 18, text: 'JUST GUARD!' });
      s.banner = { text: 'JUST GUARD · 见切弹反', sub: '零伤害 · 能量 +18 · 对手硬直', color: '#fde047', untilTick: s.tick + 85 };
      s.events.push({ type: 'justGuard', side: def.side, text: `${FT_CHAR_MAP[def.charId].name} 触发精准格挡！`, sfx: 'block' });
      pushLog(s, `${FT_CHAR_MAP[def.charId].name} 精准格挡（Just Guard）化解了「${hp.label}」！`);
      return 'justGuard';
    }

    const chip = hp.isSuper ? Math.round(hp.damage * 0.16) : (hp.chip ?? Math.max(1, Math.round(hp.damage * 0.09)));
    const realChip = Math.max(0, Math.min(Math.max(0, def.hp - 1), chip)); // 普通削血不致死（友好竞技）
    def.hp -= realChip;
    def.meter = Math.min(100, def.meter + (hp.isSuper ? 6 : 3));
    att.meter = Math.min(100, att.meter + (hp.skill?.meterGain ?? 8) * 0.35);
    if (att.atk && !att.atk.skill.projectile) att.atk.hitConfirmed = true;
    setFighterState(def, 'blockstun');
    def.crouching = def.guardSnap.down;
    def.stunTimer = hp.blockstun;
    def.vx = pushDir * hp.pushback * 13;
    s.hitstop = Math.max(s.hitstop, 4);
    s.shake = Math.max(s.shake, hp.isSuper ? 7 : 3);
    pushFx(s, { kind: 'block', x: def.x - pushDir * 26, y: def.y + 108, vx: pushDir * 60, vy: 40, life: 16, maxLife: 16, color: '#7dd3fc', size: 54 });
    burstFx(s, def.x - pushDir * 26, def.y + 108, '#93c5fd', 8, 220);
    s.events.push({ type: 'block', side: def.side, text: `${FT_CHAR_MAP[def.charId].name} 防住了攻击`, damage: realChip, sfx: 'block' });
    return 'block';
  }

  // 3. 真实命中（含下段破站防）
  const scale = Math.max(0.32, Math.pow(0.87, def.comboTaken));
  const raw = hp.damage;
  const dmg = Math.max(1, Math.round(raw * scale));
  def.hp = Math.max(0, def.hp - dmg);
  def.comboTaken += 1;
  def.comboTakenDmg += dmg;
  att.meter = Math.min(100, att.meter + (hp.isSuper ? 0 : (hp.meterGain ?? hp.skill?.meterGain ?? 8)));
  def.meter = Math.min(100, def.meter + 5);
  att.stats.damageDealt += dmg;
  att.stats.maxCombo = Math.max(att.stats.maxCombo, def.comboTaken);
  att.stats.maxComboDmg = Math.max(att.stats.maxComboDmg, def.comboTakenDmg);
  s.stats.totalHits += 1;
  s.stats.totalDamage += dmg;

  if (att.atk && !hp.proj) att.atk.hitConfirmed = true;
  else if (att.atk && hp.skill && !hp.skill.projectile) att.atk.hitConfirmed = true;
  // 普通飞行道具命中也可让当前同一必杀技取消（火波接超杀取消）
  if (att.atk && hp.proj && !att.atk.skill.projectile) att.atk.hitConfirmed = false;

  if (hp.heightType === 'throw') {
    att.stats.throws += 1;
    def.x = att.x + att.facing * 46; // 拉到身前甩出
  }

  const kx = hp.knockbackVx && hp.knockbackVx > 0 ? hp.knockbackVx : hp.pushback * 11;
  const wantLaunch = !!(hp.launchVy && hp.launchVy > 0) || !!hp.knockdown;
  const juggleBlocked = fAirborneJuggleCapped(def, att);

  if (wantLaunch && !juggleBlocked) {
    setFighterState(def, 'launched');
    def.crouching = false;
    def.vy = Math.max(240, hp.launchVy || 340);
    def.vx = pushDir * Math.max(140, kx * 0.85);
    def.juggleHits += 1;
  } else if (wantLaunch && juggleBlocked) {
    setFighterState(def, 'launched');
    def.vy = -260; // 受身落地保护：直接快速落地进入倒地
    def.vx = pushDir * 200;
  } else {
    setFighterState(def, 'hitstun');
    def.crouching = def.guardSnap.down;
    def.stunTimer = hp.hitstun;
    def.vx = pushDir * kx;
  }

  const heavyHit = dmg >= 90 || !!hp.knockdown || hp.isSuper || hp.heightType === 'throw';
  s.hitstop = Math.max(s.hitstop, hp.isSuper ? 16 : heavyHit ? 9 : 5);
  s.shake = Math.max(s.shake, hp.isSuper ? 20 : heavyHit ? 11 : 5);
  if (hp.isSuper) s.flash = { color: hp.color, alpha: 0.26, untilTick: s.tick + 14 };

  const fxX = def.x - pushDir * 22, fxY = def.y + Math.min(150, bodyHeight(def) * 0.62);
  pushFx(s, { kind: hp.isSuper || hp.sfx === 'magic' ? 'magic' : hp.sfx === 'slash' ? 'slash' : 'hit', x: fxX, y: fxY, vx: pushDir * 80, vy: 60, life: 20, maxLife: 20, color: hp.color, size: heavyHit ? 95 : 62 });
  burstFx(s, fxX, fxY, hp.color, heavyHit ? 26 : 14, heavyHit ? 520 : 340);
  pushFx(s, { kind: 'spark', x: def.x, y: def.y + bodyHeight(def) + 14, vx: pushDir * 30, vy: 95, life: 34, maxLife: 34, color: hp.isMax ? '#fde047' : '#ffffff', size: 19, text: `-${dmg}${lowCrush ? ' 下段!' : ''}` });

  if (lowCrush) {
    s.banner = { text: '下段命中！', sub: '对手站立防御被低段攻击突破（提示：↓+I 蹲防）', color: '#fb923c', untilTick: s.tick + 60 };
  }
  s.hitCounter = { side: att.side, count: def.comboTaken, damage: def.comboTakenDmg, untilTick: s.tick + 72 };
  s.events.push({ type: hp.heightType === 'throw' ? 'throw' : 'hit', side: att.side, text: `${FT_CHAR_MAP[att.charId].name} 的「${hp.label}」命中造成 ${dmg} 伤害`, skillId: hp.skill?.id, damage: dmg, heavy: heavyHit, sfx: hp.heightType === 'throw' ? 'throw' : hp.sfx });

  if (def.hp <= 0) {
    endRoundByKO(s, att.side, def, pushDir);
  }
  return 'hit';
}

function fAirborneJuggleCapped(def: FtFighter, att: FtFighter): boolean {
  return def.y > 4 && def.juggleHits >= 4;
}

function endRoundByKO(s: FtMatchState, winSide: Side, loser: FtFighter, pushDir: number) {
  loser.hp = 0;
  loser.atk = null;
  setFighterState(loser, 'launched');
  loser.vy = 520;
  loser.vx = pushDir * 380;
  if (winSide === 'p1') s.p1Wins += 1; else s.p2Wins += 1;
  const winner = winSide === 'p1' ? s.p1 : s.p2;
  winner.stats.roundsWon += 1;
  s.phase = 'roundEnd';
  s.phaseTimer = 112;
  s.cutin = null;
  s.projectiles = s.projectiles.filter((p) => p.owner === winSide && p.kind !== 'beam'); // 清掉残余非超杀弹幕防止 KO 后补刀异常
  s.projectiles = [];
  s.banner = { text: 'K.O.', sub: `${FT_CHAR_MAP[winner.charId].name} 拿下第 ${s.round} 回合！`, color: '#f43f5e', untilTick: s.tick + 105 };
  s.flash = { color: '#ffffff', alpha: 0.55, untilTick: s.tick + 18 };
  s.shake = 24;
  burstFx(s, loser.x, loser.y + 100, '#fde047', 44, 640);
  pushFx(s, { kind: 'ko', x: loser.x, y: loser.y + 120, vx: 0, vy: 0, life: 50, maxLife: 50, color: '#f43f5e', size: 200 });
  s.events.push({ type: 'ko', side: winSide, text: `K.O.！${FT_CHAR_MAP[winner.charId].name} 赢得回合！` });
  pushLog(s, `第 ${s.round} 回合 KO！${FT_CHAR_MAP[winner.charId].name} 胜（大比分 ${s.p1Wins}:${s.p2Wins}）`);
}

function checkMeleeBox(f: FtFighter, def: FtFighter, sk: FtSkillDef): boolean {
  const r = sk.range;
  const xMin = f.facing > 0 ? f.x + 8 : f.x - r;
  const xMax = f.facing > 0 ? f.x + r : f.x - 8;
  const yMin = f.y + (sk.boxYOffset ?? 65);
  const yMax = yMin + (sk.boxH ?? 95);
  const dH = bodyHeight(def);
  const dxMin = def.x - 24, dxMax = def.x + 24;
  const dyMin = def.y, dyMax = def.y + dH;
  return xMax >= dxMin && xMin <= dxMax && yMax >= dyMin && yMin <= dyMax;
}

function moveRangeCheck(frame: number, sk: FtSkillDef): boolean {
  if (!sk.moveRange) return true;
  return frame >= sk.moveRange[0] && frame <= sk.moveRange[1];
}

function updateFighter(s: FtMatchState, f: FtFighter, opp: FtFighter, inp: InputState, dt: number) {
  const def = FT_CHAR_MAP[f.charId];
  f.stateFrame += 1;
  if (f.invuln > 0) f.invuln -= 1;
  if (f.justGuard > 0) f.justGuard -= 1;
  if (f.blockHold > 0) f.blockHold -= 1;
  if (f.counterTimer > 0) f.counterTimer -= 1;

  if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'jump' || f.state === 'block') {
    f.comboTaken = 0; f.comboTakenDmg = 0; f.juggleHits = 0;
  }

  if (s.mode === 'practice') {
    if (s.practice.infHp && f.hp < f.maxHp && f.state !== 'hitstun' && f.state !== 'launched') f.hp = Math.min(f.maxHp, f.hp + 10);
    if (s.practice.infMeter) f.meter = 100;
  }

  // AI 专用指令槽（同样走 startAttack 与取消合法性校验，不作弊）
  if (f.aiForceSlot) {
    const slot = f.aiForceSlot;
    if (isActionable(f) && f.y <= 0.5) {
      f.aiForceSlot = null;
      startAttack(s, f, slot);
      if (f.state === 'attack') return;
    } else if (f.state === 'attack' && f.atk && !f.atk.cancelUsed && f.atk.hitConfirmed && f.atk.skill.canCancelIntoSpecial && (slot.startsWith('sp') || slot === 'ex' || slot === 'super')) {
      f.aiForceSlot = null;
      f.atk.cancelUsed = true;
      startAttack(s, f, slot);
      return;
    } else if (f.state === 'attack' && f.atk && f.atk.id === slot) {
      f.aiForceSlot = null;
    }
  }

  switch (f.state as string) {
    case 'hitstun':
    case 'blockstun':
    case 'wakeup': {
      f.stunTimer -= 1;
      f.vx *= Math.pow(0.86, dt * 60);
      if (f.stunTimer <= 0) setFighterState(f, f.y > 0.5 ? 'launched' : 'idle');
      break;
    }
    case 'knockdown': {
      f.stunTimer -= 1;
      f.vx *= Math.pow(0.8, dt * 60);
      if (f.stunTimer <= 0) {
        setFighterState(f, 'wakeup');
        f.stunTimer = 10;
        f.invuln = 10;
      }
      break;
    }
    case 'launched': {
      f.vy -= def.gravity * dt;
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0;
        setFighterState(f, 'knockdown');
        f.stunTimer = 30;
        f.invuln = 34;
        pushFx(s, { kind: 'dust', x: f.x, y: 6, vx: 0, vy: 0, life: 18, maxLife: 18, color: '#cbd5e1', size: 38 });
      }
      break;
    }
    case 'dash': {
      f.x += f.vx * dt;
      if (f.stateFrame >= 11) {
        f.vx *= 0.4;
        setFighterState(f, 'idle');
      }
      break;
    }
    case 'jump': {
      f.vy -= def.gravity * dt;
      f.y += f.vy * dt;
      if ((f.bufLp > 0 || f.bufHp > 0) && f.airAttacks < 1 && f.vy < def.jumpVy * 0.85) {
        f.airAttacks += 1;
        f.bufLp = f.bufHp = 0;
        startAttack(s, f, 'air');
        return;
      }
      if (f.y <= 0) {
        f.y = 0; f.vy = 0; f.vx *= 0.5; f.airAttacks = 0;
        setFighterState(f, 'idle');
        pushFx(s, { kind: 'dust', x: f.x, y: 4, vx: 0, vy: 0, life: 12, maxLife: 12, color: '#cbd5e1', size: 24 });
      }
      break;
    }
    case 'attack': {
      const sk = f.atk?.skill;
      if (!sk) { setFighterState(f, 'idle'); break; }
      // 突进
      if (sk.moveForward && moveRangeCheck(f.atk!.frame, sk)) {
        f.vx = f.facing * sk.moveForward;
      } else {
        f.vx *= Math.pow(0.84, dt * 60);
      }
      f.x += f.vx * dt;
      // 升龙/空中技垂直物理
      if (f.y > 0 || f.vy !== 0) {
        const gravScale = f.atk && f.atk.frame >= sk.startup && f.atk.frame < sk.startup + sk.active && sk.jumpSelfVy ? 0.55 : 1;
        f.vy -= def.gravity * gravScale * dt;
        f.y += f.vy * dt;
        if (f.y <= 0) {
          f.y = 0; f.vy = 0;
          // 空中技/升龙落地快速取消恢复
          if (f.atk && (f.atk.air || sk.jumpSelfVy) && f.atk.frame >= sk.startup + sk.active) {
            setFighterState(f, 'idle');
            break;
          }
        }
      }

      // 取消（命中或被防住）
      if (f.atk && !f.atk.cancelUsed && f.atk.hitConfirmed && f.atk.skill.canCancelIntoSpecial && f.atk.frame >= sk.startup) {
        if (f.bufSup > 0 && f.meter >= 50) {
          f.atk.cancelUsed = true;
          startAttack(s, f, 'super');
          break;
        }
        if (f.bufSp > 0) {
          f.atk.cancelUsed = true;
          if (startSpecialByInput(s, f, inp)) break;
          f.atk.cancelUsed = false;
        }
      }
      // 轻击目押链（轻击命中后可在判定后接下一轻击或重击）
      if (f.atk && !f.atk.cancelUsed && f.atk.skill.slot === 'lp' && f.atk.hitConfirmed && f.atk.frame >= sk.startup + sk.active && (f.bufLp > 0 || f.bufHp > 0)) {
        f.atk.cancelUsed = true;
        if (f.bufHp > 0) { startAttack(s, f, 'hp'); break; }
        startAttack(s, f, 'lp');
        break;
      }

      // 推进攻击帧与投射物生成
      if (f.atk) {
        const atk = f.atk;
        atk.frame += 1;
        if (sk.projectile && atk.spawnsRemaining > 0 && atk.frame >= sk.startup) {
          if (atk.spawnTimer <= 0) {
            spawnProjectileFrom(s, f, sk);
            atk.spawnsRemaining -= 1;
            atk.spawnTimer = sk.projectile.intervalFrames || 8;
          } else {
            atk.spawnTimer -= 1;
          }
        }
        const totalFrames = sk.counterStance ? Math.max(sk.startup + sk.active + sk.recovery, sk.counterStance + 10) : (sk.startup + sk.active + sk.recovery);
        if (atk.frame >= totalFrames) setFighterState(f, f.y > 0.5 ? 'jump' : 'idle');
      }
      break;
    }
    default: {
      // 地面可行动态（idle / walk / crouch / block）
      f.y = 0; f.vy = 0;
      // 1. 超杀 / 投技 / 必杀
      if (f.bufSup > 0 && f.meter >= 50) {
        if (startAttack(s, f, 'super')) break;
      }
      if (f.bufTh > 0) {
        if (startAttack(s, f, 'throw')) break;
      }
      if (f.bufSp > 0) {
        if (startSpecialByInput(s, f, inp)) break;
      }
      // 2. 普通攻击
      if (f.bufLp > 0 || f.bufHp > 0) {
        if (inp.down) {
          if (f.bufHp > 0) { startAttack(s, f, 'c_hp'); break; }
          if (f.bufLp > 0) { startAttack(s, f, 'c_lp'); break; }
        } else {
          if (f.bufHp > 0) { startAttack(s, f, 'hp'); break; }
          if (f.bufLp > 0) { startAttack(s, f, 'lp'); break; }
        }
      }
      // 3. 格挡 / 下蹲 / 移动
      if (f.guardSnap.gr || f.guardSnap.back) {
        f.crouching = inp.down;
        if (f.state !== 'block') setFighterState(f, 'block');
        f.stateFrame += 1;
        break;
      }
      if (inp.down) {
        f.crouching = true;
        if (f.state !== 'crouch') setFighterState(f, 'crouch');
        break;
      }
      f.crouching = false;
      if (f.bufUp > 0) {
        f.bufUp = 0;
        f.vy = def.jumpVy;
        const fwd = f.facing > 0 ? inp.right : inp.left;
        const back = f.facing > 0 ? inp.left : inp.right;
        f.vx = fwd ? f.facing * def.speed * 1.2 : back ? -f.facing * def.speed * 1.2 : 0;
        setFighterState(f, 'jump');
        pushFx(s, { kind: 'dust', x: f.x, y: 4, vx: 0, vy: 0, life: 14, maxLife: 14, color: '#e2e8f0', size: 28 });
        break;
      }
      const fwd = f.facing > 0 ? inp.right : inp.left;
      const back = f.facing > 0 ? inp.left : inp.right;
      if (fwd || back) {
        const vx = fwd ? f.facing * def.speed : -f.facing * def.speed * 0.85;
        f.x += vx * dt;
        f.vx = vx;
        if (f.state !== 'walk') setFighterState(f, 'walk');
      } else {
        f.vx = 0;
        if (f.state !== 'idle') setFighterState(f, 'idle');
      }
      break;
    }
  }
}

function resolvePushboxes(s: FtMatchState) {
  for (const f of [s.p1, s.p2]) {
    f.x = Math.max(WALL_MIN, Math.min(WALL_MAX, f.x));
  }
  const a = s.p1, b = s.p2;
  if (a.y > 105 || b.y > 105) return;
  if (a.state === 'knockdown' || b.state === 'knockdown') return;
  const dx = b.x - a.x;
  const minD = 54;
  if (Math.abs(dx) < minD) {
    const push = (minD - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
    a.x = Math.max(WALL_MIN, Math.min(WALL_MAX, a.x));
    b.x = Math.max(WALL_MIN, Math.min(WALL_MAX, b.x));
  }
}

function updateProjectiles(s: FtMatchState, dt: number) {
  for (let i = s.projectiles.length - 1; i >= 0; i--) {
    const p = s.projectiles[i];
    p.life -= 1;
    if (p.hitCooldown > 0) p.hitCooldown -= 1;
    p.vy -= p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // 狼/陷阱贴地，波保持高度，雨可落地消失
    if (p.kind === 'wolf' || p.kind === 'trap') p.y = p.h * 0.5;
    if (p.life <= 0 || (p.kind === 'rain' && p.y < 6) || p.x < -80 || p.x > STAGE_W + 80) {
      s.projectiles.splice(i, 1);
    }
  }

  // 飞行道具对波抵消
  for (let i = 0; i < s.projectiles.length; i++) {
    const a = s.projectiles[i];
    if (!a.canClash || a.life <= 0) continue;
    for (let j = i + 1; j < s.projectiles.length; j++) {
      const b = s.projectiles[j];
      if (!b.canClash || b.life <= 0 || a.owner === b.owner) continue;
      if (Math.abs(a.x - b.x) < (a.w + b.w) * 0.45 && Math.abs(a.y - b.y) < (a.h + b.h) * 0.5) {
        a.pierce -= 1; b.pierce -= 1;
        a.life = a.pierce <= 0 ? 0 : a.life;
        b.life = b.pierce <= 0 ? 0 : b.life;
        burstFx(s, (a.x + b.x) / 2, (a.y + b.y) / 2, '#fde047', 20, 420, 'clash');
        pushFx(s, { kind: 'ring', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: 0, vy: 0, life: 18, maxLife: 18, color: '#fde047', size: 90 });
        s.events.push({ type: 'clash', text: '飞行道具对波抵消！', sfx: 'heavy' });
        s.shake = Math.max(s.shake, 6);
        s.projectiles = s.projectiles.filter((q) => q.life > 0);
        break;
      }
    }
  }

  // 投射物打中对手
  for (const p of [...s.projectiles]) {
    if (p.life <= 0 || p.hitCooldown > 0 || p.pierce <= 0) continue;
    if (s.phase !== 'fight') break;
    const target = p.owner === 'p1' ? s.p2 : s.p1;
    const owner = p.owner === 'p1' ? s.p1 : s.p2;
    if (target.hp <= 0 || target.invuln > 0 || target.state === 'knockdown' || target.state === 'wakeup') continue;
    if (p.kind === 'trap' && target.y > 95) continue; // 陷阱可以跳过
    const pxMin = p.x - p.w * 0.5, pxMax = p.x + p.w * 0.5;
    const pyMin = p.y - p.h * 0.5, pyMax = p.y + p.h * 0.5;
    const txMin = target.x - 23, txMax = target.x + 23;
    const tyMin = target.y, tyMax = target.y + bodyHeight(target);
    if (pxMax >= txMin && pxMin <= txMax && pyMax >= tyMin && pyMin <= tyMax) {
      const multiNonFinal = (p.kind === 'storm' && p.pierce > 1);
      const res = resolveHit(s, owner, target, {
        damage: p.damage, hitstun: p.hitstun, blockstun: p.blockstun, pushback: multiNonFinal ? 5 : p.pushback,
        launchVy: multiNonFinal ? 0 : p.launchVy, knockbackVx: multiNonFinal ? 40 : p.knockbackVx,
        knockdown: multiNonFinal ? false : p.knockdown,
        heightType: p.heightType, color: p.color, label: p.label,
        isSuper: p.isSuper, isMax: p.isMax, meterGain: p.meterGain, sfx: p.sfx, proj: p,
      });
      if (res !== 'miss') {
        p.pierce -= 1;
        p.hitCooldown = p.kind === 'storm' ? 13 : 999;
        if (p.pierce <= 0) p.life = 0;
      }
    }
  }
  s.projectiles = s.projectiles.filter((p) => p.life > 0 && p.pierce > 0);
}

export function stepFt(s: FtMatchState, rawIn1: InputState, rawIn2: InputState): void {
  s.tick += 1;
  s.shake *= 0.86;
  if (s.shake < 0.2) s.shake = 0;

  // 特效粒子始终流动（超杀定格与顿帧中背景仍灵动）
  for (let i = s.fx.length - 1; i >= 0; i--) {
    const fx = s.fx[i];
    fx.life -= 1;
    fx.x += fx.vx / 60;
    fx.y += fx.vy / 60;
    fx.vy -= (fx.kind === 'spark' ? 5 : 1.5);
    if (fx.life <= 0) s.fx.splice(i, 1);
  }

  if (s.banner && s.tick >= s.banner.untilTick) s.banner = null;
  if (s.flash && s.tick >= s.flash.untilTick) s.flash = null;
  if (s.hitCounter && s.tick >= s.hitCounter.untilTick) s.hitCounter = null;

  // 超杀 Cut-in 全屏定格（所有角色与计时器冻结）
  if (s.cutin) {
    if (s.tick >= s.cutin.untilTick) s.cutin = null;
    return;
  }

  const dt = 1 / 60;

  if (s.phase === 'intro') {
    s.phaseTimer -= 1;
    s.p1.stateFrame += 1; s.p2.stateFrame += 1;
    if (s.phaseTimer <= 0 || (s.phaseTimer <= 50 && (rawIn1.lp || rawIn1.hp || rawIn2.lp || rawIn2.hp))) {
      s.phase = 'fight';
      setFighterState(s.p1, 'idle');
      setFighterState(s.p2, 'idle');
      s.banner = { text: 'FIGHT!', sub: '星夜对决开始', color: '#fde047', untilTick: s.tick + 44 };
      s.events.push({ type: 'roundStart', text: 'FIGHT!' });
    }
    return;
  }

  if (s.phase === 'roundEnd') {
    s.phaseTimer -= 1;
    // KO 慢动作下坠
    const slowDt = dt * 0.38;
    for (const f of [s.p1, s.p2]) {
      f.vy -= FT_CHAR_MAP[f.charId].gravity * slowDt;
      f.y += f.vy * slowDt;
      f.x += f.vx * slowDt;
      f.vx *= 0.96;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0; f.vx = 0;
        if (f.hp <= 0 && f.state !== 'knockdown' && f.state !== 'ko') setFighterState(f, 'knockdown');
      }
    }
    s.projectiles = [];
    if (s.phaseTimer <= 0) {
      const decided = s.p1Wins >= s.roundsToWin || s.p2Wins >= s.roundsToWin || (s.p1Wins !== s.p2Wins && s.round >= 5);
      if (decided) {
        s.phase = 'matchEnd';
        s.winner = s.p1Wins > s.p2Wins ? 'p1' : s.p2Wins > s.p1Wins ? 'p2' : 'draw';
        if (s.winner === 'p1') { if (s.p1.hp > 0 || true) { setFighterState(s.p1, 'win'); } if (s.p2.hp <= 0) setFighterState(s.p2, 'knockdown'); else setFighterState(s.p2, 'idle'); }
        else if (s.winner === 'p2') { setFighterState(s.p2, 'win'); if (s.p1.hp <= 0) setFighterState(s.p1, 'knockdown'); else setFighterState(s.p1, 'idle'); }
        s.banner = { text: 'WINNER', sub: s.winner === 'draw' ? '平局' : `${FT_CHAR_MAP[(s.winner === 'p1' ? s.p1 : s.p2).charId].name} 获得胜利！`, color: '#fde047', untilTick: s.tick + 99999 };
        s.events.push({ type: 'matchEnd', side: s.winner === 'draw' ? undefined : s.winner, text: `比赛结束：${s.winner === 'draw' ? '平局' : FT_CHAR_MAP[(s.winner === 'p1' ? s.p1 : s.p2).charId].name + ' 获胜'}` });
        pushLog(s, `整场比赛结束，胜者：${s.winner === 'draw' ? '平局' : FT_CHAR_MAP[(s.winner === 'p1' ? s.p1 : s.p2).charId].name}`);
      } else {
        s.round += 1;
        resetFighterRound(s.p1, 370, 1, false);
        resetFighterRound(s.p2, STAGE_W - 370, -1, false);
        s.projectiles = [];
        s.roundTimeFrames = 3600;
        s.phase = 'intro';
        s.phaseTimer = 72;
        s.banner = { text: `ROUND ${s.round}`, sub: '星夜魔导格斗祭', color: '#f0b929', untilTick: s.tick + 70 };
        s.events.push({ type: 'roundStart', text: `ROUND ${s.round}` });
      }
    }
    return;
  }

  if (s.phase === 'matchEnd') {
    return;
  }

  // phase === 'fight'
  if (s.hitstop > 0) {
    s.hitstop -= 1;
    return;
  }

  s.stats.matchFrames += 1;
  s.roundTimeFrames -= 1;

  // 组装输入（AI 或人类）
  const aiSideFor = (side: Side): boolean => side === 'p1' ? s.p1AiAuto : !s.p2Human;
  const in1 = aiSideFor('p1') ? computeAiInput(s, 'p1', 'hard') : rawIn1;
  let in2: InputState;
  if (aiSideFor('p2') && !inputActive(rawIn2)) {
    in2 = (s.mode === 'practice' && s.practice.dummyBehavior !== 'ai') ? dummyInput(s) : computeAiInput(s, 'p2', s.aiDifficulty);
  } else {
    in2 = rawIn2;
  }

  // 朝向更新（非攻击/硬直/空中时自动面向对手）
  for (const [f, o] of [[s.p1, s.p2], [s.p2, s.p1]] as const) {
    if (f.y <= 0.5 && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block' || f.state === 'blockstun')) {
      f.facing = o.x >= f.x ? 1 : -1;
    }
  }

  s.p1.clock = s.tick; s.p2.clock = s.tick;
  updateInputBuffers(s.p1, in1);
  updateInputBuffers(s.p2, in2);

  updateFighter(s, s.p1, s.p2, in1, dt);
  updateFighter(s, s.p2, s.p1, in2, dt);

  // 其他状态的位置积分（hitstun/blockstun/idle 等 vx 位移）
  for (const f of [s.p1, s.p2]) {
    if (f.state === 'hitstun' || f.state === 'blockstun' || f.state === 'wakeup' || f.state === 'knockdown') {
      f.x += f.vx * dt;
    } else if (f.state === 'jump') {
      f.x += f.vx * dt;
    }
  }

  resolvePushboxes(s);

  // 近战与投技对称命中判定（双方先记录结果再结算，保证相杀可能）
  const doStrike = (f: FtFighter, o: FtFighter) => {
    if (!f.atk || s.phase !== 'fight') return;
    const sk = f.atk.skill;
    if (f.atk.hitDone || sk.projectile || sk.counterStance) return;
    if (f.atk.frame < sk.startup || f.atk.frame >= sk.startup + sk.active) return;
    if (sk.slot === 'throw') {
      if (Math.abs(f.x - o.x) <= sk.range + 20 && Math.abs(f.y - o.y) < 60) {
        f.atk.hitDone = true;
        if (o.invuln > 0 || o.state === 'knockdown' || o.state === 'wakeup' || o.state === 'launched' || o.hp <= 0) return;
        // 拆投判定：防守方 10 帧内按过投技
        if (o.thPressAge <= 10) {
          const dir = (o.x >= f.x ? 1 : -1) as 1 | -1;
          f.x -= dir * 42; o.x += dir * 42;
          f.vx = -dir * 300; o.vx = dir * 300;
          setFighterState(f, 'blockstun'); setFighterState(o, 'blockstun');
          f.stunTimer = 12; o.stunTimer = 12; f.invuln = 16; o.invuln = 16;
          f.atk = null; o.atk = null;
          s.hitstop = Math.max(s.hitstop, 9);
          s.shake = Math.max(s.shake, 8);
          pushFx(s, { kind: 'ring', x: (f.x + o.x) / 2, y: 110, vx: 0, vy: 0, life: 24, maxLife: 24, color: '#fde047', size: 110 });
          s.banner = { text: '投技拆解 · THROW TECH!', sub: '拆投成功双方弹开', color: '#67e8f9', untilTick: s.tick + 75 };
          s.events.push({ type: 'tech', side: o.side, text: '投技拆解成功！', sfx: 'block' });
          pushLog(s, `双方同时输入投技，触发「拆投」！`);
          return;
        }
        resolveHit(s, f, o, {
          damage: sk.damage, hitstun: sk.hitstun, blockstun: 0, pushback: sk.pushback,
          launchVy: 430, knockbackVx: 420, knockdown: true, heightType: 'throw',
          color: sk.color, label: sk.name, skill: sk, sfx: 'throw',
        });
      }
      return;
    }
    if (checkMeleeBox(f, o, sk)) {
      const res = resolveHit(s, f, o, {
        damage: sk.damage, chip: sk.chip, hitstun: sk.hitstun, blockstun: sk.blockstun, pushback: sk.pushback,
        launchVy: sk.launchVy, knockbackVx: sk.knockbackVx, knockdown: sk.knockdown,
        heightType: sk.heightType || 'mid', color: sk.color, label: sk.name, skill: sk, sfx: sk.sfx,
      });
      if (res !== 'miss') f.atk && (f.atk.hitDone = true);
    }
  };

  doStrike(s.p1, s.p2);
  doStrike(s.p2, s.p1);

  if (s.phase === 'fight') updateProjectiles(s, dt);

  // 超时判定
  if (s.phase === 'fight' && s.roundTimeFrames <= 0) {
    const r1 = s.p1.hp / s.p1.maxHp, r2 = s.p2.hp / s.p2.maxHp;
    s.phase = 'roundEnd';
    s.phaseTimer = 90;
    s.cutin = null;
    s.projectiles = [];
    if (Math.abs(r1 - r2) < 0.001) {
      s.banner = { text: 'TIME UP · DRAW', sub: '双方体力相当，本局平局', color: '#cbd5e1', untilTick: s.tick + 90 };
    } else {
      const winSide: Side = r1 > r2 ? 'p1' : 'p2';
      if (winSide === 'p1') { s.p1Wins += 1; s.p1.stats.roundsWon += 1; } else { s.p2Wins += 1; s.p2.stats.roundsWon += 1; }
      const wf = winSide === 'p1' ? s.p1 : s.p2;
      setFighterState(wf, 'win');
      s.banner = { text: 'TIME UP', sub: `${FT_CHAR_MAP[wf.charId].name} 以剩余体力优势获胜`, color: '#f0b929', untilTick: s.tick + 90 };
      s.events.push({ type: 'ko', side: winSide, text: '时间到！按剩余血量判定胜负' });
    }
  }
}

function dummyInput(s: FtMatchState): InputState {
  const inp = emptyInput();
  const d = s.practice.dummyBehavior;
  if (d === 'crouch') inp.down = true;
  else if (d === 'block') { inp.gr = true; if (Math.floor(s.tick / 90) % 2 === 1) inp.down = true; }
  return inp;
}

function computeAiInput(s: FtMatchState, side: Side, diff: Difficulty): InputState {
  const f = side === 'p1' ? s.p1 : s.p2;
  const o = side === 'p1' ? s.p2 : s.p1;
  const inp = emptyInput();
  if (s.phase !== 'fight') return inp;

  const setFwd = (on: boolean) => { if (on) { if (f.facing > 0) inp.right = true; else inp.left = true; } };
  const setBack = (on: boolean) => { if (on) { if (f.facing > 0) inp.left = true; else inp.right = true; } };

  // 超杀演出期间防守
  if (s.cutin && s.cutin.side !== f.side) {
    inp.gr = true; inp.down = true;
    return inp;
  }

  if (f.aiGrHold > 0) {
    f.aiGrHold -= 1;
    inp.gr = true;
    if (f.aiDownHold > 0) { inp.down = true; f.aiDownHold -= 1; }
    return inp;
  }

  if (f.aiRelease > 0) {
    f.aiRelease -= 1;
    return inp;
  }

  if (f.aiMoveDir !== 0) {
    if (f.aiMoveDir > 0) setFwd(true); else setBack(true);
  }

  f.aiThinkCd -= 1;
  if (f.aiThinkCd > 0) return inp;

  const pCfg = diff === 'easy' ? { think: [20, 32], block: 0.22, sup: 0.25, combo: 0.3 } : diff === 'normal' ? { think: [13, 22], block: 0.46, sup: 0.55, combo: 0.6 } : { think: [8, 14], block: 0.74, sup: 0.85, combo: 0.86 };
  f.aiThinkCd = pCfg.think[0] + Math.floor(rnd(s) * (pCfg.think[1] - pCfg.think[0]));
  f.aiMoveDir = 0;

  const dist = Math.abs(f.x - o.x);
  const oppAtk = o.state === 'attack' && o.atk && o.atk.frame < o.atk.skill.startup + o.atk.skill.active;
  const projThreat = s.projectiles.some((p) => p.owner !== f.side && p.kind !== 'trap' && Math.abs(p.x - f.x) < 270 && ((p.vx > 0 && p.x < f.x) || (p.vx < 0 && p.x > f.x) || Math.abs(p.vx) < 1));
  const trapNear = s.projectiles.some((p) => p.owner !== f.side && p.kind === 'trap' && Math.abs(p.x - f.x) < 110);

  // 防御与精准格挡判断
  if ((oppAtk && dist < 215) || projThreat || trapNear) {
    // 大师 AI 在对手攻击即将发生时尝试 Just Guard
    if (oppAtk && o.atk && o.atk.frame >= o.atk.skill.startup - 2 && diff !== 'easy' && rnd(s) < (diff === 'hard' ? 0.3 : 0.12)) {
      inp.gr = true;
      f.aiRelease = 4;
      f.aiGrHold = 14;
      return inp;
    }
    if (rnd(s) < pCfg.block) {
      f.aiGrHold = 14 + Math.floor(rnd(s) * 12);
      f.aiDownHold = o.crouching || (diff !== 'easy' && rnd(s) < 0.35) ? f.aiGrHold : 0;
      inp.gr = true;
      if (f.aiDownHold > 0) inp.down = true;
      return inp;
    }
    // 硬核难度被压制时概率无敌升龙反打
    if (diff === 'hard' && f.state === 'idle' && dist < 150 && rnd(s) < 0.2) {
      f.aiForceSlot = 'sp3';
      return inp;
    }
  }

  // 对手收招硬直/浮空被连时果断超杀
  const oppPunishable = (o.state === 'attack' && o.atk && o.atk.frame > o.atk.skill.startup + o.atk.skill.active) || o.state === 'hitstun' || o.state === 'launched';
  if (f.meter >= 50 && (oppPunishable || (dist < 460 && rnd(s) < pCfg.sup * 0.22))) {
    f.aiForceSlot = 'super';
    f.aiThinkCd = 34;
    return inp;
  }

  if (f.meter >= 20 && dist > 330 && diff !== 'easy' && rnd(s) < 0.16) {
    f.aiForceSlot = 'ex';
    f.aiThinkCd = 26;
    return inp;
  }

  // 距离立回策略
  if (trapNear) {
    // 跳过有珠的陷阱
    setFwd(true);
    inp.up = true;
    f.aiRelease = 3;
    return inp;
  }

  if (dist > 430) {
    const r = rnd(s);
    if (r < 0.42) {
      f.aiForceSlot = 'sp1';
    } else if (r < 0.6) {
      setFwd(true); inp.up = true;
      f.aiRelease = 3;
    } else {
      f.aiMoveDir = 1;
      f.aiThinkCd = 15;
    }
    return inp;
  }

  if (dist > 165) {
    const r = rnd(s);
    if (r < 0.32 * pCfg.combo + 0.1) {
      f.aiMoveDir = 1;
      f.aiThinkCd = 12;
    } else if (r < 0.55) {
      f.aiForceSlot = rnd(s) < 0.6 ? 'sp2' : 'sp1';
    } else if (r < 0.7) {
      setFwd(true); inp.up = true;
      f.aiRelease = 3;
    } else if (r < 0.82) {
      setBack(true);
      f.aiMoveDir = -1;
      f.aiThinkCd = 10;
    } else {
      f.aiForceSlot = 'hp';
    }
    return inp;
  }

  // 近身连段循环：轻→轻/蹲轻→重→必杀取消
  if (rnd(s) < pCfg.combo) {
    const step = f.aiPlanStep % 4;
    if (step === 0) { f.aiForceSlot = rnd(s) < 0.4 ? 'c_lp' : 'lp'; f.aiPlanStep = 1; f.aiThinkCd = 7; }
    else if (step === 1) { f.aiForceSlot = 'lp'; f.aiPlanStep = 2; f.aiThinkCd = 7; }
    else if (step === 2) { f.aiForceSlot = 'hp'; f.aiPlanStep = 3; f.aiThinkCd = 9; }
    else { f.aiForceSlot = rnd(s) < 0.55 ? 'sp2' : 'sp3'; f.aiPlanStep = 0; f.aiThinkCd = 24; }
    return inp;
  }
  if (rnd(s) < 0.14) {
    f.aiForceSlot = 'throw';
    f.aiThinkCd = 22;
    return inp;
  }
  f.aiMoveDir = -1;
  f.aiThinkCd = 10;
  return inp;
}

// 无障碍仿真辅助：连续跑 N 帧并返回期间收集的事件
export function advanceFt(s: FtMatchState, frames: number, in1: InputState = emptyInput(), in2: InputState = emptyInput()): FtEvent[] {
  const out: FtEvent[] = [];
  for (let i = 0; i < frames; i++) {
    stepFt(s, in1, in2);
    if (s.events.length) out.push(...s.events.splice(0));
    if (s.phase === 'matchEnd') {
      // 继续把剩余帧跑完以验证不崩，但不提前退出也无妨
    }
  }
  return out;
}

export function simulateAiMatch(p1: FighterId, p2: FighterId, diff: Difficulty = 'normal', maxFrames = 60 * 60 * 4, seed = 12345) {
  const s = createFtMatch({ p1, p2, mode: 'arcade', aiDifficulty: diff, seed });
  s.p1AiAuto = true;
  let frames = 0;
  while (s.phase !== 'matchEnd' && frames < maxFrames) {
    stepFt(s, emptyInput(), emptyInput());
    frames += 1;
  }
  return { finished: s.phase === 'matchEnd', winner: s.winner, frames, rounds: s.round, p1Wins: s.p1Wins, p2Wins: s.p2Wins, stats: { p1: s.p1.stats, p2: s.p2.stats }, maxComboP1: Math.max(s.p1.stats.maxCombo, s.p1.stats.maxComboDmg * 0) };
}

export { FT_CHAR_MAP };
export type { FighterId, FtSkillDef };
