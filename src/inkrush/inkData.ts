// 墨火无间 · 武林极道试炼 —— 数据与文案表
// 灵感考据：《影之刃零》（2026.10.29 发售，杀气系统、功夫朋克、舞狮、66 天设定）×《雾山五行》水墨 ×《只狼》弹反架势

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  weapon: string;
  color: string;
  portrait: string;
  accentInk: string;
  desc: string;
  lore: string;
  baseHp: number;
  atkMul: number;
  speed: number; // px/s
  parryBonusMs: number;
  ultName: string;
  ultDmgMul: number;
  passiveText: string;
}

export const HEROES: HeroDef[] = [
  {
    id: 'mobai',
    name: '墨白',
    title: '孤蓑横刀 · 均衡剑客',
    weapon: '唐横刀「断水」',
    color: '#c83e36',
    portrait: 'art/ir_hero_mobai.png',
    accentInk: '#c83e36',
    desc: '黑衣斗笠，一刀破万法。攻守均衡，四段刀光衔接凌厉，适合所有人上手的侠义之选。',
    lore: '画卷第一页走出的无名刀客。据说他的斗笠下压着半句诗，只等出剑那一刻才肯念完。',
    baseHp: 115,
    atkMul: 1.05,
    speed: 430,
    parryBonusMs: 0,
    ultName: '断水 · 一线千山',
    ultDmgMul: 1.1,
    passiveText: '刀身沉稳：重击削架势额外 +6。',
  },
  {
    id: 'feiren',
    name: '绯刃',
    title: '朱莲双刀 · 疾风连斩',
    weapon: '雌雄双刀「朱莲」',
    color: '#e11d48',
    portrait: 'art/ir_hero_feiren.png',
    accentInk: '#e11d48',
    desc: '红衣女侠，双刀如火。攻速与身法冠绝五境，瞬步如风，以连绵不断的压制让 Boss 难以喘息。',
    lore: '她曾在枫桥一夜连挑十三寨，刀穗上的红绸至今没褪色。她说剑不够快，是因为心还不够狠——但笑起来却意外温柔。',
    baseHp: 100,
    atkMul: 1.0,
    speed: 500,
    parryBonusMs: 0,
    ultName: '朱莲 · 八荒流火斩',
    ultDmgMul: 1.22,
    passiveText: '双刀疾风：轻击出手速度 +18%，移动速度更快。',
  },
  {
    id: 'guzhu',
    name: '孤竹先生',
    title: '青竹道剑 · 弹反宗师',
    weapon: '松纹古剑「听竹」',
    color: '#3f7a68',
    portrait: 'art/ir_hero_swordmonk.png',
    accentInk: '#3f7a68',
    desc: '白须道袍的老剑仙。弹反窗口最长，守中带攻，最擅长后发制人、一剑震碎对手架势。',
    lore: '在竹林顶端住了六十年，听竹子拔节的声音悟出剑理。在他看来，世上最快的刀，也刀不过一阵穿林风。',
    baseHp: 110,
    atkMul: 0.98,
    speed: 415,
    parryBonusMs: 60, // +60ms 弹反窗口
    ultName: '听竹 · 万剑归宗',
    ultDmgMul: 1.0,
    passiveText: '宗师听劲：弹反判定窗口 +60ms，弹反削架势额外 +8。',
  },
];

export type MoveKind = 'slash' | 'thrust' | 'spin' | 'proj' | 'aoeRain' | 'leapSlam' | 'roar';
export interface BossMoveDef {
  id: string;
  name: string;
  kind: MoveKind;
  windupMs: number; // 前摇（毫秒）
  activeMs: number; // 攻击判定持续（毫秒）
  recoverMs: number; // 后摇（毫秒）
  dmg: number;
  reach: number; // 近战判定半径（距 Boss 距离 + 玩家半径）
  postureDmg?: number; // 玩家若硬抗受到架势压制（不影响破防，仅展示）
  red: boolean; // true = 红光「危」不可弹反（瞬步无敌或轻功跳跃可躲）
  lunge?: number; // 出招前冲距离 px
  projCount?: number;
  projSpeed?: number; // px/s
  minRange?: number; // AI 倾向使用距离区间
  maxRange?: number;
  weight: number;
  phase2Only?: boolean;
}

export interface BossDef {
  id: string;
  index: number;
  name: string;
  title: string;
  epithet: string;
  color: string;
  portrait: string;
  bg: string;
  hp: number;
  width: number; // 立绘绘制高度 px
  scale: number; // 碰撞体大小参考（px 半径）
  quoteIntro: string;
  quotePhase2: string;
  quoteDefeat: string;
  lore: string;
  counterTip: string;
  styleSpeed: number; // 基础移动速度
  moves: BossMoveDef[];
}

