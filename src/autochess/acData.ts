// 第 10 轮《因缘星盘 · 心象自走棋》静态数据与类型
// 术语与规格参考米哈游《崩坏：因缘精灵》（Honkai: Nexus Anima）公开考据：8×8 棋盘、元理/特性、因缘丝线、心象与同行精灵、因缘斗技场、残局解谜

export type ACUnitId =
  | 'liz1' | 'bird1' | 'slime'
  | 'sally' | 'mimic' | 'wolf1'
  | 'fern' | 'maple' | 'asuna' | 'will' | 'marcille' | 'roxy' | 'alice'
  | 'kirito' | 'megumin' | 'aoko' | 'zhouyuan' | 'aura'
  | 'elaina' | 'frieren' | 'yaoyao';

export type ACYuanli = '星旅' | '学院' | '锋刃' | '灵渊' | '第五魔法';
export type ACTexing = '秘术' | '剑士' | '游侠' | '圣佑' | '爆裂';

export type SkillKind =
  | 'bolt' | 'burstBolt' | 'aoeEnemy' | 'stormAround' | 'beam'
  | 'teamHealShield' | 'healLowest' | 'shieldSelfTaunt' | 'blinkStrike' | 'flurry';

export interface ACSkillDef {
  name: string;
  kind: SkillKind;
  power: number;          // 基础伤害或治疗基数（乘星级倍率与法强/攻击）
  scale: 'ap' | 'atk' | 'hp'; // 加成来源
  ratio: number;          // 加成系数（如 ap * ratio）
  count?: number;         // 弹幕数/连击段数/治疗目标数
  radius?: number;        // AoE 半径（棋盘像素）
  len?: number;           // 直线长度
  stun?: number;          // 眩晕秒数
  selfStun?: number;      // 自身虚脱秒数
  shield?: number;        // 护盾值
  executeBelow?: number;  // 对生命低于该比例目标追加伤害倍率
  color: string;
  desc: string;
}

export interface ACUnitDef {
  id: ACUnitId;
  name: string;
  title: string;
  cost: 1 | 2 | 3 | 4 | 5;
  yuanli: ACYuanli;
  texing: ACTexing;
  art: string;
  avatar: string;
  isMonster?: boolean;
  color: string;
  hp: number;
  atk: number;
  atkSpeed: number;       // 每秒攻击次数
  range: number;          // 射程格数
  armor: number;
  mr: number;
  manaMax: number;
  manaStart: number;
  assassin?: boolean;     // 开局跳后排
  passive?: string;       // 被动说明（如宝箱怪掉金币）
  skill: ACSkillDef;
  lore: string;
}

