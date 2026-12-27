// 《星夜魔导格斗祭 · Magus Clash》— 角色、帧数据招式、舞台与街机剧情脚本（纯数据）

export type FighterId = 'elaina' | 'frieren' | 'aoko' | 'alice';

export interface FtProjectileSpec {
  kind: 'orb' | 'beam' | 'wolf' | 'trap' | 'rain' | 'storm';
  speed: number;          // 水平速度 px/s（相对面朝方向）
  vy?: number;            // 垂直初速 px/s（向上为正，rain 自带下落）
  gravity?: number;       // 垂直重力 px/s²
  r: number;              // 半径（用于圆形碰撞与绘制）
  w?: number;             // 宽（beam/trap 等长条判定宽）
  h?: number;             // 高（beam/wolf/trap 判定高）
  spawnY: number;         // 生成高度（离地高度 px，rain 在目标头顶）
  lifeFrames: number;
  pierce: number;         // 可命中次数（穿透）
  count?: number;         // 连发枚数
  intervalFrames?: number;// 连发间隔帧
  delayFrames?: number;   // 生成前延迟（召唤/星雨落点）
  offsetX?: number;       // 生成水平偏移（相对释放者，rain 可指定相对对手）
  trackTarget?: boolean;  // rain 生成时锁定对手 x 附近
  color: string;
  damage: number;         // 每段基础伤害
  hitstun: number;
  blockstun: number;
  pushback: number;
  launchVy?: number;
  knockbackVx?: number;
  knockdown?: boolean;
  heightType?: 'mid' | 'low';
  canClash?: boolean;     // 可否与敌方飞行道具抵消
}

export interface FtSkillDef {
  id: string;
  name: string;
  slot: 'lp' | 'hp' | 'c_lp' | 'c_hp' | 'air' | 'sp1' | 'sp2' | 'sp3' | 'ex' | 'throw' | 'super';
  label: string;          // 出招表按键提示
  pose: 'idle' | 'atk' | 'cast' | 'block';
  startup: number;        // 发生帧
  active: number;         // 攻击判定帧
  recovery: number;       // 收招帧
  damage: number;
  chip?: number;          // 防御削减伤害绝对值（默认 Math.round(damage*0.1)，不破 1）
  hitstun: number;
  blockstun: number;
  pushback: number;
  range: number;          // 近战攻击前方距离 px（投射技忽略）
  boxH?: number;          // 近战攻击判定盒高（默认 95）
  boxYOffset?: number;    // 判定盒底端离地高度（默认 65；下段设 6）
  heightType?: 'mid' | 'low' | 'throw';
  knockbackVx?: number;   // 命中横向击退速度 px/s
  launchVy?: number;      // 命中浮空初速度 px/s
  knockdown?: boolean;
  moveForward?: number;   // 出招期间向前移动速度 px/s
  moveRange?: [number, number]; // 突进帧区间
  jumpSelfVy?: number;    // 出招自身起跳速度 px/s（升龙）
  invulnFrames?: number;  // 无敌帧数
  meterGain?: number;     // 命中/挥空获得能量（默认近战 8，超杀 0）
  cost?: number;          // 能量消耗（超杀 50，EX 20）
  counterStance?: number; // 反击架势持续帧（期间受击自动格挡并触发反击）
  counterSpawn?: FtProjectileSpec; // 反击成功后发射的飞行道具
  projectile?: FtProjectileSpec;
  airOk?: boolean;
  canCancelIntoSpecial?: boolean; // 命中/防御时能否取消必杀/超杀
  color: string;
  sfx: 'light' | 'heavy' | 'magic' | 'slash' | 'super' | 'throw';
  cutinArt?: string;
  superQuote?: string;
  desc: string;
}

export interface FtCharDef {
  id: FighterId;
  name: string;
  title: string;
  work: string;
  color: string;
  accent: string;
  cutinArt: string;
  archetype: string;
  lore: string;
  strengths: string[];
  speed: number;          // 走速 px/s
  dashSpeed: number;      // 冲刺速度 px/s
  jumpVy: number;         // 跳跃初速 px/s
  gravity: number;        // 重力 px/s²
  hp: number;             // 最大生命
  scale: number;          // 立绘缩放倍率（不同立绘裁切尺寸微调）
  skills: Record<string, FtSkillDef>; // key 与 slot 对应（lp/hp/c_lp/c_hp/air/sp1/sp2/sp3/ex/throw/super）
}

export interface FtStageDef {
  id: string;
  name: string;
  sub: string;
  bg: string;
  accent: string;
  floorColor: string;
  floorLine: string;
}

export const FT_STAGES: FtStageDef[] = [
  { id: 'mansion', name: '山坡洋馆 · 月见庭院', sub: '三咲町郊外 · 剧场版《魔法使之夜》意象', bg: 'art/ftg_stage_mansion.jpg', accent: '#818cf8', floorColor: '#1c1f36', floorLine: 'rgba(165,180,252,0.28)' },
  { id: 'clocktower', name: '星辉圣所 · 钟楼广场', sub: '伊蕾娜与芙莉莲的魔法都市', bg: 'art/ftg_stage_clocktower.jpg', accent: '#38bdf8', floorColor: '#13293d', floorLine: 'rgba(56,189,248,0.28)' },
  { id: 'snowruins', name: '极光雪原 · 千年遗迹', sub: '芙莉莲的故乡记忆 · 北方古魔法遗迹', bg: 'art/ftg_stage_snowforest.jpg', accent: '#67e8f9', floorColor: '#172b3a', floorLine: 'rgba(103,232,249,0.3)' },
  { id: 'schoolnight', name: '黑美女子学院 · 午夜秘密对战室', sub: '《感谢对战》彩蛋舞台 · 严禁游戏校规？先打完这局！', bg: 'art/ftg_stage_school.jpg', accent: '#f472b6', floorColor: '#2b1d2a', floorLine: 'rgba(244,114,182,0.25)' },
];

const poseArt = (id: FighterId, p: string) => `art/ftg_${id}_${p}.png`;

export const FT_POSE_ART = poseArt;

function mkCharBase(id: FighterId) {
  return {
    idleArt: poseArt(id, 'idle'),
    atkArt: poseArt(id, 'atk'),
    castArt: poseArt(id, 'cast'),
    blockArt: poseArt(id, 'block'),
  };
}
export const FT_SPRITES: Record<FighterId, ReturnType<typeof mkCharBase>> = {
  elaina: mkCharBase('elaina'),
  frieren: mkCharBase('frieren'),
  aoko: mkCharBase('aoko'),
  alice: mkCharBase('alice'),
};

