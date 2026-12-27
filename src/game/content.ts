import { BlessingDef, CampEvent, DialogueLine, RelicDef, StorySlide } from './types';
import { assetUrl } from './config';

export interface ActDef {
  id: number;
  title: string;
  subtitle: string;
  chapterJp: string;
  objectiveType: 'kills' | 'boss';
  killTarget: number;
  bossKind?: 'mimicKing' | 'general' | 'aura' | 'koboldLord' | 'heathcliff';
  spawnInterval: [number, number]; // start, end interval seconds
  pool: { kind: string; weight: number }[];
  floorTint: number;
  accent: string;
  portalAfterKills: boolean;
}

export const ACTS: ActDef[] = [
  {
    id: 1,
    title: '北方的魔法书集市',
    subtitle: '「千年精灵与灰之魔女，在中途撞了个正着。」',
    chapterJp: '北の魔法書市場',
    objectiveType: 'kills',
    killTarget: 42,
    spawnInterval: [0.95, 0.55],
    pool: [
      { kind: 'slime', weight: 5 },
      { kind: 'imp', weight: 3 },
    ],
    floorTint: 0x28343c,
    accent: '#f0b929',
    portalAfterKills: true,
  },
  {
    id: 2,
    title: '贪欲与宝箱怪的洞窟',
    subtitle: '「芙莉莲小姐，请看清楚再扑过去——喂，已经晚了！」',
    chapterJp: 'ミミックの洞窟',
    objectiveType: 'boss',
    killTarget: 36,
    bossKind: 'mimicKing',
    spawnInterval: [0.9, 0.52],
    pool: [
      { kind: 'slime', weight: 3 },
      { kind: 'imp', weight: 2 },
      { kind: 'mimic', weight: 3 },
      { kind: 'garg', weight: 2 },
    ],
    floorTint: 0x2f2a3d,
    accent: '#c084fc',
    portalAfterKills: false,
  },
  {
    id: 3,
    title: '重甲魔导兵的隘口',
    subtitle: '「正面铠甲太硬？那就用穿透魔法，或者把子弹还回去。」',
    chapterJp: '魔導兵の関所',
    objectiveType: 'boss',
    killTarget: 52,
    bossKind: 'general',
    spawnInterval: [0.82, 0.45],
    pool: [
      { kind: 'imp', weight: 3 },
      { kind: 'skeleton', weight: 3 },
      { kind: 'shield', weight: 3 },
      { kind: 'garg', weight: 2 },
    ],
    floorTint: 0x343330,
    accent: '#fb7185',
    portalAfterKills: false,
  },
  {
    id: 4,
    title: '千年魔力的试炼场',
    subtitle: '「看起来只是普通的老太太？不，她正在偷偷压抑魔力。」',
    chapterJp: '千年の魔力試練',
    objectiveType: 'kills',
    killTarget: 78,
    spawnInterval: [0.74, 0.38],
    pool: [
      { kind: 'slime', weight: 2 },
      { kind: 'skeleton', weight: 3 },
      { kind: 'garg', weight: 3 },
      { kind: 'shield', weight: 2 },
      { kind: 'mimic', weight: 2 },
    ],
    floorTint: 0x21383b,
    accent: '#5eead4',
    portalAfterKills: true,
  },
  {
    id: 5,
    title: '断头台阿乌拉',
    subtitle: '「阿乌拉，自裁吧。」',
    chapterJp: '断頭台のアウラ',
    objectiveType: 'boss',
    killTarget: 26,
    bossKind: 'aura',
    spawnInterval: [0.85, 0.55],
    pool: [
      { kind: 'skeleton', weight: 4 },
      { kind: 'imp', weight: 2 },
    ],
    floorTint: 0x2c2036,
    accent: '#e879f9',
    portalAfterKills: false,
  },
];

export const RELICS: RelicDef[] = [
  {
    id: 'star_cluster',
    name: '星屑连星书',
    subtitle: '伊蕾娜的魔弹分裂',
    cost: 65,
    maxLevel: 4,
    icon: 'star',
    desc: (lv) => `伊蕾娜每次射击额外 +1 枚星屑魔弹，魔弹伤害 +12%。（当前 ${lv} 级）`,
  },
  {
    id: 'zoltraak_plus',
    name: '杀人魔法·极手抄本',
    subtitle: '芙莉莲的穿透长枪',
    cost: 70,
    maxLevel: 4,
    icon: 'bolt',
    desc: (lv) => `芙莉莲的 Zoltraak 穿透 +1、光束宽度与威力提升（伤害 +15%）。（当前 ${lv} 级）`,
  },
  {
    id: 'flamme_book',
    name: '大魔法师的残页',
    subtitle: '全队基础魔力强化',
    cost: 55,
    maxLevel: 5,
    icon: 'book',
    desc: (lv) => `两位魔女的全部攻击力 +16%。（当前 ${lv} 级）`,
  },
  {
    id: 'feather',
    name: '风精灵羽毛笔',
    subtitle: '旅人的脚程与身法',
    cost: 50,
    maxLevel: 4,
    icon: 'wind',
    desc: (lv) => `移动速度 +8%，冲刺冷却缩短 12%。（当前 ${lv} 级）`,
  },
  {
    id: 'pot',
    name: '旅团便携炖菜锅',
    subtitle: '热乎乎就是正义',
    cost: 48,
    maxLevel: 5,
    icon: 'heart',
    desc: (lv) => `最大生命 +20，并立即恢复 35 点生命。（当前 ${lv} 级）`,
  },
  {
    id: 'magnet',
    name: '金货收集戒指',
    subtitle: '灰之魔女强烈推荐的饰品',
    cost: 42,
    maxLevel: 4,
    icon: 'coin',
    desc: (lv) => `拾取吸附范围 +45%，金币获取量 +12%。（当前 ${lv} 级）`,
  },
  {
    id: 'prism',
    name: '双子星共鸣石',
    subtitle: '共振与同伴应援',
    cost: 62,
    maxLevel: 4,
    icon: 'gem',
    desc: (lv) => `共鸣值获取 +25%，菲伦与沙耶的援护冷却 -14%。（当前 ${lv} 级）`,
  },
  {
    id: 'muzzle',
    name: '宝箱怪护齿套',
    subtitle: '据说来自某个精疲力尽的精灵',
    cost: 38,
    maxLevel: 1,
    icon: 'shield',
    desc: () => `获得后永久：普通宝箱怪扑咬伤害减半，击杀宝箱怪的金币翻倍！`,
  },
  {
    id: 'mirror',
    name: '旋风反射魔镜',
    subtitle: '灰之旋风的进阶心得',
    cost: 58,
    maxLevel: 3,
    icon: 'mirror',
    desc: (lv) => `灰之旋风持续时间 +1 秒，反射魔弹的伤害 +60%。（当前 ${lv} 级）`,
  },
  {
    id: 'moon_wheel',
    name: '月矩力星盘',
    subtitle: '挪德卡莱的月相星象仪',
    cost: 85,
    maxLevel: 1,
    icon: 'ring',
    desc: () => '注入「月矩力」：水系+雷系触发【月感电】银紫月刃雷链、草+水触发【月绽放】月光花环、岩+元素触发【月结晶】月华晶盾！',
  },
  {
    id: 'elem_cup',
    name: '翠影元素杯',
    subtitle: '封存七元素原力的圣杯',
    cost: 50,
    maxLevel: 4,
    icon: 'gem',
    desc: (lv) => `元素精通 +110（大幅提升剧变反应伤害与蒸发/融化/激化倍率）。（当前 ${lv} 级，共 ${lv * 110} 精通）`,
  },
  {
    id: 'eidolon_seat',
    name: '星魂命座 · 灰之双子',
    subtitle: '突破命之座 C1—C6',
    cost: 65,
    maxLevel: 6,
    icon: 'star',
    desc: (lv) => `每级全伤 +6%。命座节点：C2 星屑魔弹 +1｜C3 Zoltraak 穿透 +1｜C4 暴击率 +12%｜C5 共鸣/合体充能 +35%｜C6 全伤额外 +22% 觉醒。（当前 C${lv}）`,
  },
];

export const BLESSINGS: BlessingDef[] = [
  { id: 'bounce', name: '流星折返', icon: 'star', desc: '伊蕾娜的星屑魔弹命中后可弹射至附近另一只魔物（可叠加）。', maxLevel: 3 },
  { id: 'frost', name: '冰雾权柄', icon: 'snow', desc: '两位魔女的攻击附带寒雾，使命中的敌人移动速度降低 18%。', maxLevel: 3 },
  { id: 'orbitals', name: '星环卫星', icon: 'ring', desc: '召唤一颗环绕角色旋转的星形护盾，碾碎碰到的魔物并抵消敌方魔弹。', maxLevel: 3 },
  { id: 'crit', name: '弱点洞悉', icon: 'eye', desc: '所有攻击暴击率 +12%，暴击造成 1.85 倍伤害。', maxLevel: 3 },
  { id: 'power', name: '魔力增幅咏唱', icon: 'bolt', desc: '全队所有魔法伤害 +14%。', maxLevel: 6 },
  { id: 'speed', name: '疾风扫帚油', icon: 'wind', desc: '移动速度 +8%，冲刺冷却缩短 8%。', maxLevel: 4 },
  { id: 'vitality', name: '精灵的韧性', icon: 'heart', desc: '最大生命 +18，立即恢复 25 点生命。', maxLevel: 5 },
  { id: 'lifesteal', name: '汲取魔纹', icon: 'drop', desc: '击杀魔物时有 5% 概率恢复 4 点生命。', maxLevel: 4 },
  { id: 'prism_xp', name: '共鸣催化剂', icon: 'gem', desc: '共鸣值与经验魔晶获取量 +22%。', maxLevel: 4 },
  { id: 'gold_greed', name: '灰之财运', icon: 'coin', desc: '金币获取量 +22%，拾取范围 +30%。', maxLevel: 4 },
  { id: 'assist_haste', name: '同伴的默契', icon: 'users', desc: '菲伦与沙耶的援护冷却缩短 18%，切换入场冲击波冷却缩短。', maxLevel: 3 },
  { id: 'mirror_aura', name: '星幕折射', icon: 'shield', desc: '灰之旋风持续时间 +0.8 秒，冷却略微缩短；芙莉莲障壁护盾更持久。', maxLevel: 2 },
  { id: 'elem_em', name: '元素精通沙漏', icon: 'ring', desc: '元素精通 +80：剧变反应伤害与蒸发、融化、激化增幅进一步提高。', maxLevel: 4 },
  { id: 'reaction_amp', name: '元素反应增幅仪', icon: 'bolt', desc: '超载、超导、感电、扩散、绽放等剧变反应的范围伤害额外 +25%。', maxLevel: 3 },
  { id: 'amp_focus', name: '星月增幅咒式', icon: 'gem', desc: '蒸发、融化、超激化与蔓激化的伤害倍率额外 +0.25。', maxLevel: 3 },
];

export const PROLOGUE: StorySlide[] = [
  {
    image: assetUrl('art/key_art.jpg'),
    title: '序 · 在流星交错的地方',
    subtitle: 'WANDERING WITCH × FRIEREN',
    lines: [
      { speaker: 'narrator', text: '北方的国境线上，藏着一个传闻：古代大魔法师「弗拉梅」遗落了一座秘密书库，里面收着连一千年的精灵都没读过的魔法书。' },
      { speaker: 'elaina', text: '古代魔法书？听上去就值不少钱……咳，我是说，充满了值得记录的冒险价值。出发出发！' },
      { speaker: 'frieren', text: '（扫帚破风而来）让一让，小姑娘。那本书库里的魔法书，我先预定了。' },
      { speaker: 'elaina', text: '说谁小姑娘呢！我可是堂堂灰之魔女伊蕾娜——哇啊？！' },
      { speaker: 'narrator', text: '两道流星在半空撞了个满怀。紧接着，下方的山谷里亮起了密密麻麻的紫色魔眼——魔族的军团，似乎也盯上了那座书库。' },
      { speaker: 'frieren_cast', text: '反正都被包围了。小姑娘，跟得上我的魔法吗？' },
      { speaker: 'elaina', text: '这句话原样奉还！跟上我的扫帚，可别掉队了，老前辈。' },
    ],
  },
];

export const CAMP_EVENTS: Record<string, CampEvent> = {
  afterAct1: {
    id: 'afterAct1',
    image: assetUrl('art/camp_art.jpg'),
    eyebrow: '第 1 章 · 旅间小憩',
    title: '第一夜的篝火与牛角面包',
    intro: [
      { speaker: 'elaina', text: '呼——总算甩开了。刚才你的青色魔法好厉害，虽然跟我的星星比还差一点点啦。' },
      { speaker: 'frieren', text: '那个叫「普通攻击魔法·改良版」，教给我的老师管它叫杀人魔法。对了，小姑娘你几岁了？' },
      { speaker: 'elaina', text: '淑女不回答年龄！……不过听你这么说，你看起来像是一千岁？开玩笑的，哈哈……你为什么不笑？' },
      { speaker: 'frieren_happy', text: '一千岁零几个月吧。生日蛋糕插蜡烛会很麻烦，所以我早就不数了。' },
      { speaker: 'elaina_smile', text: '…………我收回刚才的「开玩笑」。喂，你不会真的是古代人吧？！总之先吃点东西吧，篝火边我都铺好毯子了。' },
    ],
    options: [
      { label: '做一锅热腾腾的旅团炖菜', desc: '伊蕾娜最拿手的料理，驱散夜里的寒气。', effectText: '生命回满，最大生命 +15', apply: 'stew' },
      { label: '围坐在火边交换魔导书心得', desc: '芙莉莲倾囊相授「魔力压缩」，伊蕾娜分享「风之轨迹」。', effectText: '全体伤害 +12%，共鸣获取 +15%', apply: 'study' },
      { label: '清点今天的战利品钱袋', desc: '把魔物掉落的魔晶碎屑熔铸成通用金币。', effectText: '立即获得 110 金币', apply: 'gold' },
    ],
  },
  afterAct2: {
    id: 'afterAct2',
    image: assetUrl('art/mimic_art.jpg'),
    eyebrow: '第 2 章 · 洞窟名场面',
    title: '宝箱里到底有谁？',
    intro: [
      { speaker: 'narrator', text: '战胜宝箱怪之王后，洞窟深处露出一间堆满箱子的密室。伊蕾娜一个没看住——只听见身后传来「哐当」一声。' },
      { speaker: 'elaina_smile', text: '芙莉莲小姐……你为什么会笑眯眯地坐在宝箱里面？那是空的装饰箱啊！' },
      { speaker: 'frieren_happy', text: '你不觉得吗？被宝箱包围的感觉，就像睡在金币堆里。我刚才还把脖子上的项链好好欣赏了一遍。' },
      { speaker: 'elaina', text: '你的鉴赏力能不能用在别的东西上！刚才如果不是我拉住你的领子，你就跟宝箱怪之王一起睡觉了！' },
      { speaker: 'narrator', text: '伊蕾娜一边叹气，一边郑重其事地把「千年大魔法师的宝箱癖好」写进了当天的旅行日记，字迹工整，配图详尽。' },
    ],
    options: [
      { label: '把这一页插画送给她做纪念', desc: '芙莉莲非常受用，决定认真教你一个压箱底的本事。', effectText: '芙莉莲伤害额外 +25%，立即回复 30 生命', apply: 'portrait_gift' },
      { label: '顺手牵走密室里的保险箱', desc: '伊蕾娜从箱底夹层摸出了一袋真正的金币。', effectText: '获得 130 金币，宝箱怪伤害再降低', apply: 'loot_safe' },
    ],
  },
  afterAct3: {
    id: 'afterAct3',
    image: assetUrl('art/camp_art.jpg'),
    eyebrow: '第 3 章 · 隘口夜话',
    title: '银河、炖菜与半睡半醒的精灵',
    intro: [
      { speaker: 'elaina', text: '菲伦刚才用魔法传信说，她和沙耶已经绕到北口帮我们挡住追兵了。……你又要睡着了？' },
      { speaker: 'frieren', text: '嗯……长途飞行之后困得不行。伊蕾娜，你旅行的时候，会觉得一百年很长吗？' },
      { speaker: 'elaina', text: '对我来讲，一年就已经能发生好多事了。也许一百年很长……但路上的每一天，都不是多余的吧。' },
      { speaker: 'frieren', text: '（打了个小小的哈欠）说得也是。日记借我看一眼……不要写我流口水，我没流。' },
      { speaker: 'elaina_smile', text: '写了。「今天精灵睡得像个小孩子」，还要加一句「她连梦话都在念宝箱」。' },
    ],
    options: [
      { label: '再给她披一件斗篷，自己守夜冥想', desc: '在篝火余温里静静恢复魔力和体力。', effectText: '生命回满，冲刺冷却缩短 15%', apply: 'watch' },
      { label: '连夜练习双人合击魔法', desc: '让星光与杀人魔法在同一个魔法阵里共鸣。', effectText: '共鸣立即充满 100，全队伤害 +10%', apply: 'dual_train' },
    ],
  },
  afterAct4: {
    id: 'afterAct4',
    image: assetUrl('art/boss_art.jpg'),
    eyebrow: '最终章 · 战前',
    title: '黄金天秤的主人',
    intro: [
      { speaker: 'narrator', text: '试炼场尽头的大门缓缓打开，月光照进荒废的礼拜堂。披着紫黑色长裙的魔族大将浮在半空，手里提着一杆金色的天平。' },
      { speaker: 'aura', text: '我是「断头台」阿乌拉。在我这杆「服从天秤」面前，魔力的多寡决定一切。魔力低的一方，灵魂将永远服从于我。' },
      { speaker: 'frieren', text: '（平静地抬起法杖）……我活了上千年，大部分时间里都在刻意压低自己的魔力。' },
      { speaker: 'aura', text: '什么？那又如何？区区魔力量，我的天秤不会说谎——' },
      { speaker: 'elaina_smile', text: '（凑近小声）她完了。我作为天才魔女看得出来，你身边这位老前辈的魔力深得像海一样……准备好了吗？一起把她掀翻吧！' },
    ],
    options: [
      { label: '亮出旅团的全部底牌！', desc: '进入最终决战。击败阿乌拉后，还需要完成最后的「魔力天秤」对决。', effectText: '生命回满，携全部魔法书迎战阿乌拉', apply: 'final_battle' },
    ],
  },
};

