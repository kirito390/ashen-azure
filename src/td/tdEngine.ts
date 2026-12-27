import {
  OPERATORS, ENEMIES, TD_COLS, TD_ROWS, TD_CELL, getRangeOffsets,
} from './tdData';
import type { Dir, DamageType } from './tdData';
import { TD_LEVELS, ENDLESS_LEVEL, buildEndlessWaves } from './tdLevels';
import type { TDLevelDef, WaveDef } from './tdLevels';

export interface TDOperator {
  uid: number;
  charId: string;
  col: number;
  row: number;
  x: number;
  y: number;
  dir: Dir;
  hp: number;
  maxHp: number;
  sp: number;
  skillMode: 'idle' | 'active' | 'exhausted' | 'casting';
  skillLeft: number;
  exhaustedLeft: number;
  atkCd: number;
  kills: number;
  blockedUids: number[];
  goldLeft: number;
  stunLeft: number;
  deployedAt: number;
  supportAcc?: number;
}

export interface TDEnemy {
  uid: number;
  typeId: string;
  size: number;
  def: number;
  res: number;
  flying: boolean;
  pathIndex: number;
  segIndex: number;
  x: number;
  y: number;
  progress: number;
  hp: number;
  maxHp: number;
  shield: number;
  atkCd: number;
  blockedBy: number;
  slowLeft: number;
  slowPct: number;
  stunLeft: number;
  skillTimer: number;
  casting: boolean;
  lastHitBy?: number;
  leaked?: boolean;
  effSlow?: number;
  castLeft: number;
  castTotal: number;
  phase: number;
}

export interface TDFx {
  id: number;
  kind:
    | 'orb' | 'beam' | 'wind' | 'bolt' | 'fireball' | 'water' | 'slash'
    | 'boom_small' | 'explosion' | 'slam' | 'skill_ring' | 'interrupt'
    | 'gold_wave' | 'gold_cast' | 'block' | 'enemy_die' | 'retreat'
    | 'leak' | 'enemy_bolt' | 'heal' | 'dp' | 'summon';
  x: number; y: number;
  x2?: number; y2?: number;
  r?: number;
  color: string;
  ttl: number;
  maxTtl: number;
  text?: string;
}

export interface TDProjectileVisual {
  id: number;
}

export interface SpawnEntry {
  time: number;
  type: string;
  pathIndex: number;
}

export interface TDState {
  levelId: string;
  isEndless: boolean;
  theme: string;
  status: 'prep' | 'playing' | 'victory' | 'defeat';
  time: number;
  paused: boolean;
  speed: 1 | 2;
  dp: number;
  lp: number;
  lpMax: number;
  kills: number;
  leaked: number;
  waveIndex: number; // 0-based index of active wave (-1 before first starts in prep)
  waveElapsed: number;
  waves: WaveDef[];
  pendingSpawns: SpawnEntry[];
  operators: TDOperator[];
  enemies: TDEnemy[];
  cooldowns: Record<string, number>;     // charId -> remaining redeploy seconds
  redeployCount: Record<string, number>; // charId -> times deployed so far for cost scaling
  fx: TDFx[];
  rainLeft: number;
  rainTickAcc: number;
  rainTickDmg: number;
  nuke: { opUid: number; x: number; y: number; left: number; total: number } | null;
  shake: number;
  screenFlash: { color: string; alpha: number } | null;
  skillBanner: { charId: string; skillName: string; quote: string; color: string; nonce: number } | null;
  goldChantActive: boolean;
  nextUid: number;
  nextFxId: number;
  seed: number;
  log: string[];
  alertMessage: { text: string; color: string; nonce: number } | null;
}

export interface ActionOutcome {
  ok: boolean;
  reason?: string;
}