export const AC_UNITS: ACUnitDef[] = [
  {
    id: 'liz1', name: '焰尾幼蜥', title: '同行精灵 · 小火蜥', cost: 1, yuanli: '学院', texing: '游侠',
    art: 'art/mon_liz1.jpg', avatar: 'art/mon_liz1.jpg', isMonster: true, color: '#fb923c',
    hp: 520, atk: 42, atkSpeed: 0.85, range: 3, armor: 22, mr: 22, manaMax: 70, manaStart: 20,
    skill: { name: '火星吐息', kind: 'bolt', power: 95, scale: 'ap', ratio: 1.2, color: '#fb923c', desc: '朝目标吐出炽热火球，造成魔法伤害。' },
    lore: '星辉湿地最常见的小火蜥，尾巴尖总是亮着一簇温暖的小火苗。',
  },
  {
    id: 'bird1', name: '风铃幼雀', title: '同行精灵 · 风灵鸟', cost: 1, yuanli: '灵渊', texing: '游侠',
    art: 'art/mon_bird1.jpg', avatar: 'art/mon_bird1.jpg', isMonster: true, color: '#34d399',
    hp: 480, atk: 46, atkSpeed: 1.05, range: 3, armor: 18, mr: 26, manaMax: 65, manaStart: 25,
    skill: { name: '风铃连羽', kind: 'burstBolt', power: 65, scale: 'ap', ratio: 0.75, count: 3, color: '#34d399', desc: '连续射出 3 枚细小风刃攻击同一目标。' },
    lore: '鸣叫声像风铃一样的青色小鸟，最喜欢停在魔女的帽檐上打瞌睡。',
  },
  {
    id: 'slime', name: '星尘史莱姆', title: '同行精灵 · 星露软泥', cost: 1, yuanli: '学院', texing: '圣佑',
    art: 'art/mon_slime.jpg', avatar: 'art/mon_slime.jpg', isMonster: true, color: '#38bdf8',
    hp: 700, atk: 34, atkSpeed: 0.75, range: 1, armor: 30, mr: 34, manaMax: 80, manaStart: 30,
    skill: { name: '果冻护膜', kind: 'healLowest', power: 70, shield: 150, scale: 'ap', ratio: 0.8, count: 2, color: '#38bdf8', desc: '为生命最低的 2 名友方单位包裹星尘果冻护盾并少量治疗。' },
    lore: '半透明的星空蓝色史莱姆，捏起来 QQ 弹弹，是初级冒险者最好的护身符。',
  },
  {
    id: 'sally', name: '莎莉', title: '影步忍者', cost: 2, yuanli: '学院', texing: '游侠',
    art: 'art/ac_sally.png', avatar: 'art/face_sally.jpg', color: '#818cf8',
    hp: 650, atk: 72, atkSpeed: 1.15, range: 1, armor: 26, mr: 26, manaMax: 75, manaStart: 30, assassin: true,
    skill: { name: '影缝·背刺', kind: 'blinkStrike', power: 210, scale: 'atk', ratio: 2.4, color: '#818cf8', desc: '闪烁至生命最低的敌方后排背后发动致命背刺，造成高额物理伤害。' },
    lore: '梅普露最好的挚友，身手敏捷的忍者少女，专挑对手最脆弱的软肋下手。',
  },
  {
    id: 'mimic', name: '宝箱怪幼兽', title: '同行精灵 · 理财宝箱', cost: 2, yuanli: '学院', texing: '游侠',
    art: 'art/mon_mimic.jpg', avatar: 'art/mon_mimic.jpg', isMonster: true, color: '#eab308',
    hp: 720, atk: 64, atkSpeed: 0.9, range: 1, armor: 35, mr: 20, manaMax: 80, manaStart: 30,
    passive: '理财金库：只要宝箱怪幼兽在本场战斗结束时存活且我方获胜，回合结算额外 +2 金币！（卖棋子仍会返还卡池张数）',
    skill: { name: '大口吃咬', kind: 'flurry', power: 95, scale: 'atk', ratio: 1.0, count: 2, color: '#eab308', desc: '张开布满尖牙的宝箱大口连咬目标 2 次。' },
    lore: '据说芙莉莲见过的宝箱怪有九成是这小家伙的亲戚。会吃金币，但也会下金蛋！',
  },
  {
    id: 'wolf1', name: '影电幼狼', title: '同行精灵 · 雷霆狼崽', cost: 2, yuanli: '锋刃', texing: '剑士',
    art: 'art/mon_wolf1.jpg', avatar: 'art/mon_wolf1.jpg', isMonster: true, color: '#60a5fa',
    hp: 680, atk: 66, atkSpeed: 1.1, range: 1, armor: 28, mr: 30, manaMax: 75, manaStart: 25,
    skill: { name: '雷牙突袭', kind: 'flurry', power: 120, scale: 'atk', ratio: 1.2, count: 3, stun: 0.6, color: '#60a5fa', desc: '化作雷光连续扑咬目标 3 次并附带短暂麻痹。' },
    lore: '追逐雷霆奔跑的幼小狼灵，长大后将是令整片森林颤栗的雷麒麟。',
  },
  {
    id: 'fern', name: '菲伦', title: '精英大魔法使学徒', cost: 3, yuanli: '星旅', texing: '游侠',
    art: 'art/ac_fern.png', avatar: 'art/face_fern.jpg', color: '#a78bfa',
    hp: 680, atk: 62, atkSpeed: 0.95, range: 4, armor: 20, mr: 34, manaMax: 80, manaStart: 30,
    skill: { name: '超速 Zoltraak 连射', kind: 'burstBolt', power: 85, scale: 'ap', ratio: 0.8, count: 4, color: '#c084fc', desc: '以近乎瞬发的速度连射 4 发高速杀人魔法 Zoltraak，精准狙击敌方目标。' },
    lore: '芙莉莲的徒弟，对魔力波动的感知与出招速度连芙莉莲都称赞「比我更快」。',
  },
  {
    id: 'maple', name: '梅普露', title: '绝对防御圣盾', cost: 3, yuanli: '学院', texing: '圣佑',
    art: 'art/ac_maple.png', avatar: 'art/face_maple.jpg', color: '#94a3b8',
    hp: 1250, atk: 48, atkSpeed: 0.7, range: 1, armor: 85, mr: 70, manaMax: 90, manaStart: 50,
    skill: { name: '恶食堡垒·嘲讽', kind: 'shieldSelfTaunt', power: 120, shield: 360, scale: 'hp', ratio: 0.1, stun: 0.8, color: '#fbbf24', desc: '展开黑色巨盾嘲讽周围敌人攻击自己，获得基于最大生命的巨额护盾并减免伤害。' },
    lore: '因为太怕痛就全点防御力了！盾比人大的传奇怪物级肉盾，笑容却意外治愈。',
  },
  {
    id: 'asuna', name: '亚丝娜', title: '闪光的细剑士', cost: 3, yuanli: '锋刃', texing: '剑士',
    art: 'art/ac_asuna.png', avatar: 'art/face_asuna.jpg', color: '#fb7185',
    hp: 860, atk: 84, atkSpeed: 1.35, range: 1, armor: 36, mr: 30, manaMax: 75, manaStart: 30,
    skill: { name: '圣母圣咏·五连突刺', kind: 'flurry', power: 95, scale: 'atk', ratio: 0.95, count: 5, color: '#fb7185', desc: '施展快若闪电的细剑连续突刺 5 次，剑光如星雨洒落。' },
    lore: 'SAO 血盟骑士团副团长「闪光」，细剑剑技华丽而精准。',
  },
  {
    id: 'will', name: '威尔', title: '杖剑魔剑士', cost: 3, yuanli: '锋刃', texing: '剑士',
    art: 'art/ac_will.png', avatar: 'art/face_will.jpg', color: '#38bdf8',
    hp: 920, atk: 86, atkSpeed: 1.05, range: 1, armor: 42, mr: 36, manaMax: 80, manaStart: 30,
    skill: { name: '苍雷魔剑斩', kind: 'beam', power: 200, scale: 'atk', ratio: 2.1, len: 420, color: '#38bdf8', desc: '将魔力注入大剑挥出湛蓝的贯穿剑气，斩开前方直线上的敌人。' },
    lore: '在魔法至上的世界里以剑证道的少年，「杖与剑」的真正持有者。',
  },
  {
    id: 'marcille', name: '玛露希尔', title: '精灵治愈魔法师', cost: 3, yuanli: '灵渊', texing: '圣佑',
    art: 'art/ac_marcille.png', avatar: 'art/face_marcille.jpg', color: '#4ade80',
    hp: 740, atk: 54, atkSpeed: 0.85, range: 4, armor: 22, mr: 42, manaMax: 90, manaStart: 40,
    skill: { name: '古代精灵治愈术', kind: 'healLowest', power: 220, shield: 90, scale: 'ap', ratio: 1.5, count: 2, color: '#4ade80', desc: '吟唱古老的精灵治愈魔法，恢复生命最低的 2 名友方单位大量生命并附加护盾。' },
    lore: '来自精灵族高等学府的天才魔法师，虽然怕黑怕魔物料理，但治愈魔法天下第一！',
  },
  {
    id: 'roxy', name: '洛琪希', title: '水圣级魔导老师', cost: 3, yuanli: '灵渊', texing: '秘术',
    art: 'art/ac_roxy.png', avatar: 'art/face_roxy.jpg', color: '#38bdf8',
    hp: 760, atk: 58, atkSpeed: 0.85, range: 4, armor: 22, mr: 40, manaMax: 85, manaStart: 40,
    skill: { name: '豪雷积雨云·水弹雨', kind: 'aoeEnemy', power: 190, scale: 'ap', ratio: 1.6, radius: 175, color: '#38bdf8', desc: '在敌阵上空召唤 cumulonimbus 积雨云，降下密集水弹造成大范围魔法伤害。' },
    lore: '米格路德族的魔法导师，水圣级魔法造诣深厚，也是一位非常称职的人生老师。',
  },
  {
    id: 'alice', name: '久远寺有珠', title: '童话 PLOY 使', cost: 3, yuanli: '灵渊', texing: '秘术',
    art: 'art/ftg_alice_idle.png', avatar: 'art/face_alice.jpg', color: '#c084fc',
    hp: 730, atk: 60, atkSpeed: 0.82, range: 4, armor: 24, mr: 44, manaMax: 85, manaStart: 35,
    skill: { name: '月之油·黑狼奔袭', kind: 'aoeEnemy', power: 195, scale: 'ap', ratio: 1.7, radius: 165, stun: 0.5, color: '#c084fc', desc: '翻开黑色童话书召唤月之油黑狼扑向敌阵，撕咬并震慑周围敌人。' },
    lore: '居住在洋馆里的魔女，性格高傲冷淡，掌控着源自第一魔法使的神秘 PLOY 童话使魔。',
  },
  {
    id: 'kirito', name: '桐人', title: '黑衣剑士', cost: 4, yuanli: '锋刃', texing: '剑士',
    art: 'art/ht_kirito_idle.png', avatar: 'art/face_kirito.jpg', color: '#38bdf8',
    hp: 1180, atk: 118, atkSpeed: 1.15, range: 1, armor: 46, mr: 38, manaMax: 85, manaStart: 40,
    skill: { name: '星爆气流斩', kind: 'flurry', power: 135, scale: 'atk', ratio: 1.05, count: 8, color: '#38bdf8', desc: '施展超高速剑技「星爆气流斩」对目标及周围敌人连斩 8 刀！' },
    lore: 'SAO 中拥有唯一二刀流技能的「黑衣剑士」，只要有他在，绝境也会透出光。',
  },
  {
    id: 'megumin', name: '惠惠', title: '爆裂魔法使', cost: 4, yuanli: '学院', texing: '爆裂',
    art: 'art/ac_megumin.png', avatar: 'art/face_megumin.jpg', color: '#f43f5e',
    hp: 820, atk: 60, atkSpeed: 0.8, range: 4, armor: 20, mr: 36, manaMax: 110, manaStart: 50,
    skill: { name: 'Explosion · 爆裂魔法', kind: 'aoeEnemy', power: 420, scale: 'ap', ratio: 2.2, radius: 260, selfStun: 3.0, color: '#f43f5e', desc: '倾注全部魔力引爆毁天灭地的终极 Explosion！造成毁灭性范围伤害，但施法后惠惠会因魔力耗尽倒地虚脱数秒（蓝量清空）。' },
    lore: '红魔族第一的天才魔法师！「比起其他魔法，果然只有 Explosion 才是浪漫！」——每天一发，打完就收工！',
  },
  {
    id: 'aoko', name: '苍崎青子', title: '第五魔法使', cost: 4, yuanli: '第五魔法', texing: '剑士',
    art: 'art/ftg_aoko_idle.png', avatar: 'art/face_aoko.jpg', color: '#ef4444',
    hp: 1120, atk: 120, atkSpeed: 1.25, range: 1, armor: 45, mr: 45, manaMax: 80, manaStart: 40,
    skill: { name: 'Unlimited Blue · 轰月', kind: 'beam', power: 300, scale: 'atk', ratio: 2.6, len: 560, color: '#3b82f6', desc: '魔术刻印全开，向前方直线轰出毁灭性的苍蓝魔力冲击炮！' },
    lore: '现存的第五魔法使，三咲町的最高峰！性格火爆直接，魔术刻印全力运转时连月亮都能轰下来。',
  },
  {
    id: 'zhouyuan', name: '周元', title: '圣龙气运之主', cost: 4, yuanli: '灵渊', texing: '剑士',
    art: 'art/ac_zhouyuan.png', avatar: 'art/face_zhouyuan.jpg', color: '#fbbf24',
    hp: 1150, atk: 126, atkSpeed: 1.1, range: 1, armor: 50, mr: 44, manaMax: 90, manaStart: 40,
    skill: { name: '圣龙天元笔斩', kind: 'flurry', power: 155, scale: 'atk', ratio: 1.3, count: 5, color: '#fbbf24', desc: '执笔如执剑，引动体内圣龙气运挥出 5 道金龙源气斩击！' },
    lore: '天生圣龙气运被夺、却凭借不屈意志一步步夺回气运的少年主宰，天元笔所向披靡。',
  },
  {
    id: 'aura', name: '阿乌拉', title: '断头台·天秤支配者', cost: 4, yuanli: '灵渊', texing: '秘术',
    art: 'art/face_aura.jpg', avatar: 'art/face_aura.jpg', color: '#e879f9',
    hp: 920, atk: 68, atkSpeed: 0.88, range: 4, armor: 26, mr: 52, manaMax: 95, manaStart: 50,
    skill: { name: '服从吧 · 灵魂天平', kind: 'bolt', power: 320, scale: 'ap', ratio: 2.8, executeBelow: 0.35, color: '#e879f9', desc: '展开黄金乡灵魂天平魔法，对目标轰出强力魔弹；若目标生命低于 35% 则触发「斩首」追加 2.5 倍处决伤害！' },
    lore: '活了五百多年的大魔族「七崩贤」之一，魔法「服从天平」的能量源自其海量的魔力储备。',
  },
  {
    id: 'elaina', name: '伊蕾娜', title: '灰之魔女', cost: 5, yuanli: '星旅', texing: '秘术',
    art: 'art/ftg_elaina_idle.png', avatar: 'art/face_elaina.jpg', color: '#fbbf24',
    hp: 1080, atk: 88, atkSpeed: 1.0, range: 4, armor: 32, mr: 55, manaMax: 95, manaStart: 55,
    skill: { name: '星屑风刃大风暴', kind: 'stormAround', power: 105, scale: 'ap', ratio: 0.95, count: 6, radius: 230, color: '#34d399', desc: '挥动魔杖在敌方密集处卷起持续 6 波伤害的星屑风刃龙卷，并为全队回复 15 点法力！' },
    lore: '年纪轻轻便成为最高阶「魔女」的灰发美少女旅行者。「没错，就是那位既可爱又强大的伊蕾娜小姐哦！」',
  },
  {
    id: 'frieren', name: '芙莉莲', title: '葬送的芙莉莲', cost: 5, yuanli: '星旅', texing: '秘术',
    art: 'art/ftg_frieren_idle.png', avatar: 'art/face_frieren.jpg', color: '#5eead4',
    hp: 1120, atk: 86, atkSpeed: 1.0, range: 5, armor: 30, mr: 60, manaMax: 100, manaStart: 60,
    skill: { name: 'Zoltraak · 极星贯穿', kind: 'beam', power: 420, scale: 'ap', ratio: 3.2, len: 900, color: '#22d3ee', desc: '千年魔力凝于一瞬，释放超巨型青色 Zoltraak 贯穿光束洞穿整排敌人，同时为友军附加魔力护盾！' },
    lore: '曾经亲手葬送过无数魔族的传说精灵魔法使。她喜欢收集魔法，哪怕是再不起眼的日常小魔法。',
  },
  {
    id: 'yaoyao', name: '夭夭', title: '神女苍玄', cost: 5, yuanli: '灵渊', texing: '圣佑',
    art: 'art/ac_yaoyao.png', avatar: 'art/face_yaotao.jpg', color: '#67e8f9',
    hp: 1220, atk: 84, atkSpeed: 0.95, range: 4, armor: 36, mr: 60, manaMax: 110, manaStart: 60,
    skill: { name: '神女沧海普渡', kind: 'teamHealShield', power: 280, shield: 280, scale: 'ap', ratio: 1.8, color: '#67e8f9', desc: '引动沧海神力，治疗全体友方单位大量生命并赋予圣洁白玉护盾、解除眩晕并提升攻速！' },
    lore: '气质清冷出尘、深不可测的神女，对周元有着超越言语的守护与信赖。',
  },
];