export const ENDING: StorySlide[] = [
  {
    image: assetUrl('art/key_art.jpg'),
    title: '终章 · 旅途仍在继续',
    subtitle: 'THE STORY CONTINUES',
    lines: [
      { speaker: 'narrator', text: '金色的天秤碎裂在月光下。阿乌拉的不死军团随着主人的倒下化作尘埃，礼拜堂重归寂静。' },
      { speaker: 'frieren', text: '「服从天秤」，原来是这种构造的魔法……改天回去让菲伦也研究一下。啊，那边书架里果然有没见过的魔法书！' },
      { speaker: 'elaina', text: '等等我！一人一半，不准全塞进你自己的包里！……呼呼，别小看我灰之魔女的速度。' },
      { speaker: 'narrator', text: '后来，伊蕾娜的旅行日记里多了一篇很受欢迎的章节。标题是——《与一千岁的宝箱爱好者同行》。而在新的一页开头，她端端正正地写着：旅途仍将继续。' },
    ],
  },
];

export const GALLERY_ITEMS = [
  {
    src: assetUrl('art/key_art.jpg'),
    title: '《流星交错的地方》',
    tag: '主视觉 · 双子魔女的初遇',
    desc: '一位为了魔法书而活的千年精灵，一位为了看遍世界而出发的灰之魔女。当青色杀人魔法与金色星屑在同一片夜空亮起，魔族的军队开始怀疑人生。',
  },
  {
    src: assetUrl('art/mimic_art.jpg'),
    title: '《宝箱里到底有谁？》',
    tag: '名场面 · 宝箱怪事件',
    desc: 'Frieren：「我只是想近距离观察一下宝箱的材质。」Elaina：「我已经把这一页写进日记了，一个字都不会少写。」',
  },
  {
    src: assetUrl('art/camp_art.jpg'),
    title: '《银河下的热炖菜》',
    tag: '旅间日常 · 篝火小憩',
    desc: '千年的时光在星光下流淌，旅人的日记在篝火边翻页。今天也平安地活着，吃到了热腾腾的饭菜——这就是旅途的幸福。',
  },
  {
    src: assetUrl('art/boss_art.jpg'),
    title: '《服从天秤》',
    tag: '决战 · 断头台阿乌拉',
    desc: '魔力的天秤衡量着积累与傲慢。当隐藏了千年的魔力真正释放时，连月光都会为之退避。',
  },
];

export interface CodexEntry {
  id: string;
  title: string;
  role: string;
  color: string;
  desc: string;
  stats: string[];
}

export const CODEX: CodexEntry[] = [
  { id: 'elaina', title: '伊蕾娜', role: '灰之魔女 · 本作战术位 A', color: '#f0b929', desc: '骑着扫帚周游各国的天才魔女。性格有点小自恋、精打细算，魔法范围灵活。切换到她时可释放「灰风护体」，把身边的敌方魔弹反弹回去。', stats: ['普攻：三向星屑魔弹（可升级弹道与弹射）', '特技：灰之旋风——持续伤害并反弹敌弹', '被动：精打细算，金币获取 +25%'] },
  { id: 'frieren', title: '芙莉莲', role: '葬送的芙莉莲 · 本作战术位 B', color: '#5eead4', desc: '活了上千年的精灵魔法使，生平爱好是收集稀奇古怪的魔法书和……观察宝箱。切换她时可释放「魔力解放」，向八方激射杀人魔法。', stats: ['普攻：Zoltraak 穿透长枪，可贯穿重甲魔导兵', '特技：绝对防御障壁——护身六角盾 + 八方散射', '被动：魔力隐藏，能提前看穿宝箱怪'] },
  { id: 'mimic', title: '宝箱怪一族', role: '伪装魔物 · 本座老熟人', color: '#d69900', desc: '伪装成宝箱的魔物，专门伏击贪心（或明知故犯）的旅人。被它咬住虽然痛，但它肚子里的金币也是真的多。芙莉莲在场时，宝箱怪头顶会出现「！」预警。', stats: ['特征：偶尔轻微晃动，靠近时露出獠牙', '对策：保持距离用魔法轰开，或用旋风反弹', '掉落：丰厚的金币与经验魔晶'] },
  { id: 'shield', title: '重甲魔导兵', role: '正面护盾魔物', color: '#fb7185', desc: '举着巨大铁盾推进的魔族士兵，从正面射来的普通魔弹会被盾牌弹开。它似乎觉得正面无敌就万事大吉了。', stats: ['弱点：芙莉莲的穿透 Zoltraak 可直接穿盾', '弱点：绕到背后，或冲刺闪到侧翼', '弱点：伊蕾娜反弹的魔弹从背后命中'] },
  { id: 'aura', title: '「断头台」阿乌拉', role: '大魔族 · 最终首领', color: '#e879f9', desc: '统领不死军团的魔族大将，手持黄金「服从天秤」。魔力比她低的人会被天秤束缚灵魂。只是这一次，她遇上了活了上千年、从不把魔力摆在明面上的精灵。', stats: ['阶段一：黄金天秤飞刃与不死军团召唤', '阶段二：服从天平领域压制（躲开金色法阵）', '终结：击破至 25% 后按住 E 释放千年魔力完成处刑'] },
];

// ================= DLC / 联动扩展：合体奥义与刀剑神域特别篇 =================

export const SAO_ACTS: ActDef[] = [
  {
    id: 101,
    title: '第 74 层 · 数据森林裂隙',
    subtitle: '「在这里魔法叫剑技，念咒要先看菜单栏？」',
    chapterJp: 'Aincrad System Layer 74',
    objectiveType: 'kills',
    killTarget: 48,
    spawnInterval: [0.85, 0.48],
    pool: [
      { kind: 'kobold', weight: 4 },
      { kind: 'beetle', weight: 3 },
      { kind: 'slime', weight: 1 },
    ],
    floorTint: 0x17322c,
    accent: '#34d399',
    portalAfterKills: true,
  },
  {
    id: 102,
    title: '第 75 层 · 崩坏斗技场',
    subtitle: '「狗头人领主的战斧，别硬吃它的下劈！」',
    chapterJp: 'Illfang · Corrupted Data',
    objectiveType: 'boss',
    killTarget: 40,
    bossKind: 'koboldLord',
    spawnInterval: [0.82, 0.5],
    pool: [
      { kind: 'kobold', weight: 4 },
      { kind: 'beetle', weight: 2 },
      { kind: 'skeleton', weight: 1 },
    ],
    floorTint: 0x2c2522,
    accent: '#fb923c',
    portalAfterKills: false,
  },
  {
    id: 103,
    title: '顶层回廊 · 管理者之影',
    subtitle: '「神圣剑希兹克利夫——哪怕是残响，也配得上全力一击。」',
    chapterJp: '«The Commander» System Echo',
    objectiveType: 'boss',
    killTarget: 30,
    bossKind: 'heathcliff',
    spawnInterval: [0.8, 0.48],
    pool: [
      { kind: 'kobold', weight: 3 },
      { kind: 'beetle', weight: 2 },
      { kind: 'shield', weight: 1 },
    ],
    floorTint: 0x222d3a,
    accent: '#fbbf24',
    portalAfterKills: false,
  },
];

Object.assign(CAMP_EVENTS, {
  afterSao1: {
    id: 'afterSao1',
    image: assetUrl('art/sao_meet.jpg'),
    eyebrow: '刀剑特别篇 · 第 74 层营地',
    title: '技能冷却与魔力回路的辩论会',
    intro: [
      { speaker: 'kirito', text: '你们两个……真的不是这款游戏里的隐藏 NPC 吗？放魔法居然不用喊技能名，直接抬手就来？' },
      { speaker: 'frieren', text: '喊名字多麻烦。我用的这招你们叫「杀人魔法」，其实是很普通的攻击魔法哦——只是用了几百年比较熟练。' },
      { speaker: 'asuna', text: '几百年……！好厉害，不过你看上去比我还年轻。那你们那边战斗不用等技能冷却吗？' },
      { speaker: 'elaina', text: '冷却？那是什么？……啊，是指我骑扫帚跑累了想偷懒休息的时候吗？那确实有！' },
      { speaker: 'kirito', text: '（扶额苦笑）完全沟通不了，但又好像很有说服力。行了，前面 75 层的信号很不对劲，休整一下再出发吧！' },
    ],
    options: [
      { label: '向桐人讨教「剑技步法」', desc: '他教你怎么用最小的动作避开斧刃——虽然全程没提魔力两个字。', effectText: '移动速度 +10%，冲刺冷却缩短 16%', apply: 'sao_step' },
      { label: '享用亚丝娜特制蜂蜜吐司', desc: '亚丝娜从道具栏里掏出的料理！伊蕾娜的呆毛已经快乐起来了。', effectText: '生命回满、最大生命 +20，桐人亚丝娜援护冷却 -15%', apply: 'sao_toast' },
      { label: '用魔法扫描数据晶核', desc: '芙莉莲把发光的绿色数据结晶拆成了金币和魔力，桐人看呆了。', effectText: '获得 140 金币，合体奥义槽立即充能 +60%', apply: 'sao_crystal' },
    ],
  } as CampEvent,
  afterSao2: {
    id: 'afterSao2',
    image: assetUrl('art/sao_boss.jpg'),
    eyebrow: '刀剑特别篇 · 顶层回廊门前',
    title: '黄金十字与神圣剑之影',
    intro: [
      { speaker: 'narrator', text: '击败异变的狗头人领主后，斗技场尽头升起一座白金色传送门。门后站着一个披着深红披风、手持十字大盾的高大身影——那是属于系统管理者的轮廓。' },
      { speaker: 'kirito', text: '……希兹克利夫的模印？不对，只是系统把这段战斗数据留了下来，成了守门残响。但「神圣剑」的格挡绝对是真的。' },
      { speaker: 'asuna', text: '他举盾的时候正面硬攻几乎无效。在他收盾的间隙——我会用突刺打开节奏，你们就用魔法一口气压上去！' },
      { speaker: 'frieren', text: '盾后面的人本身并不硬。我的魔法，最喜欢打穿这种自信满满的东西。' },
      { speaker: 'elaina_smile', text: '而且我们四个一起上的话，就是他的「盾」比较硬，还是我们的弹幕比较密呢？' },
    ],
    options: [
      { label: '四人整队，全力以赴！', desc: '准备进入魔法书工坊做最后补给，随后迎战管理者残响。', effectText: '立即回复 40 点生命', apply: 'sao_ready' },
    ],
  } as CampEvent,
});

export const SAO_PROLOGUE: StorySlide[] = [
  {
    image: assetUrl('art/sao_meet.jpg'),
    title: '刀剑特别篇 · 会发光的绿色魔导书',
    subtitle: 'WANDERING WITCH × FRIEREN × SWORD ART ONLINE',
    lines: [
      { speaker: 'narrator', text: '离开弗拉梅书库的前一晚，芙莉莲在一座旧书摊的最底层，翻到了一本画风极其格格不入的「魔导书」。封面没有书名，只有一行发光的绿色文字：«SYSTEM MENU —— 攻略开始»。' },
      { speaker: 'frieren', text: '哦呀？不需要念咒文就会自己发光的魔法书……这个世界的智慧真了不起。翻一页看看。' },
      { speaker: 'elaina', text: '前辈，你有没有觉得周围的书架在变成方块？而且地板上的花纹在发绿光——哇啊？！' },
      { speaker: 'narrator', text: '绿光吞没书摊。等伊蕾娜再次踩到实地，四周已经是漂浮着半透明绿色视窗的巨大浮空城。而在她们面前，站着两个持有刀剑的人。' },
      { speaker: 'kirito', text: '什么人？！……不对，你们的头顶没有玩家光标，也没有怪物血条。你们是「玩家」吗？' },
      { speaker: 'asuna', text: '桐人，先别拔剑这么凶嘛。你看她们手里的扫帚和法杖——是别的「世界」的人哦。两位好，我叫亚丝娜，这位是桐人！' },
      { speaker: 'elaina', text: '我是旅行中的灰之魔女伊蕾娜，旁边这位是活了上千年、平时负责掀桌子的芙莉莲。这里……是叫「艾恩葛朗特」的地方？' },
      { speaker: 'frieren', text: '（眼睛一亮，盯着浮在半空的绿色系统窗口）这个世界的人，把魔法书和工具都做成这种半透明的小板子吗？我想拆一个带回去研究。' },
      { speaker: 'kirito', text: '别拆系统面板啊！……不过既然来都来了，前面迷宫区突然涌出大量变异数据怪，我们一起清出一条路吧。两位，借你们的力量一用！' },
    ],
  },
];

export const SAO_ENDING: StorySlide[] = [
  {
    image: assetUrl('art/sao_final.jpg'),
    title: '特别篇终章 · 魔法与剑的交叉点',
    subtitle: 'SYSTEM CLEAR · CONGRATULATIONS',
    lines: [
      { speaker: 'narrator', text: '金色十字在齐射的星光与青光中碎裂。头顶的浮空城穹顶传来清脆的提示音——«CONGRATULATIONS · 区域净化完成»。巨大的绿色光门在四人中央缓缓展开。' },
      { speaker: 'kirito', text: '干得漂亮，两位「魔法使」。说实话，看你们不用剑技就能打出那种火力，我差点想转行学魔法了。' },
      { speaker: 'asuna', text: '下次再来我们世界的话，欢迎来我家做客！我请你们吃真正的蜂蜜吐司，不用从魔物肚子里爆出来的那种哦。' },
      { speaker: 'elaina', text: '一定一定！不过先说好——这个绿色门，真是回我们世界的路吧？不会又传送到狗头人厨房吧？' },
      { speaker: 'frieren', text: '放心，我已经把门上的坐标刻下来了。另外……（摊开手，掌心躺着一枚还在发光的绿色系统水晶）这个小纪念品，我留一个。' },
      { speaker: 'kirito', text: '那是系统菜单核心的碎片吧喂？！算了……旅途愉快，灰之魔女，还有……一千岁的大魔法师。' },
      { speaker: 'narrator', text: '光门合拢前，伊蕾娜在日记里工工整整地添了一行：「今天学会了新名词——技能冷却。但我还是更喜欢我的魔法，不用等它休息。」' },
    ],
  },
];

RELICS.push(
  {
    id: 'flash_blade',
    name: '细剑·闪烁之光残片',
    subtitle: '刀剑特别篇 · 亚丝娜的剑技心得',
    cost: 58,
    maxLevel: 4,
    icon: 'bolt',
    desc: (lv) => `暴击率 +6%，全队伤害 +8%。（当前 ${lv} 级）`,
  },
  {
    id: 'dual_heart',
    name: '双核共鸣回路',
    subtitle: '刀剑特别篇 · 让魔法与魔法同频',
    cost: 72,
    maxLevel: 3,
    icon: 'users',
    desc: (lv) => `合体奥义槽充能速度 +30%。（当前 ${lv} 级）`,
  },
);

