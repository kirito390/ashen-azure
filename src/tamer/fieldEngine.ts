// 《星灵封印录》野外俯视角实时捕捉场景 — 纯逻辑仿真引擎（无 DOM，可 Node 测试）
import { T_MAPS, SPECIES_MAP, T_ITEM_MAP, typeEffect, TELEM_MAP } from './tData';
import type { TElem } from './tData';
import { createMon, monStats } from './tSave';
import type { TMonInst } from './tSave';

export const FIELD_W = 1560;
export const FIELD_H = 1020;

export type TWildState = 'wander' | 'idle' | 'sleep' | 'happy' | 'para' | 'flee';

export interface TWild {
  id: string;
  speciesId: string;
  level: number;
  hp: number;
  maxHp: number;
  shiny: boolean;
  x: number;
  y: number;
  state: TWildState;
  stateT: number;
  vx: number;
  vy: number;
  phase: number;
  isSpecial?: boolean;
}

export interface TProj {
  id: number;
  kind: 'ball' | 'ball_roll' | 'bullet' | 'food' | 'spray';
  itemId?: string;
  sx: number; sy: number; tx: number; ty: number;
  t: number; dur: number; arcH: number;
  elem?: TElem;
  dmg?: number;
  partnerLevel?: number;
}

export interface TCap {
  x: number; y: number;
  itemId: string;
  speciesId: string;
  name: string;
  elem: TElem;
  level: number;
  shiny: boolean;
  hpNow: number;
  maxHp: number;
  prob: number;
  willCatch: boolean;
  shakesPlanned: number;
  phase: 'absorb' | 'shake';
  t: number;
  shakeClock: number;
  shakeIdx: number;
  speedMult: number;
}

export interface TChest {
  id: number;
  x: number; y: number;
  opened: boolean;
  respawnT: number;
}

export interface TObstacle { x: number; y: number; r: number; kind: 'tree' | 'rock' }

export interface TPart { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; color: string; size: number; kind?: 'spark' | 'ring' | 'heart' }
export interface TFloat { x: number; y: number; text: string; color: string; life: number; maxLife: number; size?: number }

export interface TFieldEvent {
  type: 'throwBall' | 'absorb' | 'shake' | 'catchSuccess' | 'catchFail' | 'ballMiss' | 'chest' | 'partnerHit' | 'notice';
  text?: string;
  mon?: TMonInst;
  itemId?: string;
  qty?: number;
  gold?: number;
  speciesName?: string;
  prob?: number;
  shakes?: number;
}

export interface TFieldState {
  mapId: string;
  rngState: number;
  time: number;
  px: number; py: number;
  fx: number; fy: number;
  mx: number; my: number;
  aimX: number; aimY: number;
  aimValid: boolean;
  selectedBallId: string;
  items: Record<string, number>; // 与存档 items 同步的引用或副本（变更置 itemsDirty）
  itemsDirty: boolean;
  partnerUid: string;
  partnerSpeciesId: string;
  partnerLevel: number;
  partnerElem: TElem;
  partnerX: number; partnerY: number;
  partnerCd: number;
  partnerFlash: number;
  throwCd: number;
  monsters: TWild[];
  projs: TProj[];
  activeCap: TCap | null;
  chests: TChest[];
  obstacles: TObstacle[];
  parts: TPart[];
  floats: TFloat[];
  events: TFieldEvent[];
  respawnQueue: { t: number; speciesId?: string }[];
  nextId: number;
  totalCaughtHere: number;
  paused: boolean;
}