export const AC_UNIT_MAP: Record<ACUnitId, ACUnitDef> = Object.fromEntries(AC_UNITS.map((u) => [u.id, u])) as Record<ACUnitId, ACUnitDef>;
export const AC_UNIT_IDS = AC_UNITS.map((u) => u.id);

export interface ACSynergyDef {
  id: string;
  name: string;
  kind: 'yuanli' | 'texing';
  color: string;
  thresholds: number[];
  descs: string[]; // 与 thresholds 对应的说明
}

export const AC_SYNERGIES: ACSynergyDef[] = [
  { id: '星旅', name: '星夜旅行团（元理）', kind: 'yuanli', color: '#fbbf24', thresholds: [2, 3], descs: ['全队每秒回蓝 +3，技能伤害 +20%', '全队每秒回蓝 +6，技能伤害 +45%，开局额外 +20 法力'] },
  { id: '学院', name: '地城与学园（元理）', kind: 'yuanli', color: '#38bdf8', thresholds: [2, 4], descs: ['开局全队获得 150 点魔法护盾', '开局全队获得 380 点护盾，且全队所受伤害降低 12%'] },
  { id: '锋刃', name: '锋刃誓约（元理）', kind: 'yuanli', color: '#fb7185', thresholds: [2, 4], descs: ['锋刃棋子攻速 +25%、暴击率 +15%', '锋刃棋子攻速 +40%、暴击率 +25%'] },
  { id: '灵渊', name: '灵渊古卷（元理）', kind: 'yuanli', color: '#4ade80', thresholds: [2, 4, 6], descs: ['全队最大生命 +18%', '全队最大生命 +35%，每秒回复 1.8% 最大生命', '全队最大生命 +60%，每秒回复 3% 最大生命且开局获得 200 护盾'] },
  { id: '第五魔法', name: '第五魔法（专属元理）', kind: 'yuanli', color: '#ef4444', thresholds: [1], descs: ['【苍崎青子专属】青子攻击力与法强 +35%，攻速 +25%（1 人即激活！）'] },
  { id: '秘术', name: '秘术师（特性）', kind: 'texing', color: '#a855f7', thresholds: [2, 4], descs: ['全队开局额外获得 25 点初始法力', '秘术师法强 +35%，且每次施放技能后返还 20 点法力'] },
  { id: '剑士', name: '剑士（特性）', kind: 'texing', color: '#f97316', thresholds: [2, 4], descs: ['剑士每次普攻额外附带 22 点物理伤害', '剑士攻击力 +15%，且每第 3 次普攻触发一次必定暴击'] },
  { id: '游侠', name: '游侠（特性）', kind: 'texing', color: '#34d399', thresholds: [2, 4], descs: ['游侠攻击速度 +35%', '游侠攻击速度 +65%，且每第 4 次普攻进行双发攻击'] },
  { id: '圣佑', name: '圣佑守护（特性）', kind: 'texing', color: '#67e8f9', thresholds: [2, 4], descs: ['圣佑棋子提供的护盾与治疗量 +30%', '全队每秒回复 2% 最大生命，圣佑效果额外 +55%'] },
  { id: '爆裂', name: '爆裂浪漫（专属特性）', kind: 'texing', color: '#f43f5e', thresholds: [1], descs: ['【惠惠专属】蓝量上限降低 20 点（更快丢出 Explosion），爆裂伤害 +45%，施法后虚脱时间缩短至 1.8 秒！'] },
];

