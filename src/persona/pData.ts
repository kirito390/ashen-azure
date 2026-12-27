// 《影时回廊 · 人格面具与塔罗牌》 — 核心静态数据
// 灵感机制：女神异闻录3 Reload（Atlus）弱点击破 / 倒地 Down / 1 More / Shift 接力 / All-out Attack 总攻击 / 神通法 / 天鹅绒房间合成与技能继承 / 大阿尔卡纳社群羁绊

export type PElement = 'phys' | 'fire' | 'ice' | 'elec' | 'wind' | 'light' | 'dark' | 'almighty';
export type AffinityType = 'weak' | 'resist' | 'null' | 'drain' | 'repel';
export type AffinityMap = Partial<Record<PElement, AffinityType>>;

export const ELEMENTS: { id: PElement; name: string; icon: string; color: string }[] = [
  { id: 'phys', name: '物理', icon: '⚔', color: '#e2e8f0' },
  { id: 'fire', name: '火焰', icon: '🔥', color: '#f87171' },
  { id: 'ice', name: '冰冻', icon: '❄️', color: '#67e8f9' },
  { id: 'elec', name: '雷电', icon: '⚡', color: '#facc15' },
  { id: 'wind', name: '疾风', icon: '🌪️', color: '#4ade80' },
  { id: 'light', name: '圣光', icon: '✦', color: '#fde68a' },
  { id: 'dark', name: '冥暗', icon: '🌙', color: '#c084fc' },
  { id: 'almighty', name: '万能', icon: '☄️', color: '#fb923c' },
];

export const ELEM_MAP: Record<PElement, { id: PElement; name: string; icon: string; color: string }> =
  Object.fromEntries(ELEMENTS.map((e) => [e.id, e])) as Record<PElement, { id: PElement; name: string; icon: string; color: string }>;

export type SkillKind = 'attack' | 'heal' | 'revive' | 'buff' | 'debuff' | 'charge' | 'conc' | 'cure' | 'shield' | 'analyze';

export interface PSkill {
  id: string;
  name: string;
  ele: PElement | 'support';
  kind: SkillKind;
  power: number;
  costType: 'mp' | 'hp' | 'none';
  cost: number; // MP flat or HP percent of maxHp
  target: 'oneEnemy' | 'allEnemies' | 'oneAlly' | 'allAllies' | 'self' | 'deadAlly';
  crit?: number;
  buffKind?: 'atk' | 'def' | 'agi';
  dispel?: boolean;
  desc: string;
  color: string;
}

export const PSKILLS: Record<string, PSkill> = {
  // 物理
  slash: { id: 'slash', name: '斩击', ele: 'phys', kind: 'attack', power: 78, costType: 'hp', cost: 4, target: 'oneEnemy', crit: 0.14, desc: '以武器斩击一名敌人，15% 左右暴击率。消耗少量 HP。', color: '#e2e8f0' },
  cleave: { id: 'cleave', name: '旋风横斩', ele: 'phys', kind: 'attack', power: 60, costType: 'hp', cost: 8, target: 'allEnemies', crit: 0.09, desc: '横扫全体敌人。', color: '#cbd5e1' },
  fatal: { id: 'fatal', name: '必杀魔剑一闪', ele: 'phys', kind: 'attack', power: 145, costType: 'hp', cost: 12, target: 'oneEnemy', crit: 0.26, desc: '高威力物理重击，26% 高暴击率（暴击也能打倒敌人！）。', color: '#fca5a5' },
  gods: { id: 'gods', name: '神之手·裂空', ele: 'phys', kind: 'attack', power: 200, costType: 'hp', cost: 16, target: 'oneEnemy', crit: 0.22, desc: '神乎其技的物理绝技，单体极高伤害。', color: '#fde047' },
  // 火
  agi: { id: 'agi', name: '火焰 Agi', ele: 'fire', kind: 'attack', power: 74, costType: 'mp', cost: 7, target: 'oneEnemy', desc: '火属性单体魔法。', color: '#f87171' },
  maragi: { id: 'maragi', name: '群炎 Maha-Agi', ele: 'fire', kind: 'attack', power: 58, costType: 'mp', cost: 13, target: 'allEnemies', desc: '火属性全体魔法。', color: '#fb7185' },
  agilao: { id: 'agilao', name: '爆炎 Agilao', ele: 'fire', kind: 'attack', power: 118, costType: 'mp', cost: 16, target: 'oneEnemy', desc: '中级火属性单体魔法。', color: '#ef4444' },
  agidyne: { id: 'agidyne', name: '爆裂魔法 Agidyne', ele: 'fire', kind: 'attack', power: 168, costType: 'mp', cost: 30, target: 'oneEnemy', desc: '超重型火属性单体爆破（惠惠的最爱）。', color: '#dc2626' },
  maragidyne: { id: 'maragidyne', name: '炼狱火海', ele: 'fire', kind: 'attack', power: 116, costType: 'mp', cost: 42, target: 'allEnemies', desc: '高级火属性全体魔法，烧遍整片战场。', color: '#ef4444' },
  // 冰
  bufu: { id: 'bufu', name: '冰冻 Bufu', ele: 'ice', kind: 'attack', power: 74, costType: 'mp', cost: 7, target: 'oneEnemy', desc: '冰属性单体魔法。', color: '#67e8f9' },
  mabufu: { id: 'mabufu', name: '群冰 Mabu-fu', ele: 'ice', kind: 'attack', power: 58, costType: 'mp', cost: 13, target: 'allEnemies', desc: '冰属性全体魔法。', color: '#22d3ee' },
  bufudyne: { id: 'bufudyne', name: '极冰 Bufudyne', ele: 'ice', kind: 'attack', power: 166, costType: 'mp', cost: 30, target: 'oneEnemy', desc: '高级冰属性单体魔法。', color: '#06b6d4' },
  mabufudyne: { id: 'mabufudyne', name: '绝对零度', ele: 'ice', kind: 'attack', power: 116, costType: 'mp', cost: 42, target: 'allEnemies', desc: '高级冰属性全体魔法。', color: '#0891b2' },
  // 雷
  zio: { id: 'zio', name: '电击 Zio', ele: 'elec', kind: 'attack', power: 74, costType: 'mp', cost: 7, target: 'oneEnemy', desc: '雷属性单体魔法。', color: '#facc15' },
  mazio: { id: 'mazio', name: '群雷 Mazio', ele: 'elec', kind: 'attack', power: 58, costType: 'mp', cost: 13, target: 'allEnemies', desc: '雷属性全体魔法。', color: '#eab308' },
  ziodyne: { id: 'ziodyne', name: '雷霆 Ziodyne', ele: 'elec', kind: 'attack', power: 166, costType: 'mp', cost: 30, target: 'oneEnemy', desc: '高级雷属性单体魔法。', color: '#ca8a04' },
  // 风
  garu: { id: 'garu', name: '疾风 Garu', ele: 'wind', kind: 'attack', power: 74, costType: 'mp', cost: 7, target: 'oneEnemy', desc: '风属性单体魔法。', color: '#4ade80' },
  magaru: { id: 'magaru', name: '群风 Magaru', ele: 'wind', kind: 'attack', power: 58, costType: 'mp', cost: 13, target: 'allEnemies', desc: '风属性全体魔法。', color: '#22c55e' },
  garudyne: { id: 'garudyne', name: '狂岚 Garudyne', ele: 'wind', kind: 'attack', power: 166, costType: 'mp', cost: 30, target: 'oneEnemy', desc: '高级风属性单体魔法（伊蕾娜的拿手好戏）。', color: '#16a34a' },
  // 光暗
  kouha: { id: 'kouha', name: '圣光弹 Kouha', ele: 'light', kind: 'attack', power: 76, costType: 'mp', cost: 8, target: 'oneEnemy', desc: '光属性单体魔法。', color: '#fde68a' },
  makouga: { id: 'makouga', name: '圣裁之光', ele: 'light', kind: 'attack', power: 126, costType: 'mp', cost: 20, target: 'oneEnemy', desc: '中级光属性魔法，对暗影特攻。', color: '#facc15' },
  purify: { id: 'purify', name: '破邪圣光', ele: 'light', kind: 'attack', power: 138, costType: 'mp', cost: 24, target: 'oneEnemy', dispel: true, desc: '光属性重击并驱散目标身上所有增益 Buff！', color: '#fef08a' },
  eiha: { id: 'eiha', name: '冥暗弹 Eiha', ele: 'dark', kind: 'attack', power: 76, costType: 'mp', cost: 8, target: 'oneEnemy', desc: '暗属性单体魔法。', color: '#c084fc' },
  eigaon: { id: 'eigaon', name: '深渊冥火', ele: 'dark', kind: 'attack', power: 132, costType: 'mp', cost: 22, target: 'oneEnemy', desc: '中级暗属性魔法。', color: '#a855f7' },
  mamudoon: { id: 'mamudoon', name: '暗黑旋涡', ele: 'dark', kind: 'attack', power: 96, costType: 'mp', cost: 34, target: 'allEnemies', desc: '暗属性全体魔法。', color: '#9333ea' },
  // 万能
  megido: { id: 'megido', name: '万能光弹 Megido', ele: 'almighty', kind: 'attack', power: 90, costType: 'mp', cost: 22, target: 'allEnemies', desc: '万能属性全体攻击：无视一切抗性、吸收与反射，但不会打倒敌人。', color: '#fb923c' },
  megidolaon: { id: 'megidolaon', name: '灭世魔光 Megidolaon', ele: 'almighty', kind: 'attack', power: 155, costType: 'mp', cost: 58, target: 'allEnemies', desc: '终极万能属性全体魔法，无视一切防御属性。', color: '#f97316' },
  // 治疗与支援
  dia: { id: 'dia', name: '治疗 Dia', ele: 'support', kind: 'heal', power: 110, costType: 'mp', cost: 7, target: 'oneAlly', desc: '回复一名队友少量 HP。', color: '#4ade80' },
  diarama: { id: 'diarama', name: '中治疗 Diarama', ele: 'support', kind: 'heal', power: 220, costType: 'mp', cost: 15, target: 'oneAlly', desc: '回复一名队友中等 HP。', color: '#22c55e' },
  media: { id: 'media', name: '全体治愈 Media', ele: 'support', kind: 'heal', power: 105, costType: 'mp', cost: 22, target: 'allAllies', desc: '回复我方全体 HP。', color: '#34d399' },
  mediarahan: { id: 'mediarahan', name: '全体大治愈', ele: 'support', kind: 'heal', power: 290, costType: 'mp', cost: 46, target: 'allAllies', desc: '大幅回复我方全体 HP。', color: '#10b981' },
  recarm: { id: 'recarm', name: '苏生 Recarm', ele: 'support', kind: 'revive', power: 50, costType: 'mp', cost: 22, target: 'deadAlly', desc: '复活一名倒下的队友并恢复 50% HP。', color: '#bef264' },
  samarecarm: { id: 'samarecarm', name: '完全苏生', ele: 'support', kind: 'revive', power: 100, costType: 'mp', cost: 42, target: 'deadAlly', desc: '复活队友并恢复全部 HP。', color: '#a3e635' },
  cure_pat: { id: 'cure_pat', name: '帕特拉清醒', ele: 'support', kind: 'cure', power: 60, costType: 'mp', cost: 9, target: 'oneAlly', desc: '拍醒倒地/眩晕的队友并恢复少量 HP（被救起的队友当回合即可正常行动！）。', color: '#5eead4' },
  tarukaja: { id: 'tarukaja', name: '攻击强化 Tarukaja', ele: 'support', kind: 'buff', power: 25, costType: 'mp', cost: 8, target: 'oneAlly', buffKind: 'atk', desc: '提升一名队友攻击力 25%（持续整场至驱散）。', color: '#fb923c' },
  matarukaja: { id: 'matarukaja', name: '全体攻击强化', ele: 'support', kind: 'buff', power: 22, costType: 'mp', cost: 24, target: 'allAllies', buffKind: 'atk', desc: '提升我方全员攻击力。', color: '#f97316' },
  rakukaja: { id: 'rakukaja', name: '防御强化 Rakukaja', ele: 'support', kind: 'buff', power: 25, costType: 'mp', cost: 8, target: 'oneAlly', buffKind: 'def', desc: '提升一名队友防御力 25%。', color: '#60a5fa' },
  shield: { id: 'shield', name: '黑盾庇护', ele: 'support', kind: 'shield', power: 22, costType: 'mp', cost: 20, target: 'allAllies', desc: '为全队展开吸收伤害的屏障护盾（可吸收相当于生命 22% 的伤害）。', color: '#38bdf8' },
  charge: { id: 'charge', name: '蓄力 Charge', ele: 'support', kind: 'charge', power: 250, costType: 'mp', cost: 14, target: 'self', desc: '蓄力蓄势：下一次物理攻击伤害提升至 2.5 倍！', color: '#fbbf24' },
  conc: { id: 'conc', name: '专心致志', ele: 'support', kind: 'conc', power: 250, costType: 'mp', cost: 18, target: 'self', desc: '集中精神：下一次魔法攻击伤害提升至 2.5 倍！', color: '#c084fc' },
  dekaja: { id: 'dekaja', name: '破邪驱散 Dekaja', ele: 'support', kind: 'debuff', power: 0, costType: 'mp', cost: 16, target: 'allEnemies', desc: '消除敌方全体的攻击/防御强化与蓄力效果。', color: '#94a3b8' },
  analyze: { id: 'analyze', name: '魔导解析', ele: 'support', kind: 'analyze', power: 0, costType: 'none', cost: 0, target: 'oneEnemy', desc: '不消耗任何资源分析敌人全部弱点与耐性！', color: '#5eead4' },
};