GALLERY_ITEMS.push(
  {
    src: assetUrl('art/cutin_elaina.jpg'),
    title: '《灰星终结 · 第一式》',
    tag: '合体奥义演出 · 风之聚灵',
    desc: '「风啊，把路上的尘埃和敌人都吹到一起吧！」——灰之魔女张开风眼法阵，把一切对手卷入她的星屑漩涡。',
  },
  {
    src: assetUrl('art/cutin_frieren.jpg'),
    title: '《极天一线 · 第二式》',
    tag: '合体奥义演出 · 限定解除',
    desc: '当风眼把所有目标锁死在一条直线上，接下来只需要一颗足够大的杀人魔法。双眼中倒映着千年不变的冷静。',
  },
  {
    src: assetUrl('art/sao_meet.jpg'),
    title: '《没有光标的旅人》',
    tag: '刀剑联动 · 两界相遇',
    desc: '黑衣剑士与闪光少女面前出现了两个没有玩家光标的异乡魔法使。语言不通没关系，刀和法杖指向的是同一个方向。',
  },
  {
    src: assetUrl('art/sao_final.jpg'),
    title: '《系统净化完成》',
    tag: '刀剑联动 · 四人合战',
    desc: '星爆气流斩、圣母圣咏、星屑魔弹与杀人魔法在同一片浮空城上空同时绽放——这是只属于这一次旅程的攻略阵容。',
  },
);

CODEX.push(
  { id: 'kirito', title: '桐人', role: '黑衣剑士 · 援护键【3】', color: '#f59e0b', desc: '拥有超高剑技反应的黑衣剑士。应援技能「星爆气流斩」会瞬间突进到敌人密集处连续挥出 16 记十字与斜斩剑光，无视护盾，单点爆发极强。', stats: ['技能：星爆气流斩（16 连击）', '特点：无视重甲盾牌格挡，锁定首领高伤', '冷却：约 22 秒'] },
  { id: 'asuna', title: '亚丝娜', role: '闪光 · 援护键【4】', color: '#fb7185', desc: '以速度著称的「闪光」细剑士。应援技能「圣母圣咏」用极快的金色突刺贯穿敌阵，收尾绽放圣咏十字并立刻为旅团恢复生命。', stats: ['技能：圣母圣咏（11 连突刺 + 终结）', '特点：附带回血，清理直线敌潮', '冷却：约 25 秒'] },
  { id: 'heathcliff', title: '「神圣剑」残响 / 狗头人领主', role: '刀剑特别篇首领', color: '#fbbf24', desc: '系统回廊中保留下来的强敌数据。狗头人领主挥舞巨斧跳劈并召唤小弟；希兹克利夫残响能展开「神圣剑」金色十字大盾格挡伤害，并释放「日蚀」旋转光刃与十字制裁。', stats: ['对策：首领举金盾时换角度或等盾收起', '对策：用合体奥义沿直线避开小怪集火首领', '合体奥义键：C 或 同时按 Q+E'] },
);

GALLERY_ITEMS.push(
  { src: assetUrl('art/bofuri_key.jpg'), title: '《全点防御力与恶食黑盾》', tag: '绝对防御篇 · 主视觉', desc: '梅普露高举巨盾「暗夜之影」，身后是超加速的双刀莎莉与盘旋喷吐毒雾的毒龙。在一个怕痛的少女眼里，再凶的 BOSS 也只是食材。' },
  { src: assetUrl('art/bofuri_camp.jpg'), title: '《大枫树的松饼茶会》', tag: '绝对防御篇 · 公会营地', desc: '战斗结束后的篝火旁，梅普露大口吃着枫糖浆松饼，莎莉优雅地品茶，结衣和麻衣举着大锤跃跃欲试。大枫树的规矩：开心第一，数值第二。' },
  { src: assetUrl('art/bofuri_mech.jpg'), title: '《机械神降临》', tag: '绝对防御篇 · 觉醒形态', desc: '黑白相间的巨型机械装甲展开四基浮游炮，紫晶核心在胸口闪耀——面对官方热修与「防御贯穿」，她的答案是连机甲一起吃掉。' },
  { src: assetUrl('art/yuan_key.jpg'), title: '《圣龙执笔》', tag: '元尊篇 · 主视觉', desc: '周元手持天元笔，金红源纹在笔尖流转；夭夭立于月色与冰莲之间，金色圣龙盘旋于苍穹。失落的圣龙气运，终将由这一笔亲手夺回。' },
  { src: assetUrl('art/yuan_dragon.jpg'), title: '《蟒雀吞龙 · 法域破霄》', tag: '元尊篇 · 宿命对决', desc: '紫色蟒气运与九爪紫金神龙在雷云中正面相撞，周元与武煌隔空交锋。属于大周太子的东西，谁也夺不走第二次。' },
);

CODEX.push(
  { id: 'maple', title: '梅普露（本条枫）', role: '《绝对防御》可操作角色 · Q 切换', color: '#c084fc', desc: '因为太怕痛就把防御力点满的少女。黑甲与巨盾「暗夜之影」不仅格挡一切攻击，还能通过「恶食」把敌人、弹幕甚至 BOSS 技能当作食物吞下去，转化为魔力与进化素材。', stats: ['核心：按住 F / 右键举盾（前 0.3 秒完美盾反反弹金色追踪枪）', '技能：E 恶食（吃怪吃弹回充能）/ R 毒龙吐息 / C 机械神觉醒', '名言：「一点都不痛！腹肌厉害吧！」'] },
  { id: 'sally', title: '莎莉（白峰理沙）', role: '《绝对防御》伙伴 · Q 切换出战', color: '#a78bfa', desc: '游戏高玩理沙的银发双刀号，「大枫树」真正的战术大脑。以超加速与残影闪避穿梭敌阵，在你操作梅普露或莎莉时，另一位伙伴始终跟随协战。', stats: ['核心：超高移速与暴击，技能 2「双子破坏锤」范围重击', '被动：Sally Dodge 高概率闪避敌弹并积累共鸣', '切换：Q / Tab 双人互换，带冲击波清场'] },
  { id: 'zhouyuan', title: '周元 · 圣龙执笔', role: '《元尊》可操作主角 · 天元笔主人', color: '#fbbf24', desc: '天生圣龙气运被夺、八脉尽废的大周太子。以苍渊所授天元笔重聚源气，体内怨龙毒化为血红气府毒龙气。天元笔九道源纹随渡劫逐一点亮，第九纹「天元」可展开囚禁圣者的天元黑界。', stats: ['形态：Q 切换文（远程源纹飞笔/大风雷）与武（近身重笔/龙碑手）', '源纹：按住 F / 右键在地面画阵，阵内聚怪减速并增幅自身', '终极：C 祖龙变（九源纹集齐开启天元黑界）', '伙伴：夭夭冰凰协战（1）、银影战傀（2）、吞吞吞弹护主'] },
  { id: 'yaoyao', title: '夭夭', role: '《元尊》神魂协战伙伴', color: '#67e8f9', desc: '身世神秘的清冷少女，先天神灵之体，眉心金印蕴藏无边神魂之力。总提着一只琉璃酒壶，对周元严厉却总在关键时刻出手护住他的心脉。', stats: ['协战：漂浮于周元侧后方自动发射冰莲源气弹', '主动：按 1 释放「冰凰神魂爆」冻结并重创周围敌人', '关系：周元的引路人，苍渊的弟子'] },
  { id: 'elem_sys', title: '星月元素反应系统', role: '《灰与葬送》V 键切换附魔', color: '#5eead4', desc: '融合七元素附着反应、月矩力三反应与韧性弱点击破。你出手的魔弹携带当前附魔元素（按 V 循环切换），跟随协战的伙伴自动使用异元素配合触发反应。', stats: ['反应：蒸发/融化（增幅）· 超载/超导/感电/扩散/燃烧/绽放（剧变）· 原激化（激化前置）· 冻结/结晶（控制与护盾）', '月矩力：在工坊购买「月矩力星盘」后解锁月感电、月绽放、月结晶', '弱点击破：剧变反应削减首领韧性，打空触发 BREAK 瘫痪与 30% 易伤', '命座：工坊购买「星魂命座」叠至 C6 觉醒双子'] },
)


GALLERY_ITEMS.push(
  { src: assetUrl('art/wistoria_key.jpg'), title: '《魔剑登塔 · 星屑与钢》', tag: '杖与剑联动篇 · 主视觉', desc: '威尔在魔术塔下挥剑斩碎紫色魔弹，左侧芙莉莲的青蓝魔法与右侧伊蕾娜的金紫魔法交织——不会魔法的剑士，与两位异界魔女在星空下并肩。' },
  { src: assetUrl('art/wistoria_elfaria.jpg'), title: '《冰之魔女的极光王冠》', tag: '杖与剑联动篇 · 爱尔法莉亚', desc: '冰之魔女爱尔法莉亚浮于巨型冰蓝法阵之上，极光与浮冰环绕着高塔。她脚下仰望的少年握着剑——十二年前「一起去看塔外星空」的约定，从未失效。' },
  { src: assetUrl('art/wistoria_thunder.jpg'), title: '《雷帝雷枪与斩雷之剑》', tag: '杖与剑联动篇 · 雷霆试炼', desc: '艾德沃教授的金色雷枪撕裂夜幕，威尔双手握剑在火星四溅中硬撼雷霆；远方深渊魔剑皇睁开紫瞳，见证剑与魔法的碰撞。' },
);

CODEX.push(
  { id: 'will_wistoria', title: '威尔 · 塞尔福特（联动篇）', role: '《魔剑登塔》可操作主角 · 零魔力纯剑士', color: '#38bdf8', desc: '在魔法至上的学院里天生无法使用魔法的少年，却拥有足以斩开魔弹的恐怖剑技与洞察力。为与塔顶的冰之魔女爱尔法莉亚重逢而执剑登塔，能将斩碎的魔弹「承载」在剑刃上化作元素之力。', stats: ['核心：挥剑剑弧直接斩碎敌方魔弹并装填承载魔力（右栏青金槽）', '弹反：按住 F / 右键，前 0.32 秒触发「极意弹反」反弹金色追踪剑枪并回复大量承载', '奥义：E 魔剑一闪（80 以上超载释放五道 Prism 星芒斩）/ R 魔剑 Prime 觉醒'] },
  { id: 'elfaria_wistoria', title: '爱尔法莉亚（冰之魔女）', role: '《魔剑登塔》剧情女主 · 冰附魔同伴', color: '#a5f3fc', desc: '雷瑟斯提亚的至高魔女之一，身披极光与冰晶冠冕的冰之女王。与威尔许下共赴塔外星空的约定，在威尔登塔时以冰魔法远程支援。', stats: ['Q 附魔：切换至爱尔法莉亚时，剑刃获得冰附魔并释放环形冰晶冻结波', '2 号协战：「冰晶降临」在敌群头顶落下 12 根巨型冰枪（预警圈后爆发范围冰伤与减速）'] },
  { id: 'edwalth_wistoria', title: '雷帝教授 · 艾德沃 & 魔剑皇阿兹达哈卡', role: '《魔剑登塔》两大首领', color: '#facc15', desc: '艾德沃是学院雷帝级教授，以漫天金色雷枪考验威尔的剑技；阿兹达哈卡则是盘踞「虚假之天」的深渊魔剑皇，六柄魔剑翼扭曲魔力，半血后展开「永夜魔剑降临」狂暴领域。', stats: ['对策艾德沃：雷枪洪流用 0.32s 完美弹反反击收益最大，落雷阵看金圈走位', '对策阿兹达哈卡：紫雷与赤火魔弹可弹反互撞触发「超载」清场，引力暗核注意反方向走位'] },
  { id: 'sword_react_sys', title: '魔剑承载元素反应', role: '《魔剑登塔》剑上高等元素论', color: '#fbbf24', desc: '将主篇七元素反应引入剑刃！敌人魔弹自带雷、火、水、冰、风元素：无主动附魔时斩弹会将该元素装填到剑上；若剑上已有元素，斩到异元素魔弹会直接引发剑载元素爆炸！', stats: ['Q 切换三系附魔：伊蕾娜（风·扩散传染）/ 芙莉莲（雷·感电链电与超导）/ 爱尔法莉亚（冰·冻结控场）', '魔剑承载：雷剑斩冰弹触发「超导」范围冰暴、风剑斩火弹触发「扩散·火」传染全屏', '强化：升级或营地获取魔剑铭刻阶位，最高 9 阶'] },
);


GALLERY_ITEMS.push(
  { src: assetUrl('art/atelier_key.jpg'), title: '《三魔女与银尖笔》', tag: '尖帽子工坊联动 · 烛光书房', desc: '可可在巨幅羊皮纸上画出金色几何法阵，芙莉莲执着羽毛笔认真观察，伊蕾娜托腮微笑——跨越作品的三位魔女第一次发现：原来魔法还可以这样被「画」出来。' },
  { src: assetUrl('art/atelier_ritual.jpg'), title: '《星环学院 · 双子法阵之夜》', tag: '尖帽子工坊联动 · 星图天幕', desc: '金与青两套巨型嵌套法阵铺满了古老学院的夜空与中庭，戴尖帽的魔法师们站在符文节点上，把光与风送上云端。' },
);

CODEX.push(
  { id: 'coco_atelier', title: '可可（尖帽子的魔法工坊）', role: '《星环绘阵工坊》联动向导 · 学徒魔法师', color: '#60a5fa', desc: '原本只是普通人女孩，偶然窥见「魔法是用特殊墨水画出来的」真相后拜入奇弗利门下学习法阵。相信不懂魔法的人也有触碰奇迹的权利，在「王冠同意测试」中用披风与船桨画出滑翔法阵一飞冲天。', stats: ['工坊身份：你的同级练习搭档，在羊皮纸边陪你度过六课课题', '经典桥段：留缺口风鞋阵、Skysoaring Seal 天翔滑翔阵、嵌套沙阵'] },
  { id: 'glyph_rule_atelier', title: '法阵三要素：印 · 楔符 · 外环', role: '《星环绘阵工坊》底层规则', color: '#fbbf24', desc: '元素印（Sigil）决定元素属性；楔符/符号（Signs / Keystones）决定元素呈现的形态（柱状、扩散、悬浮、推拉、束缚等）；最外层闭合圆环（Ring）激活一切。', stats: ['尺寸与工整：外环越大、圆越正，威力越大且越稳定', '符号反转：把符号倒过来画（游戏内双击或点「反转朝向」）效果反转——扩大变缩小、拉拽变排斥、重复变延迟蓄爆！', '禁则彩蛋：圆环内什么都不画，闭合瞬间会发生空环暴走爆炸'] },
  { id: 'atelier_guests', title: '伊蕾娜 & 芙莉莲（客座魔法讲师）', role: '《星环绘阵工坊》异界交流讲师', color: '#5eead4', desc: '受邀来到尖帽子工坊交流的两位旅行魔法使。伊蕾娜惊叹于「无需血统、人人皆可执笔」的硬魔法体系；芙莉莲则对「留一线缺口随时开关法阵」的埋伏用法赞不绝口。', stats: ['互动：课题清单与试演中会根据你画出的法阵给出专属评价', '法阵手账：你保存的每一枚自创法阵都可以随时一键载入继续实验'] },
);


GALLERY_ITEMS.push(
  { src: assetUrl('art/card_key.jpg'), title: '《星月牌桌 · 双魔女的初次对局》', tag: '星月牌馆 · 七圣幻牌主视觉', desc: '深空天文台的长桌上刻满金色星盘，伊蕾娜摇着风元素魔弹扇形手牌，芙莉莲指尖凝出冰晶魔法阵；火、雷、风、冰的宝石元素骰在桌面上滚出璀璨轨迹。' },
  { src: assetUrl('art/card_legend.jpg'), title: '《黄金传说卡 · 星穹共鸣》', tag: '星月牌馆 · 传说卡包启示', desc: '当镇馆秘藏卡包被打开，一张巨大的金边传说角色卡从星盘中央升起，无数魔卡如飞鸟环绕天文台盘旋，宝石骰子在星辉中裂变——那是属于勇者的收藏时刻。' },
);

CODEX.push(
  { id: 'cards_rule', title: '七圣幻牌 · 星月牌馆规则', role: '回合制卡牌 · 三角色出战与元素骰', color: '#fde047', desc: '灵感源自米哈游《原神》七圣召唤的回合制卡牌对战，融入幻界书库完整七元素反应模块与专属「爆发只耗能量」规则。每方三人小队出战，能量攒满即可释放带电影级特写的大招。', stats: ['骰子：普攻 1 本系 + 2 任意；战技 2 本系 + 1 任意；万能星彩骰可代替任意元素', '行动：普攻/战技/爆发/切人/普通手牌会交换行动权；⚡快速牌与元素调和不换回合', '调和：弃 1 张手牌换成本系骰（每轮 2 次）；每轮另有 1 次免费勾选重投'] },
  { id: 'cards_rivals_1', title: '星夜剑士组 · 桐人 & 亚丝娜', role: '星月牌馆第 1 位镇馆牌手', color: '#38bdf8', desc: '黑衣剑士带着亚丝娜与外援梅普露镇守第一关。桐人战技积攒连击点、爆发「星爆气流斩」每层连击追加 2 点雷伤；亚丝娜的火系绯剑专打蒸发融化并自带穿盾细剑被动。击败他们即可解锁这两张角色卡。', stats: ['桐人：2 连击点战技 → 满 4 层连击开大最高打出 13 点雷伤！', '亚丝娜：爆发 3 段独立火伤连刺，可连续触发元素反应并回复生命', '首胜奖励：永久解锁【桐人】与【亚丝娜】角色卡'] },
  { id: 'cards_rivals_2', title: '魔剑与绘阵组 · 威尔 & 可可', role: '星月牌馆第 2 位镇馆牌手', color: '#f59e0b', desc: '威尔的火系魔剑斩在触发反应时威力倍增，且拥有「极意不屈」免死保留 1 血并获盾的被动；可可的岩系绘阵战技补牌叠盾，爆发「天翔滑翔阵」甚至能切上队友且不交换行动权！', stats: ['威尔：Prime 觉醒后接下来 2 次普攻/战技各 +2 伤害；首次致死自动免死', '可可：与队友配合的连段发动机，大招给新前台送 4 盾 2 能量还接着打！', '首胜奖励：永久解锁【威尔】与【可可】角色卡'] },
  { id: 'cards_rivals_3', title: '黄金秘藏组 · 阿乌拉 & 爱尔法莉亚', role: '星月牌馆最终传说牌手', color: '#e879f9', desc: '阿乌拉用黄金天平「称量」双方护盾并吸取对手能量，对生命 ≤6 的目标打出伤害翻倍的处刑；冰之魔女爱尔法莉亚召唤冰晶杖剑、爆发能给敌方前台无条件冻结并给全队后台挂冰。', stats: ['阿乌拉：先压血线到 6 以下，再释放「断头台 · 千年服从」触发 10 点处刑雷伤', '爱尔法莉亚：敌方冻结时我方全体伤害 +1（与芙莉莲被动可叠加！）', '首胜奖励：永久解锁【阿乌拉】与【爱尔法莉亚】角色卡'] },
);


