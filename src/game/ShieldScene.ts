import Phaser from 'phaser';
import { ArcadeScene, ABullet, AEnemy } from './ArcadeScene';
import { subBridge } from './subBridge';
import { bridge } from './bridge';
import { assetUrl } from './config';

type MobPool = { kind: string; w: number };

interface CampOptDef { label: string; desc: string; effectText: string; apply: () => void; }
interface StoryLine { speaker: string; text: string; name?: string; color?: string; }

const C = {
  maple: { name: '梅普露', color: '#c084fc' },
  sally: { name: '莎莉', color: '#a78bfa' },
  yui: { name: '结衣', color: '#fbbf24' },
  mai: { name: '麻衣', color: '#f472b6' },
  system: { name: '系统公告', color: '#34d399' },
  narrator: { name: '旁白', color: '#e2e8f0' },
};

function ln(who: keyof typeof C, text: string): StoryLine {
  return { speaker: who, name: C[who].name, color: C[who].color, text };
}

export class ShieldScene extends ArcadeScene {
  private activeHero: 'maple' | 'sally' = 'maple';
  private defStat = 128;
  private atkBonus = 0;
  private atkMult = 1;
  private pierceBonus = 0;

  private guardHolding = false;
  private touchGuard = false;
  private guardActive = false;
  private guardT = 0;
  private guardAngle = -Math.PI / 2;
  private parryFlashT = 0;
  private parryTotal = 0;
  private switchCd = 0;

  private devourCharges = 10;
  private maxDevourCharges = 10;
  private devourT = 0;
  private devourAngle = 0;
  private devourPullAcc = 0;
  private devourRegenT = 9;
  private devourHitsBoss = 0;
  private devourBulletsAcc = 0;
  private eatenTotal = 0;

  private breathT = 0;
  private breathAngle = -Math.PI / 2;
  private breathTick = 0;
  private mercyT = 0;
  private mercyTick = 0;
  private mechaT = 0;
  private mechaShootT = 0;
  private mechaAngle = 0;
  private resonance = 0;
  private unbreakableLeft = 1;
  private unbreakableT = 0;
  private purifySuppressT = 0;
  private poisonPower = 1;
  private venomPerHit = 1;
  private dodgeChance = 0;
  private regenRate = 1.2;
  private regenTick = 0;
  private chargeDmg = 0;
  private mechaDurationBonus = 0;
  private mechaOrbitalBonus = 0;
  private energyGainMult = 1;
  private mercyPower = 1;
  private sallyPower = 1;
  private devourPower = 1;
  private shieldRegen = 2.5;
  private evolvedArmor = false;

  private fireT = 0;
  private compFireT = 0;
  private assist1Cd = 0;
  private assist2Cd = 0;
  private campIndex = 0;
  private campOpts: CampOptDef[] = [];
  private slashArcs: { x: number; y: number; a: number; r: number; life: number; color: number }[] = [];

  private skillsTable = [
    { id: 'guard', key: 'F/右键', name: '举盾防御·盾反', maxCd: 0, color: '#c084fc' },
    { id: 'devour', key: 'E', name: '恶食吞噬', maxCd: 1.2, color: '#e879f9' },
    { id: 'poisonBreath', key: 'R', name: '毒龙吐息', maxCd: 6.5, color: '#84cc16' },
    { id: 'mercy', key: '1', name: '献身慈爱光环', maxCd: 15, color: '#fde047' },
    { id: 'twins', key: '2', name: '双子破坏锤', maxCd: 17, color: '#fb923c' },
    { id: 'mecha', key: 'C', name: '机械神觉醒', maxCd: 0, color: '#38bdf8' },
  ];

  constructor() {
    super('ShieldScene');
    this.gameId = 'bofuri';
    this.skillDefs = this.skillsTable;
    this.mobCfgs = {
      ene_bee: { tex: 'ene_bee', hp: 34, r: 20, speed: 168, dmg: 8, gold: 4, xp: 6, scale: 0.72 },
      ene_explode: { tex: 'ene_explode', hp: 28, r: 20, speed: 145, dmg: 18, gold: 5, xp: 7, scale: 0.74, explosive: true },
      ene_venombug: { tex: 'ene_venombug', hp: 68, r: 24, speed: 104, dmg: 12, gold: 6, xp: 8, scale: 0.78, tank: true },
      ene_rival_knight: { tex: 'ene_rival_knight', hp: 96, r: 23, speed: 112, dmg: 14, gold: 9, xp: 10, scale: 0.62, tank: true },
      ene_rival_mage: { tex: 'ene_rival_mage', hp: 60, r: 22, speed: 92, dmg: 11, gold: 8, xp: 9, scale: 0.62, shooter: true },
      boss_poison_dragon: { tex: 'boss_poison_dragon', hp: 3600, r: 86, speed: 86, dmg: 20, gold: 180, xp: 110, scale: 0.92, boss: true },
      boss_icebird: { tex: 'boss_icebird', hp: 3800, r: 88, speed: 108, dmg: 22, gold: 220, xp: 130, scale: 0.92, boss: true },
      boss_gm: { tex: 'boss_gm', hp: 5200, r: 78, speed: 102, dmg: 24, gold: 360, xp: 200, scale: 0.95, boss: true },
    };
  }

  create() {
    this.setupBase('floor_shield_0');
    this.heroSprite.setTexture('npc_maple').setScale(this.playerScale);
    this.partnerSprite.setTexture('npc_sally').setScale(0.44).setVisible(true);
    this.haloSprite.setTint(0xa855f7);

    this.wireActions();
    subBridge.actions = {
      ...subBridge.actions,
      campChoose: (idx: number) => this.chooseCamp(idx),
      switchHero: () => this.switchHero(),
      castE: () => this.castDevour(),
      castR: () => this.castPoisonBreath(),
      castUlt: () => this.castMecha(),
      castAssist1: () => this.castMercy(),
      castAssist2: () => this.castTwins(),
      setGuard: (h: boolean) => { this.touchGuard = h; },
      holdFormKey: (h: boolean) => { this.guardHolding = h; },
    };

    subBridge.notify({ active: true, game: 'bofuri' });
    bridge.notify({ activeGame: 'bofuri' });
    this.launchRun(true);
  }

  protected resetRun() {
    this.maxHp = 130; this.hp = 130;
    this.maxMp = 100; this.mp = 100;
    this.maxShieldHp = 90; this.shieldHp = 90;
    this.level = 1; this.xp = 0; this.xpNext = 30;
    this.gold = 0; this.kills = 0; this.runTime = 0;
    this.levels = {};
    this.defStat = 128; this.atkBonus = 0; this.atkMult = 1; this.pierceBonus = 0;
    this.activeHero = 'maple';
    this.guardHolding = false; this.guardActive = false; this.touchGuard = false;
    this.devourCharges = 10; this.maxDevourCharges = 10;
    this.devourT = 0; this.breathT = 0; this.mercyT = 0; this.mechaT = 0;
    this.resonance = 15;
    this.parryTotal = 0; this.eatenTotal = 0;
    this.poisonPower = 1; this.venomPerHit = 1; this.dodgeChance = 0.06;
    this.regenRate = 1.2; this.chargeDmg = 0; this.mechaDurationBonus = 0; this.mechaOrbitalBonus = 0;
    this.energyGainMult = 1; this.mercyPower = 1; this.sallyPower = 1; this.devourPower = 1;
    this.shieldRegen = 2.5; this.evolvedArmor = false;
    this.campIndex = 0;
    this.cds = {};
    this.heroSprite.setTexture('npc_maple');
    this.playerScale = 0.54;
    this.partnerScale = 0.44;
  }

  protected stageInfo(idx: number) {
    if (idx === 0) return { title: '第 1 层 · 毒物森林与新人猎场', sub: '「把防御力点满的话……是不是就不会痛啦？」', objective: '击败魔物引出隐藏 BOSS 毒龙（恶食啃咬可进化黑甲）', killTarget: 28, floor: 'floor_shield_0', music: 'shield' as const };
    if (idx === 1) return { title: '第 2 层 · 冰封神殿与极寒巨鸟', sub: '「这只大鸟居然会把我的毒龙冻住？！莎莉，找它的破绽！」', objective: '击退冰原魔物，引出冰原巨鸟', killTarget: 22, floor: 'floor_shield_1', music: 'shield' as const };
    return { title: '第 3 层 · 系统监察竞技场', sub: '「警告：检测到违规账号数据，投放『防御贯穿』测试体！」', objective: '击败系统测试魔像，粉碎恶意补丁', killTarget: 22, floor: 'floor_shield_2', music: 'boss' as const };
  }

  protected stageMobPool(): MobPool[] {
    if (this.actIndex === 0) return [{ kind: 'ene_bee', w: 4 }, { kind: 'ene_explode', w: 3 }, { kind: 'ene_venombug', w: 4 }, { kind: 'ene_rival_knight', w: 2 }];
    if (this.actIndex === 1) return [{ kind: 'ene_bee', w: 2 }, { kind: 'ene_venombug', w: 3 }, { kind: 'ene_rival_mage', w: 3 }, { kind: 'ene_explode', w: 2 }];
    return [{ kind: 'ene_rival_knight', w: 3 }, { kind: 'ene_rival_mage', w: 3 }, { kind: 'ene_explode', w: 2 }, { kind: 'ene_venombug', w: 2 }];
  }

  protected storySlidesData() {
    return [{
      image: assetUrl('art/bofuri_key.jpg'),
      title: '绝对防御 · 因为太怕痛就全点防御力了',
      subtitle: 'NEW WORLD ONLINE · 同人特别篇 · 梅普露 × 莎莉',
      lines: [
        ln('narrator', 'VRMMO《NewWorld Online》开服第一天。第一次玩游戏的少女本条枫，因为「太怕痛了」，在初始面板上把全部点数一口气点进了防御力。'),
        ln('maple', '好耶！这样去打小兔子就不会痛了吧！……咦，小兔子咬我一口只有 0 伤害？我的腹肌厉害吧！'),
        ln('sally', '梅普露！你那不叫腹肌，那叫数值 bug！我叫理沙，游戏名莎莉——好吧，看你这面比人还大的黑盾，我们组队去迷宫底层看看吧。'),
        ln('maple', '前面有只好大的毒龙……吼得好凶！不过它的角看起来脆脆的，好像……很好吃的样子？'),
        ln('sally', '等等梅普露！为什么你看着 BOSS 的眼神像在看刺身拼盘？！还有你那盾牌上长出来的嘴巴是怎么回事啊！'),
        ln('system', '【系统提示】隐藏地下城「毒龙巢穴」联动观测开启：击杀魔物推进进度，善用【E 恶食】吞噬攻击、或按住【F / 右键】举盾反弹弹幕！'),
      ],
    }];
  }