function rand(f: { rngState: number }): number {
  let t = (f.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function pickWeighted<T extends { weight: number }>(arr: T[], r: number): T {
  const total = arr.reduce((s, x) => s + x.weight, 0);
  let acc = r * total;
  for (const item of arr) { acc -= item.weight; if (acc <= 0) return item; }
  return arr[arr.length - 1];
}

function makeWild(f: TFieldState, speciesId: string, level: number, x: number, y: number, isSpecial = false): TWild {
  const st = monStats(speciesId, level, false);
  const shiny = rand(f) < 0.08;
  const realSt = shiny ? monStats(speciesId, level, true) : st;
  const r = rand(f);
  let state: TWildState = 'wander';
  if (r < 0.22) state = 'sleep';
  else if (r < 0.45) state = 'idle';
  return {
    id: 'w_' + (f.nextId++),
    speciesId, level,
    hp: realSt.maxHp, maxHp: realSt.maxHp,
    shiny, x, y,
    state, stateT: state === 'sleep' ? 12 + rand(f) * 14 : 1 + rand(f) * 3,
    vx: 0, vy: 0,
    phase: rand(f) * Math.PI * 2,
    isSpecial,
  };
}

function randomFreeSpot(f: TFieldState, margin = 110): { x: number; y: number } {
  for (let i = 0; i < 30; i++) {
    const x = margin + rand(f) * (FIELD_W - margin * 2);
    const y = margin + rand(f) * (FIELD_H - margin * 2);
    if (Math.hypot(x - f.px, y - f.py) < 220) continue;
    if (f.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 40)) continue;
    return { x, y };
  }
  return { x: FIELD_W * 0.3 + rand(f) * 300, y: FIELD_H * 0.3 };
}

export function createField(mapId: string, items: Record<string, number>, partner: TMonInst, seed = 777, selectedBallId = 'ball_std'): TFieldState {
  const map = T_MAPS.find((m) => m.id === mapId) || T_MAPS[0];
  const f: TFieldState = {
    mapId: map.id,
    rngState: (seed >>> 0) || 424242,
    time: 0,
    px: FIELD_W * 0.5, py: FIELD_H * 0.72,
    fx: 0, fy: -1,
    mx: 0, my: 0,
    aimX: FIELD_W * 0.5, aimY: FIELD_H * 0.4,
    aimValid: false,
    selectedBallId,
    items,
    itemsDirty: false,
    partnerUid: partner.uid,
    partnerSpeciesId: partner.speciesId,
    partnerLevel: partner.level,
    partnerElem: SPECIES_MAP[partner.speciesId].elem,
    partnerX: FIELD_W * 0.5 - 50, partnerY: FIELD_H * 0.72 + 20,
    partnerCd: 0, partnerFlash: 0, throwCd: 0,
    monsters: [], projs: [], activeCap: null, chests: [], obstacles: [], parts: [], floats: [], events: [],
    respawnQueue: [], nextId: 1, totalCaughtHere: 0, paused: false,
  };
  // 生成障碍物（避开玩家出生区中心）
  const obsCount = map.id === 'forest' ? 11 : map.id === 'volcano' ? 10 : 9;
  for (let i = 0; i < obsCount; i++) {
    for (let tries = 0; tries < 20; tries++) {
      const ox = 140 + rand(f) * (FIELD_W - 280);
      const oy = 120 + rand(f) * (FIELD_H - 240);
      if (Math.hypot(ox - f.px, oy - f.py) < 250) continue;
      if (f.obstacles.some((o) => Math.hypot(o.x - ox, o.y - oy) < o.r + 110)) continue;
      f.obstacles.push({ x: ox, y: oy, r: map.id === 'forest' ? 38 : 34, kind: map.id === 'forest' ? 'tree' : 'rock' });
      break;
    }
  }
  // 野生魔物 14 只
  for (let i = 0; i < 14; i++) {
    const sp = pickWeighted(map.pool, rand(f));
    const lv = Math.round(sp.minLv + rand(f) * (sp.maxLv - sp.minLv));
    const pos = randomFreeSpot(f);
    f.monsters.push(makeWild(f, sp.speciesId, lv, pos.x, pos.y));
  }
  // 特殊稀有魔物 1~2 只（定点较深处）
  if (map.specialSpawn) {
    const specialLv = map.specialSpawn === 'm_dragon' ? 30 : map.specialSpawn === 'm_liz3' ? 16 : 8;
    const pos = { x: FIELD_W * 0.5 + (rand(f) - 0.5) * 300, y: FIELD_H * 0.18 };
    f.monsters.push(makeWild(f, map.specialSpawn, specialLv, pos.x, pos.y, true));
  }
  // 宝箱 3 个
  for (let i = 0; i < 3; i++) {
    const pos = randomFreeSpot(f, 90);
    f.chests.push({ id: f.nextId++, x: pos.x, y: pos.y, opened: false, respawnT: 0 });
  }
  return f;
}

// ---------------- 捕获概率公式（UI 头顶实时显示与引擎共用同一函数） ----------------
export function computeCatchProb(
  speciesId: string,
  hpNow: number,
  maxHp: number,
  itemId: string,
  partnerElem: TElem,
  state: TWildState,
): number {
  const sp = SPECIES_MAP[speciesId];
  const it = T_ITEM_MAP[itemId];
  if (!sp || !it) return 0.05;
  const base = sp.catchRate;
  const hpRatio = Math.max(0, Math.min(1, hpNow / maxHp));
  // 血量因子：满血 1.0，越接近残血越高达 ~2.5 倍
  const hpFactor = 1 + (1 - hpRatio) * 1.3;
  let ballMult = it.ballMult || 1;
  if (it.elementBall) ballMult = partnerElem === sp.elem ? 2.4 : 1.3;
  let statusMult = 1;
  if (state === 'sleep') statusMult = 1.85;
  else if (state === 'happy') statusMult = 1.55;
  else if (state === 'para') statusMult = 1.35;
  const legendPenalty = sp.rarity === 'legendary' ? 0.85 : 1;
  const prob = base * hpFactor * ballMult * statusMult * legendPenalty;
  return Math.min(0.98, Math.max(0.03, Math.round(prob * 1000) / 1000));
}

export function wildCatchPreview(f: TFieldState, w: TWild): number {
  return computeCatchProb(w.speciesId, w.hp, w.maxHp, f.selectedBallId, f.partnerElem, w.state);
}

export function setFieldMove(f: TFieldState, mx: number, my: number): void {
  f.mx = Math.max(-1, Math.min(1, mx));
  f.my = Math.max(-1, Math.min(1, my));
  if (Math.hypot(f.mx, f.my) > 0.05) {
    const len = Math.hypot(f.mx, f.my);
    f.fx = f.mx / len;
    f.fy = f.my / len;
  }
}

export function setFieldAim(f: TFieldState, wx: number, wy: number, valid = true): void {
  f.aimX = Math.max(0, Math.min(FIELD_W, wx));
  f.aimY = Math.max(0, Math.min(FIELD_H, wy));
  f.aimValid = valid;
}

function addBurst(f: TFieldState, x: number, y: number, color: string, count = 18, speed = 180): void {
  for (let i = 0; i < count; i++) {
    const a = rand(f) * Math.PI * 2;
    const v = (0.3 + rand(f) * 0.7) * speed;
    const life = 0.5 + rand(f) * 0.6;
    f.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, maxLife: life, color, size: 2 + rand(f) * 4 });
  }
}

