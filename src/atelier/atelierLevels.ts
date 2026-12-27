import { assetUrl } from '../game/config';
import { Pt, PlacedSign, PlacedSigil, SigilKind, SignKind, SpellProfile, makeSign, ringToStroke } from './runeEngine';

export type TrialMode = 'ignite' | 'shoot' | 'fly' | 'crystal' | 'rain' | 'boss' | 'sandbox';

export interface DialogueLineLite {
  speaker: string; name: string; color: string; text: string;
}

export interface ChecklistItem { label: string; done: boolean; }

export interface AtelierLevel {
  id: number;
  title: string;
  subtitle: string;
  cg: string;
  mode: TrialMode;
  goalText: string;
  hintText: string;
  intro: DialogueLineLite[];
  clearQuote: DialogueLineLite;
  draftLabel: string;
  buildDraft: () => { strokes: Pt[][]; signs: PlacedSign[]; sigil: PlacedSigil | null; starPoly: { sides: number; r: number } | null };
  checklist: (p: SpellProfile) => ChecklistItem[];
}

export const A = {
  coco: { name: '可可', color: '#60a5fa' },
  elaina: { name: '伊蕾娜', color: '#f0b929' },
  frieren: { name: '芙莉莲', color: '#5eead4' },
  nar: { name: '旁白', color: '#d6c9b4' },
};

function d(who: keyof typeof A, text: string, speaker?: string): DialogueLineLite {
  return { speaker: speaker || (who === 'nar' ? 'nar' : who), name: A[who].name, color: A[who].color, text };
}

function wobblyRing(cx: number, cy: number, r: number, wobble = 0.11): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 110; i++) {
    const a = (i / 110) * Math.PI * 2;
    const rr = r * (1 + Math.sin(a * 3.1 + 0.4) * wobble + Math.cos(a * 5.3) * wobble * 0.5);
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
  }
  return pts;
}

