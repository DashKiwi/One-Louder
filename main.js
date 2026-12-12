const W = 960;
const H = 600;

const k = kaplay({
    width: W,
    height: H,
    background: [0, 0, 0],
    font: "term",
    letterbox: true,
    global: true,
    crisp: true,
});

loadFont("term", "assets/fonts/VT323-Regular.ttf");
Sfx.load();
Music.load();
FX.init();


// Can't be bothered renaming all the variables everywhere with the correct colour so deal with it lmao
const BG = rgb(0, 0, 0);
const PANEL = rgb(0, 20, 8);
const EDGE = rgb(0, 110, 30);
const GREEN = rgb(0, 255, 65);
const CYAN = rgb(0, 200, 50);
const YELLOW = rgb(140, 255, 140);
const PINK = rgb(220, 255, 220);
const DIM = rgb(0, 110, 30);

const BAR = { x: 80, y: 250, w: W - 160, h: 56 };

const fmt = (n) => String(+n.toFixed(1));

// Showing that mic is actually working
function addPatrolShape(y) {
    const s = add([
        rect(36, 36, { radius: 6 }),
        pos(60, y),
        anchor("center"),
        color(CYAN),
        rotate(0),
        { dir: 1 },
    ]);
    s.onUpdate(() => {
        s.pos.x += s.dir * 220 * dt();
        s.angle += 120 * dt();
        if (s.pos.x > W - 60) s.dir = -1;
        if (s.pos.x < 60) s.dir = 1;
    });
    return s;
}

// click is required for getting audio
function onRealClick(fn) {
    const handler = () => fn();
    k.canvas.addEventListener("click", handler);
    return () => k.canvas.removeEventListener("click", handler);
}

function drawDialBar({ x, y, w, h, level, band, inBand, peak }) {
    // bar and background frame
    drawRect({ pos: vec2(x, y), width: w, height: h, color: PANEL, radius: 8 });

    const fillW = w * level;
    if (fillW > 1) {
        // changing colours as it gets louder
        const c = inBand ? GREEN : level < 0.6 ? CYAN : level < 0.85 ? YELLOW : PINK;
        drawRect({ pos: vec2(x, y), width: fillW, height: h, color: c, radius: 8 });
    }

    if (band) {
        const bx = x + (w * band[0]) / 11;
        const bw = (w * (band[1] - band[0])) / 11;
        drawRect({ pos: vec2(bx, y), width: bw, height: h, color: GREEN, opacity: 0.3 });
        drawRect({ pos: vec2(bx, y), width: bw, height: h, fill: false, outline: { width: 3, color: GREEN } });
    }

    drawRect({
        pos: vec2(x, y), width: w, height: h,
        fill: false, outline: { width: 3, color: EDGE }, radius: 8,
    });

    // a marker for the peak volume
    if (peak !== undefined) {
        drawRect({ pos: vec2(x + w * peak - 2, y - 8), width: 4, height: h + 16, color: rgb(255, 255, 255), opacity: 0.6 });
    }

    drawRect({ pos: vec2(x + w * level - 2, y - 10), width: 4, height: h + 20, color: rgb(255, 255, 255) });

    for (let n = 0; n <= 11; n++) {
        const tx = x + (w * n) / 11;
        drawRect({ pos: vec2(tx - 1, y + h + 4), width: 2, height: 8, color: DIM });
        drawText({
            text: String(n), size: 14, pos: vec2(tx, y + h + 26), anchor: "center",
            color: n === 11 ? PINK : DIM,
        });
    }
}

const WATT_X = 230;
const GROUND_Y = 480;
const RUN_SPEED = 260;
const CRAWL_SPEED = 40;
const APPROACH = 280;
const OBSTACLE_W = 240;
const OBSTACLE_GAP = 1100;
const PANEL_W = 170;

const ASSETS = {
    // watt: "assets/watt.png",
    // obstacle: "assets/obstacle.png",
};
for (const [name, path] of Object.entries(ASSETS)) loadSprite(name, path);

const clamp01 = (v) => Math.min(1, Math.max(0, v));

const VBAR = { x: W - 110, w: 48, bottom: 540, unit: 36 };

