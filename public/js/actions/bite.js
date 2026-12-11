import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';

export const BITE_ACTION = {
    id: 'BITE',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const approach = easeInOutCubic(windowT(t, 0.06, 0.26));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const chewPhase = t >= 0.26 && t <= 0.78 ? Math.sin(windowT(t, 0.26, 0.78) * Math.PI * 6) : 0;
        const chewClench = Math.max(0, chewPhase);

        for (const [key, cueT] of [['b1', 0.28], ['b2', 0.46], ['b3', 0.64]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playChomp();
                    ctx.camera?.addShake(2.6, 90);
                    ctx.particles?.spawnSweatDrops(ctx.anchor.x + ctx.dir * 28, ctx.anchor.y - 78, 1);
                });
            }
        }

        if (isRabbitAttacker) {
            // Spoiled_Rabbit #01 & Sptlee #027: rabbit hops up and latches open side-jaw right over smiley's dome with drool splash
            const chompMorph = clamp(windowT(t, 0.12, 0.28) * (1 - depart), 0, 1);
            const attackerPose = {
                zBias: 2,
                relX: lerp(-58, -42, active) + chewClench * 3,
                offsetY: -24 * active - Math.sin(windowT(t, 0.10, 0.28) * Math.PI) * 14,
                rotation: 0.18 * active + chewClench * 0.05,
                headRot: 0.12 * active + chewClench * 0.07,
                morph: { wide_chomp: chompMorph },
                expression: chompMorph > 0.32 ? 'chomp_teeth' : 'idle',
                armL: { dx: 18, dy: lerp(-16, -42, active) },
                armR: { dx: lerp(33, 46, active), dy: lerp(-16, -50, active) },
            };

            const defenderPose = {
                zBias: 0,
                relX: lerp(58, 43, active),
                offsetY: 6 * active,
                scaleY: 1 - chewClench * 0.065,
                scaleX: 1 + chewClench * 0.055,
                lookX: 3,
                lookY: -1,
                droolSplash: active > 0.35,
                expression: active > 0.32 ? 'shock_sweat' : 'idle',
                armL: { dx: -26, dy: -14 },
                armR: { dx: 26, dy: -14 },
            };

            return { attackerPose, defenderPose, cameraZoom: 1 + 0.065 * active };
        }

        // RaniRabbit #054: smiley leans dome over rabbit's plump pink cheek while rabbit clenches teeth
        const attackerPose = {
            zBias: 2,
            relX: lerp(-58, -38, active) + chewClench * 4,
            rotation: 0.12 * active,
            expression: active > 0.30 ? 'chomp_latch' : 'idle',
            armR: { dx: lerp(33, 46, active), dy: lerp(-15, -48, active) },
            armL: { dx: lerp(-33, 16, active), dy: lerp(-15, -38, active) },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(58, 40, active),
            rotation: -0.11 * active - chewClench * 0.05,
            expression: active > 0.30 ? 'squint_pain' : 'idle',
            blushHashes: active > 0.30,
            cheekIndentSide: 1,
            cheekIndentAmount: active > 0.30 ? 0.98 : 0,
            armL: { dx: -34, dy: -36 },
            armR: { dx: 30, dy: -20 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.065 * active,
            drawFront: (c, inkW) => {
                if (active > 0.42) {
                    drawShockZaps(c, 56, -126, inkW * 0.74);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const snap = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: snap * 24,
            offsetY: -snap * 7,
            morph: { wide_chomp: snap * 0.85 },
            expression: snap > 0.35 ? 'chomp_teeth' : 'shock',
            armR: { dx: 40, dy: -42 },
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
