import { PALETTE } from '../engine/palette.js';
import { bezierNode, blendShapeTable, clamp, lerp } from '../engine/morph.js';
import { drawSeamlessLimb, renderTwoPassBody, traceClosedCubicLoop } from '../engine/ink-renderer.js';

const HEAD_SHAPES = Object.freeze({
    idle_dome: [
        bezierNode(0, -49, -15.4, 0, 15.4, 0),
        bezierNode(41, -34.6, -15.8, -13.3, 15.8, 13.3),
        bezierNode(58, 0, 0, -13, 0, 13),
        bezierNode(41, 34.6, 15.8, -13.3, -15.8, 13.3),
        bezierNode(0, 48, 15.4, 0, -15.4, 0),
        bezierNode(-41, 34.6, 15.8, 13.3, -15.8, -13.3),
        bezierNode(-58, 0, 0, 13, 0, -13),
        bezierNode(-41, -34.6, -15.8, 13.3, 15.8, -13.3),
    ],
    pancake_squashed_dome: [
        bezierNode(0, -21, -24, 3, 24, 3),
        bezierNode(62, -20, -22, -7, 22, 7),
        bezierNode(90, 5, 0, -9, 0, 9),
        bezierNode(62, 27, 22, -6, -22, 6),
        bezierNode(0, 31, 24, 0, -24, 0),
        bezierNode(-62, 27, 22, 6, -22, -6),
        bezierNode(-90, 5, 0, 9, 0, -9),
        bezierNode(-62, -20, -22, 7, 22, -7),
    ],
    cheek_pinched_stretch: [
        bezierNode(-4, -46, -15, 0, 15, 0),
        bezierNode(36, -32, -14, -12, 18, 12),
        bezierNode(110, 8, -12, -13, -12, 13),
        bezierNode(50, 36, 22, -6, -20, 8),
        bezierNode(0, 46, 16, 0, -16, 0),
        bezierNode(-42, 33, 15, 13, -15, -13),
        bezierNode(-58, 0, 0, 13, 0, -13),
        bezierNode(-41, -33, -15, 13, 15, -13),
    ],
    mega_swallow_jaw: [
        bezierNode(0, -64, -18, 0, 18, 0),
        bezierNode(49, -44, -18, -16, 18, 16),
        bezierNode(68, 4, 0, -17, 0, 17),
        bezierNode(48, 50, 18, -14, -18, 14),
        bezierNode(0, 62, 18, 0, -18, 0),
        bezierNode(-48, 50, 18, 14, -18, -14),
        bezierNode(-68, 4, 0, 17, 0, -17),
        bezierNode(-49, -44, -18, 16, 18, -16),
    ],
    stuffed_bulging_cheeks: [
        bezierNode(0, -60, -24, 0, 24, 0),
        bezierNode(64, -40, -22, -16, 22, 16),
        bezierNode(88, 6, 0, -17, 0, 17),
        bezierNode(60, 48, 22, -14, -22, 14),
        bezierNode(0, 58, 24, 0, -24, 0),
        bezierNode(-60, 48, 22, 14, -22, -14),
        bezierNode(-88, 6, 0, 17, 0, -17),
        bezierNode(-64, -40, -22, 16, 22, -16),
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
        cheekIndentSide: 0,
        cheekIndentAmount: 0,
        armL: { dx: -32, dy: -28 },
        armR: { dx: 32, dy: -28 },
        legPhase: 0,
        legLiftL: 0,
        legLiftR: 0,
        stuffedMini: null,
    };
}

export function drawSmiley(ctx, poseInput, inkWidth = 4.2) {
    const p = { ...createDefaultSmileyPose(), ...poseInput };
    const headBaseX = p.headX;
    const headBaseY = -88 + p.headY;
    const headNodes = blendShapeTable(HEAD_SHAPES.idle_dome, HEAD_SHAPES, p.morph);

    ctx.save();
    ctx.translate(p.offsetX, p.offsetY);
    ctx.rotate(p.rotation);
    ctx.scale(p.scaleX, p.scaleY);

    const drawTorso = (c) => {
        const legStrut = Math.sin(p.legPhase) * 6;
        const liftL = p.legLiftL;
        const liftR = p.legLiftR;

        c.moveTo(-24, -60);
        c.bezierCurveTo(-28, -44, -29, -18, -26 - legStrut * 0.35, -7 - liftL);
        c.bezierCurveTo(-28 - legStrut * 0.4, 2 - liftL, -5, 2 - liftL, -5, -8 - liftL * 0.4);
        c.lineTo(5, -8 - liftR * 0.4);
        c.bezierCurveTo(5, 2 - liftR, 28 + legStrut * 0.4, 2 - liftR, 26 + legStrut * 0.35, -7 - liftR);
        c.bezierCurveTo(29, -18, 28, -44, 24, -60);
        c.closePath();
    };
    const drawHead = (c) => {
        const transformedHead = headNodes.map((n) => transformHeadNode(n, headBaseX, headBaseY, p.headRot));
        traceClosedCubicLoop(c, transformedHead);
    };

    renderTwoPassBody(ctx, inkWidth, [drawTorso, drawHead], true);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -4);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.92;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(headBaseX, headBaseY);
    ctx.rotate(p.headRot);
    drawSmileyFace(ctx, p, inkWidth);
    ctx.restore();

    drawSeamlessLimb(ctx, -21, -54, p.armL.dx, p.armL.dy, 8.6, inkWidth * 0.96);
    drawSeamlessLimb(ctx, 21, -54, p.armR.dx, p.armR.dy, 8.6, inkWidth * 0.96);

    ctx.restore();
}

