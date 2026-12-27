// 《因缘星盘 · 心象自走棋》纯逻辑引擎（经济、商店、备战席、布阵、合成、羁绊、装备、CRPG检定与 60Hz 自动战斗）
import {
  AC_UNITS, AC_UNIT_MAP, AC_SYNERGIES, AC_FATE_PAIRS, ITEM_MAP, ITEM_RECIPES,
  SHOP_ODDS, POOL_SIZE, XP_NEED, CAMPAIGN_STAGES, LADDER_COMPS, AC_PUZZLES, AC_CHECK_EVENTS,
  type ACUnitId, type ACUnitDef, type ACEnemyUnitSpec, type ACStageDef,
} from './acData';

export const GRID_N = 8;
export const BENCH_SIZE = 9;
export const CELL = 96;
export const PAD = 36;
export const BOARD_PX = PAD * 2 + GRID_N * CELL; // 840

export function cellCenter(col: number, row: number): { x: number; y: number } {
  return { x: PAD + (col + 0.5) * CELL, y: PAD + (row + 0.5) * CELL };
}

export interface ACUnitInst {
  uid: number;
  unitId: ACUnitId;
  star: 1 | 2 | 3;
  items: string[];
}

export interface ACPlaced { col: number; row: number; unit: ACUnitInst; }

export interface ACIncome {
  base: number; interest: number; streakBonus: number; winBonus: number; mimicBonus: number; total: number;
}

export interface ACRoundSummary {
  win: boolean;
  draw: boolean;
  title: string;
  durationSec: number;
  enemySurvivors: number;
  playerSurvivors: number;
  damageToPlayer: number;
  income: ACIncome;
  itemsFound: string[];
  scoreDelta?: number;
  ladderScoreAfter?: number;
}

export interface ACRunState {
  mode: 'campaign' | 'ladder' | 'puzzle';
  puzzleId: string | null;
  round: number;
  hp: number;
  maxHp: number;
  gold: number;
  level: number;
  xp: number;
  bench: (ACUnitInst | null)[];
  board: ACPlaced[];
  shop: (ACUnitId | null)[];
  shopLocked: boolean;
  itemsBag: string[];
  poolLeft: Record<string, number>;
  streak: number;
  wins: number;
  losses: number;
  ladderScore: number;
  endlessAfterWin: boolean;
  phase: 'prep' | 'battle' | 'reward' | 'gameover' | 'victory';
  checkCharges: number;
  activeBuffs: Record<string, number>; // atkPct, apPct, hpPct, manaStart, asPct
  previewEnemies: ACEnemyUnitSpec[];
  opponentName: string;
  opponentTitle: string;
  lastBattleSummary: ACRoundSummary | null;
  lastCheckResult: { roll: number; total: number; dc: number; success: boolean; text: string } | null;
  lastMergeText: string | null;
  battle: ACBattleState | null;
  rng: number;
  nextUid: number;
  log: string[];
  initialSnapshot: string;
}

// ---- 战斗实体 ----
export interface ACProj {
  id: number; x: number; y: number; targetFid: number; speed: number; dmg: number; magic: boolean;
  color: string; r: number; ownerFid: number; crit: boolean; isSkill?: boolean;
}

export interface ACHazardZone {
  id: number; x: number; y: number; r: number; team: 0 | 1; ticksLeft: number; interval: number; t: number;
  dmg: number; color: string; ownerFid: number;
}

export interface ACFx {
  id: number; kind: 'slash' | 'ring' | 'burst' | 'beam' | 'text' | 'heal' | 'pillar';
  x: number; y: number; x2?: number; y2?: number; angle?: number; r?: number; w?: number;
  color: string; life: number; maxLife: number; text?: string; size?: number;
}

export interface ACToast { unitId: ACUnitId; name: string; star: number; color: string; t: number; big: boolean; avatar: string; }

export interface ACMods {
  teamManaStart: number; manaRegen: number; skillDmgMul: number;
  startShield: number; dmgTakenMul: number;
  teamHpMul: number; teamRegenPct: number; extraStartShield: number;
  holyPowerMul: number;
  fate: {
    grayAzure: boolean; master: boolean; blackWhite: boolean; shieldNinja: boolean;
    dragon: boolean; holyNight: boolean; boomWater: boolean;
  };
}

export interface ACFightUnit {
  fid: number; srcUid: number; unitId: ACUnitId; def: ACUnitDef; team: 0 | 1; star: 1 | 2 | 3; items: string[];
  col0: number; row0: number; x: number; y: number; vx: number; vy: number; facingX: number; facingY: number;
  hp: number; maxHp: number; shield: number; mana: number; manaMax: number;
  atk: number; ap: number; armor: number; mr: number; atkSpeed: number; rangePx: number; mvSpeed: number;
  critChance: number; critMult: number; lifesteal: number;
  stunT: number; weakenT: number; asBuffT: number; asBuffVal: number; atkBuffT: number; atkBuffVal: number;
  shieldDurT: number; thorns: number; giantslayer: boolean; archangel: boolean; spear: boolean; frostheart: boolean;
  regenPerSec: number; baseDmgMul: number; skillDmgMul: number; dmgTakenMul: number; healShieldMul: number;
  manaRefundOnCast: number; bonusBasicDmg: number; everyThirdCrit: boolean;
  attacksCount: number; castCount: number; cd: number; targetFid: number | null; repathT: number; tauntFid: number | null; tauntT: number;
  hasFateGuard: boolean; jumped: boolean; hitFlashT: number; castAnimT: number; slotIdx: number;
  invulnBlinkVisual?: number;
}

export interface ACBattleState {
  tick: number; time: number; limit: number; overtime: boolean;
  units: ACFightUnit[];
  projectiles: ACProj[];
  zones: ACHazardZone[];
  fx: ACFx[];
  toasts: ACToast[];
  mods: [ACMods, ACMods]; // 0 我方, 1 敌方
  cutin: { unitId: ACUnitId; name: string; skillName: string; art: string; color: string; t: number; dur: number } | null;
  phase: 'fighting' | 'over';
  winner: 'player' | 'enemy' | 'draw' | null;
  nextId: number;
  rng: number;
  settled: boolean;
  pendingStrikes: { delay: number; srcFid: number; targetFid: number; dmg: number; magic: boolean; color: string; kind: string; cleave?: boolean; stun?: number }[];
  _pIds: ACUnitId[];
  _eIds: ACUnitId[];
}