// ---------- Deterministic RNG ----------
function rng(state: { seed: number }): number {
  let t = (state.seed + 0x6D2B79F5) >>> 0;
  state.seed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- Path cache ----------
const pathCache = new Map<string, { x: number; y: number }[][]>();
export function getLevelPaths(level: TDLevelDef): { x: number; y: number }[][] {
  let cached = pathCache.get(level.id);
  if (cached) return cached;
  cached = level.paths.map((p) => p.map(([c, r]) => ({ x: c * TD_CELL + TD_CELL / 2, y: r * TD_CELL + TD_CELL / 2 })));
  pathCache.set(level.id, cached);
  return cached;
}

export function getLevelDef(levelId: string): TDLevelDef {
  if (levelId === ENDLESS_LEVEL.id) return ENDLESS_LEVEL;
  return TD_LEVELS.find((l) => l.id === levelId) || TD_LEVELS[0];
}

function buildSpawnQueue(wave: WaveDef): SpawnEntry[] {
  const list: SpawnEntry[] = [];
  for (const g of wave.groups) {
    for (let i = 0; i < g.count; i++) {
      list.push({ time: g.delay + i * g.interval, type: g.type, pathIndex: g.pathIndex });
    }
  }
  list.sort((a, b) => a.time - b.time);
  return list;
}

export function tileAt(level: TDLevelDef, col: number, row: number): string {
  if (col < 0 || col >= TD_COLS || row < 0 || row >= TD_ROWS) return '#';
  return level.grid[row][col];
}

export function createTDState(levelId: string, seed = 20261224): TDState {
  const level = getLevelDef(levelId);
  const waves = level.isEndless ? buildEndlessWaves(30) : level.waves.map((w) => ({ ...w, groups: w.groups.map((g) => ({ ...g })) }));
  return {
    levelId: level.id,
    isEndless: !!level.isEndless,
    theme: level.theme,
    status: 'prep',
    time: 0,
    paused: false,
    speed: 1,
    dp: level.startDp,
    lp: level.lp,
    lpMax: level.lp,
    kills: 0,
    leaked: 0,
    waveIndex: -1,
    waveElapsed: 0,
    waves,
    pendingSpawns: [],
    operators: [],
    enemies: [],
    cooldowns: {},
    redeployCount: {},
    fx: [],
    rainLeft: 0,
    rainTickAcc: 0,
    rainTickDmg: 0,
    nuke: null,
    shake: 0,
    screenFlash: null,
    skillBanner: null,
    goldChantActive: false,
    nextUid: 1,
    nextFxId: 1,
    seed: seed >>> 0,
    log: [`已进入【${level.name}】作战准备阶段。布置干员后点击「开始作战」迎击敌人！`],
    alertMessage: null,
  };
}

function pushLog(state: TDState, text: string) {
  state.log.push(text);
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
}

function pushFx(state: TDState, f: Omit<TDFx, 'id' | 'maxTtl'> & { maxTtl?: number }) {
  const maxTtl = f.maxTtl ?? f.ttl;
  state.fx.push({ ...f, id: ++state.nextFxId, maxTtl });
  if (state.fx.length > 260) state.fx.splice(0, state.fx.length - 260);
}

function pushFloat(state: TDState, x: number, y: number, text: string, color: string, big = false) {
  let stack = 0;
  for (const f of state.fx) {
    if (f.text && Math.abs(f.x - x) < 34 && Math.abs(f.y - y) < 24) stack++;
  }
  const dx = ((stack % 3) - 1) * 34;
  const dy = -Math.floor(stack / 3) * 20;
  pushFx(state, { kind: 'block', x: x + dx, y: y + dy, text, color, ttl: big ? 1.1 : 0.85, r: big ? 18 : 12 });
}

// ---------- Operator helpers ----------
export function opDef(op: { charId: string }) {
  return OPERATORS[op.charId];
}

export function effectiveBlockCount(op: TDOperator): number {
  const def = OPERATORS[op.charId];
  let bc = def.blockCount;
  if (op.charId === 'sally' && op.skillMode === 'active') bc += 1;
  return bc;
}

export function opEffectiveAtk(op: TDOperator): number {
  const def = OPERATORS[op.charId];
  let a = def.atk;
  if (op.skillMode === 'active') {
    if (op.charId === 'sally') a *= 1.65;
    else if (op.charId === 'will') a *= 1.9;
    else if (op.charId === 'elaina') a *= 1.4;
    else if (op.charId === 'frieren') a *= 1.35;
    else if (op.charId === 'fern') a *= 1.25;
    else if (op.charId === 'maple') a *= 1.3;
  }
  return a;
}

export function opEffectiveDef(op: TDOperator): number {
  const def = OPERATORS[op.charId];
  let d = def.def;
  if (op.charId === 'maple' && op.skillMode === 'active') d *= 1.85;
  return d;
}

export function getOpDeployCost(state: TDState, charId: string): number {
  const base = OPERATORS[charId].cost;
  const n = state.redeployCount[charId] || 0;
  // First deploy = base cost; after retreat/death cost scales up mildly (+20% per redeploy, max +60%)
  const extra = Math.min(3, Math.max(0, n - 1));
  return Math.round(base * (1 + extra * 0.2));
}

export function isOperatorOnField(state: TDState, charId: string): TDOperator | undefined {
  return state.operators.find((o) => o.charId === charId && o.hp > 0);
}

export function getRangeSet(charId: string, col: number, row: number, dir: Dir, skillActive: boolean): Set<string> {
  const def = OPERATORS[charId];
  const offsets = getRangeOffsets(def.rangeKind, dir, skillActive, charId);
  const s = new Set<string>();
  for (const [dx, dy] of offsets) {
    const c = col + dx, r = row + dy;
    if (c >= 0 && c < TD_COLS && r >= 0 && r < TD_ROWS) s.add(`${c},${r}`);
  }
  return s;
}

export function canDeployOperator(state: TDState, charId: string, col: number, row: number): ActionOutcome {
  const def = OPERATORS[charId];
  if (!def) return { ok: false, reason: '未知干员' };
  if (state.status !== 'prep' && state.status !== 'playing') return { ok: false, reason: '当前不在作战中' };
  if (isOperatorOnField(state, charId)) return { ok: false, reason: `${def.name} 已经在场上了` };
  if ((state.cooldowns[charId] || 0) > 0) return { ok: false, reason: `${def.name} 再部署冷却中（剩余 ${Math.ceil(state.cooldowns[charId])} 秒）` };
  const tile = tileAt(getLevelDef(state.levelId), col, row);
  if (def.laneType === 'melee' && tile !== 'M') {
    if (tile === 'R') return { ok: false, reason: '高台格（R）只能部署远程干员；近战请放在地面格（M）' };
    return { ok: false, reason: '此处不能部署近战干员（请选择道路上的地面格 M）' };
  }
  if (def.laneType === 'ranged' && tile !== 'R') {
    if (tile === 'M') return { ok: false, reason: '地面格（M）供近战干员使用；远程术师请部署到高台格（R）' };
    return { ok: false, reason: '远程干员只能部署在高台格（R）' };
  }
  if (state.operators.some((o) => o.col === col && o.row === row && o.hp > 0)) {
    return { ok: false, reason: '该格子上已经有干员了' };
  }
  const cost = getOpDeployCost(state, charId);
  if (state.dp < cost) return { ok: false, reason: `部署费用（DP）不足：需要 ${cost}，当前 ${Math.floor(state.dp)}` };
  return { ok: true };
}

export function deployOperator(state: TDState, charId: string, col: number, row: number, dir: Dir): ActionOutcome {
  const chk = canDeployOperator(state, charId, col, row);
  if (!chk.ok) {
    state.alertMessage = { text: chk.reason || '无法部署', color: '#fca5a5', nonce: ++state.nextUid };
    return chk;
  }
  const def = OPERATORS[charId];
  const cost = getOpDeployCost(state, charId);
  state.dp = Math.max(0, state.dp - cost);
  state.redeployCount[charId] = (state.redeployCount[charId] || 0) + 1;
  const op: TDOperator = {
    uid: ++state.nextUid,
    charId, col, row,
    x: col * TD_CELL + TD_CELL / 2,
    y: row * TD_CELL + TD_CELL / 2,
    dir,
    hp: def.maxHp, maxHp: def.maxHp,
    sp: def.spInit,
    skillMode: 'idle', skillLeft: 0, exhaustedLeft: 0,
    atkCd: 0.25,
    kills: 0,
    blockedUids: [],
    goldLeft: 0, stunLeft: 0, supportAcc: 0,
    deployedAt: state.time,
  };
  state.operators.push(op);
  pushFx(state, { kind: 'summon', x: op.x, y: op.y, r: 44, color: def.color, ttl: 0.65 });
  pushLog(state, `部署了【${def.name}】在 (${col},${row}) 朝向${dirLabel(dir)}。`);
  return { ok: true };
}

export function dirLabel(dir: Dir): string {
  switch (dir) {
    case 'right': return '右 →';
    case 'down': return '下 ↓';
    case 'left': return '左 ←';
    case 'up': return '上 ↑';
  }
}

export function retreatOperator(state: TDState, uid: number): ActionOutcome {
  const idx = state.operators.findIndex((o) => o.uid === uid && o.hp > 0);
  if (idx < 0) return { ok: false, reason: '该干员不在场上' };
  const op = state.operators[idx];
  const def = OPERATORS[op.charId];
  // Unlink blocked enemies
  for (const e of state.enemies) if (e.blockedBy === op.uid) e.blockedBy = 0;
  if (state.nuke && state.nuke.opUid === op.uid) {
    state.nuke = null;
    pushLog(state, `惠惠的爆裂咏唱因撤退而中断。`);
  }
  state.operators.splice(idx, 1);
  const refund = Math.ceil(getOpDeployCost(state, op.charId) * 0.5);
  state.dp = Math.min(99, state.dp + refund);
  state.cooldowns[op.charId] = def.redeployTime;
  pushFx(state, { kind: 'retreat', x: op.x, y: op.y, r: 40, color: '#38bdf8', ttl: 0.5 });
  pushLog(state, `手动撤退了【${def.name}】，返还 ${refund} DP（${def.redeployTime} 秒后可再部署）。`);
  return { ok: true };
}

export function removeDeadOperator(state: TDState, op: TDOperator) {
  const idx = state.operators.findIndex((o) => o.uid === op.uid);
  if (idx < 0) return;
  for (const e of state.enemies) if (e.blockedBy === op.uid) e.blockedBy = 0;
  if (state.nuke && state.nuke.opUid === op.uid) {
    state.nuke = null;
    pushLog(state, `惠惠在咏唱中被击倒，爆裂魔法未能完成！`);
  }
  state.operators.splice(idx, 1);
  const def = OPERATORS[op.charId];
  state.cooldowns[op.charId] = def.redeployTime;
  pushFx(state, { kind: 'retreat', x: op.x, y: op.y, r: 42, color: '#fb7185', ttl: 0.7 });
  pushLog(state, `⚠ 【${def.name}】体力不支撤退！（${def.redeployTime} 秒后可再部署）`);
}

export function canActivateSkill(state: TDState, uid: number): { ok: boolean; reason: string } {
  const op = state.operators.find((o) => o.uid === uid);
  if (!op || op.hp <= 0) return { ok: false, reason: '干员不在场上' };
  if (state.status !== 'playing') return { ok: false, reason: '战斗开始后才可以开启技能' };
  if (op.skillMode !== 'idle') {
    if (op.skillMode === 'exhausted') return { ok: false, reason: `魔力耗尽虚脱中（剩余 ${Math.ceil(op.exhaustedLeft)} 秒）` };
    return { ok: false, reason: '技能正在生效中' };
  }
  if (op.goldLeft > 0) return { ok: false, reason: `干员被金化石化中（剩余 ${op.goldLeft.toFixed(1)} 秒）` };
  if (op.stunLeft > 0) return { ok: false, reason: `干员被眩晕（剩余 ${op.stunLeft.toFixed(1)} 秒）` };
  const def = OPERATORS[op.charId];
  if (op.sp < def.spCost - 0.001) return { ok: false, reason: `技力（SP）未满：${Math.floor(op.sp)} / ${def.spCost}` };
  if (op.charId === 'megumin') {
    const p = findMeguminNukePoint(state, op);
    if (!p) return { ok: false, reason: '射程内暂时没有魔物，等敌人进入惠惠射程再引爆！' };
  }
  return { ok: true, reason: '' };
}

export function activateSkill(state: TDState, uid: number): ActionOutcome {
  const chk = canActivateSkill(state, uid);
  if (!chk.ok) {
    state.alertMessage = { text: chk.reason, color: '#fde68a', nonce: ++state.nextUid };
    return { ok: false, reason: chk.reason };
  }
  const op = state.operators.find((o) => o.uid === uid)!;
  const def = OPERATORS[op.charId];

  state.skillBanner = { charId: op.charId, skillName: def.skillName, quote: def.skillQuote, color: def.color, nonce: ++state.nextUid };

  if (op.charId === 'megumin') {
    const p = findMeguminNukePoint(state, op)!;
    state.nuke = { opUid: op.uid, x: p.x, y: p.y, left: 1.2, total: 1.2 };
    op.skillMode = 'casting';
    pushLog(state, `🔥 惠惠开始咏唱【Explosion】……赤红法阵正在展开！`);
    pushFx(state, { kind: 'skill_ring', x: p.x, y: p.y, r: 140, color: '#ef4444', ttl: 1.2 });
    return { ok: true };
  }

  op.skillMode = 'active';
  op.skillLeft = def.skillDur;
  pushFx(state, { kind: 'skill_ring', x: op.x, y: op.y, r: 60, color: def.color, ttl: 0.8 });
  pushLog(state, `✦ 【${def.name}】开启技能【${def.skillName}】！`);

  if (op.charId === 'roxy') {
    state.rainLeft = def.skillDur;
    state.rainTickAcc = 0;
    state.rainTickDmg = def.atk * 0.25; // tick every 0.5s
    pushLog(state, `🌧️ 豪雷积雨云笼罩战场！全图持续水雷伤害与减速，【乱魔】领域开启！`);
    // Immediate 乱魔 interrupt on any casting Mahat
    for (const e of state.enemies) {
      if (e.typeId === 'mahat' && e.hp > 0 && e.casting) {
        interruptMahatChant(state, e, '洛琪希的「乱魔」瞬间打断了马哈特的咏唱！');
      }
    }
  }
  return { ok: true };
}

function findMeguminNukePoint(state: TDState, op: TDOperator): { x: number; y: number } | null {
  const range = getRangeSet(op.charId, op.col, op.row, op.dir, false);
  const R = 2.2 * TD_CELL; // 140.8 px radius
  let best: { x: number; y: number } | null = null;
  let bestScore = 0;
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const ec = Math.floor(e.x / TD_CELL), er = Math.floor(e.y / TD_CELL);
    if (!range.has(`${ec},${er}`)) continue;
    // Score weighted cluster around this enemy's position
    let score = 0;
    for (const o of state.enemies) {
      if (o.hp <= 0) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d <= R) {
        const weight = o.typeId === 'mahat' ? 900 : o.typeId === 'balkan' ? 450 : o.hp > 2000 ? 120 : 55;
        score += Math.min(o.hp, 2600) * 0.1 + weight;
      }
    }
    if (score > bestScore) { bestScore = score; best = { x: e.x, y: e.y }; }
  }
  return best;
}

