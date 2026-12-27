import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X, Volume2, VolumeX, HelpCircle, Coins, Sparkles, Shield, Users, BookOpen, ShoppingBag,
  ChevronRight, MapPin, Tent, Swords, Heart, Zap, Award, Trophy, ArrowUpCircle, Home, Check,
} from 'lucide-react';
import './tamer.css';
import {
  TELEMS, TELEM_MAP, SPECIES, SPECIES_MAP, T_MAPS, T_ITEMS, T_ITEM_MAP, TSKILLS,
  GYM_LEADERS, RIVAL_TRAINER, LEAGUE_OPPONENTS, STORY_PROLOGUE, STARTER_CHOICES, typeEffect,
} from './tData';
import type { TElem, TTrainerSpec } from './tData';
import {
  loadSave, persistSave, wipeSave, createMon, createInitialSave, monStats, monDisplayName, expNeeded,
  grantMonExp, healAllParty, addCaughtMon, totalBalls,
} from './tSave';
import type { TMonInst, TSave } from './tSave';
import {
  createTBattle, applyTAction, simulateTBattle, settleBattleForParty,
  canEvolveMon, evolveMonInSave, runCampTraining,
} from './tEngine';
import type { TBState, TBattleAction } from './tEngine';
import {
  createField, stepField, advanceField, setFieldMove, setFieldAim, fieldThrowBall, fieldPartnerAttack,
  fieldUseAssist, computeCatchProb, FIELD_W, FIELD_H,
} from './fieldEngine';
import type { TFieldState, TFieldEvent } from './fieldEngine';
import { TAudio } from './tAudio';
import { TamerFieldView } from './TamerFieldView';
import { TamerBattleView } from './TamerBattleView';
import { speakerImg, SPEAKER_META } from '../components/GameIcons';
import { assetUrl } from '../game/config';

type Screen = 'hub' | 'field' | 'camp' | 'gyms' | 'dex' | 'shop';
type BattleKind = 'gym' | 'rival' | 'league';

interface StoryModalState {
  title: string;
  lines: { speaker: string; text: string }[];
  onDone?: () => void;
}

interface EvoModalState {
  uid: string;
  stage: 'preview' | 'done';
  fromId?: string;
  toId?: string;
}

interface TrainResultState {
  won: boolean;
  levelsGained: number;
  goldGained: number;
  enemyLv: number;
  times: number;
}

export function storyStageOf(s: TSave): number {
  if (!s.starterChosen) return 0;
  if (s.stats.caught === 0) return 1;
  if (!s.badges.includes('b_water')) return 2;
  if (!s.rivalWon) return 3;
  if (!s.badges.includes('b_shield')) return 4;
  if (!s.badges.includes('b_fire')) return 5;
  if (!s.badges.includes('b_star')) return 6;
  if (s.championships === 0) return 7;
  return 8;
}

const STORY_QUESTS: { title: string; desc: string; cta: string; target: Screen | 'starter' }[] = [
  { title: '第一步：选择你的初始伙伴', desc: '焰尾蜥（火）、森甲龟（草）、碧露史莱姆（水）三选一——它会陪伴你征服四大道馆。', cta: '去挑选伙伴', target: 'starter' },
  { title: '第二步：野外捕获第一只魔物', desc: '前往翡翠幻林：靠近野生魔物用「伙伴协战」压血（最低留 1 HP），再投出封印球！首次收服额外奖励 350G 与高级球。', cta: '进入野外收服', target: 'field' },
  { title: '第三步：挑战洛琪希的翡翠潮汐馆', desc: '洛琪希的水系魔物怕草属性招式。建议在森林抓一只「森甲龟」，或带足伙伴轮换。胜利获得潮汐徽章与进化星石！', cta: '前往道馆挑战', target: 'gyms' },
  { title: '第四步：宿敌桐人的双刀流切磋', desc: '拿到潮汐徽章后，桐人在要塞门口向你发起挑战！他的电系幼狼怕大地系招式，注意换宠。', cta: '迎战劲敌桐人', target: 'gyms' },
  { title: '第五步：梅普露的黑盾绝对防御', desc: '梅普露的岩草魔物开场自带 15% 护盾。用水/草/电属性破盾，火/水属性破防效率最高，草系催眠孢子也能创造输出窗口！', cta: '挑战梅普露道馆', target: 'gyms' },
  { title: '第六步：惠惠的红莲爆裂馆', desc: '惠惠每隔 4 回合释放爆裂冲击波。带上水系魔物（如水球史莱姆/水属性招式）在爆发前压低血线或防御！', cta: '挑战惠惠道馆', target: 'gyms' },
  { title: '第七步：菲伦的圣星高速馆', desc: '菲伦的光与风属性魔物速度极快。带上大地/星辉属性伙伴，并用防御架势稳住节奏！', cta: '挑战菲伦道馆', target: 'gyms' },
  { title: '第八步：星辉大师联赛夺冠！', desc: '四枚徽章集齐！大师联赛连战艾琳、觉醒桐人与冠军盟主芙莉莲。传说秘境「星辉秘境外苑」也已解锁，可去收服月冕星龙！', cta: '冲击大师联赛', target: 'gyms' },
  { title: '自由大师模式：你就是新一任星灵冠军！', desc: '旅途不会结束：点亮全部 20 张星灵图鉴、收服闪光异色魔物、培养三段完全体进化链，或无限卫冕大师联赛！', cta: '继续自由巡礼', target: 'field' },
];

function speakerIcon(speaker: string): React.ReactNode {
  const meta = SPEAKER_META[speaker];
  const img = speakerImg(speaker);
  if (img) return <img src={img} alt={meta?.name || speaker} />;
  return (
    <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'rgba(52,211,153,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0, border: '2px solid rgba(110,231,183,0.4)' }}>
      ✦
    </div>
  );
}

function monMaxHpOf(m: TMonInst): number {
  return monStats(m.speciesId, m.level, m.shiny).maxHp;
}

