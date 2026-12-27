import React from 'react';
import { FastForward } from 'lucide-react';
import { bridge } from '@/game/bridge';
import { HudSnapshot } from '@/game/types';
import { assetUrl } from '@/game/config';

type CutinData = NonNullable<HudSnapshot['cutin']>;

export const ComboCutin: React.FC<{ cutin: CutinData }> = ({ cutin }) => {
  const isElaina = cutin.stage === 'elaina';
  const img = assetUrl(isElaina ? 'art/cutin_elaina.jpg' : 'art/cutin_frieren.jpg');

  return (
    <div className={`cutin-layer ${isElaina ? 'stage-elaina' : 'stage-frieren'}`} aria-live="polite">
      <div className="cutin-tint" />
      <div className="cutin-letterbox top" />
      <div className="cutin-letterbox bottom" />

      <div className={`cutin-banner ${isElaina ? 'left gold' : 'right cyan'}`} key={cutin.stage}>
        <div className="cutin-art" style={{ backgroundImage: `url(${img})` }} />
        <div className="cutin-scanlines" />
        <div className="cutin-banner-shade" />
        <div className="cutin-edge-bar" />
        <div className="cutin-copy">
          <div className="cutin-kicker">DUO ULTIMATE · {isElaina ? 'WIND SPIRIT' : 'LIMIT OFF'}</div>
          <div className="cutin-sub">{cutin.sub}</div>
          <div className="cutin-title">{cutin.title}</div>
          <div className="cutin-quote">「{cutin.quote}」</div>
        </div>
      </div>

      <div className="cutin-stage-pill" key={`pill-${cutin.stage}`}>
        <span className="step on">① 风眼聚灵</span>
        <span className="sep">→</span>
        <span className={`step ${!isElaina ? 'on' : ''}`}>② 限定解除</span>
        <span className="sep">→</span>
        <span className={`step ${!isElaina ? 'glow' : ''}`}>③ 极天一线</span>
      </div>

      <div className="cutin-bottom-left">SYSTEM // 双人魔力回路同频 · 演出期间全员无敌 · 命中后重置冲刺与特技冷却</div>

      <button
        type="button"
        className="cutin-skip-btn"
        onClick={(e) => { e.stopPropagation(); bridge.actions.skipCutin(); }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <FastForward size={13} /> 跳过特写 »
      </button>
    </div>
  );
};
