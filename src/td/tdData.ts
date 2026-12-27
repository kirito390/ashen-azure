export const TD_COLS = 13;
export const TD_ROWS = 7;
export const TD_CELL = 64;
export const TD_W = TD_COLS * TD_CELL; // 832
export const TD_H = TD_ROWS * TD_CELL; // 448

export type Dir = 'right' | 'down' | 'left' | 'up';
export type LaneType = 'melee' | 'ranged';
export type DamageType = 'phys' | 'arts';
export type RangeKind = 'melee1' | 'melee2' | 'cast' | 'sniper' | 'whale';
export type RoleKind = '先锋' | '重装' | '近卫' | '术师' | '狙击';

export interface OperatorDef {
  id: string;
  name: string;
  title: string;
  speaker: string;
  role: RoleKind;
  laneType: LaneType;
  cost: number;
  redeployTime: number; // seconds before can redeploy after retreat/death
  maxHp: number;
  atk: number;
  def: number;
  res: number; // magic resist percentage 0-100
  blockCount: number;
  atkInterval: number; // seconds
  damageType: DamageType;
  rangeKind: RangeKind;
  color: string;
  spInit: number;      // initial SP when deployed
  spCost: number;      // SP needed to cast skill
  skillDur: number;    // duration seconds (0 = instant cast nuke)
  traitName: string;
  traitDesc: string;
  skillName: string;
  skillDesc: string;
  skillQuote: string;
  cardArt: string;     // detailed portrait used in deploy card / inspection
  bio: string;
}