export function executeMeguminExplosion(state: TDState, x: number, y: number, opUid: number) {
  const R = 2.2 * TD_CELL;
  state.shake = Math.max(state.shake, 1.0);
  state.screenFlash = { color: '#ef4444', alpha: 0.42 };
  pushFx(state, { kind: 'explosion', x, y, r: R * 1.35, color: '#ef4444', ttl: 1.35 });
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d <= R + e.size * 0.5) {
      damageEnemy(state, e, 2600, 'arts', { sourceUid: opUid, sourceCharId: 'megumin', ignoreDefFrac: 0.8, ignoreResFrac: 0.8, big: true });
    }
  }
  pushLog(state, `💥 Explosion！！惠惠的爆裂魔法席卷战场！她本人也因魔力耗尽就地虚脱 10 秒……`);
}

function interruptMahatChant(state: TDState, e: TDEnemy, message: string) {
  e.casting = false;
  e.castLeft = 0;
  e.skillTimer = 22.0;
  e.stunLeft = 2.5;
  pushFx(state, { kind: 'interrupt', x: e.x, y: e.y, r: 120, color: '#38bdf8', ttl: 1.1 });
  pushLog(state, `⚡ 乱魔打断成功！${message}马哈特魔力逆流，受到反噬并眩晕 2.5 秒！`);
  state.alertMessage = { text: '⚡ 乱魔打断成功！马哈特咏唱溃散！', color: '#5eead4', nonce: ++state.nextUid };
  damageEnemy(state, e, 950, 'arts', { sourceCharId: 'roxy', ignoreDefFrac: 0.5, ignoreResFrac: 0.6, big: true });
}

// ---------- Damage & Enemy lifecycle ----------
interface DmgOpts {
  sourceUid?: number;
  sourceCharId?: string;
  ignoreDefFrac?: number;
  ignoreResFrac?: number;
  pierceRes?: number; // flat percentage points reduced
  frierenBonus?: boolean;
  big?: boolean;
  pureVisualColor?: string;
}

export function damageEnemy(state: TDState, e: TDEnemy, amount: number, dtype: DamageType, opts: DmgOpts = {}): number {
  if (e.hp <= 0) return 0;
  let dmg = amount;
  if (dtype === 'phys') {
    const effDef = e.def * (1 - (opts.ignoreDefFrac || 0));
    dmg = Math.max(amount - effDef, amount * 0.05);
  } else {
    const baseRes = e.res * (1 - (opts.ignoreResFrac || 0));
    const effRes = Math.max(0, baseRes - (opts.pierceRes || 0));
    dmg = amount * (1 - effRes / 100);
  }
  if (opts.frierenBonus && ENEMIES[e.typeId].isDemon) dmg *= 1.25;
  dmg = Math.max(1, Math.round(dmg));

  let rem = dmg;
  if (e.shield > 0) {
    const ab = Math.min(e.shield, rem);
    e.shield -= ab;
    rem -= ab;
  }
  e.hp = Math.max(0, e.hp - rem);
  if (opts.sourceUid !== undefined) e.lastHitBy = opts.sourceUid;
  const color = opts.pureVisualColor || (opts.big ? '#fde047' : dtype === 'phys' ? '#f8fafc' : '#c084fc');
  if (rem > 0 || dmg > 0) {
    pushFloat(state, e.x + (rng(state) - 0.5) * 36, e.y - e.size + (rng(state) - 0.5) * 20, `${opts.big ? '💥' : ''}${dmg}`, color, !!opts.big);
  }
  return dmg;
}

