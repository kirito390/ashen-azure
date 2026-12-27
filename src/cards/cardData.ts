import type { ElementId } from '../game/elements';

// Element types usable by characters (6 basic elements); damage can also be 'phys' or 'dendro' via cards.
export type CharElem = 'anemo' | 'pyro' | 'electro' | 'hydro' | 'cryo' | 'geo';
export type DamageElem = ElementId | 'phys';
export type DiceFace = CharElem | 'omni';

export const DICE_POOL: CharElem[] = ['anemo', 'pyro', 'electro', 'hydro', 'cryo', 'geo'];

export const DICE_META: Record<DiceFace, { name: string; glyph: string; color: string; bg: string }> = {
  anemo: { name: '风', glyph: '风', color: '#5eead4', bg: 'linear-gradient(145deg,#134e4a,#0f766e 45%,#042f2e)' },
  pyro: { name: '火', glyph: '火', color: '#fb7185', bg: 'linear-gradient(145deg,#7f1d1d,#dc2626 45%,#450a0a)' },
  electro: { name: '雷', glyph: '雷', color: '#c084fc', bg: 'linear-gradient(145deg,#4c1d95,#9333ea 45%,#2e1065)' },
  hydro: { name: '水', glyph: '水', color: '#38bdf8', bg: 'linear-gradient(145deg,#0c4a6e,#0284c7 45%,#082f49)' },
  cryo: { name: '冰', glyph: '冰', color: '#a5f3fc', bg: 'linear-gradient(145deg,#155e75,#22d3ee 40%,#164e63)' },
  geo: { name: '岩', glyph: '岩', color: '#fbbf24', bg: 'linear-gradient(145deg,#78350f,#d97706 45%,#451a03)' },
  omni: { name: '星彩', glyph: '✦', color: '#fde68a', bg: 'conic-gradient(from 40deg,#7c3aed,#06b6d4,#f59e0b,#ec4899,#7c3aed)' },
};

export interface SkillDef {
  name: string;
  costMatch: number; // dice matching character's element (omni counts)
  costAny: number;   // generic dice
  desc: string;
}

export interface CharDef {
  id: string;
  name: string;
  title: string;
  speaker: string;
  elem: CharElem;
  maxHp: number;
  art: string;
  color: string;
  quote: string;
  passiveName: string;
  passiveDesc: string;
  normal: SkillDef;
  skill: SkillDef;
  burstName: string;
  burstEnergy: number;
  burstDesc: string;
  unlockBy: number; // -1 starter, 0/1/2 opponent index reward
}