function addFloat(f: TFieldState, x: number, y: number, text: string, color = '#ffffff', size = 17): void {
  f.floats.push({ x, y, text, color, life: 1.25, maxLife: 1.25, size });
}

export function nearestWild(f: TFieldState, x: number, y: number, maxDist = Infinity): TWild | null {
  let best: TWild | null = null;
  let bd = maxDist;
  for (const w of f.monsters) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bd) { bd = d; best = w; }
  }
  return best;
}

// 投掷封印球
export function fieldThrowBall(f: TFieldState, itemId: string): { ok: boolean; reason?: string } {
  const it = T_ITEM_MAP[itemId];
  if (!it || it.kind !== 'ball') return { ok: false, reason: '这不是封印球道具' };
  if ((f.items[itemId] || 0) <= 0) return { ok: false, reason: `${it.name}用完了！回营地商店购买或开宝箱获取` };
  if (f.activeCap) return { ok: false, reason: '上一颗封印球正在判定中，等摇晃结果出来再投！' };
  if (f.throwCd > 0) return { ok: false, reason: '投球冷却中（稍等半秒）' };

  // 优先瞄准点附近的魔物，否则最近魔物
  let targetPos: { x: number; y: number } | null = null;
  if (f.aimValid) {
    const nearAim = nearestWild(f, f.aimX, f.aimY, 160);
    targetPos = nearAim ? { x: nearAim.x, y: nearAim.y } : { x: f.aimX, y: f.aimY };
  } else {
    const near = nearestWild(f, f.px, f.py, 560);
    targetPos = near ? { x: near.x, y: near.y } : { x: f.px + f.fx * 170, y: f.py + f.fy * 170 };
  }
  const tx = Math.max(40, Math.min(FIELD_W - 40, targetPos.x));
  const ty = Math.max(40, Math.min(FIELD_H - 40, targetPos.y));
  f.items[itemId] -= 1;
  f.itemsDirty = true;
  f.throwCd = 0.45;
  const dist = Math.hypot(tx - f.px, ty - f.py);
  f.projs.push({
    id: f.nextId++, kind: 'ball', itemId,
    sx: f.px, sy: f.py - 14, tx, ty,
    t: 0, dur: Math.max(0.26, Math.min(0.7, dist / 640)), arcH: 52 + dist * 0.14,
  });
  f.events.push({ type: 'throwBall' });
  return { ok: true };
}

