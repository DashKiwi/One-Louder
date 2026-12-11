const INTRO_SECONDS = 1.6;
const DEFAULT_GRACE = 0.6;

const mix = (a, b, t) => a + (b - a) * t;

function bandFor(stage, run) {
  switch (stage.type) {
    case "hold-band":
    case "burst":
      return stage.band;
    case "ramp": {
      const t = run.progress;
      return [mix(stage.from[0], stage.to[0], t), mix(stage.from[1], stage.to[1], t)];
    }
    case "pulse": {
      const wave = 0.5 - 0.5 * Math.cos((run.elapsed / stage.period) * Math.PI * 2);
      const c = mix(stage.center[0], stage.center[1], wave);
      return [c - stage.width / 2, c + stage.width / 2];
    }
    default:
      throw new Error("Unknown stage type: " + stage.type);
  }
}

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
    band: [0, 0],

    get progress() { return Math.min(1, run.hold / stage.hold); },
    get timeLeft() { return stage.timeLimit ? Math.max(0, stage.timeLimit - run.elapsed) : null; },

    setState(s) { run.state = s; run.stateTime = 0; },

    update(dt, dial) {
      dt = Math.min(dt, 0.05);
      run.stateTime += dt;
      run.resetFlash = Math.max(0, run.resetFlash - dt);
      run.band = bandFor(stage, run);

      if (run.state === "intro") {
        if (run.stateTime >= INTRO_SECONDS) run.setState("playing");
        return;
      }
      if (run.state !== "playing") return;

      run.elapsed += dt;

      const [lo, hi] = run.band;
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
  run.band = bandFor(stage, run);
  return run;
}