const SOUNDS_PRESENT = [
  // "stage1_approach", "stage1_during", "stage1_escape",
];
const SOUND_EXT = "ogg";
const MUSIC_PRESENT = {
  // theme: "assets/music/theme.ogg",
};

const Synth = (() => {
  let c = null;
  const bus = {};
  const plucks = new Map();
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const curve = (fn, n = 2048) => Float32Array.from({ length: n }, (_, i) => fn((i / (n - 1)) * 2 - 1));
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function gain(v, to) {
    const g = c.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  }
  function filter(type, f, q = 0.7, to) {
    const b = c.createBiquadFilter();
    b.type = type; b.frequency.value = f; b.Q.value = q;
    if (to) b.connect(to);
    return b;
  }
  function shaper(fn, to) {
    const s = c.createWaveShaper();
    s.curve = curve(fn); s.oversample = "2x";
    if (to) s.connect(to);
    return s;
  }

  function makeAmp(to, drive, level = 0.8) {
    const input = gain(1);
    const pre = gain(drive);
    const hp = filter("highpass", 90, 0.7);
    const sh = shaper((x) => Math.tanh(x * 3.2 + 0.3) - Math.tanh(0.3));
    const dc = filter("highpass", 45, 0.7);
    const low = filter("peaking", 110, 1);
    low.gain.value = 3;
    const mid = filter("peaking", 2400, 1.2);
    mid.gain.value = 5;
    const cab = filter("lowpass", 5200, 0.9);
    const out = gain(level, to);
    [input, pre, hp, sh, dc, low, mid, cab, out].reduce((a, b) => { a.connect(b); return b; });
    return { input, drive: pre.gain };
  }

  function build() {
    plucks.clear();
    bus.limiter = c.createDynamicsCompressor();
    bus.limiter.threshold.value = -9;
    bus.limiter.knee.value = 6;
    bus.limiter.ratio.value = 14;
    bus.limiter.attack.value = 0.003;
    bus.limiter.release.value = 0.12;
    bus.limiter.connect(c.destination);

    bus.sfx = gain(0.9, bus.limiter);
    bus.sfxAmp = makeAmp(bus.sfx, 6, 0.2);

    bus.musicOut = gain(0.5, bus.limiter);
    bus.post = filter("lowpass", 20000, 0.6, bus.musicOut);
    bus.musicIn = gain(1);
    bus.dry = gain(1, bus.post);
    bus.musicIn.connect(bus.dry);
    bus.pre = gain(1, shaper((x) => Math.tanh(x * 3.5), bus.wet = gain(0, bus.post)));
    bus.musicIn.connect(bus.pre);
    bus.crush = gain(0, bus.post);
    bus.musicIn.connect(shaper((x) => Math.round(x * 5) / 5, bus.crush));

    // echo send for the lead guitar
    bus.echo = c.createDelay(1);
    bus.echo.delayTime.value = 0.34;
    bus.echo.connect(gain(0.3, bus.echo));
    bus.echo.connect(gain(0.5, bus.post));

    bus.amp = makeAmp(bus.musicIn, 3, 0.5);
    bus.stems = {};
    for (const n of ["hum", "hat", "kick", "snare", "bass"]) bus.stems[n] = gain(0, bus.musicIn);
    for (const n of ["guitar", "lead"]) bus.stems[n] = gain(0, bus.amp.input);

    const fb = c.createOscillator();
    fb.frequency.value = 659.26;
    const vib = c.createOscillator();
    vib.frequency.value = 5.2;
    vib.connect(gain(6, fb.detune));
    bus.fb = gain(0, bus.amp.input);
    fb.connect(bus.fb);
    fb.start(); vib.start();

    const hum = gain(0.035, bus.stems.hum);
    for (const [f, g] of [[50, 1], [100, 0.5], [150, 0.35]]) {
      const o = c.createOscillator();
      o.frequency.value = f;
      o.connect(gain(g, hum));
      o.start();
    }

    bus.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = bus.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    bus.crowdGain = gain(0, bus.limiter);
    const murmur = gain(0.8, bus.crowdGain);
    bus.crowdFilter = filter("bandpass", 600, 0.6, murmur);
    const src = c.createBufferSource();
    src.buffer = bus.noise; src.loop = true;
    src.connect(bus.crowdFilter);
    src.start();
    const lfo = c.createOscillator();
    lfo.frequency.value = 2.7;
    lfo.connect(gain(0.2, murmur.gain));
    lfo.start();
  }

  function ctx() {
    const a = k.audioCtx;
    if (a.state === "suspended") a.resume();
    if (c !== a) { c = a; build(); }
    return c;
  }

  function noiseSrc(t, dur) {
    const s = c.createBufferSource();
    s.buffer = bus.noise;
    s.start(t, Math.random() * Math.max(0, 1.9 - dur));
    s.stop(t + dur + 0.05);
    return s;
  }

  function voice(o) {
    const t = o.t ?? c.currentTime;
    const vol = o.vol ?? 0.2;
    const atk = o.atk ?? 0.004;
    const out = gain(0.0001, o.dest || bus.sfx);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(vol, t + atk);
    out.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    let head = out;
    if (o.shape) head = shaper(o.shape, head);
    if (o.lp) {
      const lp = filter("lowpass", o.lp, 0.8, head);
      if (o.lpTo) {
        lp.frequency.setValueAtTime(o.lp, t);
        lp.frequency.exponentialRampToValueAtTime(o.lpTo, t + o.dur);
      }
      head = lp;
    }
    if (o.echo) out.connect(gain(o.echo, bus.echo));
    for (const dt of o.det || [0]) {
      const os = c.createOscillator();
      os.type = o.type || "sine";
      os.frequency.setValueAtTime(o.f, t);
      if (o.slide) os.frequency.exponentialRampToValueAtTime(o.slide, t + o.dur);
      os.detune.value = dt;
      os.connect(head);
      os.start(t);
      os.stop(t + o.dur + 0.05);
    }
  }

  function noiseHit(o) {
    const t = o.t ?? c.currentTime;
    const f = filter(o.type || "bandpass", o.f, o.q ?? 0.8);
    if (o.fTo) {
      f.frequency.setValueAtTime(o.f, t);
      f.frequency.exponentialRampToValueAtTime(o.fTo, t + o.dur);
    }
    const g = gain(0.0001, o.dest || bus.sfx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.vol ?? 0.2, t + (o.atk ?? 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    noiseSrc(t, o.dur).connect(f);
    f.connect(g);
  }

  const blip = (f, dur, vol, type = "square", slide = null, delay = 0) =>
    voice({ type, f, dur, vol, slide, t: c.currentTime + delay });

  function pluckBuf(freq, damp, dur) {
    const sr = c.sampleRate;
    const N = Math.max(2, Math.round(sr / freq));
    const key = N + "_" + damp + "_" + dur + "_" + Math.floor(Math.random() * 2);
    let buf = plucks.get(key);
    if (!buf) {
      const len = Math.floor(sr * dur);
      buf = c.createBuffer(1, len, sr);
      const d = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < N; i++) { prev = prev * 0.4 + (Math.random() * 2 - 1) * 0.6; d[i] = prev; }
      let mean = 0;
      for (let i = 0; i < N; i++) mean += d[i] / N;
      for (let i = 0; i < N; i++) d[i] -= mean;
      for (let i = N; i < len; i++) d[i] = damp * 0.5 * (d[i - N] + d[i - N + 1]);
      plucks.set(key, buf);
    }
    return { buf, rate: (freq * (N - 0.5)) / sr }; // the averaging filter shortens the loop by half a sample
  }
  function pluck(freq, t, o = {}) {
    const dur = o.dur ?? 1.2;
    const { buf, rate } = pluckBuf(freq, o.damp ?? 0.996, Math.max(0.12, dur + 0.1));
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = gain(0.0001, o.dest || bus.sfx);
    g.gain.setValueAtTime(o.vol ?? 0.3, t);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.12);
    src.connect(g);
    src.start(t);
    src.stop(t + dur + 0.1);
  }
  function strum(root, t, o = {}) {
    [[0, 0], [7, 0.012], [12, 0.024]].forEach(([iv, dl]) => pluck(mtof(root + iv), t + dl, o));
  }

  function lead(o) {
    const t = o.t;
    const out = gain(0.0001, o.dest);
    out.gain.setValueAtTime(0.0001, t);
    out.gain.linearRampToValueAtTime(o.vol, t + 0.02);
    out.gain.setTargetAtTime(0.0001, t + o.dur * 0.8, 0.06);
    if (o.echo) out.connect(gain(o.echo, bus.echo));
    const f = mtof(o.midi);
    for (const [type, det, mixv] of [["sawtooth", -7, 0.6], ["square", 6, 0.3]]) {
      const os = c.createOscillator();
      os.type = type;
      os.detune.value = det;
      os.frequency.setValueAtTime(o.from ? mtof(o.from) : f, t);
      if (o.from) os.frequency.linearRampToValueAtTime(f, t + 0.09);
      const vib = c.createOscillator();
      vib.frequency.value = 5.6;
      const depth = gain(0, os.detune);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(18, t + o.dur * 0.6);
      vib.connect(depth);
      os.connect(gain(mixv, out));
      os.start(t); vib.start(t);
      os.stop(t + o.dur + 0.3); vib.stop(t + o.dur + 0.3);
    }
  }

  return { ctx, bus, get c() { return c; }, mtof, smooth, voice, noiseHit, blip, pluck, strum, lead, gain };
})();

