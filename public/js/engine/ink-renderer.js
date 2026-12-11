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

export function traceTaperedEar(ctx, rootX, rootY, tipX, tipY, rootRadius, tipRadius, curveBend = 0, tipFold = 0) {
    const dx = tipX - rootX;
    const dy = tipY - rootY;
    const len = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    const midX = (rootX + tipX) * 0.5 + nx * (curveBend + tipFold * 7.5);
    const midY = (rootY + tipY) * 0.5 + ny * (curveBend + tipFold * 7.5);
    const foldShiftX = nx * tipFold * 6.5;
    const foldShiftY = ny * tipFold * 6.5;
    const endTipX = tipX + foldShiftX;
    const endTipY = tipY + foldShiftY;
    const bulgeR = Math.max(rootRadius, tipRadius) * 1.07;

    ctx.moveTo(rootX - nx * rootRadius, rootY - ny * rootRadius);
    ctx.quadraticCurveTo(
        midX - nx * bulgeR,
        midY - ny * bulgeR,
        endTipX - nx * tipRadius,
        endTipY - ny * tipRadius,
    );
    ctx.bezierCurveTo(
        endTipX - nx * tipRadius * 0.72 + ux * tipRadius * 1.28,
        endTipY - ny * tipRadius * 0.72 + uy * tipRadius * 1.28,
        endTipX + nx * tipRadius * 0.72 + ux * tipRadius * 1.28,
        endTipY + ny * tipRadius * 0.72 + uy * tipRadius * 1.28,
        endTipX + nx * tipRadius,
        endTipY + ny * tipRadius,
    );
    ctx.quadraticCurveTo(
        midX + nx * bulgeR,
        midY + ny * bulgeR,
        rootX + nx * rootRadius,
        rootY + ny * rootRadius,
    );
    ctx.closePath();
}

export function traceSeamlessArmPath(ctx, x1, y1, x2, y2, rootRadius, tipRadius, bend = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const angle = Math.atan2(dy, dx);
    const cosA = Math.cos(angle + Math.PI / 2);
    const sinA = Math.sin(angle + Math.PI / 2);

    const rootPerpX = cosA * rootRadius;
    const rootPerpY = sinA * rootRadius;
    const tipPerpX = cosA * tipRadius;
    const tipPerpY = sinA * tipRadius;

    const midX = (x1 + x2) * 0.5 + cosA * bend;
    const midY = (y1 + y2) * 0.5 + sinA * bend;
    const midRadius = (rootRadius + tipRadius) * 0.5;
    const midPerpX = cosA * midRadius;
    const midPerpY = sinA * midRadius;

    ctx.moveTo(x1 + rootPerpX, y1 + rootPerpY);
    ctx.quadraticCurveTo(midX + midPerpX, midY + midPerpY, x2 + tipPerpX, y2 + tipPerpY);
    ctx.arc(x2, y2, tipRadius, angle + Math.PI / 2, angle - Math.PI / 2, true);
    ctx.quadraticCurveTo(midX - midPerpX, midY - midPerpY, x1 - rootPerpX, y1 - rootPerpY);
    ctx.closePath();
}

export function renderTwoPassBody(ctx, inkWidth, partDrawers, fillColor = PALETTE.BODY_WHITE) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // pass 1: stroke each part individually so overlapping joints never create even-odd holes
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 2;
    for (const drawPart of partDrawers) {
        ctx.beginPath();
        drawPart(ctx);
        ctx.fill();
        ctx.stroke();
    }

    // pass 2: crisp snow-white interior paint matching @cocopry sticker cels
    const resolvedFill = typeof fillColor === 'string' ? fillColor : PALETTE.BODY_WHITE;
    ctx.fillStyle = resolvedFill;
    for (const drawPart of partDrawers) {
        ctx.beginPath();
        drawPart(ctx);
        ctx.fill();
    }

    ctx.restore();
}

