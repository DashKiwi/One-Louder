const FX = (() => {
  const GLYPHS = "01{}[]<>/;:#$%&*=+".split("");
  const st = {
    trauma: 0, ambient: 0, hit: 0, flash: 0, kick: 0, blow: 0, blowTo: 0,
    fade: 0, zoom: 0, level: 0, t: 0, dt: 0, ox: 0, oy: 0, rot: 0,
    reduced: false,
  };
  const R = () => (st.reduced ? 0.3 : 1);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const out3 = (p) => 1 - Math.pow(1 - p, 3);

  const parts = [], rings = [], pops = [];
  let cols = null, postOk = false;

  const FRAG = `
uniform float u_time; uniform float u_aber; uniform float u_flash;
uniform float u_blow; uniform float u_fade; uniform float u_glow;
vec3 tap(sampler2D t, vec2 p) { return texture2D(t, clamp(p, 0.001, 0.999)).rgb; }
vec4 frag(vec2 pos, vec2 uv, vec4 color, sampler2D tex) {
  vec2 c = uv - 0.5;
  float r2 = dot(c, c);
  vec2 buv = 0.5 + c * (1.0 + 0.035 * r2);
  vec2 d = c * u_aber * (1.0 + r2 * 4.0);
  vec3 col = vec3(tap(tex, buv + d).r, tap(tex, buv).g, tap(tex, buv - d).b);
  vec3 b = vec3(0.0);
  b += tap(tex, buv + vec2(0.004, 0.0)) + tap(tex, buv - vec2(0.004, 0.0));
  b += tap(tex, buv + vec2(0.0, 0.006)) + tap(tex, buv - vec2(0.0, 0.006));
  b += tap(tex, buv + vec2(0.010, 0.010)) + tap(tex, buv - vec2(0.010, 0.010));
  b += tap(tex, buv + vec2(0.010, -0.010)) + tap(tex, buv - vec2(0.010, -0.010));
  col += b * 0.125 * u_glow;
  col *= 0.94 + 0.06 * sin(uv.y * 1200.0);
  col *= 0.985 + 0.015 * sin(u_time * 70.0);
  col *= 1.0 - 1.7 * r2 * r2 - 0.25 * r2;
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  vec3 flip = vec3(0.78, 1.0, 0.82) * clamp(1.05 - lum * 1.4, 0.0, 1.0);
  col = mix(col, flip, u_blow);
  col = mix(col, vec3(0.85, 1.0, 0.9), u_flash);
  if (buv.x < 0.0 || buv.x > 1.0 || buv.y < 0.0 || buv.y > 1.0) col = vec3(0.0);
  return vec4(col * u_fade, 1.0);
}`;

  function arc(cx, cy, r, a0, a1, w, color, opacity) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const a = lerp(a0, a1, i / 14);
      pts.push(vec2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    drawLines({ pts, width: w, color, opacity });
  }

  return {
    st,
    get dt() { return st.dt; },
    get t() { return st.t; },
    get reduced() { return st.reduced; },
    toggleReduced() { st.reduced = !st.reduced; },

    init() {
      try { k.loadShader("crt", null, FRAG); postOk = true; } catch (e) { console.warn("post effect off:", e); }
    },

    enter({ fade = true } = {}) {
      parts.length = rings.length = pops.length = 0;
      st.trauma = st.hit = st.flash = st.kick = st.blow = st.blowTo = st.zoom = 0;
      st.fade = fade ? 0 : 1;
      onUpdate(() => FX.tick(dt()));
    },

    tick(realDt) {
      const d = realDt;
      st.t += d;
      st.dt = st.hit > 0 ? 0 : d;
      st.hit = Math.max(0, st.hit - d);
      st.trauma = Math.max(0, st.trauma - d * 1.5);
      st.flash = Math.max(0, st.flash - d * 3);
      st.kick = Math.max(0, st.kick - d * 2.5);
      st.zoom *= Math.exp(-d * 7);
      st.blow += (st.blowTo - st.blow) * Math.min(1, d * 12);
      st.fade = Math.min(1, st.fade + d * 2.2);
      st.ambient = Math.pow(st.level, 2.6) * 0.55;

      const tr = Math.max(st.trauma, st.ambient);
      const a = tr * tr * 16 * R();
      st.ox = rnd(-a, a); st.oy = rnd(-a, a); st.rot = rnd(-1, 1) * tr * tr * 1.3 * R();

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.t += st.dt;
        if (p.t >= p.life) { parts.splice(i, 1); continue; }
        p.vy += (p.g || 0) * st.dt;
        const drag = Math.exp(-(p.drag || 0) * st.dt);
        p.vx *= drag; p.vy *= drag;
        p.x += p.vx * st.dt; p.y += p.vy * st.dt;
        p.rot += (p.spin || 0) * st.dt;
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].t += st.dt;
        if (rings[i].t >= rings[i].life) rings.splice(i, 1);
      }
      for (let i = pops.length - 1; i >= 0; i--) {
        pops[i].t += d;
        if (pops[i].t >= pops[i].life) pops.splice(i, 1);
      }

      if (postOk) {
        try {
          k.usePostEffect("crt", {
            u_time: st.t,
            u_aber: (0.0008 + Math.pow(st.level, 2.2) * 0.006 + st.kick * 0.012) * R(),
            u_flash: Math.min(1, st.flash) * 0.9 * R(),
            u_blow: st.blow * R(),
            u_fade: st.fade,
            u_glow: 0.55 + st.level * 0.5,
          });
        } catch (e) { postOk = false; console.warn("post effect off:", e); }
      }
    },

    setLevel(l) { st.level = l; },
    shake(a) { st.trauma = Math.min(1, st.trauma + a); },
    freeze(sec) { st.hit = Math.max(st.hit, sec * R()); },
    flash(v = 1) { st.flash = Math.min(1, st.flash + v); },
    aberr(v = 1) { st.kick = Math.min(1.5, st.kick + v); },
    punch(z = 0.04) { st.zoom += z * R(); },
    flip(on) { st.blowTo = on ? 1 : 0; },
    slam(power = 1) { FX.shake(0.6 * power); FX.flash(0.5 * power); FX.aberr(0.8 * power); FX.punch(0.05 * power); },

    pushWorld(cx, cy) {
      const z = 1 + st.zoom + st.level * 0.025 * R();
      pushTransform();
      pushTranslate(vec2(cx + st.ox, cy + st.oy));
      pushRotate(st.rot);
      pushScale(vec2(z, z));
      pushTranslate(vec2(-cx, -cy));
    },
    popWorld() { popTransform(); },

    spawn(p) {
      parts.push({ t: 0, life: 1, size: 4, vx: 0, vy: 0, rot: 0, color: GREEN, ...p });
    },
    burst(x, y, n, o = {}) {
      n = Math.round(n * (st.reduced ? 0.5 : 1));
      for (let i = 0; i < n; i++) {
        const a = o.dir !== undefined ? o.dir + rnd(-(o.spread ?? Math.PI), o.spread ?? Math.PI) : rnd(0, Math.PI * 2);
        const s = rnd(0.3, 1) * (o.speed ?? 300);
        const glyph = Math.random() < (o.glyph ?? 0.5);
        FX.spawn({
          x: x + rnd(-(o.w ?? 0), o.w ?? 0), y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          life: rnd(0.5, 1) * (o.life ?? 0.9), size: glyph ? (o.size ?? 16) : rnd(3, 7),
          g: o.g ?? 500, drag: o.drag ?? 1.2, spin: rnd(-300, 300),
          text: glyph ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : null,
          color: o.color ?? (Math.random() < 0.3 ? PINK : GREEN),
        });
      }
    },
    ring(x, y, r0, r1, life = 0.5, o = {}) {
      rings.push({ x, y, r0, r1, life, t: 0, w: o.w ?? 3, color: o.color ?? GREEN, a0: o.a0 ?? 0, a1: o.a1 ?? Math.PI * 2, alpha: o.alpha ?? 0.8 });
    },
    popup(text, x, y, o = {}) {
      pops.push({ text, x, y, t: 0, life: o.life ?? 1.1, size: o.size ?? 28, color: o.color ?? PINK, vy: o.vy ?? -40 });
    },

    draw() {
      for (const r of rings) {
        const p = r.t / r.life;
        arc(r.x, r.y, lerp(r.r0, r.r1, out3(p)), r.a0, r.a1, r.w * (1 - p * 0.6), r.color, r.alpha * (1 - p));
      }
      for (const p of parts) {
        const o = Math.min(1, (1 - p.t / p.life) * 2);
        if (p.text) {
          drawText({ text: p.text, size: p.size, pos: vec2(p.x, p.y), anchor: "center", color: p.color, opacity: o, angle: p.rot });
        } else {
          drawRect({ pos: vec2(p.x, p.y), width: p.size, height: p.size, anchor: "center", color: p.color, opacity: o, angle: p.rot });
        }
      }
    },
    drawPopups() {
      for (const p of pops) {
        const u = p.t / p.life;
        const pop = u < 0.15 ? lerp(0.3, 1.25, u / 0.15) : lerp(1.25, 1, Math.min(1, (u - 0.15) / 0.15));
        drawText({
          text: p.text, size: p.size, pos: vec2(p.x, p.y + p.vy * u), anchor: "center",
          scale: vec2(pop, pop), color: p.color, opacity: u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1,
        });
      }
    },

    rain(w, h, brightness = 0.2, speed = 1) {
      if (!cols) {
        cols = Array.from({ length: Math.ceil(w / 22) }, (_, i) => ({
          x: i * 22 + 11, y: rnd(-h, h), v: rnd(60, 180), len: Math.floor(rnd(6, 16)),
          chars: Array.from({ length: 16 }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]),
        }));
      }
      for (const c of cols) {
        c.y += c.v * speed * dt();
        if (c.y - c.len * 14 > h) { c.y = rnd(-200, 0); c.v = rnd(60, 180); }
        if (Math.random() < 0.15) c.chars[Math.floor(Math.random() * c.chars.length)] = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        drawText({ text: c.chars.slice(0, c.len).join("\n"), size: 14, pos: vec2(c.x, c.y - c.len * 12), anchor: "top", color: GREEN, opacity: brightness * 0.5, lineSpacing: -3, align: "center" });
        drawText({ text: c.chars[0], size: 16, pos: vec2(c.x, c.y), anchor: "center", color: PINK, opacity: Math.min(1, brightness * 2.5) });
      }
    },
  };
})();