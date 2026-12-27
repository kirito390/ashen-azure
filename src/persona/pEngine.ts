// 《影时回廊》纯逻辑战斗与爬塔引擎（无 DOM / localStorage 依赖，可在 Node 直接仿真）
import {
  CHAR_MAP, PSKILLS, PERSONA_MAP, PENEMIES, ELEMENTS, P_ITEMS, P_CHAPTERS,
} from './pData';
import type { PElement, AffinityMap, PSkill, PMapNode } from './pData';
import type { PSave } from './pSave';

export interface PUnit {
  uid: number;
  side: 'ally' | 'enemy';
  charId?: string;
  enemyId?: string;
  name: string;
  color: string;
  kind: string;
  bossArt?: string;
  hp: number; maxHp: number;
  mp: number; maxMp: number;
  atk: number; mag: number; ag: number;
  shield: number;
  alive: boolean;
  escaped: boolean;
  down: boolean;
  dizzy: boolean;
  guard: boolean;
  buffs: { atk: number; def: number };
  charged: 'none' | 'phys' | 'mag';
  bossCharge: string;
  bossPhase: number;
  bossActCount: number;
  extraActUsed: boolean;
  affinity: AffinityMap;
  known: Record<PElement, boolean>;
  personaId?: string;
  skills: string[];
  theurgy: number;
  isBoss?: boolean;
  specialNote?: string;
}

export type PEventKind =
  | 'skillCast' | 'hit' | 'heal' | 'down' | 'onemore' | 'shift' | 'swap' | 'guard'
  | 'buff' | 'shield' | 'revive' | 'cure' | 'analyze' | 'charge' | 'bossCharge'
  | 'interrupt' | 'phaseChange' | 'followup' | 'guardian' | 'allout' | 'theurgy'
  | 'item' | 'escape' | 'victory' | 'defeat' | 'turnStart' | 'info' | 'recover';

export interface PEvent {
  kind: PEventKind;
  text: string;
  actorUid?: number;
  targetUid?: number;
  amount?: number;
  ele?: PElement | 'support';
  skillId?: string;
  skillName?: string;
  tag?: 'WEAK' | 'CRIT' | 'RESIST' | 'NULL' | 'DRAIN' | 'REPEL' | 'ALMIGHTY' | 'GUARD';
}

export type PAction =
  | { type: 'skill'; skillId: string; targetUid?: number }
  | { type: 'personaSwap'; personaId: string }
  | { type: 'item'; itemId: string; targetUid?: number }
  | { type: 'guard' }
  | { type: 'theurgy'; targetUid?: number }
  | { type: 'allout' }
  | { type: 'shift'; targetUid: number };

export interface PBattleConfig {
  chapterDay: number;
  nodeType: string;
  seed: number;
  enemyIds: string[];
  elite?: boolean;
  save: PSave;
  partyVitals?: Record<string, { hp: number; mp: number }>;
  blessings?: string[];
}

export interface PBattleState {
  chapterDay: number;
  nodeType: string;
  seed: number;
  rngState: number;
  turn: number;
  partyIds: string[];
  partyLevel: number;
  extraSkills: Record<string, string[]>;
  units: PUnit[];
  activeActorUid: number | null;
  turnQueue: number[]; // 尚未完成正常行动的我方 uid，队首即当前行动者
  phase: 'playerTurn' | 'victory' | 'defeat';
  oneMore: boolean;
  oneMoreChain: number;
  swappedThisTurn: boolean;
  guardBoost: number;
  shiftBoostUid: number | null;
  guardianUsed: Record<string, boolean>;
  strengthReviveUsed: boolean;
  blessings: string[];
  itemBag: Record<string, number>;
  foolLoadout: string[];
  socialLevels: Record<string, number>;
  log: string[];
  events: PEvent[];
  statsDelta: { oneMores: number; allOuts: number; weaknessesHit: number; kills: number };
  goldReward: number;
  expReward: number;
  nextUid: number;
}