export const CHARACTERS: Record<string, CharDef> = {
  elaina: {
    id: 'elaina', name: '伊蕾娜', title: '灰之魔女', speaker: 'elaina', elem: 'anemo', maxHp: 10,
    art: 'art/card_elaina.jpg', color: '#f0b929',
    quote: '这片星空下的风，都在听我指挥哦。',
    passiveName: '风灵庇护',
    passiveDesc: '伊蕾娜触发「扩散」反应时，额外为我方当前前台角色附加 1 点护盾。',
    normal: { name: '星屑魔弹', costMatch: 1, costAny: 2, desc: '造成 3 点风元素伤害。' },
    skill: { name: '灰之旋风', costMatch: 2, costAny: 1, desc: '造成 4 点风元素伤害（易触发扩散传染后台），自身获得 2 点护盾。' },
    burstName: '星穹旅行记', burstEnergy: 3,
    burstDesc: '造成 5 点风伤，并对敌方所有存活后台角色各造成 2 点风伤（均可触发扩散反应）。只消耗能量，不消耗骰子！',
    unlockBy: -1,
  },
  frieren: {
    id: 'frieren', name: '芙莉莲', title: '葬送的精灵', speaker: 'frieren', elem: 'cryo', maxHp: 10,
    art: 'art/card_frieren.jpg', color: '#5eead4',
    quote: '魔力解放——Zoltraak。',
    passiveName: '千年魔力余裕',
    passiveDesc: '战斗开始时自带 2 点魔力护罩；我方角色对处于「冻结」的敌人造成伤害 +1。',
    normal: { name: '苍蓝魔弹', costMatch: 1, costAny: 2, desc: '造成 3 点冰元素伤害。' },
    skill: { name: '冰冻结界', costMatch: 2, costAny: 1, desc: '造成 3 点冰伤；若本次命中后目标被「冻结」，追加 2 点冰伤。' },
    burstName: 'Zoltraak · 杀人魔法', burstEnergy: 3,
    burstDesc: '单点极限贯穿：造成 6 点冰伤；若目标处于「冻结」状态，无视护盾造成 8 点冰伤并触发碎冰（8 + 碎冰 2 = 10 点穿盾伤害，另叠加冻结光环与精通增伤）！',
    unlockBy: -1,
  },
  maple: {
    id: 'maple', name: '梅普露', title: '绝对防御要塞', speaker: 'maple', elem: 'geo', maxHp: 12,
    art: 'art/card_maple.jpg', color: '#c084fc',
    quote: '一点都不痛！因为我把防御力点满啦！',
    passiveName: '绝对防御',
    passiveDesc: '生命上限高达 12，战斗开始自带 3 点护盾；护盾未破时受到的直接伤害 -1（最低 0）。',
    normal: { name: '暗夜之盾击', costMatch: 1, costAny: 2, desc: '造成 2 点岩元素伤害，自身获得 2 点护盾。' },
    skill: { name: '恶食吞噬', costMatch: 2, costAny: 1, desc: '吞噬敌方前台至多 4 点护盾转为自身护盾，并造成 2 点岩伤；若成功吞到护盾，自身回复 2 点生命。' },
    burstName: '机械神 · 全武装展开', burstEnergy: 2,
    burstDesc: '我方全体存活角色获得 3 点护盾，对敌方前台造成 4 点岩伤（触发结晶再加盾），并赋予我方前台「毒龙反甲」（受击反弹 2 点岩伤）。',
    unlockBy: -1,
  },
  zy: {
    id: 'zy', name: '周元', title: '圣龙执笔', speaker: 'zy', elem: 'hydro', maxHp: 11,
    art: 'art/card_zy.jpg', color: '#fbbf24',
    quote: '源气如龙，一笔定乾坤！',
    passiveName: '圣龙反哺',
    passiveDesc: '周元每次施放战技后，立即将骰子池中最多 2 枚非本系、非万能骰转化为「水」骰。',
    normal: { name: '天元飞笔', costMatch: 1, costAny: 2, desc: '造成 3 点水元素伤害。' },
    skill: { name: '苍渊·龙碑手', costMatch: 2, costAny: 1, desc: '造成 4 点水伤，并展开持续 2 轮末的「源纹水牢」（每轮末对敌方前台造成 2 点水伤并附着水）。' },
    burstName: '祖龙变 · 圣龙临渊', burstEnergy: 3,
    burstDesc: '造成 6 点水伤（对火附着触发 2.0 倍蒸发！），周元自身解除冻结与剧毒，并回复 2 点生命。',
    unlockBy: -1,
  },
  sally: {
    id: 'sally', name: '莎莉', title: '超加速双刀', speaker: 'sally', elem: 'electro', maxHp: 10,
    art: 'art/card_sally.jpg', color: '#a78bfa',
    quote: '看清残影了吗？那是胜负已分的轨迹！',
    passiveName: '超加速直觉',
    passiveDesc: '莎莉在前台时，敌方「普通切换角色」的元素骰费用增加 1 枚任意骰（原 1 枚变 2 枚）。',
    normal: { name: '妖刀二连闪', costMatch: 1, costAny: 2, desc: '造成 3 点雷元素伤害。' },
    skill: { name: '残影瞬杀', costMatch: 2, costAny: 1, desc: '造成 4 点雷伤；若莎莉是本轮刚切入前台，本次额外 +2 雷伤（速切刺客爆发）。' },
    burstName: '双子破坏锤 · 雷华缭乱', burstEnergy: 3,
    burstDesc: '对敌方前台造成 5 点雷伤，并追加一刀追击敌方随机一名存活后台角色，造成 3 点雷伤。',
    unlockBy: -1,
  },
  kirito: {
    id: 'kirito', name: '桐人', title: '黑衣剑士 · 二刀流', speaker: 'kirito', elem: 'electro', maxHp: 11,
    art: 'art/card_kirito.jpg', color: '#38bdf8',
    quote: '星爆气流斩——二刀流的极限，由我来斩断！',
    passiveName: '二刀流连击',
    passiveDesc: '战技积攒 2 层「连击点」（最多 4 层，在能量珠下方蓝标显示）；普攻命中消耗全部连击点，每层追加 1 点雷伤。',
    normal: { name: '阐释者斩击', costMatch: 1, costAny: 2, desc: '造成 3 点雷伤，并消耗所有连击点，每层额外 +1 雷伤。' },
    skill: { name: '魔剑侵袭', costMatch: 2, costAny: 1, desc: '造成 3 点雷伤，并积攒 2 层「连击点」（最多 4 层）。' },
    burstName: '星爆气流斩', burstEnergy: 3,
    burstDesc: '造成 5 点雷伤，并消耗全部连击点，每层连击追加 2 点雷伤（满 4 层时高达 13 点雷伤连斩！）。',
    unlockBy: 0,
  },
  asuna: {
    id: 'asuna', name: '亚丝娜', title: '闪光细剑士', speaker: 'asuna', elem: 'pyro', maxHp: 10,
    art: 'art/card_asuna.jpg', color: '#fb7185',
    quote: '闪光之剑，绝不会输给任何逆境！',
    passiveName: '细剑穿甲',
    passiveDesc: '亚丝娜的攻击命中带护盾的目标时，每次攻击额外造成 1 点直接穿透护盾的生命伤害。',
    normal: { name: '闪烁之光', costMatch: 1, costAny: 2, desc: '造成 3 点火元素伤害（触发蒸发/融化有高额倍率）。' },
    skill: { name: '流星绯剑', costMatch: 2, costAny: 1, desc: '造成 4 点火伤；若本次触发了任意元素反应，亚丝娜立即回复 2 点生命。' },
    burstName: '星夜剑舞 · 闪光连刺', burstEnergy: 3,
    burstDesc: '对敌方前台连续刺出 3 剑，每剑 2 点火伤（分 3 次独立判定元素附着与反应，总计 6 点基础火伤！）。',
    unlockBy: 0,
  },
  will: {
    id: 'will', name: '威尔', title: '魔剑登塔者', speaker: 'will', elem: 'pyro', maxHp: 12,
    art: 'art/card_will.jpg', color: '#38bdf8',
    quote: '不会魔法又如何——我的剑一样能斩开魔法！',
    passiveName: '极意不屈',
    passiveDesc: '每场战斗一次：威尔受到致命伤害时保留 1 点生命不倒下，并立即获得 3 点护盾（免死不屈）。',
    normal: { name: '斩铁剑闪', costMatch: 1, costAny: 2, desc: '造成 3 点火元素伤害（魔剑承载火焰斩击）。' },
    skill: { name: '魔剑承载 · 炼狱斩', costMatch: 2, costAny: 1, desc: '造成 4 点火伤；若本次触发了任意元素反应，额外追加 +2 火伤！' },
    burstName: 'Prime 觉醒 · 魔剑断空', burstEnergy: 3,
    burstDesc: '造成 5 点火伤，并使威尔进入「魔剑解放」：接下来 2 次普攻与战技伤害各 +2。',
    unlockBy: 1,
  },
  coco: {
    id: 'coco', name: '可可', title: '尖帽子学徒', speaker: 'coco', elem: 'geo', maxHp: 10,
    art: 'art/card_coco.jpg', color: '#60a5fa',
    quote: '画一个圆圆的环……大家都能触碰奇迹！',
    passiveName: '银尖笔的专注',
    passiveDesc: '每当可可处于我方队伍中（前台或后台存活）且我方打出一张战术手牌，可可为当前前台角色附加 1 点护盾。',
    normal: { name: '魔墨飞弹', costMatch: 1, costAny: 2, desc: '造成 3 点岩元素伤害（可与冰/水/火/雷触发结晶护盾）。' },
    skill: { name: '银尖笔 · 疾风绘阵', costMatch: 2, costAny: 1, desc: '造成 2 点岩伤，为当前前台附加 2 点护盾，并立即抽 1 张战术手牌。' },
    burstName: '天翔滑翔 · 王冠绘阵', burstEnergy: 3,
    burstDesc: '造成 3 点岩伤，随后以天翔阵护送「下一名存活队友」立即登场（不交换行动权！），新前台获得 4 点护盾与 2 点能量。',
    unlockBy: 1,
  },
  aura: {
    id: 'aura', name: '阿乌拉', title: '断头的魔族', speaker: 'aura', elem: 'electro', maxHp: 11,
    art: 'art/card_aura.jpg', color: '#e879f9',
    quote: '站在天秤另一端的人，是你——跪下吧。',
    passiveName: '大魔族威压',
    passiveDesc: '阿乌拉存活期间，敌方所有角色受到的治疗效果 -1；阿乌拉击倒敌方角色时，立即回复自身 2 点生命与 1 点能量。',
    normal: { name: '服从飞刃', costMatch: 1, costAny: 2, desc: '造成 3 点雷元素伤害。' },
    skill: { name: '黄金天秤 · 称量', costMatch: 2, costAny: 1, desc: '魔力称量：若敌方前台当前护盾值 ≤ 我方前台护盾值 + 2，造成 5 点雷伤并吸取敌方前台 1 点能量；否则造成 2 点雷伤并给自身加 2 护盾。' },
    burstName: '断头台 · 千年服从', burstEnergy: 3,
    burstDesc: '对敌方前台造成 5 点雷伤；若目标当前生命 ≤ 6，则触发「处刑」伤害翻倍至 10 点雷伤！',
    unlockBy: 2,
  },
  elfaria: {
    id: 'elfaria', name: '爱尔法莉亚', title: '冰之魔女', speaker: 'elfaria', elem: 'cryo', maxHp: 10,
    art: 'art/card_elfaria.jpg', color: '#a5f3fc',
    quote: '在极光的王冠之下，连时间都凝结成冰。',
    passiveName: '冰之誓约',
    passiveDesc: '爱尔法莉亚存活期间，我方所有角色对处于「冻结」状态的敌人造成的伤害 +1（与芙莉莲被动可叠加）。',
    normal: { name: '冰晶魔杖', costMatch: 1, costAny: 2, desc: '造成 3 点冰元素伤害。' },
    skill: { name: '极光冰枪阵', costMatch: 2, costAny: 1, desc: '造成 2 点冰伤，并召唤「冰晶杖剑」（持续 2 轮末，每轮末自动攻击敌方前台 2 点冰伤并附着冰元素）。' },
    burstName: '冰之魔女 · 极光王冠', burstEnergy: 3,
    burstDesc: '对敌方前台造成 5 点冰伤并必定使其「冻结」，同时给敌方所有存活后台角色附着冰元素；若目标原本已冻结，改为 9 点碎冰重击！',
    unlockBy: 2,
  },
};

