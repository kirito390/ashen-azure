import Phaser from 'phaser';
import { ArcadeScene, ABullet, AEnemy } from './ArcadeScene';
import { subBridge } from './subBridge';
import { bridge } from './bridge';
import { WORLD_H, WORLD_W, assetUrl } from './config';

type StoryLine = { speaker: string; text: string; name?: string; color?: string };
interface CampOptDef { label: string; desc: string; effectText: string; apply: () => void; }
interface RuneField { active: boolean; x: number; y: number; r: number; life: number; maxLife: number; color: number; tier: number; tick: number; }
interface LightningStrike { x: number; y: number; t: number; warn: number; dmg: number; radius: number; color: number; kind: 'trib' | 'skill' | 'boss'; }
interface SilverUnit { active: boolean; x: number; y: number; life: number; atkT: number; holy: boolean; sprite: Phaser.GameObjects.Image; }

const C = {
  zy: { name: '周元', color: '#fbbf24' },
  yy: { name: '夭夭', color: '#67e8f9' },
  wh: { name: '武煌', color: '#f43f5e' },
  sy: { name: '圣元', color: '#fef08a' },
  tt: { name: '吞吞', color: '#fb7185' },
  nar: { name: '旁白', color: '#e2e8f0' },
};

function ln(who: keyof typeof C, text: string): StoryLine {
  return { speaker: who, name: C[who].name, color: C[who].color, text };
}

const REALMS = [
  '开脉境 · 八脉重开',
  '养气境 · 血色气府',
  '天关境 · 源气冲霄四百丈',
  '太初境 · 九重源气星辰',
  '神府境 · 神府光轮',
  '天阳境 · 双轮天阳',
  '源婴境 · 大源婴八寸',
  '法域境 · 圣龙领域',
  '圣者境 · 三莲圣者',
  '神祇境 · 第一序列之神',
];

const RUNES_NINE = [
  { name: '文武', desc: '天元笔分文武：文可画符施术，武可化重枪碎山。' },
  { name: '侵蚀', desc: '笔毫侵入敌体反哺源气：攻击吸血吸蓝并附加怨龙毒。' },
  { name: '万化', desc: '笔尖万化千锋：飞笔散成多重笔锋，穿透更强。' },
  { name: '万鲸', desc: '唤醒古龙鲸之力：每隔数次攻击轰出巨型金龙鲸冲击波。' },
  { name: '破源', desc: '破除一切克制与护甲：攻击无视重甲与护盾！' },
  { name: '吞魂', desc: '吞噬敌方神魂：击杀敌人爆出魂炎追踪弹并回复源气。' },
  { name: '晋升', desc: '强行拔高底蕴：常驻伤害、攻速与暴击大幅提升！' },
  { name: '源魂', desc: '源气与神魂完美合一：源纹阵与夭夭神力大幅强化！' },
  { name: '天元', desc: '终焉第九纹「天元黑界」：释放祖龙变时展开黑界囚禁全场首领！' },
];

const REALM_LEVELS = [2, 4, 6, 8, 11, 14, 18, 23, 28]; // levels that trigger breakthrough

export class YuanScene extends ArcadeScene {
  private form: 'wen' | 'wu' = 'wen'; // 天元笔 文 / 武
  private formSwitchCd = 0;
  private qiEnergy = 0; // 圣龙气运能量 (0..100 for C)
  private ultT = 0; // 祖龙变 duration
  private ultBreathT = 0;
  private ultTick = 0;
  private dragonAngle = 0;
  private blackDomainT = 0; // 天元黑界

  private realmIndex = 0;
  private runeCount = 1; // 第 1 纹「文武」已点亮
  private pendingBreakthrough = false;
  private tribulationLeft = 0;
  private tribSpawnT = 0;
  private qiPct = 10; // 圣龙气运夺回 %
  private qiExp = 0; // not strictly needed; XP drives levels

  private runeFields: RuneField[] = [];
  private drawingRune = false;
  private runeTier = 1;
  private runeHoldTick = 0;

  private strikes: LightningStrike[] = [];
  private silverUnits: SilverUnit[] = [];
  private silverSprite!: Phaser.GameObjects.Image;
  private tuntunAngle = 0;
  private tuntunEatT = 0;

  private shieldAuraT = 0; // R 混沌神磨力场
  private fireT = 0;
  private compFireT = 0;
  private shotCounter = 0;
  private starsAngle = 0;
  private campIdx = 0;
  private campOpts: CampOptDef[] = [];
  private slashMarks: { x: number; y: number; a: number; r: number; life: number; color: number; w: number }[] = [];
  private wuhuangDrainField: { x: number; y: number; t: number; maxT: number; active: boolean } = { x: 0, y: 0, t: 0, maxT: 2.2, active: false };
  private shengyuanDomainT = 0;
  private shengCrossT = 0;
  private shengCrossList: { x: number; y: number; t: number; warn: number }[] = [];

  // Passive aggregates
  private dmgMult = 1;
  private runeFieldDmg = 1;
  private runeRadiusBonus = 0;
  private runeMaxFields = 2;
  private mpRegen = 10;
  private ultDurationBonus = 0;
  private venomPower = 0; // 怨龙毒
  private lifesteal = 0;
  private yaoPower = 1;
  private silverPower = 1;
  private silverDuration = 12;
  private soulGrindCdMult = 1;
  private qiRegenBonus = 0;

  private skillsTable = [
    { id: 'rune', key: '按住 F/右键', name: '源纹刻画', maxCd: 0, color: '#fbbf24' },
    { id: 'skillE', key: 'E', name: '源术爆发', maxCd: 5.5, color: '#c084fc' },
    { id: 'grind', key: 'R', name: '混沌神磨观想法', maxCd: 12, color: '#94a3b8' },
    { id: 'assist1', key: '1', name: '夭夭·冰凰神魂', maxCd: 12, color: '#67e8f9' },
    { id: 'assist2', key: '2', name: '战傀·银影', maxCd: 15, color: '#cbd5e1' },
    { id: 'ult', key: 'C', name: '祖龙变·紫金神龙', maxCd: 0, color: '#f59e0b' },
  ];

  constructor() {
    super('YuanScene');
    this.gameId = 'yuan';
    this.skillDefs = this.skillsTable;
    this.mobCfgs = {
      ene_rogue: { tex: 'ene_rogue', hp: 58, r: 21, speed: 112, dmg: 12, gold: 6, xp: 8, scale: 0.64, shooter: true },
      ene_serpent: { tex: 'ene_serpent', hp: 42, r: 22, speed: 156, dmg: 11, gold: 5, xp: 7, scale: 0.74 },
      ene_crow: { tex: 'ene_crow', hp: 36, r: 20, speed: 172, dmg: 10, gold: 5, xp: 7, scale: 0.68 },
      ene_puppet: { tex: 'ene_puppet', hp: 115, r: 25, speed: 86, dmg: 16, gold: 9, xp: 11, scale: 0.66, tank: true },
      boss_wuhuang: { tex: 'boss_wuhuang', hp: 4400, r: 74, speed: 112, dmg: 24, gold: 240, xp: 140, scale: 0.95, boss: true },
      boss_shengyuan: { tex: 'boss_shengyuan', hp: 6400, r: 82, speed: 96, dmg: 28, gold: 360, xp: 200, scale: 0.98, boss: true },
    };
  }

  create() {
    this.setupBase('floor_yuan_0');
    this.silverSprite = this.add.image(0, 0, 'npc_silver').setScale(0.5).setDepth(48).setVisible(false);
    this.heroSprite.setTexture('npc_zhouyuan').setScale(this.playerScale);
    this.partnerSprite.setTexture('npc_yaoyao').setScale(0.5).setVisible(true);
    this.partner2Sprite.setTexture('npc_tuntun').setScale(0.62).setVisible(true);
    this.haloSprite.setTint(0xfbbf24);

    this.wireActions();
    subBridge.actions = {
      ...subBridge.actions,
      campChoose: (idx: number) => this.chooseCamp(idx),
      switchHero: () => this.switchForm(),
      castE: () => this.castESkill(),
      castR: () => this.castGrind(),
      castUlt: () => this.castDragon(),
      castAssist1: () => this.castAssistYao(),
      castAssist2: () => this.castSilver(),
      holdFormKey: (h: boolean) => { this.drawingRune = h; },
      setGuard: (h: boolean) => { this.drawingRune = h; },
    };

    subBridge.notify({ active: true, game: 'yuan' });
    bridge.notify({ activeGame: 'yuan' });
    this.launchRun(true);
  }

  protected cleanupScene() {
    super.cleanupScene();
    if (this.silverSprite) this.silverSprite.setVisible(false);
  }

  protected resetRun() {
    this.maxHp = 115; this.hp = 115;
    this.maxMp = 120; this.mp = 120;
    this.maxShieldHp = 50; this.shieldHp = 50;
    this.level = 1; this.xp = 0; this.xpNext = 28;
    this.gold = 0; this.kills = 0; this.runTime = 0;
    this.levels = {};
    this.form = 'wen'; this.formSwitchCd = 0;
    this.qiEnergy = 35; this.ultT = 0; this.blackDomainT = 0;
    this.realmIndex = 0; this.runeCount = 1;
    this.pendingBreakthrough = false; this.tribulationLeft = 0;
    this.qiPct = 10;
    this.runeFields = [];
    for (let i = 0; i < 6; i++) this.runeFields.push({ active: false, x: 0, y: 0, r: 160, life: 0, maxLife: 10, color: 0xfbbf24, tier: 1, tick: 0 });
    this.strikes = [];
    this.silverUnits = [{ active: false, x: 0, y: 0, life: 0, atkT: 0, holy: false, sprite: this.silverSprite }];
    this.shieldAuraT = 0;
    this.dmgMult = 1; this.runeFieldDmg = 1; this.runeRadiusBonus = 0; this.runeMaxFields = 2;
    this.mpRegen = 10; this.ultDurationBonus = 0; this.venomPower = 0; this.lifesteal = 0;
    this.yaoPower = 1; this.silverPower = 1; this.silverDuration = 12; this.soulGrindCdMult = 1; this.qiRegenBonus = 0;
    this.campIdx = 0;
    this.cds = {};
    this.wuhuangDrainField.active = false;
    this.shengCrossList = [];
    this.heroSprite.setTexture('npc_zhouyuan');
    this.playerScale = 0.53;
  }

  protected stageInfo(idx: number) {
    if (idx === 0) return { title: '第一境 · 黑林山脉与齐王叛军', sub: '「蟒雀吞龙，夺走我圣龙气运……今日起，我周元要一笔一笔讨回来。」', objective: '击破齐王叛军与源兽，寻找通往圣迹之地的传送阵', killTarget: 38, floor: 'floor_yuan_0', music: 'yuan' as const };
    if (idx === 1) return { title: '第二境 · 圣迹之地：蟒雀吞龙', sub: '「武煌！你体内流淌的圣龙气运，该物归原主了！」', objective: '荡平圣迹凶兽，逼出大武太子武煌', killTarget: 22, floor: 'floor_yuan_1', music: 'yuan' as const };
    return { title: '第三境 · 圣宫祭坛：圣神投影', sub: '「圣宫以亿万生灵炼圣池？这一笔，我替苍玄天众生落下！」', objective: '突破圣族卫士封锁，迎战圣元法相', killTarget: 24, floor: 'floor_yuan_2', music: 'boss' as const };
  }

