import { PALETTE } from '../engine/palette.js';
import { bezierNode, blendShapeTable, clamp, lerp } from '../engine/morph.js';
import {
    drawBlushHashes,
    drawGooseEggBump,
    drawSeamlessLimb,
    renderTwoPassBody,
    traceClosedCubicLoop,
} from '../engine/ink-renderer.js';

// proportions derived directly from 043_AgAD8woAAktp7hA.tgs Group 5 path 6 (138x114 wide horizontal mochi dome)
const HEAD_SHAPES = Object.freeze({
    idle_dome: [
        bezierNode(0, -50, -21, 0, 21, 0),
        bezierNode(44.5, -35.5, -15.5, -12.5, 15.5, 12.5),
        bezierNode(63, 1, 0, -16, 0, 16),
        bezierNode(44.5, 36.5, 15.5, -12.5, -15.5, 12.5),
        bezierNode(0, 50, 21, 0, -21, 0),
        bezierNode(-44.5, 36.5, 15.5, 12.5, -15.5, -12.5),
        bezierNode(-63, 1, 0, 16, 0, -16),
        bezierNode(-44.5, -35.5, -15.5, 12.5, 15.5, -12.5),
    ],
    // concave top dent matching RaniRabbit #044 carrot mallet impact
    pancake_squashed_dome: [
        bezierNode(0, -9, -24, 0, 24, 0),
        bezierNode(60, -22, -20, -6, 22, 5),
        bezierNode(92, 6, 0, -11, 0, 11),
        bezierNode(62, 28, 22, -5, -22, 5),
        bezierNode(0, 32, 24, 0, -24, 0),
        bezierNode(-62, 28, 22, 5, -22, -5),
        bezierNode(-92, 6, 0, 11, 0, -11),
        bezierNode(-60, -22, -22, 5, 20, -6),
    ],
    cheek_pinched_stretch: [
        bezierNode(-4, -49, -22, 0, 22, 0),
        bezierNode(46, -33, -15, -12, 18, 10),
        bezierNode(96, 6, 0, -16, 0, 16),
        bezierNode(52, 39, 22, -6, -18, 9),
        bezierNode(0, 49, 21, 0, -21, 0),
        bezierNode(-48, 37, 16, 11, -14, -12),
        bezierNode(-65, 2, 0, 16, 0, -16),
        bezierNode(-50, -34, -14, 13, 15, -13),
    ],
    mega_swallow_jaw: [
        bezierNode(0, -64, -22, 0, 22, 0),
        bezierNode(54, -44, -18, -16, 18, 16),
        bezierNode(72, 6, 0, -18, 0, 18),
        bezierNode(52, 52, 18, -14, -18, 14),
        bezierNode(0, 63, 22, 0, -22, 0),
        bezierNode(-52, 52, 18, 14, -18, -14),
        bezierNode(-72, 6, 0, 18, 0, -18),
        bezierNode(-54, -44, -18, 16, 18, -16),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -60, -26, 0, 26, 0),
        bezierNode(66, -40, -22, -16, 22, 16),
        bezierNode(90, 6, 0, -18, 0, 18),
        bezierNode(62, 49, 22, -14, -22, 14),
        bezierNode(0, 59, 26, 0, -26, 0),
        bezierNode(-62, 49, 22, 14, -22, -14),
        bezierNode(-90, 6, 0, 18, 0, -18),
        bezierNode(-66, -40, -22, 16, 22, -16),
    ],
    melted_puddle: [
        bezierNode(0, -19, -26, 1, 26, 1),
        bezierNode(62, -12, -20, -4, 24, 6),
        bezierNode(94, 14, 0, -10, 0, 10),
        bezierNode(64, 29, 24, -2, -22, 2),
        bezierNode(0, 32, 26, 0, -26, 0),
        bezierNode(-64, 29, 22, 2, -24, -2),
        bezierNode(-94, 14, 0, 10, 0, -10),
        bezierNode(-62, -12, -24, 6, 20, -4),
    ],
    cheek_squish_right: [
        bezierNode(-4, -51, -24, 0, 22, 0),
        bezierNode(41, -33, -12, -12, 7, 12),
        bezierNode(46, 4, 0, -16, 0, 16),
        bezierNode(38, 39, 8, -10, -15, 10),
        bezierNode(-2, 50, 20, 0, -22, 0),
        bezierNode(-49, 38, 16, 11, -14, -12),
        bezierNode(-67, 2, 0, 16, 0, -16),
        bezierNode(-51, -35, -14, 13, 15, -13),
    ],
});

