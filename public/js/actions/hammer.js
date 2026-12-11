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
        const swing = easeInOutCubic(windowT(t, 0.22, 0.35));
        const bonkHold = t >= 0.34 && t <= 0.78;
        const recover = easeOutElastic(windowT(t, 0.78, 1.0));
        const settle = easeInOutCubic(windowT(t, 0.82, 1.0));

        if (t >= 0.34) {
            ctx.once('bonk', () => {
                ctx.sfx?.playBonk();
                ctx.camera?.addShake(9, 280);
                ctx.particles?.spawnSteamClouds(ctx.anchor.x + ctx.dir * 34, ctx.anchor.y - 82);
            });
        }
        if (t >= 0.78) {
            ctx.once('boing', () => ctx.sfx?.playBoing());
        }

        const squashWeight = t < 0.33
            ? 0
            : t < 0.78
                ? easeOutQuad(windowT(t, 0.32, 0.38))
                : 1 - recover;

        const approach = easeInOutCubic(windowT(t, 0.05, 0.25));
        const active = approach * (1 - settle);

        const attackerPose = {
            zBias: 0,
            relX: lerp(-56, -54, active),
            offsetY: t < 0.32 ? -Math.sin(windowT(t, 0.04, 0.28) * Math.PI) * 24 : 0,
            rotation: t < 0.24 ? -0.14 * windup : 0.14 * (1 - settle),
            expression: t >= 0.34 && t <= 0.8 ? 'happy' : 'idle',
            armR: t < 0.24
                ? { dx: 20, dy: -84 }
                : { dx: 32, dy: -66 },
            armL: { dx: -26, dy: -26 },
        };

        const defenderPose = {
            zBias: 1,
            relX: lerp(56, 40, active),
            morph: { pancake_squashed_dome: clamp(squashWeight, 0, 1) },
            headY: 22 * clamp(squashWeight, 0, 1),
            expression: bonkHold
                ? (ctx.defenderKind === 'smiley' ? 'wavy_daze' : 'dizzy')
                : 'idle',
            armL: squashWeight > 0.3 ? { dx: -44, dy: -22 } : { dx: -30, dy: -26 },
            armR: squashWeight > 0.3 ? { dx: 44, dy: -22 } : { dx: 30, dy: -26 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.065 * active,
            drawBehind: (c, inkW) => {
                if (t >= 0.22 && t <= 0.42) {
                    const smearAlpha = 0.78 * (1 - windowT(t, 0.34, 0.42));
                    drawSwingSmearArc(c, 12, -106, 112, -2.35, -0.35, smearAlpha, inkW * 0.72);
                }
            },
            drawFront: (c, inkW) => {
                if (t < 0.76) {
                    const malletAlpha = t < 0.12 ? t / 0.12 : t > 0.68 ? 1 - (t - 0.68) / 0.08 : 1;
                    c.save();
                    c.globalAlpha = clamp(malletAlpha, 0, 1);
                    const malletX = t < 0.22
                        ? lerp(-36, -24, windup)
                        : t < 0.35
                            ? lerp(-24, 34, swing)
                            : 34;
                    const malletY = t < 0.22
                        ? lerp(-146, -158, windup)
                        : t < 0.35
                            ? lerp(-158, -98, swing)
                            : -98;
                    const malletAngle = t < 0.22
                        ? lerp(-0.5, -0.8, windup)
                        : t < 0.35
                            ? lerp(-0.8, -1.48, swing)
                            : -1.48;
                    drawCarrotMallet(c, malletX, malletY, malletAngle, 0.90, inkW * 0.94);
                    c.restore();
                }

                if (t >= 0.34 && t <= 0.56) {
                    const p = windowT(t, 0.34, 0.56);
                    c.save();
                    c.globalAlpha = 1 - p;
                    c.translate(2, -114 - p * 18);
                    drawSteamCloud(c, 16, inkW * 0.7);
                    c.translate(32, -18);
                    drawSteamCloud(c, 13, inkW * 0.65);
                    c.translate(32, 16);
                    drawSteamCloud(c, 18, inkW * 0.7);
                    c.restore();
                }

                if (t >= 0.38 && t <= 0.82) {
                    drawOrbitingDazeStars(c, 34, -148, t * Math.PI * 5, 4, inkW * 0.65);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const lift = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: lift * 18,
            offsetY: -lift * 12,
            armR: { dx: 42, dy: -58 },
        };
    },
};
