import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawBedBlanket, drawBedHeadboard } from '../characters/props.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

export const BED_ACTION = {
    id: 'BED',

    evaluateCoupled(t, ctx) {
        const bedPop = t < 0.84
            ? easeOutBack(windowT(t, 0.0, 0.22), 1.28)
            : 1 - easeInOutCubic(windowT(t, 0.84, 1.0));
        const blanketTuck = t < 0.84
            ? easeInOutCubic(windowT(t, 0.14, 0.34))
            : 1 - easeInOutCubic(windowT(t, 0.84, 0.98));
        const diveIn = easeInOutCubic(windowT(t, 0.48, 0.64));
        const hopOut = easeInOutCubic(windowT(t, 0.84, 1.0));
        const pat = t >= 0.26 && t <= 0.48 ? Math.abs(Math.sin(windowT(t, 0.26, 0.48) * Math.PI * 3)) : 0;

        if (t >= 0.26) {
            ctx.once('tuck', () => ctx.sfx?.playSnuggle());
        }
        if (t >= 0.56) {
            ctx.once('bed_hop', () => ctx.sfx?.playSquish?.());
        }
        if (t >= 0.64) {
            ctx.once('zzz', () => {
                ctx.sfx?.playZzz();
                ctx.particles?.spawnHeartBurst(ctx.anchor.x, ctx.anchor.y - 142, 2);
                ctx.particles?.spawn('zzz', { x: ctx.anchor.x + 16, y: ctx.anchor.y - 135, vx: 12, vy: -42, lifeMs: 880 });
            });
        }

        const clampedBed = clamp(bedPop, 0, 1);
        const tuckedTogether = t >= 0.62 && t < 0.84 ? 1 - hopOut : t >= 0.48 && t < 0.62 ? diveIn : 0;

        const attackerPosX = t < 0.48
            ? lerp(-56, -78, easeInOutCubic(windowT(t, 0.0, 0.22)))
            : t < 0.84
                ? lerp(-78, -36, diveIn)
                : lerp(-36, -56, hopOut);

        // attacker pats quilt like SR_018 then snuggles head-on-pillow beside partner like SP_103
        const attackerOffsetY = t >= 0.48 && t < 0.64
            ? -Math.sin(diveIn * Math.PI) * 34 + diveIn * 6
            : t >= 0.64 && t < 0.84
                ? 6
                : lerp(6, 0, hopOut) * (t >= 0.84 ? 1 : 0);

        const attackerPose = {
            zBias: t < 0.56 ? 2 : 1,
            relX: attackerPosX,
            offsetY: attackerOffsetY,
            rotation: t >= 0.22 && t < 0.48 ? 0.14 + pat * 0.08 : 0.05 * tuckedTogether,
            morph: { cheek_squish_right: 0.65 * tuckedTogether },
            scaleX: lerp(1, 0.94, clampedBed),
            scaleY: lerp(1, 0.94, clampedBed),
            expression: t >= 0.62 && t < 0.84 ? 'sleep' : t >= 0.22 ? 'happy' : 'idle',
            blushAlpha: 0.82 * clampedBed,
            armR: t >= 0.22 && t < 0.48 ? { dx: 48, dy: -38 + pat * 14 } : { dx: 24, dy: -14 },
            armL: { dx: -26, dy: -14 },
        };

        const defenderPose = {
            zBias: 0,
            relX: lerp(56, 36, clampedBed),
            offsetY: 6 * clampedBed,
            rotation: -0.05 * tuckedTogether,
            morph: { cheek_squish_right: 0.65 * tuckedTogether },
            scaleX: lerp(1, 0.94, clampedBed),
            scaleY: lerp(1, 0.94, clampedBed),
            expression: t >= 0.20 && t < 0.84 ? 'sleep' : 'idle',
            blushAlpha: 0.86 * clampedBed,
            armL: { dx: -22, dy: -12 },
            armR: { dx: 22, dy: -12 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.055 * clampedBed,
            drawBehind: (c, inkW) => {
                if (bedPop > 0.02) {
                    drawBedHeadboard(c, 0, 8 / CHARACTER_BASE_SCALE, clampedBed, inkW * 0.96);
                }
            },
            drawFront: (c, inkW) => {
                if (bedPop > 0.02 && blanketTuck > 0.02) {
                    drawBedBlanket(c, 0, 18 / CHARACTER_BASE_SCALE, clamp(blanketTuck, 0, 1), clampedBed, inkW * 0.96);
                }
                if (t >= 0.62 && t <= 0.84) {
                    c.save();
                    c.translate(2 / CHARACTER_BASE_SCALE, -162 / CHARACTER_BASE_SCALE);
                    drawHeartShape(c, 17, PALETTE.HEART_PINK, inkW * 0.78);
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
