import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Heart, Coins, Pause, Volume2, VolumeX, Zap, Sparkles, Play, RotateCcw, Home, Trophy, ArrowRight, Shield, Droplets, Flame } from 'lucide-react';
import { subBridge, SubHud } from '@/game/subBridge';
import { assetUrl } from '@/game/config';
import { Glyph, speakerImg, SPEAKER_META } from './GameIcons';

const BOFURI_SHORT = ['盾反', '恶食', '毒息', '机甲', '慈爱', '双锤'];
const YUAN_SHORT = ['画纹', '源术', '神磨', '祖龙', '冰凰', '战傀'];
const WISTORIA_SHORT = ['弹反', '剑闪', '魔剑', '星霜', '同伴', '冰姬'];

function avatarFor(who: string): string | undefined {
  return speakerImg(who);
}

const SubSkillCard: React.FC<{
  s: SubHud['skills'][number];
  index: number;
  game: SubHud['game'];
}> = ({ s, index, game }) => {
  const a = subBridge.actions;
  const isHold = index === 0;
  const shortName = game === 'bofuri' ? BOFURI_SHORT[index] : game === 'wistoria' ? WISTORIA_SHORT[index] : YUAN_SHORT[index];
  const keyLabel = index === 0 ? 'F/右键' : s.key;
  const cdText = s.cd > 0.05 ? `${s.cd.toFixed(1)}s` : keyLabel;

  const run = () => {
    if (index === 1) a.castE();
    else if (index === 2) a.castR();
    else if (index === 3) a.castUlt();
    else if (index === 4) a.castAssist1();
    else if (index === 5) a.castAssist2();
  };

  return (
    <button
      className={`sub-sk bevel-sm ${s.ready ? 'is-ready' : ''} ${s.active ? 'is-active' : ''}`}
      style={{ borderColor: s.active ? '#fde047' : s.ready ? `${s.color}88` : undefined }}
      disabled={!isHold && !s.ready}
      title={`${s.key} · ${s.name}`}
      onClick={() => { if (!isHold) run(); }}
      onPointerDown={(e) => {
        if (!isHold) return;
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* noop */ }
        a.holdFormKey(true); a.setGuard(true);
      }}
      onPointerUp={() => { if (isHold) { a.holdFormKey(false); a.setGuard(false); } }}
      onPointerCancel={() => { a.holdFormKey(false); a.setGuard(false); }}
      onLostPointerCapture={() => { if (isHold) { a.holdFormKey(false); a.setGuard(false); } }}
    >
      <span className="sub-sk-key">{cdText}</span>
      <span className="sub-sk-name sub-sk-full">{s.name}</span>
      <span className="sub-sk-name sub-sk-short">{shortName}</span>
    </button>
  );
};

