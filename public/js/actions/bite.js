import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';
import {
    drawBiteDroolSplash,
    drawJumpArcLines,
    drawWrapBiteOverlay,
} from '../characters/props.js';

export const BITE_ACTION = {
    id: 'BITE',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const approach = easeInOutCubic(windowT(t, 0.05, 0.22));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const chewPhase = t >= 0.22 && t <= 0.78 ? Math.sin(windowT(t, 0.22, 0.78) * Math.PI * 6) : 0;
        const chewClench = Math.max(0, chewPhase);

        for (const [key, cueT] of [['b1', 0.24], ['b2', 0.44], ['b3', 0.64]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playChomp();
                    ctx.camera?.addShake(3.2, 95);
                    ctx.particles?.spawnSweatDrops(ctx.anchor.x + ctx.dir * 34, ctx.anchor.y - 84, 1);
                });
            }
        }

        if (isRabbitAttacker) {
            // 001.gif + Sptlee #027: rabbit hops onto smiley's upper dome with wrap-around jaw & drool splash while smiley goes googly-eyed
            const hopKick = Math.abs(Math.sin(windowT(t, 0.22, 0.78) * Math.PI * 4));
            const chompMorph = clamp(windowT(t, 0.08, 0.22) * (1 - depart), 0, 1);
            const showGoogly = t >= 0.20 && t < 0.56;

            const attackerPose = {
                zBias: 0,
                relX: lerp(-58, -46, active) + chewClench * 3,
                offsetY: -34 * active - Math.sin(windowT(t, 0.06, 0.24) * Math.PI) * 14,
                rotation: 0.28 * active + chewClench * 0.06,
                headRot: 0.14 * active + chewClench * 0.06,
                earAngleL: lerp(-0.22, -0.52, active),
                earAngleR: lerp(0.23, -0.24, active),
                legLiftL: active > 0.3 ? 6 + hopKick * 6 : 0,
                legLiftR: active > 0.3 ? 10 - hopKick * 5 : 0,
                morph: { wide_chomp: chompMorph },
                expression: t > 0.80 ? 'giggle' : chompMorph > 0.28 ? 'chomp_teeth' : 'idle',
                blushHashes: t > 0.80,
                armL: { dx: 18, dy: lerp(-16, -42, active) },
                armR: { dx: lerp(33, 46, active), dy: lerp(-16, -48, active) },
            };

            const defenderPose = {
                zBias: 1,
                relX: lerp(58, 32, active),
                offsetY: 8 * active,
                scaleY: 1 - chewClench * 0.08,
                scaleX: 1 + chewClench * 0.06,
                lookX: 2,
                lookY: 0,
                droolSplash: t >= 0.24 && t <= 0.82,
                expression: showGoogly
                    ? 'googly_shock'
                    : t >= 0.56 && t <= 0.80
                        ? 'idle'
                        : t > 0.80
                            ? 'happy'
                            : 'idle',
                armL: { dx: -26, dy: -14 },
                armR: { dx: 26, dy: -14 },
            };

            return {
                attackerPose,
                defenderPose,
                cameraZoom: 1 + 0.07 * active,
                drawFront: (c, inkW) => {
                    if (t >= 0.06 && t <= 0.26) {
                        drawJumpArcLines(c, -54 / CHARACTER_BASE_SCALE, -14 / CHARACTER_BASE_SCALE, 1, inkW * 0.72);
                    }
                    if (t >= 0.20 && t <= 0.76) {
                        drawWrapBiteOverlay(
                            c,
                            -14 / CHARACTER_BASE_SCALE,
                            -106 / CHARACTER_BASE_SCALE,
                            chewClench,
                            inkW,
                        );
                        drawBiteDroolSplash(
                            c,
                            6 / CHARACTER_BASE_SCALE,
                            -126 / CHARACTER_BASE_SCALE,
                            windowT(t, 0.20, 0.76),
                            inkW * 0.9,
                        );
                    }
                },
            };
        }

        // RaniRabbit #054: smiley presses dome into rabbit's pink cheek while rabbit stays in foreground with gritted teeth + lightning zaps
        const attackerPose = {
            zBias: 0,
            relX: lerp(-58, -36, active) + chewClench * 4,
            scaleX: 1 + 0.06 * active,
            scaleY: 1 + 0.06 * active,
            rotation: 0.14 * active,
            expression: active > 0.26 ? 'chomp_latch' : 'idle',
            blushAlpha: 0.45 * active,
            armR: { dx: lerp(33, 46, active), dy: lerp(-15, -48, active) },
            armL: { dx: lerp(-33, 18, active), dy: lerp(-15, -36, active) },
        };

        const defenderPose = {
            zBias: 2,
            relX: lerp(58, 30, active),
            rotation: -0.12 * active - chewClench * 0.05,
            earAngleL: lerp(-0.22, -0.58, active),
            earAngleR: lerp(0.23, -0.32, active),
            expression: active > 0.26 ? 'squint_pain' : 'idle',
            blushHashes: active > 0.26,
            cheekIndentSide: 1,
            cheekIndentAmount: active > 0.26 ? 0.98 : 0,
            armL: { dx: -36, dy: -36 },
            armR: { dx: 30, dy: -20 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.07 * active,
            drawFront: (c, inkW) => {
                if (active > 0.38) {
                    drawShockZaps(c, 50 / CHARACTER_BASE_SCALE, -126 / CHARACTER_BASE_SCALE, inkW * 0.8);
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
    for (const [ox, oy, ang] of [[-14, -10, -0.35], [16, 4, 0.32]]) {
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
