// 《迷宫饭 · 万界魔物料理食堂》 — 核心静态数据与差分逻辑
// 迷宫饭 (九井谅子) × 魔女之旅 × 葬送的芙莉莲 × 蘑菇魔女 (跨界同人彩蛋)

export type IngredientId =
  | 'mushroom' | 'scorpion' | 'slime' | 'basilisk_meat' | 'basilisk_egg'
  | 'armor_flesh' | 'mandrake' | 'bat_wing' | 'mimic_flesh' | 'luna_mush' | 'gold_truffle'
  | 'salt' | 'chili' | 'herb' | 'honey';

export interface Ingredient {
  id: IngredientId;
  name: string;
  emoji: string;
  category: 'meat' | 'plant' | 'mystic' | 'seasoning';
  color: string;
  toxicity: number; // 未处理毒素值 (0-3)
  rarity: 1 | 2 | 3 | 4;
  price: number;    // 商店采购单价（金币）
  desc: string;
  partDesc: string; // 森西食材解剖小课堂
}

export const INGREDIENTS: Record<IngredientId, Ingredient> = {
  mushroom: { id: 'mushroom', name: '行走菇菌伞', emoji: '🍄', category: 'plant', color: '#d9b382', toxicity: 0, rarity: 1, price: 6, desc: '迷宫一层最常见的魔物，走路姿势像小老头。断面雪白，越嚼越香。', partDesc: '森西提示：菌柄像香菇脚一样比菌伞更鲜美有嚼劲！顺着纤维斜切，别捏碎伞褶里的鲜汁。' },
  scorpion: { id: 'scorpion', name: '巨蝎净尾肉', emoji: '🦂', category: 'meat', color: '#ef4444', toxicity: 1, rarity: 1, price: 9, desc: '巨蝎腹部的虾状肌肉，肉质弹嫩。但内脏带苦味与微量毒素！', partDesc: '森西提示：像挑虾线一样沿背甲剔出深色内脏团！剔除干净就是上等虾仁般的口感。' },
  slime: { id: 'slime', name: '史莱姆胶质', emoji: '🫧', category: 'mystic', color: '#38bdf8', toxicity: 0, rarity: 1, price: 5, desc: '半透明凝胶状魔物。脱水干燥后是天然高汤基底，也能凝成果冻！', partDesc: '森西提示：史莱姆是迷宫的「净水器」，滤掉腥杂味后富含胶质，能替代奶油与淀粉勾芡。' },
  basilisk_meat: { id: 'basilisk_meat', name: '蛇尾鸡腿肉', emoji: '🍗', category: 'meat', color: '#f59e0b', toxicity: 0, rarity: 2, price: 12, desc: '上半像鸡下半像蛇的蛇尾鸡（Basilisk）腿肉，兼具鸡肉与蛇肉的鲜甜。', partDesc: '森西提示：逆着腿肉粗纹下刀，皮下脂肪要在猛火上逼出焦香！别被它的石化目光吓到手抖。' },
  basilisk_egg: { id: 'basilisk_egg', name: '蛇尾鸡金蛋', emoji: '🥚', category: 'meat', color: '#fbbf24', toxicity: 0, rarity: 2, price: 10, desc: '蛇尾鸡产下的橙金色大蛋，蛋黄浓稠如奶油，是滑蛋与蛋包的黄金材料。', partDesc: '森西提示：蛋黄和蛋白分开搅散，用温油慢慢推成云朵滑蛋，颜色像熔金一样漂亮。' },
  armor_flesh: { id: 'armor_flesh', name: '铠甲软体贝肉', emoji: '🐚', category: 'mystic', color: '#cbd5e1', toxicity: 0, rarity: 2, price: 14, desc: '藏在活动铠甲里面的海葵状软体魔物，肉质像大扇贝柱般清甜紧实。', partDesc: '森西提示：活铠甲其实是卵生软体动物！铁片当烤贝的壳用，但头盔片铁锈味重，只用肩甲和胸甲片！' },
  mandrake: { id: 'mandrake', name: '曼德拉草根', emoji: '🌿', category: 'plant', color: '#84cc16', toxicity: 2, rarity: 2, price: 11, desc: '人形根茎魔物，拔出时尖叫声极具魔力。根茎炖汤回甘，过量生食却有毒。', partDesc: '森西提示：戴好厚手套先去根须毒节！尖细侧根含生物碱最多，下刀干脆利落把毒节剜掉。' },
  bat_wing: { id: 'bat_wing', name: '大蝙蝠翼膜', emoji: '🦇', category: 'meat', color: '#a78bfa', toxicity: 0, rarity: 2, price: 9, desc: '大蝙蝠薄而有弹性的翼膜，裹上面衣油炸后像紫苏天妇罗般酥脆鲜香。', partDesc: '森西提示：去掉指骨关节硬刺，把膜摊平吸干水分，面衣才挂得薄脆均匀！' },
  mimic_flesh: { id: 'mimic_flesh', name: '宝箱怪拟态肉', emoji: '🎁', category: 'mystic', color: '#c084fc', toxicity: 1, rarity: 3, price: 20, desc: '伪装成宝箱的魔物，内里肉质像高级龙虾尾与白松露的结合体，异常鲜美。', partDesc: '森西提示：避开木箱状外壳和尖牙（甲壳硬），只取腹部雪白的软嫩拟态肉，一定要彻底加热！' },
  luna_mush: { id: 'luna_mush', name: '月光蓝毒菇', emoji: '🌙', category: 'plant', color: '#818cf8', toxicity: 3, rarity: 3, price: 22, desc: '黑魔女露娜魔力滋养的荧光蓝菇。孢子微弱致幻，但菇肉本身鲜甜似白松露！', partDesc: '森西提示：蓝伞褶下藏着深蓝毒线！用极精准的刀法沿菌柄环切一圈剥离外皮，去毒后炖奶汤美如月光。' },
  gold_truffle: { id: 'gold_truffle', name: '黄金松露菇', emoji: '✨', category: 'plant', color: '#facc15', toxicity: 0, rarity: 4, price: 45, desc: '受黄金乡残余魔力浸染变异的传说菌菇，散发浓郁坚果与焦糖香气。', partDesc: '森西提示：珍惜食材只需薄切！切太厚反而浪费香气，配一点岩盐与热油激香就足够震撼。' },
  salt: { id: 'salt', name: '洞穴岩盐', emoji: '🧂', category: 'seasoning', color: '#f8fafc', toxicity: 0, rarity: 1, price: 3, desc: '岩层析出的纯净结晶盐，能让魔物肉的鲜味拔高一个层次。', partDesc: '森西提示：出锅前最后撒盐，肉汁才不会提前流失。' },
  chili: { id: 'chili', name: '火焰花椒', emoji: '🌶️', category: 'seasoning', color: '#ef4444', toxicity: 0, rarity: 1, price: 4, desc: '长在热泉边的辛香料，麻香带微辣，玛露希尔怕辣、奇尔查克却意外喜欢。', partDesc: '森西提示：干锅焙香再碾碎，麻香比直接生嚼浓郁十倍。' },
  herb: { id: 'herb', name: '迷宫香草', emoji: '🌱', category: 'seasoning', color: '#4ade80', toxicity: 0, rarity: 1, price: 3, desc: '长在石缝微光处的清香绿叶，去腥解腻，让炖菜颜色鲜亮。', partDesc: '森西提示：关火前撒一把，翠绿的颜色能骗过玛露希尔让她放下戒心！' },
  honey: { id: 'honey', name: '琥珀树蜜', emoji: '🍯', category: 'seasoning', color: '#f59e0b', toxicity: 0, rarity: 1, price: 5, desc: '迷宫巨型花蜜虫酿造的琥珀色树蜜，甜香醇厚，莱欧斯的最爱。', partDesc: '森西提示：加热超过太久会发酸，关火余温融化最香甜。（奇尔查克：别放太多！）' },
};

export const INGREDIENT_ORDER: IngredientId[] = [
  'mushroom', 'scorpion', 'slime', 'basilisk_meat', 'basilisk_egg',
  'armor_flesh', 'mandrake', 'bat_wing', 'mimic_flesh', 'luna_mush', 'gold_truffle',
  'salt', 'chili', 'herb', 'honey',
];

export type CookMethod = 'stew' | 'grill' | 'fry' | 'steam';

export const METHOD_META: Record<CookMethod, { name: string; vessel: string; desc: string; tip: string }> = {
  stew: { name: '慢火炖煮', vessel: '精金盾改造大锅', desc: '受热均匀、汤头醇厚，极难焦糊。森西用精金盾牌改造成的宝贝炖锅。', tip: '奇尔查克：「那口锅本来就是你的盾吧？！剑也是秘银的，你怎么不把全身装备都炖了？」' },
  grill: { name: '猛火炙烤', vessel: '迷宫火焰陷阱岩板', desc: '直接借用迷宫火焰陷阱的猛烈火力，外皮焦脆焦香，但需要勤翻动防焦。', tip: '森西：「火焰陷阱用来烤肉，火系魔法用来暖手——各得其所，谁也别瞧不起谁。」' },
  fry: { name: '滚油酥炸', vessel: '陷阱储油罐热油', desc: '用迷宫热油陷阱里的清油炸制，面衣金黄酥脆，但油温蹿升极快！', tip: '森西：「切食材用断头斧陷阱、油用热油陷阱、火用火焰陷阱——迷宫本身就是一座大厨房！」' },
  steam: { name: '石锅蒸焖', vessel: '清扫者砖块石锅', desc: '森西把迷宫清扫者修补城墙的石砖挖空做成的石锅，蒸汽柔和锁鲜。', tip: '玛露希尔：「连墙砖都不放过……等一下，这石锅焖出来的蛋饭怎么香成这样？！」' },
};