  protected stageMobPool(): { kind: string; w: number }[] {
    if (this.actIndex === 0) return [{ kind: 'ene_rogue', w: 4 }, { kind: 'ene_serpent', w: 4 }, { kind: 'ene_crow', w: 3 }, { kind: 'ene_puppet', w: 2 }];
    if (this.actIndex === 1) return [{ kind: 'ene_serpent', w: 4 }, { kind: 'ene_crow', w: 4 }, { kind: 'ene_puppet', w: 3 }, { kind: 'ene_rogue', w: 2 }];
    return [{ kind: 'ene_puppet', w: 4 }, { kind: 'ene_rogue', w: 3 }, { kind: 'ene_crow', w: 3 }, { kind: 'ene_serpent', w: 2 }];
  }

  protected storySlidesData() {
    return [{
      image: assetUrl('art/yuan_key.jpg'),
      title: '元尊 · 圣龙执笔（同人特别篇）',
      subtitle: 'YUAN ZUN · 周元 × 夭夭 · 蟒雀吞龙与圣龙执笔',
      lines: [
        ln('nar', '大周王朝太子周元，出生之日紫气蒸腾、圣龙缠身，却在一夕之间遭遇武王叛国——圣龙气运被夺，分给其子武煌与武瑶，是为「蟒雀吞龙」。'),
        ln('zy', '八脉被废、身中怨龙毒又如何？苍渊师父赐我天元笔，夭夭伴我入祖地。这笔下的每一道源纹，都是我重开天地的路！'),
        ln('yy', '（她轻轻摇了摇手中的琉璃酒壶，清冷开口）笔身上的九道古老源纹还在沉睡。用源气与实战温养它……等你渡过天劫，它们会逐一苏醒。'),
        ln('tt', '嗷呜！（红色的小兽吞吞从她袖子里探出脑袋，一口咬住飞来的碎石嘎嘣脆地嚼了）'),
        ln('zy', '吞吞别乱吃石头！……夭夭，前面黑林山脉里全是齐王叛军和玄蟒源兽。这一次，让天下人看看谁才是真龙！'),
        ln('nar', '操作提示：Q 切换天元笔「文 / 武」形态；按住 F 或右键在脚下刻画源纹阵；E 释放源术；R 混沌神磨护体；C 满能量施展「祖龙变 · 圣龙天降」！'),
      ],
    }];
  }

  // ---------------- Camp & Story ----------------
  private buildCampData(idx: number) {
    this.campIdx = idx;
    if (idx === 0) {
      this.campOpts = [
        { label: '运转「混沌神磨观想法」温养天元笔', desc: '在神魂深处观想黑金神磨缓缓转动，天元笔上一道暗金色源纹随之亮起！', effectText: '点亮 1 道天元笔源纹，最大源气 +25 并回满', apply: () => { this.lightNextRune(); this.maxMp += 25; this.mp = this.maxMp; } },
        { label: '吞服四品源食「火灵穗」', desc: '夭夭从袖中取出一株赤红如火的灵穗。周元一口吞下，血色气府轰然轰鸣！', effectText: '最大生命 +40 并回满，全队伤害 +15%', apply: () => { this.maxHp += 40; this.hp = this.maxHp; this.dmgMult *= 1.15; } },
        { label: '携夭夭修习高阶「源纹结界」', desc: '夭夭纤细的手指在虚空中轻轻一勾，满地金色源纹如活物般游走成阵。', effectText: '源纹阵伤害与范围提升，源纹阵最大数量 +1，源气回复 +30%', apply: () => { this.levels['origin_rune'] = (this.levels['origin_rune'] || 0) + 1; this.runeFieldDmg *= 1.25; this.runeRadiusBonus += 22; this.runeMaxFields += 1; this.mpRegen *= 1.3; } },
      ];
      return {
        title: '祖地秘境 · 神磨观想法与开脉', eyebrow: '元尊 · 营地整备',
        image: assetUrl('art/yuan_key.jpg'),
        lines: [
          { speaker: 'zy', name: '周元', color: C.zy.color, text: '黑林山脉的齐王叛军已经退散了。夭夭，你看天元笔——笔身上的第二道源纹好像在发光！' },
          { speaker: 'yy', name: '夭夭', color: C.yy.color, text: '（夭夭指尖轻点笔身，一缕青色神魂之力渗入）九道源纹对应九重神威：文武、侵蚀、万化、万鲸、破源、吞魂、晋升、源魂……以及最后的「天元」。' },
          { speaker: 'zy', name: '周元', color: C.zy.color, text: '第九道「天元」……听师父说，那是连圣者都能囚禁的「天元黑界」！' },
          { speaker: 'tt', name: '吞吞', color: C.tt.color, text: '嗷呜！嗷呜嗷呜！（吞吞抱着一枚兽魂晶蹭周元的靴子，眼巴巴地看着他）' },
          { speaker: 'yy', name: '夭夭', color: C.yy.color, text: '先别急着喂它。圣迹之地的传送阵开了——大武王朝的武煌也在那里。他身上的蛟蟒气运里……融着你的圣龙本源。休整一下再动身吧。' },
        ],
      };
    }
    this.campOpts = [
      { label: '点燃「破源」源纹（若已亮则温养强化）', desc: '金芒灌入笔尖，笔毫根根竖立如破甲神针，可破尽天下护身源气！', effectText: '点亮下一道未亮源纹；若九纹已满则全队伤害 +25%', apply: () => { if (this.runeCount < 9) this.lightNextRune(); else this.dmgMult *= 1.25; } },
      { label: '召唤并强化战傀「银影」', desc: '战傀宗遗迹中寻得的银甲战傀单膝跪地，将源兵核心的力量注入笔锋。', effectText: '银影进化为金色「圣银」，伤害翻倍且召唤冷却缩短', apply: () => { this.silverPower *= 2; this.levels['silver_king'] = (this.levels['silver_king'] || 0) + 1; } },
      { label: '与夭夭共饮桃花酿，感悟神魂之力', desc: '酒香入喉，神魂澄澈如洗。夭夭清冷的脸颊上难得浮起一丝极淡的笑意。', effectText: '夭夭所有协战伤害 +35%，最大生命与源气恢复大幅提升', apply: () => { this.yaoPower += 0.35; this.hp = this.maxHp; this.mp = this.maxMp; this.shieldHp = this.maxShieldHp; this.maxHp += 20; this.hp += 20; } },
    ];
    return {
      title: '圣子峰夜色 · 夺回三分之二的圣龙气运', eyebrow: '元尊 · 圣迹夜话',
      image: assetUrl('art/yuan_dragon.jpg'),
      lines: [
        { speaker: 'zy', name: '周元', color: C.zy.color, text: '武煌的蟒雀气运已碎……被我种下的圣龙本源回来了！（金光自他掌心升起，隐隐有龙吟之声）' },
        { speaker: 'yy', name: '夭夭', color: C.yy.color, text: '还差最后一部分。它在圣宫宫主手里。周元，你如今的气府与神魂已经逼近了法域的门槛……但上面那位，背靠的是圣族与圣神。' },
        { speaker: 'zy', name: '周元', color: C.zy.color, text: '圣神又如何？当年武王夺走我的气运时，可曾想过我这个「废太子」会站到圣宫门前？' },
        { speaker: 'tt', name: '吞吞', color: C.tt.color, text: '嗷——呜！（吞吞身体微微发光，血脉里的古老气息似乎也在呼应）' },
        { speaker: 'yy', name: '夭夭', color: C.yy.color, text: '（她将酒壶轻轻放在他手边，难得认真）去吧。你的身后有我和吞吞，还有你唤醒的那些伙伴。这一战之后，众生会记住你的名字——元尊。' },
      ],
    };
  }

  private chooseCamp(idx: number) {
    if (this.phase !== 'camp' || !this.campOpts[idx]) return;
    this.campOpts[idx].apply();
    this.audio.sfx('realm');
    super.advanceStage();
  }

