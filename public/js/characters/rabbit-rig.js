import { PALETTE } from '../engine/palette.js';
import { bezierNode, blendShapeTable, clamp, lerp } from '../engine/morph.js';
import {
    drawBlushHashes,
    drawGooseEggBump,
    drawSeamlessLimb,
    renderTwoPassBody,
    traceClosedCubicLoop,
    traceTaperedEar,
} from '../engine/ink-renderer.js';

// proportions derived directly from 043_AgAD8woAAktp7hA.tgs Group 5 (135x100 plump mochi head)
const HEAD_SHAPES = Object.freeze({
    idle_mochi: [
        bezierNode(0, -48, -21, 0, 21, 0),
        bezierNode(50, -24, -13, -15, 12, 14),
        bezierNode(65, 13, 0, -15, 0, 16),
        bezierNode(42, 39, 17, -6, -15, 5),
        bezierNode(0, 45, 19, 0, -19, 0),
        bezierNode(-42, 39, 15, 5, -17, -6),
        bezierNode(-65, 13, 0, 16, 0, -15),
        bezierNode(-50, -24, -12, 14, 13, -15),
    ],
    wide_chomp: [
        bezierNode(-2, -49, -24, 0, 25, -2),
        bezierNode(58, -26, -13, -15, 14, 14),
        bezierNode(72, 8, 0, -15, 0, 17),
        bezierNode(46, 41, 18, -6, -15, 5),
        bezierNode(-1, 46, 18, 0, -18, 0),
        bezierNode(-42, 39, 15, 5, -17, -6),
        bezierNode(-63, 13, 0, 16, 0, -15),
        bezierNode(-53, -22, -11, 14, 13, -15),
    ],
    mega_swallow_jaw: [
        bezierNode(-6, -60, -22, 0, 24, -2),
        bezierNode(56, -38, -15, -16, 17, 16),
        bezierNode(74, 12, 0, -19, 0, 19),
        bezierNode(50, 54, 18, -8, -18, 7),
        bezierNode(2, 60, 20, 0, -20, 0),
        bezierNode(-45, 49, 16, 7, -18, -8),
        bezierNode(-66, 12, 0, 18, 0, -18),
        bezierNode(-54, -32, -14, 16, 14, -16),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -49, -24, 0, 24, 0),
        bezierNode(61, -23, -14, -15, 16, 16),
        bezierNode(82, 16, 0, -16, 0, 17),
        bezierNode(52, 45, 22, -5, -18, 4),
        bezierNode(0, 49, 20, 0, -20, 0),
        bezierNode(-52, 45, 18, 4, -22, -5),
        bezierNode(-82, 16, 0, 17, 0, -16),
        bezierNode(-61, -23, -16, 16, 14, -15),
    ],
    // concave top dent matching RaniRabbit #044 carrot smash
    pancake_squashed_dome: [
        bezierNode(0, -10, -22, 0, 22, 0),
        bezierNode(56, -21, -18, -5, 22, 4),
        bezierNode(88, 9, 0, -11, 0, 11),
        bezierNode(56, 28, 22, -4, -18, 4),
        bezierNode(0, 31, 22, 0, -22, 0),
        bezierNode(-56, 28, 18, 4, -22, -4),
        bezierNode(-88, 9, 0, 11, 0, -11),
        bezierNode(-56, -21, -22, 4, 18, -5),
    ],
    melted_puddle: [
        bezierNode(0, -18, -24, 1, 24, 1),
        bezierNode(58, -11, -18, -4, 24, 6),
        bezierNode(94, 16, 0, -9, 0, 9),
        bezierNode(62, 29, 24, -2, -22, 2),
        bezierNode(0, 31, 24, 0, -24, 0),
        bezierNode(-62, 29, 22, 2, -24, -2),
        bezierNode(-94, 16, 0, 9, 0, -9),
        bezierNode(-58, -11, -24, 6, 18, -4),
    ],
    cheek_squish_right: [
        bezierNode(-4, -47, -24, 0, 22, 0),
        bezierNode(42, -25, -11, -14, 6, 12),
        bezierNode(46, 12, 0, -15, 0, 15),
        bezierNode(36, 39, 8, -6, -14, 5),
        bezierNode(-2, 45, 18, 0, -19, 0),
        bezierNode(-44, 39, 15, 5, -17, -6),
        bezierNode(-66, 13, 0, 16, 0, -15),
        bezierNode(-55, -22, -11, 14, 13, -15),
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
        earAngleL: -0.14,
        earAngleR: 0.17,
        earStretch: 1,
        lookX: 0,
        lookY: 0,
        morph: {},
        expression: 'idle',
        blushScale: 1,
        blushHashes: false,
        gooseBump: 0,
        cheekIndentSide: 0,
        cheekIndentAmount: 0,
        armL: { dx: -33, dy: -16 },
        armR: { dx: 33, dy: -16 },
        legPhase: 0,
        legLiftL: 0,
        legLiftR: 0,
        squashPuddle: 0,
        stuffedMini: null,
    };
}

