import { reactionBetween, ELEMENTS } from '../game/elements';
import type { ElementId } from '../game/elements';
import {
  CHARACTERS, TACTIC_CARDS, OPPONENTS, DICE_POOL, STARTER_IDS,
} from './cardData';
import type { CharElem, DiceFace, DamageElem, TargetMode } from './cardData';

export type SideKey = 'player' | 'ai';
export const HAND_LIMIT = 7;
export const AI_MAX_STEPS = 20;
export const MAX_DICE = 14;

export interface CharState {
  id: string;
  hp: number;
  maxHp: number;
  shield: number;
  energy: number;
  aura: ElementId | null;
  frozen: boolean;
  quicken: boolean;
  atkBonus: number;
  mastery: number;
  combo: number;
  primeHits: number;   // 魔剑解放：剩余强化攻击次数（普攻/战技 +2）
  thorns: number;      // 毒龙反甲（本轮受击反弹点数）
  poisonRounds: number;
  undyingUsed: boolean;
  justSwitched: boolean;
}

export interface SummonState {
  uid: number;
  kind: 'water_prison' | 'ice_lance';
  name: string;
  roundsLeft: number;
  elem: ElementId;
  dmg: number;
  color: string;
}

export interface SideState {
  chars: CharState[];
  activeIdx: number;
  hand: string[];
  deck: string[];
  discard: string[];
  summons: SummonState[];
  dice: DiceFace[];
  selectedDice: number[];
  rerollLeft: number;
  tuningLeft: number;
  passed: boolean;
  stepsThisTurn: number;
  totalDamageDealt: number;
  reactionsTriggered: number;
  cardsPlayed: number;
}

export interface LogItem {
  id: number;
  text: string;
  tone: 'info' | 'hit' | 'heal' | 'react' | 'turn' | 'system';
  color?: string;
}

export interface FxEvent {
  id: number;
  type: 'damage' | 'heal' | 'shield' | 'react' | 'ko' | 'switch' | 'draw' | 'dice' | 'buff';
  side?: SideKey;
  charIdx?: number;
  text: string;
  sub?: string;
  color: string;
}

export interface PendingCardTarget {
  handIndex: number;
  targetMode: TargetMode;
}

export interface MatchState {
  opponentIndex: number;
  round: number;
  turn: SideKey;
  firstPlayer: SideKey;
  winner: SideKey | null;
  endReason: string;
  player: SideState;
  ai: SideState;
  log: LogItem[];
  fx: FxEvent[];
  nextId: number;
  seed: number;
  pending: PendingCardTarget | null;
  lastBurst: { side: SideKey; charId: string; name: string; quote: string; color: string; art: string; nonce: number } | null;
  lastReaction: { name: string; kind: string; color: string; pair: string; bonusText: string; nonce: number } | null;
  toast: { text: string; color: string; nonce: number } | null;
}

export interface ActionResult {
  ok: boolean;
  reason?: string;
  needTarget?: boolean;
  damage?: number;
}

// ---------- Seeded RNG (Mulberry32 on state.seed) ----------
function rngNext(state: { seed: number }): number {
  let t = (state.seed + 0x6D2B79F5) >>> 0;
  state.seed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function randInt(state: { seed: number }, maxExclusive: number): number {
  return Math.floor(rngNext(state) * maxExclusive) % maxExclusive;
}
function shuffleInPlace<T>(state: { seed: number }, arr: T[]) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(state, i + 1);
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
  }
}
export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

// ---------- Helpers ----------
export function otherSide(side: SideKey): SideKey {
  return side === 'player' ? 'ai' : 'player';
}
export function getSide(state: MatchState, side: SideKey): SideState {
  return side === 'player' ? state.player : state.ai;
}
export function elemOf(charId: string): CharElem {
  return CHARACTERS[charId].elem;
}
export function isCharAlive(c: CharState): boolean {
  return c.hp > 0;
}
export function aliveIndices(s: SideState): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.chars.length; i++) if (s.chars[i].hp > 0) out.push(i);
  return out;
}
function pushLog(state: MatchState, text: string, tone: LogItem['tone'] = 'info', color?: string) {
  state.log.push({ id: ++state.nextId, text, tone, color });
  if (state.log.length > 120) state.log.splice(0, state.log.length - 120);
}
function pushFx(state: MatchState, ev: Omit<FxEvent, 'id'>) {
  state.fx.push({ ...ev, id: ++state.nextId });
  if (state.fx.length > 80) state.fx.splice(0, state.fx.length - 80);
}
function toast(state: MatchState, text: string, color = '#fca5a5') {
  state.toast = { text, color, nonce: ++state.nextId };
}

export function createCharState(id: string, hpOverride?: number, startEnergy = 0): CharState {
  const def = CHARACTERS[id];
  const maxHp = hpOverride || def.maxHp;
  return {
    id, hp: maxHp, maxHp,
    shield: id === 'maple' ? 3 : id === 'frieren' ? 2 : 0,
    energy: startEnergy,
    aura: null, frozen: false, quicken: false,
    atkBonus: 0, mastery: 0, combo: 0, primeHits: 0, thorns: 0, poisonRounds: 0,
    undyingUsed: false, justSwitched: false,
  };
}

function makeSide(charIds: string[], deckIds: string[], hpOverrides?: number[], startEnergy = 0): SideState {
  return {
    chars: charIds.map((id, i) => createCharState(id, hpOverrides ? hpOverrides[i] : undefined, startEnergy)),
    activeIdx: 0,
    hand: [], deck: [...deckIds], discard: [],
    summons: [],
    dice: [], selectedDice: [],
    rerollLeft: 1, tuningLeft: 2,
    passed: false, stepsThisTurn: 0,
    totalDamageDealt: 0, reactionsTriggered: 0, cardsPlayed: 0,
  };
}

function rollDice(state: MatchState, n: number): DiceFace[] {
  const out: DiceFace[] = [];
  for (let i = 0; i < n; i++) out.push(DICE_POOL[randInt(state, DICE_POOL.length)]);
  return out;
}

export function drawCards(state: MatchState, side: SideKey, count: number): number {
  const s = getSide(state, side);
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (s.hand.length >= HAND_LIMIT) break;
    if (s.deck.length === 0) {
      if (s.discard.length === 0) break;
      s.deck = s.discard.splice(0, s.discard.length);
      shuffleInPlace(state, s.deck);
      pushLog(state, `${side === 'player' ? '我方' : '对方'}弃牌堆洗回牌库重抽。`, 'system');
    }
    const c = s.deck.shift();
    if (c) { s.hand.push(c); drawn++; }
  }
  if (drawn > 0) pushFx(state, { type: 'draw', side, text: `抽牌 +${drawn}`, color: '#93c5fd' });
  return drawn;
}

export function createMatch(opponentIndex: number, playerTeamIds: string[], seed = randomSeed()): MatchState {
  const opp = OPPONENTS[opponentIndex] || OPPONENTS[0];
  const team = playerTeamIds.filter((id) => !!CHARACTERS[id]).slice(0, 3);
  while (team.length < 3) team.push(STARTER_IDS[team.length]);
  const playerDeck = buildPlayerDeck(team);
  const state: MatchState = {
    opponentIndex,
    round: 1,
    turn: 'player',
    firstPlayer: 'player',
    winner: null,
    endReason: '',
    player: makeSide(team, playerDeck, undefined, 0),
    ai: makeSide(opp.team, opp.deck, opp.teamHps, opp.startEnergyBonus),
    log: [], fx: [], nextId: 1, seed: seed >>> 0,
    pending: null, lastBurst: null, lastReaction: null, toast: null,
  };
  shuffleInPlace(state, state.player.deck);
  shuffleInPlace(state, state.ai.deck);
  drawCards(state, 'player', 5);
  drawCards(state, 'ai', 5);
  state.player.dice = rollDice(state, 8);
  state.ai.dice = rollDice(state, 8);
  pushLog(state, `【${opp.hostName}】坐到了牌桌对面。第 1 轮开始，我方先手！`, 'turn', '#fbbf24');
  return state;
}

function buildPlayerDeck(team: string[]): string[] {
  // Adaptive deck building: slightly tailored to team elements while keeping a rich 20-card core.
  const base: Record<string, number> = {
    omni_stone: 2, wind_wings: 2, pancake: 2, grimoire_page: 2, tuning_scroll: 2,
    fern_bolt: 2, zoltraak_scroll: 1, crystal_wall: 2, spore_bomb: 1, sword_oil: 2, feather_circlet: 1, honey_cookie: 1,
  };
  const hasGeo = team.some((id) => elemOf(id) === 'geo');
  const hasPyro = team.some((id) => elemOf(id) === 'pyro');
  if (hasGeo && !hasPyro) { base.crystal_wall += 1; }
  if (hasPyro) { base.spore_bomb += 1; }
  return buildDeckFromCounts(base);
}

function buildDeckFromCounts(counts: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [id, n] of Object.entries(counts)) for (let i = 0; i < n; i++) if (TACTIC_CARDS[id]) out.push(id);
  return out;
}

// ---------- Cost & Dice ----------
export function getSwitchCost(state: MatchState, side: SideKey): number {
  const enemy = getSide(state, otherSide(side));
  const front = enemy.chars[enemy.activeIdx];
  return front && front.hp > 0 && front.id === 'sally' ? 2 : 1;
}

export function planSkillPayment(
  dice: DiceFace[], elem: CharElem, costMatch: number, costAny: number,
): { ok: boolean; indices: number[] } {
  const used = new Set<number>();
  let m = costMatch;
  for (let i = 0; i < dice.length && m > 0; i++) {
    if (!used.has(i) && dice[i] === elem) { used.add(i); m--; }
  }
  for (let i = 0; i < dice.length && m > 0; i++) {
    if (!used.has(i) && dice[i] === 'omni') { used.add(i); m--; }
  }
  if (m > 0) return { ok: false, indices: [] };
  let a = costAny;
  for (let i = 0; i < dice.length && a > 0; i++) {
    if (!used.has(i) && dice[i] !== 'omni') { used.add(i); a--; }
  }
  for (let i = 0; i < dice.length && a > 0; i++) {
    if (!used.has(i) && dice[i] === 'omni') { used.add(i); a--; }
  }
  if (a > 0) return { ok: false, indices: [] };
  return { ok: true, indices: [...used].sort((x, y) => x - y) };
}