// ---------------- 12 大阿尔卡纳人格面具（主角伊蕾娜可切换收集） ----------------
export interface PersonaSpec {
  id: string;
  name: string;
  arcana: string;
  roman: string;
  level: number;
  art: string;
  color: string;
  role: string;
  desc: string;
  stats: { st: number; ma: number; en: number; ag: number; lu: number };
  affinity: AffinityMap;
  skills: string[];
}

export const PERSONAS: PersonaSpec[] = [
  { id: 'p_fool', name: '旅星·希尔芙', arcana: '愚者 The Fool', roman: '0', level: 3, art: 'art/persona_fool.jpg', color: '#5eead4', role: '风魔法 · 万能起点', desc: '承载旅行者与「可能性」的面具。风刃轻巧、兼具治愈，伊蕾娜最初的旅伴灵体。', stats: { st: 12, ma: 22, en: 14, ag: 20, lu: 15 }, affinity: { wind: 'resist', elec: 'weak' }, skills: ['garu', 'magaru', 'dia', 'tarukaja', 'slash'] },
  { id: 'p_magician', name: '赤焰戏法大师', arcana: '魔术师 Magician', roman: 'I', level: 8, art: 'art/persona_magician.jpg', color: '#f87171', role: '火焰魔法 · 暴击', desc: '掌握火焰与欺诈戏法的红衣魔术师灵体，火舌随卡牌飞舞。', stats: { st: 16, ma: 28, en: 12, ag: 18, lu: 22 }, affinity: { fire: 'resist', ice: 'weak' }, skills: ['agi', 'maragi', 'agilao', 'fatal', 'slash'] },
  { id: 'p_priestess', name: '沧澜月巫', arcana: '女祭司 Priestess', roman: 'II', level: 12, art: 'art/persona_priestess.jpg', color: '#38bdf8', role: '冰冻魔法 · 治愈', desc: '手捧圣典立于新月水面之上的月巫，冰潮与慈爱同时流淌。', stats: { st: 12, ma: 30, en: 16, ag: 16, lu: 18 }, affinity: { ice: 'resist', fire: 'weak' }, skills: ['bufu', 'mabufu', 'diarama', 'media', 'recarm'] },
  { id: 'p_lovers', name: '双星炽天使', arcana: '恋人 Lovers', roman: 'VI', level: 16, art: 'art/persona_lovers.jpg', color: '#f472b6', role: '圣光 · 守护回复', desc: '背对背展翅的双翼天使，圣光弓弦守护彼此的羁绊。', stats: { st: 20, ma: 28, en: 20, ag: 22, lu: 28 }, affinity: { light: 'resist', dark: 'weak' }, skills: ['kouha', 'makouga', 'media', 'cure_pat', 'matarukaja'] },
  { id: 'p_chariot', name: '雷霆铁骑统帅', arcana: '战车 Chariot', roman: 'VII', level: 10, art: 'art/persona_chariot.jpg', color: '#fb923c', role: '物理斩击 · 雷电 · 蓄力', desc: '驾驭双生战马冲锋的战神统帅，长矛所指无坚不摧。', stats: { st: 30, ma: 16, en: 24, ag: 20, lu: 14 }, affinity: { phys: 'resist', elec: 'resist', wind: 'weak' }, skills: ['slash', 'cleave', 'zio', 'charge', 'fatal'] },
  { id: 'p_strength', name: '圣盾狮心王', arcana: '刚毅 Strength', roman: 'XI', level: 20, art: 'art/persona_strength.jpg', color: '#eab308', role: '重装物理 · 护盾全队', desc: '狮首金甲的巨灵王者，以绝对坚毅镇压一切风暴。', stats: { st: 36, ma: 16, en: 34, ag: 14, lu: 18 }, affinity: { phys: 'resist', fire: 'resist', dark: 'weak' }, skills: ['cleave', 'fatal', 'shield', 'matarukaja', 'gods'] },
  { id: 'p_hermit', name: '霜原守灯贤者', arcana: '隐者 Hermit', roman: 'IX', level: 18, art: 'art/persona_hermit.jpg', color: '#22d3ee', role: '冰冻专精 · 破邪驱散', desc: '独提冰灯立于雪原深处的贤者，在寂静中洞穿一切真相。', stats: { st: 16, ma: 38, en: 20, ag: 18, lu: 18 }, affinity: { ice: 'resist', elec: 'weak' }, skills: ['bufu', 'mabufu', 'bufudyne', 'dekaja', 'cure_pat'] },
  { id: 'p_justice', name: '天秤紫电圣裁', arcana: '正义 Justice', roman: 'VIII', level: 24, art: 'art/persona_justice.jpg', color: '#facc15', role: '雷电 · 圣光双属性', desc: '手托金天平、剑缠紫电的蒙眼女神，裁决绝不偏私。', stats: { st: 26, ma: 36, en: 24, ag: 24, lu: 26 }, affinity: { elec: 'resist', light: 'resist', dark: 'weak' }, skills: ['zio', 'mazio', 'makouga', 'ziodyne', 'purify'] },
  { id: 'p_death', name: '冥府渡魂骑士', arcana: '死神 Death', roman: 'XIII', level: 28, art: 'art/persona_death.jpg', color: '#a855f7', role: '冥暗专精 · 暗吸收', desc: '骑着幽火梦魇的冥界骑士，紫焰镰刀引渡亡魂。拥有【冥暗吸收】体质。', stats: { st: 32, ma: 40, en: 24, ag: 28, lu: 22 }, affinity: { dark: 'drain', phys: 'resist', light: 'weak' }, skills: ['eiha', 'eigaon', 'mamudoon', 'charge', 'megido'] },
  { id: 'p_star', name: '苍穹星冠歌姬', arcana: '星 Star', roman: 'XVII', level: 30, art: 'art/persona_star.jpg', color: '#60a5fa', role: '冰风复合 · 全体大治愈', desc: '怀抱水晶竖琴漂浮星海的星神，歌声如极光洒落大地。', stats: { st: 20, ma: 44, en: 26, ag: 28, lu: 32 }, affinity: { ice: 'resist', wind: 'resist', elec: 'weak' }, skills: ['bufudyne', 'garudyne', 'mediarahan', 'samarecarm', 'conc'] },
  { id: 'p_sun', name: '日轮金乌炎神', arcana: '太阳 Sun', roman: 'XIX', level: 35, art: 'art/persona_sun.jpg', color: '#f97316', role: '顶级火焰 · 火吸收', desc: '翱翔于日轮神环中的金乌神鸟，烈焰即是生命本身。拥有【火焰吸收】体质。', stats: { st: 32, ma: 52, en: 30, ag: 30, lu: 36 }, affinity: { fire: 'drain', ice: 'weak' }, skills: ['agilao', 'agidyne', 'maragidyne', 'makouga', 'conc'] },
  { id: 'p_world', name: '万象星环真神', arcana: '世界 The World', roman: 'XXI', level: 42, art: 'art/persona_world.jpg', color: '#34d399', role: '万能极致 · 四象耐性 · 无弱点', desc: '统御四象与十二宫的圆满之神——唯一【没有任何弱点】的传说面具。', stats: { st: 50, ma: 60, en: 48, ag: 46, lu: 52 }, affinity: { phys: 'resist', fire: 'resist', ice: 'resist', elec: 'resist', light: 'resist' }, skills: ['megido', 'megidolaon', 'conc', 'mediarahan', 'gods'] },
];

export const PERSONA_MAP: Record<string, PersonaSpec> = Object.fromEntries(PERSONAS.map((p) => [p.id, p]));