export function damageOperator(state: TDState, op: TDOperator, amount: number, dtype: DamageType, attackerEnemy?: TDEnemy) {
  if (op.hp <= 0) return;
  const def = OPERATORS[op.charId];
  let dmg: number;
  if (dtype === 'phys') {
    const d = opEffectiveDef(op);
    dmg = Math.max(amount - d, amount * 0.05);
  } else {
    dmg = amount * (1 - def.res / 100);
  }
  dmg = Math.max(1, Math.round(dmg));
  op.hp = Math.max(0, op.hp - dmg);
  pushFloat(state, op.x, op.y - 24, `-${dmg}`, '#fb7185');
  if (attackerEnemy && op.charId === 'maple' && op.hp > 0) {
    const refl = op.skillMode === 'active' ? 56 : 28;
    damageEnemy(state, attackerEnemy, refl, 'phys', { sourceUid: op.uid, sourceCharId: 'maple' });
  }
  if (op.hp <= 0) removeDeadOperator(state, op);
}

function sweepDeadEnemies(state: TDState) {
  if (!state.enemies.some((e) => e.hp <= 0 || e.leaked)) return;
  const alive: TDEnemy[] = [];
  const dead: TDEnemy[] = [];
  for (const e of state.enemies) {
    if (e.hp <= 0 || e.leaked) dead.push(e);
    else alive.push(e);
  }
  state.enemies = alive;
  for (const e of dead) {
    for (const op of state.operators) {
      const idx = op.blockedUids.indexOf(e.uid);
      if (idx >= 0) op.blockedUids.splice(idx, 1);
    }
    if (e.leaked) continue; // leaked does not count as a kill
    state.kills += 1;
    const killer = state.operators.find((o) => o.uid === e.lastHitBy);
    if (killer) {
      killer.kills += 1;
      if (killer.charId === 'sally' && killer.skillMode === 'active') {
        state.dp = Math.min(99, state.dp + 1);
        pushFloat(state, killer.x, killer.y - 34, '+1 DP', '#4ade80', true);
      }
    }
    pushFx(state, { kind: 'enemy_die', x: e.x, y: e.y, r: e.size * 2.5, color: ENEMIES[e.typeId].color, ttl: 0.5 });
    if (e.typeId === 'mahat') pushLog(state, '🏆 不可思议！七崩贤【黄金乡马哈特】倒下了！');
    else if (e.typeId === 'balkan') pushLog(state, '🎉 裂隙先锋大将【巴尔坎】被击败！');
  }
}

// ---------- Wave & Battle Flow ----------
export function startBattle(state: TDState): ActionOutcome {
  if (state.status !== 'prep') return { ok: false, reason: '战斗已经开始' };
  state.status = 'playing';
  state.paused = false;
  beginWave(state, 0);
  pushLog(state, '—— 作战开始！第 1 波敌人正在接近星辉圣所！');
  return { ok: true };
}

function beginWave(state: TDState, idx: number) {
  // Endless mode extends its wave table dynamically
  while (state.isEndless && idx >= state.waves.length) {
    state.waves.push(...buildEndlessWaves(30));
  }
  state.waveIndex = idx;
  state.waveElapsed = 0;
  const wave = state.waves[idx];
  state.pendingSpawns = buildSpawnQueue(wave);
  pushLog(state, `⚔ ${wave.title} 来袭！（第 ${idx + 1} / ${state.isEndless ? '∞' : state.waves.length} 波）`);
}

export function callNextWaveEarly(state: TDState): ActionOutcome {
  if (state.status !== 'playing') return { ok: false, reason: '战斗尚未开始' };
  if (state.pendingSpawns.length > 0) return { ok: false, reason: '本波敌人尚未全部入场，请稍候' };
  if (state.waveIndex + 1 >= state.waves.length) return { ok: false, reason: '已经是最后一波了！' };
  state.dp = Math.min(99, state.dp + 2);
  beginWave(state, state.waveIndex + 1);
  pushLog(state, `⚡ 主动迎击！提前召唤下一波敌人，奖励 +2 DP！`);
  return { ok: true };
}

export function spawnEnemy(state: TDState, typeId: string, pathIndex: number, segIndex = 1): TDEnemy | null {
  const def = ENEMIES[typeId];
  const paths = getLevelPaths(getLevelDef(state.levelId));
  const pIdx = Math.min(pathIndex, paths.length - 1);
  const path = paths[pIdx];
  if (!path || path.length < 2) return null;
  const si = Math.max(1, Math.min(segIndex, path.length - 1));
  const start = path[si - 1];

  // Scaling for endless
  let hpMult = 1, atkMult = 1;
  if (state.isEndless) {
    hpMult = 1 + state.waveIndex * 0.11;
    atkMult = 1 + state.waveIndex * 0.05;
  } else if (state.levelId === 'ch2_snow') {
    // slight progression fine (defs already tuned)
  }

  const e: TDEnemy = {
    uid: ++state.nextUid,
    typeId,
    size: def.size,
    def: def.def,
    res: def.res,
    flying: def.flying,
    pathIndex: pIdx,
    segIndex: si,
    x: start.x, y: start.y,
    progress: 0,
    hp: Math.round(def.hp * hpMult),
    maxHp: Math.round(def.hp * hpMult),
    shield: Math.round(def.shield * (state.isEndless ? hpMult : 1)),
    atkCd: def.atkInterval,
    blockedBy: 0,
    slowLeft: 0, slowPct: 0,
    stunLeft: 0,
    skillTimer: def.boss === 'mahat' ? 6.0 : def.boss === 'balkan' ? 5.0 : 0,
    casting: false, castLeft: 0, castTotal: def.boss === 'mahat' ? 4.5 : 1,
    phase: 1,
  };
  void atkMult;
  state.enemies.push(e);
  if (def.boss) {
    state.shake = 0.6;
    pushFx(state, { kind: 'summon', x: e.x, y: e.y, r: 90, color: def.color, ttl: 1.2 });
    pushLog(state, def.boss === 'mahat'
      ? '👑 黄金乡马哈特踏入了战场！全体注意，不要被他金化，留好洛琪希的技能！'
      : '⚠ 首领【裂隙先锋大将 · 巴尔坎】出现！需要阻挡数 ≥2 才能拦住它！');
  }
  return e;
}

// ---------- Range & Targeting ----------
function findEnemiesInRange(state: TDState, op: TDOperator, allowAirOverride = false): TDEnemy[] {
  const def = OPERATORS[op.charId];
  const range = getRangeSet(op.charId, op.col, op.row, op.dir, op.skillMode === 'active');
  const canAir = def.laneType === 'ranged' || allowAirOverride || (op.charId === 'will' && op.skillMode === 'active');
  const out: TDEnemy[] = [];
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    if (e.flying && !canAir) continue;
    const c = Math.floor(e.x / TD_CELL), r = Math.floor(e.y / TD_CELL);
    if (range.has(`${c},${r}`)) out.push(e);
  }
  return out;
}

