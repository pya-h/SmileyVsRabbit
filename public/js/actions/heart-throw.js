import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutBack, easeOutQuad, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawGlossyGiantHeart, drawHeadSteamMushrooms } from '../characters/props.js';
import { PALETTE } from '../engine/palette.js';

// Sptlee #002 -> #001: hoist an oversized 3D glossy red heart and slam it playfully into partner's face
export const HEART_THROW_ACTION = {
    id: 'HEART_THROW',

    evaluateCoupled(t, ctx) {
        const hoist = easeOutBack(windowT(t, 0.0, 0.28), 1.35);
        const throwArc = easeInOutCubic(windowT(t, 0.28, 0.44));
        const impactHold = t >= 0.43 && t < 0.80;
        const settle = easeInOutCubic(windowT(t, 0.80, 1.0));

        if (t >= 0.06) {
            ctx.once('heart_lift', () => {
                if (ctx.sfx?.playHeartThrow) {
                    ctx.sfx.playHeartThrow();
                } else {
                    ctx.sfx?.playBoing();
                }
            });
        }
        if (t >= 0.43) {
            ctx.once('heart_slam', () => {
                ctx.sfx?.playBonk();
                ctx.camera?.addShake(8.5, 250);
                ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 38, ctx.anchor.y - 115, 5);
                ctx.particles?.spawnStarburst(ctx.anchor.x + ctx.dir * 30, ctx.anchor.y - 84, PALETTE.HEART_PINK, 1.05);
            });
        }

        const attackerPose = {
            zBias: 1,
            relX: t < 0.28
                ? lerp(-56, -64, easeOutQuad(windowT(t, 0.0, 0.28)))
                : lerp(-64, -56, settle),
            offsetY: t >= 0.26 && t <= 0.46 ? -Math.sin(windowT(t, 0.26, 0.46) * Math.PI) * 18 : 0,
            rotation: t < 0.28 ? -0.12 * clamp(hoist, 0, 1) : t < 0.52 ? 0.16 * throwArc : 0.16 * (1 - settle),
            expression: t >= 0.43 ? 'giggle' : 'happy',
            blushHashes: t >= 0.43,
            armL: t < 0.34
                ? { dx: -14, dy: -66 }
                : t < 0.60
                    ? { dx: 26, dy: -46 }
                    : { dx: -33, dy: -16 },
            armR: t < 0.34
                ? { dx: 24, dy: -70 }
                : t < 0.60
                    ? { dx: 48, dy: -50 }
                    : { dx: 33, dy: -16 },
        };

        const recoil = impactHold
            ? easeOutBack(windowT(t, 0.43, 0.54), 1.3)
            : t >= 0.80
                ? 1 - settle
                : 0;
        const clampedRecoil = clamp(recoil, 0, 1);

        const defenderPose = {
            zBias: 0,
            relX: lerp(56, 68, clampedRecoil),
            rotation: -0.26 * clampedRecoil,
            headRot: -0.10 * clampedRecoil,
            morph: { cheek_squish_right: 0.72 * clampedRecoil },
            expression: impactHold
                ? (ctx.defenderKind === 'smiley' ? 'idle' : 'shock')
                : t >= 0.80
                    ? 'happy'
                    : 'idle',
            blushAlpha: 0.9 * clampedRecoil,
            armL: clampedRecoil > 0.3 ? { dx: -40, dy: -36 } : { dx: -33, dy: -16 },
            armR: clampedRecoil > 0.3 ? { dx: 42, dy: -28 } : { dx: 33, dy: -16 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.06 * (1 - settle),
            drawFront: (c, inkW) => {
                if (t < 0.84) {
                    const heartScale = t < 0.28
                        ? clamp(hoist, 0.05, 1.25) * 1.06
                        : t < 0.74
                            ? 1.06
                            : 1.06 * (1 - windowT(t, 0.74, 0.84));
                    const hx = t < 0.28
                        ? -62
                        : lerp(-62, 30, throwArc);
                    const hy = t < 0.28
                        ? lerp(-95, -132, clamp(hoist, 0, 1))
                        : lerp(-132, -82, throwArc) - Math.sin(throwArc * Math.PI) * 26;
                    const hAngle = t < 0.28 ? -0.18 : lerp(-0.18, 0.24, throwArc);

                    const impactSquish = t >= 0.43 && t <= 0.62
                        ? Math.sin(windowT(t, 0.43, 0.62) * Math.PI) * 0.22
                        : 0;

                    if (heartScale > 0.04) {
                        drawGlossyGiantHeart(
                            c,
                            hx / CHARACTER_BASE_SCALE,
                            hy / CHARACTER_BASE_SCALE,
                            heartScale,
                            hAngle,
                            1 - impactSquish,
                            1 + impactSquish,
                            inkW * 0.96,
                        );
                    }
                }

                // twin puffing white head-steam mushrooms shooting up out of defender's head matching Sptlee #001
                if (t >= 0.44 && t <= 0.84) {
                    drawHeadSteamMushrooms(c, 64 / CHARACTER_BASE_SCALE, -138 / CHARACTER_BASE_SCALE, windowT(t, 0.44, 0.84), inkW * 0.85);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const toss = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetY: -toss * 14,
            expression: 'happy',
            armL: { dx: -10, dy: -56 },
            armR: { dx: 30, dy: -58 },
        };
    },
};