export function planGenericPayment(dice: DiceFace[], costAny: number): { ok: boolean; indices: number[] } {
  return planSkillPayment(dice, 'geo', 0, costAny);
}

function consumeDiceIndices(s: SideState, indices: number[]) {
  const set = new Set(indices);
  s.dice = s.dice.filter((_, i) => !set.has(i));
  s.selectedDice = [];
}

export function skillCostFor(charId: string, kind: 'normal' | 'skill') {
  const d = CHARACTERS[charId];
  return kind === 'normal' ? d.normal : d.skill;
}

export function canUseSkill(state: MatchState, side: SideKey, kind: 'normal' | 'skill' | 'burst'): { ok: boolean; reason: string; indices: number[] } {
  const s = getSide(state, side);
  if (state.winner) return { ok: false, reason: '对局已结束', indices: [] };
  if (state.turn !== side || s.passed) return { ok: false, reason: side === 'player' ? '还没轮到你行动' : '未轮到对方', indices: [] };
  const c = s.chars[s.activeIdx];
  if (!c || c.hp <= 0) return { ok: false, reason: '当前没有可出战的角色', indices: [] };
  if (c.frozen) return { ok: false, reason: '该角色处于冻结状态，无法攻击（可切换队友或使用松饼解冻）', indices: [] };
  const cd = CHARACTERS[c.id];
  if (kind === 'burst') {
    if (c.energy < cd.burstEnergy) return { ok: false, reason: `需要 ${cd.burstEnergy} 点能量（当前 ${c.energy}）`, indices: [] };
    return { ok: true, reason: '', indices: [] };
  }
  const sk = skillCostFor(c.id, kind);
  const p = planSkillPayment(s.dice, cd.elem, sk.costMatch, sk.costAny);
  if (!p.ok) return { ok: false, reason: `元素骰不足：需要 ${sk.costMatch} 枚${DICE_NAME[cd.elem]}骰 + ${sk.costAny} 枚任意骰`, indices: [] };
  return { ok: true, reason: '', indices: p.indices };
}

export const DICE_NAME: Record<string, string> = {
  anemo: '风', pyro: '火', electro: '雷', hydro: '水', cryo: '冰', geo: '岩', omni: '万能',
};

// ---------- Damage / Heal / Reactions ----------
interface DealOpts {
  elem?: DamageElem;
  sourceSide?: SideKey;
  sourceCharIdx?: number;
  isSkill?: boolean;      // affected by atkBonus & primeHits (character normal/skill)
  allowReaction?: boolean; // default true
  pierceShield?: boolean;
  canShatterCheck?: boolean;
  forceShatter?: boolean; // allow cryo to shatter ice
  allowThorns?: boolean;  // default true
  label?: string;
}

interface DealResult {
  dealt: number;        // HP damage actually inflicted (pre-undying)
  reacted: string | null;
}

function applyHpLoss(state: MatchState, sideKey: SideKey, charIdx: number, loss: number, sourceSide?: SideKey, sourceCharIdx?: number, tag?: string) {
  const s = getSide(state, sideKey);
  const c = s.chars[charIdx];
  if (!c || c.hp <= 0 || loss <= 0) return 0;
  const real = Math.min(c.hp, loss);
  c.hp = Math.max(0, c.hp - loss);
  pushFx(state, { type: 'damage', side: sideKey, charIdx, text: `-${real}`, sub: tag, color: '#fb7185' });
  if (sourceSide) {
    const src = getSide(state, sourceSide);
    src.totalDamageDealt += real;
  }
  if (c.hp <= 0) {
    // Will undying passive
    if (c.id === 'will' && !c.undyingUsed) {
      c.undyingUsed = true;
      c.hp = 1;
      c.shield += 3;
      pushFx(state, { type: 'shield', side: sideKey, charIdx, text: '不屈剑意！', sub: '免死保留 1 血 + 3 护盾', color: '#38bdf8' });
      pushLog(state, `⚔️ 威尔的「极意不屈」触发！保留 1 点生命屹立不倒，并获得 3 点护盾！`, 'heal', '#38bdf8');
    } else {
      onCharDefeated(state, sideKey, charIdx, sourceSide, sourceCharIdx);
    }
  }
  return real;
}

function onCharDefeated(state: MatchState, sideKey: SideKey, charIdx: number, killerSide?: SideKey, killerCharIdx?: number) {
  const s = getSide(state, sideKey);
  const c = s.chars[charIdx];
  c.hp = 0; c.shield = 0; c.frozen = false;
  pushFx(state, { type: 'ko', side: sideKey, charIdx, text: '战斗不能', color: '#fca5a5' });
  pushLog(state, `💥 ${CHARACTERS[c.id].name} 体力耗尽，退出本场战斗！`, 'system', '#fb7185');

  // Aura harvest passive
  if (killerSide) {
    const ks = getSide(state, killerSide);
    const killer = killerCharIdx !== undefined ? ks.chars[killerCharIdx] : ks.chars[ks.activeIdx];
    if (killer && killer.id === 'aura' && killer.hp > 0) {
      killer.hp = Math.min(killer.maxHp, killer.hp + 2);
      killer.energy = Math.min(3, killer.energy + 1);
      pushFx(state, { type: 'heal', side: killerSide, charIdx: ks.chars.indexOf(killer), text: '+2 吞噬灵魂', color: '#e879f9' });
    }
  }

  // Auto replace front character for free
  if (s.activeIdx === charIdx) {
    const alive = aliveIndices(s);
    if (alive.length > 0) {
      s.activeIdx = alive[0];
      s.chars[s.activeIdx].justSwitched = true;
      pushFx(state, { type: 'switch', side: sideKey, charIdx: s.activeIdx, text: `${CHARACTERS[s.chars[s.activeIdx].id].name} 接替登场`, color: '#fbbf24' });
      pushLog(state, `${CHARACTERS[s.chars[s.activeIdx].id].name} 自动接替上场。`, 'turn');
    }
  }
  checkWinner(state);
}

function checkWinner(state: MatchState) {
  if (state.winner) return;
  const pAlive = state.player.chars.some((c) => c.hp > 0);
  const aAlive = state.ai.chars.some((c) => c.hp > 0);
  if (!pAlive || !aAlive) {
    state.winner = aAlive ? 'ai' : 'player';
    state.endReason = state.winner === 'player' ? '对方全体角色战斗不能' : '我方全体角色战斗不能';
    state.pending = null;
    pushLog(state, state.winner === 'player' ? '🏆 对局胜利！对方三枚角色卡全部倒下！' : '对局落败……我方全员倒下。', 'turn', '#fbbf24');
  }
}

export function healChar(state: MatchState, sideKey: SideKey, charIdx: number, amount: number): number {
  const s = getSide(state, sideKey);
  const c = s.chars[charIdx];
  if (!c || c.hp <= 0 || amount <= 0) return 0;
  const enemy = getSide(state, otherSide(sideKey));
  const auraDebuff = enemy.chars.some((x) => x.id === 'aura' && x.hp > 0) ? 1 : 0;
  const effective = Math.max(0, amount - auraDebuff);
  const real = Math.min(c.maxHp - c.hp, effective);
  c.hp += real;
  pushFx(state, { type: 'heal', side: sideKey, charIdx, text: real > 0 ? `+${real}` : '回复受阻', color: '#4ade80' });
  return real;
}

function addSummon(state: MatchState, sideKey: SideKey, kind: SummonState['kind']) {
  const s = getSide(state, sideKey);
  if (s.summons.length >= 3) {
    // Overflow converts to immediate damage
    const eKey = otherSide(sideKey);
    const es = getSide(state, eKey);
    pushLog(state, `支援区已满，阵法余波直接轰向敌方前台！`, 'react');
    dealDamage(state, eKey, es.activeIdx, 2, { elem: kind === 'water_prison' ? 'hydro' : 'cryo', sourceSide: sideKey });
    return;
  }
  const meta = kind === 'water_prison'
    ? { name: '源纹水牢', roundsLeft: 2, elem: 'hydro' as ElementId, dmg: 2, color: '#38bdf8' }
    : { name: '冰晶杖剑', roundsLeft: 2, elem: 'cryo' as ElementId, dmg: 2, color: '#a5f3fc' };
  s.summons.push({ uid: ++state.nextId, kind, ...meta });
  pushFx(state, { type: 'buff', side: sideKey, text: `召唤：${meta.name}`, color: meta.color });
  pushLog(state, `${sideKey === 'player' ? '我方' : '对方'}召唤了「${meta.name}」（每轮末攻击 ${meta.dmg} 点，持续 ${meta.roundsLeft} 轮末）。`, 'info', meta.color);
}