export function createDefaultSmileyPose() {
    return {
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        headX: 0,
        headY: 0,
        headRot: 0,
        lookX: 0,
        lookY: 0,
        morph: {},
        expression: 'idle',
        blushAlpha: 0,
        blushHashes: false,
        droolSplash: false,
        gooseBump: 0,
        cheekIndentSide: 0,
        cheekIndentAmount: 0,
        armL: { dx: -33, dy: -15 },
        armR: { dx: 33, dy: -15 },
        legPhase: 0,
        legLiftL: 0,
        legLiftR: 0,
        squashPuddle: 0,
        stuffedMini: null,
    };
}

export function drawSmiley(ctx, poseInput, inkWidth = 3.25) {
    const p = { ...createDefaultSmileyPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = lerp(-76, -34, p.squashPuddle) + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_dome, HEAD_SHAPES, p.morph);
    const torsoSquash = 1 - p.squashPuddle * 0.72;

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const shoulderY = lerp(-31, -12, p.squashPuddle);
    const shoulderX = lerp(25, 38, p.squashPuddle);
    const armLBehindChin = p.armL.dy >= shoulderY + 3;
    const armRBehindChin = p.armR.dy >= shoulderY + 3;

    // pass A: compact chibi torso & stubby marshmallow feet underneath the chin contour
    if (p.squashPuddle < 0.88) {
        const drawTorso = (c) => {
            const legStrut = Math.sin(p.legPhase) * 5.5;
            const liftL = p.legLiftL;
            const liftR = p.legLiftR;
            const hipHalf = lerp(29, 44, p.squashPuddle);
            const waistY = lerp(-39, -18, p.squashPuddle);

            c.moveTo(-23, waistY);
            c.bezierCurveTo(
                -28,
                waistY + 11 * torsoSquash,
                -hipHalf,
                -15 * torsoSquash,
                -26 - legStrut * 0.35,
                -6 - liftL,
            );
            c.bezierCurveTo(-27 - legStrut * 0.35, 1.5 - liftL, -4.5, 1.5 - liftL, -4.5, -7.5 - liftL * 0.4);
            c.lineTo(4.5, -7.5 - liftR * 0.4);
            c.bezierCurveTo(4.5, 1.5 - liftR, 27 + legStrut * 0.35, 1.5 - liftR, 26 + legStrut * 0.35, -6 - liftR);
            c.bezierCurveTo(
                hipHalf,
                -15 * torsoSquash,
                28,
                waistY + 11 * torsoSquash,
                23,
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

    if (armLBehindChin) {
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 7.0, inkWidth * 0.94, 1.5);
    }
    if (armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 7.0, inkWidth * 0.94, -1.5);
    }

    // pass B: wide smooth horizontal mochi dome with crisp chin arc overlapping torso
    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    renderTwoPassBody(ctx, inkWidth, [drawHead]);

    ctx.save();
    ctx.translate(headBaseX, headBaseY);
    ctx.rotate(p.headRot);
    if (p.gooseBump > 0.04) {
        const crownTop = lerp(-49, -15, Math.max(p.morph.pancake_squashed_dome || 0, p.squashPuddle));
        drawGooseEggBump(ctx, -4, crownTop, p.gooseBump, inkWidth);
    }
    drawSmileyFace(ctx, p, headNodes, inkWidth);
    ctx.restore();

    if (!armLBehindChin) {
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 7.0, inkWidth * 0.94, -1.8);
    }
    if (!armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 7.0, inkWidth * 0.94, 1.8);
    }

    ctx.restore();
}

