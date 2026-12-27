import type { IngredientId, MealBuff } from './dinerData';
import { BUFFS, DUNGEON_MONSTERS, EXPEDITION_MAPS, HUNTERS } from './dinerData';
import type { HunterSpec, MapDef, MonsterSpec } from './dinerData';

export const TILE = 48;

export interface Mob {
  uid: number;
  type: string;
  spec: MonsterSpec;
  x: number; y: number;
  hp: number; maxHp: number;
  radius: number;
  atkCd: number;
  flash: number;
  stunLeft: number;
  wanderAngle: number;
  wanderT: number;
  disguised: boolean; // mimic only
  gazeMode: 'idle' | 'windup' | 'fire';
  gazeT: number;
  gazeCd: number;
  gazeAngle: number;
  gazeHitDone: boolean;
  knockX: number; knockY: number;
}

export interface HarvestNode {
  uid: number;
  ingId: IngredientId;
  x: number; y: number;
  harvested: boolean;
  bobSeed: number;
  sporePlant?: boolean; // luna mushroom releases small blue puff when picked
}

export interface TrapItem {
  x: number; y: number;
  kind: 'spike' | 'flame';
  cycleT: number;
  disarmed: boolean;
}

export interface Proj {
  id: number; x: number; y: number; vx: number; vy: number;
  dmg: number; life: number; color: string; r: number;
  kind: 'wind' | 'fire' | 'knife' | 'fireball_big';
  pierce: number;
  splash: number;
}

export interface ExpFx {
  id: number; kind: 'slash' | 'ring' | 'text' | 'beam_gaze' | 'burst' | 'heal';
  x: number; y: number; x2?: number; y2?: number;
  angle?: number; r?: number;
  text?: string; color: string;
  ttl: number; maxTtl: number;
}

export interface PickedItem { id: IngredientId; at: number; baseFresh: number; }

export interface ExpState {
  mapId: string;
  map: MapDef;
  hunter: HunterSpec;
  status: 'playing' | 'extracted' | 'ko';
  time: number;
  timeLeft: number;
  player: {
    x: number; y: number; r: number;
    hp: number; maxHp: number;
    atk: number; range: number; speed: number;
    dirX: number; dirY: number;
    atkTimer: number; invuln: number; stunLeft: number;
    mp: number; maxMp: number;
    specialCd: number; specialMaxCd: number;
    dodgeCd: number;
    charId: string;
  };
  mobs: Mob[];
  nodes: HarvestNode[];
  traps: TrapItem[];
  projectiles: Proj[];
  spores: { x: number; y: number; r: number; ttl: number; blue?: boolean }[];
  fx: ExpFx[];
  picked: PickedItem[];
  kills: number;
  harvestedCount: number;
  trapsDisarmed: number;
  buff: MealBuff | null;
  defMul: number;
  seed: number;
  nextUid: number;
  shake: number;
  log: string[];
  banked: { id: IngredientId; qty: number; fresh: number }[];
  endReason: string;
}