const Sfx = (() => {
  const have = new Set();
  const S = Synth;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const amp = () => S.bus.sfxAmp.input;
  const crash = (t, vol, dur) => {
    S.noiseHit({ type: "highpass", f: 5500, dur, vol, t, atk: 0.004 });
    S.noiseHit({ type: "bandpass", f: 9000, q: 1.5, dur: dur * 0.7, vol: vol * 0.6, t });
  };
  const semis = (p) => Math.round(12 * Math.log2(p));

  const fx = {
    click() { // relay click
      S.noiseHit({ type: "bandpass", f: 3200, q: 2, dur: 0.012, vol: 0.12 });
      S.noiseHit({ type: "bandpass", f: 2400, q: 2, dur: 0.012, vol: 0.07, t: S.c.currentTime + 0.028 });
      S.voice({ type: "sine", f: 130, slide: 60, dur: 0.06, vol: 0.12 });
    },
    back() { fx.click(); },
    type() { // mechanical key
      const v = Math.random();
      S.noiseHit({ type: "bandpass", f: 2200 + v * 1200, q: 1.5, dur: 0.018, vol: 0.05 });
      S.voice({ type: "sine", f: 150 + v * 40, slide: 90, dur: 0.03, vol: 0.05 });
    },
    start() { // amp pops on, then a power chord
      const t = S.c.currentTime;
      S.voice({ type: "sine", f: 62, slide: 45, dur: 0.12, vol: 0.2, t });
      S.noiseHit({ type: "highpass", f: 2500, dur: 0.05, vol: 0.12, t });
      S.strum(40, t + 0.18, { dur: 1.3, damp: 0.997, vol: 0.22, dest: amp() });
    },
    tick(p = 0) { // geiger counter like sound that climbs as the hold fills
      S.noiseHit({ type: "bandpass", f: 1500 + p * 2500, q: 4, dur: 0.014, vol: 0.1 });
      S.voice({ type: "sine", f: 380 + p * 420, dur: 0.025, vol: 0.04 });
    },
    ping() { // pinch harmonic
      S.pluck(1318.5, S.c.currentTime, { dur: 1.5, damp: 0.998, vol: 0.16 });
    },
    drop() { // speaker thump
      S.noiseHit({ type: "lowpass", f: 250, dur: 0.12, vol: 0.16 });
      S.voice({ type: "sine", f: 90, slide: 40, dur: 0.18, vol: 0.16 });
    },
    step() { S.noiseHit({ type: "lowpass", f: 900, dur: 0.035, vol: 0.05 }); },
    land() { S.noiseHit({ type: "lowpass", f: 500, dur: 0.08, vol: 0.12 }); S.voice({ type: "sine", f: 90, slide: 50, dur: 0.1, vol: 0.15 }); },
    reset() {
      const t = S.c.currentTime;
      for (let i = 0; i < 3; i++) S.noiseHit({ type: "highpass", f: 2500, dur: 0.04, vol: rnd(0.07, 0.14), t: t + i * 0.055 });
      S.voice({ type: "sawtooth", f: 110, slide: 55, dur: 0.22, vol: 0.07, lp: 600, t });
    },
    crack() {
      S.noiseHit({ type: "highpass", f: 3000, dur: 0.25, vol: 0.2 });
      S.voice({ type: "sine", f: 900, slide: 2600, dur: 0.35, vol: 0.1, shape: (x) => Math.tanh(x * 10) });
      S.voice({ type: "sine", f: 70, slide: 35, dur: 0.35, vol: 0.3 });
    },
    eleven() {
      const t = S.c.currentTime;
      S.strum(40, t, { dur: 1.6, damp: 0.998, vol: 0.3, dest: amp() });
      S.voice({ type: "sine", f: 110, slide: 28, dur: 1.1, vol: 0.4, t });
      crash(t, 0.15, 1.4);
    },
    whoosh() { S.noiseHit({ type: "bandpass", f: 300, fTo: 4000, q: 1.2, dur: 0.45, vol: 0.14, atk: 0.2 }); },
    approach(p = 1) {
      const t = S.c.currentTime;
      for (const dl of [0, 0.17]) {
        S.noiseHit({ type: "lowpass", f: 400, dur: 0.05, vol: 0.14, t: t + dl });
        S.voice({ type: "sine", f: 110 * p, slide: 65, dur: 0.09, vol: 0.16, t: t + dl });
      }
    },
    escape(p = 1) {
      const t = S.c.currentTime;
      S.strum(40 + Math.min(12, semis(p)), t, { dur: 1.0, damp: 0.997, vol: 0.24, dest: amp() });
      crash(t, 0.07, 0.9);
      Music.roar(0.4);
    },
    fail() { // When the player dies. Meant to be like a crackle or smth
      const t = S.c.currentTime;
      S.voice({ type: "sine", f: 55, slide: 30, dur: 0.9, vol: 0.3, t });
      S.noiseHit({ type: "lowpass", f: 6000, fTo: 200, dur: 0.8, vol: 0.2, t });
      for (let i = 0; i < 9; i++) {
        S.noiseHit({ type: "highpass", f: 3000, dur: 0.012, vol: 0.12 * (1 - i / 9), t: t + 0.05 + i * 0.075 + rnd(0, 0.04) });
      }
    },
    win() {
      const t = S.c.currentTime;
      S.strum(40, t, { dur: 2.4, damp: 0.998, vol: 0.3, dest: amp() });
      S.strum(47, t + 0.5, { dur: 2.0, damp: 0.998, vol: 0.25, dest: amp() });
      S.voice({ type: "sine", f: 60, slide: 30, dur: 2, vol: 0.4, t });
      crash(t, 0.14, 2.2);
      Music.roar(0.8);
    },
  };

  function hum(p) {
    const c = S.ctx();
    const g = c.createGain();
    g.gain.value = 0.05;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 200; lp.Q.value = 3;
    lp.connect(g); g.connect(S.bus.sfx);
    const oscs = [-7, 7].map((d) => {
      const o = c.createOscillator();
      o.type = "sawtooth"; o.frequency.value = 55 * p; o.detune.value = d;
      o.connect(lp); o.start();
      return o;
    });
    return {
      set(level) { lp.frequency.setTargetAtTime(160 + level * level * 2600, c.currentTime, 0.05); },
      stop() {
        g.gain.setTargetAtTime(0, c.currentTime, 0.05);
        setTimeout(() => { oscs.forEach((o) => { try { o.stop(); } catch (_) {} }); g.disconnect(); }, 400);
      },
    };
  }

  return {
    nameFor(stage, slot) {
      return (stage.sounds && stage.sounds[slot]) || "stage" + stage.id + "_" + slot;
    },
    load() {
      for (const n of SOUNDS_PRESENT) {
        k.loadSound(n, "assets/sounds/" + n + "." + SOUND_EXT);
        have.add(n);
      }
    },
    play(id, a) { S.ctx(); if (fx[id]) fx[id](a); },
    once(name, slot, pitch = 1) {
      if (have.has(name)) k.play(name, { volume: 0.8 });
      else { S.ctx(); if (fx[slot]) fx[slot](pitch); }
    },
    loop(name, pitch = 1) {
      if (have.has(name)) {
        const h = k.play(name, { loop: true, volume: 0.6 });
        return { set() {}, stop() { h.stop(); } };
      }
      return hum(pitch);
    },
    fail() { S.ctx(); fx.fail(); Music.powerDown(); },
  };
})();

