import { PALETTE } from '../engine/palette.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, PLAYFIELD_BOUNDS, normToWorld } from '../engine/constants.js';
import { clamp } from '../engine/morph.js';
import { drawHeartShape } from '../engine/particles.js';

const DAISY_SPOTS = [
    [0.09, 0.49, 'daisy'], [0.18, 0.78, 'clover'], [0.24, 0.85, 'daisy'],
    [0.33, 0.45, 'buttercup'], [0.45, 0.86, 'clover'], [0.58, 0.47, 'daisy'],
    [0.71, 0.84, 'clover'], [0.83, 0.50, 'buttercup'], [0.91, 0.79, 'daisy'],
    [0.14, 0.65, 'buttercup'], [0.86, 0.64, 'daisy'],
];

const GRASS_TUFTS = [
    [0.14, 0.56], [0.28, 0.71], [0.42, 0.51], [0.63, 0.74], [0.78, 0.57], [0.87, 0.68],
];

const TWINKLE_SPOTS = [
    [120, 140, 0.0], [420, 90, 1.3], [760, 150, 2.6],
    [1050, 120, 4.0], [200, 60, 5.2], [640, 70, 6.1],
    [900, 40, 7.4], [300, 30, 8.2], [520, 45, 9.6],
    [850, 55, 10.8], [160, 170, 12.0], [980, 90, 13.3],
];

export class StageBackground {
    constructor() {
        this.timeSec = 0;
        this.piyoX = LOGICAL_WIDTH * 0.50;
        this.piyoDir = 1;
        this.piyoReaction = 'idle';
        this.piyoReactionMs = 0;
        this.piyoHop = 0;
        this.reachPulse = 0;
    }

    triggerPiyoReaction(kind) {
        this.piyoReaction = kind === 'startled' ? 'startled' : 'happy';
        this.piyoReactionMs = 1250;
    }

    update(dt, focusX = null) {
        this.timeSec += dt;
        this.reachPulse += dt * 4.2;

        if (this.piyoReactionMs > 0) {
            this.piyoReactionMs = Math.max(0, this.piyoReactionMs - dt * 1000);
            const hopFreq = this.piyoReaction === 'startled' ? 19 : 13;
            this.piyoHop = Math.abs(Math.sin(this.timeSec * hopFreq)) * (this.piyoReaction === 'startled' ? 22 : 14);
            if (focusX !== null && Math.abs(focusX - this.piyoX) > 16) {
                this.piyoDir = focusX >= this.piyoX ? 1 : -1;
            }
            if (this.piyoReactionMs === 0) {
                this.piyoReaction = 'idle';
                this.piyoHop = 0;
            }
        } else {
            if (focusX !== null) {
                const desiredX = clamp(focusX + (focusX > LOGICAL_WIDTH * 0.5 ? -155 : 155), LOGICAL_WIDTH * 0.24, LOGICAL_WIDTH * 0.76);
                const diff = desiredX - this.piyoX;
                if (Math.abs(diff) > 12) {
                    const step = Math.sign(diff) * Math.min(Math.abs(diff), 36 * dt);
                    this.piyoX += step;
                }
                if (Math.abs(focusX - this.piyoX) > 14) {
                    this.piyoDir = focusX >= this.piyoX ? 1 : -1;
                }
            } else {
                this.piyoX += this.piyoDir * 24 * dt;
                if (this.piyoX > LOGICAL_WIDTH * 0.76) {
                    this.piyoX = LOGICAL_WIDTH * 0.76;
                    this.piyoDir = -1;
                } else if (this.piyoX < LOGICAL_WIDTH * 0.24) {
                    this.piyoX = LOGICAL_WIDTH * 0.24;
                    this.piyoDir = 1;
                }
            }
            this.piyoHop = Math.abs(Math.sin(this.timeSec * 4.8)) * 3.5;
        }
    }