function randSeed(s: { rng: number }): number {
  s.rng = (s.rng + 0x6D2B79F5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function pickR<T>(s: { rng: number }, arr: T[]): T {
  return arr[Math.floor(randSeed(s) * arr.length) % arr.length];
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function pushLog(r: ACRunState, text: string) {
  r.log.unshift(text);
  if (r.log.length > 30) r.log.length = 30;
}

function starMul(s: number): number { return s === 1 ? 1 : s === 2 ? 1.8 : 3.2; }
function skillStarMul(s: number): number { return s === 1 ? 1 : s === 2 ? 1.6 : 2.6; }

// ---- 羁绊与因缘计算 ----
export function computeSynergyList(ids: ACUnitId[]) {
  const unique = Array.from(new Set(ids)); // 同名棋子只计一次羁绊！
  return AC_SYNERGIES.map((def) => {
    const count = unique.filter((id) => (def.kind === 'yuanli' ? AC_UNIT_MAP[id].yuanli : AC_UNIT_MAP[id].texing) === def.id).length;
    let activeTier = -1;
    def.thresholds.forEach((th, i) => { if (count >= th) activeTier = i; });
    const nextIdx = activeTier + 1;
    const nextTh = nextIdx < def.thresholds.length ? def.thresholds[nextIdx] : def.thresholds[def.thresholds.length - 1];
    return { def, count, activeTier, active: activeTier >= 0, nextTh };
  });
}

export function computeFateLinks(ids: ACUnitId[]) {
  const set = new Set(ids);
  return AC_FATE_PAIRS.filter((p) => set.has(p.a) && set.has(p.b));
}

export function computeMods(ids: ACUnitId[], kind: 'player' | 'enemy', runBuffs?: Record<string, number>): ACMods {
  const syn = computeSynergyList(ids);
  const tierOf = (id: string) => syn.find((s) => s.def.id === id)?.activeTier ?? -1;
  const f = computeFateLinks(ids);
  const has = (fid: string) => f.some((p) => p.id === fid);
  const m: ACMods = {
    teamManaStart: 0, manaRegen: 0, skillDmgMul: 1,
    startShield: 0, dmgTakenMul: 1,
    teamHpMul: 1, teamRegenPct: 0, extraStartShield: 0,
    holyPowerMul: 1,
    fate: {
      grayAzure: has('f_gray_azure'), master: has('f_master_apprentice'), blackWhite: has('f_black_white'),
      shieldNinja: has('f_shield_ninja'), dragon: has('f_dragon_goddess'), holyNight: has('f_holy_night'), boomWater: has('f_boom_water'),
    },
  };
  const xy = tierOf('星旅'); if (xy >= 0) { m.manaRegen = xy === 0 ? 3 : 6; m.skillDmgMul += xy === 0 ? 0.2 : 0.45; if (xy >= 1) m.teamManaStart += 20; }
  const xyuan = tierOf('学院'); if (xyuan >= 0) { m.startShield = xyuan === 0 ? 150 : 380; if (xyuan >= 1) m.dmgTakenMul *= 0.88; }
  const ling = tierOf('灵渊'); if (ling >= 0) {
    if (ling === 0) m.teamHpMul *= 1.18;
    else if (ling === 1) { m.teamHpMul *= 1.35; m.teamRegenPct += 0.018; }
    else { m.teamHpMul *= 1.6; m.teamRegenPct += 0.03; m.extraStartShield += 200; }
  }
  const ms = tierOf('秘术'); if (ms >= 0) m.teamManaStart += 25;
  const holy = tierOf('圣佑'); if (holy >= 0) { m.holyPowerMul = holy === 0 ? 1.3 : 1.55; if (holy >= 1) m.teamRegenPct += 0.02; }
  if (kind === 'player' && runBuffs) {
    m.skillDmgMul *= 1 + (runBuffs.apPct || 0) / 100;
    m.teamHpMul *= 1 + (runBuffs.hpPct || 0) / 100;
    m.teamManaStart += runBuffs.manaStart || 0;
  }
  return m;
}

// ---- 创建对局与关卡对手生成 ----
function layoutEnemySpecs(units: { unitId: ACUnitId; star: 1 | 2 | 3; items?: string[] }[], carry: ACUnitId): ACEnemyUnitSpec[] {
  const front = units.filter((u) => AC_UNIT_MAP[u.unitId].range <= 1.5);
  const back = units.filter((u) => AC_UNIT_MAP[u.unitId].range > 1.5);
  const out: ACEnemyUnitSpec[] = [];
  const fCols = [3, 4, 2, 5, 1, 6];
  const bCols = [3, 4, 2, 5, 1, 6];
  front.forEach((u, i) => {
    out.push({ unitId: u.unitId, star: u.star, col: fCols[i % fCols.length], row: i < 4 ? 2 : 3, items: u.items });
  });
  back.forEach((u, i) => {
    const col = u.unitId === carry ? 3 : bCols[i % bCols.length];
    const row = i < 4 ? 0 : 1;
    const clash = out.find((o) => o.col === col && o.row === row);
    out.push({ unitId: u.unitId, star: u.star, col: clash ? (col + 1) % 7 : col, row: clash ? (row + 1) % 2 : row, items: u.items });
  });
  return out;
}

function buildLadderEnemies(r: ACRunState): { enemies: ACEnemyUnitSpec[]; name: string; title: string } {
  const round = r.round;
  const comp = LADDER_COMPS[(round - 1 + Math.floor(randSeed(r) * 3)) % LADDER_COMPS.length];
  const powerTier = (r.mode === 'ladder' ? Math.max(0, (r.ladderScore - 1000) / 110) : 0) + round * 0.55;
  const count = clamp(Math.round(3 + round * 0.55), 3, comp.units.length);
  const picked = comp.units.slice(0, count);
  const list = picked.map((uid, idx) => {
    const cost = AC_UNIT_MAP[uid].cost;
    let star: 1 | 2 | 3 = 1;
    const roll = randSeed(r) + powerTier * 0.08 - idx * 0.05;
    if (roll > 2.3 && cost <= 3) star = 3;
    else if (roll > 1.15 || uid === comp.carry) star = powerTier > 2 ? 2 : 1;
    if (cost === 5 && round < 5) star = 1;
    return { unitId: uid, star, items: [] as string[] };
  });
  // 给主 C 配装（随强度递增）
  const carrySpec = list.find((u) => u.unitId === comp.carry) || list[0];
  if (carrySpec && powerTier >= 2) {
    const pool = ['sword', 'rod', 'bow', 'tear', 'plate', 'belt'];
    const n = clamp(Math.floor(powerTier / 2.2), 0, 2);
    for (let i = 0; i < n; i++) carrySpec.items.push(pool[Math.floor(randSeed(r) * pool.length)]);
  }
  return { enemies: layoutEnemySpecs(list, comp.carry), name: `${comp.name} · 模拟对手`, title: `${comp.style}（积分段 ${Math.round(r.ladderScore)}）` };
}

export function prepareOpponentPreview(r: ACRunState): void {
  if (r.mode === 'puzzle') {
    const pz = AC_PUZZLES.find((p) => p.id === r.puzzleId) || AC_PUZZLES[0];
    r.previewEnemies = JSON.parse(JSON.stringify(pz.enemies));
    r.opponentName = pz.name;
    r.opponentTitle = pz.subtitle;
    return;
  }
  if (r.mode === 'campaign' && r.round <= CAMPAIGN_STAGES.length && !r.endlessAfterWin) {
    const st: ACStageDef = CAMPAIGN_STAGES[r.round - 1];
    r.previewEnemies = JSON.parse(JSON.stringify(st.enemies));
    r.opponentName = st.opponentName;
    r.opponentTitle = `${st.title} · ${st.difficultyLabel}`;
  } else {
    const gen = buildLadderEnemies(r);
    r.previewEnemies = gen.enemies;
    r.opponentName = gen.name;
    r.opponentTitle = gen.title;
  }
}

function snapshotForPuzzle(r: ACRunState): string {
  const copy = { ...r, initialSnapshot: '', battle: null, lastBattleSummary: null, lastCheckResult: null, lastMergeText: null, log: [] };
  return JSON.stringify(copy);
}

export function createRun(opts: { mode?: 'campaign' | 'ladder' | 'puzzle'; puzzleId?: string; ladderScore?: number; seed?: number } = {}): ACRunState {
  const mode = opts.mode || 'campaign';
  const pzId = opts.puzzleId || 'pz_merge';
  let seedInit = opts.seed;
  if (seedInit === undefined) {
    if (mode === 'puzzle') {
      seedInit = AC_PUZZLES.find((p) => p.id === pzId)?.seed ?? 1000;
    } else seedInit = (Date.now() % 1000000) ^ 20261225;
  }
  const poolLeft: Record<string, number> = {};
  for (const u of AC_UNITS) poolLeft[u.id] = POOL_SIZE[u.cost];

  const r: ACRunState = {
    mode, puzzleId: opts.puzzleId || null, round: 1, hp: 100, maxHp: 100,
    gold: mode === 'puzzle' ? 0 : 12, level: mode === 'puzzle' ? 4 : 4, xp: 0,
    bench: Array(BENCH_SIZE).fill(null), board: [],
    shop: [null, null, null, null, null], shopLocked: false, itemsBag: mode === 'campaign' ? ['sword', 'rod'] : mode === 'puzzle' ? [] : ['tear'],
    poolLeft, streak: 0, wins: 0, losses: 0, ladderScore: opts.ladderScore ?? 1000,
    endlessAfterWin: false, phase: 'prep', checkCharges: mode === 'puzzle' ? 0 : 2, activeBuffs: {},
    previewEnemies: [], opponentName: '', opponentTitle: '',
    lastBattleSummary: null, lastCheckResult: null, lastMergeText: null, battle: null,
    rng: (seedInit ?? 20261225) >>> 0, nextUid: 100,
    log: [], initialSnapshot: '',
  };

  if (mode === 'puzzle') {
    const pz = AC_PUZZLES.find((p) => p.id === opts.puzzleId) || AC_PUZZLES[0];
    r.puzzleId = pz.id;
    r.gold = pz.gold; r.level = pz.levelCap;
    r.itemsBag = [...pz.bag];
    for (const b of pz.board) {
      r.board.push({ col: b.col, row: b.row, unit: { uid: r.nextUid++, unitId: b.unitId, star: b.star, items: [...(b.items || [])] } });
    }
    pz.bench.forEach((b, i) => {
      if (i < BENCH_SIZE) r.bench[i] = { uid: r.nextUid++, unitId: b.unitId, star: b.star, items: [...(b.items || [])] };
    });
    r.shop = [0, 1, 2, 3, 4].map((i) => pz.shop[i] || null);
    prepareOpponentPreview(r);
    r.initialSnapshot = snapshotForPuzzle(r);
    return r;
  }

  prepareOpponentPreview(r);
  rollShop(r, false);
  return r;
}

export function resetPuzzleState(r: ACRunState): ACRunState {
  const fresh = JSON.parse(r.initialSnapshot) as ACRunState;
  fresh.initialSnapshot = r.initialSnapshot;
  return fresh;
}

export function rollShop(r: ACRunState, manual = true): boolean {
  if (r.mode === 'puzzle') return false;
  if (r.phase !== 'prep') return false;
  if (manual) {
    if (r.gold < 2) return false;
    r.gold -= 2;
  }
  const odds = SHOP_ODDS[r.level] || SHOP_ODDS[4];
  for (let i = 0; i < 5; i++) {
    let roll = randSeed(r);
    let cost = 1;
    for (let c = 0; c < 5; c++) { if (roll < odds[c]) { cost = c + 1; break; } roll -= odds[c]; }
    let cands = AC_UNITS.filter((u) => u.cost === cost && (r.poolLeft[u.id] || 0) > 0);
    if (!cands.length) cands = AC_UNITS.filter((u) => (r.poolLeft[u.id] || 0) > 0);
    r.shop[i] = cands.length ? pickR(r, cands).id : null;
  }
  if (manual) pushLog(r, `花费 2 金币刷新了商店（D 牌）`);
  return true;
}

export function toggleLockShop(r: ACRunState): void {
  if (r.phase !== 'prep' || r.mode === 'puzzle') return;
  r.shopLocked = !r.shopLocked;
}

export function buyXp(r: ACRunState): boolean {
  if (r.phase !== 'prep' || r.mode === 'puzzle') return false;
  if (r.level >= 9 || r.gold < 4) return false;
  r.gold -= 4;
  r.xp += 4;
  while (r.level < 9 && r.xp >= XP_NEED[r.level]) {
    r.xp -= XP_NEED[r.level];
    r.level += 1;
    pushLog(r, `星盘等级提升！当前 Lv.${r.level}，上阵人口上限变为 ${r.level}`);
  }
  if (r.level >= 9) r.xp = 0;
  return true;
}

export function findUnit(r: ACRunState, uid: number): { unit: ACUnitInst; inBoard: boolean; col?: number; row?: number; benchIdx?: number } | null {
  for (let i = 0; i < r.bench.length; i++) {
    const b = r.bench[i];
    if (b && b.uid === uid) return { unit: b, inBoard: false, benchIdx: i };
  }
  const p = r.board.find((x) => x.unit.uid === uid);
  if (p) return { unit: p.unit, inBoard: true, col: p.col, row: p.row };
  return null;
}

function removeUnitByUid(r: ACRunState, uid: number): ACUnitInst | null {
  for (let i = 0; i < r.bench.length; i++) {
    if (r.bench[i] && r.bench[i]!.uid === uid) { const u = r.bench[i]!; r.bench[i] = null; return u; }
  }
  const idx = r.board.findIndex((x) => x.unit.uid === uid);
  if (idx >= 0) { const u = r.board[idx].unit; r.board.splice(idx, 1); return u; }
  return null;
}

export function autoMerge(r: ACRunState): string[] {
  const mergedMsgs: string[] = [];
  for (let guard = 0; guard < 20; guard++) {
    const all: ACUnitInst[] = [...r.bench.filter((x): x is ACUnitInst => !!x), ...r.board.map((p) => p.unit)];
    let doneGroup: ACUnitInst[] | null = null;
    const seen = new Set<string>();
    for (const u of all) {
      if (u.star >= 3) continue;
      const key = `${u.unitId}_${u.star}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const group = all.filter((x) => x.unitId === u.unitId && x.star === u.star);
      if (group.length >= 3) { doneGroup = group.slice(0, 3); break; }
    }
    if (!doneGroup) break;
    // 优先保留棋盘上的那只（方便保留布阵位置），其次备战席索引最小
    const onBoard = doneGroup.filter((u) => r.board.some((p) => p.unit.uid === u.uid));
    const keeper = onBoard[0] || doneGroup[0];
    const itemsAll: string[] = [];
    for (const u of doneGroup) {
      if (u !== keeper) removeUnitByUid(r, u.uid);
      for (const it of u.items) itemsAll.push(it);
    }
    keeper.items = itemsAll.slice(0, 3);
    for (const extra of itemsAll.slice(3)) r.itemsBag.push(extra);
    keeper.star = (keeper.star + 1) as 1 | 2 | 3;
    const nm = AC_UNIT_MAP[keeper.unitId].name;
    mergedMsgs.push(`${nm} 升星为 ${keeper.star} 星！`);
    r.lastMergeText = `${nm} 自动三合一升星 → ${'★'.repeat(keeper.star)}`;
    pushLog(r, `✦ 三合一升星：${nm} 突破至 ${keeper.star} 星！`);
  }
  return mergedMsgs;
}

export function buyShopCard(r: ACRunState, slot: number): { ok: boolean; reason?: string } {
  if (r.phase !== 'prep') return { ok: false, reason: '战斗中无法购买棋子' };
  if (r.mode === 'puzzle' && slot > 0) return { ok: false, reason: '残局商店仅首格可购，且限购一次' };
  const id = r.shop[slot];
  if (!id) return { ok: false, reason: '该卡槽已售出' };
  const def = AC_UNIT_MAP[id];
  if (r.gold < def.cost) return { ok: false, reason: '金币不足！' };
  if ((r.poolLeft[id] || 0) <= 0) return { ok: false, reason: '该棋子卡池已抽空' };

  const freeSlots = r.bench.filter((x) => !x).length;
  const sameCount = r.bench.filter((b) => b && b.unitId === id && b.star === 1).length
    + r.board.filter((p) => p.unit.unitId === id && p.unit.star === 1).length;
  if (freeSlots === 0 && sameCount < 2) return { ok: false, reason: '备战席已满（9 格）！请先上阵或出售棋子' };

  r.gold -= def.cost;
  r.poolLeft[id] -= 1;
  r.shop[slot] = null;
  if (r.mode === 'puzzle') {
    // 残局限购一次：买完清空残局商店
    for (let i = 0; i < r.shop.length; i++) r.shop[i] = null;
  }
  const inst: ACUnitInst = { uid: r.nextUid++, unitId: id, star: 1, items: [] };
  const freeIdx = r.bench.findIndex((x) => !x);
  if (freeIdx >= 0) r.bench[freeIdx] = inst;
  else r.bench.push(inst); // 临时第 10 格，autoMerge 后必定腾位

  autoMerge(r);

  // 兜底压实备战席到 9 格以内（理论上合并后必 ≤9）
  const compact = r.bench.filter((x): x is ACUnitInst => !!x);
  r.bench = new Array(BENCH_SIZE).fill(null);
  for (let i = 0; i < compact.length && i < BENCH_SIZE; i++) r.bench[i] = compact[i];
  for (let i = BENCH_SIZE; i < compact.length; i++) {
    const extra = compact[i];
    r.gold += def.cost;
    r.poolLeft[extra.unitId] = (r.poolLeft[extra.unitId] || 0) + 1;
    for (const it of extra.items) r.itemsBag.push(it);
  }
  pushLog(r, `购入 ${def.name}（-${def.cost} 金币）`);
  return { ok: true };
}

export function sellUnit(r: ACRunState, uid: number): boolean {
  if (r.phase !== 'prep') return false;
  const inst = removeUnitByUid(r, uid);
  if (!inst) return false;
  const def = AC_UNIT_MAP[inst.unitId];
  const refund = def.cost * (inst.star === 1 ? 1 : inst.star === 2 ? 3 : 8);
  r.gold += refund;
  r.poolLeft[inst.unitId] = (r.poolLeft[inst.unitId] || 0) + (inst.star === 1 ? 1 : inst.star === 2 ? 3 : 9);
  for (const it of inst.items) r.itemsBag.push(it);
  pushLog(r, `出售 ${inst.star} 星 ${def.name}，回收 ${refund} 金币`);
  return true;
}

export function placeUnit(r: ACRunState, uid: number, col: number, row: number): { ok: boolean; reason?: string } {
  if (r.phase !== 'prep') return { ok: false, reason: '战斗中无法调整布阵' };
  if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || col >= GRID_N || row < 4 || row >= GRID_N) {
    return { ok: false, reason: '只能部署在我方下半区（第 5～8 行棋盘格）' };
  }
  const found = findUnit(r, uid);
  if (!found) return { ok: false, reason: '未找到该棋子' };
  const occ = r.board.find((p) => p.col === col && p.row === row && p.unit.uid !== uid) || null;

  if (!found.inBoard && !occ && r.board.length >= r.level) {
    return { ok: false, reason: `上阵人口已满（${r.board.length}/${r.level}）！可购买经验升级人口或替换已有棋子` };
  }

  if (found.inBoard) {
    const idx = r.board.findIndex((p) => p.unit.uid === uid);
    if (occ) { occ.col = found.col!; occ.row = found.row!; }
    r.board[idx].col = col; r.board[idx].row = row;
    return { ok: true };
  } else {
    const bi = found.benchIdx!;
    if (occ) {
      const occIdx = r.board.indexOf(occ);
      r.bench[bi] = occ.unit;
      r.board[occIdx] = { col, row, unit: found.unit };
    } else {
      r.bench[bi] = null;
      r.board.push({ col, row, unit: found.unit });
    }
    autoMerge(r);
    return { ok: true };
  }
}

export function moveToBench(r: ACRunState, uid: number): { ok: boolean; reason?: string } {
  if (r.phase !== 'prep') return { ok: false, reason: '战斗中无法调整布阵' };
  const found = findUnit(r, uid);
  if (!found || !found.inBoard) return { ok: false, reason: '该棋子不在棋盘上' };
  const free = r.bench.findIndex((x) => !x);
  if (free < 0) return { ok: false, reason: '备战席已满！' };
  r.bench[free] = removeUnitByUid(r, uid);
  return { ok: true };
}

function unitPowerScore(u: ACUnitInst): number {
  const def = AC_UNIT_MAP[u.unitId];
  const mul = u.star === 1 ? 1 : u.star === 2 ? 1.8 : 3.2;
  return (def.cost * 12 + 18) * mul;
}

export function autoDeployBest(r: ACRunState): number {
  if (r.phase !== 'prep') return 0;
  // 先把备战席中「高性价比」棋子与场上低性价比棋子择优替换（尊重人口上限）
  const preferredCols = [3, 4, 2, 5, 1, 6, 0, 7];
  const preferredRows = [6, 5, 7, 4];
  const allAvailable: ACUnitInst[] = [...r.bench.filter((x): x is ACUnitInst => !!x)];
  // 优先上场高战力棋子，尽量不拆已激活羁绊（简单贪心：高分优先）
  allAvailable.sort((a, b) => unitPowerScore(b) - unitPowerScore(a));

  // 下掉场上低分棋子换更高分棋子（只处理原本在备战席的）
  for (const u of allAvailable) {
    if (findUnit(r, u.uid)?.inBoard) continue;
    if (r.board.length < r.level) continue;
    // 尝试替换场上分数明显低一档的非前排核心
    let worstIdx = -1;
    let worstScore = Infinity;
    r.board.forEach((p, idx) => {
      const sc = unitPowerScore(p.unit);
      if (sc < worstScore) { worstScore = sc; worstIdx = idx; }
    });
    if (worstIdx >= 0 && unitPowerScore(u) > worstScore + 18) {
      const old = removeUnitByUid(r, r.board[worstIdx].unit.uid);
      if (old) { const bi = r.bench.findIndex((x) => !x); if (bi >= 0) r.bench[bi] = old; }
      placeUnit(r, u.uid, r.board[worstIdx] ? r.board[worstIdx].col : 3, r.board[worstIdx] ? r.board[worstIdx].row : 5);
    }
  }

  // 填充剩余空位
  for (const u of allAvailable) {
    const f = findUnit(r, u.uid);
    if (!f || f.inBoard) continue;
    if (r.board.length >= r.level) break;
    const def = AC_UNIT_MAP[u.unitId];
    let placedOk = false;
    for (const row of (def.range <= 1 ? [5, 4, 6, 7] : [7, 6, 4])) {
      for (const col of preferredCols) {
        if (r.board.some((p) => p.col === col && p.row === row)) continue;
        const res = placeUnit(r, u.uid, col, row);
        if (res.ok) { placedOk = true; break; }
      }
      if (placedOk) break;
    }
    if (!placedOk) {
      for (const row of preferredRows) {
        for (let col = 0; col < GRID_N && !placedOk; col++) {
          if (r.board.some((p) => p.col === col && p.row === row)) continue;
          if (placeUnit(r, u.uid, col, row).ok) placedOk = true;
        }
        if (placedOk) break;
      }
    }
  }
  return r.board.length;
}

export function equipItem(r: ACRunState, uid: number, itemId: string): { ok: boolean; crafted?: string; reason?: string } {
  if (r.phase !== 'prep') return { ok: false, reason: '战斗中无法穿戴装备' };
  const bi = r.itemsBag.indexOf(itemId);
  if (bi < 0) return { ok: false, reason: '背包中没有该丝线' };
  const found = findUnit(r, uid);
  if (!found) return { ok: false, reason: '未找到目标棋子' };
  const u = found.unit;

  // 检查是否可与身上已有基础丝线编织合成高级丝线
  for (let i = 0; i < u.items.length; i++) {
    const crafted = ITEM_RECIPES[recipeKeyLocal(u.items[i], itemId)];
    if (crafted) {
      u.items[i] = crafted;
      r.itemsBag.splice(bi, 1);
      pushLog(r, `✦ 因缘丝线编织：合成高级丝线【${ITEM_MAP[crafted].name}】！`);
      return { ok: true, crafted };
    }
  }
  if (u.items.length >= 3) return { ok: false, reason: '每位棋子最多穿戴 3 件丝线（可先点击卸下调整）' };
  u.items.push(itemId);
  r.itemsBag.splice(bi, 1);
  return { ok: true };
}
function recipeKeyLocal(a: string, b: string): string { return [a, b].sort().join('+'); }

export function unequipItem(r: ACRunState, uid: number, idx: number): boolean {
  if (r.phase !== 'prep') return false;
  const found = findUnit(r, uid);
  if (!found) return false;
  const u = found.unit;
  if (idx < 0 || idx >= u.items.length) return false;
  const [it] = u.items.splice(idx, 1);
  r.itemsBag.push(it);
  return true;
}

// ---- CRPG 检定 ----
export function applyCheckOption(r: ACRunState, eventId: string, optIdx: number): ACRunState['lastCheckResult'] {
  if (r.checkCharges <= 0 || r.phase !== 'prep') return null;
  const ev = AC_CHECK_EVENTS.find((e) => e.id === eventId) || AC_CHECK_EVENTS[0];
  const opt = ev.options[optIdx] || ev.options[0];
  r.checkCharges -= 1;
  const roll = 1 + Math.floor(randSeed(r) * 20);
  const total = roll + opt.bonus;
  const success = total >= opt.dc || roll === 20;
  let text = '';
  if (success) {
    text = opt.successDesc;
    if (opt.buffId === 'chk_atk') { r.activeBuffs['atkPct'] = (r.activeBuffs['atkPct'] || 0) + 16; r.itemsBag.push('sword', 'sword'); r.gold += 12; }
    else if (opt.buffId === 'chk_ap') { r.activeBuffs['apPct'] = (r.activeBuffs['apPct'] || 0) + 20; r.itemsBag.push('rod', 'tear'); r.gold += 8; }
    else if (opt.buffId === 'chk_mana') { r.activeBuffs['apPct'] = (r.activeBuffs['apPct'] || 0) + 14; r.activeBuffs['manaStart'] = (r.activeBuffs['manaStart'] || 0) + 20; r.itemsBag.push('tear', 'rod'); }
    else if (opt.buffId === 'chk_hp') { r.activeBuffs['hpPct'] = (r.activeBuffs['hpPct'] || 0) + 18; r.itemsBag.push('belt', 'plate'); }
    else { r.activeBuffs['asPct'] = (r.activeBuffs['asPct'] || 0) + 14; r.itemsBag.push(pickR(r, ['bow', 'belt', 'plate', 'sword'])); r.gold += 22; }
    pushLog(r, `🎲 CRPG 检定成功（${roll}+${opt.bonus}=${total} ≥ DC${opt.dc}）：${opt.attr}赐福生效！`);
  } else {
    const pity = roll === 1 ? 8 : 14;
    r.gold += pity;
    text = `${opt.attr}检定未达 DC${opt.dc}……星尘散去了，不过你顺手在桥缝里摸到了 ${pity} 枚安慰金币！（失败也有补偿，这就是 CRPG 的浪漫）`;
    pushLog(r, `🎲 CRPG 检定未过（${roll}+${opt.bonus}=${total} < DC${opt.dc}），获得安慰金币 +${pity}`);
  }
  r.lastCheckResult = { roll, total, dc: opt.dc, success, text };
  return r.lastCheckResult;
}

// ---- 开战与对手队伍构建 ----
function calcUnitItemsBonus(items: string[]) {
  const b = { atk: 0, ap: 0, hp: 0, armor: 0, mr: 0, as: 0, manaStart: 0, crit: 0 };
  let lifesteal = 0, thorns = 0, giantslayer = false, archangel = false, spear = false, frostheart = false;
  for (const id of items) {
    const it = ITEM_MAP[id];
    if (!it) continue;
    b.atk += it.bonus.atk || 0; b.ap += it.bonus.ap || 0; b.hp += it.bonus.hp || 0;
    b.armor += it.bonus.armor || 0; b.mr += it.bonus.mr || 0; b.as += it.bonus.as || 0;
    b.manaStart += it.bonus.manaStart || 0; b.crit += it.bonus.crit || 0;
    if (it.special === 'lifesteal') lifesteal = 0.22;
    if (it.special === 'thorns') thorns = 0.35;
    if (it.special === 'giantslayer') giantslayer = true;
    if (it.special === 'archangel') archangel = true;
    if (it.special === 'spear') spear = true;
    if (it.special === 'frostheart') frostheart = true;
  }
  return { b, lifesteal, thorns, giantslayer, archangel, spear, frostheart };
}

export function startBattle(r: ACRunState): { ok: boolean; reason?: string } {
  if (r.phase !== 'prep') return { ok: false, reason: '当前不在准备阶段' };
  if (r.board.length === 0) return { ok: false, reason: '请至少上阵 1 名棋子（可点击「自动上阵」）再开始战斗！' };

  const playerIds = r.board.map((p) => p.unit.unitId);
  const enemyIds = r.previewEnemies.map((e) => e.unitId);
  const m0 = computeMods(playerIds, 'player', r.activeBuffs);
  const m1 = computeMods(enemyIds, 'enemy');

  const units: ACFightUnit[] = [];
  const make = (uDef: ACUnitDef, team: 0 | 1, star: 1 | 2 | 3, items: string[], col: number, row: number, srcUid: number, m: ACMods): ACFightUnit => {
    const ib = calcUnitItemsBonus(items);
    const sm = starMul(star);
    const yuanli = uDef.yuanli, texing = uDef.texing;

    let maxHp = uDef.hp * sm * m.teamHpMul + ib.b.hp * sm;
    let atk = (uDef.atk + ib.b.atk) * sm;
    if (team === 0) atk *= 1 + (r.activeBuffs.atkPct || 0) / 100;
    let ap = 100 + ib.b.ap + (team === 0 ? (r.activeBuffs.apPct || 0) : 0);

    let as = uDef.atkSpeed * (1 + ib.b.as) * (1 + (team === 0 ? (r.activeBuffs.asPct || 0) : 0) / 100);
    let crit = 0.05 + ib.b.crit;
    let critMult = 1.5;
    let skillDmgMul = m.skillDmgMul;
    let manaMax = uDef.manaMax;
    let manaStart = uDef.manaStart + m.teamManaStart + ib.b.manaStart;
    let bonusBasicDmg = 0;
    let everyThirdCrit = false;
    let secretApMul = 1, manaRefundOnCast = 0;

    // 锋刃元理（作用于锋刃棋子）
    if (yuanli === '锋刃') {
      const fTier = computeSynergyList([ ... (team === 0 ? playerIds : enemyIds) ]).find((s) => s.def.id === '锋刃')?.activeTier ?? -1;
      if (fTier === 0) { as *= 1.25; crit += 0.15; }
      else if (fTier >= 1) { as *= 1.4; crit += 0.25; }
    }
    // 第五魔法专属
    if (yuanli === '第五魔法') { atk *= 1.35; ap = ap * 1.35; as *= 1.25; }

    // 剑士特性
    if (texing === '剑士') {
      const st = computeSynergyList(team === 0 ? playerIds : enemyIds).find((s) => s.def.id === '剑士')?.activeTier ?? -1;
      if (st === 0) bonusBasicDmg = 22;
      else if (st >= 1) { atk *= 1.15; everyThirdCrit = true; }
    }
    // 游侠特性
    if (texing === '游侠') {
      const rt = computeSynergyList(team === 0 ? playerIds : enemyIds).find((s) => s.def.id === '游侠')?.activeTier ?? -1;
      if (rt === 0) as *= 1.35;
      else if (rt >= 1) { as *= 1.65; }
    }
    // 秘术特性
    if (texing === '秘术') {
      const mt = computeSynergyList(team === 0 ? playerIds : enemyIds).find((s) => s.def.id === '秘术')?.activeTier ?? -1;
      if (mt >= 1) { secretApMul = 1.35; manaRefundOnCast = 20; }
    }
    // 爆裂专属特性
    if (texing === '爆裂') { manaMax = Math.max(50, manaMax - 20); }

    // 因缘丝线连线
    let hasFateGuard = m.fate.blackWhite && (uDef.id === 'kirito' || uDef.id === 'asuna');
    if (m.fate.grayAzure && (uDef.id === 'elaina' || uDef.id === 'frieren')) skillDmgMul *= 1.3;
    if (m.fate.master) {
      if (uDef.id === 'fern') as *= 1.4;
      if (uDef.id === 'frieren') skillDmgMul *= 1.25;
    }
    if (m.fate.blackWhite && (uDef.id === 'kirito' || uDef.id === 'asuna')) atk *= 1.25;
    if (m.fate.shieldNinja && uDef.id === 'sally') crit += 0.3;
    if (m.fate.dragon) {
      if (uDef.id === 'zhouyuan') { atk *= 1.25; as *= 1.2; }
    }
    if (m.fate.holyNight) { manaMax = Math.max(40, Math.round(manaMax * 0.85)); skillDmgMul *= 1.2; }
    if (m.fate.boomWater && uDef.id === 'megumin') manaStart += 30;


    const pos = cellCenter(col, row);
    return {
      fid: srcUid, srcUid, unitId: uDef.id, def: uDef, team, star, items: [...items],
      col0: col, row0: row, x: pos.x, y: pos.y, vx: 0, vy: 0, facingX: 0, facingY: team === 0 ? -1 : 1,
      hp: Math.round(maxHp), maxHp: Math.round(maxHp), shield: 0,
      mana: clamp(manaStart, 0, manaMax), manaMax,
      atk, ap: ap * secretApMul, armor: uDef.armor + ib.b.armor, mr: uDef.mr + ib.b.mr,
      atkSpeed: as, rangePx: uDef.range <= 1 ? 112 : uDef.range * CELL - 8, mvSpeed: 135,
      critChance: crit, critMult, lifesteal: ib.lifesteal,
      stunT: 0, weakenT: 0, asBuffT: 0, asBuffVal: 0, atkBuffT: 0, atkBuffVal: 0,
      shieldDurT: 0, thorns: ib.thorns, giantslayer: ib.giantslayer, archangel: ib.archangel, spear: ib.spear, frostheart: ib.frostheart,
      regenPerSec: 0, baseDmgMul: 1, skillDmgMul, dmgTakenMul: m.dmgTakenMul, healShieldMul: 1,
      manaRefundOnCast, bonusBasicDmg, everyThirdCrit,
      attacksCount: 0, castCount: 0, cd: 0.25 + (srcUid % 7) * 0.02, targetFid: null, repathT: 0, tauntFid: null, tauntT: 0,
      hasFateGuard, jumped: false, hitFlashT: 0, castAnimT: 0, slotIdx: 0,
    };
  };

  for (const p of r.board) {
    units.push(make(AC_UNIT_MAP[p.unit.unitId], 0, p.unit.star, p.unit.items, p.col, p.row, 1000 + p.unit.uid, m0));
  }
  r.previewEnemies.forEach((e, i) => {
    // 敌方法力微调：残局谜题 2 敌方惠惠确保开场快速攒蓝
    units.push(make(AC_UNIT_MAP[e.unitId], 1, e.star, e.items || [], e.col, e.row, 5000 + i * 7 + 1, m1));
  });
  // 让残局贰敌方惠惠自带高法力以便表现「2 秒即将爆炸」压迫感（通过 manaMax/manaStart 配置体现）
  if (r.puzzleId === 'pz_mana') {
    for (const u of units) if (u.team === 1 && u.unitId === 'megumin') u.mana = Math.round(u.manaMax * 0.88);
  }

  // 灵渊每秒回血与圣佑光环应用到属性
  const applyTeamPassives = (team: 0 | 1, m: ACMods) => {
    for (const u of units) {
      if (u.team !== team) continue;
      u.regenPerSec = (m.teamRegenPct * u.maxHp) + (u.items.includes('warmog') ? u.maxHp * 0.04 : 0);
      u.shield = Math.round(m.startShield + m.extraStartShield);
      if (u.shield > 0) u.shieldDurT = 14;
    }
  };
  applyTeamPassives(0, m0);
  applyTeamPassives(1, m1);

  r.battle = {
    tick: 0, time: 0, limit: 40, overtime: false,
    units, projectiles: [], zones: [], fx: [], toasts: [], mods: [m0, m1], cutin: null,
    phase: 'fighting', winner: null, nextId: 1, rng: (r.rng ^ 0x9e3779b9) >>> 0, settled: false, pendingStrikes: [], _pIds: playerIds, _eIds: enemyIds,
  };
  r.phase = 'battle';

  // 刺客开局跳后排（瞬间位移至敌方生命比例最低的后排目标附近）
  for (const u of r.battle.units) {
    if (u.team === 0 && u.def.assassin && !u.jumped) doAssassinJump(r.battle, u);
  }
  for (const u of r.battle.units) {
    if (u.team === 1 && u.def.assassin && !u.jumped) doAssassinJump(r.battle, u);
  }
  pushLog(r, `⚔ 第 ${r.round} 回合战斗打响！对手：${r.opponentName}`);
  return { ok: true };
}

function addFx(b: ACBattleState, fx: Omit<ACFx, 'id' | 'maxLife'>): void {
  b.fx.push({ ...fx, id: b.nextId++, maxLife: fx.life });
  if (b.fx.length > 180) b.fx.splice(0, b.fx.length - 180);
}

function doAssassinJump(b: ACBattleState, u: ACFightUnit): void {
  u.jumped = true;
  const foes = b.units.filter((x) => x.team !== u.team && x.hp > 0);
  if (!foes.length) return;
  // 优先跳生命最低（最脆）的后排棋子；若都为近战则跳离自己最远者
  let best = foes[0];
  let bestScore = Infinity;
  for (const f of foes) {
    const score = (f.hp / f.maxHp) * 200 + (f.def.range > 2 ? -40 : 30) + Math.hypot(f.x - u.x, f.y - u.y) * 0.03;
    if (score < bestScore) { bestScore = score; best = f; }
  }
  const a = Math.atan2(u.y - best.y, u.x - best.x);
  const tx = clamp(best.x + Math.cos(a) * 55, PAD + 20, BOARD_PX - PAD - 20);
  const ty = clamp(best.y + Math.sin(a) * 55, PAD + 20, BOARD_PX - PAD - 20);
  addFx(b, { kind: 'ring', x: u.x, y: u.y, r: 42, color: '#a78bfa', life: 0.3, w: 4 });
  addFx(b, { kind: 'beam', x: u.x, y: u.y, x2: tx, y2: ty, color: '#818cf8', life: 0.28, w: 10 });
  u.x = tx; u.y = ty;
  u.targetFid = best.fid;
  u.invulnBlinkVisual = 0.25;
}

function findUnitByFid(b: ACBattleState, fid: number): ACFightUnit | undefined {
  return b.units.find((u) => u.fid === fid);
}
function livingFoes(b: ACBattleState, team: 0 | 1): ACFightUnit[] {
  return b.units.filter((u) => u.team !== team && u.hp > 0);
}
function livingAllies(b: ACBattleState, team: 0 | 1): ACFightUnit[] {
  return b.units.filter((u) => u.team === team && u.hp > 0);
}
function nearestEnemy(b: ACBattleState, u: ACFightUnit): ACFightUnit | null {
  if (u.tauntT > 0 && u.tauntFid !== null) {
    const tf = findUnitByFid(b, u.tauntFid);
    if (tf && tf.hp > 0) return tf;
  }
  let best: ACFightUnit | null = null, bd = Infinity;
  for (const f of b.units) {
    if (f.team === u.team || f.hp <= 0) continue;
    const d = Math.hypot(f.x - u.x, f.y - u.y);
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

function giveShield(b: ACBattleState, target: ACFightUnit, amount: number, m: ACMods): void {
  target.shield = Math.min(target.maxHp * 1.5, target.shield + amount);
  target.shieldDurT = Math.max(target.shieldDurT, 9);
  if (target.unitId === 'maple' && m.fate.shieldNinja) {
    for (const o of livingAllies(b, target.team)) {
      if (o.unitId === 'sally') { o.shield = Math.min(o.maxHp * 1.5, o.shield + amount * 0.4); o.shieldDurT = Math.max(o.shieldDurT, 9); }
    }
  }
}

function applyDamage(b: ACBattleState, att: ACFightUnit | null, target: ACFightUnit, raw: number, magic: boolean, opts?: { trueDmg?: boolean; canCrit?: boolean; isSkill?: boolean; color?: string; forceCrit?: boolean }): number {
  if (target.hp <= 0 || b.phase !== 'fighting') return 0;
  const tMod = target.team === 0 ? b.mods[0] : b.mods[1];
  let dmg = raw;
  if (att && opts?.canCrit !== false) {
    const crit = opts?.forceCrit ? true : randSeed(b) < att.critChance;
    if (crit) dmg *= att.critMult;
  }
  if (!opts?.trueDmg) {
    const defStat = magic ? target.mr : target.armor;
    dmg *= 100 / (100 + Math.max(-50, defStat));
  }
  if (att && att.giantslayer && att.maxHp < target.maxHp * 0.95) dmg *= 1.35;
  if (att && opts?.isSkill) dmg *= att.skillDmgMul;
  if (att && att.weakenT > 0) dmg *= 0.55;
  dmg *= target.dmgTakenMul;

  // 桐人/亚丝娜 因缘替挡致命伤
  const dmgInt = Math.max(1, Math.round(dmg));
  const willFatal = (target.shield + target.hp) <= dmgInt;
  if (willFatal && target.hasFateGuard) {
    target.hasFateGuard = false;
    target.shield += Math.round(target.maxHp * 0.45);
    target.shieldDurT = 10;
    target.hp = Math.max(target.hp, Math.round(target.maxHp * 0.3));
    addFx(b, { kind: 'text', x: target.x, y: target.y - 62, color: '#fde047', life: 1.2, text: '誓约守护！', size: 22 });
    addFx(b, { kind: 'ring', x: target.x, y: target.y, r: 90, color: '#fde047', life: 0.6, w: 5 });
    return 0;
  }

  let rem = dmgInt;
  if (target.shield > 0) {
    const ab = Math.min(target.shield, rem);
    target.shield -= ab; rem -= ab;
  }
  target.hp = Math.max(0, target.hp - rem);
  target.hitFlashT = 0.14;
  target.mana = Math.min(target.manaMax, target.mana + (opts?.isSkill ? Math.min(3, rem * 0.015) : Math.min(10, rem * 0.05)));

  // 吸血与反甲
  if (att && att.hp > 0 && att.lifesteal > 0) {
    att.hp = Math.min(att.maxHp, att.hp + rem * att.lifesteal);
  }
  if (att && target.thorns > 0 && !magic) {
    // 反甲弹伤不递归反甲
    const ref = Math.round(rem * target.thorns);
    att.hp = Math.max(1, att.hp - ref);
  }

  const isBig = rem >= 140;
  addFx(b, {
    kind: 'text', x: target.x + ((b.nextId % 13) - 6) * 3, y: target.y - 44,
    color: opts?.color || (magic ? '#c084fc' : rem > 120 ? '#fde047' : '#ffffff'), life: isBig ? 0.85 : 0.6,
    text: String(rem), size: isBig ? 24 : 17,
  });
  if (target.hp <= 0) {
    addFx(b, { kind: 'burst', x: target.x, y: target.y, r: 70, color: target.def.color, life: 0.5, w: 5 });
  }
  void tMod;
  return rem;
}

function castSkill(b: ACBattleState, u: ACFightUnit): void {
  const sk = u.def.skill;
  const sMul = skillStarMul(u.star);
  const apF = u.ap / 100;
  u.mana = 0;
  u.castCount += 1;
  u.castAnimT = 0.45;

  const isSecret = u.def.texing === '秘术';
  const isHoly = u.def.texing === '圣佑';
  const holyMul = isHoly ? (u.team === 0 ? b.mods[0].holyPowerMul : b.mods[1].holyPowerMul) : 1;
  const mods = u.team === 0 ? b.mods[0] : b.mods[1];

  // 秘术返还法力 + 大天使叠法强
  if (u.manaRefundOnCast > 0) u.mana = Math.min(u.manaMax, u.mana + u.manaRefundOnCast);
  if (u.archangel) u.ap += 15;

  // 星夜旅行团秒回蓝光环在 tick 内处理；伊蕾娜星屑风刃给全队回蓝在技能内处理

  // 5 费或 3 星核心技能弹出全屏/横幅演出
  const isBigCast = u.def.cost >= 4 || u.star >= 3 || u.unitId === 'yaoyao';
  b.toasts.push({ unitId: u.unitId, name: u.def.name, star: u.star, color: sk.color, t: 2.1, big: isBigCast, avatar: u.def.avatar });
  if (b.toasts.length > 2) b.toasts.shift();

  // 三星 4/5 费王牌触发全屏立绘 Cut-in（3 星五费梦实现！）
  if (((u.star === 3 && u.def.cost >= 4) || (u.def.cost === 5 && u.castCount === 1)) && !b.cutin) {
    b.cutin = { unitId: u.unitId, name: u.def.name, skillName: sk.name, art: u.def.art, color: u.def.color, t: 0, dur: 1.1 };
  }

  const target = (u.targetFid !== null ? findUnitByFid(b, u.targetFid) : undefined);
  const liveTarget = target && target.hp > 0 ? target : nearestEnemy(b, u);

  switch (sk.kind) {
    case 'bolt': {
      if (!liveTarget) break;
      let val = sk.power * sMul + u.ap * sk.ratio;
      if (sk.executeBelow && liveTarget.hp / liveTarget.maxHp < sk.executeBelow) val *= 2.5;
      spawnProj(b, u, liveTarget, val, true, sk.color, 14, 680, false, true);
      if (sk.executeBelow) {
        // 阿乌拉灵魂天平对血量最低者也优先吸一口（无额外目标则打当前）
        addFx(b, { kind: 'ring', x: liveTarget.x, y: liveTarget.y, r: 70, color: '#e879f9', life: 0.5, w: 4 });
      }
      break;
    }
    case 'burstBolt': {
      if (!liveTarget) break;
      const n = sk.count || 3;
      for (let i = 0; i < n; i++) {
        // 多段连射通过 zones 的快速延迟 strike 实现
        b.pendingStrikes.push({ delay: i * 0.16, srcFid: u.fid, targetFid: liveTarget.fid, dmg: sk.power * sMul + u.ap * sk.ratio, magic: true, color: sk.color, kind: 'bolt' });
      }
      break;
    }
    case 'aoeEnemy': {
      if (!liveTarget) break;
      const cx = liveTarget.x, cy = liveTarget.y;
      const r = (sk.radius || 180) * (u.unitId === 'roxy' && mods.fate.boomWater ? 1.25 : 1);
      let power = sk.power * sMul + u.ap * sk.ratio;
      if (u.def.texing === '爆裂') power *= 1.45;
      for (const f of livingFoes(b, u.team)) {
        if (Math.hypot(f.x - cx, f.y - cy) <= r + 22) {
          applyDamage(b, u, f, power, true, { isSkill: true, color: sk.color });
          if (sk.stun) f.stunT = Math.max(f.stunT, sk.stun);
        }
      }
      addFx(b, { kind: 'burst', x: cx, y: cy, r, color: sk.color, life: 0.85, w: 10 });
      addFx(b, { kind: 'pillar', x: cx, y: cy, r: r * 0.7, color: sk.color, life: 0.8 });
      addFx(b, { kind: 'ring', x: cx, y: cy, r: r * 1.2, color: '#ffffff', life: 0.6, w: 5 });
      if (sk.selfStun) {
        u.stunT = Math.max(u.stunT, u.def.texing === '爆裂' ? 1.8 : sk.selfStun);
        u.weakenT = u.stunT + 2.5;
        u.mana = 0;
        addFx(b, { kind: 'text', x: u.x, y: u.y - 68, color: '#94a3b8', life: 1.6, text: '魔力耗尽·虚脱…', size: 18 });
      }
      break;
    }
    case 'stormAround': {
      if (!liveTarget) break;
      b.zones.push({ id: b.nextId++, x: liveTarget.x, y: liveTarget.y, r: sk.radius || 220, team: u.team, ticksLeft: sk.count || 6, interval: 0.45, t: 0, dmg: sk.power * sMul + u.ap * sk.ratio, color: sk.color, ownerFid: u.fid });
      for (const al of livingAllies(b, u.team)) al.mana = Math.min(al.manaMax, al.mana + 15);
      break;
    }
    case 'beam': {
      const ang = liveTarget ? Math.atan2(liveTarget.y - u.y, liveTarget.x - u.x) : Math.atan2(u.facingY, u.facingX);
      const len = sk.len || 600;
      const ex = u.x + Math.cos(ang) * len, ey = u.y + Math.sin(ang) * len;
      const val = sk.power * sMul + (sk.scale === 'atk' ? u.atk * sk.ratio : u.ap * sk.ratio);
      for (const f of livingFoes(b, u.team)) {
        const dx = f.x - u.x, dy = f.y - u.y;
        const proj = dx * Math.cos(ang) + dy * Math.sin(ang);
        const perp = Math.abs(-dx * Math.sin(ang) + dy * Math.cos(ang));
        if (proj >= -10 && proj <= len && perp <= 48) {
          applyDamage(b, u, f, val, sk.scale === 'ap', { isSkill: true, color: sk.color });
        }
      }
      addFx(b, { kind: 'beam', x: u.x, y: u.y, x2: ex, y2: ey, color: sk.color, life: 0.55, w: 74 });
      if (u.unitId === 'frieren') {
        for (const al of livingAllies(b, u.team)) giveShield(b, al, (90 * sMul * apF) * holyMul, mods);
      }
      break;
    }
    case 'teamHealShield': {
      const val = (sk.power * sMul * apF + sk.power * sMul) * holyMul * (u.unitId === 'yaoyao' && mods.fate.dragon ? 1.4 : 1);
      for (const al of livingAllies(b, u.team)) {
        al.hp = Math.min(al.maxHp, al.hp + val);
        giveShield(b, al, (sk.shield || 150) * sMul * holyMul, mods);
        al.stunT = 0;
        al.asBuffT = 6; al.asBuffVal = 0.3;
        addFx(b, { kind: 'heal', x: al.x, y: al.y, r: 52, color: sk.color, life: 0.7 });
      }
      break;
    }
    case 'healLowest': {
      const allies = livingAllies(b, u.team).sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp).slice(0, sk.count || 2);
      const val = sk.power * sMul * apF * holyMul * (u.def.texing === '圣佑' ? 1.15 : 1);
      for (const al of allies) {
        al.hp = Math.min(al.maxHp, al.hp + val);
        giveShield(b, al, (sk.shield || 80) * sMul * holyMul, mods);
        addFx(b, { kind: 'heal', x: al.x, y: al.y, r: 48, color: sk.color, life: 0.65 });
      }
      break;
    }
    case 'shieldSelfTaunt': {
      const sh = ((sk.shield || 300) * sMul + u.maxHp * (sk.ratio || 0.15)) * holyMul;
      giveShield(b, u, sh, mods);
      for (const f of livingFoes(b, u.team)) {
        if (Math.hypot(f.x - u.x, f.y - u.y) <= 230) { f.tauntFid = u.fid; f.tauntT = 3.0; f.targetFid = u.fid; }
      }
      addFx(b, { kind: 'ring', x: u.x, y: u.y, r: 135, color: '#fbbf24', life: 0.7, w: 6 });
      break;
    }
    case 'blinkStrike': {
      const foes = livingFoes(b, u.team).sort((a, c) => (a.hp / a.maxHp) - (c.hp / c.maxHp));
      const tgt = foes[0] || liveTarget;
      if (!tgt) break;
      addFx(b, { kind: 'beam', x: u.x, y: u.y, x2: tgt.x, y2: tgt.y, color: sk.color, life: 0.35, w: 14 });
      const a = Math.atan2(tgt.y - 0, tgt.x - 0) + Math.PI * 0.5;
      void a;
      u.x = clamp(tgt.x + (tgt.x > 420 ? 48 : -48), PAD + 20, BOARD_PX - PAD - 20);
      u.y = clamp(tgt.y - 10, PAD + 20, BOARD_PX - PAD - 20);
      u.facingX = tgt.x >= u.x ? 1 : -1; u.facingY = 0;
      const val = u.atk * sk.ratio + sk.power * sMul;
      applyDamage(b, u, tgt, val, false, { canCrit: true, isSkill: true, color: sk.color });
      u.asBuffT = 5; u.asBuffVal = 0.45;
      u.targetFid = tgt.fid;
      addFx(b, { kind: 'slash', x: tgt.x, y: tgt.y, angle: -0.7, r: 95, color: sk.color, life: 0.3 });
      break;
    }
    case 'flurry': {
      if (!liveTarget) break;
      const n = sk.count || 4;
      for (let i = 0; i < n; i++) {
        b.pendingStrikes.push({ delay: i * 0.11, srcFid: u.fid, targetFid: liveTarget.fid, dmg: u.atk * (sk.ratio || 1) + sk.power * 0.25 * sMul, magic: false, color: sk.color, kind: 'slash', cleave: u.unitId === 'kirito', stun: i === n - 1 ? (sk.stun || 0) : 0 });
      }
      break;
    }
  }

  // 灰与苍因缘互相回蓝
  if (mods.fate.grayAzure && (u.unitId === 'elaina' || u.unitId === 'frieren')) {
    const otherId = u.unitId === 'elaina' ? 'frieren' : 'elaina';
    for (const al of livingAllies(b, u.team)) if (al.unitId === otherId) al.mana = Math.min(al.manaMax, al.mana + 25);
  }
}

function spawnProj(b: ACBattleState, u: ACFightUnit, tgt: ACFightUnit, dmg: number, magic: boolean, color: string, r: number, speed: number, crit = false, isSkill = false): void {
  b.projectiles.push({ id: b.nextId++, x: u.x, y: u.y - 18, targetFid: tgt.fid, speed, dmg, magic, color, r, ownerFid: u.fid, crit, isSkill });
}

function performBasicAttack(b: ACBattleState, u: ACFightUnit, target: ACFightUnit, isEcho = false): void {
  u.attacksCount += 1;
  u.castAnimT = Math.max(u.castAnimT, 0.2);
  u.mana = Math.min(u.manaMax, u.mana + 10);
  let mult = 1;
  let forceCrit = false;
  if (u.everyThirdCrit && u.attacksCount % 3 === 0) { forceCrit = true; }
  const raw = (u.atk * mult) + (isEcho ? 0 : u.bonusBasicDmg);
  if (u.rangePx > 150) {
    spawnProj(b, u, target, raw, u.def.texing === '秘术', u.def.color, 10, u.unitId === 'fern' ? 820 : 620, forceCrit);
    if (u.spear) u.mana = Math.min(u.manaMax, u.mana + 8);
  } else {
    u.facingX = target.x >= u.x ? 1 : -1;
    u.facingY = (target.y - u.y) / Math.max(1, Math.hypot(target.x - u.x, target.y - u.y));
    const val = applyDamage(b, u, target, raw, false, { canCrit: true, forceCrit, color: '#fff' });
    if (forceCrit && val > 0) addFx(b, { kind: 'text', x: target.x, y: target.y - 72, color: '#fde047', life: 0.7, text: '暴击！', size: 18 });
    addFx(b, { kind: 'slash', x: target.x, y: target.y, angle: Math.atan2(target.y - u.y, target.x - u.x), r: 55, color: u.def.color, life: 0.2 });
  }

  // 4 游侠双发被动
  const modTeam = u.team === 0 ? b.mods[0] : b.mods[1];
  void modTeam;
  const synTeam = computeSynergyList(u.team === 0 ? b._pIds : b._eIds).find((s) => s.def.id === '游侠')?.activeTier ?? -1;
  if (!isEcho && synTeam >= 1 && u.def.texing === '游侠' && u.attacksCount % 4 === 0) {
    performBasicAttack(b, u, target, true);
  }
}

function updateFightUnit(b: ACBattleState, u: ACFightUnit, dt: number): void {
  if (u.hp <= 0) return;
  u.hitFlashT = Math.max(0, u.hitFlashT - dt);
  u.castAnimT = Math.max(0, u.castAnimT - dt);
  u.invulnBlinkVisual = Math.max(0, (u.invulnBlinkVisual || 0) - dt);

  const mods = u.team === 0 ? b.mods[0] : b.mods[1];
  // 自然回蓝光环与每秒回血
  u.mana = Math.min(u.manaMax, u.mana + mods.manaRegen * dt);
  if (u.regenPerSec > 0) u.hp = Math.min(u.maxHp, u.hp + u.regenPerSec * dt);

  // 护盾过期与增益计时
  if (u.shieldDurT > 0) { u.shieldDurT -= dt; if (u.shieldDurT <= 0) u.shield = 0; }
  u.asBuffT = Math.max(0, u.asBuffT - dt);
  u.atkBuffT = Math.max(0, u.atkBuffT - dt);
  u.weakenT = Math.max(0, u.weakenT - dt);
  u.tauntT = Math.max(0, u.tauntT - dt);

  if (u.stunT > 0) { u.stunT = Math.max(0, u.stunT - dt); return; }

  // 满蓝施法（蓝量不超过上限保护）
  if (u.mana >= u.manaMax - 0.01) {
    castSkill(b, u);
    if (u.stunT > 0) return;
  }

  // 索敌
  u.repathT -= dt;
  if (u.targetFid === null || u.repathT <= 0 || (u.tauntT > 0)) {
    const nt = nearestEnemy(b, u);
    u.targetFid = nt ? nt.fid : null;
    u.repathT = 0.45;
  }
  const target = u.targetFid !== null ? findUnitByFid(b, u.targetFid) : undefined;
  if (!target || target.hp <= 0) return;

  const dx = target.x - u.x, dy = target.y - u.y;
  const d = Math.hypot(dx, dy) || 1;
  u.facingX = dx / d; u.facingY = dy / d;

  // 敌方寒冰心光环减速
  let enemyFrostSlow = 1;
  for (const o of b.units) if (o.team !== u.team && o.hp > 0 && o.frostheart && Math.hypot(o.x - u.x, o.y - u.y) < 240) enemyFrostSlow = 0.75;

  u.cd -= dt * (u.asBuffT > 0 ? (1 + u.asBuffVal) : 1) * enemyFrostSlow * (b.overtime ? 1.5 : 1);
  const reach = u.rangePx + (target.rangePx < 150 ? 14 : 10);
  if (d <= reach) {
    if (u.cd <= 0) {
      u.cd = 1 / Math.max(0.2, u.atkSpeed);
      performBasicAttack(b, u, target);
    }
  } else {
    const spd = u.mvSpeed * (b.overtime ? 1.25 : 1);
    u.x = clamp(u.x + (dx / d) * spd * dt, PAD + 16, BOARD_PX - PAD - 16);
    u.y = clamp(u.y + (dy / d) * spd * dt, PAD + 16, BOARD_PX - PAD - 16);
  }
}

function separateUnits(b: ACBattleState): void {
  const alive = b.units.filter((u) => u.hp > 0);
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], c = alive[j];
      const dx = c.x - a.x, dy = c.y - a.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const minD = 44;
      if (d < minD) {
        const p = (minD - d) * 0.5;
        a.x -= (dx / d) * p; a.y -= (dy / d) * p;
        c.x += (dx / d) * p; c.y += (dy / d) * p;
      }
    }
  }
}

export function stepBattle(r: ACRunState, dt = 1 / 60): void {
  const b = r.battle;
  if (!b || r.phase !== 'battle') return;
  b.tick += 1;

  if (b.cutin) {
    b.cutin.t += dt;
    for (const f of b.fx) f.life -= dt * 0.5;
    b.fx = b.fx.filter((f) => f.life > 0);
    for (const t of b.toasts) t.t -= dt;
    b.toasts = b.toasts.filter((t) => t.t > 0);
    if (b.cutin.t >= b.cutin.dur) b.cutin = null;
    return;
  }

  if (b.phase === 'over') {
    for (const f of b.fx) f.life -= dt;
    b.fx = b.fx.filter((f) => f.life > 0);
    if (!b.settled) { b.settled = true; settleBattle(r); }
    return;
  }

  b.time += dt;
  if (!b.overtime && b.time >= 30) {
    b.overtime = true;
    b.toasts.push({ unitId: 'elaina', name: '星盘暴走', star: 1, color: '#ef4444', t: 2.2, big: true, avatar: 'art/mon_dragon.jpg' });
  }

  for (const u of b.units) updateFightUnit(b, u, dt);

  // 追踪投射物
  b.projectiles = b.projectiles.filter((p) => {
    const tgt = findUnitByFid(b, p.targetFid);
    if (!tgt || tgt.hp <= 0) return false;
    const dx = tgt.x - p.x, dy = (tgt.y - 12) - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const step = p.speed * dt;
    if (step >= d) {
      const owner = findUnitByFid(b, p.ownerFid) || null;
      applyDamage(b, owner, tgt, p.dmg, p.magic, { canCrit: !p.isSkill, isSkill: p.isSkill, color: p.color, forceCrit: p.crit });
      addFx(b, { kind: 'ring', x: tgt.x, y: tgt.y, r: p.r * 3.2, color: p.color, life: 0.25, w: 3 });
      return false;
    }
    p.x += (dx / d) * step; p.y += (dy / d) * step;
    return true;
  });

  // 延迟连击/连射队列
  b.pendingStrikes = b.pendingStrikes.filter((ps) => {
    ps.delay -= dt;
    if (ps.delay > 0) return true;
    const src = findUnitByFid(b, ps.srcFid);
    let tgt = findUnitByFid(b, ps.targetFid);
    if (!tgt || tgt.hp <= 0) tgt = src ? nearestEnemy(b, src) || undefined : undefined;
    if (src && tgt && src.hp > 0 && tgt.hp > 0) {
      if (ps.kind === 'bolt') {
        spawnProj(b, src, tgt, ps.dmg, true, ps.color, 12, 760, false, true);
      } else {
        applyDamage(b, src, tgt, ps.dmg, ps.magic, { isSkill: true, color: ps.color });
        addFx(b, { kind: 'slash', x: tgt.x, y: tgt.y, angle: (b.nextId * 0.7) % 3, r: 70, color: ps.color, life: 0.22 });
        if (ps.cleave) {
          for (const o of livingFoes(b, src.team)) if (o !== tgt && Math.hypot(o.x - tgt.x, o.y - tgt.y) < 115) applyDamage(b, src, o, ps.dmg * 0.55, false, { color: ps.color });
        }
        if (ps.stun && tgt.hp > 0) tgt.stunT = Math.max(tgt.stunT, ps.stun);
      }
    }
    return false;
  });

  // 持续伤害领域（风刃风暴）
  b.zones = b.zones.filter((z) => {
    z.t += dt;
    if (z.t >= z.interval) {
      z.t = 0;
      z.ticksLeft -= 1;
      for (const f of livingFoes(b, z.team)) {
        if (Math.hypot(f.x - z.x, f.y - z.y) <= z.r + 16) applyDamage(b, findUnitByFid(b, z.ownerFid) || null, f, z.dmg, true, { isSkill: true, color: z.color });
      }
      addFx(b, { kind: 'ring', x: z.x, y: z.y, r: z.r * 0.7, color: z.color, life: 0.35, w: 4 });
    }
    return z.ticksLeft > 0;
  });

  if (b.overtime) {
    for (const u of b.units) if (u.hp > 0) {
      u.hp -= u.maxHp * 0.025 * dt;
      if (u.hp <= 0) u.hp = 0;
    }
  }

  separateUnits(b);

  for (const f of b.fx) f.life -= dt;
  b.fx = b.fx.filter((f) => f.life > 0);
  for (const t of b.toasts) t.t -= dt;
  b.toasts = b.toasts.filter((t) => t.t > 0);

  const aliveP = livingAllies(b, 0).length;
  const aliveE = livingAllies(b, 1).length;
  if (aliveP === 0 || aliveE === 0 || b.time >= b.limit) {
    b.phase = 'over';
    if (aliveP > 0 && aliveE === 0) b.winner = 'player';
    else if (aliveE > 0 && aliveP === 0) b.winner = 'enemy';
    else {
      const hpP = b.units.filter((u) => u.team === 0).reduce((s, u) => s + u.hp / u.maxHp, 0);
      const hpE = b.units.filter((u) => u.team === 1).reduce((s, u) => s + u.hp / u.maxHp, 0);
      b.winner = hpP > hpE ? 'player' : hpE > hpP ? 'enemy' : 'draw';
    }
  }
}

function settleBattle(r: ACRunState): void {
  const b = r.battle!;
  const win = b.winner === 'player';
  const draw = b.winner === 'draw';
  const pAlive = livingAllies(b, 0).length;
  const eAlive = livingAllies(b, 1).length;

  // 统计场上是否有存活的宝箱怪（理财下金币！）
  const mimicSurvivors = b.units.filter((u) => u.team === 0 && u.unitId === 'mimic' && u.hp > 0).length;

  if (r.mode === 'puzzle') {
    const pz = AC_PUZZLES.find((p) => p.id === r.puzzleId) || AC_PUZZLES[0];
    r.lastBattleSummary = {
      win, draw, title: win ? `残局破解 · ${pz.name}` : '棋差一着 · 残局未解', durationSec: +b.time.toFixed(1),
      enemySurvivors: eAlive, playerSurvivors: pAlive, damageToPlayer: 0,
      income: { base: 0, interest: 0, streakBonus: 0, winBonus: 0, mimicBonus: 0, total: 0 },
      itemsFound: [],
    };
    r.phase = 'reward';
    return;
  }

  // 血量与战绩
  let dmg = 0;
  if (!win) {
    const sBase = r.mode === 'campaign' ? Math.floor(r.round * 0.3) : 3;
    dmg = draw ? 3 : (r.mode === 'campaign' ? Math.min(12, 2 + Math.floor(eAlive * 0.9) + Math.floor(r.round * 0.2)) : Math.min(26, 4 + eAlive * 2 + sBase));
    r.hp = Math.max(0, r.hp - dmg);
    r.losses += 1;
    r.streak = r.streak < 0 ? r.streak - 1 : -1;
  } else {
    r.wins += 1;
    r.streak = r.streak > 0 ? r.streak + 1 : 1;
  }

  // 金币收入
  const base = 5;
  const interest = Math.min(5, Math.floor(r.gold / 10));
  const absS = Math.abs(r.streak);
  const streakBonus = absS >= 4 ? 3 : absS >= 3 ? 2 : absS >= 2 ? 1 : 0;
  const winBonus = win ? 1 : 0;
  const mimicBonus = win ? Math.min(4, mimicSurvivors * 2) : 0;
  const total = base + interest + streakBonus + winBonus + mimicBonus;
  r.gold += total;

  // 装备掉落
  const itemsFound: string[] = [];
  const basics = ['sword', 'rod', 'belt', 'plate', 'bow', 'tear'];
  let dropN = 0;
  if (r.mode === 'campaign' && r.round <= CAMPAIGN_STAGES.length) {
    const st = CAMPAIGN_STAGES[r.round - 1];
    dropN = win ? st.rewardItems : Math.max(1, Math.floor(st.rewardItems / 2));
  } else {
    dropN = win ? 1 : (r.round % 2 === 0 ? 1 : 0);
  }
  for (let i = 0; i < dropN; i++) { const it = pickR(r, basics); itemsFound.push(it); r.itemsBag.push(it); }

  let scoreDelta: number | undefined;
  if (r.mode === 'ladder') {
    scoreDelta = win ? (18 + Math.min(8, Math.max(0, r.streak - 1) * 2)) : -8;
    r.ladderScore = Math.max(1000, r.ladderScore + scoreDelta);
  }

  r.lastBattleSummary = {
    win, draw, title: win ? '回合胜利 · VICTORY' : draw ? '双方鏖战 · 平局判负' : '回合失利 · DEFEAT',
    durationSec: +b.time.toFixed(1), enemySurvivors: eAlive, playerSurvivors: pAlive,
    damageToPlayer: dmg,
    income: { base, interest, streakBonus, winBonus, mimicBonus, total },
    itemsFound, scoreDelta, ladderScoreAfter: r.mode === 'ladder' ? r.ladderScore : undefined,
  };

  if (r.hp <= 0) {
    r.phase = 'gameover';
    return;
  }
  r.phase = 'reward';
}

export function advanceBattle(r: ACRunState, seconds: number): void {
  if (r.phase !== 'battle' || !r.battle) return;
  const ticks = Math.min(60 * 90, Math.ceil(seconds * 60));
  for (let i = 0; i < ticks; i++) {
    stepBattle(r, 1 / 60);
    if (r.phase !== 'battle') break;
  }
}

export function nextRoundPrep(r: ACRunState): void {
  if (r.phase !== 'reward') return;
  if (r.mode === 'puzzle') return;

  // 战役通关第 10 关后进入胜利页，由 UI 选择继续无尽则设 endlessAfterWin=true 再调本函数
  const stageWin = !!r.lastBattleSummary?.win;
  if (r.mode === 'campaign' && r.round >= CAMPAIGN_STAGES.length && stageWin && !r.endlessAfterWin) {
    r.phase = 'victory';
    return;
  }

  // 第 10 幕终幕首领：击败即通关；若未击败但血量尚存，则留在终幕整备后再战（消耗剩余 HP 换登顶机会）
  if (r.mode === 'campaign' && r.round === CAMPAIGN_STAGES.length && !stageWin && r.hp > 0) {
    r.phase = 'prep';
    r.battle = null;
    r.lastBattleSummary = null;
    if (r.shopLocked) r.shopLocked = false;
    else rollShop(r, false);
    prepareOpponentPreview(r);
    pushLog(r, '终幕再战：首领仍未倒下！利用剩余生命与刷新后的商店做最后冲刺吧！');
    return;
  }

  r.round += 1;
  r.phase = 'prep';
  r.battle = null;
  r.lastBattleSummary = null;
  if (r.checkCharges < 2 && r.round % 3 === 1) r.checkCharges += 1;

  // 自动刷新商店（若锁定则保留锁定的卡并解除锁定）
  if (r.shopLocked) r.shopLocked = false;
  else rollShop(r, false);
  prepareOpponentPreview(r);
}
