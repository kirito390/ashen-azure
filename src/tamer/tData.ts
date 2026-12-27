// 《星灵封印录 · 幻界魔物契约师》— 静态数据：属性、技能、魔物、野外栖息地、道馆、联赛、剧情

export type TElem = 'fire' | 'water' | 'grass' | 'elec' | 'rock' | 'wind' | 'ice' | 'light' | 'dark';

export const TELEMS: { id: TElem; name: string; icon: string; color: string }[] = [
  { id: 'fire', name: '火焰', icon: '🔥', color: '#f87171' },
  { id: 'water', name: '水流', icon: '💧', color: '#38bdf8' },
  { id: 'grass', name: '草木', icon: '🌿', color: '#4ade80' },
  { id: 'elec', name: '雷电', icon: '⚡', color: '#facc15' },
  { id: 'rock', name: '大地', icon: '🪨', color: '#d97706' },
  { id: 'wind', name: '疾风', icon: '🌪️', color: '#34d399' },
  { id: 'ice', name: '寒冰', icon: '❄️', color: '#67e8f9' },
  { id: 'light', name: '星辉', icon: '✦', color: '#fde68a' },
  { id: 'dark', name: '冥影', icon: '🌙', color: '#c084fc' },
];

export const TELEM_MAP: Record<TElem, { id: TElem; name: string; icon: string; color: string }> =
  Object.fromEntries(TELEMS.map((e) => [e.id, e])) as Record<TElem, { id: TElem; name: string; icon: string; color: string }>;

// 克制矩阵：EFFECT[a][b] = a 属性技能打 b 属性魔物的倍率（1.5 效果绝佳 / 0.65 效果欠佳 / 1 普通）
const strong = (keys: TElem[], val = 1.5) => Object.fromEntries(keys.map((k) => [k, val]));
export function typeEffect(atk: TElem, def: TElem): number {
  const table: Partial<Record<TElem, Record<string, number>>> = {
    fire: { grass: 1.5, ice: 1.5, wind: 1.2, water: 0.65, rock: 0.65, fire: 0.8 },
    water: { fire: 1.5, rock: 1.5, grass: 0.65, water: 0.8, ice: 0.8 },
    grass: { water: 1.5, rock: 1.5, fire: 0.65, wind: 0.65, grass: 0.8 },
    elec: { water: 1.5, wind: 1.5, grass: 0.65, rock: 0.65, elec: 0.8 },
    rock: { fire: 1.5, elec: 1.5, ice: 1.5, grass: 0.65, wind: 0.65 },
    wind: { grass: 1.5, ice: 1.2, dark: 1.2, elec: 0.65, rock: 0.65, wind: 0.8 },
    ice: { grass: 1.5, wind: 1.5, fire: 0.65, water: 0.65, ice: 0.8 },
    light: { dark: 1.6, water: 1.2, grass: 0.75, light: 0.8 },
    dark: { light: 1.6, grass: 1.2, dark: 0.75, rock: 0.7 },
  };
  const row = table[atk] || {};
  return row[def] ?? 1;
}

export interface TSkill {
  id: string;
  name: string;
  elem: TElem;
  power: number;
  energy?: number; // 消耗或积攒的能量（超杀可省略）（正数=积攒能量；消耗大招用 cost 字段）
  cost?: number;  // 释放所需能量（如 3 表示消耗全部 3 格能量槽）
  heal?: number;  // 回复自身最大 HP 比例（0~1）
  shield?: number; // 给自身护盾比例
  sleep?: number; // 概率催眠回合数（0~1 概率）
  stun?: boolean; // 概率麻痹
  buffAtk?: number; // 提升自身攻击百分比
  ult?: boolean;   // 是否超杀必杀（满能量释放并播放 cut-in 立绘特写）
  desc: string;
}