export const BOSSES: BossDef[] = [
  {
    id: 'forge',
    index: 0,
    name: '赤炼',
    title: '熔炉刀魔 · 赤炼',
    epithet: '焚铁山庄之主',
    color: '#e0522d',
    portrait: 'art/ir_boss_forge.png',
    bg: 'art/ir_bg_forge.jpg',
    hp: 5200,
    width: 285,
    scale: 68,
    quoteIntro: '炉火烧了七百年，还从没烧断过一根硬骨头——让我看看你的刀有多硬！',
    quotePhase2: '炉心炸裂吧！我要把你连同这块画纸一起熔成铁水！',
    quoteDefeat: '好……好一刀……这把老骨头……裂得痛快……',
    lore: '以熔炉残铁与战火怨气凝成的刀魔，双持半扇门板宽的烧红重刀。他的刀势极沉，起手慢却开山裂石；但每一刀之后都有极大的破绽。',
    counterTip: '赤炼普通三连劈节奏是「慢—快—重」，看到刀举过肩亮白锋时按【L/右键】弹反；地面红圈火雨跳出即可；红光「危」崩山劈用瞬步穿过他的身体！',
    styleSpeed: 175,
    moves: [
      { id: 'f_cleave', name: '熔岩横斩', kind: 'slash', windupMs: 620, activeMs: 160, recoverMs: 560, dmg: 14, reach: 195, red: false, lunge: 70, minRange: 0, maxRange: 260, weight: 4 },
      { id: 'f_combo2', name: '裂地二连斩', kind: 'spin', windupMs: 760, activeMs: 260, recoverMs: 640, dmg: 17, reach: 215, red: false, lunge: 95, minRange: 0, maxRange: 290, weight: 3 },
      { id: 'f_red_blast', name: '崩山熔刀（危）', kind: 'slash', windupMs: 1050, activeMs: 200, recoverMs: 900, dmg: 28, reach: 265, red: true, lunge: 150, minRange: 0, maxRange: 340, weight: 3 },
      { id: 'f_fire_rain', name: '飞火流星', kind: 'aoeRain', windupMs: 850, activeMs: 420, recoverMs: 750, dmg: 16, reach: 0, red: true, minRange: 0, maxRange: 1400, weight: 2 },
      { id: 'f_charge_slash', name: '拖刀冲锋', kind: 'thrust', windupMs: 700, activeMs: 320, recoverMs: 600, dmg: 16, reach: 170, red: false, lunge: 240, minRange: 220, maxRange: 900, weight: 3 },
      { id: 'f_red_erupt', name: '炉心爆炎（危）', kind: 'roar', windupMs: 980, activeMs: 260, recoverMs: 850, dmg: 24, reach: 235, red: true, minRange: 0, maxRange: 210, weight: 3, phase2Only: true },
    ],
  },
  {
    id: 'snake',
    index: 1,
    name: '雾隐',
    title: '青蛇剑客 · 雾隐',
    epithet: '竹雨幻影',
    color: '#4ea88a',
    portrait: 'art/ir_boss_snake.png',
    bg: 'art/ir_bg_bamboo.jpg',
    hp: 5800,
    width: 275,
    scale: 60,
    quoteIntro: '嘘——竹叶落下来的声音，比你的呼吸声好听多了。能让我听点新鲜的剑鸣吗？',
    quotePhase2: '起雾了。下一次刀光出现的地方，就是你的影子断掉的地方。',
    quoteDefeat: '听清了……你的剑里……有竹子的声音……',
    lore: '藏身竹海迷雾的刺客。极善用蛇形软剑施展居合快斩与远距离突袭，身法飘忽不定，还会掷出淬毒竹签。',
    counterTip: '雾隐常退后蓄力突刺：看清突刺白线到身前瞬间按弹反收益极高；青竹毒签可以用弹反打回去伤 Boss！红光「毒雾圈」不可贪刀，迅速瞬步拉开。',
    styleSpeed: 260,
    moves: [
      { id: 's_thrust', name: '青蛇吐信', kind: 'thrust', windupMs: 560, activeMs: 150, recoverMs: 520, dmg: 15, reach: 235, red: false, lunge: 210, minRange: 120, maxRange: 520, weight: 4 },
      { id: 's_dash_cut', name: '残影居合', kind: 'slash', windupMs: 650, activeMs: 200, recoverMs: 580, dmg: 16, reach: 220, red: false, lunge: 280, minRange: 150, maxRange: 700, weight: 3 },
      { id: 's_darts', name: '碧竹飞签', kind: 'proj', windupMs: 600, activeMs: 120, recoverMs: 540, dmg: 11, reach: 0, red: false, projCount: 3, projSpeed: 640, minRange: 160, maxRange: 1200, weight: 4 },
      { id: 's_red_venom', name: '噬心毒刺（危）', kind: 'thrust', windupMs: 960, activeMs: 190, recoverMs: 760, dmg: 26, reach: 275, red: true, lunge: 290, minRange: 0, maxRange: 520, weight: 3 },
      { id: 's_red_mist', name: '蛇瘴之地（危）', kind: 'aoeRain', windupMs: 920, activeMs: 450, recoverMs: 700, dmg: 18, reach: 0, red: true, minRange: 0, maxRange: 1400, weight: 3, phase2Only: true },
      { id: 's_spiral', name: '蛇盘剑舞', kind: 'spin', windupMs: 640, activeMs: 260, recoverMs: 540, dmg: 15, reach: 195, red: false, lunge: 80, minRange: 0, maxRange: 210, weight: 3, phase2Only: true },
    ],
  },
  {
    id: 'array',
    index: 2,
    name: '天枢',
    title: '七星剑阵 · 天枢长老',
    epithet: '御剑问道者',
    color: '#7c8cf8',
    portrait: 'art/ir_boss_array.png',
    bg: 'art/ir_bg_array.jpg',
    hp: 6500,
    width: 295,
    scale: 62,
    quoteIntro: '大道无形，剑却有相。小友，能破我身后这七柄古剑吗？',
    quotePhase2: '七星倒悬，北斗移位！剑阵——起！',
    quoteDefeat: '七剑归鞘……道友一剑，竟已窥得天道门径……',
    lore: '云海剑阁的护阁长老，不以手持剑，而以指诀御七柄飞剑隔空伤敌。飞剑可弹反打回，是其剑阵最大破绽。',
    counterTip: '天枢放出的飞剑扇面弹幕，用【L/右键】弹反可将飞剑反弹打回！红光「北斗剑落」红圈会连落三次，持续移动或跳跃脱离红圈。',
    styleSpeed: 200,
    moves: [
      { id: 'a_fan', name: '七星剑羽', kind: 'proj', windupMs: 820, activeMs: 120, recoverMs: 580, dmg: 9, reach: 0, red: false, projCount: 4, projSpeed: 600, minRange: 140, maxRange: 1300, weight: 4 },
      { id: 'a_fly_slash', name: '御剑乘风', kind: 'slash', windupMs: 720, activeMs: 190, recoverMs: 580, dmg: 17, reach: 235, red: false, lunge: 260, minRange: 100, maxRange: 620, weight: 3 },
      { id: 'a_red_starfall', name: '北斗剑落（危）', kind: 'aoeRain', windupMs: 980, activeMs: 480, recoverMs: 800, dmg: 24, reach: 0, red: true, minRange: 0, maxRange: 1400, weight: 3 },
      { id: 'a_spirit_ring', name: '剑轮护体', kind: 'spin', windupMs: 660, activeMs: 260, recoverMs: 600, dmg: 18, reach: 220, red: false, lunge: 40, minRange: 0, maxRange: 230, weight: 3 },
      { id: 'a_red_dragon', name: '万剑归一（危）', kind: 'thrust', windupMs: 1080, activeMs: 210, recoverMs: 860, dmg: 30, reach: 295, red: true, lunge: 340, minRange: 0, maxRange: 780, weight: 4, phase2Only: true },
    ],
  },
  {
    id: 'lion',
    index: 3,
    name: '金瞳狮王',
    title: '金瞳醒狮 · 南狮王',
    epithet: '非遗瑞兽 · 镇岳之灵',
    color: '#e5a923',
    portrait: 'art/ir_boss_lion.png',
    bg: 'art/ir_bg_lion.jpg',
    hp: 7400,
    width: 300,
    scale: 72,
    quoteIntro: '咚！锵——！老祖宗的锣鼓敲响了三百年，今天终于来了个接得住狮头的好手！',
    quotePhase2: '狮瞳开金，百邪退避！起高桩——采青了！！',
    quoteDefeat: '好功夫……狮头服你！这块金绒绣球，归你啦！',
    lore: '岭南古祠中的镇守瑞兽，金漆狮头绘有辟邪云纹，瞳仁一点朱砂金。腾跃如飞，狮头撞击与金毫钢针势不可挡。',
    counterTip: '醒狮近身连环拍击节奏明快、弹反收益极高！「狮吼震波」与「金桩压顶」是红光危招，看到狮口大张冒红光立刻横向瞬步拉开距离。',
    styleSpeed: 245,
    moves: [
      { id: 'l_paw_combo', name: '金狮双扑', kind: 'slash', windupMs: 560, activeMs: 220, recoverMs: 520, dmg: 15, reach: 210, red: false, lunge: 110, minRange: 0, maxRange: 260, weight: 5 },
      { id: 'l_pin_spread', name: '狮毫金针', kind: 'proj', windupMs: 680, activeMs: 120, recoverMs: 560, dmg: 11, reach: 0, red: false, projCount: 7, projSpeed: 650, minRange: 180, maxRange: 1300, weight: 4 },
      { id: 'l_leap_slam', name: '高桩跃击', kind: 'leapSlam', windupMs: 820, activeMs: 240, recoverMs: 680, dmg: 20, reach: 190, red: false, lunge: 210, minRange: 180, maxRange: 800, weight: 4 },
      { id: 'l_red_roar', name: '震岳狮吼（危）', kind: 'roar', windupMs: 1050, activeMs: 320, recoverMs: 900, dmg: 30, reach: 275, red: true, minRange: 0, maxRange: 260, weight: 4 },
      { id: 'l_red_cannonball', name: '瑞兽滚绣球（危）', kind: 'thrust', windupMs: 1020, activeMs: 320, recoverMs: 880, dmg: 29, reach: 215, red: true, lunge: 360, minRange: 160, maxRange: 980, weight: 3, phase2Only: true },
    ],
  },
  {
    id: 'soul',
    index: 4,
    name: '无名客',
    title: '终焉影魂 · 无名客',
    epithet: '墨境第一剑 · 六十六日之影',
    color: '#d61f3e',
    portrait: 'art/ir_boss_soul.png',
    bg: 'art/ir_bg_summit.jpg',
    hp: 8600,
    width: 285,
    scale: 62,
    quoteIntro: '传闻入画之人只能活六十六日……我已经等了整整六十六日。让我看看，你这一刀能不能斩断这页宿命。',
    quotePhase2: '墨分阴阳，影分双生！——拔刀吧，让这卷画从这里断掉！',
    quoteDefeat: '六十六日……原来最后一笔……是留白的……',
    lore: '画卷最深处、与执笔人互为镜像的黑衣剑客。他的黑白双刃快到只剩墨痕，攻守转换毫无滞涩，是这场试炼真正的极点。',
    counterTip: '无名客进入二阶段后会释放高速「双子连斩」，需要连续弹反；终极红光「六十六日·断界斩」前摇极长但范围极大，切勿贪刀，预留瞬步或轻功！',
    styleSpeed: 285,
    moves: [
      { id: 'k_fast_slash', name: '墨羽快斩', kind: 'slash', windupMs: 480, activeMs: 150, recoverMs: 430, dmg: 16, reach: 220, red: false, lunge: 95, minRange: 0, maxRange: 260, weight: 5 },
      { id: 'k_twin_thrust', name: '黑白双龙刺', kind: 'thrust', windupMs: 620, activeMs: 240, recoverMs: 560, dmg: 18, reach: 245, red: false, lunge: 240, minRange: 110, maxRange: 580, weight: 4 },
      { id: 'k_cross_wave', name: '十字墨刃', kind: 'proj', windupMs: 640, activeMs: 140, recoverMs: 560, dmg: 13, reach: 0, red: false, projCount: 4, projSpeed: 720, minRange: 140, maxRange: 1300, weight: 4 },
      { id: 'k_red_rend', name: '裂影绝杀（危）', kind: 'spin', windupMs: 900, activeMs: 220, recoverMs: 760, dmg: 28, reach: 270, red: true, lunge: 120, minRange: 0, maxRange: 280, weight: 3 },
      { id: 'k_red_judgment', name: '六十六日 · 断界斩（危）', kind: 'slash', windupMs: 1240, activeMs: 240, recoverMs: 1050, dmg: 38, reach: 380, red: true, lunge: 180, minRange: 0, maxRange: 600, weight: 4, phase2Only: true },
      { id: 'k_snow_meteor', name: '寒星万点', kind: 'aoeRain', windupMs: 880, activeMs: 450, recoverMs: 720, dmg: 20, reach: 0, red: true, minRange: 0, maxRange: 1400, weight: 3, phase2Only: true },
    ],
  },
];

