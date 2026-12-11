import { PALETTE } from '../engine/palette.js';
import { bezierNode, blendShapeTable, clamp, lerp } from '../engine/morph.js';
import {
    drawBlushHashes,
    drawChinPinchArcs,
    drawContactCrease,
    drawGooseEggBump,
    drawSeamlessLimb,
    renderTwoPassBody,
    traceClosedCubicLoop,
    traceSeamlessArmPath,
    traceTaperedEar,
} from '../engine/ink-renderer.js';

// proportions matched to @cocopry 043.gif, SP_039, SP_068 & RR_018 plump horizontal mochi bun
const HEAD_SHAPES = Object.freeze({
    idle_mochi: [
        bezierNode(0, -45, -24, 0, 24, 0),
        bezierNode(52, -23, -14, -13, 12, 13),
        bezierNode(67, 10, 0, -14, 0, 15),
        bezierNode(44, 37, 18, -5, -16, 4),
        bezierNode(0, 42, 20, 0, -20, 0),
        bezierNode(-44, 37, 16, 4, -18, -5),
        bezierNode(-67, 10, 0, 15, 0, -14),
        bezierNode(-52, -23, -12, 13, 14, -13),
    ],
    wide_chomp: [
        bezierNode(-2, -47, -25, 0, 26, -2),
        bezierNode(60, -25, -14, -14, 14, 14),
        bezierNode(74, 8, 0, -15, 0, 17),
        bezierNode(48, 39, 18, -6, -15, 5),
        bezierNode(-1, 44, 19, 0, -19, 0),
        bezierNode(-44, 37, 16, 4, -18, -5),
        bezierNode(-65, 11, 0, 15, 0, -14),
        bezierNode(-54, -22, -12, 13, 14, -14),
    ],
    mega_swallow_jaw: [
        bezierNode(-6, -66, -25, 0, 27, -2),
        bezierNode(64, -42, -17, -17, 18, 17),
        bezierNode(82, 12, 0, -22, 0, 22),
        bezierNode(56, 58, 20, -9, -20, 8),
        bezierNode(2, 65, 22, 0, -22, 0),
        bezierNode(-50, 53, 18, 8, -20, -9),
        bezierNode(-74, 12, 0, 20, 0, -20),
        bezierNode(-60, -36, -16, 17, 16, -17),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -56, -28, 0, 28, 0),
        bezierNode(72, -28, -16, -17, 18, 18),
        bezierNode(92, 15, 0, -19, 0, 20),
        bezierNode(58, 49, 24, -6, -20, 5),
        bezierNode(0, 53, 24, 0, -24, 0),
        bezierNode(-58, 49, 20, 5, -24, -6),
        bezierNode(-92, 15, 0, 20, 0, -19),
        bezierNode(-72, -28, -18, 18, 16, -17),
    ],
    // concave top dent matching RaniRabbit #044 carrot smash
    pancake_squashed_dome: [
        bezierNode(0, -10, -24, 0, 24, 0),
        bezierNode(58, -21, -18, -5, 22, 4),
        bezierNode(90, 9, 0, -11, 0, 11),
        bezierNode(58, 28, 22, -4, -18, 4),
        bezierNode(0, 31, 22, 0, -22, 0),
        bezierNode(-58, 28, 18, 4, -22, -4),
        bezierNode(-90, 9, 0, 11, 0, -11),
        bezierNode(-58, -21, -22, 4, 18, -5),
    ],
    melted_puddle: [
        bezierNode(0, -20, -26, 1, 26, 1),
        bezierNode(62, -12, -18, -4, 24, 6),
        bezierNode(96, 15, 0, -9, 0, 9),
        bezierNode(64, 30, 24, -2, -22, 2),
        bezierNode(0, 32, 24, 0, -24, 0),
        bezierNode(-64, 30, 22, 2, -24, -2),
        bezierNode(-96, 15, 0, 9, 0, -9),
        bezierNode(-62, -12, -24, 6, 18, -4),
    ],
    cheek_squish_right: [
        bezierNode(-4, -45, -24, 0, 22, 0),
        bezierNode(42, -24, -11, -13, 6, 12),
        bezierNode(47, 10, 0, -14, 0, 14),
        bezierNode(36, 37, 8, -6, -14, 5),
        bezierNode(-2, 42, 19, 0, -20, 0),
        bezierNode(-46, 37, 16, 4, -18, -5),
        bezierNode(-68, 10, 0, 15, 0, -14),
        bezierNode(-55, -22, -12, 13, 14, -13),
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
        earAngleL: -0.22,
        earAngleR: 0.23,
        earStretch: 1,
        earTipFold: 0,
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

export function drawRabbit(ctx, poseInput, inkWidth = 2.75) {
    const p = { ...createDefaultRabbitPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = lerp(-70, -33, p.squashPuddle) + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_mochi, HEAD_SHAPES, p.morph);
    const torsoSquash = 1 - p.squashPuddle * 0.72;

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const shoulderY = lerp(-32, -13, p.squashPuddle);
    const shoulderX = lerp(22, 38, p.squashPuddle);
    const armLBehindChin = p.armL.dy >= shoulderY + 3;
    const armRBehindChin = p.armR.dy >= shoulderY + 3;

    const dentedFactor = clamp(p.morph.pancake_squashed_dome || 0, 0, 1);
    const isMegaSwallow = p.expression === 'mega_swallow';
    const sweptBack = isMegaSwallow ? -0.78 : 0;
    const earAngleL = p.earAngleL + sweptBack - dentedFactor * 0.45;
    const earAngleR = p.earAngleR + sweptBack * 0.88 + dentedFactor * 0.45;
    const earLen = lerp(37, 29, dentedFactor) * p.earStretch;
    const earRootR = lerp(7.2, 6.0, clamp(p.earStretch - 1, 0, 1));
    const earTipR = lerp(8.9, 7.2, clamp(p.earStretch - 1, 0, 1));
    const tipFold = clamp(p.earTipFold || 0, 0, 1);

    const crownOffsetY = lerp(-41, -13, Math.max(dentedFactor, p.squashPuddle));
    const earSpread = lerp(9.0, 24, dentedFactor);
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

    const drawTorso = (c) => {
        const legStrut = Math.sin(p.legPhase) * 5.2;
        const liftL = p.legLiftL;
        const liftR = p.legLiftR;
        const hipHalf = lerp(26, 44, p.squashPuddle);
        const waistY = lerp(-40, -18, p.squashPuddle);

        c.moveTo(-21.5, waistY);
        c.bezierCurveTo(
            -25,
            waistY + 12 * torsoSquash,
            -hipHalf,
            -14 * torsoSquash,
            -24 - legStrut * 0.35,
            -5.5 - liftL,
        );
        c.bezierCurveTo(-24 - legStrut * 0.35, 1.5 - liftL, -7.5, 1.5 - liftL, -7.0, -7.0 - liftL * 0.45);
        // clean open inverted-U arch between chibi legs (no vertical slit)
        c.quadraticCurveTo(0, -13.0 - (liftL + liftR) * 0.2, 7.0, -7.0 - liftR * 0.45);
        c.bezierCurveTo(7.5, 1.5 - liftR, 24 + legStrut * 0.35, 1.5 - liftR, 24 + legStrut * 0.35, -5.5 - liftR);
        c.bezierCurveTo(
            hipHalf,
            -14 * torsoSquash,
            25,
            waistY + 12 * torsoSquash,
            21.5,
            waistY,
        );
        c.closePath();
    };

    const drawLeftEar = (c) => {
        traceTaperedEar(
            c,
            headBaseX + leftRootLocal.x,
            headBaseY + leftRootLocal.y,
            headBaseX + leftTipLocal.x,
            headBaseY + leftTipLocal.y,
            earRootR,
            earTipR,
            -1.3,
            tipFold,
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
            1.3,
            -tipFold,
        );
    };
    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    // unified marshmallow silhouette merges torso, resting arms, ears, and head with zero joint seams
    const bodyParts = [];
    if (p.squashPuddle < 0.72) {
        bodyParts.push(drawTorso);
    }
    if (armLBehindChin) {
        bodyParts.push((c) => traceSeamlessArmPath(c, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 7.1, 6.4, 1.4));
    }
    if (armRBehindChin) {
        bodyParts.push((c) => traceSeamlessArmPath(c, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 7.1, 6.4, -1.4));
    }
    bodyParts.push(drawLeftEar, drawRightEar, drawHead);

    renderTwoPassBody(ctx, inkWidth, bodyParts);

    // open throat only for unmorphed upright poses so heavy morphs keep crisp full chin geometry
    const isUnmorphedNeck = !p.morph.mega_swallow_jaw
        && !p.morph.pancake_squashed_dome
        && !p.morph.stuffed_bulging_cheeks
        && !p.morph.cheek_squish_right
        && !p.morph.melted_puddle
        && Math.abs(p.headRot) < 0.05
        && p.squashPuddle < 0.2;
    if (isUnmorphedNeck && !isMegaSwallow && p.expression !== 'chomp_teeth') {
        ctx.save();
        ctx.translate(headBaseX, headBaseY);
        drawChinPinchArcs(ctx, 14.5, 42.0, inkWidth);
        ctx.restore();
    }

    ctx.save();
    ctx.translate(headBaseX, headBaseY);
    ctx.rotate(p.headRot);
    if (p.gooseBump > 0.04) {
        drawGooseEggBump(ctx, 12, crownOffsetY - 2, p.gooseBump, inkWidth);
    }
    drawRabbitFace(ctx, p, headNodes, inkWidth);
    ctx.restore();

    if (!armLBehindChin) {
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 6.7, inkWidth * 0.96, -1.6);
    }
    if (!armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 6.7, inkWidth * 0.96, 1.6);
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
            ? 56
            : p.morph.pancake_squashed_dome
                ? 48
                : 38.5;
        const rightSquish = p.morph.cheek_squish_right ? 10 * p.morph.cheek_squish_right : 0;
        const cheekY = p.morph.pancake_squashed_dome ? 7 : 6.5;
        const rx = 16.0 * p.blushScale;
        const ry = 14.4 * p.blushScale;

        ctx.fillStyle = isTantrum ? PALETTE.ANGRY_FLUSH : PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-cheekSpread + lx * 0.35, cheekY + ly * 0.3, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cheekSpread - rightSquish + lx * 0.35, cheekY + ly * 0.3, rx * (1 - rightSquish * 0.025), ry, 0, 0, Math.PI * 2);
        ctx.fill();

        if (showHashes) {
            drawBlushHashes(ctx, -cheekSpread + lx * 0.35, cheekY + ly * 0.3, 3, 11, inkWidth * 0.62);
            drawBlushHashes(ctx, cheekSpread - rightSquish + lx * 0.35, cheekY + ly * 0.3, 3, 11, inkWidth * 0.62);
        }
    } else {
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-44, -27, 15.5, 13.0, -0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(38, -22, 13.0, 11.5, 0.18, 0, Math.PI * 2);
        ctx.fill();
    }

    if (p.expression === 'sulk') {
        drawSulkForeheadLines(ctx, headNodes, inkWidth);
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        drawContactCrease(
            ctx,
            side * 40,
            4,
            19,
            side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35,
            side > 0 ? Math.PI * 1.35 : Math.PI * 0.35,
            side * -4.5,
            inkWidth,
        );
    }

    if (p.expression === 'mega_swallow') {
        drawRabbitMegaMouth(ctx, headNodes, inkWidth);
        return;
    }

    if (p.expression === 'chomp_teeth') {
        drawRabbitChompFace(ctx, headNodes, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'half_swallow') {
        drawRabbitHalfSwallowFace(ctx, headNodes, p.stuffedMini, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedSmileyPeek(ctx, p.stuffedMini, inkWidth);
        return;
    }

    const dented = p.morph.pancake_squashed_dome || 0;
    const eyeY = lerp(-8.5, 1.5, dented) + ly;
    const eyeSpread = 13.6;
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
        // exact 043.gif rounded oval solid black bead eyes
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, 3.2, 3.9, 0, 0, Math.PI * 2);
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

    // signature rounded pill bunny nose pad right between lower eyes (043.gif)
    if (!stuffedMini) {
        ctx.beginPath();
        ctx.moveTo(lx - 3.6, baseY - 1.3);
        ctx.quadraticCurveTo(lx, baseY - 2.4, lx + 3.6, baseY - 1.3);
        ctx.quadraticCurveTo(lx + 2.8, baseY + 1.9, lx, baseY + 2.3);
        ctx.quadraticCurveTo(lx - 2.8, baseY + 1.9, lx - 3.6, baseY - 1.3);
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
        ctx.roundRect(lx - 14, baseY + 7.5, 28, 10.5, 5);
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(lx - 6.5, baseY + 8);
        ctx.lineTo(lx - 6.5, baseY + 17.5);
        ctx.moveTo(lx, baseY + 8);
        ctx.lineTo(lx, baseY + 17.5);
        ctx.moveTo(lx + 6.5, baseY + 8);
        ctx.lineTo(lx + 6.5, baseY + 17.5);
        ctx.stroke();
        // RaniRabbit #054 cheek sweat drop on far side
        ctx.beginPath();
        ctx.moveTo(lx - 27, baseY - 2);
        ctx.bezierCurveTo(lx - 22, baseY + 6, lx - 22, baseY + 12, lx - 27, baseY + 14);
        ctx.bezierCurveTo(lx - 32, baseY + 12, lx - 32, baseY + 6, lx - 27, baseY - 2);
        ctx.closePath();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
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
        // exact 043.gif calm bunny philtrum dropping straight down without a bottom crossbar
        ctx.lineWidth = inkWidth * 0.65;
        ctx.beginPath();
        ctx.moveTo(lx, baseY + 1.5);
        ctx.lineTo(lx, baseY + 14.8);
        ctx.stroke();
    }

    ctx.restore();
}

