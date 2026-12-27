// Seven-element & lunar reaction system inspired by Genshin Impact (incl. 6.x lunar mechanics).
export type ElementId = 'pyro' | 'hydro' | 'electro' | 'cryo' | 'anemo' | 'geo' | 'dendro';

export interface ElementInfo {
  id: ElementId;
  name: string;
  en: string;
  glyph: string;
  color: string;
  hex: number;
  desc: string;
}

export const ELEMENT_ORDER: ElementId[] = ['anemo', 'pyro', 'electro', 'hydro', 'cryo', 'dendro', 'geo'];

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  anemo: { id: 'anemo', name: '风', en: 'ANEMO', glyph: '风', color: '#5eead4', hex: 0x5eead4, desc: '自由与旋风之力：与火/水/雷/冰触发「扩散」，将元素撒向整片战场。伊蕾娜的本命元素。' },
  pyro: { id: 'pyro', name: '火', en: 'PYRO', glyph: '炎', color: '#fb7185', hex: 0xfb7185, desc: '烈焰与爆裂之力：与水触发「蒸发」、与冰「融化」、与雷「超载」、与草「燃烧」。' },
  electro: { id: 'electro', name: '雷', en: 'ELECTRO', glyph: '雷', color: '#c084fc', hex: 0xc084fc, desc: '雷霆与鸣神之力：与水「感电」、与冰「超导」、与火「超载」、与草「激化」。' },
  hydro: { id: 'hydro', name: '水', en: 'HYDRO', glyph: '水', color: '#38bdf8', hex: 0x38bdf8, desc: '流水与丰沛之力：与火「蒸发」（2.0 倍增幅）、与冰「冻结」、与雷「感电」、与草「绽放」。' },
  cryo: { id: 'cryo', name: '冰', en: 'CRYO', glyph: '冰', color: '#a5f3fc', hex: 0xa5f3fc, desc: '霜雪与静谧之力：与水「冻结」控场、与火「融化」、与雷「超导」减防。芙莉莲的常伴元素。' },
  dendro: { id: 'dendro', name: '草', en: 'DENDRO', glyph: '草', color: '#a3e635', hex: 0xa3e635, desc: '智慧与草木之力：与水「绽放」、与雷「原激化」、与火「燃烧」，体系核心。' },
  geo: { id: 'geo', name: '岩', en: 'GEO', glyph: '岩', color: '#fbbf24', hex: 0xfbbf24, desc: '契约与山岳之力：与火/水/雷/冰触发「结晶」，拾取晶片生成护盾并震退近敌。' },
};

export type ReactionKind = '增幅' | '剧变' | '激化' | '特殊';
export type ReactionEffect =
  | 'amp' | 'overload' | 'superconduct' | 'electro' | 'freeze' | 'swirl'
  | 'crystal' | 'burn' | 'bloom' | 'quicken' | 'lunar_electro' | 'lunar_bloom' | 'lunar_crystal';

export interface ReactionInfo {
  id: string;
  name: string;
  kind: ReactionKind;
  pair: string;
  mult: number; // multiplier applied to triggering hit
  power: number; // extra flat reaction damage coefficient
  color: string;
  hex: number;
  effect: ReactionEffect;
  desc: string;
}