GALLERY_ITEMS.push(
  { src: assetUrl('art/td_key.jpg'), title: '《圣所桥头 · 五魔女迎击战》', tag: '魔女防线 · 塔防主视觉', desc: '星辉圣所的石桥上，伊蕾娜卷起青色风刃、芙莉莲射出冰蓝魔枪、洛琪希撑起雷雨、惠惠展开赤红爆裂法阵——身后是璀璨圣晶，前方是金色浪潮与无尽魔物。' },
  { src: assetUrl('art/td_mahat.jpg'), title: '《万物成金 · 马哈特的宁静》', tag: '魔女防线 · 七崩贤降临', desc: '七崩贤最强者「黄金乡马哈特」抬起手，纯金的波纹在峡谷中无声蔓延。房屋、道路与魔物在瞬间凝固成璀璨的金像——他说，这就是永恒而无痛的共存。' },
  { src: assetUrl('art/td_megumin.jpg'), title: '《Explosion！赤红的天顶》', tag: '魔女防线 · 惠惠爆裂特写', desc: '红瞳亮起、眼罩推上额头，红魔族少女高举法杖，巨大的赤黑法阵在夜空中展开。下一秒，冲击波会吞没整片战场，而她会心满意足地倒在地上。' },
  { src: assetUrl('art/td_roxy.jpg'), title: '《豪雷积雨云 Cumulonimbus》', tag: '魔女防线 · 水圣级咏唱', desc: '洛琪希将魔杖指向苍穹，古老的雷云法阵在天顶旋转，闪电撕开乌云。只有最顶尖的魔术师，才能在这座雷暴中央施展「乱魔」斩断敌人的咏唱。' },
  { src: assetUrl('art/td_fern.jpg'), title: '《紫晶微光 · 菲伦的专注》', tag: '魔女防线 · 菲伦头像原画', desc: '安静的紫色双马尾少女握紧魔杖，紫晶法杖在暮色森林里亮起微光。菲伦相信芙莉莲大人的话：把基础魔法练到极致，就是最快的杀人魔法。' },
  { src: assetUrl('art/td_boss_fight.jpg'), title: '《防线 · 金与青的碰撞》', tag: '魔女防线 · 无尽裂隙之战', desc: '金色结界碎裂的刹那，蓝色雷暴、赤红爆炎与青色风刃同时轰进裂隙。不同世界的魔法师第一次站在同一道防线上。' },
);

CODEX.push(
  { id: 'td_rule_sys', title: '魔女防线 · 星月塔防规则', role: '塔防策略玩法 · 明日方舟机制灵感', color: '#38bdf8', desc: '在星辉圣所的棋盘格上部署干员抵御魔物潮：近战干员部署在地面格 M 拦截敌人（看阻挡数），远程干员部署在高台格 R 输出（可打飞行魔物），四名朝向决定射程方向。敌人进入蓝门圣晶会扣耐久，耐久归零即失败。', stats: ['费用 DP：随时间回复，撤退返还一半费用并进入再部署冷却', '伤害双轨：物理伤害减免目标物防；法术伤害受法抗百分比减免', '暂停布阵：按 Space / P 随时暂停思考，暂停中也能部署干员与开启技能'] },
  { id: 'roxy_td_lore', title: '洛琪希（水圣级魔导师）', role: '魔女防线干员 · 全场暴雨与乱魔打断', color: '#38bdf8', desc: '《无职转生》中的水圣级魔术师、米格路德族少女，鲁迪乌斯的启蒙老师。外冷内热、对自己的「老师」身份格外珍视。招牌水圣级魔术「豪雷积雨云（Cumulonimbus）」能在大范围上空制造积雨云降下雷暴。', stats: ['水圣咏唱词：「雄伟的水之精灵，登上天空的雷帝之王子啊！……啊，雨啊！冲垮一切，驱逐所有事物吧！」', '乱魔打断：干扰敌方魔术师咏唱回路的高等技巧——本作中可瞬间打断马哈特的「万物成金」并使其魔力逆流反噬'] },
  { id: 'megumin_td_lore', title: '惠惠（红魔族爆裂魔法师）', role: '魔女防线干员 · 终极核爆与虚脱', color: '#ef4444', desc: '《为美好的世界献上祝福！》女主角之一，红魔族天才魔法师，中二台词满分、红瞳闪亮。毕生只爱一招「爆裂魔法（Explosion）」——威力堪称最强攻击魔法，但一天（以及游戏里的每次循环）放完一发就会魔力耗尽、动弹不得。', stats: ['招牌台词：「吾名惠惠！红魔族第一的魔法师兼爆裂魔法的操纵者——Explosion！」', '本作还原：核爆范围 2600 无视双抗伤害，放完后原地躺平虚脱 10 秒，队友喊都喊不起来'] },
  { id: 'mahat_golden_lore', title: '黄金乡马哈特（七崩贤最强）', role: '魔女防线终局首领 · 万物成金', color: '#facc15', desc: '《葬送的芙莉莲》中魔王直属「七崩贤」之首，被称为「最强的七崩贤」。其「万物成金魔法」被视为「最强的诅咒」，可将生物、土地与魔力造物无条件化为黄金，几乎不可逆。芙莉莲曾花近百年才解析出解除方法。', stats: ['原作动向：据官方公布，《葬送的芙莉莲》动画第三季「黄金乡篇」已制作决定（预定 2027 年 10 月开播）', '本作塔防机制：咏唱 4.5 秒释放全场金化石化（干员停止攻击但保留已有阻挡），半血进入黄金领域加速咏唱；洛琪希「乱魔」是其克星！', '索敌对策：马哈特需要阻挡数 ≥3 才能拦停，请用梅普露的黑盾顶住并集火'] },
);


GALLERY_ITEMS.push(
  { src: assetUrl('art/diner_key.jpg'), title: '《万界食堂第一锅 · 围坐的人们》', tag: '迷宫饭食堂 · 主视觉', desc: '迷宫石拱门下，森西的精金大锅咕嘟冒泡。莱欧斯捧着魔物图鉴两眼放光、玛露希尔红着脸嘴硬、奇尔查克抱臂吐槽；伊蕾娜和芙莉莲循香而来——一张桌子把不同世界的人拉到了一起。' },
  { src: assetUrl('art/diner_chef.jpg'), title: '《秘银菜刀与十年火候》', tag: '迷宫饭食堂 · 森西料理课堂', desc: '森西在木砧板上细心片下走菇厚实的菌柄。他的两口锅是精金盾改的、菜刀是秘银打的，按他的说法：「魔物没有高低贵贱，只有不懂处理的厨师。」' },
  { src: assetUrl('art/diner_luna.jpg'), title: '《月光孢子花园 · 向她伸出的手》', tag: '迷宫饭食堂 · 蘑菇魔女联动', desc: '幽蓝荧光的蘑菇花园里，黑魔女露娜胆怯地缩在菌丛中。伊蕾娜与芙莉莲却微笑地向她伸出手——在《迷宫饭》的世界里，再孤独的生灵也值得一张一起吃饭的椅子。' },
  { src: assetUrl('art/diner_basilisk.jpg'), title: '《温室霸主 · 蛇尾鸡的石石化凝视》', tag: '迷宫饭食堂 · 狩猎蛇尾鸡', desc: '鸡冠鲜红、蛇尾盘绕的 Basilisk 在藤蔓间扑翅啼鸣！莱欧斯兴奋地拔剑冲锋，玛露希尔吓得举杖尖叫——在它喷出石化光线之前，晚饭到底谁吃谁还不一定呢！' },
  { src: assetUrl('art/dish_hotpot.jpg'), title: '料理图鉴 · 蝎子走菇精金炖锅', tag: '迷宫饭食谱 · 第一餐', desc: '森西入队后的第一锅！挑出蝎子内脏去苦，切厚片走菇慢炖，汤色金黄、蝎肉如虾般弹嫩。玛露希尔哭着真香的原点。' },
  { src: assetUrl('art/dish_basilisk_roast.jpg'), title: '料理图鉴 · 岩盐猛火烤蛇尾鸡', tag: '迷宫饭食谱 · 第三餐', desc: '借迷宫火焰陷阱的猛火烤出的蛇尾鸡拼盘，鸡皮焦脆流油，搭配烤苹果与岩盐粒——连见多识广的精灵都会被香气折服。' },
  { src: assetUrl('art/dish_slime_stew.jpg'), title: '料理图鉴 · 澄明史莱姆高汤与琥珀冻', tag: '迷宫饭食谱 · 史莱姆料理', desc: '看似不起眼的史莱姆，滤净杂质后慢蒸成琥珀色清汤，余下的胶质凝成晶莹剔透的蓝绿凉冻。森西化腐朽为神奇的看家本领。' },
  { src: assetUrl('art/dish_armor_grill.jpg'), title: '料理图鉴 · 炭火黄油焗软体甲片烧', tag: '迷宫饭食谱 · 活动铠甲', desc: '骑士铠甲里其实住着贝类般的软体魔物！用肩甲片当贝壳盛肉，浇黄油与蒜蓉在炭火上焗烤——莱欧斯报一箭之仇的方式就是这么朴实无华。' },
  { src: assetUrl('art/dish_mimic_rice.jpg'), title: '料理图鉴 · 清扫者石锅鸡蛇滑蛋饭', tag: '迷宫饭食谱 · 石烧滑蛋盖饭', desc: '把迷宫清扫者补墙的石砖挖空做成石锅，焖出热气腾腾的鸡蛇蛋滑蛋饭。原作「可卡托里斯石烧滑蛋盖饭」致敬之作！' },
  { src: assetUrl('art/dish_luna_stew.jpg'), title: '料理图鉴 · 月光菇梦幻白奶炖', tag: '迷宫饭食谱 × 蘑菇魔女 · 露娜特供', desc: '史莱姆胶质熬成雪白奶汤，淡紫与冰蓝的月光菇片如星辰漂浮。彻底去毒后鲜甜无比——这是一锅让孤独的黑魔女第一次感受到「共食」温度的魔法。' },
  { src: assetUrl('art/dish_mandrake_tempura.jpg'), title: '料理图鉴 · 曼德拉草时蔬黄金天妇罗', tag: '迷宫饭食谱 · 天妇罗', desc: '用断头斧陷阱切根、热油陷阱取油、火焰陷阱加热——曼德拉草去毒后裹薄面衣炸成金黄酥脆，连翼膜都变得像紫苏天妇罗一样好吃。' },
  { src: assetUrl('art/dish_golden_feast.jpg'), title: '料理图鉴 · 黄金乡星辉魔物全席', tag: '迷宫饭食谱 · 终章传说盛宴', desc: '黄金松露、蜜汁烤肉与琥珀浓汤汇成金珀色盛宴。芙莉莲说得对：不用挨饿的金像不懂幸福，能饥肠辘辘地围坐一桌吃饭，才是活着的证明。' },
  { src: assetUrl('art/port_laios.jpg'), title: '旅伴肖像 · 莱欧斯', tag: '迷宫饭角色 · 魔物狂热剑士', desc: '金发骑士莱欧斯，最爱起司蛋糕和一切魔物知识，唯独害怕头足类章鱼。他的梦想是吃遍迷宫、理解魔物的生态循环。' },
  { src: assetUrl('art/port_marcille.jpg'), title: '旅伴肖像 · 玛露希尔', tag: '迷宫饭角色 · 真香半精灵', desc: '半精灵魔法使玛露希尔：「我才不要吃魔物！」——三秒钟后真香大哭。本作通过「真香耐受度」系统完整记录她的成长。' },
  { src: assetUrl('art/port_senshi.jpg'), title: '旅伴肖像 · 森西（先西）', tag: '迷宫饭角色 · 矮人料理宗师', desc: '112 岁的矮人斧战士兼厨师，锅盔、大胡子、秘银菜刀与精金锅。最反感浪费生命与营养失衡的饭桌。' },
  { src: assetUrl('art/port_chilchuck.jpg'), title: '旅伴肖像 · 奇尔查克', tag: '迷宫饭角色 · 冷面吐槽师', desc: '29 岁、有三个成年女儿的半身人陷阱师。不吃甜食、严控 BMI 18、害怕宝箱怪，却是团队最可靠的锁匠与拆弹专家。' },
  { src: assetUrl('art/port_luna.jpg'), title: '旅伴肖像 · 黑魔女露娜', tag: '蘑菇魔女联动 · 月光菇少女', desc: '以 2026 年 1 月新番《蘑菇魔女》（樋口橘原作）主角露娜为灵感的跨界角色：碰处生菇、呼吸带孢子，却怀着比谁都温柔的心。' },
);

CODEX.push(
  { id: 'diner_lore_key', title: '迷宫饭与「万界魔物料理食堂」', role: '特别玩法 · 狩猎×料理×共食叙事', color: '#f59e0b', desc: '原作《迷宫饭》（ダンジョン飯）：作者 九井谅子（Harta Comix / KADOKAWA；TV 动画扳机社 TRIGGER 制作）。讲述为了救回被炎龙吞下的法琳、又身无分文的小队靠「吃迷宫魔物自给自足」一路向下探险的美食冒险。', stats: ['核心循环：下地城狩猎采集食材 → 三段式烹饪 → 七人圆桌试吃差分 → 获得饱食增益便当 → 更强地下城采集', '食堂主题：「进食与生命循环本是一体」——和黄金乡「不需要吃饭的永恒」形成对照', '跨界成员：伊蕾娜与芙莉莲蹭饭，玛露希尔真香耐受度可培养，第 4 幕联动《蘑菇魔女》露娜'] },
  { id: 'diner_lore_senshi', title: '森西（先西）与精金盾锅', role: '魔物料理宗师 · 112 岁矮人', color: '#d97706', desc: '本名「伊兹甘达的先西」，在迷宫里钻研魔物料理十年的矮人斧战士。他用来炖菜的两口大锅是用精金盾牌改造的，菜刀则是秘银打造——让同样懂金属价值的角色听了血压飙升。', stats: ['迷宫即厨房：用断头斧陷阱切食材、热油陷阱取油、火焰陷阱加热、清扫者砖块挖成石锅', '铁律：讲究营养均衡与顺应食材生命循环，讨厌浪费与缺乏营养的食物', '游戏里：Q 技能「秘银旋风斧」大范围击退，远征掉落肉类有 35% 额外加成'] },
  { id: 'diner_lore_marcille', title: '玛露希尔与真香定律五阶段', role: '半精灵魔法使 · 表情包担当', color: '#4ade80', desc: '最初视魔物为洪水猛兽、宁可饿肚子也不吃一口的半精灵大小姐，在森西十年功力的料理前防线逐级崩塌。', stats: ['本作怪癖还原：玛露希尔有隐藏【真香耐受度 tol】，从 0 到 8 级累积', '低耐受时：B 级料理捏鼻子含泪吃；高耐受后：会主动递碗嘴硬说「只是不想浪费粮食」', '弱點：只要做成【甜味甜品】（如史莱姆凝乳蜂蜜起司蛋糕），不管耐受度多少都会瞬间真香！'] },
  { id: 'diner_lore_laios_chilchuck', title: '莱欧斯的胃与奇尔查克的体重', role: '剑士与半身人 · 性格反差', color: '#fbbf24', desc: '莱欧斯最爱乳制品起司蛋糕、痴迷魔物图鉴与吃铠甲复仇；奇尔查克是 29 岁有女儿的半身人锁匠，讨厌甜、严控体重 BMI 18。', stats: ['莱欧斯：模仿犬吠威吓魔物是原作真实技能（游戏中 Q 键可震晕周围怪物 2.8 秒）', '莱欧斯厌恶头足类章鱼乌贼（生吃寄生虫肠胃炎阴影）', '奇尔查克：第一次死亡是被宝箱怪咬死，所以解锁了「宝箱怪麻辣香锅」报复菜单；讨厌甜味料理会扣好感'] },
  { id: 'diner_lore_monsters', title: '迷宫魔物生态与处理法', role: '食材图鉴 · 解剖小知识', color: '#84cc16', desc: '本作 15 种食材均配有森西式解剖处理提示，每道菜去毒程度直接影响试吃角色反应。', stats: ['行走菇：菌柄比菌伞更鲜；死后爆孢子雾（可用伊蕾娜风环吹散）', '蛇尾鸡 Basilisk：鸡头蛇尾，蓄力 1.35 秒发出石化扇形光线；金蛋可做石锅滑蛋', '活动铠甲：软体卵生魔物住在盔甲里，胸甲/肩甲片适合烤着吃（头盔铁锈味重）', '曼德拉草：拔除尖叫魔力 + 根节含毒，需精确去毒；宝箱怪：拟态龙虾肉，彻底加热更香'] },
  { id: 'diner_lore_luna', title: '黑魔女露娜（蘑菇魔女联动考据）', role: '跨界新番角色 · 孤独的共食邀请', color: '#a78bfa', desc: '联动灵感来自樋口橘漫画《蘑菇魔女》（シャンピニオンの魔女，白泉社《花与梦》连载；TV 动画 2026 年 1 月开播）。主角黑魔女露娜碰过之处会长出毒菇、呼吸带毒菇孢子，因此孤独地隐居森林。', stats: ['本作原创共食改编：露娜隐居在迷宫荧光花园，用「月光蓝毒菇」招待别人却总担心伤到人', '玩法机制绑定：蓝菇毒性高达 3 级，需靠玩家的切配刀工（或焯水预处理）剥离毒素才能让她安心上桌', '治愈瞬间：当毒素残留为 0，露娜的孢子会由蓝变金色，说出「这是第一次不是一个人吃饭」'] },
);

