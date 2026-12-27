import Phaser from 'phaser';
import { AudioSystem } from './audio';
import { WORLD_H, WORLD_W, assetUrl } from './config';
import { bridge } from './bridge';
import { subBridge, SubGameId, SubHud, SubPhase, SubSkillView } from './subBridge';
import { generateSprites } from './sprites';
import { generateExtraSprites } from './extraSprites';

export interface MobCfg {
  tex: string;
  hp: number;
  r: number;
  speed: number;
  dmg: number;
  gold: number;
  xp: number;
  scale: number;
  boss?: boolean;
  shooter?: boolean;
  explosive?: boolean;
  tank?: boolean;
}

export interface AEnemy {
  uid: number;
  active: boolean;
  kind: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  speed: number;
  dmg: number;
  gold: number;
  xp: number;
  isBoss: boolean;
  sprite: Phaser.GameObjects.Image;
  flashT: number;
  slowT: number;
  stunT: number;
  shootT: number;
  aiT: number;
  state: number;
  stateT: number;
  tx: number;
  ty: number;
  touchT: number;
  poison: number;
  poisonT: number;
  poisonTick: number;
  burnT: number;
  burnTick: number;
  knockResist: number;
}

export interface ABullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  r: number;
  pierce: number;
  life: number;
  tex: string;
  kind: string;
  homing: number;
  scale: number;
  pierceShield: boolean;
  sprite: Phaser.GameObjects.Image;
  hitIds: Set<number>;
}

export interface APart {
  active: boolean;
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; scale: number;
  sprite: Phaser.GameObjects.Image;
}

export interface APick {
  active: boolean;
  kind: string;
  x: number; y: number; vx: number; vy: number;
  val: number; life: number;
  sprite: Phaser.GameObjects.Image;
}

export class ArcadeScene extends Phaser.Scene {
  protected gameId: SubGameId = 'bofuri';
  protected audio = new AudioSystem();
  protected phase: SubPhase = 'cutscene';
  protected prevPhase: SubPhase = 'playing';

  protected px = WORLD_W / 2;
  protected py = WORLD_H / 2 + 120;
  protected compX = WORLD_W / 2 - 90;
  protected compY = WORLD_H / 2 + 150;
  protected aimAngle = -Math.PI / 2;
  protected faceAngle = -Math.PI / 2;
  protected vx = 0;
  protected vy = 0;

  protected hp = 100;
  protected maxHp = 100;
  protected mp = 100;
  protected maxMp = 100;
  protected shieldHp = 60;
  protected maxShieldHp = 60;
  protected level = 1;
  protected xp = 0;
  protected xpNext = 32;
  protected gold = 0;
  protected kills = 0;
  protected runTime = 0;
  protected actIndex = 0;
  protected killTarget = 36;
  protected portalOpen = false;
  protected stageTitle = '';
  protected stageSub = '';
  protected objective = '';
  protected bossName = '';
  protected bossSub = '';

  protected invulnT = 0;
  protected dashT = 0;
  protected dashCd = 0;
  protected dashDx = 0;
  protected dashDy = -1;
  protected hitStopT = 0;
  protected screenFlash = 0;
  protected elapsed = 0;
  protected bannerT = 0;
  protected barkT = 0;
  protected hudT = 0;
  protected spawnT = 1;
  protected bossSpawnedStage = false;
  protected cleanDone = false;
  protected frameCount = 0;

  protected pBullets: ABullet[] = [];
  protected eBullets: ABullet[] = [];
  protected enemies: AEnemy[] = [];
  protected parts: APart[] = [];
  protected picks: APick[] = [];
  protected texts: { obj: Phaser.GameObjects.Text; life: number; active: boolean; maxLife: number }[] = [];
  protected bossRef: AEnemy | null = null;
  protected mobCfgs: Record<string, MobCfg> = {};
  protected cds: Record<string, number> = {};
  protected levels: Record<string, number> = {};
  protected skillDefs: { id: string; key: string; name: string; maxCd: number; color: string }[] = [];

  protected floorSprite!: Phaser.GameObjects.TileSprite;
  protected heroSprite!: Phaser.GameObjects.Image;
  protected partnerSprite!: Phaser.GameObjects.Image;
  protected partner2Sprite!: Phaser.GameObjects.Image;
  protected portalSprite!: Phaser.GameObjects.Image;
  protected fxCircle!: Phaser.GameObjects.Image;
  protected haloSprite!: Phaser.GameObjects.Image;
  protected worldGfx!: Phaser.GameObjects.Graphics;
  protected barsGfx!: Phaser.GameObjects.Graphics;
  protected crosshair!: Phaser.GameObjects.Graphics;
  protected flashOverlay!: Phaser.GameObjects.Rectangle;

  protected keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  protected heldCodes = new Set<string>();
  protected justPressed = new Set<string>();
  protected pointerDown = false;
  protected rightDown = false;
  protected touchMode = false;
  protected listenersClean: (() => void)[] = [];
  protected accumDt = 0;
  protected playerScale = 0.52;
  protected partnerScale = 0.46;
  protected rng = Math.random;

  // Subclass hooks
  protected stageCount() { return 3; }
  protected currentFloorKey(): string { return 'floor_0'; }
  protected stageInfo(idx: number): { title: string; sub: string; objective: string; killTarget: number; floor: string; music: 'field' | 'boss' | 'sao' | 'shield' | 'yuan' } {
    return { title: '', sub: '', objective: '', killTarget: 36, floor: 'floor_0', music: 'field' };
  }
  protected resetRun() {}
  protected onStageStarted(_idx: number) {}
  protected onFixedGame(_dt: number) {}
  protected handleInput() {}
  protected drawExtras(_g: Phaser.GameObjects.Graphics, _bars: Phaser.GameObjects.Graphics) {}
  protected hudExtra(): Partial<SubHud> { return {}; }
  protected debugExtras(): Record<string, unknown> { return {}; }
  protected onPickup(_kind: string, val: number): boolean { return false; }
  protected onEnemyKilled(_e: AEnemy) {}
  protected onBossKilled(_e: AEnemy) {}
  protected damageScale(_e: AEnemy, _tag: string, pierceShield: boolean): number {
    return pierceShield ? 1 : 1;
  }
  protected moveSpeedNow(): number { return 265; }
  protected playerRadius(): number { return 22; }
  protected critChance(): number { return 0.06; }
  protected magnetRadius(): number { return 125; }
  protected storySlidesData(): { image: string; title: string; subtitle?: string; lines: { speaker: string; text: string; name?: string; color?: string }[] }[] { return []; }
  protected campSlidesData(): { title: string; eyebrow: string; image: string; lines: { speaker: string; name: string; text: string; color: string }[]; options: { label: string; desc: string; effectText: string }[] } | null { return null; }

  constructor(key: string) {
    super(key);
  }

