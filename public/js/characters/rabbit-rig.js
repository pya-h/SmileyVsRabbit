import { PALETTE } from '../engine/palette.js';
import { bezierNode, blendShapeTable, clamp, lerp } from '../engine/morph.js';
import {
    drawSeamlessLimb,
    renderTwoPassBody,
    traceCapsule,
    traceClosedCubicLoop,
} from '../engine/ink-renderer.js';

const HEAD_SHAPES = Object.freeze({
    idle_mochi: [
        bezierNode(0, -48, -15, 0, 15, 0),
        bezierNode(43, -24, -13, -15, 16, 16),
        bezierNode(65, 12, 0, -14, 0, 16),
        bezierNode(39, 39, 18, -5, -16, 5),
        bezierNode(0, 44, 16, 0, -16, 0),
        bezierNode(-39, 39, 16, 5, -18, -5),
        bezierNode(-65, 12, 0, 16, 0, -14),
        bezierNode(-43, -24, -16, 16, 13, -15),
    ],
    wide_chomp: [
        bezierNode(-4, -52, -16, 0, 18, -2),
        bezierNode(46, -28, -14, -15, 18, 16),
        bezierNode(76, 6, 0, -16, 0, 18),
        bezierNode(42, 42, 20, -6, -16, 6),
        bezierNode(-2, 46, 16, 0, -16, 0),
        bezierNode(-39, 40, 15, 5, -18, -5),
        bezierNode(-64, 12, 0, 16, 0, -14),
        bezierNode(-43, -24, -16, 16, 13, -15),
    ],
    mega_swallow_jaw: [
        bezierNode(-4, -64, -18, 0, 18, -1),
        bezierNode(52, -36, -15, -17, 19, 18),
        bezierNode(72, 14, 0, -18, 0, 18),
        bezierNode(46, 55, 18, -9, -18, 7),
        bezierNode(2, 62, 18, 0, -18, 0),
        bezierNode(-44, 51, 16, 7, -18, -9),
        bezierNode(-68, 12, 0, 18, 0, -18),
        bezierNode(-50, -34, -18, 18, 14, -17),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -52, -16, 0, 16, 0),
        bezierNode(52, -25, -15, -15, 19, 16),
        bezierNode(82, 16, 0, -15, 0, 17),
        bezierNode(48, 45, 22, -5, -18, 4),
        bezierNode(0, 49, 18, 0, -18, 0),
        bezierNode(-48, 45, 18, 4, -22, -5),
        bezierNode(-82, 16, 0, 17, 0, -15),
        bezierNode(-52, -25, -19, 16, 15, -15),
    ],
    pancake_squashed_dome: [
        bezierNode(0, -22, -22, 3, 22, 3),
        bezierNode(56, -18, -18, -5, 20, 6),
        bezierNode(86, 10, 0, -10, 0, 10),
        bezierNode(52, 26, 20, -4, -18, 4),
        bezierNode(0, 29, 18, 0, -18, 0),
        bezierNode(-52, 26, 18, 4, -20, -4),
        bezierNode(-86, 10, 0, 10, 0, -10),
        bezierNode(-56, -18, -20, 6, 18, -5),
    ],
    melted_puddle: [
        bezierNode(0, -18, -20, 2, 20, 2),
        bezierNode(52, -12, -18, -4, 22, 6),
        bezierNode(92, 15, 0, -9, 0, 9),
        bezierNode(58, 28, 22, -3, -20, 3),
        bezierNode(0, 31, 20, 0, -20, 0),
        bezierNode(-58, 28, 20, 3, -22, -3),
        bezierNode(-92, 15, 0, 9, 0, -9),
        bezierNode(-52, -12, -22, 6, 18, -4),
    ],
});

export function createDefaultRabbitPose() {
    return {
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        headX: 0,
        headY: 0,
        headRot: 0,
        earAngleL: -0.11,
        earAngleR: 0.13,
        earStretch: 1,
        lookX: 0,
        lookY: 0,
        morph: {},
        expression: 'idle',
        blushScale: 1,
        cheekIndentSide: 0,
        cheekIndentAmount: 0,
        armL: { dx: -32, dy: -28 },
        armR: { dx: 32, dy: -28 },
        legPhase: 0,
        legLiftL: 0,
        legLiftR: 0,
        squashPuddle: 0,
        stuffedMini: null,
    };
}