  protected nextStageTransition() {
    const nextIdx = this.actIndex + 1;
    const slides = nextIdx === 1 ? [{
      image: assetUrl('art/yuan_dragon.jpg'), title: '圣迹之地 · 蟒雀吞龙', subtitle: '宿敌决战 · 大武太子武煌',
      lines: [
        ln('wh', '周元……真是命大，没了圣龙根居然还能爬到圣迹之地来。怎么，想从我手里抢回你的东西？'),
        ln('zy', '不属于你的气运，你握了这么多年，不觉得烫手吗？武煌——今日，蟒雀当诛，圣龙当醒！'),
      ] as StoryLine[],
    }] : [{
      image: assetUrl('art/yuan_dragon.jpg'), title: '圣宫祭坛 · 法相降临', subtitle: 'FINAL REALM · 圣元法相',
      lines: [
        ln('sy', '卑微的苍玄蝼蚁……你可知你脚下这座圣池，汇聚了诸天万族多少年的源气？圣神之恩，岂容亵渎！'),
        ln('zy', '把亿万人的血炼成你们成神的阶梯，也配称「神」？夭夭，看好我的笔——这一式，开天！'),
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

  private triggerYuanEnding() {
    this.clearBulletsAndEnemies();
    this.phase = 'cutscene';
    this.audio.setMusic('field');
    this.storyQueue = [{
      image: assetUrl('art/yuan_dragon.jpg'),
      title: '大结局 · 诸天共尊，是为元尊', subtitle: 'CONGRATULATIONS · 第一序列之神',
      lines: [
        ln('nar', '九爪紫金神龙撕开圣宫穹顶，金色雷劫与浩瀚源气如百川归海，涌入周元周身。那枚被夺走多年的完整圣龙气运，终于在他掌心圆满。'),
        ln('zy', '开脉、养气、天关、太初……法域、圣者，直至今日第一序列之神。夭夭，这一笔，我替这天下人落下了。'),
        ln('yy', '（夭夭抬手接住一片飘落的金色龙鳞，唇角微扬，将琉璃壶递给他）恭喜你，元尊。……回去以后，还要请我喝酒。'),
        ln('tt', '嗷呜嗷呜！！（吞吞开心地蹦到神龙背上打起滚来）'),
        ln('nar', '（特别篇完 · 周元以祖龙金骨与天元笔镇压诸天之乱的传说，在「幻界书库」中永远流传。）'),
      ] as StoryLine[],
    }];
    this.storyIdx = 0; this.storyLine = 0;
    this.storyAfter = 'victory';
    subBridge.notify({ phase: 'cutscene', storySlides: this.storyQueue, storyIndex: 0, storyLineIdx: 0, storyContext: 'ending' });
  }

  // ---------------- Form & Stats ----------------
  protected moveSpeedNow(): number {
    let m = this.form === 'wen' ? 290 : 278;
    m *= 1 + (this.realmIndex * 0.025);
    if (this.ultT > 0) m *= 1.2;
    if (this.drawingRune && this.mp > 4) m *= 0.72;
    return m;
  }

  protected playerRadius(): number { return 22; }

  protected critChance(): number {
    return 0.08 + (this.runeCount >= 7 ? 0.1 : 0) + (this.ultT > 0 ? 0.12 : 0);
  }

  private switchForm() {
    if (this.phase !== 'playing' || this.formSwitchCd > 0) return;
    this.form = this.form === 'wen' ? 'wu' : 'wen';
    this.formSwitchCd = 0.35;
    this.audio.sfx('switch');
    this.burst(this.px, this.py, 18, 0xfbbf24, 200, 0.4);
    this.slashMarks.push({ x: this.px, y: this.py - 10, a: 0.2, r: 105, life: 0.25, color: 0xfbbf24, w: 14 });
    // Switching forms triggers a free rune shockwave around Zhou Yuan
    for (const e of this.enemies) {
      if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 150 + e.r) {
        this.damageEnemy(e, (22 + this.realmIndex * 6) * this.dmgMult, 'rune_switch', this.hasRune(5));
      }
    }
    this.spawnText(this.px, this.py - 60, this.form === 'wen' ? '文形态 · 源纹笔' : '武形态 · 裂山重笔', '#fbbf24', 22);
    this.syncHud(true);
  }

  private hasRune(n: number): boolean { return this.runeCount >= n; }

  private lightNextRune() {
    if (this.runeCount >= 9) {
      this.dmgMult *= 1.12;
      this.spawnText(this.px, this.py - 68, '九纹已满 · 威能增幅！', '#fde047', 24);
      return;
    }
    this.runeCount++;
    const r = RUNES_NINE[this.runeCount - 1];
    this.audio.sfx('realm');
    this.flash(0xfbbf24, 0.35);
    this.showBanner(`天元笔第 ${this.runeCount} 道源纹点亮 ·「${r.name}」`, r.desc, '#fbbf24');
    this.spawnText(this.px, this.py - 74, `源纹觉醒：${r.name}`, '#fef08a', 28);
  }

  private realmName(): string { return REALMS[Math.min(REALMS.length - 1, this.realmIndex)]; }

  // ---------------- Skills ----------------
  protected handleInput() {
    if (this.justPressed.has('Space') || this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) this.tryDash();
    if (this.justPressed.has('KeyQ') || this.justPressed.has('Tab')) this.switchForm();
    if (this.justPressed.has('KeyE')) this.castESkill();
    if (this.justPressed.has('KeyR')) this.castGrind();
    if (this.justPressed.has('KeyC')) this.castDragon();
    if (this.justPressed.has('Digit1')) this.castAssistYao();
    if (this.justPressed.has('Digit2')) this.castSilver();
    // F / right mouse hold draw runes handled in onFixedGame via heldCodes/rightDown/drawingRune
  }

  private castESkill() {
    if (this.phase !== 'playing' || this.cd('skillE') > 0) return;
    if (this.mp < 30) { this.spawnText(this.px, this.py - 52, '源气不足！', '#60a5fa', 20); return; }
    this.mp -= 30;
    this.setCd('skillE', 5.5);
    if (this.form === 'wen') {
      // 小天源术·大风雷: 3 lightning strikes around target anchor
      const target = this.nearestEnemy(560) || { x: this.px + Math.cos(this.faceAngle) * 180, y: this.py + Math.sin(this.faceAngle) * 180 };
      for (let i = 0; i < 3; i++) {
        const x = target.x + (i - 1) * 78 + (this.rng() - 0.5) * 30;
        const y = target.y + (i === 1 ? -30 : 40);
        this.strikes.push({ x, y, t: 0, warn: 0.42 + i * 0.16, dmg: (75 + this.realmIndex * 22) * this.dmgMult, radius: 125, color: 0xa855f7, kind: 'skill' });
      }
      this.audio.sfx('thunder');
      this.spawnText(this.px, this.py - 62, '小天源术 · 大风雷！', '#c084fc', 25);
      this.showBark('zy', '周元', '天元笔引动风雷——大风雷，落！', C.zy.color);
    } else {
      // 龙碑手·碎山裂地: massive golden palm slam in front
      const hx = this.px + Math.cos(this.faceAngle) * 135, hy = this.py + Math.sin(this.faceAngle) * 135;
      this.burst(hx, hy, 48, 0xfbbf24, 360, 0.7, 0.5);
      this.cameras.main.shake(360, 0.014);
      this.hitStopT = 0.06;
      this.audio.sfx('thunder');
      this.spawnText(hx, hy - 80, '龙碑手 · 碎山！', '#fbbf24', 28);
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (Math.hypot(e.x - hx, e.y - hy) < 190 + e.r) {
          this.damageEnemy(e, (95 + this.realmIndex * 28) * this.dmgMult, 'longbei', this.hasRune(5) || true);
          if (!e.isBoss) {
            const a = Math.atan2(e.y - this.py, e.x - this.px);
            e.x += Math.cos(a) * 90; e.y += Math.sin(a) * 90;
          }
          e.stunT = Math.max(e.stunT, 1.0);
        }
      }
    }
    this.syncHud(true);
  }

  private castGrind() {
    if (this.phase !== 'playing' || this.cd('grind') > 0) return;
    this.setCd('grind', 12 * this.soulGrindCdMult);
    this.shieldAuraT = 4.5 + (this.levels['soul_grind'] || 0) * 0.7;
    this.audio.sfx('realm');
    this.burst(this.px, this.py, 36, 0x94a3b8, 280, 0.6);
    // Push away and stun nearby enemies + clear close bullets
    for (const b of this.eBullets) {
      if (b.active && Math.hypot(b.x - this.px, b.y - this.py) < 240) { b.active = false; b.sprite.setVisible(false); this.burst(b.x, b.y, 2, 0xfbbf24, 60, 0.3); }
    }
    for (const e of this.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < 290 + e.r) {
        e.stunT = Math.max(e.stunT, e.isBoss ? 1.1 : 2.4);
        if (!e.isBoss && d > 1) { e.x += ((e.x - this.px) / d) * 110; e.y += ((e.y - this.py) / d) * 110; }
        this.damageEnemy(e, (35 + this.realmIndex * 8) * this.dmgMult, 'grind', true, false);
      }
    }
    this.hp = Math.min(this.maxHp, this.hp + 12);
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 25);
    this.spawnText(this.px, this.py - 70, '混沌神磨 · 神魂镇狱！', '#e2e8f0', 26);
    this.showBark('yy', '夭夭', '神磨一转，神魂归寂。趁现在重整源气！', C.yy.color);
  }

  private castDragon() {
    if (this.phase !== 'playing' || this.ultT > 0 || this.qiEnergy < 100) return;
    this.qiEnergy = 0;
    this.ultT = 11 + this.ultDurationBonus;
    this.ultBreathT = 0.8;
    this.ultTick = 0;
    this.invulnT = Math.max(this.invulnT, 1.0);
    this.audio.sfx('dragon');
    this.flash(0xfbbf24, 0.55);
    this.cameras.main.shake(650, 0.016);
    this.showBanner('祖龙变 · 九爪紫金神龙降临！', this.hasRune(9) ? '第 9 纹「天元」共鸣 —— 天元黑界展开，囚禁诸天！' : '圣龙法相盘空，龙息焚尽八荒！', '#fbbf24');
    this.showBark('zy', '周元', '祖龙经圆满——圣龙真身，给我破！', C.zy.color);
    // Dragon roar shockwave converts nearby enemy bullets to golden origin bolts
    for (const b of this.eBullets) {
      if (b.active && Math.hypot(b.x - this.px, b.y - this.py) < 500) {
        const a = Math.atan2(this.py - b.y, this.px - b.x) + (this.rng() - 0.5) * 3;
        b.active = false; b.sprite.setVisible(false);
        this.spawnPB(this.px, this.py, a, 680, 45 * this.dmgMult, { tex: 'pr_ink', r: 13, pierce: 2 });
      }
    }
    if (this.hasRune(9)) {
      this.blackDomainT = 8.5;
      for (const e of this.enemies) {
        if (e.active) e.stunT = Math.max(e.stunT, e.isBoss ? 7.5 : 8.5);
      }
      this.audio.sfx('thunder');
    }
    this.syncHud(true);
  }

