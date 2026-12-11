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

function drawVerticalDial({ level, band, inBand }) {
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
    }

    let lidIsTarget = false;
    if (band) {
        const hi = broken ? band[1] : Math.min(band[1], 10);
        lidIsTarget = !broken && band[1] > 10;
        if (hi > band[0]) {
            const by = yOf(hi);
            const bh = (hi - band[0]) * unit;
            drawRect({ pos: vec2(x, by), width: w, height: bh, color: GREEN, opacity: 0.3 });
            drawRect({ pos: vec2(x, by), width: w, height: bh, fill: false, outline: { width: 3, color: GREEN } });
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

    drawRect({ pos: vec2(x - 8, yOf(dial) - 2), width: w + 16, height: 4, color: PINK });

    popTransform();
}

scene("level", () => {
    Input.reset();

    const obstacles = STAGES.map((stage, n) => ({
        stage, n, pitch: 1 + n * 0.07, x: 900 + n * OBSTACLE_GAP,
    }));
    let wx = 0;
    let speed = RUN_SPEED;
    let idx = 0;
    let run = null;
    let loop = null;

    const stopLoop = () => { if (loop) { loop.stop(); loop = null; } };
    onSceneLeave(stopLoop);

    const titleText = add([text("", { size: 34 }), pos(40, 40), color(PINK)]);
    const blurbText = add([text("", { size: 20 }), pos(40, 80), color(DIM)]);
    const banner = add([text("", { size: 40 }), pos((W - PANEL_W) / 2, 130), anchor("center"), color(YELLOW)]);
    const dialText = add([text("", { size: 26 }), pos(W - PANEL_W / 2, 100), anchor("center"), color(CYAN)]);
    const timeText = add([text("", { size: 24 }), pos(W - PANEL_W / 2, 580), anchor("center"), color(DIM)]);
    add([text("R: restart   N: music   ESC: quit", { size: 14 }), pos(40, 575), color(DIM)]);

    onKeyPress("r", () => go("level"));
    onKeyPress("n", () => Music.toggle());
    onKeyPress("escape", () => go("start"));

    onUpdate(() => {
        const d = dt();
        Input.update(d, isKeyDown("space"));
        dialText.text = "dial " + Input.dial.toFixed(1);

        const ob = obstacles[idx];
        if (!ob) return;
        titleText.text = "> STAGE " + ob.stage.id + "/" + STAGES.length + ": " + ob.stage.name;
        blurbText.text = ob.stage.blurb;

        const dist = ob.x - wx;
        if (!run && dist <= APPROACH) {
            run = createRun(ob.stage);
            Sfx.once(Sfx.nameFor(ob.stage, "approach"), "approach", ob.pitch); // just before you reach it
        }
        if (run) run.update(d, Input.dial);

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

        if (run) {
            if (run.state === "playing" && !loop) {
                loop = Sfx.loop(Sfx.nameFor(ob.stage, "during"), ob.pitch);
            }
            if (run.state === "success" && !run.escaped) {
                run.escaped = true;
                stopLoop();
                Sfx.once(Sfx.nameFor(ob.stage, "escape"), "escape", ob.pitch);
            }
            if (run.state === "fail" && !run.failed) {
                run.failed = true;
                stopLoop();
                Sfx.fail();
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
                else if (Input.dial < run.band[0]) { banner.text = "Louder"; banner.color = CYAN; }
                else { banner.text = "Quieter!"; banner.color = PINK; }
                break;
            case "success":
                banner.text = "ACCESS GRANTED"; banner.color = GREEN;
                if (run.stateTime > 1.2) {
                    idx++;
                    run = null;
                    banner.text = "";
                    if (idx >= obstacles.length) go("done");
                }
                break;
            case "fail":
                banner.text = "ACCESS DENIED. Restarting..."; banner.color = PINK;
                if (run.stateTime > 2) go("level");
                break;
        }

        timeText.text = run && run.timeLeft !== null ? Math.ceil(run.timeLeft) + "s" : "";
    });

    onDraw(() => {
        const sx = (p) => WATT_X + (p - wx);

        // parallax
        const FAR = 140;
        const base = -((wx * 0.3) % FAR);
        const first = Math.floor((wx * 0.3) / FAR);
        for (let n = 0; n < Math.ceil(W / FAR) + 1; n++) {
            const h = 60 + (((first + n) * 37) % 5) * 28;
            drawRect({ pos: vec2(base + n * FAR, GROUND_Y + 24 - h), width: FAR - 14, height: h, color: rgb(0, 24, 8) });
        }

        // ground
        drawRect({ pos: vec2(0, GROUND_Y + 24), width: W, height: H, color: rgb(0, 12, 4) });
        drawRect({ pos: vec2(0, GROUND_Y + 24), width: W, height: 3, color: GREEN });
        for (let gx = -(wx % 80); gx < W; gx += 80) {
            drawRect({ pos: vec2(gx, GROUND_Y + 44), width: 36, height: 3, color: EDGE });
        }

        // obstacles
        obstacles.forEach((o, n) => {
            const ox = sx(o.x);
            if (ox > W || ox + OBSTACLE_W < 0) return;
            const done = n < idx;
            if (ASSETS.obstacle) {
                drawSprite({ sprite: "obstacle", pos: vec2(ox, GROUND_Y + 24), anchor: "botleft", opacity: done ? 0.3 : 1 });
            } else {
                drawRect({
                    pos: vec2(ox, GROUND_Y + 24 - 120), width: OBSTACLE_W, height: 120, radius: 4,
                    color: done ? rgb(0, 14, 5) : rgb(0, 40, 14),
                    outline: { width: 3, color: done ? DIM : GREEN },
                });
            }
            drawText({
                text: "#" + o.stage.id + " " + o.stage.name, size: 18,
                pos: vec2(ox + OBSTACLE_W / 2, GROUND_Y - 120), anchor: "center", color: done ? DIM : YELLOW,
            });
        });

        // Watt
        const bob = Math.sin(wx * 0.08) * 3;
        if (ASSETS.watt) {
            drawSprite({ sprite: "watt", pos: vec2(WATT_X, GROUND_Y + 24 + bob), anchor: "bot" });
        } else {
            drawRect({ pos: vec2(WATT_X, GROUND_Y + bob), width: 48, height: 48, anchor: "center", color: GREEN, radius: 4 });
            drawRect({ pos: vec2(WATT_X + 8, GROUND_Y - 6 + bob), width: 8, height: 8, anchor: "center", color: BG });
        }

        // right panel + bar
        drawRect({ pos: vec2(W - PANEL_W, 0), width: PANEL_W, height: H, color: BG });
        drawRect({ pos: vec2(W - PANEL_W, 0), width: 3, height: H, color: EDGE });
        drawVerticalDial({
            level: Input.level,
            band: run ? run.band : null,
            inBand: !!(run && run.state === "playing" && run.inBand),
        });

        for (let y = 0; y < H; y += 4) {
            drawRect({ pos: vec2(0, y), width: W, height: 1, color: BG, opacity: 0.25 });
        }
    });
});

scene("start", () => {
    add([text("ONE LOUDER", { size: 72 }), pos(W / 2, 170), anchor("center"), color(PINK)]);
    add([text("mic test build", { size: 22 }), pos(W / 2, 225), anchor("center"), color(DIM)]);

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

    addPatrolShape(520);

    onKeyPress("space", () => { Music.play("theme"); go("quietCheck", { reason: "" }); });

    const off = onRealClick(() => {
        off();
        Music.play("theme");
        go("micCheck");
    });
    onSceneLeave(off);
});

// Tries to request the mic then shows the volume bar
scene("micCheck", () => {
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
        drawDialBar({
            ...BAR,
            level: status === "live" ? Input.level : 0,
            peak: status === "live" ? peak : undefined,
        });
    });

    const play = () => { if (status === "live") go("level"); };
    onKeyPress("enter", play);
    onClick(play);
});

scene("quietCheck", ({ reason } = {}) => {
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

    const play = () => go("level");
    onKeyPress("enter", play);
    onClick(play);

    onUpdate(() => {
        Input.update(dt(), isKeyDown("space"));
        dialText.text = "dial " + Input.dial.toFixed(1);
    });

    onDraw(() => drawDialBar({ ...BAR, level: Input.level }));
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
    add([text(stage.blurb, { size: 20 }), pos(W / 2, 92), anchor("center"), color(DIM)]);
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
    add([text("All stages cleared!", { size: 52 }), pos(W / 2, 240), anchor("center"), color(GREEN)]);
    add([text("Press ENTER or click to go back to the title", { size: 22 }), pos(W / 2, 400), anchor("center"), color(YELLOW)]);
    onKeyPress("enter", () => go("start"));
    onClick(() => go("start"));
    addPatrolShape(520);
});

go("start");