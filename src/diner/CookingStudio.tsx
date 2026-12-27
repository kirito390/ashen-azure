import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Sparkles, ChefHat, ArrowLeft, ShoppingBag, CheckCircle2, AlertTriangle, Star, Zap } from 'lucide-react';
import { assetUrl } from '../game/config';
import {
  INGREDIENTS, METHOD_META, RECIPES,
} from './dinerData';
import type { CookMethod, DishResult, IngredientId, Recipe } from './dinerData';
import { buyIngredient, canCookRecipe, consumePantry, pantryAvgFresh } from './dinerSave';
import type { DinerSave } from './dinerSave';
import type { DinerAudio } from './dinerAudio';

interface Props {
  save: DinerSave;
  preferredRecipeId?: string;
  chapterGoalDishId?: string;
  audio: DinerAudio;
  onCooked: (dish: DishResult) => void;
  onSaveMutate: (mutator: (s: DinerSave) => void) => void;
  onBack: () => void;
}

type Stage = 'select' | 'prep' | 'heat' | 'season';

const SEASONING_IDS: IngredientId[] = ['salt', 'chili', 'herb', 'honey'];

function clamp(v: number, lo: number, hi: number) { return Math.max(lo, Math.min(hi, v)); }

export const CookingStudio: React.FC<Props> = ({
  save, preferredRecipeId, chapterGoalDishId, audio, onCooked, onSaveMutate, onBack,
}) => {
  const unlocked = useMemo(() => {
    const list = RECIPES.filter((r) => save.unlockedRecipes.includes(r.id));
    list.sort((a, b) => {
      if (a.id === chapterGoalDishId) return -1;
      if (b.id === chapterGoalDishId) return 1;
      if (a.id === preferredRecipeId) return -1;
      if (b.id === preferredRecipeId) return 1;
      return a.dayUnlock - b.dayUnlock;
    });
    return list;
  }, [save.unlockedRecipes, chapterGoalDishId, preferredRecipeId]);

  const [stage, setStage] = useState<Stage>('select');
  const [recipeId, setRecipeId] = useState<string>(() => {
    if (chapterGoalDishId && save.unlockedRecipes.includes(chapterGoalDishId)) return chapterGoalDishId;
    if (preferredRecipeId && save.unlockedRecipes.includes(preferredRecipeId)) return preferredRecipeId;
    return unlocked[0]?.id || 'r_hotpot';
  });
  const recipe: Recipe = useMemo(() => RECIPES.find((r) => r.id === recipeId) || unlocked[0] || RECIPES[0], [recipeId, unlocked]);

  const [seasonings, setSeasonings] = useState<IngredientId[]>(['salt']);
  const [blanch, setBlanch] = useState(false);
  const [extraIng, setExtraIng] = useState<IngredientId | ''>('');

  // Prep stage state
  const [cutIdx, setCutIdx] = useState(0);
  const [cutResults, setCutResults] = useState<{ grade: 'perfect' | 'good' | 'miss'; score: number }[]>([]);
  const [cutFeedback, setCutFeedback] = useState<{ text: string; color: string } | null>(null);
  const markerRef = useRef(50);
  const [markerUi, setMarkerUi] = useState(50);
  const rafRef = useRef<number>(0);
  const sessionTokenRef = useRef(0);
  const prepTimeRef = useRef(0);
  const [zoneCenter, setZoneCenter] = useState(50);
  const isToxicCooking = useMemo(() => recipe.needs.some((n) => INGREDIENTS[n.id].toxicity >= 2), [recipe]);

  // Heat stage state
  const [heat, setHeat] = useState(45);
  const heatRef = useRef(45);
  const holdingFireRef = useRef(false);
  const [holdingFireUi, setHoldingFireUi] = useState(false);
  const heatElapsedRef = useRef(0);
  const [heatElapsedUi, setHeatElapsedUi] = useState(0);
  const heatInBandRef = useRef(0);
  const [heatLogMsg, setHeatLogMsg] = useState('按住「添柴鼓风」升温，松开自然降温，让指针留在绿色火候带内！');
  const flipWindowRef = useRef<{ nextAt: number; openUntil: number; hits: number; total: number; resolved: boolean }>({ nextAt: 2.6, openUntil: 0, hits: 0, total: 0, resolved: true });
  const [flipOpenUi, setFlipOpenUi] = useState(false);
  const [flipCountUi, setFlipCountUi] = useState({ hits: 0, total: 0 });

  // Season stage state
  const [seasonLevel, setSeasonLevel] = useState(32);
  const [usedSeasonings, setUsedSeasonings] = useState<IngredientId[]>([]);
  const [seasonMsg, setSeasonMsg] = useState('点击森西常备调味架撒料（免费不限量，出锅只扣魔物主食材）：让咸鲜指针进入金色「黄金咸鲜带」（55~78）！');

  const HEAT_DURATION = 10;

  // rAF loops for prep & heat stages
  useEffect(() => {
    if (stage !== 'prep' && stage !== 'heat') return;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (stage === 'prep') {
        prepTimeRef.current += dt;
        const t = prepTimeRef.current;
        const speed = 58 + cutIdx * 12 + (isToxicCooking ? 12 : 0);
        // ping-pong 0..100
        const phase = (t * speed) % 200;
        const pos = phase <= 100 ? phase : 200 - phase;
        markerRef.current = pos;
        setMarkerUi(pos);
      } else if (stage === 'heat') {
        const hold = holdingFireRef.current;
        const cur = heatRef.current;
        const next = clamp(cur + (hold ? 46 : -24) * dt, 0, 100);
        heatRef.current = next;
        setHeat(next);

        const baseTarget = recipe.method === 'grill' || recipe.method === 'fry' ? 76 : recipe.method === 'steam' ? 58 : 64;
        const inBand = Math.abs(next - baseTarget) <= 11;
        if (inBand) heatInBandRef.current += dt;

        heatElapsedRef.current += dt;
        setHeatElapsedUi(heatElapsedRef.current);

        // Flip windows every ~2.8s
        const fw = flipWindowRef.current;
        const el = heatElapsedRef.current;
        if (fw.resolved && el >= fw.nextAt) {
          fw.resolved = false; fw.openUntil = el + 1.15; fw.total += 1; setFlipCountUi({ hits: fw.hits, total: fw.total });
        }
        if (!fw.resolved && el > fw.openUntil) {
          fw.resolved = true; fw.nextAt = el + 2.1; setFlipOpenUi(false);
        } else {
          setFlipOpenUi(!fw.resolved);
        }

        if (Math.floor(el * 2) !== Math.floor((el - dt) * 2)) {
          setHeatLogMsg(
            next > 90 ? '🔥 火太猛啦！快松手别添柴，锅边开始冒黑烟了！'
              : next < baseTarget - 14 ? '💧 火力偏弱，香味还没完全激发——按住「添柴鼓风」加把火！'
                : inBand ? '✨ 火候正好！油脂滋滋作响，鲜味正在疯狂释放！'
                  : '🌡️ 接近理想火候了，稳住手感！',
          );
        }

        if (heatElapsedRef.current >= HEAT_DURATION) {
          finishHeat();
          return; // finishHeat changes stage
        }
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [stage, cutIdx, isToxicCooking, recipe.method]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll to top whenever stage changes (so mobile viewport never stays half-scrolled)
  useEffect(() => {
    const sc = document.querySelector('.dn-standalone-wrap') as HTMLElement | null;
    if (sc) sc.scrollTop = 0;
  }, [stage]);

  // Keyboard shortcuts in cooking
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (stage !== 'select') { setStage('select'); resetStageStates(); } else onBack(); return; }
      if (stage === 'prep' && (e.code === 'Space' || e.key === 'j' || e.key === 'J')) { e.preventDefault(); doCut(); }
      if (stage === 'heat') {
        if (e.code === 'Space' || e.key === 'j' || e.key === 'J') { e.preventDefault(); holdingFireRef.current = true; setHoldingFireUi(true); }
        if (e.key === 'f' || e.key === 'F') doFlip();
      }
      if (stage === 'season' && e.code === 'Space') { e.preventDefault(); void finishSeason(); }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'j' || e.key === 'J') { holdingFireRef.current = false; setHoldingFireUi(false); }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKeyUp, true);
    };
  }, [stage, cutIdx, cutResults, recipeId, zoneCenter]); // eslint-disable-line react-hooks/exhaustive-deps

  function resetStageStates() {
    setCutIdx(0); setCutResults([]); setCutFeedback(null);
    prepTimeRef.current = 0;
    setHeat(45); heatRef.current = 45;
    heatElapsedRef.current = 0; setHeatElapsedUi(0); heatInBandRef.current = 0;
    flipWindowRef.current = { nextAt: 2.6, openUntil: 0, hits: 0, total: 0, resolved: true };
    setFlipOpenUi(false); setFlipCountUi({ hits: 0, total: 0 });
    setSeasonLevel(32); setUsedSeasonings([]);
  }

  const toggleSeasoning = (id: IngredientId) => {
    audio.click();
    if (seasonings.includes(id)) {
      if (seasonings.length <= 1) { setSeasonMsg('至少保留一种底味调料哦！'); return; }
      setSeasonings(seasonings.filter((s) => s !== id));
    } else {
      if (seasonings.length >= 2) { setSeasonMsg('最多带两种调料上台（调味料太多反而抢味）'); return; }
      setSeasonings([...seasonings, id]);
    }
  };

  const startCooking = () => {
    audio.unlock();
    if (!canCookRecipe(save, recipe.id)) { audio.bad(); return; }
    resetStageStates();
    setZoneCenter(cutCenters[0]);
    audio.sizzle();
    setStage('prep');
  };

  const cutCenters = [46, 61, 38];
  const greenHalf = isToxicCooking ? 12 : 15;
  const goldHalf = isToxicCooking ? 5 : 6.5;

  const doCut = () => {
    if (cutIdx >= 3) return;
    const pos = markerRef.current;
    const c = zoneCenter;
    const d = Math.abs(pos - c);
    let grade: 'perfect' | 'good' | 'miss' = 'miss';
    let score = 35;
    let msg = '哎呀，刀口偏了！毒腺/筋膜没剔干净……';
    let color = '#fb7185';
    if (d <= goldHalf) { grade = 'perfect'; score = 100; msg = '✨ 完美刀工！金黄区间一刀入魂，毒素剥离得干干净净！'; color = '#facc15'; }
    else if (d <= greenHalf) { grade = 'good'; score = 80; msg = '🔪 干净利落！准确命中绿色刀工区间！'; color = '#4ade80'; }
    audio.chop(grade === 'perfect');
    const nextResults = [...cutResults, { grade, score }];
    setCutResults(nextResults);
    setCutFeedback({ text: msg, color });
    const nextIdx = cutIdx + 1;
    setCutIdx(nextIdx);
    if (nextIdx < 3) {
      prepTimeRef.current = 0.35; // shift marker position naturally for next cut
      setZoneCenter(cutCenters[nextIdx]);
    } else {
      // Advance to heat stage after brief celebration
      const tok = sessionTokenRef.current;
      setTimeout(() => {
        if (sessionTokenRef.current !== tok) return;
        setStage('heat');
        setHeatLogMsg('按住「添柴鼓风」升温，松开自然降温——也可点击「森西接手控火」稳定完成！');
      }, 750);
    }
  };

  const finishHeat = useCallback((assisted = false) => {
    holdingFireRef.current = false;
    setHoldingFireUi(false);
    cancelAnimationFrame(rafRef.current);
    // Compute heat score from refs stored on window? Compute directly here:
    const baseTarget = recipe.method === 'grill' || recipe.method === 'fry' ? 76 : recipe.method === 'steam' ? 58 : 64;
    void baseTarget;
    audio.ding();
    setStage('season');
    void assisted;
  }, [recipe.method, audio]);

  const doStokeDown = () => { audio.unlock(); holdingFireRef.current = true; setHoldingFireUi(true); };
  const doStokeUp = () => { holdingFireRef.current = false; setHoldingFireUi(false); };

  const doFlip = () => {
    const fw = flipWindowRef.current;
    if (stage !== 'heat') return;
    if (!fw.resolved && heatElapsedRef.current <= fw.openUntil) {
      fw.hits += 1; fw.resolved = true; fw.nextAt = heatElapsedRef.current + 2.4;
      setFlipCountUi({ hits: fw.hits, total: fw.total });
      setFlipOpenUi(false);
      setHeatLogMsg('🔥 漂亮的一翻！食材受热均匀，香气锁住了！');
      audio.sizzle();
    } else {
      setHeatLogMsg('现在翻锅还差点时机——等金色「翻面时机」亮起再按！');
      audio.click();
    }
  };

  const doAssistHeat = () => {
    // 森西帮厨：以稳定 84 分完成火候阶段（无障碍与休闲友好）
    assistedHeatRef.current = 84;
    audio.sizzle(); audio.ding();
    setHeatLogMsg('森西接过锅柄稳稳颠了两下：「剩下的火候交给老头子我吧！」');
    finishHeat(true);
  };

  const assistedHeatRef = useRef<number | null>(null);

  const sprinkle = (id: IngredientId) => {
    audio.unlock();
    const delta = id === 'salt' ? 18 : id === 'honey' ? 20 : id === 'chili' ? 13 : 11;
    const next = clamp(seasonLevel + delta, 0, 100);
    setSeasonLevel(next);
    setUsedSeasonings([...usedSeasonings, id]);
    audio.season();
    if (next >= 55 && next <= 78) setSeasonMsg('✨ 正好在黄金咸鲜带里！再淋点热油就可以出锅装盘了！');
    else if (next < 55) setSeasonMsg('味道还偏淡一点，再来少许盐或香料提提鲜。');
    else setSeasonMsg('⚠ 哎呀手抖撒多了！味道有点重口，玛露希尔喝了水会哭的……可以出锅但分数会受影响。');
  };

  const finishSeason = () => {
    if (stage !== 'season') return;
    // Compute all scores
    const prepScore = cutResults.length > 0 ? Math.round(cutResults.reduce((a, r) => a + r.score, 0) / cutResults.length) : 80;
    const baseTarget = recipe.method === 'grill' || recipe.method === 'fry' ? 76 : recipe.method === 'steam' ? 58 : 64;
    const inBandRatio = clamp(heatInBandRef.current / HEAT_DURATION, 0, 1);
    const fw = flipWindowRef.current;
    const flipRatio = fw.total > 0 ? fw.hits / fw.total : 0.8;
    const heatScore = assistedHeatRef.current ?? clamp(Math.round(inBandRatio * 76 + flipRatio * 24), 12, 100);
    assistedHeatRef.current = null;
    void baseTarget;

    let seasonScore = clamp(Math.round(100 - Math.abs(seasonLevel - 66.5) * 1.85), 30, 100);
    if (seasonLevel < 55 || seasonLevel > 78) seasonScore = clamp(seasonScore - 8, 25, 84);
    if (usedSeasonings.includes(recipe.bonusSeasoning)) seasonScore = Math.min(100, seasonScore + 6);

    // Freshness of main ingredients from pantry pool (before consumption)
    let freshSum = 0, qtySum = 0;
    for (const n of recipe.needs) {
      const q = Math.min(n.qty, save.pantry[n.id] || 0);
      freshSum += pantryAvgFresh(save, n.id) * q;
      qtySum += q;
    }
    const freshness = qtySum > 0 ? Math.round(freshSum / qtySum) : 90;

    // Residue toxicity: max toxicity of main ingredients + extra ingredient toxicity if added
    let rawTox = 0;
    for (const n of recipe.needs) rawTox = Math.max(rawTox, INGREDIENTS[n.id].toxicity);
    if (extraIng) rawTox += INGREDIENTS[extraIng].toxicity * 0.6;
    const removedByCuts = cutResults.reduce((acc, c) => acc + (c.grade === 'perfect' ? 1.5 : c.grade === 'good' ? 0.95 : 0), 0);
    const removedByBlanch = blanch ? 1.2 : 0;
    const residueToxicity = Math.max(0, +(rawTox - removedByCuts - removedByBlanch).toFixed(2));

    // Method match: studio lets player keep recipe's recommended method (always matched here unless custom - base 4 bonus)
    const methodBonus = 4 - (blanch ? 4 : 0);
    const totalScore = clamp(Math.round(prepScore * 0.33 + heatScore * 0.35 + seasonScore * 0.22 + (freshness - 80) * 0.35 + methodBonus + (extraIng ? 2 : 0)), 22, 100);
    const quality: 'S' | 'A' | 'B' | 'C' = totalScore >= 88 ? 'S' : totalScore >= 76 ? 'A' : totalScore >= 60 ? 'B' : 'C';

    const allSigs = recipe.needs.map((n) => n.id).concat(extraIng ? [extraIng] : []);
    const dish: DishResult = {
      recipeId: recipe.id,
      name: recipe.name,
      art: recipe.art,
      artFilter: recipe.artFilter,
      method: recipe.method,
      quality, totalScore, prepScore, heatScore, seasonScore, freshness,
      residueToxicity,
      usedSeasonings: usedSeasonings.slice(),
      extraIngredients: extraIng ? [extraIng] : [],
      sweet: !!recipe.sweet || usedSeasonings.includes('honey'),
      spicy: !!recipe.spicy || usedSeasonings.includes('chili'),
      buffId: recipe.buffId,
      ingredientsSignature: allSigs.join(','),
    };
    audio.ding();
    onCooked(dish);
  };

  const ownedMainExtras = (Object.keys(INGREDIENTS) as IngredientId[]).filter((id) => INGREDIENTS[id].category !== 'seasoning' && (save.pantry[id] || 0) > 0);

  return (
    <div className="dn-cook" data-testid="cooking-studio" data-stage={stage}>
      <div className="dn-cook-top">
        <button className="dn-btn dn-btn-ghost" onClick={() => { audio.click(); if (stage !== 'select') { setStage('select'); resetStageStates(); } else onBack(); }} data-testid="cook-back-btn">
          <ArrowLeft size={15} /> {stage === 'select' ? '返回食堂大厅' : '放弃本锅重做（不扣食材）'}
        </button>
        <div className="dn-cook-steps">
          {(['select', 'prep', 'heat', 'season'] as Stage[]).map((st, i) => (
            <span key={st} className={`dn-step-pill ${stage === st ? 'active' : ''}`}>{i + 1}. {st === 'select' ? '配菜谱' : st === 'prep' ? '切配去毒' : st === 'heat' ? '控火烹调' : '调味出锅'}</span>
          ))}
        </div>
        <div className="dn-gold-pill">🪙 {save.gold} G</div>
      </div>

      {stage === 'select' && (
        <div className="dn-cook-select" data-testid="cook-select-stage">
          <div className="dn-recipe-list">
            <div className="dn-sub-title">📖 森西的菜谱手账（已解锁 {unlocked.length}/{RECIPES.length}）</div>
            {unlocked.map((r) => {
              const ok = canCookRecipe(save, r.id);
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`dn-recipe-item ${r.id === recipe.id ? 'is-sel' : ''} ${r.id === chapterGoalDishId ? 'is-goal' : ''}`}
                  onClick={() => { setRecipeId(r.id); audio.click(); if (window.innerWidth <= 980) document.querySelector('[data-testid="cook-recipe-detail"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  data-testid={`recipe-card-${r.id}`}
                >
                  <img src={assetUrl(r.art)} alt={r.name} style={r.artFilter ? { filter: r.artFilter } : undefined} />
                  <div className="dn-recipe-item-body">
                    <div className="dn-recipe-item-name">
                      {r.name}
                      {r.id === chapterGoalDishId && <span className="dn-goal-tag">本章主菜</span>}
                    </div>
                    <div className={`dn-recipe-ok ${ok ? 'ok' : 'miss'}`}>{ok ? '✓ 食材充足可烹饪' : '缺食材（可在右侧补给）'}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="dn-recipe-detail" data-testid="cook-recipe-detail">
            <div className="dn-detail-art-wrap">
              <img src={assetUrl(recipe.art)} alt={recipe.name} style={recipe.artFilter ? { filter: recipe.artFilter } : undefined} className="dn-detail-art" />
              <div className="dn-vessel-badge"><ChefHat size={14} /> {METHOD_META[recipe.method].vessel}</div>
            </div>
            <h2 className="dn-recipe-title">{recipe.name}</h2>
            <p className="dn-recipe-desc">{recipe.desc}</p>
            <p className="dn-recipe-lore">📜 {recipe.lore}</p>
            <div className="dn-lore-tips">
              <b>厨具典故（{METHOD_META[recipe.method].name}）：</b>{METHOD_META[recipe.method].desc}<br />
              <span style={{ color: '#fcd34d' }}>{METHOD_META[recipe.method].tip}</span>
            </div>

            <div className="dn-needs-box">
              <div className="dn-sub-title" style={{ marginBottom: 8 }}>🧺 所需魔物食材（出锅成功才扣除）</div>
              <div className="dn-needs-row">
                {recipe.needs.map((n) => {
                  const have = save.pantry[n.id] || 0;
                  const enough = have >= n.qty;
                  const info = INGREDIENTS[n.id];
                  return (
                    <div key={n.id} className={`dn-need-chip ${enough ? '' : 'missing'}`} data-testid={`need-${n.id}`}>
                      <span className="dn-need-emoji">{info.emoji}</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <b>{info.name}</b> <span className={enough ? 'dn-ok-txt' : 'dn-miss-txt'}>{have}/{n.qty}</span>
                        {info.toxicity > 0 && <div style={{ fontSize: '0.64rem', color: '#c084fc' }}>毒性 {info.toxicity} 级 · 需切配去毒</div>}
                      </div>
                      {!enough && (
                        <button
                          type="button"
                          className="dn-btn dn-btn-tiny dn-btn-gold"
                          disabled={save.gold < info.price * (n.qty - have)}
                          onClick={() => { onSaveMutate((s) => { buyIngredient(s, n.id, n.qty - have); }); audio.pickup(); }}
                          data-testid={`buy-ing-${n.id}`}
                        >
                          补给 {info.price * (n.qty - have)}G
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="dn-opt-row">
                <span style={{ fontSize: '0.8rem', color: '#e7d7b8' }}>🧂 上台调料（选 1–2 种）：</span>
                {SEASONING_IDS.map((id) => {
                  const have = (save.pantry[id] || 0) > 0;
                  const sel = seasonings.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`dn-season-chip ${sel ? 'is-sel' : ''}`}
                      onClick={() => toggleSeasoning(id)}
                      title={`库存 ${save.pantry[id] || 0} · 推荐调料：${INGREDIENTS[recipe.bonusSeasoning].name}`}
                      data-testid={`seasoning-chip-${id}`}
                    >
                      {INGREDIENTS[id].emoji} {INGREDIENTS[id].name}
                      {id === recipe.bonusSeasoning && ' ★'}
                      {!have && <small style={{ color: '#fca5a5' }}>（无货）</small>}
                    </button>
                  );
                })}
              </div>

              <div className="dn-opt-row" style={{ flexWrap: 'wrap' }}>
                <label className={`dn-check-label ${blanch ? 'checked' : ''}`} data-testid="blanch-toggle-label">
                  <input type="checkbox" checked={blanch} onChange={(e) => setBlanch(e.target.checked)} data-testid="prep-blanch-toggle" />
                  焯水预处理去毒（毒素 -1.2 更保险，但鲜香味 -4）
                </label>
                {ownedMainExtras.length > 0 && (
                  <label style={{ fontSize: '0.78rem', color: '#d6c9b4', display: 'flex', alignItems: 'center', gap: 6 }}>
                    加一份额外配菜：
                    <select value={extraIng} onChange={(e) => setExtraIng(e.target.value as IngredientId | '')} className="dn-select" data-testid="extra-ing-select">
                      <option value="">不加（保持原味）</option>
                      {ownedMainExtras.map((id) => <option key={id} value={id}>{INGREDIENTS[id].emoji} {INGREDIENTS[id].name}（存 {save.pantry[id]}）</option>)}
                    </select>
                  </label>
                )}
              </div>
              {seasonMsg && <div style={{ fontSize: '0.75rem', color: '#fcd34d', marginTop: 4 }}>{seasonMsg}</div>}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', color: '#a7f3d0' }}>✦ 吃了这锅菜将获得饱食 Buff：{recipe.buffId ? <BuffLabel id={recipe.buffId} /> : ''}</span>
                <button type="button" className="dn-btn dn-btn-gold dn-btn-lg" disabled={!canCookRecipe(save, recipe.id)} onClick={startCooking} data-testid="start-cook-btn">
                  <Flame size={18} /> 点火开工！
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'prep' && (
        <div className="dn-stage-card" data-testid="cook-prep-stage">
          <div className="dn-stage-banner">
            <ChefHat size={22} /> 第一阶段：森西式切配去毒（第 {Math.min(3, cutIdx + 1)} / 3 刀）
          </div>
          <div className="dn-prep-layout">
            <div className="dn-prep-info">
              {(() => {
                const main = recipe.needs[0].id;
                const ing = INGREDIENTS[main];
                return (
                  <>
                    <div className="dn-ing-hero">
                      <div className="dn-ing-big-emoji" style={{ borderColor: ing.color }}>{ing.emoji}</div>
                      <div>
                        <h3 style={{ margin: 0 }}>正在处理：{recipe.needs.map((n) => `${INGREDIENTS[n.id].name}×${n.qty}`).join(' + ')}</h3>
                        <p style={{ margin: '6px 0', fontSize: '0.84rem', color: '#e7d7b8' }}>{ing.partDesc}</p>
                        {isToxicCooking && <div className="dn-toxic-warn">⚠ 本锅含毒性魔物（毒素级 {Math.max(...recipe.needs.map((n) => INGREDIENTS[n.id].toxicity))}）！区间更窄，金区一刀剥离 1.5 毒素、绿区剥离 0.95；毒素残留 ≥2.4 试吃时会出现「蘑菇小人跳舞」幻觉彩蛋！</div>}
                        {blanch && <div style={{ fontSize: '0.76rem', color: '#67e8f9', marginTop: 4 }}>✓ 已启用焯水预处理：额外去除 1.2 毒素</div>}
                      </div>
                    </div>
                    <div className="dn-cut-history">
                      {[0, 1, 2].map((i) => {
                        const r = cutResults[i];
                        return (
                          <div key={i} className={`dn-cut-slot ${r ? `g-${r.grade}` : ''}`}>
                            第 {i + 1} 刀：{r ? (r.grade === 'perfect' ? `完美 ✨ (${r.score})` : r.grade === 'good' ? `干净 ✓ (${r.score})` : `偏刀 ✗ (${r.score})`) : '等待落刀…'}
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="dn-prep-play">
              <div className="dn-timing-track" data-testid="prep-bar">
                <div className="dn-zone-green" style={{ left: `${zoneCenter - greenHalf}%`, width: `${greenHalf * 2}%` }} data-testid="prep-zone-green" />
                <div className="dn-zone-gold" style={{ left: `${zoneCenter - goldHalf}%`, width: `${goldHalf * 2}%` }} data-testid="prep-zone-gold" />
                <div className="dn-marker" style={{ left: `${markerUi}%` }} data-testid="prep-marker" />
              </div>
              <div className="dn-zone-legend">
                <span style={{ color: '#4ade80' }}>■ 绿色区间：干净刀工 (80分)</span>
                <span style={{ color: '#facc15' }}>■ 金色核心：完美去毒 (100分)</span>
                <span style={{ color: '#fb7185' }}>■ 外圈偏刀：留毒 (35分)</span>
              </div>
              {cutFeedback && <div className="dn-feedback-flash" style={{ color: cutFeedback.color, borderColor: cutFeedback.color }} data-testid="prep-feedback">{cutFeedback.text}</div>}
              <button type="button" className="dn-btn dn-btn-gold dn-btn-xl" disabled={cutIdx >= 3} onClick={doCut} data-testid="prep-cut-btn">
                🔪 切下去！（或按空格 / J）
              </button>
            </div>
          </div>
        </div>
      )}

      {stage === 'heat' && (
        <div className="dn-stage-card" data-testid="cook-heat-stage">
          <div className="dn-stage-banner">
            <Flame size={22} /> 第二阶段：控火与烹调（{METHOD_META[recipe.method].name} · 还剩 {(Math.max(0, HEAT_DURATION - heatElapsedUi)).toFixed(1)} 秒）
          </div>
          <div className="dn-heat-layout">
            <div className={`dn-pot-visual ${heat > 88 ? 'overheat' : heat >= 50 && heat <= 85 ? 'good' : ''}`}>
              <div className="dn-pot-steam">{heat > 35 && <><span>♨</span><span>♨</span><span>♨</span></>}</div>
              <div className="dn-pot-bowl">{recipe.method === 'grill' ? '🍖' : recipe.method === 'fry' ? '🍤' : recipe.method === 'steam' ? '🍲' : '🥘'}</div>
              <div className="dn-pot-flames" style={{ height: `${12 + heat * 0.55}px`, opacity: Math.min(1, heat / 35) }}>
                <i /><i /><i /><i /><i />
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="dn-heat-meter-label">
                <span>火候温度：<b>{Math.round(heat)}°</b></span>
                <span>进度：{Math.min(100, Math.round((heatElapsedUi / HEAT_DURATION) * 100))}%</span>
              </div>
              <div className="dn-heat-track" data-testid="heat-track">
                <div className="dn-heat-target" style={{
                  left: `${(recipe.method === 'grill' || recipe.method === 'fry' ? 76 : recipe.method === 'steam' ? 58 : 64) - 11}%`,
                  width: '22%',
                }} />
                <div className="dn-heat-fill" style={{ width: `${heat}%` }} />
              </div>
              <div className="dn-progress-track" style={{ marginTop: 8 }}>
                <div style={{ width: `${Math.min(100, (heatElapsedUi / HEAT_DURATION) * 100)}%`, background: 'linear-gradient(90deg,#f59e0b,#fde047)', height: '100%' }} />
              </div>

              <div className="dn-heat-msg" data-testid="heat-msg">{heatLogMsg}</div>
              <div style={{ fontSize: '0.8rem', color: '#d6c9b4', marginBottom: 10 }}>
                翻面成功：<b style={{ color: '#fbbf24' }}>{flipCountUi.hits}</b> / {flipCountUi.total} 次
              </div>

              <div className="dn-heat-btns">
                <button
                  type="button"
                  className={`dn-btn ${holdingFireUi ? 'dn-btn-red' : 'dn-btn-gold'} dn-btn-xl`}
                  onMouseDown={doStokeDown} onMouseUp={doStokeUp} onMouseLeave={doStokeUp}
                  onTouchStart={(e) => { e.preventDefault(); doStokeDown(); }} onTouchEnd={doStokeUp} onTouchCancel={doStokeUp}
                  data-testid="heat-stoke-btn"
                >
                  <Flame size={20} /> {holdingFireUi ? '鼓风中（松开降温）…' : '按住添柴鼓风（按住空格）'}
                </button>
                <button
                  type="button"
                  className={`dn-btn dn-btn-xl ${flipOpenUi ? 'dn-btn-cyan dn-flip-glow' : 'dn-btn-ghost'}`}
                  onClick={doFlip}
                  data-testid="heat-flip-btn"
                >
                  <Zap size={18} /> {flipOpenUi ? '🔥 翻面时机！快翻！ (F)' : '翻面 / 搅拌 (F)'}
                </button>
                <button type="button" className="dn-btn dn-btn-ghost" onClick={doAssistHeat} data-testid="heat-assist-btn" title="森西帮你完成剩下的火候，本阶段稳定获得 84 分">
                  👨‍🍳 森西接手控火（稳得 84 分）
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'season' && (
        <div className="dn-stage-card" data-testid="cook-season-stage">
          <div className="dn-stage-banner">
            <Sparkles size={22} /> 第三阶段：调味与装盘
          </div>
          <div className="dn-season-wrap">
            <p style={{ color: '#e7d7b8', marginTop: 0 }}>{seasonMsg}</p>
            <div className="dn-season-track" data-testid="season-track">
              <div className="dn-season-zone" style={{ left: '55%', width: '23%' }} />
              <div className="dn-season-pointer" style={{ left: `${seasonLevel}%` }} data-testid="season-pointer" />
            </div>
            <div className="dn-season-scale">
              <span>清淡 (0)</span>
              <span style={{ color: '#facc15' }}>黄金咸鲜带 (55–78) · 当前 {Math.round(seasonLevel)}</span>
              <span>重口过咸 (100)</span>
            </div>

            <div className="dn-season-btns">
              {SEASONING_IDS.map((id) => {
                return (
                  <button key={id} type="button" className="dn-season-add" onClick={() => sprinkle(id)} data-testid={`sprinkle-${id}`}>
                    <span style={{ fontSize: '1.7rem' }}>{INGREDIENTS[id].emoji}</span>
                    <b>{INGREDIENTS[id].name}</b>
                    <small style={{ color: id === recipe.bonusSeasoning ? '#facc15' : '#a7f3d0' }}>{id === recipe.bonusSeasoning ? '★ 本菜秘方调料' : '厨房常备免费取用'}</small>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.78rem', color: '#fcd34d', margin: '8px 0 14px' }}>
              提示：森西推荐加【{INGREDIENTS[recipe.bonusSeasoning].name}】（本菜谱秘方调料，撒上可额外加分！）
            </div>
            <button type="button" className="dn-btn dn-btn-gold dn-btn-xl" onClick={() => void finishSeason()} data-testid="finish-season-btn">
              <Sparkles size={20} /> 出锅装盘，端上圆桌！（空格）
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const BuffLabel: React.FC<{ id: string }> = ({ id }) => {
  const names: Record<string, string> = {
    buff_stamina: '饱腹之力（生命+40% 攻击+20%）', buff_swift: '轻盈步伐（移速+22% 生命+20%）',
    buff_grill: '猛火热血（攻击+35%）', buff_shell: '甲片庇护（减伤30% 生命+35%）',
    buff_lucky: '黄金财运（双倍掉落+65%）', buff_luna: '月光祝福（免疫孢子毒+属性提升）',
  };
  return <b>{names[id] || id}</b>;
};