export function dealDamage(state: MatchState, defSideKey: SideKey, charIdx: number, amount: number, opts: DealOpts = {}): DealResult {
  if (state.winner) return { dealt: 0, reacted: null };
  const defSide = getSide(state, defSideKey);
  const target = defSide.chars[charIdx];
  if (!target || target.hp <= 0) return { dealt: 0, reacted: null };

  const elem: DamageElem = opts.elem || 'phys';
  const allowReaction = opts.allowReaction !== false;
  let dmg = amount;
  let reacted: string | null = null;
  let bonusText = '';
  let forceSwitch = false;
  let swirlEl: ElementId | null = null;
  let benchBounce: { dmg: number; elem: DamageElem; color: string } | null = null;

  const wasFrozen = target.frozen;
  let shattered = false;
  if (wasFrozen && opts.canShatterCheck !== false) {
    const canShatter = opts.forceShatter || (elem !== 'cryo' && elem !== 'hydro');
    if (canShatter) {
      target.frozen = false;
      shattered = true;
      dmg += 2;
      pushFx(state, { type: 'react', side: defSideKey, charIdx, text: '碎冰 +2', color: '#e2e8f0' });
    }
  }

  // Freeze aura team buffs from attacker's side
  if (wasFrozen && opts.sourceSide) {
    const src = getSide(state, opts.sourceSide);
    const fCount = (src.chars.some((c) => c.id === 'frieren' && c.hp > 0) ? 1 : 0) + (src.chars.some((c) => c.id === 'elfaria' && c.hp > 0) ? 1 : 0);
    dmg += fCount;
  }

  // Character atk bonus & prime (skill attacks only)
  if (opts.isSkill && opts.sourceSide && opts.sourceCharIdx !== undefined) {
    const attacker = getSide(state, opts.sourceSide).chars[opts.sourceCharIdx];
    if (attacker) {
      dmg += attacker.atkBonus + (attacker.primeHits > 0 ? 2 : 0);
    }
  }

  if (allowReaction && elem !== 'phys') {
    // Quicken pre-trigger
    if (target.quicken && (elem === 'electro' || elem === 'dendro')) {
      target.quicken = false;
      target.aura = null;
      dmg += 2 + (opts.sourceSide ? getSide(state, opts.sourceSide).chars[opts.sourceCharIdx ?? getSide(state, opts.sourceSide).activeIdx].mastery : 0);
      reacted = elem === 'electro' ? '超激化' : '蔓激化';
      bonusText = '激化 +2';
    } else {
      const r = reactionBetween(target.aura, elem);
      if (r) {
        reacted = r.name;
        let masteryBonus = 0;
        let attackerRef: CharState | null = null;
        if (opts.sourceSide) {
          const ss = getSide(state, opts.sourceSide);
          attackerRef = ss.chars[opts.sourceCharIdx ?? ss.activeIdx] || null;
          ss.reactionsTriggered += 1;
        }
        switch (r.effect) {
          case 'amp':
            dmg = Math.round(dmg * r.mult);
            bonusText = `伤害 ×${r.mult}`;
            break;
          case 'overload':
            dmg += 2; forceSwitch = true;
            bonusText = '爆炸 +2 · 强制击退换人';
            break;
          case 'superconduct':
            dmg += 1; benchBounce = { dmg: 2, elem: 'phys', color: '#a5f3fc' };
            bonusText = '寒冰冲击 · 后台受 2 伤';
            break;
          case 'electro':
            dmg += 1; benchBounce = { dmg: 1, elem: 'electro', color: '#c084fc' };
            bonusText = '雷链弹射后台 1 伤';
            break;
          case 'freeze':
            target.frozen = true; target.aura = 'cryo';
            bonusText = '目标冻结！无法攻击';
            break;
          case 'swirl':
            swirlEl = (target.aura && target.aura !== 'anemo' && target.aura !== 'geo' && target.aura !== 'dendro') ? target.aura : (elem === 'anemo' ? target.aura : elem);
            if (swirlEl === 'dendro') swirlEl = null;
            dmg += 1;
            bonusText = swirlEl ? `扩散${ELEMENTS[swirlEl].name}！传染后台` : '扩散 +1';
            break;
          case 'burn':
            dmg += 1; target.aura = 'pyro';
            bonusText = '烈焰灼烧 +1';
            break;
          case 'bloom':
            dmg += 2; target.aura = null;
            bonusText = '草原核爆裂 +2';
            break;
          case 'quicken':
            target.quicken = true; target.aura = 'dendro';
            bonusText = '进入原激化状态';
            break;
          case 'crystal':
            dmg += 1; target.aura = null;
            if (attackerRef && attackerRef.hp > 0) {
              attackerRef.shield += 2;
              pushFx(state, { type: 'shield', side: opts.sourceSide, charIdx: opts.sourceCharIdx, text: '结晶盾 +2', color: '#fde047' });
            }
            bonusText = '结晶护主 · 自身 +2 盾';
            break;
        }
        if (attackerRef && attackerRef.mastery > 0 && r.effect !== 'freeze' && r.effect !== 'quicken') {
          dmg += attackerRef.mastery;
        }
        if (!['freeze', 'burn', 'electro', 'quicken'].includes(r.effect)) {
          target.aura = null;
        }
      } else if (elem !== 'anemo' && elem !== 'geo') {
        target.aura = elem;
      }
    }
  }

  if (reacted) {
    state.lastReaction = { name: reacted, kind: '', color: reactionColorFor(reacted), pair: '', bonusText, nonce: ++state.nextId };
    pushFx(state, { type: 'react', side: defSideKey, charIdx, text: reacted, sub: bonusText, color: reactionColorFor(reacted) });
    pushLog(state, `✦ 触发元素反应【${reacted}】${bonusText ? `：${bonusText}` : ''}`, 'react', reactionColorFor(reacted));
    // Elaina passive: on swirl, shield current player/front active on her team
    if (reacted.startsWith('扩散') && opts.sourceSide) {
      const ss = getSide(state, opts.sourceSide);
      if (ss.chars.some((c) => c.id === 'elaina' && c.hp > 0)) {
        const f = ss.chars[ss.activeIdx];
        if (f && f.hp > 0) {
          f.shield += 1;
          pushFx(state, { type: 'shield', side: opts.sourceSide, charIdx: ss.activeIdx, text: '风灵庇护 +1盾', color: '#5eead4' });
        }
      }
    }
  }

  // Maple tank passive: damage reduction while shielded (not pierced)
  const hadShield = target.shield > 0;
  if (target.id === 'maple' && hadShield && !opts.pierceShield) {
    dmg = Math.max(0, dmg - 1);
  }

  let hpLoss = dmg;
  if (!opts.pierceShield && target.shield > 0 && dmg > 0) {
    const abs = Math.min(target.shield, dmg);
    target.shield -= abs;
    hpLoss = dmg - abs;
    pushFx(state, { type: 'shield', side: defSideKey, charIdx, text: `盾 -${abs}`, color: '#60a5fa' });
  }

  let hpDealt = 0;
  if (hpLoss > 0) {
    hpDealt = applyHpLoss(state, defSideKey, charIdx, hpLoss, opts.sourceSide, opts.sourceCharIdx, reacted || (shattered ? '碎冰' : undefined));
  } else if (dmg === 0) {
    pushFx(state, { type: 'shield', side: defSideKey, charIdx, text: '格挡 0 伤', color: '#93c5fd' });
  } else {
    pushFx(state, { type: 'damage', side: defSideKey, charIdx, text: '护盾抵挡', color: '#93c5fd' });
  }

  // Energy gain on taking hit
  if (dmg > 0 && target.hp > 0) {
    target.energy = Math.min(3, target.energy + 1);
  }

  // Asuna armor-pierce passive (1 direct HP damage through shields on skill attacks)
  if (opts.isSkill && opts.sourceCharIdx !== undefined && opts.sourceSide) {
    const attacker = getSide(state, opts.sourceSide).chars[opts.sourceCharIdx];
    if (attacker && attacker.id === 'asuna' && attacker.hp > 0 && hadShield && target.hp > 0) {
      applyHpLoss(state, defSideKey, charIdx, 1, opts.sourceSide, opts.sourceCharIdx, '穿甲');
    }
  }

  // Thorns reflection
  if ((opts.allowThorns !== false) && opts.isSkill && target.thorns > 0 && target.hp > 0 && opts.sourceSide && opts.sourceCharIdx !== undefined && !state.winner) {
    const reflect = target.thorns;
    pushLog(state, `🛡️ 毒龙反甲反弹 ${reflect} 点岩伤！`, 'hit', '#c084fc');
    dealDamage(state, opts.sourceSide, opts.sourceCharIdx, reflect, { elem: 'geo', allowReaction: false, allowThorns: false, sourceSide: defSideKey, isSkill: false });
  }

  // Post-hit reactive effects (guarded against state.winner for cleanliness, safe to continue if characters still alive)
  if (swirlEl) {
    const spreadColor = ELEMENTS[swirlEl].color;
    for (let j = 0; j < defSide.chars.length; j++) {
      const c = defSide.chars[j];
      if (j !== charIdx && c.hp > 0) {
        // Apply 1 swirl elemental damage + spread aura without recursive full chain explosion
        applyAuraDirect(state, defSideKey, j, swirlEl, spreadColor);
        applyHpLoss(state, defSideKey, j, 1, opts.sourceSide, opts.sourceCharIdx, '扩散');
      }
    }
  }
  if (benchBounce && !state.winner) {
    for (let j = 0; j < defSide.chars.length; j++) {
      const c = defSide.chars[j];
      if (j !== charIdx && c.hp > 0) {
        let rem = benchBounce.dmg;
        if (c.shield > 0) {
          const ab = Math.min(c.shield, rem); c.shield -= ab; rem -= ab;
          pushFx(state, { type: 'shield', side: defSideKey, charIdx: j, text: `盾 -${ab}`, color: '#93c5fd' });
        }
        if (rem > 0) applyHpLoss(state, defSideKey, j, rem, opts.sourceSide, opts.sourceCharIdx, '余波');
        if (c.hp > 0) c.energy = Math.min(3, c.energy + 1);
      }
    }
  }
  if (forceSwitch && !state.winner) {
    const alive = aliveIndices(defSide).filter((i) => i !== defSide.activeIdx);
    if (alive.length > 0) {
      const nextIdx = alive[0];
      pushLog(state, `💥 超载冲击波将敌方前台轰退，强制切换为【${CHARACTERS[defSide.chars[nextIdx].id].name}】！`, 'hit', '#f87171');
      defSide.activeIdx = nextIdx;
      defSide.chars[nextIdx].justSwitched = true;
      pushFx(state, { type: 'switch', side: defSideKey, charIdx: nextIdx, text: '强制换位！', color: '#f87171' });
    }
  }

  return { dealt: hpDealt, reacted };
}

function applyAuraDirect(state: MatchState, sideKey: SideKey, charIdx: number, el: ElementId, color: string) {
  const c = getSide(state, sideKey).chars[charIdx];
  if (!c || c.hp <= 0) return;
  // Simple non-recursive attachment (swirl spreads pure aura)
  c.aura = el;
  pushFx(state, { type: 'buff', side: sideKey, charIdx, text: `附着·${ELEMENTS[el].name}`, color });
}

