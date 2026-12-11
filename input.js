const Input = (() => {
  const config = {
    minDb: -55,
    maxDb: -15,
    gate: 0.06,
    attack: 0.30,
    release: 0.08,
  };

  const state = { mode: "quiet", level: 0 };

  function micTarget(db) {
    const c = Math.min(1, Math.max(0, (db - config.minDb) / (config.maxDb - config.minDb)));
    return c <= config.gate ? 0 : (c - config.gate) / (1 - config.gate);
  }

  return {
    config,
    get mode() { return state.mode; },
    setMode(mode) {
      state.mode = mode;
      state.level = 0;
      Quiet.reset();
    },
    reset() {
      Quiet.reset();
      if (state.mode === "quiet") state.level = 0;
    },
    update(dt, spaceHeld) {
      dt = Math.min(dt, 0.05);
      if (state.mode === "mic" && Mic.ready) {
        Mic.update();
        const target = micTarget(Mic.db);
        const rate = target > state.level ? config.attack : config.release;
        const a = 1 - Math.pow(1 - rate, dt * 60); // basically deltatime
        state.level += (target - state.level) * a;
      } else {
        Quiet.update(dt, spaceHeld);
        state.level = Quiet.level;
      }
    },
    get level() { return state.level; },
    get dial() { return state.level * 11; },
  };
})();