export const OPERATORS: Record<string, OperatorDef> = {
  sally: {
    id: 'sally', name: '莎莉', title: '超加速妖刀先锋', speaker: 'sally', role: '先锋', laneType: 'melee',
    cost: 9, redeployTime: 16, maxHp: 1100, atk: 270, def: 140, res: 15, blockCount: 2, atkInterval: 0.88,
    damageType: 'phys', rangeKind: 'melee1', color: '#a78bfa', spInit: 10, spCost: 18, skillDur: 12,
    traitName: '先锋回费体制',
    traitDesc: '低部署费用、快速再部署；技能期间每击杀 1 名敌人立即回复 1 点部署费用（DP）。',
    skillName: '双子破坏锤 · 破阵', skillDesc: '12 秒内攻击力 +65%，阻挡数 +1（变 3），且每击杀一名敌人立即回复 1 点 DP！开局回费与守线核心。',
    skillQuote: '那么——先把过路费交出来吧！',
    cardArt: 'art/card_sally.jpg',
    bio: '大枫树的战术大脑莎莉客串前线先锋。凭借超加速身法迅速落位拦截敌潮，技能开启后妖刀连斩还能为后方大魔法使们挣来部署费用。',
  },
  maple: {
    id: 'maple', name: '梅普露', title: '绝对防御重装', speaker: 'maple', role: '重装', laneType: 'melee',
    cost: 15, redeployTime: 20, maxHp: 2450, atk: 210, def: 380, res: 25, blockCount: 3, atkInterval: 1.4,
    damageType: 'phys', rangeKind: 'melee1', color: '#c084fc', spInit: 12, spCost: 22, skillDur: 15,
    traitName: '全点防御力 · 再生反甲',
    traitDesc: '阻挡数 3！每秒自动回复 18 点生命；受到近战攻击时向攻击者反弹 28 点物理伤害。',
    skillName: '机械神盾 · 恶食领域', skillDesc: '15 秒内防御力 +85%，每秒额外回复 3% 最大生命，反震伤害翻倍，周围 1.5 格内敌人移速降低 45%。',
    skillQuote: '唔……虽然不太懂阵型，但我把路堵死不就好了！',
    cardArt: 'art/card_maple.jpg',
    bio: '连魔王军的巨斧和七崩贤的黄金刀都难以撼动的黑甲要塞。阻挡数高达 3，是唯一能单独拦停最终 Boss「黄金乡马哈特」的地面干员。',
  },
  will: {
    id: 'will', name: '威尔', title: '魔剑登塔近卫', speaker: 'will', role: '近卫', laneType: 'melee',
    cost: 11, redeployTime: 17, maxHp: 1520, atk: 430, def: 210, res: 20, blockCount: 2, atkInterval: 0.92,
    damageType: 'phys', rangeKind: 'melee2', color: '#38bdf8', spInit: 10, spCost: 16, skillDur: 12,
    traitName: '斩铁剑士',
    traitDesc: '近战物理输出，能打到前方 2 格；对正被自己阻挡的敌人伤害 +15%。',
    skillName: '魔剑一闪 · 裂空连斩', skillDesc: '12 秒内攻击力 +90%，攻击间隔缩短 35%，剑气溅射目标周围 1 格敌人（50% 伤害）并可攻击飞行单位！',
    skillQuote: '不会魔法又如何？魔族也一样斩得开！',
    cardArt: 'art/card_will.jpg',
    bio: '零魔力的纯剑士被星辉圣所的裂隙卷入。高攻击、中低费用的地面主力近卫，是对付高法抗「暗咒魔导师」的最佳利刃。',
  },
  elaina: {
    id: 'elaina', name: '伊蕾娜', title: '灰之魔女 · 风术师', speaker: 'elaina', role: '术师', laneType: 'ranged',
    cost: 13, redeployTime: 18, maxHp: 840, atk: 295, def: 55, res: 20, blockCount: 0, atkInterval: 1.7,
    damageType: 'arts', rangeKind: 'cast', color: '#5eead4', spInit: 12, spCost: 20, skillDur: 14,
    traitName: '精打细算的微风',
    traitDesc: '在场时全队每秒额外回复 0.15 DP；普通攻击使目标被风压减速 18%（持续 0.8 秒）。',
    skillName: '星屑飓风 · 万象回廊', skillDesc: '14 秒内攻击范围大幅扩展（3×6 超宽风廊），每次攻击同时释放 3 道风刃攻击最多 3 个敌人，伤害 +40% 且减速增强至 40%！',
    skillQuote: '哎呀，就让各位魔物先生一起跳一支旋风华尔兹吧？',
    cardArt: 'art/card_elaina.jpg',
    bio: '骑着扫帚周游列国的灰之魔女。不仅风魔法群攻干净利落，她还把「精打细算」刻进了骨子里——只要她在场，部署费用的积攒速度都会变快。',
  },
  frieren: {
    id: 'frieren', name: '芙莉莲', title: '葬送精灵 · 魔导炮', speaker: 'frieren', role: '术师', laneType: 'ranged',
    cost: 18, redeployTime: 20, maxHp: 920, atk: 620, def: 60, res: 30, blockCount: 0, atkInterval: 2.25,
    damageType: 'arts', rangeKind: 'sniper', color: '#67e8f9', spInit: 14, spCost: 24, skillDur: 14,
    traitName: '千年魔族杀手',
    traitDesc: '对魔族系敌人伤害 +25%。【百年解析】自身免疫「万物成金」；在场时使其他队友受到的金化时间缩短 1.5 秒。',
    skillName: 'Zoltraak · 连星杀人魔法', skillDesc: '14 秒内攻击间隔缩短至 0.62 秒，攻击力 +35%，射出的青色杀人魔法将贯穿直线上所有敌人并无视目标 35% 法术抗性！',
    skillQuote: '魔力隐藏了这么久，差不多该让你们看看了——Zoltraak。',
    cardArt: 'art/card_frieren.jpg',
    bio: '活了上千年的精灵大魔法使。平日只漫不经心地放着普通魔弹，一旦认真咏唱 Zoltraak，整条走廊的魔物都会在青色光雨里灰飞烟灭。',
  },
  roxy: {
    id: 'roxy', name: '洛琪希', title: '水圣级魔导师', speaker: 'roxy', role: '术师', laneType: 'ranged',
    cost: 15, redeployTime: 18, maxHp: 880, atk: 340, def: 60, res: 25, blockCount: 0, atkInterval: 1.75,
    damageType: 'arts', rangeKind: 'cast', color: '#38bdf8', spInit: 10, spCost: 15, skillDur: 12,
    traitName: '水魔术缠绕与治愈',
    traitDesc: '普攻水弹减速 32%（1.3 秒）；【水圣治愈】每 2.5 秒为周围 3.2 格内最多 2 名受伤队友回复 70 HP（雨云期间 110 HP）。',
    skillName: '豪雷积雨云 Cumulonimbus', skillDesc: '降下持续 12 秒的全图水圣级雷暴雨：敌人每 0.5 秒受到水雷伤害并减速 45%，我方治愈量提升！自带【乱魔】：施放瞬间打断马哈特咏唱并反噬眩晕，雨云期间持续压制咏唱。打断后马哈特约 29 秒才会重整回路，正好够你再充满下一轮技力——把技能留给他！',
    skillQuote: '雄伟的水之精灵，登上天空的雷帝之王子啊——Cumulonimbus！',
    cardArt: 'art/td_roxy.jpg',
    bio: '来自《无职转生》的水圣级魔术师、鲁迪乌斯的启蒙老师。招牌「豪雷积雨云」可改变局部天象降下雷暴；精研咏唱原理的她更是「乱魔」打断的专家。',
  },
  megumin: {
    id: 'megumin', name: '惠惠', title: '红魔族爆裂大魔导', speaker: 'megumin', role: '术师', laneType: 'ranged',
    cost: 20, redeployTime: 22, maxHp: 650, atk: 190, def: 45, res: 20, blockCount: 0, atkInterval: 2.6,
    damageType: 'arts', rangeKind: 'whale', color: '#ef4444', spInit: 18, spCost: 30, skillDur: 0,
    traitName: '爆裂魔法专精',
    traitDesc: '平时投出小爆裂火球造成范围溅射（0.85 格）；真正的价值在于技能——一发入魂的「Explosion」！',
    skillName: 'Explosion！爆裂魔法', skillDesc: '短暂咏唱 1.2 秒后，在射程内敌人最密集处引爆巨型爆裂魔法：半径 2.2 格内敌人受到 2600 点巨额爆炎伤害（无视 80% 防御与法抗）！代价：释放后惠惠魔力耗尽倒地虚脱 10 秒无法攻击，SP 清零重攒。',
    skillQuote: '吾名惠惠！红魔族第一的魔法师——Explosion！',
    cardArt: 'art/td_megumin.jpg',
    bio: '一生只爱爆裂魔法的红魔族天才少女。威力足以瞬间蒸发一整波精锐魔物甚至重创七崩贤——前提是你能忍受她放完大招就地躺平 10 秒的行为艺术。',
  },
  fern: {
    id: 'fern', name: '菲伦', title: '高速魔弹狙击', speaker: 'fern', role: '狙击', laneType: 'ranged',
    cost: 11, redeployTime: 17, maxHp: 800, atk: 315, def: 50, res: 25, blockCount: 0, atkInterval: 0.82,
    damageType: 'arts', rangeKind: 'sniper', color: '#c084fc', spInit: 12, spCost: 18, skillDur: 14,
    traitName: '冷静的补刀手',
    traitDesc: '优先攻击飞行魔物，其次优先攻击剩余生命最少的敌人；对生命低于 40% 的目标伤害 +25%。',
    skillName: '魔弹急雨 · 双星压制', skillDesc: '14 秒内攻击间隔缩短 60%（0.33 秒一发！），每次射击连发 2 枚紫色魔弹（第二枚 70% 伤害），攻击力 +25%。',
    skillQuote: '芙莉莲大人说过，稳定的连续射击才是基本功。',
    cardArt: 'art/face_fern.jpg',
    bio: '芙莉莲的徒弟，人类魔法使中的天才。射击速度快得惊人，尤其擅长拦截高速飞行的魔蝠和补刀残血魔物，部署费用也十分亲民。',
  },
};