export function drawRabbit(ctx, poseInput, inkWidth = 3.25) {
    const p = { ...createDefaultRabbitPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = lerp(-72, -33, p.squashPuddle) + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_mochi, HEAD_SHAPES, p.morph);
    const torsoSquash = 1 - p.squashPuddle * 0.72;

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const shoulderY = lerp(-32, -12, p.squashPuddle);
    const shoulderX = lerp(24, 38, p.squashPuddle);
    const armLBehindChin = p.armL.dy >= shoulderY + 3;
    const armRBehindChin = p.armR.dy >= shoulderY + 3;

    // pass A: compact chibi torso & stubby marshmallow feet underneath the head's chin contour
    if (p.squashPuddle < 0.88) {
        const drawTorso = (c) => {
            const legStrut = Math.sin(p.legPhase) * 5.5;
            const liftL = p.legLiftL;
            const liftR = p.legLiftR;
            const hipHalf = lerp(28, 44, p.squashPuddle);
            const waistY = lerp(-39, -18, p.squashPuddle);

            c.moveTo(-22, waistY);
            c.bezierCurveTo(
                -27,
                waistY + 11 * torsoSquash,
                -hipHalf,
                -15 * torsoSquash,
                -25 - legStrut * 0.35,
                -6 - liftL,
            );
            c.bezierCurveTo(-26 - legStrut * 0.35, 1.5 - liftL, -4.5, 1.5 - liftL, -4.5, -7.5 - liftL * 0.4);
            c.lineTo(4.5, -7.5 - liftR * 0.4);
            c.bezierCurveTo(4.5, 1.5 - liftR, 26 + legStrut * 0.35, 1.5 - liftR, 25 + legStrut * 0.35, -6 - liftR);
            c.bezierCurveTo(
                hipHalf,
                -15 * torsoSquash,
                27,
                waistY + 11 * torsoSquash,
                22,
                waistY,
            );
            c.closePath();
        };

        renderTwoPassBody(ctx, inkWidth, [drawTorso]);

        if (p.squashPuddle < 0.65) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(0, -12);
            ctx.lineTo(0, -3.5);
            ctx.strokeStyle = PALETTE.INK;
            ctx.lineWidth = inkWidth * 0.92;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
        }
    }

    // resting arms tuck cleanly under the chin line and flare gently at the sides like SR_014 / SP_039
    if (armLBehindChin) {
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 6.9, inkWidth * 0.94, 1.5);
    }
    if (armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 6.9, inkWidth * 0.94, -1.5);
    }

    // pass B: unified head + close-set tapered bunny ears drawn with crisp chin contour over torso
    const dentedFactor = clamp(p.morph.pancake_squashed_dome || 0, 0, 1);
    const sweptBack = p.expression === 'mega_swallow' ? -0.58 : 0;
    const earAngleL = p.earAngleL + sweptBack - dentedFactor * 0.48;
    const earAngleR = p.earAngleR + sweptBack * 0.85 + dentedFactor * 0.48;
    const earLen = lerp(42, 31, dentedFactor) * p.earStretch;
    const earRootR = lerp(7.8, 6.4, clamp(p.earStretch - 1, 0, 1));
    const earTipR = lerp(8.5, 6.9, clamp(p.earStretch - 1, 0, 1));

    const crownOffsetY = lerp(-43, -13, Math.max(dentedFactor, p.squashPuddle));
    const earSpread = lerp(8.1, 24, dentedFactor);
    const leftRootLocal = rotatePoint(-earSpread, crownOffsetY + 4, p.headRot);
    const rightRootLocal = rotatePoint(earSpread, crownOffsetY + 4, p.headRot);
    const leftTipLocal = rotatePoint(
        -earSpread + Math.sin(earAngleL) * earLen,
        crownOffsetY - Math.cos(earAngleL) * earLen,
        p.headRot,
    );
    const rightTipLocal = rotatePoint(
        earSpread + Math.sin(earAngleR) * earLen,
        crownOffsetY - Math.cos(earAngleR) * earLen,
        p.headRot,
    );

    const drawLeftEar = (c) => {
        traceTaperedEar(
            c,
            headBaseX + leftRootLocal.x,
            headBaseY + leftRootLocal.y,
            headBaseX + leftTipLocal.x,
            headBaseY + leftTipLocal.y,
            earRootR,
            earTipR,
            -1.4,
        );
    };
    const drawRightEar = (c) => {
        traceTaperedEar(
            c,
            headBaseX + rightRootLocal.x,
            headBaseY + rightRootLocal.y,
            headBaseX + rightTipLocal.x,
            headBaseY + rightTipLocal.y,
            earRootR,
            earTipR,
            1.4,
        );
    };
    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    renderTwoPassBody(ctx, inkWidth, [drawLeftEar, drawRightEar, drawHead]);

    ctx.save();
    ctx.translate(headBaseX, headBaseY);
    ctx.rotate(p.headRot);
    if (p.gooseBump > 0.04) {
        drawGooseEggBump(ctx, 12, crownOffsetY - 2, p.gooseBump, inkWidth);
    }
    drawRabbitFace(ctx, p, headNodes, inkWidth);
    ctx.restore();

    // raised/active arms draw cleanly in the foreground so hands can wave, hug, slap, or rub cheeks
    if (!armLBehindChin) {
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 6.9, inkWidth * 0.94, -1.8);
    }
    if (!armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 6.9, inkWidth * 0.94, 1.8);
    }

    ctx.restore();
}