export interface Recipe {
  id: string;
  name: string;
  art: string;
  artFilter?: string;
  needs: { id: IngredientId; qty: number }[];
  bonusSeasoning: IngredientId; // 额外加入可提味的调料
  method: CookMethod;
  dayUnlock: number; // 第几天剧情解锁（自由搭配也能解锁）
  sweet?: boolean;   // 甜味料理标签（奇尔查克不爱甜，玛露希尔莱欧斯爱甜）
  spicy?: boolean;   // 辛辣标签
  baseTaste: number; // 基础美味度
  desc: string;
  lore: string;      // 食谱典故
  buffId: string;
}

export interface MealBuff {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  atkMul?: number;
  hpMul?: number;
  speedMul?: number;
  defMul?: number;
  antidote?: boolean;
  luck?: number; // 额外掉落概率
}

export const BUFFS: Record<string, MealBuff> = {
  buff_stamina: { id: 'buff_stamina', name: '饱腹之力·浓汤暖胃', icon: '🍲', color: '#f59e0b', desc: '远征最大生命 +40%、近战伤害 +20%。热汤下肚，浑身是劲！', hpMul: 1.4, atkMul: 1.2 },
  buff_swift: { id: 'buff_swift', name: '轻盈步伐·石锅蛋饭', icon: '🍚', color: '#facc15', desc: '远征移动速度 +22%、攻击伤害 +15%、生命 +20%。碳水带来纯粹力量。', speedMul: 1.22, atkMul: 1.15, hpMul: 1.2 },
  buff_grill: { id: 'buff_grill', name: '猛火热血·烤鸡豪快', icon: '🍗', color: '#ef4444', desc: '远征攻击伤害 +35%、生命 +25%！莱欧斯吃了直呼想跟蛇尾鸡再赛一场。', atkMul: 1.35, hpMul: 1.25 },
  buff_shell: { id: 'buff_shell', name: '甲片庇护·钙质充盈', icon: '🛡️', color: '#cbd5e1', desc: '远征受到伤害减免 30%、生命 +35%。吃铠甲防铠甲！', defMul: 0.7, hpMul: 1.35 },
  buff_lucky: { id: 'buff_lucky', name: '黄金油脂·财运亨通', icon: '✨', color: '#fde047', desc: '远征采集双倍概率大幅提升（+65% 双倍掉落）、移速 +15%、伤害 +25%。', luck: 0.65, speedMul: 1.15, atkMul: 1.25 },
  buff_luna: { id: 'buff_luna', name: '月光孢子的祝福', icon: '🌙', color: '#a78bfa', desc: '免疫曼德拉草与孢子毒素伤害！伤害 +25%、生命 +40%、双倍掉落 +35%。', antidote: true, atkMul: 1.25, hpMul: 1.4, luck: 0.35 },
};

export const RECIPES: Recipe[] = [
  { id: 'r_hotpot', name: '蝎子走菇精金炖锅', art: 'art/dish_hotpot.jpg', needs: [{ id: 'mushroom', qty: 2 }, { id: 'scorpion', qty: 1 }], bonusSeasoning: 'salt', method: 'stew', dayUnlock: 1, baseTaste: 78, buffId: 'buff_stamina', desc: '迷宫饭的第一餐！汤色金黄，蝎肉弹如虾仁，走菇鲜掉眉毛。', lore: '森西加入小队时做的第一道菜：蝎子必须剔净内脏去苦味，走菇连柄切片，精金盾锅里慢炖出奶黄金汤。' },
  { id: 'r_slime', name: '澄明史莱姆高汤与琥珀冻', art: 'art/dish_slime_stew.jpg', needs: [{ id: 'slime', qty: 2 }], bonusSeasoning: 'herb', method: 'steam', dayUnlock: 1, baseTaste: 74, buffId: 'buff_swift', desc: '清澈透亮的琥珀高汤配晶莹剔透的胶质凉冻，清爽鲜甜。', lore: '森西过滤史莱姆杂质的绝活：小火慢蒸不翻滚，汤清如水却鲜得惊人，剩下的胶冻凝成琥珀冻。' },
  { id: 'r_roast', name: '岩盐猛火烤蛇尾鸡', art: 'art/dish_basilisk_roast.jpg', needs: [{ id: 'basilisk_meat', qty: 2 }], bonusSeasoning: 'salt', method: 'grill', dayUnlock: 2, baseTaste: 84, buffId: 'buff_grill', desc: '外皮焦脆流油、内里蒜瓣肉多汁，森西第三餐同款豪迈烤物。', lore: '面对蛇尾鸡的石化凝视，森西的回答是：先把羽毛烫干净，抹上洞穴岩盐，借火焰陷阱烤到皮酥肉烂！' },
  { id: 'r_egg', name: '清扫者石锅鸡蛇滑蛋饭', art: 'art/dish_mimic_rice.jpg', needs: [{ id: 'basilisk_egg', qty: 1 }, { id: 'basilisk_meat', qty: 1 }], bonusSeasoning: 'chili', method: 'steam', dayUnlock: 2, baseTaste: 86, buffId: 'buff_swift', desc: '滑蛋如金云盖饭，石锅保温到最后一口都烫嘴鲜香（捏他可卡托里斯石烧滑蛋盖饭）。', lore: '森西用迷宫清扫者修补墙体的石砖挖成石锅，蛇尾鸡蛋液与鸡腿丁在石锅余温里慢慢焖成云朵滑蛋。' },
  { id: 'r_armor', name: '炭火黄油焗软体甲片烧', art: 'art/dish_armor_grill.jpg', needs: [{ id: 'armor_flesh', qty: 2 }], bonusSeasoning: 'herb', method: 'grill', dayUnlock: 2, baseTaste: 88, buffId: 'buff_shell', desc: '把骑士肩甲当牡蛎壳烤！软体肉像大扇贝般鲜甜，盔甲造型拉满话题度。', lore: '莱欧斯为报「剥金团时期第一次被活动铠甲刺死」之仇提议吃铠甲，结果森西发现里面的软体动物烤起来意外美味（头盔片铁锈味重，弃用）。' },
  { id: 'r_tempura', name: '曼德拉草时蔬黄金天妇罗', art: 'art/dish_mandrake_tempura.jpg', needs: [{ id: 'mandrake', qty: 1 }, { id: 'bat_wing', qty: 1 }], bonusSeasoning: 'salt', method: 'fry', dayUnlock: 3, spicy: false, baseTaste: 87, buffId: 'buff_grill', desc: '金黄薄脆面衣锁住根茎甘甜与翼膜鲜香，蘸萝卜泥汁解腻一绝。', lore: '森西用断头斧陷阱切根、热油陷阱取油、火焰陷阱加热——曼德拉草先精确去毒再裹蛇尾鸡蛋面衣下锅！' },
  { id: 'r_mimic_pot', name: '宝箱怪麻辣鲜香锅', art: 'art/dish_hotpot.jpg', artFilter: 'hue-rotate(-16deg) saturate(1.4) contrast(1.05)', needs: [{ id: 'mimic_flesh', qty: 1 }, { id: 'scorpion', qty: 1 }], bonusSeasoning: 'chili', method: 'stew', dayUnlock: 3, spicy: true, baseTaste: 90, buffId: 'buff_shell', desc: '拟态肉像龙虾尾般嫩滑，麻辣红油翻滚，越吃越上头。', lore: '奇尔查克平生最恨宝箱怪（第一次死亡就是被咬的），但当他把「仇人的肉」做成麻辣香锅……连他都沉默了。' },
  { id: 'r_sweet_cheese', name: '蜂蜜熔岩起司蛋糕（迷宫版）', art: 'art/dish_cheese_cake.jpg', needs: [{ id: 'slime', qty: 2 }], bonusSeasoning: 'honey', method: 'steam', dayUnlock: 2, sweet: true, baseTaste: 89, buffId: 'buff_swift', desc: '用史莱姆凝乳与琥珀树蜜做出的绵密伪乳酪蛋糕，莱欧斯感动落泪！', lore: '莱欧斯这辈子最爱起司蛋糕（因为从小从没吃过头足类以外那么多奶制品）。森西用史莱姆胶质滤出凝乳还原了这份温柔。' },
  { id: 'r_luna', name: '月光菇梦幻白奶炖', art: 'art/dish_luna_stew.jpg', needs: [{ id: 'luna_mush', qty: 2 }, { id: 'slime', qty: 1 }], bonusSeasoning: 'herb', method: 'stew', dayUnlock: 4, baseTaste: 93, buffId: 'buff_luna', desc: '蓝紫月光色菌菇片在奶白浓汤里舒展，温柔鲜香直抵心底。', lore: '为孤独的黑魔女露娜特制的共食之味：史莱姆胶质替代奶油熬出雪白汤底，毒素需极精细去净，让所有人都能毫无顾虑地碰杯。' },
  { id: 'r_golden', name: '黄金乡星辉魔物全席', art: 'art/dish_golden_feast.jpg', needs: [{ id: 'gold_truffle', qty: 1 }, { id: 'basilisk_meat', qty: 1 }, { id: 'armor_flesh', qty: 1 }], bonusSeasoning: 'herb', method: 'grill', dayUnlock: 5, baseTaste: 98, buffId: 'buff_lucky', desc: '金色松露、蜜汁烤肉与黄油甲片齐聚一堂的传说级魔物盛宴！', lore: '芙莉莲看着金珀色的菜肴若有所思：「在黄金乡，人们被夺走了饥饿，也失去了围坐吃饭的快乐。能感到饿，其实是活着的幸福。」' },
];

