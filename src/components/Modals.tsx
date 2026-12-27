import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Crosshair, RotateCcw, Home, Play, Trophy, Sparkles, ArrowRight, Heart, Coins } from 'lucide-react';
import { bridge } from '@/game/bridge';
import { HudSnapshot } from '@/game/types';
import { assetUrl } from '@/game/config';
import { BLESSINGS, CODEX, GALLERY_ITEMS } from '@/game/content';
import { Glyph, speakerImg, SPEAKER_META } from './GameIcons';

function LevelBadge({ level, max }: { level: number; max: number }) {
  if (max > 10) return <span className="lv-badge-small">补给</span>;
  return (
    <div className="lv-pips">
      {Array.from({ length: max }).map((_, i) => <span key={i} className={`pip ${i < level ? 'on' : ''}`} />)}
    </div>
  );
}

export const LevelUpModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Digit1') bridge.actions.selectBlessing(0);
      if (e.code === 'Digit2') bridge.actions.selectBlessing(1);
      if (e.code === 'Digit3') bridge.actions.selectBlessing(2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const curLv = (id: string) => snap.buffs.find((b) => b.id === id)?.level || 0;

  return (
    <div className="modal-backdrop levelup-backdrop">
      <div className="levelup-wrap">
        <div className="modal-eyebrow"><Sparkles size={14} /> 魔晶共鸣 · LEVEL UP</div>
        <h2 className="modal-title">选择一枚魔导刻印</h2>
        <p className="modal-sub">旅团等级提升至 <b>Lv.{snap.level}</b> —— 点击卡片或按 1 / 2 / 3 立即生效</p>
        <div className="three-cards">
          {snap.levelOptions.map((b, i) => (
            <button key={b.id + i} className="pick-card bevel-panel" onClick={() => bridge.actions.selectBlessing(i)}>
              <div className="pick-key">快捷键 {i + 1}</div>
              <div className="pick-icon"><Glyph name={b.icon} size={34} /></div>
              <h3>{b.name}</h3>
              <LevelBadge level={curLv(b.id) + 1} max={b.maxLevel} />
              <p>{b.desc}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const CampModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const ev = snap.campEvent;
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => { setLineIdx(0); }, [ev?.id]);
  if (!ev) return null;

  const line = ev.intro[lineIdx];
  const allRead = lineIdx >= ev.intro.length;
  const meta = line ? (SPEAKER_META[line.speaker] || SPEAKER_META.narrator) : null;

  return (
    <div className="modal-backdrop camp-backdrop">
      <div className="camp-layout bevel-panel">
        <div className="camp-image-col">
          <img src={ev.image} alt={ev.title} />
          <div className="camp-image-caption">{ev.eyebrow} · 旅途记忆已记录</div>
        </div>
        <div className="camp-text-col">
          <div className="modal-eyebrow">{ev.eyebrow}</div>
          <h2>{ev.title}</h2>

          {!allRead && line ? (
            <div className="camp-dialogue-box" onClick={() => setLineIdx((i) => i + 1)} style={{ cursor: 'pointer' }}>
              <div className="camp-line-head">
                {line.speaker !== 'narrator' && meta?.img && <img src={speakerImg(line.speaker)} alt="" className="mini-avatar" />}
                <strong style={{ color: meta?.color }}>{meta?.name}</strong>
                <span className="line-count">{lineIdx + 1} / {ev.intro.length}</span>
              </div>
              <p>{line.text}</p>
              <div className="dialogue-next-hint">点击对话框继续 ▼</div>
            </div>
          ) : (
            <div className="camp-options">
              <p className="camp-choose-label">篝火渐暖，选择今晚的整备方针（选定后进入魔法书工坊）：</p>
              {ev.options.map((opt, i) => (
                <button key={i} className="camp-option-card" onClick={() => bridge.actions.campChoose(i)}>
                  <div className="camp-opt-top"><strong>{opt.label}</strong><ArrowRight size={16} /></div>
                  <div className="camp-opt-desc">{opt.desc}</div>
                  <div className="camp-opt-effect">✦ {opt.effectText}</div>
                </button>
              ))}
            </div>
          )}

          {!allRead && (
            <button className="ghost-btn camp-skip-btn" onClick={() => setLineIdx(ev.intro.length)}>直接看选项 →</button>
          )}
        </div>
      </div>
    </div>
  );
};

export const ShopModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter') bridge.actions.leaveShop();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const healCost = snap.shopHealCost;

  return (
    <div className="modal-backdrop shop-backdrop">
      <div className="shop-wrap bevel-panel">
        <div className="shop-head">
          <div>
            <div className="modal-eyebrow">GRIMOIRE ATELIER · 营地整备</div>
            <h2 className="shop-title">王立魔法书工坊</h2>
            <p className="modal-sub">伊蕾娜：「终身保修是不可能的，但价格绝对公道——大概吧。」</p>
          </div>
          <div className="shop-wallet">
            <Coins size={22} /> <span>{snap.gold}</span>
            <small>持有金币</small>
          </div>
        </div>

        <div className="shop-grid">
          {snap.shopItems.map((item, i) => {
            const curLv = snap.buffs.find((b) => b.id === item.relic.id)?.level || 0;
            const disabled = item.sold || snap.gold < item.cost;
            return (
              <div key={item.relic.id + i} className={`shop-card bevel-sm ${item.sold ? 'is-sold' : ''}`}>
                <div className="shop-card-icon"><Glyph name={item.relic.icon} size={32} /></div>
                <h3>{item.relic.name}</h3>
                <div className="shop-sub">{item.relic.subtitle}</div>
                <LevelBadge level={item.sold ? curLv : curLv + 1} max={item.relic.maxLevel} />
                <p className="shop-desc">{item.relic.desc(item.sold ? curLv - 1 : curLv)}</p>
                <button className={`buy-btn ${disabled ? '' : 'can-buy'}`} onClick={() => bridge.actions.buyRelic(i)} disabled={disabled}>
                  {item.sold ? '已收录进背包' : <><Coins size={14} /> {item.cost} G 购入</>}
                </button>
              </div>
            );
          })}

          <div className="shop-card heal-card bevel-sm">
            <div className="shop-card-icon"><Glyph name="heart" size={32} /></div>
            <h3>热炖菜与旅行口粮</h3>
            <div className="shop-sub">伊蕾娜亲手炖的那一锅</div>
            <div className="hp-inline"><Heart size={14} color="#fb7185" /> 当前生命 {snap.hp} / {snap.maxHp}</div>
            <p className="shop-desc">立即恢复 <b>{snap.shopHealAmount}</b> 点生命值。在踏入下一片魔物领地前暖饱肚子。</p>
            <button
              className={`buy-btn ${snap.gold >= healCost && snap.hp < snap.maxHp ? 'can-buy' : ''}`}
              onClick={() => bridge.actions.buyShopHeal()}
              disabled={snap.gold < healCost || snap.hp >= snap.maxHp}
            >
              {snap.hp >= snap.maxHp ? '生命已满 · 无需进食' : <><Coins size={14} /> {healCost} G 享用</>}
            </button>
          </div>
        </div>

        <div className="shop-foot">
          <div className="shop-owned-count">已持有 {snap.buffs.length} 种魔法书与刻印 · 战斗加成实时生效</div>
          <button className="primary-cta gold-cta" onClick={() => bridge.actions.leaveShop()}>
            整备完毕，出发下一幕 <ArrowRight size={18} />
            <span className="key-cap">ENTER</span>
          </button>
        </div>
      </div>
    </div>
  );
};

const ControlsSummary: React.FC = () => (
  <div className="help-grid-mini">
    <div><b>WASD / 方向键</b><span>移动位置</span></div>
    <div><b>左键按住 / 自动瞄准</b><span>魔法射击（右上角可切换自瞄）</span></div>
    <div><b>Space / Shift</b><span>扫帚闪避冲刺（短暂无敌）</span></div>
    <div><b>Q / Tab / 点击头像</b><span>切换出战魔女（触发入场冲击技）</span></div>
    <div><b>F / 鼠标右键</b><span>专属特技：灰之旋风 / 防御障壁</span></div>
    <div><b>E</b><span>共鸣满释放「星夜解放」；终局按住对抗天秤</span></div>
    <div><b>1 / 2</b><span>菲伦连发魔弹援护 / 沙耶药水金币补给</span></div>
    <div><b>V / 左上元素徽章</b><span>切换魔弹元素附魔（风/火/雷/水/冰/草/岩），触发星月反应</span></div>
    <div><b>3 / 4</b><span>桐人「星爆气流斩」 / 亚丝娜「圣母圣咏」（可回血）</span></div>
    <div><b>C / 同时按 Q+E</b><span>合体槽满时释放双人合体奥义特写「灰星终结 · 极天一线」</span></div>
    <div><b>Esc / P</b><span>暂停 / 继续旅途</span></div>
  </div>
);

export const PauseModal: React.FC<{ snap: HudSnapshot; onOpenHelp: () => void }> = ({ snap, onOpenHelp }) => (
  <div className="modal-backdrop">
    <div className="pause-panel bevel-panel">
      <div className="modal-eyebrow">PAUSED · 旅途小憩</div>
      <h2 className="modal-title">旅途暂歇</h2>
      <p className="modal-sub">扫帚悬停在半空，魔物们也暂时屏住了呼吸。</p>

      <ControlsSummary />

      <div className="pause-toggles">
        <button className="ghost-btn" onClick={() => bridge.actions.toggleMute()}>
          {snap.muted ? <VolumeX size={15} /> : <Volume2 size={15} />} {snap.muted ? '当前静音' : '音乐与音效开启'}
        </button>
        <button className="ghost-btn" onClick={() => bridge.actions.toggleAutoAim()}>
          <Crosshair size={15} /> 自动瞄准：{snap.autoAim ? '开启' : '关闭'}
        </button>
        <button className="ghost-btn" onClick={onOpenHelp}>详细魔法说明</button>
      </div>

      <div className="modal-btn-col">
        <button className="primary-cta gold-cta" onClick={() => bridge.actions.resume()}><Play size={17} /> 继续旅途（Esc）</button>
        <div className="pause-secondary-row">
          <button className="ghost-btn" onClick={() => bridge.actions.retryCurrentAct()}><RotateCcw size={14} /> 重打本幕（保留构筑）</button>
          <button className="ghost-btn" onClick={() => bridge.actions.returnToTitle()}><Home size={14} /> 回到标题</button>
        </div>
      </div>
    </div>
  </div>
);

export const GameOverModal: React.FC<{ snap: HudSnapshot }> = ({ snap }) => (
  <div className="modal-backdrop defeat-backdrop">
    <div className="result-panel defeat-panel bevel-panel">
      <div className="modal-eyebrow" style={{ color: '#fb7185' }}>TRAVEL LOG · 旅途暂时画下逗号</div>
      <h2 className="modal-title">魔力耗尽，扫帚落地了</h2>
      <p className="defeat-quote">「别在意，旅途就是会有写坏的一页。只要那一页还没撕掉，故事就还能接着写。」—— 伊蕾娜</p>
      <StatsBlock snap={snap} />
      <div className="modal-btn-col">
        <button className="primary-cta gold-cta" onClick={() => bridge.actions.retryCurrentAct()}>
          <RotateCcw size={17} /> 原地重整旗鼓 · 重打本幕
        </button>
        <p className="tiny-note">重打本幕将保留当前等级、魔法书与金币（仅少量修理损耗），并回满生命。</p>
        <div className="pause-secondary-row">
          <button className="ghost-btn" onClick={() => bridge.actions.startStory(snap.difficulty, snap.runMode)}>重新开始整段旅途</button>
          <button className="ghost-btn" onClick={() => bridge.actions.returnToTitle()}><Home size={14} /> 回到标题</button>
        </div>
      </div>
    </div>
  </div>
);

const StatsBlock: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const s = snap.victoryStats;
  if (!s) return null;
  const mins = Math.floor(s.timeSec / 60);
  const secs = s.timeSec % 60;
  return (
    <div className="stats-grid">
      <div><small>旅途用时</small><strong>{mins}:{String(secs).padStart(2, '0')}</strong></div>
      <div><small>讨伐魔物</small><strong>{s.kills}</strong></div>
      <div><small>旅团等级</small><strong>Lv.{s.level}</strong></div>
      <div><small>收集金币</small><strong>{s.goldEarned}</strong></div>
    </div>
  );
};

export const VictoryModal: React.FC<{ snap: HudSnapshot; onOpenGallery: () => void }> = ({ snap, onOpenGallery }) => (
  <div className="modal-backdrop victory-backdrop">
    <div className="victory-bg" style={{ backgroundImage: `url(${assetUrl(snap.runMode === 'sao' ? 'art/sao_final.jpg' : 'art/key_art.jpg')})` }} />
    <div className="result-panel victory-panel bevel-panel">
      <div className="modal-eyebrow" style={{ color: snap.runMode === 'sao' ? '#34d399' : '#f0b929' }}><Trophy size={16} /> {snap.runMode === 'sao' ? 'SYSTEM CLEAR · 区域净化完成' : 'EPILOGUE · 书库与星光都属于旅人'}</div>
      <h2 className="modal-title">{snap.runMode === 'sao' ? '胜利！魔法与剑的交叉点' : '胜利！灰与青的旅途物语'}</h2>
      {snap.victoryStats && (
        <div className="rank-badge">
          <span>RANK</span>
          <strong>{snap.victoryStats.rank}</strong>
        </div>
      )}
      <StatsBlock snap={snap} />
      <div className="victory-relics">
        {snap.buffs.map((b) => <span key={b.id} className="buff-chip" title={b.name}><Glyph name={b.icon} size={14} />{b.level}</span>)}
      </div>
      <div className="modal-btn-col">
        <button className={`primary-cta ${snap.runMode === 'sao' ? 'sao-victory-cta' : 'gold-cta'}`} onClick={() => bridge.actions.startEndless(snap.difficulty)}>
          <Sparkles size={17} /> 乘胜追击 · 挑战无尽巡礼
        </button>
        <div className="pause-secondary-row">
          <button className="ghost-btn" onClick={() => bridge.actions.startStory(snap.difficulty, 'story')}>再演一遍故事</button>
          <button className="ghost-btn" onClick={onOpenGallery}>翻看旅绘画卷</button>
          <button className="ghost-btn" onClick={() => bridge.actions.returnToTitle()}>回标题</button>
        </div>
      </div>
    </div>
  </div>
);

export const GalleryModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'art' | 'codex'>('art');
  const [selected, setSelected] = useState(0);
  const item = GALLERY_ITEMS[selected];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop gallery-backdrop" onClick={onClose}>
      <div className="gallery-panel bevel-panel" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-head">
          <div className="gallery-tabs">
            <button className={tab === 'art' ? 'is-active' : ''} onClick={() => setTab('art')}>剧情画卷</button>
            <button className={tab === 'codex' ? 'is-active' : ''} onClick={() => setTab('codex')}>角色与魔物图鉴</button>
          </div>
          <button className="ghost-btn" onClick={onClose}>关闭（Esc）</button>
        </div>

        {tab === 'art' ? (
          <div className="gallery-body">
            <div className="gallery-main-view">
              <img src={item.src} alt={item.title} />
            </div>
            <div className="gallery-side">
              <span className="gallery-tag">{item.tag}</span>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
              <div className="gallery-thumbs">
                {GALLERY_ITEMS.map((g, i) => (
                  <button key={g.src} className={`thumb-btn ${i === selected ? 'is-active' : ''}`} onClick={() => setSelected(i)}>
                    <img src={g.src} alt={g.title} />
                    <span>{g.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="codex-grid">
            {CODEX.map((c) => (
              <div className="codex-card" key={c.id} style={{ borderColor: `${c.color}55` }}>
                <div className="codex-top"><span className="codex-dot" style={{ background: c.color }} /><h4>{c.title}</h4><span className="codex-role">{c.role}</span></div>
                <p>{c.desc}</p>
                <ul>{c.stats.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="help-panel bevel-panel" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-head">
          <h3 style={{ margin: 0 }}>操作与魔法系统指南</h3>
          <button className="ghost-btn" onClick={onClose}>明白了（Esc）</button>
        </div>
        <ControlsSummary />
        <div className="help-systems">
          <div>
            <h4 style={{ color: '#f0b929' }}>① 双魔女切换不是摆设</h4>
            <p>不出战的那位伙伴会在你身边跟随协战、自动开火。每次切换魔女会附带一次免费「入场冲击技」：切到伊蕾娜吹散敌弹并击退近敌，切到芙莉莲向四周发射穿透杀人魔法。冷却 3 秒左右，团战拉扯时多按 Q！</p>
          </div>
          <div>
            <h4 style={{ color: '#5eead4' }}>② 旋风反射 × 穿透长枪</h4>
            <p>伊蕾娜的「灰之旋风」能持续伤害周围魔物，更会把靠近的敌方魔弹转化为金色星弹反弹回去——面对弹幕密集的敌人有奇效。芙莉莲的「Zoltraak」则自带贯穿力，能无视重甲魔导兵正面的铁盾直接命中本体。</p>
          </div>
          <div>
            <h4 style={{ color: '#d69900' }}>③ 宝箱与宝箱怪</h4>
            <p>地图上掉落的木箱有的是真宝箱（开出一堆金币和药水），有的会突然张嘴咬人！切换芙莉莲出战时，她的「魔力感知」会让宝箱怪头顶露出紫色光点。击杀宝箱怪掉落大量金币——风险越高，钱袋越鼓。</p>
          </div>
          <div>
            <h4 style={{ color: '#e879f9' }}>④ 最终战「服从天秤」</h4>
            <p>阿乌拉血量降到四分之一以下时，她会展开黄金天秤进行最后挣扎。此时普通攻击打不穿她的结界——请<strong>按住键盘 E 或屏幕底部的「按住释放千年魔力」按钮</strong>，让芙莉莲的千年魔力压过天秤。注意持续按住并躲开漏网的紫色光弹！</p>
          </div>
          <div>
            <h4 style={{ color: '#f5d78e' }}>⑤ 双人合体奥义「灰星终结 · 极天一线」</h4>
            <p>左侧金色合体槽通过<strong>切换魔女、放特技、命中敌人和冲刺擦弹</strong>充能，满 100% 后按 <strong>C</strong>（最稳妥）、<strong>按住 Q 再按 E</strong>，或点击左侧合体按钮，即可触发三段演出：伊蕾娜张开风眼把周围怪物和弹幕全部吸进漩涡并卷碎敌弹，芙莉莲解除杀人魔法限制，锁定一条直线轰出巨型青色贯穿激光！演出期间全员无敌，结束后冲刺和特技立刻冷却完毕。想快速看伤害可点底部黑边右侧「跳过特写」，会直接跳到激光发射。单独点按 Q 切人、单独按 E 放大招不受合体槽影响。</p>
          </div>
          <div>
            <h4 style={{ color: '#34d399' }}>⑥ 刀剑神域特别篇与剑技援护</h4>
            <p>任何模式下都能用 <strong>3</strong> 呼叫<strong>桐人「星爆气流斩」</strong>（16 次瞬移十字连斩，无视护盾与圣剑格挡），用 <strong>4</strong> 呼叫<strong>亚丝娜「圣母圣咏」</strong>（11 次疾风突刺，收尾为你恢复 20 点生命），连击数会以 SAO 风格计数徽章显示在右上。<br />
            标题页进入<strong>「刀剑特别篇」</strong>将开启三关专属剧情：第 74 层数据森林裂隙（击杀 48 只魔物开启星门）→ 第 75 层迎战巨斧跳劈的<strong>狗头人领主</strong> → 顶层回廊对决<strong>「神圣剑」希兹克利夫残响</strong>（举金盾时减伤 80%，收盾瞬间会放「日蚀」圆环光刃与地面十字金线预警斩，注意离开金线！桐人亚丝娜的剑技可无视圣盾格挡）。</p>
          </div>
          <div>
            <h4 style={{ color: '#5eead4' }}>⑦ 星月元素反应、月矩力与星魂命座（新）</h4>
            <p>按 <strong>V</strong> 或点击左上「附魔」徽章在 风/火/雷/水/冰/草/岩 间切换魔弹元素。魔弹命中会给敌人挂上对应元素（头顶彩色圆点），下一次不同元素命中触发反应：火+水=蒸发、火+冰=融化（增幅高伤）、火+雷=超载爆炸击退、冰+雷=超导减防、水+雷=感电雷链、水+冰=冻结、风+任意=扩散传染、岩+元素=结晶护盾、草+水=绽放草原核、雷+草=原激化（之后雷/草触发超/蔓激化）。<br />
            魔女书工坊可购得<strong>「月矩力星盘」</strong>（感电→月感电、绽放→月绽放、结晶→月结晶），以及<strong>「星魂命座」C1–C6</strong>（魔弹数、穿透、暴击、充能、全伤觉醒）与元素精通祝福。剧变反应还会削减首领头顶橙色<strong>韧性条</strong>，打空触发「弱点击破 BREAK」，首领瘫痪 4.5 秒并受到 30% 额外伤害。标题页大厅还收录了《绝对防御（梅普露×莎莉）》与《元尊（周元×夭夭）》两款独立游戏！</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Re-export blessing lookup for completeness if needed externally
export const getBlessingName = (id: string) => BLESSINGS.find((b) => b.id === id)?.name || id;
