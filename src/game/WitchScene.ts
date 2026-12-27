import Phaser from 'phaser';
import { AudioSystem } from './audio';
import { bridge, uiModalState } from './bridge';
import { BUDGET, WITCH_STATS, WORLD_H, WORLD_W, assetUrl } from './config';
import { ACTS, BLESSINGS, CAMP_EVENTS, ENDING, PROLOGUE, RELICS, SAO_ACTS, SAO_PROLOGUE, SAO_ENDING } from './content';
import { generateSprites } from './sprites';
import { ELEMENTS, ELEMENT_ORDER, emBoost, reactionBetween, ElementId } from './elements';
import { BlessingDef, CampEvent, Difficulty, HudSnapshot, Modifiers, RunMode, StorySlide, WitchId } from './types';
import { storage } from './storage';

interface PBullet {
  active: boolean; x: number; y: number; vx: number; vy: number;
  dmg: number; r: number; pierce: number; bounce: number; life: number;
  kind: 'star' | 'zolt' | 'reflected' | 'fern'; sprite: Phaser.GameObjects.Image; hitUids: number[];
  elem?: ElementId;
}

interface EBullet {
  active: boolean; x: number; y: number; vx: number; vy: number;
  dmg: number; r: number; life: number; kind: 'orb' | 'crescent'; sprite: Phaser.GameObjects.Image;
}

type EnemyKind = 'slime' | 'imp' | 'skeleton' | 'garg' | 'shield' | 'mimic' | 'mimicKing' | 'general' | 'aura' | 'kobold' | 'beetle' | 'koboldLord' | 'heathcliff';

interface Enemy {
  uid: number; active: boolean; kind: EnemyKind; x: number; y: number; vx: number; vy: number;
  hp: number; maxHp: number; r: number; speed: number; dmg: number; gold: number; xp: number;
  sprite: Phaser.GameObjects.Image; flashT: number; slowT: number; shootT: number; aiT: number;
  state: number; stateT: number; tx: number; ty: number; isBoss: boolean; spawnAge: number;
  lastOrbHit: number; summoned: boolean;
  elemAura?: ElementId | null; auraT?: number; freezeT?: number; burnT?: number; burnTick?: number; quickenT?: number; shredT?: number;
}

interface Particle {
  active: boolean; x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; scale: number; sprite: Phaser.GameObjects.Image; gravity: number; fade: boolean;
}

interface Pickup {
  active: boolean; kind: 'coin' | 'gem' | 'potion'; x: number; y: number; vx: number; vy: number;
  val: number; life: number; phase: number; sprite: Phaser.GameObjects.Image;
}

interface ChestObj {
  active: boolean; x: number; y: number; isMimic: boolean; reveal: boolean; age: number; sprite: Phaser.GameObjects.Image;
}

interface ZoneHazard {
  active: boolean; x: number; y: number; r: number; t: number; maxT: number; kind: 'aura_ring' | 'meteor';
}

interface TelegraphDash { active: boolean; x: number; y: number; angle: number; t: number; enemyUid: number }

const SPAWN_POOLS = {
  slime: { hp: 34, r: 23, speed: 92, dmg: 10, gold: 4, xp: 5, tex: 'ene_slime', scale: 0.72 },
  imp: { hp: 44, r: 22, speed: 108, dmg: 11, gold: 5, xp: 6, tex: 'ene_imp', scale: 0.72 },
  skeleton: { hp: 66, r: 23, speed: 112, dmg: 13, gold: 6, xp: 8, tex: 'ene_skel', scale: 0.74 },
  garg: { hp: 62, r: 25, speed: 96, dmg: 12, gold: 7, xp: 8, tex: 'ene_garg', scale: 0.74 },
  shield: { hp: 115, r: 27, speed: 76, dmg: 14, gold: 9, xp: 11, tex: 'ene_shield', scale: 0.76 },
  mimic: { hp: 92, r: 27, speed: 198, dmg: 19, gold: 20, xp: 16, tex: 'spr_chest', scale: 0.82 },
  mimicKing: { hp: 1650, r: 64, speed: 150, dmg: 22, gold: 160, xp: 90, tex: 'boss_mimic', scale: 0.95 },
  general: { hp: 2600, r: 56, speed: 135, dmg: 24, gold: 200, xp: 110, tex: 'boss_general', scale: 0.92 },
  aura: { hp: 5400, r: 46, speed: 118, dmg: 24, gold: 320, xp: 200, tex: 'boss_aura', scale: 0.95 },
  kobold: { hp: 56, r: 22, speed: 134, dmg: 12, gold: 6, xp: 7, tex: 'ene_kobold', scale: 0.74 },
  beetle: { hp: 82, r: 25, speed: 102, dmg: 13, gold: 8, xp: 9, tex: 'ene_beetle', scale: 0.76 },
  koboldLord: { hp: 3200, r: 56, speed: 132, dmg: 23, gold: 220, xp: 120, tex: 'boss_kobold', scale: 0.95 },
  heathcliff: { hp: 6200, r: 50, speed: 108, dmg: 25, gold: 360, xp: 220, tex: 'boss_heathcliff', scale: 0.95 },
};