function drawVerticalDial({ level, band, inBand, peak = 0, beat = 0 }) {
    const { x, w, bottom, unit } = VBAR;
    const dial = level * 11;
    const broken = dial > 10;
    const yOf = (v) => bottom - v * unit;
    const top10 = yOf(10);
    const top11 = yOf(11);

    const s = level * level * 10;
    pushTransform();
    pushTranslate(vec2(rand(-s, s), rand(-s, s)));

    drawRect({ pos: vec2(x, top10), width: w, height: 10 * unit, color: PANEL, radius: 6 });
    if (broken) drawRect({ pos: vec2(x, top11), width: w, height: unit, color: PANEL, radius: 6 });

    const fh = dial * unit;
    if (fh > 1) {
        const c = inBand ? GREEN : level < 0.6 ? CYAN : level < 0.85 ? YELLOW : PINK;
        drawRect({ pos: vec2(x, bottom - fh), width: w, height: fh, color: c, radius: 6 });
        for (let gy = bottom - 6; gy > bottom - fh; gy -= 6) {
            drawRect({ pos: vec2(x, gy), width: w, height: 2, color: PANEL });
        }
    }

    let lidIsTarget = false;
    if (band) {
        const hi = broken ? band[1] : Math.min(band[1], 10);
        lidIsTarget = !broken && band[1] > 10;
        if (hi > band[0]) {
            const by = yOf(hi);
            const bh = (hi - band[0]) * unit;
            drawRect({ pos: vec2(x, by), width: w, height: bh, color: GREEN, opacity: inBand ? 0.45 + 0.2 * Math.sin(time() * 16) : 0.3 });
            drawRect({ pos: vec2(x, by), width: w, height: bh, fill: false, outline: { width: 3, color: GREEN } });
            if (inBand) {
                drawRect({
                    pos: vec2(x - 5, by - 5), width: w + 10, height: bh + 10, radius: 6,
                    fill: false, outline: { width: 4, color: GREEN }, opacity: 0.35 + 0.35 * beat,
                });
            }
        }
    }

    drawRect({
        pos: vec2(x, broken ? top11 : top10), width: w, height: (broken ? 11 : 10) * unit,
        fill: false, outline: { width: 3, color: EDGE }, radius: 6,
    });

    for (let n = 0; n <= 10; n++) {
        const ty = yOf(n);
        drawRect({ pos: vec2(x - 10, ty - 1), width: 8, height: 2, color: DIM });
        drawText({ text: String(n), size: 14, pos: vec2(x - 24, ty), anchor: "center", color: DIM });
    }

    if (!broken) {
        drawRect({
            pos: vec2(x - 5, top10 - 10), width: w + 10, height: 10, radius: 3,
            color: lidIsTarget ? GREEN : EDGE,
            opacity: lidIsTarget ? 0.6 + 0.4 * Math.sin(time() * 8) : 1,
        });
    } else {
        drawRect({ pos: vec2(x - 6, top11 - 8), width: 24, height: 8, color: EDGE, angle: -40, anchor: "center" });
        drawRect({ pos: vec2(x + w + 6, top11 - 8), width: 24, height: 8, color: EDGE, angle: 40, anchor: "center" });
        drawText({ text: "11", size: 18, pos: vec2(x - 24, top11 + unit / 2), anchor: "center", color: PINK });
    }

    if (peak > level + 0.01) {
        drawRect({ pos: vec2(x - 12, yOf(peak * 11) - 1), width: w + 24, height: 2, color: PINK, opacity: 0.55 });
    }
    drawRect({ pos: vec2(x - 8, yOf(dial) - 2), width: w + 16, height: 4, color: PINK });

    popTransform();
}

function drawWatt({ x, y, lvl, beat, lit, sq, deadT, step }) {
    pushTransform();
    pushTranslate(vec2(x, y));
    if (deadT > 0) pushRotate(Math.min(1, deadT * 4) * 80);
    pushScale(vec2(1 + sq, 1 - sq));
    if (ASSETS.watt) {
        drawSprite({ sprite: "watt", pos: vec2(0, 0), anchor: "bot" });
    } else {
        const f = Math.sin(step);
        drawRect({ pos: vec2(-18 + f * 6, -6 - Math.max(0, f) * 5), width: 12, height: 6, color: DIM, radius: 2 });
        drawRect({ pos: vec2(6 - f * 6, -6 - Math.max(0, -f) * 5), width: 12, height: 6, color: DIM, radius: 2 });
        drawRect({ pos: vec2(-24, -54), width: 48, height: 48, radius: 5, color: PANEL, outline: { width: 3, color: GREEN } });
        for (let i = 0; i < 3; i++) {
            drawCircle({ pos: vec2(-14 + i * 14, -47), radius: 2.5, color: i === 2 && lit ? PINK : DIM });
        }
        const r = 11 + lvl * 7 + beat * 2;
        drawCircle({ pos: vec2(0, -26), radius: r + 4, fill: false, outline: { width: 2, color: DIM } });
        drawCircle({ pos: vec2(0, -26), radius: r, color: lit ? GREEN : CYAN, opacity: 0.35 + lvl * 0.55 });
        drawCircle({ pos: vec2(0, -26), radius: 3 + lvl * 3, color: PINK });
        if (deadT > 0) drawText({ text: "x_x", size: 22, pos: vec2(0, -26), anchor: "center", color: BG });
    }
    popTransform();
}

const FACES = { calm: "(-_-)", loud: "(O_O)", win: "(^_^)", lose: "(>_<)" };
const DEV_START = Math.max(0, Math.min(STAGES.length - 1, (+new URLSearchParams(location.search).get("stage") || 1) - 1));