export function getBoss(id: string): BossDef { return BOSSES.find((b) => b.id === id) || BOSSES[0]; }
export function getHero(id: string): HeroDef { return HEROES.find((h) => h.id === id) || HEROES[0]; }

// ---------------- 肉鸽心法秘卷 ----------------
export interface BuffDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  flavor: string;
}

export const BUFFS: BuffDef[] = [
  { id: 'drink_blood', name: '饮血刀意', icon: '🩸', color: '#ef4444', desc: '轻击命中回复 6% 伤害的生命，弹反成功额外回复 5 点生命。', flavor: '「刀饮敌血，人养刀锋。」' },
  { id: 'parry_master', name: '听风辨刃', icon: '👂', color: '#fbbf24', desc: '弹反判定窗口 +35ms，每次弹反额外削 Boss 架势 +10。', flavor: '「未见刀光，先闻剑风。」' },
  { id: 'shadow_dash', name: '无踪残影', icon: '💨', color: '#38bdf8', desc: '瞬步冷却缩短 35%，瞬步后 1.5 秒内轻击伤害 +35%。', flavor: '「杀人者，先杀其影。」' },
  { id: 'shaqi_tide', name: '杀气如潮', icon: '🌊', color: '#f43f5e', desc: '每秒额外回复 6 点杀气，重击破势的杀气消耗降低 30%。', flavor: '「内力如潮，绵绵不绝。」' },
  { id: 'heavy_storm', name: '重剑无锋', icon: '🔨', color: '#d97706', desc: '重击破势伤害 +35%，削架势伤害 +12。', flavor: '「大巧不工，一力降十会。」' },
  { id: 'red_punish', name: '向死而生', icon: '👁️', color: '#dc2626', desc: '看破红光「危」技后 Boss 进入 4 秒破绽状态，承伤 +45% 并延长硬直。', flavor: '「最险的一刀，破绽也最大。」' },
  { id: 'qi_flow', name: '剑意奔涌', icon: '✨', color: '#c084fc', desc: '剑意积攒速度 +35%，奥义伤害 +35%。', flavor: '「意到剑到，心剑合一。」' },
  { id: 'iron_body', name: '金刚不坏', icon: '🛡️', color: '#eab308', desc: '最大生命 +35 并立即回复 35，受到的所有伤害降低 12%。', flavor: '「金刚之躯，百炼成钢。」' },
  { id: 'rapid_edge', name: '疾风连刃', icon: '⚡', color: '#22d3ee', desc: '轻击攻速 +18%，轻击伤害 +14%。', flavor: '「天下武功，唯快不破。」' },
  { id: 'sword_wave', name: '墨浪剑气', icon: '🌙', color: '#a3e635', desc: '每第 3 次轻击挥出远程墨刃剑气，隔空伤敌并削架势。', flavor: '「剑气离体三寸，墨浪千里之外。」' },
  { id: 'paper_charm', name: '护命金符', icon: '🧧', color: '#f59e0b', desc: '每场 Boss 战一次：受到致命伤时保留 1 HP、震退 Boss 并无敌 2 秒。', flavor: '「一道符纸，一条命数。」' },
  { id: 'combo_style', name: '行云流水', icon: '🖌️', color: '#ec4899', desc: '华丽度获取 +40%；华丽度达到「剑豪」以上时全伤害 +20%。', flavor: '「打得漂亮，比单纯活下来更重要。」' },
];

