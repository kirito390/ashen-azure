export interface SpawnGroup {
  type: string;     // ENEMIES key
  count: number;
  interval: number; // seconds between each spawn in group
  delay: number;    // seconds after wave start before first spawn
  pathIndex: number;
}

export interface WaveDef {
  title: string;
  groups: SpawnGroup[];
  maxDuration: number; // if wave lasts longer than this and all spawns done, next wave may auto-start
}

export interface StoryLine {
  speaker: string; // SPEAKER_META key
  name?: string;
  text: string;
}

export interface TDLevelDef {
  id: string;
  chapter: string;
  name: string;
  subtitle: string;
  difficulty: number; // stars 1..3
  bgArt: string;
  theme: 'meadow' | 'snow' | 'gold' | 'endless';
  lp: number;
  startDp: number;
  intro: StoryLine[];
  outroWin: StoryLine[];
  outroLoseTip: string;
  // Grid characters: '#' scenery wall, '.' non-deploy ground, 'M' melee deploy pad (on path), 'R' ranged high-ground, 'S' spawn, 'B' base
  grid: string[];
  paths: [number, number][][];
  waves: WaveDef[];
  isEndless?: boolean;
}

function buildGridFromPaths(
  paths: [number, number][][],
  meleeCoords: [number, number][],
  rangedCoords: [number, number][],
  extraBlocked: [number, number][] = [],
): string[] {
  const g: string[][] = Array.from({ length: 7 }, () => Array(13).fill('.'));
  // Mark road non-deploy tiles on paths
  for (const path of paths) {
    for (let i = 0; i < path.length - 1; i++) {
      const [c0, r0] = path[i];
      const [c1, r1] = path[i + 1];
      const dc = Math.sign(c1 - c0), dr = Math.sign(r1 - r0);
      let c = c0, r = r0;
      g[r][c] = 'P'; // path road
      while (c !== c1 || r !== r1) {
        c += dc; r += dr;
        g[r][c] = 'P';
      }
    }
  }
  // Spawns & bases from first/last of each path
  for (const p of paths) {
    const [sc, sr] = p[0];
    g[sr][sc] = 'S';
    const [bc, br] = p[p.length - 1];
    g[br][bc] = 'B';
  }
  // Some scenery walls on '.' non-path cells for visual richness
  for (const [c, r] of extraBlocked) {
    if (g[r][c] === '.') g[r][c] = '#';
  }
  for (const [c, r] of rangedCoords) {
    if (g[r][c] !== '.' && g[r][c] !== '#') throw new Error(`Ranged tile ${c},${r} collides with ${g[r][c]}`);
    g[r][c] = 'R';
  }
  for (const [c, r] of meleeCoords) {
    if (g[r][c] !== 'P' && g[r][c] !== '.') throw new Error(`Melee tile ${c},${r} invalid base ${g[r][c]}`);
    g[r][c] = 'M';
  }
  return g.map((row) => row.join(''));
}

// Path helper: interpolate Manhattan corner polyline into every grid cell so path is contiguous orthogonal!
function expandWaypoints(corners: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < corners.length; i++) {
    const [c, r] = corners[i];
    if (i === 0) { out.push([c, r]); continue; }
    const [pc, pr] = out[out.length - 1];
    const dc = Math.sign(c - pc), dr = Math.sign(r - pr);
    let x = pc, y = pr;
    while (x !== c || y !== r) {
      x += dc; y += dr;
      out.push([x, y]);
    }
  }
  return out;
}

// ---------------- Level 1: 微风原野 ----------------
const L1_MAIN = expandWaypoints([[0, 2], [9, 2], [9, 4], [12, 4]]);
const L1_SIDE = expandWaypoints([[0, 5], [6, 5], [6, 2], [9, 2], [9, 4], [12, 4]]);