export const OPERATOR_ORDER = ['sally', 'maple', 'will', 'elaina', 'frieren', 'roxy', 'megumin', 'fern'];

export type EnemyCategory = 'normal' | 'armored' | 'flying' | 'caster' | 'gold' | 'elite' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  category: EnemyCategory;
  isDemon: boolean; // takes Frieren +25% demon-killer bonus
  hp: number;
  atk: number;
  def: number;
  res: number; // magic resistance percent
  shield: number; // initial shield points
  speed: number;  // px per second at TD_CELL=64
  atkInterval: number;
  blockNeed: number; // minimum operator blockCount needed to block this enemy (0 = cannot be blocked / flying)
  flying: boolean;
  rangedRange?: number; // px range if enemy attacks from range
  leakDamage: number;
  color: string;
  size: number; // draw radius
  desc: string;
  boss?: 'balkan' | 'mahat';
}

export const ENEMIES: Record<string, EnemyDef> = {
  imp: {
    id: 'imp', name: '魔族斥候兵', category: 'normal', isDemon: true,
    hp: 460, atk: 125, def: 25, res: 15, shield: 0, speed: 47, atkInterval: 1.4, blockNeed: 1, flying: false,
    leakDamage: 1, color: '#a855f7', size: 15,
    desc: '从空间裂隙涌出的低阶魔族步兵。数值平均，用基础先锋或重装就能轻松挡住。',
  },
  wolf: {
    id: 'wolf', name: '暗影魔狼', category: 'normal', isDemon: true,
    hp: 380, atk: 145, def: 15, res: 10, shield: 0, speed: 92, atkInterval: 1.05, blockNeed: 1, flying: false,
    leakDamage: 1, color: '#7c3aed', size: 14,
    desc: '奔跑速度极快的暗影狼群，法抗很低。建议提前在弯道布置阻挡干员或用水/风魔法减速。',
  },
  golem: {
    id: 'golem', name: '重甲魔像', category: 'armored', isDemon: false,
    hp: 1650, atk: 290, def: 280, res: 20, shield: 0, speed: 25, atkInterval: 2.0, blockNeed: 1, flying: false,
    leakDamage: 2, color: '#94a3b8', size: 20,
    desc: '防御力高达 280 的岩石傀儡，普通刀剑难伤分毫——但它法术抗性仅 20%，请用伊蕾娜、芙莉莲等术师轰碎它！',
  },
  bat: {
    id: 'bat', name: '夜翼魔蝠', category: 'flying', isDemon: true,
    hp: 400, atk: 0, def: 30, res: 30, shield: 0, speed: 64, atkInterval: 2, blockNeed: 0, flying: true,
    leakDamage: 1, color: '#ec4899', size: 14,
    desc: '【飞行单位】无法被任何地面干员阻挡，会直接飞越头顶冲向圣晶！必须依靠高台干员对空击落。',
  },
  witch: {
    id: 'witch', name: '暗咒魔导师', category: 'caster', isDemon: true,
    hp: 780, atk: 175, def: 40, res: 68, shield: 0, speed: 38, atkInterval: 2.1, blockNeed: 1, flying: false,
    rangedRange: 132, leakDamage: 1, color: '#d946ef', size: 16,
    desc: '法术抗性高达 68%，隔着 2 格发射暗咒飞弹攻击离自己最近的我方干员（靠前近战拦截可有效吸引火力、保护后排高台！）。高法抗怕物理——用威尔、莎莉或梅普露速斩。',
  },
  goldknight: {
    id: 'goldknight', name: '黄金魔剑士', category: 'gold', isDemon: true,
    hp: 1350, atk: 265, def: 125, res: 42, shield: 280, speed: 40, atkInterval: 1.6, blockNeed: 1, flying: false,
    leakDamage: 2, color: '#eab308', size: 18,
    desc: '被万物成金魔法半黄金化的魔族精锐，自带 280 点金壳护盾，双抗均衡，需要交叉火力集火。',
  },
  ogre: {
    id: 'ogre', name: '魔王军巨斧精英', category: 'elite', isDemon: true,
    hp: 2750, atk: 430, def: 95, res: 30, shield: 0, speed: 33, atkInterval: 1.8, blockNeed: 1, flying: false,
    leakDamage: 3, color: '#ef4444', size: 23,
    desc: '血厚攻高的精英巨斧兵，能对重装造成可观威胁。用惠惠的爆裂魔法或芙莉莲穿透光束优先蒸发。',
  },
  balkan: {
    id: 'balkan', name: '裂隙先锋大将 · 巴尔坎', category: 'boss', isDemon: true,
    hp: 9800, atk: 520, def: 165, res: 38, shield: 600, speed: 26, atkInterval: 2.2, blockNeed: 2, flying: false,
    leakDamage: 5, color: '#f43f5e', size: 30, boss: 'balkan',
    desc: '【首领 · 需阻挡数 ≥2 才能拦停】莎莉、威尔（阻挡 2）或梅普露（阻挡 3）可拦住它。每隔 7 秒蓄力【裂地重击】对周围我方干员造成范围伤害并眩晕 2 秒！',
  },
  mahat: {
    id: 'mahat', name: '黄金乡马哈特', category: 'boss', isDemon: true,
    hp: 24500, atk: 620, def: 210, res: 38, shield: 1200, speed: 19, atkInterval: 2.4, blockNeed: 3, flying: false,
    leakDamage: 10, color: '#facc15', size: 34, boss: 'mahat',
    desc: '【最强七崩贤 · 需阻挡数 ≥3 才能拦停（推荐梅普露）】每隔一段时间咏唱「万物成金魔法」（4.5 秒咏唱读条）：咏唱完成会使全场我方干员金化石化 5~6 秒无法攻击！用洛琪希技能【豪雷积雨云】的「乱魔」之力可直接打断其咏唱并造成反噬！芙莉莲因百年解析免疫金化并缩短队友金化时间！',
  },
};