export const SYN_MAP: Record<string, ACSynergyDef> = Object.fromEntries(AC_SYNERGIES.map((s) => [s.id, s]));

export interface ACFatePair {
  id: string;
  a: ACUnitId;
  b: ACUnitId;
  name: string;
  color: string;
  desc: string;
}

export const AC_FATE_PAIRS: ACFatePair[] = [
  { id: 'f_gray_azure', a: 'elaina', b: 'frieren', name: '灰与苍的千年旅途', color: '#f0b929', desc: '伊蕾娜与芙莉莲同时在场：两人技能伤害 +30%，且任意一方施法时为另一方回复 25 法力！' },
  { id: 'f_master_apprentice', a: 'frieren', b: 'fern', name: '千年师徒的魔弹默契', color: '#5eead4', desc: '芙莉莲与菲伦同时在场：菲伦攻速 +40%，芙莉莲技能伤害 +25%！' },
  { id: 'f_black_white', a: 'kirito', b: 'asuna', name: '黑衣剑士与白剑的誓约', color: '#fb7185', desc: '桐人与亚丝娜同时在场：两人攻击力 +25%，且各获得一次「致命伤替挡护盾」（抵挡一次致死伤害并回复 30% 生命！）' },
  { id: 'f_shield_ninja', a: 'maple', b: 'sally', name: '盾与影的双人冒险', color: '#c084fc', desc: '梅普露与莎莉同时在场：梅普露获得护盾时莎莉同步获得 40% 护盾，莎莉暴击率 +30%！' },
  { id: 'f_dragon_goddess', a: 'zhouyuan', b: 'yaoyao', name: '圣龙与神女的共鸣', color: '#67e8f9', desc: '周元与夭夭同时在场：夭夭治疗量 +40%，周元普攻伤害 +25% 且攻速 +20%！' },
  { id: 'f_holy_night', a: 'aoko', b: 'alice', name: '山坡洋馆的双魔女', color: '#f43f5e', desc: '青子与有珠同时在场：两人蓝量上限 -15（更快开大招），技能伤害 +20%！' },
  { id: 'f_boom_water', a: 'megumin', b: 'roxy', name: '爆裂与水圣的魔法交流', color: '#38bdf8', desc: '惠惠与洛琪希同时在场：惠惠开局额外获得 30 点法力，洛琪希水弹雨范围 +25%！' },
];

// 因缘丝线（装备）
export interface ACItemDef {
  id: string;
  name: string;
  color: string;
  icon: string;
  basic?: boolean;
  desc: string;
  bonus: { atk?: number; ap?: number; hp?: number; armor?: number; mr?: number; as?: number; manaStart?: number; crit?: number };
  special?: 'lifesteal' | 'spear' | 'giantslayer' | 'archangel' | 'thorns' | 'frostheart' | 'morello' | 'relic';
}