const L1_GRID_FINAL = buildGridFromPaths(
  [L1_MAIN, L1_SIDE],
  // Melee pads directly on road corners & straights
  [[3, 2], [6, 2], [9, 3], [8, 4], [4, 5]],
  // Ranged high-ground flanking the bends
  [[2, 1], [5, 1], [7, 1], [10, 1], [3, 3], [7, 3], [10, 3], [4, 4], [8, 5], [11, 3]],
  [[0, 0], [12, 0], [12, 6], [0, 6], [11, 6], [1, 6], [11, 0]],
);

// ---------------- Level 2: 冰雪峡谷 (two lanes merging at center) ----------------
const L2_NORTH = expandWaypoints([[0, 1], [4, 1], [4, 3], [9, 3], [9, 5], [12, 5]]);
const L2_SOUTH = expandWaypoints([[0, 5], [4, 5], [4, 3], [9, 3], [9, 5], [12, 5]]);

const L2_GRID_FINAL = buildGridFromPaths(
  [L2_NORTH, L2_SOUTH],
  [[2, 1], [4, 2], [2, 5], [6, 3], [8, 3], [9, 4], [11, 5]],
  [[2, 0], [3, 2], [5, 1], [6, 2], [8, 2], [10, 2], [10, 4], [5, 4], [6, 4], [2, 4], [11, 6], [7, 0], [7, 4]],
  [[0, 0], [12, 0], [12, 6], [0, 6], [1, 6], [12, 3]],
);

// ---------------- Level 3: 黄金乡决战 (long winding royal avenue) ----------------
const L3_MAIN = expandWaypoints([[0, 3], [5, 3], [5, 1], [10, 1], [10, 5], [12, 5]]);
const L3_FLANK = expandWaypoints([[0, 5], [3, 5], [3, 3], [5, 3], [5, 1], [10, 1], [10, 5], [12, 5]]); // merges at (5,3) and continues to base (12,5)

const L3_GRID_FINAL = buildGridFromPaths(
  [L3_MAIN, L3_FLANK],
  [[2, 3], [5, 2], [7, 1], [9, 1], [10, 3], [10, 4], [2, 5]],
  [[1, 2], [3, 2], [4, 2], [6, 2], [8, 2], [6, 0], [9, 0], [11, 2], [11, 4], [6, 4], [8, 4], [4, 4], [1, 4]],
  [[0, 0], [12, 0], [0, 6], [12, 6], [1, 0], [2, 6]],
);

// ---------------- Endless map: 环形回廊 ----------------
const ENDLESS_MAIN = expandWaypoints([[0, 3], [3, 3], [3, 1], [10, 1], [10, 5], [5, 5], [5, 3], [12, 3]]);
const ENDLESS_SIDE = expandWaypoints([[12, 1], [10, 1]]); // special spawn to (10,1) then shares main? Better independent full path below
const ENDLESS_P2 = expandWaypoints([[12, 1], [11, 1]]);

const ENDLESS_GRID = (() => {
  const main = ENDLESS_MAIN;
  // P2: from (12,1) west to (10,1) then rejoins main at (10,1) -> to (10,5)... construct full polyline:
  const p2 = expandWaypoints([[12, 1], [10, 1], [10, 5], [5, 5], [5, 3], [12, 3]]);
  // Note p2 ends at same B (12,3) as main — buildGridFromPaths marks last point B and first S.
  const g = buildGridFromPaths(
    [main, p2],
    [[1, 3], [3, 2], [6, 1], [9, 1], [10, 3], [8, 5], [5, 4]],
    [[2, 2], [4, 2], [7, 2], [9, 2], [6, 2], [9, 4], [7, 4], [4, 4], [2, 4], [6, 0], [11, 2]],
    [[0, 0], [12, 6], [0, 6]],
  );
  void ENDLESS_SIDE; void ENDLESS_P2;
  return g;
})();