function rand(state: { rngState: number }): number {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function emptyKnown(): Record<PElement, boolean> {
  return { phys: false, fire: false, ice: false, elec: false, wind: false, light: false, dark: false, almighty: true };
}

function eleName(ele: PElement): string {
  return ELEMENTS.find((e) => e.id === ele)?.name || ele;
}

export function charBaseStats(charId: string, level: number, save: PSave, blessings: string[]) {
  const c = CHAR_MAP[charId];
  const lvScale = 1 + (level - 4) * 0.062;
  const mapleLv = save.team.includes('maple') ? (save.social.maple?.level || 1) : 1;
  let maxHp = Math.round(c.baseHp * lvScale * (1 + (mapleLv - 1) * 0.04));
  if (blessings.includes('bl_strength')) maxHp = Math.round(maxHp * 1.18);
  const maxMp = Math.round(c.baseMp * (1 + (level - 4) * 0.04));
  let atk = Math.round(38 * lvScale);
  let mag = Math.round(38 * lvScale);
  if (charId === 'will') { atk += Math.round(14 * lvScale); mag -= 8; }
  if (charId === 'maple') { atk += Math.round(6 * lvScale); maxHp = Math.round(maxHp * 1.06); }
  if (charId === 'fern') { atk += Math.round(6 * lvScale); mag += Math.round(6 * lvScale); }
  if (charId === 'frieren' || charId === 'megumin' || charId === 'roxy' || charId === 'elfaria') { mag += Math.round(13 * lvScale); atk -= 8; }
  return { maxHp, maxMp, atk, mag, ag: c.ag };
}

export function elainaPersonaStats(personaId: string, level: number, extraSkills: Record<string, string[]> = {}): { atk: number; mag: number; skills: string[] } {
  const p = PERSONA_MAP[personaId] || PERSONA_MAP.p_fool;
  const lvScale = 1 + (level - 4) * 0.058;
  const atk = Math.round((24 + p.stats.st * 1.05) * lvScale);
  const mag = Math.round((22 + p.stats.ma * 1.25) * lvScale);
  const skills = [...p.skills];
  for (const s of extraSkills[personaId] || []) {
    if (!skills.includes(s)) skills.push(s);
  }
  return { atk, mag, skills: skills.slice(0, 8) };
}

function makeAlly(state: PBattleState, charId: string, save: PSave, vitals?: { hp: number; mp: number }): PUnit {
  const c = CHAR_MAP[charId];
  const base = charBaseStats(charId, save.partyLevel, save, state.blessings);
  const pid = c.wildCard ? (state.foolLoadout[0] || 'p_fool') : undefined;
  const eps = pid ? elainaPersonaStats(pid, save.partyLevel, save.personaExtraSkills) : undefined;
  const u: PUnit = {
    uid: state.nextUid++,
    side: 'ally',
    charId,
    name: c.name,
    color: c.color,
    kind: 'ally',
    hp: base.maxHp,
    maxHp: base.maxHp,
    mp: base.maxMp,
    maxMp: base.maxMp,
    atk: eps ? eps.atk : base.atk,
    mag: eps ? eps.mag : base.mag,
    ag: base.ag,
    shield: 0,
    alive: true,
    escaped: false,
    down: false,
    dizzy: false,
    guard: false,
    buffs: { atk: 0, def: 0 },
    charged: 'none',
    bossCharge: '',
    bossPhase: 1,
    bossActCount: 0,
    extraActUsed: false,
    affinity: c.wildCard && pid ? { ...PERSONA_MAP[pid].affinity } : { ...(c.fixedAffinity || {}) },
    known: emptyKnown(),
    skills: eps ? eps.skills : [...(c.fixedSkills || ['slash'])],
    theurgy: 20,
    personaId: pid,
  };
  const elfLv = state.socialLevels.elfaria || 1;
  if (elfLv > 1 && save.team.includes('elfaria')) u.mp = Math.min(u.maxMp, u.mp + Math.round(u.maxMp * (elfLv - 1) * 0.04));
  if (vitals) {
    if (vitals.hp <= 0) { u.hp = 0; u.alive = false; }
    else {
      u.hp = Math.max(1, Math.min(u.maxHp, Math.round(vitals.hp)));
      u.mp = Math.max(0, Math.min(u.maxMp, Math.round(vitals.mp)));
    }
  }
  return u;
}

function makeEnemy(state: PBattleState, enemyId: string, elite: boolean, idx: number): PUnit {
  const e = PENEMIES[enemyId] || PENEMIES.e_slime;
  const mult = (elite ? 1.28 : 1) * (1 + (state.chapterDay - 1) * 0.12);
  const hp = Math.round(e.hp * mult);
  return {
    uid: state.nextUid++,
    side: 'enemy',
    enemyId,
    name: e.name,
    color: e.color,
    kind: e.kind,
    bossArt: e.bossArt,
    hp,
    maxHp: hp,
    mp: e.mp,
    maxMp: e.mp,
    atk: Math.round(e.atk * (elite ? 1.2 : 1) * (1 + (state.chapterDay - 1) * 0.1)),
    mag: Math.round(e.mag * (elite ? 1.2 : 1) * (1 + (state.chapterDay - 1) * 0.1)),
    ag: e.ag,
    shield: 0,
    alive: true,
    escaped: false,
    down: false,
    dizzy: false,
    guard: false,
    buffs: { atk: 0, def: 0 },
    charged: 'none',
    bossCharge: '',
    bossPhase: 1,
    bossActCount: 0,
    extraActUsed: false,
    affinity: { ...e.affinity },
    known: emptyKnown(),
    skills: [...e.skills],
    theurgy: 0,
    isBoss: e.isBoss,
    specialNote: e.specialNote,
  };
}

export function createBattle(cfg: PBattleConfig): PBattleState {
  const state: PBattleState = {
    chapterDay: cfg.chapterDay,
    nodeType: cfg.nodeType,
    seed: cfg.seed >>> 0,
    rngState: (cfg.seed >>> 0) || 12345,
    turn: 1,
    partyIds: ['elaina', ...cfg.save.team.slice(0, 3)],
    partyLevel: cfg.save.partyLevel,
    extraSkills: { ...cfg.save.personaExtraSkills },
    units: [],
    activeActorUid: null,
    turnQueue: [],
    phase: 'playerTurn',
    oneMore: false,
    oneMoreChain: 0,
    swappedThisTurn: false,
    guardBoost: 0,
    shiftBoostUid: null,
    guardianUsed: {},
    strengthReviveUsed: false,
    blessings: [...(cfg.blessings || [])],
    itemBag: { ...cfg.save.items },
    foolLoadout: [...cfg.save.foolLoadout],
    socialLevels: Object.fromEntries(Object.entries(cfg.save.social).map(([k, v]) => [k, v.level])),
    log: [],
    events: [],
    statsDelta: { oneMores: 0, allOuts: 0, weaknessesHit: 0, kills: 0 },
    goldReward: 0,
    expReward: 0,
    nextUid: 1,
  };
  const partyIds = ['elaina', ...cfg.save.team.slice(0, 3)];
  for (const id of partyIds) {
    state.units.push(makeAlly(state, id, cfg.save, cfg.partyVitals?.[id]));
  }
  cfg.enemyIds.forEach((eid, i) => {
    state.units.push(makeEnemy(state, eid, !!cfg.elite, i));
  });
  const hasFrieren = state.units.some((u) => u.side === 'ally' && u.charId === 'frieren' && u.alive);
  for (const e of enemiesOf(state)) {
    const entries = Object.entries(e.affinity) as [PElement, string][];
    const weaks = entries.filter(([, v]) => v === 'weak').map(([k]) => k);
    const others = entries.filter(([, v]) => v !== 'weak').map(([k]) => k);
    const reveal: PElement[] = state.blessings.includes('bl_hermit') ? [...weaks] : [];
    if (hasFrieren) {
      for (const w of weaks) if (!reveal.includes(w)) reveal.push(w);
      let idx = 0;
      while (reveal.length < 2 && idx < others.length) {
        if (!reveal.includes(others[idx])) reveal.push(others[idx]);
        idx++;
      }
    }
    for (const k of reveal) e.known[k] = true;
  }
  startRoundInternal(state, true);
  pushLogOnly(state, `遭遇 ${livingEnemies(state).map((e) => e.name).join('、')}！`);
  return state;
}

function pushLogOnly(state: PBattleState, text: string): void {
  state.log.push(text);
  if (state.log.length > 90) state.log.shift();
}

function pushEv(state: PBattleState, ev: PEvent): void {
  state.events.push(ev);
  if (ev.text) pushLogOnly(state, ev.text);
}

export function alliesOf(state: PBattleState): PUnit[] {
  return state.units.filter((u) => u.side === 'ally');
}
export function enemiesOf(state: PBattleState): PUnit[] {
  return state.units.filter((u) => u.side === 'enemy');
}
export function livingEnemies(state: PBattleState): PUnit[] {
  return state.units.filter((u) => u.side === 'enemy' && u.alive && !u.escaped);
}
export function livingAllies(state: PBattleState): PUnit[] {
  return state.units.filter((u) => u.side === 'ally' && u.alive);
}
export function unitByUid(state: PBattleState, uid: number | null | undefined): PUnit | undefined {
  if (uid == null) return undefined;
  return state.units.find((u) => u.uid === uid);
}
export function activeActor(state: PBattleState): PUnit | undefined {
  const u = unitByUid(state, state.activeActorUid);
  if (u && u.alive) return u;
  return livingAllies(state).find((a) => !a.dizzy);
}
export function allFoesDown(state: PBattleState): boolean {
  const foes = livingEnemies(state);
  return foes.length > 0 && foes.every((f) => f.down || f.dizzy);
}

export function canAffordSkill(u: PUnit, sk: PSkill): { ok: boolean; reason?: string } {
  if (sk.costType === 'mp' && u.mp < sk.cost) return { ok: false, reason: `MP 不足（需 ${sk.cost}）` };
  if (sk.costType === 'hp') {
    const hpCost = hpSkillCost(u, sk);
    if (u.hp <= hpCost) return { ok: false, reason: 'HP 不足（消耗生命类技能需保留至少 1 HP）' };
  }
  return { ok: true };
}

function hpSkillCost(u: PUnit, sk: PSkill): number {
  return Math.max(1, Math.round(((u.maxHp * sk.cost) / 100) * (u.charId === 'will' ? 0.65 : 1)));
}

function hasBlessing(state: PBattleState, id: string): boolean {
  return state.blessings.includes(id);
}

function healBonus(state: PBattleState, actor: PUnit): number {
  let m = 1 + (state.socialLevels.roxy || 1) * 0.05;
  if (hasBlessing(state, 'bl_lovers')) m += 0.3;
  if (actor.charId === 'roxy') m += 0.2;
  return m;
}

// ---------------- 承伤与守护 ----------------
function dealRaw(u: PUnit, dmg: number): number {
  const nominal = Math.max(0, Math.round(dmg));
  let remain = nominal;
  if (u.shield > 0) {
    const absorbed = Math.min(u.shield, remain);
    u.shield -= absorbed;
    remain -= absorbed;
  }
  u.hp = Math.max(0, u.hp - remain);
  if (u.hp <= 0) {
    u.hp = 0;
    u.alive = false;
    u.down = false;
    u.dizzy = false;
    u.shield = 0;
  }
  return nominal;
}

function tryGuardianSave(state: PBattleState, target: PUnit, ele: PElement | 'support'): boolean {
  const order: { id: string; keepRatio: number; minEle?: (e: PElement | 'support') => boolean; counter?: boolean; label: string }[] = [
    { id: 'frieren', keepRatio: 0.02, label: '芙莉莲展开千年防护障壁挡下了致命一击' },
    { id: 'roxy', keepRatio: 0.25, label: '洛琪希释放紧急圣水治愈，保住了队友的生命' },
    { id: 'will', keepRatio: 0.02, counter: true, label: '威尔「剑助护主」拔剑挡下攻击' },
    { id: 'fern', keepRatio: 0.02, counter: true, label: '菲伦精准魔弹击落了敌人的攻击' },
    { id: 'elfaria', keepRatio: 0.02, minEle: (e) => e !== 'phys', label: '爱尔法莉亚展开绝对零度冰壁挡下魔法' },
  ];
  for (const g of order) {
    if (g.minEle && !g.minEle(ele)) continue;
    if ((state.socialLevels[g.id] || 1) < 3) continue;
    if (state.guardianUsed[g.id]) continue;
    const gUnit = livingAllies(state).find((a) => a.charId === g.id && a.uid !== target.uid);
    if (!gUnit) continue;
    state.guardianUsed[g.id] = true;
    target.hp = Math.max(1, Math.round(target.maxHp * g.keepRatio));
    target.shield = 0;
    target.alive = true;
    gUnit.hp = Math.max(1, gUnit.hp - Math.round(gUnit.maxHp * 0.08));
    pushEv(state, { kind: 'guardian', text: `【羁绊守护】${g.label}！（${target.name} 幸存）`, actorUid: gUnit.uid, targetUid: target.uid });
    if (g.counter) {
      const attacker = livingEnemies(state)[0];
      if (attacker) {
        const d = dealRaw(attacker, 95);
        pushEv(state, { kind: 'followup', text: `${gUnit.name} 立刻反击，对 ${attacker.name} 造成 ${d} 伤害！`, actorUid: gUnit.uid, targetUid: attacker.uid, amount: d });
        if (!attacker.alive) state.statsDelta.kills += 1;
        else if (attacker.isBoss) checkBossPhaseOnDamage(state, attacker);
      }
    }
    return true;
  }
  if (hasBlessing(state, 'bl_strength') && !state.strengthReviveUsed) {
    state.strengthReviveUsed = true;
    target.hp = 1;
    target.alive = true;
    target.shield = 0;
    pushEv(state, { kind: 'guardian', text: `【刚毅的狮心】塔罗祝福生效，${target.name} 在致命伤下保住了 1 HP！`, targetUid: target.uid });
    return true;
  }
  return false;
}

function applyDamageToUnit(state: PBattleState, target: PUnit, dmg: number, ele: PElement | 'support'): { nominal: number; saved: boolean } {
  if (target.side === 'enemy') {
    const nominal = dealRaw(target, dmg);
    return { nominal, saved: false };
  }
  const afterShield = Math.max(0, dmg - target.shield);
  if (afterShield >= target.hp) {
    if (tryGuardianSave(state, target, ele)) {
      return { nominal: 0, saved: true };
    }
  }
  const nominal = dealRaw(target, dmg);
  return { nominal, saved: false };
}

function checkBossPhaseOnDamage(state: PBattleState, boss: PUnit): void {
  if (!boss.isBoss || !boss.alive) return;
  const ratio = boss.hp / boss.maxHp;
  if (boss.enemyId === 'b_aurum') {
    if (boss.bossPhase === 1 && ratio <= 0.5) {
      boss.bossPhase = 2;
      boss.affinity = { wind: 'weak', dark: 'resist', light: 'resist', fire: 'resist' };
      for (const k of Object.keys(boss.known) as PElement[]) boss.known[k] = false;
      boss.known.wind = true;
      boss.buffs.atk += 20;
      pushEv(state, { kind: 'phaseChange', text: `【阶段转换】${boss.name} 展开「黄金领域」！弱点变为【疾风】，自身攻击提升 20%！`, targetUid: boss.uid });
    }
  } else if (boss.enemyId === 'b_nyx') {
    if (boss.bossPhase === 1 && ratio <= 0.65) {
      boss.bossPhase = 2;
      boss.affinity = { ice: 'weak', dark: 'drain', light: 'resist' };
      for (const k of Object.keys(boss.known) as PElement[]) boss.known[k] = false;
      boss.known.ice = true;
      pushEv(state, { kind: 'phaseChange', text: `【第二形态 · 永冻冥府】${boss.name} 的弱点变为【冰冻】！`, targetUid: boss.uid });
    } else if (boss.bossPhase === 2 && ratio <= 0.32) {
      boss.bossPhase = 3;
      boss.affinity = { phys: 'weak', dark: 'drain', light: 'resist', ice: 'resist' };
      for (const k of Object.keys(boss.known) as PElement[]) boss.known[k] = false;
      boss.known.phys = true;
      boss.buffs.atk += 25;
      pushEv(state, { kind: 'phaseChange', text: `【最终狂暴 · 血月坠落】${boss.name} 的弱点变为【物理】！用物理斩击终结它！`, targetUid: boss.uid });
    }
  }
}

function checkEndStates(state: PBattleState): boolean {
  if (state.phase === 'victory' || state.phase === 'defeat') return true;
  if (livingEnemies(state).length === 0) {
    state.phase = 'victory';
    let gold = 0;
    let exp = 0;
    for (const u of enemiesOf(state)) {
      const spec = u.enemyId ? PENEMIES[u.enemyId] : undefined;
      if (!spec || u.escaped) continue;
      if (spec.kind === 'treasure') gold += 150;
      else if (spec.isBoss) gold += 320;
      else gold += 45;
      exp += spec.isBoss ? 250 : 58;
    }
    if (state.nodeType === 'elite') { gold = Math.round(gold * 1.5); exp = Math.round(exp * 1.35); }
    if (hasBlessing(state, 'bl_wheel')) gold = Math.round(gold * 1.25);
    if (hasBlessing(state, 'bl_star')) exp = Math.round(exp * 1.2);
    state.goldReward = gold;
    state.expReward = exp;
    state.oneMore = false;
    pushEv(state, { kind: 'victory', text: `战斗胜利！获得 ${exp} EXP、${gold} G`, amount: gold });
    return true;
  }
  if (livingAllies(state).length === 0) {
    state.phase = 'defeat';
    state.oneMore = false;
    pushEv(state, { kind: 'defeat', text: '小队全员倒下了……影之时间仍在流动。' });
    return true;
  }
  return false;
}

// ---------------- 攻击核心 ----------------
interface HitResult {
  newlyDown: boolean;
  tag?: PEvent['tag'];
}

function strikeTarget(
  state: PBattleState,
  actor: PUnit,
  sk: PSkill,
  target: PUnit,
  opts: { ignoreAffinity?: boolean; multScale?: number; noDown?: boolean; isFollowUp?: boolean } = {},
): HitResult {
  const ignoreAff = !!opts.ignoreAffinity;
  const ele: PElement = ignoreAff || sk.ele === 'support' ? 'almighty' : (sk.ele as PElement);
  if (ele !== 'almighty' && actor.side === 'ally') target.known[ele] = true;

  const isPhys = ele === 'phys';
  const affType: string = ignoreAff || ele === 'almighty' ? 'normal' : (target.affinity[ele] || 'normal');

  // 充能/专注
  let chargeMult = 1;
  if (actor.charged !== 'none' && ((actor.charged === 'phys' && isPhys) || (actor.charged === 'mag' && !isPhys))) {
    chargeMult = 2.5;
    actor.charged = 'none';
  }

  const critChance =
    (sk.crit || 0) +
    (actor.charId === 'fern' && isPhys ? 0.1 : 0) +
    (actor.charId === 'will' && isPhys ? 0.14 : 0) +
    (state.partyIds.includes('fern') ? ((state.socialLevels.fern || 1) - 1) * 0.015 : 0) +
    (isPhys && hasBlessing(state, 'bl_chariot') ? 0.08 : 0) +
    (hasBlessing(state, 'bl_wheel') ? 0.12 : 0);
  const isCrit = !target.guard && (isPhys || (sk.crit || 0) > 0) && affType !== 'drain' && affType !== 'repel' && affType !== 'null' && rand(state) < critChance;
  const wasDownOrDizzyBefore = target.down || target.dizzy;

  const stat = isPhys ? actor.atk : actor.mag;
  const statFactor = actor.side === 'enemy' ? stat / 48 : stat / 44;
  const atkBuff = 1 + actor.buffs.atk / 100;
  const defBuff = target.buffs.def >= 0 ? 1 - Math.min(50, target.buffs.def) / 100 : 1 + Math.min(40, -target.buffs.def) / 100;
  const shiftMult = state.shiftBoostUid === actor.uid ? 1.25 : 1;

  let blessMult = 1;
  if (actor.side === 'ally') {
    if (ele === 'fire' && hasBlessing(state, 'bl_magician')) blessMult += 0.22;
    if (ele === 'ice' && hasBlessing(state, 'bl_priestess')) blessMult += 0.22;
    if (ele === 'phys' && hasBlessing(state, 'bl_chariot')) blessMult += 0.22;
    if ((ele === 'wind' || ele === 'elec') && hasBlessing(state, 'bl_star')) blessMult += 0.2;
    if (ele === 'dark' && hasBlessing(state, 'bl_death')) blessMult += 0.25;
    if (ele === 'light' && hasBlessing(state, 'bl_sun')) blessMult += 0.25;
    if (hasBlessing(state, 'bl_fool')) blessMult += 0.12;
    if (ele === 'fire' && state.partyIds.includes('megumin')) blessMult += (state.socialLevels.megumin || 1) * 0.05;
    if (isPhys && state.partyIds.includes('will')) blessMult += (state.socialLevels.will || 1) * 0.04;
    if (!isPhys && ele !== 'almighty' && state.partyIds.includes('frieren')) blessMult += (state.socialLevels.frieren || 1) * 0.03;
    if (actor.charId === 'megumin' && ele === 'fire') blessMult += 0.25;
    if (actor.charId === 'elfaria' && ele === 'ice') blessMult += 0.2;
    if (actor.charId === 'frieren' && target.side === 'enemy') blessMult += 0.1;
    if (state.oneMore && actor.uid === state.activeActorUid && hasBlessing(state, 'bl_fool')) blessMult += 0.15;
  }
  const downTargetMult = target.down && actor.side === 'ally' && hasBlessing(state, 'bl_justice') ? 1.35 : 1;
  const baseRaw = sk.power * statFactor * atkBuff * chargeMult * shiftMult * blessMult * downTargetMult;

  if (!ignoreAff && ele !== 'almighty') {
    if (affType === 'null') {
      pushEv(state, { kind: 'hit', text: `${target.name} 对${eleName(ele)}【无效 NULL】！`, actorUid: actor.uid, targetUid: target.uid, amount: 0, ele, skillName: sk.name, tag: 'NULL' });
      return { newlyDown: false, tag: 'NULL' };
    }
    if (affType === 'drain') {
      const healAmt = Math.max(20, Math.round(baseRaw * 0.85));
      target.hp = Math.min(target.maxHp, target.hp + healAmt);
      pushEv(state, { kind: 'hit', text: `${target.name}【吸收 DRAIN】了${eleName(ele)}，反而回复 ${healAmt} HP！`, actorUid: actor.uid, targetUid: target.uid, amount: healAmt, ele, skillName: sk.name, tag: 'DRAIN' });
      return { newlyDown: false, tag: 'DRAIN' };
    }
    if (affType === 'repel') {
      const refDmg = Math.max(5, Math.round(baseRaw * 0.95));
      pushEv(state, { kind: 'hit', text: `${target.name}【反射 REPEL】！${actor.name} 被自己的攻击反弹，受到 ${refDmg} 伤害！`, actorUid: target.uid, targetUid: actor.uid, amount: refDmg, ele, skillName: sk.name, tag: 'REPEL' });
      applyDamageToUnit(state, actor, refDmg, ele);
      if (!actor.alive) checkEndStates(state);
      return { newlyDown: false, tag: 'REPEL' };
    }
  }

  let affMult = 1;
  let tag: PEvent['tag'] = ele === 'almighty' ? 'ALMIGHTY' : undefined;
  let canDown = false;
  if (!ignoreAff && ele !== 'almighty') {
    if (affType === 'resist') {
      if (isCrit) { affMult = 1; tag = 'CRIT'; }
      else { affMult = 0.5; tag = 'RESIST'; }
    } else if (affType === 'weak') {
      if (target.guard) { affMult = 0.6; tag = 'GUARD'; }
      else { affMult = 1.5; tag = 'WEAK'; canDown = true; }
    }
  }
  if (isCrit && !target.guard) {
    if (tag !== 'WEAK') tag = 'CRIT';
    canDown = true;
  }

  const guardMult = target.guard ? 0.35 : 1;
  const smokeMult = target.side === 'ally' ? 1 - state.guardBoost / 100 : 1;
  const mapleSelf = target.charId === 'maple' ? 0.75 : 1;
  const defScale = target.isBoss ? 1 / (1 + 24 / 150) : target.side === 'ally' ? 1 / (1 + 20 / 140) : 1 / (1 + 15 / 150);
  const variance = 0.95 + rand(state) * 0.1;
  const dmg = Math.max(1, Math.round(baseRaw * affMult * defBuff * guardMult * smokeMult * mapleSelf * defScale * variance * (opts.multScale || 1)));

  // 梅普露被动：低于 30% HP 的队友受到非自身攻击时被梅普露挡下
  let finalTarget = target;
  if (target.side === 'ally' && target.charId !== 'maple' && actor.uid !== target.uid && target.hp / target.maxHp < 0.3) {
    const maple = livingAllies(state).find((a) => a.charId === 'maple' && a.uid !== target.uid);
    if (maple && rand(state) < 0.35) {
      finalTarget = maple;
      pushEv(state, { kind: 'guardian', text: `梅普露「献身慈爱」替 ${target.name} 挡下攻击！`, actorUid: maple.uid, targetUid: target.uid });
    }
  }

  const { nominal, saved } = applyDamageToUnit(state, finalTarget, dmg, ele);
  if (actor.side === 'ally') {
    const gainMult = hasBlessing(state, 'bl_sun') ? 1.3 : 1;
    actor.theurgy = Math.min(100, actor.theurgy + (18 + (tag === 'WEAK' ? 12 : 0)) * gainMult);
  }
  if (finalTarget.side === 'ally' && finalTarget.alive && !saved) {
    finalTarget.theurgy = Math.min(100, finalTarget.theurgy + 10);
  }

  if (!saved) {
    const extraText =
      finalTarget.uid !== target.uid ? `（由 ${finalTarget.name} 承受）` :
      tag === 'WEAK' ? '（WEAK 弱点！）' :
      tag === 'CRIT' ? '（CRITICAL 暴击！）' :
      tag === 'RESIST' ? '（RESIST 耐性减半）' :
      tag === 'GUARD' ? '（对方防御中，未击倒）' : '';
    pushEv(state, {
      kind: 'hit',
      text: `${sk.name} 命中 ${finalTarget.name}，造成 ${nominal} 点伤害${extraText}`,
      actorUid: actor.uid,
      targetUid: finalTarget.uid,
      amount: nominal,
      ele,
      skillName: sk.name,
      tag,
    });
  }

  let newlyDown = false;
  if (!opts.noDown && !saved && canDown && !opts.isFollowUp && !wasDownOrDizzyBefore) {
    if (!target.alive) {
      // 弱点/暴击一击直接击杀：原作 P3 规则照样获得 1 More 连锁资格！
      if (actor.side === 'ally') newlyDown = true;
      pushEv(state, { kind: 'down', text: `${target.name} 被弱点一击毙命（BREAK！）`, targetUid: target.uid, actorUid: actor.uid });
      if (actor.side === 'ally' && tag === 'WEAK') state.statsDelta.weaknessesHit += 1;
    } else if (!target.down && !target.dizzy) {
      target.down = true;
      newlyDown = true;
      pushEv(state, { kind: 'down', text: `${target.name} 倒地了（DOWN）！`, targetUid: target.uid, actorUid: actor.uid });
      if (actor.side === 'ally' && tag === 'WEAK') state.statsDelta.weaknessesHit += 1;
      if (finalTarget.isBoss && finalTarget.bossCharge) {
        finalTarget.bossCharge = '';
        finalTarget.charged = 'none';
        finalTarget.down = false;
        finalTarget.dizzy = true;
        pushEv(state, { kind: 'interrupt', text: `【蓄力打断成功！】${finalTarget.name} 被弱点打倒并陷入【眩晕】，终结大招被打断！`, targetUid: finalTarget.uid, actorUid: actor.uid });
      }
    } else if (!finalTarget.dizzy && actor.side === 'ally' && rand(state) < 0.45) {
      finalTarget.dizzy = true;
      pushEv(state, { kind: 'down', text: `追打命中！${finalTarget.name} 陷入【眩晕 Dizzy】！`, targetUid: finalTarget.uid, actorUid: actor.uid });
    }
  }

  if (!finalTarget.alive) {
    if (actor.side === 'ally') {
      state.statsDelta.kills += 1;
      if (hasBlessing(state, 'bl_death')) {
        for (const a of livingAllies(state)) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.08));
      }
    }
  } else if (finalTarget.isBoss && finalTarget.side === 'enemy') {
    checkBossPhaseOnDamage(state, finalTarget);
  }
  return { newlyDown, tag };
}