function drawSmileyFace(ctx, p, inkWidth) {
    const lx = p.lookX;
    const ly = p.lookY;

    if (p.blushAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = clamp(p.blushAlpha, 0, 1);
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(-30 + lx * 0.4, 8 + ly * 0.3, 12, 9, 0, 0, Math.PI * 2);
        ctx.ellipse(30 + lx * 0.4, 8 + ly * 0.3, 12, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    if (p.cheekIndentAmount > 0.05) {
        const side = p.cheekIndentSide || 1;
        ctx.save();
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = inkWidth * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(side * 34, 4, 20, side > 0 ? Math.PI * 0.65 : -Math.PI * 0.35, side > 0 ? Math.PI * 1.35 : Math.PI * 0.35);
        ctx.stroke();
        ctx.restore();
    }

    if (p.expression === 'mega_swallow') {
        drawSmileyMegaMaw(ctx, inkWidth);
        return;
    }

    if (p.expression === 'stuffed' && p.stuffedMini) {
        drawStuffedRabbitPeek(ctx, p.stuffedMini, inkWidth);
    }

    const eyeY = p.morph.pancake_squashed_dome ? -4 : -2 + ly;
    const spread = 14.5;

    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 0.82;

    if (p.expression === 'happy' || p.expression === 'sleep') {
        const dir = p.expression === 'happy' ? -1 : 1;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY + dir * 2, 5.5, dir < 0 ? Math.PI * 1.1 : Math.PI * 0.1, dir < 0 ? Math.PI * 1.9 : Math.PI * 0.9);
            ctx.stroke();
        }
    } else if (p.expression === 'wavy_daze') {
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
            ctx.arc(ex, eyeY, 6.2, 0, Math.PI * 2);
            ctx.fillStyle = PALETTE.BODY_WHITE;
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = PALETTE.INK;
            ctx.beginPath();
            ctx.arc(ex, eyeY, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (p.expression === 'cry') {
        ctx.fillStyle = PALETTE.TEAR_MAIN;
        for (const side of [-1, 1]) {
            const ex = side * spread + lx;
            ctx.beginPath();
            ctx.moveTo(ex - 4, eyeY + 3);
            ctx.quadraticCurveTo(ex - 9, eyeY + 22, ex - 11, eyeY + 42);
            ctx.lineTo(ex + 1, eyeY + 42);
            ctx.quadraticCurveTo(ex + 3, eyeY + 20, ex + 4, eyeY + 3);
            ctx.closePath();
            ctx.fill();
        }
        ctx.fillStyle = PALETTE.INK;
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY, 5.2, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (!p.stuffedMini) {
        for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.arc(side * spread + lx, eyeY, 3.8, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // signature mouth shapes
    if (p.expression === 'wavy_daze') {
        ctx.beginPath();
        ctx.moveTo(-40, 12);
        ctx.bezierCurveTo(-24, 5, -14, 18, 0, 11);
        ctx.bezierCurveTo(14, 4, 24, 18, 40, 10);
        ctx.stroke();
    } else if (p.expression === 'toothy_stretch') {
        // Sptlee #060 stretchy wide toothy grin
        ctx.beginPath();
        ctx.moveTo(-10, 10);
        ctx.quadraticCurveTo(22, 34, 62, 6);
        ctx.quadraticCurveTo(24, 16, -10, 10);
        ctx.closePath();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(10, 14);
        ctx.lineTo(10, 21);
        ctx.moveTo(26, 15);
        ctx.lineTo(26, 23);
        ctx.moveTo(42, 13);
        ctx.lineTo(42, 19);
        ctx.stroke();
    } else if (p.expression === 'chomp_latch') {
        ctx.beginPath();
        ctx.ellipse(24, 10, 15, 10, -0.1, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.MOUTH_CAVITY;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.beginPath();
        ctx.roundRect(14, 1, 18, 6, 2);
        ctx.fill();
        ctx.stroke();
    } else if (p.expression === 'cry') {
        ctx.beginPath();
        ctx.arc(lx, 18, 10, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
    } else if (p.stuffedMini) {
        // broad contented smile right under swallowed rabbit bump matching Sptlee #097
        ctx.beginPath();
        ctx.arc(-8, 12, 24, 0.1 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    } else {
        // iconic calm • ‿ • smile even in chaotic moments
        ctx.beginPath();
        ctx.arc(lx, eyeY + 5, 10.5, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
    }

    ctx.restore();
}

function drawSmileyMegaMaw(ctx, inkWidth) {
    ctx.save();
    ctx.fillStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.ellipse(-6, -42, 3.6, 5.2, 0.2, 0, Math.PI * 2);
    ctx.ellipse(18, -39, 3.6, 5.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // huge crescent maw matching RaniRabbit #080
    const drawMawPath = (c) => {
        c.beginPath();
        c.ellipse(2, 16, 48, 38, 0, 0, Math.PI * 2);
    };

    drawMawPath(ctx);
    ctx.fillStyle = PALETTE.MOUTH_CAVITY;
    ctx.fill();

    ctx.save();
    drawMawPath(ctx);
    ctx.clip();

    ctx.fillStyle = PALETTE.TONGUE;
    ctx.beginPath();
    ctx.ellipse(2, 36, 38, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.beginPath();
    ctx.rect(-50, -26, 104, 18);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    drawMawPath(ctx);
    ctx.lineWidth = inkWidth * 0.92;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
    ctx.restore();
}

function drawStuffedRabbitPeek(ctx, mini, inkWidth) {
    const popScale = mini.scale ?? 1;
    ctx.save();
    ctx.translate(4, -6);
    ctx.scale(popScale, popScale);

    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.65;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 24, Math.sin(angle) * 20);
        ctx.lineTo(Math.cos(angle) * 33, Math.sin(angle) * 28);
        ctx.stroke();
    }

    ctx.fillStyle = PALETTE.BODY_WHITE;
    ctx.lineWidth = inkWidth * 0.8;
    ctx.beginPath();
    ctx.ellipse(-2, -20, 4, 11, -0.05, 0, Math.PI * 2);
    ctx.ellipse(6, -20, 4, 11, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.CHEEK_BLUSH;
    ctx.beginPath();
    ctx.arc(10, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.INK;
    ctx.beginPath();
    ctx.moveTo(-6, 1);
    ctx.lineTo(3, 1);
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
