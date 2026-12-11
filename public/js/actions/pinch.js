import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutElastic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';
import { drawSwayLines } from '../characters/props.js';

export const PINCH_ACTION = {
    id: 'PINCH',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const approach = easeInOutCubic(windowT(t, 0.06, 0.22));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);
        const pullWave = t >= 0.22 && t <= 0.78
            ? 0.68 + 0.32 * Math.sin(windowT(t, 0.22, 0.78) * Math.PI * 4)
            : 0;

        for (const [key, cueT] of [['p1', 0.24], ['p2', 0.52]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playBoing();
                    if (key === 'p1') {
                        ctx.particles?.spawnHeartBurst(ctx.anchor.x - ctx.dir * 24, ctx.anchor.y - 130, 2);
                    }
                });
            }
        }

        if (isRabbitAttacker) {
            // Sptlee #025: rabbit tugs smiley's elastic mochi cheek outward (+x toward rabbit) with floating hearts
            const snapElastic = t > 0.76 ? 1 - easeOutElastic(windowT(t, 0.76, 0.96)) : 0;
            const stretch = clamp(pullWave * easeInOutCubic(windowT(t, 0.18, 0.30)) + snapElastic * 0.35, 0, 1);

            const attackerPose = {
                zBias: 0,
                relX: lerp(-58, -68, active) - stretch * 6,
                rotation: -0.16 * stretch,
                expression: stretch > 0.28 ? 'happy' : 'idle',
                blushHashes: stretch > 0.28,
                armR: { dx: lerp(33, 52, active), dy: lerp(-16, -62, active) },
                armL: { dx: lerp(-33, 28, active), dy: lerp(-16, -48, active) },
            };

            const defenderPose = {
                zBias: 2,
                relX: lerp(58, 52, active),
                rotation: -0.06 * stretch,
                morph: { cheek_pinched_stretch: stretch },
                expression: stretch > 0.25 ? 'pinch_squint' : 'idle',
                blushAlpha: 0.52 * stretch,
                armL: { dx: -30, dy: -15 },
                armR: { dx: 30, dy: -15 },
            };

            return {
                attackerPose,
                defenderPose,
                cameraZoom: 1 + 0.065 * active,
                drawFront: (c, inkW) => {
                    if (stretch > 0.42) {
                        drawSwayLines(c, -40 / CHARACTER_BASE_SCALE, -14 / CHARACTER_BASE_SCALE, -1, inkW * 0.68);
                        for (const [hx, hy, hs] of [[-78, -178, 13], [-52, -186, 15]]) {
                            c.save();
                            c.translate(hx / CHARACTER_BASE_SCALE, hy / CHARACTER_BASE_SCALE);
                            drawHeartShape(c, hs, PALETTE.HEART_PINK, inkW * 0.76);
                            c.restore();
                        }
                    }
                },
            };
        }

        // Spoiled_Rabbit #42: smiley stands behind rabbit pulling both ears upward while rabbit melts flat into a puddle
        const melt = t >= 0.18 && t <= 0.80
            ? clamp(easeInOutCubic(windowT(t, 0.18, 0.34)) * (1 - windowT(t, 0.72, 0.86)), 0, 1) * (0.82 + 0.18 * pullWave)
            : 0;

        const attackerPose = {
            zBias: 0,
            relX: lerp(-58, -8, active),
            relY: -6 * active,
            offsetY: -28 * active,
            expression: 'happy',
            blushAlpha: 0.45 * active,
            armL: { dx: lerp(-33, 14, melt), dy: lerp(-15, -56, melt) },
            armR: { dx: lerp(33, 32, melt), dy: lerp(-15, -56, melt) },
        };

        const defenderPose = {
            zBias: 2,
            relX: lerp(58, 16, active),
            relY: 2 * active,
            morph: { melted_puddle: melt },
            squashPuddle: clamp(melt * 1.12, 0, 1),
            earStretch: 1 + melt * 0.48,
            earAngleL: -0.05 * (1 - melt),
            earAngleR: 0.05 * (1 - melt),
            expression: melt > 0.3 ? 'sleep' : 'idle',
            armL: { dx: lerp(-33, -58, melt), dy: lerp(-16, -3, melt) },
            armR: { dx: lerp(33, 58, melt), dy: lerp(-16, -3, melt) },
        };

        return { attackerPose, defenderPose, cameraZoom: 1 + 0.06 * active };
    },

    evaluateWhiff(t) {
        const tug = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: tug * 18,
            armR: { dx: 48, dy: -48 },
        };
    },
};