function drawRabbitFace(ctx, p, headNodes, inkWidth) {
    const lx = p.lookX;
    const ly = p.lookY;
    const isTantrum = p.expression === 'tantrum';
    const showHashes = p.blushHashes || p.expression === 'kiss_pucker' || p.expression === 'squint_pain' || isTantrum;

    if (p.expression !== 'mega_swallow') {
        const cheekSpread = p.morph.stuffed_bulging_cheeks
            ? 48
            : p.morph.pancake_squashed_dome
                ? 46
                : 38.5;
        const rightSquish = p.morph.cheek_squish_right ? 10 * p.morph.cheek_squish_right : 0;
        const cheekY = p.morph.pancake_squashed_dome ? 7 : 7.5;
        const rx = 14.4 * p.blushScale;
        const ry = 13.2 * p.blushScale;

        ctx.fillStyle = isTantrum ? PALETTE.ANGRY_FLUSH : PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-cheekSpread + lx * 0.35, cheekY + ly * 0.3, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cheekSpread - rightSquish + lx * 0.35, cheekY + ly * 0.3, rx * (1 - rightSquish * 0.025), ry, 0, 0, Math.PI * 2);
        ctx.fill();

        if (showHashes) {
            drawBlushHashes(ctx, -cheekSpread + lx * 0.35, cheekY + ly * 0.3, 3, 11, inkWidth * 0.58);
            drawBlushHashes(ctx, cheekSpread - rightSquish + lx * 0.35, cheekY + ly * 0.3, 3, 11, inkWidth * 0.58);
        }
    } else {
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.arc(-40, -24, 12.5, 0, Math.PI * 2);
        ctx.fill();
    }

    if (p.expression === 'sulk') {
        drawSulkForeheadLines(ctx, headNodes, inkWidth);
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        ctx.save();
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(
            side * 42,
            5,
            17,
            side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35,
            side > 0 ? Math.PI * 1.35 : Math.PI * 0.35,
        );
        ctx.stroke();
        ctx.restore();
    }

    if (p.expression === 'mega_swallow') {
        drawRabbitMegaMouth(ctx, headNodes, inkWidth);
        return;
    }

    if (p.expression === 'chomp_teeth') {
        drawRabbitChompFace(ctx, headNodes, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedSmileyPeek(ctx, p.stuffedMini, inkWidth);
        return;
    }

    const dented = p.morph.pancake_squashed_dome || 0;
    const eyeY = lerp(-8.5, 1.5, dented) + ly;
    const eyeSpread = 12.2;
    drawRabbitEyes(ctx, p.expression, eyeSpread, lx, eyeY, inkWidth);
    drawRabbitNoseAndMouth(ctx, p.expression, lx, eyeY + 4.8, inkWidth, p.stuffedMini);
}