// 特殊传说配方优先，其余按阿尔卡纳索引合成公式计算
const SPECIAL_FUSIONS: Record<string, string> = {
  'p_fool+p_magician': 'p_priestess',
  'p_chariot+p_priestess': 'p_lovers',
  'p_priestess+p_lovers': 'p_hermit',
  'p_magician+p_chariot': 'p_strength',
  'p_strength+p_hermit': 'p_justice',
  'p_hermit+p_justice': 'p_death',
  'p_justice+p_death': 'p_star',
  'p_death+p_star': 'p_sun',
  'p_star+p_sun': 'p_world',
  'p_death+p_sun': 'p_world',
};

export function fuseResultId(idA: string, idB: string): string {
  if (idA === idB) return '';
  const key1 = [idA, idB].sort().join('+');
  const keyDirect = `${idA}+${idB}`;
  if (SPECIAL_FUSIONS[keyDirect]) return SPECIAL_FUSIONS[keyDirect];
  if (SPECIAL_FUSIONS[key1]) return SPECIAL_FUSIONS[key1];
  const ia = PERSONAS.findIndex((p) => p.id === idA);
  const ib = PERSONAS.findIndex((p) => p.id === idB);
  if (ia < 0 || ib < 0) return '';
  // 普通合成公式：产出不低于素材平均位阶，且绝不等于任一素材（避免白刷与无效配方）
  let cand = Math.min(PERSONAS.length - 1, Math.max(Math.ceil((ia + ib) / 2), Math.max(ia, ib)));
  let guard = 0;
  while ((cand === ia || cand === ib) && guard < 12) {
    cand = (cand + 1) % PERSONAS.length;
    guard++;
  }
  return PERSONAS[cand].id;
}

// 列出当前已解锁面具所有可合成组合（供天鹅绒房间 UI 展示「可合成配方」）
export function availableFusions(owned: string[]): { a: string; b: string; result: string }[] {
  const out: { a: string; b: string; result: string }[] = [];
  const sorted = PERSONAS.filter((p) => owned.includes(p.id)).map((p) => p.id);
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const res = fuseResultId(sorted[i], sorted[j]);
      if (res && res !== sorted[i] && res !== sorted[j]) out.push({ a: sorted[i], b: sorted[j], result: res });
    }
  }
  // 优先展示产出尚未解锁面具的配方
  out.sort((x, y) => {
    const xNew = owned.includes(x.result) ? 1 : 0;
    const yNew = owned.includes(y.result) ? 1 : 0;
    if (xNew !== yNew) return xNew - yNew;
    return PERSONA_MAP[y.result].level - PERSONA_MAP[x.result].level;
  });
  return out;
}

// ---------------- 我方 8 位角色 ----------------
export interface CharSpec {
  id: string;
  name: string;
  speaker: string;
  title: string;
  arcanaSocial?: string; // 对应社群塔罗牌名
  color: string;
  baseHp: number; baseMp: number;
  ag: number; // 行动速度
  fixedSkills?: string[];
  fixedAffinity?: AffinityMap;
  wildCard?: boolean;
  theurgyId: string;
  theurgyName: string;
  theurgyDesc: string;
  passiveName: string;
  passiveDesc: string;
  bio: string;
}

export const CHARS: CharSpec[] = [
  { id: 'elaina', name: '伊蕾娜', speaker: 'elaina', title: '愚者牌 · 灰之魔女（队长）', arcanaSocial: '愚者 The Fool', color: '#5eead4', baseHp: 290, baseMp: 150, ag: 42, wildCard: true, theurgyId: 'th_elaina', theurgyName: '神通法·星屑终焉风暴', theurgyDesc: '刮起湮灭影之怪的青色狂风：对全体敌人造成 185 威力的风属性巨额伤害（无视风耐性）并使我方全体攻击强化 20%！', passiveName: 'Wild Card·旅人之器', passiveDesc: '可在 4 个出战面具槽中随时【切换人格面具】而不消耗行动权（每回合限换 1 次），用不同属性弱点连锁 1 More！', bio: '身为「旅人」的灰之魔女，天生拥有容纳万千面具与塔罗牌的可能。' },
  { id: 'frieren', name: '芙莉莲', speaker: 'frieren', title: '隐者社群 · 千年魔导书', arcanaSocial: '隐者 The Hermit', color: '#67e8f9', baseHp: 255, baseMp: 190, ag: 34, fixedSkills: ['bufu', 'mabufu', 'bufudyne', 'megido', 'analyze'], fixedAffinity: { ice: 'resist', light: 'resist', dark: 'weak' }, theurgyId: 'th_frieren', theurgyName: '神通法·千年流星 Zoltraak', theurgyDesc: '倾尽千年魔力的青色流星暴雨：对全体敌人造成 230 威力万能属性伤害（无视一切抗性）。', passiveName: '魔导解析（自动）', passiveDesc: '每场战斗开始时自动解析所有敌人的 2 个属性耐性（优先标出弱点）；普攻对暗影额外 +15%。', bio: '擅长解析敌人魔法构造的精灵，在战场上总能一眼看穿影之怪的弱点所在。' },
  { id: 'fern', name: '菲伦', speaker: 'fern', title: '正义社群 · 紫晶魔弹手', arcanaSocial: '正义 Justice', color: '#c084fc', baseHp: 260, baseMp: 135, ag: 52, fixedSkills: ['slash', 'cleave', 'kouha', 'makouga', 'purify', 'tarukaja'], fixedAffinity: { light: 'resist', phys: 'resist', dark: 'weak' }, theurgyId: 'th_fern', theurgyName: '神通法·连星必杀齐射', theurgyDesc: '极速连射的紫晶贯穿魔弹：对随机敌人进行 6 次 75 威力圣光/物理混合弹雨（按单体集火结算为强力 AOE）。', passiveName: '高速先制', passiveDesc: '高速度保证行动顺位靠前；物理技能暴击率额外 +10%。', bio: '基本功扎实到可怕的紫发少女，出手快、准、狠。' },
  { id: 'roxy', name: '洛琪希', speaker: 'roxy', title: '女祭司社群 · 水圣导师', arcanaSocial: '女祭司 Priestess', color: '#38bdf8', baseHp: 270, baseMp: 185, ag: 38, fixedSkills: ['bufu', 'mabufu', 'diarama', 'media', 'cure_pat', 'recarm'], fixedAffinity: { ice: 'resist', fire: 'resist', elec: 'weak' }, theurgyId: 'th_roxy', theurgyName: '神通法·豪雷积雨云·圣疗', theurgyDesc: '召唤雷雨与圣水降临：对全体敌人造成 165 威力冰/雷属性伤害，同时回复我方全体 220 HP！', passiveName: '水圣治愈回路', passiveDesc: '所有治疗技能效果额外 +20%。', bio: '水圣级魔导师兼治愈大师，队友最安心的后盾。' },
  { id: 'megumin', name: '惠惠', speaker: 'megumin', title: '魔术师社群 · 爆裂浪漫', arcanaSocial: '魔术师 Magician', color: '#ef4444', baseHp: 235, baseMp: 135, ag: 36, fixedSkills: ['agi', 'maragi', 'agilao', 'agidyne', 'maragidyne'], fixedAffinity: { fire: 'drain', ice: 'weak' }, theurgyId: 'th_megumin', theurgyName: '神通法·Explosion 极', theurgyDesc: '献上一切的究极爆裂魔法：对全体敌人造成 300 威力火属性毁灭打击，并让全体敌人防御下降 20%！（放倒一片的最佳总攻前奏）', passiveName: '红魔族爆裂专精', passiveDesc: '火属性伤害额外 +25%！魔力耗尽?在这里拥有高额 MP 池尽情轰爆！', bio: '红魔族第一天才，把全部技能点都点在爆裂魔法上的中二少女。' },
  { id: 'will', name: '威尔', speaker: 'will', title: '战车社群 · 魔剑执剑人', arcanaSocial: '战车 Chariot', color: '#fbbf24', baseHp: 330, baseMp: 80, ag: 44, fixedSkills: ['slash', 'cleave', 'fatal', 'charge', 'gods'], fixedAffinity: { phys: 'resist', light: 'resist', dark: 'weak' }, theurgyId: 'th_will', theurgyName: '神通法·魔剑天裂一闪', theurgyDesc: '将魔剑之力催动至极：对全体敌人造成 265 威力物理斩击（无视物理耐性，可暴击！）。', passiveName: '魔剑共鸣', passiveDesc: '物理暴击率 +14%，使用 HP 消耗技能时消耗量减少 35%。', bio: '没有魔力便以剑证道的少年，剑技可斩开魔法本身。' },
  { id: 'maple', name: '梅普露', speaker: 'maple', title: '刚毅社群 · 绝对黑盾', arcanaSocial: '刚毅 Strength', color: '#c084fc', baseHp: 470, baseMp: 110, ag: 24, fixedSkills: ['slash', 'cleave', 'shield', 'rakukaja', 'matarukaja'], fixedAffinity: { phys: 'resist', ice: 'resist', fire: 'resist' }, theurgyId: 'th_maple', theurgyName: '神通法·机械神降临·恶食巨炮', theurgyDesc: '召唤机械神装甲轰击敌阵并撑开守护巨盾：全体敌人受到 210 威力物理炮击，我方全体获得 90 点额外护盾！', passiveName: '献身慈爱（守护本能）', passiveDesc: '自身受到伤害降低 25%；队友生命低于 30% 时有 35% 概率替她挡下攻击（减伤 60%）！', bio: '把防御力点满的盾之少女，有她在队伍后面就塌不了。' },
  { id: 'elfaria', name: '爱尔法莉亚', speaker: 'elfaria', title: '星之社群 · 冰杖魔女', arcanaSocial: '星 Star', color: '#a5f3fc', baseHp: 250, baseMp: 185, ag: 40, fixedSkills: ['mabufu', 'bufudyne', 'garudyne', 'conc', 'dekaja', 'mediarahan'], fixedAffinity: { ice: 'drain', wind: 'resist', fire: 'weak' }, theurgyId: 'th_elfaria', theurgyName: '神通法·极光永冻星域', theurgyDesc: '展开极光与暴风雪的星域：对全体敌人造成 235 威力冰属性巨额伤害并降低其防御。', passiveName: '冰杖魔力循环', passiveDesc: '冰属性伤害 +20%，每回合开始回复 6 MP。', bio: '冷静高雅的冰杖天才魔女，冰魔法造诣登峰造极。' },
];

export const CHAR_MAP: Record<string, CharSpec> = Object.fromEntries(CHARS.map((c) => [c.id, c]));