function pickTarget(state: TDState, op: TDOperator, list: TDEnemy[]): TDEnemy | null {
  if (list.length === 0) return null;
  // Blocked enemies by self take precedence for melee
  if (OPERATORS[op.charId].laneType === 'melee') {
    const blockedSelf = list.filter((e) => e.blockedBy === op.uid);
    if (blockedSelf.length > 0) return blockedSelf.sort((a, b) => b.progress - a.progress)[0];
  }
  if (op.charId === 'fern') {
    return [...list].sort((a, b) => {
      const fa = ENEMIES[a.typeId].flying ? 1 : 0, fb = ENEMIES[b.typeId].flying ? 1 : 0;
      if (fa !== fb) return fb - fa;
      if (a.hp !== b.hp) return a.hp - b.hp;
      return b.progress - a.progress;
    })[0];
  }
  // Default: closest to base (highest progress)
  return [...list].sort((a, b) => b.progress - a.progress)[0];
}

// ---------- Main Fixed-Step Simulation ----------
export function stepEngine(state: TDState, dt: number) {
  if (state.status !== 'playing' || state.paused) return;

  state.time += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
  if (state.screenFlash) {
    state.screenFlash.alpha -= dt * 0.9;
    if (state.screenFlash.alpha <= 0) state.screenFlash = null;
  }

  // 1. DP natural regen + Elaina aura
  let elainaCount = 0;
  for (const op of state.operators) if (op.charId === 'elaina' && op.hp > 0) elainaCount++;
  state.dp = Math.min(99, state.dp + dt * (1 / 1.15 + elainaCount * 0.15));

  // 2. Redeployment cooldowns tick in real combat time
  for (const k of Object.keys(state.cooldowns)) {
    state.cooldowns[k] = Math.max(0, state.cooldowns[k] - dt);
  }

  // 3. Rain global DoT & timer
  if (state.rainLeft > 0) {
    state.rainLeft = Math.max(0, state.rainLeft - dt);
    state.rainTickAcc += dt;
    while (state.rainTickAcc >= 0.5) {
      state.rainTickAcc -= 0.5;
      for (const e of state.enemies) {
        if (e.hp > 0) damageEnemy(state, e, state.rainTickDmg, 'arts', { sourceCharId: 'roxy', pureVisualColor: '#38bdf8' });
      }
    }
  }

  // 4. Megumin nuke fuse
  if (state.nuke) {
    const caster = state.operators.find((o) => o.uid === state.nuke!.opUid);
    if (!caster || caster.hp <= 0) {
      state.nuke = null;
    } else {
      state.nuke.left -= dt;
      if (state.nuke.left <= 0) {
        const { x, y } = state.nuke;
        state.nuke = null;
        executeMeguminExplosion(state, x, y, caster.uid);
        caster.skillMode = 'exhausted';
        caster.exhaustedLeft = 10;
        caster.sp = 0;
      }
    }
  }

  // 5. Operators update (SP, skills, attacks, regen)
  for (const op of [...state.operators]) {
    if (state.status !== 'playing') break;
    if (op.hp <= 0) continue;
    const def = OPERATORS[op.charId];
    if (op.goldLeft > 0) op.goldLeft = Math.max(0, op.goldLeft - dt);
    if (op.stunLeft > 0) op.stunLeft = Math.max(0, op.stunLeft - dt);

    if (op.goldLeft > 0 || op.stunLeft > 0) continue; // golden statue / stunned: no attack, no SP regen

    // Maple passive regeneration
    if (op.charId === 'maple' && op.hp < op.maxHp) {
      const heal = 18 + (op.skillMode === 'active' ? op.maxHp * 0.03 : 0);
      op.hp = Math.min(op.maxHp, op.hp + heal * dt);
    }

    // Roxy water-healing passive (heals most injured nearby allies; boosted during rain)
    if (op.charId === 'roxy') {
      op.supportAcc = (op.supportAcc || 0) + dt;
      if (op.supportAcc >= 2.5) {
        op.supportAcc = 0;
        const radius = 3.2 * TD_CELL;
        const amount = state.rainLeft > 0 ? 110 : 70;
        const injured = state.operators
          .filter((a) => a.hp > 0 && a.hp < a.maxHp - 1 && Math.hypot(a.x - op.x, a.y - op.y) <= radius)
          .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))
          .slice(0, 2);
        for (const a of injured) {
          const h = Math.min(a.maxHp - a.hp, amount);
          a.hp += h;
          pushFloat(state, a.x + (rng(state) - 0.5) * 18, a.y - 26, `+${Math.round(h)}`, '#4ade80');
          pushFx(state, { kind: 'skill_ring', x: a.x, y: a.y, r: 34, color: '#4ade80', ttl: 0.45 });
        }
      }
    }

    if (op.skillMode === 'active') {
      op.skillLeft -= dt;
      if (op.skillLeft <= 0) {
        op.skillMode = 'idle';
        op.skillLeft = 0;
        op.sp = 0;
      }
    } else if (op.skillMode === 'exhausted') {
      op.exhaustedLeft -= dt;
      if (op.exhaustedLeft <= 0) {
        op.skillMode = 'idle';
        op.exhaustedLeft = 0;
        op.sp = 0;
        pushLog(state, `✨ 惠惠终于缓过来了！SP 重新开始积攒。`);
      }
    } else if (op.skillMode === 'idle') {
      op.sp = Math.min(def.spCost, op.sp + dt);
    }

    // Attacks
    op.atkCd -= dt;
    if (op.atkCd > 0) continue;
    if (op.skillMode === 'casting' || op.skillMode === 'exhausted') continue;

    const inRange = findEnemiesInRange(state, op);
    const target = pickTarget(state, op, inRange);
    if (!target) continue;

    const active = op.skillMode === 'active';
    let interval = def.atkInterval;
    if (active) {
      if (op.charId === 'will') interval *= 0.65;
      else if (op.charId === 'frieren') interval = 0.62;
      else if (op.charId === 'fern') interval *= 0.4;
    }
    op.atkCd = interval;

    const atk = opEffectiveAtk(op);
    const isMelee = def.laneType === 'melee';

    switch (op.charId) {
      case 'sally':
        damageEnemy(state, target, atk, 'phys', { sourceUid: op.uid, sourceCharId: 'sally' });
        pushFx(state, { kind: 'slash', x: target.x, y: target.y, color: '#c084fc', ttl: 0.22 });
        break;
      case 'will': {
        let mul = target.blockedBy === op.uid ? 1.15 : 1;
        damageEnemy(state, target, atk * mul, 'phys', { sourceUid: op.uid, sourceCharId: 'will' });
        pushFx(state, { kind: 'slash', x: target.x, y: target.y, color: '#38bdf8', ttl: 0.25 });
        if (active) {
          for (const e of inRange) {
            if (e.uid !== target.uid && e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= 68) {
              damageEnemy(state, e, atk * 0.5, 'phys', { sourceUid: op.uid, sourceCharId: 'will' });
            }
          }
        }
        break;
      }
      case 'maple':
        damageEnemy(state, target, atk, 'phys', { sourceUid: op.uid, sourceCharId: 'maple' });
        pushFx(state, { kind: 'slash', x: target.x, y: target.y, color: '#fde047', ttl: 0.22 });
        break;
      case 'elaina': {
        const count = active ? Math.min(3, inRange.length) : 1;
        const sorted = [...inRange].sort((a, b) => b.progress - a.progress).slice(0, count);
        for (const e of sorted) {
          damageEnemy(state, e, atk, 'arts', { sourceUid: op.uid, sourceCharId: 'elaina', pureVisualColor: '#5eead4' });
          applySlow(e, active ? 40 : 18, 1.0);
          pushFx(state, { kind: 'wind', x: op.x, y: op.y, x2: e.x, y2: e.y, color: '#5eead4', ttl: 0.28 });
        }
        break;
      }
      case 'frieren': {
        if (active) {
          // Zoltraak piercing line beam in direction of target from op
          const dx0 = target.x - op.x, dy0 = target.y - op.y;
          const len0 = Math.hypot(dx0, dy0) || 1;
          const ux = dx0 / len0, uy = dy0 / len0;
          const beamLen = 7 * TD_CELL;
          const ex = op.x + ux * beamLen, ey = op.y + uy * beamLen;
          pushFx(state, { kind: 'beam', x: op.x, y: op.y, x2: ex, y2: ey, color: '#67e8f9', ttl: 0.34 });
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            const vx = e.x - op.x, vy = e.y - op.y;
            const proj = vx * ux + vy * uy;
            if (proj < -10 || proj > beamLen) continue;
            const perp = Math.abs(vx * uy - vy * ux);
            if (perp <= 26 + e.size * 0.4) {
              damageEnemy(state, e, atk, 'arts', { sourceUid: op.uid, sourceCharId: 'frieren', pierceRes: 35, frierenBonus: true, pureVisualColor: '#67e8f9' });
            }
          }
        } else {
          damageEnemy(state, target, atk, 'arts', { sourceUid: op.uid, sourceCharId: 'frieren', frierenBonus: true, pureVisualColor: '#67e8f9' });
          pushFx(state, { kind: 'orb', x: op.x, y: op.y, x2: target.x, y2: target.y, color: '#67e8f9', ttl: 0.24 });
        }
        break;
      }
      case 'roxy':
        damageEnemy(state, target, atk, 'arts', { sourceUid: op.uid, sourceCharId: 'roxy', pureVisualColor: '#38bdf8' });
        applySlow(target, 32, 1.3);
        pushFx(state, { kind: 'water', x: op.x, y: op.y, x2: target.x, y2: target.y, color: '#38bdf8', ttl: 0.3 });
        break;
      case 'megumin':
        for (const e of inRange) {
          if (e.hp > 0 && Math.hypot(e.x - target.x, e.y - target.y) <= 56) {
            damageEnemy(state, e, atk, 'arts', { sourceUid: op.uid, sourceCharId: 'megumin', pureVisualColor: '#fb923c' });
          }
        }
        pushFx(state, { kind: 'fireball', x: op.x, y: op.y, x2: target.x, y2: target.y, color: '#fb923c', ttl: 0.26 });
        pushFx(state, { kind: 'boom_small', x: target.x, y: target.y, r: 34, color: '#f97316', ttl: 0.3 });
        break;
      case 'fern': {
        const shot = (t: TDEnemy, mult: number) => {
          if (!t || t.hp <= 0) return;
          const lowHpMul = t.hp / t.maxHp < 0.4 ? 1.25 : 1;
          damageEnemy(state, t, atk * mult * lowHpMul, 'arts', { sourceUid: op.uid, sourceCharId: 'fern', pureVisualColor: '#c084fc' });
          pushFx(state, { kind: 'bolt', x: op.x, y: op.y, x2: t.x, y2: t.y, color: '#c084fc', ttl: 0.2 });
        };
        shot(target, 1);
        if (active) {
          const second = inRange.filter((e) => e.uid !== target.uid).sort((a, b) => b.progress - a.progress)[0] || target;
          shot(second, 0.7);
        }
        break;
      }
    }
    void isMelee;
  }

  sweepDeadEnemies(state);
  if (state.status !== 'playing') return;

  // 6. Compute continuous slow auras (Maple skill slow) & apply to enemies
  for (const e of state.enemies) {
    let auraSlow = 0;
    if (state.rainLeft > 0) auraSlow = Math.max(auraSlow, 45);
    for (const op of state.operators) {
      if (op.charId === 'maple' && op.skillMode === 'active' && op.hp > 0) {
        if (Math.hypot(op.x - e.x, op.y - e.y) <= 1.5 * TD_CELL) auraSlow = Math.max(auraSlow, 45);
      }
    }
    const hitSlow = e.slowLeft > 0 ? e.slowPct : 0;
    const totalSlow = Math.min(70, Math.max(hitSlow, auraSlow)); // cap at 70% so never perma-immobilized
    (e as TDEnemy & { effSlow?: number }).effSlow = totalSlow;
  }

  // 7. Enemies update: block check, boss skills, movement, attacks
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    const edef = ENEMIES[e.typeId];
    if (e.slowLeft > 0) e.slowLeft = Math.max(0, e.slowLeft - dt);
    if (e.stunLeft > 0) e.stunLeft = Math.max(0, e.stunLeft - dt);
    e.atkCd -= dt;

    // Mahat phase transition
    if (edef.boss === 'mahat' && e.phase === 1 && e.hp < e.maxHp * 0.5) {
      e.phase = 2;
      state.screenFlash = { color: '#eab308', alpha: 0.3 };
      pushLog(state, `⚠ 马哈特展开「黄金领域」！万物成金咏唱间隔缩短、金化时间延长至 6 秒！`);
    }

    // Mahat 万物成金 chant (suppressed by Roxy rain 乱魔 field)
    if (edef.boss === 'mahat' && e.hp > 0) {
      if (state.rainLeft > 0) {
        if (e.casting) interruptMahatChant(state, e, '雷暴雨中的乱魔领域持续瓦解了黄金魔力！');
        else e.skillTimer = Math.max(3, e.skillTimer - dt * 0.35);
      } else if (e.stunLeft <= 0) {
        if (!e.casting) {
          e.skillTimer -= dt;
          if (e.skillTimer <= 0) {
            e.casting = true;
            e.castTotal = e.phase === 2 ? 4.0 : 4.5;
            e.castLeft = e.castTotal;
            pushFx(state, { kind: 'gold_cast', x: e.x, y: e.y, r: 110, color: '#facc15', ttl: e.castTotal });
            pushLog(state, `⚠ 马哈特开始咏唱【万物成金魔法】（${e.castTotal.toFixed(1)} 秒）！快用洛琪希技能【豪雷积雨云】打断！`);
            state.alertMessage = { text: '⚠ 马哈特正在咏唱【万物成金】！立即开启洛琪希技能打断！', color: '#fbbf24', nonce: ++state.nextUid };
          }
        } else {
          e.castLeft -= dt;
          if (e.castLeft <= 0) {
            e.casting = false;
            e.castLeft = 0;
            e.skillTimer = e.phase === 2 ? 16 : 20;
            const goldSec = e.phase === 2 ? 6 : 5;
            let affected = 0;
            const frOp = state.operators.find((o) => o.charId === 'frieren' && o.hp > 0);
            const frierenPresent = !!frOp;
            for (const op of state.operators) {
              if (op.hp > 0) {
                if (op.charId === 'frieren') { op.goldLeft = 0; continue; }
                op.goldLeft = frierenPresent ? Math.max(2, goldSec - 1.5) : goldSec;
                affected++;
              }
            }
            state.shake = 0.85;
            state.screenFlash = { color: '#facc15', alpha: 0.45 };
            pushFx(state, { kind: 'gold_wave', x: e.x, y: e.y, r: 1100, color: '#facc15', ttl: 1.3 });
            if (frOp) pushFx(state, { kind: 'interrupt', x: frOp.x, y: frOp.y, r: 75, color: '#67e8f9', ttl: 1.2 });
            pushLog(state, frierenPresent
              ? `✨ 万物成金爆发！芙莉莲发动「百年解析」自身免疫诅咒，并为 ${affected} 名队友将金化缩短至 ${Math.max(2, goldSec - 1.5)} 秒！`
              : `✨ 万物成金爆发！全场 ${affected} 名干员被金化石化 ${goldSec} 秒（保留已有阻挡但无法攻击；部署芙莉莲可免疫并缩短队友金化）！`);
          }
        }
      }
    }

    // Balkan AoE slam
    if (edef.boss === 'balkan' && e.hp > 0 && e.stunLeft <= 0) {
      e.skillTimer -= dt;
      if (e.skillTimer <= 0) {
        e.skillTimer = 7.0;
        const slamR = 98;
        pushFx(state, { kind: 'slam', x: e.x, y: e.y, r: slamR, color: '#f43f5e', ttl: 0.7 });
        state.shake = Math.max(state.shake, 0.5);
        for (const op of [...state.operators]) {
          if (op.hp > 0 && Math.hypot(op.x - e.x, op.y - e.y) <= slamR) {
            damageOperator(state, op, edef.atk * 1.15, 'phys', e);
            if (op.hp > 0) op.stunLeft = Math.max(op.stunLeft, 2.0);
          }
        }
        pushLog(state, `💥 巴尔坎施展「裂地重击」！周围干员受创并被眩晕 2 秒！`);
      }
    }

    if (e.hp <= 0) continue;

    // Unlink dead blocker
    if (e.blockedBy !== 0) {
      const b = state.operators.find((o) => o.uid === e.blockedBy && o.hp > 0);
      if (!b) e.blockedBy = 0;
    }

    // Acquire new block (cannot acquire if golden / stunned op)
    if (e.blockedBy === 0 && !edef.flying && e.stunLeft <= 0) {
      for (const op of state.operators) {
        if (op.hp <= 0 || op.charId === undefined) continue;
        const od = OPERATORS[op.charId];
        if (od.laneType !== 'melee') continue;
        if (Math.hypot(op.x - e.x, op.y - e.y) > 26) continue;
        if (op.goldLeft > 0 || op.stunLeft > 0) continue;
        if (effectiveBlockCount(op) < edef.blockNeed) continue;
        if (op.blockedUids.length >= effectiveBlockCount(op)) continue;
        e.blockedBy = op.uid;
        if (!op.blockedUids.includes(e.uid)) op.blockedUids.push(e.uid);
        pushFx(state, { kind: 'block', x: (op.x + e.x) / 2, y: (op.y + e.y) / 2, r: 16, color: '#fde047', ttl: 0.3 });
        break;
      }
    }

    // Move if not blocked & not stunned & not flying-blocked
    if (e.blockedBy === 0 && e.stunLeft <= 0) {
      const paths = getLevelPaths(getLevelDef(state.levelId));
      const path = paths[e.pathIndex];
      const slowMult = Math.max(0.3, 1 - (e.effSlow || 0) / 100);
      let moveDist = edef.speed * slowMult * dt;
      if (!edef.boss) {
        // Queue spacing: do not stack on top of an enemy directly ahead on the same lane
        for (const other of state.enemies) {
          if (other.uid === e.uid || other.hp <= 0) continue;
          const dAhead = other.progress - e.progress;
          if (other.pathIndex === e.pathIndex && dAhead > 0 && dAhead < 30) {
            if (Math.hypot(other.x - e.x, other.y - e.y) < 38) {
              moveDist = Math.min(moveDist, Math.max(0, dAhead - 27));
            }
          }
        }
      }
      while (moveDist > 0 && e.segIndex < path.length) {
        const target = path[e.segIndex];
        const dx = target.x - e.x, dy = target.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d <= moveDist) {
          e.x = target.x; e.y = target.y;
          e.progress += d;
          moveDist -= d;
          e.segIndex += 1;
        } else {
          e.x += (dx / d) * moveDist;
          e.y += (dy / d) * moveDist;
          e.progress += moveDist;
          moveDist = 0;
        }
      }
      if (e.segIndex >= path.length) {
        // Reached blue base!
        state.lp = Math.max(0, state.lp - edef.leakDamage);
        state.leaked += 1;
        e.hp = 0;
        e.leaked = true;
        pushFx(state, { kind: 'leak', x: e.x, y: e.y, r: 56, color: '#fb7185', ttl: 0.8 });
        pushLog(state, `💔 【${edef.name}】突破了防线进入圣晶！圣晶耐久 -${edef.leakDamage}（剩余 ${state.lp}）`);
        if (state.lp <= 0) {
          state.status = 'defeat';
          pushLog(state, '圣晶耐久归零……防线失守。');
          sweepDeadEnemies(state);
          return;
        }
      }
    }

    // Enemy attacks (if blocked by op or ranged witch attacking op in range)
    if (e.hp <= 0 || e.stunLeft <= -999) continue;
    if (e.stunLeft > 0) continue;
    if (e.atkCd > 0) continue;

    if (e.blockedBy !== 0) {
      const b = state.operators.find((o) => o.uid === e.blockedBy && o.hp > 0);
      if (b) {
        e.atkCd = edef.atkInterval;
        damageOperator(state, b, edef.atk, 'phys', e);
        pushFx(state, { kind: 'slash', x: b.x, y: b.y, color: '#ef4444', ttl: 0.18 });
      }
    } else if (edef.rangedRange) {
      // Witch ranged magic attack: nearest operator aggro (later-deployed wins ties) so frontline interceptors protect backline
      let best: TDOperator | null = null;
      let bestScore = -1e9;
      for (const op of state.operators) {
        if (op.hp <= 0) continue;
        const d = Math.hypot(op.x - e.x, op.y - e.y);
        if (d > edef.rangedRange!) continue;
        const score = -d + (OPERATORS[op.charId].laneType === 'melee' ? 24 : 0) + op.uid * 0.001;
        if (score > bestScore) { bestScore = score; best = op; }
      }
      if (best) {
        e.atkCd = edef.atkInterval;
        damageOperator(state, best, edef.atk, 'arts');
        pushFx(state, { kind: 'enemy_bolt', x: e.x, y: e.y, x2: best.x, y2: best.y, color: '#d946ef', ttl: 0.3 });
      }
    }
  }

  sweepDeadEnemies(state);

  // 8. FX lifetimes decay
  for (const f of state.fx) f.ttl -= dt;
  if (state.fx.length > 0) state.fx = state.fx.filter((f) => f.ttl > 0);

  // 9. Waves progression & victory
  state.waveElapsed += dt;
  while (state.pendingSpawns.length > 0 && state.pendingSpawns[0].time <= state.waveElapsed) {
    const s = state.pendingSpawns.shift()!;
    spawnEnemy(state, s.type, s.pathIndex);
  }

  const wave = state.waves[state.waveIndex];
  const allSpawned = state.pendingSpawns.length === 0;
  if (allSpawned && state.enemies.length === 0) {
    if (state.waveIndex + 1 >= state.waves.length) {
      if (state.isEndless) {
        // Never-ending: keep extending
        const more = buildEndlessWaves(30);
        state.waves.push(...more);
        state.dp = Math.min(99, state.dp + 4);
        beginWave(state, state.waveIndex + 1);
      } else {
        state.status = 'victory';
        pushLog(state, '🏆 胜利！所有波次敌人已被击退，星辉圣晶安然无恙！');
        return;
      }
    } else {
      // Cleared early bonus
      state.dp = Math.min(99, state.dp + 3);
      pushLog(state, `✦ 第 ${state.waveIndex + 1} 波全歼！提前整备奖励 +3 DP。`);
      beginWave(state, state.waveIndex + 1);
    }
  } else if (allSpawned && wave && state.waveElapsed >= wave.maxDuration && state.waveIndex + 1 < state.waves.length) {
    // Overlapping next wave to keep pressure flowing
    beginWave(state, state.waveIndex + 1);
  }

  state.goldChantActive = state.enemies.some((e) => e.typeId === 'mahat' && e.casting && e.hp > 0);
}