    drawBackdrop(ctx) {
        const bleed = 1400;
        ctx.fillStyle = PALETTE.SKY_TOP;
        ctx.fillRect(-bleed, -bleed, LOGICAL_WIDTH + bleed * 2, bleed + 6);

        const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT * 0.45);
        sky.addColorStop(0, PALETTE.SKY_TOP);
        sky.addColorStop(1, PALETTE.SKY_BOTTOM);
        ctx.fillStyle = sky;
        ctx.fillRect(-bleed, 0, LOGICAL_WIDTH + bleed * 2, LOGICAL_HEIGHT * 0.48);

        // pastel rainbow ribbon peeking behind distant rolling hills
        this.drawPastelRainbow(ctx, 455, 290);

        // smiling storybook sun in upper-right sky
        this.drawSmilingSun(ctx, 1104, 84);

        this.drawCloud(ctx, 210 + Math.sin(this.timeSec * 0.14) * 24, 96, 1.02);
        this.drawCloud(ctx, 560 + Math.cos(this.timeSec * 0.11) * 30, 68, 0.84);
        this.drawCloud(ctx, 845 + Math.sin(this.timeSec * 0.13) * 20, 108, 0.92);
        this.drawCloud(ctx, 995 + Math.cos(this.timeSec * 0.16) * 16, 86, 0.72);

        this.drawTwinkles(ctx);

        // far rolling hills
        ctx.fillStyle = PALETTE.HILL_FAR;
        ctx.beginPath();
        ctx.moveTo(-bleed, 286);
        ctx.quadraticCurveTo(260, 198, 610, 260);
        ctx.quadraticCurveTo(960, 194, LOGICAL_WIDTH + bleed, 266);
        ctx.lineTo(LOGICAL_WIDTH + bleed, LOGICAL_HEIGHT + bleed);
        ctx.lineTo(-bleed, LOGICAL_HEIGHT + bleed);
        ctx.closePath();
        ctx.fill();

        // near hill band + cute distant bushes
        ctx.fillStyle = PALETTE.HILL_NEAR;
        ctx.beginPath();
        ctx.moveTo(-bleed, 294);
        ctx.quadraticCurveTo(380, 242, 760, 274);
        ctx.quadraticCurveTo(1060, 236, LOGICAL_WIDTH + bleed, 284);
        ctx.lineTo(LOGICAL_WIDTH + bleed, LOGICAL_HEIGHT + bleed);
        ctx.lineTo(-bleed, LOGICAL_HEIGHT + bleed);
        ctx.closePath();
        ctx.fill();

        this.drawHorizonBush(ctx, 255, 268, 0.95);
        this.drawHorizonBush(ctx, 945, 265, 0.9);

        // left horizon sakura blossom tree & right horizon fence + heart sign + carrot garden
        this.drawSakuraTree(ctx, 74, 272);
        this.drawFenceCluster(ctx, 178, 266, 0.86);
        this.drawHeartSignpost(ctx, 992, 268, 0.94);
        this.drawFenceCluster(ctx, 1068, 264, 0.86);
        this.drawCarrotGardenPatch(ctx, 1172, 276);