export function fieldUseAssist(f: TFieldState, kind: 'food' | 'spray'): { ok: boolean; reason?: string } {
  const itemId = kind === 'food' ? 'food' : 'spray';
  if ((f.items[itemId] || 0) <= 0) {
    return { ok: false, reason: kind === 'food' ? '蜂蜜点心吃完了（商店有售）' : '麻痹喷雾用完了（商店有售）' };
  }
  if (f.throwCd > 0) return { ok: false, reason: '动作稍快了一点，请稍等半秒' };
  const near = f.aimValid ? nearestWild(f, f.aimX, f.aimY, 240) : nearestWild(f, f.px, f.py, 540);
  const tx = near ? near.x : (f.aimValid ? f.aimX : f.px + f.fx * 130);
  const ty = near ? near.y : (f.aimValid ? f.aimY : f.py + f.fy * 130);
  f.items[itemId] -= 1;
  f.itemsDirty = true;
  f.throwCd = 0.45;
  const dist = Math.hypot(tx - f.px, ty - f.py);
  f.projs.push({ id: f.nextId++, kind, itemId, sx: f.px, sy: f.py - 10, tx, ty, t: 0, dur: Math.max(0.24, dist / 680), arcH: 46 + dist * 0.1 });
  f.events.push({ type: 'throwBall' });
  return { ok: true };
}

// 首发伙伴协战（手下留情，最低保留 1 HP）
export function fieldPartnerAttack(f: TFieldState): { ok: boolean; reason?: string } {
  if (f.partnerCd > 0) return { ok: false, reason: `伙伴协战冷却中（还需 ${(f.partnerCd).toFixed(1)} 秒）` };
  const target = f.aimValid ? nearestWild(f, f.aimX, f.aimY, 260) : nearestWild(f, f.px, f.py, 460);
  const fallback = target || nearestWild(f, f.px, f.py, 520);
  if (!fallback) return { ok: false, reason: '附近没有野生魔物，走近一点再指挥伙伴攻击' };
  f.partnerCd = 1.05;
  f.partnerFlash = 0.3;
  f.partnerElem = SPECIES_MAP[f.partnerSpeciesId].elem;
  const eff = typeEffect(f.partnerElem, SPECIES_MAP[fallback.speciesId].elem);
  const dmg = Math.max(8, Math.round((16 + f.partnerLevel * 2.3) * eff * (0.94 + rand(f) * 0.12)));
  f.projs.push({
    id: f.nextId++, kind: 'bullet',
    sx: f.partnerX, sy: f.partnerY - 16, tx: fallback.x, ty: fallback.y,
    t: 0, dur: 0.3, arcH: 26, elem: f.partnerElem, dmg,
  });
  return { ok: true };
}

