import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawMassageCushion, drawSwayLines } from '../characters/props.js';
import { drawHeartShape } from '../engine/particles.js';
import { PALETTE } from '../engine/palette.js';

// Sptlee #023, #116 & RaniRabbit #111: partner melts flat on teal cushion while attacker kneads them like mochi dough
export const MASSAGE_ACTION = {
    id: 'MASSAGE',

    evaluateCoupled(t, ctx) {
        const setup = easeInOutCubic(windowT(t, 0.04, 0.22));
        const depart = easeInOutCubic(windowT(t, 0.82, 1.0));
        const active = setup * (1 - depart);
        const cushionScale = t < 0.84
            ? easeOutBack(windowT(t, 0.0, 0.20), 1.3)
            : 1 - easeInOutCubic(windowT(t, 0.84, 1.0));

        const kneadT = windowT(t, 0.22, 0.82);
        const kneadWave = t >= 0.22 && t <= 0.82 ? Math.sin(kneadT * Math.PI * 8) : 0;
        const pressDown = Math.max(0, kneadWave);
        const altPress = Math.max(0, -kneadWave);

        for (const [key, cueT] of [['m1', 0.25], ['m2', 0.39], ['m3', 0.53], ['m4', 0.67]]) {
            if (t >= cueT) {
                ctx.once(key, () => {
                    if (ctx.sfx?.playSquish) {
                        ctx.sfx.playSquish();
                    } else {
                        ctx.sfx?.playSnuggle();
                    }
                    if (key === 'm2' || key === 'm4') {
                        ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 12, ctx.anchor.y - 128, 2);
                    }
                });
            }
        }

        // attacker perches right behind squished partner pressing alternating little paws pomf-pomf-pomf
        const attackerPose = {
            zBias: 0,
            relX: lerp(-56, -8, active),
            relY: -4 * active,
            offsetY: -34 * active + (pressDown + altPress) * 5 * active,
            rotation: (0.10 + (pressDown - altPress) * 0.06) * active,
            expression: active > 0.25 ? 'happy' : 'idle',
            blushAlpha: 0.75 * active,
            armL: active > 0.22
                ? { dx: 6, dy: -6 + pressDown * 12 }
                : { dx: -33, dy: -16 },
            armR: active > 0.22
                ? { dx: 28, dy: -6 + altPress * 12 }
                : { dx: 33, dy: -16 },
        };

        const squishPulse = (pressDown + altPress) * 0.09 * active;
        const defenderPose = {
            zBias: 2,
            relX: lerp(56, 14, active),
            relY: 4 * active,
            offsetY: 2 * active,
            morph: { melted_puddle: 0.95 * active },
            squashPuddle: 0.94 * active,
            scaleX: 1 + squishPulse,
            scaleY: 1 - squishPulse * 0.85,
            earAngleL: -0.25 * active,
            earAngleR: 0.28 * active,
            expression: active > 0.24 ? 'sleep' : 'idle',
            blushAlpha: 0.95 * active,
            blushScale: 1 + 0.18 * active,
            blushHashes: active > 0.35,
            armL: { dx: lerp(-33, -54, active), dy: lerp(-16, -4, active) },
            armR: { dx: lerp(33, 54, active), dy: lerp(-16, -4, active) },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.065 * active,
            drawBehind: (c, inkW) => {
                if (cushionScale > 0.02) {
                    drawMassageCushion(c, 12 / CHARACTER_BASE_SCALE, 2 / CHARACTER_BASE_SCALE, clamp(cushionScale, 0, 1), inkW * 0.96);
                }
            },
            drawFront: (c, inkW) => {
                if (active > 0.4 && (pressDown > 0.45 || altPress > 0.45)) {
                    drawSwayLines(c, 18 / CHARACTER_BASE_SCALE, 22 / CHARACTER_BASE_SCALE, pressDown > altPress ? 1 : -1, inkW * 0.65);
                }
                if (active > 0.45) {
                    const pulse = 1 + (pressDown + altPress) * 0.14;
                    c.save();
                    c.translate(-6 / CHARACTER_BASE_SCALE, -178 / CHARACTER_BASE_SCALE);
                    c.scale(pulse, pulse);
                    drawHeartShape(c, 16, PALETTE.HEART_PINK, inkW * 0.76);
                    c.restore();
                }
            },
        };
    },

    evaluateWhiff(t) {
        const knead = Math.sin(clamp(t, 0, 1) * Math.PI * 3);
        return {
            offsetX: Math.sin(clamp(t, 0, 1) * Math.PI) * 14,
            armL: { dx: 20, dy: -28 + knead * 8 },
            armR: { dx: 38, dy: -28 - knead * 8 },
        };
    },
};