export const SubGameHud: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const isB = snap.game === 'bofuri';
  const isW = snap.game === 'wistoria';
  const partnerSpeaker = snap.partnerKey === 'frieren' ? 'frieren' : snap.partnerKey === 'elfaria' ? 'elfaria' : 'elaina';
  const shortSkills = isB ? BOFURI_SHORT : YUAN_SHORT;
  void shortSkills;

  return (
    <div className="hud-layer sub-hud" data-game={snap.game}>
      {/* Left column */}
      <div className="hud-left-col sub-left">
        {isW ? (
          <div className="witch-cards sub-hero-cards">
            <button className="witch-card is-active bevel-sm" style={{ borderColor: '#38bdf888' }} onClick={() => subBridge.actions.castE()} title="威尔 · 零魔力剑士（点击释放魔剑一闪）">
              <img src={speakerImg('will')} alt="威尔" style={{ borderColor: '#38bdf8' }} />
              <div className="wc-info"><strong style={{ whiteSpace: 'nowrap' }}>威尔</strong><span style={{ whiteSpace: 'nowrap' }}>纯剑斩魔弹</span></div>
              <span className="wc-key" style={{ color: '#7dd3fc' }}>E</span>
            </button>
            <button className="witch-card frieren bevel-sm is-active" style={{ borderColor: `${snap.elemColor || '#5eead4'}66` }} onClick={() => subBridge.actions.switchHero()} title="Q 切换附魔同伴（伊蕾娜风 → 芙莉莲雷 → 爱尔法莉亚冰）">
              <img src={speakerImg(partnerSpeaker)} alt={snap.activeHero} style={{ borderColor: snap.elemColor }} />
              <div className="wc-info"><strong style={{ color: snap.elemColor, whiteSpace: 'nowrap', fontSize: '0.84rem' }}>{snap.activeHero}</strong><span style={{ whiteSpace: 'nowrap' }}>{snap.elemLabel === '无' ? '风' : snap.elemLabel}剑附魔 · Q</span></div>
              <span className="wc-key">Q</span>
            </button>
          </div>
        ) : isB ? (
          <div className="witch-cards sub-hero-cards">
            <button
              className={`witch-card elaina bevel-sm ${snap.activeHero === '梅普露' ? 'is-active' : ''}`}
              onClick={() => subBridge.actions.switchHero()}
              title="Q / Tab 切换出战角色"
            >
              <img src={speakerImg('maple')} alt="梅普露" />
              <div className="wc-info"><strong>梅普露</strong><span>{snap.activeHero === '梅普露' ? '出战中' : '伙伴协战'}</span></div>
              <span className="wc-key">Q</span>
            </button>
            <button
              className={`witch-card frieren bevel-sm ${snap.activeHero === '莎莉' ? 'is-active' : ''}`}
              onClick={() => subBridge.actions.switchHero()}
              title="Q / Tab 切换出战角色"
            >
              <img src={speakerImg('sally')} alt="莎莉" />
              <div className="wc-info"><strong>莎莉</strong><span>{snap.activeHero === '莎莉' ? '出战中' : '伙伴协战'}</span></div>
              <span className="wc-key">Q</span>
            </button>
          </div>
        ) : (
          <div className="witch-cards sub-hero-cards">
            <button className="witch-card elaina is-active bevel-sm" onClick={() => subBridge.actions.switchHero()} title="Q 切换文/武形态">
              <img src={speakerImg('zy')} alt="周元" />
              <div className="wc-info"><strong>周元</strong><span>Q 文武转换</span></div>
              <span className="wc-key">Q</span>
            </button>
            <button className="witch-card frieren bevel-sm" onClick={() => subBridge.actions.castAssist1()} title="1 夭夭冰凰神魂协战">
              <img src={speakerImg('yy')} alt="夭夭" />
              <div className="wc-info"><strong>夭夭</strong><span>冰凰协战</span></div>
              <span className="wc-key">1</span>
            </button>
          </div>
        )}

        <div className="sub-form-badge bevel-sm">
          <span className="sfb-dot" style={{ background: snap.heroColor }} />
          <span className="sfb-form">{snap.formLabel || snap.activeHero}</span>
          <span className="sfb-extra">{snap.extraStatLabel}：{snap.extraStatValue}</span>
        </div>

        {(isB || isW) && snap.guard && (
          <div className={`sub-guard-strip bevel-sm ${snap.parryWindow ? 'parry-now' : ''}`}>
            <Shield size={12} /> {snap.parryWindow ? (isW ? '极意弹反窗口开启！' : '完美盾反窗口开启！') : (isW ? '剑脊架势中 · 剑弧自动斩弹' : '盾牌架防中 · 格挡转魔力')}
          </div>
        )}

        <div className="sub-skill-grid">
          {snap.skills.slice(0, 6).map((s, i) => <SubSkillCard key={`${s.key}-${i}`} s={s} index={i} game={snap.game} />)}
        </div>

        <div className="sub-meter-row bevel-sm">
          {isB ? (
            <>
              <span className="sm-label">恶食</span>
              <div className="sm-pips devour">
                {Array.from({ length: Math.min(16, snap.maxDevourCharges) }).map((_, i) => <i key={i} className={i < snap.devourCharges ? 'on' : ''} />)}
              </div>
              <b>{snap.devourCharges}/{snap.maxDevourCharges}</b>
            </>
          ) : isW ? (
            <>
              <span className="sm-label">剑纹</span>
              <div className="sm-pips runes">
                {Array.from({ length: 9 }).map((_, i) => <i key={i} className={i < snap.runeCount ? 'on' : ''} />)}
              </div>
              <b>{snap.runeCount}/9</b>
            </>
          ) : (
            <>
              <span className="sm-label">九纹</span>
              <div className="sm-pips runes">
                {Array.from({ length: 9 }).map((_, i) => <i key={i} className={i < snap.runeCount ? 'on' : ''} />)}
              </div>
              <b>{snap.runeCount}/9</b>
            </>
          )}
        </div>

        {snap.buffs.length > 0 && (
          <div className="buff-strip sub-buffs">
            {snap.buffs.slice(0, 14).map((b) => (
              <span key={b.id} className="buff-chip" title={`${b.name} Lv.${b.level}`} style={{ borderColor: `${b.color}55`, color: b.color }}>{b.name}·{b.level}</span>
            ))}
          </div>
        )}
      </div>

      {/* Center objective & boss */}
      <div className="hud-center-col sub-center">
        <div className="act-plaque bevel-sm">
          <div className="act-plaque-head">
            <span className={`act-tag ${isB ? 'sub-tag-bofuri' : isW ? 'sub-tag-wistoria' : 'sub-tag-yuan'}`}>第 {snap.actIndex + 1}/3 层</span>
            <strong>{snap.stageTitle}</strong>
          </div>
          <div className="objective-line">{snap.objective || snap.stageSub}</div>
          {!snap.bossActive && (
            <div className="mini-progress"><div style={{ width: `${snap.portalOpen ? 100 : Math.min(100, (snap.kills / Math.max(1, snap.killTarget)) * 100)}%` }} /></div>
          )}
          {snap.portalOpen && (
            <button className="portal-btn" onClick={() => subBridge.actions.enterPortal()}>✦ 踏入星门 · 前往营地整备 →</button>
          )}
        </div>

        {snap.bossActive && (
          <div className="boss-bar-wrap bevel-sm">
            <div className="boss-bar-head">
              <span className="boss-crown">♛</span>
              <strong>{snap.bossName}</strong>
              <span className="boss-sub">{snap.bossSub}</span>
            </div>
            <div className="boss-bar-track">
              <div className="boss-bar-fill" style={{ width: `${Math.max(0, (snap.bossHp / Math.max(1, snap.bossMaxHp)) * 100)}%` }} />
              <span className="boss-hp-num">{snap.bossHp} / {snap.bossMaxHp}</span>
            </div>
          </div>
        )}
      </div>

      {/* Right column */}
      <div className="hud-right-col sub-right">
        <div className="res-panel bevel-sm">
          <div className="hp-row">
            <Heart size={14} color="#fb7185" fill="#fb7185" />
            <div className="hp-bar-track"><div className="hp-bar-fill" style={{ width: `${Math.max(0, (snap.hp / Math.max(1, snap.maxHp)) * 100)}%` }} /></div>
            <span className="res-num">{snap.hp}/{snap.maxHp}</span>
          </div>
          <div className="hp-row sub-bar-line">
            {isB ? <Shield size={13} color="#c084fc" /> : isW ? <Zap size={13} color="#38bdf8" /> : <Droplets size={13} color="#60a5fa" />}
            <div className="hp-bar-track">
              <div style={{
                height: '100%',
                width: `${Math.max(0, isB ? (snap.shieldHp / Math.max(1, snap.maxShieldHp)) * 100 : (snap.mp / Math.max(1, snap.maxMp)) * 100)}%`,
                background: isB ? 'linear-gradient(90deg,#7e22ce,#c084fc)' : isW ? 'linear-gradient(90deg,#0284c7,#5eead4)' : 'linear-gradient(90deg,#2563eb,#60a5fa)',
              }} />
            </div>
            <span className="res-num">{Math.round(isB ? snap.shieldHp : snap.mp)}</span>
          </div>

          <div className="xp-row">
            <span className="lv-badge">Lv.{snap.level}</span>
            <div className="xp-bar-track"><div style={{ width: `${Math.min(100, (snap.xp / Math.max(1, snap.xpNext)) * 100)}%` }} /></div>
          </div>
          <div className="res-bottom">
            <span className="gold-count"><Coins size={14} /> {snap.gold}</span>
            <span className="sub-def-chip">{isB ? `DEF ${snap.def}` : isW ? `弹反 ${snap.def}` : `源气 ${Math.round(snap.qiPct)}%`}</span>
          </div>
          <div className="sub-ult-bar-row">
            <button
              className={`ult-btn ${snap.resonance >= 99.5 || snap.ultTimeLeft > 0 ? 'is-ready' : ''}`}
              onClick={() => subBridge.actions.castUlt()}
              disabled={snap.resonance < 99.5 && snap.ultTimeLeft <= 0}
              title={isB ? '机械神觉醒（C）' : isW ? '星霜魔剑断空合体奥义（C）' : '祖龙变 · 圣龙天降（C）'}
            >
              <Zap size={12} /> {snap.ultTimeLeft > 0 ? `${isW ? '奥义' : '觉醒'} ${snap.ultTimeLeft.toFixed(0)}s` : isB ? 'C 机械神' : isW ? 'C 星霜奥义' : 'C 祖龙变'}
            </button>
            <span className="sub-res-pct">{snap.ultTimeLeft > 0 ? '显化中' : `充能 ${Math.round(snap.resonance)}%`}</span>
          </div>
          {snap.ultTimeLeft <= 0 && <div className="res-bar-track"><div style={{ width: `${Math.min(100, snap.resonance)}%` }} /></div>}
        </div>

        <div className="utility-row">
          <button className="util-btn" onClick={() => subBridge.actions.toggleMute()} title="音乐音效开关">
            {snap.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button className="util-btn" onClick={() => subBridge.actions.returnToHub()} title="返回幻界书库大厅">
            <Home size={14} />
          </button>
          <button className="util-btn" onClick={() => subBridge.actions.togglePause()} title="暂停（Esc）">
            <Pause size={14} />
          </button>
        </div>
      </div>

      {/* Banners & barks */}
      {snap.banner && (
        <div className="stage-banner" key={snap.banner.title + snap.banner.sub}>
          <div className="banner-rule" />
          <div className="banner-title" style={{ color: snap.banner.color }}>{snap.banner.title}</div>
          <div className="banner-sub">{snap.banner.sub}</div>
          <div className="banner-rule" />
        </div>
      )}

      {snap.bark && (
        <div className="bark-bubble" key={snap.bark.text}>
          {avatarFor(snap.bark.who) && <img src={avatarFor(snap.bark.who)} alt="" />}
          <div>
            <span className="bark-name" style={{ color: snap.bark.color }}>{snap.bark.name}</span>
            <p>{snap.bark.text}</p>
          </div>
        </div>
      )}

      {snap.tribulationLeft > 0 && (
        <div className="trib-banner bevel-panel">
          <div className="trib-head"><Flame size={16} /> <strong>天劫雷罚降临</strong> <span>剩余 {snap.tribulationLeft.toFixed(1)}s</span></div>
          <div className="trib-sub">紫色落雷预警圈即将轰击！站进自己的金色源纹阵或神磨力场可大幅减免雷劫伤害</div>
        </div>
      )}

      {/* Bottom key legend */}
      <SubKeysLegend game={snap.game} />

      {snap.isTouch && <SubTouchControls />}
    </div>
  );
};