// ---------------- 社群羁绊小剧场（每位 3 段专属剧情 + 后续通用剧情） ----------------
export interface SocialEvent {
  title: string;
  lines: { speaker: string; text: string }[];
  options: { text: string; points: number; reply: string }[];
}

export interface SocialSpec {
  charId: string;
  arcana: string;
  roman: string;
  color: string;
  perkPerLevel: string;
  guardLv3Name: string;
  guardLv3Desc: string; // Lv3 解锁挡刀/护主被动说明
  stories: SocialEvent[];
  genericEvent: SocialEvent;
}

export const SOCIALS: SocialSpec[] = [
  {
    charId: 'frieren', arcana: '隐者 The Hermit', roman: 'IX', color: '#67e8f9', perkPerLevel: '全队魔法伤害 +3%/级', guardLv3Name: '芙莉莲的防护障壁', guardLv3Desc: 'Lv3 起：队友受到致命伤时，芙莉莲自动展开千年防护魔法替其挡下（保留 1 HP，每场战斗限 1 次）。',
    stories: [
      { title: '午夜阳台的红茶', lines: [
        { speaker: 'narrator', text: '白天的星辉圣所宁静祥和。芙莉莲坐在宿舍阳台上捧着热红茶，盯着窗外训练塔顶的一点微光发呆。' },
        { speaker: 'frieren', text: '以前我和辛美尔他们旅行的时候，也经常在夜里这样喝茶。那时候觉得五十年很短，现在觉得……影子时间过得格外漫长。' },
      ], options: [
        { text: '「那就趁现在把想说的话多说一点吧，我陪着你。」', points: 3, reply: '「……嗯。和你聊天，时间过得不快也不慢，刚刚好呢。」（芙莉莲轻轻把茶杯往你这边推了推）' },
        { text: '「茶凉了就不好喝了，我先干为敬！」', points: 1, reply: '「也是。凉茶会伤胃，森西先生也是这么说的。」（她把剩下的红茶一口喝完了）' },
        { text: '「影之时间的塔里也有茶吗？」', points: 2, reply: '「如果有，大概是影之怪泡的苦茶吧。……不过菲伦泡的茶最好喝。」' },
      ] },
      { title: '关于「解析」与信任', lines: [
        { speaker: 'frieren', text: '伊蕾娜，昨天在塔里你能那么快找到暗影的弱点，很厉害。不过我发现你有一次明明看到它吸暗还凑过去了……' },
        { speaker: 'narrator', text: '她难得露出严肃的神情。被称为「葬送的芙莉莲」的魔法使，对战斗的执着远超平日懒散的模样。' },
      ], options: [
        { text: '「下次我会先看你的解析结果再动手，交给你指挥我放心。」', points: 3, reply: '「这才是正确的合作方式。只要你不乱来，我能护住所有人的魔力回路。」（她眼中的严肃化为了暖意）' },
        { text: '「偶尔会想试试面具的极限嘛！」', points: 1, reply: '「冒险心可以有，但别拿性命去试探暗影的耐性。这是活了千年的忠告。」' },
        { text: '「芙莉莲也会有担心别人的时候啊。」', points: 2, reply: '「……一直都有。只是以前不太会说出口而已。」' },
      ] },
      { title: '漫长旅途中的同行者', lines: [
        { speaker: 'narrator', text: '夜幕将至，芙莉莲把一本翻旧了的魔导书推到你面前，书页里夹着一片干枯的蓝色小花。' },
        { speaker: 'frieren', text: '这是我以前旅途中夹进去的花。魔法会消失，花会枯萎，但大家一起看过的风景不会。你接下来要去很远的地方吧？' },
      ], options: [
        { text: '「那就把这片花押在书签里，等我们从塔顶回来，再一起去看新的花田。」', points: 3, reply: '「说定了。五十年也好、一百年也好……在那之前，先和你一起打完眼前的塔吧。」（获得羁绊结晶之光）' },
        { text: '「做成干花标本卖应该很值钱！」', points: 1, reply: '「……你这精打细算是跟莱欧斯学的吗？这朵花不卖。」' },
        { text: '「我一定会平安回来的。」', points: 2, reply: '「我等着。别让我等太久哦。」' },
      ] },
    ],
    genericEvent: { title: '星光下的魔力研习', lines: [{ speaker: 'frieren', text: '今天也来研究一下影之怪的魔力结构吧。你负责记录，我负责拆解，配合得越来越默契了。' }], options: [
      { text: '「和芙莉莲一起研究总是收获满满！」', points: 3, reply: '「呵呵，那就继续一起进步吧。」' },
      { text: '「笔记借我抄抄！」', points: 1, reply: '「字要抄工整一点哦。」' },
      { text: '「今晚的星空真好看。」', points: 2, reply: '「嗯，很适合静下心来冥想。」' },
    ] },
  },
  {
    charId: 'roxy', arcana: '女祭司 The Priestess', roman: 'II', color: '#38bdf8', perkPerLevel: '全队治疗量 +5%/级', guardLv3Name: '洛琪希的紧急圣水', guardLv3Desc: 'Lv3 起：队友受到致命伤时，洛琪希释放水圣治愈使其保留 25% HP（每场战斗限 1 次）。',
    stories: [
      { title: '水球里的圆月', lines: [
        { speaker: 'roxy', text: '（洛琪希在庭院里用魔法捧起一颗巨大的透明水球，月光在水球里折出细碎的光）……魔术不是把东西毁掉那么简单。你看，只要控制水的流向，它能托住一片叶子而不压碎它。' },
      ], options: [
        { text: '「难怪你的治愈魔法总让人觉得那么温柔。」', points: 3, reply: '「（她怔了一下，耳尖微红）……第一次有人这样夸我的水魔术。那……下次战斗时，也让我多守护你一些吧。」' },
        { text: '「我能把这水球戳破吗？」', points: 1, reply: '「不行哦，溅你一身水可别哭。」' },
        { text: '「教我两个实用的小咒文吧！」', points: 2, reply: '「好啊，先从这个基础的水流引导练起，看好手势——」' },
      ] },
      { title: '老师的小小烦恼', lines: [
        { speaker: 'roxy', text: '其实每次看到你切换那些高阶面具的时候，我都在偷偷想：要是当年在故乡能多学一点古代魔术知识就好了。洛琪希……是不是还不够成熟呢？' },
      ], options: [
        { text: '「在我心中，你早就是能让我安心托付后背的老师了。」', points: 3, reply: '「……（她捂住微微发烫的脸，深吸了一口气）既然你都这么说了，那我可不能输给你！今夜我们把雷暴与治愈的配合再推演十遍！」' },
        { text: '「确实还有进步空间哈哈。」', points: 1, reply: '「呜……果然还是直接说出来比较伤人吗。」' },
        { text: '「那是因为你还年轻呀！」', points: 2, reply: '「呵呵，米格路德族可是很长寿的，我会一直精进下去的。」' },
      ] },
      { title: '蓝色斗篷的约定', lines: [
        { speaker: 'roxy', text: '「雄伟的水之精灵，登上天空的雷帝之王子啊……」小时候我刚学会这句咏唱的时候，对着下雨的天空喊了好久。现在回头看，那些笨拙的练习都没有白费。' },
      ], options: [
        { text: '「正因为有过去的你，才有今天站在我们身边守护大家的洛琪希。」', points: 3, reply: '「嗯！不管前面的暗影有多强，我都会用这柄法杖为大家劈开雷雨！」（她的法杖亮起纯净的水蓝光辉）' },
        { text: '「淋雨会感冒的哦。」', points: 1, reply: '「魔导师的斗篷可是防水的高级品！」' },
        { text: '「下回下雨我也陪你一起看。」', points: 2, reply: '「那说好了，不过可不许不打伞。」' },
      ] },
    ],
    genericEvent: { title: '咏唱练习的茶歇', lines: [{ speaker: 'roxy', text: '刚泡好的热香草茶，暖暖身子吧。喝完之后，我们再确认一下治疗魔法的节奏。' }], options: [
      { text: '「谢谢老师！有你在真安心。」', points: 3, reply: '「呵呵，能帮到你就好。」' },
      { text: '「一口闷！」', points: 1, reply: '「烫、烫到了吧？快吹一吹！」' },
      { text: '「这茶泡得真好喝。」', points: 2, reply: '「加了一点点蜂蜜，喜欢就好。」' },
    ] },
  },
  {
    charId: 'megumin', arcana: '魔术师 The Magician', roman: 'I', color: '#ef4444', perkPerLevel: '全队火属性伤害 +5%/级', guardLv3Name: '惠惠的爆裂掩护', guardLv3Desc: 'Lv3 起：当我方队友打倒敌人触发 1 More 时，25% 概率追加一发迷你爆裂火花对敌全体补刀。',
    stories: [
      { title: ' Explosion 的浪漫哲学 ', lines: [
        { speaker: 'megumin', text: '听好了！今天我们不谈防御，不谈效率，只谈浪漫！你看这朵爆炎的形状——像不像夜空中怒放的彼岸花？' },
      ], options: [
        { text: '「确实很美，尤其是火光倒映在你眼睛里的时候。」', points: 3, reply: '「（她愣住，随后脸颊爆红，猛地背过身去挥动法杖）突、突然说什么正经台词啊！害我都不知道怎么接话了……不过，今天的这一发我确实使出全力了！」' },
        { text: '「放完之后你又要躺平了吧？」', points: 1, reply: '「那、那叫艺术家完成杰作后的优雅谢幕！才不是躺平！」' },
        { text: '「威力确实帅炸了！」', points: 2, reply: '「对吧对吧！果然你也懂爆裂魔法的魅力！」' },
      ] },
      { title: '红魔族的天才也会犹豫吗', lines: [
        { speaker: 'megumin', text: '有时候我在想，如果我也学洛琪希多练点别的小魔法，是不是就不会被大家担心「放完就动不了」了呢……可是如果不放爆裂魔法，那就不是我了啊！' },
      ], options: [
        { text: '「正因为你是只认准爆裂魔法的惠惠，大家才愿意站在你身边替你挡住放完后的空档啊。」', points: 3, reply: '「……呜呜，你今天也太会说了吧！那说好了，我以后负责把敌人炸飞，你们负责在我耍帅之后接住我！」' },
        { text: '「可以试试研究微型爆裂！」', points: 2, reply: '「微型……不，「小当量精准爆裂」听起来也很有研究价值！让我考虑一下！」' },
        { text: '「确实该多学点保命魔法。」', points: 1, reply: '「啰嗦！我的字典里没有「躲闪」，只有「一决胜负」！」' },
      ] },
      { title: '豆之助与护目镜', lines: [
        { speaker: 'megumin', text: '给你看个好东西——这是我特制的魔力增幅护目镜（虽然只是普通装饰眼镜加了两片红色玻璃）！戴上它咏唱的时候，感觉自己就是传说中的魔王军干部！' },
      ], options: [
        { text: '「借我戴一下，魔王军干部兼灰之魔女参上！」', points: 3, reply: '「噗哈哈哈哈！你戴起来比我还像回事！来，吾之挚友啊，今夜就让我们以两人两杖之力轰碎那些影之怪吧！」' },
        { text: '「这眼镜有度数吗？」', points: 1, reply: '「平光的啦！戴久了鼻梁会痛而已……」' },
        { text: '「造型很帅，适合写进台词里。」', points: 2, reply: '「对吧！我昨天刚想到一句超棒的登场台词，要不要听？」' },
      ] },
    ],
    genericEvent: { title: '爆裂烟火共赏会', lines: [{ speaker: 'megumin', text: '虽然不能天天放最大的爆裂，但今天稍微控制威力放个「观赏用爆炎」给你看！看好了——红莲绽放！' }], options: [
      { text: '「太漂亮了！这就是红魔族的艺术！」', points: 3, reply: '「没错！能理解这份美的你，是吾认可的同伴！」' },
      { text: '「耳朵差点聋了！」', points: 1, reply: '「哈哈哈，习惯就好！」' },
      { text: '「控制威力也做得越来越稳了。」', points: 2, reply: '「哼，毕竟我们也是专业的冒险者嘛！」' },
    ] },
  },
  {
    charId: 'will', arcana: '战车 The Chariot', roman: 'VII', color: '#fbbf24', perkPerLevel: '全队物理伤害 +4%/级', guardLv3Name: '威尔「剑助护主」', guardLv3Desc: 'Lv3 起：队友受到致命物理攻击时，威尔拔剑替其挡下（保留 1 HP，每场战斗限 1 次）并立刻反击攻击者。',
    stories: [
      { title: '剑柄上的温度', lines: [
        { speaker: 'will', text: '伊蕾娜小姐，你明明有那么多种魔法和面具，为什么有时候还愿意拿着剑冲在前面？我以前一直以为只有拿剑才是唯一的答案。' },
      ], options: [
        { text: '「因为保护想保护的人时，用什么武器并不重要——重要的是那份心意和你一样真。」', points: 3, reply: '「（威尔低头看了看自己的手，握紧了剑柄）……谢谢你。不管我能不能用魔法，这份想和大家并肩站着的心，绝对不会输！」' },
        { text: '「因为近战平A不耗蓝啊。」', points: 1, reply: '「噗……虽然听起来很实在，但我怎么就笑了呢。」' },
        { text: '「下次也教教我剑术基础吧。」', points: 2, reply: '「包在我身上！从握剑姿势到呼吸节奏，我全都教你！」' },
      ] },
      { title: '爱尔法莉亚的委托', lines: [
        { speaker: 'will', text: '爱尔法莉亚老师昨天托我转告你，说你的风魔法如果把剑气叠进法阵里，威力还能再上一层……老师她其实一直很关注你，就是不太会主动说。' },
      ], options: [
        { text: '「那我们也别辜负她的期待——把剑与风结合起来试试！」', points: 3, reply: '「好！我来当你的剑之陪练，你尽管把风之魔术叠上来！」（少年笑得像午后的太阳）' },
        { text: '「老师居然这么关心我？」', points: 2, reply: '「是啊，她经常在我训练完休息的时候问起你的情况呢。」' },
        { text: '「你可别偷偷加练到受伤。」', points: 2, reply: '「不会啦……（挠了挠头，有点心虚）应该、不会吧。」' },
      ] },
      { title: '杖与剑的彼方', lines: [
        { speaker: 'narrator', text: '天还没亮，训练场里已经传来了木剑相击的声音。威尔一遍遍挥剑，汗水浸湿了额发。' },
        { speaker: 'will', text: '我想变得更强——不是为了爬到最高处俯视谁，而是当同伴被暗影包围的时候，我能第一个把剑插进地面替大家挡住黑暗。' },
      ], options: [
        { text: '「你已经做到了。威尔，你是我们所有人都可以依赖的剑。」', points: 3, reply: '「……！（他擦了擦汗，露出清澈坚定的笑容）嗯！只要我还有一口气，就没有谁能越过我的剑伤害我的伙伴！」' },
        { text: '「别给自己太大压力啦。」', points: 2, reply: '「放心吧，看到大家平安吃饭的样子就是我最大的动力！」' },
        { text: '「练完一起去吃早餐吧。」', points: 1, reply: '「好主意！肚子饿了可挥不动剑！」' },
      ] },
    ],
    genericEvent: { title: '晨光里的对练', lines: [{ speaker: 'will', text: '今天精神不错！要不来一场轻松的对练活动一下筋骨？放心，我用木剑！' }], options: [
      { text: '「来吧，让我看看你的新剑技！」', points: 3, reply: '「好嘞！接招吧——！」' },
      { text: '「我只当裁判在旁边看！」', points: 1, reply: '「哈哈，那你可得帮我喊加油！」' },
      { text: '「用风帮你加速怎么样？」', points: 2, reply: '「风助剑势……听起来很强！来试试！」' },
    ] },
  },
  {
    charId: 'maple', arcana: '刚毅 The Strength', roman: 'XI', color: '#c084fc', perkPerLevel: '全队最大 HP +4%/级', guardLv3Name: '梅普露的「恶食守护」', guardLv3Desc: 'Lv3 起：每场战斗中，若我方受到敌方全体攻击且伤害会击倒 2 人以上，梅普露张开黑盾为全队抵挡 50% 伤害（每场限 1 次）。',
    stories: [
      { title: '盾牌里的点心盒', lines: [
        { speaker: 'maple', text: '锵锵——你看！我在机械神的背甲内侧装了一个隐藏的保温点心盒！这样打完怪物就可以直接拿出热乎乎的松饼啦！' },
      ], options: [
        { text: '「不愧是梅普露……这创意连森西都要竖起大拇指！」', points: 3, reply: '「对吧！莎莉说我这是「用脑子点防御力」——嘿嘿，来，第一块热松饼给你！」（她的笑容像松饼上的糖浆一样甜）' },
        { text: '「打架的时候松饼不会糊脸吗？」', points: 1, reply: '「唔……上次跳了一下确实粘到鼻子上了！」' },
        { text: '「快让我尝尝味道！」', points: 2, reply: '「我加了枫糖浆，小心烫哦！」' },
      ] },
      { title: '为什么总想挡在大家前面', lines: [
        { speaker: 'maple', text: '其实……我一开始玩大型游戏的时候，很害怕被怪物追。后来把防御力全部点满之后，发现只要我站在前面，后面的人就不用害怕逃跑了。这种「有人在我身后」的感觉，让我自己也变得好勇敢！' },
      ], options: [
        { text: '「不是你只需要躲在我们身后，而是我们互相把背后交给对方。」', points: 3, reply: '「（梅普露睁大眼睛，随即用力点头，眼眶亮晶晶的）嗯！下次换我保护你，我们也来当彼此的后背吧！」' },
        { text: '「确实你的血条厚得离谱。」', points: 2, reply: '「嘿嘿，再来十只影之怪也咬不动我！」' },
        { text: '「那以后先锋交给你啦。」', points: 1, reply: '「包在我身上！」' },
      ] },
      { title: '不害怕黑暗的小太阳', lines: [
        { speaker: 'maple', text: '这里的「影之时间」比游戏里的恐怖副本还阴森呢……到处都是棺材。不过只要想到大家都变成暖呼呼的灯光等我回去，我就觉得一点也不可怕！' },
      ], options: [
        { text: '「那就让我们一起把这座塔点亮，让阳光照进来。」', points: 3, reply: '「嗯！我的黑盾和大家的魔法一起，一定能把那些坏影子统统吃掉！」' },
        { text: '「说实话我也觉得有点凉飕飕。」', points: 2, reply: '「那我分你一点温暖！来击个掌！」' },
        { text: '「抱紧我的枕头更暖和。」', points: 1, reply: '「枕头借我一半！」' },
      ] },
    ],
    genericEvent: { title: '松饼茶会时间', lines: [{ speaker: 'maple', text: '今天的点心是枫糖松饼配热牛奶！吃完之后肚子暖暖的，血条都感觉变长了！' }], options: [
      { text: '「美味！这是最棒的战前补给！」', points: 3, reply: '「对吧对吧！再来一块！」' },
      { text: '「会长蛀牙的。」', points: 1, reply: '「少量少量……那就再吃最后一块！」' },
      { text: '「谢谢，正好补充魔力。」', points: 2, reply: '「补充魔力就靠甜点！」' },
    ] },
  },
  {
    charId: 'fern', arcana: '正义 Justice', roman: 'VIII', color: '#c084fc', perkPerLevel: '全队暴击率 +1.5%/级', guardLv3Name: '菲伦的精准掩护射击', guardLv3Desc: 'Lv3 起：队友受到致命伤时，菲伦抢先发射一发精准魔弹击落敌人攻击（保留 1 HP，每场限 1 次）并回敬一发重魔弹。',
    stories: [
      { title: '提前准备的天才', lines: [
        { speaker: 'fern', text: '芙莉莲大人今天早上又把闹钟按掉多睡了十分钟，最后是我用法杖把她卷进被子里一起扛到早餐桌边的……伊蕾娜小姐，你们那边的人也这么让人操心吗？' },
      ], options: [
        { text: '「正因为有人愿意替她操心、把她照顾好，她才能安心做自己喜欢的事呀。」', points: 3, reply: '「（菲伦微微一怔，低头轻轻叹了口气，嘴角却扬起一点弧度）……也许吧。虽然嘴上抱怨，但我其实早就习惯替她准备早茶和外套了。」' },
        { text: '「太惨了，下次换我帮你叫醒她。」', points: 2, reply: '「拜托你了！用风把她吹到窗边试试！」' },
        { text: '「那今晚夜宵你多做一份吧。」', points: 1, reply: '「她是肉食动物，多煎一块肉排就能哄好了。」' },
      ] },
      { title: '为什么练到手指发麻', lines: [
        { speaker: 'fern', text: '很多人都夸我是魔法学院几百年一遇的天才。但他们不知道，进入学院前的三年里，我每天早上四点就起来练基础魔弹，食指上的茧换了好几层。' },
      ], options: [
        { text: '「正因为你把别人看不见的基础练到了极致，关键时刻的每一发魔弹才不会辜负信任。」', points: 3, reply: '「……谢谢你。芙莉莲大人也说过类似的话：「把简单的魔法练到没人能接住的境界，就是最强的魔法」。能和你说这些，真好。」' },
        { text: '「所以抱怨芙莉莲睡懒觉其实是你起太早了。」', points: 2, reply: '「哈……被你这么一说，好像是这么回事！」（她难得被逗笑了）' },
        { text: '「已经很厉害了！」', points: 1, reply: '「还不够。在影之塔里，我还不能让大家受伤。」' },
      ] },
      { title: '圣人的另一面', lines: [
        { speaker: 'fern', text: '菲伦也曾被叫做「孤僻的天才」。以前我不太会跟同龄人说笑，一开口就像在背教科书。伊蕾娜小姐，你是怎么看我的？' },
      ], options: [
        { text: '「是个外冷内热、会为了朋友偷偷准备一切、偶尔说话一本正经得可爱的好伙伴。」', points: 3, reply: '「（她的脸腾地红透了，把脸埋进围巾里半晌，声音闷闷地传出来）……完全看不出「可爱」两个字……不过还是谢谢你，我会好好珍惜这句话的。」' },
        { text: '「吐槽芙莉莲的时候特别有烟火气！」', points: 2, reply: '「那大概是我最放松的时候吧。」' },
        { text: '「有点严肃的大姐姐？」', points: 1, reply: '「大姐姐……我才十六岁啊。」' },
      ] },
    ],
    genericEvent: { title: '魔弹校准练习', lines: [{ speaker: 'fern', text: '我在帮你校准魔杖的魔弹弹道。你来看，把魔力压缩到指尖前三寸再发射，射程能多出两成。' }], options: [
      { text: '「细节魔鬼！跟你组队太可靠了。」', points: 3, reply: '「这是我的本职工作。」（她推了推不存在的眼镜，嘴角微微上扬）' },
      { text: '「差不多就行了吧？」', points: 1, reply: '「魔法的「差不多」在战场上就是生死之差。」' },
      { text: '「受教了，马上试试。」', points: 2, reply: '「对，就是这种感觉，再来一次。」' },
    ] },
  },
  {
    charId: 'elfaria', arcana: '星 The Star', roman: 'XVII', color: '#a5f3fc', perkPerLevel: '战斗开始 MP +4%/级', guardLv3Name: '爱尔法莉亚的冰壁替身', guardLv3Desc: 'Lv3 起：队友受到致命魔法伤害时，展开绝对零度冰壁替其挡下（保留 1 HP，每场战斗限 1 次）。',
    stories: [
      { title: '极光下的少话少女', lines: [
        { speaker: 'elfaria', text: '（爱尔法莉亚站在露台上望着夜空，冰蓝色的发丝在风里微动）……这里的星星，和我们塔里的不一样。这边的星星……好像离人比较近。' },
      ], options: [
        { text: '「因为这里有愿意陪你一起看星星的人在啊。」', points: 3, reply: '「……（她没有回头，但冰晶般的眼眸里映出了星光，语气软了下来）嗯。威尔也是这么说我的……你们都是，让人没办法冷淡对待的人。」' },
        { text: '「冷吗？要不要加件外套？」', points: 2, reply: '「我不怕冷……不过你的好意，我收下了。」' },
        { text: '「数星星可以练魔力集中度。」', points: 1, reply: '「……你倒是很有魔术师的职业病。」' },
      ] },
      { title: '冰与火的温度差', lines: [
        { speaker: 'elfaria', text: '我喜欢冰魔法。冰很安静，也很诚实——它把温度凝固在某一瞬间，永远不会背叛持杖的人。' },
      ], options: [
        { text: '「但冰里也可以冻住温柔的星光，就像你的冰保护威尔他们一样。」', points: 3, reply: '「……把温柔冻起来。这种说法，我还是第一次听到。（她指尖凝出一朵小小的冰晶花递给你）送给你——不会融化的。」' },
        { text: '「夏天抱着冰杖一定很凉快。」', points: 1, reply: '「……逻辑上确实如此。」' },
        { text: '「冰和火联手才更强大。」', points: 2, reply: '「嗯，就像战斗里属性互补一样。」' },
      ] },
      { title: '塔之魔女的心愿', lines: [
        { speaker: 'elfaria', text: '等离开这座影时之塔，我想和威尔、还有你们一起去看一次真正的极光。不是为了修行，只是……单纯地坐在一起看。' },
      ], options: [
        { text: '「那就约好了。打完这一仗，我们一起请假去看极光！」', points: 3, reply: '「嗯，约好了。（她极轻地笑了一下，那是冰雪初融般的笑容）我不会迟到的。」' },
        { text: '「先查查极光出现的日期！」', points: 2, reply: '「星象我今晚就来推算。」' },
        { text: '「极光有冰淇淋吃吗？」', points: 1, reply: '「……你想吃的话，我可以现场做。」' },
      ] },
    ],
    genericEvent: { title: '冰晶星象观测', lines: [{ speaker: 'elfaria', text: '今晚的星轨很清晰。要不要一起推演一下明天的魔物动向？星象有时会提前透露风向。' }], options: [
      { text: '「当然要，借你的慧眼一用！」', points: 3, reply: '「好，把手给我……一起看星盘。」' },
      { text: '「星星能告诉我明天吃什么吗？」', points: 1, reply: '「……大概只能告诉你宜吃肉。」' },
      { text: '「安静看星星也很舒服。」', points: 2, reply: '「嗯，安静一点更好。」' },
    ] },
  },
];

