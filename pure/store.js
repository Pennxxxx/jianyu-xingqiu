/* ===== 键语星球 · 本地数据层（纯前端版） =====
 * 用 localStorage 完整复刻后端 Flask+SQLite 的全部逻辑：
 * 账号 / 关卡进度 / 统计 / 成就 / 设置 / 家长管控 / 任务 / 游戏币。
 * 对外暴露 Store.call(method, url, body)，返回 {ok, data}，与后端 API 等价。
 */
(function (global) {
  "use strict";

  // ---------------- 常量（与后端 app.py 一致） ----------------
  const ACHIEVEMENTS = [
    { id: "first_win", name: "初次启航", desc: "完成第一关卡", icon: "🚀" },
    { id: "finger_master", name: "指法小能手", desc: "完成指法教学", icon: "👍" },
    { id: "lv1_clear", name: "森林征服者", desc: "通关全部森林星球关卡", icon: "🌳" },
    { id: "lv3_reach", name: "太空旅人", desc: "解锁太空星球", icon: "🪐" },
    { id: "lv5_reach", name: "魔法大师", desc: "解锁魔法星球", icon: "🎩" },
    { id: "speed_demon", name: "疾风指速", desc: "单局 WPM 达到 40+", icon: "⚡" },
    { id: "perfect", name: "完美无瑕", desc: "单局准确率 100%", icon: "💎" },
    { id: "combo50", name: "连击王者", desc: "单局最高连击 50+", icon: "🔥" },
    { id: "coins500", name: "星币富翁", desc: "累计获得星币 500+", icon: "🪙" },
    { id: "coins2000", name: "星币传奇", desc: "累计获得星币 2000+", icon: "👑" },
    { id: "games_all", name: "游戏达人", desc: "体验全部 4 个小游戏", icon: "🎮" },
    { id: "level5", name: "成长之星", desc: "成长等级达到 5 级", icon: "⭐" },
    { id: "level10", name: "打字新星", desc: "成长等级达到 10 级", icon: "🌟" },
    { id: "level20", name: "星球传奇", desc: "成长等级达到 20 级", icon: "🌠" },
    { id: "ten_levels", name: "关卡收藏家", desc: "累计通关 10 个关卡", icon: "🗺️" },
    { id: "thirty_levels", name: "星球探险家", desc: "累计通关 30 个关卡", icon: "🧭" },
  ];
  const DAILY_TASKS = [
    { id: "t1", name: "完成 1 个关卡", reward: 20, type: "levels", need: 1 },
    { id: "t2", name: "累计练习 5 分钟", reward: 15, type: "minutes", need: 5 },
    { id: "t3", name: "玩一次小游戏", reward: 15, type: "games", need: 1 },
    { id: "t4", name: "完成 3 个关卡", reward: 30, type: "levels", need: 3 },
  ];
  const GAME_IDS = ["letter_rain", "typing_run", "whack", "battle"];

  // ---------------- localStorage 工具 ----------------
  const PREFIX = "jy_";
  function read(key, def) {
    try { const v = localStorage.getItem(PREFIX + key); return v == null ? def : JSON.parse(v); }
    catch (e) { return def; }
  }
  function write(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) { console.warn("存储失败", e); }
  }

  // ---------------- 日期工具 ----------------
  function todayStr() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    const local = new Date(d.getTime() - off * 60000);
    return local.toISOString().slice(0, 10);
  }
  function dayBefore(iso) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() - 1);
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }

  // ---------------- 用户 ----------------
  function getUsers() { return read("users", []); }
  function saveUsers(u) { write("users", u); }
  function nextId() { let n = read("next_id", 1); write("next_id", n + 1); return n; }
  function curUid() { return read("cur", null); }
  function setCur(uid) { write("cur", uid); }

  function ensureUserRows(uid) {
    const stats = read("stats", {});
    if (!stats[uid]) stats[uid] = { total_chars: 0, total_correct: 0, total_time_sec: 0, sessions: 0, today_minutes: 0, today_date: "", last_day: "", streak_days: 0, games_played: "", best_wpm: 0, best_accuracy: 0, best_combo: 0 };
    write("stats", stats);
    const settings = read("settings", {});
    if (!settings[uid]) settings[uid] = { font_scale: 1.0, fingering_hint: 1, simple_anim: 0, volume: 80, sound_key: 1, sound_tip: 1, sound_bg: 1, theme: "light" };
    write("settings", settings);
    const parent = read("parent", {});
    if (!parent[uid]) parent[uid] = { daily_limit: 0, eye_rest: 1, pure_mode: 0 };
    write("parent", parent);
  }

  function computeLevel(exp) { return Math.min(20, 1 + Math.floor(exp / 200)); }

  function publicUser(u) {
    if (!u) return null;
    const stats = read("stats", {})[u.id] || {};
    return {
      id: u.id, name: u.name, grade: u.grade, difficulty: u.difficulty,
      coins: u.coins, exp: u.exp, level: computeLevel(u.exp),
      tutorial_done: u.tutorial_done, today_minutes: stats.today_minutes || 0,
    };
  }

  function findUser(uid) { return getUsers().find((u) => u.id === uid) || null; }

  function addCoins(uid, amount) {
    const users = getUsers();
    const u = users.find((x) => x.id === uid);
    if (!u) return;
    u.coins += amount;
    u.exp += amount;
    saveUsers(users);
  }

  // ---------------- 成就 ----------------
  function recomputeAchievements(uid) {
    const users = getUsers();
    const u = users.find((x) => x.id === uid);
    if (!u) return [];
    const stats = read("stats", {})[uid] || {};
    const prog = read("prog", {})[uid] || {};
    const clearedIds = Object.keys(prog).filter((k) => prog[k].completed).map(Number);
    const cleared = clearedIds.length;
    const clearedDiff = clearedIds.map((i) => (global.Content.getLevel(i) || {}).difficulty).filter(Boolean);
    const maxDiff = clearedDiff.length ? Math.max.apply(null, clearedDiff) : 0;
    const lv1Cleared = clearedIds.filter((i) => global.Content.getLevel(i) && global.Content.getLevel(i).difficulty === 1).length;
    const cond = {
      first_win: cleared >= 1,
      finger_master: u.tutorial_done === 1,
      lv1_clear: lv1Cleared >= 6,
      lv3_reach: maxDiff >= 3,
      lv5_reach: maxDiff >= 5,
      speed_demon: (stats.best_wpm || 0) >= 40,
      perfect: cleared >= 1 && (stats.best_accuracy || 0) >= 100,
      combo50: (stats.best_combo || 0) >= 50,
      coins500: u.coins >= 500,
      coins2000: u.coins >= 2000,
      games_all: GAME_IDS.every((g) => (stats.games_played || "").indexOf(g) >= 0),
      level5: computeLevel(u.exp) >= 5,
      level10: computeLevel(u.exp) >= 10,
      level20: computeLevel(u.exp) >= 20,
      ten_levels: cleared >= 10,
      thirty_levels: cleared >= 30,
    };
    const ach = read("ach", {});
    const got = ach[uid] || {};
    const newly = [];
    ACHIEVEMENTS.forEach((a) => {
      if (cond[a.id] && !got[a.id]) {
        got[a.id] = new Date().toISOString();
        newly.push(a);
      }
    });
    ach[uid] = got;
    write("ach", ach);
    return newly;
  }

  // ---------------- 每日统计 / 任务 ----------------
  function updateDailyStats(uid, minutes, chars, wpm, accuracy) {
    const statsAll = read("stats", {});
    const st = statsAll[uid] || {};
    const today = todayStr();
    let streak = st.streak_days || 0;
    if (st.today_date !== today) {
      if (st.today_date) {
        const y = dayBefore(today);
        streak = st.today_date === y ? (streak + 1) : 1;
      } else streak = 1;
      st.today_date = today;
      st.today_minutes = 0;
      st.streak_days = streak;
      // 跨天重置每日任务
      const tasksAll = read("tasks", {});
      if (tasksAll[uid]) { delete tasksAll[uid][today]; write("tasks", tasksAll); }
    }
    st.today_minutes = (st.today_minutes || 0) + minutes;
    st.total_time_sec = (st.total_time_sec || 0) + Math.round(minutes * 60);
    st.total_chars = (st.total_chars || 0) + chars;
    st.total_correct = (st.total_correct || 0) + Math.round(chars * accuracy / 100.0);
    st.sessions = (st.sessions || 0) + 1;
    statsAll[uid] = st;
    write("stats", statsAll);

    // daily_stats 聚合
    const dailyAll = read("daily", {});
    const du = dailyAll[uid] || {};
    const row = du[today];
    if (row) {
      const newMin = row.minutes + minutes;
      const newChars = row.chars + chars;
      const newWpm = newMin ? (row.wpm * row.minutes + wpm * minutes) / newMin : wpm;
      const newAcc = newMin ? (row.accuracy * row.minutes + accuracy * minutes) / newMin : accuracy;
      du[today] = { minutes: newMin, chars: newChars, wpm: newWpm, accuracy: newAcc };
    } else {
      du[today] = { minutes: minutes, chars: chars, wpm: wpm, accuracy: accuracy };
    }
    dailyAll[uid] = du;
    write("daily", dailyAll);

    // 每日任务进度
    const tasksAll = read("tasks", {});
    const tu = tasksAll[uid] || {};
    if (!tu[today]) {
      tu[today] = {};
      DAILY_TASKS.forEach((t) => { tu[today][t.id] = { progress: 0, claimed: 0 }; });
    }
    const cleared = Object.keys(read("prog", {})[uid] || {}).filter((k) => read("prog", {})[uid][k].completed).length;
    const statsNow = read("stats", {})[uid] || {};
    DAILY_TASKS.forEach((t) => {
      let prog = 0;
      if (t.type === "levels") prog = Math.min(cleared, t.need);
      else if (t.type === "minutes") prog = Math.min(Math.floor(statsNow.today_minutes || 0), t.need);
      else if (t.type === "games") prog = Math.min(GAME_IDS.filter((g) => (statsNow.games_played || "").indexOf(g) >= 0).length, t.need);
      if (tu[today][t.id]) tu[today][t.id].progress = prog;
    });
    tasksAll[uid] = tu;
    write("tasks", tasksAll);
  }

  function recordWeakKeys(uid, weakKeys) {
    if (!weakKeys || !weakKeys.length) return;
    const weakAll = read("weak", {});
    const wu = weakAll[uid] || {};
    weakKeys.slice(0, 3).forEach((k) => { wu[k] = (wu[k] || 0) + 1; });
    weakAll[uid] = wu;
    write("weak", weakAll);
  }

  // ---------------- API 分发 ----------------
  async function call(method, url, body) {
    const fn = ROUTES[url] && ROUTES[url][method];
    if (!fn) return { ok: false, data: { msg: "未知接口 " + method + " " + url } };
    try {
      const data = await fn(body || {});
      return { ok: true, data };
    } catch (e) {
      return { ok: false, data: { msg: e.message || "处理失败" } };
    }
  }

  const ROUTES = {
    "/api/me": { GET: () => {
      const uid = curUid();
      if (!uid) return { user: null };
      const u = findUser(uid);
      if (!u) { setCur(null); return { user: null }; }
      return { user: publicUser(u) };
    } },
    "/api/users": { GET: () => {
      const users = getUsers().map((u) => publicUser(u)).filter(Boolean);
      return { users };
    } },
    "/api/user/create": { POST: (b) => {
      const name = (b.name || "").trim();
      const grade = parseInt(b.grade || 1, 10);
      if (!name) return { ok: false, msg: "请填写昵称" };
      const diffMap = { 1: "L1", 2: "L1", 3: "L2", 4: "L3" };
      const difficulty = diffMap[grade] || "L1";
      const uid = nextId();
      const now = new Date().toISOString();
      const u = { id: uid, name, grade, difficulty, coins: 0, exp: 0, tutorial_done: 0, created_at: now, last_active: now };
      const users = getUsers(); users.push(u); saveUsers(users);
      ensureUserRows(uid);
      setCur(uid);
      return { ok: true, user: publicUser(u) };
    } },
    "/api/user/select": { POST: (b) => {
      const uid = parseInt(b.user_id || 0, 10);
      const u = findUser(uid);
      if (!u) return { ok: false, msg: "用户不存在" };
      setCur(uid);
      return { ok: true, user: publicUser(u) };
    } },
    "/api/user/logout": { POST: () => { setCur(null); return { ok: true }; } },

    "/api/planets": { GET: () => ({ planets: global.Content.allPlanets() }) },

    "/api/levels": { GET: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const progAll = read("prog", {});
      const prog = progAll[uid] || {};
      const out = global.Content.ALL_LEVELS.map((lv) => {
        const p = prog[lv.id] || {};
        let unlocked = false;
        if (lv.id === 1) unlocked = true;
        else {
          const prev = global.Content.getLevel(lv.id - 1);
          const pp = prog[prev.id];
          if (pp && pp.completed) unlocked = true;
        }
        return Object.assign({}, lv, {
          stars: p.stars || 0,
          completed: !!p.completed,
          unlocked: !!unlocked,
        });
      });
      return { ok: true, levels: out };
    } },

    "/api/level/complete": { POST: (b) => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const lid = parseInt(b.level_id || 0, 10);
      const lv = global.Content.getLevel(lid);
      if (!lv) return { ok: false, msg: "关卡不存在" };
      const correctChars = parseInt(b.correct_chars || 0, 10);
      const targetChars = parseInt(b.target_chars || lv.char_count, 10);
      const durationSec = parseFloat(b.duration_sec || 0);
      const maxCombo = parseInt(b.max_combo || 0, 10);
      const errors = parseInt(b.errors || 0, 10);
      const weakKeys = b.weak_keys || [];

      const minutes = durationSec / 60.0;
      let wpm = minutes > 0 ? (correctChars / 5.0) / minutes : 0;
      const totalKs = correctChars + errors;
      let accuracy = totalKs > 0 ? (correctChars / totalKs * 100.0) : 100.0;
      wpm = Math.round(wpm * 10) / 10;
      accuracy = Math.round(accuracy * 10) / 10;

      let stars;
      if (accuracy >= 98 && wpm >= lv.target_wpm) stars = 3;
      else if (accuracy >= 90) stars = 2;
      else stars = 1;

      const progAll = read("prog", {});
      const pu = progAll[uid] || {};
      const prev = pu[lid];
      const plays = prev ? prev.plays + 1 : 1;
      const bestStars = prev ? Math.max(stars, prev.stars) : stars;
      const bestWpm = prev ? Math.max(wpm, prev.best_wpm || 0) : wpm;
      const bestAcc = prev ? Math.max(accuracy, prev.best_accuracy || 0) : accuracy;
      pu[lid] = { stars: bestStars, best_wpm: bestWpm, best_accuracy: bestAcc, completed: 1, plays };
      progAll[uid] = pu; write("prog", progAll);

      const coins = 10 * stars + Math.max(0, Math.floor(wpm));
      addCoins(uid, coins);
      const minR = Math.round(minutes * 100) / 100;
      updateDailyStats(uid, minR, targetChars, wpm, accuracy);
      recordWeakKeys(uid, weakKeys);

      // 记录历史最佳（让 speed_demon / perfect / combo50 成就可达）
      const statsAll = read("stats", {});
      const st = statsAll[uid] || {};
      st.best_wpm = Math.max(st.best_wpm || 0, wpm);
      st.best_accuracy = Math.max(st.best_accuracy || 0, accuracy);
      st.best_combo = Math.max(st.best_combo || 0, maxCombo);
      statsAll[uid] = st; write("stats", statsAll);

      const newly = recomputeAchievements(uid);
      const nextLv = global.Content.getLevel(lid + 1);
      return {
        ok: true, stars, wpm, accuracy, max_combo: maxCombo, coins,
        newly_achievements: newly, user: publicUser(findUser(uid)), has_next: !!nextLv,
      };
    } },

    "/api/tutorial/complete": { POST: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const users = getUsers();
      const u = users.find((x) => x.id === uid);
      if (!u) return { ok: false, msg: "用户不存在" };
      if (u.tutorial_done) return { ok: true, already: true, user: publicUser(u) };
      u.tutorial_done = 1; saveUsers(users);
      addCoins(uid, 100);
      const newly = recomputeAchievements(uid);
      return { ok: true, coins: 100, newly_achievements: newly, user: publicUser(u) };
    } },

    "/api/stats": { GET: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const statsAll = read("stats", {});
      const st = statsAll[uid] || {};
      const today = todayStr();
      const trend7 = [], trend30 = [];
      const dailyAll = read("daily", {})[uid] || {};
      for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const off = d.getTimezoneOffset();
        const day = new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
        const row = dailyAll[day];
        const point = { day, minutes: row ? row.minutes : 0, chars: row ? row.chars : 0, wpm: row ? Math.round(row.wpm * 10) / 10 : 0, accuracy: row ? Math.round(row.accuracy * 10) / 10 : 0 };
        (i < 7 ? trend7 : trend30).push(point);
      }
      const weakAll = read("weak", {})[uid] || {};
      const heatmap = Object.keys(weakAll).map((k) => ({ k, mistakes: weakAll[k] })).sort((a, b) => b.mistakes - a.mistakes);
      const prog = read("prog", {})[uid] || {};
      const cleared = Object.keys(prog).filter((k) => prog[k].completed).length;
      const totalTime = st.total_time_sec || 0;
      const avgWpm = totalTime ? Math.round((st.total_chars || 0) / 5.0 / (totalTime / 60.0) * 10) / 10 : 0;
      const avgAcc = (st.total_chars || 0) ? Math.round((st.total_correct || 0) / (st.total_chars || 0) * 100.0 * 10) / 10 : 0;
      const suggestions = [];
      if (heatmap.length) suggestions.push("多练习键位「" + heatmap[0].k + "」，它是你目前最容易出错的键。");
      if (avgAcc < 90) suggestions.push("整体准确率还有提升空间，慢一点、准一点比快更重要。");
      if (!suggestions.length) suggestions.push("保持得很好！继续每天练习，指法会越来越稳。");
      return {
        ok: true,
        summary: {
          total_chars: st.total_chars || 0,
          total_time_min: Math.round((totalTime / 60.0) * 10) / 10,
          avg_wpm: avgWpm, avg_accuracy: avgAcc, cleared,
          sessions: st.sessions || 0, streak_days: st.streak_days || 0,
        },
        trend7, trend30, heatmap, suggestions,
      };
    } },

    "/api/achievements": { GET: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const got = read("ach", {})[uid] || {};
      const out = ACHIEVEMENTS.map((a) => Object.assign({}, a, { unlocked: !!got[a.id] }));
      return { ok: true, achievements: out, count: Object.keys(got).length };
    } },

    "/api/settings": {
      GET: () => {
        const uid = curUid();
        if (!uid) return { ok: false, msg: "未登录" };
        const s = read("settings", {})[uid] || {};
        return { ok: true, settings: Object.assign({ font_scale: 1.0, fingering_hint: 1, simple_anim: 0, volume: 80, sound_key: 1, sound_tip: 1, sound_bg: 1, theme: "light" }, s) };
      },
      POST: (b) => {
        const uid = curUid();
        if (!uid) return { ok: false, msg: "未登录" };
        const fields = ["font_scale", "fingering_hint", "simple_anim", "volume", "sound_key", "sound_tip", "sound_bg", "theme"];
        const settings = read("settings", {});
        const s = settings[uid] || {};
        fields.forEach((f) => { if (f in b) s[f] = b[f]; });
        settings[uid] = s; write("settings", settings);
        return { ok: true, settings: s };
      },
    },

    "/api/parent/challenge": { GET: () => {
      const uid = curUid();
      const a = 11 + Math.floor(Math.random() * 39);
      const b = 11 + Math.floor(Math.random() * 39);
      const ch = read("challenge", {});
      ch[uid] = { a, b, at: Date.now() };
      write("challenge", ch);
      return { a, b };
    } },
    "/api/parent/verify": { POST: (b) => {
      const uid = curUid();
      const ch = read("challenge", {})[uid];
      if (!ch) return { ok: false, msg: "请先获取验证" };
      if (Date.now() - ch.at > 120000) return { ok: false, msg: "验证已过期，请重试" };
      const ans = parseInt(b.answer || -1, 10);
      if (ans === ch.a + ch.b) {
        const ver = read("verified", {});
        ver[uid] = Date.now(); write("verified", ver);
        return { ok: true };
      }
      return { ok: false, msg: "答案不正确" };
    } },
    "/api/parent": {
      GET: () => {
        const uid = curUid();
        if (!uid) return { ok: false, msg: "未登录" };
        const ver = read("verified", {})[uid];
        if (!ver || Date.now() - ver > 600000) return { ok: true, parent: null, need_verify: true };
        const p = read("parent", {})[uid] || {};
        return { ok: true, parent: Object.assign({ daily_limit: 0, eye_rest: 1, pure_mode: 0 }, p) };
      },
      POST: (b) => {
        const uid = curUid();
        if (!uid) return { ok: false, msg: "未登录" };
        const ver = read("verified", {})[uid];
        if (!ver || Date.now() - ver > 600000) return { ok: false, msg: "未通过家长验证" };
        const fields = ["daily_limit", "eye_rest", "pure_mode"];
        const parent = read("parent", {});
        const p = parent[uid] || {};
        fields.forEach((f) => { if (f in b) p[f] = b[f]; });
        parent[uid] = p; write("parent", parent);
        return { ok: true, parent: p };
      },
    },
    "/api/parent/reset": { POST: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const ver = read("verified", {})[uid];
      if (!ver || Date.now() - ver > 600000) return { ok: false, msg: "未通过家长验证" };
      const prog = read("prog", {}); delete prog[uid]; write("prog", prog);
      const stats = read("stats", {});
      stats[uid] = { total_chars: 0, total_correct: 0, total_time_sec: 0, sessions: 0, today_minutes: 0, today_date: "", last_day: "", streak_days: 0, games_played: "", best_wpm: 0, best_accuracy: 0, best_combo: 0 };
      write("stats", stats);
      const ach = read("ach", {}); delete ach[uid]; write("ach", ach);
      const daily = read("daily", {}); delete daily[uid]; write("daily", daily);
      const weak = read("weak", {}); delete weak[uid]; write("weak", weak);
      const tasks = read("tasks", {}); delete tasks[uid]; write("tasks", tasks);
      const users = getUsers();
      const u = users.find((x) => x.id === uid);
      if (u) { u.coins = 0; u.exp = 0; u.tutorial_done = 0; saveUsers(users); }
      return { ok: true, user: publicUser(findUser(uid)) };
    } },

    "/api/tasks": { GET: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const today = todayStr();
      const tasksAll = read("tasks", {})[uid] || {};
      const prog = tasksAll[today] || {};
      const out = DAILY_TASKS.map((t) => {
        const p = prog[t.id] || {};
        return Object.assign({}, t, { progress: p.progress || 0, done: (p.progress || 0) >= t.need, claimed: !!p.claimed });
      });
      return { ok: true, tasks: out };
    } },
    "/api/task/claim": { POST: (b) => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const tid = b.task_id;
      const today = todayStr();
      const tasksAll = read("tasks", {})[uid] || {};
      const tu = tasksAll[today] || {};
      const p = tu[tid];
      if (!p) return { ok: false, msg: "任务不存在" };
      if (p.claimed) return { ok: false, msg: "已领取" };
      const need = DAILY_TASKS.find((t) => t.id === tid).need;
      if (p.progress < need) return { ok: false, msg: "未完成" };
      const reward = DAILY_TASKS.find((t) => t.id === tid).reward;
      p.claimed = 1; tu[tid] = p; tasksAll[uid] = tu; write("tasks", tasksAll);
      addCoins(uid, reward);
      return { ok: true, coins: reward, user: publicUser(findUser(uid)) };
    } },

    "/api/game/complete": { POST: (b) => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const game = b.game;
      const score = parseInt(b.score || 0, 10);
      const minutes = parseFloat(b.minutes || 0);
      const statsAll = read("stats", {});
      const st = statsAll[uid] || {};
      let played = st.games_played || "";
      if (played.indexOf(game) < 0) played = played ? played + "," + game : game;
      st.games_played = played;
      statsAll[uid] = st; write("stats", statsAll);
      const coins = Math.max(5, Math.floor(score / 20));
      addCoins(uid, coins);
      if (minutes > 0) updateDailyStats(uid, Math.round(minutes * 100) / 100, Math.floor(score / 2), 0, 100);
      const newly = recomputeAchievements(uid);
      return { ok: true, coins, newly_achievements: newly, user: publicUser(findUser(uid)) };
    } },

    "/api/report/weekly": { GET: () => {
      const uid = curUid();
      if (!uid) return { ok: false, msg: "未登录" };
      const s = ROUTES["/api/stats"].GET();
      const sm = s.summary;
      const lines = [
        "本周孩子累计练习 " + sm.total_time_min + " 分钟，完成 " + sm.cleared + " 个关卡。",
        "平均打字速度 " + sm.avg_wpm + " WPM，平均准确率 " + sm.avg_accuracy + "%。",
        "已连续练习 " + sm.streak_days + " 天，继续保持好习惯！",
      ];
      if (s.heatmap.length) lines.push("最需要注意的键位是：" + s.heatmap.slice(0, 3).map((h) => h.k).join("、") + "。");
      return { ok: true, report: lines.join("\n") };
    } },

    "/api/health": { GET: () => ({ ok: true, time: new Date().toISOString() }) },
  };

  global.Store = { call, ACHIEVEMENTS, DAILY_TASKS, GAME_IDS, _clear: () => { /* 调试用 */ Object.keys(localStorage).forEach((k) => { if (k.indexOf(PREFIX) === 0) localStorage.removeItem(k); }); } };
})(window);