export type DinerId = 'laios' | 'marcille' | 'senshi' | 'chilchuck' | 'elaina' | 'frieren' | 'luna';

export interface DinerInfo {
  id: DinerId;
  name: string;
  speaker: string;      // SPEAKER_META key
  speakerHappy?: string; // 高兴时切换的表情头像 key
  title: string;
  color: string;
  bio: string;
  favoriteNote: string;
  unlockDay: number;
}

export const DINERS: DinerInfo[] = [
  { id: 'laios', name: '莱欧斯', speaker: 'laios', title: '魔物狂热剑士 · 未来的「恶食王」', color: '#fbbf24', unlockDay: 1, bio: '金发骑士，对魔物生态了如指掌。最大爱好是吃魔物和起司蛋糕；唯独讨厌头足类（章鱼乌贼）。', favoriteNote: '喜好：魔物肉、乳制品、新奇部位！只要处理干净，越稀奇越两眼放光。' },
  { id: 'marcille', name: '玛露希尔', speaker: 'marcille', title: '半精灵魔法使 · 真香定律代言人', color: '#4ade80', unlockDay: 1, bio: '出身魔法学院的高材生半精灵，最初坚决拒绝吃魔物。表情包制造机，却在森西的手艺下一次次沦陷。', favoriteNote: '喜好：精致甜点；讨厌未去毒的魔物与卖相可怕的原形部位。真香会嘴硬！' },
  { id: 'senshi', name: '森西（先西）', speaker: 'senshi', title: '112 岁矮人斧战士 · 魔物料理宗师', color: '#d97706', unlockDay: 1, bio: '本名伊兹甘达的先西，在迷宫研究魔物料理十年。用精金盾当锅、秘银做菜刀，最看重营养均衡与尊重生命。', favoriteNote: '喜好：火候到位的料理、营养均衡的搭配、认真对待魔物食材的心意。' },
  { id: 'chilchuck', name: '奇尔查克', speaker: 'chilchuck', title: '29 岁半身人开锁师 · 冷面吐槽担当', color: '#d6a57c', unlockDay: 1, bio: '看似少年实则 29 岁、有三个女儿的老练开锁师。不喜欢甜食、严格控制 BMI 18 体重，怕宝箱怪，爱喝啤酒。', favoriteNote: '喜好：咸香肉菜、麻辣去腻；讨厌过甜料理（会念叨热量超标！）。' },
  { id: 'elaina', name: '伊蕾娜', speaker: 'elaina', speakerHappy: 'elaina_smile', title: '灰之魔女 · 优雅蹭饭旅行家', color: '#f0b929', unlockDay: 1, bio: '骑着扫帚周游列国的灰之魔女，自称美貌与智慧并存。路过迷宫被香气吸引而来，对美食有犀利又优雅的品鉴。', favoriteNote: '喜好：卖相优雅精致的料理、干净的美味，喜欢边吃边在游记里写金句。' },
  { id: 'frieren', name: '芙莉莲', speaker: 'frieren', speakerHappy: 'frieren_happy', title: '葬送精灵 · 沉默干饭机器', color: '#5eead4', unlockDay: 1, bio: '活了上千年的精灵大魔法使。平时云淡风轻，吃饭时永远最专注，碗总是第一个见底。', favoriteNote: '喜好：热腾腾的炖菜与烤肉。表情越平静，说明她吃得越投入。' },
  { id: 'luna', name: '露娜', speaker: 'luna', title: '黑魔女 · 蘑菇丛中的孤独少女', color: '#a78bfa', unlockDay: 4, bio: '触碰之处会生长毒菇、呼吸带孢子的黑魔女（《蘑菇魔女》跨界灵感）。其实很温柔，一直渴望能和别人同桌吃饭。', favoriteNote: '喜好：彻底去毒后大家一起分享的热乎料理。心意比调味料更重要。' },
];

// ---------------- 品尝差分逻辑（纯函数，可单测） ----------------
export interface DishResult {
  recipeId: string;
  name: string;
  art: string;
  artFilter?: string;
  method: CookMethod;
  quality: 'S' | 'A' | 'B' | 'C';
  totalScore: number;    // 0-100+
  prepScore: number;     // 切配 0-100
  heatScore: number;     // 火候 0-100
  seasonScore: number;   // 调味 0-100
  freshness: number;     // 食材平均新鲜度 0-100
  residueToxicity: number; // 成品残留毒素 0-4 (>=3 引发搞笑幻觉)
  usedSeasonings: IngredientId[];
  extraIngredients: IngredientId[]; // 自由搭配额外放入的主食材
  sweet: boolean;
  spicy: boolean;
  buffId: string;
  ingredientsSignature: string; // 主食材组合签名
}

export type MoodKey = 'ecstasy' | 'happy' | 'content' | 'reluctant' | 'refuse' | 'poisoned';

export interface ReactionResult {
  dinerId: DinerId;
  mood: MoodKey;
  emoji: string;
  label: string;
  text: string;
  affinityGain: number; // -2 到 +6
  toleranceDelta: number; // 仅玛露希尔等成长型角色累计真香耐受度
  color: string;
}