  // ---------------- Camp & Stage Transitions ----------------
  protected buildCamp(index: number) {
    this.campIndex = index;
    if (index === 0) {
      this.campOpts = [
        { label: '大吃特吃枫糖浆松饼塔', desc: '莎莉看着梅普露一人干掉十二层松饼，默默把自己的那份也推了过去。', effectText: '生命与护盾全部回满，最大生命 +35，最大护盾 +30', apply: () => { this.bonusMaxHp(35); this.maxShieldHp += 30; this.hp = this.maxHp; this.shieldHp = this.maxShieldHp; } },
        { label: '和莎莉去瀑布练习「超加速」', desc: '莎莉：「你跟不上节奏没关系，只要按我说的往旁边滚三圈就行！」', effectText: '移动速度 +12%，莎莉闪避率 +12%，冲刺冷却缩短 18%', apply: () => { this.levels['sally_agil'] = (this.levels['sally_agil'] || 0) + 1; this.dodgeChance = Math.min(0.65, this.dodgeChance + 0.12); this.sallyPower += 0.2; } },
        { label: '让结衣麻衣帮忙锻造盾牌', desc: '两姐妹抡着比自己还高的破坏锤一顿猛敲，黑盾上的紫色结晶变得更亮了。', effectText: '防御力 +35，恶食充能上限 +3 并回满，盾回复速度 +4/秒', apply: () => { this.defStat += 35; this.maxDevourCharges += 3; this.devourCharges = this.maxDevourCharges; this.shieldRegen += 4; } },
      ];
      return {
        title: '大枫树公会 · 温泉与松饼的午后', eyebrow: 'BOFURI CAMP · 大枫树支部',
        image: assetUrl('art/bofuri_camp.jpg'),
        lines: [
          { speaker: 'maple', name: '梅普露', color: C.maple.color, text: '唔啊——蜂蜜松饼太棒了！莎莉你也吃呀，打完架肚子好饿！' },
          { speaker: 'sally', name: '莎莉', color: C.sally.color, text: '你还好意思说饿？刚才那只毒龙的尾巴是不是被你啃掉了一截……而且地下城核心都被你嚼碎了！' },
          { speaker: 'yui', name: '结衣', color: C.yui.color, text: '梅普露姐姐好厉害！我和麻衣也想加入「大枫树」，把力量全部点满去帮大家！' },
          { speaker: 'mai', name: '麻衣', color: C.mai.color, text: '我们只会抡锤子……不会拖后腿吗？' },
          { speaker: 'sally', name: '莎莉', color: C.sally.color, text: '放心，进了大枫树，规则只有一条——防御交给梅普露，奇怪的技能交给运营头疼。前面冰层神殿的冰鸟很棘手，先想好今晚的整备方针吧！' },
        ],
      };
    }
    this.campOpts = [
      { label: '研修卷轴：机械神解放许可', desc: '冰鸟核心与神秘金属共鸣，掌心浮现出一枚 glowing 的机甲纹章。', effectText: '立刻回复 50% 机械神能量，机械神持续时间 +4 秒，浮游炮 +2', apply: () => { this.resonance = Math.min(100, this.resonance + 50); this.mechaDurationBonus += 4; this.mechaOrbitalBonus += 2; } },
      { label: '莎莉的刀鞘与霞的剑谱', desc: '莎莉：「面对带『防御贯穿』的家伙，光靠盾可不行，要学会把身子侧开！」', effectText: '莎莉攻击力 +30%，切换冲击冷却减半，全队攻击 +15%', apply: () => { this.sallyPower += 0.3; this.atkBonus += 12; this.levels['atk_up'] = (this.levels['atk_up'] || 0) + 1; } },
      { label: '梅普露的贪吃背包（再吃点结晶）', desc: '把冰龙鳞片和魔力晶核一起嚼碎，盾面上的大嘴露出了满足的表情。', effectText: '恶食上限 +4 并回满，毒龙伤害 +35%，最大护盾 +40', apply: () => { this.maxDevourCharges += 4; this.devourCharges = this.maxDevourCharges; this.poisonPower *= 1.35; this.maxShieldHp += 40; this.shieldHp = this.maxShieldHp; } },
    ];
    return {
      title: '冰封神殿战利品 · 可疑的机械纹章', eyebrow: 'BOFURI CAMP · 冰原营地',
      image: assetUrl('art/bofuri_mech.jpg'),
      lines: [
        { speaker: 'sally', name: '莎莉', color: C.sally.color, text: '呼……那只冰鸟居然真的把你的毒雾冻成冰砖了，吓我一跳。还好你的盾会自动修复。' },
        { speaker: 'maple', name: '梅普露', color: C.maple.color, text: '嘻嘻，我把它掉下来的冰羽毛做成披肩啦！对了莎莉，我刚才在冰鸟肚子里摸到一块会发光的金属板……' },
        { speaker: 'system', name: '系统公告', color: C.system.color, text: '【运营公告】监测到玩家「梅普露」战力超出设计预期。为维持游戏平衡，即将在下一张地图投放搭载「防御贯穿」与「净化力场」的测试魔像 GM-00。' },
        { speaker: 'sally', name: '莎莉', color: C.sally.color, text: '哈？！官方居然亲自下场削你？！梅普露，这次别光想着吃，贯穿攻击要闪开或者吃掉它的武器！' },
        { speaker: 'maple', name: '梅普露', color: C.maple.color, text: '唔……那我把它的武器和核心一起吃掉，他们是不是就没法削我啦？出发前的最后整备，选哪个好呢？' },
      ],
    };
  }

  private bonusMaxHp(n: number) {
    this.maxHp += n;
  }

  private chooseCamp(idx: number) {
    if (this.phase !== 'camp' || !this.campOpts[idx]) return;
    this.campOpts[idx].apply();
    this.audio.sfx('special');
    super.advanceStage();
  }