export const TSKILLS: Record<string, TSkill> = {
  tackle: { id: 'tackle', name: '撞击突袭', elem: 'rock', power: 34, energy: 1, desc: '用身体冲撞对手，回复 1 格能量。' },
  bite: { id: 'bite', name: '利齿撕咬', elem: 'dark', power: 38, energy: 1, desc: '暗属性撕咬，回复 1 格能量。' },
  // 火
  ember: { id: 'ember', name: '火苗吐息', elem: 'fire', power: 42, energy: 1, desc: '喷射火舌，积蓄 1 格能量。' },
  flamewheel: { id: 'flamewheel', name: '烈焰车轮', elem: 'fire', power: 66, energy: 2, desc: '化作火焰车轮冲撞，积蓄 2 格能量。' },
  inferno: { id: 'inferno', name: '炼狱天火·赤龙陨星', elem: 'fire', power: 118, cost: 3, ult: true, desc: '超杀：燃尽一切的赤龙炼狱火雨（消耗全部 3 格能量）！' },
  // 水
  bubble: { id: 'bubble', name: '水泡弹', elem: 'water', power: 42, energy: 1, desc: '连发高压水泡，积蓄 1 格能量。' },
  aqua: { id: 'aqua', name: '激流冲荡', elem: 'water', power: 65, energy: 2, desc: '激流冲击，积蓄 2 格能量。' },
  tsunami: { id: 'tsunami', name: '超杀·沧海龙吟潮', elem: 'water', power: 114, cost: 3, ult: true, desc: '超杀：掀起滔天沧海巨浪淹没对手！' },
  healwater: { id: 'healwater', name: '甘露治愈', elem: 'water', power: 0, heal: 0.34, energy: 1, desc: '回复自身 34% 最大生命并积攒 1 格能量。' },
  // 草
  vinewhip: { id: 'vinewhip', name: '藤鞭抽击', elem: 'grass', power: 42, energy: 1, desc: '柔韧藤蔓鞭打，积蓄 1 格能量。' },
  leafstorm: { id: 'leafstorm', name: '飞叶暴风', elem: 'grass', power: 64, energy: 2, desc: '锋利叶刃风暴，积蓄 2 格能量。' },
  forest: { id: 'forest', name: '超杀·世界树森罗万象', elem: 'grass', power: 110, cost: 3, heal: 0.25, ult: true, desc: '超杀：世界树根蔓缠绕大地并回复自身 25% HP！' },
  spore: { id: 'spore', name: '催眠孢子', elem: 'grass', power: 18, sleep: 0.85, energy: 1, desc: '85% 概率催眠对手跳过 1 次行动（醒来后短暂免疫再次催眠，不会无限连睡）。' },
  // 雷
  spark: { id: 'spark', name: '电火花', elem: 'elec', power: 43, energy: 1, desc: '噼啪电击，积蓄 1 格能量。' },
  thunderfang: { id: 'thunderfang', name: '雷牙猛扑', elem: 'elec', power: 66, energy: 2, desc: '缠绕雷电的猛扑，积蓄 2 格能量。' },
  qilin: { id: 'qilin', name: '超杀·万雷天引麒麟怒', elem: 'elec', power: 122, cost: 3, ult: true, desc: '超杀：召唤万钧天雷化作雷麒麟践踏全场！' },
  // 岩
  rockthrow: { id: 'rockthrow', name: '滚石投砸', elem: 'rock', power: 44, energy: 1, desc: '投掷巨石，积蓄 1 格能量。' },
  rockslide: { id: 'rockslide', name: '岩崩重压', elem: 'rock', power: 66, energy: 2, desc: '山崩巨石重压，积蓄 2 格能量。' },
  stonewall: { id: 'stonewall', name: '大地黑盾壁垒', elem: 'rock', power: 0, shield: 0.32, energy: 2, desc: '展开吸收 32% 生命的岩石护盾并回复 2 格能量。' },
  quake: { id: 'quake', name: '超杀·地脉崩山裂', elem: 'rock', power: 116, cost: 3, ult: true, desc: '超杀：震裂大地的崩山一击！' },
  // 风
  gust: { id: 'gust', name: '疾风之刃', elem: 'wind', power: 42, energy: 1, desc: '锋利风刃切割，积蓄 1 格能量。' },
  hurricane: { id: 'hurricane', name: '龙卷翔翼', elem: 'wind', power: 64, energy: 2, desc: '卷起龙卷风冲击，积蓄 2 格能量。' },
  stormphoenix: { id: 'stormphoenix', name: '超杀·苍穹凰翼风暴', elem: 'wind', power: 115, cost: 3, ult: true, desc: '超杀：苍穹风暴凤凰展开焚风双翼席卷一切！' },
  // 冰
  icefang: { id: 'icefang', name: '冰牙噬咬', elem: 'ice', power: 44, energy: 1, desc: '寒冰冰牙撕咬，积蓄 1 格能量。' },
  blizzard: { id: 'blizzard', name: '暴风雪吹袭', elem: 'ice', power: 66, energy: 2, desc: '极寒暴风雪，积蓄 2 格能量。' },
  absolutefox: { id: 'absolutefox', name: '超杀·极寒零度狐火', elem: 'ice', power: 116, cost: 3, ult: true, desc: '超杀：绝对零度的冰蓝狐火将一切冻结！' },
  // 光
  starlight: { id: 'starlight', name: '星光弹', elem: 'light', power: 44, energy: 1, desc: '闪耀星光弹，积蓄 1 格能量。' },
  holybeam: { id: 'holybeam', name: '圣辉贯穿', elem: 'light', power: 68, energy: 2, desc: '圣光光束贯穿，积蓄 2 格能量。' },
  moondragon: { id: 'moondragon', name: '超杀·月冕星龙银河咆哮', elem: 'light', power: 126, cost: 3, ult: true, desc: '传说超杀：月冕星龙喷吐银河星辰洪流！' },
  lullaby: { id: 'lullaby', name: '星尘摇篮曲', elem: 'light', power: 16, sleep: 0.8, energy: 1, desc: '80% 概率催眠对手跳过 1 次行动（醒来后短暂免疫再次催眠）。' },
  // 暗
  shadowball: { id: 'shadowball', name: '暗影球', elem: 'dark', power: 44, energy: 1, desc: '凝聚暗影弹，积蓄 1 格能量。' },
  nightraid: { id: 'nightraid', name: '夜袭利爪', elem: 'dark', power: 66, energy: 2, desc: '暗夜突袭，积蓄 2 格能量。' },
  abyss: { id: 'abyss', name: '超杀·深渊宝箱吞噬', elem: 'dark', power: 114, cost: 3, ult: true, desc: '超杀：化作巨口深渊宝箱一口吞下对手！' },
};

export interface TSpecies {
  id: string;
  name: string;
  elem: TElem;
  art: string; // 相对 public 路径 art/...
  rarity: 'common' | 'uncommon' | 'rare' | 'legendary';
  stage: number; // 1..3 进化阶段
  catchRate: number; // 0.2~0.9 基础捕获率
  baseHp: number; baseAtk: number; baseDef: number; baseSpd: number;
  skills: string[]; // 常规技能 id
  ultId: string;
  evolveTo?: string;
  evolveLv?: number;
  evolveStone?: boolean; // 是否需消耗进化星石进化
  habitats: string[]; // 出没地图 id
  color: string;
  desc: string;
  lore: string;
}