export function getBuff(id: string): BuffDef | undefined { return BUFFS.find((b) => b.id === id); }

// ---------------- 剧情与茶寮点评文案 ----------------
export interface IrScriptLine {
  speaker: 'elaina' | 'frieren' | 'narrator' | 'sage' | 'hero';
  text: string;
}

export const IR_PROLOGUE: IrScriptLine[] = [
  { speaker: 'narrator', text: '菲莉亚娜外陆，一趟南行列车的旧书摊前。伊蕾娜从一堆发黄的羊皮纸里抽出一幅没有任何印章的东方水墨长卷——卷首写着四个字：《六十六日录》。' },
  { speaker: 'elaina', text: '咦？画上这些剑客出刀的墨迹……居然是温的？（她伸出魔杖尖，轻轻点了一下卷轴上的那道刀痕。）' },
  { speaker: 'narrator', text: '「唰——」浓墨如活物般从纸面暴涨，墨浪化作一条黑龙，瞬间把灰之魔女和路边正好奇凑过来看的银发精灵卷进了画中！' },
  { speaker: 'sage', text: '（苍茫画外音，苍老的声音自云端落下）入我墨境者，魂附剑客，剑载心意。此画共分五境，熔炉、竹海、剑阁、古祠、绝顶——破了这五境剑关，方能寻得出画的执笔之笔。' },
  { speaker: 'frieren', text: '（打量着自己的手指，变成了淡淡的水墨线条）哇，连我的精灵耳朵都变成画里的线条了。伊蕾娜，你这次碰东西之前就不能先鉴定一下魔法吗？' },
  { speaker: 'elaina', text: '嘻嘻……因为看起来很有意思嘛！而且你听，那边的客栈擂台敲锣了——五位绝顶高手正在等我们呢！芙莉莲，这次咱们不学新魔法，改学中国的剑！' },
];

export const IR_EPILOGUE: IrScriptLine[] = [
  { speaker: 'narrator', text: '绝顶的雪停了。无名客手中的双刀化作两点浓墨，落回雪地上，凝成一方朱砂砚台。云层散开，一支巨大的狼毫毛笔自天际垂下，轻轻点在虚空之中。' },
  { speaker: 'sage', text: '五境皆破，剑心通明。所谓「六十六日」，困住世人的从来不是死期，而是不敢拔剑的心。外来者，你们的剑，已经把这一页画活了。' },
  { speaker: 'elaina', text: '呼……手腕好酸！原来不用魔法、纯靠刀剑弹反和瞬步也能这么痛快——芙莉莲，你刚才弹开天枢长老飞剑的时候，眼睛都亮了哦！' },
  { speaker: 'frieren', text: '因为把飞剑原样打回去的感觉……很像施法反弹，但更清脆。下次魔导课我想试试用杖子弹反伊蕾娜的火球。' },
  { speaker: 'elaina', text: '喂！绝对不要！回现实了我可不跟你拿火球玩弹反——（远处的墨浪温柔地将二人托起，画卷缓缓合拢。）' },
  { speaker: 'narrator', text: '列车站台的微风拂过，伊蕾娜手里还是那幅静静躺着的水墨长卷。只是长卷最后一页的留白处，多了一行清秀的小字——「赠异乡执剑人：剑心无畏，何处不是江湖。」' },
];