scene("level", ({ start = DEV_START } = {}) => {
    Input.reset();
    FX.enter();
    Music.setDuck(1);
    Music.setStage(start);
    Music.reset();

    const obstacles = STAGES.map((stage, n) => ({
        stage, n, pitch: 1 + n * 0.07, x: 900 + n * OBSTACLE_GAP,
    }));
    const LAST = STAGES.length - 1;
    const sceneCx = (W - PANEL_W) / 2;
    let wx = start > 0 ? obstacles[start].x - 700 : 0;
    let speed = RUN_SPEED;
    let idx = start;
    let run = null;
    let loop = null;

    let wy = 0, wvy = 0, sq = 0, deadT = 0, lastFoot = 0;
    let beat = 0, ringT = 0, tickT = 0, zzT = 0, lastSec = -1;
    let over10 = false, elevenArmed = true, wasBand = false, resetsSeen = 0, lastState = null;
    let dialPeak = 0, peakAt = 0;
    let bannerKey = "", bannerS = 1, timeS = 1;
    let titleFull = "", titleShown = 0, lastShown = 0;

    const stopLoop = () => { if (loop) { loop.stop(); loop = null; } };
    onSceneLeave(stopLoop);

    const titleText = add([text("", { size: 34 }), pos(40, 40), color(PINK)]);
    const banner = add([text("", { size: 40 }), pos(sceneCx, 130), anchor("center"), color(YELLOW), scale(1)]);
    const dialText = add([text("", { size: 26 }), pos(W - PANEL_W / 2, 100), anchor("center"), color(CYAN)]);
    const timeText = add([text("", { size: 24 }), pos(W - PANEL_W / 2, 580), anchor("center"), color(DIM), scale(1)]);

    onKeyPress("r", () => go("level"));
    onKeyPress("n", () => Music.toggle());
    onKeyPress("v", () => FX.toggleReduced());
    onKeyPress("escape", () => { Music.setLevel(0); go("start"); });
    onKeyPress("enter", () => { if (run && run.state === "fail") go("level"); });

    const sx = (p) => WATT_X + (p - wx);

    onUpdate(() => {
        const rd = dt();
        const d = FX.dt;
        Input.update(rd, isKeyDown("space"));
        const lvl = Input.level;
        const dial = Input.dial;
        FX.setLevel(lvl);
        Music.setLevel(lvl);
        beat = Music.beat();
        dialText.text = "dial " + dial.toFixed(1);

        if (lvl >= dialPeak) { dialPeak = lvl; peakAt = time(); }
        else if (time() - peakAt > 1) dialPeak = Math.max(lvl, dialPeak - rd * 0.6);

        if (dial > 10 && !over10) {
            over10 = true;
            Sfx.play("crack");
            FX.burst(VBAR.x + VBAR.w / 2, VBAR.bottom - 10 * VBAR.unit, 22, { dir: -Math.PI / 2, spread: 0.9, speed: 420, glyph: 0.4 });
            FX.shake(0.35); FX.aberr(0.6);
        }
        if (dial < 9.6) over10 = false;
        if (dial > 10.85 && elevenArmed) {
            elevenArmed = false;
            Sfx.play("eleven");
            FX.slam(1.3); FX.freeze(0.07); FX.flip(true);
            FX.popup("11!", sceneCx, 250, { size: 110, life: 1.3 });
        }
        if (dial < 10.3) FX.flip(false);
        if (dial < 9.5) elevenArmed = true;

        const foot = Math.floor(wx / 39.27);
        if (foot !== lastFoot) {
            lastFoot = foot;
            if (wy === 0 && deadT === 0) {
                Sfx.play("step");
                sq += 0.04;
                FX.spawn({ x: WATT_X - 14, y: GROUND_Y + 22, vx: -70 - rand(0, 50), vy: -rand(20, 70), life: 0.45, size: rand(3, 5), g: 0, color: DIM });
            }
        }
        wvy += 2400 * d; wy += wvy * d;
        if (wy >= 0) {
            if (wvy > 200) {
                Sfx.play("land");
                sq = 0.25;
                FX.burst(WATT_X, GROUND_Y + 22, 10, { dir: -Math.PI / 2, spread: 1.4, speed: 170, g: 200, glyph: 0, color: DIM });
            }
            wy = 0; wvy = 0;
        }
        sq *= Math.exp(-d * 10);
        if (deadT > 0) deadT += d;

        ringT -= d;
        if (lvl > 0.06 && ringT <= 0) {
            FX.ring(WATT_X + 24, GROUND_Y - 4, 26, 70 + lvl * 340, 0.45 + lvl * 0.3, {
                a0: -0.9, a1: 0.9, w: 2 + lvl * 5, alpha: 0.25 + lvl * 0.6,
            });
            ringT = 0.24 - lvl * 0.15;
        }

        const ob = obstacles[idx];
        if (!ob) return;

        const full = "> STAGE " + ob.stage.id + "/" + STAGES.length + ": " + ob.stage.name;
        if (full !== titleFull) { titleFull = full; titleShown = 0; }
        titleShown = Math.min(full.length, titleShown + 70 * rd);
        const n = Math.floor(titleShown);
        if (n !== lastShown) { lastShown = n; if (n % 2 === 0) Sfx.play("type"); }
        titleText.text = full.slice(0, n) + (n < full.length || Math.floor(time() * 2) % 2 ? "_" : "");

        const dist = ob.x - wx;
        if (!run && dist <= APPROACH) {
            run = createRun(ob.stage);
            Music.setStage(idx);
            wasBand = false; resetsSeen = 0; lastState = null; lastSec = -1;
            if (idx === LAST) { Music.silence(); FX.flash(0.25); }
            else Sfx.once(Sfx.nameFor(ob.stage, "approach"), "approach", ob.pitch);
        }
        if (run) run.update(d, dial);

        if (!run || run.state === "intro") {
            const want = CRAWL_SPEED + (RUN_SPEED - CRAWL_SPEED) * clamp01(dist / APPROACH);
            speed += (want - speed) * Math.min(1, d * 4);
            wx += speed * d;
            if (run) wx = Math.min(wx, ob.x);
        } else {
            const target = ob.x + OBSTACLE_W * (run.state === "success" ? 1 : run.progress);
            wx += (target - wx) * Math.min(1, d * 5);
            speed = CRAWL_SPEED;
        }

        const cx = sx(ob.x) + OBSTACLE_W / 2;
        if (run) {
            if (run.state !== lastState) {
                lastState = run.state;
                if (run.state === "playing") {
                    loop = Sfx.loop(Sfx.nameFor(ob.stage, "during"), ob.pitch);
                    if (idx === LAST) {
                        Music.slam();
                        FX.slam(2); FX.freeze(0.15); FX.flash(1);
                        FX.popup("11", sceneCx, 250, { size: 140, life: 1.6 });
                    } else {
                        Sfx.play("whoosh");
                        FX.punch(0.03);
                    }
                } else if (run.state === "success") {
                    stopLoop();
                    Sfx.once(Sfx.nameFor(ob.stage, "escape"), "escape", ob.pitch);
                    FX.slam(idx === LAST ? 2 : 0.8); FX.freeze(0.09);
                    FX.burst(cx, GROUND_Y - 40, idx === LAST ? 90 : 40, { dir: -Math.PI / 2, spread: 1.2, speed: 540, w: OBSTACLE_W / 2 });
                    FX.popup(idx === LAST ? "THE CROWD GOES WILD" : "CLEARED", cx, GROUND_Y - 170, { size: idx === LAST ? 40 : 32 });
                    wvy = -560;
                    if (idx === LAST) { Music.endFinale(); FX.flip(false); }
                } else if (run.state === "fail") {
                    stopLoop();
                    Sfx.fail();
                    FX.slam(1.5); FX.freeze(0.15); FX.flip(false);
                    FX.burst(WATT_X, GROUND_Y, 30, { speed: 420, glyph: 0.25, color: PINK });
                    deadT = 0.001;
                }
            }

            if (run.state === "playing") {
                if (run.inBand && !wasBand) {
                    Sfx.play("ping");
                    FX.ring(WATT_X, GROUND_Y - 26, 20, 120, 0.4, { w: 4, alpha: 1 });
                    FX.punch(0.015);
                }
                if (!run.inBand && wasBand && run.hold > 0) Sfx.play("drop");
                wasBand = run.inBand;
                if (run.resets > resetsSeen) {
                    resetsSeen = run.resets;
                    Sfx.play("reset");
                    FX.shake(0.4); FX.aberr(0.7);
                    FX.popup("RESET", WATT_X + 110, GROUND_Y - 150, { size: 34 });
                }
                if (run.inBand) {
                    tickT -= d;
                    if (tickT <= 0) { Sfx.play("tick", run.progress); tickT = 0.17; }
                }
                if (loop) loop.set(lvl);
                if (run.timeLeft !== null) {
                    const sec = Math.ceil(run.timeLeft);
                    if (sec <= 5 && sec !== lastSec) { lastSec = sec; Sfx.play("approach", 1.6); timeS = 1.6; }
                }
                zzT -= d;
                if (ob.stage.id === 1 && zzT <= 0 && dial < 2.5) {
                    FX.spawn({ x: cx - 30, y: GROUND_Y - 110, vx: 25, vy: -35, life: 1.6, size: 22, text: "z", g: 0, color: DIM });
                    zzT = 0.8;
                }
            }
        }

        if (!run) {
            banner.text = "";
        } else switch (run.state) {
            case "intro": banner.text = "Get ready..."; banner.color = YELLOW; break;
            case "playing":
                if (run.resetFlash > 0) { banner.text = "Start the hold again."; banner.color = PINK; }
                else if (run.inBand) { banner.text = "Hold..."; banner.color = GREEN; }
                else if (run.inGrace) { banner.text = "out of the zone"; banner.color = YELLOW; }
                else if (dial < run.band[0]) { banner.text = "Louder"; banner.color = CYAN; }
                else { banner.text = "Quieter!"; banner.color = PINK; }
                break;
            case "success":
                banner.text = "ACCESS GRANTED"; banner.color = GREEN;
                if (run.stateTime > (idx === LAST ? 2.6 : 1.2)) {
                    idx++;
                    run = null;
                    banner.text = "";
                    if (idx >= obstacles.length) go("done");
                    else Music.setStage(idx);
                }
                break;
            case "fail":
                banner.text = "ACCESS DENIED. Restarting..."; banner.color = PINK;
                if (run.stateTime > 2) go("level");
                break;
        }

        if (banner.text !== bannerKey) { bannerKey = banner.text; if (bannerKey) bannerS = 1.4; }
        bannerS += (1 - bannerS) * Math.min(1, rd * 12);
        banner.scale = vec2(bannerS);
        const tooLoud = run && run.state === "playing" && banner.text === "Quieter!";
        banner.pos = vec2(sceneCx + (tooLoud ? rand(-3, 3) : 0), 130 + (tooLoud ? rand(-3, 3) : 0));

        timeS += (1 - timeS) * Math.min(1, rd * 10);
        timeText.scale = vec2(timeS);
        timeText.text = run && run.timeLeft !== null ? Math.ceil(run.timeLeft) + "s" : "";
        timeText.color = run && run.timeLeft !== null && run.timeLeft <= 5 ? PINK : DIM;
    });

    onDraw(() => {
        const lvl = Input.level;
        const t = time();

        FX.pushWorld(sceneCx, H / 2);

        const BARS = 30, BW = (W - PANEL_W + 120) / BARS;
        for (let i = 0; i < BARS; i++) {
            const wob = 0.35 + 0.65 * Math.abs(Math.sin(t * 3.1 + i * 0.9) * Math.cos(t * 1.7 + i * 0.37));
            const h = (6 + lvl * 120 + beat * 40) * wob;
            drawRect({ pos: vec2(-60 + i * BW, GROUND_Y + 24 - h), width: BW - 4, height: h, color: GREEN, opacity: 0.05 + lvl * 0.1 + beat * 0.04 });
        }

        const FAR = 140;
        const base = -((wx * 0.3) % FAR);
        const first = Math.floor((wx * 0.3) / FAR);
        for (let n = 0; n < Math.ceil(W / FAR) + 1; n++) {
            const h = 60 + (((first + n) * 37) % 5) * 28;
            drawRect({
                pos: vec2(base + n * FAR, GROUND_Y + 24 - h - beat * 4), width: FAR - 14, height: h + beat * 4,
                color: rgb(0, 24 + beat * 14 + lvl * 24, 8 + lvl * 8),
            });
        }

        drawRect({ pos: vec2(-60, GROUND_Y + 24), width: W + 120, height: H, color: rgb(0, 12, 4) });
        drawRect({ pos: vec2(-60, GROUND_Y + 24), width: W + 120, height: 3, color: GREEN, opacity: 0.6 + 0.4 * beat });
        for (let gx = -(wx % 80) - 80; gx < W; gx += 80) {
            drawRect({ pos: vec2(gx, GROUND_Y + 44), width: 36, height: 3, color: EDGE });
        }
        if (speed > RUN_SPEED * 0.6) {
            for (let n = 0; n < 5; n++) {
                const sxk = ((n * 311 - wx * 1.6) % (W + 200) + (W + 200)) % (W + 200) - 100;
                drawRect({ pos: vec2(sxk, GROUND_Y - 30 + n * 17), width: 50 + n * 12, height: 2, color: GREEN, opacity: 0.12 });
            }
        }

        obstacles.forEach((o, n) => {
            const ox = sx(o.x);
            if (ox > W || ox + OBSTACLE_W < 0) return;
            const done = n < idx;
            const live = n === idx && run;
            const j = live ? lvl * lvl * 5 : 0;
            const jx = rand(-j, j), jy = rand(-j, j);
            if (ASSETS.obstacle) {
                drawSprite({ sprite: "obstacle", pos: vec2(ox + jx, GROUND_Y + 24 + jy), anchor: "botleft", opacity: done ? 0.3 : 1 });
            } else {
                drawRect({
                    pos: vec2(ox + jx, GROUND_Y + 24 - 120 + jy), width: OBSTACLE_W, height: 120, radius: 4,
                    color: done ? rgb(0, 14, 5) : rgb(0, 40 + (live ? lvl * 50 : 0), 14 + (live ? lvl * 20 : 0)),
                    outline: { width: 3, color: done ? DIM : GREEN },
                });
            }
            let face = FACES.calm;
            if (done || (live && run.state === "success")) face = FACES.win;
            else if (live && run.state === "fail") face = FACES.lose;
            else if (live && run.state === "playing" && run.band && Input.dial > run.band[1]) face = FACES.loud;
            drawText({
                text: face, size: 54, pos: vec2(ox + OBSTACLE_W / 2 + jx, GROUND_Y - 36 + jy), anchor: "center",
                color: done ? DIM : GREEN, opacity: done ? 0.5 : 1,
            });
            drawText({
                text: "#" + o.stage.id + " " + o.stage.name, size: 18,
                pos: vec2(ox + OBSTACLE_W / 2, GROUND_Y - 120), anchor: "center", color: done ? DIM : YELLOW,
            });
        });

        const stepPhase = wx * 0.08;
        drawWatt({
            x: WATT_X, y: GROUND_Y + 24 + wy - Math.abs(Math.sin(stepPhase)) * 3,
            lvl, beat, lit: !!(run && run.state === "playing" && run.inBand), sq, deadT, step: stepPhase,
        });

        FX.draw();
        FX.popWorld();

        drawRect({ pos: vec2(W - PANEL_W, 0), width: PANEL_W, height: H, color: BG });
        drawRect({ pos: vec2(W - PANEL_W, 0), width: 3, height: H, color: EDGE });
        drawVerticalDial({
            level: lvl,
            band: run ? run.band : null,
            inBand: !!(run && run.state === "playing" && run.inBand),
            peak: dialPeak,
            beat,
        });

        for (let y = 0; y < H; y += 4) {
            drawRect({ pos: vec2(0, y), width: W, height: 1, color: BG, opacity: 0.25 });
        }
        FX.drawPopups();
    });
});