function reactionColorFor(name: string): string {
  if (name.includes('蒸发')) return '#7dd3fc';
  if (name.includes('融化') || name.includes('碎冰')) return '#fdba74';
  if (name.includes('超载')) return '#f87171';
  if (name.includes('超导')) return '#a5f3fc';
  if (name.includes('感电')) return '#c084fc';
  if (name.includes('冻结')) return '#67e8f9';
  if (name.includes('扩散')) return '#5eead4';
  if (name.includes('结晶')) return '#fde047';
  if (name.includes('激化')) return '#c084fc';
  if (name.includes('燃烧')) return '#fb923c';
  if (name.includes('绽放')) return '#bef264';
  return '#fde68a';
}

// Estimate damage without mutating state (for UI preview & AI decisions)
export function estimateSkillDamage(state: MatchState, side: SideKey, kind: 'normal' | 'skill'): number {
  const s = getSide(state, side);
  const e = getSide(state, otherSide(side));
  const atk = s.chars[s.activeIdx];
  const def = e.chars[e.activeIdx];
  if (!atk || !def) return 0;
  let base = kind === 'normal' ? 3 : 3;
  const id = atk.id;
  if (id === 'elaina') base = kind === 'normal' ? 3 : 4;
  else if (id === 'frieren') base = kind === 'normal' ? 3 : (def.frozen ? 5 : 3);
  else if (id === 'maple') base = 2;
  else if (id === 'zy') base = kind === 'normal' ? 3 : 4;
  else if (id === 'sally') base = kind === 'normal' ? 3 : (atk.justSwitched ? 6 : 4);
  else if (id === 'kirito') base = kind === 'normal' ? 3 + atk.combo : 3;
  else if (id === 'asuna') base = kind === 'normal' ? 3 : 4;
  else if (id === 'will') base = kind === 'normal' ? 3 : 4;
  else if (id === 'coco') base = kind === 'normal' ? 3 : 2;
  else if (id === 'aura') {
    if (kind === 'skill') return def.shield <= atk.shield + 2 ? 5 : 2;
    base = 3;
  } else if (id === 'elfaria') base = kind === 'normal' ? 3 : 2;
  return estimateRawHit(base, elemOf(id), atk, def, id);
}

function estimateRawHit(base: number, elem: DamageElem, atk: CharState | undefined, def: CharState, atkId: string): number {
  let d = base + (atk ? atk.atkBonus + (atk.primeHits > 0 ? 2 : 0) : 0);
  const elemName = (elem === 'phys' ? '' : ELEMENTS[elem as ElementId]?.name) || '';
  void elemName; void atkId;
  if (def.frozen && elem !== 'cryo' && elem !== 'hydro') d += 2;
  if (def.quicken && (elem === 'electro' || elem === 'dendro')) {
    d += 2;
  } else {
    const r = elem === 'phys' ? null : reactionBetween(def.aura, elem);
    if (r) {
      if (r.effect === 'amp') d = Math.round(d * r.mult);
      else if (r.effect === 'overload' || r.effect === 'electro' || r.effect === 'burn' || r.effect === 'swirl' || r.effect === 'crystal') d += r.effect === 'overload' ? 2 : 1;
      else if (r.effect === 'superconduct') d += 1;
      else if (r.effect === 'bloom') d += 2;
    } else if (elem !== 'phys' && elem !== 'anemo' && elem !== 'geo') {
      // applying new aura
    }
  }
  let hpDmg = d;
  if (def.shield > 0) hpDmg = Math.max(0, d - def.shield);
  return hpDmg;
}

// ---------- Turn Flow ----------
function ensureTurnConsistency(state: MatchState) {
  if (state.winner) return;
  if (getSide(state, state.turn).passed) {
    state.turn = otherSide(state.turn);
  }
}

export function afterAction(state: MatchState, side: SideKey, isFast: boolean) {
  if (state.winner) return;
  state.pending = null;
  if (isFast) {
    ensureTurnConsistency(state);
    checkBothPassed(state);
    return;
  }
  const opp = otherSide(side);
  if (getSide(state, opp).passed) {
    state.turn = side; // opponent already passed, we keep acting
  } else {
    state.turn = opp;
  }
  checkBothPassed(state);
}

function checkBothPassed(state: MatchState) {
  if (state.winner) return;
  if (state.player.passed && state.ai.passed) {
    endRound(state);
  }
}

export function requestEndTurn(state: MatchState, side: SideKey): ActionResult {
  if (state.winner) return { ok: false, reason: '对局已结束' };
  const s = getSide(state, side);
  if (state.turn !== side || s.passed) return { ok: false, reason: '当前无法结束回合' };
  s.passed = true;
  s.selectedDice = [];
  state.pending = null;
  pushLog(state, `${side === 'player' ? '我方' : '对方'}宣布结束本轮行动。`, 'turn');
  const opp = otherSide(side);
  if (getSide(state, opp).passed) {
    endRound(state);
  } else {
    state.turn = opp;
    pushLog(state, state.turn === 'player' ? '轮到我方继续行动（对方已结束本轮）。' : '轮到对方行动……', 'turn', '#fbbf24');
  }
  return { ok: true };
}

export function endRound(state: MatchState) {
  if (state.winner) return;
  const prevRound = state.round;
  pushLog(state, `—— 第 ${prevRound} 轮结束 · 支援区与持续效果结算 ——`, 'turn', '#94a3b8');

  const order: SideKey[] = state.firstPlayer === 'player' ? ['player', 'ai'] : ['ai', 'player'];
  for (const sk of order) {
    if (state.winner) return;
    const s = getSide(state, sk);
    const eKey = otherSide(sk);
    const es = getSide(state, eKey);
    // Summons attack enemy active
    for (const sm of s.summons) {
      if (state.winner) return;
      if (es.chars[es.activeIdx] && es.chars[es.activeIdx].hp > 0) {
        pushLog(state, `✦ 召唤物「${sm.name}」发动攻击（${sm.dmg} 点${ELEMENTS[sm.elem].name}伤）！`, 'hit', sm.color);
        dealDamage(state, eKey, es.activeIdx, sm.dmg, { elem: sm.elem, sourceSide: sk, canShatterCheck: true });
      }
      sm.roundsLeft -= 1;
    }
    s.summons = s.summons.filter((x) => x.roundsLeft > 0);

    // Poison DoT & clear round buffs
    for (let i = 0; i < s.chars.length; i++) {
      const c = s.chars[i];
      if (c.hp <= 0) continue;
      if (c.poisonRounds > 0) {
        c.poisonRounds -= 1;
        if (c.shield > 0) c.shield = Math.max(0, c.shield - 1);
        dealDamage(state, sk, i, 2, { elem: 'dendro', allowReaction: false, label: '剧毒' });
        pushLog(state, `☠️ 「${CHARACTERS[c.id].name}」受到剧毒侵蚀（2 点草伤 + 腐蚀护盾）。`, 'hit', '#c084fc');
        if (state.winner) return;
      }
    }
    for (const c of s.chars) { c.thorns = 0; c.justSwitched = false; }

    drawCards(state, sk, 2);
  }

  for (const sk of ['player', 'ai'] as SideKey[]) {
    const s = getSide(state, sk);
    s.dice = rollDice(state, 8);
    s.selectedDice = [];
    s.rerollLeft = 1;
    s.tuningLeft = 2;
    s.passed = false;
    s.stepsThisTurn = 0;
  }

  state.round = prevRound + 1;
  state.firstPlayer = state.firstPlayer === 'player' ? 'ai' : 'player';
  state.turn = state.firstPlayer;
  state.pending = null;
  pushLog(state, `—— 第 ${state.round} 轮开始 · 重新投掷 8 枚元素骰 · 本轮先手：${state.turn === 'player' ? '我方' : '对方'} ——`, 'turn', '#fbbf24');
  pushFx(state, { type: 'dice', text: '新回合掷骰！', color: '#fde68a' });
}

// ---------- Player / Common Actions ----------

export function toggleDie(state: MatchState, index: number): void {
  const s = state.player;
  if (state.winner || state.turn !== 'player' || s.passed) return;
  if (index < 0 || index >= s.dice.length) return;
  const pos = s.selectedDice.indexOf(index);
  if (pos >= 0) s.selectedDice.splice(pos, 1);
  else s.selectedDice.push(index);
}

export function rerollDice(state: MatchState, side: SideKey = 'player'): ActionResult {
  const s = getSide(state, side);
  if (state.winner || state.turn !== side || s.passed) return { ok: false, reason: '当前无法重投' };
  if (s.rerollLeft <= 0) { if (side === 'player') toast(state, '本轮的免费重投次数已用完（可用手牌「调谐卷轴」或「元素调和」换骰）'); return { ok: false, reason: '重投次数已用完' }; }
  if (s.selectedDice.length === 0) { if (side === 'player') toast(state, '请先点击上方元素骰，勾选想要重投的骰子！', '#fde68a'); return { ok: false, reason: '未选中骰子' }; }
  for (const idx of s.selectedDice) {
    if (idx >= 0 && idx < s.dice.length) s.dice[idx] = DICE_POOL[randInt(state, DICE_POOL.length)];
  }
  s.rerollLeft -= 1;
  s.selectedDice = [];
  pushLog(state, `${side === 'player' ? '我方' : '对方'}使用免费重投，重新投掷了选中的元素骰。`, 'info', '#5eead4');
  pushFx(state, { type: 'dice', side, text: '重投元素骰！', color: '#5eead4' });
  return { ok: true };
}