export const FT_CHARS: FtCharDef[] = [
  {
    id: 'elaina',
    name: '伊蕾娜',
    title: '苍星旅人 · 风之灰魔女',
    work: '《魔女之旅》',
    color: '#38bdf8',
    accent: '#f0b929',
    cutinArt: 'art/ftg_cut_elaina.jpg',
    archetype: '万能牵制 · 风刃弹幕 × 扫帚突进',
    lore: '星辉异象让三咲町与幻想乡之外的星门产生共鸣，正在旅行的灰之魔女伊蕾娜被卷进了这场「只能用拳头与魔杖对话」的星夜武斗祭。',
    strengths: ['攻击距离适中、判发生快', '风刃魔弹牵制 + 扫帚突进灵活起手', '旋风升龙对空稳定，超杀风暴多段席卷'],
    speed: 285, dashSpeed: 680, jumpVy: 820, gravity: 2250, hp: 1000, scale: 1.0,
    skills: {
      lp: { id: 'lp', name: '星杖轻刺', slot: 'lp', label: 'J（轻击）', pose: 'atk', startup: 5, active: 4, recovery: 10, damage: 56, hitstun: 15, blockstun: 10, pushback: 16, range: 120, boxH: 80, boxYOffset: 75, heightType: 'mid', meterGain: 7, canCancelIntoSpecial: true, color: '#7dd3fc', sfx: 'light', desc: '出手最快的魔杖突刺，可连点或接重击/必杀形成目押连段。' },
      hp: { id: 'hp', name: '疾风回旋杖', slot: 'hp', label: 'K（重击）', pose: 'atk', startup: 9, active: 6, recovery: 17, damage: 98, chip: 8, hitstun: 22, blockstun: 14, pushback: 34, range: 158, boxH: 105, boxYOffset: 62, heightType: 'mid', knockbackVx: 320, meterGain: 10, canCancelIntoSpecial: true, color: '#38bdf8', sfx: 'slash', desc: '挥杖横扫一圈带出风压，命中后可直接取消必杀技或超杀。' },
      c_lp: { id: 'c_lp', name: '低身轻点', slot: 'c_lp', label: '↓ + J', pose: 'atk', startup: 6, active: 4, recovery: 11, damage: 44, hitstun: 14, blockstun: 9, pushback: 12, range: 100, boxH: 58, boxYOffset: 6, heightType: 'low', meterGain: 6, canCancelIntoSpecial: true, color: '#7dd3fc', sfx: 'light', desc: '下段攻击：对手若站防会被下段命中，需蹲防。' },
      c_hp: { id: 'c_hp', name: '风压扫堂', slot: 'c_hp', label: '↓ + K（下段扫腿）', pose: 'atk', startup: 11, active: 6, recovery: 21, damage: 86, hitstun: 28, blockstun: 15, pushback: 40, range: 140, boxH: 52, boxYOffset: 4, heightType: 'low', knockdown: true, meterGain: 10, color: '#34d399', sfx: 'slash', desc: '下段击倒技：必须蹲防（↓+I 或按住↓+后），扫中直接放倒对手。' },
      air: { id: 'air', name: '流星俯冲杖', slot: 'air', label: '空中 J / K', pose: 'atk', startup: 7, active: 10, recovery: 12, damage: 82, hitstun: 20, blockstun: 14, pushback: 24, range: 118, boxH: 115, boxYOffset: 10, heightType: 'mid', airOk: true, meterGain: 9, color: '#60a5fa', sfx: 'slash', desc: '跳跃中向下斜劈的空中攻击，可越过下段防守压制。' },
      sp1: {
        id: 'sp1', name: '风刃魔弹', slot: 'sp1', label: 'L 或 ↓↘→+J/K（波升核心）', pose: 'cast', startup: 10, active: 4, recovery: 18, damage: 0, range: 0, hitstun: 20, blockstun: 13, pushback: 26, heightType: 'mid', meterGain: 8, color: '#34d399', sfx: 'magic', desc: '发射一枚高速苍绿风刃魔弹，远程牵制主力，可与对手飞行道具对波抵消。',
        projectile: { kind: 'orb', speed: 760, r: 17, spawnY: 118, lifeFrames: 150, pierce: 1, color: '#34d399', damage: 72, hitstun: 20, blockstun: 13, pushback: 26, canClash: true },
      },
      sp2: {
        id: 'sp2', name: '流星扫帚突', slot: 'sp2', label: '→ + L（前+必杀突进）', pose: 'atk', startup: 10, active: 10, recovery: 19, damage: 116, chip: 12, hitstun: 26, blockstun: 16, pushback: 46, range: 148, boxH: 110, boxYOffset: 58, heightType: 'mid', knockbackVx: 460, knockdown: true, moveForward: 680, moveRange: [6, 20], meterGain: 12, color: '#38bdf8', sfx: 'heavy', desc: '骑乘风压向前高速突进挥杖，距离远可穿越小飞行道具间隙，命中击倒。',
        projectile: undefined,
      },
      sp3: {
        id: 'sp3', name: '旋风升龙杖', slot: 'sp3', label: '← + L 或 ↓↙←+L（升龙对空）', pose: 'atk', startup: 6, active: 12, recovery: 26, damage: 118, chip: 10, hitstun: 34, blockstun: 14, pushback: 36, range: 118, boxH: 170, boxYOffset: 40, heightType: 'mid', launchVy: 460, knockbackVx: 140, knockdown: true, jumpSelfVy: 540, invulnFrames: 10, meterGain: 14, color: '#67e8f9', sfx: 'slash', desc: '带无敌帧的对空旋风升龙：跳起来进攻的对手会被你打下来！',
        // 浮空用特殊字段：下方统一在引擎对 launchVy 处理（正值向上抛飞）
      },
      ex: {
        id: 'ex', name: 'EX · 星屑三连风刃', slot: 'ex', label: '↓↘→ + L（耗 20 能量）', pose: 'cast', startup: 9, active: 4, recovery: 20, damage: 0, range: 0, hitstun: 22, blockstun: 14, pushback: 24, meterGain: 0, cost: 20, color: '#22d3ee', sfx: 'magic', desc: '连续发射三枚星屑风刃（10 帧间隔），远程压制力极强。',
        projectile: { kind: 'orb', speed: 780, r: 19, spawnY: 124, lifeFrames: 140, pierce: 1, count: 3, intervalFrames: 10, color: '#22d3ee', damage: 52, hitstun: 22, blockstun: 12, pushback: 24, canClash: true },
      },
      throw: { id: 'throw', name: '旅人擒拿投', slot: 'throw', label: 'U（近身破防投技）', pose: 'atk', startup: 5, active: 4, recovery: 20, damage: 135, hitstun: 40, blockstun: 0, pushback: 140, range: 84, heightType: 'throw', knockdown: true, meterGain: 12, color: '#fde047', sfx: 'throw', desc: '近距离抓住对手掷飞，无视一切防御！被投方 10 帧内按 U 可拆投。' },
      super: {
        id: 'super', name: '月夜星辉 · 苍穹星屑风暴', slot: 'super', label: 'Space（超杀 Cut-in）', pose: 'cast', startup: 14, active: 10, recovery: 28, damage: 0, range: 0, hitstun: 28, blockstun: 18, pushback: 60, meterGain: 0, cost: 50, color: '#38bdf8', sfx: 'super', cutinArt: 'art/ftg_cut_elaina.jpg', superQuote: '「没错，那位掀起星屑风暴的美丽魔女——就是我！」',
        projectile: { kind: 'storm', speed: 320, r: 62, w: 135, h: 330, spawnY: 165, lifeFrames: 85, pierce: 5, color: '#38bdf8', damage: 58, hitstun: 26, blockstun: 16, pushback: 18, knockdown: true, canClash: false },
        desc: '超杀：召唤横贯战场的高大星辉风暴（最多 5 段连续席卷判定）！满 100 能量自动升级为 MAX 超杀伤害提升 35%。',
      },
    },
  },
  {
    id: 'frieren',
    name: '芙莉莲',
    title: '葬送的魔法使 · 千年魔弹',
    work: '《葬送的芙莉莲》',
    color: '#5eead4',
    accent: '#f8fafc',
    cutinArt: 'art/ftg_cut_frieren.jpg',
    archetype: '长手炮台 · 高速贯穿魔弹 × 防御反击',
    lore: '芙莉莲本想研究星门里的「古代传说甜点魔法」，却发现自己对 Zoltraak 的千年造诣在格斗台上同样好使。她打了个哈欠：「稍微认真一点点吧。」',
    strengths: ['Zoltraak 光弹速度冠绝全场且穿透力极强', '蜂巢屏障反击可反制对手突进与压起身', '超杀巨型魔弹炮全屏贯穿'],
    speed: 245, dashSpeed: 600, jumpVy: 760, gravity: 2200, hp: 960, scale: 1.0,
    skills: {
      lp: { id: 'lp', name: '圣杖前点', slot: 'lp', label: 'J（轻击）', pose: 'atk', startup: 5, active: 4, recovery: 11, damage: 50, hitstun: 15, blockstun: 10, pushback: 16, range: 126, boxH: 78, boxYOffset: 78, heightType: 'mid', meterGain: 7, canCancelIntoSpecial: true, color: '#a7f3d0', sfx: 'light', desc: '长法杖前刺，普通技里距离最长的一档。' },
      hp: { id: 'hp', name: '古木重杖击', slot: 'hp', label: 'K（重击）', pose: 'atk', startup: 10, active: 6, recovery: 18, damage: 94, chip: 8, hitstun: 22, blockstun: 14, pushback: 36, range: 162, boxH: 100, boxYOffset: 66, heightType: 'mid', knockbackVx: 330, meterGain: 10, canCancelIntoSpecial: true, color: '#5eead4', sfx: 'slash', desc: '抡起长木杖重砸，距离远且可取消必杀/超杀。' },
      c_lp: { id: 'c_lp', name: '低位杖扫', slot: 'c_lp', label: '↓ + J', pose: 'atk', startup: 6, active: 4, recovery: 12, damage: 42, hitstun: 14, blockstun: 9, pushback: 12, range: 112, boxH: 56, boxYOffset: 6, heightType: 'low', meterGain: 6, canCancelIntoSpecial: true, color: '#a7f3d0', sfx: 'light', desc: '蹲姿下段轻击，点中可接重攻击。' },
      c_hp: { id: 'c_hp', name: '石杖贴地扫', slot: 'c_hp', label: '↓ + K（下段扫腿）', pose: 'atk', startup: 11, active: 6, recovery: 22, damage: 85, hitstun: 28, blockstun: 15, pushback: 42, range: 152, boxH: 50, boxYOffset: 4, heightType: 'low', knockdown: true, meterGain: 10, color: '#34d399', sfx: 'slash', desc: '超长距离下段扫杖，对手站防必倒，需蹲防。' },
      air: { id: 'air', name: '浮空法杖劈', slot: 'air', label: '空中 J / K', pose: 'atk', startup: 7, active: 10, recovery: 12, damage: 80, hitstun: 20, blockstun: 13, pushback: 24, range: 125, boxH: 110, boxYOffset: 10, heightType: 'mid', airOk: true, meterGain: 9, color: '#67e8f9', sfx: 'slash', desc: '跳跃中向前下方挥杖，空中立回压制。' },
      sp1: {
        id: 'sp1', name: 'Zoltraak · 一般攻击魔法', slot: 'sp1', label: 'L（超高速魔弹）', pose: 'cast', startup: 12, active: 3, recovery: 21, damage: 0, range: 0, hitstun: 20, blockstun: 14, pushback: 30, meterGain: 8, color: '#22d3ee', sfx: 'magic', desc: '芙莉莲招牌的杀人魔法：极高速青色光弹，速度远超普通火球！',
        projectile: { kind: 'orb', speed: 1020, r: 14, spawnY: 122, lifeFrames: 110, pierce: 1, color: '#22d3ee', damage: 66, hitstun: 20, blockstun: 14, pushback: 30, canClash: true },
      },
      sp2: {
        id: 'sp2', name: '圣辉护盾突进', slot: 'sp2', label: '→ + L（突进冲撞）', pose: 'block', startup: 10, active: 12, recovery: 19, damage: 98, chip: 10, hitstun: 24, blockstun: 15, pushback: 44, range: 132, boxH: 120, boxYOffset: 45, heightType: 'mid', knockbackVx: 420, knockdown: true, moveForward: 560, moveRange: [5, 20], invulnFrames: 4, meterGain: 10, color: '#67e8f9', sfx: 'heavy', desc: '撑起小型魔力护盾向前冲撞，前几帧带无敌可硬穿飞行道具。' },
      sp3: {
        id: 'sp3', name: '蜂巢屏障 · 魔力反击', slot: 'sp3', label: '← + L 或 ↓↙←+L（自动防反）', pose: 'block', startup: 3, active: 4, recovery: 18, damage: 0, range: 0, hitstun: 30, blockstun: 20, pushback: 60, meterGain: 4, counterStance: 34, color: '#5eead4', sfx: 'magic', desc: '展开芙莉莲的招牌六边形防御魔法 0.6 秒：期间受到攻击自动格挡并立刻发射一枚 115 威力反击魔弹！',
        counterSpawn: { kind: 'orb', speed: 1120, r: 20, spawnY: 120, lifeFrames: 90, pierce: 1, color: '#5eead4', damage: 115, hitstun: 30, blockstun: 20, pushback: 60, knockdown: true, canClash: false },
      },
      ex: {
        id: 'ex', name: 'EX · Zoltraak 五连星', slot: 'ex', label: '↓↘→ + L（耗 20 能量）', pose: 'cast', startup: 10, active: 3, recovery: 24, damage: 0, range: 0, hitstun: 22, blockstun: 13, pushback: 24, meterGain: 0, cost: 20, color: '#67e8f9', sfx: 'magic', desc: '连续五发 Zoltraak 高速光弹扫射（8 帧间隔），满屏青蓝弹幕！',
        projectile: { kind: 'orb', speed: 1060, r: 15, spawnY: 124, lifeFrames: 110, pierce: 1, count: 5, intervalFrames: 8, color: '#67e8f9', damage: 40, hitstun: 22, blockstun: 11, pushback: 18, canClash: true },
      },
      throw: { id: 'throw', name: '精灵锁腕摔', slot: 'throw', label: 'U（近身破防投技）', pose: 'atk', startup: 5, active: 4, recovery: 20, damage: 135, hitstun: 40, blockstun: 0, pushback: 140, range: 84, heightType: 'throw', knockdown: true, meterGain: 12, color: '#fde047', sfx: 'throw', desc: '近身投技破防。' },
      super: {
        id: 'super', name: '千年魔力全解放 · 星陨魔弹炮', slot: 'super', label: 'Space（超杀 Cut-in）', pose: 'cast', startup: 15, active: 6, recovery: 28, damage: 0, range: 0, hitstun: 30, blockstun: 20, pushback: 80, meterGain: 0, cost: 50, color: '#22d3ee', sfx: 'super', cutinArt: 'art/ftg_cut_frieren.jpg', superQuote: '「年代久远的魔法，稍微加一点魔力也会变得很厉害哦。」',
        projectile: { kind: 'beam', speed: 0, r: 38, w: 1500, h: 88, spawnY: 122, lifeFrames: 22, pierce: 1, color: '#67e8f9', damage: 285, hitstun: 38, blockstun: 24, pushback: 110, knockbackVx: 520, knockdown: true, canClash: false },
        desc: '超杀：全屏贯穿式巨型青蓝魔弹光炮（无视普通飞行道具对消）！满 100 能量自动升级 MAX。',
      },
    },
  },
  {
    id: 'aoko',
    name: '苍崎青子',
    title: '魔法使之夜 · 苍蓝魔弹拳',
    work: '剧场版《魔法使之夜》（ufotable 2026.11.20）',
    color: '#3b82f6',
    accent: '#ef4444',
    cutinArt: 'art/ftg_cut_aoko.jpg',
    archetype: '高速近战 · 冲拳连段 × 轰月魔炮',
    lore: '剧场版上映纪念参战！三咲町的见习魔法使苍崎青子，凭借家传魔弹刻印与飞快的直拳，把魔法格斗打出了拳击场般的热血气势。',
    strengths: ['全角色最快普通技，近身压制与连段最凶', '青炎升龙无敌帧长、冲拳突进可接浮空连段', '超杀「青子轰月」全屏贯穿高伤魔炮'],
    speed: 310, dashSpeed: 760, jumpVy: 850, gravity: 2300, hp: 1020, scale: 1.0,
    skills: {
      lp: { id: 'lp', name: '苍蓝刺拳', slot: 'lp', label: 'J（轻击）', pose: 'atk', startup: 3, active: 3, recovery: 8, damage: 48, hitstun: 15, blockstun: 10, pushback: 13, range: 96, boxH: 75, boxYOffset: 82, heightType: 'mid', meterGain: 7, canCancelIntoSpecial: true, color: '#60a5fa', sfx: 'light', desc: '3 帧极速出手的直拳，贴身连打压制无敌手。' },
      hp: { id: 'hp', name: '魔力正拳轰', slot: 'hp', label: 'K（重击）', pose: 'atk', startup: 8, active: 5, recovery: 16, damage: 96, chip: 9, hitstun: 22, blockstun: 14, pushback: 34, range: 118, boxH: 95, boxYOffset: 70, heightType: 'mid', knockbackVx: 350, meterGain: 11, canCancelIntoSpecial: true, color: '#3b82f6', sfx: 'heavy', desc: '缠绕蓝焰的重拳，命中浮空可取消必杀或超杀。' },
      c_lp: { id: 'c_lp', name: '低扫腿击', slot: 'c_lp', label: '↓ + J', pose: 'atk', startup: 5, active: 4, recovery: 10, damage: 42, hitstun: 14, blockstun: 9, pushback: 12, range: 92, boxH: 52, boxYOffset: 6, heightType: 'low', meterGain: 6, canCancelIntoSpecial: true, color: '#93c5fd', sfx: 'light', desc: '快速下段踢，近身连段起手。' },
      c_hp: { id: 'c_hp', name: '蓝焰下段蹴', slot: 'c_hp', label: '↓ + K（下段扫腿）', pose: 'atk', startup: 9, active: 6, recovery: 20, damage: 88, hitstun: 28, blockstun: 15, pushback: 40, range: 124, boxH: 52, boxYOffset: 4, heightType: 'low', knockdown: true, meterGain: 10, color: '#3b82f6', sfx: 'heavy', desc: '下段扫倒对手，必须蹲防。' },
      air: { id: 'air', name: '飞身膝撞', slot: 'air', label: '空中 J / K', pose: 'atk', startup: 5, active: 10, recovery: 11, damage: 86, hitstun: 22, blockstun: 14, pushback: 26, range: 102, boxH: 110, boxYOffset: 5, heightType: 'mid', airOk: true, meterGain: 9, color: '#60a5fa', sfx: 'heavy', desc: '空中强力膝撞，跳入压制核心。' },
      sp1: {
        id: 'sp1', name: 'Blue Blaster 魔弹拳', slot: 'sp1', label: 'L（魔弹拳波）', pose: 'cast', startup: 10, active: 4, recovery: 18, damage: 0, range: 0, hitstun: 21, blockstun: 13, pushback: 28, meterGain: 9, color: '#2563eb', sfx: 'magic', desc: '右拳轰出凝练的蓝色魔力冲击弹，速度快的波升压制。',
        projectile: { kind: 'orb', speed: 820, r: 18, spawnY: 118, lifeFrames: 120, pierce: 1, color: '#3b82f6', damage: 70, hitstun: 21, blockstun: 13, pushback: 28, canClash: true },
      },
      sp2: {
        id: 'sp2', name: '流星突进 · 红宝石冲拳', slot: 'sp2', label: '→ + L（高速浮空冲拳）', pose: 'atk', startup: 9, active: 8, recovery: 19, damage: 115, chip: 12, hitstun: 30, blockstun: 16, pushback: 40, range: 118, boxH: 120, boxYOffset: 55, heightType: 'mid', launchVy: 390, knockbackVx: 180, moveForward: 840, moveRange: [4, 18], meterGain: 13, color: '#ef4444', sfx: 'heavy', desc: '超高速冲拳把对手打至浮空！命中后可前冲接空中技或超杀。' },
      sp3: {
        id: 'sp3', name: '青炎升龙拳', slot: 'sp3', label: '← + L 或 ↓↙←+L（无敌升龙）', pose: 'atk', startup: 4, active: 12, recovery: 26, damage: 122, chip: 12, hitstun: 34, blockstun: 14, pushback: 40, range: 102, boxH: 175, boxYOffset: 40, heightType: 'mid', jumpSelfVy: 580, invulnFrames: 14, knockdown: true, meterGain: 14, color: '#60a5fa', sfx: 'heavy', desc: '14 帧超久无敌的青炎升龙拳，对空与凹招翻盘的极致利器！' },
      ex: {
        id: 'ex', name: 'EX · 魔弹三连彗星', slot: 'ex', label: '↓↘→ + L（耗 20 能量）', pose: 'atk', startup: 7, active: 14, recovery: 18, damage: 152, chip: 16, hitstun: 30, blockstun: 18, pushback: 46, range: 132, boxH: 120, boxYOffset: 55, heightType: 'mid', knockbackVx: 480, knockdown: true, moveForward: 760, moveRange: [4, 20], cost: 20, meterGain: 0, color: '#3b82f6', sfx: 'heavy', desc: 'EX 强化冲拳：超快突进连续三记魔弹直拳把对手轰飞。' },
      throw: { id: 'throw', name: '空手道背负投', slot: 'throw', label: 'U（近身破防投技）', pose: 'atk', startup: 4, active: 4, recovery: 19, damage: 145, hitstun: 40, blockstun: 0, pushback: 145, range: 86, heightType: 'throw', knockdown: true, meterGain: 12, color: '#fde047', sfx: 'throw', desc: '青子标志性的过肩摔，近身破防威力高。' },
      super: {
        id: 'super', name: '魔法使之夜 · 青子轰月', slot: 'super', label: 'Space（超杀 Cut-in）', pose: 'cast', startup: 16, active: 8, recovery: 30, damage: 0, range: 0, hitstun: 40, blockstun: 26, pushback: 90, meterGain: 0, cost: 50, color: '#2563eb', sfx: 'super', cutinArt: 'art/ftg_cut_aoko.jpg', superQuote: '「赌上魔法使之夜的证明——这一拳，连月亮也打给你看！」',
        projectile: { kind: 'beam', speed: 0, r: 42, w: 1650, h: 112, spawnY: 124, lifeFrames: 26, pierce: 1, color: '#60a5fa', damage: 300, hitstun: 44, blockstun: 26, pushback: 120, knockbackVx: 620, knockdown: true, canClash: false },
        desc: '超杀：向月亮轰出的究极苍蓝魔炮横贯整个舞台！满 100 能量自动升级 MAX。',
      },
    },
  },
  {
    id: 'alice',
    name: '久远寺有珠',
    title: '极夜童话魔女 · 月之油',
    work: '剧场版《魔法使之夜》',
    color: '#c084fc',
    accent: '#f472b6',
    cutinArt: 'art/ftg_cut_alice.jpg',
    archetype: '使魔召唤 · 黑狼奔袭 × 星落陷阱',
    lore: '住在山坡洋馆里的真正魔女久远寺有珠。因为洋馆庭院突然闯进一群「拿着发光水晶球的异世界旅人」，她翻开黑色童话书，决定用 PLOY 使魔们教会他们什么叫作礼貌。',
    strengths: ['地面黑狼召唤与陷阱封锁走位空间', '陷阱命中浮空可无缝接超杀', '超杀月落星雨全屏多段落点轰炸'],
    speed: 265, dashSpeed: 630, jumpVy: 790, gravity: 2240, hp: 940, scale: 1.0,
    skills: {
      lp: { id: 'lp', name: '黑书拍击', slot: 'lp', label: 'J（轻击）', pose: 'atk', startup: 5, active: 4, recovery: 10, damage: 50, hitstun: 15, blockstun: 10, pushback: 15, range: 106, boxH: 82, boxYOffset: 76, heightType: 'mid', meterGain: 7, canCancelIntoSpecial: true, color: '#d8b4fe', sfx: 'light', desc: '用沉重古老的童话书拍击对手。' },
      hp: { id: 'hp', name: '夜鸦群啄', slot: 'hp', label: 'K（重击）', pose: 'atk', startup: 9, active: 7, recovery: 17, damage: 90, chip: 8, hitstun: 22, blockstun: 14, pushback: 36, range: 142, boxH: 100, boxYOffset: 70, heightType: 'mid', knockbackVx: 340, meterGain: 10, canCancelIntoSpecial: true, color: '#c084fc', sfx: 'slash', desc: '指挥黑鸦群向前飞啄，命中后取消召唤技形成压制。' },
      c_lp: { id: 'c_lp', name: '哥特鞋尖踢', slot: 'c_lp', label: '↓ + J', pose: 'atk', startup: 6, active: 4, recovery: 11, damage: 43, hitstun: 14, blockstun: 9, pushback: 12, range: 96, boxH: 56, boxYOffset: 6, heightType: 'low', meterGain: 6, canCancelIntoSpecial: true, color: '#d8b4fe', sfx: 'light', desc: '下段轻踢。' },
      c_hp: { id: 'c_hp', name: '影蔓绊足', slot: 'c_hp', label: '↓ + K（下段扫腿）', pose: 'atk', startup: 11, active: 6, recovery: 21, damage: 84, hitstun: 28, blockstun: 15, pushback: 40, range: 138, boxH: 50, boxYOffset: 4, heightType: 'low', knockdown: true, meterGain: 10, color: '#a855f7', sfx: 'slash', desc: '影子藤蔓贴地绊倒对手，需蹲防。' },
      air: { id: 'air', name: '暗羽回旋踢', slot: 'air', label: '空中 J / K', pose: 'atk', startup: 6, active: 10, recovery: 12, damage: 82, hitstun: 21, blockstun: 13, pushback: 25, range: 114, boxH: 112, boxYOffset: 8, heightType: 'mid', airOk: true, meterGain: 9, color: '#c084fc', sfx: 'slash', desc: '空中暗羽踢击。' },
      sp1: {
        id: 'sp1', name: '月之油 · 黑狼 PLOY', slot: 'sp1', label: 'L（召唤黑狼）', pose: 'cast', startup: 14, active: 4, recovery: 22, damage: 0, range: 0, hitstun: 24, blockstun: 15, pushback: 34, meterGain: 9, color: '#a855f7', sfx: 'magic', desc: '召唤月之油化身黑狼沿地面奔袭撕咬，体积大且飞行途中不怕普通魔弹对消！',
        projectile: { kind: 'wolf', speed: 520, r: 26, w: 105, h: 95, spawnY: 0, lifeFrames: 180, pierce: 1, color: '#a855f7', damage: 78, hitstun: 24, blockstun: 15, pushback: 34, heightType: 'low', canClash: false },
      },
      sp2: {
        id: 'sp2', name: '仙后巨星 · 星落陷阱', slot: 'sp2', label: '→ + L（前方地面布陷阱）', pose: 'cast', startup: 13, active: 4, recovery: 20, damage: 0, range: 0, hitstun: 30, blockstun: 14, pushback: 20, meterGain: 8, color: '#f472b6', sfx: 'magic', desc: '在前方约 200px 地面布置一枚持续 4 秒的发光童话符文陷阱：对手踩中即被星光炸飞浮空！',
        projectile: { kind: 'trap', speed: 0, r: 46, w: 110, h: 90, spawnY: 0, lifeFrames: 240, offsetX: 200, delayFrames: 0, pierce: 1, color: '#f472b6', damage: 92, hitstun: 32, blockstun: 14, pushback: 24, launchVy: 430, knockdown: true, heightType: 'mid', canClash: false },
      },
      sp3: {
        id: 'sp3', name: '罗宾夜鸦 · 斜掠空袭', slot: 'sp3', label: '← + L 或 ↓↙←+L（斜上鸦群）', pose: 'cast', startup: 8, active: 4, recovery: 20, damage: 0, range: 0, hitstun: 24, blockstun: 14, pushback: 30, meterGain: 10, color: '#c084fc', sfx: 'magic', desc: '发射一群斜向上飞掠的黑鸦，既能拦截跳起的敌人也能打中跳在空中的对手。',
        projectile: { kind: 'orb', speed: 540, vy: 520, gravity: 880, r: 22, w: 76, h: 64, spawnY: 125, lifeFrames: 90, pierce: 1, color: '#d8b4fe', damage: 74, hitstun: 24, blockstun: 14, pushback: 30, canClash: true },
      },
      ex: {
        id: 'ex', name: 'EX · 双生月狼咆哮', slot: 'ex', label: '↓↘→ + L（耗 20 能量）', pose: 'cast', startup: 10, active: 4, recovery: 22, damage: 0, range: 0, hitstun: 26, blockstun: 15, pushback: 30, meterGain: 0, cost: 20, color: '#e879f9', sfx: 'magic', desc: '同时召唤一大一小两头黑狼奔袭（前后错位），逼迫对手连续两次蹲防或受击！',
        projectile: { kind: 'wolf', speed: 600, r: 27, w: 108, h: 96, spawnY: 0, lifeFrames: 170, pierce: 1, count: 2, intervalFrames: 22, color: '#e879f9', damage: 62, hitstun: 26, blockstun: 14, pushback: 28, heightType: 'low', canClash: false },
      },
      throw: { id: 'throw', name: '人偶丝线缚', slot: 'throw', label: 'U（近身破防投技）', pose: 'atk', startup: 5, active: 4, recovery: 20, damage: 135, hitstun: 40, blockstun: 0, pushback: 145, range: 84, heightType: 'throw', knockdown: true, meterGain: 12, color: '#fde047', sfx: 'throw', desc: '用看不见的人偶丝线捆住对手甩飞，近身破防。' },
      super: {
        id: 'super', name: '极夜童话 · 月冕星雨降临', slot: 'super', label: 'Space（超杀 Cut-in）', pose: 'cast', startup: 15, active: 6, recovery: 26, damage: 0, range: 0, hitstun: 26, blockstun: 15, pushback: 26, meterGain: 0, cost: 50, color: '#c084fc', sfx: 'super', cutinArt: 'art/ftg_cut_alice.jpg', superQuote: '「月亮的背面，住着你永远叫不醒的梦。」',
        projectile: { kind: 'rain', speed: 0, vy: -1150, r: 34, w: 84, h: 96, spawnY: 430, lifeFrames: 70, pierce: 1, count: 7, intervalFrames: 9, trackTarget: true, color: '#e9d5ff', damage: 46, hitstun: 26, blockstun: 15, pushback: 26, knockdown: true, canClash: false },
        desc: '超杀：在对手所在区域上空降下七颗月光星陨（每颗追踪对手落点附近落下）！满 100 能量自动升级 MAX。',
      },
    },
  },
];

