// 星咏魔女交响诗（Magia Cantus）· 数据与文案
// 纯原创数据表：曲目、角色、羁绊、剧情战役、存档接口

export type LaneKey = 'D' | 'F' | 'J' | 'K';
export const LANE_KEYS: LaneKey[] = ['D', 'F', 'J', 'K'];
export const LANE_NAMES = ['风 · 苍', '光 · 星', '暗 · 晶', '焰 · 绯'];
export const LANE_COLORS = ['#38bdf8', '#fbbf24', '#c084fc', '#fb7185'];
export const LANE_DARK = ['#0c4a6e', '#713f12', '#581c87', '#881337'];

export type DiffId = 'easy' | 'normal' | 'hard';
export const DIFFS: { id: DiffId; name: string; lv: string; color: string; desc: string }[] = [
  { id: 'easy', name: '星尘初咏', lv: 'LV.6', color: '#34d399', desc: '以四分音符与舒缓长音为主，适合第一次握起指挥棒。' },
  { id: 'normal', name: '魔导进阶', lv: 'LV.13', color: '#38bdf8', desc: '八分音符与双押加入，旋律与鼓点交织。' },
  { id: 'hard', name: '神域极意', lv: 'LV.21', color: '#f43f5e', desc: '高速连打、交错双押与密集长音，献给真正的星咏大师。' },
];

export type SongStyle = 'waltz' | 'reten' | 'gothic' | 'edm';
export interface SongDef {
  id: string;
  title: string;
  subtitle: string;
  singerLabel: string;
  bpm: number;
  bars: number; // 小节数（每小节4拍）
  style: SongStyle;
  stageBg: string;
  accent: string;
  secondary: string;
  keyRoot: number; // 主音 MIDI
  minor: boolean;
  tribute: string;
  story: string;
  coverChar: string; // 角色立绘（卡片封面立绘）
}

export const SONGS: SongDef[] = [
  {
    id: 'aurora_waltz',
    title: '星屑旅路 · Luminous Waltz',
    subtitle: '星夜极光圆舞曲',
    singerLabel: '伊蕾娜 × 芙莉莲 星夜合唱',
    bpm: 128,
    bars: 36,
    style: 'waltz',
    stageBg: 'art/cs_stage_aurora.jpg',
    accent: '#38bdf8',
    secondary: '#fbbf24',
    keyRoot: 69, // A 大调
    minor: false,
    tribute: '《魔女之旅》旅行圆舞曲气质 ×《葬送的芙莉莲》千年长歌',
    story: '北国极光下的露天交响祭。伊蕾娜挥动星光指挥棒，芙莉莲拨响千年精灵竖琴——第一缕咏唱之声在寂静雪原中苏醒。',
    coverChar: 'elaina',
  },
  {
    id: 'reten_kanata',
    title: '彼方の廻天',
    subtitle: '齿轮与圆环的镇魂圣咏',
    singerLabel: '鹿目圆 × 晓美焰 神域二重唱',
    bpm: 138,
    bars: 38,
    style: 'reten',
    stageBg: 'art/cs_stage_reten.jpg',
    accent: '#f472b6',
    secondary: '#a78bfa',
    keyRoot: 67, // G 小调
    minor: true,
    tribute: '致敬 2026.8.28 剧场版《魔法少女小圆〈瓦普尔吉斯的回天〉》与梶浦由记式圣咏「彼方」意象',
    story: '巨大的金色齿轮在星穹中倒转。粉色神弓与紫黑小提琴的共鸣，要斩断「把希望困在轮回里」的无音结界。',
    coverChar: 'madoka',
  },
  {
    id: 'lavi_trial',
    title: 'LaVI · 魔女審判ノ夜',
    subtitle: '白瓷与玫瑰的法庭组曲',
    singerLabel: '裁判官艾琳 × 芙莉莲 哥特交响',
    bpm: 154,
    bars: 40,
    style: 'gothic',
    stageBg: 'art/cs_stage_trial.jpg',
    accent: '#e11d48',
    secondary: '#c084fc',
    keyRoot: 64, // E 小调
    minor: true,
    tribute: '致敬 2026.11《BanG Dream! 少女乐团派对！》×《魔法少女的魔女裁判》联动及《交织的乐章》哥特乐队风',
    story: '管风琴轰鸣，白瓷面具高悬。裁判官艾琳以指挥棒代天平：「魔女之名不是罪名——让心之声站上被告席！」',
    coverChar: 'judge',
  },
  {
    id: 'magilumiere_boom',
    title: 'BooooM☆星屑企业魔法',
    subtitle: '霓虹加班也要全力闪耀！',
    singerLabel: '伊蕾娜 × 惠惠 × 艾琳 电子狂欢',
    bpm: 160,
    bars: 40,
    style: 'edm',
    stageBg: 'art/cs_stage_neon.jpg',
    accent: '#22d3ee',
    secondary: '#f43f5e',
    keyRoot: 70, // Bb 大调
    minor: false,
    tribute: '致敬 2026.7《株式会社マジルミエ》第 2 期 ED「BooooM!!!」Giga 风舞曲与职场魔法少女题材',
    story: '「把怪异当成业务 KPI？那本天才魔女就用一发超负荷魔炮把 KPI 和魔王一起炸飞！」霓虹舞台全体起立！',
    coverChar: 'elaina',
  },
];