export function tuneDice(state: MatchState, side: SideKey, handIndex: number, dieIndices?: number[]): ActionResult {
  const s = getSide(state, side);
  if (state.winner || state.turn !== side || s.passed) return { ok: false, reason: '当前无法调和' };
  if (s.tuningLeft <= 0) { if (side === 'player') toast(state, '本轮元素调和次数（2 次）已用完'); return { ok: false, reason: '调和次数已用完' }; }
  if (handIndex < 0 || handIndex >= s.hand.length) return { ok: false, reason: '无效手牌' };
  const activeEl = elemOf(s.chars[s.activeIdx].id);
  const selected = (dieIndices || s.selectedDice).filter((i) => i >= 0 && i < s.dice.length && s.dice[i] !== 'omni').slice(0, 3);
  let targets = selected;
  if (targets.length === 0) {
    // auto pick non-matching dice
    targets = s.dice.map((d, i) => ({ d, i })).filter((x) => x.d !== 'omni' && x.d !== activeEl).map((x) => x.i).slice(0, 2);
  }
  if (targets.length === 0) { if (side === 'player') toast(state, '当前没有需要转换的非本系骰子！', '#fde68a'); return { ok: false, reason: '没有可转换的骰子' }; }
  for (const i of targets) s.dice[i] = activeEl;
  const cardName = TACTIC_CARDS[s.hand[handIndex]].name;
  s.discard.push(s.hand[handIndex]);
  s.hand.splice(handIndex, 1);
  s.tuningLeft -= 1;
  s.selectedDice = [];
  pushLog(state, `🎲 元素调和：弃掉「${cardName}」，将 ${targets.length} 枚骰子转化为【${DICE_NAME[activeEl]}】骰（剩余调和 ${s.tuningLeft} 次）。`, 'info', '#5eead4');
  pushFx(state, { type: 'dice', side, text: `调和为${DICE_NAME[activeEl]}骰 ×${targets.length}`, color: '#5eead4' });
  afterAction(state, side, true); // fast action
  return { ok: true };
}

export function switchActive(state: MatchState, side: SideKey, toIdx: number): ActionResult {
  const s = getSide(state, side);
  if (state.winner) return { ok: false, reason: '对局已结束' };
  if (state.turn !== side || s.passed) return { ok: false, reason: '未轮到行动方' };
  if (toIdx < 0 || toIdx >= s.chars.length) return { ok: false, reason: '无效位置' };
  if (toIdx === s.activeIdx) return { ok: false, reason: '该角色已在场上' };
  if (s.chars[toIdx].hp <= 0) return { ok: false, reason: '该角色已战斗不能' };
  const cost = getSwitchCost(state, side);
  const p = planGenericPayment(s.dice, cost);
  if (!p.ok) { if (side === 'player') toast(state, `切换角色需要 ${cost} 枚任意元素骰（当前任意骰不足）`); return { ok: false, reason: '骰子不足' }; }
  consumeDiceIndices(s, p.indices);
  s.activeIdx = toIdx;
  const nc = s.chars[toIdx];
  nc.justSwitched = true;
  state.pending = null;
  pushLog(state, `🔄 ${side === 'player' ? '我方' : '对方'}切换角色：【${CHARACTERS[nc.id].name}】登场！（消耗 ${cost} 枚骰子）`, 'turn', '#93c5fd');
  pushFx(state, { type: 'switch', side, charIdx: toIdx, text: `${CHARACTERS[nc.id].name} 登场`, color: CHARACTERS[nc.id].color });
  afterAction(state, side, false);
  return { ok: true };
}

export function useSkill(state: MatchState, side: SideKey, kind: 'normal' | 'skill' | 'burst'): ActionResult {
  const chk = canUseSkill(state, side, kind);
  if (!chk.ok) { if (side === 'player') toast(state, chk.reason, '#fde68a'); return { ok: false, reason: chk.reason }; }
  const meSide = getSide(state, side);
  const enSideKey = otherSide(side);
  const meIdx = meSide.activeIdx;
  const atk = meSide.chars[meIdx];
  const cd = CHARACTERS[atk.id];
  const targetIdx = getSide(state, enSideKey).activeIdx;

  if (kind === 'burst') {
    atk.energy = 0;
  } else {
    consumeDiceIndices(meSide, chk.indices);
    atk.energy = Math.min(3, atk.energy + (kind === 'normal' ? 1 : 2));
  }

  pushLog(state, `${side === 'player' ? '🌟 我方' : '⚠️ 对方'}【${cd.name}】施放${kind === 'burst' ? `元素爆发「${cd.burstName}」` : kind === 'skill' ? `战技「${cd.skill.name}」` : `普攻「${cd.normal.name}」`}！`, kind === 'burst' ? 'turn' : 'hit', cd.color);

  if (kind === 'burst') {
    state.lastBurst = { side, charId: atk.id, name: cd.burstName, quote: cd.quote, color: cd.color, art: cd.art, nonce: ++state.nextId };
  }

  const hitEnemy = (idx: number, base: number, elem: DamageElem, extra?: Partial<DealOpts>) => dealDamage(state, enSideKey, idx, base, {
    elem, sourceSide: side, sourceCharIdx: meIdx, isSkill: kind !== 'burst' || extra?.isSkill || false, ...extra,
  });
  const selfShield = (n: number, label: string) => {
    if (atk.hp > 0) {
      atk.shield += n;
      pushFx(state, { type: 'shield', side, charIdx: meIdx, text: `${label} +${n}盾`, color: '#93c5fd' });
    }
  };

  if (kind === 'normal') {
    const beforePrime = atk.primeHits;
    switch (atk.id) {
      case 'kirito': {
        const c = atk.combo; atk.combo = 0;
        if (c > 0) pushFx(state, { type: 'buff', side, charIdx: meIdx, text: `连击释放 ×${c}`, color: '#38bdf8' });
        hitEnemy(targetIdx, 3 + c, 'electro');
        break;
      }
      default:
        hitEnemy(targetIdx, 3, cd.elem);
    }
    if (beforePrime > 0 && atk.primeHits > 0) atk.primeHits -= 1;
  } else if (kind === 'skill') {
    const beforePrime = atk.primeHits;
    switch (atk.id) {
      case 'elaina':
        hitEnemy(targetIdx, 4, 'anemo'); selfShield(2, '旋风壁'); break;
      case 'frieren': {
        hitEnemy(targetIdx, 3, 'cryo');
        const t = getSide(state, enSideKey).chars[targetIdx];
        if (t && t.hp > 0 && t.frozen) {
          pushLog(state, `❄️ 冰冻结界追加冰枪穿刺！`, 'hit', '#a5f3fc');
          hitEnemy(targetIdx, 2, 'cryo', { allowReaction: false });
        }
        break;
      }
      case 'maple': {
        const es = getSide(state, enSideKey);
        const tc = es.chars[targetIdx];
        const eaten = tc ? Math.min(4, tc.shield) : 0;
        if (tc && eaten > 0) {
          tc.shield -= eaten;
          pushFx(state, { type: 'shield', side: enSideKey, charIdx: targetIdx, text: `被恶食吞掉 -${eaten}盾`, color: '#c084fc' });
        }
        atk.shield += eaten + 1;
        hitEnemy(targetIdx, 2, 'geo');
        if (eaten > 0) healChar(state, side, meIdx, 2);
        break;
      }
      case 'zy': {
        hitEnemy(targetIdx, 4, 'hydro');
        addSummon(state, side, 'water_prison');
        // Zy passive: convert up to 2 non-hydro non-omni dice into hydro
        let conv = 0;
        for (let i = 0; i < meSide.dice.length && conv < 2; i++) {
          if (meSide.dice[i] !== 'hydro' && meSide.dice[i] !== 'omni') { meSide.dice[i] = 'hydro'; conv++; }
        }
        if (conv > 0) pushFx(state, { type: 'dice', side, text: `圣龙反哺：${conv} 枚骰转为水`, color: '#38bdf8' });
        break;
      }
      case 'sally':
        hitEnemy(targetIdx, atk.justSwitched ? 6 : 4, 'electro'); break;
      case 'kirito':
        hitEnemy(targetIdx, 3, 'electro');
        if (atk.hp > 0) {
          atk.combo = Math.min(4, atk.combo + 2);
          pushFx(state, { type: 'buff', side, charIdx: meIdx, text: '连击点 +2', color: '#38bdf8' });
        }
        break;
      case 'asuna': {
        const r = hitEnemy(targetIdx, 4, 'pyro');
        if (r.reacted && atk.hp > 0) {
          healChar(state, side, meIdx, 2);
          pushLog(state, `✨ 亚丝娜「流星绯剑」借反应之力回复了生命！`, 'heal', '#fb7185');
        }
        break;
      }
      case 'will': {
        const r = hitEnemy(targetIdx, 4, 'pyro');
        if (r.reacted) {
          pushLog(state, `⚔️ 魔剑承载共鸣！追加 2 点炼狱斩伤害！`, 'react', '#f97316');
          hitEnemy(targetIdx, 2, 'pyro', { allowReaction: false });
        }
        break;
      }
      case 'coco':
        hitEnemy(targetIdx, 2, 'geo'); selfShield(2, '绘阵护盾'); drawCards(state, side, 1); break;
      case 'aura': {
        const es = getSide(state, enSideKey);
        const tc = es.chars[targetIdx];
        if (tc && tc.shield <= atk.shield + 2) {
          const steal = Math.min(1, tc.energy);
          if (steal > 0) {
            tc.energy -= steal;
            pushFx(state, { type: 'buff', side: enSideKey, charIdx: targetIdx, text: `能量被夺 -${steal}`, color: '#e879f9' });
          }
          hitEnemy(targetIdx, 5, 'electro');
          if (atk.hp > 0 && steal > 0) atk.energy = Math.min(3, atk.energy + steal);
          pushLog(state, `⚖️ 黄金天秤称量成功！阿乌拉吸走了对方的魔力能量！`, 'react', '#e879f9');
        } else {
          hitEnemy(targetIdx, 2, 'electro');
          selfShield(2, '天秤护壁');
        }
        break;
      }
      case 'elfaria':
        hitEnemy(targetIdx, 2, 'cryo'); addSummon(state, side, 'ice_lance'); break;
      default:
        hitEnemy(targetIdx, 3, cd.elem);
    }
    if (beforePrime > 0 && atk.primeHits > 0) atk.primeHits -= 1;
  } else {
    // Burst (energy-only)
    switch (atk.id) {
      case 'elaina': {
        hitEnemy(targetIdx, 5, 'anemo');
        const es = getSide(state, enSideKey);
        for (let j = 0; j < es.chars.length; j++) {
          if (j !== es.activeIdx && es.chars[j].hp > 0 && !state.winner) hitEnemy(j, 2, 'anemo');
        }
        break;
      }
      case 'frieren': {
        const t = getSide(state, enSideKey).chars[targetIdx];
        if (t && t.frozen) {
          pushLog(state, `🌟 极限贯穿！芙莉莲的杀人魔法无视冰壳护盾直贯灵魂！`, 'react', '#5eead4');
          hitEnemy(targetIdx, 8, 'cryo', { pierceShield: true, forceShatter: true });
          const t2 = getSide(state, enSideKey).chars[targetIdx];
          if (t2) { t2.frozen = false; t2.aura = null; }
        } else {
          hitEnemy(targetIdx, 6, 'cryo');
        }
        break;
      }
      case 'maple': {
        for (let j = 0; j < meSide.chars.length; j++) {
          if (meSide.chars[j].hp > 0) {
            meSide.chars[j].shield += 3;
            pushFx(state, { type: 'shield', side, charIdx: j, text: '机械神装甲 +3盾', color: '#fde047' });
          }
        }
        atk.thorns = 2;
        pushFx(state, { type: 'buff', side, charIdx: meIdx, text: '毒龙反甲 · 反弹2', color: '#c084fc' });
        hitEnemy(targetIdx, 4, 'geo');
        break;
      }
      case 'zy': {
        hitEnemy(targetIdx, 6, 'hydro');
        if (atk.hp > 0) {
          atk.frozen = false; atk.poisonRounds = 0;
          healChar(state, side, meIdx, 2);
        }
        break;
      }
      case 'sally': {
        hitEnemy(targetIdx, 5, 'electro');
        const es = getSide(state, enSideKey);
        const benches = aliveIndices(es).filter((i) => i !== es.activeIdx);
        const tPool = benches.length > 0 ? benches : (es.chars[es.activeIdx].hp > 0 ? [es.activeIdx] : []);
        if (tPool.length > 0 && !state.winner) {
          const pick = tPool[randInt(state, tPool.length)];
          pushLog(state, `🌙 莎莉的残影刀光追击到了敌方【${CHARACTERS[es.chars[pick].id].name}】！`, 'hit', '#a78bfa');
          hitEnemy(pick, 3, 'electro');
        }
        break;
      }
      case 'kirito': {
        const c = atk.combo; atk.combo = 0;
        const total = 5 + c * 2;
        pushLog(state, `⚡ 星爆气流斩！${7 + c * 2} 段幻影剑光倾泻而出（${c} 层连击加成）！`, 'turn', '#38bdf8');
        hitEnemy(targetIdx, total, 'electro');
        break;
      }
      case 'asuna': {
        for (let k = 0; k < 3; k++) {
          const es = getSide(state, enSideKey);
          const cur = es.activeIdx;
          if (state.winner || es.chars[cur].hp <= 0) break;
          pushFx(state, { type: 'buff', side, charIdx: meIdx, text: `闪光连刺 第${k + 1}剑`, color: '#fb7185' });
          hitEnemy(cur, 2, 'pyro');
        }
        break;
      }
      case 'will':
        hitEnemy(targetIdx, 5, 'pyro');
        if (atk.hp > 0) {
          atk.primeHits = 2;
          pushFx(state, { type: 'buff', side, charIdx: meIdx, text: 'Prime 觉醒 · 伤害+2', color: '#38bdf8' });
        }
        break;
      case 'coco': {
        hitEnemy(targetIdx, 3, 'geo');
        const nextIdx = findNextAliveBench(meSide, meIdx);
        if (nextIdx >= 0) {
          meSide.activeIdx = nextIdx;
          const nc = meSide.chars[nextIdx];
          nc.shield += 4;
          nc.energy = Math.min(3, nc.energy + 2);
          nc.justSwitched = true;
          pushFx(state, { type: 'switch', side, charIdx: nextIdx, text: `天翔接应！${CHARACTERS[nc.id].name} 连携登场`, color: '#60a5fa' });
          pushLog(state, `🪂 天翔滑翔阵启动！【${CHARACTERS[nc.id].name}】借势登场并直接获得 4 护盾与 2 能量，我方继续行动！`, 'turn', '#60a5fa');
        }
        afterAction(state, side, true); // special: does not pass turn
        return { ok: true };
      }
      case 'aura': {
        const t = getSide(state, enSideKey).chars[targetIdx];
        if (t && t.hp <= 6) {
          pushLog(state, `⚖️ 处刑判定！目标生命低于 6，「千年服从」伤害翻倍至 10 点！`, 'turn', '#e879f9');
          hitEnemy(targetIdx, 10, 'electro');
        } else {
          hitEnemy(targetIdx, 5, 'electro');
        }
        break;
      }
      case 'elfaria': {
        const t = getSide(state, enSideKey).chars[targetIdx];
        if (t && t.frozen) {
          t.frozen = false; t.aura = null;
          pushLog(state, `❄️ 极光王冠引发冰晶共振碎裂：9 点碎冰重击！`, 'react', '#a5f3fc');
          hitEnemy(targetIdx, 9, 'cryo');
        } else {
          hitEnemy(targetIdx, 5, 'cryo');
          const t2 = getSide(state, enSideKey).chars[targetIdx];
          if (t2 && t2.hp > 0) { t2.frozen = true; t2.aura = 'cryo'; }
        }
        const es = getSide(state, enSideKey);
        for (let j = 0; j < es.chars.length; j++) {
          if (j !== es.activeIdx && es.chars[j].hp > 0) applyAuraDirect(state, enSideKey, j, 'cryo', '#a5f3fc');
        }
        break;
      }
      default:
        hitEnemy(targetIdx, 6, cd.elem);
    }
  }

  afterAction(state, side, false);
  return { ok: true };
}