export function drawRabbit(ctx, poseInput, inkWidth = 4.2) {
    const p = { ...createDefaultRabbitPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = lerp(-86, -42, p.squashPuddle) + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_mochi, HEAD_SHAPES, p.morph);
    const torsoSquash = 1 - p.squashPuddle * 0.65;

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const earLen = 40 * p.earStretch;
    const earRadius = lerp(9.2, 7.6, clamp(p.earStretch - 1, 0, 1));
    const earRootY = headBaseY - 40;
    const leftEarTip = {
        x: headBaseX - 11 + Math.sin(p.earAngleL) * earLen,
        y: earRootY - Math.cos(p.earAngleL) * earLen,
    };
    const rightEarTip = {
        x: headBaseX + 11 + Math.sin(p.earAngleR) * earLen,
        y: earRootY - Math.cos(p.earAngleR) * earLen,
    };

    const drawLeftEar = (c) => {
        traceCapsule(c, headBaseX - 11, earRootY + 6, leftEarTip.x, leftEarTip.y, earRadius);
    };
    const drawRightEar = (c) => {
        traceCapsule(c, headBaseX + 11, earRootY + 6, rightEarTip.x, rightEarTip.y, earRadius);
    };
    const drawTorso = (c) => {
        const legStrut = Math.sin(p.legPhase) * 6;
        const liftL = p.legLiftL;
        const liftR = p.legLiftR;
        const hipHalf = lerp(29, 44, p.squashPuddle);
        const waistY = lerp(-56, -24, p.squashPuddle);

        c.moveTo(-24, waistY);
        c.bezierCurveTo(-28, waistY + 14 * torsoSquash, -hipHalf, -18 * torsoSquash, -26 - legStrut * 0.35, -7 - liftL);
        c.bezierCurveTo(-28 - legStrut * 0.4, 2 - liftL, -5, 2 - liftL, -5, -8 - liftL * 0.4);
        c.lineTo(5, -8 - liftR * 0.4);
        c.bezierCurveTo(5, 2 - liftR, 28 + legStrut * 0.4, 2 - liftR, 26 + legStrut * 0.35, -7 - liftR);
        c.bezierCurveTo(hipHalf, -18 * torsoSquash, 28, waistY + 14 * torsoSquash, 24, waistY);
        c.closePath();
    };
    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    renderTwoPassBody(ctx, inkWidth, [drawLeftEar, drawRightEar, drawTorso, drawHead], true);

    // crisp leg cleft tick matching #04, #43
    if (p.squashPuddle < 0.7) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(0, -4);
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.92;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
    }

    // facial features + cheeks drawn inside rotated head frame
    ctx.save();
    ctx.translate(headBaseX, headBaseY);
    ctx.rotate(p.headRot);
    drawRabbitFace(ctx, p, inkWidth);
    ctx.restore();

    // overlapping foreground arms (open stroke capsule so shoulder stays seamless)
    const shoulderY = lerp(-52, -16, p.squashPuddle);
    const shoulderX = lerp(21, 34, p.squashPuddle);
    drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 8.6, inkWidth * 0.96);
    drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 8.6, inkWidth * 0.96);

    ctx.restore();
}

