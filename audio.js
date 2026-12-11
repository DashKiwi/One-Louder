const SOUNDS_PRESENT = [
  // "stage1_approach", "stage1_during", "stage1_escape",
];
const SOUND_EXT = "ogg";
const MUSIC_PRESENT = {
  // theme: "assets/music/theme.ogg",
};

const Sfx = (() => {
  const have = new Set();

  function ctx() {
    const c = k.audioCtx;
    if (c.state === "suspended") c.resume();
    return c;
  }

  function tone(freq, start, dur, type, vol) {
    const c = ctx();
    const t0 = c.currentTime + start;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  const synth = {
    approach(p) { tone(440 * p, 0, 0.09, "square", 0.06); tone(660 * p, 0.12, 0.09, "square", 0.06); },
    escape(p) { [330, 440, 660, 880].forEach((f, n) => tone(f * p, n * 0.07, 0.12, "square", 0.06)); },
    fail() { tone(120, 0, 0.35, "sawtooth", 0.08); tone(90, 0.15, 0.4, "sawtooth", 0.08); },
  };

  function hum(p) {
    const c = ctx();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sawtooth";
    o.frequency.value = 55 * p;
    g.gain.value = 0.025;
    o.connect(g);
    g.connect(c.destination);
    o.start();
    return { stop() { try { o.stop(); } catch (_) {} o.disconnect(); g.disconnect(); } };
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
    once(name, slot, pitch = 1) {
      if (have.has(name)) k.play(name, { volume: 0.8 });
      else if (synth[slot]) synth[slot](pitch);
    },
    loop(name, pitch = 1) {
      if (have.has(name)) {
        const h = k.play(name, { loop: true, volume: 0.6 });
        return { stop() { h.stop(); } };
      }
      return hum(pitch);
    },
    fail() { synth.fail(); },
  };
})();

const Music = (() => {
  let cur = null;
  let name = null;
  let volume = 0.5;

  return {
    load() {
      for (const [n, path] of Object.entries(MUSIC_PRESENT)) k.loadSound("music_" + n, path);
    },
    play(n, { vol = volume, loop = true } = {}) {
      if (!MUSIC_PRESENT[n]) { console.warn("No music file listed for", n); return; }
      if (cur && name === n) return;
      if (cur) cur.stop();
      volume = vol;
      cur = k.play("music_" + n, { loop, volume });
      name = n;
    },
    stop() { if (cur) { cur.stop(); cur = null; name = null; } },
    setVolume(v) { volume = v; if (cur) cur.volume = v; },
    toggle() { if (cur) cur.paused = !cur.paused; },
  };
})();