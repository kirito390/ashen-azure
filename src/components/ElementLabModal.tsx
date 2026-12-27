import React, { useEffect, useState } from 'react';
import { FlaskConical, Sparkles, X } from 'lucide-react';
import { ELEMENTS, ELEMENT_ORDER, LAB_MATRIX, LUNAR_CARDS, reactionBetween, ElementId } from '@/game/elements';

export const ElementLabModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = useState<'matrix' | 'lunar' | 'builds'>('matrix');
  const [sel, setSel] = useState<{ a: ElementId; b: ElementId }>({ a: 'pyro', b: 'hydro' });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const cell = LAB_MATRIX[sel.a][sel.b]!;
  const orderReaction = reactionBetween(sel.a, sel.b, { lunar: true });
  const revReaction = reactionBetween(sel.b, sel.a, { lunar: true });

  return (
    <div className="modal-backdrop lab-backdrop" onClick={onClose}>
      <div className="lab-panel bevel-panel" onClick={(e) => e.stopPropagation()}>
        <div className="gallery-head lab-head">
          <div className="lab-title-wrap">
            <FlaskConical size={20} color="#5eead4" />
            <div>
              <h3>元素反应实验室</h3>
              <p>星月高等元素论 · 点击矩阵任意交叉格查看反应公式与实战口诀</p>
            </div>
          </div>
          <button className="ghost-btn" onClick={onClose}><X size={15} /> 关闭（Esc）</button>
        </div>

        <div className="lab-tabs-bar">
          <button className={tab === 'matrix' ? 'is-active' : ''} onClick={() => setTab('matrix')}>7×7 元素反应矩阵</button>
          <button className={tab === 'lunar' ? 'is-active' : ''} onClick={() => setTab('lunar')}>月矩力 · 弱点击破 · 命座</button>
          <button className={tab === 'builds' ? 'is-active' : ''} onClick={() => setTab('builds')}>双子实战流派推荐</button>
        </div>

        {tab === 'matrix' && (
          <div className="lab-body">
            <div className="elem-matrix-scroll">
              <div className="elem-matrix" role="grid" aria-label="元素反应矩阵">
                <div className="em-corner">附着↓<br />触发→</div>
                {ELEMENT_ORDER.map((b) => (
                  <div key={`col-${b}`} className={`em-head ${sel.b === b ? 'is-sel-col' : ''}`} style={{ color: ELEMENTS[b].color, borderColor: `${ELEMENTS[b].color}55` }}>
                    <b>{ELEMENTS[b].glyph}</b><span>{ELEMENTS[b].name}</span>
                  </div>
                ))}
                {ELEMENT_ORDER.map((a) => (
                  <React.Fragment key={`row-${a}`}>
                    <div className={`em-rowhead ${sel.a === a ? 'is-sel-row' : ''}`} style={{ color: ELEMENTS[a].color, borderColor: `${ELEMENTS[a].color}55` }}>
                      <b>{ELEMENTS[a].glyph}</b><span>{ELEMENTS[a].name}附着</span>
                    </div>
                    {ELEMENT_ORDER.map((b) => {
                      const c = LAB_MATRIX[a][b]!;
                      const active = sel.a === a && sel.b === b;
                      const related = sel.a === a || sel.b === b;
                      const isSame = a === b;
                      return (
                        <button
                          key={`${a}-${b}`}
                          className={`em-cell ${active ? 'is-active' : ''} ${related ? 'is-related' : ''} ${isSame ? 'is-same' : ''}`}
                          style={{ color: c.color, borderColor: active ? c.color : undefined }}
                          onClick={() => setSel({ a, b })}
                          title={`${ELEMENTS[a].name}附着 + ${ELEMENTS[b].name}触发 → ${c.name}`}
                        >
                          {isSame ? <span className="em-resonance">共鸣</span> : <span className="em-cell-name">{c.name.replace('（风岩不扩散）', '').replace('（草岩共存）', '').replace('（草冰/草风）', '').slice(0, 4)}</span>}
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>
              <p className="em-axis-note">纵轴 = 敌人身上已附着的元素；横轴 = 本次攻击打来的元素。<b>顺序很重要</b>（例如水打火 2.0 倍、火打水仅 1.5 倍）！</p>
            </div>

            <div className="lab-detail" style={{ borderColor: `${cell.color}55` }}>
              <div className="lab-pair-badges">
                <span className="el-chip" style={{ background: `${ELEMENTS[sel.a].color}22`, color: ELEMENTS[sel.a].color, borderColor: ELEMENTS[sel.a].color }}>{ELEMENTS[sel.a].name}附着</span>
                <span className="lab-plus">+</span>
                <span className="el-chip" style={{ background: `${ELEMENTS[sel.b].color}22`, color: ELEMENTS[sel.b].color, borderColor: ELEMENTS[sel.b].color }}>{ELEMENTS[sel.b].name}触发</span>
              </div>
              <h3 className="lab-res-name" style={{ color: cell.color }}>{cell.name}</h3>
              <span className="lab-kind-pill" style={{ color: cell.color, borderColor: `${cell.color}66` }}>{cell.kind}</span>
              <p className="lab-tip">{cell.tip}</p>

              {cell.kind.includes('增幅') && (
                <div className="lab-mult-compare">
                  <div><small>当前顺序倍率</small><strong>{orderReaction?.mult.toFixed(1)}×</strong></div>
                  <div><small>反向顺序倍率</small><strong>{revReaction?.mult.toFixed(1)}×</strong></div>
                </div>
              )}
              {orderReaction && orderReaction.id === 'lunar_electro' && null}

              <div className="lab-game-tip">
                <strong>在《灰与葬送》里怎么用？</strong>
                <p>战斗中按 <b>V</b>（或点击左上元素徽章）切换你的魔弹附魔。跟随的伙伴会自动发出异元素魔弹：你玩伊蕾娜时芙莉莲射冰锥（配风扩散冰、配火打融化、配水冻结、配雷超导）；切芙莉莲出战时伊蕾娜射风星（配你附魔的火/水/雷自动扩散传染全场）。购买「月矩力星盘」后感电、绽放、结晶自动进阶为月系大招级反应。</p>
              </div>
            </div>
          </div>
        )}

        {tab === 'lunar' && (
          <div className="lab-cards-scroll">
            <div className="lunar-grid">
              {LUNAR_CARDS.map((c) => (
                <div key={c.name} className="lunar-card" style={{ borderColor: `${c.color}55` }}>
                  <div className="lunar-card-head" style={{ color: c.color }}><Sparkles size={15} /> <h4>{c.name}</h4></div>
                  <div className="lunar-req">{c.req}</div>
                  <p>{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'builds' && (
          <div className="lab-cards-scroll">
            <div className="lunar-grid builds">
              {[
                { name: '永冻冰风控场流', color: '#67e8f9', tag: '水 + 冰 + 风', desc: 'V 切到【水】附魔连续射击给怪物挂水，切芙莉莲出战（伙伴冰锥自动冻结）或自己按 V 切【冰】冻结小怪，再按 V 切【风】（伊蕾娜本命）吹起灰之旋风把冻结群怪卷碎。首领控不住也会被重度减速。' },
                { name: '月感电雷海链电流', color: '#c4b5fd', tag: '月感电 · 对群之王', desc: '工坊购入「月矩力星盘」后，V 切【水】射一轮挂水，再切【雷】扫射——每次命中都落银紫月相雷刃并在 6 只怪之间闪电链弹射，范围月华冲击清场极快，对首领韧性削弱也极高。' },
                { name: '蒸发融化核爆流', color: '#fb7185', tag: '增幅反应 · 秒首领', desc: 'V 切【冰】或【水】给首领打底，立刻切【火】（火打冰融化 2.0 倍）或用芙莉莲冰锥打底切水/火触发 2.0 倍蒸发。搭配圣遗物「翠影元素杯」和祝福「元素精通沙漏」「星月增幅咒式」叠高精通，单发伤害翻数倍。' },
                { name: '激化草雷机关枪', color: '#bef264', tag: '原激化 → 超激化', desc: 'V 切【草】给敌群挂上原激化领域（紫色态持续 6.5 秒），紧接着切【雷】疯狂射击——每一发雷弹都触发 1.45 倍「超激化」增幅，配合星魂 C2 魔弹 +1 与元素精通杯，形成密集紫色闪电弹幕。' },
                { name: '结晶站撸堡垒流', color: '#fbbf24', tag: '岩结晶护盾', desc: 'V 切【岩】，先让伙伴或上一发魔弹给怪挂火/水/雷/冰，再用岩弹触发「结晶」立刻给自己套晶片护盾（持有「月矩力星盘」时升级成 5.5 秒月华晶盾 + 范围月华震波）。护盾与芙莉莲 F 障壁无缝衔接，站撸弹幕不掉血。' },
                { name: '星魂 C6 全元素主宰', color: '#fde047', tag: '终局毕业构筑', desc: '工坊多次购入「星魂命座」叠到 C6（全伤 +58%、魔弹 +1、穿透 +1、暴击 +12%、充能 +35%），再买「月矩力星盘」和「元素杯」。战斗中一边按 V 轮转元素触发月感电/绽放，一边按 C 释放「灰星终结 · 极天一线」合体奥义秒杀首领。' },
              ].map((b) => (
                <div key={b.name} className="lunar-card" style={{ borderColor: `${b.color}55` }}>
                  <div className="lunar-card-head" style={{ color: b.color }}><FlaskConical size={15} /> <h4>{b.name}</h4></div>
                  <div className="lunar-req" style={{ color: b.color }}>{b.tag}</div>
                  <p>{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
