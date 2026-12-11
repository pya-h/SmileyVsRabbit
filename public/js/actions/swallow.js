import { CHARACTER_BASE_SCALE } from '../engine/constants.js';
import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';
import { drawBiteDroolSplash, drawSuctionLines } from '../characters/props.js';

export const SWALLOW_ACTION = {
    id: 'SWALLOW',

    evaluateCoupled(t, ctx) {
        const isRabbitAttacker = ctx.attackerKind === 'rabbit';
        const openJaw = easeInOutCubic(windowT(t, 0.04, 0.24));
        const diveIn = easeInOutCubic(windowT(t, 0.26, 0.37));
        const halfPhase = t >= 0.37 && t < 0.46;
        const stuffedPhase = t >= 0.46 && t < 0.76;
        const popOut = easeOutBack(windowT(t, 0.76, 0.91), 1.48);
        const settle = easeInOutCubic(windowT(t, 0.89, 1.0));

        if (t >= 0.26) {
            ctx.once('gulp', () => ctx.sfx?.playGulp());
        }
        if (t >= 0.48) {
            ctx.once('chew_squish', () => ctx.sfx?.playSquish?.());
        }
        if (t >= 0.62) {
            ctx.once('chew_squish_2', () => ctx.sfx?.playSquish?.());
        }
        if (t >= 0.76) {
            ctx.once('pop', () => {
                ctx.sfx?.playPop();
                ctx.camera?.addShake(4.8, 145);
                ctx.particles?.spawnStarburst(ctx.anchor.x + ctx.dir * 20, ctx.anchor.y - 84, PALETTE.STAR_YELLOW, 1.0);
                ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 28, ctx.anchor.y - 122, 3);
            });
        }

        const jawWeight = t < 0.37 ? openJaw * (1 - clamp((t - 0.30) / 0.07, 0, 1)) : 0;
        const halfWeight = halfPhase ? Math.sin(windowT(t, 0.37, 0.46) * Math.PI) : 0;
        const stuffedWeight = stuffedPhase
            ? clamp(windowT(t, 0.44, 0.50), 0, 1) * (1 - windowT(t, 0.72, 0.77))
            : 0;

        const wobble = stuffedPhase ? Math.sin(windowT(t, 0.46, 0.76) * Math.PI * 5) : 0;

        let attackerExpr = 'idle';
        if (jawWeight > 0.32) {
            attackerExpr = 'mega_swallow';
        } else if (halfPhase) {
            attackerExpr = isRabbitAttacker ? 'half_swallow' : 'stuffed';
        } else if (stuffedWeight > 0.26) {
            attackerExpr = 'stuffed';
        } else if (t > 0.80) {
            attackerExpr = 'happy';
        }

        const bellyScale = halfPhase
            ? 1.08 + halfWeight * 0.05
            : stuffedPhase
                ? 1.10 + Math.abs(wobble) * 0.05
                : jawWeight > 0.25
                    ? 1 + jawWeight * 0.12
                    : 1;

        const attackerPose = {
            zBias: 2,
            relX: halfPhase || stuffedPhase
                ? lerp(-40, -4, clamp(windowT(t, 0.35, 0.46), 0, 1))
                : lerp(-58, -42, openJaw) * (1 - settle) + -58 * settle,
            offsetY: stuffedPhase ? Math.abs(wobble) * -6 : 0,
            rotation: wobble * 0.075,
            scaleX: bellyScale,
            scaleY: stuffedPhase ? 1.05 - Math.abs(wobble) * 0.03 : bellyScale,
            earAngleL: halfPhase && isRabbitAttacker ? -0.14 : -0.22,
            earAngleR: halfPhase && isRabbitAttacker ? 0.14 : 0.23,
            morph: {
                mega_swallow_jaw: jawWeight,
                stuffed_bulging_cheeks: clamp(stuffedWeight + halfWeight * 0.65, 0, 1),
            },
            expression: attackerExpr,
            stuffedMini: halfPhase || stuffedWeight > 0.26
                ? { scale: 1 + wobble * 0.09 }
                : null,
            // hold giant stuffed cheeks with both paws matching Sptlee #112
            armL: jawWeight > 0.3
                ? { dx: -38, dy: -22 }
                : halfPhase || stuffedWeight > 0.3
                    ? { dx: -44, dy: -42 }
                    : { dx: -33, dy: -16 },
            armR: jawWeight > 0.3
                ? { dx: 36, dy: -16 }
                : halfPhase || stuffedWeight > 0.3
                    ? { dx: 44, dy: -42 }
                    : { dx: 33, dy: -16 },
        };

        let defenderPose;
        if (t < 0.26) {
            const cower = easeInOutCubic(windowT(t, 0.06, 0.24));
            defenderPose = {
                zBias: 1,
                relX: lerp(58, 48, cower),
                rotation: 0.07 * cower,
                expression: cower > 0.45 ? (ctx.defenderKind === 'smiley' ? 'idle' : 'shock') : 'idle',
                armL: { dx: -34, dy: -44 },
                armR: { dx: 34, dy: -44 },
            };
        } else if (t < 0.37) {
            const kick = Math.sin(diveIn * Math.PI * 6) * 5.5;
            defenderPose = {
                zBias: 1,
                relX: lerp(46, -4, diveIn),
                offsetY: -Math.sin(diveIn * Math.PI) * 32 - diveIn * 24,
                rotation: -diveIn * 1.2,
                scaleX: lerp(1, 0.26, diveIn),
                scaleY: lerp(1, 0.26, diveIn),
                legLiftL: Math.max(0, kick),
                legLiftR: Math.max(0, -kick),
                expression: ctx.defenderKind === 'smiley' ? 'shock_sweat' : 'shock',
            };
        } else if (t < 0.76) {
            defenderPose = {
                zBias: 0,
                visible: false,
                relX: 0,
            };
        } else {
            defenderPose = {
                zBias: 2,
                relX: lerp(12, 56, clamp(popOut, 0, 1)),
                offsetY: -Math.sin(clamp(windowT(t, 0.76, 0.94), 0, 1) * Math.PI) * 48,
                scaleX: lerp(0.52, 1, clamp(popOut, 0, 1)),
                scaleY: lerp(0.52, 1, clamp(popOut, 0, 1)),
                blushAlpha: 0.85 * (1 - settle),
                expression: 'happy',
            };
        }

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.08 * clamp(openJaw + stuffedWeight + halfWeight, 0, 1) * (1 - settle),
            drawFront: (c, inkW) => {
                if (t >= 0.24 && t <= 0.38) {
                    drawSuctionLines(
                        c,
                        22 / CHARACTER_BASE_SCALE,
                        -76 / CHARACTER_BASE_SCALE,
                        windowT(t, 0.24, 0.38),
                        inkW,
                    );
                }
                if (t >= 0.75 && t <= 0.92) {
                    drawBiteDroolSplash(
                        c,
                        18 / CHARACTER_BASE_SCALE,
                        -94 / CHARACTER_BASE_SCALE,
                        windowT(t, 0.75, 0.92),
                        inkW * 0.85,
                    );
                }
            },
        };
    },

    evaluateWhiff(t) {
        const chomp = Math.sin(clamp(t, 0, 1) * Math.PI);
        return {
            offsetX: chomp * 20,
            morph: { mega_swallow_jaw: chomp * 0.9 },
            expression: chomp > 0.35 ? 'mega_swallow' : 'idle',
        };
    },
};