function rand(s: ExpState): number {
  // Mulberry32 seeded deterministic PRNG
  let t = (s.seed = (s.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function getMapDef(mapId: string): MapDef {
  return EXPEDITION_MAPS.find((m) => m.id === mapId) || EXPEDITION_MAPS[0];
}

export function isWallTile(map: MapDef, c: number, r: number): boolean {
  if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) return true;
  if (c === 0 || r === 0 || c === map.cols - 1 || r === map.rows - 1) return true;
  for (const [wc, wr] of map.walls) if (wc === c && wr === r) return true;
  return false;
}

function circleHitsWall(map: MapDef, x: number, y: number, r: number): boolean {
  const minC = Math.floor((x - r) / TILE), maxC = Math.floor((x + r) / TILE);
  const minR = Math.floor((y - r) / TILE), maxR = Math.floor((y + r) / TILE);
  for (let c = minC; c <= maxC; c++) {
    for (let rr = minR; rr <= maxR; rr++) {
      if (!isWallTile(map, c, rr)) continue;
      const bx0 = c * TILE, by0 = rr * TILE;
      const nx = Math.max(bx0, Math.min(x, bx0 + TILE));
      const ny = Math.max(by0, Math.min(y, by0 + TILE));
      if (Math.hypot(x - nx, y - ny) < r) return true;
    }
  }
  return false;
}

function moveCircle(map: MapDef, x: number, y: number, dx: number, dy: number, r: number): { x: number; y: number } {
  let nx = x, ny = y;
  if (!circleHitsWall(map, x + dx, y, r)) nx = x + dx;
  if (!circleHitsWall(map, nx, y + dy, r)) ny = y + dy;
  return { x: nx, y: ny };
}

function pushFx(s: ExpState, f: Omit<ExpFx, 'id' | 'maxTtl'>) {
  s.fx.push({ ...f, id: ++s.nextUid, maxTtl: f.ttl });
  if (s.fx.length > 160) s.fx.splice(0, s.fx.length - 160);
}

function pushLog(s: ExpState, text: string) {
  s.log.unshift(text);
  if (s.log.length > 18) s.log.length = 18;
}

export function createExpState(mapId: string, hunterId: string, buffId: string | null, seed = 20261224): ExpState {
  const map = getMapDef(mapId);
  const hunter = HUNTERS.find((h) => h.id === hunterId) || HUNTERS[0];
  const buff = buffId ? (BUFFS[buffId] || null) : null;
  const hpMul = buff?.hpMul || 1;
  const atkMul = buff?.atkMul || 1;
  const spMul = buff?.speedMul || 1;

  const mobs: Mob[] = [];
  const nodes: HarvestNode[] = [];
  let uid = 10;
  for (const sp of map.spawnPoints) {
    const x = sp.x * TILE + TILE / 2, y = sp.y * TILE + TILE / 2;
    if (sp.type === 'egg_nest') {
      nodes.push({ uid: ++uid, ingId: 'basilisk_egg', x, y, harvested: false, bobSeed: rand({ seed: uid } as ExpState) * 6 });
      continue;
    }
    if (sp.type === 'luna_shroom') {
      nodes.push({ uid: ++uid, ingId: 'luna_mush', x, y, harvested: false, bobSeed: rand({ seed: uid } as ExpState) * 6, sporePlant: true });
      continue;
    }
    const spec = DUNGEON_MONSTERS[sp.type];
    if (!spec) continue;
    mobs.push({
      uid: ++uid, type: spec.id, spec,
      x, y, hp: spec.hp, maxHp: spec.hp, radius: spec.radius,
      atkCd: 0.6 + rand({ seed: uid * 17 } as ExpState) * 0.8,
      flash: 0, stunLeft: 0, wanderAngle: 0, wanderT: 0.5,
      disguised: spec.behavior === 'mimic_ambush',
      gazeMode: 'idle', gazeT: 0, gazeCd: 2.5, gazeAngle: 0, gazeHitDone: false,
      knockX: 0, knockY: 0,
    });
  }
  for (const h of map.herbSpots) {
    nodes.push({ uid: ++uid, ingId: h.type, x: h.x * TILE + TILE / 2, y: h.y * TILE + TILE / 2, harvested: false, bobSeed: h.x * 1.3 });
  }

  const traps: TrapItem[] = map.traps.map((t, i) => ({ x: t.x * TILE + TILE / 2, y: t.y * TILE + TILE / 2, kind: t.kind, cycleT: (i * 0.73) % 3.2, disarmed: false }));

  const maxHp = Math.round(hunter.hp * hpMul);
  return {
    mapId: map.id, map, hunter, status: 'playing', time: 0, timeLeft: map.timeLimit,
    player: {
      x: map.startPos.x * TILE + TILE / 2, y: map.startPos.y * TILE + TILE / 2, r: 14,
      hp: maxHp, maxHp, atk: Math.round(hunter.atk * atkMul), range: hunter.range, speed: hunter.speed * spMul,
      dirX: 1, dirY: 0, atkTimer: 0, invuln: 0, stunLeft: 0,
      mp: 100, maxMp: 100, specialCd: 0,
      specialMaxCd: hunter.id === 'senshi' ? 5.5 : hunter.id === 'laios' ? 7 : hunter.id === 'elaina' ? 4.5 : hunter.id === 'chilchuck' ? 5 : 5,
      dodgeCd: 0, charId: hunter.id,
    },
    mobs, nodes, traps, projectiles: [], spores: [], fx: [], picked: [],
    kills: 0, harvestedCount: 0, trapsDisarmed: 0,
    buff, defMul: buff?.defMul || 1,
    seed: seed >>> 0, nextUid: 100,
    shake: 0, log: [`进入【${map.name}】！WASD 移动，点击/空格/J 攻击，E 采集/互动，Q 释放领队绝活！`],
    banked: [], endReason: '',
  };
}

export function bagCounts(s: ExpState): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of s.picked) out[p.id] = (out[p.id] || 0) + 1;
  return out;
}