GALLERY_ITEMS.push(
  { src: assetUrl('art/p_key.jpg'), title: '影时回廊 · 血月主视觉', tag: 'P3R 主题联动主视觉', desc: '伊蕾娜手持发光塔罗牌立于血月钟楼之前，芙莉莲与菲伦分立两侧觉醒人格面具。' },
  { src: assetUrl('art/p_darkhour.jpg'), title: '影之时间 · 青蓝棺街', tag: '女神异闻录3 Reload 意象', desc: '午夜零点至一点的额外一小时：月亮化为青碧，街上行人化作黑色棺椁，唯有少数人能自由行走。' },
  { src: assetUrl('art/p_velvet.jpg'), title: '天鹅绒房间 · 两者之间', tag: '伊格尔与伊丽莎白', desc: '深海蓝天鹅绒帷幕下的房间，长鼻导师伊格尔端坐高背椅，蓝衣助手伊丽莎白侍立一旁，桌上摊开塔罗牌阵。' },
  { src: assetUrl('art/p_allout_pose.jpg'), title: '不回头看爆炸 · 总攻击 Pose', tag: 'All-Out Attack 结算定格', desc: '全员突击结束后潇洒转身离去的五人剪影——星尘与蓝光在背后升腾，帅就是一切。' },
  { src: assetUrl('art/p_boss_nyx.jpg'), title: '吞钟之影 · 死神化身', tag: '终焉塔主立绘', desc: '血月与十二张倒悬塔罗牌轮盘之前，怀抱镰刀的死神化身缓缓睁开青色魔眼。' },
  { src: assetUrl('art/boss_gula.jpg'), title: '第一塔主 · 暴食魔爵', tag: '专属 Boss 立绘', desc: '披着残破深红斗篷的饕餮魔爵，腹中裂开巨口，周围锁链漂浮着苍白假面。' },
  { src: assetUrl('art/boss_mirror.jpg'), title: '第二塔主 · 水仙镜魔', tag: '专属 Boss 立绘', desc: '破碎巨镜中走出的双生冰晶女妖，对称的苍白容颜与冰霜王冠，吸收冰冻、反射物理。' },
  { src: assetUrl('art/boss_aurum.jpg'), title: '第三塔主 · 金缚法王', tag: '专属 Boss 立绘', desc: '马哈特黄金魔力侵染影时诞生的法王影，无面金具与漫天金币光环，半血展开黄金领域。' },
  { src: assetUrl('art/face_igor.jpg'), title: '天鹅绒肖像 · 伊格尔', tag: '角色头像 · 长鼻导师', desc: '从天鹅绒房间场景精裁的角色头像：长鼻子、尖耳朵与深邃眼神的经典导师形象。' },
  { src: assetUrl('art/face_elizabeth.jpg'), title: '天鹅绒肖像 · 伊丽莎白', tag: '角色头像 · 蓝衣助手', desc: '从天鹅绒房间场景精裁的角色头像：蓝帽银发、气质清冷的蓝衣助手。' },
  { src: assetUrl('art/persona_fool.jpg'), title: '人格面具 · 旅星·希尔芙', tag: '0 愚者', desc: '承载旅行者与可能性的小精灵，风魔法与治愈。' },
  { src: assetUrl('art/persona_magician.jpg'), title: '人格面具 · 赤焰戏法大师', tag: 'I 魔术师', desc: '红衣礼帽魔术师灵体，火焰魔法与卡牌飞舞。' },
  { src: assetUrl('art/persona_priestess.jpg'), title: '人格面具 · 沧澜月巫', tag: 'II 女祭司', desc: '新月与海水之上的圣典女巫，冰魔法与治愈复苏。' },
  { src: assetUrl('art/persona_lovers.jpg'), title: '人格面具 · 双星炽天使', tag: 'VI 恋人', desc: '粉金双翼天使，圣光魔法与团队守护。' },
  { src: assetUrl('art/persona_chariot.jpg'), title: '人格面具 · 雷霆铁骑统帅', tag: 'VII 战车', desc: '驾驭冰火双生战马的统帅，物理斩击与雷电。' },
  { src: assetUrl('art/persona_strength.jpg'), title: '人格面具 · 圣盾狮心王', tag: 'XI 刚毅', desc: '狮首金甲巨灵王者，重装物理与全队护盾。' },
  { src: assetUrl('art/persona_hermit.jpg'), title: '人格面具 · 霜原守灯贤者', tag: 'IX 隐者', desc: '极光雪原提灯贤者，冰魔法专精与破邪驱散。' },
  { src: assetUrl('art/persona_justice.jpg'), title: '人格面具 · 天秤紫电圣裁', tag: 'VIII 正义', desc: '手托天平剑缠紫电的女神，雷光双属性裁决。' },
  { src: assetUrl('art/persona_death.jpg'), title: '人格面具 · 冥府渡魂骑士', tag: 'XIII 死神', desc: '骑乘幽火梦魇的冥界骑士，吸收冥暗。' },
  { src: assetUrl('art/persona_star.jpg'), title: '人格面具 · 苍穹星冠歌姬', tag: 'XVII 星', desc: '怀抱水晶竖琴漂浮星海的女神，冰风与星愈。' },
  { src: assetUrl('art/persona_sun.jpg'), title: '人格面具 · 日轮金乌炎神', tag: 'XIX 太阳', desc: '日轮神环中的火焰神鸟，吸收火焰、顶级爆炎。' },
  { src: assetUrl('art/persona_world.jpg'), title: '人格面具 · 万象星环真神', tag: 'XXI 世界', desc: '四象与星盘环绕的圆满真神，唯一没有任何弱点的传说面具。' },
);

CODEX.push(
  { id: 'p_codex_darkhour', title: '影之时间与「第十三声钟响」', role: '世界观设定 · P3R 考据', color: '#38bdf8', desc: '《女神异闻录3 Reload》（Atlus / SEGA）核心世界观：午夜 0 点与 1 点之间隐藏着不为人知的「影之时间（Dark Hour）」。在这期间，月亮化作妖异的青蓝色，普通人全部化作黑色棺椁（Coffin）失去意识，只有拥有特殊潜能（Persona 适性）的人能够保持肉身行动，遭遇从人类心理阴影中诞生的怪物「影（Shadow）」。', stats: ['本作改编：星辉圣所午夜钟声响起了不存在的第十三声，伊蕾娜、芙莉莲、菲伦等魔法使被卷入青蓝色凝固时空', '主线舞台：四重「星时塔」对应四座塔区，每座塔顶盘踞一位吸收人类执念的塔主（暴食、镜映、黄金、永夜死神）', '隐喻：影之怪源自人心对痛苦与现实的逃避——唯有直面内心、缔结羁绊才能打破永恒凝固的午夜'] },
  { id: 'p_codex_persona_mechanics', title: '人格面具、1 More 与 Shift 接力', role: '核心战斗机制 · 弱点压制', color: '#5eead4', desc: 'Persona（人格面具）源自荣格心理学中的「 persona（社会人格面具）」概念——人为了适应社会而戴上的心灵面具，在作品里具现化为强大的战斗灵体。', stats: ['弱点链：用敌人害怕的属性（火/冰/雷/风/光/暗/物理）命中使其 Down 倒地 → 获得 1 More 额外行动', '一回合多属性连锁：伊蕾娜作为 Wild Card 每回合可免费换 1 次面具（不耗行动），连续换属性点杀不同敌人的弱点', 'Shift 接力：1 More 时可将行动权交给队友（加攻回蓝），P3R 中对应战斗指示「シフト（Shift）」', '总攻击 All-out Attack：所有敌人 Down 时全员一拥而上，随后播放经典「不回头看爆炸」结算 Pose（灵感源自特摄片《暴太郎战队》式背影与 P3R 总攻击插画）'] },
  { id: 'p_codex_theurgy', title: '神通法（Theurgy）与蓄力打断', role: '高阶战斗演出', color: '#facc15', desc: '《女神异闻录3 Reload》新增的「神通法（テウルギア / Theurgy）」系统：通过战斗行动积攒神通量表，满值后释放每位角色专属的华丽终结技（如埃癸斯的「神之裁决」、由加莉的「急速箭雨」）。', stats: ['本作神通法：伊蕾娜「星屑终焉风暴」、芙莉莲「千年流星 Zoltraak」、惠惠「Explosion 极」、梅普露「机械神恶食巨炮」等 8 位角色专属大招', '量表积攒：造成伤害 +18、命中弱点额外 +12、受击 +10；圣光祝福牌可加速 30%', 'Boss 蓄力打断：Boss 每 3 次行动蓄力一次全屏大招，在蓄力回合打出弱点使其倒地即可打断并使其眩晕'] },
  { id: 'p_codex_velvet', title: '天鹅绒房间与伊丽莎白委托', role: '面具合成 · 灵感考据', color: '#60a5fa', desc: '天鹅绒房间（Velvet Room）是横跨《女神异闻录》全系列的心灵空间，由长鼻子主人伊格尔与助手（P3 的伊丽莎白/忒修斯等）主持。名字源自弗朗茨·冯·帕普歌曲「スワンクのベルベット（Swan on the Velvet）」/ 保罗·威廉姆斯歌曲《A Dream Is a Wish》相关的蓝色房间意象——系列官方设定中房间形态反映宿主的内心世界。', stats: ['面具合成：将不同阿尔卡纳面具组合诞生更高位面具，本作采用「素材不销毁、纯解锁图鉴 + 精练继承」的友好规则', '技能继承：天鹅绒房间合成时可将素材面具技能继承给新面具（最多 8 技能槽）', '伊丽莎白的委托：系列经典支线「イゴールの依頼 / エリザベスのリクエスト」——助手伊丽莎白会提出千奇百怪的战斗与合成课题（如制作特定面具、携带某技能面具、完成总攻击），完成后赠送稀有道具与装备'] },
  { id: 'p_codex_tarot_social', title: '大阿尔卡纳塔罗与社群（Social Link）', role: '羁绊系统 · 牌面象征', color: '#f472b6', desc: '塔罗牌大阿尔卡纳共 22 张（0 愚者 至 XXI 世界）。女神异闻录系列将其与人际羁绊结合：每段深厚的人际关系对应一张塔罗牌，称之为「社群（Community / Social Link / コミュ）」，羁绊加深可提升面具合成经验与解锁特殊能力。', stats: ['愚者 0（伊蕾娜）：旅程的起点与无限可能 · Wild Card', '隐者 IX（芙莉莲）：内在探索与智慧长者 · 护盾挡刀；女祭司 II（洛琪希）：静谧治愈 · 圣水救命', '魔术师 I（惠惠）：创造力与技艺 · 1 More 爆裂火花掩护；战车 VII（威尔）：意志与前进 · 拔剑护主反击', '刚毅 XI（梅普露）：内心坚韧 · 群体大招减伤；正义 VIII（菲伦）：公正与决断 · 魔弹掩护；星 XVII（爱尔法莉亚）：希望之光 · 冰壁替身', '羁绊 Lv3 解锁的「致命伤挡刀」还原自 P 系列社群高 Rank 时的「生きる力 / かばう（舍身守护）」机制：主角濒死时伙伴替你挡下致命一击'] },
);

// 《星灵封印录 · 幻界魔物契约师》典藏与魔物图鉴考据
GALLERY_ITEMS.push(
  { src: assetUrl('art/tm_key.jpg'), title: '星灵封印录 · 星门契约主视觉', tag: '第 7 弹主视觉 · 魔物捕捉收集', desc: '伊蕾娜在星辉森林掷出发光契约水晶球，魔物与星屑在夜色中交织成约定。' },
  { src: assetUrl('art/tm_forest.jpg'), title: '翡翠幻林 · 星门裂隙初现', tag: '野外栖息地 1', desc: '晨光照耀的苍翠林地，第一波来自异世界的小魔物从这里迷路走入星辉圣所。' },
  { src: assetUrl('art/tm_volcano.jpg'), title: '赤红熔火山谷 · 炼狱龙巢', tag: '野外栖息地 3', desc: '黑曜石与岩浆流淌的高阶试炼场，焰尾蜥一族与炼狱赤龙王在此盘踞。' },
  { src: assetUrl('art/tm_league.jpg'), title: '星辉大师联赛 · 冠军决战竞技场', tag: '道馆与联赛舞台', desc: '四枚徽章集齐后开启的星空穹顶竞技场，冠军盟主芙莉莲坐在最高处等你。' },
  { src: assetUrl('art/mon_liz1.jpg'), title: '焰尾蜥', tag: '火焰属性 · 初始伙伴候选', desc: '尾巴尖燃着温暖小火苗的橙色小蜥蜴，Lv.6 进化炎刃龙，再用进化星石进化炼狱赤龙王。' },
  { src: assetUrl('art/mon_bird3.jpg'), title: '苍穹风暴凰', tag: '疾风属性 · 三段完全体', desc: '风铃雀 → 疾风隼 → 苍穹风暴凰：双翼环绕暴风眼的天穹神鸟。' },
  { src: assetUrl('art/mon_tur3.jpg'), title: '世界树玄龟', tag: '草木属性 · 三段完全体', desc: '森甲龟 → 厚甲陆龟 → 世界树玄龟：背负发光微型世界树的长寿灵龟，自带催眠孢子。' },
  { src: assetUrl('art/mon_wolf3.jpg'), title: '永夜雷麒麟', tag: '雷电属性 · 三段完全体', desc: '影电幼狼 → 雷霆狼王 → 永夜雷麒麟：头生黄金雷角、脚踏紫电雷云的东方祥瑞神兽。' },
  { src: assetUrl('art/mon_mimic.jpg'), title: '宝箱怪幼兽', tag: '冥影属性 · 稀有伪装魔物', desc: '伪装成木箱的贪心小魔物——芙莉莲想开宝箱，宝箱怪见了芙莉莲瑟瑟发抖的经典梗。' },
  { src: assetUrl('art/mon_dragon.jpg'), title: '月冕星龙', tag: '星辉属性 · 传说神兽', desc: '栖居于星辉秘境外苑的传说神兽，也是冠军盟主芙莉莲决战时的王牌伙伴。' },
);

