import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawJumpArcLines, drawSwayLines } from '../characters/props.js';

export const KISS_ACTION = {
    id: 'KISS',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.06, 0.26));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const smoochBeat = t >= 0.26 && t <= 0.78 ? Math.sin(windowT(t, 0.26, 0.78) * Math.PI * 8) : 0;
        const smoochPulse = Math.max(0, smoochBeat);

        for (const [key, cueT] of [['k1', 0.28], ['k2', 0.41], ['k3', 0.54], ['k4', 0.67]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playSmooch();
                    ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 132, 2);
                });
            }
        }

        const hopArc = Math.sin(windowT(t, 0.08, 0.28) * Math.PI);
        const attackerX = lerp(-58, -39, active) + smoochPulse * 4.5;
        const defenderX = lerp(58, 41, active) + smoochPulse * 2.5;

        const attackerPose = {
            zBias: 2,
            relX: attackerX,
            offsetY: -hopArc * 20 - smoochPulse * 3.5,
            rotation: lerp(0, 0.14, active) + smoochPulse * 0.05,
            headRot: 0.09 * active,
            lookX: 4,
            morph: { cheek_squish_right: 0.78 * active + smoochPulse * 0.18 },
            expression: t >= 0.22 && t <= 0.8 ? 'kiss_pucker' : t > 0.8 ? 'happy' : 'idle',
            blushAlpha: 0.95 * active,
            blushScale: 1 + 0.2 * active,
            blushHashes: active > 0.35,
            // both paws cup partner's cheeks matching Sptlee #052 & #054
            armR: { dx: lerp(33, 45, active), dy: lerp(-16, -54, active) },
            armL: { dx: lerp(-33, 18, active), dy: lerp(-16, -42, active) },
        };

        const defenderPose = {
            zBias: 0,
            relX: defenderX,
            rotation: -0.09 * active - smoochPulse * 0.05,
            headRot: -0.06 * active,
            lookX: 3,
            morph: { cheek_squish_right: 0.85 * active + smoochPulse * 0.15 },
            expression: t >= 0.28 && t <= 0.84 ? 'happy' : 'idle',
            blushAlpha: 0.96 * active,
            blushScale: 1 + 0.24 * active,
            blushHashes: active > 0.4,
            armL: { dx: lerp(-33, -26, active), dy: -16 },
            armR: { dx: lerp(33, 38, active), dy: lerp(-16, -40, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.06 * active,
            drawFront: (c, inkW) => {
                if (t >= 0.10 && t <= 0.32) {
                    drawJumpArcLines(c, -46, -6, 1, inkW * 0.72);
                }
                if (smoochPulse > 0.42) {
                    drawSwayLines(c, -24, -12, -1, inkW * 0.68);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const lunge = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: lunge * 22,
            offsetY: -lunge * 10,
            rotation: lunge * 0.14,
            expression: 'kiss_pucker',
            blushAlpha: 0.75,
            blushHashes: true,
            armR: { dx: 38, dy: -44 },
        };
    },
};