export function addLoot(s: ExpState, id: IngredientId, qty: number, fresh = 100) {
  const luck = s.buff?.luck || 0;
  let total = qty;
  if (rand(s) < luck) total += 1;
  for (let i = 0; i < total; i++) s.picked.push({ id, at: s.time, baseFresh: Math.min(100, fresh + rand(s) * 5) });
  s.harvestedCount += total;
  pushFx(s, { kind: 'text', x: s.player.x, y: s.player.y - 26, text: `+${total} 食材`, color: '#4ade80', ttl: 1.0 });
}

function hurtPlayer(s: ExpState, raw: number, sourceText: string, stun = 0) {
  const p = s.player;
  if (p.invuln > 0 || s.status !== 'playing') return;
  const elainaReduce = p.charId === 'elaina' ? 0.85 : 1;
  const dmg = Math.max(1, Math.round(raw * s.defMul * elainaReduce));
  p.hp = Math.max(0, p.hp - dmg);
  p.invuln = 0.75;
  if (stun > 0) p.stunLeft = Math.max(p.stunLeft, stun);
  s.shake = 0.35;
  pushFx(s, { kind: 'text', x: p.x, y: p.y - 22, text: `-${dmg}`, color: '#fb7185', ttl: 0.85 });
  if (p.hp <= 0) {
    s.status = 'ko';
    finalizeLoot(s, true);
    s.endReason = `${sourceText}把领队掀翻在地！森西和伙伴们赶紧把你抬回了营地（迷宫内生命值耗尽，途中颠簸掉落了一半食材）……`;
    pushLog(s, '💫 体力耗尽！被同伴抬回了营地。');
  }
}

function damageMob(s: ExpState, m: Mob, dmg: number, knockAngle?: number, knockForce = 90) {
  if (m.hp <= 0) return;
  if (m.disguised) {
    m.disguised = false;
    pushLog(s, '⚠ 伪装剥落——是宝箱怪！');
  }
  const real = Math.max(1, Math.round(dmg));
  m.hp -= real;
  m.flash = 0.14;
  if (m.gazeMode === 'windup' && real >= 25) {
    // Heavy hits can interrupt gaze windup!
    m.gazeMode = 'idle'; m.gazeCd = 4.5;
    pushFx(s, { kind: 'text', x: m.x, y: m.y - 34, text: '打断凝视!', color: '#5eead4', ttl: 0.9 });
  }
  if (knockAngle !== undefined && m.spec.speed > 0) {
    m.knockX += Math.cos(knockAngle) * knockForce;
    m.knockY += Math.sin(knockAngle) * knockForce;
  }
  pushFx(s, { kind: 'text', x: m.x + (rand(s) - 0.5) * 20, y: m.y - 16, text: `${real}`, color: '#fde047', ttl: 0.75 });
  pushFx(s, { kind: 'burst', x: m.x, y: m.y, r: 22, color: '#fff7ed', ttl: 0.18 });
  if (m.hp <= 0) {
    m.hp = 0;
    s.kills++;
    const [q0, q1] = m.spec.dropQty;
    let qty = q0 + Math.floor(rand(s) * (q1 - q0 + 1));
    if (s.player.charId === 'senshi' && (m.spec.dropId === 'scorpion' || m.spec.dropId === 'basilisk_meat' || m.spec.dropId === 'armor_flesh')) {
      if (rand(s) < 0.35) qty += 1;
    }
    addLoot(s, m.spec.dropId, qty, 100);
    // Bonus seasoning drops from tough monsters
    if (m.type === 'gold_mush') addLoot(s, 'herb', 1, 98);
    if (m.type === 'mimic_chest') addLoot(s, 'salt', 1, 98);
    if (m.type === 'slime_mob') addLoot(s, 'slime', 0, 100);
    if (m.spec.behavior === 'spore') {
      s.spores.push({ x: m.x, y: m.y, r: 46, ttl: 4.5 });
      pushFx(s, { kind: 'ring', x: m.x, y: m.y, r: 46, color: '#a3e635', ttl: 0.5 });
      pushLog(s, '🍄 行走菇倒下时爆出孢子雾，小心别踩进去！');
    } else {
      pushFx(s, { kind: 'ring', x: m.x, y: m.y, r: 40, color: m.spec.color, ttl: 0.45 });
      pushLog(s, `✦ 讨伐【${m.spec.name}】，获得食材！`);
    }
  }
}