function findNextAliveBench(s: SideState, fromIdx: number): number {
  for (let k = 1; k < s.chars.length; k++) {
    const idx = (fromIdx + k) % s.chars.length;
    if (idx !== s.activeIdx && s.chars[idx].hp > 0) return idx;
  }
  return -1;
}

// ---------- Tactic Cards ----------
export function isCardPlayable(state: MatchState, side: SideKey, handIndex: number): { ok: boolean; reason: string; indices: number[] } {
  const s = getSide(state, side);
  if (state.winner) return { ok: false, reason: '对局已结束', indices: [] };
  if (state.turn !== side || s.passed) return { ok: false, reason: '未轮到你的行动时机', indices: [] };
  if (handIndex < 0 || handIndex >= s.hand.length) return { ok: false, reason: '手牌不存在', indices: [] };
  const def = TACTIC_CARDS[s.hand[handIndex]];
  if (!def) return { ok: false, reason: '未知卡牌', indices: [] };
  const p = planGenericPayment(s.dice, def.costAny);
  if (!p.ok) return { ok: false, reason: `需要 ${def.costAny} 枚任意元素骰（万能骰也可）`, indices: [] };
  if (def.targetMode !== 'none') {
    const pool = validTargetsFor(state, side, def.targetMode);
    if (pool.length === 0) return { ok: false, reason: '场上没有符合条件的目标', indices: [] };
  }
  return { ok: true, reason: '', indices: p.indices };
}

export function validTargetsFor(state: MatchState, side: SideKey, mode: TargetMode): number[] {
  if (mode === 'none') return [];
  const own = getSide(state, side);
  const enemy = getSide(state, otherSide(side));
  if (mode === 'allyBench') return aliveIndices(own).filter((i) => i !== own.activeIdx);
  if (mode === 'allyAny') return aliveIndices(own);
  if (mode === 'enemyAny') return aliveIndices(enemy);
  return [];
}

export function defaultTargetFor(state: MatchState, side: SideKey, mode: TargetMode): number {
  const own = getSide(state, side);
  const pool = validTargetsFor(state, side, mode);
  if (pool.length === 0) return -1;
  if (mode === 'allyBench') return pool[0];
  if (mode === 'allyAny') {
    // choose frozen ally first, else most wounded, else active
    const frozenAlly = pool.find((i) => own.chars[i].frozen);
    if (frozenAlly !== undefined) return frozenAlly;
    let best = own.activeIdx;
    let bestMissing = own.chars[best].maxHp - own.chars[best].hp;
    for (const i of pool) {
      const miss = own.chars[i].maxHp - own.chars[i].hp;
      if (miss > bestMissing) { best = i; bestMissing = miss; }
    }
    return best;
  }
  if (mode === 'enemyAny') return getSide(state, otherSide(side)).activeIdx;
  return -1;
}