export function computeReaction(
  dinerId: DinerId,
  dish: DishResult,
  state: { affinity: Record<string, number>; tolerance: Record<string, number>; completedChapters?: number[] },
): ReactionResult {
  const tol = state.tolerance[dinerId] || 0; // 玛露希尔真香耐受成长 0..5
  const tox = dish.residueToxicity;

  // 1. 毒素残留未清干净 -> 搞笑幻觉差分（不会真的受伤，但无法吃得开心）
  if (tox >= 2.4 && dinerId !== 'senshi') {
    const funny: Record<string, string> = {
      laios: '「哇……桌子上的烤鸡腿长出了翅膀，在跟我讲解迷宫生态史！好神奇的幻觉，等等——这真的是幻觉吗？！」（莱欧斯盯着空气和「小人」跳了一分钟舞）',
      marcille: '「呜哇啊啊！我不要看见会跳舞的蘑菇小人！我说它们怎么围着我唱校歌啊——快把它拿开！嗝！」（玛露希尔满脸通红地扒着桌沿）',
      chilchuck: '「……咳咳。我虽然三十岁了没见过这种世面——那边的蛋糕正在对我鞠躬。森西，解药，快点，别先尝汤。」（奇尔查克冷静地扶着椅背滑到桌底）',
      elaina: '「哎呀呀……茶壶里冒出了三个会念咒语的迷你伊蕾娜在夸我漂亮。虽然我同意她们的观点，但这绝对是见手青级别的魔法事故。」（灰之魔女优雅地扶住了额头）',
      frieren: '「……天花板变成了一千年前相会的草原。……嗯，风景不错。但是芙莉莲想要再吃一口肉。」（精灵平静地伸手去够幻影盘子）',
      luna: '「对、对不起……是因为我带来的蓝菇……呜，我明明那么想让大家开心地吃……我这就去重新找去毒的菇！」（露娜急得快哭出来了）',
    };
    const f = funny[dinerId] || '「眼前出现了奇怪的幻影……」';
    return { dinerId, mood: 'poisoned', emoji: '🌈', label: '毒素小幻觉', text: f, affinityGain: dinerId === 'luna' ? -1 : -2, toleranceDelta: 0, color: '#c084fc' };
  }

  if (dinerId === 'laios') {
    if (dish.sweet) {
      return dish.quality === 'S' || dish.quality === 'A'
        ? { dinerId, mood: 'ecstasy', emoji: '🍰', label: '感动落泪', text: '「呜呜……这个绵密的奶香和蜂蜜味！真的是起司蛋糕的味道！森西，你就是神！再来三块——不，半锅！」', affinityGain: 6, toleranceDelta: 1, color: '#fbbf24' }
        : { dinerId, mood: 'happy', emoji: '😋', label: '心满意足', text: '「起司蛋糕！虽然口感稍微有点弹弹的，但奶甜味一点不含糊！莱欧斯大满足！」', affinityGain: 4, toleranceDelta: 1, color: '#fbbf24' };
    }
    if (dish.quality === 'S') {
      return { dinerId, mood: 'ecstasy', emoji: '🤩', label: '魔物狂热巅峰', text: dish.name.includes('铠甲')
        ? '「太棒了！当年在剥金团把我刺个对穿的骑士铠甲，今天居然被我裹着黄油吃进肚子……这就是复仇（和美味）的滋味啊！」'
        : `「这鲜味……这块肉的筋膜走向、这个汁水！我感觉自己离理解魔物的本质又近了一步！能活在这个有魔物的世界真是太好了！」`, affinityGain: 6, toleranceDelta: 1, color: '#fbbf24' };
    }
    if (dish.quality === 'C') {
      return { dinerId, mood: 'content', emoji: '🤔', label: '津津有味', text: '「嗯……火候稍微偏了一点点，不过魔物本身的鲜味还在！对了玛露希尔，你知道刚才我们在外面抓它的时候它还在产孢子吗——」「闭嘴吃你的！」', affinityGain: 2, toleranceDelta: 1, color: '#fbbf24' };
    }
    return { dinerId, mood: 'happy', emoji: '😋', label: '大口狼吞虎咽', text: `「好吃！这个「${dish.name}」比干巴巴的硬面包强一百倍！肚子填饱了我们明天就能继续往更深处走，对吧森西！」`, affinityGain: 4, toleranceDelta: 1, color: '#fbbf24' };
  }

  if (dinerId === 'marcille') {
    // 玛露希尔真香五阶段成长 + 菜品质量差分
    if (dish.sweet && dish.quality !== 'C') {
      return { dinerId, mood: dish.quality === 'S' ? 'ecstasy' : 'happy', emoji: '🧁', label: '甜品毫无抵抗力', text: dish.quality === 'S'
        ? '「这、这个滑溜溜的甜香……不、不对，我一定是在做梦，魔物的胶质怎么可能做出这么优雅的甜点……（眼睛发亮地举起叉子又挖了一大块）真好吃！唔，你们不许看我吃相！」'
        : '「哼，只、只要是甜点就不算违规吃魔物！我这是为了替大家检验糖分是否安全……唔，再来一小口！」', affinityGain: 5, toleranceDelta: 1, color: '#4ade80' };
    }
    if (tox === 2 && (dish.extraIngredients.includes('luna_mush') || dish.ingredientsSignature.includes('luna_mush')) ) {
      return { dinerId, mood: 'reluctant', emoji: '😣', label: '心惊胆战抿一口', text: '「蓝、蓝色的蘑菇真的去了毒吗……森西你发誓没有骗我？呜……我闭着眼睛吃……（小小咬了一口）……咦？滑滑的，奶香把土腥味全盖住了……但我还是在发抖！」', affinityGain: 2, toleranceDelta: 1, color: '#86efac' };
    }
    // 高魔物抗拒特征食材
    const scaryParts = dish.extraIngredients.includes('mimic_flesh') || dish.ingredientsSignature.includes('mimic_flesh') || dish.name.includes('宝箱怪');
    if (scaryParts && tol < 3 && dish.quality !== 'S') {
      return { dinerId, mood: 'refuse', emoji: '🙅‍♀️', label: '死死抱住盘子摇头', text: '「不行！绝对不行！那可是会把人咬碎的宝箱怪！它的肉装在盘子里跟装了假牙有什么区别啊——莱欧斯你不许趁我不注意往我嘴里塞！」', affinityGain: 0, toleranceDelta: 0, color: '#fb7185' };
    }
    if (dish.quality === 'S') {
      return { dinerId, mood: 'ecstasy', emoji: '😭✨', label: '真香大哭流泪', text: tol < 2
        ? '「呜……我明明下定决心一口都不吃的……可是为什么、为什么森林里的蘑菇和肉能煮成这么温暖的味道……呜哇啊啊好好吃！！（眼泪大颗大颗掉进碗里，筷子却快出残影）」'
        : '「我已经不想再抵抗了！太！好！吃！了！伊蕾娜小姐你快记到你的旅行书里去，就说这是全大陆最棒的味道！森西，明天……明天也请多做一些！」', affinityGain: 6, toleranceDelta: 2, color: '#4ade80' };
    }
    if (dish.quality === 'A') {
      if (tol >= 2) {
        return { dinerId, mood: 'happy', emoji: '😋', label: '主动添饭嘴硬', text: '「……（默默把空碗递给森西）我不是喜欢吃魔物哦！我只是觉得，如果剩下一半不吃掉，会显得刚才哭得稀里哗啦的我很傻而已！」', affinityGain: 4, toleranceDelta: 1, color: '#4ade80' };
      }
      return { dinerId, mood: 'content', emoji: '🥺', label: '皱眉后真香一口', text: '「哼，我是看在你刀工处理得很干净的份上才尝这一小口的……（嚼嚼）……呸、呸呸！谁准你做得这么下饭的啦！害我连吃了三大口！」', affinityGain: 3, toleranceDelta: 1, color: '#4ade80' };
    }
    if (dish.quality === 'B') {
      if (tol >= 3) {
        return { dinerId, mood: 'content', emoji: '😊', label: '习以为常', text: '「今天这个味道也还不错嘛。……喂，莱欧斯，把你筷子从我的碗边挪开！我自己的这份还没吃完呢。」', affinityGain: 3, toleranceDelta: 1, color: '#4ade80' };
      }
      return { dinerId, mood: 'reluctant', emoji: '😖', label: '边哭边捏鼻子吃', text: '「好险……没吃出虫子的形状……唔，肉倒是挺嫩的。我、我这是为了补充魔力才勉强咽下去的，才不是觉得好吃！」', affinityGain: 2, toleranceDelta: 1, color: '#86efac' };
    }
    return { dinerId, mood: 'reluctant', emoji: '😫', label: '含泪吞下', text: '「（一口把菜倒进嘴里然后仰头灌三口水）呜……又腥又焦……我就知道魔物不能相信！只有森西做别的菜的时候我才吃得下……」', affinityGain: 1, toleranceDelta: 0, color: '#94a3b8' };
  }

  if (dinerId === 'senshi') {
    const balanced = dish.extraIngredients.length >= 1 || dish.ingredientsSignature.includes('slime') || dish.ingredientsSignature.includes('mushroom');
    if (dish.prepScore >= 85 && dish.heatScore >= 85) {
      return { dinerId, mood: 'ecstasy', emoji: '👨‍🍳', label: '宗师级欣慰大笑', text: '「哈哈哈哈哈！好刀工，好火候！连魔物的筋络都顺着纹理断得干干净净，这口精金锅跟着我十年，今天算是遇见知音了！孩子们，吃饱肚子才有命把路走下去！」', affinityGain: 6, toleranceDelta: 0, color: '#d97706' };
    }
    if (!balanced) {
      return { dinerId, mood: 'content', emoji: '🥘', label: '营养啰嗦叮嘱', text: '「味道是不错，就是配菜少了点纤维素！肉和菇要一起吃才营养均衡——对，就是森西我常说的『吃饭要讲循环，不能只盯着一块肉猛塞』！」', affinityGain: 3, toleranceDelta: 0, color: '#d97706' };
    }
    if (dish.quality === 'C') {
      return { dinerId, mood: 'content', emoji: '🧐', label: '严厨敲打', text: '「锅里的泡泡都烧黑了才想起来关火，年轻人太急躁！不过嘛——你处理食材的时候很认真，没有糟蹋魔物的性命，这份心意爷爷看在眼里。来，喝口热汤顺一顺。」', affinityGain: 2, toleranceDelta: 0, color: '#d97706' };
    }
    return { dinerId, mood: 'happy', emoji: '😊', label: '满意点头', text: '「嗯，鲜美的东西不需要用魔法花里胡哨地去掩饰，好好借迷宫的火、石头和盐，味道自然就出来了。这比任何魔法卷轴都管用。」', affinityGain: 4, toleranceDelta: 0, color: '#d97706' };
  }

  if (dinerId === 'chilchuck') {
    if (dish.sweet) {
      return { dinerId, mood: 'reluctant', emoji: '🙄', label: '热量报警', text: dish.quality === 'S'
        ? '「……太甜了，甜得我牙疼。而且你们知不知道自己刚才吃下去的东西热量有多高？我这个 BMI 18 是靠每天躲开陷阱维持出来的……（说归说，还是把杯沿沾的蜂蜜舔干净了）」'
        : '「又是甜的。森西，跟你说过多少次我不喜欢甜的东西，吃了除了长腰围什么用都没有。……啤酒呢？还有剩的吗？」', affinityGain: 1, toleranceDelta: 0, color: '#d6a57c' };
    }
    if (dish.spicy && (dish.quality === 'S' || dish.quality === 'A')) {
      return { dinerId, mood: 'happy', emoji: '🍺', label: '麻辣配酒绝配', text: '「呼……麻香够劲，配冰麦酒简直一流！你们别看莱欧斯咋咋呼呼的，吃东西还是得来点这种有味道的才过瘾。」', affinityGain: 5, toleranceDelta: 0, color: '#d6a57c' };
    }
    if (tox > 0) {
      return { dinerId, mood: 'content', emoji: '🧐', label: '谨慎试毒员', text: `「舌头稍微有点发麻……不算严重，应该还在解毒药草能处理的范围内。下回再让我吃${dish.name.includes('菇') ? '蘑菇' : '这种东西'}之前，先把检测报告给我看看。」`, affinityGain: 1, toleranceDelta: 0, color: '#d6a57c' };
    }
    if (dish.quality === 'S' || dish.quality === 'A') {
      return { dinerId, mood: 'happy', emoji: '😌', label: '冷面真香', text: '「卖相倒是比预想正常多了，闻不到什么怪味，吃着也不硌牙……啧，看我干什么？我只是替大家确认这顿吃了不会拉肚子而已。（然后默默盛了第二碗）」', affinityGain: 4, toleranceDelta: 0, color: '#d6a57c' };
    }
    return { dinerId, mood: 'content', emoji: '😐', label: '面无表情干饭', text: '「只要不中毒、吃了不会死，我没意见。反正进了迷宫就没有挑食的奢侈。……虽然旁边那家伙眼睛发光地盯着锅让我有点没胃口。」', affinityGain: 2, toleranceDelta: 0, color: '#d6a57c' };
  }

  if (dinerId === 'elaina') {
    if (dish.quality === 'S') {
      return { dinerId, mood: 'ecstasy', emoji: '✨', label: '游记满分盛赞', text: '「（优雅地放下银勺，眼尾弯成月牙）哎呀，这味道实在让人惊艳。作为一位美丽的灰之魔女兼旅行美食家，我必须在游记里写上浓墨重彩的一笔——『今日在迷宫偶遇神明赐予的佳肴』。森西先生，请允许我打包一份做明日早餐！」', affinityGain: 6, toleranceDelta: 0, color: '#f0b929' };
    }
    if (dish.quality === 'C' || tox > 0) {
      return { dinerId, mood: 'reluctant', emoji: '🍵', label: '礼貌优雅放下勺', text: '「呵呵……这道料理的个性真是相当『鲜明』呢。作为淑女我不能说不好吃，但我可能需要先去外面吹吹风散散味。费用我就不付了哦？」', affinityGain: 1, toleranceDelta: 0, color: '#d6c9b4' };
    }
    return { dinerId, mood: 'happy', emoji: '😌', label: '优雅细细品味', text: `「真不错呢，「${dish.name}」的香气层次处理得很温柔。在旅途里能吃到这样一锅热腾腾的东西，比捡到什么古代魔法遗物还要让人心情好呢。」`, affinityGain: 4, toleranceDelta: 0, color: '#f0b929' };
  }

  if (dinerId === 'frieren') {
    if (dish.quality === 'S' || dish.quality === 'A') {
      return { dinerId, mood: 'ecstasy', emoji: '🍚', label: '碗已见底（第二碗）', text: dish.quality === 'S'
        ? '「……（放下空碗，脸颊微微鼓起）再来一碗。……菲伦以前总说我吃得太急，可是热的肉菜就是要趁热气吃。芙莉莲非常满意。」'
        : '「……好吃。……（当大家开始聊天时，她已经平静地吃完了两碗，正盯着锅底剩下的最后一块肉）这块没人要吧。」', affinityGain: 5, toleranceDelta: 0, color: '#5eead4' };
    }
    if (dish.quality === 'B') {
      return { dinerId, mood: 'content', emoji: '🥣', label: '安静光盘', text: '「嗯，是热的。在迷宫里能吃上热饭就很难得了。……（虽然语气平淡，碗依然干净得像洗过一样）」', affinityGain: 3, toleranceDelta: 0, color: '#5eead4' };
    }
    return { dinerId, mood: 'reluctant', emoji: '🥲', label: '沉思三秒光盘', text: '「……有点焦。不过菲伦说过不能浪费食物。……我吃完了。下次火候小一点就好。」（精灵平静地放下空勺）', affinityGain: 2, toleranceDelta: 0, color: '#5eead4' };
  }

  // luna
  if (dish.sweet) {
    return { dinerId, mood: 'happy', emoji: '🍯', label: '第一次吃甜点', text: '「甜甜的……我从来没吃过这么甜的东西……原来大家平时吃的食物，是这种会让人想微笑的味道啊。我可以……把剩下的半块带回去放在枕头边吗？」', affinityGain: 5, toleranceDelta: 0, color: '#a78bfa' };
  }
  if (tox === 0) {
    return dish.quality === 'S' || dish.quality === 'A'
      ? { dinerId, mood: 'ecstasy', emoji: '🌙', label: '感动共食', text: '「（捧着温热的小碗，指尖的孢子都变成了暖金色）真的一点毒素都没有……森西先生为了我的菇花了那么多心思……原来不是蘑菇让人不敢靠近，是我一直不敢伸出手。谢谢你们……今天的汤，比月光还要温柔。」', affinityGain: 7, toleranceDelta: 0, color: '#a78bfa' }
      : { dinerId, mood: 'happy', emoji: '☺️', label: '安心微笑', text: '「能和大家一起坐在桌边吃同一锅饭……这是我一个人的森林里从来没有过的温度。很好吃，真的很好吃。」', affinityGain: 4, toleranceDelta: 0, color: '#a78bfa' };
  }
  return { dinerId, mood: 'content', emoji: '😊', label: '温柔包容', text: '「有一点蓝菇的微麻……不过大家都没有嫌弃我带来的食材，还陪我一起吃。我下次会采更新鲜的、毒性更淡的菇来！」', affinityGain: 3, toleranceDelta: 0, color: '#a78bfa' };
}

