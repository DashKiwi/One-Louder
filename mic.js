const Mic = (() => {
    const FLOOR_DB = -90;

    const state = {
        ready: false,
        ctx: null,
        stream: null,
        analyser: null,
        buf: null,
        rms: 0,
        db: FLOOR_DB,
        deviceLabel: "",
        settings: null, // what the browser actually applied (to confirm processing is off) 
        error: null,
        };

    function describeError(err) {
        const name = err && err.name;
        if (name === "NotAllowedError" || name === "SecurityError") {
        return { reason: "denied", message: "Microphone access was blocked." };
        }
        if (name === "NotFoundError" || name === "OverconstrainedError") {
        return { reason: "no-device", message: "No microphone was found." };
        }
        if (name === "NotReadableError") {
        return { reason: "busy", message: "The microphone is in use by another app." };
        }
        return { reason: "error", message: (err && err.message) || "Could not start the microphone." };
    }

  async function init() {
    if (state.ready) return { ok: true };
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            state.error = {
            reason: "unsupported",
            message: "Microphone not available here (needs https or localhost).",
            };
            return { ok: false, ...state.error };
        }
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            state.ctx = new AC();
            if (state.ctx.state === "suspended") await state.ctx.resume();

            // All browser voice processing OFF so it does not remove whispers and shouts from the input.
            state.stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false,
            },
            video: false,
            });

            const track = state.stream.getAudioTracks()[0];
            state.deviceLabel = (track && track.label) || "Unknown microphone";
            state.settings = track && track.getSettings ? track.getSettings() : null;

            const source = state.ctx.createMediaStreamSource(state.stream);
            state.analyser = state.ctx.createAnalyser();
            state.analyser.fftSize = 2048;
            state.analyser.smoothingTimeConstant = 1; // Smoothing can be done later don't even worry g because it was causing some weird stuff
            source.connect(state.analyser);
            state.buf = new Float32Array(state.analyser.fftSize);

            state.ready = true;
            state.error = null;
            return { ok: true };
        } catch (err) {
            state.error = describeError(err);
            if (state.ctx) {
            try { await state.ctx.close(); } catch (_) {}
            state.ctx = null;
            }
            return { ok: false, ...state.error };
        }
    }

    function update() {
        if (!state.ready) return;
        state.analyser.getFloatTimeDomainData(state.buf);
        let sum = 0;
        for (let i = 0; i < state.buf.length; i++) sum += state.buf[i] * state.buf[i];
        const rms = Math.sqrt(sum / state.buf.length);
        state.rms = rms;
        state.db = rms > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(rms)) : FLOOR_DB;
    }

    return {
        FLOOR_DB,
        init,
        update,
        get ready() { return state.ready; },
        get rms() { return state.rms; },
        get db() { return state.db; },
        get deviceLabel() { return state.deviceLabel; },
        get settings() { return state.settings; },
        get error() { return state.error; },
        get ctx() { return state.ctx; },
        };
})();