// ---------------- 敌方暗影魔物 ----------------
export interface PEnemySpec {
  id: string;
  name: string;
  kind: 'imp' | 'knight' | 'witch' | 'oni' | 'idol' | 'treasure' | 'boss';
  color: string;
  hp: number; mp: number; atk: number; mag: number; ag: number;
  affinity: AffinityMap;
  skills: string[]; // 用于暗影技能池（用 PSKILL id 或其特制描述）
  isBoss?: boolean;
  bossArt?: string;
  desc: string;
  specialNote?: string;
}

export const PENEMIES: Record<string, PEnemySpec> = {
  e_slime: { id: 'e_slime', name: '欲念软泥影', kind: 'imp', color: '#4ade80', hp: 175, mp: 60, atk: 24, mag: 30, ag: 22, affinity: { fire: 'weak', ice: 'resist' }, skills: ['slash'], desc: '像果冻般颤抖的绿色暗影，火烧它最疼！' },
  e_knight: { id: 'e_knight', name: '断首铁骑影', kind: 'knight', color: '#94a3b8', hp: 245, mp: 40, atk: 34, mag: 18, ag: 26, affinity: { elec: 'weak', phys: 'resist' }, skills: ['slash', 'cleave'], desc: '身披锈蚀重甲的骑士影，普通刀剑砍上去会打滑——它弱【雷电】！' },
  e_witch: { id: 'e_witch', name: '冰晶咏叹影', kind: 'witch', color: '#38bdf8', hp: 195, mp: 120, atk: 18, mag: 36, ag: 30, affinity: { fire: 'weak', ice: 'drain', dark: 'resist' }, skills: ['bufu', 'mabufu'], specialNote: '【吸收冰冻】！用冰魔法打它反而给它回血！', desc: '冰晶簇拥的妖娆女妖影，吸收冰魔法、畏惧烈焰。' },
  e_coffin: { id: 'e_coffin', name: '棺椁吟诵影', kind: 'imp', color: '#c084fc', hp: 210, mp: 110, atk: 26, mag: 32, ag: 24, affinity: { light: 'weak', dark: 'drain' }, skills: ['eiha', 'mamudoon'], specialNote: '【吸收冥暗】！忌用暗属性攻击！弱【圣光】！', desc: '背负黑棺的咏唱怪影，口诵安魂黑咒。' },
  e_oni: { id: 'e_oni', name: '赤雷鬼面影', kind: 'oni', color: '#f87171', hp: 265, mp: 60, atk: 38, mag: 26, ag: 35, affinity: { wind: 'weak', elec: 'resist' }, skills: ['slash', 'zio'], desc: '头生双角的赤红魔影，电光环绕，但脚下轻灵的风能把它掀翻——弱【疾风】！' },
  e_idol: { id: 'e_idol', name: '黄金假面偶像', kind: 'idol', color: '#eab308', hp: 290, mp: 90, atk: 30, mag: 38, ag: 28, affinity: { dark: 'weak', phys: 'resist', light: 'resist' }, skills: ['maragi', 'kouha'], specialNote: '金光护体耐物理与光，反而畏惧【冥暗】诅咒！', desc: '镀金像般的假面怪，正义的圣光难伤它分毫，唯有冥暗之力可碎其金身。' },
  e_treasure: { id: 'e_treasure', name: '星辉宝魔（稀有逃跑怪）', kind: 'treasure', color: '#fde047', hp: 210, mp: 80, atk: 26, mag: 30, ag: 48, affinity: { phys: 'resist', fire: 'weak' }, skills: ['maragi'], specialNote: '稀有金库魔！两回合后会遁逃！用火属性速杀可获大量金币与技能卡！', desc: '闪耀金光的箱子形宝魔，走路叮当作响，打得快就是行走的提款机！' },
  b_gula: { id: 'b_gula', name: '暴食之影 · 饕餮魔爵', kind: 'boss', color: '#ef4444', hp: 1650, mp: 200, atk: 42, mag: 36, ag: 30, affinity: { fire: 'weak', wind: 'weak', ice: 'resist' }, skills: ['cleave', 'maragi', 'charge'], isBoss: true, bossArt: 'art/boss_gula.jpg', desc: '盘踞钟楼底层的巨型贪婪暗影，它的永恒饥饿化作腐蚀之颚。', specialNote: 'Boss 蓄力时会放出「深渊暴食预告」：下一回合全体重击！在它蓄力时打出弱点使其【倒地 Down】即可打断蓄力！' },
  b_mirror: { id: 'b_mirror', name: '冰镜双生 · 水仙镜魔', kind: 'boss', color: '#67e8f9', hp: 2750, mp: 300, atk: 40, mag: 56, ag: 38, affinity: { elec: 'weak', ice: 'drain', phys: 'repel' }, skills: ['mabufu', 'bufudyne', 'bufu'], isBoss: true, bossArt: 'art/boss_mirror.jpg', desc: '栖居在破碎冰镜中的双生女妖，镜面的寒气连钢铁都能冻裂。', specialNote: '【反射物理】+【吸收冰冻】！千万别用物理或冰魔法打它，会被反弹/奶怪！它的唯一破绽是【雷电】！' },
  b_aurum: { id: 'b_aurum', name: '黄金残响 · 金缚法王', kind: 'boss', color: '#facc15', hp: 3850, mp: 320, atk: 52, mag: 64, ag: 34, affinity: { dark: 'weak', light: 'resist', fire: 'resist' }, skills: ['kouha', 'cleave', 'charge'], isBoss: true, bossArt: 'art/boss_aurum.jpg', desc: '马哈特黄金魔力渗入影之时间后诞生的扭曲法王影，身披永不腐朽的黄金法衣。', specialNote: '半血进入第二阶段「黄金领域」：弱点由【冥暗】转变为【疾风】并给自己加攻！注意留好疾风面具或风属性队友应对！' },
  b_nyx: { id: 'b_nyx', name: '吞钟之影 · 死神化身（终焉）', kind: 'boss', color: '#a855f7', hp: 5900, mp: 500, atk: 64, mag: 68, ag: 42, affinity: { light: 'weak', dark: 'drain' }, skills: ['mamudoon', 'eiha', 'cleave', 'charge'], isBoss: true, bossArt: 'art/p_boss_nyx.jpg', desc: '在血月之钟顶端苏醒的「大深渊之影」，怀抱十二张塔罗牌试图把永恒影之时间焊死在午夜。', specialNote: '三阶段弱点轮换：初期弱【圣光】→ 65% 血转弱【冰冻】→ 32% 血狂暴转弱【物理】！大招「永夜终结」蓄力一回合，打断或全队护盾防御！' },
};