const Music = (() => {
  const S = Synth;
  const E2 = 40;
  const bpmFor = (st) => 104 + st * 3.6;
  const RIFF = [
    [[0, 0, 3, 1], [3, 0, 1], [4, 0, 1], [6, 3, 2], [8, 0, 1], [9, 0, 1], [10, 0, 1], [12, 5, 2, 1], [14, 3, 1]],
    [[0, 0, 3, 1], [3, 0, 1], [4, 0, 1], [6, 3, 2], [8, 6, 2, 1], [10, 5, 2], [12, 3, 2], [14, 0, 1], [15, 0, 1]],
    [[0, 0, 3, 1], [3, 0, 1], [4, 0, 1], [6, 3, 2], [8, 0, 1], [9, 0, 1], [10, 0, 1], [12, 5, 2, 1], [14, 7, 1]],
    [[0, 5, 3, 1], [3, 5, 1], [4, 5, 1], [6, 7, 2], [8, 6, 4, 1], [12, 5, 2], [14, 3, 1], [15, 0, 1]],
  ];
  const LEAD = [
    [1, 8, 71, 4, 69], [1, 12, 69, 2], [1, 14, 67, 2],
    [3, 0, 76, 6, 74], [3, 8, 74, 2], [3, 10, 71, 2], [3, 12, 69, 4, 67],
  ];
  //            stage:  1    2    3    4    5    6    7    8    9    10   11
  const PLAN = {
    hum:    [1.0, 0.9, 0.8, 0.6, 0.5, 0.4, 0.3, 0.3, 0.3, 0.3, 0.3],
    hat:    [0.0, 0.6, 0.7, 0.7, 0.7, 0.8, 0.8, 0.9, 0.9, 0.9, 1.0],
    kick:   [0.3, 0.3, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1.0],
    snare:  [0.0, 0.0, 0.0, 0.0, 0.7, 0.7, 0.8, 0.8, 0.85, 0.9, 1.0],
    bass:   [0.0, 0.0, 0.0, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.9],
    guitar: [0.0, 0.0, 0.0, 0.0, 0.0, 0.5, 0.8, 0.85, 0.9, 0.95, 1.0],
    lead:   [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.6, 0.65, 0.7, 0.8],
  };

  let running = false, paused = false, silent = false;
  let stage = 0, level = 0, volume = 0.5, duck = 1;
  let step = 0, nextTime = 0, timer = null, lastLevelPush = 0;
  let failUntil = 0, crowdBase = 0;
  let file = null, fileName = null;
  const beats = [];
  let lastBeat = -10, beatCount = 0;
  const want = {};
  const rnd = (a, b) => a + Math.random() * (b - a);

  function applyStems(tc = 0.35) {
    if (!S.c) return;
    for (const n in PLAN) {
      want[n] = silent ? 0 : PLAN[n][stage];
      S.bus.stems[n].gain.setTargetAtTime(want[n], S.c.currentTime, silent ? 0.01 : tc);
    }
  }

  function kick(t, dest, v = 1) {
    S.voice({ type: "sine", f: 150, slide: 48, dur: 0.28, vol: 0.95 * v, t, dest });
    S.voice({ type: "triangle", f: 1800, slide: 120, dur: 0.012, vol: 0.35 * v, t, dest });
  }
  function snare(t, dest, v = 1) {
    S.noiseHit({ f: 2000, q: 0.6, dur: 0.17, vol: 0.5 * v, t, dest });
    S.noiseHit({ type: "highpass", f: 6000, dur: 0.05, vol: 0.15 * v, t, dest });
    S.voice({ type: "triangle", f: 185, slide: 140, dur: 0.12, vol: 0.35 * v, t, dest });
  }
  const hat = (t, dest, vol, open) =>
    S.noiseHit({ type: "highpass", f: 7500, dur: open ? 0.14 : 0.035, vol, t, dest, atk: 0.001 });
  const tom = (t, dest, f, v = 1) => S.voice({ type: "sine", f, slide: f * 0.6, dur: 0.3, vol: 0.7 * v, t, dest });
  function crash(t, dest) {
    S.noiseHit({ type: "highpass", f: 5500, dur: 1.5, vol: 0.3, t, dest, atk: 0.004 });
    S.noiseHit({ type: "bandpass", f: 9000, q: 1.5, dur: 1.0, vol: 0.2, t, dest });
  }

  function schedule(st, t0) {
    const bar = Math.floor(st / 16) % 4, s = st % 16;
    const STEP = 60 / bpmFor(stage) / 4;
    const B = S.bus.stems;
    const swing = s % 2 === 1 ? STEP * 0.07 : 0;
    const T = (ms = 5) => Math.max(S.c.currentTime, t0 + swing + (Math.random() - 0.5) * 2 * ms / 1000);

    if (!silent && s % 4 === 0) { beats.push(t0); if (beats.length > 32) beats.shift(); }

    if (want.kick > 0.05) {
      if (want.kick > 0.5) { if (s === 0 || s === 6 || s === 8 || s === 11) kick(T(3), B.kick, s === 0 ? 1 : rnd(0.7, 0.9)); }
      else if (s === 0) { kick(T(2), B.kick, 0.9); kick(t0 + STEP * 3, B.kick, 0.55); } // heartbeat
    }
    const fill = stage >= 8 && bar === 3 && s >= 12;
    if (want.snare > 0.05) {
      if (fill) snare(T(3), B.snare, 0.5 + (s - 12) * 0.15);
      else if (s === 4 || s === 12) snare(T(4), B.snare, rnd(0.85, 1));
      else if (s === 7 || s === 15) { if (Math.random() < 0.6) snare(T(4), B.snare, rnd(0.15, 0.3)); } // ghost notes
    }
    if (fill && want.snare > 0.05 && s % 2 === 0) tom(T(3), B.snare, [190, 150, 120, 95][(s - 12) / 2 | 0] || 120, 0.8);
    if (stage >= 5 && bar === 0 && s === 0 && want.snare > 0.05) crash(T(2), B.snare);
    if (want.hat > 0.05) {
      if (s % 2 === 0) hat(T(4), B.hat, s % 4 === 0 ? rnd(0.16, 0.2) : rnd(0.09, 0.14), false);
      if (stage >= 7 && s === 14 && bar % 2 === 1) hat(T(3), B.hat, 0.2, true);
    }
    // sparse crackle from the amp while it is quiet
    if (want.hum > 0.2 && Math.random() < 0.05) {
      S.noiseHit({ type: "highpass", f: 4000, dur: 0.01, vol: rnd(0.03, 0.08), t: t0 + rnd(0, STEP), dest: B.hum });
    }

    for (const [es, semi, len, acc] of RIFF[bar]) {
      if (es !== s) continue;
      const midi = E2 + semi;
      const tt = T(6);
      if (want.bass > 0.05) {
        S.voice({ type: "sine", f: S.mtof(midi - 12), dur: len * STEP * 1.1, vol: 0.55, t: tt, dest: B.bass });
        S.voice({ type: "sawtooth", f: S.mtof(midi - 12), dur: len * STEP * 1.1, vol: 0.3, t: tt, dest: B.bass, lp: 700, lpTo: 200, atk: 0.006 });
      }
      if (want.guitar > 0.05) {
        const open = stage >= 6 && acc && len >= 2;
        const vol = (acc ? 0.32 : 0.24) * rnd(0.88, 1.1);
        const opt = open
          ? { dur: len * STEP * 1.15, damp: 0.997, vol, dest: B.guitar }
          : { dur: 0.2, damp: 0.975, vol: vol * 0.9, dest: B.guitar };
        S.pluck(S.mtof(midi), tt, opt);
        S.pluck(S.mtof(midi + 7), tt + 0.01, { ...opt, vol: opt.vol * 0.85 });
        if (open) S.pluck(S.mtof(midi + 12), tt + 0.02, { ...opt, vol: opt.vol * 0.7 });
      }
    }
    if (want.lead > 0.05) {
      for (const [lb, ls, midi, len, from] of LEAD) {
        if (lb === bar && ls === s) {
          S.lead({ t: T(8), midi, from, dur: len * STEP, vol: 0.34 * want.lead, dest: B.lead, echo: 0.35 });
        }
      }
    }
  }

  function pump(ahead = 0.15) {
    if (!running || !S.c) return;
    while (nextTime < S.c.currentTime + ahead) {
      schedule(step, nextTime);
      nextTime += 60 / bpmFor(stage) / 4;
      step++;
    }
  }

  function startSynth() {
    S.ctx();
    if (running) return;
    running = true;
    applyStems();
    step = 0;
    nextTime = S.c.currentTime + 0.08;
    timer = setInterval(() => pump(), 30);
  }

  function pushLevel(force) {
    if (!S.c) return;
    const now = S.c.currentTime;
    if (!force && now - lastLevelPush < 0.04) return;
    lastLevelPush = now;
    const b = S.bus;
    const down = now < failUntil;
    const finale = stage === 10;
    const l = down ? 0 : level;
    const wet = Math.max(S.smooth(0.6, 1, l) * 0.6, finale && !silent ? 0.2 : 0);
    const crush = S.smooth(0.9, 1, l) * 0.4;
    b.post.frequency.setTargetAtTime(down ? 140 : 900 + 19000 * Math.pow(l, 1.5), now, down ? 0.15 : 0.06);
    b.pre.gain.setTargetAtTime(1 + l * 3, now, 0.05);
    b.wet.gain.setTargetAtTime(wet, now, 0.05);
    b.dry.gain.setTargetAtTime(1 - wet * 0.55, now, 0.05);
    b.crush.gain.setTargetAtTime(crush, now, 0.05);
    b.amp.drive.setTargetAtTime(1.5 + l * 6, now, 0.05);
    b.fb.gain.setTargetAtTime(paused || silent ? 0 : S.smooth(0.85, 1, l) * 0.05, now, 0.08);
    const trim = 1 - 0.6 * S.smooth(0.3, 1, l);
    const vol = paused || silent ? 0 : volume * duck * trim * (down ? 0.35 : 1);
    b.musicOut.gain.setTargetAtTime(vol, now, silent ? 0.01 : 0.12);
    const crowd = paused || silent ? 0 : crowdBase + (0.012 + 0.11 * Math.pow(l, 1.2)) * (0.4 + stage * 0.06);
    b.crowdGain.gain.setTargetAtTime(crowd, now, 0.15);
    b.crowdFilter.frequency.setTargetAtTime(450 + l * 2200, now, 0.1);
  }

  return {
    load() {
      for (const [n, path] of Object.entries(MUSIC_PRESENT)) k.loadSound("music_" + n, path);
    },
    play(n) {
      if (MUSIC_PRESENT[n]) {
        if (file && fileName === n) return;
        if (file) file.stop();
        file = k.play("music_" + n, { loop: true, volume });
        fileName = n;
        return;
      }
      startSynth();
      pushLevel(true);
    },
    stop() {
      if (file) { file.stop(); file = null; fileName = null; }
      if (running) { running = false; clearInterval(timer); }
      if (S.c) { S.bus.musicOut.gain.setTargetAtTime(0, S.c.currentTime, 0.05); S.bus.crowdGain.gain.setTargetAtTime(0, S.c.currentTime, 0.05); }
    },
    setVolume(v) { volume = v; if (file) file.volume = v; pushLevel(true); },
    toggle() { paused = !paused; if (file) file.paused = paused; pushLevel(true); return !paused; },
    get paused() { return paused; },

    setStage(i) {
      i = Math.max(0, Math.min(10, i));
      if (i === stage && want.hum !== undefined) return;
      stage = i;
      applyStems();
    },
    setLevel(l) { level = l; pushLevel(); },
    setDuck(v) { duck = v; pushLevel(true); },
    pump,

    silence() { silent = true; applyStems(); pushLevel(true); },
    slam() {
      silent = false;
      stage = 10;
      failUntil = 0;
      crowdBase = 0.06;
      applyStems(0.004);
      step = 0;
      nextTime = S.c.currentTime + 0.03;
      pushLevel(true);
      S.noiseHit({ type: "lowpass", f: 6000, fTo: 200, dur: 1.4, vol: 0.5 });
      S.voice({ type: "sine", f: 90, slide: 28, dur: 1.2, vol: 0.6 });
      S.strum(40, S.c.currentTime + 0.03, { dur: 1.8, damp: 0.998, vol: 0.3, dest: S.bus.sfxAmp.input });
      crash(S.c.currentTime + 0.03, S.bus.sfx);
    },
    endFinale() { crowdBase = 0; pushLevel(true); },
    reset() { silent = false; crowdBase = 0; failUntil = 0; applyStems(); pushLevel(true); },
    powerDown() { failUntil = S.c.currentTime + 1.9; pushLevel(true); },
    roar(amount = 0.6) {
      S.ctx();
      S.noiseHit({ f: 500, fTo: 1800, q: 0.5, dur: 1.1, vol: 0.25 * amount, atk: 0.25, dest: S.bus.limiter });
    },

    beat() {
      if (!S.c) return 0;
      const now = S.c.currentTime;
      while (beats.length && beats[0] <= now) { lastBeat = beats.shift(); beatCount++; }
      return Math.exp(-(now - lastBeat) * 5.5);
    },
    get beatCount() { return beatCount; },
  };
})();