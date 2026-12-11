import { PALETTE } from '../engine/palette.js';
import { drawHeartShape } from '../engine/particles.js';
import { traceCapsule } from '../engine/ink-renderer.js';

export function drawCarrotMallet(ctx, x, y, angle, scale = 1, inkWidth = 3.25) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // lush 3-leaf green carrot crown matching SR_035 / RaniRabbit #044 / Sptlee #085
    ctx.fillStyle = PALETTE.CARROT_LEAF;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.9;
    for (const [leafAngle, len, wid] of [[-0.48, 20, 8.5], [0, 24, 9.5], [0.48, 20, 8.5]]) {
        ctx.save();
        ctx.translate(0, -56);
        ctx.rotate(leafAngle);
        ctx.beginPath();
        ctx.ellipse(0, -len * 0.68, wid, len, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    const traceCarrot = (c) => {
        c.beginPath();
        c.moveTo(-28, -50);
        c.bezierCurveTo(-32, -62, 32, -62, 28, -50);
        c.bezierCurveTo(26, -4, 16, 44, 0, 64);
        c.bezierCurveTo(-16, 44, -26, -4, -28, -50);
        c.closePath();
    };
    traceCarrot(ctx);
    ctx.fillStyle = PALETTE.CARROT_ORANGE;
    ctx.fill();

    ctx.save();
    traceCarrot(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.CARROT_SHADE;
    ctx.beginPath();
    ctx.ellipse(-22, 0, 14, 72, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // glossy cartoon highlight along right edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(14, -18, 4.5, 22, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceCarrot(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    ctx.lineWidth = inkWidth * 0.68;
    for (const [rx, ry, rw] of [
        [-15, -34, 15],
        [4, -18, 14],
        [-12, 2, 13],
        [2, 22, 10],
    ]) {
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.quadraticCurveTo(rx + rw * 0.5, ry + 3, rx + rw, ry);
        ctx.stroke();
    }

    ctx.restore();
}

export function drawFeedingCarrot(ctx, x, y, angle, scale = 1, inkWidth = 3.1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // green leafy base on left, pointed orange tip on right (matching Sptlee #012)
    ctx.fillStyle = PALETTE.CARROT_LEAF;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    for (const ang of [-0.45, 0, 0.45]) {
        ctx.save();
        ctx.translate(-22, 0);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(-10, 0, 10, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    ctx.beginPath();
    ctx.moveTo(-20, -13);
    ctx.bezierCurveTo(-4, -14, 18, -7, 30, 0);
    ctx.bezierCurveTo(18, 7, -4, 14, -20, 13);
    ctx.bezierCurveTo(-25, 8, -25, -8, -20, -13);
    ctx.closePath();
    ctx.fillStyle = PALETTE.CARROT_ORANGE;
    ctx.fill();
    ctx.lineWidth = inkWidth * 0.95;
    ctx.stroke();

    ctx.lineWidth = inkWidth * 0.62;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.lineTo(-8, -2);
    ctx.moveTo(4, 2);
    ctx.lineTo(4, 8);
    ctx.stroke();
    ctx.restore();
}

export function drawGlossyGiantHeart(ctx, x, y, scale = 1, angle = 0, squishX = 1, squishY = 1, inkWidth = 3.3) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale * squishX, scale * squishY);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const s = 54;
    const traceHeart = (c) => {
        c.beginPath();
        c.moveTo(0, -s * 0.34);
        c.bezierCurveTo(-s * 0.16, -s * 0.95, -s * 1.12, -s * 0.82, -s * 1.02, -s * 0.12);
        c.bezierCurveTo(-s * 0.92, s * 0.46, -s * 0.28, s * 0.78, 0, s * 0.96);
        c.bezierCurveTo(s * 0.28, s * 0.78, s * 0.92, s * 0.46, s * 1.02, -s * 0.12);
        c.bezierCurveTo(s * 1.12, -s * 0.82, s * 0.16, -s * 0.95, 0, -s * 0.34);
        c.closePath();
    };

    traceHeart(ctx);
    ctx.fillStyle = PALETTE.HEART_GLOSS_MAIN;
    ctx.fill();

    // 3D deep ruby right-edge crescent shade matching Sptlee #002
    ctx.save();
    traceHeart(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.HEART_GLOSS_SHADE;
    ctx.beginPath();
    ctx.moveTo(s * 0.24, -s * 0.95);
    ctx.bezierCurveTo(s * 0.92, -s * 0.64, s * 0.88, s * 0.35, -s * 0.12, s * 0.98);
    ctx.lineTo(s * 1.3, s * 1.1);
    ctx.lineTo(s * 1.3, -s * 1.1);
    ctx.closePath();
    ctx.fill();

    // signature double glossy white pill highlights on left lobe matching Sptlee #002
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.beginPath();
    ctx.ellipse(-s * 0.56, -s * 0.28, s * 0.14, s * 0.23, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-s * 0.36, s * 0.14, s * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceHeart(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();
}

export function drawHeadSteamMushrooms(ctx, x, y, progress, inkWidth = 2.8) {
    if (progress <= 0.01 || progress >= 1) {
        return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // twin puffing head-steam plumes shooting straight up matching Sptlee #001
    for (const [ox, tilt, sc] of [[-16, -0.22, 1.0], [18, 0.24, 0.92]]) {
        ctx.save();
        ctx.translate(ox, -progress * 22);
        ctx.rotate(tilt);
        ctx.scale(sc * (0.7 + progress * 0.45), sc * (0.7 + progress * 0.45));

        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.82;
        ctx.beginPath();
        ctx.moveTo(-3, 18);
        ctx.lineTo(-4, 2);
        ctx.moveTo(3, 18);
        ctx.lineTo(4, 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-10, -4, 9, Math.PI * 0.4, Math.PI * 1.55);
        ctx.arc(0, -11, 11, Math.PI * 0.95, Math.PI * 2.05);
        ctx.arc(10, -4, 9, -Math.PI * 0.55, Math.PI * 0.6);
        ctx.closePath();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

export function drawRadialSpeedLines(ctx, cx, cy, alpha = 0.75, innerR = 108, outerR = 250, count = 24, phase = 0, inkWidth = 2.4) {
    if (alpha <= 0.02) {
        return;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';

    for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + phase * 0.15;
        const jitter = ((i * 7) % 5) * 0.06;
        const r0 = innerR * (0.88 + jitter);
        const r1 = outerR * (0.85 + ((i * 3) % 4) * 0.08);
        ctx.lineWidth = inkWidth * (i % 3 === 0 ? 0.95 : 0.55);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0 * 0.72);
        ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1 * 0.72);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawPhantomSlapHands(ctx, x, y, phase, inkWidth = 2.8) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 3 comic fanning afterimage arms matching RaniRabbit #088 & Sptlee #081
    const angles = [-0.52, -0.08, 0.38];
    for (let i = 0; i < angles.length; i++) {
        const wobble = Math.sin(phase * 14 + i * 2.1) * 0.14;
        const ang = angles[i] + wobble;
        ctx.save();
        ctx.globalAlpha = i === 1 ? 0.88 : 0.55;
        ctx.rotate(ang);
        ctx.beginPath();
        traceCapsule(ctx, 0, 0, 38, -8, 7.2);
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.lineWidth = inkWidth * 0.85;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

export function drawMassageCushion(ctx, x, y, scale = 1, inkWidth = 3.25) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const traceMat = (c) => {
        c.beginPath();
        c.ellipse(0, 4, 108, 30, 0, 0, Math.PI * 2);
    };

    traceMat(ctx);
    ctx.fillStyle = PALETTE.CUSHION_TEAL;
    ctx.fill();

    ctx.save();
    traceMat(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.CUSHION_TEAL_SHADE;
    ctx.beginPath();
    ctx.ellipse(0, 14, 108, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceMat(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();
}

export function drawJumpArcLines(ctx, x, y, side = 1, inkWidth = 2.4) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(side, 1);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, 6);
    ctx.quadraticCurveTo(-22, -10, 2, -4);
    ctx.moveTo(-36, 15);
    ctx.quadraticCurveTo(-18, 2, 0, 6);
    ctx.stroke();
    ctx.restore();
}

export function drawSwingSmearArc(ctx, x, y, radius, startAngle, endAngle, alpha = 0.85, inkWidth = 3.0) {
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
    ctx.arc(0, 0, radius * 0.62, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, radius, startAngle, endAngle);
    ctx.lineWidth = inkWidth * 0.78;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.82, startAngle + 0.12, endAngle - 0.12);
    ctx.lineWidth = inkWidth * 0.52;
    ctx.stroke();
    ctx.restore();
}

export function drawBedHeadboard(ctx, x, y, scale = 1, inkWidth = 3.25) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // warm angled wooden headboard matching Spoiled_Rabbit #18 & Sptlee #103
    const traceHeadboard = (c) => {
        c.beginPath();
        c.moveTo(-126, -34);
        c.lineTo(-126, -130);
        c.quadraticCurveTo(-126, -152, -102, -150);
        c.lineTo(106, -134);
        c.quadraticCurveTo(128, -132, 128, -110);
        c.lineTo(128, -28);
        c.closePath();
    };
    traceHeadboard(ctx);
    ctx.fillStyle = PALETTE.BED_WOOD;
    ctx.fill();

    ctx.save();
    traceHeadboard(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.BED_WOOD_SHADE;
    ctx.fillRect(-130, -154, 262, 14);
    ctx.fillRect(-130, -76, 262, 52);
    ctx.restore();

    traceHeadboard(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    // white mattress sheet
    ctx.beginPath();
    ctx.roundRect(-122, -82, 244, 86, 18);
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.fill();
    ctx.stroke();

    // plump deep-cobalt double pillow matching Sptlee #103
    ctx.beginPath();
    ctx.ellipse(2, -82, 98, 36, 0.04, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.BED_PILLOW;
    ctx.fill();
    ctx.stroke();

    ctx.restore();
}

export function drawBedBlanket(ctx, x, y, tuckProgress = 1, scale = 1, inkWidth = 3.25) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const topY = -66 + (1 - tuckProgress) * 44;
    const traceBlanket = (c) => {
        c.beginPath();
        c.moveTo(-128, topY + 14);
        c.bezierCurveTo(-56, topY - 14, 58, topY - 12, 128, topY + 16);
        c.lineTo(128, 10);
        c.quadraticCurveTo(128, 22, 112, 22);
        c.lineTo(-112, 22);
        c.quadraticCurveTo(-128, 22, -128, 10);
        c.closePath();
    };

    traceBlanket(ctx);
    ctx.fillStyle = PALETTE.BED_BLANKET;
    ctx.fill();

    ctx.save();
    traceBlanket(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.BED_BLANKET_SHADE;
    ctx.beginPath();
    ctx.moveTo(-130, topY + 34);
    ctx.quadraticCurveTo(0, topY + 14, 130, topY + 38);
    ctx.lineTo(130, 28);
    ctx.lineTo(-130, 28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    traceBlanket(ctx);
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    // subtle cozy quilt fold arcs matching SR_018 & SP_103
    ctx.lineWidth = inkWidth * 0.72;
    ctx.beginPath();
    ctx.moveTo(-64, topY + 12);
    ctx.quadraticCurveTo(-24, topY + 20, 12, topY + 14);
    ctx.moveTo(28, topY + 24);
    ctx.quadraticCurveTo(62, topY + 30, 92, topY + 22);
    ctx.stroke();

    ctx.restore();
}

export function drawOrbitingDazeStars(ctx, x, y, phase, count = 4, inkWidth = 2.4) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = inkWidth * 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 13, -0.06, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < count; i++) {
        const a = phase + (i / count) * Math.PI * 2;
        const sx = Math.cos(a) * 56;
        const sy = Math.sin(a) * 13;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(0.86, 0.86);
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

export function drawFlyingGiantHeart(ctx, x, y, scale = 1, angle = 0, inkWidth = 3.2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    drawHeartShape(ctx, 28, PALETTE.HEART_PINK, inkWidth);
    ctx.restore();
}

export function drawSwayLines(ctx, x, y, side = -1, inkWidth = 2.5) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
        const ox = side * (72 + i * 11);
        ctx.beginPath();
        ctx.arc(
            ox,
            -60,
            26 + i * 6,
            side < 0 ? Math.PI * 0.72 : -Math.PI * 0.28,
            side < 0 ? Math.PI * 1.28 : Math.PI * 0.28,
        );
        ctx.stroke();
    }
    ctx.restore();
}

export function drawClashBangBadge(ctx, x, y, scale = 1, inkWidth = 2.9) {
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

export function drawBiteDroolSplash(ctx, x, y, phase = 0, inkWidth = 2.6) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const hop = Math.sin(phase * Math.PI * 3) * 3;
    // flying sky-blue outlined saliva drops + curved comic motion ticks matching Sptlee #027
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.72;
    ctx.beginPath();
    ctx.arc(-8, 6, 22, -Math.PI * 0.42, -Math.PI * 0.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-4, 8, 28, -Math.PI * 0.36, -Math.PI * 0.14);
    ctx.stroke();

    const drops = [
        [18, -22 - hop, -0.45, 0.92],
        [32, -5 + hop * 0.7, 0.28, 1.0],
    ];
    for (const [dx, dy, rot, sc] of drops) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(rot);
        ctx.scale(sc, sc);
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.bezierCurveTo(7, -1, 7, 7, 0, 9);
        ctx.bezierCurveTo(-7, 7, -7, -1, 0, -10);
        ctx.closePath();
        ctx.fillStyle = PALETTE.DROOL_BLUE;
        ctx.fill();
        ctx.lineWidth = inkWidth * 0.85;
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

export function drawWrapBiteOverlay(ctx, x, y, clench = 0, inkWidth = 2.75) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const clampDrop = clench * 3;
    // bold crimson biting jaw wedge + buck teeth visibly clamping Smiley's upper-left temple (001.gif + Sptlee #027)
    const traceJaw = (c) => {
        c.beginPath();
        c.moveTo(-24, -14 + clampDrop);
        c.bezierCurveTo(-4, -22 + clampDrop, 16, -12 + clampDrop, 20, 4 + clampDrop);
        c.bezierCurveTo(6, 10 + clampDrop, -10, 6 + clampDrop, -20, -2 + clampDrop);
        c.closePath();
    };
    traceJaw(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    traceJaw(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(-2, 4 + clampDrop, 18, 9, 0.28, 0, Math.PI * 2);
    ctx.fill();

    // rounded white bunny buck teeth biting down along upper lip rim
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.78;
    ctx.beginPath();
    ctx.moveTo(-10, -16 + clampDrop);
    ctx.bezierCurveTo(-11, -7 + clampDrop, -2, -7 + clampDrop, -2, -13 + clampDrop);
    ctx.bezierCurveTo(-2, -7 + clampDrop, 7, -7 + clampDrop, 6, -15 + clampDrop);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    traceJaw(ctx);
    ctx.lineWidth = inkWidth * 0.96;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    // hugging white front paw gripping Smiley's lower-left side below cheek blush
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.beginPath();
    ctx.moveTo(-26, 44);
    ctx.quadraticCurveTo(-8, 42, 4, 46);
    ctx.arc(4, 52, 5.8, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(-10, 56, -26, 55);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-24, 44);
    ctx.quadraticCurveTo(-8, 42, 4, 46);
    ctx.arc(4, 52, 5.8, -Math.PI / 2, Math.PI / 2);
    ctx.quadraticCurveTo(-10, 56, -24, 55);
    ctx.stroke();
    ctx.restore();
}

export function drawSuctionLines(ctx, x, y, progress, inkWidth = 2.4) {
    if (progress <= 0.02 || progress >= 1) {
        return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.78;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.sin(progress * Math.PI) * 0.85;
    for (const [oy, curve] of [[-28, -10], [0, 0], [28, 10]]) {
        const slide = (1 - progress) * 26;
        ctx.beginPath();
        ctx.moveTo(slide + 28, oy + curve);
        ctx.quadraticCurveTo(slide + 8, oy, slide - 16, oy - curve * 0.4);
        ctx.stroke();
    }
    ctx.restore();
}