export interface CharDef {
  id: string;
  name: string;
  title: string;
  color: string;
  portrait: string; // 立绘
  avatar: string; // 小头像（可用立绘配 object-position top）
  voiceRole: string;
  source: string;
}

export const CHARS: Record<string, CharDef> = {
  elaina: {
    id: 'elaina', name: '伊蕾娜', title: '星咏指挥家 · 灰之魔女', color: '#7dd3fc',
    portrait: 'art/cs_elaina_idol.png', avatar: 'art/cs_elaina_idol.png', voiceRole: '星光指挥棒 & 主唱',
    source: '《魔女之旅》',
  },
  frieren: {
    id: 'frieren', name: '芙莉莲', title: '千年竖琴师 · 葬送的魔导师', color: '#fde68a',
    portrait: 'art/cs_frieren_stage.png', avatar: 'art/cs_frieren_stage.png', voiceRole: '水晶竖琴 & 和声',
    source: '《葬送的芙莉莲》',
  },
  madoka: {
    id: 'madoka', name: '鹿目圆', title: '圆环之理 · 星穹歌姬', color: '#f9a8d4',
    portrait: 'art/cs_madoka.png', avatar: 'art/cs_madoka.png', voiceRole: '星光神弓 & 主唱',
    source: '《魔法少女小圆》（廻天考据联动）',
  },
  homura: {
    id: 'homura', name: '晓美焰', title: '时停提琴手 · 恶魔与焰', color: '#c084fc',
    portrait: 'art/cs_homura.png', avatar: 'art/cs_homura.png', voiceRole: '紫晶小提琴',
    source: '《魔法少女小圆》',
  },
  judge: {
    id: 'judge', name: '艾琳·维达', title: '白蔷薇裁判官 · 咏唱执行官', color: '#fb7185',
    portrait: 'art/cs_judge.png', avatar: 'art/cs_judge.png', voiceRole: '天平指挥鞭 & 咏唱',
    source: '原创（致敬《魔法少女的魔女裁判》哥特审判美学）',
  },
  megumin: {
    id: 'megumin', name: '惠惠', title: '爆裂鼓手 · 红魔族第一乐队狂', color: '#f87171',
    portrait: 'art/ac_megumin.png', avatar: 'art/face_megumin.jpg', voiceRole: '爆裂定音鼓',
    source: '《为美好的世界献上祝福！》',
  },
};

export interface BondDef {
  id: string;
  name: string;
  chars: [string, string];
  passive: string;
  desc: string;
}

export const BONDS: BondDef[] = [
  { id: 'bond_master', name: '师徒星屑（伊蕾娜×芙莉莲）', chars: ['elaina', 'frieren'], passive: 'perfectWindow', desc: 'Perfect 判定窗口 +6ms，音符命中额外回复魔力生命。' },
  { id: 'bond_law', name: '圆环因果（鹿目圆×晓美焰）', chars: ['madoka', 'homura'], passive: 'hpRegen', desc: '每秒自动回复 1.2 点魔力生命，Max HP 上限 +10。' },
  { id: 'bond_trial', name: '灰之辩护（伊蕾娜×艾琳）', chars: ['elaina', 'judge'], passive: 'scoreBoost', desc: '全部音符基础得分 +12%，破咒星弹对 Boss 伤害 +20%。' },
  { id: 'bond_boom', name: '爆裂交响（惠惠×伊蕾娜）', chars: ['megumin', 'elaina'], passive: 'feverPower', desc: '领域展开持续时间 +4 秒，共鸣槽积攒速度 +20%。' },
  { id: 'bond_kanata', name: '神域三重奏（鹿目圆×芙莉莲）', chars: ['madoka', 'frieren'], passive: 'resonanceGain', desc: '共鸣槽积攒速度 +30%，Good 不再中断连击率权重提升。' },
  { id: 'bond_rose', name: '黑蔷薇圣裁（晓美焰×艾琳）', chars: ['homura', 'judge'], passive: 'parryPower', desc: '破咒反击伤害 +50%，漏音扣血减少 30%。' },
];

