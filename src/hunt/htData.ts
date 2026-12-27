// 第 9 轮《源初织者 · 神格狩猎》静态数据与类型定义
// 灵感：米哈游 UE5 共斗新作《源初之结 NODUSFALL》「织者狩猎巨兽、夺取神格」×《怪物猎人》部位破坏/失衡/猫饭/锻造/猫车 × 刀剑神域 × 双魔女

export type HTHeroId = 'kirito' | 'elaina' | 'frieren';
export type HTBossId = 'hydra' | 'titan' | 'dragon' | 'nodus';
export type HTFoodId = 'none' | 'meat' | 'soup' | 'lucky';

export type HTMoveKind = 'circle' | 'cone' | 'line' | 'ring' | 'multiCircle' | 'novaBeam';

export interface HTBossMove {
  id: string;
  name: string;
  sub: string;
  kind: HTMoveKind;
  weight: number;
  minDist?: number;           // 更倾向在此距离以上使用
  maxDist?: number;           // 更倾向在此距离以内使用
  cd: number;                 // 单招独立冷却秒数
  windup: number;             // 预警时长秒数
  recover: number;            // 后摇秒数
  damage: number;
  color: string;
  // 几何参数
  r?: number;                 // 圆半径 / 环外径
  rIn?: number;               // 环内径
  len?: number;               // 扇形长 / 直线长
  w?: number;                 // 直线宽
  halfAngle?: number;         // 扇形半角（度）
  count?: number;             // multiCircle 数量
  beams?: number;             // novaBeam 光束数
  dashDist?: number;          // 释放瞬间突进距离
  lingering?: number;         // 残留伤害地带秒数
  stage2Only?: boolean;       // 神怒二阶段专属
  disabledByPart?: string;    // 对应部位破坏后被禁用或削弱
  weakenPart?: string;        // 对应部位破坏后削弱参数（范围/伤害 -30%）
  parryInterrupt?: boolean;   // 可被精准弹反打断蓄力
}

export interface HTPartDef {
  id: string;
  name: string;
  partHp: number;
  ox: number;                 // 相对巨兽中心偏移（像素，基于面向右的局部坐标）
  oy: number;
  effectDesc: string;         // 破坏收益说明
}

export interface HTBossDef {
  id: HTBossId;
  name: string;
  title: string;
  myth: string;               // 神话原型考据
  img: string;                // 透明立绘
  mapImg: string;
  mapName: string;
  radius: number;
  hp: number;
  speed: number;
  color: string;
  accent: string;
  weakHero: HTHeroId;         // 推荐/克制猎人（该猎人对其伤害 +15%）
  dangerStars: number;        // 危险度 3..6
  introLine: string;
  defeatLine: string;
  lore: string;
  parts: HTPartDef[];
  moves: HTBossMove[];
  dropTable: { mat: string; qty: [number, number]; weight: number }[];
  godskillName: string;       // 神格凭依变身名
  godskillDesc: string;
}

export interface HTHeroDef {
  id: HTHeroId;
  name: string;
  role: string;
  weaponName: string;
  imgIdle: string;
  imgAtk: string;
  cutinArt: string;
  face: string;
  color: string;
  accent: string;
  maxHp: number;
  speed: number;
  range: number;
  idealDist: number;
  quote: string;
  ultQuote: string;
  skillName: string;
  skillCd: number;
  skillDesc: string;
  heavyName: string;
  heavyDesc: string;
  lightDesc: string;
  passiveDesc: string;
}

