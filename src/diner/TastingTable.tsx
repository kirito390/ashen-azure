import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Heart, ChevronRight, Users, Flame } from 'lucide-react';
import { assetUrl } from '../game/config';
import { speakerImg } from '../components/GameIcons';
import { BUFFS, DINERS } from './dinerData';
import type { DinerId, DishResult, ReactionResult } from './dinerData';
import { computeReaction } from './dinerData';
import type { DinerSave } from './dinerSave';
import type { DinerAudio } from './dinerAudio';

interface Props {
  dish: DishResult;
  save: DinerSave;
  unlockedDinerIds: DinerId[];
  isChapterGoal: boolean;
  chapterGoalName?: string;
  audio: DinerAudio;
  onCommit: (dish: DishResult, reactions: ReactionResult[], buffId: string, goldReward: number) => void;
  onContinueGoal: () => void;
  onFreeRoam: () => void;
}

const MOOD_BG: Record<ReactionResult['mood'], string> = {
  ecstasy: 'linear-gradient(135deg, rgba(250,204,21,0.22), rgba(244,114,182,0.12))',
  happy: 'rgba(74,222,128,0.12)',
  content: 'rgba(148,163,184,0.12)',
  reluctant: 'rgba(251,191,36,0.09)',
  refuse: 'rgba(244,63,94,0.14)',
  poisoned: 'rgba(192,132,252,0.22)',
};

