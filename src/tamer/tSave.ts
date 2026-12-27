import { SPECIES_MAP, T_ITEM_MAP } from './tData';

export interface TMonInst {
  uid: string;
  speciesId: string;
  level: number;
  exp: number;
  hp: number;
  shiny: boolean;
  friendship: number;
}

export interface TStats {
  caught: number;
  shinyCaught: number;
  battlesWon: number;
  throws: number;
  escapes: number;
  evolutions: number;
}

export interface TSave {
  version: number;
  starterChosen: boolean;
  rivalWon: boolean;
  gold: number;
  items: Record<string, number>;
  party: TMonInst[];
  box: TMonInst[];
  activeMonUid: string;
  activeTeamUids: string[];
  badges: string[];
  dexCaught: string[];
  dexSeen: string[];
  storyStage: number; // 0 选初始, 1 抓第一只教学, 2 洛琪希道馆, 3 桐人劲敌, 4 梅普露道馆, 5 惠惠道馆, 6 菲伦道馆, 7 大师联赛, 8 通关自由模式
  leagueRound: number; // 0 八强, 1 半决赛, 2 决赛
  championships: number;
  currentMapId: string;
  stats: TStats;
}

const KEY = 'grimoire_tamer_save_v1';

let uidCounter = 1;
export function newMonUid(): string {
  uidCounter += 1;
  return `m_${Date.now().toString(36)}_${uidCounter}_${Math.floor(Math.random() * 9999)}`;
}

export function expNeeded(lv: number): number {
  return Math.round(24 + lv * 20);
}

export function monStats(speciesId: string, level: number, shiny: boolean) {
  const sp = SPECIES_MAP[speciesId];
  const scale = 1 + (level - 1) * 0.088;
  const sm = shiny ? 1.14 : 1;
  const maxHp = Math.round(sp.baseHp * scale * 1.45 * sm);
  const atk = Math.round(sp.baseAtk * scale * sm);
  const def = Math.round(sp.baseDef * scale * sm);
  const spd = Math.round(sp.baseSpd * (1 + (level - 1) * 0.05) * sm);
  return { maxHp, atk, def, spd };
}

export function createMon(speciesId: string, level: number, shiny = false): TMonInst {
  const st = monStats(speciesId, level, shiny);
  return { uid: newMonUid(), speciesId, level, exp: 0, hp: st.maxHp, shiny, friendship: 20 };
}

export function monDisplayName(m: TMonInst): string {
  return (m.shiny ? '✦' : '') + (SPECIES_MAP[m.speciesId]?.name || m.speciesId);
}

export function grantMonExp(mon: TMonInst, amount: number): { levels: number; canEvolveLv: boolean } {
  let lvUps = 0;
  const sp = SPECIES_MAP[mon.speciesId];
  const oldMax = monStats(mon.speciesId, mon.level, mon.shiny).maxHp;
  mon.exp += Math.max(0, Math.round(amount));
  while (mon.exp >= expNeeded(mon.level) && mon.level < 60) {
    mon.exp -= expNeeded(mon.level);
    mon.level += 1;
    lvUps += 1;
  }
  const newMax = monStats(mon.speciesId, mon.level, mon.shiny).maxHp;
  if (newMax > oldMax) mon.hp += (newMax - oldMax);
  mon.hp = Math.min(mon.hp, newMax);
  const canEvolveLv = !!(sp.evolveTo && sp.evolveLv && mon.level >= sp.evolveLv && !sp.evolveStone);
  return { levels: lvUps, canEvolveLv };
}

export function healAllParty(save: TSave): void {
  for (const m of save.party) {
    m.hp = monStats(m.speciesId, m.level, m.shiny).maxHp;
  }
}

export function createInitialSave(): TSave {
  return {
    version: 1,
    starterChosen: false,
    rivalWon: false,
    gold: 520,
    items: {
      ball_std: 12,
      ball_super: 3,
      ball_elem: 2,
      food: 3,
      spray: 2,
      potion: 5,
      stone: 1,
    },
    party: [],
    box: [],
    activeMonUid: '',
    activeTeamUids: [],
    badges: [],
    dexCaught: [],
    dexSeen: [],
    storyStage: 0,
    leagueRound: 0,
    championships: 0,
    currentMapId: 'forest',
    stats: { caught: 0, shinyCaught: 0, battlesWon: 0, throws: 0, escapes: 0, evolutions: 0 },
  };
}

export function loadSave(): TSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createInitialSave();
    const p = JSON.parse(raw) as Partial<TSave>;
    const base = createInitialSave();
    const merged: TSave = {
      ...base, ...p,
      items: { ...base.items, ...(p.items || {}) },
      stats: { ...base.stats, ...(p.stats || {}) },
      party: Array.isArray(p.party) ? p.party.filter((m) => m && SPECIES_MAP[m.speciesId]) : [],
      box: Array.isArray(p.box) ? p.box.filter((m) => m && SPECIES_MAP[m.speciesId]) : [],
      badges: Array.isArray(p.badges) ? p.badges : [],
      dexCaught: Array.isArray(p.dexCaught) ? p.dexCaught : [],
      dexSeen: Array.isArray(p.dexSeen) ? p.dexSeen : [],
    };
    for (const m of [...merged.party, ...merged.box]) {
      const mx = monStats(m.speciesId, m.level, m.shiny).maxHp;
      if (m.hp <= 0) m.hp = Math.max(1, Math.round(mx * 0.3));
      m.hp = Math.min(m.hp, mx);
    }
    if (merged.party.length > 0 && !merged.party.some((m) => m.uid === merged.activeMonUid)) {
      merged.activeMonUid = merged.party[0].uid;
    }
    merged.activeTeamUids = Array.isArray(p.activeTeamUids)
      ? p.activeTeamUids.filter((u) => merged.party.some((m) => m.uid === u)).slice(0, 3)
      : [];
    return merged;
  } catch {
    return createInitialSave();
  }
}

export function persistSave(s: TSave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // ignore quota
  }
}

export function wipeSave(): TSave {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return createInitialSave();
}

export function addCaughtMon(save: TSave, mon: TMonInst): 'party' | 'box' {
  if (!save.dexSeen.includes(mon.speciesId)) save.dexSeen.push(mon.speciesId);
  if (!save.dexCaught.includes(mon.speciesId)) save.dexCaught.push(mon.speciesId);
  save.stats.caught += 1;
  if (mon.shiny) save.stats.shinyCaught += 1;
  if (save.party.length < 6) {
    save.party.push(mon);
    if (!save.activeMonUid) save.activeMonUid = mon.uid;
    if (!save.activeTeamUids.includes(mon.uid) && save.activeTeamUids.length < 3) save.activeTeamUids.push(mon.uid);
    return 'party';
  }
  save.box.push(mon);
  return 'box';
}

export function totalBalls(save: TSave): number {
  return Object.keys(save.items).filter((id) => T_ITEM_MAP[id]?.kind === 'ball').reduce((s, id) => s + (save.items[id] || 0), 0);
}