const SubKeysLegend: React.FC<{ game: SubHud['game'] }> = ({ game }) => {
  const [show, setShow] = useState(true);
  const bofuriKeys = [
    ['WASD', '移动'], ['左键按住', '手动瞄准射击'], ['Space / Shift', '翻滚冲刺'],
    ['按住 F / 右键', '举盾（0.3s 内盾反）'], ['E', '恶食吞噬（可吃弹/吃怪）'], ['R', '毒龙吐息'],
    ['C', '机械神觉醒'], ['Q / Tab', '梅普露⇄莎莉切换'], ['1 / 2', '慈爱光环 / 双子破坏锤'], ['Esc / P', '暂停'],
  ];
  const wistoriaKeys = [
    ['WASD', '移动走位'], ['左键按住', '手动瞄准三段剑斩'], ['Space / Shift', '剑步翻滚（无敌帧）'],
    ['按住 F / 右键', '剑脊弹反（0.32s 极意窗口）'], ['Q / Tab', '风⇄雷⇄冰同伴附魔切换'],
    ['E', '魔剑一闪（耗承载魔力斩巨型剑气）'], ['R', '魔剑觉醒 Prime（剑身巨大化）'],
    ['C', '星霜魔剑奥义（共鸣满合体技）'], ['1 / 2', '当前同伴协战 / 冰姬冰晶降临'], ['Esc / P', '暂停'],
  ];
  const yuanKeys = [
    ['WASD', '移动'], ['左键按住', '手动瞄准出笔'], ['Space / Shift', '龙步闪避'],
    ['按住 F / 右键', '刻画源纹阵'], ['Q / Tab', '天元笔文⇄武形态'], ['E', '大风雷 / 龙碑手'],
    ['R', '混沌神磨力场'], ['C', '祖龙变（集九纹开黑界）'], ['1 / 2', '夭夭冰凰 / 银影战傀'], ['Esc / P', '暂停'],
  ];
  const keys = game === 'bofuri' ? bofuriKeys : game === 'wistoria' ? wistoriaKeys : yuanKeys;
  return (
    <div className="controls-corner sub-controls-corner">
      <button className="keys-toggle" onClick={() => setShow((v) => !v)}>{show ? '收起按键 ▾' : '按键帮助 ▸'}</button>
      {show && (
        <div className="keys-grid">
          {keys.map(([k, v]) => <span key={k}><b>{k}</b> {v}</span>)}
        </div>
      )}
    </div>
  );
};