export const SPECIES: TSpecies[] = [
  // 火链
  { id: 'm_liz1', name: '焰尾蜥', elem: 'fire', art: 'art/mon_liz1.jpg', rarity: 'common', stage: 1, catchRate: 0.52, baseHp: 64, baseAtk: 36, baseDef: 26, baseSpd: 38, skills: ['ember', 'flamewheel'], ultId: 'inferno', evolveTo: 'm_liz2', evolveLv: 6, habitats: ['volcano', 'forest'], color: '#fb923c', desc: '尾巴尖燃着温暖小火苗的橙色小蜥蜴，开心时会摇尾巴。', lore: '据说在它尾巴火苗熄灭的瞬间就会睡着。性格亲人，是契约师最受欢迎的新手伙伴之一。' },
  { id: 'm_liz2', name: '炎刃龙', elem: 'fire', art: 'art/mon_liz2.jpg', rarity: 'uncommon', stage: 2, catchRate: 0.48, baseHp: 86, baseAtk: 54, baseDef: 36, baseSpd: 50, skills: ['flamewheel', 'rockthrow'], ultId: 'inferno', evolveTo: 'm_liz3', evolveStone: true, habitats: ['volcano'], color: '#ef4444', desc: '背鳍化作赤红火刃的直立战龙，性格高傲渴望强敌。', lore: '背上的火焰刀刃温度超过八百度，能斩断精铁。与契约师心意相通时会收起利刃贴贴。' },
  { id: 'm_liz3', name: '炼狱赤龙王', elem: 'fire', art: 'art/mon_liz3.jpg', rarity: 'rare', stage: 3, catchRate: 0.2, baseHp: 118, baseAtk: 78, baseDef: 50, baseSpd: 64, skills: ['flamewheel', 'rockthrow'], ultId: 'inferno', habitats: ['volcano'], color: '#dc2626', desc: '头戴熔金王冠、双翼燃起炼狱烈焰的赤龙王者！', lore: '极少数能进化为完全体赤龙王的个体，一声咆哮足以令火山苏醒。' },
  // 风链
  { id: 'm_bird1', name: '风铃雀', elem: 'wind', art: 'art/mon_bird1.jpg', rarity: 'common', stage: 1, catchRate: 0.55, baseHp: 56, baseAtk: 32, baseDef: 24, baseSpd: 48, skills: ['gust', 'starlight'], ultId: 'stormphoenix', evolveTo: 'm_bird2', evolveLv: 6, habitats: ['forest', 'wetland'], color: '#34d399', desc: '圆滚滚的青绿色小鸟，尾羽像一枚叮当作响的小风铃。', lore: '鸣叫声如风铃般清脆，天气晴朗时成群在森林上空盘旋。睡着时会缩成一个毛球。' },
  { id: 'm_bird2', name: '疾风隼', elem: 'wind', art: 'art/mon_bird2.jpg', rarity: 'uncommon', stage: 2, catchRate: 0.46, baseHp: 78, baseAtk: 50, baseDef: 34, baseSpd: 70, skills: ['gust', 'hurricane'], ultId: 'stormphoenix', evolveTo: 'm_bird3', evolveStone: true, habitats: ['forest'], color: '#10b981', desc: '双翼边缘化作青白风刃的敏捷猎鹰，速度快如闪电。', lore: '俯冲时速可达三百公里，是信使魔女们梦寐以求的空中伙伴。' },
  { id: 'm_bird3', name: '苍穹风暴凰', elem: 'wind', art: 'art/mon_bird3.jpg', rarity: 'rare', stage: 3, catchRate: 0.2, baseHp: 106, baseAtk: 70, baseDef: 46, baseSpd: 88, skills: ['hurricane', 'icefang'], ultId: 'stormphoenix', habitats: ['forest'], color: '#059669', desc: '青金长尾如极光舒展、双翼环绕暴风眼的天穹神鸟。', lore: '振翅可唤来季风气流。古老传说中它飞过的地方，阴霾都会散去。' },
  // 草链
  { id: 'm_tur1', name: '森甲龟', elem: 'grass', art: 'art/mon_tur1.jpg', rarity: 'common', stage: 1, catchRate: 0.53, baseHp: 76, baseAtk: 34, baseDef: 42, baseSpd: 26, skills: ['vinewhip', 'leafstorm', 'spore'], ultId: 'forest', evolveTo: 'm_tur2', evolveLv: 6, habitats: ['forest', 'wetland'], color: '#4ade80', desc: '背上苔藓长着嫩绿小芽的憨厚小龟，最爱晒太阳。', lore: '防御力在小体型魔物里数一数二。背上的嫩芽吸收魔力茁壮成长。' },
  { id: 'm_tur2', name: '厚甲陆龟', elem: 'grass', art: 'art/mon_tur2.jpg', rarity: 'uncommon', stage: 2, catchRate: 0.45, baseHp: 104, baseAtk: 40, baseDef: 64, baseSpd: 34, skills: ['leafstorm', 'stonewall', 'spore'], ultId: 'forest', evolveTo: 'm_tur3', evolveStone: true, habitats: ['forest', 'wetland'], color: '#65a30d', desc: '花岗岩与古树苔甲包裹的重装陆龟，不动如山。', lore: '梅普露见了都会眼睛发光的防御力！能轻松扛住陨石冲击。' },
  { id: 'm_tur3', name: '世界树玄龟', elem: 'grass', art: 'art/mon_tur3.jpg', rarity: 'rare', stage: 3, catchRate: 0.18, baseHp: 142, baseAtk: 56, baseDef: 84, baseSpd: 40, skills: ['leafstorm', 'healwater', 'spore'], ultId: 'forest', habitats: ['wetland'], color: '#16a34a', desc: '背负发光微型世界树与悬浮岩岛、须发皆古藤的灵龟。', lore: '寿命长达数千年，背上生长的小世界树能净化整片森林的瘴气。' },
  // 雷链
  { id: 'm_wolf1', name: '影电幼狼', elem: 'elec', art: 'art/mon_wolf1.jpg', rarity: 'common', stage: 1, catchRate: 0.72, baseHp: 62, baseAtk: 40, baseDef: 26, baseSpd: 52, skills: ['spark', 'bite'], ultId: 'qilin', evolveTo: 'm_wolf2', evolveLv: 7, habitats: ['wetland', 'volcano'], color: '#facc15', desc: '紫黑绒毛里跳跃着金色电弧的小狼崽，尾巴呈闪电形。', lore: '兴奋时脸颊电囊会噼啪作响。看起来凶萌，其实很喜欢被顺毛。' },
  { id: 'm_wolf2', name: '雷霆狼王', elem: 'elec', art: 'art/mon_wolf2.jpg', rarity: 'uncommon', stage: 2, catchRate: 0.42, baseHp: 84, baseAtk: 60, baseDef: 36, baseSpd: 68, skills: ['thunderfang', 'spark'], ultId: 'qilin', evolveTo: 'm_wolf3', evolveStone: true, habitats: ['wetland', 'volcano'], color: '#eab308', desc: '鬃毛化作蓝紫雷霆闪电的狼群之王，奔跑时雷声滚滚。', lore: '在雷雨夜仰天长啸可呼唤雷电淬炼自身，是桐人梦寐以求的劲敌伙伴。' },
  { id: 'm_wolf3', name: '永夜雷麒麟', elem: 'elec', art: 'art/mon_wolf3.jpg', rarity: 'rare', stage: 3, catchRate: 0.18, baseHp: 114, baseAtk: 84, baseDef: 50, baseSpd: 86, skills: ['thunderfang', 'nightraid'], ultId: 'qilin', habitats: ['volcano'], color: '#a855f7', desc: '头生黄金雷角、脚踏紫电雷云的祥瑞神兽麒麟。', lore: '东方神话中的雷霆瑞兽与西方魔狼融合诞生的幻界奇兽，驾驭万雷。' },
  // 初始水伙伴 & 其他野生魔物
  { id: 'm_slime', name: '碧露史莱姆', elem: 'water', art: 'art/mon_slime.jpg', rarity: 'common', stage: 1, catchRate: 0.58, baseHp: 92, baseAtk: 46, baseDef: 46, baseSpd: 44, skills: ['bubble', 'aqua', 'healwater'], ultId: 'tsunami', habitats: ['forest', 'wetland'], color: '#38bdf8', desc: '像果冻布丁一样 Q 弹的水蓝色小史莱姆，体内漂着小水滴皇冠。', lore: '吃下的水分越纯净身体越透亮。摸起来凉凉的，夏天抱着最舒服。' },
  { id: 'm_mimic', name: '宝箱怪幼兽', elem: 'dark', art: 'art/mon_mimic.jpg', rarity: 'rare', stage: 1, catchRate: 0.28, baseHp: 96, baseAtk: 56, baseDef: 50, baseSpd: 46, skills: ['bite', 'shadowball', 'nightraid'], ultId: 'abyss', habitats: ['forest', 'wetland'], color: '#eab308', desc: '伪装成木箱、长满尖牙与长舌头的贪心小魔物，周围散落金币。', lore: '芙莉莲见了会两眼放光（想开宝箱），宝箱怪见了芙莉莲会瑟瑟发抖。喜欢吞食金币与魔晶。' },
  { id: 'm_moth', name: '星尘蛾灵', elem: 'light', art: 'art/mon_moth.jpg', rarity: 'uncommon', stage: 1, catchRate: 0.52, baseHp: 80, baseAtk: 50, baseDef: 38, baseSpd: 64, skills: ['starlight', 'holybeam', 'lullaby'], ultId: 'moondragon', habitats: ['forest', 'wetland'], color: '#e0e7ff', desc: '翅膀上绘着星座图案的荧光月蛾，鳞粉如星尘洒落。', lore: '夜间飞舞时会撒下让人安眠的星光鳞粉，是森林守夜人的朋友。' },
  { id: 'm_golem', name: '晶簇魔像', elem: 'rock', art: 'art/mon_golem.jpg', rarity: 'uncommon', stage: 1, catchRate: 0.44, baseHp: 104, baseAtk: 50, baseDef: 58, baseSpd: 28, skills: ['rockthrow', 'rockslide'], ultId: 'quake', habitats: ['wetland', 'volcano'], color: '#d946ef', desc: '紫水晶簇环绕悬浮核心眼浮游的重型魔像。', lore: '核心宝石是它的意识所在，碎屑环绕旋转时会发出悦耳的晶体共鸣声。' },
  { id: 'm_ice', name: '霜翼冰狐', elem: 'ice', art: 'art/mon_ice.jpg', rarity: 'rare', stage: 1, catchRate: 0.38, baseHp: 86, baseAtk: 54, baseDef: 40, baseSpd: 70, skills: ['icefang', 'blizzard'], ultId: 'absolutefox', habitats: ['wetland'], color: '#67e8f9', desc: '拥有三条冰晶尾巴、气质优雅的高冷冰蓝灵狐。', lore: '爱尔法莉亚见了都会多看一眼的极寒之狐。呼出的白雾能瞬间凝结成雪花。' },
  { id: 'm_rock', name: '熔核岩兽', elem: 'rock', art: 'art/mon_rock.jpg', rarity: 'uncommon', stage: 1, catchRate: 0.48, baseHp: 108, baseAtk: 50, baseDef: 56, baseSpd: 34, skills: ['rockthrow', 'rockslide'], ultId: 'quake', habitats: ['volcano'], color: '#ea580c', desc: '黑曜石甲缝里流淌着金红熔岩的重甲巨兽。', lore: '白天趴在火山岩上吸收地热，体内温度越高，背甲裂纹越亮。' },
  { id: 'm_dark', name: '暗夜噬光蝠', elem: 'dark', art: 'art/mon_dark.jpg', rarity: 'uncommon', stage: 1, catchRate: 0.5, baseHp: 84, baseAtk: 54, baseDef: 40, baseSpd: 72, skills: ['shadowball', 'nightraid'], ultId: 'abyss', habitats: ['volcano', 'wetland'], color: '#a855f7', desc: '金色弯月眼瞳的小恶魔蝠，喜欢吸走灯笼的光。', lore: '虽然名字很吓人，但收回灯笼的光后其实会乖乖把光还给你。' },
  { id: 'm_dragon', name: '月冕星龙', elem: 'light', art: 'art/mon_dragon.jpg', rarity: 'legendary', stage: 3, catchRate: 0.13, baseHp: 142, baseAtk: 84, baseDef: 62, baseSpd: 92, skills: ['holybeam', 'starlight'], ultId: 'moondragon', habitats: ['sanctuary'], color: '#c4b5fd', desc: '银白星月鳞片、新月晶角与星云双翼的幻界传说神兽！', lore: '传说在芙莉莲旅程起点时代便已存在的星之守护者。芙莉莲评价：「它的魔力，值得我认真一点。」' },
];