CODEX.push(
  { id: 'tamer_codex_contract', title: '星门裂隙与契约水晶球', role: '《星灵封印录》世界观设定', color: '#34d399', desc: '星辉圣所上空裂开星门，异世界魔物迷路涌入。芙莉莲与伊蕾娜提出「契约收服」：不是把魔物当工具囚禁，而是用封印水晶球与它们缔结彼此信任的约定。', stats: ['手下留情：伙伴协战攻击最低给野生魔物保留 1 HP，绝不误杀（致敬《宝可梦》「点到为止 / False Swipe」招式）', '捕获概率公开透明：血线越低捕获率越高，睡眠（×1.85）、吃点心开心（×1.55）、麻痹（×1.35）与高级球/元素共鸣球倍率叠乘，魔物头顶实时显示百分比', '契约的温度：冠军决战获胜后芙莉莲点题——「它愿意留在你身边，是因为和你在一起很开心」'] },
  { id: 'tamer_codex_gym', title: '四大道馆馆主与星辉大师联赛', role: '挑战线 · 跨作角色客串', color: '#38bdf8', desc: '洛琪希（潮汐馆·水系·潮湿回复场地）、梅普露（磐石馆·岩草·恶食护盾）、惠惠（红莲馆·火系·四回合爆裂冲击）、菲伦（圣星馆·光风·高速连星）坐镇四大元素道馆，桐人担任宿敌训练家，冠军盟主由芙莉莲坐镇。', stats: ['主线解锁顺序：选初始伙伴 → 野外首次收服 → 洛琪希道馆 → 劲敌桐人 → 梅普露道馆 → 惠惠道馆 → 菲伦道馆 → 大师联赛三连战（艾琳/亚丝娜意象、桐人觉醒、芙莉莲）', '进化系统：前段等级进化（Lv.6 / 雷狼 Lv.7）+ 后段进化星石进化（道馆奖励、野外宝箱或商店获得）', '贴心防卡关：营地训练场不消耗伤药且练完全员满血；挑战失败免费重赛不掉进度'] },
);

// 《星夜魔导格斗祭》典藏与格斗设定考据
GALLERY_ITEMS.push(
  { src: assetUrl('art/ftg_key.jpg'), title: '星夜魔导格斗祭 · 双魔女交锋主视觉', tag: '第 8 弹主视觉 · 横版格斗', desc: '伊蕾娜与芙莉莲在星夜月光下魔杖交锋，苍崎青子与久远寺有珠分立两侧屋顶。' },
  { src: assetUrl('art/ftg_stage_mansion.jpg'), title: '舞台 · 山坡洋馆月见庭院', tag: '剧场版《魔法使之夜》意象舞台', desc: '致敬 ufotable 剧场版海报「山坡上住着两位魔女的洋馆」：满月、尖顶洋馆与石砖庭院。' },
  { src: assetUrl('art/ftg_stage_clocktower.jpg'), title: '舞台 · 星辉圣所钟楼广场', tag: '奇幻都市夜景舞台', desc: '星空裂隙下的哥特钟楼与魔法街灯，伊蕾娜与芙莉莲初战之地。' },
  { src: assetUrl('art/ftg_stage_snowforest.jpg'), title: '舞台 · 极光雪原千年遗迹', tag: '芙莉莲意象舞台', desc: '极光笼罩的北方古魔法石碑群与千年古树，星核魔弹暴走之地。' },
  { src: assetUrl('art/ftg_stage_school.jpg'), title: '舞台 · 大小姐午夜秘密对战教室', tag: '《感谢对战》梗舞台', desc: '课桌推到墙边、墙上投影屏幕亮起、黑板映着月光——黑美女子学院的午夜秘密对战会！' },
  { src: assetUrl('art/ftg_cut_aoko.jpg'), title: '超杀特写 · 苍崎青子轰月蓄力', tag: 'Unlimited Blue 超必杀', desc: '苍蓝巨星在拳心凝聚——向月亮轰出的魔术刻印奥义！' },
  { src: assetUrl('art/ftg_cut_frieren.jpg'), title: '超杀特写 · 芙莉莲 Zoltraak 全解放', tag: '星陨魔弹炮超必杀', desc: '千年魔力倾注进法杖弯月，贯穿一切的青色魔弹洪流。' },
  { src: assetUrl('art/ftg_cut_elaina.jpg'), title: '超杀特写 · 伊蕾娜星屑风暴', tag: '灰之魔女超必杀', desc: '魔女帽微斜，魔杖卷起蓝绿星河风暴。' },
  { src: assetUrl('art/ftg_cut_alice.jpg'), title: '超杀特写 · 久远寺有珠极夜童话', tag: '第一魔法使遗产超必杀', desc: '古老黑书翻开，金色月光符文与月影幻兽环绕。' },
  { src: assetUrl('art/ftg_elaina_atk.png'), title: '立绘动作 · 伊蕾娜杖击突进', tag: '透明立绘差分 · 近战攻击', desc: '格斗游戏用 4 姿势差分立绘之一（立回/攻击/施法/防御），实际渲染带残影与刀光。' },
  { src: assetUrl('art/face_mio.jpg'), title: '秘密观战席 · 白百合大小姐', tag: '《感谢对战》观战席客串', desc: '名门女校里偷偷看格斗比赛的高冷大小姐，痴迷于记录每一招的出招表。' },
  { src: assetUrl('art/face_aya.jpg'), title: '秘密观战席 · 奖学金格斗少女', tag: '《感谢对战》观战席客串', desc: '热血认真的平民格斗少女，嘴上说着「大小姐才不玩格斗游戏」，手上已经按出了升龙。' },
);

CODEX.push(
  { id: 'ft_codex_ftg', title: '《星夜魔导格斗祭》的格斗机制原型', role: 'FTG 系统考据 · 60 帧纯逻辑引擎', color: '#f43f5e', desc: '本作格斗引擎参考了《街头霸王》《拳皇》《罪恶装备》与《MELTY BLOOD》等经典 2D 格斗的规则框架，在浏览器中以 60 帧/秒固定步长独立实现。', stats: ['帧数据三要素：每个招式具有「发生帧（startup）/ 持续判定（active）/ 收招硬直（recovery）」与命中硬直（hitstun）/ 防御硬直（blockstun）', '连段取消：轻攻击目押链（J→J→K）与命中确认取消（普通技→必杀/超杀），配合连段伤害递减（0.87 次方衰减，下限 32%）防止无限连秒人', '精准格挡 Just Guard：在受击前 6 帧按下防御触发弹反（0 伤 + 能量 +18 + 攻击方硬直），灵感呼应 TGA 2026 最佳动作游戏《影之刃零》强调的精准格挡与杀气博弈', '现代格斗细节：输入缓冲（4~5 帧缓存，顿帧期间仍保留指令）、投技拆解（10 帧窗口）、飞行道具对波相杀、拉后防御与下段破站防、满 100 能量自动 MAX 超杀'] },
  { id: 'ft_codex_collab', title: '剧场版《魔法使之夜》×《感谢对战》热点联动考据', role: '跨界 IP 资讯考据（2026）', color: '#60a5fa', desc: '本轮跨界题材取自 2026 年真实二次元热点：ufotable 制作的剧场版动画《魔法使之夜》（原作奈须蘑菇/TYPE-MOON）已于 2026 年 11 月 20 日在日本正式上映，主题曲为 supercell「夜与青」，苍崎青子（CV 户松遥）与久远寺有珠（CV 花泽香菜）的「山坡上的洋馆住着两位魔女」视觉海报引发热潮。', stats: ['《魔法使之夜》彩蛋：青子「青子轰月」超必杀致敬原作奥义 Unlimited Blue；有珠的「月之油黑狼 PLOY」与「仙后巨星陷阱」取材自童话 PLOY 使魔设定；四条街机剧情大量还原「杂居物语」青子与有珠互怼日常', '《感谢对战。～大小姐才不玩格斗游戏～》考据：江岛绘理原作漫画改编 TV 动画由 diomedéa 制作（渡航系列构成，2026 年 7 月 7 日至 9 月 22 日播出全 12 话），与 CAPCOM《街头霸王 6》官方联动；讲述深月绫与夜绘美绪在严禁游戏的名门女校秘密打格斗游戏的故事', '观战席彩蛋：本作的「秘密观战席」解说员即致敬深月绫（元气奖学金格斗少女）与夜绘美绪（白百合大小姐），每场赛后打出「对ありでした（感谢对战）」', '客串角色美术说明：青子与有珠立绘为本项目用 AI 专门绘制的同人风格形象，非官方原画'] },
);


// 《源初织者 · 神格狩猎》典藏与机制考据
GALLERY_ITEMS.push(
  { src: assetUrl('art/ht_key.jpg'), title: '源初织者 · 主视觉：仰望神环的三猎人', tag: '第 9 弹主视觉 · 3人共斗狩猎 ARPG', desc: '桐人、伊蕾娜与芙莉莲站在碎裂山崖上，仰望悬浮巨大金色齿轮星环与神怒巨兽——神话与机械交织的狩猎史诗。' },
  { src: assetUrl('art/ht_boss_hydra.png'), title: '神格巨兽 · 缚星海皇「三首苍渊」', tag: '水属性海兽 · 耶梦加得意象', desc: '三颗霜冠龙首与覆海玄尾、旋转冰蓝星环。破坏中央龙首可缩小其扇形冰息范围。' },
  { src: assetUrl('art/ht_boss_titan.png'), title: '神格巨兽 · 熔炉泰坦「赫菲斯托斯」', tag: '火属性巨神 · 熔岩锻炉', desc: '黑曜石身躯流淌熔岩裂纹，手持焚星重锤。破坏重锤臂可直接令其跪地失衡！' },
  { src: assetUrl('art/ht_boss_dragon.png'), title: '神格巨兽 · 星穹雷龙「提亚马特之翼」', tag: '雷属性古龙 · 星盘环伺', desc: '紫电环绕的双翼古龙。优先破坏【紫电天穹双翼】即可永久封印它的高空轰炸与雷暴领域！' },
  { src: assetUrl('art/ht_boss_nodus.png'), title: '神格巨兽 · 源初神骸「诺德巨像」', tag: '最终首领 · 六翼白金神骸', desc: '六片星晶光翼、赤金核心神瞳与齿轮星环环绕的终极机械神性。破坏赤金神瞳使全队伤害永久 +18%。' },
  { src: assetUrl('art/ht_map_sanctum.jpg'), title: '狩猎场 · 星环碎原苔原古祭坛', tag: '猎场背景 · 极光苔原遗迹', desc: '地面刻着青色星环法阵，远方矗立着古代巨兽骸骨与极光天幕。三首苍渊的栖息地。' },
  { src: assetUrl('art/ht_map_forge.jpg'), title: '狩猎场 · 熔炉神墟黑曜石锻台', tag: '猎场背景 · 火山神铁锻台', desc: '黑曜石圆台四周环绕滚烫岩浆河，古神锻炉与锁链高耸——熔炉泰坦的地盘。' },
  { src: assetUrl('art/ht_map_sky.jpg'), title: '狩猎场 · 星穹天台云海祭坛', tag: '猎场背景 · 云海白金神殿', desc: '云海之上的白金星盘广场，紫蓝星云在头顶旋转——星穹雷龙的巢穴。' },
  { src: assetUrl('art/ht_map_void.jpg'), title: '狩猎场 · 源初神座星环神殿', tag: '猎场背景 · 齿轮虚空圣殿', desc: '镜面黑曜石圣堂倒映巨大金色齿轮环，紫雾与圣光交织——诺德巨像的神座。' },
  { src: assetUrl('art/ht_cut_kirito.jpg'), title: '合体与技能特写 · 桐人星爆连斩', tag: '太刀与双剑 · 剑光交错', desc: '青色与绯红剑光在巨兽暗影上交叉撕裂——黑衣剑士的极致剑技。' },
  { src: assetUrl('art/ht_cut_elaina.jpg'), title: '合体与技能特写 · 伊蕾娜星屑龙卷', tag: '风之魔法 · 千刃风暴', desc: '魔女帽下的自信微笑，千万道翠色风刃随龙卷风席卷而上。' },
  { src: assetUrl('art/ht_cut_frieren.jpg'), title: '合体与技能特写 · 芙莉莲最大出力', tag: 'Zoltraak · 青色贯穿魔导炮', desc: '多重巨型法阵展开，碧蓝魔导光束洞穿夜幕——千年魔导师的真正火力。' },
  { src: assetUrl('art/ht_kirito_atk.png'), title: '猎人立绘差分 · 桐人挥剑', tag: '透明立绘 · 近战猎装', desc: '黑色长风衣猎装少年挥剑瞬间差分立绘，用于战斗攻击动作。' },
  { src: assetUrl('art/ht_elaina_atk.png'), title: '猎人立绘差分 · 伊蕾娜风刃施法', tag: '透明立绘 · 风之魔女猎装', desc: '青蓝风刃环绕魔杖旋转的施法姿态透明立绘。' },
  { src: assetUrl('art/ht_frieren_atk.png'), title: '猎人立绘差分 · 芙莉莲魔弹咏唱', tag: '透明立绘 · 新月法杖咏唱', desc: '新月金环法杖绽放苍蓝魔力的咏唱姿态透明立绘。' },
  { src: assetUrl('art/ht_camp.jpg'), title: '猫饭与锻造营地 · 战前的篝火', tag: '温馨日常 · 猫饭 Buff 与铁匠铺', desc: '伊蕾娜举着烤肉串、芙莉莲捧着装满浓汤的碗、桐人在篝火旁磨刀，身后铁砧火花四溅。' },
);

CODEX.push(
  { id: 'ht_codex_nodusfall', title: '米哈游《源初之结 NODUSFALL》与狩猎共斗灵感', role: '2026 游戏业热点考据', color: '#fbbf24', desc: '米哈游在 2026 年科隆游戏展首曝的虚幻 5（UE5）写实奇幻多人共斗新作《源初之结 NODUSFALL》：玩家扮演「织者」在被旧神统治、秩序崩坏的世界中组队狩猎巨兽、夺取神格之力并重建世界秩序。', stats: ['「织者」命名借用：本特别篇借用「织者」这一织补世界命运的猎人称号，结合神格晶核与星环编织设定', '核心共斗框架：小队同场作战、神格巨兽大型 Boss、击杀后夺取神格能量反为己用——在本作中具象为「神格碎片拾取」与「F 键神格凭依变身 14 秒」', '非官方独立实现：本项目以 TypeScript + Canvas 2D 完全独立开发 2.5D 俯视角共斗狩猎，不使用任何米哈游素材、商标素材或 UE5 引擎资产'] },
  { id: 'ht_codex_monster_hunter', title: '《怪物猎人》狩猎循环致敬：部位破坏、失衡与猫饭', role: '共斗狩猎机制考据', color: '#38bdf8', desc: '《怪物猎人》（Monster Hunter）系列的标志性乐趣是「观察怪物前摇、拆招立回、部位破坏改变战局、捕获与素材锻造、吃猫饭出发、猫车三次失败」。', stats: ['预警与拆招：扇形吐息、直线冲锋、周身震地红圈、内外环安全区与多段追踪落雷全部带前摇进度填充；前摇前 62% 追踪转向、后 38% 锁定，给横向走位与翻滚留足窗口', '部位破坏与失衡：蓄力重击 K 对部位造成 ×1.8 部位伤害；部位破坏永久削弱对应招式并掉落光球；失衡槽满倒地 8 秒，靠近按 K 触发专属处决', 'Just-Parry 与极限闪避：受击前 0.25 秒按 I 弹反（可打断蓄力硬直 2.2 秒），翻滚无敌帧穿过爆炸触发 0.38 倍子弹时间', '养成循环：狩猎猫车 3 次任务失败 → 结算素材（失败保留一半野外拾取） → 铁匠铺 Lv1–Lv10 升级武器（每级 +11% 攻击） → 猫饭三选一（攻血/冷却回复/幸运掉率）'] },
  { id: 'ht_codex_myth', title: '四头神格巨兽的神话原型考据', role: '世界神话 × 幻想设计', color: '#a855f7', desc: '四头巨兽分别融合北欧、希腊、美索不达米亚与圣经炽天使体系神话意象，配以「源初之结」神权织机原创设定。', stats: ['三首苍渊（海皇）：北欧神话环绕中庭的尘世巨蟒耶梦加得 × 希腊九头蛇许德拉意象，冰海鳞片与多头吐息', '熔炉泰坦（赫菲斯托斯）：希腊神话火与锻造之神赫菲斯托斯 × 提坦巨人，黑曜石甲胄、熔核胸腔与巨锤', '提亚马特之翼（雷龙）：美索不达米亚创世史诗《埃努玛·埃利什》原初盐海母神提亚马特（常被描绘为巨龙）× 巴比伦雷霆龙穆什胡什意象', '诺德巨像（源初神骸）：六翼炽天使「燃烧者」光翼意象 × 柏拉图式几何星盘 × 齿轮星盘织机的蒸汽神圣机械美学；NODUS 为拉丁语「结、纽带」之意'] },
);