export const FT_CHAR_MAP: Record<FighterId, FtCharDef> = Object.fromEntries(FT_CHARS.map((c) => [c.id, c])) as Record<FighterId, FtCharDef>;
export const FT_CHAR_IDS: FighterId[] = ['elaina', 'frieren', 'aoko', 'alice'];

// 修正 sp3 浮空向上速度语义统一：launchVy 正值为向上弹起高度初速度（px/s），由引擎统一以 +vy 处理
export interface FtLine {
  speaker: string;      // GameIcons speaker key 或 'narrator'
  customName?: string;  // 自定义说话人名（如观战席大小姐）
  customColor?: string;
  customAvatar?: string;// public/art 路径
  text: string;
}

export interface ArcadeStageSpec {
  stageIndex: number;
  opponent: FighterId;
  stageId: string;
  aiDifficulty: 'easy' | 'normal' | 'hard';
  bossTitle?: string;
  intro: FtLine[];
  win: FtLine[];
  lose: FtLine[];
}

export interface ArcadeScript {
  charId: FighterId;
  arcTitle: string;
  prologue: FtLine[];
  stages: ArcadeStageSpec[];
  ending: FtLine[];
}

const mio = (text: string): FtLine => ({ speaker: 'narrator', customName: '夜绘美绪（秘密观战席）', customColor: '#a78bfa', customAvatar: 'art/face_mio.jpg', text });
const aya = (text: string): FtLine => ({ speaker: 'narrator', customName: '深月绫（秘密观战席）', customColor: '#fb7185', customAvatar: 'art/face_aya.jpg', text });