export function reactionBetween(aura: ElementId | null | undefined, incoming: ElementId, opts?: { lunar?: boolean; quicken?: boolean; frozen?: boolean }): ReactionInfo | null {
  if (!aura) return null;
  const lunar = !!opts?.lunar;
  const has = (a: ElementId, b: ElementId, x: ElementId, y: ElementId) => (a === x && b === y) || (a === y && b === x);

  // Quickened state bonus reactions
  if (opts?.quicken) {
    if (incoming === 'electro') {
      return { id: 'aggravate', name: '超激化', kind: '激化', pair: '雷 + 原激化', mult: 1.45, power: 32, color: '#d8b4fe', hex: 0xc084fc, effect: 'amp', desc: '雷元素攻击命中原激化目标，大幅提升本次雷伤并附加雷暴。' };
    }
    if (incoming === 'dendro') {
      return { id: 'spread', name: '蔓激化', kind: '激化', pair: '草 + 原激化', mult: 1.45, power: 32, color: '#bef264', hex: 0xa3e635, effect: 'amp', desc: '草元素攻击命中原激化目标，使本次草伤获得激化增幅。' };
    }
  }

  // Frozen shatter bonus when heavy/geo/pyro hits frozen
  if (opts?.frozen && (incoming === 'geo' || incoming === 'pyro')) {
    if (incoming === 'pyro' && aura === 'cryo') {
      return { id: 'melt_shatter', name: '融化·碎冰', kind: '增幅', pair: '火 + 冻结', mult: 2.2, power: 36, color: '#fdba74', hex: 0xfb923c, effect: 'amp', desc: '火焰击碎冻结外壳，在融化高倍率之上追加碎冰爆裂伤害。' };
    }
    if (incoming === 'geo') {
      return { id: 'shatter', name: '碎冰', kind: '剧变', pair: '岩 + 冻结', mult: 1.25, power: 52, color: '#e2e8f0', hex: 0xe2e8f0, effect: 'overload', desc: '重击粉碎坚冰，造成高额碎冰物理爆裂并击退周围敌人。' };
    }
  }

  // Swirl
  if ((incoming === 'anemo' || aura === 'anemo') && ['pyro', 'hydro', 'electro', 'cryo'].includes(incoming === 'anemo' ? aura : incoming)) {
    const spreadEl = incoming === 'anemo' ? aura : incoming;
    const nm = ELEMENTS[spreadEl].name;
    return { id: 'swirl_' + spreadEl, name: `扩散·${nm}`, kind: '剧变', pair: `风 + ${nm}`, mult: 1.0, power: 28, color: '#5eead4', hex: 0x5eead4, effect: 'swirl', desc: `风元素扩散${nm}元素：造成范围风伤并把「${nm}」附着传染给周围魔物。` };
  }

  // Overload / Superconduct / Electro-charged / Freeze / Melt / Vaporize / Crystallize / Burn / Bloom / Quicken
  if (has(aura, incoming, 'pyro', 'hydro')) {
    const vaporize2x = incoming === 'hydro';
    return { id: 'vaporize', name: '蒸发', kind: '增幅', pair: '火 + 水', mult: vaporize2x ? 2.0 : 1.5, power: 0, color: '#7dd3fc', hex: 0x38bdf8, effect: 'amp', desc: `水火相激产生高温蒸汽。水打火为 ${vaporize2x ? '2.0' : '1.5'} 倍伤害增幅，受元素精通加成。` };
  }
  if (has(aura, incoming, 'pyro', 'cryo')) {
    const melt2x = incoming === 'pyro';
    return { id: 'melt', name: '融化', kind: '增幅', pair: '火 + 冰', mult: melt2x ? 2.0 : 1.5, power: 0, color: '#fdba74', hex: 0xfb923c, effect: 'amp', desc: `烈焰融穿寒霜。火打冰为 ${melt2x ? '2.0' : '1.5'} 倍伤害增幅，受元素精通加成。` };
  }
  if (has(aura, incoming, 'pyro', 'electro')) {
    return { id: 'overload', name: '超载', kind: '剧变', pair: '火 + 雷', mult: 1.1, power: 58, color: '#f87171', hex: 0xef4444, effect: 'overload', desc: '火雷相遇引发剧烈爆炸：大范围高伤害、强击退并附加削韧。' };
  }
  if (has(aura, incoming, 'cryo', 'electro')) {
    return { id: 'superconduct', name: '超导', kind: '剧变', pair: '冰 + 雷', mult: 1.05, power: 36, color: '#a5f3fc', hex: 0x67e8f9, effect: 'superconduct', desc: '冰雷超导释放寒冰冲击，对周围魔物造成伤害并削弱其护甲（受伤 +25%）。' };
  }
  if (has(aura, incoming, 'electro', 'hydro')) {
    if (lunar) {
      return { id: 'lunar_electro', name: '月感电', kind: '剧变', pair: '雷 + 水（月兆）', mult: 1.15, power: 78, color: '#c4b5fd', hex: 0xa78bfa, effect: 'lunar_electro', desc: '「月矩力」强化的月感电！召落月相雷刃，在敌群间弹射银紫雷链并引发月光震波。' };
    }
    return { id: 'electro_charged', name: '感电', kind: '剧变', pair: '水 + 雷', mult: 1.0, power: 34, color: '#a78bfa', hex: 0xa855f7, effect: 'electro', desc: '雷水共存持续导电：向附近最多 4 只魔物弹射紫色闪电链并短暂麻痹。' };
  }
  if (has(aura, incoming, 'cryo', 'hydro')) {
    return { id: 'freeze', name: '冻结', kind: '特殊', pair: '水 + 冰', mult: 1.0, power: 14, color: '#a5f3fc', hex: 0x67e8f9, effect: 'freeze', desc: '水冰凝结成冰雕：普通魔物冻结 1.8 秒无法动弹，首领则被重度霜寒减速。' };
  }
  if (has(aura, incoming, 'pyro', 'dendro')) {
    return { id: 'burning', name: '燃烧', kind: '剧变', pair: '草 + 火', mult: 1.1, power: 16, color: '#fb923c', hex: 0xf97316, effect: 'burn', desc: '点燃草木持续灼烧：目标进入燃烧状态每秒掉血，并向邻近魔物蔓延火势。' };
  }
  if (has(aura, incoming, 'hydro', 'dendro')) {
    if (lunar) {
      return { id: 'lunar_bloom', name: '月绽放', kind: '剧变', pair: '草 + 水（月兆）', mult: 1.2, power: 82, color: '#bef264', hex: 0x84cc16, effect: 'lunar_bloom', desc: '「月矩力」强化的月绽放：在月光花环中直接炸开翠色星辉，无需等待草原核爆炸。' };
    }
    return { id: 'bloom', name: '绽放', kind: '剧变', pair: '草 + 水', mult: 1.0, power: 30, color: '#bef264', hex: 0x84cc16, effect: 'bloom', desc: '草木遇水结出「草原核」：草原核落地后爆裂或受雷/火激发为超绽放追踪弹与烈绽放。' };
  }
  if (has(aura, incoming, 'dendro', 'electro')) {
    return { id: 'quicken', name: '原激化', kind: '特殊', pair: '雷 + 草', mult: 1.0, power: 10, color: '#d8b4fe', hex: 0xa855f7, effect: 'quicken', desc: '雷草共生开启「激化领域」（持续 6 秒）：期间雷伤触发「超激化」、草伤触发「蔓激化」。' };
  }
  if (['pyro', 'hydro', 'electro', 'cryo'].includes(aura) && incoming === 'geo' || ['pyro', 'hydro', 'electro', 'cryo'].includes(incoming) && aura === 'geo') {
    if (lunar) {
      return { id: 'lunar_crystal', name: '月结晶', kind: '特殊', pair: '岩 + 元素（月兆）', mult: 1.0, power: 54, color: '#fde68a', hex: 0xfbbf24, effect: 'lunar_crystal', desc: '「月矩力」强化的月结晶：月光晶簇炸裂月华冲击，并赐予自身一层厚实晶盾。' };
    }
    return { id: 'crystallize', name: '结晶', kind: '特殊', pair: '岩 + 元素', mult: 1.0, power: 12, color: '#fde047', hex: 0xfacc15, effect: 'crystal', desc: '岩元素与元素力凝成晶片护盾：获得 14 点护盾值并震开近身魔物。' };
  }
  return null;
}

