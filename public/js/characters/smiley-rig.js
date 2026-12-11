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
} from '../engine/ink-renderer.js';

// proportions matched to @cocopry 043.gif, 001.gif, SP_025, SP_097, RR_044 & RR_080
const HEAD_SHAPES = Object.freeze({
    idle_dome: [
        bezierNode(0, -51, -24, 0, 24, 0),
        bezierNode(47, -36, -16, -12, 16, 12),
        bezierNode(68, 1, 0, -17, 0, 17),
        bezierNode(46, 38, 16, -12, -16, 12),
        bezierNode(0, 49, 22, 0, -22, 0),
        bezierNode(-46, 38, 16, 12, -16, -12),
        bezierNode(-68, 1, 0, 17, 0, -17),
        bezierNode(-47, -36, -16, 12, 16, -12),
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
        bezierNode(-4, -50, -23, 0, 23, 0),
        bezierNode(48, -33, -15, -12, 20, 10),
        bezierNode(104, 4, 0, -15, 0, 15),
        bezierNode(54, 40, 24, -6, -18, 9),
        bezierNode(0, 49, 22, 0, -22, 0),
        bezierNode(-48, 38, 16, 11, -14, -12),
        bezierNode(-67, 2, 0, 16, 0, -16),
        bezierNode(-50, -35, -14, 13, 15, -13),
    ],
    mega_swallow_jaw: [
        bezierNode(0, -66, -24, 0, 24, 0),
        bezierNode(58, -46, -18, -16, 18, 16),
        bezierNode(76, 6, 0, -19, 0, 19),
        bezierNode(54, 54, 18, -14, -18, 14),
        bezierNode(0, 65, 24, 0, -24, 0),
        bezierNode(-54, 54, 18, 14, -18, -14),
        bezierNode(-76, 6, 0, 19, 0, -19),
        bezierNode(-58, -46, -18, 16, 18, -16),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -62, -28, 0, 28, 0),
        bezierNode(68, -42, -22, -16, 22, 16),
        bezierNode(92, 6, 0, -19, 0, 19),
        bezierNode(64, 51, 22, -14, -22, 14),
        bezierNode(0, 61, 28, 0, -28, 0),
        bezierNode(-64, 51, 22, 14, -22, -14),
        bezierNode(-92, 6, 0, 19, 0, -19),
        bezierNode(-68, -42, -22, 16, 22, -16),
    ],
    melted_puddle: [
        bezierNode(0, -20, -26, 1, 26, 1),
        bezierNode(62, -12, -20, -4, 24, 6),
        bezierNode(96, 14, 0, -10, 0, 10),
        bezierNode(64, 29, 24, -2, -22, 2),
        bezierNode(0, 32, 26, 0, -26, 0),
        bezierNode(-64, 29, 22, 2, -24, -2),
        bezierNode(-96, 14, 0, 10, 0, -10),
        bezierNode(-62, -12, -24, 6, 20, -4),
    ],
    cheek_squish_right: [
        bezierNode(-4, -50, -24, 0, 22, 0),
        bezierNode(42, -33, -12, -12, 7, 12),
        bezierNode(47, 4, 0, -16, 0, 16),
        bezierNode(38, 39, 8, -10, -15, 10),
        bezierNode(-2, 49, 20, 0, -22, 0),
        bezierNode(-49, 38, 16, 11, -14, -12),
        bezierNode(-68, 2, 0, 16, 0, -16),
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

export function drawSmiley(ctx, poseInput, inkWidth = 2.75) {
    const p = { ...createDefaultSmileyPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = lerp(-74, -34, p.squashPuddle) + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_dome, HEAD_SHAPES, p.morph);
    const torsoSquash = 1 - p.squashPuddle * 0.72;

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const shoulderY = lerp(-31, -12, p.squashPuddle);
    const shoulderX = lerp(23, 38, p.squashPuddle);
    const armLBehindChin = p.armL.dy >= shoulderY + 3;
    const armRBehindChin = p.armR.dy >= shoulderY + 3;

    const drawTorso = (c) => {
        const legStrut = Math.sin(p.legPhase) * 5.2;
        const liftL = p.legLiftL;
        const liftR = p.legLiftR;
        const hipHalf = lerp(27, 44, p.squashPuddle);
        const waistY = lerp(-39, -18, p.squashPuddle);

        c.moveTo(-22.5, waistY);
        c.bezierCurveTo(
            -26,
            waistY + 12 * torsoSquash,
            -hipHalf,
            -14 * torsoSquash,
            -25 - legStrut * 0.35,
            -5.5 - liftL,
        );
        c.bezierCurveTo(-25 - legStrut * 0.35, 1.5 - liftL, -7.8, 1.5 - liftL, -7.2, -7.0 - liftL * 0.45);
        // clean open inverted-U arch between chibi legs (no vertical slit)
        c.quadraticCurveTo(0, -13.0 - (liftL + liftR) * 0.2, 7.2, -7.0 - liftR * 0.45);
        c.bezierCurveTo(7.8, 1.5 - liftR, 25 + legStrut * 0.35, 1.5 - liftR, 25 + legStrut * 0.35, -5.5 - liftR);
        c.bezierCurveTo(
            hipHalf,
            -14 * torsoSquash,
            26,
            waistY + 12 * torsoSquash,
            22.5,
            waistY,
        );
        c.closePath();
    };

    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    // unified marshmallow silhouette merges torso, resting arms, and wide mochi dome cleanly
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
    bodyParts.push(drawHead);

    renderTwoPassBody(ctx, inkWidth, bodyParts);

    const isUnmorphedNeck = !p.morph.mega_swallow_jaw
        && !p.morph.pancake_squashed_dome
        && !p.morph.stuffed_bulging_cheeks
        && !p.morph.cheek_pinched_stretch
        && !p.morph.cheek_squish_right
        && !p.morph.melted_puddle
        && Math.abs(p.headRot) < 0.05
        && p.squashPuddle < 0.2;
    if (isUnmorphedNeck && p.expression !== 'mega_swallow') {
        ctx.save();
        ctx.translate(headBaseX, headBaseY);
        drawChinPinchArcs(ctx, 15.0, 49.0, inkWidth);
        ctx.restore();
    }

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
        drawSeamlessLimb(ctx, -shoulderX, shoulderY, p.armL.dx, p.armL.dy, 6.8, inkWidth * 0.96, -1.6);
    }
    if (!armRBehindChin) {
        drawSeamlessLimb(ctx, shoulderX, shoulderY, p.armR.dx, p.armR.dy, 6.8, inkWidth * 0.96, 1.6);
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
        ctx.moveTo(-54, -42);
        ctx.bezierCurveTo(-50, -14, -44, 0, -34, -2);
        ctx.bezierCurveTo(-26, -4, -24, -18, -18, -16);
        ctx.bezierCurveTo(-12, -14, -12, 4, -2, 2);
        ctx.bezierCurveTo(8, 0, 10, -28, -4, -52);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.TEAR_HIGHLIGHT;
        ctx.beginPath();
        ctx.ellipse(-34, -24, 4.5, 8.5, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    const effectiveBlush = p.expression === 'tantrum' ? 0.95 : p.blushAlpha;
    if (effectiveBlush > 0.02 && p.expression !== 'googly_shock') {
        ctx.save();
        ctx.globalAlpha = clamp(effectiveBlush, 0, 1);
        ctx.fillStyle = p.expression === 'tantrum' ? PALETTE.ANGRY_FLUSH : PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-35 + lx * 0.35, 5 + ly * 0.3, 13.5, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(35 + lx * 0.35, 5 + ly * 0.3, 13.5, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();
        if (p.blushHashes || p.expression === 'kiss_pucker' || p.expression === 'tantrum') {
            drawBlushHashes(ctx, -35 + lx * 0.35, 5 + ly * 0.3, 3, 10, inkWidth * 0.62);
            drawBlushHashes(ctx, 35 + lx * 0.35, 5 + ly * 0.3, 3, 10, inkWidth * 0.62);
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

    // radiating pinch tension creases + cel contact fold clipped cleanly inside stretched head (Sptlee #025)
    const pinchWeight = p.morph.cheek_pinched_stretch || 0;
    if (pinchWeight > 0.22) {
        ctx.save();
        ctx.beginPath();
        traceClosedCubicLoop(ctx, headNodes);
        ctx.clip();
        ctx.lineCap = 'round';
        ctx.globalAlpha = clamp((pinchWeight - 0.18) * 1.25, 0, 1);
        const foldLines = [[-16, 62, -14], [-4, 58, -5], [8, 60, 9], [20, 62, 22], [30, 56, 30]];
        for (const [y0, x0, y1] of foldLines) {
            ctx.strokeStyle = PALETTE.CONTACT_TINT;
            ctx.lineWidth = inkWidth * 1.45;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(100, y1);
            ctx.stroke();

            ctx.strokeStyle = PALETTE.INK;
            ctx.lineWidth = inkWidth * 0.66;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(100, y1);
            ctx.stroke();
        }
        ctx.restore();
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        drawContactCrease(
            ctx,
            side * 38,
            3,
            19,
            side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35,
            side > 0 ? Math.PI * 1.35 : Math.PI * 0.35,
            side * -4.5,
            inkWidth,
        );
    }

    if (p.expression === 'mega_swallow') {
        drawSmileyMegaMaw(ctx, headNodes, inkWidth);
        return;
    }

    if (p.expression === 'googly_shock') {
        drawSmileyGooglyShock(ctx, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'pinch_squint') {
        drawSmileyPinchSquint(ctx, lx, ly, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedRabbitPeek(ctx, p.stuffedMini, inkWidth);
    }

    const dented = p.morph.pancake_squashed_dome || 0;
    const eyeY = lerp(-9.5, 1.5, dented) + ly;
    const spread = 14.2;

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
        // exact 043.gif vertical-pill solid black eyes
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.ellipse(side * spread + lx, eyeY, 3.2, 4.6, 0, 0, Math.PI * 2);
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
        // wide dramatic squashed wavy smile matching RaniRabbit #044
        ctx.beginPath();
        ctx.moveTo(-60, eyeY + 6);
        ctx.quadraticCurveTo(-56, eyeY + 18, -38, eyeY + 13);
        ctx.bezierCurveTo(-22, eyeY + 7, -14, eyeY + 20, 0, eyeY + 13);
        ctx.bezierCurveTo(14, eyeY + 6, 22, eyeY + 20, 38, eyeY + 13);
        ctx.quadraticCurveTo(56, eyeY + 17, 60, eyeY + 5);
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
        // RaniRabbit #054 playful cheek-munch grin pressing right onto partner's cheek
        ctx.beginPath();
        ctx.ellipse(38, eyeY + 12, 18, 12, -0.08, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.TONGUE;
        ctx.beginPath();
        ctx.ellipse(36, eyeY + 18, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.beginPath();
        ctx.roundRect(24, eyeY + 1, 24, 6.5, 3);
        ctx.fill();
        ctx.stroke();
    } else if (p.expression === 'cry' || p.expression === 'tantrum' || p.expression === 'sulk') {
        ctx.beginPath();
        ctx.arc(lx, eyeY + 20, 11, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else if (p.stuffedMini) {
        // broad contented smile right under swallowed rabbit bulge matching Sptlee #097
        ctx.lineWidth = inkWidth * 0.92;
        ctx.beginPath();
        ctx.arc(-4, 15, 28, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
    } else {
        // exact 043.gif warm U-cupped smile extending past outer edges of both eyes
        ctx.lineWidth = inkWidth * 0.85;
        ctx.beginPath();
        ctx.moveTo(lx - 20.5, eyeY + 5.5);
        ctx.quadraticCurveTo(lx, eyeY + 19.5, lx + 20.5, eyeY + 5.2);
        ctx.stroke();
    }

    ctx.restore();
}

function drawSmileyGooglyShock(ctx, lx, ly, inkWidth) {
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const baseY = -8 + ly;
    // pink oval cheeks tucked just beneath the googly eyes matching 001.gif
    ctx.fillStyle = PALETTE.CHEEK_BLUSH;
    ctx.beginPath();
    ctx.ellipse(-28 + lx * 0.4, baseY + 12, 11.5, 6.8, 0, 0, Math.PI * 2);
    ctx.ellipse(28 + lx * 0.4, baseY + 12, 11.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // wide stunned smile right beneath the eyes
    ctx.lineWidth = inkWidth * 0.92;
    ctx.beginPath();
    ctx.moveTo(lx - 21, baseY + 11);
    ctx.quadraticCurveTo(lx, baseY + 26, lx + 21, baseY + 11);
    ctx.stroke();

    // giant touching white circular googly eyes with bold black pupils matching 001.gif
    for (const side of [-1, 1]) {
        const ex = side * 11.8 + lx * 0.4;
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.lineWidth = inkWidth * 0.92;
        ctx.beginPath();
        ctx.arc(ex, baseY - 2, 12.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PALETTE.INK;
        ctx.beginPath();
        ctx.arc(ex - side * 1.2, baseY - 1.5, 4.4, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
}

function drawSmileyPinchSquint(ctx, lx, ly, inkWidth) {
    ctx.save();
    ctx.strokeStyle = PALETTE.INK;
    ctx.fillStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // far eye stays calm oval dot; near (+x) eye squints shut into a cute slanted wedge matching Sptlee #025
    ctx.beginPath();
    ctx.ellipse(16 + lx * 0.3, -4 + ly, 3.8, 4.9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = inkWidth * 1.1;
    ctx.beginPath();
    ctx.moveTo(31, -13 + ly);
    ctx.quadraticCurveTo(37, -10 + ly, 42, -5 + ly);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(36, -9 + ly, 5.2, 2.8, 0.45, 0, Math.PI * 2);
    ctx.fill();

    // wide warm smile curving sharply up toward the pulled cheek edge
    ctx.lineWidth = inkWidth * 0.92;
    ctx.beginPath();
    ctx.moveTo(4 + lx * 0.2, 10 + ly);
    ctx.quadraticCurveTo(36, 22 + ly, 52, -2 + ly);
    ctx.stroke();
    ctx.restore();
}

function drawSmileyMegaMaw(ctx, headNodes, inkWidth) {
    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.ellipse(-6, -50, 3.3, 4.8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, -48, 3.3, 4.8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    traceClosedCubicLoop(ctx, headNodes);
    ctx.clip();

    // subtle left-rim ice cel shade matching RaniRabbit #080
    ctx.strokeStyle = PALETTE.CONTACT_TINT;
    ctx.lineWidth = 10;
    traceClosedCubicLoop(ctx, headNodes);
    ctx.stroke();

    // huge crescent maw matching RaniRabbit #080
    const drawMawPath = (c) => {
        c.beginPath();
        c.moveTo(-48, -14);
        c.bezierCurveTo(-24, -40, 40, -38, 59, -10);
        c.bezierCurveTo(67, 29, 38, 54, 2, 54);
        c.bezierCurveTo(-36, 54, -56, 26, -48, -14);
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
    ctx.ellipse(4, 38, 46, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.stroke();

    // gently curved upper white tooth-band matching RaniRabbit #080
    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.88;
    ctx.beginPath();
    ctx.moveTo(-58, -38);
    ctx.lineTo(64, -38);
    ctx.lineTo(64, -18);
    ctx.quadraticCurveTo(4, -29, -58, -16);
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

function drawStuffedRabbitPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;
    ctx.save();
    ctx.translate(4, -14);
    ctx.scale(popScale * 1.15, popScale * 1.15);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // curved elastic cheek-fold creases + cel shading matching Sptlee #097
    for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2 + 0.4;
        const x0 = Math.cos(angle) * 22;
        const y0 = Math.sin(angle) * 19;
        const x1 = Math.cos(angle) * 32;
        const y1 = Math.sin(angle) * 27;
        const cx = (x0 + x1) * 0.5 - Math.sin(angle) * 3.5;
        const cy = (y0 + y1) * 0.5 + Math.cos(angle) * 3.5;

        ctx.strokeStyle = PALETTE.CONTACT_TINT;
        ctx.lineWidth = inkWidth * 1.35;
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

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.88;

    // twin tiny ears + round head + squished outstretched torso matching Sptlee #097
    for (const [ex, rot] of [[-4, -0.06], [4.5, 0.06]]) {
        ctx.beginPath();
        ctx.ellipse(ex, -22, 3.6, 10.2, rot, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.bezierCurveTo(-24, 15, -30, 22, -16, 24);
    ctx.quadraticCurveTo(-4, 25, 8, 22);
    ctx.bezierCurveTo(18, 20, 18, 12, 12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(0, -3, 18.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.CHEEK_BLUSH;
    ctx.beginPath();
    ctx.arc(11, -1, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.arc(-4.5, -5, 1.7, 0, Math.PI * 2);
    ctx.arc(3.5, -5, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = inkWidth * 0.65;
    ctx.beginPath();
    ctx.moveTo(-0.5, -3);
    ctx.lineTo(-0.5, 3);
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