  private castAssistYao() {
    if (this.phase !== 'playing' || this.cd('assist1') > 0) return;
    this.setCd('assist1', 12);
    const target = this.nearestEnemy(620) || { x: this.px + Math.cos(this.faceAngle) * 160, y: this.py + Math.sin(this.faceAngle) * 160 };
    this.audio.sfx('realm');
    this.burst(target.x, target.y, 42, 0x67e8f9, 320, 0.8);
    this.spawnText(target.x, target.y - 70, '夭夭 · 冰凰神魂决', '#67e8f9', 26);
    this.showBark('yy', '夭夭', '雕虫小技。——冰莲，开。', C.yy.color);
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (Math.hypot(e.x - target.x, e.y - target.y) < 230 + e.r) {
        this.damageEnemy(e, (85 + this.realmIndex * 20) * this.yaoPower * (this.hasRune(8) ? 1.4 : 1), 'yao', true);
        e.slowT = 3.5;
        if (!e.isBoss) e.stunT = Math.max(e.stunT, 1.8 + (this.levels['yaoyao_art'] || 0) * 0.3);
      }
    }
  }

  private castSilver() {
    if (this.phase !== 'playing' || this.cd('assist2') > 0) return;
    this.setCd('assist2', 15);
    const holy = (this.levels['silver_king'] || 0) > 0 || this.hasRune(8);
    const u = this.silverUnits[0];
    u.active = true; u.x = this.px + 60; u.y = this.py - 40;
    u.life = this.silverDuration + (holy ? 4 : 0);
    u.atkT = 0; u.holy = holy;
    u.sprite.setTint(holy ? 0xfde047 : 0xffffff).setScale(holy ? 0.56 : 0.5).setVisible(true);
    this.audio.sfx('switch');
    this.spawnText(this.px + 40, this.py - 60, holy ? '圣银战傀，降临！' : '天源战傀 · 银影，参战！', holy ? '#fde047' : '#e2e8f0', 24);
  }

  // ---------------- Damage / Progression ----------------
  protected onPlayerBulletHit(e: AEnemy, b: ABullet) {
    if (this.venomPower > 0 || (this.hasRune(2) && b.kind === 'ink')) {
      const stacks = this.venomPower > 0 ? 2 + this.venomPower : 1;
      e.poison = Math.min(30, e.poison + stacks);
      e.poisonT = 4.5;
    }
    if (this.lifesteal > 0 || this.hasRune(2)) {
      const heal = (0.6 + this.lifesteal) * (e.isBoss ? 0.35 : 1);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.mp = Math.min(this.maxMp, this.mp + 1.6);
    }
    // Quicken / thunder card proc handled via bolt kind in cast loop
  }

  protected damageScale(_e: AEnemy, _tag: string, pierceShield: boolean): number {
    let m = this.dmgMult * (1 + this.realmIndex * 0.16);
    if (this.ultT > 0) m *= 1.45;
    if (this.runeCount >= 7) m *= 1.25;
    // Standing in rune field boosts source arts damage
    if (this.insideRuneField(this.px, this.py)) m *= 1.2;
    return m * (pierceShield ? 1.08 : 1);
  }

  protected onEnemyKilled(e: AEnemy) {
    this.qiEnergy = Math.min(100, this.qiEnergy + (e.isBoss ? 35 : 2.4));
    this.qiExp += 1;
    // Dendro/poison burst passive (怨龙毒 death explosion)
    if ((this.venomPower > 0 || this.hasRune(2)) && e.poison > 3) {
      this.burst(e.x, e.y, 14, 0xc026d3, 200, 0.5);
      for (const m of this.enemies) {
        if (m.active && m !== e && Math.hypot(m.x - e.x, m.y - e.y) < 105) {
          this.damageEnemy(m, (22 + this.venomPower * 14) * this.dmgMult, 'venom_blast', true, false);
          m.poison = Math.max(m.poison, 4); m.poisonT = 4;
          if (this.phase !== 'playing') return;
        }
      }
    }
    // 6th rune 吞魂
    if (this.hasRune(6)) {
      this.mp = Math.min(this.maxMp, this.mp + 6);
      const t = this.nearestEnemy(520, e.x, e.y);
      if (t) this.spawnPB(e.x, e.y, Math.atan2(t.y - e.y, t.x - e.x), 620, 28 * this.dmgMult, { tex: 'pr_orb', r: 12, homing: 4, pierce: 1, scale: 0.9 });
    }
    this.qiRegenOnKill();
  }

  private qiRegenOnKill() {
    if (this.qiRegenBonus > 0) {
      this.mp = Math.min(this.maxMp, this.mp + this.qiRegenBonus);
      this.hp = Math.min(this.maxHp, this.hp + this.qiRegenBonus * 0.35);
    }
  }

  protected onBossKilled(_e: AEnemy) {
    this.wuhuangDrainField.active = false;
    this.shengCrossList = [];
    this.strikes = this.strikes.filter((s) => s.kind !== 'boss');
    if (this.actIndex === 0) {
      this.enterCamp({ ...this.buildCampData(0), options: this.campOpts });
    } else if (this.actIndex === 1) {
      this.qiPct = Math.min(100, this.qiPct + 56);
      this.burst(this.px, this.py, 90, 0xfbbf24, 420, 1.2, 0.6);
      this.showBanner('圣龙气运大回收！', `圣龙气运完整度提升至 ${this.qiPct}% · 九爪金龙虚影觉醒`, '#fbbf24');
      this.enterCamp({ ...this.buildCampData(1), options: this.campOpts });
    } else {
      this.qiPct = 100;
      this.realmIndex = Math.max(this.realmIndex, 9);
      this.scheduleEndingSafe(500, () => this.triggerYuanEnding());
    }
  }

  protected advanceStage() {
    if (this.actIndex === 0 && this.phase === 'playing' && this.portalOpen) {
      this.enterCamp({ ...this.buildCampData(0), options: this.campOpts });
      return;
    }
    super.advanceStage();
  }

  protected triggerLevelUp() {
    // Call base level-up (opens card selection)
    super.triggerLevelUp();
    // Determine whether a major realm breakthrough is pending after choosing cards
    const lv = this.level;
    if (this.realmIndex < REALMS.length - 1 && REALM_LEVELS[this.realmIndex] <= lv) {
      this.pendingBreakthrough = true;
    }
  }

  protected pickChoice(idx: number) {
    const wasPending = this.pendingBreakthrough;
    super.pickChoice(idx);
    if (wasPending && this.phase === 'playing') {
      this.pendingBreakthrough = false;
      this.beginTribulation();
    }
  }

  // ---------------- Heavenly Tribulation ----------------
  private beginTribulation() {
    this.tribulationLeft = 5.6;
    this.tribSpawnT = 0.3;
    this.audio.sfx('thunder');
    this.flash(0xa855f7, 0.4);
    this.showBanner(`境界突破 · 冲击「${REALMS[Math.min(REALMS.length - 1, this.realmIndex + 1)]}」`, '天劫雷罚降临！在紫金神雷之间活下来，撑过 5.5 秒！', '#c084fc');
    this.showBark('yy', '夭夭', '天劫来了！引雷入体淬炼气府，但别被雷心正面劈中——必要时开启神磨力场！', C.yy.color);
  }

  private finishTribulation() {
    this.tribulationLeft = 0;
    this.realmIndex = Math.min(REALMS.length - 1, this.realmIndex + 1);
    this.runeTier = Math.min(9, this.realmIndex + 1);
    this.maxHp += 20;
    this.hp = this.maxHp;
    this.maxShieldHp += 18;
    this.shieldHp = this.maxShieldHp;
    this.maxMp += 14;
    this.mp = this.maxMp;
    this.shieldAuraT = Math.max(this.shieldAuraT, 2.0);
    this.audio.sfx('realm');
    this.flash(0xfbbf24, 0.7);
    this.cameras.main.shake(600, 0.016);
    this.burst(this.px, this.py, 90, 0xfbbf24, 480, 1.1, 0.65);
    this.lightNextRune();
    // Golden shockwave clears enemy bullets & hurts enemies
    for (const b of this.eBullets) { if (b.active) { b.active = false; b.sprite.setVisible(false); } }
    for (const e of this.enemies) {
      if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 360) {
        this.damageEnemy(e, (90 + this.realmIndex * 30) * this.dmgMult, 'trib_wave', true);
        if (this.phase !== 'playing') return;
      }
    }
    this.showBanner(`渡劫成功 · ${this.realmName()}`, `源气星辰暴涨！天元笔点亮至第 ${this.runeCount} 道源纹`, '#fbbf24');
    this.showBark('zy', '周元', `${this.realmName()}——过去的桎梏，今日尽数破开！`, C.zy.color);
    this.syncHud(true);
  }

  // ---------------- Mob & Boss AI ----------------
  protected mobAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    const spd = e.speed * (e.slowT > 0 ? 0.42 : 1);
    if (e.kind === 'ene_crow') {
      const strafe = Math.sin(e.aiT * 3) * 0.7;
      e.x += (ux + uy * strafe) * spd * dt;
      e.y += (uy - ux * strafe) * spd * dt;
      return;
    }
    if (e.kind === 'ene_puppet') {
      e.x += ux * spd * dt; e.y += uy * spd * dt;
      e.shootT -= dt;
      if (e.shootT <= 0 && d < 380) {
        e.shootT = 3.2;
        for (let i = -2; i <= 2; i++) this.spawnEB(e.x, e.y, Math.atan2(this.py - e.y, this.px - e.x) + i * 0.22, 230, e.dmg * 0.7, { tex: 'pr_orb', r: 11 });
      }
      return;
    }
    e.x += ux * spd * dt; e.y += uy * spd * dt;
    if (e.kind === 'ene_rogue') {
      e.shootT -= dt;
      if (e.shootT <= 0 && d < 660) {
        e.shootT = 2.4 + this.rng() * 0.8;
        this.spawnEB(e.x, e.y, Math.atan2(this.py - e.y, this.px - e.x), 340, e.dmg * 0.8, { tex: 'pr_crystal', r: 11, scale: 0.8 });
      }
    }
  }

  protected bossAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    e.aiT += dt;
    e.shootT -= dt;
    e.stateT -= dt;

    if (e.kind === 'boss_wuhuang') {
      const rage = e.hp < e.maxHp * 0.5;
      // Qi drain ritual field
      if (this.wuhuangDrainField.active) {
        const f = this.wuhuangDrainField;
        f.t -= dt;
        const dist = Math.hypot(this.px - f.x, this.py - f.y);
        if (dist < 210) {
          // Inside ritual field: drains Qi & HP unless in rune field or grind aura
          const prot = this.insideRuneField(this.px, this.py) || this.shieldAuraT > 0;
          this.qiEnergy = Math.max(0, this.qiEnergy - (prot ? 1 : 4) * dt);
          if (!prot && this.frameCount % 20 === 0) this.applyDamageSafe(3.5, f.x, f.y);
        }
        if (f.t <= 0) this.wuhuangDrainField.active = false;
      }

      if (e.state === 0) {
        const tangent = Math.cos(e.aiT * 0.6) > 0 ? 1 : -1;
        const move = d > 260 ? 1 : -0.3;
        e.x += (ux * move - uy * tangent * 0.7) * e.speed * dt;
        e.y += (uy * move + ux * tangent * 0.7) * e.speed * dt;
        this.bossSub = rage ? '蟒雀狂舞 · 躲开紫色螺旋火雨与冲锋！' : '蟒雀化形 · 小心紫色气运阵（阵内会流失圣龙能量！）';

        if (e.shootT <= 0) {
          e.shootT = rage ? 1.35 : 1.85;
          const base = Math.atan2(this.py - e.y, this.px - e.x);
          for (let i = -3; i <= 3; i++) { const b = this.spawnEB(e.x, e.y, base + i * 0.17, 305, e.dmg * 0.75, { tex: 'pr_orb', r: 12 }); if (b) b.sprite.setTint(0xa855f7); }
          if (rage) {
            for (let k = 0; k < 10; k++) this.spawnEB(e.x, e.y, (k / 10) * Math.PI * 2 + this.elapsed, 220, e.dmg * 0.65, { tex: 'pr_orb', r: 10 });
          }
        }
        // Periodic python coil spiral
        if (Math.floor(e.aiT / 4.5) !== Math.floor((e.aiT - dt) / 4.5)) {
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            const b = this.spawnEB(e.x, e.y, a, 190 + (k % 2) * 60, e.dmg * 0.65, { tex: 'pr_crescent', r: 12, kind: 'crescent', scale: 1.1 });
            if (b) b.sprite.setTint(0xc084fc);
          }
          this.audio.sfx('poison');
        }
        // Start drain field or dash
        if (e.stateT <= 0) {
          if (this.rng() < 0.55) {
            e.state = 3; e.stateT = 1.5;
            this.wuhuangDrainField = { x: this.px, y: this.py, t: 2.4, maxT: 2.4, active: true };
            this.showBark('wh', '武煌', '你的圣龙气运……还是乖乖还给我吧！蟒吞苍穹！', C.wh.color);
            this.audio.sfx('system');
          } else {
            e.state = 1; e.stateT = 0.85; e.tx = ux; e.ty = uy;
          }
        }
      } else if (e.state === 1) {
        this.bossSub = '武煌重戟冲锋预警 · 闪避或绕后！';
        e.tx = ux; e.ty = uy;
        if (e.stateT <= 0) { e.state = 2; e.stateT = 0.4; this.audio.sfx('slash'); }
      } else if (e.state === 2) {
        e.x += e.tx * 680 * dt; e.y += e.ty * 680 * dt;
        if (e.stateT <= 0) { e.state = 0; e.stateT = 3.0; e.shootT = 0.6; }
      } else if (e.state === 3) {
        // Casting drain ritual - stationary and vulnerable!
        if (e.stateT <= 0) { e.state = 0; e.stateT = 3.2; }
      }
      return;
    }

    if (e.kind === 'boss_shengyuan') {
      const rage = e.hp < e.maxHp * 0.5;
      this.shengyuanDomainT += dt;
      // Sacred domain aura around boss deals erosion to player outside rune fields
      const dToPlayer = Math.hypot(this.px - e.x, this.py - e.y);
      if (dToPlayer < 330 && this.shieldAuraT <= 0 && !this.insideRuneField(this.px, this.py)) {
        if (this.frameCount % 30 === 0) this.applyDamageSafe(3.2, e.x, e.y);
      }
      this.bossSub = rage ? '圣神降临 · 圣莲光矛与十字圣裁齐发，保持走位！' : '圣纹法域展开 · 在源纹阵内或神磨力场中可抵抗法域侵蚀';

      // Sacred lotus rotating lances
      if (e.shootT <= 0) {
        e.shootT = rage ? 1.2 : 1.7;
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let i = -2; i <= 2; i++) {
          const l = this.spawnEB(e.x, e.y, base + i * 0.2, 360, e.dmg * 0.72, { tex: 'pr_lance', r: 11, scale: 1.0, kind: 'holy' });
          if (l) l.sprite.setTint(0xfde047);
        }
      }

      // Cross holy judgment marks
      this.shengCrossT -= dt;
      if (this.shengCrossT <= 0) {
        this.shengCrossT = rage ? 3.2 : 4.6;
        this.shengCrossList.push({ x: this.px, y: this.py, t: 0, warn: 1.05 });
        if (rage) this.shengCrossList.push({ x: Math.max(120, Math.min(WORLD_W - 120, this.px + (this.rng() - 0.5) * 420)), y: Math.max(120, Math.min(WORLD_H - 120, this.py + (this.rng() - 0.5) * 320)), t: 0, warn: 1.25 });
        this.audio.sfx('system');
      }

      // Halo converging ring in rage
      if (Math.floor(e.aiT / 6.5) !== Math.floor((e.aiT - dt) / 6.5)) {
        const safeAngle = this.rng() * Math.PI * 2;
        for (let k = 0; k < 30; k++) {
          const a = (k / 30) * Math.PI * 2;
          let diff = Math.abs(Phaser.Math.Angle.Wrap(a - safeAngle));
          if (diff < 0.42) continue; // safe gap!
          const sx = e.x + Math.cos(a) * 430, sy = e.y + Math.sin(a) * 430;
          { const b = this.spawnEB(sx, sy, Math.atan2(this.py - sy, this.px - sx), 195, e.dmg * 0.68, { tex: 'pr_orb', r: 12 }); if (b) b.sprite.setTint(0xfacc15); }
        }
        this.showBark('sy', '圣元', '蝼蚁们，在圣光的洪流中化为尘埃吧！', C.sy.color);
      }
    }
  }

  private applyDamageSafe(dmg: number, sx: number, sy: number) {
    if (this.phase !== 'playing') return;
    this.shieldHp = Math.max(0, this.shieldHp - dmg * 0.5);
    this.hurtPlayerBase(dmg, sx, sy);
  }

  // ---------------- Fixed Game Loop ----------------
  protected onFixedGame(dt: number) {
    this.formSwitchCd = Math.max(0, this.formSwitchCd - dt);
    this.mp = Math.min(this.maxMp, this.mp + this.mpRegen * dt * (this.ultT > 0 ? 5 : 1));
    this.qiEnergy = Math.min(100, this.qiEnergy + (1.8 + this.realmIndex * 0.25) * dt);
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 2.2 * dt);

    // Slash marks fade by sim dt
    for (let i = this.slashMarks.length - 1; i >= 0; i--) {
      this.slashMarks[i].life -= dt;
      if (this.slashMarks[i].life <= 0) this.slashMarks.splice(i, 1);
    }

    // Heavenly tribulation strikes update & tick
    if (this.tribulationLeft > 0) {
      this.tribulationLeft -= dt;
      this.tribSpawnT -= dt;
      if (this.tribSpawnT <= 0) {
        this.tribSpawnT = 0.55;
        // Spawn lightning near player (predictable position with warning circle)
        const ang = this.rng() * Math.PI * 2;
        const dist = this.rng() * 110;
        this.strikes.push({ x: this.px + Math.cos(ang) * dist, y: this.py + Math.sin(ang) * dist, t: 0, warn: 0.85, dmg: 20 + this.realmIndex * 3, radius: 78, color: 0xc084fc, kind: 'trib' });
        if (this.rng() < 0.4) {
          this.strikes.push({ x: this.px + (this.rng() - 0.5) * 360, y: this.py + (this.rng() - 0.5) * 260, t: 0, warn: 1.0, dmg: 20, radius: 82, color: 0xfbbf24, kind: 'trib' });
        }
      }
      // Slow down ambient mob spawning during tribulation for focus
      if (this.tribulationLeft <= 0) {
        this.tribulationLeft = 0;
        this.finishTribulation();
      }
    }

    // Lightning strike warnings -> strikes
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.t += dt;
      if (s.t >= s.warn) {
        this.burst(s.x, s.y, 24, s.color, 260, 0.55);
        this.audio.sfx('thunder');
        this.cameras.main.shake(140, 0.005);
        if (s.kind === 'boss') {
          const dx = this.px - s.x, dy = this.py - s.y;
          if (Math.abs(dx) < 48 || Math.abs(dy) < 48) {
            if (Math.hypot(dx, dy) < 300) this.hurtPlayerBase(s.dmg, s.x, s.y);
          }
          if (this.phase !== 'playing') return;
        } else if (s.kind === 'trib') {
          if (Math.hypot(this.px - s.x, this.py - s.y) < s.radius) {
            const prot = this.shieldAuraT > 0 ? 0.4 : this.insideRuneField(this.px, this.py) ? 0.55 : 1;
            this.hurtPlayerBase(s.dmg * prot, s.x, s.y);
            if (this.phase !== 'playing') return;
          }
        } else {
          // Player skill lightning hits enemies in radius
          for (const e of this.enemies) {
            if (e.active && Math.hypot(e.x - s.x, e.y - s.y) < s.radius + e.r * 0.5) {
              this.damageEnemy(e, s.dmg, 'thunder_skill', true);
              e.stunT = Math.max(e.stunT, 0.7);
              if (this.phase !== 'playing') return;
            }
          }
        }
        this.strikes.splice(i, 1);
      }
    }

    // Boss cross zones (shengyuan)
    for (let i = this.shengCrossList.length - 1; i >= 0; i--) {
      const z = this.shengCrossList[i];
      z.t += dt;
      if (z.t >= z.warn) {
        this.burst(z.x, z.y, 30, 0xfbbf24, 300, 0.65);
        this.audio.sfx('thunder');
        const dx = this.px - z.x, dy = this.py - z.y;
        if ((Math.abs(dx) < 48 && Math.abs(dy) < 290) || (Math.abs(dy) < 48 && Math.abs(dx) < 290)) {
          this.hurtPlayerBase(24 + this.actIndex * 2, z.x, z.y);
          if (this.phase !== 'playing') return;
        }
        this.shengCrossList.splice(i, 1);
      }
    }

    // Rune field drawing (hold F / right mouse / touch guard button)
    const wantDraw = this.drawingRune || this.heldCodes.has('KeyF') || this.rightDown;
    this.shieldAuraT = Math.max(0, this.shieldAuraT - dt);

    for (const f of this.runeFields) {
      if (!f.active) continue;
      f.life -= dt;
      f.tick -= dt;
      if (f.life <= 0) { f.active = false; continue; }
      if (f.tick <= 0) {
        f.tick = 0.32;
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (Math.hypot(e.x - f.x, e.y - f.y) < f.r + e.r * 0.4) {
            this.damageEnemy(e, (12 + this.realmIndex * 3.2 + f.tier * 4) * this.runeFieldDmg * (this.hasRune(8) ? 1.8 : 1), 'runefield', this.hasRune(5), false);
            e.slowT = 0.65;
            if (this.phase !== 'playing') return;
          }
        }
      }
    }

    if (wantDraw && this.mp > 2) {
      this.mp -= 10 * dt;
      this.runeHoldTick -= dt;
      // Check if standing near an existing field -> refresh/reinforce it, else create new
      let near: RuneField | undefined;
      for (const f of this.runeFields) if (f.active && Math.hypot(f.x - this.px, f.y - this.py) < 70) { near = f; break; }
      if (!near && this.runeHoldTick <= 0) {
        this.runeHoldTick = 0.25;
        const inactive = this.runeFields.find((f) => !f.active);
        let field = inactive;
        const activeCount = this.runeFields.filter((f) => f.active).length;
        if (!field || activeCount >= this.runeMaxFields) {
          field = this.runeFields.filter((f) => f.active).sort((a, b) => a.life - b.life)[0];
        }
        if (field) {
          const colors = [0x5eead4, 0x38bdf8, 0xa855f7, 0xfbbf24, 0xf97316, 0x4ade80, 0xe879f9, 0xfacc15, 0xffffff];
          field.active = true; field.x = this.px; field.y = this.py + 8;
          field.r = 155 + this.runeRadiusBonus + this.runeTier * 4;
          field.maxLife = 10 + this.runeTier * 1.2;
          field.life = field.maxLife;
          field.color = colors[Math.min(colors.length - 1, this.runeTier - 1)];
          field.tier = this.runeTier;
          field.tick = 0.05;
          this.audio.sfx('brush');
          this.spawnText(field.x, field.y - 60, `${this.chineseTier(this.runeTier)}品源纹阵`, '#fbbf24', 18);
        }
      }
    } else {
      this.runeHoldTick = 0;
    }

    // Basic attacks (Wen = ink bolts, Wu = heavy brush cleave + short-range shockwave)
    this.fireT -= dt;
    const rate = this.form === 'wen' ? 0.25 : 0.42;
    const interval = rate * (this.ultT > 0 ? 0.65 : 1) * (this.runeCount >= 7 ? 0.88 : 1);
    if (this.fireT <= 0) {
      this.fireT = interval;
      this.shotCounter++;
      if (this.ultT > 0) {
        // Dragon breath orbs in ult
        for (let i = -1; i <= 1; i++) {
          const a = this.faceAngle + i * 0.14;
          this.spawnPB(this.px + Math.cos(a) * 26, this.py - 10 + Math.sin(a) * 26, a, 820, (34 + this.realmIndex * 8) * this.dmgMult, { tex: 'pr_ink', r: 17, pierce: 5, scale: 1.45, kind: 'dragon_orb' });
        }
        this.audio.sfx('zolt');
      } else if (this.form === 'wen') {
        const count = (this.hasRune(3) ? 4 : 2) + Math.floor((this.levels['brush_master'] || 0) / 3);
        for (let i = 0; i < count; i++) {
          const a = this.faceAngle + (i - (count - 1) / 2) * (this.hasRune(3) ? 0.14 : 0.12);
          this.spawnPB(this.px, this.py - 12, a, 760, (16 + this.realmIndex * 2.5) * this.dmgMult, { tex: 'pr_ink', r: 12, pierce: 1 + (this.hasRune(3) ? 1 : 0) + Math.min(3, Math.floor((this.levels['brush_master'] || 0) / 2)), kind: 'ink', scale: 1.0 });
        }
        this.audio.sfx('brush');
      } else {
        // Wu form: heavy giant brush sweep melee arc + flying shockwave
        const range = 175 + (this.runeCount >= 3 ? 20 : 0);
        this.slashMarks.push({ x: this.px, y: this.py - 10, a: this.faceAngle, r: 112, life: 0.26, color: 0xfbbf24, w: 22 });
        this.slashMarks.push({ x: this.px, y: this.py - 10, a: this.faceAngle + 0.35, r: 135, life: 0.22, color: 0xfef08a, w: 10 });
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dx = e.x - this.px, dy = e.y - this.py;
          const d = Math.hypot(dx, dy);
          if (d < range + e.r) {
            const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.faceAngle));
            if (diff < 1.25) {
              this.damageEnemy(e, (32 + this.realmIndex * 5 + this.venomPower * 4) * this.dmgMult, 'wu_sweep', true);
              if (this.phase !== 'playing') return;
              if (!e.isBoss && d > 1) { e.x += (dx / d) * 34; e.y += (dy / d) * 34; }
              if (this.venomPower > 0 || this.hasRune(2)) { e.poison = Math.min(30, e.poison + 2 + this.venomPower); e.poisonT = 4.5; }
            }
          }
        }
        // Small long-range spear-wave projectile so Wu still reaches far
        this.spawnPB(this.px, this.py - 12, this.faceAngle, 640, (20 + this.realmIndex * 4) * this.dmgMult, { tex: 'pr_rune', r: 14, pierce: 2, kind: 'rune_wave' });
        this.audio.sfx('slash');
      }

      // 4th rune 万鲸: Ancient Whale giant beam every 3 attacks
      if (this.hasRune(4) && this.shotCounter % 3 === 0) {
        this.spawnPB(this.px, this.py - 12, this.faceAngle, 880, (70 + this.realmIndex * 18) * this.dmgMult, { tex: 'pr_ink', r: 32, pierce: 99, life: 1.8, scale: 2.6, kind: 'whale', pierceShield: true });
        this.audio.sfx('dragon');
        this.spawnText(this.px, this.py - 64, '万鲸之力！', '#fde047', 23);
      }

      // 小天源术·大风雷 card: periodic bonus lightning strike on target
      const wl = this.levels['wind_thunder'] || 0;
      if (wl > 0 && this.shotCounter % Math.max(2, 6 - wl) === 0) {
        const t = this.nearestEnemy(540);
        if (t) this.strikes.push({ x: t.x, y: t.y, t: 0, warn: 0.3, dmg: (45 + wl * 25) * this.dmgMult, radius: 100, color: 0xfbbf24, kind: 'skill' });
      }
    }

    // Source stars orbiting (太初源气星辰)
    const starLv = this.levels['star_breath'] || 0;
    const starCount = starLv * 2 + (this.realmIndex >= 3 ? 4 : 0);
    if (starCount > 0) {
      this.starsAngle += dt * 2.4;
      for (let i = 0; i < starCount; i++) {
        const a = this.starsAngle + (i / starCount) * Math.PI * 2;
        const sx = this.px + Math.cos(a) * 115, sy = this.py - 10 + Math.sin(a) * 115;
        // Eat nearby enemy bullets
        for (const b of this.eBullets) {
          if (b.active && Math.hypot(b.x - sx, b.y - sy) < 24) {
            b.active = false; b.sprite.setVisible(false);
            this.burst(sx, sy, 4, 0xfacc15, 90, 0.25, 0.2);
          }
        }
        // Damage enemies touching star (with per-enemy cooldown via touchT)
        for (const e of this.enemies) {
          if (e.active && e.touchT <= 0 && Math.hypot(e.x - sx, e.y - sy) < e.r + 18) {
            this.damageEnemy(e, (14 + this.realmIndex * 3) * this.dmgMult, 'star', true, false);
            if (!e.isBoss) e.touchT = 0.35;
            if (this.phase !== 'playing') return;
          }
        }
      }
    }

    // Yao Yao companion AI & attacks
    const cx = this.px - Math.cos(this.faceAngle) * 82, cy = this.py - Math.sin(this.faceAngle) * 82 + 26 + Math.sin(this.elapsed * 3) * 6;
    this.compX += (cx - this.compX) * Math.min(1, dt * 5.5);
    this.compY += (cy - this.compY) * Math.min(1, dt * 5.5);
    this.partnerSprite.setPosition(this.compX, this.compY).setDepth(Math.round(this.compY)).setFlipX(Math.cos(this.faceAngle) < 0);

    this.compFireT -= dt;
    if (this.compFireT <= 0) {
      this.compFireT = 0.62;
      const t = this.nearestEnemy(650, this.compX, this.compY);
      if (t) {
        const a = Math.atan2(t.y - this.compY, t.x - this.compX);
        for (let k = -1; k <= 1; k++) {
          this.spawnPB(this.compX, this.compY - 12, a + k * 0.12, 680, 18 * this.yaoPower * (this.hasRune(8) ? 1.4 : 1) * this.dmgMult, { tex: 'pr_crystal', r: 12, pierce: 2, kind: 'yao_bolt', scale: 1.0 });
        }
        for (const e of this.enemies) if (e.active && Math.hypot(e.x - t.x, e.y - t.y) < 60) e.slowT = Math.max(e.slowT, 1.0);
      }
    }

    // Tuntun cute pet (follows other side, eats bullets occasionally!)
    this.tuntunAngle += dt * 2;
    const txX = this.px + 65 + Math.cos(this.tuntunAngle) * 22, txY = this.py + 34 + Math.sin(this.tuntunAngle) * 16;
    this.partner2Sprite.setPosition(txX, txY).setDepth(Math.round(txY));
    this.tuntunEatT -= dt;
    if (this.tuntunEatT <= 0) {
      this.tuntunEatT = 0.75;
      for (const b of this.eBullets) {
        if (b.active && Math.hypot(b.x - txX, b.y - txY) < 95) {
          this.burst(b.x, b.y, 6, 0xfb7185, 90, 0.3);
          b.active = false; b.sprite.setVisible(false);
          this.qiEnergy = Math.min(100, this.qiEnergy + 2);
          break;
        }
      }
    }

    // Silver puppet unit
    for (const u of this.silverUnits) {
      if (!u.active) continue;
      u.life -= dt;
      if (u.life <= 0) { u.active = false; u.sprite.setVisible(false); continue; }
      const t = this.nearestEnemy(700, u.x, u.y);
      if (t) {
        const a = Math.atan2(t.y - u.y, t.x - u.x);
        const d = Math.hypot(t.x - u.x, t.y - u.y);
        if (d > 60) { u.x += Math.cos(a) * 340 * dt; u.y += Math.sin(a) * 340 * dt; }
        u.atkT -= dt;
        if (u.atkT <= 0 && d < 135) {
          u.atkT = 0.42;
          this.slashMarks.push({ x: u.x, y: u.y, a, r: 85, life: 0.22, color: u.holy ? 0xfde047 : 0xe2e8f0, w: 14 });
          this.damageEnemy(t, (u.holy ? 56 : 30) * this.silverPower * this.dmgMult, 'silver', true);
          if (this.phase !== 'playing') return;
        }
        u.sprite.setFlipX(Math.cos(a) < 0);
      } else {
        u.x += ((this.px + 90) - u.x) * dt * 2; u.y += ((this.py - 50) - u.y) * dt * 2;
      }
      u.sprite.setPosition(u.x, u.y).setDepth(Math.round(u.y));
    }

    // Ultimate Dragon form (祖龙变) + dragon breath beam + black domain
    if (this.ultT > 0) {
      this.ultT -= dt;
      this.dragonAngle += dt * 3.6;
      this.ultTick -= dt;
      if (this.ultTick <= 0) {
        this.ultTick = 0.28;
        // Spiral golden dragon damages enemies along its coils
        for (let seg = 0; seg < 10; seg++) {
          const a = this.dragonAngle - seg * 0.28;
          const r = 135 + Math.sin(this.elapsed * 4 + seg * 0.5) * 35 + seg * 5;
          const sx = this.px + Math.cos(a) * r, sy = this.py - 14 + Math.sin(a) * r * 0.78;
          this.burst(sx, sy, 1, seg % 2 ? 0xfbbf24 : 0xfde047, 20, 0.22, 0.42);
          for (const e of this.enemies) {
            if (e.active && Math.hypot(e.x - sx, e.y - sy) < e.r + 34) {
              this.damageEnemy(e, (20 + this.realmIndex * 5) * this.dmgMult, 'dragon_coil', true, false);
              if (this.phase !== 'playing') return;
            }
          }
        }
      }
      // Periodic wide dragon breath stream
      this.ultBreathT -= dt;
      if (this.ultBreathT < 0.65 && this.ultBreathT > 0) {
        // Breath beam along faceAngle
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dx = e.x - this.px, dy = e.y - this.py;
          const proj = dx * Math.cos(this.faceAngle) + dy * Math.sin(this.faceAngle);
          const perp = Math.abs(dx * Math.sin(this.faceAngle) - dy * Math.cos(this.faceAngle));
          if (proj > -30 && proj < 900 && perp < 70 + e.r) {
            this.damageEnemy(e, (28 + this.realmIndex * 6) * this.dmgMult, 'dragon_breath', true, false);
            if (this.phase !== 'playing') return;
          }
        }
        if (this.frameCount % 3 === 0) {
          const d = 80 + this.rng() * 720;
          this.burst(this.px + Math.cos(this.faceAngle) * d + (this.rng() - 0.5) * 60, this.py - 10 + Math.sin(this.faceAngle) * d + (this.rng() - 0.5) * 60, 2, 0xfbbf24, 80, 0.3, 0.45);
        }
      }
      if (this.ultBreathT <= 0) {
        this.ultBreathT = 2.2;
        this.audio.sfx('dragon');
      }
      if (this.ultT <= 0) this.ultT = 0;
    }

    if (this.blackDomainT > 0) {
      this.blackDomainT -= dt;
      if (this.frameCount % 15 === 0) {
        for (const e of this.enemies) {
          if (e.active) {
            this.damageEnemy(e, (16 + this.realmIndex * 4) * this.dmgMult, 'black_domain', true, false);
            if (this.phase !== 'playing') return;
          }
        }
      }
      // Bosses kept imprisoned
      for (const e of this.enemies) if (e.active && e.isBoss && this.blackDomainT > 0.2) e.stunT = Math.max(e.stunT, 0.4);
    }

    // Stage objective & spawning
    const info = this.stageInfo(this.actIndex);
    if (this.actIndex === 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        this.spawnT = this.tribulationLeft > 0 ? 2.4 : 1.0;
        if (this.activeEnemyCount() < 52) { this.spawnFromPool(); if (this.tribulationLeft <= 0) this.spawnFromPool(); }
      }
      if (!this.portalOpen && this.kills >= info.killTarget) this.openPortal();
      this.objective = this.portalOpen ? '踏入金色传送法阵前往圣迹之地（或点击顶部按钮）' : `击破齐王叛军与源兽：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`;
    } else {
      if (!this.bossSpawnedStage) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = this.tribulationLeft > 0 ? 2.4 : 1.05;
          if (this.activeEnemyCount() < 44) { this.spawnFromPool(); }
        }
        if (this.kills >= info.killTarget) {
          this.bossSpawnedStage = true;
          this.spawnBossNow(this.actIndex === 1 ? 'boss_wuhuang' : 'boss_shengyuan');
          this.bossName = this.actIndex === 1 ? '大武太子 · 武煌（蟒雀吞龙）' : '圣宫之主 · 圣元法相';
          this.bossSub = this.actIndex === 1 ? '蟒蛇气运缠身，小心紫色气运汲取法阵！' : '圣纹法域压制！用源纹阵或神磨力场抵消法域侵蚀！';
          this.showBanner(`宿敌降临 · ${this.bossName}`, this.bossSub, this.actIndex === 1 ? '#f43f5e' : '#fde047');
          this.showBark(this.actIndex === 1 ? 'wh' : 'sy', this.actIndex === 1 ? '武煌' : '圣元', this.actIndex === 1 ? '又是这只蝼蚁……今天我就把你的最后一缕气运也碾碎！' : '圣神之下，皆为尘土。', this.actIndex === 1 ? C.wh.color : C.sy.color);
        } else {
          this.objective = `清剿前锋魔物引出${this.actIndex === 1 ? '武煌' : '圣元法相'}：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`;
        }
      } else {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = 3.4;
          if (this.activeEnemyCount() < 18) this.spawnFromPool();
        }
        this.objective = this.bossRef && this.bossRef.active ? `击败首领：${this.bossName}` : '首领已伏诛！';
      }
    }
  }

  private chineseTier(n: number) {
    const arr = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    return arr[Math.min(arr.length - 1, n)] || String(n);
  }

  private activeEnemyCount() {
    let n = 0;
    for (const e of this.enemies) if (e.active) n++;
    return n;
  }

  private insideRuneField(x: number, y: number): boolean {
    for (const f of this.runeFields) if (f.active && Math.hypot(x - f.x, y - f.y) < f.r) return true;
    return false;
  }

  protected onPlayerBulletHitHook() {}

  // ---------------- Level-up choices ----------------
  protected choicePool() {
    return [
      { id: 'runelight', name: '温养天元笔源纹', sub: '稀有 · 天源兵共鸣', icon: 'gem', color: '#fbbf24', desc: '立即点亮下一道尚未苏醒的天元笔源纹（九道全满则改为全队伤害 +12%）。九纹齐聚可解锁「天元黑界」！', tag: '点亮源纹', maxLevel: 8, apply: () => this.lightNextRune() },
      { id: 'brush_master', name: '天元笔意 · 千钧', sub: '笔锋攻击强化', icon: 'star', color: '#f0b929', desc: '全队伤害提升 16%，源气飞笔额外穿透 +1。', tag: '伤害强化', maxLevel: 5, apply: () => { this.dmgMult *= 1.16; } },
      { id: 'origin_rune', name: '高阶源纹结界', sub: '源纹师品阶提升', icon: 'ring', color: '#38bdf8', desc: '源纹阵伤害 +25%、半径 +22px，可同时维持的源纹阵数量 +1。', tag: '阵法强化', maxLevel: 3, apply: () => { this.runeFieldDmg *= 1.25; this.runeRadiusBonus += 22; this.runeMaxFields += 1; } },
      { id: 'dragon_sutra', name: '祖龙经 · 通天玄蟒气', sub: '核心功法', icon: 'book', color: '#f59e0b', desc: '源气回复速度 +35%，祖龙变（C）持续时间 +2.5 秒，源气能量获取速度提升。', tag: '功法修炼', maxLevel: 4, apply: () => { this.mpRegen *= 1.35; this.ultDurationBonus += 2.5; } },
      { id: 'corrupt_venom', name: '怨龙毒血府', sub: '变异毒源流派', icon: 'drop', color: '#c026d3', desc: '血红气府爆发怨龙毒：攻击使敌人中怨龙毒持续掉血，中毒敌人死亡时炸开毒雾传染周围！', tag: '毒源流派', maxLevel: 4, apply: () => { this.venomPower += 1; } },
      { id: 'soul_grind', name: '混沌神磨观想法', sub: '神魂秘术（R）', icon: 'mirror', color: '#cbd5e1', desc: '混沌神磨力场（R）冷却缩短 15%、持续时间 +0.7 秒，神磨护体期间雷电与法域侵蚀减伤更强。', tag: '神魂防御', maxLevel: 4, apply: () => { this.soulGrindCdMult *= 0.85; } },
      { id: 'star_breath', name: '太初源气星辰', sub: '气府星辰护体', icon: 'star', color: '#fde047', desc: '在周身凝聚 2 颗旋转的源气星辰（高境界额外自带）：碰撞灼烧敌人并撞碎靠近的敌方弹幕！', tag: '环绕防御', maxLevel: 4, apply: () => {} },
      { id: 'yaoyao_art', name: '夭夭的神纹感悟', sub: '伙伴神力', icon: 'users', color: '#67e8f9', desc: '夭夭的寒冰莲与「冰凰神魂」援助伤害 +30%，援助冻结时间延长。', tag: '夭夭强化', maxLevel: 4, apply: () => { this.yaoPower += 0.3; } },
      { id: 'silver_king', name: '圣银战傀改造', sub: '战傀宗秘术', icon: 'shield', color: '#e2e8f0', desc: '召唤的战傀「银影」进化为金色「圣银」，攻击力翻倍且召唤持续时间延长！', tag: '战傀召唤', maxLevel: 2, apply: () => { this.silverPower *= 1.6; } },
      { id: 'wind_thunder', name: '小天源术 · 大风雷', sub: '天雷追袭', icon: 'bolt', color: '#c084fc', desc: '每次出手每数击便引下一道紫色神雷轰击最近敌人，造成范围雷击与眩晕。', tag: '雷法攻击', maxLevel: 4, apply: () => {} },
      { id: 'saint_pupil', name: '圣琉璃之躯', sub: '肉身淬炼', icon: 'heart', color: '#fb7185', desc: '最大生命 +30 并立即回复、源气护体护盾上限 +40，受击减伤提升。', tag: '体魄强化', maxLevel: 4, apply: () => { this.maxHp += 30; this.hp = Math.min(this.maxHp, this.hp + 30); this.maxShieldHp += 40; this.shieldHp = this.maxShieldHp; } },
      { id: 'yuan_light', name: '龙吸术 · 吞纳周天', sub: '续航内功', icon: 'gem', color: '#34d399', desc: '击杀敌人额外回复源气与生命，并在拾取源气珠时获得更多源气回复。', tag: '续航回复', maxLevel: 4, apply: () => { this.qiRegenBonus += 4; this.lifesteal += 0.5; } },
    ];
  }

  protected pickupExtra(kind: string, val: number): boolean {
    void kind; void val; return false;
  }

  // ---------------- Rendering ----------------
  protected drawExtras(g: Phaser.GameObjects.Graphics, bars: Phaser.GameObjects.Graphics) {
    // Rune fields on ground
    for (const f of this.runeFields) {
      if (!f.active) continue;
      const alpha = Math.min(1, f.life / 1.5);
      g.lineStyle(3, f.color, 0.65 * alpha);
      g.strokeCircle(f.x, f.y, f.r);
      g.lineStyle(2, f.color, 0.4 * alpha);
      g.strokeCircle(f.x, f.y, f.r * 0.76);
      // Rotating octagram / rune bars
      const rot = this.elapsed * 0.9;
      for (let i = 0; i < 8; i++) {
        const a = rot + (i / 8) * Math.PI * 2;
        const x1 = f.x + Math.cos(a) * f.r * 0.76, y1 = f.y + Math.sin(a) * f.r * 0.76;
        const x2 = f.x + Math.cos(a + 0.35) * f.r * 0.98, y2 = f.y + Math.sin(a + 0.35) * f.r * 0.98;
        g.lineStyle(3, f.color, 0.55 * alpha).lineBetween(x1, y1, x2, y2);
        g.fillStyle(f.color, 0.8 * alpha).fillCircle(f.x + Math.cos(a) * f.r * 0.58, f.y + Math.sin(a) * f.r * 0.58, 4);
      }
      // Center glyph seal
      g.lineStyle(2, 0xffffff, 0.45 * alpha).strokeRect(f.x - 18, f.y - 18, 36, 36);
    }

    // Rune pen brush tip sparkles when drawing
    if ((this.drawingRune || this.heldCodes.has('KeyF') || this.rightDown) && this.mp > 2) {
      g.lineStyle(3, 0xfbbf24, 0.8).lineBetween(this.px, this.py - 20, this.px, this.py + 10);
      g.lineStyle(2, 0xfef08a, 0.5).strokeCircle(this.px, this.py + 8, 30 + Math.sin(this.elapsed * 20) * 8);
    }

    // Chaos god-grinder black-gold shield aura (R)
    if (this.shieldAuraT > 0) {
      const r = 88 + Math.sin(this.elapsed * 8) * 8;
      g.fillStyle(0x0f172a, 0.28).fillCircle(this.px, this.py - 10, r);
      g.lineStyle(5, 0xfbbf24, 0.8).strokeCircle(this.px, this.py - 10, r);
      g.lineStyle(3, 0x64748b, 0.7);
      const rot = this.elapsed * 3;
      for (let i = 0; i < 4; i++) {
        const a = rot + (i / 4) * Math.PI * 2;
        g.lineBetween(this.px + Math.cos(a) * (r - 24), this.py - 10 + Math.sin(a) * (r - 24), this.px + Math.cos(a + 0.6) * r, this.py - 10 + Math.sin(a + 0.6) * r);
      }
      // Grinding stone cap above head
      g.fillStyle(0x1e293b, 0.95).fillCircle(this.px, this.py - 68, 22);
      g.lineStyle(3, 0xfbbf24, 0.9).strokeCircle(this.px, this.py - 68, 22);
    }

    // 天元黑界 (Black domain overlay when rune 9 active)
    if (this.blackDomainT > 0) {
      g.fillStyle(0x050510, Math.min(0.42, this.blackDomainT * 0.1)).fillRect(this.px - 900, this.py - 700, 1800, 1400);
      g.lineStyle(4, 0xa855f7, 0.5 + 0.3 * Math.sin(this.elapsed * 12)).strokeCircle(this.px, this.py, 560);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + this.elapsed * 0.2;
        g.fillStyle(0x6d28d9, 0.5).fillCircle(this.px + Math.cos(a) * 520, this.py + Math.sin(a) * 520, 8);
      }
    }

    // Golden dragon coiling around Zhou Yuan during 祖龙变
    if (this.ultT > 0) {
      // Draw dragon body coils (from tail to head)
      const pts: { x: number; y: number }[] = [];
      for (let seg = 0; seg <= 22; seg++) {
        const a = this.dragonAngle - seg * 0.16;
        const r = 110 + Math.sin(this.elapsed * 4 + seg * 0.4) * 38 + seg * 4;
        pts.push({ x: this.px + Math.cos(a) * r, y: this.py - 14 + Math.sin(a) * r * 0.78 });
      }
      for (let pass = 0; pass < 2; pass++) {
        g.lineStyle(pass === 0 ? 28 : 13, pass === 0 ? 0xb45309 : 0xfde047, pass === 0 ? 0.5 : 0.92);
        g.beginPath();
        for (let i = pts.length - 1; i >= 0; i--) {
          if (i === pts.length - 1) g.moveTo(pts[i].x, pts[i].y);
          else g.lineTo(pts[i].x, pts[i].y);
        }
        g.strokePath();
      }
      // Dragon head
      const head = pts[0];
      g.fillStyle(0xf59e0b, 1).fillCircle(head.x, head.y, 22);
      g.fillStyle(0xfef08a, 1).fillCircle(head.x, head.y, 14);
      g.fillStyle(0xdc2626, 1).fillCircle(head.x + 6, head.y - 6, 4).fillCircle(head.x + 6, head.y + 6, 4);
      // Dragon breath beam
      if (this.ultBreathT < 0.65 && this.ultBreathT > 0) {
        const ex = this.px + Math.cos(this.faceAngle) * 900, ey = this.py - 10 + Math.sin(this.faceAngle) * 900;
        g.lineStyle(150, 0xf59e0b, 0.2).lineBetween(this.px, this.py - 10, ex, ey);
        g.lineStyle(90, 0xfbbf24, 0.5).lineBetween(this.px, this.py - 10, ex, ey);
        g.lineStyle(36, 0xffffff, 0.95).lineBetween(this.px, this.py - 10, ex, ey);
      }
    }

    // Source stars orbiting (visual)
    const starLv = this.levels['star_breath'] || 0;
    const starCount = starLv * 2 + (this.realmIndex >= 3 ? 4 : 0);
    for (let i = 0; i < starCount; i++) {
      const a = this.starsAngle + (i / starCount) * Math.PI * 2;
      const sx = this.px + Math.cos(a) * 115, sy = this.py - 10 + Math.sin(a) * 115;
      g.fillStyle(0xfbbf24, 0.95).fillCircle(sx, sy, 11);
      g.fillStyle(0xffffff, 1).fillCircle(sx, sy, 5);
    }

    // Heavenly tribulation warning circles & lightning bolts
    for (const s of this.strikes) {
      const p = Math.min(1, s.t / s.warn);
      g.lineStyle(4, s.color, 0.7 + p * 0.3);
      g.strokeCircle(s.x, s.y, s.radius);
      g.fillStyle(s.color, 0.14 + p * 0.3).fillCircle(s.x, s.y, s.radius * p);
      if (s.t >= s.warn - 0.04) {
        g.lineStyle(24, s.color, 0.7).lineBetween(s.x + (this.rng() - 0.5) * 24, s.y - 700, s.x, s.y);
        g.lineStyle(8, 0xffffff, 1).lineBetween(s.x, s.y - 700, s.x, s.y);
      }
    }

    // Shengyuan cross telegraphs & domain circle
    for (const z of this.shengCrossList) {
      const p = Math.min(1, z.t / z.warn);
      g.fillStyle(0xfbbf24, 0.1 + p * 0.28);
      g.fillRect(z.x - 48, z.y - 290, 96, 580);
      g.fillRect(z.x - 290, z.y - 48, 580, 96);
      g.lineStyle(3, 0xfef08a, 0.85);
      g.strokeRect(z.x - 48, z.y - 290, 96, 580);
      g.strokeRect(z.x - 290, z.y - 48, 580, 96);
    }

    const b = this.bossRef;
    if (b && b.active) {
      if (b.kind === 'boss_shengyuan') {
        // Sacred domain ring around boss
        g.lineStyle(3, 0xfbbf24, 0.38).strokeCircle(b.x, b.y, 330);
        g.lineStyle(2, 0xfef08a, 0.25);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + this.elapsed * 0.5;
          g.strokeCircle(b.x + Math.cos(a) * 150, b.y + Math.sin(a) * 150, 28);
        }
      }
      if (b.kind === 'boss_wuhuang' && b.state === 1) {
        const p = 1 - Math.max(0, b.stateT / 0.85);
        const ex = b.x + b.tx * 780, ey = b.y + b.ty * 780;
        g.lineStyle(70, 0xa855f7, 0.16 + p * 0.24).lineBetween(b.x, b.y, ex, ey);
        g.lineStyle(3, 0xe9d5ff, 0.9).lineBetween(b.x, b.y, ex, ey);
      }
    }

    // Wuhuang drain ritual field
    if (this.wuhuangDrainField.active) {
      const f = this.wuhuangDrainField;
      g.fillStyle(0x6d28d9, 0.18).fillCircle(f.x, f.y, 210);
      g.lineStyle(5, 0xa855f7, 0.85).strokeCircle(f.x, f.y, 210);
      g.lineStyle(3, 0xe879f9, 0.7).strokeCircle(f.x, f.y, 120);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - this.elapsed * 2;
        g.lineStyle(3, 0xc084fc, 0.6).lineBetween(f.x + Math.cos(a) * 210, f.y + Math.sin(a) * 210, f.x, f.y);
      }
    }

    // Brush slash arcs
    for (const s of this.slashMarks) {
      const t = Math.max(0, s.life / 0.26);
      g.lineStyle(s.w * t + 8, s.color, 0.35 * t);
      g.beginPath(); g.arc(s.x, s.y, s.r, s.a - 1.35, s.a + 1.35); g.strokePath();
      g.lineStyle(s.w * 0.45 * t + 2, 0xffffff, 0.95 * t);
      g.beginPath(); g.arc(s.x, s.y, s.r, s.a - 1.35, s.a + 1.35); g.strokePath();
    }
    void bars;
  }

  protected hudExtra() {
    const skills = [
      { key: '按住 F/右键', name: `源纹刻画(${this.chineseTier(this.runeTier)}品)`, cd: 0, cdMax: 0, ready: this.mp > 2, color: '#fbbf24' },
      { key: 'E', name: this.form === 'wen' ? '大风雷（三雷）' : '龙碑手（裂地）', cd: this.cd('skillE'), cdMax: 5.5, ready: this.cd('skillE') <= 0.01 && this.mp >= 30, color: '#c084fc' },
      { key: 'R', name: '混沌神磨观想法', cd: this.cd('grind'), cdMax: 12 * this.soulGrindCdMult, ready: this.cd('grind') <= 0.01, color: '#94a3b8' },
      { key: 'C', name: this.ultT > 0 ? '祖龙变显化中' : `祖龙变(${Math.round(this.qiEnergy)}%)`, cd: this.ultT, cdMax: 11, ready: this.ultT <= 0 && this.qiEnergy >= 100, color: '#f59e0b' },
      { key: '1', name: '夭夭·冰凰神魂', cd: this.cd('assist1'), cdMax: 12, ready: this.cd('assist1') <= 0.01, color: '#67e8f9' },
      { key: '2', name: '战傀·银影', cd: this.cd('assist2'), cdMax: 15, ready: this.cd('assist2') <= 0.01, color: '#cbd5e1' },
    ];
    return {
      def: 35 + this.realmIndex * 12 + (this.levels['saint_pupil'] || 0) * 15,
      atk: Math.round((this.form === 'wen' ? 22 : 44) * this.dmgMult * (1 + this.realmIndex * 0.16)),
      moveSpeed: Math.round(this.moveSpeedNow()),
      activeHero: this.form === 'wen' ? '天元笔·文形态' : '天元笔·武形态',
      heroColor: this.form === 'wen' ? '#fbbf24' : '#fb923c',
      partnerName: '夭夭 + 吞吞',
      formLabel: this.ultT > 0 ? '圣龙真身 · 九爪紫金神龙' : this.blackDomainT > 0 ? '天元黑界 · 囚圣领域' : this.realmName(),
      resonance: Math.round(this.qiEnergy),
      ultTimeLeft: Math.max(0, this.ultT),
      runeCount: this.runeCount,
      tribulationLeft: Math.max(0, this.tribulationLeft),
      qiPct: Math.min(100, this.qiPct),
      skills,
      extraStatLabel: '当前境界',
      extraStatValue: `${this.realmName()} · 已点亮源纹 ${this.runeCount}/9`,
      hint: '天元笔九纹：' + RUNES_NINE.slice(0, Math.min(9, this.runeCount)).map((r, i) => `${i + 1}.${r.name}`).join(' → '),
    };
  }

  protected debugExtras() {
    return {
      fillResonance: () => { this.qiEnergy = 100; this.syncHud(true); },
      fillMp: () => { this.mp = this.maxMp; this.syncHud(true); },
      castDragon: () => { this.qiEnergy = 100; this.castDragon(); },
      castGrind: () => { this.setCd('grind', 0); this.castGrind(); },
      castE: () => { this.setCd('skillE', 0); this.mp = this.maxMp; this.castESkill(); },
      switchForm: () => { this.formSwitchCd = 0; this.switchForm(); },
      triggerTribulation: () => { if (this.phase === 'playing' && this.tribulationLeft <= 0) this.beginTribulation(); },
      finishTribNow: () => { if (this.tribulationLeft > 0) { this.tribulationLeft = 0.01; } },
      unlockRunes: (n: number) => { while (this.runeCount < Math.min(9, n)) this.lightNextRune(); this.syncHud(true); },
      drawRuneField: () => {
        const f = this.runeFields.find((it) => !it.active) || this.runeFields[0];
        f.active = true; f.x = this.px; f.y = this.py; f.r = 175; f.maxLife = 10; f.life = 10; f.color = 0xfbbf24; f.tier = this.runeTier; f.tick = 0.05;
        this.syncHud(true);
      },
      summonSilver: () => { this.setCd('assist2', 0); this.castSilver(); },
      assistYao: () => { this.setCd('assist1', 0); this.castAssistYao(); },
      runeFieldCount: () => this.runeFields.filter((f) => f.active).length,
      realmInfo: () => ({ realm: this.realmName(), realmIndex: this.realmIndex, runes: this.runeCount, form: this.form, qiPct: this.qiPct, tribulationLeft: this.tribulationLeft, realmPending: this.pendingBreakthrough }),
    };
  }
}