export const TamerGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [save, setSave] = useState<TSave>(() => loadSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<Screen>('hub');
  const screenRef = useRef<Screen>('hub');
  screenRef.current = screen;

  const audioRef = useRef<TAudio | null>(null);
  if (!audioRef.current) audioRef.current = new TAudio();
  const audio = audioRef.current;
  const [muted, setMuted] = useState(false);
  const [, setUiTick] = useState(0);

  const [guideOpen, setGuideOpen] = useState(false);
  const [dexTab, setDexTab] = useState<'species' | 'chart'>('species');
  const [storyModal, setStoryModal] = useState<StoryModalState | null>(null);
  const storyModalRef = useRef<StoryModalState | null>(null);
  storyModalRef.current = storyModal;

  const [evoModal, setEvoModal] = useState<EvoModalState | null>(null);
  const [trainResult, setTrainResult] = useState<TrainResultState | null>(null);
  const [lastTrainSummary, setLastTrainSummary] = useState<string | null>(null);
  const [catchBanner, setCatchBanner] = useState<{ name: string; speciesId: string; shiny: boolean; toWhere: 'party' | 'box'; art: string } | null>(null);
  const catchBannerTimer = useRef<number | null>(null);

  const [field, setField] = useState<TFieldState | null>(null);
  const fieldRef = useRef<TFieldState | null>(null);
  fieldRef.current = field;

  const [battle, setBattle] = useState<TBattleStateOrNull>(null);
  const battleRef = useRef<TBState | null>(null);
  battleRef.current = battle;
  const [battleId, setBattleId] = useState(1);
  const [settleNote, setSettleNote] = useState<{ expEach: number; levelUps: number; gold: number; badgeText?: string } | null>(null);
  const activeBattleCfgRef = useRef<{ spec: TTrainerSpec; kind: BattleKind } | null>(null);
  const lastSettledKeyRef = useRef<string>('');
  const prologueShownRef = useRef(false);

  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  type TBattleStateOrNull = TBState | null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const updateSave = useCallback((mut: (s: TSave) => void): TSave => {
    const draft: TSave = JSON.parse(JSON.stringify(saveRef.current));
    mut(draft);
    draft.storyStage = storyStageOf(draft);
    saveRef.current = draft;
    persistSave(draft);
    setSave(draft);
    return draft;
  }, []);

  const openStory = useCallback((title: string, lines: { speaker: string; text: string }[], onDone?: () => void) => {
    const st: StoryModalState = { title, lines, onDone };
    storyModalRef.current = st;
    setStoryModal(st);
  }, []);

  const closeStory = useCallback((runDone: boolean) => {
    const cur = storyModalRef.current;
    storyModalRef.current = null;
    setStoryModal(null);
    if (cur && cur.onDone && runDone) cur.onDone();
  }, []);

  // ---------------- 野外进入/离开/事件 ----------------
  const activePartner = (): TMonInst | null => {
    const s = saveRef.current;
    return s.party.find((m) => m.uid === s.activeMonUid) || s.party[0] || null;
  };

  const syncFieldItemsInto = (s: TSave) => {
    const f = fieldRef.current;
    if (f) {
      for (const k of Object.keys(f.items)) s.items[k] = f.items[k];
    }
  };

  const handleItemsSync = useCallback((items: Record<string, number>) => {
    updateSave((s) => { s.items = { ...s.items, ...items }; });
  }, [updateSave]);

  const handleFieldEvents = useCallback((evs: TFieldEvent[]) => {
    for (const ev of evs) {
      if (ev.type === 'catchSuccess' && ev.mon) {
        const mon = ev.mon;
        let toWhere: 'party' | 'box' = 'party';
        let isFirst = false;
        updateSave((s) => {
          syncFieldItemsInto(s);
          const before = s.stats.caught;
          toWhere = addCaughtMon(s, mon);
          isFirst = before === 0;
          // 新伙伴本人也拿经验
          grantMonExp(mon, 30 + mon.level * 8);
          // 其余伙伴分享星辉共鸣经验
          for (const pm of s.party) {
            if (pm.uid === mon.uid) continue;
            grantMonExp(pm, Math.round((45 + mon.level * 14) * 0.8));
          }
          s.gold += 35;
          if (isFirst) {
            s.gold += 350;
            s.items.ball_super = (s.items.ball_super || 0) + 3;
            s.items.food = (s.items.food || 0) + 2;
          }
        });
        audio.catchSuccess();
        setCatchBanner({ name: SPECIES_MAP[mon.speciesId].name, speciesId: mon.speciesId, shiny: mon.shiny, toWhere, art: SPECIES_MAP[mon.speciesId].art });
        if (catchBannerTimer.current) window.clearTimeout(catchBannerTimer.current);
        catchBannerTimer.current = window.setTimeout(() => setCatchBanner(null), 5400);
        if (isFirst) {
          openStory(
            '首次契约达成 · 潮汐馆的邀请函',
            [
              { speaker: 'elaina', text: `太棒了！「${SPECIES_MAP[mon.speciesId].name}」正式成为你的伙伴啦！星辉圣所给你的第一笔契约补贴已经到账：金币 +350、星纹高级球 ×3、蜂蜜点心 ×2！` },
              { speaker: 'frieren', text: '魔物超过 6 只后，新抓到的会送进「星灵仓库」保管。记得在营地给伙伴勾选 3 人出战小队，并挑一只跟在你身后当野外首发。' },
              { speaker: 'roxy', text: '（一封贴着潮汐纹章的信飞到你面前）我是翡翠潮汐馆的洛琪希。拿到第一只野外伙伴后，就有资格来我的道馆接受考验了。期待与你交手。' },
            ],
            undefined,
          );
        }
      } else if (ev.type === 'catchFail') {
        updateSave((s) => {
          s.stats.escapes += 1;
          syncFieldItemsInto(s);
        });
        audio.breakout();
        if (ev.text) showToast(ev.text);
      } else if (ev.type === 'chest') {
        updateSave((s) => {
          syncFieldItemsInto(s);
          if (ev.gold) s.gold += ev.gold;
          if (ev.itemId && ev.qty) s.items[ev.itemId] = (s.items[ev.itemId] || 0) + ev.qty;
          // 同步时避免宝箱球被旧 field.items 覆盖：把新球数量同时写回 f.items
          const f = fieldRef.current;
          if (f) {
            f.items = { ...s.items };
            f.itemsDirty = false;
          }
        });
        audio.coin();
        if (ev.text) showToast(ev.text);
      } else if (ev.type === 'notice' || ev.type === 'ballMiss') {
        if (ev.text) showToast(ev.text);
      }
    }
  }, [updateSave, audio, openStory, showToast]);

  const openField = useCallback((mapId: string, force = false) => {
    const s = saveRef.current;
    const map = T_MAPS.find((m) => m.id === mapId) || T_MAPS[0];
    if (!force && map.unlockBadges > s.badges.length) {
      showToast(`该区域需要集齐 ${map.unlockBadges} 枚道馆徽章才能进入（当前 ${s.badges.length} 枚）`);
      return false;
    }
    const partner = activePartner();
    if (!partner) {
      showToast('请先选择一只初始伙伴再出发！');
      return false;
    }
    // 离开旧野外先同步球数
    updateSave((st) => { syncFieldItemsInto(st); st.currentMapId = map.id; });
    const freshItems = { ...saveRef.current.items };
    const lastBall = fieldRef.current?.selectedBallId || 'ball_std';
    const f = createField(map.id, freshItems, partner, (Date.now() ^ (Math.random() * 1e6)) >>> 0, lastBall);
    fieldRef.current = f;
    setField(f);
    setScreen('field');
    setCatchBanner(null);
    audio.unlock();
    return true;
  }, [audio, showToast, updateSave]);

  const leaveField = useCallback((to: Screen) => {
    updateSave((s) => { syncFieldItemsInto(s); });
    if (fieldRef.current) fieldRef.current.paused = true;
    fieldRef.current = null;
    setField(null);
    setCatchBanner(null);
    setScreen(to);
  }, [updateSave]);

  const drainFieldNow = useCallback((f: TFieldState) => {
    if (f.events.length > 0) handleFieldEvents(f.events.splice(0));
    if (f.itemsDirty) {
      f.itemsDirty = false;
      handleItemsSync({ ...f.items });
    }
    setUiTick((t) => t + 1);
  }, [handleFieldEvents, handleItemsSync]);

  // ---------------- 初始伙伴 ----------------
  const chooseStarter = useCallback((speciesId: string): boolean => {
    const s = saveRef.current;
    if (s.starterChosen || !SPECIES_MAP[speciesId]) return false;
    let chosenName = SPECIES_MAP[speciesId].name;
    updateSave((st) => {
      const shiny = Math.random() < 0.05;
      const mon = createMon(speciesId, 5, shiny);
      chosenName = monDisplayName(mon);
      st.party.push(mon);
      if (!st.dexCaught.includes(speciesId)) st.dexCaught.push(speciesId);
      if (!st.dexSeen.includes(speciesId)) st.dexSeen.push(speciesId);
      st.starterChosen = true;
      st.activeMonUid = mon.uid;
      st.activeTeamUids = [mon.uid];
      st.items.ball_std = (st.items.ball_std || 0) + 8;
      st.currentMapId = 'forest';
    });
    audio.catchSuccess();
    openStory(
      `缔结最初契约 · ${chosenName}`,
      [
        { speaker: 'elaina', text: `眼光不错嘛！${chosenName}（Lv.5）已经和你缔结契约了，我还额外塞给你 8 颗普通封印球当见面礼！` },
        { speaker: 'elaina', text: '野外操作记好：WASD 或左下摇杆移动；靠近魔物点「伙伴协战」（快捷键 J）帮你压血——放心，伙伴会手下留情留 1 滴血。' },
        { speaker: 'frieren', text: '看到魔物头顶绿色的「捕获 %」和 💤 熟睡状态时就可以投球了。熟睡的魔物更难挣脱（成功率 ×1.85）。对准魔物点「投出封印球」或按空格键。' },
        { speaker: 'elaina', text: '现在出发去翡翠幻林，亲手收服你的第一只野外伙伴吧！' },
      ],
      () => { openField('forest', true); },
    );
    return true;
  }, [audio, openField, openStory, updateSave]);

  useEffect(() => {
    if (!save.starterChosen && !prologueShownRef.current) {
      prologueShownRef.current = true;
      openStory('序章 · 星门裂隙与最初的契约', STORY_PROLOGUE, undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------- 队伍与营地 ----------------
  const toggleActiveTeam = (uid: string) => {
    audio.click();
    const cur = saveRef.current.activeTeamUids || [];
    if (cur.includes(uid)) {
      updateSave((s) => { s.activeTeamUids = s.activeTeamUids.filter((x) => x !== uid); });
    } else {
      if (cur.length >= 3) { showToast('出战小队最多 3 席（道馆与联赛为 3v3），请先取消一只再换上新伙伴！'); return; }
      updateSave((s) => { if (!s.activeTeamUids.includes(uid)) s.activeTeamUids.push(uid); });
    }
  };

  const teamEffectiveUids = (s: TSave): string[] => {
    const valid = (s.activeTeamUids || []).filter((u) => s.party.some((m) => m.uid === u));
    if (valid.length > 0) return valid.slice(0, 3);
    return s.party.slice(0, 3).map((m) => m.uid);
  };

  const givePotionToMon = (uid: string) => {
    const s = saveRef.current;
    const m = s.party.find((x) => x.uid === uid);
    if (!m) return;
    const mx = monMaxHpOf(m);
    if ((s.items.potion || 0) <= 0) { showToast('魔物伤药不足！可在商店 50G 购买，或回营地免费全员满血。'); return; }
    if (m.hp >= mx) { showToast(`${monDisplayName(m)} 生命已满，不需要喝药~`); return; }
    updateSave((st) => {
      const mm = st.party.find((x) => x.uid === uid);
      if (mm) { mm.hp = Math.min(mx, mm.hp + Math.round(mx * 0.55)); }
      st.items.potion -= 1;
    });
    audio.heal();
    showToast(`对伙伴使用了魔物伤药，恢复 55% 生命！`);
  };

  const autoBestTeam = () => {
    let chosen: string[] = [];
    updateSave((s) => {
      const scored = s.party.map((m) => {
        const st = monStats(m.speciesId, m.level, m.shiny);
        const sp = SPECIES_MAP[m.speciesId];
        return { uid: m.uid, score: m.level * 25 + st.atk * 2 + st.maxHp * 0.4 + (sp.stage || 1) * 30 };
      }).sort((a, b) => b.score - a.score);
      chosen = scored.slice(0, 3).map((x) => x.uid);
      s.activeTeamUids = chosen;
    });
    return chosen;
  };

  const doCampTrain = () => {
    const s = saveRef.current;
    if (s.party.length === 0) { showToast('还没有伙伴，先去野外收服魔物吧！'); return; }
    let r = { won: false, levelsGained: 0, goldGained: 0, enemyLv: 1 };
    updateSave((st) => { r = runCampTraining(st, 4 + st.badges.length * 4 + Math.floor(st.leagueRound * 2)); });
    audio.levelUp();
    setTrainResult((prev) => ({ ...r, times: (prev?.times || 0) + 1 }));
    setLastTrainSummary(`陪练魔物 Lv.${r.enemyLv} · ${r.won ? '训练获胜' : '顽强训练'} · 全队经验暴涨（合计升 ${r.levelsGained} 级） · 金币 +${r.goldGained}G`);
  };

  const requestEvolve = (uid: string) => {
    const s = saveRef.current;
    const m = s.party.find((x) => x.uid === uid) || s.box.find((x) => x.uid === uid);
    if (!m) return;
    const c = canEvolveMon(s, m);
    if (!c.ok) { showToast(c.reason || '暂时无法进化'); return; }
    setEvoModal({ uid, stage: 'preview' });
    audio.click();
  };

  const confirmEvolve = () => {
    if (!evoModal) return;
    const uid = evoModal.uid;
    let res: { ok: boolean; reason?: string; fromSpecies?: string; toSpecies?: string } = { ok: false };
    updateSave((s) => { res = evolveMonInSave(s, uid); });
    if (res.ok && res.fromSpecies && res.toSpecies) {
      audio.evolve();
      setEvoModal({ uid, stage: 'done', fromId: res.fromSpecies, toId: res.toSpecies });
    } else {
      setEvoModal(null);
      showToast(res.reason || '进化条件不足');
    }
  };

  const promoteFromBox = (uid: string) => {
    updateSave((s) => {
      const idx = s.box.findIndex((m) => m.uid === uid);
      if (idx < 0) return;
      const [mon] = s.box.splice(idx, 1);
      if (s.party.length < 6) {
        s.party.push(mon);
        showToast(`${monDisplayName(mon)} 已调入随行小队！`);
      } else {
        const replaced = s.party[5];
        s.party[5] = mon;
        s.box.push(replaced);
        s.activeTeamUids = s.activeTeamUids.filter((u) => u !== replaced.uid);
        showToast(`${monDisplayName(mon)} 与队尾 ${monDisplayName(replaced)} 互换位置！`);
      }
    });
    audio.click();
  };

  const releaseFromBox = (uid: string) => {
    updateSave((s) => {
      const idx = s.box.findIndex((m) => m.uid === uid);
      if (idx < 0) return;
      const m = s.box[idx];
      const g = 40 + m.level * 12;
      s.box.splice(idx, 1);
      s.gold += g;
      showToast(`将 ${monDisplayName(m)} 放归自然栖息地，它留下的星晶换得了 +${g} 金币。`);
    });
    audio.coin();
  };

  // ---------------- 战斗发起与结算 ----------------
  const launchBattleNow = useCallback((spec: TTrainerSpec, kind: BattleKind, skipIntro = false) => {
    const s = saveRef.current;
    if (s.party.length === 0) { showToast('出战小队为空！请先去野外收服伙伴。'); return false; }
    updateSave((st) => { healAllParty(st); }); // 所有正式挑战前营地魔力泉自动洗礼满状态
    const fresh = saveRef.current;
    const uids = teamEffectiveUids(fresh);
    const playerMons = fresh.party.filter((m) => uids.includes(m.uid));
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e7)) >>> 0;
    const b = createTBattle({
      playerMons,
      enemyTeam: spec.team,
      trainerName: spec.name,
      trainerSpeaker: spec.speaker,
      bg: spec.bg,
      fieldRule: spec.fieldRule,
      fieldRuleDesc: spec.fieldRuleDesc,
      seed,
      potions: fresh.items.potion || 0,
    });
    activeBattleCfgRef.current = { spec, kind };
    battleRef.current = b;
    setSettleNote(null);
    setBattle({ ...b });
    setBattleId((id) => id + 1);
    audio.unlock();
    if (!skipIntro && spec.intro && spec.intro.length > 0) {
      openStory(`${spec.title} · 赛前对话`, spec.intro, undefined);
    }
    return true;
  }, [audio, openStory, showToast, updateSave]);

  const isGymUnlocked = (gymId: string, s: TSave): { ok: boolean; reason: string } => {
    if (gymId === 'gym_roxy') return s.stats.caught >= 1 ? { ok: true, reason: '' } : { ok: false, reason: '需要先在野外收服至少 1 只野生魔物' };
    if (gymId === 'gym_maple') return s.rivalWon ? { ok: true, reason: '' } : { ok: false, reason: '需要先战胜宿敌桐人' };
    if (gymId === 'gym_megumin') return s.badges.includes('b_shield') ? { ok: true, reason: '' } : { ok: false, reason: '需要先获得梅普露的【黑盾徽章】' };
    if (gymId === 'gym_fern') return s.badges.includes('b_fire') ? { ok: true, reason: '' } : { ok: false, reason: '需要先获得惠惠的【红莲徽章】' };
    return { ok: false, reason: '未知道馆' };
  };

  const challengeGym = (gymId: string) => {
    const spec = GYM_LEADERS.find((g) => g.id === gymId);
    if (!spec) return;
    const chk = isGymUnlocked(gymId, saveRef.current);
    if (!chk.ok) { showToast(chk.reason); return; }
    launchBattleNow(spec, 'gym', false);
  };

  const challengeRival = () => {
    if (!saveRef.current.badges.includes('b_water')) { showToast('需要先击败洛琪希取得【潮汐徽章】，桐人才会来与你切磋！'); return; }
    launchBattleNow(RIVAL_TRAINER, 'rival', false);
  };

  const challengeLeague = () => {
    if (!saveRef.current.badges.includes('b_star')) { showToast('需要集齐四枚道馆徽章（圣星徽章为最后一枚）才能报名大师联赛！'); return; }
    const spec = LEAGUE_OPPONENTS[saveRef.current.leagueRound] || LEAGUE_OPPONENTS[0];
    launchBattleNow(spec, 'league', false);
  };

  useEffect(() => {
    if (!battle || battle.phase === 'player') return;
    const key = `${battleId}:${battle.phase}`;
    if (lastSettledKeyRef.current === key) return;
    lastSettledKeyRef.current = key;
    const cfg = activeBattleCfgRef.current;
    if (!cfg) return;
    const won = battle.phase === 'victory';
    let note: { expEach: number; levelUps: number; gold: number; badgeText?: string } | null = null;
    updateSave((s) => {
      s.items.potion = battle.potionsLeft;
      const res = settleBattleForParty(s, battle, cfg.spec.team.map((t) => t.level));
      const enemyMaxLv = Math.max(...cfg.spec.team.map((t) => t.level), 5);
      const backupExp = Math.round((won ? 160 + enemyMaxLv * 30 : 50 + enemyMaxLv * 10) * 0.65);
      for (const pm of s.party) {
        const inTeam = battle.playerTeam.some((tb) => tb.uid.startsWith(pm.uid + '_'));
        if (!inTeam) {
          const r = grantMonExp(pm, backupExp);
          res.levelUps += r.levels;
        }
        if (pm.hp <= 0) pm.hp = Math.max(1, Math.round(monMaxHpOf(pm) * 0.25));
      }
      let badgeText: string | undefined;
      if (won) {
        s.gold += cfg.spec.rewardGold;
        for (const ri of cfg.spec.rewardItems) s.items[ri.id] = (s.items[ri.id] || 0) + ri.qty;
        s.stats.battlesWon += 1;
        if (cfg.kind === 'gym' && cfg.spec.badgeId) {
          const isNew = !s.badges.includes(cfg.spec.badgeId);
          if (isNew) s.badges.push(cfg.spec.badgeId);
          badgeText = isNew ? `获得道馆徽章「${cfg.spec.badgeName}」！` : `再次战胜馆主！技艺更加精纯。`;
        } else if (cfg.kind === 'rival') {
          const isNew = !s.rivalWon;
          s.rivalWon = true;
          badgeText = isNew ? '宿敌桐人败北！磐石要塞梅普露道馆已解锁！' : '再次胜过桐人！默契更进一步。';
        } else if (cfg.kind === 'league') {
          if (s.leagueRound < 2) {
            s.leagueRound += 1;
            badgeText = `晋级成功！下一场：${LEAGUE_OPPONENTS[s.leagueRound].title}`;
          } else {
            s.championships += 1;
            s.leagueRound = 0;
            badgeText = `🏆 加冕星灵大师联赛冠军！奖杯累计 ${s.championships} 座`;
          }
        }
      }
      note = { expEach: res.expEach, levelUps: res.levelUps, gold: won ? cfg.spec.rewardGold : 0, badgeText };
    });
    setSettleNote(note);
    if (won) audio.victory();
  }, [battle, battleId, audio, updateSave]);

  const onBattleContinue = () => {
    const cfg = activeBattleCfgRef.current;
    battleRef.current = null;
    setBattle(null);
    setSettleNote(null);
    setScreen('gyms');
    if (cfg && cfg.spec.winLines && cfg.spec.winLines.length > 0) {
      openStory(`${cfg.spec.name} · 战后致词`, cfg.spec.winLines, undefined);
    }
  };

  const onBattleRetry = () => {
    const cfg = activeBattleCfgRef.current;
    if (!cfg) { battleRef.current = null; setBattle(null); setScreen('camp'); return; }
    updateSave((s) => { healAllParty(s); });
    launchBattleNow(cfg.spec, cfg.kind, true);
  };

  const onBattleCamp = () => {
    updateSave((s) => { healAllParty(s); });
    battleRef.current = null;
    setBattle(null);
    setSettleNote(null);
    setScreen('camp');
  };

  // ---------------- 商店 ----------------
  const buyItem = (itemId: string, qty = 1, customCost?: number) => {
    const it = T_ITEM_MAP[itemId];
    if (!it) return;
    const cost = customCost ?? it.price * qty;
    if (saveRef.current.gold < cost) { showToast(`金币不足（需要 ${cost}G，当前 ${saveRef.current.gold}G）——去野外开宝箱或打道馆赚钱吧！`); return; }
    updateSave((s) => {
      s.gold -= cost;
      s.items[itemId] = (s.items[itemId] || 0) + qty;
    });
    audio.coin();
    showToast(`购买了 ${it.icon} ${it.name} ×${qty}（-${cost}G）`);
  };

  const unlockedMapIds = T_MAPS.filter((m) => m.unlockBadges <= save.badges.length).map((m) => m.id);
  const modalPauseField = guideOpen || !!storyModal || !!evoModal || !!trainResult || !!battle;
  const effTeamSet = new Set(teamEffectiveUids(save));

  // ---------------- 键盘与关闭 ----------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          // 野外无弹窗时把空格留给野外投球处理器；其余情况拦截防穿透到主游戏
          if (!(screenRef.current === 'field' && !guideOpen && !storyModalRef.current && !evoModal && !trainResult && !battleRef.current)) {
            e.stopPropagation();
          }
        }
      }
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        if (guideOpen) { setGuideOpen(false); return; }
        if (storyModalRef.current) { closeStory(true); return; }
        if (evoModal) { setEvoModal(null); return; }
        if (trainResult) { setTrainResult(null); return; }
        if (battleRef.current) { showToast('道馆决斗中请使用结算面板按钮（可免费重赛或回营地整备）'); return; }
        if (screenRef.current === 'field') { leaveField('camp'); return; }
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [guideOpen, evoModal, trainResult, leaveField, closeStory, onClose, showToast]);

  useEffect(() => {
    return () => {
      audio.dispose();
      audioRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (catchBannerTimer.current) window.clearTimeout(catchBannerTimer.current);
    };
  }, [audio]);

  // ---------------- 调试接口（供自动化 QA） ----------------
  useEffect(() => {
    (window as unknown as { __tamerDebug?: unknown }).__tamerDebug = {
      getState: () => {
        const s = JSON.parse(JSON.stringify(saveRef.current)) as TSave;
        const f = fieldRef.current;
        return {
          screen: screenRef.current,
          save: s,
          storyStageNow: storyStageOf(s),
          battle: battleRef.current ? JSON.parse(JSON.stringify(battleRef.current)) : null,
          field: f ? {
            mapId: f.mapId, px: f.px, py: f.py, items: { ...f.items }, selectedBallId: f.selectedBallId,
            totalCaughtHere: f.totalCaughtHere, activeCap: f.activeCap ? { ...f.activeCap } : null,
            monsters: f.monsters.map((w) => ({ id: w.id, speciesId: w.speciesId, level: w.level, hp: w.hp, maxHp: w.maxHp, state: w.state, x: w.x, y: w.y })),
          } : null,
          storyOpen: !!storyModalRef.current,
          evoOpen: !!evoModal,
          trainingOpen: !!trainResult,
          unlockedMapIds: T_MAPS.filter((m) => m.unlockBadges <= s.badges.length).map((m) => m.id),
          activeTeamUids: teamEffectiveUids(s),
        };
      },
      openScreen: (sc: Screen) => {
        if (fieldRef.current && sc !== 'field') leaveField(sc);
        else setScreen(sc);
      },
      chooseStarter: (id: string) => chooseStarter(id),
      closeStory: () => closeStory(true),
      openField: (mapId: string, force = true) => openField(mapId, force),
      selectBall: (itemId: string) => {
        const f = fieldRef.current;
        if (f && T_ITEM_MAP[itemId]?.kind === 'ball') { f.selectedBallId = itemId; setUiTick((t) => t + 1); return true; }
        return false;
      },
      fieldOp: (op: string, arg?: { speciesId?: string; targetId?: string; itemId?: string; seconds?: number }) => {
        const f = fieldRef.current;
        if (!f) return { ok: false, reason: '不在野外' };
        if (op === 'teleportNear') {
          const w = f.monsters.find((m) => m.id === arg?.targetId)
            || (arg?.speciesId ? f.monsters.find((m) => m.speciesId === arg.speciesId) : undefined)
            || f.monsters[0];
          if (!w) return { ok: false, reason: '场上没有野生魔物' };
          f.px = Math.max(50, Math.min(FIELD_W - 50, w.x - 85));
          f.py = Math.max(50, Math.min(FIELD_H - 50, w.y + 35));
          setFieldMove(f, 0, 0);
          setFieldAim(f, w.x, w.y, true);
          f.throwCd = 0; f.partnerCd = 0;
          setUiTick((t) => t + 1);
          return { ok: true, wild: { id: w.id, speciesId: w.speciesId, level: w.level, hp: w.hp, maxHp: w.maxHp, state: w.state, prob: computeCatchProb(w.speciesId, w.hp, w.maxHp, f.selectedBallId, f.partnerElem, w.state) } };
        }
        if (op === 'attack') { const r = fieldPartnerAttack(f); drainFieldNow(f); return r; }
        if (op === 'throw') { const r = fieldThrowBall(f, arg?.itemId || f.selectedBallId); drainFieldNow(f); return r; }
        if (op === 'food') { const r = fieldUseAssist(f, 'food'); drainFieldNow(f); return r; }
        if (op === 'spray') { const r = fieldUseAssist(f, 'spray'); drainFieldNow(f); return r; }
        if (op === 'step') { advanceField(f, Number(arg?.seconds || 1)); drainFieldNow(f); return { ok: true }; }
        return { ok: false, reason: '未知野外指令' };
      },
      stepField: (sec: number) => {
        const f = fieldRef.current;
        if (!f) return { ok: false };
        advanceField(f, sec);
        drainFieldNow(f);
        return { ok: true, totalCaughtHere: f.totalCaughtHere, items: { ...f.items }, activeCap: f.activeCap ? { ...f.activeCap } : null };
      },
      startBattle: (kind: BattleKind, id?: string) => {
        let spec: TTrainerSpec | undefined;
        if (kind === 'gym') spec = GYM_LEADERS.find((g) => g.id === id) || GYM_LEADERS[0];
        else if (kind === 'rival') spec = RIVAL_TRAINER;
        else spec = LEAGUE_OPPONENTS.find((l) => l.id === id) || LEAGUE_OPPONENTS[saveRef.current.leagueRound] || LEAGUE_OPPONENTS[0];
        if (!spec) return false;
        if (kind === 'league') updateSave((s) => { s.leagueRound = LEAGUE_OPPONENTS.findIndex((l) => l.id === spec!.id); if (s.leagueRound < 0) s.leagueRound = 0; });
        return launchBattleNow(spec, kind, true);
      },
      battleAction: (a: TBattleAction | { type: string }) => {
        if (!battleRef.current) return { ok: false };
        if (a.type !== 'noop') applyTAction(battleRef.current, a as TBattleAction);
        setBattle({ ...battleRef.current });
        return { ok: true, phase: battleRef.current.phase, turn: battleRef.current.turn };
      },
      autoBattle: (maxTurns = 90) => {
        if (!battleRef.current) return null;
        simulateTBattle(battleRef.current, maxTurns);
        setBattle({ ...battleRef.current });
        return { phase: battleRef.current.phase, turn: battleRef.current.turn };
      },
      autoBestTeam: () => autoBestTeam(),
      trainCamp: (n = 1) => {
        const results: { levelsGained: number; goldGained: number }[] = [];
        for (let i = 0; i < n; i++) {
          updateSave((st) => {
            const r = runCampTraining(st, 4 + st.badges.length * 4);
            results.push({ levelsGained: r.levelsGained, goldGained: r.goldGained });
          });
        }
        return results;
      },
      giveGold: (n: number) => { updateSave((s) => { s.gold += n; }); },
      giveItems: (obj: Record<string, number>) => { updateSave((s) => { for (const [k, v] of Object.entries(obj)) s.items[k] = (s.items[k] || 0) + v; }); },
      grantLevels: (count: number) => {
        updateSave((s) => { for (const m of s.party) { for (let i = 0; i < count; i++) grantMonExp(m, expNeeded(m.level)); } healAllParty(s); });
      },
      healParty: () => { updateSave((s) => healAllParty(s)); },
      addTestBoxMon: (spId: string, lv = 5) => { updateSave((s) => { s.box.push(createMon(spId, lv)); }); },
      addTestPartyMon: (spId: string, lv = 5) => { updateSave((s) => { s.party.push(createMon(spId, lv)); }); },
      hurtParty: (ratio: number) => {
        updateSave((s) => { for (const m of s.party) m.hp = Math.max(1, Math.round(monMaxHpOf(m) * ratio)); });
      },
      resetSave: () => {
        const fresh = wipeSave();
        saveRef.current = fresh; setSave(fresh); persistSave(fresh);
        battleRef.current = null; setBattle(null);
        fieldRef.current = null; setField(null);
        setScreen('hub'); setEvoModal(null); setTrainResult(null);
        openStory('序章 · 星门裂隙与最初的契约', STORY_PROLOGUE, undefined);
        prologueShownRef.current = true;
      },
      storyStageOf: () => storyStageOf(saveRef.current),
      catchProbOf: (speciesId: string, hp: number, maxHp: number, itemId: string) => computeCatchProb(speciesId, hp, maxHp, itemId, 'fire', 'wander'),
      closeTamer: () => onClose(),
    };
    return () => { delete (window as unknown as { __tamerDebug?: unknown }).__tamerDebug; };
  });

  // ================= 渲染 =================
  const renderStoryModal = () => storyModal && (
    <div className="t-mask" data-testid="t-story-modal" onClick={() => closeStory(true)}>
      <div className="t-modal" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: 2.5, color: '#5eead4', fontWeight: 900 }}>STORY · 星灵物语</div>
            <h3 style={{ margin: '4px 0 0', fontSize: 22, color: '#fde047' }}>{storyModal.title}</h3>
          </div>
          <span className="t-chip">剧情对话 {storyModal.lines.length} 段</span>
        </div>
        <div data-testid="t-story-lines">
          {storyModal.lines.map((l, idx) => {
            const meta = SPEAKER_META[l.speaker];
            return (
              <div key={idx} className="t-dialog" style={{ borderLeftColor: meta?.color || '#34d399' }}>
                {speakerIcon(l.speaker)}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 900, color: meta?.color || '#6ee7b7', marginBottom: 3 }}>{meta?.name || '旅人旁白'}</div>
                  <div style={{ fontSize: 13.5, lineHeight: 1.7, color: '#f0fdfa' }}>{l.text}</div>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
          <button className="t-btn ghost" onClick={() => closeStory(true)} data-testid="t-story-skip">跳过剧情 ▶▶</button>
          <button className="t-btn primary" onClick={() => closeStory(true)} data-testid="t-story-next">继续 <ChevronRight size={14} /></button>
        </div>
      </div>
    </div>
  );

  const renderStarterCards = () => (
    <div className="t-cards-3" data-testid="starter-picker">
      {STARTER_CHOICES.map((sc) => {
        const sp = SPECIES_MAP[sc.speciesId];
        const tm = TELEM_MAP[sp.elem];
        return (
          <div key={sc.speciesId} className="t-card" style={{ alignItems: 'center', textAlign: 'center', borderColor: tm.color + '66' }} data-testid={`starter-card-${sc.speciesId}`}>
            <img src={assetUrl(sp.art)} alt={sp.name} className="t-mon-circle" style={{ width: 118, height: 118, borderColor: tm.color }} />
            <h4 style={{ fontSize: 19 }}>{sp.name}</h4>
            <span className="t-pill" style={{ background: tm.color + '2a', color: tm.color }}>{tm.icon} {tm.name}属性</span>
            <p>{sc.desc}</p>
            <p style={{ fontSize: 11.5, color: '#fde68a' }}>技能：{sp.skills.map((k) => TSKILLS[k]?.name).filter(Boolean).join(' / ')}</p>
            <button className="t-btn primary" onClick={() => chooseStarter(sc.speciesId)} data-testid={`starter-pick-${sc.speciesId}`} style={{ marginTop: 'auto', width: '100%' }}>
              <Sparkles size={14} /> 选择 {sp.name} 缔结契约
            </button>
          </div>
        );
      })}
    </div>
  );

  const goQuest = (target: Screen | 'starter') => {
    audio.click();
    if (target === 'starter') { setScreen('hub'); setTimeout(() => { const el = document.querySelector('[data-testid="starter-picker"]'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); return; }
    if (target === 'field') { if (saveRef.current.party.length === 0) { setScreen('hub'); showToast('先挑选初始伙伴再出发！'); } else openField(saveRef.current.currentMapId || 'forest'); return; }
    setScreen(target);
  };

  const renderHub = () => {
    const stage = storyStageOf(save);
    const q = STORY_QUESTS[stage] || STORY_QUESTS[8];
    const lead = activePartner();
    const unlockedCount = save.dexCaught.length;
    return (
      <div data-testid="t-hub-screen">
        <div className="t-hero">
          <div className="t-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/tm_key.jpg')})` }} />
          <div className="t-hero-shade" />
          <div className="t-hero-in">
            <div style={{ fontSize: 12, letterSpacing: 3, color: '#5eead4', fontWeight: 900 }}>GRIMOIRE SPECIAL · 宝可梦 × 幻兽帕鲁 × 魔女之旅</div>
            <h1 className="t-hero-title">星灵封印录</h1>
            <div style={{ color: '#d1fae5', fontSize: 13.5, lineHeight: 1.7, maxWidth: 500 }}>
              星门裂隙开启，异世界魔物涌入翡翠幻林。与伊蕾娜、芙莉莲一起掷出契约水晶球：压血、催眠、投喂点心——收服属于你的魔物伙伴，进化完全体，踢馆四大道馆，登顶芙莉莲坐镇的大师联赛！
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
              {save.starterChosen ? (
                <>
                  <button className="t-btn primary" onClick={() => openField('forest')} data-testid="hub-go-field"><MapPin size={15} /> 进入翡翠幻林抓宠</button>
                  <button className="t-btn gold" onClick={() => setScreen('gyms')} data-testid="hub-go-gyms"><Swords size={15} /> 道馆与大师联赛</button>
                  <button className="t-btn ghost" onClick={() => setScreen('camp')} data-testid="hub-go-camp"><Tent size={15} /> 营地与养成</button>
                </>
              ) : (
                <button className="t-btn primary" onClick={() => { closeStory(false); }} data-testid="hub-start-choose">查看下方初始三选一</button>
              )}
            </div>
          </div>
        </div>

        <div className="t-quest-banner" data-testid="t-quest-banner">
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: '#5eead4', letterSpacing: 2 }}>CURRENT QUEST · 主线第 {Math.min(8, stage) + 1} 幕 {stage === 8 ? '（自由大师篇）' : ''}</div>
            <h3 data-testid="t-quest-title">{q.title}</h3>
            <div style={{ fontSize: 12.5, color: '#d1fae5', lineHeight: 1.6 }}>{q.desc}</div>
          </div>
          <button className="t-btn gold" onClick={() => goQuest(q.target)} data-testid="t-story-go"><ChevronRight size={15} /> {q.cta}</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10, marginBottom: 18 }}>
          {[
            { label: '累计收服魔物', val: `${save.stats.caught}`, sub: `含逃脱失败 ${save.stats.escapes} 次`, color: '#5eead4' },
            { label: '星灵图鉴点亮', val: `${unlockedCount} / ${SPECIES.length}`, sub: save.dexSeen.length > unlockedCount ? `已目击 ${save.dexSeen.length} 种` : '收服或进化点亮', color: '#38bdf8' },
            { label: '道馆徽章', val: `${save.badges.length} / 4`, sub: save.badges.length >= 4 ? '联赛资格已解锁' : '集齐四枚挑战冠军', color: '#fde047' },
            { label: '大师联赛冠军', val: `${save.championships}`, sub: save.championships > 0 ? '传奇契约师' : '冠军盟主：芙莉莲', color: '#f472b6' },
            { label: '进化次数 / 对战胜利', val: `${save.stats.evolutions} / ${save.stats.battlesWon}`, sub: `闪光异色 ${save.stats.shinyCaught} 只`, color: '#c084fc' },
          ].map((c, i) => (
            <div key={i} className="t-card" style={{ padding: 11 }}>
              <div className="t-muted" style={{ fontSize: 11.5 }}>{c.label}</div>
              <div style={{ fontSize: 24, fontWeight: 900, color: c.color }}>{c.val}</div>
              <div style={{ fontSize: 10.5, color: '#99f6e4' }}>{c.sub}</div>
            </div>
          ))}
        </div>

        {!save.starterChosen ? (
          <>
            <div className="t-sec-head">
              <h2 className="t-h2"><small>CHOOSE YOUR FIRST PARTNER</small>初始伙伴三选一</h2>
              <span className="t-chip gold">选择后赠送普通封印球 ×8</span>
            </div>
            {renderStarterCards()}
          </>
        ) : (
          <>
            <div className="t-sec-head" style={{ marginTop: 4 }}>
              <h2 className="t-h2"><small>STAR PARTNERS</small>我的星灵伙伴（{save.party.length}/6 随行 · {save.box.length} 仓库）</h2>
              <button className="t-btn sm ghost" onClick={() => setScreen('camp')} data-testid="hub-more-party">管理全部伙伴与进化 <ChevronRight size={13} /></button>
            </div>
            <div className="t-cards-3" style={{ marginBottom: 20 }}>
              {save.party.slice(0, 3).map((m) => {
                const sp = SPECIES_MAP[m.speciesId];
                const tm = TELEM_MAP[sp.elem];
                return (
                  <div key={m.uid} className="t-card" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <img src={assetUrl(sp.art)} alt={sp.name} className="t-mon-circle" style={{ width: 72, height: 72, borderColor: tm.color }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4>{monDisplayName(m)} {m.uid === lead?.uid && <span className="t-pill" style={{ background: 'rgba(250,204,21,0.2)', color: '#fde047' }}>野外跟随</span>}</h4>
                      <div style={{ fontSize: 11.5, color: '#a7f3d0' }}>Lv.{m.level} · {tm.icon} {tm.name}</div>
                      <div className="t-bar hp" style={{ marginTop: 5 }}><i style={{ width: `${Math.max(0, (m.hp / monMaxHpOf(m)) * 100)}%` }} /></div>
                      <div style={{ fontSize: 11, color: '#99f6e4', marginTop: 3 }}>HP {m.hp}/{monMaxHpOf(m)} {effTeamSet.has(m.uid) ? '· 道馆出战队' : ''}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="t-sec-head" style={{ marginTop: 10 }}>
          <h2 className="t-h2"><small>FOUR PILLARS OF GAMEPLAY</small>四大核心玩法</h2>
        </div>
        <div className="t-cards-4">
          <div className="t-card clickable" onClick={() => goQuest('field')}>
            <span style={{ fontSize: 26 }}>🔮</span>
            <h4>俯视角实时捕捉</h4>
            <p>自由走位追击 4 大生态栖息地！伙伴协战手下留情留 1 HP，睡眠 ×1.85、点心开心 ×1.55、麻痹 ×1.35 与三种封印球倍率叠乘，头顶实时公开捕获概率，3 次摇晃悬念拉满！</p>
            <span className="t-chip" style={{ alignSelf: 'flex-start' }}>8% 稀有闪光异色 ✦</span>
          </div>
          <div className="t-card clickable" onClick={() => setScreen('camp')}>
            <span style={{ fontSize: 26 }}>💎</span>
            <h4>三段进化与营地训练</h4>
            <p>火蜥→炎刃龙→炼狱赤龙王、风铃雀→疾风隼→苍穹风暴凰、森甲龟→厚甲陆龟→世界树玄龟、影电幼狼→雷霆狼王→永夜雷麒麟，4 条完整三段进化链 + 16 只独立立绘魔物！</p>
            <span className="t-chip" style={{ alignSelf: 'flex-start' }}>免费训练场 · 不耗伤药</span>
          </div>
          <div className="t-card clickable" onClick={() => setScreen('gyms')}>
            <span style={{ fontSize: 26 }}>🏆</span>
            <h4>属性克制 3v3 与道馆</h4>
            <p>9 属性克制矩阵（1.5~1.6 倍克制与 0.65 倍抵抗）、3 格能量超杀立绘特写、催眠孢子控场（醒来抗睡）、护盾与换人博弈！洛琪希/梅普露/惠惠/菲伦各带专属场地规则，芙莉莲坐镇冠军决赛。</p>
            <span className="t-chip" style={{ alignSelf: 'flex-start' }}>宝箱怪 × 芙莉莲经典梗</span>
          </div>
          <div className="t-card clickable" onClick={() => setScreen('dex')}>
            <span style={{ fontSize: 26 }}>📖</span>
            <h4>图鉴收集与大师卫冕</h4>
            <p>20 张定制立绘魔物图鉴，未捕获显示剪影与出没线索；9×9 属性克制表随时查阅。通关主线后解锁自由大师模式，收服秘境传说「月冕星龙」，无限卫冕联赛冠军。</p>
            <span className="t-chip" style={{ alignSelf: 'flex-start' }}>本地存档自动保存</span>
          </div>
        </div>
      </div>
    );
  };

  const renderCamp = () => {
    const s = save;
    return (
      <div data-testid="t-camp-screen">
        <div className="t-sec-head">
          <h2 className="t-h2"><small>STARLIGHT CAMP · 魔物庭院</small>契约师营地 · 治疗 / 训练 / 进化 / 仓库</h2>
          <button className="t-btn gold" onClick={() => { updateSave((st) => healAllParty(st)); audio.heal(); showToast('营地星辉温泉洗涤完毕：全队伙伴 HP 已免费回满！'); }} data-testid="camp-heal-btn">
            <Heart size={14} /> 温泉免费全员满血
          </button>
        </div>

        <div className="t-cards-3" style={{ marginBottom: 18 }}>
          <div className="t-card" style={{ borderColor: 'rgba(52,211,153,0.55)' }}>
            <h4><Zap size={16} style={{ verticalAlign: '-3px', marginRight: 5, color: '#5eead4' }} />星灵陪练训练场</h4>
            <p>不消耗背包里的伤药和封印球，模拟陪练魔物给全队刷经验！训练结束自动全员满状态——推道馆前卡关就来这里练几级。</p>
            {lastTrainSummary && <p style={{ color: '#fde047' }} data-testid="camp-last-train">{lastTrainSummary}</p>}
            <button className="t-btn primary" onClick={doCampTrain} data-testid="camp-train-btn">开始一轮团队特训（免费）</button>
          </div>
          <div className="t-card">
            <h4><Users size={16} style={{ verticalAlign: '-3px', marginRight: 5, color: '#38bdf8' }} />3 人出战小队配置</h4>
            <p>道馆、劲敌与联赛均为 <strong>3v3 轮换战</strong>。当前已选出 <strong style={{ color: '#fde047' }}>{teamEffectiveUids(s).length} / 3</strong> 席出战伙伴（未手动勾选时默认前 3 只随行）。</p>
            <p>「野外跟随首发」决定了谁跟在你身后协战压血，以及<strong>元素共鸣球</strong>与哪种属性共鸣（同属性魔物捕获率 ×2.4）！</p>
            <div style={{ fontSize: 12, color: '#fde047' }}>进化星石库存：💎 × {s.items.stone || 0}（道馆/宝箱/商店可得）</div>
            <button className="t-btn sm primary" onClick={() => { autoBestTeam(); audio.click(); showToast('已按等级、属性与进化形态自动编排最强的 3 人出战队！'); }} data-testid="team-auto-best" style={{ alignSelf: 'flex-start', marginTop: 4 }}>✦ 一键编排最强 3 人</button>
          </div>
          <div className="t-card">
            <h4><ShoppingBag size={16} style={{ verticalAlign: '-3px', marginRight: 5, color: '#fde047' }} />补给与外出</h4>
            <p>魔物伤药 ×{s.items.potion || 0} · 蜂蜜点心 ×{s.items.food || 0} · 麻痹喷雾 ×{s.items.spray || 0} · 总球数 {totalBalls(s)}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
              <button className="t-btn sm primary" onClick={() => openField('forest')} data-testid="camp-go-field">去野外抓宠</button>
              <button className="t-btn sm gold" onClick={() => setScreen('shop')}>去商店补给</button>
              <button className="t-btn sm ghost" onClick={() => setScreen('gyms')}>去道馆</button>
            </div>
          </div>
        </div>

        <div className="t-sec-head">
          <h3 style={{ margin: 0, fontSize: 18, color: '#f0fdfa' }}>随行小队（{s.party.length}/6）· 勾选最多 3 只作为道馆出战阵容</h3>
        </div>
        {s.party.length === 0 ? (
          <div className="t-card" style={{ marginBottom: 20 }}>
            <p>你还没有魔物伙伴。去「星灵主页」挑选初始伙伴吧！</p>
            <button className="t-btn primary" onClick={() => setScreen('hub')} data-testid="camp-empty-to-starter">去挑选初始伙伴</button>
          </div>
        ) : (
          <div className="t-cards-auto" style={{ marginBottom: 24 }}>
            {s.party.map((m) => {
              const sp = SPECIES_MAP[m.speciesId];
              const tm = TELEM_MAP[sp.elem];
              const mx = monMaxHpOf(m);
              const inTeam = effTeamSet.has(m.uid);
              const evoChk = canEvolveMon(s, m);
              const evoTarget = sp.evolveTo ? SPECIES_MAP[sp.evolveTo] : null;
              return (
                <div key={m.uid} className="t-card" style={{ borderColor: inTeam ? '#fde047' : 'rgba(110,231,183,0.28)' }} data-testid={`party-card-${m.uid}`}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <img src={assetUrl(sp.art)} alt={sp.name} className="t-mon-circle" style={{ width: 66, height: 66, borderColor: tm.color }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h4 style={{ fontSize: 15 }}>{monDisplayName(m)}</h4>
                      <div style={{ fontSize: 11.5, color: '#a7f3d0' }}>Lv.{m.level} · {tm.icon} {tm.name}{m.friendship >= 40 ? ' · ❤亲密' : ''}</div>
                      <div className="t-bar hp" style={{ marginTop: 4 }}><i style={{ width: `${Math.max(0, (m.hp / mx) * 100)}%` }} /></div>
                      <div style={{ fontSize: 10.5, color: '#99f6e4', marginTop: 2 }}>HP {m.hp}/{mx} · EXP {m.exp}/{expNeeded(m.level)}</div>
                    </div>
                  </div>
                  <div className="t-bar exp"><i style={{ width: `${Math.min(100, (m.exp / expNeeded(m.level)) * 100)}%` }} /></div>
                  <div style={{ fontSize: 11, color: '#99f6e4' }}>
                    攻 {monStats(m.speciesId, m.level, m.shiny).atk} · 防 {monStats(m.speciesId, m.level, m.shiny).def} · 速 {monStats(m.speciesId, m.level, m.shiny).spd}
                  </div>
                  <div style={{ fontSize: 11, color: '#fde68a' }}>
                    招式：{sp.skills.map((k) => TSKILLS[k]?.name).filter(Boolean).join('、')}
                  </div>
                  {evoTarget ? (
                    <div style={{ fontSize: 11, color: evoChk.ok ? '#5eead4' : '#93c5fd' }}>
                      {evoChk.ok ? `✨ 可进化为「${evoTarget.name}」${evoChk.needStone ? '（耗 1 星石）' : ''}！` : `进化预告：${evoTarget.name}（${evoChk.reason}）`}
                    </div>
                  ) : (
                    <div style={{ fontSize: 11, color: '#fde047' }}>✦ 已达最高形态 / 传说神兽</div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 'auto' }}>
                    <button className={`t-btn sm ${inTeam ? 'gold' : 'ghost'}`} onClick={() => toggleActiveTeam(m.uid)} data-testid={`team-pick-${m.uid}`}>
                      {inTeam ? <><Check size={12} /> 出战队中</> : '加入 3 人出战队'}
                    </button>
                    <button className={`t-btn sm ${m.uid === s.activeMonUid ? 'primary' : 'ghost'}`} onClick={() => { updateSave((st) => { st.activeMonUid = m.uid; }); showToast(`野外跟随首发已切换为 ${monDisplayName(m)}`); }} data-testid={`lead-${m.uid}`}>
                      {m.uid === s.activeMonUid ? '★ 野外跟随中' : '设为野外跟随'}
                    </button>
                    <button className="t-btn sm ghost" onClick={() => givePotionToMon(m.uid)} disabled={(s.items.potion || 0) <= 0} data-testid={`party-potion-${m.uid}`}>
                      <Heart size={12} /> 伤药 ×{s.items.potion || 0}
                    </button>
                    <button className={`t-btn sm ${evoChk.ok ? 'primary' : 'ghost'}`} onClick={() => requestEvolve(m.uid)} data-testid={`evolve-${m.uid}`}>
                      <ArrowUpCircle size={12} /> 进化
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="t-sec-head">
          <h3 style={{ margin: 0, fontSize: 18, color: '#f0fdfa' }}>星灵仓库（{s.box.length}）· 满 6 只后新捕获的魔物自动入库</h3>
        </div>
        {s.box.length === 0 ? (
          <p className="t-muted">仓库空空如也。继续去野外捕捉更多魔物，把图鉴集满吧！</p>
        ) : (
          <div className="t-cards-auto">
            {s.box.map((m) => {
              const sp = SPECIES_MAP[m.speciesId];
              return (
                <div key={m.uid} className="t-card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }} data-testid={`box-card-${m.uid}`}>
                  <img src={assetUrl(sp.art)} alt={sp.name} className="t-mon-circle" style={{ width: 54, height: 54, borderColor: TELEM_MAP[sp.elem].color }} />
                  <div style={{ flex: 1, minWidth: 120 }}>
                    <h4 style={{ fontSize: 14 }}>{monDisplayName(m)}</h4>
                    <div style={{ fontSize: 11.5, color: '#99f6e4' }}>Lv.{m.level} · {TELEM_MAP[sp.elem].name}</div>
                  </div>
                  <button className="t-btn sm primary" onClick={() => promoteFromBox(m.uid)} data-testid={`box-promote-${m.uid}`}>调入小队</button>
                  <button className="t-btn sm ghost" onClick={() => releaseFromBox(m.uid)} data-testid={`box-release-${m.uid}`}>放归 +{40 + m.level * 12}G</button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderGyms = () => {
    const s = save;
    const leagueSpec = LEAGUE_OPPONENTS[s.leagueRound] || LEAGUE_OPPONENTS[0];
    const badgesMeta = [
      { id: 'b_water', name: '潮汐徽章', color: '#38bdf8', icon: '💧' },
      { id: 'b_shield', name: '黑盾徽章', color: '#c084fc', icon: '🛡️' },
      { id: 'b_fire', name: '红莲徽章', color: '#ef4444', icon: '🔥' },
      { id: 'b_star', name: '圣星徽章', color: '#facc15', icon: '⭐' },
    ];
    const gymOrder = ['gym_roxy', 'gym_maple', 'gym_megumin', 'gym_fern'];

    const renderTrainerCard = (spec: TTrainerSpec, kind: BattleKind) => {
      const chk = kind === 'gym'
        ? isGymUnlocked(spec.id, s)
        : s.badges.includes('b_water') ? { ok: true, reason: '' } : { ok: false, reason: '需先获得潮汐徽章（击败洛琪希）' };
      const btnTestId = kind === 'gym' ? `gym-challenge-${spec.id}` : 'rival-challenge';
      const cleared = (kind === 'gym' && spec.badgeId && s.badges.includes(spec.badgeId)) || (kind === 'rival' && s.rivalWon);
      return (
        <div className="t-card" key={spec.id} style={{ borderColor: cleared ? '#fde047' : TELEM_MAP[spec.elemTheme].color + '55' }} data-testid={kind === 'gym' ? `gym-card-${spec.id}` : 'rival-card'}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            {speakerImg(spec.speaker) ? (
              <img src={speakerImg(spec.speaker)} alt={spec.name} style={{ width: 72, height: 72, borderRadius: 14, objectFit: 'cover', border: `2px solid ${spec.badgeColor || TELEM_MAP[spec.elemTheme].color}` }} />
            ) : (
              <div className="t-mon-circle" style={{ width: 72, height: 72, fontSize: 26, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>⚔</div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11.5, color: '#5eead4', fontWeight: 800 }}>{spec.title}</div>
              <h4 style={{ fontSize: 19, marginTop: 2 }}>{spec.name} {cleared && <span className="t-pill" style={{ background: 'rgba(253,224,71,0.2)', color: '#fde047' }}>{kind === 'rival' ? '宿敌已认可' : '已获徽章 ✓'}</span>}</h4>
              {spec.badgeName && <div style={{ fontSize: 12, color: spec.badgeColor || '#fde047', fontWeight: 800 }}>胜利奖励：{spec.badgeName} · {spec.rewardGold}G · 进化星石等</div>}
            </div>
          </div>
          <div style={{ fontSize: 12, color: '#fde68a', background: 'rgba(120,53,15,0.28)', padding: '7px 9px', borderRadius: 7, border: '1px solid rgba(251,191,36,0.2)' }}>
            {spec.fieldRuleDesc || '标准场地：无额外干扰，纯粹考验属性与换人战术！'}
          </div>
          <div style={{ fontSize: 11.5, color: '#a7f3d0' }}>
            出场阵容：{spec.team.map((t) => `${SPECIES_MAP[t.speciesId].name} Lv.${t.level}`).join(' · ')}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 'auto', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: chk.ok ? '#5eead4' : '#fca5a5' }}>{chk.ok ? '✦ 可挑战（赛前营地已自动洗礼满状态）' : `🔒 ${chk.reason}`}</span>
            <button className={`t-btn sm ${chk.ok ? 'primary' : 'ghost'}`} disabled={!chk.ok} onClick={() => (kind === 'gym' ? challengeGym(spec.id) : challengeRival())} data-testid={btnTestId}>
              <Swords size={13} /> {cleared ? '再次切磋' : kind === 'rival' ? '迎战宿敌' : '挑战馆主'}
            </button>
          </div>
        </div>
      );
    };

    return (
      <div data-testid="t-gyms-screen">
        <div className="t-sec-head">
          <h2 className="t-h2"><small>GYMS, RIVAL & STARLIGHT LEAGUE</small>四大道馆 · 宿敌切磋 · 大师联赛</h2>
          <button className="t-btn sm gold" onClick={() => { updateSave((st) => healAllParty(st)); setScreen('camp'); }} data-testid="gyms-to-camp">去营地整备/训练</button>
        </div>

        <div className="t-card" style={{ marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Award size={22} color="#fde047" />
          <strong style={{ fontSize: 14 }}>徽章收藏册：</strong>
          {badgesMeta.map((b) => {
            const has = s.badges.includes(b.id);
            return (
              <span key={b.id} className="t-chip" style={{ opacity: has ? 1 : 0.42, borderColor: has ? b.color : undefined, color: has ? b.color : '#94a3b8' }} data-testid={`badge-${b.id}`}>
                {has ? b.icon : '○'} {b.name}
              </span>
            );
          })}
          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#fde047', fontWeight: 800 }}><Trophy size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />联赛冠军奖杯：{s.championships}</span>
        </div>

        <div className="t-card" style={{ marginBottom: 18, borderColor: 'rgba(245,158,11,0.5)', background: 'linear-gradient(90deg, rgba(120,53,15,0.25), rgba(5,30,44,0.92))' }} data-testid="rival-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 12, color: '#fbbf24', fontWeight: 900 }}>宿敌插曲 · 要塞门前的黑衣双刀客</div>
              <h3 style={{ margin: '4px 0', fontSize: 18 }}>劲敌训练家 · 桐人 {s.rivalWon && <span className="t-chip gold">已战胜 · 可随时重刷赚金币</span>}</h3>
              <p style={{ margin: 0 }}>击败洛琪希拿到潮汐徽章后解锁。桐人的魔物队伍以电与风的速度压制见长——这是通往梅普露道馆的必经之路！</p>
            </div>
            <button className="t-btn gold" disabled={!s.badges.includes('b_water')} onClick={challengeRival} data-testid="rival-challenge">
              <Swords size={15} /> {s.rivalWon ? '与桐人再次切磋' : '接受桐人的挑战'}
            </button>
          </div>
          {!s.badges.includes('b_water') && <div style={{ fontSize: 12, color: '#fca5a5', marginTop: 6 }}>🔒 解锁条件：先击败第一馆主洛琪希取得【潮汐徽章】</div>}
        </div>

        <div className="t-cards-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {gymOrder.map((id) => renderTrainerCard(GYM_LEADERS.find((g) => g.id === id)!, 'gym'))}
        </div>

        <div className="t-hero" style={{ height: 290, marginTop: 22 }} data-testid="league-card">
          <div className="t-hero-bg" style={{ backgroundImage: `url(${assetUrl('art/tm_league.jpg')})` }} />
          <div className="t-hero-shade" />
          <div className="t-hero-in" style={{ maxWidth: 700, padding: '18px 24px' }}>
            <div style={{ fontSize: 12, letterSpacing: 2.5, color: '#fde047', fontWeight: 900 }}>STARLIGHT MASTER LEAGUE · 年度最高殿堂</div>
            <h3 style={{ margin: '4px 0 8px', fontSize: 28, color: '#fff' }}>星辉大师联赛</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10 }}>
              {LEAGUE_OPPONENTS.map((lg, i) => {
                const st = s.championships > 0 || s.leagueRound > i ? '已通过' : s.leagueRound === i && s.badges.includes('b_star') ? '▶ 当前对手' : s.leagueRound === i ? '当前待解锁' : '未解锁';
                return (
                  <div key={lg.id} className="t-chip" style={{ alignSelf: 'flex-start', borderColor: s.leagueRound === i ? '#fde047' : undefined }} data-testid={`league-round-${i}`}>
                    第 {i === 0 ? '一' : i === 1 ? '二' : '三'} 轮 · {lg.title}：{lg.name}（{lg.team.map((t) => SPECIES_MAP[t.speciesId].name).join('/')}） — {st}
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button className="t-btn gold" disabled={!s.badges.includes('b_star')} onClick={challengeLeague} data-testid="league-challenge">
                <Trophy size={15} /> {s.leagueRound === 0 ? '报名八强赛' : s.leagueRound === 1 ? '出战半决赛' : '挑战冠军芙莉莲'}
              </button>
              <span style={{ fontSize: 12, color: '#d1fae5' }}>
                {s.badges.includes('b_star') ? `当前挑战：${leagueSpec.name}（失利不会扣除晋级轮次，可整备后立即重试）` : '🔒 需集齐 4 枚道馆徽章获得参赛资格'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderDex = () => (
    <div data-testid="t-dex-screen">
      <div className="t-sec-head">
        <h2 className="t-h2"><small>STAR SPIRIT CODEX</small>星灵图鉴（已收服 {save.dexCaught.length} / {SPECIES.length}）</h2>
        <div className="t-tabs" style={{ marginBottom: 0 }}>
          <button className={`t-tab ${dexTab === 'species' ? 'active' : ''}`} onClick={() => setDexTab('species')} data-testid="dex-tab-species">魔物图鉴</button>
          <button className={`t-tab ${dexTab === 'chart' ? 'active' : ''}`} onClick={() => setDexTab('chart')} data-testid="dex-tab-chart">9×9 属性克制矩阵</button>
        </div>
      </div>

      {dexTab === 'species' ? (
        <div className="t-cards-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))' }}>
          {SPECIES.map((sp) => {
            const caught = save.dexCaught.includes(sp.id);
            const seen = caught || save.dexSeen.includes(sp.id);
            const tm = TELEM_MAP[sp.elem];
            const st20 = monStats(sp.id, 20, false);
            const evoText = sp.evolveTo
              ? `Lv.${sp.evolveLv || 6} 进化 ${SPECIES_MAP[sp.evolveTo].name}${sp.evolveStone ? '（需星石）' : ''}`
              : sp.stage === 3 ? `进化链：${SPECIES.find((x) => x.evolveTo === sp.id)?.evolveTo ? '' : ''}三段最终形态` : '无进化链 · 独立魔物';
            const chainFrom = SPECIES.filter((x) => x.evolveTo === sp.id).map((x) => x.name).join('');
            return (
              <div key={sp.id} className="t-card" data-testid={`dex-card-${sp.id}`} data-caught={caught ? '1' : '0'} style={{ borderColor: caught ? tm.color + '88' : 'rgba(148,163,184,0.25)', opacity: caught ? 1 : 0.88 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img
                    src={assetUrl(sp.art)}
                    alt={sp.name}
                    className="t-mon-circle"
                    style={{ width: 68, height: 68, filter: caught ? 'none' : 'grayscale(1) brightness(0.38)', borderColor: caught ? tm.color : '#475569' }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 10.5, color: '#94a3b8' }}>No.{String(SPECIES.indexOf(sp) + 1).padStart(2, '0')} · {caught ? '已收服' : seen ? '已目击' : '未收服'} · {sp.rarity === 'legendary' ? '传说' : sp.rarity === 'rare' ? '稀有' : sp.rarity === 'uncommon' ? '精英' : '常见'}</div>
                    <h4 style={{ fontSize: 16 }}>{caught ? sp.name : seen ? `${sp.name}（未收服）` : '？？？'}</h4>
                    <span className="t-pill" style={{ background: tm.color + '25', color: tm.color }}>{tm.icon} {tm.name}</span>
                  </div>
                </div>
                {caught ? (
                  <>
                    <p style={{ color: '#e2f7f0' }}>{sp.desc}</p>
                    <div style={{ fontSize: 11, color: '#99f6e4' }}>Lv.20 参考：HP {st20.maxHp} · 攻 {st20.atk} · 防 {st20.def} · 速 {st20.spd}</div>
                    <div style={{ fontSize: 11, color: '#fde68a' }}>进化：{chainFrom ? `由 ${chainFrom} 进化 → ` : ''}{sp.evolveTo ? `${evoText}` : sp.stage === 3 ? '三段完全体（最高形态）' : '最终独立形态'}</div>
                    <div style={{ fontSize: 11, color: '#93c5fd' }}>超杀：{TSKILLS[sp.ultId]?.name}</div>
                    <p style={{ fontSize: 11, color: '#cbd5e1', fontStyle: 'italic' }}>{sp.lore}</p>
                  </>
                ) : (
                  <>
                    <p>线索：出没于 <strong style={{ color: '#fde047' }}>{sp.habitats.map((h) => T_MAPS.find((m) => m.id === h)?.name).filter(Boolean).join(' / ')}</strong>。前往栖息地压低血线后投掷封印球即可解锁完整档案！</p>
                    {sp.evolveTo && <div style={{ fontSize: 11, color: '#93c5fd' }}>进化线索：{sp.evolveStone ? '消耗进化星石进化' : `达到 Lv.${sp.evolveLv || 6} 等级进化`}为「{SPECIES_MAP[sp.evolveTo].name}」</div>}
                  </>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          <p className="t-muted" style={{ marginBottom: 10 }}>横向查看属性克制表：<strong style={{ color: '#4ade80' }}>绿色 = 效果绝佳（伤害 ×1.5 及以上）</strong>，<strong style={{ color: '#fb7185' }}>红色 = 效果欠佳（伤害 ×0.65~0.8）</strong>，空白为 ×1 普通。行 = 我方技能属性，列 = 敌方魔物属性。</p>
          <div className="t-card" style={{ overflowX: 'auto', padding: 10 }} data-testid="type-chart-table">
            <table style={{ borderCollapse: 'collapse', fontSize: 12, minWidth: 620, width: '100%' }}>
              <thead>
                <tr>
                  <th style={{ padding: 8, textAlign: 'left', color: '#5eead4' }}>技能＼魔物</th>
                  {TELEMS.map((c) => <th key={c.id} style={{ padding: 8, color: c.color, whiteSpace: 'nowrap' }}>{c.icon} {c.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {TELEMS.map((r) => (
                  <tr key={r.id}>
                    <td style={{ padding: 8, fontWeight: 900, color: r.color, whiteSpace: 'nowrap' }}>{r.icon} {r.name}</td>
                    {TELEMS.map((c) => {
                      const v = typeEffect(r.id as TElem, c.id as TElem);
                      const col = v >= 1.3 ? '#4ade80' : v < 1 ? '#fb7185' : '#94a3b8';
                      return <td key={c.id} style={{ padding: 7, textAlign: 'center', color: col, fontWeight: v !== 1 ? 900 : 400 }}>{v === 1 ? '—' : `×${v}`}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  const renderShop = () => (
    <div data-testid="t-shop-screen">
      <div className="t-sec-head">
        <h2 className="t-h2"><small>STARLIGHT SUPPLY SHOP</small>星辉补给商店</h2>
        <span className="t-chip gold" style={{ fontSize: 14 }}><Coins size={14} /> 持有金币：<span data-testid="shop-gold">{save.gold}</span> G</span>
      </div>
      <div className="t-card" style={{ marginBottom: 16, background: 'linear-gradient(90deg, rgba(250,204,21,0.14), rgba(5,30,44,0.92))', borderColor: 'rgba(250,204,21,0.4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h4 style={{ marginBottom: 4 }}>🔮 新人大礼包：普通封印球 ×10（特惠 8 折 480G）</h4>
            <p>一次买齐十颗基础球，去森林畅抓不心疼。也可点下方单个商品自由补货。</p>
          </div>
          <button className="t-btn gold" onClick={() => buyItem('ball_std', 10, 480)} data-testid="shop-buy-pack_std" disabled={save.gold < 480}>购买十连装（480G）</button>
        </div>
      </div>
      <div className="t-cards-auto">
        {T_ITEMS.map((it) => {
          const have = save.items[it.id] || 0;
          return (
            <div key={it.id} className="t-card">
              <div style={{ fontSize: 34 }}>{it.icon}</div>
              <h4>{it.name} <span className="t-chip" style={{ fontSize: 11 }}>拥有 ×{have}</span></h4>
              <p>{it.desc}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                <strong style={{ color: '#fde047', fontSize: 15 }}>{it.price} G</strong>
                <button className="t-btn sm primary" disabled={save.gold < it.price} onClick={() => buyItem(it.id, 1)} data-testid={`shop-buy-${it.id}`}>
                  购买 1 件
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const navTabs: { id: Screen; label: string; icon: React.ReactNode }[] = [
    { id: 'hub', label: '星灵主页', icon: <Home size={13} /> },
    { id: 'gyms', label: '道馆与联赛', icon: <Swords size={13} /> },
    { id: 'camp', label: '营地与进化', icon: <Tent size={13} /> },
    { id: 'dex', label: '图鉴与克制表', icon: <BookOpen size={13} /> },
    { id: 'shop', label: '补给商店', icon: <ShoppingBag size={13} /> },
  ];

  return createPortal(
    <div className="t-root" data-testid="tamer-root" data-screen={screen}>
      <div className="t-top">
        <div className="t-brand" style={{ cursor: 'pointer' }} onClick={() => { if (!battle) { if (screen === 'field') leaveField('hub'); else setScreen('hub'); } }}>
          <div className="t-orb-logo" />
          <div>
            <div className="t-title">星灵封印录</div>
            <div className="t-sub">幻界魔物契约师 · 星辉圣所档案</div>
          </div>
        </div>
        <div className="t-top-right">
          <span className="t-chip gold" title="道馆徽章" data-testid="t-badge-count"><Award size={12} /> 徽章 {save.badges.length}/4</span>
          <span className="t-chip gold" data-testid="t-gold-display"><Coins size={12} /> <span>{save.gold}</span> G</span>
          <span className="t-chip t-hide-sm" title="随行小队 / 封印球总数" data-testid="t-party-count"><Users size={12} /> 伙伴 {save.party.length} · 球 {totalBalls(save)}</span>
          <button className="t-icon-btn" onClick={() => setGuideOpen(true)} title="玩法与操作指南" data-testid="t-help-btn"><HelpCircle size={16} /></button>
          <button className="t-icon-btn" onClick={() => { audio.muted = !audio.muted; setMuted(audio.muted); }} title={muted ? '开启音效' : '静音'} data-testid="t-mute-btn">
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button className="t-icon-btn" onClick={() => {
            if (battle) { showToast('战斗中无法直接关闭特别篇，请先完成或重赛本场战斗'); return; }
            onClose();
          }} title="返回幻界书库主页 (Esc)" data-testid="tamer-close-btn"><X size={18} /></button>
        </div>
      </div>

      {screen === 'field' && field ? (
        <TamerFieldView
          field={field}
          audio={audio}
          onFieldEvents={handleFieldEvents}
          onItemsSync={handleItemsSync}
          onExit={() => leaveField('camp')}
          onSwitchMap={(mid) => openField(mid, false)}
          unlockedMapIds={unlockedMapIds}
          modalPause={modalPauseField}
          catchBanner={catchBanner}
          onCloseCatchBanner={() => setCatchBanner(null)}
        />
      ) : (
        <div className="t-body" data-testid="t-body-scroll">
          <div className="t-tabs" data-testid="t-nav-tabs">
            {navTabs.map((t) => (
              <button
                key={t.id}
                className={`t-tab ${screen === t.id ? 'active' : ''}`}
                onClick={() => { audio.click(); setScreen(t.id); }}
                data-testid={`nav-${t.id}`}
              >
                {t.icon} <span style={{ marginLeft: 4 }}>{t.label}</span>
              </button>
            ))}
            {save.starterChosen && (
              <button className="t-tab" style={{ marginLeft: 'auto', borderColor: '#fde047', color: '#fde047' }} onClick={() => openField(save.currentMapId || 'forest')} data-testid="nav-quick-field">
                <MapPin size={13} /> <span style={{ marginLeft: 4 }}>快速进入野外抓宠</span>
              </button>
            )}
          </div>
          {screen === 'hub' && renderHub()}
          {screen === 'camp' && renderCamp()}
          {screen === 'gyms' && renderGyms()}
          {screen === 'dex' && renderDex()}
          {screen === 'shop' && renderShop()}
        </div>
      )}

      {battle && (
        <TamerBattleView
          battle={battle}
          battleId={battleId}
          settleNote={settleNote}
          loseQuote={activeBattleCfgRef.current?.spec.loseLines?.[0]?.text}
          onAction={(a) => {
            if (!battleRef.current) return;
            if ((a as { type: string }).type !== 'noop') applyTAction(battleRef.current, a);
            setBattle({ ...battleRef.current });
          }}
          onFinishContinue={onBattleContinue}
          onRetry={onBattleRetry}
          onCamp={onBattleCamp}
          audio={audio}
        />
      )}

      {renderStoryModal()}

      {/* 进化预览与进化庆祝 */}
      {evoModal && (() => {
        const m = save.party.find((x) => x.uid === evoModal.uid) || save.box.find((x) => x.uid === evoModal.uid);
        if (!m) return null;
        const curId = evoModal.stage === 'done' ? (evoModal.fromId || m.speciesId) : m.speciesId;
        const fromSp = SPECIES_MAP[curId];
        const toId = evoModal.stage === 'done' ? evoModal.toId : m.speciesId ? canEvolveMon(save, m).nextId : undefined;
        const toSp = toId ? SPECIES_MAP[toId] : undefined;
        if (!fromSp || !toSp) return null;
        const fromSt = monStats(fromSp.id, m.level, m.shiny);
        const toSt = monStats(toSp.id, m.level, m.shiny);
        return (
          <div className="t-mask" onClick={() => setEvoModal(null)} data-testid="t-evo-modal">
            <div className="t-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ marginTop: 0, color: '#fde047', fontSize: 24 }}>{evoModal.stage === 'done' ? `✦ 进化成功！${fromSp.name} → ${toSp.name}` : '星辉进化仪式'}</h3>
              {evoModal.stage === 'done' && (
                <div style={{ color: '#5eead4', fontWeight: 800, fontSize: 13, marginBottom: 10 }} data-testid="t-evo-success">
                  进化之光洗礼全身：HP 与全属性飞跃提升，已恢复满状态！图鉴「{toSp.name}」已点亮。
                </div>
              )}
              <div className="t-evo-stage" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-around', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ position: 'absolute' }} className="t-evo-rays" />
                <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
                  <img src={assetUrl(fromSp.art)} alt={fromSp.name} style={{ width: 150, height: 150, borderRadius: 20, objectFit: 'cover', border: '3px solid rgba(110,231,183,0.5)' }} />
                  <div style={{ fontWeight: 900, marginTop: 6 }}>{fromSp.name}</div>
                  <div style={{ fontSize: 11, color: '#99f6e4' }}>HP {fromSt.maxHp} · 攻 {fromSt.atk} · 防 {fromSt.def}</div>
                </div>
                <div style={{ position: 'relative', zIndex: 2, fontSize: 36, color: '#fde047' }}>➜</div>
                <div style={{ position: 'relative', zIndex: 2, textAlign: 'center' }}>
                  <img src={assetUrl(toSp.art)} alt={toSp.name} style={{ width: 170, height: 170, borderRadius: 20, objectFit: 'cover', border: '3px solid #fde047', boxShadow: '0 0 30px rgba(253,224,71,0.5)' }} />
                  <div style={{ fontWeight: 900, marginTop: 6, color: '#fde047' }}>{toSp.name}</div>
                  <div style={{ fontSize: 11, color: '#fde68a' }}>HP {toSt.maxHp} · 攻 {toSt.atk} · 防 {toSt.def}</div>
                </div>
              </div>
              <p className="t-muted" style={{ marginTop: 12 }}>{toSp.desc}</p>
              <p style={{ fontSize: 12, color: '#fde68a' }}>新技能池：{toSp.skills.map((k) => TSKILLS[k]?.name).filter(Boolean).join(' · ')}</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 12 }}>
                {evoModal.stage === 'preview' ? (
                  <>
                    <button className="t-btn ghost" onClick={() => setEvoModal(null)} data-testid="evo-cancel-btn">再想想</button>
                    <button className="t-btn gold" onClick={confirmEvolve} data-testid="evo-confirm-btn"><Sparkles size={14} /> 立即进化！</button>
                  </>
                ) : (
                  <button className="t-btn primary" onClick={() => setEvoModal(null)} data-testid="evo-close-btn">迎接新形态</button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 营地训练结果 */}
      {trainResult && (
        <div className="t-mask" onClick={() => setTrainResult(null)} data-testid="training-result-modal">
          <div className="t-modal" style={{ maxWidth: 520, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div style={{ fontSize: 38 }}>🏋️✨</div>
            <h3 style={{ color: '#fde047', fontSize: 24, margin: '6px 0' }}>团队特训完成！（第 {trainResult.times} 轮）</h3>
            <p style={{ color: '#d1fae5' }}>陪练魔物等级 Lv.{trainResult.enemyLv} · {trainResult.won ? '陪练胜利！' : '顽强切磋完成'}，营地温泉已自动把全队恢复满状态！</p>
            <div className="t-cards-3" style={{ margin: '14px 0' }}>
              <div className="t-card" style={{ padding: 10 }}><div className="t-muted">全队合计升级</div><strong style={{ fontSize: 22, color: '#5eead4' }}>{trainResult.levelsGained} 级</strong></div>
              <div className="t-card" style={{ padding: 10 }}><div className="t-muted">金币补贴</div><strong style={{ fontSize: 22, color: '#fde047' }}>+{trainResult.goldGained}G</strong></div>
              <div className="t-card" style={{ padding: 10 }}><div className="t-muted">最高伙伴等级</div><strong style={{ fontSize: 22, color: '#fff' }}>Lv.{Math.max(...save.party.map((m) => m.level))}</strong></div>
            </div>
            <p className="t-muted">提示：若看到伙伴卡片出现「✨ 可进化」绿字，点「进化」按钮让它蜕变吧！</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button className="t-btn ghost" onClick={() => setTrainResult(null)} data-testid="training-close-btn">回营地看看</button>
              <button className="t-btn primary" onClick={doCampTrain} data-testid="train-again-btn">再特训一轮（免费）</button>
            </div>
          </div>
        </div>
      )}

      {/* 帮助指南 */}
      {guideOpen && (
        <div className="t-mask" onClick={() => setGuideOpen(false)} data-testid="t-help-modal">
          <div className="t-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ margin: 0, color: '#fde047', fontSize: 22 }}>《星灵封印录》契约师手册</h3>
              <button className="t-icon-btn" onClick={() => setGuideOpen(false)} data-testid="t-help-close"><X size={16} /></button>
            </div>
            <div className="t-cards-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <div className="t-card">
                <h4>⌨ 野外快捷键</h4>
                <p>WASD / 方向键：移动（手机用左下虚拟摇杆）</p>
                <p>J：首发伙伴协战（最低留 1 HP）</p>
                <p>空格 / K / L 或点击草地：投出当前选中封印球</p>
                <p>F：蜂蜜点心（开心 14s，捕获 ×1.55）</p>
                <p>G：麻痹喷雾（定身 9s，捕获 ×1.35）</p>
                <p>1 / 2 / 3：切换普通球 / 星纹高级球 / 元素共鸣球</p>
              </div>
              <div className="t-card">
                <h4>🔮 捕获与进化诀窍</h4>
                <p>血量越低，捕获率越高！睡眠（×1.85）最值钱，把熟睡怪留给好球。</p>
                <p>元素共鸣球：魔物与你「野外跟随首发」同属性时 ×2.4。</p>
                <p>前段进化：Lv.6（雷狼 Lv.7）免费进化；后段进化：消耗 1 颗「进化星石」（道馆奖励、野外金色宝箱、商店购买）。</p>
                <p>8% 概率遇到金光环绕的 ✦ 闪光异色魔物，全属性 +14%！</p>
              </div>
              <div className="t-card">
                <h4>🏆 主线与道馆顺序</h4>
                <p>1. 选初始伙伴 → 翡翠幻林首抓魔物</p>
                <p>2. 洛琪希（水·潮汐徽章）→ 劲敌桐人</p>
                <p>3. 梅普露（岩草·黑盾徽章）→ 惠惠（火·红莲徽章）→ 菲伦（光风·圣星徽章）</p>
                <p>4. 星辉大师联赛 3 连战 → 冠军盟主芙莉莲！</p>
                <p>场地解锁：1 徽章开湿地、2 徽章开火山、4 徽章开传说秘境。</p>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
              <button className="t-btn primary" onClick={() => setGuideOpen(false)} data-testid="t-help-ok">明白了，出发！</button>
            </div>
          </div>
        </div>
      )}

      {toast && screen !== 'field' && (
        <div style={{ position: 'fixed', bottom: 26, left: '50%', transform: 'translateX(-50%)', zIndex: 100070, background: 'rgba(4,32,44,0.97)', border: '1.5px solid #5eead4', color: '#f0fdfa', padding: '9px 18px', borderRadius: 10, fontSize: 13, fontWeight: 800, boxShadow: '0 10px 30px rgba(0,0,0,0.5)', maxWidth: '92vw', textAlign: 'center' }} data-testid="tamer-toast">
          {toast}
        </div>
      )}
    </div>,
    document.body,
  );
};