export const SPECIES_MAP: Record<string, TSpecies> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

// 地图（野外捕捉场景）
export interface TMapSpec {
  id: string;
  name: string;
  subtitle: string;
  bg: string; // public 图片路径
  groundColor: string;
  accentColor: string;
  unlockBadges: number;
  pool: { speciesId: string; weight: number; minLv: number; maxLv: number }[];
  specialSpawn?: string; // 稀有定点刷新的物种（如宝箱怪或神兽）
  specialNote: string;
}

export const T_MAPS: TMapSpec[] = [
  {
    id: 'forest', name: '翡翠幻林', subtitle: '星辉圣所后山 · 新手段炼之地', bg: 'art/tm_forest.jpg', groundColor: '#2d6a4f', accentColor: '#4ade80', unlockBadges: 0,
    pool: [
      { speciesId: 'm_slime', weight: 24, minLv: 3, maxLv: 5 },
      { speciesId: 'm_bird1', weight: 24, minLv: 3, maxLv: 6 },
      { speciesId: 'm_tur1', weight: 22, minLv: 3, maxLv: 5 },
      { speciesId: 'm_liz1', weight: 16, minLv: 4, maxLv: 6 },
      { speciesId: 'm_wolf1', weight: 10, minLv: 4, maxLv: 6 },
    ],
    specialSpawn: 'm_mimic', specialNote: '林间偶有【宝箱怪幼兽】伪装出没！打残血或喂点心后用星纹球捕捉。地图上有发光星石宝箱可开启。',
  },
  {
    id: 'wetland', name: '月光晶露湿地', subtitle: '蓝光蘑菇与晶簇沼泽 · 进阶栖息地', bg: 'art/diner_luna.jpg', groundColor: '#1e3a5f', accentColor: '#38bdf8', unlockBadges: 1,
    pool: [
      { speciesId: 'm_wolf1', weight: 22, minLv: 7, maxLv: 10 },
      { speciesId: 'm_ice', weight: 16, minLv: 8, maxLv: 11 },
      { speciesId: 'm_moth', weight: 22, minLv: 7, maxLv: 10 },
      { speciesId: 'm_golem', weight: 18, minLv: 8, maxLv: 11 },
      { speciesId: 'm_tur1', weight: 12, minLv: 7, maxLv: 9 },
    ],
    specialSpawn: 'm_mimic', specialNote: '霜翼冰狐与晶簇魔像栖息于此；宝箱怪也会在雾里探头。月光湖水常年笼罩薄雾，睡眠中的魔物比例更高，携带【麻痹安魂喷雾】可大幅提升收服成功率。',
  },
  {
    id: 'volcano', name: '赤红熔火山谷', subtitle: '岩浆与黑曜石峡谷 · 高阶试炼', bg: 'art/tm_volcano.jpg', groundColor: '#431407', accentColor: '#f97316', unlockBadges: 2,
    pool: [
      { speciesId: 'm_liz1', weight: 20, minLv: 10, maxLv: 13 },
      { speciesId: 'm_rock', weight: 24, minLv: 10, maxLv: 14 },
      { speciesId: 'm_wolf1', weight: 18, minLv: 10, maxLv: 13 },
      { speciesId: 'm_dark', weight: 20, minLv: 11, maxLv: 14 },
      { speciesId: 'm_liz2', weight: 10, minLv: 12, maxLv: 14 },
    ],
    specialSpawn: 'm_liz3', specialNote: '深处偶有成年【炼狱赤龙王】巡视领地！火属性招式在此威力 +10%，水系技能打岩石兽效果绝佳。',
  },
  {
    id: 'sanctuary', name: '星辉秘境外苑', subtitle: '传说神兽栖息地 · 需集齐 4 枚道馆徽章', bg: 'art/tm_league.jpg', groundColor: '#1e1b4b', accentColor: '#c084fc', unlockBadges: 4,
    pool: [
      { speciesId: 'm_moth', weight: 24, minLv: 18, maxLv: 24 },
      { speciesId: 'm_golem', weight: 22, minLv: 18, maxLv: 24 },
      { speciesId: 'm_ice', weight: 20, minLv: 18, maxLv: 24 },
      { speciesId: 'm_wolf2', weight: 18, minLv: 20, maxLv: 25 },
    ],
    specialSpawn: 'm_dragon', specialNote: '传说神兽【月冕星龙】栖居于此（仅 1 只，捕获后若未当场拿下可重进地图刷新挑战）！务必备好高级星纹球、魔物点心与麻痹喷雾，耐心压血！',
  },
];

