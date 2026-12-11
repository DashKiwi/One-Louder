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
const DIM = rgb(120, 116, 150);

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
    // Display range is -60 dB (quiet room) 0 dB (clipping). In theory atleast
    const BAR_X = 80;
    const BAR_Y = 250;
    const BAR_W = W - 160;
    const BAR_H = 56;
    const DB_MIN = -60;
    const DB_MAX = 0;
    const toFrac = (db) => clamp((db - DB_MIN) / (DB_MAX - DB_MIN), 0, 1);

    let status = "requesting"; // requesting, live
    let failMsg = "";
    let peakDb = Mic.FLOOR_DB;
    let peakAt = 0;
    let minDb = 0; // quietest seen since live (for a rough room-noise estimate)

    const title = add([text("Microphone test", { size: 40 }), pos(W / 2, 70), anchor("center"), color(PINK)]);
    const info = add([text("", { size: 20, width: W - 120, align: "center" }), pos(W / 2, 130), anchor("center"), color(DIM)]);

    const dbText = add([text("", { size: 30 }), pos(W / 2, 395), anchor("center"), color(CYAN)]);
    const hint = add([text("", { size: 22, width: W - 140, align: "center" }), pos(W / 2, 450), anchor("center"), color(YELLOW)]);
    const procText = add([text("", { size: 16, width: W - 120, align: "center" }), pos(W / 2, 505), anchor("center"), color(DIM)]);

    addPatrolShape(560);

    info.text = "Waiting for microphone permission...";
    Mic.init().then((res) => {
        if (res.ok) {
        status = "live";
        info.text = Mic.deviceLabel;
        const s = Mic.settings;
        if (s) {
            const anyOn = s.echoCancellation === true || s.noiseSuppression === true || s.autoGainControl === true;
            if (anyOn) procText.color = PINK;
        }
        } else {
            go("quietCheck", {reason: res.message});
        }
    });

    onUpdate(() => {
        if (status !== "live") return;
        Mic.update();
        const db = Mic.db;
        if (db > peakDb || time() - peakAt > 2) {
        peakDb = db;
        peakAt = time();
        }
        if (db > Mic.FLOOR_DB + 1) minDb = Math.min(minDb, db);

        dbText.text = db <= Mic.FLOOR_DB + 0.5 ? "-inf dB (silence)" : db.toFixed(1) + " dB";
    });

    onDraw(() => {
        // bar and background frame
        drawRect({ pos: vec2(BAR_X, BAR_Y), width: BAR_W, height: BAR_H, color: rgb(24, 22, 40), radius: 8 });

        if (status === "live") {
        const frac = toFrac(Mic.db);
        const fillW = BAR_W * frac;
        // changing colours as it gets louder
        const c = frac < 0.6 ? CYAN : frac < 0.85 ? YELLOW : PINK;
        if (fillW > 1) {
            drawRect({ pos: vec2(BAR_X, BAR_Y), width: fillW, height: BAR_H, color: c, radius: 8 });
        }
        // a marker for the peak volume
        const px = BAR_X + BAR_W * toFrac(peakDb);
        drawRect({ pos: vec2(px - 2, BAR_Y - 8), width: 4, height: BAR_H + 16, color: rgb(255, 255, 255) });
        }

        drawRect({
        pos: vec2(BAR_X, BAR_Y), width: BAR_W, height: BAR_H,
        fill: false, outline: { width: 3, color: rgb(90, 84, 130) }, radius: 8,
        });

        for (let db = DB_MIN; db <= DB_MAX; db += 10) {
        const x = BAR_X + BAR_W * toFrac(db);
        drawRect({ pos: vec2(x - 1, BAR_Y + BAR_H + 4), width: 2, height: 8, color: DIM });
        drawText({
            text: String(db), size: 14, pos: vec2(x, BAR_Y + BAR_H + 26), anchor: "center", color: DIM,
        });
        }
    });
});

go("start");

scene("quietCheck", ({ reason } = {}) => {
    const BAR_X = 80;
    const BAR_Y = 250;
    const BAR_W = W - 160;
    const BAR_H = 56;

    Quiet.reset();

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

    addPatrolShape(560);

    onKeyPress("m", () => go("micCheck"));

    onUpdate(() => {
        Quiet.update(dt(), isKeyDown("space"));
        dialText.text = "dial " + (Quiet.level * 11).toFixed(1);
    });

    onDraw(() => {
        const frac = Quiet.level;
        drawRect({ pos: vec2(BAR_X, BAR_Y), width: BAR_W, height: BAR_H, color: rgb(24, 22, 40), radius: 8 });
        const fillW = BAR_W * frac;
        if (fillW > 1) {
            const c = frac < 0.6 ? CYAN : frac < 0.85 ? YELLOW : PINK;
            drawRect({ pos: vec2(BAR_X, BAR_Y), width: fillW, height: BAR_H, color: c, radius: 8 });
        }
        drawRect({
            pos: vec2(BAR_X, BAR_Y), width: BAR_W, height: BAR_H,
            fill: false, outline: { width: 3, color: rgb(90, 84, 130) }, radius: 8,
        });
        for (let n = 0; n <= 11; n++) {
            const x = BAR_X + BAR_W * (n / 11);
            drawRect({ pos: vec2(x - 1, BAR_Y + BAR_H + 4), width: 2, height: 8, color: DIM });
            drawText({
                text: String(n), size: 14, pos: vec2(x, BAR_Y + BAR_H + 26), anchor: "center",
                color: n === 11 ? PINK : DIM,
        });
        }
    });
});