export const AC_ITEMS: ACItemDef[] = [
  { id: 'sword', name: '源力大剑丝', color: '#f87171', icon: '🗡️', basic: true, desc: '攻击力 +22', bonus: { atk: 22 } },
  { id: 'rod', name: '魔导水晶丝', color: '#a78bfa', icon: '🔮', basic: true, desc: '法术强度 +25', bonus: { ap: 25 } },
  { id: 'belt', name: '巨熊腰带丝', color: '#fb923c', icon: '🎗️', basic: true, desc: '最大生命 +260', bonus: { hp: 260 } },
  { id: 'plate', name: '守誓锁甲丝', color: '#94a3b8', icon: '🛡️', basic: true, desc: '护甲 +28、魔抗 +28', bonus: { armor: 28, mr: 28 } },
  { id: 'bow', name: '疾风弓弦丝', color: '#34d399', icon: '🏹', basic: true, desc: '攻击速度 +30%', bonus: { as: 0.3 } },
  { id: 'tear', name: '星泪蓝晶丝', color: '#38bdf8', icon: '💧', basic: true, desc: '开局初始法力 +40', bonus: { manaStart: 40 } },
  // 8 种二合一成品丝线
  { id: 'infinity', name: '无尽星刃', color: '#fbbf24', icon: '⚔️', desc: '【大剑+大剑】攻击力 +45，暴击率 +25%，暴击伤害 +50%', bonus: { atk: 45, crit: 0.25 } },
  { id: 'gunblade', name: '海克斯科技丝刃', color: '#2dd4bf', icon: '💠', desc: '【大剑+魔导丝】攻击 +25、法强 +25，全能吸血 22%（造成伤害按比例回血）', bonus: { atk: 25, ap: 25 }, special: 'lifesteal' },
  { id: 'archangel', name: '大天使祈愿丝', color: '#c084fc', icon: '🪄', desc: '【魔导丝+蓝晶丝】法强 +45，初始法力 +20，每次施法后额外叠加 15 法强', bonus: { ap: 45, manaStart: 20 }, special: 'archangel' },
  { id: 'spear', name: '朔极青龙刀', color: '#38bdf8', icon: '🌊', desc: '【攻速弓+蓝晶丝】攻速 +20%，每次普攻额外回复 8 点法力，急速开大！', bonus: { as: 0.2 }, special: 'spear' },
  { id: 'giantslayer', name: '巨人猎手之弓', color: '#fb7185', icon: '💘', desc: '【大剑+攻速弓】攻击 +30、攻速 +15%，对最大生命高于自己的敌人伤害 +35%！', bonus: { atk: 30, as: 0.15 }, special: 'giantslayer' },
  { id: 'warmog', name: '狂徒不灭重铠', color: '#4ade80', icon: '💚', desc: '【腰带+锁甲丝】生命 +480、双抗 +20，每秒回复 4% 最大生命', bonus: { hp: 480, armor: 20, mr: 20 }, special: 'relic' },
  { id: 'thornmail', name: '荆棘反震甲', color: '#94a3b8', icon: '🦔', desc: '【锁甲+攻速弓】护甲 +45、攻速 +20%，将受到的伤害 35% 反弹给攻击者', bonus: { armor: 45, as: 0.2 }, special: 'thorns' },
  { id: 'frostheart', name: '极寒冰心法典', color: '#7dd3fc', icon: '❄️', desc: '【腰带+蓝晶丝】生命 +250、初始蓝 +25、法强 +20，周围敌人攻速降低 25%', bonus: { hp: 250, manaStart: 25, ap: 20 }, special: 'frostheart' },
];

export const ITEM_MAP: Record<string, ACItemDef> = Object.fromEntries(AC_ITEMS.map((i) => [i.id, i]));

export function recipeKey(a: string, b: string): string { return [a, b].sort().join('+'); }

export const ITEM_RECIPES: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  const put = (x: string, y: string, z: string) => { out[recipeKey(x, y)] = z; };
  put('sword', 'sword', 'infinity');
  put('sword', 'rod', 'gunblade');
  put('rod', 'tear', 'archangel');
  put('bow', 'tear', 'spear');
  put('sword', 'bow', 'giantslayer');
  put('belt', 'plate', 'warmog');
  put('plate', 'bow', 'thornmail');
  put('belt', 'tear', 'frostheart');
  return out;
})();

// 商店概率（按等级 4..9）
export const SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
  4: [0.55, 0.30, 0.13, 0.02, 0.0],
  5: [0.42, 0.33, 0.20, 0.045, 0.005],
  6: [0.32, 0.34, 0.25, 0.08, 0.01],
  7: [0.24, 0.30, 0.30, 0.13, 0.03],
  8: [0.16, 0.25, 0.32, 0.22, 0.05],
  9: [0.10, 0.20, 0.28, 0.30, 0.12],
};

export const POOL_SIZE: Record<number, number> = { 1: 26, 2: 20, 3: 16, 4: 11, 5: 7 };
export const XP_NEED: Record<number, number> = { 4: 12, 5: 18, 6: 24, 7: 32, 8: 40 };

export const COST_COLORS: Record<number, string> = { 1: '#94a3b8', 2: '#38bdf8', 3: '#c084fc', 4: '#f59e0b', 5: '#f43f5e' };

// PVE 位面旅途 10 关与斗技场模拟流派
export interface ACEnemyUnitSpec {
  unitId: ACUnitId;
  star: 1 | 2 | 3;
  col: number;
  row: number; // 0..3 敌方半场行
  items?: string[];
}

export interface ACStageDef {
  round: number;
  title: string;
  subtitle: string;
  opponentName: string;
  difficultyLabel: string;
  enemies: ACEnemyUnitSpec[];
  rewardItems: number;
  intro: string;
}

