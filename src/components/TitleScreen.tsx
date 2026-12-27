import React, { useEffect, useState } from 'react';
import { BookOpen, Infinity as InfinityIcon, Images, Keyboard, Volume2, VolumeX, Sparkles, Play, Swords, Axe, FlaskConical, Compass, Shield, PenTool, Check, Wand2, Layers, LayoutGrid, Moon, Swords as BladeIcon, Dices, Search, Music, Database } from 'lucide-react';
import { bridge } from '@/game/bridge';
import { HudSnapshot, Difficulty } from '@/game/types';
import { assetUrl } from '@/game/config';
import { speakerImg, SPEAKER_META } from './GameIcons';
import { SaveBackupModal } from './SaveBackupModal';

type HubTab = 'witch' | 'bofuri' | 'yuan' | 'wistoria' | 'atelier' | 'cards';

const HUB_GAMES: {
  id: HubTab;
  short: string;
  tagline: string;
  bg: string;
  pos: string;
  color: string;
  avatar: string | undefined;
  badge: string;
  badgeClass: string;
  heroTags: [string, string, string][];
}[] = [
  {
    id: 'witch',
    short: '灰与葬送',
    tagline: '双魔女 · 元素与合体',
    bg: 'art/key_art.jpg',
    pos: 'center 28%',
    color: '#f0b929',
    avatar: speakerImg('elaina'),
    badge: 'v4.0 星月大版本',
    badgeClass: 'badge-gold',
    heroTags: [
      ['伊蕾娜', '灰之魔女 · 风与星屑附魔', 'CV. 本渡枫'],
      ['芙莉莲', '精灵大魔法使 · Zoltraak / 冰附魔', '千年魔力'],
    ],
  },
  {
    id: 'bofuri',
    short: '绝对防御',
    tagline: '梅普露×莎莉 · 恶食盾反',
    bg: 'art/bofuri_key.jpg',
    pos: 'center 30%',
    color: '#c084fc',
    avatar: speakerImg('maple'),
    badge: '独立新作',
    badgeClass: 'badge-purple',
    heroTags: [
      ['梅普露', '移动要塞 · 恶食与暗夜之影巨盾', '全点防御力'],
      ['莎莉', '超加速双刀 · 残影闪避与破坏锤', '大枫树参谋'],
    ],
  },
  {
    id: 'yuan',
    short: '元尊',
    tagline: '周元×夭夭 · 源纹与天劫',
    bg: 'art/yuan_key.jpg',
    pos: 'center 28%',
    color: '#fbbf24',
    avatar: speakerImg('zy'),
    badge: '独立新作',
    badgeClass: 'badge-gold',
    heroTags: [
      ['周元', '圣龙气运 · 天元笔文武双形', '第一序列之神'],
      ['夭夭', '先天神灵 · 冰凰神魂与琉璃酒壶', '源纹引路人'],
    ],
  },
  {
    id: 'wistoria',
    short: '魔剑登塔',
    tagline: '威尔×双魔女 · 剑斩魔弹',
    bg: 'art/wistoria_key.jpg',
    pos: 'center 32%',
    color: '#38bdf8',
    avatar: speakerImg('will'),
    badge: 'NEW 魔剑联动',
    badgeClass: 'badge-gold',
    heroTags: [
      ['威尔', '零魔力纯剑士 · 剑脊弹反与魔剑承载', '杖与剑联动'],
      ['爱尔法莉亚', '冰之魔女 · 冰晶冠冕与极寒枪阵', '塔顶之约'],
      ['伊蕾娜 × 芙莉莲', '风雷冰三系附魔 · 星霜合体奥义', '异界魔法使'],
    ],
  },
  {
    id: 'atelier',
    short: '绘阵工坊',
    tagline: '尖帽子联动 · 手绘法阵',
    bg: 'art/atelier_key.jpg',
    pos: 'center 36%',
    color: '#f59e0b',
    avatar: speakerImg('coco'),
    badge: '特别工坊',
    badgeClass: 'badge-gold',
    heroTags: [
      ['可可', '尖帽子学徒 · 银尖笔与魔墨几何', '原作主角联动'],
      ['伊蕾娜 × 芙莉莲', '客座魔法讲师 · 六课试炼与无限沙盒', '异界交流魔女'],
    ],
  },
  {
    id: 'cards',
    short: '星月牌馆',
    tagline: '卡牌对决 · 元素骰',
    bg: 'art/card_key.jpg',
    pos: 'center 38%',
    color: '#fde047',
    avatar: speakerImg('frieren_happy'),
    badge: 'NEW 卡牌对战',
    badgeClass: 'badge-gold',
    heroTags: [
      ['11 名角色卡', '3 人编队 · 专属被动与爆发特写', '6 张首胜掉落解锁'],
      ['元素骰策略', '免费重投 · 弃牌调和 · 万能星彩骰', '七圣召唤玩法'],
      ['全反应牌桌', '蒸发融化 · 超载换人 · 永冻碎冰', '星月高等元素论'],
    ],
  },
];