scene("start", () => {
    FX.enter();
    Music.setDuck(1);
    Music.setLevel(0);
    Music.reset();
    let glitchT = 0, nextGlitch = 1.5, lastBeat = 0;

    const title = add([text("ONE LOUDER", { size: 72 }), pos(W / 2, 170), anchor("center"), color(PINK), scale(1)]);
    add([text("MFG Gamblers Jam", { size: 22 }), pos(W / 2, 225), anchor("center"), color(DIM)]);
    add([text("Theme: Microphone is an input", { size: 22 }), pos(W / 2, 250), anchor("center"), color(DIM)]);

    const prompt = add([
        text("Click to start", { size: 34 }),
        pos(W / 2, 330),
        anchor("center"),
        color(YELLOW),
        opacity(1),
    ]);
    prompt.onUpdate(() => { prompt.opacity = 0.65 + 0.35 * Math.sin(time() * 4); });

    add([
        text("Headphones recommended. Please allow the microphone.", { size: 20 }),
        pos(W / 2, 400),
        anchor("center"),
        color(DIM),
    ]);

    add([
        text("If no mic, press space instead", { size: 20 }),
        pos(W / 2, 440),
        anchor("center"),
        color(CYAN),
    ]);
    add([
        text("R: restart   N: music   V: fx   ESC: quit", { size: 25 }), 
        pos(W / 2, 480), 
        color(PINK),
        anchor("center"),
    ]);

    addPatrolShape(520);

    title.onUpdate(() => {
        const b = Music.beat();
        title.scale = vec2(1 + b * 0.06 + (glitchT > 0 ? rand(-0.03, 0.03) : 0));
        title.pos = vec2(W / 2 + (glitchT > 0 ? rand(-10, 10) : 0), 170 + Math.sin(time() * 2) * 4);
        if (Music.beatCount !== lastBeat) {
            lastBeat = Music.beatCount;
            FX.ring(W / 2, 170, 120, 520, 0.9, { alpha: 0.25, w: 2 });
        }
        nextGlitch -= dt();
        if (nextGlitch <= 0) { glitchT = 0.18; nextGlitch = rand(2, 4); FX.aberr(0.5); }
        glitchT = Math.max(0, glitchT - dt());
    });
    onDraw(() => {
        FX.rain(W, H, 0.22);
        const g = glitchT > 0 ? 14 : 3;
        drawText({ text: "ONE LOUDER", size: 72, pos: vec2(W / 2 - g, 170), anchor: "center", color: DIM, opacity: 0.8 });
        drawText({ text: "ONE LOUDER", size: 72, pos: vec2(W / 2 + g, 172), anchor: "center", color: GREEN, opacity: 0.5 });
        FX.draw();
    });

    const begin = (fn) => { Sfx.play("start"); FX.flash(0.6); Music.play("theme"); fn(); };
    onKeyPress("space", () => begin(() => go("quietCheck", { reason: "" })));

    const off = onRealClick(() => {
        off();
        begin(() => go("micCheck"));
    });
    onSceneLeave(off);
});