export const CAMPAIGN_STAGES: ACStageDef[] = [
  {
    round: 1, title: '第一幕 · 苏醒的位面星盘', subtitle: '初遇同行精灵，试试最简单的布阵与上阵', opponentName: '迷途魔物小队', difficultyLabel: '入门教学',
    intro: '你是一名从幽禁星门中逃生的位面旅行者。星盘在你掌心亮起，第一只因缘精灵回应了你的呼唤——先买下几只精灵放上棋盘，点击「开始战斗」吧！',
    rewardItems: 1,
    enemies: [
      { unitId: 'liz1', star: 1, col: 3, row: 1 },
      { unitId: 'slime', star: 1, col: 4, row: 1 },
      { unitId: 'bird1', star: 1, col: 5, row: 1 },
    ],
  },
  {
    round: 2, title: '第二幕 · 魔物先锋的冲锋', subtitle: '升星第一只 2 星精灵，前排顶盾后排输出', opponentName: '暗影狼群斥候', difficultyLabel: '简单',
    intro: '三只为群，一只同名的二星精灵比三只各自为战的一星强得多！试着购买重复的低费精灵触发【三合一升星】，并让坦克站在前排。',
    rewardItems: 1,
    enemies: [
      { unitId: 'wolf1', star: 1, col: 2, row: 1 },
      { unitId: 'wolf1', star: 1, col: 5, row: 1 },
      { unitId: 'liz1', star: 1, col: 4, row: 0 },
      { unitId: 'bird1', star: 1, col: 3, row: 0 },
    ],
  },
  {
    round: 3, title: '第三幕 · 地城魔物的陷阱', subtitle: '小心宝箱怪和游侠双发', opponentName: '地城寻宝团', difficultyLabel: '普通',
    intro: '「地城与学园」元理能提供开场护盾。买齐梅普露、莎莉和宝箱怪幼兽凑出 2 学院，或者把游侠阵容摆好阵型突破它们！',
    rewardItems: 2,
    enemies: [
      { unitId: 'mimic', star: 2, col: 3, row: 1 },
      { unitId: 'slime', star: 1, col: 4, row: 1 },
      { unitId: 'sally', star: 1, col: 2, row: 0 },
      { unitId: 'liz1', star: 1, col: 5, row: 0 },
    ],
  },
  {
    round: 4, title: '第四幕 · 学院魔导的轰击', subtitle: '小心惠惠的爆裂魔法，分散站位！', opponentName: '红莲爆裂研究会', difficultyLabel: '普通',
    intro: '对面的惠惠蓝条一满就会扔出巨大的 Explosion！把所有棋子挤在一起会全部吃满伤害——记得在棋盘上分散站位，或用刺客跳后排！',
    rewardItems: 1,
    enemies: [
      { unitId: 'maple', star: 1, col: 3, row: 1, items: ['plate'] },
      { unitId: 'slime', star: 1, col: 5, row: 1 },
      { unitId: 'megumin', star: 1, col: 3, row: 0, items: ['tear'] },
      { unitId: 'roxy', star: 1, col: 5, row: 0 },
    ],
  },
  {
    round: 5, title: '第五幕 · 黑衣剑士的快刀', subtitle: '3 锋刃高攻速菜刀队，用控制与护盾拆解', opponentName: '剑士公会小队', difficultyLabel: '困难',
    intro: '桐人、亚丝娜、威尔组成的锋刃剑士队攻速极快！用梅普露嘲讽盾墙顶住正面，或用玛露希尔持续治疗慢慢消耗。',
    rewardItems: 2,
    enemies: [
      { unitId: 'kirito', star: 1, col: 4, row: 1 },
      { unitId: 'asuna', star: 2, col: 3, row: 1 },
      { unitId: 'will', star: 1, col: 5, row: 1 },
      { unitId: 'marcille', star: 1, col: 4, row: 0 },
    ],
  },
  {
    round: 6, title: '第六幕 · 灵渊古卷的复苏', subtitle: '敌方持续回血，需要爆发或刺客', opponentName: '灵渊圣佑堂', difficultyLabel: '困难',
    intro: '洛琪希、玛露希尔与史莱姆搭起的治疗护盾阵地非常难缠。集中火力秒掉后排治疗，或用高额爆发撕开护盾缺口！',
    rewardItems: 2,
    enemies: [
      { unitId: 'maple', star: 1, col: 4, row: 2, items: ['belt'] },
      { unitId: 'slime', star: 1, col: 3, row: 2 },
      { unitId: 'marcille', star: 2, col: 4, row: 0 },
      { unitId: 'roxy', star: 1, col: 3, row: 0 },
      { unitId: 'bird1', star: 1, col: 5, row: 1 },
    ],
  },
  {
    round: 7, title: '第七幕 · 斗技场的游侠乱舞', subtitle: '游侠双发齐射，刺客与射手交织', opponentName: '游侠星级战队', difficultyLabel: '精英',
    intro: '「因缘斗技场」的见习大师带着游侠混编队登场！注意菲伦的超远射程和莎莉的跳后排背刺，脆皮主 C 不要放在角落孤立无援。',
    rewardItems: 2,
    enemies: [
      { unitId: 'wolf1', star: 2, col: 4, row: 1 },
      { unitId: 'sally', star: 2, col: 1, row: 0 },
      { unitId: 'fern', star: 2, col: 5, row: 0 },
      { unitId: 'bird1', star: 1, col: 6, row: 0 },
      { unitId: 'maple', star: 2, col: 3, row: 2 },
    ],
  },
  {
    round: 8, title: '第八幕 · 星辰秘术的齐鸣', subtitle: '高阶秘术师羁绊成型，抢在他施法前切后排', opponentName: '星穹秘术议会', difficultyLabel: '精英',
    intro: '青子、有珠与阿乌拉组成了高爆发秘术阵，还有「山坡洋馆的双魔女」因缘丝线相连！用刺客跳后排，或用更猛烈的法术对轰！',
    rewardItems: 2,
    enemies: [
      { unitId: 'maple', star: 2, col: 3, row: 1, items: ['plate'] },
      { unitId: 'marcille', star: 1, col: 4, row: 0 },
      { unitId: 'alice', star: 2, col: 3, row: 0 },
      { unitId: 'aoko', star: 1, col: 5, row: 1 },
      { unitId: 'aura', star: 1, col: 5, row: 0 },
    ],
  },
  {
    round: 9, title: '第九幕 · 神女与圣龙的守护', subtitle: '三星五费有望！D 牌与利息的最后冲刺', opponentName: '苍玄神女近卫军', difficultyLabel: '大师',
    intro: '周元与夭夭的「圣龙与神女的共鸣」让敌方越战越勇！这是你升到 8/9 级、刷新商店追三星 4 费或 2 星 5 费王牌的最佳时机！',
    rewardItems: 3,
    enemies: [
      { unitId: 'maple', star: 2, col: 3, row: 1, items: ['belt'] },
      { unitId: 'zhouyuan', star: 2, col: 4, row: 1 },
      { unitId: 'marcille', star: 1, col: 3, row: 0 },
      { unitId: 'yaoyao', star: 1, col: 4, row: 0, items: ['rod'] },
      { unitId: 'kirito', star: 2, col: 5, row: 1 },
      { unitId: 'will', star: 1, col: 2, row: 1 },
    ],
  },
  {
    round: 10, title: '终幕 · 神权代行者降临', subtitle: '巅峰对决：击败星环议会，登顶因缘斗技场！', opponentName: '星环神权代行者 · 芙莉莲镜像', difficultyLabel: '最终首领',
    intro: '位面星盘的尽头，是旧神意志凝成的镜像议会。灰之魔女、葬送的芙莉莲与黑衣剑士并肩而立——只有你亲手编织的因缘羁绊，能够劈开这片星空！',
    rewardItems: 3,
    enemies: [
      { unitId: 'maple', star: 2, col: 3, row: 2, items: ['belt'] },
      { unitId: 'kirito', star: 2, col: 4, row: 1, items: ['sword'] },
      { unitId: 'asuna', star: 1, col: 2, row: 1 },
      { unitId: 'elaina', star: 2, col: 3, row: 0, items: ['rod'] },
      { unitId: 'frieren', star: 2, col: 4, row: 0, items: ['tear'] },
      { unitId: 'marcille', star: 2, col: 5, row: 0 },
    ],
  },
];

// 因缘斗技场流派模板（用于生成模拟排位对手）
export interface ACLadderComp { name: string; style: string; units: ACUnitId[]; carry: ACUnitId; }

