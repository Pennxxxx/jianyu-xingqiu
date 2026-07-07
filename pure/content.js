/* ===== 键语星球 · 关卡内容（纯前端版） =====
 * 用 JS 复刻 Python content.py 的确定性生成逻辑。
 * 使用 MT19937（与 Python random.Random 同算法）保证关卡文本与后端版一致。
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
  // 返回 [0,1) 浮点（对齐 Python random.random）
  MT19937.prototype.random = function () {
    return this.next() / 4294967296;
  };
  // 整数 [a,b] 闭区间（对齐 Python random.randint）
  MT19937.prototype.randint = function (a, b) {
    return a + Math.floor(this.random() * (b - a + 1));
  };
  // 从数组随机取一个
  MT19937.prototype.choice = function (arr) {
    return arr[Math.floor(this.random() * arr.length)];
  };

  // ---- 关卡定义（与 content.py 完全一致） ----
  const PLANETS = [
    { id: "forest", name: "森林星球", level: "L1", difficulty: 1, theme: "#34C759", desc: "认识键盘与基准键" },
    { id: "ocean", name: "海洋星球", level: "L2", difficulty: 2, theme: "#4A90E2", desc: "基础单词练习" },
    { id: "space", name: "太空星球", level: "L3", difficulty: 3, theme: "#5856D6", desc: "词组与句型" },
    { id: "candy", name: "糖果星球", level: "L4", difficulty: 4, theme: "#FF9500", desc: "短句与标点" },
    { id: "magic", name: "魔法星球", level: "L5", difficulty: 5, theme: "#AF52DE", desc: "段落盲打挑战" },
  ];

  const TARGET_WPM = { 1: 6, 2: 12, 3: 21, 4: 30, 5: 42 };
  const CHAR_RANGE = { 1: [20, 30], 2: [40, 60], 3: [80, 120], 4: [150, 200], 5: [250, 350] };
  const LEVEL_TIME_LIMIT = { 1: 180, 2: 180, 3: 300, 4: 300, 5: 300 };

  const LETTERS_HOME = ["a", "s", "d", "f", "j", "k", "l", ";"];
  const LETTERS_TOP = ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"];
  const LETTERS_BOT = ["z", "x", "c", "v", "b", "n", "m"];

  const WORDS_L2 = ["cat", "dog", "sun", "run", "big", "red", "box", "pen", "cup", "bed",
    "bag", "map", "key", "fox", "pig", "bug", "ant", "owl", "bee", "cow",
    "hen", "frog", "duck", "fish", "star", "moon", "tree", "leaf", "ball", "cake"];

  const WORDS_L3 = ["apple", "banana", "orange", "purple", "planet", "rocket", "school",
    "garden", "yellow", "window", "flower", "monkey", "tiger", "rabbit",
    "pencil", "circle", "square", "dragon", "castle", "forest", "summer",
    "winter", "candy", "music", "dream", "light", "cloud", "happy"];

  const PHRASES_L4 = [
    "The cat sits on the red mat.",
    "We go to school every day.",
    "A small dog runs in the park.",
    "My friend has a blue book.",
    "The sun is warm and bright.",
    "Birds sing songs in the tree.",
    "I like to read funny stories.",
    "The fish swim in the water.",
    "He opens the green window.",
    "They play games after class.",
    "The moon looks like a white ball.",
    "She writes with a yellow pen.",
  ];

  const PARAGRAPHS_L5 = [
    ("The little rabbit loves to eat fresh carrots in the morning. "
      + "Every day, it hops to the garden and says hello to the bees. "
      + "When the wind blows, the flowers dance and the leaves whisper a soft song."),
    ("Tom and his sister built a small boat with paper and wood. "
      + "They put it in the river and watched it float away. "
      + "A friendly duck followed the boat, quacking happily all the way to the bridge."),
    ("In the quiet library, children read books about stars and planets. "
      + "The teacher smiled and said, \"Learning is a wonderful adventure!\" "
      + "Soon, everyone wanted to become a brave explorer of the sky."),
    ("Our class planted ten trees near the school gate last spring. "
      + "Now the trees are tall, and the birds make their nests among the green leaves. "
      + "We water them every week and feel proud of our small forest."),
  ];

  function _build_l1(rng, n) {
    const parts = [];
    let total = 0;
    while (total < n) {
      const k = rng.choice([1, 2]);
      const combo = [];
      const pool = LETTERS_HOME.concat(LETTERS_TOP.slice(0, 4), LETTERS_BOT.slice(0, 3));
      for (let i = 0; i < k; i++) combo.push(rng.choice(pool));
      parts.push(combo.join(""));
      total += k;
      if (total < n) { parts.push(" "); total += 1; }
    }
    return parts.join("").slice(0, n);
  }
  function _build_l2(rng, n) {
    const parts = [];
    let total = 0;
    while (total < n) {
      const w = rng.choice(WORDS_L2);
      parts.push(w); total += w.length;
      if (total < n) { parts.push(" "); total += 1; }
    }
    return parts.join(" ").slice(0, n);
  }
  function _build_l3(rng, n) {
    const parts = [];
    let total = 0;
    while (total < n) {
      const w = rng.choice(WORDS_L3);
      const cap = w[0].toUpperCase() + w.slice(1);
      parts.push(cap); total += w.length;
      if (total >= n) break;
      parts.push(" "); total += 1;
    }
    let text = parts.join(" ");
    if (!text.endsWith(".")) text = text.replace(/\s+$/, "") + ".";
    return text.slice(0, n).replace(/\s+$/, "") + (text.replace(/\s+$/, "").endsWith(".") ? "" : ".");
  }
  function _build_l4(rng, n) {
    const parts = [];
    let total = 0;
    while (total < n) {
      const s = rng.choice(PHRASES_L4);
      parts.push(s); total += s.length;
      if (total < n) { parts.push(" "); total += 1; }
    }
    return parts.join(" ").slice(0, n).replace(/\s+$/, "");
  }
  function _build_l5(rng, n) {
    let p = rng.choice(PARAGRAPHS_L5);
    while (p.length < n) p = p + " " + rng.choice(PARAGRAPHS_L5);
    return p.slice(0, n).replace(/\s+$/, "");
  }

  function buildLevels() {
    const levels = [];
    let lid = 0;
    for (const planet of PLANETS) {
      const d = planet.difficulty;
      const [lo, hi] = CHAR_RANGE[d];
      const target_wpm = TARGET_WPM[d];
      const time_limit = LEVEL_TIME_LIMIT[d];
      for (let li = 0; li < 6; li++) {
        lid += 1;
        const rng = new MT19937(lid * 1000 + 7);
        const n = lo + Math.floor((hi - lo) * (li / 5.0));
        let text;
        if (d === 1) text = _build_l1(rng, n);
        else if (d === 2) text = _build_l2(rng, n);
        else if (d === 3) text = _build_l3(rng, n);
        else if (d === 4) text = _build_l4(rng, n);
        else text = _build_l5(rng, n);
        let rules;
        if (d <= 2) rules = { auto_space: true, case_sensitive: false, punctuation: false };
        else rules = { auto_space: false, case_sensitive: true, punctuation: true };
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
          rules: rules,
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