function drawRabbitFace(ctx, p, inkWidth) {
    const lx = p.lookX;
    const ly = p.lookY;

    // wide signature #FFBEBE circular cheeks
    if (p.expression !== 'mega_swallow') {
        const cheekSpread = p.morph.stuffed_bulging_cheeks ? 46 : 37;
        const cheekY = p.morph.pancake_squashed_dome ? 6 : 12;
        const cheekR = 15.2 * p.blushScale;
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.arc(-cheekSpread + lx * 0.35, cheekY + ly * 0.3, cheekR, 0, Math.PI * 2);
        ctx.arc(cheekSpread + lx * 0.35, cheekY + ly * 0.3, cheekR, 0, Math.PI * 2);
        ctx.fill();
    } else {
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.arc(-36, -28, 13.5, 0, Math.PI * 2);
        ctx.arc(36, -28, 13.5, 0, Math.PI * 2);
        ctx.fill();
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        ctx.save();
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(side * 42, 6, 18, side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35, side > 0 ? Math.PI * 1.35 : Math.PI * 0.35);
        ctx.stroke();
        ctx.restore();
    }

    if (p.expression === 'mega_swallow') {
        drawRabbitMegaMouth(ctx, inkWidth);
        return;
    }

    if (p.expression === 'chomp_teeth') {
        drawRabbitChompFace(ctx, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedSmileyPeek(ctx, p.stuffedMini, inkWidth);
        return;
    }

    const eyeY = p.morph.pancake_squashed_dome ? -8 : -4 + ly;
    const eyeSpread = 9.5;
    drawRabbitEyes(ctx, p.expression, eyeSpread, lx, eyeY, inkWidth);
    drawRabbitNoseAndMouth(ctx, p.expression, lx, eyeY + 5, inkWidth, p.stuffedMini);
}

function drawRabbitEyes(ctx, expression, spread, lx, eyeY, inkWidth) {
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.82;

    if (expression === 'happy' || expression === 'sleep') {
        const dir = expression === 'happy' ? -1 : 1;
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.arc(ex, eyeY + dir * 2, 5.2, dir < 0 ? Math.PI * 1.1 : Math.PI * 0.1, dir < 0 ? Math.PI * 1.9 : Math.PI * 0.9);
            ctx.stroke();
        }
    } else if (expression === 'squint_pain') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.moveTo(ex - side * 4.5, eyeY - 3);
            ctx.lineTo(ex + side * 2.5, eyeY);
            ctx.lineTo(ex - side * 4.5, eyeY + 3);
            ctx.stroke();
        }
    } else if (expression === 'dizzy') {
        ctx.lineWidth = inkWidth * 0.65;
        for (const side of [-1, 1]) {
            const ex = side * (spread + 2) + lx;
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 4.2; a += 0.35) {
                const r = (a / (Math.PI * 4.2)) * 6.8;
                const px = ex + Math.cos(a) * r;
                const py = eyeY + Math.sin(a) * r;
                if (a === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }
            }
            ctx.stroke();
        }
    } else if (expression === 'cry') {
        // dramatic white sparkle eyes + tear ribbons
        ctx.fillStyle = PALETTE.TEAR_MAIN;
        for (const side of [-1, 1]) {
            const ex = side * (spread + 2) + lx;
            ctx.beginPath();
            ctx.moveTo(ex - 4, eyeY + 3);
            ctx.quadraticCurveTo(ex - 10, eyeY + 22, ex - 12, eyeY + 40);
            ctx.lineTo(ex - 1, eyeY + 40);
            ctx.quadraticCurveTo(ex + 2, eyeY + 20, ex + 4, eyeY + 3);
            ctx.closePath();
            ctx.fill();
        }
        ctx.fillStyle = PALETTE.INK;
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.arc(ex, eyeY, 5.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.beginPath();
            ctx.arc(ex - 1.6, eyeY - 1.8, 2.0, 0, Math.PI * 2);
            ctx.arc(ex + 1.5, eyeY + 1.6, 1.1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = PALETTE.INK;
        }
    } else if (expression === 'kiss_pucker') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, 3.2, 4.0, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, 3.2, 4.2, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function drawRabbitNoseAndMouth(ctx, expression, lx, baseY, inkWidth, stuffedMini) {
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.72;

    if (!stuffedMini) {
        ctx.beginPath();
        ctx.ellipse(lx, baseY, 3.2, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 9);
        ctx.stroke();
    }

    if (expression === 'kiss_pucker') {
        ctx.beginPath();
        ctx.ellipse(lx + 4, baseY + 12, 3.8, 4.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.DEEP_BLUSH;
        ctx.fill();
        ctx.stroke();
    } else if (expression === 'happy') {
        ctx.beginPath();
        ctx.arc(lx, baseY + 9, 4.5, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
    } else if (expression === 'shock') {
        ctx.beginPath();
        ctx.ellipse(lx, baseY + 14, 4.8, 6.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
    } else if (expression === 'squint_pain') {
        ctx.beginPath();
        ctx.roundRect(lx - 11, baseY + 9, 22, 9, 4);
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(lx - 4, baseY + 9);
        ctx.lineTo(lx - 4, baseY + 18);
        ctx.moveTo(lx + 4, baseY + 9);
        ctx.lineTo(lx + 4, baseY + 18);
        ctx.stroke();
    } else if (expression === 'dizzy') {
        ctx.beginPath();
        ctx.moveTo(lx - 14, baseY + 13);
        ctx.quadraticCurveTo(lx - 7, baseY + 7, lx, baseY + 13);
        ctx.quadraticCurveTo(lx + 7, baseY + 19, lx + 14, baseY + 13);
        ctx.stroke();
    } else if (expression === 'cry') {
        ctx.beginPath();
        ctx.arc(lx, baseY + 18, 9, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else if (!stuffedMini) {
        ctx.beginPath();
        ctx.moveTo(lx - 3, baseY + 10);
        ctx.lineTo(lx + 3, baseY + 10);
        ctx.stroke();
    }

    ctx.restore();
}

function drawRabbitChompFace(ctx, lx, ly, inkWidth) {
    ctx.save();
    // slanted > < eyes biting intently matching Spoiled_Rabbit #01
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = inkWidth * 0.85;
    for (const side of [-1, 1]) {
        const ex = side * 12 + lx * 0.4;
        const ey = -18 + ly;
        ctx.beginPath();
        ctx.moveTo(ex - side * 5, ey - 3);
        ctx.lineTo(ex + side * 4, ey);
        ctx.lineTo(ex - side * 5, ey + 3);
        ctx.stroke();
    }
    // giant wide chomp jaw cavity on the right side
    ctx.beginPath();
    ctx.ellipse(26, 16, 26, 22, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();
    ctx.lineWidth = inkWidth * 0.9;
    ctx.stroke();

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.beginPath();
    ctx.roundRect(14, -4, 18, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawRabbitMegaMouth(ctx, inkWidth) {
    ctx.save();
    // close-set eyes crowded right under crown matching Sptlee #068
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.ellipse(-6, -42, 3.2, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(12, -41, 3.2, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(3, -36, 3.2, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(3, -34);
    ctx.lineTo(3, -24);
    ctx.lineWidth = inkWidth * 0.72;
    ctx.stroke();

    // huge open mouth oval
    const drawMawPath = (c) => {
        c.beginPath();
        c.ellipse(4, 16, 46, 40, -0.05, 0, Math.PI * 2);
    };

    drawMawPath(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    drawMawPath(ctx);
    ctx.clip();

    // uvula throat shadow
    ctx.fillStyle = PALETTE.MOUTH_THROAT;
    ctx.beginPath();
    ctx.arc(-10, -2, 18, 0, Math.PI * 2);
    ctx.fill();

    // big pink lower tongue
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(0, 38, 36, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    // signature rounded double rabbit buck tooth at top lip
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.78;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.bezierCurveTo(-1, -13, 10, -13, 10, -22);
    ctx.bezierCurveTo(10, -13, 21, -13, 20, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    drawMawPath(ctx);
    ctx.lineWidth = inkWidth * 0.92;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();
}

function drawStuffedSmileyPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;
    // attacker's own strained-happy ^ ^ eyes high above the swallowed cheek bulge
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.78;
    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(-18 + side * 8, -28, 4.4, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(-18, -22, 2.8, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, -20);
    ctx.lineTo(-18, -14);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(16, 4);
    ctx.scale(popScale, popScale);

    // radial cheek stretch creases around swallowed partner matching RaniRabbit #018
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.65;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 23, Math.sin(angle) * 19);
        ctx.lineTo(Math.cos(angle) * 31, Math.sin(angle) * 26);
        ctx.stroke();
    }

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.8;
    ctx.beginPath();
    ctx.arc(0, -2, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(-4.5, -3, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.restore();
}

function transformHeadNode(node, dx, dy, rot) {
    if (rot === 0) {
        return {
            x: node.x + dx,
            y: node.y + dy,
            ix: node.ix,
            iy: node.iy,
            ox: node.ox,
            oy: node.oy,
        };
    }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return {
        x: node.x * c - node.y * s + dx,
        y: node.x * s + node.y * c + dy,
        ix: node.ix * c - node.iy * s,
        iy: node.ix * s + node.iy * c,
        ox: node.ox * c - node.oy * s,
        oy: node.ox * s + node.oy * c,
    };
}
