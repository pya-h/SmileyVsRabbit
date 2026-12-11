import { PALETTE } from './palette.js';
import { clamp, easeOutBack } from './morph.js';

export class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    clear() {
        this.particles.length = 0;
    }

    spawn(kind, config) {
        this.particles.push({
            kind,
            x: config.x ?? 0,
            y: config.y ?? 0,
            vx: config.vx ?? 0,
            vy: config.vy ?? 0,
            gravity: config.gravity ?? 0,
            scale: config.scale ?? 1,
            rotation: config.rotation ?? 0,
            spin: config.spin ?? 0,
            color: config.color ?? PALETTE.HEART_PINK,
            ageMs: 0,
            lifeMs: config.lifeMs ?? 750,
            seed: Math.random() * Math.PI * 2,
        });
    }

    spawnHeartBurst(x, y, count = 4) {
        for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 38;
            this.spawn('heart', {
                x: x + spread * 0.4,
                y: y - 10,
                vx: spread * 0.9,
                vy: -85 - Math.random() * 55,
                scale: 0.72 + Math.random() * 0.42,
                lifeMs: 780 + Math.random() * 260,
            });
        }
    }

    spawnSteamClouds(x, y) {
        const offsets = [
            { dx: -44, dy: -26, vx: -28, vy: -34, scale: 0.9 },
            { dx: 4, dy: -42, vx: 0, vy: -44, scale: 0.72 },
            { dx: 48, dy: -24, vx: 32, vy: -32, scale: 1.05 },
        ];
        for (const item of offsets) {
            this.spawn('steam', {
                x: x + item.dx,
                y: y + item.dy,
                vx: item.vx,
                vy: item.vy,
                scale: item.scale,
                lifeMs: 650,
            });
        }
    }

    spawnStarburst(x, y, color = PALETTE.STARBURST_RED, scale = 1.0) {
        this.spawn('starburst', {
            x,
            y,
            color,
            scale,
            rotation: (Math.random() - 0.5) * 0.5,
            lifeMs: 260,
        });
    }

    spawnSweatDrops(x, y, count = 2) {
        for (let i = 0; i < count; i++) {
            const side = i % 2 === 0 ? -1 : 1;
            this.spawn('sweat', {
                x: x + side * 42,
                y: y - 55,
                vx: side * 62,
                vy: -78,
                gravity: 240,
                scale: 0.92,
                lifeMs: 560,
            });
        }
    }

    update(dt) {
        const dtMs = dt * 1000;
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.ageMs += dtMs;
            if (p.ageMs >= p.lifeMs) {
                this.particles.splice(i, 1);
                continue;
            }
            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rotation += p.spin * dt;
        }
    }

    draw(ctx, inkWidth = 3.2) {
        for (const p of this.particles) {
            const t = clamp(p.ageMs / p.lifeMs, 0, 1);
            const fade = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
            const popScale = Math.max(0.02, t < 0.18 ? easeOutBack(t / 0.18, 1.4) : 1);

            ctx.save();
            ctx.globalAlpha = clamp(fade, 0, 1);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.scale(p.scale * popScale, p.scale * popScale);

            if (p.kind === 'heart') {
                drawHeartShape(ctx, 18, p.color, inkWidth);
            } else if (p.kind === 'sweat') {
                drawSweatDrop(ctx, 10, inkWidth);
            } else if (p.kind === 'steam') {
                drawSteamCloud(ctx, 22, inkWidth);
            } else if (p.kind === 'starburst') {
                drawComicStarburst(ctx, 26, p.color, inkWidth);
            } else if (p.kind === 'star') {
                drawCartoonStar(ctx, 13, PALETTE.STAR_YELLOW, inkWidth);
            } else if (p.kind === 'zzz') {
                drawZzzGlyph(ctx, inkWidth);
            } else if (p.kind === 'sparkle') {
                drawSparkle(ctx, 11, p.color);
            } else if (p.kind === 'note') {
                drawMusicNote(ctx, 13, p.color, inkWidth);
            } else if (p.kind === 'anger') {
                drawAngerMark(ctx, 12, inkWidth);
            }

            ctx.restore();
        }
    }
}

