const INTRO_SECONDS = 1.6;
const DEFAULT_GRACE = 0.6;

function createRun(stage) {
  const grace = stage.grace ?? DEFAULT_GRACE;

  const run = {
    stage,
    state: "intro",
    stateTime: 0,
    elapsed: 0,
    hold: 0,
    dip: 0,
    inBand: false,
    inGrace: false,
    resetFlash: 0,
    resets: 0,

    get progress() { return Math.min(1, run.hold / stage.hold); },
    get timeLeft() { return stage.timeLimit ? Math.max(0, stage.timeLimit - run.elapsed) : null; },

    setState(s) { run.state = s; run.stateTime = 0; },

    update(dt, dial) {
      dt = Math.min(dt, 0.05);
      run.stateTime += dt;
      run.resetFlash = Math.max(0, run.resetFlash - dt);

      if (run.state === "intro") {
        if (run.stateTime >= INTRO_SECONDS) run.setState("playing");
        return;
      }
      if (run.state !== "playing") return;

      run.elapsed += dt;

      if (stage.type !== "hold-band") {
        throw new Error("Unknown stage type: " + stage.type);
      }

      const [lo, hi] = stage.band;
      run.inBand = dial >= lo && dial <= hi;

      if (run.inBand) {
        run.hold += dt;
        run.dip = 0;
      } else {
        run.dip += dt;
        if (run.dip > grace && run.hold > 0) {
          run.hold = 0;
          run.resets++;
          run.resetFlash = 1.0;
        }
      }
      run.inGrace = !run.inBand && run.hold > 0 && run.dip <= grace;

      if (run.hold >= stage.hold) run.setState("success");
      else if (stage.timeLimit && run.elapsed >= stage.timeLimit) run.setState("fail");
    },
  };
  return run;
}