export const ATELIER_LEVELS: AtelierLevel[] = [
  {
    id: 0,
    title: '第 1 课 · 闭合之环与焰心',
    subtitle: '基础课：元素印、闭合外环与尺寸定律',
    cg: assetUrl('art/atelier_key.jpg'),
    mode: 'ignite',
    goalText: '补全导师留下的缺口外环，在试演场点燃至少 2 座圣火盆（3 座全亮获评 S）。',
    hintText: '点击上方「补全外环」或直接用银尖笔把金色虚线缺口描上；火球法阵点击火盆附近即可点燃它们。',
    intro: [
      d('nar', '你是刚来到尖帽子魔法工坊游学的新生学徒。今晚，工坊里来了两位特别的访客——灰之魔女伊蕾娜与千年精灵芙莉莲。'),
      d('elaina', '呵呵，真是让人怀念的烛光与墨香。听说在这里，魔法不靠血统与天赋，而是靠「画」在纸上的几何图形？'),
      d('coco', '嗯！师父说，魔法由三部分组成：中央的「元素印」决定用哪种魔力，周围的「楔符」决定魔力的形态，而最外面的「圆环」一旦闭合——魔法就会醒来！', 'coco'),
      d('frieren', '不闭合就不会发动……那岂不是可以提前画好留着，等需要时再补上最后一笔？很方便的埋伏魔法呢。'),
      d('coco', '是的！这叫做「开关法阵」。今天的练习就交给你啦：我故意在圆环上留了一个小缺口，请你把它闭合，点燃庭院里的圣火盆吧！', 'coco'),
    ],
    clearQuote: d('coco', '成功了！外环闭合的一瞬间，整个法阵都亮起来了！原来亲手闭合魔法的「开关」，是这种感觉！', 'coco'),
    draftLabel: '导师草稿（圆环留有缺口）',
    buildDraft: () => ({
      strokes: [ringToStroke(168, 400, 400, -Math.PI * 0.75, Math.PI * 0.82, 120)], // ~260° drawn, ~100° gap
      signs: [],
      sigil: { kind: 'fire', x: 400, y: 400, size: 44 },
      starPoly: null,
    }),
    checklist: (p) => [
      { label: '外环闭合成完整圆环（无缺口）', done: p.closed },
      { label: '环内放置「火元素印」', done: p.sigil?.kind === 'fire' },
      { label: '外环半径 ≥ 95（足够大的魔力容量）', done: !!p.outer && p.outer.r >= 95 },
    ],
  },
  {
    id: 1,
    title: '第 2 课 · 喷射的流水柱',
    subtitle: '结构课：外环之外的符号不会接入回路',
    cg: assetUrl('art/atelier_key.jpg'),
    mode: 'shoot',
    goalText: '用柱状水柱击碎试演场右侧的全部 5 枚悬浮水晶靶（尽量少的施法次数可获高评价）。',
    hintText: '导师把一枚柱状楔符画在了圆环外面——它不会生效！用鼠标/手指把它拖进圆环内（或选中后点「移入环内」）。试演时点击你想射击的方向即可。',
    intro: [
      d('frieren', '昨天那个火球阵挺暖和的。今天我想喝口热水——不如画个能直接喷出高压水柱的法阵吧。'),
      d('coco', '这就是阿格特姐姐教过我的「水弹喷射阵」！把水元素印放在中心，周围画上「柱状楔符」，水就会变成像高压水枪一样笔直射出去！', 'coco'),
      d('elaina', '不过，如果符号画到了圆环外面呢？我听说那样的符号只是普通的涂鸦，连接不进法阵的魔力回路。'),
      d('coco', '没错！所以右侧那枚我故意画偏了的柱状楔符，现在还在圆环外面呢。请你把它拖进环内，再对准水晶靶试试看！', 'coco'),
    ],
    clearQuote: d('frieren', '咻的一声就贯穿了五枚水晶。比我当年学的某些水魔法还快——不错，这杯热茶我泡定了。'),
    draftLabel: '导师草稿（1 枚楔符误画在环外）',
    buildDraft: () => {
      const cx = 400, cy = 400;
      const outsideSign = makeSign('column', cx + 238, cy, 0, false, 'draft_col_outside');
      return {
        strokes: [ringToStroke(170, cx, cy)],
        signs: [outsideSign],
        sigil: { kind: 'water', x: cx, y: cy, size: 42 },
        starPoly: { sides: 4, r: 108 },
      };
    },
    checklist: (p) => [
      { label: '外环闭合', done: p.closed },
      { label: '环内放置「水元素印」', done: p.sigil?.kind === 'water' },
      { label: '至少 1 枚「柱状楔符」（非反转）接入环内回路', done: p.signs.some((s) => s.kind === 'column' && !s.inverted) },
      { label: '法阵稳定度 ≥ 50', done: p.stability >= 50 },
    ],
  },
  {
    id: 2,
    title: '第 3 课 · 王冠同意测试 · 天翔之鞋',
    subtitle: '反转课：把符号翻转 180°，效果就会逆转',
    cg: assetUrl('art/atelier_ritual.jpg'),
    mode: 'fly',
    goalText: '让光之信使借助你的飞行法阵，穿过星夜深渊拿到高台的「王冠香草」（途中点击屏幕可补墨推进微调方向！）。',
    hintText: '模板里的推力楔符被反转了（标注「逆」），正在把信使往后推！选中它点「反转朝向」或双击它使其向右前方推进。悬浮负责抵消重力，推力负责向右加速。',
    intro: [
      d('coco', '在成为正式学徒前，我参加过一场叫「王冠同意测试」的考试——要去浮空石球上摘一种叫「王冠香草」的魔法草药。', 'coco'),
      d('coco', '当时风鞋上的法阵被水冲坏了！我急中生智，把风元素印和悬浮、推力楔符画在披风上，再把披风绑在船桨上，做成了一架滑翔翼！', 'coco'),
      d('elaina', '真是精彩的急智。用几何与物理补上了魔法的缺口，这就是「法阵构筑」最迷人的地方吧。'),
      d('frieren', '不过小子……哦不，小徒弟，你这份草稿上的推力符号画反了。把符号上下颠倒过来，推力的方向也会跟着反过来哦。'),
      d('coco', '芙莉莲小姐说得对！符号是可以「反转」的！把推力调回向右上方，帮光之信使摘到高台上的王冠香草吧！', 'coco'),
    ],
    clearQuote: d('coco', '摘到了！比当年的滑翔翼飞得还要稳！你看，只要算准升力与推力的角度，魔法就能把不可能变成可能！', 'coco'),
    draftLabel: '导师草稿（推力符号被反转）',
    buildDraft: () => {
      const cx = 400, cy = 400;
      const s1 = makeSign('levitation', cx - 60, cy - 70, -Math.PI / 2, false, 'draft_lev');
      const s2 = makeSign('thrust', cx + 82, cy - 55, Math.atan2(-55, 82), true, 'draft_thrust_inv'); // inverted!
      return {
        strokes: [ringToStroke(172, cx, cy)],
        signs: [s1, s2],
        sigil: { kind: 'wind', x: cx, y: cy, size: 42 },
        starPoly: { sides: 3, r: 110 },
      };
    },
    checklist: (p) => [
      { label: '外环闭合', done: p.closed },
      { label: '环内放置「风元素印」', done: p.sigil?.kind === 'wind' },
      { label: '至少 1 枚「悬浮楔符」（非反转）提供升力', done: p.signs.some((s) => s.kind === 'levitation' && !s.inverted) },
      { label: '净水平推力向右（flightThrustX > 60，排除反向推力）', done: p.flightThrustX > 60 },
    ],
  },
  {
    id: 3,
    title: '第 4 课 · 对称与精密 · 圣光星芒',
    subtitle: '精密课：法阵越圆越工整，威力与稳定度越高',
    cg: assetUrl('art/atelier_ritual.jpg'),
    mode: 'crystal',
    goalText: '在 60 秒内击碎全部 4 枚重装魔晶（光元素对其金色护盾造成 2 倍克制伤害！点击目标位置释放法阵）。',
    hintText: '模板的外环是手抖画歪的波浪圆，工整度不够！撤销后用上方「规尺画圆」工具按住中心拖出一个正圆覆盖它，或用橡皮清空重画工整圆环。',
    intro: [
      d('elaina', '画魔法阵跟画水彩画一样，手一抖线条就歪了呢。导师们真的能用肉眼分辨一条线歪了千分之几吗？'),
      d('coco', '芙莉莲小姐说魔力很诚实——圆画得越接近正圆、半径越大，魔力回路就越完整；楔符排布越对称，魔力就越不容易暴走。', 'coco'),
      d('frieren', '我活了一千年，画过的魔法阵比你们吃过的面包还多。手不稳没关系，用圆规规尺也不丢人。稳定，才是高威力魔法的根基。'),
      d('coco', '来看这份草稿：三个楔符排得很对称，可惜外环是我熬夜手抖画的波浪圆！请帮它换成工整的标准圆环，用「光元素印」击碎魔晶护盾吧！', 'coco'),
    ],
    clearQuote: d('elaina', '漂亮的几何圆环配上星芒对称，连光都被驯服得服服帖帖。看来我也该向这里的学徒们学学基本功了。'),
    draftLabel: '导师草稿（外环手抖歪斜，工整度低）',
    buildDraft: () => {
      const cx = 400, cy = 400;
      const kinds: SignKind[] = ['column', 'expand', 'repeat'];
      const signs = kinds.map((k, i) => {
        const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
        return makeSign(k, cx + Math.cos(a) * 112, cy + Math.sin(a) * 112, a, false, `draft_sym_${i}`);
      });
      return {
        strokes: [wobblyRing(cx, cy, 165, 0.115)],
        signs,
        sigil: { kind: 'light', x: cx, y: cy, size: 44 },
        starPoly: { sides: 3, r: 112 },
      };
    },
    checklist: (p) => [
      { label: '外环闭合且半径 ≥ 120', done: !!p.outer && p.outer.r >= 120 },
      { label: '环内放置「光元素印」', done: p.sigil?.kind === 'light' },
      { label: '环内有效楔符数量 ≥ 3 枚', done: p.signs.length >= 3 },
      { label: '对称度 ≥ 65 且 工整度 ≥ 75（圆要画正！）', done: p.symmetry >= 65 && p.neatness >= 75 },
    ],
  },
  {
    id: 4,
    title: '第 5 课 · 嵌套之环 · 雨云共鸣',
    subtitle: '复合课：把一个法阵套进另一个圆环里',
    cg: assetUrl('art/atelier_key.jpg'),
    mode: 'rain',
    goalText: '用你的唤雨法阵浇灭全部 6 处魔火，并让至少 4 块干旱苗床喝饱雨水绽放花田（全部 6 块开花评 S）。',
    hintText: '模板已经画好了内外两层嵌套圆环，还差一枚「悬浮楔符」让雨云停在空中！在左侧点「悬浮楔符」，再在画布环内空白处点一下放置即可。',
    intro: [
      d('frieren', '小时候和师父芙拉梅在森林里遇到山火，我用的就是把好几层圆环套在一起的复合魔法。单环像一口锅，多重环就像层层叠叠的蒸笼与雨云。'),
      d('coco', '这就是「嵌套法阵」！外面的大环和内面的小环分别画好后套在一起，它们的魔法效果会互相叠加共鸣！沙蛇之床和魔法斗篷都是这样做的。', 'coco'),
      d('elaina', '外面庭院的花坛被魔火熏得焦枯，花种也渴坏了。画一个能停在半空下雨的法阵，把火焰浇灭、让花田重新盛开吧。'),
      d('coco', '半径更大的外环负责容纳更多魔力，内环负责收束压缩！记得在内层环里加上「悬浮」与「扩散」，让雨云稳稳停在空中！', 'coco'),
    ],
    clearQuote: d('elaina', '雨停花开……原来冷冰冰的几何线条里，也能长出这么温柔的光景。这趟工坊之行，我也记下来写进游记吧。'),
    draftLabel: '导师草稿（嵌套双环已画，缺悬浮楔符）',
    buildDraft: () => ({
      strokes: [ringToStroke(205, 400, 400), ringToStroke(112, 400, 400, 0, Math.PI * 2, 72)],
      signs: [makeSign('dispersion', 400, 400 - 152, -Math.PI / 2, false, 'draft_disp_rain')],
      sigil: { kind: 'water', x: 400, y: 400, size: 40 },
      starPoly: { sides: 6, r: 112 },
    }),
    checklist: (p) => [
      { label: '嵌套闭合圆环 ≥ 2 层（大圆套小圆）', done: p.rings.length >= 2 },
      { label: '环内放置「水元素印」', done: p.sigil?.kind === 'water' },
      { label: '至少 1 枚「扩散楔符」（非反转）让雨洒向四方', done: p.signs.some((s) => s.kind === 'dispersion' && !s.inverted) },
      { label: '至少 1 枚「悬浮楔符」（非反转）让雨云驻空', done: p.signs.some((s) => s.kind === 'levitation' && !s.inverted) },
    ],
  },
  {
    id: 5,
    title: '第 6 课 · 终局大考 · 失控魔墨巨像',
    subtitle: '终局考：禁断墨水暴走！用你亲手画的法阵迎战巨像',
    cg: assetUrl('art/atelier_ritual.jpg'),
    mode: 'boss',
    goalText: '击败「失控魔墨巨像·格里莫尔」！战斗中 A/D 或 ←/→ 左右移动你的施法位躲避墨弹，点击场地任意处镌刻你的法阵轰击敌人！',
    hintText: '模板还缺 1 枚楔符且不含「重复/反转」：只要再加 1 枚「重复楔符」（或给任意楔符双击反转）就能同时满足两条要求！试试「束缚」定住 Boss、或「拉拽」聚怪配合扩散轰击。',
    intro: [
      d('nar', '就在大家欣赏雨云花田时，工坊地下储藏室的警报骤然响起——一瓶来自「宽帽派」的禁忌浓缩魔墨被打翻，墨水吞噬了废弃画稿上的符号，凝聚成了一头扭曲的几何巨像！'),
      d('coco', '糟了！墨水里混着好多没闭合的符号，它在把画错的法阵变成自己的身体……而且它正在往有月光的地方爬！', 'coco'),
      d('frieren', '别慌，正好检验你这六天的功课。束缚、引力、重复、反转——把你想用的都画上，魔法的组合是没有尽头的。'),
      d('elaina', '我们会用风与魔力护住你的侧翼，但落在羊皮纸上的最后一笔，必须由你自己来画。去吧，未来的大魔导师！'),
      d('coco', '记住终极要领：两层以上嵌套环增幅威力、四枚以上楔符塑造形态，再加上「重复」或「反转」激活高阶回路！画出属于你的最强法阵吧！', 'coco'),
    ],
    clearQuote: d('elaina', '干得漂亮！以手绘几何驯服暴走魔力——看来这面墙上该挂上你的名签了：「星环大魔导师」。'),
    draftLabel: '导师底稿（双层嵌套环已备，待你完成最后构思）',
    buildDraft: () => {
      const kinds: SignKind[] = ['column', 'bind', 'expand'];
      const signs = kinds.map((k, i) => {
        const a = (i / 3) * Math.PI * 2 - Math.PI / 2;
        return makeSign(k, 400 + Math.cos(a) * 162, 400 + Math.sin(a) * 162, a, false, `draft_boss_${i}`);
      });
      return {
        strokes: [ringToStroke(218, 400, 400), ringToStroke(128, 400, 400, 0, Math.PI * 2, 80)],
        signs,
        sigil: { kind: 'fire', x: 400, y: 400, size: 44 },
        starPoly: { sides: 6, r: 162 },
      };
    },
    checklist: (p) => [
      { label: '外环闭合且嵌套圆环 ≥ 2 层', done: p.rings.length >= 2 },
      { label: '环内放置任意元素印（五种元素皆可成流派）', done: !!p.sigil },
      { label: '环内有效楔符总数 ≥ 4 枚', done: p.signs.length >= 4 },
      { label: '包含至少 1 枚「重复」楔符或任意「反转」符号', done: p.repeatWaves > 1 || p.delayCharge > 0 || p.signs.some((s) => s.inverted) },
      { label: '法阵稳定度 ≥ 60', done: p.stability >= 60 },
    ],
  },
  {
    id: 6,
    title: '自由沙盒 · 星空法阵实验室',
    subtitle: '无限魔力 · 自由试演 · 彩蛋验证',
    cg: assetUrl('art/atelier_ritual.jpg'),
    mode: 'sandbox',
    goalText: '无限魔力自由测试你画的任何法阵！切换右侧靶场模式（墨灵潮涌 / DPS 巨像木桩 / 魔晶矩阵），甚至试试「只画一个外环、什么都不画」的原作爆炸彩蛋！',
    hintText: '左键点击试演场任意处镌刻法阵。双击环内符号可反转效果（如扩散反转=聚束、拉拽反转=排斥、扩大反转=缩小、重复反转=蓄爆）。',
    intro: [
      d('coco', '课本之外的魔法，往往诞生于「如果把这个符号倒过来画会怎样？」的好奇心！', 'coco'),
      d('elaina', '为你开放了不受考核限制的星空实验室。不用担心魔力枯竭，也不用怕画坏——去验证一切天马行空的几何想象吧。'),
    ],
    clearQuote: d('elaina', '实验室的魔法之光今夜格外耀眼。随时欢迎回来继续创作新的法阵。'),
    draftLabel: '沙盒初始星阵草稿',
    buildDraft: () => ({
      strokes: [ringToStroke(195, 400, 400), ringToStroke(105, 400, 400, 0, Math.PI * 2, 64)],
      signs: [
        makeSign('dispersion', 400, 400 - 150, -Math.PI / 2, false, 'sb_0'),
        makeSign('repeat', 400 + 130, 400 + 75, Math.PI / 6, false, 'sb_1'),
        makeSign('levitation', 400 - 130, 400 + 75, Math.PI * 5 / 6, false, 'sb_2'),
      ],
      sigil: { kind: 'light', x: 400, y: 400, size: 42 },
      starPoly: { sides: 6, r: 150 },
    }),
    checklist: (p) => [
      { label: '外环闭合即可随时前往试演（沙盒不设课题门槛）', done: p.closed },
      { label: '彩蛋提示：外环内无元素印也无楔符时闭合 → 空环暴走爆炸！', done: p.pureRingExplosion },
    ],
  },
];

export function evaluateChecklist(levelId: number, p: SpellProfile): ChecklistItem[] {
  const lv = ATELIER_LEVELS[Math.max(0, Math.min(ATELIER_LEVELS.length - 1, levelId))] || ATELIER_LEVELS[0]!;
  return lv.checklist(p);
}

export function isLevelReady(levelId: number, p: SpellProfile): boolean {
  if (!p.castable) return false;
  const items = evaluateChecklist(levelId, p);
  // Sandbox: only requires closed & castable (pure ring explosion allowed!)
  if (levelId >= ATELIER_LEVELS.length - 1) return p.castable;
  return items.every((it) => it.done);
}