function harvestNode(s: ExpState, n: HarvestNode) {
  if (n.harvested) return;
  n.harvested = true;
  let qty = 1;
  if (n.ingId === 'basilisk_egg') qty = 2;
  if (n.ingId === 'luna_mush') qty = 1;
  if (s.player.charId === 'chilchuck') qty *= 2; // Chilchuck forager perk
  addLoot(s, n.ingId, qty, 100);
  if (n.sporePlant) {
    s.spores.push({ x: n.x, y: n.y, r: 36, ttl: 2.6, blue: true });
    pushFx(s, { kind: 'ring', x: n.x, y: n.y, r: 38, color: '#818cf8', ttl: 0.5 });
  } else {
    pushFx(s, { kind: 'ring', x: n.x, y: n.y, r: 32, color: '#4ade80', ttl: 0.4 });
  }
  pushLog(s, `🌿 采集到【${n.ingId === 'basilisk_egg' ? '蛇尾鸡金蛋' : n.ingId === 'luna_mush' ? '月光蓝毒菇' : '迷宫香草/调料'}】×${qty}！`);
}

export function performAttack(s: ExpState, aimX?: number, aimY?: number): boolean {
  const p = s.player;
  if (s.status !== 'playing' || p.atkTimer > 0 || p.stunLeft > 0) return false;

  // Direction: toward aim point if provided, else movement dir, else nearest mob in range
  let dx = p.dirX, dy = p.dirY;
  if (aimX !== undefined && aimY !== undefined) {
    const len = Math.hypot(aimX - p.x, aimY - p.y) || 1;
    dx = (aimX - p.x) / len; dy = (aimY - p.y) / len;
  } else if (Math.abs(dx) + Math.abs(dy) < 0.01) {
    let nearest: Mob | null = null, nd = 1e9;
    for (const m of s.mobs) {
      if (m.hp <= 0 || m.disguised) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < nd && d <= p.range + 30) { nd = d; nearest = m; }
    }
    if (nearest) { const l = Math.hypot(nearest.x - p.x, nearest.y - p.y) || 1; dx = (nearest.x - p.x) / l; dy = (nearest.y - p.y) / l; }
  }
  p.dirX = dx; p.dirY = dy;

  if (p.charId === 'marcille' && p.mp < 8) {
    // Fallback tiny staff tap if MP low
  } else if (p.charId === 'marcille') {
    p.mp = Math.max(0, p.mp - 8);
  }

  p.atkTimer = s.hunter.atkCd;

  if (p.charId === 'elaina' || p.charId === 'chilchuck' || p.charId === 'marcille') {
    const isFire = p.charId === 'marcille';
    const spd = isFire ? 330 : p.charId === 'elaina' ? 390 : 430;
    const col = isFire ? '#fb923c' : p.charId === 'elaina' ? '#7dd3fc' : '#e2e8f0';
    s.projectiles.push({
      id: ++s.nextUid, x: p.x + dx * 18, y: p.y + dy * 18, vx: dx * spd, vy: dy * spd,
      dmg: p.atk * (isFire ? 1.1 : 1), life: p.range / spd + 0.15, color: col, r: isFire ? 8 : 6,
      kind: isFire ? 'fire' : p.charId === 'elaina' ? 'wind' : 'knife', pierce: p.charId === 'elaina' ? 2 : 0, splash: isFire ? 52 : 0,
    });
    // Auto-break nearby nodes in facing direction for convenience
  } else {
    // Melee arc
    const reach = p.range + 12;
    const baseAng = Math.atan2(dy, dx);
    pushFx(s, { kind: 'slash', x: p.x, y: p.y, angle: baseAng, r: reach * 0.85, color: p.charId === 'senshi' ? '#fbbf24' : '#e2e8f0', ttl: 0.22 });
    for (const m of [...s.mobs]) {
      if (m.hp <= 0) continue;
      const mx = m.x - p.x, my = m.y - p.y;
      const d = Math.hypot(mx, my);
      if (d > reach + m.radius * 0.5) continue;
      const ang = Math.atan2(my, mx);
      let diff = Math.abs(ang - baseAng);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 1.05 || d < 26) damageMob(s, m, p.atk, baseAng, 150);
    }
  }

  // Also harvest nodes right in front of melee/ranged swing (quality of life!)
  for (const n of s.nodes) {
    if (n.harvested) continue;
    if (Math.hypot(n.x - p.x, n.y - p.y) <= Math.min(p.range + 16, 95)) {
      harvestNode(s, n);
    }
  }
  return true;
}