const BASE_MODS: Modifiers = {
  elainaBolts: 3, zoltPierce: 3, power: 1, moveSpeed: 1, dashCooldown: 1,
  magnetRange: 115, goldGain: 1, xpGain: 1, resonanceGain: 1, assistCooldown: 1,
  whirlwindDuration: 2.8, reflectDamage: 1, bounce: 0, frost: 0, critChance: 0.05,
  mimicSafe: false, lifestealChance: 0, orbitals: 0, comboGain: 1,
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class WitchScene extends Phaser.Scene {
  private audio = new AudioSystem();
  private rng = mulberry32(20261223);
  private phase: HudSnapshot['phase'] = 'title';

  // Sprites & pools
  private pPool: PBullet[] = [];
  private ePool: EBullet[] = [];
  private enemies: Enemy[] = [];
  private parts: Particle[] = [];
  private picks: Pickup[] = [];
  private chests: ChestObj[] = [];
  private zones: ZoneHazard[] = [];

  private activeSprite!: Phaser.GameObjects.Image;
  private compSprite!: Phaser.GameObjects.Image;
  private activeHalo!: Phaser.GameObjects.Image;
  private compHalo!: Phaser.GameObjects.Image;
  private whirlGfx!: Phaser.GameObjects.Image;
  private circleGfx!: Phaser.GameObjects.Image;
  private barrierSprite!: Phaser.GameObjects.Image;
  private auraPlayerCircle!: Phaser.GameObjects.Image;
  private npcSprite!: Phaser.GameObjects.Image;
  private portalSprite!: Phaser.GameObjects.Image;
  private crosshair!: Phaser.GameObjects.Graphics;
  private worldGfx!: Phaser.GameObjects.Graphics;
  private barsGfx!: Phaser.GameObjects.Graphics;
  private floorSprite!: Phaser.GameObjects.TileSprite;
  private titleFireflies: Phaser.GameObjects.Image[] = [];
  private props: { x: number; y: number; r: number; sprite: Phaser.GameObjects.Image }[] = [];
  private orbitSprites: Phaser.GameObjects.Image[] = [];
  private hurtVignette: Phaser.GameObjects.Image | null = null;
  private textPool: { obj: Phaser.GameObjects.Text; life: number; active: boolean }[] = [];

  // Run state
  private runMode: RunMode = 'story';
  private difficulty: Difficulty = 'witch';
  private actIndex = 0;
  private endlessWave = 1;
  private px = WORLD_W / 2;
  private py = WORLD_H / 2 + 120;
  private compX = WORLD_W / 2 - 90;
  private compY = WORLD_H / 2 + 160;
  private faceAngle = -Math.PI / 2;
  private activeWitch: WitchId = 'elaina';
  private hp = 100;
  private maxHp = 100;
  private gold = 0;
  private level = 1;
  private xp = 0;
  private xpNext = 36;
  private resonance = 0;
  private kills = 0;
  private totalKills = 0;
  private totalGoldEarned = 0;
  private runTime = 0;
  private actElapsed = 0;
  private invulnT = 0;
  private fireT = 0;
  private compFireT = 0;
  private dashT = 0;
  private dashCd = 0;
  private dashDirX = 0;
  private dashDirY = 1;
  private swapCd = 0;
  private burstSwapCd = 0;
  private specialCd = 0;
  private whirlT = 0;
  private whirlTickT = 0;
  private barrierT = 0;
  private barrierReleaseReady = false;
  private ultT = 0;
  private ultMeteorT = 0;
  private fernCd = 0;
  private sayaCd = 0;
  private fernWaveT = 0;
  private fernWavesLeft = 0;
  private npcShowT = 0;
  private portalOpen = false;
  private bossSpawned = false;
  private bossRef: Enemy | null = null;
  private auraPhase = 1;
  private auraRingT = 0;
  private auraSummonT = 0;
  private auraScaleT = 0;
  private finaleActive = false;
  private finaleProgress = 0;
  private finaleTimeLeft = 0;
  private finaleHolding = false;
  private finaleEnded = false;
  private victoryTimer = 0;
  private spawnT = 1.2;
  private chestSpawnT = 12;
  private shakeT = 0;
  private hitStopT = 0;
  private flashOverlay!: Phaser.GameObjects.Rectangle;
  private vignetteRect!: Phaser.GameObjects.Rectangle;

  private relicLevels: Record<string, number> = {};
  private blessingLevels: Record<string, number> = {};
  private mods: Modifiers = { ...BASE_MODS };

  private storyQueue: StorySlide[] = [];
  private storyIdx = 0;
  private storyCtx = '';
  private pendingNextActIndex = 0;
  private campEvent: CampEvent | null = null;
  private bannerTimer = 0;
  private barkTimer = 0;
  private unlockedCodex = new Set<string>(['elaina', 'frieren']);
  private prevPhaseBeforePause: 'playing' = 'playing';
  private hudSyncT = 0;
  private ambientT = 0;
  private levelOptionList: BlessingDef[] = [];
  private shopList: { relic: (typeof RELICS)[number]; cost: number; sold: boolean }[] = [];
  private highScore = storage.get<number>('ashen_highscore', 0);
  private touchMode = false;
  private autoAim = true;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private heldCodes = new Set<string>();
  private justPressed = new Set<string>();
  private pointerDown = false;
  private rightDown = false;
  private listenersClean: (() => void)[] = [];
  private timeScaleSim = 1;
  private elemInfusion: ElementId = 'anemo';
  private elemMastery = 0;
  private reactionCount = 0;
  private lastReaction = '';
  private lunarActive = false;
  private elemReactMult = 1;
  private elemAmpBonus = 0;
  private bossPoise = 100;
  private bossBrokenT = 0;
  private poiseCd = 0;
  private elemBursts: { x: number; y: number; r: number; color: number; life: number; maxLife: number }[] = [];
  private elemLines: { x1: number; y1: number; x2: number; y2: number; color: number; life: number; maxLife: number }[] = [];

  constructor() {
    super('WitchScene');
  }

  create() {
    generateSprites(this);
    // Full reset for safe scene restarts (Phaser reuses Scene instances on scene.start)
    this.cleanedUp = false;
    this.pPool.length = 0; this.ePool.length = 0; this.enemies.length = 0;
    this.parts.length = 0; this.picks.length = 0; this.chests.length = 0; this.zones.length = 0;
    this.titleFireflies.length = 0; this.props.length = 0; this.orbitSprites.length = 0;
    this.textPool.length = 0; this.slashMarks.length = 0; this.crossZones.length = 0;
    this.elemBursts.length = 0; this.elemLines.length = 0;
    this.listenersClean = [];
    this.keys = {};
    this.heldCodes.clear(); this.justPressed.clear();
    this.pointerDown = false; this.rightDown = false;
    this.kills = 0; this.totalKills = 0; this.totalGoldEarned = 0; this.runTime = 0;
    if (this.audio) this.audio.dispose();
    this.audio = new AudioSystem();
    this.rng = mulberry32(20261223);

    this.floorSprite = this.add.tileSprite(0, 0, WORLD_W, WORLD_H, 'floor_0').setOrigin(0, 0).setDepth(-20);

    // Arena boundary decorative rune circle & props
    const borderGfx = this.add.graphics().setDepth(-10);
    borderGfx.lineStyle(6, 0xd69900, 0.35);
    borderGfx.strokeRoundedRect(16, 16, WORLD_W - 32, WORLD_H - 32, 24);
    borderGfx.lineStyle(2, 0xf0b929, 0.25);
    borderGfx.strokeRoundedRect(30, 30, WORLD_W - 60, WORLD_H - 60, 18);

    for (let i = 0; i < 34; i++) {
      const edge = i % 4;
      const t = (Math.floor(i / 4) + 0.5) / 9;
      let x = 0, y = 0;
      if (edge === 0) { x = t * WORLD_W; y = 48; }
      else if (edge === 1) { x = t * WORLD_W; y = WORLD_H - 48; }
      else if (edge === 2) { x = 48; y = t * WORLD_H; }
      else { x = WORLD_W - 48; y = t * WORLD_H; }
      const isTree = edge === 0 || edge === 1;
      const tex = isTree ? 'prop_tree' : (i % 3 === 0 ? 'prop_pillar' : 'prop_rock');
      const sp = this.add.image(x, y, tex).setDepth(-5).setScale(isTree ? 0.85 : 0.72).setAlpha(0.92);
      this.props.push({ x, y, r: isTree ? 28 : 30, sprite: sp });
    }

    // Scattered interior ruins (low collision decorative pillars, avoid center)
    const innerSpots = [
      [460, 380], [1720, 390], [420, 1180], [1760, 1200], [1100, 240], [1100, 1360],
    ];
    innerSpots.forEach(([x, y]) => {
      const sp = this.add.image(x, y, 'prop_pillar').setDepth(y).setScale(0.72);
      this.props.push({ x, y: y + 26, r: 24, sprite: sp });
    });

    this.barsGfx = this.add.graphics().setDepth(4000);
    this.worldGfx = this.add.graphics().setDepth(3990);

    // Halos & magic circles
    this.activeHalo = this.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(10);
    this.compHalo = this.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(9);
    this.whirlGfx = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setDepth(12).setVisible(false);
    this.circleGfx = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setDepth(11).setVisible(false);
    this.auraPlayerCircle = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setDepth(8).setVisible(false);

    this.activeSprite = this.add.image(this.px, this.py, 'spr_elaina').setScale(0.52).setDepth(50);
    this.compSprite = this.add.image(this.compX, this.compY, 'spr_frieren').setScale(0.49).setDepth(45);
    this.barrierSprite = this.add.image(0, 0, 'fx_hex').setBlendMode(Phaser.BlendModes.ADD).setDepth(60).setVisible(false);
    this.npcSprite = this.add.image(0, 0, 'spr_frieren').setScale(0.48).setDepth(44).setVisible(false);
    this.portalSprite = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setTint(0xf0b929).setScale(0.5).setDepth(20).setVisible(false);

    for (let i = 0; i < 3; i++) {
      const sp = this.add.image(0, 0, 'pr_star').setScale(0.85).setDepth(65).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
      this.orbitSprites.push(sp);
    }

    // Pre-allocate pools
    for (let i = 0; i < BUDGET.maxPlayerBullets; i++) {
      const sp = this.add.image(0, 0, 'pr_star').setVisible(false).setActive(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(80);
      this.pPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, dmg: 0, r: 10, pierce: 1, bounce: 0, life: 0, kind: 'star', sprite: sp, hitUids: [] });
    }
    for (let i = 0; i < BUDGET.maxEnemyBullets; i++) {
      const sp = this.add.image(0, 0, 'pr_orb').setVisible(false).setActive(false).setDepth(75);
      this.ePool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, dmg: 10, r: 10, life: 0, kind: 'orb', sprite: sp });
    }
    for (let i = 0; i < BUDGET.maxEnemies; i++) {
      const sp = this.add.image(0, 0, 'ene_slime').setVisible(false).setActive(false).setDepth(40);
      this.enemies.push({
        uid: 0, active: false, kind: 'slime', x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, r: 20, speed: 80, dmg: 10, gold: 3, xp: 5,
        sprite: sp, flashT: 0, slowT: 0, shootT: 1, aiT: 0, state: 0, stateT: 0, tx: 0, ty: 0, isBoss: false, spawnAge: 0, lastOrbHit: 0, summoned: false,
      });
    }
    for (let i = 0; i < BUDGET.maxParticles; i++) {
      const sp = this.add.image(0, 0, 'fx_glow').setVisible(false).setActive(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(90);
      this.parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, scale: 0.3, sprite: sp, gravity: 0, fade: true });
    }
    for (let i = 0; i < BUDGET.maxPickups; i++) {
      const sp = this.add.image(0, 0, 'pr_coin').setVisible(false).setActive(false).setDepth(30);
      this.picks.push({ active: false, kind: 'coin', x: 0, y: 0, vx: 0, vy: 0, val: 1, life: 0, phase: i, sprite: sp });
    }
    for (let i = 0; i < 16; i++) {
      const sp = this.add.image(0, 0, 'spr_chest').setVisible(false).setActive(false).setScale(0.8).setDepth(35);
      this.chests.push({ active: false, x: 0, y: 0, isMimic: false, reveal: false, age: 0, sprite: sp });
    }
    for (let i = 0; i < 20; i++) this.zones.push({ active: false, x: 0, y: 0, r: 80, t: 0, maxT: 1.2, kind: 'aura_ring' });
    for (let i = 0; i < 36; i++) {
      const t = this.add.text(0, 0, '', { fontFamily: "'Noto Serif SC', Georgia, serif", fontSize: '22px', color: '#ffffff', fontStyle: 'bold', stroke: '#120f18', strokeThickness: 4 }).setOrigin(0.5).setDepth(4500).setVisible(false);
      this.textPool.push({ obj: t, life: 0, active: false });
    }

    // Ambient fireflies for title / camp
    for (let i = 0; i < 45; i++) {
      const f = this.add.image(this.rng() * WORLD_W, this.rng() * WORLD_H, 'fx_glow')
        .setTint(i % 2 ? 0xf0b929 : 0x5eead4).setBlendMode(Phaser.BlendModes.ADD).setScale(0.22).setDepth(5);
      this.titleFireflies.push(f);
    }

    this.kiritoSprite = this.add.image(0, 0, 'npc_kirito').setScale(0.52).setDepth(64).setVisible(false);
    this.asunaSprite = this.add.image(0, 0, 'npc_asuna').setScale(0.5).setDepth(64).setVisible(false);
    for (let i = 0; i < 56; i++) this.slashMarks.push({ active: false, x: 0, y: 0, angle: 0, radius: 40, arc: 1.6, width: 8, color: 0xffffff, life: 0, maxLife: 0.25 });
    for (let i = 0; i < 10; i++) this.crossZones.push({ active: false, x: 0, y: 0, angle: 0, t: 0, maxT: 1 });
    this.crosshair = this.add.graphics().setDepth(5000);
    this.flashOverlay = this.add.rectangle(0, 0, 100, 100, 0xffffff, 0).setOrigin(0).setScrollFactor(0).setDepth(6000);
    this.vignetteRect = this.add.rectangle(0, 0, 100, 100, 0xef4444, 0).setOrigin(0).setScrollFactor(0).setDepth(5900);

    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.centerOn(this.px, this.py);

    this.bindInput();
    this.bindBridgeActions();
    this.setupTitleScene();

    const onScaleResize = (size: Phaser.Structs.Size) => {
      if (this.cleanedUp) return;
      this.cameras.main.setZoom(size.width < 760 ? 0.85 : 1);
      this.flashOverlay.setSize(size.width, size.height);
      this.vignetteRect.setSize(size.width, size.height);
    };
    this.scale.on('resize', onScaleResize);
    this.listenersClean.push(() => this.scale.off('resize', onScaleResize));
    this.flashOverlay.setSize(this.scale.width, this.scale.height);
    this.vignetteRect.setSize(this.scale.width, this.scale.height);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanup());

    bridge.notify({
      muted: this.audio.muted,
      highScore: this.highScore,
      isTouch: this.touchMode,
      phase: 'title',
    });
  }

  private cleanedUp = false;

  private cleanup() {
    if (this.cleanedUp) return;
    this.cleanedUp = true;
    this.audio.dispose();
    this.listenersClean.forEach((fn) => fn());
    this.listenersClean = [];
    try { this.worldGfx?.clear(); this.barsGfx?.clear(); } catch { /* teardown race safe */ }
  }

  private bindInput() {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,SHIFT,Q,TAB,E,F,R,ONE,TWO,ENTER,ESC,P') as Record<string, Phaser.Input.Keyboard.Key>;
      kb.addCapture(['UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE', 'TAB']);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Tab' || (e.code === 'Space' && this.phase !== 'title')) e.preventDefault();
      this.heldCodes.add(e.code);
      if (!e.repeat) {
        this.justPressed.add(e.code);
        this.audio.unlock();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => { this.heldCodes.delete(e.code); };
    const onBlur = () => { this.heldCodes.clear(); this.justPressed.clear(); this.pointerDown = false; this.rightDown = false; if (this.phase === 'playing') this.pauseGame(); };
    const onVis = () => { if (document.hidden && this.phase === 'playing') this.pauseGame(); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    const onPointerDown = (e: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (e.wasTouch) {
        this.touchMode = true;
        bridge.notify({ isTouch: true });
      } else {
        if (e.button === 2) { this.rightDown = true; if (this.phase === 'playing') this.castSpecial(); }
        else this.pointerDown = true;
      }
    };
    const onPointerUp = (e: Phaser.Input.Pointer) => {
      if (e.button === 2) this.rightDown = false; else this.pointerDown = false;
    };
    this.input.on('pointerdown', onPointerDown);
    this.input.on('pointerup', onPointerUp);
    const canvas = this.game.canvas;
    const onCtx = (e: MouseEvent) => e.preventDefault();
    canvas.addEventListener('contextmenu', onCtx);

    this.listenersClean.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
      this.input.off('pointerdown', onPointerDown);
      this.input.off('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onCtx);
    });
  }

  private bindBridgeActions() {
    bridge.bindEngine({
      startStory: (diff?: Difficulty, mode?: RunMode) => {
        this.audio.unlock();
        this.difficulty = diff || bridge.snapshot.difficulty || 'witch';
        this.runMode = mode || 'story';
        this.resetRunStats();
        // Space / button from title jumps right into Act 1 (story intro can be watched via 序章 button)
        this.startAct(0);
      },
      startEndless: (diff?: Difficulty) => {
        this.audio.unlock();
        this.difficulty = diff || 'witch';
        this.runMode = 'endless';
        this.resetRunStats();
        this.endlessWave = 1;
        this.startAct(0);
      },
      watchPrologue: () => {
        this.storyQueue = PROLOGUE;
        this.storyIdx = 0;
        this.storyLineIdx = 0;
        this.storyCtx = 'prologue';
        this.phase = 'cutscene';
        bridge.notify({ phase: 'cutscene', storySlides: PROLOGUE, storyIndex: 0, storyLineIdx: 0, storyContext: 'prologue' });
        this.audio.sfx('ui');
      },
      continueStory: () => this.advanceStory(),
      selectBlessing: (idx: number) => this.pickBlessing(idx),
      campChoose: (idx: number) => this.chooseCampOption(idx),
      openShopFromCamp: () => this.openShop(),
      buyRelic: (idx: number) => this.buyRelicAt(idx),
      buyShopHeal: () => this.buyShopHeal(),
      leaveShop: () => this.leaveShop(),
      togglePause: () => {
        if (this.phase === 'playing') this.pauseGame();
        else if (this.phase === 'paused') this.resumeGame();
      },
      resume: () => this.resumeGame(),
      returnToTitle: () => this.setupTitleScene(),
      retryCurrentAct: () => {
        const keepAct = this.actIndex;
        this.hp = this.maxHp;
        this.gold = Math.max(0, Math.floor(this.gold * 0.8));
        this.startAct(keepAct);
      },
      switchWitch: () => this.switchWitch(),
      selectWitch: (w: WitchId) => { if (w !== this.activeWitch) this.switchWitch(); },
      castSpecial: () => this.castSpecial(),
      triggerUlt: () => this.triggerUlt(),
      castFern: () => this.castFern(),
      castSaya: () => this.castSaya(),
      holdFinale: (holding: boolean) => { this.finaleHolding = holding; },
      toggleMute: () => {
        const m = this.audio.toggleMute();
        bridge.notify({ muted: m });
      },
      toggleAutoAim: () => {
        this.autoAim = !this.autoAim;
        bridge.notify({ autoAim: this.autoAim });
        this.audio.sfx('ui');
      },
      dash: () => this.tryDash(),
      enterPortal: () => { if (this.phase === 'playing' && this.portalOpen) this.completeAct(); },
      startSao: (diff?: Difficulty) => {
        this.audio.unlock();
        this.difficulty = diff || bridge.snapshot.difficulty || 'witch';
        this.resetRunStats();
        this.storyQueue = SAO_PROLOGUE;
        this.storyIdx = 0;
        this.storyLineIdx = 0;
        this.storyCtx = 'sao_start';
        this.phase = 'cutscene';
        this.audio.sfx('system');
        this.audio.setMusic('sao');
        bridge.notify({ phase: 'cutscene', storySlides: SAO_PROLOGUE, storyIndex: 0, storyLineIdx: 0, storyContext: 'sao_start' });
      },
      triggerCombo: () => this.triggerCombo(),
      castKirito: () => this.castKirito(),
      castAsuna: () => this.castAsuna(),
      skipCutin: () => {
        if (this.comboT > 0) {
          if (this.comboT < 2.05) this.comboT = 2.045;
          else this.comboT = 2.6;
        }
      },
      cycleElement: (el?: ElementId) => this.cycleElement(el),
    });
  }

  private resetRunStats() {
    this.maxHp = 100;
    this.hp = 100;
    this.gold = 60;
    this.level = 1;
    this.xp = 0;
    this.xpNext = 36;
    this.resonance = 0;
    this.totalKills = 0;
    this.totalGoldEarned = 0;
    this.runTime = 0;
    this.activeWitch = 'elaina';
    this.relicLevels = {};
    this.blessingLevels = {};
    this.mods = { ...BASE_MODS };
    this.auraPhase = 1;
    this.finaleActive = false;
    this.finaleEnded = false;
    this.comboGauge = 65;
    this.comboAnnounced = false;
    this.comboT = 0;
    this.comboBeamT = 0;
    this.kiritoCd = 0; this.asunaCd = 0;
    this.kiritoT = 0; this.asunaT = 0;
    this.hitCount = 0; this.hitTimer = 0; this.hitLabel = '';
    this.heathBlockT = 0; this.heathCycleT = 4.2;
    this.campPowerAdd = 0; this.bonusMaxHp = 0; this.bonusSpeedBonus = 1;
    this.campDashMult = 1; this.saoAssistMult = 1; this.campResBonus = 1;
    this.comboStage = 0; this.comboTickAcc = 0;
    this.elemInfusion = 'anemo'; this.reactionCount = 0; this.lastReaction = '';
    this.bossPoise = 100; this.bossBrokenT = 0; this.poiseCd = 0;
    this.elemBursts.length = 0; this.elemLines.length = 0;
    this.recomputeMods();
  }

  private setupTitleScene() {
    this.phase = 'title';
    this.audio.setMusic('field');
    this.clearAllEntities();
    this.px = WORLD_W / 2;
    this.py = WORLD_H / 2;
    this.compX = this.px + 85;
    this.compY = this.py + 26;
    this.activeWitch = 'elaina';
    this.activeSprite.setTexture('spr_elaina').setScale(0.62).setVisible(true).setPosition(this.px - 46, this.py);
    this.compSprite.setTexture('spr_frieren').setScale(0.6).setVisible(true).setPosition(this.px + 46, this.py + 6);
    this.portalSprite.setVisible(false);
    this.whirlGfx.setVisible(false);
    this.circleGfx.setVisible(false);
    this.barrierSprite.setVisible(false);
    this.auraPlayerCircle.setVisible(false);
    this.npcSprite.setVisible(false);
    this.floorSprite.setTexture('floor_0');
    this.worldGfx.clear();
    this.barsGfx.clear();
    this.cameras.main.setZoom(1.05);
    this.cameras.main.centerOn(this.px, this.py - 20);
    bridge.notify({
      phase: 'title', activeGame: 'witch', bossActive: false, finaleActive: false, campEvent: null, banner: null, bark: null,
      storySlides: [], storyIndex: 0, storyLineIdx: 0, levelOptions: [], shopItems: [], victoryStats: null, highScore: this.highScore, cutin: null,
      muted: this.audio.muted,
    });
  }

  private clearAllEntities() {
    for (const b of this.pPool) { b.active = false; b.sprite.setVisible(false); }
    for (const b of this.ePool) { b.active = false; b.sprite.setVisible(false); }
    for (const e of this.enemies) { e.active = false; e.sprite.setVisible(false); }
    for (const p of this.parts) { p.active = false; p.sprite.setVisible(false); }
    for (const p of this.picks) { p.active = false; p.sprite.setVisible(false); }
    for (const c of this.chests) { c.active = false; c.sprite.setVisible(false); }
    for (const z of this.zones) z.active = false;
    this.bossRef = null;
    this.portalOpen = false;
    this.finaleActive = false;
    this.ultT = 0;
    this.whirlT = 0;
    this.barrierT = 0;
    this.comboT = 0;
    this.comboBeamT = 0;
    this.comboStage = 0;
    this.comboTickAcc = 0;
    this.kiritoT = 0; this.asunaT = 0;
    if (this.kiritoSprite) this.kiritoSprite.setVisible(false);
    if (this.asunaSprite) this.asunaSprite.setVisible(false);
    for (const m of this.slashMarks) m.active = false;
    for (const z of this.crossZones) z.active = false;
    this.elemBursts.length = 0; this.elemLines.length = 0;
  }

  private currentAct() {
    if (this.runMode === 'sao') return SAO_ACTS[this.actIndex % SAO_ACTS.length];
    if (this.runMode === 'endless') {
      // Cycle themes & bosses in endless
      return ACTS[this.actIndex % ACTS.length];
    }
    return ACTS[this.actIndex];
  }

  private startAct(idx: number) {
    this.actIndex = idx;
    const act = this.currentAct();
    this.clearAllEntities();
    this.floorSprite.setTexture(this.runMode === 'sao' ? `floor_sao_${idx % 3}` : `floor_${idx % ACTS.length}`);
    this.px = WORLD_W / 2;
    this.py = WORLD_H / 2 + 140;
    this.compX = this.px - 85;
    this.compY = this.py + 40;
    this.activeSprite.setPosition(this.px, this.py).setVisible(true);
    this.compSprite.setPosition(this.compX, this.compY).setVisible(true);
    this.activeWitch = 'elaina';
    this.activeSprite.setTexture('spr_elaina');
    this.compSprite.setTexture('spr_frieren');

    this.kills = 0;
    this.actElapsed = 0;
    this.bossSpawned = false;
    this.bossPoise = 100; this.bossBrokenT = 0; this.poiseCd = 0;
    this.portalOpen = false;
    this.auraPhase = 1;
    this.finaleActive = false;
    this.finaleProgress = 0;
    this.finaleEnded = false;
    this.comboT = 0;
    this.comboBeamT = 0;
    this.comboStage = 0;
    this.comboTickAcc = 0;
    this.kiritoT = 0; this.asunaT = 0;
    this.kiritoSprite.setVisible(false); this.asunaSprite.setVisible(false);
    for (const m of this.slashMarks) m.active = false;
    for (const z of this.crossZones) z.active = false;
    this.elemBursts.length = 0; this.elemLines.length = 0;
    this.heathBlockT = 0; this.heathCycleT = 4.2;
    this.invulnT = 1.2;
    this.fireT = 0.2;
    this.specialCd = 0;
    this.dashCd = 0;
    this.swapCd = 0;
    this.burstSwapCd = 0;
    this.fernCd = Math.min(this.fernCd, 4);
    this.sayaCd = Math.min(this.sayaCd, 6);
    this.spawnT = 0.8;
    this.chestSpawnT = 14;
    this.mimicJumpCd = 4.5;
    this.finaleFailCd = 0;
    this.storyLineIdx = 0;
    this.spawnChest();
    this.spawnChest();
    this.auraSummonT = 6;
    this.auraRingT = 3;
    this.auraScaleT = 5;
    this.hp = Math.min(this.maxHp, this.hp + 25); // small respite heal on new act

    this.phase = 'playing';
    this.audio.setMusic(this.runMode === 'sao' ? 'sao' : idx === 4 && this.runMode === 'story' ? 'boss' : 'field');
    this.cameras.main.setZoom(window.innerWidth < 760 ? 0.85 : 1);
    this.cameras.main.centerOn(this.px, this.py);

    const actLabel = this.runMode === 'sao' ? `刀剑特别篇 · 第 ${idx + 1} 关` : `第 ${this.runMode === 'endless' ? this.endlessWave : idx + 1} 幕`;
    this.showBanner(`${actLabel} · ${act.title}`, act.subtitle, act.accent);
    this.spawnBark('elaina', this.runMode === 'sao' ? '在别人的世界里更要小心飞行安全……出发吧！' : idx === 0 ? '旅行就是要先看向流星落下的方向。出发！' : '前方魔物的气息变浓了……打起精神来！');
    this.pushBarkUnlocked(act);

    // Initial starter pack of enemies so screen feels alive immediately
    for (let i = 0; i < 6; i++) this.spawnFromPool();

    bridge.notify({
      phase: 'playing', runMode: this.runMode, difficulty: this.difficulty, actIndex: idx,
      actTitle: act.title, actSubtitle: act.subtitle, bossActive: false, finaleActive: false,
      campEvent: null, levelOptions: [], storySlides: [], victoryStats: null, cutin: null,
      hp: Math.round(this.hp), maxHp: this.maxHp,
    });
    this.syncHud(true);
  }

  private pushBarkUnlocked(act: (typeof ACTS)[number]) {
    if (act.pool.some((p) => p.kind === 'mimic')) this.unlockCodex('mimic');
    if (act.pool.some((p) => p.kind === 'shield')) this.unlockCodex('shield');
    if (act.bossKind === 'aura') this.unlockCodex('aura');
    if (act.bossKind === 'koboldLord' || act.bossKind === 'heathcliff' || act.pool.some((pl) => pl.kind === 'kobold' || pl.kind === 'beetle')) this.unlockCodex('heathcliff');
  }

  private unlockCodex(id: string) {
    if (this.unlockedCodex.has(id)) return;
    this.unlockedCodex.add(id);
    bridge.notify({ unlockedCodex: Array.from(this.unlockedCodex) });
  }

  private bonusMaxHp = 0;
  private campPowerAdd = 0;
  private frierenDmgMult = 1;
  private accumDt = 0;
  private storyLineIdx = 0;
  private lastBossSub = '';
  // --- Combo ultimate & SAO assists ---
  private comboGauge = 65;
  private comboAnnounced = false;
  private comboT = 0;
  private comboTickAcc = 0;
  private comboStage = 0;
  private comboFired = false;
  private comboBeamT = 0;
  private comboLockAngle = 0;
  private comboOriginX = 0;
  private comboOriginY = 0;
  private kiritoCd = 0;
  private asunaCd = 0;
  private kiritoT = 0;
  private kiritoTickT = 0;
  private kiritoAngle = 0;
  private kiritoCx = 0;
  private kiritoCy = 0;
  private asunaT = 0;
  private asunaTickT = 0;
  private asunaHits = 0;
  private asunaCx = 0;
  private asunaCy = 0;
  private asunaFinisherDone = false;
  private kiritoSprite!: Phaser.GameObjects.Image;
  private asunaSprite!: Phaser.GameObjects.Image;
  private slashMarks: { active: boolean; x: number; y: number; angle: number; radius: number; arc: number; width: number; color: number; life: number; maxLife: number; len?: number }[] = [];
  private crossZones: { active: boolean; x: number; y: number; angle: number; t: number; maxT: number }[] = [];
  private hitCount = 0;
  private hitTimer = 0;
  private hitLabel = '';
  private heathBlockT = 0;
  private heathCycleT = 4.2;
  private lastHeathSub = '';
  private finaleFailCd = 0;
  private sayaFlyT = 0;
  private fireworkT = 0;
  private elapsedVisual = 0;

  update(_time: number, deltaMs: number) {
    const rawDt = Math.min(0.06, deltaMs / 1000);
    this.elapsedVisual += rawDt;

    // Ambient fireflies (always animate unless paused to save CPU? Title/camp keep moving)
    if (this.phase !== 'paused') {
      this.ambientT += rawDt;
      this.titleFireflies.forEach((f, i) => {
        const t = this.ambientT * 0.7 + i * 1.7;
        f.x = (f.x + Math.sin(t) * 0.35 + 0.18 + WORLD_W) % WORLD_W;
        f.y = (f.y + Math.cos(t * 1.3) * 0.3 + WORLD_H) % WORLD_H;
        f.setAlpha(0.35 + 0.4 * Math.sin(t * 2.1));
      });
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= rawDt;
      if (this.bannerTimer <= 0) bridge.notify({ banner: null }, true);
    }
    if (this.barkTimer > 0) {
      this.barkTimer -= rawDt;
      if (this.barkTimer <= 0) bridge.notify({ bark: null });
    }

    // Global keyboard shortcuts
    if (this.justPressed.has('Escape') || this.justPressed.has('KeyP')) {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
    }
    if (this.justPressed.has('Space')) {
      if (this.phase === 'title') {
        if (uiModalState.open) {
          // Ignore Space while a modal is open on title
        } else if (bridge.snapshot.launcherTab === 'bofuri') {
          bridge.actions.startBofuri(); this.justPressed.clear(); return;
        } else if (bridge.snapshot.launcherTab === 'yuan') {
          bridge.actions.startYuan(); this.justPressed.clear(); return;
        } else if (bridge.snapshot.launcherTab === 'wistoria') {
          bridge.actions.startWistoria(); this.justPressed.clear(); return;
        } else if (bridge.snapshot.launcherTab === 'atelier') {
          window.dispatchEvent(new Event('grimoire:open-atelier')); this.justPressed.clear(); return;
        } else if (bridge.snapshot.launcherTab === 'cards') {
          window.dispatchEvent(new Event('grimoire:open-cards')); this.justPressed.clear(); return;
        } else {
          bridge.actions.startStory();
        }
      } else if (this.phase === 'playing') {
        this.tryDash();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      } else if (this.phase === 'cutscene') {
        this.advanceStory();
      } else if (this.phase === 'levelup' && this.levelOptionList.length) {
        this.pickBlessing(0);
      } else if (this.phase === 'gameover') {
        this.retryCurrentActSafe();
      }
    }

    if (this.phase === 'title' || this.phase === 'camp' || this.phase === 'cutscene' || this.phase === 'shop' || this.phase === 'victory') {
      // Idle breathing on title / ambient scenes
      this.activeHalo.setVisible(true);
      this.activeHalo.setPosition(this.activeSprite.x, this.activeSprite.y + 4).setTint(this.activeWitch === 'elaina' ? 0xd69900 : 0x38bdf8).setAlpha(0.28).setScale(1.5);
      this.compHalo.setVisible(true);
      this.compHalo.setPosition(this.compSprite.x, this.compSprite.y + 4).setTint(this.activeWitch === 'elaina' ? 0x38bdf8 : 0xd69900).setAlpha(0.2).setScale(1.3);
      this.crosshair.clear();
      if (this.phase === 'title') {
        const bob = Math.sin(this.elapsedVisual * 2) * 5;
        this.activeSprite.setPosition(this.px - 48, this.py + bob);
        this.compSprite.setPosition(this.px + 48, this.py + 6 - bob);
        this.cameras.main.centerOn(this.px, this.py - 16);
      }
      this.updateParticles(rawDt);
      this.updateTexts(rawDt);
      this.justPressed.clear();
      return;
    }

    if (this.phase !== 'playing') {
      // Paused or in level-up / gameover modal: freeze simulation, still allow overlay rendering
      this.crosshair.clear();
      this.justPressed.clear();
      return;
    }

    // Action keys during gameplay
    const qPressed = this.justPressed.has('KeyQ') || this.justPressed.has('Tab');
    const ePressed = this.justPressed.has('KeyE');
    const comboReadyNow = this.comboGauge >= 99.5 && this.comboT <= 0 && !this.finaleActive;
    const chord = qPressed || ePressed ? ((this.justPressed.has('KeyQ') && this.heldCodes.has('KeyE')) || (ePressed && this.heldCodes.has('KeyQ'))) : false;
    if (chord && comboReadyNow) {
      this.justPressed.delete('KeyQ'); this.justPressed.delete('Tab'); this.justPressed.delete('KeyE');
      this.triggerCombo();
    } else {
      if (qPressed) this.switchWitch();
      if (ePressed && !this.finaleActive) this.triggerUlt();
    }
    if (this.justPressed.has('KeyC')) this.triggerCombo();
    if (this.justPressed.has('KeyV')) this.cycleElement();
    if (this.justPressed.has('Digit3')) this.castKirito();
    if (this.justPressed.has('Digit4')) this.castAsuna();
    if (this.justPressed.has('ShiftLeft') || this.justPressed.has('ShiftRight')) this.tryDash();
    if (this.justPressed.has('KeyF')) this.castSpecial();
    if (this.justPressed.has('Digit1')) this.castFern();
    if (this.justPressed.has('Digit2')) this.castSaya();

    if (this.finaleActive) {
      this.finaleHolding = this.finaleHolding || this.heldCodes.has('KeyE');
    }

    if (this.victoryTimer > 0) {
      this.victoryTimer -= rawDt;
      if (this.victoryTimer <= 0) {
        this.storyQueue = ENDING;
        this.storyIdx = 0;
        this.storyCtx = 'ending';
        this.phase = 'cutscene';
        this.audio.setMusic('field');
        bridge.notify({ phase: 'cutscene', storySlides: ENDING, storyIndex: 0, storyContext: 'ending' });
      }
      this.updateParticles(rawDt);
      this.updateTexts(rawDt);
      this.justPressed.clear();
      return;
    }

    if (this.comboT > 0) this.updateComboCinematic(rawDt);
    if (this.phase !== 'playing') { this.justPressed.clear(); return; }
    if (this.comboT <= 0 && this.xp >= this.xpNext) {
      this.triggerLevelUp();
      this.justPressed.clear();
      return;
    }
    // Hit-stop freeze for juicy impacts
    if (this.hitStopT > 0) {
      this.hitStopT -= rawDt;
      this.updateParticles(rawDt * 0.25);
      this.justPressed.clear();
      return;
    }

    this.accumDt = Math.min(this.accumDt + rawDt, 0.06);
    let steps = 0;
    while (this.accumDt >= BUDGET.fixedStep && steps < 4) {
      this.stepSim(BUDGET.fixedStep);
      this.accumDt -= BUDGET.fixedStep;
      steps++;
      if (this.phase !== 'playing') break;
    }

    this.drawWorldOverlays();
    this.updateParticles(rawDt);
    this.updateTexts(rawDt);

    this.hudSyncT += rawDt;
    if (this.hudSyncT >= 0.09) {
      this.hudSyncT = 0;
      this.syncHud();
    }
    this.justPressed.clear();
  }

  private stepSim(dt: number) {
    this.runTime += dt;
    this.actElapsed += dt;

    // Cooldowns
    this.specialCd = Math.max(0, this.specialCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.swapCd = Math.max(0, this.swapCd - dt);
    this.burstSwapCd = Math.max(0, this.burstSwapCd - dt);
    this.fernCd = Math.max(0, this.fernCd - dt);
    this.sayaCd = Math.max(0, this.sayaCd - dt);
    this.kiritoCd = Math.max(0, this.kiritoCd - dt);
    this.asunaCd = Math.max(0, this.asunaCd - dt);
    if (this.hitTimer > 0) { this.hitTimer -= dt; if (this.hitTimer <= 0) { this.hitCount = 0; this.hitLabel = ''; } }
    if (this.comboBeamT > 0) this.comboBeamT = Math.max(0, this.comboBeamT - dt);
    this.updateSaoAssists(dt);
    this.updateCrossZones(dt);
    if (this.bossBrokenT > 0) this.bossBrokenT = Math.max(0, this.bossBrokenT - dt);
    if (this.poiseCd > 0) this.poiseCd = Math.max(0, this.poiseCd - dt);
    for (let i = this.elemBursts.length - 1; i >= 0; i--) {
      this.elemBursts[i].life -= dt;
      if (this.elemBursts[i].life <= 0) this.elemBursts.splice(i, 1);
    }
    for (let i = this.elemLines.length - 1; i >= 0; i--) {
      this.elemLines[i].life -= dt;
      if (this.elemLines[i].life <= 0) this.elemLines.splice(i, 1);
    }
    this.invulnT = Math.max(0, this.invulnT - dt);
    if (this.whirlT > 0) this.whirlT = Math.max(0, this.whirlT - dt);
    if (this.barrierT > 0) {
      this.barrierT = Math.max(0, this.barrierT - dt);
      if (this.barrierT === 0 && this.barrierReleaseReady) {
        this.barrierReleaseReady = false;
        this.fireRadial(this.px, this.py, 'zolt', 10, 24 * this.effPower() * this.frierenDmgMult, 4);
        this.audio.sfx('zolt');
      }
    }
    if (this.npcShowT > 0) {
      this.npcShowT -= dt;
      if (this.npcShowT <= 0) this.npcSprite.setVisible(false);
    }

    // Ultimate effects
    const inUlt = this.ultT > 0;
    if (inUlt) {
      this.ultT = Math.max(0, this.ultT - dt);
      this.ultMeteorT -= dt;
      if (this.ultMeteorT <= 0) {
        this.ultMeteorT = 0.3;
        const target = this.randomActiveEnemy();
        let mx = this.px + (this.rng() - 0.5) * 460;
        let my = this.py + (this.rng() - 0.5) * 380;
        if (target) { mx = target.x + (this.rng() - 0.5) * 90; my = target.y + (this.rng() - 0.5) * 90; }
        mx = Phaser.Math.Clamp(mx, 80, WORLD_W - 80);
        my = Phaser.Math.Clamp(my, 80, WORLD_H - 80);
        this.spawnZone(mx, my, 108, 0.42, 'meteor');
      }
    }

    // Fern assist volley
    if (this.fernWavesLeft > 0) {
      this.fernWaveT -= dt;
      if (this.fernWaveT <= 0) {
        this.fernWaveT = 0.13;
        this.fernWavesLeft--;
        const baseA = this.computeAimAngle();
        for (let i = -4; i <= 4; i++) {
          this.spawnPBullet(this.px, this.py - 16, baseA + i * 0.13, 760, 22 * this.effPower(), 'fern', 2, 0);
        }
      }
    }

    // Player movement
    let mx = 0, my = 0;
    if (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft')) mx -= 1;
    if (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight')) mx += 1;
    if (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp')) my -= 1;
    if (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown')) my += 1;
    mx += bridge.touch.moveX;
    my += bridge.touch.moveY;
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }

    const inComboLock = this.comboT > 0 && this.comboT < 2.75;
    if (inComboLock) {
      // Character holds stance during ultimate cut-in
      this.dashT = 0;
    } else if (this.dashT > 0) {
      this.dashT -= dt;
      this.px += this.dashDirX * 780 * dt;
      this.py += this.dashDirY * 780 * dt;
      if (Math.floor(this.elapsedVisual * 40) % 2 === 0) {
        this.spawnParticle(this.px, this.py, 0, 0, 0.32, 1.1, this.activeWitch === 'elaina' ? 0xf0b929 : 0x5eead4, 0.8);
      }
      // Dash damages enemies lightly on pass-through
      for (const e of this.enemies) {
        if (!e.active) continue;
        if (Math.hypot(e.x - this.px, e.y - this.py) < e.r + 32) {
          e.x += this.dashDirX * 3;
          e.y += this.dashDirY * 3;
        }
      }
    } else {
      const spd = WITCH_STATS[this.activeWitch].speed * this.mods.moveSpeed;
      this.px += mx * spd * dt;
      this.py += my * spd * dt;
    }
    this.px = Phaser.Math.Clamp(this.px, 46, WORLD_W - 46);
    this.py = Phaser.Math.Clamp(this.py, 52, WORLD_H - 46);

    // Companion spring follow
    const side = Math.cos(this.faceAngle) >= 0 ? -1 : 1;
    const cTargetX = this.px + side * 88;
    const cTargetY = this.py + 36 + Math.sin(this.elapsedVisual * 2.5) * 10;
    this.compX += (cTargetX - this.compX) * Math.min(1, dt * 5.5);
    this.compY += (cTargetY - this.compY) * Math.min(1, dt * 5.5);

    // Aiming & firing
    const aim = this.computeAimAngle();
    this.faceAngle = aim;
    const stats = WITCH_STATS[this.activeWitch];
    this.fireT -= dt;
    if (this.fireT <= 0 && !this.finaleHolding && !(this.comboT > 0 && this.comboT < 2.65)) {
      this.fireT = stats.fireInterval / (inUlt ? 2.3 : 1);
      this.fireActiveWeapon(aim);
    }
    this.compFireT -= dt;
    if (this.compFireT <= 0 && !(this.comboT > 0 && this.comboT < 2.65)) {
      this.compFireT = inUlt ? 0.32 : 0.78;
      this.fireCompanion();
    }

    // Orbitals
    const orbCount = this.mods.orbitals;
    for (let i = 0; i < this.orbitSprites.length; i++) {
      const sp = this.orbitSprites[i];
      if (i < orbCount) {
        const a = this.elapsedVisual * 3.4 + (i * Math.PI * 2) / orbCount;
        const ox = this.px + Math.cos(a) * 118;
        const oy = this.py + Math.sin(a) * 92;
        sp.setVisible(true).setPosition(ox, oy).setRotation(a);
        for (const e of this.enemies) {
          if (!e.active || this.elapsedVisual - e.lastOrbHit < 0.35) continue;
          if (Math.hypot(e.x - ox, e.y - oy) < e.r + 22) {
            e.lastOrbHit = this.elapsedVisual;
            this.damageEnemy(e, 18 * this.effPower(), false, ox, oy);
          }
        }
        for (const b of this.ePool) {
          if (b.active && Math.hypot(b.x - ox, b.y - oy) < 22) {
            b.active = false; b.sprite.setVisible(false);
            this.spawnParticle(ox, oy, 0, 0, 0.25, 0.5, 0xf0b929);
          }
        }
      } else sp.setVisible(false);
    }

    // Whirlwind tick & projectile reflection
    if (this.whirlT > 0) {
      this.whirlTickT -= dt;
      if (this.whirlTickT <= 0) {
        this.whirlTickT = 0.22;
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - this.px, e.y - this.py) < 158 + e.r) {
            this.damageEnemy(e, 17 * this.effPower(), false, this.px, this.py, true);
          }
        }
        for (const b of this.ePool) {
          if (!b.active) continue;
          if (Math.hypot(b.x - this.px, b.y - this.py) < 178) {
            b.active = false; b.sprite.setVisible(false);
            const t = this.nearestEnemyTo(this.px, this.py, 800);
            const ang = t ? Math.atan2(t.y - b.y, t.x - b.x) : Math.atan2(-b.vy, -b.vx);
            this.spawnPBullet(b.x, b.y, ang, 700, 26 * this.mods.reflectDamage * this.effPower(), 'reflected', 1, 1);
            this.resonance = Math.min(100, this.resonance + 1.2 * this.mods.resonanceGain);
          }
        }
      }
    }

    // Zones (Aura golden rings & Ult meteors)
    for (const z of this.zones) {
      if (!z.active) continue;
      z.t += dt;
      if (z.t >= z.maxT) {
        z.active = false;
        if (z.kind === 'meteor') {
          this.burstParticles(z.x, z.y, 26, 0xf0b929, 340, 0.75);
          this.burstParticles(z.x, z.y, 14, 0x5eead4, 220, 0.6);
          this.cameras.main.shake(140, 0.005);
          this.audio.sfx('kill');
          for (const e of this.enemies) {
            if (e.active && Math.hypot(e.x - z.x, e.y - z.y) < z.r + e.r * 0.5) {
              this.damageEnemy(e, 105 * this.effPower(), true, z.x, z.y);
            }
          }
        } else {
          // Golden judgment circle
          this.burstParticles(z.x, z.y, 18, 0xe879f9, 240, 0.55);
          this.audio.sfx('hit');
          if (Math.hypot(this.px - z.x, this.py - z.y) < z.r + 12) {
            this.damagePlayer(20, '阿乌拉的黄金天秤');
          }
        }
      }
    }

    // Director: spawns, chests, portal, boss trigger
    const act = this.currentAct();
    const endlessScale = this.runMode === 'endless' ? 1 + (this.endlessWave - 1) * 0.1 : 1;
    if (!this.bossSpawned && !this.finaleActive && this.victoryTimer <= 0) {
      this.spawnT -= dt;
      if (this.spawnT <= 0) {
        const progress = Math.min(1, this.actElapsed / 50);
        this.spawnT = Phaser.Math.Linear(act.spawnInterval[0], act.spawnInterval[1], progress) * (this.runMode === 'endless' ? 0.85 : 1);
        const pack = this.actIndex >= 2 ? (this.rng() < 0.35 ? 2 : 1) : (this.rng() < 0.18 ? 2 : 1);
        for (let i = 0; i < pack; i++) this.spawnFromPool();
      }
      this.chestSpawnT -= dt;
      if (this.chestSpawnT <= 0) {
        this.chestSpawnT = 17;
        this.spawnChest();
      }
    }

    if (act.portalAfterKills && !this.portalOpen && this.kills >= this.killTargetForAct()) {
      this.openPortal();
    }
    if (!act.portalAfterKills && !this.bossSpawned && this.kills >= this.killTargetForAct()) {
      this.spawnBossForAct();
    }

    if (this.portalOpen) {
      this.portalSprite.setPosition(this.px, this.py - 125).setRotation(this.elapsedVisual * 0.9);
      const pulse = 0.45 + Math.sin(this.elapsedVisual * 4) * 0.06;
      this.portalSprite.setScale(pulse);
      if (Math.hypot(this.px - this.portalSprite.x, (this.py - 16) - this.portalSprite.y) < 46) {
        this.completeAct();
        return;
      }
    }

    // Enemies update
    const enemyDt = dt * (inUlt ? 0.32 : 1);
    for (const e of this.enemies) {
      if (!e.active) continue;
      e.spawnAge += dt;
      if (e.auraT !== undefined && e.auraT > 0) { e.auraT -= dt; if (e.auraT <= 0) e.elemAura = null; }
      if (e.quickenT !== undefined && e.quickenT > 0) e.quickenT -= dt;
      if (e.shredT !== undefined && e.shredT > 0) e.shredT -= dt;
      if (e.burnT !== undefined && e.burnT > 0) {
        e.burnT -= dt;
        e.burnTick = (e.burnTick || 0) + dt;
        if (e.burnTick >= 0.45) {
          e.burnTick -= 0.45;
          this.elemDirectDamage(e, (6 + this.elemMastery * 0.035) * this.elemReactMult, 0xf97316);
          this.spawnParticle(e.x, e.y - 10, (this.rng() - 0.5) * 30, -45, 0.35, 0.55, 0xfb923c);
          if (!e.active || this.phase !== 'playing') continue;
        }
      }
      if (e.freezeT !== undefined && e.freezeT > 0) {
        e.freezeT -= dt;
        e.sprite.setTint(0x7dd3fc);
        e.sprite.setPosition(e.x, e.y).setDepth(Math.round(e.y));
        if (e.freezeT <= 0) e.sprite.clearTint();
        continue;
      }
      if (e.flashT > 0) {
        e.flashT -= dt;
        if (e.flashT <= 0) e.sprite.clearTint();
      }
      if (e.slowT > 0) e.slowT -= dt;
      const slowMult = e.slowT > 0 ? Math.max(0.5, 1 - this.mods.frost) : 1;

      if (e.isBoss && this.bossBrokenT > 0) {
        // Weakness broken: boss staggered and vulnerable
      } else if (e.isBoss) {
        this.updateBoss(e, dt, enemyDt);
      } else {
        this.updateMobAI(e, enemyDt * slowMult, dt);
      }

      // Contact damage with player (ignore during dash i-frames)
      if (this.dashT <= 0 && this.phase === 'playing') {
        const d = Math.hypot(e.x - this.px, e.y - this.py);
        if (d < e.r + 21) {
          this.damagePlayer(e.kind === 'mimic' && this.mods.mimicSafe ? e.dmg * 0.5 : e.dmg, e.kind);
          // small separation push on enemy so it doesn't sit inside player
          const ang = Math.atan2(e.y - this.py, e.x - this.px);
          e.x += Math.cos(ang) * 18;
          e.y += Math.sin(ang) * 18;
        }
      }

      // Sprite sync
      e.sprite.setPosition(e.x, e.y + Math.sin(this.elapsedVisual * 4 + e.uid) * 3).setDepth(Math.round(e.y));
      if (!e.isBoss || e.kind !== 'aura') {
        e.sprite.setFlipX(this.px < e.x);
      }
    }

    // Light enemy separation to avoid stacking blobs
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.active || a.isBoss) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.active || b.isBoss) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const minD = (a.r + b.r) * 0.78;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.3;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }

    // Aura Finale gauge mechanics
    if (this.finaleActive) {
      this.updateFinale(dt);
    }

    this.updatePlayerBullets(dt);
    this.updateEnemyBullets(dt * (inUlt ? 0.34 : 1));
    this.updatePickups(dt);
    this.updateChests(dt);
    // Smooth camera follow with gentle aim lookahead (clamped to arena bounds)
    const cam = this.cameras.main;
    const curCX = cam.worldView.x + cam.worldView.width / 2;
    const curCY = cam.worldView.y + cam.worldView.height / 2;
    const tCamX = this.px + Math.cos(this.faceAngle) * 34;
    const tCamY = this.py + Math.sin(this.faceAngle) * 28;
    cam.centerOn(curCX + (tCamX - curCX) * Math.min(1, dt * 8.5), curCY + (tCamY - curCY) * Math.min(1, dt * 8.5));

    this.updateVisuals(aim, mx, my);
  }

  // ---------------- Combat helpers ----------------

  private effPower(): number {
    return this.mods.power;
  }

  private killTargetForAct(): number {
    if (this.runMode === 'endless') return 32 + this.endlessWave * 6;
    return this.currentAct().killTarget;
  }

  private recomputeMods() {
    const r = this.relicLevels;
    const b = this.blessingLevels;
    const lv = (id: string) => r[id] || 0;
    const bl = (id: string) => b[id] || 0;
    this.mods = {
      ...BASE_MODS,
      elainaBolts: BASE_MODS.elainaBolts + lv('star_cluster') + (lv('eidolon_seat') >= 2 ? 1 : 0),
      zoltPierce: BASE_MODS.zoltPierce + lv('zoltraak_plus') + (bl('power') >= 4 ? 1 : 0) + (lv('eidolon_seat') >= 3 ? 1 : 0),
      power: 1 + lv('flamme_book') * 0.16 + bl('power') * 0.14 + lv('star_cluster') * 0.12 + lv('zoltraak_plus') * 0.15 + lv('flash_blade') * 0.08 + this.campPowerAdd + lv('eidolon_seat') * 0.06 + (lv('eidolon_seat') >= 6 ? 0.22 : 0),
      moveSpeed: (1 + lv('feather') * 0.08 + bl('speed') * 0.08) * (this.bonusSpeedBonus || 1),
      dashCooldown: Math.max(0.45, (1 - lv('feather') * 0.12) * (1 - bl('speed') * 0.08) * (this.campDashMult || 1)),
      magnetRange: 115 * (1 + lv('magnet') * 0.45 + bl('gold_greed') * 0.3),
      goldGain: (1 + lv('magnet') * 0.12 + bl('gold_greed') * 0.22) * (this.difficulty === 'traveler' ? 1.2 : 1),
      xpGain: 1 + bl('prism_xp') * 0.22,
      resonanceGain: (1 + lv('prism') * 0.25 + bl('prism_xp') * 0.22) * (this.campResBonus || 1) * (lv('eidolon_seat') >= 5 ? 1.35 : 1),
      assistCooldown: Math.max(0.4, (1 - lv('prism') * 0.14) * Math.pow(0.82, bl('assist_haste'))),
      whirlwindDuration: 2.8 + lv('mirror') * 1.0 + bl('mirror_aura') * 0.8,
      reflectDamage: 1 + lv('mirror') * 0.6,
      bounce: bl('bounce'),
      frost: bl('frost') * 0.18,
      critChance: 0.05 + bl('crit') * 0.12 + lv('flash_blade') * 0.06 + (lv('eidolon_seat') >= 4 ? 0.12 : 0),
      mimicSafe: lv('muzzle') > 0 || (this.mimicBiteReduced || false),
      lifestealChance: bl('lifesteal') * 0.05,
      orbitals: bl('orbitals'),
      comboGain: 1 + lv('dual_heart') * 0.3 + (lv('eidolon_seat') >= 5 ? 0.35 : 0),
    };
    this.maxHp = 100 + lv('pot') * 20 + bl('vitality') * 18 + this.bonusMaxHp;
    this.hp = Math.min(this.hp, this.maxHp);
    this.elemMastery = lv('elem_cup') * 110 + bl('elem_em') * 80;
    this.elemReactMult = 1 + bl('reaction_amp') * 0.25;
    this.elemAmpBonus = bl('amp_focus') * 0.25;
    this.lunarActive = lv('moon_wheel') > 0;
  }

  private campDashMult = 1;
  private campResBonus = 1;
  private bonusSpeedBonus = 1;
  private saoAssistMult = 1;
  private mimicBiteReduced = false;

  private computeAimAngle(): number {
    const ptr = this.input.activePointer;
    const worldPt = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    if (this.pointerDown && ptr.x > 0) {
      return Math.atan2(worldPt.y - this.py, worldPt.x - this.px);
    }
    if (!this.autoAim) {
      return Math.atan2(worldPt.y - this.py, worldPt.x - this.px);
    }
    // Auto-aim: prefer nearest enemy, include boss weighting slightly so boss fights focus nicely
    let best: Enemy | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d > 760) continue;
      const score = e.isBoss ? d * 0.78 : d;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) {
      // slight lead prediction
      const dist = Math.hypot(best.x - this.px, best.y - this.py);
      const tLead = Math.min(0.35, dist / 900);
      return Math.atan2(best.y + best.vy * tLead - this.py, best.x + best.vx * tLead - this.px);
    }
    return this.faceAngle;
  }

  private fireActiveWeapon(angle: number) {
    const power = this.effPower();
    const zoltScale = 1 + this.relicLevels['zoltraak_plus'] * 0.1;
    if (this.activeWitch === 'elaina') {
      const n = this.mods.elainaBolts + (this.relicLevels['star_cluster'] ? 0 : 0);
      const spread = n > 1 ? Math.min(0.95, (n - 1) * 0.11) : 0;
      for (let i = 0; i < n; i++) {
        const a = angle - spread / 2 + (n > 1 ? (spread * i) / (n - 1) : 0);
        this.spawnPBullet(this.px + Math.cos(a) * 26, this.py - 10 + Math.sin(a) * 26, a, 680, 14 * power, 'star', 1, this.mods.bounce);
      }
      this.audio.sfx('star');
    } else {
      const count = this.level >= 6 ? 3 : 2;
      const spread = 0.11;
      for (let i = 0; i < count; i++) {
        const a = angle + (i - (count - 1) / 2) * spread;
        this.spawnPBullet(this.px + Math.cos(a) * 32, this.py - 12 + Math.sin(a) * 32, a, 980, 28 * power * this.frierenDmgMult, 'zolt', this.mods.zoltPierce, 0);
      }
      this.spawnParticle(this.px + Math.cos(angle) * 38, this.py - 12 + Math.sin(angle) * 38, 0, 0, 0.14, 0.65 * zoltScale, 0x5eead4);
      this.audio.sfx('zolt');
    }
  }

  private fireCompanion() {
    const target = this.nearestEnemyTo(this.compX, this.compY, 680);
    if (!target) return;
    const a = Math.atan2(target.y - this.compY, target.x - this.compX);
    const power = this.effPower();
    if (this.activeWitch === 'elaina') {
      // Companion is Frieren
      this.spawnPBullet(this.compX, this.compY - 10, a, 900, 19 * power * this.frierenDmgMult, 'zolt', 2, 0, 'cryo');
    } else {
      // Companion is Elaina
      for (let i = -1; i <= 1; i++) {
        this.spawnPBullet(this.compX, this.compY - 8, a + i * 0.16, 620, 10 * power, 'star', 1, this.mods.bounce > 0 ? this.mods.bounce - 1 : 0, 'anemo');
      }
    }
  }

  private fireRadial(x: number, y: number, kind: 'star' | 'zolt', count: number, dmg: number, pierce: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.elapsedVisual;
      this.spawnPBullet(x, y - 10, a, kind === 'zolt' ? 880 : 640, dmg, kind, pierce, 0);
    }
  }

  private spawnPBullet(x: number, y: number, angle: number, speed: number, dmg: number, kind: PBullet['kind'], pierce: number, bounce: number, elem?: ElementId) {
    for (let i = 0; i < this.pPool.length; i++) {
      const b = this.pPool[i];
      if (b.active) continue;
      b.active = true; b.x = x; b.y = y;
      b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
      b.dmg = dmg; b.life = 1.6; b.kind = kind;
      b.pierce = pierce; b.bounce = bounce; b.hitUids.length = 0;
      b.r = kind === 'zolt' ? 13 : kind === 'fern' ? 11 : 12;
      b.elem = elem || (kind === 'fern' ? 'hydro' : this.elemInfusion);
      const tex = kind === 'star' || kind === 'reflected' ? 'pr_star' : kind === 'zolt' ? 'pr_zolt' : 'pr_orb';
      b.sprite.setTexture(tex).setVisible(true).setRotation(angle).setPosition(x, y).setScale(kind === 'zolt' ? 1.05 + this.relicLevels['zoltraak_plus'] * 0.12 : 0.95);
      b.sprite.setTint(kind === 'fern' ? 0x93c5fd : kind === 'reflected' ? 0x6ee7b7 : 0xffffff);
      return;
    }
  }

  private spawnEBullet(x: number, y: number, angle: number, speed: number, dmg: number, kind: 'orb' | 'crescent' = 'orb') {
    for (let i = 0; i < this.ePool.length; i++) {
      const b = this.ePool[i];
      if (b.active) continue;
      b.active = true; b.x = x; b.y = y;
      b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
      b.dmg = dmg; b.life = 7; b.kind = kind; b.r = kind === 'crescent' ? 15 : 12;
      (b as EBullet & { grazed?: boolean }).grazed = false;
      b.sprite.setTexture(kind === 'crescent' ? 'pr_crescent' : 'pr_orb').setVisible(true).setRotation(kind === 'crescent' ? this.elapsedVisual * 4 : angle).setPosition(x, y).setScale(1);
      return;
    }
  }

  private damageEnemy(e: Enemy, rawDmg: number, canCrit: boolean, srcX: number, srcY: number, ignoreShield = false) {
    if (!e.active || e.hp <= 0) return;
    let dmg = rawDmg;
    if (e.shredT && e.shredT > 0) dmg *= 1.25;
    if (e.isBoss && this.bossBrokenT > 0) dmg *= 1.3;
    if (canCrit && this.rng() < this.mods.critChance) {
      dmg *= 1.85;
      this.spawnText(e.x, e.y - 30, `暴击 ${Math.round(dmg)}`, '#fde047');
    }
    if (e.kind === 'heathcliff' && this.heathBlockT > 0 && !ignoreShield) {
      dmg *= 0.2;
      if (this.rng() < 0.25) this.spawnText(e.x, e.y - 52, '圣剑格挡', '#fcd34d', 17);
    }
    e.hp -= dmg;
    this.gainCombo(0.32);
    e.flashT = 0.09;
    e.sprite.setTint(0xffffff);
    if (this.mods.frost > 0) e.slowT = 1.6;
    this.spawnParticle(srcX || e.x, e.y, (this.rng() - 0.5) * 80, (this.rng() - 0.5) * 80, 0.22, 0.45, 0xfef08a);
    if (!e.isBoss || dmg >= 40) this.spawnText(e.x + (this.rng() - 0.5) * 16, e.y - e.r - 8, `${Math.round(dmg)}`, dmg > rawDmg * 1.3 ? '#fde047' : '#ffffff', dmg >= 70 ? 26 : 19);
    if (this.phase !== 'playing') return;

    if (e.hp <= 0) this.killEnemy(e);
    else this.audio.sfx('hit');
  }

  private killEnemy(e: Enemy) {
    if (!e.active) return;
    e.active = false;
    e.sprite.setVisible(false);
    this.kills++;
    this.totalKills++;
    this.resonance = Math.min(100, this.resonance + (e.isBoss ? 30 : 1.6) * this.mods.resonanceGain);
    this.audio.sfx(e.isBoss ? 'ult' : 'kill');
    this.burstParticles(e.x, e.y, e.isBoss ? 90 : 12, e.kind === 'slime' ? 0x34d399 : e.kind === 'mimic' || e.kind === 'mimicKing' ? 0xf5c542 : 0xc084fc, e.isBoss ? 420 : 210, e.isBoss ? 1.2 : 0.6);

    if (this.mods.lifestealChance > 0 && this.rng() < this.mods.lifestealChance) {
      this.hp = Math.min(this.maxHp, this.hp + 4);
    }

    // Drop coins & gems (cap active pickups by recycling oldest)
    const isMimicDrop = e.kind === 'mimic';
    const coinN = e.isBoss ? 26 : isMimicDrop ? 8 : 1;
    const valPer = isMimicDrop && this.relicLevels['muzzle'] ? 3 : 2;
    for (let i = 0; i < coinN; i++) this.spawnPickup('coin', e.x, e.y, e.isBoss ? 4 : isMimicDrop ? valPer : e.gold);
    const gemN = e.isBoss ? 18 : 2;
    for (let i = 0; i < gemN; i++) this.spawnPickup('gem', e.x, e.y, Math.max(2, Math.round(e.xp / gemN)));
    if (!e.isBoss && this.rng() < 0.022) this.spawnPickup('potion', e.x, e.y, 14);

    if (e.isBoss) {
      this.burstParticles(e.x, e.y, 60, 0x5eead4, 360, 1.3);
      this.cameras.main.shake(500, 0.014);
      this.hitStopT = 0.12;
      // Clear all enemy bullets in celebration
      for (const b of this.ePool) {
        if (b.active) { b.active = false; b.sprite.setVisible(false); this.spawnParticle(b.x, b.y, 0, 0, 0.4, 0.5, 0xf0b929); }
      }
      this.bossRef = null;
      bridge.notify({ bossActive: false });
      if (this.victoryTimer <= 0 && this.phase === 'playing') {
        this.completeAct();
      }
    }
  }

  private damagePlayer(rawDmg: number, source: string) {
    if (this.invulnT > 0 || this.dashT > 0 || this.phase !== 'playing') return;
    if (this.barrierT > 0) {
      this.barrierT = Math.max(0, this.barrierT - 0.35);
      this.specialCd = Math.max(0, this.specialCd - 0.3);
      this.burstParticles(this.px, this.py, 10, 0x5eead4, 200, 0.55);
      this.audio.sfx('shield');
      this.invulnT = 0.2;
      return;
    }
    const mult = this.difficulty === 'traveler' ? 0.68 : this.difficulty === 'demon' ? 1.3 : 1;
    const dmg = Math.round(rawDmg * mult);
    this.hp -= dmg;
    this.invulnT = 0.85;
    this.vignetteRect.setAlpha(0.28);
    this.tweens.add({ targets: this.vignetteRect, alpha: 0, duration: 480 });
    this.cameras.main.shake(240, 0.012);
    this.audio.sfx('hurt');
    this.spawnText(this.px, this.py - 42, `-${dmg}`, '#fb7185', 28);
    this.syncHud(true);

    if (this.hp <= 0) {
      this.hp = 0;
      this.phase = 'gameover';
      this.audio.setMusic('none');
      this.audio.sfx('lose');
      this.finishHighScore();
      this.spawnBark('frieren', '……到此为止了吗。不，只是把这次当成预习而已。');
      bridge.notify({
        phase: 'gameover', hp: 0, banner: null, bark: null,
        victoryStats: this.buildStats(),
      });
    }
  }

  private finishHighScore() {
    if (this.runMode === 'endless' && this.totalKills > this.highScore) {
      this.highScore = this.totalKills;
      storage.set('ashen_highscore', this.highScore);
    }
  }

  private buildStats(won = false) {
    const score = this.totalKills * 12 + this.level * 110 + Math.round(this.totalGoldEarned * 0.5) + (this.runMode === 'story' ? this.actIndex * 500 + (won ? 5000 : 0) : this.endlessWave * 600);
    const rank = score >= 14500 ? 'S · 传说双子魔女' : score >= 9500 ? 'A · 大魔法使' : score >= 5500 ? 'B · 独当一面的旅人' : 'C · 见习旅人';
    return { timeSec: Math.round(this.runTime), kills: this.totalKills, level: this.level, goldEarned: this.totalGoldEarned, rank, actReached: this.runMode === 'endless' ? this.endlessWave : this.actIndex + 1 };
  }

  // ---------------- Spawning & Enemy AI ----------------

  private allocEnemy(): Enemy | null {
    for (const e of this.enemies) if (!e.active) return e;
    return null;
  }

  private makeEnemy(kind: EnemyKind, x: number, y: number, summoned = false): Enemy | null {
    const e = this.allocEnemy();
    if (!e) return null;
    const cfg = SPAWN_POOLS[kind];
    const isBoss = kind === 'mimicKing' || kind === 'general' || kind === 'aura' || kind === 'koboldLord' || kind === 'heathcliff';
    const diffHp = this.difficulty === 'traveler' ? 0.85 : this.difficulty === 'demon' ? 1.22 : 1;
    const progScale = isBoss ? 1 : 1 + Math.min(2.2, (this.actIndex + (this.runMode === 'endless' ? this.endlessWave * 0.4 : 0)) * 0.13);
    e.uid = Math.floor(this.elapsedVisual * 100000) + Math.floor(this.rng() * 99999) + 1;
    e.active = true; e.kind = kind;
    e.x = Phaser.Math.Clamp(x, 60, WORLD_W - 60);
    e.y = Phaser.Math.Clamp(y, 60, WORLD_H - 60);
    e.vx = 0; e.vy = 0;
    e.maxHp = cfg.hp * progScale * diffHp;
    e.hp = e.maxHp;
    e.r = cfg.r; e.speed = cfg.speed * (this.difficulty === 'demon' ? 1.1 : 1); e.dmg = cfg.dmg;
    e.gold = cfg.gold; e.xp = cfg.xp;
    e.flashT = 0; e.slowT = 0; e.shootT = 1.2 + this.rng() * 1.5; e.aiT = this.rng() * 2;
    e.elemAura = null; e.auraT = 0; e.freezeT = 0; e.burnT = 0; e.burnTick = 0; e.quickenT = 0; e.shredT = 0;
    e.state = 0; e.stateT = 0; e.tx = x; e.ty = y;
    e.isBoss = kind === 'mimicKing' || kind === 'general' || kind === 'aura' || kind === 'koboldLord' || kind === 'heathcliff';
    e.spawnAge = 0; e.lastOrbHit = 0; e.summoned = summoned;
    e.sprite.setTexture(cfg.tex).setScale(cfg.scale).setAlpha(1).setTint(0xffffff).setVisible(true).setPosition(e.x, e.y).clearTint().setFlipX(false);
    if (e.isBoss) { e.maxHp = cfg.hp * diffHp; e.hp = e.maxHp; }
    return e;
  }

  private spawnFromPool() {
    let aliveMobs = 0;
    for (const e of this.enemies) if (e.active && !e.isBoss) aliveMobs++;
    if (aliveMobs >= BUDGET.maxEnemies - 10) return;

    const act = this.currentAct();
    let totalW = 0;
    for (const p of act.pool) totalW += p.weight;
    let roll = this.rng() * totalW;
    let kind = act.pool[0].kind;
    for (const p of act.pool) { roll -= p.weight; if (roll <= 0) { kind = p.kind; break; } }

    // Spawn on ring outside comfortable view of player (400-680px), inside world
    for (let tries = 0; tries < 8; tries++) {
      const a = this.rng() * Math.PI * 2;
      const dist = 430 + this.rng() * 220;
      const x = this.px + Math.cos(a) * dist;
      const y = this.py + Math.sin(a) * dist;
      if (x < 70 || x > WORLD_W - 70 || y < 70 || y > WORLD_H - 70) continue;
      if (Math.hypot(x - this.px, y - this.py) < 360) continue;
      const e = this.makeEnemy(kind as EnemyKind, x, y);
      if (e && kind === 'mimic') {
        e.state = 0; // disguised closed chest initially
      }
      return;
    }
  }

  private updateMobAI(e: Enemy, edt: number, dt: number) {
    const dx = this.px - e.x, dy = this.py - e.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / d, uy = dy / d;

    switch (e.kind) {
      case 'slime': {
        e.aiT += edt;
        const hop = (e.aiT % 1.1) < 0.55 ? 1.65 : 0.15;
        e.vx = ux * e.speed * hop; e.vy = uy * e.speed * hop;
        e.x += e.vx * edt; e.y += e.vy * edt;
        break;
      }
      case 'imp': {
        const dir = d > 340 ? 1 : d < 210 ? -0.8 : 0;
        const strafe = Math.sin(this.elapsedVisual + e.uid) * 0.5;
        e.vx = (ux * dir - uy * strafe) * e.speed;
        e.vy = (uy * dir + ux * strafe) * e.speed;
        e.x += e.vx * edt; e.y += e.vy * edt;
        e.shootT -= edt;
        if (e.shootT <= 0 && d < 760) {
          e.shootT = 2.5 + this.rng() * 0.7;
          this.spawnEBullet(e.x, e.y, Math.atan2(dy, dx), 290, 10, 'orb');
        }
        break;
      }
      case 'skeleton': {
        if (e.state === 0) {
          e.vx = ux * e.speed; e.vy = uy * e.speed;
          e.x += e.vx * edt; e.y += e.vy * edt;
          e.shootT -= edt;
          if (e.shootT <= 0 && d < 480) {
            e.state = 1; e.stateT = 0.72; e.tx = ux; e.ty = uy;
          }
        } else if (e.state === 1) {
          // Telegraph dash — stands still glowing red
          e.stateT -= edt;
          e.vx = 0; e.vy = 0;
          e.tx = ux; e.ty = uy;
          if (e.stateT <= 0) { e.state = 2; e.stateT = 0.34; this.audio.sfx('dash'); }
        } else {
          e.x += e.tx * 430 * edt; e.y += e.ty * 430 * edt;
          e.stateT -= edt;
          if (e.stateT <= 0) { e.state = 0; e.shootT = 2.6 + this.rng(); }
        }
        break;
      }
      case 'garg': {
        e.aiT += edt;
        e.x += (ux * e.speed * 0.6 + Math.cos(e.aiT) * 50) * edt;
        e.y += (uy * e.speed * 0.6 + Math.sin(e.aiT * 1.3) * 50) * edt;
        e.shootT -= edt;
        if (e.shootT <= 0 && d < 760) {
          e.shootT = 3.1;
          const base = Math.atan2(dy, dx);
          for (let i = -1; i <= 1; i++) this.spawnEBullet(e.x, e.y, base + i * 0.28, 255, 11, 'orb');
        }
        break;
      }
      case 'shield': {
        e.vx = ux * e.speed; e.vy = uy * e.speed;
        e.x += e.vx * edt; e.y += e.vy * edt;
        e.shootT -= edt;
        if (e.shootT <= 0 && d < 620) {
          e.shootT = 3.4;
          this.spawnEBullet(e.x, e.y, Math.atan2(dy, dx), 260, 12, 'crescent');
        }
        break;
      }
      case 'kobold': {
        // Fast wolf-warrior with weaving approach & short lunge
        e.aiT += edt;
        const weave = Math.sin(e.aiT * 3.2) * 0.55;
        const pace = (e.aiT % 1.7) < 0.4 ? 1.8 : 0.85;
        e.x += (ux * pace - uy * weave) * e.speed * edt;
        e.y += (uy * pace + ux * weave) * e.speed * edt;
        break;
      }
      case 'beetle': {
        if (e.state === 0) {
          e.x += ux * e.speed * edt; e.y += uy * e.speed * edt;
          e.shootT -= edt;
          if (e.shootT <= 0 && d < 420) { e.state = 1; e.stateT = 0.6; e.tx = ux; e.ty = uy; }
        } else if (e.state === 1) {
          e.stateT -= edt; e.tx = ux; e.ty = uy;
          if (e.stateT <= 0) { e.state = 2; e.stateT = 0.32; this.audio.sfx('dash'); }
        } else {
          e.x += e.tx * 360 * edt; e.y += e.ty * 360 * edt;
          e.stateT -= edt;
          if (e.stateT <= 0) { e.state = 0; e.shootT = 3.0 + this.rng(); }
        }
        break;
      }
      case 'mimic': {
        if (e.state === 0) {
          e.sprite.setTexture('spr_chest').setScale(0.8);
          e.stateT += dt;
          e.sprite.rotation = Math.sin(this.elapsedVisual * 12 + e.uid) * 0.05;
          if (d < 245 || e.hp < e.maxHp || e.stateT > 5) {
            e.state = 1; e.stateT = 0;
            e.sprite.setTexture('spr_mimic').setScale(0.82).rotation = 0;
            this.audio.sfx('mimic');
            this.spawnBark('frieren', '果然是宝箱怪……！');
            this.unlockCodex('mimic');
          }
        } else {
          e.sprite.rotation = Math.sin(this.elapsedVisual * 18) * 0.12;
          e.x += ux * e.speed * edt; e.y += uy * e.speed * edt;
        }
        break;
      }
    }
    e.x = Phaser.Math.Clamp(e.x, 40, WORLD_W - 40);
    e.y = Phaser.Math.Clamp(e.y, 40, WORLD_H - 40);
  }

  private spawnChest() {
    for (const c of this.chests) {
      if (c.active) continue;
      const a = this.rng() * Math.PI * 2;
      const d = 240 + this.rng() * 200;
      c.x = Phaser.Math.Clamp(this.px + Math.cos(a) * d, 100, WORLD_W - 100);
      c.y = Phaser.Math.Clamp(this.py + Math.sin(a) * d, 100, WORLD_H - 100);
      const mimicChance = this.actIndex === 0 ? 0.42 : this.actIndex === 1 ? 0.62 : 0.5;
      c.isMimic = this.rng() < mimicChance;
      c.reveal = !c.isMimic || this.activeWitch === 'frieren';
      c.age = 0; c.active = true;
      c.sprite.setTexture('spr_chest').setPosition(c.x, c.y).setRotation(0).setScale(0.78).setVisible(true).clearTint();
      return;
    }
  }

  private updateChests(dt: number) {
    for (const c of this.chests) {
      if (!c.active) continue;
      c.age += dt;
      c.reveal = !c.isMimic || this.activeWitch === 'frieren' || this.mods.mimicSafe;
      if (c.isMimic) {
        c.sprite.rotation = Math.sin(c.age * (c.reveal ? 14 : 6)) * (c.reveal ? 0.1 : 0.045);
      }
      c.sprite.setDepth(Math.round(c.y));
      if (Math.hypot(c.x - this.px, c.y - this.py) < 44) {
        c.active = false; c.sprite.setVisible(false);
        if (c.isMimic) {
          this.audio.sfx('mimic');
          const m = this.makeEnemy('mimic', c.x, c.y);
          if (m) { m.state = 1; m.sprite.setTexture('spr_mimic'); }
          if (Math.hypot(c.x - this.px, c.y - this.py) < 70) {
            this.damagePlayer(this.relicLevels['muzzle'] || this.mods.mimicSafe ? 6 : 13, '宝箱怪偷袭');
          }
          this.spawnBark('elaina', this.activeWitch === 'elaina' ? '噫！吓我一跳！这年头箱子也会咬人吗？！' : '又是宝箱怪……伊蕾娜别笑了，快来帮忙！');
          this.unlockCodex('mimic');
        } else {
          this.audio.sfx('chest');
          this.burstParticles(c.x, c.y, 20, 0xf5c542, 240, 0.7);
          for (let i = 0; i < 8; i++) this.spawnPickup('coin', c.x, c.y, 5);
          for (let i = 0; i < 4; i++) this.spawnPickup('gem', c.x, c.y, 7);
          if (this.rng() < 0.45) this.spawnPickup('potion', c.x, c.y, 14);
          this.resonance = Math.min(100, this.resonance + 10);
          this.spawnText(c.x, c.y - 30, '宝箱开启！', '#fde047', 24);
        }
      }
    }
  }

  private openPortal() {
    this.portalOpen = true;
    this.portalSprite.setVisible(true).setPosition(this.px, this.py - 125);
    this.audio.sfx('levelup');
    this.showBanner('星门已开启！', '踏入金色法阵，或点击画面上的「进入下一幕」', '#f0b929');
    this.spawnBark('elaina', '前面的路打通了！补给一下就该去下一国了。');
    this.syncHud(true);
  }

  private completeAct() {
    if (this.phase !== 'playing') return;
    if (this.comboT > 0) {
      this.comboT = 0; this.comboBeamT = 0; this.comboStage = 0;
      bridge.notify({ cutin: null }, true);
    }
    this.portalOpen = false;
    this.portalSprite.setVisible(false);
    this.finaleHolding = false;
    this.victoryTimer = 0;

    if (this.runMode === 'sao') {
      if (this.actIndex >= SAO_ACTS.length - 1) {
        this.audio.setMusic('sao');
        this.storyQueue = SAO_ENDING;
        this.storyIdx = 0;
        this.storyLineIdx = 0;
        this.storyCtx = 'ending';
        this.phase = 'cutscene';
        bridge.notify({ phase: 'cutscene', storySlides: SAO_ENDING, storyIndex: 0, storyLineIdx: 0, storyContext: 'ending', bossActive: false, finaleActive: false, banner: null, bark: null, cutin: null });
        return;
      }
      this.pendingNextActIndex = this.actIndex + 1;
      this.campEvent = this.actIndex === 0 ? CAMP_EVENTS.afterSao1 : CAMP_EVENTS.afterSao2;
      this.phase = 'camp';
      this.audio.setMusic('sao');
      this.audio.sfx('win');
      this.clearAllEntities();
      this.activeSprite.setVisible(true).setPosition(WORLD_W / 2 - 50, WORLD_H / 2).setScale(0.6);
      this.compSprite.setVisible(true).setPosition(WORLD_W / 2 + 50, WORLD_H / 2 + 8).setScale(0.58);
      this.cameras.main.centerOn(WORLD_W / 2, WORLD_H / 2 - 20);
      bridge.notify({ phase: 'camp', campEvent: this.campEvent, bossActive: false, finaleActive: false, banner: null, bark: null, cutin: null });
      return;
    }

    if (this.runMode === 'endless') {
      // Endless: shop every wave, camp event occasionally
      this.endlessWave++;
      this.pendingNextActIndex = (this.actIndex + 1) % ACTS.length;
      if (this.endlessWave % 2 === 1) {
        this.campEvent = CAMP_EVENTS.afterAct1;
        this.phase = 'camp';
        this.audio.setMusic('field');
        bridge.notify({ phase: 'camp', campEvent: this.campEvent, bossActive: false, finaleActive: false });
      } else {
        this.openShop();
      }
      return;
    }

    const clearedIndex = this.actIndex;
    this.pendingNextActIndex = clearedIndex + 1;

    if (clearedIndex >= 4) {
      // Story complete handled via Aura ending cutscene instead
      return;
    }

    const eventKey = clearedIndex === 0 ? 'afterAct1' : clearedIndex === 1 ? 'afterAct2' : clearedIndex === 2 ? 'afterAct3' : 'afterAct4';
    this.campEvent = CAMP_EVENTS[eventKey];
    this.phase = 'camp';
    this.audio.setMusic('field');
    this.audio.sfx('win');
    this.clearAllEntities();
    // Move two witches side by side calmly in background
    this.activeSprite.setVisible(true).setPosition(WORLD_W / 2 - 50, WORLD_H / 2).setScale(0.6);
    this.compSprite.setVisible(true).setPosition(WORLD_W / 2 + 50, WORLD_H / 2 + 8).setScale(0.58);
    this.cameras.main.centerOn(WORLD_W / 2, WORLD_H / 2 - 20);
    bridge.notify({ phase: 'camp', campEvent: this.campEvent, bossActive: false, finaleActive: false, banner: null, bark: null });
  }

  private spawnBossForAct() {
    this.bossSpawned = true;
    this.bossPoise = 100; this.bossBrokenT = 0; this.poiseCd = 0;
    const kind = this.currentAct().bossKind || 'mimicKing';
    const bx = Phaser.Math.Clamp(this.px, 280, WORLD_W - 280);
    const by = Phaser.Math.Clamp(this.py - 215, 220, WORLD_H - 200);
    const boss = this.makeEnemy(kind, bx, by);
    this.bossRef = boss;
    this.heathBlockT = 0; this.heathCycleT = 4.2;
    this.audio.setMusic(this.runMode === 'sao' ? 'sao' : 'boss');
    this.audio.sfx('ult');

    const names: Record<string, [string, string]> = {
      mimicKing: ['宝箱怪之王 · 贪欲魔匣', '黄金鳞片包裹的巨口，正在流口水'],
      general: ['魔族将军 · 奥克斯', '重装破阵之剑 —— 切换魔女，击穿他的防线'],
      aura: ['「断头台」阿乌拉', '大魔族 · 服从天秤的主人'],
      koboldLord: ['狗头人领主 · 伊尔方异变体', '被系统异常侵蚀的迷宫领主 —— 巨斧跳劈与召唤小怪'],
      heathcliff: ['「神圣剑」希兹克利夫 · 系统残响', '黄金圣盾格挡与「日蚀」剑技 —— 在他收盾时全力输出'],
    };
    const [title, sub] = names[kind];
    this.showBanner(`⚠ ${title}`, sub, '#f472b6');
    const bossBark: Record<string, string> = {
      mimicKing: '好大的宝箱……里面的财宝一定堆成山了吧。',
      general: '重甲交给我来贯穿。你负责从侧面牵制。',
      aura: '他的魔力很强……但还不及真正的深渊。',
      koboldLord: '这只狗头人比图鉴里的大了三圈吧？！桐人，快出来解释！',
      heathcliff: '那面盾上传来的圣光……连我的魔力都忍不住认真起来了。',
    };
    this.spawnBark('frieren', bossBark[kind] || '全力应战吧。');
    bridge.notify({ bossActive: true, bossName: title, bossHp: boss?.hp || 1, bossMaxHp: boss?.maxHp || 1, bossSub: sub });
  }

  private spawnBossMinion(kind: EnemyKind, x: number, y: number) {
    const m = this.makeEnemy(kind, x, y, true);
    if (m && kind === 'mimic') { m.state = 1; m.sprite.setTexture('spr_mimic'); }
  }

  private updateBoss(e: Enemy, dt: number, edt: number) {
    const dx = this.px - e.x, dy = this.py - e.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / d, uy = dy / d;

    if (e.kind === 'mimicKing') {
      e.aiT += edt;
      this.updateBossTimers(e, edt);
      if (e.state === 0) {
        // Slowly chase and spit coin bullets
        e.x += ux * e.speed * 0.65 * edt; e.y += uy * e.speed * 0.65 * edt;
        e.sprite.rotation = Math.sin(e.aiT * 8) * 0.1;
        e.shootT -= edt;
        if (e.shootT <= 0) {
          e.shootT = 1.8;
          const base = Math.atan2(dy, dx);
          for (let i = -2; i <= 2; i++) this.spawnEBullet(e.x, e.y, base + i * 0.22, 310, 12, 'orb');
        }
      }
    } else if (e.kind === 'general') {
      // Cycles: chase -> telegraph dash -> dash -> radial burst
      if (e.state === 0) {
        e.x += ux * e.speed * edt; e.y += uy * e.speed * edt;
        e.stateT += edt;
        e.shootT -= edt;
        if (e.shootT <= 0) {
          e.shootT = 2.4;
          for (let i = 0; i < 10; i++) this.spawnEBullet(e.x, e.y, (i / 10) * Math.PI * 2 + this.elapsedVisual, 230, 12, 'crescent');
        }
        if (e.stateT > 3.6) { e.state = 1; e.stateT = 0.85; }
      } else if (e.state === 1) {
        e.stateT -= edt; // telegraph line drawn in drawWorldOverlays using e.tx/ty
        e.tx = ux; e.ty = uy;
        if (e.stateT <= 0) { e.state = 2; e.stateT = 0.42; this.audio.sfx('dash'); this.cameras.main.shake(160, 0.006); }
      } else if (e.state === 2) {
        e.x += e.tx * 760 * edt; e.y += e.ty * 760 * edt;
        e.stateT -= edt;
        if (e.stateT <= 0) { e.state = 0; e.stateT = 0; e.shootT = 0.9; }
      }
    } else if (e.kind === 'koboldLord') {
      // Axe fan slashes + telegraphed charge slam + minion summons
      if (e.state === 0) {
        e.x += ux * e.speed * 0.8 * edt; e.y += uy * e.speed * 0.8 * edt;
        e.stateT += edt;
        e.shootT -= edt;
        if (e.shootT <= 0) {
          e.shootT = 2.1;
          const base = Math.atan2(dy, dx);
          for (let i = -2; i <= 2; i++) this.spawnEBullet(e.x, e.y, base + i * 0.24, 280, 13, 'crescent');
        }
        if (e.stateT > 3.8) { e.state = 4; e.stateT = 0.95; this.audio.sfx('dash'); }
      } else if (e.state === 4) {
        e.stateT -= edt;
        e.tx = ux; e.ty = uy;
        if (e.stateT <= 0) { e.state = 5; e.stateT = 0.42; this.cameras.main.shake(200, 0.007); }
      } else if (e.state === 5) {
        e.x += e.tx * 640 * edt; e.y += e.ty * 640 * edt;
        e.stateT -= edt;
        if (e.stateT <= 0) {
          e.state = 0; e.stateT = 0; e.shootT = 1.2;
          this.audio.sfx('mimic');
          this.cameras.main.shake(320, 0.012);
          this.burstParticles(e.x, e.y, 30, 0xfb923c, 300, 0.8);
          for (let i = 0; i < 14; i++) this.spawnEBullet(e.x, e.y, (i / 14) * Math.PI * 2, 235, 12, 'orb');
          this.spawnZone(e.x, e.y, 125, 0.65, 'aura_ring');
          this.spawnBossMinion('kobold', e.x - 110, e.y + 40);
          this.spawnBossMinion('kobold', e.x + 110, e.y + 40);
        }
      }
    } else if (e.kind === 'heathcliff') {
      // Sacred Sword block cycle + cross judgment zones + Eclipse crescent bursts
      if (this.heathBlockT > 0) {
        this.heathBlockT = Math.max(0, this.heathBlockT - dt);
        e.x += ux * e.speed * 0.3 * edt; e.y += uy * e.speed * 0.3 * edt;
        const sub = '圣剑格挡展开 · 伤害减免（穿透魔法与剑技可破）';
        if (this.lastHeathSub !== sub) { this.lastHeathSub = sub; bridge.notify({ bossSub: sub }); }
        if (this.heathBlockT === 0) {
          this.heathCycleT = 5.4;
          // Shield drops -> ECLIPSE radial crescent spiral!
          this.audio.sfx('slash');
          this.spawnBark('heathcliff', '——接下来是，「日蚀」。');
          for (let i = 0; i < 16; i++) this.spawnEBullet(e.x, e.y, (i / 16) * Math.PI * 2 + this.elapsedVisual, 265, 14, 'crescent');
          for (let i = 0; i < 16; i++) this.spawnEBullet(e.x, e.y, (i / 16) * Math.PI * 2 + 0.2, 205, 14, 'crescent');
          this.burstParticles(e.x, e.y, 30, 0xfbbf24, 280, 0.8);
        }
      } else {
        e.aiT += edt;
        const tangent = Math.sin(e.aiT * 0.5) > 0 ? 1 : -1;
        e.x += (ux * 0.45 - uy * tangent * 0.6) * e.speed * edt;
        e.y += (uy * 0.45 + ux * tangent * 0.6) * e.speed * edt;
        const sub = '圣盾收起的间隙 · 全力输出！';
        if (this.lastHeathSub !== sub) { this.lastHeathSub = sub; bridge.notify({ bossSub: sub }); }
        this.heathCycleT -= dt;
        if (this.heathCycleT <= 0) {
          this.heathBlockT = 2.6;
          this.audio.sfx('shield');
          this.burstParticles(e.x, e.y, 26, 0xfde047, 240, 0.7);
        }
        e.shootT -= edt;
        if (e.shootT <= 0) {
          e.shootT = 1.7;
          const base = Math.atan2(dy, dx);
          for (let i = -1; i <= 1; i++) this.spawnEBullet(e.x, e.y, base + i * 0.22, 310, 13, 'crescent');
        }
        this.auraScaleT -= dt;
        if (this.auraScaleT <= 0) {
          this.auraScaleT = 4.4;
          for (let k = 0; k < 2; k++) {
            const cz = this.crossZones.find((c) => !c.active);
            if (cz) {
              cz.active = true;
              cz.x = Phaser.Math.Clamp(this.px + (k === 0 ? 0 : (this.rng() - 0.5) * 240), 120, WORLD_W - 120);
              cz.y = Phaser.Math.Clamp(this.py + (k === 0 ? 0 : (this.rng() - 0.5) * 180), 120, WORLD_H - 120);
              cz.angle = Math.atan2(this.py - e.y, this.px - e.x) + (k === 0 ? 0 : 0.45);
              cz.t = 0; cz.maxT = 1.05;
            }
          }
          this.spawnBark('kirito', '是十字范围剑技！快离开地上的金线！');
        }
      }
    } else if (e.kind === 'aura') {
      this.updateAura(e, dt, edt, dx, dy, d, ux, uy);
    }
    e.x = Phaser.Math.Clamp(e.x, 90, WORLD_W - 90);
    e.y = Phaser.Math.Clamp(e.y, 90, WORLD_H - 90);
  }

  private mimicJumpCd = 4.5;

  private updateBossTimers(e: Enemy, dt: number) {
    if (e.kind !== 'mimicKing') return;
    this.mimicJumpCd -= dt;
    const cd = this.mimicJumpCd;
    if (e.state === 0 && cd <= 0) {
      this.mimicJumpCd = 5.2;
      e.state = 3;
      e.stateT = 0.95;
      e.tx = this.px; e.ty = this.py;
      this.audio.sfx('dash');
    } else if (e.state === 3) {
      e.stateT -= dt;
      e.x += (e.tx - e.x) * Math.min(1, dt * 3);
      e.y += (e.ty - e.y) * Math.min(1, dt * 3);
      if (e.stateT <= 0) {
        e.state = 0;
        this.cameras.main.shake(300, 0.012);
        this.audio.sfx('mimic');
        this.burstParticles(e.x, e.y, 36, 0xf5c542, 340, 0.85);
        // Ring of gold-cursed orbs + spawn 2 small mimics
        for (let i = 0; i < 16; i++) this.spawnEBullet(e.x, e.y, (i / 16) * Math.PI * 2, 240, 12, 'orb');
        if (Math.hypot(this.px - e.x, this.py - e.y) < 165) this.damagePlayer(24, '宝箱王重压');
        this.spawnBossMinion('mimic', e.x - 80, e.y + 50);
        this.spawnBossMinion('mimic', e.x + 80, e.y + 50);
      }
    }
  }

  // ---------------- Aura & Finale ----------------

  private updateAura(e: Enemy, dt: number, edt: number, dx: number, dy: number, d: number, ux: number, uy: number) {
    this.finaleFailCd = Math.max(0, this.finaleFailCd - dt);

    if (this.finaleActive) {
      // Stationary channeling at elevated position; light pressure only
      const tx = this.px, ty = this.py - 175;
      e.x += (tx - e.x) * Math.min(1, dt * 1.8);
      e.y += (ty - e.y) * Math.min(1, dt * 1.8);
      e.shootT -= edt;
      if (e.shootT <= 0) {
        e.shootT = 2.1;
        for (let i = 0; i < 10; i++) this.spawnEBullet(e.x, e.y, (i / 10) * Math.PI * 2 + this.elapsedVisual * 0.6, 155, 11, 'crescent');
      }
      this.auraScaleT -= dt;
      if (this.auraScaleT <= 0) {
        this.auraScaleT = 4.2;
        this.spawnZone(this.px + (this.rng() - 0.5) * 90, this.py + (this.rng() - 0.5) * 90, 70, 1.45, 'aura_ring');
      }
      return;
    }

    const hpRatio = e.hp / e.maxHp;
    if (hpRatio <= 0.5 && this.auraPhase < 2) {
      this.auraPhase = 2;
      this.audio.sfx('ult');
      this.showBanner('阿乌拉 · 服从天秤', '「把魔力交出来——灵魂属于天平！」', '#e879f9');
      this.spawnBark('aura', '黄金的天秤正在倾斜！区区旅人，跪下服从我吧！');
      for (let i = 0; i < 18; i++) this.spawnEBullet(e.x, e.y, (i / 18) * Math.PI * 2, 210, 13, 'orb');
      bridge.notify({ bossSub: '第二相 · 黄金天秤领域' });
    }

    if (hpRatio <= 0.25 && this.auraPhase === 2 && this.finaleFailCd <= 0 && !this.finaleEnded) {
      this.startFinale();
      return;
    }
    if (hpRatio <= 0.22 && this.auraPhase === 2 && this.finaleFailCd <= 0) {
      this.startFinale();
      return;
    }

    // Movement: hover and strafe keeping mid distance
    e.aiT += edt;
    const idealDist = 330;
    const radial = d > idealDist + 60 ? 1 : d < idealDist - 60 ? -0.85 : 0;
    const tangent = Math.sin(e.aiT * 0.7) >= 0 ? 1 : -1;
    e.vx = (ux * radial - uy * tangent * 0.65) * e.speed;
    e.vy = (uy * radial + ux * tangent * 0.65) * e.speed;
    e.x += e.vx * edt; e.y += e.vy * edt;

    // Attacks
    e.shootT -= edt;
    if (e.shootT <= 0) {
      e.shootT = this.auraPhase === 1 ? 1.55 : 1.2;
      const base = Math.atan2(dy, dx);
      const n = this.auraPhase === 1 ? 3 : 5;
      for (let i = 0; i < n; i++) this.spawnEBullet(e.x, e.y, base + (i - (n - 1) / 2) * 0.18, 290, 12, 'crescent');
    }

    this.auraRingT -= edt;
    if (this.auraRingT <= 0) {
      this.auraRingT = this.auraPhase === 1 ? 4.6 : 3.5;
      const count = this.auraPhase === 1 ? 14 : 20;
      for (let i = 0; i < count; i++) this.spawnEBullet(e.x, e.y, (i / count) * Math.PI * 2 + this.elapsedVisual, 205, 12, 'orb');
    }

    this.auraScaleT -= dt;
    if (this.auraScaleT <= 0 && this.auraPhase === 2) {
      this.auraScaleT = 3.1;
      for (let k = 0; k < 2; k++) {
        const ox = (k === 0 ? 0 : (this.rng() - 0.5) * 220);
        const oy = (k === 0 ? 0 : (this.rng() - 0.5) * 180);
        this.spawnZone(this.px + ox, this.py + oy, 80, 1.35, 'aura_ring');
      }
    }

    this.auraSummonT -= dt;
    if (this.auraSummonT <= 0) {
      this.auraSummonT = this.auraPhase === 1 ? 8.0 : 6.5;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + this.elapsedVisual;
        this.spawnBossMinion('skeleton', e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110);
      }
      this.burstParticles(e.x, e.y, 20, 0xc084fc, 180, 0.7);
    }

    const sub = this.auraPhase === 1 ? '第一相 · 服从天秤' : '第二相 · 黄金天秤领域';
    if (this.lastBossSub !== sub) {
      this.lastBossSub = sub;
      bridge.notify({ bossSub: sub });
    }
  }

  private startFinale() {
    this.finaleActive = true;
    this.finaleProgress = 0;
    this.finaleTimeLeft = 22;
    this.finaleHolding = false;
    this.audio.sfx('ult');
    this.showBanner('最终对决 · 魔力天平', '按住【 E 】键（或按住屏幕下方按钮）解放芙莉莲的千年魔力！', '#5eead4');
    this.spawnBark('frieren', '阿乌拉，看看天平的另一端——一千年份的魔力，你计量得了吗？');
    bridge.notify({ finaleActive: true, finaleProgress: 0, finaleTimeLeft: 22 });
  }

  private updateFinale(dt: number) {
    this.finaleTimeLeft -= dt;
    if (this.finaleHolding || this.heldCodes.has('KeyE')) {
      this.finaleProgress += 27 * dt;
      if (Math.floor(this.elapsedVisual * 30) % 2 === 0) {
        const t = this.bossRef;
        if (t) {
          const f = this.rng();
          this.spawnParticle(Phaser.Math.Linear(this.px, t.x, f), Phaser.Math.Linear(this.py, t.y, f), 0, -40, 0.35, 0.5, this.rng() > 0.5 ? 0x5eead4 : 0xf0b929);
        }
      }
    } else {
      this.finaleProgress = Math.max(0, this.finaleProgress - 7 * dt);
    }

    bridge.notify({ finaleActive: true, finaleProgress: Math.min(100, Math.round(this.finaleProgress)), finaleTimeLeft: Math.max(0, this.finaleTimeLeft) }, false);

    if (this.finaleProgress >= 100) {
      this.completeExecution();
    } else if (this.finaleTimeLeft <= 0) {
      // Aura breaks free — recover to 42% and fight again
      this.finaleActive = false;
      this.finaleHolding = false;
      this.finaleProgress = 0;
      this.finaleFailCd = 6;
      this.auraPhase = 2;
      const b = this.bossRef;
      if (b) {
        b.hp = b.maxHp * 0.42;
        for (let i = 0; i < 22; i++) this.spawnEBullet(b.x, b.y, (i / 22) * Math.PI * 2, 220, 12, 'orb');
      }
      this.audio.sfx('mimic');
      this.showBanner('天平摇晃 · 魔力外泄！', '阿乌拉挣脱了压制——再次削减她的生命即可重启天秤！', '#fb7185');
      bridge.notify({ finaleActive: false, finaleProgress: 0 });
    }
  }

  private completeExecution() {
    this.finaleActive = false;
    this.finaleHolding = false;
    this.finaleEnded = true;
    this.finaleProgress = 100;

    this.audio.sfx('ult');
    this.flashOverlay.setFillStyle(0xdff9ff, 1);
    this.flashOverlay.setAlpha(0.92);
    this.tweens.add({ targets: this.flashOverlay, alpha: 0, duration: 900 });
    this.cameras.main.shake(900, 0.025);
    this.hitStopT = 0.25;

    // Clear enemy bullets into stardust
    for (const b of this.ePool) {
      if (b.active) {
        b.active = false; b.sprite.setVisible(false);
        this.spawnParticle(b.x, b.y, (this.rng() - 0.5) * 120, (this.rng() - 0.5) * 120, 0.9, 0.7, 0x5eead4);
      }
    }

    const b = this.bossRef;
    if (b && b.active) {
      b.active = false;
      b.sprite.setVisible(false);
      this.burstParticles(b.x, b.y, 110, 0x5eead4, 480, 1.5);
      this.burstParticles(b.x, b.y, 80, 0xf0b929, 380, 1.3);
    }
    // Clear remaining minions
    for (const e of this.enemies) {
      if (e.active) { e.active = false; e.sprite.setVisible(false); this.burstParticles(e.x, e.y, 8, 0xc084fc, 200, 0.5); }
    }
    this.bossRef = null;
    this.totalKills += 50;
    this.victoryTimer = 2.8;
    this.audio.sfx('win');
    this.audio.setMusic('field');
    this.showBanner('「阿乌拉，自裁吧。」', '千年魔力的天平——就此倾覆。', '#f0b929');
    this.spawnBark('frieren', '……结束了。走吧，伊蕾娜，书库还在等我们呢。');
    bridge.notify({ bossActive: false, bossHp: 0, finaleActive: false, finaleProgress: 100 });
  }

  // ---------------- Projectiles & Pickups ----------------

  private updatePlayerBullets(dt: number) {
    for (const b of this.pPool) {
      if (!b.active) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) {
        b.active = false; b.sprite.setVisible(false); continue;
      }
      b.sprite.setPosition(b.x, b.y);
      if (b.kind !== 'zolt') b.sprite.setRotation(this.elapsedVisual * 10);

      for (const e of this.enemies) {
        if (!e.active) continue;
        if (b.hitUids.indexOf(e.uid) !== -1) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d > e.r + b.r) continue;

        // Shielded enemy blocks frontal non-piercing star bolts
        if (e.kind === 'shield' && b.kind === 'star' && b.pierce < 3) {
          const toPx = this.px - e.x, toPy = this.py - e.y;
          const dot = (b.x - e.x) * toPx + (b.y - e.y) * toPy;
          if (dot > 0) {
            b.active = false; b.sprite.setVisible(false);
            this.burstParticles(b.x, b.y, 4, 0x94a3b8, 140, 0.35);
            this.spawnText(e.x, e.y - 36, '盾挡', '#cbd5e1', 16);
            this.audio.sfx('shield');
            break;
          }
        }

        const elemMult = this.applyElementHit(e, b.elem || 'anemo');
        this.damageEnemy(e, b.dmg * elemMult, true, b.x, b.y, b.pierce >= 3);
        b.hitUids.push(e.uid);
        this.resonance = Math.min(100, this.resonance + 0.55 * this.mods.resonanceGain);
        if (this.phase !== 'playing') return;

        if (b.bounce > 0) {
          const next = this.nearestEnemyExcept(b.x, b.y, 440, b.hitUids);
          if (next) {
            const a = Math.atan2(next.y - b.y, next.x - b.x);
            b.vx = Math.cos(a) * 680; b.vy = Math.sin(a) * 680;
            b.bounce--; b.life = 1.1;
            b.sprite.setRotation(a);
            break;
          }
        }
        if (b.pierce > 1) {
          b.pierce--;
        } else {
          b.active = false; b.sprite.setVisible(false);
          break;
        }
      }
    }
  }

  private updateEnemyBullets(dt: number) {
    for (const b of this.ePool) {
      if (!b.active) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > WORLD_W + 20 || b.y < -20 || b.y > WORLD_H + 20) {
        b.active = false; b.sprite.setVisible(false); continue;
      }
      b.sprite.setPosition(b.x, b.y);
      if (b.kind === 'crescent') b.sprite.setRotation(this.elapsedVisual * 7 + b.x * 0.01);

      const d = Math.hypot(b.x - this.px, b.y - (this.py - 12));
      if (this.dashT > 0 && d < 74 && !(b as EBullet & { grazed?: boolean }).grazed) {
        (b as EBullet & { grazed?: boolean }).grazed = true;
        this.gainCombo(3);
        this.spawnParticle(b.x, b.y, 0, 0, 0.25, 0.4, 0x5eead4);
      }
      if (d < b.r + 18) {
        if (this.barrierT > 0) {
          b.active = false; b.sprite.setVisible(false);
          this.damagePlayer(b.dmg, '魔弹');
        } else if (this.invulnT <= 0 && this.dashT <= 0) {
          b.active = false; b.sprite.setVisible(false);
          this.damagePlayer(b.dmg, '魔弹');
          if (this.phase !== 'playing') return;
        }
      }
    }
  }

  private spawnPickup(kind: Pickup['kind'], x: number, y: number, val: number) {
    for (const p of this.picks) {
      if (p.active) continue;
      p.active = true; p.kind = kind; p.x = x; p.y = y; p.val = val; p.life = 26; p.phase = this.rng() * 6;
      const a = this.rng() * Math.PI * 2;
      const sp = 60 + this.rng() * 130;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      const tex = kind === 'coin' ? 'pr_coin' : kind === 'gem' ? 'pr_gem' : 'pr_potion';
      p.sprite.setTexture(tex).setVisible(true).setScale(kind === 'gem' ? 0.72 : 0.85).setPosition(x, y).setAlpha(1);
      return;
    }
  }

  private updatePickups(dt: number) {
    for (const p of this.picks) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sprite.setVisible(false); continue; }
      p.vx *= 1 - dt * 5; p.vy *= 1 - dt * 5;
      const dx = this.px - p.x, dy = (this.py - 8) - p.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const canMagnet = p.kind !== 'potion' || this.hp < this.maxHp;
      if (canMagnet && d < this.mods.magnetRange) {
        const pull = d < 80 ? 760 : 520;
        p.vx += (dx / d) * pull * dt * 6;
        p.vy += (dy / d) * pull * dt * 6;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y + Math.sin(this.elapsedVisual * 5 + p.phase) * 2);
      if (p.kind === 'coin') p.sprite.setScale(0.85 * Math.max(0.25, Math.abs(Math.cos(this.elapsedVisual * 6 + p.phase))));
      if (p.life < 3) p.sprite.setAlpha(0.4 + 0.6 * Math.abs(Math.sin(this.elapsedVisual * 14)));

      if (d < 32 && canMagnet) {
        p.active = false; p.sprite.setVisible(false);
        if (p.kind === 'coin') {
          const mult = this.mods.goldGain * (this.activeWitch === 'elaina' ? 1.25 : 1);
          const amount = Math.max(1, Math.round(p.val * mult));
          this.gold += amount;
          this.totalGoldEarned += amount;
          this.audio.sfx('coin');
        } else if (p.kind === 'gem') {
          this.xp += p.val * this.mods.xpGain;
          this.audio.sfx('gem');
          if (this.xp >= this.xpNext) {
            this.triggerLevelUp();
            return;
          }
        } else {
          this.hp = Math.min(this.maxHp, this.hp + p.val);
          this.spawnText(this.px, this.py - 38, `+${p.val} 生命`, '#4ade80', 22);
          this.audio.sfx('levelup');
        }
      }
    }
  }

  // ---------------- Player Skills ----------------

  private tryDash() {
    if (this.phase !== 'playing' || this.dashCd > 0 || this.dashT > 0) return;
    let dx = 0, dy = 0;
    if (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft')) dx -= 1;
    if (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight')) dx += 1;
    if (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp')) dy -= 1;
    if (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown')) dy += 1;
    dx += bridge.touch.moveX; dy += bridge.touch.moveY;
    const l = Math.hypot(dx, dy);
    if (l > 0.1) { this.dashDirX = dx / l; this.dashDirY = dy / l; }
    else { this.dashDirX = Math.cos(this.faceAngle); this.dashDirY = Math.sin(this.faceAngle); }
    this.dashT = 0.22;
    this.dashCd = 1.05 * this.mods.dashCooldown;
    this.invulnT = Math.max(this.invulnT, 0.3);
    this.burstParticles(this.px, this.py, 14, this.activeWitch === 'elaina' ? 0xf0b929 : 0x5eead4, 220, 0.6);
    this.audio.sfx('dash');
  }

  private switchWitch() {
    if (this.phase !== 'playing' || this.swapCd > 0) return;
    this.swapCd = 0.35;
    this.activeWitch = this.activeWitch === 'elaina' ? 'frieren' : 'elaina';
    const tex = this.activeWitch === 'elaina' ? 'spr_elaina' : 'spr_frieren';
    this.activeSprite.setTexture(tex);
    this.gainCombo(7);
    this.audio.sfx('switch');
    this.burstParticles(this.px, this.py, 22, this.activeWitch === 'elaina' ? 0xf0b929 : 0x5eead4, 260, 0.75);

    if (this.burstSwapCd <= 0) {
      this.burstSwapCd = Math.max(1.4, 3.4 * this.mods.assistCooldown);
      if (this.activeWitch === 'elaina') {
        // 灰风护体 — reflect nearby enemy bullets & knock back
        this.whirlT = Math.max(this.whirlT, 0.9);
        for (const e of this.enemies) {
          if (!e.active) continue;
          const dx = e.x - this.px, dy = e.y - this.py;
          const d = Math.hypot(dx, dy);
          if (d < 230) {
            this.damageEnemy(e, 34 * this.effPower(), false, e.x, e.y, true);
            if (!e.isBoss && d > 1) { e.x += (dx / d) * 55; e.y += (dy / d) * 55; }
          }
        }
        this.spawnBark('elaina', '轮到我表演了——看清楚灰之魔女的魔法吧！');
      } else {
        // 魔力解放 — 12-way Zoltraak
        this.fireRadial(this.px, this.py, 'zolt', 12, 28 * this.effPower() * this.frierenDmgMult, 4);
        this.spawnBark('frieren', '交给我吧。这些魔法，我已经练习了一千年。');
      }
    }
  }

  private castSpecial() {
    if (this.phase !== 'playing' || this.specialCd > 0) return;
    if (this.activeWitch === 'elaina') {
      this.specialCd = Math.max(3.5, WITCH_STATS.elaina.specialCd - (this.blessingLevels['mirror_aura'] || 0) * 0.5);
      this.whirlT = this.mods.whirlwindDuration;
      this.whirlTickT = 0;
      this.audio.sfx('special');
      this.burstParticles(this.px, this.py, 28, 0xf0b929, 320, 0.85);
      this.spawnText(this.px, this.py - 58, '灰之旋风！', '#f0b929', 26);
    } else {
      this.specialCd = WITCH_STATS.frieren.specialCd;
      this.barrierT = 3.2 + (this.blessingLevels['mirror_aura'] || 0) * 0.5;
      this.barrierReleaseReady = true;
      this.audio.sfx('shield');
      this.burstParticles(this.px, this.py, 24, 0x5eead4, 260, 0.7);
      this.spawnText(this.px, this.py - 58, '绝对防御障壁', '#5eead4', 25);
    }
    this.gainCombo(14);
    this.syncHud(true);
  }

  private triggerUlt() {
    if (this.phase !== 'playing' || this.resonance < 99.5 || this.ultT > 0 || this.finaleActive) return;
    this.resonance = 0;
    this.ultT = 6.5;
    this.ultMeteorT = 0.05;
    this.hp = Math.min(this.maxHp, this.hp + 15);
    this.audio.sfx('ult');
    this.flashOverlay.setFillStyle(0x5eead4, 1);
    this.flashOverlay.setAlpha(0.38);
    this.tweens.add({ targets: this.flashOverlay, alpha: 0, duration: 650 });
    this.cameras.main.shake(600, 0.012);
    this.showBanner('双子共鸣 · 千年星夜', '时间放缓！星屑流星与杀人魔法倾泻而下！', '#5eead4');
    this.spawnBark('frieren', '一千年份的小小回礼——可别眨眼哦。');
    this.fireRadial(this.px, this.py, 'zolt', 16, 32 * this.effPower() * this.frierenDmgMult, 4);
    this.fireRadial(this.px, this.py, 'star', 16, 24 * this.effPower(), 1);
    this.syncHud(true);
  }

  private castFern() {
    if (this.phase !== 'playing' || this.fernCd > 0) return;
    this.fernCd = 15 * this.mods.assistCooldown;
    this.fernWavesLeft = 6;
    this.fernWaveT = 0;
    this.npcShowT = 1.6;
    this.npcSprite.setTexture('npc_fern').setVisible(true);
    this.spawnBark('elaina', '菲伦小姐，火力支援就拜托你了！');
    this.audio.sfx('zolt');
    this.syncHud(true);
  }

  private castSaya() {
    if (this.phase !== 'playing' || this.sayaCd > 0) return;
    this.sayaCd = 23 * this.mods.assistCooldown;
    for (let i = 0; i < 3; i++) this.spawnPickup('potion', this.px + (i - 1) * 70, this.py - 90, 16);
    for (let i = 0; i < 6; i++) this.spawnPickup('coin', this.px, this.py - 60, 6);
    this.sayaFlyT = 2.2;
    this.audio.sfx('chest');
    this.spawnBark('elaina', '是沙耶送来的药水！我的乖徒弟最贴心了——');
    this.spawnBark('frieren', '（小声）她的弟子比你靠谱呢。');
    this.syncHud(true);
  }

  // ---------------- Level / Shop / Camp / Story ----------------

  private triggerLevelUp() {
    if (this.comboT > 0) return; // defer level-up modal until duo cut-in finishes
    this.xp -= this.xpNext;
    this.level++;
    this.xpNext = Math.round(36 + this.level * 20);
    this.hp = Math.min(this.maxHp, this.hp + 6);

    const pool = BLESSINGS.filter((b) => (this.blessingLevels[b.id] || 0) < b.maxLevel);
    // Shuffle copy
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 3);
    while (chosen.length < 3) {
      chosen.push({ id: 'field_ration', name: '旅途干粮', icon: 'heart', desc: '恢复 35 点生命并获得 45 金币。', maxLevel: 99 });
    }
    this.levelOptionList = chosen;
    this.phase = 'levelup';
    this.audio.sfx('levelup');
    this.burstParticles(this.px, this.py, 32, 0x5eead4, 280, 0.8);
    bridge.notify({ phase: 'levelup', levelOptions: chosen, level: this.level, xp: Math.round(this.xp), xpNext: this.xpNext, hp: Math.round(this.hp) });
  }

  private pickBlessing(idx: number) {
    if (this.phase !== 'levelup') return;
    const b = this.levelOptionList[idx];
    if (!b) return;
    if (b.id === 'field_ration') {
      this.hp = Math.min(this.maxHp, this.hp + 35);
      this.gold += 45;
    } else {
      this.blessingLevels[b.id] = (this.blessingLevels[b.id] || 0) + 1;
      if (b.id === 'vitality') {
        this.recomputeMods();
        this.hp = Math.min(this.maxHp, this.hp + 25);
      }
      this.recomputeMods();
    }
    this.audio.sfx('special');
    this.phase = 'playing';
    bridge.notify({ phase: 'playing', levelOptions: [], buffs: this.buildBuffList(), hp: Math.round(this.hp), maxHp: this.maxHp, gold: Math.floor(this.gold) });
  }

  private buildBuffList() {
    const list: { id: string; icon: string; name: string; level: number }[] = [];
    for (const r of RELICS) {
      const lv = this.relicLevels[r.id] || 0;
      if (lv > 0) list.push({ id: r.id, icon: r.icon, name: r.name, level: lv });
    }
    for (const b of BLESSINGS) {
      const lv = this.blessingLevels[b.id] || 0;
      if (lv > 0) list.push({ id: b.id, icon: b.icon, name: b.name, level: lv });
    }
    return list;
  }

  private chooseCampOption(idx: number) {
    if (this.phase !== 'camp' || !this.campEvent) return;
    const opt = this.campEvent.options[idx];
    if (!opt) return;
    this.audio.sfx('chest');

    switch (opt.apply) {
      case 'stew':
        this.bonusMaxHp += 15;
        this.recomputeMods();
        this.hp = this.maxHp;
        break;
      case 'study':
        this.campPowerAdd += 0.12;
        this.campResBonus = (this.campResBonus || 1) + 0.15;
        this.recomputeMods();
        break;
      case 'gold':
        this.gold += 110;
        break;
      case 'portrait_gift':
        this.frierenDmgMult *= 1.25;
        this.hp = Math.min(this.maxHp, this.hp + 30);
        break;
      case 'loot_safe':
        this.gold += 130;
        this.mimicBiteReduced = true;
        this.recomputeMods();
        break;
      case 'watch':
        this.hp = this.maxHp;
        this.campDashMult = (this.campDashMult || 1) * 0.85;
        this.recomputeMods();
        break;
      case 'dual_train':
        this.resonance = 100;
        this.campPowerAdd += 0.1;
        this.recomputeMods();
        break;
      case 'sao_step':
        this.campDashMult = (this.campDashMult || 1) * 0.84;
        this.bonusSpeedBonus = (this.bonusSpeedBonus || 1) * 1.1;
        this.recomputeMods();
        break;
      case 'sao_toast':
        this.bonusMaxHp += 20;
        this.saoAssistMult = (this.saoAssistMult || 1) * 0.85;
        this.recomputeMods();
        this.hp = this.maxHp;
        break;
      case 'sao_crystal':
        this.gold += 140;
        this.comboGauge = Math.min(100, this.comboGauge + 60);
        break;
      case 'sao_ready':
        this.recomputeMods();
        this.hp = Math.min(this.maxHp, this.hp + 40);
        break;
      case 'final_battle': {
        this.recomputeMods();
        this.hp = this.maxHp;
        this.campEvent = null;
        this.bridgeClearCampAndStart();
        return;
      }
    }
    this.recomputeMods();
    this.campEvent = null;
    this.openShop();
  }

  private bridgeClearCampAndStart() {
    bridge.notify({ campEvent: null, banner: null, bark: null });
    this.startAct(this.pendingNextActIndex);
  }

  private openShop() {
    const avail = RELICS.filter((r) => (this.relicLevels[r.id] || 0) < r.maxLevel);
    for (let i = avail.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [avail[i], avail[j]] = [avail[j], avail[i]];
    }
    // Guarantee lunar astrolabe & star eidolons stay visible until obtained
    const priority = avail.filter((r) => r.id === 'moon_wheel' || r.id === 'eidolon_seat');
    const rest = avail.filter((r) => r.id !== 'moon_wheel' && r.id !== 'eidolon_seat');
    const ordered = [...priority, ...rest].slice(0, 3);
    this.shopList = ordered.map((relic) => {
      const lv = this.relicLevels[relic.id] || 0;
      const cost = Math.round(relic.cost * (1 + lv * 0.45));
      return { relic, cost, sold: false };
    });
    this.phase = 'shop';
    this.audio.setMusic('field');
    bridge.notify({
      phase: 'shop',
      campEvent: null,
      shopItems: this.shopList.map((s) => ({ relic: s.relic, cost: s.cost, sold: s.sold })),
      shopHealCost: 35 + this.pendingNextActIndex * 12,
      shopHealAmount: 45,
      gold: Math.floor(this.gold),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      buffs: this.buildBuffList(),
    });
  }

  private buyRelicAt(idx: number) {
    if (this.phase !== 'shop') return;
    const item = this.shopList[idx];
    if (!item || item.sold || this.gold < item.cost) { this.audio.sfx('ui'); return; }
    this.gold -= item.cost;
    item.sold = true;
    this.relicLevels[item.relic.id] = (this.relicLevels[item.relic.id] || 0) + 1;
    this.recomputeMods();
    if (item.relic.id === 'pot') this.hp = Math.min(this.maxHp, this.hp + 35);
    this.audio.sfx('chest');
    bridge.notify({
      shopItems: this.shopList.map((s) => ({ relic: s.relic, cost: s.cost, sold: s.sold })),
      gold: Math.floor(this.gold), hp: Math.round(this.hp), maxHp: this.maxHp, buffs: this.buildBuffList(),
    });
  }

  private buyShopHeal() {
    if (this.phase !== 'shop' || this.hp >= this.maxHp) return;
    const cost = 35 + this.pendingNextActIndex * 12;
    if (this.gold < cost) return;
    this.gold -= cost;
    this.hp = Math.min(this.maxHp, this.hp + 45);
    this.audio.sfx('levelup');
    bridge.notify({ gold: Math.floor(this.gold), hp: Math.round(this.hp) });
  }

  private leaveShop() {
    if (this.phase !== 'shop') return;
    this.audio.sfx('ui');
    this.startAct(this.pendingNextActIndex);
  }

  private advanceStory() {
    if (this.phase !== 'cutscene') return;
    const slide = this.storyQueue[this.storyIdx];
    if (!slide) return;
    if (this.storyLineIdx < slide.lines.length - 1) {
      this.storyLineIdx++;
      this.audio.sfx('ui');
      bridge.notify({ storyLineIdx: this.storyLineIdx });
      return;
    }
    if (this.storyIdx < this.storyQueue.length - 1) {
      this.storyIdx++;
      this.storyLineIdx = 0;
      this.audio.sfx('flip' in this.audio ? 'ui' : 'ui');
      bridge.notify({ storyIndex: this.storyIdx, storyLineIdx: 0 });
      return;
    }
    // Finished slide deck
    if (this.storyCtx === 'sao_start') {
      this.runMode = 'sao';
      this.resetRunStats();
      this.startAct(0);
      return;
    }
    if (this.storyCtx === 'prologue') {
      bridge.actions.startStory(this.difficulty, this.runMode);
    } else {
      this.phase = 'victory';
      const stats = this.buildStats(true);
      bridge.notify({
        phase: 'victory', storySlides: [], victoryStats: stats, banner: null, bark: null,
        hp: Math.round(this.hp), bossActive: false,
      });
    }
  }

  private retryCurrentActSafe() {
    this.hp = this.maxHp;
    this.resonance = Math.max(this.resonance, 40);
    this.startAct(this.actIndex);
  }

  private pauseGame() {
    if (this.phase !== 'playing') return;
    this.prevPhaseBeforePause = 'playing';
    this.phase = 'paused';
    this.audio.sfx('ui');
    bridge.notify({ phase: 'paused' });
  }

  private resumeGame() {
    if (this.phase !== 'paused') return;
    this.phase = this.prevPhaseBeforePause;
    this.justPressed.clear();
    this.audio.sfx('ui');
    bridge.notify({ phase: this.phase });
  }

  private showBanner(title: string, sub: string, color: string) {
    this.bannerTimer = 4.2;
    bridge.notify({ banner: { title, sub, color } }, true);
  }

  private spawnBark(witch: string, text: string) {
    this.barkTimer = 4.0;
    bridge.notify({ bark: { witch, text } }, true);
  }

  private randomActiveEnemy(): Enemy | null {
    const actives: Enemy[] = [];
    for (const e of this.enemies) if (e.active) actives.push(e);
    if (!actives.length) return null;
    return actives[Math.floor(this.rng() * actives.length)];
  }

  private nearestEnemyTo(x: number, y: number, maxD: number): Enemy | null {
    let best: Enemy | null = null;
    let bd = maxD;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private nearestEnemyExcept(x: number, y: number, maxD: number, exclude: number[]): Enemy | null {
    let best: Enemy | null = null;
    let bd = maxD;
    for (const e of this.enemies) {
      if (!e.active || exclude.indexOf(e.uid) !== -1) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  private spawnZone(x: number, y: number, r: number, dur: number, kind: ZoneHazard['kind']) {
    for (const z of this.zones) {
      if (z.active) continue;
      z.active = true; z.x = Phaser.Math.Clamp(x, 60, WORLD_W - 60); z.y = Phaser.Math.Clamp(y, 60, WORLD_H - 60);
      z.r = r; z.t = 0; z.maxT = dur; z.kind = kind;
      return;
    }
  }

  // ---------------- Particles, Floating Text & Visuals ----------------

  private spawnParticle(x: number, y: number, vx: number, vy: number, life: number, scale: number, tint: number, gravity = 0) {
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.active) continue;
      p.active = true; p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.life = life; p.maxLife = life; p.scale = scale; p.gravity = gravity;
      p.sprite.setPosition(x, y).setScale(scale).setTint(tint).setAlpha(0.95).setVisible(true);
      return;
    }
  }

  private burstParticles(x: number, y: number, count: number, tint: number, speed: number, scale: number) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const sp = speed * (0.3 + this.rng() * 0.7);
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, 0.35 + this.rng() * 0.4, scale * (0.6 + this.rng() * 0.6), tint, 60);
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.parts) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sprite.setVisible(false); continue; }
      p.vy += p.gravity * dt;
      p.vx *= 1 - dt * 2.5; p.vy *= 1 - dt * 1.4;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const t = p.life / p.maxLife;
      p.sprite.setPosition(p.x, p.y).setAlpha(t * 0.9).setScale(p.scale * (0.4 + t * 0.6));
    }
  }

  private spawnText(x: number, y: number, str: string, color: string, size = 20) {
    for (const t of this.textPool) {
      if (t.active) continue;
      t.active = true; t.life = 0.7;
      t.obj.setText(str).setColor(color).setFontSize(size).setPosition(x, y).setAlpha(1).setVisible(true);
      return;
    }
  }

  private updateTexts(dt: number) {
    for (const t of this.textPool) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) { t.active = false; t.obj.setVisible(false); continue; }
      t.obj.y -= dt * 58;
      t.obj.setAlpha(Math.min(1, t.life * 2.2));
    }
  }

  private updateVisuals(aim: number, mx: number, my: number) {
    const bobA = Math.sin(this.elapsedVisual * 5) * 3;
    const bobB = Math.cos(this.elapsedVisual * 4.5) * 3.5;
    this.activeSprite.setPosition(this.px, this.py + bobA).setFlipX(Math.cos(aim) < 0).setDepth(Math.round(this.py) + 2);
    const compTex = this.activeWitch === 'elaina' ? 'spr_frieren' : 'spr_elaina';
    if (this.compSprite.texture.key !== compTex) this.compSprite.setTexture(compTex);
    this.compSprite.setPosition(this.compX, this.compY + bobB).setScale(0.48).setDepth(Math.round(this.compY));

    this.activeHalo.setPosition(this.px, this.py + 8).setTint(this.activeWitch === 'elaina' ? 0xd69900 : 0x38bdf8)
      .setAlpha(0.3 + 0.08 * Math.sin(this.elapsedVisual * 6)).setScale(1.65);
    this.compHalo.setPosition(this.compX, this.compY + 8).setTint(this.activeWitch === 'elaina' ? 0x38bdf8 : 0xd69900).setAlpha(0.2).setScale(1.35);

    this.activeSprite.setAlpha(this.invulnT > 0 && this.dashT <= 0 ? (Math.floor(this.elapsedVisual * 20) % 2 === 0 ? 0.5 : 1) : 1);

    // Whirlwind visual
    if (this.comboT > 0 && this.comboT < 1.15) {
      const pullX = Phaser.Math.Clamp(this.comboOriginX + Math.cos(this.comboLockAngle) * 185, 100, WORLD_W - 100);
      const pullY = Phaser.Math.Clamp(this.comboOriginY + Math.sin(this.comboLockAngle) * 185, 100, WORLD_H - 100);
      this.whirlGfx.setVisible(true).setPosition(pullX, pullY).setRotation(-this.elapsedVisual * 9).setScale(1.45).setTint(0xf0b929).setAlpha(0.85);
    } else {
      this.whirlGfx.setVisible(this.whirlT > 0);
    }
    if (!(this.comboT > 0 && this.comboT < 1.15) && this.whirlT > 0) {
      this.whirlGfx.setPosition(this.px, this.py).setRotation(this.elapsedVisual * 5).setScale(0.66 + Math.sin(this.elapsedVisual * 14) * 0.04).setTint(0xf0b929).setAlpha(0.85);
    }

    // Ult magic circles
    this.circleGfx.setVisible(this.ultT > 0);
    if (this.ultT > 0) {
      this.circleGfx.setPosition(this.px, this.py).setRotation(-this.elapsedVisual * 2).setScale(1.35).setTint(0x5eead4).setAlpha(0.75);
    }

    // Barrier shield
    this.barrierSprite.setVisible(this.barrierT > 0);
    if (this.barrierT > 0) {
      this.barrierSprite.setPosition(this.px, this.py - 10).setRotation(this.elapsedVisual * 0.8).setScale(0.92).setTint(0x5eead4).setAlpha(0.78);
    }

    // Finale circle under Frieren
    this.auraPlayerCircle.setVisible(this.finaleActive);
    if (this.finaleActive) {
      this.auraPlayerCircle.setPosition(this.px, this.py + 8).setRotation(this.elapsedVisual * 1.6).setScale(0.95).setTint(0x5eead4).setAlpha(0.7);
    }

    // NPC assist sprites
    if (this.fernWavesLeft > 0 || this.npcShowT > 0) {
      this.npcSprite.setTexture('npc_fern').setVisible(true).setPosition(this.px + 58, this.py - 26).setFlipX(false).setDepth(Math.round(this.py) + 1);
    } else if (this.sayaFlyT > 0) {
      this.sayaFlyT -= BUDGET.fixedStep;
      const p = 1 - Math.max(0, this.sayaFlyT) / 2.2;
      const sx = this.px - 480 + p * 960;
      const sy = this.py - 170 + Math.sin(p * Math.PI) * -40;
      this.npcSprite.setTexture('npc_saya').setVisible(true).setPosition(sx, sy).setFlipX(false).setDepth(Math.round(sy));
      if (Math.floor(this.elapsedVisual * 20) % 3 === 0) this.spawnParticle(sx, sy + 10, -60, 0, 0.35, 0.4, 0x64748b);
      if (this.sayaFlyT <= 0) this.npcSprite.setVisible(false);
    } else {
      this.npcSprite.setVisible(false);
    }
  }

  private drawWorldOverlays() {
    const g = this.worldGfx;
    const bars = this.barsGfx;
    g.clear();
    bars.clear();

    // Enemy telegraph dashes
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.kind === 'skeleton' && e.state === 1) {
        g.lineStyle(4, 0xef4444, 0.45 + Math.sin(this.elapsedVisual * 30) * 0.2);
        g.lineBetween(e.x, e.y, e.x + e.tx * 290, e.y + e.ty * 290);
      }
      if (e.kind === 'general' && e.state === 1) {
        g.lineStyle(44, 0xef4444, 0.2);
        g.lineBetween(e.x, e.y, e.x + e.tx * 420, e.y + e.ty * 420);
        g.lineStyle(3, 0xfef2f2, 0.65);
        g.lineBetween(e.x, e.y, e.x + e.tx * 420, e.y + e.ty * 420);
      }
      if (e.kind === 'mimicKing' && e.state === 3) {
        g.fillStyle(0xef4444, 0.14);
        g.fillCircle(e.tx, e.ty, 165);
        g.lineStyle(3, 0xf59e0b, 0.7);
        g.strokeCircle(e.tx, e.ty, 165);
      }

      // HP bars for non-boss damaged enemies
      if (!e.isBoss && e.hp < e.maxHp && !(e.kind === 'mimic' && e.state === 0)) {
        const w = 42, h = 5;
        const x = e.x - w / 2, y = e.y - e.r - 20;
        bars.fillStyle(0x0f172a, 0.8);
        bars.fillRect(x - 1, y - 1, w + 2, h + 2);
        bars.fillStyle(0xf43f5e, 0.95);
        bars.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), h);
      }
      // Mimic reveal marker (Frieren passive)
      if (e.kind === 'mimic' && e.state === 0 && (this.activeWitch === 'frieren' || this.mods.mimicSafe)) {
        bars.fillStyle(0xe879f9, 0.85);
        bars.fillCircle(e.x, e.y - 42, 5);
      }
    }

    // Chest mimic indicator for Frieren passive
    for (const c of this.chests) {
      if (!c.active || !c.isMimic || !c.reveal) continue;
      bars.fillStyle(0xe879f9, 0.9);
      bars.fillCircle(c.x, c.y - 40, 5 + Math.sin(this.elapsedVisual * 8) * 1.5);
    }

    // Element aura dots, boss poise / BREAK bars & bullet elemental coronas
    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.elemAura) {
        bars.fillStyle(0x0b0f18, 0.85);
        bars.fillCircle(e.x, e.y - e.r - (e.isBoss ? 32 : 31), 6.5);
        bars.fillStyle(ELEMENTS[e.elemAura].hex, 1);
        bars.fillCircle(e.x, e.y - e.r - (e.isBoss ? 32 : 31), 4.8);
      }
      if (e.isBoss && e.kind !== 'aura') {
        const pw = 130, px0 = e.x - pw / 2, py0 = e.y - e.r - 46;
        bars.fillStyle(0x0b0f18, 0.85);
        bars.fillRect(px0 - 1, py0 - 1, pw + 2, 7);
        if (this.bossBrokenT > 0) {
          bars.fillStyle(0xfde047, 0.95);
          bars.fillRect(px0, py0, pw, 5);
        } else {
          bars.fillStyle(0xf59e0b, 0.95);
          bars.fillRect(px0, py0, pw * Math.max(0, this.bossPoise / 100), 5);
        }
      }
    }
    for (const b of this.pPool) {
      if (!b.active || !b.elem || b.elem === 'anemo') continue;
      g.fillStyle(ELEMENTS[b.elem].hex, 0.34);
      g.fillCircle(b.x, b.y, b.r + 4);
    }
    for (const eb of this.elemBursts) {
      const p = 1 - Math.max(0, eb.life) / eb.maxLife;
      g.lineStyle(4, eb.color, Math.max(0, (1 - p) * 0.85));
      g.strokeCircle(eb.x, eb.y, eb.r * (0.25 + p * 0.9));
    }
    for (const ln of this.elemLines) {
      const a = Math.max(0, ln.life / ln.maxLife);
      g.lineStyle(5, ln.color, 0.35 * a);
      g.beginPath();
      g.moveTo(ln.x1, ln.y1);
      for (let s = 1; s < 5; s++) {
        const t = s / 5;
        const off = Math.sin(this.elapsedVisual * 95 + s * 2.7 + ln.x1) * 16;
        g.lineTo(ln.x1 + (ln.x2 - ln.x1) * t + off * 0.5, ln.y1 + (ln.y2 - ln.y1) * t - off * 0.5);
      }
      g.lineTo(ln.x2, ln.y2);
      g.strokePath();
      g.lineStyle(2, 0xffffff, 0.9 * a);
      g.strokePath();
    }

    // Zones: Aura golden rings & Ult meteors
    for (const z of this.zones) {
      if (!z.active) continue;
      const p = Math.min(1, z.t / z.maxT);
      if (z.kind === 'meteor') {
        g.fillStyle(0xf0b929, 0.12 + p * 0.2);
        g.fillCircle(z.x, z.y, z.r);
        g.lineStyle(3, 0xf0b929, 0.85);
        g.strokeCircle(z.x, z.y, z.r * (1 - p * 0.55));
        g.strokeCircle(z.x, z.y, z.r);
      } else {
        g.fillStyle(0xe879f9, 0.1 + p * 0.28);
        g.fillCircle(z.x, z.y, z.r);
        g.lineStyle(3, 0xf5c542, 0.65 + p * 0.3);
        g.strokeCircle(z.x, z.y, z.r);
        g.lineStyle(2, 0xffffff, 0.6);
        g.strokeCircle(z.x, z.y, z.r * p);
      }
    }

    // SAO slash arcs & rapier streaks (life decays in updateSaoAssists by sim dt)
    for (const m of this.slashMarks) {
      if (!m.active) continue;
      const t = Math.max(0, m.life / m.maxLife);
      if (m.len && m.len > 0) {
        const ex = m.x + Math.cos(m.angle) * m.len, ey = m.y + Math.sin(m.angle) * m.len;
        g.lineStyle(m.width * t + 10, m.color, 0.24 * t);
        g.lineBetween(m.x, m.y, ex, ey);
        g.lineStyle(m.width * t + 3, m.color, 0.78 * t);
        g.lineBetween(m.x, m.y, ex, ey);
        g.lineStyle(Math.max(2, m.width * 0.36) * t, 0xffffff, 0.96 * t);
        g.lineBetween(m.x, m.y, ex, ey);
        g.fillStyle(0xffffff, 0.9 * t);
        g.fillCircle(ex, ey, Math.max(2, m.width * 0.45 * t));
      } else {
        g.lineStyle(m.width * t + 6, m.color, 0.3 * t);
        g.beginPath(); g.arc(m.x, m.y, m.radius, m.angle - m.arc / 2, m.angle + m.arc / 2); g.strokePath();
        g.lineStyle(m.width * 0.55 * t + 2, m.color, 0.85 * t);
        g.beginPath(); g.arc(m.x, m.y, m.radius, m.angle - m.arc / 2, m.angle + m.arc / 2); g.strokePath();
        g.lineStyle(Math.max(2, m.width * 0.24) * t + 1, 0xffffff, 0.96 * t);
        g.beginPath(); g.arc(m.x, m.y, m.radius, m.angle - m.arc / 2, m.angle + m.arc / 2); g.strokePath();
      }
    }

    // Heathcliff cross judgement telegraphs
    for (const z of this.crossZones) {
      if (!z.active) continue;
      const p = Math.min(1, z.t / z.maxT);
      for (const ang of [z.angle, z.angle + Math.PI / 2]) {
        const ex = Math.cos(ang) * 290, ey = Math.sin(ang) * 290;
        g.lineStyle(96, 0xf59e0b, 0.1 + p * 0.22);
        g.lineBetween(z.x - ex, z.y - ey, z.x + ex, z.y + ey);
        g.lineStyle(3, 0xfef3c7, 0.75);
        g.lineBetween(z.x - ex, z.y - ey, z.x + ex, z.y + ey);
      }
      g.lineStyle(3, 0xffffff, 0.8);
      g.strokeCircle(z.x, z.y, 30 * (1 - p) + 12);
    }

    // Heathcliff golden cross shield
    if (this.heathBlockT > 0 && this.bossRef && this.bossRef.active) {
      const b = this.bossRef;
      g.fillStyle(0xfbbf24, 0.14);
      g.fillCircle(b.x, b.y - 10, b.r + 34);
      g.lineStyle(3, 0xfde047, 0.85);
      g.strokeCircle(b.x, b.y - 10, b.r + 34);
      g.lineStyle(9, 0xfde047, 0.8);
      g.lineBetween(b.x - 22, b.y - 10, b.x + 22, b.y - 10);
      g.lineBetween(b.x, b.y - 32, b.x, b.y + 12);
    }

    // Combo stage 1: giant wind vortex spiral arms
    if (this.comboT > 0 && this.comboT < 1.15) {
      const pullX = Phaser.Math.Clamp(this.comboOriginX + Math.cos(this.comboLockAngle) * 185, 100, WORLD_W - 100);
      const pullY = Phaser.Math.Clamp(this.comboOriginY + Math.sin(this.comboLockAngle) * 185, 100, WORLD_H - 100);
      const baseA = this.elapsedVisual * 12;
      for (let arm = 0; arm < 8; arm++) {
        const a0 = baseA + (arm / 8) * Math.PI * 2;
        g.lineStyle(5, arm % 2 ? 0xf0b929 : 0xc084fc, 0.55);
        g.beginPath();
        for (let k = 0; k <= 18; k++) {
          const t = k / 18;
          const r = 24 + t * 300;
          const a = a0 + t * 2.8;
          const px = pullX + Math.cos(a) * r, py = pullY + Math.sin(a) * r;
          if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.strokePath();
      }
      g.lineStyle(4, 0xffffff, 0.85);
      g.strokeCircle(pullX, pullY, 36 + Math.sin(this.elapsedVisual * 30) * 8);
    }

    // Combo stage 2: targeting line before firing
    if (this.comboStage === 2 && !this.comboFired) {
      const a = this.comboLockAngle;
      const ex = this.comboOriginX + Math.cos(a) * 2600, ey = this.comboOriginY + Math.sin(a) * 2600;
      const pulse = 0.5 + 0.4 * Math.sin(this.elapsedVisual * 28);
      g.lineStyle(22, 0x38bdf8, 0.14 + pulse * 0.12);
      g.lineBetween(this.comboOriginX, this.comboOriginY, ex, ey);
      g.lineStyle(3, 0x5eead4, 0.85);
      g.lineBetween(this.comboOriginX, this.comboOriginY, ex, ey);
      // Target reticles on enemies along line
      for (const e of this.enemies) {
        if (!e.active) continue;
        const dx = e.x - this.comboOriginX, dy = e.y - this.comboOriginY;
        const proj = dx * Math.cos(a) + dy * Math.sin(a);
        const perp = Math.abs(dx * Math.sin(a) - dy * Math.cos(a));
        if (proj > 0 && perp < 120) {
          g.lineStyle(2.5, 0x5eead4, 0.42);
          g.strokeCircle(e.x, e.y, e.r + 14);
        }
      }
    }

    // Combo fired: massive Zoltraak extinction beam
    if (this.comboBeamT > 0) {
      const a = this.comboBeamT / 1.05;
      const fade = Math.min(1, a * 2.4);
      const x0 = this.comboOriginX + Math.cos(this.comboLockAngle) * 18, y0 = this.comboOriginY + Math.sin(this.comboLockAngle) * 18;
      const x1 = this.comboOriginX + Math.cos(this.comboLockAngle) * 2800, y1 = this.comboOriginY + Math.sin(this.comboLockAngle) * 2800;
      g.lineStyle(170 * fade, 0x0ea5e9, 0.16 * a);
      g.lineBetween(x0, y0, x1, y1);
      g.lineStyle(110 * fade, 0x5eead4, 0.42 * fade);
      g.lineBetween(x0, y0, x1, y1);
      g.lineStyle(58 * fade, 0x99f6e4, 0.75 * fade);
      g.lineBetween(x0, y0, x1, y1);
      g.lineStyle(24 * fade + 4, 0xffffff, 0.98 * fade);
      g.lineBetween(x0, y0, x1, y1);
    }

    // Finale beam & golden scale pressure ring around Aura
    if (this.finaleActive && this.bossRef) {
      const b = this.bossRef;
      g.lineStyle(22, 0x38bdf8, 0.16);
      g.strokeCircle(b.x, b.y, 95 + Math.sin(this.elapsedVisual * 6) * 12);
      if (this.finaleHolding || this.heldCodes.has('KeyE')) {
        g.lineStyle(12, 0x5eead4, 0.38);
        g.lineBetween(this.px, this.py - 14, b.x, b.y);
        g.lineStyle(4, 0xffffff, 0.95);
        g.lineBetween(this.px, this.py - 14, b.x, b.y);
        g.lineStyle(3, 0xf0b929, 0.85);
        g.strokeCircle(this.px, this.py - 14, 36 + Math.sin(this.elapsedVisual * 24) * 8);
      }
    }

    // Crosshair (only desktop pointer; on touch show aim line hint instead)
    this.crosshair.clear();
    if (!this.touchMode) {
      const ptr = this.input.activePointer;
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      const col = this.activeWitch === 'elaina' ? 0xf0b929 : 0x5eead4;
      this.crosshair.lineStyle(2, col, 0.85);
      this.crosshair.strokeCircle(wp.x, wp.y, 13);
      this.crosshair.fillStyle(0xffffff, 0.95);
      this.crosshair.fillCircle(wp.x, wp.y, 2.4);
      this.crosshair.lineBetween(wp.x - 19, wp.y, wp.x - 9, wp.y);
      this.crosshair.lineBetween(wp.x + 9, wp.y, wp.x + 19, wp.y);
      this.crosshair.lineBetween(wp.x, wp.y - 19, wp.x, wp.y - 9);
      this.crosshair.lineBetween(wp.x, wp.y + 9, wp.x, wp.y + 19);
    } else {
      // Draw subtle aim tick toward current aim
      g.lineStyle(2, this.activeWitch === 'elaina' ? 0xf0b929 : 0x5eead4, 0.35);
      g.lineBetween(this.px, this.py - 10, this.px + Math.cos(this.faceAngle) * 90, this.py - 10 + Math.sin(this.faceAngle) * 90);
    }
  }

  // ---------------- Combo Ultimate & SAO Assist Methods ----------------

  private gainCombo(amount: number) {
    if (this.comboT > 0 || this.finaleActive) return;
    const before = this.comboGauge;
    this.comboGauge = Math.min(100, this.comboGauge + amount * this.mods.comboGain);
    if (before < 100 && this.comboGauge >= 100 && !this.comboAnnounced) {
      this.comboAnnounced = true;
      this.audio.sfx('system');
      this.spawnBark('frieren', '魔力回路已经同频了——按 C 或者一起按 Q+E，来一次漂亮的合击吧。');
      this.showBanner('合体奥义已就绪！', '按【C】或【Q+E】释放「灰星终结 · 极天一线」', '#5eead4');
    }
  }

  private bumpHitCounter(n: number, label: string) {
    this.hitCount += n;
    this.hitTimer = 1.7;
    this.hitLabel = label;
  }

  private spawnSlashArc(x: number, y: number, angle: number, radius: number, arc: number, width: number, color: number, life = 0.22, len?: number) {
    for (const m of this.slashMarks) {
      if (m.active) continue;
      m.active = true; m.x = x; m.y = y; m.angle = angle; m.radius = radius; m.arc = arc; m.width = width; m.color = color; m.life = life; m.maxLife = life; m.len = len || 0;
      return;
    }
  }

  private pickAssistAnchor(range = 420): { x: number; y: number } {
    if (this.bossRef && this.bossRef.active) {
      const d = Math.hypot(this.bossRef.x - this.px, this.bossRef.y - this.py);
      if (d < 720) return { x: this.bossRef.x, y: this.bossRef.y };
    }
    let best: Enemy | null = null;
    let bd = range + 160;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) return { x: best.x, y: best.y };
    return { x: Phaser.Math.Clamp(this.px + Math.cos(this.faceAngle) * range, 100, WORLD_W - 100), y: Phaser.Math.Clamp(this.py + Math.sin(this.faceAngle) * range, 100, WORLD_H - 100) };
  }

  private castKirito() {
    if (this.phase !== 'playing' || this.kiritoCd > 0) return;
    this.kiritoCd = 22 * this.mods.assistCooldown * (this.saoAssistMult || 1);
    const a = this.pickAssistAnchor(360);
    this.kiritoCx = Phaser.Math.Clamp(a.x, 120, WORLD_W - 120);
    this.kiritoCy = Phaser.Math.Clamp(a.y, 120, WORLD_H - 120);
    this.kiritoT = 1.48;
    this.kiritoTickT = 0;
    this.kiritoAngle = 0;
    this.audio.sfx('system');
    this.spawnBark('kirito', '接下来交给我——星爆气流斩（Starburst Stream）！');
    this.burstParticles(this.kiritoCx, this.kiritoCy, 26, 0x7dd3fc, 260, 0.7);
    this.kiritoSprite.setPosition(this.kiritoCx, this.kiritoCy).setVisible(true);
    this.syncHud(true);
  }

  private castAsuna() {
    if (this.phase !== 'playing' || this.asunaCd > 0) return;
    this.asunaCd = 25 * this.mods.assistCooldown * (this.saoAssistMult || 1);
    const a = this.pickAssistAnchor(340);
    this.asunaCx = Phaser.Math.Clamp(a.x, 120, WORLD_W - 120);
    this.asunaCy = Phaser.Math.Clamp(a.y, 120, WORLD_H - 120);
    this.asunaT = 1.06;
    this.asunaTickT = 0;
    this.asunaHits = 0;
    this.asunaFinisherDone = false;
    this.audio.sfx('system');
    this.spawnBark('asuna', '别眨眼哦——这可是我的全力连击，圣母圣咏！');
    this.asunaSprite.setPosition(this.asunaCx, this.asunaCy).setVisible(true);
    this.syncHud(true);
  }

  private updateSaoAssists(dt: number) {
    for (const m of this.slashMarks) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) m.active = false;
    }

    // Kirito: Starburst Stream 16 rapid cross slashes
    if (this.kiritoT > 0) {
      this.kiritoT -= dt;
      this.kiritoTickT -= dt;
      if (this.kiritoTickT <= 0 && this.kiritoT > 0) {
        this.kiritoTickT = 0.088;
        this.kiritoAngle += 2.28;
        const kx = Phaser.Math.Clamp(this.kiritoCx + Math.cos(this.kiritoAngle) * 108, 70, WORLD_W - 70);
        const ky = Phaser.Math.Clamp(this.kiritoCy + Math.sin(this.kiritoAngle) * 82, 70, WORLD_H - 70);
        const pkx = this.kiritoSprite.x, pky = this.kiritoSprite.y;
        this.kiritoSprite.setPosition(kx, ky).setFlipX(Math.cos(this.kiritoAngle) < 0).setDepth(Math.round(ky) + 6);
        // High-speed movement streak between teleport positions
        const moveD = Math.hypot(kx - pkx, ky - pky);
        if (moveD > 12) this.spawnSlashArc(pkx, pky, Math.atan2(ky - pky, kx - pkx), 0, 0, 7, 0x7dd3fc, 0.2, moveD);
        const slashA = this.elapsedVisual * 11.3;
        this.spawnSlashArc(kx, ky, slashA, 106, 1.9, 15, 0x38bdf8, 0.28);
        this.spawnSlashArc(kx, ky, slashA + Math.PI / 2, 106, 1.9, 12, 0xbae6fd, 0.26);
        this.audio.sfx('slash');
        const power = this.effPower();
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (Math.hypot(e.x - kx, e.y - ky) < e.r + 130) {
            this.damageEnemy(e, (e.isBoss ? 30 : 24) * power, true, e.x, e.y, true);
          }
        }
        this.bumpHitCounter(1, '星爆气流斩');
        if (this.phase !== 'playing') { this.kiritoT = 0; this.kiritoSprite.setVisible(false); return; }
      }
      if (this.kiritoT <= 0) {
        this.kiritoSprite.setVisible(false);
        // Final Starburst cross cleave
        this.audio.sfx('special');
        const kx0 = this.kiritoCx - Math.cos(0.78) * 190, ky0 = this.kiritoCy - Math.sin(0.78) * 190;
        const kx1 = this.kiritoCx - Math.cos(-0.78) * 190, ky1 = this.kiritoCy - Math.sin(-0.78) * 190;
        this.spawnSlashArc(kx0, ky0, 0.78, 0, 0, 26, 0x38bdf8, 0.38, 380);
        this.spawnSlashArc(kx1, ky1, -0.78, 0, 0, 26, 0x7dd3fc, 0.38, 380);
        this.spawnSlashArc(this.kiritoCx, this.kiritoCy, 0, 175, 2.4, 14, 0xbae6fd, 0.32);
        this.burstParticles(this.kiritoCx, this.kiritoCy, 32, 0x7dd3fc, 320, 0.85);
        this.cameras.main.shake(240, 0.009);
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - this.kiritoCx, e.y - this.kiritoCy) < e.r + 185) {
            this.damageEnemy(e, 52 * this.effPower(), true, e.x, e.y, true);
          }
        }
        this.bumpHitCounter(1, '星爆气流斩');
      }
    }

    // Asuna: Mother's Rosario 11 rapid thrusts + healing finale
    if (this.asunaT > 0) {
      this.asunaT -= dt;
      this.asunaTickT -= dt;
      if (this.asunaTickT <= 0 && this.asunaT > 0) {
        this.asunaTickT = 0.092;
        this.asunaHits++;
        const ax = Phaser.Math.Clamp(this.asunaCx + Math.sin(this.asunaHits * 1.85) * 145, 70, WORLD_W - 70);
        const ay = Phaser.Math.Clamp(this.asunaCy + Math.cos(this.asunaHits * 1.3) * 95, 70, WORLD_H - 70);
        this.asunaSprite.setPosition(ax, ay).setDepth(Math.round(ay) + 5);
        const aimA = Math.atan2(this.asunaCy - ay, this.asunaCx - ax);
        // Rapier thrust streak: crisp straight golden-rose lance beam
        const sx0 = ax - Math.cos(aimA) * 40, sy0 = ay - Math.sin(aimA) * 40;
        this.spawnSlashArc(sx0, sy0, aimA, 0, 0, 14, 0xf43f5e, 0.24, 175);
        this.spawnSlashArc(sx0, sy0, aimA, 0, 0, 6, 0xfde047, 0.22, 190);
        this.audio.sfx('slash');
        for (const e of this.enemies) {
          if (!e.active) continue;
          if (Math.hypot(e.x - ax, e.y - ay) < e.r + 122) {
            this.damageEnemy(e, (e.isBoss ? 27 : 22) * this.effPower(), true, e.x, e.y, true);
          }
        }
        this.bumpHitCounter(1, '圣母圣咏');
        if (this.phase !== 'playing') { this.asunaT = 0; this.asunaSprite.setVisible(false); return; }
      }
      if (this.asunaT <= 0 && !this.asunaFinisherDone) {
        this.asunaFinisherDone = true;
        this.asunaSprite.setVisible(false);
        this.audio.sfx('win');
        const ax0 = this.asunaCx - Math.cos(-0.62) * 195, ay0 = this.asunaCy - Math.sin(-0.62) * 195;
        const ax1 = this.asunaCx - Math.cos(-0.62 + Math.PI / 2) * 195, ay1 = this.asunaCy - Math.sin(-0.62 + Math.PI / 2) * 195;
        this.spawnSlashArc(ax0, ay0, -0.62, 0, 0, 22, 0xfde047, 0.46, 390);
        this.spawnSlashArc(ax1, ay1, -0.62 + Math.PI / 2, 0, 0, 22, 0xfbcfe8, 0.46, 390);
        this.spawnSlashArc(this.asunaCx, this.asunaCy, 0, 165, Math.PI * 2, 10, 0xfde047, 0.42);
        this.burstParticles(this.asunaCx, this.asunaCy, 36, 0xfbcfe8, 300, 0.8);
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - this.asunaCx, e.y - this.asunaCy) < e.r + 190) {
            this.damageEnemy(e, 58 * this.effPower(), true, e.x, e.y, true);
          }
        }
        // Party healing bonus
        this.hp = Math.min(this.maxHp, this.hp + 20);
        this.spawnText(this.px, this.py - 44, '+20 圣母的加护', '#86efac', 24);
        this.burstParticles(this.px, this.py, 22, 0x4ade80, 200, 0.65);
        this.bumpHitCounter(1, '圣母圣咏');
        this.syncHud(true);
      }
    }
  }

  private updateCrossZones(dt: number) {
    for (const z of this.crossZones) {
      if (!z.active) continue;
      z.t += dt;
      if (z.t >= z.maxT) {
        z.active = false;
        this.audio.sfx('slash');
        this.burstParticles(z.x, z.y, 30, 0xfbbf24, 320, 0.9);
        this.spawnSlashArc(z.x, z.y, z.angle, 260, 0.22, 26, 0xfbbf24, 0.3);
        this.spawnSlashArc(z.x, z.y, z.angle + Math.PI / 2, 260, 0.22, 26, 0xfbbf24, 0.3);
        // Check player against cross planes (length 560, half width 44)
        const dx = this.px - z.x, dy = this.py - z.y;
        const c1 = Math.abs(dx * Math.sin(z.angle) - dy * Math.cos(z.angle));
        const p1 = Math.abs(dx * Math.cos(z.angle) + dy * Math.sin(z.angle));
        const a2 = z.angle + Math.PI / 2;
        const c2 = Math.abs(dx * Math.sin(a2) - dy * Math.cos(a2));
        const p2 = Math.abs(dx * Math.cos(a2) + dy * Math.sin(a2));
        if ((c1 < 48 && p1 < 290) || (c2 < 48 && p2 < 290)) this.damagePlayer(22, '神圣剑·十字制裁');
      }
    }
  }

  // ---------------- Signature Combo: 灰星终结 · 极天一线 ----------------

  private triggerCombo() {
    if (this.phase !== 'playing' || this.finaleActive || this.comboT > 0 || this.comboGauge < 99.5) return;
    this.comboGauge = 0;
    this.comboAnnounced = false;
    this.comboT = 0.0001;
    this.comboTickAcc = 0;
    this.comboStage = 1;
    this.comboFired = false;
    this.comboOriginX = this.px;
    this.comboOriginY = this.py;

    // Initial lock angle toward boss or densest nearby cluster / aim
    const anchor = this.pickAssistAnchor(420);
    this.comboLockAngle = Math.atan2(anchor.y - this.py, anchor.x - this.px);
    this.invulnT = 3.2;

    this.audio.sfx('comboWind');
    this.audio.sfx('special');
    this.cameras.main.shake(360, 0.008);
    this.cameras.main.setZoom((this.scale.width < 760 ? 0.85 : 1) * 1.09);
    bridge.notify({
      cutin: {
        stage: 'elaina',
        title: '灰星终结 · 极天一线',
        sub: '第一式 · 灰之旋风聚灵',
        quote: '风啊，把路上的尘埃和敌人——统统都吹到我的魔法阵里来吧！',
        color: '#f0b929',
      },
      banner: null,
      comboGauge: 0,
    });
  }

  private updateComboCinematic(dt: number) {
    this.comboT += dt;
    this.invulnT = Math.max(this.invulnT, 0.3);

    // Stage 1 (0 ~ 1.15s): Elaina wind vortex pulls all enemies & vacuums enemy bullets
    if (this.comboT < 1.15) {
      const pullX = Phaser.Math.Clamp(this.comboOriginX + Math.cos(this.comboLockAngle) * 185, 100, WORLD_W - 100);
      const pullY = Phaser.Math.Clamp(this.comboOriginY + Math.sin(this.comboLockAngle) * 185, 100, WORLD_H - 100);
      for (const e of this.enemies) {
        if (!e.active) continue;
        const dx = pullX - e.x, dy = pullY - e.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (d < 980) {
          const speed = e.isBoss ? 68 : 520;
          const step = Math.min(d - 24, speed * dt);
          if (step > 0) { e.x += (dx / d) * step; e.y += (dy / d) * step; }
        }
      }
      // Suck enemy bullets harmlessly into the wind eye
      for (const b of this.ePool) {
        if (!b.active) continue;
        const dx = pullX - b.x, dy = pullY - b.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (d < 880) {
          b.x += (dx / d) * 920 * dt;
          b.y += (dy / d) * 920 * dt;
          if (d < 60) {
            b.active = false; b.sprite.setVisible(false);
            this.spawnParticle(pullX, pullY, (this.rng() - 0.5) * 260, (this.rng() - 0.5) * 260, 0.35, 0.55, 0xf0b929);
          }
        }
      }
      if (Math.floor(this.elapsedVisual * 45) % 2 === 0) {
        const a = this.elapsedVisual * 14 + this.rng() * 6;
        this.spawnParticle(pullX + Math.cos(a) * 220, pullY + Math.sin(a) * 220, -Math.sin(a) * 260, Math.cos(a) * 260, 0.5, 0.55, this.rng() > 0.4 ? 0xf0b929 : 0xc084fc);
      }
      return;
    }

    // Stage 2 (1.15 ~ 2.55s): Frieren single-point extreme pierce
    if (this.comboStage === 1) {
      this.comboStage = 2;
      this.audio.sfx('system');
      this.audio.sfx('shield');
      bridge.notify({
        cutin: {
          stage: 'frieren',
          title: '灰星终结 · 极天一线',
          sub: '第二式 · 杀人魔法「限定解除」',
          quote: '聚在一起了——那么，只需要一颗就够了。',
          color: '#5eead4',
        },
      }, true);
    }

    // Track boss for first 0.45s of lock, then lock angle solid for readable aim line
    if (this.comboT < 1.6 && this.bossRef && this.bossRef.active) {
      const targetA = Math.atan2(this.bossRef.y - this.comboOriginY, this.bossRef.x - this.comboOriginX);
      let diff = targetA - this.comboLockAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.comboLockAngle += diff * Math.min(1, dt * 8);
    }

    // Fire at t = 2.05s
    if (!this.comboFired && this.comboT >= 2.05) {
      this.comboFired = true;
      this.comboBeamT = 1.05;
      this.audio.sfx('comboFire');
      this.flashOverlay.setFillStyle(0xdff9ff, 1);
      this.flashOverlay.setAlpha(0.8);
      this.tweens.add({ targets: this.flashOverlay, alpha: 0, duration: 700 });
      this.cameras.main.shake(950, 0.024);
      this.hitStopT = 0.12;
      this.applyComboBeamDamage();
      this.applyComboBeamDamage();
      // Clear wind-eye bullets totally
      for (const b of this.ePool) { b.active = false; b.sprite.setVisible(false); }
    }

    // Secondary damage pulses while beam is burning through
    if (this.comboFired && this.comboT < 2.55) {
      this.comboTickAcc += dt;
      if (this.comboTickAcc >= 0.14) {
        this.comboTickAcc = 0;
        this.applyComboBeamDamage();
        if (this.phase !== 'playing') return;
      }
    }

    if (this.comboT >= 2.55) {
      bridge.notify({ cutin: null }, true);
    }

    if (this.comboT >= 2.95) {
      // End cinematic, grant brief 「余波」 speed boost via dash reset & special haste
      this.comboT = 0;
      this.comboStage = 0;
      this.comboTickAcc = 0;
      this.dashCd = 0;
      this.specialCd = 0;
      this.invulnT = Math.max(this.invulnT, 1.0);
      this.cameras.main.setZoom(this.scale.width < 760 ? 0.85 : 1);
      this.spawnBark('elaina', '哼哼，风与杀人魔法的合奏——这一页一定要画进日记首页！');
      this.syncHud(true);
    }
  }

  private applyComboBeamDamage() {
    const a = this.comboLockAngle;
    const ux = Math.cos(a), uy = Math.sin(a);
    const ox = this.comboOriginX, oy = this.comboOriginY;
    const power = this.effPower();
    let hits = 0;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const dx = e.x - ox, dy = e.y - oy;
      const proj = dx * ux + dy * uy;
      if (proj < -50 || proj > 2600) continue;
      const perp = Math.abs(dx * uy - dy * ux);
      if (perp < 78 + e.r) {
        this.damageEnemy(e, (e.isBoss ? 46 : 38) * power, true, e.x, e.y, true);
        this.burstParticles(e.x, e.y, 10, this.rng() > 0.5 ? 0x5eead4 : 0xf0b929, 240, 0.75);
        hits++;
      }
    }
    if (hits > 0) this.bumpHitCounter(hits, '极天一线');
  }

  // ---------------- HUD Sync ----------------

  private cycleElement(target?: ElementId) {
    const idx = target
      ? ELEMENT_ORDER.indexOf(target)
      : (ELEMENT_ORDER.indexOf(this.elemInfusion) + 1) % ELEMENT_ORDER.length;
    this.elemInfusion = idx >= 0 ? ELEMENT_ORDER[idx] : 'anemo';
    this.audio.sfx('ui');
    const info = ELEMENTS[this.elemInfusion];
    this.spawnText(this.px, this.py - 64, `附魔 · ${info.name}`, info.color, 22);
    this.burstParticles(this.px, this.py, 12, info.hex, 150, 0.45);
    this.syncHud(true);
  }

  private elemDirectDamage(t: Enemy, dmg: number, hex: number) {
    if (!t.active || t.hp <= 0 || this.phase !== 'playing') return;
    const scaled = dmg * (t.shredT && t.shredT > 0 ? 1.25 : 1) * (t.isBoss && this.bossBrokenT > 0 ? 1.3 : 1);
    t.hp -= scaled;
    t.flashT = 0.06;
    const col = '#' + hex.toString(16).padStart(6, '0');
    if (!t.isBoss || scaled >= 40) this.spawnText(t.x + (this.rng() - 0.5) * 18, t.y - t.r - 16, `${Math.round(scaled)}`, col, 18);
    if (t.hp <= 0) this.killEnemy(t);
  }

  private damageBossPoise(e: Enemy, amount: number) {
    if (!e.isBoss || !e.active || this.bossBrokenT > 0 || this.poiseCd > 0) return;
    this.bossPoise -= amount;
    if (this.bossPoise <= 0) {
      this.bossPoise = 100;
      this.bossBrokenT = 4.5;
      this.poiseCd = 6.5;
      e.slowT = Math.max(e.slowT, 4.5);
      this.showBanner('弱点击破 · BREAK！', '首领韧性崩溃：瘫痪 4.5 秒，承受伤害提升 30%！', '#f0b929');
      this.spawnText(e.x, e.y - e.r - 30, 'BREAK！', '#fde047', 34);
      this.audio.sfx('break');
      this.burstParticles(e.x, e.y, 40, 0xfde047, 320, 0.9);
    }
  }

  private applyElementHit(e: Enemy, incoming: ElementId): number {
    if (!e.active || this.phase !== 'playing') return 1;
    const r = reactionBetween(e.elemAura, incoming, {
      lunar: this.lunarActive,
      quicken: (e.quickenT || 0) > 0,
      frozen: (e.freezeT || 0) > 0,
    });
    if (!r) {
      if (incoming !== 'anemo' && incoming !== 'geo') {
        e.elemAura = incoming;
        e.auraT = 4.5;
      }
      return 1;
    }

    this.reactionCount++;
    this.lastReaction = r.name;
    const emMul = emBoost(r.kind, this.elemMastery);
    const scaleDmg = (coef: number) => coef * (0.75 + this.mods.power * 0.25) * emMul * this.elemReactMult;
    this.elemBursts.push({ x: e.x, y: e.y, r: r.effect === 'amp' ? 58 : 120, color: r.hex, life: 0.36, maxLife: 0.36 });
    if (this.elemBursts.length > 40) this.elemBursts.shift();

    let mult = r.mult;

    switch (r.effect) {
      case 'amp':
        mult = (r.mult + this.elemAmpBonus) * emMul * (1 + (this.elemReactMult - 1) * 0.5);
        this.spawnText(e.x, e.y - e.r - 42, `${r.name}！`, r.color, r.mult >= 1.9 ? 26 : 21);
        this.damageBossPoise(e, 10);
        e.elemAura = null; e.auraT = 0;
        break;
      case 'overload': {
        const dmg = scaleDmg(r.power) * 1.3;
        this.burstParticles(e.x, e.y, 26, r.hex, 300, 0.65);
        for (const o of this.enemies) {
          if (!o.active) continue;
          const d = Math.hypot(o.x - e.x, o.y - e.y);
          if (d < 158 + o.r) {
            if (o !== e) this.elemDirectDamage(o, dmg, r.hex);
            const a = Math.atan2(o.y - e.y, o.x - e.x);
            if (!o.isBoss && o !== e) { o.x += Math.cos(a) * 36; o.y += Math.sin(a) * 36; }
            if (o.isBoss) this.damageBossPoise(o, 24);
          }
        }
        this.audio.sfx('thunder');
        this.cameras.main.shake(110, 0.004);
        e.elemAura = null; e.auraT = 0;
        break;
      }
      case 'superconduct': {
        const dmg = scaleDmg(r.power);
        this.burstParticles(e.x, e.y, 20, 0xa5f3fc, 260, 0.6);
        for (const o of this.enemies) {
          if (!o.active) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 172 + o.r) {
            o.shredT = 5.5;
            if (o !== e) this.elemDirectDamage(o, dmg, 0x67e8f9);
            if (o.isBoss) this.damageBossPoise(o, 18);
          }
        }
        this.spawnText(e.x, e.y - e.r - 40, '超导 · 减防！', r.color, 20);
        break;
      }
      case 'electro':
      case 'lunar_electro': {
        const isLunar = r.effect === 'lunar_electro';
        const maxTargets = isLunar ? 6 : 4;
        const range = isLunar ? 330 : 250;
        const dmg = scaleDmg(r.power);
        const targets = this.enemies
          .filter((o) => o.active && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < range)
          .sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
          .slice(0, maxTargets);
        for (const t of targets) {
          this.elemLines.push({ x1: e.x, y1: e.y - 8, x2: t.x, y2: t.y - 8, color: r.hex, life: 0.28, maxLife: 0.28 });
          this.elemDirectDamage(t, dmg, r.hex);
          t.slowT = Math.max(t.slowT, isLunar ? 1.3 : 0.7);
          if (isLunar) {
            this.elemBursts.push({ x: t.x, y: t.y, r: 66, color: 0xc4b5fd, life: 0.32, maxLife: 0.32 });
            for (const o of this.enemies) {
              if (o.active && o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 68 + o.r) this.elemDirectDamage(o, dmg * 0.45, 0xa78bfa);
            }
          }
          if (t.isBoss) this.damageBossPoise(t, isLunar ? 26 : 14);
        }
        this.damageBossPoise(e, isLunar ? 22 : 10);
        this.audio.sfx('zolt');
        break;
      }
      case 'freeze':
        if (e.isBoss) e.slowT = Math.max(e.slowT, 3.0);
        else e.freezeT = 1.8;
        e.elemAura = 'cryo'; e.auraT = 3.5;
        this.burstParticles(e.x, e.y, 16, 0x67e8f9, 180, 0.55);
        this.spawnText(e.x, e.y - e.r - 38, '冻结！', r.color, 22);
        this.damageBossPoise(e, 12);
        break;
      case 'swirl': {
        const spreadEl: ElementId = incoming === 'anemo' ? (e.elemAura || 'pyro') : incoming;
        const dmg = scaleDmg(r.power);
        for (const o of this.enemies) {
          if (!o.active || o === e) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 185 + o.r) {
            o.elemAura = spreadEl; o.auraT = 4.5;
            if (!o.isBoss) { o.x += (e.x - o.x) * 0.08; o.y += (e.y - o.y) * 0.08; }
            this.elemDirectDamage(o, dmg, r.hex);
            this.elemLines.push({ x1: e.x, y1: e.y, x2: o.x, y2: o.y, color: r.hex, life: 0.24, maxLife: 0.24 });
          }
        }
        e.elemAura = null; e.auraT = 0;
        this.audio.sfx('special');
        break;
      }
      case 'crystal':
        this.barrierT = Math.max(this.barrierT, 3.5);
        this.barrierReleaseReady = true;
        this.spawnText(this.px, this.py - 58, '结晶护盾！', r.color, 20);
        this.audio.sfx('shield');
        break;
      case 'lunar_crystal': {
        this.barrierT = Math.max(this.barrierT, 5.5);
        this.barrierReleaseReady = true;
        const dmg = scaleDmg(r.power);
        for (const o of this.enemies) {
          if (!o.active || o === e) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 205 + o.r) this.elemDirectDamage(o, dmg, 0xfbbf24);
        }
        this.spawnText(this.px, this.py - 58, '月结晶 · 月华晶盾！', r.color, 22);
        this.audio.sfx('shield');
        break;
      }
      case 'burn':
        e.burnT = 5.5; e.burnTick = 0;
        e.elemAura = 'pyro'; e.auraT = 5.5;
        for (const o of this.enemies) {
          if (o.active && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < 135) { o.burnT = Math.max(o.burnT || 0, 3.5); o.burnTick = 0; }
        }
        this.spawnText(e.x, e.y - e.r - 36, '燃烧！', r.color, 20);
        break;
      case 'bloom': {
        const dmg = scaleDmg(r.power) * 1.2;
        for (const o of this.enemies) {
          if (!o.active || o === e) continue;
          if (Math.hypot(o.x - e.x, o.y - e.y) < 145 + o.r) this.elemDirectDamage(o, dmg, 0x84cc16);
        }
        for (let i = 0; i < 3; i++) {
          const a = this.rng() * Math.PI * 2;
          this.spawnPBullet(e.x, e.y, a, 560, 24 * this.effPower(), 'star', 2, 2, 'dendro');
        }
        this.burstParticles(e.x, e.y, 22, 0xa3e635, 240, 0.6);
        this.audio.sfx('gem');
        break;
      }
      case 'quicken':
        e.quickenT = 6.5;
        e.elemAura = 'dendro'; e.auraT = 6.5;
        this.spawnText(e.x, e.y - e.r - 38, '原激化领域', r.color, 19);
        break;
    }
    return mult;
  }

  private syncHud(force = false) {
    const act = this.currentAct();
    const boss = this.bossRef && this.bossRef.active ? this.bossRef : null;
    const specialMax = this.activeWitch === 'elaina' ? Math.max(3.5, WITCH_STATS.elaina.specialCd - (this.blessingLevels['mirror_aura'] || 0) * 0.5) : WITCH_STATS.frieren.specialCd;
    const specialReady = this.specialCd <= 0.01;

    bridge.notify({
      phase: this.phase,
      runMode: this.runMode,
      difficulty: this.difficulty,
      actIndex: this.actIndex,
      actTitle: this.runMode === 'endless' ? `无尽巡礼 · 第 ${this.endlessWave} 轮` : act.title,
      actSubtitle: act.subtitle,
      objective: this.finaleActive
        ? '按住【E】或下方按钮，解放千年魔力压过天秤！'
        : this.portalOpen
          ? '踏入金色星门，或点击「进入下一幕」'
          : this.bossSpawned
            ? `击败首领：${boss ? this.bossNameLabel(boss.kind) : '魔族首领'}`
            : `击败魔物推进进度：${Math.min(this.kills, this.killTargetForAct())} / ${this.killTargetForAct()}`,
      kills: this.kills,
      killTarget: this.killTargetForAct(),
      portalOpen: this.portalOpen,
      actElapsed: this.actElapsed,
      bossActive: !!boss && this.bossSpawned,
      bossName: boss ? this.bossNameLabel(boss.kind) : '',
      bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
      bossMaxHp: boss ? Math.round(boss.maxHp) : 1,
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: this.maxHp,
      gold: Math.floor(this.gold),
      level: this.level,
      xp: Math.round(this.xp),
      xpNext: this.xpNext,
      resonance: Math.round(this.resonance),
      activeWitch: this.activeWitch,
      elemInfusion: this.elemInfusion,
      elemMastery: this.elemMastery,
      lastReaction: this.lastReaction,
      lunarActive: this.lunarActive,
      reactionCount: this.reactionCount,
      specialCd: specialReady ? 0 : this.specialCd,
      specialMax,
      dashCd: this.dashCd,
      swapCd: this.burstSwapCd,
      fernCd: this.fernCd,
      sayaCd: this.sayaCd,
      buffs: this.buildBuffList(),
      endlessWave: this.endlessWave,
      highScore: this.highScore,
      finaleActive: this.finaleActive,
      finaleProgress: Math.min(100, Math.round(this.finaleProgress)),
      finaleTimeLeft: Math.max(0, Math.round(this.finaleTimeLeft)),
      comboGauge: Math.round(this.comboGauge),
      kiritoCd: this.kiritoCd,
      asunaCd: this.asunaCd,
      hitCount: this.hitTimer > 0 ? this.hitCount : 0,
      hitLabel: this.hitLabel,
    }, force);
  }

  private bossNameLabel(kind: EnemyKind): string {
    if (kind === 'mimicKing') return '宝箱怪之王 · 贪欲魔匣';
    if (kind === 'general') return '魔族将军 · 奥克斯';
    if (kind === 'koboldLord') return '狗头人领主 · 伊尔方异变体';
    if (kind === 'heathcliff') return '「神圣剑」希兹克利夫 · 系统残响';
    return '「断头台」阿乌拉';
  }

  /** Debug / automated verification helpers (only exposed when ?debug=1). */
  debugApi() {
    return {
      jumpToBoss: (kind: 'mimicKing' | 'general' | 'aura' | 'koboldLord' | 'heathcliff') => {
        this.bossSpawned = true;
        this.spawnBossForActDebug(kind);
      },
      setAct: (i: number) => this.startAct(Phaser.Math.Clamp(i, 0, 4)),
      fillResonance: () => { this.resonance = 100; this.syncHud(true); },
      fillCombo: () => { this.comboGauge = 100; this.syncHud(true); },
      castCombo: () => this.triggerCombo(),
      startSaoAct: (i: number) => { this.runMode = 'sao'; this.clearCutinBridge(); this.resetRunStats(); this.startAct(Phaser.Math.Clamp(i, 0, 2)); },
      grantGold: (n: number) => { this.gold += n; this.syncHud(true); },
      levelUp: () => { if (this.phase === 'playing') this.triggerLevelUp(); },
      hurtPlayer: (n: number) => { this.invulnT = 0; this.damagePlayer(n, 'test'); },
      killBoss: () => { if (this.bossRef) { this.bossRef.hp = 1; this.damageEnemy(this.bossRef, 999999, false, this.bossRef.x, this.bossRef.y, true); } },
      setBossHpRatio: (ratio: number) => {
        if (this.bossRef && this.bossRef.active) {
          this.bossRef.hp = this.bossRef.maxHp * ratio;
          this.syncHud(true);
        }
      },
      setKills: (n: number) => { this.kills = n; this.syncHud(true); },
      spawnHorde: (n: number) => { for (let i = 0; i < n; i++) this.spawnFromPool(); },
      getSnapshot: () => ({ phase: this.phase, runMode: this.runMode, actIndex: this.actIndex, px: this.px, py: this.py, fps: this.game.loop.actualFps, enemies: this.enemies.filter((e) => e.active).length, pBullets: this.pPool.filter((b) => b.active).length, eBullets: this.ePool.filter((b) => b.active).length, hp: this.hp, maxHp: this.maxHp, comboGauge: this.comboGauge, comboT: this.comboT, kiritoT: this.kiritoT, asunaT: this.asunaT, kiritoCd: this.kiritoCd, asunaCd: this.asunaCd, crossZones: this.crossZones.filter((z) => z.active).length, heathBlocking: this.heathBlockT > 0, bossKind: this.bossRef && this.bossRef.active ? this.bossRef.kind : null, bossHp: this.bossRef && this.bossRef.active ? this.bossRef.hp : 0, portalOpen: this.portalOpen }),
      reactionInfo: () => ({ count: this.reactionCount, last: this.lastReaction, infusion: this.elemInfusion, em: this.elemMastery, lunar: this.lunarActive, poise: this.bossPoise, broken: this.bossBrokenT > 0 }),
      setInfusion: (el: ElementId) => { this.elemInfusion = el; this.syncHud(true); },
      grantRelic: (id: string, n = 1) => { this.relicLevels[id] = n; this.recomputeMods(); this.syncHud(true); },
      openShop: () => this.openShop(),
      testReaction: (a: ElementId, b: ElementId, keepStatus = false) => {
        const target = this.enemies.find((x) => x.active) || this.makeEnemy('slime', this.px + 150, this.py - 40);
        if (!target) return 'no-enemy';
        target.hp = target.maxHp = 999999;
        target.elemAura = a; target.auraT = 10;
        if (!keepStatus) { target.freezeT = 0; target.quickenT = 0; target.burnT = 0; target.shredT = 0; }
        this.lastReaction = '';
        this.applyElementHit(target, b);
        return this.lastReaction || '附着(未触发剧变)';
      },
      playerProbe: () => ({ x: this.px, y: this.py, z: this.py }),
    };
  }

  private spawnBossForActDebug(kind: 'mimicKing' | 'general' | 'aura' | 'koboldLord' | 'heathcliff') {
    this.clearAllEntitiesExceptPlayer();
    const b = this.makeEnemy(kind, this.px, Math.max(240, this.py - 215));
    this.bossRef = b;
    this.bossSpawned = true;
    this.heathBlockT = 0; this.heathCycleT = 4.2; this.auraScaleT = 4.4;
    this.bossPoise = 100; this.bossBrokenT = 0; this.poiseCd = 0;
    this.lastHeathSub = '';
    this.audio.setMusic(this.runMode === 'sao' ? 'sao' : 'boss');
    this.showBanner(this.bossNameLabel(kind), '调试跳转 · 首领战', '#f472b6');
    bridge.notify({ bossSub: '首领战 · 全神贯注' }, true);
    this.syncHud(true);
  }

  private clearCutinBridge() { bridge.notify({ cutin: null }, true); }

  private clearAllEntitiesExceptPlayer() {
    for (const e of this.enemies) { e.active = false; e.sprite.setVisible(false); }
    for (const b of this.ePool) { b.active = false; b.sprite.setVisible(false); }
    for (const b of this.pPool) { b.active = false; b.sprite.setVisible(false); }
    this.bossRef = null;
    this.portalOpen = false;
    this.portalSprite.setVisible(false);
    this.finaleActive = false;
  }
}