export function drawHeartShape(ctx, size, fillColor = PALETTE.HEART_PINK, inkWidth = 3.2) {
    ctx.save();
    ctx.translate(0, -size * 0.65);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.bezierCurveTo(-size * 0.15, -size * 0.25, -size * 1.05, -size * 0.12, -size * 0.95, size * 0.5);
    ctx.bezierCurveTo(-size * 0.85, size * 0.98, -size * 0.22, size * 1.25, 0, size * 1.42);
    ctx.bezierCurveTo(size * 0.22, size * 1.25, size * 0.85, size * 0.98, size * 0.95, size * 0.5);
    ctx.bezierCurveTo(size * 1.05, -size * 0.12, size * 0.15, -size * 0.25, 0, size * 0.35);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(-size * 0.42, size * 0.35, size * 0.14, size * 0.08, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
    ctx.restore();
}

export function drawSweatDrop(ctx, size, inkWidth = 2.8) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.25);
    ctx.bezierCurveTo(size * 0.8, -size * 0.2, size * 0.85, size * 0.65, 0, size * 0.95);
    ctx.bezierCurveTo(-size * 0.85, size * 0.65, -size * 0.8, -size * 0.2, 0, -size * 1.25);
    ctx.closePath();
    ctx.fillStyle = PALETTE.SWEAT_BLUE;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
}

export function drawSteamCloud(ctx, size, inkWidth = 3.0) {
    ctx.beginPath();
    ctx.moveTo(-size * 0.14, size * 0.95);
    ctx.quadraticCurveTo(-size * 0.45, size * 0.25, -size * 0.78, -size * 0.05);
    ctx.bezierCurveTo(-size * 1.08, -size * 0.48, -size * 0.56, -size * 0.98, -size * 0.14, -size * 0.72);
    ctx.bezierCurveTo(size * 0.12, -size * 1.15, size * 0.82, -size * 0.92, size * 0.76, -size * 0.34);
    ctx.bezierCurveTo(size * 1.06, -size * 0.04, size * 0.74, size * 0.42, size * 0.3, size * 0.36);
    ctx.quadraticCurveTo(size * 0.12, size * 0.58, 0, size * 0.95);
    ctx.closePath();
    ctx.fillStyle = PALETTE.STEAM_PUFF;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
}

export function drawComicStarburst(ctx, radius, fillColor = PALETTE.STARBURST_RED, inkWidth = 3.2) {
    const spikes = 7;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
        const angle = (i * Math.PI) / spikes;
        const r = i % 2 === 0 ? radius : radius * 0.46;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
}

export function drawCartoonStar(ctx, radius, fillColor = PALETTE.STAR_YELLOW, inkWidth = 2.8) {
    const points = 5;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / points;
        const r = i % 2 === 0 ? radius : radius * 0.48;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) {
            ctx.moveTo(px, py);
        } else {
            ctx.lineTo(px, py);
        }
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth;
    ctx.strokeStyle = PALETTE.INK;
    ctx.stroke();
}

function drawZzzGlyph(ctx, inkWidth) {
    ctx.font = '900 22px "Nunito", "Quicksand", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = inkWidth * 1.4;
    ctx.strokeStyle = PALETTE.BODY_WHITE;
    ctx.strokeText('Z', 0, 0);
    ctx.fillStyle = PALETTE.BED_BLANKET;
    ctx.fillText('Z', 0, 0);
}

function drawSparkle(ctx, radius, fillColor) {
    ctx.beginPath();
    ctx.moveTo(0, -radius);
    ctx.quadraticCurveTo(radius * 0.15, -radius * 0.15, radius, 0);
    ctx.quadraticCurveTo(radius * 0.15, radius * 0.15, 0, radius);
    ctx.quadraticCurveTo(-radius * 0.15, radius * 0.15, -radius, 0);
    ctx.quadraticCurveTo(-radius * 0.15, -radius * 0.15, 0, -radius);
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
}

function drawMusicNote(ctx, size, fillColor, inkWidth) {
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth * 0.85;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.ellipse(-4, size * 0.45, 5.2, 4.0, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.5, size * 0.35);
    ctx.lineTo(0.5, -size * 0.65);
    ctx.quadraticCurveTo(size * 0.65, -size * 0.45, size * 0.55, -size * 0.05);
    ctx.stroke();
    ctx.restore();
}

function drawAngerMark(ctx, size, inkWidth) {
    ctx.save();
    ctx.strokeStyle = PALETTE.STARBURST_RED;
    ctx.lineWidth = inkWidth * 0.9;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2 + 0.3);
        ctx.beginPath();
        ctx.moveTo(3, -size);
        ctx.quadraticCurveTo(3, -3, size, -3);
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}
