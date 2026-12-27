// Shared bridge for standalone sub-games: BOFURI (ShieldScene) & Yuan Zun (YuanScene).

export type SubGameId = 'bofuri' | 'yuan' | 'wistoria';
export type SubPhase = 'cutscene' | 'playing' | 'levelup' | 'camp' | 'paused' | 'gameover' | 'victory';

export interface ChoiceCard {
  id: string;
  name: string;
  sub: string;
  icon: string;
  color: string;
  desc: string;
  tag: string;
  level: number;
  maxLevel: number;
}

export interface SubSkillView {
  key: string;
  name: string;
  cd: number;
  cdMax: number;
  ready: boolean;
  color: string;
  active?: boolean;
}

export interface SubHud {
  active: boolean;
  game: SubGameId;
  phase: SubPhase;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  shieldHp: number;
  maxShieldHp: number;
  def: number;
  atk: number;
  moveSpeed: number;
  level: number;
  xp: number;
  xpNext: number;
  gold: number;
  kills: number;
  runTime: number;
  actIndex: number;
  stageTitle: string;
  stageSub: string;
  objective: string;
  killTarget: number;
  portalOpen: boolean;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossSub: string;
  guard: boolean;
  parryWindow: boolean;
  formLabel: string;
  resonance: number;
  ultTimeLeft: number;
  devourCharges: number;
  maxDevourCharges: number;
  runeCount: number;
  tribulationLeft: number;
  qiPct: number;
  activeHero: string;
  heroColor: string;
  partnerName: string;
  skills: SubSkillView[];
  buffs: { id: string; name: string; level: number; color: string }[];
  choices: ChoiceCard[];
  campTitle: string;
  campEyebrow: string;
  campImage: string;
  campLines: { speaker: string; name: string; text: string; color: string }[];
  campOptions: { label: string; desc: string; effectText: string }[];
  storySlides: { image: string; title: string; subtitle?: string; lines: { speaker: string; text: string; name?: string; color?: string }[] }[];
  storyIndex: number;
  storyLineIdx: number;
  storyContext: string;
  victoryStats: { timeSec: number; kills: number; level: number; gold: number; rank: string; extraLabel: string; extraValue: string } | null;
  banner: { title: string; sub: string; color: string } | null;
  bark: { who: string; name: string; text: string; color: string } | null;
  muted: boolean;
  isTouch: boolean;
  extraStatLabel: string;
  extraStatValue: string;
  hint: string;
  partnerKey?: string;
  elemLabel?: string;
  elemColor?: string;
}

export interface SubActions {
  togglePause: () => void;
  resume: () => void;
  returnToHub: () => void;
  retry: () => void;
  restartRun: () => void;
  chooseCard: (idx: number) => void;
  campChoose: (idx: number) => void;
  continueStory: () => void;
  enterPortal: () => void;
  toggleMute: () => void;
  dash: () => void;
  switchHero: () => void;
  castE: () => void;
  castR: () => void;
  castUlt: () => void;
  castAssist1: () => void;
  castAssist2: () => void;
  setGuard: (holding: boolean) => void;
  holdFormKey: (holding: boolean) => void; // F key for touch guard/rune hold
  touchDash: () => void;
}

const initial: SubHud = {
  active: false,
  game: 'bofuri',
  phase: 'playing',
  hp: 100, maxHp: 100, mp: 100, maxMp: 100, shieldHp: 60, maxShieldHp: 60,
  def: 128, atk: 10, moveSpeed: 220,
  level: 1, xp: 0, xpNext: 30, gold: 0, kills: 0, runTime: 0,
  actIndex: 0, stageTitle: '', stageSub: '', objective: '', killTarget: 30, portalOpen: false,
  bossActive: false, bossName: '', bossHp: 0, bossMaxHp: 1, bossSub: '',
  guard: false, parryWindow: false, formLabel: '', resonance: 0, ultTimeLeft: 0,
  devourCharges: 10, maxDevourCharges: 10, runeCount: 0, tribulationLeft: 0, qiPct: 0,
  activeHero: '梅普露', heroColor: '#a855f7', partnerName: '莎莉',
  skills: [], buffs: [], choices: [],
  campTitle: '', campEyebrow: '', campImage: '', campLines: [], campOptions: [],
  storySlides: [], storyIndex: 0, storyLineIdx: 0, storyContext: '',
  victoryStats: null, banner: null, bark: null,
  muted: false, isTouch: false, extraStatLabel: '', extraStatValue: '', hint: '',
};

const listeners = new Set<() => void>();

export const subBridge = {
  snapshot: initial,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  getSnapshot() {
    return subBridge.snapshot;
  },
  notify(partial: Partial<SubHud>) {
    subBridge.snapshot = { ...subBridge.snapshot, ...partial };
    listeners.forEach((fn) => fn());
  },
  actions: {
    togglePause: () => {}, resume: () => {}, returnToHub: () => {}, retry: () => {}, restartRun: () => {},
    chooseCard: () => {}, campChoose: () => {}, continueStory: () => {}, enterPortal: () => {}, toggleMute: () => {},
    dash: () => {}, switchHero: () => {}, castE: () => {}, castR: () => {}, castUlt: () => {},
    castAssist1: () => {}, castAssist2: () => {}, setGuard: () => {}, holdFormKey: () => {}, touchDash: () => {},
  } as SubActions,
  touch: { moveX: 0, moveY: 0 },
};