function onBallArrived(f: TFieldState, p: TProj): void {
  const m = nearestWild(f, p.tx, p.ty, p.kind === 'ball_roll' ? 68 : 62);
  if (m) {
    startCapture(f, m, p.tx, p.ty, p.itemId || 'ball_std');
    return;
  }
  if (p.kind === 'ball') {
    // 磁吸滚球兜底：落在魔物 135px 内会自动滚过去，减少手滑挫败
    const near = nearestWild(f, p.tx, p.ty, 135);
    if (near) {
      p.kind = 'ball_roll';
      p.sx = p.tx; p.sy = p.ty;
      p.tx = near.x; p.ty = near.y;
      p.t = 0; p.dur = 0.24; p.arcH = 10;
      return;
    }
  }
  addBurst(f, p.tx, p.ty, '#7dd3fc', 10, 90);
  f.events.push({ type: 'ballMiss', text: '水晶球落在了空地上……靠近一点对准魔物再投吧！' });
}

function startCapture(f: TFieldState, m: TWild, x: number, y: number, itemId: string): void {
  const prob = computeCatchProb(m.speciesId, m.hp, m.maxHp, itemId, f.partnerElem, m.state);
  const roll = rand(f);
  const willCatch = roll < prob;
  // 失败时在 1 / 2 / 3 次摇晃后按概率分布破出（越接近成功越接近第 3 下才破）
  let shakesPlanned = 3;
  if (!willCatch) {
    const failPos = (roll - prob) / (1 - prob); // 0..1
    shakesPlanned = failPos < 0.3 ? 1 : failPos < 0.68 ? 2 : 3;
  }
  // 从场上暂时移入球中
  f.monsters = f.monsters.filter((w) => w.id !== m.id);
  f.activeCap = {
    x, y, itemId,
    speciesId: m.speciesId,
    name: SPECIES_MAP[m.speciesId].name,
    elem: SPECIES_MAP[m.speciesId].elem,
    level: m.level, shiny: m.shiny,
    hpNow: m.hp, maxHp: m.maxHp,
    prob, willCatch, shakesPlanned,
    phase: 'absorb', t: 0, shakeClock: 0, shakeIdx: 0, speedMult: 1,
  };
  f.events.push({ type: 'absorb' });
  addBurst(f, x, y, '#fde047', 14, 120);
}