  protected nextStageTransition() {
    const nextIdx = this.actIndex + 1;
    const slides = nextIdx === 1 ? [{
      image: assetUrl('art/bofuri_key.jpg'),
      title: '第 2 层 · 冰封神殿', subtitle: 'BOSS APPROACHING · 极寒佩利冬',
      lines: [
        ln('sally', '前面温度突然降到零下了……小心冰柱和俯冲！梅普露，冰鸟的冰锥弹幕你可以试着举盾反弹回去！'),
        ln('maple', '包在我身上！只要不是「防御贯穿」的怪东西，统统变成我们的魔力！'),
      ] as StoryLine[],
    }] : [{
      image: assetUrl('art/bofuri_mech.jpg'),
      title: '第 3 层 · 系统监察竞技场', subtitle: 'SYSTEM ALERT · GM-00 投入战斗',
      lines: [
        ln('system', '【热修补丁安装完成】敌方单位现已搭载「净化力场」与「防御贯穿长枪」。祝您游戏愉快——运营团队敬上。'),
        ln('maple', '唔，身上痒痒的……莎莉，听到「削弱」两个字反而让我更想把它的盾吃掉了！'),
        ln('sally', '没错！让你看看「大枫树」的移动要塞是怎么拆掉官方服务器的！'),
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



  private triggerEndingStory() {
    this.clearBulletsAndEnemies();
    this.phase = 'cutscene';
    this.audio.setMusic('field');
    this.storyQueue = [{
      image: assetUrl('art/bofuri_mech.jpg'),
      title: '终章 · 官方封不掉的移动要塞', subtitle: 'NEW WORLD ONLINE · 传说降临',
      lines: [
        ln('system', '【严重警告】GM-00 机体完整性跌破 5%……「防御贯穿」属性被目标未知能力吸收……正在强制下线维护……'),
        ln('maple', '太好啦——机械神模式全开！浮游炮齐射，让你看看全点防御力的火力！'),
        ln('sally', '赢了！哈哈，我就知道你连官方补丁都敢吃！梅普露，你没事吧？'),
        ln('maple', '嘿嘿，一点都感觉不到痛！……不过肚子真的饿了，今晚公会庆功宴，我要吃一百层枫糖浆松饼！'),
        ln('narrator', '后来，NewWorld Online 的论坛上多了一个永久置顶的热帖：「千万不要惹那个拿黑盾的双马尾——她是移动要塞，也是最终 BOSS。」'),
      ] as StoryLine[],
    }];
    this.storyIdx = 0; this.storyLine = 0;
    this.storyAfter = 'victory';
    subBridge.notify({ phase: 'cutscene', storySlides: this.storyQueue, storyIndex: 0, storyLineIdx: 0, storyContext: 'ending' });
  }

  // ---------------- Stats & Forms ----------------
  protected moveSpeedNow(): number {
    if (this.mechaT > 0) return 355;
    const base = this.activeHero === 'sally' ? 336 : 238;
    const agilLv = this.levels['sally_agil'] || 0;
    const agilMult = this.activeHero === 'sally' ? 1 + agilLv * 0.07 : 1;
    const campMult = 1 + (this.levels['camp_spd'] || 0) * 0.05;
    return base * agilMult * campMult * (this.guardActive && this.activeHero === 'maple' ? 0.5 : 1);
  }

  protected playerRadius(): number {
    return this.mechaT > 0 ? 28 : 22;
  }

  protected critChance(): number {
    return this.activeHero === 'sally' ? 0.22 + (this.levels['sally_agil'] || 0) * 0.03 : 0.06;
  }

  protected onStageStarted(_idx: number) {
    this.unbreakableLeft = 1 + (this.levels['unbreakable'] || 0);
    this.unbreakableT = 0;
    this.purifySuppressT = 0;
    this.guardActive = false;
    this.devourT = 0;
    this.breathT = 0;
    if (this.mechaT <= 0) this.heroSprite.setTexture(this.activeHero === 'sally' ? 'npc_sally' : 'npc_maple');
    this.partnerSprite.setTexture(this.activeHero === 'sally' ? 'npc_maple' : 'npc_sally').setVisible(true);
    if (_idx === 0) {
      setTimeout(() => { if (this.phase === 'playing' && this.actIndex === 0 && subBridge.getSnapshot().active) this.showBark('maple', '梅普露', '全点防御力万岁！小蜜蜂蛰我一点都不疼～', C.maple.color); }, 2600);
    }
  }

  // ---------------- Input & Actions ----------------
  protected handleInput() {
    if (this.justPressed.has('Space') || this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) this.tryDash();
    if (this.justPressed.has('KeyQ') || this.justPressed.has('Tab')) this.switchHero();
    if (this.justPressed.has('KeyE')) this.castDevour();
    if (this.justPressed.has('KeyR')) this.castPoisonBreath();
    if (this.justPressed.has('KeyC')) this.castMecha();
    if (this.justPressed.has('Digit1')) this.castMercy();
    if (this.justPressed.has('Digit2')) this.castTwins();
  }

  private switchHero() {
    if (this.phase !== 'playing' || this.switchCd > 0) return;
    this.activeHero = this.activeHero === 'maple' ? 'sally' : 'maple';
    this.switchCd = 2.0;
    this.guardActive = false;
    this.guardT = 0;
    if (this.mechaT > 0) {
      this.mechaT = 0;
      this.maxShieldHp = Math.max(60, this.maxShieldHp - 60);
      this.shieldHp = Math.min(this.shieldHp, this.maxShieldHp);
    }
    this.heroSprite.setTexture(this.activeHero === 'sally' ? 'npc_sally' : 'npc_maple');
    this.playerScale = this.activeHero === 'sally' ? 0.52 : 0.54;
    this.heroSprite.setScale(this.playerScale);
    this.partnerSprite.setTexture(this.activeHero === 'sally' ? 'npc_maple' : 'npc_sally');
    this.burst(this.px, this.py, 22, this.activeHero === 'sally' ? 0xa78bfa : 0xc084fc, 230, 0.55);
    this.audio.sfx('switch');

    if (this.activeHero === 'sally') {
      // Sally enters with Super Acceleration slash
      const t = this.nearestEnemy(360);
      if (t) {
        this.px = Math.max(60, t.x - Math.cos(this.faceAngle) * 50);
        this.py = Math.max(60, t.y - Math.sin(this.faceAngle) * 50);
      }
      this.dashCd = 0;
      this.invulnT = 0.5;
      for (let i = 0; i < 4; i++) {
        this.slashArcs.push({ x: this.px, y: this.py - 12, a: i * Math.PI / 2 + 0.4, r: 95, life: 0.28, color: 0xc4b5fd });
      }
      for (const e of this.enemies) {
        if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 165) this.damageEnemy(e, 48 * this.sallyPower * this.atkMult, 'slash', true);
      }
      this.showBark('sally', '莎莉', '交给我的超加速吧！你的背后由我守护～', C.sally.color);
    } else {
      // Maple enters with taunt shockwave + shield restore
      this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 24);
      this.invulnT = 0.45;
      this.burst(this.px, this.py, 30, 0xa855f7, 260, 0.5);
      for (const e of this.enemies) {
        if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 260) {
          this.damageEnemy(e, 24 + this.defStat * 0.08, 'taunt', true, false);
        }
      }
      this.showBark('maple', '梅普露', '换我来当前排！大家朝我的盾打过来吧！', C.maple.color);
    }
    this.syncHud(true);
  }

  private castDevour() {
    if (this.phase !== 'playing' || this.cd('devour') > 0 || this.devourT > 0) return;
    if (this.devourCharges < 1) {
      this.spawnText(this.px, this.py - 52, '恶食次数冷却中！', '#fbbf24', 20);
      this.audio.sfx('ui');
      return;
    }
    this.devourCharges -= 1;
    this.setCd('devour', 1.15);
    this.devourT = 0.92;
    this.devourAngle = this.faceAngle;
    this.devourPullAcc = 0;
    this.audio.sfx('bite');
    if (this.devourCharges === 2) this.showBark('maple', '梅普露', '唔，只剩两次恶食了……都怪运营限制每天十次！', C.maple.color);
  }

  private castPoisonBreath() {
    if (this.phase !== 'playing' || this.cd('poisonBreath') > 0) return;
    if (this.mp < 28) { this.spawnText(this.px, this.py - 50, '魔力不足（吞噬可回蓝）', '#60a5fa', 18); return; }
    this.mp -= 28;
    this.setCd('poisonBreath', 6.5);
    this.breathT = 1.45;
    this.breathAngle = this.faceAngle;
    this.breathTick = 0;
    this.audio.sfx('poison');
    this.showBark('maple', '梅普露', '毒龙——出来吃饭啦！呼———！', C.maple.color);
  }

  private castMercy() {
    if (this.phase !== 'playing' || this.cd('mercy') > 0) return;
    this.setCd('mercy', 15);
    this.mercyT = 6.5 + (this.levels['holy_mercy'] || 0) * 1.4;
    this.mercyTick = 0;
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 30);
    this.audio.sfx('shield');
    this.showBark('maple', '梅普露', '献身的慈爱——在我的光轮里，谁都不会受伤！', '#fde047');
  }

