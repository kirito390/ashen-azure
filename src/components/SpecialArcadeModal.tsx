import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Layers, Swords, Axe, PenTool, Shield, ChevronRight, Compass, ChefHat, Moon, Dices, Search , ArrowRight } from 'lucide-react';
import { assetUrl } from '../game/config';
import { IDEA_BACKLOG } from '../game/devlog';
import './special-arcade.css';

export const SpecialArcadeModal: React.FC<{
  onClose: () => void;
  onOpenAtelier: () => void;
  onOpenCards: () => void;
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
}> = ({ onClose, onOpenAtelier, onOpenCards, onOpenTowerDefense, onOpenDiner, onOpenPersona, onOpenTamer, onOpenFtg, onOpenHunt, onOpenAc, onOpenDetective, onOpenCantus, onOpenInkRush }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const pendingCount = IDEA_BACKLOG.filter((i) => i.status === 'pending').length;

  return createPortal(
    <div className="sa-mask" onClick={onClose} data-testid="special-arcade-modal">
      <div className="sa-panel" onClick={(e) => e.stopPropagation()}>
        <div className="sa-head">
          <div>
            <div className="sa-eyebrow"><Sparkles size={14} /> GRIMOIRE ARCADE COLLECTION · 幻界书库特别篇合集</div>
            <h2 className="sa-title">万象玩法馆</h2>
            <p className="sa-sub">除了启动器主打的动作与肉鸽大作，这里收录所有特殊玩法类型的独立作品——魔导横版格斗、魔物捕捉契约、影时面具爬塔、魔物料理、硬核塔防、星月卡牌与手绘解谜，一页页 ACGN 脑洞持续扩容中。</p>
          </div>
          <button className="sa-close" onClick={onClose} title="关闭 (Esc)" data-testid="sa-close-btn"><X size={20} /></button>
        </div>

        <div className="sa-grid">
          <div className="sa-card sa-card-ir" style={{ borderColor: 'rgba(192, 57, 43, 0.85)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/ir_key.jpg')})`, backgroundPosition: 'center 35%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 第 13 弹 · 水墨武侠杀气 Boss Rush</span>
                <span className="sa-badge">影之刃零考据 × 雾山五行 × 只狼弹反</span>
              </div>
              <h3 className="sa-card-title">墨火无间 · 武林极道试炼</h3>
              <p className="sa-card-desc">
                伊蕾娜与芙莉莲被神秘水墨长卷《六十六日录》吸入画中！魂魄附身三位画卷剑客，连破熔炉刀魔、青蛇剑客、七星剑阵、非遗「金瞳醒狮」与终焉影魂五位水墨高手——还原《影之刃零》杀气资源攻防与「打得漂亮更重要」哲学，融合只狼弹反架势、红光「危」看破、飞剑弹反打回、架势崩解处决特写！内置「极道五境」肉鸽连战（竹亭煮茶听伊蕾娜芙莉莲点评、三选一 12 心法秘卷）与自由单挑、AI 剑客观战模式！
              </p>
              <div className="sa-tags">
                <span>杀气攻防 · 白锋弹反 / 红光危</span><span>飞剑反弹 · 架势处决</span><span>肉鸽三选一秘卷</span><span>AI 观战 · 剑谱图鉴</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenInkRush(); }} data-testid="sa-open-inkrush">
                <Swords size={16} /> 展卷入画 · 极道试剑 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-cs" style={{ borderColor: 'rgba(240, 171, 252, 0.78)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/cs_key.jpg')})`, backgroundPosition: 'center 26%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge">第 12 弹 · 音游 × 魔法对波交响祭</span>
                <span className="sa-badge">廻天 × 魔女审判 × マジルミエ</span>
              </div>
              <h3 className="sa-card-title">星咏魔女交响诗 · Magia Cantus</h3>
              <p className="sa-card-desc">
                万界「咏唱之声」被无音魔王夺去！伊蕾娜指挥棒 × 芙莉莲竖琴 × 鹿目圆神弓 × 裁判官艾琳同台合奏！4 轨下落式音游（Tap / Hold 长音 / 金色破咒星弹 / 暗紫咒球节拍反击）、领域展开 Fever ×2、4 首 Web Audio 实时合成原创曲 × 3 难度共 12 张谱面、6 组 CP 羁绊被动、AUTO 全 Perfect 观赏模式，以及终局 QTE 14 拍拼刀全屏 Cut-in！
              </p>
              <div className="sa-tags">
                <span>4 轨下落 D/F/J/K + 触屏</span><span>Tap / Hold / 破咒星弹 / 咒球反击</span><span>4 曲 × 3 难度 12 谱面</span><span>QTE 拼刀 + Cut-in</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenCantus(); }} data-testid="sa-open-cantus">
                <Sparkles size={16} /> 举起指挥棒 · 星咏开演 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-sp" style={{ borderColor: 'rgba(94, 234, 212, 0.72)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/sp_key.jpg')})`, backgroundPosition: 'center 30%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge">第 11 弹 · 维多利亚侦探推理 ADV</span>
                <span className="sa-badge">白银之城 × 魔女之旅 × 开心消消乐彩蛋</span>
              </div>
              <h3 className="sa-card-title">白银雾都事件簿 · 记忆宫殿</h3>
              <p className="sa-card-desc">
                以《白银之城》（Silver Palace，2026.12.14 全球公测）世界观为灵感的硬核本格推理视觉小说！菲莉亚娜 3 年、液银能源、爵区与五大势力、主线谜团「焚尽灰姑娘」——伊蕾娜变身侦探事务所外聘侦探，芙莉莲担任魔导顾问。全四幕循环玩法：环境热点搜查 +「液银共鸣视野」隐藏痕迹感知、嫌疑人证词逐句翻阅与「矛盾指证」冲击演出（异议一击+震屏特写）、星象「记忆宫殿」逻辑碎片推演、聚光灯分镜犯罪重演！4 种可收集结局（双真结局+普通结局+理智崩溃冤罪结局原地复活），外加致敬官方公测联动的内置可玩《液银消消乐》6×6 三消街机（赢护身符护盾）！
              </p>
              <div className="sa-tags">
                <span>3 大完整本格案件</span><span>液银共鸣视野搜证</span><span>矛盾指证 + 记忆宫殿</span><span>4 结局图鉴 + 三消街机</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenDetective(); }} data-testid="sa-open-detective">
                <Search size={16} /> 拨开迷雾 · 演绎真相 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-ac" style={{ borderColor: 'rgba(192, 132, 252, 0.72)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/ac_key.jpg')})`, backgroundPosition: 'center 34%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">第 10 弹 · 8×8 精灵自走棋</span>
                <span className="sa-badge">崩坏：因缘精灵 × 跨作品群像</span>
              </div>
              <h3 className="sa-card-title">因缘星盘 · 心象自走棋</h3>
              <p className="sa-card-desc">
                米哈游《崩坏：因缘精灵》（Honkai: Nexus Anima）自走棋玩法全还原演绎！8×8 星盘棋盘、21 名心象棋子与同行精灵、5 大「元理」× 5 大「特性」羁绊、3 只同名自动三合一升星、共享限量卡池与利息经济、8 种「因缘丝线」编织合成神器、7 组角色 CP「因缘丝线连线」！三大完整模式：10 幕位面旅途 PVE 战役、积分段位「因缘斗技场」排位、3 道零随机「残局解谜」，外加 D20「CRPG 因缘检定」、一键复制/导入阵容码、5 费与三星王牌全屏奥义 Cut-in 与序章 AVG 剧情！
              </p>
              <div className="sa-tags">
                <span>8×8 自走棋与 D 牌经济</span><span>元理/特性 + CP 因缘连线</span><span>因缘斗技场排位段位</span><span>3 关残局 + CRPG 检定</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenAc(); }} data-testid="sa-open-ac">
                <Dices size={16} /> 执子星盘 · 缔结因缘 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-hunt" style={{ borderColor: 'rgba(251, 191, 36, 0.68)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/ht_key.jpg')})`, backgroundPosition: 'center 42%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">第 9 弹 · 3 人共斗狩猎 ARPG</span>
                <span className="sa-badge">源初之结 NODUSFALL × 怪物猎人 × 刀剑神域</span>
              </div>
              <h3 className="sa-card-title">源初织者 · 神格狩猎</h3>
              <p className="sa-card-desc">
                米哈游 UE5 共斗新作《源初之结 NODUSFALL》「织者猎神夺格」 ×《怪物猎人》狩猎循环！桐人、伊蕾娜、芙莉莲三人小队同场共斗、Q 键随时切换：巨兽红圈/扇形/冲锋预警前摇、Just-Parry 精准弹反打断蓄力、极限闪避子弹时间、部位破坏掉落素材并永久削弱招式（斩龙翼禁空袭）、失衡处决、夺取神格变身巨兽反打！19 张全新定制巨兽立绘与狩猎场插画，配猫饭、铁匠铺锻造与 4 头神格巨兽（含最终解禁 Boss「诺德巨像」）！
              </p>
              <div className="sa-tags">
                <span>3 人实时共斗与 AI 队友</span><span>部位破坏与失衡处决</span><span>夺取神格变身</span><span>猫饭 + 铁匠铺锻造</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenHunt(); }} data-testid="sa-open-hunt">
                <Axe size={16} /> 执刃狩猎 · 夺取神格 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-ftg" style={{ borderColor: 'rgba(244, 63, 94, 0.6)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/ftg_key.jpg')})`, backgroundPosition: 'center 34%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">第 8 弹 · 正统横版格斗 FTG</span>
                <span className="sa-badge">魔法使之夜剧场版 × 感谢对战 × 影之刃零</span>
              </div>
              <h3 className="sa-card-title">星夜魔导格斗祭 · Magus Clash</h3>
              <p className="sa-card-desc">
                剧场版《魔法使之夜》上映纪念格斗大作！伊蕾娜、芙莉莲、苍崎青子、久远寺有珠 4 名术士 × 16 张定制透明立绘姿势 × 4 大主题舞台。60 帧纯逻辑格斗引擎：轻重目押、↓↘→ 经典搓招 EX、Just Guard 精准弹反、投技拆投、魔弹对波、芙莉莲蜂巢屏障反击、有珠黑狼陷阱，满能量 MAX 超杀全屏立绘 Cut-in！含 4 条三幕街机剧情（《感谢对战》大小姐秘密观战席全程解说）、本地双人对战与自由练习道场。
              </p>
              <div className="sa-tags">
                <span>60帧帧数据格斗</span><span>精准弹反 Just Guard</span><span>搓招 EX / MAX 超杀 Cut-in</span><span>本地双人 + 街机剧情</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenFtg(); }} data-testid="sa-open-ftg">
                <Swords size={16} /> 上场对决 · 感谢对战 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-persona" style={{ borderColor: 'rgba(56, 189, 248, 0.6)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/p_key.jpg')})`, backgroundPosition: 'center 28%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 第 6 弹 · 回合制爬塔 RPG</span>
                <span className="sa-badge">女神异闻录3 Reload × 伊蕾娜 × 芙莉莲</span>
              </div>
              <h3 className="sa-card-title">影时回廊 · 人格面具与塔罗牌</h3>
              <p className="sa-card-desc">
                午夜第十三声钟响后，城市化作青蓝影之时间！打中弱点触发 Down 与 1 More、自由换人接力 Shift、伊蕾娜 Wild Card 不耗行动切换人格面具；全员倒地发动「不回头看爆炸」总攻击特写！内含 12 面具天鹅绒合成与技能继承、伊丽莎白的委托、7 位大阿尔卡纳社群羁绊挡刀与 4 座全剧情星时塔。
              </p>
              <div className="sa-tags">
                <span>弱点 1 More</span><span>Shift 接力</span><span>总攻击 Pose 特写</span><span>人格面具合成继承</span><span>塔罗社群挡刀</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenPersona(); }} data-testid="sa-open-persona">
                <Moon size={16} /> 踏入午夜影之时间 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-diner" style={{ borderColor: 'rgba(251, 146, 60, 0.5)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/diner_key.jpg')})`, backgroundPosition: 'center 36%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 魔物料理食堂</span>
                <span className="sa-badge">迷宫饭 × 双魔女 × 蘑菇魔女</span>
              </div>
              <h3 className="sa-card-title">迷宫饭 · 万界魔物料理食堂</h3>
              <p className="sa-card-desc">
                下地城猎魔物、回营地做大餐！俯视角迷宫狩猎采集（蛇尾鸡石化凝视、宝箱怪突袭）+ 三段式料理工坊（切配去毒、控火颠勺、调味出锅）+ 七人圆桌试吃差分：看玛露希尔哭着喊真香，陪黑魔女露娜吃第一顿团圆饭！五幕剧情 + 好感度与饱食增益循环。
              </p>
              <div className="sa-tags">
                <span>地城狩猎采集</span><span>三段式烹饪</span><span>玛露希尔真香</span><span>饱食 Buff 循环</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenDiner(); }} data-testid="sa-open-diner">
                <ChefHat size={16} /> 围坐森西的精金锅开饭 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-td" style={{ borderColor: 'rgba(56, 189, 248, 0.42)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/td_key.jpg')})`, backgroundPosition: 'center 30%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 策略塔防</span>
                <span className="sa-badge">洛琪希 × 惠惠 × 马哈特</span>
              </div>
              <h3 className="sa-card-title">魔女防线 · 星月塔防</h3>
              <p className="sa-card-desc">
                明日方舟式硬核塔防：地面阻挡与高台朝向部署、DP 费用回复与撤退再部署、暂停思考开技能！莎莉先锋击杀回费、梅普露挡 3 扛马哈特、洛琪希豪雷积雨云「乱魔」打断万物成金咏唱，惠惠一发 Explosion 核爆后倒地虚脱！三章剧情 + 无尽模式。
              </p>
              <div className="sa-tags">
                <span>阻挡与射程</span><span>乱魔打断咏唱</span><span>核爆虚脱梗</span><span>双路波次</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenTowerDefense(); }} data-testid="sa-open-td">
                <Shield size={16} /> 进入星月防线布阵 <ChevronRight size={15} />
              </button>
            </div>
          </div>
          <div className="sa-card sa-card-cards" style={{ borderColor: 'rgba(253, 224, 71, 0.4)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/card_key.jpg')})`, backgroundPosition: 'center 32%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 独立卡牌游戏</span>
                <span className="sa-badge">三角色 · 元素骰</span>
              </div>
              <h3 className="sa-card-title">七圣幻牌 · 星月牌馆</h3>
              <p className="sa-card-desc">
                三人小队出战、8 枚元素骰重投与弃牌调和、双方交替行动回合制对决！完整星月元素反应与角色专属被动，爆发只耗能量并附电影级特写。击败桐人、威尔、阿乌拉三位牌手开启卡包，收集 11 名联动角色卡！
              </p>
              <div className="sa-tags">
                <span>回合制策略</span><span>元素反应</span><span>卡包收集</span><span>爆发特写</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenCards(); }} data-testid="sa-open-cards">
                <Swords size={16} /> 进入星月牌馆 <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="sa-card sa-card-atelier" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/atelier_key.jpg')})`, backgroundPosition: 'center 36%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge amber">手绘法阵工坊</span>
                <span className="sa-badge">尖帽子 × 双魔女</span>
              </div>
              <h3 className="sa-card-title">星环绘阵工坊</h3>
              <p className="sa-card-desc">
                不用血统、只靠几何！在羊皮纸上亲手画外环、盖元素印、摆八类可反转楔符，还原《尖帽子的魔法工坊》真实规则：留缺口开关阵、嵌套环、空环爆炸彩蛋。六课剧情试炼 + 无限沙盒靶场 + 法阵手账收藏。
              </p>
              <div className="sa-tags">
                <span>自由手绘识别</span><span>物理试演场</span><span>反转与嵌套</span><span>手账收藏</span>
              </div>
              <button className="sa-cta amber" onClick={() => { onClose(); onOpenAtelier(); }} data-testid="sa-open-atelier">
                <PenTool size={16} /> 执起银尖笔进入工坊 <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="sa-card sa-card-tamer" style={{ borderColor: 'rgba(52, 211, 153, 0.55)' }}>
            <div className="sa-card-bg" style={{ backgroundImage: `url(${assetUrl('art/tm_key.jpg')})`, backgroundPosition: 'center 32%' }} />
            <div className="sa-card-shade" />
            <div className="sa-card-body">
              <div className="sa-badges">
                <span className="sa-badge gold">NEW 第 7 弹 · 捕捉收集养成</span>
                <span className="sa-badge">宝可梦 × 幻兽帕鲁 × 双魔女</span>
              </div>
              <h3 className="sa-card-title">星灵封印录 · 幻界魔物契约师</h3>
              <p className="sa-card-desc">
                俯视角野外实时投球抓宠（手下留情压血 + 睡眠点心麻痹叠概率 + 3 摇悬念）→ 4 条三段进化链与星石进化 → 9 属性克制 3v3 回合战与超杀立绘特写！踢馆洛琪希、梅普露、惠惠、菲伦四大道馆，击败宿敌桐人，在大师联赛决赛挑战冠军盟主芙莉莲；秘境深处还有传说「月冕星龙」与 8% 闪光异色等你收服。
              </p>
              <div className="sa-tags">
                <span>实时捕捉与公开概率</span><span>三段进化星石</span><span>四大道馆场地规则</span><span>冠军芙莉莲与神兽</span>
              </div>
              <button className="sa-cta gold" onClick={() => { onClose(); onOpenTamer(); }} data-testid="sa-open-tamer">
                <Sparkles size={16} /> 掷出契约水晶球 <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>

        <div className="sa-foot">
          <div className="sa-foot-item">
            <Layers size={16} color="#5eead4" />
            <span>幻界书库仍在书写新的篇章：每一页被点亮的传说，都会化作一方可以自由踏入的玩法世界。</span>
          </div>
          <div className="sa-foot-item">
            <Compass size={16} color="#f0b929" />
            <span>灵感星图当前还储备了 <b>{pendingCount}</b> 条待实现的 ACGN 创意，可在主大厅「灵感星图与日志」中查看。</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
