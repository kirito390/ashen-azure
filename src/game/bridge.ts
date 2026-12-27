import { HudSnapshot, Difficulty, RunMode } from './types';
import type { ElementId } from './elements';
import { ACTS } from './content';

export interface GameActions {
  startStory: (diff?: Difficulty, mode?: RunMode) => void;
  startEndless: (diff?: Difficulty) => void;
  watchPrologue: () => void;
  continueStory: () => void;
  selectBlessing: (idx: number) => void;
  campChoose: (idx: number) => void;
  openShopFromCamp: () => void;
  buyRelic: (idx: number) => void;
  buyShopHeal: () => void;
  leaveShop: () => void;
  togglePause: () => void;
  resume: () => void;
  returnToTitle: () => void;
  retryCurrentAct: () => void;
  switchWitch: () => void;
  selectWitch: (w: 'elaina' | 'frieren') => void;
  castSpecial: () => void;
  triggerUlt: () => void;
  castFern: () => void;
  castSaya: () => void;
  holdFinale: (holding: boolean) => void;
  toggleMute: () => void;
  toggleAutoAim: () => void;
  dash: () => void;
  enterPortal: () => void;
  startSao: (diff?: Difficulty) => void;
  triggerCombo: () => void;
  castKirito: () => void;
  castAsuna: () => void;
  skipCutin: () => void;
  startBofuri: () => void;
  startYuan: () => void;
  startWistoria: () => void;
  returnToHub: () => void;
  cycleElement: (el?: ElementId) => void;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  firing: boolean;
}

export interface Bridge {
  snapshot: HudSnapshot;
  subscribe: (fn: () => void) => () => void;
  getSnapshot: () => HudSnapshot;
  notify: (next: Partial<HudSnapshot>, immediate?: boolean) => void;
  actions: GameActions;
  touch: TouchInputState;
  // Set by engine boot
  bindEngine: (handlers: Partial<GameActions>) => void;
}

const initialSnapshot: HudSnapshot = {
  phase: 'title',
  activeGame: 'witch',
  launcherTab: 'witch',
  elemInfusion: 'anemo',
  elemMastery: 0,
  lastReaction: '',
  lunarActive: false,
  reactionCount: 0,
  runMode: 'story',
  difficulty: 'witch',
  actIndex: 0,
  actTitle: ACTS[0].title,
  actSubtitle: ACTS[0].subtitle,
  objective: '击败魔物，收集金币与魔法书',
  kills: 0,
  killTarget: ACTS[0].killTarget,
  portalOpen: false,
  actElapsed: 0,
  bossActive: false,
  bossName: '',
  bossHp: 0,
  bossMaxHp: 1,
  bossSub: '',
  hp: 100,
  maxHp: 100,
  gold: 0,
  level: 1,
  xp: 0,
  xpNext: 40,
  resonance: 0,
  activeWitch: 'elaina',
  specialCd: 0,
  specialMax: 6.5,
  dashCd: 0,
  swapCd: 0,
  fernCd: 0,
  sayaCd: 0,
  buffs: [],
  levelOptions: [],
  shopItems: [],
  shopHealCost: 35,
  shopHealAmount: 45,
  campEvent: null,
  storySlides: [],
  storyIndex: 0,
  storyLineIdx: 0,
  storyContext: '',
  victoryStats: null,
  muted: false,
  autoAim: true,
  banner: null,
  bark: null,
  finaleActive: false,
  finaleProgress: 0,
  finaleTimeLeft: 0,
  endlessWave: 1,
  highScore: 0,
  unlockedCodex: ['elaina', 'frieren'],
  isTouch: false,
  comboGauge: 65,
  kiritoCd: 0,
  asunaCd: 0,
  hitCount: 0,
  hitLabel: '',
  cutin: null,
};

const listeners = new Set<() => void>();
let lastNotifyTime = 0;
let pendingTimer: number | null = null;

// Set by React modal overlays so Space on title never starts a run behind an open modal.
export const uiModalState = { open: false };

export const bridge: Bridge = {
  snapshot: initialSnapshot,
  subscribe(fn) {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  },
  getSnapshot() {
    return bridge.snapshot;
  },
  notify(partial, immediate = true) {
    bridge.snapshot = { ...bridge.snapshot, ...partial };
    const now = performance.now();
    if (immediate || now - lastNotifyTime > 90) {
      lastNotifyTime = now;
      listeners.forEach((fn) => fn());
    } else if (pendingTimer === null) {
      pendingTimer = window.setTimeout(() => {
        pendingTimer = null;
        lastNotifyTime = performance.now();
        listeners.forEach((fn) => fn());
      }, 90);
    }
  },
  actions: {
    startStory: () => {}, startEndless: () => {}, watchPrologue: () => {}, continueStory: () => {},
    selectBlessing: () => {}, campChoose: () => {}, openShopFromCamp: () => {}, buyRelic: () => {},
    buyShopHeal: () => {}, leaveShop: () => {}, togglePause: () => {}, resume: () => {}, returnToTitle: () => {},
    retryCurrentAct: () => {}, switchWitch: () => {}, selectWitch: () => {}, castSpecial: () => {},
    triggerUlt: () => {}, castFern: () => {}, castSaya: () => {}, holdFinale: () => {}, toggleMute: () => {},
    toggleAutoAim: () => {}, dash: () => {}, enterPortal: () => {},
    startSao: () => {}, triggerCombo: () => {}, castKirito: () => {}, castAsuna: () => {}, skipCutin: () => {},
    startBofuri: () => {}, startYuan: () => {}, startWistoria: () => {}, returnToHub: () => {}, cycleElement: () => {},
  },
  touch: { moveX: 0, moveY: 0, firing: false },
  bindEngine(handlers) {
    Object.assign(bridge.actions, handlers);
  },
};
