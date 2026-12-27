import type { ElementId } from './elements';

export type WitchId = 'elaina' | 'frieren';
export type GamePhase =
  | 'title'
  | 'playing'
  | 'levelup'
  | 'camp'
  | 'shop'
  | 'cutscene'
  | 'paused'
  | 'gameover'
  | 'victory';

export type RunMode = 'story' | 'endless' | 'sao';
export type Difficulty = 'traveler' | 'witch' | 'demon';

export interface DialogueLine {
  speaker: 'elaina' | 'frieren' | 'frieren_happy' | 'elaina_smile' | 'frieren_cast' | 'aura' | 'fern' | 'saya' | 'kirito' | 'asuna' | 'heathcliff' | 'narrator' | 'maple' | 'sally' | 'zhouyuan' | 'yaoyao';
  name?: string;
  text: string;
}

export interface StorySlide {
  image: string;
  title: string;
  subtitle?: string;
  lines: DialogueLine[];
}

export interface CampOption {
  label: string;
  desc: string;
  effectText: string;
  apply: string; // effect key handled by engine
}

export interface CampEvent {
  id: string;
  image: string;
  eyebrow: string;
  title: string;
  intro: DialogueLine[];
  options: CampOption[];
}

export interface RelicDef {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  maxLevel: number;
  icon: string; // glyph key for SVG icon renderer
  desc: (level: number) => string;
}

export interface BlessingDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  maxLevel: number;
}

export interface Modifiers {
  elainaBolts: number;
  zoltPierce: number;
  power: number; // multiplier 1 +
  moveSpeed: number; // multiplier
  dashCooldown: number; // multiplier
  magnetRange: number; // px
  goldGain: number; // multiplier
  xpGain: number; // multiplier
  resonanceGain: number; // multiplier
  assistCooldown: number; // multiplier
  whirlwindDuration: number; // seconds
  reflectDamage: number; // multiplier
  bounce: number; // extra bounces for Elaina bolts
  frost: number; // slow factor per hit (0..0.5)
  critChance: number; // 0..0.5
  mimicSafe: boolean;
  lifestealChance: number;
  orbitals: number;
  comboGain: number; // rotating star shields count
}

export interface HudSnapshot {
  phase: GamePhase;
  activeGame: 'witch' | 'bofuri' | 'yuan' | 'wistoria';
  launcherTab: 'witch' | 'bofuri' | 'yuan' | 'wistoria' | 'atelier' | 'cards';
  elemInfusion: ElementId;
  elemMastery: number;
  lastReaction: string;
  lunarActive: boolean;
  reactionCount: number;
  runMode: RunMode;
  difficulty: Difficulty;
  actIndex: number; // 0-based
  actTitle: string;
  actSubtitle: string;
  objective: string;
  kills: number;
  killTarget: number;
  portalOpen: boolean;
  actElapsed: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossSub: string;
  hp: number;
  maxHp: number;
  gold: number;
  level: number;
  xp: number;
  xpNext: number;
  resonance: number; // 0..100
  activeWitch: WitchId;
  specialCd: number; // seconds remaining
  specialMax: number;
  dashCd: number;
  swapCd: number;
  fernCd: number;
  sayaCd: number;
  buffs: { id: string; icon: string; name: string; level: number }[];
  levelOptions: BlessingDef[];
  shopItems: { relic: RelicDef; cost: number; sold: boolean }[];
  shopHealCost: number;
  shopHealAmount: number;
  campEvent: CampEvent | null;
  storySlides: StorySlide[];
  storyIndex: number;
  storyLineIdx: number;
  storyContext: string; // 'prologue' | 'act_clear' | 'preboss' | 'ending'
  victoryStats: { timeSec: number; kills: number; level: number; goldEarned: number; rank: string; actReached: number } | null;
  muted: boolean;
  autoAim: boolean;
  banner: { title: string; sub: string; color: string } | null;
  bark: { witch: string; text: string } | null;
  finaleActive: boolean;
  finaleProgress: number; // 0..100
  finaleTimeLeft: number;
  endlessWave: number;
  highScore: number;
  unlockedCodex: string[];
  isTouch: boolean;
  comboGauge: number;
  kiritoCd: number;
  asunaCd: number;
  hitCount: number;
  hitLabel: string;
  cutin: { stage: 'elaina' | 'frieren'; title: string; sub: string; quote: string; color: string } | null;
}