// ---------------- 远征角色（可选领队） ----------------
export interface HunterSpec {
  id: string;
  name: string;
  speaker: string;
  color: string;
  desc: string;
  hp: number;
  atk: number;
  range: number;     // 攻击距离 px
  speed: number;     // 移动速度 px/s
  atkCd: number;
  perk: string;
}

export const HUNTERS: HunterSpec[] = [
  { id: 'senshi', name: '森西', speaker: 'senshi', color: '#d97706', hp: 240, atk: 34, range: 66, speed: 128, atkCd: 0.5, desc: '斧战士近战，皮糙肉厚，魔物掉落额外 +20% 部位肉！', perk: '「秘银菜刀」：近战范围大，击败魔物 20% 概率多掉 1 份肉材。' },
  { id: 'laios', name: '莱欧斯', speaker: 'laios', color: '#fbbf24', hp: 210, atk: 28, range: 62, speed: 136, atkCd: 0.45, desc: '均衡剑士，可学狗叫威吓（按 R / 威吓键）震晕周围魔物 2.5 秒！', perk: '「犬吠威吓」：特殊技能震慑周围敌人定身，不敢上前！' },
  { id: 'elaina', name: '伊蕾娜', speaker: 'elaina', color: '#a5b4fc', hp: 165, atk: 32, range: 220, speed: 150, atkCd: 0.48, desc: '远程风刃法杖！安全距离输出，移速快，自带小风盾减伤。', perk: '「风刃飞弹」：远程穿透风刃，风魔法不受走菇毒孢影响。' },
  { id: 'chilchuck', name: '奇尔查克', speaker: 'chilchuck', color: '#d6a57c', hp: 150, atk: 22, range: 140, speed: 168, atkCd: 0.36, desc: '极速飞刀 + 陷阱克星：免疫地刺陷阱、自动标记宝箱怪、采集双倍！', perk: '「锁匠直觉」：免疫陷阱伤害，采集植物/宝箱产出翻倍！' },
  { id: 'marcille', name: '玛露希尔', speaker: 'marcille', color: '#4ade80', hp: 165, atk: 48, range: 200, speed: 128, atkCd: 0.78, desc: '高爆发火球魔法！伤害极高，但施法耗魔（魔力自动缓慢回复）。', perk: '「爆裂火球」：大范围魔法溅射伤害；携带少量解毒药草。' },
];

// ---------------- 远征怪物定义 ----------------
export interface MonsterSpec {
  id: string;
  name: string;
  emoji: string;
  color: string;
  hp: number;
  atk: number;
  speed: number;
  radius: number;
  aggroRange: number;
  dropId: IngredientId;
  dropQty: [number, number]; // min-max
  behavior: 'chase' | 'spore' | 'laser_gaze' | 'mimic_ambush' | 'tank';
  desc: string;
}

