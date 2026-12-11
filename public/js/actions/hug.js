import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawContactCrease } from '../engine/ink-renderer.js';
import { drawSwayLines } from '../characters/props.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

export const HUG_ACTION = {
    id: 'HUG',

    evaluateCoupled(t, ctx) {
        const approach = easeInOutCubic(windowT(t, 0.06, 0.22));
        const depart = easeInOutCubic(windowT(t, 0.80, 1.0));
        const active = approach * (1 - depart);

        const sway = t >= 0.22 && t <= 0.80 ? Math.sin(windowT(t, 0.22, 0.80) * Math.PI * 6) : 0;

        if (t >= 0.22) {
            ctx.once('snuggle', () => {
                ctx.sfx?.playSnuggle();
                ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 135, 3);
            });
        }

        // tight cheek-to-cheek mochi squish matching Spoiled_Rabbit #28 & Sptlee #093
        const attackerPose = {
            zBias: 2,
            relX: lerp(-58, -34, active) + sway * 5.5,
            rotation: 0.09 * active + sway * 0.07,
            morph: { cheek_squish_right: 0.86 * active },
            expression: active > 0.24 ? 'happy' : 'idle',
            blushAlpha: 0.92 * active,
            blushScale: 1 + 0.18 * active,
            blushHashes: active > 0.35,
            armL: { dx: lerp(-33, 18, active), dy: lerp(-16, -34, active) },
            armR: { dx: lerp(33, 46, active), dy: lerp(-16, -40, active) },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(58, 35, active) + sway * 5.5,
            rotation: -0.09 * active + sway * 0.07,
            morph: { cheek_squish_right: 0.86 * active },
            expression: active > 0.24 ? 'happy' : 'idle',
            blushAlpha: 0.92 * active,
            blushScale: 1 + 0.18 * active,
            blushHashes: active > 0.35,
            armL: { dx: lerp(-33, -24, active), dy: lerp(-16, -30, active) },
            armR: { dx: lerp(33, 44, active), dy: lerp(-16, -38, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.065 * active,
            drawFront: (c, inkW) => {
                if (active > 0.45) {
                    drawContactCrease(
                        c,
                        (sway * 5.5) / CHARACTER_BASE_SCALE,
                        -68 / CHARACTER_BASE_SCALE,
                        18,
                        Math.PI * 0.65,
                        Math.PI * 1.35,
                        -4.5,
                        inkW * 0.9,
                    );
                    const heartBeat = 1 + Math.abs(sway) * 0.18;
                    c.save();
                    c.translate((sway * 5.5) / CHARACTER_BASE_SCALE, -166 / CHARACTER_BASE_SCALE);
                    c.scale(heartBeat, heartBeat);
                    drawHeartShape(c, 19, PALETTE.HEART_PINK, inkW * 0.80);
                    c.restore();

                    if (Math.abs(sway) > 0.36) {
                        drawSwayLines(c, (sway * 5.5) / CHARACTER_BASE_SCALE, -18 / CHARACTER_BASE_SCALE, sway < 0 ? -1 : 1, inkW * 0.68);
                    }
                }
            },
        };
    },

    evaluateWhiff(t) {
        const reach = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: reach * 20,
            expression: 'happy',
            armL: { dx: 18, dy: -38 },
            armR: { dx: 44, dy: -38 },
        };
    },
};