// ---------------- 塔罗祝福（爬塔祭坛 Roguelite 构筑卡） ----------------
export interface TarotBlessing {
  id: string;
  name: string;
  arcana: string;
  icon: string;
  color: string;
  desc: string;
}

export const BLESSINGS: TarotBlessing[] = [
  { id: 'bl_magician', name: '赤焰魔术师的牌', arcana: '魔术师', icon: '🔥', color: '#ef4444', desc: '本局内我方火属性伤害 +22%。' },
  { id: 'bl_priestess', name: '女祭司的圣典', arcana: '女祭司', icon: '❄️', color: '#38bdf8', desc: '本局内我方冰冻伤害 +22%，且每回合自动回复 8 MP。' },
  { id: 'bl_chariot', name: '战车之征途', arcana: '战车', icon: '🛡️', color: '#fb923c', desc: '本局内我方物理伤害 +22%、暴击率 +8%。' },
  { id: 'bl_strength', name: '刚毅的狮心', arcana: '刚毅', icon: '🦁', color: '#eab308', desc: '本局内全队最大 HP +18%，每场战斗首次致命伤强制保留 1 HP（团队共用一次/场）。' },
  { id: 'bl_lovers', name: '恋人的双心', arcana: '恋人', icon: '💞', color: '#f472b6', desc: '本局内治疗魔法效果 +30%，每回合开始全队回复 30 HP。' },
  { id: 'bl_hermit', name: '隐者的灯火', arcana: '隐者', icon: '🏮', color: '#22d3ee', desc: '战斗开场额外揭示所有敌人的全部弱点；全员 SP（MP）回复 +50%。' },
  { id: 'bl_wheel', name: '命运之轮转', arcana: '命运之轮', icon: '🎡', color: '#facc15', desc: '本局内全员暴击率 +12%，获得金币 +25%。' },
  { id: 'bl_justice', name: '正义的裁决', arcana: '正义', icon: '⚖️', color: '#fde047', desc: '本局内对处于【倒地】状态的敌人伤害 +35%。' },
  { id: 'bl_death', name: '死神的黄昏', arcana: '死神', icon: '💀', color: '#a855f7', desc: '本局内我方冥暗伤害 +25%，击败敌人时全队回复 8% HP。' },
  { id: 'bl_star', name: '星之希望', arcana: '星', icon: '⭐', color: '#60a5fa', desc: '本局内风与雷伤害 +20%，每次战斗胜利额外获得 20% 经验值。' },
  { id: 'bl_sun', name: '太阳的荣光', arcana: '太阳', icon: '☀️', color: '#f97316', desc: '本局内圣光伤害 +25%，神通量表积攒速度 +30%。' },
  { id: 'bl_fool', name: '愚者的奇迹', arcana: '愚者', icon: '🃏', color: '#5eead4', desc: '本局内我方全属性伤害 +12%，1 More 伤害额外 +15%。' },
];