// 《因缘星盘 · 心象自走棋》典藏与机制考据
GALLERY_ITEMS.push(
  { src: assetUrl('art/ac_key.jpg'), title: '因缘星盘 · 主视觉：星盘之上的心象集结', tag: '第 10 弹主视觉 · 8×8 精灵自走棋', desc: '角色群像立于星盘棋局之上，金粉因缘丝线在心形与星轨间交织——自走棋与精灵养成的跨界画卷。' },
  { src: assetUrl('art/ac_table.jpg'), title: '星盘棋台 · 深蓝大理石与金纹星盘', tag: '8×8 棋盘底纹场景', desc: '深蓝大理石纹理棋台与四角金色星盘雕花，代码在其上绘制发光的 8×8 元理格子与星界分隔线。' },
  { src: assetUrl('art/ac_fern.png'), title: '心象立绘 · 菲伦（3 费 星旅/游侠）', tag: 'Q 版透明立绘 · 加速 Zoltraak 连射', desc: '芙莉莲的紫发徒弟，超速 4 连射 Zoltraak 是她的招牌，与芙莉莲同场激活「千年师徒」因缘连线。' },
  { src: assetUrl('art/ac_maple.png'), title: '心象立绘 · 梅普露（3 费 学院/圣佑）', tag: 'Q 版透明立绘 · 绝对防御圣盾', desc: '黑甲大盾配红围巾，嘲讽全体敌人并为全队撑起开场护盾——《因为太怕痛就全点防御力了》的盾之圣女。' },
  { src: assetUrl('art/ac_sally.png'), title: '心象立绘 · 莎莉（2 费 学院/游侠）', tag: 'Q 版透明立绘 · 刺客跳后排', desc: '梅普露的挚友忍者，开局闪身跳入敌方后排直取脆皮，与梅普露同场激活「盾与影的双人冒险」。' },
  { src: assetUrl('art/ac_zhouyuan.png'), title: '心象立绘 · 周元（4 费 灵渊/剑士）', tag: 'Q 版透明立绘 · 圣龙天元笔', desc: '《元尊》主角周元，金龙气运缠绕天元笔——圣龙五连斩配合神女夭夭治疗加成所向披靡。' },
  { src: assetUrl('art/ac_yaoyao.png'), title: '心象立绘 · 夭夭（5 费 灵渊/圣佑）', tag: 'Q 版透明立绘 · 神女沧海普渡', desc: '《元尊》神女夭夭，银白神衣冰心玉洁，全体巨量治疗、白玉护盾并解除眩晕，5 费首次大招触发专属 Cut-in。' },
  { src: assetUrl('art/ac_roxy.png'), title: '心象立绘 · 洛琪希（3 费 灵渊/秘术）', tag: 'Q 版透明立绘 · 豪雷积雨云', desc: '蓝帽蓝发的水圣级魔导老师，召唤大范围水弹暴雨，与惠惠同场激活「爆裂与水圣的魔法交流」。' },
  { src: assetUrl('art/ac_megumin.png'), title: '心象立绘 · 惠惠（4 费 学院/爆裂）', tag: 'Q 版透明立绘 · Explosion', desc: '红魔族天才爆裂魔法使，一炮清屏后倒地虚脱——「比起其他魔法，果然只有 Explosion 才是浪漫！」' },
  { src: assetUrl('art/ac_asuna.png'), title: '心象立绘 · 亚丝娜（3 费 锋刃/剑士）', tag: 'Q 版透明立绘 · 圣母圣咏五连突刺', desc: 'SAO 血盟骑士团副团长「闪光」，与桐人同场触发致命伤誓约替挡护盾。' },
  { src: assetUrl('art/ac_will.png'), title: '心象立绘 · 威尔（3 费 锋刃/剑士）', tag: 'Q 版透明立绘 · 苍雷魔剑斩', desc: '《杖与剑的魔剑谭》威尔·塞尔弗特，将魔力灌入大剑挥出直线贯穿剑气。' },
  { src: assetUrl('art/ac_marcille.png'), title: '心象立绘 · 玛露希尔（3 费 灵渊/圣佑）', tag: 'Q 版透明立绘 · 古代精灵治愈术', desc: '《迷宫饭》精灵魔法使玛露希尔，绿色灵光治愈生命最低的队友并附加护盾。' },
);

CODEX.push(
  { id: 'ac_codex_nexus_anima', title: '米哈游《崩坏：因缘精灵》考据：自走棋、因缘丝线与幸福测试', role: '2026–2027 米哈游新作与测试热点考据', color: '#c084fc', desc: '《崩坏：因缘精灵》（Honkai: Nexus Anima）是米哈游崩坏 IP 在 2026 年公布的新作，将精灵收集养成、自走棋策略对战、CRPG 分支检定与回溯、开放世界探索揉合在一起。玩家扮演位面旅行者（因缘师），邂逅「心象」并与其「同行精灵」缔结因缘。', stats: ['真实时间节点：2026 年 11 月 5–6 日官方宣布定档 2027 年春季公测；三测「幸福测试」（首次限量删档计费测试）于 2026 年 11 月 25 日开启，覆盖 PC、移动与云游戏平台——本特别篇制作期间正值幸福测试进行期', '自走棋核心还原：8×8 网格棋盘（敌方上半区预演 + 我方下半区布阵）；羁绊明确分为「元理」（种族阵营）与「特性」（职业定位）双维度——本作对应实装为 5 大元理 × 5 大特性与 10 组羁绊阈值', '官方术语借用：装备与武器在本作设定中称为「因缘丝线」（对应游戏内 6 基础丝线 + 8 种编织配方神器）；角色称为「心象」，星旅精灵等宠物称为「同行精灵」；玩家出战基地呼应官方家园「房车」设定（用于 CRPG 检定事件包装）', '三大模式致敬三测内容：官方三测玩法包含 PVE 肉鸽爬塔、「残局解谜」与段位匹配「因缘斗技场」（及巅峰赛、一键复制阵容码）——本作分别对应「位面旅途 10 幕 + 无尽」「3 道零随机残局推演」「积分段位斗技场」与「阵容码导出/导入」', 'CRPG 检定具象化：官方 CRPG 要素强调分支选择与检定回溯；本作「因缘检定」使用经典 D20（20 面骰）+ 属性加值对抗难度 DC（DC9～DC12）的力量/魔力/幸运三系判定，并保留失败安慰金币的保底机制'] },
  { id: 'ac_codex_autochess_rules', title: '自走棋经典规则设计考据：共享卡池、利息经济与羁绊叠乘', role: 'Auto Battler 系统方法论', color: '#38bdf8', desc: '从《刀塔自走棋》《云顶之弈》到《金铲铲之战》，自走棋品类的博弈深度来自「经济管理、卡池概率、羁绊边际收益与信息差站位」四大支柱。本作的规则数值均在纯 TypeScript 引擎中独立实现并经蒙特卡洛仿真调平。', stats: ['限量共享卡池：1～5 费棋子全局限量 26 / 20 / 16 / 11 / 7 张。购买扣减卡池，出售按星级返还（1 星退 1 张，2 星退 3 张，3 星退 9 张）——这使得「卡牌」与「卡对手」成为真实博弈', '利息与连胜经济：基础 5 金 + 利息 min(5, 金币/10 向下取整) + 连胜/连败阶梯奖励（2～3 金）+ 胜场 1 金；留 50 金吃满利息与即时提升战力的取舍构成每回合核心张力', '概率随等级迁移：Lv.4 商店以 1～2 费为主（1 费 55%），升至 Lv.8/Lv.9 后 4～5 费概率大幅提升（5 费达 5%～12%），鼓励玩家「先升人口再找高费大哥」', '羁绊不重复计数与反叠乘：同名多只棋子只计 1 层羁绊，鼓励横向铺开多元阵容；锋刃/剑士虽然高度重合，但设计时专门调校了攻速、暴击与「每 3 刀暴击」的叠乘系数并修复了双暴击 Bug，避免单一阵容无脑碾压', '确定性残局设计：3 道残局采用固定随机种子（seed=1000）——乱摆、只升星不合成神器、把装备给错人、把前排脆皮 C 位顶到前排等典型误操作都会失败，而按正确思路操作则 100% 稳定获胜'] },
  { id: 'ac_codex_crossover', title: '群星汇聚：米哈游 × 芙莉莲 × 刀剑神域 × 怕痛全防 × 元尊 × 无职 × 魔夜', role: '跨作品角色与因缘连线设计', color: '#fbbf24', desc: '本特别篇汇集多部人气作品角色组成 21 人棋子池，并以「因缘丝线连线」机制致敬不同作品之间角色关系的化学反应。', stats: ['主角 CP 连线：伊蕾娜 × 芙莉莲「灰与苍的千年旅途」（互相回蓝+法伤加成）、芙莉莲 × 菲伦「千年师徒的魔弹默契」、桐人 × 亚丝娜「黑衣剑士与白剑的誓约」（致命伤替挡护盾）', '跨作品奇妙化学反应：梅普露 × 莎莉「盾与影的双人冒险」（来自《因为太怕痛就全点防御力了》）、周元 × 夭夭「圣龙与神女的共鸣」（来自天蚕土豆《元尊》）、惠惠 × 洛琪希「爆裂与水圣的魔法交流」（《为美好的世界献上祝福！》×《无职转生》）、青子 × 有珠「山坡洋馆的双魔女」（《魔法使之夜》）、威尔（《杖与剑的魔剑谭》）与阿乌拉（《葬送的芙莉莲》七崩贤）', '专属特性彩蛋：惠惠独享「爆裂」特性（蓝量上限降低更快开大，但施法后虚脱 1.8 秒蓝量清空）、青子独享「第五魔法」元理（攻防攻速全维强化）——还原角色在原作中的标志性代价与高光'] },
);


// 《白银雾都事件簿 · 记忆宫殿》典藏与机制考据
GALLERY_ITEMS.push(
  { src: assetUrl('art/sp_key.jpg'), title: '白银雾都事件簿 · 主视觉：雾夜钟塔与侦探双魔女', tag: '第 11 弹主视觉 · 维多利亚侦探推理', desc: '侦探斗篷伊蕾娜举起黄铜放大镜、芙莉莲提着液银提灯站在白银城雨夜天台，半空悬浮着神秘的白瓷钟面面具——「焚尽灰姑娘」。' },
  { src: assetUrl('art/sp_bg_office.jpg'), title: '场景 · 雨夜侦探事务所（角落的联动街机）', tag: '维多利亚室内场景', desc: '壁炉暖光与雨夜凸窗映照的木香书房，左下角摆放着一台神秘的黄铜街机——内置可玩的《液银消消乐》！' },
  { src: assetUrl('art/sp_bg_depot.jpg'), title: '场景 · 三号液银储运站仓库', tag: '第一案搜查现场', desc: '高耸的玻璃液银储罐与铜管阀门，散落木桶与银色液泊——锁芯完好的铁门和通往升降梯的工装靴印都在此发现。' },
  { src: assetUrl('art/sp_bg_bridge.jpg'), title: '场景 · 环河铁桥煤气灯雨巷', tag: '第二案引子场景', desc: '雨雾中的维多利亚铸铁拱桥，橙色煤气灯光晕洒在湿漉漉的石板路上，远处是工业烟囱林立的哥特天际线。' },
  { src: assetUrl('art/sp_bg_clocktower.jpg'), title: '场景 · 蒸汽钟楼 7 层观景廊', tag: '第二案搜查现场', desc: '黄铜齿轮与巨大钟盘轰鸣的高空回廊，护栏断口向外翻折——那场「自杀」远比看上去残酷。' },
  { src: assetUrl('art/sp_bg_theater.jpg'), title: '场景 · 皇家大剧院午夜黑银火', tag: '第三案搜查现场', desc: '猩红帷幕半卷，舞台中央的水晶鞋雕塑燃起黑银火焰，月光从破碎天窗洒下——「焚尽灰姑娘」的剧场。' },
  { src: assetUrl('art/sp_bg_palace.jpg'), title: '记忆宫殿 · 星象逻辑殿堂', tag: '核心推理界面场景', desc: '悬浮在星云宇宙中的维多利亚拱廊、漂浮的画框与金线，以及巨大的星盘地面——伊蕾娜与芙莉莲在此拼接真相。' },
  { src: assetUrl('art/sp_maid.png'), title: '嫌疑人立绘 · 艾黛拉（女仆协会女仆长）', tag: '维多利亚角色立绘', desc: '黑长裙白围裙的女仆长，拘谨而克制——她加班擦升降梯时看见的工装背影是第一案的关键突破。' },
  { src: assetUrl('art/sp_guard.png'), title: '嫌疑人立绘 · 老巴索（环河警局巡官）', tag: '维多利亚角色立绘', desc: '提着黄铜蒸汽提灯的中年巡官，为了掩盖喝安神茶昏睡与迟到脱岗两次撒谎，却总被时钟与温度出卖。' },
  { src: assetUrl('art/sp_heir.png'), title: '嫌疑人立绘 · 文森特（朔那家族管事）', tag: '维多利亚角色立绘', desc: '深绿天鹅绒配金丝礼服、单片眼镜、白手帕与怀表——栏杆上那一缕绿丝绒线头让这位傲慢贵族无所遁形。' },
  { src: assetUrl('art/sp_miner.png'), title: '嫌疑人立绘 · 霍克（联合矿物公司主管）', tag: '维多利亚角色立绘', desc: '皮围裙与护目镜下眼神闪躲的运输主管，第 1 案监守自盗的主犯，第 3 案又被灰姑娘以把柄胁迫。' },
  { src: assetUrl('art/sp_cinderella.png'), title: '幻影立绘 · 灰姑娘（灰铃）', tag: '主线怪盗反派立绘', desc: '午夜蓝银礼服、白瓷半面具、转动时钟的玻璃权杖——面具之下，是十五年前旧港 15 号仓火灾幸存者的泪痕。' },
  { src: assetUrl('art/sp_elaina_det.png'), title: '特别立绘 · 侦探装伊蕾娜', tag: '灰之魔女特别服装', desc: '魔女帽上别着黄铜放大镜徽章，灰格子侦探披肩，手持放大镜自信微笑——白银城最不讲道理的魔导侦探！' },
);

CODEX.push(
  { id: 'sp_codex_silver_palace', title: '《白银之城》（Silver Palace）世界观与公测热点考据', role: '2026 年末公测新游考据 · 乐元素 Silver Studio', color: '#5eead4', desc: '《白银之城》（Silver Palace）是乐元素旗下 Silver Studio 研发的 UE5 维多利亚/蒸汽朋克侦探推理开放世界 ARPG，已于 2026 年 12 月 14 日开启全球公测（Android / iOS / PC / PS5），全球预约人数突破 3500 万——本轮特别篇制作时正值其公测第 12 天热度期。', stats: ['世界观术语借用：架空都市「白银城」由「液银（液态白银）」驱动；故事年号「菲莉亚娜 3 年」；1.0 首章区域「爵区」（非绝区）；五大势力——女仆协会、环河警局、朔那家族、联合矿物公司、侦探事务所', '玩法四维致敬：官方侦探能力分为「交际 / 侦察 / 判断 / 战斗」，其中推理推演在「记忆宫殿」中完成；单元案件叙事串联主线谜团「焚尽灰姑娘」（灰姑娘 Boss）——本作三大案件（储运站液银失窃、钟楼坠楼伪造遗书、大剧院焚尽灰姑娘午夜钟响）即围绕这套术语构建完整原创推理剧本', '真实联动热点还原：公测期间官方确认联动《开心消消乐》与柯南·道尔基金会，并推出五星角色馨西亚二世、1.1 版本「旧愿与新雪」等热点——本作在侦探事务所画面中专门绘制了一台联动街机，内置真正可玩的 6×6 三消小游戏《液银消消乐》（相邻交换、三连消除、重力下落补齐、连锁计分），并用「推理累了去街机摸鱼赢护身符」包装侦探理智恢复机制', '柯南·道尔基金会与演绎法致敬：本作证物链推理强调福尔摩斯式演绎法（烟叶与墨水、鞋印尺码与步幅、笔迹左右手习惯），在「记忆宫殿」中以逻辑碎片拼图还原作案过程', '独立性声明：本作角色立绘、场景与主视觉全部为 AI 原创绘制的同人风格美术，代码为纯 TypeScript/React 独立编写，不含任何《白银之城》官方解包素材'] },
  { id: 'sp_codex_detective_games', title: '本格推理游戏机制考据：逆转裁判 × 弹丸论破 × 记忆宫殿', role: 'AVG 推理系统与交互设计', color: '#fbbf24', desc: '优秀的推理 AVG 不是「猜选择题」，而是让玩家亲手经历「发现矛盾 → 拿出证据 → 击碎谎言 → 重建现场」的心流。本作将这一循环拆成可触控、可键盘、可读屏辅助的明确步骤。', stats: ['矛盾指证（逆转裁判式）：对每句证词单独选中并出示证物，指对触发红金斜纹「矛盾指证！」横幅 + 证物特写 + 震屏 + 玻璃碎裂与重鼓音效 + 证人破防多行改口小剧场；宽容设计允许同一谎言被 1～3 件相关证物中任意一件戳穿，且错指后由伊蕾娜给出方向性提示（不给答案剧透）', '理智值与坏结局原地复活：初始 5 点理智，指错扣 1、指对回 1；理智归零进入坏结局《雾中冤罪》，该结局同样永久记入结局图鉴，并提供「恢复理智·重试本段」原地满状态继续（证物一件不丢）——既保留失误代价，又绝不卡死玩家', '记忆宫殿与犯罪重演：将抽象证据转化为具体的「记忆碎片卡」（含干扰项），支持点选填入与原生下拉框双交互；错误槽位单独标红并给出该问题的专属提示；全对后进入「聚光灯犯罪重演」——圆形聚光灯在场景插画上移动锁定每一步的关键位置与动作标签，分步还原作案过程', '多结局图鉴设计：2 个真结局（公开报业《黎明银辉》/ 移交法庭《雾中衡平》）+ 1 个普通结局（《迷雾结案》）在终章由玩家主动抉择；1 个坏结局通过理智归零解锁并鼓励主动收集'] },
);