export const HT_HEROES: HTHeroDef[] = [
  {
    id: 'kirito',
    name: '桐人',
    role: '近战太刀 · 居合破部位',
    weaponName: '黑蚀逐星大剑',
    imgIdle: 'art/ht_kirito_idle.png',
    imgAtk: 'art/ht_kirito_atk.png',
    cutinArt: 'art/ht_cut_kirito.jpg',
    face: 'art/face_kirito.jpg',
    color: '#38bdf8',
    accent: '#0ea5e9',
    maxHp: 1180,
    speed: 345,
    range: 155,
    idealDist: 135,
    quote: '神格又怎样？我的剑，只为守护同伴而斩！',
    ultQuote: '星爆气流斩——把它连同神座一起劈开！',
    skillName: '星爆气流斩',
    skillCd: 7.5,
    skillDesc: '向巨兽突进并施展 9 段极速连斩，持续期间受伤减免 50%，破部位效率极高。',
    heavyName: '蓄力居合斩',
    heavyDesc: '按住 K 蓄力（松开或满蓄自动出刀）向前居合突斩，蓄满伤害翻倍、部位耐久伤害 ×1.8。巨兽失衡倒地时按 K 直接触发处决！',
    lightDesc: 'J 快速挥剑二连/三连斩，剑风凌厉，积攒连击段数越多第三刀伤害越高。',
    passiveDesc: '二刀流剑技使：轻攻击连段第 3 段伤害 +40%，精准弹反窗口额外 +4 帧。',
  },
  {
    id: 'elaina',
    name: '伊蕾娜',
    role: '风刃魔导 · 龙卷牵制',
    weaponName: '灰羽星风魔杖',
    imgIdle: 'art/ht_elaina_idle.png',
    imgAtk: 'art/ht_elaina_atk.png',
    cutinArt: 'art/ht_cut_elaina.jpg',
    face: 'art/face_elaina.jpg',
    color: '#34d399',
    accent: '#10b981',
    maxHp: 1000,
    speed: 360,
    range: 420,
    idealDist: 310,
    quote: '没错，就是那位可爱又强大的风之织者，伊蕾娜小姐哦～',
    ultQuote: '风啊，卷起星屑，替这片大地吹散伪神的傲慢吧！',
    skillName: '星屑风龙卷',
    skillCd: 9,
    skillDesc: '在巨兽身周卷起持续 4.5 秒的星屑龙卷风（多段伤害 + 牵引减速），并吹散巨兽周身部分飞行魔弹。',
    heavyName: '蓄力破风长枪',
    heavyDesc: '按住 K 凝聚风压，松开掷出超远穿透风之长枪（最远贯穿 800 像素），蓄力越久伤害与部位破坏力越强。',
    lightDesc: 'J 扇形连发 3 枚穿透风刃，覆盖巨兽庞大身躯，中距离立回主力。',
    passiveDesc: '风之加护：极限闪避成功时为全队回复 45 点生命，且 3 秒内移动速度 +25%。',
  },
  {
    id: 'frieren',
    name: '芙莉莲',
    role: '远程狙击 · 圣盾控场',
    weaponName: '千年新月法杖',
    imgIdle: 'art/ht_frieren_idle.png',
    imgAtk: 'art/ht_frieren_atk.png',
    cutinArt: 'art/ht_cut_frieren.jpg',
    face: 'art/face_frieren.jpg',
    color: '#5eead4',
    accent: '#2dd4bf',
    maxHp: 940,
    speed: 325,
    range: 820,
    idealDist: 540,
    quote: '收集了千年的魔法里，正好有一招专门对付自称「神」的家伙。',
    ultQuote: '魔力全开——Zoltraak 最大出力。',
    skillName: '蜂巢圣盾结界',
    skillCd: 11,
    skillDesc: '为三名队友同时展开高额护盾（持续 9 秒），并以魔力枷锁束缚巨兽 4.5 秒（移速与出招速度降低）。',
    heavyName: '蓄力破灭重炮',
    heavyDesc: '按住 K 蓄力魔力，松开轰出宽 60 像素、长达 920 像素的巨型贯穿光束炮，远距离一击入魂。',
    lightDesc: 'J 发射超高速「一般攻击魔法 Zoltraak」光弹，射程极远、弹速极快，轻松穿透巨兽鳞甲。',
    passiveDesc: '千年魔力深厚：对残血（HP<30%）的巨兽伤害 +20%，护盾持续期间自身每秒回复 8 点生命。',
  },
];

export const HT_HERO_MAP: Record<HTHeroId, HTHeroDef> = Object.fromEntries(HT_HEROES.map((h) => [h.id, h])) as Record<HTHeroId, HTHeroDef>;
export const HT_HERO_IDS: HTHeroId[] = ['kirito', 'elaina', 'frieren'];