export const STARTER_IDS = ['elaina', 'frieren', 'maple', 'zy', 'sally'];

export type TargetMode = 'none' | 'allyAny' | 'allyBench' | 'enemyAny';
export type TacticKind = 'tactic' | 'food' | 'artifact' | 'secret';

export interface TacticCardDef {
  id: string;
  name: string;
  kind: TacticKind;
  kindLabel: string;
  glyph: string; // GameIcons Glyph name (or emoji fallback)
  color: string;
  costAny: number; // all tactic cards use generic/omni dice
  fast: boolean;   // fast action: does not pass turn
  targetMode: TargetMode;
  desc: string;
}

export const TACTIC_CARDS: Record<string, TacticCardDef> = {
  omni_stone: {
    id: 'omni_stone', name: '星彩共鸣石', kind: 'tactic', kindLabel: '共鸣秘石', glyph: 'gem', color: '#fbbf24',
    costAny: 0, fast: true, targetMode: 'none',
    desc: '立即获得 2 枚「万能星彩骰」（可当任意元素骰使用）。快速行动，不交换行动权！',
  },
  wind_wings: {
    id: 'wind_wings', name: '捕风风之翼', kind: 'tactic', kindLabel: '风具道具', glyph: 'wind', color: '#5eead4',
    costAny: 0, fast: true, targetMode: 'allyBench',
    desc: '选择一名我方存活的后台队友，令其立即免费登场（不消耗切换骰子）。快速行动，不交换行动权！',
  },
  pancake: {
    id: 'pancake', name: '枫糖厚松饼', kind: 'food', kindLabel: '美味料理', glyph: 'heart', color: '#f59e0b',
    costAny: 1, fast: false, targetMode: 'allyAny',
    desc: '我方一名角色回复 4 点生命（不超过上限），并解除「冻结」状态。',
  },
  grimoire_page: {
    id: 'grimoire_page', name: '旅人的魔导书页', kind: 'tactic', kindLabel: '魔导典籍', glyph: 'book', color: '#60a5fa',
    costAny: 1, fast: false, targetMode: 'none',
    desc: '立即从牌库抽取 2 张战术手牌，并使我方当前前台角色获得 1 点能量。',
  },
  tuning_scroll: {
    id: 'tuning_scroll', name: '元素调谐卷轴', kind: 'tactic', kindLabel: '调谐卷轴', glyph: 'ring', color: '#a78bfa',
    costAny: 0, fast: true, targetMode: 'none',
    desc: '随机将骰子托盘中最多 3 枚「非万能骰」转化为当前前台角色的元素骰。快速行动，不交换行动权！',
  },
  fern_bolt: {
    id: 'fern_bolt', name: '菲伦的极速魔弹', kind: 'tactic', kindLabel: '援护魔弹', glyph: 'bolt', color: '#a78bfa',
    costAny: 2, fast: false, targetMode: 'enemyAny',
    desc: '选择敌方任意一名角色（可直取后排！），造成 3 点雷元素伤害；若因此击倒目标，额外抽 1 张牌。',
  },
  zoltraak_scroll: {
    id: 'zoltraak_scroll', name: '「杀人魔法」古卷轴', kind: 'tactic', kindLabel: '古代魔导书', glyph: 'book', color: '#5eead4',
    costAny: 3, fast: false, targetMode: 'none',
    desc: '对敌方前台射出穿甲魔弹，造成 5 点物理/魔力伤害（不触发元素反应、不留附着，但击碎冻结仍额外 +2 伤害）。',
  },
  crystal_wall: {
    id: 'crystal_wall', name: '晶化城墙壁垒', kind: 'tactic', kindLabel: '守护结界', glyph: 'shield', color: '#fbbf24',
    costAny: 1, fast: false, targetMode: 'none',
    desc: '我方所有存活角色各获得 2 点护盾。',
  },
  spore_bomb: {
    id: 'spore_bomb', name: '魔导苔原孢子瓶', kind: 'tactic', kindLabel: '炼金药剂', glyph: 'drop', color: '#a3e635',
    costAny: 1, fast: false, targetMode: 'none',
    desc: '向敌方前台投掷草元素孢子：造成 1 点草伤并附着「草」元素，供我方后续雷（激化）、火（燃烧）或水（绽放）技能引爆！',
  },
  sword_oil: {
    id: 'sword_oil', name: '雷光磨刀石', kind: 'artifact', kindLabel: '圣遗物武装', glyph: 'bolt', color: '#f59e0b',
    costAny: 1, fast: false, targetMode: 'allyAny',
    desc: '使我方一名角色本场战斗的普攻与战技伤害永久 +1（可叠加，角色卡显示小剑角标）。',
  },
  feather_circlet: {
    id: 'feather_circlet', name: '星羽之冠', kind: 'artifact', kindLabel: '圣遗物冠冕', glyph: 'star', color: '#e879f9',
    costAny: 2, fast: false, targetMode: 'allyAny',
    desc: '使我方一名角色的「元素精通」+2：此后其每次触发元素反应，额外追加 2 点反应伤害（可叠加）。',
  },
  poison_soup: {
    id: 'poison_soup', name: '沙耶的毒蘑菇汤', kind: 'food', kindLabel: '危险料理', glyph: 'drop', color: '#c084fc',
    costAny: 2, fast: false, targetMode: 'none',
    desc: '喂给敌方前台！立即造成 2 点草元素伤害，并施加持续 2 轮末的「剧毒」：每轮末受 2 点草伤并额外腐蚀 1 点护盾。',
  },
  honey_cookie: {
    id: 'honey_cookie', name: '魔女的蜂蜜饼干', kind: 'food', kindLabel: '甜点补给', glyph: 'heart', color: '#fbbf24',
    costAny: 1, fast: false, targetMode: 'none',
    desc: '我方当前前台角色回复 2 点生命，并立即获得 2 点能量（攒大招神器！）。',
  },
  star_fate: {
    id: 'star_fate', name: '群星的启示', kind: 'secret', kindLabel: '传说秘技', glyph: 'eye', color: '#f0b929',
    costAny: 2, fast: false, targetMode: 'none',
    desc: '获得 1 枚万能星彩骰并对敌方前台造成 2 点物理伤害；若打出前我方手牌数 ≤ 3，额外抽取 2 张牌。',
  },
  meteor_storm: {
    id: 'meteor_storm', name: '天降星陨石', kind: 'secret', kindLabel: '禁咒秘技', glyph: 'bolt', color: '#fb7185',
    costAny: 4, fast: false, targetMode: 'none',
    desc: '召唤星陨石雨轰炸敌方全员：对敌方所有存活角色各造成 3 点火元素伤害！',
  },
};

