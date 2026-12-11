import { clamp, easeInOutCubic, easeOutElastic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawSwayLines } from '../characters/props.js';

export const PINCH_ACTION = {
    id: 'PINCH',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const approach = easeInOutCubic(windowT(t, 0.06, 0.22));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);
        const pullWave = t >= 0.22 && t <= 0.78
            ? 0.65 + 0.35 * Math.sin(windowT(t, 0.22, 0.78) * Math.PI * 4)
            : 0;

        for (const [key, cueT] of [['p1', 0.24], ['p2', 0.52]]) {
            if (t >= cueT) {
                ctx.once(key, () => ctx.sfx?.playBoing());
            }
        }

        if (isRabbitAttacker) {
            // Sptlee #060: rabbit hops near smiley and pulls smiley's cheek dough sideways
            const snapElastic = t > 0.76 ? 1 - easeOutElastic(windowT(t, 0.76, 0.96)) : 0;
            const stretch = clamp(pullWave * easeInOutCubic(windowT(t, 0.20, 0.32)) + snapElastic * 0.35, 0, 1);

            const attackerPose = {
                zBias: 2,
                relX: lerp(-56, -26, active) - stretch * 6,
                rotation: -0.1 * stretch,
                expression: 'idle',
                armR: { dx: lerp(30, 82, active), dy: lerp(-28, -56, active) },
                armL: { dx: lerp(-30, -24, active), dy: -28 },
            };

            const defenderPose = {
                zBias: 0,
                relX: lerp(56, 20, active),
                flipFacing: -1,
                rotation: 0.06 * stretch,
                morph: { cheek_pinched_stretch: stretch },
                expression: stretch > 0.28 ? 'toothy_stretch' : 'idle',
                blushAlpha: 0.5 * stretch,
                armL: { dx: -26, dy: -26 },
                armR: { dx: 26, dy: -26 },
            };

            return {
                attackerPose,
                defenderPose,
                cameraZoom: 1 + 0.055 * active,
                drawFront: (c, inkW) => {
                    if (stretch > 0.5) {
                        drawSwayLines(c, 58, -16, 1, inkW * 0.65);
                    }
                },
            };
        }

        // Spoiled_Rabbit #42: smiley stands behind rabbit pulling ears upward while rabbit melts into a puddle
        const melt = t >= 0.20 && t <= 0.80
            ? clamp(easeInOutCubic(windowT(t, 0.20, 0.36)) * (1 - windowT(t, 0.72, 0.86)), 0, 1) * (0.8 + 0.2 * pullWave)
            : 0;

        const attackerPose = {
            zBias: 0,
            relX: lerp(-56, -12, active),
            relY: -8 * active,
            offsetY: -22 * active,
            expression: 'happy',
            armL: { dx: -12, dy: lerp(-28, -38, melt) },
            armR: { dx: 24, dy: lerp(-28, -42, melt) },
        };

        const defenderPose = {
            zBias: 2,
            relX: lerp(56, 18, active),
            relY: 2 * active,
            morph: { melted_puddle: melt },
            squashPuddle: melt,
            earStretch: 1 + melt * 0.44,
            expression: melt > 0.3 ? 'squint_pain' : 'idle',
            armL: { dx: lerp(-30, -56, melt), dy: lerp(-28, -4, melt) },
            armR: { dx: lerp(30, 56, melt), dy: lerp(-28, -4, melt) },
        };

        return { attackerPose, defenderPose, cameraZoom: 1 + 0.055 * active };
    },

    evaluateWhiff(t) {
        const tug = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: tug * 18,
            armR: { dx: 48, dy: -52 },
        };
    },
};