const SubTouchControls: React.FC = () => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });

  const update = (clientX: number, clientY: number) => {
    const dx = clientX - origin.current.x;
    const dy = clientY - origin.current.y;
    const max = 46;
    const l = Math.hypot(dx, dy);
    const k = l > max ? max / l : 1;
    subBridge.touch.moveX = (dx * k) / max;
    subBridge.touch.moveY = (dy * k) / max;
    setKnob({ x: dx * k, y: dy * k });
  };
  const release = () => { activeId.current = null; subBridge.touch.moveX = 0; subBridge.touch.moveY = 0; setKnob({ x: 0, y: 0 }); };

  return (
    <>
      <div
        className="touch-stick"
        onPointerDown={(e) => { activeId.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); origin.current = { x: e.clientX, y: e.clientY }; update(e.clientX, e.clientY); }}
        onPointerMove={(e) => { if (activeId.current === e.pointerId) update(e.clientX, e.clientY); }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div className="touch-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="touch-right-btns">
        <button onClick={() => subBridge.actions.touchDash()}>冲刺</button>
        <button onClick={() => subBridge.actions.switchHero()}>切换</button>
      </div>
    </>
  );
};

const SubStoryCutscene: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const slide = snap.storySlides[snap.storyIndex];
  const line = slide?.lines[snap.storyLineIdx] || slide?.lines[0];
  const [chars, setChars] = useState(0);

  useEffect(() => {
    setChars(0);
    if (!line) return;
    let n = 0;
    const timer = window.setInterval(() => {
      n += 2;
      setChars(n);
      if (n >= line.text.length) window.clearInterval(timer);
    }, 24);
    return () => window.clearInterval(timer);
  }, [snap.storyIndex, snap.storyLineIdx, line?.text]);

  if (!slide || !line) return null;
  const meta = SPEAKER_META[line.speaker] || SPEAKER_META.narrator;
  const name = line.name || meta.name;
  const color = line.color || meta.color;
  const isNarrator = line.speaker === 'narrator' || line.speaker === 'nar';
  const typing = chars < line.text.length;

  const clickBox = () => {
    if (typing) setChars(line.text.length);
    else subBridge.actions.continueStory();
  };

  return (
    <div className="screen-overlay story-cutscene sub-story" onClick={clickBox}>
      <div className="story-bg" style={{ backgroundImage: `url(${slide.image})` }} />
      <div className="story-gradient" />
      <div className="letterbox top" />
      <div className="letterbox bottom" />

      <div className="story-top-info">
        <span>{slide.subtitle || (snap.game === 'bofuri' ? 'NEW WORLD ONLINE' : snap.game === 'wistoria' ? 'WISTORIA · 杖与剑' : '元尊 · 诸天纪')}</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="ghost-btn" onClick={(e) => { e.stopPropagation(); for (let i = 0; i < 80; i++) subBridge.actions.continueStory(); }}>跳过剧情 →</button>
        </div>
      </div>

      <div className="story-box-wrap" onClick={(e) => { e.stopPropagation(); clickBox(); }}>
        <div className="story-title-head">
          <h2>{slide.title}</h2>
          <div className="story-dots">{snap.storySlides.map((_, i) => <span key={i} className={`dot ${i === snap.storyIndex ? 'on' : ''}`} />)}</div>
        </div>
        <div className={`dialogue-panel ${isNarrator ? 'is-narrator' : ''}`}>
          {!isNarrator && meta.img && (
            <div className="dialogue-portrait" style={{ borderColor: color }}><img src={speakerImg(line.speaker)} alt={name} /></div>
          )}
          <div className="dialogue-text-col">
            <div className="dialogue-speaker" style={{ color }}>{name}{!isNarrator && <span className="line-step">（{snap.storyLineIdx + 1} / {slide.lines.length}）</span>}</div>
            <p className="dialogue-line">{line.text.slice(0, chars)}<span className="typing-caret">{typing ? '▎' : ''}</span></p>
            <div className="dialogue-next-hint">{typing ? '点击显示全文' : '点击 / 按 Space 继续'} <span className="pulse-arrow">▼</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

const SubCampModal: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const [idx, setIdx] = useState(0);
  useEffect(() => { setIdx(0); }, [snap.campTitle, snap.actIndex]);
  const line = snap.campLines[idx];
  const allRead = idx >= snap.campLines.length;

  return (
    <div className="modal-backdrop camp-backdrop">
      <div className="camp-layout bevel-panel sub-camp">
        <div className="camp-image-col">
          <img src={snap.campImage || assetUrl('art/camp_art.jpg')} alt={snap.campTitle} />
          <div className="camp-image-caption">{snap.campEyebrow} · 营地整备</div>
        </div>
        <div className="camp-text-col">
          <div className="modal-eyebrow">{snap.campEyebrow}</div>
          <h2>{snap.campTitle}</h2>
          {!allRead && line ? (
            <div className="camp-dialogue-box" style={{ cursor: 'pointer' }} onClick={() => setIdx((i) => i + 1)}>
              <div className="camp-line-head">
                {line.speaker !== 'narrator' && avatarFor(line.speaker) && <img src={avatarFor(line.speaker)} alt="" className="mini-avatar" />}
                <strong style={{ color: line.color }}>{line.name}</strong>
                <span className="line-count">{idx + 1} / {snap.campLines.length}</span>
              </div>
              <p>{line.text}</p>
              <div className="dialogue-next-hint">点击对话框继续 ▼</div>
            </div>
          ) : (
            <div className="camp-options">
              <p className="camp-choose-label">整备方针决定后立即前往下一层（选定不可撤销）：</p>
              {snap.campOptions.map((opt, i) => (
                <button key={i} className="camp-option-card" onClick={() => subBridge.actions.campChoose(i)}>
                  <div className="camp-opt-top"><strong>{opt.label}</strong><ArrowRight size={16} /></div>
                  <div className="camp-opt-desc">{opt.desc}</div>
                  <div className="camp-opt-effect">✦ {opt.effectText}</div>
                </button>
              ))}
            </div>
          )}
          {!allRead && <button className="ghost-btn camp-skip-btn" onClick={() => setIdx(snap.campLines.length)}>直接看选项 →</button>}
          <div className="sub-camp-foot">
            <span>生命 {snap.hp}/{snap.maxHp} · 金币 {snap.gold} · Lv.{snap.level}</span>
            <button className="ghost-btn" onClick={() => subBridge.actions.returnToHub()}><Home size={13} /> 返回大厅</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SubLevelUpModal: React.FC<{ snap: SubHud }> = ({ snap }) => (
  <div className="modal-backdrop levelup-backdrop">
    <div className="levelup-wrap">
      <div className="modal-eyebrow"><Sparkles size={14} /> {snap.game === 'bofuri' ? '技能获取 · 隐藏条件达成' : snap.game === 'wistoria' ? '剑心淬炼 · 魔剑铭刻' : '源气淬体 · 境界精进'}</div>
      <h2 className="modal-title">{snap.game === 'bofuri' ? '获得新技能或特殊进化' : snap.game === 'wistoria' ? '剑意共鸣 · 择一磨剑心得' : '周天源气汇聚 · 择一秘法'}</h2>
      <p className="modal-sub">当前等级 <b>Lv.{snap.level}</b> —— 点击卡片或按键盘 1 / 2 / 3 立即习得</p>
      <div className="three-cards">
        {snap.choices.map((c, i) => (
          <button key={c.id + i} className="pick-card bevel-panel sub-pick-card" style={{ borderColor: `${c.color}66` }} onClick={() => subBridge.actions.chooseCard(i)}>
            <div className="pick-key">按 {i + 1}</div>
            <div className="sub-tag-chip" style={{ color: c.color, borderColor: `${c.color}66` }}>{c.tag}</div>
            <div className="pick-icon" style={{ color: c.color, borderColor: `${c.color}88` }}><Glyph name={c.icon} size={32} /></div>
            <h3>{c.name}</h3>
            <div className="sub-card-sub">{c.sub}{c.maxLevel <= 12 ? ` · Lv.${c.level + 1}/${c.maxLevel}` : ''}</div>
            <p>{c.desc}</p>
          </button>
        ))}
      </div>
    </div>
  </div>
);

const SubPauseModal: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const isB = snap.game === 'bofuri';
  const isW = snap.game === 'wistoria';
  return (
    <div className="modal-backdrop">
      <div className="pause-panel bevel-panel">
        <div className="modal-eyebrow">{isB ? 'NEW WORLD ONLINE · 菜单开启' : isW ? 'WISTORIA · 剑心小憩' : '吐纳调息 · 源气暂敛'}</div>
        <h2 className="modal-title">战斗暂停</h2>
        <p className="modal-sub">{isB ? '梅普露：「趁暂停吃口松饼应该不会胖吧？」' : isW ? '爱尔法莉亚：「慢慢来，威尔。你的剑，比谁都先抵达我身边。」' : '夭夭：「静心调息。源纹的笔意，要在呼吸之间贯通。」'}</p>
        <div className="help-grid-mini">
          {(isW ? [
            ['WASD / 方向键', '移动走位'], ['左键按住 / 自动', '三段剑斩与剑气（自动斩向最近敌人）'],
            ['按住 F / 右键', '剑脊架势（前 0.32 秒完美弹反，持续格挡减伤并斩碎前方魔弹）'], ['魔剑承载', '斩碎魔弹装填魔力与元素；不同元素碰撞触发剑上元素反应'],
            ['Q 切换附魔', '伊蕾娜风（扩散聚怪）⇄ 芙莉莲雷（雷光贯穿）⇄ 爱尔法莉亚冰（极寒冻结）'], ['E / R', '魔剑一闪（耗 25/40 承载魔力）/ R 魔剑觉醒 Prime（持续强化）'],
            ['C 星霜奥义', '共鸣满后释放三阶段合体奥义（聚怪→魔炮→斩星）'], ['1 / 2 伙伴', '当前附魔同伴协战技 / 爱尔法莉亚冰晶枪雨'],
          ] : isB ? [
            ['WASD / 方向键', '移动走位'], ['左键按住', '手动瞄准（平时自动瞄准）'],
            ['按住 F / 右键', '举盾架防（按下 0.3 秒内受击触发完美盾反）'], ['E 恶食', '吞噬周围魔物与子弹回充，也可吞贯穿弹'],
            ['R / C', '毒龙吐息 / 机械神觉醒（充能满）'], ['Q / Tab 切换', '梅普露（盾反坦克）⇄ 莎莉（超加速双刀）'],
            ['1 / 2 技能', '献身慈爱光环 / 双子破坏锤'], ['Space / Shift', '翻滚冲刺（带无敌帧）'],
          ] : [
            ['WASD / 方向键', '移动走位'], ['Q 文武转换', '文：远程源纹飞笔 / 武：近身裂山重笔'],
            ['按住 F / 右键', '在地面画源纹阵（减速伤敌、护体减伤）'], ['E 源术', '文：大风雷三雷轰顶 / 武：龙碑手碎地'],
            ['R 神磨', '混沌神磨观想法力场护体绞杀'], ['C 祖龙变', '源气满释放圣龙天降，集齐九源纹开启天元黑界'],
            ['1 / 2 伙伴', '夭夭冰凰神魂 / 召唤银影战傀（吞吞跟随吞弹）'], ['天劫突破', '每次渡劫成功升一重境界并点亮天元笔源纹'],
          ]).map(([k, v], i) => <div key={i}><b>{k}</b><span>{v}</span></div>)}
        </div>
        <div className="pause-toggles">
          <button className="ghost-btn" onClick={() => subBridge.actions.toggleMute()}>
            {snap.muted ? <VolumeX size={15} /> : <Volume2 size={15} />} {snap.muted ? '当前静音' : '音乐与音效开启'}
          </button>
        </div>
        <div className="modal-btn-col">
          <button className="primary-cta gold-cta" onClick={() => subBridge.actions.resume()}><Play size={17} /> 继续战斗（Esc）</button>
          <div className="pause-secondary-row">
            <button className="ghost-btn" onClick={() => subBridge.actions.retry()}><RotateCcw size={14} /> 重打本层</button>
            <button className="ghost-btn" onClick={() => subBridge.actions.restartRun()}>重开整段冒险</button>
            <button className="ghost-btn" onClick={() => subBridge.actions.returnToHub()}><Home size={14} /> 返回幻界书库大厅</button>
          </div>
        </div>
      </div>
    </div>
  );
};

const SubResultStats: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const s = snap.victoryStats;
  if (!s) return null;
  const mins = Math.floor(s.timeSec / 60), secs = s.timeSec % 60;
  return (
    <>
      <div className="stats-grid">
        <div><small>战斗用时</small><strong>{mins}:{String(secs).padStart(2, '0')}</strong></div>
        <div><small>讨伐敌人</small><strong>{s.kills}</strong></div>
        <div><small>最终等级</small><strong>Lv.{s.level}</strong></div>
        <div><small>收集金币</small><strong>{s.gold}</strong></div>
      </div>
      {s.extraValue && <p className="sub-result-extra">{s.extraLabel}：{s.extraValue}</p>}
    </>
  );
};