export interface ScriptLine {
  speaker: string; // CHARS id 或 'boss' / 'narrator'
  customName?: string;
  text: string;
  bg?: string;
}

export interface StoryAct {
  index: number;
  id: string;
  name: string;
  chapterTag: string;
  bossName: string;
  bossTitle: string;
  bossColor: string;
  bossIcon: string;
  songId: string;
  recommendedDiff: DiffId;
  bossHp: number;
  gimmick: string;
  gimmickDesc: string;
  cutinImg: string;
  ultimateName: string;
  intro: ScriptLine[];
  afterWin: ScriptLine[];
  perfectWinExtra: ScriptLine[];
}

export const STORY_ACTS: StoryAct[] = [
  {
    index: 0,
    id: 'act1',
    name: '第一幕 · 失声的歌剧院',
    chapterTag: 'ACT I — THE MUTED OPERA',
    bossName: '哑音指挥家 · 诺克顿',
    bossTitle: '寂静魔王麾下第一指挥',
    bossColor: '#38bdf8',
    bossIcon: '🎼',
    songId: 'aurora_waltz',
    recommendedDiff: 'normal',
    bossHp: 42000,
    gimmick: '静音弹幕',
    gimmickDesc: 'Boss 会发射暗紫色「禁音符」袭向轨道。在禁音符到达判定线时按下对应轨道（或击中金色破咒星弹）即可将其击碎反击！',
    cutinImg: 'art/cs_cut_elaina.jpg',
    ultimateName: '终焉星屑魔炮 · 安可',
    intro: [
      { speaker: 'narrator', text: '星咏历 2026 年冬，万界音乐祭的钟声没有响起。不知从何时起，人们发不出歌声，连风铃也陷入了死一般的沉默。', bg: 'art/cs_stage_aurora.jpg' },
      { speaker: 'elaina', text: '连魔导回声的录音水晶都哑掉了……这可不是普通的静音魔法。你感觉到了吧，芙莉莲？空气里的「旋律」被人抽走了。', bg: 'art/cs_stage_aurora.jpg' },
      { speaker: 'frieren', text: '嗯。像是有人把世界当作一把竖琴，然后把琴弦一根根剪断。看前面雪原上——那个人拿着指挥棒，却没有发出一点声音。' },
      { speaker: 'boss', customName: '哑音指挥家 · 诺克顿', text: '嘘……别再吵了。只要世上再没有刺耳的高音与走调的合唱，所有人就能永远安静地睡在我的寂静圆舞曲里。', bg: 'art/cs_stage_aurora.jpg' },
      { speaker: 'elaina', text: '把「听不见」当成温柔，你也太自作主张了吧！指挥棒借我用一下——芙莉莲，给我伴奏，我要把大家的耳朵叫醒！' },
      { speaker: 'frieren', text: '好。这次我不会用攻击魔法，用竖琴就好。让我听听，你能不能把这片雪原变成星星。' },
    ],
    afterWin: [
      { speaker: 'boss', customName: '诺克顿（面具碎裂）', text: '怎么会……那支曲子……我竟然还记得……五百年前给孙女唱过的摇篮曲……', bg: 'art/cs_stage_aurora.jpg' },
      { speaker: 'frieren', text: '原来你不是讨厌歌声。你只是太久没听到别人为你唱歌了。' },
      { speaker: 'elaina', text: '第一根琴弦接上了！你看，雪原上的极光都跟着节拍亮起来了！不过——天上那座倒转的大钟是怎么回事？' },
    ],
    perfectWinExtra: [
      { speaker: 'elaina', text: '完美谢幕！看到没，连音符都在替我们鼓掌！这就叫灰之魔女的舞台统治力（叉腰）。' },
      { speaker: 'frieren', text: '（轻轻鼓掌）确实……很了不起。回去以后，也想再听你弹一次这首曲子。' },
    ],
  },
  {
    index: 1,
    id: 'act2',
    name: '第二幕 · 白瓷面具的安可',
    chapterTag: 'ACT II — WALPURGIS REVERIE',
    bossName: '廻天乐团长 · 魔女之影',
    bossTitle: '困于轮回之钟的幻想残响',
    bossColor: '#f472b6',
    bossIcon: '🕰️',
    songId: 'reten_kanata',
    recommendedDiff: 'normal',
    bossHp: 56000,
    gimmick: '廻天齿轮',
    gimmickDesc: 'Boss 的廻天齿轮会降下更密集的禁音符，并在乐章高潮制造双轨同时压迫！优先用破咒星弹与 Fever 轰开结界。',
    cutinImg: 'art/cs_cut_madoka.jpg',
    ultimateName: '圆环时停 · 彼方神弓',
    intro: [
      { speaker: 'narrator', text: '极光散尽，天空裂开一道粉紫色的缝隙。巨大的黄铜齿轮缓缓转动，仿佛整个世界被谁按下了「倒带」。', bg: 'art/cs_stage_reten.jpg' },
      { speaker: 'madoka', text: '这里……是「廻天」的回声。无数没能传达到的声音，被困在了同一秒钟里，一直重复着绝望的安可。', bg: 'art/cs_stage_reten.jpg' },
      { speaker: 'homura', text: '越是想要拯救，就越是被时间漩涡吞没。这种旋律……我再熟悉不过了。但这次，你不是一个人站在圆环中央。' },
      { speaker: 'madoka', text: '嗯！焰，你的小提琴和我的弓弦，从前只能在月光下悄悄合奏——今天，我们要唱给所有人听！' },
      { speaker: 'boss', customName: '廻天乐团长 · 魔女之影', text: '（巨大的白瓷面具缓缓浮现）回到十二点前吧……在悲剧发生前停下吧……只要循环下去，就不会再失去了……', bg: 'art/cs_stage_reten.jpg' },
      { speaker: 'homura', text: '（抬起琴弓）时间的循环由我来斩断。小圆——瞄准齿轮的中心，把「明天」射穿！' },
    ],
    afterWin: [
      { speaker: 'madoka', text: '齿轮……开始正向转动了！你听，远处有人在跟着哼歌，越来越多……哭声变成了歌声！', bg: 'art/cs_stage_reten.jpg' },
      { speaker: 'homura', text: '（垂下琴弓，嘴角微微上扬）嗯。这次不是轮回的幻影，是真的未来。' },
      { speaker: 'judge', text: '（从法庭高台上走下，鼓着掌）精彩绝伦的二重奏。不过两位，先别急着谢幕——魔王城的审判庭上，还有最后一支「无声咏叹调」等着我们破译呢。' },
    ],
    perfectWinExtra: [
      { speaker: 'homura', text: '连时停的间隙都被音符填满了……这种程度的默契，连命运都要让步吧。' },
      { speaker: 'madoka', text: '嘿嘿，因为焰拉琴的时候，我闭着眼睛也知道下一个音会落在哪里呀！' },
    ],
  },
  {
    index: 2,
    id: 'act3',
    name: '终幕 · 寂静王座与黎明安可',
    chapterTag: 'FINAL ACT — LA VI EN ROSE',
    bossName: '无音魔王 · 玛尔法斯',
    bossTitle: '吞噬万界旋律的寂灭意志',
    bossColor: '#e11d48',
    bossIcon: '👑',
    songId: 'lavi_trial',
    recommendedDiff: 'normal',
    bossHp: 68000,
    gimmick: '魔女审判结界',
    gimmickDesc: '最终决战！魔王全力施放禁音符风暴。击破金色破咒星弹与禁音符反击可大幅削减魔王神格；撑住咏唱并在终局 QTE 拼刀定胜负！',
    cutinImg: 'art/cs_cut_elaina.jpg',
    ultimateName: '星咏大魔导 · 万界合唱终曲',
    intro: [
      { speaker: 'narrator', text: '管风琴的声管全部锈蚀成灰白色。无音魔王的王座上，悬浮着从万界掠来的亿万枚发光音符——像一座被冻结的银河。', bg: 'art/cs_stage_trial.jpg' },
      { speaker: 'judge', text: '被告「无音魔王·玛尔法斯」，你因涉嫌剥夺全宇宙生灵「歌唱与悲伤的权利」，现在开庭审判！本席艾琳·维达，兼任今日的指挥。', bg: 'art/cs_stage_trial.jpg' },
      { speaker: 'boss', customName: '无音魔王 · 玛尔法斯', text: '歌声只会带来争吵、谎言与刺耳的悲鸣。只有绝对的寂静，才是永恒的秩序。魔女们，你们的舌头也终将化为尘埃。', bg: 'art/cs_stage_trial.jpg' },
      { speaker: 'elaina', text: '你说的没错，歌声里确实有谎言和争吵。可是——', bg: 'art/cs_stage_trial.jpg' },
      { speaker: 'frieren', text: '可是也有人隔着一千年，依然在弹同一首曲子。' },
      { speaker: 'madoka', text: '有人在歌声里约定要变成更好的人！' },
      { speaker: 'homura', text: '有人为了再听一次那个人的声音，走过了无数次轮回。' },
      { speaker: 'judge', text: '全体演出者注意——这不是死刑判决，而是对「寂静」的正当防卫！全体起立，奏响终章！' },
    ],
    afterWin: [
      { speaker: 'narrator', text: '轰然巨响中，王座崩塌。被封印亿万年的金色音符如候鸟群般冲出魔王城，飞向世界的每一个角落。', bg: 'art/cs_stage_neon.jpg' },
      { speaker: 'boss', customName: '玛尔法斯（消散的残响）', text: '原来……我封存的并不是噪音……而是全世界的心跳声吗……', bg: 'art/cs_stage_neon.jpg' },
      { speaker: 'elaina', text: '结束了！万界的旋律都回来了——喂，芙莉莲，你眼角是不是湿了？' },
      { speaker: 'frieren', text: '……只是耳边的共鸣太响了。走吧，伊蕾娜，最后一首安可曲，大家可都在台下等着呢。' },
    ],
    perfectWinExtra: [
      { speaker: 'judge', text: '本席宣布：被告「寂静」无罪释放——因为它终于学会了欣赏音乐！全场返场，星咏大魔导师，登场！！' },
    ],
  },
];