function applySlow(e: TDEnemy, pct: number, duration: number) {
  if (pct >= e.slowPct || e.slowLeft <= 0) {
    e.slowPct = pct;
    e.slowLeft = duration;
  } else {
    e.slowLeft = Math.max(e.slowLeft, duration * 0.5);
  }
}


// ---------- Smart Tactical Advisor (for in-game hints AND autoplay QA) ----------
export interface RecommendPlacement { charId: string; col: number; row: number; dir: Dir }

const L1_PRIORITY: RecommendPlacement[] = [
  { charId: 'sally', col: 3, row: 2, dir: 'right' },
  { charId: 'elaina', col: 2, row: 1, dir: 'right' },
  { charId: 'maple', col: 9, row: 3, dir: 'down' },
  { charId: 'frieren', col: 7, row: 3, dir: 'left' },
  { charId: 'roxy', col: 5, row: 1, dir: 'right' },
  { charId: 'will', col: 6, row: 2, dir: 'right' },
  { charId: 'fern', col: 3, row: 3, dir: 'up' },
  { charId: 'megumin', col: 8, row: 5, dir: 'right' },
  { charId: 'maple', col: 9, row: 4, dir: 'down' },
];

const L2_PRIORITY: RecommendPlacement[] = [
  { charId: 'sally', col: 2, row: 1, dir: 'right' },
  { charId: 'maple', col: 2, row: 5, dir: 'right' },
  { charId: 'elaina', col: 2, row: 0, dir: 'right' },
  { charId: 'roxy', col: 6, row: 2, dir: 'down' },
  { charId: 'will', col: 6, row: 3, dir: 'right' },
  { charId: 'frieren', col: 8, row: 2, dir: 'right' },
  { charId: 'maple', col: 8, row: 3, dir: 'right' },
  { charId: 'fern', col: 10, row: 4, dir: 'left' },
  { charId: 'megumin', col: 3, row: 2, dir: 'right' },
  { charId: 'will', col: 9, row: 4, dir: 'down' },
  { charId: 'elaina', col: 5, row: 4, dir: 'up' },
];