const SubGameOverModal: React.FC<{ snap: SubHud }> = ({ snap }) => (
  <div className="modal-backdrop defeat-backdrop">
    <div className="result-panel defeat-panel bevel-panel">
      <div className="modal-eyebrow" style={{ color: '#fb7185' }}>{snap.game === 'bofuri' ? 'PLAYER DOWN · 体力归零' : snap.game === 'wistoria' ? 'SWORD FALLEN · 剑落回廊' : '重伤力竭 · 道途多舛'}</div>
      <h2 className="modal-title">{snap.game === 'bofuri' ? '梅普露倒下了？！' : snap.game === 'wistoria' ? '膝盖沾上了塔下的尘土' : '气府震荡，暂退调息'}</h2>
      <p className="defeat-quote">
        {snap.game === 'bofuri'
          ? '「不可能……竟然真的掉血了？！莎莉，拉我起来，我还能把那只怪的角也吃掉！」—— 梅普露（破防版）'
          : snap.game === 'wistoria'
            ? '「就算倒下十次，只要还能握紧这把剑……我就一定会站起来，走到塔顶去见她。」—— 威尔'
            : '「一时的失败算不得什么。吞下这枚丹药，把源纹刻在骨血里——我们从头再来。」—— 夭夭'}
      </p>
      <SubResultStats snap={snap} />
      <div className="modal-btn-col">
        <button className="primary-cta gold-cta" onClick={() => subBridge.actions.retry()}><RotateCcw size={17} /> 立即重整旗鼓 · 重打本层</button>
        <div className="pause-secondary-row">
          <button className="ghost-btn" onClick={() => subBridge.actions.restartRun()}>从第 1 层重新开始</button>
          <button className="ghost-btn" onClick={() => subBridge.actions.returnToHub()}><Home size={14} /> 返回大厅</button>
        </div>
      </div>
    </div>
  </div>
);

