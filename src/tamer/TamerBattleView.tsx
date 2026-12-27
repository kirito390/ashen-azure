import React, { useEffect, useRef, useState } from 'react';
import { Swords, Shield, Heart, Zap, Sparkles, Play, FastForward, SkipForward } from 'lucide-react';
import { SPECIES_MAP, TSKILLS, TELEM_MAP, typeEffect } from './tData';
import { activeP, activeE, applyTAction, autoTAction } from './tEngine';
import type { TBState, TBattleAction } from './tEngine';
import type { TAudio } from './tAudio';
import { assetUrl } from '../game/config';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';

interface Props {
  battle: TBState;
  battleId: number;
  settleNote: { expEach: number; levelUps: number; gold: number; badgeText?: string } | null;
  loseQuote?: string;
  onAction: (a: TBattleAction) => void;
  onFinishContinue: () => void;
  onRetry: () => void;
  onCamp: () => void;
  audio: TAudio;
}

export const TamerBattleView: React.FC<Props> = ({
  battle, battleId, settleNote, loseQuote, onAction, onFinishContinue, onRetry, onCamp, audio,
}) => {
  const [cursor, setCursor] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [autoOn, setAutoOn] = useState(false);
  const [switchOpen, setSwitchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [ultFlash, setUltFlash] = useState<{ name: string; skillName: string; art: string; color: string; enemy: boolean } | null>(null);
  const ultTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCursor(0); setAutoOn(false); setSwitchOpen(false); setUltFlash(null);
  }, [battleId]);

  const showToast = (t: string) => {
    setToast(t);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    if (cursor >= battle.events.length) return;
    const ev = battle.events[cursor];
    const ms = (ev.kind === 'ultCutin' ? 600 : ev.kind === 'hit' ? 320 : 270) / speed;
    const t = window.setTimeout(() => {
      if (ev.kind === 'hit') {
        if ((ev.eff || 1) > 1.2) audio.superHit(); else audio.hit();
      } else if (ev.kind === 'heal' || ev.kind === 'shield') audio.heal();
      else if (ev.kind === 'ultCutin') audio.ult();
      setCursor((c) => Math.min(battle.events.length, c + 1));
    }, Math.max(70, ms));
    return () => window.clearTimeout(t);
  }, [cursor, battle, speed, audio]);

  // 自动托管
  useEffect(() => {
    if (!autoOn || battle.phase !== 'player' || ultFlash) {
      if (autoOn && battle.phase !== 'player') setAutoOn(false);
      return;
    }
    const t = window.setTimeout(() => {
      const act = autoTAction(battle);
      if (act) runAction(act, true);
    }, Math.round(620 / speed));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOn, battle, cursor, ultFlash, speed]);

  const runAction = (a: TBattleAction, isAuto = false) => {
    if (battle.phase !== 'player') return;
    if (!isAuto) setAutoOn(false);
    if (a.type === 'ult') {
      const p = activeP(battle);
      if (!p || p.energy < 3) { if (!isAuto) showToast('能量未满 3 格，无法释放超杀'); return; }
      const sp = SPECIES_MAP[p.speciesId];
      const sk = TSKILLS[p.ultId];
      setUltFlash({ name: p.name, skillName: sk?.name || '超杀', art: sp.art, color: TELEM_MAP[p.elem].color, enemy: false });
      audio.ult();
      if (ultTimerRef.current) window.clearTimeout(ultTimerRef.current);
      ultTimerRef.current = window.setTimeout(() => setUltFlash(null), 1650);
    }
    const r = applyTAction(battle, a);
    // 通知父组件重渲染（通过触发一次无副作用动作更新 state 引用）
    onAction({ type: 'noop' as never });
    if (!r.ok && r.reason && !isAuto) showToast(r.reason);
    if (!isAuto) setSwitchOpen(false);
  };

  const p = activeP(battle);
  const e = activeE(battle);
  const trainerMeta = SPEAKER_META[battle.trainerSpeaker];

  // 最近关键横幅
  const latest = (() => {
    const s = battle.events.slice(Math.max(0, cursor - 5), cursor);
    for (let i = s.length - 1; i >= 0; i--) {
      if (['hit', 'ultCutin', 'sleep', 'field', 'switch'].includes(s[i].kind)) return { e: s[i], idx: i };
    }
    return null;
  })();

  return (
    <div className="tb-stage" data-testid="t-battle-stage" data-phase={battle.phase} data-turn={battle.turn}>
      <div className="tb-bg" style={{ backgroundImage: `url(${assetUrl(battle.bg)})` }} />
      <div className="tb-shade" />

      <div className="tb-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="t-chip" data-testid="t-battle-turn">Turn {battle.turn}</span>
          <strong style={{ fontSize: 15, color: '#f0fdfa' }}>对阵 {battle.trainerName}</strong>
          <span className="t-chip gold" style={{ fontSize: 11 }}>{trainerMeta?.name ? `训练家 ${trainerMeta.name}` : ''} · 我方 3 席轮换战</span>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className={`t-btn sm ${autoOn ? 'gold' : 'ghost'}`} onClick={() => { setAutoOn((v) => !v); audio.click(); }} data-testid="t-auto-btn">
            <Play size={12} /> {autoOn ? '停止托管' : '自动对战'}
          </button>
          <button className="t-btn sm ghost" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} data-testid="t-speed-btn">
            <FastForward size={12} /> {speed}×
          </button>
          <button className="t-btn sm ghost" onClick={() => setCursor(battle.events.length)} data-testid="t-skip-ev-btn">
            <SkipForward size={12} /> 跳过演出
          </button>
        </div>
      </div>

      {battle.fieldRuleDesc && battle.fieldRule !== 'none' && (
        <div style={{ position: 'relative', zIndex: 2, margin: '6px 16px 0', fontSize: 11.5, color: '#fde68a', background: 'rgba(120,53,15,0.4)', border: '1px solid rgba(251,191,36,0.3)', borderRadius: 8, padding: '5px 10px' }}>
          场地规则：{battle.fieldRuleDesc}
        </div>
      )}

      <div className="tb-middle">
        {/* 我方魔物 */}
        <div className="tb-mon-side" data-testid="t-player-side">
          <div style={{ fontSize: 12, color: '#5eead4', fontWeight: 800 }}>我方出战</div>
          <div className="tb-bench-dots">
            {battle.playerTeam.map((u) => (
              <span key={u.uid} className={`tb-bench-chip ${u.uid === p.uid ? 'active' : ''} ${u.fainted ? 'fainted' : ''}`}>
                {u.name} {u.hp}/{u.maxHp}
              </span>
            ))}
          </div>
          {p && (
            <>
              <div className="tb-mon-art">
                <img src={assetUrl(SPECIES_MAP[p.speciesId].art)} alt={p.name} data-testid="t-active-player-art" />
                {p.shiny && <span className="t-pill" style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(236,72,153,0.9)', color: '#fff' }}>✦ 闪光</span>}
              </div>
              <div style={{ width: '100%', maxWidth: 320 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 900 }}>
                  <span>{p.name} <span className="t-pill" style={{ background: TELEM_MAP[p.elem].color + '33', color: TELEM_MAP[p.elem].color }}>{TELEM_MAP[p.elem].icon} {TELEM_MAP[p.elem].name}</span> <span style={{ fontSize: 11, color: '#a7f3d0' }}>Lv.{p.level}</span></span>
                  <span data-testid="t-player-hp">{p.hp}/{p.maxHp}</span>
                </div>
                <div className={`t-bar hp ${p.hp / p.maxHp < 0.3 ? 'low' : ''}`} style={{ marginTop: 5 }}><i style={{ width: `${(p.hp / p.maxHp) * 100}%` }} /></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11.5, color: '#fde047' }}>
                  <span data-testid="t-player-energy">能量 {'★'.repeat(p.energy)}{'☆'.repeat(Math.max(0, 3 - p.energy))} ({p.energy}/3)</span>
                  <span>
                    {p.shield > 0 && <span style={{ color: '#67e8f9', marginRight: 6 }}>护盾 {p.shield}</span>}
                    {p.sleep > 0 && <span style={{ color: '#c4b5fd' }}>💤 睡眠 {p.sleep}</span>}
                  </span>
                </div>
                <div className="t-bar energy" style={{ marginTop: 3 }}><i style={{ width: `${(p.energy / 3) * 100}%` }} /></div>
              </div>
            </>
          )}
        </div>

        {/* 敌方魔物 */}
        <div className="tb-mon-side" data-testid="t-enemy-side">
          <div style={{ fontSize: 12, color: '#fca5a5', fontWeight: 800 }}>{battle.trainerName} 的魔物</div>
          <div className="tb-bench-dots">
            {battle.enemyTeam.map((u) => (
              <span key={u.uid} className={`tb-bench-chip ${u.uid === e.uid ? 'active' : ''} ${u.fainted ? 'fainted' : ''}`}>
                {u.name} {u.hp}/{u.maxHp}
              </span>
            ))}
          </div>
          {e && (
            <>
              <div className="tb-mon-art" style={{ borderColor: 'rgba(248,113,113,0.55)' }}>
                <img src={assetUrl(SPECIES_MAP[e.speciesId].art)} alt={e.name} data-testid="t-active-enemy-art" />
              </div>
              <div style={{ width: '100%', maxWidth: 320 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 900 }}>
                  <span>{e.name} <span className="t-pill" style={{ background: TELEM_MAP[e.elem].color + '33', color: TELEM_MAP[e.elem].color }}>{TELEM_MAP[e.elem].icon} {TELEM_MAP[e.elem].name}</span> <span style={{ fontSize: 11, color: '#fca5a5' }}>Lv.{e.level}</span></span>
                  <span data-testid="t-enemy-hp">{e.hp}/{e.maxHp}</span>
                </div>
                <div className={`t-bar hp ${e.hp / e.maxHp < 0.3 ? 'low' : ''}`} style={{ marginTop: 5 }}><i style={{ width: `${(e.hp / e.maxHp) * 100}%` }} /></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 11.5, color: '#93c5fd' }}>
                  <span>能量 {'★'.repeat(e.energy)}{'☆'.repeat(Math.max(0, 3 - e.energy))}</span>
                  <span>
                    {e.shield > 0 && <span style={{ color: '#67e8f9', marginRight: 6 }}>护盾 {e.shield}</span>}
                    {e.sleep > 0 && <span style={{ color: '#c4b5fd' }}>💤 睡眠 {e.sleep}</span>}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {latest && battle.phase === 'player' && !ultFlash && (
        <div key={`${cursor}-${latest.idx}`} style={{
          position: 'fixed', top: '13%', left: '50%', transform: 'translateX(-50%)',
          zIndex: 100022, pointerEvents: 'none', background: 'rgba(4, 32, 44, 0.92)',
          border: '1.5px solid #5eead4', borderRadius: 8, padding: '6px 18px',
          fontSize: 15, fontWeight: 900, color: '#f0fdfa', maxWidth: '90vw', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }} data-testid="t-battle-banner">
          {latest.e.text}
        </div>
      )}

      <div className="tb-bottom">
        <div className="tb-cmd-layout">
          <div>
            <div style={{ fontSize: 12, color: '#a7f3d0', marginBottom: 6 }}>
              {p ? <>当前行动：<strong style={{ color: '#fff' }}>{p.name}</strong> · 对手 {e?.name}（点带「效果绝佳」的技能事半功倍！）</> : ''}
            </div>
            <div className="tb-skill-grid" data-testid="t-skill-grid">
              {p && p.skills.map((sid) => {
                const sk = TSKILLS[sid];
                if (!sk) return null;
                const eff = sk.power > 0 ? typeEffect(sk.elem, e.elem) : 1;
                const effColor = eff >= 1.4 ? '#4ade80' : eff < 0.8 ? '#fb7185' : '#94a3b8';
                const effTxt = sk.power > 0 ? (eff >= 1.4 ? `效果绝佳 ×${eff}` : eff < 0.8 ? `效果欠佳 ×${eff}` : '') : (sk.heal ? '回复生命' : sk.shield ? '展开护盾' : '辅助');
                return (
                  <button key={sid} className="tb-skill-btn" onClick={() => runAction({ type: 'skill', skillId: sid })} disabled={battle.phase !== 'player'} data-testid={`tsk-${sid}`}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 900, fontSize: 13 }}>
                      <span>{TELEM_MAP[sk.elem].icon}</span><span>{sk.name}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: 11, color: '#a7f3d0' }}>
                      <span>{sk.power > 0 ? `威力 ${sk.power}` : '支援'} · 能量+{sk.energy || 1}</span>
                      {effTxt && <span style={{ color: effColor, fontWeight: 900 }}>{effTxt}</span>}
                    </div>
                  </button>
                );
              })}
              {p && (() => {
                const usk = TSKILLS[p.ultId];
                return (
                  <button
                    className={`tb-skill-btn ult ${p.energy >= 3 ? 'ready' : ''}`}
                    disabled={p.energy < 3 || battle.phase !== 'player'}
                    onClick={() => runAction({ type: 'ult' })}
                    data-testid="tult-btn"
                    title={usk?.desc}
                  >
                    <div style={{ fontWeight: 900, fontSize: 13.5 }}>✦ 超杀 · {usk?.name.replace(/^超杀·/, '')}</div>
                    <div style={{ fontSize: 11 }}>{p.energy >= 3 ? '点击释放立绘特写大招！' : `能量未满（${p.energy}/3）`}</div>
                  </button>
                );
              })()}
            </div>
          </div>

          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button className={`t-btn sm ${switchOpen ? 'gold' : ''}`} onClick={() => setSwitchOpen((v) => !v)} data-testid="t-switch-btn">换魔物（3 席轮换）</button>
              <button className="t-btn sm ghost" disabled={battle.potionsLeft <= 0 || !p || p.hp >= p.maxHp} onClick={() => runAction({ type: 'potion' })} data-testid="t-potion-btn">
                <Heart size={12} /> 伤药 ×{battle.potionsLeft}
              </button>
              <button className="t-btn sm ghost" onClick={() => runAction({ type: 'guard' })} disabled={battle.phase !== 'player'} data-testid="t-guard-btn">
                <Shield size={12} /> 防御架势
              </button>
              <div className="t-chip" style={{ justifyContent: 'center', fontSize: 11 }}>剩余伤药 {battle.potionsLeft}</div>
            </div>
            {switchOpen && (
              <div style={{ marginTop: 6 }} data-testid="t-switch-panel">
                {battle.playerTeam.map((u) => (
                  <button
                    key={u.uid}
                    className="t-btn ghost t-sub-btn"
                    disabled={u.fainted || u.uid === p.uid}
                    onClick={() => runAction({ type: 'switch', uid: u.uid })}
                    data-testid={`t-switch-to-${u.uid}`}
                  >
                    <img src={assetUrl(SPECIES_MAP[u.speciesId].art)} alt={u.name} style={{ width: 26, height: 26, borderRadius: '50%', objectFit: 'cover' }} />
                    <span style={{ fontSize: 12 }}>{u.name} Lv.{u.level}（HP {u.hp}/{u.maxHp}） {u.uid === p.uid ? '· 当前在场' : ''}</span>
                  </button>
                ))}
              </div>
            )}
            <div style={{ marginTop: 6, fontSize: 10.5, color: '#99f6e4', maxHeight: 56, overflowY: 'auto', background: 'rgba(2,14,22,0.65)', borderRadius: 6, padding: 6 }} data-testid="t-battle-log">
              {battle.log.slice(-4).map((l, i) => <div key={i}>{l}</div>)}
            </div>
          </div>
        </div>
      </div>

      {/* 超杀立绘 Cut-in 特写 */}
      {ultFlash && (
        <div
          onClick={() => setUltFlash(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 100050, background: `radial-gradient(circle at 40% 50%, ${ultFlash.color}55, rgba(8,4,18,0.96) 70%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24, cursor: 'pointer', padding: 20 }}
          data-testid="t-ult-cutin"
        >
          <div style={{ position: 'relative', width: 'min(360px, 52vw)', height: 'min(360px, 52vw)', borderRadius: 24, overflow: 'hidden', border: `4px solid ${ultFlash.color}`, boxShadow: `0 0 60px ${ultFlash.color}` }}>
            <img src={assetUrl(ultFlash.art)} alt={ultFlash.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div style={{ maxWidth: '40vw' }}>
            <div style={{ fontSize: 14, color: '#fde047', fontWeight: 900, letterSpacing: 3 }}>ULTIMATE · 超杀解放</div>
            <h2 style={{ fontSize: 'clamp(22px, 4vw, 38px)', margin: '8px 0', color: '#fff', lineHeight: 1.25 }}>{ultFlash.skillName}</h2>
            <p style={{ color: '#fde68a', fontSize: 15, fontWeight: 800 }}>{ultFlash.name}</p>
            <button className="t-btn gold" onClick={(e) => { e.stopPropagation(); setUltFlash(null); }} data-testid="t-ult-close-btn" style={{ marginTop: 14 }}>继续战斗</button>
          </div>
        </div>
      )}

      {/* 胜利结算 */}
      {battle.phase === 'victory' && (
        <div className="t-mask" data-testid="t-victory-modal">
          <div className="t-modal" style={{ maxWidth: 520, textAlign: 'center' }}>
            <div style={{ fontSize: 14, letterSpacing: 3, color: '#5eead4', fontWeight: 900 }}>VICTORY · 胜利！</div>
            <h3 style={{ fontSize: 30, margin: '8px 0', color: '#fde047' }}>战胜了 {battle.trainerName}！</h3>
            {settleNote && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '16px 0' }}>
                <div className="t-card" style={{ padding: 10 }}><div className="t-muted">出战经验</div><strong style={{ fontSize: 20, color: '#5eead4' }}>+{settleNote.expEach}</strong></div>
                <div className="t-card" style={{ padding: 10 }}><div className="t-muted">金币奖励</div><strong style={{ fontSize: 20, color: '#fde047' }}>+{settleNote.gold}G</strong></div>
                <div className="t-card" style={{ padding: 10 }}><div className="t-muted">升级</div><strong style={{ fontSize: 20, color: '#fff' }}>{settleNote.levelUps} 次</strong></div>
              </div>
            )}
            {settleNote?.badgeText && <p style={{ color: '#fde047', fontWeight: 900, fontSize: 15 }}>★ {settleNote.badgeText}</p>}
            <p className="t-muted">星辉共鸣经验已同步分享给随行小队全员（后备伙伴也拿到 65% 经验）！</p>
            <button className="t-btn primary" style={{ marginTop: 10, padding: '11px 30px', fontSize: 14 }} onClick={onFinishContinue} data-testid="t-battle-continue">收下胜利果实</button>
          </div>
        </div>
      )}

      {/* 失败结算 */}
      {battle.phase === 'defeat' && (
        <div className="t-mask" data-testid="t-defeat-modal">
          <div className="t-modal" style={{ maxWidth: 540 }}>
            <h3 style={{ color: '#fca5a5', marginTop: 0 }}>伙伴们都累倒了……</h3>
            <p style={{ color: '#f0fdfa', fontSize: 14, lineHeight: 1.7 }}>{loseQuote || `${battle.trainerName}：别灰心，整顿好队伍再来吧！`}</p>
            <div className="t-card" style={{ padding: 10, marginBottom: 12 }}>
              <p>小提示：属性克制是胜负手（火克草/冰、水克火/岩、草克水/岩、电克水/风、光暗互克）！可以去营地用【免费训练场】快速升级、去野外抓几只克制属性的魔物，或让草系魔物用催眠孢子控场。</p>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className="t-btn ghost" onClick={onCamp} data-testid="t-battle-camp">回营地训练调整</button>
              <button className="t-btn primary" onClick={onRetry} data-testid="t-battle-retry">免费回满状态 · 立即重赛</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 100060, background: 'rgba(4,30,42,0.96)', border: '1.5px solid #fde047', padding: '8px 16px', borderRadius: 8, fontSize: 12.5, fontWeight: 700 }} data-testid="t-battle-toast">
          {toast}
        </div>
      )}
      <div style={{ display: 'none' }}><Swords size={1} /><Zap size={1} /><Sparkles size={1} />{speakerImg('')}{trainerMeta?.name}</div>
    </div>
  );
};
