import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Volume2, VolumeX, HelpCircle, Coins, Sparkles, Shield, Users, Layers, Moon, BookOpen, ChevronRight, ShoppingBag } from 'lucide-react';
import './persona.css';
import {
  P_CHAPTERS, PERSONAS, PERSONA_MAP, PENEMIES, PSKILLS, CHARS, CHAR_MAP, SOCIALS, VELVET_QUESTS,
  BLESSINGS, P_ITEMS, ELEM_MAP, fuseResultId, availableFusions, normalizeSpeaker,
} from './pData';
import type { SocialEvent, PMapNode, TarotBlessing } from './pData';
import {
  createBattle, applyPlayerAction, autoBattleAction, simulateAutoBattle, generateChapterNodes,
  enemiesForNode, charBaseStats, livingEnemies, alliesOf,
} from './pEngine';
import type { PAction, PBattleState } from './pEngine';
import {
  loadSave, persistSave, createInitialSave, wipeSave, grantExp, expNeeded, socialPointsNeeded,
} from './pSave';
import type { PSave } from './pSave';
import { PAudio } from './pAudio';
import { PBattleView } from './PBattleView';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';
import { assetUrl } from '../game/config';

type Screen = 'hub' | 'map' | 'social' | 'velvet' | 'party' | 'gallery';

const DAY_CLEAR_PERSONA: Record<number, string> = { 1: 'p_priestess', 2: 'p_strength', 3: 'p_death', 4: 'p_sun' };
const SOCIAL_IDS = ['frieren', 'roxy', 'megumin', 'will', 'maple', 'fern', 'elfaria'];

interface StoryModalState {
  title: string;
  lines: { speaker: string; text: string }[];
  onDone?: () => void;
}

interface SocialModalState {
  charId: string;
  isGeneric: boolean;
  event: SocialEvent;
  chosenIdx: number | null;
  gainedPoints: number;
  oldLevel: number;
  newLevel: number;
}

const AFF_TEXT: Record<string, string> = {
  weak: '弱点', resist: '耐性', null: '无效', drain: '吸收', repel: '反射',
};

function affLabel(map: Record<string, string | undefined>): React.ReactNode {
  const entries = Object.entries(map).filter(([, v]) => !!v);
  if (entries.length === 0) return <span className="p-aff-pill">全属性普通</span>;
  return (
    <>
      {entries.map(([k, v]) => {
        const meta = ELEM_MAP[k as keyof typeof ELEM_MAP];
        const color = v === 'weak' ? '#f87171' : v === 'drain' ? '#4ade80' : v === 'repel' ? '#fb923c' : '#93c5fd';
        return (
          <span key={k} className="p-aff-pill" style={{ color, borderColor: color }}>
            {meta?.icon} {meta?.name}·{AFF_TEXT[v || ''] || v}
          </span>
        );
      })}
    </>
  );
}