const L3_PRIORITY: RecommendPlacement[] = [
  { charId: 'maple', col: 5, row: 2, dir: 'up' },
  { charId: 'roxy', col: 4, row: 2, dir: 'right' },
  { charId: 'elaina', col: 3, row: 2, dir: 'right' },
  { charId: 'will', col: 7, row: 1, dir: 'left' },
  { charId: 'frieren', col: 8, row: 2, dir: 'right' },
  { charId: 'sally', col: 10, row: 4, dir: 'up' },
  { charId: 'fern', col: 11, row: 2, dir: 'left' },
  { charId: 'megumin', col: 6, row: 0, dir: 'right' },
];

const ENDLESS_PRIORITY: RecommendPlacement[] = [
  { charId: 'sally', col: 1, row: 3, dir: 'right' },
  { charId: 'maple', col: 3, row: 2, dir: 'down' },
  { charId: 'roxy', col: 4, row: 2, dir: 'right' },
  { charId: 'elaina', col: 2, row: 2, dir: 'right' },
  { charId: 'will', col: 10, row: 3, dir: 'down' },
  { charId: 'frieren', col: 9, row: 2, dir: 'down' },
  { charId: 'fern', col: 11, row: 2, dir: 'down' },
  { charId: 'megumin', col: 7, row: 2, dir: 'down' },
];