export const TD_LEVELS: TDLevelDef[] = [
  {
    id: 'ch1_meadow',
    chapter: '第 1 章',
    name: '微风原野 · 初阵',
    subtitle: '学习阻挡、高台部署与朝向 —— 守住星辉圣晶',
    difficulty: 1,
    bgArt: 'art/td_key.jpg',
    theme: 'meadow',
    lp: 10,
    startDp: 16,
    grid: L1_GRID_FINAL,
    paths: [L1_MAIN, L1_SIDE],
    intro: [
      { speaker: 'narrator', text: '星辉圣所——漂浮在多元世界夹缝中的古老观测站，维系着各个作品世界之间的魔力平衡。今夜，观测站的警报声划破了宁静。' },
      { speaker: 'elaina', text: '哎呀呀，本来只是和芙莉莲小姐顺路来参观传说中的「星辉圣晶」，怎么一转眼到处都是空间裂隙和魔物呢？' },
      { speaker: 'frieren', text: '……这些魔物的气息不属于这个世界。它们想冲进圣所核心。菲伦，你也别愣着。' },
      { speaker: 'fern', text: '是，芙莉莲大人！各位，请把干员部署在道路上拦截敌人，高台留给远程术师。敌人走进蓝门会损伤圣晶！' },
      { speaker: 'elaina', text: '放心交给我吧。顺便说一句，只要我在场上，队伍的魔力费用（DP）攒得也会更快哦——这就叫精打细算。' },
    ],
    outroWin: [
      { speaker: 'fern', text: '第一波裂隙已经封闭了！不过……圣所深处的黄金结界好像被人从外面强行撕开了一道更大的口子。' },
      { speaker: 'frieren', text: '嗯，我闻到了一股让人不太舒服的味道。是魔族，而且不是普通的魔族。' },
      { speaker: 'narrator', text: '此时，圣所西侧的裂隙中，滚出了两名意外来客——一位撑着小法杖的蓝发少女，和一位扛着长柄法杖的红瞳少女。' },
    ],
    outroLoseTip: '建议：先用莎莉（低费先锋）和梅普露（阻挡 3 重装）卡在弯道【地面格 M】，后方高台【R 格】放伊蕾娜与菲伦交叉输出；重甲魔像物防极高，务必用术师而非近战物理硬砍。',
    waves: [
      {
        title: '第 1 波 · 侦察小鬼',
        maxDuration: 28,
        groups: [{ type: 'imp', count: 7, interval: 2.0, delay: 1, pathIndex: 0 }],
      },
      {
        title: '第 2 波 · 狼群试探',
        maxDuration: 30,
        groups: [
          { type: 'imp', count: 6, interval: 1.8, delay: 1, pathIndex: 0 },
          { type: 'wolf', count: 5, interval: 1.5, delay: 9, pathIndex: 0 },
        ],
      },
      {
        title: '第 3 波 · 铁石与飞翼',
        maxDuration: 34,
        groups: [
          { type: 'golem', count: 3, interval: 4.0, delay: 1, pathIndex: 0 },
          { type: 'bat', count: 6, interval: 1.8, delay: 5, pathIndex: 0 },
        ],
      },
      {
        title: '第 4 波 · 双路奔袭',
        maxDuration: 36,
        groups: [
          { type: 'wolf', count: 8, interval: 1.3, delay: 1, pathIndex: 1 },
          { type: 'imp', count: 8, interval: 1.6, delay: 3, pathIndex: 0 },
        ],
      },
      {
        title: '第 5 波 · 魔导师潜入（高法抗！用物理干员）',
        maxDuration: 40,
        groups: [
          { type: 'witch', count: 3, interval: 5.0, delay: 2, pathIndex: 1 },
          { type: 'golem', count: 3, interval: 4.5, delay: 5, pathIndex: 0 },
          { type: 'bat', count: 8, interval: 1.3, delay: 8, pathIndex: 1 },
        ],
      },
      {
        title: '终波 · 原野守护战',
        maxDuration: 46,
        groups: [
          { type: 'ogre', count: 2, interval: 7.0, delay: 1, pathIndex: 0 },
          { type: 'wolf', count: 10, interval: 1.1, delay: 2, pathIndex: 1 },
          { type: 'witch', count: 4, interval: 4.0, delay: 6, pathIndex: 0 },
          { type: 'golem', count: 3, interval: 4.0, delay: 12, pathIndex: 1 },
        ],
      },
    ],
  },
  {
    id: 'ch2_snow',
    chapter: '第 2 章',
    name: '冰雪峡谷 · 双路夜袭',
    subtitle: '南北双线同时进兵 + 需要阻挡 ≥2 的裂隙大将',
    difficulty: 2,
    bgArt: 'art/td_roxy.jpg',
    theme: 'snow',
    lp: 12,
    startDp: 18,
    grid: L2_GRID_FINAL,
    paths: [L2_NORTH, L2_SOUTH],
    intro: [
      { speaker: 'narrator', text: '圣所北侧的冰雪峡谷。刚才那道裂隙把两名异世界旅人卷到了这片雪地——蓝色双马尾的娇小魔术师正拍着斗篷上的雪，身旁的红瞳少女兴奋得两眼放光。' },
      { speaker: 'megumin', text: '太棒了！刚传送到新世界就有这么多魔物当靶子！吾名惠惠，红魔族第一的天才魔法师，就让你们见识一下最强攻击魔法——' },
      { speaker: 'roxy', text: '……你先冷静点，惠惠小姐。你的【爆裂魔法】放完一发就会原地躺平十秒钟吧？在防守阵地里那可是很要命的。' },
      { speaker: 'megumin', text: '啰、啰嗦！那一发就是浪漫！就算放完倒下，也会有伙伴替我收拾残局的对吧！' },
      { speaker: 'frieren', text: '原来如此，性格鲜明的小家伙们。洛琪希小姐，你的水圣魔法正好能帮我压制那些烦人的咏唱者。' },
      { speaker: 'roxy', text: '交给我吧。而且我观察到这次裂隙大将的盔甲……需要【阻挡数 2 以上】的干员才能拦住它，可别用脆皮去送。' },
    ],
    outroWin: [
      { speaker: 'megumin', text: '哈哈哈哈哈！看到了吗！刚才那一发 Explosion 直接把大将炸飞上天了！虽然落地后动不了……噗哇！' },
      { speaker: 'sally', text: '好好好，我们把你从坑里挖出来了。不过说正经的，圣所中央的黄金雾气越来越浓了。' },
      { speaker: 'narrator', text: '金色的雾气漫过走廊。所过之处，石砖、栏杆、甚至死去的魔物，都在一瞬之间凝固成了璀璨而不祥的纯金。' },
      { speaker: 'mahat', text: '——无需恐惧。万物化为黄金之后，痛苦与争斗便会一同停止。真是……无比宁静的共存啊。' },
      { speaker: 'frieren', text: '【万物成金魔法】……看来这次不拿出真本事，是回不去了。大家注意：一旦被黄金化就会无法动弹，洛琪希，等下战斗时你的「乱魔」拜托了。' },
      { speaker: 'roxy', text: '（握紧魔杖）打断敌人的高级咏唱，可是魔术师的看家本领。包在我身上！' },
    ],
    outroLoseTip: '建议：第 2 章是南北双线！北路和南路都要各放至少 1 个地面阻挡（莎莉+威尔分工或梅普露+威尔），Boss「巴尔坎」需要阻挡 ≥2 才能拦停，把梅普露留在中心 (6,3) 或 (8,3) 防守，惠惠大招留给精英和 Boss。',
    waves: [
      {
        title: '第 1 波 · 南北试探',
        maxDuration: 30,
        groups: [
          { type: 'imp', count: 6, interval: 1.9, delay: 1, pathIndex: 0 },
          { type: 'imp', count: 6, interval: 1.9, delay: 2, pathIndex: 1 },
        ],
      },
      {
        title: '第 2 波 · 雪原狼潮与魔蝠',
        maxDuration: 34,
        groups: [
          { type: 'wolf', count: 8, interval: 1.2, delay: 1, pathIndex: 0 },
          { type: 'wolf', count: 8, interval: 1.2, delay: 4, pathIndex: 1 },
          { type: 'bat', count: 8, interval: 1.2, delay: 10, pathIndex: 1 },
        ],
      },
      {
        title: '第 3 波 · 冰甲重像',
        maxDuration: 38,
        groups: [
          { type: 'golem', count: 4, interval: 3.6, delay: 1, pathIndex: 0 },
          { type: 'golem', count: 4, interval: 3.6, delay: 3, pathIndex: 1 },
          { type: 'witch', count: 3, interval: 4.5, delay: 8, pathIndex: 0 },
        ],
      },
      {
        title: '第 4 波 · 空陆协同',
        maxDuration: 38,
        groups: [
          { type: 'bat', count: 12, interval: 1.0, delay: 1, pathIndex: 0 },
          { type: 'bat', count: 10, interval: 1.1, delay: 5, pathIndex: 1 },
          { type: 'witch', count: 4, interval: 3.8, delay: 6, pathIndex: 1 },
          { type: 'ogre', count: 2, interval: 6.0, delay: 12, pathIndex: 0 },
        ],
      },
      {
        title: '第 5 波 · 精锐护卫团',
        maxDuration: 42,
        groups: [
          { type: 'goldknight', count: 5, interval: 3.2, delay: 1, pathIndex: 0 },
          { type: 'goldknight', count: 4, interval: 3.4, delay: 4, pathIndex: 1 },
          { type: 'ogre', count: 3, interval: 5.0, delay: 9, pathIndex: 1 },
          { type: 'wolf', count: 10, interval: 0.9, delay: 14, pathIndex: 0 },
        ],
      },
      {
        title: '第 6 波 · 总攻前夜',
        maxDuration: 44,
        groups: [
          { type: 'imp', count: 14, interval: 1.0, delay: 1, pathIndex: 0 },
          { type: 'golem', count: 4, interval: 3.5, delay: 3, pathIndex: 1 },
          { type: 'witch', count: 5, interval: 3.0, delay: 8, pathIndex: 0 },
          { type: 'bat', count: 10, interval: 0.9, delay: 12, pathIndex: 1 },
        ],
      },
      {
        title: '终波 · 裂隙先锋大将巴尔坎',
        maxDuration: 65,
        groups: [
          { type: 'balkan', count: 1, interval: 1, delay: 2, pathIndex: 0 },
          { type: 'goldknight', count: 6, interval: 3.0, delay: 4, pathIndex: 1 },
          { type: 'ogre', count: 3, interval: 6.0, delay: 10, pathIndex: 1 },
          { type: 'witch', count: 4, interval: 3.5, delay: 14, pathIndex: 0 },
          { type: 'wolf', count: 12, interval: 1.0, delay: 18, pathIndex: 1 },
        ],
      },
    ],
  },
  {
    id: 'ch3_golden',
    chapter: '第 3 章',
    name: '黄金乡 · 马哈特降临',
    subtitle: '终局决战：万物成金咏唱 vs 洛琪希「乱魔打断」',
    difficulty: 3,
    bgArt: 'art/td_mahat.jpg',
    theme: 'gold',
    lp: 15,
    startDp: 24,
    grid: L3_GRID_FINAL,
    paths: [L3_MAIN, L3_FLANK],
    intro: [
      { speaker: 'mahat', text: '……芙莉莲。六百年未见，你看起来还是老样子。还有这几位……人类、魔族、异世界的来客。你们也要阻碍「黄金」的宁静吗？' },
      { speaker: 'frieren', text: '马哈特，把别人的家园和时间都凝固成黄金，根本不是什么共存。这一次，我要在你的魔法生效前就拆解它。' },
      { speaker: 'mahat', text: '……【万物成金】是不讲条件的诅咒。只要我的咏唱完成，你也好，那位拿黑盾的小姑娘也好，都会变成不会说话的金像。' },
      { speaker: 'frieren', text: '那可不一定。为了破解这一招，我花了将近一百年研究你的魔力结构——现在的我【自身免疫万物成金】，站在场上还能帮队友把金化时间缩短 1.5 秒。' },
      { speaker: 'roxy', text: '（低声对旁边人说）各位听好！马哈特咏唱「万物成金」时头顶会出现金色读条——只要我的【豪雷积雨云】还在技力充满状态，就能在他读完条前用【乱魔】打断他的魔力回路！' },
      { speaker: 'maple', text: '那、那个金色大叔要怎么拦住呀？看起来好重！' },
      { speaker: 'elaina', text: '梅普露，这次全靠你了！马哈特需要【阻挡数 3】才能被拦停，全场只有你的黑盾挡得住他。我们会用全部火力掩护你！' },
      { speaker: 'megumin', text: '让开让开！等我把 Explosion 的火花塞满他的金库，看他还怎么优雅——嘿嘿嘿！' },
    ],
    outroWin: [
      { speaker: 'frieren', text: '——解析完毕。马哈特，你引以为傲的【万物成金】，我花了六百年……不，这次只花了一刻钟就解开给你看了。' },
      { speaker: 'narrator', text: '璀璨的金光如雪崩般从城墙与街道上退去！凝固成金色的石板重新恢复青灰，石像与魔物纷纷崩解化作尘埃，星辉圣所重新亮起了温暖的灯火。' },
      { speaker: 'mahat', text: '……原来如此。人心与魔力的解析，最终还是你更快一步……那么，这次就到此为止吧。' },
      { speaker: 'megumin', text: '赢——啦——！快扶我起来！我要再放一发 Explosion 庆祝胜利！虽然现在的魔力只够放个小火苗……' },
      { speaker: 'roxy', text: '唉……真拿你没办法。不过刚才那次【乱魔】打断……说实话，连我自己都觉得很漂亮呢。' },
      { speaker: 'elaina', text: '呵呵，大家都超棒的！今晚星月牌馆旁边那家松饼店，本灰之魔女请客——庆祝我们跨作品的大胜利！' },
    ],
    outroLoseTip: '建议：① 梅普露放在双路汇合咽喉 (5,2)（阻挡 3），威尔在 (7,1) 物理斩杀高法抗的暗咒魔导师（法师会优先攻击离自己最近的目标，近战靠前能保护后排）；② 把【洛琪希】放在 (4,2) 靠近梅普露（她的水圣治愈能持续奶前排！），平时不要用她技能，只在马哈特头顶出现咏唱读条时点「立即乱魔打断」——每次打断后马哈特约 29 秒才再咏唱，够洛琪希回满下一轮技力！③【芙莉莲】自身免疫万物成金并能缩短队友金化，放在 (8,2) 朝右可全程输出马哈特。',
    waves: [
      {
        title: '第 1 波 · 黄金先锋',
        maxDuration: 32,
        groups: [
          { type: 'goldknight', count: 4, interval: 3.0, delay: 1, pathIndex: 0 },
          { type: 'imp', count: 8, interval: 1.3, delay: 2, pathIndex: 1 },
        ],
      },
      {
        title: '第 2 波 · 金与影',
        maxDuration: 34,
        groups: [
          { type: 'goldknight', count: 4, interval: 2.8, delay: 1, pathIndex: 1 },
          { type: 'witch', count: 4, interval: 3.2, delay: 4, pathIndex: 0 },
          { type: 'bat', count: 10, interval: 1.0, delay: 6, pathIndex: 0 },
        ],
      },
      {
        title: '第 3 波 · 铁壁行军',
        maxDuration: 38,
        groups: [
          { type: 'golem', count: 3, interval: 3.8, delay: 1, pathIndex: 0 },
          { type: 'goldknight', count: 4, interval: 3.2, delay: 3, pathIndex: 1 },
          { type: 'ogre', count: 1, interval: 6.0, delay: 12, pathIndex: 0 },
        ],
      },
      {
        title: '第 4 波 · 七崩贤近卫队',
        maxDuration: 44,
        groups: [
          { type: 'ogre', count: 3, interval: 5.5, delay: 1, pathIndex: 0 },
          { type: 'witch', count: 3, interval: 4.0, delay: 8, pathIndex: 0 },
          { type: 'bat', count: 8, interval: 1.2, delay: 10, pathIndex: 1 },
        ],
      },
      {
        title: '第 5 波 · 黄金浪潮',
        maxDuration: 46,
        groups: [
          { type: 'goldknight', count: 5, interval: 3.2, delay: 1, pathIndex: 0 },
          { type: 'goldknight', count: 4, interval: 3.4, delay: 4, pathIndex: 1 },
          { type: 'wolf', count: 6, interval: 1.4, delay: 14, pathIndex: 1 },
        ],
      },
      {
        title: '终波 · 万物成金（黄金乡马哈特）',
        maxDuration: 135,
        groups: [
          { type: 'mahat', count: 1, interval: 1, delay: 2, pathIndex: 0 },
          { type: 'goldknight', count: 4, interval: 5.0, delay: 20, pathIndex: 0 },
          { type: 'imp', count: 6, interval: 1.5, delay: 38, pathIndex: 1 },
          { type: 'witch', count: 3, interval: 4.5, delay: 48, pathIndex: 1 },
          { type: 'bat', count: 6, interval: 1.5, delay: 64, pathIndex: 0 },
        ],
      },
    ],
  },
];