export const HT_BOSSES: HTBossDef[] = [
  {
    id: 'hydra',
    name: '缚星海皇 · 三首苍渊',
    title: '星环碎原的海蛇神骸',
    myth: '北欧神话尘世巨蟒耶梦加得 × 希腊九头蛇许德拉意象',
    img: 'art/ht_boss_hydra.png',
    mapImg: 'art/ht_map_sanctum.jpg',
    mapName: '星环碎原 · 苔原古祭坛',
    radius: 158,
    hp: 52000,
    speed: 118,
    color: '#38bdf8',
    accent: '#0284c7',
    weakHero: 'elaina',
    dangerStars: 3,
    introLine: '吞下北境整片冰海的魔兽，三颗头颅分别喷吐寒潮与碎星。它的逆鳞之下，藏着第一枚海皇神格。',
    defeatLine: '苍渊低吟归于平静，三首海皇重新化作星环下的礁石。',
    lore: '诸神陨落后坠入冰海的「海皇神格」被三首巨蛇吞噬，终日用寒潮冻结海面。织者公会的第一道狩猎令由此而生。',
    parts: [
      { id: 'head', name: '中央霜冠龙首', partHp: 2600, ox: 115, oy: -40, effectDesc: '破坏后「沧澜冰息」扇形吐息宽度缩小 40%，掉落海皇冰角！' },
      { id: 'tail', name: '覆海玄尾', partHp: 2300, ox: -130, oy: 40, effectDesc: '破坏后「狂澜扫尾」半径缩小 30%，并立即掉落额外素材。' },
    ],
    moves: [
      { id: 'h_breath', name: '沧澜冰息', sub: '扇形寒潮吐息 · 向两侧翻滚躲避', kind: 'cone', weight: 30, maxDist: 520, cd: 4.2, windup: 1.35, recover: 1.4, damage: 178, color: '#38bdf8', len: 540, halfAngle: 34, lingering: 2.2, parryInterrupt: true, weakenPart: 'head' },
      { id: 'h_tail', name: '狂澜扫尾', sub: '周身横扫巨浪 · 注意近身红圈', kind: 'circle', weight: 22, maxDist: 360, cd: 5.0, windup: 1.15, recover: 1.3, damage: 165, color: '#0ea5e9', r: 320, parryInterrupt: false, weakenPart: 'tail' },
      { id: 'h_bolt', name: '深海碎星潮', sub: '追踪猎人的三连水雷落点', kind: 'multiCircle', weight: 26, minDist: 260, cd: 6.0, windup: 1.45, recover: 1.2, damage: 142, color: '#60a5fa', r: 112, count: 3 },
      { id: 'h_lunge', name: '断潮冲角', sub: '直线冲锋撕咬 · 横向闪开红带', kind: 'line', weight: 24, minDist: 260, cd: 6.5, windup: 1.1, recover: 1.6, damage: 185, color: '#7dd3fc', len: 680, w: 170, dashDist: 420, parryInterrupt: true },
      { id: 'h_tide', name: '海皇怒潮 · 三环灭世', sub: '【神怒】内外交替三环海啸，找安全缝隙！', kind: 'ring', weight: 40, cd: 11, windup: 1.7, recover: 1.8, damage: 235, color: '#2563eb', r: 720, rIn: 390, stage2Only: true, parryInterrupt: false },
    ],
    dropTable: [
      { mat: '源初星髓', qty: [2, 4], weight: 40 },
      { mat: '苍渊逆鳞', qty: [2, 3], weight: 35 },
      { mat: '海皇冰角', qty: [1, 2], weight: 25 },
    ],
    godskillName: '神格凭依 · 海皇苍渊',
    godskillDesc: '化身海皇意志：J 三首寒潮魔弹，K 冰海怒涛爆发，L 召唤巨蛇幻影翻腾冲击巨兽！',
  },
  {
    id: 'titan',
    name: '熔炉泰坦 · 赫菲斯托斯',
    title: '火山神墟的不灭锻造神',
    myth: '希腊神话锻造与火之神赫菲斯托斯 × 巨人提坦',
    img: 'art/ht_boss_titan.png',
    mapImg: 'art/ht_map_forge.jpg',
    mapName: '熔炉神墟 · 黑曜石锻台',
    radius: 146,
    hp: 62000,
    speed: 105,
    color: '#f97316',
    accent: '#ea580c',
    weakHero: 'frieren',
    dangerStars: 4,
    introLine: '火与锻造之神的残躯还在挥锤，每一锤落地都会引发岩浆喷发。砸烂它的重锤臂，别让它近身！',
    defeatLine: '炉火熄灭，锻造之神把最后的神铁留给了击败它的织者。',
    lore: '失去神主驱动的神之锻炉自行暴走，黑曜石巨神以山为砧、以雷火为锤，将误入神墟的猎人锻成铁水。',
    parts: [
      { id: 'horn', name: '熔炉火神角', partHp: 2900, ox: 60, oy: -125, effectDesc: '破坏后「熔火喷发」火柱数量减少、伤害降低，掉落熔炉神铁！' },
      { id: 'hammer', name: '焚星重锤臂', partHp: 3200, ox: 135, oy: 20, effectDesc: '破坏后「巨神震锤」红圈半径缩小 30% 且伤害 -25%，并立即击倒巨兽 3 秒！' },
    ],
    moves: [
      { id: 't_smash', name: '巨神震锤', sub: '高举熔岩锤重砸 · 大范围红圈', kind: 'circle', weight: 32, maxDist: 380, cd: 3.8, windup: 1.3, recover: 1.6, damage: 205, color: '#f97316', r: 310, lingering: 2.5, parryInterrupt: false, weakenPart: 'hammer' },
      { id: 't_charge', name: '烈火碾压冲锋', sub: '震地冲撞红带 · 瞄准后不可转向', kind: 'line', weight: 24, minDist: 280, cd: 6.2, windup: 1.15, recover: 1.5, damage: 196, color: '#fb923c', len: 720, w: 180, dashDist: 480, parryInterrupt: true },
      { id: 't_erupt', name: '熔火地脉喷发', sub: '脚下与四周连续喷发火柱', kind: 'multiCircle', weight: 26, minDist: 200, cd: 5.6, windup: 1.4, recover: 1.3, damage: 158, color: '#ef4444', r: 118, count: 5, lingering: 2.5, weakenPart: 'horn' },
      { id: 't_shock', name: '炉心环形冲击', sub: '外圈红环爆炸，贴近巨兽内侧更安全！', kind: 'ring', weight: 22, minDist: 150, cd: 7.5, windup: 1.5, recover: 1.4, damage: 192, color: '#f59e0b', r: 660, rIn: 280 },
      { id: 't_meteor', name: '泰坦熔炉 · 天外陨铁雨', sub: '【神怒】大量熔岩陨石连续砸落，保持移动！', kind: 'multiCircle', weight: 45, cd: 10.5, windup: 1.8, recover: 2.0, damage: 178, color: '#dc2626', r: 130, count: 8, lingering: 2.0, stage2Only: true },
    ],
    dropTable: [
      { mat: '源初星髓', qty: [3, 4], weight: 35 },
      { mat: '熔炉神铁', qty: [2, 3], weight: 38 },
      { mat: '泰坦炉心', qty: [1, 2], weight: 27 },
    ],
    godskillName: '神格凭依 · 熔炉泰坦',
    godskillDesc: '披挂熔岩神甲：J 烈焰重锤挥击，K 熔核巨锤爆砸，L 召唤泰坦巨神挥动焚星神锤！',
  },
  {
    id: 'dragon',
    name: '星穹雷龙 · 提亚马特之翼',
    title: '浮空神殿的雷霆古龙王',
    myth: '美索不达米亚原初母神提亚马特 × 巴比伦雷霆古龙',
    img: 'art/ht_boss_dragon.png',
    mapImg: 'art/ht_map_sky.jpg',
    mapName: '星穹天台 · 云海祭坛',
    radius: 168,
    hp: 70000,
    speed: 142,
    color: '#a855f7',
    accent: '#7c3aed',
    weakHero: 'kirito',
    dangerStars: 5,
    introLine: '展开双翼就能遮蔽星空的雷之古龙。优先集中攻击它的【雷霆双翼】——破翼之后，它就无法再飞到高空降下雷暴！',
    defeatLine: '雷光散尽，古龙王收拢双翼落回白玉广场，神格如星辰归位。',
    lore: '盘旋在云海神殿最高处的雷霆神格化身，双翼扇动便是雷暴，龙吟所至群星共鸣。唯有斩断其天翼，方能触及神格。',
    parts: [
      { id: 'wing', name: '紫电天穹双翼', partHp: 3100, ox: -20, oy: -145, effectDesc: '【战略部位】破坏后永久禁用「龙翼高空轰炸」与「雷暴领域」！掉落雷龙天翼。' },
      { id: 'horn', name: '雷鸣黄金角', partHp: 2900, ox: 135, oy: -30, effectDesc: '破坏后「贯雷龙枪」伤害与宽度降低 25%。' },
    ],
    moves: [
      { id: 'd_breath', name: '紫霄雷息', sub: '扇形雷霆吐息 · 高速带电扫射', kind: 'cone', weight: 28, maxDist: 600, cd: 4.0, windup: 1.2, recover: 1.3, damage: 186, color: '#a855f7', len: 620, halfAngle: 30, parryInterrupt: true },
      { id: 'd_lance', name: '贯雷龙枪', sub: '直线超远雷击长枪，横向离开红带！', kind: 'line', weight: 24, minDist: 320, cd: 5.5, windup: 1.2, recover: 1.3, damage: 195, color: '#c084fc', len: 920, w: 130, parryInterrupt: true, weakenPart: 'horn' },
      { id: 'd_bomb', name: '龙翼高空轰炸', sub: '【可破翼禁用】腾空而起召唤雷暴落圈！', kind: 'multiCircle', weight: 28, minDist: 240, cd: 6.5, windup: 1.5, recover: 1.4, damage: 172, color: '#8b5cf6', r: 124, count: 6, disabledByPart: 'wing' },
      { id: 'd_sweep', name: '雷翼回旋斩', sub: '巨兽周身大范围雷翼回旋', kind: 'circle', weight: 22, maxDist: 400, cd: 5.2, windup: 1.05, recover: 1.2, damage: 178, color: '#d8b4fe', r: 340, parryInterrupt: true },
      { id: 'd_storm', name: '雷龙王域 · 万雷天引', sub: '【神怒·可破翼禁用】全屏追踪雷暴领域！', kind: 'multiCircle', weight: 45, cd: 10, windup: 1.65, recover: 1.7, damage: 188, color: '#7c3aed', r: 122, count: 10, stage2Only: true, disabledByPart: 'wing' },
      { id: 'd_halo', name: '星环雷暴新星', sub: '【神怒】超大环形雷暴扩散', kind: 'ring', weight: 35, cd: 11, windup: 1.7, recover: 1.8, damage: 245, color: '#9333ea', r: 780, rIn: 430, stage2Only: true },
    ],
    dropTable: [
      { mat: '源初星髓', qty: [3, 5], weight: 30 },
      { mat: '星穹雷玉', qty: [2, 4], weight: 38 },
      { mat: '雷龙天翼', qty: [1, 2], weight: 32 },
    ],
    godskillName: '神格凭依 · 星穹雷龙',
    godskillDesc: '雷龙星翼附体：J 雷霆龙息弹，K 紫霄贯天雷柱，L 召唤雷龙幻影俯冲万雷天降！',
  },
  {
    id: 'nodus',
    name: '源初神骸 · 诺德巨像',
    title: '执掌神权的最初织机',
    myth: '《源初之结 NODUSFALL》「Nodus 源初之结」意象原创神格化身 × 六翼炽天使几何神性',
    img: 'art/ht_boss_nodus.png',
    mapImg: 'art/ht_map_void.jpg',
    mapName: '源初神座 · 星环神殿',
    radius: 176,
    hp: 88000,
    speed: 128,
    color: '#fbbf24',
    accent: '#d97706',
    weakHero: 'kirito',
    dangerStars: 6,
    introLine: '所有巨兽体内神格的原主——源初之结的看守者「诺德」。它要收回这世上所有的魔法。集齐我们的羁绊，去斩断它的星环！',
    defeatLine: '神环崩解化作漫天星尘。从此，魔法不再属于高高在上的神，而属于每一个自由旅行的灵魂。',
    lore: '旧神时代编织世界法则的「神格织机」成精所化的神骸。它判定凡人滥用魔法为错误，试图回收全世界魔力的源头。',
    parts: [
      { id: 'wings', name: '六翼星环光翼', partHp: 3800, ox: 0, oy: -160, effectDesc: '【战略部位】破坏后「神罚光枪齐射」光束数由 5 束永久减为 2 束！' },
      { id: 'core', name: '源初赤金神瞳', partHp: 4000, ox: 120, oy: 0, effectDesc: '【核心部位】破坏后巨像永久陷入「神格崩解」——受到全队所有伤害提升 18%！' },
    ],
    moves: [
      { id: 'n_spear', name: '星光审判之枪', sub: '超远直线神枪贯穿 · 不要贪刀！', kind: 'line', weight: 26, minDist: 280, cd: 4.8, windup: 1.15, recover: 1.3, damage: 210, color: '#fbbf24', len: 980, w: 125, parryInterrupt: true },
      { id: 'n_beams', name: '神罚光枪齐射', sub: '【可破翼削弱】多方向扇形圣光激光', kind: 'novaBeam', weight: 28, minDist: 200, cd: 7.0, windup: 1.45, recover: 1.5, damage: 168, color: '#fde047', beams: 5, len: 900, w: 92, weakenPart: 'wings' },
      { id: 'n_nova', name: '神骸圣裁新星', sub: '近身大范围星环爆发', kind: 'circle', weight: 24, maxDist: 400, cd: 5.2, windup: 1.2, recover: 1.4, damage: 205, color: '#f59e0b', r: 350, parryInterrupt: false },
      { id: 'n_orbs', name: '源初星屑陨落', sub: '多枚星核追踪坠落', kind: 'multiCircle', weight: 24, minDist: 240, cd: 5.8, windup: 1.4, recover: 1.2, damage: 165, color: '#fcd34d', r: 118, count: 5 },
      { id: 'n_judge', name: '诺德奥义 · 万象归零十字裁', sub: '【神怒】旋转十字神光与星环审判！', kind: 'novaBeam', weight: 42, cd: 10.5, windup: 1.85, recover: 1.9, damage: 235, color: '#f59e0b', beams: 4, len: 1050, w: 150, stage2Only: true },
      { id: 'n_collapse', name: '神座坍缩', sub: '【神怒】外环神圣冲击，近身或远遁寻找生路', kind: 'ring', weight: 36, cd: 11, windup: 1.75, recover: 1.8, damage: 258, color: '#eab308', r: 800, rIn: 440, stage2Only: true },
    ],
    dropTable: [
      { mat: '源初星髓', qty: [4, 6], weight: 25 },
      { mat: '源初神格', qty: [2, 3], weight: 40 },
      { mat: '诺德神瞳', qty: [1, 2], weight: 35 },
    ],
    godskillName: '神格凭依 · 源初神骸',
    godskillDesc: '六翼神光加身：J 星环光枪，K 万象神罚爆，L 召唤诺德巨像释放圣裁新星！',
  },
];

