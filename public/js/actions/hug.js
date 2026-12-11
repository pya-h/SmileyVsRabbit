import { clamp, easeInOutCubic, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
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

        const attackerPose = {
            relX: lerp(-56, -24, active) + sway * 5,
            rotation: 0.08 * active + sway * 0.07,
            expression: active > 0.25 ? 'happy' : 'idle',
            blushAlpha: 0.88 * active,
            armL: { dx: -24, dy: -24 },
            armR: { dx: lerp(30, 48, active), dy: lerp(-28, -46, active) },
        };

        const defenderPose = {
            relX: lerp(56, 24, active) + sway * 5,
            rotation: -0.08 * active + sway * 0.07,
            expression: active > 0.25 ? 'happy' : 'idle',
            blushAlpha: 0.88 * active,
            armL: { dx: -24, dy: -24 },
            armR: { dx: lerp(30, 46, active), dy: lerp(-28, -44, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.055 * active,
            drawFront: (c, inkW) => {
                if (active > 0.45) {
                    const heartBeat = 1 + Math.abs(sway) * 0.16;
                    c.save();
                    c.translate(sway * 5, -158);
                    c.scale(heartBeat, heartBeat);
                    drawHeartShape(c, 18, PALETTE.HEART_PINK, inkW * 0.78);
                    c.restore();

                    if (Math.abs(sway) > 0.4) {
                        drawSwayLines(c, sway * 5, -20, sway < 0 ? -1 : 1, inkW * 0.65);
                    }
                }
            },
        };
    },

    evaluateWhiff(t) {
        const reach = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: reach * 20,
            armL: { dx: 18, dy: -40 },
            armR: { dx: 44, dy: -40 },
        };
    },
};