// 道具
export interface TItemSpec {
  id: string;
  name: string;
  icon: string;
  kind: 'ball' | 'food' | 'paralyze' | 'potion' | 'stone';
  price: number;
  desc: string;
  ballMult?: number; // 球捕获倍率
  elementBall?: boolean; // 同属性共鸣球额外加成
}

export const T_ITEMS: TItemSpec[] = [
  { id: 'ball_std', name: '普通封印球', icon: '🔮', kind: 'ball', price: 60, ballMult: 1.0, desc: '基础水晶封印球，稳定可靠。' },
  { id: 'ball_super', name: '星纹高级球', icon: '🌟', kind: 'ball', price: 150, ballMult: 1.75, desc: '刻有星纹的高级球，捕获率 ×1.75！' },
  { id: 'ball_elem', name: '元素共鸣球', icon: '💠', kind: 'ball', price: 220, ballMult: 1.3, elementBall: true, desc: '若魔物属性与你的首发伙伴属性相同，捕获率 ×2.4，否则 ×1.3。' },
  { id: 'food', name: '魔物蜂蜜点心', icon: '🍯', kind: 'food', price: 80, desc: '在野外投给魔物吃下：露出爱心开心状态 14 秒，期间捕捉率 +55%！' },
  { id: 'spray', name: '麻痹安魂喷雾', icon: '💨', kind: 'paralyze', price: 90, desc: '在野外喷雾麻痹魔物 9 秒：定身不动且捕捉率 +35%，神兽克星！' },
  { id: 'potion', name: '魔物伤药', icon: '🧪', kind: 'potion', price: 50, desc: '对单只魔物回复 55% 最大生命（野外对伙伴急救或回合制对战中使用）。' },
  { id: 'stone', name: '进化星石', icon: '💎', kind: 'stone', price: 380, desc: '蕴含星辉能量的结晶，可用于让满足条件的伙伴进化（二段进化必需）！' },
];
export const T_ITEM_MAP: Record<string, TItemSpec> = Object.fromEntries(T_ITEMS.map((i) => [i.id, i]));

