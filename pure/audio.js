/* ===== 键语星球 · 音效（Web Audio 合成，无需素材文件） ===== */
const Sound = (() => {
  let ctx = null;
  let master = null;
  let enabled = { key: true, tip: true, bg: true };
  let volume = 0.8;

  function init() {
    if (ctx) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
  }
  function resume() { if (ctx && ctx.state === "suspended") ctx.resume(); }

  function beep(freq, dur, type = "sine", gain = 0.3, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function chord(freqs, dur, type = "triangle", gain = 0.25) {
    freqs.forEach((f, i) => beep(f, dur, type, gain, i * 0.04));
  }

  return {
    init, resume,
    setVolume(v) { volume = v / 100; if (master) master.gain.value = volume; },
    setEnabled(kind, on) { if (kind in enabled) enabled[kind] = on; },
    key() { if (!enabled.key) return; init(); resume(); beep(420 + Math.random() * 40, 0.05, "square", 0.12); },
    correct() { if (!enabled.tip) return; init(); resume(); beep(880, 0.08, "sine", 0.18); },
    error() { if (!enabled.tip) return; init(); resume(); beep(200, 0.18, "sawtooth", 0.14); },
    win() { if (!enabled.tip) return; init(); resume(); chord([523, 659, 784, 1047], 0.5, "triangle", 0.22); },
    star() { if (!enabled.tip) return; init(); resume(); beep(1200, 0.12, "sine", 0.2); },
    click() { if (!enabled.key) return; init(); resume(); beep(600, 0.04, "sine", 0.1); },
    coin() { if (!enabled.tip) return; init(); resume(); chord([988, 1319], 0.25, "triangle", 0.18); },
    start() { if (!enabled.tip) return; init(); resume(); beep(660, 0.1, "sine", 0.15); },
  };
})();