export function performSpecial(s: ExpState, aimX?: number, aimY?: number): boolean {
  const p = s.player;
  if (s.status !== 'playing' || p.specialCd > 0 || p.stunLeft > 0) return false;
  p.specialCd = p.specialMaxCd;
  const id = p.charId;
  if (id === 'senshi') {
    pushFx(s, { kind: 'ring', x: p.x, y: p.y, r: 135, color: '#f59e0b', ttl: 0.45 });
    for (const m of [...s.mobs]) {
      if (m.hp > 0 && Math.hypot(m.x - p.x, m.y - p.y) <= 135) damageMob(s, m, p.atk * 2.2, Math.atan2(m.y - p.y, m.x - p.x), 260);
    }
    pushLog(s, '🪓 森西绝活【秘银旋风斧】！周围魔物全部重创击退！');
  } else if (id === 'laios') {
    pushFx(s, { kind: 'ring', x: p.x, y: p.y, r: 175, color: '#fde047', ttl: 0.6 });
    for (const m of s.mobs) {
      if (m.hp > 0 && Math.hypot(m.x - p.x, m.y - p.y) <= 175) {
        m.stunLeft = Math.max(m.stunLeft, 2.8);
        if (m.gazeMode === 'windup') { m.gazeMode = 'idle'; m.gazeCd = 5; }
      }
    }
    pushLog(s, '🐕 莱欧斯模仿猎犬狂吠威吓！周围魔物吓得瑟瑟发抖（眩晕 2.8 秒）！');
  } else if (id === 'elaina') {
    pushFx(s, { kind: 'ring', x: p.x, y: p.y, r: 120, color: '#7dd3fc', ttl: 0.5 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      s.projectiles.push({ id: ++s.nextUid, x: p.x, y: p.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, dmg: p.atk * 1.15, life: 0.65, color: '#a5f3fc', r: 7, kind: 'wind', pierce: 3, splash: 0 });
    }
    pushLog(s, '🌬️ 伊蕾娜【星屑风环】十向风刃齐射，吹散一切孢子与魔物！');
    // Wind clears nearby spores!
    s.spores = s.spores.filter((sp) => Math.hypot(sp.x - p.x, sp.y - p.y) > 180);
  } else if (id === 'chilchuck') {
    let dx = p.dirX, dy = p.dirY;
    if (aimX !== undefined && aimY !== undefined) { const l = Math.hypot(aimX - p.x, aimY - p.y) || 1; dx = (aimX - p.x) / l; dy = (aimY - p.y) / l; }
    const base = Math.atan2(dy, dx);
    for (let k = -2; k <= 2; k++) {
      const a = base + k * 0.22;
      s.projectiles.push({ id: ++s.nextUid, x: p.x, y: p.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, dmg: p.atk * 1.3, life: 0.6, color: '#fde68a', r: 5, kind: 'knife', pierce: 1, splash: 0 });
    }
    for (const t of s.traps) if (!t.disarmed && Math.hypot(t.x - p.x, t.y - p.y) < 130) { t.disarmed = true; s.trapsDisarmed++; }
    for (const n of s.nodes) if (!n.harvested && Math.hypot(n.x - p.x, n.y - p.y) < 115) harvestNode(s, n);
    pushLog(s, '🔑 奇尔查克【锁匠飞刀扇】五刀齐发，顺手拆掉周围机关并收割采集点！');
  } else if (id === 'marcille') {
    let dx = p.dirX, dy = p.dirY;
    if (aimX !== undefined && aimY !== undefined) { const l = Math.hypot(aimX - p.x, aimY - p.y) || 1; dx = (aimX - p.x) / l; dy = (aimY - p.y) / l; }
    p.mp = Math.max(0, p.mp - 22);
    s.projectiles.push({ id: ++s.nextUid, x: p.x + dx * 18, y: p.y + dy * 18, vx: dx * 310, vy: dy * 310, dmg: p.atk * 2.4, life: 0.95, color: '#ef4444', r: 14, kind: 'fireball_big', pierce: 0, splash: 95 });
    pushLog(s, '🔥 玛露希尔「烈焰大爆炎」！虽然森西说少用魔法，但炸飞魔物真的好解压！');
  }
  return true;
}

export function performDodge(s: ExpState) {
  const p = s.player;
  if (s.status !== 'playing' || p.dodgeCd > 0 || p.stunLeft > 0) return false;
  p.dodgeCd = 1.3;
  p.invuln = Math.max(p.invuln, 0.32);
  const dx = p.dirX || 1, dy = p.dirY;
  const l = Math.hypot(dx, dy) || 1;
  const pos = moveCircle(s.map, p.x, p.y, (dx / l) * 72, (dy / l) * 72, p.r);
  pushFx(s, { kind: 'ring', x: p.x, y: p.y, r: 26, color: '#e2e8f0', ttl: 0.25 });
  p.x = pos.x; p.y = pos.y;
  return true;
}

export function performInteract(s: ExpState): boolean {
  if (s.status !== 'playing') return false;
  const p = s.player;
  // 1. Exit portal
  const ex = s.map.exitPos.x * TILE + TILE / 2, ey = s.map.exitPos.y * TILE + TILE / 2;
  if (Math.hypot(p.x - ex, p.y - ey) < 62) {
    finalizeLoot(s, false);
    s.status = 'extracted';
    s.endReason = '顺利穿过迷宫传送门满载而归！森西已经在营地烧好热水等你们了。';
    return true;
  }
  // 2. Traps disarm (Chilchuck fast, others need close proximity careful work)
  for (const t of s.traps) {
    if (t.disarmed) continue;
    if (Math.hypot(t.x - p.x, t.y - p.y) < 48) {
      if (p.charId === 'chilchuck' || p.invuln > 0) {
        t.disarmed = true; s.trapsDisarmed++;
        pushLog(s, '🔧 咔哒一声！陷阱机关被完美拆除了！');
        pushFx(s, { kind: 'ring', x: t.x, y: t.y, r: 30, color: '#5eead4', ttl: 0.4 });
        return true;
      }
    }
  }
  // 3. Harvest nearest node within 62px
  let best: HarvestNode | null = null, bd = 62;
  for (const n of s.nodes) {
    if (n.harvested) continue;
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n; }
  }
  if (best) { harvestNode(s, best); return true; }
  // 4. Proximity to mimic triggers reveal (or auto reveal nearby mimics on interact)
  for (const m of s.mobs) {
    if (m.hp > 0 && m.disguised && Math.hypot(m.x - p.x, m.y - p.y) < 95) {
      m.disguised = false;
      pushLog(s, '🎁 别碰！那个「宝箱」张开嘴了——是宝箱怪！');
      pushFx(s, { kind: 'text', x: m.x, y: m.y - 30, text: '宝箱怪现形!', color: '#e879f9', ttl: 1.2 });
      return true;
    }
  }
  return false;
}