export const TEA_COMMENTS: string[][] = [
  [
    '熔炉的火再旺，也烧不穿你的剑心！刚才你在火星子里穿梭的样子，颇有我乘风而行的优雅～',
    '弹反火星溅起来的时候很漂亮。不过伊蕾娜，你刚才有三次差点被地火烫到尾巴……',
    '喂！哪里烫到尾巴了！那叫战术性跳跃！下一站是竹林，听说里面的剑客快得像鬼魅，咱们喝茶提神，准备接着打！',
  ],
  [
    '竹林的雾散了！你发现没有，弹反回去的飞竹签扎进那个刺客盔甲里时，声音特别好听。',
    '嗯，攻防转换比咏唱魔法更紧凑。在竹林里我好像看到了一个吹笛子的绿衣人影子一闪而过。',
    '（喝茶）下一场是云海上的七星剑阵——天上飞的都是剑！芙莉莲，把竹伞带上，防飞剑！',
  ],
  [
    '七座剑山被我们踩在脚下了！你刚才一口气弹回五把飞剑的样子，简直像下了一场逆向流星雨！',
    '（满足地眯起眼）流星雨……要是以后看到真的流星雨，也想试试用弹反接住一颗。',
    '别乱来呀！流星一颗能把山砸平！好了好了，前面锣鼓喧天挂满了红灯笼——是个舞狮的擂台！',
  ],
  [
    '那只大狮子最后把绣球让给我们了！金瞳一亮差点吓我一跳，不过跳梅花桩的步法是真的漂亮。',
    '非遗舞狮……我在一千年前的旅行里好像也远远看过一次东方庆典。今天亲手跟狮子过了招，感觉旅程又长了一点。',
    '只剩最后一座雪山顶了——那个叫「无名客」的剑客，气息跟整幅画的墨是连在一起的。喝完这杯茶，去赴最后一战吧！',
  ],
];

export interface IRRecord {
  wins: number;
  bestScore: number;
  bestTimeSec: number;
  bestGrade: string;
  fewestHits: number; // 最少受击次数
}

export interface IRMetaSave {
  records: Record<string, IRRecord>;
  rushClears: number; // 极道连战五境全通次数
  bestRushScore: number;
  unlockedLore: string[];
  lastHero: string;
  muted: boolean;
}

export const IR_SAVE_KEY = 'grimoire_inkrush_save_v1';

export function defaultIRSave(): IRMetaSave {
  return { records: {}, rushClears: 0, bestRushScore: 0, unlockedLore: [], lastHero: 'mobai', muted: false };
}

export function loadIRSave(): IRMetaSave {
  try {
    const raw = localStorage.getItem(IR_SAVE_KEY);
    if (!raw) return defaultIRSave();
    const p = JSON.parse(raw) as Partial<IRMetaSave>;
    return { ...defaultIRSave(), ...p, records: { ...(p.records || {}) }, unlockedLore: Array.isArray(p.unlockedLore) ? p.unlockedLore : [] };
  } catch { return defaultIRSave(); }
}