export const TastingTable: React.FC<Props> = ({
  dish, save, unlockedDinerIds, isChapterGoal, chapterGoalName, audio,
  onCommit, onContinueGoal, onFreeRoam,
}) => {
  // Compute reactions once against frozen initial save snapshot (so committing affinity doesn't re-render dialogue text)
  const [initialSave] = useState(() => save);
  const reactions = useMemo(() => {
    return unlockedDinerIds.map((id) => computeReaction(id, dish, initialSave));
  }, [dish, unlockedDinerIds, initialSave]);

  const [revealedCount, setRevealedCount] = useState(0);
  const committedRef = useRef(false);
  const [goldBonus, setGoldBonus] = useState(0);

  const effectiveBuffId = dish.residueToxicity >= 2.4 ? 'buff_stamina' : dish.buffId;
  const buffInfo = BUFFS[effectiveBuffId];

  // Commit affinity/tolerance/codex changes once on mount (atomic single state update via onCommit)
  useEffect(() => {
    if (committedRef.current) return;
    committedRef.current = true;
    const qBonus = dish.quality === 'S' ? 40 : dish.quality === 'A' ? 26 : dish.quality === 'B' ? 15 : 6;
    const happyCount = reactions.filter((r) => r.mood === 'ecstasy' || r.mood === 'happy').length;
    const reward = 22 + qBonus + happyCount * 7;
    setGoldBonus(reward);
    onCommit(dish, reactions, effectiveBuffId, reward);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revealNext = () => {
    if (revealedCount >= reactions.length) return;
    audio.click();
    setRevealedCount((c) => c + 1);
    const r = reactions[revealedCount];
    if (r.mood === 'ecstasy' || r.mood === 'happy') audio.heart();
    else if (r.mood === 'poisoned' || r.mood === 'refuse') audio.bad();
    else audio.pickup();
  };

  const revealAll = () => {
    if (revealedCount >= reactions.length) return;
    setRevealedCount(reactions.length);
    audio.ding();
  };

  const allDone = revealedCount >= reactions.length;

  return (
    <div className="dn-taste" data-testid="tasting-table" data-all-done={allDone ? '1' : '0'}>
      <div className="dn-taste-header">
        <div>
          <div className="dn-kicker"><Users size={14} /> 森西食堂 · 圆桌试吃会</div>
          <h2 style={{ margin: '4px 0 0' }}>{isChapterGoal ? `本幕主菜「${dish.name}」开席！` : `新鲜出锅：「${dish.name}」试吃品鉴`}</h2>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {!allDone && <button className="dn-btn dn-btn-ghost" onClick={revealAll} data-testid="taste-all-btn">全员一起开动！</button>}
          {!allDone && <button className="dn-btn dn-btn-gold" onClick={revealNext} data-testid="next-taste-btn">请下一位试吃（{revealedCount}/{reactions.length}）</button>}
        </div>
      </div>

      <div className="dn-taste-body">
        <div className="dn-dish-showcase" data-testid="dish-showcase">
          <div className={`dn-dish-plate q-${dish.quality}`}>
            <img src={assetUrl(dish.art)} alt={dish.name} style={dish.artFilter ? { filter: dish.artFilter } : undefined} />
            <div className={`dn-quality-seal q-${dish.quality}`}>{dish.quality}</div>
            <div className="dn-score-ribbon">综合评分 {dish.totalScore}</div>
          </div>
          <h3 style={{ margin: '12px 0 4px', color: '#fde68a' }}>{dish.name}</h3>
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
            {dish.sweet && <span className="dn-tag-sweet">🍯 甜味</span>}
            {dish.spicy && <span className="dn-tag-spicy">🌶️ 麻辣</span>}
            <span className="dn-tag-fresh">🌿 鲜度 {dish.freshness}</span>
          </div>
          <div className="dn-subscore-grid">
            <div><span>切配刀工</span><b>{dish.prepScore}</b></div>
            <div><span>火候掌控</span><b>{dish.heatScore}</b></div>
            <div><span>调味平衡</span><b>{dish.seasonScore}</b></div>
            <div><span>食材鲜度</span><b>{dish.freshness}</b></div>
          </div>
          <div className={`dn-tox-badge ${dish.residueToxicity >= 2.4 ? 'danger' : dish.residueToxicity > 0.01 ? 'warn' : 'safe'}`} data-testid="tox-badge">
            {dish.residueToxicity >= 2.4
              ? '⚠ 毒素残留未清净：食客可能会看见跳舞的蘑菇小人……'
              : dish.residueToxicity > 0.01
                ? `微量残留毒素（${dish.residueToxicity.toFixed(2)}）：奇尔查克会仔细品尝确认`
                : '✓ 毒素已完全剥离净化：玛露希尔和露娜都能安心吃！'}
          </div>

          {allDone && (
            <div className="dn-buff-ticket" data-testid="buff-ticket" style={{ borderColor: buffInfo.color }}>
              <div style={{ fontSize: '0.76rem', color: '#fcd34d', fontWeight: 700 }}>🎁 打包好的明日远征便当 · 饱食增益</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                <span style={{ fontSize: '1.8rem' }}>{buffInfo.icon}</span>
                <div>
                  <b style={{ color: buffInfo.color }}>{dish.residueToxicity >= 2.4 ? '森西补救白粥 · 暖胃力量' : buffInfo.name}</b>
                  <div style={{ fontSize: '0.74rem', color: '#e7d7b8' }}>{dish.residueToxicity >= 2.4 ? '森西默默重做了一锅清淡暖粥（生命+40% 攻击+20%）——下趟远征照样精神满满！' : buffInfo.desc}</div>
                </div>
              </div>
              <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: 4 }}>食堂额外收到大家凑的餐费：🪙 +{goldBonus} G</div>
            </div>
          )}
        </div>

        <div className="dn-diners-grid">
          {reactions.map((r, idx) => {
            const info = DINERS.find((d) => d.id === r.dinerId)!;
            const shown = idx < revealedCount;
            const spk = shown && (r.mood === 'ecstasy' || r.mood === 'happy') && info.speakerHappy ? info.speakerHappy : info.speaker;
            const affBefore = save.affinity[r.dinerId] || 0;
            const affAfter = Math.max(0, Math.min(100, affBefore + r.affinityGain));
            const hearts = Math.min(5, Math.round(affAfter / 20));
            return (
              <div
                key={r.dinerId}
                className={`dn-diner-card ${shown ? 'is-shown' : 'is-waiting'}`}
                style={{ borderColor: shown ? r.color : 'rgba(255,255,255,0.1)', background: shown ? MOOD_BG[r.mood] : undefined }}
                data-testid={`diner-card-${r.dinerId}`}
                data-mood={shown ? r.mood : 'waiting'}
              >
                <div className="dn-diner-head">
                  <div className="dn-diner-avatar-wrap">
                    <img src={speakerImg(spk) || assetUrl('art/face_elaina.jpg')} alt={info.name} className="dn-diner-avatar" />
                    {shown && <span className="dn-mood-badge">{r.emoji}</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <b style={{ color: info.color, fontSize: '0.92rem' }}>{info.name}</b>
                      <span className="dn-hearts" title={`好感度 ${affAfter}/100`}>
                        {Array.from({ length: 5 }).map((_, hi) => (
                          <Heart key={hi} size={11} fill={hi < hearts ? '#f43f5e' : 'none'} color={hi < hearts ? '#f43f5e' : '#475569'} />
                        ))}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#cbd5e1' }}>{shown ? r.label : '满怀期待地拿着筷子…'}</div>
                  </div>
                </div>
                {shown ? (
                  <>
                    <p className="dn-diner-quote">{r.text}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      <span className={`dn-aff-chip ${r.affinityGain >= 0 ? 'pos' : 'neg'}`}>
                        {r.affinityGain >= 0 ? `+${r.affinityGain}` : r.affinityGain} 好感
                      </span>
                      {r.dinerId === 'marcille' && r.toleranceDelta > 0 && <span style={{ fontSize: '0.66rem', color: '#86efac' }}>🌱 魔物耐受度 +{r.toleranceDelta}</span>}
                    </div>
                  </>
                ) : (
                  <div className="dn-diner-wait-quote">{info.favoriteNote}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {allDone && (
        <div className="dn-taste-actions" data-testid="taste-finish-bar">
          {isChapterGoal ? (
            <>
              <div style={{ color: '#fde047', fontSize: '0.86rem', fontWeight: 700 }}><Flame size={14} style={{ verticalAlign: 'middle' }} /> 本章目标料理「{chapterGoalName || dish.name}」已端上桌——本幕剧情即将圆满收官！</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                <button className="dn-btn dn-btn-gold dn-btn-lg" onClick={onContinueGoal} data-testid="finish-chapter-btn">
                  观看本幕尾声 · 解锁下一章 <ChevronRight size={17} />
                </button>
                <button className="dn-btn dn-btn-ghost" onClick={onFreeRoam} data-testid="after-taste-freeroam">先去自由食堂转转</button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button className="dn-btn dn-btn-gold" onClick={onFreeRoam} data-testid="after-taste-freeroam">
                <Sparkles size={15} /> 收下便当，回食堂大厅继续经营
              </button>
              <span style={{ fontSize: '0.76rem', color: '#cbd5e1' }}>提示：做出当前剧情章目标料理即可推进章节故事！</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