// ---------------- 敌方 AI ----------------
function enemyActOnce(state: PBattleState, e: PUnit, allowExtra: boolean): void {
  if (!e.alive || e.escaped || checkEndStates(state)) return;
  const allies = livingAllies(state);
  const usable = e.skills.map((id) => PSKILLS[id]).filter((sk) => sk && sk.kind === 'attack' && e.mp >= (sk.costType === 'mp' ? sk.cost : 0));
  const pool = usable.length > 0 ? usable : [PSKILLS.slash];

  let bestSk = pool[0];
  let bestT = allies[0];
  let bestScore = -1;
  for (const sk of pool) {
    const ele: PElement = sk.ele === 'support' ? 'phys' : sk.ele;
    for (const a of allies) {
      let score = sk.power;
      if (sk.target === 'allEnemies') score = sk.power * allies.length * 0.82;
      const aff = a.affinity[ele] || 'normal';
      if (aff === 'weak' && !a.guard) score += 95;
      if (aff === 'resist') score -= 45;
      if (aff === 'null' || aff === 'drain' || aff === 'repel') score -= 999;
      score += rand(state) * 14;
      if (score > bestScore) { bestScore = score; bestSk = sk; bestT = a; }
    }
  }
  const sk = bestSk;
  if (sk.costType === 'mp') e.mp = Math.max(0, e.mp - sk.cost);
  pushEv(state, { kind: 'skillCast', text: `${e.name} 释放【${sk.name}】！`, actorUid: e.uid, skillName: sk.name, ele: sk.ele === 'support' ? 'phys' : sk.ele });

  const targets = sk.target === 'allEnemies' ? [...livingAllies(state)] : [bestT];
  let anyWeakDown = false;
  for (const t of targets) {
    if (!t.alive) continue;
    const res = strikeTarget(state, e, sk, t, { noDown: false });
    if (res.newlyDown) anyWeakDown = true;
    if (state.phase === 'defeat') return;
  }

  if (anyWeakDown && allowExtra && !e.extraActUsed && livingAllies(state).length > 0) {
    e.extraActUsed = true;
    pushEv(state, { kind: 'onemore', text: `${e.name} 抓住我方弱点触发了敌方 1 More！`, actorUid: e.uid });
    enemyActOnce(state, e, false);
  }
}

