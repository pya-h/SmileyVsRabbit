import { PALETTE } from './palette.js';

export function traceClosedCubicLoop(ctx, nodes) {
    if (!nodes || nodes.length === 0) {
        return;
    }
    ctx.moveTo(nodes[0].x, nodes[0].y);
    const count = nodes.length;
    for (let i = 0; i < count; i++) {
        const curr = nodes[i];
        const next = nodes[(i + 1) % count];
        ctx.bezierCurveTo(
            curr.x + curr.ox,
            curr.y + curr.oy,
            next.x + next.ix,
            next.y + next.iy,
            next.x,
            next.y,
        );
    }
    ctx.closePath();
}

export function traceCapsule(ctx, x1, y1, x2, y2, radius) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const startX = x1 + Math.cos(angle + Math.PI / 2) * radius;
    const startY = y1 + Math.sin(angle + Math.PI / 2) * radius;
    ctx.moveTo(startX, startY);
    ctx.arc(x1, y1, radius, angle + Math.PI / 2, angle + (Math.PI * 3) / 2);
    ctx.arc(x2, y2, radius, angle - Math.PI / 2, angle + Math.PI / 2);
    ctx.closePath();
}

export function renderTwoPassBody(ctx, inkWidth, partDrawers, applyRimShade = true) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // pass 1: draw each part's outer black border individually to avoid winding-rule holes where joints overlap
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 2;
    for (const drawPart of partDrawers) {
        ctx.beginPath();
        drawPart(ctx);
        ctx.fill();
        ctx.stroke();
    }

    // pass 2: paint seamless snow-white interiors with subtle @cocopry lower-left rim cel shading
    for (const drawPart of partDrawers) {
        ctx.beginPath();
        drawPart(ctx);
        ctx.fillStyle = applyRimShade ? PALETTE.BODY_SHADE : PALETTE.BODY_WHITE;
        ctx.fill();

        if (applyRimShade) {
            ctx.save();
            ctx.beginPath();
            drawPart(ctx);
            ctx.clip();
            ctx.translate(3.5, -4.0);
            ctx.beginPath();
            drawPart(ctx);
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.fill();
            ctx.restore();
        }
    }

    ctx.restore();
}

/**
 * Draw an overlapping limb whose shoulder root melts seamlessly into the white body
 * while its outer tip and sides carry the black outline.
 */
export function drawSeamlessLimb(ctx, x1, y1, x2, y2, radius, inkWidth) {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const perpX = Math.cos(angle + Math.PI / 2) * radius;
    const perpY = Math.sin(angle + Math.PI / 2) * radius;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    traceCapsule(ctx, x1, y1, x2, y2, radius);
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x1 + perpX, y1 + perpY);
    ctx.arc(x2, y2, radius, angle + Math.PI / 2, angle - Math.PI / 2, true);
    ctx.lineTo(x1 - perpX, y1 - perpY);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.stroke();

    ctx.restore();
}
