import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawContactCrease } from '../engine/ink-renderer.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';
import { drawJumpArcLines, drawSwayLines } from '../characters/props.js';

export const KISS_ACTION = {
    id: 'KISS',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.06, 0.24));
        const depart = easeInOutCubic(windowT(t, 0.78, 1.0));
        const active = approach * (1 - depart);

        const smoochBeat = t >= 0.24 && t <= 0.78 ? Math.sin(windowT(t, 0.24, 0.78) * Math.PI * 8) : 0;
        const smoochPulse = Math.max(0, smoochBeat);

        for (const [key, cueT] of [['k1', 0.26], ['k2', 0.40], ['k3', 0.54], ['k4', 0.67]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    ctx.sfx?.playSmooch();
                    ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 134, 2);
                });
            }
        }

        const hopArc = Math.sin(windowT(t, 0.06, 0.26) * Math.PI);
        const attackerX = lerp(-58, -34, active) + smoochPulse * 4.0;
        const defenderX = lerp(58, 35, active) + smoochPulse * 2.0;

        const attackerPose = {
            zBias: 2,
            relX: attackerX,
            offsetY: -hopArc * 20 - smoochPulse * 3.5,
            rotation: lerp(0, 0.14, active) + smoochPulse * 0.05,
            headRot: 0.09 * active,
            legLiftL: hopArc * 8,
            legLiftR: hopArc * 4,
            lookX: 4,
            morph: { cheek_squish_right: 0.84 * active + smoochPulse * 0.16 },
            expression: t >= 0.20 && t <= 0.80 ? 'kiss_pucker' : t > 0.80 ? 'happy' : 'idle',
            blushAlpha: 0.95 * active,
            blushScale: 1 + 0.22 * active,
            blushHashes: active > 0.35,
            armR: { dx: lerp(33, 45, active), dy: lerp(-16, -54, active) },
            armL: { dx: lerp(-33, 18, active), dy: lerp(-16, -42, active) },
        };

        const defenderPose = {
            zBias: 0,
            relX: defenderX,
            rotation: -0.09 * active - smoochPulse * 0.05,
            headRot: -0.06 * active,
            lookX: 3,
            morph: { cheek_squish_right: 0.86 * active + smoochPulse * 0.14 },
            expression: t >= 0.26 && t <= 0.84 ? 'happy' : 'idle',
            blushAlpha: 0.96 * active,
            blushScale: 1 + 0.24 * active,
            blushHashes: active > 0.4,
            armL: { dx: lerp(-33, -26, active), dy: -16 },
            armR: { dx: lerp(33, 38, active), dy: lerp(-16, -40, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.065 * active,
            drawFront: (c, inkW) => {
                if (t >= 0.08 && t <= 0.30) {
                    drawJumpArcLines(c, -46 / CHARACTER_BASE_SCALE, -6 / CHARACTER_BASE_SCALE, 1, inkW * 0.72);
                }
                if (active > 0.45) {
                    // soft pale-blue cheek squish crease right where faces press together (Sptlee #052/#054)
                    drawContactCrease(c, 2 / CHARACTER_BASE_SCALE, -76 / CHARACTER_BASE_SCALE, 16, Math.PI * 0.65, Math.PI * 1.35, -4, inkW * 0.9);
                    c.save();
                    c.translate(0, (-166 - smoochPulse * 6) / CHARACTER_BASE_SCALE);
                    drawHeartShape(c, 16, PALETTE.HEART_PINK, inkW * 0.78);
                    c.restore();
                }
                if (smoochPulse > 0.42) {
                    drawSwayLines(c, -20 / CHARACTER_BASE_SCALE, -10 / CHARACTER_BASE_SCALE, -1, inkW * 0.68);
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
