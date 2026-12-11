import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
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

        // attacker steps back slightly so the giant carrot stem stays clear of attacker's face (RaniRabbit #044)
        const attackerPose = {
            zBias: 0,
            relX: lerp(-58, -72, active),
            offsetY: t < 0.32 ? -Math.sin(windowT(t, 0.04, 0.28) * Math.PI) * 26 : 0,
            rotation: t < 0.23 ? -0.16 * windup : 0.14 * (1 - settle),
            expression: t >= 0.33 && t <= 0.8 ? 'giggle' : 'idle',
            blushHashes: t >= 0.33 && t <= 0.8,
            armR: t < 0.23
                ? { dx: 24, dy: -74 }
                : { dx: 44, dy: -56 },
            armL: t < 0.35
                ? { dx: 16, dy: -58 }
                : { dx: -30, dy: -16 },
        };

        const defenderPose = {
            zBias: 1,
            relX: lerp(58, 34, active),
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
                    drawSwingSmearArc(c, 8 / CHARACTER_BASE_SCALE, -96 / CHARACTER_BASE_SCALE, 108, -2.35, -0.25, smearAlpha, inkW * 0.75);
                }
            },
            drawFront: (c, inkW) => {
                if (t < 0.76) {
                    // oversized giant carrot resting right in the concave top head dent matching RaniRabbit #044 & Sptlee #085
                    const malletAlpha = t < 0.10 ? t / 0.10 : t > 0.68 ? 1 - (t - 0.68) / 0.08 : 1;
                    c.save();
                    c.globalAlpha = clamp(malletAlpha, 0, 1);
                    const malletX = t < 0.22
                        ? lerp(-36, -24, windup)
                        : t < 0.34
                            ? lerp(-24, 34, swing)
                            : 34;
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
                    drawCarrotMallet(c, malletX / CHARACTER_BASE_SCALE, malletY / CHARACTER_BASE_SCALE, malletAngle, 1.06, inkW * 0.96);
                    c.restore();
                }

                // 3 bold opaque cartoon steam plumes shooting upward from squashed dome (RaniRabbit #044)
                if (t >= 0.33 && t <= 0.68) {
                    const p = windowT(t, 0.33, 0.68);
                    const fade = p > 0.72 ? 1 - (p - 0.72) / 0.28 : 1;
                    c.save();
                    c.globalAlpha = clamp(fade, 0, 1);
                    c.translate(-2 / CHARACTER_BASE_SCALE, (-94 - p * 18) / CHARACTER_BASE_SCALE);
                    drawSteamCloud(c, 19, inkW * 0.82);
                    c.translate(30, -18);
                    drawSteamCloud(c, 15, inkW * 0.78);
                    c.translate(34, 10);
                    drawSteamCloud(c, 22, inkW * 0.85);
                    c.restore();
                }

                if (t >= 0.38 && t <= 0.84) {
                    drawOrbitingDazeStars(c, 34 / CHARACTER_BASE_SCALE, -130 / CHARACTER_BASE_SCALE, t * Math.PI * 5, 4, inkW * 0.72);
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