// Build Endless wave dynamically
export function buildEndlessWaves(count: number): WaveDef[] {
  const waves: WaveDef[] = [];
  const types = ['imp', 'wolf', 'golem', 'bat', 'witch', 'goldknight', 'ogre'];
  for (let w = 0; w < count; w++) {
    const scaleN = 1 + w * 0.12;
    const groups: SpawnGroup[] = [];
    const pools = types.slice(0, Math.min(types.length, 2 + Math.floor(w * 0.6)));
    for (let p = 0; p < pools.length; p++) {
      const t = pools[(w + p) % pools.length];
      groups.push({
        type: t,
        count: Math.min(22, Math.round((5 + (w % 4)) * scaleN)),
        interval: Math.max(0.55, 1.7 - w * 0.03),
        delay: 1 + p * 3.2,
        pathIndex: (w + p) % 2,
      });
    }
    if ((w + 1) % 5 === 0) {
      groups.push({ type: 'balkan', count: 1 + Math.floor(w / 15), interval: 12, delay: 4, pathIndex: w % 2 });
    }
    if ((w + 1) % 10 === 0) {
      groups.push({ type: 'mahat', count: 1, interval: 1, delay: 6, pathIndex: 0 });
    }
    waves.push({
      title: `无尽第 ${w + 1} 波${(w + 1) % 10 === 0 ? ' · 黄金乡降临' : (w + 1) % 5 === 0 ? ' · 大将突袭' : ''}`,
      groups,
      maxDuration: 30,
    });
  }
  return waves;
}

