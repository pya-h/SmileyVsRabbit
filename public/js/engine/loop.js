import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './constants.js';

export function resizeHiDpiCanvas(canvas, ctx) {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const displayW = Math.max(1, Math.round(rect.width * dpr));
    const displayH = Math.max(1, Math.round(rect.height * dpr));

    if (canvas.width !== displayW || canvas.height !== displayH) {
        canvas.width = displayW;
        canvas.height = displayH;
    }

    const scaleX = displayW / LOGICAL_WIDTH;
    const scaleY = displayH / LOGICAL_HEIGHT;
    const fitScale = Math.min(scaleX, scaleY);
    const offsetX = (displayW - LOGICAL_WIDTH * fitScale) * 0.5;
    const offsetY = (displayH - LOGICAL_HEIGHT * fitScale) * 0.5;

    ctx.setTransform(fitScale, 0, 0, fitScale, offsetX, offsetY);
    return { dpr, fitScale, width: displayW, height: displayH };
}

export class FixedLoop {
    constructor(stepFn, renderFn, fixedDt = 1 / 60) {
        this.stepFn = stepFn;
        this.renderFn = renderFn;
        this.fixedDt = fixedDt;
        this.running = false;
        this.rafId = 0;
        this.lastMs = 0;
        this.accumulator = 0;
    }

    start() {
        if (this.running) {
            return;
        }
        this.running = true;
        this.lastMs = performance.now();
        const tick = (nowMs) => {
            if (!this.running) {
                return;
            }
            const frameSec = Math.min(0.1, Math.max(0, (nowMs - this.lastMs) / 1000));
            this.lastMs = nowMs;
            this.accumulator += frameSec;

            while (this.accumulator >= this.fixedDt) {
                this.stepFn(this.fixedDt, nowMs);
                this.accumulator -= this.fixedDt;
            }
            this.renderFn(this.accumulator / this.fixedDt, nowMs);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }

    stop() {
        this.running = false;
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
        }
    }
}