export function getSong(id: string): SongDef {
  return SONGS.find((s) => s.id === id) || SONGS[0];
}

export interface SongRecord {
  bestScore: number;
  bestRank: string;
  maxCombo: number;
  bestAcc: number;
  fullCombo: boolean;
  allPerfect: boolean;
  clears: number;
}

export interface CSMetaSave {
  records: Record<string, SongRecord>; // key = `${songId}:${diff}`
  unlockedActs: number; // 1..3
  clearedActs: number[];
  bestQteHits: number;
  perfectQteWins: number;
  storyEndingSeen: string[];
  noteSpeed: number; // 1.0 ~ 3.0
  offsetMs: number; // -200 ~ 200
  lastBond: string;
  lastDiff: DiffId;
  lastSongId: string;
}

export const CS_SAVE_KEY = 'grimoire_cantus_save_v1';

export function defaultCSSave(): CSMetaSave {
  return {
    records: {},
    unlockedActs: 1,
    clearedActs: [],
    bestQteHits: 0,
    perfectQteWins: 0,
    storyEndingSeen: [],
    noteSpeed: 1.4,
    offsetMs: 0,
    lastBond: 'bond_master',
    lastDiff: 'normal',
    lastSongId: 'aurora_waltz',
  };
}

export function loadCSSave(): CSMetaSave {
  try {
    const raw = localStorage.getItem(CS_SAVE_KEY);
    if (!raw) return defaultCSSave();
    const p = JSON.parse(raw) as Partial<CSMetaSave>;
    return { ...defaultCSSave(), ...p, records: { ...(p.records || {}) }, clearedActs: Array.isArray(p.clearedActs) ? p.clearedActs : [], storyEndingSeen: Array.isArray(p.storyEndingSeen) ? p.storyEndingSeen : [] };
  } catch {
    return defaultCSSave();
  }
}

export function writeCSSave(s: CSMetaSave): void {
  try {
    localStorage.setItem(CS_SAVE_KEY, JSON.stringify(s));
  } catch {
    // ignore quota errors
  }
}