// Range offsets canonical facing 'right' ([dx forward, dy lateral])
const RANGE_BASE: Record<RangeKind, [number, number][]> = {
  melee1: [[0, 0], [1, 0]],
  melee2: [[0, 0], [1, 0], [2, 0]],
  cast: [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, 0]],
  sniper: [[0, 0], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1], [4, 0]],
  whale: [[0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1], [4, -1], [4, 0], [4, 1], [5, 0]],
};

export function rotateOffset(dx: number, dy: number, dir: Dir): [number, number] {
  switch (dir) {
    case 'right': return [dx, dy];
    case 'down': return [-dy, dx];
    case 'left': return [-dx, -dy];
    case 'up': return [dy, -dx];
  }
}

export function getRangeOffsets(kind: RangeKind, dir: Dir, skillActive = false, charId = ''): [number, number][] {
  let base = RANGE_BASE[kind];
  if (skillActive && charId === 'elaina') {
    base = [];
    for (let dx = 0; dx <= 5; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        if (Math.abs(dy) === 2 && dx === 5) continue;
        base.push([dx, dy]);
      }
    }
    base.push([0, 0]);
  }
  return base.map(([dx, dy]) => rotateOffset(dx, dy, dir));
}

export function dirToVec(dir: Dir): [number, number] {
  switch (dir) {
    case 'right': return [1, 0];
    case 'down': return [0, 1];
    case 'left': return [-1, 0];
    case 'up': return [0, -1];
  }
}