  private castTwins() {
    if (this.phase !== 'playing' || this.cd('twins') > 0) return;
    this.setCd('twins', 17);
    this.audio.sfx('ult');
    const anchor = this.nearestEnemy(480) || { x: this.px + Math.cos(this.faceAngle) * 180, y: this.py + Math.sin(this.faceAngle) * 180 };
    // Two giant hammers smash down at staggered offsets
    const spots = [{ x: anchor.x - 70, y: anchor.y }, { x: anchor.x + 70, y: anchor.y + 30 }];
    spots.forEach((s, i) => {
      this.time.delayedCall(i * 180, () => {
        if (this.phase !== 'playing') return;
        this.burst(s.x, s.y, 36, 0xf59e0b, 320, 0.7);
        this.cameras.main.shake(280, 0.011);
        this.audio.sfx('thunder');
        this.spawnText(s.x, s.y - 60, '破坏铁锤！', '#fb923c', 26);
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - s.x, e.y - s.y) < 175 + e.r) {
            this.damageEnemy(e, (95 + this.defStat * 0.15) * this.atkMult, 'hammer', true);
            e.stunT = Math.max(e.stunT, 1.1);
            e.slowT = 2.5;
          }
        }
      });
    });
    this.showBark('sally', '结衣 & 麻衣', '破坏白锤·破坏黑锤——全力一挥！！', '#fb923c');
  }

  private castMecha() {
    if (this.phase !== 'playing' || this.mechaT > 0 || this.resonance < 100) return;
    this.resonance = 0;
    this.mechaT = 12 + this.mechaDurationBonus;
    this.guardActive = false;
    this.heroSprite.setTexture('npc_maple_mech');
    this.playerScale = 0.66;
    this.heroSprite.setScale(this.playerScale);
    this.maxShieldHp += 60;
    this.shieldHp = this.maxShieldHp;
    this.invulnT = 1.2;
    this.audio.sfx('ult');
    this.flash(0x38bdf8, 0.45);
    this.cameras.main.shake(500, 0.014);
    this.showBanner('机械神 · 完全解放！', '浮游炮展开 · 防御力场全开 · 弹幕全弹发射', '#38bdf8');
    this.showBark('maple', '梅普露', '大家看好了——这才是我的隐藏形态「机械神」！', '#38bdf8');
  }

  // ---------------- Damage & Block / Parry / Devour ----------------
  protected onEnemyBulletHitPlayer(b: ABullet): boolean {
    if (this.phase !== 'playing' || this.dashT > 0 || this.invulnT > 0) return false;

    // Devour mouth eats ANY bullet including pierce-shield bullets!
    const mouthX = this.px + Math.cos(this.devourAngle) * 105;
    const mouthY = this.py + Math.sin(this.devourAngle) * 105 - 10;
    if (this.devourT > 0 && (Math.hypot(b.x - mouthX, b.y - mouthY) < 135 || Math.hypot(b.x - this.px, b.y - this.py) < 80)) {
      this.onEatBullet(b);
      return true;
    }

    // Directional shield block (Maple only)
    const bulletAngle = Math.atan2(b.y - this.py, b.x - this.px);
    const facingDiff = Math.abs(Phaser.Math.Angle.Wrap(bulletAngle - this.guardAngle));
    const inFront = facingDiff < 1.62; // ~185 degree frontal arc

    if (this.guardActive && this.activeHero === 'maple' && inFront) {
      if (b.pierceShield) {
        // Pierce bullet: reduced block only unless mecha
        if (this.mechaT > 0) {
          this.spawnText(this.px, this.py - 56, '机甲力场偏转', '#38bdf8', 18);
          return true;
        }
        this.spawnText(this.px, this.py - 56, '贯穿警告!', '#ef4444', 20);
        this.hurtPlayerBase(b.dmg * 0.62, b.x, b.y);
        return true;
      }

      if (this.guardT <= 0.30) {
        this.triggerParry(b);
        return true;
      }

      // Regular block: convert part to mana (Devour passive flavor!)
      const chip = this.mechaT > 0 ? 0 : Math.max(1, b.dmg * 0.12);
      this.shieldHp = Math.max(0, this.shieldHp - chip * 0.4);
      this.mp = Math.min(this.maxMp, this.mp + 2.5);
      this.resonance = Math.min(100, this.resonance + 1.5 * this.energyGainMult);
      this.burst(b.x, b.y, 5, 0xc084fc, 130, 0.3);
      this.audio.sfx('shield');
      this.fireCounterSpikes(b.x, b.y, 0.5);
      return true;
    }

    // Sally dodge passive
    if (this.activeHero === 'sally' && this.rng() < this.dodgeChance + 0.12) {
      this.spawnText(this.px, this.py - 48, '回避！', '#c4b5fd', 22);
      this.invulnT = 0.25;
      this.burst(this.px, this.py, 10, 0xa78bfa, 160, 0.35);
      this.resonance = Math.min(100, this.resonance + 4 * this.energyGainMult);
      return false; // bullet passes through afterimage!
    }

    return this.applyIncomingDamage(b.dmg, b.x, b.y);
  }

  protected onEnemyContact(e: AEnemy) {
    if (this.phase !== 'playing' || this.dashT > 0) return;
    if (this.devourT > 0 && this.activeHero === 'maple' && e.poison >= 0) {
      // During devour, weak enemies touching mouth get chomped
      if (!e.isBoss) { this.eatMob(e); return; }
    }
    const ang = Math.atan2(e.y - this.py, e.x - this.px);
    const diff = Math.abs(Phaser.Math.Angle.Wrap(ang - this.guardAngle));
    if (this.guardActive && this.activeHero === 'maple' && diff < 1.62) {
      if (this.guardT <= 0.30) {
        this.parryFlashT = 0.26;
        e.stunT = Math.max(e.stunT, 1.6);
        const kb = 95;
        if (!e.isBoss) { e.x += (e.x - this.px) / Math.max(1, Math.hypot(e.x - this.px, e.y - this.py)) * kb; e.y += (e.y - this.py) / Math.max(1, Math.hypot(e.x - this.px, e.y - this.py)) * kb; }
        this.damageEnemy(e, 30 + this.defStat * 0.16, 'parry', true, false);
        this.audio.sfx('parry');
        this.spawnText(this.px, this.py - 64, '完美盾反！', '#fde047', 27);
        this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 10);
        this.fireCounterSpikes(e.x, e.y, 1);
        return;
      }
      // Melee blocked heavily by shield (def reduces flat!)
      const reduced = Math.max(1, e.dmg - this.defStat * 0.045);
      this.shieldHp = Math.max(0, this.shieldHp - reduced * 0.35);
      this.mp = Math.min(this.maxMp, this.mp + 3);
      this.resonance = Math.min(100, this.resonance + 2 * this.energyGainMult);
      this.audio.sfx('shield');
      this.fireCounterSpikes(e.x, e.y, 1);
      return;
    }
    this.applyIncomingDamage(e.dmg, e.x, e.y);
  }

  private applyIncomingDamage(rawDmg: number, sx: number, sy: number): boolean {
    if (this.unbreakableT > 0 || this.mechaT > 0) {
      // Mecha has heavy armor reduction
      if (this.mechaT > 0) {
        const dmg = rawDmg * 0.3;
        this.shieldHp = Math.max(0, this.shieldHp - dmg * 0.4);
        this.invulnT = 0.22;
        this.spawnText(this.px, this.py - 48, `装甲-${Math.round(dmg)}`, '#93c5fd', 17);
        return true;
      }
      return true;
    }

    if (this.mercyT > 0) rawDmg *= 0.5;
    const reduction = Math.min(0.55, this.defStat / (this.defStat + 950));
    let dmg = rawDmg * (1 - reduction);

    // Sally dodge for other sources
    if (this.activeHero === 'sally' && this.rng() < this.dodgeChance) {
      this.spawnText(this.px, this.py - 48, '回避！', '#c4b5fd', 20);
      this.invulnT = 0.2;
      return false;
    }

    // Indomitable Guardian check before applying lethal damage
    if (this.shieldHp <= 0 && this.hp - dmg <= 0 && this.unbreakableLeft > 0) {
      this.unbreakableLeft--;
      this.hp = 1;
      this.unbreakableT = 3.0;
      this.invulnT = 3.0;
      this.shieldHp = Math.max(this.shieldHp, Math.round(this.maxShieldHp * 0.5));
      this.audio.sfx('realm');
      this.flash(0xfde047, 0.5);
      this.cameras.main.shake(400, 0.014);
      for (const b of this.eBullets) { b.active = false; b.sprite.setVisible(false); }
      this.spawnText(this.px, this.py - 70, '不屈的守护者！HP=1', '#fde047', 28);
      this.showBark('maple', '梅普露', '就差一点点……但是我的「不屈的守护者」才不怕你呢！', '#fde047');
      this.syncHud(true);
      return true;
    }

    this.hurtPlayerBase(dmg, sx, sy);
    this.fireCounterSpikes(sx, sy, 0.6);
    this.resonance = Math.min(100, this.resonance + 4 * this.energyGainMult);
    return true;
  }

  private onEatBullet(b: ABullet) {
    b.active = false; b.sprite.setVisible(false);
    this.burst(b.x, b.y, 4, b.pierceShield ? 0xef4444 : 0xd946ef, 90, 0.25, 0.25);
    this.mp = Math.min(this.maxMp, this.mp + 3);
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 2.5);
    this.resonance = Math.min(100, this.resonance + 1.2 * this.energyGainMult);
    this.devourBulletsAcc++;
    if (this.devourBulletsAcc >= 6) {
      this.devourBulletsAcc = 0;
      if (this.devourCharges < this.maxDevourCharges) {
        this.devourCharges++;
        this.spawnText(this.px, this.py - 60, '吞噬回充 +1', '#e879f9', 18);
      }
    }
  }

  private eatMob(e: AEnemy) {
    if (!e.active) return;
    this.eatenTotal++;
    this.mp = Math.min(this.maxMp, this.mp + 12);
    this.hp = Math.min(this.maxHp, this.hp + 7);
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 10);
    this.resonance = Math.min(100, this.resonance + 5 * this.energyGainMult);
    if (this.devourCharges < this.maxDevourCharges && this.eatenTotal % 3 === 0) {
      this.devourCharges++;
      this.spawnText(this.px, this.py - 58, '美味！恶食次数 +1', '#e879f9', 18);
    }
    this.burst(e.x, e.y, 16, 0xa855f7, 180, 0.45);
    this.spawnText(e.x, e.y - 30, '嘎吱吞噬！', '#f0abfc', 20);
    this.audio.sfx('bite');
    this.killEnemy(e);
  }

  private triggerParry(b: ABullet) {
    this.parryTotal++;
    this.parryFlashT = 0.3;
    this.hitStopT = 0.065;
    this.audio.sfx('parry');
    this.cameras.main.shake(240, 0.01);
    this.burst(b.x, b.y, 26, 0xfde047, 280, 0.55);
    this.spawnText(this.px, this.py - 70, '完美盾反 PARRY！', '#fde047', 28);
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 14);
    this.mp = Math.min(this.maxMp, this.mp + 12);
    this.resonance = Math.min(100, this.resonance + 11 * this.energyGainMult);

    // Reflect nearby bullets into homing golden lances!
    let reflected = 0;
    for (const eb of this.eBullets) {
      if (!eb.active) continue;
      if (Math.hypot(eb.x - this.px, eb.y - this.py) < 280) {
        eb.active = false; eb.sprite.setVisible(false);
        const target = this.nearestEnemy(900, b.x, b.y);
        const a = target ? Math.atan2(target.y - this.py, target.x - this.px) : Math.atan2(-eb.vy, -eb.vx);
        this.spawnPB(this.px, this.py - 10, a + (reflected - 3) * 0.08, 680, Math.max(26, eb.dmg * 2.2), { tex: 'pr_lance', r: 13, pierce: 3, homing: 4, pierceShield: true, scale: 1.05 });
        reflected++;
        if (reflected >= 14) break;
      }
    }
    // Stun & damage close enemies
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (Math.hypot(e.x - this.px, e.y - this.py) < 185 + e.r) {
        e.stunT = Math.max(e.stunT, e.isBoss ? 0.9 : 1.8);
        this.damageEnemy(e, (38 + this.defStat * 0.14) * this.atkMult, 'parry', true);
      }
    }
    this.fireCounterSpikes(b.x, b.y, 1.5);
  }

  private fireCounterSpikes(sx: number, sy: number, mult: number) {
    const lv = this.levels['counter_spike'] || 0;
    if (lv <= 0) return;
    const count = 4 + lv * 2;
    const base = Math.atan2(this.py - sy, this.px - sx);
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * 0.24;
      this.spawnPB(this.px, this.py - 10, a, 520, (12 + lv * 5) * this.atkMult * mult, { tex: 'pr_dagger', r: 10, pierce: 1 + (lv >= 3 ? 1 : 0), pierceShield: true });
    }
  }

  protected damageScale(_e: AEnemy, tag: string, pierceShield: boolean): number {
    let m = 1 + (this.levels['atk_up'] || 0) * 0.05;
    m *= this.atkMult;
    if (tag === 'poison') m *= 1.1;
    if (pierceShield) m *= 1.15;
    return m;
  }

  // ---------------- Boss AI ----------------
  protected bossAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    if (e.stunT > 0) return;
    e.aiT += dt;
    e.shootT -= dt;
    e.stateT -= dt;

    if (e.kind === 'boss_poison_dragon') {
      e.x += ux * e.speed * 0.7 * dt; e.y += uy * e.speed * 0.7 * dt;
      if (e.shootT <= 0) {
        e.shootT = 1.9;
        this.audio.sfx('poison');
        for (let i = -3; i <= 3; i++) {
          const a = Math.atan2(this.py - e.y, this.px - e.x) + i * 0.18;
          this.spawnEB(e.x, e.y, a, 250, e.dmg, { tex: 'pr_poison', r: 14, kind: 'poison' });
        }
      }
      if (e.state === 0 && e.stateT <= 0) { e.state = 1; e.stateT = 4.5; }
      else if (e.state === 1 && e.stateT <= 1.2 && e.tx === 0) {
        e.tx = 1;
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2 + this.elapsed;
          this.spawnEB(e.x, e.y, a, 210, e.dmg * 0.85, { tex: 'pr_poison', r: 12 });
        }
      } else if (e.state === 1 && e.stateT <= 0) { e.state = 0; e.tx = 0; e.stateT = 2.5; }
      return;
    }

    if (e.kind === 'boss_icebird') {
      // Phase 0: circle and fire crystal fans; state 1 telegraph -> state 2 dive
      if (e.state === 0) {
        const tangent = Math.sin(e.aiT * 0.7) > 0 ? 1 : -1;
        const moveD = d > 310 ? 1 : -0.4;
        e.x += (ux * moveD - uy * tangent * 0.8) * e.speed * dt;
        e.y += (uy * moveD + ux * tangent * 0.8) * e.speed * dt;
        this.bossSub = '冰翼扇射 · 按住 F 举盾反弹冰晶（刚举盾瞬间可触发完美盾反）';
        if (e.shootT <= 0) {
          e.shootT = e.hp < e.maxHp * 0.5 ? 1.35 : 1.85;
          const base = Math.atan2(this.py - e.y, this.px - e.x);
          const n = e.hp < e.maxHp * 0.5 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            this.spawnEB(e.x, e.y, base + (i - (n - 1) / 2) * 0.19, 320, e.dmg * 0.8, { tex: 'pr_crystal', r: 13, kind: 'crystal', scale: 1.2 });
          }
        }
        if (e.stateT <= 0) { e.state = 1; e.stateT = 0.9; e.tx = ux; e.ty = uy; this.audio.sfx('dash'); }
      } else if (e.state === 1) {
        this.bossSub = '急冻巨鸟俯冲蓄力中！离开红蓝预警线！';
        e.tx = ux; e.ty = uy;
        if (e.stateT <= 0) { e.state = 2; e.stateT = 0.42; this.audio.sfx('thunder'); }
      } else if (e.state === 2) {
        e.x += e.tx * 690 * dt; e.y += e.ty * 690 * dt;
        if (this.frameCount % 2 === 0) this.burst(e.x, e.y, 2, 0x7dd3fc, 80, 0.35);
        if (e.stateT <= 0) {
          e.state = 0; e.stateT = 3.2; e.shootT = 0.8;
          // Frost ring burst (blockable)
          for (let k = 0; k < 20; k++) this.spawnEB(e.x, e.y, (k / 20) * Math.PI * 2, 235, e.dmg * 0.7, { tex: 'pr_crystal', r: 12, kind: 'crystal' });
        }
      }
      return;
    }

    if (e.kind === 'boss_gm') {
      const enraged = e.hp < e.maxHp * 0.5;
      // Orbit & approach slowly
      e.x += (ux * 0.55 + uy * 0.35) * e.speed * dt;
      e.y += (uy * 0.55 - ux * 0.35) * e.speed * dt;

      if (enraged && !this.levels['gm_phase2_seen']) {
        this.levels['gm_phase2_seen'] = 1;
        this.showBanner('⚠ 运营紧急热修公告', '「检测到玩家过于强大：强化 GM-00 贯穿弹幕与净化力场！」', '#ef4444');
        this.showBark('maple', '梅普露', '又发公告！运营哥哥你们是不是玩不起！那就把你们的热修一起吃掉！', C.maple.color);
        this.audio.sfx('system');
      }

      // Purify force field clears poison periodically
      this.purifySuppressT = Math.max(0, this.purifySuppressT - dt);
      const cycleP = Math.floor(e.aiT / 9);
      if (cycleP !== (this.levels['gm_purify_cycle'] || -1) && e.aiT > 5) {
        this.levels['gm_purify_cycle'] = cycleP;
        this.purifySuppressT = 4.5;
        this.audio.sfx('system');
        this.burst(e.x, e.y, 50, 0x34d399, 380, 0.9);
        let cleansed = 0;
        for (const m of this.enemies) { if (m.active && m.poison > 0) { m.poison = 0; cleansed++; } }
        this.spawnText(e.x, e.y - 90, '系统净化力场展开', '#34d399', 22);
        this.showBark('system', '系统公告', '【净化协议】区域内目标毒素已被清除（持续 4.5 秒）。请使用物理斩击、盾反或莎莉超加速！', '#34d399');
        void cleansed;
      }

      this.bossSub = this.purifySuppressT > 0
        ? '净化力场中（毒素被压制）！用 Q 切莎莉物理猛攻，或用 E 吞噬红色贯穿弹'
        : '穿插红色「防御贯穿」弹：架盾会被穿透！用【E 恶食】直接吃掉贯穿弹！';

      if (e.shootT <= 0) {
        e.shootT = enraged ? 1.45 : 1.95;
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        // Mix of blockable orbs and red pierce spears
        for (let i = -2; i <= 2; i++) {
          const pierce = i % 2 === 0; // central & outer-outer are pierce spears
          const eb = this.spawnEB(e.x, e.y - 10, base + i * 0.22, pierce ? 355 : 265, e.dmg * (pierce ? 0.95 : 0.8), {
            tex: pierce ? 'pr_lance' : 'pr_orb', r: 13, scale: pierce ? 1.2 : 1,
            pierceShield: pierce, kind: pierce ? 'pierce' : 'orb',
          });
          if (eb) eb.sprite.setTint(pierce ? 0xef4444 : 0x34d399);
        }
      }
      // Cross red system laser telegraphs
      e.aiT += dt * 0.3;
      if (Math.floor(e.aiT * 1.4) !== Math.floor((e.aiT - dt * 1.3) * 1.4) || (e.state === 0 && this.rng() < dt * 0.32)) {
        if (e.state === 0) { e.state = 3; e.stateT = 1.15; e.tx = this.px; e.ty = this.py; this.audio.sfx('system'); }
      }
      if (e.state === 3 && e.stateT <= 0) {
        e.state = 0;
        this.burst(e.tx, e.ty, 36, 0xef4444, 300, 0.7);
        this.audio.sfx('thunder');
        this.cameras.main.shake(220, 0.008);
        // Cross line damage check (player can dash out)
        const dx = this.px - e.tx, dy = this.py - e.ty;
        if (Math.abs(dx) < 48 && Math.abs(dy) < 290 || Math.abs(dy) < 48 && Math.abs(dx) < 290) {
          this.applyIncomingDamage(34, e.tx, e.ty);
        }
        for (let k = 0; k < 16; k++) this.spawnEB(e.tx, e.ty, (k / 16) * Math.PI * 2, 280, 15, { tex: 'pr_orb', r: 10 });
      }
    }
  }

  private mobPoisonApply(e: AEnemy, stacks: number) {
    if (this.purifySuppressT > 0) return;
    e.poison = Math.min(30, e.poison + stacks + this.venomPerHit);
    e.poisonT = 4.2;
  }

  protected onPlayerBulletHit(e: AEnemy, b: ABullet) {
    if (b.kind === 'poison' || b.kind === 'mechaPoison') this.mobPoisonApply(e, b.kind === 'mechaPoison' ? 2 : 1);
  }

  protected onEnemyKilled(e: AEnemy) {
    // Explode bugs detonate into poison-orbs on normal death (not when eaten? eaten still bursts smaller)
    if (e.kind === 'ene_explode') {
      for (let i = 0; i < 8; i++) this.spawnEB(e.x, e.y, (i / 8) * Math.PI * 2, 210, e.dmg * 0.7, { tex: 'pr_orb', r: 10 });
    }
  }

  protected onBossKilled(_e: AEnemy) {
    this.campOpts = [];
    if (this.actIndex === 0) {
      this.enterCamp({ ...this.buildCamp(0), options: this.campOpts });
    } else if (this.actIndex === 1) {
      this.showBark('sally', '莎莉', '干得漂亮！冰鸟化成经验值了——咦，梅普露你在咬它的翅膀吗？！', C.sally.color);
      this.enterCamp({ ...this.buildCamp(1), options: this.campOpts });
    } else {
      this.scheduleEndingSafe(450, () => this.triggerEndingStory());
    }
  }

  protected advanceStage() {
    if (this.phase === 'playing' && this.actIndex === 0 && this.portalOpen) {
      this.enterCamp({ ...this.buildCamp(0), options: this.campOpts });
      return;
    }
    super.advanceStage();
  }

  // ---------------- Per-frame / fixed gameplay ----------------
  protected onFixedGame(dt: number) {
    this.switchCd = Math.max(0, this.switchCd - dt);
    this.parryFlashT = Math.max(0, this.parryFlashT - dt);

    // Slash arc lifetimes
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    // Natural shield & mana regen + meditation passive
    this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + this.shieldRegen * dt);
    this.mp = Math.min(this.maxMp, this.mp + 5.5 * dt);
    this.regenTick += dt;
    if (this.regenTick >= 1) {
      this.regenTick -= 1;
      this.hp = Math.min(this.maxHp, this.hp + this.regenRate);
      if (this.unbreakableT <= 0) this.unbreakableT = 0;
    }
    this.unbreakableT = Math.max(0, this.unbreakableT - dt);
    this.resonance = Math.min(100, this.resonance + 1.4 * dt * this.energyGainMult);
    this.devourRegenT -= dt;
    if (this.devourRegenT <= 0) {
      this.devourRegenT = 9;
      if (this.devourCharges < this.maxDevourCharges) this.devourCharges++;
    }

    // Guard state (Maple blocks, Sally's guard is shorter parry stance only while tap)
    const holdKey = this.guardHolding || this.heldCodes.has('KeyF') || this.rightDown || this.touchGuard;
    const wantGuard = holdKey && this.activeHero === 'maple';
    if (wantGuard) {
      if (!this.guardActive) { this.guardT = 0; this.guardActive = true; }
      else this.guardT += dt;
      this.guardAngle = this.faceAngle; // face movement / aim direction
    } else {
      this.guardActive = false;
      this.guardT = 0;
    }

    // Basic auto / manual attacks
    this.fireT -= dt;
    const attackInterval = this.mechaT > 0 ? 0.16 : this.activeHero === 'sally' ? 0.24 * (1 - (this.levels['sally_agil'] || 0) * 0.06) : this.guardActive ? 0.68 : 0.38;
    if (this.fireT <= 0) {
      this.fireT = Math.max(0.11, attackInterval);
      const pow = this.atkMult;
      if (this.mechaT > 0) {
        // Mecha primary lance shots + poison lasers
        const n = 2 + Math.floor((this.levels['mecha_core'] || 0) / 2);
        for (let i = 0; i < n; i++) {
          const a = this.faceAngle + (i - (n - 1) / 2) * 0.14;
          this.spawnPB(this.px, this.py - 14, a, 860, (30 + this.defStat * 0.06) * pow, { tex: 'pr_lance', r: 14, pierce: 3, pierceShield: true, scale: 1.2, kind: 'mechaPoison' });
        }
        this.audio.sfx('zolt');
      } else if (this.activeHero === 'maple') {
        // Poison needle fan (applies poison) + def bonus scaling!
        const count = 2 + (this.levels['venom_fang'] || 0 >= 2 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const a = this.faceAngle + (i - (count - 1) / 2) * 0.2;
          this.spawnPB(this.px + Math.cos(a) * 20, this.py - 10 + Math.sin(a) * 20, a, 560, (13 + this.defStat * 0.045 + this.atkBonus) * pow, { tex: 'pr_poison', r: 12, pierce: 1 + this.pierceBonus, kind: 'poison', scale: 0.95 });
        }
        if (this.guardActive) this.fireCounterSpikes(this.px, this.py, 0.4);
        this.audio.sfx('star');
      } else {
        // Sally rapid daggers + short-range shadow slash
        const count = 3;
        for (let i = 0; i < count; i++) {
          const a = this.faceAngle + (i - 1) * 0.12;
          this.spawnPB(this.px, this.py - 12, a, 760, (15 + this.atkBonus) * this.sallyPower * pow, { tex: 'pr_dagger', r: 12, pierce: 1 + (this.levels['sally_agil'] || 0) >= 3 ? 1 : 0, pierceShield: true, scale: 1.05, kind: 'slash' });
        }
        const t = this.nearestEnemy(145);
        if (t) {
          this.slashArcs.push({ x: t.x, y: t.y, a: this.elapsed * 15, r: 74, life: 0.2, color: 0xc4b5fd });
          this.damageEnemy(t, (24 + this.atkBonus * 0.8) * this.sallyPower * pow, 'slash', true);
        }
        this.audio.sfx('slash');
      }
    }

    // Partner support shooting
    this.compFireT -= dt;
    if (this.compFireT <= 0) {
      this.compFireT = this.activeHero === 'sally' ? 0.85 : 0.5;
      const cx = this.partnerSprite.x, cy = this.partnerSprite.y;
      const t = this.nearestEnemy(620, cx, cy);
      if (t) {
        const a = Math.atan2(t.y - cy, t.x - cx);
        if (this.activeHero === 'sally') {
          // Partner Maple shoots poison bolts & taunts
          for (let k = -1; k <= 1; k++) this.spawnPB(cx, cy, a + k * 0.16, 480, (14 + this.defStat * 0.03) * this.atkMult, { tex: 'pr_poison', r: 11, kind: 'poison' });
        } else {
          // Partner Sally shoots piercing daggers
          for (let k = -1; k <= 1; k++) this.spawnPB(cx, cy, a + k * 0.12, 700, 20 * this.sallyPower * this.atkMult, { tex: 'pr_dagger', r: 11, pierce: 2, pierceShield: true, kind: 'slash' });
        }
      }
    }

    // Partner follow position (smooth trail)
    const tx = this.px - Math.cos(this.faceAngle) * 74, ty = this.py - Math.sin(this.faceAngle) * 74 + 24;
    this.compX += (tx - this.compX) * Math.min(1, dt * 5.5);
    this.compY += (ty - this.compY) * Math.min(1, dt * 5.5);
    this.partnerSprite.setPosition(this.compX, this.compY).setDepth(Math.round(this.compY) - 1).setFlipX(Math.cos(this.faceAngle) < 0);

    // Mecha form update
    if (this.mechaT > 0) {
      this.mechaT -= dt;
      if (this.mechaT <= 0) {
        this.mechaT = 0;
        this.maxShieldHp -= 60;
        this.shieldHp = Math.min(this.shieldHp, this.maxShieldHp);
        this.heroSprite.setTexture(this.activeHero === 'sally' ? 'npc_sally' : 'npc_maple');
        this.playerScale = this.activeHero === 'sally' ? 0.52 : 0.54;
        this.heroSprite.setScale(this.playerScale);
        this.showBanner('机械神解除', '护甲回归到日常形态', '#a78bfa');
      }
      // Orbital cannons
      this.mechaShootT -= dt;
      if (this.mechaShootT <= 0) {
        this.mechaShootT = 0.36;
        const orbs = 4 + this.mechaOrbitalBonus;
        for (let i = 0; i < orbs; i++) {
          const a = this.mechaAngle + (i / orbs) * Math.PI * 2;
          const ox = this.px + Math.cos(a) * 88, oy = this.py - 16 + Math.sin(a) * 74;
          const t = this.nearestEnemy(620, ox, oy);
          const aim = t ? Math.atan2(t.y - oy, t.x - ox) : a;
          this.spawnPB(ox, oy, aim, 920, (22 + this.defStat * 0.04) * this.atkMult, { tex: 'pr_lance', r: 12, pierce: 2, homing: 2.5, pierceShield: true, kind: 'mechaPoison' });
        }
        this.audio.sfx('zolt');
      }
      this.mechaAngle += dt * 1.8;
      this.resonance = 0;
    }

    // Devour mouth active pull, chomp & bullet eating
    if (this.devourT > 0) {
      this.devourT -= dt;
      const mouthX = this.px + Math.cos(this.faceAngle) * 105;
      const mouthY = this.py + Math.sin(this.faceAngle) * 105 - 10;
      this.devourAngle = this.faceAngle;
      for (const e of this.enemies) {
        if (!e.active) continue;
        const dx = mouthX - e.x, dy = mouthY - e.y;
        const d = Math.hypot(dx, dy);
        if (d < 290) {
          const pull = e.isBoss ? 55 : 460;
          e.x += (dx / Math.max(1, d)) * pull * dt;
          e.y += (dy / Math.max(1, d)) * pull * dt;
        }
        if (d < 135 + e.r * 0.5) {
          if (!e.isBoss) this.eatMob(e);
          else {
            this.devourPullAcc -= dt;
            if (this.devourPullAcc <= 0) {
              this.devourPullAcc = 0.34;
              const biteDmg = 65 + e.maxHp * 0.009 + this.defStat * 0.12;
              this.damageEnemy(e, biteDmg * this.devourPower, 'bite', true, false);
              this.audio.sfx('bite');
              this.burst(e.x, e.y - 10, 18, 0xc026d3, 180, 0.4);
              this.spawnText(e.x, e.y - e.r - 14, '恶食撕咬！', '#e879f9', 23);
              this.hp = Math.min(this.maxHp, this.hp + 10);
              this.mp = Math.min(this.maxMp, this.mp + 14);
              this.devourHitsBoss++;
              if (this.devourHitsBoss >= 4 && !this.evolvedArmor) {
                this.evolvedArmor = true;
                this.maxDevourCharges += 4;
                this.devourCharges = Math.min(this.maxDevourCharges, this.devourCharges + 4);
                this.atkMult *= 1.2;
                this.poisonPower *= 1.4;
                this.maxHp += 30; this.hp = Math.min(this.maxHp, this.hp + 30);
                this.showBanner('恶食进化 · 黑甲毒龙之力！', '吞噬首领 4 次：毒龙伤害 +40%、全队攻击 +20%、恶食上限 +4！', '#c026d3');
                this.audio.sfx('realm');
                this.showBark('maple', '梅普露', '好好吃！感觉铠甲变得更帅了，还学会了毒龙的口气……啊不，口气！', '#c026d3');
              }
            }
          }
        }
      }
      // Suck in enemy bullets directly even outside player radius
      for (const eb of this.eBullets) {
        if (!eb.active) continue;
        const d = Math.hypot(eb.x - mouthX, eb.y - mouthY);
        if (d < 310) {
          eb.x += ((mouthX - eb.x) / Math.max(1, d)) * 640 * dt;
          eb.y += ((mouthY - eb.y) / Math.max(1, d)) * 640 * dt;
          eb.sprite.setPosition(eb.x, eb.y);
          if (d < 52) this.onEatBullet(eb);
        }
      }
      if (this.frameCount % 2 === 0) {
        const a = this.elapsed * 9 + this.rng() * 2;
        this.burst(mouthX + Math.cos(a) * 140, mouthY + Math.sin(a) * 140, 1, 0xc026d3, 30, 0.35, 0.35);
      }
    }

    // Poison Dragon breath (扇形持续毒雾)
    if (this.breathT > 0) {
      this.breathT -= dt;
      this.breathTick -= dt;
      const range = 430 + (this.evolvedArmor ? 90 : 0) + (this.levels['venom_fang'] || 0) * 24;
      if (this.breathTick <= 0) {
        this.breathTick = 0.16;
        this.audio.sfx('poison');
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dx = e.x - this.px, dy = e.y - this.py;
          const d = Math.hypot(dx, dy);
          if (d > range) continue;
          const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - this.breathAngle));
          if (diff < 0.72) {
            this.mobPoisonApply(e, 2 * this.poisonPower);
            this.damageEnemy(e, (16 + this.level * 1.4) * this.poisonPower * this.atkMult, 'poison', true, false);
            if (this.phase !== 'playing') return;
          }
        }
      }
      // Breath particles stream
      for (let k = 0; k < 5; k++) {
        const a = this.breathAngle + (this.rng() - 0.5) * 0.85;
        const dist = 60 + this.rng() * range;
        this.burst(this.px + Math.cos(a) * dist, this.py - 10 + Math.sin(a) * dist, 1, k % 2 ? 0x84cc16 : 0xa855f7, 40, 0.38, 0.55);
      }
    }

    // Mercy halo (献身慈爱) heals & burns enemies inside
    if (this.mercyT > 0) {
      this.mercyT -= dt;
      this.mercyTick -= dt;
      this.fxCircle.setVisible(true).setPosition(this.px, this.py).setTint(0xfde047).setScale(0.62).setRotation(this.elapsed * 0.8);
      if (this.mercyTick <= 0) {
        this.mercyTick = 0.55;
        this.hp = Math.min(this.maxHp, this.hp + 4 * this.mercyPower);
        this.shieldHp = Math.min(this.maxShieldHp, this.shieldHp + 8 * this.mercyPower);
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 175 + e.r) {
            this.damageEnemy(e, 18 * this.mercyPower * this.atkMult, 'holy', false, false);
            e.slowT = 0.9;
          }
        }
      }
    } else {
      this.fxCircle.setVisible(false);
    }

    // Cover charge damage during dash
    if (this.dashT > 0) {
      const lv = this.levels['cover_charge'] || 0;
      if (lv > 0) {
        for (const e of this.enemies) {
          if (!e.active || e.stunT > 0) continue;
          if (Math.hypot(e.x - this.px, e.y - this.py) < e.r + 46) {
            this.damageEnemy(e, (25 + lv * 22 + this.defStat * 0.12) * this.atkMult, 'charge', true);
            e.stunT = Math.max(e.stunT, 0.8);
          }
        }
      }
    }

    // Stage objective / spawning logic (3 boss stages: Poison Dragon -> Ice Bird -> GM-00)
    const info = this.stageInfo(this.actIndex);
    {
      if (!this.bossSpawnedStage) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = this.actIndex === 0 ? 0.85 : 1.1;
          if (this.activeEnemyCount() < 45) {
            this.spawnFromPool();
            if (this.actIndex === 0 && this.rng() < 0.6) this.spawnFromPool();
          }
        }
        if (this.kills >= info.killTarget) {
          this.bossSpawnedStage = true;
          const kind = this.actIndex === 0 ? 'boss_poison_dragon' : this.actIndex === 1 ? 'boss_icebird' : 'boss_gm';
          this.spawnBossNow(kind, -215);
          if (this.actIndex === 0) {
            this.bossName = '迷宫之主 · 毒龙';
            this.bossSub = '扇形毒雾可用举盾反弹！恶食【E】啃咬首领 4 次触发黑甲毒龙进化';
            this.showBanner('隐藏 BOSS 降临 · 迷宫毒龙', '「它的角看起来脆脆的……」——恶食撕咬 4 次觉醒毒龙黑甲！', '#a855f7');
            this.showBark('maple', '梅普露', '哇，是真的毒龙！角看起来脆脆的……莎莉，我要开动啦！', C.maple.color);
            this.audio.sfx('poison');
          } else if (this.actIndex === 1) {
            this.bossName = '冰原巨鸟 · 极寒佩利冬';
            this.bossSub = '扇形冰锥可用举盾反弹！蓄力俯冲请躲避！';
          } else {
            this.bossName = '补丁魔神 · GM-00';
            this.bossSub = '小心红色「防御贯穿」长矛！用恶食 E 吃掉它们！';
          }
          this.objective = `击败首领：${this.bossName}`;
          this.showBark(this.actIndex === 0 ? 'maple' : 'sally', this.actIndex === 0 ? '梅普露' : '莎莉',
            this.actIndex === 0 ? '毒龙就交给我吧，一点都不痛！' : this.actIndex === 1 ? '好大的冰鸟……梅普露，换着盾反和超加速配合它打！' : '就是那个怪物……小心红色的贯穿弹！',
            this.actIndex === 0 ? C.maple.color : C.sally.color);
          this.syncHud(true);
        } else {
          this.objective = this.actIndex === 0
            ? `清理森林魔物，引出隐藏毒龙：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`
            : `清理外围魔物引出首领：${Math.min(this.kills, info.killTarget)} / ${info.killTarget}`;
        }
      } else if (this.bossRef && this.bossRef.active) {
        // Keep a trickle of minions around for devour charges & parry bullets
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnT = 3.2;
          if (this.activeEnemyCount() < 18) this.spawnFromPool();
        }
        this.objective = `击败首领：${this.bossName}`;
      }
    }
  }

  private activeEnemyCount() {
    let n = 0;
    for (const e of this.enemies) if (e.active) n++;
    return n;
  }

  // ---------------- Level-up cards ----------------
  protected choicePool() {
    return [
      { id: 'def_stack', name: '全点防御力', sub: '被动 · 叠甲核心', icon: 'shield', color: '#c084fc', desc: '防御力 +45（梅普露的攻击与盾反也会随防御力变强），最大生命 +14，最大护盾 +18。', tag: '防御力强化', maxLevel: 6, apply: () => { this.defStat += 45; this.maxHp += 14; this.hp = Math.min(this.maxHp, this.hp + 14); this.maxShieldHp += 18; this.shieldHp += 18; } },
      { id: 'devour_up', name: '恶食 · 贪欲进化', sub: '主动 E 强化', icon: 'gem', color: '#e879f9', desc: '恶食撕咬伤害与吞噬回复 +22%，恶食次数上限 +2，并立即补满全部恶食充能。', tag: '恶食强化', maxLevel: 4, apply: () => { this.devourPower += 0.22; this.maxDevourCharges += 2; this.devourCharges = this.maxDevourCharges; } },
      { id: 'venom_fang', name: '毒龙剧毒腺', sub: '毒素与吐息', icon: 'drop', color: '#84cc16', desc: '普攻每次多附 1 层毒素，毒龙吐息伤害与宽度提升（毒素持续掉血可叠至 30 层）。', tag: '毒龙强化', maxLevel: 4, apply: () => { this.venomPerHit += 1; this.poisonPower += 0.25; } },
      { id: 'counter_spike', name: '反震尖刺铠甲', sub: '格挡反击弹幕', icon: 'bolt', color: '#e2e8f0', desc: '受到攻击或格挡时，自动向攻击来源方向齐射尖刺反击弹（升级增加弹数与穿透）。', tag: '反击流派', maxLevel: 4, apply: () => {} },
      { id: 'unbreakable', name: '不屈的守护者', sub: '免死金牌强化', icon: 'heart', color: '#fde047', desc: '每关额外获得 1 次「HP 锁 1 点」免死并触发 3 秒无敌净化全屏弹幕！基础每关自带 1 次。', tag: '生存神技', maxLevel: 3, apply: () => { this.unbreakableLeft += 1; } },
      { id: 'holy_mercy', name: '献身慈爱 · 天使环', sub: '技能 1 光环强化', icon: 'star', color: '#fef08a', desc: '献身慈爱护罩持续时间 +1.4 秒，每秒回复生命与护盾量提升，护罩灼烧更痛。', tag: '光环辅助', maxLevel: 4, apply: () => { this.mercyPower += 0.25; } },
      { id: 'sally_agil', name: '莎莉的超加速', sub: '莎莉敏捷强化', icon: 'wind', color: '#a78bfa', desc: '莎莉攻速与移速提升、自然回避率 +8%，双刀伤害 +20%。', tag: '莎莉强化', maxLevel: 4, apply: () => { this.sallyPower += 0.2; this.dodgeChance = Math.min(0.6, this.dodgeChance + 0.08); } },
      { id: 'meditate', name: '冥想与毒无效', sub: '自律恢复被动', icon: 'book', color: '#34d399', desc: '每秒自动恢复生命提升 +2.5、回魔加快；毒无效体质让每秒额外回复护盾 +4。', tag: '回复强化', maxLevel: 4, apply: () => { this.regenRate += 2.5; this.shieldRegen += 4; } },
      { id: 'cover_charge', name: '掩护冲锋', sub: '冲刺撞击被动', icon: 'bolt', color: '#fb923c', desc: '冲刺（Space/Shift）变成人肉攻城锤：撞击敌人造成基于防御力的伤害并眩晕 0.8 秒！', tag: '冲撞击飞', maxLevel: 4, apply: () => {} },
      { id: 'atk_blade', name: '短刃新月磨锋', sub: '基础火力强化', icon: 'star', color: '#f0b929', desc: '全队所有伤害提升 18%，玩家投射物穿透数量 +1。', tag: '攻击强化', maxLevel: 5, apply: () => { this.atkBonus += 6; this.atkMult *= 1.18; this.pierceBonus += 1; } },
      { id: 'mecha_core', name: '机械神动力炉', sub: '觉醒形态强化', icon: 'gem', color: '#38bdf8', desc: '机械神能量获取 +25%，机甲持续时间 +2.5 秒，浮游炮数量 +1。', tag: '觉醒强化', maxLevel: 3, apply: () => { this.energyGainMult += 0.25; this.mechaDurationBonus += 2.5; this.mechaOrbitalBonus += 1; } },
      { id: 'fortress_body', name: '移动要塞装甲', sub: '护盾修复核心', icon: 'shield', color: '#93c5fd', desc: '最大护盾上限 +45 并立即补满，每秒护盾自动修复 +5 点。', tag: '护盾强化', maxLevel: 4, apply: () => { this.maxShieldHp += 45; this.shieldHp = this.maxShieldHp; this.shieldRegen += 5; } },
    ];
  }

  protected damageMultiplierCheck(): void {}

  // ---------------- Rendering ----------------
  protected drawExtras(g: Phaser.GameObjects.Graphics, bars: Phaser.GameObjects.Graphics) {
    // Shield arc in front when guarding (drawn on ground/air layer via worldGfx)
    if (this.guardActive && this.phase === 'playing') {
      const parryW = this.guardT <= 0.30;
      const a0 = this.guardAngle - 1.45, a1 = this.guardAngle + 1.45;
      const r = parryW ? 82 : 68;
      g.lineStyle(parryW ? 16 : 10, parryW ? 0xfde047 : 0xa855f7, parryW ? 0.55 : 0.35);
      g.beginPath(); g.arc(this.px, this.py - 10, r, a0, a1); g.strokePath();
      g.lineStyle(4, parryW ? 0xffffff : 0xe9d5ff, 0.92);
      g.beginPath(); g.arc(this.px, this.py - 10, r, a0, a1); g.strokePath();
      // Shield face polygon
      const sx = this.px + Math.cos(this.guardAngle) * (r - 8), sy = this.py - 10 + Math.sin(this.guardAngle) * (r - 8);
      g.fillStyle(0x2e1065, 0.75).fillCircle(sx, sy, 16);
      g.lineStyle(2, 0xc084fc, 1).strokeCircle(sx, sy, 16);
    }

    if (this.parryFlashT > 0) {
      g.lineStyle(6, 0xfde047, Math.min(1, this.parryFlashT * 3.5));
      g.strokeCircle(this.px, this.py - 10, 70 + (0.3 - this.parryFlashT) * 480);
    }

    // Devour maw visual in front of Maple
    if (this.devourT > 0) {
      const mx = this.px + Math.cos(this.devourAngle) * 108, my = this.py - 10 + Math.sin(this.devourAngle) * 108;
      const open = Math.sin(Math.min(1, this.devourT / 0.92) * Math.PI);
      g.fillStyle(0x3b0764, 0.85).fillCircle(mx, my, 74 + open * 28);
      g.lineStyle(6, 0xc026d3, 0.95).strokeCircle(mx, my, 74 + open * 28);
      g.lineStyle(3, 0xf0abfc, 0.8).strokeCircle(mx, my, 100 + open * 20);
      // Teeth ring triangles
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + this.elapsed * 6;
        const rr = 74 + open * 28;
        const tx = mx + Math.cos(a) * (rr - 8), ty = my + Math.sin(a) * (rr - 8);
        g.fillStyle(0xf8fafc, 0.95);
        const a1 = a + 0.12, a2 = a - 0.12;
        g.fillTriangle(mx + Math.cos(a) * (rr - 32), my + Math.sin(a) * (rr - 32), tx + Math.cos(a1) * 12, ty + Math.sin(a1) * 12, tx + Math.cos(a2) * 12, ty + Math.sin(a2) * 12);
      }
      g.lineStyle(3, 0xa855f7, 0.2).strokeCircle(this.px, this.py, 290);
    }

    // Poison Dragon breath serpentine stream
    if (this.breathT > 0) {
      const ux = Math.cos(this.breathAngle), uy = Math.sin(this.breathAngle);
      const nx = -uy, ny = ux;
      const range = 430 + (this.evolvedArmor ? 90 : 0);
      for (let step = 0; step < 12; step++) {
        const t = step / 12;
        const d = 50 + t * range;
        const wave = Math.sin(this.elapsed * 22 - t * 14) * (18 + t * 26);
        const x = this.px + ux * d + nx * wave, y = this.py - 10 + uy * d + ny * wave;
        g.fillStyle(step % 2 ? 0x84cc16 : 0xa855f7, 0.24 * (1 - t * 0.5)).fillCircle(x, y, 36 + t * 44);
        g.fillStyle(0xecfccb, 0.32 * (1 - t)).fillCircle(x, y, 16 + t * 18);
      }
      // Dragon head crest
      const hx = this.px + ux * 56, hy = this.py - 10 + uy * 56;
      g.fillStyle(0x4c1d95, 0.95).fillCircle(hx, hy, 28);
      g.fillStyle(0x4ade80, 1).fillCircle(hx + nx * 10 + ux * 8, hy + ny * 10 + uy * 8, 5);
      g.fillStyle(0x4ade80, 1).fillCircle(hx - nx * 10 + ux * 8, hy - ny * 10 + uy * 8, 5);
    }

    // Mecha orbital cannons
    if (this.mechaT > 0) {
      const orbs = 4 + this.mechaOrbitalBonus;
      for (let i = 0; i < orbs; i++) {
        const a = this.mechaAngle + (i / orbs) * Math.PI * 2;
        const ox = this.px + Math.cos(a) * 88, oy = this.py - 16 + Math.sin(a) * 74;
        g.fillStyle(0x0f172a, 0.95).fillCircle(ox, oy, 13);
        g.lineStyle(3, 0x38bdf8, 0.95).strokeCircle(ox, oy, 13);
        g.fillStyle(0xe0f2fe, 1).fillCircle(ox, oy, 5);
      }
      g.lineStyle(2, 0x38bdf8, 0.35).strokeCircle(this.px, this.py, 105);
    }

    // Unbreakable golden shield ring
    if (this.unbreakableT > 0) {
      g.lineStyle(5, 0xfde047, 0.5 + 0.4 * Math.sin(this.elapsed * 20));
      g.strokeCircle(this.px, this.py - 8, 56);
    }

    // Slash arcs
    for (const s of this.slashArcs) {
      const t = Math.max(0, s.life / 0.28);
      g.lineStyle(12 * t + 3, s.color, 0.5 * t);
      g.beginPath(); g.arc(s.x, s.y, s.r, s.a - 1.1, s.a + 1.1); g.strokePath();
      g.lineStyle(3 * t + 1, 0xffffff, 0.95 * t);
      g.beginPath(); g.arc(s.x, s.y, s.r, s.a - 1.1, s.a + 1.1); g.strokePath();
    }

    // Boss special telegraphs
    const b = this.bossRef;
    if (b && b.active) {
      if (b.kind === 'boss_icebird' && b.state === 1) {
        const p = 1 - Math.max(0, b.stateT / 0.9);
        const ex = b.x + b.tx * 800, ey = b.y + b.ty * 800;
        g.lineStyle(76, 0x38bdf8, 0.14 + p * 0.22).lineBetween(b.x, b.y, ex, ey);
        g.lineStyle(3, 0xffffff, 0.9).lineBetween(b.x, b.y, ex, ey);
      }
      if (b.kind === 'boss_gm' && b.state === 3) {
        const p = 1 - Math.max(0, b.stateT / 1.15);
        g.fillStyle(0xef4444, 0.12 + p * 0.25);
        g.fillRect(b.tx - 48, b.ty - 290, 96, 580);
        g.fillRect(b.tx - 290, b.ty - 48, 580, 96);
        g.lineStyle(3, 0xfca5a5, 0.85);
        g.strokeRect(b.tx - 48, b.ty - 290, 96, 580);
        g.strokeRect(b.tx - 290, b.ty - 48, 580, 96);
      }
      // Boss HP small overhead glow ring for target readability
      if (b.flashT > 0) bars.lineStyle(3, 0xffffff, 0.8).strokeCircle(b.x, b.y, b.r + 8);
    }
  }

  protected hudExtra() {
    const lv = this.levels['sally_agil'] || 0;
    const atkShown = Math.round((this.activeHero === 'sally' ? (18 + this.atkBonus) * this.sallyPower : (13 + this.defStat * 0.045 + this.atkBonus)) * this.atkMult);
    return {
      hp: Math.round(this.hp), maxHp: Math.round(this.maxHp),
      def: this.activeHero === 'maple' ? Math.round(this.defStat) : Math.round(32 + (this.levels['def_stack'] || 0) * 10),
      atk: atkShown,
      moveSpeed: Math.round(this.moveSpeedNow()),
      activeHero: this.activeHero === 'maple' ? '梅普露' : '莎莉',
      heroColor: this.activeHero === 'maple' ? '#c084fc' : '#a78bfa',
      partnerName: this.activeHero === 'maple' ? '莎莉' : '梅普露',
      formLabel: this.mechaT > 0 ? '机械神 · 完全觉醒' : this.evolvedArmor ? '黑甲毒龙进化 · 移动要塞' : this.activeHero === 'maple' ? '暗夜之影黑甲大盾' : '超加速双刀刺客',
      resonance: Math.round(this.resonance),
      ultTimeLeft: Math.max(0, this.mechaT),
      devourCharges: this.devourCharges,
      maxDevourCharges: this.maxDevourCharges,
      guard: this.guardActive,
      parryWindow: this.guardActive && this.guardT <= 0.30,
      bossName: this.bossRef && this.bossRef.active ? this.bossName : '',
      skills: [
        { key: '按住 F/右键', name: '举盾架防·精准盾反', cd: 0, cdMax: 0, ready: true, color: '#c084fc', active: this.guardActive },
        { key: 'E', name: `恶食吞噬(${this.devourCharges})`, cd: this.cd('devour'), cdMax: 1.15, ready: this.cd('devour') <= 0.01 && this.devourCharges >= 1, color: '#e879f9' },
        { key: 'R', name: '毒龙吐息', cd: this.cd('poisonBreath'), cdMax: 6.5, ready: this.cd('poisonBreath') <= 0.01 && this.mp >= 28, color: '#84cc16' },
        { key: 'C', name: this.mechaT > 0 ? '机械神运转中' : `机械神觉醒(${Math.round(this.resonance)}%)`, cd: this.mechaT, cdMax: 12, ready: this.mechaT <= 0 && this.resonance >= 100, color: '#38bdf8' },
        { key: '1', name: '献身慈爱光环', cd: this.cd('mercy'), cdMax: 15, ready: this.cd('mercy') <= 0.01, color: '#fde047' },
        { key: '2', name: '双子破坏锤', cd: this.cd('twins'), cdMax: 17, ready: this.cd('twins') <= 0.01, color: '#fb923c' },
      ],
      extraStatLabel: '吞噬数量',
      extraStatValue: `${this.eatenTotal} 只魔物 / 不屈余量 ${this.unbreakableLeft} 次`,
      hint: lv >= 0 ? '技巧：按住 F 或右键举盾时，刚按下 0.3 秒内的受击会触发「完美盾反」反弹全部近处弹幕！红色「防御贯穿」弹请用 E 恶食吃掉或切莎莉 Q 闪避。' : '',
    };
  }

  protected debugExtras() {
    return {
      fillResonance: () => { this.resonance = 100; this.syncHud(true); },
      giveDevour: () => { this.devourCharges = this.maxDevourCharges; this.setCd('devour', 0); this.syncHud(true); },
      castDevour: () => this.castDevour(),
      castBreath: () => this.castPoisonBreath(),
      castMecha: () => { this.resonance = 100; this.castMecha(); },
      switchHero: () => this.switchHero(),
      setGuard: (v: boolean) => { this.touchGuard = v; this.guardHolding = v; },
      resetSwitchCd: () => { this.switchCd = 0; },
      spawnTestBulletAt: (angleOffset = 0, pierce = false, dmg = 30) => {
        const a = this.faceAngle + angleOffset;
        const sx = this.px + Math.cos(a) * 88, sy = this.py + Math.sin(a) * 88;
        const b = this.spawnEB(sx, sy, Math.atan2(this.py - sy, this.px - sx), 330, dmg, { pierceShield: pierce, tex: pierce ? 'pr_lance' : 'pr_orb' });
        if (b && pierce) b.sprite.setTint(0xef4444);
      },
      spawnTestEnemyClose: (kind = 'ene_venombug') => {
        return !!this.spawnEnemy(kind, this.px + Math.cos(this.faceAngle) * 110, this.py + Math.sin(this.faceAngle) * 110);
      },
      poisonAll: () => { for (const e of this.enemies) if (e.active) { e.poison = 12; e.poisonT = 10; } this.syncHud(true); },
      combatStats: () => ({ parryTotal: this.parryTotal, eatenTotal: this.eatenTotal, devourCharges: this.devourCharges, guardActive: this.guardActive, guardT: this.guardT, hero: this.activeHero, mechaT: this.mechaT }),
      prepParryTest: () => {
        this.invulnT = 0; this.dashT = 0; this.clearBulletsAndEnemies(); this.spawnT = 8;
        this.mechaT = 0; this.mercyT = 0; this.breathT = 0; this.devourT = 0; this.unbreakableT = 0;
        this.activeHero = 'maple'; this.switchCd = 0;
        this.heroSprite.setTexture('npc_maple'); this.playerScale = 0.54; this.heroSprite.setScale(0.54);
        this.guardHolding = false; this.touchGuard = false; this.guardActive = false; this.guardT = 0;
        this.hp = this.maxHp; this.shieldHp = this.maxShieldHp; this.faceAngle = -Math.PI / 2;
        this.syncHud(true);
      },
    };
  }
}
