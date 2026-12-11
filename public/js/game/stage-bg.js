import { PALETTE } from '../engine/palette.js';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, PLAYFIELD_BOUNDS, normToWorld } from '../engine/constants.js';
import { clamp, lerp } from '../engine/morph.js';

const DAISY_SPOTS = [
    [0.11, 0.48], [0.22, 0.84], [0.34, 0.44], [0.47, 0.86],
    [0.64, 0.45], [0.76, 0.83], [0.89, 0.51], [0.93, 0.78],
];

export class StageBackground {
    constructor() {
        this.timeSec = 0;
        this.piyoX = LOGICAL_WIDTH * 0.52;
        this.piyoDir = 1;
        this.piyoReaction = 'idle';
        this.piyoReactionMs = 0;
        this.piyoHop = 0;
        this.reachPulse = 0;
    }

    triggerPiyoReaction(kind) {
        this.piyoReaction = kind === 'startled' ? 'startled' : 'happy';
        this.piyoReactionMs = 1100;
    }

    update(dt) {
        this.timeSec += dt;
        this.reachPulse += dt * 4.2;

        if (this.piyoReactionMs > 0) {
            this.piyoReactionMs = Math.max(0, this.piyoReactionMs - dt * 1000);
            const hopFreq = this.piyoReaction === 'startled' ? 18 : 12;
            this.piyoHop = Math.abs(Math.sin(this.timeSec * hopFreq)) * (this.piyoReaction === 'startled' ? 20 : 12);
            if (this.piyoReactionMs === 0) {
                this.piyoReaction = 'idle';
                this.piyoHop = 0;
            }
        } else {
            this.piyoX += this.piyoDir * 24 * dt;
            if (this.piyoX > LOGICAL_WIDTH * 0.74) {
                this.piyoX = LOGICAL_WIDTH * 0.74;
                this.piyoDir = -1;
            } else if (this.piyoX < LOGICAL_WIDTH * 0.26) {
                this.piyoX = LOGICAL_WIDTH * 0.26;
                this.piyoDir = 1;
            }
            this.piyoHop = Math.abs(Math.sin(this.timeSec * 4.5)) * 3;
        }
    }

    drawBackdrop(ctx) {
        // bleed sky/meadow past logical frame so screen shake never exposes outer void
        const bleed = 80;
        const sky = ctx.createLinearGradient(0, -bleed, 0, LOGICAL_HEIGHT * 0.44);
        sky.addColorStop(0, PALETTE.SKY_TOP);
        sky.addColorStop(1, PALETTE.SKY_BOTTOM);
        ctx.fillStyle = sky;
        ctx.fillRect(-bleed, -bleed, LOGICAL_WIDTH + bleed * 2, LOGICAL_HEIGHT * 0.44 + bleed);

        this.drawCloud(ctx, 180 + Math.sin(this.timeSec * 0.14) * 24, 92, 1.0);
        this.drawCloud(ctx, 640 + Math.cos(this.timeSec * 0.11) * 32, 68, 0.82);
        this.drawCloud(ctx, 1050 + Math.sin(this.timeSec * 0.16) * 20, 106, 1.12);

        // far rolling hills
        ctx.fillStyle = PALETTE.HILL_FAR;
        ctx.beginPath();
        ctx.moveTo(-bleed, 290);
        ctx.quadraticCurveTo(280, 210, 620, 268);
        ctx.quadraticCurveTo(960, 200, LOGICAL_WIDTH + bleed, 272);
        ctx.lineTo(LOGICAL_WIDTH + bleed, LOGICAL_HEIGHT + bleed);
        ctx.lineTo(-bleed, LOGICAL_HEIGHT + bleed);
        ctx.closePath();
        ctx.fill();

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

        // subtle playfield border line separating horizon hills from stage floor
        ctx.strokeStyle = 'rgba(130, 188, 132, 0.42)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-bleed, meadowTopY + 12);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, meadowTopY - 22, LOGICAL_WIDTH + bleed, meadowTopY + 14);
        ctx.stroke();

        for (const [nx, ny] of DAISY_SPOTS) {
            const p = normToWorld(nx, ny);
            this.drawDaisy(ctx, p.x, p.y, 0.85 + (ny - 0.4) * 0.5);
        }

        // draw Piyo spectator along the far grass border
        this.drawPiyo(ctx, this.piyoX, meadowTopY + 16 - this.piyoHop, this.piyoDir);
    }