export function drawSeamlessLimb(ctx, x1, y1, x2, y2, radius, inkWidth, bend = 0) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const angle = Math.atan2(dy, dx);
    const cosA = Math.cos(angle + Math.PI / 2);
    const sinA = Math.sin(angle + Math.PI / 2);
    const rootR = radius * 1.04;
    const rootPerpX = cosA * rootR;
    const rootPerpY = sinA * rootR;
    const tipPerpX = cosA * radius;
    const tipPerpY = sinA * radius;

    const midX = (x1 + x2) * 0.5 + cosA * bend;
    const midY = (y1 + y2) * 0.5 + sinA * bend;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x1 + rootPerpX, y1 + rootPerpY);
    ctx.quadraticCurveTo(midX + tipPerpX, midY + tipPerpY, x2 + tipPerpX, y2 + tipPerpY);
    ctx.arc(x2, y2, radius, angle + Math.PI / 2, angle - Math.PI / 2, true);
    ctx.quadraticCurveTo(midX - tipPerpX, midY - tipPerpY, x1 - rootPerpX, y1 - rootPerpY);
    ctx.closePath();
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.fill();

    // open U-stroke keeps shoulder root seamlessly merged into the white body
    ctx.beginPath();
    ctx.moveTo(x1 + rootPerpX, y1 + rootPerpY);
    ctx.quadraticCurveTo(midX + tipPerpX, midY + tipPerpY, x2 + tipPerpX, y2 + tipPerpY);
    ctx.arc(x2, y2, radius, angle + Math.PI / 2, angle - Math.PI / 2, true);
    ctx.quadraticCurveTo(midX - tipPerpX, midY - tipPerpY, x1 - rootPerpX, y1 - rootPerpY);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.stroke();

    ctx.restore();
}

export function drawChinPinchArcs(ctx, halfGap, chinY, inkWidth = 2.75) {
    // softly opens center throat into continuous snow-white without leaving seam dots
    ctx.save();
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.beginPath();
    ctx.ellipse(0, chinY, halfGap, inkWidth * 1.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
}

export function drawContactCrease(ctx, x, y, radius, startAngle, endAngle, shadowOffsetX = -5, inkWidth = 2.75) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = PALETTE.CONTACT_TINT;
    ctx.lineWidth = inkWidth * 1.9;
    ctx.beginPath();
    ctx.arc(x + shadowOffsetX, y, radius, startAngle, endAngle);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.92;
    ctx.beginPath();
    ctx.arc(x, y, radius, startAngle, endAngle);
    ctx.stroke();
    ctx.restore();
}

export function drawBlushHashes(ctx, cx, cy, count = 3, span = 10, inkWidth = 2.0) {
    ctx.save();
    ctx.strokeStyle = PALETTE.BLUSH_STRIPE;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    const step = span / Math.max(1, count - 1);
    const startX = cx - span * 0.5;
    for (let i = 0; i < count; i++) {
        const bx = startX + i * step;
        ctx.beginPath();
        ctx.moveTo(bx + 2.2, cy - 4.2);
        ctx.lineTo(bx - 2.2, cy + 4.2);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawGooseEggBump(ctx, x, y, amount, inkWidth = 3.0) {
    if (amount <= 0.04) {
        return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(amount, amount);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(-14, 6);
    ctx.bezierCurveTo(-15, -18, 15, -18, 14, 6);
    ctx.closePath();
    ctx.fillStyle = PALETTE.GOOSE_BUMP;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-13, 4);
    ctx.bezierCurveTo(-15, -18, 15, -18, 13, 4);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.9;
    ctx.stroke();

    // tiny cartoon shine lines on swelling bump matching SP_081
    ctx.strokeStyle = PALETTE.BLUSH_STRIPE;
    ctx.lineWidth = inkWidth * 0.55;
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.lineTo(-2, -11);
    ctx.moveTo(3, -10);
    ctx.lineTo(6, -7);
    ctx.stroke();
    ctx.restore();
}
