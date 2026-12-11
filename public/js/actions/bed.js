import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawBedBlanket, drawBedHeadboard } from '../characters/props.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

export const BED_ACTION = {
    id: 'BED',

    evaluateCoupled(t, ctx) {
        const bedPop = t < 0.84 ? easeOutBack(windowT(t, 0.0, 0.22), 1.3) : 1 - easeInOutCubic(windowT(t, 0.84, 1.0));
        const blanketTuck = t < 0.84 ? easeInOutCubic(windowT(t, 0.16, 0.36)) : 1 - easeInOutCubic(windowT(t, 0.84, 0.98));
        const diveIn = easeInOutCubic(windowT(t, 0.50, 0.64));
        const hopOut = easeInOutCubic(windowT(t, 0.82, 1.0));
        const pat = t >= 0.28 && t <= 0.50 ? Math.abs(Math.sin(windowT(t, 0.28, 0.50) * Math.PI * 2)) : 0;

        if (t >= 0.28) {
            ctx.once('tuck', () => ctx.sfx?.playSnuggle());
        }
        if (t >= 0.62) {
            ctx.once('zzz', () => {
                ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 140, 2);
                ctx.particles?.spawn('zzz', { x: ctx.anchor.x + 12, y: ctx.anchor.y - 135, vx: 12, vy: -42, lifeMs: 850 });
            });
        }

        const attackerPosX = t < 0.50
            ? lerp(-56, -74, easeInOutCubic(windowT(t, 0.0, 0.24)))
            : t < 0.82
                ? lerp(-74, -36, diveIn)
                : lerp(-36, -56, hopOut);

        const attackerPose = {
            relX: attackerPosX,
            offsetY: t >= 0.50 && t < 0.64 ? -Math.sin(diveIn * Math.PI) * 38 : t >= 0.64 && t < 0.82 ? -2 : 0,
            rotation: t >= 0.24 && t < 0.50 ? 0.12 + pat * 0.08 : 0,
            scaleX: lerp(1, 0.94, clamp(bedPop, 0, 1)),
            scaleY: lerp(1, 0.94, clamp(bedPop, 0, 1)),
            expression: t >= 0.64 && t < 0.84 ? 'sleep' : t >= 0.24 ? 'happy' : 'idle',
            blushAlpha: 0.75 * clamp(bedPop, 0, 1),
            armR: t >= 0.24 && t < 0.50 ? { dx: 46, dy: -46 + pat * 12 } : { dx: 24, dy: -24 },
        };

        const defenderPose = {
            relX: lerp(56, 40, clamp(bedPop, 0, 1)),
            offsetY: -2 * clamp(bedPop, 0, 1),
            scaleX: lerp(1, 0.94, clamp(bedPop, 0, 1)),
            scaleY: lerp(1, 0.94, clamp(bedPop, 0, 1)),
            expression: t >= 0.56 && t < 0.84 ? 'happy' : t >= 0.24 ? 'sleep' : 'idle',
            blushAlpha: 0.8 * clamp(bedPop, 0, 1),
            armL: { dx: -22, dy: -22 },
            armR: { dx: 22, dy: -22 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.04 * clamp(bedPop, 0, 1),
            drawBehind: (c, inkW) => {
                if (bedPop > 0.02) {
                    drawBedHeadboard(c, 0, 0, clamp(bedPop, 0, 1), inkW * 0.96);
                }
            },
            drawFront: (c, inkW) => {
                if (bedPop > 0.02 && blanketTuck > 0.02) {
                    drawBedBlanket(c, 0, 10, clamp(blanketTuck, 0, 1), clamp(bedPop, 0, 1), inkW * 0.96);
                }
                if (t >= 0.64 && t <= 0.84) {
                    c.save();
                    c.translate(0, -160);
                    drawHeartShape(c, 16, PALETTE.HEART_PINK, inkW * 0.75);
                    c.restore();
                }
            },
        };
    },

    evaluateWhiff(t) {
        const bounce = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: bounce * 18,
            offsetY: -bounce * 10,
            expression: 'sleep',
        };
    },
};