export function writeIRSave(s: IRMetaSave): void {
  try { localStorage.setItem(IR_SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

// ---------------- 影境人物志（Boss 手账小传 × 双魔女批注）与茶歇扩展对话 ----------------
export interface BossLoreEntry {
  weapon: string;
  story: string;
  elaina: string;
  frieren: string;
}

export const BOSS_LORE: Record<string, BossLoreEntry> = {
  forge: {
    weapon: '熔岩巨刃「赤炼」 · 炉心铁铠',
    story: '他本是「影境」铸剑山庄最好的铸剑师，为铸一柄能斩断乱世的刀，把整座山庄投入熔炉，最后连自己的心也炼成了炉心铁。如今他守在六十六日卷的第一境，凡有入画者，皆被他视作炉中尚未开锋的生铁。刀身上的朱砂红光并非装饰——那是当年被他熔进刀里的未竟之愿。',
    elaina: '「把整座山庄都炼进刀里……这个决心我是佩服的，但打铁打到连自己都不放过，也太一根筋了吧！芙莉莲，他的刀看起来好重，煮茶用的铁壶能不能找他借炉火？」',
    frieren: '「那把刀里寄宿着非常执拗的魔力，不，更接近人类的『执念』。它在害怕冷却。弹开他的刀时我听见里面有很多人在喊加油——只是他听不见。」',
  },
  snake: {
    weapon: '青蛇软剑「碧落」 · 竹叶镖与毒雾',
    story: '竹海月雾里从没有人看清过她的脸。有人说她是被灭门的剑派遗孤，有人说她本就是竹根化形的青蛇。她出剑没有风声，竹叶落上剑尖才会断成两截。她在画中只做一件事：替画图的人问每一个后来者一句——「你在雾里走了这么久，还认得自己原来的样子吗？」',
    elaina: '「她把剑藏在袖子里的样子，像极了我藏起最后一块点心不被师父发现的手法！不过讲道理，能快过我的瞬步的人可不多——弹反飞竹签那一下连我自己都想鼓掌！」',
    frieren: '「青色的雾不是毒，是一种让人『看见过去』的幻术媒介。她刚才故意收了两分力，不然第一剑就该碰到伊蕾娜的帽子了。竹林深处吹笛子的，也许是她的旧友。」',
  },
  array: {
    weapon: '天枢七剑「北斗」 · 剑轮浮空阵',
    story: '云海之上的剑阁不收弟子，只收「规矩」。天枢长老已在此枯坐三百年，以七柄古剑对应北斗七星，天枢、天璇、天玑、天权、玉衡、开阳、摇光——剑轮转动时，连风都得按他的方位吹。他坚信只要剑阵没有一丝破绽，世间的灾祸便永远跨不过这座云海。',
    elaina: '「七把剑一起飞过来，阵仗大得像我参加过的那个什么魔法学会考试！可惜他算漏了一点：风是活的，规矩是死的。用我的风把他的阵眼吹歪，比硬砍省力多啦！」',
    frieren: '「三百年练同一套剑阵，很了不起。我年轻时也见过类似的剑士，他们最后输给的都不是更强的剑，而是『阵外之人』。不过他弹回飞剑时，剑柄上刻的名字，他每一把都记得。」',
  },
  lion: {
    weapon: '醒狮金瞳「瑞火」 · 狮头彩带与梅花桩',
    story: '岭南古祠的梅花桩下，埋着一方刻满名字的醒狮碑。金瞳狮王并非恶兽，而是历代舞狮人精气神凝成的守祠灵——每逢乱世，它便替人间镇守香火与勇气。想要过古祠上绝顶，规矩只有一条：不必打死它，只需赢下它的绣球，证明人间还有人接得住「精气神」三个字。',
    elaina: '「它把绣球抛过来的时候真的好帅！而且跳梅花桩都不带喘的——我跟芙莉莲在上面跳得像两只笨拙的企鹅。看到狮头里的金瞳突然一亮，莫名有点想哭呢。」',
    frieren: '「我在很久以前的东方行商故事里听过『狮子滚绣球』。它不是武器，是祝福。刚才我们踩过最后一根桩的时候，它轻轻低头让我们摸了摸狮角——这是承认同伴的意思。」',
  },
  soul: {
    weapon: '黑白双刀「无念 / 忘川」 · 墨影残身',
    story: '第五境绝顶的雪，从来落不到他的肩上。无名客戴着白瓷半面，半边脸是人，半边脸是泼墨。他没有名字，因为名字早在六十六日前就被他自己斩断了；他的剑招里没有杀气，只有「想活下去」四个字被磨到极致后的沉默。有传言说，他就是每一个被逼到绝路又独自站起来的入画者。',
    elaina: '「站在他面前，就像照镜子一样让人不舒服……他看我的眼神，不像看敌人，倒像在看『如果当初没赢下来会变成什么样』的自己。最后一刀，我会认真还回去的！」',
    frieren: '「魔族的魔力会让人寒冷，但他的刀不会——那里面全是一个人类不肯松手的温度。伊蕾娜，对付『另一个自己』最好的办法，不是比谁的刀更快，而是比谁先明白自己为什么挥刀。」',
  },
};

// 每个茶歇阶段额外两组三句对白（配合原有 TEA_COMMENTS 共 3 组随机轮换）
export const TEA_COMMENTS_EXTRA: Record<number, string[][]> = {
  0: [
    [
      '（捧着热茶吹气）赤炼那把熔岩刀劈下来的时候，地面都在抖——你居然没往后退，反而迎上去弹了一刀，胆子比我还肥嘛！',
      '炉膛里烧的是「不肯熄灭」的念头。他的刀很沉，所以收刀慢——你抓收刀那一瞬打的反击，选得很准。',
      '听到没有芙莉莲，人家夸我选得准！……咳咳，我是说，喝茶喝茶！这竹亭的云雾茶比我旅行时买的那包还香，下一站竹林可没这么悠闲喽。',
    ],
    [
      '芙莉莲，你说这画卷是谁画的呀？把熔炉画得跟真的一样热，害得我刘海都差点烤卷了。',
      '画这幅画的人，手一定很稳。你看炉火边那些被弹开的火星，每一粒都停在最漂亮的位置——像被特意留下来给我们看的。',
      '这么说，我们也是别人画里的一笔？……嘿嘿，那我可得把自己画得漂亮一点！秘卷选好了没有？选个厉害的下场带我飞！',
    ],
  ],
  1: [
    [
      '雾隐的软剑像活蛇一样缠上来的时候，我心跳都快停了——结果你的弹反「铛」一声，连竹叶都被震成两半！',
      '软剑比硬剑难弹，因为它会顺着剑身拐弯。但所有弯曲的剑，最后都会在一个点上重新变直。那里就是破绽。',
      '（若有所思地戳茶杯）芙莉莲偶尔说出来的话，怎么老像活了一千年的老爷爷……啊不对，你本来就有那么长工龄！走走走，上云海！',
    ],
    [
      '你在雾里站了半天不动，我还以为你被迷住了，差点一嗓子喊出来！',
      '雾里最吵的不是声音，是「好像有剑过来了」的错觉。听真正的风声，只有一两片叶子是真的飞向你。',
      '好家伙，灰之魔女的耳朵都没你尖！下次我去旅行遇到迷雾森林，就雇你当向导——报酬管够面包和茶，怎么样？',
    ],
  ],
  2: [
    [
      '七柄剑围成圈转起来的时候，我差点以为走进了我们那边的魔导齿轮工坊！叮叮当当的，数都数不过来。',
      '七把剑其实只有一把在真正进攻，其余六把是在让你看错方向。盯紧执剑人的眼睛，不要盯剑尖。',
      '……原来如此！我说刚才怎么老被侧面的剑刮到衣角！芙莉莲老师讲课就是简洁，记下来记下来，下回写进我的旅行手记！',
    ],
    [
      '天枢长老那把白胡子，抖起来跟剑穗一起晃，居然有点仙风道骨的意思。可惜脾气倔得像块石头。',
      '守在云海里三百年，连一片落叶什么时候落下都记得清清楚楚——一定是很寂寞的人。你破他的剑阵时，他没生气，反而笑了。',
      '（愣了一下）你观察得这么细？……也是，能站在这里等我们出剑的人，大概等一个像样的对手也等了很久吧。下一关是热闹的舞狮擂台，希望能让他看见点人间烟火气！',
    ],
  ],
  3: [
    [
      '刚才那只金瞳狮王眨眼睛的时候，威风里透着一股奶凶奶凶的劲儿！它的绣球让我摸了一下，布面是暖的！',
      '狮头是木头和布做的，可里面裹着几百年的香火气。梅花桩那么高，它落下来的时候却一点声音都没有。',
      '我在上面跳的时候两条腿都在打颤，全靠瞬步救命！好了，吃饱喝足回满血——前面就是最后的绝顶了，去见见那个戴白面具的家伙！',
    ],
    [
      '芙莉莲，你说画上写「六十六日」，是六十六天之内必须走出这幅画，还是走出这幅画就会忘了这里？',
      '不知道。不过我旅行了一千年，忘记的事比记得的多得多——可总有那么一两场雨、一杯茶的味道，过了多少年还会突然想起来。',
      '（轻轻碰杯）那就让这杯竹亭茶的味道留久一点吧。最后一境，不用怕，我们俩可是在画外都能掀桌子的魔女搭档！',
    ],
  ],
};

// 使用过「风葬星河」合体支援后，茶歇触发的专属追加对话（每阶段一组）
export const TEA_SUPPORT_BONUS: string[][] = [
  [
    '（笑得眼睛弯弯）哈哈哈刚才那一下太解气了！我们从画外撕开纸角的时候，赤炼的刀都惊得僵在半空——他大概从没见过有人从天上借来一阵魔法的风！',
    '风把墨吹开了，我的魔炮正好穿过去。伊蕾娜，你的风旋角度偏了三度，不过正好把飞回来的火星都卷成了一只狮子的形状。',
    '那明明是我故意吹成狮子形状的！……等等，你真的看清了？嘿嘿，下次再喊我们出手，记得把星风攒满，我和芙莉莲随时在画外候着！',
  ],
  [
    '雾隐的雾那么浓，寻常招式打进去就散了——刚才你一声令下，我们的风涡直接把整片竹林的雾卷成了一个冲天大陀螺！',
    '雾里飞着的竹签和暗器都被你的风卷回去了。省得我一根一根用魔法点掉，很省力。',
    '（得意地叉腰）那是！伊蕾娜牌大风扇，江湖独一份！快把茶喝了，下一境剑阁的飞剑更多，正愁没东西给我们卷呢！',
  ],
  [
    '天枢长老七把剑布下的天罗地网，被芙莉莲一记魔炮直接轰成了漫天的星屑雨！配上你的刀光，那画面我能画十张！',
    '他的剑阵讲究方位，我的魔炮不讲方位——或者说，它的方位只有一个，就是正前方。很简单吧？',
    '简单到长老的三百年规矩都被轰出一个大洞啦！快选秘卷，选完去古祠看看那只大狮子看见星屑雨会不会吓一跳！',
  ],
  [
    '刚才在金瞳狮王面前放风葬星河，狮子的金瞳跟魔炮的光一起亮起来的时候，整个古祠的灯笼都被风吹得齐齐转向我们！',
    '狮王低下头让我们摸角的时候，其实是想说什么吧。它认出了不是武艺的胜负，而是愿意为它认真一回的心意。',
    '嗯……最后一境的无名客虽然冷冷的，但我现在一点也不慌了。有你的刀，还有画外随时可以借来的风——喝完这杯，我们去把画卷的结尾改写好！',
  ],
];

// ---------------- 《六十六日录》残页手账（8 页收集故事，持久化复用 IRMetaSave.unlockedLore） ----------------
export interface IrLorePage {
  id: string;
  no: string;
  title: string;
  poem: string;
  text: string;
  speaker: 'elaina' | 'frieren';
  art: string;
  defaultUnlocked?: boolean;
  bossId?: string;
  extraUnlockKey?: string;
  unlockHint: string;
}

export const IR_LORE_PAGES: IrLorePage[] = [
  {
    id: 'page_prologue', no: '残页 · 壹', title: '误入《六十六日录》', poem: '一纸收尽江湖雨，六十六日画中人。',
    text: '事情的开端，只是一家东方古董铺里一卷落满灰的立轴。伊蕾娜只是好奇地用指尖碰了碰画角，宣纸上的浓墨就像活过来一样漫过了她的靴子。再睁眼时，她的魔女帽变成了一顶压得低低的斗笠，法杖成了腰间的横刀，而芙莉莲正坐在三米外的竹梢上，认真研究手里多出来的一把木剑——还有自己被削掉半截的袖摆。「提醒一下，」芙莉莲把一片竹叶从头发上摘下来，平静地说，「你现在的剑穗，长得像我上上个时代见过的某把圣剑。」画卷尽头浮着一行朱砂小字：六十六日后，执笔者收卷。',
    speaker: 'elaina', art: 'art/ir_key.jpg', defaultUnlocked: true,
    unlockHint: '初始自带残页',
  },
  {
    id: 'page_forge_boss', no: '残页 · 贰', title: '熔炉里的旧铁歌', poem: '铁火照残夜，一炉烧尽旧王侯。',
    text: '熔炉境的墙上刻满了名字，密密麻麻一直刻到房梁。伊蕾娜起初以为是被赤炼杀掉的挑战者，凑近看了才知道，全是铸剑师的名字——赤炼把每个找他铸过剑的人的名字都凿在了炉壁上，最后一个是他自己的。芙莉莲指尖碰了碰炉壁，那里的铁还是温的。「他一直在等谁来告诉他，刀铸好了没有。」伊蕾娜把炉边一柄断了尖的废剑轻轻立正，忽然觉得剑这种东西，确实和魔法一样，装的是人心里放不下的事。',
    speaker: 'frieren', art: 'art/ir_bg_forge.jpg', bossId: 'forge',
    unlockHint: '击败第一境 Boss「熔炉刀魔 · 赤炼」后收录（单挑或连战均可）',
  },
  {
    id: 'page_snake_boss', no: '残页 · 叁', title: '竹叶背面的小字', poem: '竹海藏青刃，月落不闻箫。',
    text: '打败雾隐之后，竹叶上的雾散了一刻钟。伊蕾娜在竹根下发现一罐埋在土里的梅子酒，坛子封泥上歪歪扭扭写着「师姐亲启」。原来雾隐每天在竹林里等的不只是试剑人，还有二十年前下山再没回来的师姐。芙莉莲把酒坛重新埋好，顺手在上面施了一个小小的保鲜结界。「一千年里，等别人回来这件事，我做过很多次。」她说这话时表情和平时一模一样，只有竹叶落在她肩上停了很久，久到她忘了拂去。',
    speaker: 'frieren', art: 'art/ir_bg_bamboo.jpg', bossId: 'snake',
    unlockHint: '击败第二境 Boss「青蛇剑客 · 雾隐」后收录',
  },
  {
    id: 'page_array_boss', no: '残页 · 肆', title: '云海之上第七剑', poem: '七剑悬霄汉，规矩困长生。',
    text: '天枢的剑阁里没有任何陈设，只有一张石桌和七本手抄剑谱。前六本写满了密密麻麻的批注，第七本却只写了第一行：「若剑只能照谱而行，人要剑何用？」后面整页都是空白，墨迹新旧不一，像是老人提起笔又放下，重复了三百年。伊蕾娜把那张纸吹干，提笔在空白处画了一个歪歪扭扭的魔女帽，想了想又画了个飞走的小人。芙莉莲在旁边点头：「画得不错。下次他出剑前，说不定会先看一眼帽子。」',
    speaker: 'elaina', art: 'art/ir_bg_array.jpg', bossId: 'array',
    unlockHint: '击败第三境 Boss「七星剑阵 · 天枢长老」后收录',
  },
  {
    id: 'page_lion_boss', no: '残页 · 伍', title: '狮头里的那盏灯', poem: '金瞳醒长夜，鼓点唤春风。',
    text: '狮王把绣球送给你们之后，锣鼓声并没有停。古祠的灯笼一盏接一盏自己亮了起来，照见祠里摆着的上百只旧狮头——有的掉了漆，有的缺了角，每一只都擦得干干净净。伊蕾娜踮脚去数，芙莉莲拉住了她的斗篷。「别数了，数不完的。」芙莉莲说。她记得很久以前路过东方城镇时，也见过这样敲锣打鼓的街道，那时一个小孩把糖葫芦塞给了她，说「吃了狮子糖，今年就不怕」。那只糖葫芦的味道，她到现在还记得。',
    speaker: 'frieren', art: 'art/ir_bg_lion.jpg', bossId: 'lion',
    unlockHint: '击败第四境 Boss「金瞳醒狮 · 南狮王」后收录',
  },
  {
    id: 'page_soul_boss', no: '残页 · 陆', title: '白瓷面具下的人', poem: '六十六日尽，一笔还乾坤。',
    text: '无名客倒下时没有流血，身体化作一阵浓淡不一的墨烟散回画里。他的白瓷面具落在地上裂成两半，里面没有脸，只有一小片叠得整整齐齐的纸——纸上写着一句诗：「世界以痛吻我，我报之以刀。」落款被墨涂掉了，只露出一笔勾得很轻的灰。伊蕾娜握着那片纸站了很久，直到远处的天光透进宣纸。「芙莉莲，」她轻声说，「等我们出去，把这首诗写完吧。」芙莉莲嗯了一声：「下一句我来想。」',
    speaker: 'elaina', art: 'art/ir_bg_summit.jpg', bossId: 'soul',
    unlockHint: '击败第五境最终 Boss「终焉影魂 · 无名客」后收录',
  },
  {
    id: 'page_parry_skill', no: '残页 · 柒', title: '听风，而不是听刀', poem: '刀未至，心先闻；一叶落，万剑轻。',
    text: '在竹亭歇脚时，孤竹先生不知从哪里递来一片竹子做的薄叶。「放在耳边，别用眼睛看刀。」他说。伊蕾娜照做了——白刃破空的声音、布料绷紧的声音、敌人换了一口气再吸气的那半拍停顿，忽然全都清楚了。原来弹反的诀窍不是反应快，而是在刀还没落下的时候，就先相信了自己听见的方向。后来芙莉莲也试了一次，薄竹叶在她耳边发出一声很轻的清响。那天晚上她借着月光看了半宿剑谱，难得熬了一次夜。',
    speaker: 'elaina', art: 'art/ir_hero_swordmonk.png', extraUnlockKey: 'page_parry',
    unlockHint: '任意一场 Boss 胜利时，本场「弹反成功」累计达到 5 次',
  },
  {
    id: 'page_see_skill', no: '残页 · 捌', title: '直面朱砂的勇气', poem: '朱砂一点红，落纸不惊鸿。',
    text: '芙莉莲把「危」字的红墨涂在一张废宣纸上，让伊蕾娜蒙着眼睛练瞬步。「不行！完全看不见还是很吓人啊！」伊蕾娜一边喊一边准确地从两张红纸中间穿了过去，裙角带起的风连烛火都没吹灭。芙莉莲满意地收起法杖——她根本没用法杖，是用手指敲了敲桌面。「你听，红光落下来的时候声音会变闷。躲开不是逃跑，是把对方最得意的一招，变成送给你的空门。」后来伊蕾娜把这句话用朱笔抄在了自己的斗笠内侧。',
    speaker: 'frieren', art: 'art/ir_cut_ink.jpg', extraUnlockKey: 'page_see',
    unlockHint: '任意一场 Boss 胜利时，本场触发【看破危招】累计达到 2 次',
  },
  {
    id: 'page_support_skill', no: '残页 · 玖（外传）', title: '画外的风与星屑', poem: '墨海三千丈，一风吹作星河。',
    text: '伊蕾娜最初只是试着把法杖伸出画卷的裂缝透透气——结果法杖那头传来芙莉莲平静的声音：「喂，下面黑漆漆的，借点光吗？」于是她们找到了撕开裂口的方法：只要里面的人肯抬头，画外的人就递得进风。第一次合体施展「千风星涡 · 风葬星河」之后，宣纸的边角留下了一圈淡淡的焦痕，像被星光烫过。执笔者大概永远也想不明白，一幅只画刀与剑的古老画卷里，为什么会突然多出来一抹怎么都洗不掉的、来自远方星空的蓝。',
    speaker: 'elaina', art: 'art/ir_cut_support.jpg', extraUnlockKey: 'page_support',
    unlockHint: '任意一场 Boss 战中释放过【风葬星河】（E 支援）并取得胜利',
  },
];

export function isIrPageUnlocked(p: IrLorePage, unlockedLore: string[]): boolean {
  if (p.defaultUnlocked) return true;
  if (p.bossId) return unlockedLore.includes(p.bossId);
  if (p.extraUnlockKey) return unlockedLore.includes(p.extraUnlockKey);
  return false;
}