export function playCard(state: MatchState, side: SideKey, handIndex: number, targetIdx?: number): ActionResult {
  const chk = isCardPlayable(state, side, handIndex);
  if (!chk.ok) { if (side === 'player') toast(state, chk.reason, '#fde68a'); return { ok: false, reason: chk.reason }; }
  const me = getSide(state, side);
  const cardId = me.hand[handIndex];
  const def = TACTIC_CARDS[cardId];

  let tIdx = targetIdx !== undefined ? targetIdx : -1;
  if (def.targetMode !== 'none') {
    if (tIdx < 0) {
      // In debug/AI path use default target; UI passes explicit target after picking (or default via direct button)
      tIdx = defaultTargetFor(state, side, def.targetMode);
    } else {
      const valid = validTargetsFor(state, side, def.targetMode);
      if (!valid.includes(tIdx)) {
        if (side === 'player') toast(state, '目标选择无效');
        return { ok: false, reason: '无效的目标' };
      }
    }
  }

  consumeDiceIndices(me, chk.indices);
  me.hand.splice(handIndex, 1);
  me.discard.push(cardId);
  me.cardsPlayed += 1;
  state.pending = null;

  pushLog(state, `${side === 'player' ? '🂠 我方打出' : '⚠️ 对方打出'}手牌【${def.name}】（${def.fast ? '快速行动' : '普通行动'}）`, 'info', def.color);

  // Coco passive: shield active front whenever hand played and coco alive in team
  if (me.chars.some((c) => c.id === 'coco' && c.hp > 0)) {
    const f = me.chars[me.activeIdx];
    if (f && f.hp > 0) {
      f.shield += 1;
      pushFx(state, { type: 'shield', side, charIdx: me.activeIdx, text: '可可绘阵 +1盾', color: '#60a5fa' });
    }
  }

  const enKey = otherSide(side);
  const en = getSide(state, enKey);
  const myFront = me.chars[me.activeIdx];

  switch (cardId) {
    case 'omni_stone':
      me.dice.push('omni', 'omni');
      if (me.dice.length > MAX_DICE) me.dice.length = MAX_DICE;
      pushFx(state, { type: 'dice', side, text: '+2 万能星彩骰', color: '#fde68a' });
      break;
    case 'wind_wings':
      if (tIdx >= 0 && tIdx !== me.activeIdx && me.chars[tIdx].hp > 0) {
        me.activeIdx = tIdx;
        me.chars[tIdx].justSwitched = true;
        pushFx(state, { type: 'switch', side, charIdx: tIdx, text: `乘风登场：${CHARACTERS[me.chars[tIdx].id].name}`, color: '#5eead4' });
      }
      break;
    case 'pancake':
      healChar(state, side, tIdx, 4);
      if (tIdx >= 0 && me.chars[tIdx].frozen) {
        me.chars[tIdx].frozen = false;
        pushFx(state, { type: 'heal', side, charIdx: tIdx, text: '解除冻结！', color: '#fde047' });
      }
      break;
    case 'grimoire_page':
      drawCards(state, side, 2);
      if (myFront.hp > 0) { myFront.energy = Math.min(3, myFront.energy + 1); pushFx(state, { type: 'buff', side, charIdx: me.activeIdx, text: '能量 +1', color: '#fde047' }); }
      break;
    case 'tuning_scroll': {
      const activeEl = elemOf(me.chars[me.activeIdx].id);
      const candidates = me.dice.map((d, i) => ({ d, i })).filter((x) => x.d !== 'omni' && x.d !== activeEl).map((x) => x.i);
      shuffleInPlace(state, candidates);
      const pick = candidates.slice(0, 3);
      for (const i of pick) me.dice[i] = activeEl;
      pushFx(state, { type: 'dice', side, text: `调谐 ${pick.length} 枚${DICE_NAME[activeEl]}骰`, color: '#a78bfa' });
      break;
    }
    case 'fern_bolt': {
      const r = dealDamage(state, enKey, tIdx, 3, { elem: 'electro', sourceSide: side, sourceCharIdx: me.activeIdx });
      const tc = en.chars[tIdx];
      void r;
      if (tc.hp <= 0) {
        drawCards(state, side, 1);
        pushLog(state, '菲伦的魔弹精准击倒目标，额外抽 1 张牌！', 'info', '#a78bfa');
      }
      break;
    }
    case 'zoltraak_scroll':
      dealDamage(state, enKey, en.activeIdx, 5, { elem: 'phys', sourceSide: side, sourceCharIdx: me.activeIdx, allowReaction: false });
      break;
    case 'crystal_wall':
      for (let j = 0; j < me.chars.length; j++) {
        if (me.chars[j].hp > 0) {
          me.chars[j].shield += 2;
          pushFx(state, { type: 'shield', side, charIdx: j, text: '+2 晶墙壁垒', color: '#fde047' });
        }
      }
      break;
    case 'spore_bomb':
      dealDamage(state, enKey, en.activeIdx, 1, { elem: 'dendro', sourceSide: side, sourceCharIdx: me.activeIdx });
      break;
    case 'sword_oil':
      if (tIdx >= 0) {
        me.chars[tIdx].atkBonus += 1;
        pushFx(state, { type: 'buff', side, charIdx: tIdx, text: '普攻/战技伤害 +1', color: '#f59e0b' });
      }
      break;
    case 'feather_circlet':
      if (tIdx >= 0) {
        me.chars[tIdx].mastery += 2;
        pushFx(state, { type: 'buff', side, charIdx: tIdx, text: '元素精通 +2', color: '#e879f9' });
      }
      break;
    case 'poison_soup': {
      dealDamage(state, enKey, en.activeIdx, 2, { elem: 'dendro', sourceSide: side, sourceCharIdx: me.activeIdx });
      const tc = en.chars[en.activeIdx];
      if (tc && tc.hp > 0) {
        tc.poisonRounds = 2;
        pushFx(state, { type: 'buff', side: enKey, charIdx: en.activeIdx, text: '中毒！持续2轮', color: '#c084fc' });
      }
      break;
    }
    case 'honey_cookie':
      healChar(state, side, me.activeIdx, 2);
      if (myFront.hp > 0) { myFront.energy = Math.min(3, myFront.energy + 2); pushFx(state, { type: 'buff', side, charIdx: me.activeIdx, text: '能量 +2', color: '#fde047' }); }
      break;
    case 'star_fate': {
      // handCountBefore includes this card (already spliced -> +1)
      const beforeCount = me.hand.length + 1;
      me.dice.push('omni');
      if (me.dice.length > MAX_DICE) me.dice.length = MAX_DICE;
      dealDamage(state, enKey, en.activeIdx, 2, { elem: 'phys', allowReaction: false, sourceSide: side });
      if (beforeCount <= 3) drawCards(state, side, 2);
      pushFx(state, { type: 'dice', side, text: '+1 万能骰', color: '#fbbf24' });
      break;
    }
    case 'meteor_storm':
      for (let j = 0; j < en.chars.length; j++) {
        if (en.chars[j].hp > 0 && !state.winner) {
          dealDamage(state, enKey, j, 3, { elem: 'pyro', sourceSide: side, sourceCharIdx: me.activeIdx });
        }
      }
      break;
  }

  afterAction(state, side, def.fast);
  return { ok: true };
}

// ---------- AI Decision Making (smart, single step per call, hard-capped) ----------
interface AiCandidate {
  score: number;
  label: string;
  run: () => ActionResult;
}

export function aiStep(state: MatchState, side: SideKey = 'ai'): string {
  if (state.winner) return 'finished';
  const s = getSide(state, side);
  if (state.turn !== side || s.passed) return 'not-turn';

  const oppIndex = state.opponentIndex;
  const smartness = side === 'ai' ? (OPPONENTS[oppIndex]?.smartness ?? 0.8) : 1;

  if (s.stepsThisTurn >= AI_MAX_STEPS) {
    pushLog(state, '行动步数已达本轮上限，强制结束行动。', 'system');
    requestEndTurn(state, side);
    return 'pass-limit';
  }

  const cands: AiCandidate[] = [];
  const front = s.chars[s.activeIdx];
  const enKey = otherSide(side);
  const es = getSide(state, enKey);
  const eFront = es.chars[es.activeIdx];
  const frontDef = CHARACTERS[front.id];

  // 1. Character skills
  if (!front.frozen) {
    const bChk = canUseSkill(state, side, 'burst');
    if (bChk.ok) {
      const sc = scoreBurstEstimate(state, side);
      cands.push({ score: sc + rngNext(state) * 4, label: `${frontDef.name}释放爆发`, run: () => useSkill(state, side, 'burst') });
    }
    for (const kind of ['skill', 'normal'] as const) {
      const chk = canUseSkill(state, side, kind);
      if (chk.ok) {
        const dmg = estimateSkillDamage(state, side, kind);
        let sc = dmg * 10;
        if (front.energy < 3) sc += kind === 'normal' ? 6 : 5;
        if (kind === 'skill') {
          if (front.id === 'maple') sc += eFront.shield > 0 ? 22 : 4;
          if (front.id === 'zy') sc += s.summons.length < 2 ? 16 : 4;
          if (front.id === 'elfaria') sc += s.summons.length < 2 ? 16 : 4;
          if (front.id === 'coco') sc += s.hand.length < 5 ? 12 : 6;
          if (front.id === 'kirito') sc += front.combo <= 2 ? 10 : 2;
          if (front.id === 'frieren') {
            // freezing setup value
            if (eFront.aura === 'hydro' || eFront.aura === 'cryo') sc += 14;
          }
          if (front.id === 'aura' && eFront.shield <= front.shield + 2) sc += 12;
        }
        // Energy spent on burst soon? don't over-attack into overkill waste
        if (eFront.hp + eFront.shield <= dmg) sc += 95; // lethal hit on active!
        cands.push({ score: sc + rngNext(state) * 4, label: `${frontDef.name}使用${kind === 'skill' ? '战技' : '普攻'}`, run: () => useSkill(state, side, kind) });
      }
    }
  }

  // 2. Switch character candidates
  const switchCost = getSwitchCost(state, side);
  const switchPay = planGenericPayment(s.dice, switchCost);
  if (switchPay.ok) {
    for (const j of aliveIndices(s)) {
      if (j === s.activeIdx) continue;
      const c = s.chars[j];
      let sc = 0;
      if (front.hp <= 2 && c.hp >= 5) sc = 34;
      if (front.frozen && c.energy >= 2) sc = Math.max(sc, 28);
      if (front.hp - c.hp <= -6) sc = Math.max(sc, 16);
      // Elemental counter switch: does c's element react strongly with enemy front aura?
      const cel = elemOf(c.id);
      const r = eFront.aura ? reactionBetween(eFront.aura, cel) : null;
      if (r) {
        const payAfterSwitch = planSkillPayment(
          s.dice.filter((_, i) => !switchPay.indices.includes(i)),
          cel, c.id ? CHARACTERS[c.id].skill.costMatch : 2, 0,
        );
        if (r.effect === 'amp' || r.effect === 'overload' || r.effect === 'freeze') {
          sc = Math.max(sc, payAfterSwitch.ok ? 42 : 28);
        } else if (payAfterSwitch.ok) {
          sc = Math.max(sc, 24);
        }
      }
      if (sc > 0) {
        cands.push({ score: sc + rngNext(state) * 3, label: `切换角色到 ${CHARACTERS[c.id].name}`, run: () => switchActive(state, side, j) });
      }
    }
  }

  // 3. Tactic cards
  for (let h = 0; h < s.hand.length; h++) {
    const chk = isCardPlayable(state, side, h);
    if (!chk.ok) continue;
    const cardId = s.hand[h];
    const def = TACTIC_CARDS[cardId];
    const scored = scoreCardPlay(state, side, cardId);
    if (scored.score <= 0) continue;
    cands.push({
      score: scored.score + (def.fast ? 8 : 0) + rngNext(state) * 3,
      label: `打出「${def.name}」`,
      run: () => playCard(state, side, h, scored.targetIdx),
    });
  }

  // 4. Manual elemental tuning (discard a low-value card to convert dice into active element)
  if (s.tuningLeft > 0 && !front.frozen) {
    // find whether we have a matching-element shortage for an attractive skill
    const skillNeed = frontDef.skill.costMatch;
    const matchCount = s.dice.filter((d) => d === frontDef.elem || d === 'omni').length;
    const missing = skillNeed - matchCount;
    if (missing > 0) {
      let worstH = -1, worstScore = 999;
      for (let h = 0; h < s.hand.length; h++) {
        const sc = scoreCardPlay(state, side, s.hand[h]).score;
        if (sc < worstScore) { worstScore = sc; worstH = h; }
      }
      // Also allow tuning away full-cost big spell if we lack dice to ever cast it
      if (worstH >= 0 && worstScore < 30) {
        cands.push({
          score: 24 + (missing >= 2 ? 8 : 0),
          label: `元素调和：弃牌换${DICE_NAME[frontDef.elem]}骰`,
          run: () => {
            const indices = s.dice.map((d, i) => ({ d, i })).filter((x) => x.d !== 'omni' && x.d !== frontDef.elem).map((x) => x.i).slice(0, 2);
            return tuneDice(state, side, worstH, indices);
          },
        });
      }
    }
  }

  // Filter weak moves: only act if candidate beats threshold
  const good = cands.filter((c) => c.score >= 10);
  if (good.length === 0) {
    requestEndTurn(state, side);
    return 'pass';
  }

  good.sort((a, b) => b.score - a.score);
  let chosen = good[0];
  // Lower-smartness opponents sometimes pick a suboptimal top move (feels human, easier on newcomers)
  if (rngNext(state) > smartness && good.length > 1) {
    const pool = good.slice(0, Math.min(4, good.length));
    chosen = pool[randInt(state, pool.length)];
  }

  const res = chosen.run();
  s.stepsThisTurn += 1;
  if (!res.ok) {
    // Safety fallback: never get stuck on a failed candidate
    requestEndTurn(state, side);
    return 'fallback-pass';
  }
  return chosen.label;
}

