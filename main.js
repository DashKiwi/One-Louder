const W = 960;
const H = 600;

const k = kaplay({
    width: W,
    height: H,
    background: [7, 6, 13],
    letterbox: true,
    global: true,
    crisp: true,
});

const PINK = rgb(255, 60, 172);
const CYAN = rgb(60, 240, 255);
const YELLOW = rgb(255, 230, 80);
const GREEN = rgb(80, 255, 140);
const DIM = rgb(120, 116, 150);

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
    drawRect({ pos: vec2(x, y), width: w, height: h, color: rgb(24, 22, 40), radius: 8 });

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
        fill: false, outline: { width: 3, color: rgb(90, 84, 130) }, radius: 8,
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

    onKeyPress("space", () => go("quietCheck", { reason: "" }));

    const off = onRealClick(() => {
        off();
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

    const play = () => { if (status === "live") go("stage", { index: 0 }); };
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

    const play = () => go("stage", { index: 0 });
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
        pos(W / 2, 408), anchor("center"), color(rgb(200, 196, 230)),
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

        drawRect({ pos: vec2(HB.x, HB.y), width: HB.w, height: HB.h, color: rgb(24, 22, 40), radius: 6 });
        const hw = HB.w * run.progress;
        if (hw > 1) {
            drawRect({ pos: vec2(HB.x, HB.y), width: hw, height: HB.h, color: run.inGrace ? YELLOW : GREEN, radius: 6 });
        }
        drawRect({
            pos: vec2(HB.x, HB.y), width: HB.w, height: HB.h,
            fill: false, outline: { width: 3, color: rgb(90, 84, 130) }, radius: 6,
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