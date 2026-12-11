import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawPhantomSlapHands, drawSwingSmearArc } from '../characters/props.js';
import { PALETTE } from '../engine/palette.js';

export const HIT_ACTION = {
    id: 'HIT',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.04, 0.16));
        const depart = easeInOutCubic(windowT(t, 0.80, 1.0));
        const active = approach * (1 - depart);

        const flurryT = windowT(t, 0.16, 0.80);
        const hitWave = t >= 0.16 && t <= 0.80 ? Math.sin(flurryT * Math.PI * 6) : 0;
        const strike = Math.abs(hitWave);

        const cues = [
            ['h1', 0.19, PALETTE.STARBURST_RED],
            ['h2', 0.31, PALETTE.STAR_YELLOW],
            ['h3', 0.43, PALETTE.STARBURST_RED],
            ['h4', 0.55, PALETTE.STAR_YELLOW],
            ['h5', 0.67, PALETTE.STARBURST_RED],
            ['h6', 0.77, PALETTE.STAR_YELLOW],
        ];
        for (const [key, cueT, color] of cues) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playBop();
                    ctx.camera?.addShake(3.8, 105);
                    ctx.particles?.spawnStarburst(
                        ctx.anchor.x + ctx.dir * 20,
                        ctx.anchor.y - 80 + (key === 'h2' || key === 'h4' ? -16 : 6),
                        color,
                        0.88,
                    );
                    if (key === 'h3' || key === 'h6') {
                        ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 26, ctx.anchor.y - 122, 2);
                    }
                });
            }
        }

        const isUpperSwing = hitWave >= 0;
        const bumpGrowth = clamp(windowT(t, 0.24, 0.68), 0, 1) * (1 - depart);

        const attackerPose = {
            zBias: 2,
            relX: lerp(-58, -42, active),
            offsetY: -strike * 5 * active,
            rotation: (0.14 + strike * 0.08) * active,
            expression: active > 0.25 ? 'giggle' : 'idle',
            blushHashes: active > 0.25,
            armR: active > 0.15 && isUpperSwing
                ? { dx: 52, dy: -56 + (1 - strike) * 16 }
                : { dx: 33, dy: -20 },
            armL: active > 0.15 && !isUpperSwing
                ? { dx: 48, dy: -46 + (1 - strike) * 14 }
                : { dx: -30, dy: -16 },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(58, 38, active) + strike * 8,
            rotation: -0.11 * active - strike * 0.09,
            headRot: -strike * 0.14,
            scaleX: 1 - strike * 0.05,
            scaleY: 1 + strike * 0.04,
            gooseBump: bumpGrowth,
            cheekIndentSide: 1,
            cheekIndentAmount: strike > 0.35 ? 0.96 : 0.35 * active,
            blushAlpha: 0.72 * active,
            expression: ctx.defenderKind === 'smiley' ? 'idle' : active > 0.35 ? 'squint_pain' : 'idle',
            armL: { dx: -30, dy: -16 },
            armR: { dx: 32, dy: -16 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.055 * active,
            drawFront: (c, inkW) => {
                if (t >= 0.16 && t <= 0.79) {
                    // multi-arm comic phantom slap fan positioned at attacker's reaching shoulder toward defender's cheek (SP_081)
                    drawPhantomSlapHands(c, -2 / CHARACTER_BASE_SCALE, -56 / CHARACTER_BASE_SCALE, flurryT * 3, inkW * 0.85);
                    if (strike > 0.38) {
                        drawCheekImpactTicks(c, 22 / CHARACTER_BASE_SCALE, -68 / CHARACTER_BASE_SCALE, inkW * 0.75);
                        drawSwingSmearArc(
                            c,
                            4 / CHARACTER_BASE_SCALE,
                            -68 / CHARACTER_BASE_SCALE,
                            48,
                            isUpperSwing ? -0.9 : 0.1,
                            isUpperSwing ? 0.25 : 1.0,
                            0.74,
                            inkW * 0.74,
                        );
                    }
                }
            },
        };
    },

    evaluateWhiff(t) {
        const swing = Math.sin(clamp(t, 0, 1) * Math.PI * 2);
        return {
            offsetX: Math.sin(clamp(t, 0, 1) * Math.PI) * 18,
            expression: 'giggle',
            armR: { dx: 46, dy: -54 + swing * 18 },
        };
    },
};

function drawCheekImpactTicks(ctx, x, y, inkWidth) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = PALETTE.INK;
    ctx.lineWidth = inkWidth;
    ctx.lineCap = 'round';
    for (const ang of [-0.9, -0.45, 0.1, 0.6]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
        ctx.lineTo(Math.cos(ang) * 19, Math.sin(ang) * 19);
        ctx.stroke();
    }
    ctx.restore();
}