// 道馆与联赛对手
export interface TTrainerSpec {
  id: string;
  name: string;
  speaker: string;
  title: string;
  badgeId?: string;
  badgeName?: string;
  badgeColor?: string;
  elemTheme: TElem;
  bg: string;
  team: { speciesId: string; level: number }[];
  intro: { speaker: string; text: string }[];
  winLines: { speaker: string; text: string }[];
  loseLines: { speaker: string; text: string }[];
  fieldRule?: 'water' | 'shield' | 'explosion' | 'speed' | 'champion' | 'none';
  fieldRuleDesc?: string;
  rewardGold: number;
  rewardItems: { id: string; qty: number }[];
}

export const GYM_LEADERS: TTrainerSpec[] = [
  {
    id: 'gym_roxy', name: '洛琪希', speaker: 'roxy', title: '第一馆主 · 水圣导师', badgeId: 'b_water', badgeName: '潮汐徽章', badgeColor: '#38bdf8', elemTheme: 'water', bg: 'art/tm_forest.jpg',
    team: [{ speciesId: 'm_slime', level: 6 }, { speciesId: 'm_tur1', level: 6 }, { speciesId: 'm_bird2', level: 7 }],
    fieldRule: 'water', fieldRuleDesc: '【潮湿场地】洛琪希布下水圣法阵：每第 3 回合，场地涌起潮汐为水系魔物回复 10% HP！',
    intro: [
      { speaker: 'roxy', text: '欢迎来到翡翠潮汐馆。伊蕾娜已经跟我说过你了——你挺有魔物亲和力的嘛。' },
      { speaker: 'roxy', text: '水系魔物最擅长持久与治愈。想要拿到潮汐徽章，就展现一下你和你伙伴之间的信任吧！' },
      { speaker: 'elaina', text: '（看台上的伊蕾娜挥了挥手）加油哦！注意草系招式打水系效果绝佳，火系打水系就比较吃亏啦！' },
    ],
    winLines: [
      { speaker: 'roxy', text: '打得真漂亮！这枚【潮汐徽章】是你的了。另外送你一颗进化星石——伙伴到 6 级左右就能进化了呢。' },
      { speaker: 'elaina', text: '厉害嘛！不过下一站是磐石要塞的梅普露……她的盾可硬得离谱，记得培养一只水属性或草属性魔物哦！' },
    ],
    loseLines: [{ speaker: 'roxy', text: '没关系，失败只是还没找到水流的节奏。去翡翠幻林多抓几只伙伴、升升级，再来找我吧。' }],
    rewardGold: 450, rewardItems: [{ id: 'stone', qty: 1 }, { id: 'ball_super', qty: 3 }],
  },
  {
    id: 'gym_maple', name: '梅普露', speaker: 'maple', title: '第二馆主 · 绝对防御盾娘', badgeId: 'b_shield', badgeName: '黑盾徽章', badgeColor: '#c084fc', elemTheme: 'rock', bg: 'art/wistoria_key.jpg',
    team: [{ speciesId: 'm_golem', level: 11 }, { speciesId: 'm_tur2', level: 11 }, { speciesId: 'm_golem', level: 12 }],
    fieldRule: 'shield', fieldRuleDesc: '【黑盾护持】梅普露的魔物开场自带 15% 最大生命的「恶食护盾」，护盾存在时伤害降低！用水/草属性克制岩甲快速破盾！',
    intro: [
      { speaker: 'maple', text: '嘿嘿，欢迎来到磐石要塞馆！我把魔物们的防御力也点得高高的哦！' },
      { speaker: 'maple', text: '莎莉说我偏心盾和土属性——才不偏心呢！只要打不穿我的黑盾，你们就拿我没办法！' },
    ],
    winLines: [
      { speaker: 'maple', text: '哇——居然把这么厚的盾都打穿了！你好厉害，这枚【黑盾徽章】送给你！请你吃枫糖松饼！' },
      { speaker: 'elaina', text: '干得漂亮。下一座红莲火山馆是惠惠那个爆裂狂……听说她会攒大招，小心别被一炮轰飞。' },
    ],
    loseLines: [{ speaker: 'maple', text: '嘿嘿，盾之墙壁坚不可摧吧！去练几只水、草、电系魔物破我的防再来挑战嘛！' }],
    rewardGold: 650, rewardItems: [{ id: 'stone', qty: 2 }, { id: 'spray', qty: 2 }],
  },
  {
    id: 'gym_megumin', name: '惠惠', speaker: 'megumin', title: '第三馆主 · 红魔族爆裂使', badgeId: 'b_fire', badgeName: '红莲徽章', badgeColor: '#ef4444', elemTheme: 'fire', bg: 'art/tm_volcano.jpg',
    team: [{ speciesId: 'm_liz2', level: 15 }, { speciesId: 'm_rock', level: 15 }, { speciesId: 'm_liz3', level: 16 }],
    fieldRule: 'explosion', fieldRuleDesc: '【爆裂狂热】惠惠和她的魔物每隔 4 回合会释放一次全属性「爆裂冲击」高伤波！在她爆发回合前务必保持血量或开盾！',
    intro: [
      { speaker: 'megumin', text: '吼吼吼……汝终于来了啊，吾之劲敌哟！吾乃红魔族第一天才、爆裂魔法之主惠惠是也！' },
      { speaker: 'megumin', text: '吾之伙伴皆是烈焰的化身！见证吧，把一切都燃烧殆尽的——红莲地狱！' },
    ],
    winLines: [
      { speaker: 'megumin', text: '不、不可能……吾之炼狱之火竟然被汝浇灭了！（她愣了一下，随即开心地跳起来）太棒了！你配得上这枚【红莲徽章】！' },
      { speaker: 'frieren', text: '（不知何时出现在门口嗑着饼干的芙莉莲）打得不错嘛。菲伦的圣星馆就在前面，她那孩子连弹快得很，别大意。' },
    ],
    loseLines: [{ speaker: 'megumin', text: '噗哈哈哈！这就是爆裂魔法的浪漫！带几只水系或岩系伙伴再来领略吧！' }],
    rewardGold: 850, rewardItems: [{ id: 'stone', qty: 2 }, { id: 'ball_elem', qty: 3 }],
  },
  {
    id: 'gym_fern', name: '菲伦', speaker: 'fern', title: '第四馆主 · 紫晶魔弹手', badgeId: 'b_star', badgeName: '圣星徽章', badgeColor: '#facc15', elemTheme: 'light', bg: 'art/card_key.jpg',
    team: [{ speciesId: 'm_moth', level: 20 }, { speciesId: 'm_ice', level: 20 }, { speciesId: 'm_bird2', level: 21 }],
    fieldRule: 'speed', fieldRuleDesc: '【高速连星】菲伦的魔物速度极快：若它们速度高于我方魔物，每回合首次攻击额外 +15% 伤害！',
    intro: [
      { speaker: 'fern', text: '我是圣星馆的馆主菲伦。芙莉莲大人吩咐过，要认真考验你。' },
      { speaker: 'fern', text: '光属性与飞行魔物讲究出手时机。请全力以赴吧，伊蕾娜小姐在外面看着呢。' },
    ],
    winLines: [
      { speaker: 'fern', text: '……非常精彩的对决。这枚【圣星徽章】请收下。你已经集齐四枚徽章了——有参加星辉大师联赛的资格了！' },
      { speaker: 'elaina', text: '太棒啦！四枚徽章不仅解锁了传说秘境「星辉秘境外苑」（里面有月冕星龙哦！），还能报名挑战冠军盟主芙莉莲！我们联赛见！' },
    ],
    loseLines: [{ speaker: 'fern', text: '请别气馁。魔物的速度、属性与出招顺序都很关键，整顿好队伍再来吧。' }],
    rewardGold: 1100, rewardItems: [{ id: 'stone', qty: 2 }, { id: 'ball_super', qty: 5 }],
  },
];

