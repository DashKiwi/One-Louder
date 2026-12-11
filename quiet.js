const Quiet = (() => {
    const RISE_SECONDS = 2.5;
    const FALL_SECONDS = 1.7;

    const state = { level: 0 };

    return {
        RISE_SECONDS,
        FALL_SECONDS,
        reset() { state.level = 0; },
        update(dt, held) {
        const step = dt / (held ? RISE_SECONDS : -FALL_SECONDS);
        state.level = Math.min(1, Math.max(0, state.level + step));
        },
        get level() { return state.level; },
    };
})();