import { PALETTE } from '../engine/palette.js';
import { drawHeartShape } from '../engine/particles.js';
import { traceCapsule } from '../engine/ink-renderer.js';

export function drawCarrotMallet(ctx, x, y, angle, scale = 1, inkWidth = 4.0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // green 3-leaf tuft behind top of carrot matching #35 / RaniRabbit #044
    ctx.fillStyle = PALETTE.CARROT_LEAF;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    for (const leafAngle of [-0.42, 0, 0.42]) {
        ctx.save();
        ctx.translate(0, -54);
        ctx.rotate(leafAngle);
        ctx.beginPath();
        ctx.ellipse(0, -14, 7.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    // oversized plump orange carrot mallet body
    const traceCarrot = (c) => {
        c.beginPath();
        c.moveTo(-24, -50);
        c.bezierCurveTo(-28, -58, 28, -58, 24, -50);
        c.bezierCurveTo(22, -6, 14, 42, 0, 60);
        c.bezierCurveTo(-14, 42, -22, -6, -24, -50);
        c.closePath();
    };
    traceCarrot(ctx);
    ctx.fillStyle = PALETTE.CARROT_ORANGE;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.CARROT_SHADE;
    ctx.fillRect(-30, -60, 14, 130);
    ctx.restore();

    traceCarrot(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    // signature horizontal carrot ridge ticks
    ctx.lineWidth = inkWidth * 0.65;
    for (const [rx, ry, rw] of [
        [-12, -32, 13],
        [4, -18, 12],
        [-10, 2, 11],
        [2, 20, 9],
    ]) {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rw * 0.5, ry + 3, rx + rw, ry);
        ctx.stroke();
    }

    ctx.restore();
}

export function drawSwingSmearArc(ctx, x, y, radius, startAngle, endAngle, alpha = 0.85, inkWidth = 3.2) {
    if (alpha <= 0.02) {
        return;
    }
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.arc(0, 0, radius, startAngle, endAngle);
    ctx.arc(0, 0, radius * 0.64, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius, startAngle, endAngle);
    ctx.lineWidth = inkWidth * 0.72;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.82, startAngle + 0.12, endAngle - 0.12);
    ctx.lineWidth = inkWidth * 0.5;
    ctx.stroke();
    ctx.restore();
}

export function drawBedHeadboard(ctx, x, y, scale = 1, inkWidth = 4.2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // wooden headboard matching Spoiled_Rabbit #18 & Sptlee #103
    const traceHeadboard = (c) => {
        c.beginPath();
        c.roundRect(-124, -148, 248, 110, 22);
    };
    traceHeadboard(ctx);
    ctx.fillStyle = PALETTE.BED_WOOD;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.BED_WOOD_SHADE;
    ctx.fillRect(-124, -148, 248, 12);
    ctx.fillRect(-124, -76, 248, 40);
    ctx.restore();

    traceHeadboard(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    // white bed sheet + puffy deep-blue pillow
    ctx.beginPath();
    ctx.roundRect(-114, -74, 228, 72, 16);
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -82, 82, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.BED_PILLOW;
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

export function drawBedBlanket(ctx, x, y, tuckProgress = 1, scale = 1, inkWidth = 4.2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const topY = -56 + (1 - tuckProgress) * 42;
    const traceBlanket = (c) => {
        c.beginPath();
        c.moveTo(-124, topY + 12);
        c.bezierCurveTo(-56, topY - 12, 56, topY - 10, 124, topY + 12);
        c.lineTo(124, 6);
        c.quadraticCurveTo(124, 18, 108, 18);
        c.lineTo(-108, 18);
        c.quadraticCurveTo(-124, 18, -124, 6);
        c.closePath();
    };

    traceBlanket(ctx);
    ctx.fillStyle = PALETTE.BED_BLANKET;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = PALETTE.BED_BLANKET_SHADE;
    ctx.beginPath();
    ctx.moveTo(-126, topY + 34);
    ctx.quadraticCurveTo(0, topY + 14, 126, topY + 38);
    ctx.lineTo(126, 24);
    ctx.lineTo(-126, 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    traceBlanket(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    ctx.restore();
}

export function drawOrbitingDazeStars(ctx, x, y, phase, count = 4, inkWidth = 2.6) {
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < count; i++) {
        const a = phase + (i / count) * Math.PI * 2;
        const sx = Math.cos(a) * 58;
        const sy = Math.sin(a) * 14;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(0.85, 0.85);
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
            const ang = -Math.PI / 2 + (k * Math.PI) / 5;
            const r = k % 2 === 0 ? 12 : 5.5;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (k === 0) {
                ctx.moveTo(px, py);
            } else {
                ctx.lineTo(px, py);
            }
        }
        ctx.closePath();
        ctx.fillStyle = PALETTE.STAR_YELLOW;
        ctx.fill();
        ctx.lineWidth = inkWidth;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

export function drawFlyingGiantHeart(ctx, x, y, scale = 1, angle = 0, inkWidth = 3.8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    drawHeartShape(ctx, 28, PALETTE.HEART_PINK, inkWidth);
    ctx.restore();
}

export function drawSwayLines(ctx, x, y, side = -1, inkWidth = 2.8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
        const ox = side * (72 + i * 11);
        ctx.beginPath();
        ctx.arc(ox, -60, 26 + i * 6, side < 0 ? Math.PI * 0.72 : -Math.PI * 0.28, side < 0 ? Math.PI * 1.28 : Math.PI * 0.28);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawClashBangBadge(ctx, x, y, scale = 1, inkWidth = 3.2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.beginPath();
    ctx.roundRect(-18, -38, 36, 42, 12);
    ctx.fillStyle = PALETTE.STAR_YELLOW;
    ctx.fill();
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    traceCapsule(ctx, 0, -28, 0, -14, 3.6);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -4, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}
