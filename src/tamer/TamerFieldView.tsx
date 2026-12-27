import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Zap, Sparkles, Gauge, Heart } from 'lucide-react';
import type { TFieldState, TFieldEvent } from './fieldEngine';
import { stepField, setFieldMove, fieldThrowBall, fieldPartnerAttack, fieldUseAssist } from './fieldEngine';
import { renderField } from './fieldRender';
import { T_MAPS, SPECIES_MAP, T_ITEM_MAP } from './tData';
import { assetUrl } from '../game/config';
import type { TAudio } from './tAudio';

interface Props {
  field: TFieldState;
  audio: TAudio;
  onFieldEvents: (evs: TFieldEvent[]) => void;
  onItemsSync: (items: Record<string, number>) => void;
  onExit: () => void;
  onSwitchMap: (mapId: string) => void;
  unlockedMapIds: string[];
  modalPause: boolean;
  catchBanner: { name: string; speciesId: string; shiny: boolean; toWhere: 'party' | 'box'; art: string } | null;
  onCloseCatchBanner: () => void;
}

export const TamerFieldView: React.FC<Props> = ({
  field, audio, onFieldEvents, onItemsSync, onExit, onSwitchMap, unlockedMapIds, modalPause, catchBanner, onCloseCatchBanner,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const joyRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fastCapRef = useRef(1);
  const [fastCap, setFastCap] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const toastTimer = useRef<number | null>(null);
  const cbRef = useRef({ onFieldEvents, onItemsSync, modalPause });
  cbRef.current = { onFieldEvents, onItemsSync, modalPause };

  const map = T_MAPS.find((m) => m.id === field.mapId) || T_MAPS[0];

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // 键盘控制
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (cbRef.current.modalPause) return;
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (k === 'j') {
        const r = fieldPartnerAttack(field);
        if (!r.ok && r.reason) showToastRef.current(r.reason);
        audio.unlock();
      } else if (k === ' ' || k === 'l' || k === 'k') {
        e.preventDefault();
        const r = fieldThrowBall(field, field.selectedBallId);
        if (!r.ok && r.reason) showToastRef.current(r.reason);
        audio.unlock();
      } else if (k === 'f') {
        const r = fieldUseAssist(field, 'food');
        if (!r.ok && r.reason) showToastRef.current(r.reason);
      } else if (k === 'g') {
        const r = fieldUseAssist(field, 'spray');
        if (!r.ok && r.reason) showToastRef.current(r.reason);
      } else if (k === '1') { field.selectedBallId = 'ball_std'; audio.click(); }
      else if (k === '2') { field.selectedBallId = 'ball_super'; audio.click(); }
      else if (k === '3') { field.selectedBallId = 'ball_elem'; audio.click(); }
    };
    const up = (e: KeyboardEvent) => { keysRef.current.delete(e.key.toLowerCase()); };
    const blur = () => { keysRef.current.clear(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [field, audio]);

  // 主循环
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let vw = wrap.clientWidth || 800;
    let vh = wrap.clientHeight || 500;
    let dpr = Math.min(2, window.devicePixelRatio || 1);
    const applySize = () => {
      vw = wrap.clientWidth || 800;
      vh = wrap.clientHeight || 500;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(vw * dpr);
      canvas.height = Math.round(vh * dpr);
    };
    applySize();
    const ro = new ResizeObserver(applySize);
    ro.observe(wrap);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      field.paused = cbRef.current.modalPause;
      if (!field.paused) {
        // 汇总键盘与摇杆
        const ks = keysRef.current;
        let kx = 0, ky = 0;
        if (ks.has('w') || ks.has('arrowup')) ky -= 1;
        if (ks.has('s') || ks.has('arrowdown')) ky += 1;
        if (ks.has('a') || ks.has('arrowleft')) kx -= 1;
        if (ks.has('d') || ks.has('arrowright')) kx += 1;
        const mx = joyRef.current.x !== 0 || joyRef.current.y !== 0 ? joyRef.current.x : kx;
        const my = joyRef.current.x !== 0 || joyRef.current.y !== 0 ? joyRef.current.y : ky;
        setFieldMove(field, mx, my);
        if (field.activeCap) field.activeCap.speedMult = fastCapRef.current;
        stepField(field, dt);
      }
      if (field.events.length > 0) {
        const evs = field.events.splice(0);
        for (const e of evs) {
          if (e.type === 'throwBall') audio.throwBall();
          else if (e.type === 'absorb') audio.absorb();
          else if (e.type === 'shake') audio.shake();
          else if (e.type === 'partnerHit') audio.hit();
          else if (e.type === 'ballMiss' || e.type === 'notice') {
            if (e.text) showToastRef.current(e.text);
            audio.click();
          }
        }
        cbRef.current.onFieldEvents(evs);
      }
      if (field.itemsDirty) {
        field.itemsDirty = false;
        cbRef.current.onItemsSync({ ...field.items });
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderField(ctx, field, vw, vh);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [field, audio]);

  // 画布鼠标瞄准与点击投球
  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const camX = Math.max(0, Math.min(Math.max(0, 1560 - rect.width), field.px - rect.width / 2));
    const camY = Math.max(0, Math.min(Math.max(0, 1020 - rect.height), field.py - rect.height / 2));
    const wx = e.clientX - rect.left + camX;
    const wy = e.clientY - rect.top + camY;
    field.aimX = wx; field.aimY = wy; field.aimValid = true;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    audio.unlock();
    handlePointerMove(e as unknown as React.PointerEvent<HTMLCanvasElement>);
    const r = fieldThrowBall(field, field.selectedBallId);
    if (!r.ok && r.reason) showToast(r.reason);
  };

  // 摇杆指针逻辑
  const joyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoy(e);
  };
  const updateJoy = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const maxR = rect.width * 0.34;
    const len = Math.hypot(dx, dy);
    if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
    joyRef.current = { x: dx / maxR, y: dy / maxR };
    setJoyKnob({ x: dx, y: dy });
  };
  const joyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    joyRef.current = { x: 0, y: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const itemCount = (id: string) => field.items[id] || 0;
  const selBall = T_ITEM_MAP[field.selectedBallId] || T_ITEM_MAP.ball_std;
  const selBallCount = itemCount(field.selectedBallId);

  return (
    <div className="tf-wrap" data-testid="tamer-field-screen">
      <div className="tf-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="tf-canvas"
          data-testid="tfield-canvas"
          onPointerMove={handlePointerMove}
          onClick={handleCanvasClick}
        />
      </div>

      {/* 顶部浮动工具栏 */}
      <div className="tf-topbar">
        <div className="tf-map-title">
          <span className="tf-map-pill">{map.name}</span>
          <span className="tf-map-sub">{map.subtitle}</span>
        </div>
        <div className="tf-top-actions">
          <button
            className={`t-btn sm ${fastCap ? 'gold' : 'ghost'}`}
            onClick={() => { fastCapRef.current = fastCap ? 1 : 3; setFastCap(!fastCap); }}
            data-testid="tfield-speed-btn"
          >
            <Gauge size={13} /> 摇晃{fastCap ? '3×' : '1×'}
          </button>
          <button className="t-btn sm red" onClick={onExit} data-testid="tfield-exit-btn">
            <LogOut size={13} /> 返回营地
          </button>
        </div>
      </div>

      {/* 切换区域小签 */}
      <div className="tf-map-tabs">
        {T_MAPS.map((m) => {
          const unlocked = unlockedMapIds.includes(m.id);
          return (
            <button
              key={m.id}
              className={`tf-map-tab ${m.id === map.id ? 'active' : ''}`}
              disabled={!unlocked}
              title={unlocked ? m.specialNote : `需要集齐 ${m.unlockBadges} 枚道馆徽章解锁（当前区域尚未开放）`}
              onClick={() => { onSwitchMap(m.id); audio.click(); }}
              data-testid={`map-tab-${m.id}`}
            >
              {unlocked ? '' : '🔒 '}{m.name}
            </button>
          );
        })}
      </div>

      {/* 提示卡 */}
      <div className="tf-guide-card">
        <strong>契约四步：</strong>① 靠近魔物点「伙伴协战」压血（最低留 1 HP）→ ② 可投喂点心/喷麻痹 → ③ 对准魔物点「投出封印球」（或点草地）→ ④ 等 3 摇叮铃！
        <div style={{ marginTop: 4, color: '#fde047' }}>头顶「捕获 %」= 当前选中球的实时成功率（绿字=最佳时机）· 金色光圈魔物是稀有怪，💤 熟睡怪更好抓！</div>
      </div>

      {/* 捕获成功祝贺卡（不阻塞操作，自动或手动关闭） */}
      {catchBanner && (
        <div className="tf-catch-banner" data-testid="catch-banner">
          <img src={assetUrl(catchBanner.art)} alt={catchBanner.name} />
          <div>
            <div className="tf-catch-title">✦ 契约缔结成功！{catchBanner.shiny ? '（稀有闪光异色！）' : ''}</div>
            <div className="tf-catch-sub">{catchBanner.name} 加入了你的{ catchBanner.toWhere === 'party' ? '随行小队' : '星灵仓库' } · 全队共享经验提升！</div>
          </div>
          <button className="t-btn sm ghost" onClick={onCloseCatchBanner} data-testid="catch-banner-close">太好了</button>
        </div>
      )}

      {toast && <div className="tf-toast" data-testid="tfield-toast">{toast}</div>}

      {/* 虚拟摇杆 */}
      <div
        className="tf-joystick"
        data-testid="field-joystick"
        onPointerDown={joyStart}
        onPointerMove={(e) => { if (e.buttons > 0) updateJoy(e); }}
        onPointerUp={joyEnd}
        onPointerCancel={joyEnd}
      >
        <div className="tf-joy-knob" style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }} />
      </div>

      {/* 底部快捷热栏 */}
      <div className="tf-hotbar" data-testid="field-hotbar">
        <div className="tf-balls">
          {['ball_std', 'ball_super', 'ball_elem'].map((bid, idx) => {
            const b = T_ITEM_MAP[bid];
            const active = field.selectedBallId === bid;
            return (
              <button
                key={bid}
                className={`tf-ball-pick ${active ? 'active' : ''}`}
                onClick={() => { field.selectedBallId = bid; audio.click(); setToast(`${b.name}：${b.desc}`); if (toastTimer.current) window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(null), 2400); }}
                data-testid={`ball-pick-${bid}`}
                title={`快捷键 ${idx + 1} · ${b.desc}`}
              >
                <span className="b-ico">{b.icon}</span>
                <span className="b-txt">{idx + 1}号球<br /><strong>×{itemCount(bid)}</strong></span>
              </button>
            );
          })}
        </div>
        <div className="tf-actions">
          <button className="tf-act-btn atk" onClick={() => { audio.unlock(); const r = fieldPartnerAttack(field); if (!r.ok && r.reason) showToast(r.reason); }} data-testid="field-attack-btn">
            <Zap size={16} /> 伙伴协战<small>J 键 · 压血留 1HP</small>
          </button>
          <button className="tf-act-btn food" onClick={() => { audio.unlock(); const r = fieldUseAssist(field, 'food'); if (!r.ok && r.reason) showToast(r.reason); }} data-testid="field-food-btn">
            <Heart size={16} /> 蜂蜜点心 ×{itemCount('food')}<small>F 键 · 捕捉+55%</small>
          </button>
          <button className="tf-act-btn spray" onClick={() => { audio.unlock(); const r = fieldUseAssist(field, 'spray'); if (!r.ok && r.reason) showToast(r.reason); }} data-testid="field-spray-btn">
            <Sparkles size={16} /> 麻痹喷雾 ×{itemCount('spray')}<small>G 键 · 定身+35%</small>
          </button>
          <button
            className="tf-act-btn throw"
            disabled={selBallCount <= 0}
            onClick={() => { audio.unlock(); const r = fieldThrowBall(field, field.selectedBallId); if (!r.ok && r.reason) showToast(r.reason); }}
            data-testid="field-throw-btn"
          >
            <span style={{ fontSize: 20 }}>{selBall.icon}</span> 投出封印球 ×{selBallCount}<small>空格键 / 点击地面瞄准投掷</small>
          </button>
        </div>
      </div>
      <div style={{ display: 'none' }}>{SPECIES_MAP ? '' : ''}</div>
    </div>
  );
};
