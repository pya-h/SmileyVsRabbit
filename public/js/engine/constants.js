export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

export const PLAYFIELD_BOUNDS = Object.freeze({
    MIN_X: 0.08,
    MAX_X: 0.92,
    MIN_Y: 0.42,
    MAX_Y: 0.88,
});

export const DEPTH_SCALE = Object.freeze({
    MIN: 0.91,
    MAX: 1.05,
});

export const MOVEMENT_PHYSICS = Object.freeze({
    SPEED_X: 0.44,
    SPEED_Y: 0.24,
    ACCEL: 18,
    DAMPING: 14,
});

/// Consistent ink outline stroke ratio derived from @cocopry 043.tgs vector outlines (~1.8% of head width).
export const BASE_INK_WIDTH = 2.75;
export const CHARACTER_BASE_SCALE = 1.08;

export const CLASH_FREEZE_MS = 140;
export const WHIFF_DURATION_MS = 380;
export const EMOTE_DURATION_MS = 1400;

export const ACTION_CATALOG = Object.freeze({
    KISS: { id: 'KISS', reachX: 0.15, reachY: 0.09, windupMs: 95, durationMs: 1550 },
    BITE: { id: 'BITE', reachX: 0.15, reachY: 0.09, windupMs: 100, durationMs: 1700 },
    SWALLOW: { id: 'SWALLOW', reachX: 0.16, reachY: 0.10, windupMs: 120, durationMs: 2150 },
    HIT: { id: 'HIT', reachX: 0.16, reachY: 0.09, windupMs: 85, durationMs: 1500 },
    HAMMER: { id: 'HAMMER', reachX: 0.18, reachY: 0.10, windupMs: 135, durationMs: 1900 },
    HUG: { id: 'HUG', reachX: 0.15, reachY: 0.09, windupMs: 95, durationMs: 1750 },
    BED: { id: 'BED', reachX: 0.17, reachY: 0.10, windupMs: 130, durationMs: 2350 },
    PINCH: { id: 'PINCH', reachX: 0.15, reachY: 0.09, windupMs: 100, durationMs: 1700 },
    POUNCE: { id: 'POUNCE', reachX: 0.21, reachY: 0.10, windupMs: 105, durationMs: 1750 },
    MASSAGE: { id: 'MASSAGE', reachX: 0.16, reachY: 0.09, windupMs: 110, durationMs: 2050 },
    HEART_THROW: { id: 'HEART_THROW', reachX: 0.20, reachY: 0.10, windupMs: 120, durationMs: 1850 },
    CARROT_FEED: { id: 'CARROT_FEED', reachX: 0.16, reachY: 0.09, windupMs: 100, durationMs: 1800 },
});

export function depthScaleForY(normY) {
    const t = Math.max(
        0,
        Math.min(1, (normY - PLAYFIELD_BOUNDS.MIN_Y) / (PLAYFIELD_BOUNDS.MAX_Y - PLAYFIELD_BOUNDS.MIN_Y)),
    );
    return DEPTH_SCALE.MIN + (DEPTH_SCALE.MAX - DEPTH_SCALE.MIN) * t;
}

export function normToWorld(normX, normY) {
    return {
        x: normX * LOGICAL_WIDTH,
        y: normY * LOGICAL_HEIGHT,
    };
}
