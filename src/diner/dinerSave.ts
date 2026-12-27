import type { IngredientId } from './dinerData';
import { CHAPTERS, INGREDIENTS, RECIPES } from './dinerData';

export interface DinerSave {
  gold: number;
  pantry: Partial<Record<IngredientId, number>>;
  freshPool: Partial<Record<IngredientId, number>>; // sum of freshness of each unit in pantry
  unlockedRecipes: string[];
  completedDays: number[];
  affinity: Record<string, number>;  // 0..100
  tolerance: Record<string, number>; // marcille growth 0..6
  tastedCount: Record<string, number>;
  codexDishes: Record<string, { count: number; bestScore: number; bestQuality: string; lastDishArt: string }>;
  customLog: { name: string; art: string; score: number; quality: string; at: number }[];
  bestScore: number;
  activeBuff: string | null;
  totalCooked: number;
  chaptersClearedAllNotified?: boolean;
}

const LS_KEY = 'grimoire_diner_save_v1';

export function createDefaultSave(): DinerSave {
  // Starter pantry: enough for immediate Day 1 hotpot test if desired, but expedition gives fresh high-quality ones
  const pantry: Partial<Record<IngredientId, number>> = { mushroom: 2, scorpion: 1, slime: 1, salt: 2, herb: 1 };
  const freshPool: Partial<Record<IngredientId, number>> = {};
  for (const k of Object.keys(pantry) as IngredientId[]) freshPool[k] = (pantry[k] || 0) * 88;
  return {
    gold: 60,
    pantry,
    freshPool,
    unlockedRecipes: ['r_hotpot', 'r_slime'],
    completedDays: [],
    affinity: { laios: 12, marcille: 8, senshi: 16, chilchuck: 10, elaina: 12, frieren: 12, luna: 0 },
    tolerance: { marcille: 0 },
    tastedCount: {},
    codexDishes: {},
    customLog: [],
    bestScore: 0,
    activeBuff: null,
    totalCooked: 0,
  };
}

export function loadSave(): DinerSave {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<DinerSave>;
    const base = createDefaultSave();
    const merged: DinerSave = {
      ...base,
      ...parsed,
      pantry: { ...base.pantry, ...(parsed.pantry || {}) },
      freshPool: { ...base.freshPool, ...(parsed.freshPool || {}) },
      affinity: { ...base.affinity, ...(parsed.affinity || {}) },
      tolerance: { ...base.tolerance, ...(parsed.tolerance || {}) },
      tastedCount: { ...(parsed.tastedCount || {}) },
      codexDishes: { ...(parsed.codexDishes || {}) },
      customLog: Array.isArray(parsed.customLog) ? parsed.customLog : [],
      unlockedRecipes: Array.isArray(parsed.unlockedRecipes) ? Array.from(new Set([...base.unlockedRecipes, ...parsed.unlockedRecipes])) : base.unlockedRecipes,
      completedDays: Array.isArray(parsed.completedDays) ? parsed.completedDays : [],
    };
    return merged;
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(s: DinerSave): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

export function addPantry(s: DinerSave, id: IngredientId, qty: number, fresh = 95): void {
  if (qty <= 0) return;
  s.pantry[id] = (s.pantry[id] || 0) + qty;
  s.freshPool[id] = (s.freshPool[id] || 0) + qty * fresh;
}

// Consume qty from pantry, returns average freshness (0-100) or -1 if insufficient
export function consumePantry(s: DinerSave, id: IngredientId, qty: number): number {
  const have = s.pantry[id] || 0;
  if (have < qty) return -1;
  const pool = s.freshPool[id] || have * 90;
  const avg = have > 0 ? pool / have : 90;
  const left = have - qty;
  s.pantry[id] = left;
  s.freshPool[id] = left * avg;
  if (left === 0) { delete s.pantry[id]; delete s.freshPool[id]; }
  return avg;
}

export function pantryAvgFresh(s: DinerSave, id: IngredientId): number {
  const q = s.pantry[id] || 0;
  return q > 0 ? (s.freshPool[id] || q * 90) / q : 0;
}

export function canCookRecipe(s: DinerSave, recipeId: string): boolean {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return false;
  return r.needs.every((n) => (s.pantry[n.id] || 0) >= n.qty);
}

export function unlockRecipesForDay(s: DinerSave, day: number): void {
  for (const ch of CHAPTERS) {
    if (ch.day <= day) {
      for (const r of ch.unlockRecipes) {
        if (!s.unlockedRecipes.includes(r)) s.unlockedRecipes.push(r);
      }
    }
  }
  for (const r of RECIPES) {
    if (r.dayUnlock <= day && !s.unlockedRecipes.includes(r.id)) s.unlockedRecipes.push(r.id);
  }
}

// Shop emergency restock for missing ingredients (prevent any soft-lock!)
export function buyIngredient(s: DinerSave, id: IngredientId, qty = 1): boolean {
  const price = INGREDIENTS[id].price * qty;
  if (s.gold < price) return false;
  s.gold -= price;
  addPantry(s, id, qty, 92);
  return true;
}

export function sellIngredient(s: DinerSave, id: IngredientId, qty = 1): boolean {
  if ((s.pantry[id] || 0) < qty) return false;
  consumePantry(s, id, qty);
  s.gold += Math.max(1, Math.round(INGREDIENTS[id].price * 0.6)) * qty;
  return true;
}