function endPlayerRound(state: PBattleState): void {
  if (state.phase !== 'playerTurn') return;
  state.oneMore = false;
  state.oneMoreChain = 0;
  state.shiftBoostUid = null;
  state.activeActorUid = null;
  state.turnQueue = [];

  const foes = livingEnemies(state).sort((a, b) => b.ag - a.ag);
  for (const e of foes) {
    if (!e.alive || e.escaped) continue;
    if (checkEndStates(state)) return;
    e.extraActUsed = false;
    e.guard = false;

    if (e.dizzy) {
      e.dizzy = false;
      e.down = false;
      pushEv(state, { kind: 'recover', text: `${e.name} 从眩晕中清醒，本回合无法行动！`, targetUid: e.uid });
      continue;
    }
    if (e.down) {
      e.down = false;
      pushEv(state, { kind: 'recover', text: `${e.name} 从倒地中爬起，本回合无法攻击！`, targetUid: e.uid });
      continue;
    }
    if (e.kind === 'treasure') {
      e.bossActCount += 1;
      if (e.bossActCount >= 2) {
        e.escaped = true;
        pushEv(state, { kind: 'escape', text: `${e.name} 化作金光逃走了！稀有宝魔要用火属性速杀！`, targetUid: e.uid });
        if (checkEndStates(state)) return;
        continue;
      }
    }
    if (e.isBoss) {
      if (e.bossCharge) {
        const label = e.bossCharge;
        e.bossCharge = '';
        e.charged = 'none';
        const ele: PElement = e.enemyId === 'b_mirror' ? 'ice' : e.enemyId === 'b_nyx' ? 'dark' : e.enemyId === 'b_aurum' ? 'light' : 'fire';
        pushEv(state, { kind: 'skillCast', text: `【${label}】${e.name} 释放终结技！`, actorUid: e.uid, skillName: label, ele });
        const allies = livingAllies(state);
        let aoeMult = 1;
        if ((state.socialLevels.maple || 1) >= 3 && allies.some((a) => a.charId === 'maple') && !state.guardianUsed.maple) {
          if (allies.filter((a) => a.hp / a.maxHp < 0.6).length >= 2 || allies.some((a) => a.hp / a.maxHp < 0.38)) {
            state.guardianUsed.maple = true;
            aoeMult = 0.5;
            pushEv(state, { kind: 'guardian', text: `【梅普露 Lv3 恶食守护】黑盾笼罩全队，全体大招伤害减半！`, actorUid: allies.find((a) => a.charId === 'maple')!.uid });
          }
        }
        const power = e.enemyId === 'b_nyx' ? 195 : e.enemyId === 'b_aurum' ? 182 : 172;
        const sk: PSkill = { id: 'boss_ult', name: label, ele, kind: 'attack', power, costType: 'none', cost: 0, target: 'allEnemies', desc: '', color: e.color };
        for (const a of allies) {
          if (!a.alive) continue;
          strikeTarget(state, e, sk, a, { multScale: aoeMult * 0.8, noDown: true });
        }
        e.bossActCount += 1;
        checkEndStates(state);
        continue;
      }
      e.bossActCount += 1;
      if (e.bossActCount % 3 === 0) {
        const label = e.enemyId === 'b_gula' ? '深渊暴食预告' : e.enemyId === 'b_mirror' ? '极寒镜界预告' : e.enemyId === 'b_aurum' ? '黄金天罚预告' : '永夜终结预告';
        e.bossCharge = label;
        e.charged = 'mag';
        pushEv(state, { kind: 'bossCharge', text: `【⚠ 危险预警】${e.name} 开始蓄力【${label}】！下回合将释放全屏毁灭大招——快打它的弱点使其倒地打断！`, targetUid: e.uid });
        continue;
      }
    }
    enemyActOnce(state, e, true);
    if (checkEndStates(state)) return;
  }

  if (checkEndStates(state)) return;
  startRoundInternal(state, false);
}