export function emBoost(kind: ReactionKind, em: number): number {
  if (em <= 0) return 1;
  if (kind === '增幅' || kind === '激化') return 1 + (2.78 * em) / (em + 1400);
  return 1 + (16 * em) / (em + 2000);
}

// Ordered flavor descriptions for the interactive Element Lab modal
export interface LabCell { name: string; kind: string; tip: string; color: string; }

export const LAB_MATRIX: Record<ElementId, Partial<Record<ElementId, LabCell>>> = (() => {
  const out = {} as Record<ElementId, Partial<Record<ElementId, LabCell>>>;
  for (const a of ELEMENT_ORDER) {
    out[a] = {};
    for (const b of ELEMENT_ORDER) {
      if (a === b) {
        out[a][b] = { name: '同元素共鸣', kind: '附着', tip: '同种元素附着不引发剧变反应，但可增强元素能量回复（共鸣充能）。', color: ELEMENTS[a].color };
        continue;
      }
      const r = reactionBetween(a, b, { lunar: false }) || reactionBetween(b, a, { lunar: false });
      if (r) {
        out[a][b] = { name: r.name, kind: r.kind + '反应', tip: r.desc, color: r.color };
      } else if ((a === 'geo' || b === 'geo') && (a === 'dendro' || b === 'dendro')) {
        out[a][b] = { name: '不反应（草岩共存）', kind: '共存', tip: '草与岩不发生元素反应，两种附着可短暂共存（岩元素不参与草系反应）。', color: '#a1a1aa' };
      } else if ((a === 'anemo' || b === 'anemo') && (a === 'geo' || b === 'geo')) {
        out[a][b] = { name: '不反应（风岩不扩散）', kind: '共存', tip: '风无法扩散岩元素，岩元素亦无法结晶风（风岩两系互不反应）。', color: '#a1a1aa' };
      } else {
        out[a][b] = { name: '共存（草冰/草风）', kind: '共存', tip: '草元素与冰/风不直接反应，可保留草附着供后续雷/水元素引爆激化或绽放。', color: '#a1a1aa' };
      }
    }
  }
  return out;
})();

