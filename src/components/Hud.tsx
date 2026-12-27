import React, { useRef, useState } from 'react';
import { Crosshair, Heart, Coins, Pause, Volume2, VolumeX, Zap, Sparkles } from 'lucide-react';
import { bridge } from '@/game/bridge';
import { HudSnapshot } from '@/game/types';
import { Glyph, speakerImg, SPEAKER_META } from './GameIcons';
import { ELEMENTS } from '@/game/elements';

export const Hud: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const [showKeys, setShowKeys] = useState(true);
  const specialReady = snap.specialCd <= 0.01;
  const ultReady = snap.resonance >= 100;
  const comboReady = snap.comboGauge >= 100 && !snap.finaleActive && !snap.cutin;

  return (
    <div className="hud-layer">
      {/* Top-left characters */}
      <div className="hud-left-col">
        <div className="witch-cards">
          {(['elaina', 'frieren'] as const).map((w) => {
            const active = snap.activeWitch === w;
            return (
              <button
                key={w}
                className={`witch-card bevel-sm ${active ? 'is-active' : ''} ${w}`}
                onClick={() => bridge.actions.selectWitch(w)}
                title="点击或按 Q / Tab 切换出战魔女"
              >
                <img src={speakerImg(w)} alt={w === 'elaina' ? '伊蕾娜' : '芙莉莲'} />
                <div className="wc-info">
                  <strong>{w === 'elaina' ? '伊蕾娜' : '芙莉莲'}</strong>
                  <span>{active ? '出战中' : '伙伴协战'}</span>
                </div>
                <span className="wc-key">{w === 'elaina' ? 'Q' : 'Tab'}</span>
              </button>
            );
          })}
        </div>

        <button
          className={`skill-btn bevel-sm ${snap.activeWitch} ${specialReady ? 'ready' : ''}`}
          onClick={() => bridge.actions.castSpecial()}
          disabled={!specialReady}
        >
          <Glyph name={snap.activeWitch === 'elaina' ? 'wind' : 'shield'} size={18} />
          <span className="skill-name">{snap.activeWitch === 'elaina' ? '灰之旋风（反弹魔弹）' : '绝对防御障壁'}</span>
          <span className="skill-state">{specialReady ? 'F / 右键' : `${snap.specialCd.toFixed(1)}s`}</span>
        </button>

        <button
          className={`combo-btn bevel-sm ${comboReady ? 'is-ready' : ''}`}
          onClick={() => bridge.actions.triggerCombo()}
          disabled={!comboReady}
          title="双人合体奥义「灰星终结 · 极天一线」：按 C 或同时按 Q+E 触发（伊蕾娜聚怪 → 芙莉莲贯穿激光）"
        >
          <span className="combo-btn-row">
            <Sparkles size={14} />
            <span className="combo-btn-label">
              {comboReady ? (<><span className="lbl-full">合体奥义 · 灰星终结</span><span className="lbl-short">合体奥义</span></>) : '双人合体充能'}
            </span>
            <b className="combo-btn-key">
              {comboReady ? (<><span className="lbl-full">C / Q+E</span><span className="lbl-short">C</span></>) : `${snap.comboGauge}%`}
            </b>
          </span>
          {!comboReady && <span className="combo-mini-track"><i style={{ width: `${Math.min(100, snap.comboGauge)}%` }} /></span>}
        </button>

        <button
          className="elem-btn bevel-sm"
          style={{ borderColor: `${ELEMENTS[snap.elemInfusion].color}99` }}
          onClick={() => bridge.actions.cycleElement()}
          title="切换魔弹元素附魔（V 键循环切换 风/火/雷/水/冰/草/岩），与伙伴异元素触发元素反应"
        >
          <span className="elem-glyph" style={{ background: ELEMENTS[snap.elemInfusion].color }}>{ELEMENTS[snap.elemInfusion].glyph}</span>
          <span className="elem-info">
            <strong style={{ color: ELEMENTS[snap.elemInfusion].color }}>附魔 · {ELEMENTS[snap.elemInfusion].name}{snap.lunarActive ? ' ✦月兆' : ''}</strong>
            <small>{snap.elemMastery > 0 ? `元素精通 ${snap.elemMastery} · ` : ''}按 V 切换元素</small>
          </span>
          <span className="elem-vkey">V</span>
        </button>
        {snap.lastReaction && (
          <div className="last-react-tag" style={{ borderColor: `${ELEMENTS[snap.elemInfusion].color}44` }}>⚡ 上次反应：{snap.lastReaction}</div>
        )}

        {snap.buffs.length > 0 && (
          <div className="buff-strip">
            {snap.buffs.slice(0, 14).map((b) => (
              <div className="buff-chip" key={b.id} title={`${b.name} Lv.${b.level}`}>
                <Glyph name={b.icon} size={14} /><span>{b.level}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Top-center objective / boss */}
      <div className="hud-center-col">
        <div className="act-plaque bevel-sm">
          <div className="act-plaque-head">
            <span className={`act-tag ${snap.runMode === 'sao' ? 'sao-tag' : ''}`}>{snap.runMode === 'sao' ? `特别篇 第${snap.actIndex + 1}/3 关` : snap.runMode === 'endless' ? `无尽第 ${snap.endlessWave} 轮` : `第 ${['一', '二', '三', '四', '五'][snap.actIndex] || snap.actIndex + 1} 幕`}</span>
            <strong>{snap.actTitle}</strong>
          </div>
          <div className="objective-line">{snap.objective}</div>
          {!snap.bossActive && (
            <div className="mini-progress">
              <div style={{ width: `${snap.portalOpen ? 100 : Math.min(100, (snap.kills / Math.max(1, snap.killTarget)) * 100)}%` }} />
            </div>
          )}
          {snap.portalOpen && (
            <button className="portal-btn" onClick={() => bridge.actions.enterPortal()}>
              ✦ 踏入星门 · 进入下一幕 →
            </button>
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

      {/* Top-right resources & utilities */}
      <div className="hud-right-col">
        <div className="res-panel bevel-sm">
          <div className="hp-row">
            <Heart size={15} color="#fb7185" fill="#fb7185" />
            <div className="hp-bar-track"><div className="hp-bar-fill" style={{ width: `${Math.max(0, (snap.hp / Math.max(1, snap.maxHp)) * 100)}%` }} /></div>
            <span className="res-num">{snap.hp}/{snap.maxHp}</span>
          </div>
          <div className="xp-row">
            <span className="lv-badge">Lv.{snap.level}</span>
            <div className="xp-bar-track"><div style={{ width: `${Math.min(100, (snap.xp / Math.max(1, snap.xpNext)) * 100)}%` }} /></div>
          </div>
          <div className="res-bottom">
            <span className="gold-count"><Coins size={15} /> {snap.gold}</span>
            <button className={`ult-btn ${ultReady ? 'is-ready' : ''}`} onClick={() => bridge.actions.triggerUlt()} disabled={!ultReady}>
              <Zap size={13} /> {ultReady ? 'E · 星夜解放！' : `共鸣 ${snap.resonance}%`}
            </button>
          </div>
          {!ultReady && <div className="res-bar-track"><div style={{ width: `${Math.min(100, snap.resonance)}%` }} /></div>}
        </div>

        <div className="assist-row">
          <button className={`assist-btn bevel-sm ${snap.fernCd <= 0.01 ? 'ready' : ''}`} onClick={() => bridge.actions.castFern()} disabled={snap.fernCd > 0.01} title="菲伦援护：超高速连发魔弹">
            <span className="key-mini">1</span> 菲伦 <b>{snap.fernCd > 0.01 ? `${Math.ceil(snap.fernCd)}s` : 'GO'}</b>
          </button>
          <button className={`assist-btn bevel-sm ${snap.sayaCd <= 0.01 ? 'ready' : ''}`} onClick={() => bridge.actions.castSaya()} disabled={snap.sayaCd > 0.01} title="沙耶援护：药水补给与金币">
            <span className="key-mini">2</span> 沙耶 <b>{snap.sayaCd > 0.01 ? `${Math.ceil(snap.sayaCd)}s` : 'GO'}</b>
          </button>
          <button className={`assist-btn bevel-sm kirito ${snap.kiritoCd <= 0.01 ? 'ready' : ''}`} onClick={() => bridge.actions.castKirito()} disabled={snap.kiritoCd > 0.01} title="桐人援护：星爆气流斩 16 连斩（无视护盾格挡）">
            <span className="key-mini">3</span> 桐人 <b>{snap.kiritoCd > 0.01 ? `${Math.ceil(snap.kiritoCd)}s` : 'GO'}</b>
          </button>
          <button className={`assist-btn bevel-sm asuna ${snap.asunaCd <= 0.01 ? 'ready' : ''}`} onClick={() => bridge.actions.castAsuna()} disabled={snap.asunaCd > 0.01} title="亚丝娜援护：圣母圣咏 11 连突刺并回复全队生命">
            <span className="key-mini">4</span> 亚丝娜 <b>{snap.asunaCd > 0.01 ? `${Math.ceil(snap.asunaCd)}s` : 'GO'}</b>
          </button>
        </div>

        <div className="utility-row">
          <button className={`util-btn ${snap.autoAim ? 'on' : ''}`} onClick={() => bridge.actions.toggleAutoAim()} title="自动瞄准开关（按住鼠标左键可随时手动瞄准）">
            <Crosshair size={14} /> {snap.autoAim ? '自瞄' : '手瞄'}
          </button>
          <button className="util-btn" onClick={() => bridge.actions.toggleMute()} title="音乐与音效">
            {snap.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button className="util-btn" onClick={() => bridge.actions.togglePause()} title="暂停（Esc）">
            <Pause size={14} />
          </button>
        </div>
      </div>

      {/* Center dramatic banner */}
      {snap.banner && (
        <div className="stage-banner" key={snap.banner.title + snap.banner.sub}>
          <div className="banner-rule" />
          <div className="banner-title" style={{ color: snap.banner.color }}>{snap.banner.title}</div>
          <div className="banner-sub">{snap.banner.sub}</div>
          <div className="banner-rule" />
        </div>
      )}

      {/* SAO-style hit counter */}
      {snap.hitCount >= 2 && !snap.cutin && (
        <div className="hit-counter">
          <div className="hit-top"><span className="hit-num">{snap.hitCount}</span><span className="hit-unit">HITS</span></div>
          <div className="hit-skill">{snap.hitLabel}</div>
        </div>
      )}

      {/* Speech bark */}
      {snap.bark && (
        <div className="bark-bubble" key={snap.bark.text}>
          <img src={speakerImg(SPEAKER_META[snap.bark.witch] ? snap.bark.witch : 'elaina')} alt="" />
          <div>
            <span className="bark-name" style={{ color: (SPEAKER_META[snap.bark.witch] || SPEAKER_META.elaina).color }}>
              {(SPEAKER_META[snap.bark.witch] || SPEAKER_META.elaina).name}
            </span>
            <p>{snap.bark.text}</p>
          </div>
        </div>
      )}

      {/* Finale hold gauge */}
      {snap.finaleActive && (
        <div className="finale-dock bevel-panel">
          <div className="finale-head">
            <Sparkles size={18} />
            <strong>魔力天平 · 千年对决</strong>
            <span>剩余 {Math.ceil(snap.finaleTimeLeft)}s</span>
          </div>
          <div className="finale-scale-track">
            <div className="finale-scale-fill" style={{ width: `${snap.finaleProgress}%` }} />
            <div className="finale-scale-marker">⚖</div>
          </div>
          <button
            className="finale-hold-btn"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); bridge.actions.holdFinale(true); }}
            onPointerUp={() => bridge.actions.holdFinale(false)}
            onPointerCancel={() => bridge.actions.holdFinale(false)}
          >
            按住释放千年魔力（键盘按住 E） · {Math.round(snap.finaleProgress)}%
          </button>
        </div>
      )}

      {/* Bottom-left key legend */}
      <div className="controls-corner">
        <button className="keys-toggle" onClick={() => setShowKeys((v) => !v)}>{showKeys ? '收起按键 ▾' : '按键帮助 ▸'}</button>
        {showKeys && (
          <div className="keys-grid">
            <span><b>WASD</b> 移动</span>
            <span><b>左键按住</b> 手动瞄准射击</span>
            <span><b>Space / Shift</b> 闪避冲刺</span>
            <span><b>Q / Tab</b> 切换魔女（带入场冲击）</span>
            <span><b>F / 右键</b> 专属特技</span>
            <span><b>E</b> 星夜大招（共鸣满）</span>
            <span><b>C / Q+E</b> 双人合体奥义特写</span>
            <span><b>1 / 2</b> 菲伦 / 沙耶援护</span>
            <span><b>3 / 4</b> 桐人星爆 / 亚丝娜圣咏</span>
            <span><b>V</b> 切换元素附魔</span>
            <span><b>Esc</b> 暂停</span>
          </div>
        )}
      </div>

      {/* Touch controls */}
      {snap.isTouch && <TouchControls />}
    </div>
  );
};

const TouchControls: React.FC = () => {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activeId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const boxRef = useRef<HTMLDivElement>(null);

  const update = (clientX: number, clientY: number) => {
    const dx = clientX - origin.current.x;
    const dy = clientY - origin.current.y;
    const max = 46;
    const l = Math.hypot(dx, dy);
    const k = l > max ? max / l : 1;
    const nx = (dx * k) / max, ny = (dy * k) / max;
    bridge.touch.moveX = nx; bridge.touch.moveY = ny;
    setKnob({ x: dx * k, y: dy * k });
  };

  return (
    <>
      <div
        ref={boxRef}
        className="touch-stick"
        onPointerDown={(e) => {
          activeId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          origin.current = { x: e.clientX, y: e.clientY };
          update(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => { if (activeId.current === e.pointerId) update(e.clientX, e.clientY); }}
        onPointerUp={() => { activeId.current = null; bridge.touch.moveX = 0; bridge.touch.moveY = 0; setKnob({ x: 0, y: 0 }); }}
        onPointerCancel={() => { activeId.current = null; bridge.touch.moveX = 0; bridge.touch.moveY = 0; setKnob({ x: 0, y: 0 }); }}
      >
        <div className="touch-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
      </div>
      <div className="touch-right-btns">
        <button onClick={() => bridge.actions.dash()}>冲刺</button>
        <button onClick={() => bridge.actions.switchWitch()}>换人</button>
      </div>
    </>
  );
};