function drawRabbitEyes(ctx, expression, spread, lx, eyeY, inkWidth) {
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.85;

    if (expression === 'happy' || expression === 'giggle') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.arc(ex, eyeY + 3, 5.2, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
        }
    } else if (expression === 'sleep' || expression === 'blink') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.arc(ex, eyeY - 2, 5.0, Math.PI * 0.14, Math.PI * 0.86);
            ctx.stroke();
        }
    } else if (expression === 'squint_pain') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.moveTo(ex - side * 4.8, eyeY - 3.4);
            ctx.lineTo(ex + side * 2.8, eyeY);
            ctx.lineTo(ex - side * 4.8, eyeY + 3.4);
            ctx.stroke();
        }
    } else if (expression === 'tantrum') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY + 1, 2.7, 3.4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(ex - side * 5.2, eyeY - 5.2);
            ctx.lineTo(ex + side * 3.8, eyeY - 2.0);
            ctx.stroke();
        }
    } else if (expression === 'dizzy') {
        ctx.lineWidth = inkWidth * 0.68;
        for (const side of [-1, 1]) {
            const ex = side * (spread + 3) + lx;
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 4.2; a += 0.32) {
                const r = (a / (Math.PI * 4.2)) * 7.2;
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
        // wide streaming waterfall tears matching SR_014 & SR_030
        for (const side of [-1, 1]) {
            const ex = side * (spread + 1.5) + lx;
            ctx.fillStyle = PALETTE.TEAR_MAIN;
            ctx.beginPath();
            ctx.moveTo(ex - 4.5, eyeY + 2);
            ctx.quadraticCurveTo(ex + side * 12, eyeY + 18, ex + side * 22, eyeY + 39);
            ctx.lineTo(ex + side * 9, eyeY + 41);
            ctx.quadraticCurveTo(ex + side * 3, eyeY + 21, ex + 4.5, eyeY + 2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = PALETTE.TEAR_HIGHLIGHT;
            ctx.beginPath();
            ctx.moveTo(ex, eyeY + 6);
            ctx.quadraticCurveTo(ex + side * 8, eyeY + 19, ex + side * 15, eyeY + 36);
            ctx.lineTo(ex + side * 12, eyeY + 36);
            ctx.closePath();
            ctx.fill();
        }
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.fillStyle = PALETTE.INK;
            ctx.beginPath();
            ctx.arc(ex, eyeY, 6.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.beginPath();
            ctx.arc(ex - 1.9, eyeY - 2.0, 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ex + 1.8, eyeY + 1.8, 1.2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (expression === 'shock') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.beginPath();
            ctx.arc(ex, eyeY, 5.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = PALETTE.INK;
            ctx.beginPath();
            ctx.arc(ex, eyeY, 2.0, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // exact 043.tgs vertical-oval solid black bead eyes
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, 2.8, 4.2, 0, 0, Math.PI * 2);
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
    ctx.lineWidth = inkWidth * 0.78;

    if (expression === 'carrot_stuffed') {
        drawStuffedCarrotMouth(ctx, lx, baseY + 8, inkWidth);
        ctx.restore();
        return;
    }

    // signature rounded triangular bunny nose pad right between lower eyes (043.tgs path 5)
    if (!stuffedMini) {
        ctx.beginPath();
        ctx.moveTo(lx - 3.4, baseY - 1.2);
        ctx.quadraticCurveTo(lx, baseY - 2.3, lx + 3.4, baseY - 1.2);
        ctx.quadraticCurveTo(lx + 2.7, baseY + 1.8, lx, baseY + 2.2);
        ctx.quadraticCurveTo(lx - 2.7, baseY + 1.8, lx - 3.4, baseY - 1.2);
        ctx.closePath();
        ctx.fill();
    }

    if (expression === 'kiss_pucker') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 7);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(lx + 4.5, baseY + 10.5, 4.2, 4.8, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.DEEP_BLUSH;
        ctx.fill();
        ctx.stroke();
    } else if (expression === 'giggle') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 6.5);
        ctx.stroke();

        // joyful wide D-laugh mouth matching SR_006 & SR_008
        const traceLaugh = (c) => {
            c.beginPath();
            c.moveTo(lx - 15, baseY + 7);
            c.quadraticCurveTo(lx, baseY + 9, lx + 15, baseY + 7);
            c.bezierCurveTo(lx + 15, baseY + 24, lx - 15, baseY + 24, lx - 15, baseY + 7);
            c.closePath();
        };
        traceLaugh(ctx);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.save();
        traceLaugh(ctx);
        ctx.clip();
        ctx.fillStyle = PALETTE.TONGUE;
        ctx.beginPath();
        ctx.ellipse(lx, baseY + 20, 11, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        traceLaugh(ctx);
        ctx.stroke();
    } else if (expression === 'happy') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 11);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx - 3.2, baseY + 10.5, 3.2, 0.05 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx + 3.2, baseY + 10.5, 3.2, 0.1 * Math.PI, 0.95 * Math.PI);
        ctx.stroke();
    } else if (expression === 'shock') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(lx, baseY + 14.5, 4.8, 6.4, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
    } else if (expression === 'squint_pain') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 7.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(lx - 12, baseY + 8, 24, 9.5, 4.5);
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(lx - 4.2, baseY + 8.5);
        ctx.lineTo(lx - 4.2, baseY + 17);
        ctx.moveTo(lx + 4.2, baseY + 8.5);
        ctx.lineTo(lx + 4.2, baseY + 17);
        ctx.stroke();
    } else if (expression === 'tantrum') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 9);
        ctx.stroke();
        // cute angry downturned wavy pout matching SR_012 / SR_038
        ctx.beginPath();
        ctx.moveTo(lx - 9, baseY + 15);
        ctx.quadraticCurveTo(lx, baseY + 7, lx + 9, baseY + 15);
        ctx.stroke();
    } else if (expression === 'dizzy') {
        // long wavy dazed line across squashed face matching RR_044
        ctx.beginPath();
        ctx.moveTo(lx - 22, baseY + 11);
        ctx.quadraticCurveTo(lx - 11, baseY + 5, lx, baseY + 11);
        ctx.quadraticCurveTo(lx + 11, baseY + 17, lx + 22, baseY + 11);
        ctx.stroke();
    } else if (expression === 'cry') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 7);
        ctx.stroke();
        // dramatic kidney wail mouth matching SR_037
        ctx.beginPath();
        ctx.moveTo(lx - 14, baseY + 16);
        ctx.bezierCurveTo(lx - 13, baseY + 6, lx + 13, baseY + 6, lx + 14, baseY + 16);
        ctx.bezierCurveTo(lx + 12, baseY + 23, lx - 12, baseY + 23, lx - 14, baseY + 16);
        ctx.closePath();
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
    } else if (expression === 'sleep' || expression === 'sulk') {
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 11.5);
        ctx.moveTo(lx - 4, baseY + 15);
        ctx.quadraticCurveTo(lx, baseY + 11.2, lx + 4, baseY + 15);
        ctx.stroke();
    } else if (!stuffedMini) {
        // exact 043.tgs calm bunny philtrum dropping straight down without a bottom crossbar
        ctx.lineWidth = inkWidth * 0.68;
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.4);
        ctx.lineTo(lx, baseY + 14.5);
        ctx.stroke();
    }

    ctx.restore();
}

