import { clamp, lerp } from './morph.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants.js';

export class Camera {
    constructor() {
        this.x = LOGICAL_WIDTH * 0.5;
        this.y = LOGICAL_HEIGHT * 0.5;
        this.zoom = 1.0;
        this.shakeMagnitude = 0;
        this.shakeMsRemaining = 0;
        this.shakeTotalMs = 1;
        this.phase = 0;
    }

    addShake(magnitude, durationMs = 240) {
        this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
        this.shakeMsRemaining = Math.max(this.shakeMsRemaining, durationMs);
        this.shakeTotalMs = Math.max(this.shakeTotalMs, durationMs);
    }

    update(dt, focusPoint = null, targetZoom = 1.0) {
        const dtMs = dt * 1000;
        this.phase += dt * 46;

        const safeTargetZoom = Math.max(1.0, targetZoom);
        const minTargetX = (LOGICAL_WIDTH * 0.5) / safeTargetZoom;
        const maxTargetX = LOGICAL_WIDTH - minTargetX;
        const minTargetY = (LOGICAL_HEIGHT * 0.5) / safeTargetZoom;
        const maxTargetY = LOGICAL_HEIGHT - minTargetY;

        const targetX = focusPoint ? clamp(focusPoint.x, minTargetX, maxTargetX) : LOGICAL_WIDTH * 0.5;
        const targetY = focusPoint ? clamp(focusPoint.y - 45, minTargetY, maxTargetY) : LOGICAL_HEIGHT * 0.5;
        const blend = 1 - Math.exp(-8 * dt);

        this.zoom = lerp(this.zoom, safeTargetZoom, blend);
        const curMinX = (LOGICAL_WIDTH * 0.5) / this.zoom;
        const curMaxX = LOGICAL_WIDTH - curMinX;
        const curMinY = (LOGICAL_HEIGHT * 0.5) / this.zoom;
        const curMaxY = LOGICAL_HEIGHT - curMinY;

        this.x = clamp(lerp(this.x, targetX, blend), curMinX, curMaxX);
        this.y = clamp(lerp(this.y, targetY, blend), curMinY, curMaxY);

        if (this.shakeMsRemaining > 0) {
            this.shakeMsRemaining = Math.max(0, this.shakeMsRemaining - dtMs);
            if (this.shakeMsRemaining === 0) {
                this.shakeMagnitude = 0;
            }
        }
    }

    applyTransform(ctx) {
        let shakeX = 0;
        let shakeY = 0;
        if (this.shakeMsRemaining > 0) {
            const decay = this.shakeMsRemaining / this.shakeTotalMs;
            const amp = this.shakeMagnitude * decay;
            shakeX = Math.sin(this.phase * 1.7) * amp;
            shakeY = Math.cos(this.phase * 2.3) * amp * 0.85;
        }

        ctx.translate(LOGICAL_WIDTH * 0.5 + shakeX, LOGICAL_HEIGHT * 0.5 + shakeY);
        ctx.scale(this.zoom, this.zoom);
        ctx.translate(-this.x, -this.y);
    }
}
