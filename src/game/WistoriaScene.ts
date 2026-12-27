import Phaser from 'phaser';
import { ArcadeScene, ABullet, AEnemy } from './ArcadeScene';
import { subBridge } from './subBridge';
import { bridge } from './bridge';
import { WORLD_H, WORLD_W, assetUrl } from './config';
import { ElementId, ELEMENTS, ReactionInfo, reactionBetween } from './elements';
import { generateWistoriaSprites } from './wistoriaSprites';

type StoryLine = { speaker: string; text: string; name?: string; color?: string };
interface CampOptDef { label: string; desc: string; effectText: string; apply: () => void; }
interface Hazard { x: number; y: number; r: number; t: number; maxT: number; dmg: number; el: ElementId; color: number; kind: 'circle' | 'line'; x2: number; y2: number; }
interface SlashFx { x: number; y: number; a: number; r: number; arc: number; life: number; maxLife: number; color: number; heavy: boolean; }
interface ChainLine { x1: number; y1: number; x2: number; y2: number; life: number; color: number; }

const C = {
  will: { name: '威尔', color: '#38bdf8' },
  elf: { name: '爱尔法莉亚', color: '#a5f3fc' },
  ed: { name: '艾德沃', color: '#facc15' },
  elaina: { name: '伊蕾娜', color: '#5eead4' },
  frieren: { name: '芙莉莲', color: '#e879f9' },
  boss: { name: '阿兹达哈卡', color: '#c084fc' },
  nar: { name: '旁白', color: '#cbd5e1' },
};

function ln(who: keyof typeof C, text: string, speaker?: string): StoryLine {
  const sp = speaker || (who === 'elf' ? 'elfaria' : who === 'ed' ? 'edwalth' : who === 'boss' ? 'azdaha' : who === 'nar' ? 'nar' : who);
  return { speaker: sp, name: C[who].name, color: C[who].color, text };
}

const PARTNERS = [
  { id: 'elaina', key: 'elaina', name: '伊蕾娜', title: '灰之魔女 · 风', el: 'anemo' as ElementId, color: '#5eead4', hex: 0x5eead4, tex: 'spr_elaina', buffLabel: '风附魔 · 扩散聚怪' },
  { id: 'frieren', key: 'frieren', name: '芙莉莲', title: '精灵大魔法使 · 雷', el: 'electro' as ElementId, color: '#e879f9', hex: 0xd946ef, tex: 'spr_frieren', buffLabel: '雷附魔 · Zoltraak' },
  { id: 'elfaria', key: 'elfaria', name: '爱尔法莉亚', title: '冰之魔女 · 冰', el: 'cryo' as ElementId, color: '#a5f3fc', hex: 0x67e8f9, tex: 'npc_elfaria', buffLabel: '冰附魔 · 极寒冻结' },
];

const EB_TINT: Record<string, number> = {
  electro: 0xc084fc, pyro: 0xfb7185, cryo: 0x67e8f9, hydro: 0x38bdf8, anemo: 0x5eead4,
};

function absAngleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export class WistoriaScene extends ArcadeScene {
  private partnerIdx = 0;
  private swordEl: ElementId | null = null; // 当前剑刃元素
  private infusionT = 0; // 同伴附魔剩余时间（>0 时不受魔弹装填覆盖）
  private guardNow = false;
  private prevGuard = false;
  private guardHoldT = 99;
  private touchGuard = false;
  private parryWindowBonus = 0;
  private guardDmgMult = 0.22;
  private parryDmgMult = 1;
  private loadMult = 1;
  private dmgMult = 1;
  private slashHaste = 1;
  private waveCountBonus = 0;
  private wavePierceBonus = 0;
  private ultGainMult = 1;
  private ultDmgMult = 1;
  private primeMaxDur = 8.5;
  private primeCdMult = 1;
  private lifestealOnKill = 0;
  private skillEdBonus = 0;

  private fireT = 0.2;
  private comboStep = 0;
  private slashFlashT = 0;
  private parryFxCd = 0;
  private reactionLabelCd = 0;
  private resonance = 20;
  private primeT = 0; // R 魔剑觉醒持续时间
  private ultAnimT = 0; // C 合体奥义演出
  private ultFinaleDone = false;
  private parryCount = 0;
  private cutBulletsTotal = 0;
  private reactionCount = 0;
  private swordTier = 1; // 魔剑铭刻阶位（营地与共鸣提升）
  private campOpts: CampOptDef[] = [];
  private bossEnraged = false;

  private slashFx: SlashFx[] = [];
  private hazards: Hazard[] = [];
  private chains: ChainLine[] = [];
  private auras = new Map<number, { el: ElementId; until: number }>();
  private vortex = { active: false, x: 0, y: 0, t: 0, maxT: 4.2, shootT: 0.5, tickT: 0 };

  private skillsTable = [
    { id: 'parry', key: '按住 F/右键', name: '剑脊弹反', maxCd: 0, color: '#fbbf24' },
    { id: 'skillE', key: 'E', name: '魔剑一闪·承载解放', maxCd: 4.5, color: '#38bdf8' },
    { id: 'skillR', key: 'R', name: '魔剑觉醒·Prime', maxCd: 14, color: '#f59e0b' },
    { id: 'ult', key: 'C', name: '星霜魔剑奥义', maxCd: 0, color: '#5eead4' },
    { id: 'assist1', key: '1', name: '附魔同伴协战', maxCd: 11, color: '#5eead4' },
    { id: 'assist2', key: '2', name: '爱尔法莉亚·冰晶降临', maxCd: 14, color: '#a5f3fc' },
  ];

  constructor() {
    super('WistoriaScene');
    this.gameId = 'wistoria';
    this.skillDefs = this.skillsTable;
    this.mobCfgs = {
      ene_rival_mage: { tex: 'ene_rival_mage', hp: 66, r: 21, speed: 104, dmg: 13, gold: 6, xp: 8, scale: 0.62, shooter: true },
      ene_garg: { tex: 'ene_garg', hp: 86, r: 23, speed: 122, dmg: 15, gold: 7, xp: 9, scale: 0.74 },
      ene_skel: { tex: 'ene_skel', hp: 48, r: 19, speed: 158, dmg: 12, gold: 5, xp: 7, scale: 0.68 },
      ene_puppet: { tex: 'ene_puppet', hp: 120, r: 25, speed: 88, dmg: 17, gold: 9, xp: 11, scale: 0.64, tank: true },
      ene_serpent: { tex: 'ene_serpent', hp: 56, r: 21, speed: 138, dmg: 12, gold: 6, xp: 8, scale: 0.72 },
      boss_edwalth: { tex: 'boss_edwalth', hp: 5600, r: 62, speed: 128, dmg: 22, gold: 260, xp: 160, scale: 0.86, boss: true },
      boss_azdaha: { tex: 'boss_azdaha', hp: 8600, r: 72, speed: 118, dmg: 28, gold: 400, xp: 240, scale: 0.88, boss: true },
    };
  }

  create() {
    this.setupBase('floor_wistoria_0');
    generateWistoriaSprites(this);
    this.heroSprite.setTexture('npc_will').setScale(this.playerScale);
    this.partnerSprite.setTexture('spr_elaina').setScale(0.44).setVisible(true);
    this.partner2Sprite.setTexture('npc_elfaria').setScale(0.42).setVisible(true);
    this.haloSprite.setTint(0x38bdf8);

    this.wireActions();
    subBridge.actions = {
      ...subBridge.actions,
      campChoose: (idx: number) => this.chooseCamp(idx),
      switchHero: () => this.cycleEnchant(),
      castE: () => this.castEBladeFlash(),
      castR: () => this.castRAwaken(),
      castUlt: () => this.castCUlt(),
      castAssist1: () => this.castAssistPartner(),
      castAssist2: () => this.castAssistElfaria(),
      setGuard: (h: boolean) => { this.touchGuard = h; },
      holdFormKey: (h: boolean) => { this.touchGuard = h; },
    };

    subBridge.notify({ active: true, game: 'wistoria' });
    bridge.notify({ activeGame: 'wistoria' });
    this.launchRun(true);
  }

  protected cleanupScene() {
    super.cleanupScene();
    if (this.partnerSprite) this.partnerSprite.setVisible(false);
    if (this.partner2Sprite) this.partner2Sprite.setVisible(false);
  }

  protected resetRun() {
    this.maxHp = 118; this.hp = 118;
    this.maxMp = 100; this.mp = 55; // MP 在魔剑登塔中代表「魔剑承载魔力」
    this.maxShieldHp = 40; this.shieldHp = 40;
    this.level = 1; this.xp = 0; this.xpNext = 28;
    this.gold = 0; this.kills = 0; this.runTime = 0;
    this.levels = {};
    this.resonance = 20;
    this.partnerIdx = 0;
    this.swordEl = null; this.infusionT = 0;
    this.guardNow = false; this.prevGuard = false; this.guardHoldT = 99; this.touchGuard = false;
    this.parryWindowBonus = 0; this.guardDmgMult = 0.22; this.parryDmgMult = 1; this.loadMult = 1;
    this.dmgMult = 1; this.slashHaste = 1; this.waveCountBonus = 0; this.wavePierceBonus = 0;
    this.ultGainMult = 1; this.ultDmgMult = 1; this.primeMaxDur = 8.5; this.primeCdMult = 1;
    this.lifestealOnKill = 0; this.skillEdBonus = 0;
    this.fireT = 0.2; this.comboStep = 0; this.slashFlashT = 0; this.parryFxCd = 0; this.reactionLabelCd = 0;
    this.primeT = 0; this.ultAnimT = 0; this.ultFinaleDone = false;
    this.parryCount = 0; this.cutBulletsTotal = 0; this.reactionCount = 0; this.swordTier = 1;
    this.slashFx = []; this.hazards = []; this.chains = []; this.auras.clear(); this.bossEnraged = false;
    this.vortex = { active: false, x: 0, y: 0, t: 0, maxT: 4.2, shootT: 0.5, tickT: 0 };
    this.campOpts = [];
    this.cds = {};
    this.heroSprite.setTexture('npc_will').setScale(this.playerScale);
  }

  protected stageInfo(idx: number) {
    if (idx === 0) return { title: '塔下层 · 雷瑟斯提亚回廊', sub: '「不会魔法又如何？只要剑还在手里，就没有斩不开的门。」', objective: '以剑弹反魔导傀儡的魔弹，杀出一条登塔之路', killTarget: 30, floor: 'floor_wistoria_0', music: 'field' as const };
    if (idx === 1) return { title: '试炼场 · 雷帝教授的考试', sub: '「让我看看，不会魔法的剑士，能不能接下老夫的雷霆！」', objective: '击破雷帝亲卫队，接受艾德沃教授的雷霆试炼', killTarget: 20, floor: 'floor_wistoria_1', music: 'sao' as const };
    return { title: '苍穹之塔顶 · 虚假之天', sub: '「天的彼端，她还在等我。」', objective: '斩破深渊魔剑士防线，粉碎虚假之天的守关魔神', killTarget: 24, floor: 'floor_wistoria_2', music: 'boss' as const };
  }

  protected stageMobPool(): { kind: string; w: number }[] {
    if (this.actIndex === 0) return [{ kind: 'ene_rival_mage', w: 5 }, { kind: 'ene_skel', w: 4 }, { kind: 'ene_garg', w: 3 }, { kind: 'ene_puppet', w: 2 }];
    if (this.actIndex === 1) return [{ kind: 'ene_rival_mage', w: 4 }, { kind: 'ene_puppet', w: 4 }, { kind: 'ene_garg', w: 3 }, { kind: 'ene_serpent', w: 2 }];
    return [{ kind: 'ene_skel', w: 4 }, { kind: 'ene_serpent', w: 4 }, { kind: 'ene_rival_mage', w: 4 }, { kind: 'ene_puppet', w: 3 }];
  }

  // ---------------- Story & Camps ----------------
  protected storySlidesData() {
    return [
      {
        image: assetUrl('art/wistoria_key.jpg'),
        title: '杖与剑的魔剑谭 · 魔剑登塔（同人联动特别篇）',
        subtitle: 'WISTORIA · 威尔 × 伊蕾娜 × 芙莉莲 × 爱尔法莉亚',
        lines: [
          ln('nar', '雷瑟斯提亚魔法学院。这里是培育魔导师的至高学府，而在星空之上，直插云霄的「梅赛德斯·考利斯」高塔，是所有魔导师毕生憧憬的顶点。'),
          ln('will', '在这个人人以魔法为尊的世界，我偏偏是个连一点魔力都用不出来的「无能者」。但就算挥不动法杖……我的剑，一样能斩断通往塔顶的阻碍！', 'will'),
          ln('elaina', '哎呀，真是稀奇。在魔女之旅的边界，竟然撞见一位完全不会魔法、却拿着剑硬劈魔弹的少年。……要不要让旅途变得更热闹一点？', 'elaina'),
          ln('frieren', '斩开魔法，而不是闪避魔法。不错的直觉。看好了，小子——魔法打不中人的时候，也有另一种用法。', 'frieren'),
          ln('nar', '就在双魔女的魔法与威尔的剑光交汇的一瞬，高塔深处传来冰晶碎裂的轻响。那位盘踞塔顶的「冰之魔女」，似乎察觉到了阔别多年的气息。'),
          ln('will', '这个气息……是爱尔法莉亚？！等我。这一次，我不会再只在台下仰望你的背影了。', 'will'),
          ln('nar', '操作提示：左键按住或自动挥剑连斩；按住 F / 右键进入剑脊弹反（前 0.32 秒受击触发完美弹反！）；挥剑可直接斩碎魔弹并「承载」其元素；Q 切换伊蕾娜/芙莉莲/爱尔法莉亚附魔；E 魔剑一闪、R 魔剑觉醒、C 星霜合体奥义！'),
        ],
      },
    ];
  }

  protected nextStageTransition() {
    const nextIdx = this.actIndex + 1;
    const slides = nextIdx === 1 ? [{
      image: assetUrl('art/wistoria_thunder.jpg'),
      title: '雷帝教授的试炼', subtitle: 'TRIAL OF THE THUNDER EMPEROR · 艾德沃',
      lines: [
        ln('ed', '威尔·塞尔福特……老夫教过那么多天才，唯独你这个小子，连最基础的火球都搓不出来，却敢拿把铁剑站在我的雷枪前面？', 'edwalth'),
        ln('will', '艾德沃老师！您说过，魔法的顶端是「想象力」。那我的想象里——就算是雷霆，也能被剑斩断！', 'will'),
        ln('frieren', '金色的雷枪很适合拿来练弹反呢。小子，别眨眼，把所有射向你的雷光都收下吧。', 'frieren'),
        ln('nar', '试炼规则：艾德沃的雷枪与落雷范围极广！按住 F / 右键举剑，在雷枪临身瞬间进入「完美弹反」，金色雷枪将化为你的专属贯穿剑枪！'),
      ] as StoryLine[],
    }] : [{
      image: assetUrl('art/wistoria_elfaria.jpg'),
      title: '虚假之天 · 冰之魔女的等待', subtitle: 'TOP OF THE SPIRE · 爱尔法莉亚',
      lines: [
        ln('elf', '威尔……真的是你。从十二岁那年在窗边立下「一起去看塔外的天空」的约定开始，我就一直在塔顶看着你。', 'elfaria'),
        ln('elf', '但是通往「天空彼端」的门后，盘踞着吞噬魔力的深渊魔剑皇——阿兹达哈卡。它没有自己的魔法，只会把闯入者的魔法连同灵魂一起扭曲。', 'elfaria'),
        ln('will', '把别人的魔法扭曲……？那正好。我什么魔力都没有，但我可以把伙伴的魔法装在我的剑上！', 'will'),
        ln('elaina', '说得好！那就让我们三位「魔法使」，做你剑上最锋利的风、雷与霜吧。', 'elaina'),
      ] as StoryLine[],
    }];
    this.storyQueue = slides;
    this.storyIdx = 0; this.storyLine = 0;
    this.storyAfter = 'next_stage';
    this.pendingStage = nextIdx;
    this.phase = 'cutscene';
    this.audio.sfx('ui');
    subBridge.notify({ phase: 'cutscene', storySlides: this.storyQueue, storyIndex: 0, storyLineIdx: 0, storyContext: 'stage' });
  }

  protected advanceStage() {
    if (this.phase === 'playing' && this.actIndex === 0) { this.openCampFor(0); return; }
    if (this.phase === 'playing' && this.actIndex === 1) { this.openCampFor(1); return; }
    super.advanceStage();
  }

  private openCampFor(idx: number) {
    this.campOpts = [];
    const data = this.buildCamp(idx);
    this.enterCamp({ ...data, options: this.campOpts });
  }

  protected campSlidesData() {
    const data = this.buildCamp(Math.min(1, this.actIndex));
    return { ...data, options: this.campOpts };
  }

  private buildCamp(idx: number) {
    if (idx === 0) {
      this.campOpts = [
        { label: '威尔闭关磨剑 ·「极意剑脊」', desc: '威尔用磨刀石细细擦拭剑脊上的每一道缺口。挥剑的频率与弹反直觉同步提升。', effectText: '完美弹反窗口 +0.08s，挥剑攻速 +15%，剑伤 +12%', apply: () => { this.parryWindowBonus += 0.08; this.slashHaste *= 1.15; this.dmgMult *= 1.12; } },
        { label: '伊蕾娜的魔法下午茶与风之附魔', desc: '伊蕾娜变出一桌红茶与三明治，指尖的风元素缠绕上剑刃，吹散了剑上的铁锈。', effectText: '剑刃常驻风附魔，最大生命 +30 回满，移速 +10%', apply: () => { this.swordEl = 'anemo'; this.infusionT = 999; this.maxHp += 30; this.hp = this.maxHp; this.levels['wind_partner'] = (this.levels['wind_partner'] || 0) + 1; } },
        { label: '芙莉莲的「魔力承载」理论课', desc: '芙莉莲拿起威尔的剑端详片刻，用指腹在剑脊上画下一道微型魔力回路。', effectText: '魔剑承载上限 +40，承载魔力立即回满，剑气穿透 +2', apply: () => { this.maxMp += 40; this.mp = this.maxMp; this.wavePierceBonus += 2; this.levels['zolt_infuse'] = (this.levels['zolt_infuse'] || 0) + 1; } },
      ];
      return {
        title: '高塔露台 · 晚风与烤面包', eyebrow: '高塔营地 01 · 魔剑整备', image: assetUrl('art/wistoria_key.jpg'),
        lines: [
          { speaker: 'elaina', name: C.elaina.name, color: C.elaina.color, text: '辛苦啦，无魔法的剑士先生。说起来，你的剑刚刚把芙莉莲射出去的魔弹直接劈成了两半哦？连我都吓了一跳呢。' },
          { speaker: 'frieren', name: C.frieren.name, color: C.frieren.color, text: '不是劈成两半，是剑脊接住了魔力的流动，再把它引走了。……很像古代剑圣的「受流」，但更原始，也更纯粹。' },
          { speaker: 'will', name: C.will.name, color: C.will.color, text: '从小我就没法储存魔力，所以习惯了在魔力碰到身体前，先用剑把它拨开。……两位魔法使小姐，前面有股很强的雷电气息。' },
          { speaker: 'elaina', name: C.elaina.name, color: C.elaina.color, text: '那就趁这点时间选一项整备吧。下一关守门的，听说是这座学院里脾气最火爆的雷帝教授哦？' },
        ],
      };
    }
    this.campOpts = [
      { label: '艾德沃的雷枪赠礼 ·「雷帝剑魂」', desc: '艾德沃将一柄凝缩雷枪递给威尔：「拿去！让塔顶那些老古董看看老夫的雷是怎么用的！」', effectText: '魔剑铭刻 +2 阶，雷剑气额外弹射，全伤害 +18%', apply: () => { this.swordTier = Math.min(9, this.swordTier + 2); this.dmgMult *= 1.18; this.levels['zolt_infuse'] = (this.levels['zolt_infuse'] || 0) + 2; } },
      { label: '爱尔法莉亚的「冰晶冠冕」祝福', desc: '冰之魔女轻轻抬手，冰蓝色的王冠虚影落在威尔头顶，化作剑柄上一颗永不融化的冰晶。', effectText: '最大生命 +45 并回满，获得冰之护盾，暴击率 +10%', apply: () => { this.maxHp += 45; this.hp = this.maxHp; this.shieldHp = this.maxShieldHp = 90; this.levels['frost_infuse'] = (this.levels['frost_infuse'] || 0) + 2; } },
      { label: '双魔女特训 ·「星霜共鸣极限」', desc: '伊蕾娜的风、芙莉莲的雷与威尔的剑意达成三方共鸣。剑身隐隐发出龙吟般的轻鸣。', effectText: 'R 魔剑觉醒持续 +3 秒，C 合体奥义充能 +60% 且伤害 +35%', apply: () => { this.primeMaxDur += 3; this.resonance = Math.min(100, this.resonance + 60); this.ultDmgMult *= 1.35; } },
    ];
    return {
      title: '塔顶星阶 · 冰之魔女的诺言', eyebrow: '高塔营地 02 · 最终决战前', image: assetUrl('art/wistoria_elfaria.jpg'),
      lines: [
        { speaker: 'edwalth', name: C.ed.name, color: C.ed.color, text: '哈哈哈！好剑！老夫教了半辈子雷魔法，今天居然被自己的学生用剑把雷枪劈了回来！威尔，上面那位冰姬可比我难对付得多——不，她现在只会站在你那边。' },
        { speaker: 'elfaria', name: C.elf.name, color: C.elf.color, text: '（通讯水晶里传来少女清冷却微微发颤的声音）威尔，再往上三层就是「虚假之天」的边界。阿兹达哈卡已经醒了。' },
        { speaker: 'elfaria', name: C.elf.name, color: C.elf.color, text: '十二年前你说，等你上了塔，要带我去看真正的星空。……我在上面等你。一步都不会离开。' },
        { speaker: 'will', name: C.will.name, color: C.will.color, text: '嗯。风、雷、冰都在我的剑上了。爱尔法莉亚——还有双魔女的大家，跟我一起，把那片虚假的天斩开！' },
      ],
    };
  }

  private chooseCamp(idx: number) {
    if (this.phase !== 'camp' || !this.campOpts[idx]) return;
    const opt = this.campOpts[idx];
    if (!opt) return;
    opt.apply();
    this.audio.sfx('special');
    super.advanceStage();
  }

  private triggerWistoriaEnding() {
    this.clearBulletsAndEnemies();
    this.phase = 'cutscene';
    this.audio.setMusic('field');
    this.storyQueue = [{
      image: assetUrl('art/wistoria_key.jpg'),
      title: '大结局 · 斩开虚假之天，共赴星空', subtitle: 'MAGIC SWORD ASCENDANT · 魔剑登塔',
      lines: [
        ln('nar', '阿兹达哈卡的六柄魔剑翼寸寸崩裂！威尔最后一剑贯穿了「虚假之天」的魔力穹顶，紫色的天幕如同碎玻璃般剥落——露出了高塔之上，那片真正的、繁星璀璨的夜空。'),
        ln('will', '看到了吗……爱尔法莉亚。这就是塔外面的星空。不借任何魔法的光，它自己就在那里亮着。', 'will'),
        ln('elf', '（冰之魔女赤着脚跑下冰阶，一头撞进剑士怀里，眼泪比雪花先一步落下）太慢了，威尔……这次，你终于追上我了。', 'elfaria'),
        ln('elaina', '真是的，害我们跑了一趟塔顶吃狗粮。不过嘛——能用剑斩开苍穹的故事，值得写进我的游记里哦！', 'elaina'),
        ln('frieren', '一千年的岁月里，挥魔法的人很多，把魔法「装回剑里」的人很少。威尔，下次旅途再见。', 'frieren'),
        ln('nar', '（杖与剑特别篇 · 完。幻界书库典藏新增《魔剑登塔》三幅纪念画卷与角色图鉴。）'),
      ] as StoryLine[],
    }];
    this.storyIdx = 0; this.storyLine = 0;
    this.storyAfter = 'victory';
    subBridge.notify({ phase: 'cutscene', storySlides: this.storyQueue, storyIndex: 0, storyLineIdx: 0, storyContext: 'ending' });
  }

  // ---------------- Input & Stats ----------------
  protected moveSpeedNow(): number {
    let m = 292 * (this.levels['slash_haste'] ? 1 + (this.levels['slash_haste'] || 0) * 0.08 : 1);
    if (this.primeT > 0) m *= 1.18;
    if (this.guardNow) m *= 0.86;
    return m;
  }

  protected playerRadius(): number { return 21; }
  protected critChance(): number { return 0.1 + (this.levels['frost_infuse'] || 0) * 0.06 + (this.primeT > 0 ? 0.12 : 0); }

  protected handleInput() {
    if (this.justPressed.has('Space') || this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) this.tryDash();
    if (this.justPressed.has('KeyQ') || this.justPressed.has('Tab')) this.cycleEnchant();
    if (this.justPressed.has('KeyE')) this.castEBladeFlash();
    if (this.justPressed.has('KeyR')) this.castRAwaken();
    if (this.justPressed.has('KeyC')) this.castCUlt();
    if (this.justPressed.has('Digit1')) this.castAssistPartner();
    if (this.justPressed.has('Digit2')) this.castAssistElfaria();
  }

  private currentPartner() { return PARTNERS[this.partnerIdx % PARTNERS.length] || PARTNERS[0]!; }

  private cycleEnchant() {
    if (this.phase !== 'playing') return;
    this.partnerIdx = (this.partnerIdx + 1) % PARTNERS.length;
    const p = this.currentPartner();
    this.swordEl = p.el;
    this.infusionT = 14;
    this.audio.sfx('switch');
    this.flash(p.hex, 0.18);
    this.burst(this.px, this.py, 24, p.hex, 240, 0.55, 0.42);

    if (p.id === 'elaina') {
      // Wind vortex pull + slash
      for (const e of this.enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < 320 && d > 40 && !e.isBoss) { e.x += ((this.px - e.x) / d) * 70; e.y += ((this.py - e.y) / d) * 70; }
      }
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        this.spawnSwordWave(this.px, this.py, a, 420, 24 * this.dmgMult, 'anemo', 2, 1.1);
      }
    } else if (p.id === 'frieren') {
      // Instant Zoltraak beam fan
      for (let k = -1; k <= 1; k++) {
        this.spawnSwordWave(this.px, this.py - 8, this.aimAngle + k * 0.12, 900, 42 * this.dmgMult, 'electro', 6, 2.2);
      }
    } else {
      // Elfaria frost nova
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (Math.hypot(e.x - this.px, e.y - this.py) < 250 + e.r) {
          e.slowT = 3.5;
          if (!e.isBoss) e.stunT = Math.max(e.stunT, 1.1);
          this.damageEnemy(e, 28 * this.dmgMult, 'frost_switch', true);
        }
      }
      this.slashFx.push({ x: this.px, y: this.py, a: 0, r: 230, arc: Math.PI, life: 0.45, maxLife: 0.45, color: 0x67e8f9, heavy: true });
    }
    this.spawnText(this.px, this.py - 64, `魔剑附魔：${p.name} · ${ELEMENTS[p.el].name}`, p.color, 23);
    this.haloSprite.setTint(p.hex);
    this.updateHeroTexture();
    this.syncHud(true);
  }

  private updateHeroTexture() {
    const el = this.swordEl;
    const key = el === 'anemo' ? 'npc_will_anemo' : el === 'electro' ? 'npc_will_electro' : el === 'cryo' ? 'npc_will_cryo' : 'npc_will';
    if (this.heroSprite.texture.key !== key) this.heroSprite.setTexture(key);
    const tint = el ? ELEMENTS[el].hex : (this.primeT > 0 ? 0xfbbf24 : 0x60a5fa);
    this.haloSprite.setTint(tint);
  }

  // ---------------- Player Sword Core ----------------
  private spawnSwordWave(x: number, y: number, angle: number, speed: number, dmg: number, el: ElementId | null, pierce: number, scale = 1.4) {
    const b = this.spawnPB(x, y, angle, speed, dmg, {
      tex: 'pr_lance',
      r: 14 * scale,
      pierce: pierce + this.wavePierceBonus,
      life: 1.4,
      kind: el ? `sw:${el}` : 'sw:none',
      scale,
    });
    if (b) {
      const col = el ? ELEMENTS[el].hex : 0x93c5fd;
      b.sprite.setTint(col).setBlendMode(Phaser.BlendModes.ADD);
    }
    return b;
  }

  private performSlash(isManualAim: boolean) {
    const baseInterval = 0.3 / this.slashHaste / (this.primeT > 0 ? 1.65 : 1);
    this.fireT = baseInterval * (this.guardNow ? 1.45 : 1);
    this.comboStep = (this.comboStep + 1) % 3;
    const heavy = this.comboStep === 0;
    const ang = isManualAim ? this.aimAngle : (this.nearestEnemy(520) ? Math.atan2((this.nearestEnemy(520) as AEnemy).y - this.py, (this.nearestEnemy(520) as AEnemy).x - this.px) : this.faceAngle);
    this.faceAngle = ang;
    this.slashFlashT = heavy ? 0.2 : 0.14;

    const p = this.currentPartner();
    const el = this.swordEl || (this.primeT > 0 ? p.el : null);
    const col = el ? ELEMENTS[el].hex : 0xe2e8f0;
    const radius = (heavy ? 158 : 136) * (this.primeT > 0 ? 1.3 : 1) + (this.levels['prime_extend'] || 0) * 4;
    const arcHalf = heavy ? 1.75 : 1.2;

    this.slashFx.push({ x: this.px, y: this.py - 8, a: ang, r: radius, arc: arcHalf * 2, life: 0.2, maxLife: 0.2, color: col, heavy });
    this.audio.sfx('slash');

    // Melee arc damage + slight step-in lunge for sword feel
    for (const e of this.enemies) {
      if (!e.active) continue;
      const dx = e.x - this.px, dy = e.y - (this.py - 8);
      const d = Math.hypot(dx, dy);
      if (d < radius + e.r && absAngleDiff(Math.atan2(dy, dx), ang) < arcHalf) {
        const raw = (heavy ? 38 : 26) * this.dmgMult * (this.primeT > 0 ? 1.3 : 1);
        this.meleeHitWithElement(e, raw, el, heavy);
      }
    }

    // Sword wave projectiles (wave 3 always fires waves, prime fires every swing)
    const waveNum = (heavy || this.primeT > 0 ? 2 + this.waveCountBonus : (this.waveCountBonus > 0 ? this.waveCountBonus : 0)) + (this.primeT > 0 ? 1 : 0);
    for (let i = 0; i < waveNum; i++) {
      const off = waveNum === 1 ? 0 : (i - (waveNum - 1) / 2) * 0.2;
      this.spawnSwordWave(this.px + Math.cos(ang) * 30, this.py - 8 + Math.sin(ang) * 30, ang + off, 680, (22 + this.level * 2) * this.dmgMult * (this.primeT > 0 ? 1.25 : 1), el, heavy ? 3 : 1, heavy ? 1.65 : 1.2);
    }
  }

  private meleeHitWithElement(e: AEnemy, rawDmg: number, el: ElementId | null, heavy: boolean) {
    if (el) {
      // Apply elemental infusion & reaction
      this.applyReactionToTarget(e, el, rawDmg * 0.6, heavy);
    }
    if (el === 'cryo') e.slowT = Math.max(e.slowT, 1.8);
    const shatterBonus = e.stunT > 0 && el === 'electro' ? 1.15 : 1;
    this.damageEnemy(e, rawDmg * shatterBonus, 'melee_sword', this.primeT > 0 || heavy);
    if (e.active && !e.isBoss && heavy) {
      const dx = e.x - this.px, dy = e.y - this.py;
      const d = Math.max(1, Math.hypot(dx, dy));
      e.x += (dx / d) * 18; e.y += (dy / d) * 18;
    }
  }

  protected onPlayerBulletHit(e: AEnemy, b: ABullet) {
    if (b.kind.startsWith('sw:')) {
      const elStr = b.kind.slice(3);
      const el = elStr !== 'none' ? (elStr as ElementId) : null;
      if (el) {
        this.applyReactionToTarget(e, el, b.dmg * 0.75, false);
        if (el === 'cryo') e.slowT = Math.max(e.slowT, 1.6);
      }
      if (this.mp < this.maxMp) this.mp = Math.min(this.maxMp, this.mp + 1.2 * this.loadMult);
    } else if (b.kind === 'parry') {
      // Parry lance applies current sword element + stuns
      const el = this.swordEl;
      if (el) this.applyReactionToTarget(e, el, b.dmg * 0.6, true);
      e.stunT = Math.max(e.stunT, e.isBoss ? 0.22 : 1.1);
      e.slowT = Math.max(e.slowT, 2);
    } else if (b.kind.startsWith('assist:')) {
      const elStr = b.kind.slice(7);
      if (elStr) {
        const el = elStr as ElementId;
        this.applyReactionToTarget(e, el, b.dmg, false);
        if (el === 'cryo') { e.slowT = Math.max(e.slowT, 2.5); if (!e.isBoss) e.stunT = Math.max(e.stunT, 0.6); }
      }
    }
  }

  private applyReactionToTarget(e: AEnemy, incoming: ElementId, bonusBase: number, heavy: boolean) {
    const prev = this.auras.get(e.uid);
    const prevEl = prev && prev.until > this.runTime ? prev.el : null;
    const rx = reactionBetween(prevEl, incoming);
    if (rx) {
      this.applyReactionEffect(e, rx, bonusBase, incoming, prevEl, heavy);
      this.auras.set(e.uid, { el: incoming, until: this.runTime + 6 });
      this.reactionCount++;
      this.resonance = Math.min(100, this.resonance + 2.8 * this.ultGainMult);
    } else {
      this.auras.set(e.uid, { el: incoming, until: this.runTime + 6 });
    }
  }

  private applyReactionEffect(target: AEnemy, rx: ReactionInfo, bonusBase: number, incoming: ElementId, auraEl: ElementId | null, heavy: boolean) {
    const multPower = 1 + this.level * 0.04;
    let bonusDmg = (rx.power + bonusBase * Math.max(0, rx.mult - 1)) * multPower;
    if (rx.kind === '剧变') bonusDmg = (rx.power + bonusBase * 0.5) * multPower;
    if (bonusDmg > 1) this.damageEnemy(target, bonusDmg, 'rx', true, false);
    if (this.reactionLabelCd <= 0) {
      this.reactionLabelCd = 0.22;
      this.spawnText(target.x, target.y - target.r - 34, `${rx.name}`, rx.color, 20);
    }

    switch (rx.effect) {
      case 'overload': {
        this.burst(target.x, target.y, 22, 0xf97316, 290, 0.5, 0.45);
        this.cameras.main.shake(140, 0.007);
        for (const e of this.enemies) {
          if (!e.active || e === target) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) < 145 + e.r) {
            this.damageEnemy(e, 30 * multPower * this.dmgMult, 'rx_overload', true);
            if (!e.isBoss) {
              const dx = e.x - target.x, dy = e.y - target.y, d = Math.max(1, Math.hypot(dx, dy));
              e.x += (dx / d) * 46; e.y += (dy / d) * 46;
            }
          }
        }
        break;
      }
      case 'superconduct': {
        this.burst(target.x, target.y, 20, 0x67e8f9, 260, 0.55, 0.42);
        for (const e of this.enemies) {
          if (!e.active || e === target) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) < 165 + e.r) {
            e.slowT = Math.max(e.slowT, 3);
            this.damageEnemy(e, 26 * multPower * this.dmgMult, 'rx_sc', true);
          }
        }
        break;
      }
      case 'electro': {
        let count = 0;
        for (const e of this.enemies) {
          if (!e.active || e === target) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) < 270) {
            this.chains.push({ x1: target.x, y1: target.y, x2: e.x, y2: e.y, life: 0.28, color: 0xc084fc });
            this.damageEnemy(e, (24 + this.level * 2) * this.dmgMult, 'rx_chain', true);
            if (++count >= 4) break;
          }
        }
        break;
      }
      case 'swirl': {
        const spreadEl = (rx.id.startsWith('swirl_') ? rx.id.slice(6) : 'anemo') as ElementId;
        let count = 0;
        for (const e of this.enemies) {
          if (!e.active || e === target) continue;
          const d = Math.hypot(e.x - target.x, e.y - target.y);
          if (d < 230) {
            this.auras.set(e.uid, { el: spreadEl, until: this.runTime + 5 });
            this.burst(e.x, e.y, 4, 0x5eead4, 120, 0.3, 0.3);
            if (count++ < 3) this.damageEnemy(e, 22 * this.dmgMult, 'rx_swirl', true);
          }
        }
        break;
      }
      case 'freeze': {
        target.slowT = Math.max(target.slowT, target.isBoss ? 2.6 : 3.2);
        if (!target.isBoss) target.stunT = Math.max(target.stunT, 1.5);
        this.burst(target.x, target.y, 12, 0xa5f3fc, 140, 0.6, 0.36);
        break;
      }
      case 'crystal': {
        this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 16);
        this.burst(this.px, this.py, 10, 0xfde047, 160, 0.4, 0.35);
        break;
      }
      case 'burn': {
        target.burnT = Math.max(target.burnT, 4);
        target.burnTick = 0.2;
        break;
      }
      case 'bloom': {
        for (let i = 0; i < 3; i++) {
          this.spawnPB(target.x, target.y, (Math.PI * 2 * i) / 3, 360, 28 * this.dmgMult, { tex: 'pr_gem', r: 11, homing: 6, life: 3, kind: 'bloom_seed', scale: 0.8 });
        }
        break;
      }
      case 'quicken': default: {
        if (heavy && rx.kind === '增幅') this.burst(target.x, target.y, 10, rx.hex, 180, 0.35, 0.32);
        break;
      }
    }
    void auraEl; void incoming;
  }

  private triggerBladeElementBurst(x: number, y: number, elA: ElementId, elB: ElementId) {
    const rx = reactionBetween(elA, elB) || reactionBetween(elB, elA);
    if (!rx) return;
    const label = `剑载·${rx.name}`;
    if (this.reactionLabelCd <= 0) { this.reactionLabelCd = 0.25; this.spawnText(x, y - 26, label, rx.color, 19); }
    this.burst(x, y, 16, rx.hex, 240, 0.45, 0.38);
    const radius = rx.effect === 'overload' ? 185 : 145;
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (Math.hypot(e.x - x, e.y - y) < radius + e.r) {
        this.damageEnemy(e, (rx.power + 34) * this.dmgMult, 'blade_rx', true);
        if (rx.effect === 'freeze' && !e.isBoss) e.stunT = Math.max(e.stunT, 1.2);
        if (rx.effect === 'superconduct' || rx.effect === 'freeze') e.slowT = Math.max(e.slowT, 2.5);
        if (rx.effect === 'swirl') {
          const spread = rx.id.startsWith('swirl_') ? (rx.id.slice(6) as ElementId) : elB;
          this.auras.set(e.uid, { el: spread, until: this.runTime + 5 });
        }
      }
    }
    // Element burst also vaporizes nearby enemy bullets (chain deflection!)
    for (const b of this.eBullets) {
      if (b.active && Math.hypot(b.x - x, b.y - y) < radius * 0.85) {
        b.active = false; b.sprite.setVisible(false);
        this.cutBulletsTotal++;
      }
    }
    this.reactionCount++;
  }

  private isParryWindow(): boolean {
    return this.guardNow && this.guardHoldT <= 0.32 + this.parryWindowBonus;
  }

  private triggerPerfectParry(x: number, y: number, fromVx = 0, fromVy = 0) {
    this.parryCount++;
    this.cutBulletsTotal++;
    this.mp = Math.min(this.maxMp, this.mp + 11 * this.loadMult);
    this.resonance = Math.min(100, this.resonance + 5.5 * this.ultGainMult);
    this.parryFxCd = Math.max(this.parryFxCd, 0.09);
    this.hitStopT = Math.max(this.hitStopT, 0.045);

    this.audio.sfx('parry');
    this.burst(x, y, 24, 0xfde047, 340, 0.5, 0.44);
    this.burst(x, y, 10, 0xffffff, 220, 0.3, 0.32);
    this.slashFx.push({ x: this.px, y: this.py - 8, a: this.faceAngle, r: 165, arc: Math.PI * 1.4, life: 0.26, maxLife: 0.26, color: 0xfde047, heavy: true });
    if (this.parryCount % 4 === 1) this.spawnText(this.px, this.py - 72, '极意弹反！', '#fde047', 26);

    // Reflect homing golden lances toward threats
    const targets: AEnemy[] = [];
    for (const e of this.enemies) {
      if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 850) targets.push(e);
    }
    targets.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
    const dmg = (58 + this.level * 5) * this.dmgMult * this.parryDmgMult;
    for (let i = 0; i < 2; i++) {
      const t = targets[i % Math.max(1, targets.length)];
      let ang = t ? Math.atan2(t.y - y, t.x - x) : Math.atan2(-fromVy, -fromVx);
      if (!Number.isFinite(ang) || (fromVx === 0 && fromVy === 0)) ang = this.faceAngle;
      ang += (i - 0.5) * 0.22;
      const b = this.spawnPB(x, y, ang, 780, dmg, { tex: 'pr_lance_gold', r: 15, pierce: 2, life: 2.6, kind: 'parry', homing: 4.2, scale: 1.2 });
      if (b) b.sprite.setBlendMode(Phaser.BlendModes.ADD);
    }
  }

  protected onEnemyBulletHitPlayer(b: ABullet): boolean {
    const ebEl = this.ebElement(b);
    if (this.isParryWindow() || (this.guardNow && this.guardHoldT <= 0.37 + this.parryWindowBonus)) {
      this.triggerPerfectParry(b.x, b.y, b.vx, b.vy);
      if (ebEl && this.swordEl && this.swordEl !== ebEl) this.triggerBladeElementBurst(b.x, b.y, this.swordEl, ebEl);
      return true;
    }
    if (this.guardNow) {
      // Guarded hit: heavy damage reduction + still cuts/loads a bit of magic
      this.mp = Math.min(this.maxMp, this.mp + 4 * this.loadMult);
      this.hurtPlayerBase(b.dmg * this.guardDmgMult, b.x, b.y);
      this.burst(b.x, b.y, 6, 0x93c5fd, 140, 0.25, 0.3);
      return true;
    }
    this.hurtPlayerBase(b.dmg, b.x, b.y);
    return true;
  }

  protected onEnemyContact(e: AEnemy) {
    if (this.isParryWindow()) {
      this.triggerPerfectParry(e.x, e.y, e.x - this.px, e.y - this.py);
      e.stunT = Math.max(e.stunT, e.isBoss ? 0.5 : 1.8);
      this.damageEnemy(e, 55 * this.dmgMult * this.parryDmgMult, 'melee_parry', true);
      return;
    }
    if (this.guardNow) {
      this.hurtPlayerBase(e.dmg * this.guardDmgMult * 1.2, e.x, e.y);
      e.stunT = Math.max(e.stunT, e.isBoss ? 0 : 0.4);
      return;
    }
    this.hurtPlayerBase(e.dmg, e.x, e.y);
  }

  private ebElement(b: ABullet): ElementId | null {
    if (!b.kind.startsWith('eb:')) return null;
    const s = b.kind.slice(3) as ElementId;
    return ELEMENTS[s] ? s : null;
  }

  private cutBulletsInArc() {
    const guardRadius = 152;
    const slashRadius = (this.slashFlashT > 0 ? (this.comboStep === 0 ? 138 : 122) : 0) * (this.primeT > 0 ? 1.28 : 1);
    if (!this.guardNow && slashRadius <= 0) return;

    for (const b of this.eBullets) {
      if (!b.active) continue;
      const dx = b.x - this.px, dy = b.y - (this.py - 10);
      const d = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const inGuard = this.guardNow && ((d < guardRadius + b.r && absAngleDiff(ang, this.faceAngle) < 1.85) || d < 88 + b.r);
      const inSlash = slashRadius > 0 && d < slashRadius + b.r && absAngleDiff(ang, this.faceAngle) < (this.comboStep === 0 ? 1.15 : 0.85);
      if (!inGuard && !inSlash) continue;

      const ebEl = this.ebElement(b);
      const perfect = this.isParryWindow() && this.parryFxCd <= 0.03;
      const bx = b.x, by = b.y, bvx = b.vx, bvy = b.vy;
      b.active = false; b.sprite.setVisible(false);
      this.cutBulletsTotal++;

      if (perfect) {
        this.triggerPerfectParry(bx, by, bvx, bvy);
      } else {
        this.mp = Math.min(this.maxMp, this.mp + (this.guardNow ? 7 : 5.5) * this.loadMult);
        this.resonance = Math.min(100, this.resonance + 1.8 * this.ultGainMult);
        this.burst(bx, by, 6, ebEl ? (EB_TINT[ebEl] || 0xffffff) : 0xe2e8f0, 150, 0.3, 0.3);
        if (this.frameCount % 3 === 0) this.audio.sfx('hit');
        // Occasional counter slash on normal deflect
        if (this.rng() < 0.45) {
          const t = this.nearestEnemy(620, bx, by);
          const a = t ? Math.atan2(t.y - by, t.x - bx) : Math.atan2(bvy, bvx) + Math.PI;
          const cb = this.spawnPB(bx, by, a, 680, 28 * this.dmgMult * this.parryDmgMult, { tex: 'pr_lance_gold', r: 11, pierce: 1, life: 1.6, kind: 'parry_weak', scale: 0.85 });
          if (cb) cb.sprite.setBlendMode(Phaser.BlendModes.ADD);
        }
      }

      // 魔剑承载：无主动附魔时，剑刃装填斩碎魔弹的元素；有主动附魔时，不同元素直接触发剑上反应！
      if (ebEl) {
        if (this.swordEl && this.swordEl !== ebEl) {
          this.triggerBladeElementBurst(bx, by, this.swordEl, ebEl);
        }
        if (this.infusionT <= 0) {
          this.swordEl = ebEl;
          this.updateHeroTexture();
        }
      }
    }
  }

  // ---------------- Active Skills ----------------
  private castEBladeFlash() {
    if (this.phase !== 'playing' || this.ultAnimT > 0) return;
    if (this.cd('skillE') > 0) return;
    if (this.mp < 25) {
      this.spawnText(this.px, this.py - 58, '承载魔力不足！斩碎魔弹来充能', '#93c5fd', 19);
      this.audio.sfx('ui');
      return;
    }
    const overcharge = this.mp >= 80;
    const cost = overcharge ? 40 : 25;
    this.mp = Math.max(0, this.mp - cost);
    this.setCd('skillE', Math.max(1.8, 4.5 - this.skillEdBonus));

    const ang = this.aimAngle;
    this.faceAngle = ang;
    this.px = Math.max(50, Math.min(WORLD_W - 50, this.px + Math.cos(ang) * 95));
    this.py = Math.max(60, Math.min(WORLD_H - 50, this.py + Math.sin(ang) * 95));
    this.invulnT = Math.max(this.invulnT, 0.35);
    const el = this.swordEl;
    const col = el ? ELEMENTS[el].hex : 0x93c5fd;

    this.audio.sfx('special');
    this.flash(col, 0.2);
    this.cameras.main.shake(220, 0.012);
    this.slashFx.push({ x: this.px, y: this.py - 8, a: ang, r: 210, arc: 2.8, life: 0.34, maxLife: 0.34, color: col, heavy: true });

    const waves = overcharge ? 5 : 3;
    for (let i = 0; i < waves; i++) {
      const off = (i - (waves - 1) / 2) * 0.16;
      const b = this.spawnPB(this.px, this.py - 8, ang + off, 980, (72 + this.level * 6) * this.dmgMult * (overcharge ? 1.35 : 1), {
        tex: 'pr_lance', r: 24, pierce: 12, life: 1.4, kind: el ? `sw:${el}` : 'sw:none', scale: overcharge ? 3.2 : 2.4,
      });
      if (b) { b.sprite.setTint(col).setBlendMode(Phaser.BlendModes.ADD); b.sprite.setBlendMode(Phaser.BlendModes.NORMAL); }
    }
    this.showBark('will', C.will.name, overcharge ? '承载满溢——魔剑一闪，奥义「Prism 星芒斩」！！' : '剑啊，承载这份魔法吧——魔剑一闪！', C.will.color);
    this.syncHud(true);
  }

  private castRAwaken() {
    if (this.phase !== 'playing' || this.primeT > 0 || this.ultAnimT > 0) return;
    if (this.cd('skillR') > 0) return;
    this.setCd('skillR', 14 * this.primeCdMult);
    this.primeT = this.primeMaxDur;
    if (!this.swordEl) { this.swordEl = this.currentPartner().el; this.infusionT = this.primeMaxDur + 2; }
    this.audio.sfx('ult');
    this.flash(0xfbbf24, 0.35);
    this.cameras.main.shake(360, 0.014);
    this.showBanner('魔剑觉醒 · Prime 解放', '剑身巨大化！攻速、剑气、伤害全面觉醒，自动吸附周围魔弹！', '#fbbf24');
    // Prime shockwave cuts all nearby enemy bullets into parry lances
    for (const b of this.eBullets) {
      if (b.active && Math.hypot(b.x - this.px, b.y - this.py) < 360) {
        b.active = false; b.sprite.setVisible(false);
        this.cutBulletsTotal++;
      }
    }
    for (const e of this.enemies) {
      if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 340 + e.r) {
        this.meleeHitWithElement(e, 65 * this.dmgMult, this.swordEl, true);
      }
    }
    this.burst(this.px, this.py, 40, 0xfbbf24, 320, 0.7, 0.5);
    this.updateHeroTexture();
    this.syncHud(true);
  }

  private castCUlt() {
    if (this.phase !== 'playing' || this.ultAnimT > 0) return;
    if (this.resonance < 99.5) {
      this.spawnText(this.px, this.py - 58, '星霜共鸣未满（斩弹与弹反可充能）', '#5eead4', 19);
      return;
    }
    this.resonance = 0;
    this.ultAnimT = 2.8;
    this.ultFinaleDone = false;
    this.invulnT = 3.4;
    this.guardNow = false;
    this.audio.sfx('comboWind');
    this.showBanner('合体奥义 · 星霜魔剑断空', '伊蕾娜风眼聚怪 → 芙莉莲杀人魔法轰击 → 威尔魔剑斩星！', '#5eead4');
    this.showBark('elaina', C.elaina.name, '风啊，把所有的敌人都聚成一颗星星吧——接下来交给你了，芙莉莲！', C.elaina.color);
    this.syncHud(true);
  }

  private castAssistPartner() {
    if (this.phase !== 'playing') return;
    if (this.cd('assist1') > 0) return;
    this.setCd('assist1', Math.max(5, 11 - (this.levels['ult_charge'] || 0) * 0.5));
    const p = this.currentPartner();
    this.audio.sfx(p.id === 'frieren' ? 'zolt' : p.id === 'elaina' ? 'special' : 'realm');

    if (p.id === 'elaina') {
      // Tornado field damaging & pulling over time via hazards? Use burst of homing wind stars
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const b = this.spawnPB(this.px, this.py - 8, a, 420, 38 * this.dmgMult, { tex: 'pr_star', r: 13, pierce: 2, homing: 5, life: 2.8, kind: 'assist:anemo', scale: 1.0 });
        if (b) b.sprite.setTint(0x5eead4).setBlendMode(Phaser.BlendModes.ADD);
      }
      for (const e of this.enemies) {
        if (!e.active) continue;
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < 380 && d > 60 && !e.isBoss) { e.x += ((this.px - e.x) / d) * 95; e.y += ((this.py - e.y) / d) * 95; }
      }
      this.showBark('elaina', C.elaina.name, '交给我吧！风之螺旋——星屑魔弹连射！', C.elaina.color);
    } else if (p.id === 'frieren') {
      // 3 giant Zoltraak lances toward densest direction
      for (let k = -2; k <= 2; k++) {
        const b = this.spawnPB(this.px, this.py - 8, this.aimAngle + k * 0.11, 1050, 95 * this.dmgMult, { tex: 'pr_lance', r: 24, pierce: 20, life: 1.6, kind: 'assist:electro', scale: 3.0 });
        if (b) b.sprite.setTint(0xe879f9);
      }
      this.cameras.main.shake(260, 0.01);
      this.showBark('frieren', C.frieren.name, 'Zoltraak——杀人魔法，对魔族与魔弹特化。', C.frieren.color);
    } else {
      this.castAssistElfaria(true);
      return;
    }
    this.burst(this.px, this.py, 20, p.hex, 220, 0.5, 0.4);
    this.syncHud(true);
  }

  private castAssistElfaria(shared = false) {
    if (this.phase !== 'playing') return;
    const key = shared ? 'assist2_shared' : 'assist2';
    if (this.cd('assist2') > 0) return;
    this.setCd('assist2', 14);
    void key;
    this.audio.sfx('realm');
    this.flash(0x67e8f9, 0.28);
    // Ice crystal rain from sky (hazards that hurt enemies! Mark el cryo and hostile=false by positive dmg flag? Use dedicated iceLances)
    const enemies = this.enemies.filter((e) => e.active);
    for (let i = 0; i < 12; i++) {
      const t = enemies[i % Math.max(1, enemies.length)];
      const x = t ? t.x + (this.rng() - 0.5) * 120 : this.px + (this.rng() - 0.5) * 420;
      const y = t ? t.y + (this.rng() - 0.5) * 120 : this.py - 120 + (this.rng() - 0.5) * 360;
      this.hazards.push({ x, y, r: 95, t: 0, maxT: 0.55 + i * 0.06, dmg: -1, el: 'cryo', color: 0x67e8f9, kind: 'circle', x2: 0, y2: 0 });
    }
    for (const e of enemies) {
      if (Math.hypot(e.x - this.px, e.y - this.py) < 520) {
        e.slowT = Math.max(e.slowT, 3.5);
      }
    }
    this.showBark('elfaria', C.elf.name, '极冰结界——在我的法阵里，连风都会结冰哦，威尔。', C.elf.color);
    this.syncHud(true);
  }

  // ---------------- Fixed Update ----------------
  protected onFixedGame(dt: number) {
    this.parryFxCd = Math.max(0, this.parryFxCd - dt);
    this.reactionLabelCd = Math.max(0, this.reactionLabelCd - dt);
    this.slashFlashT = Math.max(0, this.slashFlashT - dt);
    if (this.infusionT > 0 && this.infusionT < 900) {
      this.infusionT = Math.max(0, this.infusionT - dt);
      if (this.infusionT === 0) { this.swordEl = null; this.updateHeroTexture(); }
    }
    if (this.primeT > 0) {
      this.primeT = Math.max(0, this.primeT - dt);
      this.mp = Math.min(this.maxMp, this.mp + 4 * dt);
      if (this.primeT === 0) this.updateHeroTexture();
    }

    // Guard state & parry window tracking
    const wasGuard = this.guardNow;
    this.guardNow = this.heldCodes.has('KeyF') || this.rightDown || this.touchGuard;
    if (this.guardNow) {
      if (!wasGuard) { this.guardHoldT = 0; this.audio.sfx('shield'); }
      else this.guardHoldT += dt;
    } else {
      this.guardHoldT = 99;
    }
    this.prevGuard = this.guardNow;

    // C Ult cinematic sequence
    if (this.ultAnimT > 0) {
      this.ultAnimT = Math.max(0, this.ultAnimT - dt);
      this.invulnT = Math.max(this.invulnT, 0.25);
      if (this.ultAnimT > 1.85) {
        // Phase 1: Elaina wind eye pulls enemies together
        if (this.frameCount % 6 === 0) {
          this.audio.sfx('comboWind');
          for (const e of this.enemies) {
            if (!e.active || e.isBoss) continue;
            const dx = this.px - e.x, dy = this.py - 150 - e.y;
            const d = Math.max(1, Math.hypot(dx, dy));
            if (d < 700) { e.x += (dx / d) * 26; e.y += (dy / d) * 26; }
          }
        }
      } else if (this.ultAnimT > 0.85) {
        // Phase 2: Frieren Zoltraak barrage (fire once)
        if (!this.ultFinaleDone) {
          this.ultFinaleDone = true;
          this.audio.sfx('comboFire');
          this.flash(0xe879f9, 0.35);
          this.cameras.main.shake(320, 0.016);
          for (let i = -3; i <= 3; i++) {
            const b = this.spawnPB(this.px, this.py - 30, this.faceAngle + i * 0.14 - Math.PI / 2 * 0, 1100, 160 * this.dmgMult * this.ultDmgMult, { tex: 'pr_lance', r: 26, pierce: 99, life: 1.5, kind: `sw:${this.swordEl || 'electro'}`, scale: 4.2 });
            if (b) b.sprite.setTint(0xe879f9);
          }
          this.showBark('frieren', C.frieren.name, '魔法已经束缚住它们了。——Zoltraak，极天一线！', C.frieren.color);
        }
      } else {
        // Phase 3: Will final sword cleave (trigger once via ultFinaleDone flag reuse -> use hp marker / separate flag)
        if (this.ultFinaleDone) {
          this.ultFinaleDone = false;
          this.ultPhase3Done = true;
          this.audio.sfx('ult');
          this.audio.sfx('slash');
          this.flash(0xffffff, 0.65);
          this.cameras.main.shake(600, 0.03);
          this.hitStopT = 0.1;
          this.showBark('will', C.will.name, '伙伴们的魔法，我的剑全部收下了——魔剑奥义，星霜断空！！', C.will.color);
          const el = this.swordEl || 'anemo';
          for (const e of this.enemies) {
            if (!e.active) continue;
            const dmg = (340 + this.level * 26) * this.dmgMult * this.ultDmgMult;
            this.meleeHitWithElement(e, dmg, el, true);
          }
          for (let i = 0; i < 28; i++) {
            const a = (i / 28) * Math.PI * 2;
            const b = this.spawnPB(this.px, this.py - 10, a, 760, 75 * this.dmgMult, { tex: 'pr_lance_gold', r: 16, pierce: 3, homing: 4, life: 2.4, kind: 'parry', scale: 1.3 });
            if (b) b.sprite.setBlendMode(Phaser.BlendModes.ADD);
          }
          for (const b of this.eBullets) { if (b.active) { b.active = false; b.sprite.setVisible(false); } }
        }
      }
      if (this.ultAnimT <= 0) this.ultPhase3Done = false;
      this.syncHud(true);
      return;
    }

    // Auto sword attacks (melee + arc cuts); holding left mouse also swings continuously
    this.fireT -= dt;
    if (this.fireT <= 0) this.performSlash(this.pointerDown && !this.touchMode);

    // Passive cut bullets in sword arc
    this.cutBulletsInArc();

    // Prime magnet pull of distant enemy bullets into sword range? Attract slightly
    if (this.primeT > 0) {
      for (const b of this.eBullets) {
        if (!b.active) continue;
        const dx = this.px - b.x, dy = this.py - b.y;
        const d = Math.hypot(dx, dy);
        if (d < 260 && d > 50) { b.x += (dx / d) * 90 * dt; b.y += (dy / d) * 90 * dt; }
      }
    }

    // Update companions floating positions
    const p = this.currentPartner();
    this.compX += (this.px - 78 - this.compX) * Math.min(1, dt * 8);
    this.compY += (this.py - 46 + Math.sin(this.elapsed * 3) * 10 - this.compY) * Math.min(1, dt * 8);
    this.partnerSprite.setTexture(p.tex).setScale(0.42).setPosition(this.compX, this.compY).setFlipX(Math.cos(this.faceAngle) < 0).setVisible(true).setDepth(Math.round(this.compY));
    this.partner2Sprite.setTexture(p.id === 'elfaria' ? 'spr_frieren' : 'npc_elfaria').setScale(0.38).setPosition(this.px + 86, this.py - 38 + Math.cos(this.elapsed * 2.6) * 9).setFlipX(true).setAlpha(this.primeT > 0 || this.ultAnimT > 0 ? 0.95 : 0.55).setVisible(true).setDepth(Math.round(this.py - 40));

    // Slash FX & chain lifetimes
    for (let i = this.slashFx.length - 1; i >= 0; i--) {
      const s = this.slashFx[i]; if (!s) continue;
      s.life -= dt;
      if (s.life <= 0) this.slashFx.splice(i, 1);
    }
    for (let i = this.chains.length - 1; i >= 0; i--) {
      const c = this.chains[i]; if (!c) continue;
      c.life -= dt;
      if (c.life <= 0) this.chains.splice(i, 1);
    }

    // Hazards (telegraphs -> lightning / ice lance)
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i]; if (!h) continue;
      h.t += dt;
      if (h.t >= h.maxT) {
        if (h.dmg < 0) {
          // Friendly Elfaria ice lance! Damages enemies & applies cryo
          this.burst(h.x, h.y, 18, 0x67e8f9, 220, 0.5, 0.42);
          this.audio.sfx('hit');
          for (const e of this.enemies) {
            if (e.active && Math.hypot(e.x - h.x, e.y - h.y) < h.r + e.r) {
              e.slowT = Math.max(e.slowT, 3);
              this.meleeHitWithElement(e, (44 + this.level * 3) * this.dmgMult, 'cryo', true);
            }
          }
        } else {
          // Hostile lightning/sword strike
          this.burst(h.x, h.y, 22, h.color, 280, 0.55, 0.44);
          if (h.kind === 'line') {
            for (let k = 0; k <= 12; k++) {
              const t = k / 12;
              this.burst(h.x + (h.x2 - h.x) * t, h.y + (h.y2 - h.y) * t, 2, h.color, 90, 0.3, 0.4);
            }
            const dist = this.pointToSegmentDist(this.px, this.py - 8, h.x, h.y, h.x2, h.y2);
            if (dist < h.r) this.hostileStrikeHit(h.dmg);
          } else {
            if (Math.hypot(this.px - h.x, this.py - h.y) < h.r + this.playerRadius() * 0.6) this.hostileStrikeHit(h.dmg);
          }
        }
        this.hazards.splice(i, 1);
      }
    }

    // Vortex update
    if (this.vortex.active) {
      this.vortex.t -= dt;
      const vx = this.vortex.x - this.px, vy = this.vortex.y - this.py;
      const vd = Math.max(1, Math.hypot(vx, vy));
      if (vd < 440 && this.dashT <= 0) { this.px += (vx / vd) * 68 * dt; this.py += (vy / vd) * 68 * dt; }
      this.vortex.shootT -= dt;
      if (this.vortex.shootT <= 0) {
        this.vortex.shootT = 0.75;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + this.elapsed;
          this.spawnEnemyBullet(this.vortex.x, this.vortex.y, a, 210, 14, 'electro', 'pr_orb', 11, 1.0);
        }
      }
      if (this.vortex.t <= 0) this.vortex.active = false;
    }

    // Stage progression & spawning
    this.updateStageFlow(dt);
    this.updateHeroTexture();
  }

  private ultPhase3Done = false;

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 < 0.001) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private hostileStrikeHit(dmg: number) {
    if (this.isParryWindow() || this.guardHoldT < 0.12 && this.guardNow) {
      this.triggerPerfectParry(this.px + Math.cos(this.faceAngle) * 40, this.py - 10 + Math.sin(this.faceAngle) * 40, 0, -1);
      return;
    }
    if (this.guardNow) { this.hurtPlayerBase(dmg * this.guardDmgMult * 1.5, this.px, this.py - 80); return; }
    this.hurtPlayerBase(dmg, this.px, this.py - 80);
  }

  private spawnEnemyBullet(x: number, y: number, angle: number, speed: number, dmg: number, el: ElementId, tex = 'pr_orb', r = 12, scale = 1) {
    const b = this.spawnEB(x, y, angle, speed, dmg, { tex, r, life: 7, kind: `eb:${el}`, scale });
    if (b) {
      b.sprite.setTint(EB_TINT[el] || 0xc084fc);
      if (tex === 'pr_lance') b.sprite.setBlendMode(Phaser.BlendModes.ADD);
    }
    return b;
  }

  private activeEnemyCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.active) n++;
    return n;
  }

  private updateStageFlow(dt: number) {
    const info = this.stageInfo(this.actIndex);
    if (!this.bossSpawnedStage) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = this.actIndex === 0 ? 1.05 : 1.2;
        if (this.activeEnemyCount() < 46) {
          this.spawnFromPool();
          if (this.actIndex >= 1 && this.activeEnemyCount() < 38) this.spawnFromPool();
        }
      }
      if (this.kills >= info.killTarget && (this.actIndex !== 0 || !this.portalOpen)) {
        if (this.actIndex === 0) {
          this.openPortal();
          this.objective = '踏入金色星门，前往高塔露台营地休整';
          this.showBark('elaina', C.elaina.name, '干得漂亮！星门打开了，上去喝杯热茶再挑战下一位吧。', C.elaina.color);
        } else {
          this.bossSpawnedStage = true;
          this.spawnBossForStage();
          this.spawnT = 3.6;
        }
      } else {
        this.objective = this.actIndex === 0
          ? `讨伐塔下魔物开启星门：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}（挥剑可斩碎魔弹）`
          : this.actIndex === 1
            ? `击破雷帝亲卫队引出艾德沃：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`
            : `斩破深渊魔剑士防线：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`;
      }
    } else {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = 4.4;
        if (this.activeEnemyCount() < 12 && this.bossRef && this.bossRef.active) this.spawnFromPool();
      }
      if (this.actIndex === 1 && !this.portalOpen) {
        this.objective = this.bossRef && this.bossRef.active ? `击败首领：${this.bossName}（雷枪可完美弹反！）` : '踏入金色星门前往塔顶星阶营地';
      } else if (this.actIndex >= 2) {
        this.objective = this.bossRef && this.bossRef.active ? `击败深渊魔剑皇：${this.bossName}` : '深渊已平息';
      }
    }
  }

  private spawnBossForStage() {
    const kind = this.actIndex === 1 ? 'boss_edwalth' : 'boss_azdaha';
    const b = this.spawnBossNow(kind, -255);
    if (!b) return;
    b.state = 0; b.stateT = 2.0; b.shootT = 1.4;
    if (this.actIndex === 1) {
      this.bossName = '雷帝教授 · 艾德沃';
      this.bossSub = '雷枪扇射 / 雷牢落雷 / 贯星雷枪流（皆可弹反！）';
      this.showBanner(`宿敌试炼 · ${this.bossName}`, this.bossSub, '#facc15');
      this.showBark('edwalth', C.ed.name, '威尔！让老夫看看，你口中那把「连雷霆都能斩断」的剑！', C.ed.color);
    } else {
      this.bossName = '深渊魔剑皇 · 阿兹达哈卡';
      this.bossSub = '六翼魔剑翼 · 扭曲魔力与虚假之天的守门者';
      this.showBanner(`终焉决战 · ${this.bossName}`, this.bossSub, '#c084fc');
      this.showBark('azdaha', C.boss.name, '无魔之躯……你的灵魂连一丝魔力都榨不出来？那就连你的剑，也一并吞噬吧！', C.boss.color);
    }
    this.syncHud(true);
  }

  protected onEnemyKilled(e: AEnemy) {
    if (this.lifestealOnKill > 0 && this.rng() < this.lifestealOnKill) {
      this.hp = Math.min(this.maxHp, this.hp + 7);
    }
    if (!e.isBoss) this.resonance = Math.min(100, this.resonance + 1.2 * this.ultGainMult);
  }

  protected onBossKilled(e: AEnemy) {
    this.hazards = []; this.vortex.active = false;
    if (e.kind === 'boss_edwalth') {
      this.bossName = '';
      this.showBanner('试炼通过！雷帝的认可', '艾德沃教授收起了雷枪——踏入星门前往塔顶星阶', '#facc15');
      this.showBark('edwalth', C.ed.name, '好！好得很！当年那个连火花都搓不出的小鬼，如今竟能斩开我的雷帝贯星枪！去吧，她在上面等你！', C.ed.color);
      for (const en of this.enemies) if (en.active && !en.isBoss) { en.hp = 0; this.killEnemy(en); }
      this.openPortal();
      this.objective = '踏入金色星门，接受冰之魔女的最终祝福';
    } else if (e.kind === 'boss_azdaha') {
      this.scheduleEndingSafe(900, () => this.triggerWistoriaEnding());
    }
  }

  // ---------------- Mob & Boss AI ----------------
  protected mobAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    const spd = e.speed * (e.slowT > 0 ? 0.45 : 1);
    e.shootT -= dt;
    if (e.kind === 'ene_rival_mage' || e.kind === 'ene_serpent') {
      // Keep mid range and shoot elemental orbs for parry gameplay
      if (d > 330) { e.x += ux * spd * dt; e.y += uy * spd * dt; }
      else if (d < 200) { e.x -= ux * spd * 0.8 * dt; e.y -= uy * spd * 0.8 * dt; }
      else { e.x += -uy * spd * 0.45 * dt; e.y += ux * spd * 0.45 * dt; }
      if (e.shootT <= 0 && d < 720) {
        e.shootT = e.kind === 'ene_rival_mage' ? 2.2 + this.rng() * 0.8 : 2.6;
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        const el: ElementId = e.kind === 'ene_rival_mage' ? (this.rng() < 0.5 ? 'electro' : 'pyro') : 'hydro';
        for (let k = -1; k <= 1; k++) {
          this.spawnEnemyBullet(e.x, e.y - 8, base + k * 0.22, e.kind === 'ene_rival_mage' ? 275 : 240, e.dmg * 0.85, el, 'pr_orb', 12, 1.05);
        }
      }
      return;
    }
    if (e.kind === 'ene_puppet') {
      e.x += ux * spd * dt; e.y += uy * spd * dt;
      if (e.shootT <= 0 && d < 660) {
        e.shootT = 3.0;
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let k = -2; k <= 2; k++) this.spawnEnemyBullet(e.x, e.y - 10, base + k * 0.17, 330, e.dmg * 0.8, 'cryo', 'pr_crystal', 12, 1.0);
      }
      return;
    }
    // Melee rushers with occasional lunge
    e.x += ux * spd * dt; e.y += uy * spd * dt;
  }

  protected bossAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    const spd = e.speed * (e.slowT > 0 ? 0.55 : 1);
    e.stateT -= dt;
    e.shootT -= dt;

    if (e.kind === 'boss_edwalth') {
      // Hover at ~290 distance
      if (d > 320) { e.x += ux * spd * dt; e.y += uy * spd * dt; }
      else if (d < 220) { e.x -= ux * spd * dt; e.y -= uy * spd * dt; }
      else { e.x += -uy * spd * 0.6 * dt; e.y += ux * spd * 0.6 * dt; }

      if (e.state === 0) {
        // Lightning lance fan volleys
        if (e.shootT <= 0) {
          e.shootT = 0.55;
          const base = Math.atan2(this.py - e.y, this.px - e.x);
          for (let k = -3; k <= 3; k++) {
            this.spawnEnemyBullet(e.x, e.y - 10, base + k * 0.18, 330, e.dmg * 0.72, 'electro', 'pr_lance', 13, 1.05);
          }
          e.shootT = Math.min(e.shootT, 0.7);
          e.shootT = 1.15;
          if (Math.hypot(ux, uy) > -1) this.audio.sfx('thunder');
        }
        this.bossSub = '雷霆十枪扇射 —— 用剑脊把雷枪劈回去！';
        if (e.stateT <= 0) { e.state = 1; e.stateT = 4.2; e.shootT = 0.4; }
      } else if (e.state === 1) {
        // Thunder fall circles
        if (e.shootT <= 0) {
          e.shootT = 0.85;
          for (let i = 0; i < 4; i++) {
            const hx = Math.max(80, Math.min(WORLD_W - 80, this.px + (i === 0 ? 0 : (this.rng() - 0.5) * 360)));
            const hy = Math.max(80, Math.min(WORLD_H - 80, this.py + (i === 0 ? 0 : (this.rng() - 0.5) * 320)));
            this.hazards.push({ x: hx, y: hy, r: 86, t: 0, maxT: 1.15, dmg: 26, el: 'electro', color: 0xfacc15, kind: 'circle', x2: 0, y2: 0 });
          }
        }
        this.bossSub = '雷牢落雷阵 —— 离开金色预警圈，或掐准时机弹反天雷！';
        if (e.stateT <= 0) { e.state = 2; e.stateT = 4.6; e.shootT = 0.5; }
      } else {
        // State 2: 雷帝贯星枪 piercing streams
        if (e.shootT <= 0) {
          e.shootT = 0.26;
          const base = Math.atan2(this.py - e.y, this.px - e.x) + Math.sin(this.elapsed * 7) * 0.24;
          this.spawnEnemyBullet(e.x, e.y - 10, base, 520, e.dmg * 0.82, 'electro', 'pr_lance', 16, 1.45);
          this.spawnEnemyBullet(e.x, e.y - 10, base + 0.14, 500, e.dmg * 0.65, 'electro', 'pr_lance', 13, 1.2);
          this.spawnEnemyBullet(e.x, e.y - 10, base - 0.14, 500, e.dmg * 0.65, 'electro', 'pr_lance', 13, 1.2);
        }
        this.bossSub = '奥义 · 雷帝贯星枪 —— 高压雷枪洪流！举剑弹反能化为金色反击剑雨！';
        if (e.stateT <= 0) { e.state = 0; e.stateT = 3.8; e.shootT = 0.3; }
      }
      return;
    }

    if (e.kind === 'boss_azdaha') {
      const enraged = e.hp <= e.maxHp * 0.5;
      if (enraged && !this.bossEnraged) {
        this.bossEnraged = true;
        this.flash(0xa855f7, 0.55);
        this.cameras.main.shake(550, 0.024);
        this.audio.sfx('ult');
        this.showBanner('魔神领域展开 · 永夜魔剑降临', '阿兹达哈卡解开封印！弹幕与魔剑雨全面狂暴！', '#c084fc');
        this.showBark('azdaha', C.boss.name, '有趣……太有趣了！那就把「虚假之天」的全部深渊魔力，都倾泻在你的剑上吧！', C.boss.color);
        this.hazards.push({ x: this.px, y: this.py, r: 160, t: 0, maxT: 1.4, dmg: 30, el: 'pyro', color: 0xc084fc, kind: 'circle', x2: 0, y2: 0 });
      }
      const rage = enraged ? 0.72 : 1;

      // Gentle chase / orbit
      if (d > 250) { e.x += ux * spd * dt; e.y += uy * spd * dt; }
      else { e.x += -uy * spd * 0.5 * dt; e.y += ux * spd * 0.5 * dt; }

      if (e.state === 0) {
        // Spiral dual-element barrage (electro + pyro -> parry triggers overload!)
        if (e.shootT <= 0) {
          e.shootT = 0.42 * rage;
          const base = this.elapsed * 2.1;
          for (let k = 0; k < 8; k++) {
            const a = base + (k / 8) * Math.PI * 2;
            this.spawnEnemyBullet(e.x, e.y - 10, a, 255, e.dmg * 0.62, k % 2 === 0 ? 'electro' : 'pyro', 'pr_orb', 13, 1.1);
          }
        }
        this.bossSub = enraged ? '永夜螺旋魔弹（狂暴）—— 斩弹触发超载/剑载反应！' : '双色螺旋魔弹 —— 紫雷与赤火交织，弹反可引发超载！';
        if (e.stateT <= 0) { e.state = 1; e.stateT = 3.6; e.shootT = 0.6; }
      } else if (e.state === 1) {
        // Dark blade volleys aimed at player
        if (e.shootT <= 0) {
          e.shootT = 0.72 * rage;
          const base = Math.atan2(this.py - e.y, this.px - e.x);
          for (let k = -2; k <= 2; k++) {
            this.spawnEnemyBullet(e.x, e.y - 10, base + k * 0.2, 410, e.dmg * 0.78, 'anemo', 'pr_crescent', 16, 1.25);
          }
          this.audio.sfx('slash');
        }
        this.bossSub = '暗蚀魔剑连斩 —— 紫红色剑气射流，连续挥剑斩碎或弹反！';
        if (e.stateT <= 0) { e.state = 2; e.stateT = 4.0; e.shootT = 0.4; }
      } else if (e.state === 2) {
        // Vortex summon once per phase
        if (!this.vortex.active && e.shootT <= 0.45) {
          this.vortex = { active: true, x: this.px + (this.rng() - 0.5) * 200, y: this.py - 130, t: 3.6, maxT: 3.6, shootT: 0.6, tickT: 0 };
          this.audio.sfx('comboWind');
          e.shootT = 99; // prevent re-trigger until state resets
        }
        if (e.shootT > 50) e.shootT = 0.5;
        if (e.shootT <= 0) {
          e.shootT = 0.95 * rage;
          this.hazards.push({ x: this.px, y: this.py, r: 100, t: 0, maxT: 1.1, dmg: 28, el: 'pyro', color: 0xc084fc, kind: 'circle', x2: 0, y2: 0 });
        }
        this.bossSub = '引力暗核 —— 漩涡正在拉扯你！借它的魔弹练剑或迅速脱离！';
        if (e.stateT <= 0) {
          if (enraged) { e.state = 3; e.stateT = 3.8; e.shootT = 0.2; }
          else { e.state = 0; e.stateT = 4.2; e.shootT = 0.3; }
        }
      } else {
        // State 3 (enraged only): Demon sword rain + aimed fans
        if (e.shootT <= 0) {
          e.shootT = 0.62 * rage;
          this.hazards.push({ x: this.px + (this.rng() - 0.5) * 340, y: this.py + (this.rng() - 0.5) * 300, r: 88, t: 0, maxT: 1.0, dmg: 26, el: 'electro', color: 0xe879f9, kind: 'circle', x2: 0, y2: 0 });
          const base = Math.atan2(this.py - e.y, this.px - e.x);
          for (let k = -1; k <= 1; k++) this.spawnEnemyBullet(e.x, e.y - 10, base + k * 0.25, 360, e.dmg * 0.7, 'pyro', 'pr_crescent', 14, 1.2);
        }
        this.bossSub = '终焉 · 永夜魔剑雨 —— 全场魔剑坠落！保持移动并弹反魔弹开辟生路！';
        if (e.stateT <= 0) { e.state = 0; e.stateT = 4.0; e.shootT = 0.3; }
      }
    }
  }

  // ---------------- Draw & HUD ----------------
  protected drawExtras(g: Phaser.GameObjects.Graphics, _bars: Phaser.GameObjects.Graphics) {
    this.fxCircle.setVisible(false);

    // Magic circle under player when Prime or enchanted
    if ((this.primeT > 0 || this.infusionT > 0) && this.phase === 'playing') {
      this.fxCircle.setVisible(true).setPosition(this.px, this.py - 4).setScale(this.primeT > 0 ? 0.34 : 0.22).setRotation(this.elapsed * (this.primeT > 0 ? 2.2 : 1.1)).setTint(this.swordEl ? ELEMENTS[this.swordEl].hex : 0xfbbf24).setAlpha(0.7);
    }

    // Sword aura glow on blade direction when guarding
    if (this.guardNow && this.phase === 'playing') {
      const px = this.px + Math.cos(this.faceAngle) * 42, py = this.py - 8 + Math.sin(this.faceAngle) * 42;
      const col = this.isParryWindow() ? 0xfde047 : 0x7dd3fc;
      g.lineStyle(this.isParryWindow() ? 7 : 4, col, this.isParryWindow() ? 0.95 : 0.7);
      g.beginPath();
      g.arc(this.px, this.py - 8, 76, this.faceAngle - 1.15, this.faceAngle + 1.15, false);
      g.strokePath();
      g.fillStyle(col, 0.2).fillCircle(px, py, 26);
    }

    // Slash arc FX
    for (const s of this.slashFx) {
      const t = Math.max(0, s.life / s.maxLife);
      const alpha = Math.min(1, t * 1.4);
      g.lineStyle(s.heavy ? 22 * t + 4 : 14 * t + 3, s.color, alpha * 0.32);
      g.beginPath();
      g.arc(s.x, s.y, s.r * (1.04 - t * 0.08), s.a - s.arc / 2, s.a + s.arc / 2, false);
      g.strokePath();
      g.lineStyle(s.heavy ? 8 : 4, 0xffffff, alpha * 0.9);
      g.beginPath();
      g.arc(s.x, s.y, s.r * (1.04 - t * 0.08), s.a - s.arc / 2, s.a + s.arc / 2, false);
      g.strokePath();
    }

    // Lightning chains
    for (const c of this.chains) {
      const a = c.life / 0.28;
      g.lineStyle(3.5, c.color, a);
      const mx = (c.x1 + c.x2) / 2 + (this.rng() - 0.5) * 28;
      const my = (c.y1 + c.y2) / 2 + (this.rng() - 0.5) * 28;
      g.beginPath(); g.moveTo(c.x1, c.y1); g.lineTo(mx, my); g.lineTo(c.x2, c.y2); g.strokePath();
      g.lineStyle(1.5, 0xffffff, a);
      g.beginPath(); g.moveTo(c.x1, c.y1); g.lineTo(mx, my); g.lineTo(c.x2, c.y2); g.strokePath();
    }

    // Hazards telegraphs
    for (const h of this.hazards) {
      const p = Math.min(1, h.t / h.maxT);
      if (h.dmg < 0) {
        // Friendly ice circle
        g.lineStyle(3, 0x67e8f9, 0.75).strokeCircle(h.x, h.y, h.r);
        g.fillStyle(0x38bdf8, 0.14 + p * 0.2).fillCircle(h.x, h.y, h.r * p);
        continue;
      }
      g.fillStyle(h.color, 0.1 + p * 0.18).fillCircle(h.x, h.y, h.r * p);
      g.lineStyle(2.5, h.color, 0.45 + p * 0.5).strokeCircle(h.x, h.y, h.r);
      g.lineStyle(1.5, 0xffffff, 0.6).strokeCircle(h.x, h.y, Math.max(4, h.r * (1 - p)));
    }

    // Vortex visual
    if (this.vortex.active) {
      const v = this.vortex;
      g.lineStyle(4, 0xa855f7, 0.55).strokeCircle(v.x, v.y, 60 + Math.sin(this.elapsed * 9) * 8);
      g.lineStyle(2, 0xe879f9, 0.6).strokeCircle(v.x, v.y, 95);
      g.fillStyle(0x2e1065, 0.65).fillCircle(v.x, v.y, 48);
      g.fillStyle(0xe879f9, 0.9).fillCircle(v.x, v.y, 12);
    }

    // Ult cinematic visuals
    if (this.ultAnimT > 0) {
      const cx = this.px, cy = this.py - 140;
      if (this.ultAnimT > 1.85) {
        g.lineStyle(5, 0x5eead4, 0.85).strokeCircle(cx, cy, 210 + Math.sin(this.elapsed * 20) * 12);
        g.lineStyle(2, 0xffffff, 0.7).strokeCircle(cx, cy, 165);
        for (let i = 0; i < 8; i++) {
          const a = this.elapsed * 5 + (i * Math.PI) / 4;
          g.lineStyle(3, 0x5eead4, 0.8);
          g.beginPath(); g.moveTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
          g.lineTo(cx + Math.cos(a) * 210, cy + Math.sin(a) * 210); g.strokePath();
        }
      } else if (this.ultAnimT > 0.85) {
        for (let i = -2; i <= 2; i++) {
          const a = -Math.PI / 2 + i * 0.18;
          g.lineStyle(26, 0xe879f9, 0.35);
          g.beginPath(); g.moveTo(this.px, this.py); g.lineTo(this.px + Math.cos(a) * 900, this.py + Math.sin(a) * 900); g.strokePath();
          g.lineStyle(8, 0xffffff, 0.8);
          g.beginPath(); g.moveTo(this.px, this.py); g.lineTo(this.px + Math.cos(a) * 900, this.py + Math.sin(a) * 900); g.strokePath();
        }
      } else {
        // Giant golden-cyan sword cleave across screen
        const sweep = (0.85 - this.ultAnimT) / 0.85;
        const a = this.faceAngle - 1.4 + sweep * 2.8;
        g.lineStyle(70, 0x38bdf8, 0.3);
        g.beginPath(); g.arc(this.px, this.py - 10, 420, this.faceAngle - 1.4, a, false); g.strokePath();
        g.lineStyle(30, 0xfde047, 0.85);
        g.beginPath(); g.arc(this.px, this.py - 10, 420, this.faceAngle - 1.4, a, false); g.strokePath();
        g.lineStyle(10, 0xffffff, 1);
        g.beginPath(); g.arc(this.px, this.py - 10, 420, this.faceAngle - 1.4, a, false); g.strokePath();
      }
    }
  }

  protected hudExtra(): Partial<ReturnType<WistoriaScene['hudExtraBase']>> {
    return this.hudExtraBase();
  }

  private hudExtraBase() {
    const p = this.currentPartner();
    const el = this.swordEl;
    return {
      activeHero: p.name,
      heroColor: el ? ELEMENTS[el].color : '#38bdf8',
      partnerName: p.name,
      formLabel: `${el ? ELEMENTS[el].name + '之魔剑' : '纯钢之剑'} · ${p.name}附魔`,
      mp: Math.round(this.mp), maxMp: Math.round(this.maxMp),
      guard: this.guardNow, parryWindow: this.isParryWindow(),
      resonance: Math.round(this.resonance),
      ultTimeLeft: this.ultAnimT > 0 ? this.ultAnimT : (this.primeT > 0 ? this.primeT : 0),
      runeCount: this.swordTier,
      def: this.parryCount,
      partnerKey: p.id,
      elemLabel: el ? ELEMENTS[el].name : '无',
      elemColor: el ? ELEMENTS[el].color : '#93c5fd',
      extraStatLabel: '魔剑元素',
      extraStatValue: `${el ? ELEMENTS[el].name : '纯钢'}${this.primeT > 0 ? ' · Prime觉醒' : ''}`,
      hint: this.guardNow
        ? (this.isParryWindow() ? '完美弹反窗口开启！任何魔弹接触剑脊都会化为金色反击剑枪！' : '剑脊架势持续中：挥剑自动斩碎前方魔弹并装填元素')
        : '按住左键/自动三段斩 · 按住 F 或右键举剑弹反 · Q 切换伊蕾娜/芙莉莲/爱尔法莉亚附魔',
    };
  }

  protected debugExtras(): Record<string, unknown> {
    return {
      getWistoria: () => ({
        partnerIdx: this.partnerIdx, swordEl: this.swordEl, infusionT: this.infusionT,
        guard: this.guardNow, parryWindow: this.isParryWindow(), guardHoldT: this.guardHoldT,
        parryCount: this.parryCount, cutBullets: this.cutBulletsTotal, reactionCount: this.reactionCount,
        primeT: this.primeT, ultAnimT: this.ultAnimT, mp: this.mp, resonance: this.resonance,
      }),
      cycleEnchant: () => this.cycleEnchant(),
      castE: () => this.castEBladeFlash(),
      castR: () => this.castRAwaken(),
      castC: () => { this.resonance = 100; this.castCUlt(); },
      setMp: (n: number) => { this.mp = Math.max(0, Math.min(this.maxMp, n)); this.syncHud(true); },
      setSwordEl: (el: ElementId | null) => { this.swordEl = el; this.infusionT = el ? 15 : 0; this.updateHeroTexture(); this.syncHud(true); },
      spawnTestBullets: (n: number, dist = 115, el: ElementId = 'electro') => {
        for (let i = 0; i < n; i++) {
          const a = this.faceAngle + (i - (n - 1) / 2) * 0.18;
          const x = this.px + Math.cos(a) * dist, y = this.py - 10 + Math.sin(a) * dist;
          this.spawnEnemyBullet(x, y, a + Math.PI, 260, 14, el, 'pr_orb', 12, 1.05);
        }
      },
      startGuard: () => { this.touchGuard = true; this.guardNow = true; this.guardHoldT = 0; },
      stopGuard: () => { this.touchGuard = false; this.guardNow = false; this.guardHoldT = 99; },
      spawnBoss: () => { this.bossSpawnedStage = true; this.spawnBossForStage(); },
    };
  }

  // ---------------- Level-up pool ----------------
  protected choicePool() {
    return [
      { id: 'blade_edge', name: '千锤百炼的剑刃', sub: '剑技强化', icon: 'sword', color: '#38bdf8', desc: '剑斩与剑气基础伤害 +18%。', tag: '攻击', maxLevel: 8, apply: () => { this.dmgMult *= 1.18; } },
      { id: 'parry_master', name: '极意·剑脊受流', sub: '弹反流核心', icon: 'shield', color: '#fbbf24', desc: '完美弹反窗口延长 0.06s，弹反反击剑枪伤害 +25%。', tag: '弹反', maxLevel: 5, apply: () => { this.parryWindowBonus += 0.06; this.parryDmgMult *= 1.25; } },
      { id: 'load_cap', name: '魔导剑身·承载扩容', sub: '承载流核心', icon: 'gem', color: '#c084fc', desc: '魔剑承载魔力上限 +25，斩弹与弹反的魔力装填效率 +25%。', tag: '承载', maxLevel: 5, apply: () => { this.maxMp += 25; this.mp = Math.min(this.maxMp, this.mp + 40); this.loadMult *= 1.25; } },
      { id: 'wind_partner', name: '伊蕾娜的风之加护', sub: '风元素共鸣', icon: 'wind', color: '#5eead4', desc: '挥剑额外发射风刃，元素反应威力提升。剑刃立即获得风附魔。', tag: '风 · 伊蕾娜', maxLevel: 6, apply: () => { this.waveCountBonus += 1; this.swordEl = 'anemo'; this.infusionT = 20; } },
      { id: 'zolt_infuse', name: '芙莉莲的杀人魔法', sub: '雷元素共鸣', icon: 'bolt', color: '#e879f9', desc: '剑气穿透 +2、雷剑反应更猛烈。剑刃立即获得雷附魔。', tag: '雷 · 芙莉莲', maxLevel: 6, apply: () => { this.wavePierceBonus += 2; this.swordEl = 'electro'; this.infusionT = 20; } },
      { id: 'frost_infuse', name: '爱尔法莉亚的冰晶加护', sub: '冰元素共鸣', icon: 'snow', color: '#a5f3fc', desc: '暴击率提升，剑刃立即获得冰附魔；冰剑命中大幅减速并冻结魔物。', tag: '冰 · 爱尔法莉亚', maxLevel: 6, apply: () => { this.swordEl = 'cryo'; this.infusionT = 20; } },
      { id: 'prime_extend', name: '魔剑·Prime 延时回路', sub: '觉醒强化', icon: 'star', color: '#f59e0b', desc: 'R 魔剑觉醒持续时间 +2.2 秒，冷却缩减 12%。', tag: '觉醒', maxLevel: 5, apply: () => { this.primeMaxDur += 2.2; this.primeCdMult *= 0.88; } },
      { id: 'slash_haste', name: '疾风三段连斩', sub: '攻速与身法', icon: 'bolt', color: '#38bdf8', desc: '挥剑攻速 +14%，移动速度 +8%。', tag: '攻速', maxLevel: 6, apply: () => { this.slashHaste *= 1.14; } },
      { id: 'sword_wave_up', name: '破空剑气·多重斩', sub: '弹幕剑仙', icon: 'wind', color: '#7dd3fc', desc: '每次挥剑额外发射的剑气波数量 +1。', tag: '剑气', maxLevel: 5, apply: () => { this.waveCountBonus += 1; } },
      { id: 'guard_armor', name: '不动剑心', sub: '架势减伤', icon: 'shield', color: '#93c5fd', desc: '举剑时受到的伤害进一步降低（乘算减免 25%），护盾立即补满。', tag: '防御', maxLevel: 4, apply: () => { this.guardDmgMult = Math.max(0.06, this.guardDmgMult * 0.75); this.shieldHp = this.maxShieldHp; } },
      { id: 'ult_charge', name: '星霜共鸣回路', sub: '合体奥义强化', icon: 'users', color: '#5eead4', desc: '共鸣获取速度 +30%，C 合体奥义伤害 +25%。', tag: '奥义', maxLevel: 5, apply: () => { this.ultGainMult *= 1.3; this.ultDmgMult *= 1.25; } },
      { id: 'vamp_blade', name: '噬魔剑·饮血回蓝', sub: '续航与冷却', icon: 'heart', color: '#fb7185', desc: '击杀敌人有 40% 概率回复 7 点生命，E 魔剑一闪冷却缩短 18%。', tag: '续航', maxLevel: 4, apply: () => { this.lifestealOnKill = Math.min(1, this.lifestealOnKill + 0.4); this.skillEdBonus += 0.8; } },
    ];
  }
}