function startRoundInternal(state: PBattleState, first: boolean): void {
  if (!first) state.turn += 1;
  state.oneMore = false;
  state.oneMoreChain = 0;
  state.swappedThisTurn = false;
  state.guardBoost = 0;
  state.shiftBoostUid = null;
  state.phase = 'playerTurn';
  const queue: number[] = [];
  const skipped: string[] = [];
  for (const a of alliesOf(state)) {
    if (!a.alive) continue;
    a.guard = false;
    a.down = false;
    if (a.dizzy) {
      a.dizzy = false;
      skipped.push(a.name);
      continue;
    }
    if (!first && a.charId === 'elfaria') a.mp = Math.min(a.maxMp, a.mp + 6);
    queue.push(a.uid);
  }
  if (!first && hasBlessing(state, 'bl_priestess')) {
    for (const a of livingAllies(state)) a.mp = Math.min(a.maxMp, a.mp + 8);
  }
  if (!first && hasBlessing(state, 'bl_lovers')) {
    for (const a of livingAllies(state)) a.hp = Math.min(a.maxHp, a.hp + 30);
  }
  queue.sort((u1, u2) => {
    const a1 = unitByUid(state, u1)!;
    const a2 = unitByUid(state, u2)!;
    return a2.ag - a1.ag || a1.uid - a2.uid;
  });
  state.turnQueue = queue;
  state.activeActorUid = queue[0] || null;
  if (skipped.length > 0) {
    pushEv(state, { kind: 'recover', text: `${skipped.join('、')} 因眩晕跳过了本回合行动！` });
  }
  if (!first) {
    pushEv(state, { kind: 'turnStart', text: `—— 第 ${state.turn} 回合 · 我方行动 ——` });
  }
}

function insertTurnQueueByAg(state: PBattleState, uid: number): void {
  const u = unitByUid(state, uid);
  if (!u || !u.alive || u.dizzy || state.turnQueue.includes(uid)) return;
  let pos = state.turnQueue.length;
  for (let i = 1; i < state.turnQueue.length; i++) {
    const other = unitByUid(state, state.turnQueue[i]);
    if (other && u.ag >= other.ag) { pos = i; break; }
  }
  state.turnQueue.splice(pos, 0, uid);
}

function advanceNormalTurn(state: PBattleState, finishedUid: number): void {
  state.turnQueue = state.turnQueue.filter((id) => id !== finishedUid);
  state.turnQueue = state.turnQueue.filter((id) => {
    const u = unitByUid(state, id);
    return !!u && u.alive && !u.dizzy;
  });
  state.shiftBoostUid = null;
  state.oneMore = false;
  state.oneMoreChain = 0;
  if (state.turnQueue.length === 0) {
    endPlayerRound(state);
  } else {
    state.activeActorUid = state.turnQueue[0];
  }
}

// ---------------- 神通法 / 总攻击 / 追击 ----------------
function performAllOut(state: PBattleState): void {
  const allies = livingAllies(state);
  const foes = [...livingEnemies(state)];
  const avgAtk = allies.reduce((s, a) => s + Math.max(a.atk, a.mag), 0) / Math.max(1, allies.length);
  const countMult = 0.85 + allies.length * 0.18;
  let total = 0;
  pushEv(state, { kind: 'allout', text: `【ALL-OUT ATTACK 总攻击！】全员突击，不回头看爆炸！`, actorUid: allies[0]?.uid, amount: 0 });
  for (const f of foes) {
    const per = Math.round(avgAtk * 3.5 * countMult * (0.95 + rand(state) * 0.1) * (1 / (1 + 20 / 150)));
    total += dealRaw(f, per);
    f.down = false;
    f.dizzy = false;
    f.bossCharge = '';
    f.charged = 'none';
    if (!f.alive) state.statsDelta.kills += 1;
    else if (f.isBoss) checkBossPhaseOnDamage(state, f);
  }
  state.statsDelta.allOuts += 1;
  state.oneMore = false;
  state.oneMoreChain = 0;
  pushEv(state, { kind: 'allout', text: `总攻击结算：合计造成 ${total} 点万能伤害！敌人爬起，轮到敌方行动！`, amount: total });
}

function performTheurgy(state: PBattleState, actor: PUnit): void {
  const c = actor.charId ? CHAR_MAP[actor.charId] : undefined;
  const name = c ? c.theurgyName : '神通法';
  pushEv(state, { kind: 'theurgy', text: `【神通法发动】${name}！`, actorUid: actor.uid, skillName: name });
  for (const f of [...livingEnemies(state)]) {
    if (!f.alive) continue;
    let power = 225;
    let ele: PElement = 'almighty';
    let ignore = false;
    if (actor.charId === 'elaina') { power = 195; ele = 'wind'; ignore = true; }
    else if (actor.charId === 'frieren') { power = 235; ele = 'almighty'; ignore = true; }
    else if (actor.charId === 'fern') { power = 225; ele = 'light'; }
    else if (actor.charId === 'roxy') { power = 170; ele = 'ice'; }
    else if (actor.charId === 'megumin') { power = 305; ele = 'fire'; }
    else if (actor.charId === 'will') { power = 270; ele = 'phys'; ignore = true; }
    else if (actor.charId === 'maple') { power = 215; ele = 'phys'; ignore = true; }
    else if (actor.charId === 'elfaria') { power = 240; ele = 'ice'; }
    const fakeSkill: PSkill = { id: 'theurgy_tmp', name, ele, kind: 'attack', power, costType: 'none', cost: 0, target: 'allEnemies', desc: '', color: actor.color };
    strikeTarget(state, actor, fakeSkill, f, { ignoreAffinity: ignore, noDown: true });
    if (!f.alive) {
      state.statsDelta.kills += 1;
      if (actor.side === 'ally' && hasBlessing(state, 'bl_death')) {
        for (const a of livingAllies(state)) a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.08));
      }
    } else if (actor.charId === 'megumin' || actor.charId === 'elfaria') {
      f.buffs.def = Math.min(f.buffs.def, -20);
    }
  }
  if (actor.charId === 'elaina') for (const a of livingAllies(state)) a.buffs.atk += 20;
  if (actor.charId === 'roxy') for (const a of livingAllies(state)) a.hp = Math.min(a.maxHp, a.hp + 220);
  if (actor.charId === 'maple') for (const a of livingAllies(state)) a.shield += 90;
}

