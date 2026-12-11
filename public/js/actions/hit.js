import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawSwingSmearArc } from '../characters/props.js';
import { PALETTE } from '../engine/palette.js';

export const HIT_ACTION = {
    id: 'HIT',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.05, 0.16));
        const depart = easeInOutCubic(windowT(t, 0.80, 1.0));
        const active = approach * (1 - depart);

        const flurryT = windowT(t, 0.16, 0.80);
        const hitWave = t >= 0.16 && t <= 0.80 ? Math.sin(flurryT * Math.PI * 5) : 0;
        const strike = Math.abs(hitWave);

        const cues = [
            ['h1', 0.20, PALETTE.STARBURST_RED],
            ['h2', 0.33, PALETTE.STAR_YELLOW],
            ['h3', 0.46, PALETTE.STARBURST_RED],
            ['h4', 0.59, PALETTE.STAR_YELLOW],
            ['h5', 0.72, PALETTE.STARBURST_RED],
        ];
        for (const [key, cueT, color] of cues) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playBop();
                    ctx.camera?.addShake(3.5, 110);
                    ctx.particles?.spawnStarburst(
                        ctx.anchor.x + ctx.dir * 22,
                        ctx.anchor.y - 84 + (key === 'h2' || key === 'h4' ? -14 : 6),
                        color,
                        0.85,
                    );
                    if (key === 'h5') {
                        ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 26, ctx.anchor.y - 115, 2);
                    }
                });
            }
        }

        const isUpperSwing = hitWave >= 0;
        const attackerPose = {
            zBias: 2,
            relX: lerp(-56, -42, active),
            rotation: (0.12 + strike * 0.08) * active,
            expression: active > 0.3 ? 'happy' : 'idle',
            armR: active > 0.15 && isUpperSwing
                ? { dx: 54, dy: -66 + (1 - strike) * 18 }
                : { dx: 30, dy: -30 },
            armL: active > 0.15 && !isUpperSwing
                ? { dx: 52, dy: -52 + (1 - strike) * 16 }
                : { dx: -30, dy: -26 },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(56, 36, active) + strike * 7,
            rotation: -0.1 * active - strike * 0.08,
            headRot: -strike * 0.12,
            scaleX: 1 - strike * 0.05,
            cheekIndentSide: 1,
            cheekIndentAmount: strike > 0.4 ? 0.95 : 0.25 * active,
            blushAlpha: 0.65 * active,
            expression: ctx.defenderKind === 'smiley' ? 'idle' : active > 0.4 ? 'squint_pain' : 'idle',
            armL: { dx: -26, dy: -24 },
            armR: { dx: 26, dy: -24 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.05 * active,
            drawFront: (c, inkW) => {
                if (t >= 0.16 && t <= 0.78 && strike > 0.45) {
                    drawSwingSmearArc(
                        c,
                        -4,
                        -76,
                        52,
                        isUpperSwing ? -0.9 : 0.1,
                        isUpperSwing ? 0.25 : 1.0,
                        0.72,
                        inkW * 0.72,
                    );
                }
            },
        };
    },

    evaluateWhiff(t) {
        const swing = Math.sin(clamp(t, 0, 1) * Math.PI * 2);
        return {
            offsetX: Math.sin(clamp(t, 0, 1) * Math.PI) * 16,
            armR: { dx: 46, dy: -56 + swing * 18 },
        };
    },
};
