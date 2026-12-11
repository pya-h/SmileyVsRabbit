import { clamp, lerp } from './morph.js';

export function windowT(t, start, end) {
    if (end <= start) {
        return t >= end ? 1 : 0;
    }
    return clamp((t - start) / (end - start), 0, 1);
}

/**
 * Evaluate numeric or object tracks across sorted keyframes [{ t, val, ease? }].
 */
export function evalTrack(keyframes, t) {
    if (!keyframes || keyframes.length === 0) {
        return 0;
    }
    const clampedT = clamp(t, 0, 1);
    if (clampedT <= keyframes[0].t) {
        return cloneValue(keyframes[0].val);
    }
    const last = keyframes[keyframes.length - 1];
    if (clampedT >= last.t) {
        return cloneValue(last.val);
    }

    for (let i = 0; i < keyframes.length - 1; i++) {
        const a = keyframes[i];
        const b = keyframes[i + 1];
        if (clampedT >= a.t && clampedT <= b.t) {
            const span = b.t - a.t;
            const rawAlpha = span > 0 ? (clampedT - a.t) / span : 1;
            const alpha = b.ease ? b.ease(rawAlpha) : rawAlpha;
            return interpolateValue(a.val, b.val, alpha);
        }
    }
    return cloneValue(last.val);
}

function cloneValue(val) {
    if (typeof val === 'number') {
        return val;
    }
    if (Array.isArray(val)) {
        return [...val];
    }
    return { ...val };
}

function interpolateValue(a, b, alpha) {
    if (typeof a === 'number' && typeof b === 'number') {
        return lerp(a, b, alpha);
    }
    const result = {};
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
        const va = a[key] ?? 0;
        const vb = b[key] ?? 0;
        result[key] = typeof va === 'number' && typeof vb === 'number' ? lerp(va, vb, alpha) : alpha < 0.5 ? va : vb;
    }
    return result;
}
