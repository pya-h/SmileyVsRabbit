import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutBack, easeOutQuad, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { drawJumpArcLines, drawRadialSpeedLines } from '../characters/props.js';
import { PALETTE } from '../engine/palette.js';

// Spoiled_Rabbit #011, Sptlee #055, RaniRabbit #104: flying horizontal love tackle with bold comic speed lines
export const POUNCE_ACTION = {
    id: 'POUNCE',

    evaluateCoupled(t, ctx) {
        const crouch = easeOutQuad(windowT(t, 0.0, 0.16));
        const launch = easeInOutCubic(windowT(t, 0.16, 0.36));
        const pilePhase = t >= 0.34 && t < 0.78;
        const bounceBeat = pilePhase ? Math.abs(Math.sin(windowT(t, 0.36, 0.78) * Math.PI * 3)) : 0;
        const recover = easeOutBack(windowT(t, 0.78, 1.0), 1.25);
        const settle = easeInOutCubic(windowT(t, 0.80, 1.0));

        if (t >= 0.16) {
            ctx.once('pounce_zoom', () => {
                if (ctx.sfx?.playPounce) {
                    ctx.sfx.playPounce();
                } else {
                    ctx.sfx?.playBoing();
                }
            });
        }
        if (t >= 0.35) {
            ctx.once('pounce_hit', () => {
                ctx.sfx?.playBop();
                ctx.camera?.addShake(8.0, 230);
                ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 26, ctx.anchor.y - 115, 4);
                ctx.particles?.spawnStarburst(ctx.anchor.x + ctx.dir * 32, ctx.anchor.y - 72, PALETTE.STAR_YELLOW, 1.0);
            });
        }

        let attackerPose;
        if (t < 0.16) {
            attackerPose = {
                zBias: 2,
                relX: lerp(-56, -68, crouch),
                scaleX: lerp(1, 1.15, crouch),
                scaleY: lerp(1, 0.82, crouch),
                expression: 'tantrum',
                armL: { dx: -38, dy: -14 },
                armR: { dx: 36, dy: -28 },
            };
        } else if (t < 0.36) {
            // flying horizontal missile pose matching SR_011 & SP_055
            attackerPose = {
                zBias: 2,
                relX: lerp(-72, -16, launch),
                offsetY: -Math.sin(launch * Math.PI) * 34 - 14 * launch,
                rotation: lerp(0.15, 0.92, launch),
                earAngleL: -0.78,
                earAngleR: -0.56,
                scaleX: 1.08,
                scaleY: 0.92,
                expression: 'giggle',
                blushHashes: true,
                armL: { dx: 24, dy: -46 },
                armR: { dx: 48, dy: -56 },
            };
        } else if (t < 0.78) {
            // piled playfully on top of toppled partner matching RR_104 & SP_055
            attackerPose = {
                zBias: 2,
                relX: -12,
                offsetY: -12 - bounceBeat * 9,
                rotation: 0.55 - bounceBeat * 0.08,
                morph: { cheek_squish_right: 0.65 },
                expression: 'happy',
                blushAlpha: 0.9,
                blushHashes: true,
                armL: { dx: 18, dy: -36 },
                armR: { dx: 46, dy: -44 },
            };
        } else {
            attackerPose = {
                zBias: 2,
                relX: lerp(14, -56, settle),
                offsetY: -Math.sin(windowT(t, 0.78, 0.96) * Math.PI) * 18,
                rotation: lerp(0.55, 0, clamp(recover, 0, 1)),
                expression: 'happy',
                blushAlpha: 0.6 * (1 - settle),
            };
        }

        const knockDown = t < 0.34
            ? 0
            : t < 0.78
                ? easeOutBack(windowT(t, 0.34, 0.46), 1.2)
                : 1 - settle;
        const clampedKnock = clamp(knockDown, 0, 1);

        const defenderPose = {
            zBias: 0,
            relX: lerp(56, 46, clampedKnock),
            offsetY: 14 * clampedKnock,
            rotation: -0.88 * clampedKnock - bounceBeat * 0.06,
            scaleX: 1 + bounceBeat * 0.05,
            scaleY: 1 - bounceBeat * 0.05,
            expression: clampedKnock > 0.3
                ? (ctx.defenderKind === 'smiley' ? 'giant_grin' : 'shock')
                : 'idle',
            blushAlpha: 0.85 * clampedKnock,
            armL: clampedKnock > 0.3 ? { dx: -40, dy: -44 } : { dx: -33, dy: -16 },
            armR: clampedKnock > 0.3 ? { dx: 40, dy: -44 } : { dx: 33, dy: -16 },
        };

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.075 * (1 - settle) * clamp(windowT(t, 0.14, 0.36), 0, 1),
            drawBehind: (c, inkW) => {
                if (t >= 0.16 && t <= 0.60) {
                    const lineAlpha = t < 0.42 ? 0.88 : 0.88 * (1 - windowT(t, 0.42, 0.60));
                    drawRadialSpeedLines(
                        c,
                        8 / CHARACTER_BASE_SCALE,
                        -58 / CHARACTER_BASE_SCALE,
                        lineAlpha,
                        108,
                        255,
                        28,
                        Math.floor(t * 24),
                        inkW * 0.82,
                    );
                }
            },
            drawFront: (c, inkW) => {
                if (t >= 0.16 && t <= 0.38) {
                    drawJumpArcLines(c, -48 / CHARACTER_BASE_SCALE, -16 / CHARACTER_BASE_SCALE, 1, inkW * 0.75);
                }
            },
        };
    },

    evaluateWhiff(t) {
        const hop = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: hop * 32,
            offsetY: -hop * 22,
            rotation: hop * 0.38,
            expression: 'giggle',
            armR: { dx: 46, dy: -48 },
            armL: { dx: 18, dy: -40 },
        };
    },
};
