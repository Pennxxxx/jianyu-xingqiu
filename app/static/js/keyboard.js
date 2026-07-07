/* ===== 键语星球 · 虚拟键盘与十指指法 ===== */
const Keyboard = (() => {
  // 手指分区：字符 -> {finger, color}
  const F = {
    lp: ["`", "1", "q", "a", "z"],            // 左手小指
    lr: ["2", "w", "s", "x"],                  // 左手无名指
    lm: ["3", "e", "d", "c"],                  // 左手中指
    li: ["4", "5", "r", "t", "f", "g", "v", "b"], // 左手食指
    ri: ["6", "7", "y", "u", "h", "j", "n", "m"], // 右手食指
    rm: ["8", "i", "k", ","],                  // 右手中指
    rr: ["9", "o", "l", "."],                  // 右手无名指
    rp: ["0", "p", ";", "/"],                  // 右手小指
    th: [" "],                                 // 拇指（空格）
  };
  const COLOR = {
    lp: "var(--fz-l-pinky)", lr: "var(--fz-l-ring)", lm: "var(--fz-l-mid)", li: "var(--fz-l-index)",
    ri: "var(--fz-r-index)", rm: "var(--fz-r-mid)", rr: "var(--fz-r-ring)", rp: "var(--fz-r-pinky)", th: "var(--fz-thumb)",
  };
  const FINGER_NAME = {
    lp: "左手小指", lr: "左手无名指", lm: "左手中指", li: "左手食指",
    ri: "右手食指", rm: "右手中指", rr: "右手无名指", rp: "右手小指", th: "拇指",
  };
  const map = {};
  for (const f in F) for (const c of F[f]) map[c] = { finger: f, color: COLOR[f] };

  const ROWS = [
    [{ c: "`" }, { c: "1" }, { c: "2" }, { c: "3" }, { c: "4" }, { c: "5" }, { c: "6" }, { c: "7" }, { c: "8" }, { c: "9" }, { c: "0" }, { c: "-" }, { c: "=" }, { c: "Backspace", label: "⌫", cls: "wide" }],
    [{ c: "Tab", label: "Tab", cls: "wide" }, { c: "q" }, { c: "w" }, { c: "e" }, { c: "r" }, { c: "t" }, { c: "y" }, { c: "u" }, { c: "i" }, { c: "o" }, { c: "p" }, { c: "[" }, { c: "]" }, { c: "\\" }],
    [{ c: "Caps", label: "Caps", cls: "wide" }, { c: "a" }, { c: "s" }, { c: "d" }, { c: "f" }, { c: "g" }, { c: "h" }, { c: "j" }, { c: "k" }, { c: "l" }, { c: ";" }, { c: "'" }, { c: "Enter", label: "Enter", cls: "xwide" }],
    [{ c: "Shift", label: "⇧", cls: "xwide" }, { c: "z" }, { c: "x" }, { c: "c" }, { c: "v" }, { c: "b" }, { c: "n" }, { c: "m" }, { c: "," }, { c: "." }, { c: "/" }, { c: "Shift", label: "⇧", cls: "xwide" }],
    [{ c: "Ctrl", label: "Ctrl", cls: "wide" }, { c: "Alt", label: "Alt", cls: "wide" }, { c: " ", label: "", cls: "space" }, { c: "Alt", label: "Alt", cls: "wide" }, { c: "Ctrl", label: "Ctrl", cls: "wide" }],
  ];

  let elMap = {};      // normalized char -> element
  let root = null;

  function norm(c) {
    if (c === " ") return " ";
    return (c || "").toLowerCase();
  }

  function render(container) {
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "kbd";
    elMap = {};
    for (const row of ROWS) {
      const r = document.createElement("div");
      r.className = "kbd-row";
      for (const k of row) {
        const el = document.createElement("div");
        el.className = "key" + (k.cls ? " " + k.cls : "");
        const n = norm(k.c);
        if (n === "f" || n === "j") el.classList.add("bump");
        const info = map[n];
        if (info) {
          const dot = document.createElement("span");
          dot.className = "finger";
          dot.style.background = info.color;
          el.appendChild(dot);
          el.dataset.finger = info.finger;
        }
        const lab = document.createElement("span");
        if (n === "i") {
          // 用点-less 的「ı」作竖 + 自定义清晰大圆点，便于与小写 l 区分
          lab.className = "key-label key-i";
          lab.innerHTML = '<span class="i-dot"></span><span class="i-stem">ı</span>';
        } else {
          lab.className = "key-label";
          lab.textContent = k.label !== undefined ? k.label : k.c;
          if (k.c === " ") lab.textContent = "空格";
        }
        el.appendChild(lab);
        el.dataset.key = n;
        elMap[n] = el;
        r.appendChild(el);
      }
      wrap.appendChild(r);
    }
    container.appendChild(wrap);
    root = container;
  }

  function highlight(char, on) {
    const el = elMap[norm(char)];
    if (el) el.classList.toggle("active", !!on);
  }
  function hint(chars) {
    clearHint();
    (chars || []).forEach(c => { const el = elMap[norm(c)]; if (el) el.classList.add("hint"); });
  }
  function clearHint() {
    Object.values(elMap).forEach(el => el.classList.remove("hint"));
  }
  function fingerOf(char) {
    const info = map[norm(char)];
    return info ? FINGER_NAME[info.finger] : "拇指";
  }
  function legend() {
    const items = [
      ["lp", "左手小指"], ["lr", "左手无名指"], ["lm", "左手中指"], ["li", "左手食指"],
      ["ri", "右手食指"], ["rm", "右手中指"], ["rr", "右手无名指"], ["rp", "右手小指"], ["th", "拇指"],
    ];
    return items.map(([f, n]) => `<span><i style="background:${COLOR[f]}"></i>${n}</span>`).join("");
  }
  return { render, highlight, hint, clearHint, fingerOf, legend, map };
})();
