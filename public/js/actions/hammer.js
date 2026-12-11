import { clamp, easeInOutCubic, easeOutElastic, easeOutQuad, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import {
    drawCarrotMallet,
    drawOrbitingDazeStars,
    drawSwingSmearArc,
} from '../characters/props.js';
import { drawSteamCloud } from '../engine/particles.js';

export const HAMMER_ACTION = {
    id: 'HAMMER',

    evaluateCoupled(t, ctx) {
        const windup = easeOutQuad(windowT(t, 0.0, 0.22));
        const swing = easeInOutCubic(windowT(t, 0.22, 0.34));
        const bonkHold = t >= 0.33 && t <= 0.78;
        const recover = easeOutElastic(windowT(t, 0.78, 1.0));
        const settle = easeInOutCubic(windowT(t, 0.82, 1.0));

        if (t >= 0.33) {
            ctx.once('bonk', () => {
                ctx.sfx?.playBonk();
                ctx.camera?.addShake(9.5, 290);
                ctx.particles?.spawnSteamClouds(ctx.anchor.x + ctx.dir * 36, ctx.anchor.y - 76);
            });
        }
        if (t >= 0.78) {
            ctx.once('boing', () => ctx.sfx?.playBoing());
        }

        const squashWeight = t < 0.32
            ? 0
            : t < 0.78
                ? easeOutQuad(windowT(t, 0.31, 0.37))
                : 1 - recover;

        const approach = easeInOutCubic(windowT(t, 0.05, 0.25));
        const active = approach * (1 - settle);

        const attackerPose = {
            zBias: 0,
            relX: lerp(-56, -54, active),
            offsetY: t < 0.32 ? -Math.sin(windowT(t, 0.04, 0.28) * Math.PI) * 26 : 0,
            rotation: t < 0.23 ? -0.16 * windup : 0.15 * (1 - settle),
            expression: t >= 0.33 && t <= 0.8 ? 'giggle' : 'idle',
            blushHashes: t >= 0.33 && t <= 0.8,
            armR: t < 0.23
                ? { dx: 20, dy: -74 }
                : { dx: 36, dy: -56 },
            armL: t < 0.35
                ? { dx: 12, dy: -60 }
                : { dx: -30, dy: -16 },
        };

        const defenderPose = {
            zBias: 1,
            relX: lerp(56, 40, active),
            morph: { pancake_squashed_dome: clamp(squashWeight, 0, 1) },
            headY: 26 * clamp(squashWeight, 0, 1),
            expression: bonkHold
                ? (ctx.defenderKind === 'smiley' ? 'wavy_daze' : 'dizzy')
                : 'idle',
            armL: squashWeight > 0.3 ? { dx: -46, dy: -14 } : { dx: -33, dy: -16 },
            armR: squashWeight > 0.3 ? { dx: 46, dy: -14 } : { dx: 33, dy: -16 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.07 * active,
            drawBehind: (c, inkW) => {
                if (t >= 0.21 && t <= 0.42) {
                    const smearAlpha = 0.80 * (1 - windowT(t, 0.33, 0.42));
                    drawSwingSmearArc(c, 8, -96, 114, -2.35, -0.25, smearAlpha, inkW * 0.75);
                }
            },
            drawFront: (c, inkW) => {
                if (t < 0.76) {
                    // oversized giant carrot resting right in the concave top head dent matching RaniRabbit #044 & Sptlee #085
                    const malletAlpha = t < 0.10 ? t / 0.10 : t > 0.68 ? 1 - (t - 0.68) / 0.08 : 1;
                    c.save();
                    c.globalAlpha = clamp(malletAlpha, 0, 1);
                    const malletX = t < 0.22
                        ? lerp(-34, -22, windup)
                        : t < 0.34
                            ? lerp(-22, 38, swing)
                            : 38;
                    const malletY = t < 0.22
                        ? lerp(-136, -152, windup)
                        : t < 0.34
                            ? lerp(-152, -74, swing)
                            : -74;
                    const malletAngle = t < 0.22
                        ? lerp(-0.45, -0.82, windup)
                        : t < 0.34
                            ? lerp(-0.82, -1.52, swing)
                            : -1.52;
                    drawCarrotMallet(c, malletX, malletY, malletAngle, 1.12, inkW * 0.96);
                    c.restore();
                }

                if (t >= 0.33 && t <= 0.60) {
                    const p = windowT(t, 0.33, 0.60);
                    c.save();
                    c.globalAlpha = 1 - p;
                    c.translate(4, -96 - p * 22);
                    drawSteamCloud(c, 18, inkW * 0.72);
                    c.translate(32, -18);
                    drawSteamCloud(c, 15, inkW * 0.68);
                    c.translate(34, 14);
                    drawSteamCloud(c, 21, inkW * 0.74);
                    c.restore();
                }

                if (t >= 0.38 && t <= 0.84) {
                    drawOrbitingDazeStars(c, 40, -134, t * Math.PI * 5, 4, inkW * 0.68);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const lift = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: lift * 18,
            offsetY: -lift * 14,
            armR: { dx: 42, dy: -56 },
        };
    },
};