    drawReachAura(ctx, p1World, p2World, inReach) {
        if (!inReach || !p1World || !p2World) {
            return;
        }
        const midX = (p1World.x + p2World.x) * 0.5;
        const midY = (p1World.y + p2World.y) * 0.5;
        const rx = Math.max(82, Math.abs(p1World.x - p2World.x) * 0.58 + 38);
        const ry = 30 + Math.sin(this.reachPulse) * 2.5;

        ctx.save();
        ctx.translate(midX, midY);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.REACH_FILL;
        ctx.fill();
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.REACH_RING;
        ctx.stroke();
        ctx.restore();
    }

    drawShadow(ctx, x, y, scale = 1, lift = 0) {
        const liftFactor = clamp(1 - lift / 180, 0.55, 1);
        ctx.save();
        ctx.translate(x, y + 4);
        ctx.fillStyle = PALETTE.SHADOW;
        ctx.beginPath();
        ctx.ellipse(0, 0, 44 * scale * liftFactor, 12 * scale * liftFactor, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    drawPiyo(ctx, x, y, dir = 1) {
        ctx.save();
        this.drawShadow(ctx, x, LOGICAL_HEIGHT * PLAYFIELD_BOUNDS.MIN_Y - 18, 0.48, this.piyoHop);
        ctx.translate(x, y);
        ctx.scale(dir * 0.78, 0.78);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';

        // tiny orange feet matching #43
        ctx.strokeStyle = PALETTE.PIYO_ORANGE;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-8, 12);
        ctx.lineTo(-10, 20);
        ctx.moveTo(8, 12);
        ctx.lineTo(10, 20);
        ctx.stroke();

        // plump yellow Piyo body
        ctx.beginPath();
        ctx.ellipse(0, -4, 24, 21, 0, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.PIYO_YELLOW;
        ctx.fill();
        ctx.lineWidth = 3.8;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();

        // flapping wing when excited
        const wingAngle = this.piyoReaction === 'idle' ? 0.15 : Math.sin(this.timeSec * 24) * 0.65 - 0.35;
        ctx.save();
        ctx.translate(-8, -2);
        ctx.rotate(wingAngle);
        ctx.beginPath();
        ctx.ellipse(-4, 0, 9, 6, 0.2, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.PIYO_YELLOW;
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = PALETTE.INK;
        ctx.stroke();
        ctx.restore();

        // dot eyes & orange beak
        ctx.fillStyle = PALETTE.INK;
        ctx.beginPath();
        ctx.arc(8, -10, 2.8, 0, Math.PI * 2);
        ctx.arc(17, -10, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PALETTE.PIYO_ORANGE;
        ctx.beginPath();
        ctx.moveTo(20, -8);
        ctx.lineTo(29, -5);
        ctx.lineTo(20, -1);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.restore();
    }

    drawCloud(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = PALETTE.CLOUD_WHITE;
        ctx.beginPath();
        ctx.arc(-28, 8, 22, 0, Math.PI * 2);
        ctx.arc(0, -4, 30, 0, Math.PI * 2);
        ctx.arc(32, 6, 24, 0, Math.PI * 2);
        ctx.roundRect(-42, 4, 88, 26, 13);
        ctx.fill();
        ctx.restore();
    }

    drawDaisy(ctx, x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = PALETTE.DAISY_PETAL;
        for (let i = 0; i < 5; i++) {
            const ang = (i / 5) * Math.PI * 2;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * 5.5, Math.sin(ang) * 4.2, 3.6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.fillStyle = PALETTE.DAISY_CENTER;
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