const SubVictoryModal: React.FC<{ snap: SubHud }> = ({ snap }) => {
  const isB = snap.game === 'bofuri';
  const isW = snap.game === 'wistoria';
  return (
    <div className="modal-backdrop victory-backdrop">
      <div className="victory-bg" style={{ backgroundImage: `url(${assetUrl(isB ? 'art/bofuri_mech.jpg' : isW ? 'art/wistoria_key.jpg' : 'art/yuan_dragon.jpg')})` }} />
      <div className="result-panel victory-panel bevel-panel">
        <div className="modal-eyebrow" style={{ color: isB ? '#e879f9' : isW ? '#38bdf8' : '#fbbf24' }}>
          <Trophy size={16} /> {isB ? 'QUEST COMPLETE · 移动要塞传说' : isW ? 'TOWER CONQUERED · 魔剑登塔传说' : '元尊临世 · 诸天共尊'}
        </div>
        <h2 className="modal-title">{isB ? '胜利！官方也拦不住的移动要塞' : isW ? '胜利！以无魔之剑斩开虚假之天' : '胜利！执笔改写诸天命运'}</h2>
        {snap.victoryStats && (
          <div className="rank-badge"><span>RANK</span><strong>{snap.victoryStats.rank}</strong></div>
        )}
        <SubResultStats snap={snap} />
        <div className="victory-relics">
          {snap.buffs.map((b) => <span key={b.id} className="buff-chip" style={{ borderColor: `${b.color}66`, color: b.color }}>{b.name} ×{b.level}</span>)}
        </div>
        <div className="modal-btn-col">
          <button className={`primary-cta ${isB ? 'bofuri-cta' : isW ? 'wistoria-cta' : 'yuan-cta'}`} onClick={() => subBridge.actions.restartRun()}><Sparkles size={17} /> 再来一局 · 体验不同构筑</button>
          <div className="pause-secondary-row">
            <button className="ghost-btn" onClick={() => subBridge.actions.returnToHub()}><Home size={14} /> 返回幻界书库 · 去玩另一款</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SubGameModals: React.FC<{ snap: SubHud }> = ({ snap }) => {
  switch (snap.phase) {
    case 'cutscene': return <SubStoryCutscene snap={snap} />;
    case 'camp': return <SubCampModal snap={snap} />;
    case 'levelup': return <SubLevelUpModal snap={snap} />;
    case 'paused': return <SubPauseModal snap={snap} />;
    case 'gameover': return <SubGameOverModal snap={snap} />;
    case 'victory': return <SubVictoryModal snap={snap} />;
    default: return null;
  }
};