// Tries to request the mic then shows the volume bar
scene("micCheck", () => {
    FX.enter();
    Music.setDuck(0.3);
    let status = "requesting"; // requesting, live
    let failMsg = "";
    let peak = 0;
    let peakAt = 0;

    const title = add([text("Microphone test", { size: 40 }), pos(W / 2, 70), anchor("center"), color(PINK)]);
    const info = add([text("", { size: 20, width: W - 120, align: "center" }), pos(W / 2, 130), anchor("center"), color(DIM)]);

    const dbText = add([text("", { size: 30 }), pos(W / 2, 395), anchor("center"), color(CYAN)]);
    const rawText = add([text("", { size: 16 }), pos(W / 2, 424), anchor("center"), color(DIM)]);
    const hint = add([text("", { size: 22, width: W - 140, align: "center" }), pos(W / 2, 450), anchor("center"), color(YELLOW)]);
    const procText = add([text("", { size: 16, width: W - 120, align: "center" }), pos(W / 2, 505), anchor("center"), color(DIM)]);

    addPatrolShape(560);

    info.text = "Waiting for microphone permission...";
    Mic.init().then((res) => {
        if (res.ok) {
            status = "live";
            Sfx.play("Ping");
            Input.setMode("Mic");
            Input.setMode("mic");
            info.text = Mic.deviceLabel;
            hint.text = "Press ENTER (or click) to play the stages";
            const s = Mic.settings;
            if (s) {
                const anyOn = s.echoCancellation === true || s.noiseSuppression === true || s.autoGainControl === true;
                if (anyOn) procText.color = PINK;
            }
        } else {
            go("quietCheck", { reason: res.message });
        }
    });

    onUpdate(() => {
        if (status !== "live") return;
        Input.update(dt(), false);
        FX.setLevel(Input.level * 0.6);
        Music.setLevel(Input.level);
        if (Input.level > 0.08 && rand(0, 1) < Input.level * 0.6) {
            FX.burst(BAR.x + BAR.w * Input.level, BAR.y + BAR.h / 2, 1, { dir: -Math.PI / 2, spread: 1.2, speed: 200, glyph: 0.6, size: 14, life: 0.7 });
        }
        if (Input.level > peak || time() - peakAt > 2) {
            peak = Input.level;
            peakAt = time();
        }

        dbText.text = "dial " + Input.dial.toFixed(1);
        rawText.text = Mic.db <= Mic.FLOOR_DB + 0.5
            ? "silence"
            : Mic.db.toFixed(1) + " dB   (" + Input.config.minDb + " to " + Input.config.maxDb + " dB maps to 0 to 11)";
    });

    onDraw(() => {
        FX.rain(W, H, 0.08 + (status === "live" ? Input.level * 0.3 : 0), 1 + (status === "live" ? Input.level * 3 : 0));
        drawDialBar({
            ...BAR,
            level: status === "live" ? Input.level : 0,
            peak: status === "live" ? peak : undefined,
        });
        FX.draw();
    });

    const play = () => { if (status === "live") { Sfx.play("click"); go("level"); } };
    onKeyPress("enter", play);
    onClick(play);
});