export const ARCADE_SCRIPTS: Record<FighterId, ArcadeScript> = {
  elaina: {
    charId: 'elaina', arcTitle: '第一幕 · 星夜洋馆的不速之客',
    prologue: [
      { speaker: 'narrator', text: '1980 年代末的三咲町郊外——剧场版《魔法使之夜》里那座住着两位魔女的洋馆上空，今晚裂开了一道从未见过的蓝色星门。' },
      { speaker: 'elaina', text: '（拍了拍魔女帽上的星屑）哎呀呀……本来只是想抄近路去西边买苹果派，怎么就掉到别人的后院里来了？' },
      { speaker: 'alice', text: '（古老宅邸的露台上，黑发的哥特少女缓缓合上手中的黑色童话书）……私闯别人家的魔女，都会变成庭院里玫瑰花肥哦。' },
      mio('（洋馆阁楼窗帘后，两副望远镜偷偷探出脑袋）绫！快看！那不是魔术，是真的在飞！我刚才录下那个挥杖动作了！'),
      aya('美绪、美绪，这里果然是不允许打架的世界吗？可是她们看起来……已经拔出魔杖了！'),
    ],
    stages: [
      {
        stageIndex: 0, opponent: 'alice', stageId: 'mansion', aiDifficulty: 'easy',
        intro: [
          { speaker: 'elaina', text: '别这么凶嘛，洋馆的主人。在下只是路过的旅人——如果你执意要留客，我手里的魔杖可是很擅长「付账」的。' },
          { speaker: 'alice', text: '（翻开书页，月光在字行间凝结成狼形）那就让你的魔杖先陪我的 PLOY 玩玩吧。打倒它们，我再考虑要不要听你解释。' },
          aya('美绪！对方把书翻开就有狼跑出来！这也太犯规了吧！'),
          mio('蠢货绫，看清楚！召唤兽贴地跑来的时候下蹲防御能挡住，找准空隙跳起来或者放魔弹反击！记笔记！'),
        ],
        win: [
          { speaker: 'alice', text: '（月光狼化作墨点散去）……有两下子。你的杖不是单纯的装饰品嘛。' },
          { speaker: 'elaina', text: '毕竟旅行中钱包总比魔物先挨饿。对了，今晚这满天乱飞的蓝色光点到底是什么？' },
          { speaker: 'alice', text: '是星门在吸走这一带的魔力流向……我那个宿敌兼同居人青子，刚刚追着蓝光跑出去了。她现在心情糟透了，劝你别在她面前挥魔杖。' },
        ],
        lose: [{ speaker: 'alice', text: '回去好好睡一觉吧，旅人。庭院里的玫瑰今晚还没吃饱呢。' }, aya('输掉了！美绪，快把刚才那个招式的按法写下来教教我！')],
      },
      {
        stageIndex: 1, opponent: 'frieren', stageId: 'clocktower', aiDifficulty: 'normal',
        intro: [
          { speaker: 'frieren', text: '（钟楼广场中央，白发的精灵魔法使抱着法杖打瞌睡，脚边散落着半截魔导书）……芙莉莲？哦，有人在叫我吗。你也从星门掉进来了？' },
          { speaker: 'elaina', text: '芙莉莲小姐！没想到在这里遇到你。你也闻到了吗，空气里全是乱窜的魔力，连我的扫帚都开始打摆子了。' },
          { speaker: 'frieren', text: '魔力流乱掉是因为星门对面的「轰月魔弹」被什么东西引发了。在去找源头之前——伊蕾娜，陪我热热身吧。一百年没跟你这样的年轻人比划了。' },
          mio('爷爷！那位白头发的姐姐的魔弹速度好快！这已经不是光枪了吧！'),
          aya('看到青色光弹连发就赶紧拉后或按防御键！防住一瞬间还有机会触发金色火花弹反！'),
        ],
        win: [
          { speaker: 'frieren', text: '……不错嘛，伊蕾娜。风的方向把握得很准。作为奖励，告诉你一个情报：青色的魔力源头就在山坡洋馆后面的观景台。' },
          { speaker: 'elaina', text: '谢啦！不过芙莉莲小姐你刚才说的「一百年没比划」……你那一下子可完全不像一百年没练过的人哦。' },
          { speaker: 'frieren', text: '（慢悠悠收回法杖）因为打人跟拆宝箱一样，看手感。去吧，那个叫苍崎青子的孩子，魔力已经快要憋不住了。' },
        ],
        lose: [{ speaker: 'frieren', text: '（收杖）睡着了可打不赢我哦。休息好了再来。' }],
      },
      {
        stageIndex: 2, opponent: 'aoko', stageId: 'mansion', aiDifficulty: 'hard', bossTitle: '终幕 · 轰月暴走',
        intro: [
          { speaker: 'narrator', text: '山丘观景台上，夜空被一轮不自然的蓝色光晕照得透亮。红发少女脚下亮起巨大的魔法阵，手中的魔弹光芒失控般暴涨。' },
          { speaker: 'aoko', text: '（咬牙）可恶……从刚才起魔术刻印就自己往星门里灌魔力！这玩意儿根本停不下来——！' },
          { speaker: 'elaina', text: '（握紧魔杖）再不停下来，整个山头都要被你轰上天啦！既然如此——对不起了，苍崎小姐，让我用魔杖帮你把这股魔力「敲」出去吧！' },
          { speaker: 'aoko', text: '哈？想敲醒我？正好我憋了一肚子火没处撒呢！输了可别哭着找你的扫帚哦！' },
          mio('全场聚光灯！双方 HP 都是满的，这一局她要开轰月魔炮了！'),
          aya('看到「超杀警告」闪光就立刻跳开或拉防！扛过那一炮，胜利就是我们的——感谢对战！'),
        ],
        win: [
          { speaker: 'narrator', text: '星辉风暴与苍蓝魔弹在夜空相撞，凝滞的星门发出一声轻响，化作漫天温柔的蓝色萤火。' },
          { speaker: 'aoko', text: '（喘着气一屁股坐在台阶上，随即仰头大笑）……痛快！太痛快了！好久没有这么酣畅淋漓地打过一场了！' },
          { speaker: 'elaina', text: '看来不需要我帮忙敲了嘛。不过下次轰月亮之前，先提前通知一下路过的魔女一声哦。' },
          { speaker: 'alice', text: '（不知何时走到两人身边，递来两杯热红茶）吵死了，洋馆的窗户都被震松了三扇。……喝完红茶，青子你把修窗户的魔法补上。' },
          mio('（摘下眼镜认真鼓掌）呼……打得真漂亮。绫，我们也来一局！'),
          aya('欸？！等等我还没背熟招式表——算了！感谢对战，大小姐！'),
        ],
        lose: [{ speaker: 'aoko', text: '（甩了甩发麻的手）呼，稍微泄愤一点了。你也一样，想赢就拿出真本事再来啊！' }],
      },
    ],
    ending: [
      { speaker: 'narrator', text: '【通关纪念】剧场版《魔法使之夜》于 2026 年 11 月 20 日由 ufotable 正式搬上大银幕——今夜，山坡上的两位魔女与来自异世界的旅人共享了一杯热红茶。' },
      { speaker: 'elaina', text: '各位观众，感谢观看这场星夜武斗祭！如果您也想试试搓招格斗，别忘了去「本地双人」或「自由练习」继续磨炼哦。' },
      mio('对ありでした——感谢对战！下周末还在阁楼秘密集合！'),
    ],
  },
  frieren: {
    charId: 'frieren', arcTitle: '支线 · 长寿魔法使与千年一击',
    prologue: [
      { speaker: 'narrator', text: '芙莉莲追踪着星门溢出的魔力来到三咲町。据说这里的洋馆里保存着连她也没见过的「第一魔法使遗产」的残页。' },
      { speaker: 'frieren', text: '（眼睛微微发亮）古老的魔术书……不知道里面有没有记载了「把变苦的药变甜的魔法」之类的咒语。' },
      { speaker: 'alice', text: '（在雪原遗迹的路口挡在她面前）擅自盯上别人家藏书的魔法师，通常都会变成书里的插图。' },
      mio('是活的芙莉莲！不对，这里是游戏机里？！绫，我们的秘密对战机怎么把真人投影出来了！'),
      aya('先别管原理了美绪，左下角已经弹出「ROUND 1」了！快给芙莉莲小姐加油！'),
    ],
    stages: [
      {
        stageIndex: 0, opponent: 'elaina', stageId: 'clocktower', aiDifficulty: 'easy',
        intro: [
          { speaker: 'elaina', text: '芙莉莲小姐！你也在星门这边呀？我正想试试新买的飞行扫帚——等等，你为什么把魔杖对着我？' },
          { speaker: 'frieren', text: '因为星门附近的魔力会顺着熟悉的人形凝聚成幻影。不过看你这么有活力，应该是本人……那就正好当作活动筋骨。' },
          { speaker: 'elaina', text: '（举起魔杖）说得这么轻描淡写！那我可要拿出旅行的真本领咯！' },
        ],
        win: [
          { speaker: 'elaina', text: '哎呀，输了输了！芙莉莲小姐你的光弹为什么比我的风刃快这么多呀！' },
          { speaker: 'frieren', text: '练了一千年。走吧，洋馆的那位魔女在前面的月光露台等我们。' },
        ],
        lose: [{ speaker: 'elaina', text: '嘿嘿，师父级别的芙莉莲小姐今天状态不佳嘛？' }],
      },
      {
        stageIndex: 1, opponent: 'alice', stageId: 'mansion', aiDifficulty: 'normal',
        intro: [
          { speaker: 'alice', text: '为了几张破纸追到别人家来……精灵，你的寿命长到不懂「私人领域」四个字怎么写吗？' },
          { speaker: 'frieren', text: '我的老师伏拉梅也说过类似的话。不过她还说，想看的东西就要靠自己的力量亲眼去看——顺便测试一下你的童话魔法。' },
          mio('童话书翻开了！小心地上的黑狼陷阱，陷阱会停留很久，千万别乱跳上去！'),
        ],
        win: [
          { speaker: 'alice', text: '……连 PLOY 的月光雾都拦不住你的光弹。拿去看吧，看完放回原处。' },
          { speaker: 'frieren', text: '（认真翻阅了两秒）……上面写的全是咒杀入侵者的魔法，没有变甜的咒语。有点失望。' },
          { speaker: 'alice', text: '你那种理所当然的表情才最让人火大！' },
        ],
        lose: [{ speaker: 'alice', text: '千年魔法使也不过如此。回去把书从头读起吧。' }],
      },
      {
        stageIndex: 2, opponent: 'aoko', stageId: 'snowruins', aiDifficulty: 'hard', bossTitle: '终幕 · 星核魔弹暴走',
        intro: [
          { speaker: 'narrator', text: '洋馆上方残余的星门之力落入了附近的古代雪原遗迹，与一座千年魔法石碑产生共鸣。而苍崎青子正试图用蛮力把失控的魔力一炮轰散。' },
          { speaker: 'aoko', text: '芙莉莲！你来得正好！别躲，接我一发最强的魔弹——用你的魔力把这股暴走的能量对冲掉！' },
          { speaker: 'frieren', text: '（叹气）现在的年轻人怎么动不动就想拿炮轰月亮……好吧，但你要答应我，打完陪我去找古代魔法甜点食谱。' },
          { speaker: 'aoko', text: '成交！只要别被我一拳打飞就行！' },
          mio('来了！最终 Boss 轰月炮！血量要省着点用！'),
        ],
        win: [
          { speaker: 'narrator', text: '两股青色与苍蓝的魔力洪流正面碰撞、互相抵消。失控的星核化作漫天极光雪缓缓飘落。' },
          { speaker: 'aoko', text: '哈……哈哈……你这家伙是怪物吗？那口魔力炮你居然用一只手就推回来了！' },
          { speaker: 'frieren', text: '因为对付粗糙的暴力魔法，我的经验足够丰富。好了，别忘了我们的约定——甜点食谱。' },
          mio('太帅了……「经验足够丰富」这句话配上这个特效，我给满分！'),
        ],
        lose: [{ speaker: 'aoko', text: '怎么了，千年的魔法使也会有力气不够的时候？再来一炮试试！' }],
      },
    ],
    ending: [
      { speaker: 'narrator', text: '【通关纪念】芙莉莲把没找到的「甜点魔法」写进了自己的新笔记：《关于在异世界遇见用拳头施法的魔术师这件事》。' },
      mio('呼啊……看得手心出汗。下一场我想看苍崎青子打伊蕾娜！'),
    ],
  },
  aoko: {
    charId: 'aoko', arcTitle: '剧场版纪念 · 轰月少女的异世界切磋',
    prologue: [
      { speaker: 'narrator', text: '距离剧场版《魔法使之夜》在日本上映（2026.11.20）的纪念夜还有最后一场彩排——苍崎青子刚把巨型魔弹架上山顶，天空就裂开一道星门，把她连人带魔弹卷到了陌生的星辉广场！' },
      { speaker: 'aoko', text: '……哈？这里是哪里？手机没信号，四周全是飘着的青色石头。行吧，既来之则安之——听说有架打，那就先来热个身！' },
      { speaker: 'elaina', text: '（从天而降落在一盏路灯上）哎呀，好大的脾气。这位红头发的姐姐，你刚才是不是拿魔弹砸了我的星门？' },
      mio('＝＝前方高能！是本作剧场版女主角苍崎青子！那身校服和红色长发我一眼就认出来了！'),
    ],
    stages: [
      {
        stageIndex: 0, opponent: 'elaina', stageId: 'clocktower', aiDifficulty: 'easy',
        intro: [
          { speaker: 'elaina', text: '在下伊蕾娜，灰之魔女。你要是把这边的星门轰坏了，我回家的路费可就没了。赔钱还是陪我打一场？' },
          { speaker: 'aoko', text: '没钱！只有拳头和魔弹！你要是不服，就来试试我的「Blue Blaster」！' },
          mio('青子姐姐普通技好快！用 A/D 拉距离放魔弹，别被她近身连拳！'),
        ],
        win: [
          { speaker: 'elaina', text: '（护住帽子跳开）好险好险，你的拳头比铁块还硬！好吧，我相信你不是故意砸星门的。' },
          { speaker: 'aoko', text: '算你识货！不过我刚刚揍得挺爽的，还想再来几个更厉害的对手！' },
        ],
        lose: [{ speaker: 'elaina', text: '没钱就把魔杖押在我这里抵债吧，苍崎小姐！' }],
      },
      {
        stageIndex: 1, opponent: 'alice', stageId: 'mansion', aiDifficulty: 'normal',
        intro: [
          { speaker: 'alice', text: '（露台上抱着手臂）青子……你一声不吭跑到异世界打架，害我帮你把星门裂缝堵了半天。' },
          { speaker: 'aoko', text: '哦，有珠你来接我啦！来得正好，我刚热完身，咱们俩也来一场——输的人负责洗一个月盘子！' },
          { speaker: 'alice', text: '你每次都这么说，然后每次都把盘子打碎让我用魔法复原。……不过，这次我不会手下留情了。' },
          mio('啊！是「月之油」和青子的日常互怼！原作粉狂喜！'),
          aya('美绪，注意爱丽丝的黑狼是下段攻击！站着防御会被狼咬到，记得按住下方向蹲防！'),
        ],
        win: [
          { speaker: 'alice', text: '（拍了拍裙摆上的灰）……洗盘子归洗盘子，刚才你那招升龙拳，比之前快了不少。' },
          { speaker: 'aoko', text: '嘿嘿，被夸了！对了有珠，星空上面那个最大的蓝色光环看见没？我总觉得它在吸我的魔力。' },
        ],
        lose: [{ speaker: 'alice', text: '洗一个月盘子，外加不许进厨房。' }],
      },
      {
        stageIndex: 2, opponent: 'frieren', stageId: 'snowruins', aiDifficulty: 'hard', bossTitle: '终幕 · 星核调律之战',
        intro: [
          { speaker: 'frieren', text: '（站在极光雪原遗迹中央）你就是用魔力轰击星门的红发魔术师吧。你的魔力性质很纯粹，但星核承受不住它的频率——除非用更强的冲击把它重新调律。' },
          { speaker: 'aoko', text: '翻译一下，就是要让我全力打你一场，才能把星门打回原形，对吧？' },
          { speaker: 'frieren', text: '简单明了，和我想的一样。那就——稍微认真一点吧。' },
          { speaker: 'aoko', text: '正合我意！让你见识一下能轰落月亮的苍崎青子的全力！' },
          mio('最终决战！对面是芙莉莲！超杀能量满 50 就赶紧放，满 100 还有 MAX 强化！'),
        ],
        win: [
          { speaker: 'narrator', text: '青子轰出的苍蓝魔弹精准贯穿星核核心，狂暴的魔力回路在一瞬间平息，星门重新化作温柔的月之门扉。' },
          { speaker: 'aoko', text: '（收拳，看着自己的手心）……轰出去了。这次是真的把月亮也给打穿的感觉啊！' },
          { speaker: 'frieren', text: '不错的魔弹。你的未来还很长——比我见过的很多魔法使都有意思。' },
          { speaker: 'alice', text: '（在传送光门旁）青子，回家了。牛排要凉了。' },
          { speaker: 'aoko', text: '马上来！喂，伊蕾娜、芙莉莲，下次剧场版庆功宴你们也来三咲町啊！' },
        ],
        lose: [{ speaker: 'frieren', text: '只差一点点就能共鸣了。深呼吸，把魔力集中到拳尖再来。' }],
      },
    ],
    ending: [
      { speaker: 'narrator', text: '【通关纪念】《魔法使之夜》ufotable 剧场版 2026.11.20 上映纪念联动章！山丘洋馆的灯光重新亮起，今夜的三咲町格外安静而温柔。' },
      mio('「青子轰月」我已经用慢动作回放二十遍了！这才是真正的魔法使啊！'),
      aya('对ありでした！感谢对战——下次我也要练会青子的连招！'),
    ],
  },
  alice: {
    charId: 'alice', arcTitle: '外传 · 洋馆魔女的极夜童话',
    prologue: [
      { speaker: 'narrator', text: '对久远寺有珠而言，今晚最大的灾难不是星门裂开，而是——青子把一堆「会飞的外国人」引到了洋馆门口，踩坏了她刚修剪好的玫瑰篱笆。' },
      { speaker: 'alice', text: '（面无表情地举起黑色童话书）……玫瑰篱笆的账，我要用你们的魔力和头发来赔。' },
      { speaker: 'elaina', text: '（后退半步）等一下！那几丛玫瑰的修剪技术明明就很像被扫帚尾巴扫过的——好吧我道歉！别放狼！' },
      aya('美绪！那个黑裙子的小姐姐气场好可怕！可是好优雅！'),
    ],
    stages: [
      {
        stageIndex: 0, opponent: 'elaina', stageId: 'mansion', aiDifficulty: 'easy',
        intro: [
          { speaker: 'elaina', text: '我真的只是路过！不过既然你执意要切磋——那就点到为止哦！' },
          { speaker: 'alice', text: '在我的童话书里，没有「点到为止」这一页。' },
          mio('有珠姐姐的陷阱太赖皮了！放一个陷阱然后拉开距离召唤黑狼，对手根本过不来！'),
        ],
        win: [
          { speaker: 'elaina', text: '呜哇，陷阱和黑狼配合得太紧密了……我赔你玫瑰种子还不行吗！' },
          { speaker: 'alice', text: '……算你识相。不过星门的动静越来越大，光留在这里种树可不行。' },
        ],
        lose: [{ speaker: 'alice', text: '留在玫瑰园里当肥料吧。' }],
      },
      {
        stageIndex: 1, opponent: 'aoko', stageId: 'mansion', aiDifficulty: 'normal',
        intro: [
          { speaker: 'aoko', text: '有珠！你居然趁我不在偷偷开对战派对！不够意思，加我一个！' },
          { speaker: 'alice', text: '谁在开派对……是你把星门砸坏了，整个庭院的魔力都乱套了。来，用自己的身体把欠我的魔力还回来。' },
          { speaker: 'aoko', text: '切，说不过就打，这很像你的风格！来吧！' },
          mio('杂居组吵架日常！太有《魔法使之夜》原作内味了！'),
        ],
        win: [
          { speaker: 'aoko', text: '疼疼疼……你的陷阱什么时候变得这么阴险了！以前明明一拳头就能打散的！' },
          { speaker: 'alice', text: '因为你长个子了，脑子却没长。青子，你身体里多出来的那股蓝色魔力是什么？' },
        ],
        lose: [{ speaker: 'aoko', text: '哈哈！有珠，你的陷阱这次被我识破了！' }],
      },
      {
        stageIndex: 2, opponent: 'frieren', stageId: 'snowruins', aiDifficulty: 'hard', bossTitle: '终幕 · 童话与千年的对谈',
        intro: [
          { speaker: 'frieren', text: '（出现在极光雪原遗迹）把星门能量引向自己的童话使魔来镇压……胆子很大的魔女呢。' },
          { speaker: 'alice', text: '吵死了。我只是在保护我的家。倒是你，活得那么久的精灵，难道看不出来星门的锚点就在这下面吗？' },
          { speaker: 'frieren', text: '看得出来哦。不过要拔出锚点，需要一个足够强的魔力冲击把它震松——你的童话魔法，能打动我吗？' },
          { speaker: 'alice', text: '……这可是你自己要求的。别后悔，长寿的魔女。' },
          mio('最终 Boss 战！星雨和魔弹对轰的场面，截图键准备好了吗！'),
        ],
        win: [
          { speaker: 'narrator', text: '月光星雨倾盆落下，伴随着一声远古封印松动的脆响，星门化作无数发光的童话书页消散在极光里。' },
          { speaker: 'frieren', text: '……很美的魔法。让我想起很久以前，有人给我看过的一场流星雨。' },
          { speaker: 'alice', text: '（收回黑书，转身往回走）哼……差点把你炸成星星还在那感慨。青子，回去了。' },
          { speaker: 'aoko', text: '（追上去）有珠你刚才那招好帅！教我教我！' },
          mio('（眼眶微红）不知道为什么，最后一幕好温柔……这就是魔女的战斗美学吗！'),
        ],
        lose: [{ speaker: 'frieren', text: '晚安，年轻的魔女。下次拔锚点前记得先叫人帮忙。' }],
      },
    ],
    ending: [
      { speaker: 'narrator', text: '【通关纪念】星门闭合，玫瑰园的月光重新变得安静。洋馆里的两位魔女和两位异界旅人，留下了一个关于「星夜武斗祭」的童话传说。' },
      aya('感谢对战！大小姐，下一局请多多指教！'),
    ],
  },
};

// 默认剧情以外（如自选练习或无尽挑战）通用台词
export const GENERIC_WIN_QUOTES: Record<FighterId, string> = {
  elaina: '「真是场漂亮的胜负呢，这就是旅行路上意想不到的风景。」',
  frieren: '「嗯，打得不错。作为奖励，要不要一起去吃点心？」',
  aoko: '「哈哈，痛快！这就是全力以赴的感觉！」',
  alice: '「……算你有点本事。下次可别这么好运了。」',
};

export const LOCAL_VERSUS_BANTER: FtLine[] = [
  mio('欢迎来到黑美女子学院第 13 届秘密对战会！校规禁止玩游戏？不存在的，我们的灵魂需要格斗！'),
  aya('对面的是哪位神秘高手？别藏了，开打吧——感谢对战（対ありでした）！'),
];