export const HT_BOSS_MAP: Record<HTBossId, HTBossDef> = Object.fromEntries(HT_BOSSES.map((b) => [b.id, b])) as Record<HTBossId, HTBossDef>;
export const HT_BOSS_IDS: HTBossId[] = ['hydra', 'titan', 'dragon', 'nodus'];

export interface HTFoodDef {
  id: HTFoodId;
  name: string;
  icon: string;
  desc: string;
  color: string;
  atkMul: number;
  hpMul: number;
  cdMul: number;
  regenPerSec: number;
  dropMul: number;
  cost: number; // 金币价格（首次免费试吃）
}

export const HT_FOODS: HTFoodDef[] = [
  { id: 'meat', name: '猎人誓约 · 烤龙肋排', icon: '🍖', desc: '攻击力 +16%，体力上限 +12%。大口吃肉，挥剑才有力气！', color: '#fb923c', atkMul: 1.16, hpMul: 1.12, cdMul: 1, regenPerSec: 1.5, dropMul: 1, cost: 80 },
  { id: 'soup', name: '星露魔力浓汤', icon: '🍲', desc: '技能冷却 -18%，每秒额外回复 5 点体力。适合魔力炮台与风筝流。', color: '#34d399', atkMul: 1.04, hpMul: 1.06, cdMul: 0.82, regenPerSec: 5, dropMul: 1, cost: 80 },
  { id: 'lucky', name: '猫婆婆幸运黄金饭', icon: '🐱', desc: '讨伐素材掉落数量 +60%，结算金币 +35%，体力上限 +8%。刷材料首选！', color: '#fbbf24', atkMul: 1.05, hpMul: 1.08, cdMul: 1, regenPerSec: 2, dropMul: 1.6, cost: 120 },
  { id: 'none', name: '不吃猫饭直接出发', icon: '⚔️', desc: '朴素出征，不消耗金币，也不获得料理加成。', color: '#94a3b8', atkMul: 1, hpMul: 1, cdMul: 1, regenPerSec: 0, dropMul: 1, cost: 0 },
];