export function getPriorityList(levelId: string): RecommendPlacement[] {
  if (levelId === 'ch1_meadow') return L1_PRIORITY;
  if (levelId === 'ch2_snow') return L2_PRIORITY;
  if (levelId === 'ch3_golden') return L3_PRIORITY;
  return ENDLESS_PRIORITY;
}

// One intelligent autoplay decision step (used by QA and optional player assist): returns true if it performed an action
export function autoPlayAction(state: TDState): boolean {
  if (state.status === 'prep') {
    // Deploy first affordable priority operator in prep, else start battle if at least 2 ops or enough time
    for (const p of getPriorityList(state.levelId)) {
      if (canDeployOperator(state, p.charId, p.col, p.row).ok && isRoleReady(state, p.charId)) {
        deployOperator(state, p.charId, p.col, p.row, p.dir);
        return true;
      }
    }
    const onFieldCount = state.operators.length;
    const placedIds = new Set(state.operators.map((o) => o.charId));
    if (onFieldCount >= 2 || (onFieldCount >= 1 && !canAffordAnyPriority(state, placedIds))) {
      startBattle(state);
      return true;
    }
    return false;
  }
  if (state.status !== 'playing') return false;

  // Priority 1: interrupt Mahat chant with Roxy skill immediately!
  for (const op of state.operators) {
    if (op.charId === 'roxy') {
      const mahatCasting = state.enemies.some((e) => e.typeId === 'mahat' && e.casting && e.hp > 0);
      if (mahatCasting && canActivateSkill(state, op.uid).ok) {
        activateSkill(state, op.uid);
        return true;
      }
    }
  }
  // Priority 2: activate ready skills when worthwhile (Roxy save for waves/chant, Megumin when good targets)
  for (const op of state.operators) {
    if (op.skillMode !== 'idle' || op.goldLeft > 0 || op.stunLeft > 0) continue;
    if (op.sp < OPERATORS[op.charId].spCost - 0.001) continue;
    if (op.charId === 'roxy') {
      // Save rain for Mahat chant when Mahat is on field; otherwise use rain on big trash waves
      const mahatAlive = state.enemies.some((e) => e.typeId === 'mahat' && e.hp > 0);
      if (!mahatAlive && state.enemies.filter((e) => e.hp > 0).length >= 5) {
        activateSkill(state, op.uid);
        return true;
      }
    } else if (op.charId === 'megumin') {
      const chk = canActivateSkill(state, op.uid);
      if (chk.ok && state.enemies.length >= 2) {
        activateSkill(state, op.uid);
        return true;
      }
    } else if (canActivateSkill(state, op.uid).ok) {
      if (state.enemies.length >= 2 || state.enemies.some((e) => ENEMIES[e.typeId].boss)) {
        activateSkill(state, op.uid);
        return true;
      }
    }
  }

  // Priority 3: deploy next priority operator if affordable & off cooldown (keep DP buffer small except saving for Mahat defense)
  // Priority-based redeploy
  // DP reserve note removed, if Roxy is off field and off cooldown, do not starve her deploy cost with optional units
  for (const p of getPriorityList(state.levelId)) {
    if (isOperatorOnField(state, p.charId)) continue;
    if ((state.cooldowns[p.charId] || 0) > 0) continue;
    // Check tile free
    if (state.operators.some((o) => o.col === p.col && o.row === p.row)) continue;
    const chk = canDeployOperator(state, p.charId, p.col, p.row);
    if (chk.ok) {
      deployOperator(state, p.charId, p.col, p.row, p.dir);
      return true;
    }
  }
  return false;
}

function isRoleReady(_state: TDState, _charId: string): boolean {
  return true;
}

function canAffordAnyPriority(state: TDState, placed: Set<string>): boolean {
  for (const p of getPriorityList(state.levelId)) {
    if (placed.has(p.charId)) continue;
    if (canDeployOperator(state, p.charId, p.col, p.row).ok) return true;
  }
  return false;
}
