import { P_ITEMS } from './pData';

export interface SocialState {
  level: number;
  points: number;
  doneStories: number;
}

export interface PRunState {
  day: number;
  seed: number;
  nodes: import('./pData').PMapNode[];
  currentNodeId: string | null; // 上一个已完成节点 id（null 表示尚未进入任何节点，可选 col 0 或 col 1 起点）
  visitedNodeIds: string[];
  blessings: string[];
  partyHp: Record<string, { hp: number; mp: number }>;
  battlesInRun: number;
}

export interface PStats {
  battlesWon: number;
  allOuts: number;
  oneMores: number;
  fusions: number;
  weaknessesHit: number;
}

export interface PSave {
  version: number;
  gold: number;
  partyLevel: number;
  exp: number;
  unlockedPersonas: string[];
  personaExtraSkills: Record<string, string[]>;
  foolLoadout: string[];
  team: string[]; // 除伊蕾娜外的 3 名队友 id
  items: Record<string, number>;
  social: Record<string, SocialState>;
  completedDays: number[];
  questsClaimed: string[];
  stats: PStats;
  currentRun: PRunState | null;
  totalSocialTalks: number;
}

const KEY = 'grimoire_persona_save_v1';

export function expNeeded(level: number): number {
  return Math.max(60, 110 + (level - 4) * 45);
}

export function socialPointsNeeded(level: number): number {
  return level * 3;
}

export function createInitialSave(): PSave {
  const social: Record<string, SocialState> = {};
  for (const id of ['frieren', 'roxy', 'megumin', 'will', 'maple', 'fern', 'elfaria']) {
    social[id] = { level: 1, points: 0, doneStories: 0 };
  }
  const items: Record<string, number> = {};
  for (const it of P_ITEMS) items[it.id] = 0;
  items.it_potion = 6;
  items.it_hi_potion = 2;
  items.it_sp_gel = 3;
  items.it_revive = 1;
  items.it_patra = 2;
  items.it_smoke = 1;
  return {
    version: 1,
    gold: 260,
    partyLevel: 4,
    exp: 0,
    unlockedPersonas: ['p_fool', 'p_magician', 'p_chariot'],
    personaExtraSkills: {},
    foolLoadout: ['p_fool', 'p_magician', 'p_chariot'],
    team: ['frieren', 'fern', 'roxy'],
    items,
    social,
    completedDays: [],
    questsClaimed: [],
    stats: { battlesWon: 0, allOuts: 0, oneMores: 0, fusions: 0, weaknessesHit: 0 },
    currentRun: null,
    totalSocialTalks: 0,
  };
}

export function loadSave(): PSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<PSave>;
    const base = createInitialSave();
    const merged: PSave = {
      ...base,
      ...parsed,
      items: { ...base.items, ...(parsed.items || {}) },
      social: { ...base.social },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      personaExtraSkills: { ...(parsed.personaExtraSkills || {}) },
    };
    for (const k of Object.keys(base.social)) {
      if (parsed.social && parsed.social[k]) merged.social[k] = { ...base.social[k], ...parsed.social[k] };
    }
    // 保证出战配置合法
    merged.foolLoadout = merged.foolLoadout.filter((id) => merged.unlockedPersonas.includes(id)).slice(0, 4);
    for (const id of merged.unlockedPersonas) {
      if (merged.foolLoadout.length >= 4) break;
      if (!merged.foolLoadout.includes(id)) merged.foolLoadout.push(id);
    }
    if (merged.foolLoadout.length === 0) merged.foolLoadout = ['p_fool'];
    merged.team = merged.team.filter((id) => id !== 'elaina' && base.social[id]).slice(0, 3);
    for (const id of Object.keys(base.social)) {
      if (merged.team.length >= 3) break;
      if (!merged.team.includes(id)) merged.team.push(id);
    }
    return merged;
  } catch {
    return createInitialSave();
  }
}

export function persistSave(save: PSave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // 隐私模式忽略
  }
}

export function wipeSave(): PSave {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  return createInitialSave();
}

export function grantExp(save: PSave, amount: number): number {
  save.exp += Math.max(0, Math.round(amount));
  let ups = 0;
  while (save.exp >= expNeeded(save.partyLevel) && ups < 30) {
    save.exp -= expNeeded(save.partyLevel);
    save.partyLevel += 1;
    ups += 1;
  }
  return ups;
}