export interface OpponentDef {
  id: string;
  hostSpeaker: string;
  hostName: string;
  hostTitle: string;
  stars: number;
  smartness: number; // 0..1: probability of picking best move vs random good-enough move
  startEnergyBonus: number;
  themeColor: string;
  bg: string;
  team: [string, string, string];
  teamHps?: [number, number, number];
  deck: string[];
  unlockIds: [string, string];
  introLines: { speaker: string; text: string }[];
  winLines: { speaker: string; text: string }[];  // when player beats AI
  loseLines: { speaker: string; text: string }[]; // when AI beats player
  rewardDesc: string;
}

function buildDeck(counts: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [id, n] of Object.entries(counts)) for (let i = 0; i < n; i++) out.push(id);
  return out;
}

export const OPPONENTS: OpponentDef[] = [
  {
    id: 'kirito_host',
    hostSpeaker: 'kirito',
    hostName: '桐人 & 亚丝娜',
    hostTitle: '星夜剑士 · 入门擂主',
    stars: 1,
    smartness: 0.45,
    startEnergyBonus: 0,
    themeColor: '#38bdf8',
    bg: 'art/sao_meet.jpg',
    team: ['kirito', 'asuna', 'maple'],
    deck: buildDeck({
      omni_stone: 2, wind_wings: 2, pancake: 2, grimoire_page: 2, tuning_scroll: 2,
      fern_bolt: 2, zoltraak_scroll: 1, crystal_wall: 2, sword_oil: 2, honey_cookie: 2, feather_circlet: 1,
    }),
    unlockIds: ['kirito', 'asuna'],
    rewardDesc: '首胜开启「剑士传说卡包」：永久解锁出战角色【桐人】与【亚丝娜】，并收入 2 张专属立绘卡！',
    introLines: [
      { speaker: 'kirito', text: '欢迎来到星月牌馆！这里的规矩是用元素骰驱动角色卡决斗——我的二刀流可是攒连击点打爆发的流派。' },
      { speaker: 'asuna', text: '后排也要小心哦，我的绯剑和菲伦小姐的魔弹都能越过前排直接刺中你！输了的人请吃松饼～' },
      { speaker: 'elaina', text: '哎呀，听起来很热闹呢。芙莉莲，我们要不要把刚学会的扩散和冻结拿来热热身？' },
    ],
    winLines: [
      { speaker: 'kirito', text: '精彩！居然能算准连击节奏反过来打断我的攻势……我输了！' },
      { speaker: 'asuna', text: '按照约定，这两张「黑衣剑士」和「闪光细剑士」角色卡送给你！以后可要多带我们一起出战呀。' },
    ],
    loseLines: [
      { speaker: 'kirito', text: '打得不错，但剑技连段还差一点点火候！调整一下骰子调和的时机，再来挑战吧。' },
    ],
  },
  {
    id: 'will_host',
    hostSpeaker: 'will',
    hostName: '威尔 & 可可',
    hostTitle: '魔剑与银尖笔 · 进阶守擂',
    stars: 2,
    smartness: 0.78,
    startEnergyBonus: 0,
    themeColor: '#f59e0b',
    bg: 'art/wistoria_key.jpg',
    team: ['will', 'coco', 'sally'],
    deck: buildDeck({
      omni_stone: 2, wind_wings: 1, pancake: 2, grimoire_page: 2, tuning_scroll: 3,
      fern_bolt: 2, crystal_wall: 2, spore_bomb: 1, sword_oil: 2, feather_circlet: 1, star_fate: 2,
    }),
    unlockIds: ['will', 'coco'],
    rewardDesc: '首胜开启「魔剑绘阵卡包」：永久解锁出战角色【威尔】与【可可】，体验免死不屈与天翔连段！',
    introLines: [
      { speaker: 'will', text: '伊蕾娜小姐、芙莉莲小姐！听说你们正在收集各地角色的幻牌，我和可可来守这一关。' },
      { speaker: 'coco', text: '我会用银尖笔画出最结实的晶墙保护大家！虽然还不太会用元素骰……但我会努力的！' },
      { speaker: 'sally', text: '莎莉也来客串一下前排哦～小心威尔他的剑可是连魔弹都能斩断的！' },
    ],
    winLines: [
      { speaker: 'will', text: '好厉害的剑……不，好厉害的元素配合！愿赌服输，这是我和可可的角色卡！' },
      { speaker: 'coco', text: '太好了！我把「天翔滑翔阵」画在卡上了，带上可可的话，可以把后排队友直接送到最前面打连击哦！' },
    ],
    loseLines: [
      { speaker: 'will', text: '承让了！你的元素附着顺序如果再快一点，我的魔剑承载就跟不上了。随时再来切磋！' },
    ],
  },
  {
    id: 'aura_host',
    hostSpeaker: 'aura',
    hostName: '阿乌拉',
    hostTitle: '千年服从 · 传说魔王牌手',
    stars: 3,
    smartness: 0.98,
    startEnergyBonus: 1,
    themeColor: '#e879f9',
    bg: 'art/boss_art.jpg',
    team: ['aura', 'elfaria', 'frieren'],
    teamHps: [12, 10, 11],
    deck: buildDeck({
      omni_stone: 2, pancake: 2, grimoire_page: 2, tuning_scroll: 2,
      fern_bolt: 2, zoltraak_scroll: 2, spore_bomb: 1, feather_circlet: 1, poison_soup: 2, meteor_storm: 2, star_fate: 2,
    }),
    unlockIds: ['aura', 'elfaria'],
    rewardDesc: '首胜开启「黄金镇馆秘藏卡包」：永久解锁最终 Boss 角色【阿乌拉】与冰之魔女【爱尔法莉亚】！',
    introLines: [
      { speaker: 'aura', text: '哼……星月牌馆最深处供奉的黄金秘藏卡包，已经被我贴上了服从天秤的封条。想要？拿灵魂来换。' },
      { speaker: 'elfaria', text: '抱歉啦，旅人。阿乌拉用魔法冻结了牌馆的锁，我只好来帮她看场子了。我的极光冰枪可是很冷的哦。' },
      { speaker: 'frieren', text: '……阿乌拉，上次被我的魔法贯穿的教训，看来你已经忘了。这次站在你这边？不，我只是来借牌的。' },
    ],
    winLines: [
      { speaker: 'aura', text: '不可能……我的服从天秤怎么会向我自己倾斜……拿走吧，秘藏卡包归你了！' },
      { speaker: 'elfaria', text: '愿赌服输！阿乌拉和我的专属角色卡都交给你了。以后并肩作战时，记得用冰元素替我冻结对手哦。' },
    ],
    loseLines: [
      { speaker: 'aura', text: '在千年魔力的称量之下，你的灵魂太轻了。回去多攒些能量，再来跪在我的天秤前吧。' },
    ],
  },
];