export const LADDER_COMPS: ACLadderComp[] = [
  { name: '六秘术星爆法核', style: '星旅秘术爆发流', units: ['elaina', 'frieren', 'roxy', 'alice', 'aura', 'maple', 'slime', 'marcille'], carry: 'frieren' },
  { name: '四剑士狂风快刀', style: '锋刃剑士平砍流', units: ['kirito', 'asuna', 'will', 'zhouyuan', 'wolf1', 'maple', 'yaoyao'], carry: 'kirito' },
  { name: '四游侠弹幕洗地', style: '游侠攻速双发流', units: ['fern', 'sally', 'mimic', 'bird1', 'liz1', 'maple', 'marcille'], carry: 'fern' },
  { name: '灵渊圣佑不死鸟', style: '护盾回复消耗流', units: ['yaoyao', 'marcille', 'maple', 'slime', 'zhouyuan', 'roxy', 'alice'], carry: 'yaoyao' },
  { name: '惠惠一炮清屏流', style: '学院护盾保核流', units: ['megumin', 'maple', 'sally', 'mimic', 'liz1', 'slime', 'marcille'], carry: 'megumin' },
  { name: '双星五费满编队', style: '后期九五至尊流', units: ['elaina', 'frieren', 'yaoyao', 'kirito', 'maple', 'aoko', 'asuna', 'fern'], carry: 'elaina' },
];

// 残局解谜 3 关（固定初始状态，无商店/经济，自由布阵与穿装备后开战）
export interface ACPuzzleDef {
  id: string;
  name: string;
  subtitle: string;
  story: string;
  goal: string;
  hint: string;
  levelCap: number;
  gold: number;
  seed: number;
  board: { unitId: ACUnitId; star: 1 | 2 | 3; col: number; row: number; items?: string[] }[];
  bench: { unitId: ACUnitId; star: 1 | 2 | 3; items?: string[] }[];
  shop: ACUnitId[];       // 若非空则允许在残局商店购买（限购一次）
  bag: string[];
  enemies: ACEnemyUnitSpec[];
}

export const AC_PUZZLES: ACPuzzleDef[] = [
  {
    id: 'pz_merge', name: '残局壹 · 二星闪耀与神装',
    subtitle: '课题：商店购入三合一升星 + 因缘丝线穿戴合成',
    story: '星盘导师伊蕾娜给你出了一道入学题：「棋盘上梅普露已经竖起 2 星黑盾，但旁边的莎莉还只是 1 星小透明。对面四名魔物人多势众——不过商店里正好有莎莉哦！把三只 1 星莎莉合为一只 2 星，再把背包里的两件丝线穿到她身上，『盾与影』的因缘就会回应你！」',
    goal: '用 6 金币在商店买到第 3 只莎莉完成自动三合一升星，把丝线装备到【莎莉】身上（两件基础丝线放同一棋子会自动编织为神器），赢下本局自动战斗。',
    hint: '第①步：点击商店中的【莎莉】购买 → 场上与备战席的 1 星莎莉自动合成为 2 星！第②步：点击棋盘上的【2 星莎莉】选中她，把背包里的【源力大剑丝】和【疾风弓弦丝】依次给她穿上（会合成【巨人猎手之弓】！注意别给梅普露哦）→ 点击「开始战斗」！',
    levelCap: 5, gold: 6, seed: 1000,
    board: [
      { unitId: 'sally', star: 1, col: 2, row: 6 },
      { unitId: 'maple', star: 2, col: 4, row: 5 },
    ],
    bench: [{ unitId: 'sally', star: 1 }],
    shop: ['sally', 'liz1', 'slime', 'bird1', 'mimic'],
    bag: ['sword', 'bow'],
    enemies: [
      { unitId: 'mimic', star: 2, col: 3, row: 1 },
      { unitId: 'slime', star: 2, col: 5, row: 1 },
      { unitId: 'roxy', star: 1, col: 3, row: 0 },
      { unitId: 'liz1', star: 1, col: 5, row: 0 },
    ],
  },
  {
    id: 'pz_mana', name: '残局贰 · 抢在爆裂之前',
    subtitle: '课题：初始法力丝线的价值与先手法则',
    story: '对面是惠惠领衔的红莲爆裂队——惠惠此刻蓝条已经蓄到九成，下一秒就要扔出 Explosion！你的伊蕾娜与芙莉莲魔力深不可测，只是开场蓝量还差最后临门一脚，前排的焰尾幼蜥根本撑不了几秒。星泪蓝晶丝里储存着纯粹的初始魔力……让谁先出手，才能赢下这场生死竞速？',
    goal: '不依赖 D 牌与额外购买，把背包里的 2 颗【星泪蓝晶丝】（每颗 +40 初始法力）分别穿给【伊蕾娜】和【芙莉莲】，让她们开场立刻释放大招扭转战局！',
    hint: '点击棋盘上的【伊蕾娜】选中她 → 点击右侧背包里的【星泪蓝晶丝】穿上；再点击【芙莉莲】→ 穿上第二颗【星泪蓝晶丝】！两人开场蓝量直接满溢（95/95 与 100/100），在惠惠咏唱完成前同时轰出星屑风暴与极星 Zoltraak，顺手用芙莉莲的魔力护盾保护全队！原地不动直接开战即可，也可以把她俩拉到后排两侧角落防溅射。',
    levelCap: 4, gold: 0, seed: 1000,
    board: [
      { unitId: 'liz1', star: 1, col: 3, row: 5 },
      { unitId: 'elaina', star: 1, col: 3, row: 7 },
      { unitId: 'frieren', star: 1, col: 4, row: 7 },
    ],
    bench: [],
    shop: [],
    bag: ['tear', 'tear'],
    enemies: [
      { unitId: 'maple', star: 2, col: 3, row: 1 },
      { unitId: 'wolf1', star: 1, col: 5, row: 1 },
      { unitId: 'megumin', star: 2, col: 3, row: 0 },
      { unitId: 'roxy', star: 1, col: 2, row: 0 },
      { unitId: 'fern', star: 2, col: 5, row: 0 },
    ],
  },
  {
    id: 'pz_synergy', name: '残局叁 · 锋刃破晓',
    subtitle: '课题：4 人口上限下的元理与特性取舍',
    story: '面对叠满四层圣盾的「地城龟壳阵」，普通攻击挠痒痒根本打不动！你只有 4 点上阵人口（等级上限 Lv.4），备战席上却坐着 6 位风格迥异的英雄。谁能组成穿透护盾的最强矛尖？',
    goal: '在最多上阵 4 名棋子的限制下，从备战席挑选合适的阵容替换上场，激活高爆发/高攻速羁绊破开敌方圣盾，赢下战斗！',
    hint: '注意！盲目点【自动上阵】会把梅普露放上去、漏掉桐人，导致锋刃不够 4 只！请手动点击备战席上的【桐人】【亚丝娜】【威尔】【影电幼狼】，再依次点击棋盘下半区的空格上阵（若棋盘满 4 人先点场上棋子再点「下阵」腾位）——4 只锋刃同时在场激活【4 锋刃】攻速暴击大羁绊与【2 剑士】！背包里的大剑丝和弓弦丝也可以穿给桐人合成神器，更快破盾！',
    levelCap: 4, gold: 0, seed: 1000,
    board: [],
    bench: [
      { unitId: 'kirito', star: 1 }, { unitId: 'asuna', star: 2 }, { unitId: 'will', star: 2 }, { unitId: 'wolf1', star: 2 },
      { unitId: 'maple', star: 2 }, { unitId: 'elaina', star: 1 }, { unitId: 'frieren', star: 1 },
    ],
    shop: [],
    bag: ['sword', 'bow'],
    enemies: [
      { unitId: 'maple', star: 2, col: 3, row: 1, items: ['belt', 'plate'] },
      { unitId: 'slime', star: 2, col: 5, row: 1 },
      { unitId: 'mimic', star: 2, col: 2, row: 1 },
      { unitId: 'marcille', star: 2, col: 3, row: 0, items: ['rod'] },
      { unitId: 'yaoyao', star: 1, col: 4, row: 0, items: ['rod'] },
      { unitId: 'roxy', star: 1, col: 5, row: 0 },
    ],
  },
];

