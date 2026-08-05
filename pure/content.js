/* ===== 键语星球 · 关卡内容（纯前端版 · 中文拼音） =====
 * 用 JS 复刻 Python content.py 的确定性生成逻辑。
 * 使用 MT19937（与 Python random.Random 同算法）保证关卡文本与后端版一致。
 * 内容全部为中文拼音（去调字母为敲击目标，汉字+带调拼音为对照 cards）。
 */
(function (global) {
  "use strict";

  // ---- MT19937 (32-bit) 确定性随机数，对齐 Python random.Random ----
  function MT19937(seed) {
    this.mt = new Array(624);
    this.index = 0;
    this.mt[0] = seed >>> 0;
    for (let i = 1; i < 624; i++) {
      this.mt[i] = (1812433253 * (this.mt[i - 1] ^ (this.mt[i - 1] >>> 30)) + i) >>> 0;
    }
  }
  MT19937.prototype._twist = function () {
    for (let i = 0; i < 624; i++) {
      const y = (this.mt[i] & 0x80000000) + (this.mt[(i + 1) % 624] & 0x7fffffff);
      this.mt[i] = this.mt[(i + 397) % 624] ^ (y >>> 1);
      if (y & 1) this.mt[i] ^= 2567483615;
    }
    this.index = 0;
  };
  MT19937.prototype.next = function () {
    if (this.index >= 624) this._twist();
    let y = this.mt[this.index++];
    y ^= y >>> 11;
    y ^= (y << 7) & 2636928640;
    y ^= (y << 15) & 4022730752;
    y ^= y >>> 18;
    return y >>> 0;
  };
  MT19937.prototype.random = function () {
    return this.next() / 4294967296;
  };
  MT19937.prototype.choice = function (arr) {
    return arr[Math.floor(this.random() * arr.length)];
  };

  // ---- 关卡定义（与 content.py 完全一致） ----
  const PLANETS = [
    { id: "forest", name: "森林星球", level: "L1", difficulty: 1, theme: "#34C759", desc: "拼音字母与基准键" },
    { id: "ocean", name: "海洋星球", level: "L2", difficulty: 2, theme: "#4A90E2", desc: "双字词语拼音" },
    { id: "space", name: "太空星球", level: "L3", difficulty: 3, theme: "#5856D6", desc: "多音节词语拼音" },
    { id: "candy", name: "糖果星球", level: "L4", difficulty: 4, theme: "#FF9500", desc: "短句拼音" },
    { id: "magic", name: "魔法星球", level: "L5", difficulty: 5, theme: "#AF52DE", desc: "段落拼音" },
  ];

  const TARGET_WPM = { 1: 6, 2: 12, 3: 21, 4: 30, 5: 42 };
  const CHAR_RANGE = { 1: [20, 30], 2: [40, 60], 3: [80, 120], 4: [150, 200], 5: [250, 350] };
  const LEVEL_TIME_LIMIT = { 1: 180, 2: 180, 3: 300, 4: 300, 5: 300 };

  // 单字池 L1
  const WORDS_L1 = [
    { hz: "啊", py: "a",  tone: "ā" }, { hz: "哦", py: "o",  tone: "ō" },
    { hz: "鹅", py: "e",  tone: "é" }, { hz: "一", py: "yi", tone: "yī" },
    { hz: "屋", py: "wu", tone: "wū" }, { hz: "鱼", py: "yu", tone: "yú" },
    { hz: "八", py: "ba", tone: "bā" }, { hz: "坡", py: "po", tone: "pō" },
    { hz: "妈", py: "ma", tone: "mā" }, { hz: "发", py: "fa", tone: "fā" },
    { hz: "大", py: "da", tone: "dà" }, { hz: "他", py: "ta", tone: "tā" },
    { hz: "拿", py: "na", tone: "ná" }, { hz: "拉", py: "la", tone: "lā" },
    { hz: "哥", py: "ge", tone: "gē" }, { hz: "可", py: "ke", tone: "kě" },
    { hz: "喝", py: "he", tone: "hē" }, { hz: "鸡", py: "ji", tone: "jī" },
    { hz: "七", py: "qi", tone: "qī" }, { hz: "西", py: "xi", tone: "xī" },
    { hz: "知", py: "zhi", tone: "zhī" }, { hz: "吃", py: "chi", tone: "chī" },
    { hz: "狮", py: "shi", tone: "shī" }, { hz: "日", py: "ri", tone: "rì" },
    { hz: "字", py: "zi", tone: "zì" }, { hz: "次", py: "ci", tone: "cì" },
    { hz: "丝", py: "si", tone: "sī" },
  ];

  // 双字词语 L2
  const WORDS_L2 = [
    { hz: "爸爸", py: "baba", tone: "bà ba" }, { hz: "妈妈", py: "mama", tone: "mā ma" },
    { hz: "哥哥", py: "gege", tone: "gē ge" }, { hz: "弟弟", py: "didi", tone: "dì di" },
    { hz: "姐姐", py: "jiejie", tone: "jiě jie" }, { hz: "妹妹", py: "meimei", tone: "mèi mei" },
    { hz: "奶奶", py: "nainai", tone: "nǎi nai" }, { hz: "爷爷", py: "yeye", tone: "yé ye" },
    { hz: "小猫", py: "xiaomao", tone: "xiǎo māo" }, { hz: "小狗", py: "xiaogou", tone: "xiǎo gǒu" },
    { hz: "小鸟", py: "xiaoniao", tone: "xiǎo niǎo" }, { hz: "小鱼", py: "xiaoyu", tone: "xiǎo yú" },
    { hz: "大象", py: "daxiang", tone: "dà xiàng" }, { hz: "老虎", py: "laohu", tone: "lǎo hǔ" },
    { hz: "兔子", py: "tuzi", tone: "tù zi" }, { hz: "鸭子", py: "yazi", tone: "yā zi" },
    { hz: "苹果", py: "pingguo", tone: "píng guǒ" }, { hz: "香蕉", py: "xiangjiao", tone: "xiāng jiāo" },
    { hz: "西瓜", py: "xigua", tone: "xī guā" }, { hz: "草莓", py: "caomei", tone: "cǎo méi" },
    { hz: "葡萄", py: "putao", tone: "pú tao" }, { hz: "太阳", py: "taiyang", tone: "tài yáng" },
    { hz: "月亮", py: "yueliang", tone: "yuè liang" }, { hz: "星星", py: "xingxing", tone: "xīng xing" },
    { hz: "白云", py: "baiyun", tone: "bái yún" }, { hz: "红花", py: "honghua", tone: "hóng huā" },
    { hz: "学校", py: "xuexiao", tone: "xué xiào" }, { hz: "老师", py: "laoshi", tone: "lǎo shī" },
    { hz: "朋友", py: "pengyou", tone: "péng yǒu" }, { hz: "书本", py: "shuben", tone: "shū běn" },
    { hz: "铅笔", py: "qianbi", tone: "qiān bǐ" },
  ];

  // 多音节词语 L3（避免 ü 相关字）
  const WORDS_L3 = [
    { hz: "云朵", py: "yunduo", tone: "yún duǒ" }, { hz: "彩虹", py: "caihong", tone: "cǎi hóng" },
    { hz: "春风", py: "chunfeng", tone: "chūn fēng" }, { hz: "花朵", py: "huaduo", tone: "huā duǒ" },
    { hz: "树叶", py: "shuye", tone: "shù yè" }, { hz: "高山", py: "gaoshan", tone: "gāo shān" },
    { hz: "小河", py: "xiaohe", tone: "xiǎo hé" }, { hz: "火车", py: "huoche", tone: "huǒ chē" },
    { hz: "飞机", py: "feiji", tone: "fēi jī" }, { hz: "气球", py: "qiqiu", tone: "qì qiú" },
    { hz: "风车", py: "fengche", tone: "fēng chē" }, { hz: "木马", py: "muma", tone: "mù mǎ" },
    { hz: "风筝", py: "fengzheng", tone: "fēng zheng" }, { hz: "糖果", py: "tangguo", tone: "táng guǒ" },
    { hz: "蛋糕", py: "dangao", tone: "dàn gāo" }, { hz: "牛奶", py: "niunai", tone: "niú nǎi" },
    { hz: "米饭", py: "mifan", tone: "mǐ fàn" }, { hz: "青菜", py: "qingcai", tone: "qīng cài" },
    { hz: "胡萝卜", py: "huluobo", tone: "hú luó bo" }, { hz: "大熊猫", py: "daxiongmao", tone: "dà xióng māo" },
    { hz: "长颈鹿", py: "changjinglu", tone: "cháng jǐng lù" }, { hz: "草地", py: "caodi", tone: "cǎo dì" },
    { hz: "小火车", py: "xiaohuoche", tone: "xiǎo huǒ chē" }, { hz: "红苹果", py: "hongpingguo", tone: "hóng píng guǒ" },
  ];

  // 短句 L4
  const LINES_L4 = [
    "wo ai ma ma|我爱妈妈|wǒ ài mā ma",
    "chun tian lai le|春天来了|chūn tiān lái le",
    "xiao niao zai tian shang fei|小鸟在天上飞|xiǎo niǎo zài tiān shàng fēi",
    "hua er zhen mei li|花儿真美丽|huā er zhēn měi lì",
    "wo men shang xue qu|我们上学去|wǒ men shàng xué qù",
    "yue liang xiang xiao chuan|月亮像小船|yuè liang xiàng xiǎo chuán",
    "xing xing zha yan jing|星星眨眼睛|xīng xing zhǎ yǎn jing",
    "wo ai wo de jia|我爱我的家|wǒ ài wǒ de jiā",
    "tai yang gong gong xiao|太阳公公笑|tài yáng gōng gong xiào",
    "xiao yu shui zhong you|小鱼水中游|xiǎo yú shuǐ zhōng yóu",
  ];

  // 段落 L5
  const LINES_L5 = [
    "chun tian lai le xiao niao zai shu shang chang ge|春天来了小鸟在树上唱歌|chūn tiān lái le xiǎo niǎo zài shù shàng chàng gē",
    "wan shang yue liang gua zai tian shang xing xing zha zhe yan jing|晚上月亮挂在天上星星眨着眼睛|wǎn shàng yuè liàng guà zài tiān shàng xīng xing zhǎ zhe yǎn jing",
    "wo men zai xue xiao li xue xi you xi|我们在学校里学习游戏|wǒ men zài xué xiào lǐ xué xí yóu xì",
    "xiao peng you men yi qi tiao wu chang ge|小朋友们一起跳舞唱歌|xiǎo péng yǒu men yī qǐ tiào wǔ chàng gē",
  ];

  function _build_words(rng, n, pool) {
    const parts = [];
    let total = 0;
    while (total < n) {
      const w = rng.choice(pool);
      if (parts.length && total + w.py.length + 1 > n) break;
      parts.push(w);
      total += w.py.length + 1;
    }
    const text = parts.map((w) => w.py).join(" ");
    const cards = parts.map((w) => ({ hz: w.hz, tone: w.tone }));
    return [text, cards];
  }

  function _build_lines(rng, n, lines) {
    const chosen = [];
    let total = 0;
    while (total < n) {
      const line = rng.choice(lines);
      const py = line.split("|")[0];
      if (chosen.length && total + py.length + 1 > n) break;
      chosen.push(line);
      total += py.length + 1;
    }
    const text = chosen.map((s) => s.split("|")[0]).join(" ");
    const cards = chosen.map((s) => {
      const p = s.split("|");
      return { hz: p[1], tone: p[2] };
    });
    return [text, cards];
  }

  function buildLevels() {
    const levels = [];
    let lid = 0;
    for (const planet of PLANETS) {
      const d = planet.difficulty;
      const lo = CHAR_RANGE[d][0], hi = CHAR_RANGE[d][1];
      const target_wpm = TARGET_WPM[d];
      const time_limit = LEVEL_TIME_LIMIT[d];
      for (let li = 0; li < 6; li++) {
        lid += 1;
        const rng = new MT19937(lid * 1000 + 7);
        const n = lo + Math.floor((hi - lo) * (li / 5.0));
        let text, cards;
        if (d === 1) [text, cards] = _build_words(rng, n, WORDS_L1);
        else if (d === 2) [text, cards] = _build_words(rng, n, WORDS_L2);
        else if (d === 3) [text, cards] = _build_words(rng, n, WORDS_L3);
        else if (d === 4) [text, cards] = _build_lines(rng, n, LINES_L4);
        else [text, cards] = _build_lines(rng, n, LINES_L5);
        levels.push({
          id: lid,
          planet: planet.id,
          planet_name: planet.name,
          difficulty: d,
          level_index: li + 1,
          name: planet.name + " 第" + (li + 1) + "关",
          text: text,
          char_count: text.length,
          target_wpm: target_wpm,
          time_limit: time_limit,
          rules: { auto_space: true, case_sensitive: false, punctuation: false },
          cards: cards,
        });
      }
    }
    return levels;
  }

  const ALL_LEVELS = buildLevels();
  const LEVELS_BY_ID = {};
  ALL_LEVELS.forEach((lv) => { LEVELS_BY_ID[lv.id] = lv; });

  global.Content = {
    PLANETS,
    ALL_LEVELS,
    LEVELS_BY_ID,
    getLevel: (id) => LEVELS_BY_ID[id],
    levelsForPlanet: (pid) => ALL_LEVELS.filter((lv) => lv.planet === pid),
    allPlanets: () => PLANETS,
  };
})(window);