function drawRabbitChompFace(ctx, headNodes, lx, ly, inkWidth) {
    ctx.save();
    // determined squinting eyes + wide side-jaw chomp matching 001.gif & Sptlee #027
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.92;
    for (const side of [-1, 1]) {
        const ex = side * 12 + lx * 0.4;
        const ey = -19 + ly;
        ctx.beginPath();
        ctx.moveTo(ex - side * 5.2, ey - 3.0);
        ctx.lineTo(ex + side * 4.2, ey + 0.4);
        ctx.lineTo(ex - side * 4.8, ey + 3.4);
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(11, -13, 3.8, 2.4, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -11);
    ctx.lineTo(11, -4);
    ctx.lineWidth = inkWidth * 0.72;
    ctx.stroke();

    // clip chomp cavity cleanly to the right side of the mochi head contour matching SR_001 / SP_027
    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    const traceChompJaw = (c) => {
        c.beginPath();
        c.moveTo(4, 1);
        c.bezierCurveTo(18, -17, 68, -16, 75, 10);
        c.bezierCurveTo(78, 35, 34, 46, 10, 32);
        c.bezierCurveTo(-2, 24, -4, 10, 4, 1);
        c.closePath();
    };

    traceChompJaw(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    traceChompJaw(ctx);
    ctx.clip();
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(36, 30, 28, 16, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // bunny buck teeth biting down at top of jaw
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.moveTo(21, -15);
    ctx.bezierCurveTo(20, -2, 31, -2, 31, -10);
    ctx.bezierCurveTo(31, -2, 42, -2, 41, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    traceChompJaw(ctx);
    ctx.lineWidth = inkWidth * 0.98;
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
    ctx.ellipse(-2, -52, 3.0, 4.0, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(16, -50, 3.0, 4.0, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(8, -45, 3.6, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -43);
    ctx.lineTo(9, -34);
    ctx.lineWidth = inkWidth * 0.75;
    ctx.stroke();

    // huge D-shaped cavern opening right out to the front edge of the head (Sptlee #068)
    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    const drawMawPath = (c) => {
        c.beginPath();
        c.moveTo(-24, -29);
        c.bezierCurveTo(18, -42, 74, -28, 79, 12);
        c.bezierCurveTo(77, 54, 18, 63, -22, 48);
        c.bezierCurveTo(-44, 36, -44, -15, -24, -29);
        c.closePath();
    };

    drawMawPath(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    drawMawPath(ctx);
    ctx.clip();

    // iconic Sptlee #068 black throat arch + hanging uvula
    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.moveTo(-40, 14);
    ctx.bezierCurveTo(-38, -22, -16, -24, -10, -10);
    ctx.bezierCurveTo(-8, -2, -1, -2, 0, -10);
    ctx.bezierCurveTo(4, -22, 22, -14, 20, 14);
    ctx.closePath();
    ctx.fill();

    // large pink tongue filling lower half of mouth matching Sptlee #068
    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(14, 41, 48, 30, 0.10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.stroke();

    // double rounded rabbit buck teeth at top rim
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.moveTo(14, -36);
    ctx.bezierCurveTo(13, -19, 25, -19, 25, -29);
    ctx.bezierCurveTo(25, -19, 37, -19, 36, -34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    drawMawPath(ctx);
    ctx.lineWidth = inkWidth * 1.02;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function drawRabbitHalfSwallowFace(ctx, headNodes, mini, lx, ly, inkWidth) {
    const pop = mini?.scale ?? 1;
    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // calm bead eyes & Y-nose sitting right above the swallowed partner (RaniRabbit #019)
    for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * 12.5 + lx * 0.3, -18 + ly, 3.2, 4.0, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(lx * 0.3, -12 + ly, 4.2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = inkWidth * 0.72;
    ctx.beginPath();
    ctx.moveTo(lx * 0.3, -9.5 + ly);
    ctx.lineTo(lx * 0.3, -1 + ly);
    ctx.stroke();

    // round open lower mouth holding pale-blue shaded mini Smiley (RaniRabbit #019)
    const traceHole = (c) => {
        c.beginPath();
        c.ellipse(0, 18, 25, 21, 0, 0, Math.PI * 2);
    };
    traceHole(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    traceHole(ctx);
    ctx.clip();

    // tiny buck teeth at top rim
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.78;
    ctx.beginPath();
    ctx.ellipse(-4, -2, 5, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(4, -2, 5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // pale-blue shaded cozy mini Smiley tucked happily inside mouth
    ctx.save();
    ctx.translate(0, 21);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#CBE2EB';
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 1, 17.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(-5, -2, 1.8, 0, Math.PI * 2);
    ctx.arc(4, -2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-0.5, 1.5, 6.5, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    traceHole(ctx);
    ctx.lineWidth = inkWidth * 0.95;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();
}

function drawStuffedSmileyPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;

    // stretched whole-Smiley silhouette inside Rabbit's face + curved elastic folds matching RaniRabbit #018
    ctx.save();
    ctx.translate(4, -5);
    ctx.scale(popScale, popScale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + 0.3;
        const r0 = 23;
        const r1 = 33;
        const x0 = Math.cos(angle) * r0;
        const y0 = Math.sin(angle) * r0 * 0.86;
        const x1 = Math.cos(angle) * r1;
        const y1 = Math.sin(angle) * r1 * 0.86;
        const cx = (x0 + x1) * 0.5 - Math.sin(angle) * 4;
        const cy = (y0 + y1) * 0.5 + Math.cos(angle) * 4;

        ctx.strokeStyle = PALETTE.CONTACT_TINT;
        ctx.lineWidth = inkWidth * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();

        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.72;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
    }

    // mini Smiley head + stubby limbs pressing outward through Rabbit's cheek dough
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.9;
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.bezierCurveTo(-18, 16, -24, 24, -14, 26);
    ctx.bezierCurveTo(-8, 27, -6, 19, -5, 16);
    ctx.lineTo(5, 16);
    ctx.bezierCurveTo(6, 19, 8, 27, 14, 26);
    ctx.bezierCurveTo(24, 24, 18, 16, 13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -4, 20, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(3, -6, 1.9, 0, Math.PI * 2);
    ctx.arc(11, -6, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -2.5, 4.8, 0.1 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
    ctx.restore();

    // Rabbit's short vertical philtrum & tiny curved mouth right beneath the bulge (RaniRabbit #018)
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineWidth = inkWidth * 0.72;
    ctx.beginPath();
    ctx.moveTo(-1, 22);
    ctx.lineTo(-1, 32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-1, 34, 4.0, Math.PI * 1.15, Math.PI * 1.85);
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
