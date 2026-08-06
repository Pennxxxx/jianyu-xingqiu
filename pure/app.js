/* ===== 键语星球 · 主控制器 ===== */
const App = (() => {
  const $ = sel => document.querySelector(sel);
  const view = $("#view");
  let state = { user: null, levels: [], settings: null, parent: null };
  let engine = null;          // 当前打字引擎
  let currentScreen = "boot";
  let onBack = null;          // 当前页返回回调
  let practiceSeconds = 0;    // 连续练习计时（防沉迷）
  let activePractice = false; // 是否在练习/游戏中
  let eyeResting = false;
  const ASSIST_LINES = [
    "你今天也超棒！继续加油哦～",
    "慢慢来，稳稳打字最重要！",
    "指法对了，速度自然就快啦 🌟",
    "每练习一会儿，记得看看远处保护眼睛～",
    "又解锁新成就啦？你真是打字小天才！",
    "错了没关系，再试一次就好！",
  ];

  // ---------- API（纯前端版：本地 Store 分发，不走网络）----------
  async function api(method, url, body) {
    const res = await Store.call(method, url, body);
    // Store.call 返回 {ok, data: handlerResult}；把 handler 自身的 ok 提升到顶层，
    // 使下方 if(r.ok) / r.data.user / r.data.msg 语义与后端 fetch 完全一致
    const handlerOk = res.ok && res.data && res.data.ok !== false;
    return { ok: !!handlerOk, status: 200, data: res.data || {} };
  }

  // ---------- 通用 UI ----------
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 1800);
  }
  function openModal(html) { $("#modalBody").innerHTML = html; $("#modal").classList.add("active"); }
  function closeModal() { $("#modal").classList.remove("active"); }
  function setTop(title, showBack, onBackCb) {
    $("#topbar").style.display = "flex";
    $("#topTitle").textContent = title;
    $("#btnBack").style.visibility = showBack ? "visible" : "hidden";
    onBack = onBackCb || null;
  }
  function updateCoins() {
    if (state.user) $("#coinsVal").textContent = state.user.coins;
  }
  function showAssistant(show) { $("#assistant").style.display = show ? "flex" : "none"; }

  // ---------- 防沉迷 ----------
  setInterval(() => {
    if (activePractice && !eyeResting) {
      practiceSeconds++;
      if (practiceSeconds >= 900) { triggerEyeRest(); }
    }
  }, 1000);
  function triggerEyeRest() {
    eyeResting = true; activePractice = false;
    if (engine) engine.pause();
    $("#eyeRest").classList.add("active");
    let left = 60;
    $("#eyeTimer").textContent = left;
    const t = setInterval(() => {
      left--; $("#eyeTimer").textContent = left;
      if (left <= 0) {
        clearInterval(t);
        $("#eyeRest").classList.remove("active");
        eyeResting = false;
        practiceSeconds = 0;
        if (engine) engine.resume();
        if (isPracticeScreen()) activePractice = true;
      }
    }, 1000);
  }
  function isPracticeScreen() { return currentScreen === "play" || currentScreen === "game"; }

  // 进入练习前检查每日时长
  function checkDailyLimit() {
    const p = state.parent;
    if (p && p.daily_limit > 0 && state.user.today_minutes >= p.daily_limit) {
      $("#lockScreen").classList.add("active");
      return false;
    }
    return true;
  }

  // ---------- 启动 ----------
  async function boot() {
    setTop("键语星球", false);
    showAssistant(false);
    view.innerHTML = `<div class="boot"><div class="planet-logo"></div><h1>键语星球</h1><p>小学生电脑打字练习 · 游戏化指法养成</p><button class="btn btn-primary btn-lg" id="bootStart">开始探索</button></div>`;
    $("#bootStart").onclick = async () => {
      Sound.init(); Sound.click();
      const me = await api("GET", "/api/me");
      if (me.data.user) {
        state.user = me.data.user;
        await loadAll();
        afterLogin();
      } else {
        goProfiles();
      }
    };
  }

  async function loadAll() {
    const [lv, st, pa] = await Promise.all([
      api("GET", "/api/levels"), api("GET", "/api/settings"), api("GET", "/api/parent").catch(() => ({ data: { parent: null } })),
    ]);
    if (lv.ok) state.levels = lv.data.levels;
    if (st.ok) { state.settings = st.data.settings; applySettings(); }
    if (pa.ok) state.parent = pa.data.parent;
    updateCoins();
  }

  function applySettings() {
    const s = state.settings;
    if (!s) return;
    document.documentElement.setAttribute("data-theme", s.theme || "light");
    if (s.volume != null) Sound.setVolume(s.volume);
    Sound.setEnabled("key", !!s.sound_key);
    Sound.setEnabled("tip", !!s.sound_tip);
    Sound.setEnabled("bg", !!s.sound_bg);
    if (s.simple_anim) document.documentElement.setAttribute("data-anim", "simple");
    else document.documentElement.removeAttribute("data-anim");
  }

  function afterLogin() {
    showAssistant(true);
    if (state.user.tutorial_done) goHome();
    else goTutorial();
  }

  // ---------- 账号选择 ----------
  function goProfiles() {
    currentScreen = "profiles";
    setTop("选择小伙伴", false);
    showAssistant(false);
    renderProfiles();
  }
  async function renderProfiles() {
    const res = await api("GET", "/api/users");
    const users = res.data.users || [];
    let html = `<div class="safe" style="max-width:520px;margin:0 auto;padding-top:30px">
      <h2 style="text-align:center;margin-bottom:6px">你是哪个小伙伴？</h2>
      <p style="text-align:center;color:var(--text-2);margin-bottom:20px">选择一个账号继续，或创建新账号</p>
      <div id="userList">`;
    users.forEach(u => {
      html += `<div class="card" style="display:flex;align-items:center;gap:14px;margin-bottom:12px;cursor:pointer" data-uid="${u.id}">
        <div class="avatar" style="width:54px;height:54px;font-size:24px;margin:0">${u.name[0]}</div>
        <div style="flex:1"><div style="font-weight:700;font-size:17px">${u.name}</div>
        <div style="color:var(--text-2);font-size:13px">⭐ ${u.coins} 星币 · Lv.${1 + Math.floor(u.exp / 200)}</div></div>
        <button class="btn btn-primary">进入</button></div>`;
    });
    html += `</div>
      <div class="card" style="margin-top:18px">
        <h3>创建新账号</h3>
        <div class="field"><label>昵称</label><input class="input" id="newName" maxlength="8" placeholder="例如：小明"></div>
        <div class="field"><label>年级</label><div class="grade-grid" id="gradeGrid">
          <div class="grade-opt" data-g="1">一年级<small>从森林星球开始</small></div>
          <div class="grade-opt" data-g="2">二年级<small>从森林星球开始</small></div>
          <div class="grade-opt" data-g="3">三年级<small>海洋星球起步</small></div>
          <div class="grade-opt" data-g="4">四年级及以上<small>太空星球起步</small></div>
        </div></div>
        <button class="btn btn-primary btn-block btn-lg" id="createBtn">创建并进入</button>
      </div></div>`;
    view.innerHTML = html;
    let grade = 1;
    view.querySelectorAll(".grade-opt").forEach(o => o.onclick = () => {
      view.querySelectorAll(".grade-opt").forEach(x => x.classList.remove("sel"));
      o.classList.add("sel"); grade = +o.dataset.g;
    });
    view.querySelector(".grade-opt").classList.add("sel");
    view.querySelectorAll("#userList .card").forEach(c => c.onclick = async () => {
      Sound.click();
      const r = await api("POST", "/api/user/select", { user_id: +c.dataset.uid });
      if (r.ok) { state.user = r.data.user; await loadAll(); afterLogin(); }
    });
    $("#createBtn").onclick = async () => {
      const name = $("#newName").value.trim();
      if (!name) { toast("请先填写昵称"); return; }
      Sound.click();
      const r = await api("POST", "/api/user/create", { name, grade });
      if (r.ok) { state.user = r.data.user; await loadAll(); afterLogin(); }
      else toast(r.data.msg || "创建失败");
    };
  }

  // ---------- 指法教学 ----------
  function goTutorial() {
    currentScreen = "tutorial";
    setTop("指法小课堂", true, goProfiles);
    showAssistant(true);
    let step = 1;
    const steps = [
      { t: "认识基准键", d: "把手指轻轻放在键盘中排：左手 A S D F，右手 J K L ;。F 和 J 上有小凸起，用来定位手指哦！", kb: true, home: true },
      { t: "手指分区", d: "每个手指负责一片区域。食指最忙，小指负责边角。下面是指法分区图，记住自己的手指岗位～", kb: true },
      { t: "上行键练习", d: "试着输入这行上行键字母：Q W E R T Y。按对应手指敲键吧！", kb: true, sample: "qwerty" },
      { t: "下行键练习", d: "再试试下行键：Z X C V B N M。稳住节奏，一个一个来～", kb: true, sample: "zxcvbnm" },
      { t: "功能键练习", d: "最后认识三位好朋友：空格（用拇指）、回车（Enter）、退格（Backspace 删错字）。输入下面这行试试：", kb: true, sample: "a cat " },
    ];
    function render() {
      const s = steps[step - 1];
      let html = `<div class="safe" style="max-width:760px;margin:0 auto;padding-top:20px">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2 style="margin:0">第 ${step} / 5 步 · ${s.t}</h2>
            <span class="hud-chip">${step}/5</span>
          </div>
          <p style="font-size:17px;line-height:1.6;margin:14px 0">${s.d}</p>
          <div id="tutArea"></div>
          <div id="tutKb"></div>
          <div class="finger-legend" id="tutLegend">${Keyboard.legend()}</div>
          <div style="display:flex;gap:12px;margin-top:18px;justify-content:flex-end">
            ${step > 1 ? '<button class="btn btn-ghost" id="tPrev">上一步</button>' : ''}
            <button class="btn btn-primary btn-lg" id="tNext">${step < 5 ? "下一步" : "完成教学 🎉"}</button>
          </div>
        </div></div>`;
      view.innerHTML = html;
      const area = $("#tutArea");
      if (s.sample) {
        area.innerHTML = `<div class="typing-area" style="font-size:26px;min-height:80px" id="tutTa"></div>`;
      }
      if (s.kb) {
        $("#tutKb").innerHTML = `<div id="tutKbInner" style="margin-top:14px"></div>`;
        Keyboard.render($("#tutKbInner"));
        if (s.home) Keyboard.hint(["a", "s", "d", "f", "j", "k", "l", ";"]);
      }
      if (s.sample) {
        let started = false, done = false;
        const ta = $("#tutTa");
        const chars = Array.from(s.sample);
        ta.innerHTML = chars.map(c => `<span class="ch">${c === " " ? " " : c}</span>`).join("");
        const spans = ta.querySelectorAll(".ch");
        let idx = 0;
        spans[0].classList.add("cur");
        const next = () => { spans.forEach(x => x.classList.remove("cur")); if (idx < spans.length) spans[idx].classList.add("cur"); };
        const kh = (e) => {
          if (e.key === "Enter") return;
          if (e.key === "Backspace") { e.preventDefault(); if (idx > 0 && idx <= spans.length) { idx = Math.max(0, idx - 1); spans[idx].classList.remove("err"); next(); } return; }
          if (e.key.length !== 1) return; e.preventDefault();
          const exp = chars[idx];
          if (e.key.toLowerCase() === exp.toLowerCase()) {
            spans[idx].classList.remove("cur", "err"); spans[idx].classList.add("done");
            if (exp === " ") spans[idx].classList.add("auto");
            idx++; next(); Sound.correct(); Keyboard.highlight(e.key, true); setTimeout(() => Keyboard.highlight(e.key, false), 120);
            started = true;
            if (idx >= spans.length && !done) { done = true; toast("完成得好！👏"); }
          } else { spans[idx].classList.add("err"); Sound.error(); Keyboard.highlight(e.key, true); setTimeout(() => Keyboard.highlight(e.key, false), 120); }
        };
        document.addEventListener("keydown", kh);
        view._cleanup = () => document.removeEventListener("keydown", kh);
      }
      $("#tNext").onclick = async () => {
        Sound.click();
        if (view._cleanup) { view._cleanup(); view._cleanup = null; }
        if (step < 5) { step++; render(); }
        else {
          const r = await api("POST", "/api/tutorial/complete");
          if (r.ok) { state.user = r.data.user; updateCoins(); celebrate(r.data.newly_achievements); toast("获得「指法小能手」徽章 +100 星币！"); }
          goHome();
        }
      };
      const pv = $("#tPrev"); if (pv) pv.onclick = () => { if (view._cleanup) { view._cleanup(); view._cleanup = null; } step--; render(); };
    }
    render();
  }

  // ---------- 星球首页 ----------
  function goHome() {
    currentScreen = "home";
    setTop("键语星球", false);
    showAssistant(true);
    renderHome();
  }
  async function renderHome() {
    if (!state.levels.length) await loadAll();
    const planets = {};
    state.levels.forEach(l => { (planets[l.planet] = planets[l.planet] || []).push(l); });
    const planetMeta = await (await api("GET", "/api/planets")).data.planets;
    let mapHtml = `<div class="planet-map">`;
    planetMeta.forEach(pm => {
      const ls = planets[pm.id] || [];
      let nodes = "";
      ls.forEach(l => {
        const lock = !l.unlocked;
        const cur = l.unlocked && !l.completed;
        const stars = "★".repeat(l.stars) + "☆".repeat(3 - l.stars);
        nodes += `<div class="level-node ${lock ? "locked" : ""} ${cur ? "current" : ""}" data-id="${l.id}" title="${l.name}">
          <div>${l.level_index}</div><div class="stars">${l.stars ? stars : (lock ? "🔒" : "")}</div></div>`;
      });
      mapHtml += `<div class="planet-card" style="background:linear-gradient(135deg, ${pm.theme}, ${shade(pm.theme, -30)})" data-planet="${pm.id}">
        <h3>${pm.name} · ${pm.level}</h3><div class="desc">${pm.desc}</div>
        <div class="level-row">${nodes}</div></div>`;
    });
    mapHtml += `</div>`;

    const u = state.user;
    const expInLevel = u.exp % 200;
    // 每日任务
    const tr = await api("GET", "/api/tasks");
    const tasks = tr.data.tasks || [];
    let taskHtml = `<div class="card" style="margin-top:18px"><h3 style="margin-top:0">每日任务</h3>`;
    tasks.forEach(t => {
      taskHtml += `<div class="row-item"><div><div style="font-weight:600">${t.name}</div>
        <div style="font-size:12px;color:var(--text-2)">进度 ${t.progress}/${t.need} · 🪙${t.reward}</div></div>
        ${t.claimed ? '<span style="color:var(--c-green);font-weight:700">已领取</span>'
          : t.done ? `<button class="btn btn-green" data-claim="${t.id}">领取</button>`
            : '<span style="color:var(--disabled)">未完成</span>'}</div>`;
    });
    taskHtml += `</div>`;

    const rightHtml = `
      <div class="profile-card">
        <div class="avatar">${u.name[0]}</div>
        <h2 style="margin:6px 0 2px">${u.name}</h2>
        <div style="color:var(--text-2);font-size:14px">等级 ${u.level} · ${expInLevel}/200 EXP</div>
        <div class="exp-bar"><i style="width:${(expInLevel / 200 * 100)}%"></i></div>
        <div style="display:flex;justify-content:space-around;margin-top:14px;font-size:14px">
          <div>🪙 ${u.coins}</div><div>⏱️ ${u.today_minutes}分钟</div>
        </div>
      </div>
      <div class="func-grid">
        <button class="func-card" id="fAdventure"><div class="emoji">🚀</div><div class="lbl">冒险闯关</div></button>
        <button class="func-card" id="fGames"><div class="emoji">🎮</div><div class="lbl">游戏中心</div></button>
        <button class="func-card" id="fAch"><div class="emoji">🏅</div><div class="lbl">成就徽章</div></button>
        <button class="func-card" id="fParent"><div class="emoji">👨‍👩‍👦</div><div class="lbl">家长中心</div></button>
        <button class="func-card" id="fStats"><div class="emoji">📊</div><div class="lbl">学习报告</div></button>
        <button class="func-card" id="fSettings"><div class="emoji">⚙️</div><div class="lbl">设置</div></button>
      </div>
      ${taskHtml}
      <button class="btn btn-ghost btn-block" id="fSwitch" style="margin-top:14px">切换账号</button>`;

    view.innerHTML = `<div class="home">
      <div class="home-left">${mapHtml}</div>
      <div class="home-right">${rightHtml}</div></div>`;

    // 事件
    view.querySelectorAll(".level-node").forEach(n => n.onclick = () => {
      const id = +n.dataset.id;
      const lv = state.levels.find(x => x.id === id);
      if (!lv.unlocked) { toast("先通关前面的关卡解锁哦～"); return; }
      Sound.click(); goLevel(lv);
    });
    $("#fAdventure").onclick = () => { Sound.click(); view.querySelector(".home-left").scrollTo({ top: 0, behavior: "smooth" }); };
    $("#fGames").onclick = () => { Sound.click(); goGames(); };
    $("#fAch").onclick = () => { Sound.click(); goAchievements(); };
    $("#fParent").onclick = () => { Sound.click(); goParent(); };
    $("#fStats").onclick = () => { Sound.click(); goStats(); };
    $("#fSettings").onclick = () => { Sound.click(); goSettings(); };
    $("#fSwitch").onclick = () => { api("POST", "/api/user/logout"); state.user = null; goProfiles(); };
    view.querySelectorAll("[data-claim]").forEach(b => b.onclick = async () => {
      const r = await api("POST", "/api/task/claim", { task_id: b.dataset.claim });
      if (r.ok) { state.user = r.data.user; updateCoins(); toast("领取 +" + r.data.coins + " 🪙"); renderHome(); }
    });
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // 把后端 difficulty 字段（"L1"~"L5" 字符串）转成 1~5 的数字，供游戏速度/难度计算使用
  function numDiff(d) {
    const n = parseInt(String(d == null ? "L1" : d).replace(/\D/g, ""), 10);
    return Math.min(5, Math.max(1, isNaN(n) ? 1 : n));
  }

  // ---------- 冒险闯关 ----------
  function goLevel(lv) {
    closeAchPop();
    if (!checkDailyLimit()) return;
    currentScreen = "play";
    setTop(lv.name, true, () => { if (engine) { engine.destroy(); engine = null; } activePractice = false; goHome(); });
    showAssistant(false);
    renderLevel(lv);
  }
  function renderLevel(lv) {
    practiceSeconds = 0; activePractice = true;
    const hint = state.settings && state.settings.fingering_hint;
    view.innerHTML = `<div class="play-wrap">
      <div class="play-main">
        <div class="play-hud">
          <div class="hud-chip">🎯 <b id="pHudLevel">${lv.name}</b></div>
          <div class="hud-chip">⏱️ <b id="pHudTime">0:00</b></div>
          <div class="hud-chip">⚡ <b id="pHudWpm">0</b> WPM</div>
          <div class="hud-chip">🎯 连击 <b id="pHudCombo">0</b></div>
        </div>
        <div class="word-cards" id="wordCards"></div>
        <div class="typing-area" id="typeArea" style="font-size:${state.settings && state.settings.font_scale ? 28 * state.settings.font_scale : 30}px"></div>
        <div style="margin-top:12px;color:var(--text-2);font-size:13px">提示：看着上方汉字，按拼音字母敲出对应键；错误不会扣分，重试即可。</div>
      </div>
      <div class="play-side">
        <div class="kbd-head"><h3 style="margin-top:0">指法键盘</h3>
          <button type="button" class="caps-btn" onclick="Keyboard.toggleCaps();document.querySelectorAll('.caps-btn').forEach(b=>b.classList.toggle('active',Keyboard.isCaps()))">A a 大写</button>
        </div>
        <div id="kbdBox"></div>
        <div class="finger-legend">${Keyboard.legend()}</div>
      </div></div>`;
    const area = $("#typeArea");
    const kbd = $("#kbdBox");
    // 汉字词卡对照（拼音 + 汉字），帮助孩子边打边认
    const cardBox = $("#wordCards");
    if (lv.cards && lv.cards.length) {
      cardBox.innerHTML = lv.cards.map(c => `<span class="word-card"><b>${c.hz}</b><i>${c.tone}</i></span>`).join("");
    }
    let elapsed = 0, combo = 0, maxCombo = 0, correct = 0, errors = 0;
    const tTime = $("#pHudTime"), tWpm = $("#pHudWpm"), tCombo = $("#pHudCombo");
    engine = Engine.start({
      text: lv.text, rules: lv.rules, areaEl: area, keyboardEl: kbd, hintEnabled: !!hint,
      onTick: (st) => {
        elapsed = st.elapsed;
        tTime.textContent = fmtTime(st.elapsed);
        const wpm = st.elapsed > 0 ? Math.round((st.correct / 5) / (st.elapsed / 60)) : 0;
        tWpm.textContent = wpm; tCombo.textContent = st.combo;
      },
      onSpacePause: () => togglePause(),
      onProgress: (st) => { tCombo.textContent = st.combo; },
      onComplete: async (stats) => {
        activePractice = false;
        // 累计 today_minutes
        Sound.win();
        const r = await api("POST", "/api/level/complete", {
          level_id: lv.id, correct_chars: stats.correct_chars, target_chars: stats.target_chars,
          duration_sec: stats.duration_sec, max_combo: stats.max_combo, errors: stats.errors, weak_keys: stats.weak_keys,
        });
        if (r.ok) {
          state.user = r.data.user; updateCoins();
          if (r.data.newly_achievements && r.data.newly_achievements.length) celebrate(r.data.newly_achievements);
          await loadAll();
          goResult(lv, r.data);
        }
      },
    });
    // 暂停遮罩按钮
    $("#btnResume").onclick = () => togglePause();
  }
  function togglePause() {
    if (!engine) return;
    if (engine.isPaused()) { engine.resume(); $("#pauseLock").classList.remove("active"); activePractice = true; }
    else { engine.pause(); $("#pauseLock").classList.add("active"); activePractice = false; }
  }

  function fmtTime(s) {
    s = Math.max(0, Math.ceil(s));
    const m = Math.floor(s / 60), ss = s % 60;
    return `${m}:${ss.toString().padStart(2, "0")}`;
  }

  // ---------- 结算 ----------
  function goResult(lv, data) {
    closeAchPop();
    currentScreen = "result";
    setTop("闯关结算", true, goHome);
    showAssistant(true);
    const starStr = "★".repeat(data.stars) + "☆".repeat(3 - data.stars);
    const weak = (data.weak_keys || []).slice(0, 3);
    const weakHtml = weak.length ? weak.map(k => `<div class="weak-key">${k === " " ? "空格" : k}</div>`).join("") : `<div class="weak-key">暂无</div>`;
    const hasNext = data.has_next;
    const nextLv = state.levels.find(x => x.id === lv.id + 1 && x.unlocked);
    view.innerHTML = `<div class="result">
      <div style="font-size:18px;color:var(--text-2)">${lv.name} 完成！</div>
      <div class="stars-big" style="color:#FFD60A">${starStr}</div>
      <div class="stat-grid">
        <div class="stat-box"><div class="v">${data.wpm}</div><div class="k">打字速度 WPM</div></div>
        <div class="stat-box"><div class="v">${data.accuracy}%</div><div class="k">准确率</div></div>
        <div class="stat-box"><div class="v">${data.max_combo}</div><div class="k">最高连击</div></div>
        <div class="stat-box"><div class="v" style="color:var(--c-orange)">+${data.coins}</div><div class="k">星币奖励</div></div>
      </div>
      <div style="color:var(--text-2);font-size:14px;margin-bottom:6px">薄弱键位提示</div>
      <div class="weak-keys">${weakHtml}</div>
      <div class="result-actions">
        <button class="btn btn-ghost" id="rReplay">重玩 (Tab)</button>
        ${nextLv ? `<button class="btn btn-primary" id="rNext">下一关 ▶</button>` : ""}
        <button class="btn btn-orange" id="rHome">返回地图</button>
      </div></div>`;
    $("#rReplay").onclick = () => goLevel(lv);
    $("#rHome").onclick = () => goHome();
    const nb = $("#rNext"); if (nb) nb.onclick = () => goLevel(nextLv);
    const tabHandler = (e) => {
      if (e.key === "Tab" && currentScreen === "result") { e.preventDefault(); document.removeEventListener("keydown", tabHandler); goLevel(lv); }
    };
    document.addEventListener("keydown", tabHandler);
  }

  // ---------- 游戏中心 ----------
  function goGames() {
    closeAchPop();
    currentScreen = "games";
    setTop("游戏中心", true, goHome);
    showAssistant(true);
    const tiles = [
      { id: "letter_rain", name: "字母雨", desc: "字母落下，按对应键消除（60秒）", bg: "linear-gradient(135deg,#34C759,#30B0C7)", emoji: "🌧️", diff: state.user.difficulty },
      { id: "typing_run", name: "打字跑酷", desc: "输入单词，带角色奔跑闯关（3分钟）", bg: "linear-gradient(135deg,#FF9500,#FFCC00)", emoji: "🏃" },
      { id: "whack", name: "打地鼠", desc: "快速输入字母击中地鼠（90秒）", bg: "linear-gradient(135deg,#FF3B30,#FF9500)", emoji: "🔨" },
    { id: "battle", name: "双人对战", desc: "轮换打字，3局2胜比拼", bg: "linear-gradient(135deg,#5856D6,#AF52DE)", emoji: "⚔️" },
    { id: "card", name: "送贺卡", desc: "10 关闯关送贺卡：从打 1 个字母到完整拼音，逐关投到远方", bg: "linear-gradient(135deg,#FF2D55,#FF9500)", emoji: "💌" },
  ];
    let html = `<div class="games-grid">`;
    tiles.forEach(t => {
      const locked = (t.id === "letter_rain" || t.id === "typing_run") && numDiff(state.user.difficulty) < 1;
      html += `<div class="game-tile" data-g="${t.id}" style="background:${t.bg}">
        <div class="big">${t.emoji}</div><h3>${t.name}</h3><p>${t.desc}</p></div>`;
    });
    html += `</div>`;
    view.innerHTML = html;
    view.querySelectorAll(".game-tile").forEach(t => t.onclick = () => {
      if (!checkDailyLimit()) return;
      Sound.click();
      startGame(t.dataset.g);
    });
  }
  function startGame(id) {
    closeAchPop();
    currentScreen = "game";
    practiceSeconds = 0; activePractice = true;
    const diff = numDiff(state.user.difficulty);
    showAssistant(false);
    const onComplete = async (res) => {
      activePractice = false;
      const r = await api("POST", "/api/game/complete", { game: res.game, score: res.score, minutes: res.minutes });
      if (r.ok) {
        state.user = r.data.user; updateCoins();
        if (r.data.newly_achievements && r.data.newly_achievements.length) celebrate(r.data.newly_achievements);
        toast("获得 +" + r.data.coins + " 🪙");
      }
      setTimeout(goGames, 700);
    };
    const onExit = () => { activePractice = false; if (opts._cleanup) opts._cleanup(); goGames(); };
    const opts = { onComplete, onExit };
    setTop("游戏中", true, () => { activePractice = false; if (opts._cleanup) opts._cleanup(); goGames(); });
    if (id === "letter_rain") Games.letterRain(view, diff, opts);
    else if (id === "typing_run") Games.typingRun(view, diff, opts);
    else if (id === "whack") Games.whack(view, diff, opts);
    else if (id === "battle") Games.battle(view, diff, opts);
    else if (id === "card") Games.card(view, diff, opts);
  }

  // ---------- 成就 ----------
  async function goAchievements() {
    currentScreen = "ach";
    setTop("成就徽章", true, goHome);
    showAssistant(true);
    const r = await api("GET", "/api/achievements");
    const list = r.data.achievements || [];
    let html = `<div class="safe"><h2 style="text-align:center">已解锁 ${r.data.count}/${list.length}</h2><div class="ach-grid">`;
    list.forEach(a => {
      html += `<div class="ach ${a.unlocked ? "unlocked" : ""}"><div class="ico">${a.icon}</div><div class="nm">${a.name}</div><div class="ds">${a.desc}</div></div>`;
    });
    html += `</div></div>`;
    view.innerHTML = html;
  }

  // ---------- 家长中心 ----------
  function goParent() {
    currentScreen = "parent";
    setTop("家长中心", true, goHome);
    showAssistant(false);
    askParentChallenge();
  }
  function askParentChallenge() {
    api("GET", "/api/parent/challenge").then(r => {
      const { a, b } = r.data;
      openModal(`<h2>家长验证</h2><p style="color:var(--text-2)">为防止小朋友误操作，请家长计算：</p>
        <div style="font-size:30px;font-weight:800;text-align:center;margin:14px 0">${a} + ${b} = ?</div>
        <input class="input" id="pAns" type="number" placeholder="请输入答案" style="text-align:center;font-size:20px">
        <button class="btn btn-primary btn-block btn-lg" id="pVerify" style="margin-top:14px">验证进入</button>
        <button class="btn btn-ghost btn-block" id="pCancel" style="margin-top:10px">取消</button>`);
      $("#pAns").focus();
      $("#pVerify").onclick = verifyParent;
      $("#pAns").onkeydown = e => { if (e.key === "Enter") verifyParent(); };
      $("#pCancel").onclick = () => { closeModal(); goHome(); };
    });
  }
  async function verifyParent() {
    const ans = +$("#pAns").value;
    const r = await api("POST", "/api/parent/verify", { answer: ans });
    if (r.ok) { closeModal(); renderParentPanel(); }
    else { toast("答案不正确，请重试"); }
  }
  async function renderParentPanel() {
    const r = await api("GET", "/api/parent");
    const p = r.data.parent;
    const weekly = await (await api("GET", "/api/report/weekly")).data.report;
    view.innerHTML = `<div class="safe" style="max-width:560px;margin:0 auto">
      <div class="card">
        <h2 style="margin-top:0">⏱️ 每日练习时长</h2>
        <p style="color:var(--text-2)">设置后，到达时长将锁定练习（0 = 不限制）。当前：${p.daily_limit} 分钟</p>
        <input type="range" min="0" max="120" step="15" value="${p.daily_limit}" id="pLimit" class="slider">
        <div style="text-align:center;font-weight:700;margin-top:6px" id="pLimitV">${p.daily_limit} 分钟</div>
      </div>
      <div class="card" style="margin-top:14px">
        <div class="row-item"><div><b>护眼提醒</b><br><span style="color:var(--text-2);font-size:13px">连续练习 15 分钟自动休息 1 分钟</span></div>
          <div class="switch ${p.eye_rest ? "on" : ""}" id="pEye"></div></div>
        <div class="row-item"><div><b>纯净模式</b><br><span style="color:var(--text-2);font-size:13px">隐藏社交与排行榜等干扰</span></div>
          <div class="switch ${p.pure_mode ? "on" : ""}" id="pPure"></div></div>
      </div>
      <div class="card" style="margin-top:14px"><h3 style="margin-top:0">📝 每周学习周报</h3><p style="white-space:pre-line;line-height:1.6">${weekly}</p></div>
      <div class="card" style="margin-top:14px;border:1px solid rgba(255,59,48,0.3)">
        <h3 style="margin-top:0;color:var(--error)">⚠️ 危险操作</h3>
        <p style="color:var(--text-2);font-size:14px">重置将清空该账号全部练习进度与星币，不可恢复。</p>
        <button class="btn" style="background:var(--error);color:#fff" id="pReset">重置练习进度</button>
      </div>
      <button class="btn btn-ghost btn-block" id="pBack" style="margin-top:14px">返回</button>
    </div>`;
    $("#pLimit").oninput = () => $("#pLimitV").textContent = $("#pLimit").value + " 分钟";
    $("#pLimit").onchange = saveParent;
    $("#pEye").onclick = () => { $("#pEye").classList.toggle("on"); saveParent(); };
    $("#pPure").onclick = () => { $("#pPure").classList.toggle("on"); saveParent(); };
    $("#pReset").onclick = async () => {
      openModal(`<h2>确认重置？</h2><p style="color:var(--text-2)">将清空全部进度、星币、成就，且不可恢复。需要再次家长验证。</p>
        <button class="btn" style="background:var(--error);color:#fff" id="pResetOk">确认重置</button>
        <button class="btn btn-ghost btn-block" id="pResetCancel" style="margin-top:10px">取消</button>`);
      $("#pResetCancel").onclick = closeModal;
      $("#pResetOk").onclick = async () => {
        const rr = await api("POST", "/api/parent/reset");
        if (rr.ok) { closeModal(); state.user = rr.data.user; updateCoins(); toast("已重置"); renderParentPanel(); }
      };
    };
    $("#pBack").onclick = goHome;
  }
  async function saveParent() {
    const limit = +$("#pLimit").value;
    const eye = $("#pEye").classList.contains("on") ? 1 : 0;
    const pure = $("#pPure").classList.contains("on") ? 1 : 0;
    await api("POST", "/api/parent", { daily_limit: limit, eye_rest: eye, pure_mode: pure });
    // 同步本地
    const r = await api("GET", "/api/parent"); if (r.ok) state.parent = r.data.parent;
    toast("已保存");
  }

  // ---------- 设置 ----------
  async function goSettings() {
    currentScreen = "settings";
    setTop("设置", true, goHome);
    showAssistant(true);
    if (!state.settings) await loadAll();
    const s = state.settings;
    view.innerHTML = `<div class="safe" style="max-width:560px;margin:0 auto">
      <div class="card">
        <h3 style="margin-top:0">🎨 显示</h3>
        <div class="row-item"><div>字体大小</div><input type="range" min="0.8" max="1.6" step="0.1" value="${s.font_scale}" id="sFont" class="slider" style="width:160px"></div>
        <div class="row-item"><div>指法键盘提示</div><div class="switch ${s.fingering_hint ? "on" : ""}" id="sHint"></div></div>
        <div class="row-item"><div>极简动画（低配设备）</div><div class="switch ${s.simple_anim ? "on" : ""}" id="sAnim"></div></div>
      </div>
      <div class="card" style="margin-top:14px">
        <h3 style="margin-top:0">🔊 音效</h3>
        <div class="row-item"><div>总音量</div><input type="range" min="0" max="100" value="${s.volume}" id="sVol" class="slider" style="width:160px"></div>
        <div class="row-item"><div>按键音</div><div class="switch ${s.sound_key ? "on" : ""}" id="sKey"></div></div>
        <div class="row-item"><div>提示音</div><div class="switch ${s.sound_tip ? "on" : ""}" id="sTip"></div></div>
        <div class="row-item"><div>背景音乐</div><div class="switch ${s.sound_bg ? "on" : ""}" id="sBg"></div></div>
      </div>
      <div class="card" style="margin-top:14px">
        <h3 style="margin-top:0">💾 数据管理</h3>
        <p style="color:var(--text-2);font-size:14px;margin:0 0 10px">进度自动保存在本地，刷新或换设备登录不丢失。</p>
        <button class="btn btn-ghost btn-block" id="sReset">重置练习进度（需家长验证）</button>
      </div>
      <button class="btn btn-ghost btn-block" id="sBack" style="margin-top:14px">返回</button>
    </div>`;
    const save = async () => {
      const body = {
        font_scale: +$("#sFont").value, fingering_hint: $("#sHint").classList.contains("on") ? 1 : 0,
        simple_anim: $("#sAnim").classList.contains("on") ? 1 : 0, volume: +$("#sVol").value,
        sound_key: $("#sKey").classList.contains("on") ? 1 : 0, sound_tip: $("#sTip").classList.contains("on") ? 1 : 0,
        sound_bg: $("#sBg").classList.contains("on") ? 1 : 0,
      };
      const r = await api("POST", "/api/settings", body);
      if (r.ok) { state.settings = r.data.settings; applySettings(); }
    };
    ["sFont", "sVol"].forEach(id => $("#" + id).onchange = save);
    ["sHint", "sAnim", "sKey", "sTip", "sBg"].forEach(id => $("#" + id).onclick = () => { $("#" + id).classList.toggle("on"); save(); });
    $("#sReset").onclick = () => { closeModal(); goParent(); };
    $("#sBack").onclick = goHome;
  }

  // ---------- 学习报告 ----------
  async function goStats() {
    currentScreen = "stats";
    setTop("学习报告", true, goHome);
    showAssistant(true);
    const r = await api("GET", "/api/stats");
    const d = r.data;
    const sm = d.summary;
    const maxMin = Math.max(1, ...d.trend7.map(t => t.minutes));
    const bars = d.trend7.map(t => `<div class="bar" style="height:${(t.minutes / maxMin * 100)}%" title="${t.day.slice(5)}: ${t.minutes}分钟"><span>${t.day.slice(5)}</span></div>`).join("");
    // 热力图：用键盘字母 A-Z 布局展示错误次数
    const heat = {}; d.heatmap.forEach(h => heat[h.k] = h.mistakes);
    const kbRows = [
      ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
      ["a", "s", "d", "f", "g", "h", "j", "k", "l", ";"],
      ["z", "x", "c", "v", "b", "n", "m", ",", ".", "/"],
    ];
    let heatHtml = "";
    kbRows.forEach(row => {
      row.forEach(c => {
        const m = heat[c] || 0;
        heatHtml += `<div class="heat-cell ${m > 0 ? "hot" : ""}" title="${c}: ${m}次错误">${c === " " ? "␣" : c}</div>`;
      });
    });
    const sugg = d.suggestions.map(s => `<li style="margin-bottom:8px">${s}</li>`).join("");
    view.innerHTML = `<div class="safe" style="max-width:720px;margin:0 auto">
      <div class="stat-grid" style="grid-template-columns:repeat(4,1fr)">
        <div class="stat-box"><div class="v">${sm.cleared}</div><div class="k">通关数</div></div>
        <div class="stat-box"><div class="v">${sm.avg_wpm}</div><div class="k">平均WPM</div></div>
        <div class="stat-box"><div class="v">${sm.avg_accuracy}%</div><div class="k">平均准确率</div></div>
        <div class="stat-box"><div class="v">${sm.total_time_min}</div><div class="k">总分钟</div></div>
      </div>
      <div class="chart-wrap"><h3 style="margin-top:0">近 7 天练习时长（分钟）</h3><div class="bar-chart">${bars}</div></div>
      <div class="chart-wrap"><h3 style="margin-top:0">键位错误热力图</h3><div class="heatmap" style="margin-top:12px">${heatHtml}</div>
        <p style="color:var(--text-2);font-size:13px;margin-top:10px">红色越深代表出错越多，针对性多练这些键吧！</p></div>
      <div class="chart-wrap"><h3 style="margin-top:0">练习建议</h3><ul style="line-height:1.5">${sugg}</ul></div>
      <button class="btn btn-ghost btn-block" id="stBack" style="margin-bottom:20px">返回</button>
    </div>`;
    $("#stBack").onclick = goHome;
  }

  // ---------- 成就庆祝 ----------
  function closeAchPop() { $("#achPop").classList.remove("active"); }
  function celebrate(list) {
    if (!list || !list.length) return;
    let i = 0;
    const show = () => {
      const a = list[i];
      $("#achIco").textContent = a.icon;
      $("#achNm").textContent = a.name;
      $("#achDs").textContent = a.desc;
      $("#achPop").classList.add("active");
      Sound.coin();
    };
    show();
    const ok = () => {
      i++;
      if (i < list.length) show();
      else closeAchPop();
    };
    $("#achOk").onclick = ok;
    // 点击遮罩空白处或按 Esc 也能关闭，避免弹层挡住后续操作
    $("#achPop").onclick = (e) => { if (e.target.id === "achPop") ok(); };
  }

  // ---------- 全局事件 ----------
  function globalKeys(e) {
    if (e.key === "Escape") {
      if ($("#achPop").classList.contains("active")) { closeAchPop(); return; }
      if ($("#modal").classList.contains("active")) { closeModal(); return; }
      if (onBack) onBack();
    }
    if (e.key === "F11") { /* 浏览器原生全屏 */ }
  }

  // ---------- 助手 ----------
  function initAssistant() {
    $("#assistant").onclick = () => {
      const sp = $("#speech");
      sp.textContent = ASSIST_LINES[Math.floor(Math.random() * ASSIST_LINES.length)];
      sp.style.display = "block";
      clearTimeout(sp._t); sp._t = setTimeout(() => sp.style.display = "none", 3200);
      Sound.click();
    };
  }

  // ---------- 初始化 ----------
  function init() {
    initAssistant();
    document.addEventListener("keydown", globalKeys);
    $("#btnTheme").onclick = async () => {
      const cur = document.documentElement.getAttribute("data-theme");
      const next = cur === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      await api("POST", "/api/settings", { theme: next });
      if (state.settings) state.settings.theme = next;
    };
    $("#btnBack").onclick = () => { if (onBack) onBack(); };
    $("#lockBack").onclick = () => { $("#lockScreen").classList.remove("active"); goHome(); };
    // 首次用户交互初始化音频
    document.addEventListener("pointerdown", () => Sound.init(), { once: true });
    boot();
  }

  return { init, _state: () => state };
})();

window.addEventListener("DOMContentLoaded", App.init);