export const DUNGEON_MONSTERS: Record<string, MonsterSpec> = {
  mushling: { id: 'mushling', name: '行走菇', emoji: '🍄', color: '#d9b382', hp: 45, atk: 9, speed: 48, radius: 16, aggroRange: 150, dropId: 'mushroom', dropQty: [1, 2], behavior: 'spore', desc: '死后爆出一小团孢子雾（触碰轻微掉血，可绕开），菇肉鲜甜！' },
  scorp: { id: 'scorp', name: '巨蝎', emoji: '🦂', color: '#ef4444', hp: 62, atk: 13, speed: 68, radius: 17, aggroRange: 165, dropId: 'scorpion', dropQty: [1, 2], behavior: 'chase', desc: '挥舞双钳冲锋，肉质像虾一样弹嫩。' },
  slime_mob: { id: 'slime_mob', name: '史莱姆', emoji: '🫧', color: '#38bdf8', hp: 34, atk: 7, speed: 42, radius: 15, aggroRange: 135, dropId: 'slime', dropQty: [1, 2], behavior: 'chase', desc: '软乎乎蹦跳的胶质魔物，远古净水器。' },
  basilisk: { id: 'basilisk', name: '蛇尾鸡', emoji: '🐔', color: '#f59e0b', hp: 130, atk: 20, speed: 58, radius: 22, aggroRange: 230, dropId: 'basilisk_meat', dropQty: [2, 2], behavior: 'laser_gaze', desc: '会停下蓄力发出「石化凝视」扇形光线！看到地面黄圈预警赶紧跑出范围或绕背！' },
  egg_nest: { id: 'egg_nest', name: '蛇尾鸡育卵窝', emoji: '🥚', color: '#fde68a', hp: 1, atk: 0, speed: 0, radius: 18, aggroRange: 0, dropId: 'basilisk_egg', dropQty: [2, 3], behavior: 'tank', desc: '攻击或靠近交互采集可获得新鲜的蛇尾鸡金蛋。' },
  armor_knight: { id: 'armor_knight', name: '活动铠甲', emoji: '🛡️', color: '#94a3b8', hp: 170, atk: 24, speed: 52, radius: 21, aggroRange: 175, dropId: 'armor_flesh', dropQty: [1, 2], behavior: 'tank', desc: '空壳骑士挥剑缓慢逼近，击败后可剥离铠甲内的软体贝肉！' },
  mimic_chest: { id: 'mimic_chest', name: '宝箱怪', emoji: '🎁', color: '#c084fc', hp: 145, atk: 28, speed: 86, radius: 20, aggroRange: 90, dropId: 'mimic_flesh', dropQty: [1, 2], behavior: 'mimic_ambush', desc: '平时伪装成普通宝箱！只有奇尔查克能一眼识破它的伪装。凑近会突然弹跳咬合！' },
  luna_shroom: { id: 'luna_shroom', name: '月光蓝毒菇丛', emoji: '🌙', color: '#818cf8', hp: 1, atk: 0, speed: 0, radius: 18, aggroRange: 0, dropId: 'luna_mush', dropQty: [1, 2], behavior: 'tank', desc: '露娜魔力滋养的发光蓝菇。采集时周围毒孢子飘散（带盾或抗毒 Buff 可防）。' },
  gold_mush: { id: 'gold_mush', name: '黄金变异魔像菇', emoji: '✨', color: '#facc15', hp: 210, atk: 26, speed: 50, radius: 23, aggroRange: 190, dropId: 'gold_truffle', dropQty: [1, 2], behavior: 'tank', desc: '受黄金乡魔力浸染的金光魔物！击败后掉落稀有黄金松露菇。' },
};

// ---------------- 采集地图 ----------------
export interface MapDef {
  id: string;
  name: string;
  subtitle: string;
  art: string;
  theme: 'moss' | 'greenhouse' | 'vault' | 'garden';
  cols: number;
  rows: number;
  timeLimit: number;
  spawnPoints: { type: string; x: number; y: number }[]; // in grid units (tile coords + 0.5)
  herbSpots: { type: IngredientId; x: number; y: number }[];
  traps: { x: number; y: number; kind: 'spike' | 'flame' }[];
  walls: [number, number][]; // extra interior wall coords [col,row]
  exitPos: { x: number; y: number }; // grid center coords
  startPos: { x: number; y: number };
}

// Grid is 24 x 16 tiles of 48px = 1152 x 768 world. Border walls automatically added by engine.
export const EXPEDITION_MAPS: MapDef[] = [
  {
    id: 'map1', name: '迷宫一层 · 蘑菇回廊', subtitle: '行走菇、史莱姆与巨蝎出没的新手猎场，温软潮湿', art: 'art/diner_chef.jpg', theme: 'moss', cols: 24, rows: 16, timeLimit: 150,
    startPos: { x: 2, y: 8 }, exitPos: { x: 22, y: 8 },
    walls: [[6, 4], [6, 5], [6, 6], [6, 10], [6, 11], [6, 12], [11, 2], [11, 3], [11, 4], [11, 12], [11, 13], [11, 14], [16, 6], [16, 7], [16, 8], [16, 9], [16, 10], [19, 3], [19, 4], [4, 2], [4, 13]],
    spawnPoints: [
      { type: 'mushling', x: 5, y: 5 }, { type: 'mushling', x: 8, y: 8 }, { type: 'mushling', x: 8, y: 12 }, { type: 'mushling', x: 14, y: 4 }, { type: 'mushling', x: 14, y: 11 }, { type: 'mushling', x: 19, y: 11 },
      { type: 'slime_mob', x: 4, y: 10 }, { type: 'slime_mob', x: 9, y: 4 }, { type: 'slime_mob', x: 13, y: 7 }, { type: 'slime_mob', x: 17, y: 12 }, { type: 'slime_mob', x: 20, y: 5 },
      { type: 'scorp', x: 10, y: 13 }, { type: 'scorp', x: 14, y: 13 }, { type: 'scorp', x: 18, y: 4 }, { type: 'scorp', x: 20, y: 11 },
    ],
    herbSpots: [{ type: 'salt', x: 4, y: 3 }, { type: 'herb', x: 8, y: 5 }, { type: 'salt', x: 13, y: 3 }, { type: 'herb', x: 15, y: 14 }, { type: 'chili', x: 21, y: 4 }, { type: 'honey', x: 21, y: 13 }],
    traps: [{ x: 7, y: 8, kind: 'spike' }, { x: 12, y: 10, kind: 'flame' }, { x: 17, y: 5, kind: 'spike' }],
  },
  {
    id: 'map2', name: '迷宫二层 · 温室与空铠走廊', subtitle: '蛇尾鸡石化凝视出没的湿热温室，还有徘徊的活动铠甲', art: 'art/diner_basilisk.jpg', theme: 'greenhouse', cols: 24, rows: 16, timeLimit: 165,
    startPos: { x: 2, y: 13 }, exitPos: { x: 22, y: 2 },
    walls: [[5, 3], [5, 4], [5, 5], [5, 6], [9, 9], [9, 10], [9, 11], [9, 12], [13, 2], [13, 3], [13, 4], [13, 5], [17, 8], [17, 9], [17, 10], [17, 11], [8, 2], [18, 4], [12, 12]],
    spawnPoints: [
      { type: 'basilisk', x: 8, y: 7 }, { type: 'basilisk', x: 15, y: 6 }, { type: 'basilisk', x: 19, y: 11 },
      { type: 'armor_knight', x: 7, y: 13 }, { type: 'armor_knight', x: 12, y: 7 }, { type: 'armor_knight', x: 16, y: 12 }, { type: 'armor_knight', x: 20, y: 7 },
      { type: 'mushling', x: 4, y: 8 }, { type: 'mushling', x: 11, y: 13 }, { type: 'mushling', x: 14, y: 11 }, { type: 'mushling', x: 21, y: 13 },
      { type: 'egg_nest', x: 10, y: 5 }, { type: 'egg_nest', x: 14, y: 9 }, { type: 'egg_nest', x: 20, y: 4 }, { type: 'egg_nest', x: 7, y: 4 },
    ],
    herbSpots: [{ type: 'salt', x: 4, y: 14 }, { type: 'herb', x: 10, y: 8 }, { type: 'chili', x: 15, y: 3 }, { type: 'salt', x: 21, y: 10 }, { type: 'honey', x: 19, y: 14 }],
    traps: [{ x: 6, y: 11, kind: 'flame' }, { x: 11, y: 6, kind: 'spike' }, { x: 15, y: 13, kind: 'flame' }, { x: 19, y: 6, kind: 'spike' }],
  },
  {
    id: 'map3', name: '迷宫深层 · 拟态宝库', subtitle: '金灿灿的宝箱堆里混着致命的宝箱怪，曼德拉草与大蝙蝠也潜伏其中', art: 'art/td_mahat.jpg', theme: 'vault', cols: 24, rows: 16, timeLimit: 175,
    startPos: { x: 2, y: 2 }, exitPos: { x: 22, y: 13 },
    walls: [[6, 3], [6, 4], [6, 5], [6, 11], [6, 12], [6, 13], [11, 6], [11, 7], [11, 8], [11, 9], [15, 2], [15, 3], [15, 12], [15, 13], [19, 6], [19, 7], [19, 8], [3, 9], [3, 10]],
    spawnPoints: [
      { type: 'mimic_chest', x: 5, y: 6 }, { type: 'mimic_chest', x: 8, y: 11 }, { type: 'mimic_chest', x: 13, y: 4 }, { type: 'mimic_chest', x: 16, y: 9 }, { type: 'mimic_chest', x: 21, y: 7 }, { type: 'mimic_chest', x: 13, y: 13 },
      { type: 'armor_knight', x: 9, y: 3 }, { type: 'armor_knight', x: 14, y: 7 }, { type: 'armor_knight', x: 20, y: 12 }, { type: 'armor_knight', x: 17, y: 14 },
      { type: 'scorp', x: 4, y: 12 }, { type: 'scorp', x: 10, y: 10 }, { type: 'scorp', x: 18, y: 4 },
      { type: 'basilisk', x: 17, y: 5 },
    ],
    herbSpots: [{ type: 'mandrake', x: 4, y: 5 }, { type: 'mandrake', x: 9, y: 14 }, { type: 'mandrake', x: 14, y: 11 }, { type: 'bat_wing', x: 20, y: 3 }, { type: 'bat_wing', x: 21, y: 10 }, { type: 'chili', x: 12, y: 2 }, { type: 'salt', x: 8, y: 7 }, { type: 'honey', x: 22, y: 4 }],
    traps: [{ x: 7, y: 6, kind: 'spike' }, { x: 12, y: 5, kind: 'spike' }, { x: 17, y: 10, kind: 'flame' }, { x: 20, y: 10, kind: 'spike' }, { x: 4, y: 7, kind: 'spike' }],
  },
  {
    id: 'map4', name: '荧光秘境 · 露娜的蘑菇花园 & 黄金裂隙', subtitle: '黑魔女露娜栖居的发光毒菇秘境，深处还有黄金乡残响变异魔物', art: 'art/diner_luna.jpg', theme: 'garden', cols: 24, rows: 16, timeLimit: 185,
    startPos: { x: 2, y: 8 }, exitPos: { x: 22, y: 8 },
    walls: [[5, 2], [5, 3], [5, 12], [5, 13], [10, 5], [10, 6], [10, 9], [10, 10], [15, 2], [15, 3], [15, 12], [15, 13], [19, 5], [19, 10], [8, 8], [13, 8]],
    spawnPoints: [
      { type: 'luna_shroom', x: 4, y: 4 }, { type: 'luna_shroom', x: 7, y: 3 }, { type: 'luna_shroom', x: 8, y: 12 }, { type: 'luna_shroom', x: 12, y: 4 }, { type: 'luna_shroom', x: 12, y: 12 }, { type: 'luna_shroom', x: 17, y: 4 }, { type: 'luna_shroom', x: 17, y: 12 }, { type: 'luna_shroom', x: 21, y: 4 }, { type: 'luna_shroom', x: 21, y: 12 },
      { type: 'gold_mush', x: 13, y: 8 }, { type: 'gold_mush', x: 18, y: 7 }, { type: 'gold_mush', x: 20, y: 9 },
      { type: 'mushling', x: 6, y: 8 }, { type: 'mushling', x: 11, y: 2 }, { type: 'mushling', x: 11, y: 14 },
      { type: 'slime_mob', x: 9, y: 6 }, { type: 'slime_mob', x: 14, y: 11 },
    ],
    herbSpots: [{ type: 'herb', x: 3, y: 5 }, { type: 'salt', x: 3, y: 12 }, { type: 'herb', x: 14, y: 3 }, { type: 'honey', x: 14, y: 14 }, { type: 'mandrake', x: 18, y: 14 }, { type: 'chili', x: 22, y: 3 }],
    traps: [{ x: 8, y: 5, kind: 'flame' }, { x: 16, y: 8, kind: 'spike' }, { x: 21, y: 8, kind: 'flame' }],
  },
];