  protected setupBase(floorKey: string) {
    generateSprites(this);
    generateExtraSprites(this);

    // Reset every pool & timer (Phaser reuses Scene instances on scene.start!)
    this.pBullets = [];
    this.eBullets = [];
    this.enemies = [];
    this.parts = [];
    this.picks = [];
    this.texts = [];
    this.bossRef = null;
    this.cds = {};
    this.levels = {};
    this.heldCodes.clear();
    this.justPressed.clear();
    this.pointerDown = false;
    this.rightDown = false;
    this.listenersClean = [];
    this.cleanDone = false;
    this.hitStopT = 0;
    this.accumDt = 0;
    this.invulnT = 1.2;
    this.dashT = 0;
    this.dashCd = 0;
    this.portalOpen = false;
    this.spawnT = 1.0;
    this.bannerT = 0;
    this.barkT = 0;
    if (this.audio) this.audio.dispose();
    this.audio = new AudioSystem();

    this.floorSprite = this.add.tileSprite(0, 0, WORLD_W, WORLD_H, floorKey).setOrigin(0, 0).setDepth(-20);
    const bg = this.add.graphics().setDepth(-10);
    bg.lineStyle(6, 0xffffff, 0.16).strokeRoundedRect(16, 16, WORLD_W - 32, WORLD_H - 32, 24);

    this.fxCircle = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setDepth(8).setVisible(false);
    this.haloSprite = this.add.image(0, 0, 'fx_glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(10).setAlpha(0.4);
    this.portalSprite = this.add.image(0, 0, 'fx_circle').setBlendMode(Phaser.BlendModes.ADD).setScale(0.42).setTint(0xf0b929).setDepth(22).setVisible(false);

    this.partnerSprite = this.add.image(this.px - 70, this.py + 20, 'npc_yaoyao').setScale(this.partnerScale).setDepth(45).setVisible(false);
    this.partner2Sprite = this.add.image(this.px + 70, this.py + 20, 'npc_silver').setScale(0.42).setDepth(44).setVisible(false);
    this.heroSprite = this.add.image(this.px, this.py, 'npc_maple').setScale(this.playerScale).setDepth(50);

    for (let i = 0; i < 380; i++) {
      const sp = this.add.image(0, 0, 'pr_star').setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(90);
      this.pBullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, dmg: 0, r: 10, pierce: 1, life: 0, tex: 'pr_star', kind: '', homing: 0, scale: 1, pierceShield: false, sprite: sp, hitIds: new Set<number>() });
    }
    for (let i = 0; i < 480; i++) {
      const sp = this.add.image(0, 0, 'pr_orb').setVisible(false).setDepth(80);
      this.eBullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, dmg: 10, r: 11, pierce: 1, life: 0, tex: 'pr_orb', kind: 'orb', homing: 0, scale: 1, pierceShield: false, sprite: sp, hitIds: new Set<number>() });
    }
    for (let i = 0; i < 110; i++) {
      const sp = this.add.image(0, 0, 'ene_bee').setVisible(false).setDepth(40);
      this.enemies.push({
        uid: 0, active: false, kind: '', x: 0, y: 0, vx: 0, vy: 0, hp: 1, maxHp: 1, r: 20, speed: 80, dmg: 10, gold: 3, xp: 5,
        isBoss: false, sprite: sp, flashT: 0, slowT: 0, stunT: 0, shootT: 1, aiT: 0, state: 0, stateT: 0, tx: 0, ty: 0, touchT: 0,
        poison: 0, poisonT: 0, poisonTick: 0, burnT: 0, burnTick: 0, knockResist: 1,
      });
    }
    for (let i = 0; i < 340; i++) {
      const sp = this.add.image(0, 0, 'fx_glow').setVisible(false).setBlendMode(Phaser.BlendModes.ADD).setDepth(100);
      this.parts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, scale: 0.3, sprite: sp });
    }
    for (let i = 0; i < 180; i++) {
      const sp = this.add.image(0, 0, 'pr_coin').setVisible(false).setDepth(30);
      this.picks.push({ active: false, kind: 'coin', x: 0, y: 0, vx: 0, vy: 0, val: 1, life: 0, sprite: sp });
    }
    for (let i = 0; i < 44; i++) {
      const t = this.add.text(0, 0, '', { fontFamily: "'Noto Serif SC', 'Noto Sans SC', Georgia, serif", fontSize: '22px', color: '#ffffff', fontStyle: 'bold', stroke: '#0b0f18', strokeThickness: 4 }).setOrigin(0.5).setDepth(4500).setVisible(false);
      this.texts.push({ obj: t, life: 0, active: false, maxLife: 1 });
    }

    this.worldGfx = this.add.graphics().setDepth(3200);
    this.barsGfx = this.add.graphics().setDepth(3300);
    this.crosshair = this.add.graphics().setDepth(5000);
    this.flashOverlay = this.add.rectangle(0, 0, this.scale.width, this.scale.height, 0xffffff, 0).setOrigin(0).setScrollFactor(0).setDepth(6000);

    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.centerOn(this.px, this.py);
    this.cameras.main.setZoom(window.innerWidth < 760 ? 0.85 : 1);

    this.bindInput();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanupScene());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanupScene());
  }

  protected cleanupScene() {
    if (this.cleanDone) return;
    this.cleanDone = true;
    this.audio.dispose();
    this.listenersClean.forEach((fn) => fn());
    this.listenersClean = [];
    // Clear bridge actions to safe no-ops except returnToHub handled by boot
    subBridge.actions = { ...subBridge.actions, setGuard: () => {}, holdFormKey: () => {} };
    subBridge.notify({ active: false });
  }

  protected bindInput() {
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,SHIFT,Q,E,R,F,C,ONE,TWO,ESC,P,ENTER') as Record<string, Phaser.Input.Keyboard.Key>;
      kb.addCapture(['UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE']);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && this.phase === 'playing') e.preventDefault();
      this.heldCodes.add(e.code);
      if (!e.repeat) { this.justPressed.add(e.code); this.audio.unlock(); }
    };
    const onKeyUp = (e: KeyboardEvent) => { this.heldCodes.delete(e.code); };
    const onBlur = () => {
      this.heldCodes.clear(); this.justPressed.clear(); this.pointerDown = false; this.rightDown = false;
      subBridge.actions.setGuard(false); subBridge.actions.holdFormKey(false);
    };
    const onVis = () => { if (document.hidden && this.phase === 'playing') this.pauseGame(); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    const onPointerDown = (e: Phaser.Input.Pointer) => {
      this.audio.unlock();
      if (e.wasTouch) { this.touchMode = true; subBridge.notify({ isTouch: true }); }
      else if (e.button === 2) {
        this.rightDown = true;
        subBridge.actions.holdFormKey(true);
      } else { this.pointerDown = true; }
    };
    const onPointerUp = (e: Phaser.Input.Pointer) => {
      if (e.button === 2) { this.rightDown = false; subBridge.actions.holdFormKey(false); }
      else this.pointerDown = false;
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
      canvas.removeEventListener('contextmenu', onCtx);
      this.input.off('pointerdown', onPointerDown);
      this.input.off('pointerup', onPointerUp);
      kb?.removeAllListeners();
    });

    const onResize = (size: Phaser.Structs.Size) => {
      if (this.cleanDone) return;
      this.cameras.main.setZoom(size.width < 760 ? 0.85 : 1);
      this.flashOverlay.setSize(size.width, size.height);
    };
    this.scale.on('resize', onResize);
    this.listenersClean.push(() => this.scale.off('resize', onResize));
  }

  protected bindCommonActions() {
    subBridge.actions = {
      ...subBridge.actions,
      togglePause: () => { if (this.phase === 'playing') this.pauseGame(); else if (this.phase === 'paused') this.resumeGame(); },
      resume: () => this.resumeGame(),
      returnToHub: () => { this.audio.setMusic('none'); bridge.actions.returnToHub(); },
      retry: () => { this.audio.unlock(); this.phase = 'playing'; this.startStage(this.actIndex, true); },
      restartRun: () => { this.audio.unlock(); this.launchRun(false); },
      continueStory: () => this.advanceStory(),
      enterPortal: () => { if (this.phase === 'playing' && this.portalOpen) this.advanceStage(); },
      toggleMute: () => { const m = this.audio.toggleMute(); subBridge.notify({ muted: m }); },
      dash: () => this.tryDash(),
    };
  }

  protected storyQueue: { image: string; title: string; subtitle?: string; lines: { speaker: string; text: string; name?: string; color?: string }[] }[] = [];
  protected storyIdx = 0;
  protected storyLine = 0;
  protected storyAfter: 'start_run' | 'next_stage' | 'victory' = 'start_run';
  protected pendingStage = 0;

  protected launchRun(withPrologue: boolean) {
    this.endingToken++;
    this.resetRun();
    const slides = this.storySlidesData();
    if (withPrologue && slides.length) {
      this.storyQueue = slides;
      this.storyIdx = 0; this.storyLine = 0;
      this.storyAfter = 'start_run';
      this.phase = 'cutscene';
      this.audio.setMusic('field');
      subBridge.notify({ phase: 'cutscene', storySlides: slides, storyIndex: 0, storyLineIdx: 0, storyContext: 'prologue' });
    } else {
      this.startStage(0, false);
    }
  }

  protected advanceStory() {
    if (this.phase !== 'cutscene') return;
    const slide = this.storyQueue[this.storyIdx];
    if (!slide) return;
    if (this.storyLine < slide.lines.length - 1) {
      this.storyLine++;
      this.audio.sfx('ui');
      subBridge.notify({ storyLineIdx: this.storyLine });
      return;
    }
    if (this.storyIdx < this.storyQueue.length - 1) {
      this.storyIdx++; this.storyLine = 0;
      this.audio.sfx('ui');
      subBridge.notify({ storyIndex: this.storyIdx, storyLineIdx: 0 });
      return;
    }
    if (this.storyAfter === 'victory') {
      this.finishVictory();
    } else if (this.storyAfter === 'next_stage') {
      this.startStage(this.pendingStage, false);
    } else {
      this.startStage(0, false);
    }
  }

  protected enterCamp(campOverride?: { title: string; eyebrow: string; image: string; lines: { speaker: string; name: string; text: string; color: string }[]; options: { label: string; desc: string; effectText: string }[] }) {
    const c = campOverride || this.campSlidesData();
    this.phase = 'camp';
    this.portalOpen = false;
    this.clearBulletsAndEnemies();
    this.audio.setMusic('field');
    this.audio.sfx('win');
    subBridge.notify({
      phase: 'camp', bossActive: false, portalOpen: false, banner: null,
      campTitle: c?.title || '营地休整', campEyebrow: c?.eyebrow || '营地整备', campImage: c?.image || assetUrl('art/camp_art.jpg'),
      campLines: c?.lines || [], campOptions: c?.options || [],
      hp: Math.round(this.hp), shieldHp: Math.round(this.shieldHp), gold: Math.floor(this.gold),
    });
  }

  protected completeStage() {
    if (this.phase !== 'playing') return;
    this.portalOpen = false;
    if (this.actIndex >= this.stageCount() - 1) {
      this.finishVictory();
      return;
    }
    this.advanceStage();
  }

  protected advanceStage() {
    if (this.phase !== 'playing' && this.phase !== 'camp') return;
    this.pendingStage = this.actIndex + 1;
    // Subclasses may insert story/camp via nextStageTransition()
    this.nextStageTransition();
  }

  protected nextStageTransition() {
    this.startStage(this.pendingStage, false);
  }

  protected startStage(idx: number, isRetry: boolean) {
    this.endingToken++;
    this.actIndex = idx;
    this.clearBulletsAndEnemies();
    this.px = WORLD_W / 2;
    this.py = WORLD_H / 2 + 120;
    this.compX = this.px - 80;
    this.compY = this.py + 20;
    const info = this.stageInfo(idx);
    this.stageTitle = info.title;
    this.stageSub = info.sub;
    this.objective = info.objective;
    this.killTarget = info.killTarget;
    this.floorSprite.setTexture(info.floor);
    this.portalOpen = false;
    this.bossSpawnedStage = false;
    this.portalSprite.setVisible(false);
    this.bossRef = null;
    this.bossName = ''; this.bossSub = '';
    this.kills = 0;
    this.phase = 'playing';
    this.invulnT = 1.3;
    this.hp = isRetry ? this.maxHp : Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.3));
    this.mp = this.maxMp;
    this.shieldHp = Math.max(this.shieldHp, Math.round(this.maxShieldHp * 0.8));
    this.heroSprite.setVisible(true).setAlpha(1).setScale(this.playerScale);
    this.cameras.main.centerOn(this.px, this.py);
    this.cameras.main.setZoom(window.innerWidth < 760 ? 0.85 : 1);
    this.audio.setMusic(info.music);
    this.showBanner(info.title, info.sub, '#f0b929');
    for (let i = 0; i < 7; i++) this.spawnFromPool(idx === 0 ? 440 : 380);
    this.onStageStarted(idx);
    subBridge.notify({
      phase: 'playing', actIndex: idx, stageTitle: info.title, stageSub: info.sub, objective: info.objective,
      killTarget: info.killTarget, portalOpen: false, bossActive: false, bossName: '', bossSub: '',
      storySlides: [], choices: [], campOptions: [],
      hp: Math.round(this.hp), maxHp: this.maxHp, shieldHp: Math.round(this.shieldHp), maxShieldHp: Math.round(this.maxShieldHp),
      mp: Math.round(this.mp), maxMp: this.maxMp,
    } as Partial<SubHud>);
    this.syncHud(true);
  }

  protected clearBulletsAndEnemies() {
    for (const b of this.pBullets) { b.active = false; b.sprite.setVisible(false); }
    for (const b of this.eBullets) { b.active = false; b.sprite.setVisible(false); }
    for (const e of this.enemies) { e.active = false; e.sprite.setVisible(false); }
    for (const p of this.parts) { p.active = false; p.sprite.setVisible(false); }
    for (const p of this.picks) { p.active = false; p.sprite.setVisible(false); }
    this.bossRef = null;
    this.portalOpen = false;
    this.portalSprite.setVisible(false);
  }

  protected pauseGame() {
    if (this.phase !== 'playing') return;
    this.prevPhase = 'playing';
    this.phase = 'paused';
    this.audio.sfx('ui');
    subBridge.notify({ phase: 'paused', hp: Math.round(this.hp), shieldHp: Math.round(this.shieldHp) });
  }

  protected resumeGame() {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.heldCodes.clear();
    this.justPressed.clear();
    this.audio.sfx('ui');
    subBridge.notify({ phase: 'playing' });
  }

  protected gameOver() {
    if (this.phase !== 'playing') return;
    this.phase = 'gameover';
    this.audio.setMusic('none');
    this.audio.sfx('lose');
    this.burst(this.px, this.py, 40, 0xef4444, 260, 0.8);
    subBridge.notify({
      phase: 'gameover', bossActive: false, banner: null,
      victoryStats: {
        timeSec: Math.round(this.runTime), kills: this.kills, level: this.level, gold: Math.floor(this.gold),
        rank: '—', extraLabel: this.hudExtra().extraStatLabel || '历练成果', extraValue: this.hudExtra().extraStatValue || '',
      },
    });
  }

  protected endingToken = 0;
  protected scheduleEndingSafe(delayMs: number, run: () => void) {
    const tok = ++this.endingToken;
    const poll = () => {
      if (tok !== this.endingToken || !subBridge.getSnapshot().active || this.phase === 'victory' || this.phase === 'gameover') return;
      if (this.phase === 'playing') { run(); return; }
      this.time.delayedCall(200, poll);
    };
    this.time.delayedCall(delayMs, poll);
  }

  protected finishVictory() {
    this.phase = 'victory';
    this.clearBulletsAndEnemies();
    this.audio.setMusic('field');
    this.audio.sfx('win');
    const score = this.kills * 20 + this.level * 120 + Math.max(0, 900 - Math.round(this.runTime)) * 3;
    const rank = score > 4200 ? 'SS' : score > 3000 ? 'S' : score > 2000 ? 'A' : 'B';
    const extra = this.hudExtra();
    subBridge.notify({
      phase: 'victory', bossActive: false, portalOpen: false, banner: null,
      hp: Math.max(1, Math.round(this.hp)), shieldHp: Math.round(this.shieldHp),
      victoryStats: {
        timeSec: Math.round(this.runTime), kills: this.kills, level: this.level, gold: Math.floor(this.gold), rank,
        extraLabel: extra.extraStatLabel || '历练成果', extraValue: extra.extraStatValue || '',
      },
    });
  }

  // ---------------- Pool helpers ----------------
  protected cd(key: string) { return this.cds[key] || 0; }
  protected setCd(key: string, sec: number) { this.cds[key] = sec; }

  protected spawnPB(x: number, y: number, angle: number, speed: number, dmg: number, opts?: Partial<Pick<ABullet, 'tex' | 'r' | 'pierce' | 'life' | 'kind' | 'homing' | 'scale' | 'pierceShield'>>) {
    for (const b of this.pBullets) {
      if (b.active) continue;
      b.active = true; b.x = x; b.y = y;
      b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
      b.dmg = dmg; b.r = opts?.r ?? 11; b.pierce = opts?.pierce ?? 1;
      b.life = opts?.life ?? 2.4; b.tex = opts?.tex ?? 'pr_star';
      b.kind = opts?.kind ?? 'shot'; b.homing = opts?.homing ?? 0; b.scale = opts?.scale ?? 1;
      b.pierceShield = opts?.pierceShield ?? false;
      b.hitIds.clear();
      b.sprite.setTexture(b.tex).setPosition(x, y).setRotation(angle).setScale(b.scale).setVisible(true).setAlpha(1);
      return b;
    }
    return null;
  }

  protected spawnEB(x: number, y: number, angle: number, speed: number, dmg: number, opts?: Partial<Pick<ABullet, 'tex' | 'r' | 'life' | 'kind' | 'scale' | 'pierceShield'>>) {
    for (const b of this.eBullets) {
      if (b.active) continue;
      b.active = true; b.x = x; b.y = y;
      b.vx = Math.cos(angle) * speed; b.vy = Math.sin(angle) * speed;
      b.dmg = dmg; b.r = opts?.r ?? 12; b.pierce = 1;
      b.life = opts?.life ?? 7; b.tex = opts?.tex ?? 'pr_orb';
      b.kind = opts?.kind ?? 'orb'; b.homing = 0; b.scale = opts?.scale ?? 1;
      b.pierceShield = opts?.pierceShield ?? false;
      b.hitIds.clear();
      b.sprite.setTexture(b.tex).setPosition(x, y).setRotation(angle).setScale(b.scale).setVisible(true).setTint(0xffffff).setAlpha(1);
      return b;
    }
    return null;
  }

  protected spawnEnemy(kind: string, x: number, y: number): AEnemy | null {
    const cfg = this.mobCfgs[kind];
    if (!cfg) return null;
    const isBoss = !!cfg.boss;
    let e: AEnemy | undefined;
    if (isBoss) e = this.enemies.find((it) => !it.active) || this.enemies[0];
    else e = this.enemies.find((it) => !it.active);
    if (!e) return null;
    e.uid = Math.floor(this.elapsed * 100000) + Math.floor(this.rng() * 90000) + 1;
    e.active = true; e.kind = kind;
    e.x = Math.max(60, Math.min(WORLD_W - 60, x)); e.y = Math.max(60, Math.min(WORLD_H - 60, y));
    const scaleHp = isBoss ? 1 : 1 + this.actIndex * 0.28 + this.level * 0.015;
    e.maxHp = cfg.hp * scaleHp; e.hp = e.maxHp;
    e.r = cfg.r; e.speed = cfg.speed; e.dmg = cfg.dmg; e.gold = cfg.gold; e.xp = cfg.xp;
    e.isBoss = isBoss;
    e.flashT = 0; e.slowT = 0; e.stunT = 0; e.shootT = 1.2 + this.rng() * 1.4;
    e.aiT = this.rng() * 3; e.state = 0; e.stateT = 0; e.tx = x; e.ty = y; e.touchT = 0;
    e.poison = 0; e.poisonT = 0; e.poisonTick = 0; e.burnT = 0; e.burnTick = 0;
    e.knockResist = isBoss ? 0.15 : cfg.tank ? 0.4 : 1;
    e.sprite.setTexture(cfg.tex).setScale(cfg.scale).setAlpha(1).setTint(0xffffff).setVisible(true).setFlipX(false).setRotation(0).setPosition(e.x, e.y);
    if (isBoss) {
      this.bossRef = e;
      this.bossName = cfg.tex === 'boss_poison_dragon' ? '迷宫之主 · 毒龙' : cfg.tex === 'boss_icebird' ? '冰原巨鸟 · 极寒佩利冬' : cfg.tex === 'boss_gm' ? '补丁魔神 · GM-00 防御贯穿型' : cfg.tex === 'boss_wuhuang' ? '大武太子 · 武煌' : '圣宫之主 · 圣元法相';
      this.bossSub = isBoss ? '首领战' : '';
    }
    return e;
  }

  protected spawnFromPool(dist = 460) {
    const pool = this.stageMobPool();
    if (!pool.length) return;
    const total = pool.reduce((a, p) => a + p.w, 0);
    let r = this.rng() * total;
    let kind = pool[0].kind;
    for (const p of pool) { r -= p.w; if (r <= 0) { kind = p.kind; break; } }
    for (let t = 0; t < 8; t++) {
      const a = this.rng() * Math.PI * 2;
      const x = this.px + Math.cos(a) * (dist + this.rng() * 180);
      const y = this.py + Math.sin(a) * (dist + this.rng() * 160);
      if (x < 80 || x > WORLD_W - 80 || y < 80 || y > WORLD_H - 80) continue;
      if (Math.hypot(x - this.px, y - this.py) < 330) continue;
      this.spawnEnemy(kind, x, y);
      return;
    }
  }

  protected stageMobPool(): { kind: string; w: number }[] { return []; }

  protected spawnBossNow(kind: string, offsetY = -235) {
    const bx = Math.max(200, Math.min(WORLD_W - 200, this.px));
    const by = Math.max(180, Math.min(WORLD_H - 200, this.py + offsetY));
    const b = this.spawnEnemy(kind, bx, by);
    if (b) {
      this.bossRef = b;
      this.bossSub = '全力以赴！';
      this.audio.setMusic('boss');
      this.audio.sfx('ult');
      this.cameras.main.shake(400, 0.012);
      this.syncHud(true);
    }
    return b;
  }

  protected burst(x: number, y: number, n: number, color: number, speed = 200, life = 0.55, scale = 0.35) {
    let spawned = 0;
    for (const p of this.parts) {
      if (p.active) continue;
      const a = this.rng() * Math.PI * 2, s = (0.3 + this.rng() * 0.7) * speed;
      p.active = true; p.x = x; p.y = y; p.vx = Math.cos(a) * s; p.vy = Math.sin(a) * s;
      p.life = life * (0.7 + this.rng() * 0.5); p.maxLife = p.life; p.scale = scale * (0.6 + this.rng() * 0.8);
      p.sprite.setPosition(x, y).setTint(color).setScale(p.scale).setAlpha(0.95).setVisible(true);
      if (++spawned >= n) break;
    }
  }

  protected spawnText(x: number, y: number, text: string, color = '#ffffff', size = 21) {
    for (const t of this.texts) {
      if (t.active) continue;
      t.active = true; t.life = 0.85; t.maxLife = 0.85;
      t.obj.setText(text).setColor(color).setFontSize(size).setPosition(x, y).setAlpha(1).setVisible(true);
      return;
    }
  }

  protected spawnPickup(kind: string, x: number, y: number, val: number) {
    for (const p of this.picks) {
      if (p.active) continue;
      p.active = true; p.kind = kind; p.x = x; p.y = y;
      const a = this.rng() * Math.PI * 2;
      p.vx = Math.cos(a) * 90; p.vy = Math.sin(a) * 90;
      p.val = val; p.life = 24;
      const tex = kind === 'coin' ? 'pr_coin' : kind === 'gem' ? 'pr_gem' : kind === 'heal' ? 'pr_potion' : kind === 'crystal' ? 'pr_gem' : 'pr_orb';
      p.sprite.setTexture(tex).setPosition(x, y).setScale(kind === 'crystal' ? 0.85 : 0.7).setTint(kind === 'crystal' ? 0x22d3ee : kind === 'mp' ? 0x60a5fa : 0xffffff).setAlpha(1).setVisible(true);
      return;
    }
  }

  protected showBanner(title: string, sub: string, color = '#f0b929') {
    this.bannerT = 2.8;
    subBridge.notify({ banner: { title, sub, color } });
  }

  protected showBark(who: string, name: string, text: string, color: string) {
    this.barkT = 4.2;
    subBridge.notify({ bark: { who, name, text, color } });
  }

  protected flash(color: number, alpha = 0.45) {
    this.flashOverlay.setFillStyle(color, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.flashOverlay, alpha: 0, duration: 380 });
  }

  // ---------------- Combat core ----------------
  protected damageEnemy(e: AEnemy, rawDmg: number, tag = 'shot', pierceShield = false, canCrit = true): number {
    if (!e.active || e.hp <= 0 || this.phase !== 'playing') return 0;
    let dmg = rawDmg;
    if (canCrit && this.rng() < this.critChance()) {
      dmg *= 1.8;
      this.spawnText(e.x, e.y - e.r - 22, `暴击 ${Math.round(dmg)}`, '#fde047', 23);
    }
    dmg *= this.damageScale(e, tag, pierceShield);
    e.hp -= dmg;
    e.flashT = 0.09;
    e.sprite.setTint(0xffffff);
    this.spawnText(e.x + (this.rng() - 0.5) * 24, e.y - e.r - 6, `${Math.round(dmg)}`, dmg >= rawDmg * 1.6 ? '#fde047' : '#f8fafc', dmg >= 80 ? 24 : 18);
    if (e.hp <= 0) this.killEnemy(e);
    else this.audio.sfx('hit');
    return dmg;
  }

  protected killEnemy(e: AEnemy) {
    if (!e.active) return;
    e.active = false;
    e.sprite.setVisible(false);
    this.kills++;
    this.burst(e.x, e.y, e.isBoss ? 80 : 12, e.poison > 0 ? 0x84cc16 : 0xf0b929, e.isBoss ? 380 : 200, e.isBoss ? 1.1 : 0.55);
    this.audio.sfx(e.isBoss ? 'ult' : 'kill');
    this.spawnPickup('coin', e.x, e.y, e.gold);
    this.spawnPickup('gem', e.x, e.y, e.xp);
    if (this.rng() < 0.06) this.spawnPickup('heal', e.x + 16, e.y, 12);
    if (this.rng() < 0.14) this.spawnPickup('mp', e.x - 16, e.y, 14);
    this.onEnemyKilled(e);
    if (e.isBoss) {
      this.bossRef = null;
      subBridge.notify({ bossActive: false });
      for (const b of this.eBullets) { if (b.active) { b.active = false; b.sprite.setVisible(false); } }
      this.cameras.main.shake(600, 0.018);
      this.flash(0xffffff, 0.5);
      this.onBossKilled(e);
    }
  }

  protected gainXp(amount: number) {
    this.xp += amount;
    if (this.xp >= this.xpNext && this.phase === 'playing') {
      this.triggerLevelUp();
    }
  }

  protected triggerLevelUp() {
    this.xp -= this.xpNext;
    this.level++;
    this.xpNext = Math.round(32 + this.level * 22);
    this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.12));
    this.audio.sfx('levelup');
    // Subclass provides choices; default 3 stat cards
    const cards = this.buildLevelChoices();
    this.phase = 'levelup';
    subBridge.notify({ phase: 'levelup', choices: cards, hp: Math.round(this.hp), level: this.level, xp: Math.round(this.xp), xpNext: this.xpNext });
  }

  protected choicePool(): { id: string; name: string; sub: string; icon: string; color: string; desc: string; tag: string; maxLevel: number; apply: () => void }[] {
    return [];
  }

  protected buildLevelChoices() {
    const pool = this.choicePool().filter((c) => (this.levels[c.id] || 0) < c.maxLevel);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 3);
    while (chosen.length < 3) {
      chosen.push({ id: 'ration_' + chosen.length, name: '热血整顿', sub: '通用补给', icon: 'heart', color: '#fb7185', desc: '立即恢复 35% 生命、补满护盾并提升 8% 攻击。', tag: '补给', maxLevel: 99, apply: () => { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.35); this.shieldHp = this.maxShieldHp; this.levels['atk_up'] = (this.levels['atk_up'] || 0) + 1; } });
    }
    (this as unknown as { currentChoices: typeof chosen }).currentChoices = chosen;
    return chosen.map((c, i) => ({ id: c.id + '_' + i, name: c.name, sub: c.sub, icon: c.icon, color: c.color, desc: c.desc, tag: c.tag, level: (this.levels[c.id] || 0) + 1, maxLevel: c.maxLevel }));
  }

  protected pickChoice(idx: number) {
    const list = (this as unknown as { currentChoices?: { id: string; apply: () => void }[] }).currentChoices;
    if (this.phase !== 'levelup' || !list || !list[idx]) return;
    const chosen = list[idx];
    this.levels[chosen.id] = (this.levels[chosen.id] || 0) + 1;
    chosen.apply();
    this.audio.sfx('special');
    this.phase = 'playing';
    this.justPressed.clear();
    subBridge.notify({ phase: 'playing', choices: [], buffs: this.buildBuffs() });
    // Chain if enough xp for another level
    if (this.xp >= this.xpNext) this.triggerLevelUp();
    else this.syncHud(true);
  }

  protected buildBuffs(): { id: string; name: string; level: number; color: string }[] {
    const pool = this.choicePool();
    const out: { id: string; name: string; level: number; color: string }[] = [];
    for (const [id, lv] of Object.entries(this.levels)) {
      if (lv <= 0 || id === 'atk_up') continue;
      const def = pool.find((p) => p.id === id);
      if (def) out.push({ id, name: def.name, level: lv, color: def.color });
      else out.push({ id, name: id, level: lv, color: '#f0b929' });
    }
    return out.slice(0, 18);
  }

  protected hurtPlayerBase(rawDmg: number, srcX: number, srcY: number): number {
    if (this.invulnT > 0 || this.dashT > 0 || this.phase !== 'playing') return 0;
    let dmg = rawDmg;
    if (this.shieldHp > 0) {
      const absorbed = Math.min(this.shieldHp, dmg * 0.7);
      this.shieldHp -= absorbed;
      dmg -= absorbed;
      this.burst(this.px, this.py, 6, 0x38bdf8, 140, 0.35);
    }
    this.hp -= dmg;
    this.invulnT = 0.65;
    this.audio.sfx('hurt');
    this.cameras.main.shake(200, 0.009);
    this.spawnText(this.px, this.py - 46, `-${Math.round(dmg)}`, '#fb7185', 24);
    this.flash(0xef4444, 0.22);
    if (this.hp <= 0) {
      this.hp = 0;
      this.gameOver();
    }
    this.syncHud(true);
    void srcX; void srcY;
    return dmg;
  }

  protected tryDash() {
    if (this.phase !== 'playing' || this.dashCd > 0 || this.dashT > 0) return;
    let mx = 0, my = 0;
    if (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft')) mx -= 1;
    if (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight')) mx += 1;
    if (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp')) my -= 1;
    if (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown')) my += 1;
    if (subBridge.touch.moveX || subBridge.touch.moveY) { mx = subBridge.touch.moveX; my = subBridge.touch.moveY; }
    const l = Math.hypot(mx, my);
    if (l > 0.1) { this.dashDx = mx / l; this.dashDy = my / l; }
    else { this.dashDx = Math.cos(this.faceAngle); this.dashDy = Math.sin(this.faceAngle); }
    this.dashT = 0.19;
    this.dashCd = 1.05;
    this.audio.sfx('dash');
    this.burst(this.px, this.py, 12, 0xe0f2fe, 160, 0.4);
  }

  protected computeAim() {
    const ptr = this.input.activePointer;
    if (this.pointerDown && !this.touchMode) {
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      this.aimAngle = Math.atan2(wp.y - this.py, wp.x - this.px);
      this.faceAngle = this.aimAngle;
      return;
    }
    const t = this.nearestEnemy(720);
    if (t) {
      this.aimAngle = Math.atan2(t.y - this.py, t.x - this.px);
    }
  }

  protected nearestEnemy(maxD = 600, fx = this.px, fy = this.py): AEnemy | null {
    let best: AEnemy | null = null, bd = maxD;
    for (const e of this.enemies) {
      if (!e.active) continue;
      const d = Math.hypot(e.x - fx, e.y - fy);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // ---------------- Fixed updates ----------------
  protected stepCommon(dt: number) {
    this.runTime += dt;
    for (const k of Object.keys(this.cds)) this.cds[k] = Math.max(0, this.cds[k] - dt);
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);

    // Movement
    let mx = 0, my = 0;
    if (this.heldCodes.has('KeyA') || this.heldCodes.has('ArrowLeft')) mx -= 1;
    if (this.heldCodes.has('KeyD') || this.heldCodes.has('ArrowRight')) mx += 1;
    if (this.heldCodes.has('KeyW') || this.heldCodes.has('ArrowUp')) my -= 1;
    if (this.heldCodes.has('KeyS') || this.heldCodes.has('ArrowDown')) my += 1;
    if (subBridge.touch.moveX || subBridge.touch.moveY) { mx = subBridge.touch.moveX; my = subBridge.touch.moveY; }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }

    if (this.dashT > 0) {
      this.dashT -= dt;
      this.px += this.dashDx * 860 * dt;
      this.py += this.dashDy * 860 * dt;
      if (this.frameCount % 2 === 0) this.burst(this.px, this.py, 1, 0xbae6fd, 40, 0.25, 0.4);
    } else {
      const spd = this.moveSpeedNow();
      this.px += mx * spd * dt;
      this.py += my * spd * dt;
      this.vx = mx * spd; this.vy = my * spd;
      if (ml > 0.1 && !this.pointerDown) this.faceAngle = Math.atan2(my, mx);
    }
    this.px = Math.max(45, Math.min(WORLD_W - 45, this.px));
    this.py = Math.max(60, Math.min(WORLD_H - 45, this.py));

    this.computeAim();
    this.heroSprite.setPosition(this.px, this.py).setDepth(Math.round(this.py));
    this.heroSprite.setFlipX(Math.cos(this.faceAngle) < 0);
    if (this.dashT <= 0) {
      const bob = Math.sin(this.elapsed * 9) * (ml > 0.1 ? 0.028 : 0.014);
      this.heroSprite.setScale(Math.abs(this.playerScale) * (Math.sign(this.playerScale) || 1), this.playerScale * (1 + bob));
    }

    // Follow camera
    this.cameras.main.centerOn(this.px, this.py);

    // Player bullets
    for (const b of this.pBullets) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) { b.active = false; b.sprite.setVisible(false); continue; }
      if (b.homing > 0) {
        const t = this.nearestEnemy(520, b.x, b.y);
        if (t) {
          const cur = Math.atan2(b.vy, b.vx);
          const want = Math.atan2(t.y - b.y, t.x - b.x);
          let diff = want - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const na = cur + diff * Math.min(1, b.homing * dt);
          const spd = Math.hypot(b.vx, b.vy);
          b.vx = Math.cos(na) * spd; b.vy = Math.sin(na) * spd;
          b.sprite.setRotation(na);
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.sprite.setPosition(b.x, b.y);
      if (b.x < 0 || b.x > WORLD_W || b.y < 0 || b.y > WORLD_H) { b.active = false; b.sprite.setVisible(false); continue; }
      for (const e of this.enemies) {
        if (!e.active || b.hitIds.has(e.uid)) continue;
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
          b.hitIds.add(e.uid);
          this.onPlayerBulletHit(e, b);
          this.damageEnemy(e, b.dmg, b.kind, b.pierceShield);
          if (this.phase !== 'playing') return;
          b.pierce--;
          if (b.pierce <= 0) { b.active = false; b.sprite.setVisible(false); break; }
        }
      }
    }

    // Enemy bullets
    for (const b of this.eBullets) {
      if (!b.active) continue;
      b.life -= dt;
      if (b.life <= 0) { b.active = false; b.sprite.setVisible(false); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.sprite.setPosition(b.x, b.y);
      if (b.kind === 'crescent') b.sprite.setRotation(this.elapsed * 5);
      if (b.x < -20 || b.x > WORLD_W + 20 || b.y < -20 || b.y > WORLD_H + 20) { b.active = false; b.sprite.setVisible(false); continue; }
      if (Math.hypot(b.x - this.px, b.y - (this.py - 10)) < b.r + this.playerRadius()) {
        const consumed = this.onEnemyBulletHitPlayer(b);
        if (consumed && this.phase !== 'playing') return;
        if (consumed && b.active) { b.active = false; b.sprite.setVisible(false); }
      }
    }

    // Enemies AI (subclass handles boss AI via hook before generic chase)
    for (const e of this.enemies) {
      if (!e.active) continue;
      e.flashT = Math.max(0, e.flashT - dt);
      if (e.flashT <= 0) {
        const tint = e.poison > 0 ? 0xbef264 : e.burnT > 0 ? 0xfdba74 : 0xffffff;
        e.sprite.setTint(tint);
      }
      e.slowT = Math.max(0, e.slowT - dt);
      e.stunT = Math.max(0, e.stunT - dt);
      e.touchT = Math.max(0, e.touchT - dt);
      e.aiT += dt;
      // Poison DoT
      if (e.poison > 0) {
        e.poisonT -= dt;
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.55;
          e.hp -= 4.5 * e.poison;
          if (this.frameCount % 3 === 0) this.burst(e.x, e.y - 10, 2, 0x84cc16, 60, 0.4, 0.25);
          if (e.hp <= 0) { this.killEnemy(e); continue; }
        }
        if (e.poisonT <= 0) e.poison = 0;
      }
      if (e.burnT > 0) {
        e.burnT -= dt; e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = 0.4;
          e.hp -= 9 + this.level * 1.2;
          if (e.hp <= 0) { this.killEnemy(e); continue; }
        }
      }
      if (e.stunT > 0) {
        e.sprite.setPosition(e.x, e.y).setDepth(Math.round(e.y));
        continue;
      }
      const dx = this.px - e.x, dy = this.py - e.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const ux = dx / d, uy = dy / d;
      if (e.isBoss) {
        this.bossAI(e, dt, ux, uy, d);
      } else {
        this.mobAI(e, dt, ux, uy, d);
      }
      e.x = Math.max(40, Math.min(WORLD_W - 40, e.x));
      e.y = Math.max(55, Math.min(WORLD_H - 40, e.y));
      e.sprite.setPosition(e.x, e.y).setDepth(Math.round(e.y)).setFlipX(ux < 0);
      if (e.touchT <= 0 && d < e.r + this.playerRadius() * 0.85) {
        e.touchT = 0.8;
        this.onEnemyContact(e);
      }
    }

    // Separation between enemies (soft)
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (!a.active || a.isBoss) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (!b.active || b.isBoss) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = (a.r + b.r) * 0.85;
        if (d > 0.01 && d < minD) {
          const push = (minD - d) * 0.35;
          a.x -= (dx / d) * push; a.y -= (dy / d) * push;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }

    // Pickups
    for (const p of this.picks) {
      if (!p.active) continue;
      p.life -= dt;
      p.vx *= 0.92; p.vy *= 0.92;
      const d = Math.hypot(this.px - p.x, this.py - p.y);
      if (d < this.magnetRadius()) {
        p.vx += ((this.px - p.x) / Math.max(1, d)) * 900 * dt;
        p.vy += ((this.py - p.y) / Math.max(1, d)) * 900 * dt;
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.sprite.setPosition(p.x, p.y + Math.sin(this.elapsed * 5 + p.val) * 3);
      if (d < 30) {
        p.active = false; p.sprite.setVisible(false);
        if (p.kind === 'coin') { this.gold += p.val; this.audio.sfx('coin'); }
        else if (p.kind === 'gem') { this.audio.sfx('gem'); this.gainXp(p.val); }
        else if (p.kind === 'heal') { this.hp = Math.min(this.maxHp, this.hp + p.val); this.spawnText(this.px, this.py - 38, `+${p.val}`, '#4ade80', 20); }
        else if (p.kind === 'mp') { this.mp = Math.min(this.maxMp, this.mp + p.val); }
        else this.onPickup(p.kind, p.val);
        if (this.phase !== 'playing') return;
      }
    }

    // Particles
    for (const p of this.parts) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; p.sprite.setVisible(false); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.96; p.vy *= 0.96;
      p.sprite.setPosition(p.x, p.y).setAlpha(p.life / p.maxLife).setScale(p.scale * (0.5 + 0.5 * (p.life / p.maxLife)));
    }

    // Floating texts
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) { t.active = false; t.obj.setVisible(false); continue; }
      t.obj.setY(t.obj.y - 46 * dt).setAlpha(Math.min(1, (t.life / t.maxLife) * 1.6));
    }

    // Portal auto-enter & objective check
    if (this.portalOpen) {
      this.portalSprite.setVisible(true).setPosition(this.px, this.py - 120).setRotation(this.elapsed * 1.2);
      if (Math.hypot(this.px - this.portalSprite.x, this.py - this.portalSprite.y) < 40) {
        this.advanceStage();
        return;
      }
    }
  }

  protected onPlayerBulletHit(_e: AEnemy, _b: ABullet) {}
  protected onEnemyBulletHitPlayer(b: ABullet): boolean {
    this.hurtPlayerBase(b.dmg, b.x, b.y);
    return true;
  }
  protected onEnemyContact(e: AEnemy) {
    this.hurtPlayerBase(e.dmg, e.x, e.y);
  }

  protected mobAI(e: AEnemy, dt: number, ux: number, uy: number, d: number) {
    const spd = e.speed * (e.slowT > 0 ? 0.45 : 1);
    if (e.kind === 'ene_explode') {
      e.x += ux * spd * 1.35 * dt; e.y += uy * spd * 1.35 * dt;
      if (d < e.r + 26) {
        this.burst(e.x, e.y, 22, 0xf97316, 260, 0.6);
        this.hurtPlayerBase(e.dmg + 6, e.x, e.y);
        e.hp = 0; this.killEnemy(e);
      }
      return;
    }
    e.x += ux * spd * dt; e.y += uy * spd * dt;
    if (e.kind === 'ene_rival_mage' || e.kind === 'ene_rogue') {
      e.shootT -= dt;
      if (e.shootT <= 0 && d < 720) {
        e.shootT = 2.6 + this.rng();
        const base = Math.atan2(this.py - e.y, this.px - e.x);
        for (let k = -1; k <= 1; k++) this.spawnEB(e.x, e.y, base + k * 0.2, 270, e.dmg * 0.75, { tex: 'pr_orb', r: 11 });
      }
    }
    void dt;
  }

  protected bossAI(_e: AEnemy, _dt: number, _ux: number, _uy: number, _d: number) {}

  protected drawOverlays() {
    const g = this.worldGfx, bars = this.barsGfx;
    g.clear(); bars.clear();
    if (this.phase !== 'playing' && this.phase !== 'paused') return;

    // Boss telegraphs / custom drawing
    this.drawExtras(g, bars);

    // Enemy HP bars & poison indicators
    for (const e of this.enemies) {
      if (!e.active || e.isBoss) continue;
      if (e.hp < e.maxHp) {
        const w = 38;
        bars.fillStyle(0x000000, 0.6).fillRect(e.x - w / 2, e.y - e.r - 16, w, 5);
        bars.fillStyle(e.poison > 0 ? 0x84cc16 : 0xef4444, 1).fillRect(e.x - w / 2, e.y - e.r - 16, w * Math.max(0, e.hp / e.maxHp), 5);
      }
      if (e.poison > 0) {
        bars.fillStyle(0x84cc16, 0.9).fillCircle(e.x - 10, e.y - e.r - 24, 4);
      }
      if (e.stunT > 0) {
        bars.lineStyle(2, 0xfde047, 0.9).strokeCircle(e.x, e.y - e.r - 22, 10);
      }
    }

    // Crosshair
    this.crosshair.clear();
    if (!this.touchMode && this.phase === 'playing') {
      const ptr = this.input.activePointer;
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      this.crosshair.lineStyle(2, 0xf0b929, 0.8).strokeCircle(wp.x, wp.y, 12);
      this.crosshair.fillStyle(0xffffff, 0.9).fillCircle(wp.x, wp.y, 2);
    }
  }

  protected buildSkillViews(): SubSkillView[] {
    return this.skillDefs.map((s) => {
      const cd = this.cd(s.id);
      return { key: s.key, name: s.name, cd: Math.max(0, cd), cdMax: s.maxCd, ready: cd <= 0.01, color: s.color };
    });
  }

  protected syncHud(force = false) {
    const b = this.bossRef && this.bossRef.active ? this.bossRef : null;
    const extra = this.hudExtra();
    subBridge.notify({
      active: true,
      game: this.gameId,
      phase: this.phase,
      hp: Math.max(0, Math.round(this.hp)), maxHp: Math.round(this.maxHp),
      mp: Math.max(0, Math.round(this.mp)), maxMp: Math.round(this.maxMp),
      shieldHp: Math.max(0, Math.round(this.shieldHp)), maxShieldHp: Math.round(this.maxShieldHp),
      level: this.level, xp: Math.round(this.xp), xpNext: this.xpNext,
      gold: Math.floor(this.gold), kills: this.kills, runTime: this.runTime,
      actIndex: this.actIndex, stageTitle: this.stageTitle, stageSub: this.stageSub,
      objective: this.objective, killTarget: this.killTarget, portalOpen: this.portalOpen,
      bossActive: !!b, bossName: b ? this.bossName : '', bossHp: b ? Math.max(0, Math.round(b.hp)) : 0, bossMaxHp: b ? Math.round(b.maxHp) : 1, bossSub: this.bossSub,
      skills: this.buildSkillViews(),
      buffs: this.buildBuffs(),
      muted: this.audio.muted,
      isTouch: this.touchMode,
      ...extra,
    });
    void force;
  }

  update(_time: number, deltaMs: number) {
    const rawDt = Math.min(0.06, deltaMs / 1000);
    this.elapsed += rawDt;
    this.frameCount++;

    if (this.phase === 'playing') {
      if (this.justPressed.has('Escape') || this.justPressed.has('KeyP')) {
        this.pauseGame();
        this.justPressed.clear();
        return;
      }
      if (this.bannerT > 0) { this.bannerT -= rawDt; if (this.bannerT <= 0) subBridge.notify({ banner: null }); }
      if (this.barkT > 0) { this.barkT -= rawDt; if (this.barkT <= 0) subBridge.notify({ bark: null }); }
    } else if (this.phase === 'paused') {
      if (this.justPressed.has('Escape') || this.justPressed.has('KeyP')) this.resumeGame();
      this.justPressed.clear();
      return;
    } else if (this.phase === 'cutscene') {
      if (this.justPressed.has('Space')) this.advanceStory();
      this.justPressed.clear();
      this.drawOverlays();
      return;
    } else if (this.phase === 'levelup') {
      if (this.justPressed.has('Digit1')) this.pickChoice(0);
      if (this.justPressed.has('Digit2')) this.pickChoice(1);
      if (this.justPressed.has('Digit3')) this.pickChoice(2);
      this.justPressed.clear();
      this.drawOverlays();
      return;
    } else if (this.phase === 'gameover') {
      if (this.justPressed.has('Enter')) this.startStage(this.actIndex, true);
      this.justPressed.clear();
      this.drawOverlays();
      return;
    }

    if (this.phase !== 'playing') {
      this.justPressed.clear();
      this.drawOverlays();
      return;
    }

    this.handleInput();
    if (this.phase !== 'playing') {
      this.justPressed.clear();
      this.drawOverlays();
      this.syncHud(true);
      return;
    }

    if (this.hitStopT > 0) {
      this.hitStopT -= rawDt;
      this.justPressed.clear();
      this.drawOverlays();
      return;
    }

    this.accumDt = Math.min(this.accumDt + rawDt, 0.07);
    let steps = 0;
    while (this.accumDt >= 1 / 60 && steps < 4) {
      this.accumDt -= 1 / 60;
      steps++;
      this.stepCommon(1 / 60);
      if (this.phase !== 'playing') break;
      this.onFixedGame(1 / 60);
      if (this.phase !== 'playing') break;
    }
    this.justPressed.clear();

    this.haloSprite.setPosition(this.px, this.py + 6).setAlpha(0.28 + Math.sin(this.elapsed * 5) * 0.08);
    this.drawOverlays();
    this.hudT += rawDt;
    if (this.hudT >= 0.1) {
      this.hudT = 0;
      this.syncHud(true);
    }
  }

  protected openPortal() {
    this.portalOpen = true;
    this.portalSprite.setVisible(true).setPosition(this.px, this.py - 120);
    this.audio.sfx('levelup');
    this.showBanner('星门已开启！', '踏入金色传送法阵，或点击画面顶部「进入下一层」', '#f0b929');
    this.syncHud(true);
  }

  public wireActions() {
    this.bindCommonActions();
    subBridge.actions = {
      ...subBridge.actions,
      chooseCard: (idx: number) => this.pickChoice(idx),
      dash: () => this.tryDash(),
    };
  }

  public debugApi() {
    return {
      ...this.debugExtras(),
      getSnapshot: () => ({
        phase: this.phase, game: this.gameId, px: this.px, py: this.py, hp: this.hp, maxHp: this.maxHp, mp: this.mp,
        shieldHp: this.shieldHp, maxShieldHp: this.maxShieldHp, level: this.level, kills: this.kills, gold: this.gold,
        actIndex: this.actIndex, bossActive: !!(this.bossRef && this.bossRef.active), bossHp: this.bossRef?.hp || 0, bossMaxHp: this.bossRef?.maxHp || 1,
        enemies: this.enemies.filter((e) => e.active).length, eBullets: this.eBullets.filter((b) => b.active).length,
        portalOpen: this.portalOpen, fps: this.game.loop.actualFps,
      }),
      playerProbe: () => ({ x: this.px, y: this.py, z: this.py }),
      hurtPlayer: (n: number) => { this.invulnT = 0; this.dashT = 0; this.shieldHp = 0; this.hurtPlayerBase(n, this.px, this.py - 40); },
      healFull: () => { this.hp = this.maxHp; this.shieldHp = this.maxShieldHp; this.mp = this.maxMp; this.syncHud(true); },
      killBoss: () => { if (this.bossRef) { this.bossRef.hp = 1; this.damageEnemy(this.bossRef, 9999999, 'debug', true, false); } },
      setKills: (n: number) => { this.kills = n; this.syncHud(true); },
      spawnHorde: (n: number) => { for (let i = 0; i < n; i++) this.spawnFromPool(330); },
      grantXp: (n: number) => { this.gainXp(n); this.syncHud(true); },
      startStage: (i: number) => { this.phase = 'playing'; this.startStage(Math.max(0, Math.min(this.stageCount() - 1, i)), false); },
      enterPortal: () => { if (this.phase === 'playing') this.advanceStage(); },
    };
  }
}