// 劲敌（桐人）与其他联赛对手
export const RIVAL_TRAINER: TTrainerSpec = {
  id: 'rival_kirito', name: '桐人', speaker: 'kirito', title: '宿敌训练家 · 双刀流少年', elemTheme: 'elec', bg: 'art/card_key.jpg',
  team: [{ speciesId: 'm_wolf1', level: 10 }, { speciesId: 'm_bird1', level: 10 }, { speciesId: 'm_rock', level: 11 }],
  fieldRule: 'none',
  intro: [
    { speaker: 'kirito', text: '哟，你就是伊蕾娜说的那个新契约师？我叫桐人，以前用双剑，现在改用魔物伙伴并肩作战了。' },
    { speaker: 'kirito', text: '我的伙伴们可是和我在无数次 Boss 战里磨合出来的！让我看看你的羁绊有多重——战斗开始！' },
  ],
  winLines: [
    { speaker: 'kirito', text: '输了……哈哈，打得真痛快！你的指挥思路很清楚。这 400 金币和几颗球收下，拿去岩甲要塞挑战梅普露吧！' },
    { speaker: 'elaina', text: '连桐人都认可你了！徽章与羁绊都会让魔物变得更强。磐石要塞的梅普露在等你哦。' },
  ],
  loseLines: [{ speaker: 'kirito', text: '还差一点火候！我的伙伴可是随时等你再来切磋。' }],
  rewardGold: 400, rewardItems: [{ id: 'ball_super', qty: 3 }, { id: 'potion', qty: 3 }],
};