// Safe recall horn button: extract from anywhere (small freshness trade-off already modeled)
export function performRecall(s: ExpState) {
  if (s.status !== 'playing') return;
  finalizeLoot(s, false, 6);
  s.status = 'extracted';
  s.endReason = '你吹响了森西的联络哨，小队顺利撤回营地！在迷宫里多待的时间让部分食材鲜度略微下降，但依然新鲜美味。';
}

function finalizeLoot(s: ExpState, isKo: boolean, extraFreshLoss = 0) {
  const agg = new Map<IngredientId, { qty: number; sumF: number }>();
  for (const p of s.picked) {
    const held = Math.max(0, s.time - p.at);
    const f = Math.max(65, Math.min(100, p.baseFresh - held * 0.09 - extraFreshLoss));
    const cur = agg.get(p.id) || { qty: 0, sumF: 0 };
    cur.qty += 1; cur.sumF += f;
    agg.set(p.id, cur);
  }
  const out: { id: IngredientId; qty: number; fresh: number }[] = [];
  for (const [id, v] of agg.entries()) {
    const qty = isKo ? Math.ceil(v.qty / 2) : v.qty;
    if (qty > 0) out.push({ id, qty, fresh: Math.round((v.sumF / v.qty) * (isKo ? 0.9 : 1)) });
  }
  s.banked = out;
}