function drawRabbitChompFace(ctx, headNodes, lx, ly, inkWidth) {
    ctx.save();
    // intense slanted > < chomp eyes matching Spoiled_Rabbit #01 & Sptlee #027
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.88;
    for (const side of [-1, 1]) {
        const ex = side * 12 + lx * 0.4;
        const ey = -17 + ly;
        ctx.beginPath();
        ctx.moveTo(ex - side * 5.5, ey - 3.2);
        ctx.lineTo(ex + side * 4.2, ey + 0.5);
        ctx.lineTo(ex - side * 5.0, ey + 3.6);
        ctx.stroke();
    }

    // nose & upper lip tucked right above the wide side-jaw cutout
    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.ellipse(10, -11, 3.6, 2.3, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // clip chomp cavity cleanly to the right side of the mochi head contour matching SR_001 / SP_027
    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    const traceChompJaw = (c) => {
        c.beginPath();
        c.ellipse(39, 13, 34, 27, 0.14, 0, Math.PI * 2);
    };

    traceChompJaw(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    traceChompJaw(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(32, 31, 24, 15, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // bunny buck teeth biting down at top of jaw
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.82;
    ctx.beginPath();
    ctx.moveTo(19, -14);
    ctx.bezierCurveTo(18, -2, 29, -2, 29, -10);
    ctx.bezierCurveTo(29, -2, 40, -2, 39, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    traceChompJaw(ctx);
    ctx.lineWidth = inkWidth * 0.95;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    ctx.restore();
    ctx.restore();
}

function drawRabbitMegaMouth(ctx, headNodes, inkWidth) {
    ctx.save();
    // close-set eyes & nose crowded up near top crown matching Sptlee #068
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.ellipse(0, -45, 2.8, 3.8, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, -43, 2.8, 3.8, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(9, -38, 3.4, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -36);
    ctx.lineTo(10, -28);
    ctx.lineWidth = inkWidth * 0.75;
    ctx.stroke();

    // huge D-shaped cavern opening right out to the front edge of the head (Sptlee #068)
    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    const drawMawPath = (c) => {
        c.beginPath();
        c.moveTo(-16, -24);
        c.bezierCurveTo(18, -34, 68, -22, 72, 14);
        c.bezierCurveTo(70, 50, 16, 58, -16, 44);
        c.bezierCurveTo(-34, 34, -34, -12, -16, -24);
        c.closePath();
    };

    drawMawPath(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    drawMawPath(ctx);
    ctx.clip();

    ctx.fillStyle = PALETTE.MOUTH_THROAT;
    ctx.beginPath();
    ctx.ellipse(-6, 4, 24, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // large pink tongue filling lower half of mouth matching Sptlee #068
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(16, 36, 42, 27, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.72;
    ctx.stroke();

    // double rounded rabbit buck teeth at top rim
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.8;
    ctx.beginPath();
    ctx.moveTo(14, -29);
    ctx.bezierCurveTo(13, -15, 24, -15, 24, -24);
    ctx.bezierCurveTo(24, -15, 35, -15, 34, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    drawMawPath(ctx);
    ctx.lineWidth = inkWidth * 0.96;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function drawStuffedSmileyPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.8;
    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(-18 + side * 9, -25, 4.4, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(-18, -19, 3.0, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-18, -17);
    ctx.lineTo(-18, -10);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(18, 5);
    ctx.scale(popScale, popScale);

    // radial cheek pucker tension creases matching RaniRabbit #018 / Sptlee #112
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.68;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.35;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 22, Math.sin(angle) * 18);
        ctx.lineTo(Math.cos(angle) * 31, Math.sin(angle) * 25);
        ctx.stroke();
    }

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.arc(0, -1, 18.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(-5, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.quadraticCurveTo(0, 7, 8, 2);
    ctx.stroke();
    ctx.restore();
}

function drawStuffedCarrotMouth(ctx, lx, cy, inkWidth) {
    ctx.save();
    ctx.translate(lx + 10, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // radial cheek-pucker creases gripping the stuffed carrot matching Sptlee #094
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.68;
    for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 12);
        ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 17);
        ctx.stroke();
    }

    // plump orange carrot end stuffed into mouth
    ctx.fillStyle = PALETTE.CARROT_ORANGE;
    ctx.lineWidth = inkWidth * 0.88;
    ctx.beginPath();
    ctx.ellipse(5, 0, 15, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 green carrot leaves sticking cheerfully out
    ctx.fillStyle = PALETTE.CARROT_LEAF;
    for (const ang of [-0.48, 0, 0.48]) {
        ctx.save();
        ctx.translate(18, 1);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(8, 0, 9, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}

function drawSulkForeheadLines(ctx, headNodes, inkWidth) {
    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();
    ctx.strokeStyle = 'rgba(70, 90, 110, 0.38)';
    ctx.lineWidth = inkWidth * 0.62;
    ctx.lineCap = 'round';
    for (let x = -48; x <= 48; x += 7) {
        ctx.beginPath();
        ctx.moveTo(x, -50);
        ctx.lineTo(x, -12 + Math.abs(x) * 0.15);
        ctx.stroke();
    }
    ctx.restore();
}

function rotatePoint(x, y, rot) {
    if (rot === 0) {
        return { x, y };
    }
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return {
        x: x * c - y * s,
        y: x * s + y * c,
    };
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
