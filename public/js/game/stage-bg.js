import { PALETTE } from '../engine/palette.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, PLAYFIELD_BOUNDS, normToWorld } from '../engine/constants.js';
import { clamp } from '../engine/morph.js';
import { drawHeartShape } from '../engine/particles.js';

const DAISY_SPOTS = [
    [0.10, 0.49, 'daisy'], [0.19, 0.78, 'clover'], [0.24, 0.85, 'daisy'],
    [0.33, 0.45, 'daisy'], [0.45, 0.86, 'clover'], [0.58, 0.47, 'daisy'],
    [0.71, 0.84, 'daisy'], [0.83, 0.50, 'clover'], [0.91, 0.79, 'daisy'],
];

const GRASS_TUFTS = [
    [0.14, 0.56], [0.28, 0.71], [0.42, 0.51], [0.63, 0.74], [0.78, 0.57], [0.87, 0.68],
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

    update(dt) {
        this.timeSec += dt;
        this.reachPulse += dt * 4.2;

        if (this.piyoReactionMs > 0) {
            this.piyoReactionMs = Math.max(0, this.piyoReactionMs - dt * 1000);
            const hopFreq = this.piyoReaction === 'startled' ? 19 : 13;
            this.piyoHop = Math.abs(Math.sin(this.timeSec * hopFreq)) * (this.piyoReaction === 'startled' ? 22 : 14);
            if (this.piyoReactionMs === 0) {
                this.piyoReaction = 'idle';
                this.piyoHop = 0;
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
            this.piyoHop = Math.abs(Math.sin(this.timeSec * 4.8)) * 3.5;
        }
    }

    drawBackdrop(ctx) {
        const bleed = 80;
        const sky = ctx.createLinearGradient(0, -bleed, 0, LOGICAL_HEIGHT * 0.45);
        sky.addColorStop(0, PALETTE.SKY_TOP);
        sky.addColorStop(1, PALETTE.SKY_BOTTOM);
        ctx.fillStyle = sky;
        ctx.fillRect(-bleed, -bleed, LOGICAL_WIDTH + bleed * 2, LOGICAL_HEIGHT * 0.46 + bleed);

        // soft warm pastel sun halo in upper right sky
        ctx.save();
        ctx.fillStyle = PALETTE.SUN_GLOW;
        ctx.beginPath();
        ctx.arc(1080, 84, 74 + Math.sin(this.timeSec * 1.4) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFF6C4';
        ctx.beginPath();
        ctx.arc(1080, 84, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        this.drawCloud(ctx, 185 + Math.sin(this.timeSec * 0.14) * 24, 94, 1.02);
        this.drawCloud(ctx, 620 + Math.cos(this.timeSec * 0.11) * 30, 72, 0.85);
        this.drawCloud(ctx, 975 + Math.sin(this.timeSec * 0.16) * 18, 112, 0.96);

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

        this.drawFenceCluster(ctx, 136, 266, 0.88);
        this.drawFenceCluster(ctx, 1072, 264, 0.88);

        // walkable 2.5D meadow floor band
        const meadowTopY = LOGICAL_HEIGHT * PLAYFIELD_BOUNDS.MIN_Y - 36;
        const meadowGrad = ctx.createLinearGradient(0, meadowTopY, 0, LOGICAL_HEIGHT + bleed);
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

        ctx.strokeStyle = PALETTE.HILL_STROKE;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-bleed, meadowTopY + 12);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, meadowTopY - 22, LOGICAL_WIDTH + bleed, meadowTopY + 14);
        ctx.stroke();

        for (const [nx, ny] of GRASS_TUFTS) {
            const p = normToWorld(nx, ny);
            this.drawGrassTuft(ctx, p.x, p.y, 0.82 + (ny - 0.4) * 0.4);
        }

        for (const [nx, ny, kind] of DAISY_SPOTS) {
            const p = normToWorld(nx, ny);
            const sc = 0.88 + (ny - 0.4) * 0.48;
            if (kind === 'clover') {
                this.drawPinkClover(ctx, p.x, p.y, sc);
            } else {
                this.drawDaisy(ctx, p.x, p.y, sc);
            }
        }

        this.drawPiyo(ctx, this.piyoX, meadowTopY + 12 - this.piyoHop, this.piyoDir);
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

        if (this.piyoReaction === 'happy') {
            ctx.save();
            ctx.scale(dir, 1);
            ctx.translate(0, -34);
            ctx.scale(0.52, 0.52);
            drawHeartShape(ctx, 14, PALETTE.HEART_PINK, 2.6);
            ctx.restore();
        }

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