export interface HTMaterialDef {
  id: string;
  name: string;
  color: string;
  desc: string;
}

export const HT_MATERIALS: HTMaterialDef[] = [
  { id: '源初星髓', name: '源初星髓', color: '#93c5fd', desc: '所有神格巨兽体内都流淌的星辰本源，锻造升级的通用基底。' },
  { id: '苍渊逆鳞', name: '苍渊逆鳞', color: '#38bdf8', desc: '三首海皇颈下最坚硬的逆鳞，泛着冰海幽光。' },
  { id: '海皇冰角', name: '海皇冰角', color: '#bae6fd', desc: '破坏「中央霜冠龙首」概率掉落或追加报酬，蕴含寒潮神力。' },
  { id: '熔炉神铁', name: '熔炉神铁', color: '#fb923c', desc: '泰坦神躯上的黑曜石神铁，历经千年炉火不化。' },
  { id: '泰坦炉心', name: '泰坦炉心', color: '#ef4444', desc: '锻造巨神胸腔内的不灭熔核，武器强化的上佳触媒。' },
  { id: '星穹雷玉', name: '星穹雷玉', color: '#c084fc', desc: '凝聚雷龙闪电精华的紫色晶玉，触之噼啪作响。' },
  { id: '雷龙天翼', name: '雷龙天翼', color: '#e9d5ff', desc: '破坏「紫电天穹双翼」掉落的珍稀翼膜结晶。' },
  { id: '源初神格', name: '源初神格', color: '#fde047', desc: '诺德巨像身上的源初神权碎片，足以令凡铁升华为神器。' },
  { id: '诺德神瞳', name: '诺德神瞳', color: '#f87171', desc: '源初赤金神瞳崩解后的核心残片，传说中的神工素材。' },
];