export const PersonaGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<PSave>(() => loadSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<Screen>('hub');
  const screenRef = useRef<Screen>('hub');
  screenRef.current = screen;

  const audioRef = useRef<PAudio | null>(null);
  if (!audioRef.current) audioRef.current = new PAudio();
  const audio = audioRef.current;
  const [muted, setMuted] = useState(false);

  const [freeUnlock, setFreeUnlock] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [galleryTab, setGalleryTab] = useState<'persona' | 'enemy' | 'blessing'>('persona');
  const [velvetTab, setVelvetTab] = useState<'fuse' | 'loadout' | 'quests'>('fuse');

  const [fuseA, setFuseA] = useState<string>('p_fool');
  const [fuseB, setFuseB] = useState<string>('p_magician');
  const [inheritSel, setInheritSel] = useState<string[]>([]);
  const [fuseSuccess, setFuseSuccess] = useState<string | null>(null);

  const [storyModal, setStoryModal] = useState<StoryModalState | null>(null);
  const storyModalRef = useRef<StoryModalState | null>(null);
  storyModalRef.current = storyModal;
  const [socialModal, setSocialModal] = useState<SocialModalState | null>(null);
  const [shrineChoices, setShrineChoices] = useState<string[] | null>(null);
  const [activeShrineNodeId, setActiveShrineNodeId] = useState<string | null>(null);
  const [restOpen, setRestOpen] = useState(false);
  const [activeRestNodeId, setActiveRestNodeId] = useState<string | null>(null);
  const [lootModal, setLootModal] = useState<{ title: string; lines: string[] } | null>(null);

  const [mapUseItem, setMapUseItem] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [battle, setBattle] = useState<PBattleState | null>(null);
  const battleRef = useRef<PBattleState | null>(null);
  const [battleId, setBattleId] = useState(1);
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const activeNodeRef = useRef<string | null>(null);
  activeNodeRef.current = activeNodeId;
  const preBattleSnapRef = useRef<{ vitals: Record<string, { hp: number; mp: number }> } | null>(null);
  const lastBattleCfgRef = useRef<{ chapterDay: number; nodeType: string; seed: number; enemyIds: string[]; elite: boolean } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  };

  const updateSave = (mut: (s: PSave) => void): PSave => {
    const draft: PSave = JSON.parse(JSON.stringify(saveRef.current));
    mut(draft);
    saveRef.current = draft;
    persistSave(draft);
    setSave(draft);
    return draft;
  };

  const closeStory = (runDone: boolean) => {
    const cur = storyModalRef.current;
    storyModalRef.current = null;
    setStoryModal(null);
    if (cur && cur.onDone && runDone) cur.onDone();
  };

  const startNewRunNow = (day: number) => {
    const seed = ((Date.now() % 900000) ^ (day * 131 + Math.floor(Math.random() * 999))) >>> 0;
    const nodes = generateChapterNodes(day, seed);
    updateSave((s) => {
      const partyHp: Record<string, { hp: number; mp: number }> = {};
      for (const cid of ['elaina', ...s.team]) {
        const st = charBaseStats(cid, s.partyLevel, s, []);
        partyHp[cid] = { hp: st.maxHp, mp: st.maxMp };
      }
      s.currentRun = { day, seed, nodes, currentNodeId: null, visitedNodeIds: [], blessings: [], partyHp, battlesInRun: 0 };
    });
    setScreen('map');
  };

  const openChapterWithIntro = (day: number) => {
    const ch = P_CHAPTERS.find((c) => c.day === day) || P_CHAPTERS[0];
    audio.velvet();
    setStoryModal({
      title: `${ch.district} · ${ch.title}（序幕）`,
      lines: ch.intro.map((l) => ({ speaker: normalizeSpeaker(l.speaker), text: l.text })),
      onDone: () => startNewRunNow(day),
    });
  };

  const continueCurrentRun = () => {
    if (!saveRef.current.currentRun) return;
    setScreen('map');
  };

  const markNodeClearedAndAdvance = (s: PSave, nodeId: string) => {
    const run = s.currentRun;
    if (!run) return;
    const n = run.nodes.find((x) => x.id === nodeId);
    if (n) {
      n.cleared = true;
      run.currentNodeId = n.id;
      if (!run.visitedNodeIds.includes(n.id)) run.visitedNodeIds.push(n.id);
    }
  };

  const applyVitalsHealToRun = (s: PSave, hpRatio: number, mpRatio: number, flatExp = 0) => {
    const run = s.currentRun;
    if (!run) return;
    if (flatExp > 0) grantExp(s, flatExp);
    for (const cid of ['elaina', ...s.team]) {
      const st = charBaseStats(cid, s.partyLevel, s, run.blessings);
      const prev = run.partyHp[cid] || { hp: st.maxHp, mp: st.maxMp };
      const hp = prev.hp <= 0 ? Math.round(st.maxHp * 0.35) : Math.min(st.maxHp, prev.hp + Math.round(st.maxHp * hpRatio));
      const mp = Math.min(st.maxMp, prev.mp + Math.round(st.maxMp * mpRatio));
      run.partyHp[cid] = { hp, mp };
    }
  };

  const launchBattleForNode = (node: PMapNode, customVitals?: Record<string, { hp: number; mp: number }>) => {
    const s = saveRef.current;
    const run = s.currentRun;
    if (!run) return;
    preBattleSnapRef.current = { vitals: JSON.parse(JSON.stringify(run.partyHp || {})) };
    const { enemyIds, elite } = enemiesForNode(node);
    const seed = (run.seed + run.battlesInRun * 131 + node.col * 37 + node.row * 17) >>> 0;
    const cfg = { chapterDay: run.day, nodeType: node.type, seed, enemyIds, elite };
    lastBattleCfgRef.current = cfg;
    const b = createBattle({
      ...cfg,
      save: s,
      partyVitals: customVitals || run.partyHp,
      blessings: run.blessings,
    });
    activeNodeRef.current = node.id;
    setActiveNodeId(node.id);
    battleRef.current = b;
    setBattle({ ...b });
    setBattleId((id) => id + 1);
    audio.unlock();
  };

  const handleEnterNode = (nodeId: string): string => {
    const s = saveRef.current;
    const run = s.currentRun;
    if (!run) return 'no-run';
    const node = run.nodes.find((n) => n.id === nodeId);
    if (!node) return 'bad-node';
    const curNode = run.nodes.find((n) => n.id === run.currentNodeId) || null;
    const available = !node.cleared && (curNode ? curNode.nextIds.includes(node.id) : node.col === 0);
    if (!available) { showToast('该节点当前不可达：请沿着发光连线的相邻列节点前进'); return 'locked'; }

    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      launchBattleForNode(node);
      return 'battle';
    }
    if (node.type === 'treasure') {
      const gold = 75 + Math.floor(Math.random() * 46);
      const pool = ['it_potion', 'it_potion', 'it_sp_gel', 'it_patra', 'it_hi_potion'];
      const drops = [pool[Math.floor(Math.random() * pool.length)], pool[Math.floor(Math.random() * pool.length)]];
      updateSave((st) => {
        st.gold += gold;
        for (const d of drops) st.items[d] = (st.items[d] || 0) + 1;
        markNodeClearedAndAdvance(st, node.id);
      });
      audio.velvet();
      const names = drops.map((id) => P_ITEMS.find((i) => i.id === id)?.name || id).join('、');
      setLootModal({ title: '星辉宝箱开启！', lines: [`你撬开布满青蓝色咒文的宝箱——里面掉落了金光与魔导药剂！`, `获得金币 ${gold} G、道具：${names}`] });
      return 'treasure';
    }
    if (node.type === 'shrine') {
      const pool = BLESSINGS.filter((b) => !run.blessings.includes(b.id));
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3).map((b) => b.id);
      while (shuffled.length < 3) {
        const extra = BLESSINGS[Math.floor(Math.random() * BLESSINGS.length)].id;
        if (!shuffled.includes(extra)) shuffled.push(extra);
      }
      setActiveShrineNodeId(node.id);
      setShrineChoices(shuffled);
      audio.card();
      return 'shrine';
    }
    if (node.type === 'rest') {
      setActiveRestNodeId(node.id);
      setRestOpen(true);
      return 'rest';
    }
    return 'unknown';
  };

  const pickBlessing = (id: string) => {
    if (!activeShrineNodeId) return;
    updateSave((s) => {
      if (s.currentRun && !s.currentRun.blessings.includes(id)) s.currentRun.blessings.push(id);
      markNodeClearedAndAdvance(s, activeShrineNodeId);
    });
    setShrineChoices(null);
    setActiveShrineNodeId(null);
    audio.velvet();
    showToast('塔罗祝福已纳入本局牌组，后续战斗全程生效！');
  };

  const chooseRest = (choice: 'campfire' | 'meditate') => {
    if (!activeRestNodeId) return;
    updateSave((s) => {
      if (choice === 'campfire') applyVitalsHealToRun(s, 0.65, 0.6, 0);
      else applyVitalsHealToRun(s, 0.25, 0.25, 95);
      markNodeClearedAndAdvance(s, activeRestNodeId);
    });
    setRestOpen(false);
    setActiveRestNodeId(null);
    audio.heal();
    showToast(choice === 'campfire' ? '篝火晚餐温暖了胃与心：全队回复大量 HP/MP！' : '塔罗冥想完成：队伍经验 +95，小幅回复！');
  };

  const onBattleAction = (a: PAction): { ok: boolean; reason?: string } => {
    const b = battleRef.current;
    if (!b) return { ok: false, reason: '无战斗' };
    const r = applyPlayerAction(b, a);
    if (r.ok) audio.unlock();
    setBattle({ ...b });
    return r;
  };

  const onAutoStep = (): { ok: boolean; reason?: string } => {
    const b = battleRef.current;
    if (!b) return { ok: false };
    const act = autoBattleAction(b);
    if (!act) return { ok: false, reason: '没有可执行动作' };
    return onBattleAction(act);
  };

  const previewLevelUps = (expAfter: number, lvStart: number): number => {
    let lv = lvStart;
    let e = expAfter;
    let ups = 0;
    while (e >= expNeeded(lv) && ups < 30) { e -= expNeeded(lv); lv++; ups++; }
    return ups;
  };

  const handleVictoryContinue = () => {
    const b = battleRef.current;
    if (!b || b.phase !== 'victory') return;
    const nodeId = activeNodeRef.current;
    const snapRunDay = b.chapterDay;
    const isBossNode = b.nodeType === 'boss';

    const newSave = updateSave((s) => {
      for (const it of P_ITEMS) {
        s.items[it.id] = Math.max(0, b.itemBag[it.id] ?? s.items[it.id] ?? 0);
      }
      s.gold += b.goldReward;
      grantExp(s, b.expReward);
      s.stats.battlesWon += 1;
      s.stats.allOuts += b.statsDelta.allOuts;
      s.stats.oneMores += b.statsDelta.oneMores;
      s.stats.weaknessesHit += b.statsDelta.weaknessesHit;

      if (s.currentRun && nodeId) {
        const vitals: Record<string, { hp: number; mp: number }> = {};
        for (const u of alliesOf(b)) {
          vitals[u.charId || ''] = { hp: u.alive ? Math.max(1, u.hp) : Math.round(u.maxHp * 0.25), mp: u.mp };
        }
        s.currentRun.partyHp = vitals;
        s.currentRun.battlesInRun += 1;
        markNodeClearedAndAdvance(s, nodeId);
      }
    });

    battleRef.current = null;
    setBattle(null);
    activeNodeRef.current = null;
    setActiveNodeId(null);

    if (isBossNode) {
      const day = snapRunDay;
      const ch = P_CHAPTERS.find((c) => c.day === day) || P_CHAPTERS[0];
      const bonusPid = DAY_CLEAR_PERSONA[day];
      let bonusName = '';
      updateSave((s) => {
        if (!s.completedDays.includes(day)) s.completedDays.push(day);
        s.gold += 180;
        if (bonusPid && PERSONA_MAP[bonusPid] && !s.unlockedPersonas.includes(bonusPid)) {
          s.unlockedPersonas.push(bonusPid);
          if (s.foolLoadout.length < 4 && !s.foolLoadout.includes(bonusPid)) s.foolLoadout.push(bonusPid);
          bonusName = ` Bonus：天鹅绒房间已将新面具【${PERSONA_MAP[bonusPid].name}】登记入你的全书！`;
        }
        s.currentRun = null;
      });
      audio.victory();
      const lines = ch.outro.map((l) => ({ speaker: normalizeSpeaker(l.speaker), text: l.text + (l === ch.outro[ch.outro.length - 1] ? bonusName : '') }));
      setScreen('hub');
      setStoryModal({ title: `${ch.title} · 塔区通关终章`, lines });
    } else {
      audio.victory();
      showToast('战斗胜利！已返回塔区路线图（可用药整备或继续前进）');
      void newSave;
    }
  };

  const handleDefeatRetry = () => {
    const cfg = lastBattleCfgRef.current;
    if (!cfg) return;
    const vitals = preBattleSnapRef.current?.vitals || {};
    updateSave((s) => {
      s.items.it_potion = (s.items.it_potion || 0) + 2;
    });
    const b = createBattle({
      ...cfg,
      seed: (cfg.seed + 7) >>> 0,
      save: saveRef.current,
      partyVitals: vitals,
      blessings: saveRef.current.currentRun?.blessings || [],
    });
    battleRef.current = b;
    setBattle({ ...b });
    setBattleId((id) => id + 1);
    showToast('已回档至本节点战前状态（赠送 2 瓶伤药）。注意分析弱点与反射/吸收！');
  };

  const handleDefeatExit = () => {
    battleRef.current = null;
    setBattle(null);
    activeNodeRef.current = null;
    setActiveNodeId(null);
    updateSave((s) => { s.currentRun = null; });
    setScreen('hub');
    showToast('伊蕾娜带大家回到了白天的宿舍。小队已恢复满状态（保留等级与金币），重整旗鼓再来吧！');
  };

  const handleEscapeBattle = () => {
    battleRef.current = null;
    setBattle(null);
    activeNodeRef.current = null;
    setActiveNodeId(null);
    showToast('已安全撤回塔区路线图：未消耗道具，保留战前生命魔力。');
  };

  // 键盘：Esc 关闭最上层弹窗；阻止 Space 串到背后 Phaser
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          e.stopPropagation();
        }
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (guideOpen) { setGuideOpen(false); return; }
        if (storyModal) { closeStory(true); return; }
        if (socialModal) { setSocialModal(null); return; }
        if (shrineChoices) { setShrineChoices(null); setActiveShrineNodeId(null); return; }
        if (restOpen) { setRestOpen(false); setActiveRestNodeId(null); return; }
        if (lootModal) { setLootModal(null); return; }
        if (battleRef.current) { showToast('战斗中如需离开请点右上角「撤退」'); return; }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideOpen, storyModal, socialModal, shrineChoices, restOpen, lootModal, onClose]);

  useEffect(() => {
    return () => {
      audio.dispose();
      audioRef.current = null;
    };
  }, [audio]);

  // 社群交互
  const openSocialCard = (charId: string) => {
    const spec = SOCIALS.find((s) => s.charId === charId);
    if (!spec) return;
    const st = saveRef.current.social[charId] || { level: 1, points: 0, doneStories: 0 };
    const isGeneric = st.doneStories >= spec.stories.length;
    const ev = isGeneric ? spec.genericEvent : spec.stories[st.doneStories];
    setSocialModal({ charId, isGeneric, event: ev, chosenIdx: null, gainedPoints: 0, oldLevel: st.level, newLevel: st.level });
    audio.card();
  };

  const chooseSocialOption = (idx: number) => {
    if (!socialModal || socialModal.chosenIdx !== null) return;
    const spec = SOCIALS.find((s) => s.charId === socialModal.charId)!;
    const opt = socialModal.event.options[idx];
    const pts = socialModal.isGeneric ? Math.max(1, Math.floor(opt.points / 2)) : opt.points;
    let newLv = socialModal.oldLevel;
    updateSave((s) => {
      const st = s.social[socialModal.charId] || { level: 1, points: 0, doneStories: 0 };
      st.points += pts;
      while (st.points >= socialPointsNeeded(st.level) && st.level < 10) {
        st.points -= socialPointsNeeded(st.level);
        st.level += 1;
      }
      if (!socialModal.isGeneric) st.doneStories = Math.min(spec.stories.length, st.doneStories + 1);
      s.social[socialModal.charId] = st;
      s.totalSocialTalks += 1;
      newLv = st.level;
    });
    if (newLv > socialModal.oldLevel) audio.levelUp();
    else audio.heal();
    setSocialModal({ ...socialModal, chosenIdx: idx, gainedPoints: pts, newLevel: newLv });
  };

  // 天鹅绒合成
  const setFusePair = (a: string, b: string) => {
    setFuseA(a);
    setFuseB(b);
    setInheritSel([]);
    setFuseSuccess(null);
  };

  const resId = fuseA && fuseB && fuseA !== fuseB ? fuseResultId(fuseA, fuseB) : '';
  const resPersona = resId ? PERSONA_MAP[resId] : undefined;
  const fuseCandidates: string[] = useMemo(() => {
    if (!resPersona || !PERSONA_MAP[fuseA] || !PERSONA_MAP[fuseB]) return [];
    const u = [...PERSONA_MAP[fuseA].skills, ...PERSONA_MAP[fuseB].skills];
    return Array.from(new Set(u)).filter((s) => PSKILLS[s] && !resPersona.skills.includes(s));
  }, [fuseA, fuseB, resPersona]);
  const maxExtraSkills = resPersona ? Math.max(0, 8 - resPersona.skills.length) : 0;
  const fuseCost = resPersona ? (save.unlockedPersonas.includes(resPersona.id) ? 60 : 30) : 0;

  const confirmFusion = () => {
    if (!resPersona) return;
    if (saveRef.current.gold < fuseCost) { showToast('金币不足，去爬塔或完成委托赚取金币吧！'); return; }
    const inherited = inheritSel.filter((s) => fuseCandidates.includes(s)).slice(0, maxExtraSkills);
    updateSave((s) => {
      s.gold -= fuseCost;
      s.stats.fusions += 1;
      if (!s.unlockedPersonas.includes(resPersona.id)) {
        s.unlockedPersonas.push(resPersona.id);
        if (s.foolLoadout.length < 4 && !s.foolLoadout.includes(resPersona.id)) s.foolLoadout.push(resPersona.id);
      }
      s.personaExtraSkills[resPersona.id] = inherited;
    });
    audio.velvet();
    setFuseSuccess(`合成成功！【${resPersona.name}】已登记入全书${inherited.length > 0 ? `，并继承技能：${inherited.map((s) => PSKILLS[s].name).join('、')}` : ''}！`);
  };

  // 小队整备与商店
  const toggleTeamMember = (cid: string) => {
    const cur = saveRef.current.team;
    if (cur.includes(cid)) {
      if (cur.length <= 1) { showToast('至少要保留 1 名队友随行'); return; }
      updateSave((s) => { s.team = s.team.filter((x) => x !== cid); });
    } else {
      if (cur.length >= 3) { showToast('小队已满（伊蕾娜 + 3 名队友）。请先点击取消一名已选队友。'); return; }
      updateSave((s) => { if (!s.team.includes(cid)) s.team.push(cid); });
    }
    audio.click();
  };

  const buyItem = (itemId: string) => {
    const it = P_ITEMS.find((i) => i.id === itemId);
    if (!it || saveRef.current.gold < it.price) { showToast('金币不足'); return; }
    updateSave((s) => {
      s.gold -= it.price;
      s.items[itemId] = (s.items[itemId] || 0) + 1;
    });
    audio.click();
  };

  const useMapItemOn = (charId: string) => {
    const itemId = mapUseItem;
    if (!itemId) return;
    const it = P_ITEMS.find((i) => i.id === itemId)!;
    const run = saveRef.current.currentRun;
    if (!run || (saveRef.current.items[itemId] || 0) <= 0) return;
    const st = charBaseStats(charId, saveRef.current.partyLevel, saveRef.current, run.blessings);
    const cur = run.partyHp[charId] || { hp: st.maxHp, mp: st.maxMp };
    if (it.effect === 'revive' && cur.hp > 0) { showToast('该队友状态正常，无需复活'); return; }
    if (it.effect !== 'revive' && cur.hp <= 0) { showToast('该队友已失去意识，请使用回魂苏生石'); return; }
    updateSave((s) => {
      s.items[itemId] = Math.max(0, (s.items[itemId] || 0) - 1);
      const r = s.currentRun!;
      const prev = r.partyHp[charId] || { hp: st.maxHp, mp: st.maxMp };
      if (it.effect === 'heal') r.partyHp[charId] = { ...prev, hp: Math.min(st.maxHp, prev.hp + it.power) };
      else if (it.effect === 'mp') r.partyHp[charId] = { ...prev, mp: Math.min(st.maxMp, prev.mp + it.power) };
      else if (it.effect === 'revive') r.partyHp[charId] = { ...prev, hp: Math.round(st.maxHp * 0.6) };
      else if (it.effect === 'cure') r.partyHp[charId] = { ...prev, hp: Math.min(st.maxHp, prev.hp + it.power) };
    });
    setMapUseItem(null);
    audio.heal();
  };

  // 领取委托
  const claimQuest = (qid: string) => {
    const q = VELVET_QUESTS.find((x) => x.id === qid);
    if (!q || saveRef.current.questsClaimed.includes(qid)) return;
    const lvMap: Record<string, number> = {};
    for (const [k, v] of Object.entries(saveRef.current.social)) lvMap[k] = v.level;
    const ok = q.check({ stats: saveRef.current.stats, ownedPersonas: saveRef.current.unlockedPersonas, unlockedPersonas: saveRef.current.unlockedPersonas, socialLevels: lvMap });
    if (!ok) { showToast('委托条件尚未达成，继续加油！'); return; }
    updateSave((s) => {
      s.questsClaimed.push(qid);
      s.gold += q.rewardGold;
      for (const it of q.rewardItems) s.items[it.id] = (s.items[it.id] || 0) + it.qty;
      if (q.rewardPersona && !s.unlockedPersonas.includes(q.rewardPersona)) {
        s.unlockedPersonas.push(q.rewardPersona);
        if (s.foolLoadout.length < 4 && !s.foolLoadout.includes(q.rewardPersona)) s.foolLoadout.push(q.rewardPersona);
      }
    });
    audio.levelUp();
    showToast(`已领取「${q.title}」奖励！`);
  };

  // Debug API
  const debugRef = useRef<Record<string, unknown>>({});
  debugRef.current = {
    getState: () => JSON.parse(JSON.stringify({
      screen: screenRef.current,
      save: saveRef.current,
      battle: battleRef.current,
      battleId,
      activeNodeId: activeNodeRef.current,
      storyOpen: !!storyModal,
      socialModalOpen: !!socialModal,
      shrineOpen: !!shrineChoices,
      restOpen,
    })),
    openScreen: (s: Screen) => setScreen(s),
    startChapter: (d: number) => startNewRunNow(d),
    playChapterIntro: (d: number) => openChapterWithIntro(d),
    enterNode: (id: string) => handleEnterNode(id),
    startTestBattle: (enemyIds: string[]) => {
      const b = createBattle({ chapterDay: 2, nodeType: 'battle', seed: 4242, enemyIds, save: saveRef.current });
      activeNodeRef.current = null;
      setActiveNodeId(null);
      battleRef.current = b;
      setBattle({ ...b });
      setBattleId((id) => id + 1);
      return b.units.map((u) => u.uid);
    },
    primeNodeForTest: (nodeId: string) => {
      updateSave((st) => {
        const r = st.currentRun;
        if (!r) return;
        const target = r.nodes.find((n) => n.id === nodeId);
        if (!target) return;
        for (const n of r.nodes) {
          if (n.col < target.col && n.nextIds.includes(target.id)) {
            n.cleared = true;
            if (!r.visitedNodeIds.includes(n.id)) r.visitedNodeIds.push(n.id);
            r.currentNodeId = n.id;
            break;
          }
        }
      });
      return true;
    },
    knockAllFoes: () => {
      const b = battleRef.current;
      if (!b) return false;
      for (const f of livingEnemies(b)) f.down = true;
      setBattle({ ...b });
      return true;
    },
    closeOverlays: () => {
      setGuideOpen(false); setStoryModal(null); setSocialModal(null);
      setShrineChoices(null); setRestOpen(false); setLootModal(null);
    },
    battleAction: (a: PAction) => onBattleAction(a),
    autoBattle: (maxSteps = 260) => {
      const b = battleRef.current;
      if (!b) return { phase: 'none' };
      simulateAutoBattle(b, maxSteps);
      setBattle({ ...b });
      return { phase: b.phase, turn: b.turn };
    },
    giveGold: (n: number) => { updateSave((s) => { s.gold += n; }); },
    resetSave: () => { const s = wipeSave(); saveRef.current = s; setSave(s); setScreen('hub'); },
    closePersona: () => onClose(),
  };
  useEffect(() => {
    (window as unknown as { __personaDebug?: unknown }).__personaDebug = {
      getState: () => (debugRef.current.getState as () => unknown)(),
      openScreen: (s: Screen) => (debugRef.current.openScreen as (x: Screen) => void)(s),
      startChapter: (d: number) => (debugRef.current.startChapter as (x: number) => void)(d),
      playChapterIntro: (d: number) => (debugRef.current.playChapterIntro as (x: number) => void)(d),
      enterNode: (id: string) => (debugRef.current.enterNode as (x: string) => string)(id),
      startTestBattle: (ids: string[]) => (debugRef.current.startTestBattle as (x: string[]) => number[])(ids),
      knockAllFoes: () => (debugRef.current.knockAllFoes as () => boolean)(),
      primeNodeForTest: (id: string) => (debugRef.current.primeNodeForTest as (x: string) => boolean)(id),
      closeOverlays: () => (debugRef.current.closeOverlays as () => void)(),
      battleAction: (a: PAction) => (debugRef.current.battleAction as (x: PAction) => unknown)(a),
      autoBattle: (m?: number) => (debugRef.current.autoBattle as (x?: number) => unknown)(m),
      giveGold: (n: number) => (debugRef.current.giveGold as (x: number) => void)(n),
      resetSave: () => (debugRef.current.resetSave as () => void)(),
      closePersona: () => (debugRef.current.closePersona as () => void)(),
    };
    return () => { delete (window as unknown as { __personaDebug?: unknown }).__personaDebug; };
  }, []);

  const run = save.currentRun;
  const chapter = run ? (P_CHAPTERS.find((c) => c.day === run.day) || P_CHAPTERS[0]) : P_CHAPTERS[0];
  const curNode = run ? run.nodes.find((n) => n.id === run.currentNodeId) || null : null;

  const victoryLevelUps = battle && battle.phase === 'victory' ? previewLevelUps(save.exp + battle.expReward, save.partyLevel) : 0;

  const navCards = [
    { key: 'social', title: '白昼社群日常', sub: 'SOCIAL LINK · 大阿尔卡纳羁绊', desc: '午夜爬塔，白昼交心。与芙莉莲、洛琪希、惠惠、威尔、梅普露、菲伦、爱尔法莉亚缔结塔罗社群，阅读专属羁绊小剧场；羁绊达到 Lv3 即可在战斗中觉醒【舍命挡刀/群体护佑】，每级还为全队提供被动加成！', bg: 'art/p_darkhour.jpg', icon: <Users size={18} />, testid: 'nav-social' },
    { key: 'velvet', title: '天鹅绒房间', sub: 'VELVET ROOM · 面具合成与继承', desc: '「欢迎来到两者之间，天鹅绒房间。」长鼻导师伊格尔与蓝衣助手伊丽莎白在此等候。合成 12 大阿尔卡纳人格面具、自由挑选继承技能（8 技能槽）、配置伊蕾娜的 4 面具出战组，完成伊丽莎白的稀有委托直接领取高阶面具！', bg: 'art/p_velvet.jpg', icon: <Sparkles size={18} />, testid: 'nav-velvet' },
    { key: 'party', title: '小队整备与商店', sub: 'PARTY & SHOP · 编成与补给', desc: '从 7 位伙伴中挑选 3 位与伊蕾娜组成 4 人探索小队，查看角色固有技能、神通法与被动；用金币购买伤药、SP 魔香膏、回魂石与战术烟熏雾。', bg: 'art/p_key.jpg', icon: <Shield size={18} />, testid: 'nav-party' },
    { key: 'gallery', title: '面具与魔物图鉴', sub: 'COMPENDIUM · 收藏与弱点档案', desc: '欣赏 12 张专属人格面具立绘、4 位定制 Boss 魔影、12 张塔罗祝福牌，回顾它们的属性、抗性与合成关系。', bg: 'art/persona_world.jpg', icon: <BookOpen size={18} />, testid: 'nav-gallery' },
  ];

  return createPortal(
    <div className="p-root" data-testid="persona-root" data-screen={screen}>
      <div className="p-topbar">
        <div className="p-brand">
          <div className="p-brand-moon" />
          <div>
            <div className="p-brand-title" onClick={() => { if (!battle) setScreen('hub'); }} style={{ cursor: 'pointer' }} data-testid="p-home-title">影时回廊 · 人格面具与塔罗牌</div>
            <div className="p-brand-sub">DARK HOUR × PERSONA × TAROT · 伊蕾娜 & 芙莉莲</div>
          </div>
        </div>
        <div className="p-top-stats">
          <span className="p-chip" data-testid="p-level-chip">Lv.{save.partyLevel}</span>
          <span className="p-chip gold" data-testid="p-gold-display"><Coins size={12} /> {save.gold} G</span>
          <span className="p-chip p-hide-sm"><Layers size={12} /> 面具 {save.unlockedPersonas.length}/12</span>
          <button className="p-icon-btn" onClick={() => setGuideOpen(true)} title="玩法与机制指南" data-testid="p-help-btn"><HelpCircle size={16} /></button>
          <button className="p-icon-btn" onClick={() => { const m = !muted; setMuted(m); audio.muted = m; }} title="音效开关" data-testid="p-mute-btn">
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button className="p-btn sm red" onClick={onClose} data-testid="persona-close-btn"><X size={14} /> 返回书库</button>
        </div>
      </div>

      {/* 主大厅 */}
      {screen === 'hub' && (
        <div className="p-body" data-testid="p-hub-screen">
          <div className="p-hero">
            <div className="p-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/p_key.jpg')})` }} />
            <div className="p-hero-shade" />
            <div className="p-hero-content">
              <div className="p-eyebrow"><Moon size={14} /> THE DARK HOUR · 影之时间 00:00–01:00</div>
              <h1 className="p-hero-title">影时回廊<br />人格面具与塔罗牌</h1>
              <p className="p-hero-desc">
                午夜第十三声钟响后，城市被青蓝色凝固，人们化作林立的棺椁——唯有被称为「影之时间」的额外一小时里，魔女们仍能行走。
                伊蕾娜觉醒「Wild Card」愚者之力，与芙莉莲、菲伦、洛琪希等伙伴缔结大阿尔卡纳羁绊，攀登四重星时塔。
                打中<strong>弱点</strong>触发 <strong>Down 与 1 More</strong>，全员倒地发动<strong>「不回头看爆炸」总攻击</strong>！
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {save.currentRun ? (
                  <button className="p-btn primary" onClick={continueCurrentRun} data-testid="hub-continue-run">
                    继续第 {save.currentRun.day} 塔区爬塔 <ChevronRight size={15} />
                  </button>
                ) : (
                  <button className="p-btn primary" onClick={() => openChapterWithIntro(save.completedDays.includes(1) ? (save.completedDays.includes(2) ? (save.completedDays.includes(3) ? 4 : 3) : 2) : 1)} data-testid="hub-start-adventure">
                    踏入影之时间 <ChevronRight size={15} />
                  </button>
                )}
                <button className="p-btn ghost" onClick={() => setGuideOpen(true)}>核心机制速览</button>
              </div>
            </div>
          </div>

          <div className="p-section-head">
            <h2 className="p-h2"><small>TARTARUS TOWERS</small>星时塔四重塔区 · 爬塔挑战</h2>
            <button className="p-btn sm ghost" onClick={() => { setFreeUnlock((v) => !v); showToast(!freeUnlock ? '自由模式已开启：可任选任意塔区直接挑战（推荐先通关前序塔区体验剧情成长）' : '已恢复顺序解锁'); }} data-testid="unlock-all-chapters-btn">
              {freeUnlock ? '关闭自由选塔' : '自由模式：任选塔区'}
            </button>
          </div>
          <div className="p-chapters-grid" style={{ marginBottom: 20 }}>
            {P_CHAPTERS.map((ch) => {
              const unlocked = ch.day === 1 || save.completedDays.includes(ch.day - 1) || freeUnlock;
              const cleared = save.completedDays.includes(ch.day);
              const resumable = save.currentRun?.day === ch.day;
              return (
                <div key={ch.day} className="p-chapter-card" data-testid={`chapter-card-${ch.day}`} style={!unlocked ? { opacity: 0.55 } : undefined}>
                  <div className="p-chapter-thumb" style={{ backgroundImage: `url(${assetUrl(ch.art)})` }}>
                    <div className="p-chapter-thumb-shade" />
                    <span className="p-chapter-day">{ch.district}{cleared ? ' · 已通关 ✓' : resumable ? ' · 进行中' : ''}</span>
                  </div>
                  <div className="p-chapter-body">
                    <h4>{ch.title}</h4>
                    <p>{ch.subtitle}</p>
                    <p style={{ color: '#fca5a5' }}>塔主：{PENEMIES[ch.bossId].name.split(' · ')[1] || PENEMIES[ch.bossId].name}</p>
                    {resumable && run ? (
                      <button className="p-btn primary sm" onClick={continueCurrentRun} data-testid={`chapter-continue-${ch.day}`}>继续当前路线图</button>
                    ) : (
                      <button className="p-btn sm" disabled={!unlocked} onClick={() => openChapterWithIntro(ch.day)} data-testid={`chapter-start-${ch.day}`}>
                        {unlocked ? (cleared ? '再次挑战' : '进入星时塔') : '需先通关上一塔区'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-hub-grid">
            {navCards.map((c) => (
              <div key={c.key} className="p-hub-card" data-testid={c.testid} onClick={() => { setScreen(c.key as Screen); audio.click(); }}>
                <div className="p-hub-card-bg" style={{ backgroundImage: `url(${assetUrl(c.bg)})` }} />
                <div>
                  <span className="p-eyebrow">{c.icon} {c.sub}</span>
                  <h3>{c.title}</h3>
                  <p>{c.desc}</p>
                </div>
                <span className="p-chip" style={{ alignSelf: 'flex-start' }}>进入 <ChevronRight size={12} /></span>
              </div>
            ))}
            <div className="p-hub-card" data-testid="nav-quick-tips" onClick={() => setGuideOpen(true)}>
              <div className="p-hub-card-bg" style={{ backgroundImage: `url(${assetUrl('art/p_boss_nyx.jpg')})` }} />
              <div>
                <span className="p-eyebrow"><Sparkles size={18} /> TACTICAL GRIMOIRE</span>
                <h3>战术圣经 · 新手必读</h3>
                <p>
                  已解锁面具 <strong>{save.unlockedPersonas.length}/12</strong> · 累计 1 More <strong>{save.stats.oneMores}</strong> 次 · 总攻击 <strong>{save.stats.allOuts}</strong> 次 · 已通关塔区 <strong>{save.completedDays.length}/4</strong>。
                  点击查看换面具技巧、Boss 蓄力打断与反吸规避指南。
                </p>
              </div>
              <span className="p-chip gold">查看机制说明</span>
            </div>
          </div>
        </div>
      )}

      {/* 爬塔路线图 */}
      {screen === 'map' && run && (
        <div className="p-body" data-testid="p-map-screen">
          <div className="p-section-head">
            <h2 className="p-h2"><small>{chapter.district} · 影之时间 00:00</small>{chapter.title}</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="p-btn sm ghost" onClick={() => setScreen('hub')} data-testid="map-back-hub">回大厅（保留本次进度）</button>
              <button className="p-btn sm red" onClick={() => { updateSave((s) => { s.currentRun = null; }); setScreen('hub'); showToast('已结束本次塔区爬塔：等级与金币保留，塔罗祝福已结算清空，全员回宿舍恢复满状态。'); }} data-testid="map-retreat-btn">回宿舍结束本次爬塔</button>
            </div>
          </div>

          <div className="p-map-layout">
            <div className="p-map-board">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#7dd3fc', marginBottom: 10, flexWrap: 'wrap', gap: 6 }}>
                <span>{curNode ? `当前位置：${curNode.label}` : '位于塔区大门 · 请选择发光的入口节点'}</span>
                <span>发光卡牌 = 可进入下一节点 · 图标含义：⚔战斗 👑精英 💰宝箱 🔮祭坛 🔥休整 👹塔主</span>
              </div>
              <div style={{ position: 'relative' }}>
                <svg className="p-map-svg" viewBox="0 0 600 300" preserveAspectRatio="none">
                  {run.nodes.map((n) => {
                    const x1 = 50 + n.col * 100;
                    const y1 = 50 + n.row * 100;
                    return n.nextIds.map((nid) => {
                      const m = run.nodes.find((x) => x.id === nid);
                      if (!m) return null;
                      const x2 = 50 + m.col * 100;
                      const y2 = 50 + m.row * 100;
                      const activeEdge = curNode ? curNode.id === n.id && curNode.nextIds.includes(nid) : false;
                      const visitedEdge = run.visitedNodeIds.includes(n.id) && run.visitedNodeIds.includes(nid);
                      return (
                        <line
                          key={`${n.id}-${nid}`}
                          x1={x1} y1={y1} x2={x2} y2={y2}
                          stroke={activeEdge ? '#38bdf8' : visitedEdge ? '#5eead4' : 'rgba(125, 211, 252, 0.42)'}
                          strokeWidth={activeEdge ? 4 : visitedEdge ? 3.2 : 2.4}
                          strokeDasharray={visitedEdge ? undefined : '6 4'}
                        />
                      );
                    });
                  })}
                </svg>
                <div className="p-map-grid" style={{ position: 'relative', zIndex: 2 }}>
                  {run.nodes.map((n) => {
                    const available = !n.cleared && (curNode ? curNode.nextIds.includes(n.id) : n.col === 0);
                    const icon = n.type === 'battle' ? '⚔' : n.type === 'elite' ? '👑' : n.type === 'treasure' ? '💰' : n.type === 'shrine' ? '🔮' : n.type === 'rest' ? '🔥' : '👹';
                    return (
                      <button
                        key={n.id}
                        className={`p-node-btn ${n.cleared ? 'cleared' : available ? 'available' : 'locked'} t-${n.type}`}
                        style={{ gridColumn: n.col + 1, gridRow: n.row + 1 }}
                        disabled={!available}
                        onClick={() => handleEnterNode(n.id)}
                        data-testid={`pmap-node-${n.id}`}
                        data-node-type={n.type}
                        title={`${n.label}（第 ${n.col + 1} 层）`}
                      >
                        <span className="n-icon">{n.cleared ? '✓' : icon}</span>
                        <span className="n-label">{n.label.replace('塔主 · ', '')}</span>
                        <span className="n-tag">{n.cleared ? '已完成' : available ? '可进入' : '未解锁'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-side-panel">
              <div>
                <h4 style={{ margin: '0 0 8px', fontSize: 14, color: '#7dd3fc' }}>小队状态（跨战斗继承）</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {['elaina', ...save.team].map((cid) => {
                    const c = CHAR_MAP[cid];
                    const st = charBaseStats(cid, save.partyLevel, save, run.blessings);
                    const v = run.partyHp[cid] || { hp: st.maxHp, mp: st.maxMp };
                    const hpNow = Math.min(st.maxHp, v.hp);
                    return (
                      <div key={cid} className="p-ally-mini" data-testid={`map-ally-${cid}`}>
                        <img className="p-avatar" src={speakerImg(c.speaker)} alt={c.name} style={{ width: 32, height: 32 }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 800 }}>
                            <span>{c.name}</span><span style={{ color: '#7dd3fc' }}>{hpNow}/{st.maxHp}</span>
                          </div>
                          <div className={`p-bar hp ${hpNow / st.maxHp < 0.3 ? 'low' : ''}`} style={{ marginTop: 3 }}><i style={{ width: `${(hpNow / st.maxHp) * 100}%` }} /></div>
                          <div className="p-bar mp" style={{ marginTop: 2 }}><i style={{ width: `${(v.mp / st.maxMp) * 100}%` }} /></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13, color: '#fde047' }}>整备用药（爬塔途中随时使用）</h4>
                <div className="p-pill-row">
                  {P_ITEMS.filter((i) => i.effect !== 'buffAll').map((it) => (
                    <button key={it.id} className={`p-skill-chip ${mapUseItem === it.id ? 'on' : ''}`} onClick={() => setMapUseItem(mapUseItem === it.id ? null : it.id)} data-testid={`map-item-${it.id}`}>
                      {it.emoji}{it.name} ×{save.items[it.id] || 0}
                    </button>
                  ))}
                </div>
                {mapUseItem && (
                  <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {['elaina', ...save.team].map((cid) => (
                      <button key={cid} className="p-btn sm" onClick={() => useMapItemOn(cid)} data-testid={`map-item-target-${cid}`}>
                        对 {CHAR_MAP[cid].name} 使用
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 style={{ margin: '0 0 6px', fontSize: 13, color: '#5eead4' }}>本局塔罗祝福（{run.blessings.length}）</h4>
                {run.blessings.length === 0 ? <div className="p-muted">前往 🔮 塔罗启示祭坛节点可三选一抽取祝福牌。</div> : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {run.blessings.map((bid) => {
                      const b = BLESSINGS.find((x) => x.id === bid);
                      return b ? <div key={bid} style={{ fontSize: 11.5, color: '#dbeafe' }} title={b.desc}>{b.icon} <strong style={{ color: b.color }}>{b.arcana}</strong>：{b.desc}</div> : null;
                    })}
                  </div>
                )}
              </div>

              <div style={{ background: 'rgba(153, 27, 27, 0.2)', border: '1px solid rgba(248, 113, 113, 0.3)', borderRadius: 8, padding: 10 }}>
                <strong style={{ fontSize: 12, color: '#fca5a5' }}>本章塔主情报 · {PENEMIES[chapter.bossId].name}</strong>
                <p style={{ margin: '5px 0 0', fontSize: 11.5, color: '#fee2e2', lineHeight: 1.65 }}>{PENEMIES[chapter.bossId].specialNote}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 社群日常 */}
      {screen === 'social' && (
        <div className="p-body" data-testid="p-social-screen">
          <div className="p-section-head">
            <h2 className="p-h2"><small>SOCIAL LINK · 白昼的羁绊</small>大阿尔卡纳塔罗社群</h2>
            <button className="p-btn sm ghost" onClick={() => setScreen('hub')} data-testid="social-back-hub">返回大厅</button>
          </div>
          <p className="p-muted" style={{ marginTop: -6, marginBottom: 14 }}>
            影之时间在午夜降临，而白昼属于彼此。每次交流选择最贴近对方心意的回答可获得更多好感音符；每升 1 级提供全队被动加成，达到 <strong style={{ color: '#fde047' }}>Lv3</strong> 觉醒专属羁绊守护（替你挡下致命一击！）。前三段为专属剧情，之后进入自由茶会交流。
          </p>
          <div className="p-social-grid">
            {SOCIALS.map((sp) => {
              const ch = CHAR_MAP[sp.charId];
              const st = save.social[sp.charId] || { level: 1, points: 0, doneStories: 0 };
              const need = socialPointsNeeded(st.level);
              const img = speakerImg(ch.speaker);
              return (
                <div key={sp.charId} className="p-tarot-card" onClick={() => openSocialCard(sp.charId)} data-testid={`social-card-${sp.charId}`} style={{ borderColor: st.level >= 3 ? '#fde047' : 'rgba(253,224,71,0.4)' }}>
                  <div className="p-tarot-head"><span>{sp.roman}</span><span>{sp.arcana}</span></div>
                  <div className="p-tarot-portrait" style={{ background: `radial-gradient(circle, ${sp.color}33 0%, transparent 70%)` }}>
                    {img && <img src={img} alt={ch.name} />}
                  </div>
                  <h3>{ch.name} {st.doneStories >= 3 && <span style={{ fontSize: 11, color: '#5eead4' }}>知己</span>}</h3>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, color: '#fde047' }}>
                    <span data-testid={`social-rank-${sp.charId}`}>Rank Lv.{st.level}</span>
                    <span>♪ {st.points}/{need}</span>
                  </div>
                  <div className="p-bar theurgy" style={{ margin: '5px 0 8px' }}><i style={{ width: `${Math.min(100, (st.points / need) * 100)}%` }} /></div>
                  <p>被动加成：{sp.perkPerLevel}</p>
                  <p style={{ color: st.level >= 3 ? '#fde047' : '#7dd3fc' }}>
                    {st.level >= 3 ? `✓ 已解锁【${sp.guardLv3Name}】` : `Lv3 解锁【${sp.guardLv3Name}】`}：{sp.guardLv3Desc.replace('Lv3 起：', '')}
                  </p>
                  <div style={{ marginTop: 8, fontSize: 11, color: '#5eead4', fontWeight: 700 }}>
                    {st.doneStories < 3 ? `下一段剧情：${sp.stories[st.doneStories].title}` : `茶会交流：${sp.genericEvent.title}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 天鹅绒房间 */}
      {screen === 'velvet' && (
        <div className="p-body" data-testid="p-velvet-screen">
          <div className="p-velvet-banner" style={{ backgroundImage: `url(${assetUrl('art/p_velvet.jpg')})` }}>
            <div className="p-velvet-quote">
              <div className="p-velvet-speaker">
                <img src={assetUrl('art/face_igor.jpg')} alt="伊格尔" style={{ width: 50, height: 50, borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }} />
                <div>
                  <strong style={{ color: '#7dd3fc', fontSize: 13 }}>长鼻导师 · 伊格尔</strong>
                  <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#e0f2fe' }}>「欢迎来到天鹅绒房间，这原本身处现实与梦境之间的空间。面具乃心之海中的另一个你——以两个灵魂相叠，新的可能性便会诞生。」</p>
                </div>
              </div>
              <div className="p-velvet-speaker">
                <img src={assetUrl('art/face_elizabeth.jpg')} alt="伊丽莎白" style={{ width: 50, height: 50, borderRadius: '50%', objectFit: 'cover', border: '2px solid #38bdf8' }} />
                <div>
                  <strong style={{ color: '#38bdf8', fontSize: 13 }}>蓝衣助手 · 伊丽莎白</strong>
                  <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#e0f2fe' }}>「合成不会消耗您已拥有的面具，素材面具会留在全书里！您还可以自由挑选继承技能，并看看我的委托清单哦。」</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-tabs">
            <button className={`p-tab ${velvetTab === 'fuse' ? 'active' : ''}`} onClick={() => setVelvetTab('fuse')} data-testid="velvet-tab-fuse">面具合成工坊</button>
            <button className={`p-tab ${velvetTab === 'loadout' ? 'active' : ''}`} onClick={() => setVelvetTab('loadout')} data-testid="velvet-tab-loadout">伊蕾娜出战 4 面具配置</button>
            <button className={`p-tab ${velvetTab === 'quests' ? 'active' : ''}`} onClick={() => setVelvetTab('quests')} data-testid="velvet-tab-quests">伊丽莎白的委托（{save.questsClaimed.length}/{VELVET_QUESTS.length}）</button>
            <button className="p-tab" style={{ marginLeft: 'auto' }} onClick={() => setScreen('hub')} data-testid="velvet-back-hub">返回大厅</button>
          </div>

          {velvetTab === 'fuse' && (
            <div>
              {fuseSuccess && (
                <div className="p-onemore-bar" style={{ background: 'linear-gradient(90deg, rgba(13,148,136,0.92), rgba(3,105,161,0.92))', marginBottom: 12 }} data-testid="fusion-result-banner">
                  <div style={{ fontSize: 14, fontWeight: 800 }}>✦ {fuseSuccess}</div>
                </div>
              )}
              <div className="p-fuse-layout" style={{ marginBottom: 14 }}>
                <div className="p-fuse-box">
                  <h4 style={{ margin: '0 0 8px', color: '#7dd3fc' }}>素材面具 A</h4>
                  <select className="p-select" value={fuseA} onChange={(e) => setFusePair(e.target.value, fuseB === e.target.value ? save.unlockedPersonas.find((x) => x !== e.target.value) || 'p_magician' : fuseB)} data-testid="fuse-select-a">
                    {save.unlockedPersonas.map((id) => <option key={id} value={id}>{PERSONA_MAP[id].roman} · {PERSONA_MAP[id].name}</option>)}
                  </select>
                  {PERSONA_MAP[fuseA] && (
                    <>
                      <div style={{ height: 210, borderRadius: 8, background: "radial-gradient(circle at 50% 40%, rgba(56,189,248,0.18), rgba(3,15,28,0.9))", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", border: "1px solid rgba(125,211,252,0.2)" }}><img src={assetUrl(PERSONA_MAP[fuseA].art)} alt={PERSONA_MAP[fuseA].name} style={{ height: "100%", width: "100%", objectFit: "contain" }} /></div>
                      <div style={{ fontSize: 12, marginTop: 8, color: '#bae6fd' }}>{PERSONA_MAP[fuseA].arcana} · {PERSONA_MAP[fuseA].role}</div>
                      <div className="p-affinity-row" style={{ marginTop: 6 }}>{affLabel(PERSONA_MAP[fuseA].affinity as Record<string, string | undefined>)}</div>
                    </>
                  )}
                </div>

                <div className="p-fuse-plus">+</div>

                <div className="p-fuse-box">
                  <h4 style={{ margin: '0 0 8px', color: '#7dd3fc' }}>素材面具 B</h4>
                  <select className="p-select" value={fuseB} onChange={(e) => setFusePair(fuseA === e.target.value ? save.unlockedPersonas.find((x) => x !== e.target.value) || 'p_fool' : fuseA, e.target.value)} data-testid="fuse-select-b">
                    {save.unlockedPersonas.map((id) => <option key={id} value={id}>{PERSONA_MAP[id].roman} · {PERSONA_MAP[id].name}</option>)}
                  </select>
                  {PERSONA_MAP[fuseB] && (
                    <>
                      <div style={{ height: 210, borderRadius: 8, background: "radial-gradient(circle at 50% 40%, rgba(56,189,248,0.18), rgba(3,15,28,0.9))", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", border: "1px solid rgba(125,211,252,0.2)" }}><img src={assetUrl(PERSONA_MAP[fuseB].art)} alt={PERSONA_MAP[fuseB].name} style={{ height: "100%", width: "100%", objectFit: "contain" }} /></div>
                      <div style={{ fontSize: 12, marginTop: 8, color: '#bae6fd' }}>{PERSONA_MAP[fuseB].arcana} · {PERSONA_MAP[fuseB].role}</div>
                      <div className="p-affinity-row" style={{ marginTop: 6 }}>{affLabel(PERSONA_MAP[fuseB].affinity as Record<string, string | undefined>)}</div>
                    </>
                  )}
                </div>
              </div>

              <div className="p-fuse-box" data-testid="fuse-result-card" style={{ marginBottom: 16, borderColor: resPersona ? '#fde047' : undefined }}>
                {resPersona ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '170px 1fr', gap: 16, alignItems: 'start' }}>
                    <div style={{ borderRadius: 8, overflow: 'hidden', border: '2px solid #fde047' }}>
                      <img src={assetUrl(resPersona.art)} alt={resPersona.name} style={{ width: '100%', height: 170, objectFit: 'cover', display: 'block' }} />
                    </div>
                    <div>
                      <div className="p-eyebrow">{resPersona.arcana} · {resPersona.roman} {save.unlockedPersonas.includes(resPersona.id) ? <span style={{ color: '#7dd3fc' }}>（已拥有 · 可精练继承技能）</span> : <span style={{ color: '#fde047' }}>（NEW 新面具解锁！）</span>}</div>
                      <h3 style={{ margin: '2px 0 6px', fontSize: 24 }}>{resPersona.name}</h3>
                      <p className="p-muted" style={{ marginBottom: 8 }}>{resPersona.desc} —— <strong>{resPersona.role}</strong></p>
                      <div className="p-affinity-row" style={{ marginBottom: 8 }}>{affLabel(resPersona.affinity as Record<string, string | undefined>)}</div>
                      <div style={{ fontSize: 12, color: '#7dd3fc', marginBottom: 6 }}>基础技能（{resPersona.skills.length}）：{resPersona.skills.map((s) => PSKILLS[s]?.name).join('、')}</div>
                      <div style={{ fontSize: 12, color: '#fde047', fontWeight: 800, marginBottom: 6 }}>
                        额外继承技能槽：可再勾选 {maxExtraSkills} 个（已选 {inheritSel.length}，上限共 8 技能槽）
                      </div>
                      <div className="p-pill-row" style={{ marginBottom: 12 }}>
                        {fuseCandidates.length === 0 && <span className="p-muted">两个素材的独有技能均已包含在结果默认列表中，将直接获得上述技能组。</span>}
                        {fuseCandidates.map((sid) => {
                          const on = inheritSel.includes(sid);
                          const full = !on && inheritSel.length >= maxExtraSkills;
                          return (
                            <button
                              key={sid}
                              className={`p-skill-chip ${on ? 'on' : ''}`}
                              disabled={full}
                              onClick={() => { setInheritSel((cur) => cur.includes(sid) ? cur.filter((x) => x !== sid) : [...cur, sid]); audio.click(); }}
                              data-testid={`inherit-skill-${sid}`}
                              title={PSKILLS[sid].desc}
                            >
                              {on ? '✓ ' : '+ '}{PSKILLS[sid].name}
                            </button>
                          );
                        })}
                      </div>
                      <button className="p-btn gold" disabled={save.gold < fuseCost || maxExtraSkills < 0} onClick={confirmFusion} data-testid="fuse-confirm-btn">
                        <Sparkles size={14} /> {save.unlockedPersonas.includes(resPersona.id) ? '精练继承组合' : '执行面具合成'}（{fuseCost} G）
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-muted">请选择两个不同的素材面具进行合成。</div>
                )}
              </div>

              <h4 style={{ color: '#7dd3fc', margin: '0 0 8px' }}>当前可用配方速查（点击一键填入 A / B）</h4>
              <div className="p-pill-row">
                {availableFusions(save.unlockedPersonas).slice(0, 20).map((f, idx) => (
                  <button key={`${f.a}-${f.b}`} className="p-skill-chip" onClick={() => setFusePair(f.a, f.b)} data-testid={`fusion-quick-${idx}`} title={`${PERSONA_MAP[f.a].name} + ${PERSONA_MAP[f.b].name} → ${PERSONA_MAP[f.result].name}`}>
                    {PERSONA_MAP[f.result].name} {!save.unlockedPersonas.includes(f.result) && '✦NEW'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {velvetTab === 'loadout' && (
            <div>
              <p className="p-muted" style={{ marginTop: 0 }}>伊蕾娜拥有 Wild Card 资质，可随身携带 <strong>4 张人格面具</strong>进入星时塔。战斗中轮到你时切换面具不消耗行动权（每回合 1 次），根据敌人弱点实时切换属性连打 1 More！</p>
              <div className="p-chapters-grid" style={{ marginTop: 12 }}>
                {[0, 1, 2, 3].map((slot) => {
                  const pid = save.foolLoadout[slot] || save.unlockedPersonas[0];
                  const p = PERSONA_MAP[pid];
                  return (
                    <div key={slot} className="p-fuse-box" data-testid={`loadout-slot-card-${slot}`}>
                      <div style={{ fontSize: 12, color: '#fde047', fontWeight: 800 }}>出战槽位 {slot + 1}</div>
                      <select
                        className="p-select"
                        value={pid}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          updateSave((s) => {
                            const arr = [...s.foolLoadout];
                            while (arr.length < 4) arr.push('');
                            const prevIdx = arr.indexOf(nextId);
                            if (prevIdx >= 0 && prevIdx !== slot) arr[prevIdx] = arr[slot] || nextId;
                            arr[slot] = nextId;
                            s.foolLoadout = arr.filter(Boolean).slice(0, 4);
                            for (const u of s.unlockedPersonas) {
                              if (s.foolLoadout.length >= 4) break;
                              if (!s.foolLoadout.includes(u)) s.foolLoadout.push(u);
                            }
                          });
                          audio.card();
                        }}
                        data-testid={`loadout-select-${slot}`}
                      >
                        {save.unlockedPersonas.map((id) => <option key={id} value={id}>{PERSONA_MAP[id].name}</option>)}
                      </select>
                      {p && (
                        <>
                          <img src={assetUrl(p.art)} alt={p.name} style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 6 }} />
                          <div style={{ fontSize: 12, color: '#bae6fd', marginTop: 6 }}>{p.role}</div>
                          <div className="p-affinity-row" style={{ marginTop: 5 }}>{affLabel(p.affinity as Record<string, string | undefined>)}</div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <h4 style={{ color: '#7dd3fc', marginTop: 18 }}>已解锁面具技能槽预览（含继承技能，最多 8 个）</h4>
              <div className="p-pill-row">
                {save.unlockedPersonas.map((id) => {
                  const p = PERSONA_MAP[id];
                  const base = [...p.skills];
                  for (const ex of save.personaExtraSkills[id] || []) if (!base.includes(ex)) base.push(ex);
                  return (
                    <span key={id} className="p-skill-chip" title={base.slice(0, 8).map((s) => PSKILLS[s]?.name).join('、')}>
                      {p.name}（{Math.min(8, base.length)}技）: {base.slice(0, 8).map((s) => PSKILLS[s]?.name).slice(0, 3).join('/')}{base.length > 3 ? '…' : ''}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {velvetTab === 'quests' && (
            <div className="p-social-grid">
              {VELVET_QUESTS.map((q) => {
                const lvMap: Record<string, number> = {};
                for (const [k, v] of Object.entries(save.social)) lvMap[k] = v.level;
                const done = q.check({ stats: save.stats, ownedPersonas: save.unlockedPersonas, unlockedPersonas: save.unlockedPersonas, socialLevels: lvMap });
                const claimed = save.questsClaimed.includes(q.id);
                return (
                  <div key={q.id} className="p-fuse-box" style={{ borderColor: claimed ? 'rgba(94,234,212,0.4)' : done ? '#fde047' : undefined }} data-testid={`quest-card-${q.id}`}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: claimed ? '#5eead4' : done ? '#fde047' : '#7dd3fc' }}>
                      {claimed ? '✓ 已完成并领取' : done ? '✦ 达成条件！可领取' : '进行中'}
                    </div>
                    <h4 style={{ margin: '6px 0', color: '#f0f9ff' }}>{q.title}</h4>
                    <p style={{ fontSize: 12, color: '#bae6fd', lineHeight: 1.6, margin: '0 0 8px' }}>{q.desc}</p>
                    <p style={{ fontSize: 12, color: '#fde68a', margin: '0 0 10px' }}>奖励：{q.rewardText}</p>
                    <button className="p-btn sm gold" disabled={!done || claimed} onClick={() => claimQuest(q.id)} data-testid={`claim-quest-${q.id}`}>
                      {claimed ? '已领取' : '领取委托报酬'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 小队整备与商店 */}
      {screen === 'party' && (
        <div className="p-body" data-testid="p-party-screen">
          <div className="p-section-head">
            <h2 className="p-h2"><small>PARTY FORMATION & ITEM SHOP</small>小队编成与补给商店</h2>
            <button className="p-btn sm ghost" onClick={() => setScreen('hub')} data-testid="party-back-hub">返回大厅</button>
          </div>
          <div className="p-fuse-box" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              <div>
                <strong style={{ color: '#fde047', fontSize: 16 }}>当前队伍等级 Lv.{save.partyLevel}</strong>
                <span className="p-muted" style={{ marginLeft: 10 }}>EXP {save.exp} / {expNeeded(save.partyLevel)}</span>
                <p className="p-muted" style={{ margin: '4px 0 0' }}>当前阵容：伊蕾娜（队长） + {save.team.map((id) => CHAR_MAP[id].name).join('、')}（最多 3 名队友）。战斗途中获得的 EXP 即时累积升级。</p>
              </div>
            </div>
            <div className="p-bar theurgy" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, (save.exp / expNeeded(save.partyLevel)) * 100)}%` }} /></div>
          </div>

          <div className="p-persona-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', marginBottom: 20 }}>
            {CHARS.map((c) => {
              const inTeam = c.id === 'elaina' || save.team.includes(c.id);
              const st = charBaseStats(c.id, save.partyLevel, save, []);
              return (
                <div key={c.id} className="p-fuse-box" style={{ borderColor: inTeam ? '#5eead4' : undefined }} data-testid={`char-card-${c.id}`}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <img className="p-avatar" src={speakerImg(c.speaker)} alt={c.name} style={{ width: 52, height: 52, borderColor: c.color }} />
                    <div>
                      <strong style={{ fontSize: 15, color: '#f0f9ff' }}>{c.name}</strong>
                      <div style={{ fontSize: 11, color: c.color }}>{c.title}</div>
                    </div>
                  </div>
                  <p style={{ fontSize: 11.5, color: '#93c5fd', margin: '8px 0' }}>HP {st.maxHp} · MP {st.maxMp} · 速度 {st.ag} · {c.bio}</p>
                  <div className="p-affinity-row" style={{ marginBottom: 6 }}>{affLabel(c.wildCard ? { fire: undefined } : c.fixedAffinity || {})}</div>
                  {c.wildCard && <div style={{ fontSize: 11, color: '#5eead4', marginBottom: 6 }}>Wild Card：携带 4 面具随时切换属性（在天鹅绒房间配置）</div>}
                  <div style={{ fontSize: 11, color: '#fde047' }}>{c.theurgyName}：{c.theurgyDesc}</div>
                  <div style={{ fontSize: 11, color: '#bae6fd', marginTop: 4 }}><strong>{c.passiveName}</strong>：{c.passiveDesc}</div>
                  <div style={{ marginTop: 10 }}>
                    {c.id === 'elaina' ? <span className="p-chip">固定队长</span> : (
                      <button className={`p-btn sm ${inTeam ? 'ghost' : 'primary'}`} onClick={() => toggleTeamMember(c.id)} data-testid={`team-toggle-${c.id}`}>
                        {inTeam ? '✓ 已编入（点击下阵）' : '+ 编入队伍'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <h3 style={{ color: '#7dd3fc', display: 'flex', alignItems: 'center', gap: 8 }}><ShoppingBag size={16} /> 星辉杂货铺（白天市价公道）</h3>
          <div className="p-social-grid">
            {P_ITEMS.map((it) => (
              <div key={it.id} className="p-fuse-box">
                <div style={{ fontSize: 26 }}>{it.emoji} <strong style={{ fontSize: 15, color: '#f0f9ff' }}>{it.name}</strong> <span style={{ fontSize: 12, color: '#fde047' }}>（持有 ×{save.items[it.id] || 0}）</span></div>
                <p style={{ fontSize: 12, color: '#bae6fd', margin: '8px 0' }}>{it.desc}</p>
                <button className="p-btn sm gold" disabled={save.gold < it.price} onClick={() => buyItem(it.id)} data-testid={`shop-buy-${it.id}`}>
                  购买（{it.price} G）
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 图鉴 */}
      {screen === 'gallery' && (
        <div className="p-body" data-testid="p-gallery-screen">
          <div className="p-section-head">
            <h2 className="p-h2"><small>COMPENDIUM</small>人格面具 · 魔物 · 塔罗祝福图鉴</h2>
            <button className="p-btn sm ghost" onClick={() => setScreen('hub')} data-testid="gallery-back-hub">返回大厅</button>
          </div>
          <div className="p-tabs">
            <button className={`p-tab ${galleryTab === 'persona' ? 'active' : ''}`} onClick={() => setGalleryTab('persona')} data-testid="gal-tab-persona">12 人格面具（{save.unlockedPersonas.length}/12）</button>
            <button className={`p-tab ${galleryTab === 'enemy' ? 'active' : ''}`} onClick={() => setGalleryTab('enemy')} data-testid="gal-tab-enemy">影之怪与四大塔主</button>
            <button className={`p-tab ${galleryTab === 'blessing' ? 'active' : ''}`} onClick={() => setGalleryTab('blessing')} data-testid="gal-tab-blessing">塔罗祝福牌</button>
          </div>
          {galleryTab === 'persona' && (
            <div className="p-persona-grid">
              {PERSONAS.map((p) => {
                const owned = save.unlockedPersonas.includes(p.id);
                const extra = save.personaExtraSkills[p.id] || [];
                const skills = [...p.skills];
                for (const s of extra) if (!skills.includes(s)) skills.push(s);
                return (
                  <div key={p.id} className="p-persona-card" style={{ borderColor: owned ? p.color : 'rgba(148,163,184,0.25)' }} data-testid={`gal-persona-${p.id}`}>
                    <div className="p-persona-art" style={{ backgroundImage: `url(${assetUrl(p.art)})`, filter: owned ? undefined : 'grayscale(0.55) brightness(0.6)' }}>
                      <div className="p-persona-art-shade" />
                      <span className="p-chip" style={{ position: 'absolute', top: 8, left: 8, fontSize: 10, padding: '2px 7px' }}>{p.roman} · {owned ? '已契约' : '未契约'}</span>
                    </div>
                    <div className="p-persona-body">
                      <h4>{p.name}</h4>
                      <div style={{ fontSize: 11, color: p.color }}>{p.arcana} · Lv.{p.level} · {p.role}</div>
                      <p>{p.desc}</p>
                      <div className="p-affinity-row">{affLabel(p.affinity as Record<string, string | undefined>)}</div>
                      <div style={{ fontSize: 11, color: '#7dd3fc' }}>技能：{skills.slice(0, 8).map((s) => PSKILLS[s]?.name).join('、')}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {galleryTab === 'enemy' && (
            <div className="p-persona-grid">
              {Object.values(PENEMIES).map((e) => (
                <div key={e.id} className="p-persona-card" data-testid={`gal-enemy-${e.id}`}>
                  {e.bossArt ? (
                    <div className="p-persona-art" style={{ height: 190, backgroundImage: `url(${assetUrl(e.bossArt)})` }}><div className="p-persona-art-shade" /></div>
                  ) : (
                    <div style={{ height: 140, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 56, background: 'radial-gradient(circle, rgba(56,189,248,0.16), transparent 70%)' }}>
                      {e.kind === 'imp' ? '👺' : e.kind === 'knight' ? '🛡️' : e.kind === 'witch' ? '🧊' : e.kind === 'oni' ? '👹' : e.kind === 'idol' ? '🗿' : '💰'}
                    </div>
                  )}
                  <div className="p-persona-body">
                    <h4>{e.name}</h4>
                    <p>{e.desc}</p>
                    <div className="p-affinity-row">{affLabel(e.affinity as Record<string, string | undefined>)}</div>
                    {e.specialNote && <p style={{ color: '#fca5a5' }}>{e.specialNote}</p>}
                  </div>
                </div>
              ))}
            </div>
          )}
          {galleryTab === 'blessing' && (
            <div className="p-bless-grid">
              {BLESSINGS.map((b) => (
                <div key={b.id} className="p-bless-card" style={{ animation: 'none', cursor: 'default', borderColor: b.color }}>
                  <div style={{ fontSize: 12, color: '#fde68a', letterSpacing: 2 }}>{b.arcana}</div>
                  <div className="p-bless-icon">{b.icon}</div>
                  <strong style={{ fontSize: 16 }}>{b.name}</strong>
                  <p style={{ margin: 0, fontSize: 12, color: '#dbeafe', lineHeight: 1.6 }}>{b.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 通用剧情对白弹窗 */}
      {storyModal && (
        <div className="p-modal-mask" data-testid="p-story-modal">
          <div className="p-modal">
            <div className="p-eyebrow"><Moon size={13} /> STORY</div>
            <h3>{storyModal.title}</h3>
            <div style={{ maxHeight: '50vh', overflowY: 'auto', paddingRight: 4 }}>
              {storyModal.lines.map((l, idx) => {
                const spKey = normalizeSpeaker(l.speaker);
                const meta = SPEAKER_META[spKey];
                const img = speakerImg(spKey);
                return (
                  <div key={idx} className="p-dialog-line" style={{ borderLeftColor: meta?.color || '#38bdf8' }}>
                    {img ? <img src={img} alt={meta?.name || spKey} /> : <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(56,189,248,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>🌙</div>}
                    <div>
                      <div className="who" style={{ color: meta?.color || '#7dd3fc' }}>{meta?.name || (spKey === 'narrator' ? '旅人旁白' : spKey)}</div>
                      <div className="txt">{l.text}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <button className="p-btn ghost" onClick={() => closeStory(true)} data-testid="story-skip-btn">跳过剧情 ▶▶</button>
              <button className="p-btn primary" onClick={() => closeStory(true)} data-testid="story-next-btn">继续 <ChevronRight size={14} /></button>
            </div>
          </div>
        </div>
      )}

      {/* 社群小剧场弹窗 */}
      {socialModal && (
        <div className="p-modal-mask" data-testid="social-modal">
          <div className="p-modal">
            {(() => {
              const spec = SOCIALS.find((s) => s.charId === socialModal.charId)!;
              return (
                <>
                  <div className="p-eyebrow">塔罗社群 · {spec.arcana} · {spec.roman}</div>
                  <h3>{socialModal.event.title}</h3>
                  <div style={{ maxHeight: '44vh', overflowY: 'auto' }}>
                    {socialModal.event.lines.map((l, idx) => {
                      const meta = SPEAKER_META[l.speaker];
                      const img = speakerImg(l.speaker);
                      return (
                        <div key={idx} className="p-dialog-line" style={{ borderLeftColor: meta?.color || spec.color }}>
                          {img ? <img src={img} alt={meta?.name} /> : <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(56,189,248,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>🌙</div>}
                          <div>
                            <div className="who" style={{ color: meta?.color || spec.color }}>{meta?.name || l.speaker}</div>
                            <div className="txt">{l.text}</div>
                          </div>
                        </div>
                      );
                    })}
                    {socialModal.chosenIdx !== null && (
                      <div className="p-dialog-line" style={{ borderLeftColor: '#fde047', background: 'rgba(120, 53, 15, 0.28)' }} data-testid="social-reply">
                        <img src={assetUrl('art/face_elaina.jpg')} alt="伊蕾娜" />
                        <div>
                          <div className="who" style={{ color: '#fde047' }}>你的回应</div>
                          <div className="txt" style={{ fontWeight: 700 }}>{socialModal.event.options[socialModal.chosenIdx].text}</div>
                          <div className="txt" style={{ marginTop: 8, color: '#fef3c7' }}>{socialModal.event.options[socialModal.chosenIdx].reply}</div>
                          <div style={{ marginTop: 8, color: '#5eead4', fontWeight: 900, fontSize: 13 }}>♪ 羁绊好感 +{socialModal.gainedPoints}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  {socialModal.newLevel > socialModal.oldLevel && (
                    <div className="p-onemore-bar" style={{ marginTop: 10, background: 'linear-gradient(90deg, #ca8a04, #b45309)' }} data-testid="social-levelup-banner">
                      <div className="p-onemore-title"><span>✦ 塔罗牌羁绊提升！Rank Lv.{socialModal.oldLevel} → Lv.{socialModal.newLevel}</span></div>
                      <div style={{ fontSize: 12, marginTop: 5 }}>
                        全队加成提升（{spec.perkPerLevel}）！
                        {socialModal.newLevel >= 3 && <strong style={{ display: 'block', marginTop: 4, color: '#fffbeb' }}>★ 觉醒羁绊守护【{spec.guardLv3Name}】：{spec.guardLv3Desc}</strong>}
                      </div>
                    </div>
                  )}

                  {socialModal.chosenIdx === null ? (
                    <div style={{ marginTop: 10 }}>
                      {socialModal.event.options.map((opt, idx) => (
                        <button key={idx} className="p-btn ghost p-opt-btn" onClick={() => chooseSocialOption(idx)} data-testid={`social-opt-${idx}`}>
                          {opt.text}
                        </button>
                      ))}
                      <div style={{ marginTop: 10, textAlign: 'right' }}>
                        <button className="p-btn sm ghost" onClick={() => setSocialModal(null)} data-testid="social-close-btn">稍后再聊（关闭）</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 12, textAlign: 'right' }}>
                      <button className="p-btn primary" onClick={() => setSocialModal(null)} data-testid="social-close-btn">带着这份心意继续前行</button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 塔罗祭坛三选一 */}
      {shrineChoices && (
        <div className="p-modal-mask" data-testid="shrine-modal">
          <div className="p-modal" style={{ maxWidth: 880 }}>
            <div className="p-eyebrow">TAROT SHRINE · 塔罗启示祭坛</div>
            <h3>三位大阿尔卡纳的低语 —— 选择一张陪伴本局爬塔的祝福牌</h3>
            <p className="p-muted">祝福在本章塔区剩余所有战斗中持续生效（可随时在路线图右侧查看已获得的祝福）。</p>
            <div className="p-bless-grid" style={{ marginTop: 14 }}>
              {shrineChoices.map((bid) => {
                const b: TarotBlessing = BLESSINGS.find((x) => x.id === bid)!;
                return (
                  <button key={bid} className="p-bless-card" onClick={() => pickBlessing(bid)} data-testid={`blessing-pick-${bid}`} style={{ borderColor: b.color }}>
                    <div style={{ fontSize: 12, letterSpacing: 3, color: b.color }}>{b.arcana}</div>
                    <div className="p-bless-icon">{b.icon}</div>
                    <strong style={{ fontSize: 16 }}>{b.name}</strong>
                    <p style={{ margin: 0, fontSize: 13, color: '#e0f2fe', lineHeight: 1.7 }}>{b.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 休整点 */}
      {restOpen && (
        <div className="p-modal-mask" data-testid="rest-modal">
          <div className="p-modal" style={{ maxWidth: 580 }}>
            <div className="p-eyebrow">MOONLIGHT CAMP · 月光休整点</div>
            <h3>🔥 塔内难得的静谧角落</h3>
            <p className="p-muted">影之怪的脚步声暂时远去了。伊蕾娜点亮一盏防风灯，芙莉莲已经抱着靠枕打了个小小的哈欠。小队要如何度过这短暂的休整时光？</p>
            <button className="p-btn primary p-opt-btn" onClick={() => chooseRest('campfire')} data-testid="rest-campfire">
              🔥 篝火晚餐：全队回复 65% 最大 HP 与 60% MP（推荐在 Boss 前使用）
            </button>
            <button className="p-btn ghost p-opt-btn" onClick={() => chooseRest('meditate')} data-testid="rest-meditate">
              🔮 塔罗冥想：队伍获得 95 EXP 经验，并回复 25% HP 与 25% MP
            </button>
          </div>
        </div>
      )}

      {/* 宝箱 */}
      {lootModal && (
        <div className="p-modal-mask" data-testid="loot-modal">
          <div className="p-modal" style={{ maxWidth: 500, textAlign: 'center' }}>
            <div style={{ fontSize: 54 }}>🎁</div>
            <h3 style={{ color: '#fde047' }}>{lootModal.title}</h3>
            {lootModal.lines.map((l, i) => <p key={i} style={{ color: '#e0f2fe', lineHeight: 1.7, fontSize: 13.5 }}>{l}</p>)}
            <button className="p-btn primary" onClick={() => setLootModal(null)} data-testid="node-event-ok" style={{ marginTop: 10 }}>收下奖励</button>
          </div>
        </div>
      )}

      {/* 战斗视图 */}
      {battle && (
        <PBattleView
          battle={battle}
          battleId={battleId}
          chapterTitle={(() => {
            const ch = P_CHAPTERS.find((c) => c.day === battle.chapterDay) || P_CHAPTERS[0];
            const activeNode = run?.nodes.find((n) => n.id === activeNodeId);
            return `${ch.district} · ${activeNode ? activeNode.label : battle.nodeType === 'boss' ? '塔主决战' : '影之遭遇'}`;
          })()}
          chapterArt={chapter.art}
          blessings={run?.day === battle.chapterDay ? run.blessings : battle.blessings}
          bossHint={PENEMIES[livingEnemies(battle)[0]?.enemyId || '']?.specialNote}
          victoryLevelUps={victoryLevelUps}
          onAction={onBattleAction}
          onAutoStep={onAutoStep}
          onVictoryContinue={handleVictoryContinue}
          onDefeatRetry={handleDefeatRetry}
          onDefeatExit={handleDefeatExit}
          onEscape={handleEscapeBattle}
          audio={audio}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {/* 指南弹窗 */}
      {guideOpen && (
        <div className="p-modal-mask" data-testid="p-guide-modal" style={{ zIndex: 100080 }} onClick={() => setGuideOpen(false)}>
          <div className="p-modal" style={{ maxWidth: 920 }} onClick={(e) => e.stopPropagation()}>
            <div className="p-eyebrow">TACTICAL MANUAL</div>
            <h3>《影时回廊》战斗与养成完全指南</h3>
            <div className="p-guide-grid">
              <div className="p-guide-card">
                <h4>⚡ 弱点 · Down · 1 More</h4>
                <ul>
                  <li>每个敌人头顶下方有 <strong>8 属性弱点盘</strong>（物理/火/冰/雷/风/光/暗/万能）。未知显示「?」；标红「弱」即为弱点。</li>
                  <li>用弱点属性命中站立敌人 → 1.5 倍伤害并打入 <strong>DOWN 倒地</strong>，攻击者立即获得 <strong>1 MORE</strong> 额外行动！</li>
                  <li>对已倒地的敌人追打不会重复触发 1 More，但有几率附加 <strong>眩晕 Dizzy</strong>。回合结束时敌方若仍倒地/眩晕会爬起但跳过本回合攻击。</li>
                  <li>点敌人卡牌切换当前单体目标（金色 TARGET 标）；<strong>技能按钮上会直接标出对当前目标是否「弱点/慎:反射/慎:吸收」</strong>。</li>
                </ul>
              </div>
              <div className="p-guide-card">
                <h4>☄️ ALL-OUT ATTACK 总攻击</h4>
                <ul>
                  <li>当场上<strong>所有存活敌人</strong>均处于倒地或眩晕时，出现巨型红金按钮（或按 <strong>R</strong> 键）！</li>
                  <li>全员突击造成巨额万能伤害，播放「不回头看爆炸」Pose 特写。</li>
                  <li><strong>战术权衡</strong>：总攻击后敌人会立刻爬起并进入敌方回合；若保留其倒地不总攻，它们会在敌方回合白白浪费一次行动爬起！</li>
                </ul>
              </div>
              <div className="p-guide-card">
                <h4>🎭 伊蕾娜换面具与 Shift 接力</h4>
                <ul>
                  <li><strong>换面具（每回合限 1 次，不耗行动）</strong>：只有轮到伊蕾娜时可用。换上面具立即切换她的属性抗性与技能列表——用雷面具电骑士、用火面具烧软泥，一回合内用不同面具连锁打多个敌人的弱点！</li>
                  <li>注意「换面具不耗行动」是指换完后当前行动者依然是伊蕾娜，可以再施放技能；每回合只能换一次所以要在天鹅绒房间配好 4 个互补面具。</li>
                  <li><strong>Shift 换人接力</strong>：触发 1 More 时，可将额外行动权交给队友（消耗其正常席位提前出手），被接力队友获得 <strong>攻+15%、MP+8</strong>。</li>
                </ul>
              </div>
              <div className="p-guide-card">
                <h4>⚠ 反吸陷阱与 Boss 蓄力打断</h4>
                <ul>
                  <li><strong>反射 REPEL</strong>（如冰镜魔反射物理）：打过去伤害反弹给自己！<strong>吸收 DRAIN</strong>（如冰女妖吸冰）：打过去变成给怪回血！探索或让芙莉莲「魔导解析」先行探明。</li>
                  <li><strong>防御 Guard</strong>：受伤降低 65%，且<strong>免疫弱点倒地与暴击</strong>——我方被 Boss 喷全屏前，没把握打断的队友可以防御保命。</li>
                  <li><strong>Boss 蓄力打断</strong>：Boss 头顶出现红色「蓄力中」时，下回合将放全屏大招！在它蓄力回合打出弱点使其倒地，即可<strong>打断大招并使其眩晕</strong>！</li>
                </ul>
              </div>
              <div className="p-guide-card">
                <h4>💞 神通法与社群 Lv3 守护</h4>
                <ul>
                  <li><strong>神通量表（Theurgy）</strong>：攻击、打弱点、受击都会积攒，满 100% 释放角色专属神通大招（无视弱点循环限制的大杀器）。</li>
                  <li><strong>社群羁绊</strong>：白昼找 7 位伙伴对话培养好感。羁绊 Lv3 后，队友受到致命伤时芙莉莲/洛琪希/威尔/菲伦/爱尔法莉亚会自动跳出来<strong>挡刀救命</strong>（每场战斗各 1 次）！</li>
                  <li><strong>队友追击</strong>：你打出倒地时，伙伴有概率主动跳出来追加一记免费补刀。</li>
                </ul>
              </div>
              <div className="p-guide-card">
                <h4>🃏 天鹅绒房间与爬塔循环</h4>
                <ul>
                  <li>合成<strong>不会销毁</strong>素材面具：用不同组合不断解锁新面具，并勾选继承技能（最多 8 槽）。</li>
                  <li>爬塔 HP/MP 跨战继承：注意用药或在 🔥 休整点回复。通关塔区会获得新面具赠礼与专属终章剧情！</li>
                  <li>卡关时记得：去社群升羁绊、合成更高级面具、换队伍编成（威尔物理、惠惠火、芙莉莲冰、菲伦光、洛琪希冰奶）。</li>
                </ul>
              </div>
            </div>
            <div style={{ marginTop: 14, textAlign: 'right' }}>
              <button className="p-btn primary" onClick={() => setGuideOpen(false)} data-testid="guide-close-btn">明白了，出发！</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="p-toast" data-testid="p-global-toast" style={{ zIndex: 100070 }}>{toast}</div>}
    </div>,
    document.body,
  );
};
