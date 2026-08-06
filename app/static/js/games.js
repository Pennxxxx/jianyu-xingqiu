/* ===== 键语星球 · 趣味游戏中心 ===== */
const Games = (() => {

  function fmtTime(s) {
    s = Math.max(0, Math.ceil(s));
    const m = Math.floor(s / 60), ss = s % 60;
    return `${m}:${ss.toString().padStart(2, "0")}`;
  }

  // 速度档位（多档，慢速特别慢）。factor 为倍率，作用于下落/出现速度。
  const SPEED_STEPS = [
    { name: "🐌 蜗牛", f: 0.22 },
    { name: "慢",      f: 0.45 },
    { name: "较慢",    f: 0.70 },
    { name: "标准",    f: 1.00 },
    { name: "快",      f: 1.40 },
    { name: "很快",    f: 1.90 },
    { name: "极速",    f: 2.60 },
  ];

  // 时长档位（秒）。各游戏 initial 指向自己的默认时长。
  const DURATION_STEPS = [
    { name: "15秒",  sec: 15 },
    { name: "30秒",  sec: 30 },
    { name: "60秒",  sec: 60 },
    { name: "90秒",  sec: 90 },
    { name: "120秒", sec: 120 },
    { name: "180秒", sec: 180 },
    { name: "300秒", sec: 300 },
  ];

  // 通用：在容器内放置 HUD + 舞台；cfg.speed / cfg.duration 可选，传入则显示对应下拉
  function scaffold(container, title, cfg) {
    cfg = cfg || {};
    const speedCfg = cfg.speed, durCfg = cfg.duration;
    const withSpeed = !!(speedCfg && speedCfg.steps && speedCfg.steps.length);
    const withDur = !!(durCfg && durCfg.steps && durCfg.steps.length);
    let speedFactor = withSpeed ? (speedCfg.steps[speedCfg.initial ?? 0]?.f ?? 1) : 1;
    let durationSec = withDur ? (durCfg.steps[durCfg.initial ?? 0]?.sec ?? 60) : 60;
    // 关键：用 position:absolute;inset:0 的 flex 列包裹，按 .view 的"已解析像素高度"铺满，
    // 不再依赖「百分比高度 vs flex 高度」解析（Safari/Firefox 下会塌成 0 高导致游戏区空白）。
    container.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;background:transparent">
        <div style="padding:14px 24px;display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          <div class="hud-chip">⏱️ <b id="gTime">0:00</b></div>
          <div class="hud-chip">⭐ 得分 <b id="gScore">0</b></div>
          <div class="hud-chip" id="gExtra"></div>
          ${withSpeed ? `<div class="hud-chip speed-chip"><span style="opacity:.75">⚡ 速度</span><select id="gSpeed" class="speed-select">${speedCfg.steps.map((s,i)=>`<option value="${i}"${i===(speedCfg.initial??0)?' selected':''}>${s.name}</option>`).join('')}</select></div>` : ''}
          ${withDur ? `<div class="hud-chip speed-chip"><span style="opacity:.75">⏳ 时长</span><select id="gDur" class="speed-select">${durCfg.steps.map((s,i)=>`<option value="${i}"${i===(durCfg.initial??0)?' selected':''}>${s.name}</option>`).join('')}</select></div>` : ''}
          <div style="flex:1"></div>
          <button class="btn btn-ghost" id="gPause">暂停 (空格)</button>
          <button class="btn btn-ghost" id="gQuit">退出</button>
        </div>
        <div id="gStage" style="position:relative;flex:1 1 auto;min-height:0;margin:0 24px 24px;overflow:hidden"></div>
      </div>`;
    const stage = container.querySelector("#gStage");
    const timeEl = container.querySelector("#gTime");
    const scoreEl = container.querySelector("#gScore");
    const extraEl = container.querySelector("#gExtra");
    const pauseBtn = container.querySelector("#gPause");
    let paused = false, onPauseToggle = null;
    pauseBtn.onclick = () => { paused = !paused; pauseBtn.textContent = paused ? "继续 (空格)" : "暂停 (空格)"; onPauseToggle && onPauseToggle(paused); };
    if (withSpeed) {
      const sel = container.querySelector("#gSpeed");
      sel.onchange = () => { speedFactor = speedCfg.steps[+sel.value].f; if (speedCfg.onchange) speedCfg.onchange(speedFactor); };
      if (speedCfg.onchange) speedCfg.onchange(speedFactor); // 同步初始倍率给游戏
    }
    if (withDur) {
      const sel = container.querySelector("#gDur");
      sel.onchange = () => { durationSec = durCfg.steps[+sel.value].sec; if (durCfg.onchange) durCfg.onchange(durationSec); };
      if (durCfg.onchange) durCfg.onchange(durationSec); // 同步初始时长给游戏
    }
    return {
      stage, timeEl, scoreEl, extraEl, pauseBtn,
      getSpeed: () => speedFactor,
      getDuration: () => durationSec,
      setScore: v => scoreEl.textContent = v,
      setTime: v => timeEl.textContent = fmtTime(v),
      setExtra: v => extraEl.innerHTML = v,
      isPaused: () => paused,
      setPaused: v => { paused = v; pauseBtn.textContent = v ? "继续 (空格)" : "暂停 (空格)"; },
      onPause: fn => onPauseToggle = fn,
      setTitle: () => {},
    };
  }

  // ---------- 字母雨 ----------
  function letterRain(container, difficulty, opts) {
    let speedF = 1.0, durationSec = 60, timeLeft = 60, elapsed = 0;
    const sc = scaffold(container, "字母雨", {
      speed: { steps: SPEED_STEPS, initial: 3, onchange: f => { speedF = f; } },
      duration: { steps: DURATION_STEPS, initial: 2, onchange: sec => { durationSec = sec; timeLeft = sec; } },
    });
    // 退出时彻底停止后台动画循环与键盘监听，避免僵尸循环在后台跑完触发 onComplete 把用户拽回网格
    opts._cleanup = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); };
    sc.stage.className = "rain-stage";
    const MISS_LIMIT = 3;
    let score = 0, missed = 0;
    let falling = [], raf = null, lastT = performance.now();
    let baseSpeed = (30 + difficulty * 18) * speedF; // px/s（随速度档实时变化）
    const letterPool = "asdfjklqweruiop".split("");
    sc.setTime(timeLeft);
    sc.setExtra(`漏掉 <b style="color:var(--error)">${missed}/${MISS_LIMIT}</b>`);

    function spawn() {
      const ch = letterPool[Math.floor(Math.random() * letterPool.length)];
      const w = sc.stage.clientWidth - 50;
      const x = Math.random() * Math.max(40, w);
      const el = document.createElement("div");
      el.className = "rain-letter"; el.textContent = ch;
      el.style.left = x + "px";
      sc.stage.appendChild(el);
      falling.push({ ch, x, y: -40, el, speed: baseSpeed * (0.8 + Math.random() * 0.6) });
    }
    let spawnAcc = 0, spawnInt = 0.7;
    function loop(now) {
      const dt = (now - lastT) / 1000; lastT = now;
      baseSpeed = (30 + difficulty * 18) * speedF;
      if (!sc.isPaused()) {
        elapsed += dt;
        timeLeft -= dt; sc.setTime(timeLeft);
        spawnAcc += dt;
        if (spawnAcc >= spawnInt) { spawnAcc = 0; spawn(); spawnInt = Math.max(0.5, (0.7 - difficulty * 0.06) / speedF); }
        const h = sc.stage.clientHeight;
        for (let i = falling.length - 1; i >= 0; i--) {
          const f = falling[i];
          f.y += f.speed * dt; f.el.style.top = f.y + "px";
          if (f.y > h) {
            f.el.remove(); falling.splice(i, 1); missed++;
            sc.setExtra(`漏掉 <b style="color:var(--error)">${missed}/${MISS_LIMIT}</b>`);
            Sound.error();
            if (missed >= MISS_LIMIT) return end();
          }
        }
        if (timeLeft <= 0) return end();
      }
      raf = requestAnimationFrame(loop);
    }
    function keyHandler(e) {
      if (e.key === " ") { e.preventDefault(); sc.pauseBtn.click(); return; }
      if (sc.isPaused()) return;
      const k = e.key.toLowerCase();
      if (k.length !== 1) return;
      // 命中最低的那个匹配字母
      let best = -1, by = -1;
      falling.forEach((f, i) => { if (f.ch === k && f.y > by) { by = f.y; best = i; } });
      if (best >= 0) {
        const f = falling[best]; f.el.remove(); falling.splice(best, 1);
        score += 10; sc.setScore(score); Sound.correct(); Keyboard.highlight(k, true); setTimeout(() => Keyboard.highlight(k, false), 120);
      } else { Sound.key(); }
    }
    function end() {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", keyHandler);
      opts.onComplete({ score, minutes: elapsed / 60, game: "letter_rain" });
    }
    sc.onPause(() => {});
    container.querySelector("#gQuit").onclick = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); opts.onExit(); };
    document.addEventListener("keydown", keyHandler);
    sc.setPaused(false);
    raf = requestAnimationFrame(loop);
  }

  // ---------- 打字跑酷 ----------
  // 打字跑酷词库（中文拼音，逐字母敲拼音，汉字作对照提示），适合小学生
  const RUN_WORDS = [
    { hz: "爸爸", py: "baba" }, { hz: "妈妈", py: "mama" },
    { hz: "哥哥", py: "gege" }, { hz: "弟弟", py: "didi" },
    { hz: "姐姐", py: "jiejie" }, { hz: "妹妹", py: "meimei" },
    { hz: "小猫", py: "xiaomao" }, { hz: "小狗", py: "xiaogou" },
    { hz: "小鱼", py: "xiaoyu" }, { hz: "太阳", py: "taiyang" },
    { hz: "月亮", py: "yueliang" }, { hz: "星星", py: "xingxing" },
    { hz: "苹果", py: "pingguo" }, { hz: "西瓜", py: "xigua" },
    { hz: "学校", py: "xuexiao" }, { hz: "老师", py: "laoshi" },
    { hz: "朋友", py: "pengyou" }, { hz: "火车", py: "huoche" },
    { hz: "飞机", py: "feiji" }, { hz: "兔子", py: "tuzi" },
    { hz: "红花", py: "honghua" }, { hz: "白云", py: "baiyun" },
    { hz: "彩虹", py: "caihong" }, { hz: "春风", py: "chunfeng" },
  ];
  function typingRun(container, difficulty, opts) {
    let durationSec = 180, timeLeft = 180, elapsed = 0;
    const sc = scaffold(container, "打字跑酷", {
      duration: { steps: DURATION_STEPS, initial: 5, onchange: sec => { durationSec = sec; timeLeft = sec; } },
    });
    opts._cleanup = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); };
    sc.stage.className = "run-stage";
    let distance = 0, score = 0, speed = 100; // speed px/s baseline
    let word = "", wordHz = "", typed = 0, raf = null, lastT = performance.now();
    sc.setTime(timeLeft);
    const wordEl = document.createElement("div"); wordEl.className = "run-word"; sc.stage.appendChild(wordEl);
    const runner = document.createElement("div"); runner.className = "runner"; runner.textContent = "🏃"; sc.stage.appendChild(runner);
    function nextWord() {
      const w = RUN_WORDS[Math.floor(Math.random() * RUN_WORDS.length)];
      word = w.py; wordHz = w.hz; typed = 0; renderWord();
    }
    function renderWord() {
      wordEl.innerHTML = `<div class="run-hz">${wordHz}</div><div class="run-py">${Array.from(word).map((c, i) =>
        `<span style="color:${i < typed ? 'var(--c-green)' : 'rgba(255,255,255,.85)'}">${c}</span>`).join("")}</div>`;
    }
    nextWord();
    function loop(now) {
      const dt = (now - lastT) / 1000; lastT = now;
      if (!sc.isPaused()) {
        elapsed += dt;
        timeLeft -= dt; sc.setTime(timeLeft);
        distance += speed * dt * (0.4 + 0.6 * (typed / word.length || 0.3));
        score = Math.floor(distance / 10); sc.setScore(score);
        runner.style.left = Math.min(sc.stage.clientWidth - 80, 40 + (distance % (sc.stage.clientWidth - 120))) + "px";
        if (timeLeft <= 0) return end();
      }
      raf = requestAnimationFrame(loop);
    }
    function keyHandler(e) {
      if (e.key === " ") { e.preventDefault(); sc.pauseBtn.click(); return; }
      if (sc.isPaused()) return;
      if (e.key === "Backspace") { e.preventDefault(); return; }
      const k = e.key.toLowerCase();
      if (k.length !== 1) return;
      e.preventDefault();
      if (k === word[typed]) {
        typed++; Sound.correct(); renderWord();
        Keyboard.highlight(k, true); setTimeout(() => Keyboard.highlight(k, false), 120);
        if (typed >= word.length) { distance += 40; speed = Math.min(220, speed + 6); nextWord(); }
      } else {
        Sound.error(); speed = Math.max(50, speed - 12);
      }
    }
    function end() {
      cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler);
      opts.onComplete({ score, minutes: elapsed / 60, game: "typing_run" });
    }
    sc.onPause(() => {});
    container.querySelector("#gQuit").onclick = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); opts.onExit(); };
    document.addEventListener("keydown", keyHandler);
    raf = requestAnimationFrame(loop);
  }

  // ---------- 打地鼠 ----------
  function whack(container, difficulty, opts) {
    let speedF = 1.0, durationSec = 90, timeLeft = 90, elapsed = 0;
    const sc = scaffold(container, "打地鼠", {
      speed: { steps: SPEED_STEPS, initial: 3, onchange: f => { speedF = f; } },
      duration: { steps: DURATION_STEPS, initial: 3, onchange: sec => { durationSec = sec; timeLeft = sec; } },
    });
    opts._cleanup = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); };
    sc.stage.className = "mole-stage";
    let score = 0, hits = 0, shots = 0;
    let raf = null, lastT = performance.now();
    const holes = [];
    const pool = "asdfjklqweiop".split("");
    sc.setTime(timeLeft);
    for (let i = 0; i < 9; i++) {
      const h = document.createElement("div"); h.className = "mole-hole";
      h.dataset.idx = i; sc.stage.appendChild(h); holes.push(h);
    }
    // visibleMs 在 pop() 内按速度档实时计算（见下）
    let active = {}; // idx -> {char, timer}
    function pop() {
      const free = [];
      for (let i = 0; i < 9; i++) if (!active[i]) free.push(i);
      if (!free.length) return;
      const idx = free[Math.floor(Math.random() * free.length)];
      const ch = pool[Math.floor(Math.random() * pool.length)];
      holes[idx].innerHTML = `<div class="mole">${ch}</div>`;
      active[idx] = ch;
      const visibleMs = Math.max(550, (1300 - difficulty * 160) / sc.getSpeed());
      const t = setTimeout(() => {
        if (active[idx] === ch) { holes[idx].innerHTML = ""; delete active[idx]; }
      }, visibleMs);
      active[idx + "_t"] = t;
    }
    function hit(idx) {
      const ch = active[idx];
      if (!ch) return;
      clearTimeout(active[idx + "_t"]);
      holes[idx].innerHTML = `<div class="mole" style="color:var(--c-green)">✔</div>`;
      delete active[idx];
      hits++; score += 10; sc.setScore(score); Sound.correct();
      setTimeout(() => { if (!active[idx]) holes[idx].innerHTML = ""; }, 200);
    }
    holes.forEach((h, i) => h.onclick = () => { if (!sc.isPaused()) { shots++; hit(i); } });
    let popAcc = 0;
    function loop(now) {
      const dt = (now - lastT) / 1000; lastT = now;
      if (!sc.isPaused()) {
        elapsed += dt;
        timeLeft -= dt; sc.setTime(timeLeft);
        popAcc += dt;
        const popInt = 0.45 / sc.getSpeed();
        if (popAcc >= popInt) { popAcc = 0; pop(); if (difficulty >= 2 && Math.random() < 0.5) pop(); }
        sc.setExtra(`击中 <b>${hits}</b>`);
        if (timeLeft <= 0) return end();
      }
      raf = requestAnimationFrame(loop);
    }
    function keyHandler(e) {
      if (e.key === " ") { e.preventDefault(); sc.pauseBtn.click(); return; }
      if (sc.isPaused()) return;
      const k = e.key.toLowerCase();
      if (k.length !== 1) return;
      // 击中最先出现的匹配地鼠
      for (let i = 0; i < 9; i++) if (active[i] === k) { shots++; hit(i); return; }
      Sound.key();
    }
    function end() {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", keyHandler);
      const accuracy = shots ? Math.round(hits / shots * 100) : 100;
      opts.onComplete({ score, minutes: elapsed / 60, game: "whack", accuracy });
    }
    sc.onPause(() => {});
    container.querySelector("#gQuit").onclick = () => { cancelAnimationFrame(raf); document.removeEventListener("keydown", keyHandler); opts.onExit(); };
    document.addEventListener("keydown", keyHandler);
    raf = requestAnimationFrame(loop);
  }

  // ---------- 本地双人对战（轮换制，3局2胜）----------
  function battle(container, difficulty, opts) {
    // 双人对战词库（中文拼音短句，汉字作对照），适合小学生
    const BATTLE_ROUNDS = [
      { hz: "我爱妈妈", py: "wo ai ma ma", tone: "wǒ ài mā ma" },
      { hz: "我们上学去", py: "wo men shang xue qu", tone: "wǒ men shàng xué qù" },
      { hz: "春天来了", py: "chun tian lai le", tone: "chūn tiān lái le" },
      { hz: "小鸟在天上飞", py: "xiao niao zai tian shang fei", tone: "xiǎo niǎo zài tiān shàng fēi" },
      { hz: "月亮像小船", py: "yue liang xiang xiao chuan", tone: "yuè liang xiàng xiǎo chuán" },
      { hz: "星星眨眼睛", py: "xing xing zha yan jing", tone: "xīng xing zhǎ yǎn jing" },
    ];
    let round = 1, p1Wins = 0, p2Wins = 0;
    let activeKey = null;
    const cleanup = () => { if (activeKey) { document.removeEventListener("keydown", activeKey); activeKey = null; } };
    opts._cleanup = cleanup;
    function roundText() { return BATTLE_ROUNDS[(round - 1) % BATTLE_ROUNDS.length]; }

    function playTurn(player, done) {
      container.innerHTML = `
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;text-align:center;overflow:auto">
          <h2>第 ${round} 局 · ${player} 出场</h2>
          <p style="color:var(--text-2)">请 ${player} 在键盘上输入下方文字，按回车开始</p>
          <div class="typing-area" id="bArea" style="margin:16px auto;max-width:680px;text-align:left"></div>
          <div class="hud-chip" style="display:inline-flex">用时 <b id="bTime">0.0s</b></div>
          <div style="margin-top:16px"><button class="btn btn-primary btn-lg" id="bStart">开始 (回车)</button></div>
        </div>`;
      const area = container.querySelector("#bArea");
      const tEl = container.querySelector("#bTime");
      const startBtn = container.querySelector("#bStart");
      const rd = roundText();
      const text = rd.py;
      const chars = Array.from(text);
      area.innerHTML = `<div class="b-hz">${rd.hz}</div><div class="b-py">${rd.tone}</div>` + chars.map(c => `<span class="ch">${c === " " ? " " : c}</span>`).join("");
      const spans = area.querySelectorAll(".ch");
      let idx = 0, errs = 0, started = false, t0 = 0, raf = null;
      function cursor() { spans.forEach(s => s.classList.remove("cur")); if (idx < spans.length) spans[idx].classList.add("cur"); }
      cursor();
      function start() {
        if (started) return; started = true; t0 = performance.now(); startBtn.style.display = "none";
        Sound.start();
        raf = setInterval(() => { tEl.textContent = ((performance.now() - t0) / 1000).toFixed(1) + "s"; }, 100);
      }
      function finish() {
        clearInterval(raf);
        cleanup();
        const dur = (performance.now() - t0) / 1000;
        const acc = Math.round((chars.length) / (chars.length + errs) * 100);
        done({ dur, acc });
      }
      function key(e) {
        if (e.key === "Enter") { e.preventDefault(); start(); return; }
        if (!started) return;
        if (e.key === "Backspace") { e.preventDefault(); if (idx < spans.length) { spans[idx].classList.remove("err"); spans[idx].classList.add("cur"); } return; }
        if (e.key.length !== 1) return; e.preventDefault();
        const exp = chars[idx];
        if (e.key.toLowerCase() === exp.toLowerCase()) {
          spans[idx].classList.remove("cur", "err"); spans[idx].classList.add("done");
          if (exp === " ") spans[idx].classList.add("auto");
          idx++; cursor(); Sound.correct();
          if (idx >= spans.length) finish();
        } else { errs++; spans[idx].classList.add("err"); Sound.error(); }
      }
      startBtn.onclick = start;
      cleanup();
      activeKey = key;
      document.addEventListener("keydown", key);
    }

    function showResult(r1, r2) {
      const p1win = (r1.acc >= 90 && (r2.acc < 90 || r1.dur < r2.dur));
      if (p1win) p1Wins++; else p2Wins++;
      const winner = p1win ? "玩家1" : "玩家2";
      const matchOver = (p1Wins === 2 || p2Wins === 2);
      container.innerHTML = `
        <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px;text-align:center;overflow:auto">
          <h2>第 ${round} 局结果</h2>
          <div class="stat-grid">
            <div class="stat-box"><div class="v">${r1.dur.toFixed(1)}s</div><div class="k">玩家1 用时</div></div>
            <div class="stat-box"><div class="v">${r2.dur.toFixed(1)}s</div><div class="k">玩家2 用时</div></div>
            <div class="stat-box"><div class="v">${r1.acc}%</div><div class="k">玩家1 准确率</div></div>
            <div class="stat-box"><div class="v">${r2.acc}%</div><div class="k">玩家2 准确率</div></div>
          </div>
          <h3 style="color:var(--c-orange)">🏆 本局胜者：${winner}</h3>
          <p style="color:var(--text-2)">总比分　玩家1 ${p1Wins} : ${p2Wins} 玩家2</p>
          <button class="btn btn-primary btn-lg" id="bNext">${matchOver ? "查看最终战报" : "下一局 (回车)"}</button>
        </div>`;
      container.querySelector("#bNext").onclick = () => {
        if (matchOver) {
          const champ = p1Wins > p2Wins ? "玩家1" : "玩家2";
          const bonus = p1Wins > p2Wins ? 50 : 30;
          opts.onComplete({ score: 100 + bonus, minutes: 1, game: "battle", winner: champ, p1Wins, p2Wins });
        } else { round++; playRound(); }
      };
    }

    function playRound() {
      playTurn("玩家1", r1 => {
        playTurn("玩家2", r2 => showResult(r1, r2));
      });
    }
    playRound();
  }

  // ---------- 送贺卡 ----------
  const CARD_BLESSINGS = [
    { zh: "生日快乐", py: "shēng rì kuài lè", target: "sheng ri kuai le" },
    { zh: "新年快乐", py: "xīn nián kuài lè", target: "xin nian kuai le" },
    { zh: "身体健康", py: "shēn tǐ jiàn kāng", target: "shen ti jian kang" },
    { zh: "学习进步", py: "xué xí jìn bù", target: "xue xi jin bu" },
    { zh: "天天开心", py: "tiān tiān kāi xīn", target: "tian tian kai xin" },
    { zh: "万事如意", py: "wàn shì rú yì", target: "wan shi ru yi" },
    { zh: "一帆风顺", py: "yī fān fēng shùn", target: "yi fan feng shun" },
    { zh: "平安喜乐", py: "píng ān xǐ lè", target: "ping an xi le" },
    { zh: "心想事成", py: "xīn xiǎng shì chéng", target: "xin xiang shi cheng" },
    { zh: "聪明伶俐", py: "cōng míng líng lì", target: "cong ming ling li" },
    // 扩展池：更多祝福语、长短不一，增强随机性与难度梯度
    { zh: "努力", py: "nǔ lì", target: "nu li" },
    { zh: "你好", py: "nǐ hǎo", target: "ni hao" },
    { zh: "早安", py: "zǎo ān", target: "zao an" },
    { zh: "晚安", py: "wǎn ān", target: "wan an" },
    { zh: "进步", py: "jìn bù", target: "jin bu" },
    { zh: "加油", py: "jiā yóu", target: "jia you" },
    { zh: "谢谢", py: "xiè xie", target: "xie xie" },
    { zh: "快乐", py: "kuài lè", target: "kuai le" },
    { zh: "好运", py: "hǎo yùn", target: "hao yun" },
    { zh: "幸福", py: "xìng fú", target: "xing fu" },
    { zh: "友谊", py: "yǒu yì", target: "you yi" },
    { zh: "美丽", py: "měi lì", target: "mei li" },
    { zh: "可爱", py: "kě ài", target: "ke ai" },
    { zh: "勇敢", py: "yǒng gǎn", target: "yong gan" },
    { zh: "健康", py: "jiàn kāng", target: "jian kang" },
    { zh: "梦想", py: "mèng xiǎng", target: "meng xiang" },
    { zh: "成功", py: "chéng gōng", target: "cheng gong" },
    { zh: "阳光", py: "yáng guāng", target: "yang guang" },
    { zh: "学业有成", py: "xué yè yǒu chéng", target: "xue ye you cheng" },
    { zh: "笑口常开", py: "xiào kǒu cháng kāi", target: "xiao kou chang kai" },
    { zh: "前程似锦", py: "qián chéng sì jǐn", target: "qian cheng si jin" },
    { zh: "龙马精神", py: "lóng mǎ jīng shén", target: "long ma jing shen" },
    { zh: "蒸蒸日上", py: "zhēng zhēng rì shàng", target: "zheng zheng ri shang" },
    { zh: "开心每一天", py: "kāi xīn měi yī tiān", target: "kai xin mei yi tian" },
  ];
  // 闯关式送贺卡：一局连续 10 关，前期只打少量字母，逐关加多，最后一关打完整拼音
  const CARD_STAGE_FRACS = [0.06, 0.18, 0.32, 0.46, 0.58, 0.70, 0.80, 0.90, 0.96, 1.0];
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function card(container, difficulty, opts) {
    // 从更大的祝福语池里随机抽 10 个，再按拼音长度从短到长排，保证难度递进且每局不同
    const picked = shuffle(CARD_BLESSINGS).slice(0, 10);
    const sorted = picked.sort(
      (a, b) => a.target.replace(/ /g, "").length - b.target.replace(/ /g, "").length
    );
    const session = sorted;
    const TOTAL = session.length;

    let activeKey = null;
    const cleanup = () => { if (activeKey) { document.removeEventListener("keydown", activeKey); activeKey = null; } };
    opts._cleanup = cleanup;

    let level = 0;
    let totalKeystrokes = 0, totalErrs = 0, totalMinutes = 0, totalScore = 0;

    function reqLenFor(i) {
      const letters = session[i].target.replace(/ /g, "");
      let req = Math.max(1, Math.round(letters.length * CARD_STAGE_FRACS[i]));
      if (i > 0) {
        const prev = Math.max(1, Math.round(session[i - 1].target.replace(/ /g, "").length * CARD_STAGE_FRACS[i - 1]));
        req = Math.max(req, prev + 1);
      }
      if (i === TOTAL - 1) req = letters.length; // 最后一关打完整拼音
      return Math.min(req, letters.length);
    }

    function startLevel() {
      const b = session[level];
      const letters = b.target.replace(/ /g, ""); // 只打字母，不打空格
      const req = reqLenFor(level);
      renderLevel(b, letters, req);
    }

    function renderLevel(b, letters, req) {
      const chars = Array.from(letters);
      container.innerHTML = `
        <div class="card-game">
          <div class="cg-main">
            <div class="cg-top">
              <div class="hud-chip">✉️ ${b.zh}</div>
              <div class="hud-chip cg-stage">第 ${level + 1} / ${TOTAL} 关</div>
              <div class="hud-chip" id="cgAcc">准确率 100%</div>
              <div style="flex:1"></div>
              <button class="btn btn-ghost" id="cgQuit">退出</button>
            </div>
            <div class="greeting-card" id="cgCard">
              <div class="gc-emoji">💌</div>
              <div class="gc-zh">${b.zh}</div>
              <div class="gc-py">${b.py}</div>
              <div class="gc-note">${level === 0
                ? "只要打出祝福拼音里的第 1 个字母，就能把这封贺卡寄出去～"
                : `按顺序打出前 ${req} 个字母（共 ${chars.length} 个）就能寄出`}</div>
            </div>
            <div class="typing-area cg-ta" id="cgTa"></div>
            <div class="cg-hint">提示：按顺序敲拼音字母；本关只需前 ${req} 个，灰色字暂不需要</div>
          </div>
          <div class="cg-side">
            <button type="button" class="caps-btn" onclick="Keyboard.toggleCaps();document.querySelectorAll('.caps-btn').forEach(b=>b.classList.toggle('active',Keyboard.isCaps()))">A a 大写</button>
            <div class="cg-kbd" id="cgKbd"></div>
            <div class="finger-legend">${Keyboard.legend()}</div>
          </div>
        </div>`;
      const ta = container.querySelector("#cgTa");
      ta.innerHTML = chars.map((c, i) => `<span class="ch${i < req ? "" : " future"}">${c}</span>`).join("");
      const spans = ta.querySelectorAll(".ch");
      let idx = 0, errs = 0, started = false, t0 = 0, done = false;

      function cursor() {
        spans.forEach(s => s.classList.remove("cur"));
        if (idx < req) spans[idx].classList.add("cur");
      }
      cursor();

      // 渲染指法键盘，并显示「下一个要敲的键」实时位置提示
      Keyboard.render(container.querySelector("#cgKbd"));
      if (idx < req) Keyboard.hint([chars[idx]]);

      function finish() {
        cleanup();
        Keyboard.clearHint();
        const minutes = started ? (performance.now() - t0) / 60000 : 0.2;
        totalMinutes += minutes;
        totalScore += Math.max(20, 60 + req * 6 - errs * 8);
        deliver(b);
      }

      function key(e) {
        if (done) return;
        if (e.key.length !== 1) {
          if (e.key === "Backspace") {
            e.preventDefault();
            if (idx > 0) { idx--; spans[idx].classList.remove("err", "done", "auto"); cursor(); Keyboard.hint([chars[idx]]); }
          }
          return;
        }
        e.preventDefault();
        if (!started) { started = true; t0 = performance.now(); Sound.start(); }
        totalKeystrokes++;
        const exp = chars[idx];
        if (e.key.toLowerCase() === exp.toLowerCase()) {
          spans[idx].classList.remove("cur", "err"); spans[idx].classList.add("done");
          idx++; cursor(); Sound.correct();
          Keyboard.highlight(e.key, true); setTimeout(() => Keyboard.highlight(e.key, false), 120);
          if (idx < req) Keyboard.hint([chars[idx]]); else Keyboard.clearHint();
          if (idx >= req && !done) { done = true; Sound.win(); finish(); }
        } else {
          errs++; totalErrs++; spans[idx].classList.add("err"); Sound.error();
          Keyboard.highlight(e.key, true); setTimeout(() => Keyboard.highlight(e.key, false), 120);
          const acc = Math.round((totalKeystrokes - totalErrs) / totalKeystrokes * 100);
          container.querySelector("#cgAcc").textContent = "准确率 " + acc + "%";
        }
      }
      container.querySelector("#cgQuit").onclick = () => { cleanup(); Keyboard.clearHint(); opts.onExit(); };
      cleanup();
      activeKey = key;
      document.addEventListener("keydown", key);
    }

    function deliver(b) {
      const last = level === TOTAL - 1;
      container.innerHTML = `
        <div class="card-game cg-deliver">
          <div class="cg-mailbox">📮</div>
          <div class="greeting-card sending" id="cgSendCard">
            <div class="gc-emoji">💌</div>
            <div class="gc-zh">${b.zh}</div>
            <div class="gc-py">${b.py}</div>
          </div>
          <div class="cg-status" id="cgStatus">✅ 第 ${level + 1} 关完成！正在投送…</div>
          <div class="cg-far" id="cgFar" style="opacity:0">🌍 已把祝福卡片投送到很远的地方！</div>
        </div>`;
      const sendCard = container.querySelector("#cgSendCard");
      requestAnimationFrame(() => { sendCard.classList.add("fly"); });
      setTimeout(() => {
        container.querySelector("#cgStatus").textContent = last ? "🏆 全部关卡完成，太棒了！" : "🚀 出发啦，飞向远方～";
        const far = container.querySelector("#cgFar");
        far.style.opacity = "1"; far.classList.add("pop");
      }, 950);
      const delay = last ? 2000 : 1500;
      setTimeout(() => {
        if (last) {
          const accFinal = totalKeystrokes ? Math.round((totalKeystrokes - totalErrs) / totalKeystrokes * 100) : 100;
          opts.onComplete({ score: totalScore, minutes: totalMinutes, game: "card", accuracy: accFinal });
        } else {
          level++;
          startLevel();
        }
      }, delay);
    }

    startLevel();
  }

  return { letterRain, typingRun, whack, battle, card };
})();