export function stepField(f: TFieldState, rawDt: number): void {
  if (f.paused) return;
  const dt = Math.max(0, Math.min(0.08, rawDt));
  f.time += dt;
  f.throwCd = Math.max(0, f.throwCd - dt);
  f.partnerCd = Math.max(0, f.partnerCd - dt);
  f.partnerFlash = Math.max(0, f.partnerFlash - dt);

  // 玩家移动与障碍碰撞
  const len = Math.hypot(f.mx, f.my);
  if (len > 0.01) {
    const nx = len > 1 ? f.mx / len : f.mx;
    const ny = len > 1 ? f.my / len : f.my;
    const spd = 250;
    f.px += nx * spd * dt;
    f.py += ny * spd * dt;
  }
  f.px = Math.max(44, Math.min(FIELD_W - 44, f.px));
  f.py = Math.max(44, Math.min(FIELD_H - 44, f.py));
  for (const o of f.obstacles) {
    const dx = f.px - o.x, dy = f.py - o.y;
    const d = Math.hypot(dx, dy);
    const minD = o.r + 17;
    if (d < minD && d > 0.001) {
      f.px = o.x + (dx / d) * minD;
      f.py = o.y + (dy / d) * minD;
    }
  }

  // 伙伴跟随
  const txP = f.px - f.fx * 46 + f.fy * 28;
  const tyP = f.py - f.fy * 46 - f.fx * 28 + 12;
  f.partnerX += (txP - f.partnerX) * Math.min(1, dt * 7);
  f.partnerY += (tyP - f.partnerY) * Math.min(1, dt * 7);

  // 宝箱靠近自动开启 + 重生
  for (const c of f.chests) {
    if (c.opened) {
      c.respawnT -= dt;
      if (c.respawnT <= 0) {
        const pos = randomFreeSpot(f, 90);
        c.x = pos.x; c.y = pos.y; c.opened = false;
      }
      continue;
    }
    if (Math.hypot(c.x - f.px, c.y - f.py) < 52) {
      c.opened = true;
      c.respawnT = 26;
      const r = rand(f);
      if (r < 0.22) {
        f.events.push({ type: 'chest', text: '开启星石宝箱：发现稀有【进化星石】×1！', itemId: 'stone', qty: 1 });
      } else if (r < 0.55) {
        const gold = 90 + Math.floor(rand(f) * 80);
        f.events.push({ type: 'chest', text: `开启星石宝箱：金币 +${gold} G、星纹高级球 ×2！`, gold, itemId: 'ball_super', qty: 2 });
      } else {
        f.events.push({ type: 'chest', text: '开启补给宝箱：金币 +70 G、蜂蜜点心 ×2！', gold: 70, itemId: 'food', qty: 2 });
      }
      addBurst(f, c.x, c.y, '#fde047', 20, 150);
    }
  }

  // 野生魔物 AI
  const capSlow = f.activeCap ? 0.4 : 1; // 摇晃时其他怪慢动作，观赏更清楚
  for (const w of f.monsters) {
    w.phase += dt * 4;
    w.stateT -= dt * capSlow;
    if (w.state === 'sleep') {
      w.vx = 0; w.vy = 0;
      if (w.stateT <= 0) { w.state = 'wander'; w.stateT = 2 + rand(f) * 3; }
      continue;
    }
    if (w.state === 'para') {
      w.vx = 0; w.vy = 0;
      if (w.stateT <= 0) { w.state = 'wander'; w.stateT = 2 + rand(f) * 2; addFloat(f, w.x, w.y - 30, '恢复行动', '#e2e8f0', 12); }
      continue;
    }
    if (w.state === 'happy') {
      // 开心状态慢慢打转，不逃跑
      const a = f.time * 1.6 + w.phase;
      w.vx = Math.cos(a) * 22; w.vy = Math.sin(a) * 22;
      if (w.stateT <= 0) { w.state = 'wander'; w.stateT = 3; }
    } else if (w.state === 'flee') {
      const dx = w.x - f.px, dy = w.y - f.py;
      const d = Math.max(1, Math.hypot(dx, dy));
      w.vx = (dx / d) * 135; w.vy = (dy / d) * 135;
      if (w.stateT <= 0) { w.state = 'wander'; w.stateT = 2 + rand(f) * 2; }
    } else {
      if (w.stateT <= 0) {
        if (w.state === 'wander') { w.state = 'idle'; w.stateT = 1.2 + rand(f) * 2.4; }
        else { w.state = 'wander'; w.stateT = 1.5 + rand(f) * 2.5; }
      }
      if (w.state === 'wander') {
        // 平滑漫游，定期微调角度
        if (!w.vx && !w.vy) {
          const a = rand(f) * Math.PI * 2;
          w.vx = Math.cos(a) * 48; w.vy = Math.sin(a) * 48;
        }
        if (rand(f) < dt * 0.8) {
          const curA = Math.atan2(w.vy, w.vx) + (rand(f) - 0.5) * 1.4;
          w.vx = Math.cos(curA) * 48; w.vy = Math.sin(curA) * 48;
        }
      } else {
        w.vx *= 0.85; w.vy *= 0.85;
      }
    }
    // 玩家靠太近，浅眠怪可能醒（睡眠怪不会，奖励偷袭！）
    w.x += w.vx * dt * capSlow;
    w.y += w.vy * dt * capSlow;
    if (w.x < 60 || w.x > FIELD_W - 60) w.vx = -w.vx || 40;
    if (w.y < 60 || w.y > FIELD_H - 60) w.vy = -w.vy || 40;
    w.x = Math.max(60, Math.min(FIELD_W - 60, w.x));
    w.y = Math.max(60, Math.min(FIELD_H - 60, w.y));
    for (const o of f.obstacles) {
      const dx = w.x - o.x, dy = w.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d < o.r + 22 && d > 0.01) {
        w.x = o.x + (dx / d) * (o.r + 22);
        w.y = o.y + (dy / d) * (o.r + 22);
        w.vx = -w.vx; w.vy = -w.vy;
      }
    }
  }

  // 投射物更新
  for (let i = f.projs.length - 1; i >= 0; i--) {
    const p = f.projs[i];
    p.t += dt;
    if (p.t >= p.dur) {
      f.projs.splice(i, 1);
      if (p.kind === 'ball' || p.kind === 'ball_roll') {
        onBallArrived(f, p);
      } else if (p.kind === 'bullet') {
        const m = nearestWild(f, p.tx, p.ty, 56);
        if (m) {
          const rawD = p.dmg || 25;
          // 手下留情：HP 最低锁 1，绝不击杀
          const actual = m.hp > 1 ? Math.min(m.hp - 1, rawD) : 0;
          m.hp = Math.max(1, m.hp - actual);
          const elem = p.elem || 'rock';
          const col = TELEM_MAP[elem]?.color || '#fde047';
          addBurst(f, m.x, m.y - 10, col, 12, 140);
          const eff = typeEffect(elem, SPECIES_MAP[m.speciesId].elem);
          addFloat(f, m.x, m.y - 40, actual > 0 ? `-${actual}` : '手下留情♥', actual > 0 ? (eff > 1.2 ? '#fde047' : '#fff') : '#5eead4', actual > 0 ? 20 : 14);
          if (eff > 1.2) addFloat(f, m.x, m.y - 62, '效果绝佳!', '#fca5a5', 12);
          if (m.hp <= 1) addFloat(f, m.x, m.y - 78, '残血捕获最佳时机！', '#5eead4', 11);
          if (m.state === 'sleep' && actual > 0) {
            // 被攻击打醒（但睡眠是天然捕捉时机，没打醒的下一球更划算）
            m.state = 'para'; m.stateT = 1.2;
          } else if (elem === 'elec' && rand(f) < 0.25) {
            m.state = 'para'; m.stateT = 2.2;
            addFloat(f, m.x, m.y - 56, '⚡麻痹', '#facc15', 13);
          } else if (m.state !== 'para' && m.state !== 'happy') {
            m.state = 'flee'; m.stateT = 1.4;
          }
          f.events.push({ type: 'partnerHit' });
        }
      } else if (p.kind === 'food') {
        const m = nearestWild(f, p.tx, p.ty, 230);
        if (m) {
          m.state = 'happy'; m.stateT = 14;
          // 走向点心吃
          m.vx = 0; m.vy = 0;
          addBurst(f, m.x, m.y - 20, '#f472b6', 14, 100);
          addFloat(f, m.x, m.y - 48, '❤ 太美味了！捕捉率+55%', '#f472b6', 14);
          f.events.push({ type: 'notice', text: `${SPECIES_MAP[m.speciesId].name} 开心地吃掉了蜂蜜点心（14 秒内捕捉率大幅提升）！` });
        } else {
          f.events.push({ type: 'notice', text: '附近没有闻到点心香味的魔物，下次走近一点再投喂吧。' });
        }
      } else if (p.kind === 'spray') {
        addBurst(f, p.tx, p.ty, '#a5f3fc', 30, 180);
        let cnt = 0;
        for (const m of f.monsters) {
          if (Math.hypot(m.x - p.tx, m.y - p.ty) <= 105) {
            m.state = 'para'; m.stateT = 9;
            addFloat(f, m.x, m.y - 44, '💫 麻痹 9 秒！', '#67e8f9', 14);
            cnt++;
          }
        }
        f.events.push({ type: 'notice', text: cnt > 0 ? `麻痹喷雾命中 ${cnt} 只魔物！它们 9 秒内动弹不得且捕捉率提升！` : '喷雾没有喷到魔物，靠近一点再用！' });
      }
    }
  }

  // 摇晃捕获判定
  const cap = f.activeCap;
  if (cap) {
    if (cap.phase === 'absorb') {
      cap.t += dt * cap.speedMult;
      if (cap.t >= 0.55) {
        cap.phase = 'shake';
        cap.t = 0;
        cap.shakeClock = 0;
      }
    } else {
      const CYCLE = 0.95; // 0~0.55 摇晃摆动，0.55~0.95 静止悬念
      cap.shakeClock += dt * cap.speedMult;
      if (cap.shakeClock >= CYCLE) {
        cap.shakeClock -= CYCLE;
        cap.shakeIdx += 1;
        if (cap.shakeIdx >= cap.shakesPlanned) {
          if (cap.willCatch) {
            const newMon = createMon(cap.speciesId, cap.level, cap.shiny);
            newMon.friendship = 30;
            f.totalCaughtHere += 1;
            addBurst(f, cap.x, cap.y, '#fde047', 38, 240);
            addBurst(f, cap.x, cap.y, '#5eead4', 26, 200);
            f.events.push({ type: 'catchSuccess', mon: newMon, speciesName: cap.name, prob: cap.prob, text: `叮铃！契约缔结成功——【${cap.shiny ? '✦闪光 ' : ''}${cap.name}】成为了你的伙伴！` });
            f.activeCap = null;
            // 2.4 秒后补充新野生魔物保持生态密度
            f.respawnQueue.push({ t: 2.4 });
          } else {
            // 破球逃脱（保留当时被压低的 HP！）
            const escaped: TWild = {
              id: 'w_' + (f.nextId++), speciesId: cap.speciesId, level: cap.level,
              hp: Math.max(1, cap.hpNow), maxHp: cap.maxHp, shiny: cap.shiny,
              x: Math.max(60, Math.min(FIELD_W - 60, cap.x + 26)),
              y: Math.max(60, Math.min(FIELD_H - 60, cap.y - 12)),
              state: 'flee', stateT: 4.2, vx: 0, vy: 0, phase: rand(f) * 6,
            };
            f.monsters.push(escaped);
            addBurst(f, cap.x, cap.y, '#f87171', 24, 180);
            f.events.push({ type: 'catchFail', speciesName: cap.name, shakes: cap.shakeIdx, prob: cap.prob, text: `哎呀，摇了 ${cap.shakeIdx} 下后【${cap.name}】挣脱了水晶球！它保持残血状态在逃，快追上去再投！` });
            f.activeCap = null;
          }
        } else {
          f.events.push({ type: 'shake' });
        }
      }
    }
  }

  // 刷新补充魔物
  for (let i = f.respawnQueue.length - 1; i >= 0; i--) {
    const r = f.respawnQueue[i];
    r.t -= dt;
    if (r.t <= 0) {
      f.respawnQueue.splice(i, 1);
      const map = T_MAPS.find((m) => m.id === f.mapId) || T_MAPS[0];
      const sp = pickWeighted(map.pool, rand(f));
      const lv = Math.round(sp.minLv + rand(f) * (sp.maxLv - sp.minLv));
      const pos = randomFreeSpot(f, 120);
      if (Math.hypot(pos.x - f.px, pos.y - f.py) > 260) {
        f.monsters.push(makeWild(f, sp.speciesId, lv, pos.x, pos.y));
      }
    }
  }

  // 粒子与飘字
  for (let i = f.parts.length - 1; i >= 0; i--) {
    const p = f.parts[i];
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.96; p.vy *= 0.96;
    if (p.life <= 0) f.parts.splice(i, 1);
  }
  for (let i = f.floats.length - 1; i >= 0; i--) {
    const t = f.floats[i];
    t.life -= dt;
    t.y -= dt * 32;
    if (t.life <= 0) f.floats.splice(i, 1);
  }
}

export function advanceField(f: TFieldState, seconds: number): void {
  const step = 0.04;
  let rem = seconds;
  while (rem > 0.0001) {
    const s = Math.min(step, rem);
    stepField(f, s);
    rem -= s;
  }
}