function scoreBurstEstimate(state: MatchState, side: SideKey): number {
  const s = getSide(state, side);
  const es = getSide(state, otherSide(side));
  const c = s.chars[s.activeIdx];
  const ef = es.chars[es.activeIdx];
  const id = c.id;
  let sc = 0;
  switch (id) {
    case 'elaina': {
      const main = estimateRawHit(5, 'anemo', c, ef, id);
      sc = main * 11;
      for (let i = 0; i < es.chars.length; i++) if (i !== es.activeIdx && es.chars[i].hp > 0) sc += Math.min(es.chars[i].hp, 2) * 9;
      break;
    }
    case 'frieren': {
      const base = ef.frozen ? 8 : 6;
      const hpLoss = ef.frozen ? Math.min(ef.hp, 8) : Math.max(0, base - ef.shield);
      sc = hpLoss * 12 + (ef.frozen ? 15 : 0);
      break;
    }
    case 'maple': {
      const allies = aliveIndices(s).length;
      sc = allies * 20 + estimateRawHit(4, 'geo', c, ef, id) * 10;
      break;
    }
    case 'zy':
      sc = estimateRawHit(6, 'hydro', c, ef, id) * 12 + Math.min(2, c.maxHp - c.hp) * 6;
      break;
    case 'sally':
      sc = estimateRawHit(5, 'electro', c, ef, id) * 11 + 26;
      break;
    case 'kirito':
      sc = estimateRawHit(5 + c.combo * 2, 'electro', c, ef, id) * 12 + (c.combo >= 3 ? 15 : 0);
      break;
    case 'asuna': {
      // 3 hits of 2 pyro
      sc = 6 * 10 + (ef.aura && reactionBetween(ef.aura, 'pyro') ? 24 : 0);
      break;
    }
    case 'will':
      sc = estimateRawHit(5, 'pyro', c, ef, id) * 11 + 22;
      break;
    case 'coco':
      sc = estimateRawHit(3, 'geo', c, ef, id) * 10 + (findNextAliveBench(s, s.activeIdx) >= 0 ? 36 : 0);
      break;
    case 'aura':
      sc = estimateRawHit(ef.hp <= 6 ? 10 : 5, 'electro', c, ef, id) * 12 + (ef.hp <= 6 ? 30 : 0);
      break;
    case 'elfaria':
      sc = (ef.frozen ? 9 : 5) * 12 + 20;
      break;
    default:
      sc = 60;
  }
  // Lethal bonus if expected HP damage can KO active front
  const expectedHpLoss = estimateBurstHpLoss(state, side);
  if (expectedHpLoss >= ef.hp) sc += 110;
  return sc;
}

function estimateBurstHpLoss(state: MatchState, side: SideKey): number {
  const s = getSide(state, side);
  const es = getSide(state, otherSide(side));
  const c = s.chars[s.activeIdx];
  const ef = es.chars[es.activeIdx];
  let base = 5;
  if (c.id === 'frieren') return ef.frozen ? Math.min(ef.hp, 8) : Math.max(0, Math.min(ef.hp, Math.max(0, 6 - ef.shield)));
  if (c.id === 'maple') base = 4;
  else if (c.id === 'zy') base = 6;
  else if (c.id === 'sally') base = 5;
  else if (c.id === 'kirito') base = 5 + c.combo * 2;
  else if (c.id === 'asuna') return Math.min(ef.hp, estimateRawHit(2, 'pyro', c, ef, c.id) * 3);
  else if (c.id === 'will') base = 5;
  else if (c.id === 'coco') base = 3;
  else if (c.id === 'aura') base = ef.hp <= 6 ? 10 : 5;
  else if (c.id === 'elfaria') base = ef.frozen ? 9 : 5;
  return estimateRawHit(base, elemOf(c.id), c, ef, c.id);
}

function scoreCardPlay(state: MatchState, side: SideKey, cardId: string): { score: number; targetIdx?: number } {
  const s = getSide(state, side);
  const es = getSide(state, otherSide(side));
  const front = s.chars[s.activeIdx];
  const eFront = es.chars[es.activeIdx];
  switch (cardId) {
    case 'omni_stone':
      return { score: s.dice.length <= 5 ? 34 : s.dice.length <= 8 ? 20 : 9 };
    case 'wind_wings': {
      const pool = validTargetsFor(state, side, 'allyBench');
      if (pool.length === 0) return { score: 0 };
      if (front.hp <= 3) {
        let best = pool[0];
        for (const j of pool) if (s.chars[j].hp > s.chars[best].hp) best = j;
        return { score: s.chars[best].hp > front.hp ? 38 : 8, targetIdx: best };
      }
      // Bring up high-energy benched carry if front already spent its energy
      let best = -1;
      for (const j of pool) if (s.chars[j].energy >= 3 && front.energy < 3) { best = j; break; }
      if (best >= 0 && !front.frozen) return { score: 28, targetIdx: best };
      if (front.frozen) return { score: 30, targetIdx: pool[0] };
      return { score: 5, targetIdx: pool[0] };
    }
    case 'pancake': {
      const pool = validTargetsFor(state, side, 'allyAny');
      if (pool.length === 0) return { score: 0 };
      let best = pool[0], bestScore = -999;
      for (const i of pool) {
        const c = s.chars[i];
        const miss = c.maxHp - c.hp;
        const sc = (c.frozen ? 30 : 0) + Math.min(4, miss) * 9;
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      return { score: bestScore > 0 ? bestScore + 4 : 2, targetIdx: best };
    }
    case 'grimoire_page':
      return { score: s.hand.length <= 4 ? 26 : 17 };
    case 'tuning_scroll': {
      const el = elemOf(front.id);
      const have = s.dice.filter((d) => d === el || d === 'omni').length;
      return { score: have < 3 ? 26 : 6 };
    }
    case 'fern_bolt': {
      let best = es.activeIdx, bestScore = -1;
      for (let j = 0; j < es.chars.length; j++) {
        const c = es.chars[j];
        if (c.hp <= 0) continue;
        const hpLoss = Math.max(0, 3 - c.shield);
        let sc = hpLoss * 11 + (j === es.activeIdx ? 4 : 0);
        // Pierce-ish finishers on low HP targets
        if (hpLoss >= c.hp) sc += (j === es.activeIdx ? 85 : 75);
        if (sc > bestScore) { bestScore = sc; best = j; }
      }
      return { score: bestScore, targetIdx: best };
    }
    case 'zoltraak_scroll': {
      const base = eFront.frozen ? 7 : 5;
      const hpLoss = Math.max(0, base - eFront.shield);
      return { score: hpLoss * 10 + (hpLoss >= eFront.hp ? 90 : 0) };
    }
    case 'crystal_wall': {
      const alive = aliveIndices(s).length;
      const avgShield = s.chars.reduce((a, c) => a + (c.hp > 0 ? c.shield : 0), 0) / Math.max(1, alive);
      return { score: alive * 13 - avgShield * 2 };
    }
    case 'spore_bomb':
      return { score: !eFront.aura ? 20 : eFront.aura === 'dendro' ? 4 : 14 };
    case 'sword_oil': {
      const pool = validTargetsFor(state, side, 'allyAny');
      if (pool.length === 0) return { score: 0 };
      const best = pool.includes(s.activeIdx) ? s.activeIdx : pool[0];
      return { score: s.chars[best].atkBonus >= 2 ? 6 : 18, targetIdx: best };
    }
    case 'feather_circlet': {
      const pool = validTargetsFor(state, side, 'allyAny');
      if (pool.length === 0) return { score: 0 };
      return { score: s.chars[pool[0]].mastery >= 4 ? 5 : 14, targetIdx: s.activeIdx };
    }
    case 'poison_soup':
      return { score: eFront.poisonRounds > 0 ? 8 : 28 };
    case 'honey_cookie': {
      const miss = front.maxHp - front.hp;
      return { score: (front.energy <= 1 ? 24 : front.energy < 3 ? 16 : 4) + Math.min(2, miss) * 5 };
    }
    case 'star_fate':
      return { score: s.hand.length <= 3 ? 30 : 18 };
    case 'meteor_storm': {
      const alive = aliveIndices(es).length;
      return { score: alive * 26 };
    }
    default:
      return { score: 10 };
  }
}