// ---------------- 道具 ----------------
export interface PItem {
  id: string; name: string; emoji: string; desc: string; price: number;
  effect: 'heal' | 'mp' | 'revive' | 'cure' | 'buffAll';
  power: number;
}

export const P_ITEMS: PItem[] = [
  { id: 'it_potion', name: '伤药', emoji: '🧪', desc: '回复一名队友 150 HP。', price: 40, effect: 'heal', power: 150 },
  { id: 'it_hi_potion', name: '高级伤药', emoji: '⚗️', desc: '回复一名队友 340 HP。', price: 95, effect: 'heal', power: 340 },
  { id: 'it_sp_gel', name: 'SP 魔香膏', emoji: '🔮', desc: '回复一名队友 55 MP。', price: 110, effect: 'mp', power: 55 },
  { id: 'it_revive', name: '回魂苏生石', emoji: '💎', desc: '复活阵亡队友并恢复 60% HP。', price: 180, effect: 'revive', power: 60 },
  { id: 'it_patra', name: '帕特拉清醒水', emoji: '🫗', desc: '唤醒倒地/眩晕队友（立即可行动）并恢复 80 HP。', price: 50, effect: 'cure', power: 80 },
  { id: 'it_smoke', name: '战略烟熏雾', emoji: '💨', desc: '使用后本回合我方全体受到的伤害降低 50%（战术撤退信号，消耗本回合行动）。', price: 85, effect: 'buffAll', power: 50 },
];

// ---------------- 章节爬塔结构 ----------------
export type PNodeType = 'battle' | 'elite' | 'treasure' | 'shrine' | 'rest' | 'boss';

export interface PMapNode {
  id: string;
  col: number; // 0..5 (0 是起点，5 是 Boss)
  row: number; // 0..2
  type: PNodeType;
  enemyIds: string[];
  nextIds: string[];
  cleared?: boolean;
  label: string;
}

export interface PChapter {
  day: number;
  id: string;
  district: string;
  title: string;
  subtitle: string;
  art: string;
  enemyPool: string[];
  bossId: string;
  intro: { speaker: string; text: string }[];
  outro: { speaker: string; text: string }[];
}