export interface HTUpgradeCost {
  gold: number;
  mats: Record<string, number>;
}

export function weaponUpgradeCost(lv: number): HTUpgradeCost {
  // 从 lv 升到 lv+1
  const gold = 180 + lv * 150;
  const mats: Record<string, number> = { 源初星髓: 2 + lv };
  if (lv >= 2) mats['苍渊逆鳞'] = lv;
  if (lv >= 3) mats['熔炉神铁'] = lv - 1;
  if (lv >= 4) mats['星穹雷玉'] = lv - 2;
  if (lv >= 5) mats['源初神格'] = 1 + Math.floor((lv - 5) / 2);
  return { gold, mats };
}

export const WEAPON_MAX_LV = 10;

export interface HTSave {
  weaponLv: Record<HTHeroId, number>;
  mats: Record<string, number>;
  gold: number;
  cleared: Record<HTBossId, number>;
  bestTime: Record<HTBossId, number | null>;
  elderCleared: Record<HTBossId, number>;
  hunts: number;
  unisonCount: number;
  breakCount: number;
  endingSeen: boolean;
  introSeen: boolean;
}

export const SAVE_KEY = 'grimoire_hunt_save_v1';

export function defaultHuntSave(): HTSave {
  return {
    weaponLv: { kirito: 1, elaina: 1, frieren: 1 },
    mats: { 源初星髓: 3, 苍渊逆鳞: 1 },
    gold: 700,
    cleared: { hydra: 0, titan: 0, dragon: 0, nodus: 0 },
    bestTime: { hydra: null, titan: null, dragon: null, nodus: null },
    elderCleared: { hydra: 0, titan: 0, dragon: 0, nodus: 0 },
    hunts: 0,
    unisonCount: 0,
    breakCount: 0,
    endingSeen: false,
    introSeen: false,
  };
}