function drawSmileyFace(ctx, p, headNodes, inkWidth) {
    const lx = p.lookX;
    const ly = p.lookY;

    // light-blue drool/saliva splash on dome when bitten matching Sptlee #027
    if (p.droolSplash) {
        ctx.save();
        ctx.beginPath();
        traceClosedCubicLoop(ctx, headNodes);
        ctx.clip();
        ctx.fillStyle = PALETTE.DROOL_BLUE;
        ctx.beginPath();
        ctx.moveTo(14, -54);
        ctx.bezierCurveTo(6, -34, 8, -14, 18, -10);
        ctx.bezierCurveTo(26, -8, 28, -24, 34, -22);
        ctx.bezierCurveTo(40, -20, 40, -4, 48, -6);
        ctx.bezierCurveTo(58, -10, 62, -36, 48, -54);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    const effectiveBlush = p.expression === 'tantrum' ? 0.95 : p.blushAlpha;
    if (effectiveBlush > 0.02) {
        ctx.save();
        ctx.globalAlpha = clamp(effectiveBlush, 0, 1);
        ctx.fillStyle = p.expression === 'tantrum' ? PALETTE.ANGRY_FLUSH : PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-34 + lx * 0.35, 5 + ly * 0.3, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(34 + lx * 0.35, 5 + ly * 0.3, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        if (p.blushHashes || p.expression === 'kiss_pucker' || p.expression === 'tantrum') {
            drawBlushHashes(ctx, -34 + lx * 0.35, 5 + ly * 0.3, 3, 10, inkWidth * 0.58);
            drawBlushHashes(ctx, 34 + lx * 0.35, 5 + ly * 0.3, 3, 10, inkWidth * 0.58);
        }
        ctx.restore();
    }

    if (p.expression === 'sulk') {
        ctx.save();
        ctx.beginPath();
        traceClosedCubicLoop(ctx, headNodes);
        ctx.clip();
        ctx.strokeStyle = 'rgba(70, 90, 110, 0.38)';
        ctx.lineWidth = inkWidth * 0.62;
        ctx.lineCap = 'round';
        for (let x = -52; x <= 52; x += 7) {
            ctx.beginPath();
            ctx.moveTo(x, -54);
            ctx.lineTo(x, -12 + Math.abs(x) * 0.14);
            ctx.stroke();
        }
        ctx.restore();
    }

    // radiating pinch tension creases matching Sptlee #025 & #060
    const pinchWeight = p.morph.cheek_pinched_stretch || 0;
    if (pinchWeight > 0.25) {
        ctx.save();
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.62;
        ctx.lineCap = 'round';
        ctx.globalAlpha = clamp((pinchWeight - 0.2) * 1.3, 0, 1);
        for (const [y0, x0, y1] of [[-8, 66, -14], [4, 62, 4], [16, 65, 22]]) {
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(86, y1);
            ctx.stroke();
        }
        ctx.restore();
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        ctx.save();
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(
            side * 38,
            3,
            19,
            side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35,
            side > 0 ? Math.PI * 1.35 : Math.PI * 0.35,
        );
        ctx.stroke();
        ctx.restore();
    }

    if (p.expression === 'mega_swallow') {
        drawSmileyMegaMaw(ctx, headNodes, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedRabbitPeek(ctx, p.stuffedMini, inkWidth);
    }

    const dented = p.morph.pancake_squashed_dome || 0;
    const eyeY = lerp(-10.5, 1.5, dented) + ly;
    const spread = 13.8;

    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.86;

    if (p.expression === 'happy' || p.expression === 'giggle') {
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY + 3, 5.5, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
        }
    } else if (p.expression === 'sleep' || p.expression === 'blink') {
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY - 2, 5.2, Math.PI * 0.14, Math.PI * 0.86);
            ctx.stroke();
        }
    } else if (p.expression === 'tantrum') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY + 1, 2.9, 3.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(ex - side * 5.8, eyeY - 5.5);
            ctx.lineTo(ex + side * 4.2, eyeY - 2.0);
            ctx.stroke();
        }
    } else if (p.expression === 'wavy_daze') {
        // tiny dazed eyes pushed low near wavy mouth matching RaniRabbit #044
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * 11 + lx, eyeY + 2, 2.6, 3.3, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (p.expression === 'dizzy') {
        ctx.lineWidth = inkWidth * 0.68;
        for (const side of [-1, 1]) {
            const ex = side * (spread + 2) + lx;
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 4.2; a += 0.35) {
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
    } else if (p.expression === 'shock_sweat') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.ellipse(ex, eyeY, 3.1, 4.3, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (p.expression === 'cry') {
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.fillStyle = PALETTE.TEAR_MAIN;
            ctx.beginPath();
            ctx.moveTo(ex - 4, eyeY + 3);
            ctx.quadraticCurveTo(ex + side * 10, eyeY + 20, ex + side * 18, eyeY + 41);
            ctx.lineTo(ex + side * 6, eyeY + 42);
            ctx.quadraticCurveTo(ex + side * 2, eyeY + 20, ex + 4, eyeY + 3);
            ctx.closePath();
            ctx.fill();
        }
        ctx.fillStyle = PALETTE.INK;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY, 5.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.beginPath();
            ctx.arc(side * spread + lx - 1.6, eyeY - 1.8, 2.0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = PALETTE.INK;
        }
    } else if (!p.stuffedMini) {
        // exact 043.tgs vertical-oval solid black dot eyes
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * spread + lx, eyeY, 3.0, 4.3, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    if (p.expression === 'carrot_stuffed') {
        drawSmileyStuffedCarrot(ctx, lx, eyeY + 14, inkWidth);
    } else if (p.expression === 'giant_grin' || p.expression === 'giggle') {
        // huge ecstatic crescent grin matching RaniRabbit #079 / #104
        const traceGrin = (c) => {
            c.beginPath();
            c.moveTo(lx - 34, eyeY + 6);
            c.quadraticCurveTo(lx, eyeY + 4, lx + 34, eyeY + 6);
            c.bezierCurveTo(lx + 34, eyeY + 40, lx - 34, eyeY + 40, lx - 34, eyeY + 6);
            c.closePath();
        };
        traceGrin(ctx);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.save();
        traceGrin(ctx);
        ctx.clip();
        ctx.fillStyle = PALETTE.TONGUE;
        ctx.beginPath();
        ctx.ellipse(lx, eyeY + 30, 24, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fillRect(lx - 36, eyeY + 3, 72, 7.5);
        ctx.strokeRect(lx - 36, eyeY + 3, 72, 7.5);
        ctx.restore();
        traceGrin(ctx);
        ctx.stroke();
    } else if (p.expression === 'kiss_pucker') {
        ctx.beginPath();
        ctx.ellipse(lx + 5, eyeY + 11, 4.4, 5.0, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.DEEP_BLUSH;
        ctx.fill();
        ctx.stroke();
    } else if (p.expression === 'wavy_daze' || p.expression === 'dizzy') {
        // wide squashed wavy mouth matching RaniRabbit #044
        ctx.beginPath();
        ctx.moveTo(-46, eyeY + 12);
        ctx.bezierCurveTo(-28, eyeY + 5, -16, eyeY + 19, 0, eyeY + 11);
        ctx.bezierCurveTo(16, eyeY + 4, 28, eyeY + 19, 46, eyeY + 10);
        ctx.stroke();
    } else if (p.expression === 'toothy_stretch') {
        // Sptlee #060 stretchy wide toothy grin
        ctx.beginPath();
        ctx.moveTo(-16, eyeY + 10);
        ctx.quadraticCurveTo(22, eyeY + 31, 58, eyeY + 7);
        ctx.quadraticCurveTo(22, eyeY + 16, -16, eyeY + 10);
        ctx.closePath();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(6, eyeY + 13);
        ctx.lineTo(6, eyeY + 20);
        ctx.moveTo(22, eyeY + 14);
        ctx.lineTo(22, eyeY + 22);
        ctx.moveTo(38, eyeY + 12);
        ctx.lineTo(38, eyeY + 18);
        ctx.stroke();
    } else if (p.expression === 'chomp_latch') {
        ctx.beginPath();
        ctx.ellipse(28, eyeY + 12, 16, 11, -0.1, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.beginPath();
        ctx.roundRect(17, eyeY + 2, 20, 6.5, 2.5);
        ctx.fill();
        ctx.stroke();
    } else if (p.expression === 'cry' || p.expression === 'tantrum' || p.expression === 'sulk') {
        ctx.beginPath();
        ctx.arc(lx, eyeY + 20, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else if (p.stuffedMini) {
        // broad contented smile right under swallowed rabbit bulge matching Sptlee #097
        ctx.beginPath();
        ctx.arc(-6, 13, 24, 0.1 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    } else {
        // exact 043.tgs path 9 wide serene smile extending past outer edges of both eyes
        ctx.lineWidth = inkWidth * 0.80;
        ctx.beginPath();
        ctx.moveTo(lx - 18.5, eyeY + 7.2);
        ctx.quadraticCurveTo(lx, eyeY + 17.5, lx + 18.5, eyeY + 6.8);
        ctx.stroke();
    }

    ctx.restore();
}

function drawSmileyMegaMaw(ctx, headNodes, inkWidth) {
    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.ellipse(-6, -46, 3.3, 4.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, -44, 3.3, 4.8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    // huge crescent maw matching RaniRabbit #080
    const drawMawPath = (c) => {
        c.beginPath();
        c.moveTo(-46, -12);
        c.bezierCurveTo(-24, -34, 38, -32, 56, -8);
        c.bezierCurveTo(64, 28, 36, 52, 2, 52);
        c.bezierCurveTo(-34, 52, -54, 24, -46, -12);
        c.closePath();
    };

    drawMawPath(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    drawMawPath(ctx);
    ctx.clip();

    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(4, 36, 42, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.72;
    ctx.stroke();

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.rect(-54, -32, 114, 15);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    drawMawPath(ctx);
    ctx.lineWidth = inkWidth * 0.95;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
}

function drawStuffedRabbitPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;
    ctx.save();
    ctx.translate(10, -8);
    ctx.scale(popScale, popScale);

    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.68;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 23, Math.sin(angle) * 19);
        ctx.lineTo(Math.cos(angle) * 32, Math.sin(angle) * 27);
        ctx.stroke();
    }

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.82;
    for (const [ex, rot] of [[-3, -0.08], [5, 0.08]]) {
        ctx.beginPath();
        ctx.ellipse(ex, -19, 3.8, 10.5, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.CHEEK_BLUSH;
    ctx.beginPath();
    ctx.arc(-9, 2, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(10, 2, 5.0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(-3.5, -2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(4.5, -2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.5, 0);
    ctx.lineTo(0.5, 6);
    ctx.stroke();
    ctx.restore();
}

function drawSmileyStuffedCarrot(ctx, lx, cy, inkWidth) {
    ctx.save();
    ctx.translate(lx + 12, cy);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.68;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 13);
        ctx.lineTo(Math.cos(a) * 21, Math.sin(a) * 18);
        ctx.stroke();
    }

    ctx.fillStyle = PALETTE.CARROT_ORANGE;
    ctx.lineWidth = inkWidth * 0.88;
    ctx.beginPath();
    ctx.ellipse(5, 0, 16, 13, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.CARROT_LEAF;
    for (const ang of [-0.5, 0, 0.5]) {
        ctx.save();
        ctx.translate(19, 1);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(8, 0, 9.5, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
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