export const ENDLESS_LEVEL: TDLevelDef = {
  id: 'endless_rift',
  chapter: '无尽模式',
  name: '裂隙无尽巡礼',
  subtitle: '无限波次 · 每 5 波大将来袭 · 每 10 波黄金乡降临',
  difficulty: 3,
  bgArt: 'art/td_boss_fight.jpg',
  theme: 'endless',
  lp: 20,
  startDp: 20,
  isEndless: true,
  grid: ENDLESS_GRID,
  paths: [ENDLESS_MAIN, expandWaypoints([[12, 1], [10, 1], [10, 5], [5, 5], [5, 3], [12, 3]])],
  intro: [
    { speaker: 'elaina', text: '裂隙深处的魔力乱流停不下来了呢。既然这样，就把这里当成我们全明星魔女团的试炼场吧！' },
    { speaker: 'megumin', text: '好耶！不限量的爆裂魔法靶子！——虽然我每天……咳，每几分钟还是只能放一发。' },
    { speaker: 'frieren', text: '波次会一波比一波强。活用自己手里的先锋回费、重装阻挡和爆发时机，看看能守到第几波。' },
  ],
  outroWin: [],
  outroLoseTip: '无尽模式记录你坚守的最高波次！优先保证莎莉回费与梅普露高阻挡，洛琪希的暴雨打断在 10 波之后对抗马哈特是生命线。',
  waves: buildEndlessWaves(30), // Initial 30 waves; engine extends further procedurally!
};