export const P_CHAPTERS: PChapter[] = [
  {
    day: 1, id: 'ch_p1', district: '第一塔区', title: '月光馆钟楼 · 愚者启程', subtitle: '青蓝影之时间里第一声钟响，学习「弱点击破 → 倒地 → 1 More」的奥义', art: 'art/p_key.jpg',
    enemyPool: ['e_slime', 'e_knight', 'e_slime', 'e_coffin'], bossId: 'b_gula',
    intro: [
      { speaker: 'narrator', text: '午夜零点。星辉圣所的挂钟在敲响第十二声后，突然发出了一声不属于这个世界的第十三声钟鸣。窗外，月光变成了妖异的青碧色。' },
      { speaker: 'elaina', text: '哎呀呀……这空气冷得像浸在冰水里。街道上那些黑色的箱子是什么？天呐——那口棺材里躺着的人，是白天给我们指路的老爷爷！' },
      { speaker: 'frieren', text: '（握紧法杖，白发在青蓝月光下泛起银辉）不是普通的魔法。这片空间里的魔力规则被改写了。伊蕾娜，你口袋里那张塔罗牌在发光。' },
      { speaker: 'narrator', text: '伊蕾娜指尖的空白塔罗牌骤然绽放耀眼蓝光——伴随着玻璃的碎裂声，一只银色羽翼的小精灵幻影在她身后展开双翼，风魔法的气息喷薄而出！' },
      { speaker: 'elaina', text: '哈……身体轻得像要飞起来！我的【旅星·希尔芙】在回应我！这感觉……就像把魔力具现成了另一个「我」！' },
      { speaker: 'fern', text: '（随后走进钟楼的紫发少女稳稳举杖，精准一发魔弹轰碎了扑来的黑影）芙莉莲大人，伊蕾娜小姐！刚刚只有我们能在影子里自由活动——是前面那座巨大的塔，在维持这片时间！' },
      { speaker: 'roxy', text: '……（洛琪希从旋转楼梯快步跟上，手里亮起水蓝圣光）别的世界里也被卷进来了几位伙伴，洛琪希、惠惠、威尔他们也在塔下。听好了各位，这些「影之怪」都有各自害怕的属性——用火打怕火的，用雷打怕雷的，只要打中【弱点】把它打倒在地（Down），就能马上再行动一次（1 More）！' },
      { speaker: 'elaina', text: '打到弱点就能接着连击……把所有敌人都打倒在地之后，是不是就能一拥而上痛扁它们了？呵呵，这战术太对我的胃口了！出发吧，登上这座「星时塔」，把大家的时间抢回来！' },
    ],
    outro: [
      { speaker: 'narrator', text: '暴食之影发出不甘的尖啸，身体崩解成漫天青色碎片。钟楼上的时针轻轻颤了一下——虽然还未脱离影之时间，但塔内涌动的魔力明显弱了一分。' },
      { speaker: 'frieren', text: '干得漂亮。尤其是你懂得在敌人蓄力时把它打倒在地——这比单纯堆伤害重要得多。' },
      { speaker: 'elaina', text: '芙莉莲小姐教得好！不过一直呆在影子里大家的魔力也快见底了……听伊格尔的声音在脑海里说，回到「白天的安全层」休息、和伙伴们增进羁绊，明天再登上更高的塔区吧！' },
      { speaker: 'narrator', text: '（接下来你可以进入【白昼社群日常】与队友喝茶谈心、提升塔罗羁绊解锁挡刀护主；也可以去【天鹅绒房间】合成新的人格面具并继承技能！准备就绪后开启下一塔区。）' },
    ],
  },
  {
    day: 2, id: 'ch_p2', district: '第二塔区', title: '冰封回廊 · 隐者之镜', subtitle: '小心物理反射与属性吸收！活用伊蕾娜的「换面具不耗回合」破解属性迷宫', art: 'art/p_darkhour.jpg',
    enemyPool: ['e_witch', 'e_coffin', 'e_knight', 'e_oni'], bossId: 'b_mirror',
    intro: [
      { speaker: 'narrator', text: '第二天白昼，伙伴们在宿舍围桌而坐。经过一夜好眠和丰盛的魔物料理补给，众人魔力充盈。当晚钟声再次敲响第十三声，青蓝色的塔楼比昨天更高了——二层入口被厚厚的寒冰与镜子封住。' },
      { speaker: 'roxy', text: '好刺骨的寒气……这里的暗影里有很多冰属性魔法的使用者！大家注意各自面具的弱点抗性：穿戴上【不耐冰】的面具时千万别硬接冰风！' },
      { speaker: 'elfaria', text: '（从冰阶上款步而下的冰蓝发少女冷漠地挥了挥冰杖，冻住了一头扑来的冰魔）……冰影，交给熟悉冰的人。但里面有一面「反射之镜」——会把刀剑和物理攻击原封不动弹回来。' },
      { speaker: 'will', text: '把物理攻击弹回来？！那、那我的魔剑要是砍上去，岂不是要砍到我自己？！' },
      { speaker: 'frieren', text: '没错。影之怪里有会【反射物理（Repel）】和【吸收魔法（Drain）】的家伙。这就是为什么队伍里必须有我这样的「换面具/多属性分析者」——伊蕾娜，善用你的 4 个面具槽吧。' },
      { speaker: 'elaina', text: '交给我！换面具又不花时间（每回合限换一次哦）——雷克冰镜、火克冰妖！今晚的塔区攻略关键词就是：先看弱点，绝不莽撞！' },
    ],
    outro: [
      { speaker: 'narrator', text: '水仙镜魔碎成千万片冰晶，每一片都映出众人的笑脸。第二层的冰蓝封印随之瓦解，通往第三层熔金回廊的阶梯显现。' },
      { speaker: 'elfaria', text: '……打得不错。面对反射镜没有乱挥剑，这种冷静很可贵。' },
      { speaker: 'will', text: '哈哈，我全程都在用雷魔法支援！刚才看到镜魔把旁边小怪的魔法反弹回去，真是吓一跳！' },
      { speaker: 'elaina', text: '不过第二层的尽头，我看到塔外的影子似乎在往中心城区的方向延伸……得加快脚步了！' },
    ],
  },
  {
    day: 3, id: 'ch_p3', district: '第三塔区', title: '熔金王座 · 魔术师与战车', subtitle: '黄金乡残响化作影之法王！蓄力打断与多阶段弱点切换的硬仗', art: 'art/p_boss_nyx.jpg',
    enemyPool: ['e_oni', 'e_idol', 'e_knight', 'e_witch'], bossId: 'b_aurum',
    intro: [
      { speaker: 'mahat', text: '（金色雾气在回廊中凝聚成一道模糊却高贵的身影，声音带着回响）……又是你们。不需要饥饿与恐惧的黄金国度，为什么在「影」里也无法得到安宁？' },
      { speaker: 'elaina', text: '马哈特？！不对……这不是本人，是吸收了马哈特「万物成金」执念的【影之怪】！连黄金乡的残响都被卷进影之时间了！' },
      { speaker: 'megumin', text: '哇哈哈！披着金皮的大家伙吗？！那正好拿来当我爆裂魔法的试金石——不过你刚才用暗属性打它好像特别疼！' },
      { speaker: 'roxy', text: '保持冷静！这尊法王影擅长蓄积金色魔力释放大范围重压。记住：它一旦停下动作摆出蓄力架势，下回合就是大招——所有人集火它害怕的属性，【一倒地就能取消它的蓄力】！' },
      { speaker: 'maple', text: '嘿咻！（梅普露举起巨大的黑色盾牌站到最前排，敲击盾面）大家躲在我和梅普露的盾后面！要是它真的放出大招，我还有「献身慈爱」替大家挡！' },
      { speaker: 'frieren', text: '小心它半血之后……「黄金领域」展开时，它的魔力回路会变色——刚才怕暗，到时候可能会换成别的弱点。我会第一时间告诉你。' },
    ],
    outro: [
      { speaker: 'narrator', text: '金缚法王身上的金漆一块块剥落，露出影之本体的灰白雾气，随即被狂风卷散。通往塔顶的锁链吊桥轰然放下。' },
      { speaker: 'mahat', text: '（消散的余音）……为什么……连「影」也无法停止……' },
      { speaker: 'frieren', text: '因为他把「不动」当成答案，而我们会饿、会痛、会害怕，所以才会一直往前走。走吧，最后一座钟塔就在头顶了。' },
      { speaker: 'megumin', text: '等打完最终 Boss，我要放一朵比月亮还大的 Explosion 庆祝！这次说好了，谁也不许拦着我！' },
    ],
  },
  {
    day: 4, id: 'ch_p4', district: '最终塔区', title: '血月之巅 · 大影之钟', subtitle: '死神化身三阶段弱点轮换，在天亮之前敲响自由之钟', art: 'art/p_allout_pose.jpg',
    enemyPool: ['e_idol', 'e_coffin', 'e_oni', 'e_knight'], bossId: 'b_nyx',
    intro: [
      { speaker: 'narrator', text: '塔的顶端没有屋顶——只有一轮大得令人窒息的血月，和一口倒悬着、直径数十米的巨型黑铁钟。钟面指针逆向飞转，把全世界的午夜拉长成永劫。' },
      { speaker: 'igor', text: '（天鹅绒房间的伊格尔声音跨过虚空传来，低沉而慈祥）……来了吗，「愚者」的孩子啊。站在这座塔顶的存在，是无数人对「逃避痛苦、凝固时间」的愿望聚合而成的【大影之钟化身】。唯有持有羁绊与塔罗之光的人，才能撼动它。' },
      { speaker: 'narrator', text: '钟声轰鸣！十二张漆黑的塔罗牌在钟下展开成轮盘，一个身披黑金铠甲、眼燃青火的巨大死神影子缓缓落地——它没有五官的脸上，裂开了一个横跨半张面具的裂缝。' },
      { speaker: 'elaina', text: '大家把手握紧！这一路走来，我们不仅在爬塔——我们认识了彼此、一起吃过饭、一起笑过也吵过！这些【羁绊】就是我们的塔罗牌，一张都不会少！' },
      { speaker: 'frieren', text: '它的弱点一直在变——我会把魔力分析刻进每一秒。光、冰、到最后只有相信彼此的物理一击。无论换成哪一种，我们都会陪到你把它打穿为止！' },
      { speaker: 'elaina', text: '——人格面具（Persona）！回答我吧，我的旅星与群星！！' },
    ],
    outro: [
      { speaker: 'narrator', text: '巨大的死神幻影在黎明前的第一缕晨光中崩解成亿万颗青蓝色星尘。倒悬的黑铁钟裂开一道透光的缝隙，指针「当——！」地一声，终于走向了正午之后的方向。' },
      { speaker: 'narrator', text: '青蓝色从天空中潮水般退去，街道上林立的黑色棺材纷纷化作白雾消散。老爷爷、商户、猫……所有被凝固的人们揉着眼睛醒来，完全不知道自己曾在午夜变成了石棺。' },
      { speaker: 'laios', text: '咦？！我们怎么站在广场上睡着了？话说回来……为什么我做了一个梦里大家都在吃着热气腾腾的肉和炖菜的梦？肚子好饿！' },
      { speaker: 'elaina', text: '（伊蕾娜扶了扶被晨风吹起的魔女帽，从兜里掏出塔罗牌笑了笑）哎呀，肚子饿了就说明你也参与了那场「饥饿与生命」的胜利哦。走吧，我请大家去吃松饼——这次换我请客！' },
      { speaker: 'frieren', text: '（清晨金色的阳光下，芙莉莲安静地望着恢复正常的人流，轻声说）不用被凝固在昨天的时光里……能和大家一起迎接新的早晨，真好。' },
      { speaker: 'narrator', text: '——《影时回廊》四塔区剧情全通关！你解锁了【深夜塔主·命运愚者】称号。故事模式结束后，主界面仍开放【自由爬塔循环挑战】与【天鹅绒房间全收集合成】，欢迎继续收集全部 12 张人格面具与满级塔罗社群！' },
    ],
  },
];

// 修复 intro 中的特殊 speaker 标记映射（保留简洁标准 speaker key）
export function normalizeSpeaker(sp: string): string {
  return sp;
}

// 伊丽莎白委托任务
export interface VelvetQuest {
  id: string;
  title: string;
  desc: string;
  rewardText: string;
  rewardGold: number;
  rewardItems: { id: string; qty: number }[];
  rewardPersona?: string; // 直接奖励未解锁面具
  check: (s: { stats: { battlesWon: number; allOuts: number; oneMores: number; fusions: number; weaknessesHit: number }; ownedPersonas: string[]; unlockedPersonas: string[]; socialLevels: Record<string, number> }) => boolean;
}

export const VELVET_QUESTS: VelvetQuest[] = [
  { id: 'q_weak5', title: '委托 No.01：弱点猎手的心得', desc: '累计命中敌人弱点属性 8 次以上（在战斗中打弱点即可累计）。', rewardText: '金币 150G + SP 魔香膏×2', rewardGold: 150, rewardItems: [{ id: 'it_sp_gel', qty: 2 }], check: (s) => s.stats.weaknessesHit >= 8 },
  { id: 'q_1more5', title: '委托 No.02：连锁的艺术', desc: '累计触发 1 More 额外行动 5 次以上。', rewardText: '金币 180G + 高级伤药×2', rewardGold: 180, rewardItems: [{ id: 'it_hi_potion', qty: 2 }], check: (s) => s.stats.oneMores >= 5 },
  { id: 'q_allout1', title: '委托 No.03：不回头看爆炸', desc: '成功发动【ALL-OUT ATTACK 总攻击】至少 1 次。', rewardText: '稀有面具「正义·天秤紫电圣裁」直接登记入全书！', rewardGold: 80, rewardItems: [], rewardPersona: 'p_justice', check: (s) => s.stats.allOuts >= 1 },
  { id: 'q_fuse2', title: '委托 No.04：命运的二重奏', desc: '在天鹅绒房间完成至少 2 次人格面具合成。', rewardText: '金币 200G + 稀有面具「恋人·双星炽天使」登记入全书！', rewardGold: 200, rewardItems: [], rewardPersona: 'p_lovers', check: (s) => s.stats.fusions >= 2 },
  { id: 'q_social3', title: '委托 No.05：羁绊的结晶', desc: '任意一位伙伴的塔罗社群羁绊等级达到 Lv3 或以上（解锁挡刀守护）。', rewardText: '金币 250G + 直接奖励稀有面具「隐者·霜原守灯贤者」', rewardGold: 250, rewardItems: [{ id: 'it_revive', qty: 1 }], rewardPersona: 'p_hermit', check: (s) => Object.values(s.socialLevels).some((lv) => lv >= 3) },
  { id: 'q_fuse_world', title: '委托 No.06：通往「世界」的极境', desc: '成功合成出终极面具「世界·万象星环真神」。', rewardText: '金币 500G + 完全复活药×2 + 荣誉称号「天鹅绒贵客」', rewardGold: 500, rewardItems: [{ id: 'it_revive', qty: 2 }], check: (s) => s.unlockedPersonas.includes('p_world') },
];