export interface ChapterDef {
  day: number;
  id: string;
  title: string;
  subtitle: string;
  art: string;
  mapId: string;
  unlockRecipes: string[];
  goalDishId: string;        // 本章目标料理（做出来并进入试吃即推进剧情）
  gatherGoal: { id: IngredientId; qty: number }[]; // 提示采集目标
  intro: { speaker: string; text: string }[];
  outroWin: { speaker: string; text: string }[];
}

export const CHAPTERS: ChapterDef[] = [
  {
    day: 1, id: 'day1', title: '第一餐 · 围坐在精金锅边的人们', subtitle: '从行走菇与史莱姆开始，迈出吃魔物的第一步', art: 'art/diner_key.jpg', mapId: 'map1',
    unlockRecipes: ['r_hotpot', 'r_slime'], goalDishId: 'r_hotpot',
    gatherGoal: [{ id: 'mushroom', qty: 2 }, { id: 'scorpion', qty: 1 }],
    intro: [
      { speaker: 'elaina', text: '哎呀，本来只是想抄近路穿过这座地下迷宫去采香草，结果闻到了一股……完全不像干粮的浓香味。那边的矮人先生，您锅里炖的是什么呀？' },
      { speaker: 'senshi', text: '哦？两位小姑娘鼻子真灵！老头子我姓森西——在迷宫里研究魔物料理十年了。锅里是蝎子肉炖行走菇，来点不？' },
      { speaker: 'frieren', text: '（没有说话，已经捧着碗坐在了锅边）……香味很正。芙莉莲已经坐下了。' },
      { speaker: 'marcille', text: '喂——！芙莉莲小姐你清醒一点！那可是蝎子和在走廊里乱跑的蘑菇耶！还有莱欧斯，你不许把那只还在动的蝎子拿近我的脸！' },
      { speaker: 'laios', text: '可是玛露希尔，我们的钱包和干粮都在上次撤退时丢光了！靠魔物自给自足最划算了——看这块蝎腹肉，纹理跟大虾一模一样！' },
      { speaker: 'chilchuck', text: '我对此没意见，只要没毒、不是人型、不会让我拉肚子就行。那边灰头发的小姐，你们要是也想吃，不如跟我们一起去迷宫一层打点新鲜食材？森西的规矩是「不劳动就没饭吃」哦。' },
      { speaker: 'senshi', text: '说得好！那今天的主菜就做【蝎子走菇精金炖锅】！需要 2 份【行走菇菌伞】和 1 份【巨蝎净尾肉】——走菇打死会冒小孢子雾，别贴着它站；蝎子死后记得把内脏剔干净！' },
    ],
    outroWin: [
      { speaker: 'marcille', text: '……我是被逼的！我是怕魔力不足影响探索效率才吃的！（闭眼猛扒一大口）……唔？！等等，这个鲜味是怎么回事……再来一小口，就一小口！' },
      { speaker: 'senshi', text: '慢点吃，没人跟你抢。蝎子的鲜和蘑菇的甜融在一起了，这就是迷宫赐给我们的活路啊。' },
      { speaker: 'elaina', text: '嗯……温泉般的醇厚。作为灰之魔女兼旅行美食家，我宣布这趟迷宫远征的伙食费由想象力报销了！' },
      { speaker: 'narrator', text: '热气腾腾的精金锅边，原本互相嫌弃的人们第一次坐到了同一张桌边。而在更深一层的温室里，似乎有什么长翅膀的生灵正在啼鸣……' },
    ],
  },
  {
    day: 2, id: 'day2', title: '第二餐 · 石化凝视与铠甲里的秘密', subtitle: '挑战蛇尾鸡的火焰岩板烧，顺便揭开活铠甲的真面目', art: 'art/diner_basilisk.jpg', mapId: 'map2',
    unlockRecipes: ['r_roast', 'r_egg', 'r_armor', 'r_sweet_cheese'], goalDishId: 'r_roast',
    gatherGoal: [{ id: 'basilisk_meat', qty: 2 }],
    intro: [
      { speaker: 'laios', text: '诸位快看！前面那只就是迷宫温室的霸主「蛇尾鸡」（Basilisk）——鸡头蛇身，见到它的眼睛会被石化哦！' },
      { speaker: 'marcille', text: '鸡头蛇身也太犯规了吧！而且你眼睛里在冒星星诶！芙莉莲小姐你快拉住他，他又想把魔物图鉴掏出来了！' },
      { speaker: 'frieren', text: '……芙莉莲对石化免疫（并没有），但对烤鸡很感兴趣。地上那堆蛋也闪闪发光。' },
      { speaker: 'senshi', text: '蛇尾鸡可不傻，它停下不动、眼睛发黄光的时候就是要放「石化凝视」了！看到地上出现黄色扇形光域，马上往侧面跑开就没事！' },
      { speaker: 'chilchuck', text: '那边还有几副没人穿的空铠甲在走来走去……莱欧斯你干嘛盯着人家的胸甲流口水？你不会连铁都想吃吧？' },
      { speaker: 'laios', text: '奇尔查克你不懂！当年我第一次死就是被活动铠甲刺穿的！而且森西告诉我，铠甲里面其实住着软体魔物，把胸甲当贝壳一起烤着吃肉特别鲜！' },
      { speaker: 'senshi', text: '今天我们来挑战【岩盐猛火烤蛇尾鸡】！需要 2 份【蛇尾鸡腿肉】。要大胆借迷宫的火焰陷阱来烤肉——对玛露希尔来说，「不吃魔物」这座高山也该再翻过去一点喽！' },
    ],
    outroWin: [
      { speaker: 'marcille', text: '烤鸡……普通的烤鸡！只要我闭上眼睛，这就只是一只普通的、烤得焦香脆皮的鸡！我吃了！（大口咬下）……外皮咔嚓一声，里面好多汁……为什么异世界鸡能好吃到这种地步啊……！' },
      { speaker: 'laios', text: '哈哈，玛露希尔刚才吃得比我还快！对了，旁边还有森西用史莱姆凝乳做的蜂蜜小蛋糕哦！' },
      { speaker: 'chilchuck', text: '我的份不用放蜂蜜，说了多少遍我不吃甜的……还有，我的腰带今天怎么紧了一格？一定是迷宫里空气太干燥了。' },
      { speaker: 'frieren', text: '（碗第三次见底）……这个温室，风景不错。下周还来。' },
    ],
  },
  {
    day: 3, id: 'day3', title: '第三餐 · 宝箱里的獠牙与禁断之味', subtitle: '闯入拟态宝库：宝箱怪、曼德拉草与大蝙蝠全收进锅里', art: 'art/dish_mandrake_tempura.jpg', mapId: 'map3',
    unlockRecipes: ['r_tempura', 'r_mimic_pot'], goalDishId: 'r_tempura',
    gatherGoal: [{ id: 'mandrake', qty: 1 }, { id: 'bat_wing', qty: 1 }],
    intro: [
      { speaker: 'chilchuck', text: '全体停步。前面那排宝箱——别伸手！左边第二个木纹比其他的浅，锁孔位置不对……那是宝箱怪。让我来处理陷阱，你们小心脚下地刺。' },
      { speaker: 'elaina', text: '连宝箱都有生命，地下迷宫的生态系统真是比学院课本精彩多了呢。（袖子一抖，风刃已经在指尖亮起）' },
      { speaker: 'laios', text: '宝箱怪的肉据说跟龙虾尾一样弹！还有墙角那几株人形萝卜——是曼德拉草！小心它们拔出土时尖叫的魔力，我们要用森西教的刀工去掉毒根节！' },
      { speaker: 'marcille', text: '连宝箱怪和曼德拉草都要吃……莱欧斯你的胃到底是什么做的？！我绝不碰会咬人的箱子！' },
      { speaker: 'senshi', text: '玛露希尔，曼德拉草处理干净毒性后是带甘甜的好根菜！今天我做【曼德拉草时蔬黄金天妇罗】——曼德拉草 1 份、大蝙蝠翼膜 1 份，借迷宫热油陷阱下锅酥炸！' },
      { speaker: 'marcille', text: '大蝙蝠……的……翅膀……（眼前一黑扶住法杖）伊蕾娜小姐，待会儿如果桌上有天妇罗，请你务必先告诉我哪一块是香菇……不，别告诉我，我自己猜！' },
    ],
    outroWin: [
      { speaker: 'marcille', text: '（咬着金黄酥脆的天妇罗，幸福得眯起眼）咔嚓、咔嚓……面衣薄得像纸一样，里面的根茎甜甜的！这绝对是蔬菜天妇罗……对吧？肯定是蔬菜吧？（没人忍心回答她，那是大蝙蝠翼膜）' },
      { speaker: 'chilchuck', text: '哼，打死宝箱怪之后我做的那锅麻辣香锅才叫过瘾！森西，这辣度刚刚好，再来一碗——不加蜂蜜！' },
      { speaker: 'elaina', text: '居然把迷宫的断头斧陷阱当菜刀、热油陷阱当油锅……森西先生的生活智慧，真是让人佩服得五体投地呢。' },
      { speaker: 'narrator', text: '就在众人吃得热火朝天时，餐厅角落的一朵不起眼的蓝色小蘑菇悄悄闪了一下光。顺着它的微光往地下深处走，是一片从未见过的荧光花园……' },
    ],
  },
  {
    day: 4, id: 'day4', title: '第四餐 · 月光毒菇与孤独的黑魔女', subtitle: '跨界新番《蘑菇魔女》联动：让露娜也能和大家一起同桌吃饭', art: 'art/diner_luna.jpg', mapId: 'map4',
    unlockRecipes: ['r_luna'], goalDishId: 'r_luna',
    gatherGoal: [{ id: 'luna_mush', qty: 2 }, { id: 'slime', qty: 1 }],
    intro: [
      { speaker: 'narrator', text: '地下更深处，幽蓝与淡紫色的荧光巨菇照亮了整个洞窟。漫天孢子像不会落下的萤火，而花园中央坐着一位戴黑魔女帽的黑发少女——她指尖刚一碰地面，就冒出了一朵小小的蓝菇。' },
      { speaker: 'luna', text: '……别、别过来！我叫露娜……只要被我碰到、碰到我的呼吸，就会长出有毒的蘑菇。大家都说我是「毒菇魔女」，靠近我的人都会生病……你们快离开这个花园吧。' },
      { speaker: 'elaina', text: '（脚步却没有停下，灰之魔女提起裙摆，轻盈地踩在发光苔藓上）即使会冒出蘑菇，也不代表蘑菇一定是坏东西呀。就像这里每一朵菇都在努力发光一样。' },
      { speaker: 'luna', text: '可是……这些蓝色月光菇，人类吃了会头晕眼花……我只能一个人看着它们发光。一个人吃饭，已经很久了……' },
      { speaker: 'senshi', text: '小姑娘，你抬起头来！在迷宫里混了十年的森西告诉你：没有绝对「只能丢弃」的魔物，只有还没找到正确料理法的人！蓝伞褶下那道毒线，老头子的刀一定给你剔得干干净净！' },
      { speaker: 'marcille', text: '森西你认真吗……露娜小姐的菇毒性有 3 级那么高诶！……（看了看露娜泛红的眼眶，别过脸去小声嘟囔）算了，我把我的解毒魔法也搭进去……你可得给我切准一点！' },
      { speaker: 'senshi', text: '好！目标【月光菇梦幻白奶炖】：需要 2 份【月光蓝毒菇】和 1 份【史莱姆胶质】！听着——这道菜的重中之重在【切配去毒】：移动光标停在金色/绿色区间切下去，毒素才剥得干净！否则汤再香，大家吃了也会出现小幻觉哦！' },
    ],
    outroWin: [
      { speaker: 'luna', text: '……（露娜小心翼翼地吹凉勺子里的奶白浓汤，轻轻含进嘴里，肩膀微微颤抖起来）好暖和……奶香里有一点点像森林清晨的味道。原来我的蘑菇……也能变成这么温柔的东西。' },
      { speaker: 'marcille', text: '对吧！我就说森西的刀工加上我的解毒祝福天下无敌！……什么嘛，这不是完全没毒吗，害我刚才紧张死了。（已经把碗里的蓝菇片全吃完了）' },
      { speaker: 'senshi', text: '菇本来没有好坏，是长在人心里那点害怕让它变苦了。姑娘，以后想来食堂吃饭随时来——咱们人多，不差一双筷子！' },
      { speaker: 'luna', text: '嗯！……谢谢森西先生，谢谢大家……这是我第一次，不是一个人吃饭。' },
      { speaker: 'narrator', text: '荧光花园里，露娜肩头的微光孢子第一次变成了温暖的金色。而在更深处的裂隙里，一缕来自黄金乡的金色残光，正悄悄渗入迷宫菌脉……' },
    ],
  },
  {
    day: 5, id: 'day5', title: '终幕 · 黄金乡星辉全席大团圆', subtitle: '讨伐黄金变异魔物，做出传说全席，吃一顿不用怕失去的饭', art: 'art/dish_golden_feast.jpg', mapId: 'map4',
    unlockRecipes: ['r_golden'], goalDishId: 'r_golden',
    gatherGoal: [{ id: 'gold_truffle', qty: 1 }, { id: 'basilisk_meat', qty: 1 }, { id: 'armor_flesh', qty: 1 }],
    intro: [
      { speaker: 'mahat', text: '（遗迹深处残留的一缕金色幻影低语）……无需饥饿，无需争斗。将万物凝固为黄金，永恒静止……这难道不是至高的幸福吗？' },
      { speaker: 'frieren', text: '又是这种让人不舒服的「永恒」。马哈特，你到现在都不明白——不能吃、不用饿的金像，根本尝不到森西锅里的一点香味。' },
      { speaker: 'laios', text: '黄金乡的人不需要吃饭也不需要睡觉……光是想想就觉得好可怜！连期待晚饭的幸福都没有了，活着还有什么劲头！' },
      { speaker: 'senshi', text: '说得太好了！听好了大家——那道黄金裂隙把深处的魔物都染成了金色，长出了【黄金松露菇】！森西我要用它们做一桌最大的【黄金乡星辉魔物全席】！' },
      { speaker: 'elaina', text: '食材单我来念吧：【黄金松露菇】1 份、【蛇尾鸡腿肉】1 份、【铠甲软体贝肉】1 份。黄金裂隙在荧光秘境深处，金色魔像菇脾气可不小，大家吃饱了再上！' },
      { speaker: 'luna', text: '我也一起去！我虽然战斗不太擅长，但我可以帮大家把孢子聚成灯照亮道路！今天晚上的全席，我想和大家一起笑出声来！' },
    ],
    outroWin: [
      { speaker: 'narrator', text: '长桌上金珀色的烤肉塔闪着蜜糖的光，月光白奶炖与麻辣香锅热气交融。露娜、森西、莱欧斯、玛露希尔、奇尔查克、伊蕾娜、芙莉莲围坐在一起，笑声惊动了洞顶栖息的微光萤火虫。' },
      { speaker: 'mahat', text: '（金色幻影微微一怔，看着桌边吵闹又温暖的人群，光芒渐渐柔和下来）……原来如此。会饥饿、会吵闹、围坐分食一团热气……这确实不是我懂的「永恒」。……今日的寂静，我不打扰了。' },
      { speaker: 'frieren', text: '森西，添饭。……芙莉莲觉得，不用变成黄金也没关系。能跟大家吃下一顿顿晚饭，就很好。' },
      { speaker: 'marcille', text: '我也……我也觉得！（脸红着举起杯子）虽然以后提起魔物我还是会先心跳加速一下下……但是，为了这一桌饭，下次冒险我还想跟大家一起去！' },
      { speaker: 'elaina', text: '那么——敬我们跨越世界的餐桌，敬每一只化作美味的魔物，也敬坐在同一锅热气前的我们。干杯！' },
    ],
  },
];