// ===== v4.12.0 第 12 轮：星咏魔女交响诗（音游 × 魔法对波） =====
GALLERY_ITEMS.push(
  { src: assetUrl('art/cs_key.jpg'), title: '星咏魔女交响诗 · 星穹主视觉', tag: '第 12 轮 · 音游主视觉 KV', desc: '伊蕾娜×芙莉莲×鹿目圆×裁判官艾琳同台交响祭：星环与金色五线谱下的四重奏。' },
  { src: assetUrl('art/cs_stage_aurora.jpg'), title: '星夜极光交响露天舞台', tag: '场景 · 第一幕舞台', desc: '《星屑旅路 · Luminous Waltz》北国极光舞台：水晶拱门与流光极光，第一根琴弦在此重连。' },
  { src: assetUrl('art/cs_stage_reten.jpg'), title: '廻天齿轮圣咏剧场', tag: '场景 · 第二幕舞台', desc: '《彼方の廻天》舞台：粉蓝星穹中的巨型金色时钟与玫瑰彩窗，致敬廻天与梶浦圣咏。' },
  { src: assetUrl('art/cs_stage_trial.jpg'), title: '白蔷薇哥特魔女审判庭', tag: '场景 · 终幕舞台', desc: '《LaVI · 魔女審判ノ夜》舞台：管风琴管墙、彩窗玫瑰与白瓷面具徽记，以歌声开庭。' },
  { src: assetUrl('art/cs_stage_neon.jpg'), title: '霓虹企业魔法电音巨蛋', tag: '场景 · 电音舞台', desc: '《BooooM☆星屑企业魔法》舞台：紫青霓虹光环与激光粒子，EDM 舞曲狂欢现场。' },
  { src: assetUrl('art/cs_elaina_idol.png'), title: '伊蕾娜 · 星咏指挥家偶像装', tag: '角色立绘 · RGBA 透明', desc: '黑金星光短裙、魔导耳麦与星辉指挥棒，灰之魔女亲自登台执棒。' },
  { src: assetUrl('art/cs_frieren_stage.png'), title: '芙莉莲 · 千年水晶竖琴师', tag: '角色立绘 · RGBA 透明', desc: '白金竖琴礼装与水晶竖琴，用一千年的和声温柔接住每一个旋律。' },
  { src: assetUrl('art/cs_madoka.png'), title: '鹿目圆 · 圆环之理神装', tag: '角色立绘 · RGBA 透明', desc: '粉白多层神礼服、羽翼与花杖指挥棒，把希望射穿轮回齿轮的歌姬。' },
  { src: assetUrl('art/cs_homura.png'), title: '晓美焰 · 紫晶小提琴手', tag: '角色立绘 · RGBA 透明', desc: '黑紫菱格礼裙与魔导小提琴，冷艳而坚定的时停提琴手。' },
  { src: assetUrl('art/cs_judge.png'), title: '艾琳·维达 · 白蔷薇裁判官', tag: '原创角色立绘 · RGBA 透明', desc: '黑白绯红哥特洛丽塔礼服、金天平头饰与银指挥鞭：以歌声为辩护词的审判官。' },
  { src: assetUrl('art/cs_cut_elaina.jpg'), title: '奥义 Cut-in · 终焉星屑魔炮', tag: '奥义特写 · 第一/三幕', desc: '伊蕾娜星光魔炮全开特写：魔法阵、飞散乐谱与星屑洪流。' },
  { src: assetUrl('art/cs_cut_madoka.jpg'), title: '奥义 Cut-in · 圆环时停彼方神弓', tag: '奥义特写 · 第二幕', desc: '鹿目圆×晓美焰背靠背星环射击：粉色神弓光箭与紫色魔导光束交织。' },
);
CODEX.push(
  { id: 'codex_cantus_2026_rhythm', title: '2026 年音乐与魔法少女跨界考据：廻天彼方 × 魔裁邦多利 × 交织的乐章', role: '第 12 轮实时检索题材考据', color: '#f0abfc', desc: '本特别篇创作前对 2026 年下半年 ACGN 与音游领域公开资讯进行了联网检索，以下真实事件构成了选曲气质、舞台美术与世界观联动的灵感来源。', stats: [
    '剧场版《魔法少女小圆〈瓦普尔吉斯的廻天〉》于 2026 年 8 月 28 日公开，主题歌「彼方」由梶浦由记 / FictionJunction 担当，收录曲还包括手游《Magia Exedra》主题歌「lighthouse」——本作曲目《彼方の廻天》以 G 小调圣咏 Pad、钟琴琶音与和声小调半音阶向其致敬',
    '《BanG Dream! 少女乐团派对！》（ガルパ）于 2026 年 11 月 6 日开启与《魔法少女的魔女裁判》的联动，Roselia 为该企划 MV 项目「ココロノクライ」Episode Ⅳ 佐伯ミリア创作新曲「The Tale was Hers」（2026.10.30 配信），Morfonica 翻唱「LaVI-Bavellabion」——本作曲目《LaVI · 魔女審判ノ夜》与原创裁判官艾琳·维达由此汲取哥特审判与乐队交响灵感',
    'B 站代理《BanG Dream! Our Notes》（中文名《BanG Dream! 交织的乐章》）公布 2026 年内上线，以 MyGO!!!!! 与 Ave Mujica 为起点展开五支乐队多线叙事——印证了「剧情战役 × 乐队音游」融合形态的市场热度',
    'TV 动画《株式会社マジルミエ》第 2 期于 2026 年 7 月 4 日开播，ED「BooooM!!!」由宝钟玛琳演唱、Giga 担当作编曲，延续 Giga 标志性的高能电子舞曲与魔法少女职场世界观——对应本作曲目《BooooM☆星屑企业魔法》',
  ] },
  { id: 'codex_cantus_tech', title: '「打的就是旋律」：音游判定引擎与 Web Audio 实时合成架构', role: '音游工程与手感设计', color: '#67e8f9', desc: '所有曲目与谱面均由确定性算法生成并由 Web Audio 振荡器实时演奏，不依赖任何外部音频文件；判定引擎与渲染、音频完全解耦，保证毫秒级精度与可复现测试。', stats: [
    '音画同源谱面：先用种子 PRNG 按调式音阶与和弦进行（如廻天 i-VI-III-VII / 哥特 bII 弗利吉亚半音压迫 / EDM IV-I-V-vi）生成主旋律 lead 事件，再从中提取玩家击打音符——因此玩家每次击打发出的钟琴音高就是原曲当前旋律音高，背景自动播放的 lead 仅以低音量铺底，漏音也不会让旋律彻底断裂',
    '四档节奏信号与反向对波：Tap 晶石、Hold 长按（100ms 间隔 tick 回蓝加分，尾端前 140ms 宽限，提前松手 HOLD BREAK）、金色「破」星弹（漏掉 Boss 回血的奖惩设计）、暗紫「咒」球（±175ms 宽限节拍反击，鼓励主动对波而非被动挨打）；远离音符按空键不扣分不断连（现代移动端音游常见宽容设计）',
    'AUTO 与练习保底双保障：AUTO 模式走与人工完全一致的 laneDown/laneUp 标准判定路径，12 张谱面经 Node 仿真全部 0 Miss 达成 ALL PERFECT；故事战役提供练习保底（HP 下限锁 1 不中断曲目）与演出中实时切换 AUTO，确保任何水平的玩家都能欣赏到完整剧情与 QTE Cut-in',
  ] },
);

// ===== v4.13.0 第 13 轮：墨火无间 · 武林极道试炼（水墨武侠 Boss Rush） =====
GALLERY_ITEMS.push(
  { src: assetUrl('art/ir_key.jpg'), title: '墨火无间 · 水墨长卷主视觉', tag: '第 13 轮 · 水墨主视觉 KV', desc: '宣纸泼墨中的斗笠刀客、金瞳醒狮与红日——画卷角落里还藏着一位探出脑袋看热闹的魔女小线稿。' },
  { src: assetUrl('art/ir_bg_forge.jpg'), title: '第一境 · 焚铁熔炉山庄', tag: '场景 · 熔炉火雨', desc: '赤炼的领地：铜炉赤浆、飞火流萤与墨色屋脊，热浪仿佛要烧穿画纸。' },
  { src: assetUrl('art/ir_bg_bamboo.jpg'), title: '第二境 · 月影青竹雾林', tag: '场景 · 竹林听雨', desc: '雾隐的领地：干笔竹叶、月下冷雾与零星红叶，杀机藏于竹影之间。' },
  { src: assetUrl('art/ir_bg_array.jpg'), title: '第三境 · 七星云海剑阁', tag: '场景 · 云海剑阵', desc: '天枢长老的剑台：插在石缝中的古剑、云海月轮与道观飞檐。' },
  { src: assetUrl('art/ir_bg_lion.jpg'), title: '第四境 · 南狮古祠擂台', tag: '场景 · 非遗醒狮', desc: '金瞳狮王的擂台：岭南镬耳屋、悬挂的红灯笼与梅花桩木阵。' },
  { src: assetUrl('art/ir_bg_summit.jpg'), title: '第五境 · 绝顶孤松残阳', tag: '场景 · 终焉绝顶', desc: '无名客静候之地：悬崖孤松、血染残阳与苍茫墨山。' },
  { src: assetUrl('art/ir_hero_mobai.png'), title: '水墨侠客 · 墨白', tag: '角色立绘 · 唐横刀客', desc: '斗笠红巾、横刀「断水」——孤蓑横刀的均衡剑客。' },
  { src: assetUrl('art/ir_hero_feiren.png'), title: '水墨侠客 · 绯刃', tag: '角色立绘 · 双刀女侠', desc: '朱红衣袂、雌雄双刀「朱莲」——疾风骤雨般的连斩女侠。' },
  { src: assetUrl('art/ir_hero_swordmonk.png'), title: '水墨侠客 · 孤竹先生', tag: '角色立绘 · 听竹剑仙', desc: '白须道袍、松纹古剑「听竹」——弹反宗师，后发制人。' },
  { src: assetUrl('art/ir_boss_forge.png'), title: 'Boss · 熔炉刀魔赤炼', tag: '水墨立绘 · 第一境', desc: '裂开的地狱铁甲与熔岩巨刃，全身流淌着朱砂色的铁火。' },
  { src: assetUrl('art/ir_boss_snake.png'), title: 'Boss · 青蛇剑客雾隐', tag: '水墨立绘 · 第二境', desc: '蛇形软剑与青碧毒雾，静立如竹、动若惊蛇。' },
  { src: assetUrl('art/ir_boss_array.png'), title: 'Boss · 七星剑阵天枢', tag: '水墨立绘 · 第三境', desc: '剑指诀起，七柄古剑悬于身后结成北斗剑轮。' },
  { src: assetUrl('art/ir_boss_lion.png'), title: 'Boss · 金瞳醒狮南狮王', tag: '水墨立绘 · 第四境（非遗致敬）', desc: '岭南狮头与神将躯体的完美结合：金瞳怒目、朱砂鬃火。' },
  { src: assetUrl('art/ir_boss_soul.png'), title: 'Boss · 终焉影魂无名客', tag: '水墨立绘 · 第五境', desc: '白瓷半面、黑衣双刃与身后水墨残影——六十六日宿命的化身。' },
  { src: assetUrl('art/ir_cut_ink.jpg'), title: '处决特写 · 墨断山河一刀寒', tag: '奥义 Cut-in · 泼墨留白', desc: '朱红一刀劈开浓墨飞白，碎刃悬空——处决与奥义演出主视觉。' },
  { src: assetUrl('art/ir_cut_support.jpg'), title: '合体奥义 · 千风星涡与星屑魔炮', tag: '跨界 Cut-in · 水墨×魔法', desc: '伊蕾娜与芙莉莲撕开《六十六日录》画卷破壁而出：千风星涡卷起浓墨枫叶，星屑魔炮贯穿水墨长空。' },
);
CODEX.push(
  { id: 'codex_ir_2026_phantom_blade', title: '《影之刃零》2026 发售与国产 3A 武侠里程碑考据', role: '第 13 轮实时检索题材考据', color: '#c0392b', desc: '创作本特别篇前通过联网检索核对了《影之刃零》2026 年下半年的真实发售与获奖数据，以下公开报道构成了本轮「杀气、功夫朋克、舞狮 Boss、六十六日宿命」设计的考据底色。', stats: [
    '发售与商业成绩：灵游坊（S-GAME）自主研发发行的 UE5 武侠动作游戏《影之刃零》于 2026 年 10 月 29 日在 PC 与 PS5 正式发售；官方公布发售 72 小时全平台销量突破 400 万份、流水超 10 亿元、登顶 Steam 全球畅销榜，最高同时在线突破 83 万（媒体公开报道）',
    '年度奖项与口碑：2026 年 12 月 11 日 TGA 颁奖典礼上，《影之刃零》拿下「最佳动作游戏」，成为继《黑神话：悟空》之后又一部获 TGA 最佳动作的国产作品；同月金摇杆奖获第二名（1% 票差惜败的报道亦广为流传）；发售初期媒体均分约 88 分',
    '甄子丹与「功夫朋克」：知名动作影星甄子丹自 2023 年起担任游戏创意监制、动作顾问及核心动捕/面捕演员（角色「暗魔天堡之主：魔渊」），甄家班深度参与武打编排；视觉以水墨留白融合中式机械义肢蒸汽朋克，被海外媒体称为区别于慢节奏类魂的「武侠动作/功夫朋克」——外媒盛赞「终于不是类魂滚来滚去」「打得漂亮比通关更重要」',
    '杀气系统与非遗文化：主角「魂」心脏被刺穿、生命仅余 66 天（「六十六日」设定来源），战斗强调「杀气资源管理」与「弹开招架」的攻防一体博弈；Boss 战融入舞狮（CGTN 专访《舞狮 Boss 战幕后非遗匠心》）、峨眉剑法、京剧等中国传统文化元素，据报道水墨场景由央美团队纯手绘打磨',
    '独立同人声明：《影之刃零》官方强调场景原画纯手绘；本站为同人致敬作品，所有本轮立绘与场景均为 AI 生成工具绘制的原创同人风格水墨插画，不含灵游坊、央美团队或任何版权方的官方原画与素材，角色「墨白 / 绯刃 / 孤竹先生 / 赤炼 / 雾隐 / 天枢」等亦为本作原创',
  ] },
  { id: 'codex_ir_mechanics', title: '从「类魂翻滚」到「水墨拼刀」：弹反架势与杀气攻防实现', role: '动作战斗系统设计解析', color: '#b45309', desc: '本特别篇将《影之刃零》「杀气资源管理、攻防一体」与《只狼》「架势条、弹反、红光危」融合为一套 60Hz 纯逻辑可复现的战斗系统。', stats: [
    '双资源而非传统蓝条：杀气通过攻击命中、弹反与自然回复积攒，用于释放重击破势（杀气足够全额威力，不足也能轻蓄重劈保证手感不断档）；剑意积攒满 100 释放带特写停顿的奥义，实现「越敢进攻越有资源」的正循环',
    '三层攻防博弈：① 白锋剑芒（普通刀招，头顶白色四角星提示「可弹反」）→ 在命中前 200ms 内按弹反可无伤震出火星、打断 Boss 招式并大幅削架势；② 朱红「危」印章（红光大招，不可弹反，按弹反会被重击并提示）→ 用带无敌帧的瞬步或轻功跃起躲开；③ 红光全程未命中玩家时触发【看破】：Boss 攻击落空硬直、暴露承伤破绽，鼓励玩家主动拆解大招而非一味逃跑',
    '架势崩解与处决特写：弹反（每次削约 30 架势）与重击破势（削 28~46 架势）快速填满架势条 → Boss 跪地 4.5 秒且承伤 ×1.45；此时按 R 或点击金色处决按钮触发全屏泼墨 Cut-in，造成最大生命 24% 附加固定高额真伤。为防止无限弹反锁死 Boss，加入「韧性回复」机制（攻击状态下韧性缓慢恢复），但破甲处决收益永不衰减',
    '肉鸽连战与可观赏性兜底：五境连战之间在「竹亭煮茶」回复 42% 生命、听伊蕾娜与芙莉莲点评上局战况并三选一秘卷（12 种，单局内不重复）；内置 AI 剑客（同时用于 Node 平衡仿真与游戏内「AI 剑客」一键观战开关）能弹反飞剑、瞬步看破红光、破甲处决——实测五位 Boss 在「完全不操作」下玩家 100% 败北，而会弹反与看破的 AI 剑客均能取胜',
  ] },
);

