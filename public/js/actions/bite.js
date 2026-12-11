import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';

export const BITE_ACTION = {
    id: 'BITE',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const approach = easeInOutCubic(windowT(t, 0.06, 0.28));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const chewPhase = t >= 0.28 && t <= 0.78 ? Math.sin(windowT(t, 0.28, 0.78) * Math.PI * 6) : 0;
        const chewClench = Math.max(0, chewPhase);

        for (const [key, cueT] of [['b1', 0.30], ['b2', 0.47], ['b3', 0.64]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playChomp();
                    ctx.particles?.spawnSweatDrops(ctx.anchor.x + ctx.dir * 26, ctx.anchor.y - 68, 1);
                });
            }
        }

        if (isRabbitAttacker) {
            // Spoiled Rabbit #01: rabbit unhinges jaw over smiley's calm-shocked dome
            const chompMorph = clamp(windowT(t, 0.14, 0.32) * (1 - depart), 0, 1);
            const attackerPose = {
                zBias: 2,
                relX: lerp(-56, -34, active),
                relY: -2 * active,
                offsetY: -34 * active - Math.sin(windowT(t, 0.12, 0.32) * Math.PI) * 14,
                rotation: 0.22 * active,
                headRot: 0.16 * active + chewClench * 0.08,
                morph: { wide_chomp: chompMorph },
                expression: chompMorph > 0.35 ? 'chomp_teeth' : 'idle',
                armL: { dx: -26, dy: -26 },
                armR: { dx: lerp(32, 42, active), dy: lerp(-28, -42, active) },
            };

            const defenderPose = {
                zBias: 0,
                relX: lerp(56, 22, active),
                offsetY: 6 * active,
                scaleY: 1 - chewClench * 0.06,
                scaleX: 1 + chewClench * 0.05,
                lookX: 4,
                expression: active > 0.35 ? 'shock_sweat' : 'idle',
                armL: { dx: -24, dy: -16 },
                armR: { dx: 24, dy: -16 },
            };

            return { attackerPose, defenderPose, cameraZoom: 1 + 0.06 * active };
        }

        // RaniRabbit #054: smiley leans in and latches onto rabbit's plump pink cheek
        const attackerPose = {
            zBias: 2,
            relX: lerp(-56, -30, active) + chewClench * 4,
            rotation: 0.1 * active,
            expression: active > 0.32 ? 'chomp_latch' : 'idle',
            armR: { dx: lerp(32, 44, active), dy: lerp(-28, -44, active) },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(56, 34, active),
            rotation: -0.1 * active - chewClench * 0.05,
            expression: active > 0.32 ? 'squint_pain' : 'idle',
            cheekIndentSide: 1,
            cheekIndentAmount: active > 0.32 ? 0.95 : 0,
            armL: { dx: -36, dy: -36 },
            armR: { dx: 28, dy: -22 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.06 * active,
            drawFront: (c, inkW) => {
                if (active > 0.45) {
                    drawShockZaps(c, 58, -135, inkW * 0.72);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const snap = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: snap * 24,
            offsetY: -snap * 6,
            morph: { wide_chomp: snap * 0.8 },
            expression: 'shock',
            armR: { dx: 40, dy: -36 },
        };
    },
};

function drawShockZaps(ctx, x, y, inkWidth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [ox, oy, ang] of [[-12, -8, -0.3], [16, 4, 0.35]]) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(-8, -12);
        ctx.lineTo(0, -3);
        ctx.lineTo(-5, 2);
        ctx.lineTo(5, 12);
        ctx.stroke();
        ctx.restore();
    }
    ctx.restore();
}
