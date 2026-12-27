// 《星灵封印录》回合制对战、养成进化、训练家 AI — 纯逻辑引擎（可在 Node 仿真）
import { TSKILLS, SPECIES_MAP, TELEM_MAP, typeEffect, T_ITEM_MAP } from './tData';
import type { TElem, TSkill } from './tData';
import { monStats, grantMonExp, healAllParty } from './tSave';
import type { TMonInst, TSave } from './tSave';

export interface TBMon {
  uid: string;
  speciesId: string;
  name: string;
  elem: TElem;
  level: number;
  shiny: boolean;
  hp: number; maxHp: number;
  atk: number; def: number; spd: number;
  shield: number;
  sleep: number;
  sleepImmune: number;
  buffAtk: number;
  energy: number;
  guardTurn: boolean;
  skills: string[];
  ultId: string;
  fainted: boolean;
}

export interface TBEvent {
  kind: 'skill' | 'hit' | 'ultCutin' | 'heal' | 'shield' | 'sleep' | 'wake' | 'faint' | 'switch' | 'field' | 'info' | 'guard' | 'victory' | 'defeat';
  text: string;
  actorUid?: string;
  targetUid?: string;
  amount?: number;
  eff?: number;
  skillId?: string;
  side?: 'player' | 'enemy';
}

export type TBattleAction =
  | { type: 'skill'; skillId: string }
  | { type: 'ult' }
  | { type: 'switch'; uid: string }
  | { type: 'potion' }
  | { type: 'guard' };

export interface TBState {
  seed: number;
  rngState: number;
  turn: number;
  phase: 'player' | 'victory' | 'defeat';
  trainerName: string;
  trainerSpeaker: string;
  bg: string;
  fieldRule: string;
  fieldRuleDesc: string;
  playerTeam: TBMon[];
  enemyTeam: TBMon[];
  pUid: string;
  eUid: string;
  potionsLeft: number;
  lastSwitchTurn: number;
  lastPotionTurn: number;
  events: TBEvent[];
  log: string[];
  stats: { ultUsed: number; superHits: number; damageDealt: number; turns: number };
}