function triggerFollowUps(state: PBattleState, actor: PUnit, earnedOneMore: boolean): void {
  if (!earnedOneMore) return;
  const others = livingAllies(state).filter((a) => a.uid !== actor.uid && !a.down && !a.dizzy);
  for (const ally of others) {
    const socLv = state.socialLevels[ally.charId || ''] || 1;
    if (rand(state) < 0.08 + socLv * 0.04) {
      const target = livingEnemies(state).find((f) => !f.down && !f.dizzy) || livingEnemies(state)[0];
      if (!target) return;
      const knownWeak = (Object.entries(target.affinity) as [PElement, string][]).find(([k, v]) => v === 'weak' && target.known[k] && k !== 'almighty');
      const ele: PElement = knownWeak ? knownWeak[0] : 'phys';
      const fakeSkill: PSkill = { id: 'fu_tmp', name: '队友追击', ele, kind: 'attack', power: 52, costType: 'none', cost: 0, target: 'oneEnemy', desc: '', color: ally.color };
      pushEv(state, { kind: 'followup', text: `【队友追击 Follow-up】${ally.name} 默契补刀！`, actorUid: ally.uid, targetUid: target.uid });
      strikeTarget(state, ally, fakeSkill, target, { isFollowUp: true });
      return;
    }
  }
}

function resolveAllyTarget(state: PBattleState, uid: number | undefined, fallback: PUnit): PUnit {
  if (uid != null) {
    const t = unitByUid(state, uid);
    if (t && t.side === 'ally' && t.alive) return t;
  }
  return fallback;
}

// ---------------- 玩家行动主入口 ----------------
export function applyPlayerAction(state: PBattleState, action: PAction): { ok: boolean; reason?: string } {
  if (state.phase !== 'playerTurn') return { ok: false, reason: '当前不在我方行动阶段' };

  // 换面具：不消耗行动权
  if (action.type === 'personaSwap') {
    const elaina = livingAllies(state).find((a) => a.charId === 'elaina');
    const cur = activeActor(state);
    if (!elaina || !cur || cur.uid !== elaina.uid) return { ok: false, reason: '只有轮到伊蕾娜行动时才能切换她的人格面具' };
    if (state.swappedThisTurn) return { ok: false, reason: '每回合只能切换一次人格面具（下回合恢复）' };
    if (!state.foolLoadout.includes(action.personaId)) return { ok: false, reason: '该面具不在当前 4 个出战槽中' };
    const p = PERSONA_MAP[action.personaId];
    if (!p) return { ok: false, reason: '未知人格面具' };
    elaina.personaId = p.id;
    elaina.affinity = { ...p.affinity };
    const eps = elainaPersonaStats(p.id, state.partyLevel, state.extraSkills);
    elaina.atk = eps.atk;
    elaina.mag = eps.mag;
    elaina.skills = eps.skills;
    state.swappedThisTurn = true;
    pushEv(state, { kind: 'swap', text: `伊蕾娜切换人格面具 →【${p.name}】！（不消耗行动权，本回合已换）`, actorUid: elaina.uid });
    return { ok: true };
  }

  // 总攻击
  if (action.type === 'allout') {
    if (!allFoesDown(state)) return { ok: false, reason: '需要将场上所有存活敌人都打入【倒地 Down】或【眩晕 Dizzy】才能发动总攻击！' };
    performAllOut(state);
    if (checkEndStates(state)) return { ok: true };
    endPlayerRound(state);
    return { ok: true };
  }

  // Shift 接力：在 1 More 状态下将额外行动权交给队友（同时消耗被接力者自己的正常席位，实现提前行动）
  if (action.type === 'shift') {
    if (!state.oneMore) return { ok: false, reason: '只有在触发【1 More】后才能使用换人接力 Shift' };
    const cur = activeActor(state);
    const target = unitByUid(state, action.targetUid);
    if (!cur || !target || target.side !== 'ally' || !target.alive) return { ok: false, reason: '请选择存活的队友' };
    if (target.uid === cur.uid) return { ok: false, reason: '不能接力给自己，请直接继续行动' };
    if (target.down || target.dizzy) return { ok: false, reason: '该队友处于倒地/眩晕状态，无法接力' };
    // 当前角色让出额外行动（其自身席位本就被 1 More 保留在队首，先移除 cur 与 target 再把 target 放到队首）
    state.turnQueue = state.turnQueue.filter((id) => id !== cur.uid && id !== target.uid);
    state.turnQueue.unshift(target.uid);
    state.activeActorUid = target.uid;
    state.oneMore = false;
    state.shiftBoostUid = target.uid;
    target.mp = Math.min(target.maxMp, target.mp + 8);
    target.buffs.atk += 15;
    pushEv(state, { kind: 'shift', text: `【Shift 接力】${cur.name} 将行动机会交给 ${target.name}！攻击 +15%、回复 8 MP！`, actorUid: cur.uid, targetUid: target.uid });
    return { ok: true };
  }

  const actor = activeActor(state);
  if (!actor || actor.down || actor.dizzy) return { ok: false, reason: '当前角色无法行动' };
  state.shiftBoostUid = state.shiftBoostUid === actor.uid ? state.shiftBoostUid : null;
  // 若当前行动者是 Shift 受益人，本次行动保留 shiftBoostUid 直到结算完成
  const keepShiftBoost = state.shiftBoostUid;

  let earnedOneMore = false;

  if (action.type === 'guard') {
    actor.guard = true;
    actor.theurgy = Math.min(100, actor.theurgy + 12);
    pushEv(state, { kind: 'guard', text: `${actor.name} 摆出防御架势（本回合受伤降低 65%，免疫弱点倒地与暴击）`, actorUid: actor.uid });
  } else if (action.type === 'item') {
    const it = P_ITEMS.find((x) => x.id === action.itemId);
    if (!it) return { ok: false, reason: '道具不存在' };
    if ((state.itemBag[it.id] || 0) <= 0) return { ok: false, reason: '该道具数量不足' };
    let t = unitByUid(state, action.targetUid);
    if (it.effect === 'buffAll') t = actor;
    else if (!t || t.side !== 'ally') t = actor;
    if (it.effect === 'revive' && t.alive) return { ok: false, reason: '请选择已倒下的队友使用回魂石' };
    if (it.effect !== 'revive' && !t.alive) return { ok: false, reason: '该队友已倒下，请用回魂苏生石复活' };
    state.itemBag[it.id] -= 1;
    pushEv(state, { kind: 'item', text: `${actor.name} 使用了道具【${it.name}】`, actorUid: actor.uid, targetUid: t.uid, skillName: it.name });
    if (it.effect === 'heal') {
      const heal = Math.round(it.power * healBonus(state, actor));
      t.hp = Math.min(t.maxHp, t.hp + heal);
      pushEv(state, { kind: 'heal', text: `${t.name} 回复了 ${heal} HP`, targetUid: t.uid, amount: heal, ele: 'support' });
    } else if (it.effect === 'mp') {
      const mpHeal = Math.round(it.power * (hasBlessing(state, 'bl_hermit') ? 1.5 : 1));
      t.mp = Math.min(t.maxMp, t.mp + mpHeal);
      pushEv(state, { kind: 'heal', text: `${t.name} 回复了 ${mpHeal} MP`, targetUid: t.uid, amount: mpHeal, ele: 'support' });
    } else if (it.effect === 'revive') {
      t.alive = true;
      t.hp = Math.round(t.maxHp * (it.power / 100));
      t.down = false;
      t.dizzy = false;
      insertTurnQueueByAg(state, t.uid);
      pushEv(state, { kind: 'revive', text: `${t.name} 苏醒过来了！`, targetUid: t.uid, amount: t.hp });
    } else if (it.effect === 'cure') {
      t.down = false;
      t.dizzy = false;
      t.hp = Math.min(t.maxHp, t.hp + it.power);
      insertTurnQueueByAg(state, t.uid);
      pushEv(state, { kind: 'cure', text: `${t.name} 恢复清醒，本回合可以继续行动！`, targetUid: t.uid, amount: it.power });
    } else if (it.effect === 'buffAll') {
      state.guardBoost = it.power;
      pushEv(state, { kind: 'buff', text: `战略烟熏雾展开：本回合敌方全体伤害降低 ${it.power}%！`, actorUid: actor.uid });
    }
  } else if (action.type === 'theurgy') {
    if (actor.theurgy < 100) return { ok: false, reason: `神通量表尚未充满（当前 ${Math.floor(actor.theurgy)}%）` };
    actor.theurgy = 0;
    performTheurgy(state, actor);
  } else if (action.type === 'skill') {
    const sk = PSKILLS[action.skillId];
    if (!sk || !actor.skills.includes(sk.id)) return { ok: false, reason: '当前面具/角色未习得该技能' };
    const aff = canAffordSkill(actor, sk);
    if (!aff.ok) return { ok: false, reason: aff.reason };

    if (sk.costType === 'mp') {
      const mpCost = Math.max(1, Math.round(sk.cost * (hasBlessing(state, 'bl_hermit') ? 0.85 : 1)));
      actor.mp = Math.max(0, actor.mp - mpCost);
    } else if (sk.costType === 'hp') {
      actor.hp = Math.max(1, actor.hp - hpSkillCost(actor, sk));
    }

    if (sk.kind === 'attack') {
      pushEv(state, { kind: 'skillCast', text: `${actor.name} 释放【${sk.name}】！`, actorUid: actor.uid, skillId: sk.id, skillName: sk.name, ele: sk.ele === 'support' ? 'phys' : sk.ele });
      const foes = livingEnemies(state);
      let targets: PUnit[] = [];
      if (sk.target === 'allEnemies') targets = foes;
      else {
        let t = unitByUid(state, action.targetUid);
        if (!t || t.side !== 'enemy' || !t.alive || t.escaped) t = foes[0];
        if (!t) return { ok: false, reason: '没有可攻击的目标' };
        targets = [t];
      }
      let newDowns = 0;
      for (const t of targets) {
        if (!t.alive || t.escaped) continue;
        const res = strikeTarget(state, actor, sk, t);
        if (res.newlyDown) newDowns += 1;
        if (livingEnemies(state).length === 0) break;
      }
      if (sk.dispel) {
        for (const t of targets) if (t.alive) { t.buffs.atk = 0; t.buffs.def = 0; }
      }
      earnedOneMore = newDowns > 0 && state.oneMoreChain < 5 && livingEnemies(state).length > 0 && actor.alive;
    } else if (sk.kind === 'analyze') {
      let t = unitByUid(state, action.targetUid);
      if (!t || t.side !== 'enemy' || !t.alive) t = livingEnemies(state)[0];
      if (!t) return { ok: false, reason: '没有可解析的敌人' };
      for (const el of ELEMENTS) t.known[el.id] = true;
      pushEv(state, { kind: 'analyze', text: `【魔导解析】${t.name} 的全部弱点与抗性已完全揭示！`, actorUid: actor.uid, targetUid: t.uid });
    } else if (sk.kind === 'heal') {
      const targets = sk.target === 'allAllies' ? livingAllies(state) : [resolveAllyTarget(state, action.targetUid, actor)];
      for (const t of targets) {
        const heal = Math.round(sk.power * (1 + actor.mag / 120) * healBonus(state, actor));
        t.hp = Math.min(t.maxHp, t.hp + heal);
        pushEv(state, { kind: 'heal', text: `${actor.name} 用【${sk.name}】为 ${t.name} 回复 ${heal} HP`, actorUid: actor.uid, targetUid: t.uid, amount: heal, ele: 'support', skillName: sk.name });
      }
    } else if (sk.kind === 'revive') {
      let t = unitByUid(state, action.targetUid);
      if (!t || t.side !== 'ally' || t.alive) t = alliesOf(state).find((a) => !a.alive);
      if (!t || t.alive) return { ok: false, reason: '没有需要复活的队友' };
      t.alive = true;
      t.hp = Math.max(1, Math.round(t.maxHp * sk.power / 100));
      t.down = false;
      t.dizzy = false;
      insertTurnQueueByAg(state, t.uid);
      pushEv(state, { kind: 'revive', text: `【${sk.name}】复活了 ${t.name}！`, actorUid: actor.uid, targetUid: t.uid });
    } else if (sk.kind === 'cure') {
      const t = resolveAllyTarget(state, action.targetUid, actor);
      t.down = false;
      t.dizzy = false;
      t.hp = Math.min(t.maxHp, t.hp + Math.round(sk.power * healBonus(state, actor)));
      insertTurnQueueByAg(state, t.uid);
      pushEv(state, { kind: 'cure', text: `【${sk.name}】拍醒了 ${t.name}，立即可参与本回合战斗！`, actorUid: actor.uid, targetUid: t.uid });
    } else if (sk.kind === 'buff') {
      const targets = sk.target === 'allAllies' ? livingAllies(state) : [resolveAllyTarget(state, action.targetUid, actor)];
      for (const t of targets) {
        if (sk.buffKind === 'def') t.buffs.def += sk.power;
        else t.buffs.atk += sk.power;
        pushEv(state, { kind: 'buff', text: `${t.name} 获得【${sk.name}】强化！`, actorUid: actor.uid, targetUid: t.uid, skillName: sk.name });
      }
    } else if (sk.kind === 'debuff') {
      for (const t of livingEnemies(state)) { t.buffs.atk = 0; t.buffs.def = 0; }
      pushEv(state, { kind: 'buff', text: `【${sk.name}】驱散了敌方全体的攻击与防御强化！`, actorUid: actor.uid });
    } else if (sk.kind === 'shield') {
      for (const t of livingAllies(state)) {
        const amount = Math.round(t.maxHp * (sk.power / 100));
        t.shield += amount;
        pushEv(state, { kind: 'shield', text: `${t.name} 展开黑盾屏障（护盾 +${amount}）`, actorUid: actor.uid, targetUid: t.uid, amount });
      }
    } else if (sk.kind === 'charge' || sk.kind === 'conc') {
      actor.charged = sk.kind === 'charge' ? 'phys' : 'mag';
      pushEv(state, { kind: 'charge', text: `${actor.name} 使用【${sk.name}】，下次${sk.kind === 'charge' ? '物理' : '魔法'}攻击威力 ×2.5！`, actorUid: actor.uid });
    }
  }

  if (checkEndStates(state)) return { ok: true };

  triggerFollowUps(state, actor, earnedOneMore);
  if (checkEndStates(state)) return { ok: true };

  if (earnedOneMore) {
    state.oneMore = true;
    state.oneMoreChain += 1;
    state.statsDelta.oneMores += 1;
    pushEv(state, { kind: 'onemore', text: `【1 MORE！】${actor.name} 获得额外行动权！可继续攻击，或点「换人接力 Shift」交给队友！`, actorUid: actor.uid });
    if ((state.socialLevels.megumin || 1) >= 3 && livingAllies(state).some((a) => a.charId === 'megumin') && rand(state) < 0.25) {
      const meg = livingAllies(state).find((a) => a.charId === 'megumin')!;
      for (const f of [...livingEnemies(state)]) {
        dealRaw(f, 52);
        pushEv(state, { kind: 'followup', text: `【惠惠 Lv3 爆裂掩护】迷你爆裂火花对 ${f.name} 追加 52 伤害！`, actorUid: meg.uid, targetUid: f.uid, amount: 52 });
        if (!f.alive) state.statsDelta.kills += 1;
        else if (f.isBoss) checkBossPhaseOnDamage(state, f);
      }
      checkEndStates(state);
    }
    return { ok: true };
  }

  advanceNormalTurn(state, actor.uid);
  void keepShiftBoost;
  return { ok: true };
}