export const LEAGUE_OPPONENTS: TTrainerSpec[] = [
  {
    id: 'lg_q1', name: '学院首席 · 艾琳', speaker: 'asuna', title: '大师联赛八强战对手', elemTheme: 'wind', bg: 'art/tm_league.jpg',
    team: [{ speciesId: 'm_bird2', level: 23 }, { speciesId: 'm_slime', level: 23 }, { speciesId: 'm_liz2', level: 24 }],
    fieldRule: 'none', intro: [{ speaker: 'asuna', text: '欢迎来到星辉大师联赛！我是学院首席艾琳。能在淘汰赛站在这里，说明你绝非等闲之辈——请多指教！' }],
    winLines: [{ speaker: 'asuna', text: '精彩的战术！半决赛的门为你敞开了，继续前进吧！' }],
    loseLines: [{ speaker: 'asuna', text: '这次是我抓住了机会。休息调整后，再来冲击冠军吧。' }],
    rewardGold: 900, rewardItems: [{ id: 'potion', qty: 4 }],
  },
  {
    id: 'lg_sf', name: '宿敌 · 桐人（觉醒）', speaker: 'kirito', title: '大师联赛半决赛对手', elemTheme: 'elec', bg: 'art/tm_league.jpg',
    team: [{ speciesId: 'm_wolf2', level: 25 }, { speciesId: 'm_ice', level: 25 }, { speciesId: 'm_liz2', level: 26 }],
    fieldRule: 'none', intro: [
      { speaker: 'kirito', text: '半决赛对手是你啊！自从上次败给你之后，我和雷霆狼王可一天都没偷懒。' },
      { speaker: 'kirito', text: '赢下这场的人将面对芙莉莲小姐。就让我全力以赴，把你推向最高的舞台——星爆气流斩·魔物同心！' },
    ],
    winLines: [{ speaker: 'kirito', text: '漂亮！这场胜利输得心服口服。替我在决赛里也赢下来——去把芙莉莲小姐的冠军宝座掀翻吧！' }],
    loseLines: [{ speaker: 'kirito', text: '胜负只差一线！只要信念还在，下次站在决赛场上的就是你。' }],
    rewardGold: 1200, rewardItems: [{ id: 'stone', qty: 1 }, { id: 'potion', qty: 5 }],
  },
  {
    id: 'lg_final', name: '冠军盟主 · 芙莉莲', speaker: 'frieren', title: '大师联赛总决赛 · 传说决战', elemTheme: 'light', bg: 'art/tm_league.jpg',
    team: [{ speciesId: 'm_golem', level: 26 }, { speciesId: 'm_ice', level: 26 }, { speciesId: 'm_dragon', level: 28 }],
    fieldRule: 'champion', fieldRuleDesc: '【千年魔导】冠军芙莉莲在场边指点：敌方全场攻击伤害 +8%，第三只传说神兽【月冕星龙】拥有高额生命与星辉超杀！',
    intro: [
      { speaker: 'frieren', text: '（芙莉莲慢悠悠地走到场地中央，手里还捧着一杯热茶）走到决赛了呢。辛美尔以前也总爱参加这种热闹的竞技场。' },
      { speaker: 'frieren', text: '我的伙伴是陪伴了我很多年的老朋友，还有星辉秘境里最骄傲的那位「月冕星龙」。别紧张——我会稍微认真一点的。' },
      { speaker: 'elaina', text: '（全场欢呼雷动）芙莉莲说「稍微认真一点」的时候才是最可怕的！加油啊，我一路看着成长起来的契约师！' },
    ],
    winLines: [
      { speaker: 'frieren', text: '……赢了呢。很不错的眼神，和当年打败我的那个人一样，温柔又坚定。从今往后，你就是新一任星灵冠军了。' },
      { speaker: 'elaina', text: '冠军诞生——！大家快看，漫天都是星辉礼花！这一路上你抓到的每一只魔物、信任的每一个伙伴，都在为你庆祝！' },
      { speaker: 'frieren', text: '对了，契约并不是把魔物锁在身边哦。它愿意留在你身边，是因为「和你在一起很开心」。要记得常常带它们去晒太阳。' },
      { speaker: 'elaina', text: '说得太好了！旅途还远远没有结束——【自由大师模式】已开启：你可以无限卫冕大师联赛、深入秘境收服更多传说魔物、点亮全部 20 张星灵图鉴！' },
    ],
    loseLines: [{ speaker: 'frieren', text: '就差一点点了哦。月冕星龙的超杀可以用岩盾或者睡眠打断节奏……我泡好茶，随时等你再来。' }],
    rewardGold: 3000, rewardItems: [{ id: 'stone', qty: 3 }, { id: 'ball_super', qty: 10 }],
  },
];

// 七幕主线剧情文本（部分序幕/过场）
export const STORY_PROLOGUE = [
  { speaker: 'narrator', text: '星辉圣所的晨钟刚刚敲响，后山「翡翠幻林」上空却突然裂开了一道散发着微光的星门。无数从未见过的异世界魔物顺着星门涌进了森林与河谷。' },
  { speaker: 'elaina', text: '（魔女帽被晨风吹起，伊蕾娜轻巧地落在你面前，指尖转着一枚发光的蓝水晶球）哎呀，你也是来调查「星门裂隙」的吗？别紧张，这些小家伙不是敌军——它们只是迷路了，又害怕得很。' },
  { speaker: 'frieren', text: '（芙莉莲蹲在草丛边观察一只圆滚滚的风铃雀）魔物潮若不受控制，星门会越撕越大。把它们收进封印水晶球里缔结「契约」，带它们去四大元素道馆取得徽章，就能稳定星门了。' },
  { speaker: 'elaina', text: '没错！在野外你要先用伙伴的攻击把野生魔物【压低血量】（放心，伙伴懂分寸，会【手下留情】至少留 1 滴血），血量越少、处于睡眠或吃点心的开心状态，投出水晶球的【捕获率】就越高！' },
  { speaker: 'elaina', text: '来，挑一只属于你的初始伙伴吧！火属性的【焰尾蜥】、草属性的【森甲龟】、水属性的【碧露史莱姆】——它们三个会陪你踏上一段很棒的旅程哦。' },
];

export const STARTER_CHOICES: { speciesId: string; label: string; desc: string }[] = [
  { speciesId: 'm_liz1', label: '焰尾蜥 · 火', desc: '热情活泼的小火蜥，进化后成为威风凛凛的炼狱赤龙王！' },
  { speciesId: 'm_tur1', label: '森甲龟 · 草', desc: '憨厚可靠的苔藓小龟，高防御高回复，能进化为背负重树的玄龟！' },
  { speciesId: 'm_slime', label: '碧露史莱姆 · 水', desc: 'Q 弹可爱的果冻小水精，擅长治愈，是攻略火系道馆的万金油！' },
];