scene("quietCheck", ({ reason } = {}) => {
    FX.enter();
    Music.setDuck(0.6);
    Input.setMode("quiet");

    add([text("Quiet mode", { size: 40 }), pos(W / 2, 70), anchor("center"), color(CYAN)]);
    add([
        text(reason ? reason + " Switched to Quiet mode." : "No microphone needed.", { size: 20, width: W - 120, align: "center" }),
        pos(W / 2, 130), anchor("center"), color(DIM),
    ]);
    const dialText = add([text("", { size: 30 }), pos(W / 2, 395), anchor("center"), color(CYAN)]);
    add([
        text("Hold SPACE to turn it up. Let go to turn it down.", { size: 22, width: W - 140, align: "center" }),
        pos(W / 2, 450), anchor("center"), color(YELLOW),
    ]);
    add([
        text("Press M to try the microphone instead.", { size: 16 }),
        pos(W / 2, 505), anchor("center"), color(DIM),
    ]);
    add([
        text("Press ENTER (or click) to play the stages", { size: 22 }),
        pos(W / 2, 535), anchor("center"), color(CYAN),
    ]);

    addPatrolShape(580);

    onKeyPress("m", () => go("micCheck"));

    const play = () => { Sfx.play("click"); go("level"); };
    onKeyPress("enter", play);
    onClick(play);

    onUpdate(() => {
        Input.update(dt(), isKeyDown("space"));
        FX.setLevel(Input.level * 0.6);
        Music.setLevel(Input.level);
        dialText.text = "dial " + Input.dial.toFixed(1);
    });

    onDraw(() => {
        FX.rain(W, H, 0.08 + Input.level * 0.3, 1 + Input.level * 3);
        drawDialBar({ ...BAR, level: Input.level });
        FX.draw();
    });
});