export function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function stepExpedition(s: ExpState, moveX: number, moveY: number, wantAttack: boolean, dt: number) {
  if (s.status !== 'playing') return;
  const p = s.player;
  s.time += dt;
  s.timeLeft = Math.max(0, s.timeLeft - dt);
  if (s.timeLeft <= 0) {
    finalizeLoot(s, false, 4);
    s.status = 'extracted';
    s.endReason = '天色不早了（迷宫深层魔力潮汐开始翻涌），森西准时把大家拉回了营地开饭！';
    return;
  }

  p.atkTimer = Math.max(0, p.atkTimer - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.stunLeft = Math.max(0, p.stunLeft - dt);
  p.specialCd = Math.max(0, p.specialCd - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  p.mp = Math.min(p.maxMp, p.mp + dt * (p.charId === 'marcille' ? 14 : 18));
  s.shake = Math.max(0, s.shake - dt * 1.4);

  // Movement
  const ml = Math.hypot(moveX, moveY);
  if (ml > 0.05 && p.stunLeft <= 0) {
    const nx = moveX / ml, ny = moveY / ml;
    p.dirX = nx; p.dirY = ny;
    const pos = moveCircle(s.map, p.x, p.y, nx * p.speed * dt, ny * p.speed * dt, p.r);
    p.x = pos.x; p.y = pos.y;
  }
  if (wantAttack) performAttack(s);

  // Passive slow regen out of combat (dungeon camp bread crumbs) & Chilchuck trap immunity handled on contact
  // Spores clouds
  for (const sp of s.spores) {
    sp.ttl -= dt;
    if (!s.buff?.antidote && p.charId !== 'elaina' && Math.hypot(p.x - sp.x, p.y - sp.y) < sp.r * 0.85) {
      if (Math.floor((s.time - dt) * 2) !== Math.floor(s.time * 2)) {
        hurtPlayer(s, sp.blue ? 7 : 9, sp.blue ? '蓝菇孢子' : '走菇孢子雾');
      }
    }
  }
  s.spores = s.spores.filter((sp) => sp.ttl > 0);

  // Traps cycle: period 3.2s, active 1.1s, warning 0.5s before active
  for (const t of s.traps) {
    if (t.disarmed) continue;
    t.cycleT = (t.cycleT + dt) % 3.2;
    const active = t.cycleT < 1.1;
    if (active && Math.hypot(t.x - p.x, t.y - p.y) < 24) {
      if (p.charId !== 'chilchuck') hurtPlayer(s, t.kind === 'flame' ? 18 : 14, t.kind === 'flame' ? '火焰陷阱' : '地刺陷阱');
    }
  }

  // Projectiles update
  for (const pr of s.projectiles) {
    if (pr.life <= 0) continue;
    pr.life -= dt;
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      pr.x += (pr.vx * dt) / steps;
      pr.y += (pr.vy * dt) / steps;
      if (circleHitsWall(s.map, pr.x, pr.y, pr.r * 0.6)) { pr.life = 0; break; }
      for (const m of [...s.mobs]) {
        if (m.hp <= 0) continue;
        if (Math.hypot(m.x - pr.x, m.y - pr.y) <= m.radius + pr.r) {
          damageMob(s, m, pr.dmg, Math.atan2(pr.vy, pr.vx), 70);
          if (pr.splash > 0) {
            pushFx(s, { kind: 'ring', x: pr.x, y: pr.y, r: pr.splash, color: '#fb923c', ttl: 0.3 });
            for (const m2 of [...s.mobs]) {
              if (m2 !== m && m2.hp > 0 && Math.hypot(m2.x - pr.x, m2.y - pr.y) <= pr.splash) damageMob(s, m2, pr.dmg * 0.55);
            }
            pr.life = 0;
            break;
          }
          pr.pierce -= 1;
          if (pr.pierce < 0) { pr.life = 0; break; }
        }
      }
      if (pr.life <= 0) break;
    }
  }
  s.projectiles = s.projectiles.filter((pr) => pr.life > 0);

  // Mobs AI
  for (const m of [...s.mobs]) {
    if (m.hp <= 0) continue;
    m.flash = Math.max(0, m.flash - dt);
    m.atkCd = Math.max(0, m.atkCd - dt);
    m.stunLeft = Math.max(0, m.stunLeft - dt);

    // Knockback slide decay
    if (Math.hypot(m.knockX, m.knockY) > 2) {
      const pos = moveCircle(s.map, m.x, m.y, m.knockX * dt, m.knockY * dt, m.radius * 0.8);
      m.x = pos.x; m.y = pos.y;
      m.knockX *= Math.pow(0.02, dt); m.knockY *= Math.pow(0.02, dt);
    }

    if (m.stunLeft > 0) continue;

    const dx = p.x - m.x, dy = p.y - m.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;

    if (m.disguised) {
      if (dist < 74) {
        m.disguised = false;
        pushFx(s, { kind: 'ring', x: m.x, y: m.y, r: 52, color: '#e879f9', ttl: 0.45 });
        pushLog(s, '⚠ 宝箱怪突然蹦起来咬人！难怪奇尔查克总提醒大家先看锁孔！');
      } else {
        continue;
      }
    }

    if (m.type === 'basilisk') {
      if (m.gazeMode === 'idle') {
        m.gazeCd = Math.max(0, m.gazeCd - dt);
        if (m.gazeCd <= 0 && dist < 250) {
          m.gazeMode = 'windup'; m.gazeT = 1.35; m.gazeAngle = Math.atan2(dy, dx); m.gazeHitDone = false;
        }
      } else if (m.gazeMode === 'windup') {
        m.gazeT -= dt;
        if (m.gazeT <= 0) { m.gazeMode = 'fire'; m.gazeT = 0.55; }
        continue; // stands still while winding up gaze!
      } else if (m.gazeMode === 'fire') {
        m.gazeT -= dt;
        if (!m.gazeHitDone && dist < 242 && Math.abs(angleDiff(Math.atan2(dy, dx), m.gazeAngle)) < 0.36) {
          m.gazeHitDone = true;
          hurtPlayer(s, 22, '蛇尾鸡的石化凝视', 1.4);
          pushLog(s, '🪨 被蛇尾鸡的石化光线扫中！身体僵硬了 1.4 秒（下次看到黄色扇形预警快躲开！）');
        }
        if (m.gazeT <= 0) { m.gazeMode = 'idle'; m.gazeCd = 5.5; }
        continue;
      }
    }

    // Movement toward player or gentle wander
    if (m.spec.speed > 0) {
      let vx = 0, vy = 0;
      if (dist < m.spec.aggroRange) {
        vx = ux * m.spec.speed; vy = uy * m.spec.speed;
      } else {
        m.wanderT -= dt;
        if (m.wanderT <= 0) { m.wanderT = 1.2 + rand(s) * 1.6; m.wanderAngle = rand(s) * Math.PI * 2; }
        vx = Math.cos(m.wanderAngle) * m.spec.speed * 0.35;
        vy = Math.sin(m.wanderAngle) * m.spec.speed * 0.35;
      }
      const pos = moveCircle(s.map, m.x, m.y, vx * dt, vy * dt, m.radius * 0.8);
      m.x = pos.x; m.y = pos.y;
    }

    // Melee contact damage
    if (dist < m.radius + p.r + 4 && m.atkCd <= 0) {
      m.atkCd = 1.15;
      hurtPlayer(s, m.spec.atk, m.spec.name);
      // Small self knockback so player has space to react
      const back = moveCircle(s.map, p.x, p.y, -ux * 22, -uy * 22, p.r);
      p.x = back.x; p.y = back.y;
    }
  }

  // Sweep dead mobs
  s.mobs = s.mobs.filter((m) => m.hp > 0);

  // FX decay
  for (const f of s.fx) f.ttl -= dt;
  s.fx = s.fx.filter((f) => f.ttl > 0);
}