export const TitleScreen: React.FC<{
  snap: HudSnapshot;
  onOpenGallery: () => void;
  onOpenHelp: () => void;
  onOpenLab: () => void;
  onOpenInsp: () => void;
  onOpenAtelier: () => void;
  onOpenCards: () => void;
  onOpenArcade: () => void;
  onOpenTowerDefense: () => void;
  onOpenDiner: () => void;
  onOpenPersona: () => void;
  onOpenTamer: () => void;
  onOpenFtg: () => void;
  onOpenHunt: () => void;
  onOpenAc: () => void;
  onOpenDetective: () => void;
  onOpenCantus: () => void;
  onOpenInkRush: () => void;
}> = ({ snap, onOpenGallery, onOpenHelp, onOpenLab, onOpenInsp, onOpenAtelier, onOpenCards, onOpenArcade, onOpenTowerDefense, onOpenDiner, onOpenPersona, onOpenTamer, onOpenFtg, onOpenHunt, onOpenAc, onOpenDetective, onOpenCantus, onOpenInkRush }) => {
  const [diff, setDiff] = useState<Difficulty>(snap.difficulty || 'witch');
  const [sel, setSel] = useState<HubTab>(snap.launcherTab || 'witch');
  const [saveBackupOpen, setSaveBackupOpen] = useState(false);

  useEffect(() => {
    bridge.notify({ launcherTab: sel });
  }, [sel]);

  const game = HUB_GAMES.find((g) => g.id === sel) || HUB_GAMES[0];

  const chooseDiff = (d: Difficulty) => {
    setDiff(d);
    bridge.notify({ difficulty: d });
  };

  return (
    <div className={`screen-overlay title-screen hub-theme-${sel}`} onMouseDown={() => { /* audio unlock handled by window */ }}>
      <div className="title-bg" key={game.bg} style={{ backgroundImage: `url(${assetUrl(game.bg)})`, backgroundPosition: game.pos }} />
      <div className="title-shade launcher-shade" />

      <div className="title-topbar">
        <div className="collab-badge launcher-brand-badge">
          <span className="lb-glyph">✦</span>
          <span className="jp">幻界书库</span>
          <span className="cross">·</span>
          <span className="lb-en">GRIMOIRE ARCHIVE</span>
          <span className="cross">｜</span>
          <span className="jp hub-multi-tag">四部大作 · 十二大特别篇</span>
        </div>
        <div className="title-top-actions">
          <button className="ghost-btn" onClick={() => bridge.actions.toggleMute()}>
            {snap.muted ? <VolumeX size={16} /> : <Volume2 size={16} />} {snap.muted ? '静音中' : '音乐开启'}
          </button>
        </div>
      </div>

      <div className="title-content launcher-content">
        {/* Left game rail (HoYoPlay launcher style) */}
        <aside className="launcher-rail bevel-panel" aria-label="游戏选择">
          <div className="rail-head">
            <span className="rail-head-title">选择世界</span>
            <span className="rail-head-sub">SELECT WORLD</span>
          </div>
          {HUB_GAMES.map((g) => {
            const active = sel === g.id;
            return (
              <button
                key={g.id}
                className={`launcher-item ${active ? 'is-active' : ''}`}
                style={{ borderColor: active ? g.color : undefined }}
                onClick={() => setSel(g.id)}
              >
                <img src={g.avatar} alt={g.short} style={{ borderColor: active ? g.color : 'rgba(255,255,255,0.18)' }} />
                <div className="li-copy">
                  <strong style={active ? { color: g.color } : undefined}>{g.short}</strong>
                  <span>{g.tagline}</span>
                </div>
                {active && <Check size={15} className="li-check" style={{ color: g.color }} />}
              </button>
            );
          })}
          <div className="rail-foot">
            每一款都是独立引擎场景<br />含剧情 CG · 构筑升级 · 专属首领
          </div>
        </aside>

        {/* Main detail panel */}
        <div className="title-panel bevel-panel launcher-panel" style={{ borderColor: `${game.color}55` }} data-tab={sel}>
          {sel === 'witch' && (
            <>
              <div className="title-eyebrow"><Sparkles size={14} /> 游戏 01 · 双主角魔法动作冒险 · 星月反应重制</div>
              <h1 className="title-main">灰与葬送</h1>
              <div className="title-latin">ASHEN <span>&amp;</span> AZURE</div>
              <p className="title-desc">
                灰之魔女伊蕾娜与千年精灵芙莉莲的宿命共演。新增<b>七元素与月矩力反应</b>、<b>星魂命座 C1–C6</b>与<b>首领韧性弱点击破</b>——在保持双魔女切换、合体奥义特写与刀剑特别篇的基础上，打出属于你的元素流派。
              </p>
              <div className="feature-pills">
                <span className="pill pill-gold">NEW 7 元素 + 月感电/月绽放/月结晶</span>
                <span className="pill pill-cyan">NEW 命座 C1–C6 与弱点击破</span>
                <span className="pill pill-emerald">合体奥义 × 桐人亚丝娜特别篇</span>
              </div>

              <div className="diff-block">
                <div className="diff-label">选择旅途难度</div>
                <div className="diff-row">
                  {([
                    ['traveler', '旅人模式', '轻松看故事 · 受伤更低'],
                    ['witch', '标准魔女', '推荐 · 原版手感'],
                    ['demon', '魔王再临', '硬核高压 · 敌潮汹涌'],
                  ] as [Difficulty, string, string][]).map(([id, label, sub]) => (
                    <button key={id} className={`diff-btn ${diff === id ? 'is-active' : ''}`} onClick={() => chooseDiff(id)}>
                      <strong>{label}</strong>
                      <span>{sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta gold-cta" onClick={() => bridge.actions.startStory(diff, 'story')}>
                  <Play size={18} fill="currentColor" /> 开始旅途
                  <span className="key-cap">SPACE</span>
                </button>
                <div className="title-sub-ctas three-col">
                  <button className="secondary-cta" onClick={() => bridge.actions.startEndless(diff)}><InfinityIcon size={16} /> 无尽巡礼</button>
                  <button className="secondary-cta sao-cta" onClick={() => bridge.actions.startSao(diff)}><Swords size={16} /> 刀剑特别篇</button>
                  <button className="secondary-cta" onClick={() => bridge.actions.watchPrologue()}><BookOpen size={16} /> 序章剧情</button>
                </div>
              </div>
            </>
          )}

          {sel === 'bofuri' && (
            <>
              <div className="title-eyebrow" style={{ color: '#d8b4fe' }}><Shield size={14} /> 游戏 02 · VRMMO 全点防御力同人独立篇</div>
              <h1 className="title-main bofuri-title">绝对防御</h1>
              <div className="title-latin" style={{ color: '#e9d5ff' }}>FULL <span>DEFENSE</span> · NEW WORLD ONLINE</div>
              <p className="title-desc">
                「只要不痛，点满防御力不就好了？」梅普露与莎莉组队闯入迷宫深层。把咬你的怪物和射向你的魔弹统统用<b>恶食</b>吃掉；举起黑盾触发<b>完美盾反</b>，把所有远程弹幕原样奉还——直到官方运营忍无可忍，派出搭载「防御贯穿」的补丁魔神 GM-00。
              </p>
              <div className="feature-pills">
                <span className="pill pill-purple">恶食 10 充能 · 连 BOSS 都啃</span>
                <span className="pill pill-cyan">0.3s 盾反反弹金色追踪枪</span>
                <span className="pill pill-gold">机械神机甲 × 浮游炮觉醒</span>
              </div>

              <div className="sub-key-preview">
                <div><b>按住 F / 右键</b><span>举盾格挡 · 瞬按盾反</span></div>
                <div><b>E 恶食吞噬</b><span>吃怪回蓝 · 吞弹充能</span></div>
                <div><b>Q 双人切换</b><span>梅普露 ⇄ 超加速莎莉</span></div>
                <div><b>R / C 大招</b><span>毒龙吐息 / 机械神降临</span></div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta bofuri-cta" onClick={() => bridge.actions.startBofuri()}>
                  <Shield size={18} /> 进入 NewWorld Online
                  <span className="key-cap">SPACE</span>
                </button>
              </div>
              <p className="hub-mode-note">完整三幕流程：毒龙地下城 → 松饼茶会营地 → 冰封神殿巨鸟 → 运营公告与机械纹章营地 → 系统监察竞技场决战 GM-00</p>
            </>
          )}

          {sel === 'yuan' && (
            <>
              <div className="title-eyebrow" style={{ color: '#fde68a' }}><PenTool size={14} /> 游戏 03 · 东方玄幻源气史诗独立篇</div>
              <h1 className="title-main yuan-title">元尊</h1>
              <div className="title-latin" style={{ color: '#fde047' }}>圣龙执笔 <span>·</span> DRAGON PRINCE YUAN</div>
              <p className="title-desc">
                蟒雀吞龙，圣龙根骨被夺。大周太子周元执笔重开八脉，在夭夭、吞吞与银影战傀的陪伴下于笔下刻画万千源纹。渡<b>紫金天劫</b>破十重境界，点亮天元笔<b>九道源纹</b>——第九纹「天元」展开<b>天元黑界</b>，连圣者亦要囚禁！
              </p>
              <div className="feature-pills">
                <span className="pill pill-gold">天元笔 文⇄武 双形态</span>
                <span className="pill pill-cyan">按住画源纹阵 · 混沌神磨护体</span>
                <span className="pill pill-purple">渡劫升境 × 九源纹天元黑界</span>
              </div>

              <div className="sub-key-preview">
                <div><b>Q 文武转换</b><span>远程源纹飞笔 / 近身重笔</span></div>
                <div><b>按住 F / 右键</b><span>刻画源纹阵减速灼烧</span></div>
                <div><b>E / R 源术</b><span>大风雷·龙碑手 / 混沌神磨</span></div>
                <div><b>C 祖龙变</b><span>圣龙天降 · 天元黑界</span></div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta gold-cta yuan-cta" onClick={() => bridge.actions.startYuan()}>
                  <PenTool size={18} /> 重开八脉 · 执笔夺龙
                  <span className="key-cap">SPACE</span>
                </button>
              </div>
              <p className="hub-mode-note">完整三幕流程：黑林山脉 → 祖地源纹营地 → 圣迹之地决战武煌（蟒吞苍穹汲取阵）→ 圣子峰夜话营地 → 圣宫决战圣元法相</p>
            </>
          )}

          {sel === 'wistoria' && (
            <>
              <div className="title-eyebrow" style={{ color: '#7dd3fc' }}><BladeIcon size={14} /> 游戏 04 · 杖与剑 × 双魔女联动独立篇</div>
              <h1 className="title-main wistoria-title">魔剑登塔</h1>
              <div className="title-latin" style={{ color: '#bae6fd' }}>WISTORIA <span>·</span> SWORD &amp; MAGIC SPIRE</div>
              <p className="title-desc">
                「不会魔法又如何？我的剑，一样能斩断通往塔顶的路。」零魔力少年<b>威尔</b>为兑现与冰之魔女<b>爱尔法莉亚</b>的星空之约拔剑登塔！剑弧直接斩碎敌方魔弹并「承载」其元素；与<b>伊蕾娜（风）</b>、<b>芙莉莲（雷）</b>、<b>爱尔法莉亚（冰）</b>三系附魔共鸣，在剑刃上打出超载、超导、扩散与冻结——把艾德沃教授的漫天雷枪，统统变成自己的反击剑雨！
              </p>
              <div className="feature-pills">
                <span className="pill pill-cyan">剑弧斩弹 × 0.32s 完美弹反</span>
                <span className="pill pill-gold">魔剑承载 · 弹反元素引发剑上反应</span>
                <span className="pill pill-emerald">三系附魔切换 × 星霜合体奥义</span>
              </div>

              <div className="sub-key-preview">
                <div><b>按住 F / 右键</b><span>剑脊架势 · 瞬按触发极意弹反</span></div>
                <div><b>左键 / 自动三段斩</b><span>剑气斩碎魔弹并装填元素魔力</span></div>
                <div><b>Q 切换附魔同伴</b><span>伊蕾娜风 ⇄ 芙莉莲雷 ⇄ 爱尔法莉亚冰</span></div>
                <div><b>E / R / C 奥义</b><span>魔剑一闪 / Prime 觉醒 / 星霜断空</span></div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta wistoria-cta" onClick={() => bridge.actions.startWistoria()}>
                  <Swords size={18} /> 执剑登塔 · 斩开虚假之天
                  <span className="key-cap">SPACE</span>
                </button>
              </div>
              <p className="hub-mode-note">完整三幕流程：雷瑟斯提亚塔下回廊 → 露台营地整备 → 雷帝教授艾德沃试炼场 → 塔顶星阶冰姬誓约营地 → 苍穹之塔顶决战深渊魔剑皇阿兹达哈卡</p>
            </>
          )}

          {sel === 'atelier' && (
            <>
              <div className="title-eyebrow" style={{ color: '#fcd34d' }}><Wand2 size={14} /> 特别玩法 · 《尖帽子的魔法工坊》× 双魔女手绘解谜</div>
              <h1 className="title-main atelier-title">星环绘阵工坊</h1>
              <div className="title-latin" style={{ color: '#fde68a' }}>WITCH HAT <span>·</span> GRIMOIRE ATELIER</div>
              <p className="title-desc">
                「魔法不靠血统，而靠笔尖的几何。」这里是完全不同于动作闯关的<b>手绘法阵实验室</b>：用银尖笔在羊皮纸上亲手画出闭合外环、在中心盖上<b>元素印</b>、排布八类<b>楔符</b>——圆画得越大越工整威力越强；<b>把符号倒过来画</b>就能反转效果，<b>大圆套小圆</b>触发嵌套共鸣，而空无一物的圆环……据说闭合时会爆炸？
              </p>
              <div className="feature-pills">
                <span className="pill pill-gold">真实手绘闭合识别 × 圆度工整度算法</span>
                <span className="pill pill-cyan">8 种符号 × 反转效果 × 嵌套环</span>
                <span className="pill pill-emerald">6 课剧情试炼 + 自由沙盒靶场</span>
              </div>

              <div className="sub-key-preview">
                <div><b>① 画外环 Ring</b><span>自由笔描圆或规尺拖圆，闭合才激活</span></div>
                <div><b>② 盖元素印 Sigil</b><span>火 / 水 / 风 / 土 / 光五系决定属性</span></div>
                <div><b>③ 摆楔符 &amp; 反转 Signs</b><span>柱状、扩散、悬浮、重复等 8 种塑形</span></div>
                <div><b>✦ 试演场亲手施放</b><span>把你画的法阵丢进战场点燃/射穿/降雨/轰 Boss</span></div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta atelier-cta" onClick={onOpenAtelier}>
                  <Wand2 size={18} /> 执起银尖笔 · 进入工坊
                  <span className="key-cap">手绘</span>
                </button>
              </div>
              <p className="hub-mode-note">包含原作名场面课题：留缺口开关法阵、水弹喷射、王冠同意测试「天翔滑翔阵」物理飞行、手抖圆环工整度考验、雨云花田嵌套术、失控魔墨巨像终局战；支持鼠标与手机触屏绘阵、法阵手账本地收藏与随时载入。</p>
            </>
          )}

          {sel === 'cards' && (
            <>
              <div className="title-eyebrow" style={{ color: '#fde047' }}><Layers size={14} /> 游戏 06 · 七圣召唤玩法 × 星月元素反应卡牌对决</div>
              <h1 className="title-main cards-title">七圣幻牌</h1>
              <div className="title-latin" style={{ color: '#fef08a' }}>STAR-MOON <span>·</span> CARD PAVILION</div>
              <p className="title-desc">
                「用你的卡组说话，胜者拿走秘藏卡包。」与动作闯关截然不同的硬核桌面策略：三人小队出战、8 枚宝石元素骰投掷重投、弃牌「元素调和」精准转骰、双方交替行动！
                完整星月元素反应在牌桌上重现：<b>超载强制换人、感电雷链弹后排、永冻冻结碎冰、扩散传染后台</b>。元素爆发只耗能量珠不耗骰，并附角色专属<b>电影级爆发特写</b>！
              </p>
              <div className="feature-pills">
                <span className="pill pill-gold">11 名角色卡 · 6 张 Boss 首胜掉落解锁</span>
                <span className="pill pill-cyan">3D 翻牌开包动画 × 专属被动与连段</span>
                <span className="pill pill-emerald">牌桌剧情对话 × 称号成长与战绩统计</span>
              </div>

              <div className="sub-key-preview">
                <div><b>🎲 元素骰与万能骰</b><span>勾选骰子免费重投，弃 1 张手牌「调和」转本系骰</span></div>
                <div><b>⚡ 爆发只耗能量</b><span>普攻回 1 能、战技回 2 能、受击回 1 能，攒满直接开大！</span></div>
                <div><b>⚡ 快速行动牌</b><span>共鸣石 / 调谐卷轴 / 风之翼打出后不交换回合</span></div>
                <div><b>🏆 三位镇馆牌手</b><span>桐人组 ★ → 威尔可可组 ★★ → 阿乌拉秘藏组 ★★★</span></div>
              </div>

              <div className="title-cta-group">
                <button className="primary-cta cards-cta" onClick={onOpenCards} data-testid="launcher-cards-cta">
                  <Layers size={18} /> 进入星月牌馆 · 上桌决斗
                  <span className="key-cap">SPACE</span>
                </button>
              </div>
              <p className="hub-mode-note">初始即可使用伊蕾娜（风）、芙莉莲（冰）、梅普露（岩）、周元（水）、莎莉（雷）自由编队；击败牌手再解锁桐人、亚丝娜、威尔、可可、阿乌拉、爱尔法莉亚！</p>
            </>
          )}

          <div className="title-bottom-links hub-links">
            <button onClick={onOpenArcade} data-testid="open-special-arcade"><LayoutGrid size={14} /> 万象玩法馆</button>
            <button onClick={onOpenCards} data-testid="hub-link-cards"><Layers size={14} /> 星月牌馆直达</button>
            <button onClick={onOpenTowerDefense} data-testid="hub-link-td"><Shield size={14} /> 魔女塔防</button>
            <button onClick={onOpenDiner} data-testid="hub-link-diner"><Shield size={14} style={{ color: '#f59e0b' }} /> 魔物料理</button>
            <button onClick={onOpenPersona} data-testid="hub-link-persona"><Moon size={14} style={{ color: '#38bdf8' }} /> 影时面具</button>
            <button onClick={onOpenTamer} data-testid="hub-link-tamer"><Sparkles size={14} style={{ color: '#34d399' }} /> 魔物契约</button>
            <button onClick={onOpenFtg} data-testid="hub-link-ftg"><Swords size={14} style={{ color: '#f43f5e' }} /> 魔导格斗</button>
            <button onClick={onOpenHunt} data-testid="hub-link-hunt"><Axe size={14} style={{ color: '#fbbf24' }} /> 神格狩猎</button>
            <button onClick={onOpenAc} data-testid="hub-link-ac"><Dices size={14} style={{ color: '#c084fc' }} /> 心象自走棋</button>
            <button onClick={onOpenDetective} data-testid="hub-link-detective"><Search size={14} style={{ color: '#5eead4' }} /> 雾都推理</button>
            <button onClick={onOpenCantus} data-testid="hub-link-cantus"><Music size={14} style={{ color: '#f0abfc' }} /> 星咏音游</button>
            <button onClick={onOpenInkRush} data-testid="hub-link-inkrush"><Swords size={14} style={{ color: '#c0392b' }} /> 水墨极道</button>
            <button onClick={onOpenLab}><FlaskConical size={14} /> 元素实验室</button>
            <button onClick={onOpenInsp}><Compass size={14} /> 灵感星图与日志</button>
            <button onClick={onOpenGallery}><Images size={14} /> 旅绘典藏</button>
            <button onClick={onOpenHelp}><Keyboard size={14} /> 操作指南</button>
            <button onClick={() => setSaveBackupOpen(true)} data-testid="open-save-backup"><Database size={14} /> 存档备份</button>
          </div>

          <div className="title-footnote">
            {snap.highScore > 0 && <span>《灰与葬送》无尽巡礼最高击杀：{snap.highScore}</span>}
            <span>ACGN 同人爱好者自用作品 · 本地运行 · 浏览器本地存档</span>
          </div>
        </div>
      </div>

      <div className="title-hero-tag">
        {game.heroTags.map(([nm, role, tag]) => (
          <div key={nm}><strong style={{ color: game.color }}>{nm}</strong> <span>{tag}</span> · {role}</div>
        ))}
      </div>
      {saveBackupOpen && <SaveBackupModal onClose={() => setSaveBackupOpen(false)} />}
    </div>
  );
};

export const StoryCutscene: React.FC<{ snap: HudSnapshot }> = ({ snap }) => {
  const slide = snap.storySlides[snap.storyIndex];
  const line = slide?.lines[snap.storyLineIdx] || slide?.lines[0];
  const [charsShown, setCharsShown] = useState(0);

  React.useEffect(() => {
    setCharsShown(0);
    if (!line) return;
    let n = 0;
    const timer = window.setInterval(() => {
      n += 2;
      setCharsShown(n);
      if (n >= line.text.length) window.clearInterval(timer);
    }, 28);
    return () => window.clearInterval(timer);
  }, [slide?.title, snap.storyIndex, snap.storyLineIdx, line?.text]);

  if (!slide || !line) return null;
  const meta = SPEAKER_META[line.speaker] || SPEAKER_META.narrator;
  const isNarrator = line.speaker === 'narrator';
  const typing = charsShown < line.text.length;

  const handleClick = () => {
    if (typing) setCharsShown(line.text.length);
    else bridge.actions.continueStory();
  };

  return (
    <div className="screen-overlay story-cutscene" onClick={handleClick}>
      <div className="story-bg" style={{ backgroundImage: `url(${slide.image})` }} />
      <div className="story-gradient" />
      <div className="letterbox top" />
      <div className="letterbox bottom" />

      <div className="story-top-info">
        <span>{slide.subtitle}</span>
        <button className="ghost-btn" onClick={(e) => { e.stopPropagation(); for (let i = 0; i < 30; i++) bridge.actions.continueStory(); }}>
          跳过剧情 →
        </button>
      </div>

      <div className="story-box-wrap" onClick={(e) => { e.stopPropagation(); handleClick(); }}>
        <div className="story-title-head">
          <h2>{slide.title}</h2>
          <div className="story-dots">
            {snap.storySlides.map((_, i) => <span key={i} className={`dot ${i === snap.storyIndex ? 'on' : ''}`} />)}
          </div>
        </div>

        <div className={`dialogue-panel ${isNarrator ? 'is-narrator' : ''}`}>
          {!isNarrator && meta.img && (
            <div className="dialogue-portrait" style={{ borderColor: meta.color }}>
              <img src={speakerImg(line.speaker)} alt={meta.name} />
            </div>
          )}
          <div className="dialogue-text-col">
            <div className="dialogue-speaker" style={{ color: meta.color }}>
              {line.name || meta.name}
              {!isNarrator && <span className="line-step">（{snap.storyLineIdx + 1} / {slide.lines.length}）</span>}
            </div>
            <p className="dialogue-line">{line.text.slice(0, charsShown)}<span className="typing-caret">{typing ? '▎' : ''}</span></p>
            <div className="dialogue-next-hint">
              {typing ? '点击显示全文' : '点击 / 按 Space 继续'} <span className="pulse-arrow">▼</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