        // walkable 2.5D meadow floor band
        const meadowTopY = LOGICAL_HEIGHT * PLAYFIELD_BOUNDS.MIN_Y - 36;
        const meadowGrad = ctx.createLinearGradient(0, meadowTopY, 0, LOGICAL_HEIGHT);
        meadowGrad.addColorStop(0, PALETTE.MEADOW_TOP);
        meadowGrad.addColorStop(1, PALETTE.MEADOW_BOTTOM);
        ctx.fillStyle = meadowGrad;
        ctx.beginPath();
        ctx.moveTo(-bleed, meadowTopY + 12);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, meadowTopY - 22, LOGICAL_WIDTH + bleed, meadowTopY + 14);
        ctx.lineTo(LOGICAL_WIDTH + bleed, LOGICAL_HEIGHT + bleed);
        ctx.lineTo(-bleed, LOGICAL_HEIGHT + bleed);
        ctx.closePath();
        ctx.fill();

        // extend lower meadow cleanly on tall portrait viewports below 720px logical floor
        ctx.fillStyle = PALETTE.MEADOW_BOTTOM;
        ctx.fillRect(-bleed, LOGICAL_HEIGHT - 2, LOGICAL_WIDTH + bleed * 2, bleed + 4);

        // soft sun-dappled pastel lawn patches keeping center crisp for characters
        ctx.save();
        ctx.fillStyle = 'rgba(232, 252, 224, 0.55)';
        ctx.beginPath();
        ctx.ellipse(360, 480, 190, 62, -0.05, 0, Math.PI * 2);
        ctx.ellipse(890, 520, 210, 68, 0.04, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.strokeStyle = PALETTE.HILL_STROKE;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-bleed, meadowTopY + 12);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, meadowTopY - 22, LOGICAL_WIDTH + bleed, meadowTopY + 14);
        ctx.stroke();

        // perimeter storybook spots tucked cleanly outside the central combat zone
        this.drawPicnicBlanket(ctx, 126, 318);
        this.drawLilyPond(ctx, 1142, 326);

        for (const [nx, ny] of GRASS_TUFTS) {
            const p = normToWorld(nx, ny);
            this.drawGrassTuft(ctx, p.x, p.y, 0.82 + (ny - 0.4) * 0.4);
        }

        for (const [nx, ny, kind] of DAISY_SPOTS) {
            const p = normToWorld(nx, ny);
            const sc = 0.88 + (ny - 0.4) * 0.48;
            if (kind === 'clover') {
                this.drawPinkClover(ctx, p.x, p.y, sc);
            } else if (kind === 'buttercup') {
                this.drawButtercup(ctx, p.x, p.y, sc);
            } else {
                this.drawDaisy(ctx, p.x, p.y, sc);
            }
        }

        this.drawPiyo(ctx, this.piyoX, meadowTopY + 12 - this.piyoHop, this.piyoDir);

        this.drawButterflies(ctx);
        this.drawDriftingPetals(ctx);

        // cozy corner greenery framing bottom stage edges
        this.drawCornerCloverBush(ctx, 24, LOGICAL_HEIGHT - 8, 1);
        this.drawCornerCloverBush(ctx, LOGICAL_WIDTH - 24, LOGICAL_HEIGHT - 8, -1);
    }

    drawReachAura(ctx, p1World, p2World, inReach) {
        if (!inReach || !p1World || !p2World) {
            return;
        }
        const midX = (p1World.x + p2World.x) * 0.5;
        const midY = (p1World.y + p2World.y) * 0.5;
        const rx = Math.max(86, Math.abs(p1World.x - p2World.x) * 0.58 + 42);
        const ry = 31 + Math.sin(this.reachPulse) * 2.5;

        ctx.save();
        ctx.translate(midX, midY);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.REACH_FILL;
        ctx.fill();
        ctx.setLineDash([11, 8]);
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = PALETTE.REACH_RING;
        ctx.stroke();

        // tiny pulsing love hearts on left & right tips of reach ring
        ctx.setLineDash([]);
        const pulse = 0.5 + Math.sin(this.reachPulse * 1.4) * 0.08;
        for (const side of [-1, 1]) {
            ctx.save();
            ctx.translate(side * rx, 0);
            ctx.scale(pulse, pulse);
            drawHeartShape(ctx, 13, PALETTE.HEART_PINK, 2.4);
            ctx.restore();
        }
        ctx.restore();
    }

    drawShadow(ctx, x, y, scale = 1, lift = 0) {
        const liftFactor = clamp(1 - lift / 180, 0.52, 1);
        ctx.save();
        ctx.translate(x, y + 3);
        ctx.fillStyle = PALETTE.SHADOW;
        ctx.beginPath();
        ctx.ellipse(0, 0, 44 * scale * liftFactor, 11.5 * scale * liftFactor, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawPiyo(ctx, x, y, dir = 1) {
        ctx.save();
        this.drawShadow(ctx, x, LOGICAL_HEIGHT * PLAYFIELD_BOUNDS.MIN_Y - 22, 0.52, this.piyoHop);
        ctx.translate(x, y);
        ctx.scale(dir * 0.82, 0.82);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // tiny orange feet matching 043.tgs Group 2
        ctx.strokeStyle = PALETTE.PIYO_ORANGE;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-8, 12);
        ctx.lineTo(-10, 20);
        ctx.moveTo(8, 12);
        ctx.lineTo(10, 20);
        ctx.stroke();

        // plump yellow Piyo chick silhouette with cute head tuft matching SR_043
        ctx.beginPath();
        ctx.moveTo(-3, -26);
        ctx.quadraticCurveTo(0, -33, 4, -25);
        ctx.bezierCurveTo(22, -23, 27, -6, 25, 8);
        ctx.bezierCurveTo(22, 20, -22, 20, -25, 8);
        ctx.bezierCurveTo(-27, -7, -20, -24, -3, -26);
        ctx.closePath();
        ctx.fillStyle = PALETTE.PIYO_YELLOW;
        ctx.fill();
        ctx.lineWidth = 3.0;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();

        // rosy chick cheek
        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.arc(4, -2, 4.8, 0, Math.PI * 2);
        ctx.fill();

        const wingAngle = this.piyoReaction === 'idle' ? 0.14 : Math.sin(this.timeSec * 24) * 0.65 - 0.35;
        ctx.save();
        ctx.translate(-8, -1);
        ctx.rotate(wingAngle);
        ctx.beginPath();
        ctx.ellipse(-4, 0, 9.5, 6, 0.18, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.PIYO_YELLOW;
        ctx.fill();
        ctx.lineWidth = 2.7;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();
        ctx.restore();

        // expressive Piyo eyes
        ctx.fillStyle = PALETTE.INK;
        ctx.strokeStyle = PALETTE.INK;
        ctx.lineWidth = 2.4;
        if (this.piyoReaction === 'happy') {
            for (const ex of [8, 17]) {
                ctx.beginPath();
                ctx.arc(ex, -8, 3.0, Math.PI * 1.1, Math.PI * 1.9);
                ctx.stroke();
            }
        } else {
            ctx.beginPath();
            ctx.arc(8, -9, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(17, -9, 2.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // orange diamond beak
        ctx.fillStyle = PALETTE.PIYO_ORANGE;
        ctx.beginPath();
        ctx.moveTo(19, -7);
        ctx.lineTo(28, -4.5);
        ctx.lineTo(19, -1);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // reactive thought bubbles above Piyo
        if (this.piyoReaction === 'happy') {
            ctx.save();
            ctx.scale(dir, 1);
            ctx.translate(0, -34);
            ctx.scale(0.55, 0.55);
            drawHeartShape(ctx, 14, PALETTE.HEART_PINK, 2.5);
            ctx.restore();
        } else if (this.piyoReaction === 'startled') {
            ctx.save();
            ctx.fillStyle = PALETTE.SWEAT_BLUE;
            ctx.strokeStyle = PALETTE.INK;
            ctx.lineWidth = 1.9;
            ctx.beginPath();
            ctx.moveTo(-14, -29);
            ctx.bezierCurveTo(-19, -22, -19, -17, -14, -15);
            ctx.bezierCurveTo(-9, -17, -9, -22, -14, -29);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }

    drawPastelRainbow(ctx, cx, cy) {
        const bands = [
            ['rgba(255, 165, 190, 0.20)', 230],
            ['rgba(255, 214, 138, 0.20)', 216],
            ['rgba(176, 236, 178, 0.20)', 202],
            ['rgba(164, 224, 255, 0.20)', 188],
        ];
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineWidth = 14;
        for (const [color, r] of bands) {
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.arc(cx, cy, r, Math.PI * 1.06, Math.PI * 1.94);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawSmilingSun(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        const pulse = Math.sin(this.timeSec * 1.4) * 3;
        ctx.fillStyle = PALETTE.SUN_GLOW;
        ctx.beginPath();
        ctx.arc(0, 0, 72 + pulse, 0, Math.PI * 2);
        ctx.fill();

        // gently orbiting sun rays
        ctx.save();
        ctx.rotate(this.timeSec * 0.12);
        ctx.strokeStyle = 'rgba(255, 226, 98, 0.72)';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 50);
            ctx.lineTo(Math.cos(a) * 61, Math.sin(a) * 61);
            ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = PALETTE.SUN_CORE;
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 165, 175, 0.42)';
        ctx.beginPath();
        ctx.arc(-16, 4, 5.5, 0, Math.PI * 2);
        ctx.arc(16, 4, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = PALETTE.SUN_FACE;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        for (const ex of [-10, 10]) {
            ctx.beginPath();
            ctx.arc(ex, -3, 4.2, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 3, 6.5, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.restore();
    }

    drawHorizonBush(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#B4E6B6';
        ctx.strokeStyle = PALETTE.HILL_STROKE;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(-20, 4, 15, Math.PI * 0.9, Math.PI * 2.05);
        ctx.arc(0, -4, 19, Math.PI * 0.95, Math.PI * 2.05);
        ctx.arc(20, 4, 14, Math.PI * 0.95, Math.PI * 2.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    drawSakuraTree(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.fillStyle = PALETTE.SAKURA_TRUNK;
        ctx.strokeStyle = 'rgba(90, 56, 40, 0.58)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, 16);
        ctx.quadraticCurveTo(-8, -32, -16, -74);
        ctx.lineTo(-4, -78);
        ctx.quadraticCurveTo(4, -52, 22, -72);
        ctx.lineTo(30, -64);
        ctx.quadraticCurveTo(10, -40, 14, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const sway = Math.sin(this.timeSec * 1.1) * 1.8;
        const puffs = [
            [-36 + sway, -90, 36, PALETTE.SAKURA_MID],
            [28 + sway, -88, 38, PALETTE.SAKURA_MID],
            [0 + sway, -118, 44, PALETTE.SAKURA_LIGHT],
            [-14 + sway, -82, 34, PALETTE.SAKURA_LIGHT],
            [18 + sway, -104, 34, PALETTE.SAKURA_LIGHT],
        ];
        ctx.strokeStyle = 'rgba(155, 86, 114, 0.45)';
        ctx.lineWidth = 2.0;
        for (const [px, py, pr, col] of puffs) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    drawHeartSignpost(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.fillStyle = PALETTE.FENCE_WOOD;
        ctx.strokeStyle = PALETTE.FENCE_STROKE;
        ctx.lineWidth = 2.0;

        ctx.fillRect(-3.5, -24, 7, 36);
        ctx.strokeRect(-3.5, -24, 7, 36);
        ctx.beginPath();
        ctx.roundRect(-20, -44, 40, 24, 6);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -30);
        ctx.scale(0.55, 0.55);
        drawHeartShape(ctx, 12, PALETTE.HEART_PINK, 2.5);
        ctx.restore();
        ctx.restore();
    }

    drawCarrotGardenPatch(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // cozy dark soil row
        ctx.fillStyle = PALETTE.SOIL_LIGHT;
        ctx.strokeStyle = PALETTE.SOIL_DARK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 6, 56, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (const [cx, tilt, sc] of [[-28, -0.14, 0.9], [0, 0.04, 1.05], [28, 0.16, 0.88]]) {
            ctx.save();
            ctx.translate(cx, 2);
            ctx.rotate(tilt);
            ctx.scale(sc, sc);
            ctx.strokeStyle = PALETTE.INK;
            ctx.lineWidth = 2.0;
            ctx.fillStyle = PALETTE.CARROT_LEAF;
            for (const ang of [-0.45, 0, 0.45]) {
                ctx.save();
                ctx.translate(0, -12);
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.ellipse(0, -6, 3.6, 8, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }
            ctx.fillStyle = PALETTE.CARROT_ORANGE;
            ctx.beginPath();
            ctx.ellipse(0, -6, 9.5, 7.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    }

    drawPicnicBlanket(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        const traceMat = (c) => {
            c.beginPath();
            c.moveTo(-64, 12);
            c.lineTo(-42, -16);
            c.lineTo(54, -14);
            c.lineTo(42, 16);
            c.closePath();
        };

        traceMat(ctx);
        ctx.fillStyle = PALETTE.PICNIC_WHITE;
        ctx.fill();

        ctx.save();
        traceMat(ctx);
        ctx.clip();
        ctx.fillStyle = PALETTE.PICNIC_PINK;
        for (let r = -1; r <= 2; r++) {
            for (let c = -3; c <= 2; c++) {
                if ((r + c) % 2 === 0) {
                    ctx.fillRect(c * 22 - r * 7, -18 + r * 12, 22, 12);
                }
            }
        }
        ctx.restore();

        traceMat(ctx);
        ctx.strokeStyle = 'rgba(180, 110, 128, 0.6)';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // cute mini picnic basket & cup on blanket corner
        ctx.fillStyle = '#E8AF70';
        ctx.strokeStyle = PALETTE.FENCE_STROKE;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-34, -22, 26, 17, 4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-21, -22, 9, Math.PI, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = PALETTE.BODY_WHITE;
        ctx.beginPath();
        ctx.roundRect(12, -10, 11, 9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    drawLilyPond(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.fillStyle = PALETTE.POND_WATER;
        ctx.strokeStyle = PALETTE.POND_RIM;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 68, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // gentle animated water ripple
        const ripple = (this.timeSec * 0.45) % 1;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - ripple) * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(-10, 2, 12 + ripple * 24, 4 + ripple * 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // green lily pad & pink lotus bud
        ctx.fillStyle = PALETTE.LILY_GREEN;
        ctx.strokeStyle = PALETTE.HILL_STROKE;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(20, -2);
        ctx.ellipse(20, -2, 17, 7, -0.1, 0.25, Math.PI * 1.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PALETTE.CHEEK_BLUSH;
        ctx.beginPath();
        ctx.ellipse(18, -6, 6, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 90, 115, 0.5)';
        ctx.stroke();
        ctx.restore();
    }

    drawTwinkles(ctx) {
        for (const [tx, ty, phase] of TWINKLE_SPOTS) {
            const pulse = 0.5 + 0.5 * Math.sin(this.timeSec * 1.6 + phase);
            ctx.save();
            ctx.translate(tx, ty);
            ctx.strokeStyle = `rgba(255, 242, 168, ${0.12 + 0.5 * pulse})`;
            ctx.lineWidth = 1.4;
            ctx.lineCap = 'round';
            for (const [dx, dy] of [[0, -7], [0, 7], [7, 0], [-7, 0]]) {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(dx, dy);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    drawButterflies(ctx) {
        const specs = [
            [215, 392, 0.0, PALETTE.BUTTERFLY_YELLOW],
            [1055, 382, 2.2, PALETTE.BUTTERFLY_PINK],
            [635, 312, 4.1, PALETTE.BUTTERFLY_YELLOW],
        ];
        for (const [bx, by, phase, col] of specs) {
            const x = bx + Math.sin(this.timeSec * 1.2 + phase) * 28;
            const y = by + Math.cos(this.timeSec * 2.1 + phase) * 11;
            const flap = 0.55 + Math.abs(Math.sin(this.timeSec * 11 + phase)) * 0.45;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.sin(this.timeSec * 1.5 + phase) * 0.22);
            ctx.fillStyle = col;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.lineWidth = 1.4;
            for (const side of [-1, 1]) {
                ctx.beginPath();
                ctx.ellipse(side * 6.5 * flap, -3.5, 6.2 * flap, 4.5, side * -0.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.ellipse(side * 5.0 * flap, 3.2, 4.4 * flap, 3.2, side * 0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, -4);
            ctx.lineTo(0, 5);
            ctx.moveTo(0, -4);
            ctx.quadraticCurveTo(-3, -8, -4.5, -8.5);
            ctx.moveTo(0, -4);
            ctx.quadraticCurveTo(3, -8, 4.5, -8.5);
            ctx.stroke();
            ctx.restore();
        }
    }

    drawDriftingPetals(ctx) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 186, 210, 0.72)';
        for (let i = 0; i < 6; i++) {
            const cycle = (this.timeSec * 0.14 + i * 0.17) % 1;
            const px = 42 + i * 54 + cycle * 190 + Math.sin(this.timeSec * 2 + i) * 14;
            const py = 175 + cycle * 210;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(this.timeSec * 1.8 + i);
            ctx.beginPath();
            ctx.ellipse(0, 0, 5.2, 3.0, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.restore();
    }

    drawCornerCloverBush(ctx, x, y, dir) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.fillStyle = PALETTE.HILL_NEAR;
        ctx.strokeStyle = PALETTE.HILL_STROKE;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(-8, 4, 24, Math.PI, Math.PI * 2);
        ctx.arc(18, 6, 18, Math.PI, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    drawButtercup(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale * 0.85, scale * 0.85);
        ctx.fillStyle = '#FFE46B';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2 + 0.2;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 4.8, Math.sin(ang) * 3.8, 3.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.fillStyle = '#FF9C3B';
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawCloud(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        const traceCloud = (c) => {
            c.beginPath();
            c.moveTo(-40, 22);
            c.bezierCurveTo(-58, 22, -60, -2, -40, -6);
            c.bezierCurveTo(-36, -26, -6, -30, 6, -14);
            c.bezierCurveTo(22, -24, 48, -12, 44, 4);
            c.bezierCurveTo(58, 8, 54, 24, 38, 24);
            c.closePath();
        };

        traceCloud(ctx);
        ctx.fillStyle = PALETTE.CLOUD_WHITE;
        ctx.fill();

        ctx.save();
        traceCloud(ctx);
        ctx.clip();
        ctx.fillStyle = PALETTE.CLOUD_SHADE;
        ctx.fillRect(-65, 13, 130, 16);
        ctx.restore();

        traceCloud(ctx);
        ctx.strokeStyle = 'rgba(130, 175, 208, 0.45)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
    }

    drawFenceCluster(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        ctx.fillStyle = PALETTE.FENCE_WOOD;
        ctx.strokeStyle = PALETTE.FENCE_STROKE;
        ctx.lineWidth = 2.0;

        ctx.beginPath();
        ctx.roundRect(-42, -14, 84, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-42, -3, 84, 7, 3);
        ctx.fill();
        ctx.stroke();

        for (const px of [-30, -10, 10, 30]) {
            ctx.beginPath();
            ctx.moveTo(px - 5, 12);
            ctx.lineTo(px - 5, -20);
            ctx.lineTo(px, -26);
            ctx.lineTo(px + 5, -20);
            ctx.lineTo(px + 5, 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    drawGrassTuft(ctx, x, y, scale) {
        const sway = Math.sin(this.timeSec * 2.2 + x * 0.02) * 1.6;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.strokeStyle = PALETTE.GRASS_TUFT;
        ctx.lineWidth = 2.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.quadraticCurveTo(-7 + sway, -7, -9 + sway, -11);
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(sway, -9, 1 + sway, -14);
        ctx.moveTo(4, 0);
        ctx.quadraticCurveTo(7 + sway, -7, 10 + sway, -10);
        ctx.stroke();
        ctx.restore();
    }

    drawDaisy(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.fillStyle = PALETTE.DAISY_PETAL;
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 6.2, Math.sin(ang) * 4.8, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.fillStyle = PALETTE.DAISY_CENTER;
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    drawPinkClover(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale * 0.9, scale * 0.9);
        ctx.fillStyle = PALETTE.CLOVER_PINK;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.lineWidth = 1.3;
        for (let i = 0; i < 4; i++) {
            const ang = (i / 4) * Math.PI * 2 + 0.4;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 4.5, Math.sin(ang) * 3.6, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.fillStyle = '#FFF2A6';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