scene("stage", ({ index = 0 } = {}) => {
    const stage = STAGES[index];
    const run = createRun(stage);
    Input.reset();

    const [lo, hi] = stage.band;

    add([
        text("STAGE " + stage.id + ": " + stage.name, { size: 34 }),
        pos(W / 2, 50), anchor("center"), color(PINK),
    ]);
    const timeText = add([text("", { size: 26 }), pos(W - 40, 50), anchor("right"), color(DIM)]);
    const banner = add([text("", { size: 40 }), pos(W / 2, 165), anchor("center"), color(YELLOW)]);

    add([
        text("TARGET", { size: 16 }),
        pos(BAR.x + (BAR.w * (lo + hi)) / 2 / 11, BAR.y - 24),
        anchor("center"), color(GREEN),
    ]);

    const dialText = add([text("", { size: 28 }), pos(W / 2, 368), anchor("center"), color(CYAN)]);
    add([
        text("Keep the dial between " + fmt(lo) + " and " + fmt(hi) + " for " + fmt(stage.hold) + " s", { size: 20 }),
        pos(W / 2, 408), anchor("center"), color(YELLOW),
    ]);

    add([
        text(Input.mode === "mic" ? "Mic: whisper, talk, shout" : "Quiet mode: hold SPACE", { size: 18 }),
        pos(W / 2, 530), anchor("center"), color(DIM),
    ]);
    add([text("R: restart   ESC: quit", { size: 14 }), pos(W / 2, 565), anchor("center"), color(DIM)]);

    const HB = { x: 280, y: 448, w: 400, h: 26 };

    const retry = () => go("stage", { index });
    const next = () => (index + 1 < STAGES.length ? go("stage", { index: index + 1 }) : go("done"));

    onKeyPress("r", retry);
    onKeyPress("escape", () => go("start"));
    onKeyPress("enter", () => {
        if (run.state === "success") next();
        else if (run.state === "fail") retry();
    });

    onUpdate(() => {
        Input.update(dt(), isKeyDown("space"));
        run.update(dt(), Input.dial);

        dialText.text = "dial " + Input.dial.toFixed(1);
        timeText.text = run.timeLeft === null ? "" : Math.ceil(run.timeLeft) + "s";

        switch (run.state) {
            case "intro":
                banner.text = "Get ready...";
                banner.color = YELLOW;
                break;
            case "playing":
                if (run.resetFlash > 0) { banner.text = "Start the hold again."; banner.color = PINK; }
                else if (run.inBand) { banner.text = "Hold..."; banner.color = GREEN; }
                else if (run.inGrace) { banner.text = "out of the zone"; banner.color = YELLOW; }
                else if (Input.dial < lo) { banner.text = "Louder"; banner.color = CYAN; }
                else { banner.text = "Quieter!"; banner.color = PINK; }
                break;
            case "success":
                banner.text = "STAGE CLEARED";
                banner.color = GREEN;
                if (run.stateTime > 1.8) next();
                break;
            case "fail":
                banner.text = "Time's up. Try again!";
                banner.color = PINK;
                if (run.stateTime > 2) retry();
                break;
        }
    });

    onDraw(() => {
        drawDialBar({
            ...BAR,
            level: Input.level,
            band: stage.band,
            inBand: run.state === "playing" && run.inBand,
        });

        drawRect({ pos: vec2(HB.x, HB.y), width: HB.w, height: HB.h, color: PANEL, radius: 6 });
        const hw = HB.w * run.progress;
        if (hw > 1) {
            drawRect({ pos: vec2(HB.x, HB.y), width: hw, height: HB.h, color: run.inGrace ? YELLOW : GREEN, radius: 6 });
        }
        drawRect({
            pos: vec2(HB.x, HB.y), width: HB.w, height: HB.h,
            fill: false, outline: { width: 3, color: EDGE }, radius: 6,
        });
    });
});

