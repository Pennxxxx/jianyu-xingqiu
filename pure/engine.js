/* ===== 键语星球 · 核心打字引擎 ===== */
const Engine = (() => {
  // 创建一次打字会话
  function start(opts) {
    const { text, rules, areaEl, keyboardEl, hintEnabled, onComplete, onTick, onProgress } = opts;
    const chars = Array.from(text);
    const spans = [];
    areaEl.innerHTML = "";
    chars.forEach((c, i) => {
      const s = document.createElement("span");
      s.className = "ch";
      s.textContent = c === " " ? " " : c;
      if (c === " ") s.classList.add("auto");
      areaEl.appendChild(s);
      spans.push(s);
    });

    let index = 0;
    let correct = 0;
    let errors = 0;
    let combo = 0;
    let maxCombo = 0;
    const weakCount = {};
    let paused = false;
    let finished = false;
    let startTime = null;
    let pausedAt = null;
    let activeErrors = 0; // 当前未纠正的错误态

    // 自动跳过空格（auto_space 规则）
    function skipSpaces() {
      while (index < chars.length) {
        const c = chars[index];
        if (c === " " && rules.auto_space) {
          spans[index].classList.add("done", "auto");
          index++;
        } else break;
      }
    }
    skipSpaces();

    function renderCursor() {
      spans.forEach(s => s.classList.remove("cur"));
      if (index < spans.length) spans[index].classList.add("cur");
    }
    function setInitialCursor() { renderCursor(); }

    // 实时刷新键盘「下一个要敲的键」位置提示（呼吸高亮）
    const hintOn = !!hintEnabled;
    function updateHint() {
      if (!hintOn) return;
      Keyboard.clearHint();
      if (index < chars.length) {
        const c = chars[index];
        if (c !== " ") Keyboard.hint([c]);
      }
    }

    function tick() {
      if (paused || finished || !startTime) return;
      const elapsed = (Date.now() - startTime) / 1000;
      if (onTick) onTick({ elapsed, correct, errors, combo, maxCombo });
    }
    const timer = setInterval(tick, 200);

    function requiredCount() {
      // 用户需要实际敲击的字符数（排除 auto_space 的空格）
      return chars.filter((c, i) => !(c === " " && rules.auto_space)).length;
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      if (hintOn) Keyboard.clearHint();
      const duration_sec = startTime ? (Date.now() - startTime) / 1000 : 0;
      const stats = {
        correct_chars: correct,
        errors,
        max_combo: maxCombo,
        duration_sec: Math.max(1, Math.round(duration_sec)),
        weak_keys: Object.keys(weakCount).sort((a, b) => weakCount[b] - weakCount[a]),
        target_chars: requiredCount(),
      };
      onComplete && onComplete(stats);
    }

    function handleKey(e) {
      // 暂停/完成态：仅允许空格解除暂停
      if (paused || finished) {
        if (e.key === " ") {
          const needSpace = (chars[index] === " " && !rules.auto_space);
          if (!needSpace) { e.preventDefault(); if (opts.onSpacePause) opts.onSpacePause(); }
        }
        return;
      }
      if (!startTime) { startTime = Date.now(); }
      const key = e.key;
      // 空格：需要输入空格的关卡当作字符；否则触发暂停
      if (key === " ") {
        const needSpace = (chars[index] === " " && !rules.auto_space);
        if (!needSpace) {
          e.preventDefault();
          if (opts.onSpacePause) opts.onSpacePause();
          return;
        }
        // 需要输入空格：当作普通字符处理
      }
      // 控制键
      if (key === "Backspace") {
        // 清除当前错误态，允许重输
        if (index < spans.length) {
          spans[index].classList.remove("err");
          spans[index].classList.add("cur");
        }
        e.preventDefault();
        return;
      }
      if (key.length !== 1) return; // 忽略非打印键
      e.preventDefault();

      const expected = chars[index];
      const ok = rules.case_sensitive ? (key === expected) : (key.toLowerCase() === expected.toLowerCase());
      // 虚拟键盘高亮
      Keyboard.highlight(key, true);
      setTimeout(() => Keyboard.highlight(key, false), 120);
      Sound.key();

      if (ok) {
        spans[index].classList.remove("err", "cur");
        spans[index].classList.add("done");
        if (chars[index] === " ") spans[index].classList.add("auto");
        correct++;
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        Sound.correct();
        index++;
        skipSpaces();
        renderCursor();
        updateHint();
        activeErrors = 0;
        if (onProgress) onProgress({ correct, errors, combo, maxCombo });
        if (index >= chars.length) { finish(); return; }
      } else {
        errors++;
        combo = 0;
        weakCount[expected] = (weakCount[expected] || 0) + 1;
        const s = spans[index];
        s.classList.add("err", "shake");
        setTimeout(() => s.classList.remove("shake"), 220);
        Sound.error();
        if (onProgress) onProgress({ correct, errors, combo, maxCombo });
      }
    }

    setInitialCursor();
    Keyboard.render(keyboardEl);
    updateHint();
    document.addEventListener("keydown", handleKey);

    return {
      handleKey,
      pause() { if (finished) return; paused = true; if (startTime && !pausedAt) pausedAt = Date.now(); Keyboard.clearHint(); },
      resume() {
        if (finished) return; paused = false;
        if (pausedAt) { startTime += (Date.now() - pausedAt); pausedAt = null; }
        updateHint();
      },
      destroy() { clearInterval(timer); document.removeEventListener("keydown", handleKey); Keyboard.clearHint(); },
      isPaused() { return paused; },
      isFinished() { return finished; },
      getStats() { return { correct, errors, combo, maxCombo }; },
    };
  }
  return { start };
})();