function rand(s: { rngState: number }): number {
  let t = (s.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function makeTBMonFromInst(m: TMonInst, idx: number): TBMon {
  const sp = SPECIES_MAP[m.speciesId];
  const st = monStats(m.speciesId, m.level, m.shiny);
  return {
    uid: m.uid + '_' + idx,
    speciesId: m.speciesId,
    name: (m.shiny ? '✦' : '') + sp.name,
    elem: sp.elem,
    level: m.level,
    shiny: m.shiny,
    hp: Math.max(1, Math.min(st.maxHp, m.hp)),
    maxHp: st.maxHp,
    atk: st.atk, def: st.def, spd: st.spd,
    shield: 0, sleep: 0, sleepImmune: 0, buffAtk: 0, energy: 0, guardTurn: false,
    skills: [...sp.skills], ultId: sp.ultId, fainted: false,
  };
}

function makeTBMonEnemy(speciesId: string, level: number, idx: number, fieldRule: string): TBMon {
  const sp = SPECIES_MAP[speciesId];
  const st = monStats(speciesId, level, false);
  const m: TBMon = {
    uid: 'e_mon_' + idx,
    speciesId,
    name: sp.name,
    elem: sp.elem,
    level,
    shiny: false,
    hp: st.maxHp, maxHp: st.maxHp,
    atk: st.atk, def: st.def, spd: st.spd,
    shield: 0, sleep: 0, sleepImmune: 0, buffAtk: 0, energy: 0, guardTurn: false,
    skills: [...sp.skills], ultId: sp.ultId, fainted: false,
  };
  if (fieldRule === 'shield') m.shield = Math.round(m.maxHp * 0.15);
  return m;
}

export function createTBattle(cfg: {
  playerMons: TMonInst[];
  enemyTeam: { speciesId: string; level: number }[];
  trainerName: string;
  trainerSpeaker: string;
  bg: string;
  fieldRule?: string;
  fieldRuleDesc?: string;
  seed?: number;
  potions?: number;
}): TBState {
  const fr = cfg.fieldRule || 'none';
  const pTeam = cfg.playerMons.slice(0, 3).map((m, i) => makeTBMonFromInst(m, i));
  // 若传入个体血量过低，开场保留至少 25%（营地已经免费治疗，这里仅兜底）
  for (const u of pTeam) if (u.hp <= 0) u.hp = Math.round(u.maxHp * 0.25);
  const eTeam = cfg.enemyTeam.map((e, i) => makeTBMonEnemy(e.speciesId, e.level, i, fr));
  const s: TBState = {
    seed: (cfg.seed ?? 2026) >>> 0,
    rngState: ((cfg.seed ?? 2026) >>> 0) || 777,
    turn: 1,
    phase: 'player',
    trainerName: cfg.trainerName,
    trainerSpeaker: cfg.trainerSpeaker,
    bg: cfg.bg,
    fieldRule: fr,
    fieldRuleDesc: cfg.fieldRuleDesc || '',
    playerTeam: pTeam,
    enemyTeam: eTeam,
    pUid: pTeam[0]?.uid || '',
    eUid: eTeam[0]?.uid || '',
    potionsLeft: cfg.potions ?? 5,
    lastSwitchTurn: -5,
    lastPotionTurn: -5,
    events: [],
    log: [],
    stats: { ultUsed: 0, superHits: 0, damageDealt: 0, turns: 1 },
  };
  if (fr === 'shield') pushEv(s, { kind: 'field', text: '梅普露展开黑盾护持：敌方全体获得 15% 护盾！' });
  pushEv(s, { kind: 'info', text: `对手「${s.trainerName}」派出了 ${eTeam[0]?.name || ''}，战斗开始！` });
  return s;
}

function pushEv(s: TBState, e: TBEvent): void {
  s.events.push(e);
  if (e.text) {
    s.log.push(e.text);
    if (s.log.length > 80) s.log.shift();
  }
}

export function activeP(s: TBState): TBMon {
  return s.playerTeam.find((u) => u.uid === s.pUid) || s.playerTeam.find((u) => !u.fainted) || s.playerTeam[0];
}
export function activeE(s: TBState): TBMon {
  return s.enemyTeam.find((u) => u.uid === s.eUid) || s.enemyTeam.find((u) => !u.fainted) || s.enemyTeam[0];
}

function ensureActive(s: TBState, side: 'player' | 'enemy'): void {
  const team = side === 'player' ? s.playerTeam : s.enemyTeam;
  const cur = team.find((u) => u.uid === (side === 'player' ? s.pUid : s.eUid));
  if (cur && !cur.fainted && cur.hp > 0) return;
  const next = team.find((u) => !u.fainted && u.hp > 0);
  if (!next) {
    s.phase = side === 'player' ? 'defeat' : 'victory';
    pushEv(s, { kind: s.phase === 'victory' ? 'victory' : 'defeat', text: s.phase === 'victory' ? '战斗胜利！对手的魔物全部失去了战斗能力！' : '伙伴们都累倒了……回营地免费治疗后重新挑战吧！' });
    return;
  }
  if (side === 'player') s.pUid = next.uid;
  else s.eUid = next.uid;
  pushEv(s, { kind: 'switch', side, text: `${side === 'player' ? '我方' : s.trainerName} 派出了下一只魔物【${next.name}】（Lv.${next.level}）！` });
}

function damageCalc(s: TBState, atk: TBMon, def: TBMon, sk: TSkill): { dmg: number; eff: number; crit: boolean } {
  const eff = typeEffect(sk.elem, def.elem);
  const stab = sk.elem === atk.elem ? 1.15 : 1;
  const crit = rand(s) < 0.08;
  const critM = crit ? 1.5 : 1;
  const atkVal = atk.atk * (1 + atk.buffAtk / 100);
  const ratio = atkVal / (def.def * 0.85 + 24);
  let m = 1;
  if (s.fieldRule === 'champion' && atk.uid.startsWith('e_mon_')) m *= 1.08;
  if (s.fieldRule === 'speed' && atk.uid.startsWith('e_mon_') && atk.spd > def.spd) m *= 1.15;
  if (s.fieldRule === 'explosion' && sk.elem === 'fire') m *= 1.1;
  if (def.guardTurn) m *= 0.4;
  if (def.sleep > 0) m *= 1.25;
  const variance = 0.94 + rand(s) * 0.12;
  const ultScale = sk.ult ? 0.72 : 1;
  const raw = sk.power * ultScale * ratio * eff * stab * critM * m * variance;
  return { dmg: Math.max(1, Math.round(raw)), eff, crit };
}

function performSkill(s: TBState, actorSide: 'player' | 'enemy', sk: TSkill): void {
  if (s.phase !== 'player') return;
  const atk = actorSide === 'player' ? activeP(s) : activeE(s);
  const def = actorSide === 'player' ? activeE(s) : activeP(s);
  if (atk.fainted) return;

  // 睡眠检查：睡到回合直接跳过并减少睡眠计数
  if (atk.sleep > 0) {
    pushEv(s, { kind: 'sleep', targetUid: atk.uid, text: `${atk.name} 正在呼呼大睡，本回合无法行动！` });
    atk.sleep -= 1;
    if (atk.sleep === 0) {
      atk.sleepImmune = 3;
      pushEv(s, { kind: 'wake', targetUid: atk.uid, text: `${atk.name} 揉了揉眼睛醒过来了！（获得短暂睡意抗性）` });
    }
    return;
  }

  if (sk.ult) {
    pushEv(s, { kind: 'ultCutin', side: actorSide, actorUid: atk.uid, skillId: sk.id, text: `【超杀解放】${atk.name} 释放「${sk.name}」！`, amount: sk.power });
  } else {
    pushEv(s, { kind: 'skill', side: actorSide, actorUid: atk.uid, skillId: sk.id, text: `${atk.name} 使用了【${sk.name}】！` });
  }

  // 能量处理
  if (sk.cost) {
    atk.energy = Math.max(0, atk.energy - sk.cost);
    if (sk.ult) s.stats.ultUsed += 1;
  } else {
    atk.energy = Math.min(3, atk.energy + 1); // 统一普通/中阶技每次积攒 1 格能量，保证超杀每 4 回合一次的健康节奏
  }

  if (sk.heal) {
    const h = Math.round(atk.maxHp * sk.heal);
    const real = Math.min(h, atk.maxHp - atk.hp);
    atk.hp += real;
    pushEv(s, { kind: 'heal', targetUid: atk.uid, amount: real, text: `${atk.name} 回复了 ${real} 点生命！` });
  }
  if (sk.shield) {
    const sh = Math.round(atk.maxHp * sk.shield);
    atk.shield += sh;
    pushEv(s, { kind: 'shield', targetUid: atk.uid, amount: sh, text: `${atk.name} 展开岩石护盾（护盾 +${sh}）！` });
  }

  if (sk.power > 0 && !def.fainted) {
    const { dmg, eff, crit } = damageCalc(s, atk, def, sk);
    if (eff > 1.1) s.stats.superHits += 1;
    let remain = dmg;
    if (def.shield > 0) {
      const abs = Math.min(def.shield, remain);
      def.shield -= abs;
      remain -= abs;
    }
    const hpDmg = Math.min(def.hp, remain);
    def.hp = Math.max(0, def.hp - hpDmg);
    if (atk.uid.startsWith('e_mon_') === false) s.stats.damageDealt += hpDmg;
    const tag = eff > 1.2 ? '（效果绝佳！）' : eff < 0.8 ? '（效果欠佳…）' : '';
    const critTag = crit ? '（暴击！）' : '';
    pushEv(s, {
      kind: 'hit', actorUid: atk.uid, targetUid: def.uid, side: actorSide,
      amount: dmg, eff, skillId: sk.id,
      text: `${def.name} 受到 ${dmg} 点伤害${tag}${critTag}`,
    });
    if (!def.fainted && def.hp <= 0) {
      def.fainted = true;
      pushEv(s, { kind: 'faint', targetUid: def.uid, text: `${def.name} 失去了战斗能力！` });
      ensureActive(s, def.uid.startsWith('e_mon_') ? 'enemy' : 'player');
    }
  }

  if (sk.sleep && !def.fainted && def.sleepImmune <= 0) {
    if (rand(s) < sk.sleep) {
      def.sleep = 1;
      pushEv(s, { kind: 'sleep', targetUid: def.uid, text: `${def.name} 吸入催眠孢子，陷入了【沉睡】（下回合无法行动，醒来后短暂抗睡）！` });
    } else {
      pushEv(s, { kind: 'info', text: `催眠孢子被 ${def.name} 甩头躲开了！` });
    }
  }
}

export function applyTAction(s: TBState, action: TBattleAction): { ok: boolean; reason?: string } {
  if (s.phase !== 'player') return { ok: false, reason: '战斗已结束' };
  const p = activeP(s);
  const e = activeE(s);
  if (!p || !e) return { ok: false, reason: '场上无魔物' };

  // 非攻击先行类指令（换人、伤药）先结算我方非攻击效果，随后敌方行动
  if (action.type === 'switch') {
    const target = s.playerTeam.find((u) => u.uid === action.uid);
    if (!target || target.fainted || target.uid === s.pUid) return { ok: false, reason: '请选择其他未倒下的出战魔物' };
    const oldName = p.name;
    s.pUid = target.uid;
    s.lastSwitchTurn = s.turn;
    pushEv(s, { kind: 'switch', side: 'player', text: `收回 ${oldName}，换上【${target.name}】！（消耗本回合攻击权）` });
    performSkill(s, 'enemy', chooseEnemySkill(s, activeE(s), activeP(s)));
    endRound(s);
    return { ok: true };
  }
  if (action.type === 'potion') {
    if (s.potionsLeft <= 0) return { ok: false, reason: '魔物伤药用完了（可回营地免费治疗或商店购买）' };
    if (p.hp >= p.maxHp) return { ok: false, reason: '当前伙伴生命值已满' };
    s.potionsLeft -= 1;
    s.lastPotionTurn = s.turn;
    const h = Math.min(p.maxHp - p.hp, Math.round(p.maxHp * 0.55));
    p.hp += h;
    pushEv(s, { kind: 'heal', targetUid: p.uid, amount: h, text: `使用魔物伤药：${p.name} 回复了 ${h} HP！` });
    performSkill(s, 'enemy', chooseEnemySkill(s, activeE(s), activeP(s)));
    endRound(s);
    return { ok: true };
  }
  if (action.type === 'guard') {
    p.guardTurn = true;
    p.energy = Math.min(3, p.energy + 1);
    pushEv(s, { kind: 'guard', targetUid: p.uid, text: `${p.name} 摆出防御架势（本回合受伤 -60% 并回复 1 格能量）` });
    // 若睡眠中也仍能防御？让防御不被睡眠跳过（玩家主动战术防御有效）
    performSkill(s, 'enemy', chooseEnemySkill(s, activeE(s), activeP(s)));
    endRound(s);
    return { ok: true };
  }

  let playerSk: TSkill | undefined;
  if (action.type === 'ult') {
    if (p.energy < 3) return { ok: false, reason: `能量不足（需 3 格，当前 ${p.energy} 格）` };
    playerSk = TSKILLS[p.ultId];
  } else {
    playerSk = TSKILLS[action.skillId];
    if (!playerSk || !p.skills.includes(playerSk.id)) return { ok: false, reason: '未习得该技能' };
  }

  const pUidStart = p.uid;
  const eUidStart = e.uid;
  const tryPlayerAttack = () => {
    if (s.phase !== 'player') return;
    const cur = activeP(s);
    // 若我方先被击倒换上了新魔物，新魔物本回合刚出场不再额外偷放死者的技能；若存活才按当前能量结算
    if (!cur || cur.uid !== pUidStart || cur.fainted) return;
    if (playerSk.ult) {
      if (cur.energy >= 3) performSkill(s, 'player', TSKILLS[cur.ultId] || playerSk);
      else performSkill(s, 'player', TSKILLS[cur.skills[0]] || TSKILLS.tackle);
    } else {
      performSkill(s, 'player', cur.skills.includes(playerSk.id) ? playerSk : (TSKILLS[cur.skills[0]] || TSKILLS.tackle));
    }
  };
  const tryEnemyAttack = () => {
    if (s.phase !== 'player') return;
    const curE = activeE(s);
    if (!curE || curE.uid !== eUidStart || curE.fainted) return;
    performSkill(s, 'enemy', chooseEnemySkill(s, curE, activeP(s)));
  };
  if (p.spd >= e.spd) {
    tryPlayerAttack();
    tryEnemyAttack();
  } else {
    tryEnemyAttack();
    tryPlayerAttack();
  }
  endRound(s);
  return { ok: true };
}

function endRound(s: TBState, turnIncremented = true): void {
  if (s.phase === 'player') {
    // 场地回合效果（在 guardTurn 清除前计算以便防御大招减伤）
    if (s.fieldRule === 'water' && s.turn % 3 === 0) {
      pushEv(s, { kind: 'field', text: `【潮汐场地】第 ${s.turn} 回合水流涌动：场上水系魔物回复 10% 最大生命！` });
      for (const u of [activeP(s), activeE(s)]) {
        if (u && !u.fainted && u.elem === 'water') {
          const h = Math.round(u.maxHp * 0.1);
          const r = Math.min(h, u.maxHp - u.hp);
          u.hp += r;
          pushEv(s, { kind: 'heal', targetUid: u.uid, amount: r, text: `${u.name} 被潮水滋润，回复 ${r} HP。` });
        }
      }
    }
    if (s.fieldRule === 'explosion' && s.turn % 4 === 0) {
      const u = activeP(s);
      if (u && !u.fainted) {
        pushEv(s, { kind: 'field', text: `【爆裂狂热】惠惠的爆裂冲击波席卷全场！我方魔物受到地浪冲击！` });
        let d = Math.round(u.maxHp * (u.guardTurn ? 0.12 : 0.24));
        if (u.shield > 0) {
          const abs = Math.min(u.shield, d);
          u.shield -= abs; d -= abs;
        }
        const real = Math.min(u.hp, d);
        u.hp = Math.max(0, u.hp - d);
        pushEv(s, { kind: 'hit', targetUid: u.uid, amount: real, text: `爆裂冲击令 ${u.name} 受到 ${real} 点冲击伤害！` });
        if (u.hp <= 0 && !u.fainted) {
          u.fainted = true;
          pushEv(s, { kind: 'faint', targetUid: u.uid, text: `${u.name} 被爆裂波轰倒！` });
          ensureActive(s, 'player');
        }
      }
    }
  }
  // 清除防御标记
  for (const u of [...s.playerTeam, ...s.enemyTeam]) { u.guardTurn = false; if (u.sleepImmune > 0) u.sleepImmune -= 1; }
  if (s.phase === 'player' && turnIncremented) {
    s.turn += 1;
    s.stats.turns = s.turn;
  }
}

function chooseEnemySkill(s: TBState, e: TBMon, p: TBMon): TSkill {
  if (!e || !p) return TSKILLS.tackle;
  if (e.energy >= 3 && rand(s) < 0.8) return TSKILLS[e.ultId] || TSKILLS.tackle;
  const opts = e.skills.map((id) => TSKILLS[id]).filter(Boolean);
  let best = opts[0] || TSKILLS.tackle;
  let bestScore = -1;
  for (const sk of opts) {
    let score = sk.power * typeEffect(sk.elem, p.elem);
    if (sk.heal && e.hp / e.maxHp < 0.4) score += 65;
    if (sk.shield && e.shield <= 0 && e.hp / e.maxHp < 0.6) score += 40;
    if (sk.sleep && p.sleep <= 0 && e.hp / e.maxHp > 0.5) score += 25;
    score *= 0.9 + rand(s) * 0.2;
    if (score > bestScore) { bestScore = score; best = sk; }
  }
  return best;
}

export function autoTAction(s: TBState): TBattleAction | null {
  if (s.phase !== 'player') return null;
  const p = activeP(s);
  const e = activeE(s);
  if (!p || !e) return null;

  // 能量满优先释放超杀
  if (p.energy >= 3) return { type: 'ult' };

  // 属性被明显抵抗且后台有克制宠可换时换宠（每 4 回合至多一次，避免来回换宠白挨刀）
  if (s.turn - s.lastSwitchTurn >= 3) {
    const atkSkills = p.skills.filter((id) => (TSKILLS[id]?.power || 0) >= 30);
    const myBestEff = atkSkills.length ? Math.max(...atkSkills.map((id) => typeEffect(TSKILLS[id].elem, e.elem))) : 1;
    const eElem = e.elem;
    const enemyThreat = Math.max(typeEffect(eElem, p.elem), ...e.skills.filter((id) => (TSKILLS[id]?.power || 0) >= 30).map((id) => typeEffect(TSKILLS[id].elem, p.elem)));
    const disadvantaged = (myBestEff < 0.7) || (myBestEff < 1.2 && enemyThreat >= 1.4);
    if (disadvantaged && p.hp / p.maxHp > 0.3) {
      const better = s.playerTeam.find((u) =>
        !u.fainted && u.uid !== p.uid &&
        typeEffect(e.elem, u.elem) <= 1.0 &&
        u.skills.some((id) => (TSKILLS[id]?.power || 0) >= 30 && typeEffect(TSKILLS[id].elem, e.elem) >= 1.3)
      );
      if (better) return { type: 'switch', uid: better.uid };
    }
  }
  if (p.hp / p.maxHp < 0.28 && s.potionsLeft > 0 && s.turn - s.lastPotionTurn >= 4) return { type: 'potion' };
  if (s.fieldRule === 'explosion' && s.turn % 4 === 0 && p.hp / p.maxHp < 0.6) return { type: 'guard' };

  let bestId = p.skills[0];
  let bestScore = -1;
  for (const id of p.skills) {
    const sk = TSKILLS[id];
    const eff = sk.power > 0 ? typeEffect(sk.elem, e.elem) : 1;
    let score = sk.power * eff + (sk.energy || 1) * 6;
    if (sk.heal && p.hp / p.maxHp < 0.4) score += 95;
    if (sk.shield && p.shield <= 0 && p.hp / p.maxHp < 0.55) score += 35;
    if (sk.sleep && e.sleep <= 0 && e.hp / e.maxHp > 0.5 && s.fieldRule !== 'explosion') score += 42;
    score *= 0.94 + rand(s) * 0.12;
    if (score > bestScore) { bestScore = score; bestId = id; }
  }
  return { type: 'skill', skillId: bestId };
}

export function simulateTBattle(s: TBState, maxTurns = 80): TBState {
  let guard = 0;
  while (s.phase === 'player' && guard < maxTurns * 4) {
    const act = autoTAction(s);
    if (!act) break;
    const r = applyTAction(s, act);
    if (!r.ok) applyTAction(s, { type: 'guard' });
    guard++;
  }
  return s;
}

// 回合制结束后把个体生命写回存档对象并结算 EXP
export function settleBattleForParty(save: TSave, s: TBState, enemyLevels: number[]): { expEach: number; levelUps: number } {
  // 按 uid 对齐（createTBattle 传的是 party 顺序前三只，instUid 存在 uid 前缀 m_..._i）
  let levelUps = 0;
  const baseLv = enemyLevels.length ? Math.max(...enemyLevels) : 5;
  const expEach = s.phase === 'victory' ? Math.round(160 + baseLv * 30) : Math.round(50 + baseLv * 10);
  for (let i = 0; i < s.playerTeam.length; i++) {
    const tb = s.playerTeam[i];
    const inst = save.party.find((m) => tb.uid.startsWith(m.uid + '_')) || save.party[i];
    if (!inst) continue;
    inst.hp = Math.max(0, tb.hp);
    if (inst.hp <= 0) inst.hp = Math.max(1, Math.round(tb.maxHp * 0.2)); // 战后至少保留 20% 意识（也可营地一键全满）
    const r = grantMonExp(inst, expEach);
    levelUps += r.levels;
  }
  return { expEach, levelUps };
}

// ---------------- 进化系统 ----------------
export function canEvolveMon(save: TSave, mon: TMonInst): { ok: boolean; nextId?: string; reason?: string; needStone?: boolean } {
  const sp = SPECIES_MAP[mon.speciesId];
  if (!sp || !sp.evolveTo) return { ok: false, reason: '已是最高形态或该魔物无进化链' };
  if (sp.evolveStone) {
    if ((save.items.stone || 0) <= 0) return { ok: false, needStone: true, nextId: sp.evolveTo, reason: '二段进化需要消耗【进化星石】（道馆徽章、宝箱与商店均可获得）' };
    return { ok: true, nextId: sp.evolveTo, needStone: true };
  }
  const lvReq = sp.evolveLv || 6;
  if (mon.level < lvReq) return { ok: false, nextId: sp.evolveTo, reason: `需要达到 Lv.${lvReq}（当前 Lv.${mon.level}）` };
  return { ok: true, nextId: sp.evolveTo };
}

export function evolveMonInSave(save: TSave, monUid: string): { ok: boolean; reason?: string; fromSpecies?: string; toSpecies?: string } {
  const mon = save.party.find((m) => m.uid === monUid) || save.box.find((m) => m.uid === monUid);
  if (!mon) return { ok: false, reason: '找不到该魔物' };
  const c = canEvolveMon(save, mon);
  if (!c.ok || !c.nextId) return { ok: false, reason: c.reason };
  if (c.needStone) save.items.stone = Math.max(0, (save.items.stone || 0) - 1);
  const from = mon.speciesId;
  mon.speciesId = c.nextId;
  const st = monStats(mon.speciesId, mon.level, mon.shiny);
  mon.hp = st.maxHp; // 进化洗礼满状态！
  mon.friendship += 20;
  if (!save.dexCaught.includes(mon.speciesId)) save.dexCaught.push(mon.speciesId);
  if (!save.dexSeen.includes(mon.speciesId)) save.dexSeen.push(mon.speciesId);
  save.stats.evolutions += 1;
  return { ok: true, fromSpecies: from, toSpecies: mon.speciesId };
}

export function effectivenessLabel(eff: number): string {
  if (eff >= 1.4) return '效果绝佳 ×' + eff.toFixed(2).replace(/0$/, '');
  if (eff < 0.8) return '效果欠佳 ×' + eff;
  return '效果普通';
}

export function elemIcon(e: TElem): string {
  return TELEM_MAP[e]?.icon || '✦';
}

export function elemColor(e: TElem): string {
  return TELEM_MAP[e]?.color || '#fff';
}

export function itemExists(id: string): boolean {
  return !!T_ITEM_MAP[id];
}


// 营地训练场：不消耗玩家背包伤药与封印球，自由陪练升级，训练后自动满状态
export function runCampTraining(save: TSave, powerHintLv?: number): { won: boolean; levelsGained: number; goldGained: number; enemyLv: number } {
  const topLv = Math.max(5, ...save.party.map((m) => m.level));
  const targetLv = Math.max(topLv, powerHintLv || topLv);
  const enemyLv = Math.max(3, Math.round(targetLv - 1));
  // 根据我方平均等级选野外魔物生成陪练小队
  const pool = ['m_liz1', 'm_bird1', 'm_tur1', 'm_slime', 'm_wolf1', 'm_moth', 'm_rock', 'm_ice'];
  let seed = (Date.now() ^ Math.floor(Math.random() * 1e7)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const team = [0, 1, 2].map(() => ({ speciesId: pool[Math.floor(rnd() * pool.length)], level: enemyLv }));
  const activeUids = (save.activeTeamUids || []).filter((u) => save.party.some((m) => m.uid === u));
  const trainTeam = activeUids.length > 0 ? save.party.filter((m) => activeUids.includes(m.uid)) : save.party.slice(0, 3);
  const b = createTBattle({
    playerMons: trainTeam.slice(0, 3),
    enemyTeam: team,
    trainerName: '星灵陪练教官',
    trainerSpeaker: 'elaina',
    bg: 'art/tm_forest.jpg',
    seed,
    potions: 6,
  });
  simulateTBattle(b, 100);
  let levelsGained = 0;
  const expBase = Math.round((b.phase === 'victory' ? 210 : 120) + enemyLv * 32);
  for (const m of save.party) {
    const catchUp = 1 + Math.min(1.2, Math.max(0, topLv - m.level) * 0.12);
    const r = grantMonExp(m, Math.round(expBase * 0.9 * catchUp));
    levelsGained += r.levels;
  }
  const goldGained = b.phase === 'victory' ? 90 + enemyLv * 14 : 35;
  save.gold += goldGained;
  healAllParty(save);
  save.stats.battlesWon += b.phase === 'victory' ? 1 : 0;
  return { won: b.phase === 'victory', levelsGained, goldGained, enemyLv };
}