scene("done", () => {
    FX.enter();
    Music.setDuck(1);
    Music.setStage(10);
    Music.setLevel(0.8);
    Sfx.play("win");
    FX.slam(1.5);
    FX.flash(1);

    const heading = add([text("All stages cleared!", { size: 52 }), pos(W / 2, 200), anchor("center"), color(GREEN), scale(0)]);
    const card = add([text("Because it goes to 11.", { size: 40 }), pos(W / 2, 290), anchor("center"), color(PINK), opacity(0)]);
    add([text("Press ENTER or click to go back to the title", { size: 22 }), pos(W / 2, 440), anchor("center"), color(YELLOW)]);
    addPatrolShape(540);

    let age = 0, confettiT = 0;
    onUpdate(() => {
        const d = FX.dt;
        age += d;
        const u = Math.min(1, age / 0.5);
        heading.scale = vec2(u * (1 + 0.3 * Math.sin(u * Math.PI)));
        card.opacity = Math.min(1, Math.max(0, (age - 0.8) / 0.5));
        confettiT -= d;
        if (confettiT <= 0 && age < 6) {
            FX.burst(rand(120, W - 120), rand(-20, 60), 14, { dir: Math.PI / 2, spread: 0.7, speed: 260, g: 260, glyph: 0.5, life: 2.2, size: 18 });
            confettiT = 0.18;
        }
    });
    onDraw(() => { FX.rain(W, H, 0.25, 1.5); FX.draw(); });

    const back = () => { Sfx.play("click"); go("start"); };
    onKeyPress("enter", back);
    onClick(back);
});

go("start");