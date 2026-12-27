import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Swords, Shield, Sparkles, Layers, FlaskConical, Repeat, Zap, Play, FastForward, SkipForward, LogOut, HelpCircle } from 'lucide-react';
import {
  CHAR_MAP, PERSONA_MAP, PSKILLS, P_ITEMS, ELEM_MAP, BLESSINGS,
} from './pData';
import type { PElement, PSkill } from './pData';
import {
  activeActor, allFoesDown, alliesOf, canAffordSkill, enemiesOf, livingAllies, livingEnemies, unitByUid,
} from './pEngine';
import type { PAction, PBattleState, PEvent, PUnit } from './pEngine';
import type { PAudio } from './pAudio';
import { speakerImg } from '../components/GameIcons';
import { assetUrl } from '../game/config';

const ALL_ELEMENTS: PElement[] = ['phys', 'fire', 'ice', 'elec', 'wind', 'light', 'dark', 'almighty'];

function EnemyEmblem({ kind, color }: { kind: string; color: string }) {
  return (
    <svg viewBox="0 0 120 120" width="118" height="118" aria-hidden="true">
      <defs>
        <radialGradient id={`glow-${kind}-${color.replace('#', '')}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={color} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#03101d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="54" fill={`url(#glow-${kind}-${color.replace('#', '')})`} stroke={color} strokeOpacity="0.35" strokeDasharray="4 4" />
      {kind === 'imp' && (
        <g>
          <path d="M26 78 C20 52 34 32 60 30 C86 32 100 52 94 78 C88 90 32 90 26 78 Z" fill="#13293d" stroke={color} strokeWidth="3" />
          <path d="M34 36 L26 18 L44 30 Z M86 36 L94 18 L76 30 Z" fill={color} />
          <ellipse cx="48" cy="56" rx="6" ry="8" fill={color} />
          <ellipse cx="72" cy="56" rx="6" ry="8" fill={color} />
          <path d="M44 74 L52 68 L60 75 L68 68 L76 74" stroke={color} strokeWidth="3" fill="none" />
        </g>
      )}
      {kind === 'knight' && (
        <g>
          <path d="M36 26 L60 14 L84 26 L88 68 L72 92 L48 92 L32 68 Z" fill="#1e293b" stroke={color} strokeWidth="3" />
          <path d="M38 50 L56 46 L56 54 L38 56 Z M64 46 L82 50 L82 56 L64 54 Z" fill="#38bdf8" />
          <path d="M60 18 L60 44" stroke={color} strokeWidth="4" />
          <path d="M94 24 L94 96 M86 34 L102 34" stroke={color} strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {kind === 'witch' && (
        <g>
          <path d="M28 94 L38 30 L60 14 L82 30 L92 94 Z" fill="#0c2d48" stroke={color} strokeWidth="2.5" />
          <path d="M46 22 L52 6 L60 18 L68 6 L74 22" stroke={color} strokeWidth="3" fill="none" />
          <path d="M46 48 L54 45 L54 51 Z M66 45 L74 48 L66 51 Z" fill="#67e8f9" />
          <circle cx="95" cy="54" r="9" fill={color} opacity="0.8" />
        </g>
      )}
      {kind === 'oni' && (
        <g>
          <path d="M32 88 L30 40 L44 26 L76 26 L90 40 L88 88 Z" fill="#3b0d14" stroke={color} strokeWidth="3" />
          <path d="M38 28 C28 12 20 14 18 8 C30 10 38 16 46 24 Z M82 28 C92 12 100 14 102 8 C90 10 82 16 74 24 Z" fill={color} />
          <path d="M42 50 L54 54 M78 50 L66 54" stroke="#fde047" strokeWidth="5" strokeLinecap="round" />
          <path d="M46 72 L54 66 L60 72 L66 66 L74 72" stroke="#fca5a5" strokeWidth="3" fill="none" />
        </g>
      )}
      {kind === 'idol' && (
        <g>
          <ellipse cx="60" cy="56" rx="28" ry="36" fill="#422006" stroke={color} strokeWidth="3" />
          <path d="M60 14 L64 32 L82 26 L70 40 L84 50 L64 48 L60 64 L56 48 L36 50 L50 40 L38 26 L56 32 Z" fill={color} opacity="0.85" />
          <ellipse cx="49" cy="54" rx="5" ry="8" fill="#1e1b4b" />
          <ellipse cx="71" cy="54" rx="5" ry="8" fill="#1e1b4b" />
          <path d="M50 74 L70 74" stroke={color} strokeWidth="4" />
        </g>
      )}
      {kind === 'treasure' && (
        <g>
          <rect x="24" y="40" width="72" height="50" rx="6" fill="#422006" stroke={color} strokeWidth="3" />
          <path d="M24 52 L96 52" stroke={color} strokeWidth="5" />
          <rect x="52" y="48" width="16" height="18" fill={color} />
          <circle cx="38" cy="32" r="5" fill="#fef08a" />
          <circle cx="84" cy="28" r="4" fill="#fef08a" />
        </g>
      )}
    </svg>
  );
}

const AFF_LABEL: Record<string, string> = { weak: '弱', resist: '耐', drain: '吸', repel: '反', null: '无', normal: '' };
const AFF_TITLE: Record<string, string> = {
  weak: '弱点：受到 1.5 倍伤害并倒地（触发 1 More）',
  resist: '耐性：伤害减半',
  drain: '吸收：攻击它会替它回血！',
  repel: '反射：攻击会反弹伤害到自己！',
  null: '无效：伤害为 0',
  normal: '普通效果：无弱点也无抗性',
};

function affinityClass(aff: string) {
  if (aff === 'weak') return 'is-weak';
  if (aff === 'resist') return 'is-resist';
  if (aff === 'drain') return 'is-drain';
  if (aff === 'repel') return 'is-repel';
  if (aff === 'null') return 'is-null';
  return '';
}

const THEURGY_QUOTES: Record<string, string> = {
  elaina: '「哼，惹怒魔女的下场——就是这样哦。」',
  frieren: '「在我面前，魔法没有秘密。」',
  fern: '「瞄准，然后——一击贯穿。」',
  megumin: '「吾之爆裂，响彻影之彼方！Explosion——！」',
  roxy: '「洛琪希的魔术，可不只是治水那么简单。」',
  will: '「只要剑还在手里，就不会后退半步！」',
  maple: '「嘿嘿，谁敢欺负我的伙伴？」',
  elfaria: '「在永冻的星光里……静止吧。」',
};

export interface PBattleViewProps {
  battle: PBattleState;
  battleId: number;
  chapterTitle: string;
  chapterArt: string;
  blessings: string[];
  bossHint?: string;
  victoryLevelUps: number;
  onAction: (a: PAction) => { ok: boolean; reason?: string };
  onAutoStep: () => { ok: boolean; reason?: string };
  onVictoryContinue: () => void;
  onDefeatRetry: () => void;
  onDefeatExit: () => void;
  onEscape: () => void;
  audio: PAudio;
  onOpenGuide: () => void;
}

export const PBattleView: React.FC<PBattleViewProps> = ({
  battle, battleId, chapterTitle, chapterArt, blessings, bossHint, victoryLevelUps,
  onAction, onAutoStep, onVictoryContinue, onDefeatRetry, onDefeatExit, onEscape, audio, onOpenGuide,
}) => {
  const [cursor, setCursor] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState<'skill' | 'swap' | 'item' | null>('skill');
  const [selEnemyUid, setSelEnemyUid] = useState<number | null>(null);
  const [pendingSkill, setPendingSkill] = useState<string | null>(null);
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [autoOn, setAutoOn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [allOutOpen, setAllOutOpen] = useState(false);
  const [allOutDmg, setAllOutDmg] = useState(0);
  const allOutSeenRef = useRef<Set<number>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCursor(0);
    setMenu('skill');
    setSelEnemyUid(null);
    setPendingSkill(null);
    setPendingItem(null);
    setAutoOn(false);
    setAllOutOpen(false);
    allOutSeenRef.current = new Set();
  }, [battleId]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  };

  // 演出游标推进
  useEffect(() => {
    const total = battle.events.length;
    if (cursor >= total) return;
    const ev = battle.events[cursor];
    const base = ev.kind === 'onemore' || ev.kind === 'allout' || ev.kind === 'theurgy' ? 480 : ev.kind === 'turnStart' || ev.kind === 'recover' ? 210 : 310;
    const t = window.setTimeout(() => {
      // 播放音效
      if (ev.kind === 'hit') {
        if (ev.tag === 'WEAK') audio.weak();
        else if (ev.ele === 'phys') audio.slash();
        else audio.magic();
      } else if (ev.kind === 'heal') audio.heal();
      else if (ev.kind === 'onemore') audio.oneMore();
      else if (ev.kind === 'skillCast') audio.magic();
      else if (ev.kind === 'guard') audio.guard();
      setCursor((c) => Math.min(total, c + 1));
    }, Math.max(80, base / speed));
    return () => window.clearTimeout(t);
  }, [cursor, battle, speed, audio]);

  // 总攻击演出弹层（演出游标推进到 allout 起始事件时触发）
  useEffect(() => {
    if (cursor <= 0) return;
    const ev = battle.events[cursor - 1];
    if (ev && ev.kind === 'allout' && (ev.amount || 0) === 0 && !allOutSeenRef.current.has(cursor - 1)) {
      allOutSeenRef.current.add(cursor - 1);
      const summary = battle.events.slice(cursor, cursor + 4).find((e) => e.kind === 'allout' && (e.amount || 0) > 0);
      setAllOutDmg(summary?.amount || ev.amount || 0);
      setAllOutOpen(true);
      audio.allOut();
      const t = window.setTimeout(() => setAllOutOpen(false), 4500);
      return () => window.clearTimeout(t);
    }
  }, [cursor, battle.events, audio]);

  // 神通法音效
  useEffect(() => {
    if (cursor <= 0) return;
    const ev = battle.events[cursor - 1];
    if (ev && ev.kind === 'theurgy') audio.theurgy();
    if (ev && ev.kind === 'guardian') audio.velvet();
  }, [cursor, battle.events, audio]);

  const foes = livingEnemies(battle);
  const allies = alliesOf(battle);
  const effSelUid = selEnemyUid != null && foes.some((f) => f.uid === selEnemyUid) ? selEnemyUid : foes[0]?.uid;
  const selFoe = unitByUid(battle, effSelUid);
  const actor = activeActor(battle);
  const foesDown = allFoesDown(battle);

  // 本回合浮动数字（最后一次 turnStart 之后的事件）
  const feedbackMap = useMemo(() => {
    const vis = battle.events.slice(0, cursor);
    let startIdx = 0;
    for (let i = vis.length - 1; i >= 0; i--) {
      if (vis[i].kind === 'turnStart') { startIdx = i; break; }
    }
    const map = new Map<number, { ev: PEvent; idx: number }>();
    for (let i = startIdx; i < vis.length; i++) {
      const e = vis[i];
      if ((e.kind === 'hit' || e.kind === 'heal' || e.kind === 'revive') && e.targetUid != null) {
        map.set(e.targetUid, { ev: e, idx: i });
      }
    }
    return map;
  }, [battle.events, cursor]);

  const latestNotable = useMemo(() => {
    const slice = battle.events.slice(Math.max(0, cursor - 6), cursor);
    for (let i = slice.length - 1; i >= 0; i--) {
      const e = slice[i];
      if (['onemore', 'down', 'interrupt', 'phaseChange', 'guardian', 'theurgy', 'followup', 'shift', 'swap', 'bossCharge'].includes(e.kind)) return { ev: e, idx: Math.max(0, cursor - 6) + i };
    }
    return null;
  }, [battle.events, cursor]);

  // 自动战斗定时器
  useEffect(() => {
    if (!autoOn || battle.phase !== 'playerTurn') {
      if (autoOn && battle.phase !== 'playerTurn') setAutoOn(false);
      return;
    }
    if (allOutOpen) return;
    const t = window.setTimeout(() => {
      const r = onAutoStep();
      if (!r.ok) showToast(r.reason || '自动托管暂停');
    }, Math.round(620 / speed));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOn, battle, cursor, allOutOpen, speed]);

  // R 快捷键总攻击
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') {
        if (battle.phase === 'playerTurn' && allFoesDown(battle)) {
          e.preventDefault();
          onAction({ type: 'allout' });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [battle, onAction]);

  const doAction = (a: PAction) => {
    const r = onAction(a);
    if (!r.ok && r.reason) showToast(r.reason);
    if (r.ok) {
      setPendingSkill(null);
      setPendingItem(null);
      setAutoOn(false);
      if (a.type === 'personaSwap') setMenu('skill');
    }
    return r;
  };

  const clickSkill = (sk: PSkill) => {
    if (!actor) return;
    if (sk.target === 'oneAlly' || sk.target === 'deadAlly') {
      setPendingSkill(sk.id);
      setPendingItem(null);
      setMenu('skill');
      audio.click();
      return;
    }
    doAction({ type: 'skill', skillId: sk.id, targetUid: sk.target === 'oneEnemy' ? effSelUid : undefined });
  };

  const clickItem = (itemId: string) => {
    const it = P_ITEMS.find((x) => x.id === itemId);
    if (!it) return;
    if (it.effect === 'buffAll') {
      doAction({ type: 'item', itemId });
      return;
    }
    setPendingItem(itemId);
    setPendingSkill(null);
  };

  const finishAllyPick = (uid: number) => {
    if (pendingSkill) doAction({ type: 'skill', skillId: pendingSkill, targetUid: uid });
    else if (pendingItem) doAction({ type: 'item', itemId: pendingItem, targetUid: uid });
    else setPendingSkill(null);
  };

  const pendingTargetFilter = (): { title: string; allow: (u: PUnit) => boolean } | null => {
    if (pendingSkill) {
      const sk = PSKILLS[pendingSkill];
      if (sk.target === 'deadAlly') return { title: `选择要复活的队友（${sk.name}）`, allow: (u) => !u.alive };
      return { title: `选择技能目标队友（${sk.name}）`, allow: (u) => u.alive };
    }
    if (pendingItem) {
      const it = P_ITEMS.find((x) => x.id === pendingItem)!;
      if (it.effect === 'revive') return { title: `选择要复活的队友（${it.name}）`, allow: (u) => !u.alive };
      if (it.effect === 'cure') return { title: `选择要拍醒的队友（${it.name}）`, allow: (u) => u.alive };
      return { title: `选择使用道具的队友（${it.name}）`, allow: (u) => u.alive };
    }
    return null;
  };
  const pickFilter = pendingTargetFilter();

  const blessingObjs = blessings.map((id) => BLESSINGS.find((b) => b.id === id)).filter(Boolean) as typeof BLESSINGS;

  return (
    <div className="p-battle-root" data-testid="p-battle-view" data-phase={battle.phase} data-turn={battle.turn}>
      <div className="p-battle-bg" style={{ backgroundImage: `url(${assetUrl(chapterArt)})` }} />
      <div className="p-battle-tint" />
      <svg className="p-stage-sigil" viewBox="0 0 600 360" aria-hidden="true">
        <g fill="none" stroke="#7dd3fc" strokeWidth="1.6">
          <circle cx="300" cy="180" r="165" />
          <circle cx="300" cy="180" r="145" strokeDasharray="8 6" />
          <circle cx="300" cy="180" r="102" stroke="#5eead4" />
          <polygon points="300,20 430,260 130,100 470,100 170,260" stroke="#38bdf8" strokeOpacity="0.75" />
          <polygon points="300,340 170,100 470,260 130,260 430,100" stroke="#fde047" strokeOpacity="0.35" />
        </g>
      </svg>

      <div className="p-battle-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flexWrap: 'wrap' }}>
          <span className="p-chip" data-testid="turn-indicator">Turn {battle.turn}</span>
          <strong style={{ fontSize: 14, color: '#e0f2fe', letterSpacing: 1 }}>{chapterTitle}</strong>
          <span className="p-chip p-hide-sm">1 MORE 连锁 {battle.oneMoreChain}/5</span>
          {blessingObjs.length > 0 && (
            <span className="p-chip gold p-hide-sm" title={blessingObjs.map((b) => `${b.name}：${b.desc}`).join('\n')}>
              塔罗祝福 ×{blessingObjs.length}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className={`p-btn sm ${autoOn ? 'gold' : 'ghost'}`} onClick={() => { setAutoOn((v) => !v); audio.click(); }} data-testid="auto-battle-btn" title="自动托管：AI 自动打弱点、治疗、换面具与总攻击">
            <Play size={12} /> {autoOn ? '停止托管' : '自动战斗'}
          </button>
          <button className="p-btn sm ghost" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} data-testid="speed-btn">
            <FastForward size={12} /> {speed}×
          </button>
          <button className="p-btn sm ghost" onClick={() => setCursor(battle.events.length)} data-testid="skip-anim-btn" title="立即播完所有特效">
            <SkipForward size={12} /> 跳过演出
          </button>
          <button className="p-icon-btn" onClick={onOpenGuide} title="战斗机制说明" data-testid="battle-help-btn"><HelpCircle size={16} /></button>
          <button className="p-btn sm red" onClick={onEscape} data-testid="battle-escape-btn" title="撤回塔区地图，不消耗道具、保留战前状态">
            <LogOut size={12} /> 撤退
          </button>
        </div>
      </div>

      <div className="p-battle-stage">
        {bossHint && foes.some((f) => f.isBoss) && (
          <div style={{ textAlign: 'center', fontSize: 12, color: '#fde68a', background: 'rgba(120, 53, 15, 0.35)', border: '1px solid rgba(251, 191, 36, 0.3)', borderRadius: 6, padding: '5px 10px' }}>
            Boss 情报：{bossHint}
          </div>
        )}

        {/* 敌方阵列 */}
        <div className="p-enemies-row" data-testid="enemy-row">
          {enemiesOf(battle).filter((u) => !u.escaped).map((u) => {
            const isSel = u.uid === effSelUid && u.alive;
            const fb = feedbackMap.get(u.uid);
            return (
              <div
                key={u.uid}
                className={`p-enemy-card ${u.isBoss ? 'boss' : ''} ${isSel ? 'selected' : ''} ${u.bossCharge ? 'charging' : ''}`}
                data-testid={`penemy-${u.uid}`}
                data-alive={u.alive}
                data-down={u.down}
                data-hp={u.hp}
                data-enemyid={u.enemyId}
                style={u.down || !u.alive ? { opacity: u.alive ? 0.86 : 0.32 } : undefined}
                onClick={() => { if (u.alive) { setSelEnemyUid(u.uid); audio.click(); } }}
              >
                {isSel && u.alive && <div className="p-target-arrow">▼ TARGET</div>}
                {fb && (
                  <div key={fb.idx} className={`p-float-num ${fb.ev.tag === 'WEAK' ? 'weak' : fb.ev.kind !== 'hit' || (fb.ev.amount || 0) > 0 && fb.ev.ele === 'support' ? 'heal' : ''}`} data-testid={`fb-${u.uid}`}>
                    <span>
                      {fb.ev.kind === 'heal' || fb.ev.kind === 'revive' || fb.ev.tag === 'DRAIN' ? '+' : ''}
                      {fb.ev.tag === 'NULL' ? 'NULL' : fb.ev.amount}
                    </span>
                    {fb.ev.tag && fb.ev.tag !== 'ALMIGHTY' && (
                      <small>{fb.ev.tag === 'WEAK' ? 'WEAK!' : fb.ev.tag === 'CRIT' ? 'CRITICAL!' : fb.ev.tag === 'RESIST' ? 'RESIST' : fb.ev.tag === 'GUARD' ? 'GUARD' : fb.ev.tag}</small>
                    )}
                  </div>
                )}
                <div className="p-enemy-art">
                  {u.bossArt ? (
                    <>
                      <img className="p-enemy-art-img" src={assetUrl(u.bossArt)} alt={u.name} />
                      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(4,18,32,0.75), transparent 40%)' }} />
                    </>
                  ) : (
                    <EnemyEmblem kind={u.kind} color={u.color} />
                  )}
                  {u.bossPhase > 1 && u.alive && (
                    <span className="p-stag charge" style={{ position: 'absolute', left: 8, top: 8 }}>第 {u.bossPhase} 形态</span>
                  )}
                </div>
                <div className="p-enemy-name">
                  <span>{u.name}</span>
                  <span style={{ color: '#7dd3fc', fontSize: 11 }}>{u.hp}/{u.maxHp}</span>
                </div>
                <div className={`p-bar hp ${u.hp / u.maxHp < 0.3 ? 'low' : ''}`} style={{ marginTop: 4 }}>
                  <i style={{ width: `${Math.max(0, (u.hp / u.maxHp) * 100)}%` }} />
                </div>
                <div className="p-status-tags">
                  {u.down && <span className="p-stag down">DOWN 倒地</span>}
                  {u.dizzy && <span className="p-stag dizzy">★ DIZZY 眩晕</span>}
                  {u.bossCharge && <span className="p-stag charge" data-testid={`boss-charge-tag-${u.uid}`}>⚠ 蓄力中：{u.bossCharge}</span>}
                  {u.shield > 0 && <span className="p-stag shield">护盾 {u.shield}</span>}
                  {u.buffs.atk > 0 && <span className="p-stag buff">攻+{u.buffs.atk}%</span>}
                  {u.guard && <span className="p-stag guard">防御</span>}
                </div>
                {/* 8 属性弱点盘 */}
                <div className="p-weak-wheel" title="弱点八宫格：探索属性或使用魔导解析可永久揭示对应格">
                  {ALL_ELEMENTS.map((elId) => {
                    const meta = ELEM_MAP[elId];
                    const known = u.known[elId];
                    const aff = known ? (u.affinity[elId] || 'normal') : '?';
                    return (
                      <div
                        key={elId}
                        className={`p-weak-cell ${known ? affinityClass(String(aff)) : ''}`}
                        data-testid={`aff-${u.uid}-${elId}`}
                        data-aff={String(aff)}
                        title={`${meta.name}：${known ? AFF_TITLE[String(aff)] || '' : '尚未探明（尝试用该属性攻击或使用魔导解析）'}`}
                      >
                        <span>{known ? meta.icon : '?'}</span>
                        {known && AFF_LABEL[String(aff)] && <span className="w-tag">{AFF_LABEL[String(aff)]}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 中央提示横幅 */}
        {latestNotable && battle.phase === 'playerTurn' && !allOutOpen && (
          <div
            key={latestNotable.idx}
            className={`p-center-banner ${latestNotable.ev.kind === 'onemore' ? 'om' : latestNotable.ev.kind === 'bossCharge' || latestNotable.ev.kind === 'phaseChange' ? 'bad' : ''}`}
            data-testid="p-center-banner"
            data-ekind={latestNotable.ev.kind}
          >
            {latestNotable.ev.kind === 'onemore' ? '1 MORE！额外行动' :
             latestNotable.ev.kind === 'interrupt' ? '蓄力打断成功！' :
             latestNotable.ev.kind === 'guardian' ? '羁绊守护发动！' :
             latestNotable.ev.text.replace(/[【】]/g, '').slice(0, 34)}
          </div>
        )}

        {bossHint && !foes.some((f) => f.isBoss) && null}
      </div>

      {/* 底部：我方小队 + 指令面板 */}
      <div className="p-battle-bottom">
        <div className="p-party-grid" data-testid="party-grid">
          {allies.map((u) => {
            const c = u.charId ? CHAR_MAP[u.charId] : undefined;
            const avatar = c ? speakerImg(c.speaker) : undefined;
            const persona = u.personaId ? PERSONA_MAP[u.personaId] : undefined;
            const fb = feedbackMap.get(u.uid);
            const isActive = actor?.uid === u.uid;
            return (
              <div
                key={u.uid}
                className={`p-ally-card ${isActive ? 'active' : ''} ${!u.alive ? 'dead' : ''} ${pickFilter && pickFilter.allow(u) ? 'pickable' : ''}`}
                data-testid={`pally-${u.uid}`}
                onClick={() => { if (pickFilter && pickFilter.allow(u)) finishAllyPick(u.uid); }}
              >
                {fb && (
                  <div key={fb.idx} className={`p-float-num ${fb.ev.kind !== 'hit' || fb.ev.tag === 'DRAIN' ? 'heal' : ''}`} data-testid={`fb-${u.uid}`}>
                    <span>{fb.ev.kind === 'heal' || fb.ev.kind === 'revive' ? '+' : '-'}{fb.ev.amount}</span>
                  </div>
                )}
                {avatar ? <img className="p-avatar" src={avatar} alt={u.name} /> : <div className="p-avatar" />}
                <div className="p-ally-info">
                  <div className="p-ally-name-row">
                    <span>{u.name}{isActive && <span style={{ color: '#5eead4', marginLeft: 5 }}>▶</span>}</span>
                    <span style={{ fontSize: 10.5, color: '#bae6fd' }}>{u.hp}/{u.maxHp}</span>
                  </div>
                  <div className={`p-bar hp ${u.hp / u.maxHp < 0.3 ? 'low' : ''}`}><i style={{ width: `${(u.hp / u.maxHp) * 100}%` }} /></div>
                  <div className="p-ally-name-row" style={{ fontSize: 10, color: '#67e8f9' }}>
                    <span>MP {u.mp}/{u.maxMp}</span>
                    <span style={{ color: '#fde047' }}>神通 {Math.floor(u.theurgy)}%</span>
                  </div>
                  <div className="p-bar mp"><i style={{ width: `${(u.mp / u.maxMp) * 100}%` }} /></div>
                  <div className="p-bar theurgy"><i style={{ width: `${u.theurgy}%` }} /></div>
                  <div className="p-ally-sub">{persona ? `面具：${persona.name}` : c?.title}</div>
                  <div className="p-status-tags">
                    {u.down && <span className="p-stag down">DOWN</span>}
                    {u.dizzy && <span className="p-stag dizzy">眩晕</span>}
                    {u.guard && <span className="p-stag guard">防御中</span>}
                    {u.shield > 0 && <span className="p-stag shield">盾 {u.shield}</span>}
                    {u.charged !== 'none' && <span className="p-stag buff">蓄力</span>}
                    {u.theurgy >= 100 && <span className="p-stag buff">神通就绪</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-cmd-panel">
          {foesDown && battle.phase === 'playerTurn' && (
            <button className="p-allout-btn" onClick={() => doAction({ type: 'allout' })} data-testid="allout-btn">
              ★ ALL-OUT ATTACK 总攻击！（快捷键 R） ★
            </button>
          )}

          {battle.oneMore && actor && battle.phase === 'playerTurn' && (
            <div className="p-onemore-bar" data-testid="onemore-banner">
              <div className="p-onemore-title">
                <span>⚡ 1 MORE！{actor.name} 额外行动</span>
                <span style={{ fontSize: 11 }}>连锁 {battle.oneMoreChain}</span>
              </div>
              <div style={{ fontSize: 11, opacity: 0.92, marginTop: 3 }}>直接继续使用技能追击，或换人接力 Shift 把机会交给队友：</div>
              <div className="p-shift-btns">
                {livingAllies(battle).filter((a) => a.uid !== actor.uid && !a.down && !a.dizzy).map((a) => (
                  <button
                    key={a.uid}
                    className="p-btn sm gold"
                    onClick={() => doAction({ type: 'shift', targetUid: a.uid })}
                    data-testid={`shift-to-${a.uid}`}
                  >
                    <Repeat size={11} /> Shift → {a.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {pickFilter && (
            <div className="p-sub-panel" data-testid="ally-picker">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 12, fontWeight: 800, color: '#fde047' }}>
                <span>{pickFilter.title}</span>
                <button className="p-btn sm ghost" onClick={() => { setPendingSkill(null); setPendingItem(null); }} data-testid="cancel-target-btn">取消</button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {allies.map((u) => (
                  <button key={u.uid} className="p-btn sm" disabled={!pickFilter.allow(u)} onClick={() => finishAllyPick(u.uid)} data-testid={`pick-ally-${u.uid}`}>
                    {u.name}（{u.hp} HP）
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ fontSize: 12, color: '#7dd3fc', fontWeight: 700 }}>
            当前行动：<strong style={{ color: '#fff' }} data-testid="active-actor-name">{actor ? `${actor.name}（${actor.personaId ? PERSONA_MAP[actor.personaId].name : '固有技能'}）` : '—'}</strong>
            {selFoe && <span style={{ marginLeft: 10 }}>目标：<strong style={{ color: '#fde047' }}>{selFoe.name}</strong></span>}
          </div>

          <div className="p-cmd-grid">
            <button className={`p-cmd-btn ${menu === 'skill' ? 'active' : ''}`} onClick={() => setMenu(menu === 'skill' ? null : 'skill')} data-testid="cmd-skill">
              <Swords size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />人格面具技能
            </button>
            <button
              className={`p-cmd-btn ${menu === 'swap' ? 'active' : ''}`}
              disabled={!actor || actor.charId !== 'elaina'}
              onClick={() => setMenu(menu === 'swap' ? null : 'swap')}
              data-testid="cmd-swap"
              title={actor?.charId === 'elaina' ? '切换人格面具不消耗行动权（每回合限 1 次）' : '只有伊蕾娜（Wild Card）可切换人格面具'}
            >
              <Layers size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />切换面具
            </button>
            <button
              className={`p-cmd-btn theurgy ${(actor?.theurgy || 0) >= 100 ? 'ready' : ''}`}
              disabled={!actor || actor.theurgy < 100}
              onClick={() => doAction({ type: 'theurgy' })}
              data-testid="theurgy-btn"
              title={actor ? `${CHAR_MAP[actor.charId || 'elaina'].theurgyName}：${CHAR_MAP[actor.charId || 'elaina'].theurgyDesc}` : ''}
            >
              <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />神通法 {Math.floor(actor?.theurgy || 0)}%
            </button>
            <button className={`p-cmd-btn ${menu === 'item' ? 'active' : ''}`} onClick={() => setMenu(menu === 'item' ? null : 'item')} data-testid="cmd-item">
              <FlaskConical size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />道具
            </button>
            <button className="p-cmd-btn" onClick={() => doAction({ type: 'guard' })} data-testid="guard-btn" disabled={!actor || !!pickFilter}>
              <Shield size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />防御 Guard
            </button>
            <button className="p-cmd-btn" onClick={() => { const an = actor?.skills.find((s) => PSKILLS[s]?.kind === 'analyze'); if (an && actor) doAction({ type: 'skill', skillId: an, targetUid: effSelUid }); else showToast('当前角色未携带「魔导解析」技能——芙莉莲会自动解析敌人 2 项抗性，切换高阶面具或使用不同属性试探也能揭示弱点'); }} data-testid="analyze-btn">
              <Zap size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />魔导解析
            </button>
          </div>

          {menu && actor && (
            <div className="p-sub-panel" data-testid="skill-sub-panel">
              {menu === 'skill' && (
                <>
                  {selFoe && <div style={{ fontSize: 11, color: '#93c5fd', marginBottom: 6 }}>已对 {selFoe.name} 探明弱点提示：红色「弱点!」表示将打出 1.5 倍并击倒；黄色「慎：吸/反」千万别点！</div>}
                  {actor.skills.map((sid) => {
                    const sk = PSKILLS[sid];
                    if (!sk) return null;
                    const aff = canAffordSkill(actor, sk);
                    const ele = sk.ele === 'support' ? undefined : ELEM_MAP[sk.ele];
                    let hint: React.ReactNode = null;
                    if (ele && sk.kind === 'attack' && selFoe) {
                      if (selFoe.known[ele.id]) {
                        const a = selFoe.affinity[ele.id] || 'normal';
                        if (a === 'weak') hint = <span style={{ color: '#fca5a5', fontWeight: 900, fontSize: 11 }}>弱点!</span>;
                        else if (a === 'drain' || a === 'repel') hint = <span style={{ color: '#fbbf24', fontWeight: 900, fontSize: 11 }}>{a === 'drain' ? '慎:吸收' : '慎:反射'}</span>;
                        else if (a === 'resist') hint = <span style={{ color: '#94a3b8', fontSize: 11 }}>耐性</span>;
                        else if (a === 'null') hint = <span style={{ color: '#94a3b8', fontSize: 11 }}>无效</span>;
                      }
                    }
                    const costText = sk.costType === 'mp' ? `MP ${sk.cost}` : sk.costType === 'hp' ? `HP ${sk.cost}%` : '免费';
                    return (
                      <button key={sid} className="p-skill-btn" disabled={!aff.ok} onClick={() => clickSkill(sk)} data-testid={`psk-skill-${sid}`} title={`${sk.desc}${aff.ok ? '' : '（' + (aff.reason || '') + '）'}`}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                          <span style={{ fontSize: 15 }}>{ele ? ele.icon : '✚'}</span>
                          <span style={{ fontWeight: 800 }}>{sk.name}</span>
                          {sk.power > 0 && sk.kind === 'attack' && <span style={{ fontSize: 11, color: '#93c5fd' }}>威力 {sk.power}</span>}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                          {hint}
                          <span style={{ fontSize: 11, color: '#7dd3fc' }}>{costText}</span>
                        </span>
                      </button>
                    );
                  })}
                </>
              )}

              {menu === 'swap' && (
                <>
                  <div style={{ fontSize: 11.5, color: stateSwapColor(battle.swappedThisTurn), marginBottom: 6, fontWeight: 700 }}>
                    {battle.swappedThisTurn ? '本回合已经切换过面具（下回合恢复）' : 'Wild Card 特权：换面具不消耗行动！换后可立即接当前面具技能继续连击'}
                  </div>
                  {battle.foolLoadout.map((pid) => {
                    const p = PERSONA_MAP[pid];
                    if (!p) return null;
                    const equipped = actor.personaId === pid;
                    return (
                      <button key={pid} className="p-skill-btn" disabled={equipped || battle.swappedThisTurn} onClick={() => doAction({ type: 'personaSwap', personaId: pid })} data-testid={`swap-persona-${pid}`}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <img src={assetUrl(p.art)} alt={p.name} style={{ width: 32, height: 32, borderRadius: 5, objectFit: 'cover' }} />
                          <span>
                            <strong style={{ color: p.color }}>{p.name}</strong>
                            <span style={{ fontSize: 11, color: '#93c5fd', marginLeft: 6 }}>{p.role}</span>
                          </span>
                        </span>
                        <span style={{ fontSize: 11, color: equipped ? '#5eead4' : '#7dd3fc' }}>{equipped ? '当前装备' : '切换'}</span>
                      </button>
                    );
                  })}
                </>
              )}

              {menu === 'item' && (
                <>
                  {P_ITEMS.map((it) => {
                    const cnt = battle.itemBag[it.id] || 0;
                    return (
                      <button key={it.id} className="p-skill-btn" disabled={cnt <= 0} onClick={() => clickItem(it.id)} data-testid={`pitem-btn-${it.id}`} title={it.desc}>
                        <span><span style={{ marginRight: 6 }}>{it.emoji}</span><strong>{it.name}</strong> <span style={{ fontSize: 11, color: '#93c5fd', marginLeft: 6 }}>{it.desc}</span></span>
                        <span style={{ color: cnt > 0 ? '#fde047' : '#64748b', fontWeight: 800 }}>×{cnt}</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}

          <div className="p-log-box" data-testid="battle-log">
            {battle.log.slice(-4).map((l, i) => <div key={i}>{l}</div>)}
          </div>
        </div>
      </div>

      {/* 总攻击 Pose 结算特写 */}
      {allOutOpen && (
        <div className="p-allout-overlay" onClick={() => setAllOutOpen(false)} data-testid="allout-overlay">
          <div className="p-allout-slash" />
          <div className="p-allout-flash" />
          <div className="p-allout-frame">
            <img className="p-allout-img" src={assetUrl('art/p_allout_pose.jpg')} alt="不回头看爆炸 Pose" data-testid="allout-pose-img" />
            <div className="p-allout-stamp">ALL-OUT ATTACK</div>
            <div className="p-allout-dmg">{allOutDmg} 伤害</div>
          </div>
          <div className="p-allout-quotes">
            <div className="p-allout-quote">伊蕾娜：{THEURGY_QUOTES.elaina}</div>
            <div className="p-allout-quote">芙莉莲：{THEURGY_QUOTES.frieren}</div>
            <div className="p-allout-quote" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ color: '#fca5a5', fontSize: 12 }}>「不回头看爆炸」· 点击任意处继续</span>
              <button className="p-btn sm gold" onClick={(e) => { e.stopPropagation(); setAllOutOpen(false); }} data-testid="allout-close-btn">继续战斗</button>
            </div>
          </div>
        </div>
      )}

      {/* 胜利结算 */}
      {battle.phase === 'victory' && (
        <div className="p-modal-mask" data-testid="p-victory-modal">
          <div className="p-modal" style={{ textAlign: 'center', maxWidth: 560 }}>
            <div className="p-eyebrow" style={{ justifyContent: 'center' }}>SHADOW VANQUISHED</div>
            <h3 style={{ fontSize: 32, color: '#fde047', marginBottom: 6 }}>战斗胜利！</h3>
            <p className="p-muted">青蓝色的影子消散成星尘，塔区的时针轻轻向前挪动了一格。</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, margin: '16px 0' }}>
              <div className="p-fuse-box"><div className="p-muted">经验值</div><div style={{ fontSize: 22, fontWeight: 900, color: '#5eead4' }}>+{battle.expReward}</div></div>
              <div className="p-fuse-box"><div className="p-muted">金币</div><div style={{ fontSize: 22, fontWeight: 900, color: '#fde047' }}>+{battle.goldReward} G</div></div>
              <div className="p-fuse-box"><div className="p-muted">战术统计</div><div style={{ fontSize: 12, lineHeight: 1.6 }}>1 More ×{battle.statsDelta.oneMores}<br />弱点 ×{battle.statsDelta.weaknessesHit} · 总攻 ×{battle.statsDelta.allOuts}</div></div>
            </div>
            {victoryLevelUps > 0 && <p style={{ color: '#fde047', fontWeight: 900, fontSize: 15 }}>★ 队伍等级提升！LV UP ×{victoryLevelUps}（小队生命、魔力与攻防成长）★</p>}
            <button className="p-btn primary" style={{ marginTop: 8, padding: '12px 34px', fontSize: 15 }} onClick={onVictoryContinue} data-testid="p-victory-continue">
              继续前进 <Swords size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 失败结算 */}
      {battle.phase === 'defeat' && (
        <div className="p-modal-mask" data-testid="p-defeat-modal">
          <div className="p-modal" style={{ maxWidth: 560 }}>
            <div className="p-eyebrow">SWANSONG OF THE DARK HOUR</div>
            <h3 style={{ color: '#fca5a5', fontSize: 26 }}>在影之时间中倒下了……</h3>
            <div className="p-velvet-speaker" style={{ margin: '12px 0', background: 'rgba(5,28,46,0.8)', padding: 12, borderRadius: 8 }}>
              <img src={assetUrl('art/face_igor.jpg')} alt="伊格尔" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }} />
              <div>
                <strong style={{ color: '#7dd3fc' }}>伊格尔</strong>
                <p style={{ margin: '4px 0 0', fontSize: 13, lineHeight: 1.7, color: '#e0f2fe' }}>
                  「呵呵……失败并非终结，而是通向「理解」的阶梯。被反射与吸收伤到了吗？那么下次，请在天鹅绒房间备好多属性的面具——命运之门永远为旅客敞开。」
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button className="p-btn ghost" onClick={onDefeatExit} data-testid="p-defeat-exit">回宿舍休整（结束本次爬塔）</button>
              <button className="p-btn primary" onClick={onDefeatRetry} data-testid="p-defeat-retry">回档重试本节点（恢复战前状态 + 赠 2 伤药）</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="p-toast" data-testid="p-toast">{toast}</div>}
    </div>
  );
};

function stateSwapColor(swapped: boolean): string {
  return swapped ? '#fca5a5' : '#5eead4';
}