export interface ACMetaSave {
  bestCampaignRound: number;
  campaignCleared: boolean;
  ladderScore: number;      // 当前斗技场排位分（持久化，玩家可反复挑战加分）
  ladderBestScore: number;
  puzzlesCleared: string[];
  runsPlayed: number;
  runsWon: number;
  bestStreak: number;
  savedDeckCode: string;
}

export const AC_SAVE_KEY = 'grimoire_autochess_save_v1';

export function defaultACSave(): ACMetaSave {
  return { bestCampaignRound: 0, campaignCleared: false, ladderScore: 1000, ladderBestScore: 1000, puzzlesCleared: [], runsPlayed: 0, runsWon: 0, bestStreak: 0, savedDeckCode: '' };
}

export function loadACSave(): ACMetaSave {
  try {
    const raw = localStorage.getItem(AC_SAVE_KEY);
    if (!raw) return defaultACSave();
    return { ...defaultACSave(), ...(JSON.parse(raw) as Partial<ACMetaSave>) };
  } catch { return defaultACSave(); }
}

export function writeACSave(s: ACMetaSave): void {
  try { localStorage.setItem(AC_SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function acTierBadge(score: number): { name: string; color: string; icon: string } {
  if (score >= 2000) return { name: '神格因缘宗师', color: '#f43f5e', icon: '👑' };
  if (score >= 1750) return { name: '璀璨钻石', color: '#38bdf8', icon: '💎' };
  if (score >= 1500) return { name: '神秘铂金', color: '#5eead4', icon: '🔷' };
  if (score >= 1300) return { name: '辉耀黄金', color: '#fbbf24', icon: '🥇' };
  if (score >= 1150) return { name: '白银旅法师', color: '#cbd5e1', icon: '🥈' };
  return { name: '青铜见习师', color: '#fb923c', icon: '🥉' };
}

export interface ACStoryLine { speaker: string; customName?: string; text: string; }

export const AC_INTRO_SCRIPT: ACStoryLine[] = [
  { speaker: 'narrator', text: '位面裂隙悄然张开，星穹深处漂浮着一座由金色丝线编织的巨大星盘。无数来自不同世界的「心象」与「同行精灵」被封存在星盘格子里，等待着与旅人缔结「因缘」。' },
  { speaker: 'elaina', customName: '伊蕾娜（星盘引路人）', text: '欢迎来到「因缘星盘」，旅行者。规则很简单：在 8×8 棋盘上部署你的心象与精灵，凑齐【元理】与【特性】羁绊，剩下的战斗交给她们自己发挥。' },
  { speaker: 'frieren', customName: '芙莉莲（星盘管理员）', text: '每回合结束会发金币。攒到 10 的倍数可以吃利息，但要是一直不强化阵容，也可能被对手打得很痛。花 2 金币刷新商店叫「D 牌」，这是门学问。' },
  { speaker: 'kirito', customName: '桐人（宿敌选手）', text: '同名棋子攒够 3 只就会自动升星变强！还有特定的角色组合会连起【因缘丝线】——比如我和亚丝娜，或者你和芙莉莲小姐。试试看吧！' },
  { speaker: 'maple', customName: '梅普露（隔壁牌桌选手）', text: '听说明天还要开【残局解谜】和 CRPG 式检定？不管啦，我要用梅普露和莎莉凑一套超级硬的盾盾阵容，全点防御力！' },
];

// CRPG 检定事件库（每轮准备阶段房车整备可触发 1 次，每局共 3 次机会）
export interface ACCheckEvent {
  id: string;
  title: string;
  story: string;
  options: { label: string; attr: '力量' | '魔力' | '幸运'; bonus: number; dc: number; successDesc: string; buffId: string }[];
}
export const AC_CHECK_EVENTS: ACCheckEvent[] = [
  {
    id: 'chk_bridge', title: '房车整备 · 断裂的星桥',
    story: '探索途中，你们的小房车被一道流淌着星尘的断桥拦住。桥对岸有一颗闪闪发光的宝箱在向你招手。要怎样过去？（CRPG 分支检定：掷 20 面骰 + 属性加值，达到难度 DC 即成功）',
    options: [
      { label: '用圣剑搭桥硬跳过去', attr: '力量', bonus: 4, dc: 11, successDesc: '力量检定成功！宝箱里是【源力大剑丝】与【巨人猎手之弓】的祝福！', buffId: 'chk_atk' },
      { label: '咏唱漂浮术让房车飞过去', attr: '魔力', bonus: 5, dc: 12, successDesc: '魔力检定成功！魔力星尘灌注全队——获得法强赐福与初始蓝水晶！', buffId: 'chk_ap' },
      { label: '顺着风吹来的绳梯碰运气', attr: '幸运', bonus: 2, dc: 10, successDesc: '幸运女神眷顾！宝箱怪认出了你的善良，送你金币与随机丝线！', buffId: 'chk_luck' },
    ],
  },
  {
    id: 'chk_fairy', title: '房车整备 · 迷路的星尘小妖',
    story: '一只发光的星尘小妖挡住了去路，它好像和同伴走散了，正抽抽噎噎地哭。你愿意帮助它吗？',
    options: [
      { label: '分给它一块魔力晶石（温柔沟通）', attr: '魔力', bonus: 4, dc: 12, successDesc: '小妖破涕为笑，献上了星尘祝福！全队魔力上限与回复大幅提升！', buffId: 'chk_mana' },
      { label: '帮它画出回家的星座地图', attr: '幸运', bonus: 3, dc: 11, successDesc: '星图点亮！小妖化作守护星环绕车队，全队生命上限与护盾增强！', buffId: 'chk_hp' },
      { label: '带上它一起走一段顺路', attr: '幸运', bonus: 2, dc: 9, successDesc: '一路顺风！小妖赠予你意外的幸运金币与稀有丝线！', buffId: 'chk_gold' },
    ],
  },
];
