import { clamp, easeInOutCubic, easeOutBack, lerp } from '../engine/morph.js';
import { windowT } from '../engine/timeline.js';
import { PALETTE } from '../engine/palette.js';

export const SWALLOW_ACTION = {
    id: 'SWALLOW',

    evaluateCoupled(t, ctx) {
        const openJaw = easeInOutCubic(windowT(t, 0.05, 0.24));
        const diveIn = easeInOutCubic(windowT(t, 0.24, 0.42));
        const stuffedPhase = t >= 0.42 && t < 0.73;
        const popOut = easeOutBack(windowT(t, 0.73, 0.90), 1.45);
        const settle = easeInOutCubic(windowT(t, 0.88, 1.0));

        if (t >= 0.24) {
            ctx.once('gulp', () => ctx.sfx?.playGulp());
        }
        if (t >= 0.52) {
            ctx.once('chew_squish', () => ctx.sfx?.playSquish?.());
        }
        if (t >= 0.73) {
            ctx.once('pop', () => {
                ctx.sfx?.playPop();
                ctx.camera?.addShake(4.5, 140);
                ctx.particles?.spawnStarburst(ctx.anchor.x + ctx.dir * 20, ctx.anchor.y - 84, PALETTE.STAR_YELLOW, 0.98);
                ctx.particles?.spawnHeartBurst(ctx.anchor.x + ctx.dir * 28, ctx.anchor.y - 122, 3);
            });
        }

        const jawWeight = t < 0.42 ? openJaw * (1 - clamp((t - 0.34) / 0.08, 0, 1)) : 0;
        const stuffedWeight = stuffedPhase
            ? clamp(windowT(t, 0.40, 0.46), 0, 1) * (1 - windowT(t, 0.70, 0.75))
            : 0;

        const wobble = stuffedPhase ? Math.sin(windowT(t, 0.42, 0.73) * Math.PI * 5) : 0;

        const attackerPose = {
            zBias: 2,
            relX: stuffedPhase
                ? lerp(-38, -4, clamp(windowT(t, 0.40, 0.48), 0, 1))
                : lerp(-58, -44, openJaw) * (1 - settle) + -58 * settle,
            offsetY: stuffedPhase ? Math.abs(wobble) * -7 : 0,
            rotation: wobble * 0.07,
            scaleX: stuffedPhase ? 1.06 + Math.abs(wobble) * 0.05 : 1,
            morph: {
                mega_swallow_jaw: jawWeight,
                stuffed_bulging_cheeks: stuffedWeight,
            },
            expression: jawWeight > 0.32 ? 'mega_swallow' : stuffedWeight > 0.28 ? 'stuffed' : 'idle',
            stuffedMini: stuffedWeight > 0.32 ? { scale: 1 + wobble * 0.09 } : null,
            // hold giant stuffed cheeks with both paws matching Sptlee #112
            armL: jawWeight > 0.3
                ? { dx: -38, dy: -22 }
                : stuffedWeight > 0.3
                    ? { dx: -44, dy: -42 }
                    : { dx: -33, dy: -16 },
            armR: jawWeight > 0.3
                ? { dx: 36, dy: -16 }
                : stuffedWeight > 0.3
                    ? { dx: 44, dy: -42 }
                    : { dx: 33, dy: -16 },
        };

        let defenderPose;
        if (t < 0.24) {
            const cower = easeInOutCubic(windowT(t, 0.08, 0.24));
            defenderPose = {
                zBias: 1,
                relX: lerp(58, 48, cower),
                rotation: 0.08 * cower,
                expression: cower > 0.4 ? (ctx.defenderKind === 'smiley' ? 'idle' : 'shock') : 'idle',
                armL: { dx: -34, dy: -46 },
                armR: { dx: 34, dy: -46 },
            };
        } else if (t < 0.42) {
            const kick = Math.sin(diveIn * Math.PI * 6) * 5;
            defenderPose = {
                zBias: 1,
                relX: lerp(44, -4, diveIn),
                offsetY: -Math.sin(diveIn * Math.PI) * 34 - diveIn * 24,
                rotation: -diveIn * 1.25,
                scaleX: lerp(1, 0.26, diveIn),
                scaleY: lerp(1, 0.26, diveIn),
                legLiftL: Math.max(0, kick),
                legLiftR: Math.max(0, -kick),
                expression: ctx.defenderKind === 'smiley' ? 'shock_sweat' : 'shock',
            };
        } else if (t < 0.73) {
            defenderPose = {
                zBias: 0,
                visible: false,
                relX: 0,
            };
        } else {
            defenderPose = {
                zBias: 2,
                relX: lerp(14, 56, clamp(popOut, 0, 1)),
                offsetY: -Math.sin(clamp(windowT(t, 0.73, 0.94), 0, 1) * Math.PI) * 46,
                scaleX: lerp(0.55, 1, clamp(popOut, 0, 1)),
                scaleY: lerp(0.55, 1, clamp(popOut, 0, 1)),
                blushAlpha: 0.82 * (1 - settle),
                expression: 'happy',
            };
        }

        return {
            attackerPose,
            defenderPose,
            cameraZoom: 1 + 0.075 * clamp(openJaw + stuffedWeight, 0, 1) * (1 - settle),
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