// 测试辅助：直接推进到敌方阶段（不通过玩家动作）
export function __internalEndPlayerTurn(state: PBattleState): void {
  endPlayerRound(state);
}

// ---------------- 自动战斗策略 ----------------
export function autoBattleAction(state: PBattleState): PAction | null {
  if (state.phase !== 'playerTurn') return null;
  const actor = activeActor(state);
  if (!actor) return null;
  const foes = livingEnemies(state);
  if (foes.length === 0) return null;

  if (allFoesDown(state)) return { type: 'allout' };

  // 低血治疗/急救
  const wounded = livingAllies(state).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  if (wounded && wounded.hp / wounded.maxHp < 0.45) {
    const healIds = actor.skills.filter((id) => PSKILLS[id]?.kind === 'heal');
    const allHeal = healIds.find((id) => PSKILLS[id].target === 'allAllies' && canAffordSkill(actor, PSKILLS[id]).ok);
    if (allHeal && livingAllies(state).filter((a) => a.hp / a.maxHp < 0.6).length >= 2) {
      return { type: 'skill', skillId: allHeal };
    }
    for (const hid of healIds) {
      if (canAffordSkill(actor, PSKILLS[hid]).ok) {
        return { type: 'skill', skillId: hid, targetUid: PSKILLS[hid].target === 'allAllies' ? undefined : wounded.uid };
      }
    }
    const bag = state.itemBag;
    const potId = wounded.hp / wounded.maxHp < 0.25 && bag.it_hi_potion > 0 ? 'it_hi_potion' : bag.it_potion > 0 ? 'it_potion' : bag.it_hi_potion > 0 ? 'it_hi_potion' : null;
    if (potId) return { type: 'item', itemId: potId, targetUid: wounded.uid };
  }

  // 复活
  const deadAlly = alliesOf(state).find((a) => !a.alive);
  if (deadAlly) {
    const rev = actor.skills.find((id) => PSKILLS[id]?.kind === 'revive' && canAffordSkill(actor, PSKILLS[id]).ok);
    if (rev) return { type: 'skill', skillId: rev, targetUid: deadAlly.uid };
    if ((state.itemBag.it_revive || 0) > 0) return { type: 'item', itemId: 'it_revive', targetUid: deadAlly.uid };
  }

  // 护盾与蓄力辅助
  if (actor.skills.includes('shield') && actor.mp >= 25 && state.turn <= 2 && !livingAllies(state).some((a) => a.shield > 0)) {
    return { type: 'skill', skillId: 'shield' };
  }
  if (actor.skills.includes('charge') && actor.mp >= 14 && !state.oneMore) {
    const boss = foes.find((f) => f.isBoss);
    if (boss && !boss.down && actor.atk >= actor.mag && rand(state) < 0.2) return { type: 'skill', skillId: 'charge' };
  }

  interface Cand { skId: string; targetUid?: number; score: number }
  const cands: Cand[] = [];
  for (const sid of actor.skills) {
    const sk = PSKILLS[sid];
    if (!sk || sk.kind !== 'attack') continue;
    if (!canAffordSkill(actor, sk).ok) continue;
    const ele: PElement = sk.ele === 'support' ? 'phys' : sk.ele;
    if (sk.target === 'allEnemies') {
      let score = 0;
      let bad = false;
      for (const f of foes) {
        const aff = f.affinity[ele] || 'normal';
        if (aff === 'repel' || aff === 'drain' || aff === 'null') { bad = true; break; }
        let s = (sk.power * (ele === 'phys' ? actor.atk : actor.mag)) / 44;
        if (aff === 'weak' && !f.down && !f.dizzy && !f.guard) s *= 1.85;
        else if (aff === 'resist') s *= 0.5;
        if (f.bossCharge && aff === 'weak') s += 90;
        score += s * 0.76;
      }
      if (!bad) cands.push({ skId: sid, score });
      continue;
    }
    for (const f of foes) {
      const aff = f.affinity[ele] || 'normal';
      if (f.known[ele] && (aff === 'repel' || aff === 'drain' || aff === 'null')) continue;
      // 对未探明属性，除非不是物理反射风险，正常试探有收益；但已知非弱不主动打
      let s = (sk.power * (ele === 'phys' ? actor.atk : actor.mag)) / 44;
      if (aff === 'weak') s *= f.known[ele] ? 1.95 : 1.3;
      else if (aff === 'resist') s *= 0.5;
      if ((f.down || f.dizzy) && aff !== 'weak') s *= 0.8;
      if (f.bossCharge && aff === 'weak' && !f.down && !f.dizzy) s += 150;
      if (s > f.hp) s += 50; // 斩杀奖励
      cands.push({ skId: sid, targetUid: f.uid, score: s });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const best = cands[0];

  // 伊蕾娜换面具匹配弱点
  if (actor.charId === 'elaina' && !state.swappedThisTurn) {
    let bestPid = '';
    let bestScore = best ? best.score : 0;
    for (const pid of state.foolLoadout) {
      if (pid === actor.personaId) continue;
      const ps = elainaPersonaStats(pid, state.partyLevel, state.extraSkills);
      for (const sid of ps.skills) {
        const sk = PSKILLS[sid];
        if (!sk || sk.kind !== 'attack') continue;
        const ele: PElement = sk.ele === 'support' ? 'phys' : sk.ele;
        if (sk.target === 'allEnemies') {
          const allOk = foes.every((x) => !x.known[ele] || !['repel', 'drain', 'null'].includes(x.affinity[ele] || ''));
          const anyWeak = foes.some((x) => x.affinity[ele] === 'weak' && !x.down && !x.dizzy);
          if (allOk && anyWeak && sk.power * 1.4 > bestScore) {
            bestScore = sk.power * 1.4;
            bestPid = pid;
          }
        } else {
          for (const f of foes) {
            const aff = f.affinity[ele] || 'normal';
            if (f.known[ele] && (aff === 'repel' || aff === 'drain' || aff === 'null')) continue;
            if (aff === 'weak' && !f.down && !f.dizzy) {
              const s = sk.power * (ps.mag || ps.atk) / 44 * 1.9 + (f.bossCharge ? 150 : 0) + 20;
              if (s > bestScore) { bestScore = s; bestPid = pid; }
            }
          }
        }
      }
    }
    if (bestPid) return { type: 'personaSwap', personaId: bestPid };
  }

  // 神通法
  if (actor.theurgy >= 100) {
    const boss = foes.find((f) => f.isBoss);
    if ((best && best.score < 135) || (boss && boss.hp > boss.maxHp * 0.55)) return { type: 'theurgy' };
  }

  if (best) return { type: 'skill', skillId: best.skId, targetUid: best.targetUid };

  // 所有攻击都会撞反/吸（例如全队都是物理/冰撞上水仙镜魔）时：绝不自杀式普攻，改用支援/解控/道具/防御
  const safeFb = actor.skills.find((id) => {
    const sk = PSKILLS[id];
    if (!sk || sk.kind !== 'attack' || !canAffordSkill(actor, sk).ok) return false;
    const ele: PElement = sk.ele === 'support' ? 'phys' : sk.ele;
    return foes.some((f) => !['repel', 'drain', 'null'].includes(f.affinity[ele] || 'normal'));
  });
  if (safeFb) {
    const sk = PSKILLS[safeFb];
    const ele: PElement = sk.ele === 'support' ? 'phys' : sk.ele;
    const t = foes.find((f) => !['repel', 'drain', 'null'].includes(f.affinity[ele] || 'normal')) || foes[0];
    return { type: 'skill', skillId: safeFb, targetUid: sk.target === 'allEnemies' ? undefined : t.uid };
  }
  const downAlly = livingAllies(state).find((a) => (a.down || a.dizzy) && a.uid !== actor.uid);
  if (downAlly && actor.skills.includes('cure_pat') && canAffordSkill(actor, PSKILLS.cure_pat).ok) {
    return { type: 'skill', skillId: 'cure_pat', targetUid: downAlly.uid };
  }
  if ((state.itemBag.it_sp_gel || 0) > 0 && actor.mp < 20) return { type: 'item', itemId: 'it_sp_gel', targetUid: actor.uid };
  if (actor.skills.includes('matarukaja') && actor.mp >= 24 && actor.buffs.atk < 20) return { type: 'skill', skillId: 'matarukaja' };
  return { type: 'guard' };
}

export function simulateAutoBattle(state: PBattleState, maxSteps = 260): PBattleState {
  let steps = 0;
  while (state.phase === 'playerTurn' && steps < maxSteps) {
    const act = autoBattleAction(state);
    if (!act) break;
    const r = applyPlayerAction(state, act);
    if (!r.ok) {
      const fb = applyPlayerAction(state, { type: 'guard' });
      if (!fb.ok) break;
    }
    steps++;
  }
  return state;
}

// ---------------- 爬塔路线图 DAG ----------------
export function generateChapterNodes(day: number, seed: number): PMapNode[] {
  const chapter = P_CHAPTERS.find((c) => c.day === day) || P_CHAPTERS[0];
  const pool = chapter.enemyPool;
  let s = (seed ^ (day * 7919)) >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pickEnemy = () => pool[Math.floor(rnd() * pool.length) % pool.length];
  const mk = (col: number, row: number, type: PMapNode['type'], enemyIds: string[], label: string): PMapNode => ({
    id: `d${day}_c${col}r${row}`, col, row, type, enemyIds, nextIds: [], label,
  });
  const cols: PMapNode[][] = [[], [], [], [], [], []];
  cols[0].push(mk(0, 1, 'battle', [pickEnemy(), pickEnemy()], '塔区入口哨卫'));
  cols[1].push(mk(1, 0, 'battle', [pickEnemy(), pickEnemy()], '暗影游猎'));
  cols[1].push(mk(1, 1, 'treasure', [], '星辉宝箱'));
  cols[1].push(mk(1, 2, 'shrine', [], '塔罗启示祭坛'));
  const midTypes: PMapNode['type'][] = rnd() < 0.5 ? ['elite', 'battle', 'rest'] : ['battle', 'shrine', 'elite'];
  for (let r = 0; r < 3; r++) {
    const t = midTypes[r];
    const lbl = t === 'elite' ? '精英强敌' : t === 'rest' ? '月光休整点' : t === 'shrine' ? '塔罗启示祭坛' : '暗影巡卫';
    const ids = t === 'elite' ? [pickEnemy(), pickEnemy(), pickEnemy()] : t === 'battle' ? [pickEnemy(), pickEnemy()] : [];
    cols[2].push(mk(2, r, t, ids, lbl));
  }
  const t3: PMapNode['type'][] = ['shrine', 'battle', 'treasure'];
  for (let r = 0; r < 3; r++) {
    const t = t3[r];
    cols[3].push(mk(3, r, t, t === 'battle' ? [pickEnemy(), pickEnemy()] : [], t === 'shrine' ? '塔罗启示祭坛' : t === 'battle' ? '暗影巡卫' : '星辉宝箱'));
  }
  cols[4].push(mk(4, 0, 'rest', [], '决战前休整'));
  cols[4].push(mk(4, 2, 'elite', [pickEnemy(), pickEnemy(), pickEnemy()], 'Boss 亲卫精英'));
  cols[5].push(mk(5, 1, 'boss', [chapter.bossId], `塔主 · ${PENEMIES[chapter.bossId].name}`));

  const nodes: PMapNode[] = [];
  for (const c of cols) nodes.push(...c);
  for (let col = 0; col < 5; col++) {
    const cur = cols[col];
    const nxt = cols[col + 1];
    for (const n of cur) {
      const near = nxt.map((m) => ({ m, d: Math.abs(m.row - n.row) })).sort((a, b) => a.d - b.d);
      n.nextIds = near.slice(0, Math.min(2, near.length)).map((x) => x.m.id);
    }
    for (const m of nxt) {
      if (!cur.some((n) => n.nextIds.includes(m.id))) {
        const nearest = [...cur].sort((a, b) => Math.abs(a.row - m.row) - Math.abs(b.row - m.row))[0];
        nearest.nextIds.push(m.id);
      }
    }
  }
  return nodes;
}

export function enemiesForNode(node: PMapNode): { enemyIds: string[]; elite: boolean } {
  return { enemyIds: [...node.enemyIds], elite: node.type === 'elite' };
}
