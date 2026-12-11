export function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
    return a + (b - a) * t;
}

export function easeOutQuad(t) {
    const k = clamp(t, 0, 1);
    return 1 - (1 - k) * (1 - k);
}

export function easeInQuad(t) {
    const k = clamp(t, 0, 1);
    return k * k;
}

export function easeInOutCubic(t) {
    const k = clamp(t, 0, 1);
    return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
}

export function easeOutBack(t, overshoot = 1.70158) {
    const k = clamp(t, 0, 1) - 1;
    return 1 + (overshoot + 1) * k * k * k + overshoot * k * k;
}

export function easeOutElastic(t) {
    const k = clamp(t, 0, 1);
    if (k === 0 || k === 1) {
        return k;
    }
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * c4) + 1;
}

export function steppedCel(t, steps = 10) {
    const k = clamp(t, 0, 1);
    return Math.floor(k * steps) / steps;
}

/**
 * Create a smooth cubic-Bezier node for contour morphing.
 * Coordinates are relative to head origin; handles (ix, iy) and (ox, oy) are relative to (x, y).
 */
export function bezierNode(x, y, ix, iy, ox, oy) {
    return { x, y, ix, iy, ox, oy };
}

export function cloneNodes(nodes) {
    return nodes.map((n) => ({ ...n }));
}

export function lerpNodes(nodesA, nodesB, t) {
    const k = clamp(t, 0, 1);
    const out = new Array(nodesA.length);
    for (let i = 0; i < nodesA.length; i++) {
        const a = nodesA[i];
        const b = nodesB[i];
        out[i] = {
            x: lerp(a.x, b.x, k),
            y: lerp(a.y, b.y, k),
            ix: lerp(a.ix, b.ix, k),
            iy: lerp(a.iy, b.iy, k),
            ox: lerp(a.ox, b.ox, k),
            oy: lerp(a.oy, b.oy, k),
        };
    }
    return out;
}

export function blendShapeTable(baseNodes, shapeTable, weights) {
    let result = cloneNodes(baseNodes);
    if (!weights) {
        return result;
    }
    for (const [name, weight] of Object.entries(weights)) {
        const w = clamp(weight || 0, 0, 1);
        const target = shapeTable[name];
        if (w > 0.001 && target) {
            result = lerpNodes(result, target, w);
        }
    }
    return result;
}

export class SpringDamper {
    constructor(initial = 0) {
        this.value = initial;
        this.velocity = 0;
    }

    update(target, stiffness, damping, dt) {
        const safeDt = Math.min(0.05, dt);
        const force = (target - this.value) * stiffness;
        this.velocity = (this.velocity + force * safeDt) * Math.exp(-damping * safeDt);
        this.value += this.velocity * safeDt;
        return this.value;
    }

    reset(value = 0) {
        this.value = value;
        this.velocity = 0;
    }
}