export const LUNAR_CARDS = [
  { name: '月感电', color: '#c4b5fd', req: '水 + 雷（持有圣遗物「月矩力星盘」）', desc: '源自原神 6.x 挪德卡莱版本实装的「月矩力」反应体系。银紫雷链在敌群间多次弹射，并降下月相冲击波，范围与伤害远超普通感电。' },
  { name: '月绽放', color: '#bef264', req: '草 + 水（持有圣遗物「月矩力星盘」）', desc: '同样源自 6.x 版本月体系反应。绽放不再需要草原核延时引爆，月光花环瞬间绽放翠色星辉，对密集敌潮造成爆发伤害。' },
  { name: '月结晶', color: '#fde68a', req: '岩 + 火/水/雷/冰（持有「月矩力星盘」）', desc: '6.x 版本实装的第三种月系反应。晶片护盾额外强化，并引发月华冲击震波，攻守兼备。' },
  { name: '弱点击破（星穹铁道灵感）', color: '#f0b929', req: '触发任意元素剧变反应 / 合体奥义 / 星夜解放', desc: '借鉴《崩坏：星穹铁道》韧性击破机制：首领拥有隐藏韧性条，元素反应与重击削减韧性，打空后触发「弱点击破 BREAK」，首领短暂瘫痪且承受伤害提升 30%。' },
  { name: '命之座 C1–C6（星魂系统灵感）', color: '#f0b929', req: '魔法书工坊购入「星魂命座」可叠 6 级', desc: '致敬原神命之座与星穹铁道星魂：C1 攻速、C2 弹道+1、C3 特技强化、C4 暴击、C5 共鸣充能、C6「星神登临」全伤害大幅觉醒。' },
];