export function loadHuntSave(): HTSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultHuntSave();
    const p = JSON.parse(raw) as Partial<HTSave>;
    const base = defaultHuntSave();
    return {
      ...base,
      ...p,
      weaponLv: { ...base.weaponLv, ...(p.weaponLv || {}) },
      mats: { ...base.mats, ...(p.mats || {}) },
      cleared: { ...base.cleared, ...(p.cleared || {}) },
      bestTime: { ...base.bestTime, ...(p.bestTime || {}) },
      elderCleared: { ...base.elderCleared, ...(p.elderCleared || {}) },
    };
  } catch {
    return defaultHuntSave();
  }
}

export function saveHuntData(s: HTSave): void {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function totalWinsOfThree(s: HTSave): number {
  return (s.cleared.hydra || 0) + (s.cleared.titan || 0) + (s.cleared.dragon || 0);
}

export function isBossUnlocked(id: HTBossId, save: HTSave): boolean {
  if (id !== 'nodus') return true;
  return totalWinsOfThree(save) >= 2;
}

export interface HTStoryLine {
  speaker: string; // elaina / frieren / kirito / maple / narrator / boss id
  customName?: string;
  text: string;
}

export const HUNT_INTRO_SCRIPT: HTStoryLine[] = [
  { speaker: 'elaina', text: '（仰望天空裂开的巨大金色齿轮星环）……哎呀，夜空里好像混进了不得了的东西呢。那是什么？星盘坏掉了吗？' },
  { speaker: 'frieren', text: '不是星盘，是「结界」。有人在天上织了一张巨大的网，想把全世界的魔力都收走。芙莉莲的魔力量，今天掉了一点点。' },
  { speaker: 'kirito', text: '我从桐谷……不对，从黑衣剑士公会那边赶来了！听公会看板娘梅普露说，这叫「源初之结」，天上出现了好多自称旧神巨兽的家伙，杀了它们、夺取神格，就能恢复大地的秩序！' },
  { speaker: 'maple', text: '（啃着饼干探头）没错哟～因为神把大家的防御力和攻击力都抢走了，所以只要打倒神、把神格抢回来就好啦！打不过也没关系，全点防御力哦！' },
  { speaker: 'elaina', text: '原来如此——猎人公会授予我们的称号是「织者」，意思是剪断伪神丝线、重新编织命运的人吗？听起来很像本魔女的作风呢。' },
  { speaker: 'frieren', text: '出发前的老规矩，先吃猫饭。饿着肚子可挥不动剑，也举不起法杖。' },
];

export const BOSS_INTRO_SCRIPTS: Record<HTBossId, HTStoryLine[]> = {
  hydra: [
    { speaker: 'maple', customName: '梅普露（公会接待员）', text: '第一头讨伐目标是「缚星海皇 · 三首苍渊」！它的冰息扇形好大，看到地上变红赶紧往两边跑！' },
    { speaker: 'elaina', text: '三个脑袋一起吐口水，可真不讲礼貌呢。不过海蛇的逆鳞，正好拿来做魔杖的新杖穗。' },
    { speaker: 'frieren', text: '它低头蓄力扇形预警的时候，就是输出侧腹的好时机。交给我远程支援。' },
  ],
  titan: [
    { speaker: 'maple', customName: '梅普露（公会接待员）', text: '这次是火山里的「熔炉泰坦」！它拿大锤砸地以后地上会留岩浆，别踩进去！还有，它举起锤子半天不砸的时候，是弹反的好机会哦！' },
    { speaker: 'kirito', text: '蓄力居合斩打它的「焚星重锤臂」！只要废掉那条锤臂，它那招大范围震地就拿我们没办法了。' },
    { speaker: 'elaina', text: '小心它二阶段天上掉陨石雨哦。站在我的风之加护里，姐姐带你们飞～' },
  ],
  dragon: [
    { speaker: 'frieren', text: '「星穹雷龙」……古老的雷之魔法，挺怀念的。它的弱点是它的双翼。' },
    { speaker: 'kirito', text: '明白！集中火力破坏【紫电天穹双翼】！只要翅膀破了，它那些花里胡哨的全屏落雷就全放不出来了！' },
    { speaker: 'maple', customName: '梅普露（公会接待员）', text: '还有还有！把巨兽打倒在地（失衡槽满）的时候，凑近按重攻击「K」可以触发超帅的处决哦！' },
  ],
  nodus: [
    { speaker: 'frieren', text: '感觉到了……天上那张网的中心，所有的神格丝线都汇聚在它身上。诺德——最初的神格织机。' },
    { speaker: 'kirito', text: '把魔法全部收归神有？开什么玩笑。每个人的魔法、每个人的心意，可不是你一件道具说了算的！' },
    { speaker: 'elaina', text: '破掉它的「星环光翼」能减少光枪齐射，打碎它的「赤金神瞳」能让我们全员伤害暴增。吃饱猫饭——这一战，把自由赢回来！' },
  ],
};

export const BOSS_CLEAR_SCRIPTS: Record<HTBossId, HTStoryLine[]> = {
  hydra: [
    { speaker: 'elaina', text: '呼……海皇大人终于睡着了。你看，第一枚「海皇神格」正在发光呢。' },
    { speaker: 'kirito', text: '神格里的力量好温暖……原来神格不是冷冰冰的统治工具，而是像星星一样的力量结晶啊。' },
    { speaker: 'frieren', text: '趁现在去铁匠铺把武器强化一下吧。下一座熔炉里的家伙，可比这条蛇硬得多。' },
  ],
  titan: [
    { speaker: 'kirito', text: '打赢了！那把熔岩巨锤砸下来的时候，我的手心全是汗——不过居合斩切开重锤臂的感觉，实在太棒了！' },
    { speaker: 'maple', customName: '梅普露（公会接待员）', text: '太厉害啦！公会铁匠爷爷已经把最好的炉火烧起来了，快拿素材去升级武器吧！' },
  ],
  dragon: [
    { speaker: 'frieren', text: '雷龙收起了翅膀……看来连龙也明白，继续打下去没有意义。' },
    { speaker: 'elaina', text: '三枚神格共鸣的时候，你有没有听见？天上那座「源初神座」的大门，已经打开一条缝了。' },
    { speaker: 'kirito', text: '最后一战了。只要讨伐两只巨兽就能解锁「源初神骸 · 诺德巨像」——我们去终结这场神权闹剧！' },
  ],
  nodus: [
    { speaker: 'narrator', text: '巨大的金色齿轮在苍穹中寸寸崩裂，化作亿万点温暖的星尘洒落人间。魔女帽檐上的银发与精灵的白发在星光里一同飞扬。' },
    { speaker: 'frieren', text: '魔力回来了。风的声音，比一千年前更自由。' },
    { speaker: 'elaina', text: '哎呀，没有神在上面指手画脚的世界，才更适合旅行嘛。下一站去哪里好呢，芙莉莲小姐？' },
    { speaker: 'kirito', text: '不管怎样，先回营地再吃一顿猫婆婆的黄金饭吧！为了庆祝「神格织者」诞生！' },
  ],
};

export const MAP_POS = { w: 1600, h: 1000, cx: 800, cy: 520, rx: 700, ry: 405 };
